# Ligne

Ligne de liste de 72 px sur fond crème : un film programmé, une cassette, un emplacement vide.

**Dans l'app :** lignes de Ma programmation, de la Vidéothèque, du choix d'un film.

- `ilec-row` : `surface`, bordure 2 px `line`, `radius-row`, 10 px entre deux lignes.
- À gauche : `ilec-row__num` (numéro de salle sur `num`) ou `ilec-row__spine` (bande de 12 px à la couleur du genre).
- Au centre : `ilec-row__title` (`nom`) et `ilec-row__meta` (`texte-s`, « Drame · FR · S4 · en Salle 1 »).
- À droite : la rareté en `ilec-pill`.
- `ilec-row--empty` : pointillés, numéro grisé, « Choisir un film » et un + : c'est un bouton.
- `ilec-section` : titre de groupe (« En salle ») et son compte.

**Le consommateur fournit :** titre, métadonnées, rareté, couleur de genre ou numéro.

**À éviter :** plus de deux lignes de texte ; une rareté écrite en abrégé.
