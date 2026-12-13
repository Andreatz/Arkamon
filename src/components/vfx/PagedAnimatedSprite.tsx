import { useId, useLayoutEffect, useRef, useState } from 'react'
import { getSpritePlaybackSample, releaseSpriteReactionGate, type AnimatedSpriteProps, type SpritePlaybackClock } from './AnimatedSprite'
import { locateSpritePage, validateSpritePages, type SpritePage } from './spritePages'
import { nativeSpritePageCache, getNativeSpriteBudget, type SpritePageLease, type SpritePagePixels } from '@/utils/spritePageCache'
import { useVfxPlaybackPreferences } from './useVfxPlaybackPreferences'
import { useGamePreferences } from '@/settings/gamePreferences'

/** Native pages share one bounded decoder; the visible canvas survives slow page handovers. */
export function PagedAnimatedSprite(props: AnimatedSpriteProps & { pages: readonly SpritePage[] }) {
  const { src, detailSource, pages, frameWidth, frameHeight, frameCount, startFrame = 0, loop = false, paused = false,
    replayKey = 0, holdBeforeFrame, preserveFrameWhileLoading = false, className, style, responsive = false, width, height } = props
  const preferences = useVfxPlaybackPreferences(`${src}:${replayKey}`, loop)
  const speed = props.playbackSpeed ?? preferences.speed
  const memoryMode = useGamePreferences(state => state.graphicsMemory)
  const instanceId = useId()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const callbacks = useRef(props)
  callbacks.current = props
  const pauseRef = useRef(paused), reducedRef = useRef(preferences.reducedMotion), gateRef = useRef(holdBeforeFrame)
  pauseRef.current = paused; reducedRef.current = preferences.reducedMotion; gateRef.current = holdBeforeFrame
  const playback = useRef<{ releaseGate: (marker: number) => void; wake: () => void } | null>(null)
  const previousGate = useRef({ src, replayKey, marker: holdBeforeFrame })
  const [ready, setReady] = useState(false)

  const loadingDetail = useRef(false)
  // Changing size or memory settings must not reset a cue or restart the game clock.
  const enhancement = useRef<{
    clip: NonNullable<Awaited<ReturnType<typeof import('../arkamon/nativeDetail').openDetail>>>
    scale: number
    cancel: () => void
    wait: () => void
  }>()
  useLayoutEffect(() => {
    const container = canvasRef.current?.parentElement
    if (!container || !detailSource || memoryMode === 'low' || preferences.reducedMotion || typeof VideoDecoder === 'undefined') return
    const request = new AbortController()
    let startup: ReturnType<typeof setTimeout> | undefined
    let watchdog: ReturnType<typeof setTimeout> | undefined
    const repaint = () => {
      clearTimeout(watchdog)
      watchdog = undefined
      playback.current?.wake()
    }
    const finishLoading = () => {
      clearTimeout(startup)
      loadingDetail.current = false
      repaint()
    }
    const cancel = () => {
      if (request.signal.aborted) return
      request.abort()
      enhancement.current = undefined
      finishLoading()
    }
    let loading = false
    const resize = () => {
      const width = Math.max(container.clientWidth, container.getBoundingClientRect().width) * window.devicePixelRatio
      const scale = width / frameWidth
      if (enhancement.current) {
        enhancement.current.scale = Math.max(1, scale)
        repaint()
      } else if (scale > 1 && !loading) {
        loading = true
        // Keep the poster / previous action visible for a short initial download.
        // On slow connections the pages can start while the video keeps loading.
        loadingDetail.current = true
        startup = setTimeout(finishLoading, 1000)
        const total = pages.reduce((sum, page) => sum + page.frameCount, 0)
        void import('../arkamon/nativeDetail').then(module =>
          module.openDetail(detailSource, total, loop, request.signal, repaint)
        ).then(clip => {
          if (request.signal.aborted) return
          finishLoading()
          if (clip) {
            const wait = () => {
              if (watchdog !== undefined) return
              const progress = clip.progress
              watchdog = setTimeout(() => {
                watchdog = undefined
                if (clip.ready || clip.failed) repaint()
                else if (clip.progress !== progress) wait()
                else cancel()
              }, 2500)
            }
            enhancement.current = { clip, scale, cancel, wait }
            resize()
          }
        }).catch(cancel)
      }
    }
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    resize()
    return () => { observer.disconnect(); cancel() }
  }, [detailSource, pages, loop, frameWidth, frameHeight, memoryMode, preferences.reducedMotion, replayKey, speed])

  useLayoutEffect(() => {
    nativeSpritePageCache.setBudget(getNativeSpriteBudget(memoryMode))
  }, [memoryMode])

  useLayoutEffect(() => {
    const previous = previousGate.current
    previousGate.current = { src, replayKey, marker: holdBeforeFrame }
    if (previous.src === src && previous.replayKey === replayKey && previous.marker !== undefined && holdBeforeFrame === undefined) {
      playback.current?.releaseGate(previous.marker)
    }
  }, [src, replayKey, holdBeforeFrame])

  useLayoutEffect(() => { playback.current?.wake() }, [paused, preferences.reducedMotion, memoryMode])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context || !validateSpritePages(pages, pages.reduce((sum, page) => sum + page.frameCount, 0), frameWidth, frameHeight)) {
      callbacks.current.onError?.(); return
    }
    let active = true, raf = 0, started = false, completed = false, cueReached = false, readyNotified = false
    let currentLease: SpritePageLease | null = null, currentPage = -1, pixels: SpritePagePixels | undefined
    let stalledAt: number | undefined, pausedAt: number | undefined, nextPrepared = -1
    let pendingSample: ReturnType<typeof getSpritePlaybackSample> | undefined
    let frame = 0
    let painted: { frame: number; pixels: SpritePagePixels; hd: boolean } | undefined
    const wake = () => { if (active && !raf) raf = requestAnimationFrame(tick) }
    const totalFrames = pages.reduce((sum, page) => sum + page.frameCount, 0)
    const safeStart = Math.max(0, Math.min(startFrame, totalFrames - 1))
    const count = Math.max(1, Math.min(frameCount, totalFrames - safeStart))
    const frameMs = 1000 / Math.max(1, props.fps * speed)
    const durationMs = props.durationMs === undefined ? count * frameMs : props.durationMs / speed
    const clock: SpritePlaybackClock = { startedAt: 0, hasStarted: false }
    const cue = props.cueFrame === undefined ? undefined : Math.max(0, Math.min(props.cueFrame, count - 1))
    const updateMetrics = () => {
      const stats = nativeSpritePageCache.stats()
      canvas.dataset.spriteDecodedBytes = String(stats.decodedBytes)
      canvas.dataset.spriteDecodedBudget = String(stats.budgetBytes)
      canvas.dataset.spritePage = String(currentPage)
      canvas.dataset.spriteFrame = String(safeStart + frame)
      if (canvas.parentElement) {
        canvas.parentElement.dataset.spriteFrame = String(safeStart + frame)
        canvas.parentElement.dataset.spritePage = String(currentPage)
        canvas.parentElement.dataset.spriteHeld = canvas.dataset.spriteHeld ?? 'false'
      }
    }
    const fail = () => {
      if (!active) return
      active = false; enhancement.current?.cancel(); cancelAnimationFrame(raf); currentLease?.release(); currentLease = null
      callbacks.current.onError?.()
    }
    const ensurePage = (absolute: number) => {
      const located = locateSpritePage(pages, absolute)
      if (located.pageIndex !== currentPage) {
        currentLease?.release()
        currentPage = located.pageIndex; pixels = undefined
        currentLease = nativeSpritePageCache.acquire(located.page)
        pixels = currentLease.pixels
        const requestedPage = currentPage
        void currentLease.ready.then(resource => {
          if (!active || requestedPage !== currentPage) return
          pixels = resource
          wake()
        }, fail)
      }
      return located
    }
    const draw = (candidate: number) => {
      const absolute = safeStart + candidate
      const located = ensurePage(absolute)
      // Start decoding while the alpha page is in flight.
      const detail = enhancement.current
      const video = detail?.clip.frame(absolute)
      if (!pixels || loadingDetail.current) return false
      if (detail && !video && !detail.clip.failed) {
        // Do not clear the last sharp frame or chase a moving target at 2×.
        // The decoder wakes us when this exact presentation frame is ready.
        detail.wait()
        return false
      }
      // Only the video crop can contain non-transparent pixels. Keep the same padded
      // coordinate system in CSS without allocating the empty border at HD resolution.
      const [x, y, w, h] = detail?.clip.rect ?? [0, 0, frameWidth, frameHeight]
      const [outWidth, outHeight] = detail ? detail.clip.size(detail.scale) : [w, h]
      if (painted?.frame === absolute && painted.pixels === pixels && canvas.width === outWidth && canvas.height === outHeight && (painted.hd || !video)) return true
      const startedAt = performance.now()
      try {
        // Resize only on a successful draw, so a pending clip keeps its predecessor visible.
        if (canvas.width !== outWidth) canvas.width = outWidth
        if (canvas.height !== outHeight) canvas.height = outHeight
        if (detail || canvas.style?.position) {
          canvas.style.position = detail ? 'absolute' : ''
          canvas.style.left = detail ? x / frameWidth * 100 + '%' : ''
          canvas.style.top = detail ? y / frameHeight * 100 + '%' : ''
          canvas.style.width = w / frameWidth * 100 + '%'
          canvas.style.height = h / frameHeight * 100 + '%'
        }
        context.clearRect(0, 0, canvas.width, canvas.height)
        context.drawImage(pixels.image, located.col * frameWidth + x, located.row * frameHeight + y, w, h, 0, 0, canvas.width, canvas.height)
      } catch { fail(); return false }
      frame = candidate
      let hd = false
      if (video && detail) {
        try {
          detail.clip.paint(context, video)
          hd = true
        } catch { detail.cancel() }
      }
      painted = { frame: absolute, pixels, hd }
      canvas.dataset.spriteDetail = hd ? 'video' : 'page'
      canvas.dataset.spriteDrawSource = pixels.kind
      canvas.dataset.spriteDrawSrc = located.page.src
      canvas.dataset.spriteDrawMs = (performance.now() - startedAt).toFixed(2)
      updateMetrics()
      if (!readyNotified) { readyNotified = true; setReady(true); callbacks.current.onReady?.() }
      const next = (located.pageIndex + 1) % pages.length
      if (next !== nextPrepared && (loop || next > located.pageIndex) && !pauseRef.current && !reducedRef.current) {
        nextPrepared = next
        // Only one next page is warmed; every renderer shares and evicts through the same budget.
        void nativeSpritePageCache.prepare(pages[next])
      }
      return true
    }
    const notifyCue = (candidate: number) => {
      if (cueReached || cue === undefined || candidate < cue) return
      cueReached = true; callbacks.current.onCue?.()
    }
    const complete = () => {
      if (completed) return
      completed = true; canvas.dataset.spritePlayback = 'complete'
      if (canvas.parentElement) canvas.parentElement.dataset.spritePlayback = 'complete'
      callbacks.current.onComplete?.()
    }
    const onStart = () => { if (started) return; started = true; clock.hasStarted = true; clock.startedAt = performance.now(); callbacks.current.onStart?.() }
    const tick = () => {
      raf = 0
      if (!active) return
      const timestamp = performance.now()
      const resting = pauseRef.current || reducedRef.current
      if (resting) {
        pausedAt ??= timestamp
        if (pendingSample && !reducedRef.current) return
        const target = reducedRef.current && !loop && !pauseRef.current ? count - 1 : frame
        if (draw(target) && reducedRef.current && !pauseRef.current) { onStart(); notifyCue(target); complete() }
        return
      }
      if (pausedAt !== undefined) {
        // A pending page already accounts for this interval below.
        if (clock.hasStarted && stalledAt === undefined) clock.startedAt += timestamp - pausedAt
        pausedAt = undefined
      }
      if (completed) { draw(frame); return }
      if (!started) {
        if (!draw(0)) return
        onStart()
        // The first draw can be slow; do not sample an older timestamp against its later start clock.
        wake(); return
      }
      if (stalledAt !== undefined && !pixels) return
      if (stalledAt !== undefined && pixels) {
        const delay = timestamp - stalledAt
        clock.startedAt += delay
        if (clock.resumedAt !== undefined) clock.resumedAt += delay
        stalledAt = undefined
      }
      const gate = gateRef.current === undefined ? undefined : Math.max(0, Math.min(gateRef.current, count - 1))
      const sample = pendingSample ?? getSpritePlaybackSample(clock, timestamp, frameMs, gate)
      const candidate = loop ? sample.rawFrame % count : Math.min(count - 1, sample.rawFrame)
      if (!draw(candidate)) {
        pendingSample = sample
        // Page I/O pauses playback. A video retry keeps the original clock:
        // after painting the requested pair the next tick can catch up.
        if (!pixels) stalledAt ??= timestamp
        return
      }
      pendingSample = undefined
      canvas.dataset.spriteHeld = String(sample.held)
      if (canvas.parentElement) canvas.parentElement.dataset.spriteHeld = String(sample.held)
      notifyCue(candidate)
      if (!loop && !sample.held && (sample.elapsed >= durationMs || sample.rawFrame >= count)) { complete(); return }
      wake()
    }
    const state = { wake, releaseGate: (marker: number) => {
      const reaction = releaseSpriteReactionGate(clock, performance.now(), frameMs, marker)
      if (reaction === undefined) return
      pendingSample = undefined
      stalledAt = undefined
      if (draw(reaction)) { canvas.dataset.spriteHeld = 'false'; notifyCue(reaction) }
      else pendingSample = { rawFrame: reaction, held: false, elapsed: reaction * frameMs }
      wake()
    } }
    playback.current = state
    setReady(false)
    if (!preserveFrameWhileLoading) context.clearRect(0, 0, frameWidth, frameHeight)
    ensurePage(safeStart)
    raf = requestAnimationFrame(tick)
    return () => { active = false; cancelAnimationFrame(raf); currentLease?.release(); if (playback.current === state) playback.current = null }
  }, [src, replayKey, pages, frameWidth, frameHeight, frameCount, startFrame, loop, props.fps, props.durationMs, props.cueFrame, speed, preserveFrameWhileLoading])

  return <div className={className} data-sprite-instance={instanceId} data-sprite-src={src} data-sprite-renderer="paged-canvas"
    data-sprite-frame={startFrame} data-sprite-fps={props.fps * speed} data-sprite-frame-count={frameCount}
    data-sprite-paused={paused} data-sprite-ready={ready} data-sprite-hold-before-frame={holdBeforeFrame}
    data-sprite-playback={!ready ? 'loading' : paused ? 'paused' : 'playing'}
    style={{ width: responsive ? '100%' : width, height: responsive ? '100%' : height, ...style }} aria-hidden="true">
    <canvas ref={canvasRef} width={frameWidth} height={frameHeight} style={{ display: 'block', width: '100%', height: '100%' }} aria-hidden="true" />
  </div>
}
