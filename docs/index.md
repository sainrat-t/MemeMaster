---
okf_version: "0.2"
---

# Index — Documentation ShortMasters

Bienvenue dans la base de connaissances **ShortMasters** (structurée selon la spécification **Open Knowledge Format v0.2**).

Ce bundle regroupe la vision produit, l'architecture technique de sourcing YouTube et les retours du POC 3D nécessaires à la conception de la V1.

---

## Documents par type

### `product-spec`
- [SPEC V1 — Fantasy Box-Office](./SPEC_V1.md) (`status: draft`) — Périmètre V1, cartes, tirage, affiche, Tape Report, social, écrans et besoins techniques du pivot cinéma (02/12/2026). Règles et barèmes : [manifeste](./MANIFESTE_GAME_DESIGN.md). Version Shorts [archivée](./archive/SPEC_V1_shorts_2026-11-30.md).
- [Documentation fonctionnelle par EPIC](./epics/README.md) (`status: draft`) — Découpage complet du pivot en 10 EPICs (`EPIC-00` à `EPIC-09`), attribution des agents (Claude Code / Google Antigravity), points ouverts et plan de sprints pour relecture avant GO (03/12/2026).

### `product-vision`
- [01 — Vision & Concept : ShortMasters](./docs_01_vision_et_concept.md) (`status: draft`) — Pitch du jeu TCG/Gacha mobile-first basé sur les YouTube Shorts, inspirations WikiMasters, défis de game design et pistes de rareté/stats.

### `architecture-note`
- [02 — Architecture YouTube Data API v3 & Sourcing Automatisé](./docs_02_architecture_youtube_et_sourcing.md) (`status: stable`) — Règles de quota gratuit YouTube Data API v3, stratégie de sourcing anti-spam (Channel Harvesting, playlists, crowdsourcing), pipeline de filtrage en 3 étapes, maintenance link rot et objectif coût 0 €/mois.

### `ux-retrospective`
- [03 — Retours du POC 3D & Contraintes UX (Mobile-First)](./docs_03_retour_poc_et_contraintes_ux.md) (`status: stable`) — Enseignements du prototype Three.js/Tone.js et contraintes critiques iOS/Android (autoplay muet, virtualisation des iframes, bug Safari iOS 3D, ergonomie tactile `100dvh` et carrousel swipe).

### Design de l'app (hors bundle)
- [Carte, wireframes et spec des écrans de l'app](../design/app/README.md) — 5 onglets validés le 22/11/2026, 27 écrans en wireframe avec routes proposées et endpoints backend existants ou manquants.
- [Direction mini-cassette](../design/cassette/README.md) — la carte (étui + vidéo) et le prototype d'ouverture.
- [Packs thématiques v1](../design/packs/CONSIGNES_PACKS.md) — un coloris de caddy par archétype (validé le 23/11/2026), consignes d'intégration et planche visuelle.
- [Tape Report : montées de rareté et Lost Media](../design/tape-report/PROMPT_ANTIGRAVITY_TAPE_REPORT.md) — notification, séquence animée et storyboard des deux animations (manifeste §19, 24/11/2026).
- [Économie des Spools : modèle et barème de recyclage](../design/economy/README.md) — modèle chiffré, page interactive et brief d'intégration (manifeste §10.4-10.5, 30/11/2026).
- [Wireframes de l'app Box-Office](../design/app-boxoffice/README.md) — refonte des écrans pour le nouveau gameplay, v2 simplifiée selon les principes d'expérience du manifeste §0.3 (02/12/2026, en attente de validation).
- [Lexique : brief de renommage pour Antigravity](../design/lexique/PROMPT_ANTIGRAVITY_LEXIQUE.md) — l'app passe en français avec les noms du manifeste §1.1 (03/12/2026).
- [Prompt de pivot pour Antigravity](../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md) — archivage du code Shorts (tag `shorts-final`) et 8 lots d'intégration du Fantasy Box-Office (02/12/2026).
- [Pivot Fantasy Box-Office : stress-test, modèle et décisions](../design/pivot-boxoffice/NOTE_PIVOT_GAME_DESIGN.md) — scoring jetons × multi, pool de ~200 films, synergies, Ciné-Clubs (02/12/2026). Le [manifeste](./MANIFESTE_GAME_DESIGN.md) est refondu ; la version Shorts est [archivée](./archive/MANIFESTE_GAME_DESIGN_shorts_2026-11-30.md).

---

## Journal & Gouvernance
- [Journal des modifications (`log.md`)](./log.md) — Historique chronologique des mises à jour de la documentation.
