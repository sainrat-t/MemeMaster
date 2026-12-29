# Gabarit des villageois — filmarena

**À quoi ça sert :** que chaque modèle 3D (avatar du joueur, Boby, villageois des amis) sorte avec les mêmes proportions, la même construction et le même rendu, qu'il soit modélisé à la main, généré par une IA ou construit en code.

**D'où ça vient :** les planches d'inspiration Nano Banana du 08/12 (line-up des avatars, guide de modélisation, Boby), triées : on garde la construction, on retire tout ce qui recopie un autre jeu. Cadre de jeu : manifeste §22.4 (villageois) et §22.6 (Boby).

Statuts : ✅ décidé · 📝 proposé · 🔧 proposition technique à valider par Antigravity.

---

> **Ce qui a changé dans le code au 22/12/2026** (branche `feat/village-3d`, `app/src/poc/scene/village/`), et qui l'emporte sur les lignes plus bas :
> - **Taille dans le monde** : les personnages sont affichés à 1,25 H (`TAILLE`, `app/src/monde/villageois.ts`). Le modèle garde ses mesures en H.
> - **Contour** : un contour fin de la couleur de la forme, assombrie vers le cacao (`villageMaterials.js`). Toujours aucun contour noir.
> - **Oiseau et héron** existent. Le héron a des pattes d'une pièce avec genou, des pieds palmés à trois doigts et une huppe de trois plumes. Le tableau du §4 les écartait : liste de lancement à trancher.

## 1. Règles d'originalité ✅

Les planches d'inspiration ont été générées en demandant des copies de personnages d'*Animal Crossing* (« like Redd/Audie », « like Maple/Teddy », « like Rod/Bree »…). **Rien de tout ça ne doit passer dans le jeu.**

- Aucun prompt, brief ou fichier ne nomme *Animal Crossing*, Nintendo, ni un de leurs personnages. On décrit le style avec nos mots (ce document).
- **Pas de nez en triangle** : c'est la signature de leurs joueurs humains. Nos villageois ont un museau d'animal.
- **Pas d'avatar humain** : le joueur est un animal (§22.4).
- Si un modèle généré ressemble à un personnage existant qu'on peut nommer, on le jette.

## 2. Le gabarit ✅ (proportions) 📝 (valeurs fines)

Toutes les mesures sont en **H** = hauteur du villageois, du sol au sommet du crâne, **oreilles et cornes non comprises**. Tous les villageois ont **la même H**, Boby compris.

| Partie | Mesure | Note |
|---|---|---|
| **Hauteur totale** | 1 H ≈ 2,2 têtes | Dans le monde : 1 H ≈ 75 cm |
| **Tête** | 0,45 H de haut, 0,48 H de large (de 0,55 à 1 H) | Sphère légèrement aplatie dessous, plus large que haute. Elle domine la silhouette |
| **Cou** | aucun | La tête repose sur le torse |
| **Torse** | 0,30 H (de 0,25 à 0,55 H), 0,30 H de large aux épaules | En cloche, plus large en bas. **Identique pour toutes les espèces** (les tenues se partagent) |
| **Bras** | 0,22 H, collés au corps au repos | Courts, cylindriques |
| **Mains** | boules de 0,08 H de diamètre, sans doigts | Tiennent un objet par « collage » |
| **Jambes** | 0,25 H (de 0 à 0,25 H) | Courtes et trapues, légèrement écartées |
| **Pieds** | ovales plats de 0,10 H de long | Sans orteils, posent bien à plat (style figurine) |
| **Queue** | libre selon l'espèce, au maximum 0,30 H | Sort par le dos de la tenue |
| **Oreilles, cornes** | jusqu'à +0,35 H au-dessus du crâne | Hors gabarit (lapin = maximum) |
| **Museau** | jusqu'à 0,20 H vers l'avant | Hors gabarit (crocodile = maximum) |

**Le visage** (sur la face avant de la tête)
- **Yeux** : 2 ovales verticaux noirs avec 1 reflet blanc, hauteur 0,07 H, centres espacés de 0,16 H, à mi-hauteur de la tête. Peints à plat (texture), pas en volume.
- **Museau** : un petit volume clair sous les yeux, avec la truffe et la bouche peintes dessus.
- **Joues** : 2 taches roses floues sous les yeux.
- **Bouche** : peinte, change avec l'expression.

## 3. Le rendu ✅

