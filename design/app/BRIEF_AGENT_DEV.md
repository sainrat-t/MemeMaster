# Brief — développement de l'app MemeMasters

Tu développes l'app joueur de MemeMasters, un TCG web mobile-first dont les cartes sont des YouTube Shorts présentés comme des mini-cassettes de caméscope. Ta mission couvre tout sauf la scène d'ouverture de booster et l'écran de lecture, qui existent déjà : navigation, menus, compte, collection, échanges, communauté, profil, et le branchement au backend.

## 1. Les sources, par ordre d'autorité

En cas de conflit, la source la plus haute dans cette liste l'emporte.

1. **`docs/MANIFESTE_GAME_DESIGN.md`** fait foi pour **toutes les règles de jeu** : raretés, taux, économie, échanges, curation, reveal, hub social. Il remplace SPEC_V1 partout où ils diffèrent.
2. **`design/app/README.md`** : la structure validée, les 27 écrans en wireframe (PNG dans `design/app/previews/`) avec routes proposées, et les endpoints existants ou manquants. Version cliquable : `python3 -m http.server 4175 --bind 127.0.0.1 --directory design/app` (entrée `app-wireframes` de `.claude/launch.json`).
3. **`docs/SPEC_V1.md`** pour la technique : stack (§5.1), auth invité + OAuth (§5.3), base de données (§5.4), garanties transactionnelles (§5.5), contraintes mobiles (§5.6).
4. **`docs/docs_03_retour_poc_et_contraintes_ux.md`** : contraintes iOS / Android.
5. **Existant à réutiliser, pas à refaire** :
   - `web/` : POC d'ouverture en JS sans framework + Three.js (caddy, loquet, étuis, reveal).
   - `prototypes/cassette/` : lecture d'une cassette dans l'écran de caméscope.
   - `design/cassette/README.md` : la carte, avec ses deux états (étui et vidéo).
   - `backend/` : FastAPI + PostgreSQL, routes dans `backend/app/api/routes/`.

## 2. Décisions déjà prises (ne pas rediscuter)

- **Navigation : 5 onglets.** HOME · TAPES · SWAP · CLUB · ME.
- **Boutique** : elle vit dans l'accueil, pas dans un onglet.
- **Compte** : on commence en invité, sans rien saisir. Le vrai compte (Google ou Discord, puis @pseudo) est proposé à la fin du tuto, depuis ME, et quand on touche une fonction verrouillée. Rien n'est perdu au passage.
- **Écrans verrouillés pour les invités** : échanges, propositions de Shorts, votes.
- **Texte de l'app en anglais.**
- **Style** : neutre et simple pour l'instant, le design visuel viendra ensuite à partir des valeurs du POC (`web/styles.css`, `design/app/reference/socle-poc.dc.html`). Exception : la Collection a déjà son design validé, les compartiments du caddy (`design/app/reference/caddy-collection.dc.html`), à implémenter tel quel.

## 3. Ce que le manifeste impose, écran par écran

Les chiffres du manifeste sont des points de départ à calibrer (§10.4). Ils doivent donc venir de la configuration serveur (`game_config`), jamais être écrits en dur dans le front.

**Accueil (HOME), §0, §9, §10**
- Les trois rendez-vous :
  - recharge d'1 booster toutes les 4 h, 3 au maximum, avec notification push ;
  - 3 quêtes du jour, remises à zéro à minuit ;
  - l'événement en cours.
- Série de connexion : +50 Shards par jour, bonus de 200 au 7e jour.
- La recharge gratuite n'est jamais monétisée.

**Boutique, §2.1, §10.3**
- Booster global à 250 Shards, booster thématique à 320 Shards (un par archétype, 8 archétypes).
- Fragments : 5 fragments = 1 booster.
- Le booster « Lucky » à 400 est « à discuter » : ne pas l'implémenter sans validation.
- Pas d'argent réel en V1.

**Tirage, côté serveur, §3 à §5**
- 7 raretés : Common, Uncommon, Rare, Epic, Legendary, Mythic, Iconic, avec les taux de §3.3.
- God Pack (§3.4).
- Pity par compteurs personnels (§3.5).
- 5 finitions de case avec leurs taux par rareté (§4.1 et §4.2) : Standard, Foil, Prismatique, Gold, Glitch.
- Séries numérotées : 1 numéro par compte et par série, attribution atomique, #1 annoncé publiquement (§5).

