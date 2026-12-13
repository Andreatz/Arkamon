import { nativeSpritePageCache } from '@/utils/spritePageCache'
import { getNativeRuntimeClip } from './nativeRuntimePages'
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

export { restoreDetail } from './detailPixels'

/** Size the visible crop, not the transparent margins around all five actions. */
export function detailSize({ rect, crop }: DetailGeometry, scale: number) {
  return [Math.min(crop[2], Math.ceil(rect[2] * scale)), Math.min(crop[3], Math.ceil(rect[3] * scale))] as const
}

// Retain compressed tracks only for the active battle. No audio, media clock
// or network round-trip is needed when an action returns to idle.
type Track = ReturnType<typeof videoTrack>
const warm = new Map<string, Promise<Track | undefined>>()
type Pose = { bitmap: ImageBitmap; index: number }
const openings = new Map<string, Pose[]>()
async function readTrack(source: string, count: number, signal: AbortSignal) {
  const geometry = details[source]
  if (!geometry || signal.aborted) return
  const response = await fetch(detailUrl(source, import.meta.env.VITE_MEDIA_REVISION), { signal })
  if (!response.ok) return
  const data = await response.arrayBuffer()
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  if (signal.aborted || Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== geometry.hash) return
  return videoTrack(data, count)
}

// Render the opening pose of the next action while the previous pose is
// playing. Cache a second pose for short actions so movement can start
// even when a fresh decoder takes longer than the first few frames.
async function prepareOpening(source: string, count: number, signal: AbortSignal) {
  const runtime = getNativeRuntimeClip(source)
  if (!runtime || signal.aborted) return
  const page = runtime.pages[0]
  const stop = new AbortController()
  const cancel = () => stop.abort()
  const timer = setTimeout(cancel, 4000)
  signal.addEventListener('abort', cancel, { once: true })
  const lease = nativeSpritePageCache.acquire(page)
  try {
    const { image } = await lease.ready
    if (stop.signal.aborted) return
    if (!(image instanceof ImageBitmap)) return
    const clip = await openDetail(source, count, false, stop.signal, () => {})
    if (!clip || stop.signal.aborted) return
    const poses: Pose[] = []
    const clear = () => {
      if (openings.get(source) === poses) openings.delete(source)
      for (const pose of poses) pose.bitmap.close()
    }
    signal.addEventListener('abort', clear, { once: true })
    const step = Math.min(8, page.frameCount - 1)
    for (const index of step && !source.endsWith('/idle.webp') ? [0, step] : [0]) {
      const pose = await clip.opening(image, index,
        (index % page.columns) * runtime.frameWidth, Math.floor(index / page.columns) * runtime.frameHeight)
      if (!pose) return
      if (signal.aborted) { pose.bitmap.close(); return }
      poses.push(pose)
      openings.set(source, poses)
    }
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
    lease.release()
    cancel()
  }
}

export function prepareDetail(source: string, count: number, signal: AbortSignal) {
  const track = readTrack(source, count, signal).catch(() => undefined)
  warm.set(source, track)
  const forget = () => { if (warm.get(source) === track) warm.delete(source) }
  signal.addEventListener('abort', forget, { once: true })
  void track.then(result => {
    if (!result) forget()
    else if (!signal.aborted && /\/(idle|attack|hit)\.webp$/.test(source)) {
      void prepareOpening(source, count, signal).catch(() => {})
    }
  })
  return track
}

