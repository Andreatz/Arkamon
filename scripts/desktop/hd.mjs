import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { detailGeometry } from '../native-runtime-manifest.mjs'
import { refineEdges } from '../arkamon-edge-refine.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const sha = data => createHash('sha256').update(data).digest('hex')
const read = async file => JSON.parse(await fs.readFile(file, 'utf8'))
// 2: contorni HD (scripts/arkamon-edge-refine.mjs), 14 dicembre 2026.
// 3: niente buchi dentro il corpo (Zoorian), 15 dicembre 2026.
const version = 3

// Same colour rules as nativeDetail, applied once at packaging time.
// The authored matte retains transparent glows, outlines and spill repairs.
export function composite(rgba, rgb, screen) {
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
    if (rgba[i + 3] < 235) continue
    const r = rgb[j], g = rgb[j + 1], b = rgb[j + 2]
    const spill = screen === 'green' ? g - Math.max(r, b) : screen === 'blue' ? b - Math.max(r, g) : Math.min(r, b) - g
    if (spill > 12) {
      const known = screen === 'green' ? rgba[i + 1] - Math.max(rgba[i], rgba[i + 2])
        : screen === 'blue' ? rgba[i + 2] - Math.max(rgba[i], rgba[i + 1]) : Math.min(rgba[i], rgba[i + 2]) - rgba[i + 1]
      if (spill > Math.max(0, known) + 12) continue
    }
    rgba[i] = r
    rgba[i + 1] = g
    rgba[i + 2] = b
  }
}

// A uniform, cropped cell keeps the camera fixed. Leave a small gutter
// to prevent chroma sampling across neighbours at odd crop boundaries.
export function grid(w, h) {
  const width = w + w % 2, height = h + h % 2
  const capacity = Math.min(12, Math.floor(4194304 / (width * height)))
  let columns = Math.min(Math.floor(4096 / width), capacity)
  while (columns > 1 && capacity % columns) columns--
  const rows = Math.min(Math.floor(4096 / height), Math.floor(capacity / columns))
  if (!columns || !rows) throw new Error('Unsupported HD dimensions')
  return { width, height, columns, capacity: columns * rows }
}

export async function plan(ids) {
  const { clips } = await read(path.join(root, 'src/data/arkamon-paged.json'))
  const result = []
  for (const clip of Object.values(clips)) {
    if (ids && !ids.has(clip.speciesId)) continue
    const metadata = await read(path.join(root, 'public', clip.originalSrc.replace('.webp', '.metadata.json')))
    const geometry = detailGeometry(metadata)
    const { crop: [, , w, h] } = geometry
    const key = sha(JSON.stringify([version, geometry, clip.pages.map(p => p.sha256)])).slice(0, 16)
    const dir = `sprites/arkamon-hd/${clip.speciesId}/${clip.animation}/${key}`
    result.push({ clip, geometry, dir, ...grid(w, h) })
  }
  if (result.length !== (ids?.size ?? 206) * 5) throw new Error('Incomplete HD catalog')
  return result
}

