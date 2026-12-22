import { simulateBattle } from '@/balance/battleSimulator'
import { restoreBattleCheckpoint } from '@/components/battle/battleCheckpoint'
import { getLocalMap } from '@/data/localMaps'
import { builtInExits } from '@/data/localMapExits'
import { isOpeningLaboratoryReady, isOpeningPhase, OPENING_LABORATORY_NODE } from '@/data/openingTown'
import { isRouteLocation } from '@/data/routeLocation'
import { tentaCatturaSacchettino } from '@/engine/battleEngine'
import { getLocalMapNode, getLocalShortestRoute } from '@/engine/localMapMovement'
import { applyLocalRoadBlocks, localRoadBlocks } from '@/engine/roadBlocks'
import { esperienzaDaCattura } from '@/engine/sharedExperience'
import { canJoinTeam } from '@/engine/teamLevelCap'
import { useInteractionStore } from '@/interactions/interactionStore'
import { entryNodeFor, resolveLocalExit, type ExitsOf } from '@/interactions/localExit'
import { mapPointOverrides, usePointNameStore } from '@/interactions/pointNameStore'
import { roadBlockContextFor } from '@/interactions/roadBlockRuntime'
import { interactionRequirementMessage, interactionVisibleOnMap, isInteractionComplete } from '@/interactions/runtime'
import { interactionTrigger } from '@/interactions/types'
import { CAPTURE_ITEM_IDS, getShopItem, type CaptureItemId } from '@/shop/catalog'
import { haSpazioPokemon, useGameStore, type GameState } from '@/store/gameStore'
import type { PokemonIstanza } from '@/types'

const exitsOf: ExitsOf = map => mapPointOverrides(usePointNameStore.getState(), map.id, builtInExits(map)).exits
type Read = () => GameState

export function cpuPending(s: GameState) {
  return !!s.soloSprite && !s.battaglia && !s.challengeContext && s.turnoOverworld.giocatoreAttivo === 2
    && ['citta', 'percorso', 'mappa-principale'].includes(s.scenaCorrente.scena)
}

function resolveCpuBattle(read: Read, rng: () => number) {
  const state = read(), battle = state.battaglia!
  if (battle.duello || battle.leagueBattle || state.giocatoreAttivo !== 2) throw Error('Sfida non automatizzabile')
  const before = state.giocatore2.squadra
  const bag = CAPTURE_ITEM_IDS.find(id => (state.giocatore2.inventario[id] ?? 0) > 0)
  let attempted = false
  let caught: { target: PokemonIstanza; bag: CaptureItemId } | undefined
  function capture(target: PokemonIstanza) {
    if (attempted || !bag || battle.tipo !== 'Selvatico' || battle.catturaVietata || !haSpazioPokemon(state.giocatore2, target)) return
    const effect = getShopItem(bag)?.effect
    if (effect?.kind !== 'capture') return
    attempted = true
    if (!tentaCatturaSacchettino(target, effect.tier, rng).riuscita) {
      if (!state.spendiOggetto(2, bag)) throw Error('Sacchettino non disponibile')
      return false
    }
    caught = { target, bag }
    return true
  }
  const result = simulateBattle(battle.squadraA ?? [battle.pokemonA], battle.squadraB ?? [battle.pokemonB], rng, capture, battle.turnoCorrente)
  const outcome = result.winner === 'A' ? 'vittoria' : 'sconfitta'
  const checkpoint = { ...restoreBattleCheckpoint(battle), phase: 'ended' as const, openingComplete: true, outcome } as const
  const active = result.teamA.find(p => p.hp > 0) ?? result.teamA[0]
  if (caught) {
    const { target, bag } = caught
    const { squadra } = esperienzaDaCattura(result.teamA, active.istanzaId, target, canJoinTeam(before, target))
    if (!state.concludiCattura(2, target, { checkpoint, squadraA: squadra, pokemonA: squadra.find(p => p.istanzaId === active.istanzaId)! }, bag))
      throw Error('Cattura non salvata')
  } else state.aggiornaBattaglia({ checkpoint, squadraA: result.teamA, pokemonA: active })
  const end = read().concludiBattaglia(outcome)
  if (!end.ok) throw Error(end.message)
  const gains = read().giocatore2.squadra.filter(p => before.some(old => old.istanzaId === p.istanzaId && old.livello < p.livello))
  const opponent = state.interactionProgress.pendingBattle?.title
  const name = battle.allenatoreId && opponent ? opponent : battle.pokemonB.nome
  return [caught ? 'Ha catturato ' + caught.target.nome : (outcome === 'vittoria' ? 'Ha vinto contro ' : 'Ha perso contro ') + name,
    ...gains.map(p => p.nome + ' Lv. ' + p.livello)].join(' · ')
}

