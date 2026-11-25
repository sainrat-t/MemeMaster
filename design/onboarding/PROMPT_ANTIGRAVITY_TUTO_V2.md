# Prompt pour Antigravity — Tuto v2 et sticker First Tape

> Rédigé le 24/11/2026 par Claude Code, désormais responsable du game design et de l'UX-UI de l'app. Antigravity code tout : backend, scène 3D et front. Une question de règle ou d'écran va à Thibaut, pas dans le code.

## Le brief

Le tutoriel passe en v2. Le changement principal : **la toute première cassette du jeu s'arrête trois fois**, une par étape du reveal (Cassette → Case → Stickers), pour expliquer la rareté, les finitions de case et les stickers. Ensuite, le joueur apprend à lire cette même cassette avec les vrais boutons : OPEN CASE → PLAY SHORT → EJECT. Elle reçoit un nouveau sticker, **First Tape**, que tout le monde a, une seule fois. **Day One** passe au premier booster ouvert après le tuto.

Lis d'abord, dans cet ordre :
1. [`docs/MANIFESTE_GAME_DESIGN.md`](../../docs/MANIFESTE_GAME_DESIGN.md) : **§16** (réécrit), **§4.6** (« Stickers de première cassette », plafond, recyclage), **§4.1** (corrigé).
2. La planche [`design/onboarding/tuto-premier-reveal.html`](tuto-premier-reveal.html) (à ouvrir dans un navigateur ; aussi publiée pour Thibaut) : le sticker, ses règles face à Day One, le storyboard des 9 moments et le texte de référence. Le dessin vectoriel du sticker est dans [`build-tuto.mjs`](build-tuto.mjs), fonction `STICKER.homeVideo`.

## Ce qui change par rapport à l'existant

| Avant (v1) | Maintenant (v2) |
|---|---|
| Étapes : first pack → read a tape → recycle a duplicate → make it yours | Étapes : **Your first tape → Reveal the rest → Pick your pack → Shelve it** |
| Lecture enseignée sur la Rare Foil, après les 5 reveals | Lecture enseignée sur la **cassette 1**, juste après les 3 pauses |
| Reveal de la 1re cassette au rythme normal | **3 pauses guidées** sur la 1re cassette du pack n°1 |
| Pack n°2 global avec un doublon garanti | **Pack n°2 à thème, choisi parmi les 9 caddies, 1 Epic garantie**, sans doublon forcé |
| Étape « Recycle a duplicate » | **Supprimée.** Une bulle au premier doublon naturel, après le tuto |
| `day_one` sur la 1re cassette du 1er booster du compte | `first_tape` à cet endroit ; `day_one` sur la 1re cassette du **1er booster ouvert hors tuto** |

## 1. Backend

1. **Pack tuto n°1 scripté** = le tout premier booster du compte, ouvert avec `tutorial_completed = false`.
   - 2 Common + 2 Uncommon + 1 Rare **Foil garantie**, triées en rareté croissante (la Rare en dernier).
   - Pas de God Pack.
   - Aujourd'hui, les packs du tuto sont des tirages standard : rien de scripté n'existe.
2. **Pack tuto n°2** = le 2e booster ouvert avec `tutorial_completed = false`.
   - **À thème**, choisi par le joueur. L'ouverture d'un pack bonus doit accepter un `booster_type` thématique pendant le tuto.
   - **1 emplacement Epic exactement** ; les 4 autres en probabilités standard sur l'archétype choisi.
   - Pas de God Pack. Pity mise à jour normalement.
   - Ne proposer à l'étape 3 que les archétypes qui ont assez de cartes actives, dont au moins une Epic.
   - Si le joueur a passé le tuto avant, ce pack devient un bonus standard, sans garantie.
