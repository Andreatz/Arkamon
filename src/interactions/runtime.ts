import { ALLENATORI, getAllenatore, getIncontri, getPokemon, squadraAllenatore } from '@/data'
import { placeLabel } from '@/utils/placeLabel'
import { getLocalMap } from '@/data/localMaps'
import { SECRET_LOCATION_ID, canAccessSecretLocation } from '@/data/secretLocation'
import { calcolaHPMax, determinaIniziativa } from '@/engine/battleEngine'
import { apriNegozio, nuovoTurno, puntoInterazione, puoInteragire, turnoDopoInterazione } from '@/engine/turnoOverworld'
import type { NavigazioneScena, PokemonIstanza, PosizioneAvatar, PosizioniMappeLocali, StatoBattaglia, StatoGiocatore, StatoTurnoOverworld } from '@/types'
import { validateInteraction } from './schema'
import type { InteractionDefinition, InteractionLogEntry, InteractionLoss, InteractionProgress, InteractionResources, InteractionTrigger, PendingInteractionBattle } from './types'
import { ARRIVAL_ACTION_KINDS, interactionTrigger, interactionVisibleTo, isAutomaticTrigger } from './types'
import { takenByOtherPlayer } from '@/engine/trainerExclusivity'
import { GYM_EXHAUSTED_MESSAGE, gymAttemptsExhausted } from '@/engine/gymAttempts'
import { isRouteLocation } from '@/data/routeLocation'
import { getShopItem } from '@/shop/catalog'
import { contentPlaceOf } from '@/data/contentPlace'
import type { OggettoId } from '@/types'
import { isSharedInteraction } from './sharedCompletion'

/** Structural input lets the game store commit all changes in a single persisted update. */
export interface InteractionRuntimeState {
  giocatore1: StatoGiocatore
  giocatore2: StatoGiocatore
  giocatoreAttivo: 1 | 2
  posizione1: PosizioneAvatar
  posizione2: PosizioneAvatar
  posizioniLocali1: PosizioniMappeLocali
  posizioniLocali2: PosizioniMappeLocali
  turnoOverworld: StatoTurnoOverworld
  battaglia: StatoBattaglia | null
  scenaCorrente: NavigazioneScena
  scenaPrecedente: NavigazioneScena | null
  rivaleStarterId: number | null
  interactionProgress: InteractionProgress
}
export type InteractionPatch = Partial<Pick<InteractionRuntimeState, 'giocatore1' | 'giocatore2' | 'turnoOverworld' | 'battaglia' | 'scenaCorrente' | 'scenaPrecedente' | 'interactionProgress'
  | 'giocatoreAttivo' | 'posizione1' | 'posizione2' | 'posizioniLocali1' | 'posizioniLocali2'>>
