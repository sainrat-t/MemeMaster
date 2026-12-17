# PLAN_FRONT — Refonte du front v0 (prête pour la DA « village » B3)

> **Statut :** **Validé par Thibaut le 06/12/2026** (avec ses 4 arbitrages consignés en §6) — prêt pour exécution au Sprint 3.
> **Date :** 6 décembre 2026
> **Sources intégrées :**
> - [`PROMPT_ANTIGRAVITY_PIVOT.md`](./PROMPT_ANTIGRAVITY_PIVOT.md) (Lot F)
> - [`PROMPT_ANTIGRAVITY_V0_PRETE_POUR_B3.md`](../cinema-da/PROMPT_ANTIGRAVITY_V0_PRETE_POUR_B3.md) (les 10 règles v0 prête pour la DA village B3, 06/12/2026)
> - [`design/app-boxoffice/v3.html`](../app-boxoffice/v3.html) & [`README.md`](../app-boxoffice/README.md) (wireframes v3 « petit cinéma » validés le 06/12/2026)
> - [`PROMPT_ANTIGRAVITY_LEXIQUE.md`](../lexique/PROMPT_ANTIGRAVITY_LEXIQUE.md) & [`MANIFESTE_GAME_DESIGN.md`](../../docs/MANIFESTE_GAME_DESIGN.md) (§0.3, §1.1, §8, §22)

---

## 1. Choix de structure : même projet Vite (`app/`), pas de dossier neuf

**Décision technique proposée : rester dans le projet Vite existant `app/`.**

Pourquoi :
1. **Zéro duplication du moteur 3D et des polices** : Three.js, les shaders, `CassetteTextures.js`, `VcrTvRig3D.js`, `sound.js`, `@fontsource/*` et les assets statiques restent à leur emplacement unique sans doubles dépendances ni double `node_modules`.
2. **Infrastructure inchangée** : `infra/Caddyfile`, `app/vite.config.ts`, Docker et les scripts `npm run build` continuent de pointer sur `app/dist`.
3. **Isolation propre** : le nouveau shell v0, le kit UI (`src/ui/`), les hooks métier (`src/hooks/` ou `src/stores/`) et les nouveaux écrans vivent dans des dossiers propres, et les anciens écrans/shell sont déplacés en bloc dans `archive/shorts/app/src/` au moment de la bascule.

---

## 2. Stratégie de transition sans casser l'app jouable

