# EPIC-02 — Cassettes 3D (Piste D), boîtiers par paliers & 21 stickers bonus

| Champ | Valeur |
|---|---|
| **Statut** | 🟡 **En cours** (visuels 3D Piste D, 21 stickers bonus, magnétoscope/télé & étiquette orange avant-sortie permanente livrés en front ; modèle DB paliers & paramètres par exemplaire à terminer) |
| **Lots du pivot** | Lot 2 (volet objet, visuel 3D et modèle exemplaire) |
| **Références** | [`PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md`](../../design/cassette-affiche/PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md) · [`PROMPT_ANTIGRAVITY_STICKERS_JEU.md`](../../design/stickers/PROMPT_ANTIGRAVITY_STICKERS_JEU.md) · [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§1, §1.1, §2.2, §4, §5, §14) · [`SPEC_V1.md`](../SPEC_V1.md) (§2.1 à §2.6, §5.3) |
| **Agents impliqués** | **Claude Code** (validation finale `UPGRADED` / `echo` en S1) · **Antigravity** (3D, textures, modèle DB boîtiers/paliers/exemplaires, API) |
| **Dépendances** | Amont : [EPIC-00](./EPIC-00-sauvegarde-archivage-hygiene.md) · Aval : [EPIC-03](./EPIC-03-boosters-tirage-reveal.md), [EPIC-04](./EPIC-04-affiche-lock-score-balatro.md), [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md), [EPIC-08](./EPIC-08-echanges-economie-craft-recyclage.md) |

---

## 1. Objectif fonctionnel & valeur joueur

Faire de chaque **cassette 3D** un véritable **objet cinéma de collection et de jeu** : l'affiche en face avant dans sa coque de rareté, la mécanique au dos, la fiche technique sur la **jaquette** (dos du boîtier), la bande-annonce dans un magnétoscope + télé 4:3, un **boîtier à palier de multi** et **0 à 3 stickers bonus** parmi 21 — tout en découplant visuels, paliers et valeurs de jeu pour rééquilibrer sans toucher aux assets 3D.

---

## 2. Périmètre IN / OUT

| IN | OUT |
|---|---|
| Cassette 3D Piste D (façade affiche, dos mécanique, jaquette fiche sans affiche, zones couvercle sans `top_center`) | Algorithme de tirage des packs & écran Reveal (traités dans [EPIC-03](./EPIC-03-boosters-tirage-reveal.md)) |
| Séquence 3D magnétoscope + télé 4:3 (`VcrTvRig3D.js`, `CamcorderPlayer.tsx`, `16:9` en bandes noires) | Calcul des scores au Tape Report (traité dans [EPIC-04](./EPIC-04-affiche-lock-score-balatro.md)) |
| Sticker décoratif **étiquette orange avant-sortie permanente** sur tout exemplaire tiré avant sortie officielle + mise à jour simple de date sans sticker `REPORTÉ` (✅ 03/12) | Refonte complète du shell 5 onglets (traitée dans [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md)) |
| Les 21 **stickers bonus** (dessin canvas, Lama velours, 5 états animés, 2 polices gabarits) + sticker décoratif `DERNIÈRE SÉANCE` | |
| Modèle DB séparé `case_tiers` + `case_finishes` (ajout de boîtiers par config sans code, max palier 4) | |
| Modèle DB exemplaire : rareté au tirage, boîtier, 0–3 stickers bonus + paramètres (`marquee_cameo` / `cyanotype_auteur`), `pulled_before_release`, lignes de règles textuelles | |

---

## 3. Règles métier & expérience

- **Règle d'or des stickers bonus (M§5.1)** : aucun chiffre, pourcentage ni texte de règle gravé sur les visuels 3D. Chaque sticker affiche sa règle chiffrée dans l'interface uniquement (et s'adapte dynamiquement à la mesure active `entrees` / `seances` pour `prime_time` et `prolongation` — M§2.5).
- **Grammaire visuelle** : la **silhouette** indique la famille (*Acquis* perforé, *Pari* sceau rond, *Surcharge* bandeau pans coupés, *Joker* découpe) ; la **finition shader (`fx`)** indique la rareté.
- **Boîtiers par paliers (M§4)** :
  - Palier 0 (`Standard`, +0, ×1 recyclage) · Palier 1 (`Foil`, +0,1, ×1,5) · Palier 2 (`Prismatique`, +0,2, ×2,5) · Palier 3 (`Gold`, +0,4, ×5) · Palier 4 (`Glitch`, **×1,5**, ×10).
  - **Aucun boîtier au-dessus du palier 4** ; un nouveau boîtier événementiel entre dans un palier existant en puisant sur le budget de drop de ce palier.
  - **Indépendance de la rareté** : même une cassette `Common` ou `Uncommon` peut recevoir n'importe quel boîtier (`HOLO_ELIGIBLE_RARITIES` de l'ancien code Shorts doit être levé).
- **Stickers décoratifs (M§5.4 + décision 03/12)** :
  - `god_pull`, `UPGRADED — was X`, `No. XXX/NNN`, `DERNIÈRE SÉANCE {date}` et l'**étiquette orange avant-sortie** sont purement cosmétiques et hors des 3 emplacements de stickers bonus.
  - L'étiquette orange est posée si l'exemplaire est tiré avant la sortie officielle (`pulled_at < effective_release_date`), **reste collée à vie** même une fois le film en salle ou `ARCHIVED`, et met simplement à jour sa date en cas de report (jamais de sticker `REPORTÉ`).

