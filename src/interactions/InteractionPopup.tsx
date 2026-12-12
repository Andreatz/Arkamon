import { puntoInterazione, puoInteragire } from '@/engine/turnoOverworld'
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { getShopItem } from '@/shop/catalog'
import { useGameStore } from '@/store/gameStore'
import { useInteractionStore } from './interactionStore'
import { interactionRequirementMessage, interactionVisibleOnMap, isInteractionComplete, isReadOnlyDialogue } from './runtime'
import { interactionPublicTitle, interactionTrigger, type InteractionDefinition } from './types'
import { placeLabel } from '@/utils/placeLabel'
import { assetUrl } from '@/utils/assetUrl'
import { openPlayerUi } from '@/player-ui/navigation'
import { GameButton } from '@/components/ui/GameButton'
import { LineIcon } from '@/ui-system/LineIcon'
import { makeDialogBackgroundInert } from '@/components/battle/modalFocus'
import { interactionPortrait, portraitUrl } from '@/data/npcPortraits'
import { placeVignetteUrl } from '@/data/placeVignettes'
import './interactions.css'
import './interactionPopup.css'

/** Icona del tipo di interazione, quando l'NPC non ha un ritratto. */
const INTERACTION_ICONS: Record<string, string> = {
  trainer: 'icon-challenges', bush: 'category-capture', encounter: 'category-capture', shop: 'icon-shop', heal: 'category-heal',
  travel: 'icon-map', check: 'category-status', penalty: 'icon-bag', hold: 'icon-options',
}

/** Cornice dipinta (`scripts/assets/build-dialog-frame.py`): fuori dal pacchetto d'avvio, come le immagini degli NPC. */
const FRAME_STYLE = {
  '--dialog-frame': `url("${assetUrl('/ui/dialog/frame.webp')}")`,
} as CSSProperties

interface InteractionPopupProps {
  open: boolean
  onClose: () => void
  mapId: string
  nodeId: string
  placeName: string
  inputBlocked?: boolean
  onShopOpened?: () => void
}

/**
 * Interazioni del pallino (4 dicembre 2026, richiesta dell'utente): un riquadro sopra la mappa, non più una
 * schermata a parte. A sinistra il ritratto dell'NPC a mezzo busto, in basso la finestra di dialogo con la
 * battuta, le condizioni e il comando. Con più interazioni sullo stesso pallino si sceglie dalle linguette.
 * Dopo il comando la finestra mostra la risposta (l'esito privato compreso) al posto della battuta.
 */
