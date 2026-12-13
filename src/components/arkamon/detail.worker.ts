import { createDetailGpu } from './detailGpu'
import { readPlanes, restoreDetail } from './detailPixels'
import type { DetailGeometry } from 'virtual:arkamon-detail'

export interface DetailRequest {
  video: VideoFrame
  page?: ImageBitmap
  geometry: DetailGeometry
  x: number
  y: number
  width: number
  height: number
}

// Each reader sends one job at a time. Keep a single copy of its current matte.
let gpu: ReturnType<typeof createDetailGpu>
try { gpu = createDetailGpu() } catch { /* The software path also runs off the UI thread. */ }
let matte: ImageBitmap | undefined
const buffer = new OffscreenCanvas(1, 1)
const ctx = buffer.getContext('2d', { willReadFrequently: true })
self.onmessage = async ({ data }: MessageEvent<DetailRequest>) => {
  const { video, page, geometry, width, height, x, y } = data
  try {
    if (page) { matte?.close(); matte = page }
    if (gpu && matte) {
      try {
        const result = gpu(data, matte)
        self.postMessage(result, { transfer: [result] })
        return
      } catch { gpu = undefined }
    }
    if (!ctx || !matte) throw new Error('Missing matte')
    if (buffer.width !== width) buffer.width = width
    if (buffer.height !== height) buffer.height = height
    const [left, top, w, h] = geometry.rect
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(matte, x + left, y + top, w, h, 0, 0, width, height)
    const pixels = ctx.getImageData(0, 0, width, height)
    restoreDetail(pixels, await readPlanes(video), geometry)
    ctx.putImageData(pixels, 0, 0)
    const result = buffer.transferToImageBitmap()
    self.postMessage(result, { transfer: [result] })
  } catch {
    self.postMessage(null)
  } finally { video.close() }
}
