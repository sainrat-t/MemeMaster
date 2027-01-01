# EPIC-06 — Refonte Front : shell v0 (5 onglets), prête pour la DA « village » (B3)

| Champ | Valeur |
|---|---|
| **Statut** | ⏳ **Prêt pour Sprint 3** — Wireframes v3 validés (06/12) + [`PLAN_FRONT.md`](../../design/pivot-boxoffice/PLAN_FRONT.md) validé (06/12) |
| **Lots du pivot** | Lot F + Brief v0 prête pour B3 (06/12) + Brief lexique (03/12) |
| **Références** | [`PLAN_FRONT.md`](../../design/pivot-boxoffice/PLAN_FRONT.md) · [`PROMPT_ANTIGRAVITY_V0_PRETE_POUR_B3.md`](../../design/cinema-da/PROMPT_ANTIGRAVITY_V0_PRETE_POUR_B3.md) · [`design/app-boxoffice/v3.html`](../../design/app-boxoffice/v3.html) · [`PROMPT_ANTIGRAVITY_LEXIQUE.md`](../../design/lexique/PROMPT_ANTIGRAVITY_LEXIQUE.md) · [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§0.3, §1.1, §8, §22) · [`SPEC_V1.md`](../SPEC_V1.md) (§4.7, §5.8) |
| **Agents impliqués** | **Thibaut** (validation `PLAN_FRONT.md` + 3 questions) · **Claude Code** (maquettes haute fidélité & écrans manquants, puis brief DA village après v0) · **Antigravity** (`PLAN_FRONT.md`, jetons de thème, kit UI, shell 5 onglets, couche `api/` + hooks, fabrique 3D toon-ready, branchement 3D/Vidéothèque/VCR, archivage ancien front) |
| **Dépendances** | Amont : [EPIC-00](./EPIC-00-sauvegarde-archivage-hygiene.md), [EPIC-02](./EPIC-02-cartes-3d-cases-stickers.md) · Aval : porte l'UI finale des EPICs [03](./EPIC-03-boosters-tirage-reveal.md), [04](./EPIC-04-affiche-lock-score-balatro.md), [05](./EPIC-05-tape-report-hebdomadaire.md), [07](./EPIC-07-social-classements-cineclubs.md), [08](./EPIC-08-echanges-economie-craft-recyclage.md), [09](./EPIC-09-onboarding-quetes-vitrine-playtests.md) |

---

## 1. Objectif fonctionnel & valeur joueur

Bâtir la **coquille v0** de **FilmIsland** dans la DA actuelle (VHS, magnétoscope), autour des **5 onglets validés** (**ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI**) et des **10 écrans v0** des wireframes v3, en respectant les **10 règles de structure** qui permettront de poser la **DA « village » (B3)** par-dessus **sans réécrire ni les écrans, ni les routes, ni la logique**.

---

## 2. Périmètre IN / OUT

