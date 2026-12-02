# Brief Antigravity : la cassette porte le film

Brief d'intégration 3D et UI, écrit le 2 décembre 2026 après le choix de Thibaut. Pivot Fantasy Box-Office : chaque cassette est un film à l'affiche en France.

- **Planche de référence** : `design/cassette-affiche/index.html` (entrée `cassette-affiche` de `.claude/launch.json`, port 4182). Le sélecteur en haut est réglé sur la piste retenue, C.
- **Raisonnement et mesures** : `design/cassette-affiche/README.md`.
- **Règles du jeu** : `docs/MANIFESTE_GAME_DESIGN.md`. Ce brief ne le modifie pas ; ce qui doit y entrer est listé dans le README, sous « À reporter dans le manifeste ».

## Décisions de Thibaut (02/12)

1. **L'affiche est imprimée sur l'autocollant au dos de l'étui** (la J-card, piste C). La fiche la montre en grand au FLIP. L'écran au dos de la cassette reste noir au repos et ne sert qu'à la bande-annonce.
2. **Plus de « vu / pas vu »** : plus de pastille rouge sur la tranche, plus de languette rouge, plus de bobines qui bougent selon le visionnage. Savoir si la bande-annonce a été vue n'a qu'un intérêt secondaire.
3. **Les doublons doivent se repérer facilement, dès l'ouverture** : un même ×N jaune, de la bulle du reveal à la tranche du Caddy.
4. **Infos du film sur la cassette et l'étui** : nationalité, langue originale, **visa (restriction d'âge)**, genres, durée, réalisation, 3 têtes d'affiche.

## Ce qui ne change pas

| Pièce | Statut |
|---|---|
| Géométrie de l'étui, de la mini-cassette et de la fenêtre des bobines | Inchangée : **aucune nouvelle pièce 3D** |
| Coque = rareté (`shellHex`), pied avec le nom de la rareté | Inchangés |
| Finitions de case (`HOLO_META` : foil, prisma, gold, glitch, événementielles) | Même aspect ; seul leur sens de jeu change (manifeste §4) |
| Stickers sur le couvercle (`createCaseStickerOverlayTexture`, `STICKER_SAFE_ZONES`) | Inchangés |
| Tampon `UPGRADED was X` | Inchangé |
| Écran arrière de la cassette (`paintCassetteBackScreen`) | Inchangé au repos (noir). Il passe la bande-annonce |
| Reveal en 3 étapes (cassette, case, stickers), walkout | Même déroulé ; seules les bulles changent (section 6) |
| Lecture : une seule vidéo en lecture automatique par écran, rien par-dessus le lecteur, jamais de vidéo sur une pièce qui tourne, TRACKING sur le bandeau de démarrage YouTube | Règles inchangées |

## 1. L'autocollant arrière : l'affiche et la fiche du film

Texture : `createBackJCardTexture` (`CassetteTextures.js`), canvas 768 × 1152, papier 664 × 1048 à (52, 52). Les coordonnées ci-dessous sont celles de la planche converties au canvas : ce sont des repères, à ajuster à l'œil.

| Zone | Contenu | Repère sur le canvas |
|---|---|---|
| Bandeau de rayon (haut du papier) | Genre 1 et genre 2 dans leur couleur de rayon, avec leur nom ; plaque ovale du pays à droite (section 3) | y 52 → 117 |
| **Affiche** | Affiche TMDB entière, format 2:3, filet sombre fin autour | x 87, y 141, 442 × 662 |
| Colonne de droite | Disque du visa, puis pastilles contour : `186 COP.`, `S3`, `1h52` | x 559 → 681, à partir de y 141 |
| Titre | Manuscrit (police actuelle du label), une ligne, coupé avec … | y ≈ 817 |
| Ligne réalisation | `Réal. Claire Vasseur · 2026 · VO français` | y ≈ 871 |
| Têtes d'affiche | `AVEC Adèle Kerguen, Samir Bendaoud, Louis Ferrand` (3 premiers rôles) | y ≈ 916, 2 lignes au plus |
| Provenance | `Échangé avec @pseudo` si la copie vient d'un échange | y ≈ 1011 |
| Ligne LCD (bas) | Selon le statut, voir le tableau suivant | y ≈ 1059 |

