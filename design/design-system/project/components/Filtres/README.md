# Filtres

Rangée de filtres et champ de recherche au-dessus des étagères de cassettes.

**Dans l'app :** `woodPill` de `pages/TapesCaddyPage.module.css`, utilisé par la Vidéothèque et Choisir un film (Statut, Rareté, Chercher, Genre, Pays).

- `ile-chip` : 44 px de haut (les filtres actuels font 34 px, sous la cible tactile). `aria-pressed="true"` = filtre actif, en `action`.
- Un filtre qui ouvre une liste (Genre) porte un chevron.
- La rangée défile horizontalement et déborde de l'écran à droite : c'est le signe qu'il y a d'autres filtres.
- `ile-search` : champ de recherche plein, fond `page` (`surface` dans un panneau).

**Le consommateur fournit :** les filtres, l'état actif, le texte d'invite du champ (« Chercher un film »).
