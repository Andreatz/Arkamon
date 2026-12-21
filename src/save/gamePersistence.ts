import { DATABASE_TRAINERS_VERSION, GAME_DATA_VERSION, LOCATION_RENAME_VERSION, PAINTING_REALIGN_VERSION, migrateDefeatedTrainers, migrateTrainerReference } from '@/data/trainerMigration'
import { dropRealignedLocalPositions, renameLegacySaveLocations } from '@/data/locationRename'
import type { NavigazioneScena, PokemonIstanza, PosizioneAvatar, PosizioniMappeLocali, SceneId, StatoBattaglia, StatoGiocatore, StatoTurnoOverworld } from '@/types'
import { getPokemon } from '@/data'
import { MAIN_MAP_START_NODE, getAdjacentMainMapNodes } from '@/data/mainMapRoads'
import { getLocalMap } from '@/data/localMaps'
import { getLocalMapNode } from '@/engine/localMapMovement'
import { calcolaHPMax, clearStoredExperience, stessaLineaEvolutiva } from '@/engine/battleEngine'
import { canAccessSecretLocation, canEnterHiddenLocation, getHiddenLocation, isHiddenLocation, isSecretLocationPosition } from '@/data/secretLocation'
import { restoreBattleCheckpoint } from '@/components/battle/battleCheckpoint'
import { emptyInteractionProgress, type InteractionProgress } from '@/interactions/types'
import { normalizeInteractionProgress } from '@/interactions/schema'
import { normalizeBattleChronicle } from '@/components/battle/battleChronicle'
import { deriveArkadexProgress, emptyArkadexProgress, normalizeArkadexProgress, type ArkadexProgress } from '@/arkadex/arkadexModel'
import { emptyMatchLog, normalizeMatchLog, type MatchLog } from '@/match/matchLog'
import { normalizeShopInventory } from '@/shop/catalog'
import { isTeamWithinLevelCap, teamCapMessage } from '@/engine/teamLevelCap'
import { createSeededRandomState } from '@/challenges/seededRandom'
import { emptyLeagueState, normalizeLeagueState, leagueTrainer, type LeagueState } from '@/league/leagueModel'
import { hasWonLeague } from '@/engine/leagueVictory'

/** Interazione dei 5 volantini di Eleonora a Piacenza (doc-piacenza-volantini). */
const ELEONORA_FLYERS_ID = 'doc-piacenza-volantini'

/** This whitelist is shared by browser persistence and portable campaign files. */
export interface GameSaveState {
  /** 2 = dati del Database (allenatori, oggetti). Assente nei salvataggi precedenti. */
  dataVersion?: number
  league: LeagueState
  arkadex: ArkadexProgress
  matchLog: MatchLog
  giocatore1: StatoGiocatore
  giocatore2: StatoGiocatore
  soloSprite?: 1 | 2
  giocatoreAttivo: 1 | 2
  battaglia: StatoBattaglia | null
  rivaleStarterId: number | null
  posizione1: PosizioneAvatar
  posizione2: PosizioneAvatar
  turnoOverworld: StatoTurnoOverworld
  posizioniLocali1: PosizioniMappeLocali
  posizioniLocali2: PosizioniMappeLocali
  scenaCorrente: NavigazioneScena
  scenaPrecedente: NavigazioneScena | null
  audioMuted: boolean
  interactionProgress: InteractionProgress
  fallbackLocationActivity?: { playerId: 1 | 2; location: string } | null
}

export const GAME_SAVE_STORAGE_KEY = 'arkamon-save'
/** Borsa iniziale (decisione del 18 novembre 2026): un solo Sacchettino. Il Sacchettino Supremo arriva dopo la Lega o come premio. */
export const STARTING_INVENTORY = { sacchettino: 1 } as const
/** Kit dato una sola volta ai salvataggi precedenti al Database, perché la cattura ora consuma un Sacchettino. */
export const MIGRATION_CAPTURE_KIT = 5
export const PREVIOUS_BACKUP_STORAGE_KEY = 'arkamon-previous-backup-v1'
export const emptyPlayer = (id: 1 | 2): StatoGiocatore => ({
  id, nome: `Giocatore ${id}`, squadra: [], deposito: {}, cespugliVisitati: new Set(),
  allenatoriSconfitti: new Set(), monete: 0, inventario: { ...STARTING_INVENTORY },
})

export function mainMapPosition(luogo = MAIN_MAP_START_NODE): PosizioneAvatar {
  return { mappaId: 'mappa-principale', x: 0, y: 0, direzione: 'S', luogo }
}

export function initialGameSave(): GameSaveState {
  return {
    giocatore1: emptyPlayer(1), giocatore2: emptyPlayer(2), giocatoreAttivo: 1, battaglia: null,
    dataVersion: GAME_DATA_VERSION, rivaleStarterId: null, posizione1: mainMapPosition(), posizione2: mainMapPosition(),
    turnoOverworld: { giocatoreAttivo: 1, azioniRimaste: 2 }, posizioniLocali1: {}, posizioniLocali2: {},
    scenaCorrente: { scena: 'titolo' }, scenaPrecedente: null, audioMuted: false, interactionProgress: emptyInteractionProgress(), fallbackLocationActivity: null,
    arkadex: emptyArkadexProgress(), matchLog: emptyMatchLog(), league: emptyLeagueState(),
  }
}

