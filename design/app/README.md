# App MemeMasters : carte, wireframes et spec des écrans

> **Statut :** structure validée le 22/11/2026. Les maquettes haute fidélité (23/11) sont dans [`hifi/`](hifi/), aperçus dans `previews/` ; pour développer, lire d'abord [HANDOVER_DEV.md](HANDOVER_DEV.md).
> **Pour qui :** l'agent ou la personne qui développe l'app (navigation, menus, compte, écrans hors ouverture de booster).
> **Source vivante :** le canvas Design, page « Wireframes · App » : https://claude.ai/artifact/4tQpYF33K15tFp5w3Nko2Z
> **Documents liés :** [SPEC_V1](../../docs/SPEC_V1.md) · [Manifeste de game design](../../docs/MANIFESTE_GAME_DESIGN.md) · [Contraintes UX mobile](../../docs/docs_03_retour_poc_et_contraintes_ux.md) · [Direction mini-cassette](../cassette/README.md)
> **Brief prêt à donner à un agent :** [BRIEF_AGENT_DEV.md](BRIEF_AGENT_DEV.md)
> **En cas de conflit sur une règle de jeu, le manifeste fait foi.**

## Ce qui est décidé

1. **5 onglets : HOME · TAPES · SWAP · CLUB · ME.** CLUB regroupe la communauté : votes, propositions de Shorts, Hall of Fame.
2. **La boutique est dans l'accueil**, pas dans un onglet.
3. **On commence en invité.** Le compte invité est créé au premier lancement, sans rien saisir. La création d'un vrai compte (Google ou Discord, puis @pseudo) est proposée à la fin du tuto, depuis ME, et dès qu'on touche une fonction verrouillée. Rien de ce qui a été tiré n'est perdu.
4. **L'ouverture de booster est déjà conçue** : c'est le POC `web/` (caddy 3D, loquet, étuis). La lecture d'une cassette est le prototype `prototypes/cassette/`.
5. **L'écran Collection a son design** : les compartiments du caddy ([`reference/caddy-collection.dc.html`](reference/caddy-collection.dc.html), aperçu [ici](previews/caddy-collection.png)).
6. **Le style visuel part du POC d'ouverture** : fond studio sombre, Michroma, afficheur LCD vert en VT323, touches alu crème, voyant REC, étiquettes au feutre. Les valeurs exactes sont dans [`reference/socle-poc.dc.html`](reference/socle-poc.dc.html) et `web/styles.css`. Pas de nouvelle police ni de nouvelle palette sans validation.
7. **Le texte de l'app est en anglais** (SPEC_V1 : 100 % anglais / global).

Les wireframes sont gris exprès : ils fixent la structure, le contenu et les liens entre écrans, pas le style.

## Voir les wireframes

- **Images :** un PNG par écran dans [`previews/`](previews/), en 2x.
- **Version cliquable en local**, sans claude.ai :
  ```bash
  python3 -m http.server 4175 --bind 127.0.0.1 --directory design/app
  ```
  puis ouvrir http://127.0.0.1:4175. Les liens dans les écrans mènent aux autres écrans, comme le mode Play du canvas. L'entrée `app-wireframes` de `.claude/launch.json` fait la même chose.
- **Régénérer les PNG** après une modification (serveur ci-dessus lancé, Google Chrome installé) :
  ```bash
  design/app/render-previews.sh
  ```

Les sources `*.dc.html` sont au format du canvas Design. `index.html` + `dc-lite.js` les affichent hors du canvas (sous-ensemble du format : `{{…}}`, `<sc-for>`, `<sc-if>`, `<helmet>`). Si un écran est modifié sur le canvas, recopier son fichier ici.

## La carte

