# EnTeteAppli

Une ligne en haut de l'appli, sans bandeau : la croix, l'icône de l'appli, son nom et une information utile.

**Dans l'app :** remplace les bandeaux colorés (`Bandeau`, `.header` des pages) de Programme, Vidéothèque, Ciné-Club, Boutique, Box Office, Ma loge, Paramètres, Courrier, Tape Report.

- `ilec-apphead` : `ilec-apphead__nav` (croix, et retour s'il y a un niveau au-dessus), `ilec-apphead__icon` (icône d'appli à 44 px), `ilec-apphead__title` (`titre-appli`, 26 px) et `ilec-apphead__sub` (`texte-s` en `ink-muted`).
- Le sous-titre est une donnée : « Verrouillage dim. 20h00 », « 5 cassettes », « 3 non lus ». Une ligne, coupée par des points de suspension.
- Une valeur à droite si l'écran en a une (le multiplicateur `ilec-pill--multi` de Programme).
- `ilec-apphead--conversation` : titre en 22 px pour un nom d'expéditeur, avatar à la place de l'icône.
- La couleur de l'appli n'apparaît que dans son icône (et l'écran de lancement) : pas de fond coloré en haut.

**Le consommateur fournit :** l'icône, le nom, le sous-titre, l'éventuelle valeur à droite.

**À éviter :** remettre un bandeau ; deux lignes de sous-titre ; un titre qui répète le sous-titre.
