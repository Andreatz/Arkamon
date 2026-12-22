/** Mantieni le proporzioni della plancia e delle finestre anche su schermi stretti.
 * Il manifest e Android richiedono l'orizzontale. Safari può ignorare la richiesta. */
export function installPhoneLayout() {
  const handheld = /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent)
    || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700)
  if (!handheld) return
  const root = document.documentElement
  const notice = document.getElementById('rotate-phone')!
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')!
  const portrait = matchMedia('(orientation: portrait)')
  root.dataset.phone = ''
  const visual = window.visualViewport
  const trackZoom = () => {
    // A zoom attivo il trascinamento deve spostare la pagina anche sopra la mappa.
    root.toggleAttribute('data-magnified', !!visual && visual.width < root.clientWidth * 0.98)
  }
  let width = 1280
  const update = () => {
    // Dopo una rotazione WebKit può mantenere la vecchia media query finché
    // il meta viewport non viene aggiornato. La finestra ha già le nuove misure.
    const blocked = window.innerHeight >= window.innerWidth
    root.toggleAttribute('data-portrait', blocked)
    notice.hidden = !blocked
    // In orizzontale lascia almeno 720 px logici di altezza al gioco.
    // Usa il viewport di layout, che non cambia durante il pinch.
    if (!blocked && root.clientHeight && !document.activeElement?.matches('input, textarea')) {
      const target = Math.max(1280, Math.round(720 * root.clientWidth / root.clientHeight))
      if (Math.abs(width - target) > 8) width = target
    }
    const content = blocked ? 'width=device-width, initial-scale=1.0' : `width=${width}, user-scalable=yes`
    if (viewport.content !== content) viewport.content = content
    trackZoom()
  }
  update()
  portrait.addEventListener('change', update)
  window.addEventListener('orientationchange', () => requestAnimationFrame(update))
  // WebKit può aggiornare le dimensioni di layout un fotogramma dopo resize.
  window.addEventListener('resize', () => requestAnimationFrame(update))
  visual?.addEventListener('resize', trackZoom)
  window.addEventListener('pageshow', update)
  const blockInput = (event: Event) => {
    if (notice.hidden) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click']) {
    window.addEventListener(type, blockInput, true)
  }
}