export function InteractionPopup({ open, onClose, mapId, nodeId, placeName, inputBlocked = false, onShopOpened }: InteractionPopupProps) {
  const definitions = useInteractionStore((s) => s.interactions)
  const playerId = useGameStore((s) => s.giocatoreAttivo)
  const player1 = useGameStore((s) => s.giocatore1)
  const player2 = useGameStore((s) => s.giocatore2)
  const progress = useGameStore((s) => s.interactionProgress)
  // 7 dicembre 2026: le posizioni servono ai requisiti «con l'altro giocatore» (Eddy e Paz, il comizio di Trono):
  // senza, il riquadro credeva l'altro giocatore assente e lasciava il comando spento.
  const posizione1 = useGameStore((s) => s.posizione1)
  const posizione2 = useGameStore((s) => s.posizione2)
  const posizioniLocali1 = useGameStore((s) => s.posizioniLocali1)
  const posizioniLocali2 = useGameStore((s) => s.posizioniLocali2)
  const turn = useGameStore((s) => s.turnoOverworld)
  const battle = useGameStore((s) => s.battaglia)
  const execute = useGameStore((s) => s.eseguiInterazioneConfigurata)
  const [index, setIndex] = useState(0)
  const [replies, setReplies] = useState<Record<string, string>>({})
  useEffect(() => { setIndex(0); setReplies({}) }, [playerId, mapId, nodeId, open])
  const titleId = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open || !dialog.current) return
    const element = dialog.current
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const release = makeDialogBackgroundInert(element)
    close.current?.focus()
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return }
      if (event.key !== 'Tab') return
      const controls = Array.from(element.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]')).filter((control) => control.getClientRects().length)
      const first = controls[0], last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    element.addEventListener('keydown', keyboard)
    return () => { element.removeEventListener('keydown', keyboard); release(); before?.focus() }
  }, [open, onClose])

  const onPoint = definitions.filter((entry) => entry.mapId === mapId && entry.nodeId === nodeId && entry.enabled && interactionVisibleOnMap(entry, progress, playerId))
  // Gli eventi all'arrivo partono da soli: qui restano solo le attività da avviare col comando.
  const available = onPoint.filter((entry) => interactionTrigger(entry) === 'interact')
  const entry: InteractionDefinition | undefined = available[Math.min(index, available.length - 1)]
  const portrait = entry ? interactionPortrait(entry) : undefined
  // 11 dicembre 2026: senza un NPC il riquadro mostra l'illustrazione del luogo, quando c'è.
  const stageImage = portrait ? portraitUrl(portrait) : entry ? placeVignetteUrl(entry.title) : undefined
  const reply = entry ? replies[entry.id] : undefined

  const state = { giocatore1: player1, giocatore2: player2, interactionProgress: progress, posizione1, posizione2, posizioniLocali1, posizioniLocali2 }
  const owner = playerId === 1 ? player1 : player2
  const explored = entry?.action.kind === 'bush' && (owner.cespugliVisitati.has(`${entry.mapId}:${entry.action.bush}`) || isInteractionComplete(progress, entry, playerId))
  const scent = !!explored && (owner.inventario['special-scent'] ?? 0) > 0
  const done = !!entry && !scent && !entry.repeatable && (explored || isInteractionComplete(progress, entry, playerId))
  const requirement = entry ? interactionRequirementMessage(state, entry, playerId) : null
  const disabled = !entry || inputBlocked || !!battle || !!progress.pendingBattle || done || !!requirement || !(puoInteragire(turn, playerId, entry && puntoInterazione(entry.mapId, entry.nodeId))
    || (entry?.action.kind === 'shop' && turn.giocatoreAttivo === playerId && turn.negozioPagato === puntoInterazione(entry.mapId, entry.nodeId)))
  const resources = (value: InteractionDefinition['reward']) => [value.coins ? `${value.coins} monete` : '',
    ...Object.entries(value.items).filter(([, quantity]) => (quantity ?? 0) > 0).map(([id, quantity]) => `${quantity} ${getShopItem(id)?.name ?? id}`)].filter(Boolean).join(' e ')
  const reward = entry ? resources(entry.reward) : ''
  const cost = entry ? resources(entry.cost) : ''
  const encounter = !!entry && ['trainer', 'bush', 'encounter'].includes(entry.action.kind)
  const label = !entry ? '' : done ? 'Completata' : scent ? 'Usa Profumo speciale' : entry.action.kind === 'shop' ? 'Apri Arkastore'
    : entry.action.kind === 'heal' ? 'Cura la squadra' : encounter ? 'Avvia incontro' : entry.action.kind === 'travel' ? 'Parti'
      : entry.action.kind === 'check' ? 'Tenta la prova' : 'Interagisci'
  // 6 dicembre 2026 (richiesta dell'utente): parlare con un NPC è l'interazione e consuma un'azione. Prima del
  // comando il riquadro dice solo chi c'è; dopo, la battuta si rilegge senza altri costi e il comando sparisce.
  const readOnly = !!entry && isReadOnlyDialogue(entry)
  const heard = readOnly && (isInteractionComplete(progress, entry!, playerId)
    || progress[playerId === 1 ? 'log1' : 'log2'].some((line) => line.interactionId === entry!.id))
  const teaser = entry ? (portrait ? `${interactionPublicTitle(entry.title)} è qui. Interagisci per ascoltare che cosa ha da dirti.`
    : 'Interagisci per guardare da vicino.') : ''
  const text = reply ?? (readOnly && !heard ? teaser : entry?.dialogue?.trim() ?? '')
  const run = (esito?: 'success' | 'failure') => {
    if (!entry) return
    const result = execute(playerId, entry.id, esito)
    setReplies((current) => ({ ...current, [entry.id]: result.message }))
    if (result.ok && entry.action.kind === 'shop') {
      onShopOpened?.()
      openPlayerUi('negozio', { playerId, shopInteractionId: entry.id })
    }
  }

  return <div ref={dialog} hidden={!open} role="dialog" aria-modal="true" aria-label="Interazioni del punto" className="interaction-popup" style={FRAME_STYLE}>
    <div className="interaction-popup-scrim" aria-hidden="true" onClick={onClose} />
    <div className="interaction-popup-stage" data-portrait={stageImage ? 'true' : undefined}>
      {stageImage && <img key={entry!.id} className={`interaction-popup-portrait${portrait ? '' : ' is-place'}`} src={stageImage} alt="" aria-hidden="true" draggable={false} />}
      <section className="interaction-popup-box" aria-labelledby={titleId} data-kind={entry?.action.kind}>
        <img className="interaction-popup-gem" data-edge="top" src={assetUrl('/ui/dialog/gem-top.webp')} alt="" aria-hidden="true" draggable={false} />
        <img className="interaction-popup-gem" data-edge="bottom" src={assetUrl('/ui/dialog/gem-bottom.webp')} alt="" aria-hidden="true" draggable={false} />
        <header className="interaction-popup-head">
          {entry && !stageImage && <span className="interaction-popup-medal" aria-hidden="true"><LineIcon id={INTERACTION_ICONS[entry.action.kind] ?? 'icon-activity'} /></span>}
          <div className="interaction-popup-heading">
            <span className="interaction-popup-place">{placeName}</span>
            <h2 id={titleId}>{entry?.title ?? 'Nessuna interazione'}</h2>
          </div>
          {available.length > 1 && <span className="interaction-popup-count">{index + 1} / {available.length}</span>}
        </header>
        {available.length > 1 && <nav className="interaction-popup-choices" aria-label="Interazioni sul pallino">
          {available.map((choice, position) => <button key={choice.id} type="button" aria-pressed={position === index}
            data-done={!choice.repeatable && isInteractionComplete(progress, choice, playerId) || undefined} onClick={() => setIndex(position)}>{choice.title}</button>)}
        </nav>}
        <div className="interaction-popup-body">
          {entry ? <>
            <p key={`${entry.id}:${reply ? 'reply' : 'line'}`} className="interaction-popup-text" data-reply={reply ? 'true' : undefined} aria-live="polite">{text}</p>
            {!readOnly && <div className="configured-interaction-meta">
              <span>{entry.scope === 'shared' ? 'Una volta per la partita: il premio va a chi la completa' : 'Ogni giocatore la completa per conto suo'}</span>
              {entry.repeatable && <span>Ripetibile</span>}
              {cost && <span data-kind="cost">Costo: {cost}</span>}
              {entry.action.kind === 'check' && <span data-kind="check">Prova: d{entry.action.die} ≥ {entry.action.target}</span>}
              {entry.action.kind === 'travel' && <span>Destinazione: {placeLabel(entry.action.mapId)}</span>}
              {entry.action.kind === 'hold' && <span data-kind="cost">Fermo: {entry.action.turns === 1 ? '1 turno' : `${entry.action.turns} turni`}</span>}
              {reward && <span data-kind="reward">Ricompensa: {reward}{encounter ? ' (dopo vittoria o cattura)' : ''}</span>}
            </div>}
            {requirement && <p className="configured-interaction-requirement">{requirement}</p>}
          </> : <p className="interaction-popup-text">{onPoint.length ? 'Su questo pallino ci sono solo eventi che partono da soli.' : 'Non ci sono interazioni definite su questo pallino.'}</p>}
        </div>
        <footer className="interaction-popup-actions">
          {/* 7 dicembre 2026: la prova dal vivo (volantini «Affare o Fuffa?») ha solo l'esito, deciso al tavolo. */}
          {entry && !heard && entry.action.kind === 'manual' && !done && <>
            <GameButton tone="primary" disabled={disabled} onClick={() => run('success')}>Successo</GameButton>
            <GameButton disabled={disabled} onClick={() => run('failure')}>Fallimento</GameButton>
          </>}
          {entry && !heard && (entry.action.kind !== 'manual' || done) && <GameButton tone="primary" disabled={disabled} onClick={() => run()}>{label}</GameButton>}
          <GameButton ref={close} onClick={onClose}>Chiudi</GameButton>
        </footer>
      </section>
    </div>
  </div>
}
