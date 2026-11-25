# Journal des modifications (OKF Log)

Historique chronologique des évolutions du bundle de documentation **ShortMasters** (du plus récent au plus ancien).

## 2026-11-25 (session game design — quêtes et succès, proposition)
- **Nouvelle section 20** du [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md), **en attente de validation** : elle remplace les quêtes et succès posés par défaut dans `backend/app/db/seed.py`.
- **Quêtes du jour** (§20.2) : 6 quêtes, 3 tirées par joueur à minuit (heure locale) parmi celles qu'il peut faire ; chacune se finit avec les 3 packs gratuits d'une session. +50 Spools chacune, +1 fragment si les 3 sont finies. Reroll 20 Spools, 1/jour. Premier jour fixe, fini avec les packs bonus du tuto.
- **Quêtes de la semaine** (§20.3) : `routine` (4 jours de quêtes du jour finies) toujours présente, plus 2 tirées parmi 7 ; chacune réussit à 95 % ou plus avec 15 packs. +100 Spools chacune, +1 pack si les 3 sont finies. Archétype de la semaine commun à tous.
- **Écartées** : la quête « recycler 2 cartes » (pousse à détruire, contredit §16.1), les quêtes de vote, de proposition et de partage (le volume abîme la qualité), toute quête qui demande de dépenser des Spools.
- **Succès** (§20.5) : 22 badges, 40 paliers, Spools uniquement (11 000 au total) plus les cosmétiques de §4.5. Les surprises de §16.6 (God Pack, pity, Early Pull, Lost Media, séries numérotées) et la case Glitch sont des succès cachés. Récompenses Archivist et set créateur fixées.
- §0 : « Trois rendez-vous » corrigé en « Quatre ». §10.2 renvoie à §20. Backlog §14 : nouvelle ligne.

## 2026-11-24 (session game design — montées de rareté, Lost Media, Tape Report)
- **Nouvelle section 19** du [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md), validée par Thibaut : les deux changements de cassette après tirage (montée de rareté, Lost Media) sont annoncés par une notification et joués dans une séquence animée, le **Tape Report**.
- **Refresh du catalogue** déclenché à la main par Thibaut au lancement, sans jour fixe (planifiable plus tard), au moins tous les 30 jours. Chaque refresh qui change des cartes déclenche un Tape Report.
- **Lost Media** : constatée à 2 refresh espacés d'au moins 7 jours (carte suspendue des tirages dès le 1er), définitive même si la vidéo revient. Elle perd **toutes ses données YouTube** dès le passage (titre, créateur, miniature, stats), parce que les Developer Policies de l'API YouTube limitent leur conservation à 30 jours ; la « carte aux métadonnées figées » de SPEC_V1 §2.4 est abandonnée (règle exacte à faire confirmer par Antigravity et le juriste). Elle garde nos données (rareté figée, archétype, `MM-DV`, dates, case, stickers, série, proposeur), un tampon `ERASED`, un écran `NO SIGNAL` et un compteur public `{N} COPIES LEFT` qui baisse à chaque recyclage. Elle sort des barres d'archétype de ceux qui ne l'ont pas. Badge **Archivist** à 1, 10 et 25.
- **Montée de rareté** : règles §3.2bis inchangées ; les offres d'échange ouvertes qui contiennent la carte sont annulées (comme pour une Lost Media).
- **Notification** : une push par refresh et par joueur, à la fin du refresh mais jamais la nuit (entre 22 h et 9 h heure locale, elle part à 9 h), textes figés en §19.4 ; une push d'effacement ne cite jamais le titre.
- **Tape Report** : lancé tout seul avant HOME à la première ouverture après le refresh ; **toutes** les cassettes changées sont animées (effacements, puis montées de la plus petite à la plus grosse), tap pour la suivante, `SKIP ALL`, écran récap. Animations « RE-RECORD » et « ERASED » storyboardées en §19.6, sans aucune donnée de valeur (Spools, recyclage).
- Planche : [`design/tape-report/tape-report.html`](../design/tape-report/tape-report.html). Brief d'intégration : [`design/tape-report/PROMPT_ANTIGRAVITY_TAPE_REPORT.md`](../design/tape-report/PROMPT_ANTIGRAVITY_TAPE_REPORT.md).

