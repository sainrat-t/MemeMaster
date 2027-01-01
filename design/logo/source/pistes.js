window.PISTES={};
// La cassette : deux lignes, les deux « a » de arena sont les bobines
PISTES.cassette=(o={})=>{ const W=3000,H=1900,cx=W/2; const cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
 // arche : le haut bombe, le bas aussi, un peu de perspective vers le centre
 const arc=(x,y)=>{const u=(x-cx)/1150;const dy=(1-u*u)*(-86);const z=1+.10*(1-u*u);const yc=1250;return [cx+(x-cx)*(1), yc+((y-dy)-yc)/z]};
 const inv=arc; const k1=2.02,k2=2.12,yf=950,ya=1462;
 const w1=largeur('film',k1,12),w2=largeur('arena',k2,12);
 const film=masque(W,H,q=>mot(q,'film',cx-w1/2-10,yf,k1,12),inv), ar=masque(W,H,q=>mot(q,'arena',cx-w2/2,ya,k2,12),inv);
 const xi=cx-w1/2-10+(158+12)*k1+44*k1, dot=masque(W,H,q=>{q.fillStyle='#fff';const X=xi,Y=yf-268*k1;for(const [a,b,r] of [[-30,-8,25],[4,-32,29],[34,-4,26],[6,16,27],[-20,18,20]]){q.beginPath();q.arc(X+a*k1*1.02,Y+b*k1*1.02,r*k1*1.06,0,7);q.fill()}},inv);
 const tout=union(union(film.m,ar.m),dot.m); const E=o.E??62;
 const tr=tranche(tout,W,H,0,E), bord=fermer(tr,W,H,36,46);
 aplat(c,tranche(bord,W,H,0,26),W,H,'#1b120d','#1b120d',0,1,.28);
 aplat(c,bord,W,H,'#3b261c','#24150f',300,1550);
 aplat(c,tranche(film.m,W,H,0,E),W,H,'#c98d52','#a8623a',300,950); aplat(c,tranche(dot.m,W,H,0,30),W,H,'#d98c1c','#c9741a',200,500);
 aplat(c,tranche(ar.m,W,H,0,E),W,H,'#b0471f','#8a2a1e',900,1500);
 const cf=tache(film.m,W,H,0),ca=ar.m;
 // liseré sombre sous chaque face pour séparer face et tranche
 aplat(c,cf,W,H,'#3b261c','#3b261c',0,1);
 bombe(c,film.m,W,H,{R:62,haut:'#fffdf4',bas:'#f6e3b8',ombre:'#d59a5e',y0:yf-620,y1:yf-40,fo:.8});
 bombe(c,ar.m,W,H,{R:66,haut:'#ffdf5e',bas:'#f79a1c',ombre:'#d2561a',clair:'#fff3b8',y0:ya-440,y1:ya-60});
 bombe(c,dot.m,W,H,{R:60,haut:'#ffe98f',bas:'#ffc02e',ombre:'#e08a1a',y0:yf-660,y1:yf-420});
 // bobines
 const fwd=(X,Y)=>{ let y=Y; for(let i=0;i<40;i++){ const [,v]=arc(X,y); y+= (Y-v); } return [X,y]; };
 ar.info.trous.forEach(([X,Y],n)=>{ const [x,y]=fwd(X,Y); bobine(c,x,y,64*k2,n?.35:0); });
 return cv; };
window.bobine=(c,x,y,r,rot=0)=>{ c.save();c.translate(x,y); const D=(rr,f)=>{c.beginPath();c.arc(0,0,rr,0,7);c.fillStyle=f;c.fill()};
 D(r*1.0,'#8f3a16'); c.save();c.translate(0,r*.05);D(r*.93,'#2a1a14');c.restore(); const g=c.createLinearGradient(0,-r*.7,0,r*.7);g.addColorStop(0,'#fffdf4');g.addColorStop(1,'#ead3a4');
 c.save();c.translate(0,r*.09);D(r*.70,'#120a07');c.restore(); D(r*.70,g); D(r*.44,'#2a1a14'); c.rotate(rot); c.fillStyle='#f6e6c2'; for(let i=0;i<6;i++){c.save();c.rotate(i*Math.PI/3);c.beginPath();c.roundRect(-r*.085,-r*.50,r*.17,r*.24,r*.05);c.fill();c.restore()} c.rotate(-rot);
 c.strokeStyle='rgba(255,255,255,.95)';c.lineWidth=r*.07;c.lineCap='round';c.beginPath();c.arc(0,0,r*.58,-2.5,-1.5);c.stroke(); c.restore(); };

