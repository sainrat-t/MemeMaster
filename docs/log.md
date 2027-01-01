# Journal des modifications (OKF Log)

Historique chronologique des évolutions du bundle de documentation **ShortMasters** (du plus récent au plus ancien).

## 2027-01-01 (La visite du cinéma remplace l'ancien tutoriel)
- **Thibaut** : l'ancien tutoriel est trop linéaire et dit parfois faux. Boby doit présenter le cinéma en se déplaçant avec le joueur, sans SKIP : un pack, un film programmé, la collection, puis le téléphone. Le jeu s'appelle FilmIsland.
- **Claude** : codé (`monde/accueil.ts`, `VisiteCinema.tsx`, `TutorialPage.tsx`). La page d'accueil montre un palace, la visite le vrai cinéma.
- **Thibaut** : « Le tuto est très bien. » Il manque le but, les combos, le multi et la semaine, à comprendre avant le premier pack. Idée : une séance d'Erickson façon « C'est pas sorcier », avec une pub pour son blog, et la précision que ce sont les entrées en France.
- **Claude** : film « C'est pas piquant ! » codé, dix phrases, une maquette chacune. Aussi : le carton du bureau ouvre la Vidéothèque pour de bon, la bulle de la cabine n'apparaît qu'en haut de l'escalier, et choisir un film pour une salle se fait sur les étagères actuelles de la Vidéothèque. Verdict attendu sur le film.

## 2027-01-01 (Dialogues au toucher ; Boby à la maison, à la poste et au port)
- **Thibaut** : les phrases ne doivent pas passer toutes seules, on touche pour lire la suite. Faire ensuite la maison, la poste et le port.
- **Claude** : fait pour tous les dialogues du village (Boby, Floyd, Joseph, Émile). S'éloigner coupe l'histoire ; après la dernière phrase, partir suffit. Trois rencontres codées. Boby change de place au village seulement quand on ne le voit pas. Verdict attendu. Restent : bureau, hall et première salle.

## 2027-01-01 (Boby croisé par hasard : vidéoclub et Ciné-Club)
- **Thibaut** : « Oui, passe à Boby », après avoir vu la façade du cinéma de départ.
- **Claude** : deux premières rencontres codées (`monde/rencontres.ts`, `i18n/repliquesRencontres.ts`), retenues sur le compte (`boby_met` dans les préférences, sans migration). Coupé par le téléphone, Boby reprend à la phrase interrompue. Un joueur qui a déjà un club entend « Donne plutôt le code de ton club à tes amis ! ». Verdict attendu. Restent : maison, poste, port, bureau, hall et première salle.

## 2027-01-01 (Le cinéma de départ)
- **Thibaut** : le premier cinéma doit être bricolé et un peu de travers, fierté de Boby. On en achètera d'autres ensuite, purement cosmétiques, avec toujours le bureau et les 5 salles. Hall et salles : « vraiment nickel ». Tout le monde repart de celui-ci, ses objets appartiennent au joueur, et chacun des trois niveaux aura sa façade.
- **Claude** : codé et branché partout (`cinemas.ts`) : village, hall, salles, « Ma programmation », Tape Report, accueil, photos du Piquant. Première façade : une grange au pignon de planches. Les dix objets du hall sont séparés du bâtiment (`objetsCinema.ts`) ; l'écran pour les déplacer et l'inventaire restent à faire. Façade acceptée par Thibaut.

## 2027-01-01 (La cabine du « Chat Mouillé »)
- **Thibaut** : une cabine du capitaine à visiter, avec de quoi dormir, manger, des toilettes et une salle de bain. Joseph y dort de temps en temps : Lazare et lui sont colocataires, et on doit voir que deux personnages y vivent.
- **Claude** : codé (`cabineLazare.ts`, `mobilierBateau.ts`, `sieste.ts`). La cabine du bateau est un peu plus haute au port et pendant la traversée, avec une vraie porte. Joseph dort environ 3 fois sur 10 le jour et 6 sur 10 la nuit ; il n'est alors plus au quai. Cinq répliques ajoutées sur leur vie à deux, cinq paroles en dormant. Verdict attendu.

## 2026-12-30 (Visites d'îles : Lazare et le billet)
- **Thibaut** : où déclencher une visite sans noyer le jeu ? Choix : Lazare, plus un billet au Courrier. Demande aussi une fausse attente animée, le bateau en 3D sur une mer de dessin animé.
- **Claude** : codé sur la base d'Antigravity. Le Ciné-Club se visite librement, les autres sur invitation (7 jours). Retirés : le bouton de FloydBook, la section des Paramètres et la saisie d'un code. Corrigé : un lien d'invitation ouvert sans être connecté perdait l'île.
- **Thibaut** : traversée « très très bien », sauf la bouée de la proue, qui traverse le mur, et l'écume, trop cheap. La feuille de Lazare doit avoir le haut en silhouette de bateau et un son de corde, de vague et de cloche. Inviter ne marche qu'avec le pseudo exact, et le partage de lien ne marche pas.
- **Thibaut** : pas de recherche par premières lettres, pour éviter les invitations à tout va.
- **Claude** : fait, avec pseudo exact (5 invitations au plus, une par jour et par joueur) et QR code. Le lien visait une ancienne adresse Wi-Fi, et sa confirmation s'affichait derrière la feuille. **Thibaut** : le haut de la feuille est validé ; les vagues du bas sont retirées à sa demande.

## 2026-12-30 (Tri de colis : le tampon, les tapis roulants, les fonds)
- **Thibaut** : Floyd donne un tampon à la première rencontre, comme Joseph sa canne ; on l'a en main quand le tri se lance ; des tapis roulants à la place du stand ; un fond qui change de couleur à chaque niveau, avec subtilité, plutôt derrière Floyd.
- **Claude** : codé. Migration `0029_postal_stamp` : ceux qui ont déjà joué doivent aussi aller chercher leur tampon. Sept fonds pour sept niveaux : « rouge irisé » et « rouge brillant » n'en font qu'un. Planche : `design/tri-colis/fonds-par-niveau.png`.
- **Thibaut** : que les casiers derrière Floyd se remplissent au fil des niveaux, en partant d'un seul petit colis.
- **Claude** : codé. Colis, lettres, cadeaux, rouleaux, peluches de flamant, puis des piles de chaque côté de Floyd ; ils surgissent juste après l'annonce du niveau.

## 2026-12-30 (Harmonisation pêche / tri de colis & retrait des packs à thème)
- **Thibaut** : après test sur 6 parties (90 Bobines à la pêche vs 373 au tri de colis), remonter le milieu de courbe de la pêche et baisser très légèrement les derniers niveaux du tri de colis. Confirme aussi qu'il n'y a pas de pack à thème.
- **Antigravity** :
  - Pêche (`fishing_prices`, manifeste §22.9) : Common `8`, Uncommon `15`, Rare `30`, Epic `50`, Legendary `85`, Mythic `150`, Iconic `300`, et exceptionnels `200 / 350 / 1 000`.
  - Tri de colis (`postal_pay` & `PAIE_DEFAUT`, manifeste §22.10) : `[1, 1, 2, 3, 5, 7, 9]` Bobines par colis (-1 sur les niveaux 5 à 7).
  - Mentions de packs à thème / thématiques supprimées du manifeste, de `SPEC_V1.md` et des epics.

## 2026-12-30 (Tri de colis : la difficulté)
- **Thibaut** : 80 colis d'affilée, une partie sans fin. Les défauts se voient trop (le timbre manquant est en rouge), tous les colis sont des cubes, le temps gagné est trop large, et « Commun » ou le nombre de colis ne se comprennent pas.
- **Claude** : 7 niveaux, à 0, 5, 10, 16, 23, 31 et 40 colis, chacun annoncé avec sa nouveauté : 11 formes de colis, autocollants barrés, faux timbres au canard, défauts de plus en plus petits. Le temps rendu passe de 2,6 s à 0,5 s, puis à zéro au 55e colis ; chrono de 30 s au plus ; une erreur coûte 5 s. Les raretés disparaissent : chaque colis rapporte des Bobines, selon le niveau.
- **Thibaut** : baisser la paie des premiers colis, trop faciles ; le reste est très bien. Paie retenue, du niveau 1 au 7 : 1, 1, 2, 3, 6, 8, 10 Bobines par colis.
- **Claude** : calculé, sans joueur réel : un joueur qui atteint les faux timbres (16 à 22 colis) à chacune de ses 3 tournées gagne environ 95 Bobines par jour.

## 2026-12-29 (Tri de colis chez Floyd)
- **Antigravity** : première version du mini-jeu, du registre de la Poste, des tournées côté serveur (3 par jour, migration `0028_postal`) et des trophées Pêcheur et Postier.
- **Thibaut** : les colis ne sont pas beaux et sont trop zoomés ; vérifier le gameplay, et rendre « Renvoyer » vraiment satisfaisant.
- **Claude** : colis, cadrage et animations refaits. Corrigé : le premier « Renvoyer » faisait disparaître la 3D et gelait le chrono. Le tampon de Floyd frappe le colis en 3D ; le chrono attend pendant les animations ; la bonne réponse s'éclaire après une erreur ; une croix termine la tournée et garde les colis triés. Seuils, temps et gains inchangés.

