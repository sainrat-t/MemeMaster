"""Le journal de voyage dans les maquettes : l'image vient du prototype (prototype/carte.js, #semaine-N, et ?apercu pour le cadre du blog),
les commandes sont redessinées ici à l'identique de prototype/index.html."""
import json, os
D = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'prototype', 'voyage.json')))
MARINE, JAUNE, TX, AF = '#1f2a4d', '#ffcf3f', 'Rubik, sans-serif', 'Anton, Impact, sans-serif'
MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']


def resume(n):
    i = len({s['q'] for s in D['semaines'][:n]})
    return f"{n} semaine{'s' if n > 1 else ''}, {i} île{'s' if i > 1 else ''}"


def bouton(corps, style, lab=''):
    return f'<button type="button"{lab} style="box-sizing: border-box; height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 3px solid {MARINE}; border-radius: 10px; background: #fff; color: {MARINE}; font: 700 16px/1 {TX}; {style}">{corps}</button>'


def fleche(d, lab):
    return bouton(f'<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{d}"/></svg>', 'flex: none; width: 44px; padding: 0', f' aria-label="{lab}"')


def plein_ecran(n, img):
    """La carte entière, 390 × 844 : l'en-tête, la carte et les commandes."""
    s = D['semaines'][n - 1]; _, m, j = map(int, s['d'].split('-')); f = (n - 1) / 51; pts = f"{s['p']:,}".replace(',', '\u202f')
    x = 14 + f * (330 - 28)  # le centre du bouton rond, comme dans le navigateur
    return (f'<img src="{img(f"journal-{n}.jpg")}" alt="Carte des îles visitées par Erickson" style="position: absolute; left: 0; top: 0; width: 390px; height: 844px">'
            f'<header style="position: absolute; left: 0; right: 0; top: 0; height: 68px; padding: 9px 16px; box-sizing: border-box; background: {MARINE}; color: #fff; border-bottom: 4px solid {JAUNE}"><h1 style="margin: 0; font: 400 25px/1.15 {AF}">Journal de voyage 2026</h1><p style="margin: 2px 0 0; font-size: 15px; line-height: 1.2">{resume(n)}</p></header>'
            f'<section style="position: absolute; left: 12px; right: 12px; bottom: 12px; padding: 10px 12px 12px; box-sizing: border-box; background: #fffdf6; border: 3px solid {MARINE}; border-radius: 14px; box-shadow: 0 6px 16px rgba(10,30,50,.35)">'
            f'<div style="display: flex; align-items: center; gap: 6px">{fleche("M10 3L4 8l6 5", "Semaine précédente")}<p style="margin: 0; flex: 1; text-align: center; font-size: 15px; line-height: 1.35; white-space: nowrap"><b style="font-size: 18px; line-height: 1.2">Semaine {n}, {j}\u00a0{MOIS[m - 1]}</b><br>@{D["joueurs"][s["q"]]}, {pts} points</p>{fleche("M6 3l6 5-6 5", "Semaine suivante")}</div>'
            f'<div style="position: relative; height: 38px"><span style="position: absolute; left: 0; right: 0; top: 15px; height: 10px; box-sizing: border-box; border: 2px solid {MARINE}; border-radius: 9px; background: linear-gradient(90deg, {JAUNE} {f * 100:.1f}%, #fff {f * 100:.1f}%)"></span><span style="position: absolute; left: {x - 14:.0f}px; top: 6px; width: 28px; height: 28px; box-sizing: border-box; border: 3px solid {MARINE}; border-radius: 50%; background: {JAUNE}"></span></div>'
            f'<div style="display: flex; justify-content: space-between; margin: -4px 0 8px; font-size: 13px; line-height: 1.35">{"".join(f"<span>{t}</span>" for t in ("janv.", "avr.", "juil.", "oct.", "déc."))}</div>'
            f'<div style="display: flex; gap: 8px">{bouton("""<svg width="20" height="14" viewBox="0 0 20 14" fill="currentColor" aria-hidden="true"><path d="M9 0v14L0 7zM19 0v14l-9-7z"/></svg>Rembobiner""", "flex: 1; padding: 0 12px")}{bouton("""<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d="M2 0v14l11-7z"/></svg>Lecture""", "flex: 1; padding: 0 12px")}</div></section>')


def apercu(n, img):
    """Dans le blog : les trois dernières îles."""
    return f'<img src="{img(f"journal-apercu-{n}.jpg")}" alt="Les trois dernières îles visitées par Erickson" style="display: block; width: 352px; height: 290px">'
