# EPIC-03 — Packs, algorithme de tirage serveur & Reveal Impact

| Champ | Valeur |
|---|---|
| **Statut** | ⏳ **À faire** (Sprint 1 — compatible pool réduit **40–60 films** de la phase manuelle) |
| **Lots du pivot** | Lot 2 (moteur de tirage, cadence, Reveal) |
| **Références** | [`SPEC_V1.md`](../SPEC_V1.md) (§3.1, §3.2, §3.3) · [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§0.3, §1.1, §2.5, §3.4, §6, §7) · [`PROMPT_ANTIGRAVITY_PIVOT.md`](../../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md) (Lot 2) |
| **Agents impliqués** | **Claude Code** (validation des cas limites sur pool 40–60 films, critères Walkout valeur de jeu) · **Thibaut** (arbitrage cas limites pool réduit) · **Antigravity** (moteur de tirage atomique, journal reproductible, simulation 10k sur pool 40–60 et 200, Reveal Impact & Walkout) |
| **Dépendances** | Amont : [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md), [EPIC-02](./EPIC-02-cartes-3d-cases-stickers.md) · Aval : [EPIC-04](./EPIC-04-affiche-lock-score-balatro.md), [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md), [EPIC-09](./EPIC-09-onboarding-quetes-vitrine-playtests.md) |

---

## 1. Objectif fonctionnel & valeur joueur

Rendre l'ouverture (`OPEN`) de chaque **pack** cinéma **excitante, lisible et mathématiquement intègre** aussi bien sur le **pool manuel de 40 à 60 films** que sur le futur pool de 200 films : 5 cassettes droppables dont un slot nouveauté, une pondération tête de gondole, des boîtiers et stickers bonus indépendants de la rareté, une traçabilité parfaite des tirages, et un **Reveal qui explique clairement l'impact en jeu** de chaque boîtier et sticker sans jamais suggérer d'alignement.

---

## 2. Périmètre IN / OUT

| IN | OUT |
|---|---|
| Cadence : 2 packs gratuits/jour (1 / 12h, stock max 2), routine du jour (250 Bobines), achat en Bobines illimité | Packs thématiques par genre/origine à 320 Bobines (hors V1 sauf décision ultérieure) |
| Algorithme de tirage serveur complet en 8 étapes (`SPEC §3.2`), **testé et robuste sur un pool de 40 à 60 films** | Algorithme de recommandation / tri de films (interdit par M§0.3) |
| Pioche dynamique du paramètre pour `marquee_cameo` (acteur du **Top 20 saisi** en phase manuelle / Top 20 actif en phase auto) et `cyanotype_auteur` (réalisateur) | Comparaison « meilleur boîtier possédé » au Reveal (supprimée) |
| Journal d'ouverture reproductible (seed + snapshot des probabilités/résultats) | Séquence du Tape Report (traitée dans [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md)) |
| Reveal 3 étapes avec catégorie **Impact** séparée des infos **Film**, données actuelles sur les Paris, Walkout élargi à la valeur de jeu | |
| Script/test de simulation de 10 000 tirages (sur pool 40–60 films ET sur pool 200 films) | |

---

## 3. Règles métier & expérience

- **Cadence packs (M§6.1)** : 5 cassettes/pack ; 1 gratuit toutes les 12h (stock max 2) ; 0 plafond sur l'achat en Bobines (250 Bobines).
- **Ordre impératif du tirage serveur (SPEC §3.2)** :
  1. **Type de pack** : God Pack (`0,15 %`) ou standard.
  2. **Slot nouveauté** : 1 cassette sur 5 tirée parmi les films `EN SALLE MERCREDI PROCHAIN`.
  3. **Rareté + Pity** : Common `52 %`, Uncommon `28 %`, Rare `12 %`, Epic `5,5 %`, Legendary `1,8 %`, Mythic `0,55 %`, Iconic `0,15 %`. Pity `30` (Epic+), `80` (Legendary+), `200` (Mythic+), `500` (Iconic) — réinitialisée dès tirage du niveau. Si aucun film droppable n'existe dans la rareté tirée, **descente d'un niveau**.
  4. **Film dans la rareté** : pondéré par la **tête de gondole** (`EN SALLE MERCREDI PROCHAIN` & `S1` ×3, `S2–S3` ×2, le reste ×1). Seuls `EN SALLE MERCREDI PROCHAIN` et `EN SALLE` sont droppables.
  5. **Pas de doublon de film** dans un même pack.
  6. **Boîtier** tiré indépendamment de la rareté, selon les paliers et fenêtres actives.
  7. **Stickers bonus** : chaque sticker actif tiré indépendamment (densité totale `10 %`, max 3, sans doublon sur un boîtier) + pioche du paramètre pour `marquee_cameo` (**acteur dans le Top 20 saisi** en phase manuelle) et `cyanotype_auteur`.
  8. **Transaction atomique** : débit Bobines / stock gratuit, création exemplaires (avec `pulled_before_release`), écriture du journal d'ouverture.
