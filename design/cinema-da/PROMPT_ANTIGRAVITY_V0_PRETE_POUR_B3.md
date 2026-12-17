# Brief Antigravity — v0 de l'app, prête pour la DA « village »

> **Statut :** prêt à envoyer, 06/12/2026 : wireframes v3 et principes du Cinéma validés par Thibaut (manifeste §8 et §22). DA B3 « Le village pour de vrai » retenue par Thibaut ([planche](https://claude.ai/artifact/42k9egSFJbHraCQGzW1txp), fichier [`b3.html`](b3.html)).
> **Décision du jour :** la v0 se construit **dans la DA actuelle** (cassettes VHS, magnétoscope). La DA village viendra après, par-dessus.
> **Ce brief :** ne demande **aucun visuel village**. Il fixe 10 règles de structure pour que l'habillage village se pose plus tard sans réécrire les écrans.
> **S'ajoute à :** [EPIC-06](../../docs/epics/EPIC-06-nouveau-front-shell-ux.md) et au futur `PLAN_FRONT.md`. Les écrans de la v0 sont ceux des [wireframes v3 « petit cinéma »](../app-boxoffice/v3.html) sans la marque « APRÈS LA V0 » (validés le 06/12). Noms à l'écran : [lexique, manifeste §1.1](../../docs/MANIFESTE_GAME_DESIGN.md).

---

## L'idée en une phrase

Chaque écran de la v0 est **un lieu du cinéma** qui n'est pas encore dessiné. Aujourd'hui on affiche ce lieu avec l'habillage VHS. Demain on affiche le cinéma en 3D toon, sans toucher aux données, aux routes ni à la logique.

## Les 10 règles

### 1. Aucune couleur en dur, seulement des jetons de thème

Aujourd'hui, `pages/` et `components/` contiennent **564 couleurs écrites en dur dans 46 fichiers**. C'est ce qui rendrait un changement de DA coûteux.

- Tout fichier **neuf ou réécrit** pour la v0 : aucune couleur, police, taille de rayon ou ombre écrite en dur. On n'utilise que des jetons de `styles/tokens.css`.
- Ce sont des jetons **par rôle**, pas par teinte : `--surface`, `--surface-2`, `--ink`, `--ink-dim`, `--line`, `--accent`, `--on-accent`, `--danger`, `--radius-s|m|l`, `--shadow-1|2`, `--font-title`, `--font-body`. On garde `--genre-<code>` pour les couleurs de rayon et `--rarity-<niveau>` pour les coques.
- Le thème se choisit avec un attribut sur `<html>` : `data-theme="vhs"` pour la v0. Les jetons actuels (`--navy`, `--lcd-green`…) deviennent les **valeurs** du thème `vhs`, pas des noms utilisés dans les composants.
- Les écrans archivés n'ont pas à migrer.

### 2. Un seul kit de composants, avec des noms qui survivront à la DA

Les pages assemblent ces composants. Elles ne stylent rien elles-mêmes.

| Composant | Rôle | En v0 (VHS) | Plus tard (village) |
|---|---|---|---|
| `Bouton` (`principal`, `secondaire`) | Action | Touche actuelle | Pilule vert forêt |
| `Carte` | Bloc d'information | Panneau actuel | Carte crème perle |
| `Feuille` | Panneau qui monte du bas | `Sheet` actuel | Idem, habillé |
| `Etiquette` | Genre, statut, rareté | Puce LCD | Pilule ronde |
| `CompteurBobines` | Solde de Bobines | Chiffre LCD | Pastille miel avec bobine |
| `Replique` (`qui`, texte) | Le jeu parle au joueur | Bandeau simple, `qui` non affiché | Boîte de dialogue avec l'étiquette du nom |
| `Toast` | Événement court | Bandeau | Bulle ardoise |
| `PlaceTop5` (`salle` 1–5, film ou vide, état) | Une place de Mon Top 5 | Case numérotée | Porte de salle avec l'affiche |
| `Avatar` (id du joueur) | Un joueur | Initiale dans un rond | Tête du villageois |
| `NavLieux` | La barre d'onglets | 5 onglets actuels | Peut devenir un plan du cinéma |

Les noms français ci-dessus sont une proposition : garde tes noms de code si tu préfères, mais **un composant par rôle**, et aucun doublon fait à la main dans une page.

### 3. Chaque écran = une scène + un panneau

Les écrans utilisent tous le même gabarit, avec deux zones :

- **la scène**, en haut. En v0, elle montre ce qu'il y a aujourd'hui (la 3D, un en-tête) ou rien. Avec la DA village, elle montrera le lieu en 3D toon.
- **le panneau**, dessous ou par-dessus : listes, boutons, `Replique`.

La scène reçoit ce qu'elle affiche en **props** : Mon Top 5, le moment du jour, les visiteurs présents. Elle ne va jamais chercher de données elle-même. On pourra ainsi brancher une autre scène sans toucher au panneau.

### 4. Chaque écran a déjà son lieu

On ne dessine rien en v0. Mais chaque composant d'écran porte un commentaire en tête de fichier qui donne son lieu futur. Les routes restent celles de SPEC §4.7 et ne bougeront pas.

| Écran (wireframes v3) | Lieu village |
|---|---|
| Accueil | La place : la façade, avec la marquise et les 5 affiches de Mon Top 5 en salle |
| Mon prochain Top 5 | Le mur « Prochainement » du hall : 5 cadres numérotés |
| Choisir un film | La vitrine Vidéothèque |
| Mon Top 5 en salle | Les 5 portes des salles, avec cadenas jusqu'au Tape Report |
| Ouverture de pack + reveal | Le guichet (la 3D d'ouverture reste la même) |
| Tape Report | La grande salle : le score passe sur l'écran de cinéma |
| Vidéothèque | La vitrine |
| Fiche cassette | Le magnétoscope (inchangé) |
| Ciné-Club | Le tableau en liège du hall (première page de l'onglet CINÉMA en v0) |
| Moi | La loge du villageois |

Onglets : ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI. Le hall, Décorer, la visite et le villageois sont dessinés mais construits après la v0.

### 5. Mon Top 5 = 5 salles numérotées

Dans les données comme à l'écran, Mon Top 5 est fait de **5 places fixes numérotées de 1 à 5** (`salle` = 1…5), chacune avec un film ou vide. Ce n'est pas une liste triée. La salle 3 reste la salle 3 d'une semaine à l'autre : c'est ce qui permettra de lui accrocher un décor.

### 6. La logique hors des écrans

Les règles et les données passent par des hooks ou des stores (par exemple `useTop5`, `useVideotheque`, `useBobines`, `useCineClub`, `useSemaine`). Une page ne fait qu'afficher et appeler ces hooks. Changer la DA, c'est changer les vues, pas la logique.

### 7. Le temps au même endroit

Un seul module `semaine` connaît le calendrier : verrouillage mardi 17h00, Tape Report mercredi 15h00, valeurs lues dans la config serveur comme prévu à l'EPIC-04. Il expose aussi `momentDuJour()` : `jour` avant 17 h, `soir` de 17 h à 22 h, `nuit` après 22 h (valeurs 📝, à ranger en config). La v0 ne s'en sert presque pas. La DA village s'en servira pour la lumière de la place.

### 8. Des textes qui ont déjà quelqu'un pour les dire

Tous les libellés sont dans le dictionnaire français prévu à l'EPIC-06. Les **messages du jeu au joueur** (rappels, résultats, événements) sont rangés à part, comme des répliques avec un champ `qui` (`staff` par défaut). En v0, `qui` n'est pas affiché. Plus tard, un villageois les dira.

### 9. Réserver, ne pas construire

On ne construit rien de ce qui suit en v0 : pas d'écran, pas d'endpoint. On évite seulement les choix qui fermeraient la porte.

- Le profil pourra recevoir un `avatar` (vide en v0).
- Une salle de Mon Top 5 pourra recevoir un `decor` (vide en v0), d'où la règle 5.
- Les mouvements de Bobines gardent un `motif` (pack, recyclage, échange…). Un motif « cosmétique » s'ajoutera.

Si un de ces points pèse sur le schéma de la base, pose la question avant de l'ajouter.

### 10. La 3D : préparer une variante toon, sans la livrer

Garde les matériaux actuels. Mais crée-les à **un seul endroit** (une fabrique), pour qu'une variante toon puisse s'activer par un drapeau. La recette existe dans Memo-Cards : `MeshToonMaterial` avec un dégradé en 4 paliers `[150, 198, 232, 255]`.

**Optionnel, après la v0 :** un essai dans `/lab` qui montre une cassette en toon. C'est le premier test réel de la DA village.

## Hors périmètre

Tout visuel village : villageois, décor, catalogue, visites en temps réel, façade, hall, salles. Ces éléments feront l'objet d'un brief à part, après les maquettes.

## Critères d'acceptation

1. Les fichiers neufs ou réécrits de la v0 ne contiennent aucune couleur hexadécimale hors de `tokens.css` (à vérifier par grep).
2. **Test du thème :** livrer un thème d'essai `data-theme="essai"` qui ne contient que des jetons, avec la palette de la planche B3 (herbe `#7BC952`, sapin `#3B854F`, crème `#FAF8F2`, terracotta `#D86F54`, miel `#E8A825`, ardoise `#2B3D59`, polices Fredoka et Nunito). Quand on bascule l'attribut, tous les écrans v0 changent de couleurs et de polices, sans qu'on touche à un composant. Ce sera moche, c'est normal : le test vérifie seulement que la DA se pose par-dessus.
3. Mon Top 5 est stocké et affiché en salles numérotées de 1 à 5.
4. Chaque composant d'écran porte en commentaire son lieu futur (table de la règle 4).
5. `cd app && npm run build` passe, sans régression sur la 3D, le reveal, la Vidéothèque, le son ni le magnétoscope (DoD de l'EPIC-06).

## Questions à poser à Thibaut plutôt que de trancher

- Un composant du kit ne colle pas à un écran des wireframes v2.
- Une règle de ce brief coûte cher sur un écran gardé tel quel (Reveal, Fiche cassette).
- Le schéma de la base doit changer pour la règle 9.
