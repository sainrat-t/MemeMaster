"""Écrit project/components/<Comp>/README.md et preview.html, les README des groupes d'assets et la couverture d'Île C.
Usage : python3 -I design/ile-c/design-system/build/components.py"""
import base64, json, pathlib, re

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "project"
B = {k: "/_blob/" + v for k, v in json.loads((HERE / "blobs.json").read_text()).items()}
# Une icône pas encore envoyée sur la page du système est mise en ligne dans l'aperçu
ICON = lambda k: B.get(f"Icones/{k}.svg") or "data:image/svg+xml;base64," + base64.b64encode((OUT / "assets" / "Icones" / f"{k}.svg").read_bytes()).decode()
CADEAU = "data:image/svg+xml;base64," + base64.b64encode((OUT / "assets" / "Objets" / "cadeau.svg").read_bytes()).decode()
REEL, BOBY, PLACE = B["Bobine/bobine.svg"], B["Boby/boby-portrait.png"], B["Scenes/la-place-jour.jpg"]

I_X = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
I_BACK = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'
I_PHONE = lambda s=28: f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 18.5h3"/></svg>'
I_TICKET = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7h17v3a2 2 0 0 0 0 4v3h-17v-3a2 2 0 0 0 0-4z"/><path d="M14.5 7.5v1.5M14.5 11.25v1.5M14.5 15v1.5"/></svg>'
I_PLUS = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
I_SEARCH = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'
RING = "M48 2.75H70A23.25 23.25 0 0 1 93.25 26V70A23.25 23.25 0 0 1 70 93.25H26A23.25 23.25 0 0 1 2.75 70V26A23.25 23.25 0 0 1 26 2.75Z"
APPS = [("programme", "Programme, à faire : 2 salles vides", True), ("videotheque", "Vidéothèque", False),
        ("cineclub", "Ciné-Club, nouveau : un duel t'attend", True), ("tapereport", "Tape Report, nouveau rapport", True),
        ("boutique", "Boutique", False), ("boxoffice", "Le Piquant", False), ("loge", "Ma loge", False),
        ("floydbook", "FloydBook", False), ("courrier", "Courrier, 3 messages non lus", True), ("parametres", "Paramètres", False)]


def page(group, height, body, bg="var(--page)", pad="24px 20px", width=None):
    w = f" width={width}" if width else ""
    return (f'<!-- @dsCard group="{group}" height={height}{w} -->\n<!doctype html>\n<html lang="fr">\n<head><meta charset="utf-8">'
            f'<style>body{{margin:0;background:{bg};font-family:var(--font-text);color:var(--ink)}} .row{{display:flex;gap:12px;align-items:center;flex-wrap:wrap}} .col{{display:flex;flex-direction:column;gap:10px}} a{{color:inherit;text-decoration:none}}</style></head>\n'
            f'<body>\n<div style="padding: {pad}">\n{body}\n</div>\n</body>\n</html>\n')


def close(float_=False):
    return f'<a href="#" class="ilec-close{" ilec-close--float" if float_ else ""}" aria-label="Ranger le téléphone">{I_X}</a>'


def phone_btn(static=False):
    return f'<a href="#" class="ilec-phone-btn{" ilec-phone-btn--static" if static else ""}" aria-label="Ouvrir le téléphone">{I_PHONE()}</a>'


DOT = '<span class="ilec-dot"></span>'


def grid():
    return "".join(f'<a class="ilec-app" href="#" aria-label="{lab}"><span class="ilec-app__icon"><img src="{ICON(k)}" alt="">{DOT if dot else ""}</span></a>' for k, lab, dot in APPS)


FOND_TEL = '''<svg class="ilec-phone__fond" viewBox="0 0 320 570" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="ilecCiel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--lagoon-deep)"/><stop offset=".72" stop-color="var(--lagoon)"/></linearGradient></defs><rect width="320" height="570" fill="url(#ilecCiel)"/><g fill="var(--on-dark)" opacity=".07"><path d="M28 172a14 14 0 0 1 15-14 20 20 0 0 1 37-1 13 13 0 0 1 15 15z"/><path d="M196 262a11 11 0 0 1 12-11 16 16 0 0 1 30-1 10 10 0 0 1 12 12z"/></g><path d="M0 392Q70 330 160 372T320 350V570H0z" fill="color-mix(in srgb, var(--lagoon-deep) 45%, var(--lagoon))"/><g fill="var(--lagoon-deep)"><path d="M112 434v-46h-6l49-36 49 36h-6v46z"/><path d="M34 440l22-62 22 62zM60 440l17-48 17 48z"/><path d="M222 436l20-56 20 56zM250 440l24-68 24 68z"/></g><g fill="var(--ring-light)" opacity=".8"><rect x="128" y="400" width="14" height="14" rx="3"/><rect x="168" y="400" width="14" height="14" rx="3"/></g><path d="M0 446Q90 404 190 432T320 420V570H0z" fill="color-mix(in srgb, var(--lagoon-deep) 82%, var(--ink))"/></svg>'''
SIGNAUX = '''<svg width="42" height="14" viewBox="0 0 42 14" fill="currentColor" aria-hidden="true"><rect x="0" y="8" width="3" height="5" rx="1"/><rect x="4.5" y="5" width="3" height="8" rx="1"/><rect x="9" y="2" width="3" height="11" rx="1"/><rect x="17.75" y="2.75" width="20" height="9.5" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="20" y="5" width="13" height="5" rx="1.2"/><rect x="39.5" y="5.5" width="2" height="4" rx="1"/></svg>'''


