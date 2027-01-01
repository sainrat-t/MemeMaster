"""Blog d'Erickson, look retenu (A, le blog du geek) : semaine normale, Nouvel An, attente et panne.
python3 -I design/blog-erickson/generer_blog.py <dossier de sortie> [--local]   (--local : photos du dossier, pour l'aperçu)"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import carte_journal

sortie, local = sys.argv[1], '--local' in sys.argv
BLOB = {'une-toi.jpg': '3e4460738efb85eff69669bb869ea3ff', 'prix-une-51.png': '8aa7f786f4d092f9af5a632bf2afc9d8', 'prix-une-52.png': '2fc8dfa89e0cac755b52a847b6d2fb95', 'prix-une-1.png': 'd6add310c269f3653ee0fb92026e58c2', 'prix-une-toi.png': '8df3d82d3e29ceeaa07dfc347ad72760', 'prix-piquant.png': 'e6638177f59803db906d738791650a4e',
        'journal-2.jpg': 'd1d7ecec3429b64426c94501b4d5fe09', 'journal-20.jpg': 'fa81ff6b28d5bfafcadde1ec369212cf', 'journal-50.jpg': '87416ba1d7ed24c6f41236b26a868e32',
        'journal-apercu-51.jpg': '91e75feb888eef9bcd265dbf8493799c', 'journal-apercu-52.jpg': '080184f22be04c855c3482701f90306b',
        'une-a.jpg': '70dbb36648b55b069381144e6108ed4b', 'b-renard.png': '3c3261dd5a5d2f130e7800a1b61ba35d', 'b-chat.png': '426772cbf8c8817701fa09659fae2723',
        'b-lapin.png': '8a1264796cfdb094c2cd0dab6ae53d1e', 'b-heron.png': '1931b532936ab854438329c4fd4444cf', 'b-erickson.png': '07cbe3b4216d668353c31f34ef0ff491',
        'nuit-lea.jpg': '2bf6013f3512f9a3750a56566307a885', 'nuit-jp.jpg': 'a851b816f9bb2032e1676ce5b80469b2', 'k-asterix.png': '39ae38dfb6e2e45a203cb2eca86c5cc4',
        'k-billie.png': '0271aae41d3ab3941afd6b859255393f', 'k-avengers.png': '8ff7d37d6b25be51005bf14ffe4c4209', 'p-chat2.png': '6e672e8602eaadd75c813779a8c766ca',
        'soiree.jpg': 'c3085a0c8f6f345ba8a8f5ad359efd81', 'o-bob.png': '535593411ef2bd207f08cb9f06d71ea9', 'o-costume.png': '2d7c8474a0406a775985e4ab58178304', 'o-chapeau.png': '72e26a58bcc42f03c4d62a7174b35c31', 'o-machine.png': '27bcc34a2d30651e726ba5e2680a1eb1',
        'o-boule.png': '488bd853747f85fa97622ee4a8094f27', 'o-horloge.png': 'b5bdc92cf7e01df87679a1bd1b404191', 'e-surpris.png': 'afa60c905326dc95eb7838396d18e033'}
img = lambda n: f'photos/{n}' if local else f'/_blob/{BLOB[n]}'

V, M, J, R, PA = '#2c6a4c', '#1f2a4d', '#ffcf3f', '#c8322a', '#fffdf6'
PX, TX, AF = "'Pixelify Sans', sans-serif", 'Rubik, sans-serif', 'Anton, Impact, sans-serif'
NOIR = '#1b1a1f'
TEXTES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'textes.json'), encoding='utf8'))
# Fond clair d'une vignette, fond et encre de la pastille (jetons --rarity-… d'Île C)
RARETES = {'Common': ('#f3efe8', '#ece8e1', '#4f4a43'), 'Uncommon': ('#bfe3b3', '#e4f0df', '#2f6b2a'), 'Rare': ('#b5d3f4', '#e3edf8', '#1f5fa0'), 'Epic': ('#c9a8ff', '#8f4cfb', '#ffffff'), 'Legendary': ('#ffe08a', '#e7c256', '#33261c'),
           'Mythic': ('linear-gradient(130deg, #e0204c 0%, #ff6f8f 34%, #d3143f 52%, #a80d30 100%)', '#e0204c', '#ffffff'),
           'Iconic': ('linear-gradient(130deg, #ffffff 0%, #d5e8fb 30%, #ffffff 52%, #bcd6f8 78%, #eef6ff 100%)', 'linear-gradient(130deg, #ffffff 0%, #e3edf8 42%, #ffffff 64%, #cfe3f7 100%)', '#1f5fa0')}


def pastille(r):
    _, f, e = RARETES[r]
    return f'<span style="display: inline-block; padding: 4px 11px; border-radius: 99px; background: {f}; color: {e}; font: 700 15px/1.2 Rubik, sans-serif{"; box-shadow: inset 0 0 0 1.5px #b3cbe6" if r == "Iconic" else ""}">{r}</span>'



def tartan(fond, ombre, fil):
    return (f'background-color: {fond}; background-image: linear-gradient(90deg, transparent 0 30px, {fil} 30px 32px, transparent 32px), linear-gradient(0deg, transparent 0 30px, {fil} 30px 32px, transparent 32px), '
            f'linear-gradient(90deg, {ombre} 0 22px, transparent 22px), linear-gradient(0deg, {ombre} 0 22px, transparent 22px); background-size: 62px 62px')


JOUR = tartan(V, 'rgba(16,44,38,.42)', 'rgba(255,207,63,.75)')
FETE = tartan('#3a3f8f', 'rgba(20,22,66,.5)', 'rgba(255,207,63,.8)')
CARTE = f'margin: 0 16px 16px; background: {PA}; border: 3px solid {M}; border-radius: 10px; overflow: hidden'
CROIX = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15"/></svg>'
LECTURE = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M5 2.5v13L16 9z" fill="currentColor"/></svg>'


def bouton(t, fond=J, style='width: 100%'):
    return f'<button type="button" style="display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 20px; box-sizing: border-box; border: 3px solid {M}; border-radius: 10px; background: {fond}; color: {M}; font: 700 17px/1 {TX}; {style}">{t}</button>'


def cassette(l, chapeau=False):
    r = lambda x, y, w, h, c: f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>'
    s = (r(1, 0, 14, 11, J) + r(0, 1, 16, 9, J) + r(2, 2, 12, 5, '#fff6dc') + r(4, 3, 2, 2, M) + r(10, 3, 2, 2, M) + r(6, 5, 1, 1, M) + r(9, 5, 1, 1, M) + r(7, 6, 2, 1, M) + r(4, 9, 8, 2, '#d9a21c'))
    if chapeau:  # chapeau de fête, en pixels lui aussi
        s += r(7, -6, 2, 1, '#fff') + r(7, -5, 2, 2, '#ff7fa8') + r(6, -3, 4, 1, '#fff') + r(5, -2, 6, 2, '#ff7fa8')
    y = 6 if chapeau else 0
    return f'<svg width="{l}" height="{round(l * (11 + y) / 16)}" viewBox="0 {-y} 16 {11 + y}" shape-rendering="crispEdges" aria-hidden="true" style="flex: none">{s}</svg>'


def confettis(l, h, n, graine):
    """Confettis carrés, toujours aux mêmes places."""
    s, x = '', graine
    for i in range(n):
        x = (x * 16807) % 2147483647
        a, b, c = x % l, (x // 977) % h, i % 4
        s += f'<rect x="{a}" y="{b}" width="6" height="6" fill="{(J, "#ff7fa8", "#8ff0e0", "#fff")[c]}"/>'
    return f'<svg width="{l}" height="{h}" viewBox="0 0 {l} {h}" shape-rendering="crispEdges" aria-hidden="true" style="position: absolute; left: 0; top: 0; pointer-events: none">{s}</svg>'


FLECHE = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 10H3M9 4l-6 6 6 6"/></svg>'


def entete(fete=False, retour=False):
    return (f'<header style="position: relative; display: flex; align-items: center; gap: 12px; height: 84px; padding: 0 16px; margin-bottom: 16px; background: {M}; color: #fff; border-bottom: 4px solid {J}">'
            + (confettis(120, 80, 14, 91).replace('left: 0', 'left: 268px') if fete else '')
            + f'<button type="button" aria-label="{"Revenir au blog" if retour else "Quitter le blog"}" style="flex: none; width: 44px; height: 44px; padding: 0; display: grid; place-items: center; border: 3px solid #fff; border-radius: 10px; background: transparent; color: #fff">{FLECHE if retour else CROIX}</button>'
            + cassette(48, fete) + f'<div><p style="margin: 0; font: 700 31px/1 {PX}">Le Piquant</p><p style="margin: 5px 0 0; font-size: 15px; line-height: 1">Le blog d’Erickson</p></div></header>')


BOBINE = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../app/public/ile-c/bobine.svg'), encoding='utf8').read().replace('width="64" height="64"', 'width="34" height="34" style="flex: none"').replace(' role="img" aria-label="Bobine"', ' aria-hidden="true"')


def prix(cadre, qui):
    """La récompense du numéro 1 : des Bobines et la une encadrée. `qui` vide : c'est le joueur qui regarde."""
    prendre = '' if qui else f'<div style="padding: 0 16px 16px">{bouton("Prendre ma récompense")}</div>'
    return (f'<div style="border-top: 3px solid {M}; background: #fff6d6"><div style="display: flex; align-items: center; gap: 12px; padding: 12px 16px"><img src="{img(cadre)}" alt="La photo de la semaine dans un cadre rouge" style="flex: none; width: 132px; margin: 0 -4px 0 -8px">'
            f'<div style="flex: 1; min-width: 0"><p style="margin: 0 0 2px; font-weight: 700; font-size: 15px; color: {R}">1er sur 1&nbsp;000 cinémas</p><p style="margin: 0; font-weight: 700; font-size: 16px">{f"{qui} gagne" if qui else "Tu gagnes"}</p><p style="display: flex; align-items: center; gap: 7px; margin: 5px 0 9px; font: 400 25px/1 {AF}; white-space: nowrap">{BOBINE}5&nbsp;000 Bobines</p>'
            f'<p style="margin: 0 0 5px; font-weight: 700; line-height: 1.25">La une encadrée</p>{pastille("Mythic")}</div></div>{prendre}</div>')


