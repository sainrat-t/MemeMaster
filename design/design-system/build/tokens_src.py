"""Source of truth for the Île design system tokens.
Run build.py to write project/tokens.json and project/tokens.css from this file."""

TITLE = "Île — filmarena"

# (name, value, usage). One theme: "jour".
COLORS = [
    # Fonds
    ("page", "#f8f4e8", "Fond de chaque écran sans scène (Vidéothèque, fiches, feuilles)."),
    ("surface", "#fffbe7", "Galets crème : cartes, bulle de Boby, panneaux de contenu, posés sur `page`."),
    ("surface-raised", "#fffff7", "Ce qui se pose sur un bandeau ou une scène : boutons ronds, compteur, barre de navigation, pastilles."),
    ("tan", "#eee9ca", "Boutons secondaires et rail du sélecteur (Segment)."),
    ("line", "#e4dcb8", "Bordure 2 px des filtres inactifs. Jamais de bordure sur les galets."),
    ("line-dashed", "#d8cfa8", "Pointillés d'un bouton indisponible (« Il manque 100 Bobines », « Revient dans 2 h »)."),
    ("scrim", "rgba(37, 59, 82, 0.55)", "Voile derrière une feuille ouverte."),
    # Encres
    ("ink", "#725d4c", "Texte courant sur `page`, `surface`, `surface-raised` et `tan` (5,2:1 sur `tan`)."),
    ("ink-strong", "#5a4636", "Titres d'écran, de carte et de section sur `page`, `surface`, `surface-raised`."),
    ("ink-deep", "#3d2e1f", "Texte sur `action`, `tag`, `highlight`, `legendary` et les couleurs d'appli claires."),
    ("ink-muted", "#7a6a55", "Notes, sous-titres et texte d'un bouton indisponible, sur `page`, `surface`, `surface-raised` (4,9:1 sur `page`)."),
    # Actions et signaux
    ("action", "#ffb400", "L'action du moment : un seul bouton jaune par écran (Programmer, Ouvrir un pack). Texte `ink-deep`."),
    ("action-edge", "#b97f00", "Arête sous un bouton `action` posé sur une scène (ombre `shadow-action`)."),
    ("buy", "#04807a", "Dépenser des Bobines (Acheter, Débloquer). Texte `on-buy`. Aussi le texte de confirmation et les surtitres sur `surface` uniquement (4,6:1 ; 4,4:1 sur `page`, à éviter)."),
    ("on-buy", "#fffff7", "Texte et icône sur `buy`."),
    ("danger-ink", "#a8352a", "Texte d'une action qui fait perdre quelque chose (Recycler), sur `tan` ou `surface`."),
    ("highlight", "#ffeea0", "Galet jaune du menu de choix, panneau de bonus, badge « Bientôt »."),
    ("tag", "#ff7717", "Étiquette penchée qui nomme : qui parle (Boby), le titre d'une carte ou d'une étagère. Texte `ink-deep`."),
    ("marker", "#ffb400", "Trait de feutre sous le choix actif d'un menu (alias d'`action`, même teinte)."),
    ("night", "#253b52", "Message du jeu sans personnage, compte à rebours, verrouillage, étiquette ARCHIVED. Texte `on-night`."),
    ("on-night", "#d3fbf8", "Texte sur `night`."),
    ("mint", "#82d5bb", "Statut « En salle » et cadre d'une cassette mise en avant. Texte `on-mint`."),
    ("on-mint", "#1d3f33", "Texte sur `mint`."),
    ("notif", "#ff544a", "Point rouge sur une tuile ou un onglet : quelque chose t'attend. Toujours entouré de `surface-raised`."),
    # Une couleur par appli
    ("app-accueil", "#f7cd67", "Bandeau et onglet actif d'Accueil et de la Boutique. Texte `on-app-accueil`."),
    ("on-app-accueil", "#4a3418", "Texte et icône sur `app-accueil`."),
    ("app-programme", "#e59266", "Bandeau et onglet actif de Programme (Ma programmation, Cadre). Texte `on-app-programme`."),
    ("on-app-programme", "#3a1c0c", "Texte et icône sur `app-programme`."),
    ("app-videotheque", "#8ac68a", "Bandeau et onglet actif de Vidéothèque et de la fiche cassette. Texte `on-app-videotheque`."),
    ("on-app-videotheque", "#1f3a20", "Texte et icône sur `app-videotheque`."),
    ("app-cinema", "#889df0", "Bandeau et onglet actif de Cinéma. Texte `on-app-cinema`."),
    ("on-app-cinema", "#1c2550", "Texte et icône sur `app-cinema`."),
    ("app-moi", "#f8a6b2", "Bandeau et onglet actif de Moi. Texte `on-app-moi`."),
    ("on-app-moi", "#5a2030", "Texte et icône sur `app-moi`."),
    # Raretés (valeurs de l'app, styles/tokens.css)
    ("rarity-common", "#8a8e96", "Pastille de rareté Common. Jamais derrière du texte : le nom s'écrit en `ink` à côté."),
    ("rarity-uncommon", "#24b46a", "Pastille de rareté Uncommon."),
    ("rarity-rare", "#3d7bff", "Pastille de rareté Rare, boîtier d'une cassette Rare."),
    ("rarity-epic", "#9352ff", "Pastille de rareté Epic."),
    ("rarity-legendary", "#e7c256", "Pastille de rareté Legendary."),
    ("rarity-mythic", "#ff2e5b", "Pastille de rareté Mythic."),
    ("rarity-iconic", "#ffffff", "Pastille Iconic : blanc, avec le reflet `rarity-iconic-glint` en diagonale et le liseré `rarity-iconic-edge`."),
    ("rarity-iconic-glint", "#bfdcff", "Reflet bleu de la rareté Iconic."),
    ("rarity-iconic-edge", "#a9c8ee", "Liseré 1,5 px de la pastille Iconic, pour qu'elle se voie sur `page`."),
    # Bois (étagères de la Vidéothèque et du Cadre)
    ("wood", "#8a5a33", "Corps d'une étagère."),
    ("wood-edge", "#6b4426", "Liseré intérieur 4 px d'une étagère."),
    ("wood-deep", "#5a3920", "Fond du casier où se rangent les tranches."),
    ("wood-lip", "#b98552", "Rebord avant de l'étagère."),
    ("wood-lip-light", "#d9a46b", "Reflet 3 px sur le rebord."),
    # Bobine (la monnaie)
    ("reel-gold", "#f9c846", "Face de la Bobine."),
    ("reel-line", "#6e4a0e", "Contour, trous et moyeu de la Bobine."),
]

