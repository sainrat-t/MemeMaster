---
id: retour-poc-contraintes-ux
type: ux-retrospective
title: "03 — Retours du POC 3D & Contraintes UX (Mobile-First)"
description: "Retours du prototype ShortMasters 3D (Three.js, Tone.js) et contraintes techniques critiques sur iOS et Android pour la V1."
status: stable
tags:
  - poc
  - 3d
  - ux
  - mobile-first
  - ios
  - android
timestamp: 2026-11-21T09:05:44+01:00
---

# 03 — Retours du POC 3D & Contraintes UX (Mobile-First)

Un premier prototype fonctionnel (*POC ShortMasters 3D*) a déjà été testé sur desktop et mobile. Il a validé l'attrait du concept (« effet waouh » immédiat de voir un Short tourner en boucle sur une carte holo 3D), mais a révélé des contraintes techniques précises à intégrer dès le design de la V1.

---

## 1. Ce qui a très bien fonctionné (À conserver)
* **Le "Juice" d'ouverture :** Inclinaison 3D du booster, animation de déchirement, flash lumineux, explosion de particules (Three.js) colorée selon la meilleure rareté tirée, et effets sonores procéduraux (Tone.js).
* **Cartes 3D vivantes :** Reflet holographique dynamique couplé à l'angle de rotation 3D + verso de carte détaillé.
* **Inspection 360° :** Possibilité de cliquer/taper une carte pour l'isoler, la faire pivoter librement sur tous les axes et voir son verso.

---

## 2. Contraintes Mobiles Critiques (iOS & Android)
Ces points doivent impérativement guider l'architecture front-end de la V1 :

1. **Autoplay & Son sur Mobile :**
   * Les navigateurs mobiles bloquent l'autoplay avec son. Les Shorts doivent impérativement démarrer en **muet** (`autoplay=1&mute=1&playsinline=1&loop=1&playlist={VIDEO_ID}`) avec un bouton `🔇 / 🔊` dédié par carte (un seul Short sonore actif à la fois).
   * Afficher la miniature YouTube (`hqdefault.jpg`) en arrière-plan du conteneur vidéo pour éviter tout écran noir pendant le chargement de l'iframe.
2. **Performance & Gestion des Iframes :**
   * Charger 5 iframes YouTube simultanément fonctionne pour un booster, mais il faudra **démonter ou virtualiser** les iframes hors écran dans les écrans de collection / classeur (sinon crash mémoire sur mobile).
3. **Bug Safari iOS (3D + Iframes) :**
   * `backface-visibility: hidden` ne masque pas toujours proprement une `<iframe>` quand une carte est retournée à 180° sur iOS. Il faut masquer dynamiquement l'iframe (`visibility: hidden` / `opacity: 0`) dès que l'angle Y dépasse $90^\circ$.
4. **Navigation & Ergonomie Tactile :**
   * Utiliser `100dvh` (au lieu de `100vh`) pour éviter que les barres d'adresse mobiles ne coupent les boutons d'action en bas.
   * Sur desktop, les 5 cartes s'affichent bien en éventail 3D ; sur mobile, un **carrousel 3D navigable au swipe** (avec flèches/indicateurs) est indispensable pour que la carte reste lisible et manipulable.
   * Mettre `pointer-events: none` sur les iframes YouTube afin que les gestes de drag/swipe 3D ne soient pas capturés par le lecteur YouTube.

---

## Documents liés
- [Index de la documentation](./index.md)
- [01 — Vision & Concept : ShortMasters](./docs_01_vision_et_concept.md) (vision produit et expérience d'ouverture de booster)
- [02 — Architecture YouTube Data API v3 & Sourcing Automatisé](./docs_02_architecture_youtube_et_sourcing.md) (règles d'embed et métadonnées stockées en base)
