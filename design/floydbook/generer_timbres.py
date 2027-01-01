# -*- coding: utf-8 -*-
"""Les 24 timbres-trophées de FloydBook : une scène par famille, une impression par métal.
Bronze : une seule encre. Argent : deux encres, nuit et argent. Or : toutes les couleurs et l'or à chaud.
Usage : python3 -I design/floydbook/generer_timbres.py"""
import math, pathlib, struct, zlib
ICI = pathlib.Path(__file__).resolve().parent
SORTIES = [ICI / 'timbres', ICI.parents[1] / 'app/public/floydbook/trophees']  # la planche, et l'app
POLICE = ICI.parents[1] / 'app/node_modules/@fontsource/titan-one/files/titan-one-latin-400-normal.woff'

# K encre, A/A2 teinte principale et son ombre, B/B2 seconde, C/C2 troisième, L clair, S peau, F feuillage
BRONZE = dict(ciel='#f3cfae', rai='#eabf98', sol='#c98558', K='#58281a', A='#b45c35', A2='#8d4226', B='#d58c5d', B2='#b26a40',
              C='#e5aa7e', C2='#c4845a', L='#fff1e0', S='#dc9a6e', F='#a5603a', m=('#f0b184', '#b8663c', '#7d3d22'))
ARGENT = dict(ciel='#33486f', rai='#3d5580', sol='#22345a', K='#15213d', A='#8fa3bd', A2='#6b81a0', B='#c3cfdc', B2='#98a9bd',
              C='#5f7aa3', C2='#48618a', L='#f6fafd', S='#dbe4ec', F='#57729a', m=('#ffffff', '#b9c5d1', '#76869a'))
OR = dict(ciel='#ffd658', rai='#ffe48c', sol='#e79a2f', K='#3b2438', A='#d9423f', A2='#ab2c3a', B='#2f9c95', B2='#1f7474',
          C='#f08aa0', C2='#d3627f', L='#fffaf0', S='#f0924a', F='#5fa64f', m=('#fff3ae', '#f2b52a', '#b87a12'))
METAUX = dict(bronze=BRONZE, argent=ARGENT, **{'or': OR})

R = lambda x, y, w, h, f, r=0, x2='': f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" {x2}/>'
O = lambda x, y, r, f, x2='': f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" {x2}/>'
E = lambda x, y, a, b, f, x2='': f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{f}" {x2}/>'
T = lambda d, f, x2='': f'<path d="{d}" fill="{f}" {x2}/>'
def L(d, c, w, x2=''): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" {x2}/>'
def G(b, t): return f'<g transform="{t}">{b}</g>'
def etoile(x, y, r, f, k=.48):
    p = [(x + (r if i % 2 == 0 else r * k) * math.sin(i * math.pi / 5), y - (r if i % 2 == 0 else r * k) * math.cos(i * math.pi / 5)) for i in range(10)]
    return f'<polygon points="{" ".join(f"{a:.1f},{b:.1f}" for a, b in p)}" fill="{f}" stroke="{f}" stroke-width="1.6" stroke-linejoin="round"/>'
def mais(pts, p):
    """Du pop-corn : des fleurs rondes, l'ombre dessous."""
    b = ''
    for x, y, r in pts:
        b += ''.join(O(x + r * .55 * math.cos(a), y + r * .55 * math.sin(a) + 1.6, r * .62, p['C']) for a in (0, 1.6, 3.1, 4.7))
        b += ''.join(O(round(x + r * .55 * math.cos(a), 1), round(y + r * .55 * math.sin(a), 1), r * .6, p['L']) for a in (0, 1.6, 3.1, 4.7))
        b += O(x + r * .1, y + r * .15, r * .2, p['C2'])
    return b
def bobine(x, y, r, f, trou, n=5):
    b = O(x, y, r, f) + O(x, y, r * .86, 'none', f'stroke="{trou}" stroke-width="{r*.07:.1f}" opacity=".5"')
    return b + ''.join(O(round(x + r * .54 * math.cos(i * 2 * math.pi / n - 1.57), 1), round(y + r * .54 * math.sin(i * 2 * math.pi / n - 1.57), 1), round(r * .21, 1), trou) for i in range(n)) + O(x, y, round(r * .13, 1), trou)
