import { desktopHd } from '@/utils/desktopHd'
import { getMoveVfxImpactDelayMs } from '@/components/vfx/resolveMoveVfxAsset'
import { AmbientParticles } from '@/motion/ambient/AmbientParticles'
import { ArkaButton } from '@/ui-system/primitives'
import { DepthBackground } from '@/motion/depth/DepthBackground'
import { useBattleAssetReadiness } from '@/components/battle/useBattleAssetReadiness'
import { ChallengeBanner } from '@/challenges/ChallengeBanner'
import { useSettledBattleCheckpoint } from '@/components/battle/useSettledBattleCheckpoint'
import { BattleLayoutItem, ImpactPulseOverlay, InfoBox, ScambioModal, SquadIndicator, PokemonBattleSlot, HpBar, ActionButton, SupremeButton, MoveButton, type ImpactPulseDisplay } from '@/components/battle/BattlePresentation'
import '@/components/ui/gameButton.css'
import { BattleLogPanel } from '@/components/battle/BattleLogPanel'
import { BattleResultCard } from '@/components/battle/BattleResultCard'
import { useBattleChronicle } from '@/components/battle/useBattleChronicle'
import { useBattleArchiveStore } from '@/components/battle/battleArchiveStore'
import { appendBattleEvents, logPokemon, revealedAttackEvents, settledAttackEvents, statusEvents, xpEvent } from '@/components/battle/battleChronicle'
import { resolveBattleAttack, updateBattleSquad } from '@/engine/battleResolution'
import { getAnimationDuration, useGameMotionPreferences } from '@/settings/gamePreferences'
import { nextBattleSide } from '@/components/battle/battleRoundOrder'
import { restoreBattleCheckpoint, settledBattleCheckpoint } from '@/components/battle/battleCheckpoint'
import { BattleOpeningOverlay } from '@/components/battle/BattleOpeningOverlay'
import { SupremeMoveDialog } from '@/components/battle/SupremeMoveDialog'
import { limitsAfterItem, limitsAfterSuprema, potionBlockedReason, supremaBlockedReason } from '@/shop/bossBattleLimits'
import { BattleAudienceOverlay } from '@/components/battle/BattleAudienceOverlay'
import { audienceChannelForBattle, createAudienceBattleId, makeAudienceRoundRequest, validAudienceWinner } from '@/components/battle/audienceBattle'
import { useAudienceStore } from '@/audience/useAudienceStore'
import { useAudienceTurn } from '@/audience/useAudienceTurn'
import { useGameStore, creaIstanza, haSpazioPokemon } from '@store/gameStore'
import { useAdminStore } from '@store/adminStore'
import { useState, useEffect, useRef, useCallback, useContext, useMemo } from 'react'
import { UiPreviewViewContext } from '@/ui-studio/UiPreviewViewContext'
import { BattleLayoutProvider, useResolvedBattleLayout } from '@/ui-studio/battleLayout'
import { useRegiaStore } from '@/regia/regiaStore'
import { usePublicPresentation } from '@/regia/publicPresentation'
import { canJoinTeam, teamProgressionLimit } from '@/engine/teamLevelCap'
import { latoBTiraObbedienza, tiroObbedienza } from '@/engine/fusion'
import { condividiEsperienza, esperienzaDaCattura, registraAttaccante, ultimiAttaccanti } from '@/engine/sharedExperience'
import { nextSeededRandom } from '@/challenges/seededRandom'
import { exitChallenge } from '@/challenges/challengeRuntime'
import { BattleItemDialog } from '@/shop/BattleItemDialog'
import { applyDamageBoost, boostBlockedReason } from '@/shop/battleBoost'
import { CAPTURE_ITEM_IDS, getShopItem, type CaptureItemId, type ShopItemId } from '@/shop/catalog'
import { resolveItemEffect } from '@/shop/itemEffects'
import { motion, AnimatePresence } from 'framer-motion'
import {
  calcolaDanno,
  calcolaAzioneSuprema,
  costoSuprema,
  calcolaHPMax,
  scegliMossaIA,
  tentaCatturaSacchettino,
  applicaXP,
  applicaXPDopoKO,
  messaggioEvoluzione,
  risolviStatoInizioTurno,
  èMossaCura,
  èMossaSoloStato,
  èMossaDisponibile,
  applicaMossaCura,
  èMossaEsaurita,
  registraUsoMossa,
  mosseEsaurite,
  indiceMossaPrioritaria,
  usiMossa,
} from '@engine/battleEngine'
import { getPokemon, getMossa, getAllenatore } from '@data/index'
import { calcolaVariazioneMonete, type TipoAvversario } from '@engine/battleEngine'
import type {
  PokemonIstanza,
  MossaDef,
  RisultatoMossa,
  BattleCheckpoint,
  Lato,
} from '@/types'
import { getBackground, BATTLE_BG_DEFAULT } from '@data/backgrounds'
import { assetUrl } from '@/utils/assetUrl'
import { playSfx, preloadSfx, setMusicOverride, stopSfx } from '@/utils/soundManager'
import { ALL_MOVE_SFX, BATTLE_PRELOAD_SFX, panForSide } from '@/audio/moveSounds'
import { chronicleSfx } from '@/audio/battleSounds'
import {
  getArkamonAnimationAsset,
  getArkamonAnimationDurationMs,
  type ArkamonBattleAnimation,
} from '@/components/arkamon/arkamonAnimationManifest'
import { prepareArkamonAnimationPlayback } from '@/components/arkamon/preloadArkamonAnimations'
import {
  createBattleAnimationPlayback,
  createBattleDamageReveal,
  createBattleVisualSequence,
  planBattleAnimationPlayback,
} from '@/components/battle/battleVisualSequence'
import {
  MoveVfx,
  type MoveVfxEvent,
  type MoveVfxSide,
  type MoveVfxTarget,
} from '@/components/MoveVfx'
import {
  preloadVfxAssets,
  prepareMoveVfxPlayback,
} from '@/components/vfx/preloadVfxAssets'
import { DEFAULT_PRELOAD_VFX_ASSET_IDS } from '@/components/vfx/vfxManifest'
import { getBattleSideCenter } from '@/components/vfx/battleVfxPosition'
import { Stage, StageLayer } from '@/motion/Stage'
import { useCameraRig } from '@/motion/useCameraRig'
import { ScreenFxLayer, useScreenFx } from '@/motion/ScreenFx'
import { useBattleCinematics } from '@/components/battle/useBattleCinematics'
import { damageRevealShake, efficacyTone } from '@/components/battle/battleCinematics'
import { BattleDamageNumber, BattleMoveBanner } from '@/components/battle/BattleCinematicLayer'
import { BattleCaptureLayer, captureHidesTarget } from '@/components/battle/BattleCaptureLayer'
import { captureBagArt } from '@/components/battle/battleCapture'
import { BattleFrame, hasBattleFrame } from '@/components/battle/BattleFrame'
import { GameArt } from '@/ui-system/GameArt'
import { planD20Capture, planMasterCapture } from '@/components/battle/battleCapture'
import { SupremeCutIn } from '@/components/battle/SupremeCutIn'
import { GameButton } from '@/components/ui/GameButton'
import { SceneInputContext } from '@/components/transitions/SceneNavigationContext'
import { DiceRollOverlay, type DiceRollDisplay } from '@/components/battle/DiceRollOverlay'
import {
  BATTLE_DICE_ASSET_IDS,
  BATTLE_DICE_ROLL_VISIBLE_MS,
  BATTLE_DICE_EXIT_GRACE_MS,
  battleDiceDismissDelayMs,
} from '@/components/battle/battleDiceAssets'
import { getMoveVfxFeedback } from '@/components/vfx/resolveMoveVfxAsset'
import { VFX_TYPE_COLORS } from '@/components/vfx/vfxTypeColors'
import { BattleEvolutionCutscene, type BattleEvolution } from '@/components/battle/BattleEvolutionCutscene'



/** Audit fase 6: tipo di avversario per la variazione di monete mostrata nella scheda finale. */
function tipoAvversarioMonete(allenatoreId: number | undefined): TipoAvversario {
  const allenatore = allenatoreId !== undefined ? getAllenatore(allenatoreId) : null
  return allenatore?.tipo === 'Capopalestra' ? 'Capopalestra' : allenatore?.tipo === 'PVP' ? 'PVP' : 'NPC'
}

type PendingSwitch = {
  motivo: string
  prossimoPasso: 'passaAdA' | 'passaAB'
  pendingB?: PokemonIstanza
}

/**
 * Scena di battaglia.
 *
 * Supporta:
 * - Battaglie selvatiche (1 vs 1) con cattura
 * - Battaglie NPC/PVP multi-pokemon (scambio manuale su KO del giocatore)
 * - XP per nemico sconfitto (1 KO = 1 livello, cap 100)
 * - Evoluzioni inline al raggiungimento della soglia
 *
 * HP, livello, status e cronaca vengono salvati insieme a ogni turno concluso.
 * Durante i filmati il checkpoint precedente resta valido e il KO resta nascosto fino ai dadi.
 */
