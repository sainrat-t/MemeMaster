# EPIC-01 — Pool de films, alimentation manuelle (playtests) puis pipeline automatique

| Champ | Valeur |
|---|---|
| **Statut** | ⏳ **Prêt pour Phase 1 (manuelle)** — **seule la clé TMDB est requise** · Phase 2 (automatique) reportée **après les premiers playtests** |
| **Lots du pivot** | Lot 1 (découpé en Phase 1 manuelle pour playtests + Phase 2 automatique post-playtests) |
| **Références** | [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§2.1 à §2.5, §3.2, §10.2, §14) · [`SPEC_V1.md`](../SPEC_V1.md) (§2.2, §2.3, §5.1, §5.2, §5.6, §6) · [`PROMPT_ANTIGRAVITY_PIVOT.md`](../../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md) (Lot 1) |
| **Agents impliqués** | **Thibaut** (clé TMDB, alimentation & saisies hebdo en Phase 1, arbitrages P0 avant Phase 2, revue juridique avant lancement public) · **Claude Code** (validation critères filtre / signal d'attente avant Phase 2) · **Antigravity** (schéma unifié, import TMDB, back-office/import tableur + journal d'audit en Phase 1 ; rapport P0 & automatisation en Phase 2) |
| **Dépendances** | Amont : [EPIC-00](./EPIC-00-sauvegarde-archivage-hygiene.md) · Aval : [EPIC-03](./EPIC-03-boosters-tirage-reveal.md), [EPIC-04](./EPIC-04-affiche-lock-score-balatro.md), [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md) |

---

## 1. Objectif fonctionnel & valeur joueur

