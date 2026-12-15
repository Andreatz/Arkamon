import type { AudienceRoundRequest } from '@/audience/types'
import type { SeededRandomState } from '@/challenges/types'

/**
 * Tipi del dominio Arkamon.
 * Questi tipi rappresentano l'intero modello di gioco e sono condivisi
 * tra engine, store e componenti UI.
 */

// =============================================================
// TIPI BASE
// =============================================================

export type TipoPokemon =
  | 'Normale'
  | 'Elettro'
  | 'Fuoco'
  | 'Terra'
  | 'Acqua'
  | 'Erba'
  | 'Oscurità'
  | 'Psico'

export type CategoriaHP = 'Lenta' | 'Media' | 'Veloce' | 'Leggendaria'

export type Probabilita = 'Comune' | 'Medio' | 'Difficile'

export type TipoAllenatore = 'PVP' | 'NPC' | 'Capopalestra' | 'Superquattro' | 'Campione'

export type TipoBattaglia = 'Selvatico' | 'NPC' | 'PVP'

export type Lato = 'A' | 'B'

/** Stati alterati di un pokemon in battaglia (porting roadmap Fase B). */
export type StatoAlterato = 'Paralizzato' | 'Confuso' | 'Addormentato' | 'Avvelenato'

/** Stato attivo: -1 indica durata indefinita. La paralisi termina solo con una cura. */
export interface Stato {
  tipo: StatoAlterato
  /** Sonno: 3 = primo turno obbligatorio ancora da saltare, 2/1 = turni con tiro di risveglio. */
  turniRimanenti: number
  /** Tick di veleno già applicati; assente nei vecchi salvataggi equivale a 0. */
  turniTrascorsi?: number
}

// =============================================================
// DATI STATICI (JSON)
// =============================================================

/** Definizione di una specie di Pokémon (dal foglio Pokemon_Base) */
export interface PokemonSpecie {
  id: number
  nome: string
  categoria: CategoriaHP
  tipo: TipoPokemon
  hpBase: number
  /** ID delle 3 mosse possedute. 0 = nessuna */
  mosse: [number, number, number]
  /** Livello di evoluzione, null se non evolve */
  livelloEvoluzione: number | null
  /** ID della specie evoluta, null se non evolve */
  evoluzioneId: number | null
  /** Tasso base di cattura (0-5, più alto = più facile) */
  tassoCattura: number
}

/** Definizione di una mossa (dal foglio Mosse) */
export interface MossaDef {
  id: number
  nome: string
  tipo: TipoPokemon
  /** Effetto speciale (es. "CURA", "RIDUZIONE"), null se nessuno */
  effetto: string | null
  /** Valore numerico associato all'effetto */
  valoreEffetto: number | null
  /** Mossa che applica soltanto uno stato: nessun danno, tiro offensivo o Suprema. */
  soloStato?: boolean
  /** Regola delle mosse Status del Database (src/data/statusMoveRules.json). */
  regolaStato?: string
  /** Livello da cui la mossa è disponibile ("Dal Lvl 22" nel Database). */
  livelloMinimo?: number
  /** Precisione su 10 (legenda del foglio): si tira un d10 e la mossa riesce con un valore ≤ precisione. */
  precisione?: number
  /** Usi massimi per lotta di ciascun Arkamon (es. «Ripristina tanti HP»: 3). */
  usiMassimi?: number
  /** Mossa prioritaria: un Arkamon paralizzato può usarla prima dell'avversario («Cura paralisi»). */
  priorita?: boolean
  /** Numero di dadi D6 per livello {"5": 1, "6": 1, ...} */
  dadiPerLivello: Record<string, number>
  /** Incremento fisso per livello {"5": 0, "6": 0, ...} */
  incrementoPerLivello: Record<string, number>
}

/** Tabella di efficacia dei tipi */
export interface TabellaTipi {
  tipi: TipoPokemon[]
  /** efficacia[attaccante][difensore] = moltiplicatore (2, 1 o 0,5; superefficace ×2 dal 7 dicembre 2026) */
  efficacia: Record<TipoPokemon, Record<TipoPokemon, number>>
}

