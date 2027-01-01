# NavLieux

Barre de navigation flottante en bas d'écran : cinq lieux, la tuile active prend la couleur de son appli.

**Dans l'app :** `src/ui/NavLieux.tsx` (`navLieux`, `navLieuActif`). Les cinq lieux et leur ordre ne changent pas : Accueil, Programme, Vidéothèque, Cinéma, Moi.

- Chaque `ile-nav__item` porte sa classe d'appli (`ile-app--programme`…) et `aria-current="page"` quand il est actif.
- Libellés en casse normale, 12 px.
- `ile-nav__dot` (rouge `notif`) quand quelque chose attend le joueur dans ce lieu : pack gratuit prêt, Tape Report publié.
- La barre flotte à 10 px des bords et 12 px du bas, avec `shadow-float`, au-dessus des scènes. Le contenu défilant garde 100 px de marge basse pour ne pas passer dessous.

**Le consommateur fournit :** l'onglet actif, les points de notification.
