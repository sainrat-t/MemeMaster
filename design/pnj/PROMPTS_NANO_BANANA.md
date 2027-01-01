# Boby, Floyd et Erickson : prompts Nano Banana pour le marketing

Pour générer des images des trois personnages (réseaux, fiche store, bannières) sans qu'ils changent de tête d'une image à l'autre. Les images de référence de ce dossier sortent des modèles 3D du jeu : ce sont elles qui font foi.

## Mode d'emploi

1. **Une conversation par personnage**, et une autre pour les images de groupe.
2. **Joins les références au premier message** :
   - Floyd : `facteur/planche-angles.jpg` et `facteur/planche-expressions-poses.jpg`
   - Erickson : `gerant/planche-angles.jpg` et `gerant/planche-expressions-poses.jpg`
   - Boby : `boby/planche-angles.jpg`, `boby/planche-expressions.jpg` et `boby/planche-poses.jpg`
   - Floyd et Erickson : `duo.jpg` et leurs `planche-angles.jpg`
   - les trois : `trio.jpg` et les trois `planche-angles.jpg`
3. **Colle le bloc STYLE, puis la fiche du personnage**, dans le même message.
4. **Demande une scène par message** (§5). Si le personnage dérive, renvoie sa planche avec une correction du §6.
5. **Ajoute les textes après**, dans ton outil de mise en page. Le nom du jeu est provisoire : mieux vaut ne pas le faire dessiner.

Les prompts sont en anglais, que le modèle suit mieux.

Pour un montage sans IA, les PNG de chaque dossier ont un fond transparent (1200 × 1600, Boby en 1500 × 1500, portraits en 1200 × 1200).

---

## 1. Bloc STYLE (à coller en premier)

```
You are the illustrator of a cozy mobile game about running a tiny village cinema.
The attached images are the official character sheets, rendered from the game's own
3D models. They are the single source of truth: match the character's proportions,
colours, outfit and accessories exactly. Do not redesign, slim down, age up or
"improve" the character.

RENDER
Cozy 3D toon render, like a matte vinyl figurine in a handcrafted diorama: soft
rounded shapes, flat colours with gentle shading, a thin dark cocoa-brown outline as
in the sheets (never pure black), warm light, one soft shadow on the ground. No fur
texture, no gloss, no photorealism, no grain.

PROPORTIONS
Huge head, small bell-shaped body, short limbs, mitten hands without fingers.

WORLD
A sunny seaside village: cream walls, round wooden doors, scalloped colourful roofs,
pink blossom trees, flower patches, a sandy path, a beach with palm trees. The cinema
has a terracotta roof, a striped awning and a marquee with bulbs.

FORBIDDEN
Real brands, logos, film titles or studio names; any existing game, film or cartoon
character; humans; extra characters I did not ask for; watermarks; text, letters or
numbers I did not ask for (the only exceptions are the small badges described in the character
sheets).
```

---

## 2. Floyd, le facteur

**En deux mots :** un flamant rose élégant et bavard, qui prend le courrier très au sérieux et lui-même beaucoup moins.

**Sa personnalité :**
- **Fier de son métier.** Uniforme impeccable, dos droit. Il traite chaque lettre comme un petit événement.
- **Sociable.** Il connaît toutes les portes du village et salue tout le monde.
- **Un brin vaniteux, avec humour.** Il aime son rose, ses pattes et son short, été comme hiver.
- **Serein.** Yoga sur la plage au lever du soleil, tri du courrier sur une patte.
- **Curieux.** Il jure ne pas lire les cartes postales. Sauf les jolies.
- **Collectionneur.** Timbres de cinéma, il lui en manque un.

```
CHARACTER: FLOYD, THE POSTMAN
Floyd, an anthropomorphic pink flamingo, the village postman.

LOOK (must never change)
- Pink rounded head, wider at the bottom. Long thin slightly curved neck, taller than
  the other villagers. Large hooked beak: cream at the base, salmon band, black tip.
- Small oval dark eyes on each side of the beak, or happy closed arcs. Soft peach
  blush. Three small darker pink feathers at the back of the head. Short pink tail.
- Navy blue postman jacket with yellow piping and yellow round buttons, white collar,
  short yellow tie, round yellow badge with an envelope on his right chest.
- Navy shorts with yellow hem. Bare thin pink legs with visible knees, webbed
  three-toed feet, no shoes.
- Navy peaked cap with a yellow band, a black visor and a white and red envelope.
- Brown leather satchel worn across the body, resting on his left hip, with pale
  blue, pink and white letters sticking out. A cream letter with a red wax seal in
  his right hand.

PERSONALITY
Elegant, chatty and warm. He takes the mail very seriously and himself not at all.
Proud of his uniform, a little vain about his pink feathers and his long legs, always
in shorts. Calm and balanced: he does yoga on the beach at sunrise and sorts the mail
standing on one leg. He knows every door in the village and greets everyone. He swears
he never reads postcards, except the pretty ones.

BODY LANGUAGE
Straight back, long neck slightly tilted when he listens, light bouncy steps. Holds a
letter like a precious object. Often balances on one leg without noticing. Waves with
his whole arm. Happy closed eyes most of the time.

NEVER
Grumpy, rushed, exhausted, clumsy or sneaky. Never without his cap and satchel, except
on the beach.
```

