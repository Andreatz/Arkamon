import { usePlayerSprite } from '@/solo/usePlayerSprite'
import { puoInteragire } from '@/engine/turnoOverworld'
import { MAIN_MAP_COORDS, type MainMapNodeKind } from '@/data/mainMapCoords'
import { prefetchScene } from '@/components/transitions/scenePrefetch'
import { AnimatedNumber } from '@/motion/ui/AnimatedNumber'
import { WorldMapCamera, type WorldCameraFocus } from '@/components/map/WorldMapCamera'
import { resolveWorldMapHudLayout } from '@/components/map/worldMapHudLayout'
import { RpgWindow } from '@/components/rpg'
import './worldMapRpg.css'
import { GameButton } from '@/components/ui/GameButton'
import { GameDialog } from '@/components/ui/GameDialog'
import { teleportDestinations } from '@/engine/teleport'
import { useGameStore } from '@store/gameStore'
import { TurnSummary } from '@/journal/TurnSummary'
import { useAdminStore } from '@store/adminStore'
import { MAPPE } from '@data/index'
import { getLocalMap } from '@/data/localMaps'
import { canAccessSecretLocation, canEnterHiddenLocation, getHiddenLocation, hasUnlockedSecretLocation, hiddenLocationFrom, isHiddenLocation, isSecretLocationPosition } from '@/data/secretLocation'
import { mainRoadBlock } from '@/engine/roadBlocks'
import { roadBlockContextFor } from '@/interactions/roadBlockRuntime'
import { useInteractionStore } from '@/interactions/interactionStore'
import { entryNodeFor } from '@/interactions/localExit'
import { MAIN_MAP_BLOCK_ID } from '@/interactions/types'
import { isOpeningDuelDone } from '@/interactions/openingDuel'
import {
  MAIN_MAP_START_NODE,
  MAIN_MAP_ROAD_CONNECTIONS,
  isMainMapSeaRoute,
  getAdjacentMainMapNodes,
} from '@data/mainMapRoads'
import { motion } from 'framer-motion'
import { assetUrl } from '@/utils/assetUrl'
import { placeLabel } from '@/utils/placeLabel'
import {
  hasOnlyOrthogonalSegments,
  orthogonalizeRoadPoints,
} from '@/utils/mainMapRoadGeometry'
import { AdminLayoutItem } from '@/admin/AdminLayoutItem'
import { trackAdminPointerDrag } from '@/admin/adminPointerDrag'
import { GameArt, hasGameArt } from '@/ui-system/GameArt'
import './worldMapAurora.css'
import { MainMapAvatar } from '@/components/map/MainMapAvatar'
import { getMainMapJourney } from '@/components/map/mapJourney'
import { nextJournalObjective } from '@/journal/journalModel'
import { RaceBar } from '@/components/overworld/RaceBar'
import { MinimizeButton, PanelIcon } from '@/components/map/PanelCollapse'
import { usePanelCollapse } from '@/settings/localMapView'
import { undoableMove } from '@/store/game/moveUndo'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { isRouteLocation } from '@/data/routeLocation'
import type {
  AdminLayoutRect,
  AdminMainMapUiLayoutKey,
  AdminMapRoadPoint,
} from '@/theme/adminThemeTypes'

/**
 * Mappa principale: 28 luoghi disposti sopra un'Italia stilizzata.
 * I percorsi (Percorso_N) portano alla scena Percorso, le città/isole
 * portano alla scena Citta (placeholder finché non implementata).
 *
 * Coordinate: x/y in percentuale (0-100). Sono qui inline per facilità
 * di tuning visivo: una volta consolidate, possono essere promosse in
 * mappe.json.
 */
type Tipo = MainMapNodeKind
const COORDS = MAIN_MAP_COORDS

const ROAD_SNAP_DISTANCE = 1.35

function clampNodePosition(value: number): number {
  return Math.min(100, Math.max(0, value))
}

function getRoadKey(fromName: string, toName: string): string {
  return `${fromName}__${toName}`
}

function defaultRoadPoints(
  from: AdminMapRoadPoint,
  to: AdminMapRoadPoint
): AdminMapRoadPoint[] {
  return [
    { x: from.x, y: from.y },
    { x: to.x, y: to.y },
  ]
}

function anchoredRoadPoints(
  from: AdminMapRoadPoint,
  to: AdminMapRoadPoint,
  savedPoints: AdminMapRoadPoint[] | undefined
): AdminMapRoadPoint[] {
  if (!savedPoints || savedPoints.length < 2) {
    return defaultRoadPoints(from, to)
  }

  return [
    { x: from.x, y: from.y },
    ...savedPoints.slice(1, -1).map((point) => ({ ...point })),
    { x: to.x, y: to.y },
  ]
}

function roadPath(points: AdminMapRoadPoint[]): string {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ')
}

function editableRoadControlPoints(points: AdminMapRoadPoint[]): AdminMapRoadPoint[] {
  if (points.length <= 3 || !hasOnlyOrthogonalSegments(points)) {
    return points.map((point) => ({ ...point }))
  }

  const controls = points.filter((_, index) => (
    index === 0 || index === points.length - 1 || index % 2 === 0
  ))

  return controls.map((point) => ({ ...point }))
}

function getMapPoint(
  bounds: DOMRect,
  clientX: number,
  clientY: number
): AdminMapRoadPoint {
  return {
    x: clampNodePosition(((clientX - bounds.left) / bounds.width) * 100),
    y: clampNodePosition(((clientY - bounds.top) / bounds.height) * 100),
  }
}

function distanceToSegment(
  point: AdminMapRoadPoint,
  start: AdminMapRoadPoint,
  end: AdminMapRoadPoint
): number {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y)
  }

  const t = Math.max(
    0,
    Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared)
  )
  const projectionX = start.x + t * dx
  const projectionY = start.y + t * dy
  return Math.hypot(point.x - projectionX, point.y - projectionY)
}

function closestPointOnSegment(
  point: AdminMapRoadPoint,
  start: AdminMapRoadPoint,
  end: AdminMapRoadPoint
): { point: AdminMapRoadPoint; distance: number } {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) {
    return {
      point: { x: start.x, y: start.y },
      distance: Math.hypot(point.x - start.x, point.y - start.y),
    }
  }

  const t = Math.max(
    0,
    Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared)
  )
  const projection = {
    x: start.x + t * dx,
    y: start.y + t * dy,
  }

  return {
    point: projection,
    distance: Math.hypot(point.x - projection.x, point.y - projection.y),
  }
}

