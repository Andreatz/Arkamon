import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DOCUMENT_CONTENT } from '@/interactions/documentCatalog'
import { seededRng } from '@/balance/battleSimulator'
import { useGameStore } from '@/store/gameStore'
import { useInteractionStore } from '@/interactions/interactionStore'
import { newInteractionDefinition } from '@/interactions/types'
import { normalizeGameSave, serializeGameState } from '@/save/gamePersistence'
import { cpuPending, playCpuTurn } from './cpuTurn'

vi.hoisted(() => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  })
})

const store = () => useGameStore.getState()

function opening() {
  store().aggiornaStato({ soloSprite: 2 })
  store().avviaAperturaPordenone()
  for (const point of ['n3', 'n5']) expect(store().muoviAvatarMappaLocale(1, 'Pordenone', point)).toBe(true)
  store().passaTurnoMappaLocale()
  expect(playCpuTurn()).toEqual([])
  expect(store().posizioniLocali2.Pordenone).toBe('n5')
  expect(store().scenaCorrente.scena).toBe('laboratorio')
  store().scegliStarter(1)
  store().scegliStarter(5)
  expect(store().avviaSfidaIniziale().ok).toBe(true)
}

describe('campagna in singolo', () => {
  beforeEach(() => { store().reset() })
  it('conserva il personaggio, lascia visibile il duello e disattiva la CPU nella partita a due', () => {
    opening()
    expect(cpuPending(store())).toBe(false)
    expect(playCpuTurn()).toBeNull()
    expect(store().battaglia?.duello).toMatchObject({ sfidante: 1, avversario: 2 })
    expect(normalizeGameSave(serializeGameState(store())).state.soloSprite).toBe(2)
    store().reset()
    store().avviaAperturaPordenone()
    store().passaTurnoMappaLocale()
    expect(playCpuTurn()).toBeNull()
    expect(store().giocatoreAttivo).toBe(2)
  })
  it('risolve gli incontri della campagna e restituisce sempre il turno a G1', () => {
    opening()
    store().aggiornaBattaglia({ checkpoint: { version: 1, initialPriority: 'A', actedThisRound: [], phase: 'ended', openingComplete: true, outcome: 'vittoria', evolutions: [], rivalMessages: [] } })
    expect(store().concludiBattaglia('vittoria').ok).toBe(true)
    useInteractionStore.getState().applyDocumentContent(DOCUMENT_CONTENT)
    const rng = seededRng(73)
    const outcomes = []
    for (let i = 0; i < 60; i++) {
      store().passaTurnoMappaLocale()
      outcomes.push(playCpuTurn(rng))
      expect(store().giocatoreAttivo).toBe(1)
      expect(store().battaglia).toBeNull()
      expect(store().interactionProgress.pendingBattle).toBeNull()
    }
    expect(store().posizioniLocali2.Percorso_1).toBeTruthy()
    expect(outcomes.join(' ')).toMatch(/vinto|perso|catturato/)
  })
  it('riassume acquisto e spesa anche senza una battaglia', () => {
    opening()
    store().aggiornaBattaglia({ checkpoint: { version: 1, initialPriority: 'A', actedThisRound: [], phase: 'ended', openingComplete: true, outcome: 'vittoria', evolutions: [], rivalMessages: [] } })
    expect(store().concludiBattaglia('vittoria').ok).toBe(true)
    const shop = newInteractionDefinition('Venezia', 'n39', 'cpu-shop')
    shop.action = { kind: 'shop' }
    shop.repeatable = true
    shop.title = 'Arkastore'
    useInteractionStore.setState({ interactions: [shop] })
    const cpu = store().giocatore2
    store().aggiornaStato({
      posizione2: { ...store().posizione2, luogo: 'Venezia' },
      posizioniLocali2: { Venezia: 'n39' },
      giocatore2: { ...cpu, inventario: { ...cpu.inventario, sacchettino: 0 }, monete: 1000 },
    })
    store().passaTurnoMappaLocale()
    const result = playCpuTurn()
    expect(result).toContain('Ha comprato 3 sacchettini all’Arkastore.')
    expect(result).toContain('−' + (1000 - store().giocatore2.monete) + ' monete')
    expect(store().giocatore2.inventario.sacchettino).toBe(3)
    expect(store().giocatoreAttivo).toBe(1)
  })
  it('cattura, scala il sacchettino e restituisce il controllo senza mostrare la battaglia', () => {
    opening()
    store().aggiornaBattaglia({ checkpoint: { version: 1, initialPriority: 'A', actedThisRound: [], phase: 'ended', openingComplete: true, outcome: 'vittoria', evolutions: [], rivalMessages: [] } })
    expect(store().concludiBattaglia('vittoria').ok).toBe(true)
    const wild = newInteractionDefinition('Pordenone', 'n5', 'cpu-wild')
    wild.action = { kind: 'encounter', speciesId: 10, level: 6 }
    wild.title = 'Selvatico'
    useInteractionStore.setState({ interactions: [wild] })
    store().passaTurnoMappaLocale()
    const scenes: string[] = []
    const unsubscribe = useGameStore.subscribe(s => scenes.push(s.scenaCorrente.scena))
    const result = playCpuTurn(() => 0.999)
    unsubscribe()
    expect(scenes).toEqual(['citta'])
    expect(result).toEqual([expect.stringContaining('catturato')])
    expect(store().giocatore2.squadra).toHaveLength(2)
    expect(store().giocatore2.inventario.sacchettino).toBe(0)
    expect(store().turnoOverworld).toMatchObject({ giocatoreAttivo: 1, azioniRimaste: 2 })
    expect(store().battaglia).toBeNull()
    for (let i = 0; i < 4; i++) {
      store().passaTurnoMappaLocale()
      playCpuTurn()
    }
    expect(store().posizione2.luogo).toBe('Venezia')
  })
})