Débloquer immédiatement les premiers playtests sur de vrais films en salle grâce à une **Phase 1 manuelle** (pool de **40 à 60 films** alimenté par Thibaut avec **remplissage automatique des traits depuis TMDB**), bâtie sur **exactement les mêmes tables et champs** que la **Phase 2 automatique** (~200 films, relevés `api-cinema.com`, signal d'attente YouTube/TMDB, source Top 20) qui sera activée une fois le plaisir de jeu prouvé.

---

## 2. Périmètre IN / OUT

| IN — Phase 1 (Manuelle · Playtests) | IN — Phase 2 (Automatique · Post-playtests) | OUT |
|---|---|---|
| Schéma DB unifié films / traits figés / semaines / carrière / audit de saisie (commun aux 2 phases) | Étude bloquante `RAPPORT_DONNEES_P0.md` (Top 20 FR sans CBO, couverture `api-cinema`, filtre non-films) | Paiement / intégration CBO payante |
| Import d'un film par **identifiant TMDB** : traits figés remplis **automatiquement depuis TMDB, jamais à la main** | Ingestion hebdo automatique des ~20 sorties FR + filtre automatique des non-films | Saisie manuelle des noms d'acteurs, réalisateurs, pays ou genres (risque de faute cassant les combos) |
| Attribution manuelle de la **rareté** par Thibaut (classement de vague selon quotas M§3.2) | Calcul automatique de la rareté par signal d'attente (vues BA FR YouTube + popularité TMDB) | Modification silencieuse des traits figés après verrouillage |
| Back-office pool (et/ou import tableur CSV/TSV) : saisie rareté, combinaison S1, Score Critique (ou MDBList si clé dispo), entrées / rang / salles du mercredi, statuts `ARCHIVED` & `SORTIE REPORTÉE` + nouvelle date | Relevé quotidien automatique des séances via `api-cinema.com` (mercredi→mardi, hors avant-premières) + détection auto `SORTIE REPORTÉE` & archivage `< 80 séances` | Exposition côté joueur des chiffres de la semaine avant validation du Tape Report |
| Journal de chaque saisie (qui, quand, ancienne valeur) + déclenchement recalcul Tape Report si correction post-publication ([EPIC-05](./EPIC-05-tape-report-hebdomadaire.md)) | Transition transparente vers ~200 films et mesure `seances` dans `game_configs` | |

---

## 3. Règles métier & expérience

- **Traits figés à l'injection (M§2.3 — identiques en Phase 1 et Phase 2)** :
  - Toujours remplis depuis **TMDB**, **jamais saisis à la main** (une faute de frappe dans un nom d'acteur ou de réalisateur casse un combo).
  - **Pays** : **un seul pays** = le premier listé dans `origin_country`.
  - **Genres** : **les 2 premiers genres** seulement.
  - **Casting** : **les 3 premiers rôles**.
  - **Réalisation** (tous les réalisateurs), **Durée**, **Visa FR** (`TP`, `-12`, `-16`, `-18` ou aucun — jamais `TP` par défaut), **Langue originale**, **Affiche 2:3** (`include_image_language=fr,null` prioritaire), **Accroche (`tagline`) FR**, **Clé YouTube bande-annonce FR**.
  - **Combinaison de sortie** : nombre de salles en semaine 1 (saisi par Thibaut en Phase 1 ; `api-cinema` en Phase 2), figé ensuite.
  - **Semaine d'exploitation (`S1`, `S2`, ...)** : `S1` = semaine de sortie officielle.
- **Phase 1 — Manuelle des playtests (M§2.5 ✅ 04/12)** :
  - **Pool** : **40 à 60 films** actifs (ceux en salle + sorties de la semaine).
  - **Entrée** : Thibaut fournit l'ID TMDB (et écarte les non-films à la main), attribue la rareté selon les quotas du M§3.2, saisit la combinaison de sortie S1, et le Score Critique si `MDBList` n'est pas branché.
  - **Mercredi** : saisie depuis le box-office hebdo publié des **entrées de la semaine**, du **rang** (qui fait foi pour le Top 20 et les montées de rareté) et du **nombre de salles**.
  - **Statuts à tout moment** : Thibaut marque `ARCHIVED` (pour maintenir le pool à 40–60 films) ou `SORTIE REPORTÉE` + nouvelle date (qui met à jour la date de l'étiquette orange sans sticker `REPORTÉ`, M§2.2).
  - **Score & mesure** : `game_configs` sélectionne `weekly_metric = "entrees"` (paliers M§2.5) en Phase 1, puis bascule sur `"seances"` (paliers M§9.1) en Phase 2 sans changement de code ni de schéma.
- **Statuts & transitions (M§2.2 + décision 03/12)** :
  - `EN SALLE MERCREDI PROCHAIN` : droppable (slot nouveauté) et alignable pour sa semaine de sortie.
  - `EN SALLE` : droppable et alignable.
  - `SORTIE REPORTÉE` : non droppable, ne marque rien cette semaine ; alerte avant le verrouillage s'il est aligné. Sur le boîtier 3D : **seule la date sur l'étiquette orange avant-sortie est mise à jour** (jamais de sticker `REPORTÉ` ni d'étiquette barrée).
  - `ARCHIVED` : non droppable, non alignable, garde 100 % de ses métadonnées et sa jaquette dans la Vidéothèque.
- **Heure de Paris (`Europe/Paris`)** obligatoire pour toutes les dates et bascules.

---

## 4. User Stories & livrables

### Phase 1 — Manuelle (Playtests · À faire maintenant)

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E1-M1** | Fournir la **clé API TMDB** dans `.env` (et clé `MDBList` optionnelle si disponible) | **Thibaut** | 🔴 **Requis dès Sprint 0/1** | Clé TMDB fonctionnelle pour requêter `/movie/{id}`, `credits`, `release_dates`, `images`, `videos`. |
| **E1-M2** | Schéma PostgreSQL unifié (commun Phases 1 & 2) + migrations Alembic réversibles : `films` (traits figés JSON + champs indexés, statut, rareté + historique, combinaison S1), `film_weekly_stats` (semaine, `entrees`, `seances`, `salles`, `rank`, `source`), `film_career_stats`, `admin_audit_logs` (qui, quand, champ, ancienne/nouvelle valeur) ; archivage des modèles Shorts legacy | **Antigravity** | ⏳ **À faire (Sprint 1)** | Zéro `DROP` destructif ; mêmes tables/colonnes prêtes pour `entrees` (Phase 1) et `seances` (Phase 2). |
| **E1-M3** | Service d'import d'un film par **identifiant TMDB** (unitaire ou liste d'IDs) + enrichissement `MDBList` optionnel si clé présente | **Antigravity** | ⏳ **À faire (Sprint 1)** | Remplit automatiquement et fige 100 % des traits M§2.3 (affiche FR prioritaire, 2 genres, 1er pays, 3 acteurs, tous les réalisateurs, visa FR sans `TP` par défaut, accroche FR, BA YouTube). Impossible d'éditer les noms d'acteurs/réals librement en saisie courante. |
| **E1-M4** | Back-office du pool (`/admin/pool`) + import tableur (CSV/TSV) pour la saisie rapide de Thibaut : entrée d'un film (ID TMDB → aperçu traits → rareté + salles S1 + Score Critique), tableau de saisie du mercredi (entrées, rang, salles pour tous les films actifs), bascules `ARCHIVED` / `SORTIE REPORTÉE` + nouvelle date, suivi de la taille du pool (cible 40–60) | **Antigravity** | ⏳ **À faire (Sprint 1)** | Saisie hebdo fluide (grille ou import CSV), validation explicite avant publication Tape Report, chronométrage / horodatage de session pour mesurer le temps de saisie ([EPIC-09](./EPIC-09-onboarding-quetes-vitrine-playtests.md)). |
| **E1-M5** | **Journal d'audit** complet de chaque saisie/correction (`qui`, `quand`, `ancienne valeur`, `nouvelle valeur`) + lien de relance du calcul Tape Report après correction post-publication | **Antigravity** | ⏳ **À faire (Sprint 1)** | Toute modification après publication est tracée, compteur de corrections exposé pour [EPIC-09](./EPIC-09-onboarding-quetes-vitrine-playtests.md), relance propre du Tape Report ([EPIC-05](./EPIC-05-tape-report-hebdomadaire.md)). |

### Phase 2 — Automatique (Après validation du plaisir de jeu en playtests)

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E1-A1** | Rédiger `design/pivot-boxoffice/RAPPORT_DONNEES_P0.md` : source Top 20 FR sans CBO (et plan B rang par séances), couverture `api-cinema.com` sur petites salles, critères TMDB exacts du filtre non-films | **Antigravity** | ⏳ **Post-playtest** | Rapport structuré présenté à Thibaut avant d'activer l'automatisation. |
| **E1-A2** | Valider les critères de filtre non-films, la formule du signal d'attente (BA VF/VOST/teaser + popularité TMDB) et les seuils absolus Legendary/Mythic/Iconic | **Claude Code** + **Thibaut** | ⏳ **Post-playtest** | Règles consignées dans `MANIFESTE_GAME_DESIGN.md` §2.1 & §3.2. |
| **E1-A3** | Pipeline d'ingestion hebdo automatique (TMDB J-7/J-8 selon config, filtre non-films, MDBList, `youtube_client.py` vues BA FR, calcul rareté par vague avec trace du rang d'attente) | **Antigravity** | ⏳ **Post-playtest** | Une vague hebdo complète entre automatiquement dans les mêmes tables que la Phase 1. |
| **E1-A4** | Job quotidien de relevé des séances (`api-cinema.com`, mercredi→mardi, avant-premières exclues), combinaison S1 auto, détection changement date TMDB (`SORTIE REPORTÉE`), archivage auto `< 80 séances` | **Antigravity** | ⏳ **Post-playtest** | Bascule `weekly_metric = "seances"` dans `game_configs` sans aucune modification du moteur de jeu. |
| **E1-A5** | Revue juridique licence TMDB (usage commercial) & droits d'affichage des affiches | **Thibaut** | 🔴 **Avant lancement public** | Avis juridique validé avant ouverture publique / monétisation (ne bloque pas les playtests privés). |

---

## 5. Exigences techniques, données & configurabilité

- **Paramètres obligatoires dans `game_configs` (sans livrer de code)** :
  - `weekly_metric`: `"entrees"` (Phase 1) ou `"seances"` (Phase 2).
  - Moment d'injection des nouveautés (`tuesday_1701` vs `wednesday_1500`) et fenêtre J-7 / J-8.
  - Seuil d'archivage auto (`80` séances en Phase 2), durée minimum (`60` min), quotas de rareté & seuils absolus Legendary/Mythic/Iconic.
- **Pérennité du schéma** : `film_weekly_stats` stocke dès la Phase 1 les colonnes `entrees`, `seances`, `salles`, `rank`, `critic_score_snapshot`, `source` (`manual` / `csv` / `api_cinema` / `auto`), afin que la transition vers la Phase 2 soit un simple changement de producteur de données et de flag `game_configs`.

---

## 6. Points ouverts & décisions attendues

| Sujet | Horizon | Porteur |
|---|---|---|
| **Fourniture clé API TMDB** (et clé MDBList optionnelle) | 🔴 **Immédiat (Phase 1)** | **Thibaut** |
| **Application des quotas de rareté M§3.2** sur le pool initial de 40–60 films (et sur des vagues manuelles plus petites que 20 films) | 🟠 **Avant 1er playtest** | **Thibaut** + **Claude Code** |
| **Saisie optionnelle de `S-1` au démarrage du playtest** : pour la toute première semaine, Thibaut saisit-il les entrées de la semaine précédente des films déjà en salle (pour que `prolongation` et `echo` fonctionnent dès S1), ou restent-ils sans effet la semaine 1 ? | 🟠 **Avant 1er playtest** | **Thibaut** + **Claude Code** |
| Source Top 20 FR sans CBO, couverture `api-cinema.com`, filtre non-films, signal d'attente | 🟠 **Avant automatisation (Phase 2)** | **Antigravity** + **Claude Code** + **Thibaut** |
| Licence TMDB & droits des affiches | 🔴 **Avant lancement public** | **Thibaut** |

---

## 7. Définition de fini (DoD)

- **DoD Phase 1 (Playtests)** : Thibaut importe 40–60 films par ID TMDB (traits figés auto), attribue leurs raretés/combinaisons S1, saisit les entrées/rang/salles du mercredi dans le back-office (ou via CSV), déclenche la publication, et chaque modification est auditée et rejouable.
- **DoD Phase 2 (Automatique)** : `RAPPORT_DONNEES_P0.md` validé, ingestion hebdo auto (~200 films), relevé quotidien `api-cinema.com` et bascule `weekly_metric = "seances"` opérationnels sans toucher au moteur de jeu.
