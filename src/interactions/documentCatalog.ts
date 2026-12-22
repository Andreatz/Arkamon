/**
 * Contenuti del documento INTERAZIONI.pdf (1° dicembre 2026), caricati a parte rispetto all'avvio.
 * Le interazioni sono generate da `scripts/data/interazioni-documento/build.py` (schedatura in
 * `spec.py`, con i numeri dei pallini delle foto): non modificare a mano il JSON.
 */
import { DOCUMENT_RESET_BELOW } from './documentReset'
import type { DocumentContent } from './builtInCatalog'
import { BUILT_IN_INTERACTIONS, BUILT_IN_ROAD_BLOCKS } from './builtInCatalog'
import { MAIN_MAP_BLOCK_ID, type InteractionDefinition, type RoadBlockDefinition } from './types'
import data from './documentInteractions.json'
import documentChanges from './documentUpdates.json'

/**
 * Revisione 3 (1° dicembre 2026): meccanismi mancanti (sfide fra i giocatori, monete degli allenatori tirchi,
 * furto a Foggia, gara delle Fusioni, Teletrasporto, Gran Recap). Le voci cambiate si aggiornano nei
 * cataloghi salvati solo se identiche alla revisione 2.
 */
export const DOCUMENT_REVISION = 21
// Revisione 21: il comizio di Trono si svolge al punto 40 di Civitavecchia.
// Revisione 20: nuovi livelli del Database e ordine delle sfide nei Percorsi 5 e 10.
// Revisione 19 (11 dicembre 2026, richiesta dell'utente): i 5 volantini di Eleonora a Piacenza li ricevono entrambi i giocatori
// quando uno dei due le parla (interazione condivisa con premio per entrambi).
// Revisione 18 (9 dicembre 2026, richieste dell'utente): la Lega è una mappa normale. Nelle Sale della Lega (Lega_2) i Superquattro
// sono allenatori in sequenza (1–4 del giocatore 1, 5–8 del giocatore 2) e il Rivale è il Campione facoltativo al pallino 10;
// l'arena non ha più «Entra nella Lega».
// Revisione 4 (3 dicembre 2026, decisione dell'utente): nei Percorsi 1, 2, 6, 7, 9 e 13 non si incontrano più i personaggi senza nome.
// Revisione 5 (4 dicembre 2026, decisione dell'utente): i sei «scappati di casa» sono individui (Zeccarossa, Six, Juddepi, Ggino,
// Vincent, Aut); allo Stadio di Pescara compaiono I Fan, The Man, W4kk0 e il Bagarino sospetto.
// Revisione 6 (4 dicembre 2026, decisione dell'utente): tutte le interazioni salvate si tolgono e si ricreano dai contenuti
// del gioco, ognuna sul suo pallino (`reset`). Le modifiche della regia precedenti si perdono.
// Revisione 7 (4 dicembre 2026, decisione dell'utente): il Superquattro Brenda si chiama FedeAsc (Database e indizi della Via Vittoria).
// Revisione 8 (5 dicembre 2026, decisioni dell'utente): Poggio esce una volta sola dalla prima palestra e dà 10 Sacchettini a ciascun giocatore;
// il passante snob di Milano ha una battuta per il giocatore 1 (Maggi) e una per il giocatore 2 (Melia) su entrambi i pallini.
// Revisione 9 (5 dicembre 2026, decisione dell'utente): il capopalestra di Milano Dimi si chiama Dimitri.
// Revisione 10 (6 dicembre 2026, richiesta dell'utente): a Pordenone, pallino 9, la mamma dà 1.000 monete a ciascun giocatore (una volta sola).
// Revisione 11 (7 dicembre 2026, richieste dell'utente): volantini con la prova «Affare o Fuffa?» giocata fuori dal gioco (Successo o
// Fallimento, il pallino va al primo che arriva); la Casa di Asso vale per entrambi; il biglietto del traghetto vale per sempre;
// i ritratti di Eddy e Paz erano invertiti; Percorso 5 chiuso fino ad Asso, Percorso 8 chiuso fino al risveglio dell'Etna.
// Revisione 12 (7 dicembre 2026, sera, richiesta dell'utente): dopo Luca e Matteo i teletrasporti dell'Etna portano ai Draghi del
// Mulinello (Percorso 8) e del Vesuvio (luogo leggendario del Percorso 12), da sconfiggere senza cattura; poi il ritorno all'uscita
// dell'Etna con l'epilogo (Sara, Vik, Ben) e l'Abbonamento di AnimeeTopi.
// Revisione 13 (7 dicembre 2026, notte, richiesta dell'utente «risolvi i problemi delle interazioni»): telefonata del Prof. dopo
// l'Abbonamento, Fausto a Piacenza e i tre sigilli dopo la telefonata, rito di fusione a Pordenone (Poggio ruba Triniton); Arena con
// 5 medaglie e Poggio solo per chi perde; Percorso 3 chiuso fino all'arresto del Team Towers, con l'Alpinista; nave per Palermo dopo
// Ettore e Marco Cugia; Superpozione al 23 del Percorso 5.
// Revisione 14 (8 dicembre 2026, richiesta dell'utente): Questura e Asciugamano di Foggia solo dopo la palestra di Foggia.
// Revisione 15 (8 dicembre 2026, pomeriggio, richiesta dell'utente): cespugli vicino agli ingressi e allenatori in ordine di
// forza verso le uscite, nei percorsi e nelle città (`redistribute.py` del generatore).
// Revisione 16 (8 dicembre 2026, sera, richieste dell'utente): strade chiuse dopo il percorso che segue una palestra non completata,
// AnimeeTopi dà anche un Sacchettino Supremo a testa, porte dei leggendari dei Percorsi 3 e 11 aperte dopo la Via Vittoria.
// Revisione 17 (8 dicembre 2026, notte, richieste dell'utente): Voider e Oniros al livello 78; a Foggia il furto manda in Questura a
// sporgere denuncia (il verbale lo dà la Questura); la gara del Prof. si annuncia all'arrivo sul Percorso 12.

