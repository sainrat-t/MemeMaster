# Brief Antigravity : la cassette porte le film (piste D)

Brief d'intégration 3D et UI, réécrit le 2 décembre 2026 au soir. Ce matin, Thibaut avait retenu la piste C (affiche sur l'autocollant de l'étui). Ce soir, il a vu la piste D et l'a retenue à la place. Pivot Fantasy Box-Office : chaque cassette est un film à l'affiche en France.

**Tu as déjà livré la piste C** (commit `df5426d`). Ce brief est donc un **delta** sur ce code : une bonne partie reste telle quelle (section « Ce qui reste de C »).

- **Planche de référence** : `design/cassette-affiche/piste-d.html` (entrée `cassette-affiche` de `.claude/launch.json`, port 4182, puis `/piste-d.html`). Elle est construite sur un vrai film, Camembert (TMDB 1613021) ; la séquence magnétoscope s'y joue avec la vraie bande-annonce.
- **Planche des pistes A, B, C** : `design/cassette-affiche/index.html` (tranche, doublons, statuts : toujours valables).
- **Raisonnement et mesures** : `design/cassette-affiche/README.md`, section « Piste D ».
- **Règles du jeu** : `docs/MANIFESTE_GAME_DESIGN.md`. Ce brief ne le modifie pas.

## Décisions de Thibaut (02/12)

1. **L'affiche occupe la face avant de la cassette**, presque en entier. La coque (couleur de rareté) fait le cadre.
2. **La mécanique passe au dos de la cassette** : rainures, vis, étiquette, fenêtre, bobines, languette. L'écran du dos disparaît.
3. **L'autocollant au dos de l'étui porte toute la fiche du film**, sans affiche.
4. **La bande-annonce se lance dans un magnétoscope** : la cassette y entre, une télé arrive, la bande-annonce passe dans la télé.
5. Inchangées depuis ce matin : plus de « vu / pas vu » ; doublons ×N lisibles dès l'ouverture ; nationalité, langue originale, visa, genres, durée, réalisation, 3 têtes d'affiche sur la cassette et l'étui.

## Ce qui reste de C (ne pas refaire)

| Livré dans `df5426d` | Statut avec D |
|---|---|
| `loadPosterImage`, cache, chargement CORS, repli aplat du genre 1 + titre | **Réutilisé** pour la façade (section 1) |
| `drawRayonHeader`, `drawCountryOval`, `drawVisaDisc`, `cinemaMeta.js` | Réutilisés (dos de la cassette, autocollant) |
| Tranche du Caddy : genres, plaque pays, ligne LCD, ×N | Inchangée |
| Fil rouge et tranches liées | **À retirer** (section 7) |
| Retrait du « vu / pas vu » (languette grise, bobines fixes, pastille et filtre NEW retirés) | Inchangé |
| Doublons à l'ouverture (bulles ×N, récap, recyclage) | Inchangé |
| Bulle « case qui dépasse ta meilleure » | **À retirer** (section 7) |
| Statuts sur le couvercle (étiquette de prix, REPORTÉ, DERNIÈRE SÉANCE) | Inchangés ; voir les zones en section 4 |
| Affiche sur l'autocollant (`createBackJCardTexture`) | **À retirer** : l'autocollant est refait en section 3 |
| Cassette couchée + `CamcorderPlayer` horizontal | **À remplacer** par la séquence magnétoscope (section 5) |

## 1. La face avant : l'affiche

Géométrie de la cassette inchangée (`TAPE_W` 2,02 × `TAPE_H` 3,04 × `TAPE_D` 0,24). Repères en u (1 u = 0,01 unité), depuis le coin haut gauche de la face avant :

