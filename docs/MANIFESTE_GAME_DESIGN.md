# Manifeste de Game Design — filmarena (nom temporaire ; ex-Fantasy Box-Office, ex-MemeMasters)

> **Statut :** vivant. Chaque décision de game design y est consignée au fil des sessions.
> **Dernière mise à jour :** 23 décembre 2026 — **Packs gratuits** : stock max porté à **3** (1 toutes les 4 h) et **consommés en premier avant le stock de packs bonus** (§0.2, §6.1). 22 décembre 2026 — **Le Ciné-Club devient un salon** : grand tableau de post-it, duels retirés (§11.3) ; **échanges au comptoir d'Erickson**, fin des fragments de pack (§12) ; **appli Box Office** (§11.2, §11.4). Détail de la journée dans [`log.md`](./log.md). 17 décembre 2026 (soir) — **Arbitrages post-playtest v1 verrouillés** : (1) **Programmation unique sur la semaine en cours** avec verrouillage **dimanche 20h00** et brouillard levé **dimanche 20h01** (§0.2, §0.3 #2, §8, §10.1) ; (2) **Jauges de progression de combos en direct** façon Balatro sans suggestion automatique de film (§0.3 #1) ; (3) **Cadence packs 1 toutes les 4 h** (stock max 2, passé à 3 le 23/12) et **retrait des quêtes journalières** pour alléger la charge cognitive (§6.1, §13.2, §17) ; (4) **Box-Office Hebdo 100 % non cumulatif**, **Événements mensuels opt-in de 3–4 semaines** (§11.2, §11.6), et **Ciné-Clubs en duels 1v1 hebdo ouverts en cours de route + mots dans le Hall** (§11.3). 17 décembre 2026 (matin) — Cadence 3h + jauges temps réel. 8 décembre 2026 — **Boby**, le panda roux groom. 7 décembre 2026 — « Ma programmation » ; walkout `Legendary+`. 6 décembre 2026 — DA « village » B3. 3 décembre 2026 — Lexique officiel (§1.1).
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

> **Chaque semaine, compose ta programmation : les 5 cassettes qui feront le plus gros box-office.**

Chaque cassette est un **film en salle en France**. On les tire dans des packs, on les collectionne dans la Vidéothèque, on les échange. Chaque mardi, on aligne 5 films ; le mercredi suivant, les vraies séances et le vrai Top 20 France donnent le score.

La magie du jeu, façon *Balatro* : **un film vaut par ce qu'il apporte à la programmation, pas seulement par ses propres chiffres.** ✅ 02/12. Un film médiocre peut compléter un combo de genre, partager un acteur avec le blockbuster du moment, et porter un boîtier et des stickers qui multiplient le score de toute la programmation. Dropper un film avec un boîtier spécial et de bons stickers, c'est savoir qu'il va rapporter, et jubiler d'avance.

Inspirations : *Balatro* (combos et multiplicateurs), *MPG* et *Fantasy Premier League* (boucle hebdo entre amis), et le pack opening de la version précédente.

### 0.1 Ce qu'on garde, ce qui change ✅ 01/12

- **On garde** : la DA vidéoclub et cassettes VHS en 3D, le plaisir tactile de l'ouverture de pack, les boîtiers (finitions), les stickers sur le boîtier (3 maximum), la Vidéothèque, les Bobines, les échanges 1v1, et **aucun sticker ni boîtier spécial sur les cassettes craftées**.
- **On change** : une cassette = un film en salle (affiche, casting, réalisation, durée, pays, genres, bande-annonce YouTube). Quand un film quitte les salles, il passe `ARCHIVED` : il ne se drope plus, mais garde toutes ses métadonnées et sa jaquette dans la Vidéothèque.
- **Le salary cap est abandonné** au profit d'un score direct : jetons × multi (§9).
- **Les boîtiers et les stickers deviennent du gameplay** (§4, §5). ✅ 01/12

### 0.2 Les rendez-vous

| Rendez-vous | Quand | Ce qui se passe |
|---|---|---|
| Packs | 1 gratuit toutes les 4 h (max 3 en stock, consommés avant les bonus, ✅ 23/12, §6) | Ouvrir, chercher le boîtier et les stickers qui feront le multi |
| **Verrouillage de la programmation** | **Dimanche 20h00** | Les 5 cassettes de la **semaine en cours** sont verrouillées avant les estimations du lundi. À **20h01**, le brouillard se lève : les programmations des amis deviennent visibles (§10) |
| **Tape Report** | **Mercredi 15h00** | Scores de la semaine écoulée, scores du Ciné-Club, classement d'événement mensuel, montées de rareté, archivages (§15) |
| Ciné-Club & Événements | Toute la semaine / 3–4 sem. (événements opt-in) | Le salon des amis & événements thématiques mensuels (§11) |

### 0.3 Principes d'expérience ✅ 02/12

Cinq principes posés par Thibaut. Ils priment sur les propositions d'écran et de mécanique qui les contredisent.

1. **Le joueur choisit ses films lui-même, avec jauges de combos façon *Balatro*.** ✅ 17/12 (amendé). Aucun tri « meilleur ajout » ni recommandation automatique de film : le joueur garde la pleine maîtrise de son 5. En revanche, l'écran de composition et le sélecteur affichent en direct le Multi total et les **jauges de progression des combos** (ex. `FR 3/5`, `Drame 2/3`), avec un retour visuel et sonore immédiat à chaque ajout.
2. **Une seule programmation à la fois, sur la semaine en cours.** ✅ 17/12. Le joueur compose directement sa programmation pour le **Tape Report du mercredi suivant 15h00**, jusqu'au verrouillage du **dimanche 20h00**. Une fois verrouillée, sa programmation passe en lecture seule jusqu'au mercredi 15h00 (un nouveau joueur sans programmation verrouillée peut préparer la semaine suivante dès le dimanche soir). Plus de double onglet « En cours / Prochaine » qui prête à confusion.
3. **Le reveal détaille l'impact des boîtiers et des stickers.** Chaque boîtier et chaque sticker révélés disent ce qu'ils apportent au score, avec leur condition (§7).
4. **Le score du Tape Report est ultra juicy**, à la manière de *Balatro*, mais habillé de notre thème : cinéma, vidéoclub, VHS (§15).
5. **Jamais de flux d'informations en vrac.** Toute information est rangée dans une catégorie simple et toujours la même (par exemple : Impact, Film, Résultats), pour rester lisible d'un coup d'œil.

---

## 1. Identité : cassette, boîtier, pack, Bobines

| Élément | Porte | Contenu |
|---|---|---|
| **La cassette** | Le film et sa rareté | **L'affiche du film occupe la face avant de la cassette**, dans le cadre de sa coque de rareté (couleur = rareté, §3) ; un pied sous l'affiche donne les genres, le pays et la rareté. **Au dos de la cassette, la mécanique** : étiquette (genres, titre, réalisation, durée, visa), fenêtre, bobines. **La jaquette**, l'autocollant au dos du boîtier, porte la fiche du film, sans affiche : accroche TMDB, réalisation, 3 têtes d'affiche, pays et VO, genres, sortie et séances du premier jour, semaine d'exploitation, chiffres de la semaine, « Échangé avec ». La **bande-annonce** passe dans un **magnétoscope et une télé** : la cassette entre dans le magnétoscope, la télé s'allume. Chaque genre a une **couleur de rayon** et un code de 3 lettres, sur la cassette, la jaquette et la tranche ; le bandeau d'archétype disparaît. ✅ 02/12 au soir (piste D, remplace l'affiche sur la jaquette retenue plus tôt le même jour) |
| **Le boîtier** | La finition | Il donne du **multi** (§4). Il porte les stickers bonus (§5) et les stickers décoratifs (§5.4) |
| **Le pack** | 5 cassettes | Animation d'ouverture inchangée, la plus rare révélée en dernier (§7) |
| **Les Bobines** | La monnaie | Arrachées au recyclage (§13). Clés techniques `shards*` inchangées |

- **Ouvrir un pack se dit OPEN**, jamais EJECT : EJECT est réservé au magnétoscope (il rend la cassette). ♻️ La bande-annonce se lance par **▶ LECTURE** ✅ 02/12.
- **L'app passe en français** ✅ 03/12, sauf les termes gardés en anglais au §1.1.

### 1.1 Lexique ✅ 03/12

**Ces noms font foi dans toute l'app, à l'écran, dans les docs et dans les briefs.** Quand un ancien terme apparaît ailleurs dans ce manifeste ou dans le code, c'est le nom de cette table qui compte. Les identifiants du code (`tape`, `caddy`, `booster`, `shards`…) peuvent rester : seul ce que voit le joueur doit changer.

**Nom du jeu : filmarena** (temporaire) ✅ 03/12. Remplace MemeMasters et Fantasy Box-Office à l'écran.

**Les objets**

| Nom | Ce que c'est | Remplace | Statut |
|---|---|---|---|
| **Cassette** | Le film qu'on possède : la cassette avec son boîtier et ses stickers | *tape*, *card*, *carte* | ✅ |
| **Film** | Le film lui-même : affiche, casting, bande-annonce, chiffres. On dit « film » pour les données, « cassette » pour l'objet possédé | — | 📝 |
| **Coque** | Le plastique de la cassette. Sa couleur donne la **rareté** | *shell* | ✅ |
| **Boîtier** | La finition (Standard, Gold…). Il donne du **multi** et porte les stickers | *case*, *étui*, *jewel-case*, *collector case*, *finition* | ✅ |
| **Jaquette** | L'autocollant au dos du boîtier, avec la fiche du film | *J-card*, *autocollant au dos* | ✅ |
| **Sticker** | Tout ce qui se colle sur le boîtier. **Sticker bonus** : les 21 qui donnent du score (§5.3), 3 au maximum. **Sticker décoratif** : sans effet de jeu, hors des 3 places (`god_pull`, `UPGRADED`, `No. XXX/NNN`, `DERNIÈRE SÉANCE`, étiquette orange avant-sortie) | *tampon*, *stamp*, *étiquette* | ✅ (adjectifs 📝) |
| **Exemplaire** / **Doublon** | Chaque cassette possédée est un exemplaire ; à partir du 2ᵉ du même film, c'est un doublon (×N) | *copie*, *duplicate* | 📝 |
| **Pack** | La boîte qu'on ouvre pour révéler 5 cassettes. Packs thématiques, God Pack | *booster*, *5-pack*, *caddy* (la boîte 3D) | ✅ |
| **Vidéothèque** | L'endroit où sont rangées les cassettes du joueur | *Caddy*, onglet *TAPES* | ✅ |
| **Rayons** | Les compartiments de la Vidéothèque | *compartiments* | ✅ |
| **Bobines** | La monnaie | *Spools* (clés `shards*` inchangées dans le code) | ✅ |

**Le jeu**

