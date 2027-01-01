# Brief Antigravity : stickers v2 (22/12)

Tu es Antigravity : tout le code. Ce brief vient de la session game design (Claude Code), sur décisions de Thibaut du 22/12.

Ce qui fait foi : manifeste §2.3, §5.2, §5.3, §9.2, §9.3 et la section « Catalogue du 22/12 » de [`README.md`](README.md). Les valeurs marquées 🧪 restent réglables dans l'admin, sans code.

## Ce qui change

| Sujet | Avant | Après |
|---|---|---|
| Score Critique | 2 stickers, fiche du film, admin, MDBList | Retiré partout |
| `sceau_critique` | Presse unanime | Remplacé par `seance_privee`, Séance privée |
| `plaisir_coupable` | Score Critique < 50 et Top 20 | Tiré Epic ou plus, hors du Top 10, semaine 1 ou 2 |
| `copie_zero` | ×1,5 multi | **+0,6 multi** 🧪 |
| `prime_time` | Pari sur les séances par salle | Surcharge : −45 min 🧪 |
| Combo | — | **Séance Express** : durée cumulée ≤ 480 min, +0,5 🧪 |
| Circuit Indé, `label_art_essai` | Moins de 300 copies | Moins de 500 séances le premier jour 🧪 |
| `file_attente`, `ventre_mou` | — | 2 nouveaux Paris Uncommon |

## Règles détaillées

**1. `copie_zero`** : `{"kind": "multi_add", "multi_add": 0.6}`. Il entre dans la somme des +multi, avant les ×multi. Le Lama qui le copie ajoute un deuxième +0,6. Il ne reste que deux ×multi : boîtier Glitch et `carte_blanche`.

**2. `seance_privee`** : +0,3 multi si `pct < 10` **ou** `count == 1` pour ce film.
**3. `file_attente`** : +0,3 multi si le film est dans les 3 plus programmés. Classement sur `count` ; les ex æquo de la 3e place comptent ; il faut `count >= 2`.
- Source des deux : `WeeklyTapeReportRun.alignment_stats_json`, calculé au verrouillage, reconduites comprises. Lis la clé du **film**, pas celle de la vidéo : le JSON mélange les deux.
- Avant la levée du brouillard : « En attente », sans aucun indice. Statistiques absentes : le sticker ne se déclenche pas, et le Tape Report le signale à l'admin.

**4. `ventre_mou`** : +0,3 multi si le rang de la semaine est entre 11 et 20 inclus.

**5. `plaisir_coupable`** : +0,5 multi si `rarity_at_pull` est Epic, Legendary ou Mythic, **et** semaine d'exploitation 1 ou 2, **et** rang absent ou supérieur à 10. Un rang absent ne vaut « hors du Top 10 » que si le classement de la semaine a bien été chargé.

**6. Durées**
- Marathon = durées réelles + 45 min par `director_cut`. Séance Express = durées réelles − 45 min par `prime_time`. Les deux calculs sont séparés : un sticker n'aide que son combo et ne gêne jamais l'autre.
- `carte_blanche` compte comme l'un ou l'autre. 2 surcharges au maximum par combo, comme partout.
- Séance Express est dans la famille Programme, donc un seul combo de cette famille compte.
- **Les 5 durées doivent être connues.** Aujourd'hui une durée vide vaut 0, ce qui déclencherait Séance Express à tort.

**7. Circuit Indé** : nouveau champ `first_day_seances` sur `films`, copié dans le gel de la programmation.
- Une requête api-cinema par nouveau film, `from` = `to` = jour de sortie, lecture de `meta.total`, le lendemain de la sortie. L'historique semble limité à environ 7 jours : ne la reporte pas. Valeur figée ensuite.
- Films déjà sortis, sans cette donnée : garde `release_copies < 300` tant que `first_day_seances` est vide. Sans aucune des deux, le film ne compte pas.
- Le seuil de 500 n'a pas été vérifié sur des données réelles. Après 2 mercredis, envoie-nous la distribution des valeurs pour le fixer.

