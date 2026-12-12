import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getLocalMap } from '@/data/localMaps'
import { ALLENATORI } from '@/data'
import { useGameStore, creaIstanza } from '@/store/gameStore'
import { canTeleport, teleportDestinations } from '@/engine/teleport'
import { resolveItemEffect } from '@/shop/itemEffects'
import { useInteractionStore } from '../interactionStore'
import { emptyDuelRewards, emptyInteractionProgress, FREE_DUEL_ID, freeDuelDefinition, freeDuelId, newInteractionDefinition, type InteractionDefinition } from '../types'
import { interactionVisibleOnMap, recapMessage } from '../runtime'
import { validateCatalog, validateInteraction } from '../schema'
import type { BattleCheckpoint } from '@/types'
import { mergeDocumentContent } from '../builtInCatalog'
import { DOCUMENT_CONTENT } from '../documentCatalog'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) })
})

const map = getLocalMap('Venezia')!
const store = () => useGameStore.getState()
const ended = (outcome: 'vittoria' | 'sconfitta'): BattleCheckpoint => ({ version: 1, initialPriority: 'A', actedThisRound: [], phase: 'ended', openingComplete: true, outcome, evolutions: [], rivalMessages: [] })

function entry(id: string, patch: Partial<InteractionDefinition> = {}): InteractionDefinition {
  return { ...newInteractionDefinition(map.id, map.startNode, id), title: `Prova ${id}`, ...patch }
}
function save(definition: InteractionDefinition) {
  expect(useInteractionStore.getState().saveInteraction(definition)).toBeNull()
}
function finish(outcome: 'vittoria' | 'sconfitta') {
  store().aggiornaBattaglia({ checkpoint: ended(outcome) })
  return store().concludiBattaglia(outcome)
}