const changes = documentChanges as { updates: { before: InteractionDefinition; after: InteractionDefinition }[]; removals: InteractionDefinition[] }

const interactions = data as InteractionDefinition[]

const BENIAMINO = 'doc-reggiocalabria-beniamino'

const ASSO = 233
const RISVEGLIO_ETNA = 'doc-nascondiglio-team-towers-risveglio'
const ARRESTO_TEAM_TOWERS = 'doc-nascondiglio-team-towers-epilogo-arresto'

/**
 * Palestre lungo la strada (8 dicembre 2026, richiesta dell'utente): finché un giocatore non completa la palestra di una città
 * (vincendola o perdendola due volte) può arrivare al massimo al percorso successivo; la strada oltre resta chiusa per lui.
 * Torino usa il blocco del Percorso 5 qui sotto.
 */
const GYM_GATES: { gym: number; city: string; leader: string; roads: [string, string][] }[] = [
  { gym: 203, city: 'Venezia', leader: 'Pelle', roads: [['Percorso_1', 'Piacenza']] },
  { gym: 220, city: 'Milano', leader: 'Dimitri', roads: [['Percorso_2', 'Percorso_4']] },
  { gym: 242, city: 'Grosseto', leader: 'Sara', roads: [['Percorso_7', 'Cagliari']] },
  { gym: 253, city: 'Cagliari', leader: 'Andrea', roads: [['Cagliari', 'Palermo'], ['Percorso_8', 'Palermo']] },
  { gym: 258, city: 'Palermo', leader: 'Vik', roads: [['Percorso_9', 'ReggioCalabria']] },
  { gym: 287, city: 'Foggia', leader: 'Falsh', roads: [['Percorso_12', 'Napoli'], ['Percorso_12', 'Percorso_13']] },
  { gym: 296, city: 'Napoli', leader: 'Med', roads: [['Percorso_13', 'Percorso_14']] },
]

