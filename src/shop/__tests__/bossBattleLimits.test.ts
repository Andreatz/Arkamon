import { describe, expect, it } from 'vitest'
import { ALLENATORI } from '@/data'
import { creaIstanza } from '@/store/gameStore'
import type { StatoBattaglia } from '@/types'
import { getShopItem } from '../catalog'
import { isBossBattle, limitsAfterItem, limitsAfterSuprema, potionBlockedReason, supremaBlockedReason } from '../bossBattleLimits'

const a = creaIstanza(1, 20)!
const b = creaIstanza(4, 20)!
const byType = (tipo: string) => ALLENATORI.find(trainer => trainer.tipo === tipo)!
const battleAgainst = (allenatoreId?: number, extra: Partial<StatoBattaglia> = {}): StatoBattaglia => ({ tipo: 'NPC', allenatoreId, pokemonA: a, pokemonB: b,
  hpMaxA: a.hp, hpMaxB: b.hp, turnoCorrente: 'A', luogoRitorno: 'Venezia', log: [], evoluzioneInAttesa: null, ...extra })

describe('limiti delle sfide importanti', () => {
  it('valgono contro capipalestra, rivale e Superquattro, non contro gli altri allenatori', () => {
    expect(isBossBattle(battleAgainst(byType('Capopalestra').id))).toBe(true)
    expect(isBossBattle(battleAgainst(byType('Superquattro').id))).toBe(true)
    for (const rival of ALLENATORI.filter(trainer => trainer.rivale)) expect(isBossBattle(battleAgainst(rival.id))).toBe(true)
    expect(isBossBattle(battleAgainst(byType('NPC').id))).toBe(false)
    expect(isBossBattle(battleAgainst(ALLENATORI.find(trainer => trainer.tipo === 'PVP' && !trainer.rivale)!.id))).toBe(false)
    expect(isBossBattle(battleAgainst(undefined, { tipo: 'Selvatico' }))).toBe(false)
    expect(isBossBattle(battleAgainst(byType('Capopalestra').id, { duello: { sfidante: 1, avversario: 2 } }))).toBe(false)
  })

  it('una sola Suprema per tutta la battaglia', () => {
    const gym = battleAgainst(byType('Capopalestra').id)
    expect(supremaBlockedReason(gym)).toBeNull()
    const after = { ...gym, ...limitsAfterSuprema(gym) }
    expect(supremaBlockedReason(after)).toMatch(/una sola volta/)
    const npc = battleAgainst(byType('NPC').id)
    expect(limitsAfterSuprema(npc)).toEqual({})
  })

  it('una sola pozione per Arkamon; le altre cure e gli altri compagni restano liberi', () => {
    const gym = battleAgainst(byType('Superquattro').id)
    const after = { ...gym, ...limitsAfterItem(gym, 'potion', a.istanzaId) }
    expect(potionBlockedReason(after, 'max-potion', a.istanzaId)).toMatch(/una sola pozione/)
    expect(potionBlockedReason(after, 'potion', 'altro-arkamon')).toBeNull()
    expect(getShopItem('revive')?.effect.kind).toBe('revive')
    expect(potionBlockedReason(after, 'revive', a.istanzaId)).toBeNull()
    expect(potionBlockedReason(after, 'antidote', a.istanzaId)).toBeNull()
    expect(limitsAfterItem(gym, 'antidote', a.istanzaId)).toEqual({})
  })
})

describe('prezzo del Rianimatore', () => {
  it('costa 3.000 monete', () => {
    expect(getShopItem('revive')?.price).toBe(3000)
  })
})
