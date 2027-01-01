# EPIC-07 — Social (Cinéma) : Box-Office Hebdo, Hall of Fame & Ciné-Clubs

| Champ | Valeur |
|---|---|
| **Statut** | ⏳ **À faire** (Sprint 4 — après validation du 1er playtest ; modèle Ciné-Club dualisable dès le départ) |
| **Lots du pivot** | Lots 4 & 5 |
| **Références** | [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§1.1, §11) · [`SPEC_V1.md`](../SPEC_V1.md) (§4.1, §4.2, §4.3) · [`PROMPT_ANTIGRAVITY_PIVOT.md`](../../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md) (Lots 4 & 5) |
| **Agents impliqués** | **Thibaut** (arbitrage format Ciné-Clubs & *Plus Gros Braquage*) · **Claude Code** (définition *Plus Gros Braquage*, maquette création/hub Ciné-Club) · **Antigravity** (API & DB Box-Office Hebdo, Hall of Fame, Ciné-Clubs avec double classement, écrans de l'onglet **CINÉMA**) |
| **Dépendances** | Amont : [EPIC-04](./EPIC-04-affiche-lock-score-balatro.md), [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md), [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md) |

> **Mise à jour du 22/12** : les Ciné-Clubs sont devenus un salon, sans duel ni saison, et le Box Office a sa propre appli. Tout ce qui suit sur les duels, le cumul 6/8, « Le Projectionniste » et le « Champion du Ciné-Club » est abandonné pour le moment. Font foi : M§11 et SPEC_V1 §4.1 à §4.3.

---

## 1. Objectif fonctionnel & valeur joueur

Créer la **compétition hebdomadaire et entre amis** dans l'onglet **CINÉMA**, sans effet boule de neige : un **Box-Office Hebdo** en percentiles remis à zéro chaque semaine, un **Hall of Fame hebdomadaire** célébrant les coups de génie de composition, et des **Ciné-Clubs privés** de 4 à 20 amis sur des saisons de 8 semaines.

---

## 2. Périmètre IN / OUT

| IN | OUT |
|---|---|
| Box-Office Hebdo : remise à zéro à chaque Tape Report, affichage par percentiles (Top 1 %, 5 %, 15 %, 50 %) | Classement global permanent cumulé (exclu V1, M§11.1) |
| Exclusion des Top 5 reconduits sans modification des percentiles (ils jouent quand même en Ciné-Club) | Poules de 20 avec montées/descentes (V2, M§11.5) |
| Récompenses de percentile plates ou cosmétiques uniquement (jamais de packs ni de Bobines au rang) | Hub social asynchrone « Le Vidéoclub » si non priorisé (P2) |
| Hall of Fame hebdomadaire : *Box-Office King*, *Meilleur Coup Indé*, *Plus Gros Braquage* | |
| Ciné-Clubs privés (4–20 membres, invitation par lien, saison 8 semaines, clôture inscriptions au verrouillage S1) | |
| Modèle de données Ciné-Club supportant **à la fois** les duels 1v1 (3/1/0 + fantôme *Le Projectionniste*) **et** le cumul des 6 meilleures semaines sur 8 | |
| Levée du brouillard le mardi 17h01 : affichage du Top 5 de son adversaire et des amis + `% d'alignement` | |

---

## 3. Règles métier & expérience

- **Zéro boule de neige (M§11.2)** : aucune récompense de classement ne donne de packs ou de Bobines proportionnels au rang. Les récompenses éventuelles sont cosmétiques ou plates.
- **Box-Office Hebdo** :
  - À chaque Tape Report, les joueurs ayant composé/modifié *Mon prochain Top 5* cette semaine (`is_auto_renewed = false`) sont classés en percentiles (`Top 1 %`, `Top 5 %`, `Top 15 %`, `Top 50 %`).
- **Hall of Fame hebdo (M§11.4)** :
  - **Box-Office King** : meilleur Top 5 brut de la semaine.
  - **Meilleur Coup Indé** : meilleur Top 5 ne contenant aucun film du Top 3 ni aucune cassette Legendary+.
  - **Plus Gros Braquage** : meilleure contribution d'une seule cassette (définition mathématique exacte à valider par Claude Code / Thibaut).
- **Ciné-Clubs (M§11.3)** :
  - Saison de **8 semaines**, **4 à 20 membres**, inscriptions closes au **verrouillage de la semaine 1**.
  - **Mode Duels 1v1** : chaque semaine un duel contre un membre ; victoire **3 pts**, nul **1 pt** (écart ≤ 1 %), défaite **0 pt** ; nombre impair = fantôme **« Le Projectionniste »** jouant avec la **médiane du club** ; départage au box-office cumulé.
  - **Mode Cumul** : classement sur les **6 meilleures semaines sur 8** (ou cumul « Box-office de saison » comme second trophée).
  - Récompenses purement cosmétiques : sticker décoratif de boîtier *« Champion du Ciné-Club »*, titre de profil.

---

## 4. User Stories & livrables

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E7-S1** | Trancher le format principal des Ciné-Clubs (duels 1v1 vs cumul 6 meilleures semaines sur 8, ou duels + trophée cumul) | **Thibaut** | ⏳ **Avant Sprint 4** | Choix arrêté avant la construction de l'écran Cinéma définitif. |
| **E7-S2** | Préciser la formule exacte du **Plus Gros Braquage** (ex. delta de score si l'on retire la cassette : combos perdus + multi + jetons) et concevoir la maquette de création/gestion de Ciné-Club | **Claude Code** | ⏳ **Avant Sprint 4** | Formule documentée dans `MANIFESTE_GAME_DESIGN.md` §11.4 ; maquette prête. |
| **E7-S3** | Backend Box-Office Hebdo (calcul percentiles excluant les reconduites auto, reset au Tape Report, historique personnel, zéro récompense P2W) + endpoints Hall of Fame hebdo | **Antigravity** | ⏳ **Sprint 4** | Percentiles exacts ; un Top 5 reconduit sans modification ne fausse pas les seuils ; les 3 catégories HoF calculées au Tape Report (et recalculées en cas de correction EPIC-05). |
| **E7-S4** | Backend Ciné-Clubs : création, invitation par lien, clôture au verrouillage S1, calendrier aller simple + *Le Projectionniste* (médiane), calcul **simultané** des deux classements (duels 3/1/0 + cumul 6/8), attribution sticker décoratif Champion | **Antigravity** | ⏳ **Sprint 4** | Supporte 4 à 20 membres ; calendrier sans répétition optimisé ; visibilité du Top 5 adverse dès mardi 17h01 ; tests unitaires duels/nul/impair. |
| **E7-S5** | Écrans front de l'onglet **CINÉMA** (Ciné-Club, Box-Office Hebdo, Hall of Fame) dans le shell [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md) | **Antigravity** | ⏳ **Sprint 4** | Duel de la semaine (et Top 5 adverse après 17h01), classement club, percentiles et Hall of Fame lisibles. |

---

## 5. Exigences techniques, données & configurabilité

- **Dans `game_configs` (sans livrer de code)** :
  - Seuils de percentiles (`[1, 5, 15, 50]`), durée de saison (`8` semaines), nombre de meilleures semaines retenues (`6`), marge d'égalité duel (`1 %`), points victoire/nul/défaite (`3 / 1 / 0`), taille min/max club (`4 / 20`).
- **Confidentialité & Timing** : le Top 5 de l'adversaire de Ciné-Club renvoie `403 / masqué` avant mardi `17:01 Europe/Paris`, puis devient consultable dès `17:01` (sans scores en cours avant publication du Tape Report).

---

## 6. Points ouverts & décisions attendues

| Sujet | Priorité | Porteur |
|---|---|---|
| Format officiel des Ciné-Clubs (Duels 1v1 vs Cumul 6/8 vs les deux) | 🟠 **P1 (avant Sprint 4)** | **Thibaut** |
| Définition exacte de **Plus Gros Braquage** (Hall of Fame) | 🟠 **P1 (avant Sprint 4)** | **Claude Code** + **Thibaut** |
| Hub social « Le Vidéoclub » asynchrone V1 (contenu à adapter ou reporter) | 🟡 **P2** | **Claude Code** + **Thibaut** |

---

## 7. Définition de fini (DoD)

- Les percentiles hebdo, le Hall of Fame à 3 catégories et les Ciné-Clubs (4–20 membres, saison 8 semaines, fantôme *Le Projectionniste*, brouillard levé à 17h01) tournent de bout en bout.
- Le modèle backend produit les deux modes de classement Ciné-Club, se recalcule proprement si une saisie du mercredi est corrigée, et les tests vérifient tous les cas limites (nombre impair, nul ≤ 1 %, Top 5 reconduit).
