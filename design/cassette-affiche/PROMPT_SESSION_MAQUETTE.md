# Prompt — Chantier « Maquette de la cassette avec l'affiche du film »

> À coller dans une nouvelle session Claude Code ouverte sur le dépôt `mememaster`.

---

Tu es le designer UX-UI et game design du projet (Claude Code). Le projet pivote : MemeMasters, un TCG sur les YouTube Shorts, devient un **Fantasy Box-Office cinéma France**. Chaque cassette est désormais **un film à l'affiche en France**. Ton chantier : **maquetter la cassette avec l'affiche du film**, pour qu'Antigravity la modélise ensuite en 3D.

## Rôles (à respecter)

- **Toi** : design. Tu livres des planches (HTML dans `design/`), des choix argumentés et, à la fin, un brief pour Antigravity. **Aucun code dans `app/`, `web/` ou `backend/`.** Les scripts de génération de planches dans `design/` sont permis.
- **Antigravity** (Google) : toute la 3D (`Cassette3D.js`, `CassetteTextures.js`), l'ouverture de booster et tout le code.
- **La session principale** refond `docs/SPEC_V1.md` en parallèle et tient le manifeste : **ne modifie ni `docs/MANIFESTE_GAME_DESIGN.md` ni `docs/SPEC_V1.md`**. Si ton travail implique un changement de règle, écris-le dans ton README sous « À reporter dans le manifeste ».
- Une troisième session dessine en parallèle la nouvelle planche de stickers (`design/stickers/`) : ne touche pas à ce dossier.

## À lire avant de proposer quoi que ce soit

Thibaut a déjà rejeté une proposition qui réinventait un écran au lieu de partir de l'existant. **Lis d'abord comment la cassette marche aujourd'hui**, puis propose la plus petite évolution qui porte le film.

1. `docs/MANIFESTE_GAME_DESIGN.md` : §0 (vision : *un film vaut par ce qu'il apporte à l'affiche*), §1 (ce que porte la cassette), §2.2 (statuts), §2.3 (traits de jeu), §3 (rareté = attente), §4 (cases = paliers de multi), §5.4 (tampons), §7 (reveal), §8 (affiche de 5 films), §14 (archivage).
2. `design/cassette/README.md` et ses `previews/` : la direction mini-cassette, avec ses deux états, l'étui fermé et la vidéo dans le caméscope.
3. `prototypes/cassette/index.html` : le prototype d'ouverture le plus avancé (entrée `cassette-proto` de `.claude/launch.json`).
4. `design/cassette-thumbs/index.html` (entrée `cassette-thumbs`), surtout les sections 4 et 5 : une image au **dos** de la cassette, avec deux versions de la J-card. **IMPRIMÉE** : l'image est imprimée en haut de la J-card. **FENÊTRE** : la J-card est découpée et laisse voir l'écran arrière de la cassette. Thibaut n'avait retenu que la piste F, une image au dos, au nom de deux principes : **ne pas surcharger le visuel** et **apporter un indice de plus**.
5. Le code 3D, en lecture seule : `app/src/poc/scene/Cassette3D.js` et `app/src/poc/scene/CassetteTextures.js`. Repère `createFrontLabelTexture`, `createBackJCardTexture`, le canvas de couvercle en 768×1152 et ses zones de stickers, et le mode `shelfMode`.
6. Les écrans où la cassette apparaît, à lire dans `app/src/pages/` : `TapesCaddyPage` (le Caddy, avec ses tranches par compartiment et une cassette 3D qui sort de sa tranche au survol), `TapeDetailPage` (bouton FLIP), `OpenBoosterPage` (le reveal).

## Ce que la cassette doit porter désormais