---

## 3. Erickson, le gérant du vidéoclub

**En deux mots :** un hérisson passionné, incollable sur les cassettes, maladroit partout ailleurs.

**Sa personnalité :**
- **Passionné.** Il range par genre, puis par année, puis par couleur de tranche.
- **Maniaque avec les cassettes.** On les prend par les bords, et on rembobine avant de rendre.
- **Pince-sans-rire.** Il sort des énormités avec le plus grand sérieux.
- **Timide, mais lancé sur un film, on ne l'arrête plus.** Il connaît tous les dialogues.
- **Bricoleur.** Lunettes recollées, vieilles consoles réparées (onze, dont deux qui marchent).
- **Gentil et un peu gêné.** Au cinéma, il s'excuse de cacher l'écran avec ses piquants.

```
CHARACTER: ERICKSON, THE VIDEO STORE MANAGER
Erickson, an anthropomorphic brown hedgehog who runs the village video store.

LOOK (must never change)
- Big round head with a messy crown of thick, chunky brown quills with cream tips,
  like an explosive hairdo. Cream heart-shaped face, small round ears with cream
  insides, small pointed muzzle, shiny dark brown nose, pink blush.
- Oversized square black glasses, the bridge repaired with white tape.
- Large oval dark brown eyes with white highlights, or happy closed arcs.
- Open short-sleeved green tartan shirt with thin yellow lines and white cuffs, over a
  navy t-shirt showing a smiling pixel-art video cassette (yellow and cream). Red and
  yellow pens in the chest pocket, a small yellow badge that reads "GÉRANT".
- A few small quills poke through the back of the shirt. Small round brown tail.
- Blue jeans with a light turn-up, red high-top sneakers with white toes and soles.
- A black video cassette with a cream and red label in his right hand.
- Bare beige mitten hands: no gloves.

PERSONALITY
Passionate, meticulous, deadpan and kind. An endearing geek: shy at first, unstoppable
once you mention a film. He sorts tapes by genre, then by year, then by spine colour,
and checks that every tape is rewound. He knows every line of dialogue by heart, stays
until the very end of the credits, repairs old game consoles (he owns eleven, two of
them work) and plays an elf on role-playing nights. He broke his glasses during a car
chase, on his own sofa. At the cinema he apologises for blocking the view with his
quills.

BODY LANGUAGE
Slightly hunched, elbows close to the body, holds tapes by the edges with great care.
Pushes his glasses up. Lights up with sparkling eyes when a film is mentioned. Small
shy wave, close to the shoulder.

NEVER
Cool, sporty, aggressive or mocking. Never blue, never with gloves, never running fast,
never with swept-back spikes: he must not resemble any famous hedgehog. Never without
his taped glasses.
```

---

## 4. Boby

**En deux mots :** un petit groom maladroit et délirant d'optimisme, qui rénove un cinéma beaucoup trop grand pour lui et raconte le chantier sur Instagram.

**Sa personnalité :**
- **Attachant et maladroit.** Du haut de ses 80 cm, il se lance corps et âme dans le chantier : poussière de plâtre, coups de fatigue le balai à la main, selfies ratés, trépied bancal.
- **Délirant d'optimisme.** « Jour X de la rénovation », délais irréalistes, extase devant la moindre trouvaille vintage couverte de poussière, sondages absurdes à sa communauté.
- **Ambitieux et un brin calculateur.** Il cherche un cofondateur pour relancer la salle. Propriétaire et mentor malin, il garde un œil sur les comptes, et il est très fier de son uniforme.
- **Chaleureux et émerveillé.** Derrière le bricoleur dépassé, un vrai sens de l'accueil et une passion sincère : « Un bon film, c'est l'âme du village ! »

**Son compte Instagram :** c'est le compte marketing du jeu. Boby en est l'auteur : il y raconte sa rénovation à la première personne, comme un vrai compte de travaux.

**Le ressort comique :** l'écart entre son assurance et l'état du chantier. Il ne doute jamais, l'image le contredit.

