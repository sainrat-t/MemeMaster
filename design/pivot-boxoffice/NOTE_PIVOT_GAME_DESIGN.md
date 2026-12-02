# Pivot Fantasy Box-Office — stress-test et arbitrages (01/12/2026)

**Statut : reporté dans le manifeste refondu le 02/12 ([`docs/MANIFESTE_GAME_DESIGN.md`](../../docs/MANIFESTE_GAME_DESIGN.md)), qui fait référence. Cette note garde l'analyse et l'historique des itérations.** Arbitrages A, B et C tranchés le 01/12 ; pool large et formule jetons × multi le 02/12 (§0.2, §1.3, §2.3). Le reste est une proposition à vérifier en playtest (§6).** Réponse au brief de pivot (MemeMasters Shorts → Fantasy Box-Office cinéma France).

Modèle chiffré : [`model.mjs`](model.mjs). Lancer `node design/pivot-boxoffice/model.mjs` (ou `scoring`, `boosters`, `opt`). Le pool est synthétique, calé sur des ordres de grandeur France (≈ 8,5 M séances/an soit ≈ 160 000/semaine, 6 à 8 sorties ≥ 100 copies/semaine, ≈ 13 films FR sur 35). **À recaler sur 4 semaines réelles d'api-cinema** avant d'acter les barèmes.

---

## 0. En bref

### 0.1 Les réponses aux 4 chantiers

1. **Scoring.** L'exemple du brief, « 3 100 séances = blockbuster », est un chiffre **journalier** : en séances hebdo réelles (≈ 23 000 pour le n°1), `1 pt / 10 séances` donne 2 300 pts au n°1 contre 90 à un art et essai. Formule retenue le 02/12 : **Score = Jetons × Multi**, façon Balatro. Les **jetons** sont la vraie performance de chaque film (paliers de séances + Top 20). Le **multi** vient de l'affiche entière : synergies, cases et stickers des 5 films. Un film médiocre vaut par ce qu'il apporte au multi de toute l'affiche (§1.3).
2. **Boosters.** La prémisse « on tire 3 fois le pool par semaine » est fausse. La courbe de rareté concentre la valeur : à 3 packs/jour, on a 99 % des nouveautés Common mais **36 % de la Legendary et 29 % de la Mythic** au lock. Le vrai problème, c'est l'écart entre le joueur actif qui achète des packs sans plafond et l'occasionnel (80 % contre 46 % du top 5 possédé). Garder **5 cartes/pack**, passer à **2 packs gratuits/jour + le pack de la routine**, ajouter **1 slot nouveauté par pack**. Pas de plafond sur les packs achetés (décidé), Location reportée après la V1 (§2).
3. **Synergies.** 10 synergies en 4 familles, en **+multi**, calibrées pour peser autant que les stickers ; **1 synergie max par famille**, **2 surcharges max par synergie**. Les conditions se lisent toutes **au lock**, sur des données figées (§3).
4. **Ciné-Clubs.** **Duels 1v1 hebdo (3/1/0)**, départage au box-office cumulé. Plus **10 angles morts**, dont 4 P0 : la source du Top 20, la définition des séances comptées, le gel des cartes alignées et la fenêtre de 22 h, qu'on supprime en injectant les nouveautés **au lock (mardi 17h01)** et non mercredi 15h (§4).

### 0.2 Décisions du 01/12 (Thibaut)

| # | Arbitrage | Décision |
|---|---|---|
| A | Plafond de packs achetés en Spools | **Pas de plafond**, la décision du 30/11 tient. Un joueur qui vide ses Spools pour gagner une semaine n'en a plus pour la suivante : c'est son pari. L'écart entre actif et occasionnel (80 % contre 46 % du top 5 possédé) est à mesurer en playtest |
| B | Finitions et rareté | **Finitions et stickers tombent indépendamment de la rareté.** Le système de case doit pouvoir accueillir de nouvelles cases plus tard (§1.4) |
| C | Score des finitions et stickers | **Oui. Les stickers ne sont plus cosmétiques** : comme les cases, ils sont du gameplay. Le plaisir visé : dropper un film avec une case spéciale et des stickers, et savoir déjà qu'il va rapporter (§1.5) |
| — | Location | **Pas en V1**, à reprendre plus tard |
| — | Mardi soir | **Rien avant le Tape Report** (02/12) : ni score, ni indicateur. On attend le mercredi |
| — | Pool droppable | **Large** (02/12) : environ 200 films tournants, environ 20 entrées et 20 sorties par semaine, séances totales stables. Règles proposées en §2.3 |
| — | Valeur d'un film | **Ce qu'il apporte à l'affiche, pas ses propres points** (02/12). Un film médiocre peut compléter un combo de genre, partager un acteur avec le blockbuster du moment et porter une case et des stickers qui multiplient toute l'affiche : c'est la magie du jeu. D'où la formule jetons × multi (§1.3). La place Pépite est abandonnée |