def phone_markup(static=True):
    applis = re.findall(r'<div class="ilec-app">.*?</div>|<a [^>]*class="ilec-app".*?</a>', grid(), flags=re.S)
    return (f'<div class="ilec-phone{" ilec-phone--static" if static else ""}" style="height: 590px"><div class="ilec-phone__screen">{FOND_TEL}'
            f'<div class="ilec-phone__statut"><span></span><span class="ilec-phone__ilot"></span><span class="ilec-phone__signaux">{SIGNAUX}</span></div>'
            f'<div class="ilec-phone__widgets"><div class="ilec-phone__widget"><span class="ilec-phone__time">14:32</span><span class="ilec-phone__date">Dimanche 22 déc.</span></div>'
            f'<div class="ilec-phone__widget"><span class="ilec-reels"><img src="{REEL}" alt="">150</span><span class="ilec-phone__date">Bobines</span></div></div>'
            f'<div class="ilec-phone__page"><div class="ilec-phone__grid">{"".join(applis[:6])}</div></div>'
            f'<div class="ilec-phone__grid ilec-phone__dock">{"".join(applis[6:])}</div><span class="ilec-phone__barre"></span></div></div>')


def open_tile(pct=35, ready=True):
    return (f'<button type="button" class="ilec-tile ilec-open{" ilec-open--ready" if ready else ""}" aria-label="Ouvrir un pack : 5 prêts, le suivant dans 2 h 36">'
            f'<svg class="ilec-open__ring" width="96" height="96" viewBox="0 0 96 96" aria-hidden="true"><defs><linearGradient id="ilecRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--ring-light)"/><stop offset=".5" stop-color="var(--ring-mid)"/><stop offset="1" stop-color="var(--ring-dark)"/></linearGradient></defs>'
            f'<path class="ilec-open__track" d="{RING}"/><path class="ilec-open__fill" d="{RING}" stroke="url(#ilecRing)" pathLength="100" stroke-dasharray="{pct} 100"/></svg>'
            f'<span class="ilec-open__ticket">{I_TICKET}</span><span class="ilec-open__word">OPEN</span><span class="ilec-open__timer">2h36</span>'
            f'<span class="ilec-badge ilec-badge--count">5</span></button>')


def phone_tile():
    return (f'<a href="#" class="ilec-tile" aria-label="Ouvrir le téléphone, du nouveau"><span class="ilec-tile__glyph">{I_PHONE(24)}</span>'
            f'<span class="ilec-tile__label">Téléphone</span><span class="ilec-dot ilec-dot--right"></span></a>')


C = {}

C["BoutonFermer"] = ("""# BoutonFermer

Rond cacao de 44 px avec une croix : il range le téléphone et ramène sur La Place, depuis la grille comme depuis n'importe quelle appli.

**Dans l'app :** remplace le bouton retour des bandeaux actuels (`AppShell.tsx`, `lieuRetour`) sur tous les écrans d'appli.

- Toujours en haut à gauche, à 14 px du haut et 16 px du bord (`space-5`).
- Dans une appli, ajoute `ilec-close--float` : il flotte au-dessus du contenu qui défile, avec `shadow-float`.
- Un seul sens partout : « je range le téléphone ». Il ne sert jamais à remonter d'un niveau (c'est `BoutonRetour`).
- Raccourci : glisser vers le bas depuis le haut de l'écran fait la même chose.

**Le consommateur fournit :** le lien vers La Place, `aria-label="Ranger le téléphone"`.

**À éviter :** une croix qui ferme seulement une feuille ou un menu (utilise un autre libellé) ; un texte à côté.
""", page("Navigation", 110, f'<div class="row">{close()}{close(True)}</div>'))

C["BoutonRetour"] = ("""# BoutonRetour

Rond crème de 44 px avec une flèche : il remonte d'un niveau à l'intérieur d'une appli, par exemple d'une conversation à la liste du Courrier.

**Dans l'app :** pages de détail ouvertes depuis une appli (conversation, fiche cassette, choix d'un film).

- Placé juste à droite de la croix (`space-2`), dans `ilec-apphead__nav`.
- N'apparaît jamais au premier niveau d'une appli : là, la croix et le bouton téléphone suffisent.
- Le geste retour du système (bord gauche sur iPhone, bouton retour sur Android) fait la même chose.

**Le consommateur fournit :** le lien vers le niveau du dessus, `aria-label` qui le nomme (« Revenir au Courrier »).

**À éviter :** une flèche qui ramène au téléphone ou à La Place.
""", page("Navigation", 110, f'<div class="row">{close()}<a href="#" class="ilec-back" aria-label="Revenir au Courrier">{I_BACK}</a></div>'))

