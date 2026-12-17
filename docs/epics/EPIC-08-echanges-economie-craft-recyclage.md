# EPIC-08 — Échanges 1v1 sur exemplaire, économie Bobines, craft & recyclage

| Champ | Valeur |
|---|---|
| **Statut** | ⏳ **À faire** (Sprint 4 — après le 1er playtest) |
| **Lots du pivot** | Lot 6 |
| **Références** | [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§1.1, §12, §13, §14) · [`SPEC_V1.md`](../SPEC_V1.md) (§3.6, §4.4) · [`PROMPT_ANTIGRAVITY_PIVOT.md`](../../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md) (Lot 6) · [`design/economy/README.md`](../../design/economy/README.md) |
| **Agents impliqués** | **Claude Code** (recalibrage modèle éco `econModel.js` sur pool films & recyclage 40 %) · **Thibaut** (arbitrage barème recyclage) · **Antigravity** (adaptation échanges sur exemplaire + gel verrouillage, craft `EN SALLE`, recyclage `ARCHIVED`) |
| **Dépendances** | Amont : [EPIC-02](./EPIC-02-cartes-3d-cases-stickers.md), [EPIC-04](./EPIC-04-affiche-lock-score-balatro.md), [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md) |

---

## 1. Objectif fonctionnel & valeur joueur

Adapter les **échanges**, le **craft** et le **recyclage** au fait que **chaque exemplaire de cassette est unique** (film + rareté au tirage + boîtier + stickers bonus + stickers décoratifs), protéger l'intégrité de la compétition hebdomadaire par le gel des cassettes alignées, et recalibrer l'économie des **Bobines** (`shards*` dans le code) sur le pool cinéma.

---

## 2. Périmètre IN / OUT