function step(read: Read, rng: () => number, summary: string[], battleIds: Set<string>) {
  const state = read(), { interactions, roadBlocks } = useInteractionStore.getState()
  const map = getLocalMap(state.posizione2.luogo ?? '')
  if (!map) return false
  const id = map.id
  const from = getLocalMapNode(map, state.posizioniLocali2[id]).id
  const open = applyLocalRoadBlocks(map, localRoadBlocks(roadBlocks, roadBlockContextFor(state, 2), id), from)
  const route = (to: string) => getLocalShortestRoute(open, from, to)
  const move = (path: string[]) => path.length > 1 && state.muoviAvatarMappaLocale(2, id, path[1])
  if (isOpeningPhase(state)) return move(route(OPENING_LABORATORY_NODE))

  const available = interactions.filter(entry => entry.mapId === id && entry.enabled && interactionTrigger(entry) === 'interact'
    && interactionVisibleOnMap(entry, state.interactionProgress, 2) && !isInteractionComplete(state.interactionProgress, entry, 2))
  // Lascia al giocatore il comando di sfida sui punti condivisi.
  const meeting = available.find(entry => entry.action.kind === 'duel' && state.posizione1.luogo === id && state.posizioniLocali1[id] === entry.nodeId)
  if (meeting && route(meeting.nodeId).length) return move(route(meeting.nodeId))

  // Prima di una rivincita cerca un altro avversario o un percorso inesplorato.
  const log = state.interactionProgress.log2
  const tried = new Set(log.filter(row => row.mapId === id).map(row => row.interactionId))
  const last = log.slice(-1)[0]?.interactionId
  const exits = Object.entries(exitsOf(map)).map(([node, place]) => ({ node, place, path: route(node) }))
    .filter(exit => exit.path.length && getLocalMap(exit.place))
    .sort((a, b) => Number(!!state.posizioniLocali2[a.place]) - Number(!!state.posizioniLocali2[b.place]) || a.path.length - b.path.length)
  function leave(unvisited: boolean) {
    for (const { node, path, place } of exits) {
      if (unvisited && state.posizioniLocali2[place]) continue
      const atExit = { ...state, posizioniLocali2: { ...state.posizioniLocali2, [id]: node } }
      const exit = resolveLocalExit(atExit, 2, exitsOf, roadBlocks, interactions)
      if (!exit.ok || !exit.patch) continue
      if (path.length > 1) return move(path)
      return state.aggiornaStato(exit.patch)
    }
    return false
  }
  const price = getShopItem('sacchettino')?.price ?? Infinity
  const restock = !CAPTURE_ITEM_IDS.some(item => state.giocatore2.inventario[item])
    && state.giocatore2.monete >= price
  const targets = available.filter(({ action }) => action.kind === 'trainer' ? !state.giocatore2.allenatoriSconfitti.has(action.trainerId)
    : action.kind === 'bush' ? !state.giocatore2.cespugliVisitati.has(id + ':' + action.bush) : action.kind === 'encounter' || (restock && action.kind === 'shop'))
    .filter(entry => !interactionRequirementMessage(state, entry, 2))
    .map(entry => ({ entry, path: route(entry.nodeId) })).filter(t => t.path.length)
    .sort((a, b) => Number(tried.has(a.entry.id)) - Number(tried.has(b.entry.id))
      || Number(a.entry.id === last) - Number(b.entry.id === last) || a.path.length - b.path.length)
  for (const { entry, path } of targets) {
    if (tried.has(entry.id) && leave(true)) return true
    if (path.length > 1) {
      if (move(path)) return true
    } else if (!state.turnoOverworld.interazioneUsata) {
      if (entry.action.kind === 'shop') {
        state.vaiAScena('citta', { luogo: id })
        if (!state.eseguiInterazioneConfigurata(2, entry.id).ok) continue
        const quantity = Math.min(3, Math.floor(state.giocatore2.monete / price))
        const purchase = state.acquistaOggetti(2, { sacchettino: quantity }, id, entry.id)
        summary.push(purchase.ok
          ? 'Ha comprato ' + quantity + (quantity === 1 ? ' sacchettino' : ' sacchettini') + ' all’Arkastore.'
          : 'È entrata all’Arkastore senza fare acquisti.')
        state.chiudiArkastore(2)
        return true
      }
      if (!state.eseguiInterazioneConfigurata(2, entry.id).ok) continue
      if (read().battaglia) {
        battleIds.add(entry.id)
        summary.push(resolveCpuBattle(read, rng))
      } else summary.push(entry.title)
      return true
    }
  }

  return leave(false)
}

