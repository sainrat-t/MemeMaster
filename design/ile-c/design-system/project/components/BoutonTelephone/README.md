# BoutonTelephone

Rond lagon de 60 px avec un téléphone, flottant en bas à droite de chaque appli : il rouvre la grille des applis.

**Dans l'app :** remplace la barre de navigation du bas (`NavBar`, onglets) dans les applis.

- Position fixe : 16 px du bord droit, 20 px du bas, au-dessus du contenu (`z-index` 5), liseré `page` de 3 px et `shadow-float-lagoon`.
- Laisse 80 px libres en bas du contenu qui défile pour qu'il ne cache rien.
- Un bouton d'action en bas d'écran se met à sa gauche, sur la même ligne (`ilec-btn--beside-phone`).
- Pas de point de notification dessus : les points sont sur les icônes de la grille.

**Le consommateur fournit :** le lien vers la grille, `aria-label="Ouvrir le téléphone"`.

**À éviter :** le cacher au défilement ; le dupliquer par un onglet en bas.
