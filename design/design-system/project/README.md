Île habille l'app filmarena comme un petit village insulaire : des galets crème posés sur des scènes peintes, une couleur par lieu, un seul bouton jaune pour l'action du moment. Ce guide dit comment construire ou migrer un écran avec ses jetons et ses composants.

## Utiliser ce système

- Charge `project/tokens.css` puis `project/components/bundle.css` (qui importe Baloo 2 et Nunito depuis Google Fonts). Toutes les classes commencent par `ile-`.
- Lis la fiche du composant (`project/components/<Composant>/README.md`) avant de l'utiliser : elle dit quel composant de l'app il remplace (`src/ui/Bouton.tsx`, `Etiquette.tsx`, `Replique.tsx`…) et ce que tu dois fournir.
- Prends toujours une valeur dans un jeton (`var(--action)`, `var(--space-6)`). Une couleur, une taille ou un rayon qui n'existe pas ici est une question pour l'utilisateur, pas une décision.
- Pars de l'écran réel : ouvre la route dans l'app, relève ses sections, ses textes et ses données, puis change seulement la couche d'interface. Ne retire jamais une section ni une donnée.
- Applique Île aux nouveaux écrans et aux écrans qu'un brief demande de migrer. Ne restyle pas un écran existant de ta propre initiative.
- Ne reprends aucun élément graphique d'Animal Crossing ni d'un autre jeu (sprites, icônes, polices, sons) : seul l'esprit est commun.

## Contenu

- L'app parle français et tutoie le joueur. Boby parle à la première personne, le jeu parle en phrases neutres (« Les résultats tombent dimanche à 20 h. »).
- Chaque texte affiché est une action, une donnée, une conséquence ou une accroche voulue. Supprime le reste : pas de phrase d'ambiance, pas de « Bienvenue ! ».
- Garde les mots du lexique : Cassette, Pack, Vidéothèque, Bobines, Ma programmation, Salle, Cadre, Top 20 du box-office. Restent en anglais : OPEN, EJECT, Tape Report, Reveal, Walkout, God Pack, ARCHIVED et les raretés (Common, Uncommon, Rare, Epic, Legendary, Mythic, Iconic).
- Casse normale partout (« Programmer en Salle 1 », « Ma programmation »). Les majuscules sont réservées aux mots du lexique qui les ont (OPEN, ARCHIVED) et aux surtitres `surtitre`.
- Un bouton dit ce qu'il fait : verbe + objet (« Ouvrir un pack gratuit (4 prêts) »). Un bouton indisponible dit pourquoi ou quand (« Il manque 100 Bobines », « Revient dans 2 h »).
- Chiffres à la française : « 1 240 », « ×1,10 », « 1 h 42 », « dim. 20h00 ». Écris la rareté en entier, jamais « R » ni « rare ».
- Pas d'emoji dans l'interface.

## Fondations visuelles

### Couleur

- Pose les écrans sans scène sur `page`. Pose le contenu dans des galets `surface`. Ce qui flotte sur un bandeau ou une scène (boutons ronds, compteur, barre de navigation) est en `surface-raised`.
- Écris le texte courant en `ink`, les titres en `ink-strong`, les notes en `ink-muted`. Sur un fond jaune, orange ou clair d'appli, écris en `ink-deep` ou en `on-app-*`.
- `action` (jaune) = l'action du moment, une seule par écran. `buy` (turquoise) = dépenser des Bobines. `danger-ink` = perdre quelque chose (Recycler), en texte seulement.
- `highlight` = ce que le joueur choisit (menu, bonus). `tag` (orange) = l'étiquette penchée qui nomme. `night` = le jeu parle sans personnage. `mint` = « En salle » et la mise en avant.
- Une couleur par lieu : Accueil et Boutique `app-accueil`, Programme `app-programme`, Vidéothèque et fiche cassette `app-videotheque`, Cinéma `app-cinema`, Moi `app-moi`. Elle colore le bandeau et la tuile active de la barre, rien d'autre.
- Les raretés (`rarity-*`) et les genres (`genre-*`) viennent de l'app : ne les change pas. Montre une rareté par une pastille carrée à côté de son nom, jamais du texte sur sa couleur. Iconic est blanc avec un reflet bleu (`rarity-iconic-glint`).
- `notif` (point rouge) signale qu'une chose attend le joueur, toujours entouré de `surface-raised`.

### Typographie

- Baloo 2 (`--font-display`) pour tout ce qui se lit d'un coup d'œil : titres, boutons, onglets, étiquettes nommantes. Nunito (`--font-text`) pour les phrases et les données.
- Utilise les styles : `titre-ecran` (24) dans le bandeau, `titre-fiche` (26), `titre-section` (21), `titre-carte` (20), `bouton` (18) et `bouton-s` (16), `menu` (17), `nom` (15), `label-nav` (12) ; `replique` (16), `texte` (15), `texte-s` (14), `note` et `pastille` (13), `surtitre` (13, majuscules, en `buy`).
- Tout le texte est gras (700 à 900) : c'est ce qui le rend lisible sur les scènes.

