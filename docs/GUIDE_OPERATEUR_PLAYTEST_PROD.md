# Guide Opérateur — Mise en PROD & Playtest #1 (**FilmIsland**)

> **Objectif :** Lancer le **Playtest #1 en production dès le mercredi 9 décembre 2026** et piloter sereinement toute la boucle hebdomadaire (Phase 1 manuelle) sans jamais avoir à toucher au code ni à la base SQL.
> **Périmètre :** Console d'admin `/admin/pool` (8 onglets), écrans joueurs Playtest (`/open`, `/lab/programme`, `/lab/tape-report`), barèmes à chaud (`game_config`) et métriques `M§20`.

---

## 1. Vue d'ensemble d'une semaine type (Mercredi → Mercredi)

```mermaid
flowchart LR
    A["MERCREDI J0<br/>Lancement / Ouverture<br/>Pool 40–60 films prêt"] --> B["JEU → MAR 16h59<br/>Les joueurs ouvrent<br/>des packs (/open) &<br/>préparent leur<br/>Prochaine programmation<br/>(/lab/programme)"]
    B --> C["MARDI 17h00<br/>🔒 Verrouillage<br/>Admin Onglet 6<br/>Gel des 5 cassettes<br/>Brouillard levé 17h01"]
    C --> D["MERCREDI MATIN<br/>Saisie Box-Office<br/>Admin Onglet 3 ou 4<br/>(entrées, rang, salles)<br/>Reste en STAGED"]
    D --> E["MERCREDI ~14h30<br/>👁 Prévisualisation<br/>Admin Onglet 6<br/>Vérif scores, montées,<br/>films manquants"]
    E --> F["MERCREDI 15h00<br/>🚀 Valider & Publier<br/>Admin Onglet 6<br/>Scores + Dégel + Push<br/>(/lab/tape-report)"]
    F --> G["MERCREDI 15h15<br/>📊 Débrief M§20<br/>Admin Onglet 8<br/>Ajustement barèmes<br/>Admin Onglet 7"]
    G --> A
```

### Calendrier concret du Playtest #1 (lancement mercredi 9 décembre 2026)

| Date | Semaine concernée (`week_key`) | Ce que tu fais | Ce que voient les joueurs |
|---|---|---|---|
| **Mercredi 9 déc.** *(Lancement PROD)* | **`2026-W51`** *(pour mardi prochain)* | Déploiement + vérif pool 40–60 films (`IN_THEATERS` + nouveautés `UPCOMING` du 16 déc.) | Ouvrent des packs (`/open`), préparent leur **Prochaine programmation** (`/lab/programme`) |
| **Jeu 10 → Mar 15 déc. 16h59** | `2026-W51` | Rien à faire (suivi cool des ouvertures de packs dans Onglet 8) | Composent leurs 5 salles `1..5`, testent des combos |
| **Mardi 15 déc. 17h00** | **`2026-W51`** | **Onglet 6 → 🔒 Verrouiller la programmation** (`2026-W51`) | Leur sélection passe en **Programmation en cours** (🔒 verrouillée, 0 chiffre exposé). Le brouillon `2026-W52` s'ouvre. |
| **Mercredi 16 déc. (matin/midi)** | `2026-W51` | *Note :* la semaine `2026-W51` commence le 16 déc. et sera scorée le **mercredi 23 déc. à 15h00** ! | Jouent normalement pour préparer `2026-W52` (nouveautés injectées dans le pool) |
| **Mercredi 23 déc. 14h–15h** | **`2026-W51`** | **Onglet 3** (saisie entrées/rang/salles) → **Onglet 6** (👁 *Prévisualiser* → 🚀 *Valider & Publier*) | Reçoivent la notif et lisent leur **Tape Report** détaillé sur `/lab/tape-report/2026-W51` ! |

> **Astuce Playtest accéléré :** Si tu veux que le **premier Tape Report tombe dès le mercredi 16 décembre** (sur la semaine qui démarre le 9 déc., `2026-W50`), tu peux verrouiller manuellement **`2026-W50`** mercredi 9 déc. soir ou jeudi 10 déc. dans l'onglet 6 (avec des joueurs qui composent sur `2026-W50` dès l'ouverture). Sinon, en calendrier cinéma réel strict, la 1re semaine jouée verrouille **mardi 15 déc. à 17h00** et score **mercredi 23 déc. à 15h00**.

---

