# Manifeste de Game Design — MemeMasters

> **Statut : archivé le 02/12/2026.** Version Shorts du manifeste, remplacée par le pivot Fantasy Box-Office ([`../MANIFESTE_GAME_DESIGN.md`](../MANIFESTE_GAME_DESIGN.md)). Conservée pour l'historique des décisions.
> **Dernière mise à jour :** 30 novembre 2026
> **Source :** sessions de game design (décisions actées oralement, consignées ici).
> **Document lié :** [SPEC_V1.md](./SPEC_V1.md) (cahier des charges technique V1)

---

## 0. Vision & objectif fondamental

> **Le but du jeu : que chaque ouverture de l'app donne envie d'y revenir demain.**

Quatre rendez-vous structurent la rétention :

| Rendez-vous | Fréquence | Mécanique |
|---|---|---|
| Check-in | Toutes les 4h | Boosters rechargés (max 3) + notification push |
| Routine | Quotidien (reset minuit) | 3 quêtes du jour |
| Tape Report | À chaque refresh du catalogue (à la main au lancement) | Montées de rareté et Lost Media depuis le refresh précédent, animées (§19) |
| Événement | Hebdo / mensuel | Série numérotée, saison thématique, annonce de gros drop |

---

## 1. Identité visuelle : Cassette / Case / Booster

Découverte du POC front (`web/src/`) — règle actée :

| Élément | Porte | Contenu |
|---|---|---|
| **La cassette** | Le niveau de rareté + l'identité du Short | Couleur de coque (`shellHex`), footer avec nom de rareté, glow, label frontal (titre manuscrit, créateur, durée, `MM-DV #num`), état NEW/WATCHED, verso J-card avec stats (vues, likes, engagement, recycle value, barcode) |
| **La case** | Les arts alternatives (couche cosmétique) | Finitions holo (foil / prisma / gold / glitch), skins d'édition limitée, stickers collector : numéro de série (`No. 042/500`), `UPGRADED was C` (Early Pull), `ERASED` (Lost Media), `PROPOSÉ PAR @Pseudo` |
| **Le booster** | La boîte 5-pack | Animation d'ouverture (clapet, lid, particules, 5 cassettes qui pop), ordre de reveal en rareté croissante (la plus rare en dernier = suspense), version GOD PACK dorée |
| **Les Spools** *(bouts de bobine)* | La monnaie virtuelle du jeu | Fragments de bobines et ruban magnétique arrachés lors du recyclage d'une cassette (icône bobine + bande). Anciennement « Shards » ; les clés techniques API/DB (`shards*`) restent inchangées par rétrocompatibilité |

**Règle** : quand on parle de cosmétique / finition / skin dans le game design, c'est toujours la **case**. La cassette reste le média vidéo.

---

## 2. Taxonomie des cartes

### 2.1 Les 9 archétypes (niveau macro, boosters thématiques)

| Code | Nom | Promesse joueur | Critère décisionnel |
|---|---|---|---|
| `humor` | Humor & Comedy | "Tu vas rire" | L'objectif premier est de provoquer le rire |
| `gaming` | Gaming & Esports | "Du jeu vidéo" | Un jeu vidéo est le sujet central |
| `sports` | Sports & Fitness | "Performance physique" | Une performance physique humaine est au cœur |
| `science` | Science & Tech | "Apprendre quelque chose" | Expliquer/démontrer un phénomène |
| `animals` | Animals & Nature | "Des animaux" | Un animal est le sujet principal |
| `music` | Music & Performance | "De la musique/danse" | Musique ou danse est le contenu principal |
| `cooking` | Cooking & Food | "Cuisiner / voir une recette" | Préparer quelque chose de **comestible** (recette, dressage, test food, mukbang cuisine) |
| `irl` | DIY *(renommé le 23/11/2026 ; code `irl` conservé pour rétrocompatibilité API/DB)* | "Fabriquer / réparer soi-même" | Compétence manuelle sur un objet **non comestible** (bricolage, build, réparation, art manuel) |
| `culture` | Culture, Stories & Facts | "Découvrir une histoire" | Récit narratif/explicatif (histoire, faits, cinéma, true crime éducatif) |

**Règle de frontière cooking/diy (actée le 23/11/2026) :** si le résultat final est destiné à être mangé → `cooking`, sinon → `irl` (ex. sculpture en chocolat comestible → `cooking`, meuble en bois → `irl`). En cas de doute, le jury IA tranche en faveur de `irl` (catégorie historique).

**Migration (actée le 23/11/2026) :** les cartes et chaînes food déjà classées `irl` sont reclassées `cooking` (jury IA + `default_theme` des seeds : Babish, Nick DiGiovanni, Guga Foods, Amaury Guichon…). Conséquence : **9 boosters thématiques** (un par archétype) et **9 barres de collection** par archétype (§9). Donnée d'entrée : 40 % du pool seeds `skills` est food (4 chaînes sur 10).

### 2.2 Les tags (niveau micro, quêtes & recherche)

**Règle actée : 1 archétype + maximum 1 tag par carte.**

Tags autorisés (11) : `#fail`, `#pov`, `#trend`, `#challenge`, `#tutorial`, `#storytime`, `#plot_twist`, `#satisfying`, `#wholesome`, `#nostalgia`, `#dark_humor`

**Tag supprimé : `#reaction`** — Short originaux uniquement, pas de contenu réact. Le jury IA rejette systématiquement les réacts et compilations **avant** la classification.

---

## 3. Rareté : 7 niveaux + Score de Culte

### 3.1 Les 7 niveaux

| Niveau | Nom | Ce que représente le Short | Ressenti au drop |
|---|---|---|---|
| 1 | Common | Le quotidien viral | Neutre |
| 2 | Uncommon | Un Short sympa, bien partagé | "Cool" |
| 3 | Rare | Un moment qui fait réagir la commu | "Sympa !" |
| 4 | Epic | Un Short culte dans sa niche | "Ah ouais !" |
| 5 | Legendary | Un classique reconnu de tous | "Wouah !" |
| 6 | Mythic | Un phénomène viral majeur, cross-plateforme | "Incroyable !" |
| 7 | Iconic | Un monument d'Internet, intemporel | "Jamais vu ça" |

### 3.2 Le Score de Culte (règle de classification)

La rareté ne dépend pas que des vues. 4 facteurs :

| Facteur | Quand ça fait monter d'un niveau |
|---|---|
| Volume (vues) | Socle de base — seuils à calibrer en Phase 0 |
| Engagement | Taux de likes ≥ 8% = Short culte, pas juste viral |
| Intemporalité | Vidéo > 3 ans, toujours ≥ 5M vues = classique |
| Explosion virale | 50% des vues atteintes en < 48h = moment authentique |

**Garde-fou anti-inflation** : Short < 14 jours = score divisé par 2. Short < 7 jours = Common forcé.

**Règle d'évolution** : une carte ne rétrograde jamais. Au refresh du catalogue (§19.1), si le Score de Culte monte, la rareté monte (catalogue + exemplaires possédés).

### 3.2bis Sticker Early Pull (règle stricte)
- Le sticker `UPGRADED — was X` n'est attribué qu'aux exemplaires dont `rarity_at_pull < current_rarity`. Drop après la montée = pas de sticker.
- Le sticker indique la rareté **au moment du pull** (ex: "was C"), pas le delta total.
- **Par exemplaire** (`user_card`), pas par carte du catalogue : 3 exemplaires tirés à des raretés différentes = 3 stickers différents.
- Le sticker suit l'exemplaire dans un échange ; il est **perdu au recyclage** (règle cosmétique §4.3).
- Visuel : sticker sur la **case** (cohérent avec tous les stickers collector : serial, ERASED, Proposé par).
- ⚠️ Note d'implémentation : dans le POC actuel (`CassetteTextures.js`), le sticker `UPGRADED` est dessiné sur le **label de la cassette**. En DA propre, il devra être rendu sur la **case**.
- Notification et animation au refresh du catalogue : voir §19 (Tape Report).
- Rareté du sticker = proba d'avoir tiré la carte avant sa montée. Le garde-fou anti-inflation (pas de montée avant 14 jours) évite les cas extrêmes. C'est du **prestige temporel** : les premiers farmeurs auront des "was C" sur des cartes aujourd'hui Legendary.

### 3.3 Probabilités de drop (booster standard, 5 cartes)

| Rareté | Chance/carte | Fréquence |
|---|---|---|
| Common | 52% | ~2,6/booster |
| Uncommon | 28% | ~1,4/booster |
| Rare | 12% | 1 tous les ~2 boosters |
| Epic | 5,5% | 1 tous les ~4 boosters |
| Legendary | 1,8% | 1 tous les ~11 boosters |
| Mythic | 0,55% | 1 tous les ~36 boosters |
| Iconic | 0,15% | 1 tous les ~133 boosters |

### 3.4 God Pack (0,15%, ~1/667)

5 cartes Epic minimum. Distribution interne : 45% 5×Epic, 30% 3E+2L, 15% 4E+1L, 7% 4E+1M, 2% 3L+1M+1E, 0,8% 4L+1I, 0,2% 3L+1M+1I. (Combo ultime God+Iconic = 1/333 000.)

### 3.5 Pity system (anti-frustration, compteurs personnels)

| Compteur | Garantie |
|---|---|
| 30 boosters sans Epic+ | Le 31ème garantit 1 Epic |
| 80 boosters sans Legendary+ | Le 81ème garantit 1 Legendary |
| 200 boosters sans Mythic+ | Le 201ème garantit 1 Mythic |
| 500 boosters sans Iconic | Le 501ème garantit 1 Iconic |

Reset dès qu'une carte du niveau est tirée.

---

## 4. Cosmétiques de case (finitions)

### 4.1 Les 5 niveaux de finition

