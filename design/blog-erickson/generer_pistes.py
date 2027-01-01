"""Maquettes du blog d'Erickson (Box Office) : une même page, trois looks.
python3 -I design/blog-erickson/generer.py <dossier de sortie> [--local]   (--local : photos du dossier, pour l'aperçu)"""
import json, os, re, sys

sortie, local = sys.argv[1], '--local' in sys.argv
BLOB = {'une-a.jpg': '70dbb36648b55b069381144e6108ed4b', 'b-renard.png': '3c3261dd5a5d2f130e7800a1b61ba35d', 'b-chat.png': '426772cbf8c8817701fa09659fae2723',
        'b-lapin.png': '8a1264796cfdb094c2cd0dab6ae53d1e', 'b-heron.png': '1931b532936ab854438329c4fd4444cf', 'b-erickson.png': '07cbe3b4216d668353c31f34ef0ff491'}
img = lambda n: f'photos/{n}' if local else f'/_blob/{BLOB[n]}'

CROIX = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15"/></svg>'
RANGS = [(1, 'b-renard.png', '@jeanpipou', '11 532'), (2, 'b-chat.png', '@lea_cinema', '5 792'), (3, 'b-heron.png', '@static_sam', '2 576')]


def cassette(l):
    """La cassette en pixels de son tee-shirt."""
    r = lambda x, y, w, h, c: f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>'
    return (f'<svg width="{l}" height="{l * 11 // 16}" viewBox="0 0 16 11" shape-rendering="crispEdges" aria-hidden="true" style="flex: none">'
            + r(1, 0, 14, 11, '#ffcf3f') + r(0, 1, 16, 9, '#ffcf3f') + r(2, 2, 12, 5, '#fff6dc') + r(4, 3, 2, 2, '#1f2a4d') + r(10, 3, 2, 2, '#1f2a4d')
            + r(6, 5, 1, 1, '#1f2a4d') + r(9, 5, 1, 1, '#1f2a4d') + r(7, 6, 2, 1, '#1f2a4d') + r(4, 9, 8, 2, '#d9a21c') + '</svg>')


def carte(mer, terre, bord, route, encre, fond, police):
    iles = [('M40 92c-6-22 14-40 38-38 26 2 44 14 40 36-4 20-20 26-42 26-20 0-32-8-36-24z', 78, 62, 'b-heron.png', 'sem. 49'),
            ('M140 168c-8-20 8-36 32-38 24-2 44 10 44 30 0 22-18 32-40 32-18 0-30-8-36-24z', 178, 138, 'b-chat.png', 'sem. 50'),
            ('M244 78c-4-22 14-38 38-36 26 2 42 18 38 38-4 18-20 26-40 24-20 0-32-8-36-26z', 282, 50, 'b-renard.png', 'sem. 51')]
    vides = '<path d="M262 178c-2-10 10-16 22-14 12 2 18 10 14 18-4 8-32 8-36-4z"/><path d="M150 40c0-8 10-12 20-10 10 2 12 10 8 14-6 6-26 6-28-4z"/><path d="M34 188c0-8 10-12 20-10 12 2 14 12 6 16-10 4-26 2-26-6z"/>'
    s = (f'<div style="position: relative; height: 226px; background: {mer}; overflow: hidden"><svg width="358" height="226" viewBox="0 0 358 226" aria-hidden="true" style="position: absolute; inset: 0">'
         f'<g fill="none" stroke="{bord}" stroke-width="2" stroke-dasharray="3 5" opacity=".8">{vides}</g>'
         f'<path d="M78 104C96 150 130 170 176 168S270 130 282 84" fill="none" stroke="{route}" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/>'
         + ''.join(f'<path d="{d}" fill="{terre}" stroke="{bord}" stroke-width="3"/>' for d, *_ in iles) + '</svg>')
    for _, x, y, p, sem in iles:
        s += (f'<img src="{img(p)}" alt="" style="position: absolute; left: {x - 26}px; top: {y - 26}px; width: 52px; height: 52px">'
              f'<span style="position: absolute; left: {x - 34}px; top: {y + 24}px; width: 68px; text-align: center; font: 700 14px/20px {police}; color: {encre}; background: {fond}">{sem}</span>')
    return s + '</div>'


