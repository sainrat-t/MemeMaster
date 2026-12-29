"""Maquettes de la Vidéothèque. Usage : python3 generer.py collection.json petite.json sortie/ images.json
collection.json, petite.json : exports de user_cards + films. La planche (14 colonnes de 276 x 392) suit l'ordre de `garde` ;
`petites.webp` est la même à moitié, `grandes-N.webp` ses rangées deux par deux (un téléphone peine sur la planche entière)."""
import json,sys,os,re
src,pet,out,imgs=sys.argv[1:5]; IM=json.load(open(imgs)); PL,IC,BO=IM['petites'],IM['icone'],IM['bobine']; ici=os.path.dirname(os.path.abspath(__file__))
SALLE={'Hope':1,'La bola negra':2,'Carmen, l’oiseau rebelle':3,'Nina Roza':4,'Billie, à la croisée des mondes':5}
def lcd(x): return 'FIN' if x['st']=='ARCHIVED' else x['rd'][8:10]+'/'+x['rd'][5:7] if x['st']=='UPCOMING' else f"S{x['w']}"
def lire(f,album=''):
    d=json.load(open(f)); films={}; g=[]
    for x in d: films.setdefault(x['v'],[]).append(x)
    for v,l in films.items():
        sp=[x for x in l if x['h']!='none' or x['s']]; nu=[x for x in l if not(x['h']!='none' or x['s'])]
        for i,x in enumerate(sp or nu[:1]):
            n=1+len(nu if sp else nu[1:]) if i==0 else 1; t=x['t']; G=x['g'] or []
            g.append(dict(t=t.replace('’',"'"),g=G[0] if G else '',g2=G[1] if len(G)>1 else '',p=(x['p'] or '')[:2],st=x['st'],l=lcd(x),r=x['r'],h=(x['h'] or 'none').replace('holo_',''),s=len(x['s'] or []),n=n,d=x['d'][:10],tag=(f'Salle {SALLE[t]}' if t in SALLE and album else 'Album' if t==album else '') if i==0 else ''))
    return g,len(d),len(films)
