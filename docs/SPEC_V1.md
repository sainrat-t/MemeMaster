# SPEC V1 — filmarena (nom temporaire ; ex-Fantasy Box-Office, ex-MemeMasters)

> **Statut :** cahier des charges de la V1, refondu le 2 décembre 2026 pour le pivot cinéma. Il dit **ce que la V1 doit faire** : périmètre, fonctionnalités, écrans, critères d'acceptation, besoins techniques.
> **Règles et barèmes :** ils vivent dans le [manifeste](./MANIFESTE_GAME_DESIGN.md), qui fait référence. Cette spec y renvoie par numéro de section (`M§9.3`) au lieu de recopier les chiffres : une seule source à régler pendant les playtests.
> **Partage des rôles :** les §1 à §4 et §7 sont tenus par le game design (Claude Code). **Le §5 liste des besoins ; l'architecture, la stack et le schéma sont tranchés par Antigravity.**
> **Version précédente (YouTube Shorts) :** [`archive/SPEC_V1_shorts_2026-11-30.md`](./archive/SPEC_V1_shorts_2026-11-30.md).
> **Vocabulaire :** les noms du [lexique](./MANIFESTE_GAME_DESIGN.md) (M§1.1) font foi.

Statuts repris du manifeste : ✅ acté · 🧪 valeurs à régler en playtest · 📝 proposition · ♻️ hérité de la version Shorts.

---

## 1. Vision et périmètre V1

### 1.1 Le produit

> **Chaque semaine, compose ta programmation : les 5 cassettes qui feront le plus gros box-office.**

Chaque cassette est un **film en salle en France**. On les tire dans des packs, on les collectionne dans la Vidéothèque, on les échange. Le dimanche à 20h, on verrouille 5 films ; le mercredi suivant à 15h, les vraies séances et le vrai Top 20 du box-office donnent le score : **jetons × multi**, façon *Balatro*. Un film vaut par ce qu'il apporte à la programmation, pas seulement par ses propres chiffres (M§0).

| Sujet | V1 |
|---|---|
| Plateforme | Web mobile-first installable (PWA). API pensée pour un futur client natif ♻️ |
| Marché | France : films en salle en France, semaine cinéma du mercredi au mardi |
| Langue | Français, avec les termes gardés en anglais du lexique (M§1.1) ✅ |
| Contenu | Environ 200 films jouables, environ 20 entrées et 20 sorties par semaine (M§2.1) ✅ |
| Vidéo | Bande-annonce officielle YouTube en embed, 16:9. Aucune vidéo hébergée |
| Prix | 100 % gratuit. Aucune vente contre de l'argent réel (M§19) ♻️ |

### 1.2 Les deux boucles

| Boucle | Rythme | Ce que fait le joueur |
|---|---|---|
| Quotidienne | Chaque jour | Ouvrir ses packs gratuits, faire la routine (quêtes), recycler, échanger |
| **Hebdomadaire** | **Verrouillage dimanche 20h00 → Tape Report mercredi 15h00** | Composer et verrouiller sa programmation, découvrir celles des amis au verrouillage, recevoir son score |

### 1.3 Les trois briques

1. **Données films** (remplace le pipeline de curation des Shorts) : entrée des films dans le pool, traits de jeu, rareté, relevé des séances, Top 20, archivage.
2. **Moteur de jeu** : tirage, inventaire, programmation, verrouillage, calcul du score, Tape Report, classements, Ciné-Clubs, échanges, économie, quêtes.
3. **Front** : l'app existante (`app/`), avec sa DA vidéoclub et ses cassettes 3D, adaptée au film.

### 1.4 Dans la V1, hors de la V1

| Dans la V1 | Hors de la V1 |
|---|---|
| Packs, reveal, Vidéothèque, fiche film avec bande-annonce | **Location** d'un film qu'on ne possède pas (M§8) ✅ |
| Boîtiers et stickers bonus, stickers décoratifs | Classement global permanent (M§11.1) ✅ |
| **Ma programmation, verrouillage, score jetons × multi, Tape Report** | Poules de 20 avec montées et descentes (M§11.5) ✅ |
| Box-Office Hebdo en percentiles, Hall of Fame | Packs thématiques par genre ou origine (M§6.4), sauf s'ils sont conçus à temps |
| Ciné-Clubs | Battle pass (M§18, en attente) |
| Échanges 1v1, craft, recyclage | Marketplace publique, appli native, autres pays |
| Onboarding, quêtes du jour, succès | Toute vente contre de l'argent réel |
| Profil public (FloydBook), parrainage | |

**Supprimé avec le pivot** : soumission de Shorts par les joueurs, votes et suggestions du club, jury IA, Lost Media, archétypes et leurs 9 packs thématiques.

