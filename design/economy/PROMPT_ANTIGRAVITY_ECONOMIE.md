# Prompt pour Antigravity (Gemini) — Économie des Spools : barème de recyclage et bonus des quêtes du jour

> Rédigé le 30/11/2026 par Claude Code (game design et UX-UI de l'app). Antigravity code tout : backend, migration, tests et front. Une question de règle ou d'écran va à Thibaut, pas dans le code.

## Le brief

L'économie actuelle fabrique des Spools. Avec les valeurs de `backend/app/core/constants.py`, **recycler un pack entier rend 531 Spools pour 250 payés (212 %)**. Acheter un pack puis tout recycler fait donc gagner des Spools, sans fin.

Nouvelle règle, validée par Thibaut : **recycler un pack entier rend environ la moitié de son prix (51 %), toujours moins de 100 %**. Ce brief change trois choses :

1. le barème de recyclage, divisé par 2 à 8 selon la rareté ;
2. un bonus de +50 Spools quand les 3 quêtes du jour sont encaissées le même jour, pour que la routine (3 quêtes + bonus + connexion) paie exactement un pack de 250 ;
3. les prix du craft, pour le jour où il sera codé.

L'achat de packs en Spools reste **sans plafond**. C'est voulu : tant que le recyclage rend moins de 100 %, les achats se stabilisent d'eux-mêmes.

Lis d'abord, dans cet ordre :
1. [`docs/MANIFESTE_GAME_DESIGN.md`](../../docs/MANIFESTE_GAME_DESIGN.md) : **§10.5** (nouveau, la règle et le barème), §10.1 à 10.4, §18.2 (craft), §7 (dernier paragraphe).
2. [`README.md`](README.md) de ce dossier, puis le modèle [`econModel.js`](econModel.js) si tu veux vérifier un chiffre : `node design/economy/run-model.mjs` affiche les invariants et une année simulée.

## Ce qui change

| | Aujourd'hui | Maintenant |
|---|---|---|
| `economy.recycle_shards` | C 10 · U 25 · R 60 · E 200 · L 1 000 · M 2 500 · I 5 000 | **C 5 · U 10 · R 25 · E 50 · L 125 · M 500 · I 1 250** |
| Multiplicateurs de finition, ×2,5 Lost Media | Foil 1,5 · Prisma 2,5 · Gold 5 · Glitch 10 | Inchangés |
| Recycler un pack entier (moyenne, God Packs compris) | 531 Spools (212 %) | **127 Spools (51 %)** |
| Quêtes du jour | 3 × 50, rien de plus | 3 × 50, **+50 quand les 3 sont encaissées le même jour** |
| Connexion | 50/jour, 200 au 7e jour | Inchangé |
| Packs achetés en Spools | 250 (global), 320 (thème), sans plafond | Inchangé, **aucun plafond à ajouter** |
| Craft (§18.2, pas encore codé) | Rare 1 200 · Epic 4 000 · Legendary 20 000 | **Rare 500 · Epic 1 000 · Legendary 2 500** |

Hors de ce brief, **ne touche pas** : les quêtes de la semaine et les succès (leur refonte, §20, attend la validation de Thibaut), le prix des packs, le recyclage de la dernière copie (il reste permis : à 51 %, c'est une perte, pas une combine), et le geste de recyclage à l'unité depuis `/tape/:cardId` (un recyclage groupé des doublons est à concevoir, il fera l'objet d'un autre brief).

## 1. Backend

1. **Barème** : dans `DEFAULT_GAME_CONFIGS["economy"]["recycle_shards"]` (`constants.py`), mets les nouvelles valeurs et remplace le commentaire « Manifeste §10.2: 10 (Common) -> 1000 (Legendary)… » par une référence à §10.5.
2. **Base de données** : `get_game_config` lit d'abord la ligne `economy` de la table `game_config`, et le seed n'écrit cette ligne que si elle n'existe pas. Changer `constants.py` ne suffit donc pas sur les environnements déjà en place.
   - Écris une migration Alembic (0008) qui réécrit `recycle_shards` dans la ligne `economy` si elle existe.
   - **Ne supprime pas la ligne entière**, contrairement à 0002 : d'autres clés ont pu être réglées depuis l'admin. Mets à jour uniquement les clés de ce brief.
   - Si la ligne contient `lost_media_recycle_shards`, supprime cette clé : la valeur Lost Media doit rester ×2,5 du nouveau barème.
3. **`compute_recycle_shards`** (`card_presenter.py`) : la formule ne change pas. Aligne le repli `.get(current_rarity, 10)` sur la Common (5). Les cassettes déjà recyclées ne sont pas recalculées.
4. **Bonus des quêtes du jour** :
   - nouvelle clé de config `economy.daily_set_bonus_shards = 50`, ajoutée aussi par la migration ;
   - dans `claim_quest_reward`, quand un CLAIM fait que **toutes les quêtes du jour du joueur sont encaissées** pour la période en cours (3 aujourd'hui), crédite le bonus dans la même transaction, sous le même verrou que le joueur ;
   - **une seule fois par joueur et par période**, garanti en base (une ligne ou un champ avec contrainte d'unicité sur joueur + `period_key`), pas seulement par un test en Python : deux CLAIM simultanés ne doivent pas le verser deux fois ;
   - période identique à celle des quêtes du jour aujourd'hui (`period_key_for_frequency("daily")`) ; une quête rerollée compte pour celle qui la remplace ;
   - pas de rattrapage : si le joueur n'a pas encaissé ses 3 quêtes avant le reset, pas de bonus ce jour-là.
5. **API** :
   - `ClaimQuestResponse` gagne `bonus_shards` (0 ou 50). `new_shards_balance` inclut le bonus ;
   - la liste des quêtes expose l'état du bonus du jour, par exemple `daily_bonus: { claimed: 2, target: 3, reward_shards: 50, granted: false }`, avec `target` = le nombre de quêtes du jour affichées au joueur.
6. **Pas de plafond d'achat** : vérifie qu'aucun endpoint d'achat de pack en Spools n'a de limite par jour, et n'en ajoute pas.
7. **Craft** : pas dans ce brief. Quand tu le coderas (§18.2), prix = 20 × `recycle_shards` de la rareté, soit Rare 500, Epic 1 000, Legendary 2 500.

## 2. Tests

1. Mets à jour `test_inventory_and_lost_media.py` sur le nouveau barème. Exemples sans demi-Spool à l'arrondi :
   - Common Standard : 5 ;
   - Legendary Gold : 625 ;
   - Iconic Glitch : 12 500 ;
   - Epic Standard Lost Media : 125 ;
   - Mythic Gold Lost Media : 6 250.
2. **Test de garde de l'économie** : calcule, à partir de la config (`booster_probabilities`, compositions de God Pack comprises, `holo_probabilities`, `economy`), ce que rend en moyenne le recyclage d'un pack entier.
   - Vérifie qu'il reste sous le prix du pack global : c'est la règle de §10.5.
   - Vérifie aussi qu'il vaut 127 ± 2 Spools avec les valeurs de ce brief.
   - Ce test doit casser si quelqu'un remonte le barème ou un multiplicateur au point de refaire tourner la boucle.
3. **Bonus du jour** :
   - les 2 premiers CLAIM donnent 0 de bonus, le 3e donne +50 ;
   - un 4e appel est refusé (409) sans bonus ;
   - 3 CLAIM concurrents ne versent le bonus qu'une fois ;
   - après le reset, le compteur repart de 0.

## 3. Front

1. **Valeurs de recyclage** : la feuille de recyclage de `TapeDetailPage` lit déjà `recycle_value_shards` depuis l'API, rien à changer. En revanche, `app/src/poc/catalog.js` garde son propre barème (`recycleBase` : 10, 25, 60, 150, 400, 1000, 2500), affiché par `CassetteTextures.js` (« RECYCLE VALUE … SPOOLS »). Aligne-le sur 5, 10, 25, 50, 125, 500, 1 250, ou fais lire la valeur de l'API, pour qu'aucun écran n'affiche l'ancien chiffre.
2. **Écran Quêtes, onglet DAILY** (`QuestsPage.tsx`) : ajoute une carte sous les 3 quêtes du jour, avec les composants des cartes de quête (`s.card`, `Segments`, `RewardChip`) :
   - titre : `Claim all 3 dailies` ;
   - récompense : `+50` avec l'icône Spool ;
   - progression : `Segments` et compteur `{claimed}/{target}` ;
   - pas de bouton CLAIM : le bonus tombe avec le 3e CLAIM. La carte passe alors en `CLAIMED`, comme une quête encaissée ;
   - le toast du 3e CLAIM devient `+50 SPOOLS · +50 ALL 3 DAILIES` au lieu de `+50 SPOOLS`.
3. **Mock** (`app/src/api/mockFallback.ts`) : ajoute `daily_bonus` aux quêtes du mode hors ligne, pour que l'écran ne casse pas sans backend.

## 4. Fini quand

- Le recyclage d'une Common Standard rapporte 5 Spools en local **et** sur un environnement qui avait déjà une ligne `economy` en base.
- Le test de garde passe à 127 ± 2, et échoue si on remet l'ancien barème.
- Encaisser les 3 quêtes du jour verse 3 × 50 + 50, une seule fois, et la carte bonus le montre.
- Aucun écran n'affiche plus l'ancien barème.
- Aucun plafond d'achat de packs n'a été ajouté.