// L'enseigne : le fronton du cinéma du village, ampoules allumées, nom sur une ligne
PISTES.enseigne=()=>{ const W=3000,H=1440,cx=W/2,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
 const x0=330,x1=W-330,y1=1230,yh=560,sommet=130; const fronton=(d)=>{const p=new Path2D();p.moveTo(x0+d,y1-60);p.lineTo(x0+d,yh+40);p.quadraticCurveTo(x0+d,yh+d*.9,x0+90,yh+d*.9);p.lineTo(860-d*.2,yh+d*.9);p.bezierCurveTo(960,yh+d*.9,1000,sommet+d,cx,sommet+d);p.bezierCurveTo(W-1000,sommet+d,W-960,yh+d*.9,W-860+d*.2,yh+d*.9);p.lineTo(x1-90,yh+d*.9);p.quadraticCurveTo(x1-d,yh+d*.9,x1-d,yh+40);p.lineTo(x1-d,y1-60);p.quadraticCurveTo(x1-d,y1-d*.9,x1-60-d*.3,y1-d*.9);p.lineTo(x0+60+d*.3,y1-d*.9);p.quadraticCurveTo(x0+d,y1-d*.9,x0+d,y1-60);p.closePath();return p};
 const m=d=>masque(W,H,q=>{q.fillStyle='#fff';q.fill(fronton(d))}).m, f0=m(0), tr=tranche(f0,W,H,0,58),b=tache(tr,W,H,30);
 aplat(c,tranche(b,W,H,0,24),W,H,'#1b120d',null,0,1,.28);aplat(c,b,W,H,'#3b261c','#24150f',100,1300);aplat(c,tr,W,H,'#9a5a30','#6b3a1f',400,1350);
 bombe(c,f0,W,H,{R:40,haut:'#f2c98a',bas:'#d89a55',ombre:'#9a5a30',y0:130,y1:1290,fo:.7,sp:.5});
 const f1=m(96),f2=m(108); aplat(c,f1,W,H,'#3b261c',null,0,1); aplat(c,f2,W,H,'#2a6a66','#143b39',300,1250);
 // lueur du panneau
 c.save();c.clip(fronton(108));let g=c.createRadialGradient(cx,900,100,cx,900,1300);g.addColorStop(0,'rgba(255,214,120,.42)');g.addColorStop(1,'rgba(255,214,120,0)');c.fillStyle=g;c.fillRect(0,0,W,H);c.strokeStyle='rgba(0,0,0,.28)';c.lineWidth=46;c.translate(0,14);c.stroke(fronton(108));c.restore();
 // ampoules le long du cadre
 const pt=document.createElementNS('http://www.w3.org/2000/svg','path');const D=52;pt.setAttribute('d',`M${x0+D},${y1-60} L${x0+D},${yh+110} Q${x0+D},${yh+D} ${x0+110},${yh+D} L${850},${yh+D} C960,${yh+D} 1000,${sommet+D} ${cx},${sommet+D} C${W-1000},${sommet+D} ${W-960},${yh+D} ${W-850},${yh+D} L${x1-110},${yh+D} Q${x1-D},${yh+D} ${x1-D},${yh+110} L${x1-D},${y1-60} Q${x1-D},${y1-D} ${x1-110},${y1-D} L${x0+110},${y1-D} Q${x0+D},${y1-D} ${x0+D},${y1-60}`);
 const Lg=pt.getTotalLength(),n=Math.round(Lg/122); for(let i=0;i<n;i++){const q=pt.getPointAtLength(i*Lg/n);let h=c.createRadialGradient(q.x,q.y,10,q.x,q.y,74);h.addColorStop(0,'rgba(255,224,130,.85)');h.addColorStop(1,'rgba(255,200,90,0)');c.fillStyle=h;c.beginPath();c.arc(q.x,q.y,74,0,7);c.fill();c.fillStyle='#7a451f';c.beginPath();c.arc(q.x,q.y+5,30,0,7);c.fill();h=c.createRadialGradient(q.x-7,q.y-9,2,q.x,q.y,26);h.addColorStop(0,'#ffffff');h.addColorStop(.5,'#fff3c0');h.addColorStop(1,'#ffcf52');c.fillStyle=h;c.beginPath();c.arc(q.x,q.y,25,0,7);c.fill()}
 // bobine au fronton
 bobine(c,cx,480,215,.2);
 const k=1.5,w=largeur('filmarena',k,12),x=cx-w/2,y=1170; const t=masque(W,H,q=>mot(q,'filmarena',x,y,k,12,true)); const X=x+(158+12)*k+44*k,Y=y-262*k; const pop=masque(W,H,q=>{q.fillStyle='#fff';q.beginPath();q.arc(X,Y,46*k,0,7);q.fill()});
 const tt=union(t.m,pop.m),e=tranche(tt,W,H,0,48);aplat(c,tranche(fermer(e,W,H,32,44),W,H,0,12),W,H,'#1f120c',null,0,1);aplat(c,e,W,H,'#d9812a','#a8481d',750,1180);
 bombe(c,t.m,W,H,{R:40,haut:'#fffef6',bas:'#ffe3a0',ombre:'#e0a050',y0:760,y1:1160,fo:.75});bombe(c,pop.m,W,H,{R:46,haut:'#ff9d7a',bas:'#f0452f',ombre:'#a3231c',y0:Y-60,y1:Y+60});
 return cv; };
