import { desktopHd } from '@/utils/desktopHd'
import { useEffect, useLayoutEffect, useState } from 'react'
import { getPokemon, getMossa } from '@/data'
import { holdOpponentAttack, prepareArkamonAnimationPlayback } from '../arkamon/preloadArkamonAnimations'
import { getArkamonAnimationAsset } from '@/components/arkamon/arkamonAnimationManifest'
import { useGameMotionPreferences, useGamePreferences } from '@/settings/gamePreferences'
import { getPreparedImageStats, setPreparedImageBudget } from '@/utils/prepareImageAsset'
import { getNativeSpriteBudget, nativeSpritePageCache } from '@/utils/spritePageCache'
import { prepareMoveVfxPlayback, preloadMoveVfxForPokemon } from '@/components/vfx/preloadVfxAssets'

export function getBattleReadinessPlan(active: readonly number[], reserves: readonly number[]) {
  const current = [...new Set(active)]
  return { current, deferred: [...new Set(reserves)].filter(id => !current.includes(id)) }
}

/** Active combatants first; reserves warm at idle, one species at a time, without blocking a turn. */
export function useBattleAssetReadiness(active: readonly number[], reserves: readonly number[]) {
  const memory = useGamePreferences(state => state.graphicsMemory)
  const { reducedMotion } = useGameMotionPreferences()
  const opponent = active[1]
  useLayoutEffect(() => {
    if (!opponent || reducedMotion) return
    if (desktopHd) {
      nativeSpritePageCache.setBudget(getNativeSpriteBudget(memory))
      if (memory !== 'low') {
        void prepareArkamonAnimationPlayback(opponent, 'front', 'hit')
        return holdOpponentAttack(opponent)
      }
      return
    }
    if (memory === 'low' || typeof VideoDecoder === 'undefined') return
    const request = new AbortController()
    // Warm the active opponent only. No turn ever awaits these downloads.
    void import('../arkamon/nativeDetail').then(async ({ prepareDetail }) => {
      for (const action of ['idle', 'attack', 'hit', 'ko', 'victory'] as const) {
        if (request.signal.aborted) return
        const asset = getArkamonAnimationAsset(opponent, 'front', action)
        if (asset) await prepareDetail(asset.src, asset.frameCount, request.signal)
      }
    }).catch(() => { /* Keep normal page playback if enhanced media is unavailable. */ })
    return () => request.abort()
  }, [opponent, reducedMotion, memory])
  const identity = active.join(':')
  const reserveIdentity = reserves.join(':')
  const [ready, setReady] = useState(false)
  const [metrics, setMetrics] = useState({ images: getPreparedImageStats(), pages: nativeSpritePageCache.stats() })
  useEffect(() => {
    setPreparedImageBudget((memory === 'low' ? 48 : 128) * 1024 * 1024)
    const timer = window.setInterval(() => setMetrics({ images: getPreparedImageStats(), pages: nativeSpritePageCache.stats() }), 1500)
    return () => window.clearInterval(timer)
  }, [memory])
  useEffect(() => {
    const plan = getBattleReadinessPlan(active, reserves)
    let cancelled = false
    let idle: number | undefined
    let timer: number | undefined
    setReady(false)
    const requests = plan.current.flatMap(id => (getPokemon(id)?.mosse ?? []).flatMap(moveId => {
      const move = getMossa(moveId)
      return move ? [prepareMoveVfxPlayback(move, 0, false)] : []
    }))
    void Promise.all(requests).then(() => { if (!cancelled) setReady(true) })
    const next = () => {
      if (cancelled) return
      const id = plan.deferred.shift()
      if (id === undefined) return
      preloadMoveVfxForPokemon([id])
      schedule()
    }
    const schedule = () => {
      if (!plan.deferred.length || cancelled) return
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(next, { timeout: 3000 })
      else timer = window.setTimeout(next, 800)
    }
    schedule()
    return () => { cancelled = true; if (idle !== undefined) window.cancelIdleCallback(idle); if (timer !== undefined) window.clearTimeout(timer) }
    // Contents are represented by stable identity keys rather than array references.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity, reserveIdentity])
  return { ready, metrics }
}
