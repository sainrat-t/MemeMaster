# EPIC-06 — Refonte Front : shell 5 onglets, maquettes & intégration écrans

| Champ | Valeur |
|---|---|
| **Statut** | 🔴 **Bloqué validation wireframes v2 (`design/app-boxoffice/`) & rédaction `PLAN_FRONT.md`** (n'empêche pas le 1er playtest via `/lab`) |
| **Lots du pivot** | Lot F |
| **Références** | [`PROMPT_ANTIGRAVITY_PIVOT.md`](../../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md) (Lot F) · [`design/app-boxoffice/README.md`](../../design/app-boxoffice/README.md) · [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§0.3, §1.1) · [`SPEC_V1.md`](../SPEC_V1.md) (§4.7, §5.8) |
| **Agents impliqués** | **Thibaut** (verdict wireframes v2 + validation `PLAN_FRONT.md`) · **Claude Code** (maquettes haute fidélité + écrans manquants alignés sur le lexique §1.1) · **Antigravity** (`PLAN_FRONT.md`, nouveau shell 5 onglets, couche `api/`, branchement 3D/Vidéothèque/VCR, archivage ancien front) |
| **Dépendances** | Amont : [EPIC-00](./EPIC-00-sauvegarde-archivage-hygiene.md), [EPIC-02](./EPIC-02-cartes-3d-cases-stickers.md) · Aval : porte l'UI finale des EPICs [03](./EPIC-03-boosters-tirage-reveal.md), [04](./EPIC-04-affiche-lock-score-balatro.md), [05](./EPIC-05-tape-report-hebdomadaire.md), [07](./EPIC-07-social-classements-cineclubs.md), [08](./EPIC-08-echanges-economie-craft-recyclage.md), [09](./EPIC-09-onboarding-quetes-vitrine-playtests.md) |

---

## 1. Objectif fonctionnel & valeur joueur

Bâtir une **coquille applicative neuve, simple, en français (`filmarena`) et mobile-first** autour des 5 onglets (**ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI**) sans réécrire le moteur 3D ni les pièces déjà réglées, en garantissant la séparation stricte entre **Mon Top 5 en salle** et **Mon prochain Top 5**.

---

## 2. Périmètre IN / OUT

| IN | OUT |
|---|---|
| Étape 1 sans code : rédaction et validation de `design/pivot-boxoffice/PLAN_FRONT.md` | Réécriture de la scène 3D (`StudioScene`, `Cassette3D`, `CassetteTextures`, `BoosterCase3D`, `GameStickerArt`, `VcrTvRig3D`), du son (`sound.js`) ou de `cinemaMeta.js` |
| Validation des wireframes v2 puis livraison des maquettes haute fidélité & écrans manquants au lexique §1.1 (Claude Code) | Décision unilatérale d'UX-UI / design system par Antigravity (`GEMINI.md`) |
| Nouveau `AppShell` à 5 onglets : **ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI** (noms gardés en constantes) + routage conforme à `SPEC §4.7` | Écrans fonctionnels temporaires sous `/lab` (servent au 1er playtest avant la bascule du shell) |
| Nouvelle couche de données front (`api/types.ts`, `api/api.ts`, `api/mockFallback.ts`, `poc/catalog.js`) avec films de démo sans backend | |
| Branchement sans régression du Reveal 3D, de la Vidéothèque 3D, du son et du magnétoscope/télé 4:3 | |
| Archivage de l'ancien shell et des écrans Shorts obsolètes dans `archive/shorts/app/src/…` | |

---

## 3. Règles métier & expérience

- **5 principes M§0.3** : zéro suggestion d'alignement, deux Top 5 jamais confondus (**Mon Top 5 en salle** vs **Mon prochain Top 5**), détail d'**Impact** au Reveal, Tape Report juicy, informations toujours rangées en catégories constantes (**Impact · Film · Résultats**).
- **Lexique officiel en français (M§1.1 ✅ 03/12)** : **filmarena**, Cassette, Boîtier, Jaquette, Pack, Vidéothèque, Rayons, Bobines, Mon Top 5, Combo, Verrouiller, Échange, Cinéma — et termes gardés en anglais (`Common`…`Iconic`, `Tape Report`, `Reveal`, `Walkout`, `God Pack`, `OPEN`, `EJECT`, `ARCHIVED`).
- **Contraintes techniques front reconduites (SPEC §5.8)** :
  - Embed YouTube : lecture automatique en muet (ou bascule muet si navigateur bloque le son), 1 seule vidéo sonore à la fois, image de repli, **5 lecteurs montés maximum**, jamais de vidéo sur une pièce qui tourne en 3D, voile `TRACKING` couvrant le bandeau de démarrage, `100dvh`.
  - Télé 4:3 (`300 × 225 px` sur mobile `375 px`) avec vidéo 16:9 non recadrée (`300 × 169 px`), touches `SON`, `INFOS`, `EJECT` ≥ 44 px sur le magnétoscope.
- **Textes regroupés** : tous les libellés centralisés dans un module dédié (et les noms encore 📝 du §1.1 — onglets, *Mon Top 5 en salle* / *Mon prochain Top 5* — stockés en constantes facilement éditables).

---

## 4. User Stories & livrables

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E6-S1** | Arbitrer les wireframes v2 (`design/app-boxoffice/`) : validation globale, noms définitifs des 5 onglets (`ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI`), place d'*Échange* (dans Vidéothèque vs ailleurs) | **Thibaut** | 🔴 **En attente** | Verdict clair débloquant le shell et les maquettes haute fidélité. |
| **E6-S2** | Rédiger `design/pivot-boxoffice/PLAN_FRONT.md` : classement fichier par fichier de `app/src` (garder / brancher / refaire / archiver), choix projet Vite actuel vs neuf, stratégie de bascule sans casser le jeu | **Antigravity** | ⏳ **À faire (Sprint 0)** | Plan validé par Thibaut avant toute modification du shell. |
| **E6-S3** | Dessiner les écrans manquants (Onboarding, Quêtes, Boutique, Création Ciné-Club, Notifications, Détail du score) puis passer les écrans en haute fidélité avec le lexique §1.1 | **Claude Code** | ⏳ **À faire** | Maquettes prêtes dans `design/app-boxoffice/` avec specs claires pour Antigravity. |
| **E6-S4** | Construire le nouveau `AppShell` à 5 onglets et les routes de `SPEC §4.7` (incluant `/top5`, `/box-office`, `/cinema`, conservation `/event/:slug`, `/me`, `/@pseudo`, etc.) | **Antigravity** | ⏳ **Sprint 3 (bloqué E6-S1/S2)** | Navigation fluide `100dvh` mobile-first, constantes nommées, zéro régression sur `/lab`. |
| **E6-S5** | Refondre la couche données front (`api/types.ts`, `api/api.ts`, `api/mockFallback.ts`, `poc/catalog.js`) alignée sur les modèles films / packs / Top 5 / scores | **Antigravity** | ⏳ **Sprint 3 (bloqué E6-S2)** | L'app tourne entièrement en mode démo sans backend grâce aux films de démonstration. |
| **E6-S6** | Brancher la scène 3D (`StudioStage3D`, `OpenBoosterPage`, `CaddyShelf3D`, `CamcorderPlayer` + `VcrTvRig3D`, `sound.js`) dans le nouveau shell et archiver l'ancien shell dans `archive/shorts/app/src/…` | **Antigravity** | ⏳ **Sprint 3 (bloqué E6-S4)** | Aucune régression 3D/audio/embed (`SPEC §5.8`) ; `cd app && npm run build` passe ; ancien shell archivé sans perte. |

---

## 5. Exigences techniques, données & configurabilité

- **Zéro duplication** du moteur 3D : les composants 3D existants sont montés par composition dans les nouveaux écrans sans dupliquer les scènes WebGL ni dépasser 5 lecteurs YouTube montés.
- **Route `/box/:slug`** : conservée dormante et masquée dans le routeur tant que les Box Sets ne sont pas tranchés.
- **Identifiants code** : les noms de fichiers/clés (`CaddyShelf3D`, `booster`, `shards`) peuvent rester inchangés ; seuls les libellés affichés à l'écran adoptent le lexique §1.1.

---

## 6. Points ouverts & décisions attendues

| Sujet | Priorité | Porteur |
|---|---|---|
| Verdict sur les wireframes v2 (`design/app-boxoffice/index.html`) | 🔴 **P0 (avant Sprint 3)** | **Thibaut** |
| Validation des noms finaux des 5 onglets (`ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI`) et de l'emplacement d'*Échange* | 🔴 **P0 (avant Sprint 3)** | **Thibaut** |
| Validation de `design/pivot-boxoffice/PLAN_FRONT.md` (structure Vite & stratégie de migration) | 🔴 **P0 (avant Sprint 3)** | **Thibaut** |
| Avenir des Box Sets (`/box/:slug`) | 🟡 **P2** | **Thibaut** |

---

## 7. Définition de fini (DoD)

- `PLAN_FRONT.md` validé et exécuté.
- Le nouveau shell à 5 onglets (lexique français §1.1) tourne en production locale (`npm run build` vert) avec la 3D, le Reveal, la Vidéothèque, le son et le magnétoscope/télé sans régression.
- L'app fonctionne en mode connecté API et en mode démo hors-ligne (`mockFallback.ts`).
- L'ancien shell est proprement archivé dans `archive/shorts/`.