function nearestSegmentIndex(points: AdminMapRoadPoint[], point: AdminMapRoadPoint): number {
  let nearestIndex = 0
  let nearestDistance = Number.POSITIVE_INFINITY

  for (let index = 0; index < points.length - 1; index += 1) {
    const distance = distanceToSegment(point, points[index], points[index + 1])
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearestIndex = index
    }
  }

  return nearestIndex
}

function getMainMapNodeName(position: { mappaId: string; luogo?: string }): string {
  return position.mappaId === 'mappa-principale'
    ? position.luogo ?? MAIN_MAP_START_NODE
    : MAIN_MAP_START_NODE
}

/** Nomi scritti a destra del pallino: sotto Pordenone sta l'avatar di chi è a Venezia (29 novembre 2026). */
const LABELS_ON_THE_RIGHT = new Set(['Pordenone'])

function isRouteNode(tipo: Tipo): boolean {
  return tipo === 'percorso'
}

/** Una mappa dipinta decide da sé la scena (Pordenone è un nodo «percorso» ma una città); gli altri luoghi seguono il nodo. */
function locationScene(name: string): 'percorso' | 'citta' {
  return getLocalMap(name) ? (isRouteLocation(name) ? 'percorso' : 'citta') : isRouteNode(COORDS[name].tipo) ? 'percorso' : 'citta'
}

function getMapNodeIcon(nome: string, tipo: Tipo): string {
  if (nome === MAIN_MAP_START_NODE) return '/ui/start_location.png'
  if (tipo === 'villaggio') return '/ui/countries.png'
  return tipo === 'percorso' ? '/ui/route.png' : '/ui/cities.png'
}

function getMapNodeIconSize(nome: string, tipo: Tipo): number {
  if (nome === MAIN_MAP_START_NODE) return 22.4
  return tipo === 'percorso' ? 16 : 22.4
}