def une(photo, alt, date, qui, titre, texte, cadre, toi=False):
    return f'''<article style="{CARTE}"><div style="position: relative"><img src="{img(photo)}" alt="{alt}" style="display: block; width: 100%; height: 264px; object-fit: cover{'; filter: brightness(1.28) saturate(1.05)' if photo.startswith('nuit') else '; object-position: 50% 27%' if toi else ''}">
<span style="position: absolute; left: 16px; bottom: -13px; padding: 6px 12px 5px; background: {R}; color: #fff; font: 400 17px/1 {AF}; text-transform: uppercase">Critique</span></div>
<div style="padding: 26px 16px 16px"><p style="margin: 0 0 6px; font-weight: 700">Le cinéma de {qui}</p>
<h1 style="margin: 0 0 12px; font: 400 35px/1.14 {AF}; text-wrap: balance">{titre}</h1><p style="margin: 0 0 10px">{texte}</p><p style="margin: 0{' 0 16px' if not toi else ''}; font-size: 15px; color: #5a6076">Par Erickson, {date}</p>{'' if toi else bouton('Voir sa programmation')}</div>{prix(cadre, '' if toi else qui)}</article>'''


def h2(t, sous=''):
    """Le panneau lumineux du fronton : lettres noires posées sur des rails."""
    s = f'<p style="margin: 4px 0 0; font: 500 16px/1.3 {TX}; color: {M}">{sous}</p>' if sous else ''
    return (f'<div style="padding: 12px 16px 11px; background: #fff6d6 repeating-linear-gradient(0deg, transparent 0 13px, rgba(31,42,77,.09) 13px 14px); border-bottom: 3px solid {M}; color: {NOIR}">'
            f'<h2 style="margin: 0; font: 400 26px/1.15 {AF}; text-transform: uppercase">{t}</h2>{s}</div>')


