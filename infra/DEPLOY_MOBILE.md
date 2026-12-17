# Guide Opérateur Mobile Natif — iOS (Xcode / TestFlight) & Android (Android Studio / Play Store)

Ce guide documente la compilation, le test sur appareil réel et la publication bêta des applications natives **filmarena** (`fr.studiolamarck.filmarena`) générées via **Capacitor 7** dans [`app/ios`](../app/ios) et [`app/android`](../app/android).

---

## 1. Commandes quotidiennes de synchronisation

Chaque fois que le front React/Three.js (`app/src/`) change :

```bash
# Compile TypeScript + Vite (app/dist) et synchronise les assets & plugins vers ios/ et android/
npm --prefix app run cap:sync
```

Par défaut sur mobile natif, l'application appelle `https://filmarena.studiolamarck.fr` (API, affiches 3D `/tmdb-img/*` et relais bandes-annonces `/embed/trailer/*`).
Pour pointer temporairement vers un serveur local sur ton réseau Wi-Fi pendant le debug sur téléphone :

```bash
cp app/.env.mobile.example app/.env.local
# Éditer VITE_API_BASE_URL=http://192.168.1.XX:8001 puis relancer :
npm --prefix app run cap:sync
```

---

## 2. Compiler et lancer sur iOS (Xcode & TestFlight)

Le projet iOS utilise **Swift Package Manager (SPM)** natif (`app/ios/App/CapApp-SPM`) — **aucune installation Ruby / CocoaPods n'est requise**.

1. Ouvrir le projet dans Xcode :
   ```bash
   open app/ios/App/App.xcodeproj
   ```
2. Dans l'onglet **Signing & Capabilities** de la cible `App` :
   - Sélectionner ton **Team** Apple Developer (`Bundle Identifier` déjà fixé à `fr.studiolamarck.filmarena`).
   - Pour activer les **Push Notifications** et les **Universal Links** sur appareil réel / TestFlight : cliquer sur **+ Capability** et activer **Push Notifications** ainsi que **Associated Domains** (`applinks:filmarena.studiolamarck.fr` — le fichier [`App.entitlements`](../app/ios/App/App/App.entitlements) est déjà prêt).
3. Choisir ton iPhone branché en USB (ou un simulateur iPhone) et cliquer sur **Run (⌘R)**.
4. Pour distribuer sur **TestFlight** : menu **Product → Archive**, puis **Distribute App → App Store Connect**.

---

## 3. Compiler et lancer sur Android (Android Studio & Google Play)

1. Ouvrir le dossier [`app/android`](../app/android) dans **Android Studio** (qui embarque automatiquement son propre JDK 21 JBR et synchronise Gradle).
2. Brancher un téléphone Android (débogage USB actif) ou lancer un émulateur Pixel, puis cliquer sur **Run ▶**.
3. Pour générer le bundle signé Google Play (`.aab`) : menu **Build → Generate Signed App Bundle or APK → Android App Bundle**, puis téléverser le `.aab` dans **Google Play Console → Internal Testing**.

---

## 4. Activer les Notifications Push (Firebase Cloud Messaging + APNs) & Deep Links en Production

### 4.1 Firebase Cloud Messaging (Android + pont APNs iOS)
1. Créer un projet gratuit sur la console Firebase et enregistrer :
   - L'application Android `fr.studiolamarck.filmarena` → placer `google-services.json` dans `app/android/app/google-services.json`.
   - L'application iOS `fr.studiolamarck.filmarena` → téléverser ta clé `.p8` APNs Apple Developer dans **Firebase → Project Settings → Cloud Messaging** (et placer `GoogleService-Info.plist` si tu ajoutes le SDK Firebase iOS, ou utiliser le jeton FCM).
2. Générer une clé JSON de compte de service Firebase (**Project Settings → Service Accounts → Generate new private key**) et définir sur le serveur backend (Render / VPS `.env`) :
   ```env
   FCM_PROJECT_ID=ton-projet-firebase
   FCM_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}
   ```
   Le worker `mememasters_pipeline` dispatche automatiquement les notifications en file (`POST /api/admin/push/dispatch`) en respectant la fenêtre d'heures calmes `22h00–09h00`.

### 4.2 Universal Links (iOS) & App Links (Android)
Les routes `GET /.well-known/apple-app-site-association` et `GET /.well-known/assetlinks.json` sont déjà servies par le backend sur `https://filmarena.studiolamarck.fr`. Il suffit d'ajouter dans les variables d'environnement du backend :

```env
MOBILE_IOS_BUNDLE_ID=fr.studiolamarck.filmarena
MOBILE_APPLE_TEAM_ID=TON_TEAM_ID_APPLE_10_CAR
MOBILE_ANDROID_PACKAGE_NAME=fr.studiolamarck.filmarena
MOBILE_ANDROID_SHA256_FINGERPRINTS=AA:BB:CC:...:FF
```