export async function openDetail(source: string, count: number, loop: boolean, signal: AbortSignal, repaint: () => void) {
  const geometry = details[source]
  if (!geometry || signal.aborted || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return
  // The battle effect and the first visible reader can mount in the same commit.
  await Promise.resolve()
  const track = await (warm.get(source) ?? readTrack(source, count, signal))
  if (signal.aborted || !track) return
  const { config, samples } = track
  const worker = new Worker(new URL('./detail.worker.ts', import.meta.url), { type: 'module' })
  let decoded = 0, target = 0, packet = 0, flushed = false, busy = false
  let previousPage: ImageBitmap | undefined
  let completed: { bitmap: ImageBitmap; index: number } | undefined
  let resolveFirst: ((value?: typeof completed) => void) | undefined
  let requested = -1
  let pending: { page: ImageBitmap; x: number; y: number; scale: number } | undefined
  const frames = new Map<number, VideoFrame>()
  function dispose() {
    resolveFirst?.()
    worker.terminate()
    if (decoder.state !== 'closed') decoder.close()
    for (const frame of frames.values()) frame.close()
    frames.clear()
    completed?.bitmap.close()
    completed = undefined
    if (!signal.aborted) repaint()
  }
  const decoder = new VideoDecoder({
    output(frame) {
      decoded++
      if (signal.aborted || frame.timestamp < target) frame.close()
      else {
        frames.set(frame.timestamp, frame)
        if (frame.timestamp === target) submit()
      }
      pump()
    },
    error: dispose,
  })
  worker.onerror = dispose
  worker.onmessage = ({ data }: MessageEvent<ImageBitmap | null>) => {
    if (!data) { dispose(); return }
    if (signal.aborted) { data.close(); return }
    if (resolveFirst) {
      busy = false
      resolveFirst({ bitmap: data, index: requested })
      resolveFirst = undefined
      return
    }
    completed?.bitmap.close()
    completed = { bitmap: data, index: requested }
    busy = false
    submit()
    repaint()
  }
  // Submit as soon as both inputs are ready, without waiting for another
  // animation tick. Only one job and one pending pair can exist per reader.
  function submit() {
    const video = frames.get(target)
    if (busy || !video || !pending) return
    if (!pending.page.width) { pending = undefined; repaint(); return }
    const [width, height] = detailSize(geometry!, pending.scale)
    busy = true
    requested = target
    frames.delete(target)
    try {
      const page = previousPage === pending.page ? undefined : pending.page
      const job = { video, page, geometry: geometry!, x: pending.x, y: pending.y, width, height }
      worker.postMessage(job satisfies import('./detail.worker').DetailRequest, [video])
      previousPage = pending.page
      pending = undefined
    } catch { video.close(); dispose() }
  }
  function pump() {
    if (decoder.state !== 'configured' || flushed || frames.size >= 4) return
    try {
      while (decoder.decodeQueueSize < 3 && packet < target + 20) {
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
  try { decoder.configure({ ...config, optimizeForLatency: true }) }
  catch { dispose(); return }
  decoder.ondequeue = pump
  pump()

  return {
    rect: geometry.rect,
    size: (scale: number) => detailSize(geometry, scale),
    get progress() { return decoded },
    opening(image: ImageBitmap, index: number, x: number, y: number) {
      return new Promise<typeof completed>(resolve => {
        if (decoder.state === 'closed') return resolve(undefined)
        resolveFirst = resolve
        target = index
        for (const [time, frame] of frames) if (time < target) { frame.close(); frames.delete(time) }
        pump()
        pending = { page: image, x, y, scale: Math.min(4, 1440 / geometry.rect[2]) }
        submit()
      })
    },
    frame(index: number, image: CanvasImageSource, x: number, y: number, scale: number) {
      if (decoder.state === 'closed') return
      // Decode one pair at a time, even when the game clock is ahead. Never
      // discard a requested frame before it can be paired with its own matte.
      const poses = openings.get(source)
      const opening = poses?.[1] && poses[1].index <= index ? poses[1] : poses?.[0]
      const visible = opening && (!completed || completed.index < opening.index) ? opening : completed
      if (!(image instanceof ImageBitmap)) return visible
      if (!pending || !pending.page.width) {
        target += (index - target % count + count) % count
        if (loop) packet = Math.max(packet, target - index)
        for (const [time, frame] of frames) if (time < target) { frame.close(); frames.delete(time) }
        pump()
        if (target === requested || target === opening?.index) return visible
        pending = { page: image, x, y, scale }
      }
      submit()
      return visible
    },
    paint(ctx: CanvasRenderingContext2D, result: { bitmap: ImageBitmap }) {
      ctx.drawImage(result.bitmap, 0, 0, ctx.canvas.width, ctx.canvas.height)
    },
  }
}