def gain(n, taille=20):
    """Des Bobines gagnées, en petit."""
    return f'<span style="display: inline-flex; align-items: center; gap: 5px; font-weight: 700; white-space: nowrap">{BOBINE.replace("34", str(taille), 2)}{n} Bobines</span>'


def ton_cinema(rang, points, plus, nom='Ton cinéma', gagne=''):
    """`gagne` : les Bobines d'une place du 2e au 10e, à prendre ici. Le numéro 1 prend les siennes sous l'article."""
    if gagne:
        return (f'<section style="{CARTE}; background: {J}"><div style="display: flex; align-items: center; gap: 12px; padding: 8px 16px"><img src="{img("b-lapin.png")}" alt="" style="width: 60px; height: 60px"><p style="margin: 0; flex: 1; font-size: 16px; line-height: 1.35"><b style="font-size: 17px">{nom}</b><br>{points} points<br>{plus}</p><span style="font: 400 40px/1 {AF}">{rang}</span></div>'
                f'<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 16px; border-top: 3px solid {M}; background: #fff6d6"><span style="font-size: 17px">{gain(gagne, 28)}</span>{bouton("Prendre", J, "min-width: 112px")}</div></section>')
    return (f'<section style="{CARTE}; background: {J}; display: flex; align-items: center; gap: 12px; padding: 8px 16px"><img src="{img("b-lapin.png")}" alt="" style="width: 60px; height: 60px"><p style="margin: 0; flex: 1; font-size: 16px; line-height: 1.35"><b style="font-size: 17px">{nom}</b><br>{points} points<br>{plus}</p>'
            f'<span style="font: 400 40px/1 {AF}">{rang}</span></section>')


def lignes(rangs, gains=()):
    return '<ol style="list-style: none; margin: 0; padding: 4px 0">' + ''.join(
        f'<li style="display: flex; align-items: center; gap: 12px; padding: 8px 16px; border-top: {0 if i == 0 else 2}px solid #e6dfc8"><span style="width: 22px; font: 400 25px/1 {AF}; color: {R}">{i + 1}</span>'
        f'<img src="{img(p)}" alt="" style="width: 52px; height: 52px; border-radius: 50%; background: #cfe6d6"><span style="flex: 1; font-weight: 700">{q}{f"""<span style="display: block; margin-top: 1px; font-size: 15px">{gain(gains[i], 18)}</span>""" if gains else ""}</span><span style="font-weight: 700; white-space: nowrap">{s}</span></li>'
        for i, (p, q, s) in enumerate(rangs)) + '</ol>'


