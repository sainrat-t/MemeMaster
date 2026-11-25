---
id: architecture-youtube-sourcing
type: architecture-note
title: "02 — Architecture YouTube Data API v3 & Sourcing Automatisé"
description: "Contraintes de quota YouTube Data API v3, stratégie de sourcing anti-spam, pipeline de filtrage en 3 étapes, maintenance link rot et objectif coût 0 €/mois."
status: stable
tags:
  - architecture
  - youtube-api
  - sourcing
  - pipeline
  - v1
timestamp: 2026-11-21T09:05:44+01:00
---

# 02 — Architecture YouTube Data API v3 & Sourcing Automatisé

Ce document résume les contraintes techniques et économiques validées avant de démarrer la conception.

---

## 1. Règles du Quota Gratuit YouTube Data API v3 (2026)
L'API YouTube Data v3 est **100 % gratuite** (pas de palier payant), plafonnée quotidiennement par projet Google Cloud (réinitialisation à 9h00 heure de France / minuit PT).

Elle est découpée en **3 budgets séparés par jour** :
1. **Budget général :** `10 000 unités / jour` (`videos.list`, `playlistItems.list`, `channels.list`, `commentThreads.list`).
2. **Budget Recherche :** `100 appels / jour` (`search.list`).
3. **Budget Upload :** `100 appels / jour` (`videos.insert` — inutile pour notre projet).

### Coûts clés à retenir
* `videos.list` : **1 unité** pour récupérer les stats, durées et droits d'embed de **jusqu'à 50 vidéos** en un seul appel.
* `playlistItems.list` : **1 unité** pour lister **50 vidéos** d'une chaîne (en remplaçant `UC` par `UU` dans l'ID de chaîne) ou d'une playlist publique.
* **Lecture des vidéos (`<iframe>` embed) côté joueurs : 0 unité (Illimité).** Le jeu lit les métadonnées depuis notre propre base de données, jamais en direct depuis l'API YouTube à chaque ouverture de booster.

---

## 2. Stratégie de Sourcing Automatisé (Anti-Spam)
Pour alimenter le jeu sans remplir la base de contenu médiocre, l'architecture cible combine 3 sources et un pipeline de filtrage :

### Sources de découverte
1. **Channel Harvesting :** Suivi automatisé de 50 à 150 chaînes « pépites » (créateurs cultes, clips Twitch, mèmes, fails, animaux, cinéma) via `playlistItems.list` (coût dérisoire).
2. **Playlists communautaires & Tendances :** Aspiration de playlists publiques thématiques + `videos.list` (`chart=mostPopular`, `regionCode=FR`/`US`).
3. **Crowdsourcing joueurs :** Bouton « Proposer un Short » dans l'app. Le joueur colle une URL YouTube ; si le Short passe les filtres, il entre dans le jeu avec le crédit du joueur (« Découvert par @Pseudo ») + récompense in-game.

### Pipeline de filtrage en 3 étapes
1. **Filtre technique (API YouTube) :** `embeddable === true`, `privacyStatus === 'public'`, durée $\le 60$ secondes, pas de blocage géographique en France.
2. **Filtre d'engagement :** Ne pas se fier qu'aux vues brutes ; vérifier le ratio $\frac{\text{likes}}{\text{vues}} \ge 0.03$ (3 % minimum) et l'activité des commentaires.
3. **Jury IA (LLM léger type Flash/Mini) :** Analyse le titre, la chaîne, les tags et les top commentaires pour :
   * Nettoyer le titre de la carte (retirer les hashtags `#shorts #fyp #drôle`).
   * Attribuer une catégorie (`Humour`, `Gaming`, `Animaux`, `Musique`, `Fail`, `Culture Web`, etc.).
   * Donner un score de « potentiel culte » (rejet automatique du clickbait, de la pub ou du *brainrot* générique).

---

## 3. Maintenance & Link Rot
* Un script planifié (ex. 1 fois par semaine) interroge `videos.list` par lots de 50 IDs (5 000 cartes = seulement 100 unités) pour :
  * Mettre à jour les vues/likes.
  * Détecter les vidéos passées en privé ou supprimées afin de les retirer des futurs boosters.

---

## 4. Objectif Coût Infrastructure V1
Viser une stack à **0 € / mois** au lancement (ex. Supabase Free Tier pour PostgreSQL/Auth, GitHub Actions pour les crons d'ingestion, Vercel/Cloudflare Pages pour le front).

---

## Documents liés
- [Index de la documentation](./index.md)
- [01 — Vision & Concept : ShortMasters](./docs_01_vision_et_concept.md) (périmètre V1, système de rareté et droits créateurs)
- [03 — Retours du POC 3D & Contraintes UX (Mobile-First)](./docs_03_retour_poc_et_contraintes_ux.md) (intégration des embeds YouTube côté client)