def page(nom, titre, h, polices, liens, racine, corps):
    lien = f'<link href="https://fonts.googleapis.com/css2?{polices}&amp;display=swap" rel="stylesheet">'
    doc = f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{titre}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{lien}
<style>body{{margin:0}}a{{color:{liens[0]}}}a:hover{{color:{liens[1]}}}</style>
</helmet>
<div id="racine" style="position: relative; width: 390px; height: {h}px; box-sizing: border-box; overflow: hidden; {racine}">{corps}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":390,"height":{h}}}}}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>'''
    if local:
        doc = doc.replace('<script src="./support.js"></script>', lien).replace('<helmet>', '').replace('</helmet>', '')
    open(os.path.join(sortie, nom), 'w', encoding='utf8').write(doc)


# ------------------------------------------------------------------ A. Le blog du geek
V, M, J, R = '#2c6a4c', '#1f2a4d', '#ffcf3f', '#c8322a'
TARTAN = (f'background-color: {V}; background-image: linear-gradient(90deg, transparent 0 30px, rgba(255,207,63,.75) 30px 32px, transparent 32px), linear-gradient(0deg, transparent 0 30px, rgba(255,207,63,.75) 30px 32px, transparent 32px), '
          'linear-gradient(90deg, rgba(16,44,38,.42) 0 22px, transparent 22px), linear-gradient(0deg, rgba(16,44,38,.42) 0 22px, transparent 22px); background-size: 62px 62px')
CARTE_A = f'margin: 0 16px 16px; background: #fffdf6; border: 3px solid {M}; border-radius: 10px; overflow: hidden'
P = "'Pixelify Sans', sans-serif"
bt = f'display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 20px; box-sizing: border-box; border: 3px solid {M}; border-radius: 10px; background: {J}; color: {M}; font: 700 17px/1 Rubik, sans-serif'
h2 = lambda t: f'<h2 style="margin: 0; padding: 12px 16px; background: {M}; color: #fff; font: 600 21px/1.1 {P}">{t}</h2>'
rang = ''.join(f'<li style="display: flex; align-items: center; gap: 12px; padding: 8px 16px; border-top: {0 if n == 1 else 2}px solid #e6dfc8"><span style="width: 22px; font: 700 24px/1 Rubik, sans-serif; color: {R}">{n}</span>'
               f'<img src="{img(p)}" alt="" style="width: 52px; height: 52px; border-radius: 50%; background: #cfe6d6"><span style="flex: 1; font-weight: 700">{q}</span><span style="font-weight: 700; white-space: nowrap">{s}</span></li>' for n, p, q, s in RANGS)