---

## 2. Les cassettes

### 2.1 Une cassette, c'est un exemplaire

Une cassette est **l'exemplaire d'un film**. Deux exemplaires du même film peuvent valoir très différemment en jeu.

| Couche | Appartient à | Effet de jeu | Change au cours de la vie de l'exemplaire |
|---|---|---|---|
| Film (traits, statut) | Le film | Jetons (séances, Top 20) et traits lus par les combos | Le statut change ; **les traits sont figés à l'injection** (M§2.3) |
| Rareté | Le film | **Aucun** : fréquence au drop, ordre du reveal, recyclage, échanges | Ne fait que monter (M§3.3) |
| Boîtier | L'exemplaire | Multi selon son palier (M§4.2) | Jamais |
| Stickers bonus (0 à 3) | L'exemplaire | Multi, conditions ou traits ajoutés (M§5) | Jamais ; perdus au recyclage |
| Stickers décoratifs | L'exemplaire | **Aucun** (M§5.4) | S'ajoutent (`UPGRADED`, `DERNIÈRE SÉANCE`) |

À l'échange, l'exemplaire part avec son boîtier, ses stickers bonus et décoratifs, et sa rareté au tirage.

### 2.2 Le film

**Ce que montre une cassette** (mise en page validée le 02/12 au soir, piste D : affiche sur la face avant de la cassette, fiche du film sur la jaquette, au dos du boîtier ; brief [`design/cassette-affiche/PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md`](../design/cassette-affiche/PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md)) :
- titre, affiche (2:3, affiche FR d'abord), accroche TMDB, réalisation (tous les réalisateurs), durée, année, bande-annonce ;
- **traits de jeu** : pays (un seul), 2 genres, 3 premiers rôles, réalisation, durée, séances du premier jour, semaine d'exploitation (M§2.3) ; visa et langue originale, affichés sans effet de jeu ;
- le nombre d'exemplaires possédés (×N), du reveal à la Vidéothèque ;
- chiffres de la semaine écoulée (séances, rang Top 20), publiés au Tape Report ;
- une fois `ARCHIVED` : chiffres de carrière (meilleur rang, séances totales, semaines en salle).

**Statuts** (M§2.2) :

| Statut | Droppable | Alignable | Critère d'acceptation |
|---|---|---|---|
| `EN SALLE MERCREDI PROCHAIN` | Oui, via le slot nouveauté | Oui, pour sa semaine de sortie | Visible sur la cassette, en reveal et dans la Vidéothèque |
| `EN SALLE` | Oui | Oui | |
| `SORTIE REPORTÉE` | Non | Ne marque rien cette semaine | Alerte dans la prochaine programmation avant le verrouillage s'il y est programmé |
| `ARCHIVED` | Non | Non | Garde toutes ses données et sa jaquette. Échangeable, recyclable au barème normal (M§14) |

### 2.3 La rareté

- 7 niveaux, de Common à Iconic, couleurs de coque inchangées ♻️.
- **Elle mesure l'attente, pas le résultat**, et ne compte jamais dans le score. Attribuée **automatiquement à l'injection**, par quota sur chaque vague de sorties, à partir d'un signal public mesurable (M§3.2) 📝. Aucun jugement humain film par film.
- **Montée** au Tape Report selon le rang Top 20 atteint (M§3.3) 📝. Une cassette ne rétrograde jamais. Chaque exemplaire tiré avant la montée reçoit le sticker décoratif `UPGRADED — was X`.
- Une montée **annule les offres d'échange ouvertes** qui contiennent le film, et prévient les deux joueurs.

### 2.4 Les boîtiers

- Tirés **sur chaque cassette, indépendamment de la rareté** ✅.
- **Le multi et le multiplicateur de recyclage appartiennent au palier**, le boîtier n'est qu'un visuel rangé dans un palier (M§4.2) 🧪.
- **Exigence produit** : ajouter un boîtier (événement, saison, partenariat) doit se faire **par configuration, sans livrer de code** : il entre dans un palier existant et prend sur son budget de drop. Aucun palier au-dessus de 4 (M§4.3).

### 2.5 Les stickers bonus

- **23 stickers bonus** ✅ 22/12 : Acquis, Paris, Surcharges, Jokers (M§5.2, catalogue au M§5.3). Planche validée le 02/12, brief : [`design/stickers/PROMPT_ANTIGRAVITY_STICKERS_JEU.md`](../design/stickers/PROMPT_ANTIGRAVITY_STICKERS_JEU.md), modifié le 22/12 par [`PROMPT_ANTIGRAVITY_STICKERS_V2.md`](../design/stickers/PROMPT_ANTIGRAVITY_STICKERS_V2.md).
- **Tirage indépendant sur chaque cassette** (aucun sticker garanti par pack ✅ 22/12), densité totale 10 % ; 3 au maximum par boîtier, sans doublon (M§5.1).
- Un sticker agit sur **toute la programmation** ; sa condition se vérifie **sur son propre film**, au Tape Report.
- **Exigence produit — la règle s'affiche dans l'app, jamais sur le visuel** : chaque sticker a une ligne de règle courte et chiffrée, visible au reveal, dans la fiche et dans la programmation. Changer une valeur ne touche pas aux assets 3D.
- **Stickers paramétriques** (`marquee_cameo`, `cyanotype_auteur`) : le nom de l'acteur ou du réalisateur est **pioché au tirage parmi les autres films en salle et stocké sur l'exemplaire**, puis affiché sur le sticker.
- **Une surcharge n'ajoute jamais un trait que le film a déjà** ✅ 28/12 (M§5.1).
- **Une cassette craftée n'a ni sticker ni boîtier autre que Standard** ✅.

### 2.6 Les stickers décoratifs

`god_pull`, `UPGRADED — was X`, `No. XXX/NNN`, `DERNIÈRE SÉANCE {date}`, l'étiquette orange avant-sortie (permanente, M§2.2) : **aucun effet de jeu**, et ils n'occupent pas les 3 places de stickers bonus (M§5.4) ✅.

---

## 3. Boucle, tirage et économie

### 3.1 Les packs

| Règle | Valeur |
|---|---|
| Taille | 5 cassettes ✅ |
| Gratuits | 1 toutes les 4 h, 3 en stock au maximum ; consommés en premier avant le stock de packs bonus ✅ 23/12 |
| Routine | 1 pack payé par la routine du jour (250 Bobines) ♻️ |
| Achat en Bobines | 250 Bobines, **sans plafond** ✅ |
| Onboarding | Packs offerts, en nombre suffisant pour aligner 5 films dès le premier verrouillage (§3.8) |

### 3.2 L'algorithme de tirage (côté serveur)

Les taux sont au M§3.4, M§4.2 et M§5.1. L'ordre des étapes, lui, est une exigence :

1. **Type de pack** : God Pack ou standard (M§3.4).
2. **Slot nouveauté** : 1 cassette sur 5 est tirée parmi les films `EN SALLE MERCREDI PROCHAIN` (M§6.2) 📝.
3. **Rareté** de chaque slot, avec la **pity** (compteurs par joueur, remis à zéro au tirage du niveau). Si aucun film droppable n'existe dans la rareté tirée, on descend d'un niveau.
4. **Film** dans la rareté, pondéré par la **tête de gondole** : S+1 et S1 ×3, S2–S3 ×2, le reste ×1 (M§6.3) 📝. Seuls les films `EN SALLE MERCREDI PROCHAIN` et `EN SALLE` sont droppables.
5. **Pas de doublon de film** dans un même pack.
6. **Boîtier**, tiré indépendamment de la rareté.
7. **Stickers**, chacun tiré indépendamment, 3 au maximum ; paramètre pioché pour les stickers paramétriques.
8. Écriture atomique : débit, cassettes, journal d'ouverture.

**Critère d'acceptation** : le tirage est reproductible à partir du journal (graine ou résultat enregistré), pour pouvoir vérifier les taux réels pendant les playtests.

### 3.3 Le reveal

- Une cassette à la fois, **la plus rare en dernier** ♻️. Ordre dans une cassette : film → boîtier → stickers.
- **Walkout** à partir de Legendary, **et sur la valeur de jeu** : un Common avec un boîtier Gold et deux stickers y a droit (M§7) 📝.
- **Le reveal détaille l'impact du boîtier et de chaque sticker** (« +0,4 multi sur toute ta programmation », « +0,3 multi si ce film entre dans le Top 20 du box-office » ; règle des textes d'effet, M§1.1), rangé sous une catégorie **Impact**, séparée des infos du film (M§0.3, M§7) ✅.
- **Aucune suggestion d'alignement** au reveal ni au récap : pas de lien signalé avec la collection, pas de « meilleur ajout » (M§0.3) ✅.

