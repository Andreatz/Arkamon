import type { LocalMapDefinition, LocalMapPoint } from '@/data/localMaps/types'

// Distanze in percentuale della larghezza della pittura, indipendenti dallo zoom.
const TOLERANCE = 0.72
const MAX_TRIM = 1.8
const CURVE_STEPS = 12

function lerp(a: LocalMapPoint, b: LocalMapPoint, t: number): LocalMapPoint {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

/** Douglas-Peucker elimina i piccoli gradini senza raddrizzare le svolte della strada. */
function simplify(points: LocalMapPoint[], ratio: number): LocalMapPoint[] {
  const start = points[0]
  const end = points[points.length - 1]
  const dx = end.x - start.x
  const dy = (end.y - start.y) / ratio
  const lengthSquared = dx * dx + dy * dy
  let farthest = TOLERANCE
  let split = 0
  for (let i = 1; i < points.length - 1; i++) {
    const x = points[i].x - start.x
    const y = (points[i].y - start.y) / ratio
    const t = lengthSquared ? Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSquared)) : 0
    const distance = Math.hypot(x - t * dx, y - t * dy)
    if (distance > farthest) {
      farthest = distance
      split = i
    }
  }
  if (!split) return [start, end]
  return [...simplify(points.slice(0, split + 1), ratio).slice(0, -1), ...simplify(points.slice(split), ratio)]
}

/** Campiona le Bézier quadratiche una sola volta per il tratteggio SVG e il cammino delle pedine. */
function roundedInterior(points: LocalMapPoint[], ratio: number): LocalMapPoint[] {
  const result: LocalMapPoint[] = []
  for (let i = 1; i < points.length - 1; i++) {
    const corner = points[i]
    const trim = (other: LocalMapPoint) => {
      const length = Math.hypot(other.x - corner.x, (other.y - corner.y) / ratio)
      return lerp(corner, other, Math.min(0.45, MAX_TRIM / length))
    }
    const a = trim(points[i - 1])
    const b = trim(points[i + 1])
    for (let step = 0; step <= CURVE_STEPS; step++) {
      const t = step / CURVE_STEPS
      result.push(lerp(lerp(a, corner, t), lerp(corner, b, t), t))
    }
  }
  return result
}

/** Ogni tratto conserva i pallini agli estremi, anche con veicoli e itinerari di più tappe. */
export function smoothLocalRoads(map: LocalMapDefinition, ratio: number): LocalMapDefinition {
  const nodes = new Map(map.nodes.map(node => [node.id, node]))
  const roads = map.roads.map(road => {
    const start = nodes.get(road.from)
    const end = nodes.get(road.to)
    if (!start || !end || !road.points?.length) return road
    const bends = simplify([start, ...road.points, end], ratio)
    return { ...road, points: roundedInterior(bends, ratio) }
  })
  return { ...map, roads }
}
