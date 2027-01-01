import math,os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'')
M={'bronze':('#f3bd96','#cd7f4b','#96532b','#5b3018'),'argent':('#fbfdfe','#c3ccd4','#8795a1','#46525c'),'or':('#fff0b5','#f2b53a','#b87a16','#6e4a0e'),'vide':('#f1e8d2','#f1e8d2','#e3d7bb','#a5957a')}
def star(cx,cy,r,f,s='none',w=0):
    p=' '.join(f"{cx+(r if i%2==0 else r*.48)*math.sin(i*math.pi/5):.1f},{cy-(r if i%2==0 else r*.48)*math.cos(i*math.pi/5):.1f}" for i in range(10))
    return f'<polygon points="{p}" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round"/>'
def objs(t):
    l,m,d,k=M[t]; G='url(#g)'; v=t=='vide'
    st=f'stroke="{k}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"'
    hi='' if v else '#ffffff'
    def shine(p,w=5): return '' if v else f'<path d="{p}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="{w}" stroke-linecap="round"/>'
    o={}
    o['habitue']=(f'<rect x="33" y="10" width="54" height="62" rx="18" fill="{G}" {st}/><path d="M50 14v44M70 14v44" stroke="{d}" stroke-width="3" stroke-linecap="round"/>'
      f'<rect x="30" y="58" width="60" height="26" rx="10" fill="{G}" {st}/><rect x="17" y="44" width="19" height="50" rx="9" fill="{G}" {st}/><rect x="84" y="44" width="19" height="50" rx="9" fill="{G}" {st}/>'
      f'<path d="M36 90h48" {st}/>'+shine('M41 24v18')+shine('M24 54v14',4)+shine('M91 54v14',4)+shine('M42 66h20',4))
    rays=''.join(f'<path d="M{60+42*math.cos(a):.1f} {44-42*math.sin(a):.1f}L{60+50*math.cos(a):.1f} {44-50*math.sin(a):.1f}" stroke="{d if not v else k}" stroke-width="5" stroke-linecap="round"/>' for a in [math.radians(x) for x in (0,35,145,180)])
    o['enchaineur']=(rays+f'<path d="M60 10a33 33 0 0 0-19 60c4 3 5 6 5 10h28c0-4 1-7 5-10A33 33 0 0 0 60 10z" fill="{G}" {st}/>'+star(60,43,15,l if not v else M[t][2],k,3)
      +f'<rect x="45" y="78" width="30" height="9" rx="4" fill="{d}" {st}/><rect x="48" y="87" width="24" height="9" rx="4" fill="{G}" {st}/>'+shine('M38 34a24 24 0 0 1 9-12'))
    o['coupe']=(f'<path d="M34 24H18c0 22 8 32 24 34M86 24h16c0 22-8 32-24 34" fill="none" stroke="{k}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 24H18c0 22 8 32 24 34M86 24h16c0 22-8 32-24 34" fill="none" stroke="{m}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>'
      f'<path d="M54 74h12l3 20H51z" fill="{d}" {st}/><path d="M31 12h58c0 40-8 64-29 64S31 52 31 12z" fill="{G}" {st}/><rect x="26" y="7" width="68" height="11" rx="5.5" fill="{l}" {st}/>'+star(60,42,15,l if not v else d,k,3)+shine('M39 26c0 12 2 20 5 27'))
    tw=''.join(f'<path d="{p}" stroke="{d if not v else k}" stroke-width="3.4" stroke-linecap="round" fill="none"/>' for p in ('M24 72c18 8 50 9 72 0','M28 81c18 8 44 8 64 1','M36 64l12 20','M78 64l-14 22','M56 66l9 22'))
    o['denicheur']=(f'<path d="M60 6c14 0 23 24 23 40S74 72 60 72 37 62 37 46 46 6 60 6z" fill="{G}" {st}/>'+star(60,38,12,l if not v else d,k,3)+shine('M47 30c1-6 3-10 6-13')
      +f'<path d="M14 58l12 6 10-5 12 6 12-5 12 5 12-6 10 5 12-6c0 26-18 38-46 38S14 84 14 58z" fill="{G}" {st}/>'+tw)
    o['collectionneur']=(f'<path d="M46 80h28v15H46z" fill="{d}" {st}/><rect x="13" y="18" width="94" height="64" rx="9" fill="{G}" {st}/><rect x="23" y="27" width="74" height="15" rx="4" fill="{l if not v else d}" stroke="{k}" stroke-width="2.6"/><path d="M31 34.5h40" stroke="{d if not v else k}" stroke-width="3.4" stroke-linecap="round"/>'
      f'<rect x="29" y="49" width="62" height="24" rx="12" fill="{k if not v else d}"/>'+''.join(f'<circle cx="{x}" cy="61" r="8.5" fill="{l}" stroke="{d}" stroke-width="2"/><path d="M{x} 55v12M{x-6} 61h12" stroke="{k}" stroke-width="2.6"/>' for x in (43,77))+shine('M19 30v20',4))
    def plat(x): return f'<path d="M{x} 26l-17 34M{x} 26l17 34" stroke="{k}" stroke-width="3" stroke-linecap="round"/><path d="M{x-20} 60h40c0 12-9 18-20 18s-20-6-20-18z" fill="{G}" {st}/>'
    o['troqueur']=(f'<path d="M55 20h10l3 76H52z" fill="{G}" {st}/><path d="M22 26c14-10 62-10 76 0" fill="none" stroke="{k}" stroke-width="11" stroke-linecap="round"/><path d="M22 26c14-10 62-10 76 0" fill="none" stroke="{m}" stroke-width="4.6" stroke-linecap="round"/>'
      +plat(24)+plat(96)+star(60,16,13,l if not v else d,k,3)+shine('M11 64c1 5 3 7 6 8',4)+shine('M83 64c1 5 3 7 6 8',4))
    return o