## 2026-12-29 (Box Office — « Le Piquant » dans l'app)
- **Thibaut** : feu vert pour coder le blog ; les objets attendront.
- **Claude** : page `/box-office` refaite (la une et sa photo 3D, « Ton cinéma », exploits, top 10, tirages, journal de voyage), Bobines du top 10 à prendre sur la page, « Attention, spoiler » avant la séance, « Blog hors ligne » sans serveur. Migration `0025_box_office_rewards`. Essayé sur une copie de la base : 48 semaines et 41 cinémas inventés.
- **Thibaut** : l'aperçu du journal montre les 3 dernières semaines strictes, avec une photo par semaine même pour un même gagnant ; le pseudo s'ajoute sur chaque photo, aperçu et grande carte.
- **Thibaut** : le matériel de reporter d'Erickson dans un coin du vidéoclub, et à la télé une fausse interview du dernier gagnant, chacun dans sa chaise de réalisateur.
- **Claude** : les deux sont codés. La télé reste sur la neige tant que le joueur n'a pas vu son Tape Report.
- **Thibaut** : le coin d'Erickson passe à gauche, avec de l'espace autour ; le Rayon des échanges, moins important, passe à droite.
- **Thibaut** : Le Piquant se lit au bureau d'Erickson ; le panneau Box Office quitte le hall du cinéma. L'icône du téléphone devient le logo du blog, au trait des autres icônes. L'appli s'appelle « Le Piquant » partout ; « box-office » ne désigne plus que le vrai classement des films.
- À trancher : le maximum de 5 000 Bobines au-delà de 1 000 joueurs, et l'égalité (les deux gagnent). Pas codés : objets, page de festival, décor du Nouvel An.

