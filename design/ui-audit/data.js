/* Inventaire UI filmarena — relevé du code app/src (branche pivot/box-office, 19/12/2026, thème village jour).
   Lignes : [n°, zone, composant, implémentation, couleurs, forme, typo, remarque]
   Implémentation : préfixe K = kit village (src/ui), L = kit legacy VHS (components/ui), H = hors kit (classe locale ou style inline).
   Remarque commençant par « ! » = écart. Zones du schéma : [fond, hauteur relative, position, items [[n°, style, texte]]]. */

const TABS = [
  ["entree", "Entrée"],
  ["accueil", "Accueil"],
  ["programme", "Programme"],
  ["videotheque", "Vidéothèque"],
  ["cinema", "Cinéma"],
  ["moi", "Moi"],
  ["partages", "Partagés"]
];

const SCREENS = [
/* ---------------- ENTRÉE ---------------- */
{ id: "welcome", tab: "entree", name: "Accueil invité", route: "/welcome", files: "pages/WelcomePage.tsx · WelcomePage.module.css", nav: false,
  zones: [
    ["scene", 3, "top", [[1, "wood", "filmarena"], [2, "chip", "RÉOUVERTURE"]]],
    ["cream", 2.2, "stack", [[3, "card", "BOBY · CHERCHE CO-FONDATEUR / Prêt à devenir un magnat du cinéma ?"], [4, "prim", "REJOINDRE BOBY ›"], [5, "txt", "J'ai déjà un compte"]]]
  ],
  rows: [
    [1, "Haut", "Logo « filmarena »", "H .brandPill", "#4b2d1b fond / #f9e3a8 texte / bordure #e4b65b", "pilule, 6×14", "Fredoka 15/700, .12em", "!Ombre --shadow-soft : jeton inexistant, aucune ombre"],
    [2, "Haut", "« RÉOUVERTURE » / « INVITATION · CODE »", "K Etiquette accent / or", "#e9f2e4 / #3d7a47", "pilule 3×10", "Fredoka 12/600", ""],
    [3, "Dock", "Carte de Boby (badge, titre, texte)", "H .card + .bobyBadge", "#fbf6eb / bordure 2,5 #6e4429 ; badge #3d7a47", "rayon 22", "titre Fredoka 18/700 ; texte 13,5", "!Bulle Boby recodée (badge vert ≠ tag velours du kit) ; ombre --shadow-card inexistante"],
    [4, "Dock", "« REJOINDRE BOBY »", "K Bouton principal plein", "#529459→#387240 / #fffdf8 / ombre #264f2c", "pilule 46", "Fredoka 14/700, MAJ", "CTA en majuscules, alors que les CTA du compte et du tuto sont en casse normale"],
    [5, "Dock", "« J'ai déjà un compte »", "H .lienCompte", "#4b2d1b souligné", "lien en ligne ≈18 px", "Nunito 13,5/800", "!Cible tactile ≈18 px"],
    [6, "Dock", "Mention légale", "H .legal", "#745842", "—", "11", ""]
  ]},
{ id: "account", tab: "entree", name: "Création de compte", route: "/account", files: "AccountPage.tsx · onboarding/AccountFlow.tsx · AccountFlow.module.css", nav: false,
  zones: [
    ["scene", 1.2, "top", [[1, "dark", "←"], [2, "glass", "COMPTE · ÉTAPE 1/2"], [3, "dark", "Plus tard"]]],
    ["cream", 4, "stack", [[4, "bar", ""], [5, "boby", "BOBY · TON GUIDE"], [6, "card", "Choisis ton pseudo"], [7, "input", "@ pseudo"], [8, "chip", "Idée au hasard"], [9, "prim", "Continuer avec ce pseudo ›"]]]
  ],
  rows: [
    [1, "Haut", "Retour", "H .iconBackBtn", "rgba(49,28,16,.72) / #fffdf8 / bordure laiton translucide", "rond 38", "—", "!38 px ; 4e forme de bouton retour de l'app"],
    [2, "Haut", "« COMPTE · ÉTAPE 1/2 »", "H .stepBadge", "#fbf6eb verre / bordure 1,5 #d9c7a6", "pilule 6×12", "Fredoka 12/700", "!3 variantes de pilule d'étape (histoire, tuto, compte) ; ombre --shadow-soft inexistante"],
    [3, "Haut", "« Plus tard »", "H .skipLink", "verre sombre / #fffdf8", "pilule ≈30", "Fredoka 12/700", "!3 boutons « passer » différents (Passer / PASSER / Plus tard)"],
    [4, "Contenu", "Progression 2 segments", "H .progressSeg", "piste #e6dac3 / plein #3d7a47", "5 px", "—", "Une 3e forme de progression (points, 2 segments, 4 segments)"],
    [5, "Contenu", "Bulle Boby « BOBY · TON GUIDE »", "H .bobyCoach", "#fffaf0 / bordure 2 #6e4429 / tag #74222c", "rayon 22, avatar 52", "tag 10,5 ; texte 13,5", "!Le kit Replique a bordure 3, rayon 18, avatar 44"],
    [6, "Carte", "Carte d'étape + titre", "H .stepCard", "#fffdf8 / bordure 2 #d9c7a6", "rayon 22", "titre Fredoka 22", ""],
    [7, "Carte", "Champ pseudo / email / mot de passe", "H .inputShell", "#fbf6eb / bordure 2 #d4c1a0 ; focus #3d7a47 + halo #e9f2e4 ; erreur #c74b3a", "rayon 18, 52 px", "16/600 (pseudo Fredoka 18)", "Meilleur champ de l'app : à reprendre comme modèle"],
    [8, "Carte", "« Idée au hasard » / suggestions", "H .diceBtn / .suggestionChip", "#fbf6eb ou #e9f2e4 / #3d7a47", "pilule ≈28", "Nunito 12 / Fredoka 12,5", "!Cibles ≈28 px"],
    [9, "Carte", "« Continuer », « Créer mon compte », « Se connecter »", "K Bouton principal plein", "#529459→#387240 / #fffdf8", "pilule 46", "Fredoka 14/700, casse normale", ""],
    [10, "Étape 3", "« PASS CO-FONDATEUR ACTIVÉ »", "H .founderPass", "#4b2d1b→#4e1820 / bordure 2,5 #e4b65b / pseudo #f9e3a8", "rayon 22", "pseudo Fredoka 26/800", "!Fredoka 800 non chargée"]
  ]},
{ id: "tutorial", tab: "entree", name: "Tutoriel", route: "/tutorial", files: "TutorialPage.tsx · BobyStoryOnboarding · Tutorial*Step · TutorialSteps.module.css", nav: false,
  zones: [
    ["scene", 1, "top", [[1, "chip", "ÉTAPE 2/4 · PROGRAMMER"], [2, "wood", "PASSER"]]],
    ["scene", 2.6, "center", [[3, "poster", "mur des 5 salles"]]],
    ["cream", 2.2, "stack", [[4, "boby", "BOBY · NOS 5 SALLES"], [5, "prim", "Programmer un film (Salle 1)"], [6, "txt", "Continuer vers la Vidéothèque"]]]
  ],
  rows: [
    [1, "Haut", "Pilule d'étape « ÉTAPE n/4 · … »", "H .stepPill", "verre #fbf6eb / bordure 2 #6e4429", "pilule 6×12", "Fredoka 12/700", "!Opaque dans l'histoire, verre ici, bordure parchemin dans le compte"],
    [2, "Haut", "« PASSER » (« Passer » dans l'histoire)", "H .skipBtn", "#4b2d1b / #f9e3a8 (histoire : #fbf6eb) / bordure #e4b65b", "pilule ≈27", "Fredoka 11,5 MAJ (histoire : 12 casse normale)", "!Même bouton, deux casses, deux couleurs, ≈27 px"],
    [3, "Scène", "Mur des 5 salles / Vidéothèque / chantier", "H ProgrammeWallStage, TapesCaddyPage", "image + 3D", "—", "—", "Réutilise les vrais écrans"],
    [4, "Dock", "Bulle « BOBY · … »", "H .bobyCard / .dialogueCard", "verre #fbf6eb / bordure 2 #6e4429 ; tag #74222c (histoire : vert #3d7a47)", "rayon 22, avatar 46", "tag 10,5 MAJ ; texte 13,5", "!5e et 6e versions de la bulle Boby"],
    [5, "Dock", "CTA d'étape", "K Bouton principal plein", "vert / #fffdf8", "pilule 46", "Fredoka 14/700", ""],
    [6, "Dock", "« Continuer vers… », « Plus tard »", "H .secondaryBtn", "transparent / #745842 souligné", "≈29", "12,5/700", "!5 styles de lien souligné dans l'entrée"],
    [7, "Personnage", "Puces espèce / couleur", "H .speciesChip / .colorChip", "#6e4429 / #fbf6eb ; actif #fbf6eb + #f9e3a8", "pilule ≈30", "Fredoka 12,5 / Nunito 12", "!Même choix stylé autrement sur /me (fond clair, actif bois)"],
    [8, "Feuille", "« CHOISIR UN FILM · SALLE n » + lignes film", "K Feuille + H .filmRow", "#fffdf8 / bordure 2 #d9c7a6 ; choisi #e9f2e4", "rayon 18", "titre Fredoka 14,5", ""],
    [9, "Étape 4", "Panneau « EN COURS DE CONSTRUCTION »", "H .constructionSign", "verre sombre / bordure 2,5 #e4b65b ; ruban dégradé or", "rayon 22", "titre Fredoka 20 ; ruban 11,5/800", "!Fredoka 800 non chargée"]
  ]},

/* ---------------- ACCUEIL ---------------- */
{ id: "home", tab: "accueil", name: "La Place", route: "/", files: "HomePage.tsx · CinemaFacadeStage · DioramaScreens.module.css", nav: true,
  zones: [
    ["scene", 1, "top", [[1, "glass", "Dim. 20h · 3/5"], [2, "honey", "Tape Report"], [3, "honey", "◉ 1 234 +"], [4, "glass", "🔔"]]],
    ["scene", 3.2, "center", [[5, "poster", "façade + 5 affiches"]]],
    ["scene", 1.1, "bottom", [[6, "boby", "Boby : …"], [7, "fab", "OPEN 2/3"]]]
  ],
  rows: [
    [1, "HUD haut", "Pilule programmation « … · n/5 »", "H .hudPill", "#fbf6eb verre / #3c2618 / bordure 2 #d9c7a6", "pilule 36", "Fredoka 12,5/700", "!36 px"],
    [2, "HUD haut", "« Tape Report », événement", "H .hudPill .hudPillCompact (.hudPillGold)", "#fdf5de / bordure #e0bd72", "pilule 30", "Fredoka 11,5/700", "!30 px"],
    [3, "HUD haut", "Solde de Bobines « + »", "K CompteurBobines", "#fdf5de / bordure 2 #e0bd72 / icône #d89b37 / « + » #3d7a47", "pilule 36", "Fredoka 15/700 tabulaire", "!36 px"],
    [4, "HUD haut", "Cloche + pastille non-lus", "H .hudIconBtn / .hudBadgeDot", "verre / pastille #c74b3a", "rond 38 / 17", "9,5/700", "!38 px"],
    [5, "Scène", "5 affiches de la marquise", "H .marqueePosterBtn", "image ; vide : tirets #b58152", "rayon 2–3", "n° 8 px", "!Texte 8 px"],
    [6, "HUD bas", "Bulle « Boby »", "H .bobyWhisper", "verre / bordure 2 #6e4429 / tag #74222c", "rayon 18, sans portrait", "Nunito 12/600", "!Recode le kit Replique (bordure 3, 14 px, portrait)"],
    [7, "HUD bas", "Bouton OPEN (anneau, compteur, minuteur)", "H .openFab", "verre ; anneau #f9e3a8→#e4b65b→#d89b37 ; compteur vert #529459", "82×82, rayon 22", "OPEN Fredoka 12/700 ; minuteur 9,5", "!Même ressource « packs gratuits » en or (anneau) et en vert (compteur) ; icône rayon 7"]
  ]},
{ id: "shop", tab: "accueil", name: "Boutique", route: "/shop", files: "ShopPage.tsx · ShopPage.module.css", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "BOUTIQUE"], [2, "honey", "◉ 1 234"]]],
    ["cream", 5, "stack", [[3, "seg", "Packs | Déco & Style"], [4, "card", "Pack Gratuit du Guichet"], [5, "prim", "Ouvrir le pack gratuit (2 prêts)"], [6, "card", "Pack Cinéma"], [7, "gold", "Acheter · 250 Bobines"], [8, "boby", "Recycle tes doublons…"]]]
  ],
  rows: [
    [1, "En-tête", "Retour + « BOUTIQUE »", "K LieuScreen", "#faf4e6 / filet 2 #e2d3b5 ; retour #fbf6eb bordure #d4c1a0", "retour 44", "Fredoka 14/700", ""],
    [2, "En-tête", "Solde de Bobines", "K CompteurBobines sans lien", "#fdf5de / #e0bd72", "pilule 36", "Fredoka 15", "!Pas cliquable ici, cliquable (avec « + ») partout ailleurs"],
    [3, "Panneau", "Onglets « Packs / Déco & Style »", "H .tabBtn", "rail #e9f2e4 bordure #d4c1a0 ; actif vert + ombre #264f2c", "pilule 40", "Fredoka 14/700", "!Recode le kit Segment (rail #fbf6eb, 38 px, 12 px, ombre #311c10)"],
    [4, "Carte héros", "« Pack Gratuit du Guichet » + guichet illustré", "H .heroCard", "#fbf6eb / bordure 2 #d9c7a6 / ombre #d4c1a0", "rayon 22", "titre Fredoka 18, casse de titre", "!Recopie le kit Carte ; titre en Title Case"],
    [5, "Carte héros", "« Ouvrir le pack gratuit (n prêts) »", "K Bouton principal plein", "vert / #fffdf8", "pilule 46", "Fredoka 14/700", ""],
    [6, "Carte pack", "« Pack Cinéma » + description", "H .packBuyCard", "comme la carte héros", "rayon 22", "titre Fredoka 17", "!17 vs 18 pour le même rôle de titre"],
    [7, "Carte pack", "« Acheter · 250 Bobines »", "H .goldBuyBtn", "#f3cd74→#d89b37 / #3c2618 / bordure 2 #4b2d1b / ombre #8d5c16", "pilule 48", "Fredoka 16/800, casse normale", "!CTA or absent du kit ; ≠ CTA or de /open (bordure laiton, 700, MAJ)"],
    [8, "Panneau", "Bulle Boby", "K Replique", "#fffaf0 / bordure 3 #6e4429 / tag #74222c", "rayon 18", "Fredoka 14/600", ""],
    [9, "Feuille", "« Confirmer · 250 Bobines » + « Annuler »", "H .goldBuyBtn + K Bouton secondaire", "or / #fbf6eb bordure #d4c1a0", "48 / 46", "16/800 vs 14/700", "!Deux boutons empilés de hauteur et graisse différentes"],
    [10, "Onglet Déco", "Cartes WIP « Fauteuils Velours »…", "H .wipCard", "#fbf6eb / tirets #d9c7a6 ; verrou #4b2d1b / #f9e3a8", "rayon 18", "Fredoka 14 ; catégorie Nunito 11 MAJ", ""]
  ]},
{ id: "open", tab: "accueil", name: "Le guichet (OPEN)", route: "/open", files: "OpenBoosterPage.tsx · OpenBoosterDecorum.module.css · antigravity.css · app.css", nav: false,
  zones: [
    ["wood", 0.8, "top", [[1, "txt", "AU GUICHET · PACK 5 CASSETTES"], [2, "glass", "QUITTER"]]],
    ["scene", 3, "center", [[3, "poster", "guichet + Boby 3D + jauge pop-corn"]]],
    ["wood", 1.4, "stack", [[4, "dark", "●●○ Gratuits 2/3 · 1h23"], [5, "gold", "OPEN · 2"], [6, "honey", "OUVRIR AVEC 250 BOBINES"]]]
  ],
  rows: [
    [1, "Sous-en-tête", "Titre d'état (« OUVERTURE… », « PACK OUVERT »…)", "H .guichetTitleText", "#f9e3a8 sur bois", "—", "Fredoka 13/700 MAJ", ""],
    [2, "Sous-en-tête", "« QUITTER », « TERMINER », « TOUT RÉVÉLER »", "H .guichetBackBtn", "verre #fbf6eb / bordure #d9c7a6", "pilule 36 (32 en inline)", "Fredoka 11/700 MAJ", "!32–36 px ; aucun Bouton du kit sur cet écran"],
    [3, "Scène", "Guichet 2.5D, Boby, jauge pop-corn", "H TicketBoothStage + PopcornRechargeGauge", "image + 3D ; plaque verre sombre, pastilles #f9e3a8 6 px", "—", "minuteur 10", "Pastilles de charge : 6 px ici, 8 px dans le deck, 9 px vertes en boutique"],
    [4, "Deck", "Barre de stock « Gratuits 2/3 · 1h23 »", "H .packStockBar", "rgba(49,28,16,.72) / bordure laiton / texte #d9c7a6", "pilule", "Fredoka 12/600", "!Bonus en vert ici (.packBonusChip), en or dans la boutique"],
    [5, "Deck", "« OPEN · n » / « AUCUN PACK · 1h23 »", "H .openGoldBtn", "#f3cd74→#d89b37 / #3c2618 / bordure 2 #f9e3a8 / ombre #8d5c16", "pilule 52", "Fredoka 16/700, .1em, MAJ", "!3e famille de CTA or"],
    [6, "Deck", "« OUVRIR AVEC 250 BOBINES »", "H .buyShardsBtn", "#fdf5de / bordure #e0bd72", "pilule 36", "Fredoka 11,5 MAJ", "!36 px"],
    [7, "Ouverture", "Pilules d'étapes « 1 · RARE », « 2 · BOÎTIER ? »", "H .stage-reveal-pill", "verre sombre ; accent calculé par rareté ; hex en inline", "pilule", "Fredoka 7,5/700 MAJ", "!Texte 7,5 px"],
    [8, "Ouverture", "« JAQUETTE », « COUVERCLE », « ▶ LECTURE », « CLOSE-UP », « SPIN 360° »", "H .stage-footer-controls button", "#fbf6eb ou vert", "pilule 36", "Fredoka 8,5 MAJ", "!8,5 px, 36 px ; CLOSE-UP / SPIN / RESET en anglais (hors lexique)"],
    [9, "Récap", "« RÉVÉLER CASSETTE n/5 », « PACK SUIVANT »", "H .hw-btn (app.css)", "vert #529459→#387240", "rayon 18, 48", "Fredoka 11/400, .1em, MAJ", "!Le CTA principal change de forme selon l'état (pilule 52 → rayon 18)"],
    [10, "Récap", "Bande de 5 mini-cassettes", "H .poc-mini-tape", "coque = rareté (calculée) ; mystère #2b2e38 ; doublon #ffd43b", "rayon 6", "étiquette 7,5", "!Hex VHS en dur"],
    [11, "Récap", "Bandeau cassette + « INFOS » « RECYCLER »", "H tout en style inline", "verre / bordure #d9c7a6", "rayon 12, boutons 32", "11/700 MAJ", "!≈100 lignes de styles inline ; boutons 32 px"],
    [12, "Rappel invité", "« SAUVEGARDER MA VIDÉOTHÈQUE »", "L Sheet + LcdChip + KeyLink alu", "fond #fbf6eb ; ombre #3f434c ; voile rgba(8,9,11,.72)", "rayon 18 ; clé rayon 10, 56", "Fredoka 13/400 MAJ .14em", "!Feuille legacy VHS dans un écran village"]
  ]},
{ id: "quests", tab: "accueil", name: "Quêtes & succès", route: "/quests", files: "QuestsPage.tsx · QuestsPage.module.css · V0Screens", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "QUÊTES & SUCCÈS"], [0, "honey", "◉ +"]]],
    ["sky", 1.2, "stack", [[2, "txt", "ROUTINE QUOTIDIENNE"], [3, "seg", "JOUR | SEMAINE | SUCCÈS"]]],
    ["cream", 4, "stack", [[4, "card", "QUÊTES DU JOUR"], [5, "bar", ""], [6, "prim", "RÉCLAMER"], [7, "ghost", "↻ 50"], [8, "boby", "Ta routine…"]]]
  ],
  rows: [
    [1, "En-tête", "« QUÊTES & SUCCÈS » + Bobines « + »", "K LieuScreen + CompteurBobines", "#faf4e6 ; pastille miel", "44 / 36", "Fredoka 14/700", ""],
    [2, "Scène", "Bandeau « ROUTINE QUOTIDIENNE »", "H .sceneBloc", "ciel #a9d9f2→#e5f4fc / #3c2618", "12×14", "Fredoka 13/700 MAJ", ""],
    [3, "Scène", "« JOUR / SEMAINE / SUCCÈS (x/y) »", "K Segment", "rail #fbf6eb / actif vert / ombre #311c10", "pilule 38", "Fredoka 12/700 MAJ", "!38 px ; seul écran de l'Accueil à utiliser le Segment"],
    [4, "Carte", "Ligne de quête", "K Carte + H .queteLigne", "#fffdf8 / bordure 1,5 #d4c1a0 ; prête #3d7a47", "rayon 18", "titre Nunito 13,5/800", ""],
    [5, "Carte", "Progression 10 segments + « 3/5 »", "H .routineBarre / .queteCompte", "#3d7a47 / vide #efe6d3", "10 px, rayon 2", "compteur Fredoka 17", "!Compteur plus gros que le titre ; rayon 2 vs fragments rayon 12"],
    [6, "Carte", "« RÉCLAMER »", "K Bouton principal compact", "vert", "pilule 38", "Fredoka 12,5 MAJ", "!38 px"],
    [7, "Carte", "Relancer « ↻ n »", "K Bouton fantôme compact", "#fbf6eb / bordure #e6dac3", "pilule 38", "12,5", "!38 px"],
    [8, "Panneau", "Récompenses « +n Bobines », « RÉCLAMÉE »", "K Etiquette or / accent / succès", "#fdf5de · #e9f2e4 · #3d7a47", "pilule", "Fredoka 12/600", "Casse mélangée entre étiquettes"]
  ]},
{ id: "notifications", tab: "accueil", name: "Notifications", route: "/notifications", files: "NotificationsPage.tsx · .module.css", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "NOTIFICATIONS"], [2, "sec", "TOUT LU (3)"]]],
    ["cream", 5, "stack", [[3, "txt", "AUJOURD'HUI"], [4, "card", "■ ÉCHANGE · il y a 2 h"], [4, "card", "■ CADEAU · hier"], [5, "txt", "■ FIN DE BOBINE"]]]
  ],
  rows: [
    [1, "En-tête", "Retour + « NOTIFICATIONS »", "K LieuScreen", "#faf4e6", "44", "Fredoka 14/700", ""],
    [2, "En-tête", "« TOUT LU (n) » / « TOUT EST LU »", "K Bouton secondaire compact / Etiquette succès", "#fbf6eb / bordure 2,5 #d4c1a0", "pilule 38", "12,5/700 MAJ", "!38 px"],
    [3, "Liste", "Titre de groupe « AUJOURD'HUI »", "H .groupTitle", "#745842", "—", "Fredoka 11/700 .1em MAJ", "4e style de titre de section"],
    [4, "Liste", "Carte de notification + tuile icône", "H .item / .tile", "#fbf6eb ; non lue #fffdf8 bordure #3d7a47 ; tuile par type", "rayon 18, 64", "type Fredoka 10/800 ; texte 13,5", "!Rayon 18 vs 22 du kit Carte ; ÉVÉNEMENT / COFFRET / CADEAU en rouge #c74b3a (couleur d'erreur)"],
    [5, "Pied", "« FIN DE BOBINE »", "H .end", "#745842", "—", "Fredoka 11/700", ""]
  ]},
{ id: "event", tab: "accueil", name: "Événements", route: "/event", files: "EventPage.tsx · EventPage.module.css", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "ÉVÉNEMENTS"], [0, "honey", "◉ +"]]],
    ["sky", 1.1, "stack", [[2, "txt", "MINI-SAISONS MENSUELLES"], [3, "prim", "Événement A"], [3, "sec", "Événement B"]]],
    ["cream", 4, "stack", [[4, "velvet", "En cours · Titre de l'événement"], [5, "card", "TA PARTICIPATION"], [6, "prim", "✨ Rejoindre l'événement"], [7, "card", "CLASSEMENT CUMULATIF"]]]
  ],
  rows: [
    [1, "En-tête", "« ÉVÉNEMENTS »", "K LieuScreen", "#faf4e6", "44", "Fredoka 14/700", ""],
    [3, "Scène", "Sélecteur d'événement", "K Bouton principal / secondaire compact", "vert si actif, parchemin sinon", "pilule 38", "12,5/700", "!3e façon de faire des onglets (Segment ailleurs, .tabBtn en boutique)"],
    [4, "Héros", "Bannière velours + semaines", "H .heroBanner / .weekPill", "#2a1812→#4b1d19 en dur ; texte #fbf6eb / #fff6e6 ; bordure = couleur venue de l'API", "rayon 22", "titre Fredoka 20", "!7 couleurs en dur ; bordure pilotée par l'API, hors jetons"],
    [5, "Carte", "« TA PARTICIPATION » + statut", "K Carte + Etiquette", "kit", "rayon 22", "—", ""],
    [6, "Carte", "« ✨ Rejoindre l'événement »", "K Bouton principal plein", "vert", "46", "14/700 casse normale", ""],
    [7, "Carte", "Classement : avatar + @pseudo + points", "K Carte + LigneCarte + Avatar sm", "avatar #f3e6cc / bordure #b58152", "avatar 32", "—", ""]
  ]},
{ id: "tapereport", tab: "accueil", name: "Tape Report", route: "/tape-report", files: "TapeReportPage.tsx · TapeReportPage.module.css", nav: false,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "TAPE REPORT"], [2, "sec", "⚡ ×1"], [2, "ghost", "⏩ SKIP ALL"]]],
    ["velvet", 2.4, "center", [[3, "screen", "1 · JETONS / 12 345"]]],
    ["velvet", 3, "stack", [[4, "card", "JETONS · 5/5 films"], [5, "score", "JETONS × MULTI = SCORE"], [6, "prim", "PASSER AU MULTI ›"]]]
  ],
  rows: [
    [1, "En-tête", "« TAPE REPORT »", "K LieuScreen sombre", "en-tête #faf4e6 sur page #4e1820", "44", "Fredoka 14/700", ""],
    [2, "En-tête", "« ⚡ ×1/×2 », « ⏩ SKIP ALL », semaine", "K Bouton compact + H select", "parchemin", "38 / 36", "12,5 ; select Nunito 12", "!38 et 36 px ; « SKIP ALL » en anglais (hors lexique)"],
    [3, "Scène", "Écran de la grande salle + grand chiffre", "H .ecranCinema / .ecranChiffre", "chiffre #e4b65b sur #efe6d3, bordure #e4b65b", "rayon 18", "Fredoka 46/700", "!Contraste ≈1,4:1 (or sur crème) ; le CompteurScore met le même or sur velours"],
    [4, "Étape", "Lignes de film « +n »", "H .jetonRowBtn", "#fffaf0 / bordure #c9b28d / score #3d7a47", "rayon 12 ; affiche rayon 4", "titre 13/800", ""],
    [5, "Étape", "Formule « JETONS × MULTI = SCORE »", "K CompteurScore formule marquise", "#4e1820 / bordure #e4b65b / valeurs #e4b65b", "rayon 22", "valeurs Fredoka 30", "Le bon modèle pour l'affichage du score"],
    [6, "Barre d'action", "« PASSER AU MULTI › », « VOIR LE CLASSEMENT › »…", "K Bouton principal plein", "vert", "46", "14/700 MAJ", "!MAJ ici, casse normale sur l'écran d'attente (« Voir ma programmation »)"],
    [7, "Collection", "« RE-RECORD », « SAVE », « UPGRADED — was … »", "H .bandeReRecord / .bandeArchive", "#fffdf8 / filet gauche #e4b65b ou #c74b3a", "rayon 12", "14", "!RE-RECORD, SAVE, UPGRADED hors exceptions du lexique"]
  ]},

