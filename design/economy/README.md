# Économie des Spools — modèle et barème (25/11/2026, acté le 30/11/2026)

**Statut : acté le 30/11/2026**, sans plafond d'achat de packs (décision de Thibaut). Reporté dans le manifeste (§7, §10.1-10.5, §18.2, §20.2, annexe A). Brief d'intégration : [`PROMPT_ANTIGRAVITY_ECONOMIE.md`](PROMPT_ANTIGRAVITY_ECONOMIE.md).

Page interactive : https://claude.ai/artifact/7DkgVwDZixb6DDKHk8Zim4 (`economie.html`).

## Fichiers

| Fichier | Rôle |
|---|---|
| `econModel.js` | Le modèle : contenu moyen d'un pack, invariants, simulation jour par jour (espérances, sans hasard) |
| `run-model.mjs` | `node design/economy/run-model.mjs '{"boughtPackCap":5}'` affiche les chiffres clés ; l'argument JSON modifie la proposition |
| `economie.src.html` | Source de la page ; `build-economie.mjs` y insère le modèle et écrit `economie.html` |
| `PROMPT_ANTIGRAVITY_ECONOMIE.md` | Le brief d'intégration pour Antigravity (Gemini) |

## Le constat

Avec les valeurs du code (`backend/app/core/constants.py`), recycler un pack entier rend **531 Spools pour 250 payés (212 %)**. Le recyclage est permis même sans doublon : acheter puis tout recycler fait gagner des Spools. En ne recyclant que les doublons, la simulation s'emballe dès J29 pour un joueur actif. Legendary, Mythic et Iconic font 68 % de ce que rend un pack, et ce sont les premières raretés à donner des doublons (50, 20 et 5 cartes au catalogue).

## Ce qui est acté

1. **Recycler un pack entier rend la moitié de son prix** (51 %), jamais plus de 100 %.
2. **Barème d'une copie Standard** : Common 5, Uncommon 10, Rare 25, Epic 50, Legendary 125, Mythic 500, Iconic 1 250. Pour un pack : 50 Common, 25 Uncommon, 10 Rare, 5 Epic, 2 Legendary ; 1 Mythic = 2 packs, 1 Iconic = 5 packs. Finitions et Lost Media inchangées (§4.3, §19.3).
3. **La routine du jour paie un pack, pile** : 3 quêtes × 50 + bonus des 3 quêtes 50 + connexion 50 = 250. Le bonus des 3 quêtes passe d'un fragment (§20.2 proposé) à +50 Spools.
4. **Pas de plafond d'achat de packs en Spools.** Les achats convergent d'eux-mêmes tant que le recyclage rend moins de 100 % (manifeste §10.5).
5. **Craft** : formule §18.2 conservée (20 × valeur de recyclage) : Rare 500, Epic 1 000, Legendary 2 500.

## Ce que donne la simulation

| Profil | J30 : packs/jour (dont achetés) | J365 : packs/jour (dont achetés) | Spools/jour à J365 (dont recyclage) | Collection à 1 an |
|---|---|---|---|---|
| Occasionnel (5 jours sur 7, 3 packs gratuits) | 3,0 (0,8) | 3,2 (1,0) | 419 (269) | 54 % |
| Actif (tous les jours, 5 packs gratuits) | 7,3 (2,2) | 8,5 (3,4) | 1 314 (986) | 84 % |
| Acharné (6 packs gratuits) | 9,3 (2,9) | 10,9 (4,4) | 1 690 (1 298) | 88 % |

Hypothèses : catalogue de 5 000 cartes réparti comme l'annexe A, +35 par semaine. Le joueur recycle tous ses doublons et dépense ses Spools en packs ; dès qu'il possède la moitié d'une rareté (Legendary, Epic, Rare), il met de côté la moitié de ses Spools pour crafter une carte manquante de cette rareté. Un joueur qui ne crafte jamais achète jusqu'à 7 packs/jour (actif) ou 9 (acharné). Ne sont pas modélisés : packs thématiques, booster Lucky, cosmétiques, montées de rareté.

Reste à concevoir : un geste « recycler les doublons » qui garde la meilleure copie (aujourd'hui, une cassette à la fois depuis sa fiche).