GENRES = [  # code, name, bg, ink — app/src/poc/cinemaMeta.js
    ("ACT", "Action", "#e4572e", "#ffffff"), ("AVE", "Aventure", "#d08c3a", "#141518"),
    ("ANI", "Animation", "#ff9f1c", "#141518"), ("COM", "Comédie", "#f4c430", "#141518"),
    ("CRI", "Crime", "#4a4e57", "#ffffff"), ("DOC", "Documentaire", "#b3a88e", "#141518"),
    ("DRA", "Drame", "#3d6fd8", "#ffffff"), ("FAM", "Familial", "#8ccb4f", "#141518"),
    ("FAN", "Fantastique", "#2e9c6c", "#ffffff"), ("GUE", "Guerre", "#6b7a3a", "#ffffff"),
    ("HIS", "Histoire", "#8c5a3c", "#ffffff"), ("HOR", "Horreur", "#b3122e", "#ffffff"),
    ("MUS", "Musique", "#d94f9c", "#ffffff"), ("MYS", "Mystère", "#4b5ba6", "#ffffff"),
    ("ROM", "Romance", "#f49ac1", "#141518"), ("THR", "Thriller", "#7a2e8e", "#ffffff"),
    ("WES", "Western", "#8b4a2b", "#ffffff"),
]
for code, name, bg, ink in GENRES:
    c = code.lower()
    COLORS.append((f"genre-{c}", bg, f"Rayon {name} : pastille de genre et bande haute des tranches. Texte `genre-{c}-ink`."))
    low = {"ACT": "3,7", "FAN": "3,5", "MUS": "3,8"}.get(code)
    note = f"Texte sur `genre-{c}`." + (f" Valeur de l'app à {low}:1, sous 4,5:1 : à corriger dans cinemaMeta.js (encre plus foncée ou fond plus sombre)." if low else "")
    COLORS.append((f"genre-{c}-ink", ink, note))

FAMILIES = {
    "display": "\"Baloo 2\", \"Nunito\", system-ui, sans-serif",
    "text": "\"Nunito\", system-ui, sans-serif",
}