1. **Pendant les Sprints 1–2 (Playtest #1)** :
   - L'app actuelle reste pleinement opérationnelle ; les écrans fonctionnels de playtest (composition *Mon prochain Top 5*, *Mon Top 5 en salle*, *Tape Report* détaillé) tournent sous `/lab` (ou derrière un flag) en consommant déjà les nouveaux hooks (`useTop5`, `useSemaine`) et le nouveau `tokens.css`.
2. **Pendant le Sprint 3 (Construction du shell v0)** :
   - Mise en place des **jetons de thème par rôle** dans `app/src/styles/tokens.css` (`data-theme="vhs"` par défaut + `data-theme="essai"` palette B3) sans casser les anciennes variables tant que l'ancien shell existe.
   - Création du **kit UI unique** (`app/src/ui/`), du gabarit `LieuScreen` (`scène + panneau`), du module `semaine` + `momentDuJour()`, du dictionnaire français (`src/i18n/fr.ts` + `src/i18n/repliques.ts`) et des **10 écrans v0** montés sur un préfixe temporaire (`/v0/*`) ou derrière un sélecteur de route en dev.
   - Vérification complète des **5 critères d'acceptation** (grep hex = 0 hors `tokens.css`, bascule `data-theme="essai"`, salles 1–5, commentaires de lieux, `npm run build` + test manuel 3D/Reveal/Vidéothèque/son/magnétoscope).
3. **Bascule en une fois** :
   - `App.tsx` bascule le routeur racine sur le nouveau `AppShell` (`ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI`), et les anciens fichiers (`AppShell` VHS legacy, pages Shorts remplacées) sont archivés dans `archive/shorts/app/src/` (aucune suppression physique).

---

## 3. Mise en œuvre des 10 règles v0 prête pour la DA « village » (B3)

| Règle | Implémentation concrète dans `app/src/` |
|---|---|
| **1. Zéro couleur en dur · Jetons par rôle** | `app/src/styles/tokens.css` définit les jetons sémantiques sous `:root, [data-theme="vhs"]` : `--surface`, `--surface-2`, `--ink`, `--ink-dim`, `--line`, `--accent`, `--on-accent`, `--danger`, `--radius-s/m/l`, `--shadow-1/2`, `--font-title`, `--font-body`, plus `--genre-<code>` et `--rarity-<niveau>`. Ajout de `[data-theme="essai"]` avec exactement la palette B3 (`#7BC952`, `#3B854F`, `#FAF8F2`, `#D86F54`, `#E8A825`, `#2B3D59`, `Fredoka`, `Nunito`). Aucun `#hex` dans les fichiers neufs/réécrits (contrôlé par `grep` en CI/check). |
| **2. Kit de composants unique (`src/ui/`)** | 12 composants de base sans doublon dans les pages : `Bouton`, `Carte`, `Feuille`, `Etiquette`, `CompteurBobines`, `Replique` (`qui`, `texte` ; `qui` masqué en v0), `Toast`, `PlaceTop5` (`salle: 1\|2\|3\|4\|5`, `film \| null`, `etat`), `Avatar` (`playerId`, initiale en rond en v0), `NavLieux` (5 onglets), **`Segment`** (barre de sous-onglets / filtres neutres) et **`CompteurScore`** (Multi / Jetons × Multi) ✅ 06/12. |
| **3. Chaque écran = scène + panneau** | Gabarit `src/ui/LieuScreen.tsx` à 2 slots : `<Scene />` en haut (reçoit ses données **uniquement par props** : `top5EnSalle`, `momentDuJour`, `visiteurs`, jamais de fetch interne) et `<Panneau />` dessous ou par-dessus. En v0, `<Scene />` rend soit la 3D existante, soit un en-tête léger, soit vide. |
| **4. Lieu futur annoté sur chaque écran** | Chaque fichier de page v0 porte en tête : `// Lieu village (B3) : <lieu>`. Mapping exact des **10 écrans v0** (hors `APRÈS LA V0`) : Accueil (*La place*), Mon prochain Top 5 (*Le mur « Prochainement »*), Choisir un film (*La vitrine Vidéothèque*), Mon Top 5 en salle (*Les 5 portes*), Ouverture + Reveal (*Le guichet*), Tape Report + Récap (*La grande salle*), Vidéothèque (*La vitrine*), Fiche cassette (*Le magnétoscope*), Ciné-Club (*Le tableau en liège du hall* — 1re vue de l'onglet `CINÉMA` en v0), Moi (*La loge du villageois*). |
| **5. Mon Top 5 = 5 salles fixes (1..5)** | Contrat TS & API strict : `Top5Slot = { salle: 1 \| 2 \| 3 \| 4 \| 5; cardId: string \| null; card?: FilmCard; decor?: null }` (jamais un tableau compressé sans numéro). Retirer la salle 2 laisse la salle 2 vide et ne décale pas les salles 3–5. |
| **6. Logique hors des écrans** | Hooks dédiés dans `app/src/hooks/` (ou `src/stores/`) : `useTop5`, `useVideotheque`, `useBobines`, `useCineClub`, `useSemaine`, `usePacks`. Les pages ne font aucun `fetch` direct et ne contiennent aucune règle métier. |
| **7. Le temps au même endroit** | Module unique `app/src/domain/semaine.ts` + hook `useSemaine()` : lit les horaires configurés côté serveur (verrouillage mardi 17h00, Tape Report mercredi 15h00, `Europe/Paris`), expose les compte à rebours et `momentDuJour()` (`jour` < 17h, `soir` 17h–22h, `nuit` ≥ 22h — seuils lus en config). |
| **8. Textes FR + répliques `qui`** | `app/src/i18n/fr.ts` (constante unique `APP_NAME = 'filmarena'`, onglets, libellés du lexique M§1.1) et `app/src/i18n/repliques.ts` (messages jeu → joueur structurés `{ id, qui: 'staff', texte }`, `qui` masqué en v0). Application complète de `PROMPT_ANTIGRAVITY_LEXIQUE.md` (y compris `fillText` 3D). |
| **9. Réserver sans construire** | Types front/API prévoient sans UI ni endpoint : `profile.avatar?: AvatarConfig \| null`, `room.decor?: RoomDecor \| null`, et `motif` sur les mouvements de Bobines (`pack`, `recyclage`, `echange`, extensible à `cosmetique`). *(Impact schéma DB remonté à Thibaut en §6.)* |
| **10. Fabrique matériaux 3D prête toon** | Nouveau module `app/src/poc/scene/materialFactory.js` centralisant la création des `MeshStandardMaterial` / `MeshPhysicalMaterial` de la scène 3D (avec un drapeau `mode: 'pbr' \| 'toon'` préparé pour `MeshToonMaterial` + gradient map 4 paliers `[150, 198, 232, 255]`, désactivé par défaut en v0). Option post-v0 : toggle toon dans `/lab`. |

---

## 4. Classement exhaustif de tous les fichiers de `app/src/`

### 4.1 Moteur 3D, son & données cinéma (`app/src/poc/`)

| Fichier | Action | Détail |
|---|---|---|
| `poc/scene/StudioScene.js`, `StudioScene.d.ts` | **Garder & Brancher** | Branché tel quel dans `StudioStage3D` ; appel à `materialFactory.js` lors de la passe règle 10 ; renommage texte `MEMEMASTERS` → `filmarena`. |
| `poc/scene/Cassette3D.js` | **Garder & Brancher** | Piste D conservée ; passe par `materialFactory.js` (règle 10). |
| `poc/scene/CassetteTextures.js` | **Garder & Brancher** | Piste D + 21 stickers + étiquette orange permanente conservés ; remplacement des libellés `MEMEMASTERS` → `filmarena` (`PROMPT_ANTIGRAVITY_LEXIQUE.md`). |
| `poc/scene/BoosterCase3D.js` | **Garder & Brancher** | Conservé tel quel ; passe par `materialFactory.js`. |
| `poc/scene/GameStickerArt.js` | **Garder** | Les 21 stickers bonus & `DERNIÈRE SÉANCE` inchangés. |
| `poc/scene/VcrTvRig3D.js` | **Garder & Brancher** | Magnétoscope + télé 4:3 Piste D conservé ; vérif nom `filmarena` sur l'afficheur si présent. |
| `poc/scene/HoverCassette3D.js`, `HoverCassette3D.d.ts` | **Garder & Brancher** | Prévisualisation au survol Vidéothèque conservée. |
| `poc/sound.js` | **Garder** | Moteur audio WebAudio/Tone inchangé. |
| `poc/cinemaMeta.js`, `cinemaMeta.d.ts` | **Garder & Nettoyer** | Genres, rayons, pays, visa, `hasPreReleaseTag` conservés ; **retirer le calcul du fil rouge** (EPIC-00 `E0-S4`). |
| `poc/boosterSkin.js`, `boosterSkin.d.ts` | **Garder** | Habillage pack global + God Pack conservé. |
| `poc/catalog.js` | **Adapter** | Déjà sur 20 films + 21 stickers ; aligner sur les types définitifs Lot 1–3 et règles dynamiques `entrees`/`seances`. |
| `poc/testFilms.json`, `testFilms.d.ts` | **Garder** | Dataset démo de 20 vrais films pour le mode sans backend. |

### 4.2 Couche API, contexte, hooks & utilitaires

| Fichier | Action | Détail |
|---|---|---|
| `api/client.ts` | **Garder** | Client HTTP + refresh JWT inchangé. |
| `api/types.ts` | **Refaire** | Aligner sur le modèle films (traits figés, statuts, `weekly_metric`), boîtiers par paliers, stickers paramétriques, Top 5 en **5 salles numérotées `1..5`**, Tape Report, Ciné-Clubs, réservations règle 9 (`avatar`, `decor`, `motif`). |
| `api/api.ts` | **Refaire** | Nouveaux endpoints films, packs, Top 5 (`draft`/`locked`), Tape Report, Box-Office Hebdo, Hall of Fame, Ciné-Clubs, échanges sur exemplaire. |
| `api/cardMapper.ts` | **Adapter** | Mapper les nouveaux champs exemplaires (`case_tier`, `sticker_params`, `pulled_before_release`, `locked_in_top5`) + règles textuelles. |
| `api/mockFallback.ts` | **Refaire** | Remplacer tout fallback Shorts par des données démo cinéma complètes (20 films, Top 5 en salles 1..5, Tape Report simulé, Ciné-Club démo) pour tourner sans backend. |
| `context/AppContext.tsx` | **Refaire / Découper** | Remplacer le contexte monolithique par des hooks/stores métier dédiés (`useTop5`, `useVideotheque`, `useBobines`, `useCineClub`, `useSemaine`, `usePacks`, `useAuth`). |
| `hooks/useAccessibleValidation.ts`, `hooks/usePwaInstall.ts` | **Garder** | Utilitaires transverses génériques. |
| `utils/analytics.ts` | **Adapter** | Adapter les noms d'événements au cycle filmarena. |
| `utils/boxSetGuard.ts` | **Laisser dormant** | Conservé tant que Box Sets sont en sommeil (`SPEC §6`). |
| `utils/postTutoHints.ts` | **Refaire (Sprint 5)** | À aligner sur le futur brief Onboarding (EPIC-09). |

### 4.3 Composants (`app/src/components/`)

| Fichier | Action | Détail |
|---|---|---|
| `StudioStage3D.tsx` | **Garder & Brancher** | Scène 3D réutilisée directement dans `<Scene />`. |
| `OpenBoosterOverlaySlot.tsx`, `.module.css` | **Garder & Brancher** | Porté dans le Reveal (`Le guichet`) ; couleurs migrées vers `tokens.css`. |
| `WalkoutOverlay.tsx` | **Brancher & Adapter** | Ajouter déclenchement sur valeur de jeu (EPIC-03) ; remplacer le 1 hex en dur par `tokens.css` ; textes FR. |
| `CaddyShelf3D.tsx` | **Brancher & Nettoyer** | Retirer le fil rouge (`E0-S4`) ; garder la mécanique étagère/rayons/survol/×N ; textes FR. |
| `CamcorderPlayer.tsx` | **Garder & Brancher** | Règles embed `SPEC §5.8` + magnétoscope/télé 4:3 conservés ; chromes/boutons sur `tokens.css`. |
| `CassetteThumb.tsx` | **Brancher & Adapter** | Vignette miniature de cassette réutilisée dans *Choisir un film*, *Mon Top 5*, *Tape Report*, *Échanges*. |
| `AppShell.tsx` | **Refaire → Archiver ancien** | Remplacé par le nouveau shell 5 onglets (`NavLieux` : `ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI`, `CompteurBobines`, `data-theme`). L'ancien est archivé dans `archive/shorts/app/src/components/`. |
| `ModalDialog.tsx`, `GuestLockWall.*` | **Refaire dans `src/ui/`** | Absorbés/unifiés dans `Feuille` / `Carte` / `Bouton` du kit unique, sans hex en dur ; anciens archivés. |
| `BoxSetCompleteSheet.*` | **Laisser dormant** | Lié aux Box Sets masqués (`SPEC §6`). |
| `components/ui/*` (`Cassette`, `Coach`, `Key`, `Layout`, `Lcd`, `Sheet`, `ui.module.css`, `rarity.ts`, `share.ts`) | **Refaire dans `src/ui/` → Archiver anciens** | Remplacés par le kit unique de la règle 2 (`Bouton`, `Carte`, `Feuille`, `Etiquette`, `CompteurBobines`, `Replique`, `Toast`, `PlaceTop5`, `Avatar`, `NavLieux`, `LieuScreen`) entièrement piloté par `tokens.css`. `rarity.ts` et `share.ts` conservés/adaptés. |
| `components/ui/onboarding/*` | **Refaire (Sprint 5)** | Conservés temporairement ou remplacés au Sprint 5 après le brief Onboarding (EPIC-09). |

### 4.4 Pages (`app/src/pages/`) et point d'entrée

| Fichier | Lieu village (règle 4) | Action | Détail |
|---|---|---|---|
| `main.tsx`, `App.tsx` | — | **Refaire** | Pose `data-theme="vhs"` sur `<html>` (+ switch `essai` en dev/`/lab`), monte le nouveau shell et les routes `SPEC §4.7`. |
| `HomePage.*`, `homeKit.*` | *La place* | **Refaire** | Wireframe v3 *Accueil · la place* (Top 5 en salle + prochain Top 5 + pack + quêtes en 1 ligne), zéro hex en dur. Anciens archivés. |
| *(Nouveau)* `Top5ProchainementPage.tsx` | *Le mur « Prochainement »* | **Créer** | Composition en **5 salles numérotées `1..5`** (`PlaceTop5`), multi & combos remplis uniquement, notice des combos. |
| *(Nouveau)* `Top5EnSallePage.tsx` | *Les 5 portes* | **Créer** | 5 salles verrouillées avec cadenas jusqu'au Tape Report, aucun chiffre de la semaine, lien adversaire après 17h01. |
| *(Nouveau)* `ChoisirFilmPage.tsx` | *La vitrine Vidéothèque* | **Créer** | Sélection d'une cassette pour une salle donnée, filtres/tris strictement neutres (genre, pays, titre, rareté). |
| `OpenBoosterPage.tsx` | *Le guichet* | **Brancher & Adapter** | Garde la 3D et le déroulé 3 étapes ; ajoute bloc **Impact** (case + stickers), retire « Ta copie », passe textes au dictionnaire FR et chromes UI sur `tokens.css`. *(Voir Question 2 en §6.)* |
| `TapeReportPage.*` | *La grande salle* | **Refaire** | Séquence Balatro cinéma (Jetons → Multi → Score → Duel → Classement → Ta collection) + écran récap & détail ligne par ligne. |
| `TapesCaddyPage.*`, `CompartmentPage.*` | *La vitrine* | **Brancher & Refaire le shell de page** | Garde `CaddyShelf3D`, rayons par statut/genre, filtres neutres, entrée *Échanges* ; habillage sur `LieuScreen` + `tokens.css`. |
| `TapeDetailPage.*`, `TapePlayPage.tsx` | *Le magnétoscope* | **Brancher & Adapter** | Garde 3D, FLIP (jaquette) et `VcrTvRig3D` + `CamcorderPlayer` ; réorganise les blocs en **Impact · Film · Résultats** avec `Carte` / `Etiquette` (`tokens.css`). |
| `LibraryTapePage.*` | *La vitrine* | **Adapter** | Fiche film non possédé (traits figés, stats, bouton craft si `EN SALLE`), migrée sur `tokens.css`. |
| `ClubHubPage.tsx`, `ClubHallOfFamePage.*`, `clubShared.ts` | *Le tableau en liège du hall* | **Refaire** | 1re page de l'onglet `CINÉMA` en v0 : Ciné-Club (duel/classement) + Box-Office Hebdo (percentiles) + Hall of Fame hebdo. |
| `ProfilePage.*`, `AccountPage.*`, `SettingsPage.*`, `NotificationsPage.*`, `ShowcaseEditPage.*`, `PlayerProfilePage.*` | *La loge du villageois* (v0 : profil classique) | **Refaire le style / Adapter** | Migrés sur `LieuScreen` + kit UI + `tokens.css` + `Avatar` (réserve `avatar` vide en v0) ; vitrine `/@pseudo` montre *Mon Top 5 en salle* post-17h01. |
| `SwapPage.*`, `SwapNewPage.*`, `SwapLinkPage.*`, `SwapReceivedPage.*`, `swapShared.*` | *La vitrine* (accès depuis Vidéothèque) | **Adapter (Sprint 4)** | Exemplaire précis (boîtier + stickers + impact), blocage cartes gelées, lexique *Échange*, migrés sur `tokens.css`. |
| `ShopPage.*`, `EventPage.*` | *Le guichet* | **Adapter** | Packs en Bobines sans plafond, événements boîtiers saisonniers, migrés sur `tokens.css`. |
| `QuestsPage.*`, `WelcomePage.*`, `TutorialPage.tsx` | — | **Adapter (Sprint 5)** | Nettoyage Shorts puis refonte selon briefs Claude Code (EPIC-09), migrés sur `tokens.css`. |
| `BoxSetPage.*` | — | **Laisser dormant** | Route `/box/:slug` masquée (`SPEC §6`). |
| `LabPage.tsx` | — (outil dev) | **Garder** | Outil interne 3D + écrans temporaires Playtest #1 + futur toggle `data-theme="essai"` et essai toon. Exclu du brief lexique. |

### 4.5 Feuilles de styles (`app/src/styles/`)

| Fichier | Action | Détail |
|---|---|---|
| `styles/tokens.css` | **Refaire (compatible)** | Devient la **source unique de vérité** des thèmes `[data-theme="vhs"]` et `[data-theme="essai"]` (palette B3) + `--genre-*` + `--rarity-*`. |
| `styles/app.css` | **Refaire → Archiver ancien** | Reset + layout global `100dvh` 100 % basé sur les jetons `tokens.css` (les 18 hex actuels sont éliminés). |
| `styles/antigravity.css` | **Garder tel quel en v0** | Contient 135 couleurs hex (écrans 3D conservés). **Décision 06/12** : ne pas migrer en v0 (refonte réservée à la grande migration design village). La règle zéro hex s'applique strictement aux fichiers neufs et réécrits. |
| `styles/lab.css` | **Garder** | Outil interne `/lab`. |

---

## 5. Vérifications & critères d'acceptation du Lot F

1. **Audit `grep` hex** : `0` couleur hexadécimale (`#xxx`) hors `app/src/styles/tokens.css` dans tous les fichiers neufs ou réécrits de la v0.
2. **Test `data-theme="essai"`** : basculer `<html data-theme="essai">` applique instantanément la palette B3 (herbe `#7BC952`, sapin `#3B854F`, crème `#FAF8F2`, terracotta `#D86F54`, miel `#E8A825`, ardoise `#2B3D59`, polices `Fredoka` & `Nunito`) sur tous les écrans v0 sans modifier aucun composant.
3. **Salles 1–5** : *Mon prochain Top 5* et *Mon Top 5 en salle* utilisent des salles fixes `1..5` côté API et UI.
4. **Commentaires de lieux** : chaque composant d'écran v0 porte en tête son lieu village (`// Lieu village (B3) : ...`).
5. **Lexique §1.1** : `grep` des anciens termes visibles (`Caddy`, `booster`, `Spools`, `swap`, `Lost Media`, `MEMEMASTERS`, `tape` hors `Tape Report`) = `0` hors identifiants code et `/lab`.
6. **Zéro régression** : `cd app && npm run build` vert ; 3D, Reveal, Vidéothèque, son, magnétoscope/télé 4:3 (`SPEC §5.8`) et `100dvh` vérifiés avec captures des 5 onglets, d'un pack et d'une fiche cassette.

---

## 6. Arbitrages validés par Thibaut (06/12/2026)

1. **Règle 1 sur les écrans conservés (`OpenBoosterPage`, `TapeDetailPage`, `antigravity.css`) — ✅ Tranché : ne pas migrer en v0.**
   - On ne touche pas aux 135 hex d'`antigravity.css` ni au thème des écrans conservés tels quels en v0 (grande migration design reportée à la passe DA village). La règle « zéro hex hors `tokens.css` » s'applique strictement à tous les **fichiers neufs et réécrits** de la v0.
2. **Règle 9 — Schéma PostgreSQL — ✅ Tranché :**
   - **Décor d'une salle (`1..5`)** : aucun surcoût v0 (`room_number 1..5` fixe dans `lineup_slots`).
   - **Avatar profil** : **on verra plus tard** (pas de colonne `avatar_json` ajoutée en v0 ; viendra avec le brief villageois).
   - **Motif des Bobines** : **OK pour créer la table `shard_ledger`** (`id, user_id, delta, balance_after, motif, ref_id, created_at`) avec motifs `pack`, `recyclage`, `echange`, `quete`, `craft` (extensible à `cosmetique`).
3. **Règle 2 — Kit de composants `src/ui/` — ✅ Tranché : OK.**
   - Ajout validé de **`Segment`** (sous-onglets / filtres neutres) et **`CompteurScore`** (Multi / Jetons × Multi) au kit unique `src/ui/`.
