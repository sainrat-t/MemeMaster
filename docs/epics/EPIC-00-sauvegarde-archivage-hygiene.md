# EPIC-00 — Socle, sauvegarde `shorts-final`, archivage Shorts & hygiène Git

| Champ | Valeur |
|---|---|
| **Statut** | 🟡 **Presque fini** (~90 % livré) |
| **Lots du pivot** | Lot 0 + reliquat delta brief cassette (02/12) |
| **Références** | [`PROMPT_ANTIGRAVITY_PIVOT.md`](../../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md) (Lot 0) · [`archive/shorts/README.md`](../../archive/shorts/README.md) · [`PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md`](../../design/cassette-affiche/PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md) (§7) · [`MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md) (§1.1) |
| **Agents impliqués** | **Antigravity** (exécution technique) · **Thibaut** (validation & nettoyage final) |
| **Dépendances** | Aucune — prérequis à tous les autres EPICs |

---

## 1. Objectif fonctionnel & valeur projet

Sécuriser intégralement l'historique et le travail YouTube Shorts avant le pivot vers **FilmIsland**, isoler les briques obsolètes sans aucune perte de code ni de données, repartir sur une branche propre (`pivot/box-office`) avec une base de test cinéma fonctionnelle, et solder les derniers reliquats de l'ancienne mécanique « aide au choix ».

---

## 2. Périmètre IN / OUT

| IN | OUT |
|---|---|
| Snapshot complet sur `main`, tag `shorts-final`, push vers `origin` | Suppression physique de fichiers ou `DROP TABLE` en base |
| Archivage du code Shorts obsolète dans `archive/shorts/` + `README.md` | Suppression des tables PostgreSQL legacy (`legacy_*` éventuel plus tard) |
| Mise en sommeil des Box Sets (`/box/:slug` masqué, code conservé) | Migration de données Shorts vers des films |
| Seed de 20 films réels de test à la place des 280 Shorts du pool local | Refonte définitive du schéma films (traitée dans [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md)) |
| Retrait complet du **« fil rouge »** et de « meilleur boîtier que ton exemplaire » (M§0.3) | Modification des maquettes (portées par Claude Code) |
| Hygiène Git et commit propre sur `pivot/box-office` | |

---

## 3. Règles métier & expérience applicables

- **Règle d'or de non-destruction** : tout code Shorts obsolète est déplacé dans `archive/shorts/` en conservant son chemin d'origine et reste exclu du build, des tests et du lint.
- **Principe M§0.3 #1 (« Le joueur trouve les combos lui-même »)** : aucun lien acteur/réalisateur partagé (fil rouge) ne doit être calculé ni affiché sur les tranches 2D/3D ou sous la **Vidéothèque**, et aucune bulle de comparaison avec les exemplaires possédés ne doit subsister au **Reveal**.
- **Lexique officiel (M§1.1 ✅ 03/12)** : les identifiants techniques (`tape`, `caddy`, `booster`, `shards`…) peuvent rester dans le code ; les textes visibles côté joueur suivent le lexique français (**FilmIsland**, Cassette, Boîtier, Jaquette, Pack, Vidéothèque, Bobines, Mon Top 5, Combo, Verrouiller, Cinéma).
- **Séparation stricte des sessions parallèles** : les fichiers de design/docs tenus par Claude Code (`design/app-boxoffice/`, `.claude/launch.json`, etc.) et le code applicatif d'Antigravity doivent être commités proprement sans écrasement mutuel.

---

## 4. User Stories & livrables

| ID | Story / Livrable | Agent | Statut | Critères d'acceptation |
|---|---|---|---|---|
| **E0-S1** | Sauvegarde sur `main` + tag `shorts-final` + push `origin` + branche `pivot/box-office` | Antigravity | ✅ Fait (`137cc34`) | Aucun secret commité (`.env`, clés) ; tag `shorts-final` présent sur `origin` ; branche `pivot/box-office` active. |
| **E0-S2** | Archivage du code Shorts dans `archive/shorts/` + exclusion build/tests + mise en sommeil Box Sets | Antigravity | ✅ Fait (`414b5e8`) | `app` compile (`tsc && vite build`), `backend` pytest et `pipeline` pytest passent sans importer `archive/shorts/`. |
| **E0-S3** | Jeu de 20 films réels de démonstration en base locale et front (`catalog.js`), pool Shorts vidé | Antigravity | ✅ Fait (`763ac29`, `2b918ec`) | `POST /api/boosters/open` tire uniquement des films cinéma avec affiches CORS 2:3, casting, genres, réalisation. |
| **E0-S4** | Retrait complet du **fil rouge** (calcul des liens dans `cinemaMeta.js`, fil/anneau rouge dans `CaddyShelf3D.tsx`, éventuelles références dans `CassetteTextures.js`) | Antigravity | ⏳ **À faire** | Aucune occurrence active de calcul ou d'affichage de liens acteur/réalisateur dans la Vidéothèque ou sur les tranches ; build vert. |
| **E0-S5** | Retrait définitif de « Ta copie : … » à l'étape boîtier du Reveal (`OpenBoosterPage.tsx`) et champ serveur associé si présent | Antigravity | 🟡 **À vérifier** | La bulle du boîtier au Reveal affiche uniquement le boîtier et son impact en jeu (pas de comparaison à la collection). |
| **E0-S6** | Mise en sommeil/nettoyage des composants backend Shorts temporaires restants (`CuratedChannel`, `CurationBatch`, `ThemeDefinition`, `ShortCatalog`) dès qu'[EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md) livre son remplaçant | Antigravity | ⏳ **Différé Lot 1** | Déplacé dans `archive/shorts/` au moment du basculement de modèle dans EPIC-01. |
| **E0-S7** | Commit propre des modifications en cours sur `pivot/box-office` (Piste D, sticker orange permanent, mise à jour Manifeste) | Antigravity | ⏳ **À faire** | `git status` propre ; commits distincts entre docs/design et code applicatif. |

---

## 5. Exigences techniques & vérifications

- `cd app && npm run build` passe sans erreur TypeScript ni Vite.
- `docker exec mememasters-backend pytest -q` et `pipeline` pytest passent à 100 %.
- Aucune clé API ni fichier `.env` suivi par Git.

---

## 6. Points ouverts & décisions attendues

| Sujet | Qui décide | Impact |
|---|---|---|
| **Que deviennent les anciennes cassettes Shorts déjà possédées** sur d'éventuels comptes tests conservés (en local, remise à zéro complète déjà actée) ? | **Thibaut** | Migration de données éventuelle si des comptes tests ont des inventaires conservés. |
| **Mentions « caméscope » restantes** hors lecteur de bande-annonce (piédestal / libellés secondaires) | **Thibaut** | Retouchés dans le cadre du nouveau shell ([EPIC-06](./EPIC-06-nouveau-front-shell-ux.md)) ou conservés. |

---

## 7. Définition de fini (DoD)

- Toutes les stories `E0-S1` à `E0-S5` et `E0-S7` sont cochées ✅ (`E0-S6` basculé proprement dans [EPIC-01](./EPIC-01-pool-films-pipeline-donnees.md)).
- Zéro référence active au fil rouge ni à la comparaison d'exemplaires au Reveal.
- Dépôt propre sur `pivot/box-office` prêt pour les sprints suivants.