def cassette(x, y, w, p, c, c2, rot=0):
    h = w * .64
    b = R(-w/2, -h/2 + 2.5, w, h, p['K'], w*.07) + R(-w/2, -h/2, w, h, c, w*.07) + R(-w/2, h*.24, w, h*.26, c2, w*.05)
    b += R(-w*.4, -h*.39, w*.8, h*.56, p['L'], w*.04) + R(-w*.34, -h*.3, w*.46, h*.07, c2, 1) + R(-w*.3, -h*.14, w*.6, h*.25, p['K'], h*.125)
    b += ''.join(O(s*w*.19, -h*.015, h*.085, p['L']) + O(s*w*.19, -h*.015, h*.032, p['K']) for s in (-1, 1))
    return G(b, f'translate({x} {y}) rotate({rot})')

# ——— Les six scènes, dans la fenêtre 14..186 × 14..196 ———
def habitue(p):
    b = R(14, 164, 172, 34, p['sol']) + E(100, 176, 62, 9, p['K'], 'opacity=".28"')
    b += T('M88 14h24l56 160H32z', p['L'], 'opacity=".34"')
    for s in ('', 'translate(200 0) scale(-1 1)'):
        r = T('M14 14H54C52 60 46 104 30 128 26 146 30 168 32 180H14z', p['A2']) + T('M14 14H42C40 62 34 100 22 128 20 146 22 166 24 180H14z', p['A'])
        r += L('M28 16C28 62 24 98 16 126M49 16C46 66 40 100 28 126', p['K'], 1.6, 'opacity=".35"') + T('M15 124c6 5 12 6 17 3l-1 8c-6 3-11 2-16-1z', p['m'][1])
        b += G(r, s) if s else r
    b += R(62, 158, 10, 14, p['K'], 3) + R(128, 158, 10, 14, p['K'], 3)
    b += T('M64 146V88C64 66 78 56 100 56S136 66 136 88v58z', p['A2']) + T('M69 146V90C69 71 81 62 100 62S131 71 131 90v56z', p['A'])
    b += L('M85 68V126M100 64V126M115 68V126', p['A2'], 2.6) + ''.join(O(x, y, 2.2, p['K']) for x in (85, 100, 115) for y in (84, 104))
    b += T('M66 72C71 62 82 57 98 57', 'none', f'stroke="{p["L"]}" stroke-width="2.6" stroke-linecap="round" opacity=".7"')
    b += R(60, 122, 80, 26, p['A2'], 11) + R(60, 119, 80, 23, p['A'], 11) + L('M72 125H116', p['L'], 2.8, 'opacity=".6"')
    b += R(64, 144, 72, 19, p['K'], 4) + R(68, 146, 64, 13, p['A2'], 3)
    for x in (46, 134): b += R(x, 104, 20, 62, p['B2'], 8) + R(x, 102, 20, 58, p['B'], 8) + L(f'M{x+5} 110V146', p['L'], 2.4, 'opacity=".55"')
    b += T('M132 76h26l-4 29h-18z', p['L']) + T('M137.500 76h5l1 29h-3.600zM148 76h5l-2.400 29H147z', p['A']) + mais([(136, 73, 6), (146, 69, 7), (155, 74, 5.500), (145, 77, 5)], p)
    return b