| Niveau | Nom | Disponibilité |
|---|---|---|
| 0 | Standard | Toutes raretés |
| 1 | Foil | À partir de Rare |
| 2 | Prismatique | À partir d'Epic |
| 3 | Gold | À partir de Legendary (d'Epic dans un God Pack) |
| 4 | Glitch (1-of-1 visuel) | Uniquement Iconic ou événementiel |

*Corrigé le 24/11/2026 : la colonne disait Prismatique dès Rare et Gold dès Epic, ce que ni les taux §4.2 ni le backend (`holo_probabilities`) n'appliquent hors God Pack.*

### 4.2 Taux de drop (booster standard)

| Rareté | Standard | Foil | Prisma | Gold | Glitch |
|---|---|---|---|---|---|
| Common/Uncommon | 100% | — | — | — | — |
| Rare | 85% | 15% | — | — | — |
| Epic | 70% | 20% | 10% | — | — |
| Legendary | 55% | 25% | 15% | 5% | — |
| Mythic | 40% | 30% | 20% | 10% | — |
| Iconic | 25% | 30% | 25% | 18% | 2% |

God Pack : taux boostés (jusqu'à 5% Glitch sur Iconic).

### 4.3 Règle de recyclage actée

> **Recycler une carte avec cosmétique = le cosmétique est perdu définitivement.** Aucun transfert possible. En compensation, plus de Spools selon la finition :

| Finition | Multiplicateur Spools |
|---|---|
| Standard | x1 |
| Foil | x1,5 |
| Prismatique | x2,5 |
| Gold | x5 |
| Glitch | x10 |

### 4.4 Cosmétiques événementiels (temporaires)

Halloween (Ténébreux), Noël (Festif), Anniversaire du jeu, Collaboration créateur (Signature). Disponibles uniquement pendant l'event.

### 4.5 Cosmétiques déblocables (hors hasard)

Premier God Pack → aura Éclat · 10 Legendary → bordure dorée profil · Archétype 100% → carte de complétion spéciale · 100 échanges → effet Troc · Premier Iconic → aura Icône.

### 4.6 Stickers de case (table `stickers`, 100 % cosmétique)

> **Acté le 23/11/2026.** Chaque sticker possède sa propre ligne et son propre taux de drop dans la table `stickers` (gérable en back-office via `/api/admin/stickers`) et son placement est persisté sur l'exemplaire (`user_cards.stickers_json`). Plafond : **3 stickers max par case** (en plus des tampons mécaniques `UPGRADED`, `No. XXX/NNN`, `ERASED`). **100 % cosmétique** (`recycle_bonus = 0 %`, aucun impact sur l'économie Spools).

#### Répartition des 3 pools
| Pool (`pool_type`) | Fonctionnement | Règle / densité |
|---|---|---|
| **Permanent** *(20 stickers)* | Actif toute l'année (`design/stickers/collection-permanente.html`) ; chaque sticker est tiré indépendamment sur chaque cassette ouverte | Somme des taux = **10 %** / cassette (**~9,55 %** d'avoir ≥ 1 sticker/carte, soit **~1 sticker tous les 2 boosters**) |
| **Saisonnier** *(4 stickers)* | Actif uniquement quand `is_active = true` et dans la fenêtre `[starts_at, ends_at]` (`halloween`, `winter`, `summer`, `sakura`) | Inactifs hors saison ; taux propre (par défaut 2,5 %) activable par période |
| **Conditionnel** | Attribué automatiquement si la condition du tirage est remplie : `first_tape` (**actif**, tous les comptes), `day_one` (fenêtre Founder), `god_pull` (`god_pack`, **actif**), `certified` (inactif) + tampons mécaniques `UPGRADED was X`, `No. XXX/NNN`, `ERASED`. Placement de `first_tape` et `day_one` : §4.6, « Stickers de première cassette » | 100 % quand la condition est vérifiée |

#### Collection permanente — 20 stickers (Option A · densité 10 %/carte)
| Rareté (part du pool) | Stickers (`code`) | Taux individuel / carte |
|---|---|---|
| **Common** (5 · 54 %) | `rewind` (1,30 %), `price_tag` (1,20 %), `hifi` (1,05 %), `llama` (0,95 %), `rec` (0,90 %) | 0,90 % → 1,30 % |
| **Uncommon** (5 · 26 %) | `new_release` (0,65 %), `late_fee` (0,55 %), `loading` (0,50 %), `pixel_heart` (0,475 %), `cursor` (0,425 %) | 0,425 % → 0,65 % |
| **Rare** (4 · 13 %) | `staff_pick` (0,40 %), `viral_alert` (0,35 %), `deal_with_it` (0,30 %), `err_404` (0,25 %) | 0,25 % → 0,40 % |
| **Epic** (3 · 5,4 %) | `hologram` (0,22 %), `midnight_show` (0,18 %), `seen_it` (0,14 %) | 0,14 % → 0,22 % |
| **Legendary** (2 · 1,5 %) | `golden_spool` (0,09 %), `vip_member` (0,06 %) | 0,06 % → 0,09 % |
| **Mythic** (1 · 0,1 %) | `master_tape` (0,01 % ≈ 1 booster / 2 000) | 0,01 % |

#### Règle de tirage (multi-stickers)

- Chaque sticker éligible (pool permanent + pool saisonnier actif) est tiré **indépendamment** avec sa propre proba `drop_rate` → le **multi-sticker est natif**, pas besoin de règle « 1 ou 2 stickers ».
- **Sans remise** : un même sticker ne peut apparaître qu'une seule fois sur la même case.
- **Plafond : 3 stickers max par case, conditionnels compris** (hors tampons mécaniques `UPGRADED`, `No. XXX/NNN`, `ERASED`). Les conditionnels sont posés d'abord ; le tirage aléatoire remplit les places restantes *(précisé le 24/11/2026)*.
- Distribution attendue (pool permanent seul, λ = 10 %/carte) : P(0) ≈ 90,45 % · P(1) ≈ 9,1 % · P(2) ≈ 0,4 % (**1 carte sur ~240**) · P(3) ≈ 0,015 % (**1 carte sur ~6 500**) → avoir un sticker reste exceptionnel, le double/triple est un vrai événement.
- Les stickers **conditionnels** (`first_tape`, `day_one`, `god_pull`, `certified`) ne participent **jamais** au tirage aléatoire : ils sont posés à 100 % si la condition du tirage est remplie.
- Les stickers **suivent l'exemplaire** dans un échange et sont **perdus au recyclage**, comme une finition (§4.3). La feuille de recyclage le signale avant confirmation, nommément pour `first_tape` et `day_one`, qui ne reviennent jamais.

#### Stickers de première cassette (actés le 24/11/2026)

| | `first_tape` — First Tape | `day_one` — Day One |
|---|---|---|
| Qui | Tous les comptes, sans limite de date | Comptes créés pendant la fenêtre Founder (4 mois après le lancement) |
| Où | **1re cassette révélée** du tout premier booster du compte (= pack tuto n°1, §16.4) | **1re cassette révélée** du premier booster ouvert **hors tuto** (`tutorial_completed = true`, tuto fini ou passé) |
| Rôle | Support de la pause 3 du premier reveal guidé (§16.3) | Cadeau fondateur, découvert juste après le tuto (bulle unique, §16.6) |
| Visuel | Étiquette de cassette familiale écrite à la main (« My first tape! »), **date du tirage du joueur** écrite au feutre, case SP cochée. Papier mat (`matte`), **jamais d'or** : l'or reste à Day One. Planche : [`design/onboarding/tuto-premier-reveal.html`](../design/onboarding/tuto-premier-reveal.html), **piste A retenue le 24/11/2026** | Inchangé : noir et or, dorure à chaud (`gold_foil`) |

- « 1re cassette révélée » = la moins rare du booster, puisque la plus rare sort en dernier (§6.1). Le sticker est posé **après** le tri final des cassettes.
- Cas croisé : un compte de la fenêtre Founder qui passe le tuto avant d'ouvrir un pack reçoit les deux stickers sur la même cassette.
- Pas de sticker aléatoire sur la cassette qui porte `first_tape` : la leçon de la pause 3 reste lisible.

---

## 5. Séries numérotées événementielles

| Règle | Détail |
|---|---|
| Déclencheur | Événement manuel (partenariat créateur, anniversaire, collab marque) |
| Taille | 100 à 1000 exemplaires, numérotés #1/N à #N/N |
| Attribution | Au moment du tirage, séquentielle et atomique |
| Unicité | 1 seul exemplaire numéroté par compte et par série |
| Taux | Carte boostée x3 pendant l'event, 10-20% des drops recoivent un numéro |
| Après l'event | Carte reste en version standard, les numéros ne sont plus attribués |
| #1/N | Annoncé publiquement au moment du tirage. Badge permanent "Early Serial" pour les #1 à #10 |
| Anti-abus | 1 numéro par compte OAuth, plafond de boosters/jour pendant l'event, pas de marketplace V1 |

---

## 6. Le reveal & le Walkout

### 6.1 Reveal standard
Les 5 cartes sont révélées une par une, de gauche à droite. **La plus rare est toujours révélée en dernier.** Chaque carte joue son animation selon sa rareté (flash, particules, son).

### 6.2 Le Walkout (inspiré de FUT)
Quand une carte haute rareté est dans le pack, le reveal standard est interrompu par une cinématique :

| Seuil | Durée | Intensité |
|---|---|---|
| Legendary | 3-4s | Flash doré, silhouette, build-up |
| Mythic | 5-7s | Arc-en-ciel, particules explosives |
| Iconic | 8-10s | Flash blanc total, ralenti dramatique, son de foule |
| God Pack | 10-12s | Toutes les cartes en même temps |
| God Pack + Iconic | 15s+ | Cinématique ultime full screen |

Phases : interruption (flash + son coupé) → silhouette dorée face cachée, le Short joue en muet derrière → reveal avec le son qui démarre → écran récap avec partage.

