# Galet

Fond irrégulier sans contour ni ombre, la forme de base de tout ce qui contient : cartes, bulles, menus, messages.

**Dans l'app :** remplace `Carte` (`src/ui/Carte.tsx`, bordure 2 px + ombre dure) et les `.card` recodées des pages.

- `ile-galet` : crème `surface` sur `page`.
- `ile-galet--jaune` : `highlight`, pour ce que le joueur choisit (menu, panneau de bonus).
- `ile-galet--nuit` : `night`, pour un message du jeu sans personnage.
- `ile-galet--menthe` : `mint`, cadre d'une cassette mise en avant.
- `ile-tag` : étiquette orange penchée posée sur le bord haut qui nomme le contenu (Boby, Impact, En salle). `ile-tag--s` dans une carte d'information.

La forme est un masque : la couleur vient des jetons. Les fichiers `assets/Formes/` donnent les mêmes formes en SVG pour un outil de dessin.

**Le consommateur fournit :** le contenu et ses marges intérieures (22 px en haut quand il y a une étiquette).
