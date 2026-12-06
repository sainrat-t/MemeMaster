# EPIC-04 — Mon Top 5, verrouillage mardi 17h00 & moteur de score Jetons × Multi

| Champ | Valeur |
|---|---|
| **Statut** | ⏳ **À faire** (Sprint 2 — cœur du jeu, testable sous `/lab` dès le 1er playtest même avant bascule du nouveau shell) |
| **Lots du pivot** | Lot 3 (composition, verrouillage, moteur de score) |
| **Références** | [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§0.3, §1.1, §2.5, §8, §9, §10) · [`SPEC_V1.md`](../SPEC_V1.md) (§3.4, §3.5, §5.2–§5.5) · [`model.mjs`](../../design/pivot-boxoffice/model.mjs) · [`NOTE_PIVOT_GAME_DESIGN.md`](../../design/pivot-boxoffice/NOTE_PIVOT_GAME_DESIGN.md) |
| **Agents impliqués** | **Antigravity** (modèle DB Top 5/snapshots, API composition, verrouillage atomique, moteur de score dual `entrees`/`seances`, tests croisés `model.mjs`) · **Claude Code** (validation d'éventuels cas limites combos/Lama) · **Thibaut** (playtests du fun `Jetons × Multi`) |
| **Dépendances** | Amont : [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md), [EPIC-02](./EPIC-02-cartes-3d-cases-stickers.md), [EPIC-03](./EPIC-03-boosters-tirage-reveal.md) · Aval : [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md), [EPIC-07](./EPIC-07-social-classements-cineclubs.md), [EPIC-08](./EPIC-08-echanges-economie-craft-recyclage.md) |

---

## 1. Objectif fonctionnel & valeur joueur

Offrir la boucle stratégique centrale façon *Balatro* : chaque semaine, le joueur compose librement **Mon prochain Top 5** (5 films distincts), allume ses **combos** sur traits figés sans aucune aide artificielle, **verrouille le mardi à 17h00 (Paris)** pour affronter le vrai box-office français — propulsé par un moteur de score **déterministe, auditable ligne par ligne, configurable sur `entrees` (phase manuelle) ou `seances` (phase automatique) sans livrer de code**.

---

## 2. Périmètre IN / OUT

| IN | OUT |
|---|---|
| Coexistence permanente de deux Top 5 distincts (**Mon Top 5 en salle** 8 jours + **Mon prochain Top 5** en préparation) | Location d'un film non possédé (hors V1) |
| Composition de 5 films différents (même exemplaire autorisé entre *Mon Top 5 en salle* et *Mon prochain Top 5*) | Tri « meilleur ajout », suggestion ou indication « il te manque X pour… » (interdit M§0.3) |
| Calcul temps réel pendant composition : **combos** allumés + multi total connu (sans jetons) + alertes | Affichage de chiffres en cours ou score partiel entre le verrouillage et le Tape Report (interdit) |
| Verrouillage atomique mardi 17h00 (`Europe/Paris`) : gel exemplaires, instantané, reconduction auto, brouillard levé 17h01 | Publication et séquence du Tape Report (traitées dans [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md)) |
| Moteur de score complet `Jetons × Multi` **supportant `entrees` (M§2.5) et `seances` (M§9.1)** + `prime_time` / `prolongation` adaptés + résolution du `llama` + tests couvrant les 2 mesures et `model.mjs` | |
| Écran fonctionnel de composition + Top 5 verrouillé sous `/lab` pour lancer le 1er playtest sans attendre le shell définitif | |

---

## 3. Règles métier & expérience

- **Deux Top 5 à ne jamais confondre (M§0.3 #2, M§1.1, M§8) — en 5 salles fixes numérotées `1..5` (brief B3 règle 5)** :
  - **Mon Top 5** est composé de **5 places fixes numérotées de 1 à 5 (`salle = 1…5`)**, chacune portant une cassette ou restant vide (jamais une liste triée/compressée). La salle 3 reste la salle 3 d'une semaine à l'autre pour permettre de lui attacher un `decor` dans la DA village (M§22.3).
  - **Mon Top 5 en salle** : verrouillé au dernier mardi 17h00, reste en jeu **8 jours** jusqu'au Tape Report du mercredi suivant. Entre le verrouillage et le Tape Report, **aucun chiffre de la semaine ni projection** n'est exposé.
  - **Mon prochain Top 5** : modifiable jusqu'au prochain mardi 17h00. Montre uniquement les 5 salles, le multi connu et les **combos déjà remplis** (jamais les combos partiels).
- **Combos (M§9.3)** :
  - 4 familles, 10 combos : **Origine** (*Exception Culturelle* 5/5 FR +1,0 ; *Tour du Monde* 5 pays +0,8 ; *Nuit US* 5/5 US +0,3), **Programme** (*Quinte de genre* 5 même genre +1,0 ; *Circuit Indé* 5 <300 copies +0,6 ; *Trio de genre* 3 même genre +0,3 ; *Marathon* ≥660 min +0,3), **Calendrier** (*Les Increvables* ≥3 films S4+ +0,5), **Lien** (*Cycle Acteur* 2 films +0,6 / 3 films +1,0 ; *Double Réal* 2 films +0,6).
  - **1 seul combo max par famille** (le meilleur) ; **2 surcharges max par combo**. `carte_blanche` compte comme surcharge sur chaque combo.
- **Mesure hebdomadaire configurable : `entrees` vs `seances` (M§2.5 & M§9.1)** :
  - **Phase manuelle (`weekly_metric = "entrees"`)** — paliers d'entrées :
    `≥ 600 000 → 400` · `400k–599 999 → 350` · `275k–399 999 → 300` · `190k–274 999 → 250` · `125k–189 999 → 200` · `80k–124 999 → 160` · `50k–79 999 → 120` · `30k–49 999 → 90` · `< 30 000 ou absent → 60`.
  - **Phase automatique (`weekly_metric = "seances"`)** — paliers de séances :
    `≥ 24 000 → 400` · `16k–23 999 → 350` · `11k–15 999 → 300` · `7 500–10 999 → 250` · `5 000–7 499 → 200` · `3 200–4 999 → 160` · `2 000–3 199 → 120` · `1 200–1 999 → 90` · `< 1 200 → 60`.
  - **Stickers lisant la mesure active (M§2.5)** :
    - `prime_time` (Non-stop) : `≥ 800 entrées par salle` sur la semaine (`entrees`) **OU** `≥ 4,5 séances par salle et par jour` (`seances`).
    - `prolongation` (Prolongation) : `entrées S > entrées S-1` (`entrees`) **OU** `séances S > séances S-1` (`seances`).
  - Tous les autres stickers bonus et combos ne changent pas.
- **Formule de score (M§9)** :
  - `Jetons = Σ_5 (Palier [entrées ou séances] + Palier Top 20 [0/+50/+100/+150/+200]) + jetons de echo` (sans effet en S1).
  - `Multi = (1 + Σ combos + Σ +multi boîtiers & stickers bonus & Paris réussis) × Π ×multi` (`Glitch` ×1,5, `copie_zero` ×1,5, `carte_blanche` ×1,5, `llama` si copie).
  - **`llama` (M§5.3)** : teste chaque sticker posé sur les 4 autres films appliqué au film du lama (hors autre `llama` et `carte_blanche`) et retient celui qui maximise le **score final** du Top 5.
- **Gel & Reconduction (M§8)** :
  - Les 5 exemplaires de *Mon Top 5 en salle* sont gelés (ni échange, ni recyclage, ni offre ouverte) du verrouillage (mardi 17h00) jusqu'à la publication du Tape Report.
  - Sans modification du joueur, le Top 5 précédent est reconduit (`is_auto_renewed = true`), avec alerte si un film est `ARCHIVED` ou `SORTIE REPORTÉE`.

---

## 4. User Stories & livrables

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E4-S1** | Modèle DB `lineups` (Top 5 par joueur/semaine, statut `draft` / `locked` / `scored`, `is_auto_renewed`), `lineup_slots` avec **numéro de salle fixe `room_number` (`1..5`, `UniqueConstraint(lineup_id, room_number)`)** et **instantané JSON immuable au verrouillage** (traits figés, boîtier + palier, stickers bonus + paramètres), et table `lineup_scores` (détail ligne par ligne, mesure utilisée `entrees`/`seances`, version `game_configs`) | **Antigravity** | ⏳ **À faire (Sprint 2)** | Un joueur dispose toujours de *Mon prochain Top 5* et (s'il a verrouillé) de *Mon Top 5 en salle*, en 5 salles fixes `1..5` ; l'historique est rejouable sans relire l'état mutable de la cassette. |
| **E4-S2** | API de composition & prévisualisation du multi (`GET/PUT /api/lineup/draft`) | **Antigravity** | ⏳ **À faire (Sprint 2)** | Refuse les doublons de films et les films `ARCHIVED` ; calcule uniquement les combos remplis et le multi statique ; n'expose **aucune** route d'aide au choix / suggestion. |
| **E4-S3** | Job atomique de **Verrouillage mardi 17h00** (`Europe/Paris`) + levée du brouillard **17h01** | **Antigravity** | ⏳ **À faire (Sprint 2)** | Transaction atomique à 17h00 : verrouillage, instantané des slots, gel des 5 exemplaires, reconduction des joueurs sans nouveau Top 5 ; après 17h01, `% d'alignement` et Top 5 des amis/adversaires visibles ; zéro fuite avant validation du Tape Report. |
| **E4-S4** | **Moteur de score pur & déterministe** (`scoring_engine.py`) : support complet des **2 mesures** (`entrees` & `seances`) via `game_configs`, paliers Top 20, 10 combos (cap 2 surcharges), 21 stickers bonus (dont `prime_time` / `prolongation` selon mesure & `llama`), détail ligne par ligne, versionnage du barème | **Antigravity** | ⏳ **À faire (Sprint 2)** | **Tests couvrant obligatoirement les deux mesures (`entrees` et `seances`)**, les 10 combos, les 21 stickers, l'exemple du manifeste (+1,4 multi) et la concordance exacte avec `scoreBalatro` de `model.mjs`. |
| **E4-S5** | Écran fonctionnel de composition + affichage *Mon Top 5 en salle* sous `/lab` (pour jouer le 1er playtest dès fin Sprint 2, avant bascule dans le shell [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md)) | **Antigravity** | ⏳ **À faire (Sprint 2)** | Permet aux playtesteurs de composer leur Top 5, voir les combos s'allumer, voir les alertes et verrouiller de bout en bout. |
| **E4-S6** | Précision éventuelle sur le comportement de `Cycle Acteur` / `Double Réal` avec 2 surcharges + `carte_blanche` si cas limite détecté lors des tests croisés avec `model.mjs` | **Claude Code** | ⏳ **Au besoin** | Toute ambiguïté remontée à Claude Code avant d'être codée en dur. |

---

## 5. Exigences techniques, données & configurabilité

- **Dans `game_configs` (sans livrer de code)** :
  - `weekly_metric`: `"entrees"` | `"seances"`.
  - Barème complet des **9 paliers d'entrées** (`M§2.5`) **et** des **9 paliers de séances** (`M§9.1`), + **paliers Top 20** (`+200 / +150 / +100 / +50 / +0`).
  - Table des **10 combos** (conditions, valeurs `+multi`, plafond `2` surcharges).
  - Paramètres des **21 stickers bonus** pour chaque mesure (`prime_time`: `800 entrées/salle` vs `4,5 séances/salle/j` ; `prolongation` ; score critique `75`/`50` ; `echo 20 %` ; `increvable` S3-S4 / S5+).
  - Heure de verrouillage (`tuesday 17:00 Europe/Paris`), seuils `momentDuJour()` (`jour` < 17h, `soir` 17h–22h, `nuit` ≥ 22h — brief B3 règle 7) et `config_version` incrémenté à chaque changement.
- **Étanchéité** : les endpoints joueurs filtrent strictement toute donnée hebdo en cours (`entrees`, `seances`, `rank`, `partial_score`) tant que le Tape Report de la semaine n'est pas publié (`published_at IS NOT NULL`).

---

## 6. Points ouverts & décisions attendues

| Sujet | Priorité | Porteur |
|---|---|---|
| Validation des paliers d'entrées (hypothèse 25 spectateurs/séance, M§2.5) et valeurs définitives après les **premiers playtests** | 🔴 **Playtests (post-Sprint 2)** | **Thibaut** + **Claude Code** |
| Cas limite : si un film aligné a `0` salle saisie (ou absent du box-office publié), `prime_time` renvoie bien `false` (division par 0 évitée) et les jetons sont au palier `< 30 000 ou absent = 60` (M§2.5) — à confirmer si un film `SORTIE REPORTÉE` marque `0` (M§2.2) vs `60` | 🟠 **P1 (avant Sprint 2)** | **Claude Code** + **Thibaut** |

---

## 7. Définition de fini (DoD)

- *Mon Top 5 en salle* et *Mon prochain Top 5* coexistent sans jamais se mélanger dans les réponses API ni l'UI.
- Le verrouillage du mardi 17h00 gèle les 5 cassettes de façon atomique et aucune donnée ne fuit avant validation du Tape Report.
- Le moteur de score passe une batterie complète de tests unitaires sur **les deux mesures (`entrees` et `seances`)** et concorde avec [`model.mjs`](../../design/pivot-boxoffice/model.mjs).
