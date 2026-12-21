import { getMossa, getPokemon } from '@/data'
import {
  applicaMossaCura,
  applicaXPDopoKO,
  calcolaDanno,
  calcolaHPMax,
  determinaIniziativa,
  èMossaCura,
  mosseEsaurite,
  registraUsoMossa,
  risolviStatoInizioTurno,
  scegliMossaIA,
} from '@/engine/battleEngine'
import { resolveBattleAttack } from '@/engine/battleResolution'
import { teamProgressionLimit } from '@/engine/teamLevelCap'
import { nextBattleSide } from '@/components/battle/battleRoundOrder'
import type { Lato, PokemonIstanza, UsiMosse } from '@/types'

/**
 * Banco di prova headless: una lotta a squadre giocata con le stesse regole del motore
 * (iniziativa, ordine dei round, stati, usi delle mosse, cure, KO e livelli guadagnati).
 *
 * Semplificazioni dichiarate, valide per entrambi i lati:
 * - il giocatore sceglie le mosse con la stessa IA dell'avversario e non usa la Suprema;
 * - nessun boost, tentativo di cattura solo se richiesto dalla campagna;
 * - al KO entra il primo Arkamon ancora in piedi, nell'ordine della squadra.
 */

export type Rng = () => number

/** Mulberry32: deterministico, veloce e sufficiente per il Monte Carlo. */
export function seededRng(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface SimulatedBattle {
  winner: Lato
  actions: number
  /** KO inflitti dal lato A (il giocatore). */
  knockoutsByA: number
  /** Livelli guadagnati dal giocatore durante la lotta. */
  levelsGainedByA: number
  teamA: PokemonIstanza[]
}

const MAX_ACTIONS = 4000

function replace(team: PokemonIstanza[], pokemon: PokemonIstanza): PokemonIstanza[] {
  return team.map((member) => (member.istanzaId === pokemon.istanzaId ? pokemon : member))
}

function firstAlive(team: PokemonIstanza[]): PokemonIstanza | undefined {
  return team.find((member) => member.hp > 0)
}

function moveAt(pokemon: PokemonIstanza, index: 0 | 1 | 2) {
  const id = getPokemon(pokemon.specieId)?.mosse[index]
  return id ? getMossa(id) : undefined
}

/** Gioca una lotta completa. A è il giocatore (guadagna livelli), B l'avversario controllato dal gioco. */
export function simulateBattle(teamA: readonly PokemonIstanza[], teamB: readonly PokemonIstanza[], rng: Rng,
  capture?: (target: PokemonIstanza) => boolean | undefined, opening?: Lato): SimulatedBattle {
  let squadA = teamA.map((member) => ({ ...member }))
  let squadB = teamB.map((member) => ({ ...member }))
  let uses: UsiMosse | undefined
  let knockoutsByA = 0
  const startLevels = squadA.reduce((sum, member) => sum + member.livello, 0)

  const activeA = () => firstAlive(squadA)
  const activeB = () => firstAlive(squadB)
  const firstA = activeA(), firstB = activeB()
  if (!firstA || !firstB) {
    return { winner: firstA ? 'A' : 'B', actions: 0, knockoutsByA, levelsGainedByA: 0, teamA: squadA }
  }

  const initial = opening ?? determinaIniziativa(firstA.livello, firstB.livello, rng, firstA.stato?.tipo, firstB.stato?.tipo)
  const acted = new Set<Lato>()
  let side: Lato = initial
  let actions = 0

  const finish = (winner: Lato): SimulatedBattle => ({
    winner,
    actions,
    knockoutsByA,
    levelsGainedByA: squadA.reduce((sum, member) => sum + member.livello, 0) - startLevels,
    teamA: squadA,
  })

  /** Un turno di un lato. Restituisce il vincitore se la lotta è finita. */
  const act = (who: Lato): Lato | null => {
    const attacker = who === 'A' ? activeA() : activeB()
    const defender = who === 'A' ? activeB() : activeA()
    if (!attacker || !defender) return attacker ? who : who === 'A' ? 'B' : 'A'

    const hpMax = calcolaHPMax(attacker)
    // Un tentativo fallito consuma l'azione. Il chiamante scala il sacchettino.
    if (who === 'A' && capture && !attacker.stato) {
      const caught = capture(defender)
      if (caught !== undefined) return caught ? 'A' : null
    }
    const moveIndex = scegliMossaIA(attacker, defender, rng, mosseEsaurite(attacker, uses))
    const move = moveAt(attacker, moveIndex)
    const healing = !!move && èMossaCura(move)
    // Stesso ordine della scena: gli stati si risolvono prima dell'azione; la paralisi tira solo per un attacco.
    const status = risolviStatoInizioTurno(attacker, hpMax, rng, !healing)
    let current = status.istanza
    if (who === 'A') squadA = replace(squadA, current)
    else squadB = replace(squadB, current)

    if (current.hp <= 0) {
      // KO da veleno o confusione: il giocatore avversario prende comunque il premio.
      if (who === 'B') {
        const reward = applicaXPDopoKO(defender, attacker, current, teamProgressionLimit(squadA, defender.istanzaId))
        if (reward.xpAssegnata) knockoutsByA += 1
        squadA = replace(squadA, reward.istanza)
      }
      if (!firstAlive(squadA)) return 'B'
      if (!firstAlive(squadB)) return 'A'
      return null
    }
    if (!status.puoAgire || !move) return null

    uses = registraUsoMossa(uses, current.istanzaId, move)
    if (healing) {
      current = applicaMossaCura(current, move, hpMax).istanza
      if (who === 'A') squadA = replace(squadA, current)
      else squadB = replace(squadB, current)
      return null
    }

    const result = calcolaDanno(current, defender, moveIndex, rng, who === 'A' ? false : undefined)
    if (!result) return null
    const settlement = resolveBattleAttack(
      result,
      who,
      squadA,
      squadB,
      teamProgressionLimit(squadA, who === 'A' ? current.istanzaId : defender.istanzaId),
      100,
      false,
    )
    if (who === 'A' && settlement.attackerProgression.xpAssegnata) knockoutsByA += 1
    if (who === 'B' && settlement.defenderProgression?.xpAssegnata) knockoutsByA += 1
    squadA = settlement.squadA
    squadB = settlement.squadB
    return settlement.outcome ? (settlement.outcome === 'vittoria' ? 'A' : 'B') : null
  }

  while (actions < MAX_ACTIONS) {
    actions += 1
    const winner = act(side)
    if (winner) return finish(winner)
    side = nextBattleSide(acted, side)
  }
  // Stallo (mai osservato con i dati attuali): conta come sconfitta del giocatore.
  return finish('B')
}