const gymGateBlocks: RoadBlockDefinition[] = GYM_GATES.map(({ gym, city, leader, roads }) => ({
  id: `palestra-${city.toLowerCase()}-prima-di-proseguire`, mapId: MAIN_MAP_BLOCK_ID, title: `Palestra di ${city} da completare`, enabled: true,
  message: `Prima di proseguire affronta la palestra di ${city}: la strada si apre dopo la vittoria contro ${leader} o dopo due sconfitte.`,
  roads, nodes: [], unlock: { league: false, gymIds: [gym], completedInteractions: [] },
}))

const roadBlocks: RoadBlockDefinition[] = [
  ...gymGateBlocks,
  // 7 dicembre 2026 (richiesta dell'utente): il Percorso 5 è chiuso finché il giocatore non batte Asso a Torino; dal Percorso 4
  // si va direttamente al Percorso 6.
  { id: 'doc-percorso-5-chiuso-fino-ad-asso', mapId: MAIN_MAP_BLOCK_ID, title: 'Percorso 5 chiuso', enabled: true,
    message: 'Il Percorso 5 si apre dopo la vittoria contro Asso, il capopalestra di Torino, o dopo due sconfitte.',
    roads: [['Percorso_4', 'Percorso_5'], ['Percorso_5', 'Percorso_6'], ['Percorso_5', 'Grosseto']], nodes: [],
    unlock: { league: false, gymIds: [ASSO], completedInteractions: [] } },
  // 7 dicembre 2026: da Cagliari a Palermo si va in nave; il Percorso 8 si riapre dopo gli eventi dell'Etna.
  { id: 'doc-percorso-8-chiuso-fino-all-etna', mapId: MAIN_MAP_BLOCK_ID, title: 'Percorso 8 chiuso', enabled: true,
    message: 'Il Percorso 8 è chiuso: fra Cagliari e Palermo si viaggia in nave. Si riapre dopo gli eventi dell’Etna.',
    roads: [['Cagliari', 'Percorso_8'], ['Percorso_8', 'Palermo']], nodes: [],
    unlock: { league: false, gymIds: [], completedInteractions: [RISVEGLIO_ETNA] } },
  // 7 dicembre 2026 (notte): «PERCORSO 3: chiuso — Torna più tardi!»; il giornale di Pescara lo dà riaperto dopo l'arresto del Team Towers.
  { id: 'doc-percorso-3-chiuso-fino-all-arresto', mapId: MAIN_MAP_BLOCK_ID, title: 'Percorso 3 chiuso', enabled: true,
    message: '«Torna più tardi!» I sentieri alpini sopra Milano sono sbarrati: si riaprono dopo l’arresto del Team Towers.',
    roads: [['Milano', 'Percorso_3']], nodes: [], unlock: { league: false, gymIds: [], completedInteractions: [ARRESTO_TEAM_TOWERS] } },
  // 7 dicembre 2026 (notte): il molo 24 di Cagliari è libero solo dopo aver battuto Ettore e Marco Cugia.
  { id: 'doc-nave-palermo-dopo-ettore-e-marco', mapId: MAIN_MAP_BLOCK_ID, title: 'Molo presidiato', enabled: true,
    message: 'Il molo è presidiato: la nave per Palermo parte solo dopo che Ettore e Marco Cugia sono stati battuti.',
    roads: [['Cagliari', 'Palermo']], nodes: [], unlock: { league: false, gymIds: [], completedInteractions: ['doc-cagliari-ettore', 'doc-cagliari-marco-cugia'] } },
  // «Le uscite 22–20 sono sbarrate» finché il sindaco non confessa: il Punto 22 è `n1`; il 20 è l'ingresso della mappa.
  { id: 'doc-reggio-uscita-sbarrata', mapId: 'ReggioCalabria', title: 'Uscita sbarrata', enabled: true,
    message: 'Le pattuglie hanno sigillato la città: nessuno esce fino a nuovo ordine.', roads: [], nodes: ['n1'],
    unlock: { league: false, gymIds: [], completedInteractions: [BENIAMINO] } },
  // Il posto di blocco sul Percorso 9 lascia entrare nell'Etna solo con le divise del Team Towers.
  { id: 'doc-etna-posto-di-blocco', mapId: MAIN_MAP_BLOCK_ID, title: 'Posto di blocco verso l’Etna', enabled: true,
    message: '«Alt! Questa strada verso l’Etna è inaccessibile per forte attività vulcanica!» Servono le divise del Team Towers.',
    roads: [['Percorso_9', 'Nascondiglio_Team_Towers']], nodes: [], unlock: { league: false, gymIds: [], completedInteractions: [BENIAMINO] } },
]

