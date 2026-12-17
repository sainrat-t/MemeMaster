# Prompts Nano Banana — filmarena en DA village (B3)

Pour générer des images du jeu dans sa DA « Le village pour de vrai » (§22, [b3.html](b3.html), [wireframes v3](../app-boxoffice/v3.html)) : key art, scènes et écrans de téléphone.

## Mode d'emploi

1. **Nano Banana Pro** si dispo : il écrit bien mieux le texte de l'interface.
2. **Une seule conversation** pour toute la série : c'est ce qui garde le même style et le même villageois d'une image à l'autre.
3. **Joins 2 à 4 images de référence** au premier message : des captures de `b3.html` (le hall, la place, l'interface) et `ref/memo-breton.png` (le rendu toon de Jeannot).
4. **Colle le bloc STYLE**, puis le bloc INTERFACE, puis **un écran par message**.
5. Corrige par petites retouches (« same image, but… ») plutôt que de tout régénérer.

Les prompts sont en anglais (meilleur rendu) ; les textes à l'écran sont en français, entre guillemets.

On décrit le style sans nommer *Animal Crossing* ni Nintendo : nommé, le modèle recopie leurs personnages et leur interface, et le manifeste exclut de reprendre personnages, noms et logos (§22).

---

## 1. Bloc STYLE (1er message, avec les références)

```
You are the art director of "filmarena", a cozy mobile game. The player runs a tiny
village cinema. I will ask you for a series of images; every image must follow this
style bible exactly, and must match the reference images I attached.

WORLD
A small cinema in a green countryside village: cream stucco walls, a terracotta
awning, a marquee with 5 film posters, round wooden doors, fir trees, round bushes,
puffy white clouds. Inside: a warm wooden hall with 5 arched doors numbered 1 to 5
(the 5 screening rooms), a ticket booth, a popcorn stand, a glass display case of
VHS cassettes, potted plants, a round rug shaped like a film reel.

RENDER
Cozy 3D toon render, like a handcrafted diorama: soft rounded shapes, chunky
proportions, flat colours with 3-4 step cel shading, one clear soft shadow to the
bottom-right, NO black outlines, gentle ambient occlusion, slightly tilted
three-quarter top-down camera, shallow depth, everything looks touchable and toy-like.
Grass is a carpet of small triangle tufts. No photorealism, no noise, no grit.

CHARACTERS
Villagers are anthropomorphic animals (rabbit, cat, bear, fox, dog, sheep): huge
round head (about half the body height), small pear-shaped body, stubby limbs, two
tall oval black eyes with a white highlight, small muzzle, pink blush on the cheeks,
soft two-tone fur. They wear cinema staff outfits: usher vest, projectionist apron,
popcorn-seller cap. Original characters only: never copy an existing game character.

PALETTE
Grass #7BC952 and #5FA845, fir green #2F6C47, cream #FFF5D8 and #FAF8F2,
terracotta #D86F54, wood #D9A066 and #7D5336, ink navy #2B3D59, coin yellow #E8A825,
sky #BFE3F5. Night: deep slate #142233 with warm window light.

FILM POSTERS AND CASSETTES
Posters are invented, simple and graphic (one bold silhouette on a flat colour), never
real films, never real logos. Cassettes are chunky VHS tapes: the poster fills the
front, the coloured plastic shell shows the rarity (grey Common, green Uncommon,
blue Rare, purple Epic, gold Legendary).

FORBIDDEN
Any real brand, logo, studio name or existing game character; watermarks; English
words on signs unless I give them; text that I did not ask for.

Reply only "OK, style locked" and wait for my first image request.
```

## 2. Bloc INTERFACE (2e message)

```
Rules for every PHONE SCREEN I ask for:

FORMAT
Vertical smartphone screen, 9:19.5, shown flat and full-bleed (no phone frame, no hand,
no desk) unless I say otherwise. Safe margins at the top (status bar) and bottom.

LAYOUT
Top two thirds: the 3D toon scene of the place (the screen IS a place of the cinema).
Bottom third: a cream card panel #FAF8F2 with rounded corners, holding the UI.
Bottom: a tab bar of 5 rounded tabs with small icons, labels in French:
"ACCUEIL", "PROGRAMME", "VIDÉOTHÈQUE", "CINÉMA", "MOI". The active tab is fir green
#2F6C47 with white text, the others navy on cream.

UI KIT
- Font: rounded geometric sans (like Fredoka) for titles and buttons, soft rounded
  sans (like Nunito) for small text.
- Primary button: pill-shaped, fir green #2F6C47, white bold text, a darker green
  ledge under it (it looks pressable).
- Secondary button: white pill, navy text, pale green border.
- Currency counter top right: a small yellow film-reel coin + a number on a pale
  yellow pill (#FEF4D6). The currency is called "Bobines".
- Dialogue box: cream #FFFBEF bubble with a thick brown #5A4636 rounded border,
  a green name tag pill overlapping its top-left corner with the speaker's name.
- Lists: white rounded rows, a small poster thumbnail on the left, title + small grey
  subline, a pill on the right.
- Corners always round, no sharp edges, no gradients on UI, no glassmorphism.

TEXT
Only the French text I give in quotes appears on screen, spelled exactly. Keep text
short and large. Numbers use a French format ("3 744", "×2,7").

Reply "OK, UI locked".
```

---

## 3. Les images

Un message par image. Remplace ce qui est entre [crochets].

### 0. Key art (16:9)

```
Key art, 16:9 landscape. Golden hour on the village square. The little cinema stands
in the centre, its marquee lit with warm bulbs and 5 invented posters. A rabbit
villager in an usher vest waves at the door; a cat and a bear villager queue at the
ticket booth holding popcorn. Fir trees, round bushes, a bench, flowers. Above the
roof, the game title "filmarena" in a chunky rounded font, cream with a terracotta
shadow. Nothing else written.
```

### 1. ACCUEIL — la place

```
Phone screen. Active tab "ACCUEIL".
Scene: the village square in front of the cinema, [daytime / evening with warm lights /
night with stars]. The marquee shows the 5 posters of the current programme, a small
padlock under each. My villager, a [white rabbit] in an usher vest, stands on the
square.
Top bar: "filmarena" on the left, Bobines counter "1 250" on the right.
Panel: a row "Programmation en cours" with 5 tiny posters and the text
"Tape Report mercredi 15h00". Primary button "OPEN" next to a small chunky pack
box, with the text "1 pack à ouvrir".
```

### 2. PROGRAMME — le mur « Prochainement »

```
Phone screen. Active tab "PROGRAMME".
Scene: inside the hall, a big cork-and-wood wall titled "Prochainement" with 5
numbered frames 1 to 5. Frames 1, 2 and 3 hold invented posters, frames 4 and 5 are
empty with a dashed outline and a "+".
Panel: title "Prochaine programmation", subline "Verrouillage mardi 17h00".
A row of 3 white pills: "Jetons 420", "Multi ×2,7", "3/5 films".
Primary button "Programmer un film".
```

### 3. PROGRAMME — les 5 portes (programmation en cours)

```
Phone screen. Active tab "PROGRAMME".
Scene: the 5 arched doors of the hall, numbered 1 to 5 on navy discs, each with its
invented poster above it and a small golden padlock on the handle. Soft spotlight
on the doors.
Panel: title "Programmation en cours", subline "Verrouillée · scorée mercredi 15h00".
A list of 5 rows "Salle 1" to "Salle 5", each with a poster thumbnail and an
invented French film title.
```

### 4. Le guichet — ouverture de pack

```
Phone screen, no tab bar (full-screen moment).
Scene: close-up on the wooden ticket booth with its little arched window. A chunky
pack box sits on the counter, glowing at the seams, about to burst open. A fox
villager in a cashier cap leans out of the window, excited.
Dialogue box with name tag "Lou": "Cinq cassettes t'attendent !"
Big primary button at the bottom: "OPEN".
```

### 5. Le Reveal

```
Phone screen, no tab bar.
Scene: same ticket booth, the pack is open, one chunky VHS cassette floats in the
centre, slightly turned, poster on its front, gold Legendary shell, sparkles and
confetti-like film-reel shapes. 4 smaller cassettes wait face-down in a row below.
Top: a ribbon banner "Legendary".
Panel: the invented film title in bold, a subline with genre and country, and two
pills "Boîtier Gold ×1,5" and "Sticker : Lama copieur".
Button "Suivante".
```

### 6. La grande salle — Tape Report

```
Phone screen, no tab bar.
Scene: inside the big screening room seen from the back: rows of round terracotta
seats, the backs of villagers' heads recognisable by their ears (rabbit, cat, bear).
On the big screen, a juicy score animation: big chunky numbers "420" (chips, blue)
"×" "2,7" (multi, red) "= 1 134", coin bursts, film-reel sparks.
Top: "Tape Report · semaine 49".
Panel: three tabs "Score", "Duel", "Classement"; total "3 744" very large;
a white pill "+180 Bobines".
```

### 7. VIDÉOTHÈQUE — la vitrine

```
Phone screen. Active tab "VIDÉOTHÈQUE".
Scene: a tall wooden glass display case with 3 shelves of chunky VHS cassettes,
posters facing out, coloured shells (grey, green, blue, purple, one gold).
A small wooden sign above: "Vidéothèque".
Panel: rounded filter chips "Tous", "Action", "Comédie", "Animation"; a grid of
6 cassette cards, one shows a small badge "×3".
```

### 8. CINÉMA — le hall (après la v0)

```
Phone screen. Active tab "CINÉMA".
Scene: the warm wooden hall with the 5 doors at the back, the reel-shaped rug, the
popcorn stand. My [white rabbit] villager stands in the middle; two friends are
visiting: a brown bear and an orange fox, with tiny name tags "Léa" and "Max" above
their heads.
A small navy toast at the top: green dot + "Léa est dans ton hall".
Panel: two buttons side by side, primary "Décorer", secondary "Rendre visite".
```

### 9. CINÉMA — décorer (après la v0)

```
Phone screen. Active tab "CINÉMA".
Scene: Salle 2 seen in a cosy isometric cutaway, a dotted placement grid on the floor,
one red velvet armchair being placed with a ghost outline and 3 round floating
buttons "Poser", "Tourner", "Ranger".
Panel: location chips "Façade", "Hall", "S1", "S2" (active), "S3", "S4", "S5";
a 4-column grid of furniture items on pale green tiles, each with a Bobines price
("120", "250", "80"); one item greyed out with a small lock and "Événement".
```

### 10. CINÉMA — le tableau du Ciné-Club

```
Phone screen. Active tab "CINÉMA".
Scene: a big cork board in the hall, pinned with paper cards, polaroids of villagers,
a ribbon, colourful pins.
Panel: three tabs "Ciné-Club", "Box-Office", "Hall of Fame"; a ranking list of
5 rows, each with a round villager avatar, a name ("Léa", "Max", "Inès", "Tom",
"Toi"), and a score on the right ("4 120", "3 744"...). The row "Toi" is highlighted
in pale green.
```

### 11. Chez Léa — la visite (après la v0)

```
Phone screen. Active tab "CINÉMA".
Scene: the village square in front of a friend's cinema, painted in different colours
(mint walls, yellow awning), her marquee showing her 5 posters. Her bear villager
waves at the door.
Top: "Cinéma de Léa".
Panel: subline "Sa prochaine programmation est cachée jusqu'au verrouillage".
Two buttons: primary "Entrer", secondary "Laisser un mot".
```

### 12. MOI — la loge (après la v0)

```
Phone screen. Active tab "MOI".
Scene: a cosy backstage dressing room with a mirror framed by bulbs, a clothes rack
with staff outfits, my [white rabbit] villager standing in front of the mirror.
Panel: 5 slot cards in a row: "Espèce", "Fourrure", "Tête", "Tenue", "Accessoire";
below, a grid of outfits: "Ouvreuse", "Projectionniste", "Confiseur", and a locked
golden one "Champion".
```

---

## 4. Retouches utiles

```
Same image, but at night: deep slate sky, stars, warm light from the windows and the marquee bulbs.
```
```
Same image, but my villager is now a [grey cat] in a projectionist apron. Keep everything else identical.
```
```
Same image, fix the text: it must read exactly "[texte]". Change nothing else.
```
```
Same image, remove every word that I did not ask for.
```
```
Show this same screen held in a hand, slightly tilted, on a soft green background with the dotted pattern of the reference.
```

## 5. Pièges

- **Texte faux ou inventé** : demande une retouche du seul texte ; au-delà de 3 essais, ajoute le texte toi-même dans Figma.
- **Le style dérive** après une dizaine d'images : recolle le bloc STYLE avec les références.
- **Un vrai film ou un logo apparaît** : « replace the poster with an invented one, no real film ». Les images restent des maquettes : on ne les publie pas avec de vraies affiches.
- **Trop d'interface** : enlève des lignes du panneau. Une scène lisible + 1 bouton vaut mieux qu'un écran chargé.