// La mascotte : Boby s'appuie sur le nom
// Cornet de pop-corn : grains éclatés irréguliers (jamais de pétales autour d'un cœur), en tas au sommet du « i »
const GRAINS=[[[-15,9,15],[13,11,14],[-19,-8,16],[17,-9,17],[-3,-18,18],[2,2,15]],[[-13,12,13],[15,8,16],[-17,-6,18],[7,-17,17],[20,-7,11],[-2,3,13]],[[16,10,13],[-14,9,16],[-10,-13,18],[14,-10,18],[2,16,11],[4,0,14]]];
GRAINS.push([[-8,20,13],[-24,6,14],[20,14,13],[-20,-12,17],[-4,-24,15],[17,-17,18],[27,-2,11],[3,3,14],[-9,-3,11]]);
let TAS;const TASSES={solo:[[0,-280,-.12,3,1.62]],bouquet:[[-29,-262,-.3,0,1.12],[30,-264,.5,1,1.1],[1,-306,.2,2,1.18]],cornet:[[-46,-214,-.3,0,.95],[47,-215,.4,1,.95],[-25,-262,.9,2,1],[30,-264,-.5,0,1.02],[1,-218,.15,1,1.12],[2,-307,.5,2,.98]]};
const surGrain=(q,x,y,k,f)=>TAS.forEach(([a,b,r,n,s],i)=>{q.save();q.translate(x+a*k,y+b*k);q.rotate(r);q.scale(k*s,k*s);f(GRAINS[n],r,i);q.restore()});
window.popMasque=(q,x,y,k)=>{q.fillStyle='#fff';surGrain(q,x,y,k,g=>{for(const [a,b,r] of g){q.beginPath();q.arc(a,b,r,0,7);q.fill()}})};
window.popcorn=(c,x,y,k)=>surGrain(c,x,y,k,(g,rot)=>{ const rond=(l,d)=>{c.beginPath();for(const [a,b,r] of l){c.moveTo(a+r+d,b);c.arc(a,b,r+d,0,7)}c.fill()}; c.fillStyle='#4a2413';rond(g,4.2);
  const co=Math.cos(-rot),si=Math.sin(-rot),lx=-.38*co+.8*si*1,ly=-.38*si-.8*co; // lumière en haut à gauche, quel que soit l'angle du grain
  g.forEach(([a,b,r],i)=>{ if(i){c.fillStyle='rgba(206,122,26,.85)';c.save();c.beginPath();for(const [e,f,s] of g){c.moveTo(e+s,f);c.arc(e,f,s,0,7)}c.clip();rond([[a,b,r]],2);c.restore()} const h=c.createRadialGradient(a+lx*r*.5,b+ly*r*.5,r*.1,a+lx*r*.25,b+ly*r*.25,r*1.35);h.addColorStop(0,'#ffffff');h.addColorStop(.5,'#fff9e4');h.addColorStop(.78,'#ffe08a');h.addColorStop(1,'#f4a92f');c.fillStyle=h;rond([[a,b,r]],0); }); });
// Grain soufflé modelé en volume : sphères [x, y, z, r] fondues, plis dorés, éclat de coque ambré (5e valeur = coque)
const SOUFFLES={
 papillon:[[-35,-19,0,33],[33,-26,4,36],[-6,-52,-5,27],[41,17,-6,21],[-38,22,-6,20],[4,25,8,26],[-63,-31,-12,16],[62,-45,-10,17],[24,-63,-8,17],[26,40,-8,14],[1,0,15,17,1],[-20,8,8,14,1]],
 nuage:[[-34,-24,0,32],[8,-46,2,34],[44,-16,0,30],[-50,4,-10,20],[27,-56,-12,18],[-22,-56,-12,18],[61,2,-12,16],[-20,22,4,25],[27,24,2,24],[4,44,-6,17],[6,2,13,19,1],[-5,33,8,13,1]]};
window.grain=(l,k,rot=0)=>{ const R=96,N=Math.ceil(2*R*k),o=document.createElement('canvas');o.width=o.height=N;const q=o.getContext('2d'),im=q.createImageData(N,N),H=new Float32Array(N*N).fill(-99),F=new Float32Array(N*N),A=new Float32Array(N*N),co=Math.cos(rot),si=Math.sin(rot); const S=l.map(([x,y,z,r,c])=>[x*co-y*si,x*si+y*co,z,r,c]);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i/k-R,y=j/k-R;let m=-99,s=-99,am=-99;for(const [a,b,z,r,c] of S){const d=r*r-(x-a)**2-(y-b)**2;if(d<=0)continue;const h=z+Math.sqrt(d)+(c?0:1.1*Math.sin(x*.21+a)*Math.sin(y*.19+b));if(c)am=Math.max(am,h);if(h>m){s=m;m=h}else if(h>s)s=h}const n=j*N+i;if(m<-90)continue;const g=5,t=Math.max(0,1-(m-s)/g);H[n]=m+t*t*g*.25;F[n]=s<-90?0:Math.exp(-(m-s)/4.2);A[n]=am>=m-.01?1:0}
 const L=[-.42,-.70,.58],V=(h,d)=>h<-90?d:h; for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const n=j*N+i,h=H[n];if(h<-90)continue;let nx=-(V(H[n+1],h)-V(H[n-1],h))*k/2,ny=-(V(H[n+N],h)-V(H[n-N],h))*k/2,e=Math.hypot(nx,ny,1),d=(nx*L[0]+ny*L[1]+L[2])/e; let c=A[n]?mix(hex('#8a3f0e'),hex('#f0962a'),sst(-.1,.9,d)):mix(hex('#ef9a25'),hex('#ffe08a'),sst(-.45,.30,d)); if(!A[n]){c=mix(c,hex('#fff7dc'),sst(.12,.62,d));c=mix(c,[255,255,255],sst(.72,.93,d));c=mix(c,hex('#c9650f'),F[n]*.9)} else c=mix(c,hex('#ffd98a'),sst(.86,.96,d)); im.data[n*4]=c[0];im.data[n*4+1]=c[1];im.data[n*4+2]=c[2];im.data[n*4+3]=255}
 q.putImageData(im,0,0); return o; };
