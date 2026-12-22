import { AmbientParticles } from '@/motion/ambient/AmbientParticles'
import { DepthBackground } from '@/motion/depth/DepthBackground'
import { SpatialNavigation } from '@/components/rpg/SpatialNavigation'
import { StudioCommand, StudioSurface } from '@/components/ui/StudioArtwork'
import { getPortraitFraming } from '@/player-ui/portraitFraming'
import { useGameMotionPreferences } from '@/settings/gamePreferences'
import './liveLaboratory.css'
import { useGameStore, STARTER_IDS } from '@store/gameStore'
import { getPokemon } from '@data/index'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { LABORATORY_BG } from '@data/backgrounds'
import { assetUrl } from '@/utils/assetUrl'
import { getOwnedPokemon, hasOwnedPokemon } from '@/engine/pokemonOwnership'
import { professorAfterChoice, professorIntro, professorLine, type ProfessorMoment } from './laboratoryLines'
import { BattleOpeningOverlay } from '@/components/battle/BattleOpeningOverlay'
import { LabDialogue } from './LabDialogue'
import { playSfx } from '@/utils/soundManager'

const capsuleColors = ['blu', 'nera', 'viola'] as const

function LaboratorySprite({ speciesId, released = false }: { speciesId: number; released?: boolean }) {
  const source = `/sprites/front_sprites/${speciesId}.png`
  const framing = getPortraitFraming(source)
  return <svg className="live-laboratory-sprite" data-released={released || undefined} viewBox={framing.viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
    <image href={assetUrl(source)} width={framing.width} height={framing.height} />
  </svg>
}

/** The source canvas is wider than the artwork. Keep every painted coordinate. */
function LaboratoryArtwork({ source, crop, className = '' }: { source: string; crop: string; className?: string }) {
  return <svg className={`live-laboratory-crop ${className}`} viewBox={crop} preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" data-studio-source={source}>
    <image href={assetUrl(source)} width={880} height={360} />
  </svg>
}

/**
 * Scena del Laboratorio: scelta dello starter.
 *
 * Replica la prima slide del gioco VBA. I due giocatori scelgono
 * a turno il proprio starter tra ID 1, 5, 9 (le prime forme delle
 * tre famiglie evolutive). Il terzo non scelto andrà al Rivale.
 */
export function LaboratorioScene() {
  const sceneRef = useRef<HTMLDivElement>(null)
  const { reducedMotion } = useGameMotionPreferences()
  const vaiAScena = useGameStore((s) => s.vaiAScena)
  const solo = useGameStore(s => !!s.soloSprite)
  const scegliStarter = useGameStore((s) => s.scegliStarter)
  const impostaNomeGiocatore = useGameStore((s) => s.impostaNomeGiocatore)
  const giocatore1 = useGameStore((s) => s.giocatore1)
  const giocatore2 = useGameStore((s) => s.giocatore2)
  const g1HaStarter = useGameStore((s) => hasOwnedPokemon(s.giocatore1))
  const g2HaStarter = useGameStore((s) => hasOwnedPokemon(s.giocatore2))
  const [nomiConfermati, setNomiConfermati] = useState(g1HaStarter || g2HaStarter)
  const [nomeGiocatore1, setNomeGiocatore1] = useState(giocatore1.nome)
  const [nomeGiocatore2, setNomeGiocatore2] = useState(giocatore2.nome)
  const [confermaRichiesta, setConfermaRichiesta] = useState(false)
  // Audit fase 6: battuta del Professore che segue la capsula indicata e la scelta appena fatta.
  const [momento, setMomento] = useState<ProfessorMoment>({ kind: 'intro' })
  const [appenaScelto, setAppenaScelto] = useState<number | null>(null)
  // 5 dicembre 2026: dialogo del Prof. Arkamon prima della scelta (ripasso delle regole) e dopo (Poggio e la sfida).
  const [introStep, setIntroStep] = useState<number | null>(g1HaStarter || g2HaStarter ? null : 0)
  const [afterStep, setAfterStep] = useState(0)
  // 8 dicembre 2026 (richiesta dell'utente): testa o croce decide chi sceglie per primo. Testa = giocatore 1.
  const [moneta, setMoneta] = useState<{ value: 0 | 1; primo: 1 | 2 } | null>(null)
  const [monetaInAria, setMonetaInAria] = useState(false)

  useEffect(() => {
    if (sceneRef.current) sceneRef.current.scrollTop = 0
  }, [nomiConfermati])

  useEffect(() => {
    if (confermaRichiesta && giocatore1.nome === (nomeGiocatore1.trim() || 'Giocatore 1')
      && giocatore2.nome === (nomeGiocatore2.trim() || 'Giocatore 2')) setNomiConfermati(true)
  }, [confermaRichiesta, giocatore1.nome, giocatore2.nome, nomeGiocatore1, nomeGiocatore2])

  const tuttiHannoStarter = g1HaStarter && g2HaStarter
  const nessunoHaScelto = !g1HaStarter && !g2HaStarter
  const giocatoreAttivo: 1 | 2 = g1HaStarter ? 2 : g2HaStarter ? 1 : moneta?.primo ?? 1
  const attesaMoneta = nessunoHaScelto && (!moneta || monetaInAria)
  const lanciaMoneta = () => {
    if (moneta) return
    const value: 0 | 1 = Math.random() < 0.5 ? 0 : 1
    setMoneta({ value, primo: value === 0 ? 1 : 2 })
    setMonetaInAria(true)
  }
  const starterScelti = [...getOwnedPokemon(giocatore1), ...getOwnedPokemon(giocatore2)].map((pokemon) => pokemon.specieId)
  const nomeGiocatoreAttivo = giocatoreAttivo === 1 ? giocatore1.nome : giocatore2.nome
  const battuta = professorLine(tuttiHannoStarter ? { kind: 'done' } : momento)

  useEffect(() => {
    if (appenaScelto === null) return
    const timer = window.setTimeout(() => setAppenaScelto(null), reducedMotion ? 0 : 900)
    return () => window.clearTimeout(timer)
  }, [appenaScelto, reducedMotion])

  const scegli = (id: number, nome: string) => {
    const player = nomeGiocatoreAttivo
    if (attesaMoneta || !scegliStarter(id, moneta?.primo ?? 1)) return
    playSfx('jingle.starter')
    setAppenaScelto(id)
    setMomento({ kind: 'chosen', player, name: nome })
  }

  const cpuChoosing = solo && giocatoreAttivo === 2 && !g2HaStarter && !attesaMoneta && nomiConfermati && introStep === null
  useEffect(() => {
    if (!cpuChoosing || appenaScelto !== null) return
    const available = STARTER_IDS.filter(id => !starterScelti.includes(id))
    const id = available[Math.floor(Math.random() * available.length)]
    const timeout = window.setTimeout(() => scegli(id, getPokemon(id)!.nome), reducedMotion ? 0 : 550)
    return () => window.clearTimeout(timeout)
  }, [cpuChoosing, appenaScelto, reducedMotion]) // eslint-disable-line react-hooks/exhaustive-deps

  const nomi = [giocatore1.nome || 'Giocatore 1', giocatore2.nome || 'Giocatore 2'] as const
  const intro = professorIntro(...nomi)
  const dopoScelta = professorAfterChoice(...nomi)
  const iniziaSfida = () => {
    if (useGameStore.getState().scenaCorrente.scena !== 'laboratorio') return
    // 5 dicembre 2026: nelle partite nate a Pordenone segue la prima sfida fra i giocatori.
    if (!useGameStore.getState().avviaSfidaIniziale().ok) vaiAScena('mappa-principale')
  }

  const confermaNomi = () => {
    setConfermaRichiesta(true)
    useGameStore.getState().eseguiTransazione(() => {
      impostaNomeGiocatore(1, nomeGiocatore1)
      impostaNomeGiocatore(2, nomeGiocatore2)
    })
  }

  return (
    <div
      ref={sceneRef}
      className="live-laboratory-scene"
      style={{ backgroundImage: `url(${LABORATORY_BG})`, isolation: 'isolate' }}
    >
      <DepthBackground src={LABORATORY_BG} className="absolute inset-0" style={{ zIndex: -1 }} />
      <AmbientParticles variant="sparkles" count={22} seed={5} />
      <div className="live-laboratory-content">
      <header className="live-laboratory-heading">
        <span>LABORATORIO · IL PRIMO COMPAGNO</span>
        <h2>Laboratorio del Professore</h2>
      </header>
      {!nomiConfermati ? (
        <form
          className="live-laboratory-form"
          onSubmit={(event) => {
            event.preventDefault()
            confermaNomi()
          }}
        >
          <p>Inserisci i nomi dei giocatori</p>
          <label>
            Giocatore 1
            <StudioSurface source="/ui/studio/Scuro/box-2.svg" width={1060} height={330} className="live-laboratory-name-field">
            <input
              value={nomeGiocatore1}
              onChange={(event) => setNomeGiocatore1(event.target.value)}
              maxLength={24}
              autoFocus={typeof document === 'undefined' || !document.documentElement.hasAttribute('data-phone')}
            />
            </StudioSurface>
          </label>
          <label>
            Giocatore 2
            <StudioSurface source="/ui/studio/Scuro/box-2.svg" width={1060} height={330} className="live-laboratory-name-field">
            <input
              value={nomeGiocatore2} readOnly={solo}
              onChange={(event) => setNomeGiocatore2(event.target.value)}
              maxLength={24}
            />
            </StudioSurface>
          </label>
          <StudioCommand type="submit" selected className="live-laboratory-confirm">
            Continua
          </StudioCommand>
        </form>
      ) : (
        <>
      <p className="live-laboratory-prompt" aria-live="polite" data-lab-first={moneta && !monetaInAria ? moneta.primo : undefined}>
        {tuttiHannoStarter
          ? 'Tutti hanno scelto! Si parte!'
          : attesaMoneta ? 'Testa o croce: chi sceglie per primo?'
          : cpuChoosing ? 'La CPU sta scegliendo…'
          : `${nomeGiocatoreAttivo}, scegli il tuo Starter.`}
      </p>
      {nessunoHaScelto && !moneta && introStep === null && (
        <StudioCommand type="button" selected className="live-laboratory-confirm" data-lab-coin onClick={lanciaMoneta}>Lancia la moneta</StudioCommand>
      )}

      <SpatialNavigation columns={3} selectOnFocus={false} className="live-laboratory-capsules">
        {STARTER_IDS.map((id, index) => {
          const specie = getPokemon(id)
          if (!specie) return null
          const disponibile = !cpuChoosing && !tuttiHannoStarter && !attesaMoneta && !starterScelti.includes(id)
          const preso = starterScelti.includes(id)
          const indica = () => { if (!tuttiHannoStarter && appenaScelto === null) setMomento({ kind: 'hover', name: specie.nome, type: specie.tipo, taken: preso }) }

          return (
            <motion.button
              data-rpg-item key={id}
              type="button"
              whileHover={disponibile && !reducedMotion ? { scale: 1.035, y: -8 } : {}}
              whileTap={disponibile && !reducedMotion ? { scale: 0.98 } : {}}
              disabled={!disponibile}
              aria-label={`${specie.nome} · ${specie.tipo}${preso ? ' · già scelto' : ''}`}
              onClick={() => scegli(id, specie.nome)}
              onPointerEnter={indica}
              onFocus={indica}
              className="live-laboratory-capsule"
              data-just-chosen={appenaScelto === id || undefined}
            >
              <LaboratorySprite speciesId={specie.id} released={appenaScelto === id && !reducedMotion} />
              {appenaScelto === id && !reducedMotion && <span className="live-laboratory-capsule-flash" aria-hidden="true" />}
              <LaboratoryArtwork source={`/ui/studio/Comuni/capsula-lab-${capsuleColors[index]}.svg`} crop="0 0 260 360" />
              <span className="live-laboratory-capsule-name">{specie.nome}</span>
              <span className="live-laboratory-capsule-type">{starterScelti.includes(id) ? 'SCELTO' : specie.tipo}</span>
            </motion.button>
          )
        })}
      </SpatialNavigation>
      {/* Audit fase 6: il riquadro del Professore ha testo vivo, che cambia con la capsula indicata e la scelta. */}
      <StudioSurface source="/ui/studio/Scuro/dialogo-scuro.svg" width={820} height={430} className="live-laboratory-professor">
        <div><strong>PROFESSORE</strong>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={battuta} aria-live="polite" initial={reducedMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }} transition={{ duration: reducedMotion ? 0 : 0.18 }}>
              {battuta}
            </motion.p>
          </AnimatePresence>
        </div>
      </StudioSurface>
        </>
      )}
      </div>
      {nomiConfermati && !tuttiHannoStarter && introStep !== null && (
        <LabDialogue lines={intro} index={introStep} doneLabel="Scegliamo!"
          onNext={() => setIntroStep((step) => step === null || step >= intro.length - 1 ? null : step + 1)}
          onSkip={() => setIntroStep(null)} />
      )}
      {moneta && monetaInAria && (
        <div className="fixed inset-0 z-[900]">
          <BattleOpeningOverlay kind="coin" value={moneta.value} title="Chi sceglie per primo?"
            coinLegend={{ heads: nomi[0], tails: nomi[1] }}
            result={`${moneta.value === 0 ? 'Testa' : 'Croce'}! Sceglie per primo ${nomi[moneta.primo - 1]}.`}
            onContinue={() => setMonetaInAria(false)} />
        </div>
      )}
      {tuttiHannoStarter && (
        <LabDialogue lines={dopoScelta} index={afterStep} doneLabel="Inizia la sfida"
          onNext={() => (afterStep >= dopoScelta.length - 1 ? iniziaSfida() : setAfterStep((step) => step + 1))} />
      )}
    </div>
  )
}
