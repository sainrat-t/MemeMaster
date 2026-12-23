Île C organise la navigation de l'app filmarena autour d'un téléphone, comme dans un village cosy. Le joueur est sur La Place, la scène du monde. Il sort son téléphone, touche une icône, et l'appli s'ouvre en plein écran. Une croix le ramène toujours sur La Place, et un bouton flottant rouvre la grille d'applis. Le système est pensé pour le doigt et pour la lisibilité : tout le texte passe 4,5:1, rien ne descend sous 13 px, et aucune cible ne fait moins de 44 px. Ce guide dit comment construire un écran avec ses jetons et ses composants.

Maquettes de référence : le canevas « Île C — le téléphone » (`design/ile-c/*.dc.html` dans le dépôt). Sources des icônes : `design/ile-c/icons/`.

## Utiliser ce système

- Charge `tokens.css`, puis `components/bundle.css`, qui importe Fredoka et Nunito depuis Google Fonts. Toutes les classes commencent par `ilec-`.
- Lis la fiche du composant (`components/<Composant>/README.md`) avant de t'en servir. Elle dit ce qu'il remplace dans l'app et ce que tu dois fournir.
- Prends toujours une valeur dans un jeton (`var(--lagoon)`, `var(--space-5)`). Une couleur, une taille ou un rayon absent d'ici est une question pour l'utilisateur, pas une décision.
- Pars de l'écran réel. Ouvre la route dans l'app, relève ses sections, ses textes et ses données, puis change seulement la navigation et la couche d'interface. Ne retire jamais une section ni une donnée.
- Le décor (le village en 3D sur `feat/village-3d`, les scènes peintes de `app/public/scenes` ailleurs) et les objets 3D (cassettes, packs, stickers) restent tels quels : le système les habille, il ne les redessine pas.
- Ne reprends aucun élément graphique d'Animal Crossing ni d'un autre jeu : sprites, icônes, polices, sons, noms comme « Nook », lettres de boutons de manette. Seul l'esprit est commun. Les icônes d'appli sont dessinées pour filmarena.

## La navigation

Trois niveaux, et pas d'onglets.

1. **La Place** (le monde). Le village occupe tout l'écran, et le joueur y marche (branche `feat/village-3d` ; ailleurs, une scène peinte).
   - En haut, deux capsules : le solde de Bobines, qui ouvre le téléphone, et l'échéance de la semaine, qui ouvre Programme.
   - En bas, deux tuiles de 96 px : **OPEN** pour ouvrir un pack, avec son anneau de recharge, et **Téléphone**.
   - Au-dessus des tuiles, une bulle de Boby peut dire ce qui attend.
2. **Le téléphone.** Un vrai téléphone de 590 px sort du bas, et le village reste visible autour sous un voile (`scrim`). Détail : [fiche Telephone](components/Telephone/README.md).
   - La croix flotte au-dessus du téléphone.
   - Deux widgets : heure et date du jeu, Bobines.
   - Un fond d'écran ton sur ton `lagoon`, sans aucune couleur d'icône.
   - 10 icônes sans nom : Programme, Vidéothèque, Ciné-Club, Tape Report, Boutique, Box Office en 84 px, puis 4 dans le dock en 66 px : Ma loge, FloydBook, Courrier, Paramètres.
3. **Une appli.** Un écran de lancement de sa couleur s'affiche, puis l'appli en plein écran, **sans bandeau**.
   - En haut : la croix, l'icône de l'appli, son nom et une donnée.
   - En bas à droite : le bouton téléphone flottant.

Les commandes, partout les mêmes :

