import { useEffect, useRef, useState } from 'react'
import { AudienceQrCode } from '@/audience/AudienceQrCode'
import type { AudienceRoundRequest, AudienceRound, AudienceTurnStatus } from '@/audience/types'
import { makeDialogBackgroundInert } from './modalFocus'
import './battleAudienceOverlay.css'

export function BattleAudienceOverlay({ request, round, status, remainingMs, error, joinUrl,
  onRetry, onCloseEarly, onFallback }: {
  request: AudienceRoundRequest
  round: AudienceRound | null
  status: AudienceTurnStatus
  remainingMs: number
  error: string | null
  joinUrl: string
  onRetry: () => void
  onCloseEarly: () => void | Promise<void>
  onFallback: () => void
}) {
  const [showControls, setShowControls] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const firstButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!root.current) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const release = makeDialogBackgroundInert(root.current)
    // Opening disables the close command. Keep initial focus inside the dialog
    // instead of attempting to focus a disabled element in the inert background.
    if (firstButton.current && !firstButton.current.disabled) firstButton.current.focus()
    else root.current.focus()
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const items = [...root.current!.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], [tabindex="0"]')]
      const first = items[0], last = items[items.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === root.current)) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === root.current)) { event.preventDefault(); first?.focus() }
    }
    root.current.addEventListener('keydown', trap)
    const element = root.current
    return () => { element.removeEventListener('keydown', trap); release(); previous?.focus() }
  }, [])
  useEffect(() => {
    const dialog = root.current, command = firstButton.current
    if (!dialog || !command) return
    const focused = document.activeElement
    // Preserve a deliberate choice of the fallback button, but recover focus
    // when the formerly focused close command becomes disabled in flight.
    if (dialog.contains(focused) && focused !== dialog && focused !== command) return
    if (command.disabled) dialog.focus()
    else command.focus()
  }, [status])
  const time = `${Math.max(0, Math.ceil(remainingMs / 1000))} s`
  // Sullo schermo condiviso le opzioni private non devono entrare nel DOM.
  if (request.channel === 'boss') {
    const failed = status === 'error'
    return <div ref={root} className="battle-audience-overlay" role="dialog" aria-modal="true" aria-label="Comando dell’ospite" tabIndex={-1}>
      <section className="battle-guest-wait">
        {failed ? <p role="status">{error ?? 'Collegamento interrotto.'}</p> :
          <div role="timer" aria-label="Tempo rimanente">
            <button type="button" ref={firstButton} className="battle-guest-clock" aria-expanded={showControls}
              aria-description="Mostra o nascondi i comandi della regia" onClick={() => setShowControls(open => !open)}>
              {status === 'idle' || status === 'opening' ? '…' : time}
            </button>
          </div>}
        {(failed || showControls) && <footer>
          {failed && <button ref={firstButton} className="arka-button" onClick={() => { setShowControls(false); onRetry() }}>Riprova collegamento</button>}
          <button className="arka-button-secondary" onClick={onFallback}>Regia: usa la scelta automatica</button>
        </footer>}
      </section>
    </div>
  }
  const counts = round?.turnKey === request.turnKey ? round.counts : [0, 0, 0]
  const total = counts.reduce((sum, value) => sum + value, 0)
  return <div ref={root} className="battle-audience-overlay" role="dialog" aria-modal="true" aria-label="Votazione del pubblico" tabIndex={-1}>
    <section className="battle-audience-card">
      <header><div><p className="battle-audience-channel">Pubblico NPC</p>
        <h2>Il pubblico sceglie la mossa</h2><p>{request.pokemon.name} · livello {request.pokemon.level} · {request.trainer.name}</p></div>
        <strong className="battle-audience-timer" role="timer" aria-label="Tempo di votazione">
          {status === 'opening' || status === 'closing' ? '…' : status === 'error' ? '!' : time}
        </strong></header>
      <div className="battle-audience-content"><div className="battle-audience-options">
        {request.options.map((option) => <div key={option.index} className="battle-audience-option">
          <div><strong>{option.name}</strong><span>{option.type} · {option.description}{option.uses && ` · Usi rimasti ${option.uses.remaining}/${option.uses.max}`}</span></div>
          <b>{counts[option.index]} {counts[option.index] === 1 ? 'voto' : 'voti'}</b>
        </div>)}
        <p role="status">{status === 'error' ? error ?? 'Collegamento interrotto. Riprova oppure continua senza votazione.'
          : status === 'opening' ? 'Apertura della votazione…' : status === 'closing' ? 'Chiusura della votazione…' : `${total} ${total === 1 ? 'voto ricevuto' : 'voti ricevuti'}`}</p>
        <p className="battle-audience-rules">Un voto per turno, modificabile fino alla chiusura. In parità si sorteggia fra le mosse più votate; senza voti sceglie il rivale.</p>
      </div>{joinUrl && <aside><AudienceQrCode url={joinUrl} label="Inquadra per votare dal telefono" /></aside>}</div>
      <footer>{status === 'error' ? <button ref={firstButton} className="arka-button" onClick={onRetry}>Riprova collegamento</button>
        : <button ref={firstButton} className="arka-button" disabled={status !== 'open'} onClick={() => void onCloseEarly()}>{status === 'closing' ? 'Chiusura in corso…' : 'Chiudi votazione'}</button>}
        <button className="arka-button-secondary" onClick={onFallback}>Continua senza votazione</button></footer>
    </section>
  </div>
}
