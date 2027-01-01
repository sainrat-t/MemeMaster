# Etagere

Étagère en bois où se rangent les tranches de cassettes, nommée par une étiquette penchée et un compteur.

**Dans l'app :** `shelfCabinet`, `shelfPlaque`, `shelfCount` de `pages/TapesCaddyPage.module.css` (Vidéothèque) et Choisir un film. Les tranches elles-mêmes (`CaddySpineRow`, `components/CaddyShelf3D.tsx`) sont des objets du jeu : ce système ne les redessine pas.

- `ile-shelf` + `ile-tag` (nom du rayon en casse normale : « Mercredi prochain », « En salle », « ARCHIVED » reste en majuscules) + `ile-shelf__count`.
- `ile-shelf__bay` reçoit la rangée de tranches et défile horizontalement ; `ile-shelf__lip` ferme le bas.
- Rayon vide : `ile-shelf__empty` « Rayon vide ».
- 26 px entre deux étagères (`space-9`) pour laisser respirer l'étiquette.

**Le consommateur fournit :** le nom du rayon, le nombre, les tranches.