/**
 * 8 dicembre 2026 (richiesta dell'utente): le porte dei luoghi leggendari dei Percorsi 3 e 11 si aprono dopo la Via Vittoria,
 * cioè quando il giocatore arriva a Roma dal Percorso 15 (`fine-via-vittoria`, un pallino per giocatore). Il Percorso 12 resta
 * legato alla Lega. I cataloghi salvati si aggiornano solo se la regia non ha modificato le porte.
 */
const FINE_VIA_VITTORIA = ['doc-roma-fine-via-vittoria', 'doc-roma-fine-via-vittoria-42']
const legendaryDoorUpdates = ([3, 11] as const).flatMap((route) => {
  const before = BUILT_IN_ROAD_BLOCKS.find((block) => block.id === `porta-leggendario-percorso-${route}`)
  if (!before) return []
  return [{ before, after: { ...before, message: 'Il passaggio si aprirà dopo la Via Vittoria, all’arrivo a Roma.',
    unlock: { league: false, gymIds: [], completedInteractions: [], anyCompletedInteractions: FINE_VIA_VITTORIA } } }]
})
const ASSO_BLOCK_BEFORE: RoadBlockDefinition = { ...roadBlocks.find((block) => block.id === 'doc-percorso-5-chiuso-fino-ad-asso')!,
  message: 'Il Percorso 5 si apre dopo la vittoria contro Asso, il capopalestra di Torino.' }

/** La postazione del codice richiede le quattro coppie di luogotenenti (N, I, P, O). */
const postazione = BUILT_IN_INTERACTIONS.find((entry) => entry.id === 'nascondiglio-postazione-codice')!
const lieutenants = ['ingiustamente', 'bluedryze', 'bradipop', 'tabernacolo', 'sara', 'marta', 'elena', 'concetto']
  .map((slug) => `doc-nascondiglio-team-towers-${slug}`)

export const DOCUMENT_CONTENT: DocumentContent = {
  revision: DOCUMENT_REVISION,
  reset: { below: DOCUMENT_RESET_BELOW, fresh: () => ({ interactions: structuredClone([...BUILT_IN_INTERACTIONS]), roadBlocks: structuredClone([...BUILT_IN_ROAD_BLOCKS]) }) },
  interactions,
  roadBlocks,
  removals: changes.removals,
  roadBlockUpdates: [...legendaryDoorUpdates,
    { before: ASSO_BLOCK_BEFORE, after: roadBlocks.find((block) => block.id === 'doc-percorso-5-chiuso-fino-ad-asso')! }],
  updates: [...changes.updates, {
    before: postazione,
    after: { ...postazione, scope: 'shared', dialogue: 'Il tastierino accetta il codice alfanumerico raccolto dai luogotenenti: N, I, P, O. Le porte del quartier generale si aprono.',
      requirements: { ...postazione.requirements, completedInteractions: lieutenants } },
  }],
}