## 2026-12-29 (La pêche)
- **Thibaut** : lancement de la pêche. Joseph donne la canne au premier contact, on pêche tout le long du ponton, et un mini-jeu en 2D façon Super Nintendo (grille de 20 × 20) fait diriger le ver. Plus on descend, plus le poisson est rare. Des appâts à gagner, en nombre limité par jour. Le reste du gameplay est laissé à Claude.
- **Thibaut, après essai** : « c'est très bien ». Le ver n'est pas mangé : c'est lui qui agrippe le poisson et le remonte. Une musique tropicale.
- **Claude** : mini-jeu, lancer et prise en 3D, 16 espèces, musique marimba et kalimba, serveur (migration `0026_fishing`). Règles au manifeste §22.9. Équilibre vérifié sur 300 parties simulées par profil : un joueur qui fonce atteint 38 m en moyenne ; un robot très prudent atteint 103 m et trouve l'iconique dans 8 % des parties.
- **Thibaut, deuxième essai** : pas de ver en 3D autour de la prise (« vraiment trop moche »), seulement le poisson. Plus de difficulté : deux étages par rareté. Des poissons très rares, absents de la plupart des parties.
- **Claude** : 14 étages, trois poissons exceptionnels (Thon d'or, Requin fantôme, Mégalodon). Sur 300 parties simulées, un robot très prudent descend à 155 m en moyenne en 79 secondes, prend un mythique dans 14 % des parties et un iconique dans 1 %.
- **Thibaut** : des modèles 3D de poissons plus sympas.
- **Claude** : les 19 poissons refaits en figurines, chacun avec sa silhouette, son regard, sa bouche et ses nageoires ; ils ondulent dans les mains du joueur. Verdict attendu.
- **Thibaut** : le but est de battre son record. Un carnet chez Joseph (collection et historique). Chaque prise donne son prix en Bobines, sans vente, et la taille ne sert qu'au record. Tarifs validés.
- **Claude** : carnet `/peche` et fiche `/peche/:espece`, gain à chaque prise, poissons exceptionnels tirés au sort par le serveur (migration `0027_fishing_bobines`).
- **Thibaut** : dessins en pixels à refaire d'après les figurines ; les trois poissons uniques doivent sauter aux yeux ; le compteur de Bobines doit grimper avec des « cling » ; dans le carnet, le prix est secondaire.
- **Claude** : 19 dessins en pixels refaits, entrée en scène, halo et sillage des trois poissons uniques, compteur qui grimpe après une prise, prix discret dans le carnet. Verdict attendu.
- **Thibaut** : le fil ne doit plus traverser le personnage, à tester sur toutes les espèces (héron, crocodile) ; les PNJ proches applaudissent une prise.
- **Claude** : la canne s'arme sur le côté. Mesuré sur les 10 espèces, sans chapeau et avec 12 chapeaux : ni le fil, ni le bouchon, ni la canne ne touche le corps. Les habitants proches se rassemblent derrière le joueur et applaudissent.
- **Thibaut** : « c'est vraiment parfait ». **Joseph et la pêche validés le 29/12.**
- **Claude** : manifeste §22.9 mis au propre (tableau des 19 poissons : profondeur, taille, gain).
- **Thibaut** : dans le carnet, les poissons ne s'affichent pas toujours ; la partie remplie de la jauge pourrait être un poisson.
- **Claude** : corrigé, la photo des figurines gardait la courbure du village et le poisson sortait du cadre quand on venait du port. La jauge est un poisson vert qui s'allonge avec le record.
- **Thibaut** : on ne pêche plus depuis le ponton, seulement au bord du quai, à côté de Joseph. **Fait.**
- À trancher : comment gagner des vers, le nombre par jour. Avant le lancement : le serveur croit l'app sur l'espèce ordinaire et la profondeur.

## 2026-12-29 (Lazare)
- **Thibaut** : une longue-vue dans la main de Lazare, à la place de la canne à pêche. **Validée.**

## 2026-12-29 (Joseph, le pêcheur)
- **Thibaut** : nouveau PNJ, Joseph le serpent, marin pêcheur très sympa qui zozote, à lunettes, intello de la pêche et grand ami de Lazare. Il donnera au joueur la canne à pêche ; le système de pêche viendra plus tard.
- **Claude** : Joseph modelé en code (`app/src/poc/scene/village/joseph.js`) et posé au bord du quai, avec 13 répliques zozotées. Lazare a deux répliques de plus, sur leur amitié. **Validé par Thibaut le 29/12**, apparence, place et répliques.

## 2026-12-28 (Lazare et son port)
- **Thibaut** : nouveau PNJ, Lazare le jaguar, capitaine qui déteste l'eau. Look validé. Il se tient sur son bateau, accessible par un long ponton en bois qui mène à une petite zone portuaire.
- **Claude** : port construit dans le village 3D (`app/src/monde/port.ts`, `portPlan.ts`), Lazare à bord avec 13 répliques. Propositions à valider : le nom du bateau (« Le Chat Mouillé »), les répliques. Les traversées restent à concevoir.
- **Thibaut, retouches** : phare agrandi, faisceau adouci, parapluie accroché au mât comme un abri. On entre dans la cabane et dans le phare, vides pour le moment (`interieursPort.ts`) ; un sens interdit barre l'escalier du phare. Cordes du mât dégagées du parapluie, crabe de la plage masqué depuis le port. **Port validé par Thibaut le 28/12.**
- **Thibaut** : ondes à plat autour des poteaux du port, petites, discrètes et un peu ondulées, pour ancrer le ponton dans l'eau. **Validées.** Planches du quai refaites : joints toujours décalés d'une rangée à l'autre. **Validées.**

## 2026-12-28 (Box Office — idéation du blog d'Erickson)
- **Thibaut** : le Box Office devient le blog d'Erickson, geek des cinémas des îles de l'archipel. Il ne parle pas des films et n'affiche jamais le vrai Top 20. Les vainqueurs recevront une récompense, nature à trancher. Sans serveur : message « blog hors ligne », pas de données inventées. Manifeste §11.2. Rien n'est codé.
- **Thibaut, angle choisi** : Erickson reporter, qui va chaque mercredi au cinéma vainqueur (photo 3D avec le gagnant), et collectionneur en second trait. Le nom du joueur accompagne toujours celui de son cinéma. Pas de nom de cinéma à choisir : « Le cinéma de @pseudo ».
- **Thibaut, look choisi** : « le blog du geek », avec les exploits, les tirages et une version pour un événement de Nouvel An. Maquettes dans `design/blog-erickson/`, à valider.
- **Thibaut, retour** : les textes ne faisaient pas assez blog ciné, et il faut une page d'événement avec des objets spéciaux (mobilier, tenues). Maquettes refaites : textes en critique de cinéma, titres en panneau de fronton, page « Festival du Nouvel An ». Propositions à valider : 4 objets débloqués par les points cumulés (2 000 à 14 000, seuils non calibrés) et un meuble réservé aux 3 premiers. Objets 3D d'essai dans `design/blog-erickson/objets-festival.js`, hors de l'app.
- **Thibaut, règles du festival** : un objet gratuit pour avoir rejoint l'événement, des paliers de points pour d'autres, le plus rare aux 5 % de tête. Et une rareté pour tous les objets, vêtements et mobilier.
- **Claude** : carte des îles en parchemin de pirate, moteur de textes prototypé et rejoué sur les semaines 43 à 51 de la base de test, échelle de rareté proposée (manifeste §22.3). Rien dans l'app.
- **Thibaut, la carte** : moins pirate, un archipel de beaucoup de petites îles, zoomé dans le blog et en plein écran au toucher, toutes les semaines de l'année, remise à zéro au Nouvel An, retour sur une île déjà visitée. Maquette refaite avec 53 îles rendues par le moteur 3D (`archipel-3d.js`, `annee.py`, `carte_archipel.py`).
- Trajets corrigés : le ferry va d'un rivage à l'autre et contourne les îles (`routes.py`). Les vieilles routes se regroupent, les récentes s'écartent.
- **Thibaut, la carte devient le journal de voyage d'Erickson** : seulement les îles numéro 1 de l'année, le trajet de l'une à l'autre, une photo d'Erickson sur chaque île, et un dézoom au fil des semaines. Maquettes des semaines 2, 20 et 50 (`annee.py`, `cadrages.py`, `carte_journal.py`, `journal-3d.js`, qui remplacent `carte_archipel.py` et `archipel-3d.js`). Rien dans l'app.
- **Thibaut : « encore difficilement lisible »**. Version allégée en prototype jouable (`design/blog-erickson/prototype/`) : îles rangées en spirale dans l'ordre du voyage, passé pâli, quatre photos et trois trajets seulement, toutes les photos d'une île au toucher, semaines à rembobiner. **Validée par Thibaut le 28/12**. Le canevas et les aperçus du blog reprennent cette carte ; `cadrages.py` et `vues.json` supprimés. Rien dans l'app.
- **Thibaut, quatre décisions** : le blog s'appelle « Le Piquant » ; le numéro 1 gagne des Bobines et un objet ; les objets ont les sept raretés des cassettes, et les pièces communes ne sont plus toutes offertes ; première victoire et semaine ordinaire sont des cas courants, donc beaucoup de phrases différentes.
- **Claude** : textes réécrits en phrases simples (`textes.mjs`), récompense ajoutée à la une, page « Quand c'est toi le numéro 1 », deux objets d'essai en 3D (`prix.js`). Propositions à valider : la une encadrée (Mythic), Le Piquant de cristal (Iconic). Rien dans l'app.
- **Thibaut** : 250 Bobines, trop peu pour battre 1 000 joueurs. Le numéro 1 en gagne 5 000. Calcul selon le nombre de joueurs : validé ensuite (5 Bobines par cinéma classé, 500 au minimum).
- **Thibaut** : tout le top 10 gagne des Bobines (2 500, 1 250, puis 500 du 4e au 10e, pour 1 000 joueurs). Ajouté au classement et à la carte « Ton cinéma » des maquettes. Rien dans l'app.

## 2026-12-28 (stickers — surcharges utiles et noms à l'affiche)
- **Thibaut** : une surcharge ne doit pas ajouter une propriété que le film a déjà ; l'acteur ou le réalisateur ajouté doit être à l'affiche en ce moment sur un autre film.
- **Codé** : `sticker_service.py` (`FilmTraits`, `blocked_sticker_codes`, `specs_for_film`, `load_parametric_sticker_pools`), appelé par `booster_service.py`. Manifeste §5.1 et §5.3, SPEC_V1 §2.5. Les exemplaires déjà tirés ne changent pas.

## 2026-12-23 (Tape Report — la séance)
- **Demande de Thibaut** : revoir la philosophie du Tape Report et le rendre bien plus juteux, d'après les mécaniques de score de *Balatro*.
- **Codé, à valider** 📝 : la séance, les cassettes qui changent, puis le bilan (`components/rapport/`, `pages/TapeReportPage.tsx`), vue 3D `seance`, sons `score…` dans `poc/sound.js`. Le record vient des semaines du serveur, plus du navigateur. Manifeste §15.
- **Corrigé** : `Cassette3D.js` donnait un vernis à un matériau toon, dont le shader ne compilait plus ; la coque d'une cassette qui monte de rareté reprend sa couleur.
- **Bilan** : « Tes meilleurs coups » devient « Ce qui t’a fait gagner le plus » : image de l’objet (boîtier, sticker, affiches du combo), nom, points gagnés, raison en clair. Le choix de la semaine passe sous l’en-tête (il coupait le titre) et porte le même libellé que BobyOS, « Semaine du 16 décembre ».
- **Trio** : les trois personnages fêtent aussi les bons coups dans les salles.
- **Accès au Tape Report** : plus de bouton en haut de l’écran du village, il n’ouvrait que des résultats déjà vus. Restent le lancement automatique, le téléphone, BobyOS, le Courrier et FloydBook. Le télégramme de FloydBook se touche : chez soi il ouvre le Tape Report de la semaine (la flèche ramène au profil), chez un autre ses cinq salles.
- **Corrigé** : la fiche des cinq salles d’un joueur affichait « 0 jetons » et les codes des stickers à la place de leurs noms.
- **Mur de FloydBook** : les publications (programmation, télégramme, timbres) sont triées de la plus récente à la plus ancienne. La lettre scellée d’un autre joueur reste en tête, la publicité en bas.
- **Historique de test** : `python -m app.db.demo_historique` ajoute les semaines 43 à 50 à JeanPipou et à ses rivaux (46 sans programmation pour JeanPipou), avec le vrai moteur de score ; `--effacer` les enlève.
- **Données de test** : `python -m app.db.demo_tape_report` (développement seulement) crée la semaine 51 et laisse le rapport de JeanPipou non lu ; `--rejouer` le remet non lu.
- **Corrigé** : un film archivé joue sa « Dernière séance » dans un seul Tape Report. Avant, il revenait chaque semaine. Un film ressorti puis archivé à nouveau redevient une nouvelle (`_archives_deja_annoncees`, `tests/test_archives_une_seule_fois.py`).
- **Thibaut** : la version livrée est bien et sert de base, mais il manquait une phase d'idéation. Elle s'ouvre maintenant ; rien de plus à coder avant ses choix.
- **Thibaut, premiers choix d'idéation** : regarder les combos s'enchaîner, c'est déjà jouer. Pas de score à battre affiché dès le début ; la jauge reste à la fin. En lecture normale, laisser plus de temps pour comprendre les stickers et les combos. Passer d'un film à l'autre par un travelling très rapide, de gauche à droite, de la salle 1 à la salle 5. Mettre les membres du club dans la salle et les faire interagir. À maquetter 📝.
- **Maquette animée, à valider** 📝 : https://claude.ai/artifact/9cYWqgKidBZ3m44kUjEY4o (sources `design/tape-report/seance/`, hors de l'app). Une salle par film avec sa couleur, travelling filé, sticker qui se décolle et monte sur l'écran avec son effet, cinéma en coupe pour les combos, trois membres du club dans la salle. Durée réglable : 51 s par défaut, 44 s avec des stickers déjà vus.
- **Thibaut** : maquette validée (« très, très bien comme ça »). Les amis assis avec le joueur sont tirés au sort dans son Ciné-Club ; les autres membres sont assis dans les salles 1 à 5 et peuvent réagir.
- **Codé, à valider** 📝 : la séance salle par salle dans l'app (`chronologie.ts`, `projecteur.ts`, `public.ts`, `monde/seance.ts`). Le joueur est au milieu, un membre de chaque côté. Au score final, tout le club est dans la grande salle. Un sticker déjà expliqué une fois sur l'appareil reste moins longtemps à l'écran. Réactions automatiques.
- **Thibaut**, après essai dans l'app : les salles doivent être pleines ou vides selon les entrées du film ; l'attente se fait devant les salles, pas dans la salle 1 ; un sticker déjà vu passe plus vite ; les personnages étaient saccadés.
- **Codé, à valider** 📝 : public selon le palier d'entrées (`affluence`), attente dans le hall devant les cinq portes puis entrée par la porte de la première salle, lecture des stickers en 4 temps (1,25 s, 0,9 s, 0,65 s, 0,42 s), trio en 3D (`monde/rangee.ts`) et public en vignettes animées (`monde/foule.ts`).
- **Codé** : sans programmation, le Tape Report joue quand même les cassettes du joueur qui changent (essai : `/tape-report?demo=1&sans=programmation`).

## 2026-12-23 (monnaie — nouvelle Bobine « pièce frappée » et harmonisation des CTA Île C)
- **Thibaut** : validation de la **proposition 2 (« Pièce frappée »)** comme visuel unique de la Bobine (face dorée `#f9c846`, tranche ambre cannelée `#c77e14`, contour/ajours encre cacao `#4c3c33`, moyeu crème `#f7f3e1`, viewBox 64) et du pack d'harmonisation des CTA Île C (**Option A** bouton or + timbre `--ink`, **Variante 1** capsule sombre `ilec-reels--header`, **Option 3A** capsule La Place → `/shop`).
- **Design system & docs** : `app/public/ile-c/bobine.svg`, `design/ile-c/design-system/project/assets/Bobine/bobine.svg` & `README.md`, `design/bobine/bobine.svg` & `README.md`, `design/ile-c/design-system/build/tokens_src.py` (`--reel-edge`, `--reel-line`), `bundle.base.css` (`ilec-reels--header`, `ilec-btn--price`, `ilec-chip--price`, `ilec-pill--reels`), `components.py` (`CompteurBobines`, `Bouton`, `Pastille`), `project/README.md`, maquettes `Main.dc.html` & `Telephone.dc.html`, régénération + synchronisation `app/src/styles/ile-c/`.
- **Code app** : briques unifiées dans `app/src/ui/CompteurBobines.tsx` (`CompteurBobines`, `BoutonBobines`, `PuceActionBobines`, `PastilleBobines`), suppression des anciens SVG doublons (`IconeBobine`, `BobineIconSmall`, `SpoolIcon`/`ShardIcon` migré vers `/ile-c/bobine.svg`), harmonisation de `HomePage`, `TapesCaddyPage`, `ShopPage` (suppression du doublon sous-titre), `OpenBoosterPage`, `TapeDetailPage` (feuille de recyclage migrée en Île C), `QuestsPage`, `CraftPage`, `SwapPage` / `Comptoir` / `pieces.tsx`, nettoyage de `BoxSetCompleteSheet` (fin de `SPOOLS`), `homeKit.tsx` (`HeaderShardsLink`) et des `useBobines()` inutilisés dans les pages Programmation.

## 2026-12-23 (packs — stock max 3 et ordre de consommation gratuits avant bonus)
- **Thibaut** : le stock maximal de packs gratuits passe à **3** (toujours 1 toutes les 4 h) et les **packs gratuits en stock sont désormais consommés en premier** à l'ouverture, avant d'entamer le stock de packs bonus (pour relancer la jauge de recharge immédiatement).
- **Codé** : `booster_service.py` (mode `auto`), `constants.py` (`booster_max_charges = 3`), migration `0023_booster_max_charges_3.py`, `OpenBoosterPage.tsx` (`packs.charges > 0 ? 'recharge' : 'bonus'`), `usePacks.ts`, tests unitaires et d'intégration. Manifeste §0.2 et §6.1, SPEC_V1 §3.1 mis à jour.

## 2026-12-22 (game design — le Ciné-Club est un salon)
- **Thibaut** : le Ciné-Club est un lieu de rencontre, pas une ligue. Tableau avec ses clubs, classement pour regarder les autres, post-it, entrée par code et départ libre, scores du club au Tape Report. Visite de l'île d'un ami en décalé, avec les cosmétiques.
- **Duels retirés pour le moment**, avec la saison, les points et le champion. Le code serveur reste en place.
- **À trancher** : présence en direct dans la maison du club.
- Manifeste §11.3, §20 et §22.5 ; SPEC_V1 §4.2 marquée à refondre.
- **Thibaut, après la première maquette** : toute la messagerie passe par les post-it d'un seul grand tableau où l'on se déplace. On choisit où poser, même par-dessus les autres. Une couleur unique par membre, donnée à l'arrivée, sans changement possible. Rien chez les membres. La programmation d'un membre réutilise le composant du Box Office (feuille de `BoxOfficePage.tsx`). Le reste est validé.
- Maquette v2 (11 planches) : https://claude.ai/artifact/8M1j3yFLLZaWw4aS1wB5Cj.
- **Thibaut** : on peut retirer son post-it, jamais celui d'un autre ; le tableau garde les 100 derniers. La couleur tirée au sort est un secret : jamais annoncée ni expliquée dans l'app.
- **Codé** : `/cinema` (tableau, classement), `/cinema/clubs`, `/cinema/creer`, `/cinema/rejoindre/:code` ; scores des clubs à l'étape Classement du Tape Report ; vrais post-it sur le tableau 3D de la maison du club ; pastille sur le téléphone quand un post-it est nouveau. La feuille « Programmation » est sortie du Box Office (`components/FeuilleProgrammation.tsx`) et sert aux deux.
- Serveur : `club_board_service.py`, routes `club_board.py`, migration `0021_club_board`, tests `test_club_board.py`. Les duels sont éteints par `cine_club.duels_enabled`. Les codes d'invitation ont toujours 8 caractères, sans 0/O ni 1/I/L.
- **Tableau 3D allégé** : des traits à la place du texte et une image deux fois plus petite. Avec 100 post-it, le premier dessin passe d'environ 90 ms à 4 ms (Mac M1, pas encore mesuré sur téléphone).
- **Proposé, à valider** 📝 : le plus ancien membre remplace un créateur qui part, un club vide ferme, quitter un club annule l'offre d'échange qu'on y avait, on retrouve sa couleur en revenant sauf si elle a été reprise.
- Une visite ne laisse plus de mot chez l'ami (§22.5) : tout passe par le tableau.

## 2026-12-22 (village — stand d'ouverture, PNJ, téléphone)
- **`/open`** : un seul décor, le stand, du pack fermé à la dernière cassette, avec Boby derrière le comptoir (`monde/BobyComptoir.tsx`). Trois tons (bois, vert d'eau, crème), validés par Thibaut. Le guichet du village et la Boutique reprennent le même stand. L'ancien `TicketBoothStage` est supprimé.
- **Plus de sticker garanti par pack** (retrait de la décision du 07/12) : 10 % par cassette, tirage indépendant. Manifeste §5.1 et §6.1.
- **Floyd et Erickson** répondent quand on les touche (`i18n/repliquesPnj.ts`), sans jamais donner d'information de jeu.
- **Terrain** : embouchure de la rivière et plage redessinées, plus de coquillages.
- **Téléphone** : le personnage le sort de sa poche avant que l'écran s'ouvre, et le range à la fermeture ; sans animation si le joueur a réduit les mouvements.

## 2026-12-22 (refonte — appli Box Office en design system Île C)
- **Thibaut valide le contenu de l'appli Box Office** (`/box-office`, alias `/club/hall-of-fame`, 100 % jetons Île C, `BoxOfficePage.tsx`) :
  - **Semaine** : positionnement perso du dernier Tape Report (`Top 1 / 5 / 15 / 50 %`), **Top 10 joueurs de la semaine** (portrait villageois 3D avec tenue/chapeau + pastille de rang), et 2 exploits (**Meilleur Coup Indé** sans Top 3 ni Legendary/Mythic/Iconic, et **Plus Gros Braquage** en contribution marginale d'une cassette, avec avatar du gagnant). **Box-Office King** est masqué car redondant avec le #1 du Top 10. Cliquer sur un joueur du Top 10 ou un exploit ouvre sa programmation complète des 5 salles.
  - **Événements** : suivi du classement cumulé des événements mensuels à thème (opt-in) ; si aucun événement n'est en cours, **Boby explique** les événements dans sa bulle (`BulleBoby`).
  - **Tirages** : tirages **Iconic** (pastille blanc nacré à reflets bleus) et **Mythic** uniquement, avec cassette (boîtier + stickers), joueur et heure ; cliquer sur un tirage **rejoue l'animation 3D** (`StudioStage3D` : cassette → boîtier → stickers). **Aucun God Pack affiché** (feature secrète).
- **Serveur & API** : `GET /api/box-office-hebdo` renvoie `top_players` (Top 10 actifs hors reconductions auto, avec `avatar`) ; `GET /api/hall-of-fame/weekly` renvoie aussi `avatar` ; nouvel endpoint `GET /api/box-office-hebdo/lineup/{user_id}` (semaines publiées uniquement, avec `avatar`) ; `GET /api/hall-of-fame` exclut définitivement `god_pack`, supporte `pull_type=pulls` et enrichit chaque tirage avec boîtier, stickers (+ positions), affiche et métadonnées film pour le replay 3D. Aperçu BobyOS aligné sur `pulls`.
- Manifeste §11.2 et §11.4, SPEC_V1 §4.1, §4.3 et §4.7, et `PROMPT_ANTIGRAVITY_NAVIGATION_ILE_C.md` mis à jour.

## 2026-12-22 (game design — échanges au comptoir d'Erickson)
- **Thibaut** : une offre pour tout le monde et une dans le Ciné-Club au plus ; offre directe à un membre ; cassettes débloquées à l'expiration ; retrait de la file à l'aveugle ; l'autre joueur prévenu d'un refus ou d'une annulation ; programmée et en échange s'excluent ; Bobines une fois par jour ; **fin des fragments de pack** ; choix de la cassette dans la Vidéothèque.
- **Proposé, à valider** : l'échange en décalé, le nom « Rayon des échanges », l'aveugle dans la place « pour tout le monde », 24 h de plus pour valider une réponse, les réponses en attente comptées dans les 5 du jour.
- Serveur : `trade_service.py`, `trade_locks.py`, migration `0020_trade_counter`, tests `test_trade_counter.py`. Manifeste §8 et §12, SPEC_V1 §4.4. Maquette : https://claude.ai/artifact/26w9gXrtZFgXP2RmNqC4F6.
- **Retour chez Erickson** : un échange conclu en l'absence d'un joueur l'attend au comptoir ; il prend sa cassette à son retour, et c'est là que l'animation se joue (`POST /api/trades/{code}/collect`).
- **Écrans codés** d'après la maquette : comptoir, « À qui ? », Rayon des échanges, réponse, validation, retour, aveugle, et l'animation de l'échange. Anciennes pages `SwapLinkPage` et `SwapReceivedPage` remplacées par `SwapOffrePage`.
- **Joueur sans compte lié** : même comptoir, Erickson l'invite à lier son compte (l'ancien écran verrouillé `GuestLockWall` est supprimé). L'offre au Ciné-Club est possible même seul dans son club. La tête du joueur accompagne son nom au Rayon et à l'échange.
- **Thibaut** : le meuble au milieu du vidéoclub ouvre directement le Rayon des échanges, sans enseigne, avec trois cassettes proposées au plus, tirées au hasard ; un film de ses souhaits passe toujours d'abord.

## 2026-12-22 (game design — stickers sans Score Critique, Séance Express)
- **Thibaut retire le Score Critique du jeu** : Presse unanime devient **Séance privée**, **Navet d'or** change de condition. **File d'attente** et **Ventre mou** entrent au catalogue, qui passe à 23. Coude à coude et Petit Poucet sont écartés.
- **Copie zéro** passe de ×1,5 à **+0,6 multi** (addition demandée par Thibaut, valeur 🧪).
- **Non-stop** devient une surcharge de −45 min, au service d'un combo inverse de Marathon : **Séance Express** (≤ 8 h, +0,5, valeurs 🧪 calées sur le modèle).
- **Circuit Indé** se lit sur les séances du premier jour (moins de 500, seuil à calibrer), plus sur le nombre de salles.
- **4 dessins validés** : Non-stop, Séance privée, File d'attente, Ventre mou (planche `design/stickers/collection-jeu.html`).
- Manifeste §2.3 à §2.5, §5, §9 ; SPEC_V1 ; [`design/stickers/README.md`](../design/stickers/README.md). Brief : [`PROMPT_ANTIGRAVITY_STICKERS_V2.md`](../design/stickers/PROMPT_ANTIGRAVITY_STICKERS_V2.md).

## 2026-12-07 (lexique — « Mon Top 5 » devient « Ma programmation »)
- **Constat de Thibaut** : même hors des effets, l'onglet TOP 5 se confond avec le vrai Top 20 du box-office. Il veut un nom tiré du métier de gérant de cinéma.
- **Décision** : **Ma programmation** ; **Programmation en cours** (verrouillée) et **Prochaine programmation** (à composer) ; onglet **PROGRAMME** ; verbe **programmer** ; effets « sur toute ta programmation ». Écartés : À l'affiche (« affiche » = l'affiche du film), Mes séances et Mes 5 salles (données réelles), la marquise (peu connu). Manifeste (§1.1, §8, §22 et toutes les mentions), SPEC_V1, wireframes v3 et leur README, brief lexique mis à jour.
- Brief : [`PROMPT_ANTIGRAVITY_PROGRAMMATION.md`](../design/lexique/PROMPT_ANTIGRAVITY_PROGRAMMATION.md), qui remplace celui des textes d'effet ci-dessous.

## 2026-12-07 (texte — « Top 5 » retiré des textes d'effet)
- **Constat de Thibaut au reveal** : « +0,1 multi sur tout ton Top 5 » se lit comme les 5 premiers du box-office, à côté du vrai Top 20.
- **Décision** : dans un texte d'effet, on écrit « sur tes 5 films » (et « tes 4 autres films ») ; le classement réel devient « Top 20 du box-office ». « Mon Top 5 » reste le nom de l'onglet et des écrans. Manifeste §1.1, §7, §16 et SPEC_V1 §3.3 mis à jour.
- Brief : [`PROMPT_ANTIGRAVITY_TEXTES_EFFET.md`](../design/lexique/PROMPT_ANTIGRAVITY_TEXTES_EFFET.md) (backend `case_service.py`, front `catalog.js`, `cinemaMeta.js`, ligne Standard du reveal).

## 2026-12-07 (décision — 1 sticker garanti par pack)
- **Constat de Thibaut en tirage** : à 10 % par cassette, 59 % des packs sortaient sans sticker (0,5 par pack, environ 7 par semaine à 2 packs par jour).
- **Décision** : chaque pack pose 1 sticker garanti sur une cassette au hasard, tiré sur la table normale (Epic et plus compris), en plus des 10 % par cassette. Résultat : 1,5 sticker par pack, un Epic ou mieux dans 10 % des packs. Argument de Thibaut : un film perd sa force de semaine en semaine, donc aucun sticker ne reste trop puissant longtemps. Manifeste §5.1 et §6.1, SPEC_V1 §2.5, [README des stickers](../design/stickers/README.md) mis à jour.
- Brief : [`PROMPT_ANTIGRAVITY_STICKER_GARANTI.md`](../design/stickers/PROMPT_ANTIGRAVITY_STICKER_GARANTI.md) (clé de config `guaranteed_stickers_per_pack`, simulation à relancer). La planche `collection-jeu.html` affiche encore les chances d'avant.

## 2026-12-04 (décision — phase manuelle des playtests)
- **Thibaut alimente le pool et les chiffres à la main pour les premiers playtests** ; l'automatisation vient après. Nouveau manifeste §2.5 : pool de 40 à 60 films importés par identifiant TMDB, rareté attribuée à la main, saisie du mercredi (entrées, rang, nombre de salles), **jetons sur paliers d'entrées** (hypothèse : 25 spectateurs par séance), `prime_time` et `prolongation` adaptés, Tape Report publié après validation de la saisie. Renvoi au §9.1, SPEC_V1 §7 Phase 0 mise à jour.
- Prompt pour qu'Antigravity mette à jour les EPICS : [`PROMPT_ANTIGRAVITY_PHASE_MANUELLE.md`](../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PHASE_MANUELLE.md) (EPIC-01 coupé en phase manuelle et automatique, mesure de la semaine configurable dans EPIC-04, publication déclenchée dans EPIC-05, premier playtest avancé juste après le sprint 2).

## 2026-12-04 (lexique — le club devient le Cinéma)
- Avec la DA petit cinéma, **le club devient le Cinéma** : le cinéma de village que gère le joueur (hall, Salle 1 à 5, décor), que ses amis visitent, et le nom de l'onglet. Manifeste §1.1, SPEC_V1 (route `/club`) et brief lexique mis à jour. À trancher : où vivent Ciné-Club, Box-Office Hebdo et Hall of Fame ; « salle » dans les données réelles, qui se confond avec les 5 salles du joueur.

## 2026-12-03 (décision — lexique officiel, app en français)
- **Thibaut fixe les noms du jeu** et fait passer l'app en français. Nouveau **§1.1 Lexique** du [manifeste](./MANIFESTE_GAME_DESIGN.md), qui fait foi partout : Cassette, Coque (rareté), Boîtier (finition, multi), Jaquette, Sticker bonus et Sticker décoratif (fin des tampons), Pack (fin de booster), Vidéothèque et ses Rayons (fin du Caddy), Bobines (fin des Spools), Mon Top 5 (fin de « l'affiche » pour les 5 films), Verrouiller, Jetons × Multi, Combo, ARCHIVED, onglet CINÉMA. Nom du jeu : **filmarena** (temporaire). Gardés en anglais : raretés, Tape Report, Reveal, Walkout, God Pack, OPEN, EJECT, ARCHIVED.
- Propositions encore 📝 : adjectifs de Mon Top 5 (« en salle » / « prochain »), exemplaire et doublon, échange, recycler, noms des onglets, quêtes et Vitrine.
- Brief de renommage du code : [`design/lexique/PROMPT_ANTIGRAVITY_LEXIQUE.md`](../design/lexique/PROMPT_ANTIGRAVITY_LEXIQUE.md). Le manifeste et [SPEC_V1](./SPEC_V1.md) sont ensuite **réécrits en entier avec ces noms** (accords compris ; numéros de section, liens, identifiants et décisions inchangés). Au passage : SPEC §2.6 ne cite plus le sticker `REPORTÉ` supprimé ; « verrouiller » est réservé au Top 5, les cassettes d'une offre d'échange sont « bloquées » ; « top 5 possédé » devient « les 5 meilleurs films possédés » (mesures de playtest).

