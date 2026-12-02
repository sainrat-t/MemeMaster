# Brief Antigravity : les 21 stickers de jeu

Tu es Antigravity : 3D, shaders, catalogue et tout le code. Ce brief vient de la session design des stickers (Claude Code). La planche validée par Thibaut le 02/12 fait foi.

- Planche : `design/stickers/collection-jeu.html` (artifact privé : https://claude.ai/artifact/Gj7EUXUxBE6ApnseEKWnTd)
- Script source de la planche : `design/stickers/build-stickers-jeu.mjs`. Chaque visuel y est un SVG dans l'objet `ART` (stickers) ou `STAMP_ART` (tampons). **C'est ta référence de dessin.**
- Choix, taux et règles : `design/stickers/README.md`
- Règles de jeu : manifeste §5 (stickers), §3.3 (montée de rareté), §14 (archivage). La session principale tient `docs/MANIFESTE_GAME_DESIGN.md` et `docs/SPEC_V1.md` ; les points de design à y reporter sont listés dans le README, section « À reporter dans le manifeste ».

## Ce qu'il faut livrer

1. Dessiner les 21 stickers de jeu dans `app/src/poc/scene/CassetteTextures.js`, avec leur finition shader.
2. Le Lama copieur : flocage velours sur deux silhouettes, en réutilisant le shader du sticker `og`.
3. Les 5 états animés et les 2 polices canvas.
4. Les 2 gabarits à texte variable (Caméo, Un film de…).
5. Le tampon DERNIÈRE SÉANCE, à la place d'ERASED sur la case.
6. Le catalogue : remplacer les collections permanente et Founder par les 21 stickers de jeu (front `catalog.js` et table `stickers` du backend).

## 1. Dessin : de la planche au canvas

Le viewBox SVG de la planche est `-130 -100 260 200`, centré. Il correspond **à l'unité près** au canvas 320 × 240 centré de `drawCollectorSticker` / `createSingleStickerTexture`. Preuve : le lama de la planche reprend au pixel les coordonnées du `case 'llama'` actuel (`sc = 2.05`, `o = -28.5`). Tu peux donc recopier les coordonnées SVG telles quelles dans un `case` par sticker.

- **La règle d'or** : aucun chiffre, pourcentage ni texte de règle sur les 21 visuels. Seuls des mots d'objet (« ENTRÉE », « MERCREDI », « VOSTF »…) et les noms propres des gabarits. Ne rajoute rien.
- Les filtres SVG de la planche (`f-ink`, `f-ink-soft`, `f-flock`, grain, reflets `fx-sweep` / `fx-holo` / `fx-ptr`) **imitent seulement** les finitions. En 3D, la finition vient du shader par le canal `fx`. Dessine l'albedo propre (couleurs plates, dégradés imprimés) et laisse l'effet au shader, comme pour les stickers existants.
- Encre « tampon » (`prolongation`, `director_cut`) : la planche utilise une encre douce (`f-ink-soft`), car la version tachetée rendait le texte illisible. Garde le texte net et laisse les manques d'encre au shader `stamp`.
- Clap de `carte_blanche` : les bandes alternent sur toute la largeur (dégradé `g-clap` en espace utilisateur). Ne les colorie pas une par une.

### Les 21 stickers

| Rareté | Code | Nom affiché | Famille | `fx` | Taux / carte | Anim. |
|---|---|---|---|---|---|---|
| C | `ticket_stub` | Talon de ticket | Acquis | `matte` | 1,30 % | |
| C | `premiere_seance` | Première séance | Pari | `vinyl` | 1,15 % | |
| C | `visa_cnc` | Visa tricolore | Surcharge | `diecut` | 1,05 % | |
| C | `prime_time` | Non-stop | Pari | `fluo` | 1,00 % | trotteuse |
| C | `prolongation` | Prolongation | Pari | `stamp` | 0,90 % | |
| U | `version_us` | Import US | Surcharge | `vinyl` | 0,62 % | |
| U | `sceau_critique` | Presse unanime | Pari | `puffy` | 0,56 % | |
| U | `frisson` | Âmes sensibles | Surcharge | `diecut` | 0,52 % | |
| U | `director_cut` | Version longue | Surcharge | `stamp` | 0,48 % | |
| U | `echo` | Bouche-à-oreille | Pari | `lcd` | 0,42 % | ondes |
| R | `increvable` | Toujours à l'affiche | Pari | `reflective` | 0,40 % | |
| R | `plaisir_coupable` | Navet d'or | Pari | `gloss` | 0,34 % | |
| R | `outsider` | Outsider | Pari | `mirror` | 0,30 % | |
| R | `passeport` | VOSTF | Surcharge | `glitch` | 0,26 % | glitch |
| E | `immunite_cut` | Laissez-passer | Acquis | `holo` | 0,17 % | |
| E | `marquee_cameo` | Caméo | Surcharge | `phospho` | 0,14 % | chenillard |
| E | `label_art_essai` | Art et Essai | Surcharge | `lenticular` | 0,12 % | lenticulaire |
| E | `llama` | Lama copieur | Joker | `flock` | 0,11 % | |
| L | `cyanotype_auteur` | Un film de… | Surcharge | `chrome_holo` | 0,09 % | |
| L | `copie_zero` | Copie zéro | Acquis | `gold_foil` | 0,06 % | |
| M | `carte_blanche` | Carte blanche | Joker | `holo_glitter` | 0,01 % | |

Total : 10 % par carte, chaque sticker tiré indépendamment contre son propre taux (logique `permanent` actuelle de `sticker_service.py`). Les parts par rareté sont celles du manifeste : 5,4 / 2,6 / 1,3 / 0,54 / 0,15 / 0,01 %.

Pour chaque sticker :
- un `case` dans `drawCollectorSticker` ;
- une forme de masque dans le `switch` des formes (celui qui contient `case 'og': ctx.roundRect(...)`). Pour les découpes (`diecut`, lama), le masque suit le contour blanc ;
- une entrée dans `STICKER_FX_CHANNELS`, si sa finition en a besoin, sur le modèle des stickers existants de même `fx`.

**Aucun nouvel effet de shader.** Les 18 finitions existent déjà.

## 2. Le Lama copieur (`llama`)

Le lama de la collection permanente reste, et devient un Joker de jeu. Visuel (`ART.llama` dans le script de la planche) :

- **derrière**, sa copie carbone : la même silhouette décalée de `(-13, -11)`, en velours **gris** `#4A4D57`, avec son contour blanc de 18 px ;
- **devant**, le lama décalé de `(10, 9)`, en velours **noir** `#0D0E11`, contour blanc de 18 px par-dessus la copie. Le contour du lama avant sépare les deux bêtes ;
- la découpe suit l'union des deux silhouettes.

Côté 3D, le flocage velours existe déjà, mais il est câblé sur le sticker Founder `og` : `createVelvetFlockShader` dans `Cassette3D.js`, `createOgVelvet3DAssets` dans `CassetteTextures.js`, `og` dans `BESPOKE_3D_STICKER_IDS`. `og` disparaît avec la collection Founder.

- **Reprends ce shader pour le lama** avec un `createLlamaVelvet3DAssets` : albedo plus masque RGB, où R = intérieur du lama noir, B = intérieur de la copie grise (même velours, albedo plus clair), et le contour blanc hors du velours. Le canal G (or de `og`) ne sert plus.
- Ajoute `llama` à `BESPOKE_3D_STICKER_IDS` et retire `og`.
- Le reflet velours suit l'inclinaison, comme sur `og`. Pas d'animation de plus.

**Règle de jeu** (pour le calcul, à confirmer avec la session principale qui tient le manifeste) :
- Ligne affichée : « Copie sur ce film l'effet du meilleur sticker d'un autre film de ton affiche. »
- Précision sous la ligne : « Meilleur : celui qui rapporte le plus ici, calculé au Tape Report. Ne copie ni un autre lama ni Carte blanche. »
- Calcul au Tape Report : essayer chaque sticker posé sur les 4 autres films de l'affiche en l'appliquant **au film du lama** (un pari juge sa condition sur ce film, une surcharge donne son trait à ce film), puis garder celui qui fait monter le plus le score de l'affiche. Exclus : `llama` et `carte_blanche`. Rien à copier, aucun effet.

## 3. États animés et polices

Dans `computeAnimatedStickerState(stickerId, elapsed, tiltY, reducedMotion)` :

| Sticker | État | Mouvement réduit |
|---|---|---|
| `prime_time` | Trotteuse rouge de l'horloge qui tourne en continu, un tour en 8 s comme sur la planche | Trotteuse fixe |
| `echo` | Les trois arcs entre la bouche et l'oreille s'allument l'un après l'autre, en boucle (classes `rp-1` à `rp-3` de la planche) | Ondes fixes, toutes visibles |
| `marquee_cameo` | Chenillard des ampoules autour du caisson | Toutes allumées |
| `label_art_essai` | Lenticulaire : bandeau « Art et Essai » de face, cheval de Troie quand on incline (même logique que `seen_it`, sur `tiltY`) | Reste piloté par l'inclinaison |
| `passeport` | Décrochage du sous-titre, comme une piste désynchronisée (même logique que `err_404`) | Pas de décrochage |

Dans `CANVAS_FONT_SPECS`, ajoute :
- `'400 30px "Bebas Neue"'` (Caméo) ;
- `'italic 400 25px "DM Serif Display"'` (Un film de…, Art et Essai, « Fin » du tampon DERNIÈRE SÉANCE).

Charge-les comme les quatre polices actuelles.

## 4. Gabarits à texte variable

`marquee_cameo` et `cyanotype_auteur` portent un nom propre pioché au tirage parmi les films du Top 20 actif. Ce nom est **stocké sur l'exemplaire** : il ne change plus ensuite. Passe-le par le `meta` existant de `drawCollectorSticker` (aujourd'hui `{ pulledAt }`), par exemple `meta.name`.