| Nom | Ce que c'est | Remplace | Statut |
|---|---|---|---|
| **Ma programmation** | Les 5 films qu'on programme dans ses 5 salles pour une semaine. Il y en a toujours deux, qui se distinguent par un adjectif (§8). Le nom vient du métier de gérant de cinéma et ne contient aucun chiffre, pour ne pas se confondre avec le Top 20 du box-office | *Mon Top 5* (07/12), *l'affiche*, *deck*, À L'AFFICHE / PROCHAINEMENT | ✅ 07/12 |
| **Programmation en cours** | Celle qui est verrouillée et sera scorée au prochain Tape Report | *Mon Top 5 en salle*, *affiche en jeu* | ✅ 07/12 |
| **Prochaine programmation** | Celle qu'on compose jusqu'au mardi 17h00 | *Mon prochain Top 5*, *affiche en préparation* | ✅ 07/12 |
| **Programmer** | Mettre un film dans sa prochaine programmation | *aligner*, *ajouter au Top 5* | ✅ 07/12 |
| **Verrouiller** | L'action du mardi 17h00 : on verrouille sa programmation | *lock*, *LOCKING TAPE* | ✅ |
| **Jetons × Multi** | La recette du score (§9) | *chips* | ✅ |
| **Combo** | Une combinaison de films qui s'allume quand elle est remplie (§9.3) | *synergie* | ✅ |
| **Acquis, Paris, Surcharges, Jokers** | Les familles de stickers bonus (§5.2) | — | ✅ (pour l'instant) |
| **Recycler** | Transformer une cassette en Bobines | *recycle* | 📝 |
| **Échange** | Échanger une cassette avec un joueur ; **Échange à l'aveugle** pour le swap mystère | *swap*, *trade*, *SWAP BLIND* | 📝 |
| **ARCHIVED** | Le statut d'un film sorti des salles (§14) | *Lost Media*, *ERASED*, *Erased tape* | ✅ |
| `EN SALLE MERCREDI PROCHAIN` | Le statut d'un film pas encore sorti (§2.2) | — | ✅ |
| **Cinéma** | Le petit cinéma de village que gère le joueur : son hall, ses 5 salles, son décor. Ses amis viennent le visiter. C'est aussi le nom de l'onglet | onglet *CLUB*, *club* | ✅ 04/12 |
| **Salle 1 à 5** | Les 5 salles du Cinéma. Chaque film de Ma programmation passe dans une salle | — | ✅ 03/12 (DA petit cinéma) |
| **Boby** | Le panda roux groom, mascotte du cinéma. Son nom vient des Bobines (§22.6) | *Rémi* (planche d'inspiration) | ✅ 08/12 |
| **Floyd** | Le facteur, un flamant rose. Il tient la Poste et fait sa tournée dans le village (§22.7) | — | ✅ 22/12 |
| **Erickson** | Le gérant du vidéoclub, un hérisson geek (§22.7) | — | ✅ 22/12 |
| **FloydBook** | Le réseau social du village, tenu par Floyd : le profil de chaque joueur (§22.8) | *Vitrine*, *Showcase* | ✅ 23/12 |
| **Mur, Infos, Album, Trophées** | Les quatre onglets d'un profil FloydBook. L'**Album** montre 6 cassettes choisies | *vitrine* | ✅ 23/12 |
| **Coup de bec** | Le petit signe amical qu'on envoie depuis le profil d'un joueur | *poke* | 📝 |
| **Rayon des échanges** | Les offres en cours des autres joueurs, de tout le monde ou du Ciné-Club (§12). « Le Rayon » dans l'app | *market*, hôtel des ventes | 📝 |

**Gardés en anglais** ✅ 03/12 : les 7 raretés (Common, Rare, Epic, Legendary, Mythic, Iconic…), **Tape Report**, **Reveal**, **Walkout**, **God Pack**, les touches **OPEN** et **EJECT** (et ▶ LECTURE), le statut **ARCHIVED**.

**Onglets** ✅ 06/12, renommé le 07/12 : **ACCUEIL · PROGRAMME · VIDÉOTHÈQUE · CINÉMA · MOI**. Ciné-Club, Box-Office Hebdo et Hall of Fame sont épinglés sur **le tableau** du hall, dans l'onglet CINÉMA ✅ 06/12.

**Textes d'effet (reveal, fiche, Tape Report)** ✅ 07/12 : ce qui touche les 5 films s'écrit **« sur toute ta programmation »** (« +0,1 multi sur toute ta programmation. ») ; les 4 autres s'écrivent **« tes 4 autres films »**. Le vrai classement s'écrit toujours **« Top 20 du box-office »**. « Top 5 » n'apparaît plus nulle part dans l'app.

**Encore ouverts** 📝 : « salle » dans les données réelles (séances par salle, nombre de salles en S1), qui se confond avec les 5 salles du joueur ; routine, quêtes du jour, succès et badges (§17).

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
| `SORTIE REPORTÉE` | Sa date de sortie a bougé après l'injection | Non | Il ne marque rien cette semaine ; alerte avant le verrouillage s'il est aligné |
| `ARCHIVED` | Moins de 80 séances dans la semaine | Non | Non. Il reste dans la Vidéothèque avec toutes ses données (§14) |

Sur la cassette ✅ 03/12 : tout exemplaire tiré **avant la date de sortie officielle** du film reçoit un sticker décoratif, une **étiquette de prix orange** portant la date de sortie. **Cette étiquette ne disparaît pas à la sortie du film** : elle reste collée en permanence sur l'exemplaire comme marqueur cosmétique (« tiré avant la sortie officielle »), sans effet de jeu et hors des 3 places de stickers bonus (§5.4). Si la date de sortie est reportée, **aucun sticker `REPORTÉ` ni étiquette barrée** : seule la date affichée sur l'étiquette orange est mise à jour. Détail : [`design/cassette-affiche/`](../design/cassette-affiche/README.md).

### 2.3 Les données de jeu d'un film

Ce sont les traits que lisent les combos (§9.3). **Ils sont figés à l'injection**, pour que tout se lise au moment de composer.

| Trait | Source | Règle |
|---|---|---|
| Pays | TMDB `origin_country` | **Un seul pays par film** : le premier listé. Une coproduction FR/BE dont la France est listée en premier compte FR |
| Genres | TMDB | **Les 2 premiers genres** seulement, sinon « Drame » est partout |
| Casting | TMDB | **Les 3 premiers rôles** |
| Réalisation | TMDB | |
| Durée | TMDB | |
| Séances du premier jour | api-cinema, jour de sortie | Nombre de séances en France le jour de la sortie, hors avant-premières, figé ensuite. Remplace le nombre de salles de la semaine 1 pour Circuit Indé ✅ 22/12 |
| Semaine d'exploitation | Calculée | S1 = semaine de sortie |
| Visa | TMDB `release_dates` FR | TP, -12, -16, -18 ou rien. **Affiché, sans effet de jeu** |
| Langue originale | TMDB `original_language` | **Affichée, sans effet de jeu** |

Budget, recettes et récompenses ne sont ni affichés ni comptés : souvent absents pour les films français, recettes mondiales et tardives, récompenses absentes de l'API.

### 2.4 Les sources de données (sans licence CBO) ✅ 01/12

| Source | Sert à |
|---|---|
| **TMDB** | Catalogue, dates de sortie FR, affiches, casting, réalisation, durée, pays, genres |
| **api-cinema.com** | Séances programmées, film par film, jour par jour |
| **Classement Top 20 hebdo France** | Paliers Top 20 (§9.1) — ⚠️ **source à confirmer**, voir §20 |
| **YouTube** | Bande-annonce lue dans la télé du magnétoscope ; vues de la bande-annonce FR pour mesurer l'attente (§3.2) |

**Séances comptées** 📝 : toutes les séances datées du mercredi au mardi de la semaine jouée, **relevées chaque jour** (pas un instantané du mardi soir : les films qui marchent gagnent des séances en cours de semaine). **Les avant-premières avant la date de sortie ne comptent pas.**

### 2.5 La phase manuelle des playtests ✅ 04/12 (principe), 🧪 (valeurs)

Pour les premiers playtests, **Thibaut alimente le pool et les chiffres à la main**. L'automatisation (api-cinema, signal d'attente, source du Top 20) vient après, une fois le plaisir de jeu prouvé. Les règles des §2.1 à §2.4 et du §9.1 restent la cible ; cette section dit ce qui change en attendant.

| Sujet | Phase manuelle | Phase automatique (cible) |
|---|---|---|
| **Taille du pool** | **40 à 60 films** : ceux en salle et les sorties de la semaine | Environ 200 (§2.1) |
| **Entrée d'un film** | Thibaut donne l'identifiant TMDB et écarte les non-films. **Les traits se remplissent depuis TMDB**, jamais à la main (une faute de frappe dans un nom d'acteur casse un combo) | Toutes les sorties nationales, filtrées automatiquement |
| **Rareté** | Thibaut classe la vague par attente et applique les quotas du §3.2 | Signal d'attente mesuré (§3.2) |
| **Chiffres de la semaine** | Saisis le mercredi depuis le **box-office hebdo publié** : **entrées** de la semaine, **rang**, **nombre de salles** | Séances relevées chaque jour (§2.4) |
| **Jetons** | Paliers d'**entrées** (ci-dessous) | Paliers de séances (§9.1) |
| **Top 20** | Le rang du même box-office hebdo | Source à confirmer (§20) |
| **Séances du premier jour** | api-cinema, une requête par nouveau film | Identique |
| **ARCHIVED, SORTIE REPORTÉE** | Marqués par Thibaut, pour garder 40 à 60 films | Seuil de séances, date TMDB |
| **Tape Report** | Publié quand la saisie est validée, 15h00 visé | Mercredi 15h00 |

**Paliers d'entrées** 🧪 : les paliers de séances du §9.1, multipliés par **25 spectateurs par séance en moyenne**. C'est une hypothèse à vérifier sur les premières semaines.

| Entrées sur la semaine | Jetons |
|---|---|
| ≥ 600 000 | 400 |
| 400 000 – 599 999 | 350 |
| 275 000 – 399 999 | 300 |
| 190 000 – 274 999 | 250 |
| 125 000 – 189 999 | 200 |
| 80 000 – 124 999 | 160 |
| 50 000 – 79 999 | 120 |
| 30 000 – 49 999 | 90 |
| < 30 000, ou absent du classement publié | 60 |

**Stickers qui lisent les séances** 🧪 :
- `prolongation` (Prolongation) : **plus d'entrées que la semaine précédente**, au lieu de plus de séances.

Les autres stickers et combos ne changent pas : ils lisent des traits figés, le rang ou la part de joueurs qui ont programmé le film.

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

- Une seule direction : **une cassette ne rétrograde jamais.** ♻️
- Au Tape Report, un film dont le résultat dépasse l'attente monte : **entrée dans le Top 20 → Rare au minimum ; Top 10 → Epic au minimum ; Top 3 → Legendary au minimum.** Les seuils sont à régler.
- Le sticker décoratif **`UPGRADED — was X`** se pose sur chaque exemplaire tiré avant la montée (règle Early Pull : par exemplaire, rareté au moment du tirage, perdu au recyclage, suit l'exemplaire à l'échange). ♻️
- Les offres d'échange ouvertes qui contiennent la cassette sont annulées, et les deux joueurs prévenus (la règle de rareté égale ne tient plus). ♻️

### 3.4 Probabilités de drop, God Pack, pity ♻️

La rareté est tirée d'abord, puis un film dans cette rareté (§6.3).

| Rareté | Chance par cassette |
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
- **Pity** : 30 packs sans Epic+ → Epic garantie ; 80 sans Legendary+ ; 200 sans Mythic+ ; 500 sans Iconic. Remise à zéro dès qu'une cassette du niveau est tirée.

---

## 4. Les boîtiers — gameplay ✅ 01/12

### 4.1 Indépendantes de la rareté ✅ 01/12

Un boîtier est tiré **sur chaque cassette, quelle que soit sa rareté**. Un petit film peut sortir en Gold : c'est voulu.

### 4.2 Les paliers de boîtier 🧪

**Le multi et le multiplicateur de recyclage appartiennent au palier, pas au boîtier.** Un boîtier n'est qu'un visuel rangé dans un palier, avec son propre taux de drop.

| Palier | Multi apporté à la programmation | Recyclage | Boîtiers aujourd'hui | Budget de drop du palier |
|---|---|---|---|---|
| 0 | +0 | ×1 | Standard | le reste |
| 1 | +0,1 | ×1,5 | Foil | 6 % |
| 2 | +0,2 | ×2,5 | Prismatique | 2 % |
| 3 | +0,4 | ×5 | Gold | 0,5 % |
| 4 | **×1,5** | ×10 | Glitch | 0,05 % |

À 15 cassettes par jour : environ 1 Foil par jour, 2 Prismatiques par semaine, 1 Gold toutes les 2 semaines, 1 Glitch tous les 4 à 5 mois.

### 4.3 Ajouter de nouveaux boîtiers plus tard ✅ 01/12 (principe), 📝 (mécanique)

- Un nouveau boîtier (événementiel, saisonnier, partenariat) **entre dans un palier existant** et **prend sur le budget de drop de ce palier**. Par exemple, un boîtier Halloween de palier 2 fait passer le Prismatique de 2 % à 1,5 % pendant l'événement. La puissance totale et l'économie ne bougent pas.
- **Aucun boîtier au-dessus du palier 4.** Un boîtier plus rare se distingue par son visuel ou sa numérotation, jamais par un multi plus fort : c'est le garde-fou contre l'inflation de puissance.
- Données : une table `case_finishes` (code, palier, taux, visuel, fenêtre d'activité) et une table `case_tiers` (multi, recyclage).

### 4.4 Cosmétiques déblocables (hors hasard, hors jeu) ♻️

Auras et bordures de profil, effets d'échange : purement cosmétiques, sans effet sur le score.

---

## 5. Les stickers bonus — gameplay ✅ 01/12

### 5.1 Règles 🧪

- **23 stickers bonus** ✅ 22/12 (21 le 02/12), chacun tiré **indépendamment** sur chaque cassette ouverte, **quelle que soit sa rareté**. ✅ 01/12
- **Aucun sticker garanti par pack** ✅ 22/12 (le 1 sticker garanti du 07/12 est retiré) : tirage purement indépendant sur chaque cassette.
- **Densité de 10 % par cassette** : chaque sticker est tiré indépendamment contre son taux. Répartition par rareté de sticker : Common 54 %, Uncommon 26 %, Rare 13 %, Epic 5,4 %, Legendary 1,5 %, Mythic 0,1 %. ♻️
- **Ce que ça donne** 🧪 : ~0,5 sticker par pack (~41 % des packs portent au moins 1 sticker), environ 7 stickers par semaine à 2 packs par jour et 10 à 3 packs. Un Epic ou mieux dans ~3,5 % des packs.
- **3 stickers bonus maximum par boîtier**, sans doublon sur un même boîtier. ♻️
- Un sticker agit **sur toute la programmation** : son bonus s'ajoute au multi de toute la programmation (§9). Sa **condition** éventuelle se vérifie **sur son propre film**, au Tape Report.
- **Une surcharge n'ajoute jamais un trait que le film a déjà** ✅ 28/12 : pas de Visa tricolore sur un film français, d'Import US sur un film américain, d'Âmes sensibles sur un film d'horreur, ni d'Art et Essai sur une petite sortie connue au tirage. Le taux du sticker écarté passe aux autres stickers de même rareté : la densité et la répartition ne changent pas.
- **Un acteur ou un réalisateur ajouté est à l'affiche en ce moment sur un autre film** ✅ 28/12, jamais au générique du film qui porte le sticker. On pioche dans les films du dernier Top 20 encore en salle, sinon dans les autres films en salle. Si personne ne convient, ce sticker ne tombe pas.
- Les stickers **suivent l'exemplaire** à l'échange et **sont perdus au recyclage**. ♻️
- **Aucun sticker sur une cassette craftée.** ✅ 01/12
- **Règle d'or visuelle** : aucun chiffre, pourcentage ou règle gravé sur le visuel. Le sticker est un objet de cinéma qui **évoque** son pouvoir ; la règle exacte s'affiche dans l'app. On peut donc rééquilibrer sans toucher aux assets 3D. ✅ 01/12

### 5.2 Les familles ✅ 01/12, noms ✅ 02/12

Noms côté joueur entre parenthèses. **Grammaire visuelle : la silhouette dit la famille, la finition dit la rareté.**

1. **Inconditionnels (Acquis)** : un bonus garanti, quoi qu'il arrive.
2. **Conditionnels (Paris)** : un pari sur la semaine du film, résolu au Tape Report. Au reveal et dans la fiche, la donnée actuelle de la condition s'affiche quand elle existe (rang ou séances de la semaine d'avant), pour que le joueur jauge ses chances 📝.
3. **Surcharges** : elles **ajoutent un trait** au film (pays, genre, durée, petite sortie, acteur, réalisation) pour débloquer un combo. **Elles n'effacent jamais un trait réel** (un film FR avec `+US` compte FR et US) et ne touchent jamais aux séances ni au Top 20. **Une durée modifiée ne compte que dans le sens utile** ✅ 22/12 : Version longue ne sert que Marathon, Non-stop ne sert que Séance Express, et la durée réelle du film reste valable partout ailleurs. **2 surcharges au maximum comptent pour un même combo.**
4. **Jokers** : découpés à la silhouette (clap, lama). `carte_blanche` et `llama`.

### 5.3 Le catalogue des 23 ✅ 22/12, 🧪 (valeurs)

**Changements du 22/12** ✅ : le **Score Critique sort du jeu** (stickers, fiche du film, admin). Presse unanime devient Séance privée, Navet d'or change de condition, Non-stop devient une surcharge, Copie zéro s'additionne au lieu de multiplier, File d'attente et Ventre mou arrivent. Brief : [`design/stickers/PROMPT_ANTIGRAVITY_STICKERS_V2.md`](../design/stickers/PROMPT_ANTIGRAVITY_STICKERS_V2.md).

Planche validée par Thibaut le 02/12 : [`design/stickers/collection-jeu.html`](../design/stickers/collection-jeu.html). Taux par sticker et lignes de règle exactes : [`design/stickers/README.md`](../design/stickers/README.md). Les codes restent techniques ; le joueur voit le nom affiché.

| Rareté | Code | Nom affiché | Famille | Effet |
|---|---|---|---|---|
| Common | `ticket_stub` | Talon de ticket | Acquis | +0,1 multi |
| Common | `premiere_seance` | Première séance | Pari | +0,2 multi si le film joue sa semaine de sortie (S1) |
| Common | `visa_cnc` | Visa tricolore | Surcharge | Le film compte aussi comme FR. Aucun logo ni numéro du CNC sur le visuel |
| Common | `prime_time` | Non-stop | Surcharge | −45 min à la durée du film (Séance Express) |
| Common | `prolongation` | Prolongation | Pari | +0,3 multi si le film a plus de séances que la semaine précédente |
| Uncommon | `version_us` | Import US | Surcharge | Le film compte aussi comme US |
| Uncommon | `seance_privee` | Séance privée | Pari | +0,3 multi si moins de 10 % des joueurs ont programmé ce film, ou si tu es le seul |
| Uncommon | `file_attente` | File d'attente | Pari | +0,3 multi si ce film est l'un des 3 plus programmés par les joueurs |
| Uncommon | `ventre_mou` | Ventre mou | Pari | +0,3 multi si ce film finit entre la 11e et la 20e place du box-office |
| Uncommon | `frisson` | Âmes sensibles | Surcharge | Le film compte aussi comme Horreur |
| Uncommon | `director_cut` | Version longue | Surcharge | +45 min à la durée du film (Marathon) |
| Uncommon | `echo` | Bouche-à-oreille | Pari | Ajoute en jetons 20 % des jetons du film la semaine précédente. Sans effet en S1 (voir §20) |
| Rare | `increvable` | Toujours à l'affiche | Pari | +0,3 multi si le film est en semaine 3 ou 4 ; +0,5 en semaine 5 ou plus |
| Rare | `plaisir_coupable` | Navet d'or | Pari | +0,5 multi si le film, tiré Epic ou plus, est hors du Top 10 du box-office pendant ses 2 premières semaines |
| Rare | `outsider` | Outsider | Pari | +0,5 multi si le film était Common ou Uncommon au tirage **et** entre dans le Top 20 |
| Rare | `passeport` | VOSTF | Surcharge | Le film compte comme un pays de plus, absent du reste de la programmation (Tour du Monde) |
| Epic | `immunite_cut` | Laissez-passer | Acquis | +0,3 multi, et le film garde au moins le palier Top 20 #11–20 (+50 jetons) même hors du Top 20 |
| Epic | `marquee_cameo` | Caméo | Surcharge paramétrique | Au tirage, pioche un acteur à l'affiche en ce moment sur un autre film (§5.1) : le film compte comme l'ayant à son casting (Cycle Acteur). L'acteur est stocké sur l'exemplaire |
| Epic | `label_art_essai` | Art et Essai | Surcharge | Le film compte comme une petite sortie (moins de 500 séances le premier jour) pour Circuit Indé |
| Epic | `llama` | Lama copieur | Joker | Copie sur son film l'effet du meilleur sticker d'un autre film de la programmation (détail ci-dessous) |
| Legendary | `cyanotype_auteur` | Un film de… | Surcharge paramétrique | Même principe avec un réalisateur (Double Réal) |
| Legendary | `copie_zero` | Copie zéro | Acquis | **+0,6** multi |
| Mythic | `carte_blanche` | Carte blanche | Joker | Compte comme n'importe quel trait pour **chaque** combo (il compte comme une surcharge), et **×1,5** multi |

**Lama copieur** ✅ 02/12 (Thibaut tient au lama de l'ancienne collection). Au Tape Report, on essaie chaque sticker posé sur les 4 autres films, appliqué **au film du lama** (un pari juge sa condition sur ce film, une surcharge lui donne son trait), et on garde celui qui fait le plus monter le score de la programmation. Il ne copie ni un autre lama ni Carte blanche. Rien à copier : aucun effet. À côté d'une Copie zéro, il donne un deuxième +0,6.

**Séance privée et File d'attente** ✅ 22/12 : la part de joueurs est celle figée au verrouillage, programmations reconduites comprises. Le résultat se lit donc dès que le brouillard se lève (dimanche 20h01), sans dévoiler aucun chiffre de box-office. Pour File d'attente, les ex æquo de la 3e place comptent, et il faut au moins 2 joueurs sur le film.

Le modèle a été calibré avec des stickers qui donnent tous du multi (+0,1 à ×2 selon la rareté). Avec ce catalogue, 9 stickers sur 23 sont des surcharges : leur valeur passe par les combos qu'ils débloquent. À revérifier dans le modèle avant le playtest.

### 5.4 Les stickers décoratifs : cosmétiques, à part ✅ 01/12

`god_pull`, `UPGRADED — was X`, `No. XXX/NNN`, `DERNIÈRE SÉANCE` (§14) et l'**étiquette orange avant-sortie** (§2.2, permanente sur tout exemplaire tiré avant la sortie officielle — le sticker `REPORTÉ` est supprimé ✅ 03/12) **n'ont aucun effet de jeu** et **n'occupent pas les 3 places de stickers bonus**. Sinon, s'inscrire tôt donnerait du score.

*(La collection permanente de 20 stickers cosmétiques de la version Shorts — `rewind`, `price_tag`… — est remplacée par le catalogue des stickers bonus ; seul le lama y entre, devenu Joker. **La collection Founder est retirée, `first_tape` et `day_one` compris** ✅ 02/12 ; Thibaut peut encore y revenir.)*

---

## 6. Les packs

### 6.1 Format ✅ 01/12 (5 cassettes), 🧪 (cadence)

- **5 cassettes par pack**, comme les 5 salles de la programmation.
- **1 pack gratuit toutes les 4 h**, **3 en stock au maximum** ✅ 23/12 (passé de 2 à 3 ; arbitrage initial 17/12 : rythme régulier sans surcharge de doublons). **Ordre de consommation** ✅ 23/12 : à l'ouverture, les **packs gratuits en stock (les 3 au maximum) sont toujours consommés en premier** avant d'entamer le stock de **packs bonus**, afin de relancer la jauge de recharge sans perdre de temps. La progression vers le prochain pack gratuit s'affiche en temps réel via le contour du bouton **OPEN** sur La Place (1 tour complet = 1 nouveau pack) et une **boîte de pop-corn** qui se remplit à côté de Boby au Guichet (boîte pleine = 1 pack gratuit).
- **Quêtes journalières retirées** ✅ 17/12 (§17) : pour ne pas alourdir l'app avec une couche de tâches quotidiennes, les Bobines viennent désormais du recyclage des doublons et des bonus d'échange, et servent à acheter des **packs (250 Bobines)** ou des **cosmétiques / future déco** en boutique (§13).
- **Pas de plafond sur les packs achetés en Bobines.** ✅ 01/12 Un joueur qui vide ses Bobines pour gagner une semaine n'en a plus pour la suivante : c'est son pari.

### 6.2 Le slot nouveauté 📝

**Une cassette sur cinq est toujours tirée parmi les nouveautés `EN SALLE MERCREDI PROCHAIN`.** Sans ce slot, les ~20 sorties de la semaine se noient dans 200 films.

### 6.3 La tête de gondole 📝

Dans une rareté donnée, les films récents sortent plus souvent : **nouveautés et films en S1 ×3, S2–S3 ×2, le reste ×1.** C'est le mur des nouveautés du vidéoclub.

**Ce que donne le modèle** (joueur à 3 packs par jour, sur les 6 jours avant le verrouillage) : il possède la nouveauté Legendary de la semaine dans 46 % des cas, l'Epic dans 91 %, chaque Rare dans 83 %, chaque Common dans 78 %. 🧪

### 6.4 Packs thématiques 📝

Les 9 packs thématiques de la version Shorts (un par archétype) n'ont plus de sens. Piste : des packs par **genre** ou par **origine**, au même prix (320 Bobines), qui aident à monter un combo. À concevoir (§20).

---

## 7. Le reveal et le walkout ♻️ + 📝

- Révélation une par une, **la plus rare toujours en dernier**. Cassette → boîtier → stickers. ♻️
- **Walkout uniquement sur la rareté de la cassette (coque)** ✅ 07/12 : déclenché à partir de **Legendary** (`Legendary`, `Mythic`, `Iconic`, durées et phases de la version Shorts). Pas de walkout sur les boîtiers rares ni sur les stickers (même Legendary/Mythic ou multi-stickers) : leur mise en scène passe par l'animation 3D dédiée aux étapes Boîtier et Stickers, renforcée selon leur rareté.
- **Le reveal détaille l'impact du boîtier et de chaque sticker** ✅ 02/12 (§0.3) : ce qu'il apporte (« +0,4 multi sur toute ta programmation ») et sa condition (« +0,3 multi si ce film entre dans le Top 20 du box-office »), écrits selon la règle des textes d'effet (§1.1). Pour une surcharge : le trait ajouté. Le détail est rangé sous une seule catégorie, **Impact**, distincte des infos du film.
- ~~Le reveal signale les liens avec ta collection~~ : **retiré le 02/12**, contraire au principe « le joueur trouve les combos lui-même » (§0.3).
- **Les doublons se voient dès l'ouverture** ✅ 02/12 : un même compteur ×N jaune, de la bulle du reveal à la tranche dans la Vidéothèque. La bulle du boîtier ne compare pas le nouvel exemplaire aux tiens : **retiré le 02/12** (§0.3).
- **Plus de « vu / pas vu »** ✅ 02/12 : le visionnage de la bande-annonce n'est plus suivi à l'écran.
- ~~Fil rouge dans la Vidéothèque~~ (repère des films qui partagent un acteur ou la réalisation) : **retiré le 02/12** par Thibaut, contraire au §0.3. Antigravity l'avait livré : son retrait est demandé dans le brief cassette, section 7.
- Anti-lassitude, mode rapide, partage du moment : ♻️.

---

## 8. Ma programmation (les 5 films de la semaine)

- **5 films différents**, choisis dans sa collection. ✅ 01/12
- **Une seule programmation active (semaine en cours)** ✅ 17/12 (§0.3) :
  - **Du mercredi au dimanche 20h00** : le joueur compose librement sa programmation pour le **Tape Report du mercredi suivant à 15h00**.
  - **Du dimanche 20h00 au mercredi 15h00** : la programmation est **verrouillée** (lecture seule, cadenas, zéro chiffre de box-office exposé). Un nouveau joueur arrivé après dimanche 20h00 sans programmation verrouillée peut déjà préparer celle de la semaine suivante.
- **Un seul lieu dans le Cinéma** ✅ 17/12 : le mur « Ma programmation » (onglet PROGRAMME) affiche les 5 cadres numérotés 1..5 ; dimanche 20h00, les cadres se verrouillent en place jusqu'au Tape Report.
- **Composer façon *Balatro*** ✅ 17/12 : l'écran affiche en direct le Multi total, les combos allumés et les **jauges de progression de combos** (sans tri ni suggestion automatique de film). La liste complète des combos reste consultable.
- **Verrouillage dimanche 20h00** (heure de Paris) pour la semaine en cours (avant la parution des estimations week-end du lundi matin). ✅ 17/12
- **Gel des cassettes alignées** du verrouillage au Tape Report : pas d'échange, pas de recyclage, pas d'offre. Avant le verrouillage, une cassette programmée ne s'échange déjà pas (§12). ✅ 22/12 Boîtier, stickers et surcharges sont **figés au verrouillage**. 📝
- **Reconduction automatique** de la programmation précédente si le joueur oublie, avec une alerte si un film est passé `ARCHIVED` ou `SORTIE REPORTÉE` (il ne marque rien). ✅ 01/12
- **Location** (aligner un film qu'on ne possède pas) : **pas en V1**. ✅ 01/12

---

## 9. Le score : jetons × multi ✅ 02/12 (principe), 🧪 (valeurs)

```
Jetons = Σ sur les 5 films (Jetons de séances + Palier Top 20) + jetons des stickers (echo)
Multi  = (1 + combos + Σ des +multi des boîtiers et stickers des 5 films) × les ×multi rares
Score de la programmation = Jetons × Multi
```

**Les gros films font les jetons, n'importe quel film peut faire le multi.** Un film à 60 jetons qui porte un boîtier Gold (+0,4) et complète une Quinte de genre (+1,0) apporte +1,4 au multi, appliqué aux jetons des quatre autres.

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

**Pendant la phase manuelle des playtests, les jetons se lisent sur les entrées** de la semaine (paliers au §2.5). ✅ 04/12

**Palier Top 20** (en jetons) : #1 **+200** · #2–3 **+150** · #4–10 **+100** · #11–20 **+50** · au-delà **+0**.

**Le Score Critique n'existe plus dans le jeu.** ✅ 22/12

*Ordre de grandeur* : le n°1 du box-office fait environ 23 000 séances par semaine. Le brief initial donnait 3 100, qui correspond à une journée. Avec `1 pt / 10 séances`, le n°1 valait 2 300 points contre 90 pour un art et essai, et aucun combo ne pouvait rattraper ça. D'où les paliers.

### 9.2 Le multi 🧪

Deux sortes de bonus, comme dans Balatro :
- **+multi** (additifs) : la plupart des boîtiers et des stickers, et tous les combos. Ils s'additionnent.
- **×multi** (multiplicatifs) : seulement le boîtier Glitch et le sticker `carte_blanche`. `copie_zero` est passé en +multi ✅ 22/12, trop puissant en ×1,5. Ils multiplient le total, et leur rareté suffit à les contenir.

**Pas de plafond.**

### 9.3 Les combos de la programmation 🧪

**Règles**
- **Lisibles au verrouillage** : ils portent tous sur des traits figés (§2.3). Le combo s'allume pendant qu'on compose. Ce qui dépend de la semaine (séances, Top 20, choix des autres joueurs) relève des stickers conditionnels.
- **Un combo au maximum par famille** (le meilleur) ; les familles s'additionnent.
- **2 surcharges au maximum par combo** (§5.2) : il faut au moins 3 films qui remplissent vraiment la condition.

| Famille | Combo | Condition (5 cassettes) | Multi | Note |
|---|---|---|---|---|
| **Origine** | Exception Culturelle | 5/5 FR | **+1,0** | Facile à réunir avec 200 films, mais sans les blockbusters US : moins de jetons |
| | Tour du Monde | 5 pays différents | **+0,8** | |
| | Nuit US | 5/5 US | **+0,3** | Récompense la programmation évidente (les blockbusters), donc faible |
| **Programme** | Quinte de genre | 5 films partageant un genre | **+1,0** | |
| | Circuit Indé | 5 films sortis avec moins de 500 séances le premier jour | **+0,6** | Trait figé le jour de la sortie ✅ 22/12 (principe). Le seuil remplace « moins de 300 copies » et reste à calibrer |
| | Trio de genre | 3 films partageant un genre | **+0,3** | Presque toujours disponible : petit bonus de base |
| | Marathon | Durée cumulée ≥ 11 h (660 min) | **+0,3** | Les longs films sont des blockbusters : faible pour ne pas récompenser deux fois |
| | Séance Express | Durée cumulée ≤ 8 h (480 min) | **+0,5** | L'inverse de Marathon ✅ 22/12 (principe). Les films courts sont souvent petits, d'où un bonus plus fort |
| **Calendrier** | Les Increvables | Au moins 3 films en semaine 4 ou plus | **+0,5** | Une raison d'aligner les cassettes « dormantes » |
| **Lien** | Cycle Acteur | Même acteur parmi les 3 premiers rôles de 2 films | **+0,6** (3 films : +1,0) | Le cas d'école : le petit film qui partage un acteur avec le blockbuster du moment |
| | Double Réal | Même réalisateur sur 2 films | **+0,6** | Rare en vrai : surtout via `cyanotype_auteur` |

**Séance Express revient** ✅ 22/12, après avoir été écartée le 02/12 : elle valait trop peu, et aucun sticker ne l'aidait. Avec +0,5 et Non-stop (−45 min), le modèle la trouve dans environ 15 % des meilleures programmations, le plus souvent grâce à Non-stop. À +0,8, elle passerait à 43 %, au-delà de la cible de 35 % (§20).

**Le cheval de Troie** : 3 petits films + 2 blockbusters portant `label_art_essai` déclenchent Circuit Indé sur les jetons des blockbusters. C'est le jackpot voulu ; il reste rare parce que `label_art_essai` est Epic.

### 9.4 Ce que donne le modèle 🧪

Pool d'environ 200 films, joueurs à 3 packs par jour, meilleure programmation possible de chacun ; score rapporté à celui des 5 premiers films du box-office sans boîtier spécial ni sticker.

| Ancienneté de la collection | Score : médiane [p10 – p90] | Multi médian | dont combos | Meilleures programmations avec au moins 1 petit film (≤ 90 jetons) |
|---|---|---|---|---|
| 1 semaine | ×1,79 [1,40 – 2,41] | 3,2 | +1,3 | 95 % |
| 3 semaines | ×2,45 [2,02 – 3,16] | 4,1 | +1,5 | 83 % |
| 6 semaines | ×3,15 [2,28 – 4,56] | 4,8 | +1,1 | 95 % |

- Presque toutes les meilleures programmations contiennent un ou deux petits films, choisis pour leur multi : la magie fonctionne dans le modèle.
- Les combos font un tiers à la moitié du multi ajouté : ils pèsent autant que les stickers.
- Le modèle surestime l'effet de l'ancienneté : il tire tout sur le pool du jour, alors qu'en vrai l'archivage emporte les stickers des vieux films hors du jeu.

---

## 10. Le cycle hebdomadaire

### 10.1 La semaine cinéma ✅ 17/12

En France, la semaine cinéma va du mercredi au mardi soir. Le joueur compose directement pour la semaine en cours jusqu'au dimanche soir, avant la parution des estimations week-end du lundi matin.

| Moment | Ce qui se passe |
|---|---|
| **Mercredi → Dimanche 20h00** | Le joueur ouvre ses packs, suit les sorties et compose sa programmation de la **semaine en cours** |
| **Dimanche 20h00 — Verrouillage** | La programmation est verrouillée pour le Tape Report du mercredi suivant (et les programmations oubliées sont reconduites) |
| **Dimanche 20h01** | Brouillard levé : les programmations des amis du Ciné-Club deviennent visibles. Sur chaque film : « aligné par X % des joueurs » |
| Entre dimanche 20h01 et mercredi 15h | **Rien n'est affiché sur les scores ou séances de la semaine.** On attend le Tape Report. ✅ 02/12 |
| **Mercredi 15h00 — Tape Report** | Résultats de la semaine écoulée sur ses 7 jours officiels : séances/entrées, Top 20, stickers conditionnels. Récompenses, scores du Ciné-Club, événement mensuel, montées de rareté, archivages (§15) |

Le temps d'attente entre l'inscription d'un nouveau joueur et son premier Tape Report tombe ainsi à **1 à 7 jours** (au lieu de 8 à 14 jours).

### 10.2 L'arrivée des nouveautés

- Le brief du 01/12 injecte les sorties de S+1 dans les packs **au Tape Report du mercredi 15h**, filtrées à J-7.
- **Proposition 📝 : les injecter au verrouillage, mardi 17h01.** De mardi 17h à mercredi 15h, les packs ne contiennent sinon que des films déjà verrouillés : ces 22 heures sont mortes. Avec l'injection au verrouillage, les joueurs ont 7 jours pleins pour dropper, échanger et composer, et le verrouillage devient un double rendez-vous (brouillard levé + nouveautés). Coût : filtrer à J-8 au lieu de J-7, sans effet réel puisque les plans de sortie sont connus plus tôt.
- **Cycle de vie d'une nouveauté** : droppable dès son injection → alignable au verrouillage qui précède sa sortie → scorée au Tape Report qui suit sa première semaine.

### 10.3 Mémoire de collection ✅ 01/12

Un film reste jouable plusieurs semaines. Des cassettes « dormantes » tirées trois semaines plus tôt peuvent devenir décisives grâce à `increvable`, au combo Les Increvables, ou à un lien d'acteur avec une nouveauté.

---

## 11. Classements et Ciné-Clubs

### 11.1 Pas de classement global permanent ✅ 01/12

### 11.2 Box-Office Hebdo & Événements mensuels ✅ 22/12

- **Box-Office Hebdo 100 % non cumulatif** ✅ 17/12 : remis à zéro chaque mercredi au Tape Report. Aucune addition de score d'une semaine à l'autre au classement global, pour éviter tout décrochage à mi-saison (*anti-Runaway Leader*).
- Affiché par rang, sans les **percentiles** (Top 1 %, 5 %, 15 %, 50 %), toujours calculés mais retirés de la page avec le blog 📝, avec le **Top 10 joueurs de la semaine** (portrait villageois avec tenue et chapeau + pastille de rang, pseudos et scores du dernier Tape Report) ✅ 22/12.
- **Consultation des programmations** ✅ 22/12 : cliquer sur n'importe quel joueur du Top 10 ouvre sa programmation complète de la semaine (5 salles, raretés, boîtiers, stickers, combos, jetons × multi), uniquement après publication du Tape Report.
- **Le numéro 1 de la semaine gagne des Bobines et un objet** ✅ 28/12. Les Bobines sont codées depuis le 29/12, à partir de la semaine 52 ; les objets viendront plus tard ✅ 28/12. **5 000 Bobines pour un numéro 1 sur 1 000 joueurs** ✅ 28/12 (250 était trop peu : un pack gratuit tombe toutes les 4 h). **Les gains baissent quand il y a moins de joueurs** ✅ 28/12 : le numéro 1 gagne 5 Bobines par cinéma classé, 500 au minimum (34 joueurs : 500, 250, 125, puis 50). Maximum au-delà de 1 000 joueurs : 5 000 dans le code, à confirmer 📝 (`box_office_rewards` dans la configuration du jeu). **Tout le top 10 gagne des Bobines** ✅ 28/12 : la moitié au 2e (2 500), un quart au 3e (1 250), un dixième du 4e au 10e (500). Le numéro 1 prend sa récompense sous l'article, les autres sur leur carte « Ton cinéma ». L'objet proposé 📝 est **la une encadrée**, la photo d'Erickson de cette semaine-là dans un cadre rouge, à accrocher chez soi (Mythic). Chaque une est différente, donc gagner deux fois ne donne jamais un doublon. En cas d'égalité, les deux gagnent 📝. À surveiller : 5 000 Bobines valent 20 packs, presque une semaine de packs gratuits. Le montant suit le nombre de joueurs pour qu'un gagnant régulier ne devienne pas impossible à rattraper quand ils sont peu nombreux. La récompense s'affiche dans l'article de la une ; le gagnant la prend là.
- **Le Box Office ne montre jamais le vrai box-office** ✅ 28/12 : ni Top 20 des films, ni entrées. Il classe les cinémas des joueurs.
- **Il est incarné par Erickson, sous forme de blog** ✅ 28/12, codé le 29/12 sans les objets, la page d'événement illustrée ni le décor du Nouvel An, look « blog du geek » ✅ 28/12 (tartan de sa chemise, cassette en pixels), nom **« Le Piquant »** ✅ 28/12, 📝 (contenu de la page). La page garde les **exploits** et les **tirages**, et l'événement en cours s'y affiche sous la une. Un événement a sa **page**, et fait gagner des **objets spéciaux** (mobilier, tenues) ✅ 28/12 : un objet **offert à l'inscription**, d'autres à des **paliers de points** cumulés, et le plus rare aux **5 % de tête** ✅ 28/12. Seuils, liste d'objets et arrondi (au cinéma supérieur, un au moins) 📝. Maquettes : [`design/blog-erickson/`](../design/blog-erickson/). Son sujet n'est pas les films : c'est un **geek des cinémas des différentes îles de l'archipel**, dont l'île du joueur fait partie.
- **Erickson est un reporter** ✅ 28/12 : chaque mercredi, il prend le ferry jusqu'au cinéma vainqueur. À la une, sa photo devant la façade avec le villageois du gagnant, dans sa vraie tenue, faite avec le moteur 3D. **La carte est son journal de voyage** ✅ 28/12 : elle ne montre que les îles déjà numéro 1 cette année, rangées en spirale dans l'ordre du voyage, et le ferry va d'une île numéro 1 à la suivante. Une nouvelle île s'ajoute à chaque nouveau gagnant, donc **la carte dézoome au fil de l'année** ✅ 28/12. Pour rester lisible, **la carte ne montre que les quatre dernières photos et les trois derniers trajets** ✅ 28/12 ; les îles plus anciennes sont pâlies, avec leur nombre de victoires à partir de deux. **Toucher une île montre toutes ses photos de l'année ; on peut rembobiner et relancer les semaines** ✅ 28/12 (référence : `design/blog-erickson/prototype/`). **Chaque photo porte le pseudo du gagnant et la date** ✅ 29/12. Dans le blog, un aperçu des **trois dernières semaines**, une photo par semaine même si le même joueur a gagné plusieurs fois ✅ 29/12, et un bouton vers la carte entière, **remise à zéro au Nouvel An** ✅ 28/12. Un cinéma garde son île toute l'année : s'il regagne, **le trajet y revient** ✅ 28/12. L'année d'une semaine est celle du mercredi de son Tape Report 📝.
- **« Les 10 cinémas de la semaine »** ✅ 28/12 remplacent le Top 10 des joueurs. Un cinéma n'a pas de nom propre : il s'appelle **« Le cinéma de @pseudo »**.
- **Les textes d'Erickson** 📝 : aucun texte libre. Le serveur donne des faits (score, écart, record, série, combos…), le moteur choisit l'angle vrai le plus fort, puis la phrase servie il y a le plus longtemps. Une phrase ne parle jamais du joueur et ne dit rien que les faits ne prouvent pas. **Phrases simples** ✅ 28/12. **Première victoire et semaine sans fait marquant sont des cas courants** ✅ 28/12 : 14 titres et 14 textes chacun, 173 phrases en tout ; sur une année simulée, aucune ne revient avant 34 semaines. Prototype et vérification de tous les cas : [`textes.mjs`](../design/blog-erickson/textes.mjs), [`tester_textes.mjs`](../design/blog-erickson/tester_textes.mjs).
- **Serveur injoignable** ✅ 28/12 : un message « blog hors ligne » ou un autre clin d'œil, jamais de données inventées. Codé le 29/12.
- **Les programmations reconduites automatiquement n'entrent pas dans les percentiles ni le Top 10** (sinon les inactifs gonflent le rang de tout le monde). Ils jouent quand même en Ciné-Club.
- **Événements mensuels (3 à 4 semaines max, opt-in)** ✅ 22/12 : des mini-saisons thématiques courtes (ex. *Festival d'Hiver & de Noël*, *Mois de l'Horreur*, *Printemps du Cinéma*). Le joueur choisit volontairement de **rejoindre l'événement** : ses scores de Tape Report pendant la fenêtre sont alors cumulés dans un classement dédié accessible dans l'onglet **Événements** du Box Office, avec un trophée / cosmétique à la clé. Lorsqu'aucun événement n'est en cours, **Boby explique** le fonctionnement des événements dans sa bulle.

### 11.3 Ciné-Clubs (2 à 20 amis) ✅ 17/12, philosophie ✅ 22/12

**Le Ciné-Club est un salon, pas une ligue** ✅ 22/12 : c'est le lieu où les joueurs se retrouvent, se parlent et regardent ce que les autres ont programmé.

- **Le tableau du club** ✅ 22/12 donne accès à son ou ses clubs, au classement du club et aux post-it.
- **Le classement sert à regarder les autres** ✅ 22/12 : toucher un membre ouvre sa programmation, dans la même feuille que le Box Office (§11.4). Un seul composant dans le code, pas une copie.
- **Les post-it sont toute la messagerie du club** ✅ 22/12, comme sur le modèle 3D de la maison du club. Un seul tableau, commun : pas de post-it chez un membre, pas de message privé.
  - Le tableau est grand et on s'y déplace. On choisit l'endroit, puis on écrit. On peut poser par-dessus les autres : le chaos fait partie du jeu.
  - **Chaque membre a sa couleur**, unique dans le club, tirée au sort à l'arrivée. Il ne peut pas en changer. **C'est un secret** : aucun écran ne l'annonce ni ne l'explique, on la découvre en posant son post-it. ✅ 22/12
  - Toucher un post-it recouvert le montre en entier, le temps de le lire. 📝
  - **On peut retirer son propre post-it**, jamais celui d'un autre. ✅ 22/12
  - **Le tableau garde les 100 derniers** : les plus anciens tombent. ✅ 22/12
  - 20 membres, donc 20 papiers : 10 couleurs unies, puis les mêmes à carreaux. 📝
- **Les scores du club s'affichent au Tape Report** ✅ 22/12 (§15).
- **On rejoint un club sur invitation, avec un code, et on peut le quitter.** ✅ 22/12 Celui qui part laisse ses post-it et retrouve sa couleur s'il revient, sauf si elle a été reprise. Son offre d'échange au club est annulée. Si le créateur part, le plus ancien membre prend sa place ; un club vide ferme. 📝
- **Présence en direct dans la maison du club** 📝 22/12 : souhaitée si elle reste simple. Le reste du jeu est en décalé, visites comprises (§22.5).
- **Pas de duels pour le moment** ✅ 22/12 : ni duel, ni points, ni saison, ni champion, ni « Projectionniste ». Le format du 17/12 (duels 1v1, 3/1/0, 8 semaines) est mis de côté et pourra revenir.
- **Le classement du club** reprend les scores du dernier Tape Report, sans cumul. ✅ 22/12
- **Dimanche 20h01** : toutes les programmations du club se dévoilent en même temps. ✅ (brouillard, §10)
- **Entrée libre à tout moment**, dès 2 membres. ✅ 17/12
- **Un post-it** fait 140 caractères au plus. ✅ 17/12

### 11.4 Exploits de la semaine & Tirages Mythic / Iconic ✅ 22/12

- **Deux exploits hebdomadaires** dans la rubrique **« Les scènes cultes »** du Piquant (affichés avec le portrait villageois du gagnant et cliquables pour consulter la programmation complète des 5 salles) :
  - **Meilleur Coup Indé** : meilleure programmation sans aucun film du Top 3 ni aucune cassette Legendary, Mythic ou Iconic.
  - **Plus Gros Braquage** : la cassette ayant la plus forte contribution marginale dans une programmation (score avec la cassette − score sans elle, combos et multi compris), avec le nom du joueur et la cassette mise en avant dans la programmation.
  - *Retrait de Box-Office King* ✅ 22/12 : retiré de l'affichage car redondant avec le #1 du Top 10 de la semaine.
- **Tirages Mythic et Iconic** ✅ 22/12 : la rubrique **« Arrêt sur image »** du Piquant recense les tirages récents de cassettes **Mythic** et **Iconic** (cassette avec son boîtier et ses stickers, pseudo du joueur et heure du tirage ; pastille Iconic blanc nacré à reflets bleus). Cliquer sur un tirage **rejoue l'animation 3D** complète de la cassette (cassette → boîtier → stickers).
- **God Packs tenus secrets** ✅ 22/12 : aucun God Pack n'est affiché, filtrable ni annoncé dans le Box Office (ni dans l'aperçu BobyOS), afin de préserver son caractère secret et non anticipable.

### 11.5 V2 ✅ 01/12

Poules de 20 joueurs avec montées et descentes thématisées (*Ciné-Club de Quartier → Palais des Festivals*).

---

## 12. Échanges 1v1 ✅ 22/12

Le lieu : **le comptoir d'Erickson**, au vidéoclub. Ta cassette à gauche, celle de l'autre joueur à droite.

| Règle | Détail | Statut |
|---|---|---|
| Prérequis | Compte lié, **rareté égale**, 5 échanges par jour au maximum (à l'aveugle compris) | ♻️ |
| **Deux offres en cours au plus** | **Une offre pour tout le monde** et **une offre dans le Ciné-Club**. L'échange à l'aveugle occupe la place « pour tout le monde » | ✅ 22/12, aveugle 📝 |
| **Offre pour tout le monde** | Posée dans le **Rayon des échanges**, visible de tous les joueurs. Elle a aussi un lien à partager | ✅ 22/12, nom 📝 |
| **Offre dans le Ciné-Club** | Visible du club, ou **adressée à un seul membre**, qui la reçoit dans son Courrier. Possible même seul dans son club | ✅ 22/12 |
| **En décalé** | Personne n'attend l'autre : l'un pose, l'autre répond, le premier valide. Chacun est prévenu au Courrier | ✅ 22/12 |
| **Retour chez Erickson** | L'échange peut se conclure en ton absence. **L'animation de l'échange se joue quand tu reviens au comptoir** | ✅ 22/12 |
| Retrait | D'ici là, la cassette reçue attend au comptoir, sans limite de temps : elle n'est pas dans la Vidéothèque, et ne compte pas dans les coffrets et n'entre pas dans l'Album. Le bonus et les succès tombent au retrait | 📝 |
| **Péremption** | 24 h pour recevoir une réponse, puis 24 h pour la valider. Passé ce délai, les cassettes sont **débloquées** et les joueurs prévenus | ✅ 22/12, durées 🧪 |
| Refuser, reprendre | Refuser une réponse, ou reprendre sa cassette, **rouvre l'offre**. Son auteur peut la retirer à tout moment, à l'aveugle aussi. **L'autre joueur est toujours prévenu** | ✅ 22/12 |
| Réponses en attente | Elles comptent dans les 5 échanges du jour, pour ne pas bloquer ses cassettes sans limite | 📝 |
| Sécurité | Les deux cassettes sont bloquées dès l'offre ; transfert atomique | ♻️ |
| **Programmation** | Une cassette **programmée** ne s'échange pas, une cassette **en échange** ne se programme pas, même avant le verrouillage | ✅ 22/12 |
| **Album** | Une cassette **exposée dans l'Album** (§22.8) ne s'échange pas, et une cassette **en échange** n'entre pas dans l'Album. On la retire d'abord | 📝 23/12 |
| Bonus d'échange | **50 Bobines, 1 fois par jour**, si le film reçu est nouveau dans la collection | ✅ 22/12 |
| **Souhaits** | **4 films recherchés au plus.** Un souhait disparaît dès que le film arrive dans la Vidéothèque (pack, fabrication, échange retiré au comptoir). Ils passent en premier dans le Rayon des échanges et s'affichent sur le profil FloydBook (§22.8). Ils n'ont pas à être demandés en retour : une offre peut demander n'importe quel film de même rareté | ✅ 23/12, film en retour 📝 |
| Historique « Échangé avec @pseudo » | Inchangé | ♻️ |

- **Choisir sa cassette se fait dans la Vidéothèque**, la même que d'habitude. ✅ 22/12
- **Deux endroits au vidéoclub** ✅ 22/12 : Erickson garde tes offres et tes cassettes à prendre ; le meuble du milieu ouvre le **Rayon des échanges**. Il porte 3 cassettes au plus, tirées au hasard parmi les offres en cours, les films de tes souhaits d'abord.
- **La tête du joueur** s'affiche à côté de son nom. ✅ 22/12
- **Sans compte lié**, Erickson reçoit le joueur et l'invite à lier son compte. ✅ 22/12
- **Les fragments de pack n'existent plus**, ni aux échanges ni ailleurs. ✅ 22/12
- Avec des boîtiers et des stickers qui comptent, **l'échange porte sur un exemplaire précis** (film + boîtier + stickers), pas seulement sur un film.

---

## 13. Économie des Bobines

### 13.1 Principes ♻️ (✅ 30/11)

- F2P éthique : un joueur gratuit actif progresse sans payer. Les Bobines accélèrent ou ciblent, elles ne sont jamais obligatoires.
- **Recycler ne fabrique jamais de Bobines** : recycler un pack entier rend moins de 100 % de son prix. C'est ce qui permet de ne pas plafonner l'achat de packs.

### 13.2 Barème ♻️ (✅ 30/11)

| Rareté | Bobines par exemplaire en boîtier Standard |
|---|---|
| Common | 5 |
| Uncommon | 10 |
| Rare | 25 |
| Epic | 50 |
| Legendary | 125 |
| Mythic | 500 |
| Iconic | 1 250 |

Multiplicateur de palier de boîtier par-dessus (§4.2). Recycler perd le boîtier et les stickers. Une cassette exposée dans l'Album (§22.8) ne se recycle pas tant qu'elle n'en est pas retirée 📝 23/12. Pack global **250 Bobines** (et cosmétiques / future déco du cinéma en Bobines). ✅ 17/12 : les quêtes journalières sont retirées pour garder une économie lisible (recyclage + bonus d'échange).

### 13.3 À recalculer avant le playtest 📝

- **Le recyclage d'un pack tombe d'environ 51 % à environ 40 % de son prix** : les boîtiers spéciaux tombent désormais aussi sur les Common, où ils valent peu, et plus surtout sur les hautes raretés. Toujours sous 100 %, donc sain ; mais les revenus de recyclage baissent. À trancher : remonter le barème ou l'accepter.
- Le bilan sur un an (§10.4 de la version Shorts) supposait un catalogue de 5 000 Shorts : il ne vaut plus. À refaire dans [`design/economy/econModel.js`](../design/economy/econModel.js) avec un pool de 200 films et des cassettes qui finissent `ARCHIVED`.
- Sources et sinks de la version Shorts qui disparaissent : soumission de Shorts, votes, 1er visionnage d'un Short. À remplacer éventuellement par le 1er visionnage d'une bande-annonce.

### 13.4 Craft ♻️

Rare → Legendary uniquement, coût = 20 × la valeur de recyclage (500 / 1 000 / 2 500), **1 craft par jour**, boîtier Standard, **aucun sticker**, pas de sticker décoratif Early Pull. **Films `EN SALLE` uniquement** 📝. Le craft ne touche pas à la pity.

---

## 14. L'archivage (remplace Lost Media) ✅ 01/12

- Un film passe `ARCHIVED` quand il quitte le pool (§2.1). **Il garde 100 % de ses métadonnées et sa jaquette** : la contrainte Lost Media liée à l'API YouTube disparaît, puisque les données viennent de TMDB.
- Il ne se drope plus, ne s'aligne plus, ne se crafte plus. Il **s'échange** et **se recycle au barème normal** 📝 (pas de ×2,5 comme les Lost Media : tous les films finissent archivés, ce serait une fontaine à Bobines).
- Sticker décoratif **`DERNIÈRE SÉANCE {date}`** sur le boîtier de chaque exemplaire 📝, et ses chiffres de carrière au verso de la jaquette (meilleur rang, séances totales, semaines en salle).
- La collection garde sa valeur de souvenir : « j'avais ce film en boîtier Gold l'année de sa sortie ».

---

## 15. Le Tape Report hebdomadaire 📝

Le Tape Report de la version Shorts (§19 archivé) reste le rendez-vous et garde ses mécaniques : lancement automatique à la première ouverture après le mercredi 15h, une seule push, `SKIP ALL`, écran récap, version courte en mode rapide. Il change de contenu.

**Ordre de la séquence**
1. **Ta programmation, film par film** : jetons de séances et Top 20 du box-office, puis les stickers conditionnels qui se déclenchent ou non, film par film.
2. **Le multi** qui se monte : combos, boîtiers, stickers, ×multi en dernier. Le score final tombe à la fin, comme la plus rare au reveal.
3. **Les scores de ton Ciné-Club** et ton percentile.
4. **Les montées de rareté** de tes cassettes (animation « RE-RECORD » inchangée, sticker décoratif `UPGRADED`).
5. **Les archivages** : animation d'archivage reprise de « ERASED » sans l'effacement (curseur de protection sur SAVE, sticker décoratif `DERNIÈRE SÉANCE`).
6. **Les nouveautés de la semaine prochaine**, si elles arrivent au Tape Report (§10.2).

**Un score ultra juicy, façon *Balatro*, habillé cinéma** ✅ 02/12 (principe), 📝 (pistes)

Le moment doit se sentir dans les doigts et dans les oreilles. Pistes à maquetter :
- **Les jetons s'impriment comme des tickets** : chaque film fait sortir son ticket de caisse, le compteur JETONS tourne comme un compteur de billetterie à rouleaux.
- **Le multi s'affiche en lettres de marquise** qui s'allument une à une à chaque combo, boîtier et sticker ; chaque ×multi fait trembler l'écran.
- **Le choc final** : JETONS × MULTI, le compteur s'emballe, les chiffres sautent, le son monte.
- **La pellicule brûle** (comme les flammes de *Balatro*) quand le score bat ton record ou ton adversaire.
- Les infos sont rangées en temps séparés et nommés (§0.3) : **Jetons**, **Multi**, **Score**, puis **Ton club**, **Classement**, **Ta collection** (montées et archivages).

**La séance** ✅ 23/12 (maquette validée par Thibaut), 📝 (version codée dans l'app, à valider). Elle remplace les pistes ci-dessus :
- **Une séance, pas un relevé.** Chaque film joue sa semaine dans sa salle. Un travelling très rapide, de gauche à droite, mène de la salle 1 à la salle 5.
- **Chaque chiffre sort de l'objet qui le produit** : film, boîtier, sticker. Un sticker monte sur l'écran et dit son effet, longtemps la première fois, puis de moins en moins à chaque séance où on le revoit (minimum à la 4e) ✅ 23/12. Les combos se lisent sur les 5 salles côte à côte, reliées par un fil, avec la raison dans chaque salle, du plus petit au plus gros. Les ×multi viennent en dernier, après un silence.
- **Un pari se joue** : la question, une attente, puis la réponse avec le vrai chiffre. Raté, le sticker s'éteint.
- **Un score se bat contre quelqu'un** : après JETONS × MULTI, le compteur dépasse les amis du club et le record. Le feu prend dès que le record est battu ; la première semaine, dès que le meilleur ami l'est.
- Ensuite les cassettes qui changent (montées, archivages), puis le **bilan** : score, « Ce qui t’a fait gagner le plus » (trois coups au plus : l’objet en image, les points gagnés, la raison en clair), club, cassettes, partage, détail du calcul. Un rapport déjà vu s'ouvre sur le bilan, avec « Revoir la séance ».
- Un toucher passe au temps suivant, ×2 accélère, « Passer » va au score.
- **Sans film programmé**, le joueur voit quand même ses cassettes monter de rareté ou être archivées ✅ 23/12.
- **Le public, c'est le Ciné-Club** ✅ 23/12 : deux membres tirés au sort à chaque séance sont assis à côté du joueur, les autres dans les salles 1 à 5. Ils réagissent tout seuls.
- **La salle dit le succès du film** ✅ 23/12 : elle est comble au plus haut palier d'entrées (14 fauteuils visibles) et presque vide au plus bas (1 personne). Les membres du club y sont assis en premier, des villageois sans nom complètent. Si les films du joueur attirent moins de monde que le club n'a de membres, les autres n'arrivent qu'au score final.
- **On attend devant les cinq portes** ✅ 23/12, chacune avec l'affiche de son film. « Lancer la séance » ouvre la première porte et le trio entre.
- 📝 Au score final, tout le club est dans la grande salle ; s'il manque du monde à côté du joueur, des villageois sans nom prennent les places.
- **Écarté** (Thibaut, 23/12) : le score à battre affiché dès le début. La jauge n'apparaît qu'à la fin.
- **Encore ouvert** 📝 : de vraies réactions envoyées par les amis, et le ton d'une semaine ratée.

**Push du mercredi 15h** (une seule) : le score et la place dans le club, par exemple « Ta programmation : 8 420. 2e du club, derrière @Léa. »

---

## 16. Onboarding 📝 à refaire

Le tuto de la version Shorts (§16 archivé) enseignait les archétypes, la lecture d'un Short et les 9 packs thématiques. **Ce qui se garde** : le principe (ouvrir → être bluffé → posséder → en vouloir plus → revenir), la durée cible ≤ 3 min 30, le premier reveal guidé en 3 pauses (cassette = rareté, boîtier, stickers), le SKIP qui garde les packs bonus.

**Ce qui change**
- La pause 2 (boîtier) et la pause 3 (stickers) apprennent **ce qu'ils rapportent** (« +0,4 multi sur toute ta programmation »), puisque ce n'est plus cosmétique.
- Le pack n°2 à thème (9 archétypes) disparaît ou devient un pack de nouveautés.
- `first_tape` et `day_one` sont retirés (§5.4) : le souvenir du premier tirage est à repenser.
- **Nouvelle étape : composer sa première programmation**, guidée, avec un combo qui s'allume.
- **Boby guide le tuto** (§22.6) : c'est lui qui accueille le joueur, lui tend son premier pack et lui fait composer sa première programmation. 📝
- **Un joueur qui arrive un jeudi** doit pouvoir aligner dès le verrouillage suivant : le tuto doit lui donner de quoi faire 5 films jouables.

---

## 17. Quêtes et succès — Quêtes journalières retirées ✅ 17/12

Les quêtes journalières sont **retirées du flux joueur** pour éviter la surcharge cognitive et les tâches répétitives inutiles (§6.1, §13.2). Seuls les **succès cinéma** (jalons permanents) et les **événements mensuels** (§11.2) rythment la progression hors boucle hebdomadaire. Les succès qu'on montre aux autres sont les **6 trophées** du profil (§22.8). ✅ 23/12

---

## 18. XP, niveaux et battle pass ♻️ (proposition du 23/11, en attente)

Inchangé dans le principe (une barre d'XP qui fait avancer niveau et pass ; track premium cosmétique uniquement ; l'XP ne s'achète pas). Sources d'XP à revoir : retirer soumissions et votes de Shorts, ajouter le verrouillage d'une programmation, victoire en Ciné-Club. Détail dans la version archivée (§13).

---

## 19. Monétisation et juridique

- **V1 100 % gratuite.** ♻️
- **Pay-to-win** ✅ 01/12 : les boîtiers et les stickers tombent au hasard et la V1 est gratuite : ce n'est pas du pay-to-win. **Limite** : le jour où des packs ou des Bobines se vendent contre de l'argent réel, payer plus de tirages revient à acheter plus de chances d'avoir de la puissance de jeu. La revue juridique (loot boxes, ANJ, JONUM, DSA mineurs) est alors obligatoire.
- **Règle absolue** : la monnaie ne sort jamais du jeu (pas de revente, pas de cash-out). ♻️
- **Nouveaux points à faire vérifier par un juriste** 📝 :
  - **TMDB** : son API est gratuite pour un usage non commercial ; un usage commercial demande une licence. À clarifier avant toute monétisation, voire avant le lancement public.
  - **Affiches de films** : elles appartiennent aux distributeurs. Les afficher dans un jeu (face avant de la cassette) est à valider.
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
| 🟠 P1 | ~~Format des Ciné-Clubs~~ : pas de duels pour le moment (§11.3) | ✅ 22/12 |
| 🟠 P1 | Seuils de montée de rareté (§3.3) et signal d'attente (§3.2) | À régler |
| 🟠 P1 | Onboarding (§16), quêtes (§17) | À refaire |
| 🟠 P1 | Brief d'intégration pour Antigravity (SPEC_V1 refondue le 02/12, parties produit) | Après les playtests et les planches validées |
| 🟡 P2 | ~~Langue de l'app~~ : français, avec les exceptions du lexique (§1.1) | ✅ 03/12 |
| 🟡 P2 | `echo` en semaine de sortie : le dire sur la fiche (« sans effet en S1 ») ou changer l'effet | À trancher |
| 🟡 P2 | Rayons de la Vidéothèque par statut (`MERCREDI PROCHAIN · EN SALLE · ARCHIVES`) au lieu des archétypes | Proposé par la planche cassette |
| 🟡 P2 | Packs thématiques par genre ou origine (§6.4) | À concevoir |
| 🟡 P2 | Hub social « Le Videoclub » V1 asynchrone (§11 archivé) | Décision Shorts reconduite, contenu à adapter |
| 🟢 P3 | Location (§8) | Après la V1 |

**Mesures de playtest** (cibles et réglages dans la note de pivot, §6)

| Mesure | Cible |
|---|---|
| Part du multi qui vient des combos, joueur médian | Un tiers à la moitié du multi ajouté |
| Meilleures programmations avec au moins 1 petit film | ≥ 70 % |
| Écart de score p90 / p10 entre joueurs actifs | ≤ 2 |
| Combo le plus joué | < 35 % des programmations |
| Écart actif / occasionnel sur les 5 meilleurs films possédés au verrouillage | < 30 points (sinon, ressortir la Location) |
| Programmations reconduites sans modification | < 20 % |
| Taille du pool | Environ 200 films (régler le plancher de 80 séances) |
| **Et surtout** | Les joueurs jubilent-ils au reveal d'un boîtier ou d'un sticker ? Cherchent-ils les combos d'eux-mêmes ? |

---

## 21. Règles transversales

1. **Un film vaut par ce qu'il apporte à la programmation.** ✅ 02/12
2. **La rareté mesure l'attente, le score mesure le résultat.** La rareté ne compte jamais dans le score. 📝
3. **Boîtiers et stickers bonus sont du gameplay, tirés indépendamment de la rareté.** Les stickers décoratifs restent cosmétiques. ✅ 01/12
4. **Aucun boîtier au-dessus du palier 4.** 📝
5. **Un combo se lit au verrouillage** ; ce qui dépend de la semaine passe par les stickers conditionnels. 📝
6. **Les surcharges ajoutent un trait, n'en effacent jamais** ; 2 au maximum par combo. ✅ 01/12 / 📝
7. **Rien n'est affiché sur la programmation en cours entre son verrouillage et son Tape Report.** ✅ 02/12
8. **La plus rare d'un pack est toujours révélée en dernier.** ♻️
9. **Une cassette ne rétrograde jamais.** ♻️
10. **Recycler perd le boîtier et les stickers** ; recycler un pack entier rend toujours moins de 100 % de son prix. ♻️
11. **Aucun sticker ni boîtier spécial sur une cassette craftée.** ✅ 01/12
12. **Les récompenses de classement ne donnent jamais de packs.** ✅ 01/12 Le numéro 1 du Box Office reçoit des Bobines et un objet ✅ 28/12 ; du 2e au 10e, des Bobines seulement ✅ 28/12 (§11.2).
13. **La monnaie ne sort jamais du jeu.** ♻️
14. **Le joueur trouve les combos lui-même** : aucun conseil ni incitation sur les films à aligner. ✅ 02/12
15. **La programmation en cours et la prochaine programmation ne se confondent jamais.** ✅ 02/12
16. **Le reveal détaille l'impact de chaque boîtier et de chaque sticker.** ✅ 02/12
17. **Le score du Tape Report est ultra juicy, façon Balatro, dans notre thème.** ✅ 02/12
18. **Toute information est rangée dans une catégorie simple et constante** ; jamais de flux en vrac. ✅ 02/12
19. **Un seul nom par chose, celui du lexique (§1.1)**, à l'écran comme dans les docs. ✅ 03/12
20. **Le décor, le villageois et les visites ne touchent jamais au score.** ✅ 06/12

---

## 22. Le Cinéma du joueur : décor, villageois, visites ✅ 06/12 (principes), 📝 (valeurs)

Le joueur gère un petit cinéma de village. DA « Le village pour de vrai » retenue le 04/12 : 3D toon dans l'esprit d'*Animal Crossing* et de *Focus Town*, sans en reprendre personnages, noms ni logos ([`design/cinema-da/b3.html`](../design/cinema-da/b3.html)). Écrans : [wireframes v3](../design/app-boxoffice/v3.html), validés le 06/12.

### 22.1 Chaque écran est un lieu ✅ 06/12

| Lieu | Ce qu'on y fait | Onglet |
|---|---|---|
| La place (façade, marquise) | Voir la programmation en cours, ouvrir un pack, suivre la semaine | ACCUEIL |
| Le bureau du cinéma | L'ordinateur : Programmation, Tape Report, Box Office (§22.7) | PROGRAMME |
| Les 5 portes | Les 5 salles ; toucher l'affiche au-dessus change le film, jusqu'au verrouillage | PROGRAMME |
| Le guichet | Ouvrir un pack, le reveal | depuis ACCUEIL |
| La grande salle | Le Tape Report, joué sur l'écran devant les amis. Plus de porte dans le hall depuis le 22/12 : on y va par l'ordinateur ou le téléphone | mercredi 15h00 |
| La vitrine | La Vidéothèque et les fiches cassette | VIDÉOTHÈQUE |
| Le hall | Qui est là, décorer, partir en visite | CINÉMA |
| Le tableau | Ciné-Club, Box-Office Hebdo, Hall of Fame | CINÉMA |
| Le cinéma d'un ami | La visite | CINÉMA |
| La loge | Le villageois et sa garde-robe. « Mon profil » ouvre FloydBook (§22.8) | MOI |

### 22.2 Le calendrier ✅ 06/12

La **v0** de l'app se construit dans la DA actuelle (VHS), mais prête pour l'habillage village ([brief](../design/cinema-da/PROMPT_ANTIGRAVITY_V0_PRETE_POUR_B3.md)). **Le décor, le villageois et les visites arrivent après la v0**, avec la DA village. En v0, l'onglet CINÉMA s'ouvre sur le tableau du Ciné-Club.

### 22.3 Le décor

- On décore **la façade, le hall et chacune des 5 salles**. Une salle garde son décor d'une semaine à l'autre, quel que soit le film qui y passe. ✅ 06/12
- Les objets (fauteuils, murs, sols, objets) s'achètent **au catalogue, en Bobines** ; certains ne s'obtiennent qu'**en événement**. ✅ 06/12
- **Les objets ont une rareté** (vêtements, chapeaux, accessoires et mobilier, même échelle) ✅ 28/12 (principe). **Les sept raretés des cassettes** ✅ 28/12, avec leurs couleurs : Mythic en rouge brillant, Iconic en blanc irisé de bleu. La rareté dit **comment l'objet s'obtient**, ne change jamais et ne donne aucun point.

  | Rareté | Comment on l'obtient |
  |---|---|
  | Common | **Quelques pièces offertes au départ, les autres s'achètent** à petit prix en Bobines ✅ 28/12. Lesquelles sont offertes : 📝 |
  | Uncommon | Prix moyen en Bobines, ou cadeau d'inscription à un événement |
  | Rare | Prix fort en Bobines, ou premiers paliers d'un événement |
  | Epic | Dernier palier d'un événement, jamais en vente |
  | Legendary | Les 5 % de tête d'un événement, jamais en vente |
  | Mythic | La une encadrée, pour le numéro 1 de la semaine, jamais en vente 📝 |
  | Iconic | Le Piquant de cristal, pour le cinéma le plus souvent numéro 1 dans l'année ; un seul par an, remis au Nouvel An. Départage des égalités 📝 |

- Prix, taille du catalogue, part des Bobines qui va au décor plutôt qu'aux packs : 📝 (à recalculer avec §13.3).
- Thème de salle assorti au genre du film programmé, visible en visite, sans bonus : idée 📝.

### 22.4 Le villageois

- Le joueur est un **villageois animal** : il choisit une espèce, puis l'habille (tête, tenue, accessoire). ✅ 06/12
- **Toutes les espèces sont gratuites dès le départ.** ✅ 06/12
- **Espèces au lancement** 📝 08/12 : lapin, chat, chien, ours, mouton, souris, crocodile. Chacune se reconnaît de dos, rien qu'à la tête. Écartés : le renard (trop proche de Boby), l'oiseau et le héron (pas de mains, cou hors gabarit). Le panda roux est réservé à Boby. **À trancher** : le renard, l'oiseau et le héron existent pourtant dans le jeu (22/12), et le héron a été retravaillé à la demande de l'utilisateur.
- **Un seul gabarit pour tous** ✅ 08/12 : 2,2 têtes de haut, même torse pour toutes les espèces (les tenues se partagent), mains en boule, pas de nez en triangle ni rien qui recopie un autre jeu. Mesures, points d'accroche, rendu et prompts de génération : [`design/cinema-da/GABARIT_AVATAR.md`](../design/cinema-da/GABARIT_AVATAR.md).
- Les tenues du personnel du cinéma (ouvreuse, projectionniste, confiseur) sont les premières de la garde-robe. 📝 Pas de tenue de réalisateur : on programme des films, on ne les tourne pas. ✅ 08/12
- **La garde-robe commune** 22/12 : 10 tenues, 10 chapeaux et 10 accessoires de rareté « commun ». Cinq accessoires se tiennent (soda, ballon, clap, esquimau, lampe), cinq se portent (lunettes, lunettes 3D, écharpe, sac, appareil photo). Aujourd'hui tous gratuits dès le départ ; **demain, une partie seulement, le reste s'achète** ✅ 28/12 (à coder ; les pièces déjà portées par les joueurs restent à eux 📝).
- **L'uniforme de groom** (veste bordeaux, képi, badge « Directeur ») **est réservé à Boby** et n'est jamais proposé au joueur. ✅ 08/12

### 22.5 Les visites

- **Seuls les amis du Ciné-Club** peuvent visiter un cinéma. ✅ 06/12
- **On visite toute l'île d'un ami** : son village, sa maison, son cinéma et son personnage, avec leurs cosmétiques. Prévu pour l'arrivée des cosmétiques, et en décalé : l'ami n'a pas besoin d'être là. ✅ 22/12
- **Une visite ne rapporte rien au score** (règle 20). ✅ 06/12 Il n'y laisse pas de mot : toute la messagerie passe par le tableau du club (§11.3). ✅ 22/12
- En visite, on voit ce que voit un passant : la marquise avec la programmation en cours de l'ami, son hall, ses salles décorées. **Sa prochaine programmation reste cachée jusqu'au verrouillage** (§0.2). ✅ 06/12
- Les amis présents dans son hall s'affichent en direct. 📝
- Ce que la visite rapporte d'autre (compteur de visites, cosmétique) : 📝.

### 22.6 Boby, le groom du cinéma ✅ 08/12 (personnage et nom), 📝 (rôles)

**Boby** est un panda roux en uniforme de groom : veste croisée bordeaux à revers gansés d'or, képi bordeaux à galon doré et petite visière, pantalon sombre, nœud papillon noir, badge « Directeur » (modèle refait le 22/12). Il est un peu plus petit que les autres villageois. Son nom vient des **Bobines**. Image de référence : la planche d'inspiration du 08/12 (Nano Banana), où il s'appelait Rémi.

- Ce n'est **pas l'avatar du joueur** : le joueur reste son propre villageois (§22.4). Boby est le personnage qui habite tous les cinémas. ✅ 08/12
- **Sa personnalité** : attachant et maladroit, délirant d'optimisme, ambitieux et un brin calculateur, chaleureux et émerveillé. Il tient le compte Instagram du jeu (son compte marketing), où il raconte la rénovation d'un cinéma trop grand pour lui et cherche un cofondateur. « Un bon film, c'est l'âme du village ! » Fiche complète : [`design/pnj/PROMPTS_NANO_BANANA.md`](../design/pnj/PROMPTS_NANO_BANANA.md). ✅ 22/12
- Rôles proposés 📝 :
  - il guide l'**onboarding** (§16) ;
  - il parle dans les **boîtes de dialogue**, son nom sur l'étiquette ;
  - il tient le **guichet** (packs) et le **catalogue de décor**, là où passent les Bobines.
- **Une seule bulle de dialogue** dans toute l'app : portrait et nom sur l'étiquette, texte, et une pointe vers celui qui parle. Dans le village, la bulle se place au-dessus de Boby quand on le touche, 5 secondes, et rien ne reste en bas de l'écran. ✅ 22/12
- Expressions à prévoir : accueil, calcul (prix en Bobines), émerveillé, surpris, fatigué (fin de séance), fier. 📝
- Même gabarit que les villageois des joueurs ([`GABARIT_AVATAR.md`](../design/cinema-da/GABARIT_AVATAR.md)). ✅ 08/12
- Il ne reprend ni le nom, ni le rôle, ni l'allure d'un personnage existant d'un autre jeu. ✅ 08/12

### 22.7 Le village explorable ✅ 22/12 (style validé)

La Place devient un village en 3D où le joueur déplace son villageois. Choix de l'utilisateur, le 22/12 :

- **Même écran, deux chemins.** Marcher jusqu'à un lieu ouvre la même appli que le téléphone. Marcher n'est jamais obligatoire. ✅
- **Se déplacer** : toucher un endroit pour y aller, ou glisser le doigt pour se diriger. Aucun bouton affiché. ✅
- **Caméra** : vue plongeante, sol courbé. ✅
- **Taille des personnages** : 1,25 fois le gabarit, pour rester à l'échelle des portes et des meubles. ✅ 22/12
- **Six lieux**, dont cinq où l'on entre : ✅

| Lieu | À l'intérieur | Ouvre |
| --- | --- | --- |
| Cinéma | le hall, les 5 salles et le bureau | les affiches des salles, le Box Office, l'ordinateur |
| Vidéoclub | rayons de cassettes, comptoir d'Erickson, meuble des offres au milieu | la Vidéothèque, les échanges, le Rayon des échanges |
| Maison du Ciné-Club | tableau du club, avec les vrais post-it à leur place (le texte y est réduit à des traits), canapés | le Ciné-Club |
| Poste | casiers, comptoir | le Courrier |
| Maison du joueur | une pièce vide, avec l'armoire dans un coin | la garde-robe (armoire) |
| Guichet | pas d'intérieur : on parle à Boby par la fenêtre | les packs prêts, sinon la Boutique |

- **Le bureau du cinéma** : une porte « Bureaux » dans le hall, à la place du mur « Prochainement ». Son ordinateur, un vieux système à fenêtres (« BobyOS »), ouvre Programmation, Tape Report et Box Office. Il reste allumé tant qu'on ne l'éteint pas : après le choix d'un film, on retrouve sa fenêtre. La fenêtre Programmation aligne les 5 films en colonnes ; dessous, chaque combo est une guirlande (une ampoule allumée sous chaque film qui compte), puis les boîtiers, les stickers bonus et 2 combos à compléter au maximum. En bas, l'addition et le multi total connu avant le Tape Report. ✅ 22/12
- **Les affiches se touchent** : dans le hall, au-dessus des portes, comme dans la fenêtre Programmation de l'ordinateur, toucher une affiche ou un emplacement vide ouvre le choix du film de cette salle, puis ramène au cinéma. Programmation verrouillée : on voit la semaine en cours. ✅ 22/12
- **La vitrine à trophées du Ciné-Club** est vitrée et vide. La toucher fait dire à Boby que les trophées viendront plus tard. ✅ 22/12 (contenu 📝)
- **Boby est dans le bureau** : à chaque visite, il est déjà occupé, au hasard, puis il change d'activité (canapé et pop-corn, sieste, lecture d'un scénario, balai, fouille des classeurs, cartons, fenêtre, musique, arrosage). Le toucher lui fait dire ce qu'il fait. Les 5 films programmés sont au mur. ✅ 22/12
- **Boby parle au guichet** : il annonce les packs à ouvrir, ou l'attente avant le prochain. ✅ 22/12
- **La maison est vide au départ** : le joueur la meuble en achetant ses meubles avec des Bobines. L'armoire est la seule exception, sinon on ne pourrait plus se changer. ✅ (catalogue, prix et placement 📝)
- **L'armoire** ouvre la garde-robe. La fermer ramène dans la chambre, devant l'armoire. ✅
- **S'asseoir** : on arrive toujours par devant le siège, y compris entre les rangs des salles. ✅ Un siège occupé ne se partage pas. 22/12
- **La bande-annonce** du film programmé passe en boucle sur l'écran de sa salle, sans le son. Un bouton l'active ; chaque entrée en salle repart en muet. Sans bande-annonce connue, l'affiche reste à l'écran. ✅
- **S'asseoir dans la salle** met la bande-annonce en plein écran ; tourner le téléphone la passe en paysage. « Se lever » ramène dans la salle, et la fin du film aussi. ✅
- **La vie du village** : 📝
  - Les amis du joueur (3 au plus) et des passants se promènent, s'assoient, bavardent et entrent dans les bâtiments. Toucher l'un d'eux échange un salut.
  - Le pseudo d'un ami s'affiche au-dessus de lui quand on le touche ou qu'on s'en approche ; le toucher ouvre son profil FloydBook (§22.8). ✅
  - **Deux gens de métier** (22/12) : **Floyd, le facteur**, un flamant rose en uniforme marine à galons jaunes (casquette, short, sacoche de cuir, une lettre à la main), tient le comptoir de la Poste et fait sa tournée de porte en porte dans le village ; **Erickson, le gérant du vidéoclub**, un hérisson un peu geek (grosses lunettes recollées, chemise à carreaux sur un tee-shirt cassette en pixels, baskets rouges, une cassette à la main), tient le comptoir des échanges et va aussi au cinéma : à chaque visite, on le croise soit dans le hall, soit assis dans une salle qui a un film, aux premiers rangs. Ils saluent le joueur ; quand on les touche, ils disent une phrase au hasard sur leur métier ou leurs passe-temps, jamais une information de jeu. Leurs espèces et leurs tenues leur sont réservées. ✅
  - **Lazare, le capitaine** ✅ 28/12 : un jaguar marin qui déteste l'eau, en caban bleu marine et marinière, une longue-vue à la main. Sale caractère, passionné d'espèces marines et de pêche, il ne jure que par les films sur la mer. Il attend sur son bateau, « Le Chat Mouillé » (📝 nom), agrippé au mât, au bout d'un long ponton qui part de la plage et mène à un petit port (quai, cabane, phare). On entre dans la cabane (caisses trouées, flaque d'eau) et dans le phare (rez-de-chaussée, escalier en colimaçon barré) : vides pour le moment, leur usage reste à décider. Le toucher le fait râler. Il emmènera le joueur sur d'autres îles 📝 : ce qu'on y fait reste à décider.
  - **Joseph, le pêcheur** ✅ 29/12 : un serpent marin pêcheur, très gentil, qui zozote. L'intello de la pêche, à lunettes, et un grand ami de Lazare. **Il donne au joueur sa canne à pêche la première fois qu'on lui parle**, puis lui ouvre son carnet ✅ 29/12 ; voir la pêche (§22.9). Apparence, place et répliques ✅ 29/12 : lové au bord du quai, près du bateau, il tient une canne en bambou du bout de la queue ; bonnet rouge, lunettes rondes à cordon, pull à torsades et gilet à poches. Le toucher le fait parler.
  - Les passants (quatre au plus) changent à chaque ouverture du jeu : espèce, tenue, chapeau et accessoire sont tirés au sort dans la garde-robe, sans doublon. ✅
  - Les passants n'ont ni nom ni pseudo : seuls les vrais amis en portent un, pour ne jamais faire passer un figurant pour un joueur.
  - Canards, moineaux, papillons, poissons et crabe ; fumée des cheminées ; projecteurs du cinéma le soir et la nuit.
  - Rien de tout cela ne rapporte ni ne coûte quoi que ce soit.

### 22.8 FloydBook, le profil du joueur ✅ 23/12 (principe et maquettes), 📝 (règles marquées)

**FloydBook** est le réseau social du village, une parodie tenue par **Floyd**, le facteur. Il remplace la vitrine et le profil : chaque joueur y a sa page, à son nom, avec son villageois en timbre-poste. C'est une appli à part entière, avec son propre habillage (rose flamant, bleu marine, papier par avion), comme BobyOS. Maquettes : [`design/floydbook/`](../design/floydbook/).

**Où le trouver** ✅ 23/12 : au téléphone, qui passe à une **rangée du bas de quatre applis** (Ma loge, FloydBook, Courrier, Paramètres) ; depuis sa loge (« Mon profil ») ; et chez les autres, depuis le Box Office, le Ciné-Club, une programmation, un ami croisé au village ou une cassette échangée. **Le timbre veut dire « profil »** : un portrait dentelé ouvre FloydBook, un portrait rond ne s'ouvre pas. Les trophées sont aussi des timbres, mais sans portrait : ils n'ouvrent rien.

| Onglet | Ce qu'on y voit | Statut |
|---|---|---|
| **Mur** | La programmation en cours une fois dévoilée, les trois derniers trophées reçus, le record avec sa semaine, **du plus récent au plus ancien** ; le compteur de visites | ✅ 23/12, compteur 📝 |
| **Infos** | Relations (en couple avec un film, c'est compliqué avec un genre, fan d'un acteur), faits d'armes (plus gros coup, nez creux, combo signature), genres et pays programmés. Chez un autre joueur, **ce qu'on a en commun** passe en premier. Tout en bas, ses **souhaits**, 4 au plus : la rubrique disparaît s'il n'en a pas ; chez soi, elle reste, pour en ajouter | ✅ 23/12 |
| **Album** | 6 cassettes choisies | ✅ 23/12 |
| **Trophées** | Les trophées reçus | ✅ 23/12 |

- **Rien ne fuite** : la prochaine programmation reste une lettre fermée jusqu'au mardi 17h01, et aucun score n'apparaît avant le Tape Report (§0.2). ✅
- Une info sans matière (nouveau joueur) ne s'affiche pas, plutôt que d'afficher un zéro. 📝
- **Pas d'échange proposé depuis un profil** : les offres passent par le comptoir d'Erickson (§12). ✅ 23/12
- **L'humeur** se choisit dans une liste : aucun texte libre, donc rien à modérer. 📝
- **Coup de bec** : un signe par jour et par joueur, reçu au Courrier. Il ne rapporte rien. 📝
- **Visites** : une par jour et par visiteur connecté ; ses propres visites ne comptent pas. 📝
- **Floyd commente**, il ne donne jamais d'information de jeu. Entre deux joueurs, il n'encourage que l'amitié, sans sous-entendu. ✅ 23/12
- **Partager** son profil envoie le lien `/@pseudo`, lisible sans compte. L'invitation de voisins (parrainage) est dans FloydBook ; la saisie d'un code reste dans Paramètres. ✅ 23/12
- **Sans compte lié**, le profil n'a pas d'adresse : « Lier mon compte » passe en tête. ✅

**L'Album**

| Règle | Détail | Statut |
|---|---|---|
| 6 emplacements | Les mêmes pour tous. Les emplacements 7 et 8, payants, disparaissent ; les 500 Bobines de chacun sont remboursées | ✅ 23/12 (6), 📝 (remboursement) |
| 6 films différents | Un film n'y figure qu'une fois | 📝 |
| Exposée = gardée | Une cassette exposée ne s'échange pas et ne se recycle pas. Elle peut être programmée | 📝 |
| En échange = pas exposée | Une cassette en échange, ou qui attend chez Erickson, n'entre pas dans l'Album | 📝 |
| Choix | Dans la **Vidéothèque**, la même que d'habitude | ✅ 23/12 |
| Avant le premier choix | L'Album montre les 6 cassettes les plus rares, **sans rien bloquer** | 📝 |
| « À l'affiche en ce moment » | Le badge des cassettes dont le film passe dans les 5 salles du joueur, une fois la programmation dévoilée | ✅ 23/12 |
| Film archivé | Il reste dans l'Album | 📝 |

**Les 6 trophées** ✅ 23/12 (pour l'instant), seuils 🧪. Un trophée **ne s'affiche qu'à partir du bronze**, et ne se perd jamais. Ce sont des **timbres** que Floyd remet au joueur : une scène par trophée, imprimée en une encre pour le bronze, en bleu nuit et argent pour l'argent, en couleurs et dorures pour l'or. Chez soi, un petit timbre en pointillé, discret, dit combien il en reste à découvrir, sans les nommer. Sous chaque timbre, on lit le palier qui l'a fait gagner, puis, chez soi, son total entre parenthèses et une jauge vers le métal suivant : « 100 films (134) ». **Le seuil suivant n'est jamais dit** ; l'or a une jauge pleine. ✅ 23/12

| Trophée | Ce qu'il compte | Bronze | Argent | Or |
|---|---|---|---|---|
| Habitué | Semaines jouées avec sa propre programmation (une programmation reconduite ne compte pas 📝) | 1 | 10 | 30 |
| Enchaîneur | Combos différents réussis | 3 | 6 | 10 |
| Coupe | Classement d'une semaine | Top 50 % | Top 15 % | Top 5 % |
| Dénicheur | Meilleur Coup Indé de la semaine (§11.4) | 1 fois | 3 fois | 10 fois |
| Collectionneur | Films différents obtenus | 25 | 100 | 200 |
| Troqueur | Échanges conclus | 1 | 10 | 30 |

La Coupe en or demande au moins 20 joueurs classés dans la semaine : à surveiller pendant le playtest. 🧪

### 22.9 La pêche ✅ 29/12

Un jeu dans le jeu, et une raison de passer au port chaque jour. **Validée par Thibaut le 29/12, codée.** Seuls les vers restent ouverts, en fin de section.

- **La canne** : Joseph la donne la première fois qu'on lui parle. ✅
- **Où** : au bord du quai, près de Joseph. On ne pêche pas depuis le ponton qui y mène. Le villageois sort sa canne, prend son élan sur le côté et lance : le fil ne traverse aucune espèce. ✅ 29/12
- **Le ver** : il est assis sur l'hameçon, jamais percé, et il ne meurt jamais. Quand un poisson le touche, c'est **lui qui l'agrippe de toutes ses forces et qui le remonte**. ✅ 29/12
- **Le mini-jeu** : une console 16 bits, une grille de 20 × 20, quatre directions. On dirige le ver, qui ondule et danse, sur une musique tropicale à la marimba et à la kalimba. ✅
  - Deux étages de 20 m par rareté, de Commun à Iconique : 14 étages, 280 m. On descend par les trous du fond. ✅ 29/12
  - Plus on descend, plus les poissons sont nombreux, rapides et prompts à attaquer, et plus le corail est dense. ✅ 29/12
  - Le premier poisson qui touche le ver est la prise : on esquive les petits pour aller chercher mieux plus bas. ✅ 29/12
  - Les poissons repèrent le ver dans une zone autour de lui. À l'arrêt, il danse et la zone grandit ; en mouvement, elle rétrécit. ✅ 29/12
  - Le corail abrite des poissons, mais il use la ligne : au troisième choc, elle casse. Le ver repart à la nage, sans prise. ✅ 29/12
  - Seize espèces ordinaires. Aux étages iconiques, un seul cœlacanthe par étage. ✅ 29/12
  - Trois poissons exceptionnels, absents de la plupart des parties ✅ 29/12 : le **Thon d'or**, légendaire (1 partie sur 4) ; le **Requin fantôme**, mythique (1 sur 5) ; le **Mégalodon**, iconique, au dernier étage (1 sur 6). On ne doit pas pouvoir les rater : quand on arrive à leur étage, le jeu s'arrête, « Poisson unique » s'affiche et le poisson traverse l'écran en grand ; il garde ensuite un halo et un sillage à lui, même dans le noir. ✅ 29/12
- **Les vers** : 3 par jour, rendus à minuit. Un lancer coûte un ver, même sans prise. Des vers gagnés en plus ne sont jamais repris. 📝
- **La prise** : au village, le joueur la montre avec son espèce, sa rareté et sa taille, puis la relâche, comme Joseph. Les habitants proches viennent l'applaudir ✅ 29/12 (Joseph salue, Lazare garde son mât). Le serveur garde le nombre de prises et le record de chaque espèce. ✅ 29/12
- **Le but : battre son record.** La taille est tirée au sort par le serveur et ne sert qu'à ça : elle ne change pas le gain. ✅ 29/12
- **Chaque prise rapporte des Bobines, tout de suite.** Rien ne se vend : le poisson est relâché. Le compteur de Bobines grimpe sous les yeux du joueur, « cling » après « cling ». Dans le carnet, le prix reste secondaire. ✅ 29/12

  | Rareté | Profondeur | Poissons | Bobines |
  |---|---|---|---|
  | Common | 0 à 40 m | Sardine (12-24 cm), Gobie (6-14 cm), Maquereau (25-45 cm) | 5 |
  | Uncommon | 40 à 80 m | Rouget (18-38 cm), Daurade (28-62 cm), Poisson-clown (7-13 cm) | 10 |
  | Rare | 80 à 120 m | Poisson-coffre (18-42 cm), Rascasse (20-48 cm), Poisson-globe (15-40 cm) | 20 |
  | Epic | 120 à 160 m | Murène (0,70-1,50 m), Espadon (1,60-3,20 m) | 35 |
  | Legendary | 160 à 200 m | Poisson-lune (1,20-2,80 m), Requin-citron (1,80-3,40 m) | 60 |
  | Mythic | 200 à 240 m | Régalec (3,50-8 m), Baudroie (0,40-1,20 m) | 120 |
  | Iconic | 240 à 280 m | Cœlacanthe (1,40-2 m) | 300 |
  | Legendary, exceptionnel | 160 à 200 m | **Thon d'or** (2-3,30 m), 1 partie sur 4 | 150 |
  | Mythic, exceptionnel | 200 à 240 m | **Requin fantôme** (2,60-4,20 m), 1 partie sur 5 | 300 |
  | Iconic, exceptionnel | 260 à 280 m | **Mégalodon** (10-16 m), 1 partie sur 6 | 1 000 |

  Au premier étage d'une rareté, environ la moitié des poissons vient encore de la rareté précédente ; au second, il en reste peu, et parfois un poisson remonte de la rareté suivante. Une taille moyenne est fréquente, un géant est rare.

  Avec 3 vers par jour, d'après les parties simulées : environ 23 Bobines par jour pour un joueur qui fonce, 150 pour un robot très prudent. Un pack coûte 250 Bobines.
- **Le carnet de pêche** : Joseph l'ouvre à qui a sa canne. On y voit les 19 espèces avec leur prix et son record, les autres en ombre ; l'historique des prises ; et la fiche de chaque poisson pêché. ✅ 29/12

**À trancher** 📝 : comment on gagne des vers en plus ; le nombre de vers par jour (3 pour le moment).

**Avant le lancement** 📝 : le serveur vérifie la profondeur annoncée par rapport au poisson, et la présence des poissons exceptionnels. Il croit l'app sur le reste (l'espèce ordinaire et la profondeur) : une app trafiquée pourrait se déclarer un cœlacanthe à chaque lancer.

### 22.10 Encore ouvert 📝

- Les 30 pièces communes de la garde-robe restent-elles gratuites (§22.4) ?
- Le guichet reste-t-il sans intérieur (§22.7) ?
- Les trophées de la vitrine du Ciné-Club : lesquels, et comment on les gagne (§22.7).
- Le catalogue de meubles de la maison : objets, prix, placement (§22.7).
- Les espèces du lancement (§22.4).
- L'onboarding : choisir son villageois avant ou après le premier pack (§16).
- Les événements qui débloquent du décor : rythme et contenu.
