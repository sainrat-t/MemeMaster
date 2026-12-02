> **ARCHIVÉ le 02/12/2026.** Version Shorts de la spec V1, remplacée par `docs/SPEC_V1.md` (pivot Fantasy Box-Office). Conservée pour l'historique ; ne fait plus référence.

# SPEC V1 — MemeMasters (Nom provisoire)

> **Statut :** Cahier des charges de référence V1 (issu des ateliers de conception Étapes 1 à 5).  
> **Dernière mise à jour :** Novembre 2026  
> **Documents liés :**
> - `docs/docs_01_vision_et_concept.md`
> - `docs/docs_02_architecture_youtube_et_sourcing.md`
> - `docs/docs_03_retour_poc_et_contraintes_ux.md`

---

## 1. Vision, Identité & Périmètre V1

### 1.1 Positionnement Produit
* **Nom de travail :** **MemeMasters** *(note éditoriale : à reconfirmer après la Phase 0 pour vérifier la cohérence entre le terme "Meme" et la ligne éditoriale Pop-Culture large)*.
* **Plateforme & Stratégie de distribution (API-First) :** **Application Web Mobile-First (PWA installable)** en V1 pour maximiser la viralité sans friction (accès instantané par lien) et éviter les risques de review App Store sur les embeds YouTube, tout en concevant l'API back-end dès le J1 comme **mobile-ready** pour permettre un client iOS/Android (Capacitor ou React Native) en V2 sans réécrire le serveur.
* **Marché & Langue :** **100 % Anglais / Global** dès la V1.
* **Format source strict :** **100 % YouTube Shorts verticaux (`9:16`)** embarqués officiellement (zéro téléchargement/réhébergement, 100 % gratuit en V1).
* **Ligne éditoriale :** **Pop-Culture & Curiosité large** (humour, mèmes, sport, cinéma, musique, sciences/fun facts, gaming, animaux, prouesses IRL, culture Internet).
* **Règle d'or de curation :** **Créateurs et Shorts originaux uniquement.** Exclusion stricte des compilations de mèmes/Shorts et des chaînes de repost/agrégateurs.
* **Volume cible au lancement :** Catalogue massif (**3 000 à 10 000+ cartes**) alimenté par un pipeline automatisé avec **première curation supervisée** par le fondateur.
* **Modération :** Guidelines anti-contenu trop clivant (politique, haine, NSFW, dramas) à affiner pendant la Phase 0.

### 1.2 Découpage en 3 Briques Indépendantes
Le projet est volontairement découpé en **3 modules découplés** pour permettre d'avancer par priorité (Curation & Back-end d'abord, Front minimaliste POC ensuite, DA & polish en dernier) :
1. **Brique 1 — Pipeline de Curation & Maintenance (`pipeline/`) :** Aspiration de Shorts, vérification `9:16`, filtrage anti-compilation, Jury IA, interface/CLI de supervision, rafraîchissement hebdomadaire des stats et détection `Lost Media`.
2. **Brique 2 — Back-end & Game Engine (`backend/`) :** Base PostgreSQL auto-hébergée, authentification maison (Invité + OAuth2), moteur de tirage probabiliste, inventaire, économie, quêtes, échanges 1v1, crowdsourcing, parrainage et génération de vitrine partageable.
3. **Brique 3 — Front-end (`web/`) :** Front web mobile-first **ultra-minimaliste (POC)** en Phase 0/V1 pour valider le ressenti d'ouverture de boosters et la collection. La **Direction Artistique complète** fera l'objet d'une session dédiée dans un second temps.

### 1.3 Hors Périmètre V1 (Reporté V2+)
* Modes de **Duel / PvP** et stats de combat (`ATK`/`DEF`).
* **Classements (Leaderboards)** — arriveront avec le PvP.
* **Bourse d'échanges publique (Marketplace / Wishlist matching)** — V1 limitée au 1v1 par lien/code.
* Plateformes TikTok / Instagram Reels.
* Monétisation payante (le schéma de séries limitées numérotées anticipe toutefois de futures opérations sponsorisées).

---

## 2. Taxonomie, Raretés & Variantes de Cartes

### 2.1 Thèmes / Types (façon MTG / Pokémon)
Chaque Short validé est classé dans **1 Thème principal** qui définit son style visuel de carte (code couleur en V1, habillage avancé en phase DA) et permet la création de boosters thématiques :

