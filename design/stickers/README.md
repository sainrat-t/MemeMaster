# Stickers de case

Planches de design des stickers posés sur la case des cassettes. Chaque planche est une page HTML générée par un script : pour la modifier, on modifie le script et on le relance (`node <script>`). L'entrée `stickers` de `.claude/launch.json` sert ce dossier sur le port 4176.

| Planche | Script | Statut |
|---|---|---|
| [`collection-jeu.html`](collection-jeu.html) | [`build-stickers-jeu.mjs`](build-stickers-jeu.mjs) | **Validée par Thibaut le 02/12** (pivot Fantasy Box-Office), 23 stickers depuis le 22/12, dont 4 nouveaux dessins validés le même jour. Reste à trancher : tampon UPGRADED |
| [`collection-permanente.html`](collection-permanente.html) | [`build-stickers.mjs`](build-stickers.mjs) | Version Shorts, cosmétique. Retirée du catalogue, sauf le lama (devenu Lama copieur) |
| `PROMPT_ANTIGRAVITY_STICKERS_JEU.md` | — | Brief Antigravity des 21 stickers de jeu (dessin 3D, Lama copieur, animations, gabarits, DERNIÈRE SÉANCE, catalogue) |
| `PROMPT_ANTIGRAVITY_STICKERS_V2.md` | — | Brief du 22/12 : catalogue à 23, sans Score Critique. Prime sur le brief précédent |
| [`collection-founder.html`](collection-founder.html) | [`build-founders.mjs`](build-founders.mjs) | Version Shorts. Retirée le 02/12, avec `first_tape` et `day_one` |

---

## Catalogue du 22/12 : 23 stickers (fait foi)

Décisions de Thibaut. Le tableau « Les 21 stickers » plus bas décrit la planche du 02/12 ; ce qui suit le remplace pour les stickers cités. La planche HTML est à jour, dessins validés par Thibaut le 22/12. Brief : [`PROMPT_ANTIGRAVITY_STICKERS_V2.md`](PROMPT_ANTIGRAVITY_STICKERS_V2.md).

| Rareté | Code | Nom affiché | Famille | Changement | Ligne de règle dans l'app |
|---|---|---|---|---|---|
| C | `prime_time` | Non-stop | Surcharge (était Pari) | Condition | −45 min à la durée de ce film. *Séance Express* |
| U | `seance_privee` | Séance privée | Pari | Remplace `sceau_critique` | +0,3 multi si moins de 10 % des joueurs ont programmé ce film, ou si tu es le seul. |
| U | `file_attente` | File d'attente | Pari | Nouveau | +0,3 multi si ce film est l'un des 3 plus programmés par les joueurs. |
| U | `ventre_mou` | Ventre mou | Pari | Nouveau | +0,3 multi si ce film finit entre la 11e et la 20e place du box-office. |
| R | `plaisir_coupable` | Navet d'or | Pari | Condition | +0,5 multi si ce film, tiré Epic ou plus, est hors du Top 10 du box-office pendant ses 2 premières semaines. |
| E | `label_art_essai` | Art et Essai | Surcharge | Seuil | Ce film compte aussi comme petite sortie (moins de 500 séances le premier jour). *Circuit Indé* |
| L | `copie_zero` | Copie zéro | Acquis | Valeur | +0,6 multi sur toute ta programmation. |

**Taux Uncommon** 🧪, total inchangé à 2,60 % par cassette : `version_us` 0,46 · `seance_privee` 0,40 · `frisson` 0,40 · `file_attente` 0,36 · `director_cut` 0,36 · `ventre_mou` 0,32 · `echo` 0,30. Les autres raretés ne bougent pas.

**Familles** : Acquis 3, Paris 9, Surcharges 9, Jokers 2.

**Les 4 dessins du 22/12** ✅

| Code | Objet | Finition (`fx`) | Animation |
|---|---|---|---|
| `prime_time` | Bandeau orange, le plus court de la collection. Horloge dont une part est coupée, « Sans entracte » | Papier fluo (`fluo`) | Trotteuse qui tourne, comme avant |
| `seance_privee` | Sceau aubergine et or : un seul fauteuil sous le projecteur, derrière un cordon rouge | Vinyle (`vinyl`) | — |
| `file_attente` | Sceau turquoise à contour blanc : la queue fait le tour du guichet, « Ce soir, complet » | Vinyle découpé (`diecut`) | — |
| `ventre_mou` | Le sceau est un ventre : marinière trop courte, nombril, mètre ruban sans chiffres | Bombé (`puffy`) | — |