/* ---------------- PROGRAMME ---------------- */
{ id: "prochaine", tab: "programme", name: "Ma programmation (brouillon)", route: "/programme", files: "ProchaineProgrammationPage.tsx · ProgrammeWallStage · DioramaScreens · V0Screens", nav: true,
  zones: [
    ["parch", 0.8, "top", [[1, "txt", "MA PROGRAMMATION · 3/5 salles"], [2, "honey", "×1,00"]]],
    ["scene", 3.2, "center", [[3, "poster", "mur : 5 cadres + liens de combos"]]],
    ["scene", 1.6, "bottom", [[4, "gold", "Combo allumé : Genre (+1)"], [5, "glass", "Genre · +2 ▬"], [6, "glass", "Boîtiers & Stickers (3)"], [7, "glass", "Programmer un film"]]]
  ],
  rows: [
    [1, "En-tête", "« MA PROGRAMMATION » + semaine · n/5 · compte à rebours", "H .parchmentHeader", "#fbf6eb / filet #d9c7a6 / ombre rgba en dur", "12×14", "Fredoka 16/700 MAJ ; sous-titre Nunito 11,5", "!Compte à rebours affiché deux fois (en-tête et légende)"],
    [2, "En-tête", "Pilule multi « ×1,00 »", "H .hudPill .hudPillGold", "#fdf5de / bordure #e0bd72", "pilule 30", "Fredoka 11,5/700", "!30 px ; le multi a 3 rendus (pilule miel, puce sur bois, CompteurScore velours)"],
    [3, "Scène", "Cadre de salle, ruban de boîtier, pastilles stickers, médaillon", "H .posterSlot / .caseRibbon / .stickerPip", "or #e4b65b, prisme #9352ff, diamant #3d7bff, noir #4b2d1b", "rayons 2 à 5", "ruban Fredoka 7,5/800", "!Texte 7,5 px ; Fredoka 800 non chargée"],
    [3, "Scène", "Liens de combos (SVG)", "H .comboPathGroup", "#e4b65b · #3d7a47 · #f9e3a8 · #d89b37", "trait 2,5 pointillé", "—", "!3 familles sur 4 dans les jaunes : peu distinguables"],
    [4, "HUD bas", "Bannière « Combo allumé »", "H .comboCelebrateBanner", "dégradé or / bordure #4b2d1b", "pilule", "Fredoka 12/700", ""],
    [5, "HUD bas", "Jauges de combo", "H .comboGaugePill", "verre ; allumée #fdf5de ; remplissage #e4b65b → #d89b37", "rayon 12, ≈30", "Fredoka 10,5", "!Allumée et éteinte presque identiques ; ≈30 px"],
    [6, "HUD bas", "« Boîtiers & Stickers (n) · +x »", "H .synergyPill", "verre / bordure #e4b65b ; variante #74222c", "pilule ≈22", "Fredoka 11/700", "!≈22 px"],
    [7, "HUD bas", "« Programmer un film »", "H .programmeCta", "#fbf6eb / bordure #d9c7a6", "pilule 44", "Fredoka 14/700", "!CTA principal de l'écran en style parchemin, pas en Bouton principal"],
    [8, "Feuille", "« MULTI & COMBOS ALLUMÉS » : CompteurScore + cartes boîtiers / stickers / jauges", "K Feuille + CompteurScore + Carte", "velours #4e1820 / or #e4b65b", "rayon 22", "titre de feuille MAJ", "!Titres de feuille tantôt MAJ, tantôt casse normale (« Règles des combos »)"],
    [9, "Feuille", "Fiche film : « Changer de film » / « Inspecter » / « Retirer de la salle »", "K Bouton principal / secondaire / fantôme", "vert / parchemin / #fbf6eb", "46", "14/700", "!« Retirer » en fantôme ici, en corbeille rouge dans « MES 5 SALLES », jamais en Bouton danger"]
  ]},
{ id: "encours", tab: "programme", name: "Ma programmation (verrouillée)", route: "/programme/en-cours", files: "ProgrammationEnCoursPage.tsx · DioramaScreens", nav: true,
  zones: [
    ["parch", 0.8, "top", [[1, "txt", "MA PROGRAMMATION · VERROUILLÉE"], [0, "honey", "×2,40"]]],
    ["scene", 2.4, "center", [[2, "poster", "les 5 portes"]]],
    ["cream", 2.6, "stack", [[3, "bar", ""], [4, "card", "1 · Titre du film · OR"], [4, "card", "2 · Salle libre"], [5, "honey", "Ciné-Club · Voir les salles ›"]]]
  ],
  rows: [
    [1, "En-tête", "« … · VERROUILLÉE » + « TAPE REPORT : … »", "H .parchmentHeader", "comme le brouillon", "—", "Fredoka 16/700 MAJ", ""],
    [2, "Scène", "Portes + médaillons", "H .posterSlot (désactivé) / .doorMedallion", "dégradé or / bordure #4b2d1b", "20 px", "Fredoka 10,5", ""],
    [3, "Panneau", "Avancement de la semaine + repères", "H .weekProgressTrack / Marks", "piste #efe6d3 / plein vert", "7 px", "repères 9,5/700", "!« Dim. 20h lock », « Mer. 15h report » : franglais"],
    [4, "Panneau", "Ligne de salle + badge boîtier + mini-stickers", "H .programmeSlotRow / .coatingBadge", "#fffdf8 / n° #4b2d1b / #f9e3a8", "rayon 12 ; stickers rayon 3", "12/700 ; badge 9,5", "!Couleur de boîtier calculée par 3 fonctions différentes selon l'écran"],
    [5, "Panneau", "Raccourci « Ciné-Club · … »", "H ligne réutilisée + style inline miel", "#fdf5de", "≈26 px", "12/700", "!Ressemble à une ligne d'info ; ≈26 px"]
  ]},
{ id: "choisir", tab: "programme", name: "Choisir un film", route: "/programme/choisir/:salle", files: "ChoisirFilmPage.tsx · TapesCaddyPage.module.css · DioramaScreens", nav: false,
  zones: [
    ["wood", 1.6, "stack", [[1, "wood", "‹"], [2, "txt", "Cadre 3"], [3, "wood", "Retirer"], [4, "wood", "Statut | Rareté | Chercher"], [5, "input", "Titre du film ou réalisateur…"], [6, "dark", "Multi ×1,4 · Genre +1"]]],
    ["wood", 3.6, "stack", [[7, "velvet", "MERCREDI PROCHAIN"], [8, "spines", ""], [7, "velvet", "EN SALLE"], [8, "spines", ""]]]
  ],
  rows: [
    [1, "En-tête", "Retour (chevron seul)", "H .woodPill", "#fbf6eb / bordure #d9c7a6 / ombre #311c10", "pilule 34", "—", "!34 px, icône seule"],
    [2, "En-tête", "« Cadre n » + « n cassettes programmables »", "H .vitrineTitle", "#f9e3a8 / sous-titre #d9c7a6", "—", "Fredoka 20/700", "!« Cadre n » ici, « Salle n » sur le bouton de confirmation"],
    [3, "En-tête", "« Retirer »", "H .woodPill", "neutre #fbf6eb", "34", "Fredoka 12/700", "!4e style de retrait"],
    [4, "Filtres", "« Statut / Par genre », tri, « Chercher », sélecteurs", "H .woodPill / .woodSelect", "#fbf6eb ; actif vert", "pilule 34", "Fredoka 12/700", "!34 px"],
    [5, "Filtres", "Recherche", "H .searchInput", "#fbf6eb / bordure 2 #d9c7a6", "pilule 40", "13,5/600", "!2 styles de recherche dans l'app (ici pilule, ailleurs rayon 18 fond #efe6d3)"],
    [6, "En-tête", "Barre Balatro « Multi ×n » + puces", "H .balatroChooserBar", "rgba(33,21,12,.72), texte #fbf3e2 en dur", "rayon 12", "11 / 10,5", "!#fbf3e2 et rgba hors palette"],
    [7, "Rayons", "Plaque de rayon", "H .shelfPlaque", "#74222c / bordure #e4b65b / #f9e3a8", "rayon 6", "Fredoka 11/700 MAJ", "Rayon 6 hors échelle"],
    [8, "Rayons", "Tranches de cassettes (3D au survol)", "H .caddy-* + CaddySpineRow", "bac #6d4327→#462a18", "—", "—", "Jetons nommés --navy-* pour des bruns"],
    [9, "Feuille", "Carte film + traits de combos + « Programmer en Salle n »", "K Feuille + Etiquette + Bouton principal", "kit", "46", "—", "!Rareté affichée en clé brute (« epic »)"]
  ]},