```
CHARACTER: BOBY
An anthropomorphic red panda who runs the village cinema. He is the mascot of the game.

LOOK (must never change)
- Very big, wide rust-orange head with three small pointed fur tufts on each cheek.
  Two cream oval eyebrow marks, cream cheeks with pink blush, dark rust tear-shaped
  marks under the eyes, large rounded cream muzzle, shiny dark brown nose, tiny smile.
- Large rounded cream ears with dark brown insides, set on each side of the hat.
- Large oval dark brown eyes with white highlights, or happy closed arcs.
- Straight burgundy bellhop cap, slightly wider at the top, with a thin gold band and a
  short black visor. No chin strap, no logo.
- Burgundy double-breasted short-sleeved jacket with four round gold buttons, notched
  lapels edged with gold, gold piping on the sleeves, white shirt, black bow tie.
  Small gold rectangular badge on his left chest that reads "Directeur".
- Dark charcoal trousers. Dark brown mitten hands and feet, no gloves, no shoes.
- Very thick, long tail curling upwards, rust orange with dark brown rings and a dark
  brown tip, always visible.
- He is a little shorter than the other villagers.

PERSONALITY
A tiny bellhop, 80 cm tall, renovating a village cinema far too big for him and telling
the story on social media. Endearing and clumsy: he throws himself into the work body and
soul, covered in plaster dust, sometimes exhausted on his broom. Wildly optimistic: he
announces impossible deadlines with total confidence and is thrilled by any dusty vintage
find. Ambitious and a little calculating: he is looking for a co-founder to reopen the
theatre, keeps an eye on the accounts and acts as a clever, kind mentor. Very proud of his
bellhop uniform, which he wears even on the building site. Underneath, he is warm, full
of wonder and sincerely in love with cinema: "a good film is the soul of the village".

COMEDY
The joke is always the gap between his confidence and the state of the building site. He
never doubts; the picture gently contradicts him.

BODY LANGUAGE
Chest out, chin up, small quick steps. Presents a ruin like a palace, with an open hand.
Tools and furniture are oversized next to him. Leans on his broom when tired, eyelids
half closed, hat still straight. Sparkling eyes and raised tail when he finds a treasure.
One raised eyebrow and a small smile when he talks business.

RENOVATION DETAILS
His uniform stays complete on the building site, only with light plaster dust on the
shoulders, cap and nose. No hard hat, no overalls, no apron.

NEVER
Cynical, greedy, dishonest, angry or desperate: he is shrewd, never sly. Never hurt by his
blunders. Never without his cap and jacket. Never a fox or a raccoon, and never like any
existing animal shopkeeper from another game: keep the cream eyebrow marks, the rounded
ears, the ringed tail and the bellhop uniform.
```

---

## 5. Scènes à demander

Une par message. Ajoute à la fin le format voulu : `Square 1:1`, `Vertical 9:16`, `Portrait 4:5` ou `Wide 16:9`.

### Boby

Ces scènes sont pensées pour son compte de rénovation. `Portrait 4:5` pour un post, `Vertical 9:16` pour une story ou une couverture de Reel.

- **Les textes s'ajoutent ensuite**, dans Instagram ou dans ta mise en page : compteur « Jour X de la rénovation », sondages, délais.
- **Garde le même chantier d'un jour à l'autre.** Joins la dernière image publiée du lieu et ajoute : `Same room as the attached image, same furniture and same damage. Only this has changed: …`
- **Boby reste reconnaissable**, même dans un selfie raté.

```
Scene: a failed selfie. Boby holds the camera too low and too close: his big face is
off-centre and slightly tilted, his cap is cut by the top of the frame, a huge happy smile.
Behind him the cinema hall is a mess: ladder, dust sheets, paint buckets, a half-painted
wall. We do not see the phone. Vertical 9:16.
```

```
Scene: wide shot from a badly placed tripod, horizon clearly tilted. Boby, tiny, stands in
the middle of a huge ruined screening room with torn seats and a hole in the curtain. He
presents it with one open hand, chest out, as if it were already a palace. Dusty sunbeams.
Leave empty space at the top for a caption.
```

```
Scene: the vintage find. Boby kneels in front of an open wooden crate and lifts an old,
dusty film projector lamp above his head like a priceless treasure, sparkling eyes, tail
raised. Around him, only junk: bent film reels, a broken seat, cobwebs. Invented objects,
no brands.
```

```
Scene: end of the day. Boby has fallen asleep standing up, leaning on a broom taller than
he is, plaster dust on his nose and shoulders, cap perfectly straight. Behind him, one
single seat out of a hundred is clean and shining. Warm evening light, tender and funny.
```

