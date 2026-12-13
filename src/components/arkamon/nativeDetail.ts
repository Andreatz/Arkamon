import { createFile, MP4BoxBuffer, type VisualSampleEntry } from 'mp4box'
import details, { type DetailGeometry } from 'virtual:arkamon-detail'

/** These assets live alongside public/ at the same immutable media revision. */
export function detailUrl(source: string, revision?: string) {
  const match = /^\/sprites\/arkamon\/(\d+)\/front\/(idle|attack|hit|ko|victory)\.webp$/.exec(source)
  if (!match) throw new Error('Invalid video source')
  const root = revision ? `https://raw.githubusercontent.com/Andreatz/Arkamon-Beta/${revision}` : ''
  return `${root}/animation-source/raw/${match[1]}/front/${match[2]}.mp4`
}

/** MP4 packets are in decode order. Use their presentation order for the game's frame clock. */
export function videoTrack(data: ArrayBuffer, count: number) {
  const file = createFile(false)
  file.appendBuffer(MP4BoxBuffer.fromArrayBuffer(data, 0))
  file.flush()
  const track = file.getInfo().videoTracks[0]
  const packets = file.getTrackSamplesInfo(track.id)
  const entry = packets[0]?.description
  const config = (entry as VisualSampleEntry)?.avcC
  const order = new Map([...packets].sort((a, b) => a.cts - b.cts).map((s, i) => [s.cts, i]))
  if (config?.start === undefined || config.hdr_size === undefined || !packets[0].is_sync || packets.length !== count || order.size !== count) throw new Error('Invalid AVC clip')
  return {
    config: { codec: track.codec, description: data.slice(config.start + config.hdr_size, config.start + config.size) },
    samples: packets.map(p => ({
      index: order.get(p.cts)!, key: p.is_sync, data: new Uint8Array(data, p.offset, p.size),
    })),
  }
}

interface Planes {
  bytes: Uint8Array
  y: PlaneLayout
  u: PlaneLayout
  v: PlaneLayout
  step: number
  bt709: boolean
}

/** Read native YUV planes directly. Drawing an entire 1080p video to a second canvas
 * and reading it back synchronously can cost more than a frame on software renderers. */
async function readPlanes(frame: VideoFrame): Promise<Planes> {
  const planar = frame.format === 'I420'
  if ((!planar && frame.format !== 'NV12') || frame.colorSpace.fullRange) throw new Error('Unsupported video planes')
  const bytes = new Uint8Array(frame.allocationSize())
  const [y, u, v] = await frame.copyTo(bytes)
  return { bytes, y, u, v: planar ? v : { offset: u.offset + 1, stride: u.stride },
    step: planar ? 1 : 2, bt709: frame.colorSpace.matrix === 'bt709' }
}

/** Sample the original luma bilinearly. Keep the existing alpha, keyed edges and
 * translucent glows, and reject chroma spill without neutralising green characters. */
export function restoreDetail(base: ImageData, frame: Planes, geometry: DetailGeometry) {
  const { data, width, height } = base
  const { bytes, y, u, v, step, bt709 } = frame
  const { crop: [left, top, w, h], screen } = geometry
  const dx = w / width, dy = h / height
  const rv = bt709 ? 459 : 409, gu = bt709 ? 55 : 100, gv = bt709 ? 136 : 208, bu = bt709 ? 541 : 516
  for (let row = 0; row < height; row++) {
    const sy = top + Math.max(0, Math.min(h - 1, (row + 0.5) * dy - 0.5))
    const y0 = y.offset + Math.floor(sy) * y.stride
    const y1 = y.offset + Math.ceil(sy) * y.stride
    const fy = sy - Math.floor(sy), uvRow = Math.round(sy) >> 1
    for (let col = 0; col < width; col++) {
      const i = (row * width + col) * 4
      if (data[i + 3] < 235) continue
      const sx = left + Math.max(0, Math.min(w - 1, (col + 0.5) * dx - 0.5))
      const uv = (Math.round(sx) >> 1) * step
      const cb = bytes[u.offset + uvRow * u.stride + uv] - 128
      const cr = bytes[v.offset + uvRow * v.stride + uv] - 128
      const x0 = Math.floor(sx), x1 = Math.ceil(sx), fx = sx - x0
      const a = bytes[y0 + x0] * (1 - fx) + bytes[y0 + x1] * fx
      const b = bytes[y1 + x0] * (1 - fx) + bytes[y1 + x1] * fx
      const light = 298 * (a + (b - a) * fy - 16) + 128
      const red = (light + rv * cr) >> 8
      const green = (light - gu * cb - gv * cr) >> 8
      const blue = (light + bu * cb) >> 8
      const spill = screen === 'green' ? green - Math.max(red, blue)
        : screen === 'blue' ? blue - Math.max(red, green) : Math.min(red, blue) - green
      if (spill > 12) {
        const existing = screen === 'green' ? data[i + 1] - Math.max(data[i], data[i + 2])
          : screen === 'blue' ? data[i + 2] - Math.max(data[i], data[i + 1]) : Math.min(data[i], data[i + 2]) - data[i + 1]
        if (spill > Math.max(0, existing) + 12) continue
      }
      data[i] = red
      data[i + 1] = green
      data[i + 2] = blue
    }
  }
}

