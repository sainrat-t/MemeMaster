# Packs thématiques v1 : consignes d'intégration

Pour : Google Antigravity (Gemini), qui code. Auteur : Claude Code (UX-UI app, et game design depuis le 24/11/2026), 23/11/2026.
Statut : **v1 validée par Thibaut le 23/11/2026** (couleurs, formes de bande, motifs et textes). Prête à intégrer.
Ajout du 23/11/2026 : 9ᵉ archétype **Cooking** (coloris, bande `drip`, motif `gingham`), demandé par Thibaut. Voir aussi §9 pour ce qu'il faut côté backend.
Planche en ligne (privée) : https://claude.ai/artifact/D15JyVVrJuva9jFs9YkM1v · copie locale : `planche-packs.html`.

## 1. Ce qu'on veut

Un pack thématique doit se reconnaître au premier coup d'œil, en boutique comme dans la scène d'ouverture, sans jamais trahir la rareté des cassettes qu'il contient.

Le principe : **même caddy, même bande diagonale, au même angle sur tous les packs**. Pour chacun des 9 archétypes, ces éléments changent :

- les couleurs du plastique, des piliers, du loquet et de la poignée ;
- les 3 couleurs de la bande ;
- la **forme du bord** de la bande (dents de scie, escalier 8-bit, sinusoïde…) ;
- un **motif de fond** ton sur ton ;
- les textes imprimés sur le couvercle et la plaque avant.

Les 5 cassettes fumées à l'intérieur, leur tranche neutre et les lumières de révélation ne changent pas.

## 2. Fichiers de ce dossier

| Fichier | Rôle |
|---|---|
| `packThemes.js` | **Source de vérité** des tokens : `PACK_THEMES` (global + 9 thèmes), `GOD_PACK_SKIN`, `resolvePackSkin(boosterType, isGodPack)`. À copier tel quel dans `app/src/poc/` (à côté de `catalog.js`). |
| `packArt.js` | **Rendu de référence** Canvas2D : `drawLid(ctx, skin)`, `drawFrontPlate(ctx, skin)`, `drawBands`, `drawMotif`. Fonctions pures, à porter dans `CassetteTextures.js`. |
| `planche-packs.html` | Planche visuelle générée : rayon de caddies, fiche par pack, God Packs, maquette boutique. C'est la cible visuelle. |
| `build-planche.mjs` | Regénère la planche : `node design/packs/build-planche.mjs`. |

Si un token change, modifier `packThemes.js`, puis regénérer la planche.

## 3. Les 10 coloris

| Pack | Concept | `body` | `stripes` (haut → bas) | `accent` | `profile` | `motif` |
|---|---|---|---|---|---|---|
| global | Navy d'origine, inchangé | `#131B3D` | `#FF453A` `#FF9F1C` `#FFD43B` | `#FF453A` | straight | — |
| humor | Impression BD, CMJN | `#FFC72C` | `#FF3E8A` `#1FB0E8` `#141518` | `#FF3E8A` | zigzag | halftone |
| gaming | Borne d'arcade, RVB | `#2B0F6B` | `#FF2E63` `#2BFF88` `#2E9BFF` | `#2BFF88` | pixel | scanlines |
| sports | Piste et maillot | `#C8203A` | `#FFFFFF` `#FFB21E` `#141518` | `#FFFFFF` | dash | lanes |
| science | Labo, oscilloscope | `#0F6E82` | `#C8FF3D` `#FFFFFF` `#082A33` | `#C8FF3D` | wave | grid |
| animals | Jungle, pelage de tigre | `#1D6A3C` | `#F2992E` `#141518` `#F4E3B5` | `#F2992E` | tiger | paws |
| music | Vinyle, VU-mètre | `#A8296F` | `#141518` `#FF9BD0` `#FFE45C` | `#FFE45C` | eq | grooves |
| irl | Caisse à outils | `#E0661A` | `#141518` `#FFD21F` `#141518` | `#FFD21F` | hazard | pegboard |
| culture | Archives, cinéma | `#EADCB9` | `#3A44B5` `#E5484D` `#141518` | `#E5484D` | film | ruled |
| cooking | Cuisine rétro, menthe d'électroménager | `#79D1BE` | `#E23D2D` `#FFC23D` `#3B2418` | `#E23D2D` | drip | gingham |

