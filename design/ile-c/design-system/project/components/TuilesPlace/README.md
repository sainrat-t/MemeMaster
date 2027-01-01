# TuilesPlace

Les deux tuiles de 96 px en bas de La Place : OPEN pour ouvrir un pack, Téléphone pour sortir le téléphone.

**Dans l'app :** OPEN reprend la forme de `.openFab` en prod (`DioramaScreens.module.css`, `HomePage.tsx`), agrandie de 82 à 96 px ; Téléphone remplace la barre d'onglets.

- `ilec-open` : anneau qui se remplit pendant la recharge du prochain pack (SVG `pathLength="100"`, `stroke-dasharray="<pourcentage> 100"`, dégradé `ring-light` → `ring-mid` → `ring-dark` sur la piste `line`). Au centre : le ticket velours (`ticket`, liseré `ticket-brass`), le mot OPEN (style `open`), le minuteur. En haut à droite, le nombre de packs prêts (`ilec-badge--count`).
- `ilec-open--ready` ajoute le halo doré `shadow-glow` quand au moins un pack est prêt.
- `ilec-tile` + `ilec-tile__glyph` : tuile Téléphone, glyphe blanc sur `lagoon`, libellé 13 px, point de notification à droite si une appli attend.
- Les deux tuiles sont centrées, 20 px d'écart, 24 px du bas. Au-dessus, la bulle de Boby (`ilec-boby`) peut dire ce qui attend.
- OPEN existe aussi dans le téléphone (Boutique) : la tuile reste sur La Place.

**Le consommateur fournit :** le pourcentage de recharge, le minuteur (« 2h36 »), le nombre prêt, l'`aria-label` complet.

**À éviter :** un minuteur sans anneau ou l'inverse ; le mot EJECT (réservé au caméscope).