def classement(rangs):
    return f'<section style="{CARTE}">{h2("Le top 10 des cinémas", "Chacun gagne des Bobines")}{lignes(rangs, ("5&nbsp;000", "2&nbsp;500", "1&nbsp;250"))}<div style="padding: 4px 16px 16px">{bouton("Voir le top 10 complet", "#fff")}</div></section>'


def exploits(coup, inde):
    """coup : (cassette, points, qui, texte) ; inde : (points, qui, texte)."""
    bloc = lambda visuel, nom, points, texte, bord: (f'<li style="display: flex; gap: 14px; align-items: center; padding: 16px; {bord}">{visuel}<div style="flex: 1; min-width: 0"><p style="margin: 0; font-size: 15px; font-weight: 700; color: {R}">{nom}</p>'
                                                     f'<p style="margin: 2px 0 6px; font: 400 29px/1.2 {AF}">{points}</p><p style="margin: 0 0 4px; font-size: 16px">{texte}</p><a href="#programmation" style="display: inline-block; padding: 8px 0; font-size: 16px; font-weight: 700">Voir la programmation</a></div></li>')
    k = f'<img src="{img(coup[0])}" alt="" style="flex: none; width: 100px; height: 142px; transform: rotate(-4deg)">'
    v = f'<div style="flex: none; width: 100px; height: 100px; box-sizing: border-box; border: 3px solid {M}; border-radius: 50%; background: #cfe6d6; overflow: hidden"><img src="{img("p-chat2.png")}" alt="" style="display: block; width: 150px; height: 150px; margin: -10px 0 0 -28px"></div>'
    return (f'<section style="{CARTE}">{h2("Les scènes cultes", "Les exploits de la semaine")}<ul style="list-style: none; margin: 0; padding: 0">'
            + bloc(k, 'Plus Gros Braquage', coup[1], coup[2], 'border-bottom: 2px solid #e6dfc8') + bloc(v, 'Meilleur Coup Indé', inde[0], inde[1], '') + '</ul></section>')


def tirages(liste):
    """L'étagère : des cassettes en 3D, qu'on balaie. Un toucher rejoue le tirage."""
    pastille = {'Mythic': 'background: #e0204c; color: #fff', 'Iconic': 'background: #fff; color: #1f5fa0'}
    s = ''
    for k, rar, qui, quand, plus in liste:
        s += (f'<li style="flex: none; width: 146px"><button type="button" aria-label="Revoir le tirage de {qui}" style="position: relative; display: block; width: 146px; height: 196px; padding: 0; border: 0; background: none"><img src="{img(k)}" alt="" style="width: 138px; height: 196px">'
              f'<span style="position: absolute; right: 2px; bottom: 6px; width: 40px; height: 40px; display: grid; place-items: center; border: 3px solid {M}; border-radius: 50%; background: {J}; color: {M}">{LECTURE}</span></button>'
              f'<div style="height: 8px; margin: 0 -14px 10px 0; background: #b57f4c; border-top: 3px solid #cb965d"></div>'
              f'<span style="display: inline-block; padding: 4px 11px; border-radius: 99px; font: 700 15px/1.2 {TX}; {pastille[rar]}">{rar}</span><p style="margin: 7px 0 0; font-weight: 700; font-size: 16px; line-height: 1.3; overflow-wrap: anywhere">{qui}</p><p style="margin: 2px 0 0; font-size: 15px; line-height: 1.35; color: #cdd5ee">{quand}{"<br>" + plus if plus else ""}</p></li>')
    return (f'<section style="{CARTE}; background: {M}; color: #fff">{h2("Arrêt sur image", "Les plus beaux tirages de l’archipel")}<ul style="list-style: none; margin: 0; padding: 14px 16px 16px; display: flex; gap: 14px; overflow-x: auto">{s}</ul>'
            f'<div style="padding: 0 16px 16px">{bouton("Tous les tirages", "#fff")}</div></section>')




def carte(n):
    return f'<section style="{CARTE}">{h2("Journal de voyage", carte_journal.resume(n))}{carte_journal.apercu(n, img)}<div style="padding: 12px 16px 16px; border-top: 3px solid {M}">{bouton("Ouvrir la carte de l’année")}</div></section>'


NUIT = f'{CARTE}; position: relative; background: #1b2050; color: #fff; border-color: {J}'
# Le premier objet est offert à l'inscription ; les autres se gagnent aux points du festival
LOTS = [('o-chapeau.png', 'Haut-de-forme de minuit', 'Chapeau', 0, 'Uncommon'), ('o-machine.png', 'Machine à confettis', 'Meuble', 5000, 'Rare'),
        ('o-boule.png', 'Boule à facettes', 'Meuble', 9000, 'Rare'), ('o-costume.png', 'Costume de minuit', 'Tenue', 14000, 'Epic')]
