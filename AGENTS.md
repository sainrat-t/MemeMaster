# Consignes pour les agents de code

## Design system de référence : « Île C »

Avant de créer ou de modifier un écran, un composant ou un style de l'app joueur (`app/src`), lis [`design/ile-c/design-system/project/README.md`](design/ile-c/design-system/project/README.md), puis la fiche de chaque composant que tu touches dans `design/ile-c/design-system/project/components/<Composant>/README.md`.

- Prends couleurs, tailles, rayons, ombres et styles de texte dans [`tokens.css`](design/ile-c/design-system/project/tokens.css) (variables `--…`). Les classes de composants (`ilec-…`) sont dans [`components/bundle.css`](design/ile-c/design-system/project/components/bundle.css). Les icônes d'appli sont dans `design/ile-c/design-system/project/assets/Icones/`.
- La navigation se fait par le téléphone : La Place, puis le téléphone, puis une appli plein écran sans bandeau. Pas de barre d'onglets.
- Une valeur ou un composant absent du système est une question pour l'utilisateur, pas une décision prise dans le code. Pour ce qu'Île C ne couvre pas encore, garde le style actuel de la prod.
- Applique Île C aux nouveaux écrans et à ce qu'un brief demande. Ne restyle pas un écran existant sans brief. Brief en cours : [`design/ile-c/PROMPT_ANTIGRAVITY_NAVIGATION_ILE_C.md`](design/ile-c/PROMPT_ANTIGRAVITY_NAVIGATION_ILE_C.md).
- Garde les décors et les objets 3D (cassettes, packs, stickers) : le système habille l'interface posée dessus. Sur `feat/village-3d`, les décors sont en 3D (section suivante) ; ailleurs, ce sont les scènes peintes (`app/public/scenes`).
- Le système est consultable en page : https://claude.ai/artifact/VdQLHssHDhQ15MNtqMcck6. Les maquettes sont dans `design/ile-c/*.dc.html` (canevas : https://claude.ai/artifact/XWGVhxzxygNyxDUuuhGg5g). Les fichiers du dépôt font foi pour le code.

## Le village en 3D (branche `feat/village-3d`)

La Place n'est plus une scène peinte : c'est un village en Three.js où le joueur marche (`app/src/monde/`, monté par `HomePage`). Le téléphone reste le raccourci vers toutes les applis. Règles du lieu : manifeste §22.7.