const POINT={x:7,y:-291,rot:-.12,s:1.02};
window.popMasque=(q,x,y,k)=>{q.save();q.translate(x+POINT.x*k,y+POINT.y*k);q.rotate(POINT.rot);q.scale(k*POINT.s,k*POINT.s);q.fillStyle='#fff';for(const [a,b,,r,c] of FORME){q.beginPath();q.arc(a,b,r,0,7);q.fill()}q.restore()};
let FORME=SOUFFLES.papillon;
window.popcorn=(c,x,y,k)=>{ const W=c.canvas.width,H=c.canvas.height,z=k*POINT.s,g=grain(FORME,z*2,POINT.rot),o=document.createElement('canvas');o.width=W;o.height=H;const q=o.getContext('2d');q.imageSmoothingQuality='high';popMasque(q,x,y,k);q.globalCompositeOperation='source-in';q.drawImage(g,x+POINT.x*k-96*z,y+POINT.y*k-96*z,192*z,192*z);c.drawImage(o,0,0); };
// Logo filmisland : la tête de Boby tient lieu de point au second « i », entre les deux « l » ; ses doigts s'accrochent devant.
const NOM='filmisland', POSE={tete:{x:768,s:.95,dy:6},mains:[],points:[1],bouille:'S'};
PISTES.boby=async(seul=false,forme='papillon',couche='',o={})=>{ FORME=SOUFFLES[forme]; o={...POSE,...o}; const W=3000,H=2050,cx=W/2,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');c.imageSmoothingQuality='high';
 const im=await img('/'+o.bouille+'-tete.png'),dg=await img('/doigts.png'); const y=1700,k=1.42,w=largeur(NOM,k,12),x=cx-w/2, arc=X=>150*((X-cx)/(W/2))**2;
 const inv=(X,Y)=>[X,Y-arc(X)], t=masque(W,H,q=>mot(q,NOM,x,y,k,12,true),inv); const PK=k,pts=o.points.map(n=>{const X=x+largeur(NOM.slice(0,n),k,12)+12*k+44*k;return [X,y+arc(X)]}),pop=masque(W,H,q=>pts.forEach(([X,Y])=>popMasque(q,X,Y,PK)));
 const tx=x+o.tete.x*k,ty=y-206*k+arc(tx)+o.tete.dy, tete=q=>{if(seul)return;q.save();q.beginPath();q.rect(0,0,W,ty+70);q.clip();q.translate(tx,ty);q.scale(o.tete.s,o.tete.s);q.imageSmoothingQuality='high';q.drawImage(im,-1391,-2249);q.restore()};
 const main=(q,m)=>{const X=x+m.x*k,p=2*150*(X-cx)/(W/2)**2,z=360*m.s;q.save();q.translate(X,y+m.y*k+arc(X));q.rotate(Math.atan(p)+(m.r||0));q.imageSmoothingQuality='high';q.drawImage(dg,-z/2,-z/2,z,z);q.restore()}, mains=q=>{if(!seul)o.mains.forEach(m=>main(q,m))};
 const mt=masque(W,H,tete).m, md=masque(W,H,mains).m;
 if(couche==='corps'){ const e0=tranche(t.m,W,H,0,56),f=fermer(union(e0,mt),W,H,30,62),nu=fermer(e0,W,H,34,40); let g=W,dr=0;for(let i=0;i<mt.length;i++)if(mt[i]>127){g=Math.min(g,i%W);dr=Math.max(dr,i%W)} for(let i=0;i<f.length;i++)if(i%W<g-30||i%W>dr+30||nu[i]&&i<W*(ty-60|0))f[i]=0; aplat(c,union(f,tache(mt,W,H,30)),W,H,'#3b261c','#24150f',300,1750); c.clearRect(0,ty+70,W,H); tete(c); return cv; }
 const e=tranche(t.m,W,H,0,56),bt=union(union(fermer(e,W,H,34,40),tache(pop.m,W,H,34)),tache(md,W,H,26));
 if(couche!=='pattes'){ const b=couche==='nom'?bt:union(bt,fermer(union(e,mt),W,H,30,62)); aplat(c,tranche(b,W,H,0,24),W,H,'#1b120d',null,0,1,.28); aplat(c,b,W,H,'#3b261c','#24150f',300,1750); if(couche!=='nom')tete(c);
  aplat(c,couche==='nom'?b:bt,W,H,'#3b261c','#24150f',300,1750); aplat(c,e,W,H,'#c8412c','#7d1d22',1250,1780); bombe(c,t.m,W,H,{R:44,haut:'#fffef6',bas:'#ffe9b8',ombre:'#dd9a62',y0:1250,y1:1690,fo:.75});
  aplat(c,tache(pop.m,W,H,17),W,H,'#2b1a12',null,0,1); pts.forEach(([X,Y])=>popcorn(c,X,Y,PK)); }
 if(!seul&&o.mains.length&&couche!=='nom'){ const d=document.createElement('canvas');d.width=W;d.height=H;const q=d.getContext('2d');aplat(q,t.m,W,H,'#fff',null,0,1);q.globalCompositeOperation='source-in';const v=document.createElement('canvas');v.width=W;v.height=H;const u=v.getContext('2d');u.filter='blur(14px)';aplat(u,tranche(md,W,H,6,40),W,H,'#5a1c10',null,0,1,.6);q.drawImage(v,0,0);c.drawImage(d,0,0); aplat(c,tache(md,W,H,14),W,H,'#2b1a12',null,0,1); mains(c); }
 return cv; };