nb = lambda n: f'{n:,}'.replace(',', '\u00a0')


def fronton(t, taille=42):
    """Titre du festival, sur le panneau lumineux bordé d'ampoules."""
    a = ''.join(f'<span style="width: 9px; height: 9px; border-radius: 50%; background: {"#fff6c8" if i % 2 else J}; box-shadow: 0 0 7px {J}"></span>' for i in range(14))
    rampe = f'<div aria-hidden="true" style="display: flex; justify-content: space-between; padding: 5px 10px; background: {R}">{a}</div>'
    return (f'<div style="border: 3px solid {M}; border-radius: 8px; overflow: hidden">{rampe}<div style="padding: 10px 12px 12px; text-align: center; color: {NOIR}; background: #fff6d6 repeating-linear-gradient(0deg, transparent 0 13px, rgba(31,42,77,.09) 13px 14px)">'
            f'<h2 style="margin: 0; font: 400 {taille}px/1.12 {AF}; text-transform: uppercase">{t}</h2></div>{rampe}</div>')


def carte_festival(inscrit):
    """Sous la une du blog : ce qu'on gagne, et la porte vers la page du festival."""
    vus = ''.join(f'<span style="flex: 1; height: 74px; display: grid; place-items: center; border-radius: 8px; background: {RARETES[r][0]}"><img src="{img(k)}" alt="" style="max-width: 88%; height: 64px; object-fit: contain"></span>' for k, *_, r in LOTS + [('o-horloge.png', '', '', 0, 'Legendary')])
    texte = f'<p style="margin: 0 0 14px">{TEXTES["maquettes"]["encours" if inscrit else "ouvert"]}</p>'
    return f'''<section style="{NUIT}"><img src="{img('soiree.jpg')}" alt="Erickson et ton villageois en costume de minuit, dans un hall décoré pour le festival" style="display: block; width: 100%; height: 250px; object-fit: cover; object-position: 50% 84%">
<div style="position: relative; margin-top: -34px; padding: 0 14px 16px">{fronton('Festival du Nouvel An', 31)}<div style="display: flex; gap: 6px; margin: 14px 0">{vus}</div>{texte}{bouton('Voir le festival')}</div></section>'''


def bobine(points=None):
    """Les récompenses, une par image de pellicule. `points` : le score du joueur, s'il participe."""
    trous = f'<div aria-hidden="true" style="flex: none; width: 24px; background: repeating-linear-gradient(0deg, transparent 0 7px, #f4efe2 7px 21px, transparent 21px 28px) 5px 0 / 14px 28px repeat-y"></div>'
    s, suivant = '', True
    for k, nom, genre, seuil, rar in LOTS:
        if points is None and not seuil:
            etat = f'<p style="margin: 7px 0 0; font: 400 21px/1.15 {AF}; color: {J}">Offert à l’inscription</p>'
        elif points is None:
            etat = f'<p style="margin: 8px 0 0; font: 400 25px/1.1 {AF}; color: {J}">{nb(seuil)} points</p>'
        elif points >= seuil:
            etat = f'<p style="margin: 10px 0 0"><span style="display: inline-block; padding: 6px 12px 5px; border-radius: 6px; background: {J}; color: {NOIR}; font: 400 17px/1 {AF}; text-transform: uppercase">Dans la boîte</span></p>'
        elif suivant:
            suivant = False
            etat = (f'<div role="img" aria-label="{nb(points)} points sur {nb(seuil)}" style="height: 14px; margin: 12px 0 6px; border: 2px solid {J}; border-radius: 99px; overflow: hidden"><div style="width: {points * 100 // seuil}%; height: 100%; background: {J}"></div></div>'
                    f'<p style="margin: 0; font-weight: 700; color: {J}">Encore {nb(seuil - points)} points</p>')
        else:
            etat = f'<p style="margin: 8px 0 0; font: 400 25px/1.1 {AF}; color: {J}">{nb(seuil)} points</p>'
        s += (f'<li style="display: flex; align-items: center; gap: 14px; margin-bottom: 6px"><button type="button" aria-label="Voir de près : {nom}" style="flex: none; width: 142px; height: 158px; padding: 0; border: 0; border-radius: 8px; background: {RARETES[rar][0]}; display: grid; place-items: center"><img src="{img(k)}" alt="" style="max-width: 122px; height: 146px; object-fit: contain"></button>'
              f'<div style="flex: 1; min-width: 0; padding-right: 4px">{pastille(rar)}<h3 style="margin: 6px 0 0; font: 700 18px/1.25 {TX}">{nom}</h3>{etat}</div></li>')
    return (f'<section style="margin: 0 0 16px; color: #fff"><div style="margin: 0 16px; border: 3px solid {M}; border-bottom: 0; border-radius: 10px 10px 0 0; overflow: hidden">{h2("Décors et costumes", "Un objet offert, trois à débloquer")}</div>'
            f'<div style="display: flex; background: {NOIR}">{trous}<ul style="flex: 1; min-width: 0; list-style: none; margin: 0; padding: 8px 0 2px">{s}</ul>{trous}</div></section>')


