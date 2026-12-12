import { useGameStore } from '@/store/gameStore'
import { GameButton } from '@/components/ui/GameButton'
import { LineIcon } from '@/ui-system/LineIcon'
import { portraitUrl } from '@/data/npcPortraits'
import { placeVignetteUrl } from '@/data/placeVignettes'
import './interactionNotice.css'

/** Eventi all'arrivo e turni saltati (29 novembre 2026): uno alla volta, chiusi da chi gioca. */
export function InteractionNoticeDialog() {
  const notices = useGameStore(state => state.avvisoInterazione)
  const close = useGameStore(state => state.chiudiAvvisoInterazione)
  const notice = notices?.[0]
  const playerName = useGameStore(state => notice ? state[notice.playerId === 1 ? 'giocatore1' : 'giocatore2'].nome : '')
  if (!notice) return null
  const image = notice.portrait ? portraitUrl(notice.portrait) : placeVignetteUrl(notice.title)
  const name = playerName || `Giocatore ${notice.playerId}`
  return <div className="interaction-notice-backdrop">
    <section role="alertdialog" aria-modal="true" aria-labelledby="interaction-notice-title" aria-describedby="interaction-notice-text" className="interaction-notice" data-portrait={image ? 'true' : undefined}>
      {image
        ? <img className={notice.portrait ? 'interaction-notice-portrait' : 'interaction-notice-place'} src={image} alt="" aria-hidden="true" draggable={false} />
        : <span className="interaction-notice-icon" aria-hidden="true"><LineIcon id={notice.title === 'Turno saltato' ? 'icon-options' : 'icon-activity'} /></span>}
      <span className="interaction-notice-kicker">{notice.kicker ?? name}</span>
      <h2 id="interaction-notice-title">{notice.title}</h2>
      <p id="interaction-notice-text">{notice.message}</p>
      <GameButton tone="primary" onClick={close} autoFocus>{notices!.length > 1 ? 'Avanti' : 'Continua'}</GameButton>
    </section>
  </div>
}
