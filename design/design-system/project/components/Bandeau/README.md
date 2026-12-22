# Bandeau

Bandeau du haut d'écran, à la couleur de l'appli, avec un bord festonné : retour, titre, compteurs.

**Dans l'app :** `src/ui/LieuScreen.tsx` (`lieuEntete`, `lieuRetour`, `lieuTitre`) et les en-têtes recodés des pages (Boutique, Vidéothèque, Fiche, Choisir).

Ajoute la classe d'appli au conteneur de l'écran : `ile-app--accueil` (Accueil, Boutique), `ile-app--programme` (Ma programmation, Cadre), `ile-app--videotheque` (Vidéothèque, fiche cassette), `ile-app--cinema`, `ile-app--moi`. Le bandeau prend `--band` et `--on-band`.

- Gauche : `ile-btn ile-btn--round ile-btn--raised` retour (absent sur un écran racine).
- Titre : `ile-band__title`, une ligne, coupé par « … ». Casse normale (« Ma programmation »).
- Droite : `ile-counter` (Bobines) puis `ile-counter--multi` si l'écran parle de programmation, ou des boutons ronds (Partager, Flip).
- Une ligne d'info sous le titre : `ile-band--wrap` + `ile-band__meta` (« 2026-W51 · 1/5 salles · 1 h 12 min »).

Le bandeau se pose au-dessus d'une scène sans la cacher : la scène commence sous lui, au même endroit que dans l'app.

**Le consommateur fournit :** le titre, la classe d'appli, les éléments de droite.