- **Vigilance spécifique au pool manuel de 40 à 60 films (⚠️ cas limites à trancher — ne pas modifier les règles sans accord)** :
  - **Anti-doublon + rareté peu peuplée** : avec 40–60 films, une rareté haute (`Legendary`, `Epic`, voire `Rare` parmi les nouveautés) peut ne compter qu'1 à 3 films. Si deux slots du même pack tirent la même rareté et qu'il n'y a plus de film non déjà tiré dans ce pack, faut-il appliquer la règle de descente d'un niveau ?
  - **God Pack (`5 Epic+` sans doublon)** : si le pool actif de 40–60 films contient **moins de 5 films `Epic+` au total**, impossible de satisfaire simultanément « 5 Epic+ » et « sans doublon dans le pack ». Il faut soit garantir **≥ 5 films `Epic+`** dans le pool manuel de 40–60 films, soit définir le repli.
  - **Slot nouveauté si 0 nouveauté présente** (ex. amorçage semaine 0 avant les premières sorties du mercredi suivant) : repli sur `EN SALLE` ou blocage d'ouverture ?
  - **Pity `Mythic` (200) / `Iconic` (500) quand la rareté est absente du pool** : si la descente d'un niveau délivre une `Legendary` à la place, la pity `Mythic`/`Iconic` est-elle réinitialisée ou conservée armée ?
  - **Tête de gondole ×3 + slot nouveauté sur 40–60 films** : la vitesse de complétion sera plus élevée que sur 200 films (à observer en playtest, sans changer la règle d'avance).
- **Reveal & Walkout (M§0.3, M§7)** :
  - La plus rare toujours révélée en dernier ; ordre par cassette : `cassette → boîtier → stickers bonus`.
  - Walkout déclenché dès **Legendary+** **ET** sur **valeur de jeu élevée** (ex. Common avec Gold/Glitch ou multi-stickers — seuils configurables).
  - Catégorie **Impact** distincte de **Film** : chaque boîtier et sticker bonus affiche sa ligne de règle chiffrée (`+0,4 multi sur tout ton Top 5`), et pour un **Pari** la donnée actuelle quand elle existe (`Score Critique actuel : 81`).
  - **Zéro suggestion d'alignement** ni lien avec la collection (seul le compteur `×N` jaune des doublons reste affiché).

---

## 4. User Stories & livrables

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E3-S1** | Valider les 4 cas limites de tirage sur pool réduit **40–60 films** (God Pack < 5 Epic+, descente de niveau sur anti-doublon, slot nouveauté si 0 nouveauté, comportement pity Mythic/Iconic si rareté absente) | **Thibaut** + **Claude Code** | 🟠 **Avant implémentation E3-S2** | Règles exactes tranchées sans improvisation côté code. |
| **E3-S2** | Refondre `booster_service.py` selon les 8 étapes exactes de `SPEC §3.2` (God Pack, slot nouveauté, pity + descente de niveau, tête de gondole, anti-doublon, boîtier indépendant, stickers bonus + pioche `marquee_cameo` dans le Top 20 saisi) | **Antigravity** | ⏳ **À faire (Sprint 1)** | Respect strict de l'ordre ; fonctionne sans erreur sur un pool de 40–60 films comme sur 200 films. |
| **E3-S3** | Adapter la cadence gratuite (1 pack / 12h, plafond stock 2 au lieu du check-in 4h) et s'assurer de l'absence de plafond sur achat en Bobines | **Antigravity** | ⏳ **À faire (Sprint 1)** | L'API renvoie le timer exact du prochain pack gratuit et le stock courant (0/1/2). |
| **E3-S4** | Journal d'ouverture reproductible (`booster_open_logs` : seed RNG, version config, résultats détaillés) + script d'audit statistique sur 10 000 tirages (pool 40–60 films & pool 200 films) | **Antigravity** | ⏳ **À faire (Sprint 1)** | Exécuter le simulateur 10 000 packs prouve l'alignement des taux observés avec la configuration et l'absence de crash ou boucle infinie sur 40–60 films. |
| **E3-S5** | Définir les critères exacts du **Walkout sur valeur de jeu** (quels boîtiers / combinaisons stickers déclenchent le Walkout sous Legendary) | **Claude Code** + **Thibaut** | ⏳ **À faire** | Seuils documentés dans `MANIFESTE_GAME_DESIGN.md` §7 et paramétrables dans `game_configs`. |
| **E3-S6** | Adapter `OpenBoosterPage.tsx` & `WalkoutOverlay.tsx` : bloc **Impact** structuré (boîtier + chaque sticker bonus + donnée actuelle des Paris), compteur `×N`, Walkout valeur de jeu, zéro suggestion, lexique français | **Antigravity** | ⏳ **À faire (Sprint 1)** | Respect des maquettes et du principe M§0.3 #3 & #5 ; la pastille sticker monte 0,6s après la pose 3D. |

---

## 5. Exigences techniques, données & configurabilité

- **Dans `game_configs` (sans livrer de code)** :
  - Cadence gratuite (`cooldown_hours: 12`, `max_free_stock: 2`), prix du pack (`250` Bobines), taille (`5`).
  - Taux God Pack (`0.0015`), table des raretés, seuils de pity (`30/80/200/500`), activation/ratio du slot nouveauté (`1/5`), poids tête de gondole (`3 / 2 / 1`).
  - Critères du Walkout par valeur de jeu (palier de boîtier min, nombre de stickers min).
- **Atomicité & Concurrence** : verrou pessimiste sur la ligne joueur / stock packs pour empêcher toute double ouverture parallèle.

---

## 6. Points ouverts & décisions attendues

| Sujet | Priorité | Porteur |
|---|---|---|
| **Cas limites pool 40–60 films** : (1) God Pack si < 5 Epic+ actifs ; (2) descente de niveau après exclusion anti-doublon ; (3) slot nouveauté si semaine 0 sans film `EN SALLE MERCREDI PROCHAIN` ; (4) pity Mythic/Iconic réinitialisée ou conservée si descente faute de film | 🟠 **P1 (avant Sprint 1)** | **Thibaut** + **Claude Code** |
| Seuils exacts du **Walkout sur valeur de jeu** (ex. Gold/Glitch ou 2+ stickers sur Common–Epic ?) | 🟠 **P1** | **Claude Code** + **Thibaut** |
| Repli de `marquee_cameo` si aucun Top 20 n'a encore été saisi avant la toute première semaine de playtest (saisir un Top 20 initial de la semaine N-1 ou piocher dans le casting des films actifs ?) | 🟠 **P1 (avant Sprint 1)** | **Thibaut** + **Claude Code** |
| Sort des packs thématiques par genre/origine (hors V1 ou V1.1 ?) | 🟡 **P2** | **Thibaut** |

---

## 7. Définition de fini (DoD)

- Un joueur reçoit ses packs gratuits toutes les 12h (max 2) et peut en acheter en Bobines sans plafond.
- Les 10 000 tirages simulés prouvent que raretés, boîtiers, stickers bonus, tête de gondole, anti-doublon et slot nouveauté tiennent parfaitement sur un pool de **40 à 60 films** comme sur 200 films.
- `marquee_cameo` pioche son acteur dans le Top 20 saisi.
- L'écran de Reveal sépare clairement **Impact** et **Film** et permet d'auditer tout tirage depuis le journal serveur.
