# Icône Bobine — pièce frappée (mise à jour du 23/12)

`bobine.svg` : l'icône de la monnaie du jeu, en **pièce frappée** : face dorée avec rebord et reflet, tranche épaisse ambre cannelée, contour cacao (jamais noir), quatre ajours en croix diagonale et moyeu central à cœur crème. Choisie le 23/12 (proposition 2) pour affirmer immédiatement son rôle de monnaie et rester contrastée même sur fond or.

Elle est entièrement redessinée : aucun élément n'est repris d'un jeu ou d'un kit.

Elle fait partie du design system **Île C** (`design/ile-c/design-system/project/assets/Bobine/bobine.svg`, copiée dans `app/public/ile-c/bobine.svg`, voir `AGENTS.md`).

## Utilisation
- Taille : viewBox 64. Lisible dès 16 px (16 à 32 px dans un compteur, un prix ou un bouton, plus grand en illustration).
- Couleurs en dur : la Bobine est un dessin en couleurs fixes, elle ne suit pas `currentColor`.
- Accessibilité :
  - à côté d'un nombre, la passer en `aria-hidden="true"` (ou `alt=""`) et mettre le libellé (« 250 Bobines ») sur le compteur ou le bouton ;
  - seule, garder `role="img"` et `aria-label="Bobine"`.

## Intégration dans l'app
Tous les composants de l'app qui affichent la monnaie (`CompteurBobines`, `HomePage`, `Telephone`, `TapesCaddyPage`, `ShopPage`, `OpenBoosterPage`, `TapeDetailPage`, `Recto`, `SwapPage`, `Comptoir`, `QuestsPage`, `CraftPage`, `CompartmentPage`, `Key.tsx` / `SpoolIcon`) pointent vers `/ile-c/bobine.svg`.

## Couleurs
| Rôle | Hex |
|---|---|
| Face | `#f9c846` (`--reel-gold`) |
| Rebord intérieur | `#e09a1d` |
| Reflet haut | `#fff6cc` |
| Tranche | `#c77e14` (`--reel-edge`) |
| Cannelures tranche | `#7a4a08` |
| Contour, ajours, moyeu | `#4c3c33` (`--reel-line` / `--cocoa`) |
| Cœur du moyeu | `#f7f3e1` (`--icon-cream`) |