export function isSaveRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
type Warn = (message: string) => void

function restorePosition(value: unknown, warn: Warn, label: string): PosizioneAvatar {
  if (!isSaveRecord(value) || typeof value.mappaId !== 'string') {
    if (value !== undefined) warn(`${label}: posizione non valida, ripristinato l’ingresso.`)
    return mainMapPosition()
  }
  const hiddenMap = getHiddenLocation(value.mappaId)
  if (hiddenMap) return mainMapPosition(hiddenMap.origin)
  if (value.mappaId !== 'mappa-principale') {
    if (Number.isInteger(value.x) && Number.isInteger(value.y) && ['N', 'S', 'E', 'O'].includes(value.direzione as string)) {
      return { mappaId: value.mappaId, x: value.x as number, y: value.y as number, direzione: value.direzione as PosizioneAvatar['direzione'] }
    }
    warn(`${label}: posizione non valida, ripristinato l’ingresso.`)
    return mainMapPosition()
  }
  const luogo = typeof value.luogo === 'string' ? value.luogo : MAIN_MAP_START_NODE
  if (isHiddenLocation(luogo) || getAdjacentMainMapNodes(luogo).length > 0) {
    return typeof value.provenienza === 'string' ? { ...mainMapPosition(luogo), provenienza: value.provenienza } : mainMapPosition(luogo)
  }
  warn(`${label}: luogo non disponibile, ripristinato l’ingresso.`)
  return mainMapPosition()
}

function restoreSet<T>(value: unknown, fallback: Set<T>, valid: (item: unknown) => item is T, warn: Warn, label: string): Set<T> {
  if (value === undefined) return new Set(fallback)
  const items = value instanceof Set ? [...value] : Array.isArray(value) ? value : []
  const clean = items.filter(valid)
  if (!(value instanceof Set) && !Array.isArray(value) || clean.length !== items.length) warn(`${label}: rimossi progressi non validi.`)
  return new Set(clean)
}

function restorePokemon(value: unknown, warn: Warn, label: string): PokemonIstanza | null {
  if (!isSaveRecord(value) || typeof value.istanzaId !== 'string' || !value.istanzaId.trim()
    || !finite(value.specieId) || !getPokemon(value.specieId) || !Number.isInteger(value.livello)
    || (value.livello as number) < 5 || (value.livello as number) > 100 || !finite(value.hp) || value.hp < 0) {
    warn(`${label}: esclusa una creatura con dati non recuperabili.`)
    return null
  }
  const pokemon: PokemonIstanza = {
    istanzaId: value.istanzaId, specieId: value.specieId, livello: value.livello as number, hp: value.hp,
    nome: typeof value.nome === 'string' && value.nome.trim() ? value.nome : getPokemon(value.specieId)!.nome,
    xp: 0,
  }
  if (pokemon.nome !== value.nome || !finite(value.xp) || value.xp < 0) warn(`${label}: recuperati nome o esperienza mancanti.`)
  else if (value.xp > 0) warn(`${label}: rimossa l’esperienza accumulata dal vecchio salvataggio; livelli, HP e status restano invariati. L’EXP si usa subito e non si accumula.`)
  if (pokemon.hp > calcolaHPMax(pokemon)) {
    pokemon.hp = calcolaHPMax(pokemon)
    warn(`${label}: HP oltre il massimo corretti senza applicare una cura.`)
  }
  if (Number.isInteger(value.immunitaStati) && (value.immunitaStati as number) > 0 && (value.immunitaStati as number) <= 20) {
    pokemon.immunitaStati = value.immunitaStati as number
  }
  if (value.stato !== undefined) {
    const status = value.stato
    if (isSaveRecord(status) && ['Paralizzato', 'Confuso', 'Addormentato', 'Avvelenato'].includes(status.tipo as string)
      && Number.isInteger(status.turniRimanenti) && (status.turniRimanenti as number) >= -1
      && (status.turniTrascorsi === undefined || Number.isInteger(status.turniTrascorsi) && (status.turniTrascorsi as number) >= 0)) {
      pokemon.stato = { tipo: status.tipo as NonNullable<PokemonIstanza['stato']>['tipo'], turniRimanenti: status.turniRimanenti as number,
        ...(status.turniTrascorsi === undefined ? {} : { turniTrascorsi: status.turniTrascorsi as number }) }
    } else warn(`${label}: rimosso uno status non valido.`)
  }
  return pokemon
}

/** Sconfitte contro i capipalestra (6 dicembre 2026): solo id e conteggi interi validi. */
function restoreGymLosses(value: unknown): Pick<StatoGiocatore, 'sconfittePalestra'> {
  if (!isSaveRecord(value)) return {}
  const entries = Object.entries(value).filter(([id, count]) => /^\d+$/.test(id) && Number(id) > 0 && finite(count) && Number.isInteger(count) && count > 0)
    .map(([id, count]) => [Number(id), Math.min(99, count as number)] as const)
  return entries.length ? { sconfittePalestra: Object.fromEntries(entries) } : {}
}