---

## 4. User Stories & livrables

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E2-S1** | Intégration 3D Piste D : façade affiche + pied genres/pays/rareté, bascule mécanique au dos, jaquette sans affiche, couvercle sans `top_center`, compteur de doublons `×N` jaune | Antigravity | ✅ **Livré** (à commiter) | Conforme à `design/cassette-affiche/piste-d.html` ; fallback repli lisible si image indisponible. |
| **E2-S2** | Séquence magnétoscope + télé 4:3 (`VcrTvRig3D.js`, `▶ LECTURE`, `SON / INFOS / EJECT`, voile `TRACKING`, `NO SIGNAL` si `ARCHIVED`/sans BA, `prefers-reduced-motion`) | Antigravity | ✅ **Livré** (à commiter) | Respecte toutes les contraintes `SPEC §5.8` (muet auto, 5 lecteurs max, rien sur l'iframe sauf `TRACKING`). |
| **E2-S3** | Les 21 stickers bonus en 3D (`GameStickerArt.js`, `CassetteTextures.js`, Lama velours `flock`, 5 états animés, gabarits `Bebas Neue` & `DM Serif Display`, sticker décoratif `DERNIÈRE SÉANCE`) | Antigravity | ✅ **Livré (`1a4315a`)** | Catalogue 21 stickers complet côté front & seed backend ; aucun chiffre sur les visuels. |
| **E2-S4** | Étiquette orange avant-sortie permanente + suppression totale du sticker `REPORTÉ` | Antigravity | ✅ **Livré** (à commiter) | `hasPreReleaseTag` permanent ; `LabPage` permet de tester `🏷 AVANT-SORTIE` + mise à jour de date. |
| **E2-S5** | Modèle DB découplé `case_tiers` (palier 0→4, multi, recyclage, budget) et `case_finishes` (code, palier, taux, fenêtre d'activité, visuel) + migration + suppression de `HOLO_ELIGIBLE_RARITIES` | **Antigravity** | ⏳ **À faire (Sprint 1)** | Ajouter un boîtier événementiel se fait uniquement par config/DB sans toucher au code ; palier > 4 refusé. |
| **E2-S6** | Modèle DB exemplaire adapté (`UserCard` / `card_stickers`) : stockage des paramètres (`actor_name` / `director_name`) sur les stickers paramétriques, `pulled_before_release`, `rarity_at_pull`, verrous d'échange et de Top 5, et exposition API des règles textuelles adaptées à la mesure active (`entrees` vs `seances`) | **Antigravity** | ⏳ **À faire (Sprint 1)** | `card_presenter.py` renvoie pour chaque exemplaire les lignes de règles chiffrées (boîtier + stickers bonus), les paramètres résolus et les flags de verrouillage ; `prime_time` et `prolongation` affichent le bon texte selon `weekly_metric`. |
| **E2-S7** | Clarification sur `echo` en semaine 1 (mention explicite sur la fiche ou adaptation d'effet) & statut du sticker décoratif `UPGRADED` | **Claude Code** + **Thibaut** | ⏳ **À faire** | Décision consignée dans `MANIFESTE_GAME_DESIGN.md` §5.3 / §20. |

---

## 5. Exigences techniques, données & configurabilité

- **Dans `game_configs` / tables configurables** :
  - Table `case_tiers` (multi `+0 / +0,1 / +0,2 / +0,4 / ×1,5` et multiplicateurs de recyclage `×1 / ×1,5 / ×2,5 / ×5 / ×10`).
  - Table `case_finishes` (taux de drop, palier parent, dates `starts_at`/`ends_at`).
  - Table `stickers` : famille (`acquis`, `pari`, `surcharge`, `joker`), rareté, taux, paramètres numériques d'effet (`effect_params` JSONB pour `entrees` et `seances`) et template de règle textuelle généré dynamiquement depuis ces valeurs.
- **Contrainte de perf 3D** : chargement CORS propre des affiches TMDB (`w500`), cache mémoire des textures, respect des contraintes Safari iOS.

---

## 6. Points ouverts & décisions attendues

| Sujet | Priorité | Porteur |
|---|---|---|
| Comportement / formulation de `echo` en semaine de sortie (`S1`) : « sans effet en S1 » ou autre règle | 🟡 **P2** | **Claude Code** + **Thibaut** |
| Rayons de la Vidéothèque par statut (`MERCREDI PROCHAIN · EN SALLE · ARCHIVES`) | 🟡 **P2** | **Thibaut** |
| Mentions « caméscope » hors lecteur de bande-annonce | 🟡 **P2** | **Thibaut** |

---

## 7. Définition de fini (DoD)

- Les 21 stickers bonus, la Piste D et l'étiquette orange avant-sortie permanente fonctionnent de bout en bout entre la DB, l'API et la scène 3D.
- On peut ajouter un nouveau boîtier événementiel et modifier la valeur d'un sticker ou d'un palier **uniquement par configuration**, et la ligne de règle affichée dans l'app reflète immédiatement le nouveau chiffre (y compris la bascule `entrées` ↔ `séances`).
- Les cassettes `Common` et `Uncommon` peuvent recevoir des boîtiers Foil/Prismatique/Gold/Glitch en base comme en 3D.
