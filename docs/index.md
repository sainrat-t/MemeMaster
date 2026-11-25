---
okf_version: "0.2"
---

# Index — Documentation ShortMasters

Bienvenue dans la base de connaissances **ShortMasters** (structurée selon la spécification **Open Knowledge Format v0.2**).

Ce bundle regroupe la vision produit, l'architecture technique de sourcing YouTube et les retours du POC 3D nécessaires à la conception de la V1.

---

## Documents par type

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

---

## Journal & Gouvernance
- [Journal des modifications (`log.md`)](./log.md) — Historique chronologique des mises à jour de la documentation.