C["BoutonTelephone"] = ("""# BoutonTelephone

Rond lagon de 60 px avec un téléphone, flottant en bas à droite de chaque appli : il rouvre la grille des applis.

**Dans l'app :** remplace la barre de navigation du bas (`NavBar`, onglets) dans les applis.

- Position fixe : 16 px du bord droit, 20 px du bas, au-dessus du contenu (`z-index` 5), liseré `page` de 3 px et `shadow-float-lagoon`.
- Laisse 80 px libres en bas du contenu qui défile pour qu'il ne cache rien.
- Un bouton d'action en bas d'écran se met à sa gauche, sur la même ligne (`ilec-btn--beside-phone`).
- Pas de point de notification dessus : les points sont sur les icônes de la grille.

**Le consommateur fournit :** le lien vers la grille, `aria-label="Ouvrir le téléphone"`.

**À éviter :** le cacher au défilement ; le dupliquer par un onglet en bas.
""", page("Navigation", 120, f'<div class="row">{phone_btn(True)}</div>'))

C["EnTeteAppli"] = (f"""# EnTeteAppli

Une ligne en haut de l'appli, sans bandeau : la croix, l'icône de l'appli, son nom et une information utile.

**Dans l'app :** remplace les bandeaux colorés (`Bandeau`, `.header` des pages) de Programme, Vidéothèque, Ciné-Club, Boutique, Le Piquant, Ma loge, Paramètres, Courrier, Tape Report.

- `ilec-apphead` : `ilec-apphead__nav` (croix, et retour s'il y a un niveau au-dessus), `ilec-apphead__icon` (icône d'appli à 44 px), `ilec-apphead__title` (`titre-appli`, 26 px) et `ilec-apphead__sub` (`texte-s` en `ink-muted`).
- Le sous-titre est une donnée : « Verrouillage dim. 20h00 », « 5 cassettes », « 3 non lus ». Une ligne, coupée par des points de suspension.
- Une valeur à droite si l'écran en a une (le multiplicateur `ilec-pill--multi` de Programme).
- `ilec-apphead--conversation` : titre en 22 px pour un nom d'expéditeur, avatar à la place de l'icône.
- La couleur de l'appli n'apparaît que dans son icône (et l'écran de lancement) : pas de fond coloré en haut.

**Le consommateur fournit :** l'icône, le nom, le sous-titre, l'éventuelle valeur à droite.

**À éviter :** remettre un bandeau ; deux lignes de sous-titre ; un titre qui répète le sous-titre.
""", page("Navigation", 260, f"""<div class="col" style="gap: 18px; margin: 0 -20px">
<div class="ilec-apphead">{close(True)}<span class="ilec-apphead__icon"><img src="{ICON('programme')}" alt=""></span><div class="ilec-apphead__text"><h1 class="ilec-apphead__title">Programme</h1><div class="ilec-apphead__sub">Verrouillage dim. 20h00</div></div><span class="ilec-pill ilec-pill--multi">×1,00</span></div>
<div class="ilec-apphead">{close(True)}<span class="ilec-apphead__icon"><img src="{ICON('videotheque')}" alt=""></span><div class="ilec-apphead__text"><h1 class="ilec-apphead__title">Vidéothèque</h1><div class="ilec-apphead__sub">5 cassettes</div></div></div>
<div class="ilec-apphead ilec-apphead--conversation"><div class="ilec-apphead__nav">{close(True)}<a href="#" class="ilec-back" aria-label="Revenir au Courrier">{I_BACK}</a></div><span class="ilec-apphead__icon" style="margin-left: 4px"><img src="{ICON('boutique')}" alt=""></span><div class="ilec-apphead__text"><h1 class="ilec-apphead__title">Le Guichet</h1><div class="ilec-apphead__sub">Packs et cadeaux</div></div></div>
</div>"""))

