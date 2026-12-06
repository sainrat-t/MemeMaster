# Archive — Code YouTube Shorts (Lot 0 · 2 décembre 2026)

Ce dossier contient le code obsolète de la version **TCG YouTube Shorts** de MemeMasters, archivé lors du pivot vers **Fantasy Box-Office cinéma France** (`docs/SPEC_V1.md`, `docs/MANIFESTE_GAME_DESIGN.md`).

> **Règle d'or :** rien n'est supprimé. Ce dossier est exclu du build (`app/tsconfig.json`, `app/vite.config.ts`), des tests (`backend/pyproject.toml`, `pipeline/pyproject.toml`), du lint et des imports actifs.

---

## Comment restaurer

L'intégralité de l'état final YouTube Shorts avant le pivot est figée sur la branche `main` et le tag annoté **`shorts-final`**, poussé sur `origin` (`sainrat-t/MemeMaster`).

```bash
# Consulter un fichier exact de la version Shorts
git show shorts-final:backend/app/services/submission_service.py

# Restaurer un fichier depuis le tag
git checkout shorts-final -- backend/app/services/submission_service.py

# Revenir à l'état complet Shorts dans une branche dédiée
git checkout -b restore/shorts shorts-final
```

---

## Ce qui est archivé ici (Lot 0)

| Chemin archivé | Raison |
|---|---|
| `pipeline/src/mememasters_pipeline/ai_jury.py` | Jury IA Gemini texte pour les Shorts — obsolète (SPEC §5.9) |
| `pipeline/src/mememasters_pipeline/benchmark.py` | Benchmark modèles Gemini Flash — obsolète (SPEC §5.9) |
| `pipeline/src/mememasters_pipeline/curate_real_shorts.py` | Curation de Shorts réels — obsolète |
| `pipeline/src/mememasters_pipeline/filters.py` | Filtres anti-compilation et quota 90/10 — obsolètes |
| `pipeline/src/mememasters_pipeline/harvester.py` | Aspiration de chaînes curées YouTube Shorts — obsolète |
| `pipeline/src/mememasters_pipeline/maintenance_worker.py` | Cron hebdo vues + Lost Media — obsolète |
| `pipeline/src/mememasters_pipeline/phase0_calibration.py` | Calibration seuils de vues Shorts — obsolète |
| `pipeline/src/mememasters_pipeline/shorts_verifier.py` | Vérification HTTP `HEAD /shorts/{id}` 9:16 — obsolète |
| `pipeline/data/benchmark_sample.json`, `seed_channels.*` | Jeux de données Shorts et chaînes curées |
| `pipeline/tests/test_pipeline.py` | Tests unitaires du pipeline Shorts (remplacé par `pipeline/tests/test_youtube_client.py`) |
| `backend/app/services/submission_service.py` | Service de soumission communautaire de Shorts |
| `backend/app/api/routes/submissions.py` | Routes `/api/submissions` (soumissions et votes) |
| `backend/app/models/shorts_legacy_models.py` | Extraction des modèles ORM `ShortSubmission`, `SubmissionVote`, `UserLostMediaArchive` (les tables PostgreSQL correspondantes **ne sont pas supprimées**) |
| `backend/app/models/shorts_catalog_legacy_models.py` | Snapshot archivé (Sprint 1 / E1-M2) des modèles ORM Shorts `CuratedChannel`, `CurationBatch`, `ShortCatalog` remplacés par le schéma unifié `films` / `film_weekly_stats` / `film_career_stats` (aucun `DROP TABLE`) |
| `app/src/pages/ClubVotePage.*` | Écran `/club/vote` (votes Shorts) |
| `app/src/pages/ClubSuggestPage.*` | Écran `/club/suggest` (suggestions Shorts) |
| `app/src/pages/CurationPage.tsx`, `app/src/styles/curation.css`, `app/src/api/adminApi.ts` | Ancien back-office curation Shorts `/admin/curation` (refait en back-office du pool de films au Lot 1, SPEC §5.6) |
| `app/src/poc/packThemes.js`, `app/src/poc/packThemes.d.ts` | Les 9 archétypes Shorts et leurs habillages de caddies (remplacés par `boosterSkin.js` pour le booster global + God Pack, et par les 18 genres/couleurs de rayon au Lot 2) |
| `web/` | Ancien front POC d'avant `app/` (Caddy pointe désormais sur `app/dist`) |

---

## Ce qui reste temporairement en place jusqu'aux lots suivants

- **`pipeline/src/mememasters_pipeline/youtube_client.py`** : conservé et réutilisé pour relever les vues des bandes-annonces FR (signal d'attente de rareté, M§3.2).
- **`ShortCatalog`, `CatalogRefreshRun`, `CardChangeLog`, `catalog_refresh_service.py`, ainsi que `CuratedChannel`, `CurationBatch`, `ThemeDefinition`** (liés par clés étrangères à `ShortCatalog` et au seed de tests) : conservés temporairement pour que l'API et la suite de tests tournent sans régression ; seront remplacés par le pool de films puis archivés ici au **Lot 1**.
- **Collections de stickers permanente et Founder (`catalog.js`, `stickers`)** : conservées jusqu'au **Lot 2** (remplacement par les 21 stickers de jeu).
- **Box sets (`box_set*`, `BoxSetPage`, migration `0009`)** : laissés **dormants** (route `/box/:slug` masquée dans `app/src/App.tsx`, code et tests conservés en place — SPEC §6, à trancher).
- **Tables PostgreSQL Shorts (`shorts_catalog`, `short_submissions`, `submission_votes`, `user_lost_media_archive`, etc.)** : intactes en base, aucun `DROP TABLE`.