- **3D toon** : 3 à 4 tons par couleur (comme le lapin Jeannot de Memo-Cards), **aucun contour noir**, une ombre franche en bas à droite.
- **Matière** : vinyle mat, comme une figurine. Pas de brillance, pas de poils en volume, pas de texture photo.
- **Fourrure en 2 tons** : un ton principal + un ton plus clair (ventre, museau, intérieur des oreilles).
- Palette du village : [b3.html](b3.html).

## 4. Les espèces 📝

**Critère** : une espèce doit se reconnaître **de dos**, rien qu'à la tête (dans la grande salle, on voit les amis depuis les fauteuils), et porter les mêmes tenues que les autres.

| Espèce | De dos, on la reconnaît à… | Verdict |
|---|---|---|
| **Lapin** | 2 longues oreilles dressées | ✔ Lancement |
| **Chat** | 2 oreilles pointues | ✔ Lancement |
| **Chien** | 2 oreilles tombantes | ✔ Lancement |
| **Ours** | 2 petites oreilles rondes | ✔ Lancement |
| **Mouton** | laine bouclée + cornes enroulées sur les côtés | ✔ Lancement |
| **Souris** | 2 très grandes oreilles rondes | ✔ Lancement |
| **Crocodile** | pas d'oreilles, long museau, peau verte, queue épaisse | ✔ Lancement |
| **Renard** | oreilles pointues, roux et blanc | ✘ Trop proche de Boby (même pelage roux) |
| **Oiseau, héron** | bec, ailes | ✘ Pas de mains pour tenir un objet ; le cou du héron casse le gabarit |
| **Panda roux** | — | **Réservé à Boby** |
| **Flamant rose** | cou en S, bec coudé à bout noir | **Réservé à Floyd, le facteur** (22/12) |
| **Hérisson** | piquants en bataille, visage crème en cœur | **Réservé à Erickson, le gérant du vidéoclub** (22/12) |
| **Serpent** | lové au sol, ni bras ni jambes, langue fourchue, lunettes rondes | **Réservé à Joseph, le pêcheur** (29/12) |

Toutes les espèces sont gratuites dès le départ (§22.4).

**Couleurs de fourrure** : chaque espèce a 4 à 6 teintes au choix (exemple lapin : crème, blanc, gris, brun). 📝

## 5. Points d'accroche ✅ (principe) 🔧 (valeurs)

Pour qu'**un seul objet** aille à **toutes les espèces** :

| Point | Où | Ce qui s'y accroche |
|---|---|---|
| **Tête** | sommet de la sphère | Chapeaux, casquettes, calots |
| **Visage** | devant les yeux | Lunettes |
| **Main droite** | dans la boule | Objet tenu : popcorn, ticket, bobine, clap |
| **Torse** | le volume du torse entier | La tenue (un seul modèle pour toutes les espèces) |
| **Poitrine** | côté gauche | Pin's et badges |
| **Dos** | bas du dos | Sortie de la queue |

**Règle des chapeaux** : un chapeau se modélise **une seule fois**, sur la sphère de la tête. Chaque espèce a son réglage de position et de taille, et ses oreilles passent **par-dessus** le chapeau (ou par 2 fentes). Le crocodile porte son chapeau un peu en arrière, à cause du museau.

## 6. Les tenues 📝

| Tenue | Pièces | Pour qui |
|---|---|---|
| **Ouvreur·se** | gilet brun, chemise crème, nœud papillon | Joueur (tenue de départ) |
| **Projectionniste** | salopette bleue, chemise | Joueur |
| **Confiseur·se** | tablier rayé rose et blanc | Joueur |
| **Champion** | à dessiner (ancienne récompense de saison du Ciné-Club ; plus de saison depuis le 22/12, à réattribuer) | Joueur |
| **Groom** | veste croisée bordeaux à revers gansés d'or, képi à visière, pantalon sombre, nœud noir, badge « Directeur » | **Boby uniquement** |

- La veste de groom, le képi et le badge « Directeur » **ne sont jamais** proposés au joueur : c'est la signature de Boby (§22.6). ✅
- Pas de tenue **Réalisateur** : dans filmarena, on programme des films, on ne les tourne pas. ✅

## 7. Les expressions 📝

Des textures d'yeux et de bouche qu'on échange.

- **Villageois du joueur (4)** : joyeux, émerveillé, concentré, surpris.
- **Boby (6)** : accueil (= joyeux + saluer), calcul (prix en Bobines), émerveillé, surpris, fatigué (fin de séance), fier.

