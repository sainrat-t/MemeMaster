# Prompt pour Antigravity — Mettre à jour les EPICS pour la phase manuelle des playtests

> Rédigé le 04/12/2026 par Claude Code (game design et UX-UI). Décision de Thibaut le 04/12. À appliquer aux fichiers de [`docs/epics/`](../../docs/epics/README.md), sans toucher au code dans ce lot.

## La décision

**Pour les premiers playtests, Thibaut alimente le pool et les chiffres de la semaine à la main.** On automatise (api-cinema, signal d'attente, source du Top 20) seulement une fois le plaisir de jeu prouvé.

Règles complètes : [manifeste §2.5](../../docs/MANIFESTE_GAME_DESIGN.md), « La phase manuelle des playtests ». En résumé :

| Sujet | Phase manuelle |
|---|---|
| Pool | **40 à 60 films** |
| Entrée d'un film | Thibaut donne l'**identifiant TMDB** ; les traits se remplissent depuis TMDB, jamais à la main |
| Rareté | Thibaut l'attribue en classant la vague, selon les quotas du M§3.2 |
| Chiffres de la semaine | Saisis le mercredi depuis le box-office hebdo publié : **entrées**, **rang**, **nombre de salles** |
| Jetons | **Paliers d'entrées** (M§2.5), au lieu des paliers de séances (M§9.1) |
| Top 20 | Le rang de ce box-office |
| Combinaison de sortie | Nombre de salles de la 1re semaine, saisi |
| Score Critique | MDBList si la clé est là, sinon saisi |
| `prime_time` et `prolongation` | Lisent les entrées (≥ 800 entrées par salle ; plus d'entrées que la semaine précédente) |
| ARCHIVED, SORTIE REPORTÉE | Marqués par Thibaut |
| Tape Report | Publié quand Thibaut valide la saisie, 15h00 visé |

**Ce qui ne change pas** : les traits figés à l'injection, les statuts, les boîtiers, les stickers bonus, les combos, le verrouillage du mardi 17h00, l'étanchéité jusqu'au Tape Report, la formule jetons × multi.

**Lexique** : les EPICS du 03/12 emploient encore l'ancien vocabulaire (booster, Caddy, Spools, affiche pour le Top 5, case, synergie, lock). Le [manifeste §1.1](../../docs/MANIFESTE_GAME_DESIGN.md) fait foi depuis le 03/12 : profite de cette mise à jour pour l'appliquer aux EPICS (les identifiants du code peuvent rester).

## Ce qu'il faut changer, EPIC par EPIC

### EPIC-01 — Pool de films

Le découper en deux phases.

**Phase manuelle**, à faire maintenant. Seule la clé TMDB est requise.
- **Import d'un film par son identifiant TMDB** : traits figés remplis automatiquement (pays, 2 genres, 3 premiers rôles, réalisation, durée, visa, langue originale, affiche FR d'abord, accroche, bande-annonce).
- **Saisie par Thibaut**, dans le back-office ou par import d'un tableur (à toi de choisir) :
  - à l'entrée d'un film : rareté, nombre de salles en 1re semaine, Score Critique si MDBList n'est pas branché ;
  - chaque mercredi, pour chaque film : entrées de la semaine, rang, nombre de salles ;
  - à tout moment : `ARCHIVED`, `SORTIE REPORTÉE` et la nouvelle date.
- **Journal de chaque saisie** : qui, quand, ancienne valeur. Une correction après publication doit relancer le calcul du Tape Report (voir EPIC-05).
- **Les mêmes tables et les mêmes champs** que l'automatisation future, pour que le passage à l'automatique ne change rien au jeu. Seule la source change, et la mesure de la semaine (entrées ou séances) est dans `game_configs`.

**Phase automatique**, après les premiers playtests : les stories actuelles E1-S1 (rapport P0), E1-S5 (ingestion hebdo et signal d'attente) et E1-S6 (relevé quotidien des séances) y passent sans changement.

**Statut** : EPIC-01 n'est plus bloqué pour les playtests. Les P0 de données (source du Top 20, couverture d'api-cinema, filtre des non-films) bloquent l'automatisation, pas le jeu. Reste bloquant dès maintenant : la clé TMDB. La revue juridique TMDB et affiches reste à faire avant tout lancement public.

La ligne « Scoring manuel / éditorial film par film de la rareté » sort du périmètre OUT : pendant la phase manuelle, Thibaut attribue la rareté à la main.

### EPIC-03 — Packs, tirage, reveal

- Le tirage doit marcher avec un pool de **40 à 60 films**. Vérifie que le slot nouveauté, la tête de gondole, l'anti-doublon dans le pack et le pity tiennent avec si peu de films ; sinon, remonte le problème à Thibaut et Claude Code au lieu de changer la règle.
- `marquee_cameo` pioche son acteur dans le Top 20 saisi.

### EPIC-04 — Mon Top 5, verrouillage, score

- Le moteur de score lit une **mesure de la semaine** configurable : `entrees` (phase manuelle) ou `seances` (phase automatique), chacune avec ses paliers dans `game_configs`. Les deux barèmes sont dans le manifeste (§2.5 et §9.1).
- `prime_time` et `prolongation` suivent la mesure choisie (seuils au M§2.5).
- Les tests de E4-S4 couvrent les deux mesures.
- Les autres règles ne changent pas.

### EPIC-05 — Tape Report

- **Publication déclenchée par Thibaut** une fois la saisie du mercredi validée, avec 15h00 comme heure visée. La publication automatique à 15h00 reste la cible de la phase automatique.
- Tant que la saisie n'est pas validée, rien n'est publié et rien ne fuit. Le joueur voit l'attente habituelle du Tape Report.
- **Recalcul après correction** d'une saisie : scores, classements, montées de rareté, puis un message aux joueurs concernés (déjà prévu, à confirmer pour la phase manuelle).
- Montées de rareté : elles lisent le rang saisi.

### EPIC-09 — Playtests

- Ajouter aux mesures de playtest le **temps de saisie** de Thibaut par semaine et le nombre de corrections après publication. Ça dira quand automatiser en priorité.

### README — l'ordre des sprints

Les playtests sont aujourd'hui au **sprint 5**, après le social, l'économie et l'onboarding. Avec la phase manuelle, **la première semaine de playtest peut démarrer dès que la boucle hebdo tourne** : pool manuel, packs et reveal, Mon Top 5 et verrouillage, score, Tape Report (même sans sa séquence animée définitive). Propose à Thibaut un ordre qui place ce premier playtest juste après le sprint 2, et repousse l'automatisation de EPIC-01 après ce playtest. Le social, l'économie et l'onboarding peuvent suivre.

Mets à jour aussi le tableau des points ouverts : les P0 de données deviennent « avant l'automatisation ».

## Ce qu'on attend en retour

1. Les fichiers de `docs/epics/` mis à jour, dans un commit à part (docs seulement).
2. Un compte rendu court à Thibaut :
   - la nouvelle carte des sprints ;
   - la date possible du premier playtest ;
   - ce que tu as dû supposer.
3. Une question à Thibaut ou à Claude Code pour toute règle qui manque. **N'invente aucune règle** : la phase manuelle ne change que la source des données et la mesure des jetons.
