# Visite d’autres îles — Documentation technique

> **Statut** : Lots 1 (Backend), 2 (Moteur 3D) et 3 (Front App) implémentés le 28/12/2026.  
> Embarquement avec Lazare, billet au Courrier et traversée : 30/12/2026 (section 4).

---

## 1. Règles fonctionnelles verrouillées

| Sujet | Règle en place |
| --- | --- |
| **Modèle** | Asynchrone (snapshot serveur). Le visiteur se déplace avec **son propre avatar** ; l’**hôte** se promène sur son île comme habitant prioritaire (saluable, bulle `@hote` → FloydBook). |
| **Accès** | Les membres d’un même Ciné-Club se visitent toujours ; les autres ont besoin d’une **invitation** (7 jours par défaut). Aucun réglage. Comptes invités (`is_guest = true`) non visitables (404). Visiter sa propre île redirige vers `/`. |
| **Fuseau & lumière** | L’ambiance `jour` / `soir` / `nuit` est calculée sur le **fuseau horaire de l’hôte** (`user.timezone`, synchronisé automatiquement depuis le navigateur). |
| **Boby & kiosque à boosters** | **Absents** sur les îles visitées : ni kiosque, ni son chemin/halo/obstacles/file d’attente, ni Boby, ni `<BulleBoby />`. |
| **Cinéma — Brouillard de guerre** | **Dimanche 20h00** verrouillage → **Dimanche 20h01** levée du brouillard. Avant 20h01 : programmation **secrète** (`rooms: []`, cadres `?` bordeaux/or, écrans « Programmation secrète », aucune bande-annonce). Après 20h01 : affiches visibles, entrée en salle + bandes-annonces jouables directement, `FeuilleProgrammation` en lecture seule. |
| **Cinéma — Bureaux** | Porte visible dans le hall mais **fermée (« Réservé au staff »)** : entrée bloquée, message neutre (toast, jamais Boby). |
| **Maison de l’hôte** | Visitable avec les meubles du champ `decor` (`'lit'`, `'coiffeuse'`, `'canape'`). L’**armoire est fermée et totalement non interactive** (aucune bulle, aucun raycast). |
| **Vidéoclub** | **Rayons** : collection entière de l’hôte (chargement lazy), **100 % lecture seule** (zéro action : pas de recyclage, programmation, craft, Album, échange ni ajout aux souhaits ; `locked_in_top5_week` et `is_locked_for_trade_or_recycle` nettoyés avant dimanche 20h01). **Meuble central (`offres`)** : offres `OPEN` de l’hôte (`public` + `club` si club partagé, jamais `blind`) ouvrant `/swap/:code`. |
| **Ciné-Club** | Affiche toujours **le tableau de tes propres clubs** (`useTableauMural`), quelle que soit l’île visitée (zéro fuite de post-its privés). |
| **Poste** | Au comptoir de Floyd : permet d’envoyer un **Coup de bec** (1/jour, réutilise FloydBook). |
| **HUD de visite** | Bouton Téléphone, bouton `OPEN` et Bobines **masqués**. En haut : capsule **« Île de `@hote` »** (heure locale + lien FloydBook) et bouton **« Rentrer »**. |

---

## 2. Cartographie des fichiers

### Backend (`backend/`)
- **Modèles** :
  - `backend/app/models/user.py` : colonne `island_access_mode`, gardée pour les anciennes lignes mais plus lue.
  - `backend/app/models/island.py` :
    - `IslandInvitation` : `host_user_id`, `guest_user_id` (nullable : nominatif si rempli, code partageable si `None`), `code` (unique), `expires_at`, `revoked_at`, `max_uses`, `use_count`.
    - `IslandInvitationUse` : `(invitation_id, user_id, first_used_at)` — garantit l’idempotence de `max_uses` par visiteur (rafraîchir ou parcourir `/inventory` et `/cards/{id}` ne consomme pas une 2e utilisation, mais révoquer l’invitation coupe l’accès immédiatement à tous).
  - `backend/app/models/__init__.py` : exports `IslandInvitation`, `IslandInvitationUse`.
- **Migration Alembic** :
  - `backend/alembic/versions/0024_island_visits.py` (`0023_booster_max_charges_3 -> 0024_island_visits`).
- **Service & Routes** :
  - `backend/app/services/island_service.py` : contrôle d’accès (`check_island_access`), snapshot (`get_island_snapshot`), collection lecture seule (`get_island_inventory`, `get_island_card_detail`), destinations et invitations.
  - `backend/app/api/routes/islands.py` (monté dans `backend/app/main.py`).