export interface InteractionResolution { ok: boolean; message: string; patch?: InteractionPatch }
/** Messaggio da mostrare dopo un evento all'arrivo o all'inizio di un turno saltato. */
/** `portrait` e `kicker` (5 dicembre 2026): ritratto dell'NPC e riga sopra il titolo al posto del nome del giocatore. */
export interface InteractionNotice { playerId: 1 | 2; title: string; message: string; portrait?: string; kicker?: string }
/** Battuta e, se c'è, esito privato: quello che legge chi ha completato l'interazione. */
export function interactionMessage(definition: Pick<InteractionDefinition, 'dialogue' | 'outcome'>, fallback: string): string {
  const text = [definition.dialogue.trim(), definition.outcome?.trim() ?? ''].filter(Boolean).join('\n\n')
  return text || fallback
}
export function isInteractionComplete(progress: InteractionProgress, definition: Pick<InteractionDefinition, 'id' | 'scope'>, playerId: 1 | 2): boolean {
  if (progress.completedShared.includes(definition.id) || progress[playerId === 1 ? 'completed1' : 'completed2'].includes(definition.id)) return true
  // Un'interazione condivisa completata dall'altro giocatore vale anche per questo (vedi sharedCompletion.ts).
  return (definition.scope === 'shared' || isSharedInteraction(definition.id))
    && progress[playerId === 1 ? 'completed2' : 'completed1'].includes(definition.id)
}
/** La medaglia da sola non implica che sia stato rubato un mezzo. */
export function interactionVisibleOnMap(definition: InteractionDefinition, progress: InteractionProgress, playerId: 1 | 2): boolean {
  if (!interactionVisibleTo(definition, playerId)) return false
  const theft = /^doc-foggia-(?:denuncia|recupero)-(bicicletta|monopattino)$/.exec(definition.id)
  return !theft || isInteractionComplete(progress, { id: `doc-foggia-furto-${theft[1]}`, scope: 'shared' }, playerId)
}
/** L'altro giocatore si trova sullo stesso pallino della mappa locale (sfide 1 contro 1, Mercato Nero). */
export function otherPlayerOnPoint(state: Partial<Pick<InteractionRuntimeState, 'posizione1' | 'posizione2' | 'posizioniLocali1' | 'posizioniLocali2'>>, playerId: 1 | 2, mapId: string, nodeId: string): boolean {
  const otherId = playerId === 1 ? 2 : 1
  const world = state[otherId === 1 ? 'posizione1' : 'posizione2']
  const map = getLocalMap(mapId)
  if (!world || !map || world.mappaId !== 'mappa-principale' || world.luogo !== mapId) return false
  return ((state[otherId === 1 ? 'posizioniLocali1' : 'posizioniLocali2'] ?? {})[mapId] ?? map.startNode) === nodeId
}
export function interactionRequirementMessage(
  state: Pick<InteractionRuntimeState, 'giocatore1' | 'giocatore2' | 'interactionProgress'> & Partial<Pick<InteractionRuntimeState, 'posizione1' | 'posizione2' | 'posizioniLocali1' | 'posizioniLocali2'>>,
  definition: InteractionDefinition, playerId: 1 | 2,
): string | null {
  const player = state[playerId === 1 ? 'giocatore1' : 'giocatore2']
  const r = definition.requirements
  const missingGyms = r.gymIds.filter((id) => !player.allenatoriSconfitti.has(id))
  if (missingGyms.length) return `Richiede le medaglie di: ${missingGyms.map((id) => getAllenatore(id)?.luogo ?? id).join(', ')}.`
  if (r.minGyms) {
    const other = state[playerId === 1 ? 'giocatore2' : 'giocatore1']
    if (countGymBadges(player) < r.minGyms) return `Servono almeno ${r.minGyms} medaglie.`
    if (definition.action.kind === 'duel' && countGymBadges(other) < r.minGyms) return `Anche ${other.nome || 'l’altro giocatore'} deve avere almeno ${r.minGyms} medaglie.`
  }
  if (r.minLevel && !player.squadra.some((pokemon) => pokemon.livello >= r.minLevel)) return `Serve almeno un Arkamon in squadra di livello ${r.minLevel}.`
  const ticketHeld = definition.action.kind === 'travel' && !!definition.action.ticket && (player.inventario[definition.action.ticket] ?? 0) > 0
  const coinsNeeded = Math.max(r.minCoins, ticketHeld ? 0 : definition.cost.coins)
  if (player.monete < coinsNeeded) return `Servono almeno ${coinsNeeded} monete.`
  // 29 novembre 2026: requisiti e costi valgono per ogni oggetto, non soltanto per il Sacchettino Supremo.
  for (const [id, quantity] of Object.entries(r.items)) if ((player.inventario[id as OggettoId] ?? 0) < Number(quantity)) return `Servono ${quantity} × ${getShopItem(id)?.name ?? id}.`
  for (const [id, quantity] of Object.entries(definition.cost.items)) if ((player.inventario[id as OggettoId] ?? 0) < Number(quantity)) return `Il costo è ${quantity} × ${getShopItem(id)?.name ?? id}.`
  if (r.completedInteractions.some((id) => !isInteractionComplete(state.interactionProgress, { id, scope: 'player' }, playerId))) return 'Completa prima le tappe precedenti indicate nel diario.'
  if (!interactionVisibleTo(definition, playerId)) return 'Questa interazione è per l’altro giocatore.'
  // 5 dicembre 2026: un allenatore normale battuto da un giocatore non si può più sfidare dall'altro; se nessuno l'ha battuto, entrambi possono riprovare.
  if (definition.action.kind === 'trainer' && !player.allenatoriSconfitti.has(definition.action.trainerId)) {
    const other = state[playerId === 1 ? 'giocatore2' : 'giocatore1']
    if (takenByOtherPlayer(definition.action.trainerId, other)) return `${other.nome || 'L’altro giocatore'} ha già sconfitto questo allenatore.`
    if (gymAttemptsExhausted(player, definition.action.trainerId)) return GYM_EXHAUSTED_MESSAGE
  }
  if ((r.withOtherPlayer || definition.action.kind === 'duel') && !otherPlayerOnPoint(state, playerId, definition.mapId, definition.nodeId)) return 'Serve anche l’altro giocatore su questo pallino.'
  return null
}
/**
 * Sfida fra i giocatori (8 dicembre 2026, richiesta dell'utente): livelli ed evoluzioni guadagnati dalla squadra B tornano
 * agli Arkamon dello sfidato, a HP pieni e senza status come ogni squadra che ha combattuto.
 */
function withDuelProgress(opponent: StatoGiocatore, battle: StatoBattaglia | null | undefined, prefix: string): StatoGiocatore {
  const origins = battle?.duello?.origini
  if (!origins?.length) return opponent
  const squadra = opponent.squadra.map((pokemon) => {
    const index = origins.indexOf(pokemon.istanzaId)
    const fought = index < 0 ? undefined : battle?.squadraB?.find((entry) => entry.istanzaId === `${prefix}-${index}`)
    if (!fought || (fought.livello <= pokemon.livello && fought.specieId === pokemon.specieId)) return pokemon
    const { stato: _status, immunitaStati: _immunity, ...rest } = pokemon
    const grown = { ...rest, livello: fought.livello, specieId: fought.specieId, nome: fought.nome, xp: 0 }
    return { ...grown, hp: calcolaHPMax(grown) }
  })
  return { ...opponent, squadra }
}
/** Medaglie ottenute: capipalestra sconfitti. */
function countGymBadges(player: StatoGiocatore): number {
  return [...player.allenatoriSconfitti].filter((id) => getAllenatore(id)?.tipo === 'Capopalestra').length
}
function changeResources(player: StatoGiocatore, resources: InteractionResources, sign: 1 | -1): StatoGiocatore {
  const inventory = { ...player.inventario }
  // Prima del 29 novembre 2026 costi e premi muovevano solo il Sacchettino Supremo: gli altri oggetti venivano ignorati.
  for (const [id, quantity] of Object.entries(resources.items)) {
    const key = id as OggettoId
    inventory[key] = Math.min(999_999, Math.max(0, (inventory[key] ?? 0) + sign * Number(quantity)))
  }
  return { ...player, monete: Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, player.monete + sign * resources.coins)), inventario: inventory }
}
function appendLog(progress: InteractionProgress, playerId: 1 | 2, entry: InteractionLogEntry): InteractionProgress {
  const key = playerId === 1 ? 'log1' : 'log2'
  return { ...progress, [key]: [...progress[key], entry].slice(-100) }
}
function complete(progress: InteractionProgress, pending: Pick<PendingInteractionBattle, 'interactionId' | 'playerId' | 'scope'>): InteractionProgress {
  const key = pending.scope === 'shared' ? 'completedShared' : pending.playerId === 1 ? 'completed1' : 'completed2'
  return { ...progress, [key]: [...new Set([...progress[key], pending.interactionId])] }
}
function makePokemon(speciesId: number, level: number, token: string): PokemonIstanza | null {
  const species = getPokemon(speciesId)
  if (!species) return null
  const pokemon: PokemonIstanza = { istanzaId: token, specieId: speciesId, nome: species.nome, livello: level, xp: 0, hp: 0 }
  pokemon.hp = calcolaHPMax(pokemon)
  return pokemon
}
/**
 * Identificatore libero per un selvatico (6 dicembre 2026): con il Profumo speciale lo stesso cespuglio si
 * riesplora, e il secondo catturato riceveva l'identificatore del primo (squadra con due creature uguali e
 * battaglia che non si chiudeva più). Si aggiunge un suffisso finché nessun giocatore lo possiede.
 */
