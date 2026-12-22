# LancementAppli

Écran plein de la couleur de l'appli, avec son icône en grand et son nom, le temps qu'elle charge.

**Dans l'app :** nouveau ; s'affiche entre l'appui sur une icône et l'appli.

- `ilec-launch` + `ilec-app--<appli>` : fond `app-*`, deux disques blancs translucides derrière, icône 150 px cerclée de `icon-cream`, nom en `titre-lancement`, texte `ink`.
- L'icône entre avec un petit rebond (`ilec-pop`, 0,35 s), coupé par `prefers-reduced-motion`.
- Durée : le temps du chargement, 600 ms au plus si l'appli est prête. Un appui le passe.

**Le consommateur fournit :** l'appli (classe et icône).

**À éviter :** un texte d'ambiance ; un logo filmarena à la place de l'icône.