### 3.4 Ma programmation

L'écran central de la V1. C'est un nouvel écran.

**Une seule programmation à la fois, sur la semaine en cours** (M§0.3, M§8) ✅ 17/12 : composée jusqu'au dimanche 20h00, puis verrouillée et scorée au Tape Report du mercredi suivant. Rien de chiffré n'en est montré entre les deux.

| Exigence | Détail |
|---|---|
| Composer | 5 films différents, choisis dans sa collection, parmi les films alignables |
| **Combos en direct** | Pendant la composition, chaque combo de M§9.3 s'allume dès qu'il est rempli. **Aucune indication de ce qui manque**, aucun tri des films par ce qu'ils rapporteraient : le joueur trouve les combos lui-même (M§0.3) ✅. Les surcharges comptent, 2 au maximum par combo |
| Multi affiché | Le multi de la programmation est calculable et affiché avant le verrouillage (traits figés, boîtiers, stickers inconditionnels et surcharges). **Les jetons ne le sont pas** : ils dépendent de la semaine |
| Conditionnels | Affichés comme des paris (« +0,3 si Top 20 »), sans prédiction |
| Alertes | Film `SORTIE REPORTÉE` ou `ARCHIVED` dans la programmation, programmation incomplète |
| **Verrouillage dimanche 20h00** | Heure de Paris. Après le verrouillage, plus aucune modification ✅ |
| **Gel** | Les 5 exemplaires alignés ne s'échangent pas, ne se recyclent pas et ne peuvent pas faire l'objet d'une offre, du verrouillage au Tape Report. Boîtier, stickers et surcharges sont figés au verrouillage 📝 |
| Reconduction | Sans action du joueur, la programmation précédente est reconduite, avec alerte pour les films qui ne marqueront rien ✅ |
| Brouillard | Dimanche à 20h01, les programmations des amis du Ciné-Club deviennent visibles ; sur chaque film, la part des joueurs qui l'ont programmé 📝 |

