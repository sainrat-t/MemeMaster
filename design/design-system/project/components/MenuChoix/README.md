# MenuChoix

Galet jaune où le joueur répond à Boby : le choix actif est marqué d'un triangle et surligné au feutre.

**Dans l'app :** nouveau. Remplace les paires de boutons Oui / Non sous une bulle de Boby. La confirmation qui montre des données (stickers, bonus) reste une `Feuille`.

- `ile-galet ile-galet--jaune ile-menu`, `role="menu"`, posé sous la `Replique` ou à côté.
- Chaque réponse est un `ile-menu__item` (`role="menuitemradio"`) ; la réponse actuelle porte `aria-checked="true"` et son texte dans `<span class="ile-mark">`.
- Deux ou trois réponses, la plus probable en premier et active.

**Le consommateur fournit :** les réponses, courtes et à la 1re personne du joueur (« Oui, programme », « Pas maintenant »).