/* ---------------- VIDÉOTHÈQUE ---------------- */
{ id: "tapes", tab: "videotheque", name: "Vidéothèque", route: "/tapes", files: "TapesCaddyPage.tsx · CaddyShelf3D · antigravity.css · app.css", nav: true,
  zones: [
    ["wood", 1.4, "stack", [[1, "txt", "Vidéothèque · 48 cassettes"], [2, "honey", "◉ +"], [3, "wood", "Statut | Rareté | Chercher | Doublons | Programmer | Craft | Échanges"], [4, "txt", "Appui long et glisse…"]]],
    ["wood", 4, "stack", [[5, "velvet", "EN SALLE · 12"], [6, "spines", ""], [5, "velvet", "MERCREDI PROCHAIN · 8"], [6, "spines", ""]]]
  ],
  rows: [
    [1, "En-tête", "« Vidéothèque » + « n cassettes »", "H .vitrineTitle", "#f9e3a8 sur bois #4b2d1b→#6e4429", "—", "Fredoka 20/700", "3e style de titre d'écran (laiton sur bois)"],
    [2, "En-tête", "Solde de Bobines", "K CompteurBobines", "miel", "36", "Fredoka 15", "!36 px"],
    [3, "Filtres", "7 pilules d'actions et filtres", "H .woodPill", "#fbf6eb ; actif vert", "pilule 34", "Fredoka 12/700", "!34 px ; « Craft » ici, « FABRICATION (CRAFT) » sur l'écran"],
    [4, "Corps", "Aide « Appui long et glisse… »", "H style inline", "#745842 sur bois #6e4429", "—", "11,5/700", "!Contraste ≈1,3:1, illisible"],
    [5, "Étagère", "Plaque + compteur du rayon", "H .shelfPlaque + .shelfCount / K Etiquette genre", "#74222c / #e4b65b ; compteur verre sombre", "rayon 6 / pilule", "Fredoka 11/700 MAJ", "!Compteur : 2 composants différents selon le tri"],
    [6, "Étagère", "Tranches de cassettes", "H .caddy-spine-v2 (.cs2-*)", "rareté depuis cardMapper.ts (hex en TS) ; doublon #ffd43b ; LCD #141714 / #a8f07a", "50×170", "6,5 à 10,5 px", "!Textes 6,5–7 px ; ≈40 hex VHS en dur"],
    [7, "3D", "Pilule titre au survol", "H .caddy-hover-3d-pill", "#3c2618 / bordure #e4b65b", "pilule", "11", "!Définie deux fois, la 2e en !important"],
    [8, "Feuille", "« PROCHAINE PROGRAMMATION » : 5 salles", "K Feuille + Carte (ProgrammerSalleSheet)", "lignes #fffdf8 ; retrait #c74b3a", "ligne 46 ; fermer 40", "—", "!Rareté en clé brute ; fermer 40 px"]
  ]},
{ id: "compartment", tab: "videotheque", name: "Rayon par archétype", route: "/tapes/:archetype", files: "CompartmentPage.tsx · .module.css (kit legacy)", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "HUMOR & COMEDY"]]],
    ["cream", 5, "stack", [[2, "lcd", "007/42 · 35 TO FIND"], [3, "seg", "BY RARITY | BY CREATOR"], [4, "chip", "ALL C UC R E L M I"], [5, "poster", "grille de cassettes + cases « ? NOT YET »"]]]
  ],
  rows: [
    [1, "En-tête", "Retour + titre anglais", "L ScreenHeader", "#faf4e6 / filet 1,5 #e2d3b5", "44 (rond 34)", "Fredoka 14/700 MAJ", "!Écran entièrement en kit legacy"],
    [2, "Progression", "« 007/42 », « 35 TO FIND »", "L LcdPanel", "#fdf5de / #3d7a47 ; ombre interne rgba(0,0,0,.6) ; segment éteint #2b3a28", "rayon 8", "Fredoka 40 / 22", "!Ombre noire sur crème ; anglais"],
    [3, "Onglets", "« BY RARITY / BY CREATOR »", "L SegTabs", "actif dégradé #fbf6eb→#ead9b5, texte #f5eee0", "40, rayon 9", "Fredoka 8,5 MAJ", "!Texte actif quasi invisible ; 8,5 px"],
    [4, "Filtres", "Tuiles de rareté", "H .rarityBtn", "dégradés --rarity-*-bg ; « ALL » même souci de contraste", "tuile 30 / cible 44, rayon 5", "Fredoka 8", "!8 px"],
    [5, "Grille", "Faces de cassettes + cases fantômes", "L CassetteFace + H .ghost", "fenêtre #0b1129, tirets #4a4d55 (hex VHS)", "rayon 5–6", "—", "!Hex VHS en dur"],
    [6, "Accès", "Route", "—", "—", "—", "—", "!Aucun lien dans l'app ne mène ici"]
  ]},
{ id: "tapedetail", tab: "videotheque", name: "Fiche cassette", route: "/tape/:cardId", files: "TapeDetailPage.tsx · TapeDetailPage.module.css", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "TITRE DU FILM"], [2, "sec", "FLIP"]]],
    ["dark", 2.4, "center", [[3, "poster", "cassette 3D"]]],
    ["cream", 4, "stack", [[4, "txt", "Titre du film"], [5, "chip", "Epic · DRA · ARCHIVED"], [6, "card", "IMPACT"], [6, "card", "FILM"], [7, "key", "PROGRAMMER · PROCHAINE SEMAINE"], [8, "keyw", "LECTURE"], [9, "keyw", "ÉCHANGER"], [10, "keyd", "RECYCLER"]]]
  ],
  rows: [
    [1, "En-tête", "Retour + titre en MAJ", "L ScreenHeader", "#faf4e6", "44 (rond 34)", "Fredoka 14/700 MAJ", "!Titre affiché deux fois (MAJ en haut, Nunito 21 dessous)"],
    [2, "En-tête", "« FLIP », Partager", "H .flipBtn", "#fffdf8 / bordure #d4c1a0", "34 (cible 44)", "Fredoka 11 .06em", "!« FLIP » en anglais"],
    [3, "Scène", "Cassette 3D + « ×N » + « +N BOBINES »", "H StudioStage3D / .dupBadge", "chargement #23262f→#101114 ; badge #e4b65b rayon 4", "360–460 px", "Fredoka 20–22", "!Placeholder sombre VHS sur écran crème"],
    [5, "Infos", "Rareté, genres, « ARCHIVED », n° de série", "K Etiquette", "rareté unie, texte blanc sur vert #24b46a", "pilule", "Fredoka 12/600", "!Blanc sur vert ≈2,6:1 ; étiquettes centrées, titre à gauche"],
    [6, "Cartes", "« IMPACT », « FILM », « RÉSULTATS »", "K Carte + LigneCarte", "#fbf6eb / bordure #d9c7a6", "rayon 22", "catégorie Fredoka 12 vert", ""],
    [7, "Actions", "« PROGRAMMER · PROCHAINE SEMAINE »", "L Key alu lg", "vert #529459→#387240", "rayon 10, 56", "Fredoka 13/400 MAJ .14em", "!Même vert que le Bouton principal, mais forme, hauteur, casse et graisse différentes"],
    [8, "Actions", "« LECTURE »", "L Key navy lg", "#4b2d1b / #f9e3a8 / ombre #311c10", "rayon 10, 56", "Fredoka 13 MAJ", "Le style bois n'existe pas dans le kit village"],
    [9, "Actions", "« ÉCHANGER »", "L KeyLink navy", "#4b2d1b / #f9e3a8", "rayon 9, 46", "Fredoka 8,5 MAJ", "!8,5 px ; grille 3 colonnes pour 2 boutons"],
    [10, "Actions", "« RECYCLER »", "L Key dark", "#fffdf8 / contour #d4c1a0", "rayon 9, 46", "Fredoka 8,5 MAJ", "!Action destructive en crème ; « dark » est un bouton clair"],
    [11, "Feuille", "Recycler : préréglages, interrupteur, compteur ±, total", "L Sheet + H .presetBtn / .stepBtn / .specialToggle", "voile rgba(8,9,11,.72), poignée #4a4d55 ; actif #4b2d1b", "préréglages 36, ± 30", "Nunito 13 ; Fredoka 32 (gain)", "!Feuille legacy ; cibles 30–36 px ; Nunito vs Fredoka pour les puces"]
  ]},
{ id: "play", tab: "videotheque", name: "Lecture (magnétoscope)", route: "/tape/:cardId/play", files: "TapePlayPage.tsx · CamcorderPlayer.tsx · antigravity.css", nav: false,
  zones: [
    ["vhs", 3, "center", [[1, "screen", "écran 16/9 · ● PROJECTION"]]],
    ["cream", 1.6, "stack", [[2, "lcd", "00:12"], [3, "sec", "SON"], [3, "sec", "INFOS"], [4, "danger", "⏏ EJECT"]]],
    ["cream", 1.2, "stack", [[5, "card", "AVEC · RÉAL. · PAYS"]]]
  ],
  rows: [
    [1, "Écran", "Salle (lambrequin, rideaux, écran) + « NO SIGNAL »", "H .vcr-cinema-* / .cam-no-signal", "≈30 hex en dur : #2b2340, #c4583f, bleu #2447d8→#1834a8", "—", "Fredoka 40 / 19", "!Fond violet écrasé par .cam-player (#1c1e24), jamais visible"],
    [2, "Magnétoscope", "Façade, LED, afficheur", "H .vcr-standalone-deck", "#f5efe2→#e8decb / bordure #543728", "rayon 14", "Fredoka 17", "!Hex en dur"],
    [3, "Magnétoscope", "« SON », « INFOS »", "H .vcr-key", "#fbf6eb / bordure 2 #d9c7a6 ; actif #e9f2e4", "pilule 44", "Fredoka 11,5/700 MAJ", "Fallbacks var() périmés (#bfb6a3, #2b3d59)"],
    [4, "Magnétoscope", "« ⏏ EJECT »", "H .vcr-key-eject", "#c74b3a / bordure #9f3829", "pilule 44", "Fredoka 11,5 MAJ", "EJECT : terme du lexique, OK"],
    [5, "Tiroir", "Infos film", "H .vcr-infos-drawer", "#fbf6eb / bordure 2,5 #d9c7a6 ; séparateur #e6dfd1", "rayon 22", "libellé 10,5 MAJ ; valeur Nunito 13", ""]
  ]},
{ id: "library", tab: "videotheque", name: "Fiche archive", route: "/library/:videoId", files: "LibraryTapePage.tsx · .module.css (kit legacy)", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "LIBRARY · MM-DV"]]],
    ["cream", 5, "stack", [[2, "poster", "face de cassette"], [3, "chip", "EPIC · HUMOR · TRADE ONLY"], [4, "keyw", "PIN"], [5, "lcd", "COPIES LEFT · PROPOSED BY"], [6, "key", "LOOK FOR A SWAP"]]]
  ],
  rows: [
    [1, "En-tête", "« LIBRARY » + n°", "L ScreenHeader", "#faf4e6 ; n° #3d7a47", "44", "Fredoka 14 / 17", "!Écran entièrement en anglais et en kit legacy"],
    [3, "Étiquettes", "Rareté, archétype, tag, « TRADE ONLY »", "H .chip*", "#16220f / #2c4220 (hex VHS) ; rgba(255,212,59,…)", "rayon 5", "Fredoka 8,5 MAJ", "!8,5 px ; liens ≈20 px"],
    [4, "Coffret", "« PIN … »", "L Key navy md", "#4b2d1b / #f9e3a8", "rayon 10, 48", "Fredoka 12 MAJ", ""],
    [5, "Infos", "« COPIES LEFT », « PROPOSED BY »", "L Panel + dl", "#fbf6eb ; valeur #3d7a47", "rayon 10", "8,5 / 14 / 19", "!Anglais"],
    [6, "CTA", "« LOOK FOR A SWAP »", "L KeyLink alu lg", "vert", "rayon 10, 56", "Fredoka 13 MAJ", "!Anglais"]
  ]},
{ id: "craft", tab: "videotheque", name: "Fabrication", route: "/craft", files: "CraftPage.tsx · V0Screens.module.css", nav: true,
  zones: [
    ["sky", 1.1, "stack", [[1, "txt", "FABRICATION (CRAFT)"], [2, "honey", "◉ 1 234"]]],
    ["cream", 5, "stack", [[3, "card", "QUOTA QUOTIDIEN · 1/1"], [4, "chip", "Toutes · Rare · Epic · Legendary"], [5, "input", "Rechercher un film EN SALLE…"], [6, "card", "▣ Titre · Epic · 400 Bobines"], [6, "card", "▣ Titre · Rare · 150 Bobines"]]]
  ],
  rows: [
    [1, "Scène", "« FABRICATION (CRAFT) » + sous-titre", "K LieuScreen + H .sceneTitre", "ciel #bfe3f5", "—", "Fredoka 13/700 MAJ", "!Pas de bouton retour (LieuScreen sans titre ni retour)"],
    [3, "Panneau", "« QUOTA QUOTIDIEN »", "K Carte + Etiquette succès / neutre", "kit", "rayon 22", "—", ""],
    [4, "Filtres", "Puces de rareté", "H .filtrePuce", "#fbf6eb / bordure 1 #d4c1a0 / #745842 ; actif vert", "pilule 36", "Nunito 12/700", "!36 px ; Nunito ici, Fredoka pour les mêmes puces en Vidéothèque"],
    [5, "Recherche", "Champ", "H .rechercheChamp", "#efe6d3 / bordure 1,5 #d4c1a0", "rayon 18, 42", "14", "!2e style de recherche"],
    [6, "Liste", "Carte film (affiche, rareté, prix)", "H .carteChoix + K Etiquette", "#fbf6eb / bordure 1,5 #d4c1a0 ; prix or ou danger", "rayon 18", "titre 13,5/800", "Affiche manquante : texte « VHS »"],
    [7, "Feuille", "« Fabriquer · Titre » + « Fabriquer (N Bobines) »", "K Feuille + LigneCarte + Bouton principal", "kit", "46", "14/700", ""]
  ]},
{ id: "swap", tab: "videotheque", name: "Échanges", route: "/swap", files: "SwapPage.tsx · V0Screens.module.css", nav: true,
  zones: [
    ["sky", 1.1, "stack", [[1, "txt", "ÉCHANGES · 2/5 aujourd'hui"], [2, "prim", "+ Nouvelle offre"]]],
    ["cream", 5, "stack", [[3, "card", "BONUS D'ÉCHANGE QUOTIDIEN"], [4, "prim", "Créer une offre"], [4, "sec", "Échange à l'aveugle"], [5, "input", "Code d'échange"], [6, "seg", "REÇUS | ENVOYÉS | SOUHAITS"], [7, "card", "Titre · Epic · expire dans…  ›"]]]
  ],
  rows: [
    [1, "Scène", "« ÉCHANGES » + compteur", "H .sceneTitre", "ciel", "—", "Fredoka 13 MAJ", "!Pas de bouton retour"],
    [2, "Scène", "« + Nouvelle offre »", "K Bouton principal compact", "vert", "38", "12,5", "!Doublon : « Créer une offre » mène au même endroit"],
    [4, "Panneau", "« Créer une offre » / « Échange à l'aveugle »", "K Bouton principal / secondaire plein", "vert / #fbf6eb bordure 2,5 #d4c1a0", "46", "14/700", ""],
    [5, "Panneau", "Champ code + « Ouvrir »", "H .rechercheChamp + K Bouton secondaire compact", "#efe6d3", "42 / 38", "14", ""],
    [6, "Onglets", "« REÇUS / ENVOYÉS / SOUHAITS »", "K Segment", "kit", "38", "Fredoka 12 MAJ", "!MAJ ici, casse normale sur /swap/new"],
    [7, "Liste", "Ligne d'offre", "H .ligneAction", "#fbf6eb / bordure 2 #d9c7a6", "rayon 18", "Fredoka 14/600", ""],
    [8, "Invité", "« LIE TON COMPTE POUR ÉCHANGER » + « SAVE MY TAPES »", "H GuestLockWall + L KeyLink alu", "bleu VHS #1b2952, cadenas #f0473b", "rayon 10, 56", "Fredoka 15/400 MAJ", "!Mur VHS bleu et CTA anglais"]
  ]},
{ id: "swapoffer", tab: "videotheque", name: "Offre d'échange", route: "/swap/new · /swap/:code · /t/:code", files: "SwapNewPage · SwapLinkPage · SwapReceivedPage", nav: false,
  zones: [
    ["sky", 1, "stack", [[1, "txt", "OFFRE D'ÉCHANGE · CODE"], [2, "ghost", "Retour"]]],
    ["cream", 5, "stack", [[3, "card", "LIEN À PARTAGER · Ouvert"], [4, "card", "IMPACT · exemplaire proposé"], [5, "prim", "Accepter l'échange"], [5, "danger", "Refuser"], [6, "danger", "Annuler l'offre"]]]
  ],
  rows: [
    [2, "Scène", "« Retour »", "K Bouton fantôme compact, à droite", "#fbf6eb / bordure #e6dac3", "38", "12,5", "!Retour texte à droite ; ailleurs chevron à gauche"],
    [3, "Panneau", "« LIEN À PARTAGER » + statut + « Copier le lien »", "K Carte + Etiquette + Bouton secondaire", "accent / or / succès / danger", "46", "—", ""],
    [4, "Panneau", "Exemplaire proposé", "H ExemplarImpactCard", "Carte + .carteChoix annulé en inline", "rayon 22", "—", "« UPGRADED — was … » en anglais"],
    [5, "Panneau", "« Accepter » / « Refuser »", "K Bouton principal + danger", "vert / #c74b3a ombre #6e2318", "46", "14/700", "!Ombre 4 px pour danger, 3 px pour les autres"],
    [7, "Onglets", "« N'importe quelle Epic / Depuis mes souhaits »", "K Segment", "kit", "38", "casse normale", ""],
    [8, "Fichiers", "4 feuilles de style Swap*.module.css", "—", "—", "—", "—", "!Jamais importées (les pages utilisent V0Screens)"]
  ]},