### 3.5 Le score et le Tape Report

- **Formule** : `Score = Jetons × Multi` (M§9). Jetons = paliers de séances + palier Top 20 par film, plus les jetons de stickers. Multi = 1 + combos + Σ des +multi, puis × les ×multi. Pas de plafond.
- **Rien n'est affiché sur la programmation en cours entre son verrouillage et son Tape Report** : ni score partiel, ni projection, ni indicateur de forme ✅.
- **Le score est ultra juicy, façon Balatro, dans le thème cinéma** (M§15) ✅ : chaque temps de la séquence est nommé (Jetons, Multi, Score, Classement, Ta collection).
- **Tape Report le mercredi à 15h00** (M§15) : séquence film par film (jetons puis conditions), montée du multi (combos, boîtiers, stickers, ×multi en dernier), score final, percentile et scores du Ciné-Club, montées de rareté, archivages. Une seule push.
- **Critères d'acceptation** :
  - le joueur peut **revoir le détail de son score** après coup, ligne par ligne ;
  - chaque score garde la **version du barème** avec laquelle il a été calculé, puisque le barème bouge pendant les playtests ;
  - une erreur de données corrigée après 15h doit pouvoir être **recalculée** proprement, avec un message aux joueurs concernés.

### 3.6 L'économie des Bobines

Barème, recyclage et craft au M§13 ♻️.

- Recycler perd le boîtier et les stickers ; recycler un pack entier rend toujours moins de 100 % de son prix.
- Craft : Rare à Legendary, 1 par jour, boîtier Standard, sans sticker, **films `EN SALLE` seulement** 📝.
- **À recalculer avant le playtest** (M§13.3) : le recyclage tombe d'environ 51 % à environ 40 % du prix d'un pack ; le bilan annuel est à refaire avec un pool de 200 films.

### 3.7 L'archivage

Un film qui quitte le pool passe `ARCHIVED` au Tape Report (M§14) : plus de drop, d'alignement ni de craft ; il s'échange et se recycle au barème normal ; chaque exemplaire reçoit le sticker décoratif `DERNIÈRE SÉANCE {date}`.

### 3.8 Onboarding, quêtes et succès