function restorePlayer(value: unknown, fallback: StatoGiocatore, warn: Warn): StatoGiocatore {
  const g = isSaveRecord(value) ? value : {}
  const label = `Giocatore ${fallback.id}`
  if (value !== undefined && !isSaveRecord(value)) warn(`${label}: dati non validi, recuperate le impostazioni iniziali.`)
  const squadra = Array.isArray(g.squadra)
    ? g.squadra.map((p) => restorePokemon(p, warn, label)).filter((p): p is PokemonIstanza => p !== null) : fallback.squadra.map(clearStoredExperience)
  if (g.squadra !== undefined && !Array.isArray(g.squadra)) warn(`${label}: squadra non valida.`)
  const deposito: Record<string, PokemonIstanza> = isSaveRecord(g.deposito) ? {} : Object.fromEntries(Object.entries(fallback.deposito).map(([slot, pokemon]) => [slot, clearStoredExperience(pokemon)]))
  if (g.deposito !== undefined && !isSaveRecord(g.deposito)) warn(`${label}: deposito non valido.`)
  if (isSaveRecord(g.deposito)) for (const [slot, value] of Object.entries(g.deposito)) {
    const parts = /^(\d+):(\d+)$/.exec(slot)
    if (!parts || Number(parts[1]) < 1 || Number(parts[1]) > 30 || Number(parts[2]) < 1 || Number(parts[2]) > 35) {
      warn(`${label}: escluso uno slot del deposito non valido.`)
      continue
    }
    const pokemon = restorePokemon(value, warn, `${label}, deposito`)
    if (pokemon) deposito[slot] = pokemon
  }
  if (squadra.length > 6) {
    for (const pokemon of squadra.splice(6)) {
      let slot: string | undefined
      for (let box = 1; box <= 30 && !slot; box++) for (let i = 1; i <= 35; i++) if (!deposito[`${box}:${i}`]) { slot = `${box}:${i}`; break }
      if (slot) deposito[slot] = pokemon
      else warn(`${label}: deposito pieno, esclusa una creatura oltre i sei slot della squadra.`)
    }
    warn(`${label}: le creature oltre i sei slot sono state spostate nel deposito.`)
  }
  const player = {
    ...fallback, nome: typeof g.nome === 'string' && g.nome.trim() ? g.nome : fallback.nome, squadra, deposito,
    monete: finite(g.monete) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(g.monete))) : fallback.monete,
    cespugliVisitati: restoreSet(g.cespugliVisitati, fallback.cespugliVisitati, (v): v is string => typeof v === 'string', warn, label),
    allenatoriSconfitti: restoreSet(g.allenatoriSconfitti, fallback.allenatoriSconfitti, (v): v is number => finite(v) && Number.isInteger(v) && v > 0, warn, label),
    inventario: g.inventario === undefined ? fallback.inventario : normalizeShopInventory(g.inventario, warn),
    ...restoreGymLosses(g.sconfittePalestra),
  }
  if (g.monete !== undefined && g.monete !== player.monete) warn(`${label}: saldo monete corretto a un numero intero valido.`)
  if (g.inventario !== undefined && JSON.stringify(g.inventario) !== JSON.stringify(player.inventario)) warn(`${label}: inventario non valido corretto.`)
  return player
}

const SCENES: SceneId[] = ['lega', 'titolo', 'laboratorio', 'mappa-principale', 'percorso', 'citta', 'battaglia', 'deposito', 'evoluzione']
// La mappa a griglia (rimossa il 18 novembre 2026) torna alla mappa principale come le altre schermate storiche.
const LEGACY_SCENES = new Set(['palestra', 'centro-pokemon', 'squadra', 'mappa-griglia'])
const isLegacyNavigation = (value: unknown): boolean => isSaveRecord(value) && typeof value.scena === 'string' && LEGACY_SCENES.has(value.scena)
function restoreNavigation(value: unknown, fallback: NavigazioneScena | null, warn: Warn): NavigazioneScena | null {
  if (value === null && fallback === null) return null
  if (isLegacyNavigation(value)) {
    warn('Una schermata storica non più disponibile è stata recuperata sulla mappa; squadre e progressi restano invariati.')
    return fallback === null ? null : { scena: 'mappa-principale' }
  }
  if (!isSaveRecord(value) || !SCENES.includes(value.scena as SceneId)) {
    if (value !== undefined) warn('Una schermata non valida è stata recuperata.')
    return fallback
  }
  const payload = isSaveRecord(value.payload) ? { ...value.payload } : undefined
  if (payload) {
    if (typeof payload.luogo !== 'string') delete payload.luogo
    if (typeof payload.luogoRitorno !== 'string') delete payload.luogoRitorno
    if (value.scena === 'evoluzione') {
      payload.evoluzioni = Array.isArray(payload.evoluzioni) ? payload.evoluzioni.filter((e) =>
        isSaveRecord(e) && typeof e.istanzaId === 'string' && finite(e.oldSpecieId) && finite(e.newSpecieId)
        && getPokemon(e.oldSpecieId)?.evoluzioneId === e.newSpecieId) : []
      if (payload.giocatoreId !== 1 && payload.giocatoreId !== 2) payload.giocatoreId = 1
    }
  }
  return { scena: value.scena as SceneId, ...(payload ? { payload } : {}) }
}

