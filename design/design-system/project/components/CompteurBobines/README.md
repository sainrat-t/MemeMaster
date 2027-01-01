# CompteurBobines

Pilule qui montre le solde de Bobines avec la Bobine dessinée ; sa variante jaune montre le multiplicateur de la semaine.

**Dans l'app :** `src/ui/CompteurBobines.tsx`. Remplace les deux icônes actuelles (`IconeBobine` disque plein et `BobineIconSmall` de `ShopPage.tsx`) par l'asset `assets/Bobine/bobine.svg`.

- `ile-counter` : solde, en haut à droite du bandeau. 44 px, fond `surface-raised`.
- `ile-counter--compact` : quand le bandeau porte aussi le multiplicateur.
- `ile-counter--multi` : « ×1,10 », fond `action`, icône étincelle.
- `ile-counter__add` : rond `buy` avec un + quand le compteur mène à la Boutique.

**Le consommateur fournit :** le nombre formaté à la française (1 240, ×1,10), `aria-label` « 150 Bobines ».

**À éviter :** une autre icône de Bobine ; le mot « Bobines » à côté du nombre dans le bandeau.