def grand_prix(inscrit):
    seuil = '<p style="margin: 8px 0 0">Dernier score retenu : 7 140 points.</p>' if inscrit else ''
    return (f'<section style="{CARTE}; background: {J}">{h2("Le grand prix", "Pour les 5&nbsp;% de cinémas en tête du festival")}<div style="display: flex; align-items: center; gap: 14px; padding: 14px 16px"><img src="{img("o-horloge.png")}" alt="Une grande horloge dont le cadran est une bobine de film" style="flex: none; width: 128px; height: 214px; object-fit: contain">'
            f'<div>{pastille("Legendary").replace("background: #e7c256", "background: #33261c").replace("color: #33261c;", "color: #ffe08a;")}<h3 style="margin: 8px 0 0; font: 400 28px/1.15 {AF}">La Grande Horloge</h3>{seuil}</div></div></section>')


def seances(faites=0):
    s = ''
    for i, (j, m) in enumerate([(6, 'janv.'), (13, 'janv.'), (20, 'janv.'), (27, 'janv.')]):
        ok = i < faites
        s += (f'<li style="flex: 1; padding: 9px 0 8px; text-align: center; border: 3px solid {M}; border-radius: 8px; background: {J if ok else "#fff"}"><span style="display: block; font: 400 30px/1.05 {AF}">{j}</span><span style="display: block; font-size: 15px">{m}</span>'
              f'<span style="display: block; margin-top: 3px; font-size: 15px; font-weight: 700">{("2 480", "2 390")[i] if ok else "15h00"}</span></li>')
    return f'<section style="{CARTE}">{h2("À l’affiche", "Les 4 Tape Reports qui comptent")}<ol style="list-style: none; display: flex; gap: 8px; margin: 0; padding: 16px">{s}</ol></section>'


def hero(inscrit):
    if inscrit:
        bas = (f'<div style="display: flex; align-items: center; gap: 12px; margin-top: 14px; padding: 6px 14px; border-radius: 10px; background: {J}; color: {M}"><img src="{img("b-lapin.png")}" alt="" style="width: 56px; height: 56px"><p style="margin: 0; flex: 1; line-height: 1.35"><b>Ton cinéma</b><br>4 870 points</p><span style="font: 400 38px/1 {AF}">7e</span></div>')
    else:
        bas = f'<p style="margin: 14px 0 6px; font-weight: 700">Du 30 décembre au 26 janvier</p><p style="margin: 0 0 16px">Programme tes films comme d’habitude. Pendant 4 semaines, les points de tes Tape Reports s’additionnent. À chaque palier, tu gagnes un objet.</p>{bouton("Rejoindre le festival")}<p style="margin: 10px 0 0; text-align: center; font-size: 16px">620 cinémas en compétition</p>'
    return f'''<section style="margin: -16px 0 16px; color: #fff; background: #1b2050; border-bottom: 4px solid {J}"><img src="{img('soiree.jpg')}" alt="Erickson et ton villageois en costume de minuit, dans un hall décoré pour le festival" style="display: block; width: 390px; height: 430px; object-fit: cover">
<div style="position: relative; margin-top: -44px; padding: 0 16px 18px">{fronton('Festival<br>du Nouvel An')}{bas}</div></section>'''


def classement_festival():
    return f'<section style="{CARTE}">{h2("En compétition", "Le total des 2 premières séances")}{lignes([("b-chat.png", "@lea_cinema", "16 310"), ("b-renard.png", "@jeanpipou", "15 940"), ("b-heron.png", "@static_sam", "9 205")])}<div style="padding: 4px 16px 16px">{bouton("Voir les 620 cinémas", "#fff")}</div></section>'


def ferry():
    return f'''<section style="{CARTE}"><div style="position: relative; height: 300px; background: #bfe9f2; overflow: hidden">
<svg width="352" height="300" viewBox="0 0 352 300" aria-hidden="true" style="position: absolute; left: 0; top: 0"><circle cx="292" cy="58" r="26" fill="{J}"/><path d="M36 76c4-16 26-20 36-8 14-8 32 0 32 14H34z" fill="#fff"/><rect y="196" width="352" height="104" fill="#5fb6c4"/><path d="M238 196c8-30 30-42 52-36 20 6 34 20 40 36z" fill="{V}"/>
<g stroke="{M}" stroke-width="4" stroke-linejoin="round"><path d="M168 150h84v52h-84z" fill="#fff"/><path d="M206 112h26v38h-26z" fill="{R}"/><path d="M44 200h252l-34 58H78z" fill="{R}"/><path d="M49 209h242l-6 11H56z" fill="#fff"/></g><g fill="{M}"><circle cx="190" cy="176" r="8"/><circle cx="228" cy="176" r="8"/></g>
<path d="M0 252q22-14 44 0t44 0 44 0 44 0 44 0 44 0 44 0 44 0v48H0z" fill="#3f9aab"/></svg><img src="{img('b-erickson.png')}" alt="Erickson sur le pont du ferry" style="position: absolute; left: 62px; top: 86px; width: 116px; height: 116px"></div>
<div style="padding: 16px"><h1 style="margin: 0 0 10px; font: 400 35px/1.14 {AF}">Attention, spoiler</h1><p style="margin: 0 0 16px">Tu n’as pas encore vu ta séance. Je reste sur le ferry et je ne dis rien.</p>{bouton('Voir mon Tape Report')}</div></section>'''