| Pièce | Repère | En unités 3D |
|---|---|---|
| **Affiche** | x 8, y 8, 186 × 279 u (format 2:3 exact, coins arrondis 3 u, filet sombre fin) | plan 1,86 × 2,79, centré en x, centre à y = +0,045 ; z = `TAPE_D / 2 + 0,008` comme l'ancien label |
| Cadre | La coque autour (8 u à gauche, à droite et en haut) | — |
| **Pied** | y 289 → 302 u : pastilles des genres (16 × 5,5 u, leur couleur de rayon), plaque pays petite, nom de la rareté à droite (Michroma) | remplace `createShellFooterTexture` sur la face avant |

- **Texture** : un canvas 2:3 (768 × 1152 suffit) qui dessine l'affiche en *cover*, avec le même repli que l'autocollant de C (aplat du genre 1 + titre au feutre) et le même redessin au chargement. Taille du titre de repli : ajustée au mot le plus long, pour ne jamais couper un mot.
- **Source** : `w500`, affiche **française d'abord** (`include_image_language=fr,null` côté backend). Sinon un film français peut sortir avec son affiche internationale.
- **Retirés de la face avant** : `labelMesh` (`createFrontLabelTexture`), la fenêtre et les bobines, les rainures, les vis, la languette. Ils passent au dos (section 2).
- Le reflet du plastique de la coque passe par-dessus l'affiche : elle doit avoir l'air imprimée sous un vernis, pas collée à plat.

## 2. Le dos de la cassette : la mécanique

- **Retirer l'écran du dos** : `createCassetteBackScreenTexture`, `paintCassetteBackScreen`, `_backScreenSignalActive` et tout ce qui allume cet écran.
- **Poser au dos tout ce qui était devant**, à la même disposition vue de dos : rainures du haut, 4 vis (`screwMeshes`), étiquette (`labelMesh`), fenêtre et bobines (`buildReel`, rayon fixe 0,23), pied avec le nom de la rareté, languette grise (`writeTabMesh`). Le plus simple : tourner ce groupe de π autour de Y et le mettre en `-TAPE_D / 2`.
- **L'étiquette** garde le dessin livré en C : bandeau de rayon + plaque pays, titre au feutre, durée, `Réal. M. Rumani, N. Slomka · 2026` (initiales s'il y a plusieurs réalisateurs), disque du visa.
- **Recyclage** : l'animation fait sauter les vis. Si elle est filmée de face, il faut d'abord retourner la cassette, sinon on ne voit plus les vis partir.

## 3. L'autocollant au dos de l'étui : toute la fiche

Texture : `createBackJCardTexture`, canvas 768 × 1152, papier 664 × 1048 à (52, 52). **Plus d'affiche.** Repères convertis depuis la planche (environ 3,45 px par u), à ajuster à l'œil. Marges gauche et droite : x 87 → 681.

| Zone | Contenu | Repère |
|---|---|---|
| Bandeau de rayon | Inchangé (genres + plaque pays) | y 52 → 117 |
| Titre | Feutre, ≈ 68 px, une ligne | haut ≈ 137 |
| **Accroche** | `tagline` TMDB (fr-FR), italique serif, ≈ 27 px, 2 lignes max. Absente : la ligne disparaît et tout remonte | haut ≈ 223 |
| Lignes | Clé à gauche (Michroma ≈ 16 px), valeur à droite (gras ≈ 25 px), filet fin sous chaque ligne, ≈ 20 px entre deux lignes : | à partir de y ≈ 298 |
| | `RÉAL.` tous les réalisateurs, séparés par ` · ` | |
| | `AVEC` les 3 premiers rôles, **un par ligne** | |
| | `PAYS · VO` : `France · français` | |
| | `GENRE` : noms complets | |
| | `SORTIE` : `MER. 18 NOV. · 412 copies` | |
| | `SEMAINE` : `S3` | |
| Ligne LCD | Juste sous les lignes, selon le statut (tableau suivant) | ≈ y 760 → 796 |
| Provenance | `Échangé avec @pseudo` au feutre, si la copie vient d'un échange | haut ≈ 922 |
| **Bande technique** | Filet noir au-dessus, puis : disque du visa ; case `DURÉE / 92 MIN` ; case `VO / FRANÇAIS` ; carré de rareté à droite (couleur de coque, code `R`) | y ≈ 977 → 1066 |