## 2. Plan de ta console d'admin (`/admin/pool`)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  FILMISLAND · BACK-OFFICE POOL (PHASE 1 MANUELLE)         ⏱ 04:12  [Reset]   │
│  Pool actif : 48 films  |  En salle: 40 / Mercredi: 8  |  Corrections: 0    │
├──────────┬──────────┬──────────────┬───────────┬─────────┬───────────────────┤
│ 1.Import │ 2.Pool   │ 3.Saisie     │ 4.CSV/TSV │ 5.Audit │ 6.Verrouillage &  │
│   TMDB   │ (40–60)  │   mercredi   │           │         │   Tape Report     │
├──────────┴──────────┴──────────────┴───────────┴─────────┴───────────────────┤
│ 7. Barèmes (Config à chaud, v1→v2…)  │  8. Playtest M§20 (KPIs + Drops)     │
└──────────────────────────────────────┴───────────────────────────────────────┘
```

| Onglet | Quand l'utiliser ? | Ce qu'il fait |
|---|---|---|
| **1. Import TMDB** | 1×/semaine (mardi soir ou mercredi) | Importer les nouveautés par ID TMDB (1 par 1 ou en lot). **Figé automatiquement** : pays, genres, casting top 3, réalisateurs, durée, affiche, bande-annonce, visa, langue. |
| **2. Pool** | 1×/semaine | Filtrer les films, corriger rareté / salles S1 / Score Critique (bouton MDBList), passer en `ARCHIVED` ou `POSTPONED`, supprimer les courts `< 40 min` non possédés. |
| **3. Saisie mercredi** | Mercredi avant 15h00 | Grille rapide `Entrées`, `Rang (1..20)`, `Salles`, `Score Critique` pour la semaine cible. Sauvegarde en **`staged` (invisible des joueurs)**. |
| **4. Import CSV / TSV** | Alternative rapide à l'onglet 3 | Copier-coller direct depuis Google Sheets / Excel (`mode = pool` ou `mode = weekly`). |
| **5. Journal d'audit** | Vérification / contrôle | Historique horodaté de toutes tes modifications, temps de saisie et corrections `POST-PUB`. |
| **6. Verrouillage & Tape Report** | **Mardi 17h00** & **Mercredi 15h00** | **Les 4 boutons critiques** : 🔒 Verrouiller · 👁 Prévisualiser (`staged`) · 🚀 Valider & Publier · ♻️ Recalculer après correction. |
| **7. Barèmes (Config)** | Après débrief playtest | Modifier 100 % des règles sans livrer de code (mesure `entrees`/`seances`, paliers, Top 20, combos, boîtiers, 21 stickers, cadence 3h, `momentDuJour` 17h/22h). Incrémente `config_version`. |
| **8. Playtest M§20** | Mercredi après 15h00 | Tableau de bord des objectifs `M§20`, taux de drop réels vs configurés, ton temps de saisie cumulé et le compteur de corrections. |

---

## 3. Checklist Jour J — Mise en PROD (Mercredi 9 décembre)

### A. Avant de déployer (technique)
- [ ] **Branche propre** : tous les commits validés (Sprint 1 + Sprint 2 + lexique « Ma programmation » + éventuel lot walkout finalisé).
- [ ] **Variables `.env` en PROD vérifiées** :
  - `TMDB_API_KEY` renseignée
  - `MDBLIST_API_KEY` renseignée *(recommandé pour le Score Critique automatique)*
  - `ADMIN_API_BOOTSTRAP_TOKEN` fort et secret (jamais la valeur dev par défaut)
  - `JWT_SECRET_KEY` fort (≥ 32 caractères aléatoires)
  - `FRONTEND_URL` réglé sur ton domaine prod (ex. `https://filmarena.fr`)
  - **`VITE_DISABLE_LAB` NON défini (ou `false`)** au moment du `npm run build` *(indispensable pour que `/lab/programme` et `/lab/tape-report` soient actifs pendant le Playtest #1 !)*
- [ ] **Backup DB** avant migration (`make backup` ou `pg_dump`).
- [ ] **Déploiement & migrations** :
  ```bash
  # 1. Build front
  cd app && npm run build

  # 2. Redémarrer stack + appliquer migration 0011 + seed config
  docker compose -f infra/docker-compose.yml up -d --build
  docker exec mememasters-backend alembic upgrade head
  docker exec mememasters-backend python -m app.db.seed
  ```
- [ ] **Sanity check rapide** :
  - `GET /api/health` → `200 OK`
  - `GET /api/lineup/combos` → `200 OK`
  - Ouvre `https://<ton-domaine>/admin/pool` et connecte-toi avec ton `ADMIN_API_BOOTSTRAP_TOKEN`.

### B. Préparer le pool initial en PROD (15–20 min)
1. Ouvre **`/admin/pool` → Onglet 7 (Barèmes)** :
   - Vérifie que le bouton **« Phase 1 : Entrées »** est actif (`weekly_metric.metric = "entrees"`).
   - Vérifie dans `schedule_and_rules` que `tape_report_publish_mode = "manual"`.
2. Ouvre **Onglet 1 (Import TMDB)** (ou **Onglet 4 CSV/TSV** si tu as déjà ta liste dans un tableur) :
   - Importe tes **40 à 60 films** (films actuellement en salle + sorties nationales du mercredi suivant).
   - Colonnes CSV/TSV acceptées en mode `pool` :
     ```text
     tmdb_id	rarity	release_copies	critic_score	status	week_number
     ```
3. Ouvre **Onglet 2 (Pool)** :
   - Clique **« Enrichir Score Critique (MDBList) »** pour remplir automatiquement les notes manquantes.
   - Vérifie le bandeau en haut : **Pool actif entre 40 et 60 films**, au moins quelques films en statut `UPCOMING` (`EN SALLE MERCREDI PROCHAIN`) pour le slot nouveauté, et des films répartis sur les raretés (`common` → `iconic`).
   - Passe en `ARCHIVED` tout film qui n'est plus en salle (ou supprime les erreurs d'import non possédées).
