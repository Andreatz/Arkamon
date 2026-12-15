import { describe, expect, it } from 'vitest'
import { initialGameSave } from '@/save/gamePersistence'
import { resolveShopPurchase as resolvePurchaseAtPoint, shopAvailabilityMessage, shopCartTotal, type ShopRuntimeState } from '../purchase'
import { newInteractionDefinition } from '@/interactions/types'
import { hasArkaStore, isKeyItem, MAX_ITEM_QUANTITY, normalizeShopInventory, SHOP_ITEMS, shopItemsAt } from '../catalog'

const shop = { ...newInteractionDefinition('Venezia', 'n56', 'test-shop'), title: 'Arkastore', repeatable: true, action: { kind: 'shop' as const } }
const point = { interactionId: shop.id, interactions: [shop] }
const resolveShopPurchase = (state: ShopRuntimeState, id: 1 | 2, cart: unknown, location: string) => resolvePurchaseAtPoint(state, id, cart, location, point)

function campaign(playerId: 1 | 2 = 1): ShopRuntimeState {
  const save = initialGameSave()
  save.giocatoreAttivo = playerId
  // 7 dicembre 2026: l'ingresso nell'Arkastore ha consumato l'azione; dentro si compra liberamente.
  save.turnoOverworld = { giocatoreAttivo: playerId, azioniRimaste: 1, interazioneUsata: true, interazionePunto: 'Venezia:n56', negozioPagato: 'Venezia:n56' }
  save.posizioniLocali1 = save.posizioniLocali2 = { Venezia: 'n56' }
  save.scenaCorrente = { scena: 'citta', payload: { luogo: 'Venezia' } }
  save.posizione1.luogo = save.posizione2.luogo = 'Venezia'
  for (const player of [save.giocatore1, save.giocatore2]) {
    player.monete = 4000
    player.squadra = [{ istanzaId: `p-${player.id}`, specieId: 1, nome: 'Vyrath', livello: 5, hp: 3, xp: 0, stato: { tipo: 'Paralizzato', turniRimanenti: -1 } }]
  }
  return save
}

