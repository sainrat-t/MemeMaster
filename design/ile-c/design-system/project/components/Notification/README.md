# Notification

Deux signaux, et pas plus : un point rouge pour « du nouveau à voir ou à faire », une pastille chiffrée quand le nombre compte.

**Dans l'app :** remplace `.ile-nav__dot` et les compteurs posés sur les onglets.

- `ilec-dot` : 24 px, `notif`, cerclé de 4 px `page`, en haut à gauche de l'icône d'appli (`--right` en haut à droite d'une tuile de La Place). Pas de chiffre.
- `ilec-dot--s` : 12 px, sans cercle, à droite d'un message non lu.
- `ilec-badge` : pastille `notif-badge` avec un nombre blanc (non-lus du Courrier). `ilec-badge--count` en lagon pour un stock qui n'est pas une alerte (packs prêts sur OPEN).
- Ce qui allume un point est défini par appli (À trancher : liste dans le canevas Île C).

**Le consommateur fournit :** l'état, et la phrase correspondante dans l'`aria-label` de l'icône.

**À éviter :** un point qui ne s'éteint jamais ; un point sur le bouton téléphone flottant ; un texte d'info sous l'icône.