```
Scene: Boby is looking for a co-founder. He sits behind a desk made of two crates and a
plank, very serious, one eyebrow raised, paws joined. In front of him, an empty red velvet
seat turned towards us, as if it were waiting for us. A plan of the cinema and a small
stack of gold coins on the desk. No readable text.
```

```
Scene: Boby stands at the open round wooden doors of the village cinema at dusk, half of
the marquee bulbs working, blank posters, a ladder still leaning on the wall. He welcomes
us with one open hand and holds out a plain golden ticket with the other. Warm light spills
from the hall. Leave empty space in the top third for a title.
```

### Floyd, le facteur

```
Scene: early morning on the sandy village path. Floyd walks towards us with a
bouncy step, holding up a letter with a red wax seal, the round wooden door of the
post office behind him. Fresh light, blossom petals in the air. Leave empty sky in the
top third for a title.
```

```
Scene: sunrise on the beach. Floyd holds a perfect yoga pose on one leg, eyes
closed, arms open. His cap and his satchel full of letters sit neatly on the sand
beside him. A small red crab copies his pose. Calm and funny.
```

```
Scene: inside the post office. Floyd sorts envelopes into wooden pigeonholes
while standing on one leg, a stack of parcels next to him. He is peeking at a pretty
postcard, caught in the act, eyes wide with surprise.
```

### Erickson, le gérant

```
Scene: inside the cozy video store, purple carpet with colourful zigzags, wooden
shelves full of plain colourful cassettes. Erickson stands behind his counter and
proudly presents one cassette to us with both hands, holding it by the edges, sparkling
eyes. No readable titles on the cassettes.
```

```
Scene: a dark cinema seen from behind the seats. Erickson sits in the front row with
a bucket of popcorn; his huge quills hide a good part of the glowing blank screen. He
turns his head towards us with a small embarrassed smile.
```

```
Scene: night, the back room of the video store lit by an old television. Erickson
sits on the floor among opened retro consoles, cables and tiny screws, a screwdriver in
hand, delighted because one of them has just switched on. Invented devices only, no
real console design.
```

### Floyd et Erickson

Taille : Floyd dépasse Erickson d'environ une tête de casquette, comme sur `duo.jpg`.

```
Scene: Floyd the flamingo delivers a parcel at the video store counter. Erickson the hedgehog opens it
and finds a rare golden cassette: he is overwhelmed with joy, Floyd the flamingo leans his long
neck over the box to look. Keep the height difference of the reference image.
```

```
Scene: key art. The village square in front of the cinema at golden hour, marquee bulbs
lit, blank posters. Floyd the flamingo waves on the left, Erickson the hedgehog holds up a cassette on
the right, both look at us. Keep the centre and the top third clear for a logo. Keep the
height difference of the reference image.
```

### Les trois ensemble

Taille : Floyd est le plus grand, puis Erickson ; Boby est le plus petit, comme sur `trio.jpg`.

```
Scene: key art. The three characters in front of the village cinema at golden hour,
marquee bulbs lit, blank posters. Boby in the centre, arms open to welcome us; Floyd the flamingo
on the left waves a letter; Erickson the hedgehog on the right holds up a cassette. Keep the height
differences of the reference image: Floyd tallest, Boby shortest. Keep the top third
clear for a logo.
```

```
Scene: movie night. The three characters sit side by side in red velvet seats, seen from
the front, lit by the glow of the screen. Boby is moved to tears of joy, Floyd the flamingo hides
his eyes behind a postcard, Erickson the hedgehog silently mouths every line. One popcorn bucket is
shared between them.
```

---

## 6. Corrections qui reviennent

| Problème | À répondre |
|---|---|
| Le visage ou les proportions changent | `Same image, but match the attached character sheet exactly: head size, body shape and face.` |
| Boby devient un renard ou un raton laveur | `Same image, but he is a red panda: cream oval eyebrow marks, large rounded cream ears, thick ringed tail.` |
| Le képi de Boby change de forme | `Same image, but a straight burgundy cap with a thin gold band and a short black visor, exactly as in the sheet.` |
| Des doigts apparaissent | `Same image, but mitten hands without fingers.` |
| Le bec du flamant est droit ou trop petit | `Same image, but the beak is large and hooked downwards: cream base, salmon band, black tip.` |
| Le flamant porte un pantalon ou des chaussures | `Same image, but navy shorts, bare pink legs, webbed feet, no shoes.` |
| Les piquants deviennent une fourrure | `Same image, but thick chunky quills with cream tips, not fur.` |
| Le hérisson rappelle un personnage connu | Jette l'image et repars de la planche. |
| Du texte inventé apparaît | `Same image, but remove all text.` |

**Avant de publier une image :** compare-la à la planche, et vérifie qu'elle ne contient ni marque, ni affiche de vrai film, ni personnage existant.
