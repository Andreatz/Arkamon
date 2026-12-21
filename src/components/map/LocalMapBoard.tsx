import { usePlayerSprite } from '@/solo/usePlayerSprite'
import { useGameMotionPreferences } from '@/settings/gamePreferences'
import { LocalMapAmbience } from './LocalMapAmbience'
import { HdMapTiles } from './HdMapTiles'
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import { motion, useAnimationControls } from 'framer-motion'
import type { LocalMapDefinition, LocalMapNode, LocalMapPoint } from '@/data/localMaps'
import { getReachableLocalMapNodes, getLocalTravelPath, getLocalRoadPath, getLocalShortestRoute, getLocalRoutePath, routeEffort } from '@/engine/localMapMovement'
import { placeLabel } from '@/utils/placeLabel'
import { CONSUMED_LABELS, type ConsumedMark } from './consumedPoints'
import { exitDirection, exitLabelPlacement } from './pointNames'
import { assetUrl } from '@/utils/assetUrl'
import { GameArt, gameArtAspect, hasGameArt } from '@/ui-system/GameArt'
import { smoothLocalRoads } from './localRoadGeometry'
import './localMapBoard.css'
import { applyNodePositions } from '@/settings/nodePositions'
import { LOCAL_NODE_KIND_LABELS, LocalNodeGlyph, type LocalNodeKind } from './localNodeKinds'

export interface LocalMapPlayer {
  id: 1 | 2
  name: string
  nodeId: string
}

export interface LocalMapBoardProps {
  map: LocalMapDefinition
  players: LocalMapPlayer[]
  activePlayerId: 1 | 2
  remainingActions: number
  canMove: boolean
  inputBlocked?: boolean
  interactionLabels?: Record<string, string>
  /** Tipo dell'interazione configurata su ciascun pallino, per l'icona. */
  interactionKinds?: Record<string, LocalNodeKind>
  onMove: (nodeId: string) => boolean | void
  onSelectNode: (nodeId: string) => void
  /** Pallini per movimento: 2 con Bicicletta (percorsi) o Monopattino (città). */
  moveRange?: number
  /**
   * Fase U4: mappa a tutto schermo. La camera segue la pedina di turno; con `overview`
   * la mappa torna intera. Nodi in pietra, segnalini dipinti e pedine a figura intera.
   */
  stage?: boolean
  overview?: boolean
  /** Strade percorribili dal giocatore di turno, senza le strade bloccate (24 novembre 2026). */
  walkableMap?: LocalMapDefinition
  /** Strade e pallini chiusi, con il titolo del blocco che li chiude. */
  closures?: LocalMapClosures
  /** Nomi visibili dei pallini (29 novembre 2026): i numeri «Punto N» restano interni. */
  pointNames?: Record<string, string>
  /** Pallini già usati dal giocatore di turno. */
  consumed?: Record<string, ConsumedMark>
  /** Uscite: destinazione (luogo) per pallino. */
  exits?: Record<string, string>
  /** Pupazzetti degli NPC (5 dicembre 2026): figura intera e nome per pallino; prendono il posto della pietra. */
  figures?: Record<string, { src: string; name: string }>
  /**
   * Regia (11 dicembre 2026): con questa funzione i pallini si trascinano sulla pittura invece di muovere la pedina.
   * Riceve la posizione in percentuale della pittura quando il pallino viene lasciato.
   */
  onRepositionNode?: (nodeId: string, x: number, y: number) => void
}

export interface LocalMapClosures {
  roads: { from: string; to: string; title: string }[]
  nodes: Record<string, string>
}

/** Ingrandimento della camera rispetto alla mappa che copre lo schermo. */
const STAGE_ZOOM = 1.3
/** Rotellina (4 dicembre 2026): dalla mappa intera fino a tre volte la mappa che copre lo schermo. */
const STAGE_MAX_ZOOM = 3
/** Altezza a cui la camera tiene la pedina: un po' sopra il centro, lontano dall'HUD in basso. */
const STAGE_FOCUS_Y = 0.46
/** La camera può oltrepassare i bordi quanto l'HUD li copre, così i punti sul margine restano visibili. */
const STAGE_OVERSCROLL = { top: 0.1, bottom: 0.24, side: 0.04 }

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

interface BoardSize {
  width: number
  height: number
}

function pathString(points: LocalMapPoint[]): string {
  return points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ')
}

