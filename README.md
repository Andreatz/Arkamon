# Arkamon

[Gioca nel browser](https://andreatz.github.io/Arkamon/) · [Regole di gioco](docs/current-game-spec.md) · [Votazioni via QR](docs/audienceVoting.md)

Arkamon è un gioco da tavolo digitale per computer e smartphone. Parti da Pordenone, scegli il tuo primo Arkamon e attraversa città e percorsi per ottenere le medaglie e affrontare la Lega. Il catalogo comprende 206 specie, 516 mosse e 140 allenatori.

## Scegli come giocare

- **Giocatore singolo** ti fa scegliere una delle due pedine. La CPU controlla l’altra, esplora la mappa e risolve i propri incontri in automatico. Dopo un’interazione o una battaglia, leggi il resoconto e premi **Continua**. Nelle sfide dirette vedi la battaglia e scegli le tue mosse.
- **Nuova Partita** avvia una campagna per due persone sullo stesso dispositivo. Chi conduce una diretta può aprire il voto del pubblico per gli NPC e affidare gli avversari speciali a un ospite.
- **Continua** riprende la campagna salvata. **Carica partita** permette di scegliere uno slot. I salvataggi precedenti conservano la modalità a due giocatori.

Per giocare su [Android e iPhone](docs/mobile.md) tieni il telefono in orizzontale. Serve una connessione a Internet per caricare mappe, immagini e animazioni.

Le istruzioni per la versione desktop sono disponibili per [Windows](docs/installer-windows.md) e [macOS](docs/installer-mac.md).

## Sviluppo locale

Usa Node.js 24 e npm dalla radice del progetto.

```sh
npm ci
npm run dev
```

Per verificare le modifiche esegui `npm test` e `npm run build`. Il servizio QR autonomo ha un [test separato](docs/audienceVoting.md). La [pubblicazione su GitHub Pages](docs/github-pages-deployment.md) usa il workflow CI.

## Guide

- [Stati alterati](docs/status.md) e [Mossa Suprema](docs/mossa-suprema.md)
- [Mappe locali](docs/local-maps.md) e [interazioni](docs/interazioni-documento.md)
- [Bilanciamento](docs/bilanciamento.md)