Les autres tokens (`bodyDeep`, `trim`, `inkMain`, `inkSub`, `plateBandInk`, `motifInk`, `glow`) sont dans `packThemes.js`, avec leur rôle en tête du fichier.

Vérifié au calcul :

- les 10 couleurs de plastique sont toutes distinctes deux à deux (ΔE76 ≥ 37) ;
- les textes du couvercle ont un contraste d'au moins 4,4:1 sur leur fond.

### Formes de bande (`profile`)

| Profil | Dessin |
|---|---|
| `straight` | 3 bandes droites (global, actuel). |
| `zigzag` | Bords en dents de scie, période 44 px, amplitude 9 px. |
| `pixel` | Escalier 8-bit sur une grille de 18 px, quelques pixels isolés sur les bords. |
| `dash` | Chaque bande commence en tirets penchés qui s'allongent, puis devient pleine : traits de vitesse. |
| `wave` | Bords sinusoïdaux, période 150 px, amplitude 10 px. |
| `tiger` | Bandes 1 et 2 = un champ ambre traversé de rayures noires effilées ; bande 3 sable. Ici `stripes[1]` est l'encre des rayures, pas une bande. |
| `eq` | Égaliseur : barres qui montent du bas, colorées par niveau, LED de crête. |
| `hazard` | Bande du milieu en ruban de chantier hachuré, bande du bas graduée comme un réglet. |
| `film` | Bande du bas en pellicule avec perforations. |
| `drip` | 3 bandes droites, la bande du bas coule : gouttes verticales (gravité du canvas, pas perpendiculaires à la bande), bout arrondi avec un reflet. |

### Motifs de fond (`motif`)

Ils sont dessinés sous la bande et sous les textes, en `motifInk` (alpha déjà inclus) : `halftone` (trame Ben-Day), `scanlines`, `lanes` (virage de piste), `grid` (papier millimétré), `paws` (empreintes), `grooves` (sillons de vinyle), `pegboard` (panneau perforé), `ruled` (fiche lignée + marge rouge), `gingham` (nappe vichy).

## 4. Textes imprimés

Le couvercle porte 4 emplacements et la plaque avant 2. Le texte reste en anglais, comme le reste de l'app.

| Pack | Code (haut gauche) | Coin (haut droite) | Titre | Accroche | Bandeau plaque |
|---|---|---|---|---|---|
| global | MM-DV 60 · SP | ALL 9 THEMES | 5-PACK | 5 SEALED MYSTERY TAPES INSIDE | PRESS LATCH TO OPEN · カセット 5本入 |
| humor | MM-HA 60 · LOL | 5-PACK | HUMOR | YOU WILL LAUGH. PROBABLY. | … · ユーモア 5本入 |
| gaming | MM-GG 60 · 8-BIT | 5-PACK | GAMING | INSERT COIN. 5 LIVES. | … · ゲーム 5本入 |
| sports | MM-GO 60 · MVP | 5-PACK | SPORTS | NO WARM-UP NEEDED. | … · スポーツ 5本入 |
| science | MM-LAB 60 · Hz | 5-PACK | SCIENCE | RESULTS MAY BE REPRODUCIBLE. | … · サイエンス 5本入 |
| animals | MM-ZOO 60 · WILD | 5-PACK | ANIMALS | NO ANIMALS WERE REWOUND. | … · アニマル 5本入 |
| music | MM-BPM 120 · HI-FI | 5-PACK | MUSIC | PLAY IT LOUD. | … · ミュージック 5本入 |
| irl | MM-DIY 60 · PRO | 5-PACK | IRL/DIY | SOME ASSEMBLY REQUIRED. | … · 手作り 5本入 |
| culture | MM-DOC 60 · LORE | 5-PACK | CULTURE | BASED ON TRUE STORIES. | … · カルチャー 5本入 |
| cooking | MM-YUM 60 · CHEF | 5-PACK | COOKING | SERVES 5. NO LEFTOVERS. | … · 料理 5本入 |

Plaque avant : titre `{TITRE} · 5-PACK` (global : `CASSETTE · 5-PACK`).

Le coin du pack global (« ALL 9 THEMES ») doit être calculé à partir de `config.themes.length`, comme le sous-titre de la carte Global en boutique, pour suivre les futurs ajouts d'archétypes.

Deux corrections de texte valent aussi pour le pack global :