3. **Nouveau sticker conditionnel `first_tape`** (`stickers` + seed, comme `day_one`).
   - `pool_type = conditional`, actif, sans fenêtre de dates, `recycle_bonus = 0`, effet `matte`.
   - **Condition :** le compte n'a encore aucune cassette (premier booster, quelle que soit sa source).
   - **Placement :** la **première cassette révélée**, c'est-à-dire l'index 0 **après** le tri final par rareté.
   - **Pas de sticker aléatoire** sur cette cassette-là.
4. **Déplacer `day_one`.**
   - **Condition :** le compte est dans la fenêtre Founder (date de création, inchangé), et c'est le premier booster qu'il ouvre avec `tutorial_completed = true`.
   - **Placement :** l'index 0 après le tri final.
   - **Cas croisé :** si le joueur a passé le tuto avant d'ouvrir un pack, ce booster reçoit les deux stickers sur la même cassette. C'est voulu.
   - **Point à corriger au passage :** dans `booster_service.py`, `day_one` est posé sur `slot_idx == 0` *avant* le re-tri des cassettes (« Re-sort ascending », plus bas). Ce n'est donc pas toujours la première révélée quand une rareté retombe sur sa voisine.
5. **Plafond de 3 stickers :** `roll_stickers_for_card` compte déjà les conditionnels en premier, ce qui colle au manifeste. Rien à changer, à vérifier seulement avec deux conditionnels sur une même cassette.
6. **La date du tirage** doit arriver au front avec chaque exemplaire : le sticker First Tape l'affiche. Si `UserCardOut` ne l'expose pas, l'ajouter.
7. **La frise de stickers** (pause 3) a besoin, pour chaque sticker des collections actives à cet instant : sa collection (permanent, founder, saisonnière), son palier de rareté (Common → Mythic, voir les tableaux du §4.6 et de `design/stickers/`) et s'il est actif. À vérifier : `GET /api/boosters/stickers` expose-t-il déjà le palier ? Sinon, l'ajouter.
8. **§4.1** a été corrigé pour coller à `holo_probabilities` (Prismatique dès Epic, Gold dès Legendary hors God Pack). Rien à coder.

## 2. Scène 3D d'ouverture

Le reveal normal ne change pas. Tout ce qui suit ne joue **qu'une fois par compte**, sur la 1re cassette du pack tuto n°1.

1. **Points d'arrêt pilotables par le calque du tuto.** La chorégraphie cassette → case → stickers doit pouvoir se mettre en attente, puis repartir au tap :
   - **arrêt A**, cassette posée, case encore cachée ;
   - **arrêt B**, pendant le défilé de cases ;
   - **arrêt C**, après la fermeture de la vraie case ;
   - **arrêt D**, après le plaquage du sticker ;
   - **arrêt E**, pendant la frise.
2. **Le défilé de cases (arrêt B).**
   - Quatre cases vides tournent en ronde autour de la cassette : Standard, Foil, Prisma, Gold. Une cinquième reste une silhouette sombre marquée « ? » : c'est la Glitch, qui ne se montre pas.
   - Aucune finition saisonnière.
   - La ronde tourne en boucle tant que la bulle est affichée. Au tap, elle ralentit et les cases s'écartent. La vraie case (Standard) arrive alors et se referme avec `caseApproach` + `caseClose`.
3. **Deux emplacements vides** en pointillé apparaissent sur la case pendant l'arrêt D, sur des zones libres du placement des stickers. Ils disparaissent ensuite.
4. **La frise (arrêt E).**
   - La case recule et une frise de stickers défile dessous, groupée par collection active : Permanent ; Founder pendant sa fenêtre ; la saisonnière si elle tourne.
   - Par collection : quelques stickers communs visibles, les plus rares en silhouette, et une pastille de rareté sous chacun.
   - En 3D ou en calque 2D, à toi de voir, du moment qu'elle ne masque pas la case.
5. **La texture `first_tape`** dans `CassetteTextures.js`, d'après la **piste A, retenue par Thibaut** (les pistes B et C de la planche sont écartées) :
   - une étiquette crème avec un bandeau rouge « HOME VIDEO » ;
   - « My first tape! » écrit au feutre bleu ;
   - la **date du tirage** écrite à la main au format `24 Nov 2026`, calculée à l'exécution depuis la date de l'exemplaire ;
   - la case SP cochée ;
   - effet `matte`, sans or.
