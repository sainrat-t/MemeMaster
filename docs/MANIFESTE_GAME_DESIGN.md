# Manifeste de Game Design — Fantasy Box-Office (ex-MemeMasters)

> **Statut :** vivant. Chaque décision de game design y est consignée au fil des sessions.
> **Dernière mise à jour :** 2 décembre 2026 — refonte complète pour le pivot cinéma.
> **Version précédente (TCG sur les YouTube Shorts) :** [`archive/MANIFESTE_GAME_DESIGN_shorts_2026-11-30.md`](./archive/MANIFESTE_GAME_DESIGN_shorts_2026-11-30.md).
> **Analyse et modèle chiffré du pivot :** [`../design/pivot-boxoffice/NOTE_PIVOT_GAME_DESIGN.md`](../design/pivot-boxoffice/NOTE_PIVOT_GAME_DESIGN.md) et [`model.mjs`](../design/pivot-boxoffice/model.mjs).
> **Document lié :** [SPEC_V1.md](./SPEC_V1.md) (cahier des charges de la V1, refondu le 02/12 : périmètre, écrans, besoins techniques). Il renvoie ici pour toutes les règles et tous les barèmes.

**Statuts utilisés dans ce document**

| Marque | Sens |
|---|---|
| ✅ | Acté par Thibaut (date) |
| 🧪 | Principe acté, **valeurs à régler en playtest** (Thibaut lance des playtests avec des joueurs pour vérifier que le fun est là) |
| 📝 | Proposition non encore discutée |
| ♻️ | Hérité de la version Shorts, reconduit tel quel en attendant d'être revu |

---

## 0. Vision

> **Chaque semaine, compose l'affiche de 5 cassettes qui fera le plus gros box-office.**

Chaque cassette est un **film à l'affiche en France**. On les tire dans des boosters, on les collectionne dans le Caddy, on les échange. Chaque mardi, on aligne 5 films ; le mercredi suivant, les vraies séances et le vrai Top 20 France donnent le score.

La magie du jeu, façon *Balatro* : **un film vaut par ce qu'il apporte à l'affiche, pas seulement par ses propres chiffres.** ✅ 02/12. Un film médiocre peut compléter un combo de genre, partager un acteur avec le blockbuster du moment, et porter une case et des stickers qui multiplient le score de toute l'affiche. Dropper un film avec une case spéciale et de bons stickers, c'est savoir qu'il va rapporter, et jubiler d'avance.

Inspirations : *Balatro* (combos et multiplicateurs), *MPG* et *Fantasy Premier League* (boucle hebdo entre amis), et le pack opening de la version précédente.

### 0.1 Ce qu'on garde, ce qui change ✅ 01/12

- **On garde** : la DA vidéoclub et cassettes VHS en 3D, le plaisir tactile de l'ouverture de booster, les finitions de case, les stickers de case (3 maximum), le Caddy, les Spools, les échanges 1v1, et **aucun sticker ni finition sur les cartes craftées**.
- **On change** : une cassette = un film en salle (affiche, casting, réalisation, durée, pays, genres, bande-annonce YouTube). Quand un film quitte les salles, il passe `ARCHIVED` : il ne se drope plus, mais garde toutes ses métadonnées et sa jaquette dans le Caddy.
- **Le salary cap est abandonné** au profit d'un score direct : jetons × multi (§9).
- **Les cases et les stickers deviennent du gameplay** (§4, §5). ✅ 01/12

### 0.2 Les rendez-vous

| Rendez-vous | Quand | Ce qui se passe |
|---|---|---|
| Boosters | 2 par jour + celui de la routine (🧪, §6) | Ouvrir, chercher la case et les stickers qui feront le multi |
| Routine | Quotidienne | Quêtes du jour (§17) |
| **Lock de l'affiche** | **Mardi 17h00** | Les 5 cassettes sont verrouillées pour la semaine cinéma. Le brouillard se lève : les affiches des amis deviennent visibles (§10) |
| **Tape Report** | **Mercredi 15h00** | Scores de la semaine écoulée, duels de Ciné-Club, montées de rareté, archivages (§15) |
| Saison de Ciné-Club | 8 semaines | Championnat entre amis (§11) |

---

## 1. Identité : cassette, case, booster, Spools

| Élément | Porte | Contenu |
|---|---|---|
| **La cassette** | Le film et sa rareté | Couleur de coque = rareté (§3) ; label frontal : titre, réalisation, durée, année. **L'affiche est imprimée sur l'autocollant au dos de l'étui** (la J-card), avec casting, pays, genres, visa, combinaison de sortie, semaine d'exploitation et chiffres de la semaine. L'écran au dos de la cassette reste noir au repos et passe la **bande-annonce** ✅ 02/12. Chaque genre a une **couleur de rayon** et un code de 3 lettres, sur le label, la J-card et la tranche ; le bandeau d'archétype disparaît |
| **La case** | La finition | Elle donne du **multi** (§4). Elle porte les stickers (§5) et les tampons (§5.4) |
| **Le booster** | 5 cassettes | Animation d'ouverture inchangée, la plus rare révélée en dernier (§7) |
| **Les Spools** | La monnaie | Bouts de bobine arrachés au recyclage (§13). Clés techniques `shards*` inchangées |

- **Ouvrir un booster se dit OPEN**, jamais EJECT : EJECT est réservé au caméscope. ♻️
- **La langue de l'app est à trancher** (📝 backlog §20) : l'app Shorts était en anglais ; un jeu sur le cinéma en France plaide pour le français (« EN SALLE MERCREDI PROCHAIN »).

---

## 2. Le pool de films

### 2.1 Un pool large et tournant ✅ 02/12

Environ **200 films** jouables à tout moment, environ **20 entrées et 20 sorties par semaine**, et un total de séances à peu près stable. C'est la largeur du pool qui fait la beauté du jeu : plus il y a de films, plus il y a de combos possibles et de surprises.

