# Brief Antigravity — les villageois en 3D (avatars du joueur et Boby)

> **Statut :** prêt à envoyer, 08/12/2026. Gabarit, Boby et tenues décidés par Thibaut (manifeste §22.4, §22.6). La liste des espèces au lancement est encore 📝 : elle vit dans **une seule table de données**, pour qu'on puisse en ajouter ou en retirer sans toucher au code.
> **Référence de mesures :** [`GABARIT_AVATAR.md`](GABARIT_AVATAR.md). **DA :** [`b3.html`](b3.html). **Rendu toon existant :** `app/src/poc/scene/materialFactory.js` (4 paliers `[150, 198, 232, 255]`) et le lapin Jeannot de `~/Memo-Cards/src/components/Lapin3D.tsx`.
> **Périmètre :** un module 3D + une page de labo `/lab/villageois`. **Aucun écran de l'app ne change** : le villageois arrive après la v0 (manifeste §22.2).

---

## Ce qu'on te demande

1. **Construire les modèles 3D** de toutes les espèces de villageois et de Boby (§1 à §8).
2. **Faire une page dédiée dans le labo, `/lab/villageois`**, pour tester tous les modèles et leur mettre les différentes tenues (§9). C'est là que Thibaut valide.
3. **La tenue de groom est réservée à Boby.** Aucune espèce de joueur ne peut la porter, ni dans le code ni dans le labo (§3).

## L'idée en une phrase

Un seul corps, construit en code avec des primitives Three.js, que chaque espèce habille de ses oreilles, de son museau et de sa queue, et sur lequel toutes les tenues et tous les chapeaux se posent sans retouche.

## Règles d'originalité (à respecter dans le code, les commentaires et les assets)

- Aucune mention d'*Animal Crossing*, de Nintendo ni d'un de leurs personnages : ni dans le code, ni dans les commentaires, ni dans les noms de fichiers, ni dans les prompts si tu génères des images.
- **Pas de nez en triangle**, pas d'avatar humain : nos villageois ont un museau d'animal.
- Les planches d'inspiration de Thibaut (08/12) ont été générées en demandant des copies de personnages existants : **ne t'en sers pas comme modèles**. Ce brief et le gabarit les remplacent.

## 1. Construction en code (recommandé)

Construis les villageois **en procédural**, comme `Cassette3D.js` et le lapin Jeannot : groupes d'`Object3D`, sphères, cylindres, `LatheGeometry`, `TubeGeometry`. Ça donne zéro asset à charger, des tenues échangeables et des mesures exactes. Si tu préfères des maillages générés par IA, les mesures et les critères d'acceptation ci-dessous s'appliquent à l'identique.

**Unités :** 1 unité Three.js = **1 H** = la hauteur du villageois, du sol au sommet du crâne, oreilles non comprises. Origine au sol, entre les pieds. Y vers le haut, le villageois regarde vers +Z.

### Le corps commun (identique pour toutes les espèces)