/** Distances use the displayed image dimensions, so bends keep the same walking speed. */
function pathTiming(points: LocalMapPoint[], size: BoardSize): { times: number[]; duration: number } {
  const distances = [0]
  for (let index = 1; index < points.length; index += 1) {
    const before = points[index - 1]
    const after = points[index]
    distances.push(distances[index - 1] + Math.hypot(
      (after.x - before.x) * size.width / 100,
      (after.y - before.y) * size.height / 100,
    ))
  }
  const total = distances[distances.length - 1]
  return {
    times: distances.map((distance, index) => total > 0 ? distance / total : index / (points.length - 1)),
    duration: Math.max(0.35, Math.min(0.65, total / 650)),
  }
}

/**
 * Profondità (5 dicembre 2026): chi sta più in basso sulla mappa sta davanti. Pallini, pupazzetti e pedine si
 * ordinano per quota, così una pietra lontana non copre il pupazzetto che le sta davanti; la pedina sta davanti
 * al pupazzetto del suo stesso pallino. Il piano isola questi livelli (`isolation: isolate`).
 */
function depthZ(y: number): number {
  return 100 + Math.round(Math.max(0, Math.min(100, y)) * 10)
}

function LocalMapAvatar({
  map,
  player,
  node,
  active,
  sameNode,
  size,
  pawnHeight,
  stage = false,
  nodeName,
}: {
  map: LocalMapDefinition
  player: LocalMapPlayer
  node: LocalMapNode
  nodeName?: string
  active: boolean
  sameNode: boolean
  size: BoardSize
  pawnHeight: number
  stage?: boolean
}) {
  const controls = useAnimationControls()
  const hop = useAnimationControls()
  const sprite = usePlayerSprite(player.id)
  const pawn = stage && hasGameArt(`pawn-player-${sprite}-idle`)
  const [jumping, setJumping] = useState(false)
  const [landings, setLandings] = useState(0)
  const { reducedMotion, speed } = useGameMotionPreferences()
  const previousNode = useRef(node.id)
  const mounted = useRef(false)
  const animationRunning = useRef(false)
  const animationVersion = useRef(0)
  const queuedJourneys = useRef<Array<{ points: LocalMapPoint[]; size: BoardSize }>>([])
  const avatarSize = Math.max(22, Math.min(56, size.width * 0.045))
  // La sagoma occupa 0,7 dell'altezza; il riquadro si allarga per la posa più larga (il salto), così le due pose
  // hanno la stessa altezza.
  const pawnWidth = pawnHeight * Math.max(0.7, ...(['idle', 'jump'] as const).map(pose => gameArtAspect(`pawn-player-${sprite}-${pose}`) ?? 0))
  const footprint = pawn ? pawnHeight * 0.7 : avatarSize
  const offset = sameNode ? (player.id === 1 ? -footprint * 0.34 : footprint * 0.34) : 0
  const fittedOffset = Math.max(
    footprint / 2 - node.x * size.width / 100,
    Math.min(offset, size.width - node.x * size.width / 100 - footprint / 2),
  )
  // Sul palco la mappa è più grande della vista: la pedina può sporgere sopra il bordo.
  const topInset = (point: LocalMapPoint, plane: BoardSize) => stage ? 0
    : Math.max(0, Math.max(22, Math.min(56, plane.width * 0.045)) - point.y * plane.height / 100 + 2)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      animationVersion.current += 1
      queuedJourneys.current = []
      controls.stop()
      hop.stop()
    }
  }, [controls, hop])

  useEffect(() => {
    const points = getLocalTravelPath(map, previousNode.current, node.id, 2)
    previousNode.current = node.id
    if (!points.length || reducedMotion) {
      animationVersion.current += 1
      animationRunning.current = false
      queuedJourneys.current = []
      controls.stop()
      hop.stop()
      hop.set({ y: 0, scaleX: 1, scaleY: 1 })
      setJumping(false)
      controls.set({ left: `${node.x}%`, top: `${node.y}%`, marginTop: topInset(node, size) })
      return
    }

    queuedJourneys.current.push({ points, size })
    if (animationRunning.current) return
    animationRunning.current = true
    const version = animationVersion.current
    const followRoads = async () => {
      // Fast consecutive moves queue complete roads. The sprite never cuts
      // diagonally to catch up or jumps to the start of the second movement.
      while (mounted.current && version === animationVersion.current && queuedJourneys.current.length) {
        const journey = queuedJourneys.current.shift()!
        const timing = pathTiming(journey.points, journey.size)
        // Un salto per ogni pallino attraversato; le curve della strada non contano come salti.
        const hops = pawn ? Math.max(1, journey.points.slice(1).filter((point) => map.nodes.some((item) => item.x === point.x && item.y === point.y)).length) : 0
        const duration = (pawn ? Math.max(timing.duration, 0.42 * hops) : timing.duration) / speed
        if (pawn) {
          setJumping(true)
          const lift = clamp(journey.size.width * 0.018, 14, 46)
          const y = [0, ...Array.from({ length: hops }, () => [-lift, 0]).flat()]
          void hop.start({ y, scaleX: 1, scaleY: 1, transition: { duration, ease: 'easeInOut', times: y.map((_, index) => index / (y.length - 1)) } })
        }
        await controls.start({
          left: journey.points.map((point) => `${point.x}%`),
          top: journey.points.map((point) => `${point.y}%`),
          marginTop: journey.points.map((point) => topInset(point, journey.size)),
          transition: { ease: 'linear', times: timing.times, duration },
        })
        if (pawn && mounted.current && version === animationVersion.current) {
          setJumping(false)
          setLandings((count) => count + 1)
          await hop.start({ y: 0, scaleX: [1.14, 0.96, 1], scaleY: [0.8, 1.05, 1], transition: { duration: 0.26 / speed, ease: 'easeOut' } })
        }
      }
      if (version === animationVersion.current) animationRunning.current = false
    }
    void followRoads()
    // Resizing changes the image plane itself; it must not restart a journey.
  }, [controls, hop, map, node.id, reducedMotion, speed, pawn])

  useEffect(() => {
    if (!animationRunning.current) controls.set({ marginTop: topInset(node, size) })
  }, [controls, size.height, size.width, node.y])

  return (
    <motion.div
      data-local-map-player={player.id}
      data-node-id={node.id}
      className={`local-map-avatar ${active ? 'local-map-avatar--active' : ''}${pawn ? ' local-map-avatar--pawn' : ''}`}
      initial={{ left: `${node.x}%`, top: `${node.y}%`, marginTop: topInset(node, size) }}
      animate={controls}
      style={{ ...(pawn ? { width: pawnWidth, height: pawnHeight } : { width: avatarSize, height: avatarSize }), marginLeft: fittedOffset, zIndex: depthZ(node.y) + 5 }}
      aria-label={`${player.name}, giocatore ${player.id}, ${nodeName ?? node.label ?? node.id}${active ? ', turno attivo' : ''}`}
      role="img"
      data-jumping={pawn && jumping ? 'true' : undefined}
    >
      {pawn ? <>
        <span className="local-map-pawn-shadow" aria-hidden="true" />
        {landings > 0 && <span key={landings} className="local-map-pawn-dust" aria-hidden="true" />}
        <motion.span className="local-map-pawn-body" animate={hop} initial={{ y: 0, scaleX: 1, scaleY: 1 }}>
          <GameArt id={`pawn-player-${sprite}-${jumping && hasGameArt(`pawn-player-${sprite}-jump`) ? 'jump' : 'idle'}`} className="local-map-pawn-art" />
        </motion.span>
        {active && <span className="local-map-pawn-cue" aria-hidden="true" />}
        <span className={`local-map-avatar-label local-map-avatar-label--${player.id}`}>G{player.id}</span>
      </> : <>
        <img src={assetUrl(`/ui/player${sprite}_avatar.png`)} alt="" draggable={false} />
        <span className={`local-map-avatar-label local-map-avatar-label--${player.id}`}>G{player.id}</span>
      </>}
    </motion.div>
  )
}

