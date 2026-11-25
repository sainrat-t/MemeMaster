# Contrat d'interface Front-End (`app/`) — Claude Code × Antigravity

> **Établi par :** Google Antigravity (Lead Tech)  
> **Pour :** Claude Code (UX-UI & développement front de l'app joueur)

Ce document fixe la frontière exacte des fichiers et les points d'intégration techniques déjà préparés dans `app/` pour que le développement front avance en parallèle sans conflits ni régressions.

---

## 1. Ce qui est déjà en place dans `app/`

1. **Polices auto-hébergées (`@fontsource`)** : installées dans `package.json` et chargées dans `src/main.tsx` (subsets `latin` uniquement : `Michroma`, `VT323`, `Permanent Marker`, `DM Sans` 400/500/700). Les appels Google Fonts ont été retirés de `index.html`.
   * *Contrainte technique :* ne pas renommer les `font-family` (`'Michroma'`, `'VT323'`, `'DM Sans'`, `'Permanent Marker'`) car le moteur 3D (`src/poc/scene/CassetteTextures.js`) dessine ses textures Canvas2D avec ces noms exacts.
2. **Séparation CSS sécurisée** :
   * `src/styles/tokens.css` : variables CSS partagées (`:root`), y compris les 7 paliers de rareté **alignés 1:1** avec la 3D (`--rarity-common` à `--rarity-iconic`, dont **Mythic `#ff2e5b`** cramoisi et **Iconic `#faf8f2`** nacré-or) + règle `prefers-reduced-motion` / `.reduced-motion`.
   * `src/styles/antigravity.css` : tous les styles des modules Antigravity (`StudioStage3D`, `OpenBoosterPage`, `CaddyShelf3D`, `CamcorderPlayer`, `WalkoutOverlay`). Tu peux refactorer ou vider progressivement `src/styles/app.css` vers des CSS Modules (`*.module.css`) sans risque de casser la 3D, l'ouverture, le walkout, le lecteur ou la curation.
3. **Socle PWA + hook `usePwaInstall()`** :
   * `public/manifest.webmanifest`, `public/sw.js` (prêt Web Push), icônes PNG `public/icons/` (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`), et balises iOS dans `index.html`.
   * `src/hooks/usePwaInstall.ts` : hook unique exposant `{ isStandalone, isIos, isIosSafari, canPromptInstall, triggerInstall, pushSupported, pushRequiresInstall, notificationPermission, requestNotificationPermission }`.
   * *Attention iOS :* sur Safari iOS, le stockage (`localStorage` / cookies) de l'onglet Safari est isolé de celui de la PWA installée. Anticiper ce comportement dans le flux étape 4 (ex. promouvoir le compte OAuth avant d'inviter à installer la PWA, ou ne pas bloquer l'accès si l'utilisateur repousse l'installation).
4. **Point d'extension sur l'ouverture 3D (`OpenBoosterOverlaySlot`)** :
   * `src/components/OpenBoosterOverlaySlot.tsx` est monté par `OpenBoosterPage` avec tout l'état temps réel (`screen`, `inspectStage`, `packCards`, `bestCard`, `revealed`, `revealedCount`, `allRevealed`, `activeCard`, `walkoutActive`, `watchedIds`, `recycledIds`, `fromTutorial`, `exit`).
   * Implémente les calques tuto (`pc-tuto-1..3`) et la feuille de rappel invité (`pc-rappel`, uniquement quand `walkoutActive === false`) dans ce fichier **sans modifier `OpenBoosterPage.tsx`**.
   * Ancres DOM stables pour le projecteur tuto : `[data-tuto-target="eject-pack"]`, `tape-slot-0..4`, `reveal-next`, `open-case-or-play`, `recycle-active`, `done`.

---

## 2. Propriété des fichiers dans `app/`

### Périmètre Claude Code (édition libre)
- `src/components/ui/**` *(nouveaux composants communs : touches alu/navy, afficheur LCD, panneau, haut d'écran, barre d'onglets, cassettes tranche/face, feuille, bulle tuto, invite PWA)*
- `src/components/AppShell.tsx`, `ModalDialog.tsx`, `GuestLockWall.tsx`, `CassetteThumb.tsx`, `OpenBoosterOverlaySlot.tsx`
- `src/styles/app.css` et tous les `*.module.css`
- Pages joueur : `WelcomePage`, `TutorialPage`, `AccountPage`, `HomePage`, `ShopPage`, `QuestsPage`, `NotificationsPage`, `EventPage`, `TapesCaddyPage`, `CompartmentPage`, `TapeDetailPage`, `TapePlayPage`, `SwapPage`, `SwapNewPage`, `SwapLinkPage`, `SwapReceivedPage`, `ClubHubPage`, `ClubVotePage`, `ClubSuggestPage`, `ClubHallOfFamePage`, `ProfilePage`, `ShowcaseEditPage`, `PlayerProfilePage`, `SettingsPage` (et nouvelles pages UI comme `SignInPage`).

### Périmètre Antigravity (ne pas modifier directement)
- `src/api/**` *(client HTTP, endpoints, types, `cardMapper.ts`, `mockFallback.ts`)*
- `src/poc/**` *(moteur Three.js, shaders, textures, son)*
- `src/components/StudioStage3D.tsx`, `CaddyShelf3D.tsx`, `CamcorderPlayer.tsx`, `WalkoutOverlay.tsx`
- `src/pages/OpenBoosterPage.tsx`, `CurationPage.tsx`, `LabPage.tsx`
- `src/styles/antigravity.css`, `curation.css`, `lab.css`
- `src/hooks/usePwaInstall.ts`, `public/manifest.webmanifest`, `public/sw.js`, `public/icons/**`
- `package.json`, `vite.config.ts`, `index.html`, `src/main.tsx` *(toute nouvelle dépendance ou config build passe par Lead Tech / validation utilisateur)*

### Zones partagées (règles simples)
- **`src/styles/tokens.css`** : tu peux ajouter de nouveaux tokens si besoin, mais **ne pas renommer ni supprimer** les `--*` existants.
- **`src/App.tsx`** : tu peux ajouter des routes UI joueur (ex. `/signin`), mais **ne pas toucher** aux blocs `/lab`, `/curation`, `/admin/curation` ni à la garde d'auth globale sans validation.
- **`src/context/AppContext.tsx`** : consomme `useApp()` en lecture ; si un nouvel état global ou appel API manque, remonte la demande plutôt que de réécrire la couche API.
- **Intégration 3D dans les pages hybrides** (`HomePage`, `TapesCaddyPage`, `TapeDetailPage`, `TapePlayPage`) : traite `StudioStage3D`, `CaddyShelf3D` et `CamcorderPlayer` comme des boîtes noires (conserve leurs props existantes et la classe `.mm-main` sur le conteneur scroll principal utilisée par `TapesCaddyPage`).

---

## 3. Vérification obligatoire avant de clore une étape

```bash
cd app && npm run build
```

Le build exécute `tsc --noEmit && vite build` : aucune erreur TypeScript ni régression sur `/lab` et `/admin/curation`.