| Code Thème | Nom affiché | Couleur provisoire | Exemples de contenu |
| :--- | :--- | :--- | :--- |
| `humor` | Humor & Memes | Jaune / Or | Sketchs originaux, absurde, punchlines, parodies |
| `gaming` | Gaming | Violet | Clips gameplay, speedruns, réactions, easter eggs |
| `sports` | Sports | Rouge | Actions spectaculaires, trickshots, moments cultes |
| `science` | Science & Tech | Bleu Cyan | Expériences, vulgarisation, espace, ingénierie |
| `animals` | Animals | Vert | Animaux drôles, faune sauvage insolite |
| `arts` | Music & Cinema | Magenta / Rose | Performances musicales, VFX, coulisses cinéma |
| `skills` | Skills & IRL | Orange | Cuisine, art, parkour, prouesses, défis originaux |
| `culture` | Web & Facts | Bleu Nuit / Indigo | Histoire insolite, trivia, culture Internet |

### 2.2 Métadonnées & Stats Brutes
Pas d'`ATK`/`DEF` en V1. Chaque carte expose directement ses métriques YouTube synchronisées :
* `view_count`, `like_count`, `comment_count`
* `engagement_rate` (`likes / views`)
* `published_at`, `duration_seconds`
* `channel_title`, `channel_id` (crédit visible du créateur + lien officiel YouTube)

*(Ces métadonnées brutes serviront directement de fondation aux futurs modes de duel en V2.)*

### 2.3 Raretés & Évolution Dynamique
6 niveaux de rareté basés sur des **seuils fixes de vues**, qui seront **calibrés scientifiquement en Phase 0** sur un échantillon réel de 3 000 à 5 000 Shorts originaux :

| Niveau | Code | Seuils provisoires *(à calibrer en Phase 0)* |
| :--- | :--- | :--- |
| 1 | `common` | `< 500k` vues |
| 2 | `uncommon` | `500k – 2M` vues |
| 3 | `rare` | `2M – 8M` vues |
| 4 | `super_rare` | `8M – 25M` vues |
| 5 | `ultra_rare` | `25M – 75M` vues |
| 6 | `legendary` | `>= 75M` vues |

**Règles d'évolution dynamique (Anti-inflation) :**
1. **Évolution uniquement à la hausse :** Lors du rafraîchissement hebdomadaire des vues, si un Short franchit un palier supérieur, sa rareté dans le catalogue **et** celle des exemplaires déjà possédés par les joueurs évoluent vers le haut. Une carte ne rétrograde jamais.
2. **Tag collector `Early Pull` :** Toute carte possédée dont la rareté actuelle est supérieure à sa `rarity_at_pull` reçoit le marqueur collector **`Early Pull`** (ex. *"Pulled as Common → Now Ultra Rare"*).
3. **Garde-fou d'ingestion (anti-inflation) :** Pour éviter que des centaines de vidéos fraîchement publiées ne deviennent des Légendaires gratuites en 48h, **90 % du catalogue ingéré** doit avoir au moins **14 jours d'ancienneté** (vues majoritairement stabilisées), avec une poche contrôlée de **5 à 10 % de Shorts récents ("Rising")** pour préserver le plaisir de l'investissement précoce.

### 2.4 Variantes Collector
1. **Variantes Holographiques (débloquées à partir de `rare` uniquement) :**
   Les cartes `common` et `uncommon` ne peuvent pas être Holo. À partir de `rare`, chaque tirage effectue un second lancer pour une finition Holo hiérarchisée :
   * `none` (Standard) : **85 %**
   * `holo_foil` (Foil classique) : **10 %**
   * `holo_prismatic` (Prismatique / Arc-en-ciel) : **4 %**
   * `holo_gold` (Secret Gold / Glitch Holo) : **1 %**
2. **Séries Spéciales Numérotées (`special_editions`) :**
   * Gérées **manuellement en back-office** (événements communautaires, drops limités, futures campagnes sponsorisées avec des créateurs ou marques).
   * Chaque exemplaire tiré dans une série active reçoit un numéro séquentiel atomique (`serial_number`, ex. `#1 / 500` à `#500 / 500`).
3. **Statut `Lost Media` (Link Rot valorisé) :**
   * Si le cron hebdomadaire détecte qu'un Short est supprimé ou passé en privé sur YouTube :
     * Il est immédiatement marqué `status = 'lost_media'` et **retiré des futurs tirages**.
     * Les joueurs qui le possèdent déjà **conservent la carte** (avec un badge/visuel `Lost Media / Archive` + métadonnées figées) **OU** peuvent choisir de la recycler contre un **bonus de monnaie supérieur (`x2.5` à `x3`)** par rapport à une vidéo encore en ligne.