def enchaineur(p):
    b = T('M14 150C40 122 62 128 84 142 108 118 146 116 186 144V198H14z', p['F'], 'opacity=".55"') + R(14, 168, 172, 30, p['sol'])
    b += ''.join(R(x, 172, 9, 11, p['K'], 1.5, 'opacity=".55"') for x in range(16, 186, 17)) + R(14, 170, 172, 4, p['K'])
    b += O(56, 47, 19, p['L']) + O(82, 42, 14, p['L']) + O(36, 56, 13, p['L']) + O(104, 50, 11, p['L']) + O(120, 60, 8.500, p['L']) + O(131, 72, 6, p['L'])
    b += L('M44 54c5 7 16 8 22 1M76 50c4 4 11 4 14-1', p['C2'], 2.2, 'opacity=".7"')
    b += T('M160 110l26-9v34z', p['L'], 'opacity=".75"')
    b += R(8, 108, 28, 42, p['C2'], 4) + R(8, 108, 28, 34, p['C'], 4) + R(8, 116, 20, 14, p['L'], 2) + L('M34 150H52', p['K'], 5) + bobine(20, 158, 12, p['m'][1], p['K'])
    b += R(76, 136, 82, 16, p['K'], 3) + R(76, 98, 76, 42, p['A2'], 12) + R(76, 98, 76, 32, p['A'], 12) + L('M92 105H138', p['L'], 3, 'opacity=".6"')
    b += R(98, 98, 5, 42, p['m'][1]) + R(124, 98, 5, 42, p['m'][1]) + R(148, 96, 12, 46, p['K'], 4) + O(161, 112, 6, p['m'][0], f'stroke="{p["K"]}" stroke-width="2.4"')
    b += T('M130 98V84l-4-9h20l-4 9v14z', p['K']) + R(124, 72, 24, 6, p['m'][1], 2) + T('M106 98c0-15 16-15 16 0z', p['m'][1])
    b += R(48, 84, 36, 66, p['B2'], 3) + R(48, 84, 36, 56, p['B'], 3) + R(54, 92, 24, 23, p['K'], 3) + R(56, 94, 20, 19, p['L'], 2) + T('M56 113l12-19h8l-12 19z', p['ciel'], 'opacity=".55"')
    b += T('M41 85c4-10 46-10 51 0z', p['A2']) + T('M150 146l24 24h-28z', p['A2']) + L('M154 152v16M161 158v10', p['L'], 2, 'opacity=".6"')
    b += bobine(67, 153, 18, p['m'][1], p['K']) + bobine(108, 153, 18, p['m'][1], p['K']) + bobine(143, 159, 12, p['m'][1], p['K'])
    return b + L('M67 161L108 161 138 158', p['K'], 5) + L('M67 160L108 160 138 157', p['L'], 2)
def coupe(p):
    m = p['m']; b = R(14, 170, 172, 28, p['sol'])
    for s in (1, -1):
        r = L('M66 164C34 148 22 112 34 72', p['F'], 3)
        for x, y, a in ((54, 157, -62), (42, 147, -40), (33, 133, -24), (28, 117, -8), (27, 101, 6), (30, 85, 18), (35, 71, 28)):
            r += G(E(-7, -3, 9, 4.300, p['F'], 'transform="rotate(38)"') + E(7, -3, 9, 4.300, p['B2'], 'transform="rotate(-38)"'), f'translate({x} {y}) rotate({a})')
        b += r if s == 1 else G(r, 'translate(200 0) scale(-1 1)')
    b += T('M56 158h88l8 40H48z', p['A2']) + R(52, 154, 96, 12, p['A'], 3) + L('M58 158H122', p['L'], 2.4, 'opacity=".5"')
    b += L('M66 82C44 78 46 112 74 116M134 82c22-4 20 30-8 34', p['K'], 12) + L('M66 82C44 78 46 112 74 116M134 82c22-4 20 30-8 34', 'url(#f)', 7)
    b += T('M59 74h82c0 38-14 58-32 63v8c8 1 14 5 15 11H76c1-6 7-10 15-11v-8C73 132 59 112 59 74z', p['K'], f'stroke="{p["K"]}" stroke-width="5" stroke-linejoin="round"')
    b += T('M59 74h82c0 38-14 58-32 63v8c8 1 14 5 15 11H76c1-6 7-10 15-11v-8C73 132 59 112 59 74z', 'url(#f)')
    b += T('M124 74h17c0 38-14 58-32 63v8c8 1 14 5 15 11h-12c0-8-6-10-10-11v-10c16-8 22-32 22-61z', m[2], 'opacity=".5"') + T('M67 82c1 20 6 34 14 42', 'none', f'stroke="{p["L"]}" stroke-width="4.500" stroke-linecap="round" opacity=".85"')
    b += etoile(99, 102, 14, p['L']) + mais([(70, 68, 9), (130, 68, 9), (87, 60, 11), (113, 60, 11), (100, 46, 11), (78, 50, 7), (124, 49, 7), (100, 68, 10)], p)
    b += R(55, 70, 90, 11, p['K'], 5) + R(57, 71, 86, 8, 'url(#f)', 4) + L('M63 74H104', p['L'], 2, 'opacity=".8"')
    return b + mais([(48, 40, 6), (156, 44, 6)], p)
