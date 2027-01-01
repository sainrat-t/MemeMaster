const PAS=57,PAR=9,ANGLE=45,DEMI=158/Math.tan(Math.PI/8);
class Component extends DCLogic {
  state={mode:'rarete',st:'IN_THEATERS',dbl:false};
  groupe(x){const m=this.state.mode;return m==='genre'?(G[x.g]?[G[x.g][2],G[x.g][0]]:['Sans genre','#b3a88e']):m==='date'?jour(x.d):[R[x.r][4],R[x.r][1]]}
  liste(st){const m=this.state.mode,rg=x=>RO.indexOf(x.r);
    return T.map((x,i)=>({x,i})).filter(o=>o.x.st===st&&(!this.state.dbl||o.x.n>1)).sort((a,b)=>(m==='genre'?this.groupe(a.x)[0].localeCompare(this.groupe(b.x)[0],'fr'):m==='date'?(a.x.d<b.x.d?1:a.x.d>b.x.d?-1:0):0)||rg(a.x)-rg(b.x)||a.x.t.localeCompare(b.x.t,'fr')||a.i-b.i)}
  bande(l){const p=[];l.forEach((o,k)=>{const [n,c]=this.groupe(o.x);const d=p[p.length-1];if(d&&d.n===n)d.b=k+1;else p.push({n,c,a:k,b:k+1})});
    return 'linear-gradient(90deg,'+p.map(z=>z.c+' '+(z.a/l.length*100).toFixed(2)+'% '+(z.b/l.length*100).toFixed(2)+'%').join(',')+')'}
  vue({x,i},k){const g=G[x.g]||['#b3a88e','#141518'],r=R[x.r],j=i+BASE;
    return {t:x.t,g:x.g,gb:g[0],gi:g[1],r:x.r,rc:r[0],rcol:r[1],rbg:r[2],rfg:r[3],holo:x.h==='prismatic'?'prisma':x.h,x:x.n>1?'×'+x.n:'',
      bi:'url('+O.planche+')',bp:(j%14)/13*100+'% '+Math.floor(j/14)/12*100+'%',aria:x.t+', '+detail(x),va:()=>this.va(k)}}
  get piste(){return document.querySelector('[data-piste]')}
  get pas(){return O.mode==='presentoir'?PAS:390}
  get crans(){return O.mode==='presentoir'?this.l.length:Math.max(1,Math.ceil(this.l.length/PAR))}
  va(k){const p=this.piste;if(p)p.scrollTo({left:k*this.pas,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
  suit(){const p=this.piste;if(!p)return;const n=this.crans,f=Math.max(0,Math.min(n-1,p.scrollLeft/this.pas)),k=Math.round(f);
    const g=document.querySelector('.reglette');if(g&&!this.tire)g.value=n>1?f/(n-1)*1000:0;
    if(O.mode==='tourniquet')this.tourne(f);
    if(k===this.k)return;this.k=k;
    if(O.mode==='presentoir'){const b=p.querySelectorAll('.t9');if(this.b)this.b.removeAttribute('data-on');this.b=b[k];if(this.b)this.b.setAttribute('data-on','');
      this.fiche(k);
      // La grande cassette attend que le doigt ralentisse : rien ne clignote pendant un long balayage
      clearTimeout(this.s);this.s=setTimeout(()=>this.sort(k,true),90)}
    else this.fiche(k)}
  fiche(k){const o=this.l[O.mode==='presentoir'?k:k*PAR],n=this.crans;if(!o)return;const g=document.querySelector('[data-ou]'),nb=document.querySelector('[data-nb]');
    txt(g,this.groupe(o.x)[0]);txt(nb,(k+1)+' sur '+n);
    if(O.mode==='presentoir'){txt(document.querySelector('[data-ti]'),o.x.t);txt(document.querySelector('[data-me]'),detail(o.x))}}
  sort(k,anime){const e=document.querySelector('[data-grande]'),o=this.l[k];if(!e||!o)return;const j=o.i+BASE,rg=Math.floor(j/14),f=Math.floor(rg/2),src=O.grandes[f];
    const pose=()=>{if(this.k!==k)return;const seule=f===O.grandes.length-1;e.style.backgroundImage='url('+src+')';e.style.backgroundSize=seule?'1400% 100%':'1400% 200%';e.style.backgroundPosition=(j%14)/13*100+'% '+(seule?0:rg%2*100)+'%';e.setAttribute('aria-label',o.x.t+', '+detail(o.x));
      if(anime){e.classList.remove('sort');void e.offsetWidth;e.classList.add('sort')}};
    const im=new Image();im.src=src;im.decode().then(pose,pose)}
  tourne(f){const c=document.querySelectorAll('.cote');c.forEach(e=>{const t=Number(e.dataset.cote)-f,a=Math.abs(t);if(a>1.95){if(e.style.visibility!=='hidden')e.style.visibility='hidden';return}
      e.style.visibility='visible';e.style.transform='translateZ('+(-DEMI).toFixed(1)+'px) rotateY('+(t*ANGLE).toFixed(2)+'deg) translateZ('+DEMI.toFixed(1)+'px)';e.lastElementChild.style.opacity=Math.min(.6,a*.42).toFixed(3)})}
  place(){this.k=undefined;this.b=null;document.querySelectorAll('.t9[data-on]').forEach(b=>b.removeAttribute('data-on'));const p=this.piste;if(!p)return;p.scrollLeft=0;this.suit();clearTimeout(this.s);if(O.mode==='presentoir')this.sort(0,false)}
  componentDidMount(){requestAnimationFrame(()=>this.place());const v=document.querySelector('[data-vitrine]');if(v){let x=null;v.addEventListener('pointerdown',e=>{x=e.clientX});v.addEventListener('pointerup',e=>{const d=x===null?0:e.clientX-x;x=null;if(Math.abs(d)>28)this.va(Math.max(0,Math.min(this.crans-1,this.k+(d<0?1:-1))))});v.style.touchAction='pan-y'}}
  componentDidUpdate(a,b){if(!b||b.mode!==this.state.mode||b.st!==this.state.st||b.dbl!==this.state.dbl)this.place()}
  renderVals(){const {mode,st}=this.state,l=this.l=this.liste(st),v=l.map((o,j)=>this.vue(o,j)),n=this.crans,o=l[0];
    let faces=[];
    if(O.mode==='tourniquet'){const rien={bi:'none',bp:'0 0',aria:'',x:''};
      for(let i=-1;i<=n;i++){const c=i<0||i>=n?[]:v.slice(i*PAR,i*PAR+PAR);while(c.length<PAR)c.push(rien);faces.push({i:String(i),l:[0,3,6].map(z=>({c:c.slice(z,z+3)}))})}}
    return {c:O.mode==='presentoir'?v:[],faces,faces2:Array.from({length:n},(_,i)=>({i})),vide:!l.length,plein:!!l.length,long:n>3,bande:l.length?this.bande(l):'none',
      ou:o?this.groupe(o.x)[0]:'–',nb:o?'1 sur '+n:'0',titre:o?o.x.t:'',detail:o?detail(o.x):'',aria:o?o.x.t:'',
      onglets:ST.map(([k,nom])=>({nom,n:String(T.filter(x=>x.st===k&&(!this.state.dbl||x.n>1)).length),on:k===st?'true':'false',b:k===st?'#2e6d68':'#e3d7bb',f:k===st?'#2e6d68':'#fffdf7',c:k===st?'#ffffff':'#33261c',va:()=>this.setState({st:k})})),
      modes:M.map(([k,nom])=>({nom,on:k===mode?'true':'false',b:k===mode?'#33261c':'#e3d7bb',f:k===mode?'#33261c':'#fffdf7',c:k===mode?'#ffffff':'#33261c',va:()=>this.setState({mode:k})})).concat([{nom:'Doublons',on:this.state.dbl?'true':'false',b:this.state.dbl?'#33261c':'#e3d7bb',f:this.state.dbl?'#33261c':'#fffdf7',c:this.state.dbl?'#ffffff':'#33261c',va:()=>this.setState({dbl:!this.state.dbl})}]),
      defile:()=>this.suit(),
      regle:e=>{this.tire=true;const n=this.crans,k=Math.round(e.currentTarget.value/1000*(n-1));this.piste.scrollLeft=k*this.pas;clearTimeout(this.h);this.h=setTimeout(()=>{this.tire=false},200)}}}
}
