# Brief Antigravity — navigation « Île C » : le téléphone remplace les onglets

Décision de Thibaut, 21/12/2026 : l'app joueur passe à la navigation **Île C**. Ce brief vaut confirmation au sens de la règle 3 de `GEMINI.md` pour le travail décrit ici, et pour rien de plus.

La refonte graphique Île B (branche `feat/refonte-ile-b`) n'est pas reprise : Thibaut l'a jugée moins lisible. **Pars de la branche de prod `pivot/box-office`**, pas de `feat/refonte-ile-b`.

> **Mise à jour du 22/12/2026.** Sur la branche `feat/village-3d`, cette navigation est déjà codée et La Place est un village en 3D. Le téléphone a été redessiné (châssis, widgets, dock, croix flottante) : là où ce brief décrit une coque avec en-tête, c'est la [fiche Telephone](design-system/project/components/Telephone/README.md) qui fait foi. Demande à Thibaut avant de reprendre ce brief ailleurs.

## À lire d'abord

1. [`AGENTS.md`](../../AGENTS.md).
2. [`design/ile-c/design-system/project/README.md`](design-system/project/README.md) : le guide, en particulier « La navigation ».
3. La fiche de chaque composant que tu touches : `design/ile-c/design-system/project/components/<Composant>/README.md`.
4. Les maquettes : les fichiers `design/ile-c/*.dc.html`, à ouvrir dans un navigateur. Elles sont aussi sur le canevas https://claude.ai/artifact/XWGVhxzxygNyxDUuuhGg5g, et le design system en page sur https://claude.ai/artifact/VdQLHssHDhQ15MNtqMcck6.

## Le but

Remplacer la barre d'onglets du bas (`NavLieux`) et les bandeaux d'écran par trois niveaux :

1. **La Place** (`/`, `HomePage.tsx`) : la scène, et deux tuiles en bas, OPEN et Téléphone.
2. **Le téléphone** : il sort du bas, par-dessus La Place, avec une grille de 9 icônes.
3. **L'appli** : en plein écran, sans bandeau, avec la croix en haut à gauche et le bouton téléphone flottant en bas à droite.

C'est un changement de **navigation et d'en-tête**. Le contenu des écrans ne change pas : sections, textes, données et scènes restent. Si un écran demande de changer son contenu, demande d'abord à Thibaut.

## Les 9 applis et leurs routes

| Ordre | Appli | Icône | Route actuelle |
|---|---|---|---|
| 1 | Programme | `programme.svg` | `/programme` (et `/programme/en-cours`, `/programme/choisir/:salle`) |
| 2 | Vidéothèque | `videotheque.svg` | `/tapes` (et `/tapes/:archetype`, `/tape/:cardId`, `/library/:videoId`, `/craft`, `/swap…`) |
| 3 | Ciné-Club | `cineclub.svg` | `/cinema` (et `/cinema/clubs`, `/cinema/creer`, `/cinema/rejoindre/:code` ; alias `/club`) — codée le 22/12 par Claude Code : tableau de post-it, classement, mes clubs |
| 4 | Tape Report | `tapereport.svg` | `/tape-report` |
| 5 | Boutique | `boutique.svg` | `/shop` (et `/open`) |
| 6 | Box Office | `boxoffice.svg` | `/box-office` (alias `/club/hall-of-fame`) — tranché le 22/12 : Semaine (percentiles, Top 10 cliquable, Meilleur Coup Indé, Plus Gros Braquage), Événements mensuels, Tirages Mythic/Iconic avec replay 3D (zéro God Pack) |
| 7 | Ma loge | `loge.svg` | `/me` (et `/me/showcase`) |
| 8 | Paramètres | `parametres.svg` | `/settings` |
| 9 | Courrier | `courrier.svg` | nouvelle, remplace `/notifications` |

Les icônes sont dans `design/ile-c/design-system/project/assets/Icones/`. Copie-les dans `app/public/` ou importe-les. Ne les redessine pas.

## Les lots

### 1. Composants de navigation

À mettre dans `app/src/ui/`, d'après les fiches du design system :