4. **Envoie les 3 liens clés à tes playtesteurs** :
   - Ouvrir des packs : `https://<ton-domaine>/open`
   - Composer / voir sa programmation : `https://<ton-domaine>/lab/programme` *(alias `/playtest`)*
   - Lire le Tape Report du mercredi : `https://<ton-domaine>/lab/tape-report`

---

## 4. Routine hebdomadaire pas-à-pas

### Étape A — Mardi à 17h00 : Verrouillage de la semaine (`~1 min`)

```mermaid
sequenceDiagram
    participant T as Thibaut (/admin/pool)
    participant B as Backend FilmIsland
    participant J as Joueurs
    T->>B: Onglet 6 → 🔒 Verrouiller la programmation (week_key)
    B->>B: Transaction atomique :<br/>1. Fige instantané JSON des 5 salles<br/>2. Reconduit auto les absents de S-1<br/>3. Gèle les 5 exemplaires (anti-échange/recyclage)<br/>4. Calcule les % d'alignement
    B-->>T: Résumé : X programmations verrouillées, Y reconduites auto
    Note over B,J: 17h01 : Brouillard levé (% aligné visible, 0 chiffre de box-office)
```

1. Va sur **`/admin/pool` → Onglet 6 (Verrouillage & Tape Report)**.
2. Vérifie que **Semaine cible** correspond bien à la semaine qui démarre le lendemain mercredi (ex. `2026-W51`).
3. Laisse décoché *« Lever le brouillard immédiatement »* (il se lèvera automatiquement à **17h01**, 1 minute après).
4. Clique **« 🔒 Verrouiller la programmation (Mardi 17h00) »**.
5. Vérifie le bandeau vert : nombre de programmations verrouillées, reconduites auto, cassettes gelées.
6. *(Optionnel mardi 17h01)* : dans **Onglet 1 / Onglet 2**, importe les nouveautés de la semaine suivante (`UPCOMING`) pour que les joueurs aient 7 jours pleins pour les dropper avant le prochain mardi !

---

### Étape B — Mercredi matin/midi : Saisie du box-office (`~10–15 min`)