page('Main.dc.html', 'A. Le blog du geek', 1638, 'family=Pixelify+Sans:wght@600;700&amp;family=Rubik:wght@400;500;700', (R, M), f'{TARTAN}; color: {M}; font: 400 17px/1.45 Rubik, sans-serif', f'''
<header style="display: flex; align-items: center; gap: 12px; height: 84px; padding: 0 16px; margin-bottom: 16px; background: {M}; color: #fff; border-bottom: 4px solid {J}">
<button type="button" aria-label="Quitter le blog" style="flex: none; width: 44px; height: 44px; padding: 0; display: grid; place-items: center; border: 3px solid #fff; border-radius: 10px; background: transparent; color: #fff">{CROIX}</button>
{cassette(48)}<div><p style="margin: 0; font: 700 31px/1 {P}">Le Piquant</p><p style="margin: 5px 0 0; font-size: 15px; line-height: 1">Le blog d’Erickson</p></div></header>
<article style="{CARTE_A}"><img src="{img('une-a.jpg')}" alt="Erickson et @jeanpipou devant le cinéma de @jeanpipou" style="display: block; width: 100%; height: 264px; object-fit: cover">
<div style="padding: 16px"><p style="margin: 0 0 8px; font-size: 15px; font-weight: 700; color: {R}">Mercredi 23 décembre, 15h00</p>
<h1 style="margin: 0 0 10px; font: 700 27px/1.14 Rubik, sans-serif">Le cinéma de @jeanpipou gagne la semaine</h1>
<p style="margin: 0 0 16px">11 532 points, dont 7 408 grâce à une seule cassette. J’ai recompté sur le ferry. Deux fois.</p>
<button type="button" style="{bt}; width: 100%">Voir sa programmation</button></div></article>
<section style="{CARTE_A}; background: {J}; display: flex; align-items: center; gap: 12px; padding: 8px 16px"><img src="{img('b-lapin.png')}" alt="" style="width: 60px; height: 60px"><p style="margin: 0; flex: 1; font-weight: 700">Ton cinéma<br><span style="font-weight: 500">2 160 points</span></p><span style="font: 700 38px/1 Rubik, sans-serif">4e</span></section>
<section style="{CARTE_A}">{h2('Les 10 cinémas de la semaine')}<ol style="list-style: none; margin: 0; padding: 4px 0">{rang}</ol><div style="padding: 4px 16px 16px"><button type="button" style="{bt}; width: 100%; background: #fff">Voir les 10 cinémas</button></div></section>
<section style="{CARTE_A}">{h2('Entendu sur le ferry')}<div style="padding: 14px 16px 16px"><p style="margin: 0 0 4px; font-size: 15px; font-weight: 700; color: {R}">Vendredi, 10h09</p><p style="margin: 0"><b>@jeanpipou</b> a tiré Astérix en Mythic. Tout le pont a crié. Moi aussi. <a href="#tirage" style="font-weight: 700">Revoir le tirage</a></p></div></section>
<section style="{CARTE_A}">{h2('Les îles où je suis allé')}{carte('#8fd0d6', '#e9d79c', M, R, M, '#fffdf6', 'Rubik')}</section>''')

