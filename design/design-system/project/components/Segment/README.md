# Segment

Sélecteur de deux à trois vues d'un même écran, sur un rail `tan`.

**Dans l'app :** `src/ui/Segment.tsx`, utilisé dans la Boutique (Packs / Déco & Style).

- `ile-seg` en `role="tablist"`, chaque `ile-seg__opt` en `role="tab"` avec `aria-selected`.
- Une vue pas encore ouverte garde son onglet avec l'étiquette `ile-pill--highlight` « Bientôt », sans être sélectionnable.

**Le consommateur fournit :** les libellés et la vue active.