## 2026-11-24 (session game design — onboarding v2, sticker First Tape)
- **Responsabilité :** le game design passe à Claude Code (en plus de l'UX-UI de l'app). L'intégration reste à Google Antigravity.
- **Onboarding v2** (manifeste §16, réécrit) : 4 étapes « Your first tape » → « Reveal the rest » → « Pick your pack » → « Shelve it ». Le recyclage d'un doublon sort du parcours guidé (premier vrai doublon vers J2-J4) et devient une bulle au premier ×2 naturel (§16.6).
- **Premier reveal guidé** (§16.3) : la 1re cassette du pack tuto n°1 s'arrête trois fois, une par étape du reveal (Cassette → Case → Stickers) : bande des 7 raretés, défilé de cases, sticker puis frise des collections actives. Puis le joueur lit cette même cassette avec les vrais boutons : OPEN CASE → PLAY SHORT → EJECT (+5 Spools). Promesse « Shiny cases start at Rare » tenue par la Rare Foil en 5e position (« Told you: Foil. »).
- **Pack tuto n°2** (§16.5) : pack à thème choisi parmi les 9 caddies, 1 Epic garantie (exactement), pas de God Pack. Le doublon garanti de la v1 est abandonné.
- **Sticker `first_tape`** (§4.6) : conditionnel, sur la 1re cassette révélée du tout premier booster de chaque compte, sans limite de date. Piste A retenue par Thibaut : étiquette « My first tape! » écrite à la main avec la date du tirage, papier mat, sans or.
- **`day_one` déplacé** (§4.6) : sur la 1re cassette révélée du premier booster ouvert hors tuto, pour les comptes de la fenêtre Founder.
- **Règles de stickers précisées** (§4.6) : les conditionnels comptent dans le plafond de 3 et sont posés avant le tirage ; les stickers suivent l'exemplaire à l'échange et sont perdus au recyclage, la feuille de recyclage le signale.
- **Correction §4.1** : Prismatique dès Epic et Gold dès Legendary (Epic en God Pack), pour coller aux taux §4.2 et au backend.
- Planche : [`design/onboarding/tuto-premier-reveal.html`](../design/onboarding/tuto-premier-reveal.html). Brief d'intégration : [`design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md`](../design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md).

## 2026-11-23 (taxonomie — 9e archétype `cooking`, `irl` renommé « DIY »)
- **Décision actée :** ajout de l'archétype **`cooking` (Cooking & Food)** comme 9e catégorie marketing ; `irl` renommé **DIY** (code `irl` conservé pour rétrocompatibilité API/DB, même principe que `shards*` → Spools).
- **Critère décisionnel** (manifeste §2.1) : résultat final destiné à être mangé → `cooking`, sinon → `irl` ; en cas de doute le jury IA tranche pour `irl`.
- **Migration :** cartes et chaînes food existantes reclassées `cooking` (jury IA + `default_theme` des seeds) ; conséquence : 9 boosters thématiques et 9 barres de collection (§9).
- **Donnée d'entrée :** 40 % du pool seeds `skills` est food (Babish, Nick DiGiovanni, Guga Foods, Amaury Guichon sur 10 chaînes).
- Consigné dans [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) §2.1.

## 2026-11-23 (packs thématiques — un coloris de caddy par archétype, validé)
- **Coloris v1 validés par Thibaut :** chaque archétype a son caddy 5-pack. Même caddy et même bande diagonale à 3 couleurs, au même angle sur tous les packs ; par thème changent les couleurs (plastique, piliers, loquet, bande), la forme du bord de bande (`zigzag`, `pixel`, `dash`, `wave`, `tiger`, `eq`, `hazard`, `film`), un motif de fond ton sur ton et les textes imprimés. Pack global inchangé. Planche : [`design/packs/planche-packs.html`](../design/packs/planche-packs.html).
- **God Pack :** couleurs or, mais forme de bande et motif du thème conservés.
- **Zéro spoiler :** rien ne change à l'intérieur du caddy (cassettes fumées, tranche, lumières de révélation).
- **Corrections de texte du caddy :** « PRESS LATCH TO EJECT » → « PRESS LATCH TO OPEN » ; God Pack « 5× HOLO COLLECTOR CASES INSIDE » (faux) → « 5 TAPES · EPIC OR BETTER ».
- **Passation à Google Antigravity** pour l'intégration (3D, textures, page d'ouverture, tuiles boutique) : consignes dans [`design/packs/CONSIGNES_PACKS.md`](../design/packs/CONSIGNES_PACKS.md), tokens dans `design/packs/packThemes.js`, rendu de référence dans `design/packs/packArt.js`. Les couleurs `color_hex` des thèmes (backend) ne changent pas.
- **Nouvel archétype Cooking (design du pack) :** caddy vert menthe d'électroménager, bandes ketchup / moutarde / chocolat qui coule (`drip`), nappe vichy (`gingham`), accroche « SERVES 5. NO LEFTOVERS. ». Le thème reste à créer côté jeu (backend `ThemeCode`, `ARCHETYPE_META`, description IRL et jury IA, manifeste §2.1) : voir §9 des consignes.

