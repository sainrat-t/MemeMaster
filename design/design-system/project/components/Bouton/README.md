# Bouton

Bouton pilule sans contour : jaune pour l'action du moment, turquoise pour dépenser des Bobines, crème foncé pour le reste.

**Dans l'app :** `src/ui/Bouton.tsx` (variantes `principal`, `secondaire`, `fantome`, `danger`) et les boutons locaux des pages (OPEN · 5, LECTURE, ÉCHANGER) qui doivent tous revenir à ce composant.

| Classe | Correspond à | Usage |
|---|---|---|
| `ile-btn ile-btn--action` | `principal` | L'action du moment : Programmer en Salle 1, Ouvrir un pack gratuit, OPEN · 5. **Un seul par écran.** 54 px. |
| `ile-btn ile-btn--buy` | (nouveau) | Dépenser des Bobines : Acheter · 250 Bobines. Le montant est dans le libellé. 54 px. |
| `ile-btn` | `secondaire`, `fantome` | Échanger, Annuler, Lecture. Fond `tan`, 48 px. |
| `ile-btn ile-btn--danger` | `danger` | Recycler : texte `danger-ink` sur `tan`, jamais de fond rouge. |
| `ile-btn ile-btn--waiting` ou `disabled` | bouton désactivé | Dit pourquoi et quand : « Il manque 100 Bobines », « Revient dans 2 h ». Pointillés `line-dashed`. |
| `ile-btn ile-btn--round` | `lieuRetour`, partage | Bouton rond 48 px avec une icône seule et un `aria-label`. `ile-btn--raised` sur un bandeau. |

Ajoute `ile-btn--float` (ombre `shadow-action`) seulement sur un bouton `action` posé sur une scène ou un voile, et `ile-btn--block` pour la pleine largeur.

**Le consommateur fournit :** le libellé (verbe + objet, casse normale : « Programmer en Salle 1 », pas « PROGRAMMER »), l'icône SVG éventuelle à gauche, `aria-label` pour un bouton rond.

**À éviter :** deux boutons jaunes sur un écran ; un bouton désactivé muet (« Indisponible ») ; les majuscules ; une ombre sur fond uni.