function restoreBattle(value: unknown, warn: Warn): StatoBattaglia | null {
  if (value === undefined || value === null) return null
  if (!isSaveRecord(value) || !['Selvatico', 'NPC', 'PVP'].includes(value.tipo as string)
    || !finite(value.hpMaxA) || value.hpMaxA <= 0 || !finite(value.hpMaxB) || value.hpMaxB <= 0
    || !['A', 'B'].includes(value.turnoCorrente as string) || typeof value.luogoRitorno !== 'string') {
    warn('La battaglia incompleta è stata chiusa; la squadra resta salvata.')
    return null
  }
  const pokemonA = restorePokemon(value.pokemonA, warn, 'Battaglia A')
  const pokemonB = restorePokemon(value.pokemonB, warn, 'Battaglia B')
  if (!pokemonA || !pokemonB) { warn('La battaglia incompleta è stata chiusa; la squadra resta salvata.'); return null }
  const roster = (items: unknown) => Array.isArray(items) ? items.map((p) => restorePokemon(p, warn, 'Squadra in battaglia')).filter((p): p is PokemonIstanza => p !== null) : undefined
  const battle: StatoBattaglia = {
    tipo: value.tipo as StatoBattaglia['tipo'], pokemonA, pokemonB, hpMaxA: value.hpMaxA, hpMaxB: value.hpMaxB,
    turnoCorrente: value.turnoCorrente as StatoBattaglia['turnoCorrente'], luogoRitorno: value.luogoRitorno,
    log: Array.isArray(value.log) ? value.log.filter((v): v is string => typeof v === 'string') : [],
    evoluzioneInAttesa: isSaveRecord(value.evoluzioneInAttesa) && typeof value.evoluzioneInAttesa.istanzaId === 'string' && finite(value.evoluzioneInAttesa.nuovaSpecieId)
      ? { istanzaId: value.evoluzioneInAttesa.istanzaId, nuovaSpecieId: value.evoluzioneInAttesa.nuovaSpecieId } : null,
    ...(finite(value.allenatoreId) ? { allenatoreId: value.allenatoreId } : {}),
    ...(value.ricompenseApplicate === true ? { ricompenseApplicate: true } : {}),
    ...(value.catturaVietata === true ? { catturaVietata: true } : {}),
    ...(isSaveRecord(value.attaccanti) ? { attaccanti: Object.fromEntries(Object.entries(value.attaccanti)
      .filter((entry): entry is [string, string[]] => Array.isArray(entry[1]) && entry[1].every((id) => typeof id === 'string'))
      .map(([id, list]) => [id, list.slice(-6)])) } : {}),
    // Sfida fra i giocatori (1° dicembre 2026).
    ...(isSaveRecord(value.duello) && (value.duello.sfidante === 1 || value.duello.sfidante === 2) && value.duello.avversario === (value.duello.sfidante === 1 ? 2 : 1)
      ? { duello: { sfidante: value.duello.sfidante, avversario: value.duello.avversario as 1 | 2,
        ...(Array.isArray(value.duello.origini) && value.duello.origini.every((id) => typeof id === 'string') ? { origini: value.duello.origini as string[] } : {}) } } : {}),
    ...(isSaveRecord(value.boost) && (value.boost.velocita === true || value.boost.danno === true)
      ? { boost: { ...(value.boost.velocita === true ? { velocita: true } : {}), ...(value.boost.danno === true ? { danno: true } : {}) } } : {}),
    ...(Array.isArray(value.squadraA) ? { squadraA: roster(value.squadraA) } : {}),
    ...(Array.isArray(value.squadraB) ? { squadraB: roster(value.squadraB) } : {}),
    ...(value.cronaca === undefined ? {} : { cronaca: normalizeBattleChronicle(value.cronaca) }),
  }
  if (value.leagueBattle !== undefined) {
    const reference = value.leagueBattle
    if (isSaveRecord(reference) && typeof reference.runId === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(reference.runId)
      && Number.isSafeInteger(reference.stageIndex) && (reference.stageIndex as number) >= 0 && (reference.stageIndex as number) <= 4
      && (reference.playerId === 1 || reference.playerId === 2)) {
      battle.leagueBattle = { runId: reference.runId, stageIndex: reference.stageIndex as number, playerId: reference.playerId }
    } else { warn('La battaglia della Lega non ha un riferimento valido.'); return null }
  }
  if (isSaveRecord(value.checkpoint)) {
    battle.checkpoint = restoreBattleCheckpoint({ ...battle, checkpoint: value.checkpoint as unknown as NonNullable<StatoBattaglia['checkpoint']> })
    if (value.checkpoint.version !== 1 || value.checkpoint.phase !== battle.checkpoint.phase
      || value.checkpoint.initialPriority !== battle.checkpoint.initialPriority) warn('Recuperato un checkpoint della battaglia non valido.')
  } else if (value.checkpoint !== undefined) warn('Rimosso un checkpoint della battaglia non valido.')
  if (isSaveRecord(value.seeded) && value.seeded.algorithm === 'arkamon-counter-v1') {
    try { battle.seeded = createSeededRandomState(value.seeded.seed as string, value.seeded.cursor as number) }
    catch { warn('Rimosso uno stato dei dadi non valido.') }
  }
  if (Number.isSafeInteger(value.challengeActionCount) && (value.challengeActionCount as number) >= 0 && (value.challengeActionCount as number) <= 100_000) battle.challengeActionCount = value.challengeActionCount as number
  return battle
}