/* ---------------- CINÉMA ---------------- */
{ id: "hall", tab: "cinema", name: "Le Hall (Ciné-Club)", route: "/cinema", files: "CineClubPage.tsx · DioramaScreens · V0Screens", nav: true,
  zones: [
    ["scene", 0.9, "top", [[1, "glass", "CINÉ-CLUB · 6/20"], [2, "honey", "◉ +"]]],
    ["scene", 3.2, "center", [[3, "poster", "hall + tableau + villageois 3D"], [4, "chip", "TOI"], [4, "chip", "@ami"]]],
    ["scene", 1.2, "bottom", [[5, "honey", "WORK IN PROGRESS"], [6, "glass", "Classement"], [6, "glass", "Box-Office"]]]
  ],
  rows: [
    [1, "HUD haut", "« CINÉ-CLUB · n/20 »", "H .hudPill", "verre #fbf6eb", "pilule 36", "Fredoka 12,5/700", "!En-tête en pilules flottantes ; Programme a un en-tête parchemin plein"],
    [3, "Scène", "Tableau d'affichage (top 3)", "H .hallNoticeBoard", "titre #4b2d1b ; score #74222c", "zone en %", "titre 9 ; lignes 8,5", "!Textes 8,5–9 px"],
    [4, "Scène", "Étiquettes de pseudo « TOI / @x / BOBY »", "H .hallNameTag", "#fbf6eb / bordure #d9c7a6", "pilule ≈19", "Fredoka 10,5 MAJ", "!≈19 px cliquables"],
    [5, "HUD bas", "« WORK IN PROGRESS »", "H .wipSignBtn", "#fdf5de / tirets #b8852b", "rayon 12, ≈25", "Fredoka 11 MAJ", "!Anglais ; ≈25 px"],
    [6, "HUD bas", "« Classement », « Box-Office », « Créer un club », « Rejoindre »", "H .hallActionBtn (+Primary)", "verre ou vert", "pilule 42", "Fredoka 13/700", "!Recopie le Bouton principal à 42 px / 13 px"],
    [7, "Feuille", "Onglets « CINÉ-CLUB / BOX-OFFICE / HALL OF FAME »", "K Segment", "kit", "38", "MAJ", "!« Classement » sur le bouton, « CINÉ-CLUB » sur l'onglet"],
    [8, "Feuille", "Sélecteur de club, puces emoji", "H .filtrePuce", "#fbf6eb / bordure 1 ; actif vert", "pilule 36", "Nunito 12", "!Au lieu du Segment"],
    [9, "Feuille", "Lignes de classement", "H .rangLigne + K Avatar sm", "#fffdf8 ; « moi » bordure 1,5 #3d7a47", "rayon 12", "13", "!La ligne « moi » est plus large de 3 px (bordure ajoutée)"],
    [10, "Feuille", "Champ « Un petit mot… » + envoi", "H .rechercheChamp + K Bouton compact icône", "#efe6d3", "42 / 38", "14", "!Bouton icône seul sans libellé accessible"],
    [11, "Feuilles", "Créer / Rejoindre un Ciné-Club", "K Feuille + Bouton principal", "kit", "46", "—", "!« Créer un club » / « Créer un Ciné-Club » / « Créer » pour la même action"]
  ]},
{ id: "halloffame", tab: "cinema", name: "Hall of Fame (page)", route: "/club/hall-of-fame", files: "ClubHallOfFamePage.tsx · .module.css (kit legacy)", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "HALL OF FAME · ● LIVE"]]],
    ["vhs", 1.8, "center", [[2, "poster", "PULL OF THE WEEK"], [3, "keyw", "SEE @X'S SHELF ›"]]],
    ["cream", 3.4, "stack", [[4, "chip", "ALL · ICONIC · MYTHIC · GOD PACKS"], [5, "card", "@user pulled MYTHIC « Titre »"], [5, "card", "@user pulled GOD PACK"]]]
  ],
  rows: [
    [1, "En-tête", "« HALL OF FAME » + « ● LIVE »", "L ScreenHeader + LIVE", "#faf4e6 ; point #c74b3a", "44", "Fredoka 14 MAJ", ""],
    [2, "Carte", "« PULL OF THE WEEK »", "H .potw", "#2a2440 / #161726 / #111219, anneau #3a3550, texte #c9c2dc", "rayon 12", "Fredoka 9/400 .16em", "!Bloc violet nuit VHS ; titre sans couleur sur fond sombre ; animations sans reduced-motion"],
    [3, "Carte", "« SEE @X'S SHELF › »", "L KeyLink navy", "#4b2d1b / #f9e3a8", "rayon 8, 44", "Fredoka 8,5 MAJ", "!Anglais, 8,5 px"],
    [4, "Filtres", "« ALL / ICONIC / MYTHIC / GOD PACKS / #1 SERIALS »", "H .filter", "inactif texte #c9c6be sur #fbf6eb ; actif texte #f5eee0 sur crème", "face 36, rayon 7", "Fredoka 8,5", "!Contrastes très faibles"],
    [5, "Flux", "Lignes « @user pulled … · 5 MIN »", "H .row", "#fbf6eb ; moi #26231a", "rayon 10, 58", "14 ; puces 8 px", "!Anglais ; dates en-US"],
    [6, "Accès", "Route", "—", "—", "—", "—", "!Aucun lien entrant ; même nom que l'onglet du Hall, autre contenu"]
  ]},

