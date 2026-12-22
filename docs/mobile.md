# Arkamon su smartphone

Gioca con il telefono in orizzontale. Se vedi **Ruota il telefono**, disattiva il blocco della rotazione e gira il dispositivo. Il gioco richiede una connessione a Internet per mappe, immagini, musica e animazioni. I salvataggi restano sul dispositivo nell’app o nel browser che usi per giocare.

Allarga due dita per ingrandire e riavvicinale per tornare alla vista completa. Quando hai ingrandito la schermata puoi trascinarla con un dito. Alla scala iniziale il trascinamento sulla plancia torna a spostare la mappa.

## iPhone

Apri [Arkamon](https://andreatz.github.io/Arkamon/) in Safari, tocca **Condividi** e scegli **Aggiungi alla schermata Home**. Se disponibile, attiva **Apri come app web**. Tocca **Aggiungi** e avvia Arkamon dall’icona sulla Home.

## Android

Apri il file firmato `Arkamon.apk` su Android 8 o successivo con Android System WebView aggiornato e scegli **Installa**. Puoi anche [giocare dal browser](https://andreatz.github.io/Arkamon/).

## Compilazione dell’APK

Dalla radice del progetto esegui `npm ci` e poi `npm run build` con `GITHUB_PAGES=true`. La build deve usare la base `/Arkamon/`.

Servono Python 3, JDK 17 e Android SDK 35. Imposta queste variabili di ambiente nella sessione di compilazione.

- `JAVA_HOME` indica la cartella del JDK.
- `ANDROID_BUILD_TOOLS` indica la cartella dei Build Tools 35 contenente aapt2 e zipalign.
- `ANDROID_PLATFORM_JAR` indica il file android.jar della piattaforma 35.
- `ARKAMON_KEYSTORE` indica un keystore PKCS12 con una sola chiave di firma.
- `ARKAMON_KEY_PASSWORD` contiene la password del keystore e della chiave.

Esegui `python mobile/android/build.py` per ottenere `output/Arkamon.apk`. Lo script controlla la firma e confronta i file inclusi con la build web. Conserva una copia privata della chiave per gli aggiornamenti e incrementa `versionCode` nel manifest a ogni versione.
