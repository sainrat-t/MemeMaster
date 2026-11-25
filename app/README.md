# MemeMasters — App Joueur (React + Vite + TypeScript)

Application web mobile-first de **MemeMasters** (5 onglets `HOME · TAPES · SWAP · CLUB · ME`), branchée sur le backend FastAPI + PostgreSQL (`backend/`) et réutilisant intégralement la modélisation 3D du POC (`web/src/scene/` portée dans `src/poc/scene/` sans modification des modèles 3D) et la lecture caméscope (`src/components/CamcorderPlayer.tsx`).

---

## 1. Lancer l'app en local

### Prérequis
- Docker Compose lancé pour PostgreSQL 16 + FastAPI (`infra/docker-compose.yml`, backend sur `http://127.0.0.1:8001`).
- Node.js 20+ / npm 10+.

### Étapes
1. Démarrer la stack backend et appliquer les migrations + seed démo (si ce n'est pas déjà fait) :
   ```bash
   docker compose -f infra/docker-compose.yml up -d postgres backend
   docker exec mememasters-backend alembic upgrade head
   docker exec mememasters-backend python -m app.db.seed --demo
   ```
2. Installer les dépendances front et lancer le serveur Vite (proxy automatique `/api` et `/@*/export.png` vers `http://127.0.0.1:8001`) :
   ```bash
   cd app
   npm install
   npm run dev
   ```
3. Ouvrir **http://127.0.0.1:5173** (recommandé en émulation mobile **390 px** de large).

### Build de production & vérification TypeScript
```bash
cd app
npm run build
```

### Tests backend (`pytest`)
```bash
docker exec mememasters-backend pytest -v
```

---

## 2. Structure & Routes implémentées (27+ écrans)

- **Entrée & Compte** : `/welcome`, `/tutorial`, `/account` (invité par défaut → upgrade Google/Discord sans perte de collection + `@username`).
- **Accueil (`HOME`)** : `/` (caddy 3D POC, recharges 4h / max 3, check-in streak, 3 quêtes du jour, dernier gros tirage Hall of Fame, bandeau événement), `/shop` (packs + fragments + cosmétiques avatar/case), `/open` (scène 3D POC + walkout Legendary/Mythic/Iconic/God Pack + récap), `/quests`, `/notifications`, `/event/:slug`.
- **Collection (`TAPES`)** : `/tapes` (compartiments du caddy fidèles à `design/app/reference/caddy-collection.dc.html`), `/tapes/:archetype`, `/tape/:cardId` (inspection 3D + verso J-card + feuille recyclage `<dialog>`), `/tape/:cardId/play` (lecteur caméscope 9:16 plat).
- **Échanges (`SWAP` · compte OAuth requis)** : `/swap` (compteur 5/j, bonus quotidien +50 Shards + 1 fragment, Received/Sent/Wishlist, Mystery Swap), `/swap/new`, `/swap/:code`, `/t/:code`.
- **Communauté (`CLUB`)** : `/club` (**Le Videoclub** asynchrone 2D par archétype, ≤ 20 avatars, emotes sans chat libre, offres visibles, mur Hall of Fame), `/club/vote` (Vote + My picks), `/club/suggest`, `/club/hall-of-fame` (ouvert aux invités).
- **Profil (`ME`)** : `/me` (pity personnel, vitrine 6→8 slots, badges, barres par archétype), `/me/showcase` (achat slot +1 pour 500 Shards, export Story 9:16 / Post 16:9), `/@:username`, `/settings`.

---

## 3. Ce qui est simulé en environnement local

Tous les écrans consomment en priorité le vrai backend FastAPI via une couche API unique (`src/api/api.ts`). Un fichier de repli isolé (`src/api/mockFallback.ts`) ne s'active que si une route backend répond `404`/`501`.

En environnement de développement local, restent simulés :
- **OAuth Google / Discord** : utilise le mode mock de développement déjà prévu dans `backend/app/services/auth_service.py` tant que `GOOGLE_CLIENT_ID` / `DISCORD_CLIENT_ID` ne sont pas configurés.
- **Notifications Web Push (VAPID)** : les notifications sont réellement persistées en base (`notifications`) et affichées via la cloche in-app, sans serveur push navigateur externe.
- **Jury IA sur propositions de Shorts** : la soumission, les vérifications, les votes communautaires et le passage au seuil (50 votes / 7 jours) sont réels en base ; la validation finale par le jury IA reste déclenchable via les routes admin sans clé Gemini requise.
- **Shorts du catalogue démo (`DM...`)** : le Short phare du POC (`RhDK9qe1TWs`) est jouable en vrai sur YouTube ; les autres cartes générées par `seed --demo` utilisent des IDs synthétiques affichant le panneau de repli offline propre du lecteur caméscope.

---

## 4. Règles du Manifeste restant hors V1 / à faire ultérieurement

Conformément au brief (`design/app/BRIEF_AGENT_DEV.md`) et au manifeste (`docs/MANIFESTE_GAME_DESIGN.md`) :
- **Hors V1 (non construits)** : PvP / Duels (§12), XP / niveaux de compte & Battle Pass saisonnier (§13, encore en attente de validation), Booster « Lucky » à 400 Shards (§10.3, à discuter), Hub temps réel WebSocket & chat rapide (§11 V2), paiements en argent réel.
- **À brancher ultérieurement** :
  - Synchronisation des codes d'archétypes `music`/`irl` dans `pipeline/` (non touché selon les consignes du brief).
  - Score de Culte multi-facteurs complet (engagement ≥ 8%, intemporalité > 3 ans, explosion virale < 48h, garde-fou < 7j / < 14j) dans le cron hebdomadaire du pipeline.
  - Génération d'image/vidéo auto du moment de tirage pour le bouton Partager (partage texte/Web Share actif en V1 ; export PNG Story/OG actif côté backend pour la vitrine).
  - Direction artistique finale des écrans hors Collection (le socle visuel POC est utilisé partout en attendant).