## Où toucher

- `backend/app/core/constants.py` : catalogue, `DEFAULT_STICKER_EFFECT_PARAMS`, table des combos, `indie_max_release_copies`.
- `backend/app/services/scoring_engine.py` : `_evaluate_single_sticker`, `evaluate_combos`, `evaluate_combo_progress`, `evaluate_draft_preview`. **Les combos sont calculés à deux endroits** (`evaluate_combos` et `evaluate_combo_progress`) : modifie les deux.
- `backend/app/services/cinema_tape_report_service.py` : passer `count`, `pct` et le classement des films programmés au moteur.
- `backend/app/services/case_service.py` : lignes de règle et ligne « donnée actuelle ».
- `backend/app/services/lineup_service.py` : gel de `first_day_seances`.
- Score Critique à retirer : `auto_pipeline_service.py`, `film_pool_service.py`, `tmdb_service.py`, `admin_pool.py`, `card_presenter.py`, `TapeDetailPage.tsx`, `AdminPoolPage.tsx`, `adminPoolApi.ts`, `mockFallback.ts` (qui code aussi Copie zéro en ×1,5). Laisse les colonnes en base, vides et inutilisées : pas de suppression de données.
- Fiche du film : « Combinaison S1 · N salles » devient « Premier jour · N séances » quand la donnée existe.

## Migration

- Insère `seance_privee`, `file_attente`, `ventre_mou`. Convertis les `card_stickers` de `sceau_critique` en `seance_privee`, puis passe `sceau_critique` à un taux de 0. Aucun joueur ne perd un sticker.
- **La configuration en base prime sur les constantes** : la migration doit aussi mettre à jour les valeurs enregistrées dans `game_config`, sinon Copie zéro reste à ×1,5.
- Taux Uncommon : voir le README. Le total reste 2,60 % par cassette.
- Une semaine déjà verrouillée ou publiée garde ses anciennes règles. Active le nouveau catalogue entre un Tape Report et le verrouillage suivant.

## Visuels

Les 4 dessins, validés par Thibaut le 22/12, sont dans [`collection-jeu.html`](collection-jeu.html), source SVG dans `ART` de [`build-stickers-jeu.mjs`](build-stickers-jeu.mjs) : `prime_time`, `seance_privee`, `file_attente`, `ventre_mou`. Reproduis-les dans `app/src/poc/scene/GameStickerArt.js`, avec leur entrée dans `app/src/poc/catalog.js`. Navet d'or, Copie zéro et Art et Essai gardent leur visuel. Aucun chiffre sur les visuels.

- Finitions existantes, aucun effet à ajouter : `fluo`, `vinyl`, `diecut`, `puffy`.
- `prime_time` garde sa trotteuse animée, mais le centre de l'horloge se déplace à gauche du bandeau : (−61, 1) dans le repère de la planche.
- `ventre_mou` : le relief bombé suit le ventre entier, pas le mètre ruban.
- **N'active le catalogue qu'une fois ces 4 visuels en place dans l'app.**

## Tests

- Copie zéro : 1 000 jetons, multi de base 1, un seul sticker → 1 600. Avec un Lama qui la copie → 2 200.
- Séance privée : 9,9 % oui, 10 % non, seul joueur sur 3 oui.
- File d'attente : ex æquo au 3e rang oui, film programmé par un seul joueur non.
- Ventre mou : rangs 11 et 20 oui, 10 et 21 non.
- Navet d'or : Epic S1 rang 11 oui, rang 10 non, S3 non, tiré Rare non.
- Séance Express : 480 min oui, 481 non ; 570 min avec 2 Non-stop oui ; 615 min avec 3 Non-stop non ; une durée vide non.
- Marathon : 660 min avec un Non-stop oui.
- Circuit Indé : 499 oui, 500 non ; repli sur les copies quand la donnée manque.
- Plus aucun appel à MDBList, et la fiche d'un film s'affiche sans Score Critique.