export function freeInstanceId(state: Pick<InteractionRuntimeState, 'giocatore1' | 'giocatore2'>, base: string): string {
  const owned = new Set([state.giocatore1, state.giocatore2].flatMap((player) => [...player.squadra, ...Object.values(player.deposito)]).map((pokemon) => pokemon.istanzaId))
  let id = base, suffix = 1
  while (owned.has(id)) id = `${base}-${++suffix}`
  return id
}
function makeBattle(state: InteractionRuntimeState, definition: InteractionDefinition, player: StatoGiocatore, rng: () => number): StatoBattaglia | null {
  const pokemonA = player.squadra.find((p) => p.hp > 0)
  if (!pokemonA) return null
  const a = definition.action
  let opponents: PokemonIstanza[] = []
  let trainerId: number | undefined
  let type: StatoBattaglia['tipo'] = 'Selvatico'
  let intro = definition.title
  if (a.kind === 'trainer') {
    const trainer = getAllenatore(a.trainerId)
    if (!trainer) return null
    trainerId = trainer.id; type = trainer.tipo === 'PVP' ? 'PVP' : 'NPC'; intro = `${trainer.nome} ti sfida!`
    opponents = squadraAllenatore(trainer, state.rivaleStarterId).flatMap((slot, index) => {
      const pokemon = makePokemon(slot.pokemonId, slot.livello, `interaction-${definition.id}-${player.id}-${index}`)
      return pokemon ? [pokemon] : []
    })
  } else if (a.kind === 'duel') {
    // Sfida 1 contro 1 (1° dicembre 2026): la squadra B è una copia di quella dell'altro giocatore, guidata da lui.
    const opponentId = player.id === 1 ? 2 : 1
    const opponent = state[opponentId === 1 ? 'giocatore1' : 'giocatore2']
    const fielded = opponent.squadra.filter((pokemon) => pokemon.hp > 0)
    opponents = fielded.map((pokemon, index) => ({ ...structuredClone(pokemon), istanzaId: `interaction-${definition.id}-${player.id}-${index}` }))
    type = 'PVP'; intro = `${opponent.nome} accetta la sfida di ${player.nome}!`
    if (!opponents.length) return null
    const pokemonB = opponents[0]
    return {
      tipo: type, pokemonA, pokemonB, squadraA: player.squadra, squadraB: opponents, duello: { sfidante: player.id, avversario: opponentId, origini: fielded.map((pokemon) => pokemon.istanzaId) },
      hpMaxA: calcolaHPMax(pokemonA), hpMaxB: calcolaHPMax(pokemonB),
      turnoCorrente: determinaIniziativa(pokemonA.livello, pokemonB.livello, rng, pokemonA.stato?.tipo, pokemonB.stato?.tipo),
      luogoRitorno: definition.mapId, log: [intro], evoluzioneInAttesa: null,
    }
  } else if (a.kind === 'encounter') {
    const pokemon = makePokemon(a.speciesId, a.level, freeInstanceId(state, `interaction-${definition.id}-${player.id}`))
    if (pokemon) opponents = [pokemon]
  } else if (a.kind === 'bush') {
    const entries = getIncontri(contentPlaceOf(definition.mapId), a.bush)
    const weight = (rarity: string) => rarity === 'Comune' ? 60 : rarity === 'Medio' ? 30 : 10
    let choice = Math.min(.99999999, Math.max(0, rng())) * entries.reduce((sum, e) => sum + weight(e.probabilita), 0)
    const entry = entries.find((e) => { choice -= weight(e.probabilita); return choice < 0 })
    if (entry) {
      const level = entry.livelloMin + Math.floor(Math.min(.99999999, Math.max(0, rng())) * (entry.livelloMax - entry.livelloMin + 1))
      const pokemon = makePokemon(entry.pokemonId, level, freeInstanceId(state, `interaction-${definition.id}-${player.id}`))
      if (pokemon) opponents = [pokemon]
    }
  }
  if (!opponents.length) return null
  const pokemonB = opponents[0]
  return {
    tipo: type, pokemonA, pokemonB, squadraA: player.squadra, ...(trainerId !== undefined ? { squadraB: opponents, allenatoreId: trainerId } : {}),
    ...(a.kind === 'encounter' && a.noCapture ? { catturaVietata: true } : {}),
    hpMaxA: calcolaHPMax(pokemonA), hpMaxB: calcolaHPMax(pokemonB),
    turnoCorrente: determinaIniziativa(pokemonA.livello, pokemonB.livello, rng, pokemonA.stato?.tipo, pokemonB.stato?.tipo),
    luogoRitorno: definition.mapId, log: [intro], evoluzioneInAttesa: null,
  }
}