def denicheur(p):
    b = O(100, 92, 66, '#8fd3ca' if p is OR else p['rai']) + (O(100, 92, 66, 'none', 'stroke="#fffaf0" stroke-width="3"') if p is OR else '')
    b += L('M10 176C60 160 120 172 192 150', p['K'], 15) + L('M10 173C60 157 120 169 192 147', p['B2'] if p is not OR else '#8a5a3c', 11)
    feuille = lambda x, y, a, k=1: G(T('M0 0C6-15 24-17 35-4 24 8 8 9 0 0z', p['F']) + L('M4 0C14-4 22-5 30-4', p['K'], 1.5, 'opacity=".45"'), f'translate({x} {y}) rotate({a}) scale({k})')
    b += feuille(158, 150, -50) + feuille(166, 152, 8, .8) + feuille(34, 166, -140) + feuille(28, 168, 150, .8) + feuille(150, 42, 200, .9) + feuille(176, 30, 150, 1)
    paille, paille2 = ('#e2ad5c', '#a86f33') if p is OR else (p['B'], p['B2'])
    b += E(100, 134, 57, 16, p['K'])
    corps, corps2 = ('#ffd23f', '#f0a92c') if p is OR else (p['A'], p['A2'])
    b += T('M66 134V96C66 72 80 58 100 58s34 14 34 38v38z', corps2) + T('M66 134V96C66 72 80 58 100 58c16 0 26 10 26 32 0 20-6 36-18 44z', corps)
    # Les ailes sortent de la coquille, la calotte est restée de travers sur la tête
    for s in ('', 'translate(200 0) scale(-1 1)'):
        aile = T('M70 104C56 96 46 98 38 88 38 98 40 102 44 106 38 106 36 104 34 104 40 120 56 130 70 128z', corps2)
        b += G(aile, s) if s else aile
    coque = T('M71 74C73 50 85 38 100 38s28 13 29 36l-9-8-8 9-9-10-9 10-9-9-6 8z', p['L'], f'stroke="{p["K"]}" stroke-width="2.4" stroke-linejoin="round"')
    b += G(coque + T('M116 44c7 6 11 16 11.500 27l-7-6.500-4 5c3-10 3-17-.5-25.500z', p['C'], 'opacity=".75"'), 'translate(6 -10) rotate(12 100 74) scale(.94)')
    b += E(75, 111, 6, 4, p['A'], 'opacity=".5"') + E(125, 111, 6, 4, p['A'], 'opacity=".5"')
    b += T('M66 84h68v7l-3 1-2 14c-1 5-23 5-24 0l-2-10h-6l-2 10c-1 5-23 5-24 0l-2-14-3-1z', p['L'], f'stroke="{p["K"]}" stroke-width="2.6" stroke-linejoin="round"')
    b += R(74, 89, 20, 16, p['A'], 4) + R(106, 89, 20, 16, p['B'], 4) + L('M78 101L86 92M110 101L118 92', p['L'], 2.6, 'opacity=".75"')
    b += T('M91 109h18l-9 13z', p['S'], f'stroke="{p["K"]}" stroke-width="2.4" stroke-linejoin="round"') + L('M93 113.500H107', p['K'], 1.8)
    b += T('M58 128l9-9 8 9 9-10 9 11 8-10 9 10 8-10 9 10 8-9 8 9v20H58z', p['L'], f'stroke="{p["K"]}" stroke-width="2.4" stroke-linejoin="round"') + T('M122 119l5 9 8-9 8 9v20h-28c6-8 8-18 7-29z', p['C'], 'opacity=".6"')
    b += T('M42 132c8 8 108 8 116 0 0 26-20 44-58 44S42 158 42 132z', p['K']) + T('M45 136c10 8 100 8 110 0-2 22-20 36-55 36S47 158 45 136z', paille)
    b += L('M50 146c24 10 62 6 98-2M54 156c24 8 60 6 88-4M66 166c18 4 46 2 66-6M58 142c10 12 22 20 40 26M142 142c-10 12-22 20-40 26M84 144l20 24M118 143l-24 26', paille2, 3)
    return b + L('M40 136l-9-7M46 146l-13 2M158 136l10-5M153 148l12 4', paille2, 3.4)
