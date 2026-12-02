# Prompt — Chantier « Planche des stickers de jeu »

> À coller dans une nouvelle session Claude Code ouverte sur le dépôt `mememaster`.

---

Tu es le designer des stickers de case du projet (Claude Code). Le projet pivote : MemeMasters, un TCG sur les YouTube Shorts, devient un **Fantasy Box-Office cinéma France**. Chaque cassette est un film à l'affiche, et chaque semaine le joueur aligne 5 films.

**Changement majeur : les stickers ne sont plus cosmétiques, ce sont des éléments de gameplay.** Ils font monter le multi de toute l'affiche (score = jetons × multi, façon *Balatro*). Ton chantier : **dessiner la nouvelle planche des 20 stickers de jeu**.

## Rôles (à respecter)

- **Toi** : design. Tu livres une planche HTML générée par un script dans `design/stickers/`, puis un brief pour Antigravity. **Aucun code dans `app/`, `web/` ou `backend/`.**
- **Antigravity** : dessiner les stickers dans la 3D (`CassetteTextures.js`), les shaders, le catalogue et tout le code.
- **La session principale** refond `docs/SPEC_V1.md` en parallèle et tient le manifeste : **ne modifie ni `docs/MANIFESTE_GAME_DESIGN.md` ni `docs/SPEC_V1.md`**. Si tu renommes un sticker ou proposes de changer un effet, liste-le dans ton README sous « À reporter dans le manifeste ».
- Une troisième session maquette en parallèle la cassette avec l'affiche du film (`design/cassette-affiche/`) : ne touche pas à ce dossier.

## À lire d'abord

1. `docs/MANIFESTE_GAME_DESIGN.md` :
   - §5 en entier : règles, 3 familles, **catalogue des 20 au §5.3**, tampons cosmétiques au §5.4 ;
   - §9 : la formule jetons × multi, et **la table des synergies au §9.3**, qui dit ce que chaque surcharge permet de déclencher ;
   - §7 : au reveal, un sticker affiche tout de suite ce qu'il vaut en jeu ;
   - §0 : *un film vaut par ce qu'il apporte à l'affiche*. C'est la raison d'être de ces stickers.
2. Les planches existantes, qui donnent le style, la technique et le niveau d'exigence :
   - `design/stickers/build-stickers.mjs` → `collection-permanente.html` : stickers en SVG statiques, finitions de plus en plus riches avec la rareté (du papier mat au holo pailleté) ;
   - `design/stickers/build-founders.mjs` → `collection-founder.html` : la marque de collection, et le sélecteur de rythme qui recalcule les chances (1, 3 ou 6 boosters par jour).
   
   Pour modifier une planche, on modifie son script et on le relance. L'entrée `stickers` de `.claude/launch.json` sert le dossier.
3. Les contraintes 3D, en lecture seule, dans `app/src/poc/scene/CassetteTextures.js` : `drawCollectorSticker`, `computeAnimatedStickerState`, le canvas de couvercle en 768×1152 et ses zones de stickers. Le sticker `first_tape` (piste A, étiquette de cassette familiale écrite à la main) montre le niveau de finition attendu.

## La règle d'or visuelle (actée)

**Aucun chiffre, pourcentage ou texte de règle sur le visuel.** Chaque sticker est un **objet de cinéma** qui *évoque* son pouvoir : talon de ticket, visa d'exploitation, sceau de critique, laurier de festival, lettres de marquise, tirage cyanotype, amorce de pellicule, tampon de prolongation… La règle exacte s'affiche dans l'app, pas sur le sticker. On peut ainsi rééquilibrer le jeu sans toucher aux assets 3D.

Les noms propres sont permis. `marquee_cameo` porte le nom d'un acteur et `cyanotype_auteur` celui d'un réalisateur, piochés au tirage et stockés sur l'exemplaire : dessine-les comme des gabarits dont le texte change.

## Ce que la planche doit résoudre

1. **Les 20 visuels** du catalogue §5.3, avec la finition de leur rareté : Common 5, Uncommon 5, Rare 4, Epic 3, Legendary 2, Mythic 1.
2. **Une grammaire visuelle des familles**, lisible sans un seul chiffre : inconditionnel (bonus garanti), conditionnel (pari sur la semaine du film), surcharge (ajoute un trait pour une synergie), joker (`carte_blanche`). Par exemple une forme, un support ou une matière par famille. Le joueur doit savoir **de quelle sorte de sticker il s'agit au premier coup d'œil**, et la rareté se lire par la finition, comme avant.
3. **La ligne de règle affichée dans l'app** pour chaque sticker, au reveal et dans la fiche. Elle est courte et chiffrée, par exemple « +0,2 multi si le film joue sa semaine de sortie ». Pas de texte de remplissage (règle de Thibaut) : la ligne donne l'effet et sa condition, rien d'autre. Pour une surcharge, indique les synergies qu'elle peut déclencher.
4. **Un nom affiché en français** pour chaque sticker. Les codes du §5.3 sont des propositions : tu peux en proposer de meilleurs, à lister dans « À reporter dans le manifeste ».
5. **Les taux de drop par sticker.** La densité totale est de 10 % par carte, répartie par rareté : Common 5,4 %, Uncommon 2,6 %, Rare 1,3 %, Epic 0,54 %, Legendary 0,15 %, Mythic 0,01 %. Répartis chaque part entre les stickers de la rareté, avec des taux un peu différents comme dans la collection permanente actuelle. Ajoute la colonne « 1 booster sur N » et le sélecteur de rythme de la planche Founder, à 2 ou 3 boosters par jour.
6. **Une maquette de la ligne de règle au reveal** : la cassette, le sticker qui se pose, et la valeur en jeu qui s'affiche. Une seule vignette suffit.
7. **La section « Tampons »**, séparée et clairement marquée sans effet de jeu : `UPGRADED — was X`, `DERNIÈRE SÉANCE {date}` (nouveau, à dessiner), `first_tape`, `day_one`, `god_pull`, `No. XXX/NNN`. Ils n'occupent pas les 3 places de stickers.

## Questions à poser à Thibaut (ne pas trancher seul)

- **L'ancienne collection permanente** (20 stickers cosmétiques : `rewind`, `price_tag`, `llama`…) est remplacée par le catalogue de jeu. Faut-il en recycler des visuels, ou les retirer purement ?
- **Les 9 stickers Founder à tirage** (`first_comment` … `numero_uno`), qui étaient cosmétiques : deviennent-ils des tampons sans effet, des stickers de jeu, ou sont-ils abandonnés ? `day_one` reste un tampon.

## Livrables

1. `design/stickers/build-stickers-jeu.mjs` → `design/stickers/collection-jeu.html`. Publie aussi la planche en artifact privé pour que Thibaut puisse la partager.
2. Une section dans un `design/stickers/README.md` (à créer) : les choix, la grammaire des familles, les questions ouvertes, et la liste « À reporter dans le manifeste ».
3. **Montre la planche à Thibaut et attends son verdict.**
4. Après validation seulement : `design/stickers/PROMPT_ANTIGRAVITY_STICKERS_JEU.md`, le brief d'intégration. Il couvre le dessin dans `CassetteTextures.js` (les 20 stickers et le nouveau tampon), les effets de shader nouveaux, les gabarits à texte variable des deux stickers paramétriques, et le remplacement de la collection permanente dans la table `stickers`.

C'est terminé quand Thibaut a validé la planche et que le brief Antigravity est écrit.
