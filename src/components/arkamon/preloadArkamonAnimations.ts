import { desktopHd } from '@/utils/desktopHd'
import { assetUrl } from '@/utils/assetUrl'
import { prepareImageAsset } from '@/utils/prepareImageAsset'
import { getArkamonAnimationAsset, getArkamonRuntimeAsset, type ArkamonBattleAnimation, type ArkamonSpriteSide } from './arkamonAnimationManifest'
import { nativeSpritePageCache } from '@/utils/spritePageCache'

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