| Règle | Proposition 📝 |
|---|---|
| **Entrée** | Toutes les **sorties nationales du mercredi suivant** (date de sortie FR sur TMDB), soit environ 20 par semaine. Exclus : reprises et ressorties, captations (opéra, ballet, concert, théâtre filmé), séances événementielles, films de moins de 60 min |
| **Sortie** | Un film passe `ARCHIVED` quand il fait **moins de 80 séances dans la semaine**. Le modèle donne alors un pool stable d'environ 200 films. Le seuil se règle pour viser 200 : c'est une règle, pas un nombre fixe |
| **Composition obtenue** (modèle) | Environ 125 petites sorties (moins de 100 copies) et 75 grandes sorties à différents âges |

### 2.2 Les statuts d'un film

| Statut | Quand | Droppable | Alignable |
|---|---|---|---|
| `EN SALLE MERCREDI PROCHAIN` | Entre son injection et sa sortie | Oui (slot nouveauté, §6) | Oui, pour sa semaine de sortie |
| `EN SALLE` | Pendant son exploitation | Oui | Oui |
| `SORTIE REPORTÉE` | Sa date de sortie a bougé après l'injection | Non | Il ne marque rien cette semaine ; alerte avant le lock s'il est aligné |
| `ARCHIVED` | Moins de 80 séances dans la semaine | Non | Non. Il reste dans le Caddy avec toutes ses données (§14) |

Sur la cassette ✅ 02/12 : `EN SALLE MERCREDI PROCHAIN` = étiquette de prix avec la date de sortie ; `SORTIE REPORTÉE` = étiquette barrée et tampon `REPORTÉ` avec la nouvelle date. Les deux tombent à la sortie du film. Détail : [`design/cassette-affiche/`](../design/cassette-affiche/README.md).

### 2.3 Les données de jeu d'un film

Ce sont les traits que lisent les synergies (§9.3). **Ils sont figés à l'injection**, pour que tout se lise au moment de composer.

| Trait | Source | Règle |
|---|---|---|
| Pays | TMDB `origin_country` | **Un seul pays par film** : le premier listé. Une coproduction FR/BE dont la France est listée en premier compte FR |
| Genres | TMDB | **Les 2 premiers genres** seulement, sinon « Drame » est partout |
| Casting | TMDB | **Les 3 premiers rôles** |
| Réalisation | TMDB | |
| Durée | TMDB | |
| Combinaison de sortie | api-cinema, première semaine | Nombre de salles en semaine 1, figé ensuite |
| Semaine d'exploitation | Calculée | S1 = semaine de sortie |
| Visa | TMDB `release_dates` FR | TP, -12, -16, -18 ou rien. **Affiché, sans effet de jeu** |
| Langue originale | TMDB `original_language` | **Affichée, sans effet de jeu** |

Budget, recettes et récompenses ne sont ni affichés ni comptés : souvent absents pour les films français, recettes mondiales et tardives, récompenses absentes de l'API.

### 2.4 Les sources de données (sans licence CBO) ✅ 01/12

| Source | Sert à |
|---|---|
| **TMDB** | Catalogue, dates de sortie FR, affiches, casting, réalisation, durée, pays, genres |
| **MDBList** | Score Critique sur 100 (Letterboxd, Rotten Tomatoes, TMDB), calculé **seulement sur les sources présentes**, pour ne pas pénaliser les films français absents de Rotten Tomatoes |
| **api-cinema.com** | Séances programmées, film par film, jour par jour |
| **Classement Top 20 hebdo France** | Paliers Top 20 (§9.1) — ⚠️ **source à confirmer**, voir §20 |
| **YouTube** | Bande-annonce lue dans le caméscope ; vues de la bande-annonce FR pour mesurer l'attente (§3.2) |

**Séances comptées** 📝 : toutes les séances datées du mercredi au mardi de la semaine jouée, **relevées chaque jour** (pas un instantané du mardi soir : les films qui marchent gagnent des séances en cours de semaine). **Les avant-premières avant la date de sortie ne comptent pas.**

---

## 3. La rareté

### 3.1 Les 7 niveaux ♻️

Common, Uncommon, Rare, Epic, Legendary, Mythic, Iconic. Les couleurs de coque, le walkout et l'ordre du reveal sont inchangés.

### 3.2 La rareté mesure l'attente, pas le résultat 📝

> **La rareté, c'est l'attente. Le score, c'est le résultat.**

- Chaque vague d'environ 20 sorties est classée sur un **signal public mesuré à l'injection** : vues de la bande-annonce FR sur YouTube, popularité TMDB. Aucun jugement humain, film par film.
- Quota par vague : n°1 **Legendary**, n°2 **Epic**, n°3–4 **Rare**, n°5–8 **Uncommon**, le reste **Common**.
- **Mythic et Iconic** exigent en plus un **seuil d'attente absolu** (par exemple, des vues de bande-annonce au-dessus d'un plancher). Le n°1 d'une semaine creuse reste Epic s'il n'atteint pas le seuil Legendary.
- Conséquence : un film qui fait un flop **reste rare**, et c'est juste (« c'était le plus attendu »). Un Common qui perce est la belle histoire de la semaine.
- **La rareté ne compte pas dans le score.** Elle ne règle que la fréquence au drop, l'ordre du reveal, la valeur de recyclage et les échanges.
- À vérifier côté données : quelles bandes-annonces additionner (teaser, VF, VOST) et leur fiabilité à J-8.

*(La version Shorts calculait un « Score de Culte » sur les vues. Abandonné.)*

### 3.3 Montée de rareté 📝

- Une seule direction : **une carte ne rétrograde jamais.** ♻️
- Au Tape Report, un film dont le résultat dépasse l'attente monte : **entrée dans le Top 20 → Rare au minimum ; Top 10 → Epic au minimum ; Top 3 → Legendary au minimum.** Les seuils sont à régler.
- Le tampon **`UPGRADED — was X`** se pose sur chaque exemplaire tiré avant la montée (règle Early Pull : par exemplaire, rareté au moment du tirage, perdu au recyclage, suit l'exemplaire à l'échange). ♻️
- Les offres d'échange ouvertes qui contiennent la carte sont annulées, et les deux joueurs prévenus (la règle de rareté égale ne tient plus). ♻️

### 3.4 Probabilités de drop, God Pack, pity ♻️

La rareté est tirée d'abord, puis un film dans cette rareté (§6.3).

