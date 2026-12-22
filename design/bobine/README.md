# Icône Bobine — proposition du 20/12

`bobine.svg` : l'icône de la monnaie, en pictogramme plat : disque jaune, contour brun (jamais noir), cinq trous et le moyeu. Choisie le 20/12 parmi quatre dessins (l'ancienne bobine avec épaisseur et pellicule, un jeton, une bobine de profil) parce qu'elle reste lisible en petit.

Elle est entièrement redessinée : aucun élément n'est repris d'un jeu ou d'un kit.

Elle fait partie du design system « Île » (`design/design-system/`, voir `AGENTS.md`).

## Utilisation
- Taille : viewBox 48. Lisible dès 16 px.
- Couleurs en dur : l'icône est en couleurs, elle ne suit pas `currentColor`.
- Accessibilité :
  - à côté d'un nombre, la passer en `aria-hidden="true"` et mettre le libellé sur le compteur ;
  - seule, garder `role="img"` et `aria-label="Bobine"`.

## À remplacer dans l'app
Le code a aujourd'hui deux icônes différentes pour la Bobine :
- `app/src/ui/CompteurBobines.tsx` → `IconeBobine` (disque plein, `currentColor`) ;
- `app/src/pages/ShopPage.tsx` → `BobineIconSmall` (anneau, 3 trous).

Les deux deviennent un seul composant qui affiche `bobine.svg`.

## Couleurs
| Rôle | Hex |
|---|---|
| Face | #F9C846 |
| Contour | #6E4A0E |
| Trous, moyeu | #6E4A0E |