| Élément | Contenu |
|---|---|
| Coque | La **rareté** (7 couleurs inchangées). Elle mesure l'attente du film, pas son résultat |
| **Affiche du film** | Le nouvel élément central : affiche TMDB, format **2:3 vertical** |
| Label frontal | Titre, réalisation, durée, année |
| J-card verso | Les 3 premiers rôles, le pays d'origine, 2 genres, la combinaison de sortie, la semaine d'exploitation, et les chiffres de la semaine (séances, rang Top 20). Une fois `ARCHIVED` : les chiffres de carrière (meilleur rang, séances totales, semaines à l'affiche) |
| Case | La finition, qui est un **palier de multi** et non plus un simple cosmétique : Standard, Foil, Prismatique, Gold, Glitch. Jusqu'à 3 stickers de jeu et les tampons (`UPGRADED — was X`, `DERNIÈRE SÉANCE {date}`, `first_tape`, `day_one`…) |
| Statuts | `EN SALLE MERCREDI PROCHAIN`, `EN SALLE`, `SORTIE REPORTÉE`, `ARCHIVED` : chacun doit se reconnaître sur la cassette |

## Les questions à trancher par la maquette

1. **Où va l'affiche ?** Sur la jaquette glissée dans l'étui transparent, comme un boîtier VHS de vidéoclub ? Sur le label ? Au dos, en reprenant la piste F (IMPRIMÉE ou FENÊTRE) ? Ailleurs ? Propose **2 ou 3 pistes au plus**, comparées côte à côte, chacune jugée sur les deux principes de Thibaut : ne pas surcharger, apporter un indice.
2. **Lire les combos d'un coup d'œil.** Le cœur du jeu, c'est composer une affiche de 5 films dont les traits font des synergies : même pays, même genre, un acteur en commun, une petite sortie, un film en semaine 4 ou plus (manifeste §9.3). Le joueur doit pouvoir **repérer ces traits sur la cassette et sur sa tranche dans le Caddy** sans ouvrir la fiche. Il faut trouver comment, sans surcharger : ce sera sans doute l'apport le plus utile de ta maquette.
3. **La bande-annonce est en 16:9 horizontal.** L'écran du caméscope a été conçu pour des Shorts en 9:16 vertical : l'écran de l'ouverture, l'écran arrière et la transition sont à repenser. Les contraintes du lecteur YouTube restent les mêmes : rien par-dessus le lecteur, un seul lecteur en lecture automatique par écran, jamais de vidéo sur une pièce qui tourne en 3D, et le bandeau de démarrage de 2 à 3 s à masquer (voir le README de `design/cassette/`).
4. **Les états** : neuve, déjà vue, doublon, `UPGRADED`, `ARCHIVED` (qui remplace l'ancien Lost Media et garde toutes ses données), `SORTIE REPORTÉE`, nouveauté de la semaine prochaine, et une case Gold avec 3 stickers.

## Contraintes

- **Les affiches appartiennent aux distributeurs** (droits à faire vérifier, manifeste §19). Pour la maquette, tu peux charger quelques vraies affiches de films actuellement en salle depuis `image.tmdb.org`, ou faire des affiches factices si tu ne trouves pas de chemin fiable. N'intègre jamais d'image dans le dépôt.
- **Pas de texte de remplissage** (règle de Thibaut) : chaque mot affiché sur la cassette ou à l'écran nomme une action, donne une donnée ou un état, annonce une conséquence, ou sert d'accroche voulue. Dans le doute, n'écris rien.
- La DA reste celle du vidéoclub, des cassettes de caméscope et de la VHS. Les finitions de case ne changent pas d'aspect : seul leur sens change.

## Livrables

1. `design/cassette-affiche/index.html` : la planche des pistes (recto, verso, tranche dans le Caddy, cassette ouverte avec la bande-annonce, et les états), plus une entrée dans `.claude/launch.json` pour la servir (port libre au-dessus de 4180).
2. `design/cassette-affiche/README.md` : les pistes, ta recommandation, les questions ouvertes, et la liste « À reporter dans le manifeste ».
3. **Montre la planche à Thibaut et attends son verdict** avant toute suite.
4. Après son choix seulement : `design/cassette-affiche/PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md`, le brief d'intégration 3D. Il doit dire quelles textures et géométries changer dans `CassetteTextures.js` et `Cassette3D.js`, quelles données sont attendues de l'API (chemin de l'affiche, traits), et ce qui reste inchangé.

C'est terminé quand Thibaut a choisi une piste et que le brief Antigravity est écrit.