def collectionneur(p):
    b = R(14, 172, 172, 26, p['sol']) + E(102, 176, 58, 7, p['K'], 'opacity=".3"')
    teintes = [(p['B'], p['B2']), (p['A'], p['A2']), (p['C'], p['C2']), (p['m'][1], p['m'][2]), (p['B'], p['B2'])]
    y = 154
    for i, (dx, rot, w) in enumerate(((0, 0, 108), (7, 1.5, 100), (-5, -2, 104), (5, 2, 96), (-3, -2.5, 98))):
        c, c2 = teintes[i]
        r = R(-w/2, 2, w, 18, p['K'], 3) + R(-w/2, 0, w, 18, c, 3) + R(-w/2, 12, w, 6, c2, 3) + R(-w/2 + 16, 3.500, w - 42, 10, p['L'], 1.5)
        r += L(f'M{-w/2+21} 8.500H{w/2 - 48 + (i % 3) * 7}', p['K'], 2, 'opacity=".55"') + R(-w/2 + 5, 3.500, 6, 10, p['L'], 1, 'opacity=".55"') + O(w/2 - 13, 8.500, 4, p['K']) + O(w/2 - 13, 8.500, 1.600, p['L'])
        b += G(r, f'translate({100 + dx} {y}) rotate({rot} 0 9)'); y -= 20
    b += cassette(100, 48, 70, p, p['A'], p['A2'], -7)
    return b + etoile(42, 60, 8, p['L']) + etoile(158, 84, 7, p['L']) + etoile(154, 36, 5, p['L']) + etoile(40, 104, 4.500, p['L'])
def troqueur(p):
    def bras(manche, manche2, patte, patte2):
        r = R(-70, -13, 62, 30, p['K'], 4) + R(-70, -15, 60, 29, manche, 4) + R(-70, 5, 60, 9, manche2, 3) + L('M-52 -15V13M-34 -15V13', manche2, 2.4)
        return r + R(-16, -18, 13, 36, p['K'], 5) + R(-17, -19, 13, 35, p['L'], 5) + E(6, 1, 16, 15, patte2) + E(6, -1, 16, 14, patte)
    doigts = lambda patte, patte2: ''.join(E(20, y, 9, 5.300, patte2) + E(19.500, y - 1, 9, 4.800, patte) for y in (-9, 1, 11))
    gris, gris2 = ('#a9a3b5', '#837c94') if p is OR else (p['C'], p['C2'])
    roux, roux2 = (p['S'], '#cf6d2c') if p is OR else (p['S'], p['B2'])
    b = O(100, 105, 74, p['rai'], 'opacity=".75"')
    f1, f2 = 'M122 44C146 46 160 60 163 82', 'M78 166C54 164 40 150 37 128'
    for w, c in ((13, p['K']), (7.5, p['L'])):
        b += L(f1, c, w) + L(f2, c, w)
    for t in ('translate(164 88) rotate(-6)', 'translate(36 122) rotate(174)'):
        b += G(T('M-14-6H14L0 14z', p['K'], f'stroke="{p["K"]}" stroke-width="6" stroke-linejoin="round"') + T('M-12-5H12L0 11z', p['L'], f'stroke="{p["L"]}" stroke-width="2" stroke-linejoin="round"'), t)
    b += G(bras(p['B'], p['B2'], roux, roux2), 'translate(52 82) rotate(6)') + cassette(92, 76, 66, p, p['A'], p['A2'], -7) + G(doigts(roux, roux2), 'translate(46 82) rotate(6)')
    b += G(bras(p['A'], p['A2'], gris, gris2), 'translate(148 140) rotate(186)') + cassette(108, 134, 66, p, p['B'], p['B2'], 6) + G(doigts(gris, gris2), 'translate(154 140) rotate(186)')
    return b