1. Clique **« Reset chrono »** en haut à droite de `/admin/pool` *(important : cela mesure ton vrai temps de saisie pour l'onglet 8 Playtest M§20 !)*.
2. Va dans **Onglet 3 (Saisie mercredi)** — ou **Onglet 4 (Import CSV/TSV)** si tu préfères coller depuis un tableur :
   - Colonnes CSV/TSV en mode `weekly` :
     ```text
     tmdb_id	entrees	rank	salles	critic_score
     ```
   - Vérifie bien le champ **Semaine** (celle qui vient de s'achever mardi soir, ex. `2026-W51`).
   - Saisis `Entrées`, `Rang` (`1` à `20` pour le Top 20 du box-office ; vide au-delà) et `Salles`.
   - Clique **« Enregistrer la saisie (staged) »**.
   - **Rien n'est encore visible des joueurs** : tout est strictement étanche.
3. Va dans **Onglet 2 (Pool)** :
   - Passe en statut **`ARCHIVED`** les films qui quittent les salles (pour garder ton pool autour de 40–60 films). Ils recevront automatiquement le sticker décoratif **`DERNIÈRE SÉANCE {date}`** et leurs stats de carrière au moment de la publication.
   - Passe en **`POSTPONED`** (`SORTIE REPORTÉE`) tout film dont la sortie a été décalée.

---

### Étape C — Mercredi ~14h30 : Prévisualisation `staged` (`~3 min`)

1. Va dans **Onglet 6 (Verrouillage & Tape Report)** avec la même `week_key`.
2. Clique **« 👁 Prévisualiser en staged »**.
3. **Contrôle les 4 points suivants avant de publier :**
   - [ ] **Alerte films manquants** : aucun film programmé par un joueur n'est oublié par erreur (un film absent du Top 20 qui a fait `< 30 000` entrées prend normalement le plancher 60 jetons, mais vérifie qu'un gros film n'a pas été oublié).
   - [ ] **Tableau des scores simulés** : les ordres de grandeur `Jetons × Multi` sont cohérents (pas de faute de frappe du type `4500000` au lieu de `450000` !).
   - [ ] **Montées de rareté prévues** : vérifie la liste `Top 20 → Rare`, `Top 10 → Epic`, `Top 3 → Legendary` et le nombre d'échanges ouverts qui seront annulés.
   - [ ] **Films `ARCHIVED`** : vérifie la liste des films qui vont recevoir `DERNIÈRE SÉANCE`.

---

### Étape D — Mercredi 15h00 : Publication atomique (`1 clic`)

1. Toujours dans **Onglet 6**, clique **« 🚀 Valider & Publier le Tape Report »**.
2. Ce que le serveur exécute en une seule transaction atomique :
   - Publie les chiffres de la semaine (`is_published = true`).
   - Calcule et fige tous les scores + percentiles Box-Office Hebdo (hors reconduites auto).
   - **Dégèle** les 5 cassettes de chaque joueur *(sauf celles déjà verrouillées pour la semaine suivante)*.
   - Applique les **montées de rareté** + sticker décoratif **`UPGRADED — was X`** + annule les échanges ouverts sur ces films.
   - Pose **`DERNIÈRE SÉANCE {date}`** et met à jour les stats de carrière des films `ARCHIVED`.
   - Envoie **1 seule notification + 1 push** par joueur scoré.
   - Calcule et enregistre les **métriques Playtest M§20** de la semaine.
3. *(Sécurité)* Le bouton est **100 % idempotent** : un double-clic ne créera jamais de double push ni de double récompense.

---

### Étape E — Mercredi 15h15 : Débrief & équilibrage à chaud (`~5 min`)

1. Ouvre **Onglet 8 (Playtest M§20)** :
   - Regarde les 6 indicateurs `M§20` face à leurs cibles (part combos `33–50 %`, petit film `≥ 70 %`, `p90/p10 ≤ 2,0`, combo max `< 35 %`, reconduits `< 20 %`, écart actif/occasionnel `< 30 pts`).
   - Contrôle les **taux de drop réels vs configurés** (raretés, boîtiers, % de packs avec ≥ 1 sticker bonus).
   - Note ton **temps de saisie cumulé** et le **nombre de corrections post-publication** (ce qui guidera l'automatisation Phase 2).
2. Si un barème mérite un ajustement pour la semaine suivante (ex. un palier d'entrées ou la valeur d'un combo), modifie-le directement dans **Onglet 7 (Barèmes)** : la nouvelle `config_version` (`v2`, `v3`…) s'applique immédiatement sans redéploiement.

---

## 5. Plan B — Si tu repères une erreur de saisie APRÈS publication

Pas de panique, tout est prévu et tracé (E5-S3) :

```mermaid
flowchart LR
    A["Erreur détectée<br/>après 15h00"] --> B["Onglet 3<br/>Corriger entrées / rang / salles<br/>& Enregistrer"]
    B --> C["Onglet 6<br/>Saisir le motif +<br/>♻️ Recalculer après correction"]
    C --> D["Résultat automatique :<br/>• Scores & rangs recalculés<br/>• Joueurs impactés notifiés<br/>• Aucune rétrogradation de rareté<br/>• Compteur corrections +1"]
```

1. Va dans **Onglet 3 (Saisie mercredi)**, sélectionne la semaine publiée et corrige le ou les chiffres erronés, puis enregistre. *(Le journal d'audit marque automatiquement `POST-PUB`.)*
2. Va dans **Onglet 6 (Verrouillage & Tape Report)**, renseigne un court motif (ex. *« Correction entrées film X »*) et clique **« ♻️ Recalculer après correction (sans rétrogradation) »**.
3. **Règles garanties :**
   - Tous les scores sont recalculés proprement depuis l'instantané figé au verrouillage.
   - Chaque joueur dont le score ou le rang change reçoit automatiquement une notification avec l'ancien et le nouveau score.
   - **Une cassette ne rétrograde jamais** (si un rang corrigé redescend hors Top 20, la rareté reste acquise ; si un rang corrigé monte dans un palier supérieur, la montée est appliquée).

---

## 6. Rappel rapide — Ce qui change au passage en Phase 2 (automatique)

Quand les playtests auront validé le fun et qu'on livrera la Phase 2 (Sprint 6) :
- Dans **Onglet 7 (Barèmes)**, tu cliqueras simplement **« Phase 2 : Séances »** (`weekly_metric.metric = "seances"`) et passeras `tape_report_publish_mode` de `"manual"` à `"auto"`.
- Les textes des stickers `prime_time` et `prolongation` ainsi que le moteur de score basculeront automatiquement sur les **paliers de séances** (`M§9.1`), sans modifier une ligne de code.