function restoreLocalPositions(value: unknown, warn: Warn): PosizioniMappeLocali {
  if (value === undefined) return {}
  if (!isSaveRecord(value)) { warn('Recuperate le posizioni sulle mappe locali.'); return {} }
  const positions: PosizioniMappeLocali = {}
  for (const [luogo, nodeId] of Object.entries(value)) {
    const map = getLocalMap(luogo)
    if (map) {
      positions[luogo] = getLocalMapNode(map, typeof nodeId === 'string' ? nodeId : undefined).id
      if (positions[luogo] !== nodeId) warn(`${luogo}: punto non valido, ripristinato l’ingresso.`)
    } else warn(`Rimossa la posizione su una mappa non disponibile: ${luogo}.`)
  }
  return positions
}

/** Owned creatures are canonical. A later duplicate is recovered rather than
 * deleted, but no live battle/evolution may guess which original ID it meant. */
function restoreInstanceIdentity(state: GameSaveState, warn: Warn): void {
  const owned = [state.giocatore1, state.giocatore2].flatMap((player) => [...player.squadra, ...Object.values(player.deposito)])
  const reserved = new Set(owned.map((pokemon) => pokemon.istanzaId))
  const existingBattle = state.battaglia
  if (existingBattle) for (const pokemon of [existingBattle.pokemonA, existingBattle.pokemonB, ...(existingBattle.squadraA ?? []), ...(existingBattle.squadraB ?? [])]) reserved.add(pokemon.istanzaId)
  for (const pokemon of state.league.winner?.team ?? []) reserved.add(pokemon.istanzaId)
  const seen = new Set<string>(), ambiguous = new Set<string>()
  const recover = (pokemon: PokemonIstanza): PokemonIstanza => {
    const id = pokemon.istanzaId
    if (!seen.has(id)) { seen.add(id); return pokemon }
    ambiguous.add(id)
    let suffix = 1
    while (reserved.has(`${id}-recovered-${suffix}`)) suffix++
    const recoveredId = `${id}-recovered-${suffix}`
    reserved.add(recoveredId); seen.add(recoveredId)
    return { ...pokemon, istanzaId: recoveredId }
  }
  for (const player of [state.giocatore1, state.giocatore2]) {
    player.squadra = player.squadra.map(recover)
    player.deposito = Object.fromEntries(Object.entries(player.deposito).map(([slot, pokemon]) => [slot, recover(pokemon)]))
  }
  if (ambiguous.size) warn('Recuperate identità duplicate: la prima creatura conserva l’identificatore, le successive ricevono un nuovo identificatore. Specie, livelli, HP e status sono conservati.')
  const battle = state.battaglia
  if (battle) {
    const sideA = battle.squadraA ?? [battle.pokemonA], sideB = battle.squadraB ?? [battle.pokemonB]
    const idsA = sideA.map((pokemon) => pokemon.istanzaId), idsB = sideB.map((pokemon) => pokemon.istanzaId)
    const canonical = new Map([state.giocatore1, state.giocatore2].flatMap((player) => [...player.squadra, ...Object.values(player.deposito)]).map((pokemon) => [pokemon.istanzaId, pokemon]))
    const inconsistentSpecies = (active: PokemonIstanza, roster: PokemonIstanza[]) => roster.find((pokemon) => pokemon.istanzaId === active.istanzaId)?.specieId !== active.specieId
    const ambiguousReference = [...idsA, ...idsB, battle.pokemonA.istanzaId, battle.pokemonB.istanzaId,
      ...(battle.checkpoint?.evolutions.map((evolution) => evolution.istanzaId) ?? []),
      ...(battle.evoluzioneInAttesa ? [battle.evoluzioneInAttesa.istanzaId] : [])].some((id) => ambiguous.has(id))
    if (ambiguousReference || new Set(idsA).size !== idsA.length || new Set(idsB).size !== idsB.length
      || idsA.some((id) => idsB.includes(id)) || !idsA.includes(battle.pokemonA.istanzaId) || !idsB.includes(battle.pokemonB.istanzaId)
      || inconsistentSpecies(battle.pokemonA, sideA) || inconsistentSpecies(battle.pokemonB, sideB)
      // Dal 5 dicembre 2026 l'evoluzione avviene in battaglia: il checkpoint può avere la forma evoluta.
      || sideA.some((pokemon) => !canonical.has(pokemon.istanzaId) || !stessaLineaEvolutiva(canonical.get(pokemon.istanzaId)!.specieId, pokemon.specieId))
      || sideB.some((pokemon) => canonical.has(pokemon.istanzaId) && !stessaLineaEvolutiva(canonical.get(pokemon.istanzaId)!.specieId, pokemon.specieId))) {
      state.battaglia = null
      warn('La battaglia aveva riferimenti a creature ambigui o incoerenti ed è stata chiusa senza applicare ricompense. Le creature recuperate restano disponibili.')
    }
  }
  for (const key of ['scenaCorrente', 'scenaPrecedente'] as const) {
    const scene = state[key]
    if (scene?.scena === 'evoluzione' && Array.isArray(scene.payload?.evoluzioni)
      && scene.payload.evoluzioni.some((entry) => isSaveRecord(entry) && ambiguous.has(String(entry.istanzaId)))) {
      if (key === 'scenaPrecedente') state.scenaPrecedente = null
      else state.scenaCorrente = { scena: 'mappa-principale' }
      warn('Una presentazione di evoluzione con identità ambigua è stata chiusa; nessun nuovo livello o evoluzione è stato assegnato.')
    }
  }
}