---

## 1. Chantier 1 — Stress-test de la formule

### 1.1 Le constat d'échelle

| | Séances/semaine (modèle) | `1 pt / 10 séances` |
|---|---|---|
| Film n°1 du pool | ≈ 22 600 | 2 260 |
| Film médian (n°18) | ≈ 2 950 | 295 |
| Film n°35 | ≈ 900 | 90 |
| Total du pool | ≈ 160 000 | — |

Écart de 25 pour 1 entre le premier et le dernier. Tout bonus plat est donc soit négligeable en haut, soit écrasant en bas : aucun réglage du `Bonus Case` ne corrige les deux à la fois.

### 1.2 Six archétypes sous trois formules

Score relatif au deck 1 (médiane sur 400 semaines, [p10–p90]) · part du score due à la case. Ce tableau explique pourquoi la formule du brief ne tient pas. La dernière colonne est ma première proposition, où chaque sticker ne multipliait que son propre film : elle est remplacée par la formule jetons × multi (§1.3).

| Archétype | Brief, échelle du brief | Brief, séances réelles | 1re proposition (abandonnée le 02/12) |
|---|---|---|---|
| 1 · 5 blockbusters nus (Standard, 0 sticker) | ×1,00 | ×1,00 | **×1,00** |
| 2 · 5 petits films (2 Glitch, 3 Gold) + 1 sticker +20 % chacun | ×2,18 · case 77 % | ×0,90 · case 50 % | **×1,32 · case 30 %** |
| 2b · 5 petits films Standard + 1 sticker +20 % chacun | ×0,51 | ×0,46 | **×0,93** |
| 3 · Cheval de Troie : 3 indés + 2 blockbusters « < 300 salles » | ×0,85 | ×0,84 | **×1,19** |
| 4 · Exception culturelle (5 FR les plus programmés) | ×0,64 | ×0,61 | **×0,92** |
| 5 · Plafond God Roll : 5 blockbusters Glitch + 3 stickers | ×5,59 · case 62 % | ×3,00 | **×3,29** |
| 6 · Réaliste actif : 5 blockbusters, 1 Gold, 1 sticker | ×1,28 · case 17 % | ×1,12 | **×1,10 · case 3 %** |

Lecture :
- **Formule du brief, à son échelle** : la case fait 77 % du score des petits films et le God Roll vaut 5,6 decks nus. Le classement hebdo devient une loterie de finitions.
- **Formule du brief, séances réelles** : le top 5 brut gagne toujours. Exception culturelle et Circuit Indé sont injouables, et les synergies ne servent à rien.
- **1re proposition** : les decks thématiques bien construits arrivent entre ×0,9 et ×1,2 du top 5 brut. La case pèse 3 % chez un joueur réaliste et rend surtout service aux petits films. Le God Roll reste à ×3,3, un plafond quasi inatteignable (5 Glitch + 15 stickers).

**Optimiseur, 1re proposition** (meilleur deck parmi les 324 632 combinaisons, toutes cartes Standard) : il bat le « top 5 brut + ses synergies » de **×1,13 en médiane** (p90 ×1,27). Construire son affiche rapporte, sans transformer un mauvais film en bon. Avec une collection partielle (les raretés hautes manquent), Circuit Indé et Exception culturelle deviennent les plans B naturels : c'est la mécanique de rattrapage voulue.

### 1.3 Formule retenue : jetons × multi (02/12)

```
Jetons = Σ sur les 5 films (Pts Séances + Palier Top 20)
Multi  = (1 + synergies + Σ des +multi des cases et stickers des 5 films) × les ×multi rares
Score de l'affiche = Jetons × Multi
```

**Le principe : les gros films font les jetons, les petits films peuvent faire le multi.** Une case ou un sticker ne multiplie pas son propre film : il fait monter le multi de **toute l'affiche**. Un film médiocre (60 jetons) qui porte une Gold (+0,4) et complète une Quinte de genre (+1,0) peut rapporter plus que le n°3 du box-office, parce que ces +1,4 s'appliquent aux jetons des quatre autres.

**Jetons : paliers de séances (+50 environ à chaque fois que les séances font ×1,5)**