def panne():
    return f'''<section style="{CARTE}; text-align: center; padding: 26px 20px 20px"><img src="{img('e-surpris.png')}" alt="Erickson, surpris" style="width: 220px; height: 220px"><h1 style="margin: 12px 0 10px; font: 400 38px/1.12 {AF}">Blog hors ligne</h1><p style="margin: 0 0 18px">La pellicule a cassé. J’ai du scotch, donne-moi deux minutes.</p>{bouton('Réessayer')}</section>'''


def page(nom, titre, h, fond, corps):
    lien = '<link href="https://fonts.googleapis.com/css2?family=Anton&amp;family=Pixelify+Sans:wght@600;700&amp;family=Rubik:wght@400;500;700&amp;display=swap" rel="stylesheet">'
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
<style>body{{margin:0}}a{{color:{R}}}a:hover{{color:{M}}}</style>
</helmet>
<div style="position: relative; width: 390px; height: {h}px; box-sizing: border-box; overflow: hidden; {fond}; color: {M}; font: 400 17px/1.45 {TX}">{corps}</div>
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


TIRAGES = [('k-asterix.png', 'Mythic', '@jeanpipou', 'Vendredi, 10h09', ''), ('k-billie.png', 'Mythic', '@Guest_2dd38c', 'Mardi, 14h37', 'Glitch, Talon de ticket'), ('k-avengers.png', 'Iconic', '@Guest_09467e', 'Mardi, 10h30', '')]
MQ, S51, SUITE = TEXTES['maquettes'], TEXTES['reelles'][-1], TEXTES['suite']
page('Main.dc.html', 'Une semaine normale', 3063, JOUR, entete()
     + une('une-a.jpg', 'Erickson et @jeanpipou devant le cinéma de @jeanpipou', 'mercredi 23 décembre', '@jeanpipou', S51['titre'], S51['texte'], 'prix-une-51.png')
     + ton_cinema('4e', '2 160', 'À 416 points du podium', gagne='500')
     + exploits(('k-billie.png', '+7 408 points', '<b>@jeanpipou</b><br>' + MQ['braquage']), ('840 points', '<b>@joueur_d1a41b</b><br>' + MQ['inde']))
     + classement([('b-renard.png', '@jeanpipou', '11 532'), ('b-chat.png', '@lea_cinema', '5 792'), ('b-heron.png', '@static_sam', '2 576')])
     + tirages(TIRAGES) + carte(51))
page('NouvelAn.dc.html', 'Nouvel An, le blog', 3672, FETE, entete(True)
     + une('nuit-lea.jpg', 'Erickson et @lea_cinema en chapeau de fête devant le cinéma de @lea_cinema', 'mercredi 30 décembre', '@lea_cinema', SUITE['52']['titre'], SUITE['52']['texte'], 'prix-une-52.png')
     + carte_festival(False) + ton_cinema('5e', '2 480', 'À 640 points du podium', gagne='500')
     + exploits(('k-asterix.png', '+5 130 points', '<b>@lea_cinema</b><br>' + MQ['braquage52']), ('1 060 points', '<b>@joueur_d1a41b</b><br>' + MQ['inde52']))
     + classement([('b-chat.png', '@lea_cinema', '9 240'), ('b-renard.png', '@jeanpipou', '7 815'), ('b-heron.png', '@static_sam', '3 120')])
     + tirages(TIRAGES) + carte(52))
page('Festival.dc.html', 'Page du festival, avant de participer', 2280, FETE, entete(True, True) + hero(False) + bobine() + grand_prix(False) + seances())
page('FestivalInscrit.dc.html', 'Page du festival, en cours', 2508, FETE, entete(True, True) + hero(True) + bobine(4870) + grand_prix(True) + classement_festival() + seances(2))
page('NouvelAnInscrit.dc.html', 'Nouvel An, le blog une fois inscrit', 1649, FETE, entete(True)
     + une('nuit-jp.jpg', 'Erickson et @jeanpipou en chapeau de fête devant le cinéma de @jeanpipou', 'mercredi 13 janvier', '@jeanpipou', SUITE['1']['titre'], SUITE['1']['texte'], 'prix-une-1.png')
     + carte_festival(True) + ton_cinema('6e', '2 390', 'À 310 points du podium', 'Ton cinéma cette semaine', '500'))