window.surFond=async(f,l,fond='#7fc4d6')=>{const i=new Image();i.src=f;await i.decode();const h=l*i.height/i.width,c=document.createElement('canvas');c.width=l;c.height=h;const q=c.getContext('2d');q.fillStyle=fond;q.fillRect(0,0,l,h);q.imageSmoothingQuality='high';q.drawImage(i,0,0,l,h);return c};

const img=async f=>{const i=new Image();i.src=f;await i.decode();return i};
window.affiche=async(W=2160,H=3840,{logo='cassette',sansLogo=false}={})=>{ const P='s'; const o=document.createElement('canvas');o.width=W;o.height=H;const q=o.getContext('2d'),u=W/1080;q.imageSmoothingQuality='high'; const rad=(x,y,r0,r1,st,op='source-over')=>{q.save();q.globalCompositeOperation=op;const g=q.createRadialGradient(x*u,y*u,r0*u,x*u,y*u,r1*u);st.forEach(([a,b])=>g.addColorStop(a,b));q.fillStyle=g;q.fillRect(0,0,W,H);q.restore()};
 const lin=(y0,y1,st,op)=>{q.save();q.globalCompositeOperation=op;const g=q.createLinearGradient(0,y0*u,0,y1*u);st.forEach(([a,b])=>g.addColorStop(a,b));q.fillStyle=g;q.fillRect(0,0,W,H);q.restore()};
 // décor : le cinéma du village au crépuscule, étalonné plus profond
 const f=await img('/fv0.jpg'); const l=W,h=l*f.height/f.width; q.filter=`blur(${1.5*u}px) saturate(1.2) contrast(1.08)`;q.drawImage(f,0,0,l,h);q.filter='none';
 lin(0,1920,[[0,'#4a3a9c'],[.27,'#a4559f'],[.42,'#ffa583'],[1,'#ffe2b0']],'multiply'); lin(1000,1920,[[0,'rgba(60,20,70,0)'],[1,'rgba(50,16,60,.72)']],'multiply'); lin(0,500,[[0,'rgba(40,26,110,.55)'],[1,'rgba(40,26,110,0)']],'source-over');
 rad(540,745,0,330,[[0,'rgba(255,190,90,.55)'],[1,'rgba(255,150,70,0)']],'color-dodge'); rad(540,900,0,900,[[0,'rgba(255,190,110,.22)'],[1,'rgba(255,150,70,0)']],'screen');
 // soleil derrière le groupe et rayons
 rad(540,1260,0,900,[[0,'rgba(255,206,110,.8)'],[.35,'rgba(255,150,80,.32)'],[1,'rgba(255,120,80,0)']],'screen');
 q.save();q.globalCompositeOperation='screen';q.translate(540*u,1420*u);for(let i=1;i<25;i++){const a=-Math.PI+(i+.5)*Math.PI/26+((i*37)%7-3)*.012,w=.026+((i*13)%5)*.006,R=1900*u;const g=q.createRadialGradient(0,0,100*u,0,0,R);g.addColorStop(0,'rgba(255,214,130,.24)');g.addColorStop(1,'rgba(255,190,120,0)');q.fillStyle=g;q.beginPath();q.moveTo(0,0);q.lineTo(Math.cos(a-w)*R,Math.sin(a-w)*R);q.lineTo(Math.cos(a+w)*R,Math.sin(a+w)*R);q.fill()}q.restore();
 const C=async(n,{ombre=0,flou=0,filtre='',teinte}={})=>{let i=await img('/'+P+'_'+n+'.png');if(teinte){const t=document.createElement('canvas');t.width=i.width;t.height=i.height;const k=t.getContext('2d');k.drawImage(i,0,0);k.globalCompositeOperation='source-atop';k.globalAlpha=.8;const m=document.createElement('canvas');m.width=i.width;m.height=i.height;const j=m.getContext('2d');j.drawImage(i,0,0);j.globalCompositeOperation='multiply';j.fillStyle=teinte;j.fillRect(0,0,m.width,m.height);k.drawImage(m,0,0);i=t}q.save();if(ombre){q.shadowColor=`rgba(60,18,40,${ombre})`;q.shadowBlur=46*u;q.shadowOffsetY=18*u}if(flou||filtre)q.filter=(flou?`blur(${flou*u}px) `:'')+filtre;q.drawImage(i,0,0,W,H);q.restore()};
 await C(sansLogo?'rubanlong':'ruban',{ombre:.35}); await C('k7a',{ombre:.4}); await C('fond',{ombre:.4,filtre:'brightness(.94)'}); rad(540,1180,0,520,[[0,'rgba(255,190,90,.38)'],[1,'rgba(255,160,80,0)']],'screen');
 await C('heros',{ombre:.5}); await C('mallette',{ombre:.55,filtre:'saturate(1.35) brightness(1.06)',teinte:'#ffa93c'});
 // lumière qui jaillit de la mallette
 rad(535,1600,0,400,[[0,'rgba(255,246,200,1)'],[.18,'rgba(255,214,110,.8)'],[.5,'rgba(255,160,50,.3)'],[1,'rgba(255,150,50,0)']],'screen');
 await C('pop',{ombre:.3}); await C('k7b',{ombre:.55});
 // étincelles
 let s=11;const al=()=>(s=(s*16807)%2147483647)/2147483647; q.save();q.globalCompositeOperation='screen';for(let i=0;i<130;i++){const a=-Math.PI*al(),d=(120+al()*1250),x=540+Math.cos(a)*d*.62,y=1560+Math.sin(a)*d,r=(1.5+al()*al()*7);const g=q.createRadialGradient(x*u,y*u,0,x*u,y*u,r*3*u);g.addColorStop(0,'rgba(255,250,220,.95)');g.addColorStop(.3,'rgba(255,214,110,.6)');g.addColorStop(1,'rgba(255,190,80,0)');q.fillStyle=g;q.fillRect((x-r*3)*u,(y-r*3)*u,r*6*u,r*6*u)}
 q.fillStyle='#fffbe6';for(const [x,y,r] of [[250,820,34],[800,905,26],[905,650,30],[140,1330,24],[700,1500,30],[395,1475,26]]){q.beginPath();for(let k=0;k<8;k++){const a=k*Math.PI/4,R=k%2?r*.16:r;q.lineTo((x+Math.cos(a)*R)*u,(y+Math.sin(a)*R)*u)}q.fill()}q.restore();
 rad(540,900,700,1350,[[0,'rgba(40,10,50,0)'],[1,'rgba(40,10,50,.55)']],'multiply'); lin(1700,1920,[[0,'rgba(50,14,40,0)'],[1,'rgba(50,14,40,.5)']],'multiply');
 if(!sansLogo){ const g=await img('/'+logo+'.png'),lw=(logo==='cassette'?960:logo==='boby'?1070:1040),lh=lw*g.height/g.width; rad(540,330,0,620,[[0,'rgba(50,18,80,.45)'],[1,'rgba(50,18,80,0)']]); q.save();q.shadowColor='rgba(30,8,30,.55)';q.shadowBlur=50*u;q.shadowOffsetY=22*u;q.drawImage(g,(1080-lw)/2*u,(logo==='cassette'?34:logo==='boby'?-70:50)*u,lw*u,lh*u);q.restore(); }
 return o; };