---

## Planche des stickers de jeu (v1, décembre 2026)

Les 20 stickers du catalogue du manifeste (§5.3) deviennent des objets de cinéma. Ils font monter le multi de toute l'affiche (§9). Artifact privé à partager : https://claude.ai/artifact/Gj7EUXUxBE6ApnseEKWnTd

### La règle d'or, appliquée strictement

Aucun chiffre sur les 20 visuels, même décoratif : pas de numéro de visa, pas de chiffres sur l'horloge, pas de date. Seuls les tampons portent des chiffres (date, numéro de série). La règle exacte vit dans l'app, donc on rééquilibre sans toucher aux assets 3D.

### Grammaire des familles

Deux axes indépendants : **la silhouette dit la famille, la finition dit la rareté.** La silhouette se lit sur la case avant le moindre mot ; elle ne dépend pas de l'objet représenté.

| Famille (nom joueur) | Manifeste | Silhouette | Pourquoi | Stickers |
|---|---|---|---|---|
| **Acquis** | Inconditionnel | Rectangle **perforé** (talon, badge, pellicule) | Un ticket est payé d'avance : le bonus tombe chaque semaine | 3 |
| **Pari** | Conditionnel | **Sceau rond** (tampon, médaille, cocarde, pastille) | Un sceau se valide, ou pas, au Tape Report | 8 |
| **Surcharge** | Surcharge | **Bandeau à pans coupés** | Le bandeau qu'on colle sur une affiche ajoute une mention au film | 8 |
| **Joker** | Joker | **Découpe à la silhouette** (clap, lama) | La seule famille sans forme géométrique : elle tord une règle du jeu | 2 |

Dans l'app, la famille s'affiche par une petite icône de la silhouette (fiche, Caddy, pastille du reveal). Les couleurs restent réservées à la rareté.

Finitions par rareté, de plus en plus riches comme dans la collection permanente :

| Rareté | Finitions |
|---|---|
| Common | Papier mat, papier fluo, vinyle, tampon encreur, vinyle découpé |
| Uncommon | Vinyle, bombé, vinyle découpé, tampon encreur, rétroéclairé |
| Rare | Réfléchissant, vinyle brillant, miroir, glitch |
| Epic | Irisé, phosphorescent, lenticulaire |
| Legendary | Argent irisé (sur cyanotype), dorure à chaud |
| Mythic | Holo pailleté |

### Les 21 stickers

Les 20 codes du §5.3 sont gardés tels quels, plus `llama` repris de la collection permanente. Seuls les noms affichés sont nouveaux.