/** Salvataggi precedenti al Database: medaglie convertite per città, NPC storici azzerati, kit di Sacchettini. */
function migrateLegacyCampaign(state: GameSaveState, warn: Warn): void {
  let changed = false
  for (const key of ['giocatore1', 'giocatore2'] as const) {
    const player = state[key]
    const defeated = migrateDefeatedTrainers(player.allenatoriSconfitti)
    const started = player.squadra.length > 0 || Object.keys(player.deposito).length > 0
    const inventario = started ? { ...player.inventario, sacchettino: Math.min(999_999, (player.inventario.sacchettino ?? 0) + MIGRATION_CAPTURE_KIT) } : player.inventario
    if (defeated.size !== player.allenatoriSconfitti.size || started) changed = true
    state[key] = { ...player, allenatoriSconfitti: defeated, inventario }
  }
  if (state.battaglia?.allenatoreId !== undefined && !state.battaglia.leagueBattle) {
    const mapped = migrateTrainerReference(state.battaglia.allenatoreId)
    const { allenatoreId: _legacy, ...battle } = state.battaglia
    state.battaglia = mapped === undefined ? battle : { ...battle, allenatoreId: mapped }
    changed = true
  }
  if (changed) warn('Dati aggiornati al Database: medaglie conservate, sconfitte degli allenatori storici azzerate e 5 Sacchettini aggiunti alla borsa.')
}