| Statut du film | Ligne `SORTIE` | Ligne `SEMAINE` | Ligne LCD |
|---|---|---|---|
| En salle | date · copies | `S3` | `S2 : 5 260 SÉANCES · #6` |
| En salle mercredi prochain | `MER. 9 DÉC.` | retirée | vide |
| Sortie reportée | `REPORTÉE · 20 JANV.` | retirée | vide |
| ARCHIVED | date · copies | retirée | `CARRIÈRE : #17 · 6 240 SÉANCES · 8 SEM.` |

Sans visa connu : pas de disque, jamais `TP` par défaut. Sans durée : la case disparaît.

L'autocollant se voit au FLIP dans la fiche, comme en C.

## 4. Les marques du couvercle, sur l'affiche

L'affiche est maintenant sous le couvercle, et le titre d'une affiche peut être en haut comme en bas. Sur le canvas du couvercle (768 × 1152), l'affiche couvre à peu près x 71 → 697, y 103 → 1032.

- **Retirer `top_center`** de `STICKER_SAFE_ZONES` (catalog.js) : il tombe au milieu du haut de l'affiche, là où sont souvent le titre ou les noms.
- Garder les 4 coins et `mid_left` / `mid_right` : ils mordent sur les bords de l'affiche, pas sur le centre.
- L'étiquette de prix (vers 539, 120), `REPORTÉ` (458, 800) et `DERNIÈRE SÉANCE` (397, 786) : les rapprocher du bord gauche ou droit pour qu'ils ne couvrent pas le centre. `UPGRADED` : bord gauche, vers le tiers bas.
- Rien d'autre ne change sur le couvercle.

## 5. La bande-annonce : magnétoscope + télé

Remplace `alignBareCassetteForPlayback` (la cassette couchée) et le cadre 1,43:1 de `CamcorderPlayer`. La touche de la fiche `PLAY ON CAMCORDER` devient **▶ LECTURE**. EJECT reste, sur le magnétoscope.

**Le magnétoscope et la télé sont des objets 3D de la même scène que la cassette**, pour que la cassette puisse vraiment entrer dans la fente. Le lecteur YouTube reste un élément DOM posé exactement sur le rectangle de l'écran de la télé, comme aujourd'hui sur l'écran couché.

| Temps | Étape | Détail |
|---|---|---|
| 0 | Tap sur ▶ LECTURE | Créer le lecteur YouTube tout de suite, caché, vidéo chargée mais en pause |
| 0 → 380 ms | Sortie + magnéto | `extractCassetteFromCase` (inchangé). En même temps, le magnétoscope monte du bas de la scène, voyant rouge allumé |
| 380 → 830 ms | Elle se couche | La cassette bascule à plat au-dessus de la fente, affiche vers le haut ; le volet de la fente s'ouvre |
| 830 → 1 130 ms | Elle rentre | Elle glisse dans la fente, le volet se referme ; l'afficheur passe de `--:--` à `▶ 0:00` et compte |
| 1 130 → 1 630 ms | La télé descend | Télé cathodique 4:3 qui tombe du haut avec un petit rebond ; écran noir |
| 1 630 → 1 790 ms | Mise sous tension | Ligne blanche horizontale, puis l'image. `playVideo()` ici |
| + 2,4 s | TRACKING | Le voile existant, plus opaque (≈ 94 %) : il cache l'en-tête YouTube du démarrage |
| EJECT | Retour | La vidéo s'arrête, l'afficheur dit `EJECT`, la télé remonte, la cassette ressort de la fente, le magnétoscope redescend, puis retour à l'inspection de la cassette nue comme aujourd'hui (`returnFromPlaybackToBareCassette`, sans le quart de tour) |