### 6.3 Anti-lassitude
Premier Iconic = walkout non skippable. Ensuite skippable après 2s. Mode rapide déblocable dans les réglages.

### 6.4 Post-drop
Compteur "Tu es le 47ème joueur à posséder ce Short" · badge First Pull (10 premiers) · bouton "Partager ce moment" (image/video auto) · annonce globale pour les Iconic + Hall of Fame des derniers drops.

---

## 7. Échanges entre joueurs (1v1)

| Règle | Détail |
|---|---|
| Prérequis | Compte OAuth lié, rareté égale obligatoire, max 5 échanges/jour |
| Sécurité | Verrouillage des deux cartes dès la création de l'offre, transfert atomique |
| **Bonus d'échange** | **1 seul par jour et par compte** (anti-farming alts). Déclenché uniquement si la carte reçue est nouvelle dans la collection. Récompense : 50 Spools + 1 fragment de booster (5 fragments = 1 booster) |
| Wishlist | Chaque joueur déclare publiquement les cartes recherchées ; les autres peuvent proposer un échange ciblé |
| Mystery trade | Bouton "échange aveugle" : 1 carte de même rareté contre une carte aléatoire d'un autre joueur |
| Historique | La carte échangée porte "Échangé avec @Pseudo" (valeur sentimentale) |
| Parrainage d'échange | Premier échange d'un nouveau compte = bonus pour le parrain aussi |

**Pourquoi échanger plutôt que recycler** : l'échange préserve 100% de la valeur (1 carte = 1 carte). Le recyclage rend environ la moitié de ce qu'une carte a coûté en packs (§10.5) : un Legendary en double rend un demi-pack, mais s'échange contre un Legendary qui manque. + bonus quotidien + quêtes + complétion par archétype/créateur.

---

## 8. Curation & ajout de cartes au pool

### 8.1 Modèle hybride

| Type | Rythme | Reste dans le pool ? | Effet |
|---|---|---|---|
| **Core** | +20-50 cartes/semaine en continu (pipeline) | Oui, permanent | Fraîcheur constante |
| **Saison** | Toutes les 4-8 semaines | Non, retirée après (dispo par échange uniquement) | Rendez-vous, FOMO, valeur qui monte |
| **One-shot** (série numérotée) | Événement ponctuel | Non, stock fini | Urgence maximale, prestige |

### 8.2 Gros créateurs réservés aux collabs

Statut `reserved_collab` dans `curated_channels` dès le départ. Deux options :
- **Exclusion totale** du core pool (top créateurs FR/global) → reserved pour les événements majeurs
- **Quota 1 vidéo max** par créateur dans le core pool (créateurs moyens)

Une carte MrBeast dans le pool permanent = banale. Une série numérotée MrBeast #1/500 = événement.

### 8.3 Proposition + vote communautaire

| Règle | Détail |
|---|---|
| Qui propose | Compte OAuth lié, max 3/jour |
| Vérifs auto | Pas déjà au catalogue, pas blacklisté, HEAD 9:16 = 200 OK |
| Vote | Tous les comptes OAuth, 1 vote/Short, seuil ~50 votes en 7 jours |
| Anti-abus vote | Compte doit avoir 1 échange ou 1 booster ouvert minimum |
| Validation finale | Jury IA après le seuil de votes |
| Récompense proposeur | 1 booster + 100 Spools + badge "Découvreur" + mention permanente `PROPOSÉ PAR @Pseudo` (J-card verso + label frontal) |

---

## 9. Boucle de rétention

```
Ouvrir l'app le matin → 3 boosters prêts + quêtes reset
  → ouvrir (dopamine du drop, walkout)
  → après un refresh : Tape Report, tes cartes montées ou effacées (§19)
  → valider les quêtes quotidiennes
  → wishlist / échanges proposés / votes communautaires
  → fermer → notif push dans 4h → revenir
```

+ Quêtes hebdo, event en cours, Hall of Fame des gros drops communautaires.

Collections moteurs : par archétype (9 barres) · par créateur · par rareté · set saisonnier (récompense = case cosmétique exclusive) · Lost Media (badge Archivist, §19.3) · #1 des séries numérotées.

---

## 10. Économie macro — sources & sinks de Spools (bouts de bobine)

> **Identité de la monnaie (actée le 23/11/2026) :** la monnaie s'appelle **Spools** dans l'app (en français : **bouts de bobine**, anciennement « Shards »). Au recyclage, les bobines et la bande magnétique sont arrachées de la cassette et récoltées en Spools. Les clés techniques backend/API (`shards*`) sont conservées inchangées.

### 10.1 Principes directeurs
- **F2P éthique** : un joueur gratuit actif progresse sans payer. Les Spools accélèrent / ciblent, ne sont jamais obligatoires.
- **Le gratuit reste le moteur** : 1 booster/4h (max 3) non monétisé.
- **Anti-inflation** : les sinks cosmétiques (hors gameplay) absorbent la masse de Spools.
- **Recycler ne fabrique jamais de Spools** : recycler un pack entier rend environ la moitié de son prix, toujours moins de 100 % (§10.5). C'est ce qui permet de laisser l'achat de packs sans plafond.

### 10.2 Sources de Spools

| Source | Montant | Fréquence |
|---|---|---|
| Recyclage de cartes | 5 (Common) → 1 250 (Iconic), barème §10.5, × finition (§4.3), × 2,5 Lost Media | À volonté |
| Quêtes quotidiennes | 150/jour (3 × 50), + 50 si les 3 sont encaissées le même jour | Reset minuit |
| Quêtes hebdomadaires | ~300 (3 × 100), + 1 pack si les 3 sont finies (§20.3) | Reset lundi |
| Bonus d'échange | 50 Spools + 1 fragment | 1/jour max (si carte nouvelle) |
| Soumission Short validée | 100 Spools + 1 booster | 3 soumissions/jour max |
| Succès (achievements) | 50-500 one-time, liste §20.5 | Permanent |
| Login streak | +50/jour, bonus 200 au 7ème jour | Quotidien |
| 1er visionnage d'une cassette | +5 Spools, cap 20/jour | À volonté |
| Battle pass saisonnier (gratuit) | Spools + boosters à certains paliers | Par saison |
| Duels gagnés (V2) | Mise + bonus | Par duel |

### 10.3 Sinks de Spools

| Sink | Prix | Type |
|---|---|---|
| Booster Global | 250, sans plafond d'achat (§10.5) | Progression (confort) |
| Booster Thématique | 320 | Progression (ciblage) |
| Reroll de quête quotidienne | 20 (1/jour max) | Confort |
| Slot de vitrine +1 (6 de base → max 8) | 500 | Cosmétique/prestige, one-time |
| Cosmétiques d'avatar (hub) / de case | 500-3000 | **Sink fort cosmétique** |
| Mise en avant d'offre d'échange | 50 | Social |
| Booster "Lucky" (garantit 1 Rare+) | 400 | Confort — à discuter, jamais pay-to-win |

### 10.4 Bilan (modèle du 30/11/2026)

Simulé jour par jour sur un an dans [`design/economy/econModel.js`](../design/economy/econModel.js) (page interactive : `design/economy/economie.html`). Le joueur recycle tous ses doublons, dépense ses Spools en packs, et met de côté la moitié de ses Spools pour un craft dès qu'il possède la moitié d'une rareté.

| Profil | J30 : packs/jour (dont achetés) | J365 : packs/jour (dont achetés) | Spools/jour à J365 (dont recyclage) | Collection à 1 an |
|---|---|---|---|---|
| Occasionnel (5 jours sur 7, 3 packs gratuits) | 3,0 (0,8) | 3,2 (1,0) | 419 (269) | 54 % |
| Actif (tous les jours, 5 packs gratuits) | 7,3 (2,2) | 8,5 (3,4) | 1 314 (986) | 84 % |
| Acharné (6 packs gratuits) | 9,3 (2,9) | 10,9 (4,4) | 1 690 (1 298) | 88 % |

- Aucun profil ne part en boucle. Un joueur qui ne crafte jamais achète jusqu'à 7 packs/jour (actif) ou 9 (acharné), puis se stabilise.
- **En fin de partie, le recyclage fait l'essentiel des revenus** (≈ 75 % à J365). Accepté le 30/11 : un joueur qui accumule beaucoup de Spools en profite.
- Hypothèses : catalogue de 5 000 cartes réparti comme l'annexe A, +35 par semaine. Ne sont pas modélisés : packs thématiques, booster Lucky, cosmétiques, montées de rareté. Montants à recalibrer en Phase 0 avec les vraies données, en gardant §10.5.

### 10.5 Barème de recyclage et règles (actés le 30/11/2026)

1. **Règle de base : recycler un pack entier rend environ la moitié de son prix** (127 Spools pour 250, soit 51 %), finitions et God Packs compris. Elle doit **toujours rester sous 100 %** : au-dessus, acheter un pack et tout recycler rapporte des Spools, et l'économie boucle. Toute nouvelle valeur de recyclage, de finition ou de source se vérifie dans le modèle avant d'être actée.
2. **Barème d'une copie en finition Standard** :

| Rareté | Spools par copie | Copies pour 1 pack (250) |
|---|---|---|
| Common | 5 | 50 |
| Uncommon | 10 | 25 |
| Rare | 25 | 10 |
| Epic | 50 | 5 |
| Legendary | 125 | 2 |
| Mythic | 500 | ½ (1 copie = 2 packs) |
| Iconic | 1 250 | ⅕ (1 copie = 5 packs) |

   Chaque rareté fournit entre 10 et 20 % de ce que rend un pack. Les multiplicateurs de finition (§4.3) et le ×2,5 des Lost Media (§19.3) s'appliquent par-dessus, inchangés.
