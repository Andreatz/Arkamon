import { readdirSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'
import { DOCUMENT_CONTENT } from '@/interactions/documentCatalog'
import { InteractionNoticeDialog } from '@/interactions/InteractionNoticeDialog'
import { itemIconId, KitIcon } from '@/player-ui/kit'
import { providedPortraitSource } from '@/player-ui/reference/ProvidedArtwork'
import { SHOP_ITEM_IDS } from '@/shop/catalog'
import type { GameState } from '@/store/gameStore'
import { figureUrl, interactionPortrait, portraitUrl } from '../npcPortraits'
import { placeVignetteUrl } from '../placeVignettes'

const state = vi.hoisted(() => ({ giocatore1: { nome: 'G1' } } as GameState))
vi.mock('@/store/gameStore', () => ({ useGameStore: (select: (s: GameState) => unknown) => select(state) }))

const inbox = 'asset-inbox/lotto-5'
const expected = (prefix: string) => new Set(readdirSync(inbox)
  .filter(name => name.startsWith(prefix) && name.endsWith('.png')).map(name => name.slice(0, -4)))
const interactions = DOCUMENT_CONTENT.interactions

describe('lotto 5', () => {
  it('associa tutti i primi piani alle rispettive specie', () => {
    for (const file of readdirSync(inbox + '/arkamon')) {
      const match = /^arkamon_(\d{3})\.png$/.exec(file)
      if (match) expect(providedPortraitSource(Number(match[1]))).toBe('/ui/reference-png/portrait-' + match[1] + '.webp')
    }
  })

  it('mostra le dieci illustrazioni nella borsa, inclusi i due verbali distinti', () => {
    const icons = {
      volantino: 'volantino', 'volantino-consegnato': 'ricevuta-volantino', 'abbonamento-spostamenti': 'abbonamento',
      'verbale-bicicletta': 'verbale-bicicletta', 'verbale-monopattino': 'verbale-monopattino',
      'cornetto-capobranco': 'cornetto', 'maglia-lazio': 'maglia-lazio', 'libro-chrollo': 'libro-chrollo',
      'biglietto-traghetto': 'biglietto-traghetto', 'sfida-poggio': 'appuntamento-poggio',
    }
    expect(new Set(Object.values(icons).map(name => 'item-' + name))).toEqual(expected('item-'))
    for (const [id, file] of Object.entries(icons)) {
      expect(SHOP_ITEM_IDS).toContain(id)
      expect(renderToStaticMarkup(<KitIcon id={itemIconId(id)} />)).toContain('/ui/game-art/item-' + file + '.webp')
    }
  })

  it('abbina a ciascun NPC una figura trasparente per la mappa e un ritratto per il dialogo', async () => {
    const ids = expected('npc-')
    const assigned = new Set(interactions.map(interactionPortrait))
    expect(ids.size).toBe(11)
    expect(new Set(readdirSync(inbox + '/pupazzetti').filter(name => name.endsWith('.png'))))
      .toEqual(new Set([...ids].map(id => id + '.png')))
    for (const id of ids) {
      expect(assigned.has(id), id).toBe(true)
      expect(portraitUrl(id)).toBe('/ui/npc/' + id + '.webp')
      expect(figureUrl(id)).toBe('/ui/npc-figure/' + id + '.webp')
      const figure = await sharp('public' + figureUrl(id)).metadata()
      expect(figure, id).toMatchObject({ height: 360, hasAlpha: true })
    }
  })

  it('riconosce i passanti di Milano e le commesse di tutte le filiali', () => {
    const portraits = Object.fromEntries(interactions.map(entry => [entry.id, interactionPortrait(entry)]))
    expect(portraits['doc-milano-avviso-1']).toBe('npc-passante-preoccupato')
    expect(portraits['doc-milano-dimi-power-scaling']).toBe('npc-fan-capopalestra')
    expect(portraits['doc-milano-dimi-professore']).toBe('npc-ex-studente')
    for (const entry of interactions) {
      if (/-(negozio-bici|premio-bici|premio-monopattino)$/.test(entry.id)) expect(portraits[entry.id]).toBe('npc-commessa-bici')
      if (entry.title === 'Volantino del negozio') expect(portraits[entry.id]).toBe('npc-cittadino-volantino')
    }
  })

  it('mostra ogni luogo e illustra il furto anche negli avvisi automatici', () => {
    const shown = new Set<string>()
    for (const entry of interactions) {
      if (interactionPortrait(entry)) continue
      const url = placeVignetteUrl(entry.title)
      if (url) shown.add(url)
    }
    expect(shown).toEqual(new Set([...expected('place-')].map(id => '/ui/game-art/' + id + '.webp')))
    for (const title of ['Furto della Bicicletta', 'Furto del Monopattino']) {
      state.avvisoInterazione = [{ playerId: 1, title, message: 'Prova' }]
      expect(renderToStaticMarkup(<InteractionNoticeDialog />)).toContain('/ui/game-art/place-furto.webp')
    }
  })
})