def journal(titre, sous, cas):
    s = ''.join(f'<li style="padding: 14px 16px; border-top: {0 if i == 0 else 2}px solid #e6dfc8"><p style="margin: 0 0 3px; font-size: 15px; font-weight: 700; color: {R}">{e}</p><h3 style="margin: 0 0 5px; font: 400 25px/1.18 {AF}">{c["titre"]}</h3><p style="margin: 0; font-size: 16px">{c["texte"]}</p></li>' for i, (e, c) in enumerate(cas))
    return f'<section style="{CARTE}">{h2(titre, sous)}<ul style="list-style: none; margin: 0; padding: 0">{s}</ul></section>'


page('Textes.dc.html', 'Les textes, semaine par semaine', 2345, JOUR, entete()
     + journal('Tes vraies semaines', 'Écrites par le moteur, avec la base de test', [(f"Semaine {c['sem']}, @{c['qui']}", c) for c in reversed(TEXTES['reelles'])])
     + journal('Les cas rares', '', [(c['nom'], c) for c in TEXTES['rares']]))

page('TextesCourants.dc.html', 'Les textes les plus courants', 2211, JOUR, entete()
     + journal('Premières victoires', 'Cas courant : 14 titres, 14 textes', [(f'Exemple {i + 1}', c) for i, c in enumerate(TEXTES['premieres'])])
     + journal('Semaines ordinaires', 'Cas courant : 14 titres, 14 textes', [(f'Exemple {i + 1}', c) for i, c in enumerate(TEXTES['ordinaires'])]))

NIVEAUX = [('o-bob.png', 'Common', 'Quelques pièces offertes au départ. Les autres s’achètent à petit prix en Bobines.'), ('o-chapeau.png', 'Uncommon', 'Prix moyen en Bobines, ou cadeau d’inscription à un événement.'), ('o-machine.png', 'Rare', 'Prix fort en Bobines, ou premiers paliers d’un événement.'),
           ('o-costume.png', 'Epic', 'Dernier palier d’un événement. Jamais en vente.'), ('o-horloge.png', 'Legendary', 'Les 5&nbsp;% de tête d’un événement. Jamais en vente.'),
           ('prix-une-51.png', 'Mythic', 'La une encadrée, pour le numéro 1 de la semaine. Jamais en vente.'), ('prix-piquant.png', 'Iconic', 'Le Piquant de cristal, pour le cinéma le plus souvent numéro 1 dans l’année. Un seul par an.')]
page('Raretes.dc.html', 'Les raretés des objets', 1230, tartan('#c9b48a', 'rgba(120,84,40,.16)', 'rgba(255,255,255,.4)'), '<div style="height: 16px"></div>' + f'<section style="{CARTE}">{h2("Raretés des objets", "Vêtements et mobilier, même échelle")}<ul style="list-style: none; margin: 0; padding: 0">'
     + ''.join(f'<li style="display: flex; align-items: center; gap: 14px; padding: 12px; background: {RARETES[r][0]}; border-top: {0 if i == 0 else 3}px solid {M}; color: {"#fff" if r == "Mythic" else M}"><span style="flex: none; width: 112px; height: 132px; display: grid; place-items: center"><img src="{img(k)}" alt="" style="{"width: 122px; margin: 0 -5px; filter: drop-shadow(0 0 7px rgba(255,255,255,.85))" if r == "Mythic" else "height: 152px; margin: -10px 0" if r == "Iconic" else "width: 112px; height: 132px; object-fit: contain"}"></span><div>{pastille(r).replace("background: #e0204c; color: #ffffff", "background: #ffffff; color: #c1103a")}<p style="margin: 8px 0 0">{t}</p></div></li>' for i, (k, r, t) in enumerate(NIVEAUX)) + '</ul></section>')
page('Gagnant.dc.html', 'Quand c’est toi le numéro 1', 963, JOUR, entete()
     + une('une-toi.jpg', 'Erickson et ton villageois devant ton cinéma', 'mercredi 6 janvier', '@thibaut_test', TEXTES['premieres'][0]['titre'], TEXTES['premieres'][0]['texte'], 'prix-une-toi.png', True)
     + ton_cinema('1er', '6 240', 'C’est ta photo, là-haut'))
page('Ferry.dc.html', 'Tape Report pas encore vu', 844, JOUR, entete() + ferry())
page('Panne.dc.html', 'Blog hors ligne', 844, JOUR, entete() + panne())

for n in (2, 20, 50):
    page(f'Carte{n}.dc.html', f'Le journal en semaine {n}', 844, 'background: #56c5d0', carte_journal.plein_ecran(n, img))
