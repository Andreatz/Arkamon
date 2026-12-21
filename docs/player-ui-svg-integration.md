# Le sette viste SVG nel gioco

L’interfaccia degli strumenti dell’allenatore è integrata nell’applicazione React e legge la partita reale: squadra, deposito, HP, status, livelli, scoperte, inventario, monete e progressi dei due giocatori. I pannelli usano il kit di 47 SVG fornito nell’archivio dell’utente, insieme al logo, agli sfondi e alle immagini delle creature già presenti nel gioco.

La schermata di gioco usa il kit vettoriale di [player-kit](../public/ui/player-kit/).

## Dove aprire le schermate

Premi **Partita** per aprire la finestra **La tua partita**. La navigazione principale contiene sei viste. Il negozio usa lo stesso layout, con ingresso esclusivo da un pallino configurato:

| Vista | Percorso nel gioco | Contenuto e operazioni |
| --- | --- | --- |
| Menù Partita | **Partita → Menù Partita** | Posizione, turno, monete, squadra, deposito, scoperte, medaglie e accessi agli strumenti. |
| Gestione Squadra | **Partita → Squadra** | Sei posti, condizioni dei compagni, mosse, fascia dei livelli e riordino dei membri. |
| Deposito Arkamon | **Partita → Deposito** | Box reali, riserve, squadra e spostamento o scambio tra posti. |
| Arkadex | **Partita → Arkadex** | Specie viste e ottenute, ricerca, filtri, esemplari e catena evolutiva. |
| Analisi Arkamon | **Partita → Analisi** | Scheda, crescita, HP, mosse, dadi, affinità e spiegazioni degli status. |
| Borsa Oggetti | **Partita → Borsa** | Scorte possedute, categorie, effetti e uso su un membro della squadra. |
| Negozio | **Mappa locale → Interagisci sul punto → Apri Arkastore** | Catalogo dell’Arkastore, quantità, carrello, costo e saldo effettivi. |

Un pallino configurato con attività **Arkastore** apre la vista Negozio della stessa finestra; la navigazione Partita e le attività generali della città non espongono un negozio. Anche l’ingresso nella scena **Deposito** apre il nuovo layout, con squadra e box della partita. Da Squadra o Deposito, **Analizza Arkamon** porta alla scheda dell’esemplare selezionato. Un solo pulsante **Riprendi il Viaggio**, disponibile in tutte le viste, ed **Esc** chiudono gli strumenti; nella scena Deposito tornano alla scena precedente.

Il selettore **G1 / G2** cambia il giocatore consultato in tutte le viste. Non cambia il giocatore attivo, la sua posizione o le azioni rimaste. L’interfaccia indica separatamente il giocatore selezionato e il turno attuale. La consultazione è disponibile anche quando una modifica è bloccata; i comandi mostrano il motivo.

Diario, Backup, Impostazioni, Cronache, Registro del match e Sfide sono le sei schede principali del Menù Partita. La barra inferiore duplicata è rimossa. Il backup e il registro continuano a usare i formati e le funzioni già descritti in [strumenti del giocatore](player-tools.md) e [Arkadex, Arkastore e sfide](arkadex-arkastore-challenges.md).

## Una schermata completa a 1920×1080

Le sette viste utilizzano un layout compatto su un monitor **1920×1080**, adattandosi all’altezza effettivamente disponibile nel browser: sono verificate anche con aree di gioco **1920×945** e **1920×900**. Intestazione, navigazione, contenuto, strumenti aggiuntivi e comandi finali sono visibili insieme, senza scorrimento della pagina o delle liste interne. Il layout ridistribuisce pannelli e spazi; non applica uno zoom globale e non nasconde contenuti per farli rientrare.

- **Squadra:** tutti e sei i membri, con HP numerici, status e livelli, restano visibili accanto alla scheda e ai comandi dell’Arkamon selezionato.
- **Deposito:** ogni box mostra insieme i **35 posti**, i sei membri della squadra, la destinazione di spostamento e la scheda selezionata. Si cambia box con i comandi già presenti.
- **Arkadex:** le 110 specie sono suddivise in **19 pagine da sei voci**, con due voci nell’ultima pagina. Ricerca, filtri e cambio giocatore riportano alla prima pagina. Informazioni, Mosse ed Evoluzioni hanno schede separate; cambiare pagina non perde l’esemplare selezionato.
- **Analisi:** Scheda, Mosse e Status e cure suddividono i dati; la scheda degli status contiene anche le affinità. Le informazioni duplicate vengono riunite nella scheda pertinente.
- **Borsa:** la griglia conserva tutti gli oggetti della categoria. Il pannello laterale mostra effetto, bersaglio e un solo comando di uso per l’oggetto selezionato. Cambiare oggetto conserva il bersaglio; quando una scorta finisce, la selezione passa a un oggetto ancora posseduto.
- **Negozio:** i sette articoli, le quantità, il dettaglio selezionato e un carrello con tutti e sette gli articoli entrano contemporaneamente nello schermo, compresi totale, saldo, motivi di blocco e comandi di acquisto.
- **Menù Partita:** le sei schede Diario, Backup, Impostazioni, Cronache, Registro del match e Sfide restano affiancate al riepilogo della campagna; il solo comando di ripresa è nel footer.