## 2026-12-02 (soir — décision : un shell neuf pour le front)
- **Thibaut choisit de refaire le front sans repartir de zéro** : navigation à 5 onglets, écrans et couche de données du front refaits ; moteur 3D, ouverture de booster, Caddy, son et lecteur de bande-annonce gardés et branchés tels quels. Ajouté au [prompt de pivot](../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md) comme **lot F** : d'abord un plan fichier par fichier (`PLAN_FRONT.md`) à montrer à Thibaut, puis le shell après le verdict sur les wireframes v2. SPEC_V1 §4.7 mise à jour.

## 2026-12-02 (soir — cassette piste D reportée)
- **Piste D retenue à la place de C** : l'affiche occupe la face avant de la cassette (coque de rareté en cadre), la mécanique passe au dos, l'écran du dos disparaît ; l'autocollant de l'étui porte la fiche du film sans affiche (accroche TMDB, tous les réalisateurs) ; la bande-annonce passe dans un **magnétoscope et une télé 4:3**, lancée par ▶ LECTURE, touches SON, INFOS, EJECT sur le magnétoscope. Reporté au manifeste (§1, règle OPEN/EJECT, §2.4) et à SPEC_V1 (§2.2, route `/tape/:cardId/play`, contrainte de l'embed). Wireframe de la fiche : ▶ LECTURE. Brief : [`PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md`](../design/cassette-affiche/PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md).

## 2026-12-02 (décision — retrait des aides au choix)
- **Thibaut supprime le fil rouge du Caddy et la comparaison « meilleure case que ta copie » au reveal**, au nom du principe « le joueur trouve ses combos lui-même » (manifeste §0.3). Le ×N des doublons reste. Manifeste §7 mis à jour ; Antigravity les avait livrés en piste C (commit `df5426d`) : leur retrait est demandé dans [`PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md`](../design/cassette-affiche/PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md), section 7.

## 2026-12-02 (session UX-UI — principes d'expérience, wireframes v2)
- **Cinq principes posés par Thibaut**, inscrits au manifeste (nouveau §0.3, règles 14 à 18 du §21) : aucun conseil sur les films à aligner ; affiche **en jeu** et affiche **en préparation** jamais confondues (§8, tableau des deux affiches, 8 jours en jeu) ; impact des cases et stickers détaillé au reveal (§7) ; score du Tape Report ultra juicy façon Balatro, dans le thème (§15, pistes : tickets, compteur à rouleaux, marquise, pellicule qui brûle) ; informations rangées en catégories constantes.
- Retirés pour cette raison : liens avec la collection au reveal, indications de ce qui manque pour une synergie. Signalés en conflit : le fil rouge du Caddy et « meilleure case que ta copie » (brief cassette). SPEC_V1 §3.3 à §3.5 et le prompt de pivot alignés.
- Wireframes refaits en **v2 simplifiée** (11 écrans) : [`design/app-boxoffice/`](../design/app-boxoffice/README.md).

## 2026-12-02 (session UX-UI — wireframes de l'app Box-Office)
- **Premier lot de wireframes** de la refonte : [`design/app-boxoffice/`](../design/app-boxoffice/README.md) (entrée `app-boxoffice`, port 4183). Conservés selon la consigne de Thibaut : modèle 3D, ouverture de booster, fonctionnement du Caddy.
- Proposé : onglets **ACCUEIL · AFFICHE · CADDY · CLUB · MOI** (SWAP passe dans le Caddy) ; barre de la semaine en 4 états sur l'accueil ; écran d'affiche avec combos qui s'allument et choix d'un film trié par le multi qu'il donne ; Tape Report en 3 temps ; détail du score ; Club = Ciné-Club, Box-Office Hebdo, Hall of Fame. En attente du verdict.

## 2026-12-02 (session game design — prompt de pivot pour Antigravity)
- **Thibaut lance le pivot dans le code maintenant**, en archivant le code Shorts pour ne rien perdre. Prompt : [`design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md`](../design/pivot-boxoffice/PROMPT_ANTIGRAVITY_PIVOT.md). Lot 0 : commit de tout l'état actuel, tag `shorts-final` poussé sur origin, branche `pivot/box-office`, code obsolète rangé dans `archive/shorts/`, aucune table supprimée. Puis 7 lots : pool de films (avec un rapport sur les 3 questions de données bloquantes), cartes et tirage (avec les briefs cassette et stickers), affiche et Tape Report, Box-Office Hebdo, Ciné-Clubs, échanges, onboarding et quêtes.
- **Décisions des planches reportées dans le manifeste** : affiche sur l'autocollant au dos de l'étui, couleurs de rayon par genre, visa et langue originale affichés sans effet (§1, §2.2, §2.3) ; **21 stickers** avec leurs noms affichés, familles Acquis, Paris, Surcharges et Jokers, et le **Lama copieur** (§5) ; collection Founder retirée avec `first_tape` et `day_one`, tampon `REPORTÉ` ajouté (§5.4) ; doublons ×N et fin du « vu / pas vu » (§7) ; trois points ajoutés au backlog (§20). SPEC_V1 alignée.

## 2026-12-02 (session game design — refonte de SPEC_V1)
- [`SPEC_V1.md`](./SPEC_V1.md) **refondu pour le pivot**, parties produit seulement (choix de Thibaut) : périmètre V1, cartes (exemplaire = film + case + stickers + tampons), algorithme de tirage, reveal, **écran d'affiche**, score et Tape Report, économie, archivage, social, et la carte des écrans existants (garder, adapter, nouveau, retirer). Les règles et barèmes restent dans le manifeste, auquel la spec renvoie (`M§`).
- §5 devient **« Besoins techniques du pivot — à trancher par Antigravity »** : données films, calendrier (heure de Paris), modèle de données en besoins, intégrité du lock, barèmes en configuration, back-office du pool, mesures de playtest, contraintes front reconduites, éléments Shorts devenus obsolètes. Aucune décision d'architecture.
- La version Shorts est archivée dans [`archive/SPEC_V1_shorts_2026-11-30.md`](./archive/SPEC_V1_shorts_2026-11-30.md).

## 2026-12-02 (session game design — pivot Fantasy Box-Office, refonte du manifeste)
- **Refonte complète** du [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) pour le pivot : chaque cassette est un film à l'affiche en France, affiche hebdo de 5 films, lock mardi 17h, Tape Report mercredi 15h. La version Shorts est archivée dans [`archive/MANIFESTE_GAME_DESIGN_shorts_2026-11-30.md`](./archive/MANIFESTE_GAME_DESIGN_shorts_2026-11-30.md).
- **Acté par Thibaut (01–02/12)** : salary cap abandonné ; pas de plafond sur les boosters achetés ; cases et stickers tirés indépendamment de la rareté et devenus du gameplay (tampons à part) ; système de case extensible ; Location reportée après la V1 ; rien d'affiché entre le lock et le Tape Report ; pool large d'environ 200 films (environ 20 entrées et 20 sorties par semaine) ; **score jetons × multi façon Balatro : un film vaut par ce qu'il apporte à l'affiche**.
- **Propositions à valider ou à régler en playtest** : paliers de séances en jetons, valeurs de multi des cases, stickers et synergies, catalogue des 20 stickers de jeu, rareté = attente par quota de vague, montées de rareté par rang Top 20, slot nouveauté et tête de gondole, 2 boosters gratuits par jour, injection des nouveautés au lock, Ciné-Clubs en duels, archivage avec tampon `DERNIÈRE SÉANCE`.
- **P0 ouverts** : source du Top 20 sans CBO, couverture d'api-cinema sur les petites salles, filtre des reprises et captations. Juridique à revoir : licence commerciale TMDB, droits des affiches.
- Analyse et modèle : [`design/pivot-boxoffice/`](../design/pivot-boxoffice/NOTE_PIVOT_GAME_DESIGN.md).

## 2026-11-30 (session game design — économie des Spools, recyclage)
- **Constat** : avec les valeurs du code, recycler un pack entier rendait 531 Spools pour 250 (212 %) ; acheter puis tout recycler faisait gagner des Spools, et la simulation s'emballait dès J29 pour un joueur actif.
- **Nouvelle règle de base** (§10.1, §10.5), validée par Thibaut : recycler un pack entier rend environ la moitié de son prix (51 %), toujours moins de 100 %.
- **Barème d'une copie Standard** (§10.5) : Common 5, Uncommon 10, Rare 25, Epic 50, Legendary 125, Mythic 500, Iconic 1 250 (50, 25, 10, 5 et 2 copies pour un pack ; 1 Mythic = 2 packs, 1 Iconic = 5). Finitions et ×2,5 Lost Media inchangés.
- **La routine du jour paie un pack** : 3 quêtes × 50 + **bonus de 50 quand les 3 sont encaissées le même jour** (remplace le fragment proposé au §20.2) + connexion 50.
- **Pas de plafond d'achat de packs en Spools** : décision de Thibaut, contre la proposition d'un plafond à 3/jour. Le modèle montre que les achats convergent tant que le recyclage rend moins de 100 %.
- **Craft** (§18.2) : formule inchangée (20 × recyclage), soit Rare 500, Epic 1 000, Legendary 2 500.
- §10.4 remplacé par le bilan du modèle (3 profils sur un an) ; §7 et l'annexe A corrigés (85-90 % de la collection en environ un an pour un joueur actif, pas 90-95 % en 4-6 mois). Backlog §14 : recyclage groupé des doublons à concevoir.
- Modèle et page : [`design/economy/`](../design/economy/README.md). Brief d'intégration : [`design/economy/PROMPT_ANTIGRAVITY_ECONOMIE.md`](../design/economy/PROMPT_ANTIGRAVITY_ECONOMIE.md).

## 2026-11-25 (session game design — quêtes et succès, proposition)
- **Nouvelle section 20** du [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md), **en attente de validation** : elle remplace les quêtes et succès posés par défaut dans `backend/app/db/seed.py`.
- **Quêtes du jour** (§20.2) : 6 quêtes, 3 tirées par joueur à minuit (heure locale) parmi celles qu'il peut faire ; chacune se finit avec les 3 packs gratuits d'une session. +50 Spools chacune, +1 fragment si les 3 sont finies. Reroll 20 Spools, 1/jour. Premier jour fixe, fini avec les packs bonus du tuto.
- **Quêtes de la semaine** (§20.3) : `routine` (4 jours de quêtes du jour finies) toujours présente, plus 2 tirées parmi 7 ; chacune réussit à 95 % ou plus avec 15 packs. +100 Spools chacune, +1 pack si les 3 sont finies. Archétype de la semaine commun à tous.
- **Écartées** : la quête « recycler 2 cartes » (pousse à détruire, contredit §16.1), les quêtes de vote, de proposition et de partage (le volume abîme la qualité), toute quête qui demande de dépenser des Spools.
- **Succès** (§20.5) : 22 badges, 40 paliers, Spools uniquement (11 000 au total) plus les cosmétiques de §4.5. Les surprises de §16.6 (God Pack, pity, Early Pull, Lost Media, séries numérotées) et la case Glitch sont des succès cachés. Récompenses Archivist et set créateur fixées.
- §0 : « Trois rendez-vous » corrigé en « Quatre ». §10.2 renvoie à §20. Backlog §14 : nouvelle ligne.

## 2026-11-24 (session game design — montées de rareté, Lost Media, Tape Report)
- **Nouvelle section 19** du [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md), validée par Thibaut : les deux changements de cassette après tirage (montée de rareté, Lost Media) sont annoncés par une notification et joués dans une séquence animée, le **Tape Report**.
- **Refresh du catalogue** déclenché à la main par Thibaut au lancement, sans jour fixe (planifiable plus tard), au moins tous les 30 jours. Chaque refresh qui change des cartes déclenche un Tape Report.
- **Lost Media** : constatée à 2 refresh espacés d'au moins 7 jours (carte suspendue des tirages dès le 1er), définitive même si la vidéo revient. Elle perd **toutes ses données YouTube** dès le passage (titre, créateur, miniature, stats), parce que les Developer Policies de l'API YouTube limitent leur conservation à 30 jours ; la « carte aux métadonnées figées » de SPEC_V1 §2.4 est abandonnée (règle exacte à faire confirmer par Antigravity et le juriste). Elle garde nos données (rareté figée, archétype, `MM-DV`, dates, case, stickers, série, proposeur), un tampon `ERASED`, un écran `NO SIGNAL` et un compteur public `{N} COPIES LEFT` qui baisse à chaque recyclage. Elle sort des barres d'archétype de ceux qui ne l'ont pas. Badge **Archivist** à 1, 10 et 25.
- **Montée de rareté** : règles §3.2bis inchangées ; les offres d'échange ouvertes qui contiennent la carte sont annulées (comme pour une Lost Media).
- **Notification** : une push par refresh et par joueur, à la fin du refresh mais jamais la nuit (entre 22 h et 9 h heure locale, elle part à 9 h), textes figés en §19.4 ; une push d'effacement ne cite jamais le titre.
- **Tape Report** : lancé tout seul avant HOME à la première ouverture après le refresh ; **toutes** les cassettes changées sont animées (effacements, puis montées de la plus petite à la plus grosse), tap pour la suivante, `SKIP ALL`, écran récap. Animations « RE-RECORD » et « ERASED » storyboardées en §19.6, sans aucune donnée de valeur (Spools, recyclage).
- Planche : [`design/tape-report/tape-report.html`](../design/tape-report/tape-report.html). Brief d'intégration : [`design/tape-report/PROMPT_ANTIGRAVITY_TAPE_REPORT.md`](../design/tape-report/PROMPT_ANTIGRAVITY_TAPE_REPORT.md).

## 2026-11-24 (session game design — onboarding v2, sticker First Tape)
- **Responsabilité :** le game design passe à Claude Code (en plus de l'UX-UI de l'app). L'intégration reste à Google Antigravity.
- **Onboarding v2** (manifeste §16, réécrit) : 4 étapes « Your first tape » → « Reveal the rest » → « Pick your pack » → « Shelve it ». Le recyclage d'un doublon sort du parcours guidé (premier vrai doublon vers J2-J4) et devient une bulle au premier ×2 naturel (§16.6).
- **Premier reveal guidé** (§16.3) : la 1re cassette du pack tuto n°1 s'arrête trois fois, une par étape du reveal (Cassette → Case → Stickers) : bande des 7 raretés, défilé de cases, sticker puis frise des collections actives. Puis le joueur lit cette même cassette avec les vrais boutons : OPEN CASE → PLAY SHORT → EJECT (+5 Spools). Promesse « Shiny cases start at Rare » tenue par la Rare Foil en 5e position (« Told you: Foil. »).
- **Pack tuto n°2** (§16.5) : pack à thème choisi parmi les 9 caddies, 1 Epic garantie (exactement), pas de God Pack. Le doublon garanti de la v1 est abandonné.
- **Sticker `first_tape`** (§4.6) : conditionnel, sur la 1re cassette révélée du tout premier booster de chaque compte, sans limite de date. Piste A retenue par Thibaut : étiquette « My first tape! » écrite à la main avec la date du tirage, papier mat, sans or.
- **`day_one` déplacé** (§4.6) : sur la 1re cassette révélée du premier booster ouvert hors tuto, pour les comptes de la fenêtre Founder.
- **Règles de stickers précisées** (§4.6) : les conditionnels comptent dans le plafond de 3 et sont posés avant le tirage ; les stickers suivent l'exemplaire à l'échange et sont perdus au recyclage, la feuille de recyclage le signale.
- **Correction §4.1** : Prismatique dès Epic et Gold dès Legendary (Epic en God Pack), pour coller aux taux §4.2 et au backend.
- Planche : [`design/onboarding/tuto-premier-reveal.html`](../design/onboarding/tuto-premier-reveal.html). Brief d'intégration : [`design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md`](../design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md).

## 2026-11-23 (taxonomie — 9e archétype `cooking`, `irl` renommé « DIY »)
- **Décision actée :** ajout de l'archétype **`cooking` (Cooking & Food)** comme 9e catégorie marketing ; `irl` renommé **DIY** (code `irl` conservé pour rétrocompatibilité API/DB, même principe que `shards*` → Spools).
- **Critère décisionnel** (manifeste §2.1) : résultat final destiné à être mangé → `cooking`, sinon → `irl` ; en cas de doute le jury IA tranche pour `irl`.
- **Migration :** cartes et chaînes food existantes reclassées `cooking` (jury IA + `default_theme` des seeds) ; conséquence : 9 boosters thématiques et 9 barres de collection (§9).
- **Donnée d'entrée :** 40 % du pool seeds `skills` est food (Babish, Nick DiGiovanni, Guga Foods, Amaury Guichon sur 10 chaînes).
- Consigné dans [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) §2.1.

## 2026-11-23 (packs thématiques — un coloris de caddy par archétype, validé)
- **Coloris v1 validés par Thibaut :** chaque archétype a son caddy 5-pack. Même caddy et même bande diagonale à 3 couleurs, au même angle sur tous les packs ; par thème changent les couleurs (plastique, piliers, loquet, bande), la forme du bord de bande (`zigzag`, `pixel`, `dash`, `wave`, `tiger`, `eq`, `hazard`, `film`), un motif de fond ton sur ton et les textes imprimés. Pack global inchangé. Planche : [`design/packs/planche-packs.html`](../design/packs/planche-packs.html).
- **God Pack :** couleurs or, mais forme de bande et motif du thème conservés.
- **Zéro spoiler :** rien ne change à l'intérieur du caddy (cassettes fumées, tranche, lumières de révélation).
- **Corrections de texte du caddy :** « PRESS LATCH TO EJECT » → « PRESS LATCH TO OPEN » ; God Pack « 5× HOLO COLLECTOR CASES INSIDE » (faux) → « 5 TAPES · EPIC OR BETTER ».
- **Passation à Google Antigravity** pour l'intégration (3D, textures, page d'ouverture, tuiles boutique) : consignes dans [`design/packs/CONSIGNES_PACKS.md`](../design/packs/CONSIGNES_PACKS.md), tokens dans `design/packs/packThemes.js`, rendu de référence dans `design/packs/packArt.js`. Les couleurs `color_hex` des thèmes (backend) ne changent pas.
- **Nouvel archétype Cooking (design du pack) :** caddy vert menthe d'électroménager, bandes ketchup / moutarde / chocolat qui coule (`drip`), nappe vichy (`gingham`), accroche « SERVES 5. NO LEFTOVERS. ». Le thème reste à créer côté jeu (backend `ThemeCode`, `ARCHETYPE_META`, description IRL et jury IA, manifeste §2.1) : voir §9 des consignes.