| Séances sur la semaine | Jetons |
|---|---|
| ≥ 24 000 | 400 |
| 16 000 – 23 999 | 350 |
| 11 000 – 15 999 | 300 |
| 7 500 – 10 999 | 250 |
| 5 000 – 7 499 | 200 |
| 3 200 – 4 999 | 160 |
| 2 000 – 3 199 | 120 |
| 1 200 – 1 999 | 90 |
| < 1 200 | 60 |

**Palier Top 20** (en jetons) : #1 **+200** · #2–3 **+150** · #4–10 **+100** · #11–20 **+50** · au-delà **+0**.

**Multi : deux sortes de bonus, comme dans Balatro**
- **+multi** (additifs) : la plupart des cases, des stickers et toutes les synergies. Ils s'additionnent.
- **×multi** (multiplicatifs) : seulement la case Glitch et les stickers Legendary et Mythic. Ils multiplient le total. Leur rareté suffit à les contenir : 1 Glitch tous les 4 à 5 mois, 1 sticker Legendary pour environ 670 cartes.

| Source | Valeur |
|---|---|
| Case | Standard +0 · Foil **+0,1** · Prismatique **+0,2** · Gold **+0,4** · Glitch **×1,5** |
| Sticker selon sa rareté | Common **+0,1** · Uncommon **+0,2** · Rare **+0,3** · Epic **+0,5** · Legendary **×1,5** · Mythic **×2** |
| Synergie | +0,3 à +1,0 (table §3.2) |

