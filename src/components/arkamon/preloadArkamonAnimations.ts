import { desktopHd } from '@/utils/desktopHd'
import { assetUrl } from '@/utils/assetUrl'
import { prepareImageAsset } from '@/utils/prepareImageAsset'
import { getArkamonAnimationAsset, getArkamonRuntimeAsset, type ArkamonBattleAnimation, type ArkamonSpriteSide } from './arkamonAnimationManifest'
import { nativeSpritePageCache, type SpritePageLease } from '@/utils/spritePageCache'
import type { SpritePage } from '../vfx/spritePages'

// Keep a pose available throughout the attack, even after a long turn in idle.
// Leave room for six full-size streaming pages. One decoder stays available to
// the visible sprite, and every lease is released on a change of opponent.
export function holdAttackPages(pages: readonly SpritePage[], cache = nativeSpritePageCache) {
  const slots = Math.min(pages.length, Math.floor(cache.stats().budgetBytes / (16 * 1024 * 1024)) - 6)
  let stopped = false
  const held: SpritePageLease[] = []
  async function preload() {
    // Cover the whole timeline with every other anchor first.
    for (const offset of [0, 1]) {
      for (let i = offset; i < slots && !stopped; i += 2) {
        const lease = cache.acquire(pages[Math.floor(i * pages.length / slots)])
        held.push(lease)
        try { await lease.ready } catch { lease.release() }
      }
    }
  }
  void preload()
  return () => {
    stopped = true
    for (const lease of held) lease.release()
  }
}

export function holdOpponentAttack(speciesId: number) {
  const asset = getArkamonAnimationAsset(speciesId, 'front', 'attack')
  const pages = asset && getArkamonRuntimeAsset(asset).pages
  if (pages?.length && desktopHd) return holdAttackPages(pages)
}

export function prepareArkamonAnimationPlayback(
  speciesId: number,
  side: ArkamonSpriteSide,
  animation: ArkamonBattleAnimation,
): Promise<void> {
  const asset = getArkamonAnimationAsset(speciesId, side, animation)
  if (!asset) return Promise.resolve()
  const runtime = getArkamonRuntimeAsset(asset)
  if (desktopHd && runtime.pages?.length) {
    // Background prefetch is bounded by the same budget as visible pages.
    const count = nativeSpritePageCache.stats().budgetBytes >= 128 * 1024 * 1024 ? 3 : 1
    const first = nativeSpritePageCache.prepare(runtime.pages[0])
    for (const page of runtime.pages.slice(1, count)) void nativeSpritePageCache.prepare(page)
    return first
  }
  return runtime.pages?.length ? nativeSpritePageCache.prepare(runtime.pages[0]) : prepareImageAsset(assetUrl(asset.src))
}