| Geste | Effet |
|---|---|
| Croix, en haut à gauche | Range le téléphone : retour à **La Place**, d'un seul geste, depuis n'importe où. |
| Bouton téléphone, en bas à droite (60 px) | Rouvre **la grille d'applis**, pour passer d'une appli à l'autre. |
| Flèche, à côté de la croix | Remonte d'un niveau **dans l'appli**, par exemple d'une conversation à la liste du Courrier. Absente au premier niveau. |
| Glisser vers le bas depuis le haut | Comme la croix. |
| Geste retour du système | Comme la flèche, ou la croix au premier niveau. |
| Appui long sur une icône | Montre le nom de l'appli. |
| Toucher la scène au-dessus du téléphone | Range le téléphone. |

## Contenu

- L'app parle français et tutoie le joueur. Boby parle à la première personne, le jeu parle en phrases neutres.
- Chaque texte affiché est une action, une donnée, une conséquence ou une accroche voulue. Supprime le reste : pas de « Bienvenue ! », pas de phrase d'ambiance, pas de texte d'info sous les icônes.
- Le sous-titre d'une appli est une donnée : « Verrouillage dim. 20h00 », « 5 cassettes », « 3 non lus ».
- Garde les mots du lexique : Cassette, Pack, Vidéothèque, Bobines, Programme, Salle, Courrier, Ma loge. Restent en anglais : OPEN, Tape Report, Box Office, et les raretés (Common, Uncommon, Rare…).
- Un bouton dit ce qu'il fait, avec son compte : « Verrouiller (3/5) », « OPEN · 5 prêts ».
- Chiffres à la française : « 1 240 », « ×1,00 », « 2h36 », « dim. 20h00 ».
- Pas d'emoji dans l'interface.
- Les messages de service arrivent dans le **Courrier**, comme des SMS. Chacun porte une information ou une action, et n'a pas de champ de réponse.

## Fondations visuelles

### Couleur

- **Fonds.** Les écrans d'appli sont sur `page`, et les lignes, cartes et bulles sur `surface`, avec une bordure 2 px `line`. Le monde, lui, est le village.
- **Texte.** Tout le texte est en `ink`, et les métadonnées en `ink-muted` (6,6:1). Jamais de noir.
- **Cacao** `cocoa` : boutons ronds sombres (croix), filtre actif, trait d'encre des icônes.
- **Lagon** `lagoon` : le téléphone et ce qui y mène (coque, bouton téléphone flottant, glyphe de la tuile Téléphone), OPEN dans une bulle, nombre de packs prêts. Texte blanc à 6,0:1.
- **Or** `gold` : l'action principale d'un écran, une seule (« Verrouiller »). Texte `ink` à 8,0:1.
- **Une couleur par appli** (`app-*`) : le fond de son icône, son écran de lancement, et rien d'autre. Il n'y a plus de bandeau coloré.
- **Signaux.**
  - `notif` : le point rouge « à voir ou à faire », toujours cerclé de `page`.
  - `notif-badge` : la pastille chiffrée, plus foncée pour que le chiffre blanc se lise.
- **Raretés.** Une pastille claire avec un texte foncé de la même famille (`rarity-*-bg`, `rarity-*-ink`), à plus de 5,4:1.

Toutes les paires texte/fond de ce système passent 4,5:1, et tous les graphismes 3:1. `build/build.py` le vérifie. Deux teintes ont été ajustées pour y arriver :
- le point rouge, de #ff544a à #f5483e ;
- la fin de l'anneau OPEN, de #c98a1f à #9c6a12.

### Typographie

- **Fredoka** (`--font-display`) pour ce qui se lit d'un coup d'œil : titres, boutons, heure, OPEN.
- **Nunito** (`--font-text`) pour les phrases et les données.
- Styles :

  | Famille | Style | Taille |
  |---|---|---|
  | Fredoka | `titre-lancement` | 30 px |
  | Fredoka | `titre-appli` | 26 px |
  | Fredoka | `titre-conversation` | 22 px |
  | Fredoka | `bouton` | 20 px |
  | Fredoka | `statut` | 18 px |
  | Fredoka | `bouton-s`, `open` | 17 px |
  | Nunito | `nom`, `texte` | 16 px |
  | Nunito | `texte-s` | 14 px |
  | Nunito | `note` | 13 px, le minimum |

