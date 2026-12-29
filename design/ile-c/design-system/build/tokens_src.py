"""Source des jetons d'Île C — navigation au téléphone.
build.py écrit project/tokens.json et project/tokens.css depuis ce fichier, puis vérifie les contrastes."""

TITLE = "Île C — navigation filmarena"

# (nom, valeur, usage). Un seul thème : « jour ».
COLORS = [
    # Fonds
    ("page", "#fbf6ea", "Fond des écrans d'appli et de l'écran du téléphone."),
    ("surface", "#fffdf7", "Lignes de liste, cartes, bulles de message, posées sur `page`."),
    ("surface-sunk", "#f1e8d2", "Emplacement vide, piste d'une jauge."),
    ("line", "#e3d7bb", "Bordure 2 px des lignes, cartes, filtres inactifs et bulles ; piste de l'anneau OPEN."),
    ("chip-day", "#ede5d0", "Pastille de date entre deux groupes de messages (« Hier »). Texte `ink-day`."),
    ("scrim", "rgba(30, 22, 16, 0.30)", "Voile sur la scène quand le téléphone est sorti : la scène reste visible."),
    # Encres
    ("ink", "#33261c", "Tout le texte courant et les titres, sur `page`, `surface`, `surface-sunk`, `gold`, `app-*`. Jamais de noir."),
    ("ink-muted", "#6a5848", "Notes, heures, sous-titres, métadonnées d'une ligne. 6,6:1 sur `surface`."),
    ("ink-day", "#5b4a3c", "Texte de la pastille de date sur `chip-day` (6,7:1)."),
    ("cocoa", "#4c3c33", "Boutons ronds sombres (croix, retour d'appli), silhouettes et traits d'encre des icônes, filtre actif. Icône `on-dark`."),
    ("on-dark", "#ffffff", "Icône et texte sur `cocoa`, `lagoon`, `notif-badge`, `num`."),
    # Actions
    ("lagoon", "#2e6d68", "Coque du téléphone, bouton téléphone flottant, bouton OPEN dans une bulle, compteur de packs prêts. Texte `on-dark` (6,1:1)."),
    ("lagoon-deep", "#1d4945", "Tranche de la coque du téléphone (ombre portée pleine de 6 px)."),
    ("gold", "#f2b53a", "Action principale d'un écran (Verrouiller, Ouvrir le cadeau). Texte `ink`."),
    ("gold-deep", "#a8761a", "Tranche du bouton or (ombre pleine de 3 px)."),
    ("ring-light", "#f9e3a8", "Début du dégradé de l'anneau de recharge OPEN, icône du ticket."),
    ("ring-mid", "#e4b65b", "Milieu du dégradé de l'anneau de recharge OPEN."),
    ("ring-dark", "#9c6a12", "Fin du dégradé de l'anneau de recharge OPEN : 3,3:1 sur la piste `line`. Le début du dégradé est plus pâle (1,3:1) ; le minuteur écrit sous OPEN donne la même information en texte."),
    ("ticket", "#74222c", "Tuile velours du ticket dans OPEN, liseré `ticket-brass`."),
    ("ticket-brass", "#c9a14a", "Liseré laiton de la tuile du ticket."),
    ("num", "#a85a0c", "Numéro de salle rempli dans Programme. Texte `on-dark` (5,1:1)."),
    # Signaux
    ("notif", "#f5483e", "Point de notification, en haut à gauche d'une icône d'appli ou d'une tuile : du nouveau à voir ou quelque chose à faire. Toujours cerclé de `page`. Jamais de chiffre dedans. 3,3:1 sur `page` (le rouge de la référence, #ff544a, faisait 2,9)."),
    ("notif-badge", "#c8322a", "Pastille qui porte un nombre (non-lus). Plus foncée que `notif` pour que le chiffre blanc se lise (5,3:1)."),
    # Bobine (pièce frappée · 23/12)
    ("reel-gold", "#f9c846", "Face dorée de la Bobine."),
    ("reel-edge", "#c77e14", "Tranche ambre cannelée de la Bobine."),
    ("reel-line", "#4c3c33", "Contour, ajours et moyeu de la Bobine (encre cacao)."),
    # Une couleur par appli (fond de l'icône, écran de lancement, touche de couleur dans l'appli)
    ("app-programme", "#f7cd67", "Programme : icône, écran de lancement, pastille du multiplicateur. Texte `ink`."),
    ("app-videotheque", "#889df0", "Vidéothèque. Texte `ink` (5,9:1)."),
    ("app-cineclub", "#82d5bb", "Ciné-Club."),
    ("app-tapereport", "#f8a6b2", "Tape Report."),
    ("app-boutique", "#fc736d", "Boutique (et avatar du Guichet dans le Courrier)."),
    ("app-boxoffice", "#b77dee", "Box Office."),
    ("app-loge", "#8ac68a", "Ma loge."),
    ("app-parametres", "#9a835a", "Paramètres. Seul fond où le dessin est crème et non cacao (le cacao n'y fait que 2,9:1)."),
    ("app-courrier", "#d1da49", "Courrier."),
    ("app-floydbook", "#8fcdf2", "FloydBook : icône et écran de lancement. Dedans, l'appli a ses propres couleurs (`app/src/styles/floydbook.css`)."),
    # Couleurs de dessin des icônes
    ("icon-cream", "#f7f3e1", "Remplissage clair des dessins d'icône (page, enveloppe, engrenage)."),
    ("icon-yellow", "#ffdd36", "Étoiles, sceaux, détails jaunes des icônes."),
    ("icon-coral", "#fc736d", "Fauteuils, bandeau du calendrier."),
    ("icon-pink", "#ff66ad", "Étiquette de cassette, timbre."),
    ("icon-teal", "#59c9c0", "Bande du pack."),
    ("icon-green", "#409b5e", "Bande du pack."),
    ("icon-lavender", "#b3bfff", "Fenêtre de la cassette."),
    ("icon-orange", "#ffad00", "Anse et étiquette du pack."),
    ("icon-wood", "#7a5b45", "Bois : cassette, porte de loge, porte-bloc, socle du trophée."),
    # Raretés : pastilles de texte (la couleur pleine de l'app reste dans le jeu 3D)
    ("rarity-common-bg", "#ece8e1", "Fond de la pastille Common. Texte `rarity-common-ink`."),
    ("rarity-common-ink", "#4f4a43", "Texte Common."),
    ("rarity-uncommon-bg", "#e4f0df", "Fond de la pastille Uncommon."),
    ("rarity-uncommon-ink", "#2f6b2a", "Texte Uncommon."),
    ("rarity-rare-bg", "#e3edf8", "Fond de la pastille Rare."),
    ("rarity-rare-ink", "#1f5fa0", "Texte Rare."),
    ("rarity-epic-bg", "#8f4cfb", "Violet Epic (celui de l'app, assombri d'un cran pour que le texte blanc se lise)."),
    ("rarity-epic-ink", "#ffffff", "Texte Epic."),
    ("rarity-legendary-bg", "#e7c256", "Or Legendary."),
    ("rarity-legendary-ink", "#33261c", "Texte Legendary."),
    ("rarity-mythic-bg", "#e0204c", "Rubis Mythic (celui de l'app, assombri d'un cran pour que le texte blanc se lise)."),
    ("rarity-mythic-ink", "#ffffff", "Texte Mythic."),
    ("rarity-iconic-bg", "#ffffff", "Porcelaine Iconic. `ilec-pill--iconic` y ajoute des reflets bleutés et un liseré."),
    ("rarity-iconic-ink", "#1f5fa0", "Texte et liseré Iconic."),
]