| Statut du film | Ligne LCD | Colonne de droite |
|---|---|---|
| En salle | `S2 : 2 140 SÉANCES · #14` (dernière semaine jouée, rang Top 20 s'il existe) | copies, semaine, durée |
| En salle mercredi prochain | `SORTIE MER. 9 DÉC.` | durée seulement (pas de copies avant la semaine 1) |
| Sortie reportée | `SORTIE REPORTÉE · 20 JANV.` | durée seulement |
| ARCHIVED | `CARRIÈRE : #17 · 6 240 SÉANCES · 8 SEM.` | durée seulement |

**Retiré de l'autocollant** : statistiques YouTube, case, stickers, valeur de recyclage, « Proposé par ». Ces informations sont sur l'objet ou dans la fiche.

**Charger l'affiche**
- Source : `https://image.tmdb.org/t/p/w500{poster_path}`. `w500` couvre les 442 px de large.
- Elle est chargée en direct. **Aucune affiche dans le dépôt**, ni en fixture.
- **CORS à vérifier en premier** : le canvas a besoin que `image.tmdb.org` renvoie `Access-Control-Allow-Origin`, sinon la texture est bloquée (canvas « tainted »). Si ce n'est pas le cas, passer par un proxy de notre backend.
- Tant que l'image n'est pas chargée, ou s'il n'y a pas d'affiche : dessiner un aplat aux couleurs du genre 1, avec le titre en manuscrit. Puis redessiner la texture quand l'image arrive, comme `redrawWhenFontsReady` le fait pour les polices.

**Où l'autocollant se voit**
- Dans la fiche (`TapeDetailPage`), au FLIP : c'est la vue « en grand » demandée par Thibaut.
- Au survol du Caddy, côté dos : seulement si ce survol existe (proposition de la section 5 de `cassette-thumbs`). Aujourd'hui, `shelfMode` saute la construction de l'autocollant (`Cassette3D.js`, autour de la ligne 1278). Il faudrait alors le construire aussi en `shelfMode` pour la cassette survolée.

## 2. Le label avant

Texture : `paintFrontLabel` / `createFrontLabelTexture` (768 × 512).

- **Le bandeau d'archétype devient le bandeau de rayon**, à la même place et à la même hauteur (76 px) :
  - genre 1, sur environ 63 % de la largeur ;
  - genre 2, sur environ 37 % ;
  - plaque ovale du pays, sur fond papier, à droite.
  - Un film à un seul genre a un bandeau d'une couleur. Les archétypes disparaissent.
- Titre manuscrit, puis `Réal. {réalisation} · {année}` en bas à gauche, et la durée en bas à droite (`1 h 52`).
- **Disque du visa** en bas à droite, après la durée.
- Le créateur (champ Shorts) disparaît.

## 3. Les signes partagés (label, autocollant, tranche)

**Couleurs de rayon** : une par genre TMDB, toujours accompagnée de son code de 3 lettres, pour que deux teintes proches restent distinctes. Téléfilm est exclu du pool.

| Code | Genre | Fond | Texte |
|---|---|---|---|
| ACT | Action | `#E4572E` | blanc |
| AVE | Aventure | `#D08C3A` | `#141518` |
| ANI | Animation | `#FF9F1C` | `#141518` |
| COM | Comédie | `#F4C430` | `#141518` |
| CRI | Crime | `#4A4E57` | blanc |
| DOC | Documentaire | `#B3A88E` | `#141518` |
| DRA | Drame | `#3D6FD8` | blanc |
| FAM | Familial | `#8CCB4F` | `#141518` |
| FAN | Fantastique | `#2E9C6C` | blanc |
| GUE | Guerre | `#6B7A3A` | blanc |
| HIS | Histoire | `#8C5A3C` | blanc |
| HOR | Horreur | `#B3122E` | blanc |
| MUS | Musique | `#D94F9C` | blanc |
| MYS | Mystère | `#4B5BA6` | blanc |
| ROM | Romance | `#F49AC1` | `#141518` |
| SF | Science-fiction | `#17A8C4` | `#141518` |
| THR | Thriller | `#7A2E8E` | blanc |
| WES | Western | `#8B4A2B` | blanc |

**Plaque pays** : un ovale blanc bordé de noir, comme une plaque de nationalité de voiture, avec le code ISO à 2 lettres (`FR`, `US`, `JP`). Il n'y a qu'un pays par film : le premier de `origin_country` (manifeste §2.3).

**Disque du visa** : un rond blanc, comme un panneau.
- `TP` (tous publics) : bord noir fin.
- `-12`, `-16`, `-18` : bord rouge `#D62828` épais.
- **Sans visa connu, ne rien afficher** : un visa manquant ne veut pas dire « tous publics ».

**Langue originale** : écrite en toutes lettres sur l'autocollant (`VO japonais`). Le label et la tranche ne l'affichent pas.

## 4. La tranche du Caddy

Fichiers : `CaddyShelf3D.tsx` (tranche `caddy-spine-v2`), CSS dans `antigravity.css`, et `createSpineTexture` (`CassetteTextures.js`) pour la tranche en 3D. Taille inchangée : 50 × 170 px.

| Zone | Aujourd'hui | Demain |
|---|---|---|
| Chapeau | Couleur d'archétype, `cs2-new-pip`, `#num` | **Deux pavés de genre** (couleur et code de 3 lettres, Michroma 7 px), l'un sous l'autre. Plus de pastille, plus de `#num` |
| Titre | 13,5 px, une colonne, coupé avec … | 10,5 px, peut passer sur 2 colonnes |
| Traits (nouveau) | — | Plaque pays, puis une ligne LCD : `S3·186` (semaine · copies), `9/12` (date de sortie), `REP.` en rouge, ou `FIN` (ARCHIVED). Filet pointillé au-dessus |
| Pied | Code de rareté | Inchangé |
| Fond | Couleur de rareté, finitions | Inchangé |
| **×N** (nouveau) | — | Pastille jaune `#FFD43B`, texte `#141518` gras, qui dépasse en haut à gauche, sur chaque copie d'un film possédé à 2 exemplaires ou plus |
| **Fil rouge** (nouveau) | — | Trait rouge `#D62828` avec un anneau, qui dépasse en haut à droite si le film partage un acteur (3 premiers rôles) ou la réalisation avec un autre film **jouable** du Caddy. Les films ARCHIVED n'en ont jamais |

Au survol d'une tranche qui a un fil rouge, **les tranches liées se soulèvent de 12 px**, et une ligne sous le Caddy nomme le lien : `Samir Bendaoud (acteur) : KERLOUAN ↔ ORBITAL NINE`.

## 5. Retirer le « vu / pas vu »

| Endroit | Aujourd'hui | Demain |
|---|---|---|
| Languette (`writeTabMesh`, `Cassette3D.js` ≈ 1883 ; `setWatched` ≈ 1950) | Rouge et lumineuse si `isNew && !watched` | Toujours grise `0x6e6b65`, sans émission |
| Bobines (`initLeftR` / `initRightR`, ≈ 1820) | 0,17 / 0,285 selon `watched` | Rayon fixe, identique des deux côtés (environ 0,23) |
| Tranche 2D | `cs2-new-pip` | Retirée (le ×N prend la place visible en haut) |
| Tranche 3D (`createSpineTexture`, `isNewUnwatched`) | Pastille | Retirée |
| Filtre `NEW` du Caddy (`TapesCaddyPage`, il filtre `!watched_at`) | Présent | Retiré : il reposait sur le visionnage |
| Récap d'ouverture | `poc-mini-seen` (✓), `poc-mini-tab` rouge, `poc-mini-tag` rouge ou vert | Coche retirée, languette grise, étiquette de couleur neutre |

`watched_at` peut rester dans les données. Il n'a simplement plus d'affichage. L'appel `this.cassette.setWatched(true)` (`StudioScene.js` ≈ 1166) devient sans effet visible.

## 6. Les doublons à l'ouverture (`OpenBoosterPage`)

Le reveal ne gagne aucune étape : on réutilise les bulles de `flashRevealPop`.

1. **Étape cassette** : si le joueur possède déjà ce film, la bulle devient `CASSETTE · RARE` suivie d'un **×2** sur fond jaune (`#FFD43B`, texte `#141518`). Le N compte la copie qu'on vient de tirer.
2. **Étape case** : si la case de cette copie est d'un **palier plus haut** (manifeste §4.2) que la meilleure case déjà possédée pour ce film, la bulle s'écrit sur 2 lignes : `★ CASE · GOLD ★`, puis `TA COPIE : FOIL`. Sinon, la bulle reste celle d'aujourd'hui.
3. **Récap des 5 mini-cassettes** : la même pastille ×2 en haut à droite de la mini-cassette. Pour un doublon, la ligne de recyclage devient : « Tu en as 2 : garde-la pour l'échange, ou recycle-la. » avec `RECYCLE +{valeur}`.
4. **Fiche** : le `dupBadge` ×N existe déjà, inchangé.

## 7. Les statuts du film sur le couvercle

Dessinés dans le canvas du couvercle (768 × 1152), comme les tampons existants. Ce sont des marques **sans effet de jeu** ; elles tombent quand le statut change.

| Statut | Marque | Repère sur la planche |
|---|---|---|
| En salle mercredi prochain | **Étiquette de prix orange** (`#FF8C1A`, police LCD) avec la date : `MER. 9 DÉC.`, légèrement de travers (+4°) | En haut à droite, vers (539, 120). Éviter un sticker déjà posé |
| Sortie reportée | La même étiquette **barrée d'un trait de feutre noir**, plus un tampon `REPORTÉ` rouge sur papier, avec la nouvelle date au feutre bleu (`20 JANV.`) | Tampon vers (458, 800), à −8° |
| ARCHIVED | Tampon rouge `DERNIÈRE SÉANCE` avec la date (`25.11.26`). Il remplace le tampon ERASED de l'ancien Lost Media : la mécanique `createErasedStampTexture` / `ERASED_STAMP_POS` peut servir | Vers (397, 786), à −9° |

## 8. La bande-annonce en 16:9

Fichiers : `extractCassetteFromCase` → `alignBareCassetteForPlayback` → `CamcorderPlayer`.

1. La cassette sort de l'étui et se retourne (inchangé). Son écran est noir ; l'affiche reste sur l'autocollant de l'étui.
2. **0 → 280 ms** : la cassette fait un quart de tour pour se coucher, écran noir. Aucune vidéo ne joue pendant la rotation.
3. **280 → 420 ms** : l'écran s'allume en ligne, comme un vieux tube cathodique. Le lecteur plat prend la place exacte de l'écran couché.
4. **TRACKING** : il reste comme aujourd'hui, environ 2,4 s après le début de la lecture.
5. **Lecture** : cadre à **1,43:1** (252 × 176, l'écran couché), soit **327 × 228 px sur un téléphone de 375 px**. C'est au-dessus du minimum YouTube de 200 × 200 ; un 16:9 en pleine largeur ne ferait que 195 px de haut. Le lecteur YouTube trace lui-même les deux fines bandes noires.
6. **Rien sur le lecteur** : le bouton SON et le panneau DISPLAY passent **sous** l'écran, avec EJECT : trois boutons, puis le panneau DISPLAY (`AVEC`, `PAYS · GENRES`, `VO · VISA`, `SORTIE`, dernière semaine). La bande papier sous l'écran garde le titre, avec `R · S3 · -12`.
7. **EJECT** refait le chemin inverse : l'écran s'éteint, la cassette se redresse et rentre dans l'étui.

## 9. Données attendues de l'API

Par film (traits figés à l'injection, manifeste §2.3) :

| Champ | Source |
|---|---|
| `poster_path` | TMDB |
| `origin_country[0]` | TMDB (un seul pays) |
| `original_language`, avec son nom en français pour l'affichage | TMDB |
| `certification_fr` : `TP`, `12`, `16`, `18` ou `null` | TMDB `release_dates`, entrée `FR`. Souvent absent pour les films pas encore sortis : `null` alors, jamais `TP` par défaut |
| 2 genres (ids TMDB, mappés vers les codes de la section 3) | TMDB |
| 3 premiers rôles, réalisation, durée, année | TMDB |
| Combinaison de sortie (copies en semaine 1), semaine d'exploitation | api-cinema, calcul |
| Dernière semaine jouée : séances, rang Top 20 | api-cinema, Top 20 |
| Statut ; date de sortie ; nouvelle date si reportée | Calcul |
| Si ARCHIVED : meilleur rang, séances totales, semaines à l'affiche, date de dernière séance | Calcul |

Par copie, ou par carte tirée dans un booster :

| Champ | Note |
|---|---|
| `owned_copies` | Nombre de copies du même film après ce tirage. Il existe déjà dans `TapeReportItem` ; à exposer aussi sur les cartes du booster et du Caddy |
| `best_owned_case` | Palier de la meilleure case déjà possédée pour ce film, pour la bulle de l'étape case |
| `links` | Liste de `{ who, kind: 'acteur' \| 'réal.', film_id }` vers les autres films **jouables** possédés. Calculée côté serveur ou dans l'app |
| `traded_from` | Pseudo de l'ancien propriétaire, si la copie vient d'un échange |

## Pas encore tranché : ne pas l'implémenter

- **5.2** : finir le reveal sur le dos de la cassette pour montrer l'affiche.
- **5.3** : compartiments du Caddy par statut (`MERCREDI PROCHAIN · EN SALLE · ARCHIVES`) à la place des archétypes.
- **5.4** : la langue des textes sur la cassette (français ou anglais).
- **5.5** : des combos sur le visa ou la langue originale. Le visa s'affiche, mais ne compte pas encore. S'ils sont retenus, le visa passera aussi sur la tranche.

## Ordre conseillé

1. Vérifier CORS sur `image.tmdb.org`, puis brancher l'affiche dans `createBackJCardTexture`.
2. Bandeau de rayon et visa sur le label.
3. Tranche 2D, puis 3D.
4. Retirer le « vu / pas vu ».
5. Doublons à l'ouverture.
6. Statuts sur le couvercle.
7. Caméscope couché.

Montre chaque étape à Thibaut dans l'app, en face de la planche.