## 2026-11-23 (pack opening 3D — reveal en 3 étapes validé : Cassette → Case → Stickers)
- **Chorégraphie 3 étapes actée et conservée (`Cassette3D.js`, `StudioScene.js`, `sound.js`, `OpenBoosterPage.tsx`, `TapeDetailPage.tsx`, `LabPage.tsx`) :** lors de la révélation d'une cassette dans un booster (et à l'ouverture de l'écran détail cassette `/tape/:cardId`), la montée en tension se joue en trois temps distincts sans aucun spoiler sur l'étape suivante :
  1. **Étape 1 — La Cassette nue** *(case totalement masquée)* : entrée, rotation, emballement des bobines, halos 3D, particules et signature sonore Web Audio (`cassetteReveal`) calibrés sur les **7 paliers de rareté de la cassette** (`Common → Iconic`, durées `0,56 s → 1,44 s`).
  2. **Étape 2 — La Case qui se referme** : le boîtier Norelco arrive depuis l'arrière capot grand ouvert, vient envelopper la cassette nue puis claque son capot par-dessus (`caseApproach` + `caseClose`), avec courbe d'impact, recul physique, ondes de choc sur la vitre, particules et micro-glitchs calibrés sur la **rareté de la finition de la case** (`Standard → Foil → Prisma/Neon → Halloween/Winter → Gold 24K → Glitch 1-of-1`, approche `0,28–0,72 s` + claquement `0,16–0,30 s` + impact/settle `0,22–0,54 s`).
  3. **Étape 3 — Les Stickers** : une fois la case scellée, les stickers (0 à 3) se décollent et se plaquent un par un en ordre croissant de rareté (`Common → Mythic`) via `playStickerSlapAnimation`.
  4. **Temps de lecture final (hold)** : la dernière étiquette révélée (`CASE · ...` lorsqu'il n'y a pas de sticker, ou `+ STICKER · ...` sur le dernier sticker) reste affichée `~1,85–2,55 s` selon sa rareté avant l'apparition des boutons d'inspection (instantanément skippable au tap sur la 3D).
- **Ergonomie & scène 3D dégagée (règle visuelle actée) :** les 3 bulles de lecture (`1 · Rareté Cassette`, `2 · Finition Case`, `3 · Stickers`) restent affichées en permanence dans le rail supérieur (`.stage-hud-bar`) au-dessus du canvas pendant et après le reveal dans le pack opening, tandis que les bandeaux d'annonce (`CASSETTE · ...`, `CASE · ...`, `+ STICKER · ...`) et les boutons d'action vivent dans le rail inférieur (`.stage-footer-bar`) pour ne jamais se superposer devant l'animation 3D. Tap sur la scène pour passer, support `fast_mode` / `reduced_motion`, et bouton **`REVEAL FX`** dans `/lab`.

