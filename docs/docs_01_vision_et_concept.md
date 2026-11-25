---
id: vision-concept-shortmasters
type: product-vision
title: "01 — Vision & Concept : ShortMasters (Nom provisoire)"
description: "Pitch du TCG/Gacha web mobile-first basé sur les YouTube Shorts, inspirations WikiMasters, défis de game design et pistes de rareté/stats."
status: draft
tags:
  - game-design
  - vision
  - youtube-shorts
  - tcg
  - v1
timestamp: 2026-11-21T09:05:44+01:00
---

# 01 — Vision & Concept : ShortMasters (Nom provisoire)

## 1. Le Pitch
**ShortMasters** est un jeu de cartes à collectionner (TCG / Gacha) web **mobile-first**, fortement inspiré du phénomène français **WikiMasters** (lancé en 2026), mais où les articles Wikipédia sont remplacés par des **vidéos courtes iconiques de la culture Internet**.

* **Périmètre V1 strict :** Uniquement des **YouTube Shorts** (pour la fiabilité de l'API officielle, les métadonnées natives et l'affichage en embed sans friction). L'extension vers TikTok ou Instagram Reels est volontairement exclue de la V1.
* **L'expérience signature :** Ouvrir un booster en 3D et découvrir 5 cartes manipulables en 3D (effets holographiques, verso de carte) sur lesquelles les **YouTube Shorts tournent en boucle** directement.

---

## 2. Inspiration : Ce qui fait le succès de WikiMasters
WikiMasters a dépassé les 300 000 utilisateurs actifs grâce à une formule simple :
* **Rareté indexée sur la réalité :** Plus un article est consulté, plus la carte est rare (6 niveaux : Commun, Peu Commun, Rare, Super Rare, Ultra Rare, Légendaire + variante *Shiny* à 1 %).
* **Stats dérivées des métadonnées :** Attaque et Défense générées automatiquement à partir de données objectives.
* **Gameplay actif (Duels) :** Utilisation des cartes en duel (QCM sur les articles dans WikiMasters).
* **Social & Rétention :** Ouverture régulière de boosters, troc de doublons, classements, partage des tirages.

---

## 3. Différences majeures à résoudre en Game Design
Passer de Wikipédia aux YouTube Shorts change profondément le design du jeu :

1. **Catalogue curaté vs Gacha infini :** Sur Wikipédia, presque tout article est jouable. Sur YouTube, 99 % des Shorts sont du bruit (spam, *brainrot*, clips sans intérêt). Le jeu doit reposer sur un **catalogue curaté / communautaire** de vidéos réellement marquantes.
2. **Réinventer le Duel :** Les Shorts ont peu de texte, donc un simple QCM encyclopédique ne fonctionne pas. Il faut concevoir une mécanique de duel adaptée au format vidéo (ex. *Higher/Lower* sur les vues/likes/dates, *Blind Test* / deviner la chute, combats de stats TCG, etc.).
3. **Droits & Monétisation :** Contrairement à Wikipédia (licence CC BY-SA), les Shorts appartiennent à des créateurs. La V1 doit rester **100 % gratuite** (embeds officiels YouTube uniquement, aucun téléchargement/réhébergement) afin d'éviter les frictions juridiques pendant la phase de validation.

---

## 4. Pistes de Rareté & Stats (À challenger et affiner)
Base de travail utilisée dans le premier POC (totalement ouverte à modification) :
* **6 niveaux de rareté :** `Commun (C)`, `Peu Commun (PC)`, `Rare (R)`, `Super Rare (SR)`, `Ultra Rare (UR)`, `Légendaire (L)` + variante **Shiny** sur les Légendaires.
* **Stats provisoires :** `ATK` basée sur les vues, `DEF` basée sur les likes (ou ratio d'engagement).
* **Idée à explorer (Rareté vivante) :** Une carte tirée en *Commun* pourrait évoluer si le Short explose en vues. Et un Short supprimé par son créateur pourrait devenir une carte collector **« Glitch / Archive »** plutôt qu'un écran noir.

---

## Documents liés
- [Index de la documentation](./index.md)
- [02 — Architecture YouTube Data API v3 & Sourcing Automatisé](./docs_02_architecture_youtube_et_sourcing.md) (curation du catalogue, quotas API et gestion du *link rot*)
- [03 — Retours du POC 3D & Contraintes UX (Mobile-First)](./docs_03_retour_poc_et_contraintes_ux.md) (validation de l'expérience booster/cartes 3D)