C["Telephone"] = (f"""# Telephone

Le téléphone sort du bas de l'écran, par-dessus La Place qui reste visible : un vrai téléphone (châssis lagon, dalle, îlot, fond d'écran du village) avec deux widgets et les 10 applis.

**Dans l'app :** nouveau composant ; il remplace la barre d'onglets comme point d'entrée vers les lieux.

- Châssis `ilec-phone` : 590 px de haut, à 16 px des bords, 372 px de large au plus, `radius-phone`, métal `lagoon`, touches de volume et de verrouillage, tranche `lagoon-deep` (`shadow-phone`). Dalle `ilec-phone__screen` bordée d'`ink`.
- Fond d'écran `ilec-phone__fond` : le village en silhouette, ton sur ton `lagoon`. Aucune teinte d'icône d'appli dans le fond, pour que les 10 icônes se détachent toutes.
- Derrière : la scène avec `ilec-scrim` (30 %), pour qu'on voie qu'on est toujours sur La Place.
- Barre `ilec-phone__statut` : l'îlot de la caméra et les signaux, décoratifs. L'heure n'y est pas répétée.
- Widgets `ilec-phone__widgets` : heure et date du jeu à gauche, Bobines à droite (lien vers la Boutique).
- Grille `ilec-phone__grid` : 3 colonnes d'icônes de 84 px. Ordre : Programme, Vidéothèque, Ciné-Club, Tape Report, Boutique, Le Piquant ; puis dans le dock `ilec-phone__dock`, 4 colonnes d'icônes de 66 px : Ma loge, FloydBook, Courrier, Paramètres.
- Fermer : la croix flottante au-dessus du téléphone (`ilec-phone__fermer`), glisser vers le bas, ou toucher la scène.
- Ouvrir : la tuile Téléphone de La Place, ou le bouton téléphone flottant d'une appli.

**Le consommateur fournit :** l'heure du jeu, le solde, l'état de chaque point de notification.

**À éviter :** des noms sous les icônes ; des pastilles d'info sous les icônes (refusé le 21/12 : le point suffit) ; un fond plein qui cache la scène.
""", page("Téléphone", 640, phone_markup(), bg="#6b6a63", pad="20px", width=420))

C["IconeAppli"] = ("""# IconeAppli

Icône d'appli de 84 px, dessinée à la main, sans nom : un fond pastel, un objet au trait d'encre cacao, des détails crème et couleur.

**Dans l'app :** nouveau ; les 10 fichiers sont dans `assets/Icones/` (sources et générateur dans `design/ile-c/icons/` ; FloydBook, dessinée à part, dans `design/floydbook/icone/`).

- Un appui ouvre l'appli (écran de lancement, puis l'appli). Un appui long montre le nom dans une bulle au-dessus.
- Le nom est toujours dans `aria-label`, avec ce qui attend : « Programme, à faire : 2 salles vides ».
- Le fond de l'icône est la couleur de l'appli (`app-*`) ; elle sert aussi à son écran de lancement.
- Tailles : 84 px dans la grille, 66 px dans le dock, 44 px dans l'en-tête d'appli, 52 px comme avatar du Courrier, 150 px au lancement.

**Le consommateur fournit :** le lien, l'`aria-label`, le point de notification s'il y a lieu.

**À éviter :** redessiner une icône en géométrique ou à plat (le style fait main a été choisi le 21/12) ; reprendre une icône d'Animal Crossing.
""", page("Téléphone", 112, '<div class="row" style="gap: 14px">' + "".join(f'<span class="ilec-app__icon" style="width: 64px; height: 64px"><img src="{ICON(k)}" alt="" style="width: 64px; height: 64px"></span>' for k, _, _ in APPS) + "</div>"))

C["Notification"] = ("""# Notification

Deux signaux, et pas plus : un point rouge pour « du nouveau à voir ou à faire », une pastille chiffrée quand le nombre compte.

**Dans l'app :** remplace `.ile-nav__dot` et les compteurs posés sur les onglets.

- `ilec-dot` : 24 px, `notif`, cerclé de 4 px `page`, en haut à gauche de l'icône d'appli (`--right` en haut à droite d'une tuile de La Place). Pas de chiffre.
- `ilec-dot--s` : 12 px, sans cercle, à droite d'un message non lu.
- `ilec-badge` : pastille `notif-badge` avec un nombre blanc (non-lus du Courrier). `ilec-badge--count` en lagon pour un stock qui n'est pas une alerte (packs prêts sur OPEN).
- Ce qui allume un point est défini par appli (À trancher : liste dans le canevas Île C).

**Le consommateur fournit :** l'état, et la phrase correspondante dans l'`aria-label` de l'icône.

**À éviter :** un point qui ne s'éteint jamais ; un point sur le bouton téléphone flottant ; un texte d'info sous l'icône.
""", page("Téléphone", 110, f'<div class="row" style="gap: 28px"><span class="ilec-app__icon" style="width: 64px; height: 64px"><img src="{ICON("cineclub")}" alt="" style="width: 64px; height: 64px"><span class="ilec-dot"></span></span><span class="ilec-dot ilec-dot--s"></span><span style="position: relative; width: 60px; height: 40px"><span class="ilec-badge" style="top: 0; right: auto; left: 0">3</span></span><span style="position: relative; width: 60px; height: 40px"><span class="ilec-badge ilec-badge--count" style="top: 0; right: auto; left: 0">5</span></span></div>'))