| IN | OUT |
|---|---|
| Échanges 1v1 (et Échange à l'aveugle) portant sur un **exemplaire précis** (boîtier, stickers bonus + leurs règles textuelles, stickers décoratifs, rareté au tirage, provenance `Échangé avec @pseudo`) | Marketplace publique ou enchères (hors V1) |
| Interdiction d'échanger, proposer ou recycler une cassette **gelée par le verrouillage** (mardi 17h00 → publication du Tape Report) | Bonus ×2,5 au recyclage des films `ARCHIVED` (supprimé, M§14) |
| Annulation automatique des offres ouvertes si un des films concernés monte de rareté au Tape Report (+ notification aux deux joueurs) | Vente contre argent réel (hors V1) |
| Craft limité aux films `EN SALLE` uniquement (Rare → Legendary, 1/jour, boîtier Standard, 0 sticker bonus, pas de sticker Early Pull) | |
| Recyclage des films `ARCHIVED` au barème normal (perte des stickers et du boîtier ; multiplicateur de palier conservé) | |
| Recalcul du modèle économique (`design/economy/econModel.js`) sur le pool films | |

---

## 3. Règles métier & expérience

- **Échanges 1v1 (M§12, SPEC §4.4)** :
  - Compte lié obligatoire, **rareté égale** (selon la rareté actuelle du film), **5 échanges max/jour**.
  - L'offre et la page de réception `/t/:code` affichent **exactement l'exemplaire** : film, boîtier (et son multi), 0–3 stickers bonus (et leurs lignes de règle + acteur/réalisateur), stickers décoratifs (`UPGRADED`, `DERNIÈRE SÉANCE`, étiquette orange avant-sortie).
  - Verrouillage immédiat dès la création de l'offre, transfert atomique.
  - **Gel Top 5** : toute cassette figurant dans *Mon Top 5 en salle* entre mardi 17h00 et la publication du Tape Report est refusée à l'offre, à l'acceptation et au recyclage.
  - **Montée de rareté** : si le film monte au Tape Report, les offres ouvertes le contenant sont annulées et les deux joueurs prévenus (la rareté égale ne tient plus).
  - **Bonus d'échange** : 1 fois par jour si le film reçu est nouveau dans la Vidéothèque (+50 Bobines + 1 fragment de pack, 5 fragments = 1 pack).
- **Craft (M§13.4)** :
  - Rare (`500`), Epic (`1 000`), Legendary (`2 500` Bobines = 20 × recyclage Standard) ; **1 craft/jour** ; boîtier `Standard`, **0 sticker bonus**, jamais de sticker décoratif Early Pull / étiquette orange ; **films `EN SALLE` uniquement** ; n'affecte pas la pity.
- **Recyclage (M§13.2, M§14)** :
  - Valeur = `barème rareté (5 / 10 / 25 / 50 / 125 / 500 / 1 250 Bobines) × multiplicateur de palier de boîtier (×1 à ×10)`.
  - Un pack recyclé entier rend toujours `< 100 %` de son prix (250 Bobines). Les films `ARCHIVED` se recyclent au barème normal (sans bonus ×2,5).

---

## 4. User Stories & livrables

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E8-S1** | Recalculer `design/economy/econModel.js` sur le pool cinéma (retrait des sources Shorts, impact du taux de recyclage ~40 % vs ~51 %, comparaison 40–60 films vs 200 films) | **Claude Code** | ⏳ **À faire** | Modèle chiffré à jour + recommandation soumise à Thibaut (accepter 40 % ou ajuster le barème). |
| **E8-S2** | Adapter `trade_service.py` : sérialisation complète de l'exemplaire dans les offres (boîtier, stickers bonus, paramètres, règles, stickers décoratifs), blocage sur cassettes gelées au verrouillage, annulation auto sur montée de rareté + notif | **Antigravity** | ⏳ **Sprint 4** | Impossible d'échanger une cassette gelée ; les écrans d'échange et `/t/:code` montrent le boîtier, les stickers et leur impact exact ; `Échangé avec @pseudo` reporté sur la jaquette. |
| **E8-S3** | Adapter `inventory_service.py` (craft + recyclage) : craft limité aux films `EN SALLE`, recyclage utilisant le multiplicateur de palier de `case_tiers`, suppression de tout bonus ×2,5 type Lost Media sur `ARCHIVED`, blocage recyclage des cassettes gelées | **Antigravity** | ⏳ **Sprint 4** | Tests unitaires vérifiant le blocage sur `ARCHIVED` / `EN SALLE MERCREDI PROCHAIN` au craft, le blocage au verrouillage, et l'absence de ×2,5 sur `ARCHIVED`. |
| **E8-S4** | Mettre à jour les vues front Échanges, Craft & Recyclage dans la **Vidéothèque** / shell [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md) au lexique français §1.1 | **Antigravity** | ⏳ **Sprint 4** | Affichage clair du détail d'Impact de l'exemplaire reçu et des alertes de cassette gelée. |

---

## 5. Exigences techniques, données & configurabilité

- **Dans `game_configs` (sans livrer de code)** :
  - Barème de recyclage par rareté (`5 → 1 250` Bobines), multiplicateur de coût de craft (`20×`), limites quotidiennes (`5` échanges, `1` craft), bonus d'échange (`50` Bobines + `1` fragment, `5` fragments = `1` pack).
- **Traçabilité des mouvements de Bobines (brief B3 règle 9 — ✅ validé 06/12)** : ajout de la table `shard_ledger` (`user_id`, `delta`, `balance_after`, `motif` : `pack` / `recyclage` / `echange` / `quete` / `craft`, extensible à `cosmetique` après la v0).
- **Transactions atomiques** : verrou SQL sur les cassettes impliquées dans un échange ou recyclage afin d'éviter toute race condition avec le job de verrouillage du mardi 17h00.

---

## 6. Points ouverts & décisions attendues

| Sujet | Priorité | Porteur |
|---|---|---|
| Accepter le retour recyclage à ~40 % ou ajuster le barème Bobines après recalibrage `econModel.js` | 🟠 **P1 (avant Sprint 4)** | **Claude Code** (modèle) → **Thibaut** |
| Remplacer ou non l'ancien bonus « 1er visionnage d'un Short » par « 1er visionnage d'une bande-annonce » dans les sources de Bobines | 🟠 **P1 (avant Sprint 4)** | **Claude Code** + **Thibaut** |

---

## 7. Définition de fini (DoD)

- Les échanges montrent la fiche complète de l'exemplaire (boîtier + stickers bonus + impact), respectent le gel du mardi 17h00 au Tape Report et s'annulent proprement en cas de montée de rareté.
- Le craft est strictement restreint aux films `EN SALLE` et le recyclage `ARCHIVED` applique le barème normal × palier de boîtier.
- Le modèle économique est recalibré avant le lancement public.