- **Caméo** : « AVEC » fixe, puis le nom de l'acteur en Bebas Neue capitales, 30 px, 192 px de large au plus. Au-delà, réduire jusqu'à 22 px, puis compresser les lettres horizontalement.
- **Un film de…** : « UN FILM DE » fixe, puis le nom du réalisateur en DM Serif Display italique, casse du générique, 25 px, 150 px de large au plus. Au-delà, réduire jusqu'à 16 px, puis compresser. Sous 70 % de compression, passer à l'initiale du prénom (« A. Weerasethakul »).

La planche montre chaque gabarit avec un nom court, moyen et long (fonction `fitText` du script : largeur estimée = `taille × k × nb de lettres`, avec k = 0,41 pour Caméo et 0,52 pour Un film de). En canvas, mesure plutôt avec `ctx.measureText`.

## 5. Tampons

Les tampons n'ont pas d'effet de jeu et ne prennent pas une des 3 places de stickers.

- **DERNIÈRE SÉANCE** (nouveau, `STAMP_ART.derniere_seance`) : fiche de programmation crème, inclinée de -7°, tamponnée à l'encre violette `#5B2D8E`. Elle porte un cercle avec « Fin » en DM Serif Display italique, « DERNIÈRE / SÉANCE » en Michroma, et la date du dernier jour d'exploitation en VT323, au format français (« 14 JANV 2027 »).
  - Elle **remplace `drawErasedStamp`** sur la case, à `ERASED_STAMP_POS`. Elle se pose au Tape Report sur chaque exemplaire d'un film qui passe ARCHIVED (§14).
  - Elle est sur papier et pas à l'encre directe sur la case, pour rester lisible sur une case sombre comme sur une affiche claire.
  - Les autres textes « ERASED » (écran arrière, étiquette, fiche Lost Media) dépendent du flux d'archivage : aligne-les avec la session principale, ne les change pas sur la base de ce brief.
