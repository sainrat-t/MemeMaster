# Déploiement Playtest — `https://filmarena.studiolamarck.fr`

Configuration prête pour une mise en ligne derrière un **reverse proxy / Cloudflare Tunnel** terminant le HTTPS en amont (Caddy écoute en HTTP local sur `127.0.0.1:8080`).

## 1. Variables `.env` de production à renseigner

Générer des secrets forts avant de démarrer :
```bash
openssl rand -hex 32   # -> JWT_SECRET_KEY
openssl rand -hex 24   # -> ADMIN_API_BOOTSTRAP_TOKEN
openssl rand -hex 20   # -> POSTGRES_PASSWORD
```

Variables clés dans `.env` :
```dotenv
APP_ENV=production
APP_BASE_URL=https://filmarena.studiolamarck.fr
FRONTEND_URL=https://filmarena.studiolamarck.fr

COOKIE_SECURE=true
COOKIE_SAMESITE=lax
COOKIE_DOMAIN=

CADDY_SITE_ADDRESS=:80
CADDY_HTTP_PORT=8080

# Secrets générés ci-dessus
JWT_SECRET_KEY=<secret_64_hex>
ADMIN_API_BOOTSTRAP_TOKEN=<secret_48_hex>
POSTGRES_PASSWORD=<secret_40_hex>
DATABASE_URL=postgresql+asyncpg://mememasters:<secret_40_hex>@postgres:5432/mememasters
DATABASE_URL_SYNC=postgresql+psycopg://mememasters:<secret_40_hex>@postgres:5432/mememasters

# Clés API cinéma
TMDB_API_KEY=<ta_cle>
MDBLIST_API_KEY=<ta_cle>
YOUTUBE_API_KEY=<ta_cle>
API_CINEMA_KEY=<ta_cle>
```

## 2. Build & démarrage des conteneurs

```bash
# 1. Build du front (servi par Caddy depuis app/dist)
cd app && npm ci && npm run build && cd ..

# 2. Lancer / mettre à jour la stack Docker
docker compose -f infra/docker-compose.yml up -d --build

# 3. Appliquer toutes les migrations Alembic (inclut 0013 + 0014 email/password)
docker exec mememasters-backend alembic upgrade head
```

## 3. Préparation du pool pour le mercredi 09/12 → mardi 15/12

```bash
# Passer les sorties du 09/12 de UPCOMING -> IN_THEATERS
docker exec mememasters-pipeline python -m mememasters_pipeline.cli maintenance-sync --skip-archival

# Injecter la vague du mercredi prochain 16/12 (Avengers, Dune 3, etc.)
docker exec mememasters-pipeline python -m mememasters_pipeline.cli ingest-wave --wednesday 2026-12-16
```

## 4. Routage amont (Cloudflare Tunnel / Nginx / Traefik)

Pointer `https://filmarena.studiolamarck.fr` vers `http://127.0.0.1:8080` (en conservant les headers `Host`, `X-Forwarded-Proto: https`, `X-Forwarded-For`).

## 5. Smoke test rapide avant d'envoyer le lien aux amis

1. Ouvrir `https://filmarena.studiolamarck.fr/welcome` sur téléphone (Safari/Chrome).
2. Faire le tuto → ouvrir les packs → aller sur `/account` → créer son compte **pseudo + email + mot de passe** (vérifier que le gestionnaire de mots de passe propose d'enregistrer les identifiants).
3. Se déconnecter puis se reconnecter via `https://filmarena.studiolamarck.fr/account?mode=signin` → vérifier que toute la Vidéothèque est retrouvée.
4. Composer 5 films sur `/programme` et vérifier le verrouillage auto **mardi 17h00 (`Europe/Paris`)** assuré par `mememasters-pipeline worker` (`lock-tick`).
5. Vérifier que `https://filmarena.studiolamarck.fr/admin/pool` demande bien le nouveau `ADMIN_API_BOOTSTRAP_TOKEN`.
