# Cadre

Emplacement d'une salle sur le mur de Ma programmation : vide avec un +, ou l'affiche du film programmé, avec son numéro.

**Dans l'app :** `components/ProgrammeWallStage.tsx`. Les cadres sont peints dans la scène `/scenes/le-mur-prochaine.jpg` ; le composant se pose dessus aux coordonnées de `PROCHAINE_SLOTS` (en % de l'image 756 × 1344). Ne déplace pas ces coordonnées.

- `ile-frame` (un lien vers `/programme/choisir/<salle>`), dimensionné et placé par le consommateur.
- Vide : `ile-frame__empty` avec un + `wood-lip` sur `surface` en pointillés `wood-lip-light`. `aria-label` « Salle 2 : vide, programmer un film ».
- Rempli : `ile-frame__poster` (l'affiche) et l'étiquette du boîtier `ile-pill ile-pill--night ile-frame__case` (FOIL, PRISME…) quand le boîtier donne un bonus.
- `ile-frame__num` : numéro de salle en rond `action`.

**Le consommateur fournit :** la position, l'affiche, le nom du boîtier.

Dans l'app, le mur affiche « PRISME » pour une cassette dont la fiche dit « Boîtier Foil » : le nom affiché ici doit être celui de la fiche.
