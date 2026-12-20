import fs from 'node:fs/promises'
import path from 'node:path'

const MODULE_ID = 'virtual:arkamon-runtime-pages'
const RESOLVED_ID = '\0' + MODULE_ID

/**
 * The provenance manifest remains authoritative for packaging and pixel checks.
 * The browser needs only frame geometry. Tuples remove repeated property names
 * and derive repeated page geometry and filename prefixes/extensions. Decoded
 * page objects are created on first use, preserving the original runtime URLs.
 * This changes no media, source frames, source contract or atlas format.
 */
export function packNativeRuntimeManifest(manifest) {
  if (manifest?.schemaVersion !== 1 || !manifest.clips || typeof manifest.clips !== 'object') throw new Error('Unsupported native page manifest')
  return Object.fromEntries(Object.entries(manifest.clips).map(([source, clip]) => {
    if (!/^\/sprites\/arkamon\/\d+\/(front|back)\/(idle|attack|hit|victory|ko)\.webp$/.test(source)) throw new Error(`Invalid native clip identity: ${source}`)
    const directory = source.replace('/sprites/arkamon/', '/sprites/arkamon-paged/').replace(/\.webp$/, '/')
    let firstFrame = 0
    const pages = clip.pages.map((page, index) => {
      const file = page.src.slice(directory.length)
      const match = /^page-(\d+)(?:-([a-f0-9]{16}))?\.(webp|png)$/.exec(file)
      if (!page.src.startsWith(directory) || !match) throw new Error(`Native page belongs to another clip: ${page.src}`)
      if (match[1] !== String(index).padStart(2, '0')) throw new Error(`Native page index differs from its filename: ${page.src}`)
      const rows = Math.ceil(page.frameCount / page.columns), width = page.columns * clip.frameWidth, height = rows * clip.frameHeight
      if (!Number.isSafeInteger(page.columns) || page.columns < 1 || !Number.isSafeInteger(page.frameCount) || page.frameCount < 1
        || page.firstFrame !== firstFrame || page.rows !== rows || page.width !== width || page.height !== height
        || page.decodedBytes !== width * height * 4) throw new Error(`Native page geometry cannot be derived without changes: ${page.src}`)
      firstFrame += page.frameCount
      return [(match[2] ?? '') + (match[3] === 'png' ? '.png' : ''), page.frameCount, page.columns]
    })
    if (firstFrame !== clip.frameCount) throw new Error(`Native pages do not cover the complete clip: ${source}`)
    // Page capacity and columns are constant in generated grids. Store them
    // once, deriving the short final page from the native clip frame count.
    // Keep the explicit representation for historical irregular grids.
    const [, capacity, columns] = pages[0] ?? []
    const uniform = pages.length > 0 && pages.every((page, index) => page[2] === columns
      && page[1] === Math.min(capacity, clip.frameCount - index * capacity))
    const tokens = pages.map(page => page[0])
    // Consecutive content hashes are eight bytes each. A single base64url
    // block avoids per-page string/delimiter overhead without losing a bit.
    // Mixed PNG/legacy filenames keep their explicit tokens.
    const packedTokens = tokens.length > 0 && tokens.every(token => /^[a-f0-9]{16}$/.test(token))
      ? '!' + Buffer.from(tokens.join(''), 'hex').toString('base64url') : tokens.join(',')
    const packedPages = uniform ? [capacity, columns, packedTokens] : pages
    return [source, [clip.frameWidth, clip.frameHeight, clip.frameCount, clip.fps, packedPages]]
  }))
}

/** Repeated source paths are derivable from species, view and action slots. */
export function groupNativeRuntimeManifest(clips) {
  const actions = ['idle', 'attack', 'hit', 'victory', 'ko']
  const sets = {}
  for (const [source, clip] of Object.entries(clips)) {
    const match = /^\/sprites\/arkamon\/(\d+)\/(front|back)\/(idle|attack|hit|victory|ko)\.webp$/.exec(source)
    if (!match) throw new Error(`Invalid native clip identity: ${source}`)
    const [, species, side, action] = match
    const sideIndex = side === 'front' ? 0 : 1
    const set = sets[species] ??= []
    const view = set[sideIndex] ??= []
    view[actions.indexOf(action)] = clip
  }
  return sets
}

/** Share one exact grid and hash block only when all five action contracts agree. */
export function compactNativeRuntimeViews(sets) {
  return Object.fromEntries(Object.entries(sets).map(([species, sides]) => [species, sides.map(view => {
    if (!view || view.length !== 5 || Array.from(view).some(clip => !clip || typeof clip[4][2] !== 'string' || !clip[4][2].startsWith('!'))) return view
    const header = [...view[0].slice(0, 4), ...view[0][4].slice(0, 2)]
    if (!view.every(clip => [...clip.slice(0, 4), ...clip[4].slice(0, 2)].every((value, index) => value === header[index]))) return view
    const tokens = Buffer.concat(view.map(clip => Buffer.from(clip[4][2].slice(1), 'base64url')))
    return [header, '!' + tokens.toString('base64url')]
  })]))
}