À refaire en game design (M§16, M§17). Exigences déjà connues pour la V1 :
- **Onboarding** de 3 min 30 au plus : premier reveal guidé (cassette, boîtier, stickers **et ce qu'ils rapportent**), puis **première programmation composée**, guidée, avec un combo qui s'allume.
- **Un joueur qui arrive un jeudi doit pouvoir aligner dès le verrouillage suivant.**
- **Quêtes du jour** faisables avec les packs gratuits d'une session ; la routine paie un pack. Pistes de quêtes de semaine liées à la programmation.
- Joueur invité accepté dès l'arrivée ; compte lié requis pour échanger, rejoindre un Ciné-Club et choisir son `@pseudo` ♻️.

---

## 4. Social

### 4.1 Box-Office Hebdo & Événements mensuels ✅ 22/12

L'appli **Box Office** (`/box-office`, alias `/club/hall-of-fame`) est **« Le Piquant », le blog d'Erickson** ✅ 28/12 (M§11.2), avec son propre look. Le blog tient en un appel, `GET /api/box-office-hebdo/blog`. Sans serveur, il affiche « Blog hors ligne ». Si le joueur n'a pas vu sa séance, il affiche « Attention, spoiler ».
- **Semaine** : classement de tous les joueurs remis à zéro chaque mercredi, affiché par le **Top 10 des cinémas** et le rang du joueur (« Ton cinéma »). Les percentiles restent calculés par le serveur, mais la page ne les montre plus. Cliquer sur un joueur du Top 10 ouvre sa programmation publiée (`GET /api/box-office-hebdo/lineup/{user_id}`). **Tout le top 10 gagne des Bobines** : 5 par cinéma classé pour le premier (500 au minimum, 5 000 au maximum 📝), puis la moitié, le quart et un dixième du 4e au 10e. Le joueur les prend sur la page (`POST /api/box-office-hebdo/rewards/claim`), à partir de la semaine 52. **Jamais de packs au rang.** Les programmations reconduites automatiquement n'entrent ni dans les percentiles ni dans le Top 10.
- **Événements** : classement cumulé opt-in des événements mensuels à thème (`GET /api/monthly-events`). L'encart n'apparaît dans le blog que pendant un événement (`?vue=evenements`).
- **Tirages** : étagère dans le blog, liste complète sur `?vue=tirages`, voir §4.3.
- **Journal de voyage** : la carte des îles numéro 1 de l'année, en plein écran sur `?vue=carte`.

### 4.2 Ciné-Clubs ✅ 22/12

Un salon, pas une ligue : les règles sont dans M§11.3.

| Élément | Spécification |
| --- | --- |
| Entrée | Code de 8 caractères ou lien `/cinema/rejoindre/:code` ; 2 à 20 membres ; plusieurs clubs possibles |
| Tableau | 1600 × 990 px, commun au club, 100 post-it de 140 caractères au plus, relu toutes les 30 s |
| Couleur | 20 papiers, un par membre, tiré au sort à l'arrivée, sans changement ; jamais annoncé dans l'app |
| Classement | Scores du dernier Tape Report, sans cumul ; un membre ouvre la feuille « Programmation » du Box Office |
| Départ | Libre ; les post-it restent, l'offre d'échange au club est annulée |
| Duels, saison, champion | Éteints (`cine_club.duels_enabled`), code serveur gardé |

### 4.3 Exploits hebdo & Tirages Mythic / Iconic ✅ 22/12

- **Exploits de la semaine** (« Les scènes cultes » du Piquant, avec avatar villageois du gagnant) : **Meilleur Coup Indé** (sans film du Top 3 ni Legendary, Mythic ou Iconic) et **Plus Gros Braquage** (delta marginal d'une seule cassette : score avec − score sans). *Box-Office King* est masqué car porté par le #1 du Top 10. Chaque exploit ouvre la programmation complète du joueur.
- **Tirages Mythic et Iconic** (« Arrêt sur image » du Piquant, `GET /api/hall-of-fame?pull_type=pulls`) : affiche chaque tirage avec sa cassette (boîtier + stickers + affiche), le pseudo du joueur et l'heure ; cliquer sur un tirage rejoue l'animation 3D (`StudioStage3D`). Les **God Packs ne sont jamais exposés** par l'API publique ni dans l'interface (mécanique secrète).

### 4.4 Échanges 1v1 ♻️

Au comptoir d'Erickson (M§12, règles du 22/12) : une offre pour tout le monde (Rayon des échanges et lien) et une offre dans le Ciné-Club au plus, compte lié, **rareté égale**, 5 échanges par jour, cassettes bloquées dès l'offre et débloquées à l'expiration (24 h), transfert atomique, 50 Bobines une fois par jour. En plus :
- **l'échange porte sur un exemplaire précis** : l'offre montre le boîtier, les stickers et leurs règles ;
- une cassette programmée ne s'échange pas, une cassette en échange ne se programme pas ;
- un échange conclu en l'absence d'un joueur l'attend au comptoir : il prend sa cassette à son retour, et l'animation se joue à ce moment-là ;
- une montée de rareté annule les offres ouvertes concernées ;
- le Rayon des échanges (`/swap/rayon`, `GET /api/trades/market?scope=public|club`) s'ouvre aussi depuis le meuble au milieu du vidéoclub, qui expose 3 offres au plus, au hasard, les souhaits d'abord ;
- les actions d'une offre : `propose`, `accept`, `decline`, `cancel`, `collect` (`POST /api/trades/{code}/…`) ; l'aveugle se pose et se retire sur `/api/trades/mystery` ;
- un joueur sans compte lié voit le comptoir, avec l'invitation à lier son compte.

### 4.5 FloydBook et partage

- **FloydBook** (manifeste §22.8) : `/floydbook` est sa propre page, `/@pseudo` la page publique d'un joueur, lisible sans compte. Quatre onglets : Mur, Infos, Album, Trophées.
- L'**Album** (6 cassettes) se choisit dans la Vidéothèque (`/tapes?album=1`). Une cassette exposée ne s'échange pas et ne se recycle pas.
- **Trophées** : 6 familles, 3 métaux, sous forme de timbres. Le serveur envoie le palier atteint à tout le monde, le total et la jauge au joueur seulement, et jamais le seuil suivant.
- **Souhaits** (`/api/wishlist`, 4 au plus, limite tenue par le serveur) : montrés en bas de l'onglet Infos. Un souhait est retiré quand le film arrive par un pack, une fabrication ou un échange récupéré. Dans une offre d'échange, le film demandé en retour peut être n'importe quel film de même rareté.
- API : `GET /api/floydbook/me`, `PUT /api/floydbook/me/album`, `PUT /api/floydbook/me/mood`, `GET /api/floydbook/players/{username}`, `POST /api/floydbook/players/{username}/coup-de-bec`. Migration `0022_floydbook`.
- **Partage du Tape Report** : image de la programmation, du score et du multi, à poster 📝. C'est le moment viral de la semaine, plus que la collection.

### 4.6 Parrainage ♻️

Lien d'invitation ; récompense créditée seulement quand le filleul a fini le tutoriel et lié un compte, avec un plafond mensuel.

### 4.7 Les écrans : ce qui reste, change, arrive ou part

Lecture des routes de `app/src/App.tsx` au 02/12. Les maquettes viendront écran par écran.

**Décision du 02/12 au soir** : le front reçoit un **shell neuf** (navigation à 5 onglets, écrans, couche de données), et garde le moteur 3D, l'ouverture de pack, la Vidéothèque, le son et le lecteur de bande-annonce. Le découpage revient à Antigravity (lot F du [prompt de pivot](../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md)). Le tableau ci-dessous dit ce que devient chaque route dans ce shell.

| Route actuelle | Devient |
|---|---|
| `/` Accueil | **Adapter** : compte à rebours du verrouillage ou du Tape Report, état de la programmation, packs disponibles |
| `/open` Ouverture | **Adapter** : impact du boîtier et des stickers au reveal |
| `/tapes`, `/tapes/:archetype` Vidéothèque | **Adapter** : rayons par genre, statut ou pays au lieu des archétypes ; traits lisibles sur la tranche |
| `/tape/:cardId` Fiche | **Adapter** : traits, règles du boîtier et des stickers, chiffres de la semaine, carrière une fois archivé |
| `/tape/:cardId/play` | **Adapter** : ▶ LECTURE, la cassette entre dans un magnétoscope, la bande-annonce passe dans une télé 4:3 (brief cassette) |
| `/library/:videoId` | **Adapter** : fiche d'un film non possédé |
| — | **Nouveau : Ma programmation**, onglet PROGRAMME (composer, combos, verrouillage) |
| `/tape-report` | **Adapter** : nouvelle séquence (§3.5) |
| `/box-office` (alias `/club/hall-of-fame`) | **« Le Piquant »**, le blog d'Erickson : la une et sa photo, récompenses du top 10, exploits, tirages Mythic/Iconic avec replay 3D et zéro God Pack, journal de voyage (M§11.2, §11.4) |
| `/cinema`, `/cinema/clubs`, `/cinema/creer`, `/cinema/rejoindre/:code` (alias `/club`) | **Fait** ✅ 22/12 : appli **Ciné-Club** — tableau de post-it, classement, mes clubs, création et entrée par code (§4.2) |
| `/club/vote`, `/club/suggest` | **Retirer** (votes et suggestions de Shorts) |
| `/swap/*`, `/t/:code` | **Refondre** : comptoir d'Erickson, Rayon des échanges, choix dans la Vidéothèque (M§12) |
| `/shop` | **Adapter** : packs en Bobines ; thématiques hors V1 |
| `/quests` | **Adapter** une fois les quêtes refaites |
| `/box/:slug` Box sets | **À trancher** : les coffrets fermés de 12 titres (décision du 30/11) n'ont pas encore d'équivalent cinéma |
| `/event/:slug` | Garder (événements, boîtiers saisonniers) |
| `/welcome`, `/tutorial` | **Refaire** avec l'onboarding |
| `/me`, `/account`, `/settings`, `/notifications` | Garder, contenu à adapter |
| `/:handle` (`/@pseudo`), `/floydbook` | **FloydBook**, le profil. `/me/showcase` disparaît et y renvoie |
| `/admin/curation` | **Refaire** en back-office du pool (§5.6) |

---

## 5. Besoins techniques du pivot — à trancher par Antigravity

> Cette section dit **de quoi le jeu a besoin**, pas comment le construire. Stack, schéma, jobs et découpage sont les décisions d'Antigravity. La base technique décrite dans la [version archivée](./archive/SPEC_V1_shorts_2026-11-30.md) (§5 : PostgreSQL, FastAPI, auth invité + OAuth, transactions atomiques) reste en place tant qu'Antigravity n'en décide pas autrement.

### 5.1 Données films

| Besoin | Source prévue (M§2.4) | Remarque |
|---|---|---|
| Sorties FR de la semaine suivante, affiche, casting, réalisation, durée, pays, genres | TMDB | Licence commerciale à vérifier (M§19) |
| Séances par film et par jour | api-cinema.com | **Relevé quotidien**, du mercredi au mardi ; avant-premières exclues |
| Top 20 hebdo France | **Source à confirmer (P0)** | Plan B à prévoir : rang calculé sur les séances seules |
| Bande-annonce et ses vues | YouTube | Vues = signal d'attente pour la rareté |
| Séances du premier jour | api-cinema, jour de sortie | Figées ensuite, servent à Circuit Indé |

- **Filtre des non-films** à l'entrée : reprises, ressorties, captations, séances événementielles, moins de 60 min (P0, à spécifier).
- **Traits figés à l'injection** : un instantané par film, que plus rien ne modifie. Les combos et les scores passés en dépendent.
- **Détection de `SORTIE REPORTÉE`** quand la date de sortie TMDB bouge après l'injection.
- Couverture d'api-cinema sur les petites salles à vérifier (P0) : sinon des petits films sortent du pool à tort.

### 5.2 Le calendrier

Tous les horaires sont en heure de Paris, changements d'heure compris.

| Moment | Traitement |
|---|---|
| Chaque jour | Relevé des séances |
| **Dimanche 20h00** | Verrouillage des programmations, gel des cassettes, reconduction des programmations oubliées, instantané des boîtiers et stickers alignés |
| Dimanche 20h01 | Brouillard levé |
| Avant mercredi 15h | Calcul des scores de la semaine écoulée, sans rien publier |
| **Mercredi 15h00** | Publication du Tape Report : scores, percentiles, scores des Ciné-Clubs, montées de rareté, stickers décoratifs, archivages, push |

### 5.3 Ce que le modèle de données doit porter

Liste de besoins, pas un schéma.

- **Films** (remplacent le catalogue de Shorts) : traits figés, statut, rareté actuelle et historique, chiffres par semaine (séances, rang), chiffres de carrière.
- **Rareté par vague** : le signal d'attente mesuré à l'injection et le rang dans la vague, pour justifier chaque attribution.
- **Boîtiers** : un catalogue des boîtiers et un catalogue des paliers, séparés (M§4.3).
- **Stickers** : catalogue avec famille, rareté, taux et **paramètres d'effet en données** ; sur l'exemplaire, la liste des stickers et leurs paramètres (acteur, réalisateur).
- **Exemplaires** : film, rareté au tirage, boîtier, stickers bonus, stickers décoratifs, verrou d'échange, **verrou de programmation**.
- **Programmation** : une par joueur et par semaine, avec l'instantané au verrouillage (films, boîtiers, stickers, traits) et l'indicateur de reconduction.
- **Scores** : le détail ligne par ligne (jetons par film, conditions résolues, combos, multi) et la version du barème.
- **Ciné-Clubs** : clubs, membres, papier de chaque membre, post-it du tableau. Les tables de saisons et de duels restent, sans servir.
- **Compteurs** : pity par joueur, quotas d'échange, craft du jour.

### 5.4 Exigences d'intégrité

- Le verrouillage, le gel et la reconduction sont **atomiques** au verrouillage : aucune modification de programmation acceptée après.
- Un exemplaire aligné ne peut être ni échangé, ni recyclé, ni proposé dans une offre jusqu'au Tape Report.
- **Rien ne fuit entre le verrouillage et le Tape Report** : l'API n'expose ni séances en cours ni score partiel.
- Le calcul du score est **déterministe et rejouable** à partir de l'instantané du verrouillage et des données de la semaine.

### 5.5 Tout ce qui se règle en playtest se règle sans livrer de code

Paliers de jetons, palier Top 20, valeurs des combos, multi des paliers de boîtier, effets et taux des stickers, taux de drop, cadence des packs, seuils d'entrée et de sortie du pool, quotas de rareté, seuils de montée : **en configuration**. Ils vont bouger après chaque playtest.

### 5.6 Back-office du pool

Remplace l'écran de curation des Shorts. Il doit permettre de :
- voir la vague de la semaine avec le rang d'attente et la rareté attribuée ;
- exclure un non-film passé à travers le filtre ;
- corriger une donnée avant le Tape Report et relancer un calcul ;
- suivre la taille du pool et le seuil de sortie.

### 5.7 Mesures à instrumenter pour les playtests

Les mesures du M§20 doivent pouvoir se lire sans requête à la main : part du multi venant des combos, programmations contenant un petit film, écart p90/p10, combo le plus joué, écart actif/occasionnel sur les 5 meilleurs films possédés au verrouillage, programmations reconduites sans modification, taille du pool. Plus les taux réels de drop (boîtiers, stickers, raretés) comparés aux taux configurés.

### 5.8 Contraintes front reconduites ♻️

Les règles de l'embed YouTube restent : lecture automatique en muet, une seule vidéo sonore à la fois, image de repli pendant le chargement, 5 lecteurs montés au maximum, jamais de vidéo sur une pièce qui tourne en 3D, bandeau de démarrage masqué, `100dvh`. **La bande-annonce passe dans une télé 4:3** : écran de 300 × 225 px sur un téléphone de 375 px, le 16:9 en bandes noires (300 × 169). Rien sur le lecteur sauf le voile TRACKING ; les touches SON, INFOS et EJECT sont sur le magnétoscope, sous la télé. Le lecteur est chargé en caché dès le tap sur ▶ LECTURE (brief cassette, piste D).

### 5.9 Devenu obsolète

Jury IA Gemini et son benchmark, contrôle `HEAD /shorts/{id}`, filtres anti-compilation, chaînes curées, soumissions de Shorts, cron Lost Media, seuils de rareté par vues, thèmes et archétypes de Shorts. Le code correspondant peut être retiré ou laissé dormant : décision d'Antigravity.

---

## 6. Dépendances et points ouverts

| Priorité | Sujet | Bloque |
|---|---|---|
| 🔴 P0 | Source du Top 20 hebdo sans CBO, et son plan B | Le Tape Report |
| 🔴 P0 | Couverture d'api-cinema sur les petites salles | La taille du pool |
| 🔴 P0 | Filtre des non-films | L'entrée dans le pool |
| 🔴 P0 | Licence TMDB et droits des affiches (M§19) | Le lancement public |
| 🔴 P0 | **Playtests du fun jetons × multi** (Thibaut) | Les valeurs de tous les barèmes |
| 🟠 P1 | Injection des nouveautés : au verrouillage ou mercredi 15h (M§10.2, à revoir avec le verrouillage du dimanche) | Le calendrier (§5.2) |
| 🟠 P1 | Signal d'attente et seuils de montée de rareté | La rareté |
| 🟠 P1 | Onboarding, quêtes | Les écrans `/tutorial`, `/quests` |
| 🟡 P2 | Packs thématiques, box sets | — |

---

## 7. Feuille de route

### Phase 0 — Valider les données et le fun

1. **Phase manuelle** ✅ 04/12 : Thibaut alimente le pool (40 à 60 films, import par identifiant TMDB) et saisit chaque mercredi les entrées, le rang et le nombre de salles ; les jetons se lisent sur les entrées (M§2.5). Brief : [`PROMPT_ANTIGRAVITY_PHASE_MANUELLE.md`](../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PHASE_MANUELLE.md). Les études de données (source du Top 20, couverture d'api-cinema, signal d'attente à J-8) passent avant l'automatisation, après les premiers playtests.
2. **Playtests** : Thibaut fait jouer de vrais joueurs sur de vraies semaines de sorties. Mesures du M§20, et surtout : les joueurs jubilent-ils au reveal d'un boîtier ou d'un sticker ? Cherchent-ils les combos d'eux-mêmes ?
3. **Recalcul** du modèle de score et de l'économie avec le vrai catalogue de stickers.
4. **Brief d'intégration pour Antigravity**, à partir de cette spec et des planches validées.

### Phase 1 — V1 jouable

Dans cet ordre, pour avoir la boucle hebdo le plus tôt possible :
1. **Pool de films** : entrée, traits figés, rareté, statuts, relevé des séances, archivage, back-office.
2. **Cassettes et tirage** : boîtiers par paliers, stickers bonus, packs, reveal, Vidéothèque, fiche film. Cassette avec affiche et stickers en 3D.
3. **Ma programmation, verrouillage et Tape Report** : la boucle hebdo complète, avec le détail du score.
4. **Box-Office Hebdo** et Hall of Fame.
5. **Ciné-Clubs.**
6. **Échanges, craft, recyclage** adaptés à l'exemplaire et au gel.
7. **Onboarding, quêtes, succès**, vitrine et partage du Tape Report, parrainage, push.

### Phase 2 — Après la V1

Location, poules de 20 avec montées et descentes, packs thématiques, battle pass, appli native, puis monétisation après revue juridique (M§19).
