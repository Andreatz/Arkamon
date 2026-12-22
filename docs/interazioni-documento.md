# Contenuti del documento INTERAZIONI (1° dicembre 2026)

Il documento INTERAZIONI.pdf dell'utente, con il Database del 1° dicembre, è ora contenuto del gioco: 441 interazioni su 33 mappe (revisione 5: i meccanismi descritti sotto, i sei «scappati di casa» come individui e lo Stadio di Pescara completo; la revisione 6 azzera i cataloghi salvati), più 2 strade bloccate e la postazione del codice dell'Etna aggiornata.

| Tipo | Quante |
| --- | ---: |
| Battaglie (allenatori, capipalestra, luogotenenti, capi del Team Towers) | 129 |
| Dialoghi, luoghi, oggetti a terra, edicole, venditori, eventi | 196 |
| Cespugli e Safari | 82 |
| Fermi (volantini, carcere, concerto) | 16 |
| Arkamarket | 12 |
| Sfide fra i giocatori (Fontana di Civitavecchia, Arena di Pescara) | 2 |
| Furti dopo la vittoria (Foggia) | 2 |
| Viaggio (traghetto di Civitavecchia) | 1 |
| Riepilogo della gara (Mhanz) | 1 |

## Da dove vengono

- **Schedatura**: `scripts/data/interazioni-documento/spec.py`, mappa per mappa, con i numeri dei pallini delle foto «Interazioni». Dove il documento dà lettere (Venezia, Piacenza, Milano, Torino) i numeri vengono dalla schedatura precedente (`claude/arkamon-interazioni-per-mappa.md` del progetto).
- **Generazione**: `python3 scripts/data/interazioni-documento/build.py` scrive `src/interactions/documentInteractions.json` (`--check` verifica). Non modificare il JSON a mano.
- **Caricamento**: `src/interactions/documentCatalog.ts` è un pezzo separato (circa 215 KB), caricato dopo il catalogo salvato. Il budget di avvio resta rispettato (entry 492 KB su 500).
- **Revisioni 3, 4 e 5 dei contenuti**: `build.py` confronta il risultato con le copie delle revisioni pubblicate (`revision-2.json`, `revision-3.json`, `revision-4.json`) e scrive in `src/interactions/documentUpdates.json` le voci cambiate (`updates`) e quelle tolte (`removals`, elencate in `REMOVED_IDS` di `spec.py`). Un catalogo salvato le riceve solo se la voce è identica alla versione pubblicata: le modifiche della regia restano. Le voci nuove si aggiungono come sempre.
- **Revisione 7 dei contenuti** (4 dicembre 2026, decisione dell'utente): il Superquattro Brenda si chiama FedeAsc. Cambiano gli indizi di Riccardo, Manuel e Silvano sulla Via Vittoria; `build.py` li confronta anche con `revision-6.json`.
- **Revisione 6 dei contenuti** (4 dicembre 2026, decisione dell'utente): azzeramento. Un catalogo salvato con revisione inferiore a 6 riparte dai soli contenuti del gioco (`DOCUMENT_CONTENT.reset`): le interazioni del gioco e del documento, ognuna sul suo pallino, e le strade bloccate predefinite. Ciò che la regia aveva aggiunto, modificato o eliminato prima si perde; anche un vecchio catalogo importato da file viene azzerato. Dopo l'azzeramento valgono di nuovo le regole delle revisioni: le modifiche della regia restano.
- **Revisione 2 dei contenuti**: lo store ricorda `builtInRevision`. Un catalogo alla revisione 1 riceve una volta le voci con id mancante; dopo, le eliminazioni della regia restano. La postazione del codice (pallino 111) riceve le quattro coppie di luogotenenti solo se la regia non l'ha modificata. Backup e pacchetti della campagna scrivono ancora la revisione 1: ripristinandoli, le voci del documento eliminate dalla regia tornano.

## Regole di costruzione

- **Allenatori** con l'informazione del documento nell'**esito**, mostrato solo a chi li sfida (campo nuovo `outcome` delle interazioni, modificabile dall'editor Admin). La scheda del pallino mostra solo la battuta.
- **Oggetti a terra**: una volta per la partita, a chi arriva per primo.
- **Edicole**: 200 monete; l'articolo è nell'esito. Il cestino di Venezia dà gratis il giornale di ieri.
- **Safari**: cespugli della città nel Database, solo con la medaglia della città (Pescara: dopo l'Arena).
- **Venditori** di Retino o Profumo: il «Retino» del documento è il Profumo speciale (precisazione dell'utente del 2 dicembre 2026). Tutti vendono il Profumo speciale a 300 monete, prezzo provvisorio («a scelta del Master»).
- **Missione dei volantini**: due oggetti nuovi, *Volantino* e *Ricevuta del volantino*. Eleonora (Piacenza 30) dà 5 volantini; ogni cittadino interessato ne prende uno dopo 2 turni di fermo e lascia una ricevuta; con 5 ricevute un negozio di bici e monopattini regala Bicicletta o Monopattino.
- **Storia dell'Etna**: Ettore e Marco Cugia a Reggio (una battaglia ciascuno, una volta per la partita) → Beniamino confessa (riapre l'uscita 22 di Reggio e il passaggio Percorso 9 → Nascondiglio) → luogotenenti (N, I, P, O) → postazione 111 → Luca e Matteo (72) → *Il risveglio dei Draghi*. Dopo il risveglio si aprono i cespugli del Percorso 8 e i guardiani di Gildbird (Piacenza 43), Redkorg (Civitavecchia 21) e Bluewing (Reggio 26).
- **Torino**: casa di Asso → Eddy e Paz al Mercato Nero (38) → arrivo di Asso → palestra.
- **Roma**: i tre puzzle aprono la casa di Qualche_D_Uno (1).
- **Indovinelli e puzzle**: la risposta la controlla il Master; l'interazione si completa quando il giocatore preme «Interagisci». Le soluzioni sono nell'elenco consegnato all'utente, non nel gioco.

## Pitture riallineate (decisione dell'utente del 1° dicembre)

Il documento usa per i Percorsi 13, 14 e 15 i numeri delle pitture che la rinomina del 18 novembre aveva spostato di un percorso. Ora:

| Luogo | Pittura | Prima |
| --- | --- | --- |
| Percorso 13 | `Percorso_13.png` | senza pittura |
| Percorso 14 | `Percorso_14.png` | `Percorso_13.png` |
| Percorso 15 · Parte 1 | `Percorso_15-1.png`, ingresso al Punto 1 | `Percorso_14.png` |
| Percorso 15 · Parte 2 (`Via_Vittoria_3`) | `Percorso_15-2.png`, luogo nascosto raggiunto dal Percorso 15 | non collegata |

Salvataggi e cataloghi passano alla versione dei dati 4 (`PAINTING_REALIGN_VERSION`): le interazioni e i nomi dei pallini seguono la loro pittura; le posizioni sui Percorsi 14 e 15 ripartono dall'ingresso. Allenatori e cespugli della Parte 2 sono quelli del Database «Percorso 15» (`src/data/contentPlace.ts`), come quelli del Nascondiglio sono del luogo «Nascondiglio».

## Database del 1° dicembre

Nomi di allenatori, capipalestra e Superquattro, e alcune squadre aggiornate. L'importatore:
- riconosce «Nome (capopalestra)» e «Nome (rivale)» e toglie il suffisso dal nome;
- tratta come Superquattro gli allenatori della Lega che non sono il rivale; la Lega li accoppia per id (332–333, 334–335, …);
- il foglio non ha più la colonna Tasso_Cattura: restano i tassi già in gioco.

## Meccanismi (revisione 3, 1° dicembre 2026)

- **Sfida 1 contro 1 fra i giocatori**. Azione `duel`: battaglia PvP fra le squadre dei due giocatori, chi interagisce è lo sfidante e l'altro sceglie le mosse quando gli si passa il controllo. Serve che entrambi siano sullo stesso pallino. Niente EXP, niente monete del motore; la squadra dell'avversario è una copia e non cambia. I premi possono andare per esito (vincitore, sconfitto) e per ruolo (sfidante, sfidato); una sfida non ripetibile si completa comunque finisca. Su ogni pallino dove ci sono entrambi compare anche **«Sfida …»**: la sfida libera (id riservato `duello-libero`, ripetibile, senza premi), che usa l'interazione del turno.
- **Fontana di Civitavecchia, pallino 40**. Trono organizza una sfida fra i due giocatori sullo stesso punto. Chi sfida riceve la Bicicletta, l’altro il Monopattino. Il passante rimane al punto 13.
- **Arena di Pescara (17)**: la sfida fra i giocatori; conclusa, apre il Safari. L'ingresso al Percorso 15 (vincitore al 9, perdente al 1) resta al Master.
- **Monete degli allenatori** (`coins` dell'azione allenatore, sommate alla vincita o alla sconfitta normale, mai sotto zero): Mauro e Sofia −200 alla vittoria (non pagano), Matteo il politico −80, Salvatore −200 in più alla sconfitta.
- **Eventi automatici nuovi**: «dopo una vittoria» sul pallino della battaglia e «alla cattura» di certe specie (`captureSpecies`; vale anche una Fusione ottenuta con Axolux). Come gli arrivi, solo dialoghi, cure, fermi, furti e prove.
- **Furto a Foggia**: dopo la vittoria in palestra (29), al primo vincitore che possiede il mezzo, la Bicicletta o il Monopattino spariscono e arriva il verbale. Asciugamano al negozio 32 prende il verbale, restituisce il mezzo e la Questura paga 300 monete. Chi ha entrambi i mezzi li perde entrambi.
- **Gara del Prof** (Percorso 10, dopo la telefonata): 1.500 monete al primo che cattura una Fusione «(luce)».
- **Teletrasporto**: dopo il risveglio dei Draghi ognuno ritira l'Abbonamento a Vita sugli Spostamenti (Nascondiglio 72). Sulla mappa principale il comando «Teletrasporto · 1 movimento» porta in una città o in un percorso di cui si è aperta la mappa (non Pordenone né i luoghi nascosti).
- **Mhanz (Palermo 25)**: oltre alla battaglia, il Gran Recap ripetibile con medaglie, allenatori, Arkamon, volantini e monete dei due giocatori.
- **Eddy e Paz (Torino 38)**: si sfidano solo con entrambi i giocatori sul pallino (requisito `withOtherPlayer`).
- **Oggetti nuovi**: Abbonamento, Verbale della Bicicletta e del Monopattino, Cornetto del Capobranco (Cicciogamer, Roma 48, 700 monete: Pozione Max e Cura totale insieme), Maglia della Lazio e Libro di Chrollo (Moda e Meme, Milano 30, 500 monete). Con la Maglia i tifosi dello Stadio di Roma (10) regalano un Boost velocità. Prezzi provvisori.

## Non inseriti o adattati

Le note complete, mappa per mappa, sono in `NOTES` di `spec.py`. Le principali:
- Il rimborso al negozio 29 per chi ha già il mezzo e i complimenti dei passanti milanesi restano al Master.
- Pordenone dopo il laboratorio (mamme, casa di Poggio), Percorso 3, Percorso 11, leggendari, Lega con lato sinistro/destro.
- I sei «scappati di casa» di cui parla Vigno (decisioni dell'utente del 3 e 4 dicembre 2026): non sono un gruppo, ma individui. Zeccarossa (Percorso 4), Six (5), Aut (2, punto 40 del documento), Juddepi (10), Ggino (12) e Vincent (14); i personaggi senza nome dei Percorsi 1, 6, 7, 9 e 13 sono tolti. Il documento dà una battuta solo a Zeccarossa: le altre sono mie, dai tratti indicati dall'utente (Six ubriacone, Juddepi mangaka, Ggino «Stalin», Aut col passamontagna).
- Stadio di Pescara (26): oltre al concerto ci sono I Fan, The Man, W4kk0, il Bagarino sospetto (battuta mia) e l'ascolto gratis fuori ai cancelli.

## Ritratti degli NPC (4 dicembre 2026)

Le immagini dell'utente (`asset-inbox/lotto-2`) diventano `public/ui/npc/<id>.webp` con `python3 scripts/assets/import-npc-portraits.py` (ritaglio sul personaggio, 640 px d'altezza). `portraits.py` dice quale file va a quale NPC; `build.py` scrive `src/data/npcPortraits.json` (per interazione e per allenatore) e stampa gli NPC ancora senza immagine. Nel gioco il ritratto compare:
- nella scheda del pallino e nella scheda dell'interazione;
- nella scheda VS, davanti all'Arkamon dell'allenatore avversario.
Un'interazione d'allenatore creata dalla regia usa il ritratto dell'allenatore del Database.

Lotto 3 (consegnato il 4 dicembre, collegato il 5): Poggio (rivale del Database 313 e 340 e Venezia 34), Superquattro (Paradox ha il file `trainer-para.png`), Lempo, Carmen, Cloirid, Tommaso, Poky, Manlio, Anime e Topi all'Etna, I Fan, The Man, il Bagarino, Asciugamano, l'ispettore della Questura, il commesso di Moda & Meme e il tifoso della Lazio. Il vecchio `trainer-edo.png` era Poggio: Edo (Palermo 48, allenatore 256) resta senza immagine, come Vincent, W4kk0 e Cicciogamer.

## Pupazzetti (5 dicembre 2026)

Per ogni ritratto l'utente ha consegnato un pupazzetto a figura intera su sfondo magenta (`asset-inbox/lotto-2/pupazzetti`, elenco in `Stato-Lotto-2.csv`). `python3 scripts/assets/import-npc-figures.py` toglie lo sfondo (chiave dal bordo, sfondo collegato al bordo più le zone chiuse quasi identiche alla chiave, bordo smescolato dal magenta), ritaglia e salva `public/ui/npc-figure/<id>.webp` a 360 px d'altezza; un test verifica che ogni ritratto abbia il suo pupazzetto.

Sulla mappa locale il pupazzetto prende il posto della pietra e del segnalino del pallino, quando il giocatore di turno può già incontrare quel personaggio: sta in piedi su una basetta scura che copre il punto rosso dipinto, tutta la figura è il pulsante e cresce con lo zoom. Raggiungibile: alone azzurro; posizione attuale: contorno bianco; già usato: più spento, con il sigillo sopra la testa. Gli altri pallini restano pietre con il segnalino.