6. **Après l'arrêt E**, la cassette 1 reste à l'écran d'inspection (FLIP BACK, LID, OPEN CASE) au lieu d'enchaîner sur la cassette 2 : le joueur va la lire (§3, point 4).
7. **Reduced motion / fast mode** : le défilé devient une rangée fixe de 5 cases, et la frise une rangée fixe. Les arrêts restent.

## 3. Front : calque du tuto et écrans

1. **Barre d'étapes**, 4 étapes : `YOUR FIRST TAPE`, `REVEAL THE REST`, `PICK YOUR PACK`, `SHELVE IT`. SKIP reste partout, pauses comprises ; il termine tout le tuto et garde les packs bonus restants.
2. **Welcome** : le bouton dit `OPEN MY FIRST PACK`. Jamais « eject » pour un pack : EJECT est réservé au caméscope.
3. **Étape 1, premier reveal guidé.** Le texte est figé : à reprendre mot pour mot.

   | Arrêt | Bulle (jaune) | Élément du calque | Bandeau bas |
   |---|---|---|---|
   | A | Shell color = rarity. Seven levels. This one: Common. | Bande des 7 coques : C, U, R, E, puis 3 « ? » ; la Common entourée | CASSETTE · COMMON |
   | B | The case is the finish. Some are rare. | — | CASE · ? |
   | C | Standard. Shiny cases start at Rare. | Ligne des 4 finitions avec leur rareté minimale (ALL TAPES, RARE+, EPIC+, LEGENDARY+), Standard allumée | CASE · STANDARD |
   | D | Stickers come last. This one marks your first tape. | Puce `STICKERS 1/3` | + STICKER · FIRST TAPE |
   | E | Up to 3 per case. Sets and rarities vary. | — | + STICKER · FIRST TAPE |

   - Chaque arrêt affiche `TAP TO CONTINUE`.
   - Avant l'ouverture, la bulle actuelle sur le loquet reste : « Hit the latch. The rarest tape always comes out last. »
4. **Toujours à l'étape 1, la lecture de la cassette 1**, avec les boutons existants (`OpenBoosterPage`, `CamcorderPlayer`) et le projecteur du calque :

   | Bouton visé | Bulle |
   |---|---|
   | OPEN CASE | `Open the case.` |
   | PLAY SHORT | `Press play. It's a real Short.` |
   | Haut-parleur, seulement si le son est bloqué | `Tap for sound.` |
   | EJECT, après une boucle complète du Short ou 15 s | `Eject when you're done. Four tapes left.` |

   - Le toast du premier visionnage (+5 Spools) reste tel quel.
   - FLIP BACK, LID et DISPLAY restent actifs, sans bulle.
   - Le parcours actuel « Tap your rarest tape and press play » sur la Rare Foil disparaît.
