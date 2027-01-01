# Feuille

Panneau qui monte du bas sur un voile bleu nuit pour confirmer une action avec ses conséquences.

**Dans l'app :** `src/ui/Feuille.tsx`, utilisé par Choisir un film (« Programmer en Salle 1 »).

- `ile-scrim` couvre l'écran ; `ile-sheet` (`role="dialog"`, `aria-label` = titre) colle au bas.
- En-tête : `ile-sheet__title` (titre du film) et un `ile-btn ile-btn--round ile-sheet__close` fermer, fond `tan`.
- Corps : des galets (`ile-galet` pour les traits, `ile-galet--jaune` pour le bonus multi).
- Pied : un seul `ile-btn ile-btn--action ile-btn--block ile-btn--float` qui reprend l'action exacte.

**Le consommateur fournit :** le titre, le contenu, l'action, et l'état désactivé avec sa raison (« Déjà en Salle 1 »).