/* ---------------- MOI ---------------- */
{ id: "me", tab: "moi", name: "La Loge", route: "/me", files: "ProfilePage.tsx · DioramaScreens · V0Screens", nav: true,
  zones: [
    ["scene", 0.9, "top", [[1, "glass", "@pseudo"], [2, "honey", "◉ +"], [3, "glass", "⚙"]]],
    ["scene", 3, "center", [[4, "poster", "villageois 3D"]]],
    ["scene", 1.6, "bottom", [[5, "glass", "Couleur"], [5, "honey", "Tenues"], [5, "glass", "Chapeau"], [6, "dark", "chips d'options"], [7, "prim", "Enregistrer"]]]
  ],
  rows: [
    [1, "HUD haut", "« @pseudo » (ouvre le profil)", "H .hudPill", "verre", "pilule 36", "Fredoka 12,5", "!36 px"],
    [3, "HUD haut", "Réglages", "H .hudIconBtn", "verre", "rond 38", "—", "!38 px"],
    [5, "HUD bas", "Onglets « Couleur / Tenues / Chapeau / Accessoire »", "H .hudPill compact (.hudPillGold)", "verre ; actif miel #fdf5de", "pilule 30", "11,5/700", "!4e style d'onglets (ni Segment, ni rôle tab)"],
    [6, "HUD bas", "Puces d'options", "H .logeChip", "#fbf6eb / bordure #d9c7a6 ; actif miel + anneau #e4b65b", "rayon 12, 34", "Fredoka 11", "!Rayon 12 (non pilule) ; 34 px ; ≠ puces du tuto"],
    [7, "HUD bas", "« Enregistrer »", "H .logeSaveBtn", "vert #529459→#387240", "pilule 36", "Fredoka 12,5", "!Recopie le Bouton principal à 36 px"],
    [8, "Feuille", "« MON PROFIL & COMPTE » : avatar, KPI, cartes", "K Feuille + Avatar lg + Carte + H .kpi", "KPI rayon 18 vs Carte 22", "—", "valeur Fredoka 24", "!Carte « RACCOURCIS » : cartes dans une carte"],
    [9, "Feuille", "« Lier mon compte », « Partager mon lien »", "K Bouton principal / secondaire", "kit", "46", "casse normale", "!« Lier mon compte » ici, « LIER MON COMPTE » sur la vitrine, « SAVE MY TAPES » ailleurs"],
    [10, "Feuille", "Code d'invitation", "H .rechercheChamp", "#efe6d3", "rayon 18, 42", "14", "!3 styles pour le même champ code (compte, /me, réglages)"],
    [11, "Accès", "Vitrine", "—", "—", "—", "—", "!Aucun lien de /me vers /me/showcase"]
  ]},
{ id: "showcase", tab: "moi", name: "Ma vitrine", route: "/me/showcase", files: "ShowcaseEditPage.tsx · .module.css", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "MA VITRINE"], [2, "chip", "ENREGISTRÉ"]]],
    ["sky", 0.9, "stack", [[0, "txt", "VITRINE · @pseudo · 4/6"]]],
    ["cream", 4.4, "stack", [[3, "poster", "emplacements 2:3"], [4, "seg", "STORY 9:16 | POST 16:9"], [5, "prim", "PARTAGER / TÉLÉCHARGER"], [6, "sec", "VOIR MA VITRINE PUBLIQUE"], [7, "card", "TES CASSETTES"]]]
  ],
  rows: [
    [1, "En-tête", "« MA VITRINE »", "K LieuScreen", "#faf4e6", "44", "Fredoka 14 MAJ", ""],
    [2, "En-tête", "Statut d'enregistrement / « RÉESSAYER »", "K Etiquette / Bouton danger compact", "or / succès / #c74b3a", "38", "—", ""],
    [3, "Panneau", "Emplacements + « +1 PLACE »", "H .emplacement / .achatTuile", "vide #efe6d3 tirets ; n° #3c2618 sur voile sombre ; prix #e4b65b sur #fffdf8", "rayon 12", "n° Fredoka 13 ; « +1 PLACE » 9", "!Numéro sombre sur sombre ; or sur crème"],
    [5, "Panneau", "« PARTAGER / TÉLÉCHARGER (9:16) »", "K Bouton principal plein", "vert", "46", "MAJ", ""],
    [7, "Panneau", "Tuiles de cassettes", "H .pickerBtn", "#fffdf8 / bordure 1,5 ; barre de rareté 4 px", "rayon 12", "11/700", "!La même tuile sur /@pseudo : rayon 18, barre 5 px, 11,5/800"]
  ]},
{ id: "settings", tab: "moi", name: "Réglages", route: "/settings", files: "SettingsPage.tsx · .module.css (kit legacy)", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "RÉGLAGES"]]],
    ["cream", 5, "stack", [[2, "txt", "SOUND"], [3, "card", "Sound effects ▭  ·  Quick mode ▭"], [2, "txt", "ACCOUNT"], [4, "keyw", "SAUVEGARDER MA VIDÉOTHÈQUE"], [5, "keyd", "SIGN OUT"], [6, "lcd", "FIRMWARE v1.0"], [7, "txt", "Delete my data"]]]
  ],
  rows: [
    [1, "En-tête", "Retour + « RÉGLAGES »", "L ScreenHeader", "#faf4e6 / filet 1,5", "44", "Fredoka 14 MAJ", "!Écran entièrement en kit legacy, rien de src/ui"],
    [2, "Groupes", "« THÈME », « SOUND », « GAMEPLAY », « ACCOUNT »", "L SectionLabel", "#745842", "—", "Fredoka 9/400 .16em", "!Anglais ; 9 px ; graisse 400 non chargée"],
    [3, "Lignes", "Interrupteurs", "L Toggle", "off #efe6d3 ; on #fdf5de + #2f4a2a ; LED #3a3d44", "52×30, rayon 6", "libellé 14,5/500", "!Pas d'interrupteur dans le kit village ; hex en dur"],
    [4, "Compte", "« SAUVEGARDER MA VIDÉOTHÈQUE »", "L KeyLink navy md", "#4b2d1b / #f9e3a8", "rayon 10, 48", "Fredoka 12/400 MAJ", ""],
    [5, "Compte", "« SIGN OUT »", "L Key dark md", "#fffdf8 / contour #d4c1a0", "rayon 10, 48", "Fredoka 12 MAJ", "!Anglais"],
    [6, "Pied", "« FIRMWARE v1.0 »", "H .firmware", "#529459", "44", "Fredoka 17", "Vocabulaire VHS"],
    [7, "Pied", "« Delete my data » + feuille « DELETE MY DATA? »", "H .danger + L Sheet + Key red", "#9f3829 ; feuille voile rgba(8,9,11,.72)", "44 ; clés 56", "14/700", "!Anglais ; feuille legacy sans bouton fermer"],
    [8, "Feuille", "Code de parrainage + erreur", "H .codeInput / .codeError", "#fdf5de / #3d7a47 ; erreur #ff7a70", "rayon 8, 52", "Fredoka 26 MAJ", "!Erreur rose clair sur fond clair"]
  ]},
{ id: "public", tab: "moi", name: "Vitrine publique", route: "/@pseudo", files: "PlayerProfilePage.tsx · .module.css", nav: true,
  zones: [
    ["parch", 0.7, "top", [[1, "back", "‹"], [0, "txt", "@pseudo"], [2, "ghost", "⇪"]]],
    ["sky", 1.3, "stack", [[3, "avatar", ""], [0, "chip", "titre · 48 films"]]],
    ["cream", 4, "stack", [[4, "doors", ""], [5, "card", "MEILLEURS SCORES PUBLIÉS"], [6, "card", "CASSETTES FAVORITES"], [7, "prim", "MODIFIER MA VITRINE"], [7, "sec", "⇪"]]]
  ],
  rows: [
    [1, "En-tête", "Retour + « @pseudo »", "K LieuScreen", "#faf4e6", "44", "Fredoka 14, pas en MAJ", "Seul titre LieuScreen en casse normale"],
    [2, "En-tête", "Partager (icône)", "K Bouton fantôme compact", "#fbf6eb", "38", "—", "!2 boutons partager (en-tête + dock)"],
    [4, "Panneau", "« PROGRAMMATION EN COURS » : 5 portes", "K Carte + PlaceSalle", "porte #f6ead4 / bordure 2,5 #b58152 ; n° #4b2d1b / #f9e3a8", "rayon 18 18 10 10", "Fredoka 11", "Le composant PlaceSalle, bien utilisé"],
    [6, "Panneau", "Tuiles de cassettes favorites", "H .carteVitrine", "barre de rareté 5 px", "rayon 18", "11,5/800", "!Diffère de la même tuile sur /me/showcase"],
    [7, "Dock", "« MODIFIER MA VITRINE » / « PROPOSER UN ÉCHANGE »", "K Bouton principal + secondaire", "kit", "46", "MAJ", ""]
  ]},

