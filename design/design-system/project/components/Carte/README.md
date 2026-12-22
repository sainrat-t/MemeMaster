# Carte

Galet crème d'information, nommé par une étiquette penchée, avec des lignes libellé / valeur.

**Dans l'app :** sections de `pages/TapeDetailPage.tsx` (Impact, Film, Résultats, Stickers) et cartes de packs de `pages/ShopPage.tsx`.

- `ile-galet ile-card` + `ile-tag ile-tag--s` pour le nom de la section (casse normale : « Impact »).
- `ile-card__row` : libellé à gauche (une ligne), valeur à droite en gras `ink-deep`. Une ligne sans valeur est une ligne de texte.
- `ile-card__note` : précision de 13 px sous une ligne (règle d'un sticker).
- `ile-card--feature` dans un `ile-galet--menthe` : une cassette mise en avant (affiche + titre + genre).

**Le consommateur fournit :** le nom de la section et les lignes, avec les vraies données (« Combinaison S1 · 238 salles »).