describe('checkout Arkastore', () => {
  it('requires the authored shop point and rechecks it at checkout', () => {
    const state = campaign()
    expect(resolvePurchaseAtPoint(state, 1, { potion: 1 }, 'Venezia').ok).toBe(false)
    expect(resolvePurchaseAtPoint(state, 1, { potion: 1 }, 'Venezia', { ...point, interactionId: 'other' }).ok).toBe(false)
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia').ok).toBe(true)
    state.posizioniLocali1 = { Venezia: 'n1' }
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia')).toMatchObject({ ok: false, message: expect.stringContaining('pallino configurato') })
    state.posizioniLocali1 = { Venezia: 'n56' }
    expect(resolvePurchaseAtPoint(state, 1, { potion: 1 }, 'Venezia', { ...point, interactions: [{ ...shop, enabled: false }] }).ok).toBe(false)
    expect(resolvePurchaseAtPoint(state, 1, { potion: 1 }, 'Venezia', { ...point, interactions: [] }).ok).toBe(false)
  })

  it('enforces shop requirements again when a shop was already open', () => {
    const state = campaign()
    const locked = { ...shop, requirements: { ...shop.requirements, minLevel: 20 } }
    expect(resolvePurchaseAtPoint(state, 1, { potion: 1 }, 'Venezia', { ...point, interactions: [locked] }))
      .toMatchObject({ ok: false, message: expect.stringContaining('livello 20') })
    expect(state.giocatore1.monete).toBe(4000)
    expect(state.turnoOverworld.azioniRimaste).toBe(1)
  })
  it('requires entering the shop first in this turn', () => {
    const state = campaign()
    state.turnoOverworld = { giocatoreAttivo: 1, azioniRimaste: 2 }
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia')).toMatchObject({ ok: false, message: expect.stringContaining('Entra nell’Arkastore') })
    state.turnoOverworld = { giocatoreAttivo: 1, azioniRimaste: 1, negozioPagato: 'Venezia:altrove' }
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia').ok).toBe(false)
  })
  it('commits a complete cart, charges catalog prices and keeps buying free inside the shop', () => {
    const state = campaign()
    const before = structuredClone(state)
    const result = resolveShopPurchase(state, 1, { potion: 2, revive: 1, sacchettino: 1 }, 'Venezia')
    expect(result.ok).toBe(true)
    expect(result.receipt).toMatchObject({ total: 3170, balance: 830, location: 'Venezia', playerId: 1 })
    expect(result.patch?.giocatore1?.inventario).toEqual({ potion: 2, revive: 1, sacchettino: 2 })
    expect(result.patch?.giocatore1?.squadra).toEqual(state.giocatore1.squadra)
    expect(result.patch?.giocatore2).toBeUndefined()
    // 7 dicembre 2026: comprare non cambia il turno; anche un secondo acquisto è gratis.
    expect(result.patch?.turnoOverworld).toBeUndefined()
    expect(state).toEqual(before)
    const replay = resolveShopPurchase({ ...state, ...result.patch }, 1, { potion: 2 }, 'Venezia')
    expect(replay.ok).toBe(true)
    expect(replay.patch?.turnoOverworld).toBeUndefined()
  })

  it('keeps inventories and wallets independent for player two', () => {
    const state = campaign(2)
    const result = resolveShopPurchase(state, 2, { potion: 1, sacchettino: 2 }, 'Venezia')
    expect(result.patch?.giocatore1).toBeUndefined()
    expect(result.patch?.giocatore2?.monete).toBe(3840)
    expect(result.patch?.giocatore2?.inventario).toEqual({ sacchettino: 3, potion: 1 })
    expect(state.giocatore1.inventario).toEqual({ sacchettino: 1 })
    expect(result.patch?.turnoOverworld).toBeUndefined()
  })

  it('permits checkout inside the shop even when the entry used the last action', () => {
    const state = campaign()
    state.turnoOverworld.azioniRimaste = 0
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia').ok).toBe(true)
  })

  it.each([null, [], {}, { potion: 0 }, { potion: -1 }, { potion: .5 }, { potion: 100 }, { potion: '1' }, { potion: true }, { potion: Number.NaN }, { potion: Infinity }, { masterball: 1, price: 0 }, { unknown: 1 }])('rejects malformed or empty carts %j without partial purchase', (cart) => {
    const state = campaign()
    const before = structuredClone(state)
    const result = resolveShopPurchase(state, 1, cart, 'Venezia')
    expect(result.ok).toBe(false)
    expect(result.patch).toBeUndefined()
    expect(result.receipt).toBeUndefined()
    expect(state).toEqual(before)
  })

  it('does not partially buy affordable articles when the total exceeds the wallet', () => {
    const state = campaign()
    state.giocatore1.monete = 200
    const result = resolveShopPurchase(state, 1, { potion: 1, revive: 1 }, 'Venezia')
    expect(result.ok).toBe(false)
    expect(result.message).toContain('3060')
    expect(result.patch).toBeUndefined()
    expect(state.giocatore1.monete).toBe(200)
  })

  it.each([Number.NaN, Infinity, -1, 2.5, Number.MAX_SAFE_INTEGER + 1])('rejects an invalid wallet %s', (balance) => {
    const state = campaign()
    state.giocatore1.monete = balance
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia').ok).toBe(false)
  })

  it('rejects stock overflow and accepts the exact inventory boundary', () => {
    const state = campaign()
    state.giocatore1.inventario.sacchettino = MAX_ITEM_QUANTITY
    expect(resolveShopPurchase(state, 1, { potion: 1, sacchettino: 1 }, 'Venezia').patch).toBeUndefined()
    state.giocatore1.inventario.sacchettino--
    expect(resolveShopPurchase(state, 1, { sacchettino: 1 }, 'Venezia').patch?.giocatore1?.inventario.sacchettino).toBe(MAX_ITEM_QUANTITY)
  })

  it('checks actor, real position, city scene and interaction budget', () => {
    const state = campaign()
    expect(resolveShopPurchase(state, 2, { potion: 1 }, 'Venezia').ok).toBe(false)
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Milano').ok).toBe(false)
    state.posizione1.luogo = 'Milano'
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia').ok).toBe(false)
    state.posizione1.luogo = 'Venezia'
    state.posizione1.mappaId = 'Venezia'
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia').ok).toBe(false)
    state.posizione1.mappaId = 'mappa-principale'
    state.scenaCorrente.scena = 'mappa-principale'
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia').ok).toBe(false)
    state.scenaCorrente.scena = 'citta'
    for (const actions of [-1, 3, .5, Number.NaN]) {
      state.turnoOverworld.azioniRimaste = actions
      expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia').ok).toBe(false)
    }
  })

  it('does not allow purchasing during a battle or pending configured encounter', () => {
    const state = campaign()
    state.battaglia = { tipo: 'Selvatico', pokemonA: state.giocatore1.squadra[0], pokemonB: state.giocatore2.squadra[0], hpMaxA: 12, hpMaxB: 12, turnoCorrente: 'A', luogoRitorno: 'Venezia', log: [], evoluzioneInAttesa: null }
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia').ok).toBe(false)
    state.battaglia = null
    state.interactionProgress = { pendingBattle: {} as NonNullable<NonNullable<ShopRuntimeState['interactionProgress']>['pendingBattle']> }
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Venezia').ok).toBe(false)
  })

  it('offers shops only in known cities and requires a starter', () => {
    expect(hasArkaStore('Venezia')).toBe(true)
    expect(hasArkaStore('Roma')).toBe(true)
    expect(hasArkaStore('Percorso_1')).toBe(false)
    expect(hasArkaStore('Percorso_15')).toBe(false)
    expect(hasArkaStore('Città inventata')).toBe(false)
    const state = campaign()
    expect(resolveShopPurchase(state, 1, { potion: 1 }, 'Percorso_15').ok).toBe(false)
    state.giocatore1.squadra = []
    expect(shopAvailabilityMessage(state, 1, 'Venezia')).toContain('starter')
  })
})