/**
 * The PNG remains intact. Buttons sit on its dots, including explicit new markers; the road graph is
 * used for adjacency and for walking around bends rather than across buildings.
 * Only players present in this location are passed by the containing scene.
 */
export function LocalMapBoard({
  map: sourceMap,
  players,
  activePlayerId,
  remainingActions,
  canMove,
  inputBlocked = false,
  interactionKinds = {},
  onMove,
  onSelectNode,
  moveRange = 1,
  stage = false,
  overview = false,
  walkableMap,
  closures,
  pointNames = {},
  consumed = {},
  exits = {},
  figures = {},
  onRepositionNode,
}: LocalMapBoardProps) {
  // 10 dicembre 2026: le pitture 8K sono in 16:9 (prima 1619 × 971).
  const [imageRatio, setImageRatio] = useState(16 / 9)
  const map = useMemo(() => smoothLocalRoads(sourceMap, imageRatio), [sourceMap, imageRatio])
  const walkable = useMemo(() => walkableMap && walkableMap !== sourceMap
    ? smoothLocalRoads(walkableMap, imageRatio) : map, [walkableMap, sourceMap, map, imageRatio])
  const editing = !!onRepositionNode
  // Pallino trascinato dalla regia: posizione provvisoria finché non viene lasciato.
  const [nodeDrag, setNodeDrag] = useState<{ id: string; pointer: number; x: number; y: number } | null>(null)
  const liveMap = nodeDrag ? applyNodePositions(map, { [nodeDrag.id]: { x: nodeDrag.x, y: nodeDrag.y } }) : map
  const percentOnPlane = (element: Element, clientX: number, clientY: number) => {
    const plane = element.closest('.local-map-plane') ?? element
    const rectangle = plane.getBoundingClientRect()
    return { x: clamp((clientX - rectangle.left) / rectangle.width * 100, 0, 100), y: clamp((clientY - rectangle.top) / rectangle.height * 100, 0, 100) }
  }
  const { reducedMotion: ambienceStill } = useGameMotionPreferences()
  const root = useRef<HTMLDivElement>(null)
  const [bounds, setBounds] = useState<BoardSize>({ width: 0, height: 0 })
  const [previewNode, setPreviewNode] = useState<string | null>(null)
  // Anteprima della strada verso un pallino lontano (29 novembre 2026): puntatore o tocco.
  const [ghostTarget, setGhostTarget] = useState<string | null>(null)
  const instructionsId = useId()
  const activePlayer = players.find((player) => player.id === activePlayerId)
  const currentNode = activePlayer?.nodeId
  const neighbours = currentNode ? getReachableLocalMapNodes(walkable, currentNode, moveRange) : []

  useEffect(() => {
    const element = root.current
    if (!element) return
    const update = () => {
      const rectangle = element.getBoundingClientRect()
      setBounds({ width: rectangle.width, height: rectangle.height })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Camera: a ogni spostamento del giocatore di turno la mappa si avvicina al punto
  // d'arrivo per la durata del cammino e torna larga (mai in moto a riposo).
  const [cameraShot, setCameraShot] = useState<{ seq: number; x: number; y: number } | null>(null)
  const lastNode = useRef({ player: activePlayerId, node: currentNode })
  useEffect(() => {
    const previous = lastNode.current
    lastNode.current = { player: activePlayerId, node: currentNode }
    if (previous.player !== activePlayerId || !previous.node || previous.node === currentNode || !currentNode) return
    const destination = map.nodes.find(node => node.id === currentNode)
    if (destination) setCameraShot(shot => ({ seq: (shot?.seq ?? 0) + 1, x: destination.x, y: destination.y }))
  }, [activePlayerId, currentNode, map.nodes])

  const [pan, setPan] = useState({ x: 0, y: 0 })
  // Ingrandimento con la rotellina (4 dicembre 2026), rispetto alla vista di partenza; resta quando la pedina si muove.
  const [zoom, setZoom] = useState(1)
  const [zooming, setZooming] = useState(false)
  useEffect(() => { setZoom(1) }, [overview, map.id])
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ pointer: number; x: number; y: number; pan: { x: number; y: number }; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  useEffect(() => { setPan({ x: 0, y: 0 }) }, [currentNode, activePlayerId, overview, map.id])

  const containWidth = Math.min(bounds.width, bounds.height * imageRatio)
  const coverWidth = Math.max(bounds.width, bounds.height * imageRatio)
  const baseWidth = stage && !overview ? coverWidth * STAGE_ZOOM : containWidth
  const zoomLimits = [containWidth, Math.max(containWidth, coverWidth * STAGE_MAX_ZOOM)] as const
  const width = stage ? clamp(baseWidth * zoom, zoomLimits[0], zoomLimits[1]) : containWidth
  // Camera del palco: tiene la pedina di turno al centro, senza mai mostrare oltre i bordi della mappa.
  const focus = map.nodes.find((node) => node.id === (currentNode ?? players[0]?.nodeId))
  // In verticale (telefono) l'HUD in basso è più alto: la pedina sale e la camera scende di più.
  const portrait = bounds.height > bounds.width
  const focusY = portrait ? 0.32 : STAGE_FOCUS_Y
  const overscrollBottom = portrait ? 0.3 : STAGE_OVERSCROLL.bottom
  const side = bounds.width * STAGE_OVERSCROLL.side
  /** Posizione della camera che segue la pedina e bordi del trascinamento, per una certa larghezza della mappa. */
  const geometry = (planeWidth: number) => {
    const planeHeight = planeWidth / imageRatio
    return {
      followX: planeWidth <= bounds.width ? (bounds.width - planeWidth) / 2
        : clamp(bounds.width / 2 - (focus?.x ?? 50) * planeWidth / 100, bounds.width - planeWidth - side, side),
      followY: planeHeight <= bounds.height ? (bounds.height - planeHeight) / 2
        : clamp(bounds.height * focusY - (focus?.y ?? 50) * planeHeight / 100,
          bounds.height - planeHeight - bounds.height * overscrollBottom, bounds.height * STAGE_OVERSCROLL.top),
      // Trascinamento libero della mappa ingrandita (4 dicembre 2026): lo spostamento resta entro gli stessi
      // bordi della camera e si azzera quando la pedina si muove, cambia il turno o si passa alla mappa intera.
      panLimits: {
        x: planeWidth <= bounds.width ? null : [bounds.width - planeWidth - side, side] as const,
        y: planeHeight <= bounds.height ? null : [bounds.height - planeHeight - bounds.height * overscrollBottom, bounds.height * STAGE_OVERSCROLL.top] as const,
      },
    }
  }
  const size = { width, height: width / imageRatio }
  // Stessa scala per tutti i pupazzetti, anche agli estremi dello zoom.
  const pawnHeight = clamp(width * 0.05, 60, 180)
  const { followX, followY, panLimits } = geometry(width)
  const panAxis = (follow: number, offset: number, limits: readonly [number, number] | null) => limits ? clamp(follow + offset, limits[0], limits[1]) - follow : 0
  const cameraX = followX + panAxis(followX, pan.x, panLimits.x)
  const cameraY = followY + panAxis(followY, pan.y, panLimits.y)
  const canPan = stage && (panLimits.x !== null || panLimits.y !== null)
  const panGeometry = useRef({ followX, followY, panLimits })
  panGeometry.current = { followX, followY, panLimits }
  // La rotellina ingrandisce attorno al puntatore: il punto della mappa sotto il cursore resta fermo.
  const wheelGeometry = useRef({ stage, width, baseWidth, zoomLimits, cameraX, cameraY, geometry })
  wheelGeometry.current = { stage, width, baseWidth, zoomLimits, cameraX, cameraY, geometry }
  useEffect(() => {
    const element = root.current
    if (!element) return
    let settle = 0
    const wheel = (event: WheelEvent) => {
      const current = wheelGeometry.current
      if (!current.stage || !current.width) return
      event.preventDefault()
      const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * 400 : event.deltaY
      const next = clamp(current.width * Math.exp(-clamp(step, -240, 240) * 0.0015), current.zoomLimits[0], current.zoomLimits[1])
      if (Math.abs(next - current.width) < 0.5) return
      const rectangle = element.getBoundingClientRect()
      const anchorX = event.clientX - rectangle.left
      const anchorY = event.clientY - rectangle.top
      const ratio = next / current.width
      const target = current.geometry(next)
      const cameraX = anchorX - (anchorX - current.cameraX) * ratio
      const cameraY = anchorY - (anchorY - current.cameraY) * ratio
      const offset = { x: panAxis(target.followX, cameraX - target.followX, target.panLimits.x), y: panAxis(target.followY, cameraY - target.followY, target.panLimits.y) }
      // Più scatti prima del disegno successivo si sommano.
      wheelGeometry.current = { ...current, width: next, cameraX: target.followX + offset.x, cameraY: target.followY + offset.y }
      setZoom(next / current.baseWidth)
      setPan(offset)
      setZooming(true)
      window.clearTimeout(settle)
      settle = window.setTimeout(() => setZooming(false), 180)
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => { element.removeEventListener('wheel', wheel); window.clearTimeout(settle) }
  }, [])
  const canChooseCurrent = !inputBlocked
  const movementEnabled = canMove && !inputBlocked
  const nameOf = (node: LocalMapNode, index: number) => pointNames[node.id] ?? node.label ?? `Punto ${index + 1}`
  const ghostRoute = ghostTarget && currentNode && !inputBlocked && ghostTarget !== currentNode && !neighbours.includes(ghostTarget)
    ? getLocalShortestRoute(walkable, currentNode, ghostTarget) : []
  const ghostNode = ghostRoute.length ? map.nodes.find((node) => node.id === ghostTarget) : undefined
  const ghostEffort = ghostRoute.length ? routeEffort(ghostRoute.length - 1, moveRange, remainingActions) : null
  /** Pallino più vicino al puntatore, entro una distanza comoda da toccare. */
  const nodeUnderPointer = (clientX: number, clientY: number, element: HTMLElement) => {
    const rectangle = element.getBoundingClientRect()
    if (!rectangle.width || !rectangle.height) return null
    let best: { id: string; distance: number } | null = null
    for (const node of map.nodes) {
      const distance = Math.hypot(rectangle.left + node.x * rectangle.width / 100 - clientX, rectangle.top + node.y * rectangle.height / 100 - clientY)
      if (!best || distance < best.distance) best = { id: node.id, distance }
    }
    return best && best.distance <= Math.max(24, rectangle.width * 0.018) ? best.id : null
  }

  return (
    <div ref={root} className={`local-map-board${stage ? ' local-map-board--stage' : ''}`} data-local-map-root={map.id} data-camera={stage ? (overview ? 'overview' : 'follow') : undefined}
      data-pannable={canPan ? 'true' : undefined} data-editing-nodes={editing ? 'true' : undefined} data-dragging={dragging ? 'true' : undefined} data-zooming={zooming ? 'true' : undefined}
      onPointerDown={(event) => {
        if (!canPan || (event.pointerType === 'mouse' && event.button !== 0)) return
        drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, pan, moved: false }
      }}
      onPointerMove={(event) => {
        const current = drag.current
        if (!current || current.pointer !== event.pointerId) return
        const dx = event.clientX - current.x
        const dy = event.clientY - current.y
        if (!current.moved) {
          if (Math.hypot(dx, dy) < 6) return
          current.moved = true
          setDragging(true)
          setGhostTarget(null)
          event.currentTarget.setPointerCapture?.(event.pointerId)
        }
        const { followX: fx, followY: fy, panLimits: limits } = panGeometry.current
        setPan({ x: panAxis(fx, current.pan.x + dx, limits.x), y: panAxis(fy, current.pan.y + dy, limits.y) })
      }}
      onPointerUp={(event) => {
        if (drag.current?.pointer !== event.pointerId) return
        if (drag.current.moved) {
          suppressClick.current = true
          window.setTimeout(() => { suppressClick.current = false }, 0)
        }
        drag.current = null
        setDragging(false)
      }}
      onPointerCancel={() => { drag.current = null; setDragging(false) }}
      onClickCapture={(event) => {
        // Un trascinamento iniziato su un pallino non lo seleziona.
        if (!suppressClick.current) return
        suppressClick.current = false
        event.preventDefault()
        event.stopPropagation()
      }}>
      {/* Le bande ai lati diventano la stessa illustrazione, sfocata e scurita. */}
      <div className="local-map-ambient" style={{ backgroundImage: `url("${assetUrl(map.image)}")` }} aria-hidden="true" />
      <p id={instructionsId} className="sr-only">
        Scegli un pallino vicino evidenziato per muoverti lungo la strada.
        Seleziona il pallino su cui ti trovi per vedere il punto d’interazione.
        Usa Tab per scegliere un punto ed Invio per confermare. Azioni rimanenti: {remainingActions}.
      </p>
      <div
        className="local-map-plane"
        style={stage
          ? { '--pawn-height': `${pawnHeight}px`, width: size.width || '100%', height: size.height || '100%', transform: `translate3d(${Math.round(cameraX)}px, ${Math.round(cameraY)}px, 0)` } as CSSProperties
          : { width: size.width || '100%', height: size.height || '100%', '--cam-x': `${cameraShot?.x ?? 50}%`, '--cam-y': `${cameraShot?.y ?? 50}%` } as CSSProperties}
        data-camera-shot={!stage && cameraShot ? (cameraShot.seq % 2 ? 'a' : 'b') : undefined}
        role="group"
        aria-label={`Mappa di ${map.id.replace(/_/g, ' ')}`}
        aria-describedby={instructionsId}
        onPointerMove={(event) => { if (event.pointerType === 'mouse') setGhostTarget(nodeUnderPointer(event.clientX, event.clientY, event.currentTarget)) }}
        onPointerDown={(event) => { if (event.pointerType !== 'mouse') setGhostTarget(nodeUnderPointer(event.clientX, event.clientY, event.currentTarget)) }}
        onPointerLeave={(event) => { if (event.pointerType === 'mouse') setGhostTarget(null) }}
      >
        <img
          className="local-map-image"
          src={assetUrl(map.image)}
          alt={`Strade e punti di ${map.id.replace(/_/g, ' ')}`}
          onLoad={(event) => {
            const image = event.currentTarget
            if (image.naturalWidth && image.naturalHeight) setImageRatio(image.naturalWidth / image.naturalHeight)
          }}
          draggable={false}
        />
        {size.width > 0 && <HdMapTiles image={map.image} plane={size}
          view={stage ? { x: -cameraX, y: -cameraY, width: bounds.width, height: bounds.height } : { x: 0, y: 0, width: size.width, height: size.height }} />}
        {!ambienceStill && <LocalMapAmbience mapId={map.id} image={map.image} />}
        <svg
          className="local-map-road-hints"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {editing && liveMap.roads.map((road) => {
            const points = getLocalRoadPath(liveMap, road.from, road.to)
            return points.length ? <path key={`edit-${road.from}-${road.to}`} className="local-map-road-edit" data-local-road-edit={`${road.from}-${road.to}`}
              d={pathString(points)} fill="none" vectorEffect="non-scaling-stroke" /> : null
          })}
          {closures?.roads.map((road) => {
            const points = getLocalRoadPath(map, road.from, road.to)
            return points.length ? <path key={`closed-${road.from}-${road.to}`} className="local-map-road-closed" data-local-road-closed={`${road.from}-${road.to}`}
              d={pathString(points)} fill="none" vectorEffect="non-scaling-stroke" /> : null
          })}
          {movementEnabled && currentNode && neighbours.map((nextNode) => {
            const points = getLocalTravelPath(walkable, currentNode, nextNode, moveRange)
            return points.length ? (
              <path
                key={nextNode}
                d={pathString(points)}
                fill="none"
                data-local-road-preview={previewNode === nextNode ? nextNode : undefined}
                stroke={previewNode === nextNode ? 'var(--arka-primary)' : 'rgba(255,225,116,0.65)'}
                strokeWidth={previewNode === nextNode ? '5' : '2.5'}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ) : null
          })}
          {ghostRoute.length > 1 && (() => {
            const d = pathString(getLocalRoutePath(walkable, ghostRoute))
            return <g data-local-route-ghost={ghostTarget ?? undefined}>
              <path className="local-map-route-ghost-under" d={d} fill="none" vectorEffect="non-scaling-stroke" />
              <path className="local-map-route-ghost" d={d} fill="none" vectorEffect="non-scaling-stroke" />
            </g>
          })()}
        </svg>
        {liveMap.nodes.map((node, index) => {
          const isCurrent = node.id === currentNode
          const isReachable = movementEnabled && neighbours.includes(node.id)
          const enabled = isCurrent ? canChooseCurrent : isReachable
          const label = nameOf(node, index)
          const kind = interactionKinds[node.id]
          const closed = closures?.nodes[node.id]
          const mark = consumed[node.id]
          const exit = exits[node.id]
          const figure = figures[node.id]
          // Con una o due pedine sullo stesso pallino il pupazzetto si sposta di lato, fuori dalle pedine.
          const pawnsHere = figure ? players.filter((player) => player.nodeId === node.id).length : 0
          return (
            <button
              key={node.id}
              type="button"
              data-local-map-node={node.id}
              data-reachable={isReachable ? 'true' : 'false'}
              data-node-kind={kind}
              data-closed={closed ? 'true' : undefined}
              data-consumed={mark}
              data-exit={exit}
              data-figure={figure ? (pawnsHere > 1 ? 'shared-2' : pawnsHere ? 'shared' : 'true') : undefined}
              data-sfx={closed ? 'map.blocked' : 'map.select'}
              className={`local-map-node${isCurrent ? ' local-map-node--current' : ''}${isReachable ? ' local-map-node--reachable' : ''}${closed ? ' local-map-node--closed' : ''}`}
              style={{ left: `${node.x}%`, top: `${node.y}%`, zIndex: depthZ(node.y) }}
              disabled={!enabled && !editing}
              data-dragging-node={nodeDrag?.id === node.id ? 'true' : undefined}
              onPointerDown={editing ? (event) => {
                if (event.pointerType === 'mouse' && event.button !== 0) return
                event.stopPropagation()
                event.currentTarget.setPointerCapture?.(event.pointerId)
                setNodeDrag({ id: node.id, pointer: event.pointerId, x: node.x, y: node.y })
              } : undefined}
              onPointerMove={editing ? (event) => {
                if (nodeDrag?.id !== node.id || nodeDrag.pointer !== event.pointerId) return
                event.stopPropagation()
                setNodeDrag({ ...nodeDrag, ...percentOnPlane(event.currentTarget, event.clientX, event.clientY) })
              } : undefined}
              onPointerUp={editing ? (event) => {
                if (nodeDrag?.id !== node.id || nodeDrag.pointer !== event.pointerId) return
                event.stopPropagation()
                const position = percentOnPlane(event.currentTarget, event.clientX, event.clientY)
                setNodeDrag(null)
                onRepositionNode?.(node.id, position.x, position.y)
              } : undefined}
              onPointerCancel={editing ? () => setNodeDrag(null) : undefined}
              aria-current={isCurrent ? 'location' : undefined}
              aria-label={`${label}${mark ? ` (${CONSUMED_LABELS[mark].toLocaleLowerCase('it-IT')})` : ''}${isCurrent ? ', posizione attuale; mostra interazione' : isReachable ? ', muoviti qui' : closed ? `, chiuso: ${closed}` : ', non adiacente'}`}
              title={isCurrent ? label : isReachable ? `Vai a ${label}` : closed ? `${label} · ${closed}` : mark ? `${label} · ${CONSUMED_LABELS[mark]}` : label}
              onMouseEnter={() => setPreviewNode(isReachable ? node.id : null)}
              onMouseLeave={() => setPreviewNode(null)}
              onFocus={() => setPreviewNode(isReachable ? node.id : null)}
              onBlur={() => setPreviewNode(null)}
              onClick={() => {
                if (editing || !enabled) return
                if (isCurrent) onSelectNode(node.id)
                else onMove(node.id)
              }}
            >
              {stage && !figure && <span className="local-map-node-stone" aria-hidden="true" />}
              {/* 10 dicembre 2026: le pitture 8K non hanno più i pallini dipinti, li disegna sempre il gioco. */}
              {!stage && !figure && <span className="local-map-node-marker" aria-hidden="true" />}
              <span className="local-map-node-ring" aria-hidden="true" />
              {figure && <span className="local-map-node-base" aria-hidden="true" />}
              {figure && <img className="local-map-node-figure" data-local-map-figure={node.id} src={figure.src} alt="" aria-hidden="true" draggable={false} loading="lazy" />}
              {closed && <span className="local-map-node-barrier" aria-hidden="true" />}
              {kind && !figure && (stage && hasGameArt(`node-${kind}`)
                ? <span className="local-map-node-medal" data-kind={kind} aria-hidden="true"><GameArt id={`node-${kind}`} /></span>
                : <span className="local-map-node-kind" data-kind={kind} title={LOCAL_NODE_KIND_LABELS[kind]} aria-hidden="true"><LocalNodeGlyph kind={kind} /></span>)}
              {mark && <span className="local-map-node-done" data-consumed={mark} aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>}
              {exit && (() => { const placement = exitLabelPlacement(node, map.nodes, placeLabel(exit)); return <span className="local-map-exit" data-side={placement.side} data-align={placement.align} aria-hidden="true">
                <span className="local-map-exit-arrow">{exitDirection(node).arrow}</span>{placeLabel(exit)}
              </span> })()}
            </button>
          )
        })}
        {!stage && previewNode && movementEnabled && neighbours.includes(previewNode) && <span className="local-map-move-preview" role="status">Movimento · 1 azione</span>}
        {ghostNode && ghostEffort && <span className="local-map-route-bubble" style={{ left: `${ghostNode.x}%`, top: `${ghostNode.y}%` }} role="status" data-local-route-bubble={ghostNode.id}>
          <strong>{pointNames[ghostNode.id] ?? ghostNode.label}</strong>
          <span>{ghostEffort.moves} {ghostEffort.moves === 1 ? 'movimento' : 'movimenti'} · {ghostEffort.moves <= remainingActions ? 'questo turno' : ghostEffort.turns === 1 ? '1 turno' : `${ghostEffort.turns} turni`}</span>
        </span>}
        {!editing && players.map((player) => {
          const node = map.nodes.find((item) => item.id === player.nodeId)
          if (!node) return null
          const sameNode = players.some((other) => other.id !== player.id && other.nodeId === player.nodeId)
          return (
            <LocalMapAvatar
              key={`${map.id}-${player.id}`}
              map={map}
              player={player}
              node={node}
              active={player.id === activePlayerId}
              sameNode={sameNode}
              size={size}
              pawnHeight={pawnHeight}
              stage={stage}
              nodeName={pointNames[node.id]}
            />
          )
        })}
      </div>
      {stage && previewNode && movementEnabled && neighbours.includes(previewNode) && <span className="local-map-move-preview" role="status">Movimento · 1 azione</span>}
    </div>
  )
}