// Same fixed camera and round-to-even pixel grid as build-arkamon-idle.py.
function pixel(n) {
  const lower = Math.floor(n)
  return n - lower === 0.5 && lower % 2 === 0 ? lower : Math.round(n)
}

export function detailGeometry({ transform, key, source }) {
  const [x, y, right, bottom] = transform.sourceUnionAlphaBounds
  const { sharedScale, logicalCanvasOrigin: origin, viewport } = transform.sharedTransform
  const { nativeToIdleCoordinateScale: zoom, nativeToIdleCoordinateOffset: offset } = transform.cameraCalibration
  const w = right - x, h = bottom - y
  return {
    crop: [x, y, w, h],
    rect: [pixel((x * zoom + offset[0]) * sharedScale + origin[0]) + viewport.left,
      pixel((y * zoom + offset[1]) * sharedScale + origin[1]) + viewport.top,
      pixel(w * (sharedScale * zoom)), pixel(h * (sharedScale * zoom))],
    screen: key.screenColour ?? 'green', hash: source.sha256,
    // Green bodies on a green screen: the HD outline refines only the alpha.
    ...(key.preserveGreenBody || key.preserveSaturatedGreenBody ? { keepBody: true } : {}),
  }
}

const DETAIL = 'virtual:arkamon-detail'

// Measure only the resting body. Attack effects and transparent padding can be
// much larger, and changing the camera between clips would make the sprite jump.
function battleFit({ transform: { sharedTransform: pose } }) {
  const { idleBodyCoreBounds: [x, y, right, bottom], sharedScale, viewport, groundPivot } = pose
  const extent = Math.max((right - x) / viewport.width, (bottom - y) / viewport.height) * sharedScale
  if (extent >= 0.82 || extent <= 0) return
  const zoom = Math.min(1.65, 0.82 / extent)
  // Keep the feet near the shadow, even for portraits with large lower margins.
  const feet = (groundPivot[1] - viewport.top) / viewport.height
  const scaledFeet = 0.5 + (feet - 0.5) * zoom
  const shift = Math.min(1, Math.max(0.90, scaledFeet)) - scaledFeet
  return [Number(zoom.toFixed(4)), Number((shift * 100).toFixed(3))]
}

/** Build-time projection prevents hashes and other verification-only data from entering JS. */
export function nativeRuntimeManifestPlugin(root) {
  const manifestPath = path.resolve(root, 'src/data/arkamon-paged.json')
  return {
    name: 'arkamon-runtime-page-metadata',
    resolveId(id) {
      if (id === MODULE_ID) return RESOLVED_ID
      if (id === DETAIL) return '\0' + DETAIL
    },
    async load(id) {
      if (id === '\0' + DETAIL) {
        this.addWatchFile(manifestPath)
        const { clips } = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
        const details = {}
        const entries = Object.values(clips).filter(clip => clip.side === 'front')
        for (let i = 0; i < entries.length; i += 32) {
          await Promise.all(entries.slice(i, i + 32).map(async ({ originalSrc }) => {
            const file = path.join(root, 'public', originalSrc.replace(/\.webp$/, '.metadata.json'))
            this.addWatchFile(file)
            details[originalSrc] = detailGeometry(JSON.parse(await fs.readFile(file, 'utf8')))
          }))
        }
        return 'export default ' + JSON.stringify(Object.fromEntries(entries.map(({ originalSrc }) => [originalSrc, details[originalSrc]])))
      }
      if (id !== RESOLVED_ID) return
      this.addWatchFile(manifestPath)
      const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
      const idle = Object.values(manifest.clips).filter(clip => clip.side === 'front' && clip.animation === 'idle')
      const fits = {}
      for (let i = 0; i < idle.length; i += 32) {
        await Promise.all(idle.slice(i, i + 32).map(async ({ speciesId, originalSrc }) => {
          const file = path.join(root, 'public', originalSrc.replace(/\.webp$/, '.metadata.json'))
          this.addWatchFile(file)
          const fit = battleFit(JSON.parse(await fs.readFile(file, 'utf8')))
          if (fit) fits[speciesId] = fit
        }))
      }
      return `export const battleFits = ${JSON.stringify(fits)};
        export default ${JSON.stringify(compactNativeRuntimeViews(groupNativeRuntimeManifest(packNativeRuntimeManifest(manifest))))};`
    },
  }
}