/** Toglie ciò che il giocatore possiede, fino a quanto indicato; restituisce anche il dettaglio della perdita. */
export function applyLoss(player: StatoGiocatore, loss: InteractionLoss): { player: StatoGiocatore; text: string } {
  const coins = Math.min(player.monete, loss.coins + Math.floor(player.monete * loss.coinsPercent / 100))
  const inventory = { ...player.inventario }
  const lostItems: string[] = []
  for (const [id, quantity] of Object.entries(loss.items)) {
    const key = id as OggettoId
    const taken = Math.min(inventory[key] ?? 0, Number(quantity))
    if (taken <= 0) continue
    inventory[key] = (inventory[key] ?? 0) - taken
    lostItems.push(`${taken} × ${getShopItem(id)?.name ?? id}`)
  }
  const parts = [...(coins > 0 ? [`${coins} monete`] : []), ...lostItems]
  return { player: { ...player, monete: player.monete - coins, inventario: inventory }, text: parts.length ? `Perdi ${parts.join(', ')}.` : 'Non hai niente da perdere.' }
}
const heldKey = (playerId: 1 | 2) => playerId === 1 ? 'heldTurns1' as const : 'heldTurns2' as const
function hold(progress: InteractionProgress, playerId: 1 | 2, turns: number): InteractionProgress {
  return turns > 0 ? { ...progress, [heldKey(playerId)]: Math.min(5, (progress[heldKey(playerId)] ?? 0) + turns) } : progress
}
const turnsLabel = (turns: number) => turns === 1 ? 'il prossimo turno' : `i prossimi ${turns} turni`

interface SpecialOutcome { player: StatoGiocatore; progress: InteractionProgress; message: string; endsTurn: boolean; travel?: { mapId: string; nodeId: string }; rewarded: boolean }
/** Fermo, furto, prova e viaggio: stessa logica per il comando e per l'arrivo. */
function resolveSpecialAction(definition: InteractionDefinition, player: StatoGiocatore, progress: InteractionProgress, playerId: 1 | 2, rng: () => number): SpecialOutcome | null {
  const a = definition.action
  const lead = interactionMessage(definition, '')
  const join = (...parts: string[]) => parts.filter(Boolean).join(' ')
  if (a.kind === 'hold') return { player, progress: hold(progress, playerId, a.turns), message: join(lead, `Resti fermo per ${turnsLabel(a.turns)}.`), endsTurn: true, rewarded: true }
  if (a.kind === 'penalty') {
    const loss = applyLoss(player, a.loss)
    return { player: loss.player, progress, message: join(lead, loss.text), endsTurn: false, rewarded: true }
  }
  if (a.kind === 'travel') {
    // 7 dicembre 2026: il nome del luogo, mai «Punto N».
    return { player, progress, message: join(lead, `Arrivi a ${placeLabel(a.mapId)}.`), endsTurn: true, travel: { mapId: a.mapId, nodeId: a.nodeId }, rewarded: true }
  }
  if (a.kind === 'check') {
    const roll = 1 + Math.floor(Math.min(.99999999, Math.max(0, rng())) * a.die)
    const success = roll >= a.target
    const head = `Tiro d${a.die}: ${roll} (serve ${a.target} o più) · ${success ? 'riuscita' : 'fallita'}.`
    if (success) return { player, progress, message: join(lead, head, a.successText), endsTurn: false, rewarded: true }
    const loss = applyLoss(player, a.failure)
    const lossText = resourcesLost(a.failure) ? loss.text : ''
    const holdText = a.failureHoldTurns ? `Resti fermo per ${turnsLabel(a.failureHoldTurns)}.` : ''
    return { player: loss.player, progress: hold(progress, playerId, a.failureHoldTurns), message: join(lead, head, a.failureText, lossText, holdText), endsTurn: a.failureHoldTurns > 0, rewarded: false }
  }
  return null
}
const resourcesLost = (loss: InteractionLoss) => loss.coins > 0 || loss.coinsPercent > 0 || Object.values(loss.items).some((q) => Number(q) > 0)
function travelPatch(state: InteractionRuntimeState, playerId: 1 | 2, travel: { mapId: string; nodeId: string }): InteractionPatch {
  const positionKey = playerId === 1 ? 'posizioniLocali1' : 'posizioniLocali2'
  return {
    [playerId === 1 ? 'posizione1' : 'posizione2']: { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo: travel.mapId },
    [positionKey]: { ...state[positionKey], [travel.mapId]: travel.nodeId },
    scenaPrecedente: state.scenaCorrente,
    scenaCorrente: { scena: isRouteLocation(travel.mapId) ? 'percorso' : 'citta', payload: { luogo: travel.mapId } },
  }
}

/**
 * Dialoghi di sola battuta (senza costi, premi né esito). Dal 6 dicembre 2026 (richiesta dell'utente) parlare con
 * l'NPC è l'interazione e consuma un'azione: prima di «Interagisci» il riquadro mostra soltanto chi c'è, poi la
 * battuta resta da rileggere senza altri costi.
 */