| Rareté | Chance par carte |
|---|---|
| Common | 52 % |
| Uncommon | 28 % |
| Rare | 12 % |
| Epic | 5,5 % |
| Legendary | 1,8 % |
| Mythic | 0,55 % |
| Iconic | 0,15 % |

- Si la rareté tirée n'a aucun film droppable (pas d'Iconic cette semaine), on descend d'un niveau.
- **God Pack** (0,15 %) : 5 Epic au minimum, distribution interne de la version Shorts.
- **Pity** : 30 boosters sans Epic+ → Epic garantie ; 80 sans Legendary+ ; 200 sans Mythic+ ; 500 sans Iconic. Remise à zéro dès qu'une carte du niveau est tirée.

---

## 4. Les cases (finitions) — gameplay ✅ 01/12

### 4.1 Indépendantes de la rareté ✅ 01/12

Une case est tirée **sur chaque carte, quelle que soit sa rareté**. Un petit film peut sortir en Gold : c'est voulu.

### 4.2 Les paliers de case 🧪

**Le multi et le multiplicateur de recyclage appartiennent au palier, pas à la case.** Une case n'est qu'un visuel rangé dans un palier, avec son propre taux de drop.

| Palier | Multi apporté à l'affiche | Recyclage | Cases aujourd'hui | Budget de drop du palier |
|---|---|---|---|---|
| 0 | +0 | ×1 | Standard | le reste |
| 1 | +0,1 | ×1,5 | Foil | 6 % |
| 2 | +0,2 | ×2,5 | Prismatique | 2 % |
| 3 | +0,4 | ×5 | Gold | 0,5 % |
| 4 | **×1,5** | ×10 | Glitch | 0,05 % |

À 15 cartes par jour : environ 1 Foil par jour, 2 Prismatiques par semaine, 1 Gold toutes les 2 semaines, 1 Glitch tous les 4 à 5 mois.

### 4.3 Ajouter de nouvelles cases plus tard ✅ 01/12 (principe), 📝 (mécanique)