/* ---------------- PARTAGÉS ---------------- */
{ id: "shell", tab: "partages", name: "Coque de l'app", route: "toutes les routes", files: "AppShell.tsx · NavLieux.tsx · Toast.tsx · GiftNoticeBanner.tsx · app.css", nav: true,
  zones: [
    ["cream", 1, "top", [[1, "honey", "🎁 Cadeau reçu · OUVRIR ✕"]]],
    ["cream", 3.6, "center", [[2, "txt", "(contenu de l'écran)"], [3, "toast", "● Lien copié"]]]
  ],
  rows: [
    [4, "Bas", "Barre d'onglets « ACCUEIL · PROGRAMME · VIDÉOTHÈQUE · CINÉMA · MOI »", "K NavLieux", "#faf4e6 + liseré #b58152/#e4b65b ; actif #4b2d1b / #fdf5de ; ombre rgba(0,0,0,.12)", "onglet 46, rayon 18", "Fredoka 9/700 MAJ", "!Libellés 9 px"],
    [1, "Haut", "Bandeau cadeau + « OUVRIR » + ✕", "H GiftNoticeBanner", "#fdf5de / bordure #e4b65b ; tuile #74222c ; OUVRIR vert", "OUVRIR 32, ✕ 28", "Fredoka 11 / 12,5", "!Cibles 28–32 px ; recouvre le HUD haut de la Place"],
    [3, "Bas", "Toast", "K Toast", "#3c2618 / bordure #b58152 / point #e4b65b", "pilule", "Fredoka 13,5/600", "!Messages en MAJ anglaises dans Réglages (« LINK COPIED »), casse normale ailleurs"],
    [5, "Haut", "Barre du haut (logo, Bobines, cloche)", "H .mm-topbar", "#faf4e6", "—", "Fredoka 16", "!Jamais affichée (liste TAB_ROOTS vide) : code mort"],
    [6, "Modale", "Feuille", "K Feuille vs L Sheet", "kit : voile rgba(49,28,16,.58) + flou, bouton ✕ ; legacy : voile rgba(8,9,11,.72), poignée seule", "rayon 22 vs 18", "15/700 vs 15–17/400", "!Deux feuilles dans l'app (+ ModalDialog non utilisée)"]
  ]},
{ id: "walkout", tab: "partages", name: "Walkout & mur invité", route: "pendant /open · /swap", files: "WalkoutOverlay.tsx · GuestLockWall.tsx · antigravity.css", nav: false,
  zones: [
    ["vhs", 4, "center", [[1, "chip", "WALKOUT · LEGENDARY"], [2, "ghost", "PASSER"], [3, "poster", "silhouette 3D + indices"], [4, "card", "Titre du film"]]],
    ["navy", 1.6, "stack", [[5, "txt", "LIE TON COMPTE POUR ÉCHANGER"], [6, "key", "SAVE MY TAPES"]]]
  ],
  rows: [
    [1, "Walkout", "Écusson « WALKOUT · LEGENDARY »", "H .walkout-crest", "rgba(14,15,19,.86) / #c8c2b4 ; accent par rareté", "pilule", "Fredoka 9,5 .16em", "Walkout : terme du lexique, OK"],
    [2, "Walkout", "« PASSER »", "H .walkout-skip-btn", "rgba(20,22,28,.88) / #ffffff", "pilule 44", "Fredoka 9,5", "!4e bouton « passer »"],
    [4, "Walkout", "Plaque titre", "H .walkout-paper-strip", "#fffaf0 ; titre #1d3ba8 (bleu stylo VHS)", "rayon 6", "Fredoka 17", "!Overlay entier en hex VHS (≈40 valeurs)"],
    [5, "Mur invité", "Bureau + volet + cadenas", "H GuestLockWall", "#462a18 + bleu #1b2952, cadenas #f0473b→#c92e24", "rayon 10, 218", "Fredoka 15/400", "!Bleu et rouge VHS"],
    [6, "Mur invité", "« SAVE MY TAPES »", "L KeyLink alu lg", "vert", "rayon 10, 56", "Fredoka 13 MAJ", "!Anglais ; même action nommée 4 façons"]
  ]}
];

