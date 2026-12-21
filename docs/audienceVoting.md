# Votazioni e ospiti via QR

Durante le partite a due, apri **Admin → Pubblico**. Inserisci l’origine del servizio nel campo **Sito per il collegamento**, indica la password della regia e scegli **Avvia collegamento**. Puoi usare Arkanight oppure un servizio autonomo.

Il QR pubblico permette di scegliere le mosse degli NPC. L’invito privato assegna il controllo degli avversari speciali a un solo ospite. Mostra in diretta solo il QR pubblico. Per cambiare ospite revoca il vecchio invito e generane uno nuovo.

## Servizio autonomo per le dirette

Il servizio incluso nel repository usa Node.js 24. Può girare sul computer della regia o su un server. I telefoni mantengono una connessione aperta, ricevono le mosse a inizio turno e inviano il voto. Il conto alla rovescia è locale. Un breve segnale ogni 25 secondi mantiene aperta la connessione. Soltanto la regia chiede il conteggio ogni secondo durante il voto. I dati passano dal server e dall’eventuale proxy scelto per l’evento.

1. Configura un proxy HTTPS o un tunnel che inoltri l’intera origine pubblica a `http://127.0.0.1:3070`. Usa un indirizzo dedicato. Disabilita il buffering e la cache per le risposte in streaming, consenti connessioni di lunga durata e limita le richieste in ingresso sul proxy. Per tenere il traffico fuori da Vercel e Supabase, usa un proxy indipendente da entrambi.
2. Avvia il servizio dalla radice del repository. In PowerShell, sostituisci il dominio di esempio e imposta come origine del gioco quella effettiva del browser, senza percorso e senza barra finale.

```powershell
$env:QR_ORIGIN = 'https://voto.example'
$env:QR_GAME_ORIGIN = 'https://andreatz.github.io'
$env:QR_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'Password della regia' -AsSecureString)).Password
node scripts/qr/server.mjs
```

3. Usa una password casuale di almeno 16 caratteri. Inserisci nel gioco il valore di `QR_ORIGIN` e la stessa password. Tieni il processo aperto per tutta la diretta. Su GitHub Pages il solo push del gioco non avvia il server.
4. Abilita il voto NPC e imposta una durata da 5 a 120 secondi. Prova il QR da un telefono sulla rete mobile prima della diretta. Per gli avversari speciali abilita il comando privato.
5. A fine diretta scegli **Chiudi collegamento**, arresta il processo e rimuovi la password dalla sessione PowerShell con `Remove-Item Env:QR_PASSWORD`.

## Regole e limiti

- Una sessione in memoria per processo, durata massima di 12 ore. Riavviare il servizio invalida i QR. Non usare più repliche indipendenti.
- Il voto più recente dello stesso browser sostituisce il precedente. Il dispositivo viene riconosciuto tramite dati locali. Con un browser diverso si ottiene un’identità distinta.
- Le mosse esaurite non sono selezionabili. Vince la maggioranza, con sorteggio in caso di parità e scelta automatica in assenza di voti. Per l’ospite vale la sua scelta esplicita. In caso di timeout la regia riprende il controllo.
- Per un test locale usa `node --test scripts/qr/verify.mjs`. Per una prova manuale sullo stesso PC puoi impostare `QR_ORIGIN` a `http://127.0.0.1:3070` e avviare il gioco su un’origine HTTP locale. L’indirizzo di loopback sul telefono indica il telefono stesso.
