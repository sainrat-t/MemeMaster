# Handover · développer le front de l'app MemeMasters

> **Pour :** Google Antigravity, qui code l'app joueur à partir des maquettes. Ce document visait d'abord une session de Claude Code ; depuis le 24/11/2026, Antigravity écrit tout le code (voir [`GEMINI.md`](../../GEMINI.md)).
> **Écrit le :** 23/11/2026, à la fin du travail de design.
> **Remplace pour le dev :** [BRIEF_AGENT_DEV.md](BRIEF_AGENT_DEV.md), rédigé avant les maquettes haute fidélité. Son §3 (ce que le manifeste impose écran par écran) reste juste et utile.

## 1. Ta mission, et ce qui n'est pas à toi

Tu développes le front de l'app joueur : navigation, onboarding, compte, HOME, boutique, TAPES, SWAP, CLUB, ME, plus le branchement aux routes du backend.

L'équipe compte deux agents (répartition du 24/11/2026). Si une tâche sort de ton périmètre, demande confirmation à l'utilisateur avant d'agir.

| Sujet | Responsable | Conséquence pour toi |
|---|---|---|
| Règles de jeu, chiffres, économie | Claude Code ([manifeste](../../docs/MANIFESTE_GAME_DESIGN.md)) | Tu n'inventes aucune règle, aucun prix, aucune récompense. Un chiffre manquant devient une question. |
| UX-UI de l'app : écrans, parcours, texte affiché | Claude Code (maquettes, briefs d'intégration) | Tu peux ajuster une maquette quand le dev l'impose : signale-le à l'utilisateur, pour que Claude Code reporte le changement sur le canvas. |
| Ouverture de booster, walkout, récap, objet cassette 3D, lecture d'une cassette | Toi | Le tuto et le rappel de compte se posent par-dessus tes scènes (`web/`, `prototypes/cassette/`), en calque. |
| Stack, architecture, API, backend, admin, curation | Toi (lead tech) | Une nouvelle dépendance se valide avec l'utilisateur. |
| Développement front de l'app joueur | Toi | Tu suis les maquettes, le manifeste et les briefs de Claude Code. |

