# Pastille

Pastille d'information non cliquable : rareté, multiplicateur, montant en Bobines.

**Dans l'app :** `rarityPillProps` (`src/components/FeuilleProgrammation.tsx`) et `PastilleBobines` (`src/ui/CompteurBobines.tsx`).

- Rareté : `ilec-pill ilec-pill--common|uncommon|rare|epic|legendary|mythic|iconic`, nom anglais entier. Gris, vert et bleu sont clairs avec un texte foncé ; violet, or et rubis sont pleins ; Iconic est en porcelaine, avec un liseré.
- Multiplicateur : `ilec-pill--multi`, fond `app-programme`, « ×1,00 ».
- Bobines : `ilec-pill--reels`, fond `chip-day`, texte `ink`, `bobine.svg` 18 px + montant (« +50 », « 500 »), sans le mot « Bobines ». `ilec-pill--reels-danger` (`notif-badge`, texte blanc) si le solde est insuffisant.

**Le consommateur fournit :** le texte, la classe.

**À éviter :** une pastille cliquable (c'est un filtre ou une ligne) ; le mot « Bobines » à côté de la pièce.
