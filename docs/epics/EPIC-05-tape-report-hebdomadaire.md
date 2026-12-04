# EPIC-05 — Tape Report & restitution juicy cinéma

| Champ | Valeur |
|---|---|
| **Statut** | ⏳ **À faire** (socle publication manuelle + vue récap fonctionnelle en **Sprint 2** pour le 1er playtest ; séquence animée Balatro définitive & publication auto 15h00 ensuite) |
| **Lots du pivot** | Lot 3 (publication, montées de rareté, archivages, expérience Balatro) |
| **Références** | [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§0.3, §1.1, §2.5, §3.3, §14, §15) · [`SPEC_V1.md`](../SPEC_V1.md) (§2.3, §3.5, §3.7, §5.2, §5.4) · [`PROMPT_ANTIGRAVITY_TAPE_REPORT.md`](../../design/tape-report/PROMPT_ANTIGRAVITY_TAPE_REPORT.md) |
| **Agents impliqués** | **Thibaut** (validation manuelle du mercredi en Phase 1, confirmation `UPGRADED`) · **Claude Code** (maquettes haute fidélité du Tape Report Balatro cinéma, seuils de montée de rareté) · **Antigravity** (pré-calcul, publication sur validation Thibaut puis auto 15h00, recalcul, montées `UPGRADED`, archivages `DERNIÈRE SÉANCE`, push, séquence front) |
| **Dépendances** | Amont : [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md), [EPIC-04](./EPIC-04-affiche-lock-score-balatro.md) · Aval : [EPIC-07](./EPIC-07-social-classements-cineclubs.md), [EPIC-08](./EPIC-08-echanges-economie-craft-recyclage.md) |

---

## 1. Objectif fonctionnel & valeur joueur

Faire du **Tape Report** le grand rendez-vous hebdomadaire : une publication atomique **déclenchée par Thibaut après validation de la saisie du mercredi en Phase 1** (heure visée : **15h00** ; automatique à 15h00 en Phase 2), une étanchéité parfaite avant validation, une restitution **ultra juicy façon *Balatro* dans le thème cinéma/vidéoclub**, la gestion des montées de rareté (`UPGRADED — was X`) sur le rang saisi et des archivages (`DERNIÈRE SÉANCE`), et un recalcul propre en cas de correction.

---

## 2. Périmètre IN / OUT

