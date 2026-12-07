# Prompt pour Antigravity — Le pivot Fantasy Box-Office dans le code

> Rédigé le 02/12/2026 par Claude Code (game design et UX-UI de l'app). Antigravity est lead tech et code tout : architecture, données, backend, 3D, front. Une question de règle ou d'écran va à Thibaut, pas dans le code (`GEMINI.md`).

## Le brief

MemeMasters, un TCG sur les YouTube Shorts, devient un **Fantasy Box-Office cinéma France**. Chaque cassette est un film à l'affiche en France. Chaque semaine, le joueur aligne 5 films ; le mardi à 17h il verrouille son affiche ; le mercredi suivant à 15h, les vraies séances et le vrai Top 20 donnent son score : **jetons × multi**, façon *Balatro*. Les cases et les stickers deviennent du gameplay.

Thibaut veut faire le pivot maintenant, **en archivant le code qui ne sert plus, pour ne rien perdre**. Ce prompt découpe le chantier en lots. Le lot 0 (sauvegarde et archivage) passe avant tout le reste.

## À lire d'abord, dans cet ordre

1. [`docs/SPEC_V1.md`](../../docs/SPEC_V1.md) : le cahier des charges de la V1, refondu le 02/12. **Le §5 liste les besoins techniques : c'est toi qui tranches l'architecture.**
2. [`docs/MANIFESTE_GAME_DESIGN.md`](../../docs/MANIFESTE_GAME_DESIGN.md) : toutes les règles et tous les barèmes. La spec y renvoie par `M§`. Il fait foi en cas de doute.
3. Les deux briefs déjà validés par Thibaut, à intégrer au lot 2 :
   - [`design/cassette-affiche/PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md`](../cassette-affiche/PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md) : piste D, retenue le 02/12 au soir : l'affiche en façade de la cassette, la fiche du film sur l'autocollant de l'étui, la bande-annonce dans un magnétoscope et une télé, la tranche, les doublons ;
   - [`design/stickers/PROMPT_ANTIGRAVITY_STICKERS_JEU.md`](../stickers/PROMPT_ANTIGRAVITY_STICKERS_JEU.md) : les 21 stickers de jeu et leurs tampons.
4. [`NOTE_PIVOT_GAME_DESIGN.md`](NOTE_PIVOT_GAME_DESIGN.md) et [`model.mjs`](model.mjs) : le raisonnement et le modèle chiffré. `node design/pivot-boxoffice/model.mjs balatro` simule des affiches. **Il sert de référence pour tester le calcul du score** (lot 3).
5. La version archivée de la spec, [`docs/archive/SPEC_V1_shorts_2026-11-30.md`](../../docs/archive/SPEC_V1_shorts_2026-11-30.md), pour savoir ce que le code actuel implémentait.

## Règles du chantier

- **Rien ne se perd.** On déplace, on désactive, on archive. On ne supprime ni fichier ni donnée sans l'accord de Thibaut. Les migrations sont réversibles et ne contiennent aucun `DROP` de table qui a des données.
- **Tout barème se règle sans livrer de code** (SPEC §5.5) : paliers de jetons, synergies, multi des paliers de case, effets et taux des stickers, taux de drop, cadence des boosters, seuils du pool, quotas de rareté. Thibaut lance des playtests et ces valeurs vont bouger chaque semaine. La table `game_configs` (`backend/app/core/game_config.py`) existe déjà : à toi de voir si elle suffit.
- **Intégrer sans réinventer.** Un chiffre manquant, une règle floue ou un écran absent devient une question à Thibaut. Les points non tranchés sont listés à la fin : ne les décide pas dans le code.
- **Un lot = des commits à part**, sur la branche du pivot, avec ses tests. À la fin de chaque lot, un compte rendu court à Thibaut : ce qui est fait, ce qui reste, les questions.

---

## Lot 0 — Sauvegarder, puis archiver

### 0.1 Sauvegarder l'état actuel

Le dépôt n'a qu'un seul commit (« Initial commit ») et **environ 96 fichiers modifiés ou nouveaux ne sont pas commités** : box sets, économie des Spools, Tape Report, bibliothèque, migrations `0008` et `0009`, planches de design… C'est le travail le plus récent, et il n'existe que sur ce disque.

1. Vérifie avec `git status` qu'aucun fichier de secrets n'est dans le lot (`.env`, clés, `.claude/settings.local.json`). S'il y en a, signale-les à Thibaut et laisse-les hors du commit.
2. Commite tout l'état actuel sur `main`.
3. Pose le tag **`shorts-final`** sur ce commit.
4. Pousse `main` et le tag sur `origin` (`sainrat-t/MemeMaster`), pour avoir une copie hors de la machine.
5. Crée la branche **`pivot/box-office`** et travaille dessus.

### 0.2 Archiver le code Shorts

Déplace le code qui ne sert plus dans **`archive/shorts/`** à la racine du dépôt, en gardant son chemin d'origine (par exemple `archive/shorts/backend/app/services/submission_service.py`). Ce dossier est exclu du build, des tests, du lint et des imports. Ajoute un `archive/shorts/README.md` : ce qui est archivé, pourquoi, et comment le restaurer (le tag `shorts-final` a tout).

Mon tri, à vérifier dans le code (tu connais mieux les dépendances que moi) :

| Code | Sort | Pourquoi |
|---|---|---|
| `pipeline/` : `ai_jury.py`, `benchmark.py`, `harvester.py`, `shorts_verifier.py`, `filters.py`, `curate_real_shorts.py`, `phase0_calibration.py`, `maintenance_worker.py` | **Archiver** | Jury IA, contrôle 9:16, anti-compilation, chaînes curées, cron Lost Media : obsolètes (SPEC §5.9) |
| `pipeline/.../youtube_client.py` | **Garder ou réutiliser** | Les vues des bandes-annonces servent au signal d'attente de la rareté (M§3.2) |
| Soumissions et votes de Shorts : `submission_service.py`, `routes/submissions.py`, `ShortSubmission`, `SubmissionVote` | **Archiver** | Le crowdsourcing de Shorts disparaît |
| `CuratedChannel`, `CurationBatch` | **Archiver** | Plus de chaînes à curer |
| `ShortCatalog`, `catalog_refresh_service.py`, `CatalogRefreshRun`, `CardChangeLog` | **Remplacer** par le pool de films (lot 1), puis archiver l'ancien | Le refresh des vues et le Lost Media n'ont plus lieu d'être ; la logique des montées de rareté et des tampons peut se reprendre |
| `UserLostMediaArchive` | **Archiver** | Remplacé par l'archivage des films (M§14) |
| `ThemeDefinition`, `app/src/poc/packThemes.*`, les 9 archétypes et leurs caddies | **Archiver** | Remplacés par les genres et leurs couleurs de rayon (brief cassette) |
| Collections de stickers permanente et Founder | **Remplacer** par les 21 stickers de jeu | Brief stickers, section 6 |
| `ClubVotePage`, `ClubSuggestPage` | **Archiver** | Votes et suggestions de Shorts |
| `CurationPage` (`/admin/curation`) | **Refaire** en back-office du pool (SPEC §5.6), archiver l'ancienne | |
| `web/` | **Archiver** si plus rien ne l'utilise | Ancien front d'avant `app/` |
| Box sets (`box_set*`, `BoxSetPage`, migration `0009`) | **Laisser dormant** : route masquée, code en place | Pas d'équivalent cinéma pour l'instant (SPEC §6, à trancher). Ne pas archiver |
| Auth, utilisateurs, inventaire, échanges, quêtes, succès, vitrine, parrainage, notifications et push, Hall of Fame, cosmétiques, wishlist, échange aveugle, économie des Spools, Tape Report, scène 3D | **Garder et adapter** | Voir les lots suivants |

**Base de données** : les tables Shorts restent en base. Tu peux les renommer (`legacy_*`) par une migration réversible si cela t'aide ; ne les vide pas. Les données du catalogue de Shorts ne sont **pas** migrées vers les films. Les comptes, eux, survivent au pivot (auth, pseudo, Spools) ; ce que deviennent les cartes Shorts déjà possédées est une question pour Thibaut.

**Front** : `app/src/api/mockFallback.ts` et `app/src/poc/catalog.js` servent des données Shorts. Remplace-les par des films de démonstration au fil des lots, pour que l'app tourne sans backend.

**Fini quand** : le tag `shorts-final` est poussé, la branche existe, l'app et le backend démarrent sans le code archivé, et les tests passent.

---

## Lot 1 — Le pool de films

SPEC §2.2, §2.3, §5.1, §5.2, §5.6 ; M§2, M§3, M§14.

**Commence par les trois questions de données bloquantes (P0).** Avant de construire, écris tes conclusions dans `design/pivot-boxoffice/RAPPORT_DONNEES_P0.md` et montre-les à Thibaut :
1. **La source du Top 20 hebdo France** sans licence CBO, ses conditions d'utilisation et son heure de publication. Le Tape Report de mercredi 15h en dépend. Plan B : un rang calculé sur les séances seules.
2. **La couverture d'api-cinema.com sur les petites salles** : sinon, des petits films sortent du pool à tort.
3. **Le filtre des non-films** : reprises, ressorties, captations, séances événementielles, films de moins de 60 min. Quels champs TMDB permettent de les reconnaître ?

Profite-en pour vérifier deux points juridiques à remonter : les conditions de licence de l'API TMDB pour notre usage, et le droit d'afficher les affiches (M§19).

Ensuite :
- **Entrée** des sorties FR de la semaine suivante, avec les **traits figés à l'injection** : pays (le premier), 2 genres, 3 premiers rôles, réalisation, durée, visa, langue originale, affiche. Aucune mise à jour ne les modifie.
- **Rareté par quota sur la vague** à partir du signal d'attente (vues des bandes-annonces FR, popularité TMDB), avec seuils absolus pour Mythic et Iconic (M§3.2). Garde le signal et le rang dans la vague, pour justifier chaque attribution.
- **Relevé quotidien des séances** par film, du mercredi au mardi, avant-premières exclues ; combinaison de sortie figée en semaine 1.
- **Statuts** `EN SALLE MERCREDI PROCHAIN`, `EN SALLE`, `SORTIE REPORTÉE` (la date TMDB a bougé après l'injection), `ARCHIVED` (sous le seuil de séances, réglable).
- **Back-office du pool** (SPEC §5.6) : la vague de la semaine avec son rang d'attente, exclure un non-film, corriger une donnée et relancer un calcul, suivre la taille du pool.
- Tous les horaires en **heure de Paris**, changements d'heure compris.

**Fini quand** : une vraie semaine de sorties entre dans le pool avec ses traits et sa rareté, les séances se relèvent chaque jour, et le back-office montre tout ça.

---

## Lot 2 — Les cartes et le tirage

SPEC §2, §3.1 à §3.3 ; M§3.4, M§4, M§5, M§6, M§7.

- **L'exemplaire** : film, rareté au tirage, case, 0 à 3 stickers avec leurs paramètres (acteur ou réalisateur des stickers paramétriques), tampons, verrou d'échange, **verrou d'affiche** (lot 3).
- **Les cases par paliers** : le multi et le recyclage appartiennent au palier, pas à la case. Une case nouvelle s'ajoute par configuration, dans un palier existant, en prenant sur son budget de drop (M§4.3).
- **L'algorithme de tirage** dans l'ordre de la SPEC §3.2 : God Pack → slot nouveauté → rareté et pity → film pondéré par la tête de gondole → pas de doublon dans le booster → case → stickers. Le tirage doit être **vérifiable après coup** depuis le journal d'ouverture.
- **Cadence** : 2 boosters gratuits par jour (1 toutes les 12 h, 2 en stock), booster de la routine, achat en Spools sans plafond.
- **Intègre ici les deux briefs validés** : cassette avec affiche, et stickers de jeu. Ils disent quoi changer dans `CassetteTextures.js`, `Cassette3D.js`, `CaddyShelf3D.tsx`, `OpenBoosterPage.tsx`, et quelles données ils attendent de l'API.
- **Au reveal** : la ligne de règle de chaque case et de chaque sticker, avec sa valeur en jeu (« +0,4 multi sur toute ton affiche »). Le texte exact est dans les briefs.

**Fini quand** : on ouvre des boosters de films avec cases et stickers de jeu, le reveal montre leur valeur, et les taux observés sur 10 000 tirages simulés collent aux taux configurés.

---

## Lot 3 — L'affiche, le lock, le score et le Tape Report

C'est le cœur du jeu. SPEC §3.4, §3.5, §5.2 à §5.4 ; M§0.3, M§8, M§9, M§10, M§15.

- **Deux affiches par joueur à tout moment** : l'affiche en jeu (verrouillée au dernier lock, scorée au Tape Report qui suit, 8 jours) et l'affiche en préparation. Une même copie peut figurer dans les deux.
- **Aucune aide au choix** (M§0.3) : l'API ne calcule ni « meilleur ajout » ni « ce qui manque pour une synergie ».

- **L'affiche** : 5 films différents parmi les films alignables. Pendant la composition, les **synergies s'allument** et le **multi** se calcule (traits figés, cases, stickers inconditionnels, surcharges). Les jetons ne se calculent pas : ils dépendent de la semaine.
- **Lock mardi 17h00**, atomique : gel des 5 exemplaires (ni échange, ni recyclage, ni offre jusqu'au Tape Report), instantané des cases, stickers et traits, **reconduction** des affiches oubliées.
- **Mardi 17h01** : les affiches des amis deviennent visibles.
- **Rien ne fuit entre le lock et le Tape Report** : l'API n'expose ni séances en cours ni score partiel.
- **Le moteur de score** (M§9) :
  - jetons par film = palier de séances + palier Top 20, plus les jetons de `echo` ;
  - multi = 1 + synergies (une par famille, 2 surcharges au maximum par synergie) + Σ des +multi, puis × les ×multi ;
  - les conditions des paris se jugent sur leur propre film ; le Lama copieur essaie chaque sticker des 4 autres films et garde le meilleur (M§5.3) ;
  - **déterministe et rejouable** depuis l'instantané du lock ; chaque score garde le **détail ligne par ligne** et la **version du barème** utilisée ;
  - **tests** : les exemples du manifeste (un film à 60 jetons avec une Gold et une Quinte apporte +1,4 au multi), chaque synergie, chaque sticker, et une comparaison avec `scoreBalatro` de `model.mjs` sur des affiches tirées au hasard.
- **Tape Report mercredi 15h00** : calcul avant 15h sans rien publier, puis publication (scores, percentiles, montées de rareté avec tampon `UPGRADED`, archivages avec tampon `DERNIÈRE SÉANCE`) et **une seule push**. Une donnée corrigée après coup doit pouvoir être recalculée proprement, avec un message aux joueurs concernés.
- `TapeReportPage` et `tape_report_service.py` existent : reprends leur mécanique (lancement à la première ouverture, `SKIP ALL`, récap) avec la séquence du M§15.

**Fini quand** : on joue une semaine complète de bout en bout (composer, lock, relevés, Tape Report) sur de vraies données, et le détail du score se relit ligne par ligne.

---

## Lot 4 — Box-Office Hebdo et Hall of Fame

SPEC §4.1, §4.3 ; M§11. Percentiles (Top 1 %, 5 %, 15 %, 50 %), remise à zéro chaque mercredi, affiches reconduites sans modification exclues des percentiles, récompenses plates ou cosmétiques uniquement. Hall of Fame : Box-Office King, Meilleur Coup Indé ; « Plus Gros Braquage » attend sa définition.

## Lot 5 — Ciné-Clubs

SPEC §4.2 ; M§11.3. Création par lien, 4 à 20 membres, saison de 8 semaines. **Le format n'est pas tranché** (duels 1v1 ou cumul des 6 meilleures semaines sur 8) : le modèle de données doit permettre les deux classements. Demande à Thibaut avant de construire l'écran.

## Lot 6 — Échanges, craft et recyclage

SPEC §3.6, §4.4 ; M§12, M§13. L'offre porte sur un **exemplaire précis** et montre sa case et ses stickers. Cartes alignées gelées du lock au Tape Report. Une montée de rareté annule les offres ouvertes qui contiennent le film. Craft limité aux films `EN SALLE`. Recyclage d'un film `ARCHIVED` au barème normal, sans ×2,5.

## Lot 7 — Onboarding, quêtes, vitrine, partage, parrainage

SPEC §3.8, §4.5, §4.6. **L'onboarding et les quêtes sont à refaire en game design** (M§16, M§17) : retire ce qui parle de Shorts (lectures, archétype de la semaine, soumissions), garde la mécanique, et attends le brief pour le reste. `first_tape` et `day_one` sont retirés (M§5.4). Vitrine `/@pseudo` avec l'affiche de la semaine visible après le lock.

---

## Lot F — Le nouveau front : un shell neuf, le moteur gardé

Ajouté le 02/12 au soir. **Décision de Thibaut** : on ne repart pas d'un front vide, on ne rafistole pas non plus l'ancien. La navigation, les écrans et la couche de données du front sont refaits ; le moteur 3D et les pièces déjà réglées sont branchés tels quels.

**À garder et brancher, sans réécrire** (à vérifier dans le code) :

| Pièce | Fichiers |
|---|---|
| Scène et objets 3D | `app/src/poc/scene/` (`StudioScene`, `Cassette3D`, `CassetteTextures`, `BoosterCase3D`, `GameStickerArt`, `VcrTvRig3D`), `StudioStage3D.tsx` |
| Ouverture de booster et reveal | `OpenBoosterPage.tsx`, `OpenBoosterOverlaySlot.tsx`, `WalkoutOverlay.tsx` |
| Caddy | `CaddyShelf3D.tsx` et la mécanique de `TapesCaddyPage.tsx` (étagère, compartiments, survol, tri) |
| Lecteur de bande-annonce | `CamcorderPlayer.tsx` et les règles de l'embed (SPEC §5.8), le magnétoscope et la télé de la piste D |
| Son | `app/src/poc/sound.js` |
| Données cinéma déjà écrites | `app/src/poc/cinemaMeta.js` (genres, couleurs de rayon, pays, visa) |

**À refaire** :
- **Le shell** : `AppShell`, la navigation à 5 onglets **ACCUEIL · AFFICHE · CADDY · CLUB · MOI**, les routes.
- **Les écrans**, d'après les wireframes v2 ([`design/app-boxoffice/`](../app-boxoffice/README.md)), puis la haute fidélité quand elle arrive. Les deux noms d'affiche (À L'AFFICHE, PROCHAINEMENT) et la place de SWAP sont encore à trancher par Thibaut : garde-les dans des constantes.
- **La couche de données du front** : `api/types.ts`, `api/api.ts`, `api/mockFallback.ts`, `poc/catalog.js`, sur le modèle des lots 1 à 3, avec des films de démonstration pour que l'app tourne sans backend.

**À archiver** : les écrans Shorts qui n'entrent pas dans le shell, dans `archive/shorts/app/src/…`, comme au lot 0. La SPEC §4.7 dit ce que devient chaque route.

**Étape 1, sans code : le plan.** Écris `design/pivot-boxoffice/PLAN_FRONT.md` et montre-le à Thibaut avant de toucher au front :
- chaque fichier de `app/src` classé en garder, brancher, refaire ou archiver, en corrigeant ma liste si besoin ;
- même projet Vite ou dossier neuf, avec ta raison ;
- comment l'app reste jouable pendant la transition (par exemple, le nouveau shell sur des routes à part, puis la bascule en une fois).

**Étape 2 : le shell.** Après le verdict de Thibaut sur les wireframes v2. Les écrans des lots 3 à 7 se construisent alors directement dans le nouveau shell, plus sous `/lab`.

**Règles** : pas de décision d'interface en dehors des maquettes ; aucune aide au choix (M§0.3) ; textes en français, regroupés pour pouvoir traduire.

**Fini quand** : le nouveau shell tourne avec ses 5 onglets ; la 3D, l'ouverture de booster, le Caddy, le son et la bande-annonce y marchent sans régression (lecture automatique en muet, bandeau de démarrage masqué, `100dvh`) ; l'ancien shell est archivé ; `npm run build` passe.

---

## Les écrans qui n'ont pas encore de maquette

Les wireframes v2 de l'app ([`design/app-boxoffice/`](../app-boxoffice/README.md)) attendent le verdict de Thibaut ; la haute fidélité suivra. D'ici là, construis les écrans de l'affiche, du Box-Office Hebdo, du Ciné-Club et du Tape Report en version fonctionnelle **sous `/lab`**, avec les composants existants, pour tester le backend. Ne prends pas de décision d'interface définitive. Une fois le shell du lot F en place, ils passent dedans.

Pour les écrans existants, la SPEC §4.7 dit lesquels garder, adapter, refaire ou retirer.

## Pas encore tranché : ne pas l'implémenter en dur

| Sujet | Que faire |
|---|---|
| Injection des nouveautés : mardi 17h01 ou mercredi 15h (M§10.2) | Les deux possibles par configuration |
| Format des Ciné-Clubs | Les deux classements possibles (lot 5) |
| Box sets | Dormants, route masquée |
| Langue de l'app | Garder les textes regroupés pour pouvoir traduire. Les nouveaux textes sont en français |
| Compartiments du Caddy par statut | Ne pas changer avant la réponse de Thibaut (brief cassette, « pas encore tranché ») |
| `echo` en semaine de sortie | Sans effet en S1, comme écrit dans le manifeste |
| Location d'un film non possédé | Hors V1 : ne rien prévoir |
| Ce que deviennent les cartes Shorts déjà possédées | Question à Thibaut (lot 0) |

## Fini quand

- Le tag `shorts-final` existe sur `origin` et le code Shorts est rangé dans `archive/shorts/`, sans perte.
- Une vraie semaine de cinéma se joue de bout en bout : boosters de films, affiche, lock, Tape Report avec le score détaillé.
- Les barèmes se changent sans livrer de code.
- Chaque lot a ses tests et son compte rendu à Thibaut.