## 2026-11-23 (pack opening 3D — reveal en 3 étapes validé : Cassette → Case → Stickers)
- **Chorégraphie 3 étapes actée et conservée (`Cassette3D.js`, `StudioScene.js`, `sound.js`, `OpenBoosterPage.tsx`, `TapeDetailPage.tsx`, `LabPage.tsx`) :** lors de la révélation d'une cassette dans un booster (et à l'ouverture de l'écran détail cassette `/tape/:cardId`), la montée en tension se joue en trois temps distincts sans aucun spoiler sur l'étape suivante :
  1. **Étape 1 — La Cassette nue** *(case totalement masquée)* : entrée, rotation, emballement des bobines, halos 3D, particules et signature sonore Web Audio (`cassetteReveal`) calibrés sur les **7 paliers de rareté de la cassette** (`Common → Iconic`, durées `0,56 s → 1,44 s`).
  2. **Étape 2 — La Case qui se referme** : le boîtier Norelco arrive depuis l'arrière capot grand ouvert, vient envelopper la cassette nue puis claque son capot par-dessus (`caseApproach` + `caseClose`), avec courbe d'impact, recul physique, ondes de choc sur la vitre, particules et micro-glitchs calibrés sur la **rareté de la finition de la case** (`Standard → Foil → Prisma/Neon → Halloween/Winter → Gold 24K → Glitch 1-of-1`, approche `0,28–0,72 s` + claquement `0,16–0,30 s` + impact/settle `0,22–0,54 s`).
  3. **Étape 3 — Les Stickers** : une fois la case scellée, les stickers (0 à 3) se décollent et se plaquent un par un en ordre croissant de rareté (`Common → Mythic`) via `playStickerSlapAnimation`.
  4. **Temps de lecture final (hold)** : la dernière étiquette révélée (`CASE · ...` lorsqu'il n'y a pas de sticker, ou `+ STICKER · ...` sur le dernier sticker) reste affichée `~1,85–2,55 s` selon sa rareté avant l'apparition des boutons d'inspection (instantanément skippable au tap sur la 3D).