window.paysage=async(W=1920,H=1080,{logo='cassette',sansLogo=false}={})=>{ const P='l'; const o=document.createElement('canvas');o.width=W;o.height=H;const q=o.getContext('2d'),u=W/1920;q.imageSmoothingQuality='high'; const rad=(x,y,r0,r1,st,op='source-over')=>{q.save();q.globalCompositeOperation=op;const g=q.createRadialGradient(x*u,y*u,r0*u,x*u,y*u,r1*u);st.forEach(([a,b])=>g.addColorStop(a,b));q.fillStyle=g;q.fillRect(0,0,W,H);q.restore()};
 const lin=(y0,y1,st,op)=>{q.save();q.globalCompositeOperation=op;const g=q.createLinearGradient(0,y0*u,0,y1*u);st.forEach(([a,b])=>g.addColorStop(a,b));q.fillStyle=g;q.fillRect(0,0,W,H);q.restore()};
 // décor : le cinéma du village au crépuscule, étalonné plus profond
 const f=await img('/fl0.jpg'); const l=W*1.0,h=l*f.height/f.width; q.filter=`blur(${1.5*u}px) saturate(1.2) contrast(1.08)`;q.drawImage(f,0,(H-h)/2,l,h);q.filter='none';
 lin(0,1080,[[0,'#4a3a9c'],[.27,'#a4559f'],[.42,'#ffa583'],[1,'#ffe2b0']],'multiply'); lin(640,1080,[[0,'rgba(60,20,70,0)'],[1,'rgba(50,16,60,.72)']],'multiply'); lin(0,330,[[0,'rgba(40,26,110,.55)'],[1,'rgba(40,26,110,0)']],'source-over');
 rad(1306,330,0,260,[[0,'rgba(255,190,90,.55)'],[1,'rgba(255,150,70,0)']],'color-dodge'); rad(1306,430,0,800,[[0,'rgba(255,190,110,.22)'],[1,'rgba(255,150,70,0)']],'screen');
 // soleil derrière le groupe et rayons
 rad(1306,700,0,900,[[0,'rgba(255,206,110,.8)'],[.35,'rgba(255,150,80,.32)'],[1,'rgba(255,120,80,0)']],'screen');
 q.save();q.globalCompositeOperation='screen';q.translate(1306*u,860*u);for(let i=1;i<25;i++){const a=-Math.PI+(i+.5)*Math.PI/26+((i*37)%7-3)*.012,w=.026+((i*13)%5)*.006,R=1900*u;const g=q.createRadialGradient(0,0,100*u,0,0,R);g.addColorStop(0,'rgba(255,214,130,.24)');g.addColorStop(1,'rgba(255,190,120,0)');q.fillStyle=g;q.beginPath();q.moveTo(0,0);q.lineTo(Math.cos(a-w)*R,Math.sin(a-w)*R);q.lineTo(Math.cos(a+w)*R,Math.sin(a+w)*R);q.fill()}q.restore();
 const C=async(n,{ombre=0,flou=0,filtre='',teinte}={})=>{let i=await img('/'+P+'_'+n+'.png');if(teinte){const t=document.createElement('canvas');t.width=i.width;t.height=i.height;const k=t.getContext('2d');k.drawImage(i,0,0);k.globalCompositeOperation='source-atop';k.globalAlpha=.8;const m=document.createElement('canvas');m.width=i.width;m.height=i.height;const j=m.getContext('2d');j.drawImage(i,0,0);j.globalCompositeOperation='multiply';j.fillStyle=teinte;j.fillRect(0,0,m.width,m.height);k.drawImage(m,0,0);i=t}q.save();if(ombre){q.shadowColor=`rgba(60,18,40,${ombre})`;q.shadowBlur=46*u;q.shadowOffsetY=18*u}if(flou||filtre)q.filter=(flou?`blur(${flou*u}px) `:'')+filtre;q.drawImage(i,0,0,W,H);q.restore()};
 await C('ruban',{ombre:.35}); await C('k7a',{ombre:.4}); await C('fond',{ombre:.4,filtre:'brightness(.94)'}); rad(1306,700,0,480,[[0,'rgba(255,190,90,.38)'],[1,'rgba(255,160,80,0)']],'screen');
 await C('heros',{ombre:.5}); await C('mallette',{ombre:.55,filtre:'saturate(1.35) brightness(1.06)',teinte:'#ffa93c'});
 // lumière qui jaillit de la mallette
 rad(1420,965,0,250,[[0,'rgba(255,246,200,1)'],[.18,'rgba(255,214,110,.8)'],[.5,'rgba(255,160,50,.3)'],[1,'rgba(255,150,50,0)']],'screen');
 await C('pop',{ombre:.3}); await C('k7b',{ombre:.55});
 // étincelles
 let s=11;const al=()=>(s=(s*16807)%2147483647)/2147483647; q.save();q.globalCompositeOperation='screen';for(let i=0;i<130;i++){const a=-Math.PI*al(),d=(120+al()*1250),x=1306+Math.cos(a)*d*.8,y=920+Math.sin(a)*d*.8,r=(1.5+al()*al()*7);const g=q.createRadialGradient(x*u,y*u,0,x*u,y*u,r*3*u);g.addColorStop(0,'rgba(255,250,220,.95)');g.addColorStop(.3,'rgba(255,214,110,.6)');g.addColorStop(1,'rgba(255,190,80,0)');q.fillStyle=g;q.fillRect((x-r*3)*u,(y-r*3)*u,r*6*u,r*6*u)}
 q.fillStyle='#fffbe6';for(const [x,y,r] of [[1010,330,28],[1640,300,24],[1180,860,22],[1430,880,24]]){q.beginPath();for(let k=0;k<8;k++){const a=k*Math.PI/4,R=k%2?r*.16:r;q.lineTo((x+Math.cos(a)*R)*u,(y+Math.sin(a)*R)*u)}q.fill()}q.restore();
 rad(960,520,700,1250,[[0,'rgba(40,10,50,0)'],[1,'rgba(40,10,50,.55)']],'multiply'); lin(960,1080,[[0,'rgba(50,14,40,0)'],[1,'rgba(50,14,40,.5)']],'multiply');
 if(!sansLogo){ const g=await img('/'+logo+'.png'),lw=930,lh=lw*g.height/g.width; rad(480,430,0,700,[[0,'rgba(50,18,80,.6)'],[1,'rgba(50,18,80,0)']]); q.save();q.shadowColor='rgba(30,8,30,.55)';q.shadowBlur=50*u;q.shadowOffsetY=22*u;q.drawImage(g,15*u,(540-lh/2-10)*u,lw*u,lh*u);q.restore(); }
 return o; };