**Reveal et récap, §6**
- La plus rare est toujours révélée en dernier.
- Walkout à partir de Legendary, avec les seuils et durées de §6.2.
- Le premier Iconic n'est pas skippable. Ensuite, skip possible après 2 s, et un « mode rapide » dans les réglages.
- Après le tirage :
  - « tu es le Ne joueur à posséder ce Short » ;
  - badge First Pull pour les 10 premiers ;
  - bouton de partage ;
  - annonce globale pour les Iconic ;
  - Hall of Fame.

**Cassette et case, §1, §2.2, §3.2**
- La cassette porte la rareté et l'identité du Short.
- La case porte les cosmétiques : finitions, stickers `No. 042/500`, `UPGRADED was C`, `ERASED`, `PROPOSÉ PAR @Pseudo`.
- Une carte ne rétrograde jamais. Quand sa rareté monte, ses possesseurs gagnent le badge Early Pull.
- 1 archétype + 1 tag au maximum par carte (11 tags autorisés), utilisés pour les filtres et la recherche.

**Collection (TAPES), §9**
- Progression :
  - par archétype (8 barres) ;
  - par créateur et par rareté ;
  - set saisonnier ;
  - Lost Media (badge Archiviste) ;
  - #1 des séries.

**Recyclage, §4.3, §10.2**
- Valeurs de 10 (Common) à 1000 (Legendary).
- Multiplicateur de finition : ×1, ×1,5, ×2,5, ×5, ×10.
- ×2,5 pour une Lost Media.
- Recycler une carte qui a une finition détruit la finition pour toujours. Il faut une confirmation explicite, et l'écran doit proposer l'échange à la place.

**Lecture, §10.2, §13**
- +5 Shards au premier visionnage d'une cassette, plafond de 20 par jour.
- C'est encore « à valider » : à mettre derrière un interrupteur de configuration.

**Échanges (SWAP), §7, §10.3**
- Il faut un compte OAuth, la même rareté des deux côtés, et c'est 5 échanges par jour au maximum.
- Les deux cartes sont verrouillées dès que l'offre est créée, et le transfert est atomique.
- Bonus d'échange :
  - 1 seul par jour ;
  - seulement si la carte reçue est nouvelle dans la collection ;
  - récompense : 50 Shards + 1 fragment.
- Wishlist publique, échange mystère, mention « Échangé avec @Pseudo » sur la carte.
- Le parrain gagne un bonus au premier échange de son filleul.
- Mise en avant d'une offre : 50 Shards.

**Communauté (CLUB) : propositions et votes, §8.3**
- Propositions de Shorts :
  - compte OAuth, 3 propositions par jour au maximum ;
  - vérifications automatiques à l'envoi.
- Votes :
  - 1 vote par Short, seuil d'environ 50 votes en 7 jours ;
  - pour voter, il faut avoir fait 1 échange ou ouvert 1 booster.
- Ensuite le jury IA tranche.
- Si le Short est accepté, le joueur qui l'a proposé reçoit :
  - 1 booster + 100 Shards ;
  - le badge Découvreur ;
  - la mention `PROPOSÉ PAR @Pseudo` sur la carte.

**Communauté (CLUB) : hub « Le Videoclub », §11**
- La version V1 est asynchrone :
  - avatars statiques, présence (« en ligne dans les 5 dernières minutes ») ;
  - profils et vitrines ;
  - mur du Hall of Fame, offres d'échange visibles ;
  - salles par archétype ;
  - emotes, pas de chat libre.
- Technique :
  - API REST (`GET /hub/presence`, `GET /hub/offers`…), rendu 2D ;
  - 20 avatars affichés au maximum ;
  - débloqué après le tuto.
- **Point ouvert :** les wireframes CLUB ont été faits avant cette section. Proposition : le hub devient l'écran d'arrivée de CLUB, et les votes, les propositions et le Hall of Fame s'ouvrent depuis lui. À faire confirmer avant de le construire.