describe('catalogo e inventario Arkastore', () => {
  it('has one positive integer price and unique identifier per article', () => {
    expect(new Set(SHOP_ITEMS.map((item) => item.id)).size).toBe(SHOP_ITEMS.length)
    expect(SHOP_ITEMS.every((item) => item.price === null || (Number.isInteger(item.price) && item.price > 0))).toBe(true)
    expect(SHOP_ITEMS.filter((item) => item.price === null).map((item) => item.id)).toEqual(['masterball', 'special-scent', 'volantino', 'volantino-consegnato',
      'abbonamento-spostamenti', 'verbale-bicicletta', 'verbale-monopattino', 'cornetto-capobranco', 'maglia-lazio', 'libro-chrollo', 'biglietto-traghetto', 'sfida-poggio'])
    expect(shopCartTotal({ potion: 2, awakening: 3 })).toBe(420)
  })

  it('sells each article from its Database city onward and refuses items not sold here', () => {
    expect(shopItemsAt('Venezia').map((item) => item.id)).toEqual(['potion', 'revive', 'sacchettino'])
    expect(shopItemsAt('Piacenza').map((item) => item.id)).toContain('antidote')
    expect(shopItemsAt('Torino').map((item) => item.id)).toEqual(expect.arrayContaining(['full-heal', 'mega-sacchettino', 'boost-speed', 'bicycle']))
    expect(shopItemsAt('Roma').some((item) => item.id === 'masterball')).toBe(false)
    expect(resolveShopPurchase(campaign(), 1, { antidote: 1 }, 'Venezia').message).toContain('non è in vendita')
    const rich = campaign(); rich.giocatore1.monete = 300000
    expect(isKeyItem('bicycle')).toBe(true)
  })

  it('preserves known items and existing Masterballs when normalizing portable saves', () => {
    expect(normalizeShopInventory({ masterball: 7, potion: 2, 'super-potion': 1, revive: 3, antidote: 4, 'paralysis-heal': 2, awakening: 8 })).toEqual({ masterball: 7, potion: 2, 'super-potion': 1, revive: 3, antidote: 4, 'paralysis-heal': 2, awakening: 8 })
    expect(normalizeShopInventory({ masterball: 0 })).toEqual({ masterball: 0 })
    expect(normalizeShopInventory(undefined)).toEqual({})
  })

  it('recovers quantities within bounds and reports corrupt entries without granting items', () => {
    const warnings: string[] = []
    expect(normalizeShopInventory({ masterball: MAX_ITEM_QUANTITY + 10, potion: 1.9, revive: -1, antidote: Number.NaN, awakening: '3', mystery: 1 }, (message) => warnings.push(message))).toEqual({ masterball: MAX_ITEM_QUANTITY, potion: 1, revive: 0 })
    expect(warnings).toHaveLength(6)
    expect(normalizeShopInventory([])).toEqual({})
    expect(normalizeShopInventory({ masterball: -4 })).toEqual({ masterball: 0 })
  })
})