window.icone=async(n,ech=1)=>{const S=1024,o=document.createElement('canvas');o.width=o.height=S;const q=o.getContext('2d');q.imageSmoothingQuality='high';const F={boby:['#5ed0c4','#1d6f78'],cassette:['#7a55d8','#33206e'],enseigne:['#2f7c74','#123c3a']}[n];const g=q.createRadialGradient(512,430,60,512,512,760);g.addColorStop(0,F[0]);g.addColorStop(1,F[1]);q.fillStyle=g;q.fillRect(0,0,S,S);
 q.save();q.translate(512,600);q.fillStyle='rgba(255,255,255,.12)';for(let i=0;i<14;i++){q.rotate(Math.PI/7);q.beginPath();q.moveTo(0,0);q.lineTo(-100,-1100);q.lineTo(100,-1100);q.fill()}q.restore();
 if(n==='boby'){const i=await img('/s_bobyIcone.png');q.shadowColor='rgba(10,40,50,.55)';q.shadowBlur=50;q.shadowOffsetY=20;q.drawImage(i,512+(-150-512)*ech,512+(-205-512)*ech+(ech<1?70:0),1290*ech,1290*ech);}
 if(n==='cassette'){const W=S,H=S,k=3.15,x=512-123*k,y=512+103*k-34;const t=masque(W,H,c=>mot(c,'a',x,y,k)),e=tranche(t.m,W,H,0,74),b=tache(e,W,H,40);aplat(q,tranche(b,W,H,0,26),W,H,'#120a24',null,0,1,.4);aplat(q,b,W,H,'#3b261c','#24150f',200,900);aplat(q,e,W,H,'#b0471f','#8a2a1e',500,900);bombe(q,t.m,W,H,{R:84,haut:'#ffdf5e',bas:'#f79a1c',ombre:'#d2561a',clair:'#fff3b8',y0:160,y1:800});bobine(q,x+110*k,y-103*k,68*k,.1)}
 if(n==='enseigne'){const D=(r,f)=>{q.beginPath();q.arc(512,512,r,0,7);q.fillStyle=f;q.fill()};q.save();q.translate(0,26);D(440,'rgba(10,20,20,.45)');q.restore();D(440,'#2b1a12');D(415,'#e2a35c');D(330,'#3b261c');D(318,'#1d5552');for(let i=0;i<20;i++){const a=i*Math.PI/10,x=512+372*Math.cos(a),y=512+372*Math.sin(a);let h=q.createRadialGradient(x,y,6,x,y,64);h.addColorStop(0,'rgba(255,224,130,.9)');h.addColorStop(1,'rgba(255,200,90,0)');q.fillStyle=h;q.beginPath();q.arc(x,y,64,0,7);q.fill();h=q.createRadialGradient(x-7,y-8,2,x,y,26);h.addColorStop(0,'#fff');h.addColorStop(.5,'#fff3c0');h.addColorStop(1,'#ffcf52');q.fillStyle=h;q.beginPath();q.arc(x,y,25,0,7);q.fill()}bobine(q,512,512,300,.2)}
 return o};