C["TuilesPlace"] = ("""# TuilesPlace

Les deux tuiles de 96 px en bas de La Place : OPEN pour ouvrir un pack, Téléphone pour sortir le téléphone.

**Dans l'app :** OPEN reprend la forme de `.openFab` en prod (`DioramaScreens.module.css`, `HomePage.tsx`), agrandie de 82 à 96 px ; Téléphone remplace la barre d'onglets.

- `ilec-open` : anneau qui se remplit pendant la recharge du prochain pack (SVG `pathLength="100"`, `stroke-dasharray="<pourcentage> 100"`, dégradé `ring-light` → `ring-mid` → `ring-dark` sur la piste `line`). Au centre : le ticket velours (`ticket`, liseré `ticket-brass`), le mot OPEN (style `open`), le minuteur. En haut à droite, le nombre de packs prêts (`ilec-badge--count`).
- `ilec-open--ready` ajoute le halo doré `shadow-glow` quand au moins un pack est prêt.
- `ilec-tile` + `ilec-tile__glyph` : tuile Téléphone, glyphe blanc sur `lagoon`, libellé 13 px, point de notification à droite si une appli attend.
- Les deux tuiles sont centrées, 20 px d'écart, 24 px du bas. Au-dessus, la bulle de Boby (`ilec-boby`) peut dire ce qui attend.
- OPEN existe aussi dans le téléphone (Boutique) : la tuile reste sur La Place.

**Le consommateur fournit :** le pourcentage de recharge, le minuteur (« 2h36 »), le nombre prêt, l'`aria-label` complet.

**À éviter :** un minuteur sans anneau ou l'inverse ; le mot EJECT (réservé au caméscope).
""", page("La Place", 190, f'<div class="row" style="gap: 20px; padding-top: 14px">{open_tile()}{phone_tile()}<span class="ilec-boby"><img src="{BOBY}" alt="">5 packs gratuits t\'attendent</span></div>', bg="#8aa7b4"))

C["CompteurBobines"] = ("""# CompteurBobines

Le solde de Bobines : une capsule sombre sur la scène et dans les en-têtes d'appli, un simple chiffre dans le widget du téléphone.

**Dans l'app :** `src/ui/CompteurBobines.tsx`, avec l'asset `assets/Bobine/bobine.svg`.

- `ilec-reels ilec-reels--hud` : sur La Place, en haut à gauche, capsule `ink` de 44 px, Bobine 32 px, chiffre blanc 18 px. Elle ouvre la Boutique (`/shop`).
- `ilec-reels ilec-reels--header` : à droite d'un en-tête d'appli (`EnTeteAppli`), capsule `ink` de 44 px, Bobine 26 px, chiffre blanc. Ouvre la Boutique (statique dans la Boutique elle-même).
- `ilec-reels` : dans le widget du téléphone, Bobine 24 px et chiffre, sans fond.
- `ilec-hud` : la capsule voisine sur La Place, échéance de la semaine (« Dim. 20h00 » / « 3/5 salles programmées »), mène à Programme.
- Chiffres en chasse fixe, à la française (1 240).

**Le consommateur fournit :** le solde, `aria-label` « 150 Bobines ».

**À éviter :** le mot « Bobines » à côté du chiffre ; une autre icône de Bobine ; une pastille miel séparée.
""", page("La Place", 120, f'<div class="row"><span class="ilec-reels ilec-reels--hud" aria-label="150 Bobines"><img src="{REEL}" alt="">150</span><span class="ilec-reels ilec-reels--header" aria-label="150 Bobines"><img src="{REEL}" alt="">150</span><span class="ilec-hud"><span class="ilec-hud__main">Dim. 20h00</span><span class="ilec-hud__sub">3/5 salles programmées</span></span></div>', bg="#8aa7b4"))

C["LancementAppli"] = (f"""# LancementAppli

Écran plein de la couleur de l'appli, avec son icône en grand et son nom, le temps qu'elle charge.

**Dans l'app :** nouveau ; s'affiche entre l'appui sur une icône et l'appli.

- `ilec-launch` + `ilec-app--<appli>` : fond `app-*`, deux disques blancs translucides derrière, icône 150 px cerclée de `icon-cream`, nom en `titre-lancement`, texte `ink`.
- L'icône entre avec un petit rebond (`ilec-pop`, 0,35 s), coupé par `prefers-reduced-motion`.
- Durée : le temps du chargement, 600 ms au plus si l'appli est prête. Un appui le passe.

**Le consommateur fournit :** l'appli (classe et icône).

**À éviter :** un texte d'ambiance ; un logo filmarena à la place de l'icône.
""", page("Téléphone", 420, f'<div class="ilec-launch ilec-app--programme" style="height: 380px; border-radius: 24px"><span class="ilec-launch__icon"><img src="{ICON("programme")}" alt=""></span><span class="ilec-launch__name">Programme</span></div>', pad="20px", width=420))