| Rareté | Code | Nom affiché | Famille | Objet | Finition (`fx`) | Taux / carte | Ligne de règle dans l'app |
|---|---|---|---|---|---|---|---|
| C | `ticket_stub` | Talon de ticket | Acquis | Talon rose « ENTRÉE », perforé | Papier mat (`matte`) | 1,30 % | +0,1 multi à l'affiche. |
| C | `premiere_seance` | Première séance | Pari | Pastille rouge « MERCREDI » | Vinyle (`vinyl`) | 1,15 % | +0,2 multi si ce film joue sa semaine de sortie. |
| C | `visa_cnc` | Visa tricolore | Surcharge | Bandeau tricolore « FILM FRANÇAIS » | Vinyle découpé (`diecut`) | 1,05 % | Ce film compte aussi comme français. *Exception Culturelle, Tour du Monde* |
| C | `prime_time` | Non-stop | Pari | Horloge de hall, trotteuse qui tourne | Papier fluo (`fluo`) | 1,00 % | +0,2 multi si ce film fait en moyenne 4,5 séances ou plus par salle et par jour. |
| C | `prolongation` | Prolongation | Pari | Tampon « PROLONGÉ à la demande générale » | Tampon encreur (`stamp`) | 0,90 % | +0,3 multi si ce film a plus de séances que la semaine d'avant. |
| U | `version_us` | Import US | Surcharge | Bandeau « MADE IN USA · NTSC » | Vinyle (`vinyl`) | 0,62 % | Ce film compte aussi comme américain. *Nuit US, Tour du Monde* |
| U | `sceau_critique` | Presse unanime | Pari | Rosette « La presse est unanime », plume | Bombé (`puffy`) | 0,56 % | +0,3 multi si ce film a un Score Critique de 75 ou plus. |
| U | `frisson` | Âmes sensibles | Surcharge | Bandeau rouge à coulures | Vinyle découpé (`diecut`) | 0,52 % | Ce film compte aussi comme film d'horreur. *Trio de genre, Quinte de genre* |
| U | `director_cut` | Version longue | Surcharge | Bandeau kraft tamponné, le plus long | Tampon encreur (`stamp`) | 0,48 % | +45 min à la durée de ce film. *Marathon* |
| U | `echo` | Bouche-à-oreille | Pari | Écran LCD : bouche, ondes, oreille | Rétroéclairé (`lcd`) | 0,42 % | Ajoute en jetons 20 % de ce que ce film a fait la semaine d'avant. |
| R | `increvable` | Toujours à l'affiche | Pari | Panneau rond, éphéméride et signe infini | Réfléchissant (`reflective`) | 0,40 % | +0,3 multi si ce film est en semaine 3 ou 4, +0,5 à partir de la semaine 5. |
| R | `plaisir_coupable` | Navet d'or | Pari | Médaille en toc, ruban « prix du public » | Vinyle brillant (`gloss`) | 0,34 % | +0,5 multi si ce film a un Score Critique sous 50 et entre dans le Top 20. |
| R | `outsider` | Outsider | Pari | Cocarde de course, cheval noir | Miroir (`mirror`) | 0,30 % | +0,5 multi si ce film, tiré Common ou Uncommon, entre dans le Top 20. |
| R | `passeport` | VOSTF | Surcharge | Bas d'écran, sous-titre jaune | Glitch (`glitch`) | 0,26 % | Ce film compte aussi pour un pays absent du reste de l'affiche. *Tour du Monde* |
| E | `immunite_cut` | Laissez-passer | Acquis | Badge « ACCÈS toutes salles », perforé | Irisé (`holo`) | 0,17 % | +0,3 multi à l'affiche. Hors du Top 20, ce film marque quand même +50 jetons. |
| E | `marquee_cameo` | Caméo | Surcharge | Lettres de marquise « AVEC {acteur} » | Phosphorescent (`phospho`) | 0,14 % | Ce film compte aussi {acteur} à son casting. *Cycle Acteur* |
| E | `label_art_essai` | Art et Essai | Surcharge | Bandeau serif ; un cheval de Troie à l'inclinaison | Lenticulaire (`lenticular`) | 0,12 % | Ce film compte aussi comme petite sortie (moins de 300 copies). *Circuit Indé* |
| E | `llama` | Lama copieur | Joker | Le lama de la collection permanente et sa copie carbone grise derrière lui | Flocage velours (`flock`) | 0,11 % | Copie sur ce film l'effet du meilleur sticker d'un autre film de ton affiche. |
| L | `cyanotype_auteur` | Un film de… | Surcharge | Cyanotype, nom du réalisateur en argent | Argent irisé (`chrome_holo`) | 0,09 % | Ce film compte aussi comme réalisé par {réalisateur}. *Double Réal* |
| L | `copie_zero` | Copie zéro | Acquis | Pellicule à la feuille d'or | Dorure à chaud (`gold_foil`) | 0,06 % | ×1,5 multi à l'affiche. |
| M | `carte_blanche` | Carte blanche | Joker | Clap nacré, champs vides | Holo pailleté (`holo_glitter`) | 0,01 % | Compte comme n'importe quel trait pour chaque synergie, et ×1,5 multi à l'affiche. |

**Lignes de règle** : l'effet et sa condition, rien d'autre. Pour une surcharge, la planche liste en plus les synergies qu'elle peut déclencher (en italique ci-dessus), avec leur multi du §9.3.

**Taux** : parts par rareté du manifeste (5,4 / 2,6 / 1,3 / 0,54 / 0,15 / 0,01 %, soit 10 % par carte). Dans une rareté, le sticker le plus fort ou le plus combinable est le plus rare : `prolongation` (+0,3) sous les +0,2, `echo` sous les surcharges Uncommon, `llama` le plus rare des Epic (0,11 %, juste au-dessus du Legendary le plus fréquent à 0,09 %), puis `label_art_essai` (le cheval de Troie). Les Epic sont passés de 0,22 / 0,18 / 0,14 à 0,17 / 0,14 / 0,12 pour lui faire de la place. La planche donne aussi « 1 booster sur N » et, avec le sélecteur de rythme (2 ou 3 boosters par jour), la chance d'en recevoir au moins un dans la semaine.

