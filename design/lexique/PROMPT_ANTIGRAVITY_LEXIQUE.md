# Brief Antigravity : passer l'app en français, avec le lexique officiel

Brief du 3 décembre 2026. Thibaut a fixé les noms du jeu et le passage de l'app en français. **La référence est le manifeste, §1.1 Lexique** (`docs/MANIFESTE_GAME_DESIGN.md`). Ce brief dit seulement où appliquer ces noms dans le code.

## Le périmètre

- **À changer** : tout ce que voit ou entend le joueur. Textes des écrans et des boutons, `aria-label`, `title` de la page, textes dessinés dans les textures 3D (`fillText` dans `poc/scene/`), notifications, titres et descriptions de quêtes et de badges servis par le backend (`backend/app/db/seed.py`, `core/constants.py`), messages d'erreur.
- **Pas concernés** : identifiants du code, noms de fichiers, clés d'API, colonnes de base (`tape`, `caddy`, `booster`, `shards`… peuvent rester). Les routes (`/tapes`, `/swap`) apparaissent dans l'URL : les renommer ou non, c'est ton choix.
- **Ne pas toucher** aux textes des pages de test `/lab` : elles ne sont pas montrées aux joueurs.

## 1. Le nom du jeu

**filmarena** (temporaire), en minuscules comme Thibaut l'écrit. Il remplace `MEMEMASTERS` dans l'en-tête (`AppShell.tsx`, `mm-brand-title`), `app/index.html`, et partout où le joueur le lit (textures comprises, par exemple `CassetteTextures.js`, `StudioScene.js`, `VcrTvRig3D.js`). Prévoir une seule constante, puisque le nom va encore changer.

## 2. Toute l'UI en français

Sauf ces termes, **gardés en anglais** : les 7 raretés (Common, Rare, Epic, Legendary, Mythic, Iconic…), Tape Report, Reveal, Walkout, God Pack, les touches OPEN et EJECT, le statut ARCHIVED. ▶ LECTURE est déjà en français.

## 3. Les remplacements

| Ancien (à l'écran) | Nouveau |
|---|---|
| tape, tapes, card, carte | **cassette(s)** |
| shell (la coque de rareté) | **coque** |
| case, collector case, jewel-case, étui, finition | **boîtier** (« Open the case » → « Ouvre le boîtier ») |
| J-card, autocollant au dos | **jaquette** |
| stamp, tampon | **sticker décoratif** ; les 21 stickers de jeu sont des **stickers bonus** |
| copy, duplicate, copie | **exemplaire** ; à partir du 2ᵉ : **doublon** (×N) |
| booster, 5-pack, caddy (la boîte 3D qu'on ouvre) | **pack** (« PICK YOUR PACK » → « CHOISIS TON PACK ») |
| Caddy, TAPES (la collection) | **Vidéothèque** |
| compartiments de la collection | **rayons** |
| Spools | **Bobines** |
| affiche (le deck de 5 films), deck | **Ma programmation** (07/12, remplace « Mon Top 5 »). Celle qui est verrouillée : **Programmation en cours** ; celle qu'on compose : **Prochaine programmation** |
| lock, LOCKING TAPE… | **verrouiller**, « VERROUILLAGE… » |
| chips | **jetons** (le score se lit **Jetons × Multi**) |
| synergie | **combo** |
| recycle | **recycler** |
| swap, trade | **échange** ; le swap mystère : **échange à l'aveugle** |
| Lost Media, ERASED, erased tape | **ARCHIVED** (le statut d'un film sorti des salles, manifeste §14) |
| onglet CLUB, club | **CINÉMA** : le cinéma du joueur, que ses amis visitent (voir `design/cinema-da/PROMPT_ANTIGRAVITY_V0_PRETE_POUR_B3.md`). Le Ciné-Club garde son nom ; en v0, l'onglet s'ouvre sur son tableau (Ciné-Club, Box-Office Hebdo, Hall of Fame) |
| Showcase | Vitrine (nom pas encore tranché, à garder simple) |

**Attention, deux sens pour « caddy »** : dans le code Shorts, il désigne à la fois la collection (`TapesCaddyPage`, `CaddyShelf3D`, « Your caddy ») et la boîte 3D du pack (« Drag to rotate 3D caddy », « Gold caddy », `boosterSkin.js`). Le premier devient **Vidéothèque**, le second **pack**.

**« Affiche » garde un seul sens** : l'affiche du film (le poster sur la face avant de la cassette). Elle ne désigne plus jamais les 5 films alignés.

## 4. Des exemples relevés dans le code

| Fichier ou zone | Aujourd'hui | Devient |
|---|---|---|
| `AppShell.tsx`, barre d'onglets | HOME · TAPES · SWAP · CLUB · ME | ACCUEIL · PROGRAMME · VIDÉOTHÈQUE · CINÉMA · MOI (validé le 06/12, TOP 5 renommé le 07/12, wireframes `design/app-boxoffice/v3.html`) |
| `AppShell.tsx` | `${shards} spools, open shop` | `${shards} Bobines, ouvrir la boutique` |
| `TapesCaddyPage.tsx` | « Your caddy », « ALL TAPES », « GUEST CADDY » | « Ta vidéothèque », « TOUTES LES CASSETTES », « VIDÉOTHÈQUE INVITÉ » |
| `OpenBoosterPage.tsx` | « 2/3 · Sealing collector case… » | « 2/3 · Fermeture du boîtier… » |
| `OpenBoosterPage.tsx` | « 3/3 · Applying case stickers… » | « 3/3 · Pose des stickers… » |
| `OpenBoosterPage.tsx` | « 5 MYSTERY TAPES · TAP TO REVEAL » | « 5 CASSETTES MYSTÈRE · TOUCHE POUR RÉVÉLER » |
| `OpenBoosterPage.tsx` | « Hit the latch. The rarest tape always comes out last. » | « La plus rare sort toujours en dernier. » |
| `OpenBoosterPage.tsx` | « Shell color = rarity. Seven levels. This one: Common. » | « Couleur de la coque = rareté. Sept niveaux. Celle-ci : Common. » |
| `SwapPage.tsx` et suivantes | « CONFIRM THE SWAP », « SWAP BLIND », « Trade duplicates » | « CONFIRMER L'ÉCHANGE », « ÉCHANGE À L'AVEUGLE », « Échanger tes doublons » |
| `TapeReportPage.tsx` | « LOST MEDIA », « Erased tape » | « ARCHIVED » ; l'animation d'effacement est déjà retirée (manifeste §14) |
| `seed.py` | « Open your very first MemeMasters booster », « Own 1 erased tape (Lost Media) » | Textes des quêtes et badges à réécrire en français. Les quêtes sont à refaire (manifeste §17) : ne traduis que celles qui restent |

Les textes de la Shorts déjà retirés par le pivot (Founder, `first_tape`, fil rouge…) n'ont pas besoin d'être traduits : supprime-les s'ils sont encore là.

## 5. À la fin

- Un `grep` des anciens termes visibles (`Caddy`, `caddy`, `booster`, `Booster`, `tape`, `Tape` hors « Tape Report », `Spools`, `swap`, `Swap`, `Lost Media`, `MEMEMASTERS`) sur les chaînes affichées ne doit plus rien renvoyer, en dehors des identifiants du code et de `/lab`.
- Une capture de chaque onglet, de l'ouverture d'un pack et de la fiche cassette, à montrer à Thibaut.
