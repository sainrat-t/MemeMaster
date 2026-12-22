#!/usr/bin/env python3
"""Logo « BobyOS » de l'ordinateur du bureau, dessiné pixel par pixel.

Sorties dans app/public/ile-c/ : bobyos-logo.svg (tête et traînée), bobyos-tete.svg (bouton Démarrer),
bobyos-mot.svg (le nom). À afficher à un multiple entier de la grille, sinon les pixels bavent.
Usage : python3 -I design/ile-c/icons/generer_bobyos.py
"""
from pathlib import Path

SORTIE = Path(__file__).resolve().parents[3] / "app/public/ile-c"

COULEURS = {
    "K": "#33261c", "O": "#e8622c", "D": "#c24a1e", "W": "#fff6e2", "R": "#b3262f", "r": "#74222c",
    "Y": "#f2b53a", "P": "#f8a6b2", "E": "#4c2f28", "J": "#f7cd67", "j": "#f9e3a8", "C": "#fbf6ea",
    "T": "#59c9c0", "S": "#143633",
}

# Moitié gauche de la tête : l'autre est son reflet
TETE = """
..........KKKK
.........KRRRR
.........KRRRY
.........KRRYY
..KKKK...KRRRR
.KWWWWK.KYYYYY
KWWEEEWKKrrrrr
KWEEEEEOOKKKKK
KWEEEEOOOOOOOO
KWEEEOOOOOOOOO
.KEEOOOWWWOOOO
.KKOOOOWWWOOOO
..KOOOOOOOOOOO
..KOOOKKKOOOOW
.KOOOKOOOKOWWW
.KDOOOOOOOWWWK
.KDWWWWOOWWWKK
.KWWPPPWWWWWWK
.KWWPPPWWWKWWK
.KDWWWWWWWWKKW
..KDWWWWWWWWWW
...KKWWWWWWWWW
....KKKKWWWWWW
...KRRRRKKKKKK
..KRRRRRRYRKKK
..KRRRRRRRRRRK
..KRRRRRRRYRRR
..KRRRRRRRRRRR
""".split()

LETTRES = {
    "B": "######.. #######. ##...##. ##...##. ######.. #######. ##....## ##....## ##....## ##...### #######. ######..",
    "b": "##...... ##...... ##...... ##...... ######.. #######. ###..### ##....## ##....## ###..### #######. ######..",
    "o": "........ ........ ........ ........ .######. ######## ##....## ##....## ##....## ##....## ######## .######.",
    "y": "........ ........ ........ ........ ##....## ##....## ##....## ##....## ###..### .####### ..###### ......## .....### #######. .#####..",
    "O": "..######.. .########. ###....### ##......## ##......## ##......## ##......## ##......## ##......## ###....### .########. ..######..",
    "S": ".######. ######## ##....## ##...... ###..... #######. .####### .....### ......## ##....## ######## .######.",
}


def tete() -> dict:
    """Pastille de 36 pixels, Boby au milieu, coupé par le bord."""
    px, r = {}, 18
    for y in range(36):
        for x in range(36):
            d = ((x + 0.5 - r) ** 2 + (y + 0.5 - r) ** 2) ** 0.5
            if d <= r:
                px[x, y] = "C" if d > r - 2.2 else ("j" if x + y < 24 else "J")
    for y, ligne in enumerate(TETE):
        for x, c in enumerate(ligne + ligne[::-1]):
            p = (x + 4, y + 6)
            if c != "." and px.get(p, "C") != "C":
                px[p] = c
    return px


def logo() -> dict:
    """La pastille s'effrite vers la gauche, en carrés de plus en plus petits."""
    px = {(x + 18, y): c for (x, y), c in tete().items()}
    # Le bord gauche se détache par rangées
    for y in range(4, 32, 4):
        for x in range(18, 24):
            if (y // 4) % 2 and x < 21:
                for d in range(3):
                    px.pop((x, y + d), None)
    tons = "JOTPRJT"
    for i, y in enumerate(range(5, 31, 4)):
        for colonne, (x, n) in enumerate(((14, 3), (9, 3), (5, 2), (1, 1))):
            if colonne == 3 and i % 2:
                continue
            decale = (i % 2) * 2
            c = tons[(i + colonne) % len(tons)]
            for a in range(n):
                for b in range(n):
                    px[x - decale + a, y + b + (3 - n) // 2] = c
    return px


def mot() -> dict:
    px, x0 = {}, 0
    for lettre, espace in zip("BobyOS", (2, 2, 2, 3, 2, 0)):
        lignes = LETTRES[lettre].split()
        for y, ligne in enumerate(lignes):
            for x, c in enumerate(ligne):
                if c == "#":
                    px[x0 + x, y] = "J" if lettre in "OS" else "C"
        x0 += len(lignes[0]) + espace
    ombre = {(x + 1, y + 1): "S" for x, y in px}
    return {**ombre, **px}


def svg(nom: str, px: dict) -> None:
    x0, y0 = min(x for x, _ in px), min(y for _, y in px)
    l, h = max(x for x, _ in px) - x0 + 1, max(y for _, y in px) - y0 + 1
    traces: dict = {}
    for y in range(h):
        x = 0
        while x < l:
            c = px.get((x + x0, y + y0))
            n = 1
            while c and px.get((x + x0 + n, y + y0)) == c:
                n += 1
            if c:
                traces.setdefault(c, []).append(f"M{x} {y}h{n}v1h-{n}z")
            x += n
    corps = "".join(f'<path fill="{COULEURS[c]}" d="{"".join(t)}"/>' for c, t in traces.items())
    (SORTIE / nom).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{l}" height="{h}" viewBox="0 0 {l} {h}" shape-rendering="crispEdges">{corps}</svg>\n'
    )
    print(nom, l, h)


if __name__ == "__main__":
    svg("bobyos-logo.svg", logo())
    svg("bobyos-tete.svg", tete())
    svg("bobyos-mot.svg", mot())
