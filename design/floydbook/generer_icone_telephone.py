# -*- coding: utf-8 -*-
import re
exec(open('cta.py',encoding='utf-8').read().split("B2={")[0])
P='/Users/thibautsainrat/mememaster/design/ile-c/design-system/project/'
pv=open(P+'components/Telephone/preview.html',encoding='utf-8').read()
fond=re.search(r'<svg class="ilec-phone__fond".*?</svg>',pv,re.S).group(0)
sig=re.search(r'<span class="ilec-phone__signaux">.*?</svg></span>',pv,re.S).group(0)
bun=re.sub(r'/\*.*?\*/','',open(P+'components/bundle.css',encoding='utf-8').read(),flags=re.S)
regles=[m.group(0).strip() for m in re.finditer(r'[^{}@]+\{[^{}]*\}',bun) if re.match(r'\s*\.ilec-(phone|app\b|app__icon|dot\b|reels|close|scrim)',m.group(0)) and 'apphead' not in m.group(0) and ':where' not in m.group(0)]
tok=''.join(m.group(0) for m in re.finditer(r':root[^{}]*\{[^{}]*\}',re.sub(r'/\*.*?\*/','',open(P+'tokens.css',encoding='utf-8').read(),flags=re.S)))
CSS='<style>'+tok+'\n'.join(regles)+'</style>'
NOM={'programme':'Programme','videotheque':'Vidéothèque','cineclub':'Ciné-Club','tapereport':'Tape Report','boutique':'Boutique','boxoffice':'Box Office','loge':'Ma loge','parametres':'Paramètres','courrier':'Courrier','floydbook':'FloydBook'}
def app(n,t,dot): return f'<a class="ilec-app" href="{"V2-Mur.dc.html" if n=="floydbook" else "#"}" aria-label="{NOM[n]}"><span class="ilec-app__icon" style="width: {t}px; height: {t}px"><img src="{I("floydbook.svg" if n=="floydbook" else f"i-{n}.svg")}" alt="">{"<span class=ilec-dot></span>" if dot else ""}</span></a>'
def grille(l,cols,t,cls=''): return f'<div class="ilec-phone__grid {cls}" style="grid-template-columns: repeat({cols}, minmax(0, 1fr))">'+''.join(app(n,t,n in('programme','courrier')) for n in l)+'</div>'
def tel(page,dock): return f'<div style="position: relative; height: 844px; overflow: hidden; font-family: var(--font-text)"><img src="{I("village.jpg")}" alt="" style="position: absolute; left: -110px; top: 0; width: 500px; height: 844px"><div class="ilec-scrim"></div><div class="ilec-phone"><button type="button" aria-label="Fermer" class="ilec-close ilec-close--float ilec-phone__fermer">{svg(X,20,3)}</button><div class="ilec-phone__screen">{fond}<div class="ilec-phone__statut"><span></span><span class="ilec-phone__ilot"></span>{sig}</div><div class="ilec-phone__widgets"><div class="ilec-phone__widget"><span class="ilec-phone__time">14:32</span><span class="ilec-phone__date">Mercredi 23 déc.</span></div><div class="ilec-phone__widget"><span class="ilec-reels"><img src="{I("bobine.svg")}" alt="" width="24" height="24">1 240</span><span class="ilec-phone__date">Bobines</span></div></div><div class="ilec-phone__page">{page}</div>{dock}<span class="ilec-phone__barre"></span></div></div></div>'
haut=['programme','videotheque','cineclub','tapereport','boutique','boxoffice']; bas=['loge','floydbook','courrier','parametres']
TMP=tel(grille(haut,4,66),grille(bas,4,66,'ilec-phone__dock'))
A=tel(grille(haut,3,84),grille(bas,4,66,'ilec-phone__dock'))
B=TMP
def im(n,t): return f'<img src="{I(n)}" alt="" style="width: {t}px; height: {t}px; display: block">'
ic=f'<div style="box-sizing: border-box; padding: 36px 40px 40px; {CR}"><h1 style="margin: 0; {FR}; font-size: 32px; line-height: 1.1">L’icône FloydBook</h1><p style="margin: 8px 0 28px; font-weight: 700; font-size: 17px; line-height: 1.4; color: #6a5848">Le cou de Floyd fait la tige du f, sa cravate dans le vent fait la barre.</p><div style="display: flex; gap: 40px; align-items: center"><div>{im("floydbook.svg",280)}</div><div style="flex: 1"><div style="display: flex; align-items: flex-end; gap: 24px">'+''.join(f'<div style="text-align: center; font-weight: 800; font-size: 14px; color: #6a5848">{im("floydbook.svg",t)}<div style="margin-top: 8px">{l}</div></div>' for t,l in [(150,'Lancement'),(84,'Grille'),(44,'En-tête')])+f'</div></div></div><div style="margin-top: 28px; padding: 18px; border-radius: 24px; background: #2e6d68; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 14px 0">'+''.join(f'<div style="width: 19%; display: flex; justify-content: center; box-sizing: border-box">{im(x,84)}</div>' for x in [f'i-{n}.svg' for n in haut+['loge']]+['floydbook.svg','i-courrier.svg','i-parametres.svg'])+f'</div><div style="margin-top: 28px; display: flex; align-items: center; gap: 20px">{im("f-debout.svg",110)}{im("f-debout.svg",44)}<p style="margin: 0; font-weight: 700; font-size: 17px; line-height: 1.4; color: #6a5848">Autre piste : Floyd debout sur une patte, son corps fait la barre.</p></div></div>'
B2={'Icone':('Icône · FloydBook',ic,0,820),'Icone-Telephone':('Téléphone · dock à quatre',A,844,390)}
FO=FO+CSS
exec("H="+open('cta.py',encoding='utf-8').read().split("\nH=")[1].replace("h3.json","h4.json"))
