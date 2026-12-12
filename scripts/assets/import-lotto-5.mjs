/** Completa i ritratti compatti del primo pacchetto e prepara gli NPC del lotto 5.
 * Eseguire dalla radice con node scripts/assets/import-lotto-5.mjs.
 */
import fs from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { convertPng, writeRuntimeCatalog } from '../import-provided-png-package.mjs'

const inbox = 'asset-inbox/lotto-5'
const output = 'public/ui/reference-png'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const manifestPath = path.join(output, 'manifest.generated.json')
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
const assets = new Map(manifest.assets.map(a => [a.id, a]))

for (const name of (await fs.readdir(path.join(inbox, 'arkamon'))).sort()) {
  const match = /^arkamon_(\d{3})\.png$/.exec(name)
  if (!match) continue
  const id = 'portrait-' + match[1]
  const source = path.posix.join(inbox, 'arkamon', name)
  if (assets.has(id) && assets.get(id).source !== source) throw new Error('Ritratto già presente: ' + id)
  const original = await fs.readFile(source)
  const { bytes, metadata } = await convertPng(original, { id, trim: false, rotate: 0, maxWidth: 640, maxHeight: 640 })
  const file = id + '.webp'
  await fs.writeFile(path.join(output, file), bytes)
  assets.set(id, { id, source, sourceSha256: hash(original), sourceBytes: original.length,
    role: 'Ritratto compatto Arkamon ' + match[1], ...metadata, file, bytes: bytes.length, sha256: hash(bytes) })
}
manifest.assets = [...assets.values()]
await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
await writeRuntimeCatalog({ output, metadata: manifest, runtimeOutput: 'ui-source/provided-png-runtime.generated.json' })

// Il ritratto del dialogo e la figura intera sulla mappa hanno lo stesso nome in cartelle diverse.
const files = await fs.readdir(inbox)
for (const name of files.filter(name => /^npc-.*\.png$/.test(name))) {
  const file = name.replace(/\.png$/, '.webp')
  for (const [dir, source, height] of [['npc', inbox, 640], ['npc-figure', path.join(inbox, 'pupazzetti'), 360]]) {
    await sharp(path.join(source, name)).trim({ threshold: 10 }).resize({ height, withoutEnlargement: true })
      .webp({ quality: 86 }).toFile(path.join('public/ui', dir, file))
  }
}

// L'importatore generico accetta anche gli NPC. Qui deve gestire solo gli oggetti e i luoghi.
const art = await fs.mkdtemp(path.join(tmpdir(), 'arkamon-art-'))
try {
  for (const name of files.filter(name => /^(item|place)-.*\.png$/.test(name))) {
    await fs.copyFile(path.join(inbox, name), path.join(art, name))
  }
  execFileSync(process.execPath, ['scripts/assets/import-game-art.mjs', '--inbox', art], { stdio: 'inherit' })
} finally {
  await fs.rm(art, { recursive: true, force: true })
}
execFileSync(process.execPath, ['scripts/build-ui-studio-catalog.mjs'], { stdio: 'inherit' })