/** Size the visible crop, not the transparent margins around all five actions. */
export function detailSize({ rect, crop }: DetailGeometry, scale: number) {
  return [Math.min(crop[2], Math.ceil(rect[2] * scale)), Math.min(crop[3], Math.ceil(rect[3] * scale))] as const
}

export async function openDetail(source: string, count: number, loop: boolean, signal: AbortSignal, repaint: () => void) {
  const geometry = details[source]
  if (!geometry || signal.aborted) return
  const url = detailUrl(source, import.meta.env.VITE_MEDIA_REVISION)
  const response = await fetch(url, { signal })
  if (!response.ok) return
  const data = await response.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  if (signal.aborted || Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== geometry.hash) return
  const { config, samples } = videoTrack(data, count)

  // Only decode the video track. No independent media clock, audio playback or seeks.
  let target = 0, packet = 0, pending = 0, flushed = false, decoded = 0
  const frames = new Map<number, Planes>()
  function dispose() {
    if (decoder.state !== 'closed') decoder.close()
    frames.clear()
    if (!signal.aborted) repaint()
  }
  const decoder = new VideoDecoder({
    async output(frame) {
      decoded++
      const time = frame.timestamp
      pending++
      try {
        if (signal.aborted || time < target) return
        const planes = await readPlanes(frame)
        if (decoder.state === 'closed' || time < target) return
        frames.set(time, planes)
        if (time === target) repaint()
      } catch { dispose() }
      finally { frame.close(); pending--; pump() }
    },
    error: dispose,
  })
  function pump() {
    if (decoder.state !== 'configured' || flushed || frames.size + pending >= 4) return
    try {
      while (decoder.decodeQueueSize < 3 && packet < target + 12) {
        if (!loop && packet >= count) {
          flushed = true
          void decoder.flush().catch(dispose)
          break
        }
        const sample = samples[packet % count]
        const timestamp = Math.floor(packet / count) * count + sample.index
        decoder.decode(new EncodedVideoChunk({ type: sample.key ? 'key' : 'delta', timestamp, data: sample.data }))
        packet++
      }
    } catch { dispose() }
  }
  signal.addEventListener('abort', dispose, { once: true })
  decoder.configure({ ...config, hardwareAcceleration: 'prefer-software' })
  decoder.ondequeue = pump
  pump()

  return {
    rect: geometry.rect,
    size: (scale: number) => detailSize(geometry, scale),
    get failed() { return decoder.state === 'closed' },
    get progress() { return decoded },
    get ready() { return frames.has(target) },
    frame(index: number) {
      target += (index - target % count + count) % count
      // A late tick may already be in the next loop. Its first packet is
      // an independent keyframe, so skip the obsolete tail of the old loop.
      if (loop) packet = Math.max(packet, target - index)
      for (const time of frames.keys()) if (time < target) frames.delete(time)
      pump()
      return frames.get(target)
    },
    paint(ctx: CanvasRenderingContext2D, frame: Planes) {
      const base = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
      restoreDetail(base, frame, geometry)
      ctx.putImageData(base, 0, 0)
    },
  }
}