export function isReadOnlyDialogue(definition: Pick<InteractionDefinition, 'action' | 'cost' | 'reward' | 'outcome' | 'rewardBothPlayers'>): boolean {
  const empty = (value: InteractionDefinition['cost']) => !value.coins && !Object.values(value.items).some((quantity) => (quantity ?? 0) > 0)
  return definition.action.kind === 'dialogue' && empty(definition.cost) && empty(definition.reward) && !definition.outcome?.trim() && !definition.rewardBothPlayers
}

export function resolveConfiguredInteraction(state: InteractionRuntimeState, definition: InteractionDefinition | undefined, playerId: 1 | 2, rng: () => number = Math.random,
  options: { outcome?: 'success' | 'failure' } = {}): InteractionResolution {
  const failure = (message: string): InteractionResolution => ({ ok: false, message })
  if (!definition || validateInteraction(definition)) return failure('Questa interazione non è più disponibile.')
  if (!definition.enabled) return failure('Questa interazione è disattivata.')
  if (isAutomaticTrigger(interactionTrigger(definition))) return failure('Questo evento parte da solo.')
  const playerKey = playerId === 1 ? 'giocatore1' : 'giocatore2'
  const player = state[playerKey]
  const world = state[playerId === 1 ? 'posizione1' : 'posizione2']
  const positions = state[playerId === 1 ? 'posizioniLocali1' : 'posizioniLocali2']
  const map = getLocalMap(definition.mapId)!
  if (state.battaglia || state.interactionProgress.pendingBattle) return failure('Concludi prima la battaglia in corso.')
  const point = puntoInterazione(definition.mapId, definition.nodeId)
  // Arkastore già aperto in questo turno su questo pallino: si rientra senza altri costi.
  const shopReopen = definition.action.kind === 'shop' && state.turnoOverworld.giocatoreAttivo === playerId && state.turnoOverworld.negozioPagato === point
  if (state.giocatoreAttivo !== playerId || state.turnoOverworld.giocatoreAttivo !== playerId || (state.turnoOverworld.azioniRimaste <= 0 && !shopReopen)) return failure('Il turno di questo giocatore è concluso.')
  if (!shopReopen && !puoInteragire(state.turnoOverworld, playerId, point)) return failure('Hai già interagito in questo turno: resta un movimento.')
  if (world.mappaId !== 'mappa-principale' || world.luogo !== definition.mapId || (positions[map.id] ?? map.startNode) !== definition.nodeId) return failure('Raggiungi il pallino di questa interazione.')
  if (definition.mapId === SECRET_LOCATION_ID && !canAccessSecretLocation(player, world)) return failure('Il passaggio segreto non è ancora disponibile.')
  const bushKey = definition.action.kind === 'bush' ? `${map.id}:${definition.action.bush}` : null
  const bushExplored = !!bushKey && (player.cespugliVisitati.has(bushKey) || isInteractionComplete(state.interactionProgress, definition, playerId))
  // Profumo speciale (Database): permette di esplorare di nuovo un cespuglio già visitato.
  const useScent = bushExplored && (player.inventario['special-scent'] ?? 0) > 0
  if (bushExplored && !useScent) return failure('Questo cespuglio è già stato esplorato. Un Profumo speciale permette di esplorarlo di nuovo.')
  if (!bushKey && !definition.repeatable && isInteractionComplete(state.interactionProgress, definition, playerId)) return failure('Questa interazione è già stata completata.')
  const requirement = interactionRequirementMessage(state, definition, playerId)
  if (requirement) return failure(requirement)
  const a = definition.action
  // 7 dicembre 2026 (richiesta dell'utente): entrare nell'Arkastore è l'interazione e consuma l'azione; dentro si
  // compra senza spendere altro. L'acquisto ricontrolla lo stesso pallino.
  if (a.kind === 'shop') {
    if (state.scenaCorrente.scena !== 'citta' || state.scenaCorrente.payload?.luogo !== map.id) return failure('Apri la mappa della città e raggiungi il pallino dell’Arkastore.')
    return { ok: true, message: shopReopen ? 'Sei di nuovo nell’Arkastore.' : 'Entri nell’Arkastore: dentro puoi comprare liberamente.',
      patch: { turnoOverworld: apriNegozio(state.turnoOverworld, playerId, point) } }
  }
  if (a.kind === 'trainer' && player.allenatoriSconfitti.has(a.trainerId)) return failure('Questo allenatore è già stato sconfitto.')
  if (a.kind === 'manual' && !options.outcome) return failure('Scegli «Successo» o «Fallimento».')
  const startsBattle = a.kind === 'trainer' || a.kind === 'encounter' || a.kind === 'bush' || a.kind === 'duel'
  const battle = startsBattle ? makeBattle(state, definition, player, rng) : null
  if (startsBattle && !battle) return failure(a.kind === 'duel' ? 'Servono Arkamon vivi in entrambe le squadre per la sfida.' : 'Serve un Arkamon vivo in squadra per affrontare questo incontro.')
  // Biglietto che vale per sempre (traghetto di Civitavecchia): chi lo ha non paga; gli altri pagano e lo ricevono.
  const ticket = a.kind === 'travel' ? a.ticket : undefined
  const hasTicket = !!ticket && (player.inventario[ticket] ?? 0) > 0
  if (ticket && !hasTicket && player.monete < definition.cost.coins) return failure(`Servono ${definition.cost.coins} monete per il biglietto.`)
  let updatedPlayer = hasTicket ? player : changeResources(player, definition.cost, -1)
  if (ticket && !hasTicket) updatedPlayer = { ...updatedPlayer, inventario: { ...updatedPlayer.inventario, [ticket]: 1 } }
  if (useScent) updatedPlayer = { ...updatedPlayer, inventario: { ...updatedPlayer.inventario, 'special-scent': (updatedPlayer.inventario['special-scent'] ?? 1) - 1 } }
  let progress = state.interactionProgress
  const special = a.kind === 'manual'
    ? (options.outcome === 'success'
      ? { player: updatedPlayer, progress, message: a.successText.trim() || 'Riuscita.', endsTurn: false, rewarded: true }
      // Al fallimento i costi tornano indietro: il volantino resta al giocatore.
      : { player: changeResources(updatedPlayer, definition.cost, 1), progress, message: a.failureText.trim() || 'Fallimento.', endsTurn: false, rewarded: false })
    : resolveSpecialAction(definition, updatedPlayer, progress, playerId, rng)
  if (special) {
    updatedPlayer = special.rewarded ? changeResources(special.player, definition.reward, 1) : special.player
    progress = special.progress
    if (!definition.repeatable) progress = complete(progress, { interactionId: definition.id, playerId, scope: definition.scope })
    progress = appendLog(progress, playerId, { interactionId: definition.id, title: definition.title, mapId: map.id, nodeId: definition.nodeId, message: special.message.slice(0, 4000) })
    return {
      ok: true, message: special.message,
      patch: {
        // Fermo e viaggio chiudono il turno; le altre attività lasciano l'eventuale movimento.
        [playerKey]: updatedPlayer, interactionProgress: progress, turnoOverworld: special.endsTurn ? nuovoTurno(playerId) : turnoDopoInterazione(state.turnoOverworld, playerId, point),
        ...(special.travel ? travelPatch(state, playerId, special.travel) : {}),
      },
    }
  }
  const pending: PendingInteractionBattle = { interactionId: definition.id, playerId, title: definition.title, mapId: map.id, nodeId: definition.nodeId, scope: definition.scope, reward: structuredClone(definition.reward),
    ...(a.kind === 'trainer' && a.coins ? { coins: { ...a.coins } } : {}),
    ...(a.kind === 'duel' ? { duel: { rewards: structuredClone(a.rewards), opponentId: playerId === 1 ? 2 as const : 1 as const } } : {}),
    ...(definition.repeatable ? { repeatable: true } : {}) }
  const recap = a.kind === 'recap' ? recapMessage(state) : ''
  let bothPatch: InteractionPatch = {}
  if (battle) {
    progress = { ...progress, pendingBattle: pending }
    if (a.kind === 'bush') updatedPlayer = { ...updatedPlayer, cespugliVisitati: new Set([...updatedPlayer.cespugliVisitati, `${map.id}:${a.bush}`]) }
  } else {
    if (a.kind === 'heal') updatedPlayer = { ...updatedPlayer, squadra: updatedPlayer.squadra.map((p) => {
      const { stato: _stato, ...clean } = p
      return { ...clean, hp: calcolaHPMax(clean) }
    }) }
    updatedPlayer = changeResources(updatedPlayer, definition.reward, 1)
    if (definition.rewardBothPlayers) bothPatch = { [playerId === 1 ? 'giocatore2' : 'giocatore1']: changeResources(state[playerId === 1 ? 'giocatore2' : 'giocatore1'], definition.reward, 1) }
    if (!definition.repeatable) progress = complete(progress, pending)
    progress = appendLog(progress, playerId, { interactionId: definition.id, title: definition.title, mapId: map.id, nodeId: definition.nodeId, message: [interactionMessage(definition, a.kind === 'heal' ? 'La squadra è stata curata.' : recap ? '' : 'Interazione completata.'), recap].filter(Boolean).join('\n\n').slice(0, 4000) })
  }
  return {
    ok: true, message: useScent ? 'Usi un Profumo speciale: il cespuglio si anima di nuovo.' : [interactionMessage(definition, battle ? 'La sfida ha inizio.' : a.kind === 'heal' ? 'La squadra è stata curata.' : recap ? '' : 'Interazione completata.'), recap].filter(Boolean).join('\n\n'),
    patch: {
      ...bothPatch, [playerKey]: updatedPlayer, interactionProgress: progress, turnoOverworld: turnoDopoInterazione(state.turnoOverworld, playerId, point),
      ...(battle ? { battaglia: battle, scenaPrecedente: state.scenaCorrente, scenaCorrente: { scena: 'battaglia' as const } } : {}),
    },
  }
}

