# Telephone

Le téléphone sort du bas de l'écran, par-dessus La Place qui reste visible : un vrai téléphone (châssis lagon, dalle, îlot, fond d'écran du village) avec deux widgets et les 10 applis.

**Dans l'app :** nouveau composant ; il remplace la barre d'onglets comme point d'entrée vers les lieux.

- Châssis `ilec-phone` : 590 px de haut, à 16 px des bords, 372 px de large au plus, `radius-phone`, métal `lagoon`, touches de volume et de verrouillage, tranche `lagoon-deep` (`shadow-phone`). Dalle `ilec-phone__screen` bordée d'`ink`.
- Fond d'écran `ilec-phone__fond` : le village en silhouette, ton sur ton `lagoon`. Aucune teinte d'icône d'appli dans le fond, pour que les 10 icônes se détachent toutes.
- Derrière : la scène avec `ilec-scrim` (30 %), pour qu'on voie qu'on est toujours sur La Place.
- Barre `ilec-phone__statut` : l'îlot de la caméra et les signaux, décoratifs. L'heure n'y est pas répétée.
- Widgets `ilec-phone__widgets` : heure et date du jeu à gauche, Bobines à droite (lien vers la Boutique).
- Grille `ilec-phone__grid` : 3 colonnes d'icônes de 84 px. Ordre : Programme, Vidéothèque, Ciné-Club, Tape Report, Boutique, Box Office ; puis dans le dock `ilec-phone__dock`, 4 colonnes d'icônes de 66 px : Ma loge, FloydBook, Courrier, Paramètres.
- Fermer : la croix flottante au-dessus du téléphone (`ilec-phone__fermer`), glisser vers le bas, ou toucher la scène.
- Ouvrir : la tuile Téléphone de La Place, ou le bouton téléphone flottant d'une appli.

**Le consommateur fournit :** l'heure du jeu, le solde, l'état de chaque point de notification.

**À éviter :** des noms sous les icônes ; des pastilles d'info sous les icônes (refusé le 21/12 : le point suffit) ; un fond plein qui cache la scène.
