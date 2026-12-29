# Bouton

Capsule or de 60 px pour l'action principale d'un écran ; version 44 px dans une bulle ou une carte, version lagon pour OPEN, version prix avec timbre `ink` pour toute dépense ou recyclage en Bobines.

**Dans l'app :** `src/ui/Bouton.tsx` et `BoutonBobines` (`src/ui/CompteurBobines.tsx`).

- `ilec-btn` : `gold`, texte `ink` 20 px, tranche `shadow-gold`. Un seul par écran (« Verrouiller (3/5) »).
- `ilec-btn ilec-btn--price` : action à gauche, timbre sombre `ilec-btn__price` (`ink`, texte blanc, Bobine 22 px + montant) à droite. État `:disabled` sur `surface-sunk`, bordure `line`, timbre atténué.
- `ilec-chip ilec-chip--price` : CTA secondaire de 44 px (`surface`, bordure `line`) avec séparateur vertical et `ilec-chip__price` (Bobine 18 px + montant), ex. Relancer ou Recycler en récap.
- En bas d'écran, à gauche du bouton téléphone flottant : `ilec-btn--block ilec-btn--beside-phone`.
- `ilec-btn--s` : 44 px, 17 px, sans tranche, dans une bulle (« Ouvrir le cadeau »).
- `ilec-btn--lagoon` : OPEN dans une bulle (« OPEN · 5 prêts »), texte blanc.
- Le libellé dit ce qu'il fait, avec le compte s'il y en a un.

**Le consommateur fournit :** le libellé, l'action, et le montant (avec `aria-label` complet).

**À éviter :** deux boutons or sur un écran ; un bouton or sous le bouton téléphone ; le mot « Bobines » à côté du chiffre dans un bouton.
