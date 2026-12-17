# Déploiement Gratuit (0 €/mois) — Render + Neon sur `https://filmarena.studiolamarck.fr`

Architecture tout-en-un : **1 seul Web Service Render gratuit** (`Dockerfile.render` : sert le front React/Vite, l'API FastAPI et le proxy `/tmdb-img/*` pour les affiches 3D) connecté à **Neon PostgreSQL gratuit** (sans expiration).

---

## Étape 1 — Créer la base PostgreSQL sur Neon (~2 min, sans CB)

1. Créer un compte gratuit sur [neon.tech](https://neon.tech).
2. Cliquer **New Project** → Nom `filmarena` · Région **AWS Europe (Frankfurt)**.
3. Copier la **Connection string** (format `postgresql://neondb_owner:...@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require`).
   > Notre backend normalise automatiquement `postgresql://` et `sslmode=require` pour `asyncpg` + Alembic — tu peux coller l'URL Neon telle quelle dans `DATABASE_URL` !

---

## Étape 2 — Déployer sur Render en 1 clic (~5 min, sans CB)

1. Pousser ta branche sur GitHub :
   ```bash
   git push origin pivot/box-office
   ```
2. Sur [render.com](https://render.com) → **New +** → **Blueprint** → sélectionner ton dépôt GitHub et la branche `pivot/box-office`.
3. Render détecte [render.yaml](../render.yaml) automatiquement (`JWT_SECRET_KEY` et `ADMIN_API_BOOTSTRAP_TOKEN` sont générés automatiquement).
4. Renseigner les **5 variables demandées** :
   - `DATABASE_URL` : l'URL Neon copiée à l'étape 1
   - `TMDB_API_KEY`, `MDBLIST_API_KEY`, `YOUTUBE_API_KEY`, `API_CINEMA_KEY`
5. Cliquer **Apply** → Render build l'image (`Dockerfile.render`), lance `alembic upgrade head`, initialise la config par défaut et démarre l'app (~4–5 min au 1er build).
6. Dans Render → **Environment**, noter la valeur générée de `ADMIN_API_BOOTSTRAP_TOKEN` (c'est ton mot de passe pour `/admin/pool`).

---

## Étape 3 — Brancher le domaine `https://filmarena.studiolamarck.fr` (~3 min)

1. Dans Render → Service `filmarena` → **Settings** → **Custom Domains** → **Add Custom Domain** → saisir `filmarena.studiolamarck.fr`.
2. Render affiche la cible CNAME (ex. `filmarena.onrender.com`).
3. Chez ton registrar / DNS (`studiolamarck.fr`), ajouter un enregistrement :
   - Type : `CNAME` · Nom : `filmarena` · Cible : `<ton-service>.onrender.com`
   - *(Si tu utilises Cloudflare DNS : laisser le nuage gris **DNS only** le temps que Render émette le certificat HTTPS, puis tu peux activer ou non le proxy Cloudflare.)*
4. Render provisionne le certificat HTTPS automatiquement en 1–2 min.

---

## Étape 4 — Charger tes 143 films actuels dans Neon + vague du 16/12 (~3 min)

**Option A (recommandée — copie exacte de tes 143 films locaux vers Neon) :**
```bash
# 1. Exporter uniquement le pool cinéma depuis ton Postgres Docker local
docker exec mememasters-postgres pg_dump -U mememasters -d mememasters \
  --data-only --inserts --on-conflict-do-nothing \
  -t films -t film_weekly_stats -t film_career_stats -t shorts_catalog \
  > /tmp/filmarena_pool_dump.sql

# 2. Importer dans Neon (remplace par ton URL Neon)
psql "TA_CONNECTION_STRING_NEON" -f /tmp/filmarena_pool_dump.sql
```

**Ensuite, depuis `https://filmarena.studiolamarck.fr/admin/pool` (onglet 6) :**
1. Cliquer **🛠 Maintenance (reports + archivage)** (ou avec `skip_archival`) pour passer les sorties du `09/12` en `EN SALLE`.
2. Cliquer **🎬 Ingérer vague auto (TMDB+YT+MDBList)** pour injecter les sorties du **mercredi 16/12** (*Avengers : Doomsday*, *Dune 3*…).

---

## Étape 5 — Crons gratuits sur `cron-job.org` (~3 min, évite le cold start + verrouille mardi 17h00)

Sur [cron-job.org](https://cron-job.org) (gratuit) :
1. **Keep-awake (évite la mise en veille Render en journée) :**
   - URL : `GET https://filmarena.studiolamarck.fr/api/health`
   - Fréquence : toutes les 10 minutes (ex. de 8h à minuit).
2. **Verrouillage automatique mardi 17h00 (`Europe/Paris`) :**
   - URL : `POST https://filmarena.studiolamarck.fr/api/admin/lineups/auto-lock-tick`
   - Header : `X-Admin-Token: <ton ADMIN_API_BOOTSTRAP_TOKEN>`
   - Body : `{}` (Content-Type: `application/json`)
   - Planning : tous les mardis à **17h00** (fuseau `Europe/Paris`).
3. *(Optionnel si tu passes en Phase 2 auto)* :
   - Tape Report auto mercredi 15h00 : `POST https://filmarena.studiolamarck.fr/api/admin/tape-report/auto-tick` (mercredi 12h00 pour pré-calcul + mercredi 15h00 pour publication).

---

## Smoke test avant d'envoyer le lien aux amis

1. Ouvrir `https://filmarena.studiolamarck.fr/welcome` sur iPhone/Android.
2. Faire le tuto → ouvrir les packs → vérifier que les affiches 3D s'affichent bien (`/tmdb-img/*`).
3. Aller sur `/account` → choisir un pseudo + **email + mot de passe** → vérifier l'écran `LOCKED`.
4. Se déconnecter puis se reconnecter sur `/account?mode=signin` → toute la Vidéothèque est là.
5. Composer 5 films sur `/programme` et créer ton Ciné-Club !