**L'app existe déjà, dans [`app/`](../../app/).** Tu l'as construite le 22/11 à partir des wireframes, avant les maquettes haute fidélité. Le 23/11, Claude Code a refait les pages joueur sur ces maquettes (kit d'interface dans `src/components/ui/`, onboarding dans `ui/onboarding/`), en suivant [`app/FRONTEND_CONTRACT.md`](../../app/FRONTEND_CONTRACT.md). Son [README](../../app/README.md) détaille l'état :
- **Stack :** React 18, Vite 6, TypeScript, React Router 6, Three.js 0.170, icônes lucide-react.
- **Écrans :** environ 27 routes.
- **Données :** couche API branchée sur le backend, avec un repli mock.
- **3D :** scène du POC portée dans `src/poc/`.
- **Style :** le socle POC partout, dans un seul `src/styles/app.css`.

Ton travail : faire évoluer ces pages avec les maquettes et les briefs, pas reconstruire l'app.

Depuis le 24/11, tu es seul à coder dans `app/` : le partage des fichiers proposé le 23/11 entre Claude Code et toi ne s'applique plus.

## 2. Les sources, par ordre d'autorité

1. **[docs/MANIFESTE_GAME_DESIGN.md](../../docs/MANIFESTE_GAME_DESIGN.md)** : les règles et les chiffres. Le §16 décrit l'onboarding, tranché le 23/11.
2. **Les maquettes haute fidélité :** [`hifi/`](hifi/) (32 fichiers `.dc.html`) et leurs PNG dans [`previews/`](previews/). La source vivante est le canvas Design https://claude.ai/artifact/4tQpYF33K15tFp5w3Nko2Z, sur les pages « Onboarding et compte · v1 » et « App · haute fidélité v1 ». Ses notes orange listent les questions ouvertes de chaque ligne.
3. **[README.md](README.md)** : les routes proposées, les endpoints existants et manquants, et les règles communes aux écrans. Les wireframes gris de `wireframes/` sont dépassés pour le visuel ; ils restent la référence de structure.
4. **[docs/SPEC_V1.md](../../docs/SPEC_V1.md)** (technique : §5.3 auth invité + OAuth, §5.6 mobile) et **[docs_03](../../docs/docs_03_retour_poc_et_contraintes_ux.md)** (iOS et Android).
5. **L'existant :**
   - [`app/`](../../app/) et son README : le code de l'app, à faire évoluer ;
   - [`web/styles.css`](../../web/styles.css) : les tokens du POC ;
   - [`prototypes/cassette/`](../../prototypes/cassette/) et [`design/cassette/README.md`](../cassette/README.md) : la cassette et sa lecture ;
   - `backend/app/api/routes/` : les routes du backend.

Les chiffres affichés dans les maquettes (Shards, prix, quotas, minuteurs) sont fictifs ou viennent du manifeste. Dans l'app, ils doivent venir de la config serveur (`game_config`), jamais être écrits en dur.

## 3. Voir les maquettes

```bash
python3 -m http.server 4175 --bind 127.0.0.1 --directory design/app
```

Puis ouvrir http://127.0.0.1:4175 (entrée `app-wireframes` de `.claude/launch.json`). La visionneuse `dc-lite.js` affiche l'état initial de chaque écran, sans les interactions. Pour les interactions (dé, onglets, choix, easter eggs), lire le script `renderVals()` du fichier, ou ouvrir le canvas en mode Play.

Pour lire un `.dc.html` :
- `{{x}}` est une valeur que renvoie `renderVals()` ;
- `<sc-for>` et `<sc-if>` sont des boucles et des conditions ;
- les tableaux du script sont les données fictives, c'est-à-dire ce que l'API doit fournir.

Pour régénérer les PNG après une modification : `design/app/render-previews.sh http://127.0.0.1:4175 hifi`.

Pour lancer l'app elle-même : suivre `app/README.md`. Le backend tourne sous Docker sur le port 8001, puis `cd app && npm run dev` lance l'app sur le port 5173.

## 4. Les écrans

Chaque écran a sa source `hifi/<nom>.dc.html` et son aperçu `previews/<nom>.png`. Les routes sont celles du README, sauf mention contraire.

**Onboarding et compte** (plein écran, sans barre d'onglets, sauf pc-swap-verrou)

| Écran | Route | À retenir |
|---|---|---|
| `pc-lancement` | `/welcome` | EJECT crée le compte invité (`POST /api/auth/guest`) et lance l'étape 1. Aucun formulaire. |
| `pc-tuto-1` à `3` | `/tutorial` | **Dépassés par le tuto v2 (24/11)** : suivre le manifeste §16 et [`design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md`](../onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md). Ces maquettes restent la référence visuelle du calque : barre d'étapes, SKIP, bulle jaune, projecteur sur la cible. |
| `pc-compte` | `/tutorial` (étape 4) et `/account` | Le pseudo d'abord, puis Google ou Discord. Le bandeau de l'étape s'adapte à l'entrée : fin du tuto, ME, écran verrouillé ou rappel. |
| `pc-pris` | même écran | L'état « pseudo pris », avec 3 suggestions. |
| `pc-verrouille` | retour d'OAuth | Le numéro de collectionneur est révélé ici, et nulle part avant. Le bonus de verrouillage reste scellé (contenu à fixer par le game design). |
| `pc-push` | `/tutorial` (fin) | Une pré-demande avant le prompt de l'OS, une seule fois (§16.4). Ensuite → HOME, avec `POST /api/auth/tutorial/complete`. |
| `pc-rappel` | feuille sur le récap | Après un gros tirage d'un invité. Le récap et la feuille sont à toi. |
| `pc-swap-verrou` | `/swap` en invité | Le modèle de tous les écrans verrouillés pour un invité (votes et propositions du CLUB compris). |
| `pc-retour` | `/signin` (proposée) | « I already have an account ». |
| `pc-conflit` | après OAuth | L'invité qui a des cassettes se connecte à un compte qui en a déjà. La règle (fusion ou perte) n'est pas tranchée. |

**HOME et boutique :** `hf-accueil` (`/`), `hf-quetes` (`/quests`), `hf-notifs` (`/notifications`), `hf-event` (`/event/:slug`), `hf-boutique` (`/shop`).

**TAPES :** `hf-caddy` (`/tapes`, design validé le 22/11), `hf-compartiment` (`/tapes/:archetype`), `hf-cassette` (`/tape/:cardId`), `hf-recycler` (feuille sur la fiche).

**SWAP :** `hf-swap` (`/swap`), `hf-swap-offre` (`/swap/new`), `hf-swap-lien` (`/swap/:code`), `hf-swap-recu` (`/t/:code`).

**CLUB :** `hf-club` (`/club/vote` dans l'app), `hf-proposer` (`/club/suggest`), `hf-halloffame` (`/club/hall-of-fame`). Dans l'app, `/club` est déjà le hub « Le Videoclub » que tu as construit, sans maquette. Son statut d'écran d'arrivée reste à confirmer avec l'utilisateur.

**ME :** `hf-profil` (`/me`), `hf-vitrine` (`/me/showcase`), `hf-joueur` (`/@:username`), `hf-reglages` (`/settings`).

**Pas à toi :** l'ouverture (`web/`), le walkout, le récap et la lecture (`prototypes/cassette/`). Dans les maquettes, les liens vers `wf-ouverture`, `wf-lecture` et `wf-recap` marquent ces points d'intégration. Le hub « Le Videoclub » (manifeste §11) n'est pas dessiné : il reste à confirmer avant d'en faire l'écran d'arrivée de CLUB.

## 5. Le système visuel

Tout vient du POC (`web/styles.css`). Aucune nouvelle police ni nouvelle couleur sans validation.

- **Couleurs :**
  - fond `#141518`, avec un dégradé radial vers `#26282E` en haut ;
  - panneau `#1F2126`, trait `#33363D`, texte `#E8E6E1`, texte secondaire `#A29F97` ;
  - LCD `#1D2A1B`, vert `#A8F07A` (vert atténué `#7FB85C`) ;
  - REC `#FF453A`, ambre `#FFB84D`, jaune `#FFD43B` (focus et guidage) ;
  - papier `#F2EEE2`, encre `#1D3BA8` ;
  - navy `#162044` / `#172247`, rouge loquet `#D8322A`, les trois bandes `#E8402E` / `#F2902A` / `#F5C83A`.
- **Polices :**
  - Michroma pour les titres, touches et onglets, en capitales, espacées de 0,06 à 0,18 em ;
  - VT323 pour tout ce qui se compte ;
  - DM Sans pour le texte courant ;
  - Permanent Marker, seulement sur les étiquettes de cassettes.
- **Composants** (copier les styles depuis les `.dc.html`) :
  - **Haut des onglets :** MEMEMASTERS + voyant REC, compteur de Shards en LCD (mène à la boutique), cloche. Sur ME, les réglages remplacent la cloche.
  - **Haut des sous-écrans :** retour, titre en Michroma, sous-titre LCD facultatif.
  - **Barre d'onglets :** navy à 5 touches, l'onglet actif en rouge loquet.
  - **Touche alu** (dégradé `#ECE9E2` → `#B9B5AC`, ombre `0 4px 0 #6E6B65`) : l'action principale, **une seule par écran**.
  - **Touche navy :** action secondaire. **Petite touche sombre `#2A2D34` :** actions mineures.
  - **Afficheurs LCD :** pastilles et panneaux.
  - **Cassettes :** vue de tranche (caddy) et vue de face (fiches, récaps), avec leurs états (manifeste §1 et [variantes](../cassette/previews/mc-variantes.png)) : NEW (languette rouge), déjà vue (languette grise), ×2, UPGRADED was C, numérotée (tampon), Lost Media (ERASED).
  - **Bulle du tuto :** jaune, 12 mots au plus, avec un projecteur (`box-shadow` géant) et un anneau qui pulse.
- **Raretés (coques) :** C gris, U argent, R bleu, E violet, L or. M (cramoisi) et I (nacré) sont des propositions, à caler avec ta cassette 3D. Les dégradés exacts sont dans `hf-caddy` et `pc-rappel`.
- **Mouvements :**
  - le caddy tremble quand il est scellé ;
  - clignotements LCD ;
  - le tampon LOCKED s'abat, les LED s'allument ;
  - les feuilles montent du bas.

  Le réglage « Reduce motion » et `prefers-reduced-motion` coupent tout ce qui n'est pas essentiel.

## 6. Le texte : la règle de l'utilisateur

L'utilisateur a relevé une tendance à remplir les écrans de texte sans valeur. Le texte des maquettes a été repassé le 23/11 : c'est la copy de référence, en anglais.

Un texte n'a sa place que s'il fait au moins une de ces choses :
- nommer une action ;
- donner une donnée ou un état ;
- annoncer une conséquence avant que le joueur agisse ;
- servir de hook court et délibéré.

Sont donc à proscrire :
- un sous-titre qui répète le titre ;
- une phrase qui décrit ce que l'image montre déjà ;
- une réassurance générique ;
- une règle répétée d'un écran à l'autre ;
- une étiquette décorative.

Les nouveaux textes du dev (états vides, erreurs, chargements) suivent la même règle : le plus court possible. En cas de doute, ne rien écrire.

## 7. Les comportements à coder, absents des PNG

- **Pseudo :**
  - validation en direct (3 à 15 caractères, a-z 0-9 _) ;
  - statuts LCD FREE, TAKEN, TOO SHORT, A-Z 0-9 _ ONLY ;
  - @admin affiche NICE TRY, @mememasters THAT'S US ;
  - le dé ROLL tire un pseudo dans un lexique de mèmes ;
  - 3 suggestions si le pseudo est pris ;
  - Google et Discord restent désactivés tant que le pseudo n'est pas valide.
- **Compte :**
  - le choix du pseudo précède OAuth ; le pseudo est enregistré au retour (`PATCH /api/auth/me/username`) ;
  - l'invité est promu sans perte (SPEC_V1 §5.3) ;
  - les boutons gardent les libellés et logos officiels de Google et Discord (« Continue with Google »).
- **Onboarding** (manifeste §16) :
  - SKIP à chaque étape, qui garde les packs bonus restants ;
  - les notifications sont demandées une seule fois, à l'étape 4 ;
  - le compte est proposé à l'étape 4, depuis ME, sur les écrans verrouillés, et après un gros tirage. Pour ce dernier cas, je propose : Epic ou mieux, une fois par session au maximum, jamais pendant un walkout. C'est à valider.
- **SWAP :**
  - la cassette offerte est verrouillée tant que l'offre est ouverte ;
  - code et lien valables 24 h, avec un compte à rebours ;
  - le créateur de l'offre valide en dernier ;
  - les offres reçues qui déclencheraient le bonus du jour sont marquées.
- **Recyclage :**
  - choix de l'exemplaire, Standard ou à finition ;
  - avertissement « finition perdue » seulement pour l'exemplaire à finition ;
  - calcul : base × finition.
- **Easter eggs**, sans récompense, à garder :
  - 12:00 qui clignote au premier lancement, qu'un tap met à l'heure ;
  - 3 taps sur REC le passent en PAUSE ;
  - « BE KIND, REWIND » sur le minuteur des quêtes et dans la recherche du caddy ;
  - le tri passe en CHAOS au 7e appui ;
  - les cases « ? » vacillent ;
  - « No. 404 · NOT FOUND » sur le tampon de l'événement ;
  - « NO REFUNDS » après 5 taps sur les Shards ;
  - le code d'échange se brouille au tap ;
  - le rickroll est reconnu dans « Suggest a Short » ;
  - « THAT'S YOU » dans le Hall of Fame ;
  - « RATTLE RATTLE… EMPTY » sur le caddy du profil ;
  - 7 taps sur FIRMWARE affichent « DEV MODE: JUST KIDDING » ;
  - les numéros de collectionneur ronds ou en miroir reçoivent un tampon spécial.

  Un easter egg qui rapporterait quelque chose relève du game design.

## 8. Contraintes front

- `100dvh`, zones de sécurité, cibles de 44 px, contraste 4.5:1.
- Toujours des boutons et des liens réels, avec `aria-label` sur les icônes seules.
- 5 iframes YouTube montées au maximum. Les grilles utilisent des miniatures statiques.
- Autoplay muet, un seul Short sonore à la fois, `pointer-events: none` sur les iframes.
- L'embed YouTube affiche son propre titre et son logo pendant 2 à 3 s après le démarrage : rogner et retarder la révélation (voir `prototypes/cassette/`).
- Safari iOS : masquer l'iframe quand une cassette est retournée à plus de 90°.

## 9. Questions ouvertes, à ne pas trancher seul

**Game design (Claude Code, via l'utilisateur)**
- Le contenu du bonus de verrouillage.
- Le seuil du rappel après un gros tirage.
- Fusion ou perte des cassettes d'un invité qui rejoint un compte existant (pc-conflit). Fusionner permettrait d'enchaîner les comptes invités pour cumuler les packs gratuits du tuto.
- Montrer la pity au joueur ? La boutique affiche aujourd'hui « EPIC+ GUARANTEED IN ≤ 12 », comme proposition.
- Les packs bonus restants après le tuto sur HOME et dans la boutique.
- Le barème de recyclage d'Epic, Mythic et Iconic.
- La récompense d'un set créateur complet.
- Les récompenses des quêtes : « Recycle a duplicate » (+50 ou +1 fragment ?), les quêtes hebdo, les Shards par succès.
- Le coût et le plafond du pack d'événement.
- L'échange mystère (la carte donnée est-elle choisie ? le résultat est-il refusable ?), la mise en avant d'une offre (où, et combien de temps), le moment du bonus d'échange, la taille de la wishlist.
- La liste officielle des badges et lesquels restent secrets.
- La condition du mode rapide.
- Le montant du parrainage.
- Le 8e emplacement de vitrine.
- « SCORE », retiré des profils parce qu'il n'est défini nulle part.

**Tech (toi, avec l'utilisateur)**
- La PWA (manifest, service worker). Sur iOS, les notifications push web ne marchent que si l'app est installée sur l'écran d'accueil : la demande de l'étape 4 ne sert à rien dans un onglet Safari. Il faut prévoir une invite d'installation.
- La disponibilité d'un pseudo avant OAuth.
- Le numéro de collectionneur (l'ordre de verrouillage).
- Les erreurs OAuth : annulé, refusé, hors ligne.
- Le domaine des liens d'échange.
- Endpoints manquants (liste du README) : fil des gros tirages et Hall of Fame, premiers numéros d'une série, événement en cours, notifications et push, wishlist, échange mystère, bonus d'échange, fragments, rang de possession, historique d'une cassette, présence d'un joueur, préférences, suppression du compte.
- Les couleurs Mythic et Iconic.
- L'intégration du calque du tuto et de la feuille de rappel dans les scènes d'ouverture et de récap.

## 10. Ce que les maquettes ne couvrent pas

- Les états de chargement, d'erreur, de vide et hors ligne sont presque tous à concevoir pendant le dev, sobrement et dans le même langage.
- Les variantes invité du CLUB (votes, propositions) ne sont pas dessinées : reprendre `pc-swap-verrou`.
- Le caddy de HOME est un dessin 2D qui tient la place de la scène 3D du POC.
- Le rendu a été vérifié sur les aperçus PNG (état initial), pas sur un vrai téléphone.

## 11. Ordre de travail conseillé

1. Lancer l'app telle qu'elle est (`app/README.md` : backend en Docker, puis `npm run dev`) et la comparer aux maquettes, écran par écran.
2. Poser le socle d'interface dans `app/src/` :
   - les tokens en variables CSS ;
   - les polices auto-hébergées ;
   - les composants communs : touches, LCD, panneau, haut d'écran, barre d'onglets, cassettes de tranche et de face, feuille, bulle du tuto.
3. Onboarding : welcome, calque du tuto sur la scène du POC, compte, notifications.
4. HOME et boutique, puis TAPES (le caddy d'abord), SWAP, CLUB et ME. Une page à la fois, en gardant ses appels API.
5. Après chaque écran, le comparer à son PNG en 390 × 844 dans le panneau Browser.

Une maquette qui change pendant le dev se met à jour sur le canvas et dans `hifi/`, dans le même mouvement.
