# MemeMasters — Self-Hosted Back-end, Game Engine & Curation Pipeline

Architecture technique **100 % auto-hébergée** (zéro Supabase, zéro vendor lock-in) pour le TCG mobile-first **MemeMasters**, construite selon [docs/SPEC_V1.md](docs/SPEC_V1.md).

## Architecture du Monorepo

```text
mememaster/
├── docs/                  # Spécifications de référence (SPEC_V1.md + notes)
├── infra/                 # docker-compose.yml (PostgreSQL 16, FastAPI, Pipeline, Caddy), Caddyfile, backup_postgres.sh
├── backend/               # API REST FastAPI + SQLAlchemy 2 (async) + Alembic + Game Engine + tests pytest
├── pipeline/              # Aspiration YouTube Data API v3, check HEAD 9:16, Jury IA Gemini + Benchmark, Phase 0, cron Lost Media
└── web/                   # Placeholder minimaliste (en attendant la Direction Artistique)
```

---

## Démarrage rapide en 1 commande (sans aucune clé API requise)

```bash
cp .env.example .env
docker compose -f infra/docker-compose.yml up -d --build
```

Services exposés par défaut :
- **Point d'entrée Caddy (reverse proxy) :** `http://localhost:8080`
- **Swagger UI (API interactive) :** `http://localhost:8080/docs`
- **OpenAPI JSON :** `http://localhost:8080/openapi.json`
- **API FastAPI directe :** `http://localhost:8001`
- **PostgreSQL 16 :** `localhost:5433` (`postgres:5432` en interne Docker)

### Charger un catalogue de démo local (0 clé YouTube/Gemini)

```bash
make seed-demo
# ou :
docker exec mememasters-backend python -m app.db.seed --demo
```

Cela crée **192 Shorts actifs** répartis sur les **8 thèmes** et les **6 raretés** (`common` → `legendary`), prêts pour ouvrir des boosters immédiatement dans Swagger (`/docs`).

---

## Tester le jeu via Swagger (`/docs`)

1. Ouvrir `http://localhost:8080/docs`.
2. Appeler **`POST /api/auth/guest`** : crée un compte invité avec **5 boosters tutoriel offerts** (`bonus_boosters = 5`) et pose les cookies `HttpOnly` (Web/PWA) tout en renvoyant `access_token` / `refresh_token` (Mobile Bearer).
3. Cliquer sur **Authorize** (en haut à droite) ou laisser le cookie de session actif, puis appeler :
   - **`GET /api/boosters/status`** — jauge de recharge 4h / plafond 3, probabilités actives et prix en Shards.
   - **`POST /api/boosters/open`** — tirage atomique (`SELECT ... FOR UPDATE`), 5 cartes distinctes, God Packs (`0.15%`), Holo dès `Rare`, numéros de série limités.
   - **`GET /api/inventory`** & **`GET /api/inventory/stats`** — inventaire, Score de Collection, complétion par thème & par créateur, tags `Early Pull` & `Lost Media`.
   - **`POST /api/cards/{card_id}/recycle`** — recyclage atomique en `Shards` avec multiplicateurs Holo et bonus `Lost Media` (`x2.5`, cumulables).
   - **`POST /api/auth/oauth/google/callback`** (avec `{"mock_provider_user_id": "demo-user-1"}` en mode `development`) — promeut le compte Invité en compte permanent **sans aucune perte d'inventaire**, débloquant :
     - **`PATCH /api/auth/me/username`** (choix du `@username`)
     - **`GET /api/floydbook/me`** (profil FloydBook : Mur, Infos, Album, Trophées) + **`PUT /api/floydbook/me/album`** (6 cassettes) + **`GET /@{username}`** + **`GET /@{username}/export.png?format=story|og`** (image du profil `9:16` / `16:9` générée en PNG)
     - **`POST /api/trades`** / `propose` / `accept` / `cancel` (échanges 1v1 atomiques à rareté égale, max 5/jour)
     - **`POST /api/submissions`** (soumission communautaire de Shorts, max 3/jour)
     - **`GET /api/referrals/me`** (parrainage récompensé uniquement après tutoriel + OAuth, max 20/mois)
   - **`/api/admin/*`** — back-office supervision curation, séries limitées et édition à chaud de `game_config` (header `X-Admin-Token: dev_admin_bootstrap_token_change_me`).

