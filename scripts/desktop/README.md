# Arkamon Desktop HD

La versione HD legge dal disco le animazioni dei 206 Arkamon e gli effetti delle mosse. Il collegamento ad Arkanight resta necessario per voti e ospiti remoti. La versione per GitHub Pages e gli installer standard restano separati.

## Installazione

Nella sezione Artifacts di una compilazione riuscita di **Desktop HD** scegli il pacchetto del tuo sistema operativo. Estrai l'archivio prima dell'uso. Conserva un backup della partita prima di passare dal browser all'app. I salvataggi del browser non vengono trasferiti automaticamente.

- **Windows x64** richiede WebView2. Lascia il file `.exe` e tutti i file `.bin` nella stessa cartella, quindi esegui `Arkamon-HD-Windows.exe`. I file numerati fanno parte dell'installer.
- **Mac Intel o Apple Silicon** usa `Arkamon-HD-Mac.dmg`. Trascina Arkamon HD in Applicazioni. La firma è ad hoc e manca la notarizzazione Apple. macOS può impedire l'apertura.

In Impostazioni, il testo “Desktop HD · Animazioni locali” distingue questa edizione. Il limite per le pagine decodificate è 256 MiB in Standard. Automatica usa 128 MiB quando il dispositivo segnala al massimo 4 GiB di RAM. Memoria ridotta usa 64 MiB. Questi limiti riguardano le pagine delle animazioni. La risoluzione dei fotogrammi rimane la stessa.

## Creazione dei pacchetti

Il workflow Desktop HD suddivide la conversione in 16 gruppi, poi assembla gli installer su Windows e Mac. Parte con un aggiornamento del ramo `build/desktop-hd` oppure manualmente dalla scheda Actions quando il workflow è sul ramo principale. Gli artefatti degli installer restano disponibili per sette giorni. I gruppi hd-pages sono file intermedi.

Per ripetere il confezionamento senza riconvertire i video, indica in `media_run` l’ID della compilazione che ha prodotto tutti i 16 gruppi oppure usa il ramo `build/desktop-hd-retry/<ID>`. I gruppi scadono dopo un giorno. Riutilizzali solo se sorgenti e conversione sono invariati.

Per compilare in locale occorrono il repository con i media, Node.js 22, FFmpeg nel PATH, Rust e i prerequisiti Tauri 2 del sistema di destinazione. Prevedere spazio per il repository, le pagine generate, la compilazione nativa e il pacchetto finale. Le pagine sono riutilizzabili tra i due sistemi. Il percorso dell'eseguibile FFmpeg si può impostare con FFMPEG e il numero di conversioni parallele con HD_JOBS (predefinito 2).

```sh
npm ci
node --test scripts/desktop/check-hd.mjs
npm run build:desktop-hd
npx playwright install chromium
npm run test:desktop-hd
```

Per una prova breve, `npm run hd:sample` sostituisce il comando di build completo e converte solo Leafrex, Piox, Teslat e Frostpaw. Il test esegue battaglie a 2× con le richieste esterne bloccate e WebCodecs disattivato. La build parziale non può essere installata. Se si cambia catalogo, spostare la precedente cartella generata `dist-desktop-hd-resources` prima di rigenerare il pacchetto. Il controllo dei file obsoleti impedisce di includere vecchie risorse.

Dopo la verifica completa, scegliere il comando per il sistema di compilazione.

- Su Windows con Inno Setup 6 e Visual Studio Build Tools eseguire `./scripts/desktop/windows-hd.ps1` da PowerShell.
- Su macOS con Xcode eseguire `rustup target add aarch64-apple-darwin x86_64-apple-darwin` e poi `bash scripts/desktop/macos-hd.sh`.

Gli installer compaiono in `output/installers-hd`. La cache di conversione è in `output/desktop-hd`. Il convertitore verifica le impronte delle sorgenti e delle pagine. Se si modifica l'algoritmo di composizione, incrementare la versione in `hd.mjs` per invalidare la cache.

## Prova per la diretta

Nelle battaglie HD il fondale conserva l’immagine originale e i movimenti di camera. Il gioco evita la deformazione continua dello sfondo in WebGL per lasciare più tempo alle animazioni degli Arkamon.

Verificare il passaggio da attesa ad attacco, la reazione all'impatto, il KO e il cambio avversario. Provare sia 1× sia 2× alla risoluzione della diretta, anche con OBS in registrazione e le quattro videocamere attive. I test automatizzati controllano caricamento, risoluzione e avanzamento del turno. Il numero di pose osservate nel test dipende dalla macchina e non garantisce il frame rate in diretta.
