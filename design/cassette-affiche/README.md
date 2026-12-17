# La cassette porte le film : l'affiche

Chantier du 1er décembre 2026, revu le 2 décembre après les remarques de Thibaut (pastille rouge retirée, doublons lisibles dès l'ouverture, une piste par surface existante), pour le pivot Fantasy Box-Office (manifeste §0, §1). Chaque cassette est un film à l'affiche en France. Cette planche dit **où va l'affiche**, **comment lire les combos d'un coup d'œil**, **comment passer la bande-annonce en 16:9**, et **comment se reconnaît chaque état**.

- **Planche** : [`index.html`](index.html). Pour la servir, lancer l'entrée `cassette-affiche` de `.claude/launch.json` (port 4182) ou :

```bash
python3 -m http.server 4182 --bind 127.0.0.1 --directory design/cassette-affiche
```

- **Statut** : **piste D · Façade retenue le 2 décembre au soir**, à la place de C retenue le matin (et déjà intégrée par Antigravity, commit `df5426d`). Brief réécrit comme un delta sur C : [`PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md`](PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md).
- **Piste D · Façade** : planche [`piste-d.html`](piste-d.html), sur un vrai film (Camembert, TMDB 1613021). Voir la section « Piste D » plus bas. La planche `index.html` reste la référence pour la tranche, les doublons et les statuts.
- **Affiches** : factices, dessinées en SVG dans la page, pour 10 films inventés (titres, réalisateurs et acteurs fictifs). Les liens entre films sont voulus, pour tester la lecture des combos. Un champ en haut de la planche permet de coller une vraie URL `image.tmdb.org/t/p/…` et de la voir sur la cassette : l'image est chargée en direct, rien n'est stocké dans le dépôt. Les droits sur les affiches restent à faire vérifier (manifeste §19).

## Point de départ : la cassette d'aujourd'hui

Lu dans `app/src/poc/scene/Cassette3D.js`, `CassetteTextures.js`, `TapesCaddyPage.tsx`, `CaddyShelf3D.tsx`, `TapeDetailPage.tsx` et `CamcorderPlayer.tsx`.

| Pièce | Aujourd'hui | Dans la planche |
|---|---|---|
| Coque de la mini-cassette | Couleur de rareté | **Inchangée** |
| Couvercle de l'étui | Finition (shader), stickers et tampons sur un canvas 768 × 1152 | **Inchangé** ; les statuts du film y ajoutent une étiquette de prix et des tampons |
| Languette et bobines | Rouge et bande à gauche = jamais vue | **Neutres** : languette grise, bobines fixes. Le « vu / pas vu » disparaît |
| Label frontal (768 × 512) | Bandeau d'archétype, titre manuscrit, créateur, durée | Bandeau de **rayon** (2 genres + pays), titre, réalisation, année, durée |
| Écran arrière (640 × 960, écran utile 568 × 806) | Noir, `TAPE #num` | Piste B : **l'affiche** |
| Autocollant du dos de l'étui (J-card, 768 × 1152) | Stats YouTube, provenance | Données du film (voir plus bas) ; piste C : **l'affiche imprimée** ; piste B : découpé en fenêtre |
| Tranche du Caddy (2D, 50 × 170 px) | Couleur d'archétype, pastille NEW, n° MM-DV, titre, rareté | Genres, titre, pays, semaine · copies, rareté, fil rouge, **×N** si doublon |
| Survol dans le Caddy | Une cassette 3D sort de sa tranche, de face | Face à gauche, dos à droite (section 5 de `cassette-thumbs`) |
| Fiche | FLIP pour voir le dos | Inchangé |

**Trois surfaces peuvent porter l'affiche sans ajouter de pièce** : l'avant de la cassette (label, 178 × 130 u), l'arrière de la cassette (écran, 176 × 252 u, soit 2:3 à 5 % près) et l'arrière de l'étui (autocollant, 190 × 307 u).

## 1. Où va l'affiche : une piste par surface

| Piste | Surface | Ne pas surcharger | Apporter un indice | Affiche → bande-annonce | Travail 3D |
|---|---|---|---|---|---|
| **A · Avant** | Label de la cassette : l'affiche en vignette sur sa moitié gauche | ⚠️ Le recto cumule coque, label, affiche, finition et jusqu'à 3 stickers. L'affiche devient une vignette de 67 × 100 u | ✅ Partout où la cassette est de face, reveal compris, mais petite (≈ 40 px au survol) | ⚠️ Pas au même endroit : affiche devant, bande-annonce derrière | Label redessiné, aucune géométrie |
| **B · Arrière** | Écran de la cassette, vu par une fenêtre découpée dans l'autocollant de l'étui (piste F, version FENÊTRE) | ✅ Recto inchangé. L'affiche a une face pour elle seule, en grand | ✅ Au dos (FLIP, survol côté dos). ⚠️ Pas au reveal sans retourner | ✅ Même écran : l'affiche, puis le film | Affiche dessinée dans `paintCassetteBackScreen`, fenêtre dans l'autocollant (`alphaTest` déjà là), autocollant et écran construits en `shelfMode` pour la cassette survolée |
| **C · Autocollant** (**retenue le 02/12**) | Autocollant au dos de l'étui : l'affiche imprimée (128 × 192 u) à côté des infos | ✅ Recto inchangé. ⚠️ Le dos cumule affiche et infos | ✅ Au dos de l'étui, sans sortir la cassette. ⚠️ Pas au reveal sans retourner | ❌ L'affiche reste sur l'étui quand la cassette sort pour la bande-annonce | Affiche chargée dans `createBackJCardTexture`, aucune géométrie, autocollant construit en `shelfMode` |

**Écartée : la jaquette sous le couvercle.** Elle ajoutait une quatrième surface et cachait la coque de rareté.

### Décision : C · Autocollant (02/12)

Thibaut a retenu C : l'affiche est sur l'autocollant au dos de l'étui, et la fiche la montre en grand. L'écran de la cassette reste noir jusqu'à la bande-annonce. Ma recommandation était B, pour les raisons qui suivent ; C garde le recto intact de la même façon et ne touche pas à l'écran.

Arguments de B, pour mémoire :

- C'est la plus petite évolution : le recto, que Thibaut connaît et qui porte la rareté, ne bouge pas. Seul le sens du bandeau change.
- Elle reprend la seule piste retenue sur les cassettes illustrées (F, une image au dos), avec ses deux principes.
- Elle relie l'affiche et la bande-annonce : l'écran montre l'affiche au repos, puis le film démarre au même endroit quand la cassette se couche (section 3).
- Son défaut : au reveal, on lit le titre, pas l'affiche. Si l'affiche doit se voir au reveal, il faut A, ou la question ouverte 2. C ne vaut que si l'on veut l'affiche au dos sans toucher à l'écran de la cassette.

## 2. Lire les combos d'un coup d'œil

Les synergies (§9.3) lisent le pays, les genres, la combinaison de sortie, la semaine, les acteurs et la réalisation. Le système vaut pour toutes les pistes.

**Le bandeau d'archétype devient le bandeau de rayon.** Le label, la J-card et le haut de la tranche ont déjà une bande de couleur qui portait l'archétype. Les archétypes disparaissent. La même bande porte :

- **les 2 genres** (§2.3), chacun dans sa couleur de rayon de vidéoclub, avec son nom (label) ou son code de 3 lettres (tranche, J-card). Le code rend la lecture indépendante des couleurs ;
- **le pays**, sur une plaque ovale comme celles des voitures (`FR`, `US`, `JP`…).

En plus, ajoutés le 02/12 à la demande de Thibaut :

- **le visa** (restriction d'âge), sur un rond comme un panneau : `TP` bord noir, `-12`, `-16`, `-18` bord rouge. Sur le label et l'autocollant. Source : TMDB `release_dates`, entrée FR ; sans visa connu, rien n'est affiché ;
- **la langue originale**, en toutes lettres sur l'autocollant (`VO japonais`).

Les deux peuvent nourrir des combos (question 5) : Séance familiale (5/5 tous publics), Interdit aux moins de 16 (3 films -16 ou -18), Polyglotte (5 langues originales).

Aucune pièce n'est ajoutée au recto.

**La tranche du Caddy** (2D, 50 × 170 px) :

| Zone | Contenu | Synergies |
|---|---|---|
| Chapeau | Genres 1 et 2 en code et couleur (la pastille rouge disparaît) | Quinte et Trio de genre |
| **×N** | Pastille jaune au-dessus de la tranche quand tu as au moins 2 copies du film, sur chaque copie | |
| Titre | Manuscrit, vertical, sur 2 colonnes au besoin (10,5 px au lieu de 13,5 px aujourd'hui) | |
| Traits | Plaque pays, puis `S3·186` (semaine · copies). Devient la date de sortie (`9/12`), `REP.` ou `FIN` selon le statut | Exception Culturelle, Tour du Monde, Nuit US, Les Increvables, Circuit Indé |
| Pied | Rareté (inchangé) | |
| Fond | Finition (inchangé) | |
| ~~**Fil rouge**~~ **retiré le 02/12** (manifeste §0.3 : aucune aide au choix) | Un fil rouge dépasse de la tranche si le film partage un acteur (3 premiers rôles) ou un réalisateur avec un autre film **jouable** du Caddy. Au survol, les tranches liées se soulèvent et une ligne sous le Caddy nomme le lien | Cycle Acteur, Double Réal |

La tranche ne montre ni **les acteurs** (trois noms ne tiennent pas sur 50 px : ils sont au dos, et le fil rouge signale les liens) ni **la durée** (Marathon est une somme : c'est l'écran de composition de l'affiche qui l'additionne). Le n° MM-DV disparaît de la tranche.

**Couleurs de rayon** : une par genre TMDB (Téléfilm exclu), toutes dans la planche. Deux teintes proches restent distinctes par leur code.

**L'autocollant** (piste B, FENÊTRE) : en haut, `AVEC` et les 3 premiers rôles ; en bas, les traits en pastilles (genres, pays, copies, semaine), puis les chiffres de la dernière semaine jouée (`S2 : 2 140 SÉANCES · #14`). Pour un film ARCHIVED, les chiffres de carrière (`CARRIÈRE : #17 · 6 240 SÉANCES · 8 SEM.`). Piste A : autocollant plein, avec titre, réalisation, puis une ligne par donnée. Piste C : l'affiche à gauche, copies, semaine et durée à droite, puis titre, réalisation, rôles et chiffres de la semaine dessous.

La J-card ne liste plus la case, les stickers ni la valeur de recyclage (ils sont sur l'objet et dans la fiche). « Proposé par » disparaît avec les soumissions de Shorts ; « Échangé avec » reste.

## 3. La bande-annonce en 16:9

**La cassette se couche**, comme on tourne son téléphone pour regarder une vidéo. Avec la piste C retenue, l'écran est noir au repos : il s'allume quand la cassette est couchée, et EJECT la remet dans l'étui.

1. **Au repos** : la cassette sort de l'étui et se retourne (inchangé). L'écran montre l'affiche.
2. **0 → 280 ms** : un quart de tour en 3D. L'affiche est une texture : rien ne joue pendant la rotation.
3. **280 → 420 ms** : l'affiche s'éteint en ligne. L'écran plat (`CamcorderPlayer`) prend la place exacte de l'écran couché.
4. **Tracking** : le lecteur charge derrière les bandes, qui restent environ 2,4 s après le début de la lecture (inchangé).
5. **Lecture** : la bande-annonce 16:9 dans l'écran couché (252 × 176, soit 1,43:1), avec deux fines bandes noires tracées par le lecteur YouTube.

Contraintes du lecteur vérifiées sur un téléphone de 375 px :

- **200 × 200 px minimum** : un lecteur 16:9 sur toute la largeur utile (347 px) ne ferait que 195 px de haut. À 1,43:1, il fait 327 × 228 px ; la vidéo s'y inscrit en 327 × 184.
- **Rien par-dessus le lecteur** : aujourd'hui, le bouton son et le panneau DISPLAY sont posés sur l'écran. Couché, l'écran libère de la hauteur : ils passent dessous.
- **Jamais de vidéo sur une pièce qui tourne** : respecté, la rotation se fait avec l'affiche.
- **Un seul lecteur en lecture automatique par écran** : inchangé.
- **EJECT** refait le chemin inverse : l'écran s'éteint, la cassette se redresse, l'affiche revient.

Le prototype « façon Fold » (`prototypes/cassette`) s'adapterait de la même façon : couchée, la cassette s'ouvrirait comme un livre. À prototyper si B est retenue.

## 4. Les états

Les statuts du film passent par un objet posé sur la cassette (étiquette, tampon), pas par un badge d'interface. Seule exception, le compteur de doublons : c'est un compte du Caddy, pas une marque de la cassette. Il n'y a plus d'état « neuve » ni « déjà vue » : la bande-annonce vue ou non n'a qu'un intérêt secondaire.

| État | Sur la cassette | Sur la tranche |
|---|---|---|
| Doublon | Compteur ×2 de la fiche (inchangé) | **×2** jaune au-dessus, sur chaque copie |
| UPGRADED | Coque à la nouvelle rareté, tampon `UPGRADED was X` (inchangé) | Pied à la nouvelle rareté |
| EN SALLE MERCREDI PROCHAIN | **Étiquette de prix orange** du vidéoclub avec la date (`MER. 9 DÉC.`). Pas de copies avant la 1re semaine | Date (`9/12`) à la place de la semaine |
| SORTIE REPORTÉE | Étiquette **barrée au feutre**, tampon `REPORTÉ` avec la nouvelle date | `REP.` en rouge |
| ARCHIVED | Tampon `DERNIÈRE SÉANCE {date}` (§14). Affiche, label et données restent. Verso : chiffres de carrière | `FIN`, pas de fil rouge |
| Case Gold + 3 stickers | Finition et stickers sur le couvercle (inchangé). Visuels de stickers provisoires : la planche stickers est en cours dans une autre session | Fond or |

### Les doublons, dès l'ouverture

Aujourd'hui, `OpenBoosterPage` ne signale pas un doublon : on le découvre dans le Caddy, par le filtre DUPLICATES. Proposé : le même **×N jaune** partout, sans étape de reveal en plus.

1. **Étape cassette** : la bulle existante (`flashRevealPop`, `CASSETTE · RARE`) prend un ×2 jaune.
2. **Étape case** (comparaison **retirée le 02/12**, manifeste §0.3 ; la bulle montre la case et son impact) : si la nouvelle copie a une meilleure case que la meilleure des tiennes, la bulle de la case le dit (`★ CASE · GOLD ★` / `TA COPIE : FOIL`). Sinon, la bulle reste celle d'aujourd'hui.
3. **Récap des 5 mini-cassettes** : ×2 sur la mini-cassette. Le coche « vu » (`poc-mini-seen`) et la languette rouge (`poc-mini-tab`) disparaissent. La ligne de recyclage dit combien tu en as (« Tu en as 2 : garde-la pour l'échange, ou recycle-la. »). La valeur `RECYCLE +40` de la planche est fictive.
4. **Caddy** : chaque copie garde sa tranche, avec ×2 au-dessus. Le filtre DUPLICATES reste.

## Piste D · L'affiche en façade (retenue le 02/12 au soir)

Demandée par Thibaut après la décision C, puis retenue à sa place. Planche : [`piste-d.html`](piste-d.html).

- **Cassette, face avant** : l'affiche TMDB (`poster_path`, `w500`, affiche FR d'abord) en 186 × 279 u, au format 2:3 exact, donc sans recadrage. La coque de rareté fait un cadre de 8 u autour ; un pied de 13 u donne les pastilles de genre, la plaque pays et le nom de rareté. Sans affiche : aplat de la couleur du genre et titre au feutre.
- **Cassette, dos** : la mécanique de l'ancienne face avant (rainures, vis, fenêtre, bobines, languette) et l'étiquette au feutre (bandeau de genres, titre, réalisation, durée, visa). L'écran du dos disparaît.
- **Étui, dos (autocollant)** : toute la fiche, sans affiche. Bandeau genres + pays, titre, accroche (`tagline`), réalisation (tous les `Director`), trois têtes d'affiche, pays et VO, genre, sortie et copies, semaine, écran LCD de la semaine passée, « Échangé avec ». En bas, une bande technique façon dos de VHS : visa, durée, VO, rareté.
- **Bande-annonce** : ▶ LECTURE, la cassette sort de l'étui, un magnétoscope monte du bas, la cassette s'y couche et rentre, une télé cathodique descend, ligne de mise sous tension, TRACKING 2,4 s, lecture. Environ 1,8 s du tap à l'image. Le lecteur YouTube est chargé en caché dès le tap et lancé à la mise sous tension. EJECT fait le chemin inverse.
- **Mesures** : écran de la télé 300 × 225 px (4:3) sur un téléphone de 375 px. L'iframe occupe tout l'écran (au-dessus du minimum YouTube de 200 × 200) ; le 16:9 s'y affiche en 300 × 169 avec des bandes noires. Une télé 16:9 à 311 px de large n'aurait que 175 px de haut.
- **Touches** : SON, INFOS, EJECT sur la façade du magnétoscope, sous l'écran. INFOS ouvre le tiroir de la fiche.
- **Ce que ça coûte** : les combos se lisent moins bien au reveal (le bandeau de genres quitte la façade) ; les stickers de jeu et tampons se posent sur l'affiche, donc sur les bords seulement ; le travail 3D est plus lourd (deux faces de cassette, un magnétoscope, une télé, une séquence).
- **Ce qui ne change pas** : doublons ×N, visa, tranche, retrait du vu / pas vu.

Questions propres à D (planche §5) : C ou D ; caméscope ou magnétoscope (`PLAY ON CAMCORDER` devient ▶ LECTURE, EJECT passe sur le magnétoscope) ; affiche FR d'abord ; contenu du dos de la cassette nue.

## 5. Questions ouvertes

1. **Quelle piste ?** Tranché le 02/12 : C · Autocollant.
2. **Au reveal, montrer le dos ?** Avec B, la révélation pourrait finir sur le dos (l'affiche dans un cadre couleur de rareté) avant la case et les stickers. Coût : un demi-tour de plus par cassette, donc un reveal plus long.
3. **Les compartiments du Caddy.** Ils étaient rangés par archétype. Proposé : `MERCREDI PROCHAIN · EN SALLE · ARCHIVES`, le tri RAREST restant à l'intérieur. Ranger par genre 1 ferait doublon avec le chapeau de la tranche.
4. **La langue sur la cassette.** La planche mélange le français (`DERNIÈRE SÉANCE`, `REPORTÉ`, genres) et l'anglais hérité (`RARE`, `UPGRADED`). C'est le point P2 du manifeste, à trancher avant les textures.
5. **Visa et langue : combos ?** Le visa s'affiche ; s'il sert à un combo, il passe aussi sur la tranche, à côté du pays.
6. **Les affiches dans un canvas.** Les trois pistes dessinent l'affiche dans un canvas 2D (texture). Il faut que `image.tmdb.org` serve ses images avec CORS, sinon le canvas est bloqué : à vérifier côté Antigravity (sinon, passer par un proxy de notre backend).

## À reporter dans le manifeste

Pour la session principale, qui tient `docs/MANIFESTE_GAME_DESIGN.md` et `docs/SPEC_V1.md`. Piste D retenue le 02/12 au soir.

- **§1, ligne « La cassette »** : remplacer « jaquette = affiche du film » par « l'affiche du film occupe la face avant de la cassette, dans le cadre de sa coque de rareté ; la mécanique (étiquette, fenêtre, bobines) est au dos ; l'autocollant au dos de l'étui porte la fiche du film ; la bande-annonce passe dans un magnétoscope et une télé ». Retenu le 02/12 au soir (piste D).
- **§2.3, traits affichés** : ajouter le **visa** (TMDB `release_dates` FR : TP, -12, -16, -18, ou rien) et la **langue originale** (TMDB `original_language`). Affichés, sans effet de jeu tant qu'aucun combo ne les lit.
- **§2.4 ou §3.2, données TMDB non utilisées** : budget, recettes et récompenses ne sont ni affichés ni comptés (budgets souvent absents pour les films français, recettes mondiales et tardives, récompenses absentes de l'API).
- **§1 ou §2.3, couleurs de rayon** : chaque genre TMDB a une couleur de rayon et un code de 3 lettres, utilisés sur le label, la J-card et la tranche. Le bandeau d'archétype disparaît.
- **§2.2, statuts sur la cassette** : `EN SALLE MERCREDI PROCHAIN` = étiquette de prix avec la date de sortie ; `SORTIE REPORTÉE` = étiquette barrée et tampon `REPORTÉ` avec la nouvelle date. Toutes deux temporaires : elles tombent à la sortie du film.
- **§5.4, tampons** : ajouter `REPORTÉ` à la liste des marques sans effet de jeu.
- **§7 ou §9.3, fil rouge** : le Caddy signale les films qui partagent un acteur ou un réalisateur avec un autre film **jouable** de la collection (les films ARCHIVED n'en ont pas, puisqu'ils ne s'alignent plus).
- **§10 ou nouvelle ligne Caddy** : compartiments par statut (si la question 3 est acceptée).
- **Vu / pas vu** : supprimé. Plus de pastille rouge sur la tranche, languette et bobines neutres, plus de coche « vu » au récap d'ouverture. La bande-annonce vue ou non n'est plus suivie à l'écran.
- **Doublons** : un compteur ×N (copies du même film dans le Caddy) se lit à l'ouverture (bulle du reveal, récap), sur la tranche et dans la fiche. À l'ouverture, la bulle de la case dit si la nouvelle copie a une meilleure case que les tiennes.
- **Pour SPEC_V1** : bande-annonce dans une télé 4:3 (écran 300 × 225 px sur un téléphone de 375 px, le 16:9 en bandes noires), touches SON, INFOS, EJECT sur le magnétoscope, rien sur le lecteur sauf le voile TRACKING ; touche de la fiche ▶ LECTURE ; autocollant sans affiche, sans case, stickers ni valeur de recyclage, avec l'accroche TMDB ; « Proposé par » supprimé, « Échangé avec » conservé.

## Données attendues de l'API (aperçu du brief)

Le détail est dans le brief. Par film : `poster_path` TMDB (`w500` pour l'affiche de l'autocollant), `origin_country` (premier pays), `original_language`, visa FR (`release_dates`), 2 genres (codes TMDB), 3 premiers rôles, réalisation, durée, année, combinaison de sortie, semaine d'exploitation, chiffres de la dernière semaine jouée (séances, rang Top 20), statut et date de sortie (ou nouvelle date si reportée), et pour un film ARCHIVED : meilleur rang, séances totales, semaines à l'affiche, date de dernière séance. Par exemplaire, en plus : le nombre de copies du même film possédées (déjà là : `owned_copies` dans `TapeReportItem`, à étendre aux cartes du booster), la meilleure case possédée pour ce film, et les liens (acteur ou réalisateur partagé avec un autre film jouable de la collection), calculés côté serveur ou dans l'app.