5. **Étape 2, Reveal the rest** : au retour du caméscope, bulle sur REVEAL CASE 2/5 : `Four to go. The rarest is last.` Les cassettes 2 à 4 passent au rythme normal, sans bulle. **Cassette 5 (Rare Foil)** : `Told you: Foil.` pendant la fermeture de la case, sans arrêt.
6. **Étape 3, Pick your pack** (nouvel écran, **à toi de le concevoir et de le construire**, il n'y aura pas de maquette) : les 9 caddies à thème, avec leurs coloris (`design/packs/packThemes.js`, planche `design/packs/planche-packs.html`). Un tap ouvre le pack choisi. Pour la grille de packs, pars des tuiles de `hf-boutique`.
   - Bulle : `Pick one. It has an Epic inside.`
   - Pas de prix affiché : ce pack est offert.
7. **Étape 4, Shelve it** (nouvel écran, **à toi de le concevoir aussi**, sur la base de `hf-caddy`, le design de collection validé) :
   - les 10 cassettes rangées dans le caddy, comme `hf-caddy`, avec les emplacements vides en pointillé ;
   - le compte à rebours de la prochaine recharge ;
   - la pré-demande de notifications existante (`PushStep`), avec ce compte à rebours ;
   - la proposition de compte : `Claim your collector number`, et un `Later` bien visible ;
   - puis `POST /api/auth/tutorial/complete` → HOME.
8. **Supprimer l'étape « Recycle a duplicate »** et la logique du doublon garanti (`OpenBoosterOverlaySlot.tsx`, `tutorialStage.ts`).
9. **Bulles uniques après le tuto** (§16.6), une seule fois par compte et jamais pendant un walkout :
   - premier booster hors tuto d'un compte Founder : `Day One: only the first players get this one.`
   - premier doublon naturel : `Got it twice? Recycle the spare or swap it.`
   - premier passage à 250 Spools : `250 Spools: enough for a pack.`
10. **Feuille de recyclage** : avertir de la perte des stickers, pas seulement de la finition.
   - Cas général : `Its stickers will be lost.`
   - Pour First Tape : `This First Tape sticker will be lost for good.`
   - Pour Day One : `This Day One sticker will be lost for good.`
11. **Mots** : la monnaie s'appelle **Spools**. Les anciennes maquettes `pc-tuto-*` disent encore « Shards », « EJECT » pour ouvrir un pack et « Recycle a duplicate » : elles sont dépassées pour le tuto.

**Pour les deux nouveaux écrans**, garde le langage visuel des autres écrans de l'app : [`design/app/HANDOVER_DEV.md`](../app/HANDOVER_DEV.md) §5 (tokens du POC, LCD, touches, bulle jaune avec projecteur) et §6 (règles de texte). Chaque texte affiché doit être une action, une donnée ou une conséquence : pas de phrase de remplissage. Les bulles font 12 mots au plus.

## 4. Mesures (§16.7)

Événements à tracer :
- `tuto_step_view` (étape) et `tuto_pause_view` (arrêt A à E) ;
- `tuto_play_step` (open_case, play, eject) ;
- `tuto_skip` (étape, arrêt) ;
- `tuto_pack2_theme` (archétype) ;
- `tuto_complete` ;
- `push_optin` et `account_created` à J0.

## 5. C'est fini quand

- [ ] Un nouveau compte ouvre un pack n°1 de composition 2 C, 2 U, 1 R Foil, la Rare en dernier.
- [ ] La 1re cassette révélée porte First Tape, avec la date du jour, et aucun autre sticker.
- [ ] Les 3 étapes du reveal s'arrêtent aux points A à E, avec le texte exact, et repartent au tap.
- [ ] SKIP fonctionne à chaque arrêt, et les packs bonus restants sont conservés.
- [ ] Après l'arrêt E, le projecteur guide OPEN CASE, PLAY SHORT puis EJECT sur la cassette 1 ; la bulle EJECT attend une boucle ou 15 s ; le +5 Spools tombe.
- [ ] Les cassettes 2 à 4 passent au rythme normal ; la 5 affiche « Told you: Foil. ».
- [ ] L'étape 3 propose les 9 caddies (ou ceux qui ont assez de cartes) ; le pack ouvert a un emplacement Epic garanti, les 4 autres en tirage standard, sans God Pack.
- [ ] Un compte Founder reçoit Day One sur la 1re cassette de son premier booster hors tuto, avec sa bulle unique.
- [ ] Un compte Founder qui passe le tuto avant tout pack reçoit First Tape et Day One sur la même cassette.
- [ ] La feuille de recyclage prévient de la perte des stickers.
- [ ] Reduced motion : défilé et frise fixes, les arrêts restent.

## 6. Ce qui n'est pas encore tranché

- **Le déblocage du Videoclub :** le §11 dit « après le tutoriel », le §13.3 dit « niveau 8 ». Ne rien changer pour l'instant.