| Pièce | Géométrie | Position (centre) | Dimensions |
|---|---|---|---|
| **Pieds** ×2 | sphère aplatie | x ±0,06 · y 0,025 · z 0,015 | rayons 0,045 / 0,025 / 0,055 |
| **Jambes** ×2 | cylindre | x ±0,06, de y 0,03 à y 0,25 | rayon 0,05 en bas, 0,045 en haut |
| **Torse** | `LatheGeometry` en cloche, profondeur ×0,85 | de y 0,25 à y 0,56 | rayon 0,16 en bas, 0,12 aux épaules (y 0,52), 0,08 au sommet |
| **Bras** ×2 | capsule | pivot à l'épaule x ±0,13 · y 0,50, inclinés de 20° vers l'extérieur | rayon 0,035, longueur 0,18 |
| **Mains** ×2 | sphère | au bout du bras | rayon 0,04, **sans doigts** |
| **Tête** | sphère, échelle (1 ; 0,94 ; 0,92) | y 0,775 | rayon 0,24 → 0,48 de large, 0,45 de haut, bas du crâne à y 0,55 |
| **Museau** | sphère aplatie | y 0,70 · z 0,21 | rayons 0,09 / 0,06 / 0,05 (sauf réglage d'espèce) |
| **Truffe** | sphère aplatie | haut du museau | rayon 0,025, couleur sombre de l'espèce |
| **Masque du visage** | calotte de sphère au rayon de la tête ×1,005, texture transparente | face avant | porte les yeux, la bouche et les joues (§5) |

**Pas de cou.** La tête repose sur le torse.

### La hiérarchie (le « squelette »)

Pas de maillage skinné : une hiérarchie de pivots suffit, et elle anime tout.

```
racine (au sol)
└─ bassin (y 0,25)
   ├─ jambe G / jambe D (pivot à la hanche) → pied
   ├─ queue (pivot en bas du dos : y 0,28 · z −0,12)
   └─ torse
      ├─ bras G / bras D (pivot à l'épaule) → main (point d'accroche « objet » sur la main droite)
      └─ tête (pivot au bas du crâne)
         ├─ oreilles G / D (chacune son pivot, pour qu'elles bougent)
         ├─ museau, truffe, masque du visage
         └─ point d'accroche « chapeau » (sommet du crâne)
```

## 2. Les espèces : une table de données

Toutes les espèces se décrivent dans **`especes.js`**, rien n'est codé en dur ailleurs. Ajouter ou retirer une espèce = ajouter ou retirer une entrée.

| Espèce | Oreilles | Museau | Queue | Particularité |
|---|---|---|---|---|
| **Lapin** | 2 capsules dressées, rayon 0,05, longueur 0,30, x ±0,07, inclinées de ±8°, intérieur rose `#F4A6A0` | petit (rayons 0,07 / 0,05 / 0,04) | pompon, sphère de 0,05 | Les oreilles montent jusqu'à +0,35 H : c'est le maximum |
| **Chat** | 2 cônes, rayon 0,07, hauteur 0,13, x ±0,14, penchés de 15° vers l'extérieur, intérieur rose | petit | tube fin (rayon 0,025, longueur 0,28) qui remonte en courbe | 3 moustaches peintes de chaque côté sur le masque |
| **Chien** | 2 ovales plats tombants (0,06 / 0,13 / 0,03), x ±0,23, y 0,80 | plus long (avance de +0,03) | capsule courte, dressée | — |
| **Ours** | 2 demi-sphères, rayon 0,065, x ±0,17, y 0,96, intérieur couleur du museau | rond et large (rayon 0,11) | petite sphère de 0,035 | — |
| **Mouton** | petites oreilles ovales sur les côtés + **cornes enroulées** (`TorusGeometry` en spirale, x ±0,22, y 0,82, couleur `#D8C29A`) | petit, couleur du visage | petite boule de laine | **Laine sur la tête** : 8 à 10 sphères de 0,07 en couronne sur le crâne. Visage `#F4D2C4`. La laine ne couvre pas le torse (les tenues doivent s'y poser) |
| **Souris** | 2 grands disques (sphères aplaties, rayon 0,12, épaisseur 0,02), x ±0,19, y 1,0, intérieur rose | petit et pointu | tube très fin (rayon 0,012, longueur 0,35) qui s'enroule | — |
| **Crocodile** | aucune | **long** : sphère aplatie (0,14 / 0,07 / 0,13) qui avance jusqu'à z 0,30, 2 narines en bosse, 2 petites dents blanches au bord | cône épais (rayon 0,07, longueur 0,30) vers l'arrière | **Les yeux sont posés sur 2 bosses** au sommet de la tête (demi-sphères de 0,06, x ±0,09, y 0,98) : son masque de visage passe sur ces bosses. Ventre plus clair |

**Couleurs de fourrure** (le 1er ton est la fourrure, le 2e le ventre, le museau et l'intérieur des oreilles). Chaque espèce propose ses teintes, la 1re est celle par défaut :

| Espèce | Teintes (fourrure / clair) |
|---|---|
| Lapin | crème `#F4EBDD`/`#FFFFFF` · blanc `#FFFFFF`/`#F4EBDD` · gris `#B9BFC9`/`#E8ECF1` · brun `#A0785A`/`#E3C9A2` |
| Chat | crème `#F2DDB8`/`#FFF8EC` · roux `#E3A35B`/`#F8E3C4` · gris `#9AA3AE`/`#E3E7EC` · noir `#3A3436`/`#8A8285` |
| Chien | sable `#D9A066`/`#F1E2BF` · brun `#7D5336`/`#D9A066` · blanc `#FFFFFF`/`#F1E2BF` |
| Ours | brun `#B07A4C`/`#E3C9A2` · chocolat `#5E4330`/`#B08A68` · polaire `#F5F0E6`/`#FFFFFF` |
| Mouton (laine) | blanc `#FFFBEF` · beige `#E9D9C0` · noir `#3B342F` |
| Souris | gris `#A9AFB8`/`#E6E9ED` · blanc `#F0E6D8`/`#FFFFFF` · brun `#8A6A55`/`#D9C2AE` |
| Crocodile | vert `#5FA845`/`#DCEB9E` · sapin `#3B854F`/`#B9D98A` · bleu-vert `#4E9C8E`/`#C9E6D6` |

### Boby (personnage unique, pas une espèce jouable)

Même corps, même H que les joueurs.
- **Panda roux** : fourrure roux brique `#D9542B`, crème `#FFF2D4` (bord des oreilles, joues, sourcils, museau), jambes et bras chocolat `#4A2E20`.
- **Oreilles** : cônes arrondis (rayon 0,08, hauteur 0,12), x ±0,16, bordés de crème.
- **Queue** : épaisse et annelée, 5 segments alternés roux `#D9542B` / brun `#8C3A1C`, rayon 0,06, longueur 0,30.
- **Tenue fixe : le groom** (§3). Boby n'a pas d'autre tenue.

## 3. Les tenues : des pièces posées sur le torse commun

Chaque tenue est une coque qui suit le torse à **+0,012** de rayon, plus des manches sur les bras si besoin. Comme le torse est le même partout, **une tenue s'écrit une fois et va à toutes les espèces**. La queue sort par le dos.

| Tenue | Pièces et couleurs | Pour qui |
|---|---|---|
| **Sans tenue** | Corps en fourrure | Tous |
| **Ouvreur·se** (par défaut) | Chemise crème `#FFF5D8` (torse + manches), gilet brun `#7D5336` ouvert en V, nœud papillon `#5A4636` | Joueur |
| **Projectionniste** | Chemise crème, salopette bleue `#4675A8` (bas du torse, bavette, 2 bretelles), 2 boutons dorés `#E8A825` | Joueur |
| **Confiseur·se** | Chemise crème, tablier rayé rose `#E8879B` et blanc (texture à rayures verticales) | Joueur |
| **Groom** | Veste de velours rouge `#8C1C1C` à double rangée de boutons or `#E5B035`, épaulettes or, nœud noir `#201E21`, **calot** rouge (cylindre rayon 0,08, hauteur 0,07, bande or, petit projecteur brodé), **badge « Directeur »** or sur la poitrine | **Boby uniquement** |

- **La tenue Groom est réservée à Boby.** ✅ manifeste §22.4. Concrètement :
  - la liste des tenues du joueur ne la contient pas ;
  - `createVillageois` refuse `tenue: 'groom'` pour toute espèce autre que `'boby'` (erreur en dev, tenue Ouvreur par défaut en prod) ;
  - le calot rouge et le badge « Directeur » font partie de la tenue Groom : ils ne sont ni des chapeaux ni des pin's qu'on peut donner au joueur ;
  - Boby porte toujours le groom : pas d'autre tenue, pas d'autre chapeau.
- Pas de tenue de réalisateur. ✅

## 4. Les chapeaux : un modèle pour toutes les têtes

- Un chapeau se modélise **une seule fois**, centré sur la sphère de la tête.
- Chaque espèce a dans `especes.js` son **réglage de chapeau** : décalage (x, y, z), échelle, inclinaison.
- Les oreilles passent **par-dessus** le chapeau (ou par 2 fentes) : on ne cache jamais les oreilles, c'est ce qui fait reconnaître l'espèce.
- Le crocodile porte son chapeau reculé, à cause des bosses des yeux.
- **Pour valider le principe**, fais 2 chapeaux : une casquette plate brune `#7D5336` et un béret bordeaux `#8C1C1C`.

## 5. Le visage et les expressions

Le visage est **peint sur le masque** (calotte devant la tête), avec une texture canvas 512 × 512 dessinée en code. On change d'expression en changeant la texture.

**Visage neutre** : 2 yeux ovales noirs `#2B2320` (0,035 de large, 0,07 de haut, centres à x ±0,08, juste au-dessus du milieu de la tête), un reflet blanc en haut de chaque œil, joues roses `#F48276` à 50 % d'opacité, petite bouche en « w » `#7A4C3A` sous la truffe.

| Expression | Yeux | Bouche | Pour |
|---|---|---|---|
| **Neutre** | ovales | petit « w » | Tous |
| **Joyeux** | arcs fermés « ^ ^ » | sourire ouvert | Tous |
| **Émerveillé** | grands, avec une étoile en reflet | sourire ouvert | Tous |
| **Concentré** | ovales, sourcils froncés | trait plat | Joueur |
| **Surpris** | ronds, plus petits | « o » | Tous |
| **Calcul** | un œil plissé | coin de bouche relevé | Boby |
| **Fatigué** | mi-clos | petite bouche ouverte | Boby |
| **Fier** | fermés | sourire, menton relevé (tête +5°) | Boby |

**Clignement** : yeux fermés pendant 120 ms, toutes les 3 à 5 s au hasard.

## 6. Le rendu

- Tous les matériaux passent par **`materialFactory`**, en mode toon (4 paliers). Pour le module des villageois, force le mode toon même si l'app est en mode `pbr`.
- **Aucun contour noir** (pas d'outline, pas de pass d'inversion).
- Une lumière principale en haut à gauche et devant, pour que l'ombre franche tombe en bas à droite, plus une lumière d'ambiance douce.
- Pas de texture photo, pas de poils en volume, pas de brillance.

## 7. Les animations (procédurales, sur la hiérarchie)

| Animation | Description | Sert à |
|---|---|---|
| **Repos** | la tête monte et descend de 0,005 H sur 2 s, les oreilles suivent avec un léger retard | Partout |
| **Marche** | dandinement de ±6°, pieds alternés, bras en balancier | Hall, place |
| **Saluer** | bras droit levé, la main oscille 3 fois | Accueil, visites |
| **Assis** | jambes à 90°, posé à 0,3 H (assise d'un fauteuil) | Grande salle |
| **Applaudir** | les 2 mains se rejoignent devant le torse, 4 fois | Tape Report |
| **Tenir** | bras droit plié, l'objet collé dans la main | Popcorn, ticket, cassette |

## 8. L'API

```js
const v = createVillageois({
  espece: 'lapin',          // clé de especes.js, ou 'boby'
  fourrure: 0,              // index dans les teintes de l'espèce
  tenue: 'ouvreur',         // 'aucune' | 'ouvreur' | 'projectionniste' | 'confiseur' ; 'groom' réservé à boby
  chapeau: null,            // null | 'casquette' | 'beret'
  expression: 'neutre',
  objet: null,              // null | 'popcorn' | 'ticket' | 'cassette'
});
scene.add(v.group);
v.setExpression('joyeux');
v.setTenue('projectionniste');
v.play('saluer');
```

**Fichiers proposés** : `app/src/poc/scene/village/Villageois3D.js` (construction + API), `especes.js` (la table), `tenues.js`, `chapeaux.js`, `visages.js` (textures canvas), `animations.js`. Garde tes noms si tu préfères, mais garde la table d'espèces séparée.

## 9. La page de labo `/lab/villageois`

**Une page dédiée**, ajoutée aux routes `/lab` existantes (à côté de `/lab/programme` et `/lab/tape-report`), avec un lien depuis `/lab`. Elle sert à **tester tous les modèles et toutes les tenues** sans toucher à l'app. Une seule scène 3D, plein écran, avec un panneau de réglages ; utilisable sur téléphone comme sur ordinateur.

### 9.1 Trois vues, choisies par onglets en haut

**Line-up** (vue par défaut)
- Toutes les espèces de la table + Boby, côte à côte sur une pelouse (palette de [`b3.html`](b3.html)).
- Une **règle de 1 H** derrière eux et un trait à 0,55 H (bas du crâne) : on voit d'un coup d'œil si quelqu'un sort du gabarit.
- Le nom de chaque espèce sous ses pieds.
- **Une tenue pour tous** : un sélecteur habille tout le line-up de la même tenue d'un coup (Sans tenue, Ouvreur, Projectionniste, Confiseur). Boby reste en groom.
- Idem pour **un chapeau pour tous** et **une expression pour tous**.

**Cabine d'essayage** (un seul villageois, en grand)
- Sélecteurs : **espèce**, **fourrure** (les teintes de l'espèce), **tenue**, **chapeau**, **expression**, **animation**, **objet tenu**.
- **Plateau tournant** (on/off) et 4 boutons de vue : face, trois-quarts, profil, dos.
- Quand Boby est choisi : tenue et chapeau sont bloqués sur le groom.
- Quand une espèce de joueur est choisie : la tenue **Groom apparaît grisée, avec un cadenas et « Réservé à Boby »**, et ne s'applique pas.
- Bouton **« Au hasard »** : tire une espèce, une fourrure, une tenue et un chapeau.

**Salle de dos**
- 5 villageois d'espèces différentes assis dans des fauteuils, vus de derrière, comme le joueur les verra dans la grande salle.
- À la taille réelle du téléphone : une tête ≈ 60 px de haut.
- Un bouton pour changer les 5 espèces, pour tester toutes les combinaisons.

### 9.2 La matrice tenues × espèces

Un 4e onglet, **Matrice**, pour vérifier les critères 2 et 3 d'un coup :
- **Lignes** : les espèces + Boby. **Colonnes** : Sans tenue, Ouvreur, Projectionniste, Confiseur, Groom.
- Chaque case est un petit villageois habillé, de trois-quarts.
- Les cases **Groom** des espèces de joueur affichent le **cadenas « Réservé à Boby »**, pas de modèle. Sur la ligne de Boby, seule la case Groom est remplie.
- Un interrupteur ajoute le même chapeau à toute la matrice (casquette, puis béret).

### 9.3 Les infos de contrôle

- Un **compteur de triangles** par villageois (rouge au-dessus de 3 000).
- Les **images par seconde** de la scène.
- Un bouton **« Capture »** qui télécharge un PNG de la vue, pour que Thibaut puisse commenter.

## 10. Critères d'acceptation

1. **Même gabarit partout** : sommet du crâne à 1,0 H (± 0,01) et bas du crâne à 0,55 H, pour toutes les espèces et pour Boby.
2. **Chaque tenue** va sur chaque espèce et sur Boby sans que le corps passe à travers (sauf la queue, qui sort par le dos).
3. **Chaque chapeau** va sur chaque espèce grâce au réglage de la table, oreilles visibles.
4. **Vue de dos** : on reconnaît chaque espèce dans la vue « salle de dos » sans voir les visages.
5. Rendu toon à 4 paliers par `materialFactory`, aucun contour.
6. **Aucun nez en triangle**, aucun humain, aucune mention d'un autre jeu dans le code, les commentaires ou les assets.
7. La tenue **Groom** ne peut pas être donnée à une espèce de joueur : refusée par `createVillageois`, grisée avec « Réservé à Boby » dans le labo.
8. **Performance** : au maximum 3 000 triangles par villageois, tenue et chapeau compris ; 10 villageois à l'écran à 60 i/s sur un téléphone moyen.
9. Rien ne change dans les écrans de l'app : seul `/lab/villageois` est nouveau.
10. La page `/lab/villageois` offre les 4 vues (Line-up, Cabine d'essayage, Salle de dos, Matrice) et permet de mettre chaque tenue sur chaque espèce.

## 11. Ordre de travail

1. **La page `/lab/villageois` avec le lapin et Boby**, la tenue Ouvreur, la casquette et les 8 expressions. → **Thibaut valide le rendu et les proportions.**
2. Les 6 autres espèces de la table, qui apparaissent dans le labo dès qu'elles existent.
3. Les tenues Projectionniste et Confiseur, le béret, les objets tenus, les animations et l'onglet Matrice complet.

Une mesure qui rend mal à l'écran, une espèce qui ne se reconnaît pas de dos : **pose la question à Thibaut**, ne change pas le gabarit de toi-même (GEMINI.md, garde-fou 2).
