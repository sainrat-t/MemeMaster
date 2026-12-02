# Prompt pour Antigravity (Gemini) : Box sets, collections fermées et box épinglé (version de test)

> Rédigé le 30/11/2026 par Claude Code (game design et UX-UI de l'app). Antigravity code tout : backend, migration, tests et front. Une question de règle ou d'écran va à Thibaut, pas dans le code.
>
> **C'est un test de mécanique.** Le box set n°01 est composé avec les cassettes du catalogue de dev, qui ne seront pas celles de la V1 en prod. Les règles ci-dessous entreront au manifeste (§21) après le test. D'ici là, **ce brief fait foi**.

## Le brief

Aujourd'hui, nos deux collections n'ont pas de fin. Les barres d'archétype comptent environ 555 cassettes et grossissent chaque semaine. Les sets créateur grossissent aussi. On ajoute des **box sets** : des collections **fermées de 12 cassettes**, figées à la publication, que le joueur peut finir.

La difficulté tient aux maths. Avec le catalogue visé (5 000 cartes, manifeste annexe A), **une cassette précise tombe environ 1 fois tous les 550 à 1 150 packs, quelle que soit sa rareté**. Compléter 12 cassettes précises avec des packs au hasard demanderait environ 2 500 packs.

D'où le **box épinglé** : le joueur épingle un box set, et dans chacun de ses packs, **un emplacement donne une cassette qui lui manque dans ce box**, si la rareté tirée le permet. Les probabilités de rareté, la pity et les walkouts ne changent pas.

Lis d'abord :
1. [`box-set-01-kitchen-experiments.json`](box-set-01-kitchen-experiments.json) : le premier box set, à charger en seed.
2. Dans [`docs/MANIFESTE_GAME_DESIGN.md`](../../docs/MANIFESTE_GAME_DESIGN.md) : §3.3 (probabilités), §3.5 (pity), §10.5 (règle 5 : recycler la dernière copie reste permis), §18.1 (bibliothèque publique), §19.3 (Lost Media), §20.5 (un succès s'affiche après le reveal, jamais pendant).

## 1. Les règles

### 1.1 Un box set

- **12 pistes, plus une bonus**, rangées par rareté :

| Pistes | Rareté | Nombre |
|---|---|---|
| A1–A4 | Common | 4 |
| A5, A6, B1, B2 | Uncommon | 4 |
| B3–B4 | Rare | 2 |
| B5 | Epic | 1 |
| B6 | Legendary (la clé de voûte) | 1 |
| BONUS | Mythic ou Iconic | 0 ou 1 |

- Une piste est une cassette **existante** du catalogue. Une même cassette peut être dans plusieurs box sets.
- **Le contenu est figé à la publication.** On ne modifie pas un box publié ; une nouvelle sélection devient un nouveau box.
- La rareté de la recette se vérifie à la publication. Si une piste monte de rareté ensuite (§19.2), elle garde sa position, affiche sa rareté actuelle, et le box ne change pas.
- **La bonus ne compte pas** dans la complétion : le compteur est sur 12.

### 1.2 Progression et complétion

- Une piste est **possédée** si le joueur en a au moins un exemplaire non recyclé.
- **Compteur** = pistes possédées / pistes comptées. Les pistes comptées sont les 12 pistes, **moins les Lost Media que le joueur ne possède pas**.
  - Une Lost Media possédée compte et s'affiche `ERASED`.
  - Une piste suspendue (§19.3) compte toujours, mais le box épinglé ne peut pas la donner tant qu'elle est hors des tirages.
- **50 %** (6/12, ou la moitié arrondie à l'inférieur des pistes comptées) : **+50 Spools**, une fois.
- **100 %** : **+300 Spools**, une fois, plus une notification.
  - `completed_at` garde la date de la première complétion.
  - Si le joueur repasse sous 100 % (échange, recyclage), il garde la récompense et la date. L'écran montre son compteur réel et le tampon de complétion.
- **Ce qui peut déclencher une récompense** : un pack, un échange accepté, un craft (le jour où il existe), et un refresh du catalogue.
  - Pour le refresh : quand une piste manquante devient Lost Media, elle sort du compte, et le box peut se retrouver complet (11/11). La récompense est alors versée.
- Chaque récompense est versée **une seule fois, garanti en base** (contrainte d'unicité joueur + box + palier), dans la même transaction que l'obtention qui la déclenche.

### 1.3 Le box épinglé

- **Un seul box épinglé par joueur.** Il se change ou se retire quand le joueur veut, sans coût. Pas d'épinglage automatique.
- **Packs concernés** :
  - les packs globaux (gratuits, bonus, achetés en Spools) et les packs thématiques ;
  - **pas les packs du tuto** (§16.4, §16.5).
- **Algorithme**, après le tirage normal des 5 raretés (God Pack et pity compris) :
  1. Choisis **un emplacement au hasard parmi les 5** : c'est l'emplacement du box. Fais-le avant le tri par rareté croissante, que tu ne changes pas.
  2. Les candidates sont les pistes du box épinglé, bonus comprise, qui remplissent toutes ces conditions :
     - même rareté actuelle que celle de l'emplacement ;
     - statut `active` ;
     - **non possédées** par le joueur ;
     - pour un pack thématique, du même archétype que le pack.
  3. S'il y a des candidates, l'emplacement donne l'une d'elles, au hasard. Sinon, il tire une carte normale.
  4. Finition, stickers, série numérotée et compteurs de pity : **exactement comme un tirage normal**. Pour la pity, c'est un tirage.
- Les 4 autres emplacements sont normaux. S'ils tombent par hasard sur une piste du box, elle compte.
- **Ordre de grandeur** : la Legendary clé de voûte n'arrive que quand l'emplacement du box tire une Legendary (1,8 %), soit **environ 55 packs**. Les Common et Uncommon se complètent en quelques jours.
- Clé de config `box_sets.pinned_slot_enabled` (vraie par défaut pour le test). ⚠️ Le box épinglé réduit les doublons, donc le recyclage. Son effet sur l'économie (§10.4) sera simulé par Claude Code avant la prod : garde-le coupable par la config.

### 1.4 Contrôles à la publication (fonction de validation côté backend)

Un box ne passe en `published` que si **tout** passe :

- 12 pistes aux positions A1–B6, avec la recette de rareté du §1.1. Une bonus au plus, Mythic ou Iconic.
- Toutes les cassettes sont `active`, sans `needs_curation_review`, et d'une chaîne qui n'est pas `reserved_collab`.
- **2 pistes au plus par chaîne**, bonus comprise.
- Une cassette est dans **3 box publiés au plus**.
- Deux box publiés partagent **2 pistes au plus**.
- `name` fait 24 caractères au plus.

Une fois publié, le contenu est refusé en modification **au niveau de la base**, pas seulement dans l'API.

## 2. Backend

1. **Modèle** : nouvelles tables, par exemple `box_sets`, `box_set_tracks`, `user_box_pins` (unique par joueur) et `user_box_progress` (paliers versés, `completed_at`).
   - Ne réutilise pas `SpecialEdition` : il porte la logique de séries numérotées (stock, `minted_count`), qui n'a rien à voir ici.
   - Le schéma exact est ta décision de lead tech.
2. **Migration et seed** : charge le box n°01 depuis le JSON, en le passant par la fonction de validation du §1.4.
   - S'il ne passe pas sur un environnement (cassette inactive, etc.), log l'erreur et ne publie pas.
   - Ne contourne pas la validation.
3. **Tirage** : implémente le §1.3 dans `booster_service`.
   - Trace chaque carte donnée par l'emplacement du box (`source = box_slot` + l'id du box), pour mesurer le test.
4. **Progression** : un service unique recalcule le box d'un joueur et verse les paliers. Il est appelé :
   - à l'ouverture d'un pack ;
   - à l'acceptation d'un échange (pour les deux joueurs) ;
   - au recyclage (le compteur baisse, rien n'est repris) ;
   - au refresh du catalogue, pour les Lost Media.
5. **API** :
   - `GET /box-sets` : la liste, avec pour chaque box `owned`, `counted`, `completed_at`, `pinned` et les paliers versés.
   - `GET /box-sets/{slug}` : les pistes, avec position, rareté actuelle, métadonnées de la cassette (comme la bibliothèque), `owned`, le meilleur `card_id` possédé, `erased`, `suspended`.
   - `PUT /box-sets/{slug}/pin` et `DELETE /box-sets/pin`.
   - **Réponse d'ouverture de pack** : pour chaque carte qui est une piste **nouvelle** d'un box (épinglé ou non), `box_track: { slug, name, position, owned, counted }`. Plus, au niveau du pack, `box_rewards: [{ slug, milestone: "half" | "complete", shards }]`.
   - **`UserCardOut`** : `box_tracks: [{ slug, name, position, owned, counted, completed, pinned }]`, pour le garde-fou du §3.5.
6. **Analytics** (`app/src/utils/analytics.ts` et côté serveur), pour lire le test :
   - `box_pin` et `box_unpin` ;
   - `box_track_acquired`, avec la source : box_slot, pack, échange, craft ;
   - `box_milestone`, avec le palier et le nombre de packs ouverts depuis l'épinglage ;
   - `box_last_copy_warning`, avec le choix : confirmé ou annulé.

## 3. Front

Tout le texte affiché est en anglais, comme le reste de l'app. Chaque texte est une action, une donnée ou une conséquence : pas de phrase d'ambiance. Réutilise les composants existants (`LcdPanel`, `SectionLabel`, `ScreenHeader`, `Key`, `CassetteSpine`, les emplacements fantômes et les segments de `CompartmentPage`).

### 3.1 Entrée : le caddy (`/tapes`)

- Au-dessus des compartiments, une section `BOX SETS`. Une ligne par box :
  - le nom ;
  - le compteur `09/12` et 12 segments ;
  - la puce `PINNED` si le box est épinglé ;
  - la puce `★ COMPLETE` si le box a été complété.
- Toucher la ligne ouvre `/box/:slug`.

### 3.2 La page du box (`/box/:slug`)

- **En-tête** : `ScreenHeader` avec le nom ; le retour mène au caddy.
- **Panneau LCD**, construit comme celui de `CompartmentPage` :
  - `09/12` et `3 TO FIND`, puis 12 segments ;
  - le sous-titre du JSON (`Cooking · tests, versus, hacks`) ;
  - les paliers : `6/12 · +50` et `12/12 · +300`, chacun barré une fois versé.
- **Bouton** : `PIN THIS BOX` (`Key`). Une fois épinglé, il devient `PINNED · 1 SLOT PER PACK`, et le toucher propose `UNPIN`. Si un autre box est épinglé : `PIN THIS BOX · REPLACES {NAME}`.
- **La liste des pistes**, une ligne par piste dans l'ordre A1 → B6, puis BONUS :
  - la position (`A1`) et la puce de rareté ;
  - le titre ;
  - le dos de la cassette (`CassetteSpine`).

| État de la piste | Rendu | Toucher mène à |
|---|---|---|
| Possédée | Dos en couleur | `/tape/:cardId` (meilleur exemplaire) |
| Manquante | Emplacement fantôme au contour de la couleur de rareté, titre grisé (la bibliothèque est publique, §18.1) | `/library/:videoId` |
| Lost Media possédée | `ERASED`, sans titre ni données YouTube (§19.3) | `/tape/:cardId` |
| Lost Media non possédée | Retirée de la liste et du compte | — |
| BONUS | Séparée par un filet, avec la mention `NOT COUNTED` | Comme une piste possédée ou manquante |

- **Box complété** : un tampon `★ COMPLETE · {date}` dans le panneau, gardé même si le compteur redescend.

### 3.3 HOME

- **Box épinglé** : sous la scène du caddy, une ligne LCD : `{NAME} 09/12 · 3 TO FIND`. Elle ouvre la page du box.
- **Aucun box épinglé** (et au moins un box publié) : `PIN A BOX SET`, qui ouvre le caddy sur la section `BOX SETS`.
- **Box épinglé complété** : la ligne devient `{NAME} ★ COMPLETE · PIN ANOTHER`.

### 3.4 Ouverture de pack (`OpenBoosterPage`)

- **Pendant le reveal et le walkout, rien ne change** (§20.5).
- **Écran récap** : chaque carte qui est une piste nouvelle porte une puce `{POSITION} · {NAME} {owned}/{counted}`, par exemple `A5 · KITCHEN EXPERIMENTS 12/12`. Ajoute-la aux puces existantes de la carte active (`activeCardPills`).
- **Si le pack déclenche un palier** :
  - à 50 % : un toast `+50 SPOOLS · {NAME} 6/12` ;
  - à 100 % : **en quittant le récap**, une feuille plein écran `BOX SET COMPLETE`. Les 12 dos de la liste s'allument un par un en environ 1,2 s, puis `+300 SPOOLS` s'affiche. Deux boutons : `VIEW BOX` et `DONE`.
  - Avec la réduction des mouvements activée : tout est allumé d'un coup, sans animation.

### 3.5 Garde-fou de la dernière copie

Dans la feuille de recyclage de `TapeDetailPage` et à la sélection d'une carte dans une offre d'échange :

- **Quand il s'affiche** : la carte est le **dernier exemplaire non recyclé** d'une piste d'un box **épinglé ou complété**.
- **Ce qu'il ajoute** : une ligne `LAST COPY · {POSITION} OF {NAME} · {owned}/{counted} → {owned−1}/{counted}`, avant la confirmation.
- **Recycler et échanger restent permis** (§10.5 règle 5). Pas de blocage, seulement l'information.

### 3.6 Bibliothèque (`/library/:videoId`)

- Si la cassette est une piste d'un box, ajoute une puce `{POSITION} · {NAME}`, qui ouvre le box.
- Si le joueur ne la possède pas :
  - box épinglé : `PINNED · CAN DROP IN ANY PACK` ;
  - sinon : `PIN {NAME}`.

### 3.7 Mode hors ligne

Ajoute le box n°01 au mock (`app/src/api/mockFallback.ts`), pour que les écrans ne cassent pas sans backend.

## 4. Tests

1. **Tirage** :
   - Avec une seed fixée : l'emplacement du box ne donne jamais une piste déjà possédée, ni d'une autre rareté que celle tirée.
   - En pack thématique, il ne donne jamais une piste d'un autre archétype.
   - En pack de tuto, il ne s'applique jamais.
2. **Probabilités** : sur 100 000 packs simulés, les fréquences de rareté par emplacement restent celles de §3.3 (± tolérance), avec et sans box épinglé.
3. **Pity** : un pack dont l'emplacement du box donne une Legendary remet `pity_legendary` à 0, comme un tirage normal.
4. **Paliers** :
   - 50 % puis 100 %, chacun versé une seule fois, y compris avec deux ouvertures de pack simultanées ;
   - après un échange qui fait redescendre à 11/12 puis remonter à 12/12 : pas de deuxième versement.
5. **Lost Media** :
   - une piste manquante qui passe Lost Media fait passer le compte à 11/11 et verse la complétion ;
   - une piste possédée qui passe Lost Media reste comptée.
6. **Validation** : chaque règle du §1.4 a un cas qui échoue. Modifier un box publié échoue en base.

## 5. Fini quand

- Le box `KITCHEN EXPERIMENTS` est publié en local, et visible dans le caddy, sur sa page et sur HOME une fois épinglé.
- **Scénario de bout en bout** : le compte invité de dev `dff7bae7…` est à 11/12, il ne lui manque que A5 (Uncommon).
  1. Il épingle le box.
  2. Il ouvre des packs : en 3 ou 4 en moyenne, l'emplacement du box lui donne A5.
  3. Il reçoit la puce sur le récap, puis la feuille `BOX SET COMPLETE`, puis +300 Spools, une seule fois.
- Recycler ensuite A5 affiche le garde-fou, fait passer le compteur à 11/12, et le tampon `★ COMPLETE` reste.
- Les événements d'analytics du §2.6 remontent.
- **Hors de ce brief, ne fais pas** :
  - l'écran d'admin pour composer les box (il viendra dans un brief à part ; d'ici là, le seed et la validation suffisent) ;
  - le sticker de complétion et l'étagère du profil ;
  - les suggestions d'échange et la liste de souhaits automatique ;
  - les box de saison et de collab ;
  - le badge « Box Collector » ;
  - les paliers des barres d'archétype.

  Une question sur l'un d'eux va à Thibaut.
