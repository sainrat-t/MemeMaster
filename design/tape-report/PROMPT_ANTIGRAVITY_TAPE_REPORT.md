# Prompt pour Antigravity — Tape Report : montées de rareté et Lost Media

> Rédigé le 24/11/2026 par Claude Code (game design et UX-UI de l'app). Antigravity code tout : pipeline, backend, scène 3D et front. Une question de règle ou d'écran va à Thibaut, pas dans le code.

## Le brief

Deux événements changent une cassette après son tirage : **sa rareté monte**, ou **son Short disparaît de YouTube** (Lost Media). Aujourd'hui, le refresh du catalogue les applique en silence. Désormais, après chaque refresh, le joueur reçoit une notification, puis une séquence animée à sa première ouverture de l'app : le **Tape Report**. Au lancement, **Thibaut déclenche le refresh à la main**, sans jour fixe. Chaque cassette changée y a son animation : **RE-RECORD** pour une montée, **ERASED** pour une Lost Media.

Autre changement de fond : **une Lost Media perd toutes ses données YouTube** (titre, créateur, miniature, stats), parce que les Developer Policies de l'API YouTube limitent leur conservation à 30 jours et qu'une vidéo supprimée ne peut plus être rafraîchie. Elle ne garde que nos propres données.

Lis d'abord, dans cet ordre :
1. [`docs/MANIFESTE_GAME_DESIGN.md`](../../docs/MANIFESTE_GAME_DESIGN.md) : **§19** (nouveau), puis §3.2bis et §0 (mis à jour).
2. La planche [`tape-report.html`](tape-report.html) (à ouvrir dans un navigateur ; aussi publiée pour Thibaut) : la push, l'ordre du report, le storyboard des deux animations, le récap, la cassette effacée dans l'app, et le texte de référence. Elle est générée par [`build-tape-report.mjs`](build-tape-report.mjs).

## Ce qui change par rapport à l'existant

| Aujourd'hui (`maintenance_worker.py`) | Maintenant (§19) |
|---|---|
| Refresh hebdo planifié (docs_02) | Refresh **lancé à la main** par Thibaut, sans jour fixe, au moins tous les 30 jours |
| Lost Media dès le 1er échec | 1er échec : carte **suspendue** (hors tirages). Échec suivant, **au moins 7 jours après le 1er** : **Lost Media**. Vidéo revenue entre-temps : retour dans le pool |
| Intégration désactivée = Lost Media | Intégration désactivée ou blocage régional : **pas** une Lost Media. Suspendue et envoyée en revue de curation |
| Titre, chaîne, miniature et stats conservés | **Effacés** au passage en Lost Media, partout |
| Montées et pertes appliquées en silence | Journal des changements par carte → push groupée + Tape Report |
| Les cartes `lost_media` restent dans les barres d'archétype | Elles sortent du total pour ceux qui ne les ont pas |
| Offres d'échange inchangées | Offres ouvertes contenant la carte annulées (montée ou effacement) |

## 1. Pipeline et backend

1. **Déclenchement du refresh** : à la main par Thibaut au lancement, depuis la console d'admin (bouton ou commande, à toi de voir). Il pourra être planifié plus tard.
   - Chaque refresh qui change des cartes produit un Tape Report pour leurs propriétaires.
   - Il doit tourner **au moins tous les 30 jours** (conservation des données YouTube) : la console doit montrer la date du dernier refresh et prévenir avant l'échéance.
2. **Suspension puis Lost Media** :
   - le refresh vérifie aussi les cartes suspendues (aujourd'hui il ne lit que `status = 'active'`) ;
   - une carte suspendue ne devient Lost Media qu'à un échec constaté **au moins 7 jours** après le premier : il faut donc garder la date du premier échec. Un refresh relancé plus tôt ne la fait pas basculer ;
   - une carte suspendue sort des tirages ; une carte suspendue ou Lost Media ne monte plus ;
   - **Lost Media est définitif**, même si la vidéo revient plus tard.
3. **Effacement des données YouTube** au passage en Lost Media : titre, nom et ID de chaîne si on ne peut pas les garder, miniature, vues, likes, commentaires, engagement. Partout où ils sont copiés : catalogue, historiques d'échange, notifications déjà envoyées, Hall of Fame, caches.
   - **À confirmer avec Thibaut et le juriste avant de coder la suppression** : le texte exact de la section III.E.4 des Developer Policies, et si l'ID vidéo et l'ID de chaîne peuvent être gardés (ils servent de clé aujourd'hui).
4. **Ce que la carte garde** : rareté (figée), archétype, tag, numéro `MM-DV`, date du tirage, **date d'effacement** (nouveau champ), case et finition, stickers, numéro de série, `PROPOSÉ PAR`, « Échangé avec ».
5. **Compteur `{N} COPIES LEFT`** : nombre d'exemplaires non recyclés de la carte, tous joueurs confondus. Exposé sur la carte, dans la bibliothèque, à l'échange et sur la feuille de recyclage. Il rejoint le besoin « rang de possession » déjà listé dans `design/app/README.md`.
6. **Journal des changements** : une ligne par carte et par refresh (type `upgrade` ou `erased`, ancienne et nouvelle rareté, date). Le Tape Report d'un joueur = les changements de ses cartes depuis son dernier report vu. Un joueur absent pendant plusieurs refresh reçoit un seul report cumulé.
7. **Endpoints** à ta main, par exemple : lire le report en attente du joueur (dans l'ordre d'affichage, point 3 du §3), et le marquer comme vu.
8. **Ordre du report** : effacements d'abord, puis montées de la plus petite à la plus grosse (nouvelle rareté, puis nombre de niveaux gagnés). Une entrée par carte, avec le nombre d'exemplaires du joueur.
9. **Offres d'échange ouvertes** qui contiennent une carte montée ou effacée : annulées, les deux joueurs notifiés.
10. **Barres d'archétype** : une Lost Media sort du total pour les joueurs qui ne l'ont pas ; elle reste comptée pour ceux qui l'ont.
11. **Wishlist** : une Lost Media y est marquée `TRADE ONLY`. Le craft l'exclut déjà (§18.2) ; à vérifier.
12. **Recyclage** : ×2,5 (déjà dans `card_presenter.py`). Chaque recyclage fait baisser le compteur.
13. **Badge Archivist** : paliers à 1, 10 et 25 Lost Media différentes possédées au total. Pas de récompense en Spools pour l'instant.
14. **Notifications** :
    - une seule push par refresh et par joueur, envoyée à la fin du refresh mais jamais la nuit (entre 22 h et 9 h, heure locale du joueur, elle part à 9 h), seulement si ses cartes ont changé ;
    - une ligne par événement dans la table `notifications`, qui ouvre la cassette ;
    - textes figés au §19.4 et dans la planche, à reprendre mot pour mot. Une push ou une ligne d'effacement ne cite **jamais** le titre.

## 2. Scène 3D

Deux nouvelles animations, jouées par le Tape Report. Même grammaire que le reveal (cassette, puis case). Storyboard, durées et sons : §19.6 et planche.

1. **RE-RECORD** (~3 s, +1 s par niveau supplémentaire) :
   - lignes de tracking sur la coque, puis la nouvelle couleur la remplit d'un bout à l'autre, comme une tête d'enregistrement qui passe ;
   - les bobines s'emballent avec l'effet de reveal (`cassetteReveal`) de la nouvelle rareté ;
   - un passage par niveau gagné ;
   - le tampon `UPGRADED — was X` se plaque **sur la case**, avec le geste des stickers (`playStickerSlapAnimation`). Aujourd'hui `CassetteTextures.js` le dessine sur le label de la cassette : c'est le moment de le déplacer (§3.2bis).
2. **ERASED** (~5 s) :
   - l'écran du caméscope passe à la neige, puis à l'écran bleu `NO SIGNAL` ;
   - les bobines freinent net ; la bande visible dans la fenêtre passe du brun au gris ; le titre manuscrit s'efface à la gomme, il reste les lignes vides ;
   - la cassette pivote : au dos, le **curseur de protection REC/SAVE** (nouveau détail du modèle) claque sur SAVE ;
   - elle revient de face ; tampon rouge `ERASED` daté, en diagonale sur la case.
3. **Nouveaux états permanents** d'une cassette effacée : label vide (lignes seules), bande grise, curseur sur SAVE, tampon `ERASED` avec la date d'effacement (tampon mécanique, hors plafond de 3 stickers).
4. **Caméscope** : PLAY SHORT sur une cassette effacée ne charge **aucun** lecteur YouTube. Écran bleu `NO SIGNAL`, `ERASED`, la date ; le bandeau du bas affiche le numéro `MM-DV`, la rareté et l'archétype.
5. **Version courte** (mode rapide, réduction de mouvement) : fondu de l'ancien état au nouveau, tampon posé sans geste, bandeau final.
6. Les deux animations doivent tourner dans `/lab`, comme `REVEAL FX` et `RECYCLE FX`.

## 3. Front

1. **Déclenchement** : à la première ouverture de l'app après un refresh qui a changé des cartes du joueur, le Tape Report s'affiche **avant HOME**, une seule fois. La push l'ouvre aussi.
   - App ouverte sur un lien (échange, partage) : le report attend le prochain passage sur HOME.
   - Jamais pendant une ouverture de pack.
2. **Habillage**, comme l'écran d'ouverture : puce LCD `TAPE REPORT · {i}/{total}`, `SKIP ALL`, une barre de progression par cassette, bandeaux dans le rail bas (`.stage-footer-bar`), `TAP TO CONTINUE` sur l'état final.
3. **Toutes** les cassettes changées sont animées, une par une. Tap sur l'état final : la suivante. `SKIP ALL` : le récap directement.
4. **Récap** (planche, section « Après le report ») : puce `TAPE REPORT · {date}`, une ligne par carte (×N si plusieurs exemplaires), chaque ligne ouvre sa cassette, `DONE` mène à HOME. Une cassette effacée y apparaît sans titre.
5. **Aucune valeur** (Spools, recyclage) dans les animations ni dans le récap.
6. **Cassette effacée partout** : caddy, vitrine, détail `/tape/:cardId`, J-card verso (`ERASED {date}` et compteur à la place des stats), bibliothèque (fiche `ERASED` sans titre ni vidéo), partage (le rendu montre la cassette effacée, le lien mène à la fiche), échange (compteur visible).
7. **Feuille de recyclage** d'une cassette effacée : `{N} copies left. {N-1} after this one.` avant la confirmation, en plus des avertissements existants.
8. **Écran Notifications** : lignes `{title} → {RARITY} · pulled as {RARITY}` et `Tape erased · {N} copies left`.

Garde le langage visuel des autres écrans : [`design/app/HANDOVER_DEV.md`](../app/HANDOVER_DEV.md) §5 et §6. Chaque texte affiché est une action, une donnée ou une conséquence.

## 4. Mesures

- `tape_report_shown` (nombre de cassettes, dont effacées), `tape_report_item_view`, `tape_report_skip_all` (à quelle cassette), `tape_report_done` ;
- `tape_report_push_open` ;
- `lost_media_recycled` et `lost_media_traded` (pour suivre le compteur et la valeur ressentie).

## 5. C'est fini quand

- [ ] Une vidéo supprimée est suspendue au 1er refresh, devient Lost Media à un refresh lancé au moins 7 jours plus tard (pas avant), et revient dans le pool si elle réapparaît entre les deux.
- [ ] Thibaut peut lancer le refresh à la main ; la console affiche la date du dernier refresh.
- [ ] Une vidéo à intégration désactivée est suspendue et part en revue de curation, sans tampon ERASED.
- [ ] Une Lost Media n'affiche plus aucun titre, créateur, miniature ni stat, nulle part dans l'app.
- [ ] Le compteur `{N} COPIES LEFT` est juste et baisse à chaque recyclage.
- [ ] Un joueur dont une carte a monté reçoit une push après le refresh, puis le Tape Report avant HOME à sa première ouverture, une seule fois.
- [ ] L'ordre est respecté : effacements, puis montées croissantes.
- [ ] RE-RECORD fait un passage de couleur par niveau gagné et pose `UPGRADED — was X` sur la case.
- [ ] ERASED enchaîne neige → gomme → curseur SAVE → tampon, puis `ERASED · {N} COPIES LEFT`.
- [ ] `SKIP ALL` mène au récap ; `DONE` mène à HOME.
- [ ] PLAY SHORT sur une cassette effacée affiche `NO SIGNAL` sans charger de lecteur YouTube.
- [ ] Les offres d'échange ouvertes sur une carte montée ou effacée sont annulées et les deux joueurs prévenus.
- [ ] Réduction de mouvement : version courte des deux animations.
- [ ] En dev, on peut simuler un refresh sur un compte de test (une montée de plusieurs niveaux, un effacement, la règle des 7 jours) et voir push, Tape Report et récap de bout en bout, sans toucher au vrai catalogue.

## 6. Ce qui n'est pas encore tranché

- **Conservation des données YouTube** : texte exact de la règle et sort des ID (point 3 du §1), avec le juriste.
- **Récompense du badge Archivist** : à fixer avec la liste des succès.
- **Score de Culte** : `compute_rarity` ne lit que les vues, alors que le §3.2 prévoit quatre facteurs. Hors de ce brief, ne rien changer pour l'instant.