- **UPGRADED — was X** (`drawUpgradedStamp`) : **à confirmer par Thibaut.** Garde-le tel quel si la montée de rareté du §3.3 est retenue (Top 20 → Rare au minimum, Top 10 → Epic, Top 3 → Legendary, tampon sur les exemplaires tirés avant). Sinon, retire-le. Ne le supprime pas avant sa réponse.
- **God Pull** et **No. XXX/NNN** (`drawSerialStampSticker`) : inchangés.
- **Retirés** : `first_tape` et `day_one`.

## 6. Catalogue et table `stickers`

Décisions de Thibaut (02/12) :
- **Collection permanente** (`category: 'retro'`, etc. dans `catalog.js`) : retirée, **sauf `llama`**, qui garde son code et devient le Lama copieur.
- **Collection Founder** (les 9 à tirage, `first_tape`, `day_one`, `og`…) : retirée.

À faire :
- `app/src/poc/catalog.js` : remplacer les entrées par les 21 stickers. Pour chacun : `id`, `name` (nom affiché en français), `fx`, `dropRate` (taux / 100 : `ticket_stub` → `0.013`), `rarity`, plus deux champs nouveaux, `family` (`acquis` | `pari` | `surcharge` | `joker`) et `param` (`'acteur'` | `'réalisateur'` | absent). Mets à jour `llama` (`fx: 'flock'`, `rarity: 'epic'`, `dropRate: 0.0011`). Retire des placements par défaut (`{ id: 'day_one', zone: 'top_right' … }`) ce qui n'existe plus.
- `backend` : remplacer les lignes de la table `stickers` (`StickerDefinition`, `backend/app/models/catalog.py`) et les specs par défaut de `sticker_service.py`. Les 21 sont `pool_type = permanent`, `is_active = true`, avec `drop_rate` = taux / 100. Désactive (`is_active = false`) les anciens codes plutôt que de les supprimer, si des exemplaires existent déjà en base.
- L'effet de jeu de chaque sticker (multi, jetons, traits de surcharge) suit le §5.3 du manifeste. Les lignes de règle affichées dans l'app sont dans la colonne « Règle dans l'app » de la planche, **mot pour mot**. Les valeurs y sont isolées pour qu'on puisse rééquilibrer sans toucher aux assets.