/**
 * Rewards are deferred until the real battle result, including capture; retrying cannot pay twice.
 * 1° dicembre 2026: monete in più o in meno degli allenatori del documento, premi delle sfide fra i
 * giocatori ed eventi «dopo una vittoria» sullo stesso pallino.
 */
/** Monete che lo sconfitto di una sfida fra i giocatori paga al vincitore (8 dicembre 2026), come un allenatore normale. */
export const DUEL_STAKE = 200

export function finalizeConfiguredBattle(state: InteractionRuntimeState, interactions: readonly InteractionDefinition[] = []): InteractionPatch & { notices?: InteractionNotice[] } {
  const pending = state.interactionProgress.pendingBattle
  if (!pending) return {}
  const outcome = state.battaglia?.checkpoint?.outcome
  let progress: InteractionProgress = { ...state.interactionProgress, pendingBattle: null }
  const completed = isInteractionComplete(progress, { id: pending.interactionId, scope: pending.scope }, pending.playerId)
  const belongsToBattle = state.giocatoreAttivo === pending.playerId && state.battaglia?.luogoRitorno === pending.mapId
    && state.battaglia.pokemonB.istanzaId.startsWith(`interaction-${pending.interactionId}-${pending.playerId}`)
  const success = belongsToBattle && outcome === 'vittoria'
  const playerKey = pending.playerId === 1 ? 'giocatore1' : 'giocatore2'
  let player = state[playerKey]
  const extra: string[] = []
  if (success && !completed && !pending.repeatable) {
    player = changeResources(player, pending.reward, 1)
    progress = complete(progress, pending)
  }
  if (belongsToBattle && outcome && pending.coins) {
    const delta = outcome === 'vittoria' ? pending.coins.win : pending.coins.loss
    if (delta) {
      player = { ...player, monete: Math.max(0, player.monete + delta) }
      extra.push(delta > 0 ? `Ricevi altre ${delta} monete.` : `Perdi altre ${Math.min(-delta, state[playerKey].monete)} monete.`)
    }
  }
  let patch: InteractionPatch = {}
  if (belongsToBattle && outcome && pending.duel) {
    // Le sfide fra i giocatori si completano comunque finiscano: premi per esito e per ruolo.
    const opponentKey = pending.duel.opponentId === 1 ? 'giocatore1' : 'giocatore2'
    let opponent = withDuelProgress(state[opponentKey], state.battaglia, `interaction-${pending.interactionId}-${pending.playerId}`)
    const r = pending.duel.rewards
    if (!completed) {
      if (!success && !pending.repeatable) progress = complete(progress, pending)
      player = changeResources(changeResources(player, r.challenger, 1), success ? r.winner : r.loser, 1)
      opponent = changeResources(changeResources(opponent, r.opponent, 1), success ? r.loser : r.winner, 1)
    }
    const winner = success ? player.nome : opponent.nome
    extra.push(`${winner} vince la sfida.`)
    // 8 dicembre 2026 (richiesta dell'utente): chi vince la sfida prende le monete dallo sconfitto, fino a quelle che ha.
    const stake = Math.min(DUEL_STAKE, success ? opponent.monete : player.monete)
    if (stake > 0) {
      if (success) { player = { ...player, monete: player.monete + stake }; opponent = { ...opponent, monete: opponent.monete - stake } }
      else { player = { ...player, monete: player.monete - stake }; opponent = { ...opponent, monete: opponent.monete + stake } }
      extra.push(`${success ? opponent.nome : player.nome} paga ${stake} monete a ${winner}.`)
    }
    progress = appendLog(progress, pending.duel.opponentId, { interactionId: pending.interactionId, title: pending.title, mapId: pending.mapId, nodeId: pending.nodeId, message: `${winner} vince la sfida.` })
    patch = { [opponentKey]: opponent }
  }
  progress = appendLog(progress, pending.playerId, {
    interactionId: pending.interactionId, title: pending.title, mapId: pending.mapId, nodeId: pending.nodeId,
    message: [pending.duel ? '' : success ? 'Sfida completata; ricompensa assegnata.' : 'Sfida non completata; nessuna ricompensa aggiuntiva.', ...extra].filter(Boolean).join(' '),
  })
  let result: InteractionPatch & { notices?: InteractionNotice[] } = { ...patch, [playerKey]: player, interactionProgress: progress }
  if (success && !pending.duel && interactions.length) {
    const after = resolveAutomaticInteractions({ ...state, ...result, battaglia: null } as InteractionRuntimeState, interactions, pending.playerId, { trigger: 'victory', mapId: pending.mapId, nodeId: pending.nodeId })
    if (after.notices.length) result = { ...result, ...after.patch, notices: after.notices }
  }
  return result
}

