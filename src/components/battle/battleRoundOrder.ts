import type { Lato } from '@/types'

/** Iniziativa all'apertura, poi alternanza anche se la paralisi cambia durante il round. */
export function nextBattleSide(acted: Set<Lato>, side: Lato, speedBoost = false): Lato {
  acted.add(side)
  if (acted.size === 2) {
    acted.clear()
    // Un Boost velocità esplicito, usato da A come seconda azione, apre il round seguente.
    if (speedBoost) return 'A'
  }
  return side === 'A' ? 'B' : 'A'
}
