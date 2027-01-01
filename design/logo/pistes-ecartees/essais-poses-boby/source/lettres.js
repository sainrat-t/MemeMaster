// Lettrage dessiné à la main. Ligne de base y=0, hauteur d'x 206, hampes 306. Chaque lettre : ajoute (A) puis coupe (C).
const rr=(x,y,w,h,r)=>{const p=new Path2D();p.roundRect(x,y,w,h,r);return p}, P=(d)=>new Path2D(d), disc=(x,y,r)=>{const p=new Path2D();p.arc(x,y,r,0,7);return p};
window.L={
 f:{w:158,a:[P('M36,-14 V-206 C36,-276 78,-312 142,-309 C158,-308 166,-300 165,-287 L162,-252 C161,-238 152,-235 143,-235 C129,-235 122,-228 122,-212 V-14 Q122,0 108,0 H50 Q36,0 36,-14 Z'),rr(0,-206,158,70,18)],c:[]},
 i:{w:88,a:[rr(0,-206,88,206,18)],c:[]},
 c:{w:116,a:[P('M8,-206 H108 Q118,-206 117,-195 L104,-13 Q103,0 90,0 H26 Q13,0 12,-13 L-1,-195 Q-2,-206 8,-206 Z')],c:[]},
 l:{w:88,a:[rr(0,-308,88,308,18)],c:[]},
 m:{w:346,a:[rr(0,-208,346,208,[20,100,18,18])],c:[P('M88,4 V-104 a21,24 0 0 1 42,0 V4 Z'),P('M216,4 V-104 a21,24 0 0 1 42,0 V4 Z')]},
 a:{w:246,a:[disc(110,-103,110),rr(156,-206,90,206,18)],c:[],trou:[110,-103],creux:disc(108,-103,30)},
 r:{w:166,a:[rr(0,-206,90,206,18),P('M30,-206 H146 Q166,-208 166,-188 V-140 Q166,-120 146,-120 C112,-120 90,-104 90,-66 L30,-60 Z')],c:[]},
 e:{w:224,a:[disc(111,-103,111)],c:[P('M72,-122 a40,40 0 0 1 80,0 z'),P('M104,-84 H240 V-42 L214,-40 C200,-54 176,-58 150,-58 H104 a13,13 0 0 1 0,-26 z')]},
 s:{w:196,a:[rr(0,-207,192,132,66),rr(4,-131,192,132,66)],c:[P('M108,-150 H176 a10,10 0 0 1 9,6 L206,-120 H108 a13,13 0 0 1 0,-30 Z'),P('M88,-56 H20 a10,10 0 0 1 -9,-6 L-10,-86 H88 a13,13 0 0 1 0,30 Z')]},
 d:{w:246,a:[disc(110,-103,110),rr(156,-308,90,308,18)],c:[],trou:[110,-103],creux:disc(108,-103,30)},
 n:{w:222,a:[rr(0,-208,222,208,[20,104,18,18])],c:[P('M90,4 V-104 a21,24 0 0 1 42,0 V4 Z')]},
};
// Rend un mot en masque (canvas). renvoie aussi le centre des trous des « a »
window.mot=(ctx,txt,x,y,k,esp=10,creux=false)=>{const tr=[];let cx=x;for(const ch of txt){const g=L[ch];const c=document.createElement('canvas');c.width=ctx.canvas.width;c.height=ctx.canvas.height;const q=c.getContext('2d');q.setTransform(k,0,0,k,cx,y);q.fillStyle='#fff';g.a.forEach(p=>q.fill(p));q.globalCompositeOperation='destination-out';g.c.forEach(p=>q.fill(p));if(creux&&g.creux)q.fill(g.creux);ctx.drawImage(c,0,0);if(g.trou)tr.push([cx+g.trou[0]*k,y+g.trou[1]*k]);cx+=(g.w+esp)*k;}return {trous:tr,fin:cx-esp*k}};
window.largeur=(txt,k,esp=10)=>[...txt].reduce((a,c)=>a+(L[c].w+esp)*k,0)-esp*k;