async function* frames(file, crop) {
  const [x, y, w, h] = crop
  // Convert before cropping so even 4:2:0 material can start on an odd pixel.
  const decoder = spawn(process.env.FFMPEG || 'ffmpeg', ['-nostdin', '-v', 'error', '-threads', '2', '-i', file,
    '-map', '0:v:0', '-an', '-filter_threads', '1', '-vf', `format=rgb24,crop=${w}:${h}:${x}:${y}:exact=1`,
    '-vsync', '0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { stdio: ['ignore', 'pipe', 'inherit'] })
  const done = once(decoder, 'close').catch(error => [error.message])
  const frame = Buffer.allocUnsafe(w * h * 3)
  let used = 0
  try {
    for await (const chunk of decoder.stdout) {
      let offset = 0
      while (offset < chunk.length) {
        const len = chunk.copy(frame, used, offset)
        used += len
        offset += len
        if (used === frame.length) { yield frame; used = 0 }
      }
    }
    const [code] = await done
    if (code !== 0 || used) throw new Error(`FFmpeg failed (${code}): ${file}`)
  } finally { if (decoder.exitCode === null) decoder.kill() }
}

export async function verify(item, output) {
  const { dir, capacity, clip, width, height, columns } = item
  const folder = path.join(output, dir)
  const hashes = await read(path.join(folder, 'pages.json'))
  if (!Array.isArray(hashes) || hashes.length !== Math.ceil(clip.frameCount / capacity)) throw new Error(`Missing pages: ${dir}`)
  for (const [index, digest] of hashes.entries()) {
    const data = await fs.readFile(path.join(folder, index + '.webp'))
    const info = await sharp(data).metadata()
    const rows = Math.ceil(Math.min(capacity, clip.frameCount - index * capacity) / columns)
    if (sha(data) !== digest || info.width !== width * columns || info.height !== height * rows || info.format !== 'webp') {
      throw new Error(`Invalid HD page: ${dir}/${index}`)
    }
  }
}

async function convert(item, output) {
  const { clip, dir, geometry, width, height, columns, capacity } = item
  const { rect: [left, top, sw, sh], crop: [, , w, h] } = geometry
  const file = path.join(root, 'animation-source/raw', String(clip.speciesId), 'front', clip.animation + '.mp4')
  const folder = path.join(output, dir)
  try { await verify(item, output); return } catch { /* Missing or incomplete output is rebuilt. */ }
  if (sha(await fs.readFile(file)) !== geometry.hash) throw new Error('Wrong source: ' + file)
  await fs.mkdir(folder, { recursive: true })
  let index = 0, matte, sheet, rows
  const hashes = []
  for await (const rgb of frames(file, geometry.crop)) {
    const page = clip.pages.find(p => index >= p.firstFrame && index < p.firstFrame + p.frameCount)
    if (!page) throw new Error('Unexpected video frame: ' + file)
    const local = index - page.firstFrame
    if (!local) {
      const bytes = await fs.readFile(path.join(root, 'public', page.src))
      if (sha(bytes) !== page.sha256) throw new Error('Wrong matte: ' + page.src)
      matte = await sharp(bytes).ensureAlpha().raw().toBuffer()
    }
    const low = await sharp(matte, { raw: { width: page.width, height: page.height, channels: 4 } })
      .extract({ left: left + (local % page.columns) * clip.frameWidth, top: top + Math.floor(local / page.columns) * clip.frameHeight,
        width: sw, height: sh }).raw().toBuffer()
    const pixels = await sharp(low, { raw: { width: sw, height: sh, channels: 4 } }).resize(w, h, { fit: 'fill' }).raw().toBuffer()
    composite(pixels, rgb, geometry.screen)
    refineEdges({ base: pixels, video: rgb, low, width: w, height: h, lowWidth: sw, lowHeight: sh,
      screen: geometry.screen, keepBody: geometry.keepBody })
    const cell = index % capacity
    if (cell === 0) {
      rows = Math.ceil(Math.min(capacity, clip.frameCount - index) / columns)
      sheet = Buffer.alloc(width * columns * height * rows * 4)
    }
    const ox = cell % columns * width, oy = Math.floor(cell / columns) * height
    for (let y = 0; y < h; y++) pixels.copy(sheet, ((oy + y) * width * columns + ox) * 4, y * w * 4, (y + 1) * w * 4)
    index++
    if (cell + 1 === capacity || index === clip.frameCount) {
      const data = await sharp(sheet, { raw: { width: width * columns, height: rows * height, channels: 4 } })
        .webp({ quality: 94, alphaQuality: 100, effort: 1, smartSubsample: true }).toBuffer()
      await fs.writeFile(path.join(folder, hashes.length + '.webp'), data)
      hashes.push(sha(data))
    }
  }
  if (index !== clip.frameCount) throw new Error('Incomplete video: ' + file)
  await fs.writeFile(path.join(folder, 'pages.json'), JSON.stringify(hashes))
  await verify(item, output)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ids = process.argv.slice(2).map(Number)
  const items = await plan(ids.length ? new Set(ids) : undefined)
  const output = path.join(root, 'output/desktop-hd')
  sharp.concurrency(1)
  sharp.cache(false)
  const jobs = Number(process.env.HD_JOBS || 2)
  if (!Number.isInteger(jobs) || jobs < 1 || jobs > 16) throw new Error('HD_JOBS must be 1..16')
  let completed = 0
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (items.length) {
      const item = items.shift()
      await convert(item, output)
      console.log(++completed, item.dir)
    }
  }))
}
