import type { Plugin } from 'vite'

// Le sorgenti restano leggibili dall'editor e dagli script delle mappe. Nella build
// conserviamo i millesimi interi e registriamo i vertici come spostamenti dal punto precedente.
export function packLocalMap(nodes: string, roads: string): string {
  const bytes: number[] = []
  function write(value: number) {
    if (!Number.isSafeInteger(value) || value < 0 || value > 0x7fffffff) throw new Error('Invalid map integer')
    while (value >= 128) {
      bytes.push((value & 127) | 128)
      value >>>= 7
    }
    bytes.push(value)
  }
  const positions = new Map<number, number[]>()
  const entries = nodes.split('|')
  write(entries.length)
  for (const entry of entries) {
    const [id, x, y, label, marker] = entry.split(',')
    positions.set(Number(id), [Number(x), Number(y)])
    write(Number(id))
    write(Number(x))
    write(Number(y))
    write(Number(label || 0) * 2 + Number(marker === '*'))
  }
  for (const entry of roads.split('|')) {
    const [from, to, ...points] = entry.split(',').map(Number)
    const start = positions.get(from)
    if (!start) throw new Error(`Missing road origin n${from}`)
    write(from)
    write(to)
    write(points.length / 2)
    points.forEach((value, i) => {
      const delta = value - (i < 2 ? start[i] : points[i - 2])
      write(delta < 0 ? -2 * delta - 1 : 2 * delta)
    })
  }
  return Buffer.from(bytes).toString('base64')
}

// Comprimi solo le due stringhe di dati del formato CompactLocalMap.
const fields = /\bnodes:\s*('[\d,*|]+'(?:\s*\+\s*'[\d,*|]+')*),\s*roads:\s*('[\d,|]+'(?:\s*\+\s*'[\d,|]+')*)/
const join = (value: string) => value.replace(/['+\s]/g, '')

export function compactMapsPlugin(): Plugin {
  return {
    name: 'arkamon-compact-maps',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('/src/data/localMaps/') || !code.includes('decodeLocalMap({')) return
      const match = fields.exec(code)
      if (!match) this.error(`Unrecognized compact map format in ${id}`)
      const packed = packLocalMap(join(match[1]), join(match[2]))
      return { code: code.replace(match[0], `packed: '${packed}'`), map: null }
    },
  }
}
