# Replique

Bulle de Boby : galet crème, son nom sur l'étiquette penchée, son portrait, et un triangle quand il a autre chose à dire.

**Dans l'app :** `src/ui/Replique.tsx` (portrait via `getBobyPortraitUrl(expression)`). Les bulles recodées de l'accueil, du compte et du tuto doivent revenir à ce composant.

- Toujours `ile-tag` « Boby » : c'est ainsi qu'on sait qui parle.
- Portrait 44 px, coins `radius-icon`, fond `app-accueil`. Choisis l'expression selon le moment (`accueil`, `fier`, `calcul`…).
- Texte en `replique` (16 px, Nunito 800). Un nom de film ou une valeur importante en `<em>` (couleur `buy`).
- `ile-next` en bas à droite quand un tap fait avancer le dialogue.

**Le consommateur fournit :** la phrase de Boby (tutoiement, une idée par bulle, une action ou une conséquence : « Recycle tes doublons dans la Vidéothèque pour gagner des Bobines et ouvrir plus de packs ! »), l'expression.

**À éviter :** une bulle sans le nom ; un texte d'ambiance sans information.
