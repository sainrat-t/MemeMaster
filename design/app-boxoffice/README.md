# Wireframes de l'app — filmarena

> **Statut :** **v3 « petit cinéma » validée par Thibaut le 06/12/2026**, avec ses 5 propositions (consignées au manifeste §1.1, §8, §22). Elle remplace la v2 du 02/12 (gardée plus bas pour mémoire).
> **Planche v3 :** [`v3.html`](v3.html) (http://localhost:4183/v3.html, entrée `app-boxoffice` de `.claude/launch.json`) · artifact https://claude.ai/artifact/T6U5gsL55S8AR4Cd7Lr3nb
> **Pourquoi une v3 :** la DA B3 « Le village pour de vrai » est retenue (04/12, [`../cinema-da/b3.html`](../cinema-da/b3.html)). Chaque écran devient un lieu du cinéma : une scène (DA village) et un panneau (structure). Le lexique du manifeste §1.1 remplace AFFICHE, Caddy, booster et cases.

## v3 en bref

- **Onglets :** ACCUEIL · PROGRAMME · VIDÉOTHÈQUE · CINÉMA · MOI (TOP 5 renommé le 07/12).
- **Les deux programmations ont chacune leur lieu :** la marquise et les 5 portes = la programmation en cours ; le mur « Prochainement » du hall = la prochaine programmation. Mardi 17h00, les affiches passent du mur aux portes.
- **14 écrans :** Accueil (la place), Prochaine programmation (le mur), Choisir un film (la vitrine), Programmation en cours (les portes), Reveal (le guichet), Tape Report sur l'écran de la grande salle + récap, Vidéothèque, Fiche cassette, Mon cinéma (le hall), Décorer, Chez Léa (visite), Ciné-Club (le tableau en liège), Mon villageois (la loge).
- **Après la v0** (dessinés, construits avec la DA village) : le hall, Décorer, la visite, le villageois. En v0, l'onglet CINÉMA s'ouvre sur le Ciné-Club.
- **Validé le 06/12 :** le mur « Prochainement » ; décor et visites après la v0 ; visites réservées au Ciné-Club ; une visite ne rapporte rien au score (on laisse un mot) ; espèces gratuites.

---

## Archive : v2 du 02/12

> **Statut :** v2 simplifiée, 02/12/2026, en attente du verdict de Thibaut. Elle remplace la v1 du même jour, jugée trop chargée.
> **Planche :** [`index.html`](index.html), entrée `app-boxoffice` de `.claude/launch.json` (http://localhost:4183). Écrans cliquables.
> **Règles :** [manifeste](../../docs/MANIFESTE_GAME_DESIGN.md), surtout **§0.3, les principes d'expérience**, et [SPEC_V1](../../docs/SPEC_V1.md).

## La consigne

- Garder **le modèle 3D, l'ouverture de booster et le fonctionnement du Caddy** ; le reste suit le nouveau gameplay.
- Faire **beaucoup plus simple**.
- Respecter les 5 principes posés le 02/12 (manifeste §0.3) :
  1. aucun conseil sur les films à aligner : le joueur trouve ses combos ;
  2. l'affiche **en jeu** et l'affiche **en préparation** ne se confondent jamais ;
  3. le reveal détaille l'impact des cases et des stickers ;
  4. le score du Tape Report est ultra juicy, façon Balatro, dans notre thème ;
  5. toute information est rangée dans des catégories simples et constantes.

## Les 11 écrans

| Écran | Sort | L'essentiel |
|---|---|---|
| Accueil | Adapté | À L'AFFICHE (sombre, cadenas) et PROCHAINEMENT (pointillés) l'une sous l'autre ; booster 3D ; quêtes sur une ligne |
| Affiche · Prochainement | Nouveau | 5 places, le multi, **seulement les combos allumés** ; règles des combos en notice |
| Choisir un film | Nouveau | Le Caddy en grille, tri et filtres neutres (genre, pays, titre, rareté) |
| Affiche · À l'affiche | Nouveau | 5 films verrouillés et la date du résultat ; l'adversaire. Aucun chiffre |
| Reveal | Conservé | 3D inchangée ; dessous, deux blocs : **Impact** et **Film** |
| Tape Report 1 · Jetons | Adapté | Chaque film imprime son ticket ; compteur de billetterie à rouleaux |
| Tape Report 2 · Multi | Nouveau | Lettres de marquise qui s'allument à chaque combo, case et sticker |
| Tape Report 3 · Score | Nouveau | Jetons × multi qui se percutent ; la pellicule brûle sur un record |
| Tape Report 4 · Récap | Adapté | Score, Duel, Classement, Ta collection, toujours dans cet ordre |
| Caddy | Conservé | Même fonctionnement ; compartiments par statut ; ÉCHANGES remplace l'onglet SWAP |
| Fiche cassette | Adapté | 3D et FLIP gardés ; **Impact**, **Film**, **Résultats** |
| Club | Nouveau | Ciné-Club (duel, classement), Box-Office, Hall of Fame |

## Ce que la v2 a retiré de la v1

Tri des films par le multi qu'ils donnent, indications « il manque un film pour… », « meilleur ajout pour ton affiche » au récap, liens avec la collection au reveal, filtre Fil rouge (le fil rouge et « meilleure case que ta copie » sont retirés partout le 02/12), barre de la semaine en 4 états, notes longues.

## À trancher

1. Les noms **À L'AFFICHE** (en jeu) et **PROCHAINEMENT** (en préparation).
2. SWAP dans le Caddy, pour laisser l'onglet à AFFICHE.

## Encore à dessiner

Onboarding, quêtes, boutique, création d'un Ciné-Club, notifications, détail du score. Puis la haute fidélité dans le style de l'app.