C["Ligne"] = ("""# Ligne

Ligne de liste de 72 px sur fond crème : un film programmé, une cassette, un emplacement vide.

**Dans l'app :** lignes de Ma programmation, de la Vidéothèque, du choix d'un film.

- `ilec-row` : `surface`, bordure 2 px `line`, `radius-row`, 10 px entre deux lignes.
- À gauche : `ilec-row__num` (numéro de salle sur `num`) ou `ilec-row__spine` (bande de 12 px à la couleur du genre).
- Au centre : `ilec-row__title` (`nom`) et `ilec-row__meta` (`texte-s`, « Drame · FR · S4 · en Salle 1 »).
- À droite : la rareté en `ilec-pill`.
- `ilec-row--empty` : pointillés, numéro grisé, « Choisir un film » et un + : c'est un bouton.
- `ilec-section` : titre de groupe (« En salle ») et son compte.

**Le consommateur fournit :** titre, métadonnées, rareté, couleur de genre ou numéro.

**À éviter :** plus de deux lignes de texte ; une rareté écrite en abrégé.
""", page("Contenu", 320, f"""<div class="col">
<div class="ilec-section">En salle <span class="ilec-section__count">4</span></div>
<div class="ilec-row"><span class="ilec-row__num">1</span><div class="ilec-row__text"><div class="ilec-row__title">Un bon petit soldat</div><div class="ilec-row__meta">Drame · FR · S4</div></div><span class="ilec-pill ilec-pill--rare">Rare</span></div>
<div class="ilec-row" style="padding-left: 10px"><span class="ilec-row__spine" style="background: #b3a88e"></span><div class="ilec-row__text"><div class="ilec-row__title">Les Horizons disparus</div><div class="ilec-row__meta">Documentaire · CA · S3 · en Salle 2</div></div><span class="ilec-pill ilec-pill--uncommon">Uncommon</span></div>
<button type="button" class="ilec-row ilec-row--empty"><span class="ilec-row__num">4</span><span class="ilec-row__title" style="flex: 1">Choisir un film</span><span style="color: var(--num)">{I_PLUS}</span></button>
</div>"""))

C["Filtres"] = ("""# Filtres

Capsules de 44 px pour filtrer une liste ; l'actif est plein cacao.

**Dans l'app :** filtres de la Vidéothèque (`Filtres`).

- `ilec-chip` : `surface`, bordure `line`, texte 15 px. Actif : `aria-pressed="true"` passe en `ink` plein, texte blanc.
- `ilec-chip--icon` : recherche, 44 × 44, `aria-label="Chercher"`.
- 8 px entre deux filtres, une seule ligne qui défile à l'horizontale si elle déborde.

**Le consommateur fournit :** les libellés, l'état actif.

**À éviter :** plus de 5 filtres visibles ; des majuscules.
""", page("Contenu", 100, f'<div class="row" style="gap: 8px"><button type="button" class="ilec-chip" aria-pressed="true">Toutes</button><button type="button" class="ilec-chip">Rareté</button><button type="button" class="ilec-chip">Genre</button><button type="button" class="ilec-chip ilec-chip--icon" aria-label="Chercher">{I_SEARCH}</button></div>'))

C["Pastille"] = ("""# Pastille

Pastille d'information non cliquable : rareté, multiplicateur, montant en Bobines.

**Dans l'app :** `rarityPillProps` (`src/components/FeuilleProgrammation.tsx`) et `PastilleBobines` (`src/ui/CompteurBobines.tsx`).

- Rareté : `ilec-pill ilec-pill--common|uncommon|rare|epic|legendary|mythic|iconic`, nom anglais entier. Gris, vert et bleu sont clairs avec un texte foncé ; violet, or et rubis sont pleins ; Iconic est en porcelaine, avec un liseré.
- Multiplicateur : `ilec-pill--multi`, fond `app-programme`, « ×1,00 ».
- Bobines : `ilec-pill--reels`, fond `chip-day`, texte `ink`, `bobine.svg` 18 px + montant (« +50 », « 500 »), sans le mot « Bobines ». `ilec-pill--reels-danger` (`notif-badge`, texte blanc) si le solde est insuffisant.

**Le consommateur fournit :** le texte, la classe.

**À éviter :** une pastille cliquable (c'est un filtre ou une ligne) ; le mot « Bobines » à côté de la pièce.
""", page("Contenu", 130, f'<div class="row" style="gap: 8px; flex-wrap: wrap"><span class="ilec-pill ilec-pill--common">Common</span><span class="ilec-pill ilec-pill--uncommon">Uncommon</span><span class="ilec-pill ilec-pill--rare">Rare</span><span class="ilec-pill ilec-pill--epic">Epic</span><span class="ilec-pill ilec-pill--legendary">Legendary</span><span class="ilec-pill ilec-pill--mythic">Mythic</span><span class="ilec-pill ilec-pill--iconic">Iconic</span><span class="ilec-pill ilec-pill--multi">×1,00</span><span class="ilec-pill ilec-pill--reels"><img src="{REEL}" alt="">+50</span></div>'))