/* Familles de boutons rendues dans « Le socle ». css = style inline du rendu. */
const BUTTONS = [
  ["K", "Bouton principal", "Créer une offre", "background:linear-gradient(180deg,#529459,#387240);color:#fffdf8;box-shadow:0 3px 0 #264f2c;border-radius:999px;min-height:46px;padding:0 18px;font:700 14px Fredoka", "46 · pilule · 14/700", "≈57 usages"],
  ["K", "Bouton secondaire", "Échange à l'aveugle", "background:#fbf6eb;color:#3c2618;border:2.5px solid #d4c1a0;box-shadow:0 3px 0 #d4c1a0;border-radius:999px;min-height:46px;padding:0 18px;font:700 14px Fredoka", "46 · pilule · 14/700", "≈21 usages"],
  ["K", "Bouton fantôme", "Retour", "background:#fbf6eb;color:#3c2618;border:2px solid #e6dac3;border-radius:999px;min-height:46px;padding:0 18px;font:700 14px Fredoka", "même fond que secondaire", "≈12 usages"],
  ["K", "Bouton danger", "Refuser", "background:#c74b3a;color:#fffdf8;box-shadow:0 4px 0 #6e2318;border-radius:999px;min-height:46px;padding:0 18px;font:700 14px Fredoka", "ombre 4 px (autres : 3)", "3 usages"],
  ["L", "Key alu", "PROGRAMMER", "background:linear-gradient(180deg,#529459,#387240);color:#fffdf8;box-shadow:0 3px 0 #264f2c;border-radius:10px;min-height:56px;padding:0 16px;font:400 13px Fredoka;letter-spacing:.14em", "56 · rayon 10 · 13/400 MAJ", "Fiche cassette, Library, Réglages"],
  ["L", "Key navy", "LECTURE", "background:#4b2d1b;color:#f9e3a8;box-shadow:inset 0 0 0 1px #b58152,0 4px 0 #311c10;border-radius:10px;min-height:56px;padding:0 16px;font:400 13px Fredoka;letter-spacing:.14em", "style bois absent du kit", "Fiche cassette, Réglages"],
  ["L", "Key dark", "RECYCLER", "background:#fffdf8;color:#3c2618;box-shadow:inset 0 0 0 1.5px #d4c1a0,0 3px 0 #d4c1a0;border-radius:9px;min-height:46px;padding:0 16px;font:400 11px Fredoka;letter-spacing:.12em", "« dark » mais clair", "Fiche cassette, Réglages"],
  ["H", "CTA or boutique", "Acheter · 250 Bobines", "background:linear-gradient(180deg,#f3cd74,#d89b37);color:#3c2618;border:2px solid #4b2d1b;box-shadow:0 4px 0 #8d5c16;border-radius:999px;min-height:48px;padding:0 18px;font:800 16px Fredoka", "48 · 16/800", ".goldBuyBtn"],
  ["H", "CTA or OPEN", "OPEN · 2", "background:linear-gradient(180deg,#f3cd74,#d89b37);color:#3c2618;border:2px solid #f9e3a8;box-shadow:0 4px 0 #8d5c16;border-radius:999px;min-height:52px;padding:0 22px;font:700 16px Fredoka;letter-spacing:.1em", "52 · 16/700 · .1em", ".openGoldBtn"],
  ["H", "hw-btn", "PACK SUIVANT · 2", "background:linear-gradient(180deg,#529459,#387240);color:#fffdf8;box-shadow:0 3px 0 #264f2c;border-radius:18px;min-height:48px;padding:0 16px;font:400 11px Fredoka;letter-spacing:.1em", "48 · rayon 18 · 11/400", "récap /open"],
  ["H", "hallActionBtn", "Créer un club", "background:linear-gradient(180deg,#529459,#387240);color:#fffdf8;box-shadow:0 3px 0 #264f2c;border-radius:999px;min-height:42px;padding:0 16px;font:700 13px Fredoka", "42 · 13/700", "Hall"],
  ["H", "logeSaveBtn", "Enregistrer", "background:linear-gradient(180deg,#529459,#387240);color:#fffdf8;box-shadow:0 3px 0 #264f2c;border-radius:999px;min-height:36px;padding:0 14px;font:700 12.5px Fredoka", "36 · 12,5/700", "La Loge"],
  ["H", "programmeCta", "Programmer un film", "background:rgba(251,246,235,.95);color:#3c2618;border:2px solid #d9c7a6;box-shadow:0 3px 0 rgba(75,45,27,.22);border-radius:999px;min-height:44px;padding:0 22px;font:700 14px Fredoka", "CTA principal en parchemin", "Programme"],
  ["H", "hudPill", "Dim. 20h · 3/5", "background:rgba(251,246,235,.92);color:#3c2618;border:2px solid #d9c7a6;box-shadow:0 3px 0 rgba(75,45,27,.22);border-radius:999px;min-height:36px;padding:0 12px;font:700 12.5px Fredoka", "36 (compact 30)", "Place, Hall, Loge"],
  ["H", "guichetBackBtn", "QUITTER", "background:rgba(251,246,235,.92);color:#3c2618;border:1.5px solid #d9c7a6;border-radius:999px;min-height:36px;padding:0 12px;font:700 11px Fredoka;letter-spacing:.04em", "36 (32 en inline)", "/open"],
  ["H", "woodPill", "Doublons", "background:#fbf6eb;color:#3c2618;border:1.5px solid #d9c7a6;box-shadow:0 2px 0 #311c10;border-radius:999px;min-height:34px;padding:0 12px;font:700 12px Fredoka", "34", "Vidéothèque, Choisir"],
  ["H", "filtrePuce", "Rare", "background:#fbf6eb;color:#745842;border:1px solid #d4c1a0;border-radius:999px;min-height:36px;padding:0 12px;font:700 12px Nunito", "36 · Nunito", "Craft, Hall"],
  ["H", "tabBtn (onglet)", "Packs", "background:linear-gradient(180deg,#529459,#387240);color:#fffdf8;box-shadow:0 3px 0 #264f2c;border-radius:999px;min-height:40px;padding:0 16px;font:700 14px Fredoka", "40 · 14 (Segment : 38 · 12)", "Boutique"],
  ["H", "wipSignBtn", "WORK IN PROGRESS", "background:#fdf5de;color:#4b2d1b;border:2px dashed #b8852b;border-radius:12px;min-height:25px;padding:0 12px;font:700 11px Fredoka;letter-spacing:.06em", "≈25", "Hall"],
  ["H", "openBtn (cadeau)", "OUVRIR", "background:linear-gradient(180deg,#529459,#387240);color:#fffdf8;box-shadow:0 3px 0 #264f2c;border-radius:999px;min-height:32px;padding:0 12px;font:700 11px Fredoka;letter-spacing:.05em", "32", "Bandeau cadeau"]
];