/** Configurazione di un luogo della mappa */
export interface Mappa {
  nome: string
  idDiapositiva: number | null
}

/** Un possibile incontro selvatico in un cespuglio */
export interface IncontroSelvatico {
  luogo: string
  cespuglio: string // 'A', 'B', 'C', 'D'
  pokemonId: number
  probabilita: Probabilita
  livelloMin: number
  livelloMax: number
}

/** Un allenatore (NPC, capopalestra o rivale) */
export interface AllenatoreDef {
  id: number
  nome: string
  luogo: string
  tipo: TipoAllenatore
  /** pokemonId 0 nello slot 1 del rivale = starter scartato dai giocatori. */
  squadra: { pokemonId: number; livello: number }[]
  /** Il rivale: lo slot 1 diventa la sua linea di starter. */
  rivale?: boolean
  /** Monete vinte battendolo e perse perdendo (colonne Guadagno e Perdita del Database, 7 dicembre 2026). */
  guadagno?: number
  perdita?: number
}

// =============================================================
// STATO RUNTIME (cosa cambia durante una partita)
// =============================================================

/** Istanza viva di un Pokémon (uno dei 6 in squadra o nel deposito) */
export interface PokemonIstanza {
  /** ID univoco dell'istanza, per distinguere due Vyrath con stessa specie */
  istanzaId: string
  /** ID della specie corrente (cambia se si evolve) */
  specieId: number
  /** Nome custom o nome della specie */
  nome: string
  livello: number
  /** HP correnti */
  hp: number
  /** XP guadagnati al livello attuale */
  xp: number
  /** Stato alterato attivo (se presente). Pulito a fine battaglia. */
  stato?: Stato
  /** Turni restanti di immunità dagli stati (mossa Status del Database). Solo in battaglia. */
  immunitaStati?: number
}

/** Identificatori degli oggetti supportati. */
export type OggettoId = 'potion' | 'super-potion' | 'hyper-potion' | 'max-potion' | 'revive' | 'antidote' | 'paralysis-heal' | 'awakening' | 'full-heal'
  | 'sacchettino' | 'mega-sacchettino' | 'ultra-sacchettino' | 'masterball' | 'boost-speed' | 'boost-damage' | 'special-scent' | 'bicycle' | 'scooter'
  /** Missione dei volantini del negozio Bici & Monopattino (1° dicembre 2026). */
  | 'volantino' | 'volantino-consegnato'
  /** Meccanismi del documento INTERAZIONI (1° dicembre 2026). */
  | 'abbonamento-spostamenti' | 'verbale-bicicletta' | 'verbale-monopattino' | 'cornetto-capobranco' | 'maglia-lazio' | 'libro-chrollo'
  | 'biglietto-traghetto'
  /** 7 dicembre 2026 (sera): chi perde all'Arena di Pescara sfida Poggio sul Percorso 15. */
  | 'sfida-poggio'

/** Stato di un singolo giocatore */
export interface StatoGiocatore {
  id: 1 | 2
  nome: string
  squadra: PokemonIstanza[] // max 6
  /** 30 box × 35 slot (impostazione classica). Sparse: solo gli slot occupati */
  deposito: Record<string, PokemonIstanza> // chiave: "box:slot" es. "1:5"
  /** Cespugli già visitati (formato: "Percorso_1:A") */
  cespugliVisitati: Set<string>
  /** Allenatori già sconfitti */
  allenatoriSconfitti: Set<number>
  /** Monete possedute (porting di Stato_Giocatore.Monete del VBA) */
  monete: number
  /** Inventario oggetti (id → quantità). 0 o assente = nessuno. */
  inventario: Partial<Record<OggettoId, number>>
  /** Sconfitte contro ciascun capopalestra (id → numero); dal 6 dicembre 2026 i tentativi per medaglia sono due. */
  sconfittePalestra?: Record<number, number>
}