garde,N,NF=lire(src,'Minotaure'); petite,NP,_=lire(pet)
def svg(p,s=20,w=2.6): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{p}</svg>'
X=svg('<path d="M6 6l12 12M18 6L6 18"></path>',20,3);LO=svg('<circle cx="11" cy="11" r="6.500"></circle><path d="M16 16l4.500 4.500"></path>')
TEL=svg('<rect x="6.500" y="2.500" width="11" height="19" rx="2.800"></rect><path d="M10.500 18.200h3"></path>',28,2.2)
F="'Fredoka', sans-serif";Nu="'Nunito', sans-serif"
BOIS='linear-gradient(180deg, #dba871 0%, #c98f59 62%, #a8713f 100%)'
FOND='repeating-linear-gradient(90deg, #2b635d 0 57px, #24524d 57px 59px, #2f6b65 59px 116px, #24524d 116px 118px)'
def tete(sub): return f'<header style="flex: none; height: 66px; box-sizing: border-box; display: flex; align-items: center; gap: 10px; padding: 12px 12px 4px"><button type="button" aria-label="Ranger le téléphone" style="flex: none; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 22px; background: #4c3c33; color: #ffffff; display: flex; align-items: center; justify-content: center">{X}</button><img src="{IC}" alt="" style="flex: none; width: 44px; height: 44px; display: block"><div style="flex: 1; min-width: 0"><h1 style="margin: 0; font: 600 23px/1.1 {F}">Vidéothèque</h1><div style="margin-top: 2px; font: 700 14px/1.3 {Nu}; color: #6a5848; white-space: nowrap">{sub}</div></div><a href="#" aria-label="1 240 Bobines, ouvrir la Boutique" style="flex: none; height: 44px; box-sizing: border-box; padding: 0 12px 0 7px; border-radius: 22px; background: #33261c; color: #ffffff; display: flex; align-items: center; gap: 5px; font: 600 17px/1 {F}"><img src="{BO}" alt="" style="width: 26px; height: 26px; display: block">1 240</a></header>'
CHIPS=f'''<div style="flex: none; height: 58px; box-sizing: border-box; display: flex; gap: 6px; padding: 4px 12px 10px; overflow-x: auto; scrollbar-width: none"><button type="button" aria-label="Chercher" style="flex: none; width: 44px; height: 44px; padding: 0; box-sizing: border-box; border: 2px solid #e3d7bb; border-radius: 22px; background: #fffdf7; color: #33261c; display: flex; align-items: center; justify-content: center">{LO}</button><sc-for list="{{{{ modes }}}}" as="m" hint-placeholder-count="3"><button type="button" onClick="{{{{ m.va }}}}" aria-pressed="{{{{ m.on }}}}" style="flex: none; height: 44px; padding: 0 13px; box-sizing: border-box; border: 2px solid {{{{ m.b }}}}; border-radius: 22px; background: {{{{ m.f }}}}; color: {{{{ m.c }}}}; font: 800 15px/1 {Nu}">{{{{ m.nom }}}}</button></sc-for></div>'''
PHONE=f'<button type="button" aria-label="Ouvrir le téléphone" style="position: absolute; right: 16px; bottom: 20px; z-index: 90; width: 60px; height: 60px; padding: 0; box-sizing: border-box; border: 3px solid #fbf6ea; border-radius: 30px; background: #2e6d68; color: #ffffff; box-shadow: 0 4px 12px rgba(29,73,69,.35); display: flex; align-items: center; justify-content: center">{TEL}</button>'
# Les tranches de l'app (components/CaddyShelf3D.tsx), avec leurs styles pris dans app/src/styles/antigravity.css
APP=open(ici+'/../../app/src/styles/antigravity.css').read()
APP=APP[APP.index('.caddy-spine-v2 {'):APP.index('.caddy-hover-3d-overlay {')]
APP=re.sub(r'/\*.*?\*/','',APP,flags=re.S)
APP=re.sub(r'var\(--font-(title|display|lcd|marker)\)',"'Fredoka', sans-serif",APP).replace('var(--font-body)',"'Nunito', sans-serif")
APP=re.sub(r'\s*\n\s*',' ',APP)
TETE='''<span class="dos caddy-spine-v2" data-holo="{{ c.holo }}" data-rarity="{{ c.r }}" style="--rarity-color: {{ c.rcol }}; --rarity-bg: {{ c.rbg }}; --rarity-fg: {{ c.rfg }}"><span class="cs2-body-clip"><span class="cs2-hinge"></span><span class="cs2-bevel-l"></span><span class="cs2-bevel-r"></span><span class="cs2-holo-sheen"></span></span><span class="cs2-sticker">'''
G1='<span class="cs2-genre-chip" style="background: {{ c.gb }}; color: {{ c.gi }}">{{ c.g }}</span>'
G2='<sc-if value="{{ c.g2 }}" hint-placeholder-val="{{ false }}"><span class="cs2-genre-chip" style="background: {{ c.g2b }}; color: {{ c.g2i }}">{{ c.g2 }}</span></sc-if>'
TI='<span class="cs2-title-wrap"><span class="cs2-title">{{ c.t }}</span></span>'
PIED='<span class="cs2-rarity-cap"><span class="cs2-rarity-code">{{ c.rc }}</span></span>'
FINDOS='</span></span>'
TRANCHES={
 'avant': TETE+'<span class="cs2-genre-stack">'+G1+G2+'</span>'+TI+'<span class="cs2-meta-foot"><span class="cs2-country-oval">{{ c.p }}</span><span class="cs2-lcd">{{ c.lcd }}</span></span>'+PIED+FINDOS,
 'allegee': TETE+'<span class="cs2-genre-stack">'+G1+'</span>'+TI+PIED+FINDOS,
 'titre': TETE+TI+FINDOS}