## 8. L'échelle du décor 📝

| Élément | Hauteur |
|---|---|
| Porte de salle | 1,6 H |
| Comptoir du guichet, de la confiserie | 0,55 H |
| Assise d'un fauteuil | 0,3 H (dossier : 0,7 H, la tête dépasse de dos) |
| Affiche dans le hall | 0,8 H de haut |
| Cassette VHS tenue en main | 0,25 H |

## 9. Côté technique 🔧 (proposition pour Antigravity)

**Le brief complet pour Gemini (construction pièce par pièce, table des espèces, tenues, expressions, labo, critères) : [`PROMPT_ANTIGRAVITY_VILLAGEOIS_3D.md`](PROMPT_ANTIGRAVITY_VILLAGEOIS_3D.md).**

Les chiffres des planches ont été inventés par Nano Banana ; ce sont des ordres de grandeur plausibles pour du mobile, à confirmer.

- **Maillage** : environ 3 000 triangles par villageois, tenue comprise.
- **Texture** : un atlas 1024 × 1024 peint à plat, sans normal map ; matériau toon en 3 ou 4 tons comme Memo-Cards.
- **Squelette** : bassin, colonne, tête, 2 bras (bras + main), 2 jambes, queue, + 2 os d'oreilles pour les espèces à grandes oreilles (lapin, souris, chien). Pas de doigts.
- **Expressions** : échange de textures yeux + bouche dans l'atlas.
- **Animations utiles** : repos, marche, saluer, s'asseoir dans un fauteuil, applaudir (Tape Report), tenir un objet.
- **Option** : le gabarit est fait de sphères et de cylindres ; on peut aussi construire les villageois en code, comme Jeannot dans Memo-Cards.

---

## 10. Prompts de génération

Étape 1 : une **planche de face/profil/dos** dans Nano Banana. Étape 2 : donner l'image de face à un générateur image → 3D.

### Planche d'une espèce (Nano Banana)

Remplace [ESPÈCE], [FOURRURE] et [TENUE].

```
Character turnaround sheet for an original cozy mobile game, 3D toon render.
One [ESPÈCE] villager, [FOURRURE] fur, shown 4 times side by side at the same scale:
front, three-quarter, side, back. Neutral A-pose, arms slightly away from the body,
nothing in the hands, flat light grey background, soft even lighting.

Proportions: 2.2 heads tall. Huge round head (45% of the height, slightly wider than
tall), no neck, small bell-shaped torso (30%), short stubby legs (25%), short arms,
round ball hands with no fingers, flat oval feet with no toes.
Face: two tall black oval eyes with one white highlight, painted flat; small light
muzzle with the nose painted on; pink blush on the cheeks. No triangle nose.
Render: soft matte vinyl figurine, 3 to 4 flat cel-shading tones, no black outlines,
two-tone fur, no fur strands, no realism.
Outfit: [TENUE].

Original character: do not copy any existing game character. No text, no labels.
```

**Tenues** à coller dans [TENUE] :
- ouvreur : `brown waistcoat, cream shirt, small brown bow tie`
- projectionniste : `blue denim overalls over a cream shirt`
- confiseur : `pink and white striped apron over a cream shirt`

### Boby (Nano Banana)

> Modèle refait le 22/12 : ce prompt décrit l'ancien Boby. Pour générer des images, utiliser [`design/pnj/PROMPTS_NANO_BANANA.md`](../pnj/PROMPTS_NANO_BANANA.md) et ses planches.

```
Same turnaround sheet rules. Boby, a red panda villager: rust-orange fur, cream face
markings and ear tips, dark brown legs, a thick ringed tail. Outfit: red velvet
double-breasted groom jacket with gold buttons and epaulettes, black bow tie, small
red pillbox cap embroidered with a tiny film projector, a small gold badge reading
"Directeur". Same height as the other villagers.
```

### Image → 3D

- Donne la **vue de face** seule, en A-pose, mains vides, fond uni.
- Demande un **modèle bas polygone avec textures peintes**, sans éclairage cuit.
- Vérifie à l'arrivée : hauteur et tête conformes au §2, et pas de doigts.
- Génère **le corps nu de l'espèce** une fois et **les tenues à part**, sur un corps neutre : c'est ce qui permet de les partager entre espèces (§5).