## 2026-11-23 (collection permanente — 20 stickers & effets 3D)
- **Intégration complète des 20 stickers permanents** issus de [`design/stickers/collection-permanente.html`](../design/stickers/collection-permanente.html) (6 repris du POC + 14 nouveaux : `rec`, `new_release`, `late_fee`, `loading`, `pixel_heart`, `cursor`, `deal_with_it`, `err_404`, `hologram`, `midnight_show`, `seen_it`, `golden_spool`, `vip_member`, `master_tape`).
- **Taux pondérés (Option A — somme = 10 %/carte ≈ ~9,55 % d'avoir ≥ 1 sticker/carte, ~1 tous les 2 boosters)** : Common 54 % (`0,90–1,30 %`) · Uncommon 26 % (`0,425–0,65 %`) · Rare 13 % (`0,25–0,40 %`) · Epic 5,4 % (`0,14–0,22 %`) · Legendary 1,5 % (`0,06–0,09 %`) · Mythic 0,1 % (`master_tape` à `0,01 %` ≈ 1/2 000 boosters).
- **Rendu 3D & shader FX réactif à l'inclinaison :** tracé haute définition des 14 nouveaux stickers dans `CassetteTextures.js` + masque RGB (`createCaseStickerFxMaskTexture`) et shader 3D (`createStickerFxShader` dans `Cassette3D.js`) pour les effets brillant, réfléchissant, verres miroir, glitch, irisé, phosphorescent, dorure 24K, chrome irisé et holo pailleté.

## 2026-11-23 (système de stickers de case & sticker Llama)
- **Table `stickers` + colonne `user_cards.stickers_json` (migration `0005_case_stickers`) :** chaque sticker possède son propre `pool_type` (`permanent` / `seasonal` / `conditional`), son propre `drop_rate`, une fenêtre `starts_at`/`ends_at` (saisonniers), un `condition_code` (conditionnels) et `recycle_bonus = 0.0` (100 % cosmétique).
- **Pool permanent initial (6 stickers à 1,5 % chacun / cassette, max 3/case) :** `llama` (nouveau sticker die-cut silhouette noire + contour blanc), `rewind`, `staff_pick`, `price_tag`, `hifi`, `viral_alert` (~8,7 % d'avoir ≥ 1 sticker par carte, ~1 tous les 2–3 boosters).
- **Conditionnel actif :** `god_pull` attribué automatiquement sur les cartes tirées dans un God Pack ; 4 stickers saisonniers (`halloween`, `winter`, `summer`, `sakura`) pré-seedés inactifs prêts à être planifiés.
- **API & 3D :** endpoints `GET /api/boosters/stickers`, `GET/PATCH /api/admin/stickers`, persistance exacte des placements dans `UserCardOut.stickers` et rendu direct côté `cardMapper.ts` (suppression du placeholder `staff_pick`). Consigné dans [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) §4.6.

## 2026-11-23 (recyclage 3D & monnaie « Spools » — bouts de bobine)
- **Identité de la monnaie actée :** les « Shards » deviennent les **Spools** (*bouts de bobine* en français) dans le [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) (§1 & §10) et dans toute l'UI de l'app (icône cristal remplacée par un glyphe bobine + ruban magnétique, libellés joueur et J-card verso 3D passés en `Spools`). Les clés techniques API/DB (`shards*`) restent inchangées par rétrocompatibilité.
- **Animation 3D de recyclage :** ajout de l'arrachage mécanique des bobines (`Cassette3D.js`, `StudioScene.js`, `sound.js`) branché dans `/lab` (`RECYCLE FX`), `/open` et `/tape/:cardId` (vis éjectées, bobines arrachées avec ruban magnétique 3D dynamique, coque vidée qui tombe, éclatement en bouts de bobine 3D aspirés vers le compteur).

## 2026-11-23 (session game design — bibliothèque, craft, partage)
- **Bibliothèque publique (section 18.1)** : toutes les cartes du catalogue visionnables, Short regardable gratuitement même non possédé (embed officiel). Aucun Shard/XP en lecture bibliothèque — récompenses de visionnage réservées aux cassettes possédées. Conséquence : on ne vend jamais l'accès au contenu vidéo, seulement l'objet de collection (renforce la position §17 face aux ToS YouTube).
- **Craft de cassettes en Shards (section 18.2)** : craftable Rare→Legendary uniquement (jamais Mythic/Iconic, jamais event/numéroté), invariant `craft_cost > recycle_value`, formule de départ 20 × recycle_base (R 1200 / E 4000 / L 20000), finition standard, plafond 1 craft/jour, pas d'impact sur le pity.
- **Partage par la cassette (section 18.3)** : partage du rendu de la carte (case + stickers visibles, PNG story/OG + option vidéo) + deep link ; le destinataire regarde le Short gratuitement, aucun transfert de propriété (l'échange §7 reste le seul transfert), parrainage crédité si création de compte via le lien.

## 2026-11-23 (session game design — monétisation)
- **Rails de monétisation actés :** nouvelle section 17 du [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md), après recherche externe (positionnement WikiMasters : monnaie virtuelle non convertible + abonnement Pro ~7 €/mois avec avantages de gameplay ; ToS YouTube API : interdiction de faire payer la lecture de contenu embeddé et de revendre du contenu YouTube ; régulation FR/UE : ANJ, JONUM loi SREN 2024, label PEGI objets aléatoires payants, guidelines DSA art. 28 sur les mineurs).
  - Leviers V2+ autorisés : cosmétiques purs, track premium cosmétique-only du « Video Club Pass », sponsoring / séries numérotées de marque, programme créateurs opt-in (flag `opt_in_commercial`), pub web non intrusive.
  - Bloqué sans avis juridique : vente de boosters/cartes en argent réel, cash-out de la monnaie virtuelle (règle absolue : la monnaie ne sort jamais du jeu), toute monétisation du contenu Short lui-même.
  - Go/no-go : rétention V1 au rendez-vous (D1 ≥ 40-60 %), programme créateurs lancé dès la V1, revue juriste avant la première transaction réelle. V1 reste 100 % gratuite.

## 2026-11-23 (session game design — onboarding)
- **Onboarding J0 cadré :** nouvelle section 16 du [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) :
  - Parcours 4 étapes plein écran (pack scripté → lecture d'une cassette → recyclage d'un doublon → création du compte + permission notifications), ≤ 3 min, « Skip » autorisé et packs bonus conservés.
  - Pack tutoriel n°1 scripté : 2 Common + 2 Uncommon + 1 Rare, Rare garantie Foil, pas de God Pack sur les packs 1-2.
  - Pack tutoriel n°2 scripté : au moins 1 doublon garanti d'un Short déjà possédé, 4 autres slots en probabilités standard.
  - Packs 3-5 en tirage standard (pity actif), consommés en priorité sur les recharges.
  - Règles transversales : walkout skippable immédiatement pendant le tuto, permission push demandée une seule fois à l'étape 4, compte invité par défaut avec création proposée en fin de tuto / écrans verrouillés / ME, jauge 4h active pendant le tuto.
- Backlog §14 du manifeste : onboarding passé de « en attente » à « cadré (section 16) ».

## 2026-11-22 (session app)
- **Structure de l'app validée :** 5 onglets HOME · TAPES · SWAP · CLUB · ME, boutique dans l'accueil, compte invité par défaut et vrai compte créé à la demande.
- **Wireframes et spec des écrans :** [`design/app/README.md`](../design/app/README.md), avec les 27 écrans, les routes proposées, les endpoints existants et ceux qui manquent.
- **Design retenu pour la collection :** les compartiments du caddy (`design/app/reference/caddy-collection.dc.html`). Le reste du design visuel est à faire, en partant du langage du POC d'ouverture.

## 2026-11-21 (session game design)
- **Création du manifeste de game design :** [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) — consignation de toutes les décisions de game design actées en session :
  - Identité cassette/case/booster (la cassette porte la rareté, la case les arts alternatives).
  - Taxonomie : 8 archétypes + max 1 tag, tag `#reaction` exclu (originaux uniquement).
  - Rareté : 7 niveaux, Score de Culte (4 facteurs + garde-fou anti-inflation), probabilités, God Pack, pity system.
  - Cosmétiques de case : 5 finitions avec taux, recyclage = perte définitive mais Shards boostés, séries numérotées événementielles.
  - Walkout (cinématique de reveal façon FUT) avec anti-lassitude.
  - Échanges 1v1 : bonus limité à 1/jour, wishlist, mystery trade, rareté égale.
  - Curation : pool core continu + vagues saisonnières + one-shot, gros créateurs en `reserved_collab`, proposition/vote communautaire avec mention "Proposé par".
  - Boucle de rétention (check-in 4h, quêtes quotidiennes, événements).
  - PvP (concept V2) : Higher/Lower, variantes, tournoi hebdo, paris communautaires.
  - Backlog : onboarding, économie macro, XP/battle pass, etc.
- **Mise à jour du manifeste (session game design suite) :**
  - §3.2bis : règle stricte du sticker Early Pull (`UPGRADED — was X`, par exemplaire, perdu au recyclage, sur la case) + note d'implémentation (POC = sticker sur le label cassette, à déplacer sur la case en DA propre).
  - §10 : économie macro complète (sources/sinks de Shards, bilan hebdo casual vs hardcore, F2P éthique).
  - §11 : hub social « Le Videoclub » — décision V1 asynchrone (REST, avatars statiques) / V2 temps réel (WebSocket).
  - §13 : proposition détaillée XP + niveaux (courbe 100×N, 100 niveaux, déblocages par palier) + battle pass saisonnier (50 paliers, track gratuit + premium cosmétique-only).
  - Annexe A : estimations de complétion (coupon collector) — ~10 000 boosters pour 100% (impossible solo, échanges nécessaires), ~800-1 000 pour un archétype complet. Validé « on adaptera en Phase 0 ».

## 2026-11-21
- **Initialisation du protocole OKF v0.2 :**
  - Création de [`index.md`](./index.md) à la racine du bundle (`docs/`) avec déclaration `okf_version: "0.2"`.
  - Création de [`log.md`](./log.md) pour le suivi de provenance et des modifications.
  - Ajout du frontmatter YAML normalisé (`type`, `title`, `description`, `status`, `tags`, `timestamp`) et des liens croisés sur :
    - [`docs_01_vision_et_concept.md`](./docs_01_vision_et_concept.md)
    - [`docs_02_architecture_youtube_et_sourcing.md`](./docs_02_architecture_youtube_et_sourcing.md)
    - [`docs_03_retour_poc_et_contraintes_ux.md`](./docs_03_retour_poc_et_contraintes_ux.md)
