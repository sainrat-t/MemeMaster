# Rapport Données P0 — Pipeline Automatique Phase 2 (`EPIC-01 · E1-A1`)

| Champ | Valeur |
|---|---|
| **Date** | 8 décembre 2026 *(mis à jour avec sondages live 4/4 APIs)* |
| **Auteur** | Google Antigravity (Lead Tech & Data Pipeline) |
| **Statut** | ✅ **Validé par Thibaut le 08/12/2026 (`D1`–`D5` actées) — GO implémentation Étape 2** |
| **Références** | [`EPIC-01`](../../docs/epics/EPIC-01-pool-films-pipeline-donnees.md) (`E1-A1` à `E1-A4`) · [`EPIC-05`](../../docs/epics/EPIC-05-tape-report-hebdomadaire.md) (`E5-S7`) · [`MANIFESTE_GAME_DESIGN.md`](../../docs/MANIFESTE_GAME_DESIGN.md) (§2.1–§2.5, §3.2, §10.2, §14, §19, §20) · [`SPEC_V1.md`](../../docs/SPEC_V1.md) (§5.1, §5.2, §5.6, §6) |
| **Tests empiriques réalisés (4/4 APIs en live)** | **TMDB** (5 vraies semaines FR `18/11`→`16/12/2026`, 84 films bruts) · **MDBList** (12/12 films `200 OK`) · **YouTube Data API v3** (109/111 BA FR récupérées en **3 unités quota**) · **`api-cinema.com`** (15/15 requêtes `200 OK`, 2 003 cinémas FR, 10 films testés du blockbuster au film 1 salle) |

---

## 0. État des clés API dans `.env`

Audit vérifié le 08/12/2026 (aucune valeur affichée ni loguée) :

| Variable `.env` | État | Position dans `.env` | Résultat du test live |
|---|---|---|---|
| `TMDB_API_KEY` | ✅ **Renseignée** | Ligne 75 | `200 OK` — 5 semaines FR sondées (84 films). |
| `MDBLIST_API_KEY` | ✅ **Renseignée** | Ligne 79 | `200 OK` — 12/12 films sondés. |
| `API_CINEMA_KEY` | ✅ **Renseignée** | Ligne 82 | `200 OK` — 15/15 requêtes (85/100 req/sem restantes sur le quota gratuit). |
| `YOUTUBE_API_KEY` | ✅ **Renseignée** ⚠️ **doublon** | Ligne 48 *(vide)* + Ligne 83 *(renseignée)* | `200 OK` — 109/111 vidéos FR récupérées en 3 unités quota. **Attention : supprimer la ligne 48 vide** (`YOUTUBE_API_KEY=`) pour éviter toute ambiguïté selon le parseur `.env`. |

---

## 1. Source du Top 20 hebdo France sans CBO & validation technique du Plan B

### 1.1 État des lieux des sources tierces sans licence CBO

En France, la semaine cinématographique court du **mercredi au mardi soir**. Le jeu vise un **Tape Report automatique le mercredi à 15h00 (`Europe/Paris`)** (`M§0.2`, `M§15`, `SPEC §5.2`).