Les valeurs des stickers par rareté sont un **ordre de grandeur pour le modèle**. Chaque sticker garde sa condition propre (Prime Time, Sceau Critique, L'Increvable…), résolue au Tape Report sur **son** film. Quand la condition est remplie, le bonus s'applique au multi de toute l'affiche.

**Ce que donne la simulation** (pool d'environ 200 films ; joueurs à 3 packs/jour ; meilleur deck de chacun parmi ses cartes ; score rapporté au top 5 brut, sans case ni sticker)

| Ancienneté de la collection | Score du meilleur deck : médiane [p10 – p90] | Multi médian | dont synergies | Meilleurs decks avec au moins 1 petit film (≤ 90 jetons) |
|---|---|---|---|---|
| 1 semaine | ×1,79 [1,40 – 2,41] | 3,2 | +1,3 | 95 % |
| 3 semaines | ×2,45 [2,02 – 3,16] | 4,1 | +1,5 | 83 % |
| 6 semaines | ×3,15 [2,28 – 4,56] | 4,8 | +1,1 | 95 % |

Lecture :
- **La magie fonctionne** : presque toutes les meilleures affiches contiennent en moyenne 1,4 à 1,8 petit film, choisi pour son multi et non pour ses séances.
- **Les combos d'affiche pèsent autant que les stickers** : les synergies apportent un tiers à la moitié du multi ajouté. Dans une première calibration, avec les valeurs en pourcentage, elles ne pesaient presque rien (+0,2 sur +2) ; je les ai donc remontées.
- **Il n'y a pas de plafond.** La ×1,5 du Glitch et les stickers Legendary et Mythic sont trop rares pour faire exploser les scores. L'écart entre joueurs (p90 / p10 ≈ 1,5) reste à vérifier en playtest.
- **Le multi grimpe avec l'ancienneté de la collection.** Le modèle surestime cet effet : il tire tout sur le pool du jour, alors qu'en vrai, les films archivés emportent leurs stickers hors du jeu. L'archivage fait office de remise à zéro naturelle. L'écart entre vétéran et nouveau joueur reste à mesurer (§6).

**Autres règles :**
- **5 films différents par affiche.**
- **La rareté ne compte pas dans le score.** Elle ne règle que la rareté au drop. Un Common qui perce gagne ses jetons, son tampon `UPGRADED` et sa valeur d'échange.
- **Le Score Critique n'entre pas dans les jetons.** Il ne joue qu'à travers les stickers (Sceau Critique, Plaisir Coupable).

### 1.4 Finitions, indépendantes de la rareté (acté le 01/12)

Le §4.1 actuel réserve Gold aux Legendary+ et Glitch aux Iconic : transposé au cinéma, les finitions fortes ne tomberaient que sur les blockbusters, déjà les mieux notés. Les finitions sont donc tirées **par carte, quelle que soit la rareté** : Foil 6 %, Prismatique 2 %, Gold 0,5 %, Glitch 0,05 %. À 15 cartes/jour, ça donne environ 1 Foil/jour, 2 Prisma/semaine, 1 Gold toutes les 2 semaines et 1 Glitch tous les 4 à 5 mois. Le barème de recyclage (§10.5, invariant f < 100 %) est à revérifier dans `design/economy/econModel.js` avec ces taux.

**Ajouter de nouvelles cases sans tout rééquilibrer : des paliers de case.** Le multi et le multiplicateur de recyclage appartiennent au **palier**, pas à la case. Une case n'est qu'un visuel rangé dans un palier, avec son propre taux de drop, sur le modèle de la table `stickers`.

| Palier | Multi | Recyclage | Cases aujourd'hui | Budget de drop du palier |
|---|---|---|---|---|
| 0 | +0 | ×1 | Standard | le reste |
| 1 | +0,1 | ×1,5 | Foil | 6 % |
| 2 | +0,2 | ×2,5 | Prismatique | 2 % |
| 3 | +0,4 | ×5 | Gold | 0,5 % |
| 4 | ×1,5 | ×10 | Glitch | 0,05 % |

- Une nouvelle case (événementielle, saisonnière, collab) **entre dans un palier existant** et **prend sur le budget de drop de ce palier**. Par exemple, une case Halloween de palier 2 fait passer Prisma de 2 % à 1,5 % pendant l'événement. La puissance totale et l'économie ne bougent pas, il n'y a rien à rééquilibrer.
- **Aucune case au-dessus du palier 4** : c'est le garde-fou contre l'inflation de puissance. Une case encore plus rare se distingue par son visuel ou sa numérotation, jamais par un multi plus fort.
- Côté données : une table `case_finishes` (code, palier, taux de drop, visuel, fenêtre d'activité) et une table `case_tiers` (multi, recyclage). C'est à confier à Antigravity.

### 1.5 Stickers de jeu et plaisir du reveal (acté le 01/12)

Les 20 stickers permanents deviennent du **gameplay**, au même titre que la case. Ils restent tirés indépendamment de la rareté (10 % par carte, tirage indépendant, 3 maximum par case). Le §4.6 « 100 % cosmétique » est à réécrire.

Pour que le reveal donne ce plaisir (« je sais déjà que ce film va me rapporter ») :
- **Au reveal**, une case spéciale ou un sticker affiche tout de suite ce qu'il vaut en jeu : « +0,4 multi sur toute ton affiche », « +0,3 multi si ce film entre dans le Top 20 ». Ce sont des données, pas de la décoration.
- **Le walkout se déclenche aussi sur la valeur de jeu**, plus seulement sur la rareté. Un film Common qui sort avec une Gold et deux stickers mérite sa mise en scène. Le reveal peut aussi signaler un lien avec l'affiche en cours (« même acteur que ton blockbuster », « 3e Horreur de ta collection »), puisque c'est là que se joue la valeur d'un petit film.
- **Les tampons restent cosmétiques et à part** : `first_tape`, `day_one`, `god_pull`, `UPGRADED`, `No. XXX/NNN` n'ont aucun effet de jeu et n'occupent pas les 3 places de stickers. Sinon, s'inscrire tôt donnerait du score.

Sur le pay-to-win : c'est vrai en V1, où tout est gratuit. La seule limite est le jour où des packs ou des Spools se vendent contre de l'argent réel. Même au hasard, payer plus de tirages, c'est acheter plus de chances d'avoir de la puissance, et le §17.2 (revue juridique) s'applique alors.

---

## 2. Chantier 2 — Cadence des boosters

### 2.1 Ce que donne la simulation

Fenêtre de 6 jours (mercredi 15h → mardi 17h), pool de 35 films (quotas §2.2) + 7 nouveautés S+1, courbe de rareté actuelle (§3.3) avec film uniforme dans sa rareté. « P(nouv. X) » = probabilité de posséder au lock la nouveauté de cette rareté.

| Cadence | Cartes | Pool vu | P(nouv. C/U) | P(nouv. E) | P(nouv. L) | P(nouv. M) | Doublons | Top 5 possédé |
|---|---|---|---|---|---|---|---|---|
| Brief : 5 × 3/jour | 90 | 76 % | 99 % | 51 % | 36 % | 29 % | 65 % | 56 % |
| **Actuel, actif** (modèle 30/11, packs achetés sans plafond) : 5 × 7,3/jour | 219 | 90 % | 100 % | 83 % | 57 % | 56 % | 83 % | **80 %** |
| **Actuel, occasionnel** : 5 × 3/jour, 5 jours sur 7 | 64 | 67 % | 92 % | 36 % | 23 % | 19 % | 56 % | **46 %** |
| Alternative du brief : 3 × 2/jour | 36 | 51 % | 79 % | 24 % | 17 % | 12 % | 40 % | 31 % |
| **Proposé, actif** : 5 × (2 gratuits + routine) + slot nouveauté | 90 | 72 % | 100 % | 79 % | 44 % | 30 % | 66 % | 48 % |
| Proposé, actif + 2 packs achetés/jour (plafond) | 150 | 83 % | 100 % | 92 % | 65 % | 46 % | 77 % | 63 % |
| Proposé, occasionnel : 5 × 2/jour, 5 jours sur 7 + slot | 43 | 53 % | 98 % | 55 % | 24 % | 16 % | 48 % | 28 % |

**Taille du pool droppable.** Les chiffres ci-dessus portent sur un pool de 35 films + 7 nouveautés, l'hypothèse du brief. Le 02/12, on est passé à un **pool large d'environ 200 films** : voir §2.3, qui reprend les mesures sur ce pool.

Constats :
- **La pénurie existe déjà, en haut de la courbe.** Les Common saturent en un jour ; les Legendary et Mythic, celles qui font le score, restent rares. La « chasse au God Roll » n'a lieu que sur les Common.
- **3 cartes × 2/jour est la pire option** : on rate même des nouveautés Common, le reveal à 5 cassettes disparaît et le top 5 tombe à 31 %. Le pack de 5 colle à la main de 5 : on le garde.
- **Le vrai déséquilibre, c'est le grind** : avec les packs achetés sans plafond, l'actif possède 80 % du top 5 contre 46 % pour l'occasionnel. Dans un classement hebdo, c'est ça qui décide.

### 2.2 Proposition

1. **5 cartes par pack, inchangé.**
2. **2 packs gratuits par jour** (1 toutes les 12 h, 2 en stock max) au lieu de 1/4 h. Le rendez-vous structurant devient la semaine (lock, Tape Report), plus le check-in de 4 h. **Le pack de la routine (250 Spools) reste.**
3. **Slot nouveauté** : sur 5 cassettes, une est toujours une sortie `EN SALLE MERCREDI PROCHAIN`. Ça fait passer P(nouv. Epic) de 51 à 79 % sans gonfler le volume.
4. **Rareté par quota sur chaque vague de sorties** : voir §2.3 (remplace le quota sur un pool de 35).
5. ~~Plafond de 2 packs achetés par jour~~ : **refusé le 01/12**. Pas de plafond ; tout vider pour une semaine est un pari qui se paie la semaine suivante.
6. **La Location, reportée après la V1** (01/12) : 1 film loué par semaine, gratuit, aligné en Standard sans sticker. Gardée en réserve si les playtests montrent que l'occasionnel est trop souvent privé du film de la semaine.
7. **Les récompenses du classement ne donnent jamais de packs ni de Spools au rang**, seulement du cosmétique ou du plat (déjà dans le brief, je le grave). Sinon, les mieux classés achètent plus de packs, possèdent plus de blockbusters et gagnent encore : boule de neige.

### 2.3 Le pool large : environ 200 films tournants (décidé le 02/12)

Sur AlloCiné, une semaine ordinaire compte une vingtaine de sorties et environ 140 films à l'affiche. Le jeu suit cette réalité : **tout ce qui sort en salle entre dans le pool**, et c'est la largeur du pool qui fait la beauté du jeu, avec des surprises qu'on ne voit pas venir.

**Les règles du pool**

| Règle | Proposition |
|---|---|
| Entrée | Chaque mercredi au Tape Report, toutes les **sorties nationales du mercredi suivant** (date de sortie FR sur TMDB), soit environ 20. Exclus : reprises et ressorties, captations (opéra, ballet, concert, théâtre filmé), séances événementielles, films de moins de 60 min |
| Sortie | Un film passe `ARCHIVED` quand il fait **moins de 80 séances dans la semaine**. Le modèle donne alors un pool stable d'environ 200 films, avec environ 20 entrées et 20 sorties par semaine. Le seuil se règle pour viser 200 ; c'est une règle, pas un nombre fixe |
| Rareté | **Elle mesure l'attente, pas le résultat.** Chaque vague d'environ 20 sorties est classée sur un signal public mesuré à l'injection (vues de la bande-annonce FR sur YouTube, popularité TMDB) : n°1 **Legendary**, n°2 **Epic**, n°3–4 **Rare**, n°5–8 **Uncommon**, le reste **Common**. Mythic et Iconic exigent en plus un seuil d'attente absolu, et le n°1 d'une semaine creuse reste Epic s'il n'atteint pas le seuil Legendary. Un film qui fait un flop reste rare (« c'était le plus attendu ») ; un Common qui perce gagne son tampon `UPGRADED` |
| Composition obtenue | Environ 125 petites sorties (moins de 100 copies) et 75 grandes sorties à différents âges. Environ 120 Common, 11 Legendary |

**Les boosters sur ce pool** (joueur à 3 packs/jour, 6 jours, slot nouveauté)

| Poids de drop dans une rareté | P(nouv. L) | P(nouv. E) | P(nouv. R) | P(une nouv. C donnée) |
|---|---|---|---|---|
| Tous les films à égalité | 41 % | 80 % | 76 % | 66 % |
| **Tête de gondole** : nouveautés S+1 et films en S1 ×3, S2–S3 ×2, le reste ×1 | **46 %** | **91 %** | **83 %** | **78 %** |

- Le **slot nouveauté** (1 cassette sur 5 parmi les ~20 sorties S+1) est indispensable : sans lui, les nouveautés se noient dans 200 films.
- La **tête de gondole**, c'est le mur des nouveautés du vidéoclub : les films récents sortent plus souvent, ceux en fin de carrière moins.

**Pourquoi un pool de 200 films ne remplit pas les boosters de cartes mortes**

83 % des 200 films ont moins de 1 200 séances et plafonnent à 60 jetons. Mais avec la formule jetons × multi (§1.3), ce n'est pas un problème : un petit film vaut par son genre, son pays, son casting, sa case et ses stickers, qui font monter le multi de toute l'affiche. Plus le pool est large, plus il y a de combinaisons possibles et de petits films capables de compléter une combo. C'est là que se trouvent les surprises.

*(Une première version proposait une place « Pépite » réservée aux petites sorties. Elle est abandonnée le 02/12 : elle traitait le petit film comme une source de points alors que sa valeur est ce qu'il apporte à l'affiche.)*

**Données à vérifier pour le pool large (P0)**
- **Couverture d'api-cinema sur les petites salles** (art et essai, cinémas ruraux, indépendants). Si seuls les grands circuits sont couverts, les petits films passent sous le plancher de sortie et quittent le pool à tort.
- **Filtre des « non-films »** à l'entrée : les captations et les reprises se mêlent aux sorties sur AlloCiné comme sur TMDB.
- **Volume de données** : 200 films chaque semaine pour TMDB, MDBList et les vues YouTube des bandes-annonces. Pas de souci de faisabilité, mais il faut le prévoir dans le pipeline.

---

## 3. Chantier 3 — Table des synergies d'affiche

### 3.1 Règles

- **Lisible au lock.** Toutes les conditions portent sur des données figées (pays, genres, durée, casting, réal, combinaison de sortie, semaine d'exploitation). La synergie s'allume pendant qu'on compose, façon Balatro. Les conditions de performance (séances par salle, Top 20, note) sont des **paris** et restent sur les **stickers**, résolus au Tape Report.
- **1 synergie max par famille** (la meilleure), familles **additives**. Les synergies donnent du **+multi** (§1.3), sans plafond.
- **Surcharges** : elles **ajoutent** un trait sans jamais effacer les vrais (un film FR avec `+US` compte FR et US). Elles ne touchent jamais aux séances, au Top 20 ni à la note. **2 surcharges max comptent pour une même synergie**, donc il faut au moins 3 membres authentiques. `carte_blanche` compte comme une surcharge (un trait au choix, pour une seule synergie).
- **Pays d'une carte = pays d'origine principal** (premier `origin_country` TMDB), un seul par film. Une coproduction FR/BE dont la France est listée en premier compte FR.
- **Genres d'une carte = les 2 premiers genres TMDB**, sinon « Drame » est partout.

### 3.2 Table

| Famille | Synergie | Condition (5 cassettes) | Multi | Note de calibrage |
|---|---|---|---|---|
| **Origine** | Exception Culturelle | 5/5 FR | **+1,0** | Facile à réunir dans un pool de 200 films, mais sans les blockbusters US : moins de jetons |
| | Tour du Monde | 5 pays différents | **+0,8** | |
| | Nuit US | 5/5 US | **+0,3** | Récompense le deck évident (les blockbusters), donc faible |
| **Programme** | Quinte de genre | 5 films partageant un genre | **+1,0** | |
| | Circuit Indé | 5 films sortis sur < 300 copies | **+0,6** | Sur la **combinaison de sortie**, figée, pas sur les salles de la semaine (sinon illisible au lock). Facile à réunir avec environ 125 petites sorties, mais peu de jetons |
| | Trio de genre | 3 films partageant un genre | **+0,3** | Presque toujours dispo : petit bonus de base |
| | Marathon | Durée cumulée ≥ 11 h (660 min) | **+0,3** | Les longs films sont des blockbusters : faible pour ne pas récompenser deux fois |
| **Calendrier** | Les Increvables | ≥ 3 films en semaine 4 ou plus | **+0,5** | Donne une raison d'aligner les cartes « dormantes » |
| **Lien** | Cycle Acteur | Même acteur dans le top 3 du casting de 2 films | **+0,6** (3 films : +1,0) | Le cas d'école : le petit film avec un acteur du blockbuster du moment. Plus fréquent avec 200 films. `marquee_cameo` le déclenche |
| | Double Réal | Même réalisateur sur 2 films | **+0,6** | Rare en vrai : c'est surtout la synergie du sticker `cyanotype_auteur` |

Testée et écartée : **Séance Express** (durée cumulée ≤ 8 h). Optimale 1 semaine sur 60, elle n'apporte rien.

### 3.3 Le cheval de Troie

3 indés + 2 blockbusters portant la surcharge `< 300 salles` déclenchent Circuit Indé (+0,6) sur les jetons des blockbusters. C'est le jackpot voulu, à deux conditions : le sticker `< 300 salles` doit être **Epic ou plus rare**, et la règle des 2 surcharges max empêche 5 blockbusters déguisés.

---

## 4. Chantier 4 — Ciné-Clubs et angles morts

### 4.1 Format : duels 1v1 hebdo

| | Championnat aux points cumulés | **Duels 1v1 (retenu)** |
|---|---|---|
| Enjeu chaque semaine | Faible dès qu'un leader s'échappe | Un adversaire nommé, chaque semaine |
| Brouillard levé à 17h01 | On voit 19 compos | On voit **celle de son adversaire** : le moment fort |
| Boule de neige | Une grosse semaine (Glitch, vacances) creuse un écart définitif | Une semaine vaut 3 points au maximum |
| Abandon | Nécessite la règle des 6 meilleures sur 8 | La reconduction automatique suffit : l'absent joue quand même, affaibli |
| Culture du public FR | FPL | **MPG** |

**Règles :**
- Saison de **8 semaines** : victoire 3, nul 1 (écart ≤ 1 %), défaite 0.
- Calendrier aller simple. Au-delà de 8 joueurs, appariements sans répétition tant que c'est possible. Nombre impair : le fantôme **« Le Projectionniste »** joue avec la médiane du club de la semaine.
- **Départage** : box-office cumulé de la saison.
- **Deuxième trophée, « Box-office de saison »** : le cumul pur, avec la règle des **6 meilleures semaines sur 8**. C'est le seul endroit où cette règle sert encore.
- **Inscriptions** closes au lock de la semaine 1 ; après, on attend la saison suivante.
- Récompenses : uniquement cosmétiques (tampon de case « Champion du Ciné-Club », titre de profil).

### 4.2 Angles morts

**P0 — avant d'acter les horaires :**
1. **Source du Top 20 hebdo sans CBO.** Le classement officiel Wed→Tue est publié par CBO et repris par la presse ; scraper un site tiers pose un problème de CGU. Tout le Tape Report de 15h en dépend. Il faut une source confirmée et un plan B (par exemple, rang par séances seul) avant de graver « mercredi 15h ».
2. **Quelles séances comptent ?** Les grilles du mardi soir ne sont pas les séances réalisées : les films qui marchent prennent des séances en cours de semaine. Règle proposée : **toutes les séances datées du mercredi au mardi, relevées chaque jour**, et pas un instantané du mardi. **Les avant-premières avant la date de sortie ne comptent pas** (sinon un blockbuster marque en S-1, alors qu'il n'est pas jouable).
3. **Gel des cartes alignées du lock au Tape Report** : pas d'échange, pas de recyclage, pas d'offre. Case, stickers et surcharges sont **figés au lock**. Sans ça, on aligne une carte puis on la recycle : double valeur.
4. **La fenêtre morte de 22 h.** Du mardi 17h au mercredi 15h, les packs ne contiennent que des films déjà verrouillés. Proposition : **les nouveautés S+1 entrent dans les boosters au lock (mardi 17h01)**, ce qui donne 7 jours pleins au lieu de 6. Le lock devient un double rendez-vous : brouillard levé et nouveautés. Le Tape Report garde les résultats. Coût : un filtrage à J-8 au lieu de J-7, sans effet réel puisque les plans de sortie sont connus plus tôt.

**P1 :**
- **Critère de sortie du pool** : moins de 80 séances dans la semaine (§2.3).
5. **Les séances sont connues dès mardi soir** (grilles publiées entre 18h et 22h) : environ 65 % du score se devine 5 h après le lock. **Décision du 02/12 : l'app n'affiche rien avant le Tape Report**, ni score ni indicateur. Les joueurs les plus motivés pourront regarder les grilles eux-mêmes ; c'est sans conséquence, puisque les decks sont verrouillés.
6. **Grind-to-win** par les packs achetés : assumé (§0.2, A). À mesurer en playtest (§6).
7. **Percentiles du classement global** : les decks reconduits automatiquement n'y entrent pas (sinon les inactifs gonflent le rang de tout le monde). Ils jouent quand même en Ciné-Club.
8. **Sortie reportée ou film finalement sous 100 copies** après son entrée dans les boosters : la carte reste, avec le statut `SORTIE REPORTÉE`, et ne marque pas cette semaine-là. Alerte avant le lock si elle est alignée.
9. **Stickers de jeu et tampons cosmétiques** : séparés, voir §1.5.
10. **Juridique** : sans objet tant que rien ne se vend en argent réel (§1.5).

**P2 :**
- **Tout le monde aligne le même blockbuster** : à 17h01, afficher « aligné par 64 % des joueurs » sur chaque film. Les choix minoritaires deviennent une stratégie visible.
- **Semaines de vacances et jours fériés** : sans effet sur les duels et les percentiles (même semaine pour tous). Seul le trophée cumulé en hérite, et c'est acceptable.

---

## 5. Préparer la refonte du manifeste

| Section | Changement |
|---|---|
| §0, §9 | Rendez-vous : lock mardi 17h, Tape Report mercredi 15h, 2 packs/jour ; fin du check-in de 4 h |
| §2 | Les 9 archétypes Shorts deviennent les métadonnées film (pays, genres, durée, casting, réal) |
| §3 | Rareté prédictive par quotas sur le pool, montées au Tape Report ; fin du Score de Culte |
| §4.1-4.2 | Finitions indépendantes de la rareté, paliers de case extensibles, multi de case |
| §4.6 | Les stickers deviennent du gameplay ; tampons cosmétiques à part |
| §6 | Reveal et walkout déclenchés aussi par la valeur de jeu |
| §8 | Pool large : entrée de toutes les sorties FR, filtres, sortie sous 80 séances, rareté = attente par vague, tête de gondole, injection au lock |
| §10 | Pas de plafond (confirmé), revérifier f < 100 % avec les nouveaux taux de finition |
| §12 | Le PvP V2 devient les Ciné-Clubs en duels V1 |
| §19 | Lost Media remplacé par `ARCHIVED` (métadonnées conservées) |
| Nouvelles | Formule jetons × multi, synergies, Ciné-Clubs, classement en percentiles, Hall of Fame |

---

## 6. À mesurer en playtest

Les barèmes viennent d'un pool synthétique : le playtest décide. À relever chaque semaine :

| Mesure | Cible | Si on rate la cible |
|---|---|---|
| Part du multi venant des synergies, joueur médian | Un tiers à la moitié du multi ajouté | Au-dessous : remonter les synergies. Au-dessus : les stickers ne font plus rêver |
| Meilleures affiches avec au moins 1 petit film (≤ 90 jetons) | ≥ 70 % | Les +multi sont trop faibles face aux jetons |
| Écart de score p90 / p10 entre joueurs actifs | ≤ 2 | Trop de hasard : réduire les ×multi |
| Écart vétéran / nouveau joueur à volume de jeu égal | À suivre | L'archivage ne remet pas assez les compteurs à zéro |
| Écart actif / occasionnel : top 5 possédé au lock | < 30 points | Ressortir la Location (§2.2) |
| Synergie la plus jouée | < 35 % des decks | Baisser celle qui domine (Tour du Monde en premier, §3.2) |
| Decks reconduits sans modification | < 20 % | Le lock ne donne pas envie de revenir : revoir les notifications du mardi |
| Spools au lock : joueurs à 0 après une semaine « tout cramé » | Suivi, pas de cible | Vérifie l'hypothèse de l'arbitrage A |
| Paliers de séances | Écart n°1 / n°35 entre 6 et 10 pour 1 en points | Recaler les seuils sur les vraies séances api-cinema |
| Taille du pool | Environ 200 films | Régler le plancher de sortie (80 séances) |
