# CompteurBobines

Le solde de Bobines : une capsule sombre sur la scène, un simple chiffre dans l'en-tête du téléphone.

**Dans l'app :** `src/ui/CompteurBobines.tsx`, avec l'asset `assets/Bobine/bobine.svg`.

- `ilec-reels ilec-reels--hud` : sur La Place, en haut à gauche, capsule `ink` de 44 px, Bobine 32 px, chiffre blanc 18 px. Elle ouvre le téléphone.
- `ilec-reels` : dans l'en-tête du téléphone, Bobine 24 px et chiffre, sans fond.
- `ilec-hud` : la capsule voisine sur La Place, échéance de la semaine (« Dim. 20h00 » / « 3/5 salles programmées »), mène à Programme.
- Chiffres en chasse fixe, à la française (1 240).

**Le consommateur fournit :** le solde, `aria-label` « 150 Bobines ».

**À éviter :** le mot « Bobines » à côté du chiffre ; une autre icône de Bobine.