**Mesures sur un téléphone de 375 px**
- Écran de la télé : **300 × 225 px** (4:3). L'iframe occupe tout l'écran : au-dessus du minimum YouTube de 200 × 200.
- Le 16:9 s'y affiche en 300 × 169 px, avec les bandes noires que YouTube trace lui-même. Ne pas recadrer la vidéo.
- Une télé 16:9 serait trop basse (175 px à 311 px de large) : c'est pour ça qu'elle est en 4:3.

**Touches** : SON, INFOS, EJECT, sur la façade du magnétoscope, sous la télé, au moins 44 px de haut. Rien sur l'iframe à part le voile TRACKING. INFOS remplace DISPLAY et ouvre le même tiroir sous la scène (`AVEC`, `RÉAL.`, `PAYS · VO`, `GENRE · VISA`, `SORTIE`, dernière semaine). La bande papier sous l'écran couché disparaît.

**Lecture automatique** : garder ce que fait `CamcorderPlayer` aujourd'hui pour démarrer le son. Si un navigateur refuse `playVideo()` hors du geste du tap, démarrer en muet et laisser la touche SON rétablir le son.

**Film ARCHIVED ou sans bande-annonce** : l'écran `NO SIGNAL` (et `DERNIÈRE SÉANCE`) existant s'affiche dans la télé. Sans clé YouTube, la touche ▶ LECTURE est grisée.

**Mouvement réduit** : pas d'animation ; la télé et le magnétoscope apparaissent en fondu, la cassette est déjà dedans.

Hors périmètre : les autres mentions du caméscope dans l'app (piédestal de la scène, etc.) restent telles quelles tant que Thibaut n'a pas tranché.

## 6. Données attendues de l'API

En plus de ce qui est déjà exposé pour C :

| Champ | Source |
|---|---|
| `tagline` | TMDB, fr-FR ; `null` si vide |
| `directors` : **tous** les réalisateurs | TMDB `credits.crew`, `job = Director` (Camembert en a deux) |
| `poster_path` en affiche française d'abord | TMDB `images` avec `include_image_language=fr,null`, sinon `poster_path` |
| Clé YouTube de la bande-annonce, FR d'abord | TMDB `videos` (déjà utilisé) |

## 7. À retirer : les aides au choix (décision de Thibaut, 02/12 au soir)

Nouveau principe du manifeste (§0.3) : **le joueur trouve ses combos lui-même**, aucun conseil ni incitation sur les films à aligner. Deux éléments livrés en C le contredisent. Retire-les du code, sans toucher au reste :

1. **Le fil rouge** : la marque rouge sur la tranche 2D (`CaddyShelf3D.tsx`) et sur la tranche 3D (`createSpineTexture`), le soulèvement des tranches liées au survol, la ligne qui nomme le lien sous le Caddy, et le calcul des liens (acteur ou réalisateur partagé), côté serveur comme dans l'app.
2. **« Ta copie : …» à l'étape case** : la bulle de la case ne compare plus la nouvelle copie aux tiennes (`★ CASE · GOLD ★` / `TA COPIE : FOIL`). Elle montre la case et son impact en jeu, comme pour toute carte. Le champ « meilleure case possédée pour ce film » n'est plus attendu de l'API.

**On garde** le ×N jaune des doublons partout (reveal, récap, tranche, fiche) et le filtre DUPLICATES.

## Pas encore tranché : ne pas l'implémenter

- **Combos sur le visa ou la langue** (5.5 de la planche A·B·C) : le visa s'affiche, il ne compte pas.
- **Compartiments du Caddy par statut** (5.3).
- **Langue des textes sur la cassette** (5.4).
- **Le reste de l'identité « caméscope »** de l'app.

## Ordre conseillé

1. Face avant : plan de l'affiche + pied, avec le repli (réutilise `loadPosterImage`).
2. Dos : déplacer la mécanique, retirer l'écran.
3. Autocollant sans affiche.
4. Zones du couvercle.
5. Magnétoscope + télé : modèles, puis séquence, puis lecteur et touches.
6. Retraits de la section 7 (peut se faire en premier : c'est court).

Montre chaque étape à Thibaut dans l'app, en face de `piste-d.html`.