export function MappaPrincipaleScene() {
  const [hoverDestination, setPreviewDestination] = useState<string | null>(null)
  const [selectedDestination, setSelectedDestination] = useState<string | null>(null)
  const previewDestination = selectedDestination ?? hoverDestination
  // Audit fase 6: appena una destinazione è indicata, si precaricano modulo e mappa locale dove si arriverà.
  useEffect(() => {
    if (!previewDestination || !getLocalMap(previewDestination) || !COORDS[previewDestination]) return
    void prefetchScene({ scena: locationScene(previewDestination), payload: { luogo: previewDestination } })
  }, [previewDestination])
  const vaiAScena = useGameStore((s) => s.vaiAScena)
  const turnoOverworld = useGameStore((s) => s.turnoOverworld)
  const posizione1 = useGameStore((s) => s.posizione1)
  const posizione2 = useGameStore((s) => s.posizione2)
  const passaTurnoOverworld = useGameStore((s) => s.passaTurnoOverworld)
  const muoviAvatarMappaPrincipale = useGameStore((s) => s.muoviAvatarMappaPrincipale)
  const attraversaPassaggioSegreto = useGameStore((s) => s.attraversaPassaggioSegreto)
  const teletrasporta = useGameStore((s) => s.teletrasporta)
  // Teletrasporto (1° dicembre 2026): Abbonamento a Vita sugli Spostamenti, verso i luoghi già visitati.
  const [teleportOpen, setTeleportOpen] = useState(false)
  // 7 dicembre 2026 (richiesta dell'utente): con l'Abbonamento si clicca la città o il percorso già visitato e si conferma.
  const [teleportConfirm, setTeleportConfirm] = useState<string | null>(null)
  const teleportTargets = useGameStore((s) => {
    const id = s.turnoOverworld.giocatoreAttivo
    return teleportDestinations(s[id === 1 ? 'giocatore1' : 'giocatore2'], s[id === 1 ? 'posizione1' : 'posizione2'], s[id === 1 ? 'posizioniLocali1' : 'posizioniLocali2']).join('|')
  })
  const interagisciLuogoMappaPrincipale = useGameStore(
    (s) => s.interagisciLuogoMappaPrincipale
  )
  const giocatore = useGameStore((s) =>
    turnoOverworld.giocatoreAttivo === 1 ? s.giocatore1 : s.giocatore2
  )
  const layoutEditing = useAdminStore((s) => s.layoutEditing)
  const nodePositions = useAdminStore((s) => s.theme.layouts.mainMapNodes)
  const roadLayouts = useAdminStore((s) => s.theme.layouts.mainMapRoads)
  const legacyMainMapUiLayout = useAdminStore((s) => s.theme.layouts.mainMapUi)
  const { layout: mainMapUiLayout, combined: combinedHud } = resolveWorldMapHudLayout(legacyMainMapUiLayout)
  const roadOpacity = useAdminStore((s) => s.theme.ui.mainMapRoadOpacity)
  const beginLayoutChange = useAdminStore((s) => s.beginLayoutChange)
  const updateMainMapNodePosition = useAdminStore((s) => s.updateMainMapNodePosition)
  const updateMainMapRoad = useAdminStore((s) => s.updateMainMapRoad)
  const updateSceneLayout = useAdminStore((s) => s.updateSceneLayout)

  const sprite = usePlayerSprite(turnoOverworld.giocatoreAttivo)
  const giocatoreAttivo = turnoOverworld.giocatoreAttivo
  // Pordenone si riapre dopo la prima sfida (5 dicembre 2026).
  const pordenoneOpen = useGameStore((s) => isOpeningDuelDone(s.interactionProgress))
  const activeNodeName = getMainMapNodeName(giocatoreAttivo === 1 ? posizione1 : posizione2)
  // Anche il luogo in cui ci si trova è una meta probabile («Apri mappa di …»).
  useEffect(() => {
    if (!getLocalMap(activeNodeName) || !COORDS[activeNodeName]) return
    void prefetchScene({ scena: locationScene(activeNodeName), payload: { luogo: activeNodeName } })
  }, [activeNodeName])
  const activePosition = giocatoreAttivo === 1 ? posizione1 : posizione2
  const player1NodeName = getMainMapNodeName(posizione1)
  const player2NodeName = getMainMapNodeName(posizione2)
  // Strade bloccate (24 novembre 2026): le linee rosse restano disegnate ma non si percorrono.
  const roadBlocks = useInteractionStore((s) => s.roadBlocks)
  const blockProgress = useGameStore((s) => s.interactionProgress)
  const blockLeague = useGameStore((s) => s.league)
  const blockPlayer1 = useGameStore((s) => s.giocatore1)
  const blockPlayer2 = useGameStore((s) => s.giocatore2)
  const blockContext = roadBlockContextFor({ giocatore1: blockPlayer1, giocatore2: blockPlayer2, interactionProgress: blockProgress, league: blockLeague }, giocatoreAttivo)
  const closedRoad = (from: string, to: string) => mainRoadBlock(roadBlocks, blockContext, from, to, MAIN_MAP_BLOCK_ID)
  const reachableNodeNames = getAdjacentMainMapNodes(activeNodeName).filter((name) => !closedRoad(activeNodeName, name))
  // Strada verso l'obiettivo del diario (29 novembre 2026): tratteggio sulla mappa, non solo testo.
  const objectiveInteractions = useInteractionStore((s) => s.interactions)
  const objectiveBattle = useGameStore((s) => s.battaglia)
  const objective = nextJournalObjective({ ...useGameStore.getState(), giocatore1: blockPlayer1, giocatore2: blockPlayer2, posizione1, posizione2,
    battaglia: objectiveBattle, interactionProgress: blockProgress, league: blockLeague }, giocatoreAttivo, objectiveInteractions, roadBlocks)
  const objectiveRoute = objective.route && objective.route.length > 1 && objective.route[0] === activeNodeName ? objective.route : null
  const movimentoDisponibile = turnoOverworld.azioniRimaste > 0
  // 5 dicembre 2026: barra in alto, testa a testa, legenda e obiettivo si riducono a icona.
  const [hudCollapsed, setHudCollapsed] = usePanelCollapse('world-hud')
  const [raceCollapsed, setRaceCollapsed] = usePanelCollapse('world-race')
  const [legendCollapsed, setLegendCollapsed] = usePanelCollapse('world-legend')
  const [objectiveCollapsed, setObjectiveCollapsed] = usePanelCollapse('world-objective')
  const showHud = !hudCollapsed || layoutEditing
  // Annulla l'ultimo movimento, nello stesso turno.
  const canUndo = useGameStore((s) => { const entry = undoableMove(s); return !!entry && entry.playerId === s.turnoOverworld.giocatoreAttivo })
  const annullaUltimoMovimento = useGameStore((s) => s.annullaUltimoMovimento)
  const interazioneDisponibile = puoInteragire(turnoOverworld, turnoOverworld.giocatoreAttivo)
  const aperturaDisponibile = !!getLocalMap(activeNodeName) || interazioneDisponibile
  const updateMainMapUiLayout = (
    key: AdminMainMapUiLayoutKey,
    rect: AdminLayoutRect
  ) => updateSceneLayout({ scene: 'mainMapUi', key, rect })

  useEffect(() => { setSelectedDestination(null); setPreviewDestination(null); setTeleportConfirm(null) }, [activeNodeName, giocatoreAttivo])

  // Regia della mappa: la camera accompagna ogni spostamento e ogni cambio di turno;
  // la fascia "Turno di …" attraversa lo schermo quando il turno passa.
  const [cameraFocus, setCameraFocus] = useState<WorldCameraFocus | null>(null)
  const [turnBanner, setTurnBanner] = useState<{ seq: number; name: string } | null>(null)
  const lastShot = useRef({ node: activeNodeName, player: giocatoreAttivo, seq: 0 })
  useEffect(() => {
    const previous = lastShot.current
    if (previous.node === activeNodeName && previous.player === giocatoreAttivo) return
    const seq = previous.seq + 1
    lastShot.current = { node: activeNodeName, player: giocatoreAttivo, seq }
    const position = useAdminStore.getState().theme.layouts.mainMapNodes[activeNodeName] ?? COORDS[activeNodeName]
    if (position) setCameraFocus({ seq, x: position.x, y: position.y, kind: previous.player !== giocatoreAttivo ? 'turn' : 'move' })
    if (previous.player !== giocatoreAttivo) setTurnBanner({ seq, name: giocatore.nome || `Giocatore ${giocatoreAttivo}` })
  }, [activeNodeName, giocatoreAttivo, giocatore.nome])
  const interactWithCurrentNode = () => {
    if (layoutEditing) return
    // Pordenone ha una mappa per l'apertura (28 novembre 2026) e, dopo la prima sfida (5 dicembre 2026), come
    // ogni luogo; prima della sfida e nei salvataggi che non l'hanno giocata dalla mappa principale si prosegue il viaggio.
    if (activeNodeName === MAIN_MAP_START_NODE && !pordenoneOpen) {
      setSelectedDestination(reachableNodeNames[0] ?? null)
      return
    }
    if (getLocalMap(activeNodeName)) {
      useGameStore.getState().eseguiTransazione(() => {
        const state = useGameStore.getState()
        if (state.apriMappaLocale(giocatoreAttivo, activeNodeName, entryNodeFor(state, giocatoreAttivo, activeNodeName, useInteractionStore.getState().roadBlocks))) {
          vaiAScena(locationScene(activeNodeName), { luogo: activeNodeName })
        }
      })
      return
    }
    useGameStore.getState().eseguiTransazione(() => {
      const result = interagisciLuogoMappaPrincipale(giocatoreAttivo)
      if (result.tipo === 'no-op') return
      const coord = COORDS[result.luogo]
      if (!coord) return
      vaiAScena(isRouteNode(coord.tipo) ? 'percorso' : 'citta', { luogo: result.luogo })
    })
  }

  const apriDeposito = () => {
    useGameStore.getState().eseguiTransazione(() => {
      useGameStore.getState().aggiornaStato({ giocatoreAttivo })
      vaiAScena('deposito')
    })
  }

  const click = (nome: string, tipo: Tipo) => {
    if (layoutEditing) return
    if (nome === activeNodeName) {
      interactWithCurrentNode()
      return
    }

    if (movimentoDisponibile && reachableNodeNames.includes(nome)) {
      setSelectedDestination(nome)
      setTeleportConfirm(null)
    } else if (movimentoDisponibile && teleportTargets.split('|').includes(nome)) {
      setSelectedDestination(null)
      setTeleportConfirm(nome)
    }

    void tipo
  }

  const startNodeDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    nome: string
  ) => {
    if (!layoutEditing) return

    const root = event.currentTarget.closest('[data-main-map-root]') as HTMLElement | null
    if (!root) return

    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    beginLayoutChange()

    const bounds = root.getBoundingClientRect()
    const currentPosition = nodePositions[nome] ?? COORDS[nome]
    const pointerOffset = {
      x: bounds.left + (currentPosition.x / 100) * bounds.width - event.clientX,
      y: bounds.top + (currentPosition.y / 100) * bounds.height - event.clientY,
    }

    const moveTo = (clientX: number, clientY: number) => {
      updateMainMapNodePosition(
        nome,
        getMapPoint(
          bounds,
          clientX + pointerOffset.x,
          clientY + pointerOffset.y
        )
      )
    }

    moveTo(event.clientX, event.clientY)
    trackAdminPointerDrag(event.pointerId, (moveEvent) => moveTo(moveEvent.clientX, moveEvent.clientY))
  }

  const getRoadPointWithSnap = (
    point: AdminMapRoadPoint,
    currentRoadKey: string,
    currentPointIndex: number | null
  ): AdminMapRoadPoint => {
    const nodeCandidates: AdminMapRoadPoint[] = Object.keys(COORDS).map((name) => {
      const position = nodePositions[name] ?? COORDS[name]
      return { x: position.x, y: position.y }
    })

    let nearest = nodeCandidates.reduce<{
      point: AdminMapRoadPoint | null
      distance: number
    }>(
      (best, candidate) => {
        const distance = Math.hypot(point.x - candidate.x, point.y - candidate.y)
        return distance < best.distance ? { point: candidate, distance } : best
      },
      { point: null, distance: Number.POSITIVE_INFINITY }
    )

    for (const [fromName, toName] of MAIN_MAP_ROAD_CONNECTIONS) {
      const key = getRoadKey(fromName, toName)
      if (key === currentRoadKey) continue

      const from = nodePositions[fromName] ?? COORDS[fromName]
      const to = nodePositions[toName] ?? COORDS[toName]
      if (!from || !to) continue

      const roadPoints = orthogonalizeRoadPoints(
        editableRoadControlPoints(anchoredRoadPoints(from, to, roadLayouts[key]))
      )
      for (let index = 0; index < roadPoints.length - 1; index += 1) {
        if (currentPointIndex !== null && key === currentRoadKey) continue
        const candidate = closestPointOnSegment(point, roadPoints[index], roadPoints[index + 1])
        if (candidate.distance < nearest.distance) {
          nearest = candidate
        }
      }
    }

    return nearest.point && nearest.distance <= ROAD_SNAP_DISTANCE
      ? nearest.point
      : point
  }

  const startRoadPointDrag = (
    event: ReactPointerEvent<SVGCircleElement>,
    roadKey: string,
    points: AdminMapRoadPoint[],
    pointIndex: number
  ) => {
    if (!layoutEditing || pointIndex === 0 || pointIndex === points.length - 1) return

    const root = event.currentTarget.closest('[data-main-map-root]') as HTMLElement | null
    if (!root) return

    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    beginLayoutChange()

    const bounds = root.getBoundingClientRect()

    const moveTo = (clientX: number, clientY: number) => {
      const nextPoints = points.map((point) => ({ ...point }))
      nextPoints[pointIndex] = getRoadPointWithSnap(
        getMapPoint(bounds, clientX, clientY),
        roadKey,
        pointIndex
      )
      updateMainMapRoad(roadKey, nextPoints)
    }

    moveTo(event.clientX, event.clientY)
    trackAdminPointerDrag(event.pointerId, (moveEvent) => moveTo(moveEvent.clientX, moveEvent.clientY))
  }

  const addRoadPoint = (
    event: ReactMouseEvent<SVGPathElement>,
    roadKey: string,
    points: AdminMapRoadPoint[]
  ) => {
    if (!layoutEditing) return

    const root = event.currentTarget.closest('[data-main-map-root]') as HTMLElement | null
    if (!root) return

    event.preventDefault()
    event.stopPropagation()

    beginLayoutChange()
    const point = getRoadPointWithSnap(
      getMapPoint(root.getBoundingClientRect(), event.clientX, event.clientY),
      roadKey,
      null
    )
    const insertIndex = nearestSegmentIndex(points, point) + 1
    updateMainMapRoad(roadKey, [
      ...points.slice(0, insertIndex),
      point,
      ...points.slice(insertIndex),
    ])
  }

  const removeRoadPoint = (
    event: ReactMouseEvent<SVGCircleElement>,
    roadKey: string,
    points: AdminMapRoadPoint[],
    pointIndex: number
  ) => {
    if (!layoutEditing || pointIndex === 0 || pointIndex === points.length - 1) return

    event.preventDefault()
    event.stopPropagation()

    beginLayoutChange()
    updateMainMapRoad(roadKey, points.filter((_, index) => index !== pointIndex))
  }

  const roadRenderItems = MAIN_MAP_ROAD_CONNECTIONS.flatMap(([fromName, toName]) => {
    const from = nodePositions[fromName] ?? COORDS[fromName]
    const to = nodePositions[toName] ?? COORDS[toName]
    if (!from || !to) return []

    const key = getRoadKey(fromName, toName)
    const controlPoints = editableRoadControlPoints(
      anchoredRoadPoints(from, to, roadLayouts[key])
    )
    const points = orthogonalizeRoadPoints(controlPoints)

    return [{ key, points, controlPoints, d: roadPath(points), closed: closedRoad(fromName, toName) ?? closedRoad(toName, fromName), sea: isMainMapSeaRoute(fromName, toName) }]
  })

  const hiddenHere = isSecretLocationPosition(activePosition) ? getHiddenLocation(activePosition.luogo) : undefined
  if (hiddenHere) {
    const access = canAccessSecretLocation(giocatore, activePosition)
    const painted = !!getLocalMap(hiddenHere.id)
    return <section className="local-map-scene" aria-label="Passaggio di ritorno">
      <header className="local-map-toolbar">
        <div className="local-map-heading"><h1>{access ? placeLabel(hiddenHere.id) : 'Luogo non disponibile'}</h1><span>G{giocatoreAttivo} · {giocatore.nome}</span></div>
        <span className="local-map-budget" role="status">{turnoOverworld.azioniRimaste} {turnoOverworld.azioniRimaste === 1 ? 'azione' : 'azioni'}</span>
        {access && <>
          {painted && <GameButton onClick={() => {
            useGameStore.getState().eseguiTransazione(() => {
              const state = useGameStore.getState()
              if (state.apriMappaLocale(giocatoreAttivo, hiddenHere.id, entryNodeFor(state, giocatoreAttivo, hiddenHere.id, useInteractionStore.getState().roadBlocks))) vaiAScena('percorso', { luogo: hiddenHere.id })
            })
          }}>Riapri {placeLabel(hiddenHere.id)}</GameButton>}
          {/* 9 dicembre 2026: la Lega è una mappa normale (Sale della Lega), senza una schermata a parte. */}
          <GameButton tone="primary" disabled={!movimentoDisponibile} onClick={() => attraversaPassaggioSegreto(giocatoreAttivo)}>Torna a {placeLabel(hiddenHere.origin)} · 1 movimento</GameButton>
        </>}
        <GameButton onClick={passaTurnoOverworld}>Passa turno</GameButton>
      </header>
      <p>Il passaggio conduce a {placeLabel(hiddenHere.origin)}. Tornare indietro consuma un movimento.</p>
      {access && !painted && <p role="status">La mappa di questo luogo è in preparazione: contenuti e punti verranno aggiunti in seguito.</p>}
    </section>
  }
  // Passaggio verso un luogo nascosto da un luogo senza mappa dipinta (dove c'è il disegno, il
  // pulsante sta nella mappa locale).
  const hiddenFromHere = hiddenLocationFrom(activeNodeName)
  const hiddenPassageOnMap = hiddenFromHere && !getLocalMap(activeNodeName) && canEnterHiddenLocation(giocatore, hiddenFromHere.id)
    ? hiddenFromHere : undefined

  return (
    <div
      data-main-map-root
      data-world-rpg-map
      data-combined-hud={combinedHud}
      className="relative w-full h-full bg-cover bg-center overflow-hidden"
      style={{ backgroundColor: 'var(--arka-bg)' }}
    >
      {/* Mondo della mappa: camera, atmosfera, strade, pedine e nodi. L'HUD resta fuori. */}
      <WorldMapCamera
        focus={cameraFocus}
        disabled={layoutEditing}
        backgroundImage={assetUrl('/maps/Mappa-Finale.jpg')}
      >
      <div className="absolute inset-0 bg-black/20" />
      <svg
        className={`absolute inset-0 z-10 h-full w-full ${
          layoutEditing ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <mask
            id="main-map-road-border-mask"
            x="-10"
            y="-10"
            width="120"
            height="120"
            maskUnits="userSpaceOnUse"
          >
            <rect x="-10" y="-10" width="120" height="120" fill="white" />
            {roadRenderItems.map(({ key, d }) => (
              <path
                key={`${key}-mask`}
                d={d}
                fill="none"
                stroke="black"
                strokeWidth="10"
                strokeLinecap="square"
                strokeLinejoin="miter"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </mask>
        </defs>

        {roadRenderItems.map(({ key, d }) => (
          <path
            key={`${key}-border`}
            d={d}
            fill="none"
            stroke="rgba(0,0,0,0.92)"
            strokeWidth="14"
            strokeLinecap="butt"
            strokeLinejoin="miter"
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
            mask="url(#main-map-road-border-mask)"
          />
        ))}

        {roadRenderItems.map(({ key, d }) => (
          <path
            key={`${key}-fill`}
            d={d}
            fill="none"
            stroke="#e5e5e5"
            strokeOpacity={roadOpacity}
            strokeWidth="10"
            strokeLinecap="butt"
            strokeLinejoin="miter"
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
          />
        ))}

        {roadRenderItems.map(({ key, d, sea }) => sea ? (
          <path key={`${key}-sea`} className="world-map-road-sea" data-main-map-road-sea={key} d={d} fill="none"
            vectorEffect="non-scaling-stroke" pointerEvents="none"><title>Nave</title></path>
        ) : null)}

        {!layoutEditing && roadRenderItems.map(({ key, d, closed }) => closed ? (
          <path key={`${key}-closed`} className="world-map-road-closed" data-main-map-road-closed={key} d={d} fill="none"
            vectorEffect="non-scaling-stroke" pointerEvents="none"><title>{closed.title}</title></path>
        ) : null)}

        {roadRenderItems.map(({ key, controlPoints, d }) => (
          <g key={`${key}-editor`}>
              {layoutEditing ? (
                <>
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="18"
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                    vectorEffect="non-scaling-stroke"
                    pointerEvents="stroke"
                    onDoubleClick={(event) => addRoadPoint(event, key, controlPoints)}
                  />
                  {controlPoints.map((point, index) => {
                    const isAnchor = index === 0 || index === controlPoints.length - 1

                    return (
                      <circle
                        key={`${key}-${index}`}
                        cx={point.x}
                        cy={point.y}
                        r={isAnchor ? '0.42' : '0.7'}
                        fill={isAnchor ? 'rgba(255,255,255,0.55)' : '#38bdf8'}
                        stroke="#ffffff"
                        strokeWidth="0.22"
                        vectorEffect="non-scaling-stroke"
                        className={isAnchor ? 'drop-shadow' : 'cursor-move drop-shadow'}
                        pointerEvents={isAnchor ? 'none' : 'all'}
                        onPointerDown={(event) => startRoadPointDrag(event, key, controlPoints, index)}
                        onDoubleClick={(event) => removeRoadPoint(event, key, controlPoints, index)}
                      />
                    )
                  })}
                </>
              ) : null}
          </g>
        ))}
      </svg>
      {objectiveRoute && !layoutEditing && <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none"
        aria-hidden="true" data-main-map-objective-route={objectiveRoute[objectiveRoute.length - 1]}>
        <path className="world-map-objective-route" fill="none" vectorEffect="non-scaling-stroke"
          d={roadPath(objectiveRoute.slice(1).flatMap((name, index) => {
            const leg = getMainMapJourney(roadRenderItems, objectiveRoute[index], name)
            return index ? leg.slice(1) : leg
          }))} />
      </svg>}
      {objectiveRoute && !layoutEditing && (() => {
        const target = objectiveRoute[objectiveRoute.length - 1]
        const position = nodePositions[target] ?? COORDS[target]
        return position ? <span className="world-map-objective-flag" style={{ left: `${position.x}%`, top: `${position.y}%` }} aria-hidden="true">
          <span className="world-map-objective-flag-label">Obiettivo</span>
        </span> : null
      })()}
      {teleportTargets && !layoutEditing && <GameButton data-teleport
        className="absolute right-3 top-[54%] z-[35] min-w-36 px-4 py-3"
        disabled={!movimentoDisponibile} onClick={() => setTeleportOpen(true)}>Teletrasporto · 1 movimento</GameButton>}
      {teleportOpen && <GameDialog title="Teletrasporto" className="world-map-teleport max-w-lg" onClose={() => setTeleportOpen(false)}>
        <p>L’Abbonamento a Vita sugli Spostamenti porta {giocatore.nome || `Giocatore ${giocatoreAttivo}`} in un luogo già visitato, al costo di un movimento.</p>
        <nav aria-label="Luoghi già visitati" className="world-map-teleport-list">
          {(teleportTargets ? teleportTargets.split('|') : []).sort((a, b) => placeLabel(a).localeCompare(placeLabel(b), 'it')).map((place) => <GameButton key={place} disabled={!movimentoDisponibile}
            onClick={() => { if (teletrasporta(giocatoreAttivo, place)) { setTeleportOpen(false); setSelectedDestination(null); setPreviewDestination(null) } }}>{placeLabel(place)}</GameButton>)}
        </nav>
      </GameDialog>}

      {previewDestination && reachableNodeNames.includes(previewDestination) && movimentoDisponibile && !layoutEditing && <svg
        className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"
        data-main-map-road-preview={previewDestination}>
        <path key={previewDestination} className="world-map-route-draw" pathLength={1} d={roadPath(getMainMapJourney(roadRenderItems, activeNodeName, previewDestination))} fill="none"
          stroke="var(--arka-primary)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>}
      {!isHiddenLocation(player1NodeName) && <MainMapAvatar
        playerId={1}
        nodeName={player1NodeName}
        sameNode={player1NodeName === player2NodeName}
        active={giocatoreAttivo === 1}
        getPosition={(name) => nodePositions[name] ?? COORDS[name]}
        roads={roadRenderItems}
      />}
      {!isHiddenLocation(player2NodeName) && <MainMapAvatar
        playerId={2}
        nodeName={player2NodeName}
        sameNode={player1NodeName === player2NodeName}
        active={giocatoreAttivo === 2}
        getPosition={(name) => nodePositions[name] ?? COORDS[name]}
        roads={roadRenderItems}
      />}

      {MAPPE.map((luogo) => {
        const coord = COORDS[luogo.nome]
        if (!coord) return null
        const position = nodePositions[luogo.nome] ?? coord
        const isCurrent = luogo.nome === activeNodeName
        const isReachable =
          movimentoDisponibile && reachableNodeNames.includes(luogo.nome)
        const isTeleportTarget = !isReachable && movimentoDisponibile && !!teleportTargets && teleportTargets.split('|').includes(luogo.nome)
        const isActionable = isCurrent || isReachable || isTeleportTarget
        const iconSize = getMapNodeIconSize(luogo.nome, coord.tipo)
        return (
          <div
            key={luogo.nome}
            className={`world-map-node-wrap absolute z-20 ${
              layoutEditing ? 'cursor-move' : ''
            }`}
            data-node-kind={coord.tipo}
            style={{
              left: `${position.x}%`,
              top: `${position.y}%`,
              transform: 'translate(-50%, -22px)',
            }}
            onPointerDown={(event) => startNodeDrag(event, luogo.nome)}
          >
            <motion.button
              type="button"
              disabled={!layoutEditing && !isActionable}
              data-sfx="map.select"
              whileHover={!layoutEditing && isActionable ? { scale: 1.25 } : {}}
              whileTap={!layoutEditing && isActionable ? { scale: 0.9 } : {}}
              onClick={() => click(luogo.nome, coord.tipo)}
              onMouseEnter={() => setPreviewDestination(isReachable ? luogo.nome : null)}
              onMouseLeave={() => setPreviewDestination(null)}
              onFocus={() => setPreviewDestination(isReachable ? luogo.nome : null)}
              onBlur={() => setPreviewDestination(null)}
              aria-pressed={selectedDestination === luogo.nome}
              aria-label={`${placeLabel(luogo.nome)}${isCurrent ? ', posizione attuale' : isReachable ? ', 1 movimento' : isTeleportTarget ? ', teletrasporto · 1 movimento' : ', non raggiungibile'}`}
              data-teleport-target={isTeleportTarget || undefined}
              className={`world-map-node flex flex-col items-center justify-center gap-0.5 ${
                !layoutEditing && !isActionable ? 'cursor-default' : ''
              }`}
            >
              <div
                className={`relative rounded-full transition ${isReachable && !layoutEditing ? 'world-map-marker--reachable ' : ''}${
                  layoutEditing ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-black' : ''
                } ${isCurrent && !layoutEditing ? 'ring-4 ring-white ring-offset-2 ring-offset-black' : ''} ${
                  isReachable && !layoutEditing ? 'ring-4 ring-sky-300 ring-offset-2 ring-offset-black' : ''
                }`}
                style={{ width: iconSize, height: iconSize }}
                data-world-map-marker
                data-transition-anchor={luogo.nome}
              >
                <img
                  src={assetUrl(getMapNodeIcon(luogo.nome, coord.tipo))}
                  alt=""
                  className="h-full w-full object-contain drop-shadow-lg"
                  draggable={false}
                />
              </div>
              <span className={`world-map-node-label arka-layout-content arka-readable-text text-white font-bold whitespace-nowrap leading-tight ${isCurrent || isReachable ? 'is-important' : ''}${coord.tipo === 'percorso' ? ' world-map-node-label--route' : ''}${LABELS_ON_THE_RIGHT.has(luogo.nome) ? ' world-map-node-label--right' : ''}`}>
                {placeLabel(luogo.nome)}
              </span>
            </motion.button>
          </div>
        )
      })}
      </WorldMapCamera>
      {turnBanner && <div key={turnBanner.seq} className="world-turn-banner" aria-hidden="true" onAnimationEnd={() => setTurnBanner(null)}>
        <small>Turno di</small><strong>{turnBanner.name}</strong>
      </div>}
{showHud && <>
      {combinedHud && <RpgWindow className="world-map-unified-hud" aria-hidden="true" />}


      <AdminLayoutItem
        rootSelector="[data-main-map-root]"
        label="Turno di"
        rect={mainMapUiLayout.turnPanel}
        editing={layoutEditing}
        onChange={(rect) => updateMainMapUiLayout('turnPanel', rect)}
        zIndex={35}
      >
        <div className="world-map-status-window arka-panel flex h-full w-full min-w-0 items-center overflow-hidden px-3 py-1.5">
          {hasGameArt(`portrait-player-${sprite}`) && <GameArt id={`portrait-player-${sprite}`} className="world-map-turn-face" />}
          <span className="arka-layout-content shrink-0 text-xs text-arka-text-muted">Turno di:</span>
          <span className="arka-layout-content ml-2 min-w-0 truncate font-bold text-arka-accent">
            {giocatore.nome}
          </span>
        </div>
      </AdminLayoutItem>

      <AdminLayoutItem
        rootSelector="[data-main-map-root]"
        label="Monete"
        rect={mainMapUiLayout.coinsPanel}
        editing={layoutEditing}
        onChange={(rect) => updateMainMapUiLayout('coinsPanel', rect)}
        zIndex={35}
      >
        <div className="world-map-status-window arka-panel flex h-full w-full min-w-0 items-center overflow-hidden px-3 py-1.5">
          <span className="arka-layout-content shrink-0 text-xs text-arka-text-muted">Monete:</span>
          <span className="arka-layout-content ml-2 min-w-0 truncate font-bold text-yellow-300">
            ₳ <AnimatedNumber key={turnoOverworld.giocatoreAttivo} value={giocatore.monete} format={String} />
          </span>
        </div>
      </AdminLayoutItem>

      <AdminLayoutItem
        rootSelector="[data-main-map-root]"
        label="Posizione"
        rect={mainMapUiLayout.positionPanel}
        editing={layoutEditing}
        onChange={(rect) => updateMainMapUiLayout('positionPanel', rect)}
        zIndex={35}
      >
        <div className="world-map-status-window arka-panel flex h-full w-full min-w-0 items-center overflow-hidden px-3 py-1.5">
          <span className="arka-layout-content shrink-0 text-xs text-arka-text-muted">Posizione:</span>
          <span className="arka-layout-content ml-2 min-w-0 truncate font-bold text-white">
            {placeLabel(activeNodeName)}
          </span>
        </div>
      </AdminLayoutItem>

      <AdminLayoutItem
        rootSelector="[data-main-map-root]"
        label="Azioni"
        rect={mainMapUiLayout.actionsPanel}
        editing={layoutEditing}
        onChange={(rect) => updateMainMapUiLayout('actionsPanel', rect)}
        zIndex={35}
      >
        <div className="world-map-status-window world-map-status-window--last world-map-collapsible arka-panel flex h-full w-full min-w-0 items-center overflow-hidden px-3 py-1.5">
          <span className="arka-layout-content shrink-0 text-xs text-arka-text-muted">Azioni:</span>
          <span className="arka-layout-content ml-2 min-w-0 truncate font-bold text-white">
            {turnoOverworld.azioniRimaste} {turnoOverworld.azioniRimaste === 1 ? 'azione' : 'azioni'} · {!movimentoDisponibile ? 'Turno concluso' : interazioneDisponibile ? 'Muovi o interagisci' : 'Resta un movimento'}
          </span>
          {!layoutEditing && <MinimizeButton label="barra del turno" onClick={() => setHudCollapsed(true)} />}
        </div>
      </AdminLayoutItem>
      </>}

      <AdminLayoutItem
        rootSelector="[data-main-map-root]"
        label="Entra in"
        rect={mainMapUiLayout.enterButton}
        editing={layoutEditing}
        onChange={(rect) => updateMainMapUiLayout('enterButton', rect)}
        zIndex={35}
      >
        <GameButton
          onClick={interactWithCurrentNode}
          disabled={!aperturaDisponibile}
          tone="primary" className="h-full w-full overflow-hidden px-2 py-1 text-sm disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="arka-layout-content block truncate">{activeNodeName === MAIN_MAP_START_NODE && !pordenoneOpen ? 'Prosegui il viaggio' : `${getLocalMap(activeNodeName) ? 'Apri mappa di' : 'Entra in'} ${placeLabel(activeNodeName)}`}</span>
        </GameButton>
      </AdminLayoutItem>

      {canUndo && !layoutEditing && <GameButton data-undo-move className="world-map-undo absolute overflow-hidden px-2 py-1 text-sm"
        style={{ left: `${Math.max(0, mainMapUiLayout.passButton.x - Math.max(12, mainMapUiLayout.passButton.w) - 0.8)}%`, top: `${mainMapUiLayout.passButton.y}%`,
          width: `${Math.max(12, mainMapUiLayout.passButton.w)}%`, height: `${mainMapUiLayout.passButton.h}%`, zIndex: 35 }}
        onClick={() => { if (annullaUltimoMovimento()) { setSelectedDestination(null); setPreviewDestination(null) } }}>
        <span className="arka-layout-content block truncate">↶ Annulla movimento</span>
      </GameButton>}

      <AdminLayoutItem
        rootSelector="[data-main-map-root]"
        label="Passa turno"
        rect={mainMapUiLayout.passButton}
        editing={layoutEditing}
        onChange={(rect) => updateMainMapUiLayout('passButton', rect)}
        zIndex={35}
      >
        <GameButton
          onClick={passaTurnoOverworld}
          className="h-full w-full overflow-hidden px-2 py-1 text-sm"
        >
          <span className="arka-layout-content block truncate">Passa turno</span>
        </GameButton>
      </AdminLayoutItem>

      <AdminLayoutItem
        rootSelector="[data-main-map-root]"
        label="Deposito"
        rect={mainMapUiLayout.depositButton}
        editing={layoutEditing}
        onChange={(rect) => updateMainMapUiLayout('depositButton', rect)}
        zIndex={35}
      >
        <GameButton
          onClick={apriDeposito}
          className="h-full w-full overflow-hidden px-2 py-1 text-sm"
          data-shared-element="deposito"
        >
          <span className="arka-layout-content block truncate">Deposito</span>
        </GameButton>
      </AdminLayoutItem>

      <AdminLayoutItem
        rootSelector="[data-main-map-root]"
        label="Titolo"
        rect={mainMapUiLayout.titleButton}
        editing={layoutEditing}
        onChange={(rect) => updateMainMapUiLayout('titleButton', rect)}
        zIndex={35}
      >
        <GameButton
          onClick={() => vaiAScena('titolo')}
          className="h-full w-full overflow-hidden px-2 py-1 text-sm"
        >
          <span className="arka-layout-content block truncate">Titolo</span>
        </GameButton>
      </AdminLayoutItem>

      {activeNodeName === 'Roma' && hasUnlockedSecretLocation(giocatore) && !layoutEditing && <GameButton
        className="absolute right-3 top-[42%] z-[35] min-w-36 px-4 py-3" tone="primary"
        onClick={() => vaiAScena('lega')}>Lega Arkamon</GameButton>}

      {hiddenPassageOnMap && !layoutEditing && <GameButton
        className="absolute right-3 top-[42%] z-[35] min-w-36 px-4 py-3"
        title={closedRoad(activeNodeName, hiddenPassageOnMap.id)?.message}
        disabled={!movimentoDisponibile || !!closedRoad(activeNodeName, hiddenPassageOnMap.id)} onClick={() => attraversaPassaggioSegreto(giocatoreAttivo)}>
        {closedRoad(activeNodeName, hiddenPassageOnMap.id)?.title ?? `Verso ${placeLabel(hiddenPassageOnMap.id)} · 1 movimento`}</GameButton>}

      {teleportConfirm && !previewDestination && movimentoDisponibile && !layoutEditing && <aside className="world-map-destination" aria-label="Teletrasporto" data-teleport-confirm={teleportConfirm}>
        <p>Teletrasporto</p><h2>{placeLabel(teleportConfirm)}</h2>
        <p>Abbonamento a Vita sugli Spostamenti · 1 movimento</p>
        <GameButton tone="primary" onClick={() => { if (teletrasporta(giocatoreAttivo, teleportConfirm)) setTeleportConfirm(null) }}>Conferma teletrasporto</GameButton>
        <GameButton onClick={() => setTeleportConfirm(null)}>Annulla</GameButton>
      </aside>}

      {previewDestination && reachableNodeNames.includes(previewDestination) && movimentoDisponibile && !layoutEditing && <aside className="world-map-destination" aria-label="Destinazione selezionata">
        <p>Prossima destinazione</p><h2>{placeLabel(previewDestination)}</h2>
        <p>Da {placeLabel(activeNodeName)} · 1 movimento</p>
        <GameButton tone="primary" onClick={() => { muoviAvatarMappaPrincipale(giocatoreAttivo, previewDestination); setSelectedDestination(null); setPreviewDestination(null) }}>Conferma movimento</GameButton>
        {selectedDestination && <GameButton onClick={() => setSelectedDestination(null)}>Annulla destinazione</GameButton>}
      </aside>}


      {!layoutEditing && !raceCollapsed && <RaceBar className="world-map-race" onMinimize={() => setRaceCollapsed(true)} />}
      {!layoutEditing && (hudCollapsed || raceCollapsed || legendCollapsed || objectiveCollapsed) && <div className="world-map-panel-dock" aria-label="Pannelli ridotti a icona">
        {hudCollapsed && <PanelIcon label="barra del turno" onClick={() => setHudCollapsed(false)}>
          {hasGameArt(`portrait-player-${sprite}`) && <GameArt id={`portrait-player-${sprite}`} />}<strong>{giocatore.nome}</strong><small>{turnoOverworld.azioniRimaste} {turnoOverworld.azioniRimaste === 1 ? 'azione' : 'azioni'}</small>
        </PanelIcon>}
        {raceCollapsed && <PanelIcon label="testa a testa" onClick={() => setRaceCollapsed(false)}><strong>Testa a testa</strong></PanelIcon>}
        {legendCollapsed && <PanelIcon label="legenda" onClick={() => setLegendCollapsed(false)}><strong>Legenda</strong></PanelIcon>}
        {objectiveCollapsed && <PanelIcon label="obiettivo" onClick={() => setObjectiveCollapsed(false)}><strong>Obiettivo</strong></PanelIcon>}
      </div>}

      {(!legendCollapsed || layoutEditing) &&       <AdminLayoutItem
        rootSelector="[data-main-map-root]"
        label="Legenda"
        rect={mainMapUiLayout.legend}
        editing={layoutEditing}
        onChange={(rect) => updateMainMapUiLayout('legend', rect)}
        zIndex={35}
      >
        <div className="world-map-legend world-map-collapsible arka-panel flex h-full w-full min-w-max flex-col justify-center overflow-hidden whitespace-nowrap px-3 py-2 text-xs">
          <div className="arka-layout-content mb-1 flex items-center gap-2">
            <img src={assetUrl('/ui/start_location.png')} alt="" className="h-4 w-4 object-contain" /> Start
          </div>
          <div className="arka-layout-content mb-1 flex items-center gap-2">
            <img src={assetUrl('/ui/cities.png')} alt="" className="h-4 w-4 object-contain" /> Città
          </div>
          <div className="arka-layout-content mb-1 flex items-center gap-2">
            <img src={assetUrl('/ui/countries.png')} alt="" className="h-4 w-4 object-contain" /> Villaggio
          </div>
          <div className="arka-layout-content mb-1 flex items-center gap-2">
            <img src={assetUrl('/ui/route.png')} alt="" className="h-4 w-4 object-contain" /> Percorso
          </div>
          <div className="arka-layout-content mt-1 flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-full ring-2 ring-sky-300" /> Raggiungibile
          </div>
          {!layoutEditing && <MinimizeButton label="legenda" onClick={() => setLegendCollapsed(true)} />}
        </div>
      </AdminLayoutItem>}

      {(!objectiveCollapsed || layoutEditing) &&       <AdminLayoutItem
        rootSelector="[data-main-map-root]"
        label="Footer mappa"
        rect={mainMapUiLayout.footer}
        editing={layoutEditing}
        onChange={(rect) => updateMainMapUiLayout('footer', rect)}
        zIndex={35}
      >
        <div className="world-map-objective world-map-collapsible h-full w-full">
          <TurnSummary compact />
          {!layoutEditing && <MinimizeButton label="obiettivo" onClick={() => setObjectiveCollapsed(true)} />}
        </div>
      </AdminLayoutItem>}
    </div>
  )
}
