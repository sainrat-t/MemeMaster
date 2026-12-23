# -*- coding: utf-8 -*-
"""Icône d'appli FloydBook, avec le trait des 9 icônes du téléphone.
Usage : python3 -I generer_icone.py <dossier de sortie>"""
import sys,pathlib
G=pathlib.Path(__file__).resolve().parents[2]/'ile-c/icons/generer_icones.py'
exec(open(G,encoding='utf-8').read().split("I={}")[0])
ROSE='#ff9fb1'; ROSE2='#ffc3cd'; NUIT='#33507f'
def tube(pts,w,col,seed,encre=0):
    """Tube d'épaisseur fixe le long d'une courbe ; `encre` élargit pour le contour, avec pleins et déliés."""
    P=[]
    n=len(pts)
    for i in range(n-1):
        p0=pts[max(0,i-1)];p1=pts[i];p2=pts[i+1];p3=pts[min(n-1,i+2)]
        for k in range(8):
            t=k/8;P.append(tuple(.5*((2*p1[a])+(-p0[a]+p2[a])*t+(2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*t*t+(-p0[a]+3*p1[a]-3*p2[a]+p3[a])*t**3) for a in (0,1)))
    P.append(pts[-1]); rnd=random.Random(seed);f=rnd.uniform(0,6.3);L=[];D=[]
    for i,(x,y) in enumerate(P):
        a=P[max(0,i-1)];b=P[min(len(P)-1,i+1)];tx,ty=b[0]-a[0],b[1]-a[1];l=math.hypot(tx,ty) or 1;nx,ny=-ty/l,tx/l
        e1=encre*(.72+.28*math.sin(i*.23+f)) if encre else 0; e2=encre*(.72+.28*math.sin(i*.19+f+2)) if encre else 0
        wl=(w(i/(len(P)-1)) if callable(w) else w)/2
        L.append((x+nx*(wl+e1),y+ny*(wl+e1)));D.append((x-nx*(wl+e2),y-ny*(wl+e2)))
    return f'<path d="{cr_path(L+D[::-1])}" fill="{col}"/>'
BLEU='#33507f'
def tuile(fond,b,seed=10):
    clip=f'<clipPath id="t"><path d="{cr_path(rrect(1.5,1.5,97,97,40,seed,1.1,0,40))}"/></clipPath>'
    return tile(fond,seed,f'{clip}<g clip-path="url(#t)">{b}</g>')
def deplace(pts,dx,dy,k,ox=56,oy=37): return [(ox+dx+(x-ox)*k,oy+dy+(y-oy)*k) for x,y in pts]
def tete_floyd(dx=0,dy=0,k=1,partie=0):
    D=lambda p: deplace(p,dx,dy,k); ik=lambda t:(t[0]*(.55+.45*k),t[1]*(.55+.45*k))
    t=D(ell(56,37,19,16.5,201,.5,18,-6)); bec=D([(68,31),(76,31.5),(83,36),(86.5,43),(86,52),(82,60.5),(77.5,62),(75,56),(73.5,50),(68,46.5),(65,39)])
    if partie==0: i=ik((1.8,4.4)); return f'<path d="{cr_path(ink_pts(t,i[0],i[1],204))}" fill="{C}"/>'+F(bec,CR,ik(INK),205)
    b=f'<path d="{cr_path(t)}" fill="{ROSE}"/>'+F(bec,CR,None)+F(D([(74.6,48.5),(80,46.8),(86.3,47.5),(85.8,53),(82,60.5),(77.5,62),(75,56)]),C,None,0,f' stroke="{C}" stroke-width="1"')
    b+=F(D(ell(53.5,46,4.6,2.8,206,.2)),'#ff7f93',None)+F(D(ell(61,38,3.4,4.6,207,.15)),C,None)+F(D(ell(62,36.3,1.2,1.4,208,.05)),'#ffffff',None)
    b+=F(D([(35,25),(33,14),(41,8.5),(55,6.5),(69,8.5),(76,14.5),(73,25),(55,21.5)]),NUIT,ik(INK),212)
    b+=F(D([(34.5,23),(54,18.6),(73.5,23),(73.5,29),(54,25),(35,29.5)]),Y,ik(INK_S),213)+F(D([(56,25.5),(74,28.5),(82,32.5),(73,34),(60,31)]),C,None)
    return b+F(D(rrect(49,8.5,11.5,8,1.6,214,.3,-2)),CR,ik(INK_S),214)
def debout():
    """Tout Floyd sur une patte : cou et tête (le crochet), corps couché (la barre), patte (le bas de la tige)."""
    cou=[(41,64),(38.5,54),(36.5,43),(38,31),(47,23.5)]; patte=[(41.5,66),(41.6,79),(45.5,91)]
    corps=[(12,51.5),(21,54.5),(30,54),(42,52.5),(56,52),(68,54.5),(73.5,60),(70,67),(58,71.5),(43,72),(29,69.5),(20,65),(12.5,62.5),(17,58)]
    k=.66; dx,dy=-1.5,-10
    b=tube(patte,8.5,C,5,3.6)+F([(41,80),(45.5,83),(53,88.5),(58,92.5),(48,94.5),(38,94),(37.3,87)],ROSE,(2.9,3.5),220)+tube(patte,8.5,ROSE,5)
    b+=F(corps,BLEU,INK,221)+tube(cou,13.5,C,3,3.8)+tete_floyd(dx,dy,k,0)
    b+=tube(cou,13.5,ROSE,3)+tete_floyd(dx,dy,k,1)
    b+=F([(31,58.5),(40,61),(49.5,57.5),(51,64),(41,68),(31.5,65)],Y,INK_S,222)
    return b+brush((54,66),(62.5,67),(67.5,60.5),2.6,Y,223)+hl(32.6,42,1.1,5.5,3,216)
def trait(pts,fill,w=7.4):
    """Forme creuse ou pointue : l'encre passe par un trait, F() la casserait dans les creux."""
    d=cr_path(pts); return f'<path d="{d}" fill="{C}" stroke="{C}" stroke-width="{w}" stroke-linejoin="round" transform="translate(.3 .5)"/><path d="{d}" fill="{fill}"/>'
def cravate():
    """Sa cravate dans le vent : le tour de cou, le nœud, le pan qui file (la barre du f)."""
    cou=[(34.5,108),(35,92),(35.500,74),(35,57),(37.5,42),(46,32)]; ep=lambda s:22-5*s
    k,dx,dy=.92,-4.5,-1.5
    b=tube(cou,ep,C,3,4.4)+tete_floyd(dx,dy,k,0)+tube(cou,ep,ROSE,3)+tete_floyd(dx,dy,k,1)+hl(27.2,52,1.5,6,3,216)
    b+=trait([(26,67.5),(21,66.5),(16.5,68.5),(12,72.5),(16.5,76.5),(21,76.5),(26,75.5)],'#f2b632',7)
    # Le grand pan s'arrête avant le bout du bec : c'est ce qui fait lire un f.
    pan=[(47,66.5),(51.5,65.8),(57,67),(62.5,68.3),(67.5,67),(70,67.2),(75,73),(71.5,79.3),(69.3,81.2),(63,82),(56,79.5),(51.5,77),(47,76)]
    b+=trait(pan,Y)
    b+=f'<path d="{cr_path([(58.2,67.4),(61.6,68.2),(60.6,81.2),(57,79.8)])}" fill="#f2a52b"/>'
    b+=F([(24,67),(34,69),(43,66.5),(43.5,75),(34,77.5),(24.5,75.5)],Y,INK,253)
    b+=F([(40.5,64),(47.5,63.5),(51,66.5),(50.5,75.5),(47,79),(41.5,78),(39.5,71)],Y,INK,254)
    return f'<g transform="translate(4 0)">{b}</g>'
if __name__=='__main__':
    for n,f in [('floydbook',cravate),('piste-debout',debout)]: (OUT/f'{n}.svg').write_text(tuile('#8fcdf2',f()),encoding='utf-8')