C["Bouton"] = ("""# Bouton

Capsule or de 60 px pour l'action principale d'un écran ; version 44 px dans une bulle ou une carte, version lagon pour OPEN, version prix avec timbre `ink` pour toute dépense ou recyclage en Bobines.

**Dans l'app :** `src/ui/Bouton.tsx` et `BoutonBobines` (`src/ui/CompteurBobines.tsx`).

- `ilec-btn` : `gold`, texte `ink` 20 px, tranche `shadow-gold`. Un seul par écran (« Verrouiller (3/5) »).
- `ilec-btn ilec-btn--price` : action à gauche, timbre sombre `ilec-btn__price` (`ink`, texte blanc, Bobine 22 px + montant) à droite. État `:disabled` sur `surface-sunk`, bordure `line`, timbre atténué.
- `ilec-chip ilec-chip--price` : CTA secondaire de 44 px (`surface`, bordure `line`) avec séparateur vertical et `ilec-chip__price` (Bobine 18 px + montant), ex. Relancer ou Recycler en récap.
- En bas d'écran, à gauche du bouton téléphone flottant : `ilec-btn--block ilec-btn--beside-phone`.
- `ilec-btn--s` : 44 px, 17 px, sans tranche, dans une bulle (« Ouvrir le cadeau »).
- `ilec-btn--lagoon` : OPEN dans une bulle (« OPEN · 5 prêts »), texte blanc.
- Le libellé dit ce qu'il fait, avec le compte s'il y en a un.

**Le consommateur fournit :** le libellé, l'action, et le montant (avec `aria-label` complet).

**À éviter :** deux boutons or sur un écran ; un bouton or sous le bouton téléphone ; le mot « Bobines » à côté du chiffre dans un bouton.
""", page("Contenu", 260, f'<div class="col" style="max-width: 360px; position: relative"><div class="row" style="flex-wrap: nowrap"><button type="button" class="ilec-btn ilec-btn--block" style="flex: 1">Verrouiller (3/5)</button>{phone_btn(True)}</div><button type="button" class="ilec-btn ilec-btn--block ilec-btn--price"><span class="ilec-btn__label">Acheter</span><span class="ilec-btn__price"><img src="{REEL}" alt="">250</span></button><div class="row"><button type="button" class="ilec-btn ilec-btn--s">Ouvrir le cadeau</button><button type="button" class="ilec-chip ilec-chip--price"><span>Relancer</span><span class="ilec-chip__price"><img src="{REEL}" alt="">20</span></button></div></div>'))

C["Courrier"] = ("""# Courrier

Les messages de service sous forme de SMS : une liste de conversations par expéditeur, puis des bulles qui portent leur action.

**Dans l'app :** nouvelle appli ; remplace la page Notifications (`NotificationsPage.tsx`) et les bandeaux de cadeau (`GiftNoticeBanner`).

- Expéditeurs : Boby (conseils, système), Le Guichet (packs, cadeaux), Le Piquant (résultats de la semaine), Lazare (invitations sur une île), joueurs du Ciné-Club (défis). Avatar : l'icône de l'appli concernée, le portrait pour Boby et Lazare.
- `ilec-msg` : ligne de 80 px, avatar 52 px, nom, aperçu sur 2 lignes, heure, `ilec-dot--s` si non lu. `ilec-msg--unread` passe l'aperçu en `ink`.
- Conversation : `ilec-day` entre deux jours, `ilec-bubble` (coin bas gauche `radius-tail`), texte 16 px, heure dessous. Une bulle peut porter un `ilec-btn--s`.
- Don de packs de l'équipe : `ilec-bubble--cadeau`. Une bande de papier cadeau `ilec-bubble__papier` porte l'icône `assets/Objets/cadeau.svg` en 84 px, puis viennent le titre `ilec-bubble__titre` (le nombre de packs), le message, le bouton et l'heure. Dans la liste, `ilec-msg__cadeau` (32 px) se pose sur l'avatar tant que le don n'est pas lu.
- Pas de champ de réponse : c'est un fil d'infos.
- Les non-lus allument le point de l'icône Courrier dans le téléphone.

**Le consommateur fournit :** expéditeur, texte, heure, action éventuelle.

**À éviter :** un message sans information ni action ; « Bienvenue ! » seul ; l'emballage cadeau pour autre chose qu'un don.
""", page("Contenu", 560, f"""<div class="col">
<a href="#" class="ilec-msg ilec-msg--unread"><span class="ilec-msg__pile"><span class="ilec-msg__avatar"><img src="{ICON('boutique')}" alt=""></span><img class="ilec-msg__cadeau" src="{CADEAU}" alt=""></span><span class="ilec-msg__text"><span class="ilec-msg__name">Le Guichet</span><span class="ilec-msg__preview">Cadeau de bienvenue : 1 pack offert.</span></span><span class="ilec-msg__side"><span class="ilec-msg__time">08:12</span><span class="ilec-dot ilec-dot--s"></span></span></a>
<a href="#" class="ilec-msg ilec-msg--unread"><img class="ilec-msg__avatar" src="{BOBY}" alt="" style="background: var(--app-programme)"><span class="ilec-msg__text"><span class="ilec-msg__name">Boby</span><span class="ilec-msg__preview">Ton Tape Report est prêt : 2 cassettes ont changé de rareté.</span></span><span class="ilec-msg__side"><span class="ilec-msg__time">07:30</span><span class="ilec-dot ilec-dot--s"></span></span></a>
<span class="ilec-day">Aujourd'hui</span>
<div class="ilec-bubble ilec-bubble--cadeau"><span class="ilec-bubble__papier" aria-hidden="true"><img src="{CADEAU}" alt=""></span><span class="ilec-bubble__titre">+1 pack bonus offert !</span><span class="ilec-bubble__text">Cadeau de bienvenue : 1 pack offert pour ta première semaine au cinéma.</span><button type="button" class="ilec-btn ilec-btn--s">Ouvrir le cadeau</button><span class="ilec-bubble__time">08:12</span></div>
</div>"""))