| IN | OUT |
|---|---|
| **Phase 1 (manuelle, Sprint 2)** : pré-calcul en brouillon dès saisie, **publication atomique déclenchée par Thibaut** une fois la saisie du mercredi validée (15h00 visé) | Logique pure de calcul de score (portée par [EPIC-04](./EPIC-04-affiche-lock-score-balatro.md)) |
| **Phase 2 (automatique)** : bascule en publication planifiée automatique mercredi 15h00 (`Europe/Paris`) | Calcul des classements Ciné-Club complets (porté par [EPIC-07](./EPIC-07-social-classements-cineclubs.md), intégré ici à l'étape Duel) |
| Étanchéité totale avant validation/publication : rien ne fuit, le joueur voit l'état d'attente habituel du Tape Report | Image partagée sociale PNG (portée par [EPIC-09](./EPIC-09-onboarding-quetes-vitrine-playtests.md)) |
| Montées de rareté (Top 20 → Rare, Top 10 → Epic, Top 3 → Legendary) **lisant le rang saisi** + sticker décoratif `UPGRADED — was X` + annulation des offres d'échange ouvertes | |
| Archivage des films marqués `ARCHIVED` (`DERNIÈRE SÉANCE {date}`, stats de carrière sur la jaquette) | |
| **Recalcul après correction d'une saisie** : scores, classements, montées de rareté + message aux joueurs concernés | |
| **Sprint 2** : écran Tape Report fonctionnel + détail ligne par ligne (suffisant pour le 1er playtest) · **Sprint 3** : séquence animée définitive (`Jetons`, `Multi`, `Score`, `Duel`, `Classement`, `Ta collection`), `SKIP ALL`, mode rapide | |

---

## 3. Règles métier & expérience

- **Déclenchement & étanchéité (M§2.5 ✅ 04/12, M§15)** :
  - **En Phase 1 (manuelle)** : tant que Thibaut n'a pas cliqué « Valider & Publier le Tape Report » dans le back-office, la saisie reste en `staged` et **rien n'est publié ni exposé par l'API**. Le joueur voit l'écran d'attente habituel du Tape Report (heure visée : 15h00).
  - **En Phase 2 (automatique)** : le batch pré-calcule avant 15h et publie atomiquement à **15h00** (`Europe/Paris`).
  - La publication libère atomiquement le gel des 5 cassettes de *Mon Top 5 en salle*.
- **Montées de rareté & archivages** :
  - Les montées de rareté lisent le **rang saisi** (Phase 1) ou le rang Top 20 auto (Phase 2). Une cassette ne rétrograde jamais.
  - Les offres d'échange ouvertes contenant un film qui monte sont annulées et les deux joueurs sont prévenus.
  - Un film qui passe `ARCHIVED` pose le sticker décoratif `DERNIÈRE SÉANCE {date}` sur chaque exemplaire et fige ses stats de carrière sur la jaquette.
- **Correction après publication** :
  - Si Thibaut corrige une saisie après publication ([EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md)), le recalcul met à jour **scores, classements et montées de rareté**, trace le delta dans le journal d'audit et envoie un **message aux joueurs concernés** (note : une montée de rareté déjà appliquée par erreur demande une règle explicite si jamais une correction fait redescendre un rang — voir §6).
- **Une seule notification push (M§15)** à la publication : résumé score + résultat duel (ex. *« Ton Top 5 : 8 420. Victoire contre @Léa. »*). Lancement automatique à la première ouverture après publication.
- **Séquence en temps nommés et séparés (M§0.3 #4 & #5, M§15)** :
  1. **Jetons** : film par film, ticket de caisse imprimé (entrées/séances + Top 20) + résolution des Paris & `echo`, compteur de billetterie à rouleaux.
  2. **Multi** : lettres de marquise qui s'allument une à une pour chaque combo, boîtier et sticker bonus ; `×multi` en dernier avec tremblement d'écran.
  3. **Score** : choc `JETONS × MULTI`, pellicule qui brûle (flammes type *Balatro*) sur record personnel ou victoire en duel.
  4. **Duel** de Ciné-Club (si applicable).
  5. **Classement** (percentile Box-Office Hebdo).
  6. **Ta collection** : montées de rareté (animation *RE-RECORD*, sticker décoratif `UPGRADED — was X`) puis archivages (curseur sur *SAVE*, sticker décoratif `DERNIÈRE SÉANCE {date}`).
  7. *(Conditionnel config)* Nouveautés S+1 si elles arrivent au Tape Report plutôt qu'au verrouillage.
- **Auditabilité** : le joueur peut rouvrir à tout moment le **détail ligne par ligne** de son score et la version du barème utilisée.

---

## 4. User Stories & livrables

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E5-S1** | Pipeline backend Tape Report **Phase 1 (publication manuelle validée par Thibaut)** : prévisualisation admin (`staged`), bouton « Valider & Publier » (15h00 visé), dégel atomique des cassettes, étanchéité complète avant validation, push unique | **Antigravity** | ⏳ **À faire (Sprint 2)** | Rien ne fuit tant que la saisie n'est pas validée ; le joueur voit l'état d'attente habituel ; exécution idempotente (pas de double push ni double récompense). |
| **E5-S2** | Effets collection au Tape Report : montées de rareté sur le **rang saisi** (sticker décoratif `UPGRADED — was X`, annulation des offres d'échange ouvertes + notif), archivages (`DERNIÈRE SÉANCE {date}` + stats de carrière sur jaquette) | **Antigravity** | ⏳ **À faire (Sprint 2)** | Une cassette ne rétrograde jamais ; offres impactées annulées ; jaquette archivée complète. |
| **E5-S3** | **Recalcul post-correction** : relance complète (scores, classements, montées de rareté) depuis les snapshots `lineup_slots`, audit du delta et **message envoyé aux joueurs concernés** | **Antigravity** | ⏳ **À faire (Sprint 2)** | Rejouable proprement après une erreur de saisie du mercredi ; incrémente le compteur de corrections ([EPIC-09](./EPIC-09-onboarding-quetes-vitrine-playtests.md)). |
| **E5-S4** | Écran Tape Report **fonctionnel de playtest** (résultat détaillé ligne par ligne, Jetons / Multi / Score, montées, archivages) sous `/lab` ou `/tape-report` — **suffisant pour lancer le 1er playtest sans attendre l'animation définitive** | **Antigravity** | ⏳ **À faire (Sprint 2)** | Le playtesteur lit clairement ses jetons, combos, boîtiers, stickers, score final et détail ligne par ligne. |
| **E5-S5** | Confirmer les seuils de montée de rareté (`M§3.3`), l'usage définitif de `UPGRADED — was X` et concevoir les **maquettes haute fidélité** du Tape Report cinéma juicy (tickets, marquise, pellicule brûlée, détail) | **Claude Code** + **Thibaut** | ⏳ **À faire (Sprint 2–3)** | Seuils validés ; maquettes prêtes pour l'intégration animée. |
| **E5-S6** | Intégration front définitive `TapeReportPage.tsx` (séquence animée en 6 temps, `SKIP ALL`, mode rapide, son synchronisé, intégrée au shell [EPIC-06](./EPIC-06-nouveau-front-shell-ux.md)) | **Antigravity** | ⏳ **À faire (Sprint 3)** | Temps nommés et séparés ; `SKIP ALL` et consultation du détail fonctionnels. |
| **E5-S7** | Bascule en **publication automatique mercredi 15h00** (`Europe/Paris`) lors du passage en Phase 2 automatique d'EPIC-01 | **Antigravity** | ⏳ **Post-playtest (Phase 2)** | Mode `manual` / `auto` piloté par `game_configs`. |

---

## 5. Exigences techniques, données & configurabilité

- **Dans `game_configs` (sans livrer de code)** :
  - `tape_report_publish_mode`: `"manual"` (Phase 1) ou `"auto"` (Phase 2).
  - Heure visée / planifiée (`wednesday 15:00 Europe/Paris`).
  - Règles/rangs seuils de montée de rareté (`top_20 → rare`, `top_10 → epic`, `top_3 → legendary`).
- **Idempotence** : valider ou exécuter deux fois la publication d'une même semaine ne double ni les récompenses, ni les pushs, ni les stickers décoratifs.

---

## 6. Points ouverts & décisions attendues

| Sujet | Priorité | Porteur |
|---|---|---|
| Validation définitive des seuils de montée de rareté (`M§3.3`) et du sticker décoratif `UPGRADED — was X` | 🟠 **P1** | **Thibaut** + **Claude Code** |
| **Cas limite recalcul post-correction** : si une erreur de saisie du rang a fait monter un film en `Rare`/`Epic` à tort lors de la 1re publication, puis que Thibaut corrige le rang hors Top 20, garde-t-on la règle « une cassette ne rétrograde jamais » ou annule-t-on la montée erronée ? | 🟠 **P1 (avant Sprint 2)** | **Thibaut** + **Claude Code** |
| Maquettes haute fidélité du Tape Report juicy + écran de détail du score | 🟠 **P1 (Sprint 3)** | **Claude Code** |
| Affichage ou non des nouveautés dans le Tape Report selon choix mardi 17h01 vs mercredi 15h00 | 🟠 **P1** | **Thibaut** |

---

## 7. Définition de fini (DoD)

- **Sprint 2 (Playtest ready)** : Thibaut saisit les chiffres du mercredi, prévisualise en `staged`, clique « Publier », les scores / montées / archivages sortent sans fuite préalable, une correction post-publication recalcule et notifie les joueurs concernés, et chaque playtesteur relit son détail ligne par ligne.
- **Sprint 3 (Version finale)** : séquence animée cinéma juicy (`Jetons → Multi → Score → Duel → Classement → Collection`), `SKIP ALL` et mode rapide livrés dans le nouveau shell.
