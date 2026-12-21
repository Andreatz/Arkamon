# Pubblicazione GitHub Pages

Il workflow [CI](../.github/workflows/ci.yml) esegue i test, compila il gioco e verifica il pacchetto web. Le pull request eseguono i controlli. Un push su `main` o un avvio manuale permette al job di pubblicazione di distribuire il pacchetto dopo i controlli previsti.

In **Settings → Pages** la sorgente deve essere **GitHub Actions**. La build usa `GITHUB_PAGES=true`, base `/Arkamon/` e cartella `dist/`. Il sito è [Arkamon](https://andreatz.github.io/Arkamon/).

Il [servizio QR](audienceVoting.md) viene eseguito separatamente. Le istruzioni desktop sono disponibili per [Windows](installer-windows.md) e [macOS](installer-mac.md).
