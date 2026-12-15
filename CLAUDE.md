# CLAUDE.md — Contesto per Claude Code

> Questo file viene letto automaticamente da Claude Code ad ogni sessione.
> Contiene tutto ciò che serve per lavorare su Arkamon senza dover ricostruire il contesto ogni volta.
> Le sezioni sul VBA documentano il prototipo in `old_files/`. Le regole concordate con l'utente e la sezione corrente qui sotto hanno precedenza sulle differenze storiche.

## Regole correnti verificate il 10 ottobre 2026

- Alla fine di ogni battaglia (campagna e Lega) la squadra che ha combattuto torna a HP pieni e senza status; il deposito non viene curato. Le infermerie non esistono più. Una squadra tutta KO di un vecchio salvataggio si recupera con «Recupera la squadra» in città o sul percorso. Regola aggiornata il 21 novembre 2026.
- Gli Arkamon controllati dal gioco (allenatori, Capipalestra, Lega, rivale, selvatici) non guadagnano EXP né livelli; solo nelle Sfide la squadra avversaria appartiene ai giocatori e progredisce. Regola del 21 novembre 2026.
- Caratteri (5 dicembre 2026, scelta dell'utente: «l'aspetto di prima del 21 novembre»): Norwester (`'Arkamon Norwester'`, token `--arka-ui-font-display` e `--arka-font-*`) per titoli, comandi, battaglia e Carta VS; Georgia (`--arka-ui-font-body`) per i testi lunghi (dialoghi, descrizioni, mappa locale). Cinzel non si usa più. Norwester non ha lettere accentate: `public/ui/studio/fonts/norwester.woff2` è ricostruito da `scripts/assets/build-norwester-accents.py` con gli accenti di Oswald (sorgenti in `data-source/fonts/`, entrambi SIL OFL). Non introdurre altre famiglie. In battaglia la barra degli HP sta sotto la cornice dipinta e nome e livello al centro della fascia scura.
- La squadra del giocatore consente al massimo dieci livelli fra massimo e minimo, inclusi KO (`TEAM_LEVEL_GAP` di `src/engine/teamLevelCap.ts`; erano cinque fino al 5 dicembre 2026). Un singolo punto EXP fa salire subito di un livello; l’EXP non si accumula mai, neppure al cap di squadra o al livello 100. I residui EXP dei vecchi salvataggi vengono azzerati senza cambiare livelli, HP o status; nessun recupero futuro di livelli. Catture fuori fascia in deposito. Vecchi livelli fuori fascia non vengono abbassati: avviso e riordino prima di un nuovo incontro. Regola aggiornata il 12 ottobre 2026.
- Arkadex e registro sono individuali per la campagna e inclusi nei backup. Arkastore: acquisto multiplo è una interazione; uso oggetto in battaglia sostituisce la mossa. Nessuna cura all’acquisto.
- Sfide seed/Fanta: contenitore separato dalla campagna, sei specie al livello 20, budget 100, RNG versionato/cursore salvato solo al checkpoint concluso. Nessun voto remoto; classifica locale solo della medesima configurazione.
- Mossa Suprema: colpisce il bersaglio con danno doppio, assegna XP/livelli per il suo KO, poi applica all'attaccante metà degli HP massimi di contraccolpo. Nel doppio KO vince quello specifico scontro l'attaccante.
- Paralisi: agisce per secondo; 1–2 sul d6 impedisce l'attacco, 3–6 lo permette. Il tiro non cura la paralisi: occorre una cura esplicita.
- Sonno: fino a tre turni, primo obbligatorio senza dado, risveglio 4–6 dal secondo. Veleno: sempre la stessa frazione degli HP massimi per turno, senza peggiorare: un sesto dall'11 dicembre 2026 (Database; un quinto dal 7 dicembre), `FRAZIONE_VELENO` di `battleEngine.ts`.
- Ogni turno sulla mappa consente due movimenti oppure un movimento e una interazione, condivisi fra mappa principale e mappa locale. Dal 5 dicembre 2026 (richiesta dell'utente) l'interazione consuma una sola azione in qualunque ordine: con due azioni ne resta una, per muoversi o (dal 6 dicembre) per un'altra interazione dello stesso pallino (`interazioneUsata` del turno, `puoInteragire` e `turnoDopoInterazione` di `src/engine/turnoOverworld.ts`); vale anche per acquisti e oggetti usati fuori dalla battaglia. Fermo e viaggio chiudono ancora il turno. Le posizioni dei due giocatori sono separate. I numeri dei pallini restano interni.
- Luoghi rinominati il 18 novembre 2026 (`src/data/locationRename.ts`, salvataggi `dataVersion: 3`): Molisnt → Percorso 13, Percorso 13 → Percorso 14, Percorso 14 → Percorso 15 (Via Vittoria, Pescara–Roma, sempre aperto). I dati del Database «Percorso 13/14/15» vanno ai luoghi nuovi. Dal 1° dicembre 2026 (`dataVersion: 4`, decisione dell'utente) le pitture tornano ai loro percorsi: Percorso 13 = `Percorso_13.png`, Percorso 14 = `Percorso_14.png`, Percorso 15 = Parte 1 (`Percorso_15-1.png`); la Parte 2 (`Via_Vittoria_3`) è un luogo nascosto raggiunto dal Percorso 15. `Via_Vittoria_2` non esiste più.
- Luoghi nascosti (`src/data/secretLocation.ts`), raggiunti con un movimento dal luogo d'origine. Roma porta alla Lega di Roma (`Lega_Roma`, ex luogo segreto) dopo le otto medaglie. I Percorsi 3, 11 e 12 portano ai luoghi leggendari e il Percorso 9 al Nascondiglio del Team Towers: per ora sono ad accesso libero e senza contenuti. Dal 23–24 novembre 2026 hanno le reti di pallini delle foto «Interazioni», come tutte le altre pitture: Civitavecchia, Grosseto, Pescara, i Percorsi 5–10 e 12 e la terza mappa di Via Vittoria (vedi `docs/local-maps.md`). Non aggiungere leggendari, allenatori, incontri, premi, reti di nodi o collegamenti senza definizione e riferimenti dell'utente. Le reti delle mappe locali sono nel formato compatto di `src/data/localMaps/codec.ts`.
- Apertura (28 novembre 2026): la nuova partita comincia a Pordenone, nelle case dei giocatori (Punti 1 e 2); il laboratorio si apre quando entrambi arrivano al Punto 5 (`src/data/openingTown.ts`). Prima sfida (5 dicembre 2026, richiesta dell'utente, `src/interactions/openingDuel.ts`): scelti gli starter, il giocatore 1 sfida il giocatore 2 davanti al laboratorio (sfida 1 contro 1, id riservato `sfida-iniziale-pordenone`); comunque finisca, gli Arkamon di entrambi salgono al livello 6 e si resta a Pordenone, dove il pallino più in basso (9) porta a Venezia. Dopo la sfida Pordenone si riapre dalla mappa principale; fra il laboratorio e la sfida, e nei salvataggi che non l'hanno giocata, no. L'ingresso di Venezia da Pordenone non è un'uscita. Le reti delle mappe locali stanno nel pezzo `local-maps` (`vite.config.ts`), fuori dal file d'ingresso. La seconda mappa della Lega (`Lega_2`) ha i Superquattro separati: Punti 1–4 del giocatore 1, 5–8 del giocatore 2; non è ancora raggiungibile.
- Interazioni speciali, Lega dal Database e bilanciamento (29 novembre 2026): le interazioni hanno anche fermo, viaggio, furto/multa e prova col dado, ed eventi all'arrivo (anche «quando ci sono entrambi i giocatori»); si configurano dall'editor Admin, nessuna voce è stata aggiunta al catalogo. La Lega si precompila dal Database: per ogni Superquattro l'id più basso va al giocatore 1, il Rivale 340 è il Campione; `opponents2` tiene i Superquattro del giocatore 2. `npm run balance:report` rigenera `docs/bilanciamento.md` con il motore reale; il rapporto non cambia regole né dati. Vedi [interazioni speciali](docs/interazioni-speciali.md).
- Interfaccia di mappe e battaglia (29 novembre 2026): il giocatore vede i nomi dei pallini, mai «Punto N» (`src/components/map/pointNames.ts`; nome visibile e uscita si cambiano dall'editor Admin, `pointNameStore`). Entrate e uscite dal documento INTERAZIONI (`LOCAL_MAP_ACCESS` di `src/data/localMapExits.ts`, ricontrollate il 5 dicembre 2026): coppie di pallini per i due giocatori, l'ingresso è lo `startNode`, ogni accesso è anche un'uscita verso il suo luogo; chi arriva dalla mappa principale entra dall'accesso verso il luogo di provenienza (`provenienza` della posizione). Pallini già usati segnati, anteprima della strada con i turni, strada verso l'obiettivo sulla mappa principale, corsa fra i giocatori, nastro dei messaggi comuni in battaglia e descrizione della mossa puntata (senza efficacia). Vedi [interfaccia mappe e battaglia](docs/ux-mappe-battaglia-2026-11-29.md).
- Contenuti del documento INTERAZIONI (1° dicembre 2026): 429 interazioni (allenatori, palestre, Safari, cespugli, oggetti, edicole, missione dei volantini, storia dell'Etna, leggendari dopo il risveglio) generate da `scripts/data/interazioni-documento/` in `src/interactions/documentInteractions.json`, caricate a parte da `documentCatalog.ts` come revisione 2 dei contenuti (`builtInRevision` nello store). Campo `outcome`: testo mostrato solo a chi completa. Oggetti di missione `volantino` e `volantino-consegnato`. Limite del catalogo 1.000 interazioni. Allenatori e cespugli di `Via_Vittoria_3` e del Nascondiglio vengono dai luoghi del Database «Percorso 15» e «Nascondiglio» (`src/data/contentPlace.ts`). Il Database del 1° dicembre dà i nomi ai capipalestra («Nome (capopalestra)») e ai Superquattro (accoppiati per id); il foglio non ha più Tasso_Cattura e restano i tassi in gioco. Vedi [contenuti del documento](docs/interazioni-documento.md).
- Meccanismi del documento (1° dicembre 2026, revisione 3 dei contenuti, `documentUpdates.json`): azione `duel` (sfida 1 contro 1 fra i giocatori sullo stesso pallino, PvP senza EXP né monete del motore, premi per esito e ruolo) e sfida libera ripetibile `duello-libero` dalla mappa locale; `coins` dell'azione allenatore; eventi automatici `victory` e `capture`; requisito `withOtherPlayer`; azione `recap`. Il «Retino» del documento è il Profumo speciale (2 dicembre 2026). Revisione 4 (3 dicembre 2026) e 5 (4 dicembre 2026): il gruppo dei sei non esiste più, Zeccarossa, Six, Aut, Juddepi, Ggino e Vincent sono individui (`REMOVED_IDS` di `spec.py`, `removals` in `documentUpdates.json`); allo Stadio di Pescara I Fan, The Man, W4kk0 e il Bagarino. Ritratti degli NPC in `public/ui/npc` (`scripts/assets/import-npc-portraits.py`, mappa in `scripts/data/interazioni-documento/portraits.py`, dati in `src/data/npcPortraits.json`): scheda del pallino e dell'interazione, scheda VS. Pupazzetti a figura intera (5 dicembre 2026) in `public/ui/npc-figure` (`scripts/assets/import-npc-figures.py`, sfondo magenta tolto): sulla mappa locale prendono il posto di pietra e segnalino del pallino. Edo è senza immagine (il vecchio file era Poggio). Ritratti e pedine dei due giocatori (5 dicembre 2026): `scripts/assets/import-player-art.py` da `asset-inbox/lotto-2` (`payer-1.png`, `player-2.png`, `pupazzetti/player-N[-jump].png`) in `public/ui/game-art`; la pedina sulla mappa locale ha la stessa altezza ferma e in salto. Oggetti: Abbonamento a Vita sugli Spostamenti (Teletrasporto verso i luoghi già visitati, un movimento, `src/engine/teleport.ts`), verbali del furto di Foggia, Cornetto del Capobranco, Maglia della Lazio, Libro di Chrollo. Vedi [contenuti del documento](docs/interazioni-documento.md).
- Contenuti del gioco e strade bloccate (decisioni del 24 novembre 2026): interazioni e strade bloccate fanno parte del gioco (`src/interactions/builtInCatalog.ts`, `BUILT_IN_REVISION`) e restano modificabili dall'editor Admin (sezione «Strade bloccate»). Una nuova revisione aggiunge ai cataloghi salvati solo le voci con id mancante: modifiche ed eliminazioni della regia restano. Le linee rosse della mappa principale (Percorso 1–Percorso 15, Grosseto–Percorso 15, Civitavecchia–Roma) e le porte verso i luoghi leggendari dei Percorsi 3, 11 e 12 si aprono per il singolo giocatore dopo la vittoria della Lega; Percorso 2→4 e Percorso 5→Grosseto restano aperti. Nel Nascondiglio la postazione del codice (pallino 111) riapre gli otto pallini chiusi; a Cagliari la strada 19–20 è distrutta (blocco senza condizioni). Un blocco senza condizioni resta chiuso finché la regia non lo disattiva. Logica pura in `src/engine/roadBlocks.ts`. Capi del Team Towers: Luca e Matteo. Leggendari: 4. Combattimenti dei luogotenenti, leggendari e uscite di Reggio Calabria solo dopo la definizione dell'utente.
- Comodità del 5 dicembre 2026 (richieste dell'utente):
  - Capopalestra: la prima vittoria contro una palestra fa salire di un livello tutti gli Arkamon della squadra (non il deposito), fino al 100; chi raggiunge il livello d'evoluzione evolve con la sua scena (`src/engine/gymVictory.ts`, applicato in `resolveBattleConclusion`).
  - Slot di salvataggio: sei slot con nome in IndexedDB (`src/save/saveSlots.ts`, `SaveSlotsPanel.tsx`), da Partita → Salvataggio e «Carica partita» del titolo. Ogni slot è un backup completo e si carica con `restoreGameBackup` (la partita sostituita resta nel salvataggio precedente). Il salvataggio automatico resta.
  - Annulla movimento: passi sulle mappe locale e principale, uscite, passaggi verso i luoghi nascosti e teletrasporto si annullano nello stesso turno finché non cambia nient'altro (eventi all'arrivo, interazioni, battaglie, turno). Pila `movimentiAnnullabili` dello store, non salvata (`src/store/game/moveUndo.ts`).
  - Cattura: l'Arkamon catturato entra a HP pieni e senza status, anche quando va nel deposito (`concludiCattura`).
  - Cellgon (79–81): tolto il bordo chiaro attorno al contorno delle animazioni con `scripts/arkamon-rim-cleanup.py` (sugli atlas, poi `build-arkamon-pages.mjs` e nuova revisione in `src/data/media-release.json`). Per un'altra specie con lo stesso difetto: stesso script, pagine, commit e ripinnatura.
  - Pannelli riducibili a icona: oltre alla squadra, cartiglio, turno, giocatori e scheda del pallino della mappa locale; barra in alto, testa a testa, legenda e obiettivo della mappa principale (`MAP_PANELS` di `src/settings/localMapView.ts`, componenti in `src/components/map/PanelCollapse.tsx`). Preferenza dello schermo, fuori dai salvataggi.
- Richieste dell'utente del 5 dicembre 2026 (sera, revisione 8 dei contenuti):
  - Allenatori normali (tipo NPC del Database) esclusivi: battuti da un giocatore non si sfidano più dall'altro (pallino segnato come fatto); se non vengono battuti entrambi possono riprovare. Capipalestra, rivale e Superquattro restano per entrambi (`src/engine/trainerExclusivity.ts`).
  - Poggio alla prima palestra di Venezia esce una volta sola (interazione condivisa) e dà 10 Sacchettini a ciascun giocatore (`rewardBothPlayers`, `both_reward` in `spec.py`).
  - Interazioni per un solo giocatore: `requirements.playerId` (`player` in `spec.py`); l'altro non le vede. Il passante snob di Milano dice la battuta di Maggi al giocatore 1 e quella di Melia al giocatore 2, su entrambi i pallini (6 e 14).
  - Borsa in battaglia: l'immagine dell'oggetto sta sopra il nome. Carta VS: a sinistra il ritratto del giocatore (nel duello anche a destra). Pallini della squadra in battaglia sopra le targhe del nome (`defaultBattleSquads`, migrazione dei temi salvati con le vecchie posizioni).
  - Versione desktop: F11 alterna lo schermo intero (script iniettato e comando `toggle_fullscreen` in `src-tauri/src/lib.rs`).
- Richieste dell'utente del 5 dicembre 2026 (notte, revisione 9 dei contenuti):
  - Evoluzione in battaglia: appena un Arkamon raggiunge il livello d'evoluzione cambia specie subito, in battaglia (`applicaXPDopoKO` ed `evolviIstanza` di `src/engine/battleEngine.ts`); la scena dell'evoluzione resta per i livelli della vittoria in palestra. La conclusione e i salvataggi accettano nella squadra di battaglia una forma evoluta della stessa linea (`stessaLineaEvolutiva`).
  - Salita di livello ed evoluzione aumentano gli HP attuali quanto i massimi; un Arkamon KO resta KO.
  - Il capopalestra di Milano è Dimitri anche nelle interazioni (prima «Dimi»); il Superquattro Para si chiama Paradox (il Database lo chiamava già così; una Lega salvata con «Para» viene rinominata in `normalizeLeagueConfiguration`).
- Richieste dell'utente del 5–6 dicembre 2026 (contenuti sempre alla revisione 9):
  - Mosse: le mosse di danno del Database non hanno effetti secondari (niente cura di Assorbilinfa, niente confusione di Ronzio Psichico); `import-database.py` assegna `effect`/`value` solo alle mosse Status. I test che provano gli effetti usano mosse costruite apposta.
  - Evoluzione in battaglia: la stessa scena dell'evoluzione classica (`EvolutionView` di `EvoluzioneScene.tsx`) si apre sopra la battaglia (`BattleEvolutionCutscene`), senza perdere lo stato dello scontro; la musica resta quella della battaglia.
  - Laboratorio: dialoghi del Prof. Arkamon con ritratto (`laboratoryLines.ts`, `LabDialogue.tsx`), con tabella dei tipi; la sfida iniziale parte da «Inizia la sfida»; dopo la sfida un avviso del Professore (`professorAfterDuel`).
  - God Mode nell'Admin (Ctrl+Shift+A → «God Mode», `src/engine/godMode.ts`, `AdminGodModePanel.tsx`, azione `godMode` dello store): monete, azioni del turno, oggetti, medaglie, Arkamon di squadra e deposito (specie, nome, livello, HP, status, cura, aggiunta, rimozione, spostamento). Non durante una battaglia; la squadra resta fra 1 e 6.
  - Pannelli riducibili: linguetta con freccia appesa al bordo del pannello (`MinimizeButton` con `edge`).
  - Musica: 33 brani, otto nuovi distribuiti per umore (vedi `docs/audio.md`).
  - Limite di Pages (900 MiB): gli SVG di `public/ui/reference-assets` (raster incorporati, ~116 MiB, tutti con gemello .webp) restano nella repo ma non si pubblicano né entrano nello studio (`isSourceOnlyAsset` di `scripts/package-web-assets.mjs`). Il gioco non li carica mai.
  - Pupazzetti: un pallino mostra la figura dell'NPC anche quando i requisiti dell'interazione non sono ancora soddisfatti.
  - Dialoghi di sola battuta (dialogo senza costo, premi né esito): dal 6 dicembre parlare con l'NPC è l'interazione e consuma un'azione. Prima di «Interagisci» il riquadro dice solo chi c'è; dopo, la battuta si rilegge gratis e il comando sparisce (`isReadOnlyDialogue`, `InteractionPopup`).
  - Cataloghi importati o applicati dalla configurazione non subiscono l'azzeramento della revisione 6 (`DOCUMENT_RESET_BELOW`).
  - Slot di salvataggio compatti (tre colonne), così la pagina Salvataggio entra a 1366×768.
- Richieste dell'utente del 6 dicembre 2026 (revisione 10 dei contenuti):
  - Più interazioni sullo stesso pallino nello stesso turno: dopo un'interazione l'azione rimasta vale per un movimento o per un'altra interazione dello stesso pallino (`interazionePunto` del turno, `puntoInterazione` di `turnoOverworld.ts`), acquisti compresi; altrove resta solo il movimento.
  - Pordenone, pallino 9: la mamma dà 1.000 monete a ciascun giocatore, una volta sola (`doc-pordenone-mamma`, `both_reward`).
  - Capi del Team Towers (Luca e Matteo, tipo PVP) esclusivi come gli allenatori normali (`isExclusiveTrainer`).
  - Palestre: due tentativi per medaglia; dopo due sconfitte il capopalestra è chiuso per quel giocatore (`src/engine/gymAttempts.ts`, `sconfittePalestra` del giocatore). La God Mode azzera i tentativi e teletrasporta un giocatore su qualunque pallino (`godModeTeleport`, senza eventi all'arrivo).
  - Suprema: gli HP guadagnati salendo di livello non salvano dal contraccolpo; se gli HP di prima della mossa non bastano, l'attaccante va KO.
  - Selvatici delle interazioni con identificatore libero (`freeInstanceId`): il cespuglio riesplorato col Profumo speciale dava al secondo catturato l'identificatore del primo e la battaglia non si chiudeva («La squadra del risultato non coincide…»). Un salvataggio già colpito si ripara ricaricando: la battaglia si chiude e il catturato resta con un nuovo identificatore.
  - Borsa in battaglia: le illustrazioni degli oggetti stanno nella loro scatola (`battleBag.css`).
  - Pupazzetti nuovi del lotto 2 (95 figure cambiate, consegnate dall'utente): sostituiti in `asset-inbox/lotto-2/pupazzetti` e rigenerati con `import-npc-figures.py`. Lo script ora toglie anche il magenta visto attraverso le lenti degli occhiali (`glass`), lasciando cristalli, aure e bagliori viola.
- Richieste dell'utente del 7 dicembre 2026 (revisione 11 dei contenuti):
  - Tipi: le superefficaci fanno ×2 (foglio `Tipi` del Database). In battaglia accanto al nome c'è l'icona del tipo; sul selvatico di una specie già catturata dal giocatore compare un Sacchettino.
  - EXP condivisa: al KO di un avversario l'EXP va a tutti gli Arkamon della squadra che lo hanno attaccato e sono ancora in piedi (`src/engine/sharedExperience.ts`, applicata in `BattagliaScene`), con fascia di squadra ed evoluzione immediata; niente nei duelli fra giocatori.
  - Monete: ogni allenatore vince e perde le monete delle colonne Guadagno/Perdita del Database (`guadagno`/`perdita` di `allenatori.json` e del catalogo compatto); senza valori restano 200/1000/−200.
  - Veleno: un quinto degli HP massimi per turno, fisso. «Cura veleno e hp» (`CURA_VELENO`) toglie il veleno e ridà 1/6 degli HP massimi; le cure di soli HP (`CURA`, `CURA_PCT`) non tolgono più veleno né paralisi, che ha la sua mossa (`CURA_PARALISI`).
  - Descrizioni dell'Arkadex dalla colonna «Descrizione Arkadex» del Database (`arkadexTexts.json`, `import-database.py`).
  - Allenatori esclusivi: tutti tranne Capipalestra, Superquattro e il Rivale (`isExclusiveTrainer`).
  - Arkastore: entrare consuma l'azione (`apriNegozio`, `negozioPagato` del turno); dentro si compra gratis e senza limiti; all'uscita, senza azioni, il turno passa (`chiudiNegozio`, `chiudiArkastore`).
  - Volantini: il riquadro dice solo «Affare o Fuffa?»; la prova si gioca fuori dal gioco e il riquadro ha «Successo» e «Fallimento» (azione `manual`). Il successo dà la ricevuta, il fallimento restituisce il volantino; il pallino va al primo giocatore che arriva (`scope: shared`) e si chiude per entrambi in tutti e due i casi.
  - Casa di Asso condivisa; ritratti di Eddy e Paz scambiati (`portraits.py`); traghetto di Civitavecchia con biglietto che vale per sempre (`ticket: 'biglietto-traghetto'` dell'azione `travel`).
  - Requisito «con l'altro giocatore» (Eddy e Paz, Trono): il riquadro dell'interazione ora riceve le posizioni dei giocatori.
  - Sfida fra i giocatori: una sola per mappa locale, per tutta la partita (`freeDuelId`, completata come condivisa).
  - Strade: il Percorso 5 è chiuso fino alla vittoria contro Asso (233) e dal Percorso 4 si va al 6 (strada nuova, uscite deviate con `EXIT_DETOURS` di `localExit.ts`); chi è già in un luogo chiuso ne esce (`closedPlaceOf` di `roadBlocks.ts`). Fra Cagliari (molo 24) e Palermo (46) c'è la nave gratuita, andata e ritorno, tratteggiata sulla mappa principale (`MAIN_MAP_SEA_ROUTES`); il Percorso 8 è chiuso fino al risveglio dell'Etna. Milano esce verso il Percorso 2 (pallini 1/16) e il Percorso 3 (56/51).
  - Mappa locale: tessere a terra rosse; i compagni della squadra si riordinano trascinandone l'immagine (stesso scambio della schermata Squadra). Il ritorno da una battaglia in un luogo nascosto apre la sua mappa (Ingiustamente); quando il turno passa a chi è fuori da un luogo nascosto, la scena lo raggiunge.
  - Solo computer: niente più impaginazioni per telefono (blocchi CSS fino a 760 px tolti), progetto Playwright `mobile`/`phone` rimosso, budget delle animazioni deciso dalla memoria del dispositivo e non dallo schermo. Il voto pubblico col QR e l'invito del boss restano come prima.
- Richieste dell'utente del 7 dicembre 2026 (sera, revisione 12 dei contenuti):
  - EXP condivisa solo fra gli ultimi due Arkamon che hanno attaccato l'avversario, anche senza averlo mandato KO (`MAX_ARKAMON_CON_EXP`, `registraAttaccante`, `ultimiAttaccanti` di `sharedExperience.ts`).
  - Mappa locale: le monete di ciascun giocatore stanno nel pannello dei giocatori (`data-player-coins`).
  - Epilogo dell'Etna (Nascondiglio, dopo Luca e Matteo): il risveglio apre due teletrasporti per giocatore, pallino 73 per il giocatore 1 verso il Mulinello del Percorso 8 (pallino 16) e 71 per il giocatore 2 verso il Vesuvio (`Leggendario_Percorso_12`, pallino 20). Ao-shin (107) e Aka-shin (108) al livello 55 si sconfiggono soltanto (`noCapture` dell'incontro, `catturaVietata` della battaglia); poi si torna all'uscita dell'Etna, epilogo con Sara, Vik e Ben, e AnimeeTopi dà l'Abbonamento. Livello dei Draghi e assegnazione dei teletrasporti sono scelte di Claude da confermare.
  - Teletrasporto dalla mappa principale: con l'Abbonamento un luogo visitato non raggiungibile si clicca e si conferma (`data-teleport-confirm`).
  - Azione `travel` verso i luoghi nascosti consentita, tranne quelli che chiedono otto medaglie (Lega). `closedPlaceOf` restituisce il luogo nascosto dietro una porta chiusa, così chi ci arriva col teletrasporto ne può uscire.
  - Etichette delle uscite della mappa locale posizionate per non coprire pallini e altre etichette (`exitLabelPlacement` di `pointNames.ts`; nella metà bassa preferisce stare sopra).
  - Edo, Poggio e il Rivale sono lo stesso personaggio: Edo usa ritratto e pupazzetto di Poggio (`portraits.py`). Anche gli eventi all'arrivo con ritratto mostrano il pupazzetto finché non sono completati.
  - Watthawk e tutte le specie 111–206 non avevano illustrazione dell'Arkadex: aggiunte l'8 dicembre 2026 (sera).
  - Elenco delle interazioni del documento ancora assenti: documento di progetto `arkamon-interazioni-mancanti.md`.
- Richieste dell'utente del 7 dicembre 2026 (notte, revisione 13 dei contenuti):
  - EXP condivisa anche a chi è andato KO dopo aver attaccato (sale di livello e resta KO); vale anche per i KO da status e da contraccolpo. Gli attaccanti di ogni avversario si salvano nella battaglia (`attaccanti` di `StatoBattaglia`), così sopravvivono al ricaricamento.
  - Cattura: l'Arkamon in campo sale di un livello, con la fascia della squadra (compreso il catturato se entra in squadra) ed evoluzione immediata (`esperienzaDaCattura` di `sharedExperience.ts`).
  - Forme «(luce)» (131–138): obbediscono ai comandi dei giocatori una volta su tre, d6 con 5–6 (`tiroObbedienza` di `fusion.ts`); altrimenti il turno passa. Anche il giocatore B nelle sfide fra giocatori e, dall'8 dicembre 2026, gli allenatori avversari tranne i Superquattro (`latoBTiraObbedienza`); i selvatici non tirano.
  - Axolux è di tipo Normale (`CORREZIONI` di `import-database.py`; il foglio non ha il tipo).
  - Squadra: i compagni si riordinano trascinandoli con il puntatore (`usePointerSwap` di `src/components/usePointerSwap.ts`) sia sulla mappa locale sia nella schermata Squadra. Il trascinamento nativo dell'HTML non arrivava alla pagina nella versione desktop: `dragDropEnabled: false` nella finestra di `tauri.conf.json`.
  - Interazioni: telefonata del Prof. dopo l'Abbonamento, Fausto a Piacenza, i tre sigilli dopo la telefonata, rito di fusione a Pordenone (5) in cui Poggio ruba Triniton; Arena di Pescara con 5 medaglie per entrambi (requisito `minGyms`) e «Appuntamento con Poggio» (`sfida-poggio`) a chi perde, unico che sfida Poggio al Percorso 15; Percorso 3 chiuso fino all'arresto del Team Towers, con l'Alpinista; nave Cagliari–Palermo dopo Ettore e Marco Cugia; Superpozione al 23 del Percorso 5. `closedPlaceOf` chiude anche un luogo di cui il blocco chiude tutte le strade. Il «CHIUSO… aperto da post-Pescara» del documento riguarda il Percorso 3, non la palestra di Milano. Battute di Fausto, Prof., rito e Alpinista scritte da Claude dal riassunto del documento.
- Richieste dell'utente dell'8 dicembre 2026 (revisione 14 dei contenuti):
  - Sfida fra i giocatori: lo sfidato sceglie chi mandare in campo quando un suo Arkamon va KO (`scegliRimpiazzoB` di `BattagliaScene`) e usa la sua borsa nel suo turno (`eseguiOggettoB`; `usaOggetto` accetta l'avversario del duello). Entrambi guadagnano EXP, anche condivisa; i livelli della squadra B tornano agli Arkamon dello sfidato a fine sfida (`duello.origini`, `withDuelProgress` di `runtime.ts`), a HP pieni.
  - Foggia: Questura e Asciugamano solo dopo la palestra di Foggia (287).
  - Pulsanti delle mosse: il danno fisso mostra il valore («10 danni») senza «0» e senza dado; il nome va a capo e rimpicciolisce con la lunghezza invece di troncarsi (`battle-move-name`). I vecchi spostamenti del solo nome (`move-N-name` nel tema) si tolgono in `migrateBattleLayout`.
  - CI: la pulizia degli asset del 6 dicembre (`b37cc3e`, 610 file) aveva tolto anche 29 file ancora usati dal gioco o dai test (font Norwester, video del titolo e della transizione, cornici Aurora della battaglia, icone della mappa principale, riquadri del laboratorio, deposito, logo, pelle delle barre HP dello studio…): sono tornati. Prima di togliere asset controllare con `git grep` che nessun file di `src`, `e2e`, `scripts` o `index.html` li nomini. Arkadex: l'habitat ha una scheda sua («Habitat»), perché con la descrizione del Database l'Informazioni non entrava a 768 px.
- Richieste dell'utente dell'8 dicembre 2026 (pomeriggio, revisione 15 dei contenuti):
  - Database dell'8 dicembre: corretti gli incrementi di Artigli del terrore e Abisso tenebroso (30/31, livelli 55–100) e aggiunti quelli di Bora Eterea (168, livelli 70–100). Il foglio scrive «Fedeasc»: l'importazione tiene FedeAsc (`CORREZIONI['nome_allenatore']` di `import-database.py`, stessa correzione in `build.py`).
  - Forme «(luce)»: tirano l'obbedienza anche gli allenatori avversari, tranne i Superquattro (`latoBTiraObbedienza` di `fusion.ts`); i selvatici no.
  - Distribuzione di cespugli e allenatori (`scripts/data/interazioni-documento/redistribute.py`, applicata da `build.py`): sulle mappe locali i cespugli occupano i pallini più vicini agli ingressi (distanza sulla rete dagli accessi `entry` o dallo `startNode`), poi gli allenatori normali (tipo NPC) in ordine di forza crescente verso le uscite; nelle città gli allenatori più deboli stanno vicino agli ingressi. Si scambiano solo le posizioni dei pallini già usati da cespugli e allenatori. Restano fermi Capipalestra, PVP/Team Towers, Antonino (208), gli allenatori che condividono il pallino con un dialogo o una missione, Pordenone, Nascondiglio, Lega e luoghi leggendari. 106 interazioni spostate; test in `redistribuzione.test.ts`.
- Richieste dell'utente dell'8 dicembre 2026 (sera, revisione 16 dei contenuti):
  - Battaglia: nella targa degli HP l'emblema del tipo sta nel medaglione al posto della scritta «HP» (`battle-hp-medallion-type`). Il contraccolpo della Suprema usa gli HP massimi di prima della mossa, gli stessi mostrati sul pulsante: la salita di livello non toglie più 1 HP in più.
  - Palestre lungo la strada: senza completare la palestra di una città (vinta o persa due volte, `gymCompleted` e `completedTrainerIds` di `gymAttempts.ts`) si arriva al massimo al percorso successivo (`GYM_GATES` di `documentCatalog.ts`: Venezia → Percorso 1, Milano → Percorso 2, Grosseto → Percorso 7, Cagliari → né nave né Percorso 8 verso Palermo, Palermo → Percorso 9, Foggia → Percorso 12, Napoli → Percorso 13; Torino usa il blocco del Percorso 5). Le condizioni «palestra» delle strade bloccate valgono anche dopo due sconfitte.
  - Laboratorio: testa o croce decide chi sceglie per primo (`scegliStarter(specieId, primo)`, moneta di `BattleOpeningOverlay` con `coinLegend`); il rivale prende lo starter rimasto dopo la seconda scelta.
  - Lega: dalla Lega di Roma «Entra nella Lega»; `iniziaLega` accetta Roma o `Lega_Roma`. Senza configurazione dell'Admin si usa quella del Database (`leagueConfigurationOrDefault`: Superquattro separati, rivale come Campione se ha lo starter, ripartenza dal primo incontro, oggetti fra gli incontri). A Roma il pallino 14 è l'«Ingresso della Lega».
  - Splash art delle specie 111–206 (release `arkamon-splash-art-206-2026-11-15`, stessi file): record in `art-source/splash/status`, riquadro del soggetto alla mediana delle prime 110 (da rivedere a occhio se serve); `MAX_SPLASH_ID` 206.
  - Sfida fra i giocatori: chi vince prende 200 monete dallo sconfitto, fino a quelle che ha (`DUEL_STAKE` di `runtime.ts`). Borsa e scelta del rimpiazzo dello sfidato erano già nella revisione 14.
  - Dopo la Via Vittoria (arrivo a Roma dal Percorso 15: eventi `doc-roma-fine-via-vittoria`, uno per giocatore) si aprono le porte dei luoghi leggendari dei Percorsi 3 e 11 (`anyCompletedInteractions` delle strade bloccate, `roadBlockUpdates` del contenuto del documento); Voider (110) al 18 del Percorso 3 leggendario e Oniros (109) al 18 dell'11, livello 55, catturabili, una battaglia per giocatore (livello scelto da Claude, da confermare). Il Percorso 12 resta legato alla Lega.
  - AnimeeTopi dà anche un Sacchettino Supremo a testa.
  - Segnalini nuovi della mappa locale (consegnati dall'utente, `asset-inbox/lotto-4`): `node-league` (Ingresso della Lega), `node-travel` (azioni `travel`), `node-item` («Oggetto a terra») e `node-news` («Edicola»), riconosciuti in `nodeKindOf`.
  - Caricamento degli slot: se lo spazio del browser non basta il ripristino riprova più leggero (partita sostituita senza archivio delle battaglie, poi senza sostituire l'archivio); con un caricamento precedente rimasto a metà lo dice.
- Richieste dell'utente dell'8 dicembre 2026 (notte, revisione 17 dei contenuti):
  - Patch per Windows: l'elenco delle risorse cambiate viene da `git diff` (checkout completo) e non più dall'API «compare» di GitHub, che si ferma a 300 file: splash art dalla 164 in poi e segnalini nuovi mancavano.
  - Cattura: livello guadagnato e Sacchettino accanto al nome compaiono solo dopo l'animazione (`catturaGuadagno` e `marcaDuranteCattura` di `BattagliaScene`); la cattura resta salvata prima della scena.
  - Emblemi dei tipi centrati sull'asse delle gemme (`scripts/assets/center-type-emblems.py`, tele quadrate).
  - Stacco della Suprema inquadrato sul volto (`splashFacePosition`: quarto alto del riquadro del soggetto, ingrandito).
  - Foggia: il furto del mezzo manda in Questura; la denuncia (pallino 34, condivisa) dà il verbale per Asciugamano.
  - Voider e Oniros al livello 78 (decisione dell'utente).
  - Gara del Prof.: la telefonata parte quando il primo giocatore entra nel Percorso 12 (accesso da Foggia); il premio resta l'evento di cattura `doc-percorso-10-gara-fusioni`, che ora la richiede. La vecchia telefonata del Percorso 10 è tolta (`REMOVED_IDS`).
  - Avviso della fusione di Axolux: i ritratti restano nel palco (niente ritratto «grande» della scheda Squadra).
  - Mappe della Lega: la Lega di Roma ha la mappa dell'arena (`Lega_Roma.ts`, pittura Lega-1: ingresso disegnato dal gioco e pallino dipinto); dall'arena (pallino 2) «Entra nella Lega». La schermata della Lega mostra le sale dei Superquattro sulla pittura Lega-2 (`LeagueRoomsMap`: pallini 1–4 del giocatore 1, 5–8 del giocatore 2, Campione in cima), con incontri vinti e prossimo. «Torna alla mappa» riporta all'arena.
- Richieste dell'utente del 9 dicembre 2026 (sera, revisione 18 dei contenuti):
  - Lega come mappa normale: da Roma (otto medaglie) all'arena `Lega_Roma`; dal pallino 2 si sale alle Sale della Lega (`Lega_2`, luogo nascosto con origine `Lega_Roma`, otto medaglie). Superquattro del Database come allenatori sui pallini, accoppiati per id (`leagueTrainerIds` di `src/engine/leagueVictory.ts`): 1–4 del giocatore 1 (332, 334, 336, 338), 5–8 del giocatore 2 (333, 335, 337, 339), ognuno solo dopo il precedente (`requirements.completedInteractions`). Chi batte i suoi quattro vince la Lega (`resolveBattleConclusion` salva `league.winner` al primo e lo stato `completed`; `roadBlockContextFor` apre le strade legate alla Lega). Il Rivale 340 è il Campione facoltativo al pallino 10 (nuovo, sala in cima), un'interazione per giocatore. «Entra nella Lega» non esiste più. `contentPlaceOf('Lega_2')` = `Lega`.
  - Database del 9 dicembre: Superquattro aggiornati. Il foglio lascia vuote le specie del Rivale 340: l'utente conferma la squadra di prima (`CORREZIONI['squadra_allenatore']` di `import-database.py`, solo se la riga non ha specie).
  - Interazioni condivise: se un'interazione è (o è diventata) condivisa, il completamento registrato per uno dei due vale anche per l'altro (`src/interactions/sharedCompletion.ts`, registro aggiornato dal catalogo). Serviva per la Casa di Asso, condivisa dal 7 dicembre ma registrata per un solo giocatore nelle partite precedenti: l'altro restava bloccato prima di Eddy e Paz.
  - Borsa nell'app desktop: un clic un po' mosso su un'immagine avviava il trascinamento nativo; il clic non arrivava e, lasciata l'immagine sulla pagina, la finestra navigava verso il file (il gioco «si ricaricava»). Immagini e collegamenti non si trascinano più e nulla lasciato sulla pagina la fa navigare (`src/utils/nativeDragGuard.ts`, `img { -webkit-user-drag: none }`).
  - Doppio attacco: è la regola dei round (`nextBattleSide`). Chi viene paralizzato (o guarisce) cambia l'ordine del round successivo, e un tiro di paralisi fallito, il sonno, un'obbedienza fallita delle forme «(luce)» o il Boost velocità fanno agire l'altro due volte di seguito. Nessuna modifica.
- Richieste dell'utente del 10 dicembre 2026:
  - Mappe locali 8K (vedi la voce «Mappe locali»): nessun pallino dipinto, segnalino sempre disegnato (`LocalMapBoard`); reti invariate, perché le pitture ricalcano i vecchi tracciati allargati a 16:9. File rinominati `Reggio_Calabria` e `Nascondiglio`. Dopo il terremoto Reggio Calabria usa `Reggio_Calabria_terremoto` (`src/data/localMapImages.ts`).
  - Sfondi di battaglia 8K in `data-source/backgrounds-8k/*.jpg`; `scripts/assets/build-battle-backgrounds.py` scrive `public/backgrounds/<Luogo>.webp` a 1920 px. `MAP_BG` di `src/data/backgrounds.ts` usa i nomi dei luoghi (Milano tiene `milano.jpg`, Lega e sale della Lega `Lega.webp`, il Percorso 3 leggendario quello del Percorso 3); lo sfondo predefinito è il Percorso 1. I temi salvati con i vecchi file (`battle_forest`, `route_N`, `venezia.png`…) si correggono con `migratedBackgroundPath` in `normalizeTheme`.
  - Parallasse: mappe di profondità rigenerate per tutti gli sfondi nuovi (`scripts/depth/generate-depth-maps.py`, Depth Anything V2 Small, `src/data/depthMaps.json`).
  - Copioni delle cutscene per Google Flow (Omni 1.2 Flash): documento di progetto `arkamon-copioni-cutscene.md`; i video tornano in `asset-inbox/cutscene/`.
- Richieste dell'utente dell'11 dicembre 2026:
  - Pallini sulle strade: su tutte le 36 mappe locali i pallini stavano sopra i palazzi (le reti venivano dalle vecchie pitture). Ora stanno sulle strade dipinte nell'8K e le strade fra i pallini seguono quelle dipinte, senza passare sugli altri pallini (`scripts/maps/road-snap/`, correzioni a mano in `overrides.json`). ID, numeri e collegamenti non cambiano; i test di riferimento delle foto non controllano più le coordinate. Pallini, segnalini e pupazzetti della mappa locale circa il 30% più piccoli (`localMapBoard.css`).
  - Borsa in battaglia: un oggetto (Sveglia, cure, Sacchettino, Boost) è un'azione dell'allenatore; con l'Arkamon in campo addormentato o confuso non si tira per il sonno o la confusione e il turno non va perso (`azioneAllenatore` di `risolviStatoInizioTurno`). Prima la Sveglia non si poteva usare: il sonno faceva passare il turno.
  - Editor dei pallini (richiesta dell'utente, dopo la prima correzione automatica): con l'Admin acceso (Ctrl+Shift+A) la mappa locale ha «Sposta pallini»; i pallini si trascinano sulla pittura (le loro strade diventano dritte e tratteggiate), le posizioni restano nel browser (`src/settings/nodePositionStore.ts`, funzioni pure in `nodePositions.ts`) e valgono subito in partita. «Esporta posizioni» scarica `arkamon-pallini-AAAA-MM-GG.json`; `python3 scripts/maps/road-snap/apply_positions.py <file>` le scrive nelle reti del gioco e ritraccia solo le strade dei pallini spostati. Dopo l'incorporazione le posizioni salvate coincidono con quelle del gioco e non cambiano più nulla.
  - Lega: il vincitore non blocca più la campagna (`isLeagueTurnLocked` guarda solo un vecchio tentativo in corso); la vittoria sulle Sale (`runId` «lega-mappa-N») sopravvive al ricaricamento; chi l'aveva persa la ritrova al caricamento se ha battuto i suoi quattro Superquattro (`normalizeGameSave`).
  - Posizioni dei pallini dell'utente (file `arkamon-pallini-2026-12-11.json`, 1.756 pallini su tutte le 36 mappe) incorporate con `apply_positions.py`: strade ritracciate lungo quelle dipinte.
  - Database dell'11 dicembre: prezzi e cure dell'Arkastore (Pozione 20 HP a 60, Superpozione 45 a 180, Iperpozione 90 a 400, Pozione Max 800, Antidoto/Antiparalisi/Sveglia 100, Cura totale 300, in `src/shop/catalog.ts`); livelli dei selvatici; Guadagno/Perdita degli allenatori; mosse 460 «Sbocco d'aria» e 507 «Carica statica». Legenda delle mosse Status (`statusMoveRules.json`): paralisi 6/10, sonno 8/10, veleno 8/10 e un sesto degli HP per turno, «Cura veleno e hp» 1/4 degli HP, «Danno fisso» 1/6 degli HP massimi del bersaglio (`dannoFissoMossa`; il foglio scrive «1/6 HP totali»: bersaglio scelto da Claude, da confermare). Allenatori 297–312: il foglio ha abbassato il Guadagno ma non la Perdita (segnalato all'utente).
  - Borsa: gli oggetti di missione (volantini, abbonamento, verbali, biglietto…) non avevano icona e la borsa andava in errore («Questa schermata non è disponibile»); `itemIconId` ora ripiega su `item-<id>` e il glifo del catalogo.
  - Volantini di Eleonora a Piacenza: interazione condivisa con premio per entrambi (revisione 19 dei contenuti). Nelle partite in cui li aveva presi uno solo, l'altro riceve i 5 volantini al caricamento (`normalizeGameSave`).
  - Fontane e barche delle mappe locali (`src/data/localMapAmbience.ts`) rilette sulle pitture 8K e legate al file della pittura (`ambienceForImage`); fontane-monumento senza zampilli (`jets: false`).
  - Animazioni d'ambiente (richiesta dell'utente, niente stendardi): nuvolette con ombra sulle mappe all'aperto di giorno, gabbiani sul mare, fumo da comignoli, falò, ciminiere, fumarole ed Etna (`OUTDOOR_DAY`, `GULLS`, `SMOKE` di `localMapAmbience.ts`); lava che pulsa, cascate che scorrono e luci notturne di Milano e dell'arena da livelli ricavati dalle pitture (`scripts/maps/build-ambience-layers.py` → `public/maps/ambience/*.webp` e `src/data/mapAmbienceLayers.json`, riquadri delle cascate e della lava nello script). Con il movimento ridotto restano solo i bagliori fermi (`data-still`).
  - VFX delle mosse: tutte le 516 mosse usano uno sprite sheet `moveset:*`. Le 240 senza effetto proprio (dalla 277) riusano quello di una mossa con lo stesso effetto di stato o dello stesso tipo e potenza (`scripts/vfx/assign-reused-vfx.py` → `src/data/move-vfx-reuse.json`, `getMoveVfxSpriteAssignment`). Niente più ricette con immagini statiche animate in CSS né scia SVG (`VfxTravelTrail` tolta). Gli effetti ad area (`center`) cadevano al centro dello schermo: ora si centrano sul bersaglio (ancore dei dati e `getBattleVfxAnchorPosition`).
  - Immagini mancanti (documento di progetto «Immagini mancanti e prompt, lotto 5»): 10 oggetti di missione, 11 NPC senza nome, 23 illustrazioni dei luoghi (`src/data/placeVignettes.ts`, al posto del ritratto nel riquadro dell'interazione), 75 ritratti compatti degli Arkamon. Nomi attesi già in `ui-source/game-art-inbox.json` e collegati in `GameArt.tsx`; consegna in `asset-inbox/lotto-5/`.
- Richieste dell'utente del 14 dicembre 2026:
  - Contorni HD delle animazioni: la maschera d'autore è circa un terzo del video, quindi ingrandita dava bordi a scalini e un alone chiaro/verdastro attorno alla linea nera (esempio dell'utente: il gallo, specie 65). Sui bordi netti fra corpo e fondo l'alpha ora segue il video HD (filtro guidato sulla griglia della maschera), l'alone più chiaro della linea scura vicina sparisce e il colore del bordo è il video senza la dominante dello schermo; bagliori ed effetti semitrasparenti restano quelli d'autore, le specie dal corpo verde su schermo verde (`keepBody`, da `preserveGreenBody`/`preserveSaturatedGreenBody` dei metadati) cambiano solo l'alpha. Algoritmo in `scripts/arkamon-edge-refine.mjs`, usato da `scripts/desktop/hd.mjs` (pagine Desktop HD, `version` 2: vanno ricompilate tutte) e riscritto per la scheda video in `detailGpu.ts` (tre passaggi in RGBA16F; senza `EXT_color_buffer_float` resta la composizione di prima). La composizione software di `detailPixels.ts` non lo applica (troppo lenta per fotogramma).
  - Repo rinominata `Andreatz/Arkamon` (era `Arkamon-Beta`): base di Vite e configurazioni di Playwright passano a `/Arkamon/`, il sito è `https://andreatz.github.io/Arkamon/` (il vecchio indirizzo non reindirizza) e i media remoti vengono da `raw.githubusercontent.com/Andreatz/Arkamon/<revisione>`. Dopo la rinomina la sorgente di Pages era tornata su «Deploy from a branch» (Jekyll fallisce su `ROADMAP.md`): va rimessa su «GitHub Actions».
- Richieste dell'utente del 15 dicembre 2026:
  - Contorni HD senza buchi: su Zoorian (105–106, schermo blu) il bordo HD bucava ali, zampe e pungiglione, perché il grigio-azzurro del corpo somiglia a un misto di schermo. Ora dove la maschera d'autore è piena anche attorno (3×3 della griglia) l'alpha non scende; l'alone si toglie solo dove la maschera d'autore non era già piena e il pixel è mescolato allo schermo per almeno il 15% (`HALO_MIX`, `HALO_AUTHORED`); lo schermo di riferimento vicino deve avere un eccesso di almeno 0,25 (`SCREEN_MIN`). Pagine Desktop HD `version` 3 (da ricompilare). Controllo: 424 fotogrammi di 53 specie (tutte le 25 su schermo blu) senza buchi interni.
  - Sfide fra giocatore 1 e giocatore 2: anche con il collegamento QR attivo si giocano dai comandi a schermo (`audienceChannelForBattle` restituisce null con `duello`).
  - Rianimatore a 3.000 monete (`src/shop/catalog.ts`).
  - Contro capipalestra, rivale (Edo, Percorso 15, Lega: `rivale` del Database) e Superquattro il giocatore usa una sola Mossa Suprema per battaglia e una sola pozione per Arkamon (oggetti che ridanno HP: Pozione, Superpozione, Iperpozione, Pozione Max, Cornetto); cure degli status, Rianimatore e Boost restano con le loro regole. `src/shop/bossBattleLimits.ts`, usi salvati in `limitiSfida` della battaglia; pulsante della Suprema «Già usata», borsa con il motivo.
- Il pubblico vota soltanto le mosse dei normali NPC. Il canale QR `boss` è un invito privato per un singolo ospite che interpreta Capipalestra, rivale, Superquattro o Campione: non è una votazione pubblica. Rinnovo, revoca e scadenza invalidano il precedente controllore. Il fallback della regia è esplicito; non introdurre una Suprema votabile. Regola aggiornata il 14 ottobre 2026.
- La Lega (dal 9 dicembre 2026, richiesta dell'utente) è una mappa normale, non più una schermata con quattro battaglie consecutive: vedi le richieste del 9 dicembre (sera). La vecchia schermata `lega` e le azioni `iniziaLega`/`concludiBattagliaLega` restano solo per chiudere un tentativo salvato prima; la sezione Lega dell'Admin non esiste più.
- Audio (26 novembre 2026): la musica è la colonna sonora dell'utente (`public/audio/music/<id>.mp3`, MP3 VBR `-V5` dal 5 dicembre per il limite di Pages; contesti in `src/data/audio-music.json`, analisi in `audio-music-analysis.json`; Pordenone, Nascondiglio e leggendari hanno un brano proprio); tutti gli altri suoni nascono da `scripts/audio/generate-sfx.py` (`public/audio/sfx`). Non reintrodurre campioni esterni né la vecchia libreria `public/sounds`. Un nuovo effetto si aggiunge al generatore e si rigenera. Vedi [audio](docs/audio.md).
- Transizioni (27 novembre 2026, decisioni dell'utente): regia solo per fine battaglia (`tx-luce`), titolo → gioco (`tx-titolo`) e viaggio mappa ↔ luoghi (fumo Filmbro `tx-fumo`, licenza da verificare prima della pubblicazione); clip in `public/ui/transitions`, script `scripts/transitions/build-clips.py`. L'ingresso in battaglia è la Carta VS; ogni altro cambio di scena è una dissolvenza semplice. Non reintrodurre regie disegnate in codice (nuvole, frusta, sipario…). Vedi [transizioni](docs/transizioni.md).
- VFX delle mosse (4 dicembre 2026, decisione dell'utente): in battaglia solo gli sprite sheet e le GIF di ottobre (`move-vfx-assignments.json`, `public/vfx`). Le sequenze disegnate in codice per forma dell'attaccante (`src/components/vfx/signature`, atlante `motifs.webp`) sono state tolte: non reintrodurle.
- Mappa locale a palco (4 dicembre 2026):
  - con la mappa ingrandita il puntatore (mouse o dito) la trascina liberamente entro i bordi della camera;
  - la visuale torna sulla pedina quando si muove, cambia turno o si passa alla mappa intera;
  - un trascinamento iniziato su un pallino non lo seleziona;
  - la rotellina ingrandisce attorno al puntatore, dalla mappa intera fino a tre volte la mappa che copre lo schermo; lo zoom resta quando la pedina si muove e si azzera con «Mappa intera»;
  - il pannello della squadra si riduce a icona (`src/settings/localMapView.ts`, preferenza dello schermo fuori dai salvataggi);
  - le uscite si percorrono: «Verso *luogo* · 1 movimento» porta nel luogo scritto sull'uscita, con le strade bloccate della mappa principale (`src/interactions/localExit.ts`).
- Niente spoiler (5 dicembre 2026, richiesta dell'utente): prima di aprire un'interazione la scheda del pallino, i nomi dei pallini e l'obiettivo mostrano solo chi o che cosa c'è (`interactionPublicTitle`: «Oggetto a terra», non «Oggetto a terra: Pozione Max») e una frase generica per tipo; battute e premi si vedono solo nel riquadro dell'interazione. Gli eventi automatici non diventano obiettivi.
- Interazioni come riquadro sopra la mappa (4 dicembre 2026, richiesta dell'utente, `src/interactions/InteractionPopup.tsx`): ritratto dell'NPC a mezzo busto e finestra di dialogo in basso, con linguette se il pallino ha più interazioni e la risposta al posto della battuta dopo il comando. La cornice è quella dei messaggi di battaglia resa 9-slice da `scripts/assets/build-dialog-frame.py` (`public/ui/dialog`, gemme a parte). Mentre il riquadro è aperto la scheda del punto a destra è nascosta. Non tornare alla finestra a parte.
- Vassoio dei dadi (4 dicembre 2026): resta nelle proporzioni della pittura (1000 × 679); il contenuto sta sul velluto e si ridimensiona con il vassoio (unità del contenitore). Due tempi, decisione dell'utente: prima i dadi, grandi e al centro (sette per riga oltre i 12); dopo 750 ms dai dadi posati, al loro posto soltanto il «Danno totale» (la somma dei singoli dadi resta solo per i lettori di schermo). Non usare `object-fit: fill` né lasciare che il contenuto ne allunghi l'altezza.
- Mappe locali (10 dicembre 2026, pitture 8K dell'utente): le sorgenti stanno in `data-source/maps-8k/*.jpg` e non si ingrandiscono più con Real-ESRGAN. `npm run maps:build` (`scripts/maps/build-map-images.py`) scrive la base `public/maps/<nome>.webp` (un quarto dell'8K) e i soli tasselli ×2 di `public/maps/hd/` (manifest `src/data/mapTiles.json`, `src/components/map/HdMapTiles.tsx`); il ×4 non si pubblica per il limite di Pages. Le pitture non hanno pallini rossi: il gioco disegna sempre il segnalino. Vedi `docs/local-maps.md`.
- Sprite di spalle in battaglia (4 dicembre 2026, richiesta dell'utente): gli Arkamon dei giocatori sono il 30% più piccoli (`BACK_SPRITE_BUST_SCALE` 1,12 invece di 1,6, `src/components/battle/backSpriteFraming.ts`). Dal 5 dicembre l'inquadratura sale (`BACK_SPRITE_BUST_LIFT` −0,03): la testa sta sotto il bordo della finestra e si vede buona parte del corpo. Numeri degli HP del giocatore al centro della barra come quelli dell'avversario (il vecchio spostamento del tema si azzera in `battleLayoutMigration.ts`). Sulla mappa locale pallini, pupazzetti e pedine si ordinano per quota (chi sta più in basso sta davanti).
- Il Superquattro 333 si chiama FedeAsc (era Brenda; decisione dell'utente del 4 dicembre 2026): cambiato in `data-source/Database.xlsx` e negli indizi della Via Vittoria (revisione 7 dei contenuti). Una Lega già precompilata nell'Admin tiene il nome salvato finché non la si ricompila o rinomina.
- Azzeramento delle interazioni (4 dicembre 2026, decisione dell'utente, revisione 6 dei contenuti): un catalogo salvato con revisione inferiore a 6 riparte dai soli contenuti del gioco (`DOCUMENT_CONTENT.reset`), ognuno sul suo pallino. Voci e strade bloccate aggiunte, modificate o eliminate prima dalla regia si perdono; dopo l'azzeramento le modifiche restano.
- La mappa a griglia e la modalità SVG dell'interfaccia sono state rimosse il 18 novembre 2026: non reintrodurle. Conservare lo stack attuale; eventuali migrazioni principali richiedono un piano e verifiche dedicate.
- Mosse del foglio (decisioni del 18 novembre 2026). La precisione si tira su un d10 dedicato. «Max 3 usi» vale per battaglia. La priorità apre una finestra prima del turno avversario. I valori stanno in `src/data/statusMoveRules.json`: cura 50% e 25%, danno fisso 10, immunità per 5 turni. Kit iniziale: 1 Sacchettino.
- Axolux non ha mosse né evoluzioni. A fine battaglia, se in squadra o nel deposito c'è almeno una specie compatibile, una di esse scelta a caso diventa la sua forma «(luce)» allo stesso livello (`src/engine/fusion.ts`). Se non ce n'è nessuna, Axolux attende.
- Specifica STAB/valutazione IA ancora da consolidare: non cambiare bilanciamento per risolvere una discrepanza fra nomi nel codice e descrizione VBA.
- Database del 16 novembre 2026 (decisioni dell'utente del 17 novembre): specie, mosse, incontri e allenatori vengono da `data-source/Database.xlsx` tramite `python3 scripts/data/import-database.py` (mai modificare a mano i JSON generati). 206 specie giocabili. Le mosse Status prendono i valori da `src/data/statusMoveRules.json`. La cattura usa un Sacchettino della borsa e la tabella d20 di `src/data/captureTable.json` (sostituisce la formula 3d6 descritta più sotto). Oggetti, prezzi e città di vendita in `src/shop/catalog.ts`; Boost, Profumo speciale, Bicicletta e Monopattino seguono le regole proposte lì descritte. I salvataggi senza `dataVersion: 2` vengono migrati una volta (`src/data/trainerMigration.ts`); la rinomina dei luoghi si applica una volta a quelli precedenti a `dataVersion: 3`. Confermati dall'utente: soglia «HP pieno + status» della tabella d20, Boost (danno ×1,25, vietati nelle sfide importanti), Bicicletta e Monopattino a 100.000, nome Sacchettino Supremo. Squadre del rivale (Database del 4 dicembre 2026): Arkamon ufficiali dell'utente; lo starter scartato dai giocatori è scritto con una specie segnaposto della linea di uno starter (3, 4…) o lasciato vuoto, e l'importazione lo trasforma in 0 (risolto in partita allo stadio del livello). Edo a Palermo, Rivale al Percorso 15 e Rivale della Lega (Trinitron, starter scartato nello slot 4).

Vedi [audit corrente](docs/project-audit-2026-10-10.md) per prove, limiti e priorità.

## 🎮 Cos'è Arkamon

Gioco ibrido **Pokémon × boardgame con dadi D6** (stile D&D), in versione web.
Originariamente prototipato in PowerPoint+VBA, ora React/TypeScript.

**Ambientazione**: Italia stilizzata (la mappa principale è una versione fantasy della penisola italiana).

**Modalità di gioco**: 2 giocatori principali a turni + altri giocatori che interpretano Capipalestra e Rivale (ruoli PvP).

**Loop di gioco**:
1. Scelta starter in laboratorio (1 di 3, il terzo va al Rivale)
2. Movimento sulla mappa principale (città + percorsi)
3. Esplorazione cespugli (cattura Pokémon) e palestre (sfide)
4. Battaglie a turni: selvaggio / NPC / PvP
5. Progressione tramite XP, evoluzioni, monete, badge

## 🏗️ Stack & comandi

- **Stack**: React 18 + TypeScript + Vite 7 + Tailwind 3 + Zustand 4
- **Node**: 20.19+
- **Pacchetto**: `npm` (NON usare yarn/pnpm in questa repo)

```bash
npm install      # prima volta
npm run dev      # http://localhost:3000 con hot reload
npm run build    # build produzione (base: /)
npm run preview  # anteprima del build
GITHUB_PAGES=true npm run build  # build con base /Arkamon/ per GH Pages
```

### Deploy GitHub Pages
- Workflow `.github/workflows/ci.yml` (push su `main` o "Run workflow" manuale). Il job `test-build` esegue unit, build, flussi browser e release compilata, poi sigilla l'artefatto con `release-verification.mjs seal --scope web`; `deploy` pubblica solo quell'artefatto. Il job `native-release` (main, notte, manuale) verifica animazioni native, VFX compilati e budget di avvio senza bloccare Pages. Aggiornato il 21 novembre 2026 (audit fase 7).
- Pubblica su `https://andreatz.github.io/Arkamon/`. Settings → Pages → Source deve restare su "GitHub Actions" (`build_type: workflow`), anche dopo il primo deploy. La sorgente `main`/radice attiva Jekyll sui documenti invece di servire la build Vite; vedi [configurazione Pages](docs/github-pages-deployment.md).
- I path runtime di asset (`/sprites/...`, `/backgrounds/...`, `/ui/...`, `/maps/...`) **devono** passare per `src/utils/assetUrl.ts`: Vite riscrive solo gli asset importati staticamente, gli altri vanno prefissati con `import.meta.env.BASE_URL` a mano.

⚠️ **NON eseguire MAI `npm audit fix --force`**: ha già rotto la repo una volta forzando Vite v5 → v8. Se vedi vulnerabilità "moderate" su dev-dependencies, ignorale. Vedi `INSTRUZIONI.md`.

## 📁 Architettura

```
src/
├── data/         JSON di gioco (pokemon, mosse, tipi, mappe…) + index.ts (loader tipizzato)
├── types/        Interfacce TypeScript del dominio
├── engine/       LOGICA PURA. Niente React/DOM qui. Testabile in isolamento.
├── store/        Stato globale Zustand + persistenza localStorage
├── scenes/       Schermate React (Titolo, Laboratorio, MappaPrincipale, Battaglia, …)
├── components/   UI riutilizzabile (HpBar, MoveButton, …)
├── App.tsx       Router scene
├── main.tsx      Entry React
└── index.css     Variabili CSS globali (--arka-*)
```

## 🎯 Specifiche di game design (autoritative, dal VBA)

### Pokémon — `Pokemon_Base`
- **Totale**: 110 specie (ID 1-110)
- **Starter**: ID 1 (Vyrath/Normale), 5 (Darklaw/Oscurità), 9 (Felyss/Psico) — 4 stadi ognuno
- **Squadra**: massimo **6** in attivo, gli altri in deposito (3 box × ~35 slot)
- **Tipi**: 8 in totale → `Normale, Elettro, Fuoco, Terra, Acqua, Erba, Oscurità, Psico`
- **Categorie** (determinano crescita HP per livello):

| Categoria    | HP/livello | Esempi              |
| ------------ | ---------- | ------------------- |
| Lenta        | +1.0       | Sparkly, Grimbolt   |
| Media        | +1.5       | Vyrath, Darklaw, Felyss (gli starter) |
| Veloce       | +2.0       | Clastoom, Blazion   |
| Leggendaria  | +3.14      | Ao-shin, Aka-shin, Oniros, Voider |

- **HP base**: 12 per tutti i Pokémon (livello base 5)
- **Livelli**: minimo 5, massimo 100
- **Mosse**: 3 slot fissi (`Mossa1_ID, Mossa2_ID, Mossa3_ID` nella tabella). Alcuni stadi hanno solo 1-2 mosse (gli ID 0 sono slot vuoti).
- **Tasso cattura**: per Pokémon (1 = leggendari, 5 = molto facile da catturare)
- **Evoluzione**: campo `Livello_Evoluzione` + `Evoluzione_ID`. Esempi:
  - Starter: lvl 15 → 35 → 55
  - Linee a 3 stadi (Wormaren, Clastoom, Chimzap, RS-219, Leafrex, Shabyss, ecc.): lvl 19 → 40
  - Linee a 2 stadi (la maggioranza): lvl 26
- ⚠️ **Bug noto nel database**: alcuni Pokémon non hanno categoria popolata (Ervys 99-100, Xesar 101-102, Zoorian 105-106). Quando porti il dato in JSON, segnalalo.

### Mosse — `Mosse`
Ogni mossa ha:
- `ID_Mossa`, `Nome_Mossa`, `Tipo`
- 96 colonne `Dadi_lvl_5..Dadi_lvl_100` (numero di D6 da tirare a quel livello)
- 96 colonne `Incremento_lvl_5..Incremento_lvl_100` (bonus piatto sommato al tiro)
- Esempi: "Soffio" (Normale, 1d6+1 a lvl 5, 20d6+20 a lvl 100), "Voltaggio" (Elettro, 1d6+1 a lvl 5)

### Matrice tipi 8×8 — `Tipi`
Riga = tipo attaccante, colonna = tipo difensore.

| ATK \ DEF  | Norm | Elet | Fuoc | Terr | Acqu | Erba | Oscu | Psic |
| ---------- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ---- |
| Normale    | 1    | 1    | 1    | 1    | 1    | 1    | 1    | 1    |
| Elettro    | 1    | 1    | 1    | 0.5  | **2**  | 1    | 1    | 1    |
| Fuoco      | 1    | 1    | 1    | 1    | 0.5  | **2**  | 1    | 1    |
| Terra      | 1    | **2**  | 1    | 1    | 1    | 0.5  | 1    | 1    |
| Acqua      | 1    | 0.5  | **2**  | **2**  | 1    | 1    | 1    | 1    |
| Erba       | 1    | 1    | 0.5  | 1    | **2**  | 1    | 1    | 1    |
| Oscurità   | 1    | 1    | 1    | 1    | 1    | 1    | 1    | **2**  |
| Psico      | 1    | 1    | 1    | 1    | 1    | 1    | **2**  | 1    |

Nessun tipo ha immunità (0×); tutto è 0.5 / 1 / 2.

> **Nota di bilanciamento**: il prototipo VBA usava **1.5×** per le superefficaci. Dal 7 dicembre 2026 (decisione dell'utente) le superefficaci fanno **2×**: la matrice viene dal foglio `Tipi` di `data-source/Database.xlsx` tramite `import-database.py` (`src/data/tipi.json`).

### Calcolo HP massimi
```
hpMax(idBase, livello) = 
  livello <= 5 ? hpBase
                : hpBase + Int((livello - 5) * hpPerLivello[categoria])
```

### Calcolo danno
```
sommaDadi  = somma di N tiri di 1d6  (N = Dadi_lvl_<L>)
incremento = Incremento_lvl_<L>
mult       = TipiMatrix[tipoMossa][tipoDifensore]   // 0.5, 1 o 2
danno      = roundHalfUp((sommaDadi + incremento) * mult)
```

⚠️ **Lo STAB (1.5×) NON è applicato al danno** nel VBA originale: è usato **solo** dall'AI per scegliere la mossa migliore (vedi sotto). Quando porti questa logica in TS, mantieni lo stesso comportamento (o segnalalo all'utente prima di cambiarlo).

### AI scelta mossa NPC
```
score(mossa) = ((numD6 * 3.5) + incremento) * mult * stabMult
  dove stabMult = 1.5 se tipo_mossa == tipo_attaccante, altrimenti 1.0
sceglie la mossa col score più alto
in caso di pareggio, 50/50 tra le mosse pari merito
```

### Cattura (solo battaglie selvatiche)
```
roll          = 3d6   (tre tiri di 1d6 sommati, range 3..18)
sogliaSuccesso = tassoCattura * (2 - hpAttualiB / hpMaxB)
catturaRiuscita = roll <= sogliaSuccesso
```
- HP pieno → moltiplicatore 1× (più difficile)
- HP a 0 → moltiplicatore 2× (più facile)
- `tassoCattura` per Pokémon: dal database (1 leggendari, 5 comuni)

### Determinazione primo turno
- Livello più alto → tocca a quel giocatore
- Pareggio → casuale 50/50

### Cespugli (incontri)
- 7 cespugli per percorso, etichettati A-G (vedi `Incontri_Selvatici`)
- Ogni cespuglio ha 3-4 Pokémon assegnati con probabilità:
  - **Comune**: peso 60
  - **Medio**: peso 30
  - **Difficile**: peso 10
- Algoritmo di scelta: peso totale → roll random nel range → indice corrispondente
- **Ogni cespuglio è visitabile UNA SOLA VOLTA per giocatore** (flag persistente)

### Combattimento (3 tipi)
Tutti a turni, basati su D6.

| Tipo            | Azioni giocatore         | Avversario controllato da | Cattura disponibile? |
| --------------- | ------------------------ | ------------------------- | -------------------- |
| **Selvatico**   | 3 mosse o **Cattura**    | AI random (3 mosse)       | ✅ sì                 |
| **Allenatore_NPC** | 3 mosse              | AI con `ScegliMossaIA`    | ❌ no                 |
| **PvP**         | 3 mosse                  | Terzo giocatore (3 mosse PvP) | ❌ no             |

Il prototipo VBA ripristinava gli HP alla fine. Dal 21 novembre 2026 anche la regola web cura completamente la squadra a fine battaglia, con ritorno alla scena precedente (`Fonte_Ritorno`).

### Sistema XP & Level Up (già presente nel VBA)
- 1 punto EXP per nemico sconfitto
- 1 punto EXP = 1 livello immediato, se consentito dalla fascia di squadra; al cap il premio è scartato. Nessuna EXP accumulata o recuperata dopo il riordino della squadra.
- Da gestire in roadmap: `2× exp` per cattura, `EXP limitata per percorso`
- Salita di livello → ricalcolo HP max + scaling automatico delle mosse

### Sistema Monete (già presente nel VBA)
- +200$ per allenatore NPC battuto
- +1000$ per Capopalestra battuto
- −200$ se sconfitto da un allenatore

### Sistemi futuri (in roadmap originale, NON ancora implementati)
- **Stati**: Confusione (2 turni, 50% di colpirsi), Sonno (3 turni, 50% sveglia/turno saltato), Avvelenamento (10% HP/turno)
- **Mosse di cura HP** a percentuale
- **Mossa Suprema**: danno doppio + autodanno (50% HP max)
- **Oggetti**: Masterball (cattura 100%)
- **Pulsante turno A↔B**

### Mappa principale (`Mappe`)
28 luoghi totali, ognuno mappato a una slide PowerPoint. Quando porti in TS, mappa luogo → componente scena.

| Luogo            | Slide ID PPT |
| ---------------- | ------------ |
| Venezia (start)  | 4            |
| Percorso_1       | 5            |
| Piacenza         | 6            |
| Percorso_2       | 7            |
| Milano           | 8            |
| Percorso_3..6    | 9, 10, 11, 12|
| Torino           | 13           |
| Grosseto         | 14           |
| Civitavecchia    | 15           |
| Percorso_7       | 16           |
| Cagliari         | 17           |
| Percorso_8       | 18           |
| Palermo          | 19           |
| Percorso_9       | 20           |
| ReggioCalabria   | 21           |
| Percorso_10      | 22           |
| Foggia           | 23           |
| Percorso_11..12  | 24, 25       |
| Napoli           | 26           |
| Molisnt (ora Percorso_13) | 27  |
| Percorso_13 (ora Percorso_14) | 28 |
| Pescara          | 29           |
| Percorso_14 (ora Percorso_15, Via Vittoria) | 30 |
| Roma             | 31           |
| (slide 32 = VS)  | 32           |
| (slide 33 = battaglia) | 33     |
| (slide 34-36 = box deposito 1-3) | 34-36 |

## 📦 La cartella `old_files/` (FONTE DELLA VERITÀ originale)

Contiene il **prototipo VBA originale** (codice `.bas`/`.cls`/`.frm`, le slide PowerPoint esportate come immagini, l'Excel del database). È la **fonte autorevole** per qualunque dubbio sulla logica di gioco.

### Struttura attesa di `old_files/`

| File                          | Contenuto                                |
| ----------------------------- | ---------------------------------------- |
| `Mod_Battle_Engine.bas`       | Calcolo danno, AI, cattura, fine battaglia |
| `Mod_Game_Events.bas`         | Setup starter, scelta Rivale, transizioni di scena |
| `Mod_UI_Manager.bas`          | Visibilità pulsanti, sprite, infobox     |
| `Mod_ButtonClick_Handlers.bas`| Handler `*_Click()` collegati alle forme PowerPoint |
| `Mod_Deposito.bas`            | Apertura box, scambio squadra↔deposito (3 box × 35+ slot) |
| `Mod_Utilities.bas`           | Helper generici (CSV, lookup, dadi, clamp livello) |
| `Database.xlsx`               | 11 fogli: Pokemon_Base, Mosse, Crescita_HP, Tipi, Mappe, Stato_Giocatore, Incontri_Selvatici, Allenatori, Battaglia_Corrente, Giocatore[1\|2]_Squadra, Giocatore[1\|2]_Deposito |
| Slide esportate (.png)        | Screenshot delle scene (titolo, laboratorio, mappa, percorso, battaglia, deposito, evoluzione) |

### Funzioni VBA chiave (già implementate, da portare in TS)

**Engine (logica pura, → `src/engine/`)**:
- `CalcolaHPMax(idBase, livello)` → numero
- `LanciaDadi(n)` → somma di n D6
- `OttieniParametriMossaAlLivello(mossaID, livello)` → `{nome, tipo, numD6, incremento}`
- `TipoMultiplier(tipoAtk, tipoDef)` → 0.5 | 1 | 2
- `ScegliMossaIA(idBaseAtt, lvAtt, idBaseDif)` → indice 1..3
- `CalcolaEApplicaDanno(latoAttaccante, idxMossa, ...)` → applica danno + restituisce messaggio
- `EseguiAzioneCattura()` → calcola roll cattura, esegue
- `DeterminaPrimoTurno(lvA, lvB)` → "A" | "B"
- `PesoCategoria(categoria)` → 60 | 30 | 10
- `ScegliIndicePesato(possibiliIncontri)` → indice del Pokémon che appare nel cespuglio
- `ControllaSeEvolve()` → bool (se il Pokémon attuale ha raggiunto la soglia)
- `GestisciLevelUp()` → applica level up, aggiorna HP max, applica mosse nuove

**State (Zustand → `src/store/gameStore.ts`)**:
- Tutto ciò che è in `Battaglia_Corrente`, `Giocatore[1|2]_Squadra/Deposito`, `Stato_Giocatore`
- Persistenza in localStorage (sostituisce il salvataggio Excel del VBA)

**UI (React → `src/scenes/` e `src/components/`)**:
- `AbilitaPulsantiPerTurno`, `AggiornaUI_PostAzione`, `AggiornaSpritePokemon`, `MostraInfoBox` → diventano stato React/Zustand
- `ApriInterfacciaDeposito` → `DepositoScene.tsx`
- `AvviaScenaEvoluzione` → `EvoluzioneScene.tsx`

### Regole d'uso di `old_files/`

1. **Quando hai un dubbio sul comportamento atteso, controlla PRIMA in `old_files/`**, non inventare.
2. **Non importare** quei file: servono solo come specifica.
3. **Quando porti una funzione VBA in TS**, aggiungi un commento:
   ```ts
   // Porting di: <NomeOriginale> da old_files/<File>.bas
   ```
4. **Le slide PowerPoint contengono mockup** (titolo, laboratorio, mappa Italia, percorso con cespugli, battaglia, deposito, evoluzione) → usali come riferimento per layout e stile visivo.
5. **Se trovi una formula in VBA che differisce dall'implementazione TS attuale**, segnalala all'utente prima di "correggerla".

## 📝 Convenzioni di codice

- **TypeScript strict**: niente `any` impliciti.
- **Engine puro**: `src/engine/*` non importa nulla da React, DOM, store. Funzioni pure per testabilità.
- **Determinismo**: i tiri di dadi passano per un helper `rollD6(n, rng?)` in `engine/` (così si può seedare nei test).
- **Store**: lo stato di gioco vive in `src/store/gameStore.ts` (Zustand). Le scene leggono via selettori, non destrutturano l'intero store.
- **Stile**: Tailwind con palette custom in `tailwind.config.js`. Colori globali via variabili CSS in `src/index.css` (`--arka-primary`, `--arka-bg`, ecc.). NON hardcodare `#xxxxxx` nei componenti.
- **Naming**: scene in `PascalCaseScene.tsx`, componenti in `PascalCase.tsx`, helper in `camelCase.ts`.
- **i18n**: il gioco è in **italiano**. Tutti i testi UI in italiano. I nomi delle variabili/funzioni in inglese (standard del codice).

## 🚫 Cose da NON fare

- ❌ NON lanciare `npm audit fix --force`
- ❌ NON cambiare la versione principale di Vite o altre dipendenze senza un piano di migrazione
- ❌ NON aggiungere dipendenze pesanti senza chiedere (il bundle deve restare leggero per Tauri)
- ❌ NON spostare logica dell'engine dentro i componenti React
- ❌ NON usare `localStorage` direttamente nei componenti: passa sempre dallo store (che lo persiste)
- ❌ NON committare file di build (`dist/`, `node_modules/`)
- ❌ NON aggiungere lo STAB al calcolo del danno se non concordato (nel VBA originale è solo nell'AI)

## ✅ Workflow tipico per una feature

1. Aggiorna i tipi in `src/types/index.ts` se necessario
2. Aggiungi/modifica i dati in `src/data/*.json`
3. Aggiungi la logica pura in `src/engine/<nuovoModulo>.ts`
4. Aggiungi lo stato in `src/store/gameStore.ts`
5. Crea/modifica la scena in `src/scenes/<NomeScena>.tsx`
6. Componenti riutilizzabili in `src/components/`
7. Verifica con `npm run dev` e poi `npm run build` (deve passare senza errori TS)

## 🗺️ Stato reale del progetto (dal confronto VBA ↔ React)

Il VBA è **molto più completo** di quanto suggerito dalla roadmap del README. Lista di feature **già funzionanti in VBA** che devono essere portate/finite in TS:

- ✅ Battaglia selvatica (mossa, cattura, AI random)
- ✅ Battaglia NPC (con AI intelligente che usa STAB + tipo)
- ✅ Battaglia PvP (con due pulsantiere mosse)
- ✅ Calcolo danno con efficacia tipi e messaggi ("Superefficace!", "Poco efficace…")
- ✅ Sistema XP e level up con scaling automatico delle mosse
- ✅ Evoluzioni con scena animata dedicata
- ✅ Sistema monete (+200/+1000/-200)
- ✅ Deposito a 3 box, scambio squadra↔deposito
- ✅ Cambio Pokémon in battaglia quando uno è KO
- ✅ Salvataggio del Pokémon scartato per il Rivale
- ✅ Cespugli 1-time per giocatore con incontri pesati
- ✅ Mappa principale con 28 nodi cliccabili (Italia stilizzata)

**Estensioni già presenti nella versione web**:
- Stati, cure percentuali, Mossa Suprema e Masterball.
- Turni A/B e scelta delle mosse dei due lati, anche con voto pubblico.
- Sound effects, musica e animazioni; mappe locali basate sulle foto di riferimento.
- Scaffold Tauri desktop. L'installer aggiornato deve essere verificato separatamente dalla build web.

**Roadmap operativa consigliata** (riformulata):
1. **Fase A — Parità con VBA**: portare in TS tutto ciò che funziona già nel prototipo (priorità ordinata: scena Percorso → Città → Battaglie complete → Deposito → Evoluzione → XP/monete)
2. **Fase B — Estensioni nuove**: Stati, mossa suprema, mosse curative, oggetti
3. **Fase C — Polish**: SFX, animazioni, bilanciamento contenuti
4. **Fase D — Distribuzione**: deploy GitHub Pages + build Tauri desktop

## 💬 Stile delle risposte di Claude Code

- Scrivi in **italiano** (commenti in codice e messaggi all'utente)
- Quando proponi modifiche grosse, **mostra prima un piano** poi applica
- Se devi creare più file insieme, raggruppali in un'unica risposta
- Quando fai refactor, **non rompere l'API pubblica** delle funzioni dell'engine (le scene le importano)
- Dopo ogni modifica significativa, suggerisci di lanciare `npm run dev` e di verificare ad occhio

## 🆘 In caso di dubbio

Se la richiesta è ambigua, chiedi conferma prima di scrivere codice. Meglio una domanda in più che 200 righe da rifare.