3. **La routine du jour paie un pack, pile** : 3 quêtes × 50 + bonus de 50 quand les 3 sont encaissées le même jour + connexion 50 = 250 Spools. Le joueur choisit : le pack tout de suite, ou mettre de côté pour un craft.
4. **Pas de plafond d'achat de packs en Spools** (décision du 30/11). Les achats ne s'emballent pas : chaque pack acheté ne rend que f × d de son prix (f = 51 %, d = part de doublons), donc le nombre de packs achetés par jour converge vers `(S + G × 250 × f × d) / (250 × (1 − f × d))`, S étant les Spools gagnés hors recyclage et G les packs gratuits du jour.
5. **Recycler la dernière copie d'une carte reste permis** : avec f < 1, c'est une perte, pas une combine. Les quêtes ne le demandent jamais (§20.1).
6. **Craft** (§18.2) : 20 × la valeur de recyclage, soit Rare 500, Epic 1 000, Legendary 2 500 (2, 4 et 10 jours de routine).

---

## 11. Hub social « Le Videoclub » — décision de découpage

| Version | Contenu | Complexité |
|---|---|---|
| **V1 — asynchrone** ✅ | Avatars présents mais statiques (idle), présence ("en ligne dans les 5 dernières min"), profils, vitrines, Hall of Fame mural, offres d'échange visibles, salles par archétype. Appels REST au backend (`GET /hub/presence`, `GET /hub/offers`...). Rendu 2D simple. | 🟢 Raisonnable |
| **V2 — temps réel** | Déplacements synchronisés des avatars, WebSocket, chat rapide (phrases prédéfinies). | 🔴 Lourd — à faire quand le canal temps réel existera |

- L'avatar porte les **cosmétiques d'avatar** (sink Spools 500-3000) + sa carte vitrine en bandoulière.
- Interactions V1 : approcher un avatar → profil → vitrine 3D → proposer échange. Emotes. Pas de chat libre (modération).
- Contraintes mobile : max ~20 avatars affichés, virtualisation, `100dvh`.
- Débloqué après le tutoriel.

---

## 12. PvP / Duels — concept acté pour la V2

Hors périmètre V1 (voir SPEC_V1 §1.3), mais le concept est défini :

| Mécanique | Description |
|---|---|
| **Higher/Lower (core)** | Duel asynchrone 3 rounds. Chacun choisit 3 cassettes. On devine qui a le plus de vues/likes/engagement. 2/3 rounds = victoire. Le gagnant d'un round choisit le critère du suivant. |
| **Variantes** | Poker (mise montante, fold) · Devine la chute (Short tronqué à 70%) · Shazam du Short (reconnaissance éclair) · Thème battle (archétypes avec avantages cycliques) · Combo thème (3 rounds même archétype = bonus x2) |
| **Pari communautaire** | "Viral ou flop" : prédire si un Short récent dépassera 1M vues en 7j. "Rising" hebdo : prédiction du nombre de vues à J+7, pot commun. |
| **Tournoi hebdo** | Bracket 8 joueurs, duels asynchrones 24h, vainqueur = case "Champion" exclusive + Spools + Hall of Fame. |
| **Spectateur** | Parier sur les duels des autres joueurs. |
| **Récompenses** | Spools (mise), XP, badges Dueliste, cosmétiques de case, classement hebdo (pas de leaderboard global permanent). |

**Principe** : le duel valorise la collection (les hautes raretés ont statistiquement plus de vues) ET la culture Shorts du joueur. La case porte le skin de duel (prestige visible avant le match).

---

## 13. XP, niveaux de compte & battle pass saisonnier (proposition détaillée — en attente de validation)

### 13.1 Sources d'XP
| Action | XP |
|---|---|
| Ouvrir un booster | +20 |
| Tirer une carte nouvelle (pas un doublon) | +10 |
| Recycler un doublon | +5 |
| Visionner une cassette (1ère fois) | +5 |
| Quête quotidienne validée | +25 |
| Login du jour | +10 |
| Vote sur une proposition | +2 (cap 10 votes/jour = 20 XP max) |
| Échange validé | +30 |
| Soumission Short validée | +50 |
| Duel gagné (V2) | +40 |
| Login streak x7 | +100 bonus |

**Règle** : la même XP fait avancer le **niveau de compte** ET le **battle pass** (une seule barre, deux récompenses).

### 13.2 Courbe de niveaux
- Formule : XP pour passer du niveau N au N+1 = `100 × N`. Niveau max = 100.
- Rangs tous les 10 niveaux (Novice de la cassette → … → Icône de MemeMasters).
- Rythme visé : ~200 XP/jour pour un joueur actif → niveau up tous les 1-2 jours au début.

### 13.3 Récompenses de palier & déblocages
- Chaque niveau : Spools = `20 × niveau`. Tous les 5 niveaux : grosse récompense (cosmétique ou booster).
- Déblocages : niv. 3 quêtes hebdo · niv. 5 +1 slot vitrine · niv. 8 accès au Videoclub (hub) · niv. 10 reroll de quête · niv. 15 échanges 6/jour · niv. 20 soumission de Short · niv. 25 booster Lucky · niv. 30 reroll gratuit · niv. 40 +1 slot vitrine (8 max) · niv. 50 aura dorée · niv. 100 titre ultime + cosmétique "Icône".

