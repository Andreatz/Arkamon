import { describe, expect, it } from 'vitest'
import { nextBattleSide } from './battleRoundOrder'
import { applicaStato, determinaIniziativa, risolviStatoInizioTurno } from '@/engine/battleEngine'
import type { Lato } from '@/types'
describe('round initiative', () => {
  it.each(['A', 'B'] as const)('alternates after %s across status changes and skipped actions', first => {
    const acted = new Set<Lato>()
    const other = first === 'A' ? 'B' : 'A'
    for (let round = 0; round < 4; round++) {
      expect(nextBattleSide(acted, first)).toBe(other)
      expect(nextBattleSide(acted, other)).toBe(first)
      expect(acted.size).toBe(0)
    }
  })
  it('a speed boost costs the second action and opens the following round', () => {
    const acted = new Set<Lato>(['B'])
    expect(nextBattleSide(acted, 'A', true)).toBe('A')
    expect(nextBattleSide(acted, 'A', true)).toBe('B')
  })
  it('a failed capture consumes A’s action, including when A acts second', () => {
    const acted = new Set<Lato>()
    // First round: B attacks, A uses its action on a failed capture.
    expect(nextBattleSide(acted, 'B')).toBe('A')
    expect(nextBattleSide(acted, 'A')).toBe('B')
    expect(acted.size).toBe(0)
    // The next attack/capture round has exactly the same order.
    expect(nextBattleSide(acted, 'B')).toBe('A')
    expect(nextBattleSide(acted, 'A')).toBe('B')
  })
  it('a start-turn poison KO still consumes the side’s action before its replacement enters', () => {
    const acted = new Set<Lato>()
    const pokemon = applicaStato({ istanzaId: 'poisoned', specieId: 1, nome: 'Test', livello: 5, hp: 1, xp: 0 }, 'Avvelenato')
    const result = risolviStatoInizioTurno(pokemon, 12)
    expect(result.istanza.hp).toBe(0)
    expect(result.puoAgire).toBe(false)
    expect(nextBattleSide(acted, 'A')).toBe('B')
    // B’s recoil/poison KO with another reserve completes, rather than restarting, the round.
    expect(nextBattleSide(acted, 'B')).toBe('A')
    expect(acted.size).toBe(0)
    expect(nextBattleSide(acted, 'A')).toBe('B')
  })
  it('pre-existing paralysis affects the opener without giving a second attack on recovery', () => {
    const opening = determinaIniziativa(20, 5, () => 0, 'Paralizzato')
    expect(opening).toBe('B')
    const acted = new Set<Lato>()
    expect(nextBattleSide(acted, opening)).toBe('A')
    expect(nextBattleSide(acted, 'A')).toBe('B')
  })
})
