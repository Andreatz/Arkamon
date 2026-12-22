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
  const update = () => {
    const blocked = portrait.matches
    root.toggleAttribute('data-portrait', blocked)
    notice.hidden = !blocked
    // Il layout desktop usa anche finestre montate direttamente in body.
    // Una sola larghezza logica mantiene allineate le coordinate dei tocchi.
    const content = blocked ? 'width=device-width, initial-scale=1.0' : 'width=1280'
    if (viewport.content !== content) viewport.content = content
  }
  update()
  portrait.addEventListener('change', update)
  window.addEventListener('pageshow', update)
  const blockInput = (event: Event) => {
    if (!portrait.matches) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click']) {
    window.addEventListener(type, blockInput, true)
  }
}
