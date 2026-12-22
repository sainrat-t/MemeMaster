# BoutonFermer

Rond cacao de 44 px avec une croix : il range le téléphone et ramène sur La Place, depuis la grille comme depuis n'importe quelle appli.

**Dans l'app :** remplace le bouton retour des bandeaux actuels (`AppShell.tsx`, `lieuRetour`) sur tous les écrans d'appli.

- Toujours en haut à gauche, à 14 px du haut et 16 px du bord (`space-5`).
- Dans une appli, ajoute `ilec-close--float` : il flotte au-dessus du contenu qui défile, avec `shadow-float`.
- Un seul sens partout : « je range le téléphone ». Il ne sert jamais à remonter d'un niveau (c'est `BoutonRetour`).
- Raccourci : glisser vers le bas depuis le haut de l'écran fait la même chose.

**Le consommateur fournit :** le lien vers La Place, `aria-label="Ranger le téléphone"`.

**À éviter :** une croix qui ferme seulement une feuille ou un menu (utilise un autre libellé) ; un texte à côté.