/** Un solo salvataggio e nessuna scena intermedia, anche al ripristino di un turno CPU. */
export function playCpuTurn(rng = Math.random) {
  const state = useGameStore.getState()
  if (!cpuPending(state)) return null
  const summary: string[] = []
  const battleIds = new Set<string>()
  const written = state.eseguiTransazione(read => {
    state.aggiornaStato({ giocatoreAttivo: 2 })
    const place = state.posizione2.luogo
    if (place && getLocalMap(place)) {
      read().apriMappaLocale(2, place, entryNodeFor(read(), 2, place, useInteractionStore.getState().roadBlocks))
    }
    for (let i = 0; i < state.turnoOverworld.azioniRimaste; i++) {
      const turn = read().turnoOverworld
      if (turn.giocatoreAttivo !== 2 || !turn.azioniRimaste || !step(read, rng, summary, battleIds)) break
      if (isOpeningLaboratoryReady(read())) break
    }
    // Gli eventi all'arrivo, alla cattura e dopo la vittoria entrano nel diario
    // anche quando il movimento attraversa un'uscita senza aprire la scena.
    const previousLog = new Set(state.interactionProgress.log2)
    for (const row of read().interactionProgress.log2) {
      if (!previousLog.has(row) && !battleIds.has(row.interactionId)) {
        summary.push(row.title)
      }
    }
    const change = read().giocatore2.monete - state.giocatore2.monete
    if (change) summary.push((change > 0 ? '+' : '−') + Math.abs(change) + ' monete')
    read().aggiornaStato({ avvisoInterazione: state.avvisoInterazione, avvisoFusione: state.avvisoFusione } as Partial<GameState>)
    if (isOpeningLaboratoryReady(read())) { read().entraNelLaboratorioIniziale(); return }
    if (read().turnoOverworld.giocatoreAttivo === 2) read().passaTurnoOverworld()
    else read().aggiornaStato({ giocatoreAttivo: 1 })
    if (read().turnoOverworld.giocatoreAttivo !== 1) throw Error('Passaggio di turno non riuscito')
    const home = state.posizione1.luogo
    if (home && getLocalMap(home) && state.scenaCorrente.scena !== 'mappa-principale') {
      read().apriMappaLocale(1, home, entryNodeFor(read(), 1, home, useInteractionStore.getState().roadBlocks))
      read().vaiAScena(isRouteLocation(home) ? 'percorso' : 'citta', { luogo: home })
    } else read().vaiAScena('mappa-principale')
  })
  if (!written) return null
  return [...new Set(summary)]
}
