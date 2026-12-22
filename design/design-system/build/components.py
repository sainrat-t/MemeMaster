"""Writes project/components/<Comp>/README.md and preview.html for the Île design system.
Usage: python3 -I design/design-system/build/components.py"""
import pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "project" / "components"
REEL = "/_blob/91d94edd27e75bf3da0806dfe5e19885"
BOBY = "/_blob/1c48007b0c3cae4362483f62ef245edf"
GUICHET = "/_blob/0514decde06cd82aeb1b5351cf590057"
MUR = "/_blob/ba882a9075b57c6f960a771578498ac0"

I_BACK = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'
I_SHARE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/></svg>'
I_CLOSE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
I_PLUS = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
I_SEARCH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></svg>'
I_CHEV = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
I_SPARK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z"/></svg>'
TABS = [("accueil", "Accueil", '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'),
        ("programme", "Programme", '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
        ("videotheque", "Vidéothèque", '<rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="8.5" cy="12" r="2"/><circle cx="15.5" cy="12" r="2"/>'),
        ("cinema", "Cinéma", '<path d="M4 20V9l8-5 8 5v11M9 20v-6h6v6"/>'),
        ("moi", "Moi", '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>')]


def nav(active, dot=None):
    items = []
    for i, (k, lab, ic) in enumerate(TABS):
        cur = ' aria-current="page"' if i == active else ''
        d = '<span class="ile-nav__dot" aria-label="Nouveau"></span>' if dot == i else ''
        items.append(f'<a href="#" class="ile-nav__item ile-app--{k}"{cur}><span class="ile-nav__tile"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ic}</svg></span>{lab}{d}</a>')
    return '<nav class="ile-nav" aria-label="Lieux">' + "".join(items) + "</nav>"


def page(group, height, body, width=None, bg="var(--page)", subtitle=None, bleed=False):
    w = f" width={width}" if width else ""
    sub = f' subtitle="{subtitle}"' if subtitle else ""
    pad = "0" if bleed else "24px 20px"
    return (f'<!-- @dsCard group="{group}" height={height}{w}{sub} -->\n<!doctype html>\n<html lang="fr">\n<head><meta charset="utf-8">'
            f'<style>body{{margin:0;background:{bg};font-family:var(--font-text);color:var(--ink)}} .row{{display:flex;gap:10px;align-items:center;flex-wrap:wrap}} .col{{display:flex;flex-direction:column;gap:12px}}</style></head>\n'
            f'<body>\n<div style="padding: {pad}">\n{body}\n</div>\n</body>\n</html>\n')


C = {}  # name -> (readme, preview)

C["Bouton"] = ("""# Bouton

Bouton pilule sans contour : jaune pour l'action du moment, turquoise pour dépenser des Bobines, crème foncé pour le reste.

**Dans l'app :** `src/ui/Bouton.tsx` (variantes `principal`, `secondaire`, `fantome`, `danger`) et les boutons locaux des pages (OPEN · 5, LECTURE, ÉCHANGER) qui doivent tous revenir à ce composant.

| Classe | Correspond à | Usage |
|---|---|---|
| `ile-btn ile-btn--action` | `principal` | L'action du moment : Programmer en Salle 1, Ouvrir un pack gratuit, OPEN · 5. **Un seul par écran.** 54 px. |
| `ile-btn ile-btn--buy` | (nouveau) | Dépenser des Bobines : Acheter · 250 Bobines. Le montant est dans le libellé. 54 px. |
| `ile-btn` | `secondaire`, `fantome` | Échanger, Annuler, Lecture. Fond `tan`, 48 px. |
| `ile-btn ile-btn--danger` | `danger` | Recycler : texte `danger-ink` sur `tan`, jamais de fond rouge. |
| `ile-btn ile-btn--waiting` ou `disabled` | bouton désactivé | Dit pourquoi et quand : « Il manque 100 Bobines », « Revient dans 2 h ». Pointillés `line-dashed`. |
| `ile-btn ile-btn--round` | `lieuRetour`, partage | Bouton rond 48 px avec une icône seule et un `aria-label`. `ile-btn--raised` sur un bandeau. |

Ajoute `ile-btn--float` (ombre `shadow-action`) seulement sur un bouton `action` posé sur une scène ou un voile, et `ile-btn--block` pour la pleine largeur.

**Le consommateur fournit :** le libellé (verbe + objet, casse normale : « Programmer en Salle 1 », pas « PROGRAMMER »), l'icône SVG éventuelle à gauche, `aria-label` pour un bouton rond.

**À éviter :** deux boutons jaunes sur un écran ; un bouton désactivé muet (« Indisponible ») ; les majuscules ; une ombre sur fond uni.
""", page("Actions", 300, f"""<div class="col" style="max-width: 360px">
<button class="ile-btn ile-btn--action ile-btn--block">Programmer en Salle 1</button>
<button class="ile-btn ile-btn--buy ile-btn--block"><span style="width:24px;height:24px;border-radius:50%;background:var(--on-buy);color:var(--buy);display:inline-flex;align-items:center;justify-content:center">{I_PLUS}</span>Acheter · 250 Bobines</button>
<div class="row" style="flex-wrap:nowrap"><button class="ile-btn" style="flex:1">Échanger</button><button class="ile-btn ile-btn--danger" style="flex:1">Recycler</button></div>
<div class="row" style="flex-wrap:nowrap"><button class="ile-btn ile-btn--round" aria-label="Retour">{I_BACK}</button><button class="ile-btn ile-btn--round" aria-label="Partager">{I_SHARE}</button><button class="ile-btn ile-btn--waiting" disabled style="flex:1">Il manque 100 Bobines</button></div>
</div>"""))

C["Etiquette"] = ("""# Etiquette

Pastille de 30 px qui informe sans se toucher : rareté, statut, genre, trait de combo.

**Dans l'app :** `src/ui/Etiquette.tsx` (tons `neutre`, `accent`, `or`, `danger`, `succes`, props `rarete` et `genreCode`).

- **Rareté** : `ile-pill ile-pill--dot` + `<span class="ile-pill__dot ile-dot--rare">`, puis le nom en anglais avec une majuscule (Common, Uncommon, Rare, Epic, Legendary, Mythic, Iconic). La couleur est dans la pastille carrée, le texte reste `ink` : ne mets jamais de texte sur `rarity-*`. Écris toujours le nom entier, jamais « R » ou « rare ».
- **Statut** : `ile-pill--mint` « En salle », `ile-pill--highlight` « Mer. prochain », `ile-pill--night` « ARCHIVED » (mot du lexique, en majuscules).
- **Genre** : `ile-pill ile-genre--dra` « Drame » (couleur du rayon). Code de 3 lettres seulement sur les tranches.
- **Trait ou bonus** : `ile-pill` sur `surface`, `ile-pill--raised` sur `page` (FR, S4, 1 h 42, Indé <300, Boîtier Foil · +0,1 multi).
- **Combo sur le mur** : `ile-pill--combo` avec le nom en `<b>` puis la progression (Cycle Acteur (×2) · 1/2 · Rohrwacher).

**Le consommateur fournit :** le texte, la classe de rareté ou de genre. Durées en « 1 h 42 », pas « 102 min ».

**À éviter :** une étiquette cliquable (c'est un `ile-chip`) ; des majuscules hors lexique.
""", page("Données", 200, """<div class="col">
<div class="row" style="gap:6px"><span class="ile-pill ile-pill--raised ile-pill--dot"><span class="ile-pill__dot ile-dot--common"></span>Common</span><span class="ile-pill ile-pill--raised ile-pill--dot"><span class="ile-pill__dot ile-dot--uncommon"></span>Uncommon</span><span class="ile-pill ile-pill--raised ile-pill--dot"><span class="ile-pill__dot ile-dot--rare"></span>Rare</span><span class="ile-pill ile-pill--raised ile-pill--dot"><span class="ile-pill__dot ile-dot--epic"></span>Epic</span><span class="ile-pill ile-pill--raised ile-pill--dot"><span class="ile-pill__dot ile-dot--legendary"></span>Legendary</span><span class="ile-pill ile-pill--raised ile-pill--dot"><span class="ile-pill__dot ile-dot--mythic"></span>Mythic</span><span class="ile-pill ile-pill--raised ile-pill--dot"><span class="ile-pill__dot ile-dot--iconic"></span>Iconic</span></div>
<div class="row" style="gap:6px"><span class="ile-pill ile-pill--mint">En salle</span><span class="ile-pill ile-pill--highlight">Mer. prochain</span><span class="ile-pill ile-pill--night">ARCHIVED</span><span class="ile-pill ile-genre--dra">Drame</span><span class="ile-pill ile-genre--com">Comédie</span></div>
<div class="row" style="gap:6px"><span class="ile-pill ile-pill--raised">FR</span><span class="ile-pill ile-pill--raised">S4</span><span class="ile-pill ile-pill--raised">1 h 42</span><span class="ile-pill ile-pill--raised">Boîtier Foil · +0,1 multi</span><span class="ile-pill ile-pill--combo"><b>Double Réal</b>1/2 · Brizé</span></div>
</div>"""))

C["CompteurBobines"] = (f"""# CompteurBobines

Pilule qui montre le solde de Bobines avec la Bobine dessinée ; sa variante jaune montre le multiplicateur de la semaine.

**Dans l'app :** `src/ui/CompteurBobines.tsx`. Remplace les deux icônes actuelles (`IconeBobine` disque plein et `BobineIconSmall` de `ShopPage.tsx`) par l'asset `assets/Bobine/bobine.svg`.

- `ile-counter` : solde, en haut à droite du bandeau. 44 px, fond `surface-raised`.
- `ile-counter--compact` : quand le bandeau porte aussi le multiplicateur.
- `ile-counter--multi` : « ×1,10 », fond `action`, icône étincelle.
- `ile-counter__add` : rond `buy` avec un + quand le compteur mène à la Boutique.

**Le consommateur fournit :** le nombre formaté à la française (1 240, ×1,10), `aria-label` « 150 Bobines ».

**À éviter :** une autre icône de Bobine ; le mot « Bobines » à côté du nombre dans le bandeau.
""", page("Données", 110, f"""<div class="row"><span class="ile-counter" aria-label="150 Bobines"><img src="{REEL}" alt="">150</span><span class="ile-counter ile-counter--compact" aria-label="150 Bobines"><img src="{REEL}" alt="">150</span><span class="ile-counter ile-counter--multi">{I_SPARK}×1,10</span><a href="#" class="ile-counter" aria-label="1 240 Bobines, acheter"><img src="{REEL}" alt="">1 240<span class="ile-counter__add">{I_PLUS}</span></a></div>""", bg="var(--app-accueil)"))

C["Bandeau"] = (f"""# Bandeau

Bandeau du haut d'écran, à la couleur de l'appli, avec un bord festonné : retour, titre, compteurs.

**Dans l'app :** `src/ui/LieuScreen.tsx` (`lieuEntete`, `lieuRetour`, `lieuTitre`) et les en-têtes recodés des pages (Boutique, Vidéothèque, Fiche, Choisir).

Ajoute la classe d'appli au conteneur de l'écran : `ile-app--accueil` (Accueil, Boutique), `ile-app--programme` (Ma programmation, Cadre), `ile-app--videotheque` (Vidéothèque, fiche cassette), `ile-app--cinema`, `ile-app--moi`. Le bandeau prend `--band` et `--on-band`.

- Gauche : `ile-btn ile-btn--round ile-btn--raised` retour (absent sur un écran racine).
- Titre : `ile-band__title`, une ligne, coupé par « … ». Casse normale (« Ma programmation »).
- Droite : `ile-counter` (Bobines) puis `ile-counter--multi` si l'écran parle de programmation, ou des boutons ronds (Partager, Flip).
- Une ligne d'info sous le titre : `ile-band--wrap` + `ile-band__meta` (« 2026-W51 · 1/5 salles · 1 h 12 min »).

Le bandeau se pose au-dessus d'une scène sans la cacher : la scène commence sous lui, au même endroit que dans l'app.

**Le consommateur fournit :** le titre, la classe d'appli, les éléments de droite.
""", page("Navigation", 230, f"""<div class="col" style="width:390px;margin:-24px -20px;gap:28px">
<header class="ile-band ile-app--accueil">{'<button class="ile-btn ile-btn--round ile-btn--raised" aria-label="Retour">' + I_BACK + '</button>'}<h1 class="ile-band__title">Boutique</h1><span class="ile-counter"><img src="{REEL}" alt="">150</span></header>
<header class="ile-band ile-band--wrap ile-app--programme"><h1 class="ile-band__title" style="font-size:20px">Ma programmation</h1><span class="ile-counter ile-counter--compact"><img src="{REEL}" alt="">150</span><span class="ile-counter ile-counter--multi">{I_SPARK}×1,10</span><span class="ile-band__meta">2026-W51 · 1/5 salles · 1 h 12 min</span></header>
</div>""", width=390))

C["NavLieux"] = ("""# NavLieux

Barre de navigation flottante en bas d'écran : cinq lieux, la tuile active prend la couleur de son appli.

**Dans l'app :** `src/ui/NavLieux.tsx` (`navLieux`, `navLieuActif`). Les cinq lieux et leur ordre ne changent pas : Accueil, Programme, Vidéothèque, Cinéma, Moi.

- Chaque `ile-nav__item` porte sa classe d'appli (`ile-app--programme`…) et `aria-current="page"` quand il est actif.
- Libellés en casse normale, 12 px.
- `ile-nav__dot` (rouge `notif`) quand quelque chose attend le joueur dans ce lieu : pack gratuit prêt, Tape Report publié.
- La barre flotte à 10 px des bords et 12 px du bas, avec `shadow-float`, au-dessus des scènes. Le contenu défilant garde 100 px de marge basse pour ne pas passer dessous.

**Le consommateur fournit :** l'onglet actif, les points de notification.
""", page("Navigation", 120, nav(1, dot=0), width=390))

C["Segment"] = ("""# Segment

Sélecteur de deux à trois vues d'un même écran, sur un rail `tan`.

**Dans l'app :** `src/ui/Segment.tsx`, utilisé dans la Boutique (Packs / Déco & Style).

- `ile-seg` en `role="tablist"`, chaque `ile-seg__opt` en `role="tab"` avec `aria-selected`.
- Une vue pas encore ouverte garde son onglet avec l'étiquette `ile-pill--highlight` « Bientôt », sans être sélectionnable.

**Le consommateur fournit :** les libellés et la vue active.
""", page("Navigation", 90, """<div role="tablist" class="ile-seg" style="max-width:360px"><button role="tab" aria-selected="true" class="ile-seg__opt">Packs</button><button role="tab" aria-selected="false" class="ile-seg__opt" disabled>Déco &amp; Style <span class="ile-pill ile-pill--highlight" style="height:22px;padding:0 8px;font-size:12px">Bientôt</span></button></div>"""))

C["Filtres"] = (f"""# Filtres

Rangée de filtres et champ de recherche au-dessus des étagères de cassettes.

**Dans l'app :** `woodPill` de `pages/TapesCaddyPage.module.css`, utilisé par la Vidéothèque et Choisir un film (Statut, Rareté, Chercher, Genre, Pays).

- `ile-chip` : 44 px de haut (les filtres actuels font 34 px, sous la cible tactile). `aria-pressed="true"` = filtre actif, en `action`.
- Un filtre qui ouvre une liste (Genre) porte un chevron.
- La rangée défile horizontalement et déborde de l'écran à droite : c'est le signe qu'il y a d'autres filtres.
- `ile-search` : champ de recherche plein, fond `page` (`surface` dans un panneau).

**Le consommateur fournit :** les filtres, l'état actif, le texte d'invite du champ (« Chercher un film »).
""", page("Navigation", 150, f"""<div class="col"><div class="row" style="gap:6px;flex-wrap:nowrap;overflow:hidden"><button class="ile-chip" aria-pressed="true">Statut</button><button class="ile-chip" aria-pressed="false">Rareté</button><button class="ile-chip" aria-pressed="false">{I_SEARCH}Chercher</button><button class="ile-chip" aria-pressed="false">Genre{I_CHEV}</button><button class="ile-chip" aria-pressed="false">Pays</button></div>
<label class="ile-search" style="max-width:360px;background:var(--surface-raised)">{I_SEARCH}<input placeholder="Chercher un film"></label></div>"""))

C["Galet"] = ("""# Galet

Fond irrégulier sans contour ni ombre, la forme de base de tout ce qui contient : cartes, bulles, menus, messages.

**Dans l'app :** remplace `Carte` (`src/ui/Carte.tsx`, bordure 2 px + ombre dure) et les `.card` recodées des pages.

- `ile-galet` : crème `surface` sur `page`.
- `ile-galet--jaune` : `highlight`, pour ce que le joueur choisit (menu, panneau de bonus).
- `ile-galet--nuit` : `night`, pour un message du jeu sans personnage.
- `ile-galet--menthe` : `mint`, cadre d'une cassette mise en avant.
- `ile-tag` : étiquette orange penchée posée sur le bord haut qui nomme le contenu (Boby, Impact, En salle). `ile-tag--s` dans une carte d'information.

La forme est un masque : la couleur vient des jetons. Les fichiers `assets/Formes/` donnent les mêmes formes en SVG pour un outil de dessin.

**Le consommateur fournit :** le contenu et ses marges intérieures (22 px en haut quand il y a une étiquette).
""", page("Surfaces", 190, """<div class="row" style="align-items:stretch;gap:14px;padding-top:12px"><div class="ile-galet" style="flex:1;padding:22px 18px 16px"><span class="ile-tag">Boby</span>Crème</div><div class="ile-galet ile-galet--jaune" style="flex:1;padding:22px 18px 16px">Jaune</div><div class="ile-galet ile-galet--nuit" style="flex:1;padding:22px 18px 16px">Nuit</div><div class="ile-galet ile-galet--menthe" style="flex:1;padding:22px 18px 16px">Menthe</div></div>"""))

C["Replique"] = (f"""# Replique

Bulle de Boby : galet crème, son nom sur l'étiquette penchée, son portrait, et un triangle quand il a autre chose à dire.

**Dans l'app :** `src/ui/Replique.tsx` (portrait via `getBobyPortraitUrl(expression)`). Les bulles recodées de l'accueil, du compte et du tuto doivent revenir à ce composant.

- Toujours `ile-tag` « Boby » : c'est ainsi qu'on sait qui parle.
- Portrait 44 px, coins `radius-icon`, fond `app-accueil`. Choisis l'expression selon le moment (`accueil`, `fier`, `calcul`…).
- Texte en `replique` (16 px, Nunito 800). Un nom de film ou une valeur importante en `<em>` (couleur `buy`).
- `ile-next` en bas à droite quand un tap fait avancer le dialogue.

**Le consommateur fournit :** la phrase de Boby (tutoiement, une idée par bulle, une action ou une conséquence : « Recycle tes doublons dans la Vidéothèque pour gagner des Bobines et ouvrir plus de packs ! »), l'expression.

**À éviter :** une bulle sans le nom ; un texte d'ambiance sans information.
""", page("Surfaces", 170, f"""<div class="ile-galet ile-replique" style="max-width:380px;position:relative"><span class="ile-tag">Boby</span><img class="ile-replique__portrait" src="{BOBY}" alt=""><p class="ile-replique__texte">On programme <em>Un bon petit soldat</em> en Salle 1 ?</p><span class="ile-next"></span></div>"""))

C["MenuChoix"] = ("""# MenuChoix

Galet jaune où le joueur répond à Boby : le choix actif est marqué d'un triangle et surligné au feutre.

**Dans l'app :** nouveau. Remplace les paires de boutons Oui / Non sous une bulle de Boby. La confirmation qui montre des données (stickers, bonus) reste une `Feuille`.

- `ile-galet ile-galet--jaune ile-menu`, `role="menu"`, posé sous la `Replique` ou à côté.
- Chaque réponse est un `ile-menu__item` (`role="menuitemradio"`) ; la réponse actuelle porte `aria-checked="true"` et son texte dans `<span class="ile-mark">`.
- Deux ou trois réponses, la plus probable en premier et active.

**Le consommateur fournit :** les réponses, courtes et à la 1re personne du joueur (« Oui, programme », « Pas maintenant »).
""", page("Surfaces", 150, """<div class="ile-galet ile-galet--jaune ile-menu" role="menu" style="max-width:260px"><button class="ile-menu__item" role="menuitemradio" aria-checked="true"><span class="ile-mark">Oui, programme</span></button><button class="ile-menu__item" role="menuitemradio" aria-checked="false">Pas maintenant</button></div>"""))

C["Message"] = ("""# Message

Galet bleu nuit pour ce que dit le jeu lui-même, sans personnage : horaires, verrouillage, résultat.

**Dans l'app :** `src/ui/Toast.tsx` et les mentions comme « Verrouillage dim. 20h00 ».

- `ile-galet ile-galet--nuit ile-message` pour un message en bloc (toast, carte d'information).
- `ile-pill ile-pill--night` pour une mention courte posée sur une scène (« Verrouillage dim. 20h00 »).
- Texte `on-night`, phrase complète avec l'heure ou le chiffre.

**Le consommateur fournit :** la phrase (« Les résultats tombent dimanche à 20 h. »).
""", page("Surfaces", 120, """<div class="row"><div class="ile-galet ile-galet--nuit ile-message" style="max-width:240px">Les résultats tombent dimanche à 20 h.</div><span class="ile-pill ile-pill--night">Verrouillage dim. 20h00</span></div>"""))

C["Carte"] = (f"""# Carte

Galet crème d'information, nommé par une étiquette penchée, avec des lignes libellé / valeur.

**Dans l'app :** sections de `pages/TapeDetailPage.tsx` (Impact, Film, Résultats, Stickers) et cartes de packs de `pages/ShopPage.tsx`.

- `ile-galet ile-card` + `ile-tag ile-tag--s` pour le nom de la section (casse normale : « Impact »).
- `ile-card__row` : libellé à gauche (une ligne), valeur à droite en gras `ink-deep`. Une ligne sans valeur est une ligne de texte.
- `ile-card__note` : précision de 13 px sous une ligne (règle d'un sticker).
- `ile-card--feature` dans un `ile-galet--menthe` : une cassette mise en avant (affiche + titre + genre).

**Le consommateur fournit :** le nom de la section et les lignes, avec les vraies données (« Combinaison S1 · 238 salles »).
""", page("Surfaces", 190, """<div class="ile-galet ile-card" style="max-width:360px"><span class="ile-tag ile-tag--s">Impact</span><div class="ile-card__row"><span>Boîtier Foil</span><b>+0,1 multi sur toute ta programmation</b></div><div class="ile-card__row"><span>Non-stop</span></div><div class="ile-card__note">+0,2 multi si ce film fait ≥ 800 entrées par salle sur la semaine.</div></div>""", subtitle="Section Impact de la fiche cassette"))

C["Feuille"] = (f"""# Feuille

Panneau qui monte du bas sur un voile bleu nuit pour confirmer une action avec ses conséquences.

**Dans l'app :** `src/ui/Feuille.tsx`, utilisé par Choisir un film (« Programmer en Salle 1 »).

- `ile-scrim` couvre l'écran ; `ile-sheet` (`role="dialog"`, `aria-label` = titre) colle au bas.
- En-tête : `ile-sheet__title` (titre du film) et un `ile-btn ile-btn--round ile-sheet__close` fermer, fond `tan`.
- Corps : des galets (`ile-galet` pour les traits, `ile-galet--jaune` pour le bonus multi).
- Pied : un seul `ile-btn ile-btn--action ile-btn--block ile-btn--float` qui reprend l'action exacte.

**Le consommateur fournit :** le titre, le contenu, l'action, et l'état désactivé avec sa raison (« Déjà en Salle 1 »).
""", page("Surfaces", 260, f"""<div style="position:relative;height:250px;margin:-24px -20px;overflow:hidden"><div class="ile-scrim"></div><section class="ile-sheet" role="dialog" aria-label="Un bon petit soldat" style="position:absolute;left:0;right:0;bottom:0"><div class="ile-sheet__head"><h2 class="ile-sheet__title">Un bon petit soldat</h2><button class="ile-btn ile-btn--round ile-sheet__close" aria-label="Fermer">{I_CLOSE}</button></div><div class="ile-galet" style="padding:12px 14px;display:flex;gap:6px;flex-wrap:wrap"><span class="ile-pill ile-pill--raised">FR</span><span class="ile-pill ile-genre--dra">Drame</span><span class="ile-pill ile-pill--raised">S4</span><span class="ile-pill ile-pill--raised">1 h 42</span></div><button class="ile-btn ile-btn--action ile-btn--block ile-btn--float">Programmer en Salle 1</button></section></div>""", width=390))

C["Cadre"] = (f"""# Cadre

Emplacement d'une salle sur le mur de Ma programmation : vide avec un +, ou l'affiche du film programmé, avec son numéro.

**Dans l'app :** `components/ProgrammeWallStage.tsx`. Les cadres sont peints dans la scène `/scenes/le-mur-prochaine.jpg` ; le composant se pose dessus aux coordonnées de `PROCHAINE_SLOTS` (en % de l'image 756 × 1344). Ne déplace pas ces coordonnées.

- `ile-frame` (un lien vers `/programme/choisir/<salle>`), dimensionné et placé par le consommateur.
- Vide : `ile-frame__empty` avec un + `wood-lip` sur `surface` en pointillés `wood-lip-light`. `aria-label` « Salle 2 : vide, programmer un film ».
- Rempli : `ile-frame__poster` (l'affiche) et l'étiquette du boîtier `ile-pill ile-pill--night ile-frame__case` (FOIL, PRISME…) quand le boîtier donne un bonus.
- `ile-frame__num` : numéro de salle en rond `action`.

**Le consommateur fournit :** la position, l'affiche, le nom du boîtier.

Dans l'app, le mur affiche « PRISME » pour une cassette dont la fiche dit « Boîtier Foil » : le nom affiché ici doit être celui de la fiche.
""", page("Scènes", 360, f"""<div style="position:relative;width:100%;height:100vh;overflow:hidden">
<div style="position:relative;width:112.82%;margin-left:-6.41%;margin-top:-53.85%;aspect-ratio:756/1344;background:url({MUR}) center/cover">
<a href="#" class="ile-frame" aria-label="Salle 1 : Un bon petit soldat" style="position:absolute;left:13.18%;top:32.35%;width:15.9%;height:14.83%"><span class="ile-frame__empty" style="background:var(--night);border-style:solid;border-color:var(--night)"></span><span class="ile-pill ile-pill--night ile-frame__case">FOIL</span><span class="ile-frame__num">1</span></a>
<a href="#" class="ile-frame" aria-label="Salle 2 : vide, programmer un film" style="position:absolute;left:41.36%;top:32.23%;width:15.9%;height:15.09%"><span class="ile-frame__empty">{I_PLUS}</span><span class="ile-frame__num">2</span></a>
<a href="#" class="ile-frame" aria-label="Salle 3 : vide, programmer un film" style="position:absolute;left:70.45%;top:32.23%;width:15.9%;height:15.09%"><span class="ile-frame__empty">{I_PLUS}</span><span class="ile-frame__num">3</span></a>
</div></div>""", subtitle="Sur la scène le-mur-prochaine", bleed=True))

C["Etagere"] = ("""# Etagere

Étagère en bois où se rangent les tranches de cassettes, nommée par une étiquette penchée et un compteur.

**Dans l'app :** `shelfCabinet`, `shelfPlaque`, `shelfCount` de `pages/TapesCaddyPage.module.css` (Vidéothèque) et Choisir un film. Les tranches elles-mêmes (`CaddySpineRow`, `components/CaddyShelf3D.tsx`) sont des objets du jeu : ce système ne les redessine pas.

- `ile-shelf` + `ile-tag` (nom du rayon en casse normale : « Mercredi prochain », « En salle », « ARCHIVED » reste en majuscules) + `ile-shelf__count`.
- `ile-shelf__bay` reçoit la rangée de tranches et défile horizontalement ; `ile-shelf__lip` ferme le bas.
- Rayon vide : `ile-shelf__empty` « Rayon vide ».
- 26 px entre deux étagères (`space-9`) pour laisser respirer l'étiquette.

**Le consommateur fournit :** le nom du rayon, le nombre, les tranches.
""", page("Scènes", 290, """<div style="padding-top:14px"><section class="ile-shelf" aria-label="En salle" style="max-width:360px"><span class="ile-tag">En salle</span><span class="ile-shelf__count">4</span><div class="ile-shelf__bay"><span class="ile-shelf__empty">Rayon vide</span></div><div class="ile-shelf__lip"></div></section></div>"""))

for name, (readme, preview) in C.items():
    d = OUT / name
    d.mkdir(parents=True, exist_ok=True)
    (d / "README.md").write_text(readme)
    (d / "preview.html").write_text(preview)
print(len(C), "components")
