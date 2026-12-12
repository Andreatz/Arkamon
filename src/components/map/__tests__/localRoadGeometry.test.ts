import { describe, expect, it } from 'vitest'
import { LOCAL_MAPS } from '@/data/localMaps'
import { getLocalRoadPath, getLocalRoutePath, getLocalTravelPath } from '@/engine/localMapMovement'
import { smoothLocalRoads } from '../localRoadGeometry'

describe('geometria delle strade locali', () => {
  const source = LOCAL_MAPS.Pordenone
  const map = smoothLocalRoads(source, 16 / 9)

  it('raddrizza i piccoli gradini e lascia intatto il disegno originale', () => {
    expect(getLocalRoadPath(source, 'n1', 'n3').length).toBeGreaterThan(10)
    expect(getLocalRoadPath(map, 'n1', 'n3')).toHaveLength(2)
  })

  it('arrotonda le svolte e conserva i pallini intermedi anche con il monopattino', () => {
    const road = getLocalRoadPath(map, 'n3', 'n5')
    expect(road.length).toBeGreaterThan(2)
    // Nessuna svolta brusca fra due segmenti consecutivi sullo schermo.
    const angles = road.slice(1).map((point, i) => Math.atan2((point.y - road[i].y) * 9 / 16, point.x - road[i].x))
    expect(angles.slice(1).every((angle, i) => Math.cos(angle - angles[i]) > 0.95)).toBe(true)
    const preview = getLocalRoutePath(map, ['n1', 'n3', 'n5'])
    expect(preview.slice(-road.length)).toEqual(road)
    expect(getLocalTravelPath(map, 'n1', 'n5', 2)).toEqual(preview)
    expect(getLocalTravelPath(map, 'n5', 'n1', 2)).toEqual([...preview].reverse())
  })

  it('mantiene estremi e collegamenti di tutte le mappe', () => {
    for (const original of Object.values(LOCAL_MAPS)) {
      const smooth = smoothLocalRoads(original, 16 / 9)
      expect(smooth.nodes).toBe(original.nodes)
      expect(smooth.roads.map(({ from, to }) => [from, to])).toEqual(original.roads.map(({ from, to }) => [from, to]))
      for (const road of smooth.roads) {
        const points = getLocalRoadPath(smooth, road.from, road.to)
        expect(points.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))).toBe(true)
        const before = getLocalRoadPath(original, road.from, road.to)
        expect(points[0]).toEqual(before[0])
        expect(points[points.length - 1]).toEqual(before[before.length - 1])
      }
    }
  })
})
