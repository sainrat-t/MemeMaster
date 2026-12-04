# Documentation fonctionnelle — EPICs du pivot **filmarena**

> **Statut :** Mis à jour le **4 décembre 2026** pour intégrer la **Phase manuelle des playtests** (`M§2.5`) et le **lexique officiel en français** (`M§1.1`). Prêt pour relecture par Thibaut avant `GO`.
> **Sources de vérité :**
> - Game Design, lexique & barèmes : [`docs/MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (`M§`, mis à jour le 04/12/2026)
> - Cahier des charges V1 : [`docs/SPEC_V1.md`](../SPEC_V1.md) (`SPEC §`)
> - Plan de pivot technique : [`design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md`](../../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md)
> - Modèle mathématique de référence : [`design/pivot-boxoffice/NOTE_PIVOT_GAME_DESIGN.md`](../../design/pivot-boxoffice/NOTE_PIVOT_GAME_DESIGN.md) & [`model.mjs`](../../design/pivot-boxoffice/model.mjs)
> - Gouvernance agents : [`GEMINI.md`](../../GEMINI.md)

---

## 1. Règles d'attribution entre agents (`GEMINI.md`)

Ce découpage permet d'attribuer chaque User Story / livrable au bon agent sans ambiguïté ni chevauchement :

| Rôle | Agent | Périmètre strict |
|---|---|---|
| **Product Owner & Arbitre** | **Thibaut** | Fourniture de la clé TMDB, alimentation manuelle du pool (40–60 films) et saisie hebdo pendant les playtests, arbitrage des points ouverts, validation des maquettes, revue juridique, `GO` par sprint. |
| **Game Design & UX-UI** | **Claude Code** | Règles du jeu, lexique, équilibrage, modèles chiffrés, mise à jour de [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) et [`SPEC_V1.md`](../SPEC_V1.md), wireframes, maquettes haute fidélité, briefs d'intégration, textes et parcours UX/onboarding/quêtes. **N'écrit pas le code applicatif.** |
| **Lead Tech, 3D & Full-Stack** | **Google Antigravity** | Architecture, schéma DB & migrations réversibles, import TMDB + back-office pool (Phase 1) puis pipeline auto (Phase 2), backend FastAPI, moteur de tirage & moteur de score (`entrees` + `seances`), scène 3D & shaders, Case Opening, intégration Front React/Vite. **N'invente aucune règle de Game Design ni d'UX-UI absente des briefs.** |

> **Rappel lexique (`M§1.1` ✅ 03/12)** : **filmarena** · Cassette · Coque · Boîtier · Jaquette · Sticker bonus / Sticker décoratif · Exemplaire / Doublon · Pack · Vidéothèque · Rayons · Bobines · Mon Top 5 (*Mon Top 5 en salle* / *Mon prochain Top 5*) · Verrouiller · Jetons × Multi · Combo · Recycler · Échange · Cinéma · `ARCHIVED` · `EN SALLE MERCREDI PROCHAIN`. Les identifiants techniques du code (`tape`, `caddy`, `booster`, `shards`…) peuvent rester tels quels.

---

## 2. Carte complète des 10 EPICs

| ID | EPIC | Lots pivot | Statut au 04/12 | Agents | Dépendances | Fiche |
|---|---|---|---|---|---|---|
| **EPIC-00** | Socle, sauvegarde `shorts-final`, archivage Shorts & hygiène Git | Lot 0 + delta 02/12 | 🟡 **Presque fini** (reste retrait *fil rouge* + commit propre) | Antigravity | — | [EPIC-00](./EPIC-00-sauvegarde-archivage-hygiene.md) |
| **EPIC-01** | Pool de films : **Phase 1 manuelle** (40–60 films, TMDB) puis **Phase 2 auto** (~200 films) | Lot 1 (en 2 phases) | ⏳ **Débloqué pour Phase 1** (seule clé TMDB requise ; Phase 2 après playtests) | Thibaut · Claude Code · Antigravity | EPIC-00 | [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md) |
| **EPIC-02** | Cassettes 3D (Piste D), boîtiers par paliers & 21 stickers bonus | Lot 2 (visuel + modèle) | 🟡 **En cours** (3D/21 stickers livrés ; DB paliers & params à faire) | Claude Code · Antigravity | EPIC-00 | [EPIC-02](./EPIC-02-cartes-3d-cases-stickers.md) |
| **EPIC-03** | Packs, algorithme de tirage serveur (40–60 & 200 films) & Reveal Impact | Lot 2 (moteur + UI) | ⏳ **À faire** (Sprint 1) | Thibaut · Claude Code · Antigravity | EPIC-01 (Ph.1), EPIC-02 | [EPIC-03](./EPIC-03-boosters-tirage-reveal.md) |
| **EPIC-04** | Mon Top 5, verrouillage mardi 17h00 & moteur de score (`entrees` & `seances`) | Lot 3 (cœur de jeu) | ⏳ **À faire** (Sprint 2) | Antigravity · Claude Code | EPIC-01 (Ph.1), EPIC-02, EPIC-03 | [EPIC-04](./EPIC-04-affiche-lock-score-balatro.md) |
| **EPIC-05** | Tape Report (publication manuelle validée, puis auto 15h00) & restitution juicy | Lot 3 (restitution) | ⏳ **À faire** (socle Sprint 2 · anim définitive Sprint 3) | Thibaut · Claude Code · Antigravity | EPIC-04 | [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md) |
| **EPIC-06** | Refonte Front : shell 5 onglets, maquettes & intégration écrans | Lot F | 🔴 **Bloqué validation wireframes v2 + `PLAN_FRONT.md`** (ne bloque pas le 1er playtest) | Thibaut · Claude Code · Antigravity | EPIC-00, EPIC-02 | [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md) |
| **EPIC-07** | Social (**Cinéma**) : Box-Office Hebdo, Hall of Fame & Ciné-Clubs | Lots 4 & 5 | ⏳ **À faire** (Sprint 4 · format Ciné-Club à trancher) | Thibaut · Claude Code · Antigravity | EPIC-04, EPIC-05, EPIC-06 | [EPIC-07](./EPIC-07-social-classements-cineclubs.md) |
| **EPIC-08** | Échanges 1v1 sur exemplaire, économie Bobines, craft & recyclage | Lot 6 | ⏳ **À faire** (Sprint 4) | Claude Code · Antigravity | EPIC-02, EPIC-04, EPIC-05 | [EPIC-08](./EPIC-08-echanges-economie-craft-recyclage.md) |
| **EPIC-09** | Onboarding, quêtes, vitrine, partage, parrainage & instrumentation playtests | Lot 7 + SPEC §5.5/§5.7 | ⏳ **Instrumentation Sprint 2** · Reste Sprint 5 | Claude Code · Antigravity | EPIC-01 à EPIC-08 | [EPIC-09](./EPIC-09-onboarding-quetes-vitrine-playtests.md) |

---

## 3. Synthèse des décisions à arbitrer

> **Déjà tranchés les 03–04/12 :** langue de l'app = **français** (sauf termes anglais du `M§1.1`), nom temporaire **filmarena**, **Mon Top 5**, étiquette orange avant-sortie permanente (sans `REPORTÉ`), et **Phase manuelle des playtests** (`M§2.5`).

### 🔴 Bloquant dès maintenant (pour lancer le 1er playtest)

| Sujet | Ce qui est bloqué | Porteur | EPIC |
|---|---|---|---|
| **Clé API TMDB** dans `.env` (clé `MDBList` optionnelle) | Import automatique des traits figés de la Phase 1 manuelle | **Thibaut** | [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md) |
| **Cas limites du pool manuel 40–60 films** : (1) God Pack si < 5 `Epic+` actifs, (2) descente de niveau sur anti-doublon, (3) slot nouveauté si semaine 0 sans film à venir, (4) pity Mythic/Iconic si rareté absente, (5) quotas M§3.2 sur vague < 20, (6) repli `marquee_cameo` avant le 1er Top 20 saisi, (7) saisie optionnelle `S-1` au démarrage (`prolongation` / `echo`) | Règles exactes du tirage & de la 1re semaine sans improvisation côté code | **Thibaut** + **Claude Code** | [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md), [EPIC-03](./EPIC-03-boosters-tirage-reveal.md) |
| **Recalcul post-correction sur montée de rareté erronée** : si un rang corrigé redescend hors Top 20 après publication, conserve-t-on « ne rétrograde jamais » ou annule-t-on la montée ? | Logique exacte de `E5-S3` | **Thibaut** + **Claude Code** | [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md) |

### 🟠 Bloquant avant la refonte Front (Sprint 3) et les Sprints 4–5

| Sujet | Horizon | Porteur | EPIC |
|---|---|---|---|
| **Verdict sur les wireframes v2** (`design/app-boxoffice/`), noms définitifs des 5 onglets (`ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI`) & emplacement d'*Échange* | Avant Sprint 3 | **Thibaut** | [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md) |
| **Validation de `PLAN_FRONT.md`** & maquettes haute fidélité (dont Tape Report juicy) | Avant Sprint 3 | **Thibaut** + **Claude Code** | [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md), [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md) |
| **Seuils Walkout valeur de jeu**, confirmation **montée de rareté / `UPGRADED`**, moment d'injection nouveautés (mardi 17h01 vs mercredi 15h00) | Avant Sprints 2–3 | **Thibaut** + **Claude Code** | [EPIC-03](./EPIC-03-boosters-tirage-reveal.md), [EPIC-05](./EPIC-05-tape-report-hebdomadaire.md) |
| **Format des Ciné-Clubs** (duels 1v1 vs cumul 6/8) & définition de **Plus Gros Braquage** | Avant Sprint 4 | **Thibaut** + **Claude Code** | [EPIC-07](./EPIC-07-social-classements-cineclubs.md) |
| **Recalibrage `econModel.js`** (recyclage ~40 % vs 51 %, bonus 1re BA) | Avant Sprint 4 | **Claude Code** → **Thibaut** | [EPIC-08](./EPIC-08-echanges-economie-craft-recyclage.md) |
| **Briefs Onboarding & Quêtes / Succès** (+ libellés ouverts M§1.1 : routine, vitrine) | Avant Sprint 5 | **Claude Code** → **Thibaut** | [EPIC-09](./EPIC-09-onboarding-quetes-vitrine-playtests.md) |

### 🔵 P0 — Avant l'automatisation (Phase 2 post-playtests)

| Sujet | Ce qui est bloqué | Porteur | EPIC |
|---|---|---|---|
| **Source du Top 20 hebdo FR sans CBO** + plan B (rang par séances) | Passage Phase 2 automatique | **Antigravity** (`RAPPORT_DONNEES_P0.md`) → **Thibaut** | [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md) |
| **Couverture `api-cinema.com` sur les petites salles** | Fiabilité du seuil `< 80 séances` | **Antigravity** (`RAPPORT_DONNEES_P0.md`) | [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md) |
| **Critères exacts du filtre « non-films »** & formule du **signal d'attente** (YouTube + TMDB) | Ingestion automatique hebdo (~200 films) | **Antigravity** + **Claude Code** → **Thibaut** | [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md) |

### ⚖️ P0 — Avant lancement public

| Sujet | Ce qui est bloqué | Porteur | EPIC |
|---|---|---|---|
| **Revue juridique licence TMDB (usage commercial) & droits des affiches** | Ouverture publique / monétisation (ne bloque pas les playtests privés) | **Thibaut** (juriste) | [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md) |

### 🟡 P2 — Finitions reportables

- Comportement / formulation de `echo` en semaine 1 (`M§20`).
- Rayons de la Vidéothèque par statut (`MERCREDI PROCHAIN · EN SALLE · ARCHIVES`).
- Packs thématiques (par genre ou origine à 320 Bobines), avenir des Box Sets dormants (`/box/:slug`), mentions « caméscope » hors lecteur de bande-annonce.

---

## 4. Nouvelle carte des Sprints (1er playtest juste après le Sprint 2)

Objectif : **jouer une vraie première semaine complète dès la fin du Sprint 2** (en mode manuel sur 40–60 films, même sans l'animation définitive du Tape Report ni le nouveau shell final), mesurer le plaisir de jeu `Jetons × Multi` et la charge de saisie, puis enchaîner sur le shell final, le social, l'économie, l'onboarding et enfin l'automatisation ciblée.

| Sprint | Objectif | Contenu & EPICs | Agents |
|---|---|---|---|
| **Sprint 0** *(2–3 j)* | **Clôture hygiène & préparation** | • Solder [EPIC-00](./EPIC-00-sauvegarde-archivage-hygiene.md) (retrait *fil rouge*, commit propre)<br>• Livrer `PLAN_FRONT.md` ([EPIC-06](./EPIC-06-nouveau-front-shell-ux.md) `E6-S2`)<br>• Fournir la **clé TMDB** + trancher les cas limites du pool 40–60 films | **Antigravity** (EPIC-00, `PLAN_FRONT.md`) · **Thibaut** (clé TMDB, arbitrages) · **Claude Code** (cas limites pool 40–60) |
| **Sprint 1** *(~1 sem.)* | **Pool manuel + Packs & Reveal** | • **[EPIC-01 Phase 1](./EPIC-01-pool-films-pipeline-donnees.md)** : schéma unifié, import TMDB (traits figés auto), back-office/CSV de saisie (40–60 films, rareté, salles S1, Score Critique, mercredi entrées/rang/salles, journal d'audit)<br>• **[EPIC-02](./EPIC-02-cartes-3d-cases-stickers.md)** (`E2-S5`/`S6`) : DB `case_tiers`/`case_finishes`, params stickers, règles dynamiques `entrees`/`seances`<br>• **[EPIC-03](./EPIC-03-boosters-tirage-reveal.md)** : tirage 8 étapes validé sur 40–60 films (10k sims), cadence 12h, Reveal **Impact** | **Antigravity** (dev) · **Thibaut** (1er import de 40–60 films en fin de sprint) |
| **Sprint 2** *(~1 sem.)* | **Boucle hebdo jouable (Mon Top 5, Verrouillage, Score, Tape Report playtest)** | • **[EPIC-04](./EPIC-04-affiche-lock-score-balatro.md)** : double Top 5, combos en direct sans aide, verrouillage mardi 17h00 + gel + reconduction, étanchéité, moteur de score (`entrees` + `seances`, tests `model.mjs`), UI fonctionnelle `/lab`<br>• **[EPIC-05](./EPIC-05-tape-report-hebdomadaire.md)** (`E5-S1` à `S4`) : publication manuelle validée par Thibaut (15h00 visé), montées sur rang saisi, archivages, recalcul post-correction + notif, récap détaillé playtest<br>• **[EPIC-09](./EPIC-09-onboarding-quetes-vitrine-playtests.md)** (`E9-S1`) : 100 % `game_configs` + dashboard métriques `M§20`, **temps de saisie Thibaut** et **corrections post-publication** | **Antigravity** (dev) · **Claude Code** (en parallèle : maquettes HF shell & Tape Report juicy) |
| **🎬 JALON — PLAYTEST #1** *(semaine réelle)* | **Première vraie semaine cinéma** | **Thibaut alimente le pool (40–60 films), les joueurs ouvrent des packs, composent Mon prochain Top 5 avant mardi 17h00, Thibaut saisit le box-office mercredi et publie le Tape Report.** On mesure le fun `Jetons × Multi`, les paliers d'entrées et le temps de saisie hebdo. | **Thibaut** + playtesteurs · **Claude Code** (ajustement barèmes dans `game_configs`) |
| **Sprint 3** *(~1–2 sem.)* | **Nouveau Shell 5 onglets & Tape Report Juicy** | • **[EPIC-06](./EPIC-06-nouveau-front-shell-ux.md)** : nouveau `AppShell` (`ACCUEIL · TOP 5 · VIDÉOTHÈQUE · CINÉMA · MOI`), couche `api/`, branchement 3D/Vidéothèque/magnétoscope-télé, archivage ancien shell<br>• **[EPIC-05](./EPIC-05-tape-report-hebdomadaire.md)** (`E5-S6`) : séquence animée cinéma définitive (tickets, marquise, pellicule brûlée, `SKIP ALL`) | **Antigravity** (intégration) · **Claude Code** (revue fidélité maquettes) |
| **Sprint 4** *(~1–2 sem.)* | **Social (Cinéma) & Économie exemplaire** | • **[EPIC-07](./EPIC-07-social-classements-cineclubs.md)** : Box-Office Hebdo (percentiles hors reconduites), Hall of Fame hebdo, Ciné-Clubs (4–20 membres, saison 8 sem.)<br>• **[EPIC-08](./EPIC-08-echanges-economie-craft-recyclage.md)** : échanges 1v1 sur exemplaire + gel verrouillage + annulation sur montée, craft `EN SALLE`, recyclage `ARCHIVED` normal | **Antigravity** (dev) · **Claude Code** (en amont : `Plus Gros Braquage`, `econModel.js`) |
| **Sprint 5** *(~1 sem.)* | **Onboarding, Quêtes, Vitrine & Partage** | • **[EPIC-09](./EPIC-09-onboarding-quetes-vitrine-playtests.md)** (`E9-S4` à `S6`) : nouvel onboarding ≤ 3 min 30 avec 1er Top 5 guidé, quêtes & succès cinéma, vitrine `/@pseudo` post-17h01, image de partage Tape Report, parrainage | **Antigravity** (dev) · **Claude Code** (en amont : briefs & maquettes Onboarding / Quêtes) |
| **Sprint 6** *(Post-playtests)* | **Automatisation du pool (EPIC-01 Phase 2)** | • **[EPIC-01 Phase 2](./EPIC-01-pool-films-pipeline-donnees.md)** (`E1-A1` à `A4`) + **[EPIC-05](./EPIC-05-tape-report-hebdomadaire.md)** (`E5-S7`) : `RAPPORT_DONNEES_P0.md`, ingestion auto ~200 films + filtre non-films + signal d'attente, relevé quotidien `api-cinema.com`, bascule `weekly_metric = "seances"` et publication auto mercredi 15h00 — **priorisé selon le temps de saisie & corrections mesurés pendant les playtests** | **Antigravity** (rapport & pipeline) · **Thibaut** (arbitrages P0 + revue juridique avant ouverture publique) |