for name, (readme, preview) in C.items():
    d = OUT / "components" / name
    d.mkdir(parents=True, exist_ok=True)
    (d / "README.md").write_text(readme)
    (d / "preview.html").write_text(preview)

# ---- couverture
cover = f"""<!-- @dsCard height=300 -->
<!doctype html>
<html lang="fr">
<head><meta charset="utf-8">
<style>
body{{margin:0;background:var(--page)}}
.wrap{{position:relative;width:960px;height:300px;overflow:hidden;background:var(--page)}}
.txt{{position:absolute;left:48px;bottom:44px;max-width:430px}}
.name{{margin:0;font:600 64px/1 var(--font-display);color:var(--ink)}}
.tag{{margin:14px 0 0;font:800 15px/1.35 var(--font-text);color:var(--ink-muted)}}
.phone{{position:absolute;left:540px;top:40px;width:300px;height:300px;border-radius:48px;background:var(--lagoon);box-shadow:0 6px 0 var(--lagoon-deep);padding:10px;box-sizing:border-box}}
.screen{{height:100%;border-radius:38px;background:linear-gradient(var(--lagoon-deep),var(--lagoon));box-shadow:0 0 0 5px var(--ink);display:grid;grid-template-columns:repeat(3,64px);gap:16px 18px;justify-content:center;align-content:start;padding-top:30px}}
.screen img{{width:64px;height:64px;display:block}}
.dot{{position:absolute;width:20px;height:20px;border-radius:50%;background:var(--notif);border:4px solid var(--surface);box-sizing:border-box}}
.btn{{position:absolute;left:870px;top:196px;width:60px;height:60px;border-radius:50%;background:var(--lagoon);border:3px solid var(--page);box-sizing:border-box;box-shadow:var(--shadow-float-lagoon)}}
.x{{position:absolute;left:470px;top:40px;width:44px;height:44px;border-radius:50%;background:var(--cocoa)}}
</style></head>
<body>
<div class="wrap">
<div class="x" aria-hidden="true"></div>
<div class="phone" aria-hidden="true"><div class="screen">{"".join(f'<img src="{ICON(k)}" alt="">' for k, _, _ in APPS)}</div></div>
<span class="dot" style="left: 571px; top: 74px" aria-hidden="true"></span><span class="dot" style="left: 735px; top: 74px" aria-hidden="true"></span>
<div class="btn" aria-hidden="true"></div>
<div class="txt"><h1 class="name">Île C</h1><p class="tag">Le téléphone remplace les onglets : une croix pour revenir sur La Place, un bouton pour la grille d'applis, un point rouge quand quelque chose attend.</p></div>
</div>
</body>
</html>
"""
(OUT / "components" / "Cover").mkdir(parents=True, exist_ok=True)
(OUT / "components" / "Cover" / "preview.html").write_text(cover)
(OUT / "components" / "Cover" / "README.md").write_text("# Cover\n\nCouverture du système Île C : la croix, le téléphone et sa grille, le bouton flottant.\n")

# ---- README des groupes d'assets
(OUT / "assets" / "Icones" / "README.md").write_text(
    "Les 10 icônes d'appli du téléphone, dessinées à la main pour filmarena : fond pastel `app-*`, objet au trait d'encre cacao d'épaisseur variable, détails `icon-*`. "
    "SVG 100 × 100, couleurs fixes, à poser dans un `<img>` ou en ligne à 44, 52, 84 ou 150 px. Ne les recolore pas. "
    "Générées par `design/ile-c/icons/generer_icones.py` (réglages `INK`, `INK_S`, `WOB` en tête) : pour en ajouter une, ajoute-la au générateur plutôt que de la dessiner à part. Exception : `floydbook.svg` (Floyd et sa cravate, qui forment un « f »), générée par `design/floydbook/icone/generer_icone.py`.\n")
(OUT / "assets" / "Objets" / "README.md").write_text(
    "Petits dessins au même trait d'encre que les icônes d'appli, sans fond de couleur : ils se posent sur une surface. `cadeau.svg` signale un don de packs dans le Courrier, en 84 px sur la bulle et en 32 px sur l'avatar. SVG 100 × 100, couleurs fixes `icon-*`, générés par `design/ile-c/icons/generer_icones.py`.\n")
(OUT / "assets" / "Scenes" / "README.md").write_text(
    "La Place de jour (`app/public/scenes/la-place-jour.jpg`), la scène du monde derrière les tuiles et le téléphone. Plein écran, `background-position: center 30%`. Dans l'app, prends les variantes jour, soir et nuit de `app/public/scenes`.\n")
print(len(C), "composants")