---

## 3. Core Loop, Algorithme de Tirage & Économie

### 3.1 Rythme des Boosters & Tutoriel
* **Taille d'un booster :** **5 cartes**.
* **Recharge continue (gratuit) :** **1 booster rechargé toutes les 4 heures** (paramétrable), avec un **plafond de stockage de 3 boosters** simultanés (évite de pénaliser le joueur pendant son sommeil).
* **Tutoriel J0 généreux :** À la première arrivée (même en mode Invité), le joueur reçoit **5 boosters offerts** au fil d'un onboarding rapide (ouverture du 1er booster → découverte de la collection → recyclage d'un doublon → ouverture bonus) afin de ressentir immédiatement la boucle et l'envie de continuer.
* **Types de boosters :**
  * **Booster Global :** Gratuit via recharge, ou achetable en monnaie in-game.
  * **Boosters Thématiques (par Thème MTG/Pokémon) :** Achetables en monnaie in-game (légèrement plus chers que le Global, ex. `+25 %`) pour cibler une complétion de thème.

### 3.2 Algorithme Détaillé de Tirage d'un Booster (Côté Serveur)

> **Principe fondamental anti-inflation :** Le tirage **découple totalement** la distribution réelle du catalogue en base de la probabilité d'obtention. Le serveur tire **d'abord le type de pack**, puis **la rareté de chaque slot**, puis **une carte au hasard dans le bucket correspondant**. Même si le catalogue contient 400 Légendaires, les joueurs ne finiront jamais "full Légendaires".