### Formes

- Tout ce qui contient est un galet (`ile-galet`) : un fond irrégulier sans contour ni ombre. Un galet qui porte un nom a son `ile-tag` orange penché de −5° sur le bord haut.
- Tout ce qui se touche est une pilule (`radius-pill`) : boutons, filtres, compteurs, sélecteur. Les tuiles d'appli et les portraits sont des squircles (`radius-icon`).
- Le bandeau finit par un feston de demi-cercles de 30 px dans sa propre couleur.
- Rayons : `radius-poster` (affiche), `radius-media` (image dans un galet, étagère), `radius-sheet` (feuille), `radius-panel`, `radius-nav`.

### Espacement et tailles

- Marge latérale d'écran `space-6` (14 px). Entre bandeau et contenu `space-8`. Entre blocs `space-5`. Entre étiquettes et filtres `space-2`. Entre étagères `space-9`.
- Cible tactile : jamais moins de `size-control-s` (44 px). Boutons d'action `size-control-l` (54), secondaires et ronds `size-control` (48), étiquettes non cliquables `size-pill` (30), barre `size-nav` (76).

### Ombres

- Pas d'ombre sur un fond uni. Trois exceptions : `shadow-action` sous un bouton `action` posé sur une scène ou un voile, `shadow-float` sous la barre de navigation, `shadow-pill` sous les pastilles de combo du mur.

### Scènes

- Les écrans de lieu sont en 2,5D : une image peinte en plein écran (`/scenes/le-guichet.jpg`, `le-mur-prochaine.jpg`, `les-5-portes.jpg`, `le-hall.jpg`, `la-place-jour|soir|nuit.jpg` dans `app/public`) et l'interface posée dessus. Garde la scène, sa position et ses coordonnées (`ProgrammeWallStage.tsx`) ; ne la remplace jamais par un aplat.
- Sur une scène, l'interface se limite au bandeau, aux pastilles, aux cadres, au bouton d'action et à la barre. Le texte posé directement sur l'image est dans une pastille.
- Une scène dans une carte (le guichet de la Boutique) se recadre dans un rectangle `radius-media` à l'intérieur du galet.

### États et accessibilité

- Focus clavier : contour plein 3 px `night`, décalé de 3 px.
- Actif : `aria-pressed="true"` (filtre) ou `aria-selected="true"` (sélecteur) passe en `action` ou en `surface-raised`.
- Désactivé : pointillés `line-dashed` et texte `ink-muted`, avec la raison écrite.
- Contraste : chaque couleur de texte tient 4,5:1 sur les fonds que sa note nomme. Trois genres de l'app (Action, Fantastique, Musique) sont sous ce seuil avec leur encre blanche ; leur note le signale.
- Pas d'animation qui ne sert à rien ; toute animation s'arrête avec `prefers-reduced-motion`.

## Iconographie

- Icônes au trait, en SVG en ligne, trait de 2,2 à 3 px arrondi, dessinées sur une grille de 24, en `currentColor`. Un bouton icône seul a un `aria-label`.
- La Bobine est un dessin, pas une icône : utilise `assets/Bobine/bobine.svg` partout où le solde ou un prix apparaît. Elle remplace les deux icônes actuelles de l'app.
- Boby apparaît par son portrait (`getBobyPortraitUrl(expression)` dans l'app ; `assets/Boby/boby-portrait.png` ici) dans un squircle `app-accueil`.
- Les cassettes, packs et stickers sont des objets du jeu rendus en 3D par l'app : ce système ne les redessine pas, il les pose.

## Correspondance avec le code actuel

| Dans l'app (`app/src`) | Dans Île |
|---|---|
| `ui/Bouton.tsx` principal / secondaire / fantome / danger | `ile-btn--action` / `ile-btn` / `ile-btn` / `ile-btn--danger` ; nouveau `ile-btn--buy` |
| `ui/Etiquette.tsx` tons, `rarete`, `genreCode` | `ile-pill` et ses variantes, `ile-dot--*`, `ile-genre--*` |
| `ui/CompteurBobines.tsx` | `ile-counter` avec `assets/Bobine/bobine.svg` |
| `ui/LieuScreen.tsx` en-tête | `ile-band` + `ile-app--*` |
| `ui/NavLieux.tsx` | `ile-nav` |
| `ui/Segment.tsx` | `ile-seg` |
| `woodPill` (TapesCaddyPage) | `ile-chip`, `ile-search` |
| `ui/Carte.tsx`, `.card` des pages | `ile-galet` + `ile-card` |
| `ui/Replique.tsx` et bulles recodées | `ile-replique` |
| `ui/Feuille.tsx` | `ile-sheet` + `ile-scrim` |
| `ui/Toast.tsx` | `ile-galet--nuit ile-message` |
| `ProgrammeWallStage.tsx` cadres | `ile-frame` |
| `shelfCabinet`, `shelfPlaque`, `shelfCount` | `ile-shelf` |
| (nouveau) | `ile-menu` (menu de choix sous Boby) |