| Source | Type d'accès | Heure de dispo réelle (semaine écoulée Mer→Mar) | Problèmes juridiques / CGU | Verdict pour Mercredi 15h00 auto |
|---|---|---|---|---|
| **CBO Box-Office** | Licence pro payante (flux XML/CSV/SQL) | Mercredi fin d'après-midi / jeudi matin (le mercredi 14h ne publie que les **1res séances Paris** des nouveautés, pas le hebdo France) | Hors périmètre (`OUT` dans `EPIC-01`) | ❌ Hors périmètre + trop tardif pour 15h00 |
| **CNC / `data.gouv.fr`** | Open Data gratuit (`.xlsx` / `.csv`) | **Mensuel** (début de mois suivant) et bilans annuels ; aucune API temps réel hebdo film par film | ✅ Libre (Licence Ouverte) | ❌ Fréquence incompatible |
| **AlloCiné** | Site grand public (pas d'API publique) | Mercredi après-midi / jeudi selon les semaines | ❌ **CGU interdisant formellement le scraping**, protections anti-bot, droit sui generis des bases de données | ❌ Bloquant juridiquement & fragile |
| **JP Box-Office** | Site spécialisé (pas d'API publique) | Consolidé entre mercredi soir et jeudi | ❌ Scraping non autorisé, disponibilité post-15h00 | ❌ Incompatible SLA 15h00 & CGU |
| **Box Office Mojo / The Numbers** | Pas d'API gratuite (The Numbers Pro payant) | Souvent **lundi/mardi** pour le week-end (Ven→Dim) en USD, décalé et incomplet sur le Mer→Mar France en entrées | ❌ Pas de semaine Mer→Mar officielle en entrées | ❌ Inadapté au marché FR |

**Conclusion nette :** il n'existe **aucune API légale, gratuite et disponible avant mercredi 15h00** fournissant le Top 20 officiel des entrées France de la semaine mercredi→mardi close la veille au soir.

### 1.2 Validation technique du Plan B : Top 20 calculé sur les séances programmées (`api-cinema.com`)

**Le Plan B mentionné dans `M§20` et `SPEC §5.1` est techniquement validé en live et recommandé comme mode par défaut en Phase 2 automatique.**

**Fonctionnement :**
- Chaque jour (du mercredi au mardi), le job E1-A4 relève les séances programmées en France sur `api-cinema.com` (hors avant-premières et hors séances supprimées `removedAt != null`) et cumule `seances` et `salles` (cinémas distincts `cinemaId`) sur les 7 jours officiels (`mercredi 00:00` → `mardi 23:59`, `Europe/Paris`).
- Dès le **mercredi 02h00 (`Europe/Paris`)**, les 7 journées sont closes : le pipeline classe tous les films actifs par `seances DESC` (départage déterministe : `salles DESC`, puis `tmdb_id ASC`) et attribue `rank = 1..N`. Les 20 premiers forment le **Top 20** de la semaine.
- Le pré-calcul du Tape Report tourne avant 15h00 (ex. mercredi 10h00), avec **5 heures de marge** pour alerte/contrôle admin avant la publication atomique de **15h00 pile**.

**Avantages techniques & produit :**
1. **Fiabilité 100 % sur le SLA mercredi 15h00** : zéro dépendance à un éditeur tiers.
2. **Propreté juridique totale** : zéro scraping, zéro contournement de CGU.
3. **Cohérence interne avec `weekly_metric = "seances"`** : en Phase 2, les jetons de base (`M§9.1`) reposent déjà sur les séances ; le Top 20 « séances » rend le scoring 100 % cohérent et auditable.
4. **Haute corrélation confirmée en live** : sur notre relevé du mardi `08/12/2026`, *Astérix : Le Royaume de Nubie* (2 086 séances/j), *Hunger Games* (1 925/j en S3), *Claude* (1 269/j) et *Violent Night 2* (734/j) reproduisent exactement la hiérarchie réelle des salles françaises. Les écarts vs les entrées brutes se limitent aux films à taux de remplissage exceptionnel par séance (vacances scolaires, anime) et au bas du Top 20 (#15–#20).

**Architecture proposée (réversible sans code) :**
- Paramètre `top20_rank_source` dans `game_configs["schedule_and_rules"]` : `"manual"` (Phase 1 playtests) | `"seances"` (Phase 2 auto), avec surcharge manuelle auditée toujours possible dans `/admin/pool` avant 15h00.

> ⚠️ **Point UX/Lexique à confirmer avec Claude Code (hors périmètre Antigravity) :** en Phase 2 sur Plan B, faut-il garder le libellé « Top 20 du box-office » ou préciser dans les règles / info-bulle « classé par nombre de séances en France » ?

---

## 2. Couverture RÉELLE d'`api-cinema.com` sur les petites salles & impact sur `< 80 séances`

### 2.1 Résultats du test live (`2026-12-08`, 15 requêtes `200 OK`)

Le sondage réel sur `https://api.api-cinema.com/v1/` **lève totalement l'inquiétude P0 sur la couverture des petites salles** :

- **Parc cinémas France indexé :** **`2 003` cinémas actifs** (`GET /v1/cinemas?country=FR` → `meta.total = 2003`, soit ~97 % des ~2 060 établissements actifs recensés par le CNC !).
- **Identifiant officiel CNC & label Art et Essai natifs :** chaque cinéma porte son `cncId` officiel (ex. `id: "cnc_33791"`), son nombre d'écrans (`screens`), de fauteuils (`seats`), son fuseau (`timezone: "Europe/Paris"`) et un booléen natif **`artEtEssai: true/false`** !
- **Vérification directe de cinémas indépendants / Art & Essai :**
  - Réseau **Utopia** : **8 cinémas** indexés (`Utopia Manutention 1` Avignon `cnc_33791`, `artEtEssai: true`, programme vérifié le jour même à 04h43 UTC).
  - **Christine Cinéma Club** (petit cinéma indépendant Art & Essai, Paris 6e) : **présent** (`cnc_883`).
- **Volume national quotidien mesuré :** **`21 666` séances sur la seule journée du mardi 08/12/2026** (`GET /v1/showtimes?country=FR&from=2026-12-08&to=2026-12-08` → `meta.total = 21666`), soit **~151 600 séances/semaine** — quasiment identique à l'hypothèse de **~160 000 séances/semaine** du modèle de Claude Code ([`NOTE_PIVOT_GAME_DESIGN.md`](NOTE_PIVOT_GAME_DESIGN.md)) !

### 2.2 Test live sur 10 films de toutes tailles (mardi `2026-12-08`)

**Taux de matching natif par `tmdb_id` sur les films en salle : `9 / 9` (100 %) !**

| Film testé (vague) | Profil | `tmdb_id` | Séances sur 1 jour (`08/12`) | Projection hebdo (`×7`) | Cinémas distincts (page 1 / total) | Statut vs seuil `< 80` |
|---|---|---|---|---|---|---|
| *Astérix : Le Royaume de Nubie* (`02/12`) | Blockbuster FR (S1) | `1084728` | **2 086** | ~14 600 | 49+ (paginé) | ✅ Actif |
| *Hunger Games* (`18/11`) | Blockbuster US (S3) | `1300968` | **1 925** | ~13 500 | 46+ (paginé) | ✅ Actif |
| *Claude* (`02/12`) | Comédie FR (S1) | `1568223` | **1 269** | ~8 900 | 47+ (paginé) | ✅ Actif |
| *Violent Night 2* (`02/12`) | Film US (S1) | `1078446` | **734** | ~5 140 | 47+ (paginé) | ✅ Actif |
| *Un peu avant minuit* (`02/12`) | Film d'auteur FR (S1) | `1480672` | **254** | ~1 780 | 44+ (paginé) | ✅ Actif |
| *Du fioul dans les artères* (`02/12`) | Indé FR < 100 copies (S1) | `1084814` | **192** | ~1 340 | 41+ (paginé) | ✅ Actif |
| *Le Lièvre* (`02/12`) | Petit indé FR (S1) | `1380469` | **29** | **~203** | **18 cinémas** (complet) | ✅ **Reste actif (> 80) !** |
| *Opération Tramway* (`02/12`) | Doc confidentiel (S1) | `1767143` | **3** | ~21 | **3 cinémas** (complet) | 🗄️ Archivage logique (< 80) |
| *Aisha ne peut plus s'envoler* (`02/12`) | Micro-sortie (S1) | `1337148` | **1** | ~7 | **1 cinéma** (complet) | 🗄️ Archivage logique (< 80) |
| *Wildwood* (`09/12`, J-1) | `UPCOMING` (test AP) | `791523` | **0** | — | 0 | ✅ Zéro AP le 08/12 |

**Enseignements clés pour le seuil `< 80 séances` (`M§2.1`) :**
- **Le seuil de `80` séances/semaine est empiriquement validé :** même un petit film indépendant sur **18 salles** (*Le Lièvre*) fait ~203 séances/semaine et reste dans le pool ; seules les sorties ultra-confidentielles (1 à 5 salles) ou les fins de carrière passent sous 80 séances.
- **Champs critiques découverts dans le JSON réel `/v1/showtimes` :**
  - `removedAt` : **filtrer impérativement `removedAt is None`** pour ne pas compter les séances annulées/retirées.
  - `startsAt` : heure locale du cinéma (`2026-12-08T14:30:00`) ; **exclure toute séance dont la date locale `Europe/Paris` est `< film.effective_release_date`** (avant-premières exclues) ou hors `[mercredi, mardi]`.
  - `movie.tmdbId` et `movie.titleSource` (`"tmdb"` vs `"raw"`) : matcher d'abord sur `tmdbId`, puis fallback normalisé `(titre + année)` si `tmdbId` est `null`.
- **Garde-fou en S1 :** un film `IN_THEATERS` en `S1` qui renvoie `0` séance sur toute la semaine lève une **alerte `/admin/pool`** (`matching_check_required`) au lieu d'être archivé silencieusement (protège contre un retard de rapprochement `tmdbId` ou un report non reflété sur TMDB).

### 2.3 Pagination réelle (`limit=50` max) & budget requêtes `api-cinema.com`

Le test live a révélé deux contraintes d'API exactes (headers & `meta`) :
- **Plafond de pagination réel : `limit = 50` maximum** (même quand `limit=100` est demandé, l'API renvoie 50 éléments et `meta.nextCursor`), avec un rate-limit de **60 req/min** (`x-ratelimit-limit: 60`) et un quota hebdomadaire (`x-weekly-quota-limit`).
- **Tarification :** Gratuit (`100 req/sem`, non commercial) · Starter (`19 €/mois`, `1 000 req/sem`) · **Pro (`49 €/mois`, `10 000 req/sem`)** · Business (`199 €/mois`, `100 000 req/sem`).

**Stratégie de collecte recommandée (E1-A4) :**
- **Collecte globale France jour par jour** (`GET /v1/showtimes?country=FR&from=YYYY-MM-DD&to=YYYY-MM-DD&limit=50` avec `cursor`) :
  - `21 666` séances/jour ÷ `50` = **~434 requêtes/jour** ≈ **~3 040 requêtes/semaine** (**30 % du forfait Pro à 49 €/mois**).
  - À 60 req/min (ou plus sur le plan Pro), le relevé quotidien dure **~7–8 minutes** en tâche de fond, **sans aucune explosion par film** même si le pool passe à 250 films, et fournit en un seul passage :
    1. Le total exact de `seances` (hors `removedAt` et hors avant-premières) ;
    2. Le nombre exact de `salles` (`count(distinct cinemaId)`) pour la combinaison S1 (`release_copies`) et le sticker `prime_time` ;
    3. Le matching par `tmdbId` + fallback titre pour les rares films `titleSource == "raw"`.
- *(Note dev/test sur clé gratuite 100 req/sem : prévoir un mode CLI `--per-film-probe` ou `--max-pages` pour ne jamais consommer le quota gratuit lors des tests manuels !)*

---

## 3. Critères TMDB exacts du filtre « non-films » — vérifiés sur 5 vraies semaines FR

### 3.1 Protocole empirique (sonde live TMDB du 08/12/2026)

Requête sur `/discover/movie` (`language=fr-FR`, `region=FR`, `with_release_type=2|3`, `release_date.gte/lte = mercredi`) + détail `/movie/{id}?append_to_response=credits,release_dates,images,videos,keywords` sur **5 mercredis réels consécutifs** (`18/11`, `25/11`, `02/12`, `09/12`, `16/12/2026`) : **84 entrées brutes**.

### 3.2 Cas réels détectés sur TMDB (non-films présents même en `type=3`)

| Cas réel observé sur TMDB | Semaine | `type` FR | `runtime` | `pop` | Signal détecteur exact sur TMDB |
|---|---|---|---|---|---|
| **`La La Land`** (`#313369`) | `09/12` | `3` | 128 m | **27.9** | Sortie FR antérieure le `2017-01-25` (`type=3`) + `note = "10th Anniversary re-release"` + `world = 2016` → **sans filtre, entrait en Rare !** |
| **`Quand la mer monte`** (`#64758`) | `18/11` | `3` | 90 m | 1.1 | Sortie FR antérieure le `2004-10-27` (`type=3`) + `note = "4K Restored Version"` + `world = 2004` |
| **`Arizona Junior`** (`#378`) | `18/11` | `2` | 94 m | 5.0 | `type=2` + sortie FR antérieure `1987-05-27` + `note = "Festival Lumière 2026..."` |
| **`Lilo & Scratch`** (`#1720486`) | `25/11` | `3` | **6 m** | **5.2** | `runtime < 60` + `keyword = "short film"` + `note = "Diffusé avant le film Billie..."` |
| **`Gruffalo, de père en fils`** (`#1782614`) | `25/11` | `3` | **53 m** | 0.6 | `runtime < 60` |
| **`Dernier coup de chapeau pour Capelito`** (`#1862125`) | `18/11` | `3` | **40 m** | 0.3 | `runtime < 60` |
| **`au-dessus du vacarme`** (`#1782916`) | `18/11` | `3` | **24 m** | 0.3 | `runtime < 60` + `note = "Chéries Chéris Paris 2026"` |
| **`Les glaneurs de carton`** (`#1862782`) | `02/12` | `2` | **30 m** | 0.8 | `type=2` + `runtime < 60` + `note = "...festival Traces de Vies 2026..."` |
| **`Terre à l'horizon`** (`#1816495`) | `09/12` | `2` | 98 m | 0.2 | `type=2` + `note = "Christine Cinema Club, Paris"` (mono-salle) |
| **`27 ans et demi`** (`#1256192`) | `02/12` | `3` | 85 m | 1.1 | Genre TMDB `10770` (**Téléfilm / TV Movie**) |
| **`蚵豐村`** (`#611412`) | `18/11` | `3` | 91 m | 0.3 | `world = 2020-06-05` (> 6 ans) sans titre FR |
| 5 autres courts-métrages (`2m` à `52m`) | `18/11`, `02/12` | `2` / `3` | 2–52 m | 0.1–0.2 | `runtime < 60` |

**Faux positifs évités :** les films étrangers sortis dans leur pays d'origine 1 à 3 ans avant leur première sortie nationale FR (*Fais-moi un signe* JP 2024, *Le Dernier Repas* CA 2024, *Peleliu* JP 2025, *3670* KR 2025) n'ont **aucune** entrée antérieure dans `release_dates.FR` et sont tous correctement conservés.

### 3.3 Spécification exacte des 7 règles (proposée pour `E1-A2`)

Requête découverte : `/discover/movie?region=FR&with_release_type=3` sur le mercredi cible (fenêtre `release_window_days_before` configurable `0` ou `1` pour capter une sortie avancée au mardi veille de jour férié sans capter les captations d'opéra du jeudi/dimanche).

| # | Règle | Critère TMDB exact | Catégorie M§2.1 |
|---|---|---|---|
| **R1** | **Sortie nationale salle (`type == 3`)** | Dans `release_dates.FR`, au moins une entrée à la date cible a `type == 3` (*Theatrical*). Exclut `type == 2` pur (festivals, mono-salle) et `type ∈ {1, 4, 5, 6}`. | Séances événementielles / festivals |
| **R2** | **Durée minimale (`>= 60 min`)** | Exclure si `runtime is not None and 0 < runtime < min_runtime_minutes` (défaut `60`). Si `runtime` absent (`None`/`0`) à J-8 : **conserver + flagger `needs_review`** dans `/admin/pool`. | Films < 60 min |
| **R3** | **Aucune sortie salle FR antérieure** | Exclure si `release_dates.FR` contient une entrée `type ∈ {2, 3}` datée de **> 90 jours avant** la date cible. | Reprises & ressorties |
| **R4** | **Exclusion sur `note` FR** | Exclure si `release_dates.FR[].note` matche : `re-?release`, `ressortie`, `restor`, `anniversar`, `festival`, `avant-premi`, `op[eé]ra`, `ballet`, `concert`, `th[eé][aâ]tre`, `com[eé]die-fran`, `r[eé]trospective`, `diffus[eé] avant`, `prolongation`, `cinema club`, `royal opera`, `met opera`, `bolshoi`, `national theatre`. | Reprises, festivals, captations, 1res parties |
| **R5** | **Captations (keywords + titre)** | Exclure si `keywords` contient `{concert film, live concert, opera, ballet, stage play, recorded live, filmed theater, stand-up comedy, short film, music concert, live performance}` **OU** si `title`/`original_title` matche `(metropolitan opera|royal opera|royal ballet|bolshoi ballet|comédie-française|national theatre live|in concert|world tour|live at |live in |live from |ciné-concert)`. | Captations (opéra, ballet, concert, théâtre filmé) |
| **R6** | **Téléfilm (`genre_id == 10770`)** | Exclure si `10770` (*TV Movie*) figure dans `genres`. *(À confirmer en E1-A2.)* | Non-films cinéma |
| **R7** | **Œuvre ancienne sans historique FR** | Exclure si `world_release_date` est antérieure de **> 4 ans (`1 460 j`)** à la date FR cible. | Reprises / patrimoine |

**Bilan vérifié sur les 5 semaines :** `84` bruts → **`68` films retenus (`13,6/sem`)** · `16` exclus (`19,0 %`) · **100 % avec affiche** · **100 % durée ≥ 60 min** · **0 faux positif sur les sorties majeures/moyennes**.

### 3.4 Vérification live MDBList (`12/12` films `200 OK` sur la vague `09/12/2026`)

| Film (`09/12/2026`) | Pays | Score global MDBList | RT | Letterboxd (`/100`) | TMDB (`/100`) | **Score Critique M§2.4 (sources présentes)** |
|---|---|---|---|---|---|---|
| *Wildwood* | US | 89 | 97 | 88 | 84 | **90** (3 sources) |
| *Le Chat Chapeauté* | US | 64 | 50 | 60 | 72 | **61** (3 sources) |
| *Changer l'Eau des Fleurs* | IT/FR | **21** *(faussé)* | `None` | 68 | 45 | **57** (2 sources) |
| *Hot Spot* | PL | 34 | 22 | 44 | 42 | **36** (3 sources) |
| *Everybody Digs Bill Evans* | IE/GB | 46 | 97 | 68 | 60 | **75** (3 sources) |
| *Nina Roza* | CA | 36 | 83 | 70 | 90 | **81** (3 sources) |
| *Viendra la Révolution* | ES/CZ/IR | 55 | 100 | 78 | `None` | **89** (2 sources) |
| *Barça Zou* | FR | **0** *(faussé)* | `None` | 68 | `None` | **68** (1 source) |
| *TROP CHAUD* | CH | 0 | `None` | `None` | `None` | **`None`** (0 source) |
| *Terre à l'horizon* *(exclu R1)* | FR | 0 | `None` | `None` | 100 *(1 vote)* | **100** ⚠️ |

**Conclusion MDBList :** ne jamais lire le champ `score` global de MDBList ; conserver notre moyenne sur `{letterboxd, tomatoes, tmdb}` présents ([`tmdb_service.py`](../../backend/app/services/tmdb_service.py#L325-L361)), en ajoutant un **garde-fou `votes >= 5`** (quand le champ `votes` est présent) et un rafraîchissement du `critic_score_snapshot` juste avant le Tape Report.

---

## 4. Signal d'attente à J-8 (`M§3.2`) — Mesures RÉELLES YouTube FR + TMDB

### 4.1 Ce que le sondage live YouTube (109 vidéos en 3 unités quota) a révélé

1. **Les vues YouTube FR sont indispensables pour corriger le biais anglophone de TMDB :**
   - *Astérix : Le Royaume de Nubie* (`02/12`) n'était que **4e en `tmdb_popularity` (`9.2`)**, mais cumule **`3,91 M` vues BA FR** → passe **#1 de sa vague** (confirmé #1 en salles sur `api-cinema.com` à 2 086 séances/j !).
   - *Changer l'Eau des Fleurs* (`09/12`) avait `tmdb_popularity = 3.9`, mais cumule **`2,81 M` vues BA FR** (Studiocanal / Leïla Bekhti) → passe **#2** de sa vague !
   - *Jupiter* (`18/11`) avait `tmdb_popularity = 2.4`, mais **`2,36 M` vues BA FR** (SND) → passe **#2** !
2. **Inversement, `tmdb_popularity` protège contre les campagnes YouTube FR faibles sur un blockbuster mondial :**
   - *Hunger Games* (`18/11`) ne cumule que `475k` vues sur la chaîne FR de Metropolitan Films (vs `2,36 M` pour *Jupiter*), mais sa `tmdb_popularity = 223.8` (et ses **1 925 séances/j encore en S3** sur `api-cinema.com` !) prouvent son statut de #1 incontestable. Le terme `+ 15 000 × tmdb_popularity` (`+3,36 M`) le maintient légitimement **#1 devant *Jupiter***.
3. **Deux réglages techniques décisifs découverts sur les vraies vidéos FR :**
   - **Durée minimale `≥ 25 s` (et non `45 s`) :** plusieurs distributeurs français (Memento, Pyramide, Side Quest) publient des teasers officiels de **30 à 35 s** qui concentrent 80 à 95 % des vues (*Un peu avant minuit* : 242k vues sur un teaser 35 s ; *Le Lièvre* : 243k sur 31 s ; *Demain, je tombe amoureux* : 176k sur 30 s). Les vrais spots TV publicitaires (*La bola negra* : *Spot 13s*, *Spot 20s*) durent `≤ 20 s` et portent le mot `Spot` dans leur titre.
   - **Statut `privacy_status ∈ {"public", "unlisted"}` :** certaines bandes-annonces officielles de distributeurs (utilisées en campagnes TrueView Ads puis référencées sur TMDB, ex. *Demain, je tombe amoureux* `1Si4fKiHbXU` à 114k vues) sont en **`unlisted`** ; ne rejeter que `"private"`.

### 4.2 Règle d'agrégation & formule calibrées sur les 5 vraies semaines

1. **Collecte YouTube FR (`youtube_client.py`, coût : 1 à 2 unités quota / semaine sur 10 000/jour, zéro `search.list`) :**
   - Extraire depuis TMDB `videos` : `site == "YouTube"`, `iso_639_1 == "fr"`, `type ∈ {"Trailer", "Teaser"}`.
   - Appeler `YouTubeClient.get_videos_batch()` (1 unité / 50 vidéos).
   - Garder `privacy_status ∈ {"public", "unlisted"}` et `duration_sec >= 25`.
   - Exclure par titre (`spot`, `tv spot`, `[suisse]`, `[québec]`, `[canada]`, `extrait`, `clip`, `making of`, `featurette`) s'il reste d'autres vidéos ; préférer `official == True` si au moins une vidéo officielle existe.
   - **`yt_fr_views`** = somme des **`4` vidéos les plus vues** (couvre Teaser VF/VOST + BA officielle VF/VOST sans surcompter 15 vidéos).
2. **Formule du signal d'attente (stockée dans `game_configs["pool_rules"]`) :**
   ```text
   hype_score = yt_fr_views + (tmdb_popularity × 15 000)
   ```
3. **Seuils absolus recalibrés sur les vraies vues YouTube FR (et campagnes TrueView des distributeurs FR) :**
   - **Plancher `Legendary` :** `hype_score >= 500 000` (en dessous, le `#1` d'une semaine creuse reste `Epic`).
   - **Seuil `Mythic` :** `hype_score >= 6 000 000` *(recalibré de 3,5 M → 6 M après mesure live, car les distributeurs FR poussent couramment les grosses BA à 2–4 M vues via YouTube Ads)*.
   - **Seuil `Iconic` :** `hype_score >= 10 000 000` *(recalibré de 8 M → 10 M pour réserver Iconic aux méga-événements annuels type Avengers)*.
   - **Top 2 éligible aux seuils absolus `Mythic`/`Iconic`** (pour ne pas brider *Dune 3* en `Epic` quand il sort face à *Avengers*).

### 4.3 Résultat complet de la calibration sur nos 5 vraies semaines (données live 08/12/2026)

| Semaine | Rang | Film (Pays) | `yt_fr_views` (réel) | `tmdb_pop` | **`hype_score`** | **Rareté attribuée** |
|---|---|---|---|---|---|---|
| **`2026-11-18`** | #1 | *Hunger Games : Lever de soleil...* (US) | 475 419 | 223,8 | **3 832 119** | **Legendary** |
| | #2 | *Jupiter* (FR) | 2 363 404 | 2,4 | **2 398 714** | **Epic** |
| | #3 | *Les Braves (Coward)* (BE) | 198 071 | 9,7 | **343 767** | **Rare** |
| | #4 | *Camembert* (FR) | 167 768 | 3,2 | **216 026** | **Rare** |
| | #5 | *Malika* (FR) | 71 285 | 1,0 | **86 816** | **Uncommon** |
| **`2026-11-25`** | #1 | *Billie, à la croisée des mondes* (US) | 2 560 583 | 70,3 | **3 614 705** | **Legendary** |
| | #2 | *Paper Tiger* (US) | 2 913 038 | 16,1 | **3 154 116** | **Epic** |
| | #3 | *Un bon petit soldat* (FR) | 1 090 313 | 1,7 | **1 115 321** | **Rare** |
| | #4 | *Forty Love* (FR) | 913 658 | 3,0 | **958 926** | **Rare** |
| | #5 | *Demain, je tombe amoureux* (FR) | 307 444 | 2,2 | **340 195** | **Uncommon** |
| **`2026-12-02`** | #1 | *Astérix : Le Royaume de Nubie* (FR) | 3 908 330 | 9,2 | **4 045 941** | **Legendary** |
| | #2 | *Violent Night 2* (US) | 2 442 839 | 55,8 | **3 280 184** | **Epic** |
| | #3 | *Fatherland* (PL) | 1 481 017 | 16,7 | **1 732 237** | **Rare** |
| | #4 | *Behemoth!* (US) | 11 978 | 24,9 | **385 191** | **Rare** |
| | #5 | *Claude* (FR) *(1 269 séances/j → futur `UPGRADED`!)* | 338 693 | 2,3 | **372 527** | **Uncommon** |
| **`2026-12-09`** | #1 | *Le Chat Chapeauté* (US · VF Ahmed Sylla) | 6 663 151 | 28,8 | **7 095 454** | **Mythic** |
| | #2 | *Changer l'Eau des Fleurs* (IT/FR) | 2 813 236 | 3,9 | **2 871 326** | **Epic** |
| | #3 | *Wildwood : La prophétie de la forêt* (US) | 693 199 | 62,7 | **1 633 583** | **Rare** |
| | #4 | *Mariage au goût d'orange* (FR) | 170 216 | 2,1 | **201 405** | **Rare** |
| **`2026-12-16`** | #1 | *Avengers : Doomsday* (US) | 6 354 096 | 332,1 | **11 335 864** | **Iconic** |
| | #2 | *Dune : Troisième partie* (US) | 7 744 261 | 111,0 | **9 408 893** | **Mythic** |
| | #3 | *La bola negra* (ES) | 172 975 | 48,7 | **902 788** | **Rare** |
| | #4 | *Carmen, l'oiseau rebelle* (FI/FR) | 142 611 | 1,8 | **169 998** | **Rare** |

> **Lecture de la calibration :** sur 5 semaines de fin d'année (dont la plus grosse semaine de Noël), on obtient **1 Iconic** (*Avengers : Doomsday*), **2 Mythic** (*Dune 3*, *Le Chat Chapeauté*), **3 Legendary** (*Hunger Games*, *Billie*, *Astérix*), **4 Epic**, **10 Rare**, **20 Uncommon**, et un cas d'école de percée (`Claude` tiré Uncommon puis `UPGRADED` grâce à ses 1 269 séances/j). Si Thibaut souhaite que *Le Chat Chapeauté* (campagne ads Warner à 6,6 M vues mais `pop = 28,8`) reste `Legendary`, on peut simplement passer le seuil `Mythic` à `7 500 000` (ou exiger `tmdb_popularity >= 50` en plus des vues pour `Mythic`).

---

## 5. Rappel des points juridiques à valider par un juriste (`M§19` · `E1-A5`)

Non bloquants pour les playtests privés fermés, **obligatoires avant ouverture publique ou monétisation** :

1. **Licence commerciale TMDB (`sales@themoviedb.org`) :** l'API gratuite exclut tout usage commercial ; mention et logo TMDB obligatoires dès la V1 (*« This product uses the TMDB API but is not endorsed or certified by TMDB. »*).
2. **Droits d'auteur des affiches de films :** TMDB ne cède aucun droit sur les affiches (propriété des distributeurs/ayants droit). L'usage comme face avant de cassette collectionnable/échangeable dans un jeu requiert une validation juridique avant lancement public.
3. **Autres sources :** `MDBList` (usage personnel uniquement en tier gratuit, accord dédié en commercial), `api-cinema.com` (forfait Pro commercial à 49 €/mois, stockage serveur, pas de redistribution des horaires bruts — compatible avec nos totaux agrégés), `YouTube` (embeds officiels uniquement, respect des YouTube API Terms).
4. **Monétisation V2+ :** tant que la V1 est 100 % gratuite sans cash-out, hors champ jeu d'argent ; revue **ANJ / JONUM / loot boxes / DSA mineurs** obligatoire avant toute vente de packs ou Bobines (`M§19`).

---

## 6. Décisions actées pour l'Étape 2 (`E1-A2` → `E1-A3 / E1-A4 / E5-S7`) — ✅ GO Thibaut 08/12/2026

Les 4 APIs sont testées et validées en live ; les 5 arbitrages ci-dessous sont actés par Thibaut le 08/12/2026 :

| # | Arbitrage | Décision actée (calibrée en live) | Statut |
|---|---|---|---|
| **D1** | **Top 20 hebdo auto (Plan B)** | `top20_rank_source = "seances"` par défaut en mode auto, avec surcharge manuelle possible dans `/admin/pool`. | ✅ 08/12 |
| **D2** | **Filtre non-films (R1–R7)** | 7 règles (§3.3) dont exclusion `TV Movie` (`10770`) et fenêtre **mercredi strict** par défaut (configurable `-1j` pour veilles de jours fériés). | ✅ 08/12 |
| **D3** | **Formule signal d'attente & seuils** | `yt_fr_views (top 4 ≥ 25 s, public+unlisted, hors spots) + 15 000 × tmdb_popularity`, seuils **`Legendary 500k` / `Mythic 6M` / `Iconic 10M`**, et **Top 2 éligible Mythic/Iconic** (*Avengers* + *Dune 3*). Non-rétrogradation maintenue en l'état (ajustable sans code en `game_configs`). | ✅ 08/12 |
| **D4** | **Injection nouveautés (`M§10.2`)** | `tuesday_1701` (J-8) par défaut, avec `"wednesday_1500"` (J-7) commutable sans code dans `game_configs`. | ✅ 08/12 |
| **D5** | **Garde-fou S1 & collecte `api-cinema`** | Collecte globale quotidienne France (hors `removedAt`, hors avant-premières `< effective_release_date`), `0` séance en `S1` → alerte `/admin/pool` au lieu d'archivage auto ; archivage `< 80` actif dès activité ou `S2+`. | ✅ 08/12 |
