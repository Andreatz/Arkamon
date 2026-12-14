import { desktopHd } from '@/utils/desktopHd'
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

  // Changing size or memory settings must not reset a cue or restart the game clock.
  const enhancement = useRef<{
    clip: NonNullable<Awaited<ReturnType<typeof import('../arkamon/nativeDetail').openDetail>>>
    scale: number
    cancel: () => void
  }>()
  useLayoutEffect(() => {
    const container = canvasRef.current?.parentElement
    if (!container || !detailSource || memoryMode === 'low' || preferences.reducedMotion || typeof VideoDecoder === 'undefined') return
    const request = new AbortController()
    const repaint = () => playback.current?.wake()
    const cancel = () => {
      if (request.signal.aborted) return
      request.abort()
      enhancement.current = undefined
      repaint()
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
        const total = pages.reduce((sum, page) => sum + page.frameCount, 0)
        void import('../arkamon/nativeDetail').then(module =>
          module.openDetail(detailSource, total, loop, request.signal, repaint)
        ).then(clip => {
          if (request.signal.aborted || !clip) return
          enhancement.current = { clip, scale, cancel }
          resize()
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
    const context = canvas.getContext('2d')
    if (!context || !validateSpritePages(pages, pages.reduce((sum, page) => sum + page.frameCount, 0), frameWidth, frameHeight)) {
      callbacks.current.onError?.(); return
    }
    let active = true, raf = 0, started = false, completed = false, cueReached = false, readyNotified = false
    let pageDeadline: ReturnType<typeof setTimeout> | undefined
    let currentLease: SpritePageLease | null = null, currentPage = -1, pixels: SpritePagePixels | undefined
    let stalledAt: number | undefined, pausedAt: number | undefined, nextPrepared = -1
    let pendingSample: ReturnType<typeof getSpritePlaybackSample> | undefined
    let frame = 0
    let painted: { frame: number; pixels: SpritePagePixels; video?: object } | undefined
    let lastHD = 0, missedDraws = 0, progress = -1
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
      clearTimeout(pageDeadline)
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
        // An unavailable page should use the existing procedural battle
        // fallback, not leave the turn frozen for the 15 s network timeout.
        clearTimeout(pageDeadline)
        if (!pixels && !loop && (localHD || detailSource && memoryMode !== 'low' && !reducedRef.current)) {
          pageDeadline = setTimeout(fail, 700)
        }
        const requestedPage = currentPage
        void currentLease.ready.then(resource => {
          if (!active || requestedPage !== currentPage) return
          clearTimeout(pageDeadline)
          pixels = resource
          wake()
        }, fail)
      }
      return located
    }
    const localHD = desktopHd && pages[0].src.startsWith('/sprites/arkamon-hd/')
    const holdLastPose = localHD && !loop && pages[0].src.includes('/ko/')
    let predictedStep = 1, lastSample = 0
    const warming = new Set<number>()
    const warm = (index: number) => {
      if (warming.has(index) || nativeSpritePageCache.ready(pages[index]) || warming.size >= 4) return
      warming.add(index)
      void nativeSpritePageCache.prepare(pages[index]).finally(() => warming.delete(index))
    }
    const draw = (candidate: number) => {
      let absolute = safeStart + candidate
      // The clock owns impact and completion. A slow disk may cost a pose,
      // but never extend the turn or block it on every page boundary.
      if (localHD && started && painted && !pauseRef.current && !reducedRef.current && (!holdLastPose || candidate < count - 1)) {
        const { pageIndex } = locateSpritePage(pages, absolute)
        const delta = (candidate - lastSample + count) % count
        if (delta) predictedStep = Math.min(12, delta)
        lastSample = candidate
        for (let i = 1; i <= 3; i++) {
          const ahead = candidate + i * predictedStep
          if (!loop && ahead >= count) break
          warm(locateSpritePage(pages, safeStart + ahead % count).pageIndex)
        }
        if (!nativeSpritePageCache.ready(pages[pageIndex])) {
          warm(pageIndex)
          // Use the nearest complete page in this pass of the clip.
          let previous = pageIndex - 1
          while (previous >= 0 && !nativeSpritePageCache.ready(pages[previous])) previous--
          if (previous < 0) return true
          const page = pages[previous]
          absolute = page.firstFrame + page.frameCount - 1
          if (absolute < safeStart || (absolute <= painted.frame && painted.frame <= safeStart + candidate)) return true
        }
      }
      const located = ensurePage(absolute)
      if (!pixels) return false
      const next = (located.pageIndex + 1) % pages.length
      if (next !== nextPrepared && (loop || next > located.pageIndex) && !pauseRef.current && !reducedRef.current) {
        nextPrepared = next
        const ahead = localHD && !started ? 3 : 1
        for (let i = 1; i <= ahead && i < pages.length; i++) {
          const upcoming = located.pageIndex + i
          if (upcoming >= pages.length && !loop) break
          if (localHD) warm(upcoming % pages.length)
          else void nativeSpritePageCache.prepare(pages[upcoming % pages.length])
        }
      }
      const detail = enhancement.current
      const now = performance.now()
      const video = detail?.clip.frame(absolute, pixels.image, located.col * frameWidth, located.row * frameHeight, detail.scale)
      // The game clock and cue delivery never depend on the HD worker.
      // Keep a recent sharp frame while the next one is being composited.
      if (detail && progress !== detail.clip.progress) {
        progress = detail.clip.progress
        missedDraws = 0
      }
      if (video && painted?.video === video && (now - lastHD < 220 || ++missedDraws < 5)) {
        frame = candidate
        return true
      }
      const fresh = video && video !== painted?.video ? video : undefined
      const [x, y, w, h] = fresh && detail ? detail.clip.rect : [0, 0, frameWidth, frameHeight]
      const [outWidth, outHeight] = fresh && detail ? detail.clip.size(detail.scale) : [w, h]
      if (!fresh && painted?.frame === absolute && painted.pixels === pixels) return true
      const startedAt = performance.now()
      try {
        // Resize only on a successful draw, so a pending clip keeps its predecessor visible.
        if (canvas.width !== outWidth) canvas.width = outWidth
        if (canvas.height !== outHeight) canvas.height = outHeight
        if (detail || canvas.style?.position) {
          canvas.style.position = fresh ? 'absolute' : ''
          canvas.style.left = fresh ? x / frameWidth * 100 + '%' : ''
          canvas.style.top = fresh ? y / frameHeight * 100 + '%' : ''
          canvas.style.width = w / frameWidth * 100 + '%'
          canvas.style.height = h / frameHeight * 100 + '%'
        }
        context.clearRect(0, 0, canvas.width, canvas.height)
        if (fresh && detail) {
          detail.clip.paint(context, fresh)
          lastHD = now
          missedDraws = 0
        } else {
          context.drawImage(pixels.image, located.col * frameWidth, located.row * frameHeight, w, h, 0, 0, w, h)
        }
      } catch { fail(); return false }
      frame = absolute - safeStart
      painted = { frame: absolute, pixels, video }
      if (fresh) canvas.dataset.spriteVideoFrame = String(fresh.index % totalFrames)
      else delete canvas.dataset.spriteVideoFrame
      canvas.dataset.spriteDetail = fresh ? 'video' : localHD ? 'local-hd' : 'page'
      canvas.dataset.spriteDrawSource = pixels.kind
      canvas.dataset.spriteDrawSrc = located.page.src
      canvas.dataset.spriteDrawMs = (performance.now() - startedAt).toFixed(2)
      updateMetrics()
      if (!readyNotified) { readyNotified = true; setReady(true); callbacks.current.onReady?.() }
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
        // Brief page handovers retain the exact pose and its cue.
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
    return () => { active = false; clearTimeout(pageDeadline); cancelAnimationFrame(raf); currentLease?.release(); if (playback.current === state) playback.current = null }
  }, [src, replayKey, pages, frameWidth, frameHeight, frameCount, startFrame, loop, props.fps, props.durationMs, props.cueFrame, speed, preserveFrameWhileLoading])

  return <div className={className} data-sprite-instance={instanceId} data-sprite-src={src} data-sprite-renderer="paged-canvas"
    data-sprite-frame={startFrame} data-sprite-fps={props.fps * speed} data-sprite-frame-count={frameCount}
    data-sprite-paused={paused} data-sprite-ready={ready} data-sprite-hold-before-frame={holdBeforeFrame}
    data-sprite-playback={!ready ? 'loading' : paused ? 'paused' : 'playing'}
    style={{ width: responsive ? '100%' : width, height: responsive ? '100%' : height, ...style }} aria-hidden="true">
    <canvas ref={canvasRef} width={frameWidth} height={frameHeight} style={{ display: 'block', width: '100%', height: '100%', willChange: detailSource && !paused ? 'transform' : undefined }} aria-hidden="true" />
  </div>
}