/** Riepilogo della gara (Mhanz a Palermo): medaglie, allenatori, catture, volantini consegnati. */
export function recapMessage(state: Pick<InteractionRuntimeState, 'giocatore1' | 'giocatore2'>): string {
  const line = (player: StatoGiocatore) => {
    const trainers = [...player.allenatoriSconfitti].filter((id) => getAllenatore(id)?.tipo !== 'Capopalestra').length
    const caught = player.squadra.length + Object.keys(player.deposito).length
    const flyers = player.inventario['volantino-consegnato'] ?? 0
    return `${player.nome}: ${collectedGymCount(player)} medaglie, ${trainers} allenatori battuti, ${caught} Arkamon, ${flyers} volantini consegnati, ${player.monete} monete.`
  }
  return `Mhanz tira fuori il taccuino. ${line(state.giocatore1)} ${line(state.giocatore2)}`
}

export function collectedGymCount(player: Pick<StatoGiocatore, 'allenatoriSconfitti'>): number {
  return ALLENATORI.filter((trainer) => trainer.tipo === 'Capopalestra' && player.allenatoriSconfitti.has(trainer.id)).length
}

/** Dove e quando un evento automatico può partire. */
export type AutomaticTriggerFilter =
  | { trigger: 'arrival' | 'victory'; mapId: string; nodeId: string | readonly string[] }
  | { trigger: 'capture'; speciesId: number }

/**
 * Eventi all'arrivo (29 novembre 2026): partono da soli quando il giocatore entra in un pallino,
 * senza consumare azioni. Un fermo, o una prova fallita con fermo, chiude subito il turno.
 * Requisiti non soddisfatti, eventi già completati o l'altro giocatore assente (se richiesto)
 * lasciano l'evento in attesa senza messaggi.
 */