### 13.4 Battle pass saisonnier
- Durée 6-8 semaines, 50 paliers, même XP que les niveaux.
- **Track gratuit** : Spools, boosters, fragments, badge de saison.
- **Track premium (~9,99€)** : cosmétiques exclusifs de la saison uniquement (skin d'avatar, skin de case, emote, titre). **Jamais d'avantage gameplay** (pas de meilleures chances de drop).
- Chaque saison = un thème (Saison 1 "Rétro 80s", Saison 2 "Halloween"...). Cosmétiques premium ne reviennent pas → FOMO.
- Anti-abus : **l'XP ne s'achète pas**.

---

## 14. Sujets restant à définir (backlog game design)

| Priorité | Sujet | Statut |
|---|---|---|
| 🔴 P0 | Onboarding / tutoriel | ✅ v2 actée le 24/11 — section 16 (storyboard du premier reveal + brief d'intégration Antigravity) ; écrans des étapes 3 et 4 conçus et intégrés par Antigravity |
| 🔴 P0 | Économie macro (sources/sinks de Spools) | ✅ Revue le 30/11 avec un modèle chiffré — §10.4-10.5, brief d'intégration Antigravity (`design/economy/`) |
| 🟠 P1 | Recycler les doublons en une fois (garder la meilleure copie) | ⏳ À concevoir : à 5 Spools la Common, recycler une cassette à la fois devient fastidieux |
| 🟠 P1 | XP + paliers de niveau + battle pass saisonnier | 📝 Proposé en détail — section 13, en attente de validation |
| 🟠 P1 | Quêtes (catalogue, tirage, récompenses) et succès / badges | 📝 Proposé le 25/11 — section 20, en attente de validation |
| 🟠 P1 | Le "play" de la cassette comme récompense (+5 Spools au 1er visionnage, cap 20/j) | ⏳ À valider (chiffres proposés en §10.2) |
| 🟡 P2 | Hub social asynchrone (V1) | ✅ Décision actée — section 11, à implémenter |
| 🟡 P2 | Endgame prestige (7 Iconic, Lost Media, #1 des séries) | ⏳ À traiter — chiffres de complétion actés (Annexe A) ; Lost Media et badge Archivist cadrés (§19.3) |
| 🟠 P1 | Montées de rareté et Lost Media : notification, Tape Report, animations | ✅ Acté le 24/11 — section 19 (planche + brief d'intégration Antigravity) ; règle de conservation des données YouTube à confirmer (juriste) |
| 🟢 P3 | Monétisation éthique (cosmétique uniquement, jamais pay-to-win) | ✅ Rails actés — section 17 (revue juriste requise avant toute transaction en argent réel) |
| 🟢 P3 | QoL & accessibilité (mode rapide walkout, réduction mouvement, mode sombre) | ⏳ À cadrer |
| 🟢 P3 | Modération & sécurité (signalement, ban spam, pas de chat libre) | ⏳ À cadrer |
| 🟢 P3 | Identité & ton (lore VHS/camcorder, nom définitif, mascotte) | ⏳ À cadrer |
| 🟢 P3 | Métriques de rétention cibles (D1 60%, D7 30%, D30 15%, 2.5 sessions/jour) | ⏳ À définir |
| 🟠 P1 | Bibliothèque publique (toutes les cassettes visionnables, contenu jamais payant) | ✅ Cadré — section 18.1 |
| 🟠 P1 | Craft de cassettes en Spools (sink ciblé Rare→Legendary) | ✅ Cadré — section 18.2 |
| 🟡 P2 | Partage de cassette (rendu case/stickers + deep link) comme vecteur viral | ✅ Cadré — section 18.3 |

---

## 15. Règles transversales actées

1. **100% Short originaux** — jamais de réact, compilation, repost. Rejet systématique par le jury IA.
2. **1 archétype + max 1 tag** par carte.
3. **Recycler un cosmétique = perdu définitivement** (mais plus de Spools).
4. **Bonus d'échange = 1/jour max**, déclenché uniquement sur une carte nouvelle en collection.
5. **La plus rare d'un booster est toujours révélée en dernier.**
6. **Une carte ne rétrograde jamais** (rareté évolutive à la hausse uniquement).
7. **Jamais de drop massif non annoncé** qui tuerait la valeur des cartes existantes.
8. **PvP = V2**, le concept est défini mais pas implémenté en V1.
9. **Hub social = V1 asynchrone** (avatars statiques, REST), V2 temps réel (WebSocket). Pas de chat libre, phrases prédéfinies uniquement.
10. **L'économie est F2P éthique** : les Spools ne sont jamais obligatoires, les sinks cosmétiques absorbent l'inflation.
11. **Une Lost Media est définitive** et ne garde aucune donnée YouTube (§19.3).

---

## 16. Onboarding J0 (tutoriel) — v2, décisions actées

> v1 cadrée le 23/11/2026 (SPEC_V1 §3.1 + wireframe `/tutorial`). **v2 actée le 24/11/2026** : premier reveal guidé en 3 pauses puis lecture de cette même cassette, sticker `first_tape`, pack n°2 à thème au choix avec une Epic garantie, recyclage sorti du parcours guidé, étape caddy. Storyboard et sticker : [`design/onboarding/tuto-premier-reveal.html`](../design/onboarding/tuto-premier-reveal.html). Brief d'intégration : [`design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md`](../design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md).

### 16.1 Principe

Le tuto n'enseigne que ce qui sert dans les 3 premières minutes et ce qui fait revenir demain : **ouvrir → être bluffé → posséder → en vouloir plus → revenir**. Le reste se découvre quand ça arrive (§16.6).

**Pourquoi le recyclage sort du parcours guidé (v1 → v2) :** avec un catalogue de 3 000 à 5 000 cartes, un joueur a environ 5 % de chances d'avoir un doublon naturel dans ses 25 premières cartes ; le premier vrai doublon arrive vers J2-J4. Le doublon forcé de la v1 enseignait un geste trois jours avant qu'il serve, créait une déception dans le 2e pack, rapportait +10 Spools face à un pack à 250, et apprenait à détruire avant d'apprendre à échanger (§7).

### 16.2 Parcours — 4 étapes, plein écran, tab bar cachée

| Étape | Action guidée | Ce que le joueur apprend | Effet |
|---|---|---|---|
| 0 · `/welcome` | « OPEN MY FIRST PACK » → `POST /api/auth/guest` · « I already have an account » → OAuth → HOME direct si `tutorial_completed` | 7 raretés, dont 3 cachées | Compte invité, `bonus_boosters = 5` |
| 1 · « Your first tape » | Ouvrir le pack tuto n°1 (§16.4). Sa 1re cassette est révélée en mode guidé, puis lue : OPEN CASE → PLAY SHORT → EJECT (§16.3) | Lire un reveal (cassette = rareté, case = finition, puis stickers) ; lire un Short, qui est un vrai Short ; la plus rare sort en dernier | `first_tape` sur la 1re cassette ; +5 Spools au 1er visionnage (§10.2) |
| 2 · « Reveal the rest » | Révéler les cassettes 2 à 5 au rythme normal | La promesse de la pause 2 est tenue : la Rare Foil sort en dernier | 5 cassettes au total |
| 3 · « Pick your pack » | Choisir un caddy à thème parmi les 9 et l'ouvrir (pack tuto n°2, §16.5) | Les 9 archétypes | 1 Epic garantie |
| 4 · « Shelve it » | Voir ses 10 cassettes rangées dans le caddy (compartiments, emplacements vides en pointillé) ; compte à rebours de la prochaine recharge ; demande de notifications ; compte proposé (« Claim your collector number » / « Later ») | Ce qui manque, et quand revenir | `POST /api/auth/tutorial/complete` → HOME |

- **Durée cible : ≤ 3 min 30** jusqu'à HOME, visionnage du Short compris ; ≤ 45 s par étape hors étape 1.
- **SKIP** (à chaque étape, pauses du reveal guidé comprises) : termine tout le tuto, marque `tutorial_completed = true`, et **les packs bonus restants sont conservés**, consommés en priorité (bonus avant recharges avant Spools).
- **Packs bonus n°3 à 5** : libres après le tuto, tirages standard §3.3–3.5 (pity actif, God Pack possible). Le premier booster ouvert hors tuto porte `day_one` si le compte est dans la fenêtre Founder (§4.6).
- **À la sortie sur HOME** : packs offerts restants, quêtes du jour et jauge de recharge 4h visibles.

### 16.3 Premier reveal guidé et première lecture (cassette 1 du pack n°1)

La plus rare sort en dernier, donc la 1re cassette révélée est une Common en case Standard. Elle s'arrête trois fois, une par étape du reveal (Cassette → Case → Stickers). Chaque pause attend un tap.

| Pause | 3D | Calque | Bulle |
|---|---|---|---|
| 1 · Cassette | Cassette nue, case cachée | Bande des 7 coques, comme au welcome : C, U, R, E visibles, trois « ? ». Celle du joueur est entourée | « Shell color = rarity. Seven levels. This one: Common. » |
| 2 · Case | **Défilé de cases** vides autour de la cassette : Standard, Foil, Prisma, Gold, plus une silhouette sombre « ? » (Glitch). Elles ralentissent et s'écartent, puis la vraie case (Standard) se referme | Ligne des 4 finitions avec la rareté minimale de chacune (§4.1), Standard allumée | « The case is the finish. Some are rare. » puis « Standard. Shiny cases start at Rare. » |
| 3 · Stickers | `first_tape` se plaque. Deux emplacements vides en pointillé apparaissent sur la case. Puis une **frise** de stickers défile, groupée par collection active (Permanent, Founder pendant sa fenêtre, saisonnière si elle tourne) : quelques communs visibles, les rares en silhouette, une pastille de rareté sous chacun | « STICKERS 1/3 » | « Stickers come last. This one marks your first tape. » puis « Up to 3 per case. Sets and rarities vary. » |

**Puis la lecture, sur la même cassette.** Une fois les trois étapes du reveal montrées, le joueur apprend à regarder sa cassette avec les vrais boutons de l'écran d'ouverture. Pas de nouvel arrêt de la 3D : un projecteur sur le bouton attendu.

| Geste | Bouton | Bulle |
|---|---|---|
| Sortir la cassette de sa case | OPEN CASE | « Open the case. » |
| Lancer le Short dans le caméscope | PLAY SHORT | « Press play. It's a real Short. » |
| Si le navigateur bloque le son | Haut-parleur | « Tap for sound. » |
| Revenir au pack, après une boucle complète du Short ou 15 s | EJECT | « Eject when you're done. Four tapes left. » |

- Le +5 Spools du premier visionnage s'affiche pendant la lecture (§10.2).
- FLIP BACK, LID et DISPLAY restent actifs mais ne sont pas enseignés : ils se découvrent.

- **Étape 2, cassettes 2 à 5** : après EJECT, une bulle sur REVEAL CASE 2/5 : « Four to go. The rarest is last. » Les cassettes 2 à 4 passent au rythme normal, sans pause ni bulle.
- **Cassette 5 (Rare Foil)** : une bulle pendant la fermeture de la case, sans pause : « Told you: Foil. » La promesse de la pause 2 est tenue.
- **Restent cachés** : coques Legendary, Mythic, Iconic ; case Glitch ; finitions saisonnières ; dessins des stickers rares.
- Le mode guidé ne joue qu'**une fois par compte**.

### 16.4 Pack tutoriel n°1 — scripté

- Composition fixe : **2 Common + 2 Uncommon + 1 Rare garantie Foil**, révélées en rareté croissante.
- La 1re cassette révélée porte `first_tape` et aucun sticker aléatoire. Les cassettes 2 à 5 suivent le tirage de stickers normal.
- **Pas de God Pack.** Pas de walkout possible (pas de Legendary).

### 16.5 Pack tutoriel n°2 — à thème, au choix

- Le joueur choisit parmi les **9 caddies thématiques** (coloris validés le 23/11, [`design/packs/`](../design/packs/CONSIGNES_PACKS.md)). Le pack est gratuit : il consomme un des 5 packs bonus.
- **1 emplacement Epic garanti** (Epic exactement, pas « Epic ou mieux »). Les 4 autres suivent les probabilités standard §3.3 sur l'archétype choisi, donc Legendary et au-delà restent du pur hasard. La plus rare sort toujours en dernier.
- **Pas de God Pack.** Les compteurs de pity se mettent à jour normalement.
- **Pourquoi :** le pic du parcours guidé v1 était une Rare Foil ; environ 7 joueurs sur 10 finissaient le guidage sans voir d'Epic. Une Epic garantie donne un « Ah ouais ! » à tout le monde sans dévaluer les Legendary.
- Le doublon garanti de la v1 est abandonné.

### 16.6 Ce qui se découvre après le tuto

Une bulle, **une seule fois par compte**, jamais pendant un walkout :

| Déclencheur | Bulle |
|---|---|
| Premier booster hors tuto d'un compte Founder (`day_one`) | « Day One: only the first players get this one. » |
| Premier doublon naturel (×2) | « Got it twice? Recycle the spare or swap it. » |
| Solde ≥ 250 Spools pour la première fois | « 250 Spools: enough for a pack. » |

- La première montée de rareté (Early Pull) s'explique par sa notification (§3.2bis). Le premier walkout s'explique par son bouton de partage (§6.4).
- **Jamais expliqués d'avance** : pity, God Pack, Lost Media, séries numérotées. Ce sont des surprises.

### 16.7 Règles transversales

1. **Walkout pendant le tuto** : seuil standard (Legendary+, §6.2), skip disponible **immédiatement** (contre 2 s après le tuto, §6.3). Seul le pack n°2 peut en déclencher un.
2. **Notifications push** : permission demandée **une seule fois, à l'étape 4**, jamais au welcome, avec le compte à rebours de la prochaine recharge. Réglable ensuite dans Réglages.
3. **Compte** : invité par défaut ; création proposée à l'étape 4, depuis ME, et sur tout écran verrouillé (SWAP, votes/propositions CLUB). Promotion invité → OAuth **sans perte de collection** (SPEC_V1 §5.1). Parrainage récompensé seulement après tuto + OAuth (SPEC_V1 §4.4).
4. **Compte existant** (`tutorial_completed = true`) : pas de tuto, arrivée directe sur HOME.
5. **La jauge de recharge 4h tourne pendant le tuto** (cap 3).
6. **Copy** : anglais, ton VHS/camcorder, ≤ 12 mots par bulle, une seule action par écran, cibles tactiles 44 px min, `100dvh` (docs_03). Ouvrir un pack se dit **OPEN**, jamais EJECT (réservé au caméscope). La monnaie s'appelle **Spools**.
7. **Métriques** : funnel welcome → étape 1 (dont pauses 1, 2, 3 et les 3 gestes de lecture) → 2 → 3 → 4 → HOME ; taux de SKIP par étape et par pause ; archétype choisi à l'étape 3 ; taux de création de compte et d'opt-in push à J0.

---

## 17. Monétisation — rails actés (V1 100 % gratuite, V2+ sous conditions)

> Consigné le 23/11/2026 après recherche (positionnement de WikiMasters, ToS YouTube/API, régulation FR/UE des objets aléatoires payants). **À faire valider par un juriste avant toute mise en paiement.** La V1 reste 100 % gratuite (SPEC_V1 §1.3, docs_01 §3) : aucun achat en argent réel, boutique en Spools uniquement. La bibliothèque (§18.1) garantit qu'aucun Short n'est jamais payant : on ne vend que l'objet de collection (cassette + case + stickers).

### 17.1 Leviers monétisables en V2+

| Levier | Pourquoi c'est sûr | Exemples concrets |
|---|---|---|
| **Cosmétiques purs** | Biens virtuels sans aucun contenu tiers | Skins de case, d'avatar, emotes, titres, cadres de vitrine (§4.4–4.5, §10.3) |
| **Battle pass « Video Club Pass », track premium cosmétique-only** | Achat direct (pas de hasard), jamais d'avantage de drop | §13.4 — le prix en € est recevable en V2 car il n'achète ni contenu ni hasard |
| **Sponsoring / séries numérotées de marque** | Contenu licencié par la marque, zéro Short tiers | §5 ; SPEC_V1 §1.3 anticipe déjà les opérations sponsorisées |
| **Programme créateurs (opt-in)** | Licence contractuelle + exposition en échange | Flag `opt_in_commercial` sur `curated_channels` ; rev-share optionnel ; les gros créateurs restent `reserved_collab` pour des collabs payantes (§8.2) |
| **Pub web non intrusive** | Hors du player embed, règles YouTube respectées | Bannières hors iframe, jamais de superposition |

### 17.2 Ce qui est bloqué ou à risque (ne pas franchir sans avis juridique)

1. **Vendre des boosters / cartes contre de l'argent réel.** Trois verrous : (a) ToS YouTube API — « API Clients must not charge users to watch content in an embedded YouTube player » et interdiction de « sell […] any portion of YouTube audiovisual content » ; (b) droit à l'image des créateurs sur l'exploitation commerciale de leur vidéo/miniature (résolu par le programme opt-in de §17.1, pas autrement) ; (c) régulation des loot boxes payantes — label PEGI « Inclut des objets aléatoires payants », guidelines UE 2021 (probabilités affichées avant achat), guidelines DSA art. 28 (oct. 2025, mineurs), Digital Fairness Act européen en cours, et en France la qualification de jeu d'argent (ANJ) si les objets ont une valeur monétaire. Si l'on y revient un jour : monnaie **non convertible**, aucune revente, probabilités publiées (§3.3 le fait déjà), public 16+.
2. **Cash-out ou revente de la monnaie virtuelle contre de l'argent réel.** Fait basculer dans les **JONUM** (loi SREN 2024) puis potentiellement dans le jeu d'argent. Règle absolue : **la monnaie ne sort jamais du jeu**.
3. **Dépendance plateforme YouTube.** Embeds officiels uniquement, aucun réhébergement (docs_01). Le jeu doit se dégrader proprement si YouTube modifie ses ToS.

### 17.3 Conditions de viabilité (critères go/no-go)

- La V1 doit tenir ses cibles de rétention (§14, métriques) : la monétisation **amplifie** la rétention, elle ne la crée pas. Si D1 < 40 %, aucun modèle ne sauve le projet.
- Le **programme créateurs opt-in** se lance dès la V1 (gratuit) pour sécuriser le droit à l'image avant la V2.
- **Revue juridique obligatoire** avant la première transaction en argent réel (ToS YouTube, droit à l'image, ANJ/JONUM, DSA mineurs, PEGI).
- Taille réaliste du marché : WikiMasters prouve que le TCG sur contenu curaté francophone marche (lancé mars 2026, 200-330k joueurs/jour au pic, monnaie réelle + abonnement Pro ~7 €/mois) — mais leur assise légale est la licence CC BY-SA de Wikipédia, que nous n'avons pas. Notre ARPU sera plus faible (pas de pay-to-win, pas de hasard payant) : viser un **revenu de niche solide** (cosmétiques + sponsoring + pass), pas un licorne. Coûts self-hostés maîtrisés = seuil de rentabilité atteint plus tôt.

---

## 18. Bibliothèque, craft & partage de cassette — décisions actées

> Cadré le 23/11/2026. Trois décisions liées : (1) tout le catalogue est visionnable gratuitement, (2) craft ciblé en Spools, (3) le partage se fait par la cassette (flex), pas par un lien nu. L'écran de bibliothèque, le flow de partage et les endpoints associés sont à spécifier côté UX/front/backend.

### 18.1 Bibliothèque publique — aucun contenu payant, jamais

- Nouvel écran **Bibliothèque** : toutes les cartes `active` du catalogue, possédées ou non, avec recherche et filtres (miroir du caddy).
- **Le Short de chaque carte est visionnable gratuitement**, même sans posséder la cassette (embed officiel YouTube, muet auto, contraintes docs_03).
- Lire dans la bibliothèque ne rapporte **ni Spools ni XP** : les récompenses de visionnage (+5 Spools §10.2, +5 XP §13.1) ne s'appliquent qu'aux cassettes **possédées**.
- Conséquence juridique actée : on ne vend jamais l'accès au contenu vidéo, seulement l'**objet de collection** (cassette + case + stickers + numéro de série). Position la plus sûre vs ToS YouTube et §17.2.
- La bibliothèque alimente la wishlist (§7) et le craft (§18.2) : la cible est visible avant d'être possédée.
- Une Lost Media y reste sous forme de fiche `ERASED`, sans titre ni vidéo, avec son compteur de copies (§19.3).

### 18.2 Craft de cassettes en Spools (sink ciblé)

- Craftable : cartes du catalogue actif, rareté **Rare → Legendary**. **Jamais Mythic ni Iconic** (préserve le pity §3.5, le walkout §6 et le prestige), jamais de carte d'événement/numérotée.
- **Invariant absolu : `craft_cost > recycle_value`** de la carte craftée (finition standard, sans holo) → aucune boucle infinie de Spools.
- Formule : `craft_cost = 20 × recycle_base` → Rare **500**, Epic **1 000**, Legendary **2 500** Spools (barème §10.5 : 25/50/125 ; revu le 30/11/2026, à recalibrer en Phase 0).
- La carte craftée : rareté = catalogue actuel, finition **standard uniquement**, pas de sticker Early Pull, pas de numéro de série, historique « crafted ».
- **Plafond : 1 craft/jour/compte** (invité ou OAuth). Le craft compte comme obtention pour la collection et l'XP de « carte nouvelle » (§13.1), mais **ne touche pas aux compteurs de pity** (ce n'est pas un tirage).

### 18.3 Partager une cassette (le flex) à la place du lien

- « Envoyer une cassette » = partage du **rendu de ta carte** : PNG 9:16 story / 16:9 (pipeline `export.png` étendu à la carte seule) montrant l'étui + la **case avec finitions et stickers** + « de la collection de @pseudo » + deep link ; option courte vidéo (reveal de la case, §6.4).
- Le destinataire peut **regarder le Short gratuitement** (page publique / bibliothèque §18.1), avec CTA « tire des packs pour l'obtenir » et la carte mise en évidence dans sa wishlist.
- **Aucun transfert de propriété** : partager ne donne pas la carte. Le seul transfert de propriété reste l'échange 1v1 (§7).
- Si le destinataire crée un compte via ce lien de cassette → parrainage crédité selon SPEC_V1 §4.4 (après tuto + OAuth).
- C'est le vecteur viral principal : la valeur sociale des cosmétiques de case vient de cette visibilité.

---

## 19. Changements de cassette : montées de rareté et Lost Media — décisions actées

> Acté le 24/11/2026. Deux événements changent une cassette après son tirage : sa rareté monte (§3.2), ou son Short disparaît de YouTube (Lost Media). Le refresh du catalogue les détecte, une notification les annonce, et une séquence animée les joue : le **Tape Report**. Planche : [`design/tape-report/tape-report.html`](../design/tape-report/tape-report.html). Brief d'intégration : [`design/tape-report/PROMPT_ANTIGRAVITY_TAPE_REPORT.md`](../design/tape-report/PROMPT_ANTIGRAVITY_TAPE_REPORT.md).

### 19.1 Le refresh du catalogue

- Il met à jour vues et likes, recalcule le Score de Culte (§3.2) et vérifie que chaque Short est encore en ligne (docs_02 §3).
- **Au lancement, Thibaut le déclenche à la main**, sans jour fixe. Il pourra être planifié plus tard.
- **Chaque refresh qui change des cartes déclenche un Tape Report** pour leurs propriétaires.
- Il doit tourner **au moins tous les 30 jours** : au-delà, les données YouTube stockées ne peuvent plus être conservées sans être rafraîchies (§19.3).

### 19.2 Montée de rareté

- Règles inchangées (§3.2, §3.2bis) : la rareté monte au catalogue et sur tous les exemplaires. Le tampon `UPGRADED — was X` va sur chaque exemplaire dont `rarity_at_pull` est inférieure à la nouvelle rareté ; un exemplaire déjà tamponné garde son « was X ».
- Une carte peut monter de plusieurs niveaux en un refresh.
- La valeur de recyclage suit la nouvelle rareté. L'animation ne l'affiche pas.
- Les **offres d'échange ouvertes** qui contiennent la carte sont annulées (la règle de rareté égale du §7 ne tient plus), et les deux joueurs sont prévenus.

### 19.3 Lost Media

**Déclencheur.** Le Short est supprimé, passé en privé, ou sa chaîne est fermée.
- 1er refresh en échec : la carte est **suspendue**. Elle sort des tirages ; rien ne change pour ceux qui l'ont (s'ils la lisent, le caméscope affiche `NO SIGNAL`).
- Échec suivant, constaté **au moins 7 jours après le premier** : elle devient **Lost Media**. Un refresh plus rapproché ne compte pas, pour qu'une vidéo passée en privé quelques jours ne soit pas perdue. Si la vidéo est revenue entre-temps, la carte retourne dans le pool et rien ne s'est passé.
- Une vidéo bloquée dans certains pays ou dont l'intégration est désactivée n'est pas une Lost Media : c'est un sujet de curation.
- **Définitif** : si la vidéo revient plus tard, la carte reste Lost Media.
- Une carte suspendue ou Lost Media ne monte plus.

**Elle perd toutes ses données YouTube, dès le passage en Lost Media.** Les règles de l'API YouTube limitent à 30 jours la conservation des données venues de YouTube (titre, miniature, nom de chaîne, vues, likes) : passé ce délai, il faut les rafraîchir ou les effacer, ce qui est impossible pour une vidéo supprimée. La carte aux « métadonnées figées » de SPEC_V1 §2.4 est donc abandonnée. On efface titre, créateur, miniature, vues, likes et engagement **partout** dans l'app : cassette, J-card, caddy, vitrine, bibliothèque, historique d'échanges, notifications, Hall of Fame. ⚠️ À faire confirmer par Antigravity et par le juriste : le texte exact de la règle (section III.E.4 des Developer Policies) et le sort de l'ID vidéo et de l'ID de chaîne.

**Elle garde nos propres données :** rareté (figée), archétype, tag, numéro `MM-DV`, date du tirage, date d'effacement, case et finition, stickers, numéro de série, `PROPOSÉ PAR @pseudo`, « Échangé avec @pseudo ».

| Élément | Lost Media |
|---|---|
| Label de la cassette | Titre effacé : il reste les lignes vides |
| Case | Tampon mécanique `ERASED` (hors plafond de 3 stickers, §4.6) |
| Caméscope | Aucun lecteur YouTube chargé : écran `NO SIGNAL` et date d'effacement |
| J-card verso | Les stats YouTube laissent place à `ERASED {date}` et au compteur de copies |
| Tirages, craft | Retirée des deux (§18.2 l'exclut déjà). L'échange devient le seul moyen de l'obtenir |
| Compteur | `{N} COPIES LEFT` : tous les exemplaires existants, tous joueurs confondus. Le stock est figé et baisse à chaque recyclage. Visible sur la cassette, dans la bibliothèque et à l'échange |
| Recyclage | ×2,5 (§10.2). La feuille de recyclage l'annonce : « {N} copies left. {N-1} after this one. » |
| Barres d'archétype | Sort du total à compléter pour ceux qui ne l'ont pas ; reste comptée pour ceux qui l'ont. Sinon le 100 % d'un archétype deviendrait de plus en plus impossible avec les années |
| Wishlist | Marquée `TRADE ONLY` |
| Bibliothèque (§18.1) | Fiche `ERASED`, sans titre ni vidéo, avec le compteur |
| Partage (§18.3) | Le rendu montre la cassette effacée ; le lien mène à sa fiche de bibliothèque |
| Offres d'échange ouvertes | Annulées, les deux joueurs prévenus |

**Badge Archivist :** paliers à **1, 10 et 25** Lost Media différentes possédées, au total (le badge ne se perd pas). Paliers à recaler quand on aura mesuré le vrai taux de suppression des Shorts (Phase 0). Récompense éventuelle en Spools : à fixer avec la liste des succès.

### 19.4 La notification

Une seule push par refresh et par joueur, envoyée à la fin du refresh mais jamais la nuit (entre 22 h et 9 h, heure locale du joueur, elle part à 9 h), et seulement si ses cassettes ont changé. Dans l'app, une ligne par événement dans l'écran Notifications.

| Cas | Push |
|---|---|
| 1 montée | `{title} went {Rarity}. You pulled it as {Rarity}.` (la rareté de tirage la plus basse parmi ses exemplaires) |
| Plusieurs montées | `{n} of your tapes leveled up.` |
| 1 effacement | `One of your tapes was erased. {N} copies left.` |
| Plusieurs effacements | `{m} of your tapes were erased.` |
| Montées et effacements | `Tape report: {n} up, {m} erased.` |

Une push d'effacement ne cite jamais le titre : il n'existe plus.

| Ligne de l'écran Notifications | Texte |
|---|---|
| Montée | `{title} → {RARITY} · pulled as {RARITY}` |
| Effacement | `Tape erased · {N} copies left` |

### 19.5 Le Tape Report

- Il se lance **tout seul à la première ouverture de l'app** après un refresh qui a changé les cassettes du joueur, avant HOME, une seule fois. La push l'ouvre aussi.
- Si l'app s'ouvre sur un lien (échange, partage), il attend le prochain passage sur HOME. Jamais pendant une ouverture de pack.
- Un joueur absent pendant plusieurs refresh reçoit un seul report qui cumule tous les changements depuis le dernier.
- **Toutes les cassettes changées sont animées**, une par une :
  - les effacements d'abord ;
  - puis les montées, de la plus petite à la plus grosse (nouvelle rareté, puis nombre de niveaux gagnés). La meilleure arrive en dernier, comme au reveal (§6.1).
- Une animation par carte, pas par exemplaire.
- Tap à la fin d'une animation : la suivante. `SKIP ALL` : l'écran récap directement.
- **Écran récap** à la fin : la liste des changements, chaque ligne ouvre sa cassette, puis HOME.
- Mode rapide et réduction de mouvement : version courte (§19.6).

### 19.6 Les deux animations

Même grammaire que le reveal (Cassette → Case → Stickers, §6 et log du 23/11) : on les lit sans explication. Durées indicatives, à calibrer en 3D.

**Montée de rareté — « RE-RECORD »** (~3 s, +1 s par niveau supplémentaire)

| Temps | 3D | Bandeau bas |
|---|---|---|
| 1 | La cassette dans sa case, à son ancienne couleur | `{OLD RARITY}` |
| 2 | Des lignes de tracking balaient la coque, puis la nouvelle couleur la remplit d'un bout à l'autre, comme une tête d'enregistrement qui passe. Les bobines s'emballent avec l'effet de reveal de la nouvelle rareté. Plusieurs niveaux : un passage par couleur | `{OLD} → {NEW}` |
| 3 | Le tampon `UPGRADED — was X` se plaque sur la case (geste des stickers) | `+ STAMP · UPGRADED` |
| Fin | Tenue jusqu'au tap | `{OLD} → {NEW}` |

**Lost Media — « ERASED »** (~5 s)

| Temps | 3D | Bandeau bas |
|---|---|---|
| 1 | La cassette dans sa case. Le caméscope passe à la neige, puis à l'écran bleu | `SIGNAL LOST` |
| 2 | Les bobines freinent net (couinement de bande). La bande visible dans la fenêtre passe du brun au gris. Le titre manuscrit s'efface à la gomme, il reste les lignes vides | `ERASING…` |
| 3 | Au dos de la cassette, le curseur de protection REC/SAVE claque sur SAVE : plus personne ne peut enregistrer dessus, c'est une archive | `ARCHIVED` |
| 4 | Tampon rouge `ERASED` en diagonale sur la case | `+ STAMP · ERASED` |
| Fin | Tenue jusqu'au tap | `ERASED · {N} COPIES LEFT` |

- **Version courte** (mode rapide, réduction de mouvement) : fondu de l'ancien état au nouveau, tampon posé sans geste, bandeau final.
- Aucune donnée de valeur (Spools, recyclage) dans les animations.

---

## 20. Quêtes et succès — proposition (en attente de validation)

> Proposé le 25/11/2026. Remplace les quêtes et succès posés par défaut dans le code (`backend/app/db/seed.py`), qui ne reposaient sur aucune règle du manifeste. Les montants respectent §10.2 et §10.5 : 200 Spools par jour (bonus compris), 300 par semaine, 50 à 500 par succès.

### 20.1 Principes

1. **Une quête du jour se finit avec les packs gratuits d'une session normale** (3 packs), sans dépenser de Spools. Une quête qui dépend de la chance passe en hebdo, où le volume lisse le hasard : chaque quête hebdo réussit au moins 95 % du temps avec 15 packs.
2. **Une quête n'est proposée que si le joueur peut la faire** : pas d'échange pour un invité, pas de recyclage sans doublon.
3. **Pas de quête sur une action dont le volume abîme la qualité** : votes (un vote est un « +1 » vers le seuil de 50, §8.3), propositions de Shorts, partages. On les fait par envie, pas pour cocher une case.
4. **Pas de quête qui pousse à détruire** : on recycle un doublon, jamais le dernier exemplaire d'une carte (§7, §16.1).
5. **Un succès marque une étape que le joueur atteint en jouant.** Pas de succès que tout le monde obtient au tuto (premier pack, première Foil, première Epic). Les surprises de §16.6 restent des succès cachés jusqu'à leur obtention.

### 20.2 Quêtes du jour

3 quêtes tirées pour chaque joueur à minuit, heure locale, parmi celles qui lui sont ouvertes, sans doublon, en évitant celles de la veille.

| Code | Texte | Objectif | Ouverte à | Réussite avec 3 packs |
|---|---|---|---|---|
| `open_packs` | Open 3 packs | 3 packs, tout type | Tous | 100 % |
| `double_feature` | Open packs 4 hours apart | 1 pack, puis 1 autre au moins 4 h plus tard, le même jour | Tous | Demande une 2e session |
| `play_tapes` | Play 3 of your tapes | 3 cassettes possédées différentes | Tous | 100 % |
| `new_tapes` | Add 5 new tapes | 5 cassettes absentes de la collection (tirage, échange ou craft) | Tous | ≈ 100 % au début ; à mesurer pour les gros collectionneurs (Phase 0) |
| `pull_rare` | Pull a Rare or better | 1 | Tous | 96,5 % |
| `recycle_spares` | Recycle 2 spare tapes | 2 recyclages qui laissent au moins 1 exemplaire de la carte | Joueurs avec au moins 2 doublons au tirage | 100 % |

- **Une lecture compte** après une boucle complète du Short ou 15 s, comme l'EJECT du tuto (§16.3). La bibliothèque ne compte pas (§18.1).
- **Récompense** : +50 Spools par quête. Les 3 encaissées le même jour : **+50 Spools** (acté le 30/11, §10.5 : avec la connexion, la routine paie un pack).
- **Reroll** (§10.3) : 20 Spools, 1 par jour, sur une quête du jour pas finie. La remplaçante est tirée parmi les quêtes ouvertes absentes de l'écran ; elle part de 0.
- **Premier jour** : les quêtes démarrent à la fin du tuto, avec un jeu fixe : `open_packs`, `play_tapes`, `new_tapes`. Les packs bonus n°3 à 5 (§16.2) suffisent à tout finir dans la première session : +200 Spools.

### 20.3 Quêtes de la semaine

3 quêtes, du lundi 0 h au dimanche 24 h, heure locale : `routine` toujours présente, plus 2 tirées.

| Code | Texte | Objectif | Ouverte à | Réussite avec 15 packs |
|---|---|---|---|---|
| `routine` *(fixe)* | Finish your dailies on 4 days | 4 jours où les 3 quêtes du jour sont finies | Tous | Demande 4 jours de jeu |
| `open_packs_w` | Open 15 packs | 15 | Tous | 100 % |
| `pull_epic` | Pull an Epic or better | 1 | Tous | 99,8 % |
| `shiny_case` | Pull a shiny case | 1 case Foil ou mieux | Tous | 97 % |
| `stickers_w` | Find 3 stickers | 3 stickers tirés au hasard (les conditionnels ne comptent pas) | Tous | 98 % |
| `archetype_week` | Pull 4 {Archetype} tapes | 4 cassettes de l'archétype de la semaine | Tous | 95 % |
| `first_plays_w` | Play 10 tapes for the first time | 10 premières lectures | Tous | 100 % |
| `swap_w` | Complete a swap | 1 échange conclu | Comptes avec au moins 1 échange dans les 30 derniers jours | Dépend d'un partenaire |

- **Archétype de la semaine** : le même pour tous, affiché sur HOME, choisi parmi ceux qui pèsent au moins 10 % du catalogue actif (en dessous, 4 cassettes ne sont plus atteignables à 95 %). Un pack thématique (§10.3) accélère la quête ; il n'est jamais nécessaire.
- **Arrivée en cours de semaine** : l'objectif de `routine` devient le nombre de jours restants, plafonné à 4.
- **Récompense** : +100 Spools par quête. Les 3 encaissées la même semaine : **+1 pack gratuit**, rangé avec les packs bonus.
- Pas de reroll en hebdo.

### 20.4 Règles communes

- **CLAIM** pour encaisser, comme dans la maquette. Une récompense non encaissée au reset est créditée automatiquement, avec une ligne dans Notifications : rien ne se perd.
- **Heure locale du compte**, pas celle du téléphone à chaque ouverture. Un changement de fuseau prend effet au reset suivant, au plus une fois tous les 7 jours (sinon on rejoue sa journée en changeant d'heure).
- Les quêtes d'un invité et leurs récompenses suivent la promotion en compte (SPEC_V1 §5.3).
- Si §13 est validé : +25 XP par quête du jour (§13.1), et ses déblocages (hebdo au niveau 3, reroll au niveau 10) sont à revoir, puisque cette proposition ouvre les deux dès le premier jour.

### 20.5 Succès et badges

Un succès est un badge : il s'affiche dans ME (BADGES) et sur le profil public. Un badge à paliers (I, II, III) occupe une seule place et montre le palier atteint. **22 badges, 40 paliers.** Récompenses en Spools uniquement, plus les cosmétiques de §4.5. Total sur toute une vie : 11 000 Spools, dont 1 000 à 1 500 le premier mois pour un joueur à 3 packs par jour.

- **Visible** : nom, condition, progression (« 3/10 »).
- **Caché** : « ??? », sans condition, jusqu'à l'obtention. Ce sont les surprises de §16.6 : on ne les annonce pas, elles s'expliquent quand elles arrivent.
- Un succès obtenu s'affiche **après** le reveal, le walkout ou le Tape Report, jamais pendant.

**Tirages**

| Code | Nom | Condition | Récompense | Caché |
|---|---|---|---|---|
| `first_legendary` | Internet Legend | 1re Legendary | 150 | |
| `first_mythic` | Cross-Platform | 1re Mythic | 300 | |
| `first_iconic` | Internet Monument | 1re Iconic | 500 + aura Icône (§4.5) | |
| `legend_shelf` | Legend Shelf | 10 Legendary différentes obtenues | 300 + bordure dorée de profil (§4.5) | |
| `first_prisma` | Prism Break | 1re case Prismatique (≈ 1 pack sur 21) | 100 | |
| `first_gold` | 24 Karat | 1re case Gold (≈ 1 pack sur 117) | 300 | |
| `first_glitch` | One of One | 1re case Glitch | 500 | Oui |

**Surprises (toutes cachées)**

| Code | Nom | Condition | Récompense |
|---|---|---|---|
| `first_god_pack` | Touched by the Algorithm | Ouvrir un God Pack | 500 + aura Éclat (§4.5) |
| `worth_the_wait` | Worth the Wait | 1re carte garantie par la pity (§3.5) | 150 |
| `early_pull` | Before It Was Viral | 1er tampon `UPGRADED` (§3.2bis) | 150 |
| `archivist` I/II/III | Archivist | 1 / 10 / 25 Lost Media différentes obtenues (§19.3) | 100 / 300 / 500 |
| `limited_edition` | Limited Edition | 1er exemplaire numéroté (§5) | 150 |
| `early_serial` | Early Serial | Un numéro #1 à #10 (§5) | 300 |

`worth_the_wait` est la façon dont le joueur découvre la pity : après coup, au moment où elle l'a aidé.

**Collection**

| Code | Nom | Condition | Récompense |
|---|---|---|---|
| `collector` I/II/III | Collector | 100 / 500 / 1 500 cassettes différentes obtenues | 100 / 300 / 500 |
| `half_crate` | Half Full | 50 % d'une barre d'archétype | 150 |
| `full_crate` I/II/III | Full Crate | 1 / 3 / 9 barres d'archétype à 100 % | 500 par palier + carte de complétion de l'archétype (§4.5) |
| `superfan` I/II/III | Superfan | 1 / 10 / 25 sets créateur complets (créateurs d'au moins 5 cassettes actives) | 100 / 300 / 500 |
| `sticker_book` I/II/III | Sticker Book | 5 / 10 / 20 stickers permanents différents | 50 / 150 / 500 |

**Échanges et communauté (compte requis)**

| Code | Nom | Condition | Récompense |
|---|---|---|---|
| `trader` I/II/III | Trader | 1 / 10 / 100 échanges conclus | 100 / 150 / 500 + effet Troc à 100 (§4.5) |
| `discoverer` I/II/III | Discoverer | 1 / 5 / 20 Shorts proposés et validés | Badge seul : chaque validation paie déjà (§8.3) |

**Routine**

| Code | Nom | Condition | Récompense |
|---|---|---|---|
| `regular` I/II/III | Regular | 7 / 30 / 100 jours avec les 3 quêtes du jour finies, pas forcément d'affilée | 100 / 300 / 500 |
| `projectionist` I/II/III | Projectionist | 50 / 500 / 1 500 cassettes différentes lues | 100 / 300 / 500 |

Règles :
- « Obtenue » = entrée un jour dans la collection (tirage, échange, craft). Un badge ne se perd jamais, même si la cassette part en échange ou au recyclage.
- `half_crate` et `full_crate` suivent le total des barres d'archétype (§9, §19.3).
- Un compte créé avant la mise en place reçoit les succès que son historique lui donne déjà, avec leurs Spools.
- Les succès d'un invité suivent la promotion en compte.

---

## Annexe A — Estimations de complétion (coupon collector)

Hypothèses : catalogue 5 000 cartes au lancement, 5 cartes/booster, distribution Pareto du catalogue (Common 60% / Uncommon 25% / Rare 10% / Epic 3,5% / Legendary 1% / Mythic 0,4% / Iconic 0,1%), probabilités de drop selon §3.3. À calibrer en Phase 0.

| Métrique | Boosters estimés | Commentaire |
|---|---|---|
| Collection complète 100% (5 000 cartes) | **~10 000** | Dominé à 90% par les Common. Impossible en solo (4,5 ans à 6 boosters/jour) → nécessite les échanges pour les derniers % |
| Collection à 85-90 % | ~3 000 | Environ 1 an pour un joueur actif (≈ 8 packs/jour dont 3 achetés en Spools), catalogue qui grossit de 35 cartes/semaine (§10.4) |
| Un archétype complet (1/9 ≈ 555 cartes) | ~800-1 000 boosters thématiques | L'objectif affiché réaliste (barres de complétion par thème) |
| Toutes les Iconic (5 cartes) | ~1 500 (pity : 500 max chacune) | Objectif prestige |

**Règle de design actée** : ne jamais afficher un objectif "5000/5000" atteignable. Afficher les barres par archétype et par rareté ; le 100% global reste un prestige réservé aux échangeurs hardcore.