La disposizione compatta si attiva con almeno **1100 pixel di larghezza e 820 di altezza disponibili**. Le dimensioni verticali di righe, ritratti e intervalli seguono l’altezza della finestra; le barre del browser non richiedono di passare a schermo intero. Su telefono o sotto queste dimensioni, i pannelli tornano a un flusso adattabile con scorrimento, per mantenere leggibili testi e pulsanti. I formati verificati senza scorrimento sono i viewport del gioco di 1920×1080, 1920×945 e 1920×900.

## Squadra, deposito e condizioni reali

Squadra e Analisi mostrano gli esemplari posseduti dal giocatore selezionato, con i loro livelli, HP residui, XP e status. Durante una battaglia, le condizioni sono lette anche dalle istanze aggiornate dello scontro. Le immagini non introducono Arkamon dimostrativi in un gruppo vuoto: prima dello starter viene mostrato lo stato iniziale della squadra.

Il Deposito contiene i **30 box da 35 posti** del motore e i sei posti della squadra. Per organizzarlo, seleziona un Arkamon, premi **Sposta o scambia** e scegli il posto di destinazione. Un posto occupato scambia i due esemplari. Il riordino in Squadra e gli scambi nel Deposito passano attraverso l’azione reale `scambiaSlot`: sono disponibili durante il turno del proprietario, fuori dalla battaglia, dalle sfide e dalle transizioni che richiedono una scelta. Le riserve dei due giocatori restano indipendenti.

Uno spostamento conserva l’identità dell’esemplare, HP, status e livello. Aprire una scheda, cambiare vista o consultare l’altro giocatore non applica una cura. Gli HP residui restano dopo gli scontri; le cure avvengono tramite le azioni previste dal gioco.

La fascia di squadra resta **massimo cinque livelli tra il membro più basso e quello più alto**, inclusi gli Arkamon KO. Le viste Squadra e Deposito mostrano fascia e differenza. Un punto EXP fa salire immediatamente di un livello quando la fascia lo consente; al cap il premio viene scartato. Deposito, Analisi e le altre schede non mostrano contatori EXP accumulati. Uno scambio che crea una squadra fuori fascia viene rifiutato. I vecchi salvataggi conservano livelli e HP: possono essere riordinati senza abbassare i livelli. Le [regole complete del cap](arkadex-arkastore-challenges.md#cap-di-cinque-livelli) continuano ad applicarsi a catture, crescita e nuovi incontri.

## Scoperte, oggetti e acquisti

L’Arkadex usa i progressi separati della campagna per G1 e G2. Una specie sconosciuta non rivela nome, immagine, tipo o mosse; ricerca, filtri e catena evolutiva rispettano questa condizione. Le soglie dei predecessori non scoperti restano nascoste. La scheda di una specie nota può mostrare un esemplare reale in squadra o deposito; quando mancano esemplari, dichiara esplicitamente il riferimento di catalogo al livello 5. Le animazioni si avviano su richiesta per la scheda selezionata.

La Borsa mostra soltanto le quantità possedute dal giocatore consultato. L’uso fuori dalla battaglia richiama `applicaOggetto` e il pannello degli oggetti già collegato al motore: scelta del bersaglio, efficacia, status, consumo e conclusione del turno seguono le regole esistenti. Un oggetto inefficace non viene consumato. La Masterball resta utilizzabile per la cattura in uno scontro selvatico; dalla Borsa degli strumenti non si avvia una cattura. Durante la battaglia si usa la Borsa della pulsantiera di combattimento.

Il Negozio usa il catalogo e i prezzi reali di `SHOP_ITEMS`. Preparare il carrello non spende monete o azioni. **Acquista carrello** richiama `acquistaOggetti` e verifica città corrente, posizione del giocatore, disponibilità del turno, assenza di una battaglia o interazione pendente, quantità, capienza e saldo. Consultare il catalogo da un percorso o per il giocatore non attivo non rende disponibile un acquisto.

L’acquisto riuscito salva insieme inventario, addebito e conclusione dell’interazione; poi svuota il carrello. Un acquisto rifiutato conserva il carrello e mostra il motivo senza spendere risorse. L’acquisto non modifica gli HP della squadra. Saldo, inventario e scoperte di G2 non cambiano quando G1 acquista o usa una cura.

## Sfide e strumenti della campagna

**Partita → Sfide** conserva il pannello delle sfide a seed e del **Fanta-Team Builder**. Le regole restano sei specie diverse al livello 20 e budget di 100 crediti, con codice condivisibile e classifica locale della stessa configurazione.

Durante una sfida il menu mostra il seed e gli strumenti dedicati alla sessione. Le viste e le operazioni della campagna sono bloccate; Impostazioni e Sfide restano disponibili. La campagna è conservata separatamente e viene ripristinata al termine o all’uscita prevista. La consultazione e le immagini non consumano la sequenza dei dadi. Per checkpoint, uscita, importazione e risultati vale la [documentazione delle sfide](arkadex-arkastore-challenges.md#sfide-a-seed).