// Rogne les marges transparentes, garde 40 px d'air
// Une couche seule (corps, pattes, nom), recadrée comme le logo complet : elles se superposent au pixel près
window.couche=async(n,l)=>{const i=await img('/boby.png'),c=document.createElement('canvas');c.width=i.width;c.height=i.height;const q=c.getContext('2d');q.drawImage(i,0,0);const d=q.getImageData(0,0,c.width,c.height).data;let a=1e9,b=1e9,e=0,g=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>8){a=Math.min(a,x);e=Math.max(e,x);b=Math.min(b,y);g=Math.max(g,y)}a-=40;b-=40;const w=e-a+40,h=g-b+40,k=l/w,s=await PISTES.boby(n==='nom','papillon',n==='nom'?'':n),o=document.createElement('canvas');o.width=Math.round(w*k);o.height=Math.round(h*k);const r=o.getContext('2d');r.imageSmoothingQuality='high';r.drawImage(s,a,b,w,h,0,0,o.width,o.height);return o};
window.rogner=async(f,l)=>{const i=await img(f),c=document.createElement('canvas');c.width=i.width;c.height=i.height;const q=c.getContext('2d');q.drawImage(i,0,0);const d=q.getImageData(0,0,c.width,c.height).data;let a=1e9,b=1e9,e=0,g=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>8){a=Math.min(a,x);e=Math.max(e,x);b=Math.min(b,y);g=Math.max(g,y)}a-=40;b-=40;const w=e-a+40,h=g-b+40,k=l?l/w:1,o=document.createElement('canvas');o.width=w*k;o.height=h*k;const r=o.getContext('2d');r.imageSmoothingQuality='high';r.drawImage(c,a,b,w,h,0,0,o.width,o.height);return o};

window.bandeau=async()=>{const i=await img('/large.png'),c=document.createElement('canvas');c.width=1024;c.height=500;const q=c.getContext('2d');q.imageSmoothingQuality='high';const h=1920*500/1024;q.drawImage(i,0,(1080-h)*.62,1920,h,0,0,1024,500);return c};