## Au reveal (`OpenBoosterPage.tsx`)

La pastille `stage-callout-pill` (« STICKER · NOM ») gagne :
1. l'icône de famille devant le nom (SVG `FAM_ICON` du script : rectangle perforé, sceau rond, bandeau, clap) ;
2. la ligne de règle, valeur en jaune ;
3. pour un pari, la donnée actuelle de sa condition quand elle existe (« Score Critique actuel : 81 ») ; pour une surcharge, le lien avec le Caddy (« Omar Sy joue dans 2 films de ton Caddy »).

Le sticker se pose d'abord, la pastille monte 0,6 s après. Maquette : section « Au reveal » de la planche.

## Vérifier

- Chaque sticker posé sur une case sombre et sur une affiche claire, aux 3 places, à l'échelle 1,55 des `STICKER_SAFE_ZONES`.
- Les 5 animations, puis en mouvement réduit.
- Caméo et Un film de… avec un nom court, moyen et long (Omar Sy / Léa Seydoux / Jean-Pierre Darroussin ; Céline Sciamma / Jacques Audiard / Apichatpong Weerasethakul).
- Lama copieur : velours noir devant, gris derrière, reflet qui suit l'inclinaison.
- DERNIÈRE SÉANCE lisible sur les deux fonds.
- Somme des `dropRate` = 0,10.