![Carte de l'app](previews/wf-carte.png)

## Règles communes à tous les écrans

- **Barre d'onglets** présente sur les écrans des 5 onglets et leurs sous-écrans. Elle disparaît dans les parcours plein écran : premier lancement, tuto, ouverture, walkout, récap, lecture, feuille de recyclage.
- **Écrans verrouillés pour un invité** (contour pointillé sur la carte) : tout SWAP, et dans CLUB les votes, les propositions et « mes propositions ». Un invité qui y arrive voit un écran verrouillé qui renvoie vers « Créer mon compte ». Le Hall of Fame reste ouvert.
- **Haut d'écran des onglets** : titre, compteur de Shards (qui mène à la boutique), cloche des notifications. ME remplace la cloche par les réglages.
- **Contraintes mobiles** de [docs_03](../../docs/docs_03_retour_poc_et_contraintes_ux.md) et SPEC_V1 §5.6 : `100dvh`, jamais plus de 5 iframes YouTube montées, miniatures statiques dans les grilles, son coupé par défaut si le navigateur bloque, `pointer-events: none` sur les iframes.
- **Cibles tactiles** de 44 px minimum.

## Les écrans

Les routes sont une proposition. « Backend » cite les routes FastAPI existantes (`backend/app/api/routes/`) ; « Manque » liste ce qui n'existe pas encore côté serveur.

### 1 · Entrée et compte

| Écran | Wireframe | Route proposée | Contenu et actions | Backend |
|---|---|---|---|---|
| Premier lancement | [png](previews/wf-lancement.png) · [source](wireframes/wf-lancement.dc.html) | `/welcome` | Logo, accroche, animation d'intro. « Start playing » crée le compte invité et lance le tuto. « I already have an account » mène au compte. | `POST /api/auth/guest` |
| Tutoriel | [png](previews/wf-tuto.png) · [source](wireframes/wf-tuto.dc.html) | `/tutorial` | 4 étapes : ouvrir un pack, lire une cassette, recycler un doublon, proposer le compte. 5 packs offerts. « Skip ». | `POST /api/auth/tutorial/complete`, `GET /api/boosters/status` |
| Créer mon compte | [png](previews/wf-compte.png) · [source](wireframes/wf-compte.dc.html) | `/account` | Étape 1 : Google ou Discord. Étape 2, au retour d'OAuth : choisir son @pseudo, avec la disponibilité. Liste de ce que ça débloque. « Not now ». | `GET /api/auth/oauth/{provider}/authorize`, `POST /api/auth/oauth/{provider}/callback`, `PATCH /api/auth/me/username`, `GET /api/auth/me` |

### 2 · Accueil (HOME)

| Écran | Wireframe | Route proposée | Contenu et actions | Backend |
|---|---|---|---|---|
| Accueil | [png](previews/wf-accueil.png) · [source](wireframes/wf-accueil.dc.html) | `/` | Bandeau d'événement, scène du caddy 3D (POC), recharges « Ready 2/3 · next in 02:14 », « Eject a 5-pack » et « Shop », 3 quêtes du jour, dernier gros tirage de la commu. | `GET /api/boosters/status`, `GET /api/quests`. **Manque :** le dernier gros tirage (fil du Hall of Fame) |
| Quêtes | [png](previews/wf-quetes.png) · [source](wireframes/wf-quetes.dc.html) | `/quests` | Onglets Daily / Weekly / Achievements, progression, « Claim », fragments de booster (5 = 1 pack). | `GET /api/quests`, `POST /api/quests/{quest_code}/claim`, `GET /api/achievements`. **Manque :** fragments de booster |
| Notifications | [png](previews/wf-notifs.png) · [source](wireframes/wf-notifs.dc.html) | `/notifications` | Offre d'échange, carte montée (Early Pull), recharges prêtes, Lost Media, votes atteints, événement. Chaque ligne mène à son écran. | **Manque :** liste des notifications, notifications push |
| Événement | [png](previews/wf-event.png) · [source](wireframes/wf-event.dc.html) | `/event/:slug` | Visuel, chrono, compteur de numérotés (312 / 500), règles de la série, « Open an event pack », premiers numéros tirés. Les séries ne sont exposées qu'en admin (`/api/admin/special-editions`). **Manque :** endpoint public de l'événement en cours, liste des premiers numéros |

### 3 · Ouvrir un booster

| Écran | Wireframe | Route proposée | Contenu et actions | Backend |
|---|---|---|---|---|
| Boutique | [png](previews/wf-boutique.png) · [source](wireframes/wf-boutique.dc.html) | `/shop` | Pack gratuit (recharges), pack global 250 Shards, 8 packs à thème 320 Shards, fragments. Pas d'argent réel en V1. | `POST /api/boosters/open` avec `booster_type` = `global` ou `theme:<code>` |
| Ouverture | [png](previews/wf-ouverture.png) · [source](wireframes/wf-ouverture.dc.html) | `/open` | **Déjà fait dans `web/`.** Les 5 étuis un par un, le plus rare en dernier, « Reveal all ». | `POST /api/boosters/open` |
| Walkout | [png](previews/wf-walkout.png) · [source](wireframes/wf-walkout.dc.html) | (dans `/open`) | Seulement si Legendary ou mieux : flash, silhouette, révélation avec le son. Durées et règle « skip » : Manifeste §6.2–6.3. | Données du tirage |
| Récap du booster | [png](previews/wf-recap.png) · [source](wireframes/wf-recap.dc.html) | (dans `/open`) | Les 5 cassettes (NEW, DUP), la meilleure avec « tu es le 47e », badge First Pull, recycler le doublon, partager, pack suivant. | `POST /api/cards/{card_id}/recycle`. **Manque :** rang de possession (« 47e »), image de partage du tirage |

### 4 · Collection (TAPES)

| Écran | Wireframe | Route proposée | Contenu et actions | Backend |
|---|---|---|---|---|
| Caddy | [png](previews/wf-caddy.png) · [source](wireframes/wf-caddy.dc.html) · **design :** [png](previews/caddy-collection.png) | `/tapes` | Recherche, tri, filtres (All, New, Duplicates, Lost Media, Numbered), un compartiment par archétype avec les cassettes debout et une case « +338 » pour ce qui manque. | `GET /api/inventory`, `GET /api/inventory/stats` |
| Compartiment | [png](previews/wf-compartiment.png) · [source](wireframes/wf-compartiment.dc.html) | `/tapes/:archetype` | Progression de l'archétype, vue par rareté ou par créateur, filtres de rareté, grille, sets par créateur. | `GET /api/inventory`, `GET /api/inventory/stats` |
| Fiche cassette | [png](previews/wf-cassette.png) · [source](wireframes/wf-cassette.dc.html) | `/tape/:cardId` | Étui fermé et ses états (manifeste §1 et [variantes](../cassette/previews/mc-variantes.png)), « Flip » pour le verso (stats), puces rareté / finition / archétype / tag, historique. Actions : Play, Swap, Showcase, Recycle. | `GET /api/inventory`. **Manque :** rang de possession, historique d'échange |
| Lecture | [png](previews/wf-lecture.png) · [source](wireframes/wf-lecture.dc.html) | `/tape/:cardId/play` | **Déjà prototypé dans `prototypes/cassette/`.** Écran de caméscope, Display (stats + lien YouTube), Eject. | Embed YouTube |
| Recycler | [png](previews/wf-recycler.png) · [source](wireframes/wf-recycler.dc.html) | feuille sur la fiche | Calcul des Shards (base × finition), avertissement « la finition est perdue », lien « Swap it instead ». | `POST /api/cards/{card_id}/recycle` |

### 5 · Échanges (SWAP) · compte requis

| Écran | Wireframe | Route proposée | Contenu et actions | Backend |
|---|---|---|---|---|
| Mes échanges | [png](previews/wf-swap.png) · [source](wireframes/wf-swap.dc.html) | `/swap` | Compteur 2/5 par jour, bonus du jour, « New offer », « Mystery swap », onglets Received / Sent / Wishlist. | `GET /api/trades`. **Manque :** wishlist, échange mystère, bonus quotidien d'échange |
| Nouvelle offre | [png](previews/wf-swap-offre.png) · [source](wireframes/wf-swap-offre.dc.html) | `/swap/new` | 1 choisir sa cassette (doublons d'abord), 2 ce qu'on veut en retour (n'importe quelle carte de même rareté, ou dans sa wishlist). Pré-rempli depuis une fiche ou un profil. | `POST /api/trades` |
| Lien d'échange | [png](previews/wf-swap-lien.png) · [source](wireframes/wf-swap-lien.dc.html) | `/swap/:code` (côté créateur) | Cassette verrouillée, code, lien, chrono 24 h, Share / Copy / Cancel. | `POST /api/trades/{share_code}/cancel` |
| Offre reçue | [png](previews/wf-swap-recu.png) · [source](wireframes/wf-swap-recu.dc.html) | `/t/:code` | Ce qu'on reçoit, ce qu'on donne (même rareté), choix parmi ses cassettes, bonus si c'est nouveau, Decline / Send my tape. Le créateur valide en dernier. | `GET /api/trades/{share_code}`, `POST /api/trades/{share_code}/propose`, `POST /api/trades/{share_code}/accept` |

### 6 · Communauté (CLUB)

| Écran | Wireframe | Route proposée | Contenu et actions | Backend |
|---|---|---|---|---|
| Club | [png](previews/wf-club.png) · [source](wireframes/wf-club.dc.html) | `/club` | Onglets Vote / My picks / Hall of Fame, « Suggest a Short », liste des Shorts proposés avec votes (x / 50, jours restants) et bouton Vote. | `GET /api/submissions/me`. **Manque :** liste publique des propositions, votes |
| Proposer un Short | [png](previews/wf-proposer.png) · [source](wireframes/wf-proposer.dc.html) | `/club/suggest` | URL, aperçu, vérifications automatiques, 3 par jour, récompense si accepté. | `POST /api/submissions` |
| Hall of Fame | [png](previews/wf-halloffame.png) · [source](wireframes/wf-halloffame.dc.html) | `/club/hall-of-fame` | Tirage de la semaine, filtres (Iconic, Mythic, God Packs, #1), fil des gros tirages. | **Manque :** fil des gros tirages |

### 7 · Profil (ME)

| Écran | Wireframe | Route proposée | Contenu et actions | Backend |
|---|---|---|---|---|
| Mon profil | [png](previews/wf-profil.png) · [source](wireframes/wf-profil.dc.html) | `/me` | Bandeau invité vers le compte, identité, stats, vitrine de 6, badges, complétion par archétype, partage. | `GET /api/auth/me`, `GET /api/inventory/stats`, `GET /api/showcase/{username}`, `GET /api/achievements` |
| Modifier la vitrine | [png](previews/wf-vitrine.png) · [source](wireframes/wf-vitrine.dc.html) | `/me/showcase` | 6 emplacements de base, jusqu'à 8 en achetant +1 pour 500 Shards (manifeste §10.3 ; le wireframe dit encore « 3 à 6 »), réordonner, export image story 9:16 ou post 16:9. | `PUT /api/showcase`, `GET /api/showcase/{username}/export.png?format=story\|og` |
| Profil d'un joueur | [png](previews/wf-joueur.png) · [source](wireframes/wf-joueur.dc.html) | `/@:username` | Identité, stats, vitrine, « Looking for » (wishlist), « Propose a swap », partage. Existe aussi en page web publique. | `GET /@{username}`. **Manque :** wishlist |
| Réglages | [png](previews/wf-reglages.png) · [source](wireframes/wf-reglages.dc.html) | `/settings` | Son, mode rapide (sauter les walkouts), réduire les animations, notifications, compte, parrainage, mentions légales, suppression des données. | `GET /api/referrals/me`, `POST /api/referrals/apply`, `POST /api/auth/logout`. **Manque :** préférences, suppression du compte |

## Écarts à régler avant ou pendant le dev

- **Raretés :** le backend et le composant `mc-cassette` ont 6 raretés (Common → Legendary). Le manifeste en a 7 (Common, Uncommon, Rare, Epic, Legendary, Mythic, Iconic). Les wireframes suivent le manifeste.
- **Backend manquant** (repris des tableaux) : votes sur les propositions, liste publique des propositions, fil du Hall of Fame, événement en cours côté joueur, notifications, wishlist, échange mystère, bonus d'échange quotidien, fragments de booster, rang de possession, historique d'échange d'une cassette, préférences, suppression du compte.
- **Ajouts du manifeste après les wireframes :**
  - l'économie (§10) : série de connexion, relance de quête, emplacements de vitrine, cosmétiques d'avatar et de case, mise en avant d'offre, Shards au premier visionnage ;
  - le hub social « Le Videoclub » (§11). Proposition : il devient l'écran d'arrivée de CLUB, à confirmer.
- **Backend en retard sur le manifeste :** pas de pity, pas de finition Glitch, taux de drop de SPEC_V1.
- **Stack front :** SPEC_V1 §5.1 prévoit React + Vite + TypeScript. Le POC `web/` est en JavaScript sans framework avec Three.js ; sa scène d'ouverture est à intégrer.

## Contenu du dossier

| Chemin | Contenu |
|---|---|
| `wireframes/` | Les 28 sources (`wf-carte` + 27 écrans), copie du canvas au 22/11/2026 |
| `reference/` | Le design retenu de la collection et le socle visuel du POC |
| `previews/` | Un PNG par fichier, en 2x |
| `index.html`, `dc-lite.js` | La visionneuse locale |
| `render-previews.sh` | Régénère les PNG avec Chrome sans interface |
| `BRIEF_AGENT_DEV.md` | Le brief de développement, construit sur le manifeste |