- **Ergonomie & scène 3D dégagée (règle visuelle actée) :** les 3 bulles de lecture (`1 · Rareté Cassette`, `2 · Finition Case`, `3 · Stickers`) restent affichées en permanence dans le rail supérieur (`.stage-hud-bar`) au-dessus du canvas pendant et après le reveal dans le pack opening, tandis que les bandeaux d'annonce (`CASSETTE · ...`, `CASE · ...`, `+ STICKER · ...`) et les boutons d'action vivent dans le rail inférieur (`.stage-footer-bar`) pour ne jamais se superposer devant l'animation 3D. Tap sur la scène pour passer, support `fast_mode` / `reduced_motion`, et bouton **`REVEAL FX`** dans `/lab`.

## 2026-11-23 (collection permanente — 20 stickers & effets 3D)
- **Intégration complète des 20 stickers permanents** issus de [`design/stickers/collection-permanente.html`](../design/stickers/collection-permanente.html) (6 repris du POC + 14 nouveaux : `rec`, `new_release`, `late_fee`, `loading`, `pixel_heart`, `cursor`, `deal_with_it`, `err_404`, `hologram`, `midnight_show`, `seen_it`, `golden_spool`, `vip_member`, `master_tape`).
- **Taux pondérés (Option A — somme = 10 %/carte ≈ ~9,55 % d'avoir ≥ 1 sticker/carte, ~1 tous les 2 boosters)** : Common 54 % (`0,90–1,30 %`) · Uncommon 26 % (`0,425–0,65 %`) · Rare 13 % (`0,25–0,40 %`) · Epic 5,4 % (`0,14–0,22 %`) · Legendary 1,5 % (`0,06–0,09 %`) · Mythic 0,1 % (`master_tape` à `0,01 %` ≈ 1/2 000 boosters).
- **Rendu 3D & shader FX réactif à l'inclinaison :** tracé haute définition des 14 nouveaux stickers dans `CassetteTextures.js` + masque RGB (`createCaseStickerFxMaskTexture`) et shader 3D (`createStickerFxShader` dans `Cassette3D.js`) pour les effets brillant, réfléchissant, verres miroir, glitch, irisé, phosphorescent, dorure 24K, chrome irisé et holo pailleté.

## 2026-11-23 (système de stickers de case & sticker Llama)
- **Table `stickers` + colonne `user_cards.stickers_json` (migration `0005_case_stickers`) :** chaque sticker possède son propre `pool_type` (`permanent` / `seasonal` / `conditional`), son propre `drop_rate`, une fenêtre `starts_at`/`ends_at` (saisonniers), un `condition_code` (conditionnels) et `recycle_bonus = 0.0` (100 % cosmétique).
- **Pool permanent initial (6 stickers à 1,5 % chacun / cassette, max 3/case) :** `llama` (nouveau sticker die-cut silhouette noire + contour blanc), `rewind`, `staff_pick`, `price_tag`, `hifi`, `viral_alert` (~8,7 % d'avoir ≥ 1 sticker par carte, ~1 tous les 2–3 boosters).
- **Conditionnel actif :** `god_pull` attribué automatiquement sur les cartes tirées dans un God Pack ; 4 stickers saisonniers (`halloween`, `winter`, `summer`, `sakura`) pré-seedés inactifs prêts à être planifiés.
- **API & 3D :** endpoints `GET /api/boosters/stickers`, `GET/PATCH /api/admin/stickers`, persistance exacte des placements dans `UserCardOut.stickers` et rendu direct côté `cardMapper.ts` (suppression du placeholder `staff_pick`). Consigné dans [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) §4.6.

## 2026-11-23 (recyclage 3D & monnaie « Spools » — bouts de bobine)
- **Identité de la monnaie actée :** les « Shards » deviennent les **Spools** (*bouts de bobine* en français) dans le [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) (§1 & §10) et dans toute l'UI de l'app (icône cristal remplacée par un glyphe bobine + ruban magnétique, libellés joueur et J-card verso 3D passés en `Spools`). Les clés techniques API/DB (`shards*`) restent inchangées par rétrocompatibilité.
- **Animation 3D de recyclage :** ajout de l'arrachage mécanique des bobines (`Cassette3D.js`, `StudioScene.js`, `sound.js`) branché dans `/lab` (`RECYCLE FX`), `/open` et `/tape/:cardId` (vis éjectées, bobines arrachées avec ruban magnétique 3D dynamique, coque vidée qui tombe, éclatement en bouts de bobine 3D aspirés vers le compteur).

## 2026-11-23 (session game design — bibliothèque, craft, partage)
- **Bibliothèque publique (section 18.1)** : toutes les cartes du catalogue visionnables, Short regardable gratuitement même non possédé (embed officiel). Aucun Shard/XP en lecture bibliothèque — récompenses de visionnage réservées aux cassettes possédées. Conséquence : on ne vend jamais l'accès au contenu vidéo, seulement l'objet de collection (renforce la position §17 face aux ToS YouTube).
- **Craft de cassettes en Shards (section 18.2)** : craftable Rare→Legendary uniquement (jamais Mythic/Iconic, jamais event/numéroté), invariant `craft_cost > recycle_value`, formule de départ 20 × recycle_base (R 1200 / E 4000 / L 20000), finition standard, plafond 1 craft/jour, pas d'impact sur le pity.
- **Partage par la cassette (section 18.3)** : partage du rendu de la carte (case + stickers visibles, PNG story/OG + option vidéo) + deep link ; le destinataire regarde le Short gratuitement, aucun transfert de propriété (l'échange §7 reste le seul transfert), parrainage crédité si création de compte via le lien.

## 2026-11-23 (session game design — monétisation)
- **Rails de monétisation actés :** nouvelle section 17 du [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md), après recherche externe (positionnement WikiMasters : monnaie virtuelle non convertible + abonnement Pro ~7 €/mois avec avantages de gameplay ; ToS YouTube API : interdiction de faire payer la lecture de contenu embeddé et de revendre du contenu YouTube ; régulation FR/UE : ANJ, JONUM loi SREN 2024, label PEGI objets aléatoires payants, guidelines DSA art. 28 sur les mineurs).
  - Leviers V2+ autorisés : cosmétiques purs, track premium cosmétique-only du « Video Club Pass », sponsoring / séries numérotées de marque, programme créateurs opt-in (flag `opt_in_commercial`), pub web non intrusive.
  - Bloqué sans avis juridique : vente de boosters/cartes en argent réel, cash-out de la monnaie virtuelle (règle absolue : la monnaie ne sort jamais du jeu), toute monétisation du contenu Short lui-même.
  - Go/no-go : rétention V1 au rendez-vous (D1 ≥ 40-60 %), programme créateurs lancé dès la V1, revue juriste avant la première transaction réelle. V1 reste 100 % gratuite.

## 2026-11-23 (session game design — onboarding)
- **Onboarding J0 cadré :** nouvelle section 16 du [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) :
  - Parcours 4 étapes plein écran (pack scripté → lecture d'une cassette → recyclage d'un doublon → création du compte + permission notifications), ≤ 3 min, « Skip » autorisé et packs bonus conservés.
  - Pack tutoriel n°1 scripté : 2 Common + 2 Uncommon + 1 Rare, Rare garantie Foil, pas de God Pack sur les packs 1-2.
  - Pack tutoriel n°2 scripté : au moins 1 doublon garanti d'un Short déjà possédé, 4 autres slots en probabilités standard.
  - Packs 3-5 en tirage standard (pity actif), consommés en priorité sur les recharges.
  - Règles transversales : walkout skippable immédiatement pendant le tuto, permission push demandée une seule fois à l'étape 4, compte invité par défaut avec création proposée en fin de tuto / écrans verrouillés / ME, jauge 4h active pendant le tuto.
- Backlog §14 du manifeste : onboarding passé de « en attente » à « cadré (section 16) ».

## 2026-11-22 (session app)
- **Structure de l'app validée :** 5 onglets HOME · TAPES · SWAP · CLUB · ME, boutique dans l'accueil, compte invité par défaut et vrai compte créé à la demande.
- **Wireframes et spec des écrans :** [`design/app/README.md`](../design/app/README.md), avec les 27 écrans, les routes proposées, les endpoints existants et ceux qui manquent.
- **Design retenu pour la collection :** les compartiments du caddy (`design/app/reference/caddy-collection.dc.html`). Le reste du design visuel est à faire, en partant du langage du POC d'ouverture.

## 2026-11-21 (session game design)
- **Création du manifeste de game design :** [`MANIFESTE_GAME_DESIGN.md`](./MANIFESTE_GAME_DESIGN.md) — consignation de toutes les décisions de game design actées en session :
  - Identité cassette/case/booster (la cassette porte la rareté, la case les arts alternatives).
  - Taxonomie : 8 archétypes + max 1 tag, tag `#reaction` exclu (originaux uniquement).
  - Rareté : 7 niveaux, Score de Culte (4 facteurs + garde-fou anti-inflation), probabilités, God Pack, pity system.
  - Cosmétiques de case : 5 finitions avec taux, recyclage = perte définitive mais Shards boostés, séries numérotées événementielles.
  - Walkout (cinématique de reveal façon FUT) avec anti-lassitude.
  - Échanges 1v1 : bonus limité à 1/jour, wishlist, mystery trade, rareté égale.
  - Curation : pool core continu + vagues saisonnières + one-shot, gros créateurs en `reserved_collab`, proposition/vote communautaire avec mention "Proposé par".
  - Boucle de rétention (check-in 4h, quêtes quotidiennes, événements).
  - PvP (concept V2) : Higher/Lower, variantes, tournoi hebdo, paris communautaires.
  - Backlog : onboarding, économie macro, XP/battle pass, etc.
- **Mise à jour du manifeste (session game design suite) :**
  - §3.2bis : règle stricte du sticker Early Pull (`UPGRADED — was X`, par exemplaire, perdu au recyclage, sur la case) + note d'implémentation (POC = sticker sur le label cassette, à déplacer sur la case en DA propre).
  - §10 : économie macro complète (sources/sinks de Shards, bilan hebdo casual vs hardcore, F2P éthique).
  - §11 : hub social « Le Videoclub » — décision V1 asynchrone (REST, avatars statiques) / V2 temps réel (WebSocket).
  - §13 : proposition détaillée XP + niveaux (courbe 100×N, 100 niveaux, déblocages par palier) + battle pass saisonnier (50 paliers, track gratuit + premium cosmétique-only).
  - Annexe A : estimations de complétion (coupon collector) — ~10 000 boosters pour 100% (impossible solo, échanges nécessaires), ~800-1 000 pour un archétype complet. Validé « on adaptera en Phase 0 ».

## 2026-11-21
- **Initialisation du protocole OKF v0.2 :**
  - Création de [`index.md`](./index.md) à la racine du bundle (`docs/`) avec déclaration `okf_version: "0.2"`.
  - Création de [`log.md`](./log.md) pour le suivi de provenance et des modifications.
  - Ajout du frontmatter YAML normalisé (`type`, `title`, `description`, `status`, `tags`, `timestamp`) et des liens croisés sur :
    - [`docs_01_vision_et_concept.md`](./docs_01_vision_et_concept.md)
    - [`docs_02_architecture_youtube_et_sourcing.md`](./docs_02_architecture_youtube_et_sourcing.md)
    - [`docs_03_retour_poc_et_contraintes_ux.md`](./docs_03_retour_poc_et_contraintes_ux.md)