---

## Pipeline de Curation, Benchmark Jury IA & Calibration Phase 0

Toutes les commandes CLI tournent dans le conteneur `mememasters-pipeline` :

```bash
# 1. Synchroniser la Seed List de 80 chaînes créateurs originales (JSON ou CSV) dans PostgreSQL
docker exec mememasters-pipeline python -m mememasters_pipeline.cli sync-seed-channels

# 2. Lancer le Benchmark Jury IA dans l'ordre exact SPEC_V1 :
#    gemini-2.5-flash-lite -> gemini-3.5-flash-lite -> gemini-3.8-flash
#    (Mode offline automatique si GEMINI_API_KEY est vide ; ajoutez GEMINI_API_KEY dans .env pour le benchmark live)
docker exec mememasters-pipeline python -m mememasters_pipeline.cli benchmark --run-all

# 3. Lancer l'aspiration 5 étapes (playlistItems + videos.list + HEAD /shorts/{id} 200 OK + filtres + Jury IA)
docker exec mememasters-pipeline python -m mememasters_pipeline.cli harvest --offline --max-channels 16 --videos-per-channel 8

# 4. Générer le rapport statistique Phase 0 (percentiles vues/likes par thème + seuils proposés Common -> Legendary)
docker exec mememasters-pipeline python -m mememasters_pipeline.cli calibrate

# 5. Exécuter le cron hebdomadaire de refresh vues (évolution Early Pull à la hausse uniquement + détection Lost Media)
docker exec mememasters-pipeline python -m mememasters_pipeline.cli maintain --offline
```

Fichiers éditables de curation :
- [pipeline/data/seed_channels.json](pipeline/data/seed_channels.json) et [pipeline/data/seed_channels.csv](pipeline/data/seed_channels.csv) (80 chaînes réparties sur les 8 thèmes)
- [pipeline/data/benchmark_sample.json](pipeline/data/benchmark_sample.json) (échantillon labellisé originaux + pièges compilations/reposts/brainrot/pubs/NSFW)

---

## Tests Automatisés (`pytest`)

L'ensemble de la suite tourne contre une vraie base **PostgreSQL 16** isolée (`mememasters_test`) et **sans aucune clé API externe** :

```bash
make test
# ou séparément :
docker exec mememasters-backend pytest -v
docker exec mememasters-pipeline pytest -v
```

Couverture vérifiée :
- **Simulation Monte-Carlo sur 10 000 boosters standard (50 000 cartes) + 10 000 God Packs** validant les probabilités exactes `SPEC_V1` (y compris ~41.8 % de boosters sans `Rare+`, 0 % Holo sur `Common`/`Uncommon`, chances Holo doublées en God Pack).
- **Tests de concurrence PostgreSQL (`asyncio.gather` + `SELECT ... FOR UPDATE`)** : 10 ouvertures simultanées sur 1 charge restante (1 succès, 9 rejets) et 6 recyclages simultanés sur une même carte (1 succès, 5 `409`).
- **Échanges 1v1 atomiques** (blocage invité, rejet rareté inégale, verrouillage anti-recyclage, swap ordonné par UUID sans deadlock).
- **Recyclage `Lost Media` (`x2.5`) cumulé avec Holo Gold (`x5.0`)**, exclusion des futurs boosters, et tag dynamique `Early Pull`.
- **Auth duale (Cookies `HttpOnly` + `Bearer` JWT)**, rotation des refresh tokens et upgrade Invité → OAuth2 sans perte d'inventaire.
- **Pipeline** : vérification `HEAD /shorts/{id}` (`200` vs `303`), filtres anti-compilation & garde-fou d'âge `90/10`, progression stricte du benchmark Jury IA, calibration Phase 0 et maintenance hebdomadaire (promotion à la hausse uniquement + détection `Lost Media`).