RARITIES = ("common", "uncommon", "rare", "epic", "legendary", "mythic", "iconic")

FAMILIES = {
    "display": "\"Fredoka\", \"Nunito\", system-ui, sans-serif",
    "text": "\"Nunito\", system-ui, sans-serif",
}

TYPE_GROUPS = [
    {"name": "Titres", "family": "display", "styles": [
        {"name": "titre-lancement", "fontSize": "30px", "lineHeight": 1.1, "fontWeight": 600, "sample": "Programme", "usage": "Nom de l'appli sous l'icône, sur l'écran de lancement."},
        {"name": "titre-appli", "fontSize": "26px", "lineHeight": 1.1, "fontWeight": 600, "sample": "Vidéothèque", "usage": "Titre d'une appli, en tête du contenu, à côté de son icône."},
        {"name": "titre-conversation", "fontSize": "22px", "lineHeight": 1.1, "fontWeight": 600, "sample": "Le Guichet", "usage": "Nom de l'expéditeur en tête d'une conversation du Courrier."},
        {"name": "bouton", "fontSize": "20px", "lineHeight": 1, "fontWeight": 600, "sample": "Verrouiller (3/5)", "usage": "Bouton d'action de 60 px en bas d'écran."},
        {"name": "bouton-s", "fontSize": "17px", "lineHeight": 1, "fontWeight": 600, "sample": "Ouvrir le cadeau", "usage": "Bouton de 44 px dans une bulle ou une carte."},
        {"name": "statut", "fontSize": "18px", "lineHeight": 1, "fontWeight": 600, "sample": "Dim. 14:32", "usage": "Solde de Bobines dans l'écran du téléphone."},
        {"name": "open", "fontSize": "17px", "lineHeight": 1, "fontWeight": 700, "letterSpacing": "0.04em", "sample": "OPEN", "usage": "Mot OPEN dans la tuile de pack (mot du lexique, en majuscules)."},
    ]},
    {"name": "Texte", "family": "text", "styles": [
        {"name": "nom", "fontSize": "16px", "lineHeight": 1.2, "fontWeight": 800, "sample": "Un bon petit soldat", "usage": "Titre d'une ligne de liste, nom de l'expéditeur dans la liste du Courrier."},
        {"name": "texte", "fontSize": "16px", "lineHeight": 1.35, "fontWeight": 700, "sample": "Ton pack gratuit est rechargé.", "usage": "Texte d'une bulle de message. Jamais moins de 16 px pour une phrase."},
        {"name": "texte-s", "fontSize": "14px", "lineHeight": 1.3, "fontWeight": 700, "sample": "Drame · FR · S4", "usage": "Métadonnées d'une ligne, sous-titre d'appli, aperçu d'un message (2 lignes max)."},
        {"name": "note", "fontSize": "13px", "lineHeight": 1.2, "fontWeight": 800, "sample": "08:12", "usage": "Heure, minuteur, libellé de tuile, pastille. Taille minimale de l'interface."},
    ]},
]

