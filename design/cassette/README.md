# Direction « mini-cassette » : écrans et prototype

Le 21 novembre 2026, le concept de carte **mini-cassette de caméscope** a été retenu. Une carte a deux états :

- **L'étui fermé** sert à reconnaître et trier sa collection, sans jamais lancer de vidéo.
- **La vidéo** : on ouvre la cassette et le YouTube Short se lit dans un écran de caméscope.

Ce dossier rassemble tous les écrans liés à cette direction.

- **Canvas de design (source vivante)** : https://claude.ai/artifact/4tQpYF33K15tFp5w3Nko2Z
- **Prototype animé** avec un vrai Short YouTube : [`../../prototypes/cassette/index.html`](../../prototypes/cassette/index.html)

## Écrans du canvas (`canvas/`)

Ces fichiers sont une copie des artboards publiés sur le canvas, prise le 21/11/2026.

| Fichier | Aperçu | Page du canvas | Ce que montre l'écran |
|---|---|---|---|
| `da6-cassette-accueil.dc.html` | [PNG](previews/da6-cassette-accueil.png) | Pistes DA · piste 6 | Accueil : booster « 5-pack », afficheur LCD des recharges, quêtes du jour |
| `da6-cassette-carte.dc.html` | [PNG](previews/da6-cassette-carte.png) | Pistes DA · piste 6 | Anatomie d'une carte : cassette fermée, cassette ouverte, légende, échelle de rareté |
| `da6-cassette-recap.dc.html` | [PNG](previews/da6-cassette-recap.png) | Pistes DA · piste 6 | « Booster opened » interactif : on choisit une des 5 cassettes et elle se lit |
| `c6-cassette.dc.html` | [PNG](previews/c6-cassette.png) | Concepts de cartes · concept 6 | Même anatomie, au format des autres concepts de carte |
| `mc-etats.dc.html` | [PNG](previews/mc-etats.png) | Mini-cassette · 2 états | Ce que porte chaque état (étui ou vidéo), annoté |
| `mc-transition.dc.html` | [PNG](previews/mc-transition.png) | Mini-cassette · 2 états | Storyboard image par image de la transition, avec la frise des temps |
| `mc-variantes.dc.html` | [PNG](previews/mc-variantes.png) | Mini-cassette · 2 états | Les 7 états de l'étui : neuve, déjà vue, doublon, Early Pull, série numérotée, Légendaire, Lost Media |
| `mc-proto.dc.html` | [PNG](previews/mc-proto.png) | Mini-cassette · 2 états | Prototype du canvas : étagère de cassettes, ouverture, DISPLAY, EJECT |
| `mc-cassette.dc.html` | [PNG](previews/mc-cassette.png) | Mini-cassette · 2 états | Composant « étui » (cassette fermée), utilisé par les autres écrans |
| `mc-ouverte.dc.html` | [PNG](previews/mc-ouverte.png) | Mini-cassette · 2 états | Composant « vidéo » (cassette ouverte, phases de l'écran), utilisé par les autres écrans |

Les aperçus du dossier `previews/` sont des PNG à la taille réelle de chaque écran, en double résolution. Ils ont été générés le 21/11/2026 avec le moteur de rendu du canvas, et montrent l'état par défaut de chaque écran : sur les écrans interactifs, la première cassette est sélectionnée.

![Les deux états](previews/mc-etats.png)

![La transition, image par image](previews/mc-transition.png)

![Les états de l'étui](previews/mc-variantes.png)

Ces `.dc.html` ne s'ouvrent pas directement dans un navigateur : ils ont besoin du runtime du canvas Design (`support.js`). Pour les voir ou les modifier, il faut passer par le canvas. Les composants `mc-cassette` et `mc-ouverte` sont importés par leur nom, donc ils doivent rester dans le même dossier que les écrans qui les utilisent.

## Prototype animé (`prototypes/cassette/`)

C'est la version la plus avancée de l'ouverture : plier, allumer, lire. Elle utilise le vrai lecteur YouTube avec le Short `RhDK9qe1TWs` (« MJ WE GOTTA GO », @SidequestTre). Pour la lancer :

```bash
python3 -m http.server 4173 --directory prototypes/cassette
```

L'entrée `cassette-proto` de `.claude/launch.json` fait la même chose.

## Écarts entre le prototype et le canvas

Le prototype a évolué après les écrans du canvas, qui n'ont pas été mis à jour :

| Point | Canvas | Prototype |
|---|---|---|
| Ouverture | Le clapet se relève et la cassette grandit | Ouverture « façon Fold » : la cassette fermée est pliée en deux, et le clapet se déplie pour former la moitié haute de l'écran, sans que l'objet grossisse |
| Charnière | Simple | Inspirée des boîtiers de cassette : pivots transparents, pattes percées qui tournent autour, dos du couvercle et nervure, épaisseur visible pendant le mouvement, léger claquement en fin d'ouverture |
| Pendant la lecture | PLAY, compteur et date à l'écran | Seulement la vidéo, le bouton son et l'étiquette. Les chiffres sont dans DISPLAY |
| Son | Coupé par défaut | Activé par défaut ; repasse en muet si le navigateur bloque la lecture sonore |

## Ce qu'on a appris en testant

- **Le bandeau de démarrage de YouTube.** Un Short intégré affiche son titre, son logo et une icône pause pendant 2 à 3 secondes, même avec `controls=0`. Le prototype recadre légèrement le lecteur et prolonge le tracking environ 2,4 s après le début de la lecture.
- **Les boutons précédent/suivant.** Les paramètres `loop=1&playlist=ID` font apparaître ces boutons. La boucle est donc faite à la main, à la fin de la vidéo.
- **La 3D et le lecteur vidéo.** La vidéo n'est jamais posée sur une partie qui tourne en 3D, et elle ne s'affiche qu'une fois le clapet à plat. C'est la règle Safari iOS déjà notée dans `docs/docs_03_retour_poc_et_contraintes_ux.md`.
- **Le tracking a une fonction.** Il couvre exactement le temps de chargement du lecteur : il n'y a jamais d'écran noir.