**Profil (ME) et réglages, §4.5, §10.3, §13**
- Vitrine : 6 emplacements de base, +1 pour 500 Shards, jusqu'à 8. Le wireframe dit « 3 à 6 » : le manifeste l'emporte.
- Cosmétiques débloqués par les succès (§4.5).
- Cosmétiques d'avatar et de case à 500–3000 Shards. C'est le gros puits de Shards. Ils ne sont pas encore dans les wireframes : à prévoir dans la boutique.
- Relance d'une quête du jour : 20 Shards, 1 fois par jour.
- Réglages : mode rapide, réduction des animations, notifications.

**Hors V1, ne pas construire**
- PvP / duels (§12).
- Battle pass (encore à définir).
- Hub en temps réel et chat libre.
- Argent réel.

## 4. Écart entre le backend et le manifeste

Le backend actuel suit SPEC_V1, pas le manifeste. Il faut l'aligner.

- **Raretés** : `core/constants.py` en a 6 (`common`, `uncommon`, `rare`, `super_rare`, `ultra_rare`, `legendary`), avec d'autres taux. Il faut passer aux 7 raretés du manifeste avec ses taux, son God Pack et son pity, puis migrer les cartes existantes. Le composant de carte `mc-cassette` du canvas a le même retard.
- **Finitions** : `holo_variant` n'a pas Glitch.
- **Pity** : absent.
- **Économie** : absents aussi — série de connexion, relance de quête, fragments, emplacements de vitrine, cosmétiques, mise en avant d'offre, récompense du premier visionnage.
- **Endpoints manquants**, déjà listés dans `design/app/README.md` :
  - votes et liste publique des propositions ;
  - fil du Hall of Fame ;
  - événement en cours côté joueur ;
  - notifications ;
  - wishlist, échange mystère, bonus d'échange quotidien ;
  - rang de possession, historique d'échange ;
  - préférences, suppression de compte.
- **Hub** : tout le Videoclub (présence, offres, salles).
- **Tests** : la suite pytest contient une simulation Monte-Carlo des taux. Elle doit être mise à jour avec les taux du manifeste.

## 5. Comment travailler

1. **Commence par un plan court et attends le feu vert** :
   - les lots dans l'ordre ;
   - ce qui touche au backend, avec les migrations ;
   - ce qui sera simulé en attendant ;
   - tes questions.
   Ordre suggéré :
   - la coquille de l'app (5 onglets, toutes les routes, parcours invité puis compte) sur les endpoints existants ;
   - l'alignement du backend sur le manifeste (§3 à §5, économie) ;
   - les fonctions manquantes (échanges complets, CLUB et hub, profil).
2. **Front** : React + Vite + TypeScript (SPEC_V1 §5.1), dans un **nouveau dossier** dont tu proposes le nom. Porte la scène 3D de `web/` dedans, sans modifier `web/`.
3. **Fonctions sans backend** : passe par une seule couche d'API avec des données factices clairement marquées, et tiens la liste de ce qui est simulé.
4. **Contraintes mobiles non négociables** (SPEC_V1 §5.6) :
   - `100dvh` ;
   - au plus 5 iframes YouTube montées à la fois ;
   - miniatures statiques dans les grilles ;
   - démarrage muet avec bouton son ;
   - `pointer-events: none` sur les iframes ;
   - correctif Safari iOS 3D ;
   - cibles tactiles de 44 px.
5. **Le dossier est partagé et n'est pas un dépôt git.**
   - Ne touche pas à `design/`, `prototypes/`, `web/` ni `docs/`, sauf demande. Exception : tu peux consigner une nouvelle décision de jeu dans le manifeste, si on te le demande.
   - N'utilise pas de git (pas de commit).

## 6. Fini quand

- L'app tourne en local contre le backend (`infra/docker-compose.yml`).
- Chaque route des wireframes est accessible et cliquable sur un écran de téléphone de 390 px de large.
- Le parcours invité → compte fonctionne avec le mock OAuth de développement du backend.
- L'ouverture de booster reprend la scène du POC.
- Les règles du manifeste mises en œuvre sont couvertes par des tests côté serveur.
- Un README dans le nouveau dossier explique comment lancer l'app, ce qui est simulé, et quelles règles du manifeste restent à faire.
