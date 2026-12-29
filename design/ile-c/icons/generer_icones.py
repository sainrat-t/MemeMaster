"""Icônes du téléphone filmarena — style « fait main » avec trait d'encre.
Usage : python3 generer_icones.py <dossier de sortie>
Réglages : INK (épaisseur min/max du contour principal), INK_S (détails), WOB (ondulation des formes).
"""
import math, random, pathlib, sys
OUT = pathlib.Path(sys.argv[1])
C='#4c3c33'; C2='#7a5b45'; CR='#f7f3e1'; CR2='#e9e1c8'; Y='#ffdd36'; R='#fc736d'; P='#ff66ad'; T='#59c9c0'; G='#409b5e'; LAV='#b3bfff'; O='#ffad00'
INK=(1.6, 4.6)     # contour des objets principaux
INK_S=(0.9, 2.4)   # contour des petits détails
WOB=1.0

def cr_path(pts, closed=True):
    n=len(pts); d=f'M{pts[0][0]:.1f} {pts[0][1]:.1f}'
    for i in range(n if closed else n-1):
        p0=pts[(i-1)%n] if closed or i>0 else pts[0]; p1=pts[i]; p2=pts[(i+1)%n]
        p3=pts[(i+2)%n] if closed or i+2<n else pts[-1]
        c1=(p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6); c2=(p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6)
        d+=f'C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]:.1f} {p2[1]:.1f}'
    return d+('Z' if closed else '')

def rot(pts, cx, cy, deg):
    a=math.radians(deg); c,s=math.cos(a),math.sin(a)
    return [(cx+(x-cx)*c-(y-cy)*s, cy+(x-cx)*s+(y-cy)*c) for x,y in pts]

def wobble(pts, seed, j):
    rnd=random.Random(seed); cx=sum(p[0] for p in pts)/len(pts); cy=sum(p[1] for p in pts)/len(pts)
    a1,a2,a3=(rnd.uniform(0,6.3) for _ in range(3)); out=[]
    for i,(x,y) in enumerate(pts):
        t=2*math.pi*i/len(pts); dx,dy=x-cx,y-cy; L=math.hypot(dx,dy) or 1
        k=j*WOB*(0.55*math.sin(2*t+a1)+0.3*math.sin(3*t+a2)+0.15*math.sin(5*t+a3))
        out.append((x+dx/L*k, y+dy/L*k))
    return out

def rrect(x,y,w,h,r,seed,j=1.2,deg=0,n=28):
    r=min(r,w/2,h/2); pts=[]; per=n//4
    for cx,cy,a0 in [(x+w-r,y+r,-90),(x+w-r,y+h-r,0),(x+r,y+h-r,90),(x+r,y+r,180)]:
        for k in range(per):
            a=math.radians(a0+90*k/(per-1)); pts.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    pts=wobble(pts,seed,min(j,min(w,h)*0.05))
    return rot(pts,x+w/2,y+h/2,deg)

def ell(cx,cy,rx,ry,seed,j=0.6,n=16,deg=0):
    pts=[(cx+rx*math.cos(2*math.pi*i/n), cy+ry*math.sin(2*math.pi*i/n)) for i in range(n)]
    return rot(wobble(pts,seed,j),cx,cy,deg)

def star(cx,cy,ro,ri,seed,deg=0):
    rnd=random.Random(seed)
    return [(cx+(ro if i%2==0 else ri)*math.cos(math.radians(deg-90+36*i))+rnd.uniform(-.3,.3),
             cy+(ro if i%2==0 else ri)*math.sin(math.radians(deg-90+36*i))+rnd.uniform(-.3,.3)) for i in range(10)]

def ink_pts(pts, tmin, tmax, seed):
    """Décale le contour vers l'extérieur d'une épaisseur qui varie le long du tracé (plein / délié)."""
    rnd=random.Random(seed*7+3); a,b=rnd.uniform(0,6.3),rnd.uniform(0,6.3)
    n=len(pts); cx=sum(p[0] for p in pts)/n; cy=sum(p[1] for p in pts)/n; out=[]
    for i,(x,y) in enumerate(pts):
        px,py=pts[i-1]; qx,qy=pts[(i+1)%n]; tx,ty=qx-px,qy-py; L=math.hypot(tx,ty) or 1
        nx,ny=ty/L,-tx/L
        if nx*(x-cx)+ny*(y-cy)<0: nx,ny=-nx,-ny
        u=2*math.pi*i/n; v=0.5+0.5*(0.7*math.sin(2*u+a)+0.3*math.sin(3*u+b))
        t=tmin+(tmax-tmin)*v
        out.append((x+nx*t, y+ny*t))
    return out

def F(pts, fill, ink=INK, seed=0, extra=''):
    s=''
    if ink: s+=f'<path d="{cr_path(ink_pts(pts,ink[0],ink[1],seed))}" fill="{C}"/>'
    return s+f'<path d="{cr_path(pts)}" fill="{fill}"{extra}/>'