**Sticker garanti** ✅ 07/12 (M§5.1) : chaque pack pose en plus 1 sticker sur une de ses cassettes, tiré au hasard. Dans ce tirage, chaque sticker pèse son taux par carte ci-dessus, divisé par 10 % : `ticket_stub` 13 %, `llama` 1,1 %, `carte_blanche` 0,1 %… Pas de nouvelle table, Epic et plus compris.

Ce que donnent ces taux avec le sticker garanti, à 3 packs par jour (avant le 07/12 entre parenthèses) : environ 31 stickers par semaine (10), 90 % de chances d'un Epic ou mieux dans la semaine (52 %), un ×1,5 (Copie zéro ou Carte blanche) tous les 32 jours environ (14 semaines), une Carte blanche tous les 7 mois environ (22 mois). À 2 packs par jour : 21 stickers par semaine, un Epic ou mieux tous les 5 jours, un ×1,5 tous les 48 jours.

La planche [`collection-jeu.html`](collection-jeu.html) compte le sticker garanti dans toutes ses fréquences depuis le 22/12.

### Le lama, deuxième Joker : Lama copieur

Thibaut tient à garder le lama de la collection permanente. Sa silhouette découpée au contour, unique, le range dans la famille Joker. Pouvoir retenu le 02/12 : **Lama copieur**, Epic, 0,11 % par carte.

**Ligne de règle** : « Copie sur ce film l'effet du meilleur sticker d'un autre film de ton affiche. »
**Précision sous la règle** : « Meilleur : celui qui rapporte le plus ici, calculé au Tape Report. Ne copie ni un autre lama ni Carte blanche. »

Comment il se calcule (pour le manifeste et Antigravity) :
- Au Tape Report, on essaie chaque sticker posé sur les 4 autres films de l'affiche, en l'appliquant **au film du lama** : un pari juge sa condition sur ce film, une surcharge donne son trait à ce film. On garde celui qui fait monter le plus le score de l'affiche.
- Exclus : un autre `llama` et `carte_blanche`.
- Rien à copier (aucun sticker sur les autres films) : aucun effet.
- Exemple : à côté d'une Copie zéro, le lama donne un deuxième +0,6 (×1,5 avant le 22/12). Avec un Caméo « Omar Sy » ailleurs, il met aussi Omar Sy au casting de son film.

**Visuel** : le lama noir en flocage velours (`flock`, déjà dans le shader) avec son contour blanc, et derrière lui sa copie carbone en velours gris, décalée en haut à gauche. Le pouvoir se lit sans un mot. La découpe suit les deux silhouettes.

