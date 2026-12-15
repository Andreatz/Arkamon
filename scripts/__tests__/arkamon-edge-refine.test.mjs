import { describe, expect, it } from 'vitest'
import { refineEdges } from '../arkamon-edge-refine.mjs'

// Riga sintetica 3× più fine della maschera: corpo rosso, linea nera, alone
// chiaro misto al verde dello schermo, poi lo schermo verde.
const SCALE = 3
const LOW_W = 12, H = 6
const W = LOW_W * SCALE
const BODY = [200, 60, 60], LINE = [10, 10, 10], HALO = [140, 181, 93], SCREEN = [58, 205, 14]

function videoRow(x) {
  if (x < 15) return BODY
  if (x < 18) return LINE
  if (x < 20) return HALO
  return SCREEN
}

function scene() {
  const video = new Uint8Array(W * H * 3)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) video.set(videoRow(x), (y * W + x) * 3)
  // Maschera d'autore: piena fino al pixel 5, poi una rampa di tre pixel con il colore oliva dell'alone.
  const ramp = [255, 255, 255, 255, 255, 255, 200, 110, 30, 0, 0, 0]
  const low = new Uint8Array(LOW_W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < LOW_W; x++) {
    low.set(x < 5 ? [...BODY, 255] : [98, 79, 50, ramp[x]], (y * LOW_W + x) * 4)
  }
  // Maschera ingrandita (vicino più prossimo basta qui) con l'interno già colorato dal video.
  const base = new Uint8Array(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = (y * LOW_W + Math.floor(x / SCALE)) * 4
    const i = (y * W + x) * 4
    base.set(low.subarray(k, k + 4), i)
    if (base[i + 3] >= 235) base.set(videoRow(x), i)
  }
  return { video, low, base }
}

const alphaAt = (base, x) => base[(2 * W + x) * 4 + 3]

describe('contorni HD delle animazioni', () => {
  it('rende netta la linea nera e toglie l’alone chiaro dello schermo', () => {
    const { video, low, base } = scene()
    refineEdges({ base, video, low, width: W, height: H, lowWidth: LOW_W, lowHeight: H, screen: 'green' })
    for (let x = 0; x < 17; x++) expect(alphaAt(base, x)).toBeGreaterThan(200)
    expect(alphaAt(base, 18)).toBeLessThan(40)
    expect(alphaAt(base, 19)).toBeLessThan(40)
    for (let x = 22; x < W; x++) expect(alphaAt(base, x)).toBeLessThan(5)
    // Nessun colore oliva: la linea resta scura.
    const line = (2 * W + 16) * 4
    expect(Math.max(base[line], base[line + 1], base[line + 2])).toBeLessThan(40)
  })

  it('lascia invariati i bagliori semitrasparenti', () => {
    const { video } = scene()
    const low = new Uint8Array(LOW_W * H * 4), base = new Uint8Array(W * H * 4)
    for (let y = 0; y < H; y++) for (let x = 0; x < LOW_W; x++) low.set([120, 200, 255, 40 + x * 10], (y * LOW_W + x) * 4)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = (y * LOW_W + Math.floor(x / SCALE)) * 4
      base.set(low.subarray(k, k + 4), (y * W + x) * 4)
    }
    const before = base.slice()
    refineEdges({ base, video, low, width: W, height: H, lowWidth: LOW_W, lowHeight: H, screen: 'green' })
    expect([...base]).toEqual([...before])
  })

  it('sulle specie dal corpo verde cambia solo l’alpha del bordo', () => {
    const { video, low, base } = scene()
    const before = base.slice()
    refineEdges({ base, video, low, width: W, height: H, lowWidth: LOW_W, lowHeight: H, screen: 'green', keepBody: true })
    for (let i = 0; i < W * H; i++) {
      if (before[i * 4 + 3] === 0) continue
      expect([...base.subarray(i * 4, i * 4 + 3)]).toEqual([...before.subarray(i * 4, i * 4 + 3)])
    }
    // Il bordo si stringe: dove c'è soltanto schermo l'alpha d'autore cala.
    for (let x = 21; x < 24; x++) expect(alphaAt(base, x)).toBeLessThan(alphaAt(before, x) / 2)
  })

  it('non buca il corpo grigio-azzurro su schermo blu (ali e zampe di Zoorian)', () => {
    // Corpo grigio acciaio con una lieve dominante blu, linea nera, poi schermo blu.
    const STEEL = [140, 150, 178], BLUE = [20, 60, 235]
    const row = x => (x < 15 ? STEEL : x < 18 ? LINE : BLUE)
    const video = new Uint8Array(W * H * 3)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) video.set(row(x), (y * W + x) * 3)
    const ramp = [255, 255, 255, 255, 255, 255, 140, 20, 0, 0, 0, 0]
    const low = new Uint8Array(LOW_W * H * 4), base = new Uint8Array(W * H * 4)
    for (let y = 0; y < H; y++) for (let x = 0; x < LOW_W; x++) low.set([...STEEL, ramp[x]], (y * LOW_W + x) * 4)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = (y * LOW_W + Math.floor(x / SCALE)) * 4, i = (y * W + x) * 4
      base.set(low.subarray(k, k + 4), i)
      if (base[i + 3] >= 235) base.set(row(x), i)
    }
    refineEdges({ base, video, low, width: W, height: H, lowWidth: LOW_W, lowHeight: H, screen: 'blue' })
    for (let x = 0; x < 17; x++) expect(alphaAt(base, x)).toBe(255)
    for (let x = 21; x < W; x++) expect(alphaAt(base, x)).toBeLessThan(5)
  })
})