def pecheur(p):
    # Mer et vagues en bas, canne en bambou arquée, et un poisson qui saute hors de l'eau
    b = T('M14 144Q38 134 62 144T110 144T158 144T186 144V198H14z', p['B2'])
    b += T('M14 156Q40 146 66 156T118 156T170 156T186 156V198H14z', p['B'])
    b += L('M24 166q14-5 28 0M96 172q16-5 32 0M142 162q14-4 28 0', p['L'], 2.4, 'opacity=".65"')
    # Canne en bambou depuis le coin bas-gauche
    b += L('M16 174C26 112 58 54 134 38', p['K'], 8.5)
    b += L('M16 174C26 112 58 54 134 38', p['m'][1], 4.5)
    for x, y in ((34, 128), (54, 94), (82, 66), (112, 46)):
        b += O(x, y, 3, p['K'])
    # Fil de pêche et bouchon flottant
    b += L('M134 38C144 68 154 96 158 132', p['L'], 2, 'opacity=".9"')
    b += O(158, 134, 9, p['A'], f'stroke="{p["K"]}" stroke-width="2.4"')
    b += T('M149 134a9 9 0 0 0 18 0z', p['L']) + L('M149 134H167', p['K'], 1.8)
    # Grand poisson souriant qui bondit en arc au centre
    corps = (
        T('M-34 0C-50-16-64-18-62-4C-56 0-56 4-62 8C-64 20-48 16-34 2z', p['A2'], f'stroke="{p["K"]}" stroke-width="3" stroke-linejoin="round"')
        + T('M-10-20C-2-36 16-34 24-18z', p['B2'], f'stroke="{p["K"]}" stroke-width="2.6" stroke-linejoin="round"')
        + T('M-4 18C2 30 14 28 18 16z', p['B2'], f'stroke="{p["K"]}" stroke-width="2.4" stroke-linejoin="round"')
        + T('M-38 0C-24-24 16-28 42-2C24 26-22 24-38 0z', p['A'], f'stroke="{p["K"]}" stroke-width="3.2" stroke-linejoin="round"')
        + T('M-30 4C-16 18 16 18 36 0C20 12-10 14-30 4z', p['C'], 'opacity=".75"')
        + T('M-18-10C-4-18 14-18 28-8', 'none', f'stroke="{p["L"]}" stroke-width="3" stroke-linecap="round" opacity=".65"')
        + L('M6-14C12-4 12 6 6 14M-6-12C0-3 0 6-6 12', p['A2'], 2.4, 'opacity=".6"')
        + O(21, -5, 5.8, p['L'], f'stroke="{p["K"]}" stroke-width="2"') + O(22.5, -5, 2.8, p['K']) + O(23.5, -6.5, 1, p['L'])
        + L('M34 4C29 9 22 9 18 6', p['K'], 2.4)
    )
    b += G(corps, 'translate(98 106) rotate(-22)')
    # Éclaboussures et étoiles
    b += ''.join(O(x, y, r, p['L']) for x, y, r in ((64, 134, 3.6), (74, 126, 2.4), (126, 132, 3.4), (138, 122, 2.2), (88, 138, 2.8)))
    return b + etoile(52, 46, 7, p['L']) + etoile(162, 56, 6, p['L']) + etoile(152, 86, 4.5, p['L'])
def postier(p):
    # Comptoir de la Poste, pile de colis ficelés et gros tampon en plein impact
    b = R(14, 166, 172, 32, p['sol']) + R(14, 162, 172, 8, p['m'][1]) + L('M14 162H186', p['K'], 2.4)
    b += E(96, 170, 62, 7, p['K'], 'opacity=".25"')
    # Gros colis du bas (kraft + ruban)
    b += R(36, 114, 86, 52, p['K'], 6) + R(36, 111, 86, 52, p['C'], 6) + R(36, 148, 86, 15, p['C2'], 5)
    b += R(72, 111, 14, 52, p['A']) + R(36, 130, 86, 10, p['A'])
    b += R(44, 118, 20, 12, p['L'], 2) + L('M48 124H60', p['K'], 2, 'opacity=".55"')
    # Colis cadeau posé dessus, légèrement penché
    c2 = (
        R(-32, -22, 64, 44, p['K'], 5) + R(-32, -25, 64, 44, p['B'], 5) + R(-32, 6, 64, 13, p['B2'], 4)
        + R(-6, -25, 12, 44, p['L']) + R(-32, -8, 64, 10, p['L'])
        + E(-8, -28, 9, 5, p['A'], 'transform="rotate(-24 -8 -28)"') + E(8, -28, 9, 5, p['A'], 'transform="rotate(24 8 -28)"')
        + O(0, -26, 4.5, p['A2'])
    )
    b += G(c2, 'translate(80 94) rotate(-5)')
    # Enveloppe par avion qui vole à gauche
    env = R(-20, -13, 40, 26, p['K'], 3) + R(-20, -15, 40, 26, p['L'], 3) + L('M-19-14L0 1L19-14', p['A'], 2.6) + R(7, -11, 9, 9, p['B'], 1.5)
    b += G(env, 'translate(42 54) rotate(-18)')
    # Gros tampon postal en bois qui descend à droite avec aura d'impact
    b += L('M114 90L106 80M128 84L130 72M148 96L158 90', p['A'], 2.8)
    tamp = (
        R(-28, 12, 56, 12, p['K'], 4) + R(-28, 9, 56, 12, p['A'], 4)
        + R(-22, 1, 44, 10, p['K'], 3) + R(-22, -1, 44, 10, p['m'][1], 3)
        + T('M-9-1L-7-24C-7-30 7-30 7-24L9-1z', p['K']) + T('M-7-1L-5-22C-5-26 5-26 5-22L7-1z', p['S'])
        + O(0, -32, 14, p['K']) + O(0, -33, 12, p['S']) + O(-4, -37, 4, p['L'], 'opacity=".65"')
    )
    b += G(tamp, 'translate(144 102) rotate(18)')
    # Pastille tamponnée rouge/or
    b += O(146, 146, 18, p['A'], f'stroke="{p["K"]}" stroke-width="2.4"') + O(146, 146, 13, 'none', f'stroke="{p["L"]}" stroke-width="1.8" stroke-dasharray="3 2.5"')
    b += etoile(146, 146, 7.5, p['L'])
    return b + etoile(96, 36, 7.5, p['L']) + etoile(166, 46, 6, p['L']) + etoile(28, 92, 5, p['L'])