- Une nouvelle case (événementielle, saisonnière, partenariat) **entre dans un palier existant** et **prend sur le budget de drop de ce palier**. Par exemple, une case Halloween de palier 2 fait passer la Prismatique de 2 % à 1,5 % pendant l'événement. La puissance totale et l'économie ne bougent pas.
- **Aucune case au-dessus du palier 4.** Une case plus rare se distingue par son visuel ou sa numérotation, jamais par un multi plus fort : c'est le garde-fou contre l'inflation de puissance.
- Données : une table `case_finishes` (code, palier, taux, visuel, fenêtre d'activité) et une table `case_tiers` (multi, recyclage).

### 4.4 Cosmétiques déblocables (hors hasard, hors jeu) ♻️

Auras et bordures de profil, effets d'échange : purement cosmétiques, sans effet sur le score.

---

## 5. Les stickers — gameplay ✅ 01/12

### 5.1 Règles 🧪

- **21 stickers de jeu** ✅ 02/12, chacun tiré **indépendamment** sur chaque carte ouverte, **quelle que soit sa rareté**. ✅ 01/12
- **Densité totale : 10 % par carte** (environ 1 sticker tous les 2 boosters). Répartition par rareté de sticker : Common 54 %, Uncommon 26 %, Rare 13 %, Epic 5,4 %, Legendary 1,5 %, Mythic 0,1 %. ♻️
- **3 stickers maximum par case**, sans doublon sur une même case. ♻️
- Un sticker agit **sur l'affiche entière** : son bonus s'ajoute au multi de toute l'affiche (§9). Sa **condition** éventuelle se vérifie **sur son propre film**, au Tape Report.
- Les stickers **suivent l'exemplaire** à l'échange et **sont perdus au recyclage**. ♻️
- **Aucun sticker sur une carte craftée.** ✅ 01/12
- **Règle d'or visuelle** : aucun chiffre, pourcentage ou règle gravé sur le visuel. Le sticker est un objet de cinéma qui **évoque** son pouvoir ; la règle exacte s'affiche dans l'app. On peut donc rééquilibrer sans toucher aux assets 3D. ✅ 01/12

### 5.2 Les familles ✅ 01/12, noms ✅ 02/12

Noms côté joueur entre parenthèses. **Grammaire visuelle : la silhouette dit la famille, la finition dit la rareté.**

1. **Inconditionnels (Acquis)** : un bonus garanti, quoi qu'il arrive.
2. **Conditionnels (Paris)** : un pari sur la semaine du film, résolu au Tape Report. Au reveal et dans la fiche, la donnée actuelle de la condition s'affiche quand elle existe (Score Critique, séances par salle), pour que le joueur jauge ses chances 📝.
3. **Surcharges** : elles **ajoutent un trait** au film (pays, genre, durée, petite sortie, acteur, réalisation) pour débloquer une synergie. **Elles n'effacent jamais un trait réel** (un film FR avec `+US` compte FR et US) et ne touchent jamais aux séances, au Top 20 ni à la note. **2 surcharges au maximum comptent pour une même synergie.**
4. **Jokers** : découpés à la silhouette (clap, lama). `carte_blanche` et `llama`.

### 5.3 Le catalogue des 21 ✅ 02/12 (planche), 🧪 (valeurs)

Planche validée par Thibaut le 02/12 : [`design/stickers/collection-jeu.html`](../design/stickers/collection-jeu.html). Taux par sticker et lignes de règle exactes : [`design/stickers/README.md`](../design/stickers/README.md). Les codes restent techniques ; le joueur voit le nom affiché.

| Rareté | Code | Nom affiché | Famille | Effet |
|---|---|---|---|---|
| Common | `ticket_stub` | Talon de ticket | Acquis | +0,1 multi |
| Common | `premiere_seance` | Première séance | Pari | +0,2 multi si le film joue sa semaine de sortie (S1) |
| Common | `visa_cnc` | Visa tricolore | Surcharge | Le film compte aussi comme FR. Aucun logo ni numéro du CNC sur le visuel |
| Common | `prime_time` | Non-stop | Pari | +0,2 multi si le film fait en moyenne ≥ 4,5 séances par salle et par jour |
| Common | `prolongation` | Prolongation | Pari | +0,3 multi si le film a plus de séances que la semaine précédente |
| Uncommon | `version_us` | Import US | Surcharge | Le film compte aussi comme US |
| Uncommon | `sceau_critique` | Presse unanime | Pari | +0,3 multi si le Score Critique ≥ 75/100 |
| Uncommon | `frisson` | Âmes sensibles | Surcharge | Le film compte aussi comme Horreur |
| Uncommon | `director_cut` | Version longue | Surcharge | +45 min à la durée du film (Marathon) |
| Uncommon | `echo` | Bouche-à-oreille | Pari | Ajoute en jetons 20 % des jetons du film la semaine précédente. Sans effet en S1 (voir §20) |
| Rare | `increvable` | Toujours à l'affiche | Pari | +0,3 multi si le film est en semaine 3 ou 4 ; +0,5 en semaine 5 ou plus |
| Rare | `plaisir_coupable` | Navet d'or | Pari | +0,5 multi si Score Critique < 50 **et** film dans le Top 20 |
| Rare | `outsider` | Outsider | Pari | +0,5 multi si le film était Common ou Uncommon au tirage **et** entre dans le Top 20 |
| Rare | `passeport` | VOSTF | Surcharge | Le film compte comme un pays de plus, absent du reste de l'affiche (Tour du Monde) |
| Epic | `immunite_cut` | Laissez-passer | Acquis | +0,3 multi, et le film garde au moins le palier Top 20 #11–20 (+50 jetons) même hors du Top 20 |
| Epic | `marquee_cameo` | Caméo | Surcharge paramétrique | Au tirage, pioche un acteur d'un film du Top 20 actif : le film compte comme l'ayant à son casting (Cycle Acteur). L'acteur est stocké sur l'exemplaire |
| Epic | `label_art_essai` | Art et Essai | Surcharge | Le film compte comme une petite sortie (< 300 copies) pour Circuit Indé |
| Epic | `llama` | Lama copieur | Joker | Copie sur son film l'effet du meilleur sticker d'un autre film de l'affiche (détail ci-dessous) |
| Legendary | `cyanotype_auteur` | Un film de… | Surcharge paramétrique | Même principe avec un réalisateur (Double Réal) |
| Legendary | `copie_zero` | Copie zéro | Acquis | **×1,5** multi |
| Mythic | `carte_blanche` | Carte blanche | Joker | Compte comme n'importe quel trait pour **chaque** synergie (il compte comme une surcharge), et **×1,5** multi |

**Lama copieur** ✅ 02/12 (Thibaut tient au lama de l'ancienne collection). Au Tape Report, on essaie chaque sticker posé sur les 4 autres films, appliqué **au film du lama** (un pari juge sa condition sur ce film, une surcharge lui donne son trait), et on garde celui qui fait le plus monter le score de l'affiche. Il ne copie ni un autre lama ni Carte blanche. Rien à copier : aucun effet. À côté d'une Copie zéro, il donne un deuxième ×1,5.

Le modèle a été calibré avec des stickers qui donnent tous du multi (+0,1 à ×2 selon la rareté). Avec ce catalogue, 8 stickers sur 21 sont des surcharges : leur valeur passe par les synergies qu'ils débloquent. À revérifier dans le modèle avant le playtest.

### 5.4 Les tampons : cosmétiques, à part ✅ 01/12

`god_pull`, `UPGRADED — was X`, `No. XXX/NNN`, `DERNIÈRE SÉANCE` (§14), `REPORTÉ` (§2.2) **n'ont aucun effet de jeu** et **n'occupent pas les 3 places de stickers**. Sinon, s'inscrire tôt donnerait du score.

*(La collection permanente de 20 stickers cosmétiques de la version Shorts — `rewind`, `price_tag`… — est remplacée par le catalogue de jeu ; seul le lama y entre, devenu Joker. **La collection Founder est retirée, `first_tape` et `day_one` compris** ✅ 02/12 ; Thibaut peut encore y revenir.)*

---

## 6. Les boosters

### 6.1 Format ✅ 01/12 (5 cartes), 🧪 (cadence)

- **5 cassettes par booster**, comme les 5 places de l'affiche.
- **2 boosters gratuits par jour** : 1 toutes les 12 h, 2 en stock au maximum. Le check-in de 4 h de la version Shorts disparaît : le rendez-vous structurant devient la semaine. 📝
- **Le booster de la routine** (250 Spools gagnés par les quêtes du jour) reste. ♻️
- **Pas de plafond sur les boosters achetés en Spools.** ✅ 01/12 Un joueur qui vide ses Spools pour gagner une semaine n'en a plus pour la suivante : c'est son pari.

### 6.2 Le slot nouveauté 📝

**Une cassette sur cinq est toujours tirée parmi les nouveautés `EN SALLE MERCREDI PROCHAIN`.** Sans ce slot, les ~20 sorties de la semaine se noient dans 200 films.

### 6.3 La tête de gondole 📝

Dans une rareté donnée, les films récents sortent plus souvent : **nouveautés et films en S1 ×3, S2–S3 ×2, le reste ×1.** C'est le mur des nouveautés du vidéoclub.

**Ce que donne le modèle** (joueur à 3 boosters par jour, sur les 6 jours avant le lock) : il possède la nouveauté Legendary de la semaine dans 46 % des cas, l'Epic dans 91 %, chaque Rare dans 83 %, chaque Common dans 78 %. 🧪

### 6.4 Boosters thématiques 📝

Les 9 caddies thématiques de la version Shorts (un par archétype) n'ont plus de sens. Piste : des caddies par **genre** ou par **origine**, au même prix (320 Spools), qui aident à monter un combo. À concevoir (§20).

---

## 7. Le reveal et le walkout ♻️ + 📝

- Révélation une par une, **la plus rare toujours en dernier**. Cassette → case → stickers. ♻️
- **Walkout** à partir de Legendary (durées et phases de la version Shorts), **et aussi sur la valeur de jeu** : un film Common qui sort avec une Gold et deux stickers mérite sa mise en scène. 📝
- **Au reveal, une case spéciale ou un sticker affiche tout de suite ce qu'il vaut en jeu** : « +0,4 multi sur toute ton affiche », « +0,3 multi si ce film entre dans le Top 20 ». 📝
- **Le reveal signale les liens avec ta collection** : « même acteur que ton blockbuster », « 3e Horreur de ton Caddy ». C'est là que se joue la valeur d'un petit film. 📝
- **Les doublons se voient dès l'ouverture** ✅ 02/12 : un même compteur ×N jaune, de la bulle du reveal à la tranche du Caddy ; la bulle de la case dit si la nouvelle copie a une meilleure case que les tiennes.
- **Plus de « vu / pas vu »** ✅ 02/12 : le visionnage de la bande-annonce n'est plus suivi à l'écran.
- **Fil rouge dans le Caddy** : un repère sur la tranche des films qui partagent un acteur ou la réalisation avec un autre film jouable de la collection.
- Anti-lassitude, mode rapide, partage du moment : ♻️.

---

## 8. L'affiche (le deck de la semaine)

- **5 films différents**, choisis dans sa collection. ✅ 01/12
- **Lock mardi 17h00** pour la semaine cinéma qui commence le mercredi. Avant la publication des grilles de séances (mardi 18h–22h) : impossible de scraper pour optimiser. ✅ 01/12
- **Gel des cartes alignées** du lock au Tape Report : pas d'échange, pas de recyclage, pas d'offre. Case, stickers et surcharges sont **figés au lock**. 📝
- **Reconduction automatique** de l'affiche précédente si le joueur oublie, avec une alerte si un film est passé `ARCHIVED` ou `SORTIE REPORTÉE` (il ne marque rien). ✅ 01/12
- **Location** (aligner un film qu'on ne possède pas) : **pas en V1**. ✅ 01/12

---

## 9. Le score : jetons × multi ✅ 02/12 (principe), 🧪 (valeurs)

```
Jetons = Σ sur les 5 films (Jetons de séances + Palier Top 20) + jetons des stickers (echo)
Multi  = (1 + synergies + Σ des +multi des cases et stickers des 5 films) × les ×multi rares
Score de l'affiche = Jetons × Multi
```

**Les gros films font les jetons, n'importe quel film peut faire le multi.** Un film à 60 jetons qui porte une Gold (+0,4) et complète une Quinte de genre (+1,0) apporte +1,4 au multi, appliqué aux jetons des quatre autres.

### 9.1 Les jetons 🧪

**Jetons de séances** : environ +50 à chaque fois que les séances de la semaine font ×1,5. Les paliers rendent le score lisible et créent des effets de seuil.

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

On score sur les **séances**, pas sur le nombre de salles, qui avantage les vieux films à une séance le matin. ✅ 01/12

**Palier Top 20** (en jetons) : #1 **+200** · #2–3 **+150** · #4–10 **+100** · #11–20 **+50** · au-delà **+0**.

**Le Score Critique n'entre pas dans les jetons.** Il ne joue qu'à travers les stickers `sceau_critique` et `plaisir_coupable`.

*Ordre de grandeur* : le n°1 du box-office fait environ 23 000 séances par semaine. Le brief initial donnait 3 100, qui correspond à une journée. Avec `1 pt / 10 séances`, le n°1 valait 2 300 points contre 90 pour un art et essai, et aucun combo ne pouvait rattraper ça. D'où les paliers.

### 9.2 Le multi 🧪

Deux sortes de bonus, comme dans Balatro :
- **+multi** (additifs) : la plupart des cases et des stickers, et toutes les synergies. Ils s'additionnent.
- **×multi** (multiplicatifs) : seulement la case Glitch et les stickers `copie_zero` et `carte_blanche` (et `llama` quand il copie l'un d'eux). Ils multiplient le total, et leur rareté suffit à les contenir.

**Pas de plafond.**

### 9.3 Les synergies d'affiche 🧪

**Règles**
- **Lisibles au lock** : elles portent toutes sur des traits figés (§2.3). La synergie s'allume pendant qu'on compose. Ce qui dépend de la semaine (séances, Top 20, note) relève des stickers conditionnels.
- **Une synergie au maximum par famille** (la meilleure) ; les familles s'additionnent.
- **2 surcharges au maximum par synergie** (§5.2) : il faut au moins 3 films qui remplissent vraiment la condition.

| Famille | Synergie | Condition (5 cassettes) | Multi | Note |
|---|---|---|---|---|
| **Origine** | Exception Culturelle | 5/5 FR | **+1,0** | Facile à réunir avec 200 films, mais sans les blockbusters US : moins de jetons |
| | Tour du Monde | 5 pays différents | **+0,8** | |
| | Nuit US | 5/5 US | **+0,3** | Récompense le deck évident (les blockbusters), donc faible |
| **Programme** | Quinte de genre | 5 films partageant un genre | **+1,0** | |
| | Circuit Indé | 5 films sortis sur moins de 300 copies | **+0,6** | Sur la combinaison de sortie, figée |
| | Trio de genre | 3 films partageant un genre | **+0,3** | Presque toujours disponible : petit bonus de base |
| | Marathon | Durée cumulée ≥ 11 h (660 min) | **+0,3** | Les longs films sont des blockbusters : faible pour ne pas récompenser deux fois |
| **Calendrier** | Les Increvables | Au moins 3 films en semaine 4 ou plus | **+0,5** | Une raison d'aligner les cartes « dormantes » |
| **Lien** | Cycle Acteur | Même acteur parmi les 3 premiers rôles de 2 films | **+0,6** (3 films : +1,0) | Le cas d'école : le petit film qui partage un acteur avec le blockbuster du moment |
| | Double Réal | Même réalisateur sur 2 films | **+0,6** | Rare en vrai : surtout via `cyanotype_auteur` |

Testée et écartée : **Séance Express** (durée cumulée ≤ 8 h), qui n'apportait rien.

**Le cheval de Troie** : 3 petits films + 2 blockbusters portant `label_art_essai` déclenchent Circuit Indé sur les jetons des blockbusters. C'est le jackpot voulu ; il reste rare parce que `label_art_essai` est Epic.

### 9.4 Ce que donne le modèle 🧪

Pool d'environ 200 films, joueurs à 3 boosters par jour, meilleure affiche possible de chacun ; score rapporté à celui du top 5 du box-office sans case ni sticker.

| Ancienneté de la collection | Score : médiane [p10 – p90] | Multi médian | dont synergies | Meilleures affiches avec au moins 1 petit film (≤ 90 jetons) |
|---|---|---|---|---|
| 1 semaine | ×1,79 [1,40 – 2,41] | 3,2 | +1,3 | 95 % |
| 3 semaines | ×2,45 [2,02 – 3,16] | 4,1 | +1,5 | 83 % |
| 6 semaines | ×3,15 [2,28 – 4,56] | 4,8 | +1,1 | 95 % |

- Presque toutes les meilleures affiches contiennent un ou deux petits films, choisis pour leur multi : la magie fonctionne dans le modèle.
- Les synergies font un tiers à la moitié du multi ajouté : les combos pèsent autant que les stickers.
- Le modèle surestime l'effet de l'ancienneté : il tire tout sur le pool du jour, alors qu'en vrai l'archivage emporte les stickers des vieux films hors du jeu.

---

## 10. Le cycle hebdomadaire

### 10.1 La semaine cinéma ✅ 01/12

En France, la semaine cinéma va du mercredi au mardi soir, et les circuits publient leurs grilles le mardi entre 18h et 22h.

| Moment | Ce qui se passe |
|---|---|
| **Mardi 17h00 — Lock** | Les affiches de la semaine S sont verrouillées |
| **Mardi 17h01** | Brouillard levé : les affiches des amis et des adversaires de Ciné-Club deviennent visibles. Sur chaque film : « aligné par X % des joueurs » 📝 |
| Mardi soir → mercredi 15h | **L'app n'affiche rien** : ni score, ni projection, ni indicateur « en forme ». On attend le Tape Report. ✅ 02/12 |
| **Mercredi 15h00 — Tape Report** | Résultats de la semaine écoulée (S-1) sur ses 7 jours officiels : séances, Top 20, stickers conditionnels. Récompenses, classements, duels, montées de rareté, archivages (§15) |

### 10.2 L'arrivée des nouveautés

- Le brief du 01/12 injecte les sorties de S+1 dans les boosters **au Tape Report du mercredi 15h**, filtrées à J-7.
- **Proposition 📝 : les injecter au lock, mardi 17h01.** De mardi 17h à mercredi 15h, les boosters ne contiennent sinon que des films déjà verrouillés : ces 22 heures sont mortes. Avec l'injection au lock, les joueurs ont 7 jours pleins pour dropper, échanger et composer, et le lock devient un double rendez-vous (brouillard levé + nouveautés). Coût : filtrer à J-8 au lieu de J-7, sans effet réel puisque les plans de sortie sont connus plus tôt.
- **Cycle de vie d'une nouveauté** : droppable dès son injection → alignable au lock qui précède sa sortie → scorée au Tape Report qui suit sa première semaine.

### 10.3 Mémoire de collection ✅ 01/12

Un film reste jouable plusieurs semaines. Des cartes « dormantes » tirées trois semaines plus tôt peuvent devenir décisives grâce à `increvable`, à la synergie Les Increvables, ou à un lien d'acteur avec une nouveauté.

---

## 11. Classements et Ciné-Clubs

### 11.1 Pas de classement global permanent ✅ 01/12

### 11.2 Box-Office Hebdo ✅ 01/12

- Remis à zéro chaque mercredi au Tape Report.
- Affiché en **percentiles** : Top 1 %, 5 %, 15 %, 50 %.
- **Récompenses plates ou cosmétiques, jamais de boosters ni de Spools au rang.** Sinon, les mieux classés achètent plus de boosters et gagnent encore : boule de neige.
- **Les affiches reconduites automatiquement n'entrent pas dans les percentiles** 📝 (sinon les inactifs gonflent le rang de tout le monde). Elles jouent quand même en Ciné-Club.

### 11.3 Ciné-Clubs (ligues privées de 4 à 20 amis) 📝

Le brief du 01/12 prévoit des saisons de 6 à 8 semaines où **seules les 6 meilleures semaines sur 8 comptent**. Le format reste à trancher ; proposition : **des duels**.

- Saison de **8 semaines**. Chaque semaine, un duel 1v1 contre un membre du club : **victoire 3, nul 1** (écart ≤ 1 %), **défaite 0**. Le moment fort, c'est mardi 17h01 : on découvre l'affiche de son adversaire.
- Calendrier aller simple ; au-delà de 8 joueurs, appariements sans répétition tant que c'est possible. Nombre impair : le fantôme **« Le Projectionniste »** joue avec la médiane du club.
- **Départage** : box-office cumulé de la saison.
- **Second trophée, « Box-office de saison »** : le cumul pur, avec la règle des 6 meilleures semaines sur 8.
- Pourquoi des duels : chaque semaine a un enjeu et un adversaire nommé, une grosse semaine ne creuse pas un écart définitif, et l'absent joue quand même grâce à la reconduction. C'est aussi le format de MPG, que le public connaît.
- Inscriptions closes au lock de la semaine 1. Récompenses cosmétiques (tampon de case « Champion du Ciné-Club », titre de profil).

### 11.4 Hall of Fame hebdo ✅ 01/12

Trois catégories : **Box-Office King** (meilleure affiche) · **Meilleur Coup Indé** (meilleure affiche sans film du Top 3 ni Legendary) · **Plus Gros Braquage** (meilleure contribution d'une seule carte ; à définir avec jetons × multi, par exemple la carte dont le retrait ferait le plus baisser le score 📝).

### 11.5 V2 ✅ 01/12

Poules de 20 joueurs avec montées et descentes thématisées (*Ciné-Club de Quartier → Palais des Festivals*).

---

## 12. Échanges 1v1 ♻️

| Règle | Détail |
|---|---|
| Prérequis | Compte lié, **rareté égale**, 5 échanges par jour au maximum |
| Sécurité | Les deux cartes sont verrouillées dès l'offre ; transfert atomique |
| Cartes alignées | **Non échangeables du lock au Tape Report** (§8) 📝 |
| Bonus d'échange | 1 par jour, si la carte reçue est nouvelle dans la collection : 50 Spools + 1 fragment de booster (5 fragments = 1 booster) |
| Wishlist, échange aveugle, historique « Échangé avec @pseudo » | Inchangés |

Avec des cases et des stickers qui comptent, **l'échange porte désormais sur une copie précise** (film + case + stickers), pas seulement sur un film.

---

## 13. Économie des Spools

### 13.1 Principes ♻️ (✅ 30/11)

- F2P éthique : un joueur gratuit actif progresse sans payer. Les Spools accélèrent ou ciblent, ils ne sont jamais obligatoires.
- **Recycler ne fabrique jamais de Spools** : recycler un booster entier rend moins de 100 % de son prix. C'est ce qui permet de ne pas plafonner l'achat de boosters.

### 13.2 Barème ♻️ (✅ 30/11)

| Rareté | Spools par copie Standard |
|---|---|
| Common | 5 |
| Uncommon | 10 |
| Rare | 25 |
| Epic | 50 |
| Legendary | 125 |
| Mythic | 500 |
| Iconic | 1 250 |

Multiplicateur de palier de case par-dessus (§4.2). Recycler perd la case et les stickers. Booster global 250 Spools, thématique 320. **La routine du jour paie un booster** : 3 quêtes × 50 + bonus de 50 + connexion 50 = 250.

### 13.3 À recalculer avant le playtest 📝

- **Le recyclage d'un booster tombe d'environ 51 % à environ 40 % de son prix** : les finitions tombent désormais aussi sur les Common, où elles valent peu, et plus surtout sur les hautes raretés. Toujours sous 100 %, donc sain ; mais les revenus de recyclage baissent. À trancher : remonter le barème ou l'accepter.
- Le bilan sur un an (§10.4 de la version Shorts) supposait un catalogue de 5 000 Shorts : il ne vaut plus. À refaire dans [`design/economy/econModel.js`](../design/economy/econModel.js) avec un pool de 200 films et des cartes qui finissent `ARCHIVED`.
- Sources et sinks de la version Shorts qui disparaissent : soumission de Shorts, votes, 1er visionnage d'un Short. À remplacer éventuellement par le 1er visionnage d'une bande-annonce.

### 13.4 Craft ♻️

Rare → Legendary uniquement, coût = 20 × la valeur de recyclage (500 / 1 000 / 2 500), **1 craft par jour**, case Standard, **aucun sticker**, pas de tampon Early Pull. **Films `EN SALLE` uniquement** 📝. Le craft ne touche pas à la pity.

---

## 14. L'archivage (remplace Lost Media) ✅ 01/12

- Un film passe `ARCHIVED` quand il quitte le pool (§2.1). **Il garde 100 % de ses métadonnées et sa jaquette** : la contrainte Lost Media liée à l'API YouTube disparaît, puisque les données viennent de TMDB.
- Il ne se drope plus, ne s'aligne plus, ne se crafte plus. Il **s'échange** et **se recycle au barème normal** 📝 (pas de ×2,5 comme les Lost Media : tous les films finissent archivés, ce serait une fontaine à Spools).
- Tampon cosmétique **`DERNIÈRE SÉANCE {date}`** sur la case de chaque exemplaire 📝, et ses chiffres de carrière au verso de la J-card (meilleur rang, séances totales, semaines à l'affiche).
- La collection garde sa valeur de souvenir : « j'avais la Gold de ce film l'année de sa sortie ».

---

## 15. Le Tape Report hebdomadaire 📝

Le Tape Report de la version Shorts (§19 archivé) reste le rendez-vous et garde ses mécaniques : lancement automatique à la première ouverture après le mercredi 15h, une seule push, `SKIP ALL`, écran récap, version courte en mode rapide. Il change de contenu.

**Ordre de la séquence**
1. **Ton affiche, film par film** : jetons de séances et Top 20, puis les stickers conditionnels qui se déclenchent ou non, film par film.
2. **Le multi** qui se monte : synergies, cases, stickers, ×multi en dernier. Le score final tombe à la fin, comme la plus rare au reveal.
3. **Ton duel de Ciné-Club** et ton percentile.
4. **Les montées de rareté** de tes cassettes (animation « RE-RECORD » inchangée, tampon `UPGRADED`).
5. **Les archivages** : animation d'archivage reprise de « ERASED » sans l'effacement (curseur de protection sur SAVE, tampon `DERNIÈRE SÉANCE`).
6. **Les nouveautés de la semaine prochaine**, si elles arrivent au Tape Report (§10.2).

**Push du mercredi 15h** (une seule) : le score et le résultat du duel, par exemple « Ton affiche : 8 420. Victoire contre @Léa. »

---

## 16. Onboarding 📝 à refaire

Le tuto de la version Shorts (§16 archivé) enseignait les archétypes, la lecture d'un Short et les 9 caddies. **Ce qui se garde** : le principe (ouvrir → être bluffé → posséder → en vouloir plus → revenir), la durée cible ≤ 3 min 30, le premier reveal guidé en 3 pauses (cassette = rareté, case, stickers), le SKIP qui garde les boosters bonus.

**Ce qui change**
- La pause 2 (case) et la pause 3 (stickers) apprennent **ce qu'ils rapportent** (« +0,4 multi sur toute ton affiche »), puisque ce n'est plus cosmétique.
- Le pack n°2 à thème (9 archétypes) disparaît ou devient un pack de nouveautés.
- `first_tape` et `day_one` sont retirés (§5.4) : le souvenir du premier tirage est à repenser.
- **Nouvelle étape : composer sa première affiche**, guidée, avec une synergie qui s'allume.
- **Un joueur qui arrive un jeudi** doit pouvoir aligner dès le lock suivant : le tuto doit lui donner de quoi faire 5 films jouables.

---

## 17. Quêtes et succès 📝 à refaire

La proposition du 25/11 (§20 archivé) n'était pas validée. **Ses principes restent bons** : une quête du jour se finit avec les boosters gratuits d'une session ; une quête n'est proposée que si le joueur peut la faire ; pas de quête qui pousse à détruire ; récompenses du jour 3 × 50 + 50 (§13.2).

Ce qui change : les quêtes liées aux Shorts (lectures, archétype de la semaine) disparaissent. Pistes de quêtes de semaine : aligner une affiche avec une synergie de la famille Lien, aligner un film en semaine 4 ou plus, battre son adversaire de Ciné-Club. Les succès cachés (God Pack, pity, Early Pull) restent ; Archivist disparaît avec les Lost Media.

---

## 18. XP, niveaux et battle pass ♻️ (proposition du 23/11, en attente)

Inchangé dans le principe (une barre d'XP qui fait avancer niveau et pass ; track premium cosmétique uniquement ; l'XP ne s'achète pas). Sources d'XP à revoir : retirer soumissions et votes de Shorts, ajouter lock d'une affiche, victoire en Ciné-Club. Détail dans la version archivée (§13).

---

## 19. Monétisation et juridique

- **V1 100 % gratuite.** ♻️
- **Pay-to-win** ✅ 01/12 : les cases et les stickers tombent au hasard et la V1 est gratuite : ce n'est pas du pay-to-win. **Limite** : le jour où des boosters ou des Spools se vendent contre de l'argent réel, payer plus de tirages revient à acheter plus de chances d'avoir de la puissance de jeu. La revue juridique (loot boxes, ANJ, JONUM, DSA mineurs) est alors obligatoire.
- **Règle absolue** : la monnaie ne sort jamais du jeu (pas de revente, pas de cash-out). ♻️
- **Nouveaux points à faire vérifier par un juriste** 📝 :
  - **TMDB** : son API est gratuite pour un usage non commercial ; un usage commercial demande une licence. À clarifier avant toute monétisation, voire avant le lancement public.
  - **Affiches de films** : elles appartiennent aux distributeurs. Les afficher dans un jeu (jaquette de cassette) est à valider.
  - **Bandes-annonces** : embeds YouTube officiels uniquement, comme pour les Shorts.
- Leviers V2+ qui restent sûrs : cosmétiques purs, track premium du pass, partenariats distributeurs (séries numérotées d'avant-première).

---

## 20. Backlog game design

| Priorité | Sujet | Statut |
|---|---|---|
| 🔴 P0 | **Source du Top 20 hebdo France sans CBO** (le Tape Report de 15h en dépend ; scraper un site tiers pose un problème de CGU) | À confirmer, avec un plan B (par exemple, rang par séances seules) |
| 🔴 P0 | **Couverture d'api-cinema sur les petites salles** (sinon les petits films sortent du pool à tort) | À vérifier |
| 🔴 P0 | **Filtre des « non-films »** à l'entrée (reprises, captations) | À spécifier |
| 🔴 P0 | **Playtests du fun jetons × multi** | Thibaut les lance ; mesures à relever ci-dessous |
| 🟠 P1 | Revérifier le modèle avec le vrai catalogue de stickers (§5.3) et l'économie (§13.3) | À faire |
| 🟠 P1 | Injection des nouveautés : mardi 17h01 ou mercredi 15h (§10.2) | À trancher |
| 🟠 P1 | Format des Ciné-Clubs : duels ou cumul (§11.3) | À trancher |
| 🟠 P1 | Seuils de montée de rareté (§3.3) et signal d'attente (§3.2) | À régler |
| 🟠 P1 | Onboarding (§16), quêtes (§17) | À refaire |
| 🟠 P1 | Brief d'intégration pour Antigravity (SPEC_V1 refondue le 02/12, parties produit) | Après les playtests et les planches validées |
| 🟡 P2 | Langue de l'app (FR ou EN). Les tampons repris du code sont en anglais (`UPGRADED`, `GOD PULL`), les stickers en français | À trancher |
| 🟡 P2 | `echo` en semaine de sortie : le dire sur la fiche (« sans effet en S1 ») ou changer l'effet | À trancher |
| 🟡 P2 | Compartiments du Caddy par statut (`MERCREDI PROCHAIN · EN SALLE · ARCHIVES`) au lieu des archétypes | Proposé par la planche cassette |
| 🟡 P2 | Boosters thématiques par genre ou origine (§6.4) | À concevoir |
| 🟡 P2 | Hub social « Le Videoclub » V1 asynchrone (§11 archivé) | Décision Shorts reconduite, contenu à adapter |
| 🟢 P3 | Location (§8) | Après la V1 |

**Mesures de playtest** (cibles et réglages dans la note de pivot, §6)

| Mesure | Cible |
|---|---|
| Part du multi qui vient des synergies, joueur médian | Un tiers à la moitié du multi ajouté |
| Meilleures affiches avec au moins 1 petit film | ≥ 70 % |
| Écart de score p90 / p10 entre joueurs actifs | ≤ 2 |
| Synergie la plus jouée | < 35 % des affiches |
| Écart actif / occasionnel sur le top 5 possédé au lock | < 30 points (sinon, ressortir la Location) |
| Affiches reconduites sans modification | < 20 % |
| Taille du pool | Environ 200 films (régler le plancher de 80 séances) |
| **Et surtout** | Les joueurs jubilent-ils au reveal d'une case ou d'un sticker ? Cherchent-ils les combos d'eux-mêmes ? |

---

## 21. Règles transversales

1. **Un film vaut par ce qu'il apporte à l'affiche.** ✅ 02/12
2. **La rareté mesure l'attente, le score mesure le résultat.** La rareté ne compte jamais dans le score. 📝
3. **Cases et stickers sont du gameplay, tirés indépendamment de la rareté.** Les tampons restent cosmétiques. ✅ 01/12
4. **Aucune case au-dessus du palier 4.** 📝
5. **Une synergie se lit au lock** ; ce qui dépend de la semaine passe par les stickers conditionnels. 📝
6. **Les surcharges ajoutent un trait, n'en effacent jamais** ; 2 au maximum par synergie. ✅ 01/12 / 📝
7. **Rien n'est affiché entre le lock et le Tape Report.** ✅ 02/12
8. **La plus rare d'un booster est toujours révélée en dernier.** ♻️
9. **Une carte ne rétrograde jamais.** ♻️
10. **Recycler perd la case et les stickers** ; recycler un booster entier rend toujours moins de 100 % de son prix. ♻️
11. **Aucun sticker ni finition sur une carte craftée.** ✅ 01/12
12. **Les récompenses de classement ne donnent jamais de boosters ni de Spools au rang.** ✅ 01/12
13. **La monnaie ne sort jamais du jeu.** ♻️