/* Écarts transverses : [titre, gravité 1-3, ce qu'on voit, où] */
const ISSUES = [
  ["Deux kits de boutons coexistent, plus une vingtaine de boutons recodés", 3,
   "Le kit village (Bouton) et le kit VHS (Key) font les mêmes actions avec des formes, hauteurs, casses et graisses différentes. Autour, environ 150 classes de boutons, pilules et puces sont définies localement. Le vert principal existe en 7 hauteurs : 32, 36, 38, 42, 46, 48, 56 px.",
   "Key : Fiche cassette, Library, Réglages, Hall of Fame, mur invité. Recodages : hudPill, woodPill, hallActionBtn, logeSaveBtn, programmeCta, hw-btn, tabBtn, filtrePuce…"],
  ["Le CTA or n'a pas de composant", 2,
   "Trois boutons or différents : boutique (bordure bois, 16/800, casse normale), OPEN (bordure laiton, 16/700, MAJ espacées), God Pack (dégradé en dur).",
   ".goldBuyBtn, .openGoldBtn, .hw-btn.god"],
  ["Même rôle, plusieurs composants", 3,
   "Onglets : 6 versions (Segment, .tabBtn, Boutons, SegTabs, pilules de la Loge, filtrePuce). Bulle de Boby : 6 versions (Replique + 5 recodages). Bouton retour : 5 formes. Recherche : 2. Feuille : 2 (+ une modale non utilisée). États vides : 5. Barres de progression : 6. Champ code : 3.",
   "Voir les écrans : Boutique, Événements, Hall, Loge, Compte, Tuto, Place…"],
  ["Jetons cassés et polices manquantes", 3,
   "--shadow-soft et --shadow-card ne sont définis nulle part : les cartes de Welcome, du compte et du tuto n'ont pas d'ombre. Les graisses Fredoka 400, 800 et 900 et Nunito 600 sont utilisées mais pas chargées : le navigateur les simule. À l'inverse, 7 polices du thème VHS (Michroma, VT323, DM Sans…) sont chargées pour rien en village.",
   "WelcomePage, AccountFlow, BobyStoryOnboarding, TutorialSteps ; main.tsx"],
  ["Couleurs écrites en dur", 2,
   "330 codes hex hors tokens.css dans le CSS joueur, dont 222 dans antigravity.css, plus des hex dans le TypeScript (cardMapper.ts, OpenBoosterPage.tsx). Le dégradé Mythic de cardMapper diffère du jeton --rarity-mythic-bg.",
   "antigravity.css, CompartmentPage, LibraryTapePage, ClubHallOfFame, EventPage, GuestLockWall, Settings, cardMapper.ts"],
  ["Six écrans encore en look VHS", 2,
   "Réglages, Hall of Fame (page), Rayon par archétype, Fiche archive, mur invité et Walkout utilisent le kit legacy et des fonds bleu nuit, violet, LCD noir, au milieu d'écrans parchemin.",
   "/settings, /club/hall-of-fame, /tapes/:archetype, /library/:id, GuestLockWall, WalkoutOverlay"],
  ["La rareté s'affiche de 7 façons", 2,
   "Code lettre sur tranche, point coloré, tuile, coque entière, Etiquette unie (texte blanc sur vert ≈2,6:1), puce dégradée 8 px, texte vert LCD. Deux écrans montrent la clé brute (« epic »).",
   "Vidéothèque, Fiche cassette, Craft, Choisir un film, ProgrammerSalleSheet"],
  ["Échelle typographique éclatée", 2,
   "39 tailles de police différentes de 6,5 à 56 px, sans jeton de taille. Beaucoup de libellés sous 10 px : barre d'onglets 9, rubans 7,5, tranches 6,5, contrôles de /open 8,5.",
   "NavLieux, ProgrammeWallStage, antigravity.css, kit legacy"],
  ["Rayons hors échelle", 1,
   "L'échelle prévoit 12 / 18 / 22 / pilule. On trouve aussi 2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 16 px (environ 200 occurrences).",
   "Key (10), Réglages, tranches, rubans, Hall of Fame"],
  ["Cibles tactiles sous 44 px", 3,
   "Une quarantaine de contrôles : Bouton compact et Segment 38, CompteurBobines 36, hudPill 36/30, woodPill 34, filtrePuce 36, boutons de /open 32–36, bandeau cadeau 28–32, étiquettes de pseudo du Hall ≈19, fermer la feuille 40.",
   "Kit + tous les HUD"],
  ["Contrastes insuffisants", 3,
   "Aide de la Vidéothèque (brun sur bois ≈1,3:1), grand chiffre or sur crème du Tape Report (≈1,4:1), onglet actif SegTabs et filtres du Hall of Fame (texte crème sur crème), erreur #ff7a70 sur fond clair, numéro d'emplacement sombre sur voile sombre.",
   "/tapes, /tape-report, /tapes/:archetype, /club/hall-of-fame, /settings, /me/showcase"],
  ["Casse et langue sans règle", 2,
   "Les CTA sont tantôt en MAJ (« RÉCLAMER », « VOIR LE CLASSEMENT › »), tantôt en casse normale (« Rejoindre l'événement »). Anglais hors lexique : SKIP ALL, WORK IN PROGRESS, SAVE MY TAPES, SIGN OUT, SOUND, CLOSE-UP, FLIP, RE-RECORD, tout Réglages, Library et Hall of Fame. (OPEN, EJECT, Tape Report, Reveal, Walkout, God Pack, ARCHIVED et les raretés restent en anglais par décision.)",
   "fr.ts, SettingsPage, LibraryTapePage, ClubHallOfFamePage, CompartmentPage"],
  ["Couleurs utilisées à contre-sens", 1,
   "Le rouge d'erreur sert aussi aux notifications Événement / Coffret / Cadeau. L'ambre d'avertissement sert aux erreurs (alerteCarte). Les packs gratuits sont verts à un endroit, or à un autre. Trois familles de combos sur quatre sont jaunes.",
   "NotificationsPage, V0Screens, HomePage, ShopPage, ProgrammeWallStage"],
  ["Navigation trouée", 2,
   "Pas de retour sur /craft et /swap. Pas de lien de /me vers la vitrine. /tapes/:archetype et /club/hall-of-fame n'ont aucun lien entrant. L'en-tête de Programme (parchemin plein) et celui de Cinéma (pilules flottantes) ne se ressemblent pas.",
   "CraftPage, SwapPage, ProfilePage, App.tsx"],
  ["Code mort", 1,
   "4 feuilles Swap*.module.css jamais importées, CassetteThumb, ModalDialog, LogeVillageois3D, 4 étapes d'onboarding VHS, AccountPage.module.css, la barre du haut d'AppShell (jamais affichée), classes orphelines.",
   "pages/Swap*.module.css, components/, onboarding/"]
];

/* Propositions, par ordre de priorité : [titre, ce qu'on fait, ce que ça règle, effort] */
const FIXES = [
  ["Réparer ce qui est cassé", "Définir --shadow-soft et --shadow-card (ou les remplacer par --parchment-shadow et --card-shadow). Charger Fredoka 800 ou ramener tous les 800/900 à 700. Corriger les 5 contrastes listés. Afficher la rareté traduite partout.", "Ombres manquantes, faux gras, textes illisibles.", "S"],
  ["Une seule famille de boutons", "Étendre le kit Bouton : principal (vert), or (achat et OPEN), secondaire (parchemin), bois (sur fond sombre, ex-Key navy), danger, et un vrai fantôme transparent. Deux tailles seulement : 46 et compact 38 avec zone tactile portée à 44. Puis migrer Key, hw-btn, hallActionBtn, logeSaveBtn, programmeCta, goldBuyBtn, openGoldBtn.", "Le CTA d'un écran a toujours la même tête ; 7 hauteurs de vert → 2.", "M"],
  ["Compléter le kit avec ce qui manque", "Ajouter au kit : Onglets (Segment partout), Champ (texte, recherche, code, select — modèle : le champ du compte), Interrupteur village, Puce de filtre, Pilule HUD (36 visuel / 44 tactile), Jauge et barre de progression, État vide, Alerte en 3 tons (info, attention, erreur), Rareté (un seul composant, texte foncé quand il faut), Badge ×N.", "Les 6 onglets, 2 recherches, 3 champs code, 5 états vides, 6 barres de progression deviennent un composant chacun.", "M"],
  ["Une échelle de texte et de rayons", "Jetons de taille : 11 · 12 · 14 · 16 · 20 · 28 · 46, minimum 11 px (barre d'onglets incluse). Graisses : 600 et 700 seulement. Rayons : ajouter --radius-xs 6 pour les petites puces et interdire le reste.", "39 tailles → 7 ; 15 rayons → 5.", "S"],
  ["Une seule bulle de Boby", "Replique devient la seule bulle, avec 2 tailles (pleine, chuchotée pour les HUD) et un tag toujours velours. Les 5 recodages (Place, compte, tuto, histoire, Welcome) la remplacent.", "Boby a la même voix visuelle partout.", "S"],
  ["Migrer les 6 écrans VHS", "Réglages, Fiche archive, Rayon par archétype, Hall of Fame, mur invité et HUD du Walkout passent au kit village et en français (hors termes du lexique). Décider d'abord si Library, Rayon et la page Hall of Fame restent : ils n'ont aucun lien entrant.", "Plus aucun écran bleu nuit ou LCD dans le village.", "M"],
  ["Fixer une règle de casse", "Proposition : MAJ pour les titres d'écran, catégories de carte et petites étiquettes ; casse normale pour tous les CTA, liens et textes. Appliquer aussi aux toasts.", "Fin du mélange « RÉCLAMER » / « Rejoindre l'événement ».", "S"],
  ["Recoudre la navigation", "Bouton retour sur /craft et /swap, entrée Vitrine depuis /me, un seul gabarit d'en-tête pour les écrans diorama (Programme, Cinéma, Moi), un seul bouton retour (chevron à gauche, 44 px).", "Plus d'impasse ni d'écran caché.", "S"],
  ["Nettoyer", "Supprimer les fichiers jamais importés, la barre du haut morte, les polices VHS si le thème VHS n'est plus proposé aux joueurs, et sortir les hex du TypeScript vers les jetons.", "Moins de pièges pour les prochaines retouches.", "S"]
];