#### Étape A — Détection du God Pack
À chaque ouverture de booster, le serveur effectue un tirage `roll_pack ∈ [0, 1[` :
* **Probabilité God Pack :** **`0.15 %`** (~1 booster sur 667, paramétrable).
* **Si Standard (`99.85 %`) :** 5 tirages indépendants sur la **Table Standard** (aucune garantie de `Rare+` par booster).
* **Si God Pack (`0.15 %`) :** Les 5 cartes sont tirées sur la **Table God Pack** (minimum `Rare`, jusqu'à `Legendary`, avec chances Holo doublées).

#### Étape B — Tables de Probabilités par Carte (Configurables en DB)

| Rareté | Booster Standard (par carte) | God Pack (par carte) | Fréquence moyenne (Standard) |
| :--- | :---: | :---: | :--- |
| `common` | **58.0 %** | 0 % | ~2.90 cartes / booster |
| `uncommon` | **26.0 %** | 0 % | ~1.30 cartes / booster |
| `rare` | **10.5 %** | **45.0 %** | ~1 tous les 2 boosters |
| `super_rare` | **3.8 %** | **30.0 %** | ~1 tous les 5 boosters |
| `ultra_rare` | **1.3 %** | **18.0 %** | ~1 tous les 15 boosters |
| `legendary` | **0.4 %** | **7.0 %** | ~1 tous les 50 boosters |

*(Avec cette table standard, la probabilité qu'un booster de 5 cartes ne contienne **aucune** `Rare+` est `(0.84)^5 ≈ 41.8 %`, ce qui crée une vraie tension à l'ouverture et rend chaque `Rare+`, Holo ou God Pack mémorable.)*

#### Étape C — Sélection de la Carte & Règles Anti-Doublon Intra-Booster
1. Pour chacun des 5 slots, le serveur pioche aléatoirement un Short actif (`status = 'active'`) correspondant au `rarity` tiré (et au `theme` s'il s'agit d'un Booster Thématique).
2. **Zéro doublon au sein d'un même booster :** Les 5 cartes d'un même pack doivent avoir des `short_id` distincts.
3. **Tirage Holo :** Si `rarity >= rare`, le serveur tire le `holo_variant` selon la table 2.4 (chances de variante Holo multipliées par `2x` en God Pack : 70 % Standard, 20 % Foil, 8 % Prismatic, 2 % Gold).
4. **Série Limitée :** Si le Short tiré appartient à une série spéciale active dont `minted_count < max_supply`, attribution atomique du prochain `serial_number`.

### 3.3 Gestion des Doublons & Économie (`Shards`)
* Les doublons sont **conservés par défaut** dans l'inventaire du joueur (utilisables pour les échanges 1v1).
* Le joueur peut **recycler volontairement** n'importe quel exemplaire (doublon ou non, avec confirmation si dernier exemplaire) contre la monnaie virtuelle **`Shards`**.

**Barème indicatif de recyclage (paramétrable) :**

| Rareté | Recyclage Standard | Bonus `Lost Media` (`x2.5`) | Multiplicateurs Holo |
| :--- | :---: | :---: | :--- |
| `common` | `10` Shards | `25` Shards | — |
| `uncommon` | `25` Shards | `65` Shards | — |
| `rare` | `60` Shards | `150` Shards | `Foil`: `x1.5` |
| `super_rare` | `150` Shards | `375` Shards | `Prismatic`: `x2.5` |
| `ultra_rare` | `400` Shards | `1 000` Shards | `Gold`: `x5.0` |
| `legendary` | `1 000` Shards | `2 500` Shards | *(cumulable avec Lost Media)* |

**Coût indicatif des boosters en boutique (Shards) :**
* **Booster Global :** `250` Shards (~25 Communes ou ~4 Rares recyclées).
* **Booster Thématique :** `320` Shards.

### 3.4 Progression Solo (Boucle Complétionniste)
* **Score de Collection :** Somme pondérée des cartes **uniques** possédées (+ bonus Holo / `Early Pull` / `Lost Media`).
* **Complétion par Thème & par Créateur :** Barres de progression (ex. *"Science & Tech : 42 / 380"*, *"Creator Fan : 8 / 12 Shorts de @Veritasium"*) débloquant des badges de profil et des Shards.
* **Quêtes Quotidiennes & Hebdomadaires :** 3 quêtes simples par jour (ex. *"Ouvrir 2 boosters"*, *"Tirer 1 carte Gaming"*, *"Recycler 2 doublons"*, *"Soumettre 1 Short"*) récompensées en Shards ou en Booster gratuit.
* **Succès (Achievements) :** Paliers durables (*Premier God Pack*, *Première Légendaire*, *Premier Early Pull*, *Découvreur validé*, *Premier échange réussi*, etc.).

---

## 4. Dimension Sociale, Échanges & Viralité

### 4.1 Vitrine de « Dresseur de Mèmes » (Showcase)
* Chaque joueur dispose d'une page publique `/@username` affichant ses statistiques de collectionneur, ses badges et une **Vitrine de 3 à 6 cartes favorites** choisies dans son inventaire.
* **Export & Partage natif :** Le back-end génère une image propre (carte de dresseur format `9:16` Story et `16:9` OpenGraph/X/Discord) téléchargeable et partageable nativement sur les réseaux sociaux.

### 4.2 Échanges Directs 1 contre 1 (`trades`)
* **Prérequis :** Compte OAuth lié obligatoire (interdit aux comptes Invités).
* **Flux :**
  1. Le joueur A sélectionne 1 carte de son inventaire (verrouillée pendant l'offre : `locked_by_trade_id`) et crée un **lien/code d'échange** (valable 24h). Il peut préciser la carte souhaitée ou laisser le joueur B proposer une carte en retour.
  2. Le joueur B ouvre le lien, sélectionne sa carte de contrepartie (verrouillée) et soumet / confirme.
  3. Validation finale par A (si offre ouverte) → **transfert atomique SQL** des deux `user_cards`.
* **Garde-fous anti-alt-farming :**
  * Échange autorisé **uniquement à rareté égale** (ex. `Rare` contre `Rare`, `Legendary` contre `Legendary`) — empêche de transférer une Légendaire d'un faux compte contre une Commune.
  * Plafond d'échanges quotidiens (ex. 5 échanges / jour / compte).

### 4.3 Crowdsourcing de Shorts (`short_submissions`)
* **Prérequis :** Compte OAuth lié obligatoire + rate-limit (ex. max 3 soumissions / jour).
* **Flux :**
  1. Le joueur colle une URL YouTube Short.
  2. Vérifications synchrones rapides (format URL, non présent dans le catalogue, pas sur liste noire, `HEAD /shorts/{id}` = 200 OK).
  3. Mise en file asynchrone vers le **Pipeline de Curation** (API YouTube + Filtres engagement + Jury IA texte).
  4. Si accepté (automatiquement au-dessus du seuil de confiance, ou après validation rapide dans le back-office) : le Short entre dans le catalogue avec `discovered_by_user_id` (crédit affiché **`Discovered by @Pseudo`**) + récompense de **1 Booster gratuit + 100 Shards** pour le joueur.

### 4.4 Parrainage (`referrals`)
* Chaque compte OAuth lié dispose d'un code/lien d'invitation (`/?ref=CODE`).
* **Anti-abus :** La récompense (**+2 Boosters gratuits** pour le parrain et **+1 Booster** pour le filleul) n'est créditée **qu'après** que le filleul a terminé le tutoriel **et** lié un compte OAuth (Google ou Discord), avec un plafond mensuel de parrainages récompensés (ex. 20 / mois).

---

## 5. Architecture Technique (100 % Self-Hosted)

### 5.1 Choix de Stack (Zéro Vendor Lock-In, Zéro Supabase)
L'ensemble tourne sur **ton infrastructure propre** via Docker Compose, sans aucune dépendance à une plateforme BaaS tierce :

| Brique | Technologie recommandée | Rôle |
| :--- | :--- | :--- |
| **Base de données** | **PostgreSQL 16** (Docker) | Stockage relationnel unique, transactions ACID (`SELECT ... FOR UPDATE`), JSONB pour métadonnées flexibles. |
| **Back-end (API)** | **Python 3.12 + FastAPI + SQLAlchemy 2 (async) + Alembic** | API REST jeu, Auth maison (Guest + OAuth2), logique atomique de boosters/échanges/quêtes, mini back-office admin. *(Avantage majeur : même langage & mêmes modèles SQLAlchemy que la brique Curation/IA et l'analyse Phase 0.)* |
| **Pipeline & Worker** | **Python 3.12** (conteneur worker + crons) | Ingestion YouTube API v3, check `HEAD /shorts/{id}`, Jury IA Gemini, cron hebdomadaire `Lost Media` & refresh vues, scripts d'analyse Phase 0 (`pandas`). |
| **Front-end (POC → V1)** | **React + Vite + TypeScript** | SPA mobile-first minimaliste au début, puis évolution vers le rendu 3D (Three.js / CSS 3D) sans toucher au back-end. |
| **Infra & Proxy** | **Docker Compose + Caddy (ou Traefik)** | HTTPS automatique, reverse proxy vers `/api` et front statique, stockage local des exports de vitrine. |

*(Alternative acceptable si tu préfères TypeScript côté API : Node.js + Fastify + Drizzle ORM, tout en gardant Python pour le pipeline data/IA. La stack 100 % Python côté Back + Pipeline est toutefois la plus légère à maintenir en solo.)*

### 5.2 Structure du Monorepo
```text
mememasters/
├── docs/                  # Spécifications, analyses Phase 0
├── infra/                 # docker-compose.yml, Caddyfile, scripts backup Postgres
├── pipeline/              # Brique 1 : Ingestion YouTube, Jury IA, calibration Phase 0, cron Lost Media
├── backend/               # Brique 2 : API FastAPI, migrations Alembic, logique métier, Auth, admin
└── web/                   # Brique 3 : Front-end React/Vite (POC minimaliste puis DA complète)
```

### 5.3 Authentification Auto-Hébergée (Mode Invité + OAuth2 — Web & Mobile-Ready)
* **Compatibilité multi-clients (API-First) :** L'API accepte les deux modes de transport de session dès la V1 :
  * **Client Web / PWA :** Cookies `HttpOnly; Secure; SameSite=Lax` (JWT d'accès court + refresh token rotatif hashé en DB).
  * **Futur client Mobile (iOS/Android) :** Header standard `Authorization: Bearer <access_token>` + endpoint `/api/auth/refresh` (stockage sécurisé Keychain/Keystore côté mobile) + support OAuth2 PKCE / deep links.
* **Arrivée (Mode Invité — zéro friction) :** Le back-end crée un utilisateur `is_guest = true` dès la première visite. Le joueur joue immédiatement le tutoriel et ouvre ses boosters sans inscription.
* **Upgrade vers compte permanent :** Connexion via **OAuth2 standard (Google & Discord)** gérée nativement par le back-end (`Authlib`).
  * Si l'utilisateur vient d'une session Invité : son `user_id` existant est promu (`is_guest = false`) et lié au compte OAuth — **zéro perte de collection**.
  * Débloque immédiatement : Échanges 1v1, Soumission de Shorts, Parrainage et choix du `@username` public.

### 5.4 Schéma de Base de Données PostgreSQL (Vue d'ensemble)

* **`users`** : `id (UUID)`, `username (UNIQUE, nullable si guest)`, `is_guest`, `shards_balance`, `booster_charges`, `last_booster_recharge_at`, `tutorial_completed`, `referral_code`, `referred_by_user_id`, `role (user|admin)`, `created_at`.
* **`oauth_accounts`** : `id`, `user_id (FK)`, `provider (google|discord)`, `provider_user_id`, `email`, `UNIQUE(provider, provider_user_id)`.
* **`curated_channels`** : `channel_id (PK, UC...)`, `uploads_playlist_id (UU...)`, `title`, `default_theme`, `status (whitelisted|blacklisted|candidate)`, `last_harvested_at`, `notes`.
* **`shorts_catalog`** : `video_id (PK)`, `channel_id (FK)`, `channel_title`, `raw_title`, `clean_title`, `theme`, `status (pending_review|active|rejected|lost_media)`, `current_rarity`, `view_count`, `like_count`, `comment_count`, `engagement_rate`, `duration_sec`, `published_at`, `ai_quality_score`, `ai_verdict_json (JSONB)`, `discovered_by_user_id (FK nullable)`, `created_at`, `stats_updated_at`.
* **`special_editions`** : `id`, `slug`, `name`, `sponsor_name (nullable)`, `max_supply`, `minted_count`, `starts_at`, `ends_at`, `is_active`.
* **`special_edition_shorts`** : `edition_id (FK)`, `video_id (FK)`, `max_supply_override (nullable)`.
* **`user_cards`** : `id (UUID)`, `user_id (FK)`, `video_id (FK)`, `rarity_at_pull`, `holo_variant (none|holo_foil|holo_prismatic|holo_gold)`, `edition_id (FK nullable)`, `serial_number (INT nullable)`, `locked_by_trade_id (UUID nullable)`, `pulled_at`, `is_recycled (BOOL default false)`.
* **`booster_openings`** : `id (UUID)`, `user_id (FK)`, `booster_type (global|theme:...)`, `source (recharge|tutorial|shards|quest|referral)`, `is_god_pack`, `cards_json (JSONB)`, `opened_at`.
* **`trades`** : `id (UUID)`, `share_code (UNIQUE)`, `initiator_user_id`, `initiator_card_id`, `recipient_user_id (nullable)`, `recipient_card_id (nullable)`, `required_rarity`, `status (open|pending_confirm|completed|cancelled|expired)`, `expires_at`, `created_at`.
* **`short_submissions`** : `id (UUID)`, `submitted_by_user_id`, `video_id`, `status (queued|processing|pending_review|approved|rejected)`, `rejection_reason`, `reward_granted`, `created_at`.
* **`quests` & `user_quests`** : définitions des quêtes quotidiennes/hebdomadaires + progression (`progress`, `target`, `claimed_at`, `period_key`).
* **`showcase_slots`** : `user_id (FK)`, `slot_index (1..6)`, `user_card_id (FK)`, `PRIMARY KEY (user_id, slot_index)`.

### 5.5 Garanties Transactionnelles & Anti-Triche
* **`POST /api/boosters/open`** : Transaction PostgreSQL avec `SELECT ... FROM users WHERE id = $1 FOR UPDATE` → recalcul de la jauge temporelle de recharge → débit atomique d'une charge (ou de Shards) → exécution du tirage → insertion des 5 `user_cards` + log `booster_openings` → commit. Impossible de dupliquer un booster via requêtes concurrentes.
* **`POST /api/cards/{id}/recycle`** : `SELECT ... FOR UPDATE` sur `user_cards`, vérifie `owner == current_user`, `is_recycled == false`, `locked_by_trade_id IS NULL`, crédite les Shards (avec calcul Holo + `Lost Media`).
* **`POST /api/trades/{code}/accept`** : Verrouillage ordonné des 2 `user_cards` par UUID croissant (évite tout deadlock SQL), vérification de rareté égale et de quota journalier, échange des `user_id`.

### 5.6 Contraintes Front-End Mobiles (Héritées du POC — `docs_03`)
Même pour le front minimaliste de la Phase 0/V1, les 5 règles suivantes sont **non négociables** :
1. **Autoplay muet obligatoire :** `autoplay=1&mute=1&playsinline=1&loop=1&playlist={VIDEO_ID}` + un bouton `🔇/🔊` dédié (un seul Short sonore actif à la fois).
2. **Fallback anti-écran noir :** Miniature YouTube (`hqdefault.jpg`) en arrière-plan du conteneur vidéo pendant le chargement de l'iframe.
3. **Virtualisation stricte :** Ne jamais monter plus de 5 iframes simultanément (démontage immédiat hors écran dans la collection, miniatures statiques dans les grilles).
4. **Fix Safari iOS 3D :** Masquage explicite de l'iframe (`visibility: hidden`) dès que la rotation Y dépasse `90°` + `pointer-events: none` sur l'iframe pour ne pas casser le swipe tactile.
5. **Viewport mobile :** `100dvh` systématique.

---

## 6. Pipeline de Curation, Coûts Jury IA & Phase 0

### 6.1 Pipeline de Curation en 5 Étapes (Anti-Compilation & 100 % `9:16`)

1. **Discovery (Coût API minimal) :**
   * **Seed List supervisée (`curated_channels`) :** Aspiration périodique des vidéos de 100 à 250+ chaînes créateurs originales par thème via `playlistItems.list` (1 unité = 50 vidéos) puis `videos.list` (1 unité = 50 vidéos).
   * **Soumissions joueurs (`short_submissions`) :** 1 unité `videos.list` par lot.
2. **Filtre Technique Strict (0 unité API supplémentaire pour le check `9:16`) :**
   * `privacyStatus === 'public'` et `embeddable === true`.
   * `duration <= 60s` et pas de restriction géographique bloquante globale.
   * **Vérification vrai Short `9:16` :** Requête HTTP `HEAD https://www.youtube.com/shorts/{video_id}` → accepter uniquement si réponse `200 OK` (une vidéo horizontale classique renvoie une redirection `303` vers `/watch`).
   * **Filtre d'âge (anti-inflation) :** 90 % de vidéos publiées depuis `>= 14 jours`.
3. **Filtre Engagement & Heuristiques Anti-Compilation :**
   * Ratio `likes / views >= 0.03` (3 % min) et volume minimum de commentaires.
   * Rejet regex pré-IA des titres évidents de compilations/reposts (`"compilation"`, `"memes that"`, `"daily dose"`, `"tiktoks that"`, `"part 1/2"`, etc.) et des chaînes blacklistées.
4. **Jury IA Texte (Gemini Flash-Lite — Sortie JSON stricte) :**
   * **Décision actée :** Analyse **texte uniquement** (titre, description tronquée, tags, nom de chaîne, top 5–10 commentaires) via **`gemini-2.5-flash-lite`** (le plus petit / moins cher des modèles Gemini Flash actifs).
   * Renvoie un JSON structuré :
     * `is_valid_original` (`bool` : rejette compilations, reposts évidents, *brainrot* générique, pubs, contenus trop clivants/NSFW)
     * `clean_title` (titre propre sans `#shorts #fyp #viral`)
     * `theme` (parmi les 8 thèmes officiels)
     * `quality_score` (`1` à `10`)
     * `rejection_reason` (si rejeté)
5. **Supervision Humaine (Mini interface / CLI Admin) :**
   * Au lancement (Phase 0), les lots validés par l'IA passent par un **contrôle rapide par le fondateur** (validation par chaîne ou revue par échantillon/cas limites `quality_score` 5–7) avant passage en `status = 'active'`.

### 6.2 Tarifs des Modèles Gemini Flash Disponibles (21 novembre 2026) & Coût Retenu

**Modèles Flash retirés ou en fin de vie (à ne pas utiliser) :**
* `gemini-2.0-flash` / `gemini-2.0-flash-lite` : **éteints** depuis le 1er juin 2026.
* `gemini-2.5-flash` : **déprécié / restreint** — routage automatique vers `gemini-3.5-flash-lite` au **1er décembre 2026**.
* `gemini-3.1-flash-lite-preview` : **éteint** (remplacé par `gemini-3.1-flash-lite` GA).

**Modèles Gemini Flash / Flash-Lite actifs au 21 novembre 2026 (coût estimé en texte seul pour 10 000 Shorts = ~6M tokens input + ~1.2M tokens output) :**

| Modèle actif | Statut (Nov. 2026) | Input / 1M | Output / 1M | 10k Shorts (Standard) | 10k Shorts (Batch -50 %) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **`gemini-2.5-flash-lite`** *(Retenu)* | Actif (pas de fin annoncée) | **`$0.10`** | **`$0.40`** | **`$1.08`** | **`$0.54`** |
| **`gemini-3.1-flash-lite`** *(Repli 1)* | GA stable | `$0.25` | `$1.50` | `$3.30` | `$1.65` |
| **`gemini-3.5-flash-lite`** *(Repli 2)* | GA actuel Flash-Lite | `$0.30` | `$2.50` | `$4.80` | `$2.40` |
| **`gemini-3.6-flash`** | Flash génération précédente | `$0.75`* | `$3.75`* | `$9.00` | `$4.50` |
| **`gemini-3.8-flash`** | Dernier Flash | `$0.75`** | `$3.75`** | `$9.00` | `$4.50` |

*\* Tarif réduit vs `$1.50 / $7.50`.*  
*\*\* Tarif de lancement valable jusqu'au 31 déc. 2026, puis `$1.50 / $7.50` au 1er janv. 2027.*

**Protocole de benchmark Jury IA (Phase 0) :**  
Plutôt que de payer trop cher a priori, on évalue les modèles sur un même échantillon supervisé (ex. 100 à 200 Shorts incluant de vrais originaux et des pièges compilations/reposts) **dans cet ordre croissant** :
1. **Round 1 :** `gemini-2.5-flash-lite` *(le moins cher : ~$1.08 / 10k Shorts, ~$0.11 / mois en croisière)*
2. **Round 2 (si précision insuffisante) :** `gemini-3.5-flash-lite` *(~$4.80 / 10k Shorts)*
3. **Round 3 (si précision insuffisante) :** `gemini-3.8-flash` *(~$9.00 / 10k Shorts)*

On s'arrête dès le premier modèle qui atteint un taux de précision satisfaisant (rejet compilations/reposts, propreté des titres, justesse du thème). Le modèle actif est piloté par variable d'environnement (`GEMINI_MODEL`).

### 6.3 Maintenance & Détection `Lost Media`
* Un cron hebdomadaire interroge `videos.list` par lots de 50 IDs (10 000 cartes = seulement **200 unités** sur les 10 000 gratuites quotidiennes).
* Pour chaque Short :
  * Mise à jour `view_count`, `like_count`, `comment_count`, `engagement_rate`.
  * Vérification des franchissements de seuils → promotion de `current_rarity` (et déclenchement automatique du statut `Early Pull` pour les cartes tirées plus bas).
  * Si la vidéo n'est plus retournée par l'API, est passée en privé ou `embeddable === false` → bascule en `status = 'lost_media'`.

---

## 7. Feuille de Route d'Exécution (Incrémentale)

### Phase 0 — Calibration Data & POC Minimaliste *(Prochaine étape)*
1. **Infra & DB :** Mise en place `docker-compose.yml` (PostgreSQL 16) + schéma initial du catalogue.
2. **Pipeline Curation v0 & Benchmark Jury IA :** Script d'aspiration sur une première Seed List de **100 à 150 chaînes créateurs originales** (réparties sur les 8 thèmes) + check `HEAD /shorts/{id}` + rounds de tests texte seul sur un échantillon de 100–200 vidéos dans l'ordre **`gemini-2.5-flash-lite` → `gemini-3.5-flash-lite` → `gemini-3.8-flash`** avant de lancer l'ingestion de 3 000–5 000 vidéos.
3. **Supervision & Calibration statistique :** Revue manuelle par le fondateur + génération des courbes réelles de distribution des vues/likes par thème pour **verrouiller les seuils définitifs de rareté** (`Common` → `Legendary`).
4. **Back-end v0 + Front POC minimaliste :** Endpoint `open_booster` avec la vraie table de probabilités (incluant God Packs et Holo) + mini interface web basique permettant d'ouvrir des boosters en boucle et d'inspecter les Shorts tirés.

### Phase 1 — V1 Complète (Back-end Jeu + Front Fonctionnel PWA)
1. Auth maison mobile-ready (Mode Invité + OAuth2 Google/Discord + fusion de session + support Cookies & Bearer JWT).
2. Économie complète (`Shards`, recharge continue 4h/max 3, tutoriel 5 boosters, recyclage + bonus `Lost Media`, boosters thématiques).
3. Progression solo (Score de collection, complétion par thème/créateur, quêtes quotidiennes, succès).
4. Social V1 : Échanges 1v1 par lien/code, soumission communautaire de Shorts, parrainage, vitrine exportable `/@username`, back-office séries limitées numérotées.
5. Support **PWA** (manifest, installation écran d'accueil, notifications Web Push pour la recharge des boosters) + Cron hebdomadaire de refresh & `Lost Media`.

### Phase 2 — Direction Artistique, Polish 3D & V2 (PvP / Classements / Mobile)
1. Session dédiée de Direction Artistique (identités visuelles par thème, shaders Holo, animations God Pack, finalisation du nom).
2. Intégration du rendu 3D du POC initial sur la stack V1.
3. Conception et ajout des **Duels / PvP** et des **Classements (Leaderboards)**.
4. *(Optionnel selon traction)* Packaging ou client **Mobile iOS / Android** (Capacitor ou React Native) connecté directement à l'API REST existante.