| IN (v0 — DA VHS prête pour B3) | OUT (après la v0) |
|---|---|
| `design/pivot-boxoffice/PLAN_FRONT.md` rédigé et validé avant tout code | Tout visuel village : villageois, décor, catalogue décor, visites en temps réel, façade, hall, salles 3D toon (`APRÈS LA V0` dans `v3.html`) |
| **10 règles de structure B3** (`PROMPT_ANTIGRAVITY_V0_PRETE_POUR_B3.md`) : jetons `tokens.css` sans hex en dur (`data-theme="vhs"` + thème test `data-theme="essai"`), kit de composants unique (`src/ui/`), gabarit `scène + panneau`, commentaire lieu futur sur chaque écran, salles `1..5`, hooks métier hors écrans, module `semaine` + `momentDuJour()`, dictionnaire FR + répliques `qui`, réservations règle 9, fabrique matériaux 3D prête `MeshToonMaterial` | Réécriture de la scène 3D (`StudioScene`, `Cassette3D`, `CassetteTextures`, `BoosterCase3D`, `GameStickerArt`, `VcrTvRig3D`), du son (`sound.js`) ou de `cinemaMeta.js` |
| Nouveau `AppShell` (`NavLieux`) : **ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI** (en v0, `CINÉMA` s'ouvre sur le tableau du Ciné-Club) | Décision unilatérale d'UX-UI / design system par Antigravity (`GEMINI.md`) |
| Nouvelle couche de données (`api/types.ts`, `api/api.ts`, `api/mockFallback.ts`, `poc/catalog.js`) + hooks métier (`useTop5`, `useVideotheque`, `useBobines`, `useCineClub`, `useSemaine`) | Écrans temporaires sous `/lab` (servent au Playtest #1 avant bascule du shell) |
| Branchement sans régression du Reveal 3D, de la Vidéothèque 3D, du son et du magnétoscope/télé 4:3 + application intégrale de `PROMPT_ANTIGRAVITY_LEXIQUE.md` | |
| Archivage de l'ancien shell et des écrans Shorts dans `archive/shorts/app/src/…` | |

---

## 3. Règles métier & les 10 règles de structure v0 prête pour B3

- **5 principes M§0.3** : zéro suggestion d'alignement, deux Top 5 jamais confondus (**Mon Top 5 en salle** vs **Mon prochain Top 5**), détail d'**Impact** au Reveal, Tape Report juicy, informations toujours rangées en catégories constantes (**Impact · Film · Résultats**).
- **Lexique officiel en français (M§1.1 ✅ 03/12, `PROMPT_ANTIGRAVITY_LEXIQUE.md`)** : **FilmIsland** (constante unique), Cassette, Coque, Boîtier, Jaquette, Pack, Vidéothèque, Rayons, Bobines, Mon Top 5, Combo, Verrouiller, Échange, Cinéma — et termes gardés en anglais (`Common`…`Iconic`, `Tape Report`, `Reveal`, `Walkout`, `God Pack`, `OPEN`, `EJECT`, `ARCHIVED`).
- **Les 10 règles structurelles pour accueillir B3 sans réécriture (06/12)** :
  1. **Jetons par rôle uniquement (`styles/tokens.css`)** : `--surface`, `--surface-2`, `--ink`, `--ink-dim`, `--line`, `--accent`, `--on-accent`, `--danger`, `--radius-s|m|l`, `--shadow-1|2`, `--font-title`, `--font-body`, plus `--genre-<code>` et `--rarity-<niveau>`. Piloté par `<html data-theme="vhs">` + thème de test `<html data-theme="essai">` (palette B3 `#7BC952`, `#3B854F`, `#FAF8F2`, `#D86F54`, `#E8A825`, `#2B3D59`, `Fredoka`, `Nunito`). Aucune couleur hex en dur dans les fichiers neufs/réécrits.
  2. **Un seul kit de composants (`src/ui/`)** : `Bouton`, `Carte`, `Feuille`, `Etiquette`, `CompteurBobines`, `Replique(qui, texte)`, `Toast`, `PlaceTop5(salle 1–5, film|null, etat)`, `Avatar(id)`, `NavLieux`, **`Segment`** et **`CompteurScore`** (✅ 06/12). Aucun doublon stylé à la main dans une page.
  - *Note écrans conservés (`OpenBoosterPage`, `TapeDetailPage`, `antigravity.css`)* : **décision 06/12** — pas de migration de leurs couleurs en v0 (réservé à la grande migration design village) ; la règle zéro hex s'applique strictement aux fichiers neufs et réécrits.
  3. **Gabarit unique `scène + panneau` (`LieuScreen`)** : `<Scene />` reçoit toutes ses données en props (Top 5, moment du jour, visiteurs), ne fait jamais de fetch ; `<Panneau />` contient listes, boutons, `Replique`.
  4. **Lieu futur en commentaire d'en-tête sur les 10 écrans v0** : Accueil (*La place*), Mon prochain Top 5 (*Le mur « Prochainement »*), Choisir un film (*La vitrine Vidéothèque*), Mon Top 5 en salle (*Les 5 portes*), Ouverture/Reveal (*Le guichet*), Tape Report (*La grande salle*), Vidéothèque (*La vitrine*), Fiche cassette (*Le magnétoscope*), Ciné-Club (*Le tableau en liège du hall*), Moi (*La loge du villageois*).
  5. **Mon Top 5 = 5 salles fixes numérotées `1..5`** (coordonné avec [EPIC-04](./EPIC-04-affiche-lock-score-balatro.md)).
  6. **Logique hors des écrans** : hooks/stores (`useTop5`, `useVideotheque`, `useBobines`, `useCineClub`, `useSemaine`).
  7. **Module `semaine` unique** : calendrier lu depuis `game_configs` (mardi 17h00, mercredi 15h00, Paris) + `momentDuJour()` (`jour` < 17h, `soir` 17h–22h, `nuit` ≥ 22h, seuils configurables).
  8. **Dictionnaire FR + répliques `qui`** (`staff` par défaut, masqué en v0).
  9. **Réserver sans construire** : `avatar` sur le profil, `decor` sur une salle `1..5`, `motif` sur les mouvements de Bobines ([EPIC-08](./EPIC-08-echanges-economie-craft-recyclage.md)).
  10. **Fabrique matériaux 3D (`materialFactory.js`)** : centralise la création des matériaux 3D pour pouvoir activer une variante `MeshToonMaterial` 4 paliers `[150, 198, 232, 255]` par drapeau (essai optionnel dans `/lab` après v0).
- **Contraintes techniques front reconduites (SPEC §5.8)** : embed YouTube muet auto, 1 vidéo sonore max, 5 lecteurs montés max, télé 4:3 (`300 × 225 px`) + 16:9 non recadré, voile `TRACKING`, touches `SON`/`INFOS`/`EJECT` ≥ 44 px, `100dvh`.

---

## 4. User Stories & livrables

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E6-S1** | Validation des wireframes **v3 « petit cinéma »** (`design/app-boxoffice/v3.html`), des 5 onglets `ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI`, des écrans v0 et du brief [`PROMPT_ANTIGRAVITY_V0_PRETE_POUR_B3.md`](../../design/cinema-da/PROMPT_ANTIGRAVITY_V0_PRETE_POUR_B3.md) | **Thibaut** + **Claude Code** | ✅ **Fait 06/12** | Wireframes v3 et 10 règles validés. |
| **E6-S2** | Rédiger [`design/pivot-boxoffice/PLAN_FRONT.md`](../../design/pivot-boxoffice/PLAN_FRONT.md) : classement fichier par fichier de `app/src`, choix Vite unique, stratégie de bascule, plan des 10 règles B3 & arbitrages validés | **Antigravity** + **Thibaut** | ✅ **Validé 06/12** | Plan relu et approuvé par Thibaut (4 arbitrages consignés en §6). |
| **E6-S3** | Dessiner les écrans manquants (Onboarding, Quêtes, Boutique, Création Ciné-Club, Notifications, Détail du score) puis passer les écrans en haute fidélité | **Claude Code** | ⏳ **À faire** | Maquettes prêtes dans `design/app-boxoffice/` avec specs claires pour Antigravity. |
| **E6-S4** | Socle v0 prête pour B3 : `styles/tokens.css` (`data-theme="vhs"` + `data-theme="essai"` palette B3), kit UI `src/ui/` + `LieuScreen`, module `semaine` + `momentDuJour()`, dictionnaire `i18n/fr.ts` + répliques `qui`, fabrique `materialFactory.js` | **Antigravity** | ⏳ **Sprint 3 (bloqué validation E6-S2)** | Bascule `data-theme="essai"` transforme couleurs et polices sur tous les écrans v0 ; 0 hex hors `tokens.css` dans les fichiers neufs/réécrits. |
| **E6-S5** | Refondre la couche données front (`api/types.ts`, `api/api.ts`, `api/mockFallback.ts`, `poc/catalog.js`) et les hooks métier (`useTop5` salles `1..5`, `useVideotheque`, `useBobines`, `useCineClub`, `useSemaine`) | **Antigravity** | ⏳ **Sprint 3 (bloqué validation E6-S2)** | Aucun fetch direct dans les pages ni dans `<Scene />` ; l'app tourne en mode démo hors-ligne. |
| **E6-S6** | Construire le nouveau `AppShell` (`NavLieux` 5 onglets), intégrer les 10 écrans v0 (avec commentaire lieu en tête de fichier), brancher 3D/Reveal/Vidéothèque/son/magnétoscope sans régression, appliquer `PROMPT_ANTIGRAVITY_LEXIQUE.md` et archiver l'ancien shell dans `archive/shorts/app/src/…` | **Antigravity** | ⏳ **Sprint 3 (bloqué E6-S4/S5)** | `grep` hex = 0 (fichiers neufs/réécrits), `grep` anciens termes = 0 (hors identifiants et `/lab`), `npm run build` vert, captures des 5 onglets + pack + fiche validées par Thibaut. |

---

## 5. Exigences techniques, données & configurabilité

- **Zéro duplication** du moteur 3D : les composants 3D existants sont montés dans `<Scene />` par composition sans dupliquer les contextes WebGL ni dépasser 5 lecteurs YouTube montés.
- **Configuration `momentDuJour()`** : seuils `17h` / `22h` lus dans `game_configs` (`Europe/Paris`).
- **Route `/box/:slug`** : conservée dormante et masquée dans le routeur tant que les Box Sets ne sont pas tranchés.
- **Identifiants code** : les noms de fichiers/clés (`CaddyShelf3D`, `booster`, `shards`) peuvent rester inchangés ; seuls les libellés visibles et `fillText` 3D adoptent le lexique §1.1.

---

## 6. Points ouverts & décisions attendues

| Sujet | Priorité | Porteur |
|---|---|---|
| ~~Verdict sur les wireframes~~ : v3 validée le 06/12 (`design/app-boxoffice/v3.html`) + 5 onglets `ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI` | ✅ **Fait 06/12** | **Thibaut** |
| ~~Validation de [`PLAN_FRONT.md`](../../design/pivot-boxoffice/PLAN_FRONT.md)~~ + 4 arbitrages (pas de migration `antigravity.css` en v0, `avatar_json` plus tard, `shard_ledger` OK, `Segment` & `CompteurScore` OK) | ✅ **Fait 06/12** | **Thibaut** |
| Avenir des Box Sets (`/box/:slug`) | 🟡 **P2** | **Thibaut** |

---

## 7. Définition de fini (DoD)

- [`PLAN_FRONT.md`](../../design/pivot-boxoffice/PLAN_FRONT.md) validé et exécuté.
- **Zéro couleur hexadécimale** hors `styles/tokens.css` dans tous les fichiers neufs ou réécrits de la v0 (vérifié par `grep`).
- **Test `data-theme="essai"`** réussi : tous les écrans v0 basculent sur la palette B3 (`Fredoka` / `Nunito` + 6 teintes) sans toucher à un seul composant.
- **Mon Top 5** stocké et affiché en **5 salles numérotées `1..5`** ; chaque écran v0 porte en commentaire son lieu futur ; `grep` lexique §1.1 propre.
- `cd app && npm run build` passe sans régression sur la 3D, le Reveal, la Vidéothèque, le son ni le magnétoscope/télé ; ancien shell archivé dans `archive/shorts/`.