export function BattagliaScene() {
  const previewView = useContext(UiPreviewViewContext)
  const sceneTransitioning = useContext(SceneInputContext)
  const battaglia = useGameStore((s) => s.battaglia)
  const challengeContext = useGameStore((s) => s.challengeContext)
  const isChallenge = !!challengeContext
  const isDuel = useGameStore((s) => !!s.battaglia?.duello)
  /** Lato B comandato da qualcuno (giocatore o allenatore, non Superquattro): le sue forme «(luce)» tirano per obbedire. */
  const allenatoreB = battaglia?.leagueOpponent ?? (battaglia?.allenatoreId !== undefined ? getAllenatore(battaglia.allenatoreId) : undefined)
  const obbedienzaB = latoBTiraObbedienza({ duello: isDuel, tipoAllenatore: allenatoreB?.tipo })
  const giocatore1Nome = useGameStore((s) => s.giocatore1.nome)
  const giocatore2Nome = useGameStore((s) => s.giocatore2.nome)
  const randomState = useRef(battaglia?.seeded)
  const challengeActions = useRef(battaglia?.challengeActionCount ?? 0)
  const battleRng = useCallback(() => {
    if (!randomState.current) return Math.random()
    const sample = nextSeededRandom(randomState.current); randomState.current = sample.state; return sample.value
  }, [])
  const aggiornaBattaglia = useGameStore((s) => s.aggiornaBattaglia)
  /** Usi delle mosse limitate in questa lotta; si salvano con il checkpoint del turno concluso. */
  const moveUses = useRef(battaglia?.usiMosse)
  /** Sfide importanti: Suprema già usata e Arkamon che hanno ricevuto una pozione (15 dicembre 2026). */
  const limitiSfida = useRef(battaglia?.limitiSfida)
  /** Per ogni avversario, i tuoi Arkamon che lo hanno attaccato (dal meno al più recente): si salvano con il checkpoint. */
  const attaccantiPerAvversario = useRef<Record<string, string[]>>({ ...(battaglia?.attaccanti ?? {}) })
  /** Livello guadagnato con la cattura, mostrato quando la scena della cattura finisce. */
  const catturaGuadagno = useRef<{ guadagno: ReturnType<typeof esperienzaDaCattura>['guadagno']; squadra: PokemonIstanza[] } | null>(null)
  // 8 dicembre 2026 (notte, richiesta dell'utente): durante la scena della cattura il Sacchettino accanto al nome resta com'era
  // prima del lancio, così non anticipa l'esito; compare dopo l'animazione.
  const [marcaDuranteCattura, setMarcaDuranteCattura] = useState<boolean | null>(null)
  const saveSettled = useCallback((patch: Partial<NonNullable<typeof battaglia>>) => {
    aggiornaBattaglia({ ...patch, ...(moveUses.current ? { usiMosse: moveUses.current } : {}), ...(limitiSfida.current ? { limitiSfida: limitiSfida.current } : {}),
      ...(Object.keys(attaccantiPerAvversario.current).length ? { attaccanti: { ...attaccantiPerAvversario.current } } : {}), ...(randomState.current ? { seeded: { ...randomState.current }, challengeActionCount: challengeActions.current } : {}) })
  }, [aggiornaBattaglia])
  /** La battaglia salvata con i limiti delle sfide importanti aggiornati a questo turno. */
  const battleWithLimits = useCallback(() => {
    const current = useGameStore.getState().battaglia
    return current ? { ...current, limitiSfida: limitiSfida.current } : current
  }, [])
  const concludiCattura = useGameStore((s) => s.concludiCattura)
  const giocatoreAttivo = useGameStore((s) => s.giocatoreAttivo)
  const giocatore = useGameStore((s) =>
    s.giocatoreAttivo === 1 ? s.giocatore1 : s.giocatore2
  )
  const customBattleBackground = useAdminStore((s) => s.theme.assets.battleBackground)
  const layoutEditing = useAdminStore((s) => s.layoutEditing)
  const updateBattleLayout = useAdminStore((s) => s.updateBattleLayout)
  const inventarioAttivo = useGameStore((s) => (s.giocatoreAttivo === 1 ? s.giocatore1 : s.giocatore2).inventario)
  const [initialCheckpoint] = useState(() => battaglia ? restoreBattleCheckpoint(battaglia) : null)
  /** Con il Boost velocità i tuoi Arkamon aprono ogni round (la paralisi resta più forte). */
  const battlePriority = (): Lato => useGameStore.getState().battaglia?.boost?.velocita ? 'A' : initialCheckpoint?.initialPriority ?? 'A'
  const publicAudienceEnabled = useAudienceStore((s) => s.enabled)
  const guestAudienceEnabled = useAudienceStore((s) => s.guestEnabled)
  const guestProtocol = useAudienceStore((s) => s.snapshot?.guest?.protocol ?? s.session?.guestProtocol)
  const audienceEnabled = !isChallenge && (audienceChannelForBattle(battaglia) === 'boss'
    ? guestAudienceEnabled && guestProtocol === 'private-guest-v1' : publicAudienceEnabled)
  const audienceSession = useAudienceStore((s) => s.session)
  const audienceDuration = useAudienceStore((s) => s.durationSeconds)
  const audienceBattleId = useRef(initialCheckpoint?.audienceBattleId ?? createAudienceBattleId())
  const { chronicle, current: chronicleRef, beginAction, append: appendChronicleEvents } = useBattleChronicle(battaglia?.cronaca, audienceBattleId.current)
  // Ogni voce della Cronaca che ha un suono proprio (stati, cambi) lo suona quando diventa pubblica.
  const appendChronicle = useCallback((events: Parameters<typeof appendChronicleEvents>[0]) => {
    appendChronicleEvents(events)
    for (const cue of chronicleSfx(events)) playSfx(cue.id, { pan: cue.pan, delayMs: cue.delayMs })
  }, [appendChronicleEvents])
  const { reducedMotion } = useGameMotionPreferences()
  const opponentTurnNumber = useRef(initialCheckpoint?.opponentTurnNumber ?? 0)
  type PendingAudience = NonNullable<BattleCheckpoint['audiencePending']> & { pokemon: PokemonIstanza; messages: string[] }
  const [audienceChoice, setAudienceChoice] = useState<PendingAudience | null>(null)
  const audienceVote = useAudienceTurn(audienceChoice?.request ?? null)
  const completedAudienceTurns = useRef(new Set<string>())
  const [esito, setEsito] = useState<'vittoria' | 'sconfitta' | null>(initialCheckpoint?.outcome ?? null)
  // Esito sonoro: fanfara (o sconfitta), poi il brano del risultato. Un esito già salvato non risuona.
  const outcomeSoundRef = useRef<'vittoria' | 'sconfitta' | 'capture' | 'restored' | null>(initialCheckpoint?.outcome ? 'restored' : null)
  useEffect(() => {
    if (!esito) { outcomeSoundRef.current = null; setMusicOverride(null); return }
    const before = outcomeSoundRef.current
    if (before === esito) return
    outcomeSoundRef.current = esito
    const victory = esito === 'vittoria'
    if (before === 'restored') { setMusicOverride(victory ? 'victory' : 'defeat', { fadeOutMs: 300 }); return }
    // Livello e avvisi annunciati nello stesso istante tornano nella scheda del risultato:
    // la fanfara arriva dopo il KO, da sola.
    stopSfx(['jingle.levelup', 'ui.notify'])
    if (before !== 'capture') playSfx(victory ? 'jingle.victory' : 'jingle.defeat', { delayMs: 800 })
    setMusicOverride(victory ? 'victory' : 'defeat', { fadeOutMs: 400, fadeInMs: 1600, delayMs: victory ? 3300 : 4100 })
  }, [esito])
  useEffect(() => () => setMusicOverride(null), [])

  const [pkmnA, updatePkmnA] = useState<PokemonIstanza | null>(null)
  const [pkmnB, updatePkmnB] = useState<PokemonIstanza | null>(null)
  const [squadraA, setSquadraA] = useState<PokemonIstanza[]>([])
  /** Sfida fra i giocatori (8 dicembre 2026): anche lo sfidato sceglie chi mandare in campo quando un suo Arkamon va KO. */
  const [scambioB, setScambioB] = useState<{ squadra: PokemonIstanza[]; koId: string; motivo: string; continua: (scelto: PokemonIstanza) => void } | null>(null)
  const [bagOpenB, setBagOpenB] = useState(false)
  const avversarioDuello = useGameStore((s) => s.battaglia?.duello ? (s.battaglia.duello.avversario === 1 ? s.giocatore1 : s.giocatore2) : null)
  const [squadraB, setSquadraB] = useState<PokemonIstanza[]>([])
  const [infoBoxMessaggi, setInfoBoxMessaggi] = useState<string[]>([])
  // Riga sopra le mosse (29 novembre 2026): cosa fa la mossa puntata, senza l'efficacia.
  const [moveHint, setMoveHint] = useState<string | null>(null)
  const [diceRoll, setDiceRoll] = useState<DiceRollDisplay | null>(null)
  const [publicDiceId, setPublicDiceId] = useState<number | null>(null)
  const [pendingHealth, setPendingHealth] = useState<{
    side: 'A' | 'B'
    instanceId: string
    hp: number
  } | null>(null)
  const diceRollTimerRef = useRef<number | null>(null)
  const diceExitRef = useRef<(() => void) | null>(null)
  const diceRollIdRef = useRef(0)
  const diceRollCallbacksRef = useRef<{
    id: number
    onVisible: () => void
    onComplete: () => void
  } | null>(null)
  const [impactPulse, setImpactPulse] = useState<ImpactPulseDisplay | null>(null)
  const impactPulseIdRef = useRef(0)
  const [moveVfx, setMoveVfx] = useState<MoveVfxEvent | null>(null)
  const moveVfxIdRef = useRef(0)
  const moveVfxCallbacksRef = useRef<{
    id: number
    onStart: () => void
    onImpact: () => void
    onComplete: () => void
  } | null>(null)
  const [spriteActions, setSpriteActions] = useState<Partial<Record<'A' | 'B', {
    animation: 'attack' | 'hit'
    replayKey: number
  }>>>({})
  const spriteActionIdRef = useRef(0)
  const [heldHitReactions, setHeldHitReactions] = useState<Partial<Record<'A' | 'B', boolean>>>({})
  const spriteCompletionWaitersRef = useRef<Partial<Record<'A' | 'B', {
    animation: ArkamonBattleAnimation
    replayKey?: number
    onComplete: () => void
  }>>>({})
  const spriteStartWaitersRef = useRef<Partial<Record<'A' | 'B', {
    animation: 'attack' | 'hit'
    replayKey?: number
    onStart: () => void
  }>>>({})
  const spriteCueWaitersRef = useRef<Partial<Record<'A' | 'B', {
    replayKey?: number
    onRelease: () => void
  }>>>({})
  const activePlaybackRef = useRef<{ cancel: () => void } | null>(null)
  const feedbackTimersRef = useRef<Set<number>>(new Set())
  const messaggiTurnoBRef = useRef<string[]>([])
  const [azioneInCorso, setAzioneInCorso] = useState(false)
  const [supremaSide, setSupremaSide] = useState<'A' | 'B' | null>(null)
  const [bagOpen, setBagOpen] = useState(false)
  const assetReadiness = useBattleAssetReadiness(pkmnA && pkmnB ? [pkmnA.specieId, pkmnB.specieId] : [], [...squadraA, ...squadraB].map(pokemon => pokemon.specieId))
  const battleLayout = useResolvedBattleLayout(bagOpen ? 'bag' : diceRoll ? 'dice' : previewView)
  // Spazio simmetrico disponibile intorno al centro del riquadro, anche nei layout personalizzati.
  const { x, w } = battleLayout.infoBox
  const messageLimit = Math.max(100, 100 + 200 * Math.min(x - 2, 98 - x - w) / w)
  // Cinepresa del mondo di battaglia: l'HUD resta fuori e non viene mai mosso.
  const battleFocusPoints = useMemo(() => {
    const player = getBattleSideCenter(battleLayout, 'A')
    const enemy = getBattleSideCenter(battleLayout, 'B')
    return { player: { x: player.x / 100, y: player.y / 100 }, enemy: { x: enemy.x / 100, y: enemy.y / 100 } }
  }, [battleLayout])
  const battleRig = useCameraRig({ focusPoints: battleFocusPoints })
  const battleFx = useScreenFx()
  // La regia resta ferma nell'editor dei layout e nelle anteprime: lì il mondo non deve muoversi.
  const cine = useBattleCinematics({ rig: battleRig, fx: battleFx, enabled: !layoutEditing && !previewView })
  const [pendingCaptureSave, setPendingCaptureSave] = useState<{ itemId: CaptureItemId } | null>(null)
  const actionInProgressRef = useRef(false)
  const [turnoA, setTurnoA] = useState(true)
  const [coinOpen, setCoinOpen] = useState(() => Boolean(battaglia && !initialCheckpoint?.openingComplete && battaglia.pokemonA.livello === battaglia.pokemonB.livello && (battaglia.pokemonA.stato?.tipo === 'Paralizzato') === (battaglia.pokemonB.stato?.tipo === 'Paralizzato')))
  const [statusRoll, setStatusRoll] = useState<{ id: number; value: number; title: string; done: () => void } | null>(null)
  const statusRollIdRef = useRef(0)
  const statusPending = useRef(false)
  const actedThisRound = useRef(new Set<'A' | 'B'>(initialCheckpoint?.actedThisRound ?? []))
  const latestPokemon = useRef({ A: pkmnA, B: pkmnB })
  latestPokemon.current = { A: pkmnA, B: pkmnB }
  // Turn hand-offs happen in the same callback as HP/status changes and replacements.
  // Update the ref immediately instead of waiting for the next React render.
  const setPkmnA = (pokemon: PokemonIstanza | null) => {
    latestPokemon.current.A = pokemon
    updatePkmnA(pokemon)
  }
  const setPkmnB = (pokemon: PokemonIstanza | null) => {
    latestPokemon.current.B = pokemon
    updatePkmnB(pokemon)
  }
  function nextSide(side: 'A' | 'B', a = latestPokemon.current.A, b = latestPokemon.current.B): 'A' | 'B' {
    // La paralisi modifica la priorità finché una cura non la rimuove.
    const initial = battlePriority()
    const next = nextBattleSide(actedThisRound.current, side, initial, a?.stato?.tipo, b?.stato?.tipo)
    // Mossa prioritaria dell'IA: a inizio round un avversario paralizzato che conosce Cura paralisi
    // la usa prima del giocatore (l'IA la sceglie sempre quando è paralizzata).
    const bControlledByAi = battaglia?.tipo !== 'PVP' && audienceChannelForBattle(battaglia) !== 'boss' && !audienceEnabled
    if (next === 'A' && actedThisRound.current.size === 0 && bControlledByAi && b && indiceMossaPrioritaria(b, moveUses.current) !== null) return 'B'
    return next
  }
  function presentStatus(result: ReturnType<typeof risolviStatoInizioTurno>, pokemon: PokemonIstanza, done: () => void) {
    statusPending.current = true
    let continued = false
    setStatusRoll({ id: ++statusRollIdRef.current, value: result.tiroStato!, title: `${pokemon.nome} · ${pokemon.stato?.tipo === 'Paralizzato' ? 'Paralisi: attacchi con 3–6' : 'Sonno: svegliati con 4–6'}`, done: () => {
      if (continued) return
      continued = true
      statusPending.current = false
      setStatusRoll(null)
      done()
    } })
  }
  const [shaking, setShaking] = useState<'A' | 'B' | null>(null)
  const [impactFlash, setImpactFlash] = useState<'A' | 'B' | null>(null)
  const [shakeStrengthPx, setShakeStrengthPx] = useState(8)
  const [shakeDurationMs, setShakeDurationMs] = useState(260)
  const [presentationPaused, setPresentationPaused] = useState(false)
  /** In PvP: vero quando si attende la scelta della mossa di B (input umano). */
  const [mostraMoseB, setMostraMoseB] = useState(false)
  const [attesaAvversario, setAttesaAvversario] = useState<PokemonIstanza | null>(null)
  const [scambioRichiesto, setScambioRichiesto] = useState<PendingSwitch | null>(null)
  /**
   * In PvP: pausa esplicita tra fine turno corrente e inizio turno successivo.
   */
  const [attesaPassaggio, setAttesaPassaggio] = useState<
    | { direzione: 'A→B'; pendingB: PokemonIstanza }
    | { direzione: 'B→A' }
    | null
  >(null)
  const [terminata, setTerminata] = useState(Boolean(initialCheckpoint?.outcome))
  // Solo per i checkpoint dei vecchi salvataggi: dal 5 dicembre 2026 l'evoluzione avviene subito in battaglia.
  const [evoluzioniInAttesa] = useState<
    { istanzaId: string; oldSpecieId: number; newSpecieId: number }[]
  >(initialCheckpoint?.evolutions ?? [])
  // 5 dicembre 2026 (richiesta dell'utente): l'evoluzione avvenuta in battaglia ha la sua animazione, sopra la battaglia.
  const [evoluzioniInScena, setEvoluzioniInScena] = useState<BattleEvolution[]>([])
  // 7 dicembre 2026: chi ha attaccato ciascun avversario (id avversario → id dei tuoi Arkamon), per l'EXP condivisa.
  // Attaccanti di ogni avversario, dal meno al più recente: l'EXP del KO va agli ultimi due (7 dicembre 2026).
  const annunciaEvoluzione = (prima: PokemonIstanza, dopo: PokemonIstanza) => {
    if (prima.specieId === dopo.specieId) return
    setEvoluzioniInScena((coda) => [...coda, { key: `${dopo.istanzaId}:${dopo.specieId}`, oldSpecieId: prima.specieId, newSpecieId: dopo.specieId, nome: prima.nome, nuovoNome: dopo.nome, livello: dopo.livello }])
  }
  const luogoRitornoRef = useRef(battaglia?.luogoRitorno ?? 'mappa-principale')
  const paused = useRegiaStore(state => state.paused)
  // In un incontro selvatico non c'è alcun rivale: il turno è dell'Arkamon selvatico.
  const wildDisplayName = battaglia?.tipo === 'Selvatico' && pkmnB ? `${getPokemon(pkmnB.specieId)?.nome ?? 'Arkamon'} selvatico` : null
  const duelOpponentName = battaglia?.duello ? (battaglia.duello.avversario === 1 ? giocatore1Nome : giocatore2Nome) : undefined
  const rivalDisplayName = duelOpponentName ?? battaglia?.leagueOpponent?.nome ?? getAllenatore(battaglia?.allenatoreId ?? 0)?.nome ?? wildDisplayName ?? 'Rivale'
  const controlStatus = paused ? 'Pausa di regia' : terminata ? 'Battaglia finita'
    : pendingCaptureSave ? 'Cattura in attesa di salvataggio'
    : audienceChoice ? audienceChoice.request.channel === 'boss' ? `Sceglie l’ospite (${audienceChoice.request.trainer.name})` : 'Vota il pubblico'
    : diceRoll ? 'Lancio dei dadi...' : moveVfx ? 'Animazione mossa...'
    : azioneInCorso ? 'Azione in corso...'
    // Audit fase 1: testi brevi, il banner non deve troncarsi. L'azione da compiere è già sul pulsante.
    : attesaAvversario ? `Tocca a ${rivalDisplayName}`
    : attesaPassaggio ? `Passa a ${attesaPassaggio.direzione === 'A→B' ? rivalDisplayName : giocatore.nome}`
    : mostraMoseB ? `Sceglie ${rivalDisplayName}`
    : turnoA ? `Turno di ${giocatore.nome}` : `Turno di ${rivalDisplayName}…`
  useEffect(() => {
    const busy = coinOpen || !!statusRoll || azioneInCorso || !!moveVfx || !!diceRoll || !!pendingHealth || !!audienceChoice || !!scambioRichiesto
    useRegiaStore.getState().setBusy(busy, controlStatus, 'battle')
    return () => useRegiaStore.getState().setBusy(false, '', 'battle')
  }, [coinOpen, statusRoll, azioneInCorso, moveVfx, diceRoll, pendingHealth, audienceChoice, scambioRichiesto, controlStatus])
  useEffect(() => {
    const publicView = usePublicPresentation.getState()
    if (!pkmnA || !pkmnB || previewView) return
    const animation = (side: 'A' | 'B'): ArkamonBattleAnimation => spriteActions[side]?.animation
      ?? (terminata && esito === (side === 'A' ? 'vittoria' : 'sconfitta') ? 'victory' : 'idle')
    publicView.setBattle({
      pokemonA: pendingHealth?.side === 'A' && pendingHealth.instanceId === pkmnA.istanzaId ? { ...pkmnA, hp: pendingHealth.hp } : pkmnA,
      pokemonB: pendingHealth?.side === 'B' && pendingHealth.instanceId === pkmnB.istanzaId ? { ...pkmnB, hp: pendingHealth.hp } : pkmnB,
      hpMaxA: calcolaHPMax(pkmnA), hpMaxB: calcolaHPMax(pkmnB), background: customBattleBackground ? assetUrl(customBattleBackground) : getBackground(luogoRitornoRef.current) ?? BATTLE_BG_DEFAULT,
      layout: battleLayout, animationA: animation('A'), animationB: animation('B'), replayA: spriteActions.A?.replayKey ?? 0, replayB: spriteActions.B?.replayKey ?? 0,
      status: controlStatus, messages: infoBoxMessaggi, effect: moveVfx,
      dice: diceRoll && publicDiceId === diceRoll.id ? diceRoll : null,
    })
  }, [pkmnA, pkmnB, pendingHealth, customBattleBackground, battleLayout, spriteActions, controlStatus, infoBoxMessaggi, moveVfx, diceRoll, publicDiceId, terminata, esito, previewView])
  useEffect(() => () => { usePublicPresentation.getState().setBattle(null) }, [])

  // Esito: la camera va sul lato vincitore mentre entra la scheda del risultato.
  const playOutcomeShot = cine.outcome
  const resumeCinematics = cine.resume
  useEffect(() => {
    if (terminata && esito) playOutcomeShot(esito === 'vittoria' ? 'A' : 'B')
    else if (!terminata) resumeCinematics()
  }, [terminata, esito, playOutcomeShot, resumeCinematics])

  useEffect(() => {
    preloadVfxAssets([...DEFAULT_PRELOAD_VFX_ASSET_IDS, ...BATTLE_DICE_ASSET_IDS])
    // Gli effetti della battaglia si decodificano subito: il primo colpo non deve arrivare in ritardo.
    preloadSfx([...BATTLE_PRELOAD_SFX, ...ALL_MOVE_SFX])
    // Con il movimento ridotto non c'è la Carta VS (che ha il suo suono): basta il colpo d'apertura.
    if (reducedMotion && !initialCheckpoint?.openingComplete && !initialCheckpoint?.outcome) playSfx('battle.vs')
    if (battaglia) {
      const turnoInizialeA = battaglia.turnoCorrente === 'A'
      setPkmnA(battaglia.pokemonA)
      setPkmnB(battaglia.pokemonB)
      setSquadraA(battaglia.squadraA ?? [battaglia.pokemonA])
      setSquadraB(battaglia.squadraB ?? [battaglia.pokemonB])
      setInfoBoxMessaggi(battaglia.log.slice(-4))
      setTurnoA(turnoInizialeA)
      if (initialCheckpoint?.phase === 'switch' && initialCheckpoint.switchRequest) {
        setScambioRichiesto({
          ...initialCheckpoint.switchRequest,
          pendingB: initialCheckpoint.switchRequest.prossimoPasso === 'passaAB' ? battaglia.pokemonB : undefined,
        })
      } else if (initialCheckpoint?.phase === 'audience' && initialCheckpoint.audiencePending) {
        setTurnoA(false)
        setAudienceChoice({ ...initialCheckpoint.audiencePending, pokemon: battaglia.pokemonB, messages: initialCheckpoint.rivalMessages })
      } else if (initialCheckpoint?.phase === 'rival-move') {
        setTurnoA(false)
        setMostraMoseB(true)
        messaggiTurnoBRef.current = initialCheckpoint.rivalMessages
      } else if (initialCheckpoint?.phase === 'pass-player') {
        setAttesaPassaggio({ direzione: 'B→A' })
      } else if (initialCheckpoint?.phase === 'pass-rival') {
        setAttesaPassaggio({ direzione: 'A→B', pendingB: battaglia.pokemonB })
      } else if (!turnoInizialeA && !initialCheckpoint?.outcome) {
        if (battaglia.tipo === 'PVP') {
          setAttesaPassaggio({ direzione: 'A→B', pendingB: battaglia.pokemonB })
        } else {
          setAttesaAvversario(battaglia.pokemonB)
        }
      }
    } else {
      const a = creaIstanza(1, 5)
      const b = creaIstanza(13, 5)
      const messaggiIniziali = [`Appare ${b?.nome} selvatico!`]
      setPkmnA(a)
      setPkmnB(b)
      setSquadraA(a ? [a] : [])
      setSquadraB(b ? [b] : [])
      setInfoBoxMessaggi(messaggiIniziali)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Native media and private damage stay outside persisted control points.
  useSettledBattleCheckpoint({
    available: Boolean(battaglia),
    busy: coinOpen || Boolean(statusRoll) || azioneInCorso || actionInProgressRef.current || Boolean(moveVfx) || Boolean(diceRoll) || Boolean(pendingHealth) || Boolean(scambioB),
    pokemonA: pkmnA, pokemonB: pkmnB, squadA: squadraA, squadB: squadraB,
    messages: infoBoxMessaggi, chronicle, onSettled: saveSettled,
    control: {
      initialPriority: battlePriority(), actedThisRound: actedThisRound.current,
      turnA: turnoA, pvp: battaglia?.tipo === 'PVP', chooseRivalMove: mostraMoseB,
      passDirection: attesaPassaggio?.direzione,
      switchRequest: scambioRichiesto ? { motivo: scambioRichiesto.motivo, prossimoPasso: scambioRichiesto.prossimoPasso } : undefined,
      outcome: terminata ? esito : null, openingComplete: true, evolutions: evoluzioniInAttesa,
      rivalMessages: audienceChoice?.messages ?? messaggiTurnoBRef.current,
      audienceBattleId: audienceBattleId.current, opponentTurnNumber: opponentTurnNumber.current,
      audiencePending: audienceChoice ? { sessionId: audienceChoice.sessionId, request: audienceChoice.request } : undefined,
    },
  })

  useEffect(() => {
    if (!pkmnA || !pkmnB || coinOpen || initialCheckpoint?.openingComplete) return
    appendChronicle([{ id: `${chronicleRef.current.battleId}:opening`, kind: 'opening', title: 'Inizio della battaglia', messages: [`Inizia ${battaglia?.turnoCorrente === 'B' ? pkmnB.nome : pkmnA.nome}.`, ...(battaglia?.log ?? [])] }])
  }, [pkmnA, pkmnB, coinOpen, initialCheckpoint?.openingComplete, appendChronicle, battaglia?.turnoCorrente, battaglia?.log, chronicleRef])

  useEffect(() => {
    if (!terminata || !esito) return
    appendChronicle([{ id: `${chronicleRef.current.battleId}:outcome`, kind: 'outcome', winnerSide: esito === 'vittoria' ? 'A' : 'B', title: esito === 'vittoria' ? 'Vittoria del giocatore' : 'Vittoria dell’avversario', messages: [isChallenge ? 'Battaglia conclusa.' : 'Battaglia conclusa. La squadra verrà curata completamente.'] }])
    // A locally revealed ending is not an archive entry until its checkpoint
    // and complete chronicle are durable. Replays remain available before Prosegui.
    const durable = battaglia?.cronaca
    if (!isChallenge && battaglia?.checkpoint?.phase === 'ended' && battaglia.checkpoint.outcome === esito
      && durable?.events.some(event => event.kind === 'outcome'))
      useBattleArchiveStore.getState().archiveBattle({ chronicle: durable, outcome: esito, playerId: giocatoreAttivo, location: luogoRitornoRef.current, battleType: battaglia.tipo, title: `${giocatore.nome} · ${duelOpponentName ?? battaglia.leagueOpponent?.nome ?? (battaglia.allenatoreId ? getAllenatore(battaglia.allenatoreId)?.nome ?? 'Allenatore' : 'Incontro selvatico')}` })
  }, [terminata, esito, appendChronicle, chronicleRef, giocatoreAttivo, giocatore.nome, battaglia?.tipo, battaglia?.allenatoreId, battaglia?.cronaca, battaglia?.checkpoint, isChallenge])

  useEffect(() => {
    if (!audienceChoice || !pkmnB || !pkmnA || coinOpen || statusRoll || azioneInCorso || actionInProgressRef.current) return
    if (terminata || turnoA || scambioRichiesto || audienceChoice.pokemon.istanzaId !== pkmnB.istanzaId) {
      void audienceVote.cancel().catch(() => {})
      setAudienceChoice(null)
      return
    }
    if (!audienceEnabled || audienceSession?.sessionId !== audienceChoice.sessionId) {
      void audienceVote.cancel().catch(() => {})
      if (audienceChoice.request.channel === 'boss') {
        setAudienceChoice(null)
        setMostraMoseB(true)
        mostraMessaggi(['Comando ospite disattivato: la regia sceglie la mossa dalla pulsantiera.'])
        return
      }
      finishAudienceChoice(audienceChoice.request.fallbackIndex, 'Votazione disattivata: il rivale sceglie automaticamente.', true)
      return
    }
    const result = audienceVote.round
    if (!result || audienceVote.status !== 'closed') return
    const currentKey = `${audienceBattleId.current}:B:${opponentTurnNumber.current}:${pkmnB.istanzaId}`
    const index = validAudienceWinner(audienceChoice, result, pkmnB, currentKey)
    if (index === null) return
    const selected = audienceChoice.request.options.find((option) => option.index === index)!
    const reason = result.resolution === 'guest' ? `L’ospite ha scelto ${selected.name}.`
      : result.resolution === 'no-votes' ? 'Nessun voto: il rivale sceglie automaticamente.'
      : result.resolution === 'tie' ? `Parità: è stata estratta ${selected.name}.`
      : `Il pubblico ha scelto ${selected.name} (${result.counts[index]} voti).`
    finishAudienceChoice(index, reason, result.resolution === 'no-votes')
    // A response belongs to its durable B-turn identity. Refresh execution
    // callbacks without restarting the server polling on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audienceChoice, audienceVote.round, audienceVote.status, audienceEnabled, audienceSession?.sessionId,
    pkmnA, pkmnB, turnoA, terminata, scambioRichiesto, coinOpen, statusRoll, azioneInCorso])

  useEffect(() => {
    // The PvP move screen already completed B's mandatory status step. Starting
    // audience mode here must not apply sleep or poison a second time.
    if (!mostraMoseB || !audienceEnabled || !audienceSession || !battaglia || !pkmnA || !pkmnB
      || audienceChoice || terminata || coinOpen || statusRoll || azioneInCorso || actionInProgressRef.current) return
    const request = makeAudienceRoundRequest(battaglia, pkmnB, pkmnA,
      audienceBattleId.current, opponentTurnNumber.current, audienceDuration, moveUses.current)
    if (request) {
      setAudienceChoice({ sessionId: audienceSession.sessionId, request, pokemon: pkmnB, messages: messaggiTurnoBRef.current })
      setMostraMoseB(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostraMoseB, audienceEnabled, audienceSession?.sessionId, audienceChoice,
    pkmnA, pkmnB, terminata, coinOpen, statusRoll, azioneInCorso, audienceDuration])

  useEffect(() => {
    // A corrupted/disabled saved ballot still contains a B whose mandatory
    // status step was completed. NPC recovery chooses a move without re-ticking it.
    // Nelle sfide fra giocatori (e nelle PvP) è sempre lo sfidato a scegliere dai comandi a schermo, anche senza canale QR.
    if (!mostraMoseB || battaglia?.tipo === 'PVP' || audienceChannelForBattle(battaglia) === 'boss' || audienceEnabled && audienceSession
      || audienceChoice || !pkmnA || !pkmnB || terminata || coinOpen || statusRoll
      || azioneInCorso || actionInProgressRef.current) return
    setMostraMoseB(false)
    const messages = messaggiTurnoBRef.current
    messaggiTurnoBRef.current = []
    eseguiMossaB(pkmnB, calcolaHPMax(pkmnB), scegliMossaIA(pkmnB, pkmnA, battleRng, mosseEsaurite(pkmnB, moveUses.current)), messages)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostraMoseB, audienceEnabled, audienceSession?.sessionId, audienceChoice,
    pkmnA, pkmnB, terminata, coinOpen, statusRoll, azioneInCorso])



  useEffect(() => {
    return () => {
      if (diceRollTimerRef.current !== null) {
        window.clearTimeout(diceRollTimerRef.current)
      }
      diceRollCallbacksRef.current = null
      activePlaybackRef.current?.cancel()
      activePlaybackRef.current = null
      moveVfxCallbacksRef.current = null
      for (const timer of feedbackTimersRef.current) {
        window.clearTimeout(timer)
      }
      feedbackTimersRef.current.clear()
      spriteCompletionWaitersRef.current = {}
      spriteStartWaitersRef.current = {}
      spriteCueWaitersRef.current = {}
    }
  }, [])

  const luogoRitorno = luogoRitornoRef.current
  const isNPC = !!battaglia && battaglia.tipo !== 'Selvatico' && battaglia.allenatoreId !== undefined
  const isSelvatico = !battaglia || battaglia.tipo === 'Selvatico'
  // 7 dicembre 2026: segnalino del sacchettino sul selvatico di una specie che il giocatore ha già catturato.
  const specieGiaCatturata = useGameStore((state) => !!pkmnB && state.arkadex[giocatoreAttivo === 1 ? 'caught1' : 'caught2'].includes(pkmnB.specieId))
  const isPvP = !!battaglia && battaglia.tipo === 'PVP'

  const updateInSquadra = updateBattleSquad

  const resetInfoBox = () => setInfoBoxMessaggi([])

  const mostraMessaggi = (messaggi: string[]) => {
    if (messaggi.length === 0) return
    setInfoBoxMessaggi((correnti) => [...correnti, ...messaggi].slice(-6))
  }

  const mostraLancioDadi = (
    risultato: RisultatoMossa,
    side: 'A' | 'B',
    onVisible: () => void,
    onComplete: () => void
  ) => {
    if (diceRollTimerRef.current !== null) {
      window.clearTimeout(diceRollTimerRef.current)
      diceRollTimerRef.current = null
    }

    const id = ++diceRollIdRef.current
    diceRollCallbacksRef.current = { id, onVisible, onComplete }
    setDiceRoll({
      id,
      side,
      moveName: risultato.suprema ? `${risultato.mossa.nome} · Suprema` : risultato.mossa.nome,
      rolls: risultato.tiriDado,
      increment: risultato.incremento,
      damage: risultato.dannoFinale,
      tone: efficacyTone(risultato.moltiplicatoreTipo),
    })
  }

  const revealLancioDadi = (id: number) => {
    const callbacks = diceRollCallbacksRef.current
    if (!callbacks || callbacks.id !== id || diceRollTimerRef.current !== null) return
    setPublicDiceId(id)
    callbacks.onVisible()
    diceRollTimerRef.current = window.setTimeout(() => {
      if (diceRollCallbacksRef.current !== callbacks) return
      setDiceRoll(null)
      const finish = () => {
        if (diceRollCallbacksRef.current !== callbacks) return
        if (diceRollTimerRef.current !== null) window.clearTimeout(diceRollTimerRef.current)
        diceRollTimerRef.current = null
        diceRollCallbacksRef.current = null
        diceExitRef.current = null
        callbacks.onComplete()
      }
      // Audit fase 4: la carta dei dadi esce del tutto prima che i messaggi del turno compaiano.
      // La fine dell'uscita (AnimatePresence) sblocca il turno; il timer è solo una rete di sicurezza
      // per una scheda in background, dove le animazioni possono restare ferme.
      const exitMs = getAnimationDuration(battleDiceDismissDelayMs(reducedMotion))
      if (exitMs <= 0) { finish(); return }
      diceExitRef.current = finish
      diceRollTimerRef.current = window.setTimeout(finish, exitMs + BATTLE_DICE_EXIT_GRACE_MS)
    }, getAnimationDuration(BATTLE_DICE_ROLL_VISIBLE_MS))
  }

  const mostraVfxMossa = (
    move: MossaDef,
    side: MoveVfxSide,
    id: number,
    callbacks: Omit<NonNullable<typeof moveVfxCallbacksRef.current>, 'id'>,
    attackerSpeciesId: number,
    target: MoveVfxTarget = 'opponent'
  ) => {
    moveVfxCallbacksRef.current = { id, ...callbacks }
    setMoveVfx({
      id,
      move,
      side,
      attackerSpeciesId,
      target,
    })
  }

  const notifyMoveVfx = (id: number, event: 'onStart' | 'onImpact' | 'onComplete') => {
    const callbacks = moveVfxCallbacksRef.current
    if (!callbacks || callbacks.id !== id) return
    if (event === 'onComplete') {
      moveVfxCallbacksRef.current = null
      setMoveVfx((current) => current?.id === id ? null : current)
    }
    callbacks[event]()
  }

  const scheduleFeedbackTimer = (callback: () => void, delayMs: number) => {
    const timer = window.setTimeout(() => {
      feedbackTimersRef.current.delete(timer)
      callback()
    }, getAnimationDuration(delayMs))
    feedbackTimersRef.current.add(timer)
  }

  const playSpriteAction = (side: 'A' | 'B', animation: 'attack' | 'hit', requestMs: number) => {
    const replayKey = ++spriteActionIdRef.current
    const waiter = spriteCompletionWaitersRef.current[side]
    if (waiter?.animation === animation) waiter.replayKey = replayKey
    const startWaiter = spriteStartWaitersRef.current[side]
    if (startWaiter?.animation === animation) startWaiter.replayKey = replayKey
    const cueWaiter = spriteCueWaitersRef.current[side]
    if (animation === 'attack' && cueWaiter) cueWaiter.replayKey = replayKey
    setSpriteActions((current) => ({ ...current, [side]: { animation, replayKey } }))
    const pokemon = side === 'A' ? pkmnA : pkmnB
    // Keep native requests alive through their actual completion, including a gated hit.
    if (pokemon && getArkamonAnimationAsset(pokemon.specieId, side === 'A' ? 'back' : 'front', animation)) return
    // Static sprites retain their short procedural feedback.
    scheduleFeedbackTimer(() => {
      setSpriteActions((current) => current[side]?.replayKey === replayKey
        ? { ...current, [side]: undefined }
        : current)
    }, requestMs)
  }

  const completeSpriteAction = (side: 'A' | 'B', animation: ArkamonBattleAnimation, replayKey: number) => {
    setSpriteActions((current) => current[side]?.animation === animation && current[side]?.replayKey === replayKey
      ? { ...current, [side]: undefined }
      : current)
    const waiter = spriteCompletionWaitersRef.current[side]
    if (!waiter || waiter.animation !== animation || (waiter.replayKey !== undefined && waiter.replayKey !== replayKey)) return
    delete spriteCompletionWaitersRef.current[side]
    waiter.onComplete()
  }

  const startSpriteAction = (side: 'A' | 'B', animation: ArkamonBattleAnimation, replayKey: number) => {
    const waiter = spriteStartWaitersRef.current[side]
    if (!waiter || waiter.animation !== animation || waiter.replayKey !== replayKey) return
    delete spriteStartWaitersRef.current[side]
    waiter.onStart()
  }

  const releaseSpriteAction = (side: 'A' | 'B', animation: ArkamonBattleAnimation, replayKey: number) => {
    const waiter = spriteCueWaitersRef.current[side]
    if (!waiter || animation !== 'attack' || waiter.replayKey !== replayKey) return
    delete spriteCueWaitersRef.current[side]
    waiter.onRelease()
  }

  const playImpactFeedback = (
    move: MossaDef,
    side: 'A' | 'B',
    playHitSound = true,
    playHitAnimation = true
  ) => {
    const feedback = getMoveVfxFeedback(move)
    if (!reducedMotion && feedback.hitStopMs > 0) {
      setPresentationPaused(true)
      scheduleFeedbackTimer(() => setPresentationPaused(false), feedback.hitStopMs)
    }

    if (playHitAnimation) playSpriteAction(side, 'hit', Math.max(240, feedback.targetShakeMs))
    if (!reducedMotion && feedback.targetShakeMs > 0 && feedback.targetShakePx > 0) {
      setShakeStrengthPx(feedback.targetShakePx)
      setShakeDurationMs(getAnimationDuration(feedback.targetShakeMs))
      setShaking(side)
      scheduleFeedbackTimer(() => setShaking(null), feedback.targetShakeMs)
    }

    if (!reducedMotion && feedback.targetFlashMs > 0) {
      setImpactFlash(side)
      scheduleFeedbackTimer(() => setImpactFlash(null), feedback.targetFlashMs)
    }

    if (!reducedMotion && feedback.cameraShakeMs > 0 && feedback.cameraShakePx > 0) {
      battleRig.camera.shake({
        amplitudePx: feedback.cameraShakePx,
        durationMs: getAnimationDuration(feedback.cameraShakeMs),
        rotateDeg: Math.min(0.6, feedback.cameraShakePx * 0.04),
      })
    }

    // Il suono del colpo arriva con l'effetto della mossa (MoveVfx), sull'impatto.
    void playHitSound
  }

  const playMoveVisuals = (
    move: MossaDef,
    side: 'A' | 'B',
    targetSide: 'A' | 'B' | null,
    onImpact: () => void,
    onComplete: () => void,
    onReleaseCue?: () => void
  ) => {
    const attacker = side === 'A' ? pkmnA : pkmnB
    const target = targetSide === 'A' ? pkmnA : targetSide === 'B' ? pkmnB : null
    if (!attacker) return
    const attackerView = side === 'A' ? 'back' : 'front'
    const targetView = targetSide === 'A' ? 'back' : 'front'
    const attackAsset = getArkamonAnimationAsset(attacker.specieId, attackerView, 'attack')
    const targetAsset = target ? getArkamonAnimationAsset(target.specieId, targetView, 'hit') : undefined
    const dedicatedAttack = !!attackAsset
    const dedicatedHit = !!targetAsset
    setHeldHitReactions(targetSide && dedicatedHit ? { [targetSide]: true } : {})
    const plan = planBattleAnimationPlayback(
      attackAsset ? (attackAsset.releaseFrame ?? 0) / attackAsset.fps * 1000 : 0,
      dedicatedHit && targetAsset ? (targetAsset.reactionFrame ?? 0) / targetAsset.fps * 1000 : 0,
      getMoveVfxImpactDelayMs(move), reducedMotion
    )
    const effectId = ++moveVfxIdRef.current
    const sequence = createBattleVisualSequence({
      waitForAttacker: dedicatedAttack,
      waitForTarget: !!targetAsset,
      onRelease: () => {
        onReleaseCue?.()
        mostraVfxMossa(move, side, effectId, {
          onStart: () => playback.vfxStart(),
          onImpact: () => sequence.impact(),
          onComplete: () => sequence.vfxComplete(),
        }, attacker.specieId, targetSide ? 'opponent' : 'self')
      },
      onImpact: () => {
        setHeldHitReactions({})
        onImpact()
      },
      onComplete: () => {
        playback.cancel()
        if (activePlaybackRef.current === active) activePlaybackRef.current = null
        onComplete()
      },
    })
    const playback = createBattleAnimationPlayback({
      plan,
      dedicatedAttack,
      dedicatedHit,
      schedule: scheduleFeedbackTimer,
      startAttack: () => {
        if (dedicatedAttack) {
          spriteStartWaitersRef.current[side] = { animation: 'attack', onStart: () => playback.attackerStart() }
          spriteCueWaitersRef.current[side] = { onRelease: () => playback.release() }
          spriteCompletionWaitersRef.current[side] = {
            animation: 'attack', onComplete: () => {
              playback.release()
              sequence.attackerComplete()
            },
          }
        }
        playSpriteAction(side, 'attack', 450)
      },
      startHit: () => {
        if (!targetSide) return
        spriteStartWaitersRef.current[targetSide] = { animation: 'hit', onStart: () => playback.targetStart() }
        spriteCompletionWaitersRef.current[targetSide] = { animation: 'hit', onComplete: () => {
          playback.targetStart()
          sequence.targetComplete()
        } }
        playSpriteAction(targetSide, 'hit', 240)
      },
      onRelease: () => sequence.release(),
    })
    const active = { cancel: () => { playback.cancel(); sequence.cancel() } }
    activePlaybackRef.current?.cancel()
    activePlaybackRef.current = active
    // A cold response from the media host must not hold the start of the
    // turn. After a short head start the sprite and VFX readers own loading.
    const ready = Promise.all([
      prepareArkamonAnimationPlayback(attacker.specieId, attackerView, 'attack'),
      target ? prepareArkamonAnimationPlayback(target.specieId, targetView, 'hit') : Promise.resolve(),
      prepareMoveVfxPlayback(move, effectId, false),
    ])
    const deadline = new Promise<void>(resolve => window.setTimeout(resolve, 200))
    void Promise.race([ready, deadline]).then(() => {
      if (activePlaybackRef.current === active) playback.start()
    })
  }

  const eseguiSequenzaOffensiva = (
    risultato: RisultatoMossa,
    side: 'A' | 'B',
    targetSide: 'A' | 'B',
    onDamageReveal: () => void,
    onComplete: (actionId: string) => void
  ) => {
    if (actionInProgressRef.current) return
    if (isChallenge) challengeActions.current += 1
    actionInProgressRef.current = true
    setAzioneInCorso(true)
    const actionId = beginAction()
    const feedback = getMoveVfxFeedback(risultato.mossa)
    const target = targetSide === 'A' ? pkmnA : pkmnB
    // Keep all resolved damage private until the dice faces have been revealed.
    setPendingHealth(target ? { side: targetSide, instanceId: target.istanzaId, hp: target.hp } : null)
    const targetWillKO = !!target && target.hp <= risultato.dannoFinale
    const targetHasHit = target && !!getArkamonAnimationAsset(target.specieId, targetSide === 'A' ? 'back' : 'front', 'hit')
    const attacker = side === 'A' ? pkmnA : pkmnB
    const intro = cine.attackStart({
      side, moveName: risultato.mossa.nome, color: VFX_TYPE_COLORS[risultato.mossa.tipo], suprema: !!risultato.suprema,
      speciesId: attacker?.specieId, pokemonName: attacker?.nome,
    })
    // The same hit reaction plays for every attack; a fatal result must not reveal KO early.
    // Lo stacco della Suprema (se c'è) termina prima che parta l'animazione dell'attacco.
    void intro.then(() => playMoveVisuals(risultato.mossa, side, targetSide, () => {
      playImpactFeedback(risultato.mossa, targetSide, true, !targetHasHit)
      cine.impact()

      const pulseId = ++impactPulseIdRef.current
      setImpactPulse({
        id: pulseId,
        side: targetSide,
        color: VFX_TYPE_COLORS[risultato.mossa.tipo],
        strength: Math.max(0.85, 0.9 + feedback.cameraShakePx * 0.06),
      })
      scheduleFeedbackTimer(() => {
        setImpactPulse((current) => (current?.id === pulseId ? null : current))
      }, 560)

    }, () => {
      if (èMossaSoloStato(risultato.mossa) && risultato.dannoFinale === 0) {
        if (risultato.mancata) playSfx('battle.miss', { pan: panForSide(targetSide) })
        appendChronicle(revealedAttackEvents(risultato, side, actionId))
        onDamageReveal()
        setPendingHealth(null)
        cine.attackEnd()
        onComplete(actionId)
        actionInProgressRef.current = false
        setAzioneInCorso(false)
        return
      }
      const waitForTargetKO = targetWillKO && !!target && !!getArkamonAnimationAsset(
        target.specieId, targetSide === 'A' ? 'back' : 'front', 'ko'
      )
      const reveal = createBattleDamageReveal({
        waitForTargetKO,
        onReveal: () => {
          if (waitForTargetKO) {
            spriteCompletionWaitersRef.current[targetSide] = {
              animation: 'ko', replayKey: 0, onComplete: () => reveal.targetKOComplete(),
            }
          }
          setPendingHealth(null)
          appendChronicle(revealedAttackEvents(risultato, side, actionId))
          onDamageReveal()
          // Il verdetto si sente insieme al numero del danno.
          const pan = panForSide(targetSide)
          if (risultato.mancata) playSfx('battle.miss', { pan })
          else if (risultato.dannoFinale > 0 && risultato.moltiplicatoreTipo > 1) playSfx('battle.super', { pan, delayMs: 60 })
          else if (risultato.dannoFinale > 0 && risultato.moltiplicatoreTipo < 1) playSfx('battle.weak', { pan, delayMs: 60 })
          // Il danno è appena diventato pubblico: solo ora la regia può mostrarlo.
          cine.damageReveal({
            targetSide, damage: risultato.dannoFinale, hpMax: target ? calcolaHPMax(target) : 0,
            ko: targetWillKO, multiplier: risultato.moltiplicatoreTipo,
          })
          // Audit fase 5: alla rivelazione il bersaglio trema in proporzione alla quota di HP persa.
          const revealShake = damageRevealShake(risultato.dannoFinale, target ? calcolaHPMax(target) : 0, targetWillKO)
          if (!reducedMotion && revealShake) {
            setShakeStrengthPx(revealShake.px)
            setShakeDurationMs(getAnimationDuration(revealShake.ms))
            setShaking(targetSide)
            scheduleFeedbackTimer(() => setShaking((current) => (current === targetSide ? null : current)), revealShake.ms)
          }
        },
        onComplete: () => {
          if (activePlaybackRef.current === reveal) activePlaybackRef.current = null
          cine.attackEnd()
          onComplete(actionId)
          actionInProgressRef.current = false
          setAzioneInCorso(false)
        },
      })
      activePlaybackRef.current = reveal
      cine.diceStart()
      mostraLancioDadi(risultato, side, reveal.diceVisible, reveal.diceComplete)
    }, () => cine.release(targetSide)))
  }

  const eseguiSequenzaCura = (
    move: MossaDef,
    side: 'A' | 'B',
    onComplete: () => void
  ) => {
    if (actionInProgressRef.current) return
    if (isChallenge) challengeActions.current += 1
    actionInProgressRef.current = true
    setAzioneInCorso(true)
    void cine.attackStart({ side, moveName: move.nome, color: VFX_TYPE_COLORS[move.tipo] })
    playMoveVisuals(move, side, null, () => {}, () => {
      cine.attackEnd()
      // Audit fase 6: la cura ha il suo suono, insieme al bagliore della barra HP.
      playSfx('battle.heal', { pan: panForSide(side) })
      onComplete()
      actionInProgressRef.current = false
      setAzioneInCorso(false)
    })
  }

  const tornaIndietro = () => {
    if (isChallenge) { const result = exitChallenge(true); if (!result.ok) mostraMessaggi([result.message]); return }
    if (audienceChoice) void audienceVote.cancel().catch(() => {})
    if (battaglia?.leagueBattle && esito) {
      const result = useGameStore.getState().concludiBattagliaLega(esito, squadraA, evoluzioniInAttesa)
      if (!result.ok) mostraMessaggi([result.message])
      return
    }
    if (!esito) return
    const result = useGameStore.getState().concludiBattaglia(esito)
    if (!result.ok) { mostraMessaggi([result.message]); return }
    useBattleArchiveStore.getState().archiveBattle({
      chronicle: chronicleRef.current, outcome: esito, playerId: giocatoreAttivo,
      location: luogoRitorno, battleType: battaglia?.tipo ?? 'Selvatico',
      title: `${giocatore.nome} · ${duelOpponentName ?? battaglia?.leagueOpponent?.nome ?? (battaglia?.allenatoreId ? getAllenatore(battaglia.allenatoreId)?.nome ?? 'Allenatore' : 'Incontro selvatico')}`,
    })
  }

  if (!pkmnA || !pkmnB) return <div className="text-white p-8">Caricamento...</div>

  const specieB = getPokemon(pkmnB.specieId)!

  const eseguiMossaPvP_B = (numeroMossa: 0 | 1 | 2, suprema = false) => {
    if (terminata || turnoA || !mostraMoseB || azioneInCorso || actionInProgressRef.current) return
    setMostraMoseB(false)
    const messaggiIniziali = messaggiTurnoBRef.current
    messaggiTurnoBRef.current = []
    eseguiMossaB(pkmnB, calcolaHPMax(pkmnB), numeroMossa, messaggiIniziali, suprema)
  }

  const passaTurnoAaB = (nuovoB: PokemonIstanza, delayMs = 1500) => {
    if (nextSide('A', latestPokemon.current.A, nuovoB) === 'A') { setTurnoA(true); return }
    setTurnoA(false)
    if (isPvP) {
      setAttesaPassaggio({ direzione: 'A→B', pendingB: nuovoB })
      return
    }
    scheduleFeedbackTimer(() => setAttesaAvversario(nuovoB), Math.min(delayMs, 250))
  }

  const passaTurnoBaA = (updatedA = latestPokemon.current.A, updatedB = latestPokemon.current.B) => {
    opponentTurnNumber.current += 1
    if (nextSide('B', updatedA, updatedB) === 'B' && updatedB) { setTurnoA(false); if (isPvP) setAttesaPassaggio({ direzione: 'A→B', pendingB: updatedB }); else setAttesaAvversario(updatedB); return }
    setAttesaAvversario(null)
    if (isPvP) {
      setAttesaPassaggio({ direzione: 'B→A' })
      return
    }
    setTurnoA(true)
  }

  const confermaPassaggio = () => {
    if (!attesaPassaggio) return
    if (attesaPassaggio.direzione === 'A→B') {
      const nb = attesaPassaggio.pendingB
      setAttesaPassaggio(null)
      turnoAvversario(nb)
    } else {
      setAttesaPassaggio(null)
      setTurnoA(true)
    }
  }

  /**
   * Finestra di priorità del giocatore: con l'avversario pronto ad agire, un Arkamon paralizzato
   * che conosce Cura paralisi può usarla subito. Conta come l'azione del round del giocatore.
   */
  const indicePriorita = !terminata && !actedThisRound.current.has('A') && (attesaAvversario || attesaPassaggio?.direzione === 'A→B')
    ? indiceMossaPrioritaria(pkmnA, moveUses.current) : null
  const usaMossaPrioritaria = () => {
    if (indicePriorita === null || azioneInCorso || actionInProgressRef.current) return
    setAttesaAvversario(null)
    if (attesaPassaggio?.direzione === 'A→B') setAttesaPassaggio(null)
    eseguiMossa(indicePriorita, false, true)
  }

  const confermaTurnoAvversario = () => {
    if (!attesaAvversario) return
    const pendingB = attesaAvversario
    setAttesaAvversario(null)
    turnoAvversario(pendingB)
  }

  const apriScambio = (richiesta: PendingSwitch) => {
    if (audienceChoice) void audienceVote.cancel().catch(() => {})
    setAudienceChoice(null)
    setMostraMoseB(false)
    setAttesaAvversario(null)
    mostraMessaggi(['Scegli un Arkamon dalla squadra.'])
    setScambioRichiesto(richiesta)
  }

  const scegliPokemonCambio = (scelto: PokemonIstanza) => {
    if (!scambioRichiesto || scelto.hp <= 0) return
    const richiesta = scambioRichiesto
    setPkmnA(scelto)
    setScambioRichiesto(null)
    resetInfoBox()
    mostraMessaggi([`${scelto.nome} entra in campo!`])
    appendChronicle([{ id: `${beginAction()}:switch`, kind: 'switch', side: 'A', title: `${scelto.nome} entra in campo`, messages: [], actor: logPokemon(scelto) }])

    if (richiesta.prossimoPasso === 'passaAB') {
      passaTurnoAaB(richiesta.pendingB ?? pkmnB, 300)
      return
    }

    passaTurnoBaA()
  }

  const specieA = getPokemon(pkmnA.specieId)!
  const hpMaxA = calcolaHPMax(pkmnA)
  const hpMaxB = calcolaHPMax(pkmnB)

  const presentaPremioXP = (
    attivo: PokemonIstanza,
    xpRes: ReturnType<typeof applicaXP>,
    annunciaLivello = true
  ) => {
    const messaggi: string[] = []
    if (xpRes.livelliGuadagnati > 0) {
      playSfx('jingle.levelup', { delayMs: 350 })
      if (annunciaLivello) messaggi.push(`${attivo.nome} è salito al livello ${xpRes.istanza.livello}!`)
    }
    if (annunciaLivello && xpRes.xpScartata > 0 && xpRes.istanza.livello < 100) {
      messaggi.push(`${attivo.nome} ha raggiunto il cap di squadra: l’EXP di questo KO non si accumula. Allena gli Arkamon di livello più basso.`)
    }
    // 5 dicembre 2026: l'evoluzione avviene subito in battaglia (applicaXPDopoKO ha già cambiato specie).
    if (xpRes.evoluzionePendente && xpRes.istanza.specieId !== attivo.specieId) {
      annunciaEvoluzione(attivo, xpRes.istanza)
      if (annunciaLivello) messaggi.push(`Cosa? ${attivo.nome} si sta evolvendo!`, messaggioEvoluzione(attivo.nome, xpRes.istanza.nome))
    }
    mostraMessaggi(messaggi)
  }

  const premiaConXP = (
    attivo: PokemonIstanza,
    sconfittoPrima: PokemonIstanza,
    sconfittoDopo: PokemonIstanza
  ): PokemonIstanza => {
    // 8 dicembre 2026 (richiesta dell'utente): anche nelle sfide fra i giocatori si guadagna EXP.
    const xpRes = applicaXPDopoKO(attivo, sconfittoPrima, sconfittoDopo, teamProgressionLimit(squadraA, attivo.istanzaId))
    appendChronicle(xpEvent(attivo, xpRes, 'A', `${beginAction()}:xp`))
    if (xpRes.xpAssegnata) presentaPremioXP(attivo, xpRes)
    return xpRes.istanza
  }

  /**
   * EXP condivisa (7 dicembre 2026): al KO di `sconfitto` l'EXP va agli ultimi due tuoi Arkamon che lo hanno
   * attaccato, anche se nel frattempo sono andati KO. `giaPremiato` l'ha già ricevuta dal colpo o dal KO.
   */
  const condividiAlKO = (squadra: PokemonIstanza[], sconfitto: PokemonIstanza, giaPremiato: string): PokemonIstanza[] => {
    const condivisa = condividiEsperienza(squadra, ultimiAttaccanti(attaccantiPerAvversario.current[sconfitto.istanzaId] ?? []), giaPremiato, sconfitto)
    if (!condivisa.guadagni.length) return squadra
    playSfx('jingle.levelup', { delayMs: 500 })
    mostraMessaggi(condivisa.guadagni.flatMap((gain) => [`${gain.prima.nome} riceve l’EXP condivisa e sale al livello ${gain.dopo.livello}!`,
      ...(gain.evoluta ? [messaggioEvoluzione(gain.prima.nome, gain.dopo.nome)] : [])]))
    condivisa.guadagni.filter((gain) => gain.evoluta).forEach((gain) => annunciaEvoluzione(gain.prima, gain.dopo))
    return condivisa.squadra
  }

  /**
   * Rimpiazzo dell'Arkamon KO del lato B. Contro gli NPC entra il primo in piedi; nella sfida fra i giocatori (8 dicembre
   * 2026, richiesta dell'utente) lo sceglie lo sfidato, come lo sfidante.
   */
  const scegliRimpiazzoB = (squadra: PokemonIstanza[], ko: PokemonIstanza, continua: (scelto: PokemonIstanza) => void) => {
    const vivi = squadra.filter((pokemon) => pokemon.istanzaId !== ko.istanzaId && pokemon.hp > 0)
    if (!isDuel || vivi.length <= 1) { continua(vivi[0]); return }
    mostraMessaggi([`${duelOpponentName ?? 'L’avversario'} sceglie chi mandare in campo.`])
    setScambioB({ squadra, koId: ko.istanzaId, motivo: `${ko.nome} non può continuare. ${duelOpponentName ?? 'L’avversario'}, scegli il prossimo Arkamon.`, continua })
  }

  /**
   * Obbedienza delle forme «(luce)» (7 dicembre 2026, sera): prima della mossa si tira un d6, con 5–6 l'Arkamon
   * esegue il comando, altrimenti il turno passa. Restituisce vero se la mossa può partire.
   */
  const disobbedisce = (pokemon: PokemonIstanza, side: Lato, messaggi: string[]): boolean => {
    const obbedienza = tiroObbedienza(pokemon.specieId, battleRng)
    if (obbedienza.obbedisce) {
      if (obbedienza.tiro !== null) mostraMessaggi([`d6: ${obbedienza.tiro}. ${pokemon.nome} ascolta il comando!`])
      return true
    }
    const testo = `d6: ${obbedienza.tiro}. ${pokemon.nome} ignora il comando!`
    appendChronicle([{ id: `${beginAction()}:obedience`, kind: 'status', side, title: `${pokemon.nome} non obbedisce`, messages: [testo],
      actor: logPokemon(pokemon), dice: [obbedienza.tiro!], diceSum: obbedienza.tiro! }])
    mostraMessaggi([...messaggi, testo])
    if (side === 'A') passaTurnoAaB(latestPokemon.current.B ?? pkmnB!, 1200)
    else passaTurnoBaA()
    return false
  }

  const premiaRivaleConXP = (
    rivale: PokemonIstanza,
    sconfittoPrima: PokemonIstanza,
    sconfittoDopo: PokemonIstanza
  ): PokemonIstanza => {
    // Gli Arkamon degli NPC non salgono di livello: niente EXP né voce in cronaca. Nelle sfide fra i giocatori sì (8 dicembre 2026).
    if (!isChallenge && !isDuel) return rivale
    const xpRes = applicaXPDopoKO(rivale, sconfittoPrima, sconfittoDopo, teamProgressionLimit(squadraB, rivale.istanzaId))
    appendChronicle(xpEvent(rivale, xpRes, 'B', `${beginAction()}:xp`))
    annunciaEvoluzione(rivale, xpRes.istanza)
    if (xpRes.livelliGuadagnati > 0) {
      playSfx('jingle.levelup', { delayMs: 350 })
      mostraMessaggi([`${rivale.nome} è salito al livello ${xpRes.istanza.livello}!`,
        ...(xpRes.istanza.specieId !== rivale.specieId ? [messaggioEvoluzione(rivale.nome, xpRes.istanza.nome)] : [])])
    }
    // B è una squadra temporanea: le sue evoluzioni non appartengono al giocatore A.
    return xpRes.istanza
  }

  const preparaTurnoGiocatore = (
    onReady: (pokemon: PokemonIstanza, messages: string[]) => void,
    resolvedStatus?: ReturnType<typeof risolviStatoInizioTurno>,
    verificaAttacco = true,
    priorita = false,
    azioneAllenatore = false
  ) => {
    if (coinOpen || statusPending.current) return
    // Con la priorità il giocatore agisce mentre il turno è ancora in attesa dell'avversario.
    if (terminata || (!turnoA && !priorita) || azioneInCorso || actionInProgressRef.current || scambioRichiesto || (!priorita && (attesaPassaggio || attesaAvversario))) return
    resetInfoBox()

    const statoRes = resolvedStatus ?? risolviStatoInizioTurno(pkmnA, hpMaxA, battleRng, verificaAttacco, azioneAllenatore)
    if (!resolvedStatus && statoRes.tiroStato !== undefined) { presentStatus(statoRes, pkmnA, () => preparaTurnoGiocatore(onReady, statoRes, verificaAttacco, priorita, azioneAllenatore)); return }
    if (statoRes.messaggi.length) appendChronicle(statusEvents(pkmnA, statoRes, 'A', `${beginAction()}:status`))
    const pkmnAEffettivo = statoRes.istanza
    setPkmnA(pkmnAEffettivo)
    setSquadraA((sq) => updateInSquadra(sq, pkmnAEffettivo))

    if (pkmnAEffettivo.hp <= 0) {
      appendChronicle([{ id: `${beginAction()}:ko`, kind: 'ko', side: 'A', title: `${pkmnAEffettivo.nome} è KO`, messages: [], actor: logPokemon(pkmnAEffettivo) }])
      const finishKO = () => {
        actionInProgressRef.current = false
        setAzioneInCorso(false)
        mostraMessaggi([...statoRes.messaggi, `${pkmnAEffettivo.nome} è caduto!`])
        playSfx('battle.ko', { pan: panForSide('A') })
        const aggiornatoB = premiaRivaleConXP(pkmnB, pkmnA, pkmnAEffettivo)
        appendChronicle([{ id: `${beginAction()}:winner`, kind: 'winner', side: 'B', winnerSide: 'B', title: `${aggiornatoB.nome} vince lo scontro`, messages: [], actor: logPokemon(aggiornatoB) }])
        setPkmnB(aggiornatoB)
        setSquadraB(isDuel ? condividiAlKO(updateInSquadra(squadraB, aggiornatoB), pkmnA, aggiornatoB.istanzaId) : (sq) => updateInSquadra(sq, aggiornatoB))
        const nextA = squadraA.find(
          (p) => p.istanzaId !== pkmnAEffettivo.istanzaId && p.hp > 0
        )
        if (nextA) {
          apriScambio({
            motivo: `${pkmnAEffettivo.nome} non può continuare.`,
            prossimoPasso: 'passaAB',
            pendingB: aggiornatoB,
          })
          return
        }
        mostraMessaggi(['Hai perso la battaglia...'])
        setEsito('sconfitta')
        setTerminata(true)
      }
      if (getArkamonAnimationDurationMs(pkmnAEffettivo.specieId, 'back', 'ko') > 0) {
        actionInProgressRef.current = true
        setAzioneInCorso(true)
        spriteCompletionWaitersRef.current.A = { animation: 'ko', replayKey: 0, onComplete: finishKO }
      } else {
        finishKO()
      }
      return
    }

    if (!statoRes.puoAgire) {
      mostraMessaggi(statoRes.messaggi)
      passaTurnoAaB(pkmnB, 1200)
      return
    }

    onReady(pkmnAEffettivo, statoRes.messaggi)
  }

  const eseguiMossa = (numeroMossa: 0 | 1 | 2, suprema = false, priorita = false) => {
    const mossaScelta = specieA.mosse[numeroMossa]
      ? getMossa(specieA.mosse[numeroMossa]!)
      : null
    if (mossaScelta && èMossaEsaurita(mossaScelta, moveUses.current, pkmnA.istanzaId)) return
    if (suprema && supremaBlockedReason(useGameStore.getState().battaglia)) return
    preparaTurnoGiocatore((pkmnAEffettivo, statusMessages) => {
    // Le forme «(luce)» rispondono al comando una volta su tre (d6: 5–6).
    if (!disobbedisce(pkmnAEffettivo, 'A', statusMessages)) return
    if (mossaScelta && !suprema) moveUses.current = registraUsoMossa(moveUses.current, pkmnAEffettivo.istanzaId, mossaScelta)
    if (mossaScelta && èMossaCura(mossaScelta)) {
      if (suprema) return
      const cura = applicaMossaCura(pkmnAEffettivo, mossaScelta, hpMaxA)
      const actionId = beginAction()
      eseguiSequenzaCura(mossaScelta, 'A', () => {
        appendChronicle([{ id: `${actionId}:heal`, kind: 'heal', side: 'A', title: `${pkmnAEffettivo.nome} usa ${mossaScelta.nome}`, messages: cura.messaggi, actor: logPokemon(cura.istanza), hpBefore: pkmnAEffettivo.hp, hpAfter: cura.istanza.hp }])
        setPkmnA(cura.istanza)
        setSquadraA((sq) => updateInSquadra(sq, cura.istanza))
        mostraMessaggi([...statusMessages, ...cura.messaggi])
        passaTurnoAaB(pkmnB, 1200)
      })
      return
    }

    const risultatoBase = suprema
      ? calcolaAzioneSuprema(pkmnAEffettivo, pkmnB, numeroMossa, battleRng)
      : calcolaDanno(pkmnAEffettivo, pkmnB, numeroMossa, battleRng, false)
    // Contro capipalestra, rivale e Superquattro la Suprema vale una volta sola: l'uso si salva con il turno.
    if (suprema && risultatoBase) limitiSfida.current = limitsAfterSuprema({ ...useGameStore.getState().battaglia!, limitiSfida: limitiSfida.current }).limitiSfida ?? limitiSfida.current
    // Boost danno: +25% agli attacchi dei tuoi Arkamon per il resto della sfida.
    const ris = risultatoBase && useGameStore.getState().battaglia?.boost?.danno ? applyDamageBoost(risultatoBase) : risultatoBase
    if (!ris) return

    const settlement = resolveBattleAttack(ris, 'A', squadraA, squadraB, teamProgressionLimit(squadraA, pkmnAEffettivo.istanzaId), isChallenge || isDuel ? teamProgressionLimit(squadraB, pkmnB.istanzaId) : 100, isChallenge || isDuel)
    attaccantiPerAvversario.current = { ...attaccantiPerAvversario.current,
      [pkmnB.istanzaId]: registraAttaccante(attaccantiPerAvversario.current[pkmnB.istanzaId] ?? [], pkmnAEffettivo.istanzaId) }
    let nuovoB = settlement.defenderAfterImpact
    let nuovaSquadraB = updateInSquadra(squadraB, nuovoB)
    eseguiSequenzaOffensiva(
      ris,
      'A',
      'B',
      () => {
        setPkmnB(nuovoB)
        setSquadraB(nuovaSquadraB)
      },
      (actionId) => {
      const risoluzione = settlement.attackerProgression
      const aggiornatoA = settlement.attacker
      appendChronicle(settledAttackEvents(ris, settlement, 'A', actionId))
      mostraMessaggi([...statusMessages, ...risoluzione.messaggi])
      if (risoluzione.xpAssegnata) presentaPremioXP(pkmnAEffettivo, risoluzione, false)
      // EXP condivisa: anche l'altro dei due ultimi attaccanti di questo avversario sale di livello.
      const nuovaSquadraA = pkmnB.hp > 0 && settlement.defenderAfterImpact.hp <= 0
        ? condividiAlKO(settlement.squadA, pkmnB, pkmnAEffettivo.istanzaId) : settlement.squadA
      setPkmnA(aggiornatoA)
      setSquadraA(nuovaSquadraA)
      if (nuovoB.hp <= 0 || aggiornatoA.hp <= 0) playSfx('battle.ko', { pan: panForSide(nuovoB.hp <= 0 ? 'B' : 'A') })

      if (settlement.defenderProgression?.livelliGuadagnati) {
        playSfx('jingle.levelup', { delayMs: 350 })
        annunciaEvoluzione(nuovoB, settlement.defender)
        mostraMessaggi([`${nuovoB.nome} è salito al livello ${settlement.defender.livello}!`,
          ...(settlement.defender.specieId !== nuovoB.specieId ? [messaggioEvoluzione(nuovoB.nome, settlement.defender.nome)] : [])])
      }
      nuovoB = settlement.defender
      nuovaSquadraB = settlement.squadB
      setPkmnB(nuovoB)
      setSquadraB(nuovaSquadraB)
      const esitoDopoMossa = settlement.outcome
      if (esitoDopoMossa) {
        const vittoria = esitoDopoMossa === 'vittoria'
        mostraMessaggi([vittoria ? 'Hai vinto la battaglia!' : 'Hai perso la battaglia...'])
        setEsito(esitoDopoMossa)
        setTerminata(true)
        return
      }

      const continua = (prossimoB: PokemonIstanza) => {
        if (nuovoB.hp <= 0) {
          mostraMessaggi([`${duelOpponentName ?? 'L\'avversario'} manda in campo ${prossimoB.nome}!`])
          appendChronicle([{ id: `${actionId}:switch-b`, kind: 'switch', side: 'B', title: `${prossimoB.nome} entra in campo`, messages: [], actor: logPokemon(prossimoB) }])
          setPkmnB(prossimoB)
        }
        if (aggiornatoA.hp <= 0) {
          mostraMessaggi([`${aggiornatoA.nome} è esausto!`])
          apriScambio({
            motivo: `${aggiornatoA.nome} non può continuare.`,
            prossimoPasso: 'passaAB',
            pendingB: prossimoB,
          })
          return
        }
        passaTurnoAaB(prossimoB, nuovoB.hp <= 0 ? 800 : 1500)
      }
      if (nuovoB.hp <= 0) scegliRimpiazzoB(nuovaSquadraB, nuovoB, continua)
      else continua(nuovoB)
    })
    }, undefined, !mossaScelta || !èMossaCura(mossaScelta), priorita)
  }

  // Porting di: EseguiAzioneCattura da old_files/Mod_Battle_Engine.txt
  const salvaCatturaConclusa = (itemId: CaptureItemId) => {
    const inCampo = latestPokemon.current.A ?? pkmnA
    const marcaPrimaDelLancio = specieGiaCatturata
    // 7 dicembre 2026 (sera): l'Arkamon in campo sale di un livello con la cattura.
    const livello = esperienzaDaCattura(updateInSquadra(squadraA, inCampo), inCampo.istanzaId, pkmnB, canJoinTeam(giocatore.squadra, pkmnB))
    const currentA = livello.guadagno?.dopo ?? inCampo
    const checkpoint = settledBattleCheckpoint({
      initialPriority: battlePriority(),
      actedThisRound: actedThisRound.current,
      turnA: true,
      pvp: false,
      chooseRivalMove: false,
      outcome: 'vittoria',
      openingComplete: true,
      evolutions: evoluzioniInAttesa,
      rivalMessages: [],
    })
    const salvata = concludiCattura(giocatoreAttivo, pkmnB, {
      pokemonA: currentA,
      pokemonB: pkmnB,
      squadraA: livello.squadra,
      squadraB,
      hpMaxA: calcolaHPMax(currentA),
      hpMaxB,
      turnoCorrente: 'A',
      checkpoint,
      cronaca: chronicleRef.current,
    }, itemId)
    if (salvata) {
      // Il livello della cattura si mostra solo dopo l'animazione (mostraCatturaConclusa): prima svelerebbe l'esito.
      catturaGuadagno.current = { guadagno: livello.guadagno, squadra: livello.squadra }
      setMarcaDuranteCattura(marcaPrimaDelLancio)
    }
    return salvata
  }

  const segnalaCatturaNonSalvata = (itemId: CaptureItemId) => {
    // Keep this resolved action pending: retry persistence without another status tick or RNG draw.
    setPendingCaptureSave({ itemId })
    setAzioneInCorso(true)
    mostraMessaggi(['Cattura non salvata. Squadra e deposito restano intatti. Libera spazio per i salvataggi del browser e riprova.'])
  }

  const mostraCatturaConclusa = () => {
    setPendingCaptureSave(null)
    setAzioneInCorso(false)
    const pendente = catturaGuadagno.current
    catturaGuadagno.current = null
    setMarcaDuranteCattura(null)
    const guadagno = pendente?.guadagno ?? null
    if (guadagno && pendente) { setPkmnA(guadagno.dopo); setSquadraA(pendente.squadra) }
    if (guadagno) {
      playSfx('jingle.levelup', { delayMs: 600 })
      mostraMessaggi([`${guadagno.prima.nome} sale al livello ${guadagno.dopo.livello} con la cattura!`,
        ...(guadagno.evoluta ? [messaggioEvoluzione(guadagno.prima.nome, guadagno.dopo.nome)] : [])])
      if (guadagno.evoluta) annunciaEvoluzione(guadagno.prima, guadagno.dopo)
    }
    // La fanfara della cattura l'ha già suonata la regia: niente fanfara di vittoria sopra.
    outcomeSoundRef.current = 'capture'
    setEsito('vittoria')
    setTerminata(true)
  }

  const completaCatturaSalvata = (itemId: CaptureItemId) => {
    if (!salvaCatturaConclusa(itemId)) {
      segnalaCatturaNonSalvata(itemId)
      return false
    }
    mostraCatturaConclusa()
    return true
  }

  /**
   * Mette in scena una cattura già decisa dal motore. Una cattura riuscita è
   * salvata prima dell'animazione: ricaricare la pagina a metà non permette
   * di ritentare il tiro. Durante la scena i comandi restano bloccati.
   */
  const presentaCattura = (plan: Parameters<typeof cine.capture>[0], itemId: CaptureItemId, onEscaped: () => void, onCaught: () => void) => {
    if (plan.caught && !salvaCatturaConclusa(itemId)) {
      segnalaCatturaNonSalvata(itemId)
      return
    }
    actionInProgressRef.current = true
    setAzioneInCorso(true)
    void cine.capture({ ...plan, item: itemId }).then(() => {
      actionInProgressRef.current = false
      if (plan.caught) {
        mostraCatturaConclusa()
        onCaught()
        return
      }
      setAzioneInCorso(false)
      onEscaped()
    })
  }

  /** Cattura con un Sacchettino della borsa: il sacchetto si consuma sempre, insieme all'esito salvato. */
  const eseguiCattura = (itemId: CaptureItemId) => {
    if (battaglia?.catturaVietata) return
    if (!haSpazioPokemon(giocatore, pkmnB)) {
      mostraMessaggi(['Nessun posto disponibile per questo Arkamon: libera uno slot nel deposito o una posizione compatibile in squadra.'])
      return
    }
    const item = getShopItem(itemId)
    if (!item || item.effect.kind !== 'capture' || (inventarioAttivo[itemId] ?? 0) <= 0) return
    const tier = item.effect.tier
    preparaTurnoGiocatore((_pokemon, statusMessages) => {
      const ris = tentaCatturaSacchettino(pkmnB, tier, battleRng)
      // Riuscita: il Sacchettino si consuma insieme alla cattura (un salvataggio rifiutato non toglie nulla).
      // Fallita: si consuma subito, prima della scena; se il browser rifiuta, il lancio non avviene.
      if (!ris.riuscita && !useGameStore.getState().spendiOggetto(giocatoreAttivo, itemId)) {
        mostraMessaggi([`${item.name} non usato: il browser non può salvare la partita.`])
        return
      }
      const detail = ris.roll === null
        ? `${item.name}: cattura garantita, nessun dado.`
        : `d20: ${ris.roll}. Serve ${ris.soglia} o più (Arkamon ${ris.difficolta}, ${ris.fascia.replace('pieno', 'HP sopra il 50%').replace('+status', ' con status').replace(/^(25|50)/, 'HP al $1%')}).`
      appendChronicle([{ id: `${beginAction()}:capture`, kind: 'capture', side: 'A', title: ris.riuscita ? `${pkmnB.nome} catturato` : `${pkmnB.nome} sfugge alla cattura`, messages: [detail], target: logPokemon(pkmnB), ...(ris.roll === null ? {} : { diceSum: ris.roll }) }])
      mostraMessaggi([...statusMessages, `Lanci un ${item.name}...`])
      const plan = ris.roll === null ? planMasterCapture() : planD20Capture({ roll: ris.roll, soglia: ris.soglia!, riuscita: ris.riuscita })
      presentaCattura(plan, itemId, () => {
        mostraMessaggi([`${pkmnB.nome} è scappato dal ${item.name}!`])
        passaTurnoAaB(pkmnB, 0)
      }, () => mostraMessaggi([`${pkmnB.nome} è stato catturato!`]))
    }, undefined, false, false, true)
  }

  /** Boost del Database: sostituisce la mossa del turno e vale per il resto della sfida. */
  const eseguiBoost = (itemId: ShopItemId, boost: 'velocita' | 'danno'): { ok: boolean; message: string } => {
    const current = useGameStore.getState().battaglia
    const blocked = boostBlockedReason(current)
    if (blocked) return { ok: false, message: blocked }
    if (current?.boost?.[boost]) return { ok: false, message: 'Questo Boost è già attivo in questa sfida.' }
    if ((giocatore.inventario[itemId] ?? 0) < 1) return { ok: false, message: 'Questo oggetto non è nella borsa.' }
    const name = getShopItem(itemId)!.name
    preparaTurnoGiocatore((active, messages) => {
      const nextBoost = { ...(current?.boost ?? {}), [boost]: true }
      const priority: Lato = nextBoost.velocita ? 'A' : initialCheckpoint?.initialPriority ?? 'A'
      const acted = new Set(actedThisRound.current)
      const side = nextBattleSide(acted, 'A', priority, active.stato?.tipo, pkmnB.stato?.tipo)
      const checkpoint = settledBattleCheckpoint({ initialPriority: priority, actedThisRound: acted,
        turnA: side === 'A', pvp: isPvP, chooseRivalMove: false, passDirection: side === 'B' && isPvP ? 'A→B' : undefined,
        outcome: null, openingComplete: true, evolutions: evoluzioniInAttesa, rivalMessages: [], audienceBattleId: audienceBattleId.current, opponentTurnNumber: opponentTurnNumber.current })
      const text = boost === 'velocita' ? 'Per il resto della sfida i tuoi Arkamon agiscono per primi.' : 'Per il resto della sfida i tuoi Arkamon fanno il 25% di danni in più.'
      const event = { id: `${chronicleRef.current.battleId}:${chronicleRef.current.nextSequence}:item`, kind: 'heal' as const, side: 'A' as const,
        title: name, messages: [text], actor: logPokemon(active), hpBefore: active.hp, hpAfter: active.hp }
      const candidate = appendBattleEvents({ ...chronicleRef.current, nextSequence: chronicleRef.current.nextSequence + 1 }, [event])
      const currentSquad = updateInSquadra(squadraA, active)
      const committed = useGameStore.getState().usaOggetto(giocatoreAttivo, itemId, { boost: nextBoost, pokemonA: active, squadraA: currentSquad, pokemonB: pkmnB, squadraB,
        turnoCorrente: side, checkpoint, cronaca: candidate, log: [...messages, `${name}! ${text}`] })
      if (!committed) { mostraMessaggi(['Oggetto non usato: il browser non può salvare la partita.']); return }
      beginAction(); appendChronicle([event])
      playSfx('battle.boost', { pan: panForSide('A') })
      setPkmnA(active); setSquadraA(currentSquad); mostraMessaggi([...messages, `${name}! ${text}`]); passaTurnoAaB(pkmnB, 0)
    }, undefined, false, false, true)
    return { ok: true, message: 'Boost attivato.' }
  }

  const eseguiOggetto = (itemId: ShopItemId, instanceId: string): { ok: boolean; message: string } => {
    if (!turnoA || terminata || azioneInCorso || actionInProgressRef.current || coinOpen || statusRoll || scambioRichiesto || attesaAvversario || attesaPassaggio) return { ok: false, message: 'Attendi il tuo turno.' }
    const boostItem = getShopItem(itemId)
    if (boostItem?.effect.kind === 'boost') return eseguiBoost(itemId, boostItem.effect.boost)
    const target = squadraA.find((pokemon) => pokemon.istanzaId === instanceId)
    const preview = target && resolveItemEffect(target, itemId)
    if (!preview?.ok) return { ok: false, message: preview?.message ?? 'Scegli un Arkamon della squadra.' }
    const potionBlocked = potionBlockedReason(battleWithLimits(), itemId, instanceId)
    if (potionBlocked) return { ok: false, message: potionBlocked }
    if ((giocatore.inventario[itemId] ?? 0) < 1) return { ok: false, message: 'Questo oggetto non è nella borsa.' }
    preparaTurnoGiocatore((active, messages) => {
      const currentSquad = updateInSquadra(squadraA, active)
      const currentTarget = currentSquad.find((pokemon) => pokemon.istanzaId === instanceId)!
      const effect = resolveItemEffect(currentTarget, itemId, battleRng)
      if (!effect.ok || !effect.pokemon) { mostraMessaggi([effect.message]); return }
      const nextSquad = updateInSquadra(currentSquad, effect.pokemon)
      const nextA = instanceId === active.istanzaId ? effect.pokemon : active
      const acted = new Set(actedThisRound.current)
      const side = nextBattleSide(acted, 'A', battlePriority(), nextA.stato?.tipo, pkmnB.stato?.tipo)
      const checkpoint = settledBattleCheckpoint({ initialPriority: battlePriority(), actedThisRound: acted,
        turnA: side === 'A', pvp: isPvP, chooseRivalMove: false, passDirection: side === 'B' && isPvP ? 'A→B' : undefined,
        outcome: null, openingComplete: true, evolutions: evoluzioniInAttesa, rivalMessages: [], audienceBattleId: audienceBattleId.current, opponentTurnNumber: opponentTurnNumber.current })
      const event = { id: `${chronicleRef.current.battleId}:${chronicleRef.current.nextSequence}:item`, kind: 'heal' as const, side: 'A' as const,
        title: `${getShopItem(itemId)!.name} su ${effect.pokemon.nome}`, messages: [effect.message], actor: logPokemon(effect.pokemon), hpBefore: currentTarget.hp, hpAfter: effect.pokemon.hp }
      const candidate = appendBattleEvents({ ...chronicleRef.current, nextSequence: chronicleRef.current.nextSequence + 1 }, [event])
      const limits = limitsAfterItem(battleWithLimits(), itemId, instanceId)
      const committed = useGameStore.getState().usaOggetto(giocatoreAttivo, itemId, { pokemonA: nextA, squadraA: nextSquad, pokemonB: pkmnB, squadraB, ...limits,
        turnoCorrente: side, checkpoint, cronaca: candidate, log: [...messages, effect.message], ...(randomState.current ? { seeded: { ...randomState.current }, challengeActionCount: challengeActions.current + 1 } : {}) })
      if (!committed) { mostraMessaggi(['Oggetto non usato: il browser non può salvare la partita.']); return }
      if (limits.limitiSfida) limitiSfida.current = limits.limitiSfida
      if (isChallenge) challengeActions.current += 1
      beginAction(); appendChronicle([event])
      playSfx('battle.item')
      if (effect.pokemon.hp > currentTarget.hp) playSfx('battle.heal', { delayMs: 220, pan: panForSide(side) })
      setPkmnA(nextA); setSquadraA(nextSquad); mostraMessaggi([...messages, effect.message]); passaTurnoAaB(pkmnB, 0)
    }, undefined, false, false, true)
    return { ok: true, message: 'Uso dell’oggetto avviato.' }
  }

  /**
   * Borsa dello sfidato (8 dicembre 2026, richiesta dell'utente): nella sfida fra i giocatori anche chi è sfidato usa i suoi
   * oggetti al posto della mossa, sui suoi Arkamon. Il turno passa come dopo una mossa.
   */
  const eseguiOggettoB = (itemId: ShopItemId, instanceId: string): { ok: boolean; message: string } => {
    const duello = battaglia?.duello
    if (!duello || !avversarioDuello || !mostraMoseB || terminata || azioneInCorso || actionInProgressRef.current || coinOpen || statusRoll || scambioRichiesto || scambioB)
      return { ok: false, message: 'Attendi il tuo turno.' }
    if (getShopItem(itemId)?.effect.kind === 'boost') return { ok: false, message: boostBlockedReason(battaglia) ?? 'I Boost li usa solo chi lancia la sfida.' }
    const target = squadraB.find((pokemon) => pokemon.istanzaId === instanceId)
    const preview = target && resolveItemEffect(target, itemId)
    if (!target || !preview?.ok) return { ok: false, message: preview?.message ?? 'Scegli un Arkamon della squadra.' }
    if ((avversarioDuello.inventario[itemId] ?? 0) < 1) return { ok: false, message: 'Questo oggetto non è nella borsa.' }
    const effect = resolveItemEffect(target, itemId, battleRng)
    if (!effect.ok || !effect.pokemon) return { ok: false, message: effect.message }
    const nextSquad = updateInSquadra(squadraB, effect.pokemon)
    const nextB = instanceId === pkmnB!.istanzaId ? effect.pokemon : pkmnB!
    const acted = new Set(actedThisRound.current)
    const side = nextBattleSide(acted, 'B', battlePriority(), pkmnA!.stato?.tipo, nextB.stato?.tipo)
    const checkpoint = settledBattleCheckpoint({ initialPriority: battlePriority(), actedThisRound: acted,
      turnA: side === 'A', pvp: isPvP, chooseRivalMove: false, passDirection: isPvP ? (side === 'A' ? 'B→A' : 'A→B') : undefined,
      outcome: null, openingComplete: true, evolutions: evoluzioniInAttesa, rivalMessages: [], audienceBattleId: audienceBattleId.current, opponentTurnNumber: opponentTurnNumber.current + 1 })
    const event = { id: `${chronicleRef.current.battleId}:${chronicleRef.current.nextSequence}:item`, kind: 'heal' as const, side: 'B' as const,
      title: `${getShopItem(itemId)!.name} su ${effect.pokemon.nome}`, messages: [effect.message], actor: logPokemon(effect.pokemon), hpBefore: target.hp, hpAfter: effect.pokemon.hp }
    const candidate = appendBattleEvents({ ...chronicleRef.current, nextSequence: chronicleRef.current.nextSequence + 1 }, [event])
    const messages = [...messaggiTurnoBRef.current, effect.message]
    const committed = useGameStore.getState().usaOggetto(duello.avversario, itemId, { pokemonA: pkmnA!, squadraA, pokemonB: nextB, squadraB: nextSquad,
      turnoCorrente: side, checkpoint, cronaca: candidate, log: messages })
    if (!committed) return { ok: false, message: 'Oggetto non usato: il browser non può salvare la partita.' }
    messaggiTurnoBRef.current = []
    setMostraMoseB(false)
    beginAction(); appendChronicle([event])
    playSfx('battle.item')
    if (effect.pokemon.hp > target.hp) playSfx('battle.heal', { delayMs: 220, pan: panForSide('B') })
    setPkmnB(nextB); setSquadraB(nextSquad); mostraMessaggi(messages); passaTurnoBaA(pkmnA!, nextB)
    return { ok: true, message: 'Oggetto usato.' }
  }

  const turnoAvversario = (statoBcorrente: PokemonIstanza, resolvedStatus?: ReturnType<typeof risolviStatoInizioTurno>) => {
    if (coinOpen || statusPending.current) return
    if (terminata || actionInProgressRef.current || azioneInCorso || scambioRichiesto) return
    resetInfoBox()
    const hpMaxBcorrente = calcolaHPMax(statoBcorrente)
    // B sceglie la mossa dopo gli altri status: il tiro PAR serve solo se attacca.
    const statoRes = resolvedStatus ?? risolviStatoInizioTurno(statoBcorrente, hpMaxBcorrente, battleRng, false)
    if (!resolvedStatus && statoRes.tiroStato !== undefined) { presentStatus(statoRes, statoBcorrente, () => turnoAvversario(statoBcorrente, statoRes)); return }
    if (statoRes.messaggi.length) appendChronicle(statusEvents(statoBcorrente, statoRes, 'B', `${beginAction()}:status`))
    const bEffettivo = statoRes.istanza
    setPkmnB(bEffettivo)
    setSquadraB((sq) => updateInSquadra(sq, bEffettivo))

    if (bEffettivo.hp <= 0) {
      appendChronicle([{ id: `${beginAction()}:ko`, kind: 'ko', side: 'B', title: `${bEffettivo.nome} è KO`, messages: [], actor: logPokemon(bEffettivo) }])
      const finishKO = () => {
        actionInProgressRef.current = false
        setAzioneInCorso(false)
        mostraMessaggi(statoRes.messaggi)
        mostraMessaggi([`${bEffettivo.nome} è caduto!`])
        playSfx('battle.ko', { pan: panForSide('B') })
        const aggiornatoA = premiaConXP(pkmnA, statoBcorrente, bEffettivo)
        appendChronicle([{ id: `${beginAction()}:winner`, kind: 'winner', side: 'A', winnerSide: 'A', title: `${aggiornatoA.nome} vince lo scontro`, messages: [], actor: logPokemon(aggiornatoA) }])
        setPkmnA(aggiornatoA)
        setSquadraA(condividiAlKO(updateInSquadra(squadraA, aggiornatoA), statoBcorrente, aggiornatoA.istanzaId))
        const nextB = squadraB.find(
          (p) => p.istanzaId !== bEffettivo.istanzaId && p.hp > 0
        )
        if (nextB && !isSelvatico) {
          scegliRimpiazzoB(squadraB, bEffettivo, (scelto) => {
            mostraMessaggi([`${duelOpponentName ?? 'L\'avversario'} manda in campo ${scelto.nome}!`])
            appendChronicle([{ id: `${beginAction()}:switch-b`, kind: 'switch', side: 'B', title: `${scelto.nome} entra in campo`, messages: [], actor: logPokemon(scelto) }])
            setPkmnB(scelto)
            passaTurnoBaA(aggiornatoA, scelto)
          })
          return
        }
        mostraMessaggi(['Hai vinto la battaglia!'])
        setEsito('vittoria')
        setTerminata(true)
      }
      if (getArkamonAnimationDurationMs(bEffettivo.specieId, 'front', 'ko') > 0) {
        actionInProgressRef.current = true
        setAzioneInCorso(true)
        spriteCompletionWaitersRef.current.B = { animation: 'ko', replayKey: 0, onComplete: finishKO }
      } else {
        finishKO()
      }
      return
    }

    if (!statoRes.puoAgire) {
      mostraMessaggi(statoRes.messaggi)
      passaTurnoBaA()
      return
    }

    if (audienceEnabled && audienceSession && battaglia && audienceChannelForBattle(battaglia)) {
      const request = makeAudienceRoundRequest(battaglia, bEffettivo, pkmnA,
        audienceBattleId.current, opponentTurnNumber.current, audienceDuration, moveUses.current)
      if (request) {
        setMostraMoseB(false)
        setAudienceChoice({ sessionId: audienceSession.sessionId, request, pokemon: bEffettivo, messages: statoRes.messaggi })
        return
      }
    }

    if (isPvP || audienceChannelForBattle(battaglia) === 'boss') {
      messaggiTurnoBRef.current = statoRes.messaggi
      setMostraMoseB(true)
      return
    }

    const mossaIdx = scegliMossaIA(bEffettivo, pkmnA, battleRng, mosseEsaurite(bEffettivo, moveUses.current))
    eseguiMossaB(bEffettivo, hpMaxBcorrente, mossaIdx, statoRes.messaggi)
  }

  const eseguiMossaB = (
    bEffettivo: PokemonIstanza,
    hpMaxBcorrente: number,
    mossaIdx: 0 | 1 | 2,
    messaggiIniziali: string[] = [],
    suprema?: boolean,
    resolvedParalysis?: ReturnType<typeof risolviStatoInizioTurno>
  ) => {
    const specieB = getPokemon(bEffettivo.specieId)
    // Una mossa esaurita (voto o scelta già preparata) lascia la scelta all'IA fra quelle rimaste.
    const sceltaB = specieB?.mosse[mossaIdx] ? getMossa(specieB.mosse[mossaIdx]!) : null
    if (sceltaB && èMossaEsaurita(sceltaB, moveUses.current, bEffettivo.istanzaId)) {
      mossaIdx = scegliMossaIA(bEffettivo, pkmnA, battleRng, mosseEsaurite(bEffettivo, moveUses.current))
    }
    const mossaIdB = specieB?.mosse[mossaIdx] ?? null
    const mossaDefB = mossaIdB ? getMossa(mossaIdB) : null

    if (bEffettivo.stato?.tipo === 'Paralizzato' && (!mossaDefB || !èMossaCura(mossaDefB))) {
      const statoRes = resolvedParalysis ?? risolviStatoInizioTurno(bEffettivo, hpMaxBcorrente, battleRng)
      if (!resolvedParalysis && statoRes.tiroStato !== undefined) {
        presentStatus(statoRes, bEffettivo, () => eseguiMossaB(bEffettivo, hpMaxBcorrente, mossaIdx, messaggiIniziali, suprema, statoRes))
        return
      }
      if (statoRes.messaggi.length) appendChronicle(statusEvents(bEffettivo, statoRes, 'B', `${beginAction()}:paralysis`))
      bEffettivo = statoRes.istanza
      setPkmnB(bEffettivo)
      setSquadraB((sq) => updateInSquadra(sq, bEffettivo))
      messaggiIniziali = [...messaggiIniziali, ...statoRes.messaggi]
      if (!statoRes.puoAgire) {
        mostraMessaggi(messaggiIniziali)
        passaTurnoBaA(pkmnA, bEffettivo)
        return
      }
    }

    // Forme «(luce)» del lato B: obbediscono una volta su tre nella sfida fra i giocatori e, dall'8 dicembre 2026 (richiesta
    // dell'utente), anche con gli allenatori avversari, tranne i Superquattro. I selvatici non ricevono comandi.
    if (obbedienzaB && !disobbedisce(bEffettivo, 'B', messaggiIniziali)) return
    if (mossaDefB && !suprema) moveUses.current = registraUsoMossa(moveUses.current, bEffettivo.istanzaId, mossaDefB)
    if (mossaDefB && èMossaCura(mossaDefB)) {
      if (suprema) return
      const cura = applicaMossaCura(bEffettivo, mossaDefB, hpMaxBcorrente)
      const actionId = beginAction()
      eseguiSequenzaCura(mossaDefB, 'B', () => {
        appendChronicle([{ id: `${actionId}:heal`, kind: 'heal', side: 'B', title: `${bEffettivo.nome} usa ${mossaDefB.nome}`, messages: cura.messaggi, actor: logPokemon(cura.istanza), hpBefore: bEffettivo.hp, hpAfter: cura.istanza.hp }])
        setPkmnB(cura.istanza)
        setSquadraB((sq) => updateInSquadra(sq, cura.istanza))
        mostraMessaggi([...messaggiIniziali, ...cura.messaggi])
        passaTurnoBaA()
      })
      return
    }

    const ris = suprema
      ? calcolaAzioneSuprema(bEffettivo, pkmnA, mossaIdx, battleRng)
      : calcolaDanno(bEffettivo, pkmnA, mossaIdx, battleRng, suprema)
    if (!ris) {
      passaTurnoBaA()
      return
    }
    const settlement = resolveBattleAttack(ris, 'B', squadraA, squadraB, teamProgressionLimit(squadraA, pkmnA.istanzaId), isChallenge || isDuel ? teamProgressionLimit(squadraB, bEffettivo.istanzaId) : 100, isChallenge || isDuel)
    // Sfida fra i giocatori (8 dicembre 2026): anche gli attaccanti dello sfidato si contano per l'EXP condivisa.
    if (isDuel) attaccantiPerAvversario.current = { ...attaccantiPerAvversario.current,
      [pkmnA.istanzaId]: registraAttaccante(attaccantiPerAvversario.current[pkmnA.istanzaId] ?? [], bEffettivo.istanzaId) }
    const nuovoA = settlement.defenderAfterImpact
    const nuovaSquadraA = updateInSquadra(squadraA, nuovoA)
    eseguiSequenzaOffensiva(
      ris,
      'B',
      'A',
      () => {
        setPkmnA(nuovoA)
        setSquadraA(nuovaSquadraA)
      },
      (actionId) => {
      const risoluzione = settlement.attackerProgression
      const bDopoAutodanno = settlement.attacker
      appendChronicle(settledAttackEvents(ris, settlement, 'B', actionId))
      mostraMessaggi([...messaggiIniziali, ...risoluzione.messaggi])
      if (risoluzione.livelliGuadagnati > 0) playSfx('jingle.levelup', { delayMs: 350 })
      annunciaEvoluzione(ris.attaccante, risoluzione.istanzaPrimaDelContraccolpo)
      // La squadra B resta nella battaglia; la coda evoluzioni appartiene ad A.
      setPkmnB(bDopoAutodanno)
      const nuovaSquadraB = isDuel && pkmnA.hp > 0 && nuovoA.hp <= 0
        ? condividiAlKO(settlement.squadB, pkmnA, bDopoAutodanno.istanzaId) : settlement.squadB
      setSquadraB(nuovaSquadraB)
      if (nuovoA.hp <= 0 || bDopoAutodanno.hp <= 0) playSfx('battle.ko', { pan: panForSide(nuovoA.hp <= 0 ? 'A' : 'B') })

      // Se A sopravvive al colpo e B cade per il proprio contraccolpo, A vince.
      // Nel doppio KO il premio è già stato assegnato al solo attaccante B.
      const aggiornatoA = settlement.defender
      if (settlement.defenderProgression?.xpAssegnata) presentaPremioXP(nuovoA, settlement.defenderProgression)
      setPkmnA(aggiornatoA)
      setSquadraA(settlement.defenderProgression?.xpAssegnata && bDopoAutodanno.hp <= 0
        ? condividiAlKO(settlement.squadA, bEffettivo, aggiornatoA.istanzaId) : settlement.squadA)
      const esitoDopoMossa = settlement.outcome
      if (esitoDopoMossa) {
        const vittoria = esitoDopoMossa === 'vittoria'
        mostraMessaggi([vittoria ? 'Hai vinto la battaglia!' : 'Hai perso la battaglia...'])
        setEsito(esitoDopoMossa)
        setTerminata(true)
        return
      }

      const continua = (prossimoB: PokemonIstanza) => {
        if (bDopoAutodanno.hp <= 0) {
          mostraMessaggi([`${bDopoAutodanno.nome} è esausto! ${duelOpponentName ?? 'L\'avversario'} manda in campo ${prossimoB.nome}!`])
          appendChronicle([{ id: `${actionId}:switch-b`, kind: 'switch', side: 'B', title: `${prossimoB.nome} entra in campo`, messages: [], actor: logPokemon(prossimoB) }])
          setPkmnB(prossimoB)
        }
        if (nuovoA.hp <= 0) {
          mostraMessaggi([`${nuovoA.nome} è KO!`])
          apriScambio({
            motivo: `${nuovoA.nome} è KO.`,
            prossimoPasso: 'passaAdA',
          })
          return
        }
        passaTurnoBaA(aggiornatoA, prossimoB)
      }
      if (bDopoAutodanno.hp <= 0) scegliRimpiazzoB(nuovaSquadraB, bDopoAutodanno, continua)
      else continua(bDopoAutodanno)
    })
  }

  function finishAudienceChoice(index: 0 | 1 | 2, message: string, automaticFallback = false) {
    const pending = audienceChoice
    if (!pending || completedAudienceTurns.current.has(pending.request.turnKey)
      || actionInProgressRef.current || azioneInCorso || terminata || turnoA
      || latestPokemon.current.B?.istanzaId !== pending.pokemon.istanzaId) return
    const current = latestPokemon.current.B
    const option = pending.request.options.find((item) => item.index === index)
    if (!option || getPokemon(current.specieId)?.mosse[index] !== option.moveId) return
    completedAudienceTurns.current.add(pending.request.turnKey)
    appendChronicle([{ id: `${pending.request.turnKey}:audience`, kind: 'audience', side: 'B', title: pending.request.channel === 'boss' ? 'Comando dell’ospite' : 'Scelta del pubblico', messages: [message] }])
    setAudienceChoice(null)
    setMostraMoseB(false)
    // A public choice is a normal human action, including legacy SUPREMA moves.
    // Only the automatic fallback retains the AI's legacy classification.
    eseguiMossaB(current, calcolaHPMax(current), index, [...pending.messages, message], automaticFallback ? undefined : false)
  }

  const continueWithoutAudience = () => {
    if (!audienceChoice) return
    void audienceVote.cancel().catch(() => {})
    finishAudienceChoice(audienceChoice.request.fallbackIndex, audienceChoice.request.channel === 'boss'
      ? 'La regia sceglie esplicitamente la mossa automatica al posto dell’ospite.'
      : 'La regia continua senza votazione: il rivale sceglie automaticamente.', true)
  }

  const waitingForGuest = audienceChoice?.request.channel === 'boss'
  const showPlayerCommands = !waitingForGuest && !terminata && !mostraMoseB && !attesaPassaggio && !attesaAvversario && !scambioRichiesto && !scambioB
  const showRivalCommands = !waitingForGuest && mostraMoseB && !terminata && !scambioRichiesto && !scambioB

  const bgBattaglia = customBattleBackground
    ? assetUrl(customBattleBackground)
    : getBackground(luogoRitorno) ?? BATTLE_BG_DEFAULT
  const mosseA = specieA.mosse
    .map((mossaId, i) => {
      const mossa = mossaId ? getMossa(mossaId) : null
      return mossa ? { mossa, idx: i as 0 | 1 | 2 } : null
    })
    .filter((entry): entry is { mossa: MossaDef; idx: 0 | 1 | 2 } => entry !== null)
  const mosseB = specieB.mosse
    .map((mossaId, i) => {
      const mossa = mossaId ? getMossa(mossaId) : null
      return mossa ? { mossa, idx: i as 0 | 1 | 2 } : null
    })
    .filter((entry): entry is { mossa: MossaDef; idx: 0 | 1 | 2 } => entry !== null)

  const activeAnimationA: ArkamonBattleAnimation | undefined =
    spriteActions.A
      ? spriteActions.A.animation
      : terminata && esito === 'vittoria'
      ? 'victory'
      : undefined
  const activeAnimationB: ArkamonBattleAnimation | undefined =
    spriteActions.B
      ? spriteActions.B.animation
      : terminata && esito === 'sconfitta'
      ? 'victory'
      : undefined

  return (
    <BattleLayoutProvider value={battleLayout}><div
      data-battle-layout-root
      data-reference-ui="aurora"
      className="battle-stage w-full h-full relative overflow-hidden"
      data-battle-impact-held={presentationPaused}
      data-battle-assets-ready={assetReadiness.ready}
      data-battle-decoded-vfx-bytes={assetReadiness.metrics.images.decodedBytes}
      data-battle-decoded-native-bytes={assetReadiness.metrics.pages.decodedBytes}
    >
      <ChallengeBanner embedded />
      {evoluzioniInScena[0] && <BattleEvolutionCutscene key={evoluzioniInScena[0].key} evolution={evoluzioniInScena[0]} onDone={() => setEvoluzioniInScena((coda) => coda.slice(1))} />}
      <BattleLogPanel chronicle={chronicle} busy={azioneInCorso || coinOpen || !!statusRoll} />
      {previewView === 'dice' && <DiceRollOverlay staticPreview roll={{ id: -1, side: 'A', moveName: 'Attacco di esempio', rolls: [2, 4, 6], increment: 2, damage: 14 }} />}
      {previewView === 'bag' && <BattleItemDialog squad={squadraA} inventory={giocatore.inventario} onUse={() => ({ ok: false, message: 'Anteprima del layout: nessun oggetto usato.' })} onClose={() => {}} />}
      {!waitingForGuest && !terminata && <button type="button" data-battle-bag-command="" className="absolute bottom-3 right-3 z-[var(--battle-z-command)] rounded border border-violet-300 bg-slate-950 px-3 py-2 text-sm text-white" disabled={!turnoA || azioneInCorso || coinOpen || !!statusRoll || !!attesaAvversario || !!attesaPassaggio || !!scambioRichiesto || !!scambioB || !!mostraMoseB} onClick={() => setBagOpen(true)}>Borsa</button>}
      {bagOpen && <BattleItemDialog squad={squadraA} inventory={giocatore.inventario} onUse={eseguiOggetto} onClose={() => setBagOpen(false)} boostBlocked={boostBlockedReason(battaglia)} activeBoosts={battaglia?.boost}
        itemBlocked={(itemId, instanceId) => potionBlockedReason(battleWithLimits(), itemId, instanceId)} />}
      {/* 8 dicembre 2026: la borsa dello sfidato, nel suo turno della sfida fra i giocatori. */}
      {showRivalCommands && isDuel && avversarioDuello && <button type="button" data-battle-bag-command="B" className="absolute bottom-3 left-3 z-[var(--battle-z-command)] rounded border border-violet-300 bg-slate-950 px-3 py-2 text-sm text-white" disabled={azioneInCorso || coinOpen || !!statusRoll} onClick={() => setBagOpenB(true)}>Borsa di {avversarioDuello.nome || `Giocatore ${avversarioDuello.id}`}</button>}
      {bagOpenB && avversarioDuello && <BattleItemDialog squad={squadraB} inventory={avversarioDuello.inventario} onUse={eseguiOggettoB} onClose={() => setBagOpenB(false)} boostBlocked={boostBlockedReason(battaglia)} activeBoosts={undefined} />}
      {audienceChoice && !terminata && <BattleAudienceOverlay
        request={audienceChoice.request} round={audienceVote.round} status={audienceVote.status}
        remainingMs={audienceVote.remainingMs} error={audienceVote.error}
        joinUrl={audienceChoice.request.channel === 'npc' ? audienceSession?.joinUrls.npc ?? '' : ''}
        onRetry={audienceVote.retry} onCloseEarly={audienceVote.closeEarly} onFallback={continueWithoutAudience}
      />}
      {/* La moneta si lancia dopo la Carta VS: durante la transizione di ingresso resta in attesa. */}
      {coinOpen && battaglia && !sceneTransitioning ? <BattleOpeningOverlay kind="coin" value={battaglia.turnoCorrente === 'A' ? 0 : 1} coinFaces={{ heads: { nome: pkmnA.nome, specieId: pkmnA.specieId }, tails: { nome: pkmnB.nome, specieId: pkmnB.specieId } }} title="Stesso livello: decide la moneta" result={`${battaglia.turnoCorrente === 'A' ? 'Testa' : 'Croce'} · Inizia ${battaglia.turnoCorrente === 'A' ? pkmnA.nome : pkmnB.nome}`} onContinue={() => setCoinOpen(false)} /> : null}
      {statusRoll ? <BattleOpeningOverlay key={statusRoll.id} kind="die" value={statusRoll.value} title={statusRoll.title} result={`Risultato: ${statusRoll.value}`} onContinue={statusRoll.done} /> : null}
      {supremaSide && !terminata && !azioneInCorso && !coinOpen && !statusRoll && (
        <SupremeMoveDialog
          moves={supremaSide === 'A' ? mosseA : mosseB}
          level={supremaSide === 'A' ? pkmnA.livello : pkmnB.livello}
          recoil={costoSuprema(supremaSide === 'A' ? hpMaxA : hpMaxB)}
          pokemonName={supremaSide === 'A' ? pkmnA.nome : pkmnB.nome}
          onClose={() => setSupremaSide(null)}
          onChoose={(idx) => {
            const side = supremaSide
            setSupremaSide(null)
            if (side === 'A') eseguiMossa(idx, true)
            else eseguiMossaPvP_B(idx, true)
          }}
        />
      )}

      <AnimatePresence onExitComplete={() => diceExitRef.current?.()}>
        {diceRoll && (
          <DiceRollOverlay key={diceRoll.id} roll={diceRoll} onVisible={() => revealLancioDadi(diceRoll.id)} />
        )}
      </AnimatePresence>

      {isNPC && (
        <>
          <BattleLayoutItem
            layoutKey="enemySquad"
            label="Squadra nemica"
            rect={battleLayout.enemySquad}
            editing={layoutEditing}
            onChange={updateBattleLayout}
          >
            <SquadIndicator squadra={squadraB} />
          </BattleLayoutItem>
          <BattleLayoutItem
            layoutKey="playerSquad"
            label="Squadra giocatore"
            rect={battleLayout.playerSquad}
            editing={layoutEditing}
            onChange={updateBattleLayout}
          >
            <SquadIndicator squadra={squadraA} />
          </BattleLayoutItem>
        </>
      )}

      <Stage rig={battleRig} data-battle-world className="battle-world absolute inset-0">
      {/* Il fondale è un livello lontano: nelle inquadrature si muove meno degli Arkamon e il margine copre i bordi durante lo shake. */}
      <StageLayer depth={0.9} bleed={1.03} className="bg-cover bg-center" style={{ backgroundImage: `url(${bgBattaglia})` }}>
        {/* Desktop HD conserva il movimento di camera, senza ridisegnare il fondale in WebGL a ogni fotogramma. */}
        {!desktopHd && <DepthBackground src={bgBattaglia} className="absolute inset-0" />}
        <AmbientParticles variant="motes" count={22} seed={3} />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/10 via-transparent to-slate-950/60 pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-slate-950/80 to-transparent pointer-events-none" />
        <div className={`battle-knockout-veil ${cine.knockoutSide ? 'is-active' : ''}`} data-battle-knockout-veil={cine.knockoutSide ?? undefined} />
      </StageLayer>

      <AnimatePresence>
        {moveVfx && <MoveVfx key={moveVfx.id} effect={moveVfx} soundEnabled
          onStart={() => notifyMoveVfx(moveVfx.id, 'onStart')}
          onImpact={() => notifyMoveVfx(moveVfx.id, 'onImpact')}
          onComplete={() => notifyMoveVfx(moveVfx.id, 'onComplete')}
        />}
      </AnimatePresence>

      <AnimatePresence>
        {impactPulse && (
          <ImpactPulseOverlay key={impactPulse.id} pulse={impactPulse} layout={battleLayout} />
        )}
      </AnimatePresence>
      <AnimatePresence mode="popLayout">
        <BattleLayoutItem
          key={pkmnB.istanzaId}
          layoutKey="enemySprite"
          label="Sprite nemico"
          rect={battleLayout.enemySprite}
          editing={layoutEditing}
          onChange={updateBattleLayout}
        >
          {/* Durante la cattura l'Arkamon selvatico entra nella sfera: si rimpicciolisce verso il suo centro. */}
          <motion.div
            className="h-full w-full"
            data-capture-absorbed={captureHidesTarget(cine.captureDisplay) || undefined}
            initial={false}
            animate={captureHidesTarget(cine.captureDisplay) ? { scale: 0.05, opacity: 0 } : { scale: 1, opacity: 1 }}
            transition={{ duration: getAnimationDuration(reducedMotion ? 0 : 320) / 1000, ease: [0.7, 0, 0.84, 0] }}
          >
          <PokemonBattleSlot
            presentationPaused={presentationPaused}
            istanza={pkmnB}
            position="top-right"
            shaking={shaking === 'B'}
            shakePx={shakeStrengthPx}
            shakeDurationMs={shakeDurationMs}
            flashing={impactFlash === 'B'}
            lunging={shaking === 'A'}
            activeAnimation={activeAnimationB}
            replayKey={spriteActions.B?.replayKey ?? 0}
            holdReactionUntilImpact={heldHitReactions.B ?? false}
            onAnimationStart={(animation, replayKey) => startSpriteAction('B', animation, replayKey)}
            onAnimationCue={(animation, replayKey) => releaseSpriteAction('B', animation, replayKey)}
            onAnimationComplete={(animation, replayKey) => completeSpriteAction('B', animation, replayKey)}
          />
          </motion.div>
        </BattleLayoutItem>
      </AnimatePresence>

      <AnimatePresence mode="popLayout">
        <BattleLayoutItem
          key={pkmnA.istanzaId}
          layoutKey="playerSprite"
          label="Sprite giocatore"
          rect={battleLayout.playerSprite}
          editing={layoutEditing}
          onChange={updateBattleLayout}
        >
          <PokemonBattleSlot
            presentationPaused={presentationPaused}
            istanza={pkmnA}
            position="bottom-left"
            shaking={shaking === 'A'}
            shakePx={shakeStrengthPx}
            shakeDurationMs={shakeDurationMs}
            flashing={impactFlash === 'A'}
            lunging={shaking === 'B'}
            activeAnimation={activeAnimationA}
            replayKey={spriteActions.A?.replayKey ?? 0}
            holdReactionUntilImpact={heldHitReactions.A ?? false}
            onAnimationStart={(animation, replayKey) => startSpriteAction('A', animation, replayKey)}
            onAnimationCue={(animation, replayKey) => releaseSpriteAction('A', animation, replayKey)}
            onAnimationComplete={(animation, replayKey) => completeSpriteAction('A', animation, replayKey)}
          />
        </BattleLayoutItem>
      </AnimatePresence>

      <BattleCaptureLayer
        capture={cine.captureDisplay}
        from={{ x: battleFocusPoints.player.x * 100, y: battleFocusPoints.player.y * 100 }}
        to={{ x: battleFocusPoints.enemy.x * 100, y: battleFocusPoints.enemy.y * 100 }}
      />
      <BattleDamageNumber
        display={cine.damageNumber}
        position={cine.damageNumber ? { x: battleFocusPoints[cine.damageNumber.side === 'A' ? 'player' : 'enemy'].x * 100, y: battleFocusPoints[cine.damageNumber.side === 'A' ? 'player' : 'enemy'].y * 100 } : null}
      />
      </Stage>
      <ScreenFxLayer fx={battleFx} className="battle-fx-layer" />
      <BattleMoveBanner banner={cine.banner} />
      <SupremeCutIn display={cine.cutIn} />

      <BattleLayoutItem
        layoutKey="enemyHp"
        label="HP nemico"
        rect={battleLayout.enemyHp}
        editing={layoutEditing}
        onChange={updateBattleLayout}
      >
        <HpBar
          nome={pkmnB.nome}
          livello={pkmnB.livello}
          hp={pendingHealth?.side === 'B' && pendingHealth.instanceId === pkmnB.istanzaId ? pendingHealth.hp : pkmnB.hp}
          hpMax={hpMaxB}
          stato={pkmnB.stato}
          side="enemy"
          tipo={getPokemon(pkmnB.specieId)?.tipo}
          giaCatturato={isSelvatico && (marcaDuranteCattura ?? specieGiaCatturata)}
        />
      </BattleLayoutItem>

      <BattleLayoutItem
        layoutKey="playerHp"
        label="HP giocatore"
        rect={battleLayout.playerHp}
        editing={layoutEditing}
        onChange={updateBattleLayout}
      >
        <HpBar
          nome={pkmnA.nome}
          livello={pkmnA.livello}
          hp={pendingHealth?.side === 'A' && pendingHealth.instanceId === pkmnA.istanzaId ? pendingHealth.hp : pkmnA.hp}
          hpMax={hpMaxA}
          stato={pkmnA.stato}
          side="player"
          tipo={getPokemon(pkmnA.specieId)?.tipo}
        />
      </BattleLayoutItem>

      {/* A battaglia conclusa i messaggi passano nella scheda del risultato: due riquadri sovrapposti erano illeggibili. */}
      {!waitingForGuest && (layoutEditing || (!terminata && (infoBoxMessaggi.length > 0 || !!attesaAvversario || (!!moveHint && !azioneInCorso)))) && (
        <BattleLayoutItem
          layoutKey="infoBox"
          label="Box messaggi"
          rect={battleLayout.infoBox}
          editing={layoutEditing}
          onChange={updateBattleLayout}
        >
          <InfoBox
            messaggi={infoBoxMessaggi}
            showOpponentButton={!!attesaAvversario && !terminata}
            onOpponentTurn={confermaTurnoAvversario}
            maxWidth={`${messageLimit}%`}
            forcePanel={layoutEditing}
            hint={azioneInCorso ? null : moveHint}
          />
        </BattleLayoutItem>
      )}

      {!waitingForGuest && indicePriorita !== null && !layoutEditing && (
        <div className="battle-priority-window" role="group" aria-label="Mossa prioritaria">
          <p>{pkmnA.nome} è paralizzato ma può curarsi per primo.</p>
          <GameButton tone="primary" onClick={usaMossaPrioritaria} disabled={azioneInCorso}>
            {getMossa(specieA.mosse[indicePriorita]!)?.nome ?? 'Cura paralisi'} ora · priorità
          </GameButton>
        </div>
      )}

      {showPlayerCommands && (
        <BattleLayoutItem
          layoutKey="playerMoves"
          label="Mosse giocatore"
          rect={battleLayout.playerMoves}
          editing={layoutEditing}
          onChange={updateBattleLayout}
        >
          <div className="h-full w-full p-2">
            <div
              className="grid h-[100%] gap-1"
              style={{ gridTemplateColumns: `repeat(${Math.max(1, mosseA.length)}, minmax(0, 1fr))` }}
            >
              {mosseA.map(({ mossa, idx }) => (
                <MoveButton
                  key={idx}
                  mossa={mossa}
                  livello={pkmnA.livello}
                  defenderType={specieB.tipo}
                  defenderHpMax={calcolaHPMax(pkmnB)}
                  textKeyPrefix={`move-${idx}`}
                  disabled={!turnoA || azioneInCorso || !èMossaDisponibile(mossa, pkmnA.livello) || èMossaEsaurita(mossa, moveUses.current, pkmnA.istanzaId)}
                  usiRimasti={mossa.usiMassimi ? Math.max(0, mossa.usiMassimi - usiMossa(moveUses.current, pkmnA.istanzaId, mossa.id)) : undefined}
                  onClick={() => { setMoveHint(null); eseguiMossa(idx) }}
                  onHint={setMoveHint}
                />
              ))}
            </div>

            {isSelvatico && battaglia && !battaglia.catturaVietata && (
              <div className="mt-3 flex justify-end gap-2">
                {pendingCaptureSave && (
                  <ActionButton disabled={false} onClick={() => {
                    if (completaCatturaSalvata(pendingCaptureSave.itemId)) mostraMessaggi([`${pkmnB.nome} è stato catturato!`])
                  }}>
                    Riprova salvataggio cattura
                  </ActionButton>
                )}
                {!pendingCaptureSave && <>{CAPTURE_ITEM_IDS.filter((id) => (inventarioAttivo[id] ?? 0) > 0).map((id) => (
                  <ActionButton key={id} disabled={!turnoA || azioneInCorso} onClick={() => eseguiCattura(id)}>
                    {<GameArt id={captureBagArt(id, id === 'masterball' ? 'master' : 'dice')} className="battle-action-bag" />}
                    <span>{getShopItem(id)!.name} ×{inventarioAttivo[id]}</span>
                  </ActionButton>
                ))}
                {!CAPTURE_ITEM_IDS.some((id) => (inventarioAttivo[id] ?? 0) > 0) && (
                  <ActionButton disabled onClick={() => undefined}>Nessun Sacchettino</ActionButton>
                )}</>}
              </div>
            )}
          </div>
        </BattleLayoutItem>
      )}

      {showPlayerCommands && (
        <BattleLayoutItem
          layoutKey="playerSupreme"
          label="Suprema giocatore"
          rect={battleLayout.playerSupreme}
          editing={layoutEditing}
          onChange={updateBattleLayout}
        >
          <div className="h-full w-full p-0 sm:p-2">
            <SupremeButton
              disabled={!turnoA || azioneInCorso || coinOpen || !!statusRoll || !mosseA.some(({ mossa }) => !èMossaCura(mossa) && !èMossaSoloStato(mossa))
                || !!supremaBlockedReason(battleWithLimits())}
              blockedReason={supremaBlockedReason(battleWithLimits())}
              recoil={costoSuprema(hpMaxA)}
              onClick={() => setSupremaSide('A')}
            />
          </div>
        </BattleLayoutItem>
      )}

      {(isPvP || audienceChannelForBattle(battaglia) === 'boss') && showRivalCommands && (
        <BattleLayoutItem
          layoutKey="enemyMoves"
          label="Mosse rivale"
          rect={battleLayout.enemyMoves}
          editing={layoutEditing}
          onChange={updateBattleLayout}
        >
          <div className="h-full w-full p-2">
            <div
              className="grid h-full gap-2"
              style={{ gridTemplateColumns: `repeat(${Math.max(1, mosseB.length)}, minmax(0, 1fr))` }}
            >
              {mosseB.map(({ mossa, idx }) => (
                <MoveButton
                  key={`B-${idx}`}
                  mossa={mossa}
                  livello={pkmnB.livello}
                  defenderType={specieA.tipo}
                  defenderHpMax={calcolaHPMax(pkmnA)}
                  textKeyPrefix={`move-${idx}`}
                  disabled={azioneInCorso || !èMossaDisponibile(mossa, pkmnB.livello) || èMossaEsaurita(mossa, moveUses.current, pkmnB.istanzaId)}
                  usiRimasti={mossa.usiMassimi ? Math.max(0, mossa.usiMassimi - usiMossa(moveUses.current, pkmnB.istanzaId, mossa.id)) : undefined}
                  onClick={() => { setMoveHint(null); eseguiMossaPvP_B(idx) }}
                  onHint={setMoveHint}
                />
              ))}
            </div>
          </div>
        </BattleLayoutItem>
      )}

      {isPvP && showRivalCommands && (
        <BattleLayoutItem
          layoutKey="enemySupreme"
          label="Suprema rivale"
          rect={battleLayout.enemySupreme}
          editing={layoutEditing}
          onChange={updateBattleLayout}
        >
          <div className="h-full w-full p-0 sm:p-2">
            <SupremeButton
              disabled={azioneInCorso || coinOpen || !!statusRoll || !mosseB.some(({ mossa }) => !èMossaCura(mossa) && !èMossaSoloStato(mossa))}
              recoil={costoSuprema(hpMaxB)}
              onClick={() => setSupremaSide('B')}
            />
          </div>
        </BattleLayoutItem>
      )}

      {isPvP && attesaPassaggio && !terminata && (
        <BattleLayoutItem
          layoutKey="passTurnButton"
          label="Passa controllo"
          rect={battleLayout.passTurnButton}
          editing={layoutEditing}
          onChange={updateBattleLayout}
        >
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={confermaPassaggio}
            className="arka-button h-full w-full text-base px-6 py-3 shadow-lg"
          >
            <span className="arka-layout-content">
              {duelOpponentName
                ? `▶ Passa il controllo a ${attesaPassaggio.direzione === 'A→B' ? duelOpponentName : giocatore.nome}`
                : <>▶ Passa il controllo al{' '}{attesaPassaggio.direzione === 'A→B' ? 'Rivale' : 'Giocatore'}</>}
            </span>
          </motion.button>
        </BattleLayoutItem>
      )}


      {terminata && <BattleResultCard chronicle={chronicle} outcome={isSelvatico && esito === 'vittoria' && pkmnB.hp > 0 ? 'cattura' : esito}
        messages={infoBoxMessaggi}
        coinDelta={terminata && isNPC && !battaglia?.leagueBattle && esito ? calcolaVariazioneMonete(esito, tipoAvversarioMonete(battaglia?.allenatoreId), battaglia?.allenatoreId !== undefined ? getAllenatore(battaglia.allenatoreId) ?? undefined : undefined) : 0}
        gymVictory={esito === 'vittoria' && battaglia?.allenatoreId !== undefined && getAllenatore(battaglia.allenatoreId)?.tipo === 'Capopalestra'} />}

      {terminata && (
        <BattleLayoutItem
          layoutKey="continueButton"
          label="Prosegui"
          rect={battleLayout.continueButton}
          editing={layoutEditing}
          onChange={updateBattleLayout}
        >
          <ArkaButton tone="primary" size="lg" className="h-full w-full" onClick={tornaIndietro}>
            <span className="arka-layout-content">Prosegui</span>
          </ArkaButton>
        </BattleLayoutItem>
      )}

      <BattleLayoutItem
        layoutKey="turnStatus"
        label="Stato turno"
        rect={battleLayout.turnStatus}
        editing={layoutEditing}
        onChange={updateBattleLayout}
      >
        <div role="status" data-battle-turn-status data-battle-framed={!diceRoll && hasBattleFrame('turn') || undefined} className={`${diceRoll ? 'relative isolate' : 'arka-panel'} flex h-full w-full items-center justify-center px-4 py-1`}>
        {!diceRoll && <BattleFrame kind="turn" />}
        {diceRoll && <span className="game-button-frame" data-kit="button-primary" aria-hidden="true" style={{
          borderImageSource: `url("${assetUrl('/ui/player-kit/button-primary.svg')}")`, borderImageSlice: '44 fill',
        }} />}
        <span className="arka-layout-content battle-turn-label text-center">
          {controlStatus}
        </span>
        </div>
      </BattleLayoutItem>

      {scambioB && !scambioRichiesto && (
        <ScambioModal
          squadra={scambioB.squadra}
          attivoId={scambioB.koId}
          motivo={scambioB.motivo}
          onSelect={(scelto) => {
            if (scelto.hp <= 0 || scelto.istanzaId === scambioB.koId) return
            const richiesta = scambioB
            setScambioB(null)
            richiesta.continua(scelto)
          }}
        />
      )}

      {scambioRichiesto && (
        <ScambioModal
          squadra={squadraA}
          attivoId={pkmnA.istanzaId}
          motivo={scambioRichiesto.motivo}
          onSelect={scegliPokemonCambio}
        />
      )}
    </div></BattleLayoutProvider>
  )
}