SPACING = [
    ("space-1", "4px", "Écart entre titre et sous-titre."),
    ("space-2", "8px", "Entre boutons ronds côte à côte (croix et retour), entre filtres."),
    ("space-3", "10px", "Entre lignes d'une liste."),
    ("space-4", "12px", "Entre icône et titre d'une appli, entre blocs."),
    ("space-5", "16px", "Marge latérale de l'écran, marge des boutons flottants au bord."),
    ("space-6", "20px", "Entre les deux tuiles de La Place ; marge basse du bouton téléphone flottant."),
]

RADIUS = [
    ("radius-pill", "999px", "Boutons, filtres, pastilles, boutons ronds : tout ce qui se touche."),
    ("radius-row", "20px", "Lignes de liste, cartes, bulles de message (coin bas gauche de la bulle : `radius-tail`)."),
    ("radius-tail", "6px", "Coin de la bulle tourné vers l'expéditeur."),
    ("radius-tile", "26px", "Tuiles de La Place (OPEN, Téléphone)."),
    ("radius-phone", "48px", "Coque du téléphone."),
    ("radius-screen", "38px", "Écran du téléphone, dans la coque."),
]

SHADOW = [
    ("shadow-tile", "0 3px 0 rgba(0, 0, 0, 0.22)", "Tuiles de La Place posées sur la scène."),
    ("shadow-glow", "0 0 18px rgba(242, 181, 58, 0.55)", "Halo doré de la tuile OPEN quand un pack est prêt."),
    ("shadow-phone", "0 6px 0 #1d4945, 0 18px 40px rgba(0, 0, 0, 0.35)", "Coque du téléphone : tranche lagon pleine et ombre douce."),
    ("shadow-float", "0 2px 6px rgba(76, 60, 51, 0.25)", "Croix flottante au-dessus du contenu."),
    ("shadow-float-lagoon", "0 4px 12px rgba(29, 73, 69, 0.35)", "Bouton téléphone flottant."),
    ("shadow-gold", "0 3px 0 #a8761a", "Tranche du bouton or."),
]

SIZE = [
    ("size-touch", "44px", "Cible tactile minimale : croix, retour, filtres, boutons dans une bulle."),
    ("size-phone-btn", "60px", "Bouton téléphone flottant, bouton d'action de bas d'écran."),
    ("size-tile", "96px", "Tuiles de La Place (OPEN, Téléphone)."),
    ("size-app-icon", "84px", "Icône d'appli dans la grille du téléphone."),
    ("size-app-icon-head", "44px", "Icône d'appli à côté du titre, avatar d'expéditeur en tête de conversation."),
    ("size-avatar", "52px", "Avatar d'expéditeur dans la liste du Courrier."),
    ("size-launch-icon", "150px", "Icône sur l'écran de lancement."),
    ("size-dot", "24px", "Point de notification, cerclé de 4 px."),
    ("size-phone-h", "590px", "Hauteur du téléphone sorti (écran de 844 px) ; il reste 120 px de scène au-dessus sur un écran plus court."),
]