/** `nodeId` può elencare anche gli altri pallini dello stesso accesso: entrando, contano come il pallino d'arrivo. */
export function resolveArrivalInteractions(
  state: InteractionRuntimeState, interactions: readonly InteractionDefinition[], playerId: 1 | 2, mapId: string, nodeId: string | readonly string[], rng: () => number = Math.random,
): { patch: InteractionPatch; notices: InteractionNotice[] } {
  return resolveAutomaticInteractions(state, interactions, playerId, { trigger: 'arrival', mapId, nodeId }, rng)
}

/** Eventi automatici (1° dicembre 2026): all'arrivo, dopo una vittoria sul pallino o alla cattura di certe specie. */
export function resolveAutomaticInteractions(
  state: InteractionRuntimeState, interactions: readonly InteractionDefinition[], playerId: 1 | 2, filter: AutomaticTriggerFilter, rng: () => number = Math.random,
): { patch: InteractionPatch; notices: InteractionNotice[] } {
  const playerKey = playerId === 1 ? 'giocatore1' : 'giocatore2'
  const other = state[playerId === 1 ? 'posizione2' : 'posizione1']
  let player = state[playerKey]
  const otherKey = playerId === 1 ? 'giocatore2' : 'giocatore1'
  let otherPlayer = state[otherKey]
  let progress = state.interactionProgress
  let endsTurn = false
  const notices: InteractionNotice[] = []
  const matches = (definition: InteractionDefinition) => {
    const trigger: InteractionTrigger = interactionTrigger(definition)
    if (trigger !== filter.trigger) return false
    if (filter.trigger === 'capture') return !!definition.captureSpecies?.includes(filter.speciesId)
    return definition.mapId === filter.mapId && [filter.nodeId].flat().includes(definition.nodeId)
  }
  for (const definition of interactions) {
    if (endsTurn) break
    if (!definition.enabled || !matches(definition)) continue
    if (!ARRIVAL_ACTION_KINDS.includes(definition.action.kind) || validateInteraction(definition)) continue
    if (!definition.repeatable && isInteractionComplete(progress, definition, playerId)) continue
    if (definition.arrivalNeedsBothPlayers && !(other.mappaId === 'mappa-principale' && other.luogo === definition.mapId)) continue
    if (interactionRequirementMessage({ ...state, [playerKey]: player, interactionProgress: progress }, definition, playerId)) continue
    let message: string
    const special = resolveSpecialAction(definition, player, progress, playerId, rng)
    if (special) {
      player = special.rewarded ? changeResources(special.player, definition.reward, 1) : special.player
      progress = special.progress
      message = special.message
      endsTurn = special.endsTurn
    } else {
      if (definition.action.kind === 'heal') player = { ...player, squadra: player.squadra.map((p) => {
        const { stato: _stato, ...clean } = p
        return { ...clean, hp: calcolaHPMax(clean) }
      }) }
      player = changeResources(player, definition.reward, 1)
      if (definition.rewardBothPlayers) otherPlayer = changeResources(otherPlayer, definition.reward, 1)
      message = interactionMessage(definition, definition.action.kind === 'heal' ? 'La squadra è stata curata.' : definition.title)
    }
    if (!definition.repeatable) progress = complete(progress, { interactionId: definition.id, playerId, scope: definition.scope })
    progress = appendLog(progress, playerId, { interactionId: definition.id, title: definition.title, mapId: definition.mapId, nodeId: definition.nodeId, message: message.slice(0, 4000) })
    notices.push({ playerId, title: definition.title, message })
  }
  if (!notices.length) return { patch: {}, notices }
  return { patch: { [playerKey]: player, ...(otherPlayer !== state[otherKey] ? { [otherKey]: otherPlayer } : {}), interactionProgress: progress, ...(endsTurn ? { turnoOverworld: nuovoTurno(playerId) } : {}) }, notices }
}

/**
 * Turno saltato: quando il turno passa a un giocatore fermo, il turno resta suo ma senza azioni
 * (può solo passarlo) e il conteggio scende di uno. Funzione pura usata a ogni salvataggio.
 */
export function applyHeldTurnStart(
  previous: Pick<InteractionRuntimeState, 'turnoOverworld'>, next: Pick<InteractionRuntimeState, 'turnoOverworld' | 'interactionProgress' | 'giocatoreAttivo'>,
  playerName: (playerId: 1 | 2) => string = (id) => `Giocatore ${id}`,
): { patch: Pick<InteractionRuntimeState, 'turnoOverworld' | 'interactionProgress'>; notice: InteractionNotice } | null {
  const turn = next.turnoOverworld
  if (turn === previous.turnoOverworld || turn.giocatoreAttivo === previous.turnoOverworld.giocatoreAttivo || turn.azioniRimaste <= 0) return null
  const playerId = turn.giocatoreAttivo
  const held = next.interactionProgress[heldKey(playerId)] ?? 0
  if (held <= 0) return null
  const remaining = held - 1
  const { [heldKey(playerId)]: _held, ...rest } = next.interactionProgress
  return {
    patch: { turnoOverworld: { ...turn, azioniRimaste: 0 }, interactionProgress: remaining > 0 ? { ...rest, [heldKey(playerId)]: remaining } : rest },
    notice: { playerId, title: 'Turno saltato', message: `${playerName(playerId)} è fermo e salta questo turno${remaining ? `: ne resta ${remaining === 1 ? 'un altro' : `altri ${remaining}`}` : ''}. Passa il turno.` },
  }
}