describe('meccanismi del documento (1° dicembre 2026)', () => {
  beforeEach(() => {
    store().reset()
    const state = store()
    useGameStore.setState({
      giocatore1: { ...state.giocatore1, nome: 'Maggi', monete: 300, squadra: [creaIstanza(1, 5)!] },
      giocatore2: { ...state.giocatore2, nome: 'Melia', monete: 100, squadra: [creaIstanza(5, 5)!] },
      posizione1: { mappaId: 'mappa-principale', luogo: map.id, x: 0, y: 0, direzione: 'S' },
      posizione2: { mappaId: 'mappa-principale', luogo: map.id, x: 0, y: 0, direzione: 'S' },
      posizioniLocali1: { [map.id]: map.startNode }, posizioniLocali2: { [map.id]: map.startNode },
      giocatoreAttivo: 1, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 },
      scenaCorrente: { scena: 'citta', payload: { luogo: map.id } },
      interactionProgress: emptyInteractionProgress(),
    })
    useInteractionStore.setState({ interactions: [], roadBlocks: [] })
  })

  it('la sfida libera richiede l’altro giocatore sul pallino; il vincitore prende le monete dello sconfitto', () => {
    useGameStore.setState({ posizioniLocali2: { [map.id]: 'n1' } })
    expect(store().sfidaGiocatore(1)).toMatchObject({ ok: false, message: 'Serve anche l’altro giocatore su questo pallino.' })
    useGameStore.setState({ posizioniLocali2: { [map.id]: map.startNode } })
    expect(store().sfidaGiocatore(1).ok).toBe(true)
    const battle = store().battaglia!
    expect(battle.tipo).toBe('PVP')
    expect(battle.duello).toEqual({ sfidante: 1, avversario: 2, origini: [store().giocatore2.squadra[0].istanzaId] })
    expect(battle.squadraB?.[0].specieId).toBe(5)
    expect(store().turnoOverworld).toMatchObject({ giocatoreAttivo: 1, azioniRimaste: 1, interazioneUsata: true })
    expect(finish('vittoria').ok).toBe(true)
    // 8 dicembre 2026: il vincitore prende fino a 200 monete dallo sconfitto (Melia ne ha solo 100).
    expect(store().giocatore1.monete).toBe(400)
    expect(store().giocatore2.monete).toBe(0)
    expect(store().giocatore2.squadra[0].istanzaId).toBe(useGameStore.getState().giocatore2.squadra[0].istanzaId)
    expect(store().interactionProgress.completed1).toEqual([])
    expect(store().interactionProgress.log2.slice(-1)[0]?.message).toBe('Maggi vince la sfida.')
    // 7 dicembre 2026: una sola sfida fra i giocatori per mappa locale, per tutta la partita.
    expect(store().interactionProgress.completedShared).toContain(freeDuelId(map.id))
    useGameStore.setState({ giocatoreAttivo: 2, turnoOverworld: { giocatoreAttivo: 2, azioniRimaste: 2 } })
    expect(store().sfidaGiocatore(2)).toMatchObject({ ok: false, message: expect.stringContaining('una sola per mappa') })
  })

  it('nella sfida fra i giocatori anche lo sfidato tiene i livelli guadagnati (8 dicembre 2026)', () => {
    const original = store().giocatore2.squadra[0]
    expect(store().sfidaGiocatore(1).ok).toBe(true)
    const battle = store().battaglia!
    const grown = { ...battle.squadraB![0], livello: 7, hp: 3 }
    store().aggiornaBattaglia({ squadraB: [grown], pokemonB: grown, pokemonA: { ...battle.pokemonA, hp: 0 }, squadraA: [{ ...battle.squadraA![0], hp: 0 }] })
    expect(finish('sconfitta').ok).toBe(true)
    const after = store().giocatore2.squadra[0]
    expect(after.istanzaId).toBe(original.istanzaId)
    expect(after.livello).toBe(7)
    expect(after.hp).toBeGreaterThan(original.hp)
  })

  it('l’id della sfida libera è riservato nel catalogo', () => {
    const duel = freeDuelDefinition(map.id, map.startNode)
    expect(validateInteraction(duel)).toBeNull()
    expect(validateCatalog({ version: 1, interactions: [duel] }).error).toContain(FREE_DUEL_ID)
  })

  it('una sfida con premi paga ruolo ed esito a entrambi, comunque finisca, una volta', () => {
    const rewards = { ...emptyDuelRewards(), challenger: { coins: 0, items: { bicycle: 1 } }, opponent: { coins: 0, items: { scooter: 1 } }, winner: { coins: 50, items: {} } }
    save(entry('fontana', { scope: 'shared', action: { kind: 'duel', rewards } }))
    expect(store().eseguiInterazioneConfigurata(1, 'fontana').ok).toBe(true)
    expect(finish('sconfitta').ok).toBe(true)
    expect(store().giocatore1.inventario.bicycle).toBe(1)
    expect(store().giocatore2.inventario.scooter).toBe(1)
    // 8 dicembre 2026: oltre al premio del vincitore (50), lo sconfitto paga 200 monete.
    expect(store().giocatore2.monete).toBe(350)
    expect(store().giocatore1.monete).toBe(100)
    expect(store().interactionProgress.completedShared).toContain('fontana')
    useGameStore.setState({ giocatoreAttivo: 1, turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 }, scenaCorrente: { scena: 'citta', payload: { luogo: map.id } } })
    expect(store().eseguiInterazioneConfigurata(1, 'fontana')).toMatchObject({ ok: false })
  })

  it('una sfida ripetibile non può assegnare premi', () => {
    expect(validateInteraction(entry('x', { repeatable: true, action: { kind: 'duel', rewards: { ...emptyDuelRewards(), winner: { coins: 10, items: {} } } } }))).toContain('ripetibile')
  })

  it('gli allenatori tirchi tolgono monete alla vincita normale', () => {
    const trainer = ALLENATORI.find((item) => item.tipo === 'NPC' && getLocalMap(item.luogo))!
    const trainerMap = getLocalMap(trainer.luogo)!
    useGameStore.setState({ posizione1: { ...store().posizione1, luogo: trainerMap.id }, posizioniLocali1: { [trainerMap.id]: trainerMap.startNode } })
    save({ ...entry('tirchio'), mapId: trainerMap.id, nodeId: trainerMap.startNode, action: { kind: 'trainer', trainerId: trainer.id, coins: { win: -200, loss: 0 } } })
    expect(store().eseguiInterazioneConfigurata(1, 'tirchio').ok).toBe(true)
    expect(finish('vittoria').ok).toBe(true)
    // 7 dicembre 2026: il guadagno ordinario viene dal Database.
    expect(store().giocatore1.monete).toBe(Math.max(0, 300 + (trainer.guadagno ?? 200) - 200))
    expect(store().giocatore1.allenatoriSconfitti.has(trainer.id)).toBe(true)
  })

  it.each([
    ['sconfitta', { bicycle: 1 }, []],
    ['vittoria', {}, []],
    ['vittoria', { bicycle: 1 }, ['bicicletta']],
    ['vittoria', { scooter: 1 }, ['monopattino']],
    ['vittoria', { bicycle: 1, scooter: 1 }, ['bicicletta', 'monopattino']],
  ] as const)('Foggia, %s con %o mostra solo le missioni dei mezzi rubati', (result, inventario, stolen) => {
    const interactions = DOCUMENT_CONTENT.interactions.filter((entry) => entry.mapId === 'Foggia')
    useInteractionStore.setState({ interactions })
    useGameStore.setState({
      posizione1: { ...store().posizione1, luogo: 'Foggia' }, posizioniLocali1: { Foggia: 'n41' },
      scenaCorrente: { scena: 'citta', payload: { luogo: 'Foggia' } },
      giocatore1: { ...store().giocatore1, inventario },
    })
    function checkVisible(vehicles: readonly string[]) {
      for (const actor of [1, 2] as const) {
        const visible = interactions.filter((entry) => interactionVisibleOnMap(entry, store().interactionProgress, actor))
        expect(visible.filter((entry) => entry.nodeId === 'n15').map((entry) => entry.id))
          .toEqual([...vehicles.map((vehicle) => `doc-foggia-denuncia-${vehicle}`), 'doc-foggia-questura'])
        expect(visible.map((entry) => entry.id).filter((id) => id.startsWith('doc-foggia-recupero-')))
          .toEqual(vehicles.map((vehicle) => `doc-foggia-recupero-${vehicle}`))
      }
    }
    checkVisible([])
    expect(store().eseguiInterazioneConfigurata(1, 'doc-foggia-palestra').ok).toBe(true)
    expect(finish(result).ok).toBe(true)
    checkVisible(stolen)
  })

  it('dopo una vittoria sul pallino scatta il furto del mezzo, una volta per la partita', () => {
    useGameStore.setState({ giocatore1: { ...store().giocatore1, inventario: { bicycle: 1 } } })
    save(entry('palestra', { action: { kind: 'encounter', speciesId: 20, level: 5 } }))
    save(entry('furto', { trigger: 'victory', scope: 'shared', requirements: { ...entry('a').requirements, items: { bicycle: 1 } },
      action: { kind: 'penalty', loss: { coins: 0, coinsPercent: 0, items: { bicycle: 1 } } }, reward: { coins: 0, items: { 'verbale-bicicletta': 1 } } }))
    expect(store().eseguiInterazioneConfigurata(1, 'furto')).toMatchObject({ ok: false })
    expect(store().eseguiInterazioneConfigurata(1, 'palestra').ok).toBe(true)
    expect(finish('vittoria').ok).toBe(true)
    expect(store().giocatore1.inventario.bicycle).toBe(0)
    expect(store().giocatore1.inventario['verbale-bicicletta']).toBe(1)
    expect(store().avvisoInterazione?.[0]).toMatchObject({ playerId: 1, title: 'Prova furto' })
    expect(store().interactionProgress.completedShared).toContain('furto')
  })

  it('due sconfitte contro un capopalestra chiudono la palestra per quel giocatore (6 dicembre 2026)', () => {
    const gym = ALLENATORI.find((trainer) => trainer.tipo === 'Capopalestra')!
    save(entry('palestra', { action: { kind: 'trainer', trainerId: gym.id } }))
    for (let attempt = 0; attempt < 2; attempt++) {
      useGameStore.setState({ turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 }, giocatoreAttivo: 1 })
      expect(store().eseguiInterazioneConfigurata(1, 'palestra').ok).toBe(true)
      expect(finish('sconfitta').ok).toBe(true)
      useGameStore.setState({ scenaCorrente: { scena: 'citta', payload: { luogo: map.id } } })
    }
    expect(store().giocatore1.sconfittePalestra).toEqual({ [gym.id]: 2 })
    useGameStore.setState({ turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 }, giocatoreAttivo: 1 })
    expect(store().eseguiInterazioneConfigurata(1, 'palestra')).toMatchObject({ ok: false, message: 'Hai già usato i due tentativi per la medaglia di questa palestra.' })
    // La God Mode azzera i tentativi.
    expect(store().godMode(1, { sconfittePalestra: {} }).ok).toBe(true)
    expect(store().eseguiInterazioneConfigurata(1, 'palestra').ok).toBe(true)
  })

  it('la God Mode porta un giocatore su un pallino di un altro luogo', () => {
    const milano = getLocalMap('Milano')!
    const node = milano.nodes[3].id
    expect(store().godModeTeleport(1, 'Milano', node).ok).toBe(true)
    expect(store().posizione1.luogo).toBe('Milano')
    expect(store().posizioniLocali1.Milano).toBe(node)
    expect(store().scenaCorrente).toEqual({ scena: 'citta', payload: { luogo: 'Milano' } })
    expect(store().godModeTeleport(2, 'Milano', 'n-inesistente').ok).toBe(false)
  })

  it('un selvatico con l’identificatore di una creatura posseduta riceve un nuovo identificatore alla cattura', () => {
    // Cespuglio riesplorato col Profumo speciale (6 dicembre 2026): prima la battaglia non si chiudeva più.
    const first = { ...creaIstanza(20, 5)!, istanzaId: 'interaction-cespuglio-1' }
    useGameStore.setState({ giocatore1: { ...store().giocatore1, squadra: [...store().giocatore1.squadra, first] } })
    const wild = { ...creaIstanza(20, 5)!, istanzaId: 'interaction-cespuglio-1' }
    useGameStore.setState({ battaglia: { tipo: 'Selvatico', pokemonA: store().giocatore1.squadra[0], pokemonB: wild, squadraA: store().giocatore1.squadra, hpMaxA: 12, hpMaxB: 12,
      turnoCorrente: 'A', luogoRitorno: map.id, log: [], evoluzioneInAttesa: null }, scenaCorrente: { scena: 'battaglia' } })
    expect(store().concludiCattura(1, wild, { checkpoint: ended('vittoria') })).toBe(true)
    const ids = store().giocatore1.squadra.map((pokemon) => pokemon.istanzaId)
    expect(new Set(ids).size).toBe(3)
    expect(ids[2]).toBe('interaction-cespuglio-1-2')
    expect(store().concludiBattaglia('vittoria').ok).toBe(true)
  })

  it('la cattura di una specie indicata fa partire l’evento condiviso una sola volta', () => {
    save(entry('gara', { trigger: 'capture', scope: 'shared', captureSpecies: [131], reward: { coins: 1500, items: {} } }))
    const wild = (specieId: number) => {
      const pokemon = creaIstanza(specieId, 5)!
      useGameStore.setState({ battaglia: { tipo: 'Selvatico', pokemonA: store().giocatore1.squadra[0], pokemonB: pokemon, hpMaxA: 12, hpMaxB: 12,
        turnoCorrente: 'A', luogoRitorno: map.id, log: [], evoluzioneInAttesa: null } })
      return pokemon
    }
    const first = wild(20)
    expect(store().concludiCattura(1, first, { checkpoint: ended('vittoria') })).toBe(true)
    expect(store().giocatore1.monete).toBe(300)
    const fusion = wild(131)
    expect(store().concludiCattura(1, fusion, { checkpoint: ended('vittoria') })).toBe(true)
    expect(store().giocatore1.monete).toBe(1800)
    expect(store().avvisoInterazione?.slice(-1)[0]).toMatchObject({ playerId: 1, title: 'Prova gara' })
    const again = wild(131)
    expect(store().concludiCattura(1, again, { checkpoint: ended('vittoria') })).toBe(true)
    expect(store().giocatore1.monete).toBe(1800)
  })

  it('l’evento alla cattura richiede le specie e non si lancia a mano', () => {
    expect(validateInteraction(entry('c', { trigger: 'capture' }))).not.toBeNull()
    save(entry('c', { trigger: 'capture', captureSpecies: [131] }))
    expect(store().eseguiInterazioneConfigurata(1, 'c')).toMatchObject({ ok: false })
  })

  it('il Gran Recap riassume la gara dei due giocatori', () => {
    save(entry('recap', { repeatable: true, action: { kind: 'recap' }, reward: { coins: 0, items: {} } }))
    const result = store().eseguiInterazioneConfigurata(1, 'recap')
    expect(result.ok).toBe(true)
    expect(result.message).toContain('Maggi: 0 medaglie')
    expect(recapMessage(store())).toContain('Melia: 0 medaglie, 0 allenatori battuti, 1 Arkamon')
  })

  it('il Teletrasporto porta in un luogo già visitato per un movimento', () => {
    useGameStore.setState({ posizioniLocali1: { [map.id]: map.startNode, Percorso_1: 'n1', Pordenone: 'n1', Lega_Roma: 'n1' } })
    expect(teleportDestinations(store().giocatore1, store().posizione1, store().posizioniLocali1)).toEqual([])
    expect(store().teletrasporta(1, 'Percorso_1')).toBe(false)
    useGameStore.setState({ giocatore1: { ...store().giocatore1, inventario: { 'abbonamento-spostamenti': 1 } } })
    expect(teleportDestinations(store().giocatore1, store().posizione1, store().posizioniLocali1)).toEqual(['Percorso_1'])
    expect(canTeleport(store().giocatore1, store().posizione1, store().posizioniLocali1, 'Roma')).toBe(false)
    expect(store().teletrasporta(1, 'Percorso_1')).toBe(true)
    expect(store().posizione1.luogo).toBe('Percorso_1')
    expect(store().turnoOverworld.azioniRimaste).toBe(1)
    expect(store().giocatore1.inventario['abbonamento-spostamenti']).toBe(1)
  })

  it('il Cornetto del Capobranco cura HP e status insieme', () => {
    const pokemon = { ...creaIstanza(1, 20)!, hp: 3, stato: { tipo: 'Avvelenato' as const, turniRimanenti: 1 } }
    const result = resolveItemEffect(pokemon, 'cornetto-capobranco')
    expect(result.ok).toBe(true)
    expect(result.pokemon?.stato).toBeUndefined()
    expect(result.pokemon?.hp).toBeGreaterThan(3)
  })

  it('la revisione 3 aggiorna le voci della revisione 2 solo se la regia non le ha toccate', () => {
    const mauro = DOCUMENT_CONTENT.updates.find((update) => update.before.id === 'doc-percorso-5-mauro')!
    expect(mauro.after.action).toMatchObject({ kind: 'trainer', coins: { win: -200, loss: 0 } })
    const edited = { ...mauro.before, title: 'Mauro della regia' }
    const untouched = mergeDocumentContent({ interactions: [structuredClone(mauro.before)], roadBlocks: [] }, DOCUMENT_CONTENT)
    expect(untouched.interactions.find((entry) => entry.id === mauro.before.id)).toEqual(mauro.after)
    const kept = mergeDocumentContent({ interactions: [edited], roadBlocks: [] }, DOCUMENT_CONTENT)
    expect(kept.interactions.find((entry) => entry.id === mauro.before.id)).toEqual(edited)
    expect(DOCUMENT_CONTENT.interactions.some((entry) => entry.id === 'doc-percorso-10-gara-fusioni' && entry.trigger === 'capture')).toBe(true)
  })

  it('le revisioni 4 e 5 tolgono il gruppo dei sei, salvo modifiche della regia, e lasciano gli individui', () => {
    const removed = DOCUMENT_CONTENT.removals ?? []
    // 8 dicembre 2026: anche la telefonata della gara del Prof. lascia il Percorso 10.
    expect(removed.map((entry) => entry.mapId).sort()).toEqual(['Percorso_1', 'Percorso_10', 'Percorso_10', 'Percorso_12', 'Percorso_13', 'Percorso_14', 'Percorso_2', 'Percorso_4', 'Percorso_5', 'Percorso_6', 'Percorso_7', 'Percorso_9'])
    expect(DOCUMENT_CONTENT.interactions.some((entry) => /sinistri/i.test(`${entry.id} ${entry.title} ${entry.dialogue}`))).toBe(false)
    const individuals = ['percorso-4-zeccarossa', 'percorso-5-six', 'percorso-10-juddepi', 'percorso-12-ggino', 'percorso-14-vincent', 'percorso-2-aut']
    for (const id of individuals) expect(DOCUMENT_CONTENT.interactions.some((entry) => entry.id === `doc-${id}`), id).toBe(true)
    const edited = { ...removed[1], title: 'Versione della regia' }
    const merged = mergeDocumentContent({ interactions: [structuredClone(removed[0]), edited], roadBlocks: [] }, DOCUMENT_CONTENT)
    expect(merged.interactions.some((entry) => entry.id === removed[0].id)).toBe(false)
    expect(merged.interactions.find((entry) => entry.id === edited.id)).toEqual(edited)
  })

  it('allo Stadio di Pescara ci sono i personaggi davanti ai tornelli', () => {
    const titles = DOCUMENT_CONTENT.interactions.filter((entry) => entry.mapId === 'Pescara').map((entry) => entry.title)
    expect(titles).toEqual(expect.arrayContaining(['I Fan (Blink)', 'The Man', 'W4kk0', 'Il Bagarino sospetto', 'Stadio · Fuori ai cancelli']))
  })
})