- **Tests** :
  - `backend/tests/test_islands.py` (4 scénarios complets sur PostgreSQL : accès/codes/révocation, nominatif/expiré/club, billet au Courrier, destinations, brouillard dimanche 20h01 + sanitization inventaire/carte, fuseau + offres `public`/`club`/`blind` + filtrage amis).

### Moteur 3D (`app/src/monde/`)
- `app/src/monde/types.ts` : `ModeMonde`, `FilmSalle.bandeAnnonce`, `Lieu.renommer`, paramètre `secret` sur `Lieu.affiches`.
- `app/src/monde/panneaux.ts` : `renommerEnseigne()` (mise à jour de texture en place, zéro recréation WebGLRenderer) + `toileSecrete()` sur `Affiche` et état « Programmation secrète » sur `EcranSalle`.
- `app/src/monde/batiments.ts` : `maison()` retourne `{ renommer(pseudo) }`.
- `app/src/monde/village.ts` : `creerVillage(pseudo, { avecFontaine, avecGuichet })` — quand `avecGuichet: false`, omet le kiosque, son embranchement de chemin, ses halos, ses obstacles (`guichet` + `BOBY`), son `PointAction` et sa file d’attente.
- `app/src/monde/interieurs.ts` : propage `secret` aux affiches du hall et aux écrans des 5 salles.
- `app/src/monde/maisons.ts` : `creerMaison(decor)` pose les meubles (`'lit'`, `'coiffeuse'`, `'canape'`) avec obstacles et sièges avant `new Navigateur(terrain)`.
- `app/src/monde/habitants.ts` : support de `hote` comme habitant prioritaire sur son île (dédoublonné avec `amis`).
- `app/src/monde/moteur.ts` :
  - `Reglages` étendus : `mode`, `cleIle`, `hote`, `departInitial`, `actionsDesactivees`, `secret`, `decor`.
  - Mode `'visiteur'` : Boby jamais monté ni cliquable ; `sessionStorage` (`filmarena_monde_v1`) ni lu ni écrit (ta position chez toi reste intacte au retour).
  - Réutilise le même `WebGLRenderer` au changement d’île ; invalide uniquement `'village'` si `avecGuichet` change et `'maison'` si `decor` change.
  - `actionsDesactivees` filtre à la fois la proximité (`majProche`) et le raycast (`toucher`).
- `app/src/monde/MondeStage.tsx` : conserve le singleton `monde` entre deux îles, gère `portesBloquees`, `onMessage` (sans `<BulleBoby />` en visite) et la lecture directe de `filmEnSalle.bandeAnnonce`.
- `app/src/monde/libelles.ts` : `libelleActionVisite()`.

### Front App (`app/src/`)
- **API & voyage** :
  - `app/src/api/client.ts` : `ApiError.data` conserve les payloads d’erreur JSON structurés (ex. 403 `ISLAND_INVITE_REQUIRED`).
  - `app/src/api/types.ts` & `app/src/api/api.ts` : types `IslandSnapshot`, `IslandInvitationItem`, `IslandDestination`, `IslandInviteRequiredPayload` et méthodes `api.getIsland*` / `api.*MyIsland*`.
  - `app/src/hooks/useVoyageIle.ts` : `visiter(username, code)`, `rentrer()`, `ouvrirCollection(...)`, `ouvrirCassette(...)`, mémorisation de session du code par hôte (`filmarena_ile_code:<handle>`).
- **Pages & composants** :
  - `app/src/pages/VisiteIlePage.tsx` & `VisiteIlePage.module.css` : page principale `/ile/:handle` + wrappers `VisiteVideothequePage` (`/ile/:handle/tapes`) et `VisiteCassettePage` (`/ile/:handle/tape/:cardId`).
  - `app/src/pages/TapesCaddyPage.tsx`, `app/src/pages/TapeDetailPage.tsx`, `app/src/components/cassette/Recto.tsx` : mode `visite` 100 % lecture seule.
  - `app/src/App.tsx` : routes `/ile/:handle*` (et `'/ile/'` dans `FULLSCREEN_PREFIXES` pour masquer le téléphone tout en gardant `Toast`).

---

## 3. Contrats API

