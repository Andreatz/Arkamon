import { usePlayerSprite } from '@/solo/usePlayerSprite'
import { useEffect, useState, type CSSProperties } from 'react'
import { playSfx } from '@/utils/soundManager'
import { useGameMotionPreferences } from '@/settings/gamePreferences'
import { useGameStore } from '@store/gameStore'
import { getAllenatore } from '@data/index'
import { assetUrl } from '@/utils/assetUrl'
import { gameArtUrl } from '@/ui-system/GameArt'
import type { SplashArtwork } from '@/player-ui/reference/splashArtwork'
import { splashFocusPosition } from '@/components/battle/splashFocus'
import { battleVsModel, type BattleVsSide } from './battleVsModel'
import './battleVsCard.css'

type SplashCatalog = Readonly<Record<number, SplashArtwork>>

/**
 * Scheda VS composta dal vivo all'ingresso in battaglia: i due lati entrano in
 * diagonale con l'illustrazione del primo Arkamon, poi il "VS" cala al centro.
 * I tempi sono frazioni di `--scene-dice-ms`, quindi seguono la velocità.
 */
export function BattleVsCard() {
  const battle = useGameStore((state) => state.battaglia)
  const activeId = useGameStore((state) => state.giocatoreAttivo)
  const playerName = useGameStore((state) => (activeId === 2 ? state.giocatore2.nome : state.giocatore1.nome))
  const model = battleVsModel(battle, playerName, `Giocatore ${activeId}`, getAllenatore)
  const [splashCatalog, setSplashCatalog] = useState<SplashCatalog | null>(null)
  const hasMatchup = model !== null
  // Ritratto dell'allenatore avversario (4 dicembre 2026), caricato a parte come le illustrazioni.
  const opponentTrainer = hasMatchup && !model.wild ? battle?.leagueOpponent?.id ?? battle?.allenatoreId : undefined
  const [trainerArt, setTrainerArt] = useState<string>()

  // La rincorsa del suono d'incontro si chiude con il lampo bianco della scheda.
  const { speed } = useGameMotionPreferences()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => playSfx('battle.encounter', { rate: Math.min(1.6, Math.max(0.8, speed)) }), [])

  // La scheda parte subito. Il catalogo serve solo per le illustrazioni del confronto.
  useEffect(() => {
    if (!hasMatchup) return
    let current = true
    const applyCatalog = (catalog: SplashCatalog) => {
      if (current) setSplashCatalog(catalog)
    }
    void import('@/player-ui/reference/splashArtwork').then(
      ({ ARKAMON_SPLASH_ARTWORK }) => applyCatalog(ARKAMON_SPLASH_ARTWORK),
      () => applyCatalog({}),
    )
    if (opponentTrainer !== undefined) void import('@/data/npcPortraits').then((m) => current && setTrainerArt(m.trainerPortraitUrl(opponentTrainer)), () => undefined)
    return () => { current = false }
  }, [hasMatchup, opponentTrainer])

  // 5 dicembre 2026: anche il giocatore compare sulla scheda, col suo ritratto; nella sfida fra giocatori anche l'avversario.
  const sprite = usePlayerSprite(battle?.duello?.sfidante ?? activeId)
  const otherSprite = usePlayerSprite(battle?.duello?.avversario ?? 2)
  const playerArt = hasMatchup ? gameArtUrl(`portrait-player-${sprite}`) : undefined
  const rivalPlayerArt = hasMatchup && battle?.duello ? gameArtUrl(`portrait-player-${otherSprite}`) : undefined

  return (
    <div className="battle-vs" data-battle-vs={model ? (model.wild ? 'wild' : 'trainer') : 'generic'}>
      {model && <VsSide side={model.player} placement="left" splashCatalog={splashCatalog} trainerArt={playerArt} />}
      {model && <VsSide side={model.opponent} placement="right" splashCatalog={splashCatalog} trainerArt={rivalPlayerArt ?? trainerArt} />}
      <span className="battle-vs__seam" />
      <span className="battle-vs__flash" />
      <span className="battle-vs__emblem">{model ? 'VS' : 'Battaglia!'}</span>
    </div>
  )
}

function VsSide({ side, placement, splashCatalog, trainerArt }: { side: BattleVsSide; placement: 'left' | 'right'; splashCatalog: SplashCatalog | null; trainerArt?: string }) {
  const artwork = splashCatalog?.[side.speciesId]
  const source = artwork ? assetUrl(artwork.src) : assetUrl(`/sprites/front_sprites/${side.speciesId}.png`)
  return (
    <div className={`battle-vs__side is-${placement}`}>
      <div className="battle-vs__art-frame">
        {splashCatalog && (
          <img className={`battle-vs__art ${artwork ? '' : 'is-sprite'}`} src={source} alt="" draggable={false}
            style={{ objectPosition: splashFocusPosition(artwork) } as CSSProperties} />
        )}
      </div>
      {trainerArt && <img className="battle-vs__trainer" src={trainerArt} alt="" draggable={false} />}
      <div className="battle-vs__plate">
        <span className="battle-vs__kicker">{side.kicker}</span>
        <span className="battle-vs__name">{side.name}</span>
        {/* Per un selvatico il nome è già quello della specie: basta il livello. */}
        <span className="battle-vs__pokemon">{side.name === side.pokemonName ? `Lv. ${side.level}` : `${side.pokemonName} · Lv. ${side.level}`}</span>
      </div>
    </div>
  )
}