SCENES = dict(habitue=(habitue, 'HABITUÉ'), enchaineur=(enchaineur, 'ENCHAÎNEUR'), coupe=(coupe, 'COUPE'), denicheur=(denicheur, 'DÉNICHEUR'), collectionneur=(collectionneur, 'COLLECTIONNEUR'), troqueur=(troqueur, 'TROQUEUR'), pecheur=(pecheur, 'PÊCHEUR'), postier=(postier, 'POSTIER'))

# ——— Le papier : dentelure, fond, cadre, nom ———
def dentelure(w=200, h=240, pas=10, r=3.3):
    d = f'M0 0'
    for x0, y0, dx, dy, n in ((0, 0, 1, 0, w), (w, 0, 0, 1, h), (w, h, -1, 0, w), (0, h, 0, -1, h)):
        for i in range(n // pas):
            c = i * pas + pas / 2
            d += f'L{x0+dx*(c-r):g} {y0+dy*(c-r):g}A{r} {r} 0 0 0 {x0+dx*(c+r):g} {y0+dy*(c+r):g}'
        d += f'L{x0+dx*n} {y0+dy*n}'
    return d + 'z'
def fond(metal, p):
    b = R(14, 14, 172, 184, p['ciel'])
    if metal == 'or':
        for i in range(18):
            a = i * math.pi / 9; x, y = 100, 106
            b += T(f'M{x} {y}L{x+190*math.cos(a):.1f} {y+190*math.sin(a):.1f}L{x+190*math.cos(a+math.pi/18):.1f} {y+190*math.sin(a+math.pi/18):.1f}z', p['rai'])
    elif metal == 'argent':
        b += O(100, 92, 66, p['rai']) + ''.join(etoile(x, y, r, p['L']) for x, y, r in ((26, 34, 2.4), (172, 58, 2), (30, 88, 1.6), (166, 26, 2.6), (62, 24, 1.6), (176, 104, 1.6)))
    else:
        b += ''.join(R(14, y, 172, 2.2, p['rai']) for y in range(18, 196, 6))
    return b
class Police:
    """Juste de quoi lire les contours d'une police woff TrueType, sans dépendance."""
    def __init__(self, chemin):
        d = chemin.read_bytes(); self.t = {}
        for i in range(struct.unpack('>H', d[12:14])[0]):
            nom, o, c, l = struct.unpack('>4sIII', d[44+20*i:60+20*i]); brut = d[o:o+c]
            self.t[nom.decode()] = zlib.decompress(brut) if c < l else brut
        self.em, self.long = struct.unpack('>H', self.t['head'][18:20])[0], struct.unpack('>h', self.t['head'][50:52])[0]
        self.n, self.nh = struct.unpack('>H', self.t['maxp'][4:6])[0], struct.unpack('>H', self.t['hhea'][34:36])[0]
        k = self.t['loca']; self.loca = struct.unpack(f'>{self.n+1}I', k[:4*self.n+4]) if self.long else [2*v for v in struct.unpack(f'>{self.n+1}H', k[:2*self.n+2])]
        c = self.t['cmap']
        for i in range(struct.unpack('>H', c[2:4])[0]):
            o = struct.unpack('>I', c[8+8*i:12+8*i])[0]
            if struct.unpack('>H', c[o:o+2])[0] == 4: self.c = c[o:]
    def glyphe(self, u):
        c = self.c; s = struct.unpack('>H', c[6:8])[0] // 2; H = lambda o: struct.unpack('>H', c[o:o+2])[0]
        for i in range(s):
            if u <= H(14+2*i):
                deb, delta, ro = H(16+2*s+2*i), H(16+4*s+2*i), H(16+6*s+2*i)
                return (u + delta) & 65535 if not ro else (H(16+6*s+2*i + ro + 2*(u-deb)) + delta) & 65535
    def avance(self, g): return struct.unpack('>H', self.t['hmtx'][4*min(g, self.nh-1):][:2])[0]
    def contours(self, g):
        b = self.t['glyf'][self.loca[g]:self.loca[g+1]]
        if not b: return []
        nc = struct.unpack('>h', b[:2])[0]; o = 10
        if nc < 0:
            r = []; suite = 32
            while suite & 32:
                suite, sg = struct.unpack('>HH', b[o:o+4]); o += 4
                dx, dy = struct.unpack('>hh' if suite & 1 else '>bb', b[o:o+(4 if suite & 1 else 2)]); o += 4 if suite & 1 else 2
                o += 2 if suite & 8 else 4 if suite & 64 else 8 if suite & 128 else 0
                r += [[(x+dx, y+dy, on) for x, y, on in c] for c in self.contours(sg)]
            return r
        fins = struct.unpack(f'>{nc}H', b[o:o+2*nc]); o += 2*nc; o += 2 + struct.unpack('>H', b[o:o+2])[0]; n = fins[-1]+1; F = []
        while len(F) < n:
            f = b[o]; o += 1; F.append(f)
            if f & 8: F += [f]*b[o]; o += 1
        axes = []
        for court, meme in ((2, 16), (4, 32)):
            v, V = 0, []
            for f in F:
                if f & court: v += b[o] if f & meme else -b[o]; o += 1
                elif not f & meme: v += struct.unpack('>h', b[o:o+2])[0]; o += 2
                V.append(v)
            axes.append(V)
        pts = [(x, y, f & 1) for x, y, f in zip(*axes, F)]; deb = 0; r = []
        for f in fins: r.append(pts[deb:f+1]); deb = f+1
        return r
    def trace(self, g):
        d = ''
        for c in self.contours(g):
            q = []
            for a, b in zip(c, c[1:]+c[:1]): q += [a] + ([((a[0]+b[0])/2, (a[1]+b[1])/2, 1)] if not a[2] and not b[2] else [])
            while not q[0][2]: q = q[1:]+q[:1]
            q.append(q[0]); d += f'M{q[0][0]:g} {q[0][1]:g}'; i = 1
            while i < len(q):
                if q[i][2]: d += f'L{q[i][0]:g} {q[i][1]:g}'; i += 1
                else: d += f'Q{q[i][0]:g} {q[i][1]:g} {q[i+1][0]:g} {q[i+1][1]:g}'; i += 2
            d += 'z'
        return d
def texte(mot, cx, y, corps, largeur):
    global _police
    try: f = _police
    except NameError: f = _police = Police(POLICE)
    k = corps / f.em; x = 0; b = ''
    for c in mot: g = f.glyphe(ord(c)); b += f'<path transform="translate({x:g} 0)" d="{f.trace(g)}"/>'; x += f.avance(g) + f.em*.03
    x -= f.em*.03; k = min(k, largeur / x)
    return f'<g transform="translate({cx - x*k/2:.2f} {y}) scale({k:.5f} {-k:.5f})">{b}</g>'
def timbre(famille, metal):
    p = METAUX[metal]; scene, nom = SCENES[famille]; m = p['m']
    defs = f'<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{m[0]}"/><stop offset=".3" stop-color="{m[1]}"/><stop offset=".48" stop-color="{m[0]}"/><stop offset=".62" stop-color="{m[1]}"/><stop offset="1" stop-color="{m[2]}"/></linearGradient><clipPath id="c"><rect x="14" y="14" width="172" height="184"/></clipPath></defs>'
    b = T(dentelure(), '#fffdf8') + R(10, 10, 180, 220, 'url(#f)', 3) + f'<g clip-path="url(#c)">{fond(metal, p)}{scene(p)}</g>'
    b += R(14, 198, 172, 28, p['K']) + f'<g fill="{m[0]}">{texte(nom, 100, 217.5, 18, 122)}</g>'
    b += etoile(25, 212, 5, m[1]) + etoile(175, 212, 5, m[1])
    b += R(14, 14, 172, 212, 'none', 1, f'stroke="{p["K"]}" stroke-width="1.6"')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" width="200" height="240">{defs}{b}</svg>'
if __name__ == '__main__':
    for sortie in SORTIES:
        sortie.mkdir(exist_ok=True)
        for f in SCENES:
            for m in METAUX: (sortie / f't-{f}-{m}.svg').write_text(timbre(f, m), encoding='utf-8')