### Endpoints visiteur (authentifiés)
- **`GET /api/islands/{username}?code=XXXX`**
  - `200 OK` :
    ```json
    {
      "access_reason": "owner | club | invitation",
      "host": {
        "user_id": "...",
        "username": "Milo",
        "is_me": false,
        "avatar": { "espece": "renard", "fourrure": 0, "tenue": "mariniere", "chapeau": "beret", "accessoire": "clap" },
        "mood": "premier_rang",
        "timezone": "America/Los_Angeles",
        "poked_today": false
      },
      "programming": {
        "week_key": "2026-W52",
        "fog_lifted": false,
        "secret": true,
        "opens_at": "2026-12-27T19:01:00+00:00",
        "rooms": []
      },
      "offers": [
        { "trade_id": "...", "share_code": "MILO2026", "audience": "public", "required_rarity": "rare", "card_id": "...", "video_id": "...", "title": "...", "poster_path": "/...", "rarity": "rare", "expires_at": "..." }
      ],
      "friends": [
        { "user_id": "...", "username": "...", "avatar": { "..." : "..." } }
      ],
      "decor": ["lit", "coiffeuse", "canape"]
    }
    ```
  - `403 Forbidden` (non invité) :
    ```json
    {
      "detail": {
        "code": "ISLAND_INVITE_REQUIRED",
        "message": "L'île de @Milo est accessible uniquement sur invitation.",
        "host": { "username": "Milo", "avatar": { "..." : "..." } }
      }
    }
    ```
  - `404 Not Found` : joueur inexistant ou compte invité (`is_guest = true`).
- **`GET /api/islands/{username}/inventory?code=XXXX&video_id=...&limit=500`** → `UserCardOut[]` sanitisé (lecture seule).
- **`GET /api/islands/{username}/cards/{card_id}?code=XXXX`** → `UserCardOut` sanitisé (404 si recyclée ou en attente au comptoir).

### Endpoints gestion hôte (compte lié requis)
- **`GET /api/islands/me/invitations`** → `{ invitations[] }`
- **`POST /api/islands/me/invitations`** → body `{ guest_username?, expires_in_hours?, max_uses? }` → `201` `IslandInvitationItem`
- **`DELETE /api/islands/me/invitations/{invitation_id}`** → `204` (révocation immédiate)
- **`GET /api/islands/me/guest?username=`** → le joueur qui porte exactement ce pseudo (casse, accents et espaces pardonnés), ou `null` : `{ user_id, username, avatar, access: "club" | "invited" | "today" | null }`. Jamais de liste.
- Limites par pseudo : `MAX_NAMED_INVITATIONS` (5 en cours), une invitation par jour (heure de Paris) et par joueur, même annulée. Le lien partagé n'écrit à personne : il n'est pas concerné.
- **`GET /api/islands/me/destinations`** → `[{ user_id, username, avatar, reason: "club" | "invitation", expires_at }]`, invitations d’abord

---

## 4. Lazare, le billet et la traversée (30/12/2026)

- **Partir** : `MondeStage` reçoit `traversee={{ libelle, partir }}` et pose le bouton dans la bulle de Lazare. Chez soi (`HomePage`), il ouvre `components/ile/FeuilleEmbarquement.tsx` (Partir / Inviter). En visite, il ramène chez soi.
- **Inviter** : pseudo exact, ou billet à scanner (`BilletQr.tsx`, QR code fait avec `uqr`). Un seul lien actif à la fois ; `/ile/*` est déclaré aux liens universels iOS et Android.
- **Être invité** : inviter par pseudo crée une notification `island`, affichée au Courrier au nom de Lazare ; son lien est `/ile/@hote?code=…`. Annuler l’invitation retire le billet.
- **Traversée** : `monde/Traversee.tsx`, à l’aller et au retour. Une île déjà abordée dans la session ne la rejoue pas (`estAborde`).
- **Arrivée** : `DEBARCADERE` (`monde/position.ts`), sur le quai, au pied de la passerelle.
- **Lien ouvert sans compte** : gardé en session (`garderEscale`), puis ouvert après la connexion et le tutoriel.

---

## 5. Tests & île de démonstration locale

- **Tests automatisés backend** :
  ```bash
  docker exec mememasters-backend pytest tests/test_islands.py -v
  ```
- **Île de démo créée en base locale** :
  - Hôte : **`@Milo`** (fuseau `America/Los_Angeles`, 10 cassettes, 1 offre publique `MILO2026`, maison meublée `['lit', 'coiffeuse', 'canape']`).
  - Code d’invitation : **`MILO2026`**
  - Accès direct : `/ile/@Milo?code=MILO2026` (ou `/ile/@Milo` pour tester le 403).
