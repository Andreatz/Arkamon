import type { DetailGeometry } from 'virtual:arkamon-detail'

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
export async function readPlanes(frame: VideoFrame): Promise<Planes> {
  const planar = frame.format === 'I420'
  if ((!planar && frame.format !== 'NV12') || frame.colorSpace.fullRange) throw new Error('Unsupported video planes')
  const bytes = new Uint8Array(frame.allocationSize())
  const [y, u, v] = await frame.copyTo(bytes)
  return { bytes, y, u, v: planar ? v : { offset: u.offset + 1, stride: u.stride },
    step: planar ? 1 : 2, bt709: frame.colorSpace.matrix === 'bt709' }
}

/** Software path, without the HD outline of detailGpu.ts (too slow per frame on the CPU).
 * Sample the original luma bilinearly. Keep the existing alpha, keyed edges and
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