Écartés : L'intrus (+0,6 si le film ne partage ni genre ni pays avec l'affiche), Mascotte (+0,1 par sticker posé), Têtu (+0,1 par semaine consécutive à l'affiche).

### Gabarits à texte variable

`marquee_cameo` et `cyanotype_auteur` portent un nom pioché au tirage et stocké sur l'exemplaire. Le visuel est fixe, seul le texte change :

- **Caméo** : Bebas Neue capitales, 30 px, 192 px de large au plus. Au-delà, réduire jusqu'à 22 px, puis compresser les lettres. « AVEC » ne change pas.
- **Un film de…** : DM Serif Display italique, 25 px, 150 px au plus. Au-delà, réduire jusqu'à 16 px, puis compresser. Sous 70 % de compression, initiale du prénom (« A. Weerasethakul »).

La planche montre chaque gabarit avec un nom court, moyen et long.

### Au reveal

Une seule vignette, trois exemples (Acquis, Pari, Surcharge). Elle reprend la pastille `stage-callout-pill` du reveal actuel (`OpenBoosterPage.tsx`, « STICKER · NOM ») et lui ajoute :

1. l'icône de famille devant le nom ;
2. la ligne de règle, valeur en jaune (« **+0,3 multi** si ce film a un Score Critique de 75 ou plus ») ;
3. pour un pari, une ligne de donnée quand elle existe déjà (« Score Critique actuel : 81 ») ; pour une surcharge, le lien avec le Caddy du §7 (« Omar Sy joue dans 2 films de ton Caddy »).

Le sticker se pose d'abord, la pastille monte 0,6 s après.

### Tampons

Section séparée, marquée « Sans effet de jeu · hors des 3 places ». Ce sont des marques mécaniques (encre, étiquette, numéro), jamais une silhouette de famille.

- **`DERNIÈRE SÉANCE {date}`** (nouveau) : fiche de programmation crème tamponnée à l'encre violette, un « Fin » en serif italique dans un cercle, date en français (« 14 JANV 2027 »). Il remplace `ERASED` à l'archivage (§14). Sur papier, et pas à l'encre directe sur la case, pour rester lisible sur une case sombre ou une affiche claire.
- **`UPGRADED — was X`**, à confirmer. Le §3.3 donne déjà une règle de montée au Tape Report : Top 20 → Rare au minimum, Top 10 → Epic au minimum, Top 3 → Legendary au minimum. Le tampon se pose sur les exemplaires tirés avant la montée. Gardé si cette règle est retenue, retiré sinon.
- Repris du code tels quels : `god_pull`, `No. XXX/NNN`.
- **Retirés** (décision de Thibaut, 02/12) : `first_tape` et `day_one`, avec toute la collection Founder.

### Branchement 3D (résumé pour le futur brief)

- **Aucun nouvel effet de shader** : les 18 finitions existent déjà (`catalog.js`, canaux R/G/B de `STICKER_FX_CHANNELS`).
- **5 états animés à ajouter** dans `computeAnimatedStickerState` : trotteuse (`prime_time`), ondes (`echo`), chenillard (`marquee_cameo`), lenticulaire au tilt comme `seen_it` (`label_art_essai`), glitch comme `err_404` (`passeport`).
- **Lama copieur** : finition `flock` existante, pas d'animation. Deux silhouettes (copie grise derrière, lama noir devant).
- **2 polices canvas de plus** dans `CANVAS_FONT_SPECS` : Bebas Neue et DM Serif Display (italique).
- Tous les visuels tiennent dans la boîte de 260 × 200 de la planche, comme le canvas 320 × 240 de `createSingleStickerTexture`.

### Décisions et questions ouvertes

Tranché par Thibaut (02/12) :

1. **Ancienne collection permanente** : retirée de la table `stickers`, **sauf le lama**, qui devient le Joker Lama copieur. Des autres, seules des techniques de rendu sont reprises (encre de `late_fee`, glitch de `err_404`, lenticulaire de `seen_it`, holo pailleté de `master_tape`).
2. **Collection Founder** (les 9 à tirage, plus `first_tape` et `day_one`) : retirée. Thibaut y réfléchit encore, mais elle sort de la planche.
3. **Pouvoir du lama** : Lama copieur.

Encore ouvert :

4. **Tampon `UPGRADED`** : gardé si la montée du §3.3 est retenue.

### À reporter dans le manifeste

- **§5.3, noms affichés** des 20 stickers (colonne « Nom affiché » ci-dessus). Les codes ne changent pas. `increvable` s'affiche « Toujours à l'affiche » pour ne pas se confondre avec la synergie « Les Increvables » ; `passeport` devient l'objet « VOSTF ».
- **§5.2, noms des familles côté joueur** : Acquis (inconditionnel), Pari (conditionnel), Surcharge, Joker. Et la grammaire : silhouette = famille, finition = rareté. Joker = découpe à la silhouette (clap, lama).
- **§5.3, 21e sticker** : `llama`, « Lama copieur », Joker Epic, 0,11 % par carte. Copie sur son film l'effet du meilleur sticker d'un autre film de l'affiche (calcul détaillé dans « Le lama, deuxième Joker »). Les autres Epic passent à 0,17 / 0,14 / 0,12 %.
- **§5.4, catalogue** : la collection permanente sort (sauf le lama), ainsi que la collection Founder (`first_tape`, `day_one` et les 9 à tirage).
- **§5.3, `visa_cnc`** : aucun logo ni numéro du CNC sur le visuel (organisme réel). Le code peut rester, le nom affiché est « Visa tricolore ».
- **§7, reveal d'un pari** : afficher la donnée actuelle de la condition quand elle existe (Score Critique, séances par salle), pour que le joueur jauge ses chances. Proposition.
- **§14, tampon `DERNIÈRE SÉANCE`** : dessiné (fiche crème, encre violette, « Fin »), date en français.
- **À préciser** : `echo` sur un film en semaine de sortie n'a pas de semaine d'avant et ne rapporte rien. Faut-il le dire sur la fiche (« sans effet en semaine 1 ») ou changer l'effet ?
- **À noter** : les tampons repris du code sont en anglais (`UPGRADED — was X`, `GOD PULL`), alors que les 21 stickers sont en français. À aligner quand la langue de l'app sera tranchée (§20).