# ------------------------------------------------------------------ B. Le carnet de voyage
E, C = '#234a94', '#c23a2e'
GRILLE = 'background-color: #fdfdf8; background-image: linear-gradient(#cfe0ee 1px, transparent 1px), linear-gradient(90deg, #cfe0ee 1px, transparent 1px); background-size: 22px 22px'
MA = "'Gochi Hand', cursive"
scotch = lambda st: f'<span aria-hidden="true" style="position: absolute; width: 92px; height: 28px; background: rgba(244,214,120,.82); {st}"></span>'
titre = lambda t: f'<h2 style="margin: 0 0 8px; font: 400 29px/1.1 {MA}; color: {C}"><span style="border-bottom: 3px solid {C}">{t}</span></h2>'
rang = ''.join(f'<li style="display: flex; align-items: center; gap: 12px; min-height: 60px"><span style="width: 24px; font: 400 34px/1 {MA}; color: {C}">{n}</span><img src="{img(p)}" alt="" style="width: 54px; height: 54px"><span style="flex: 1; font: 400 23px/1 {MA}">{q}</span><span style="font: 400 23px/1 {MA}">{s}</span></li>' for n, p, q, s in RANGS)
bt = f'display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 22px; box-sizing: border-box; border: 0; border-radius: 6px; background: {E}; color: #fff; font: 400 23px/1 {MA}'
page('Carnet.dc.html', 'B. Le carnet de voyage', 1548, 'family=Gochi+Hand&amp;family=Nunito+Sans:wght@400;600;700', (C, E), f'{GRILLE}; color: {E}; font: 400 17px/1.45 Nunito Sans, sans-serif', f'''
<header style="display: flex; align-items: center; gap: 14px; height: 88px; padding: 0 18px; margin-bottom: 26px; background: #b98a58; color: #2f1d10; border-bottom: 4px solid #8d6338">
<button type="button" aria-label="Quitter le carnet" style="flex: none; width: 44px; height: 44px; padding: 0; display: grid; place-items: center; border: 0; border-radius: 50%; background: #2f1d10; color: #fff">{CROIX}</button>
<div style="flex: 1; background: #fffdf4; border-radius: 4px; padding: 7px 14px 8px; transform: rotate(-1deg)"><p style="margin: 0; font: 400 31px/1 {MA}">Le Piquant</p><p style="margin: 3px 0 0; font: 400 19px/1 {MA}">Carnet d’Erickson</p></div></header>
<article style="padding: 0 20px; margin-bottom: 30px"><div style="position: relative; background: #fff; padding: 10px 10px 14px; box-shadow: 0 5px 14px rgba(35,50,80,.28); transform: rotate(-1.6deg); margin-bottom: 22px">{scotch('left: -16px; top: -10px; transform: rotate(-28deg)')}{scotch('right: -16px; top: -10px; transform: rotate(26deg)')}<img src="{img('une-a.jpg')}" alt="Erickson et @jeanpipou devant le cinéma de @jeanpipou" style="display: block; width: 100%; height: 248px; object-fit: cover"><p style="margin: 10px 0 0; text-align: center; font: 400 22px/1 {MA}">Nous deux, mercredi 23 décembre</p></div>
<h1 style="margin: 0 0 8px; font: 400 36px/1.02 {MA}">Le cinéma de @jeanpipou gagne la semaine</h1>
<p style="margin: 0 0 16px">11 532 points, dont 7 408 grâce à une seule cassette. J’ai recompté sur le ferry. Deux fois.</p>
<button type="button" style="{bt}">Voir sa programmation</button></article>
<section style="margin: 0 20px 30px; display: flex; background: #f4a63a; color: #2f1d10; border-radius: 8px; transform: rotate(.8deg)"><div style="flex: 1; display: flex; align-items: center; gap: 10px; padding: 8px 14px"><img src="{img('b-lapin.png')}" alt="" style="width: 58px; height: 58px"><p style="margin: 0; font: 400 25px/1.05 {MA}">Ton cinéma<br>2 160 points</p></div><div style="width: 84px; display: grid; place-items: center; border-left: 4px dotted #fdfdf8; font: 400 44px/1 {MA}">4e</div></section>
<section style="margin: 0 20px 30px">{titre('Les 10 cinémas de la semaine')}<ol style="list-style: none; margin: 0 0 10px; padding: 0">{rang}</ol><button type="button" style="{bt}; background: transparent; color: {E}; border: 3px solid {E}">Voir les 10 cinémas</button></section>
<section style="margin: 0 20px 30px">{titre('Entendu sur le ferry')}<p style="margin: 0"><b>Vendredi, 10h09.</b> @jeanpipou a tiré Astérix en Mythic. Tout le pont a crié. Moi aussi. <a href="#tirage" style="font-weight: 700">Revoir le tirage</a></p></section>
<section style="margin: 0 16px">{titre('Les îles où je suis allé')}{carte('transparent', '#f3e3ac', E, C, E, '#fdfdf8', MA)}</section>''')

