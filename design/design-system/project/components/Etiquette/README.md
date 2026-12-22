# Etiquette

Pastille de 30 px qui informe sans se toucher : rareté, statut, genre, trait de combo.

**Dans l'app :** `src/ui/Etiquette.tsx` (tons `neutre`, `accent`, `or`, `danger`, `succes`, props `rarete` et `genreCode`).

- **Rareté** : `ile-pill ile-pill--dot` + `<span class="ile-pill__dot ile-dot--rare">`, puis le nom en anglais avec une majuscule (Common, Uncommon, Rare, Epic, Legendary, Mythic, Iconic). La couleur est dans la pastille carrée, le texte reste `ink` : ne mets jamais de texte sur `rarity-*`. Écris toujours le nom entier, jamais « R » ou « rare ».
- **Statut** : `ile-pill--mint` « En salle », `ile-pill--highlight` « Mer. prochain », `ile-pill--night` « ARCHIVED » (mot du lexique, en majuscules).
- **Genre** : `ile-pill ile-genre--dra` « Drame » (couleur du rayon). Code de 3 lettres seulement sur les tranches.
- **Trait ou bonus** : `ile-pill` sur `surface`, `ile-pill--raised` sur `page` (FR, S4, 1 h 42, Indé <300, Boîtier Foil · +0,1 multi).
- **Combo sur le mur** : `ile-pill--combo` avec le nom en `<b>` puis la progression (Cycle Acteur (×2) · 1/2 · Rohrwacher).

**Le consommateur fournit :** le texte, la classe de rareté ou de genre. Durées en « 1 h 42 », pas « 102 min ».

**À éviter :** une étiquette cliquable (c'est un `ile-chip`) ; des majuscules hors lexique.