- `BoutonFermer` : la croix. Elle range le téléphone et ramène sur La Place.
- `BoutonRetour` : la flèche. Elle remonte d'un niveau dans une appli.
- `BoutonTelephone` : 60 px, flottant en bas à droite.
- `EnTeteAppli` : croix, icône, titre, sous-titre et valeur à droite. Il remplace le bandeau de `LieuScreen` et des pages.
- `Telephone` : coque, en-tête, grille, voile. Il s'ouvre en feuille depuis le bas, sur la route courante, sans changer d'URL.
- `IconeAppli` et `Notification` : le point rouge et la pastille chiffrée.
- `LancementAppli` : 600 ms au plus, et un appui le passe.
- `TuilesPlace` : OPEN reprend `.openFab` de la prod, agrandi à 96 px, plus la tuile Téléphone.

Branchements :
- `AppShell.tsx` : retire `NavLieux` et la barre du haut des écrans d'appli.
- Monte `Telephone` au niveau de l'app, pour qu'il s'ouvre de partout.
- Ajoute le geste « glisser vers le bas » qui ramène à La Place.
- Le bouton retour système (historique) remonte d'un niveau.

### 2. La Place

- Les tuiles OPEN et Téléphone sont centrées en bas, avec la bulle de Boby au-dessus.
- En haut : la capsule Bobines, qui ouvre le téléphone, et la capsule d'échéance « Dim. 20h00 / 3/5 salles programmées », qui ouvre Programme.
- OPEN garde sa logique actuelle : recharge, nombre prêt, minuteur, ouverture.

### 3. Les applis existantes

Pour chaque appli, dans l'ordre du tableau :
- remplace le bandeau par `EnTeteAppli` ;
- ajoute `BoutonTelephone` ;
- laisse 80 px libres en bas du contenu ;
- mets le bouton d'action principal de bas d'écran à gauche du bouton téléphone (`ilec-btn--beside-phone`).

Les maquettes `AppProgramme.dc.html` et `AppVideotheque.dc.html` montrent le résultat attendu.

### 4. Courrier

- Une nouvelle appli à la place de `/notifications` : la liste des conversations par expéditeur, puis une conversation en bulles.
- Les maquettes sont `Courrier.dc.html` et `CourrierGuichet.dc.html`.
- Expéditeurs : Boby, Le Guichet, Box Office et joueurs du Ciné-Club.
- Les données viennent des notifications actuelles. Les cadeaux de `GiftNoticeBanner` deviennent des messages du Guichet, avec leur bouton dans la bulle.
- Il n'y a pas de champ de réponse.

### 5. Ménage

- Supprime `NavLieux` et les liens du haut de `AppShell` (paramètres, notifications) une fois que tout passe par le téléphone.
- Supprime la page Notifications une fois le Courrier branché.

## Règles

- Chaque couleur, taille, rayon et ombre vient d'une variable de `design/ile-c/design-system/project/tokens.css`. Aucun hex en dur dans les pages.
- Ne modifie pas `tokens.css`, `tokens.json` ni `bundle.css` à la main. Ils sont générés par `design/ile-c/design-system/build/`, que tient Claude Code. S'il te manque une valeur, demande.
- Cibles tactiles de 44 px minimum, texte de 13 px minimum, contraste de 4,5:1. Le système passe déjà ces seuils : ne descends pas en dessous.
- Chaque icône d'appli a un `aria-label` avec son nom et ce qui l'attend.
- Les scènes de `app/public/scenes/` et les objets 3D ne bougent pas.
- Le texte reste en français, au tutoiement, avec les mots du lexique.

## Ce qui reste à trancher avec Thibaut

Ne décide pas seul. Demande avant de construire ce qui en dépend :

- ~~ce que montre l'appli Box Office~~ → **tranché le 22/12** (`/box-office`, voir Manifeste §11.2 & §11.4) ;
- ce qui allume le point de chaque appli ;
- l'ouverture des applis pendant le tutoriel : toutes d'un coup, ou une à une ;
- la place des Quêtes (`/quests`) et des Événements (`/event`), qui ne sont pas dans la grille. En attendant, garde leurs accès actuels depuis les écrans.

## Fini quand

- On navigue dans toute l'app sans barre d'onglets : La Place, puis le téléphone, puis une appli, puis la croix pour revenir sur La Place.
- Chaque appli a son en-tête Île C et son bouton téléphone flottant.
- Le Courrier remplace les notifications.
- Rien n'a changé dans le contenu des écrans.