TYPE_GROUPS = [
    {"name": "Titres", "family": "display", "styles": [
        {"name": "titre-ecran", "fontSize": "24px", "lineHeight": 1.05, "fontWeight": 800, "sample": "Ma programmation", "usage": "Titre dans le bandeau d'écran, une ligne, coupé par des points de suspension."},
        {"name": "titre-fiche", "fontSize": "26px", "lineHeight": 1.1, "fontWeight": 800, "sample": "Un bon petit soldat", "usage": "Titre du film sous le boîtier de la fiche cassette."},
        {"name": "titre-section", "fontSize": "21px", "lineHeight": 1.2, "fontWeight": 800, "sample": "Un bon petit soldat", "usage": "Titre d'une feuille ou d'un panneau."},
        {"name": "titre-carte", "fontSize": "20px", "lineHeight": 1.2, "fontWeight": 800, "sample": "Pack Gratuit du Guichet", "usage": "Titre d'une carte de pack ou d'offre."},
        {"name": "bouton", "fontSize": "18px", "lineHeight": 1, "fontWeight": 800, "sample": "Programmer en Salle 1", "usage": "Boutons de 52 à 56 px (action, achat)."},
        {"name": "bouton-s", "fontSize": "16px", "lineHeight": 1, "fontWeight": 800, "sample": "Recycler", "usage": "Boutons de 44 à 48 px, onglets du sélecteur, filtres (15 px)."},
        {"name": "menu", "fontSize": "17px", "lineHeight": 1, "fontWeight": 800, "sample": "Oui, programme", "usage": "Lignes du menu de choix."},
        {"name": "nom", "fontSize": "15px", "lineHeight": 1.3, "fontWeight": 800, "sample": "Boby", "usage": "Étiquette penchée (`tag`) qui nomme qui parle ou ce que contient une carte."},
        {"name": "label-nav", "fontSize": "12px", "lineHeight": 1.1, "fontWeight": 800, "sample": "Vidéothèque", "usage": "Libellé sous l'icône de la barre de navigation, casse normale."},
    ]},
    {"name": "Texte", "family": "text", "styles": [
        {"name": "replique", "fontSize": "16px", "lineHeight": 1.45, "fontWeight": 800, "sample": "On programme Dune : Deuxième partie en salle 2 ?", "usage": "Ce que dit Boby dans sa bulle."},
        {"name": "texte", "fontSize": "15px", "lineHeight": 1.4, "fontWeight": 700, "sample": "Réal. Stéphane Brizé", "usage": "Lignes d'information des cartes (fiche, impact)."},
        {"name": "texte-s", "fontSize": "14px", "lineHeight": 1.4, "fontWeight": 800, "sample": "0/5 salles · choisis tes 5 films", "usage": "Texte d'une barre d'état, d'une bulle courte."},
        {"name": "note", "fontSize": "13px", "lineHeight": 1.4, "fontWeight": 800, "sample": "1 pack gratuit toutes les 4 h (max 3)", "usage": "Description sous un titre de carte, sous-titre de bandeau."},
        {"name": "pastille", "fontSize": "13px", "lineHeight": 1, "fontWeight": 900, "sample": "Rare", "usage": "Texte des étiquettes de 28 à 30 px."},
        {"name": "surtitre", "fontSize": "13px", "lineHeight": 1.2, "fontWeight": 900, "letterSpacing": "0.08em", "sample": "TRAITS DU FILM · COMBOS", "usage": "Surtitre en majuscules dans une carte, en `buy`."},
    ]},
]

SPACING = [
    ("space-1", "4px", "Rail du sélecteur, écart entre tuile et libellé."),
    ("space-2", "6px", "Entre étiquettes, entre filtres."),
    ("space-3", "8px", "Entre icône et texte d'un bouton, entre lignes d'une carte."),
    ("space-4", "10px", "Entre éléments d'un bandeau, entre boutons côte à côte."),
    ("space-5", "12px", "Entre blocs d'un écran, marge intérieure d'un galet média."),
    ("space-6", "14px", "Marge latérale de l'écran, marge du bandeau."),
    ("space-7", "16px", "Marge intérieure d'une carte (horizontal)."),
    ("space-8", "20px", "Entre bandeau et contenu, entre sections du kit."),
    ("space-9", "26px", "Entre étagères (laisse la place de l'étiquette penchée)."),
]

RADIUS = [
    ("radius-pill", "999px", "Boutons, étiquettes, filtres, compteur, sélecteur : tout ce qui se touche."),
    ("radius-icon", "34%", "Tuiles d'appli et portraits carrés (squircle)."),
    ("radius-poster", "12px", "Affiche dans un cadre de salle."),
    ("radius-media", "26px", "Scène ou visuel à l'intérieur d'un galet."),
    ("radius-sheet", "34px", "Coins hauts d'une feuille."),
    ("radius-panel", "36px", "Panneaux à bords réguliers (le galet a sa propre forme)."),
    ("radius-nav", "38px", "Barre de navigation flottante."),
]

SHADOW = [
    ("shadow-action", "0 3px 0 #b97f00", "Uniquement un bouton `action` posé sur une scène ou un voile."),
    ("shadow-float", "0 4px 14px rgba(60, 40, 20, 0.18)", "Barre de navigation flottante."),
    ("shadow-pill", "0 2px 0 rgba(60, 40, 20, 0.25)", "Pastilles posées sur une scène (combos du mur)."),
]

SIZE = [
    ("size-control-l", "54px", "Bouton d'action principal en bas d'un panneau."),
    ("size-control", "48px", "Bouton secondaire, bouton rond (retour, partager), sélecteur, recherche."),
    ("size-control-s", "44px", "Filtre, compteur, bouton fermer : jamais moins (cible tactile)."),
    ("size-pill", "30px", "Étiquettes et pastilles d'information (non cliquables)."),
    ("size-nav", "76px", "Hauteur de la barre de navigation."),
    ("size-tile", "64px", "Tuile d'appli."),
]