def brush(p0, pc, p1, w, col, seed, ink=None):
    """Trait de pinceau : fin aux extrémités, plein au milieu."""
    rnd=random.Random(seed); ph=rnd.uniform(0,6.3); L=[]; Rr=[]; N=18
    def at(s): return ((1-s)**2*p0[0]+2*(1-s)*s*pc[0]+s*s*p1[0], (1-s)**2*p0[1]+2*(1-s)*s*pc[1]+s*s*p1[1])
    for i in range(N+1):
        s=i/N; x,y=at(s); x2,y2=at(min(1,s+.01)); x1,y1=at(max(0,s-.01))
        tx,ty=x2-x1,y2-y1; l=math.hypot(tx,ty) or 1; nx,ny=-ty/l,tx/l
        hw=w/2*(0.42+0.58*math.sin(math.pi*s)**0.55)*(1+0.12*math.sin(5*s+ph))
        L.append((x+nx*hw,y+ny*hw)); Rr.append((x-nx*hw,y-ny*hw))
    pts=L+Rr[::-1]
    s=''
    if ink: s+=brush(p0,pc,p1,w+ink,C,seed)
    return s+f'<path d="{cr_path(pts)}" fill="{col}"/>'

def hl(cx,cy,rx,ry,deg,seed): return f'<path d="{cr_path(ell(cx,cy,rx,ry,seed,0.2,10,deg))}" fill="#ffffff" opacity=".6"/>'
def tile(bg,seed,body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="{cr_path(rrect(1.5,1.5,97,97,40,seed,1.1,0,40))}" fill="{bg}"/>{body}</svg>'

I={}
# Programme — calendrier
b=F(rrect(16,25,68,59,13,11,1.4,-4),CR,INK,11)
b+=F(rrect(19,28,62,15,9,12,0.8,-4),R,None)
b+=F(rrect(29,14,9,20,4.5,13,0.6,-8),CR,INK_S,13)+F(rrect(61,13,9,21,4.5,14,0.6,3),CR,INK_S,14)
for i,(x,y) in enumerate([(28,49),(42,48),(56,47),(29,63),(43,62)]): b+=F(rrect(x,y,10,10,4,20+i,0.6,-4),C,None)
b+=F(rrect(57,60,13,13,4,30,0.7,-6),Y,INK_S,30)+F(star(63.5,66.5,5,2.3,31,-6),R,None)
I['programme']=tile('#f7cd67',1,b)
# Vidéothèque — cassette
b=F(rrect(12,27,76,50,11,41,1.4,3),C2,INK,41)
b+=F(rrect(19,33,62,22,6,42,0.9,3),CR,INK_S,42)+F(rrect(20,33.5,60,7,3,43,0.4,3),P,None)
b+=brush((28,47),(40,46),(55,48.5),3.8,C,44)
b+=F(rrect(27,59.5,46,13,6.5,45,0.6,3),LAV,INK_S,45)
b+=F(ell(38.5,65.5,5.3,5,46,0.3),CR,INK_S,46)+F(ell(38.5,65.5,2,2,47,0.1),C,None)
b+=F(ell(61.5,66.7,5.3,5,48,0.3),CR,INK_S,48)+F(ell(61.5,66.7,2,2,49,0.1),C,None)
b+=hl(26,30.5,5,1.5,3,49)
I['videotheque']=tile('#889df0',2,b)
# Ciné-Club — fauteuils + étoile
b=F(star(50,22,12.5,5.6,51,-8),Y,INK,51)
b+=F(rrect(13,42,31,35,11,53,1.1,-4),R,INK,53)+F(rrect(56,43,31,34,11,54,1.1,3),R,INK,54)
for i,x in enumerate([16,35,58,78]): b+=F(rrect(x,76,6.5,12,3,57+i,0.4,0),C,None)
b+=F(rrect(10,64,39,14,7,55,0.9,-3),C2,INK,55)+F(rrect(52,65,39,14,7,56,0.9,2),C2,INK,56)
b+=hl(23,48,6,2,-4,61)+hl(66,49,6,2,3,62)
I['cineclub']=tile('#82d5bb',3,b)
# Tape Report — porte-bloc + flèche
b=F(rrect(17,16,56,70,9,71,1.3,-5),C2,INK,71)+F(rrect(22,22,46,59,6,72,1.0,-5),CR,None)
b+=F(rrect(33,10,25,12,5,73,0.6,-5),C,None)
for i,(x,y,w) in enumerate([(28,36,32),(29,47,30),(30,58,18)]): b+=brush((x,y+1),(x+w/2,y-1),(x+w,y+.5),4.4,C,74+i)
b+=F(ell(70,70,13.5,13.5,77,0.5),Y,INK,77)
b+=F([(70,60.5),(78.5,69.5),(73.6,69.8),(73.8,79.5),(66.4,79.5),(66.5,69.8),(61.5,69.5)],C,None)
I['tapereport']=tile('#f8a6b2',4,b)
# Boutique — pack
b=F(rrect(33,15,34,30,12,80,0.6,2),O,INK,80)+F(rrect(40,22,20,22,7,86,0.3,2),'#fc736d',INK_S,86)
b+=F(rrect(13,32,74,52,10,81,1.4,2),CR,INK,81)
b+=brush((14,47),(50,44.5),(86,49.5),5,O,82)+brush((14,52.5),(50,50),(86,55),4,G,83)+brush((14,57.5),(50,55),(86,60),4,T,84)
b+=F(rrect(38,65,24,11,3.5,85,0.5,2),O,INK_S,85)
I['boutique']=tile('#fc736d',5,b)
# Box Office — trophée
cup=[(28,17),(39,16),(50,15.5),(61,16),(72,17),(71.8,26)]+[(50+22*math.cos(math.radians(a)),31+21*math.sin(math.radians(a))) for a in range(0,181,30)]+[(28.2,26)]
b=brush((29,23),(12,22),(31,41),5,C,90)+brush((71,23),(88,22),(69,41),5,C,91)
b+=F(cup,Y,INK,92)
b+=F(star(50,31,8.5,3.9,93,4),CR,INK_S,93)
b+=F(rrect(44.5,51,11,14,3,94,0.4,0),C,None)
b+=F(rrect(29,63,42,20,7,95,1.0,-2),C2,INK,95)+F(rrect(37,69,26,7,3.5,96,0.4,-2),Y,None)
b+=hl(37,25,2.2,6,10,97)
I['boxoffice']=tile('#b77dee',6,b)
# Ma loge — porte
door=[(28,86),(50,86.5),(73,86),(72.8,62),(72.6,40)]+[(50+22.5*math.cos(math.radians(a)),38+24*math.sin(math.radians(a))) for a in range(-15,-180,-30)]+[(27.4,40),(27.6,62)]
b=F(door,C2,INK,101)
b+=F(star(50,39,9,4.2,102,-6),Y,INK_S,102)
b+=F(ell(61,62,3.6,3.6,103,0.2),Y,INK_S,103)
b+=F(rrect(16,84,68,7,3.5,104,0.7,-1),CR,INK_S,104)
I['loge']=tile('#8ac68a',7,b)
# Paramètres — engrenage
pts=[]
for i in range(64):
    a=2*math.pi*i/64; r=(31 if (i%8) in (1,2,3,4) else 23)+0.6*math.sin(3*a+1.3)
    pts.append((50+r*math.cos(a+0.15),50+r*math.sin(a+0.15)))
b=F(pts,CR,INK,111)+F(ell(50,50,12,12,112,0.3),C,None)+F(ell(50.5,49.5,6,6,113,0.2),Y,None)
I['parametres']=tile('#9a835a',8,b)
# Courrier — enveloppe
b=F(rrect(12,27,76,52,10,121,1.4,-3),CR,INK,121)
b+=F([(15,32),(50,58),(85,28.5),(83,38),(51,61),(17,41)],CR2,None)
b+=brush((16,33),(50,62),(84,29),4.2,C,122)
b+=F(ell(50,56,7.5,7.5,123,0.4),Y,INK,123)
b+=F(rrect(63,12,23,25,3.5,125,0.6,9),P,INK_S,125)+F(star(74.5,24.5,5.6,2.6,127,9),Y,None)
I['courrier']=tile('#d1da49',9,b)

# ---- Objets : dessinés au même trait, sans fond de couleur (ils se posent sur une surface, pas dans la grille d'applis)
def objet(body): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{body}</svg>'
# Cadeau — boîte, couvercle posé de travers, gros nœud
boucle=lambda s: [(50+s*x,y) for x,y in [(0,33),(8,22),(19,12),(29,11),(33,18),(30,27),(20,33),(8,36)]]
pan=lambda s: [(50+s*x,y) for x,y in [(1,33),(9,35),(18,41),(23,49),(17,48.5),(13,53),(7,44)]]
b=F(rrect(18,49,64,42,13,141,1.2,1),R,INK,141)
b+=F(rrect(43.5,50,13,40.5,2,142,0.4,1),Y,INK_S,142)
b+=F(rrect(12,35,76,19,9.5,143,0.8,-3),R,INK,143)
b+=F(rrect(43,35.5,14,18,2,144,0.4,-3),Y,INK_S,144)
b+=hl(24,42.5,6,1.8,-4,145)
b+=F(pan(-1),O,INK_S,146)+F(pan(1),O,INK_S,147)
b+=F(boucle(-1),Y,INK,148)+F(boucle(1),Y,INK,149)
for s in (-1,1): b+=F([(50+s*x,y) for x,y in [(9,30),(16,23),(24,18),(26,22),(20,28)]],O,None)
b+=F(rrect(43,25,14,14,6,150,0.5,-3),Y,INK_S,150)
OBJETS={'cadeau':objet(b)}

for k,v in {**I,**OBJETS}.items(): (OUT/f'{k}.svg').write_text(v)
print(len(I),'icônes ·',len(OBJETS),'objet')
