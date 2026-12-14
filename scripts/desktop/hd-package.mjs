import fs from 'node:fs/promises'
import path from 'node:path'
import { plan, verify } from './hd.mjs'
import { STATIC_DIRS, isSourceOnlyAsset, listFiles } from '../package-web-assets.mjs'
import { separateDesktopResources } from '../separate-desktop-resources.mjs'
import { validateNativeManifestCompleteness } from '../native-manifest-completeness.mjs'

// A separate output for HD keeps a failed or partial conversion out of standard installers.
export function desktopHdPlugin(root, enabled, sample = false) {
  let output, building
  const pack = path.join(root, 'output/desktop-hd')
  const resources = path.join(root, 'dist-desktop-hd-resources')
  const moduleId = 'virtual:desktop-hd'
  const inventory = enabled ? plan(sample ? new Set([54, 65, 88, 126]) : undefined) : undefined
  return {
    name: 'arkamon-desktop-hd',
    configResolved(config) { building = config.command === 'build'; output = path.resolve(root, config.build.outDir) },
    resolveId(id) { if (id === moduleId) return '\0' + id },
    async load(id) {
      if (id !== '\0' + moduleId) return
      if (!enabled) return 'export default null'
      const entries = (await inventory).map(({ clip, geometry, width, height, columns, capacity, dir }) =>
        [clip.originalSrc, [width, height, columns, capacity, ...geometry.rect, ...geometry.crop.slice(2), dir]])
      return 'export default ' + JSON.stringify(Object.fromEntries(entries))
    },
    async closeBundle() {
      if (!enabled || !building) return
      const items = await inventory
      const manifest = JSON.parse(await fs.readFile(path.join(root, 'src/data/arkamon-paged.json'), 'utf8'))
      await validateNativeManifestCompleteness({ root, manifest })
      const localAssets = []
      const publicRoot = path.join(root, 'public')
      await fs.mkdir(resources, { recursive: true })
      if ((await fs.lstat(resources)).isSymbolicLink()) throw new Error('Invalid HD resource directory')
      async function include(base, relative) {
        const file = path.join(base, relative), target = path.join(resources, relative)
        const stat = await fs.lstat(file)
        if (!stat.isFile() || !target.startsWith(resources + path.sep)) throw new Error('Invalid HD asset: ' + relative)
        await fs.mkdir(path.dirname(target), { recursive: true })
        if (!(await fs.realpath(path.dirname(target))).startsWith(await fs.realpath(resources) + path.sep)) throw new Error('Unsafe HD resource path')
        // Never overwrite the source through a hard link.
        await fs.unlink(target).catch(err => { if (err.code !== 'ENOENT') throw err })
        try { await fs.link(file, target) }
        catch { await fs.copyFile(file, target, fs.constants.COPYFILE_EXCL) }
        localAssets.push({ path: relative, bytes: stat.size })
      }
      for (const dir of [...STATIC_DIRS, 'sprites/front_sprites', 'vfx', 'sounds']) {
        const folder = path.join(publicRoot, dir)
        if (dir === 'sounds' || dir === 'sprites/small_sprites') {
          if (!await fs.stat(folder).catch(() => undefined)) continue
        }
        for (const name of await listFiles(folder)) {
          const relative = dir + '/' + name
          if (!isSourceOnlyAsset(relative)) await include(publicRoot, relative)
        }
      }
      for (const item of items) {
        await verify(item, pack)
        if (item.clip.animation === 'idle') await include(publicRoot, `sprites/arkamon/${item.clip.speciesId}/front/idle-poster.webp`)
        for (let n = 0; n < Math.ceil(item.clip.frameCount / item.capacity); n++) await include(pack, `${item.dir}/${n}.webp`)
      }
      const proof = { version: 1, desktopHD: true, sample, nativeClips: items.length,
        nativeFrames: items.reduce((sum, item) => sum + item.clip.frameCount, 0), localAssets, externalAssets: [] }
      await fs.writeFile(path.join(output, 'media-release.json'), JSON.stringify(proof))
      await separateDesktopResources({ output, resources, alreadySeparated: true })
    },
  }
}
