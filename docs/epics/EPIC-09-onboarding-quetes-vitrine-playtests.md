# EPIC-09 — Onboarding, quêtes, vitrine, partage, parrainage & instrumentation playtests

| Champ | Valeur |
|---|---|
| **Statut** | ⏳ **À faire** (instrumentation playtests livrée dès **Sprint 2** pour mesurer les premiers playtests ; Onboarding & Quêtes en **Sprint 5** après briefs Claude Code) |
| **Lots du pivot** | Lot 7 + exigences transverses SPEC §5.5 & §5.7 + suivi charge phase manuelle |
| **Références** | [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§1.1, §2.5, §16, §17, §18, §20) · [`SPEC_V1.md`](../SPEC_V1.md) (§3.8, §4.5, §4.6, §5.5, §5.7) · [`PROMPT_ANTIGRAVITY_PIVOT.md`](../../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md) (Lot 7) |
| **Agents impliqués** | **Claude Code** (game design + UX onboarding ≤ 3 min 30, quêtes jour/semaine & succès) · **Thibaut** (validation & conduite des playtests) · **Antigravity** (instrumentation playtests + suivi temps de saisie/corrections dès Sprint 2 ; tuto/quêtes, vitrine `/@pseudo`, image partage Tape Report, parrainage en Sprint 5) |
| **Dépendances** | Instrumentation (`E9-S6`) dès [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md) / [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md) · Reste : [EPIC-03](./EPIC-03-boosters-tirage-reveal.md) à [EPIC-08](./EPIC-08-echanges-economie-craft-recyclage.md) |

---

## 1. Objectif fonctionnel & valeur joueur

1. **Dès les premiers playtests (Sprint 2)** : outiller Thibaut pour piloter **100 % des barèmes sans livrer de code** (`game_configs`) et mesurer automatiquement le **fun `Jetons × Multi`** (`M§20`) ainsi que la **charge réelle de la phase manuelle** (temps de saisie hebdo + corrections post-publication) afin de décider **quoi automatiser en priorité**.
2. **Pour l'ouverture élargie (Sprint 5)** : accueillir les nouveaux joueurs en ≤ 3 min 30 jusqu'à leur premier Top 5, dynamiser la boucle quotidienne/hebdo par des quêtes cinéma cohérentes et rendre le Tape Report viral à partager.

---

## 2. Périmètre IN / OUT

| IN | OUT |
|---|---|
| Audit & garantie 100 % configurabilité (`game_configs`) + dashboard métriques playtests (`M§20`, taux de drop réels vs configurés, **temps de saisie hebdo de Thibaut** et **nombre de corrections après publication**) | Battle pass & Track premium (en attente après V1, M§18) |
| Refonte GD + UX de l'onboarding (≤ 3 min 30, Reveal 3 pauses orienté Impact, 1er Top 5 guidé avec combo, accès verrouillage dès le jeudi) | Poules de 20 / Location |
| Refonte GD + implémentation des quêtes du jour (250 Bobines = 1 pack), quêtes de semaine et succès (retrait Shorts, Archivist, `first_tape`, `day_one`) | |
| Vitrine publique `/@pseudo` adaptée (*Mon Top 5 en salle* visible après 17h01, meilleurs scores, cassettes favorites) | |
| Génération d'image de partage du Tape Report (Mon Top 5, score, multi) | |
| Parrainage (récompense créditée après fin du tuto + liaison de compte, plafond mensuel) | |

---

## 3. Règles métier & expérience

- **Pilotage & mesures de playtest (SPEC §5.5, §5.7, M§20 + Phase manuelle 04/12)** :
  - Tous les barèmes modifiables à chaud via `game_configs` (mesure `entrees`/`seances`, paliers jetons, Top 20, combos, paliers de boîtier, effets/taux stickers bonus, drops, cadence packs, seuils pool, quotas rareté).
  - **Métriques jeu (`M§20`)** : part du multi venant des combos, % Top 5 contenant un petit film, écart p90/p10, combo le plus joué, écart actif/occasionnel sur le top 5 possédé au verrouillage, % Top 5 reconduits sans modification, taille du pool, taux de drop réels vs configurés.
  - **Métriques opérationnelles Phase manuelle (✅ 04/12)** :
    - **Temps de saisie de Thibaut par semaine** (durée mesurée en back-office entre ouverture de la saisie hebdo et validation/publication, et/ou saisie déclarative).
    - **Nombre de corrections après publication** par semaine (issu du journal d'audit `admin_audit_logs` d'EPIC-01 / recalculs EPIC-05).
    - *Objectif* : identifier objectivement le seuil de douleur et la brique à automatiser en priorité (ex. relevés de chiffres vs import TMDB vs Top 20).
- **Onboarding (M§16, SPEC §3.8)** :
  - Durée cible **≤ 3 min 30** ; `SKIP` conservant les packs bonus.
  - Premier Reveal guidé en 3 pauses : rareté cassette → **boîtier et son impact multi** → **stickers bonus et leur impact**.
  - Disparition du pack n°2 par archétypes (remplacé par pack nouveautés ou équivalent validé) et retrait de `first_tape` / `day_one`.
  - **Nouvelle étape** : composition guidée du **premier Top 5** allumant au moins un combo, avec assez de films jouables offerts pour qu'un joueur arrivé un jeudi puisse participer au verrouillage suivant.