/** Stato della battaglia in corso (analogo del foglio Battaglia_Corrente VBA) */
export interface StatoBattaglia {
  /** Boost del Database usati dal giocatore in questa sfida (oggetti della borsa). */
  boost?: { velocita?: boolean; danno?: boolean }
  /** League opponents are explicitly configured, not synthetic entries in the campaign catalog. */
  leagueOpponent?: AllenatoreDef
  leagueBattle?: { runId: string; stageIndex: number; playerId: 1 | 2 }
  /** Competitive battle randomness. Saved only with a settled checkpoint. */
  seeded?: SeededRandomState
  challengeActionCount?: number
  tipo: TipoBattaglia
  /**
   * Sfida 1 contro 1 fra i giocatori (1° dicembre 2026): lato A è lo sfidante, lato B una copia della squadra
   * dell'altro giocatore, che sceglie le sue mosse. Niente EXP e niente monete; a fine lotta entrambe le squadre sono in forma.
   */
  /** `origini` (8 dicembre 2026): id degli Arkamon dello sfidato copiati nella squadra B, nello stesso ordine; servono a riportargli i livelli guadagnati. */
  duello?: { sfidante: 1 | 2; avversario: 1 | 2; origini?: string[] }
  /** Lato A = giocatore principale, lato B = avversario */
  pokemonA: PokemonIstanza
  pokemonB: PokemonIstanza
  hpMaxA: number
  hpMaxB: number
  turnoCorrente: Lato
  /** Per battaglie NPC/PVP: squadre intere */
  squadraA?: PokemonIstanza[]
  squadraB?: PokemonIstanza[]
  /** Luogo di ritorno dopo la battaglia */
  luogoRitorno: string
  /** ID dell'allenatore avversario (se NPC/PVP) */
  allenatoreId?: number
  /** Log degli eventi della battaglia (per UI) */
  log: string[]
  /** Cronaca dei soli risultati già mostrati. Il tiro in preparazione non viene salvato. */
  cronaca?: BattleChronicle
  /** Flag per evoluzione in attesa post-battaglia */
  evoluzioneInAttesa: { istanzaId: string; nuovaSpecieId: number } | null
  /** Settled UI turn checkpoint; media playback itself restarts from the last settled turn. */
  checkpoint?: BattleCheckpoint
  /** Reward settlement is idempotent even if the game reloads before leaving the scene. */
  ricompenseApplicate?: boolean
  /** Selvatico che non si può catturare (7 dicembre 2026, Draghi Leggendari dell'Etna). */
  catturaVietata?: boolean
  /** Usi delle mosse limitate in questa lotta: istanzaId → id mossa → usi già fatti. */
  usiMosse?: UsiMosse
  /** Sfide importanti (capipalestra, rivale, Superquattro; 15 dicembre 2026): Suprema già usata e Arkamon che hanno già ricevuto una pozione. */
  limitiSfida?: { suprema?: boolean; pozioni?: string[] }
  /** EXP condivisa: id dell'avversario → tuoi Arkamon che lo hanno attaccato, dal meno al più recente. */
  attaccanti?: Record<string, string[]>
}

/** Contatore degli usi delle mosse con limite per lotta (es. 3 per «Ripristina tanti HP»). */
export type UsiMosse = Record<string, Record<string, number>>

export interface BattleCheckpoint {
  version: 1
  initialPriority: Lato
  actedThisRound: Lato[]
  phase: 'player' | 'opponent' | 'rival-move' | 'audience' | 'pass-player' | 'pass-rival' | 'switch' | 'ended'
  openingComplete: boolean
  outcome: 'vittoria' | 'sconfitta' | null
  switchRequest?: { motivo: string; prossimoPasso: 'passaAdA' | 'passaAB' }
  evolutions: { istanzaId: string; oldSpecieId: number; newSpecieId: number }[]
  rivalMessages: string[]
  /** Distinguishes separate battles and B turns when a phone ballot is resumed. */
  audienceBattleId?: string
  opponentTurnNumber?: number
  /** Only public turn metadata; the host capability stays in its separate store. */
  audiencePending?: { sessionId: string; request: AudienceRoundRequest }
}