export function normalizeGameSave(persisted: unknown, fallback: GameSaveState = initialGameSave()): { state: GameSaveState; warnings: string[] } {
  const warnings: string[] = []
  const warn: Warn = (message) => { if (!warnings.includes(message)) warnings.push(message) }
  const savedVersion = isSaveRecord(persisted) && typeof persisted.dataVersion === 'number' ? persisted.dataVersion : 0
  // Rinomina dei luoghi sul salvataggio grezzo: le posizioni si validano poi contro le mappe attuali.
  const renamed = isSaveRecord(persisted) ? (savedVersion < LOCATION_RENAME_VERSION ? renameLegacySaveLocations(persisted) : persisted) : {}
  // Pitture dei Percorsi 13–15 riallineate (1° dicembre 2026): quelle tre mappe ripartono dall'ingresso.
  const p = isSaveRecord(persisted) && savedVersion < PAINTING_REALIGN_VERSION
    ? { ...renamed, posizioniLocali1: dropRealignedLocalPositions(renamed.posizioniLocali1), posizioniLocali2: dropRealignedLocalPositions(renamed.posizioniLocali2) }
    : renamed
  if (persisted !== undefined && !isSaveRecord(persisted)) warn('Il salvataggio non era valido: recuperate le impostazioni iniziali.')
  const turn = isSaveRecord(p.turnoOverworld) ? p.turnoOverworld : {}
  const turnoOverworld: StatoTurnoOverworld = {
    giocatoreAttivo: turn.giocatoreAttivo === 2 ? 2 : 1,
    azioniRimaste: finite(turn.azioniRimaste) && Number.isInteger(turn.azioniRimaste) ? Math.min(2, Math.max(0, turn.azioniRimaste)) : 2,
    ...(turn.interazioneUsata === true ? { interazioneUsata: true as const } : {}),
    ...(turn.interazioneUsata === true && typeof turn.interazionePunto === 'string' && turn.interazionePunto.length <= 200 ? { interazionePunto: turn.interazionePunto } : {}),
    ...(turn.interazioneUsata === true && typeof turn.negozioPagato === 'string' && turn.negozioPagato.length <= 200 ? { negozioPagato: turn.negozioPagato } : {}),
  }
  if (p.turnoOverworld !== undefined && (turn.giocatoreAttivo !== turnoOverworld.giocatoreAttivo || turn.azioniRimaste !== turnoOverworld.azioniRimaste)) warn('Recuperato il turno della mappa.')
  const state: GameSaveState = {
    league: normalizeLeagueState(p.league, (v) => restorePokemon(v, warn, 'Squadra del Campione'), warn),
    giocatore1: restorePlayer(p.giocatore1, fallback.giocatore1, warn), giocatore2: restorePlayer(p.giocatore2, fallback.giocatore2, warn),
    soloSprite: p.soloSprite === 1 || p.soloSprite === 2 ? p.soloSprite : undefined,
    giocatoreAttivo: p.giocatoreAttivo === 2 ? 2 : 1,
    rivaleStarterId: finite(p.rivaleStarterId) && !!getPokemon(p.rivaleStarterId) ? p.rivaleStarterId : null,
    battaglia: restoreBattle(p.battaglia, warn), scenaCorrente: restoreNavigation(p.scenaCorrente, fallback.scenaCorrente, warn)!,
    scenaPrecedente: restoreNavigation(p.scenaPrecedente, null, warn), posizione1: restorePosition(p.posizione1, warn, 'Giocatore 1'),
    posizione2: restorePosition(p.posizione2, warn, 'Giocatore 2'), turnoOverworld,
    posizioniLocali1: restoreLocalPositions(p.posizioniLocali1, warn), posizioniLocali2: restoreLocalPositions(p.posizioniLocali2, warn),
    audioMuted: typeof p.audioMuted === 'boolean' ? p.audioMuted : fallback.audioMuted,
    interactionProgress: normalizeInteractionProgress(p.interactionProgress),
    fallbackLocationActivity: isSaveRecord(p.fallbackLocationActivity)
      && (p.fallbackLocationActivity.playerId === 1 || p.fallbackLocationActivity.playerId === 2)
      && typeof p.fallbackLocationActivity.location === 'string'
      ? { playerId: p.fallbackLocationActivity.playerId, location: p.fallbackLocationActivity.location }
      : null,
    arkadex: normalizeArkadexProgress(p.arkadex), matchLog: normalizeMatchLog(p.matchLog),
  }
  restoreInstanceIdentity(state, warn)
  state.dataVersion = GAME_DATA_VERSION
  if (isSaveRecord(persisted) && savedVersion < DATABASE_TRAINERS_VERSION) migrateLegacyCampaign(state, warn)
  // Obsolete management routes must not strand a still-valid battle behind the map.
  if (isLegacyNavigation(p.scenaCorrente) && state.battaglia) state.scenaCorrente = { scena: 'battaglia' }
  state.arkadex = deriveArkadexProgress(state.arkadex, state)
  if (state.battaglia?.leagueBattle) {
    const reference = state.battaglia.leagueBattle
    const progress = state.league.players[reference.playerId]
    const opponent = state.league.config ? leagueTrainer(state.league.config, reference.stageIndex, reference.playerId) : null
    if (!opponent || progress.status !== 'running' || progress.runId !== reference.runId || progress.nextStage !== reference.stageIndex
      || state.giocatoreAttivo !== reference.playerId || state.battaglia.tipo !== 'PVP') {
      state.battaglia = null
      state.scenaCorrente = { scena: 'lega' }
      warn('Il riferimento alla battaglia della Lega non coincide con il progresso: riprendi dall’ingresso della Lega.')
    } else state.battaglia = { ...state.battaglia, leagueOpponent: opponent, allenatoreId: opponent.id }
  } else if (state.battaglia?.luogoRitorno === 'lega') {
    state.battaglia = null
    state.scenaCorrente = { scena: 'lega' }
    warn('Rimossa una battaglia della Lega priva di riferimento.')
  }
  const runningPlayer = ([1, 2] as const).find((id) => state.league.players[id].status === 'running')
  if (runningPlayer) {
    const other = runningPlayer === 1 ? 2 : 1
    if (state.league.players[other].status === 'running') {
      state.league.players[other] = { ...state.league.players[other], status: 'defeated' }
      warn('Due tentativi della Lega risultavano simultanei: recuperato il primo tentativo.')
    }
    state.giocatoreAttivo = runningPlayer
    state.turnoOverworld = { giocatoreAttivo: runningPlayer, azioniRimaste: 0 }
    // 9 dicembre 2026: la Lega è una mappa normale. Un vecchio tentativo fermo fra due incontri si chiude; quello con una
    // battaglia in corso si conclude come prima.
    if (!state.battaglia?.leagueBattle) {
      state.league.players[runningPlayer] = { ...state.league.players[runningPlayer], status: 'defeated' }
      warn('La Lega ora è la mappa delle Sale della Lega: il vecchio tentativo è stato chiuso.')
    }
  }
  // 11 dicembre 2026: fino ad allora il ricaricamento scartava la vittoria della Lega come mappa. Chi ha già battuto i suoi
  // quattro Superquattro la ritrova; se nessuno era Campione, lo diventa (il giocatore 1 se l'hanno battuti entrambi).
  for (const id of [1, 2] as const) {
    const player = id === 1 ? state.giocatore1 : state.giocatore2
    if (state.league.players[id].status === 'completed' || !hasWonLeague(player, id)) continue
    const runId = `lega-mappa-${id}`
    state.league = { ...state.league,
      players: { ...state.league.players, [id]: { ...state.league.players[id], runId, status: 'completed', nextStage: 4, completedStages: [0, 1, 2, 3], stageCompleted: true } },
      winner: state.league.winner ?? { playerId: id, name: player.nome, team: player.squadra.map((pokemon) => ({ ...pokemon })), runId, completedAt: new Date().toISOString() } }
    warn(`${player.nome} aveva già battuto i suoi Superquattro: vittoria della Lega ripristinata.`)
  }
  // 11 dicembre 2026 (richiesta dell'utente): i volantini di Eleonora vanno a entrambi i giocatori. Nelle partite in cui
  // li ha presi uno solo, l'altro li riceve ora e l'interazione diventa conclusa per entrambi (una volta sola).
  const flyers = ELEONORA_FLYERS_ID
  const progress = state.interactionProgress
  const tookFlyers = ([1, 2] as const).filter((id) => progress[id === 1 ? 'completed1' : 'completed2'].includes(flyers))
  if (tookFlyers.length === 1 && !progress.completedShared.includes(flyers)) {
    const missing = tookFlyers[0] === 1 ? 2 : 1
    const key = missing === 1 ? 'giocatore1' : 'giocatore2'
    const player = state[key]
    state[key] = { ...player, inventario: { ...player.inventario, volantino: (player.inventario.volantino ?? 0) + 5 } }
    state.interactionProgress = { ...progress, completedShared: [...progress.completedShared, flyers] }
    warn(`${player.nome || `Giocatore ${missing}`} riceve i 5 volantini di Eleonora: ora li prendono entrambi i giocatori.`)
  }
  // La vecchia schermata della Lega resta solo per concludere una battaglia della Lega salvata prima del 9 dicembre 2026.
  if (state.scenaCorrente.scena === 'lega' && !state.battaglia?.leagueBattle && state.league.players[state.giocatoreAttivo].status !== 'running')
    state.scenaCorrente = { scena: 'mappa-principale' }
  for (const player of [state.giocatore1, state.giocatore2]) {
    if (!isTeamWithinLevelCap(player.squadra)) warn(`Giocatore ${player.id}: ${teamCapMessage(player.squadra)} Livelli e HP sono stati conservati.`)
  }
  if (state.scenaCorrente.scena === 'battaglia' && !state.battaglia) state.scenaCorrente = { scena: 'mappa-principale' }
  for (const id of [1, 2] as const) {
    const positionKey = id === 1 ? 'posizione1' : 'posizione2'
    const hidden = getHiddenLocation(state[positionKey].luogo)
    if (hidden && isSecretLocationPosition(state[positionKey]) && !canEnterHiddenLocation(state[id === 1 ? 'giocatore1' : 'giocatore2'], hidden.id)) {
      state[positionKey] = mainMapPosition(hidden.origin)
      warn(`Giocatore ${id}: il luogo segreto resta bloccato fino alle otto palestre.`)
    }
  }
  const playerKey = state.giocatoreAttivo === 1 ? 'giocatore1' : 'giocatore2'
  const positionKey = state.giocatoreAttivo === 1 ? 'posizione1' : 'posizione2'
  const permitted = (scene: NavigazioneScena) => !isHiddenLocation(scene.payload?.luogo as string | undefined)
    || scene.scena === 'percorso' && canAccessSecretLocation(state[playerKey], state[positionKey], scene.payload?.luogo as string)
  if (!permitted(state.scenaCorrente)) state.scenaCorrente = { scena: 'mappa-principale' }
  if (state.scenaPrecedente && !permitted(state.scenaPrecedente)) state.scenaPrecedente = null
  if (isHiddenLocation(state.battaglia?.luogoRitorno) && !canAccessSecretLocation(state[playerKey], state[positionKey], state.battaglia?.luogoRitorno)) {
    state.battaglia = null
    if (state.scenaCorrente.scena === 'battaglia') state.scenaCorrente = { scena: 'mappa-principale' }
  }
  if (!state.battaglia && state.interactionProgress.pendingBattle) {
    state.interactionProgress = { ...state.interactionProgress, pendingBattle: null }
    warn('Rimosso il riferimento a una sfida non più disponibile; i progressi già completati restano salvati.')
  }
  return { state, warnings }
}