- Tout est construit en code : pas de modèle importé, pas d'image générée. Une forme passe par `Lot` et `forme` (`lot.ts`), sinon les appels de dessin explosent.
- Le sol courbé n'existe qu'à l'affichage (`courbure.ts`) : collisions, chemins et lumières se calculent à plat. Tout matériau ajouté au monde passe par `courber()`.
- Un obstacle se déclare dans le `terrain` du lieu, **avant** la création du `Navigateur`.
- `/lab/monde?moment=jour|soir|nuit` montre le village avec des données fictives, sans compte.
- On entre dans tous les bâtiments sauf le guichet : `interieurs.ts` (hall, salles), `maisons.ts` (maison, vidéoclub, Ciné-Club, poste, bureau du cinéma), avec les murs de `piece.ts` et les meubles de `meubles.ts`. Le fouillis du bureau est dans `bazar.ts`, avec les emplacements de Boby (`COINS`) ; ses occupations sont dans `bobyBureau.ts` et ses poses dans `animations.js`.
- Les décors derrière les applis sont des vues du même monde : `vues.ts` les calcule une fois par session, `<DecorMonde vue="…" secours="…"/>` les affiche. Leur caméra est celle du personnage 3D posé dessus : change les deux ensemble. Les emplacements d'affiches viennent de `CASES_MUR` et `CASES_PORTES`.
- `/open` : un seul décor (`vue="comptoir"`) du pack fermé à la dernière cassette, un stand (auvent rayé, montants, étagères) en trois tons seulement : bois, vert d'eau, crème. Le rouge et l'orange sont réservés à Boby et à la mallette, pour qu'elle ressorte. Le stand du village (`guichet` dans `batiments.ts`) est le même : ses tons viennent de `STAND`, change les deux ensemble. La Boutique affiche la même vue `comptoir`, recadrée ; la vue `contrat` (inscription) reprend le même stand, vu du trottoir. C'est la même mallette de `StudioScene` du début à la fin (`showBooster({ posee: true })`). Boby est derrière le comptoir (`monde/BobyComptoir.tsx`, même caméra que la vue : `COMPTOIR`, `cameraComptoir`) ; il se baisse dès qu'une cassette s'affiche.
- Les images de `app/public/scenes` ne servent plus que de secours sans WebGL. N'en génère pas de nouvelles.
- L'ordinateur du bureau est `components/OrdinateurRetro.tsx`, un composant hors d'Île C dessiné avec ses jetons. Une appli de plus s'ajoute dans son tableau `APPLIS`. Il reste allumé quand on passe par une appli (`session`), jusqu'à « Éteindre ». Son logo en pixels vient de `design/ile-c/icons/generer_bobyos.py`.
- Un point d'action de portée `r = 0` n'a pas de bulle et ne répond qu'au toucher (les affiches du hall). `onAction` peut renvoyer une phrase : Boby la dit.
- `s.pose(objet, x, y, z, rx)` écrase la rotation en x : passe-la en argument.
- Bande-annonce des salles : `BandeAnnonce.tsx` pose le lecteur YouTube **sous** le canvas, et `Lieu.projection` perce l'image à l'endroit de l'écran. Le lecteur (web et relais natif) est dans `components/lecteurYoutube.ts`.
- Taille des personnages : `TAILLE` dans `villageois.ts` (1,25). Hauteurs de bulles, assises, foulée et distances en découlent : n'écris pas de hauteur de personnage en dur.
- Passants et amis : `habitants.ts`. Animaux et ambiance : `faune.ts`. Marche : `app/src/poc/scene/village/demarche.js`, calée sur la distance parcourue. Un passant n'a jamais de nom ni de pseudo.
- Toute réplique passe par `ui/BulleBoby.tsx` (`Replique` et `Coach` l'utilisent) : n'écris pas une autre bulle. Donne-lui une `pointe` quand Boby est à l'écran. Exceptions : le fil du Courrier (`ilec-bubble`) et la bulle d'action ci-dessous.
- Garde-robe : `poc/scene/village/vestiaire.js` est la seule liste des tenues, chapeaux et accessoires. Une nouvelle pièce s'ajoute dans `tenuesCommunes.js`, `chapeauxCommuns.js` ou `objetsCommuns.js`, dans `api/types.ts`, et dans `backend/app/services/avatar_service.py`, sinon elle ne s'enregistre pas.
- Boby : tête, oreilles, touffes, képi et costume sont dans `poc/scene/village/boby.js` ; ses mesures, dans `BOBY_SPEC` (`especes.js`). Il reste un peu plus petit que les autres. Derrière le comptoir de `/open`, `renforcerContour` épaissit son trait.
- PNJ (Floyd, le facteur flamant rose ; Erickson, le gérant hérisson du vidéoclub) : têtes, tenues et objets sont dans `poc/scene/village/pnj.js`, mesures dans `PNJ_SPECS` (`especes.js`), présence dans `habitants.ts` (`Vie.tenancier.qui`, `Vie.tournee`, et `seance` pour le gérant au cinéma), répliques au toucher dans `i18n/repliquesPnj.ts` (aucune ne donne d'information de jeu). Leurs espèces, tenues et objets sont réservés : ne les ajoute ni au vestiaire, ni au serveur.
- Comptoir d'Erickson (`/swap*`, `/t/:code`) : décor `vue="echange"`, même caméra que `monde/EricksonComptoir.tsx` (`ECHANGE`, `cameraEchange` dans `vues.ts`, change les deux ensemble). La mise en page commune est `components/echange/Comptoir.tsx` ; `SwapOffrePage` affiche tous les états d'une offre et joue l'échange, à la validation et au retour de l'autre joueur. Les cassettes en 3D et leurs vignettes viennent de `monde/cassettesEchange.ts`. On choisit sa cassette dans la Vidéothèque (`/tapes?echange=public|club|CODE`, `pages/ChoixEchange.tsx`), où une cassette programmée ou déjà en échange est verrouillée. Le meuble au milieu du vidéoclub (point `offres`) ouvre le Rayon des échanges ; il porte trois cassettes réellement proposées, au hasard, les souhaits du joueur d'abord, sans enseigne (`Lieu.offres`, `hooks/useOffresRayon.ts`), chargées en entrant dans le vidéoclub.
- Ciné-Club (`/cinema*`, `pages/CineClubPage.tsx`) : le tableau est `components/club/TableauClub.tsx` ; ses mesures et ses 20 papiers sont dans `components/club/papiers.ts` et `backend/app/services/club_board_service.py`, change les deux ensemble. La couleur tirée au sort est un secret : aucun texte ni pastille ne l'annonce hors du tableau. Le tableau 3D de la maison du club montre les mêmes post-it (`Lieu.postIts`, `TableauPostIts` dans `panneaux.ts`, `hooks/useTableauMural.ts`), chargés en entrant ; le texte y est remplacé par des traits, pour rester léger. La programmation d'un joueur s'affiche toujours avec `components/FeuilleProgrammation.tsx`. Pas de duels (`cine_club.duels_enabled`).
- Décor du Ciné-Club : `repaire.ts` (rideaux, bibliothèque, poêle, buffet, matériel de tournage, devanture au village). Les affiches de genre sont dessinées dans `DESSINS` et posées par `galerie`, les halos de lampes par `lueurs` : un seul appel de dessin chacun. Ces affiches n'ont ni titre ni nom de film. Celle du chevalet, dehors, change chaque semaine du jeu (mercredi 15 h, `numeroSemaine`) : la liste est `AFFICHES_CULTES` (`affichesCultes.ts`), une nouvelle s'ajoute à la fin. Les personnages y sont des animaux, comme au village, jamais une copie d'un personnage de film. `tamis` baisse la lumière d'un lieu pour laisser vivre ses lampes.
- La poste : `salleAttente.ts` (chaises face à face, stands de colis, file en serpentin). Les stands sont du décor, sans enseigne : une enseigne annonce toujours une action possible. Les couloirs de la file font 1,2 m ; plus étroits, la recherche de chemin ne passe plus.
- Mouton : toison, cornes et sabots sont dans `poc/scene/village/laine.js`. Il ne porte jamais de pantalon : seul le haut de la tenue s'affiche. Une nouvelle tenue évasée s'ajoute à `EVASEES`, un chapeau à bords larges à `BORDS`, un chapeau qui ne couvre pas le crâne à `POSES`, sinon la laine passe au travers.
- Contextes WebGL : un téléphone n'en accepte que quelques-uns, puis coupe le plus ancien (écran blanc, icône triste de Chrome). Tout `WebGLRenderer` fini passe par `libererRendu` ; un rendu hors écran partagé, par `creerRenduPartage` (`poc/scene/rendu3d.js`). `MondeStage` refait le monde s'il est coupé.
- Lumière des personnages posés sur un décor : `eclairageStudio.js`. N'utilise pas `RoomEnvironment` : il est soupçonné de rendre les personnages noirs sur le Google Pixel 10.
- Sièges : `Habitants.occupe()` dit si une place est prise. Joueur et passants passent par là avant de s'asseoir.
- Thème : `village` est le seul proposé au joueur, sans réglage. `vhs` ne sert qu'aux essais (`?theme=vhs`, `/lab`).
- Serveurs Vite : deux serveurs lancés sur `app/` partagent `node_modules/.vite`. Si une page devient blanche (React chargé deux fois), donne au second son propre `cacheDir`.
- La bulle d'action au-dessus d'un lieu est un composant absent d'Île C : `MondeStage.module.css` en tient lieu, avec les jetons du système.

Les sources du système (`design/ile-c/design-system/build/`) sont tenues par Claude Code : ne modifie pas `tokens.css`, `tokens.json` ni `bundle.css` à la main. Pour régénérer : `python3 -I design/ile-c/design-system/build/build.py`, puis `python3 -I design/ile-c/design-system/build/components.py`. Les icônes viennent de `design/ile-c/icons/generer_icones.py`.

Ne te sers pas de `design/design-system-b/` (« Île B ») ni de `design/design-system/` (« Île », variante A) : ces deux systèmes ne sont pas retenus.

## Répartition des rôles

Voir [`GEMINI.md`](GEMINI.md).

Exception : le village en 3D est codé par Claude Code, à la demande de l'utilisateur (22/12). Ne modifie pas `app/src/monde/` sans son accord.