# ------------------------------------------------------------------ C. Le fanzine
N, JF, RF = '#161616', '#ffd400', '#d3251c'
AN = 'Anton, sans-serif'
bande = lambda t, r=-1.2, c=N, e='#fff': f'<h2 style="display: inline-block; margin: 0 0 12px -20px; padding: 7px 18px 9px 20px; background: {c}; color: {e}; font: 400 25px/1.1 {AN}; text-transform: uppercase; transform: rotate({r}deg)">{t}</h2>'
rang = ''.join(f'<li style="display: flex; align-items: center; gap: 12px; padding: 7px 0; border-bottom: 3px solid {N}"><span style="width: 32px; font: 400 40px/1 {AN}">{n}</span><img src="{img(p)}" alt="" style="width: 54px; height: 54px; background: {JF}"><span style="flex: 1; font-weight: 700">{q}</span><span style="font: 400 23px/1 {AN}">{s}</span></li>' for n, p, q, s in RANGS)
bt = f'display: inline-flex; align-items: center; justify-content: center; min-height: 50px; padding: 0 20px; box-sizing: border-box; border: 0; background: {RF}; color: #fff; font: 400 20px/1 {AN}; text-transform: uppercase'
page('Fanzine.dc.html', 'C. Le fanzine', 1668, 'family=Anton&amp;family=Work+Sans:wght@400;600;700', (RF, N), f'background: #f3f2ee; color: {N}; font: 500 17px/1.42 Work Sans, sans-serif', f'''
<header style="position: relative; height: 128px; padding: 0 20px; background: {JF}; border-bottom: 5px solid {N}"><button type="button" aria-label="Quitter le fanzine" style="position: absolute; left: 16px; top: 16px; width: 44px; height: 44px; padding: 0; display: grid; place-items: center; border: 0; background: {N}; color: #fff">{CROIX}</button>
<p style="margin: 0; position: absolute; left: 76px; top: 12px; font: 400 49px/1.25 {AN}; text-transform: uppercase">Le Piquant</p><p style="margin: 0; position: absolute; left: 78px; top: 84px; font-weight: 700">par Erickson, n° 51</p><img src="{img('b-erickson.png')}" alt="Erickson" style="position: absolute; right: 2px; bottom: 0; width: 104px; height: 104px"></header>
<article style="margin-bottom: 30px"><img src="{img('une-a.jpg')}" alt="Erickson et @jeanpipou devant le cinéma de @jeanpipou" style="display: block; width: 100%; height: 292px; object-fit: cover; border-bottom: 5px solid {N}"><div style="padding: 0 20px"><h1 style="margin: -26px 0 14px; position: relative; font: 400 34px/1.32 {AN}; text-transform: uppercase"><span style="background: {N}; color: {JF}; padding: 2px 10px; box-decoration-break: clone; -webkit-box-decoration-break: clone">Le cinéma de @jeanpipou gagne la semaine</span></h1>
<p style="margin: 0 0 16px">11 532 points, dont 7 408 grâce à une seule cassette. J’ai recompté sur le ferry. Deux fois.</p><button type="button" style="{bt}">Voir sa programmation</button></div></article>
<section style="margin: 0 20px 30px; display: flex; align-items: center; gap: 12px; padding: 8px 14px; background: {JF}; border: 4px solid {N}; transform: rotate(-.8deg)"><img src="{img('b-lapin.png')}" alt="" style="width: 60px; height: 60px"><p style="margin: 0; flex: 1; font-weight: 700">Ton cinéma<br>2 160 points</p><span style="font: 400 46px/1 {AN}">4e</span></section>
<section style="margin: 0 20px 30px">{bande('Les 10 cinémas de la semaine')}<ol style="list-style: none; margin: 0 0 16px; padding: 0">{rang}</ol><button type="button" style="{bt}; background: {N}">Voir les 10 cinémas</button></section>
<section style="margin: 0 20px 30px">{bande('Entendu sur le ferry', .8, RF)}<p style="margin: 0"><b>Vendredi, 10h09.</b> @jeanpipou a tiré Astérix en Mythic. Tout le pont a crié. Moi aussi. <a href="#tirage" style="font-weight: 700">Revoir le tirage</a></p></section>
<section style="margin: 0 16px">{bande('Les îles où je suis allé').replace('-20px', '-16px')}<div style="border: 4px solid {N}">{carte('#fff', JF, N, RF, N, '#fff', 'Work Sans')}</div></section>''')