/** Risultato del calcolo di danno (per UI: HP barre, animazioni) */
export interface RisultatoMossa {
  attaccante: PokemonIstanza
  difensore: PokemonIstanza
  mossa: MossaDef
  numDadi: number
  incremento: number
  tiriDado: number[]
  dannoBase: number
  moltiplicatoreTipo: number
  /** Regola Arkamon: true quando il bersaglio è debole al tipo della mossa. */
  stab: boolean
  dannoFinale: number
  difensoreSvenuto: boolean
  messaggi: string[]
  /** Stato alterato innescato sul difensore (se la mossa ha effetto e il roll è passato) */
  statoApplicato?: StatoAlterato
  /** Autodanno subito dall'attaccante (es. mossa Suprema). 0/undefined se nessuno. */
  autodanno?: number
  /** Suprema risolta per questa azione; true significa danno normale ×2 e costo 50% HP massimi. */
  suprema?: boolean
  /** Tiro del d10 di precisione delle mosse di stato (assente se la mossa non ha precisione). */
  tiroPrecisione?: number
  /** True se il tiro di precisione ha fallito: nessuno stato applicato. */
  mancata?: boolean
}

export type BattleLogKind = 'opening' | 'attack' | 'status' | 'heal' | 'ko' | 'xp' | 'recoil' | 'winner' | 'switch' | 'capture' | 'audience' | 'outcome'

export interface BattleLogPokemon {
  instanceId: string
  speciesId: number
  name: string
  level: number
  hp: number
}

/** Numerical values come from the resolved action; reading/replaying never rolls dice. */
export interface BattleLogEvent {
  id: string
  kind: BattleLogKind
  side?: Lato
  title: string
  messages: string[]
  actor?: BattleLogPokemon
  target?: BattleLogPokemon
  dice?: number[]
  diceSum?: number
  increment?: number
  baseDamage?: number
  effectiveness?: number
  supreme?: boolean
  damage?: number
  hpBefore?: number
  hpAfter?: number
  xp?: number
  levelBefore?: number
  levelAfter?: number
  winnerSide?: Lato
}

export interface BattleChronicle {
  version: 1
  battleId: string
  nextSequence: number
  omittedEvents: number
  events: BattleLogEvent[]
}

// =============================================================
// OVERWORLD A GRIGLIA (Fase E)
// =============================================================

/** Posizione runtime di un avatar in overworld. */
export interface PosizioneAvatar {
  mappaId: string
  x: number
  y: number
  direzione: 'N' | 'S' | 'E' | 'O'
  /** Nodo occupato quando l'avatar si trova sulla mappa principale. */
  luogo?: string
  /** Luogo da cui è arrivato: decide l'ingresso della mappa locale (5 dicembre 2026). */
  provenienza?: string
}

/** Stato del turno overworld (sequenziale a turni A→B). */
export interface StatoTurnoOverworld {
  giocatoreAttivo: 1 | 2
  /** 2 a inizio turno: due movimenti oppure un movimento e un'interazione. */
  azioniRimaste: number
  /** Interazione già usata in questo turno: l'azione che resta è un movimento (5 dicembre 2026). */
  interazioneUsata?: true
  /** Pallino dell'interazione del turno (`luogo:pallino`): le altre interazioni dello stesso pallino restano possibili. */
  interazionePunto?: string
  /**
   * Arkastore aperto in questo turno (`luogo:pallino`, 7 dicembre 2026): entrare è l'interazione e consuma l'azione;
   * dentro si compra liberamente. Con l'ultima azione il turno passa quando si esce dal negozio.
   */
  negozioPagato?: string
}

/** Un nodo locale per ogni città/percorso visitato, indipendente dal nodo della mappa principale. */
export type PosizioniMappeLocali = Record<string, string>

// =============================================================
// SCENE / NAVIGAZIONE
// =============================================================

export type SceneId =
  | 'lega'
  | 'titolo'
  | 'laboratorio'
  | 'mappa-principale'
  | 'percorso'
  | 'citta'
  | 'palestra'
  | 'centro-pokemon'
  | 'battaglia'
  | 'deposito'
  | 'squadra'
  | 'evoluzione'

export interface NavigazioneScena {
  scena: SceneId
  /** Parametri opzionali (es. nome luogo per percorso/città) */
  payload?: Record<string, unknown>
}