- **« PRESS LATCH TO EJECT » devient « PRESS LATCH TO OPEN ».** Règle validée : on OPEN un pack, EJECT est réservé à la touche du caméscope.
- **God Pack : « 5× HOLO COLLECTOR CASES INSIDE » est faux.** Les tables `god_pack_by_rarity` laissent jusqu'à 50 % de cassettes sans holo. Le texte devient « 5 TAPES · EPIC OR BETTER », ce qui est garanti par `god_pack_compositions`. Le bandeau « PRESS LATCH TO UNLEASH 5 HOLO CASES » devient « PRESS LATCH TO OPEN · ゴッドパック ».

## 5. God Pack sur un pack thématique

Le backend peut tirer un God Pack sur un booster `theme:<code>` (`booster_service.py`, tirage indépendant du type). Règle :

- les couleurs viennent de `GOD_PACK_SKIN` (or, valeurs actuelles) ;
- le `profile` et le `motif` restent ceux du thème : un God Pack Humor garde ses dents de scie et sa trame, dessinées en or ;
- les textes viennent de `resolvePackSkin(type, true)` : titre « GOD PACK », accroche « 5 HUMOR TAPES · EPIC OR BETTER », plaque « GOD PACK · HUMOR ».

## 6. Où brancher

### 6.1 `BoosterCase3D.js`

- Remplacer `{ style, isGodPack }` par `{ skin }`, obtenu par `resolvePackSkin(boosterType, isGodPack)`.
- `plasticMat.color` = `skin.body`, `trimMat.color` = `skin.trim`, `latchMat.color` = `skin.accent` (loquet **et** poignée).
- Garder les valeurs `roughness` / `metalness` actuelles du God Pack quand `skin.metal` est vrai, et celles du navy sinon.
- **Ne pas toucher** : `smokedSleeveMat`, `coreMat`, `spineMat`, la vitre, `innerGlowLight`, `prepareMysteryUnboxing`. C'est la règle zéro spoiler.

### 6.2 `CassetteTextures.js`

- `createBoosterLidTexture({ skin })` : canvas **1024 × 475**, contenu = `drawLid(ctx, skin)`.
- `createBoosterFrontPlateTexture({ skin })` : canvas **1024 × 314**, contenu = `drawFrontPlate(ctx, skin)`.
- Pourquoi ces tailles : le couvercle est plaqué sur `PlaneGeometry(CADDY_W - 0.22, CADDY_D * 0.56)`, soit un ratio de 2,15. Le canvas actuel en 1024 × 680 (ratio 1,5) est donc étiré de 43 % en largeur, et les ronds des motifs deviendraient des ovales. Même logique pour la plaque : ratio 3,26, contre 4,0 pour le canvas actuel en 1024 × 256.
- Attendre les polices avant de dessiner (`document.fonts.load('92px "Michroma"')` et `document.fonts.load('700 24px "DM Sans"')`). Sinon, la police de secours est cuite dans la texture.
- Le style `crate` (jaune / rouge) n'est appelé nulle part dans `app/`. Le garder pour le POC `web/` ou le retirer : à décider par Antigravity.

### 6.3 `StudioScene.js` · `showBooster`

- Signature : `showBooster({ boosterType = 'global', isGodPack = false })`.
- Au repos, `raritySpot.color` = `skin.glow`, avec l'intensité actuelle (0,4, ou 1,8 pour un God Pack). Aujourd'hui, c'est `#4E8EFF`, la couleur du halo Rare : à éviter sur un pack.
- Les lumières de révélation ne changent pas.

### 6.4 `OpenBoosterPage.tsx`

- `boosterType` est déjà lu depuis `?type=`. Le passer aux **deux** appels `showBooster` : au montage de la scène (`onReady`) et après la réponse d'ouverture (`res.is_god_pack`). Aujourd'hui, ces deux appels forcent `style: 'navy'`, donc un pack Humor s'ouvre en navy.
- Corriger le badge de scène `stageBadgeText` : à l'écran `ready`, il affiche aujourd'hui `THEME:HUMOR PACK`. Afficher `HUMOR 5-PACK`, c'est-à-dire `skin.text.title` + le libellé du pack.
- Le titre de section à l'écran `ready` (`5-PACK BOOSTER`) suit la même règle pour un pack thématique.
- `HomePage` et `WelcomePage` restent sur le pack global.

### 6.5 Boutique · `ShopPage.module.css`, classe `.theme`