- **Quêtes & Succès (M§17)** :
  - Routine quotidienne : `3 quêtes × 50 + bonus routine 50 + connexion 50 = 250 Bobines` (= 1 pack), réalisable avec les packs gratuits d'une session et sans pousser à détruire sa Vidéothèque.
  - Retrait de toutes les quêtes Shorts et du succès `Archivist` ; nouvelles quêtes hebdo liées au Top 5 (combo Lien, film S4+, duel Ciné-Club).
- **Vitrine & Partage (SPEC §4.5)** :
  - `/@pseudo` n'expose *Mon Top 5 en salle* qu'après mardi `17h01` (et jamais le score avant publication du Tape Report).
  - Image exportable/partageable du Tape Report mettant en valeur les 5 films, le multi et le score final.

---

## 4. User Stories & livrables

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E9-S1** | **Instrumentation playtests dès Sprint 2** : audit 100 % `game_configs` éditable en admin + dashboard métriques `M§20`, taux de drop réels vs configurés, **temps de saisie hebdo de Thibaut** et **nombre de corrections après publication** | **Antigravity** | ⏳ **À faire (Sprint 2 — avant 1er playtest)** | Toutes les métriques (jeu + charge manuelle) sont lisibles en un clic sans requête SQL manuelle dès la semaine 1 du playtest. |
| **E9-S2** | Rédiger le brief Game Design & UX-UI complet du **nouvel Onboarding** (≤ 3 min 30, packs offerts, scripts guidés Reveal + 1er Top 5, lexique §1.1) et remplacer `first_tape`/`day_one` si besoin | **Claude Code** | ⏳ **À faire (avant Sprint 5)** | Brief + maquettes validés par Thibaut ; consignés dans `MANIFESTE_GAME_DESIGN.md` §16. |
| **E9-S3** | Rédiger le catalogue complet des **Quêtes jour/semaine et Succès** cinéma (et trancher les libellés ouverts M§1.1 : routine, quêtes, succès, vitrine) | **Claude Code** | ⏳ **À faire (avant Sprint 5)** | Toutes les quêtes respectent les principes M§17 (faisables, non destructives). |
| **E9-S4** | Nettoyer `quest_service.py` / onboarding actuel de toute mention Shorts, puis implémenter les nouveaux flux `/welcome`, `/tutorial` et `/quests` | **Antigravity** | ⏳ **Sprint 5 (bloqué E9-S2/S3)** | Nouveau joueur opérationnel dès le jeudi ; la routine quotidienne crédite exactement 250 Bobines. |
| **E9-S5** | Adapter la vitrine publique `/@pseudo` (`showcase_service.py`) et le parrainage (`referral_service.py`) au cycle hebdo | **Antigravity** | ⏳ **Sprint 5** | *Mon Top 5 en salle* visible post-verrouillage 17h01 ; récompense parrainage déclenchée post-tuto + compte lié avec plafond mensuel. |
| **E9-S6** | Générer l'image de partage du Tape Report (Top 5 + score + multi) avec bouton de partage natif/téléchargement | **Antigravity** | ⏳ **Sprint 5** | Rendu propre mobile-first prêt pour partage social. |

---

## 5. Exigences techniques, données & configurabilité

- **Métriques playtests (`M§20`, `SPEC §5.7` + Phase manuelle)** :
  - Table/agrégat hebdomadaire `playtest_weekly_metrics` alimenté à la publication du Tape Report (et mis à jour en cas de correction) stockant : indicateurs `M§20`, distribution observée vs attendue des drops, `manual_entry_duration_seconds`, `post_publish_corrections_count`.
- **Versionnage config** : chaque modification via l'admin incrémente `config_version` et trace qui a modifié quel barème et quand.

---

## 6. Points ouverts & décisions attendues

| Sujet | Priorité | Porteur |
|---|---|---|
| Brief complet Onboarding (packs offerts, 1er Top 5 guidé, alternative à `first_tape`/`day_one`) | 🟠 **P1 (avant Sprint 5)** | **Claude Code** → **Thibaut** |
| Catalogue final des Quêtes jour/semaine & Succès + libellés ouverts M§1.1 (routine, vitrine) | 🟠 **P1 (avant Sprint 5)** | **Claude Code** → **Thibaut** |
| Remise à niveau éventuelle des sources d'XP / Battle pass | 🟡 **P2** | **Claude Code** |

---

## 7. Définition de fini (DoD)

- **Sprint 2 (Playtest ready)** : 100 % des barèmes sont éditables en admin sans livrer de code, et Thibaut voit dès la 1re semaine ses métriques `M§20`, son temps de saisie hebdo et le nombre de corrections post-publication.
- **Sprint 5 (Ouverture)** : un nouveau joueur invité termine l'onboarding en ≤ 3 min 30 avec un 1er Top 5 composé, les quêtes/vitrine/partage/parrainage tournent au lexique français §1.1 sans mention Shorts.