- Le texte est gras : 600 pour Fredoka, 700 à 800 pour Nunito.

### Formes

- Tout ce qui se touche est rond ou en capsule (`radius-pill`).
- Les lignes, cartes et bulles ont un rayon de 20 px (`radius-row`). La bulle de message a son coin bas gauche à 6 px (`radius-tail`).
- Le téléphone a une coque de 48 px de rayon et un écran de 38 px, avec une tranche lagon pleine dessous.
- Les tuiles de La Place ont 26 px de rayon.

### Espacement et tailles

- Marge d'écran `space-5` (16 px). Entre deux lignes `space-3`. Entre l'icône et le titre `space-4`.
- Cible tactile : jamais moins de `size-touch` (44 px).
- Tailles des boutons et tuiles :

  | Élément | Jeton | Taille |
  |---|---|---|
  | Bouton téléphone, bouton d'action | `size-phone-btn` | 60 px |
  | Tuiles de La Place | `size-tile` | 96 px |
  | Icône d'appli | `size-app-icon` | 84 px |

- Laisse 80 px libres en bas du contenu d'une appli, pour le bouton téléphone flottant.

### Ombres

- Ce qui flotte a une ombre :
  - la croix dans une appli : `shadow-float` ;
  - le bouton téléphone : `shadow-float-lagoon` ;
  - les tuiles posées sur la scène : `shadow-tile`.
- Deux éléments ont une tranche pleine : le téléphone (`shadow-phone`) et le bouton or (`shadow-gold`).
- `shadow-glow` dore la tuile OPEN quand un pack est prêt.
- Les lignes et les cartes n'ont pas d'ombre.

### États et accessibilité

- Focus clavier : contour plein 3 px `cocoa`, décalé de 3 px.
- Filtre actif : `aria-pressed="true"`.
- Chaque icône d'appli porte son nom et ce qui l'attend dans `aria-label` : « Programme, à faire : 2 salles vides ».
- L'écran de lancement et son rebond s'arrêtent avec `prefers-reduced-motion`.
- L'anneau OPEN est doublé par le minuteur écrit dessous.

## Iconographie

- **Les 10 icônes d'appli** (`assets/Icones/`) sont dessinées à la main, en SVG :
  - un fond pastel en squircle irrégulier ;
  - un objet au trait d'encre cacao, plus épais d'un côté que de l'autre ;
  - des détails crème et colorés (`icon-*`).
  
  Elles n'ont pas de nom affiché. Pour en ajouter une, passe par le générateur `design/ile-c/icons/generer_icones.py` afin de garder le même trait.
- **Les icônes d'interface** (croix, flèche, téléphone, ticket, loupe, +) sont au trait, en SVG en ligne, sur une grille de 24, avec un trait de 2,2 à 3 px arrondi, en `currentColor`. Un bouton icône seul a un `aria-label`.
- **La Bobine** est un dessin, pas une icône : utilise `assets/Bobine/bobine.svg` partout où le solde ou un prix apparaît.
- **Boby** apparaît par son portrait (`assets/Boby/`), en bulle sur La Place et comme expéditeur dans le Courrier.

## À trancher

Ces questions sont pour l'utilisateur, avant de construire ce qui en dépend :

- Le nom du téléphone dans le jeu.
- Ce qui allume le point de chaque appli.
- Les applis s'ouvrent-elles une à une pendant le tutoriel, ou toutes d'un coup ?
- Les écrans Ciné-Club, Box Office, Boutique, Tape Report, Ma loge et Paramètres ne sont pas encore dessinés : applique-leur l'en-tête et le bouton flottant, et garde leur contenu actuel.
- Les pastilles Epic, Legendary, Mythic et Iconic n'ont pas encore leur paire de couleurs lisible.