N={'vide':0,'bronze':1,'argent':2,'or':3}
for t,(l,m,d,k) in M.items():
    for n,o in objs(t).items():
        w='#7a5b45' if t!='vide' else '#e3d7bb'; w2='#5d4333' if t!='vide' else '#d6c8a6'; kk='#3d2c22' if t!='vide' else k
        base=(f'<rect x="28" y="94" width="64" height="13" rx="5" fill="{w}" stroke="{kk}" stroke-width="3.6"/><rect x="18" y="105" width="84" height="27" rx="7" fill="{w2}" stroke="{kk}" stroke-width="3.6"/>'
          +(f'<rect x="28" y="110" width="64" height="17" rx="5" fill="{m}" stroke="{kk}" stroke-width="2"/>' if N[t] else ''))
        c=N[t]; stars=''.join(star(60+(i-(c-1)/2)*18,119,7,'#fffdf7',k,1.8) for i in range(c))
        open(f'{D}t-{n}-{t}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 138" width="240" height="276"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{l}"/><stop offset=".5" stop-color="{m}"/><stop offset="1" stop-color="{d if t!="vide" else m}"/></linearGradient></defs>{o}{base}{stars}</svg>')
C='#4c3c33'
neck='M40 88C36 66 40 50 41 40C42 22 58 15 68 24'
open(D+'logo.svg','w').write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200"><defs><clipPath id="c"><rect x="1" y="1" width="98" height="98" rx="34"/></clipPath></defs><g clip-path="url(#c)"><rect width="100" height="100" fill="#59c9c0"/><circle cx="76" cy="80" r="34" fill="#7fd9d1"/>
<path d="{neck}" fill="none" stroke="{C}" stroke-width="24" stroke-linecap="round"/><path d="{neck}" fill="none" stroke="#ff9fb1" stroke-width="17" stroke-linecap="round"/></g>
<path d="M76 24c9 1 12 8 8 20-2 5-5 6-7 2-2-6-6-9-12-11z" fill="#fffdf7" stroke="{C}" stroke-width="3.4" stroke-linejoin="round"/><path d="M84.500 38c0 8-5 13-8 7-1-3-1-5-1-7z" fill="{C}"/>
<circle cx="63" cy="25" r="3" fill="{C}"/>
<path d="M44 14c6-9 22-9 27 1l-3 5c-7-5-15-5-22-1z" fill="#2f4a78" stroke="{C}" stroke-width="3.2" stroke-linejoin="round"/>
<rect x="21" y="49" width="44" height="13" rx="5" fill="#ffdd36" stroke="{C}" stroke-width="3.4"/></svg>''')