Cible : section BOUTIQUE de la planche. On passe les tokens en variables CSS sur chaque bouton (`style={{ '--pk-body': skin.body, … }}`).

- Fond : `linear-gradient(180deg, var(--pk-body) 0%, var(--pk-deep) 100%)`.
- Ombre de touche : `inset 0 0 0 1px rgba(255,255,255,0.10), 0 3px 0 color-mix(in srgb, var(--pk-deep) 55%, #000)` (et `0 1px 0` en `:active`).
- Bande du haut : `::before` de 4 px, `linear-gradient(90deg, s0 0 33.4%, s1 33.4% 66.7%, s2 66.7% 100%)`. C'est la même construction que la carte Global.
- Nom : couleur `inkMain`. La puce de prix LCD ne change pas.
- États inchangés : `:disabled` (filtre désaturé), `:focus-visible` (contour jaune).
- Nombre impair de thèmes (9 avec Cooking) : la dernière tuile prend toute la largeur, `.theme:last-child:nth-child(odd) { grid-column: 1 / -1; }`.

## 7. Règles à tenir

1. **Zéro spoiler.** Le coloris n'habille que le caddy. Rien de ce qui est dans le caddy ne change de couleur.
2. **Thème ≠ rareté.** Une coque de cassette ne prend jamais une couleur de pack. Certains coloris sont proches d'une couleur de rareté (Sports et Mythic, Culture et Iconic). Ce n'est pas un problème tant que ces couleurs restent sur l'emballage.
3. **Forme + couleur.** Chaque pack se lit aussi par le bord de sa bande et par son nom écrit (daltonisme : Sports, Animals et IRL sont rouge, vert et orange).
4. **Pas de nouvelle police.** Michroma et DM Sans seulement, celles déjà chargées.
5. **Repli.** Un code de thème inconnu donne le pack global. Les codes `arts` et `skills` sont convertis en `music` et `irl` (déjà dans `resolvePackSkin`).

## 8. Recette

- [ ] `/open?type=theme:<code>&mode=shards` pour chacun des 9 codes : le bon coloris s'affiche dès l'écran `ready` et pendant l'ouverture.
- [ ] Le couvercle et la plaque 3D correspondent à la planche (comparer côte à côte), sans étirement.
- [ ] God Pack forcé sur un pack thématique : caddy or, bord et motif du thème, textes God Pack.
- [ ] Pack global : couleurs identiques à aujourd'hui, textes « ALL 9 THEMES » (calculé) et « PRESS LATCH TO OPEN ».
- [ ] Les cassettes, les tranches et les halos de révélation sont identiques quel que soit le pack.
- [ ] Boutique : 9 tuiles colorées, la dernière en pleine largeur, état désactivé lisible, contour de focus visible.
- [ ] `npm run build` passe.

## 9. Hors périmètre et points ouverts

- `color_hex` des thèmes (backend `DEFAULT_THEMES`, front `ARCHETYPE_META`) n'est pas modifié. Il reste la couleur « signal » des puces et des compartiments. Le coloris de pack vit côté front. Une harmonisation éventuelle de ces deux couleurs fera l'objet d'une étape séparée.
- Aucune règle de jeu ne change avec les coloris eux-mêmes.
- **Archétype Cooking : ce que le design ne couvre pas.** Le pack Cooking ne s'affichera que si le thème existe côté jeu. Il faut :
  - backend : `ThemeCode.COOKING = "cooking"` et une entrée dans `DEFAULT_THEMES` (`display_name` « Cooking & Food », `color_hex` proposé `#3CC7A5`, une menthe lisible sur fond sombre et distincte des 8 autres couleurs signal), plus la ligne `theme_definitions` en base ;
  - front : une entrée `cooking` dans `ARCHETYPE_META` (`app/src/api/cardMapper.ts`), `short: 'COOKING'` ;
  - IRL ne couvre plus la cuisine : sa description (« Cooking, crafts, parkour… ») et le prompt du jury IA de curation sont à mettre à jour, et les Shorts de cuisine déjà classés `irl` à reclasser ;
  - manifeste §2.1 (8 → 9 archétypes, promesse joueur et critère de Cooking) : fait le 23/11/2026, avec la règle de frontière cooking/DIY.
- Tout écart par rapport à la planche (couleur, forme, texte) se valide avec Thibaut avant d'être codé.