STYLES={'avant':'','allegee':'''.cs2-genre-chip{height:16px;font-size:10px;font-weight:600}.cs2-title{font-size:14px;line-height:15px;max-height:104px;max-width:32px;font-weight:500}.cs2-rarity-cap{height:17px}.cs2-rarity-code{font-size:11px;font-weight:600}''',
'titre':'''.cs2-title{font-size:15px;line-height:16px;max-height:138px;max-width:34px;font-weight:500}'''}
BADGES='''<sc-if value="{{ c.x }}" hint-placeholder-val="{{ false }}"><span style="position: absolute; right: -5px; top: -8px; z-index: 3; padding: 2px 6px; border-radius: 10px; background: #ffd43b; border: 2px solid #33261c; color: #33261c; font: 700 12px/13px Fredoka, sans-serif">{{ c.x }}</span></sc-if>'''
def etagere(t): return f'''<sc-for list="{{{{ rangs }}}}" as="r" hint-placeholder-count="3"><section aria-label="{{{{ r.nom }}}}" data-rang="{{{{ r.k }}}}" style="flex: none; position: relative">
<div class="piste" data-piste="1" onScroll="{{{{ defile }}}}" style="height: 190px; box-sizing: border-box; padding: 20px 12px 0; background: {FOND}; display: flex; align-items: flex-end; gap: 7px; overflow-x: auto; overflow-y: hidden"><sc-for list="{{{{ r.c }}}}" as="c" hint-placeholder-count="7"><button type="button" class="k7" onClick="{{{{ c.touche }}}}" aria-label="{{{{ c.aria }}}}">{TRANCHES[t]}<span class="face" style="background-image: {{{{ c.bi }}}}; background-position: {{{{ c.bp }}}}"></span>{BADGES}</button></sc-for><sc-if value="{{{{ r.vide }}}}" hint-placeholder-val="{{{{ false }}}}"><span style="align-self: center; margin: 0 auto; font: 700 15px/1.3 {Nu}; color: #dcebe7">Étagère vide</span></sc-if></div>
<div style="position: relative; z-index: 5; height: 46px; box-sizing: border-box; padding: 0 {{{{ r.fin }}}} 0 10px; background: {BOIS}; box-shadow: 0 4px 7px rgba(20,12,6,.28); display: flex; align-items: center; gap: 10px"><div style="flex: none; min-width: 112px; max-width: 176px; height: 38px; box-sizing: border-box; padding: 2px 9px; border-radius: 8px; background: #fffdf7; color: #33261c"><h2 style="margin: 0; font: 600 15px/18px {F}; white-space: nowrap">{{{{ r.nom }}}} <span style="color: #6a5848">{{{{ r.n }}}}</span></h2><div data-ou="1" style="font: 800 13px/16px {Nu}; color: #6a5848; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{{{ r.ou }}}}</div></div><sc-if value="{{{{ r.long }}}}" hint-placeholder-val="{{{{ true }}}}"><div style="position: relative; flex: 1; height: 44px"><div style="position: absolute; left: 0; right: 0; top: 16px; height: 12px; border-radius: 6px; border: 2px solid #5b3a20; box-sizing: border-box; background: {{{{ r.bande }}}}"></div><input type="range" class="reglette" min="0" max="1000" step="1" aria-label="{{{{ r.aide }}}}" onInput="{{{{ regle }}}}" style="position: absolute; inset: 0; width: 100%; height: 44px; margin: 0"></div></sc-if></div></section></sc-for>'''
CSS='''body{margin:0}a{color:inherit;text-decoration:none}a:hover{color:inherit}button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #f2b53a;outline-offset:2px}
.piste{scrollbar-width:none;overflow-anchor:none;-webkit-overflow-scrolling:touch}
.reglette{-webkit-appearance:none;appearance:none;background:transparent;cursor:grab}
.reglette::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:30px;border-radius:9px;background:#fffdf7;border:3px solid #33261c;box-shadow:0 2px 4px rgba(0,0,0,.35)}
.reglette::-moz-range-thumb{box-sizing:border-box;width:24px;height:30px;border-radius:9px;background:#fffdf7;border:3px solid #33261c}
.k7{position:relative;flex:none;width:50px;height:170px;padding:0;border:0;background:none;cursor:pointer;transition:width .2s cubic-bezier(.22,1,.36,1)}
.k7[data-on]{width:122px;z-index:4}
.k7 .dos{position:absolute;left:0;bottom:0;transition:opacity .12s;will-change:auto}.k7[data-on] .dos{opacity:0}
.k7 .face{position:absolute;left:0;bottom:-3px;width:122px;height:174px;background-size:1400% 1300%;opacity:0;transform:perspective(700px) rotateY(-75deg);transform-origin:0 50%;transition:transform .24s cubic-bezier(.22,1,.36,1),opacity .1s;pointer-events:none}
.k7[data-on] .face{opacity:1;transform:none}
.bac{position:absolute;left:50%;bottom:0;padding:0;border:0;background:none;cursor:pointer;will-change:transform}
@media (prefers-reduced-motion:reduce){.k7,.k7 *{transition:none}}'''
JS=open(ici+'/etagere.js').read(); NAV=JS[:JS.index('class Component')]+open(ici+'/nav.js').read()
def page(nom,titre,sub,t,T,corps=None,**o):
    js=(NAV if corps else JS).replace('__T__',json.dumps(T,ensure_ascii=False,separators=(',',':'))).replace('__O__',json.dumps(dict(o,planche=PL,grandes=IM['grandes']),ensure_ascii=False))
    open(f'{out}/{nom}.dc.html','w').write(f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{titre}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&amp;family=Nunito:wght@700;800&amp;display=swap" rel="stylesheet">
<style>{APP}{STYLES[t]}{CSS}{CSSNAV if corps else ''}</style>
</helmet>
<div style="position: relative; width: 390px; height: 844px; box-sizing: border-box; overflow: hidden; background: #fbf6ea; color: #33261c; font-family: {Nu}; display: flex; flex-direction: column">{tete(sub)}{CHIPS}{corps or TOIT+etagere(t)}{PHONE}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":390,"height":844}}}}'>
{js}
</script>
</body>
</html>
''')
TOIT=f'<div style="flex: none; height: 10px; background: {BOIS}; position: relative; z-index: 5; box-shadow: 0 3px 5px rgba(20,12,6,.25)"></div>'
sub=f'{N} cassettes'

ONGLETS=f"""<div role="group" aria-label="Étagère" style="flex: none; height: 52px; box-sizing: border-box; padding: 0 12px 8px; display: flex; gap: 6px"><sc-for list="{{{{ onglets }}}}" as="o" hint-placeholder-count="3"><button type="button" onClick="{{{{ o.va }}}}" aria-pressed="{{{{ o.on }}}}" style="flex: 1 1 auto; height: 44px; padding: 0 6px; box-sizing: border-box; border: 2px solid {{{{ o.b }}}}; border-radius: 10px; background: {{{{ o.f }}}}; color: {{{{ o.c }}}}; font: 600 15px/1 {F}; white-space: nowrap">{{{{ o.nom }}}} {{{{ o.n }}}}</button></sc-for></div>"""
def pied(gauche): return f"""<div style="flex: 1; position: relative; z-index: 60; box-sizing: border-box; padding: 6px 92px 0 10px; background: {BOIS}; box-shadow: 0 -2px 6px rgba(20,12,6,.2); display: flex; align-items: flex-start; gap: 10px">{gauche}<sc-if value="{{{{ long }}}}" hint-placeholder-val="{{{{ true }}}}"><div style="position: relative; flex: 1; height: 44px"><div style="position: absolute; left: 0; right: 0; top: 16px; height: 12px; border-radius: 6px; border: 2px solid #5b3a20; box-sizing: border-box; background: {{{{ bande }}}}"></div><input type="range" class="reglette" min="0" max="1000" step="1" aria-label="Parcourir l'étagère" onInput="{{{{ regle }}}}" style="position: absolute; inset: 0; width: 100%; height: 44px; margin: 0"></div></sc-if></div>"""
def plaque(ref): return f'<div style="flex: none; min-width: 104px; height: 44px; box-sizing: border-box; padding: 4px 10px; border-radius: 8px; background: #fffdf7; color: #33261c"><div data-ou="1" style="font: 600 15px/18px {F}; white-space: nowrap">{{{{ ou }}}}</div><div data-nb="1" style="font: 800 13px/17px {Nu}; color: #6a5848; white-space: nowrap">{{{{ nb }}}}</div></div>'
VIDE=f'<sc-if value="{{{{ vide }}}}" hint-placeholder-val="{{{{ false }}}}"><span style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font: 700 15px/1.3 {Nu}; color: #dcebe7">Étagère vide</span></sc-if>'
# Présentoir : la grande cassette reste en place, seules les tranches défilent dessous
PRESENTOIR=ONGLETS+TOIT+f"""<div data-vitrine="1" style="flex: none; position: relative; height: 326px; background: {FOND}; overflow: hidden">{VIDE}<sc-if value="{{{{ plein }}}}" hint-placeholder-val="{{{{ true }}}}"><button type="button" data-grande="1" aria-label="{{{{ aria }}}}" style="position: absolute; left: 82px; bottom: -4px; width: 226px; height: 321px; padding: 0; border: 0; background: none; background-size: 1400% 200%"></button></sc-if></div>
<div style="flex: none; position: relative; z-index: 6; height: 54px; box-sizing: border-box; background: {BOIS}; box-shadow: 0 4px 7px rgba(20,12,6,.28); display: flex; align-items: center; justify-content: center"><div style="width: 330px; height: 44px; box-sizing: border-box; padding: 4px 12px; border-radius: 8px; background: #fffdf7; color: #33261c; text-align: center"><div data-ti="1" style="font: 600 17px/20px {F}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{{{ titre }}}}</div><div data-me="1" style="font: 800 13px/16px {Nu}; color: #6a5848; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{{{ detail }}}}</div></div></div>
<div style="flex: none; position: relative; height: 198px; background: {FOND}"><div data-piste="1" class="piste rang" onScroll="{{{{ defile }}}}"><sc-for list="{{{{ c }}}}" as="c" hint-placeholder-count="7"><button type="button" class="t9" onClick="{{{{ c.va }}}}" aria-label="{{{{ c.aria }}}}">{TRANCHES['allegee']}{BADGES}</button></sc-for></div></div>"""+pied(plaque(1))
# Tourniquet : neuf cassettes de face par côté, le présentoir tourne sur lui-même
TOURNIQUET=ONGLETS+TOIT+f"""<div style="flex: none; position: relative; height: 574px; background: {FOND}; overflow: hidden"><span class="socle"></span><span class="mat"></span><div data-piste="1" class="piste tour" onScroll="{{{{ defile }}}}"><div class="scene" aria-live="off"><sc-for list="{{{{ faces }}}}" as="f" hint-placeholder-count="3"><div class="cote" data-cote="{{{{ f.i }}}}"><sc-for list="{{{{ f.l }}}}" as="l" hint-placeholder-count="3"><div class="etage"><sc-for list="{{{{ l.c }}}}" as="c" hint-placeholder-count="3"><button type="button" class="bt" aria-label="{{{{ c.aria }}}}" style="background-image: {{{{ c.bi }}}}; background-position: {{{{ c.bp }}}}">{BADGES}</button></sc-for></div></sc-for><span class="ombre"></span></div></sc-for></div><sc-for list="{{{{ faces2 }}}}" as="f" hint-placeholder-count="1"><span class="cran"></span></sc-for></div>{VIDE}</div>"""+pied(plaque(1))
CSSNAV="""
.rang{position:absolute;inset:0;display:flex;align-items:flex-end;gap:7px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory}
.rang::before,.rang::after{content:"";flex:none;width:163px;height:1px}
.t9{position:relative;flex:none;width:50px;height:170px;padding:0;border:0;background:none;cursor:pointer;scroll-snap-align:center;transition:transform .16s}
.t9 .dos{position:absolute;left:0;bottom:0;will-change:auto}
.t9[data-on]{transform:translateY(-10px)}.t9[data-on] .dos{outline:3px solid #f2b53a;outline-offset:1px;border-radius:4px}
[data-grande].sort{animation:sort .26s cubic-bezier(.22,1,.36,1)}
@keyframes sort{from{transform:translateY(70px) scale(.72);opacity:0}}
.tour{position:absolute;inset:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory}
.scene{position:sticky;left:0;z-index:2;flex:none;width:390px;height:574px;margin-right:-390px;perspective:1150px;overflow:hidden}
.cran{flex:none;width:390px;height:1px;scroll-snap-align:start}
.cote{position:absolute;left:37px;top:22px;width:316px;height:520px;box-sizing:border-box;padding:8px 9px 0;border-radius:8px;background:#efe2c4;border:7px solid #c98f59;box-shadow:inset 0 0 0 2px #a8713f;visibility:hidden;backface-visibility:hidden;will-change:transform}
.etage{position:relative;height:162px;display:flex;align-items:flex-end;gap:0;justify-content:space-between;padding:0 0 12px;box-sizing:border-box}
.etage::after{content:"";position:absolute;left:-9px;right:-9px;bottom:0;height:14px;background:linear-gradient(180deg,#dba871,#a8713f);box-shadow:0 3px 5px rgba(20,12,6,.25)}
.bt{position:relative;flex:none;width:94px;height:134px;padding:0;border:0;background:none;background-size:1400% 1300%;cursor:pointer}
.bt:active{transform:scale(.95)}
.bt.rien{visibility:hidden}
.ombre{position:absolute;inset:-7px;border-radius:8px;background:#1d2b28;opacity:0;pointer-events:none}
.mat{position:absolute;left:181px;top:0;width:28px;height:40px;background:linear-gradient(90deg,#8d5c32,#dba871 45%,#8d5c32)}
.socle{position:absolute;left:45px;bottom:-14px;width:300px;height:44px;border-radius:50%;background:linear-gradient(180deg,#a8713f,#6f4726)}
@media (prefers-reduced-motion:reduce){[data-grande].sort{animation:none}.t9{transition:none}}"""
page('Presentoir','Le présentoir',sub,'allegee',garde,PRESENTOIR,mode='presentoir')
page('Tourniquet','Le tourniquet',sub,'allegee',garde,TOURNIQUET,mode='tourniquet')
page('PisteB','La piste B, tranches allégées',sub,'allegee',garde)
page('PresentoirPetit','Le présentoir, petite collection',f'{NP} cassettes','allegee',petite,PRESENTOIR,mode='presentoir',base=len(garde))
page('TourniquetPetit','Le tourniquet, petite collection',f'{NP} cassettes','allegee',petite,TOURNIQUET,mode='tourniquet',base=len(garde))
B=[('Presentoir','D. Le présentoir'),('Tourniquet','E. Le tourniquet'),('PisteB','B. Tranches seules'),('PresentoirPetit','D, petite collection'),('TourniquetPetit','E, petite collection')]
json.dump({"v":3,"createdOnFiles":{"v":1,"at":"2026-12-23T22:40:00Z"},"title":"Vidéothèque — l'étagère","launch":{"view":"canvas"},"pages":[],"boards":{n+'.dc.html':dict(x=i*470,y=0,w=390,h=844,title=t,is_interactive=True) for i,(n,t) in enumerate(B)},"order":[n+'.dc.html' for n,_ in B],"notes":{},"designSystems":[{"title":"Île C — navigation filmarena","namespace":"ile-c","artifact":"https://claude.ai/artifact/VdQLHssHDhQ15MNtqMcck6","version":None,"copiedAt":"2026-12-23T22:40:00Z"}]},open(out+'/canvas.json','w'),ensure_ascii=False,indent=1)
print(len(garde),len(petite))
