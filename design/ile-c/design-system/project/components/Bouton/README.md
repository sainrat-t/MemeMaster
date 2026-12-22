# Bouton

Capsule or de 60 px pour l'action principale d'un écran ; version 44 px dans une bulle ou une carte, version lagon pour OPEN.

**Dans l'app :** `src/ui/Bouton.tsx`, variante principale.

- `ilec-btn` : `gold`, texte `ink` 20 px, tranche `shadow-gold`. Un seul par écran (« Verrouiller (3/5) »).
- En bas d'écran, à gauche du bouton téléphone flottant : `ilec-btn--block ilec-btn--beside-phone`.
- `ilec-btn--s` : 44 px, 17 px, sans tranche, dans une bulle (« Ouvrir le cadeau »).
- `ilec-btn--lagoon` : OPEN dans une bulle (« OPEN · 5 prêts »), texte blanc.
- Le libellé dit ce qu'il fait, avec le compte s'il y en a un.

**Le consommateur fournit :** le libellé, l'action.

**À éviter :** deux boutons or sur un écran ; un bouton or sous le bouton téléphone.
