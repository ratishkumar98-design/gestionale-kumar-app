# Gestionale Kumar – app Android

App Android del gestionale (Capacitor + Firebase). L'APK si costruisce da solo su GitHub (Actions).

## 1. Firebase (una volta sola, lo fa il titolare)
1. https://console.firebase.google.com → Aggiungi progetto.
2. **Authentication** → Metodo di accesso → abilita *Email/Password*. Crea un utente per ogni persona (email + password).
3. **Firestore Database** → Crea database (modalità produzione, regione europea). Scheda *Regole* → incolla `firestore.rules` → Pubblica.
4. **Storage** → Inizia. Scheda *Regole* → incolla `storage.rules` → Pubblica.
5. Impostazioni progetto → *Le tue app* → aggiungi **App web** → copia la configurazione dentro `www/firebase-config.js`.
6. In Firestore crea la collezione **utenti**: un documento per ogni persona, con ID = UID dell'utente (Authentication → colonna "UID") e campi:
   - `name` (testo), `role` (`admin` per titolari, `driver` per gli altri), `appId` (id nel gestionale: `a1` Ratish, `a2`…; per i fornitori `ext-a2`, `ext-a7`, `ext-a8`).
7. Documenti/foto: per aprirli nell'app imposta il CORS: `gsutil cors set cors.json gs://NOME-BUCKET`.

## 2. Costruire l'APK
Ogni modifica su `main` (o Actions → *Costruisci APK* → Run workflow) produce l'APK: Actions → ultimo run → *Artifacts* → `gestionale-kumar-apk`. Installalo sul telefono (abilita "origini sconosciute").

## 3. Dati
I dati vecchi sono negli export `Gestionale Kumar archivio.json` e `.xlsx`. Importazione in Firestore: da fare (serve la chiave del tuo progetto, mai nel repository).