/** Never serializes functions, UI settings from other stores or unknown root fields. */
export function serializeGameState(state: GameSaveState): Record<string, unknown> {
  const player = (g: StatoGiocatore) => ({ ...g,
    squadra: g.squadra.map(clearStoredExperience),
    deposito: Object.fromEntries(Object.entries(g.deposito).map(([slot, pokemon]) => [slot, clearStoredExperience(pokemon)])),
    cespugliVisitati: [...g.cespugliVisitati], allenatoriSconfitti: [...g.allenatoriSconfitti]})
  const battaglia = state.battaglia ? { ...state.battaglia,
    ...(state.battaglia.cronaca ? { cronaca: normalizeBattleChronicle(state.battaglia.cronaca) } : {}),
    pokemonA: clearStoredExperience(state.battaglia.pokemonA), pokemonB: clearStoredExperience(state.battaglia.pokemonB),
    ...(state.battaglia.squadraA ? { squadraA: state.battaglia.squadraA.map(clearStoredExperience) } : {}),
    ...(state.battaglia.squadraB ? { squadraB: state.battaglia.squadraB.map(clearStoredExperience) } : {}),
  } : null
  return {
    dataVersion: GAME_DATA_VERSION,
    ...(state.soloSprite ? { soloSprite: state.soloSprite } : {}),
    giocatore1: player(state.giocatore1), giocatore2: player(state.giocatore2), giocatoreAttivo: state.giocatoreAttivo,
    battaglia, rivaleStarterId: state.rivaleStarterId, posizione1: state.posizione1, posizione2: state.posizione2,
    turnoOverworld: state.turnoOverworld, posizioniLocali1: state.posizioniLocali1, posizioniLocali2: state.posizioniLocali2,
    scenaCorrente: state.scenaCorrente, scenaPrecedente: state.scenaPrecedente, audioMuted: state.audioMuted,
    interactionProgress: state.interactionProgress,
    fallbackLocationActivity: state.fallbackLocationActivity ?? null,
    arkadex: state.arkadex, matchLog: state.matchLog, league: state.league,
  }
}
