const T=__T__,O=__O__,BASE=O.base||0;
const G={ACT:['#E4572E','#141518','Action'],AVE:['#D08C3A','#141518','Aventure'],ANI:['#FF9F1C','#141518','Animation'],COM:['#F4C430','#141518','Comédie'],CRI:['#4A4E57','#FFFFFF','Crime'],DOC:['#B3A88E','#141518','Documentaire'],DRA:['#3D6FD8','#FFFFFF','Drame'],FAM:['#8CCB4F','#141518','Familial'],FAN:['#2E9C6C','#141518','Fantastique'],GUE:['#6B7A3A','#FFFFFF','Guerre'],HIS:['#8C5A3C','#FFFFFF','Histoire'],HOR:['#B3122E','#FFFFFF','Horreur'],MUS:['#D94F9C','#141518','Musique'],MYS:['#4B5BA6','#FFFFFF','Mystère'],ROM:['#F49AC1','#141518','Romance'],SF:['#17A8C4','#141518','Science-fiction'],THR:['#7A2E8E','#FFFFFF','Thriller'],WES:['#8B4A2B','#FFFFFF','Western']};
// Couleurs de l'app (RARITY_LABELS, api/cardMapper.ts) : code, teinte, dégradé, encre, nom
const R={common:['C','#8A8E96','linear-gradient(90deg,#6F737B,#8A8E96 45%,#6F737B)','#FFFFFF','Common'],uncommon:['UC','#24B46A','linear-gradient(90deg,#1A8F52,#24B46A 45%,#1A8F52)','#FFFFFF','Uncommon'],rare:['R','#3D7BFF','linear-gradient(90deg,#2C5BC9,#3D7BFF 45%,#2C5BC9)','#FFFFFF','Rare'],epic:['E','#9352FF','linear-gradient(90deg,#6E3FCB,#9B5CFF 45%,#6E3FCB)','#FFFFFF','Epic'],legendary:['L','#E7C256','linear-gradient(90deg,#8C6A2E,#F4DC97 45%,#A8823A 70%,#E9CB7E)','#141518','Legendary'],mythic:['M','#FF2E5B','linear-gradient(90deg,#C22A47,#FF3B5C 45%,#C22A47)','#FFFFFF','Mythic'],iconic:['I','#FAF8F2','linear-gradient(90deg,#E8D9B5,#FFFFFF 45%,#EAD8A8)','#141518','Iconic']};
const RO=['iconic','mythic','legendary','epic','rare','uncommon','common'];
const HN={foil:'Foil',prismatic:'Prismatic',gold:'Gold',glitch:'Glitch'};
const M=[['rarete','Rareté'],['genre','Genre'],['date','Récentes']];
const ST=[['UPCOMING','Mercredi prochain'],['IN_THEATERS','En salle'],['ARCHIVED','Archived']];
const jour=d=>d>='2026-12-23'?["Aujourd'hui",'#f2b53a']:d>='2026-12-20'?['Cette semaine','#59c9c0']:['Avant','#b3a88e'];
const txt=(e,s)=>{if(!e)return;if(e.firstChild)e.firstChild.nodeValue=s;else e.textContent=s};
const detail=x=>[R[x.r][4],HN[x.h],x.s?x.s+' sticker'+(x.s>1?'s':''):'',x.n>1?'×'+x.n:''].filter(Boolean).join(', ');
class Component extends DCLogic {
  state={mode:'rarete',st:'IN_THEATERS',dbl:false};
  groupe(x){const m=this.state.mode;return m==='genre'?(G[x.g]?[G[x.g][2],G[x.g][0]]:['Sans genre','#b3a88e']):m==='date'?jour(x.d):[R[x.r][4],R[x.r][1]]}
  liste(st){const m=this.state.mode,rg=x=>RO.indexOf(x.r);
    return T.map((x,i)=>({x,i})).filter(o=>o.x.st===st&&(!this.state.dbl||o.x.n>1)).sort((a,b)=>(m==='genre'?this.groupe(a.x)[0].localeCompare(this.groupe(b.x)[0],'fr'):m==='date'?(a.x.d<b.x.d?1:a.x.d>b.x.d?-1:0):0)||rg(a.x)-rg(b.x)||a.x.t.localeCompare(b.x.t,'fr')||a.i-b.i)}
  bande(l){const p=[];l.forEach((o,k)=>{const [n,c]=this.groupe(o.x);const d=p[p.length-1];if(d&&d.n===n)d.b=k+1;else p.push({n,c,a:k,b:k+1})});
    return 'linear-gradient(90deg,'+p.map(z=>z.c+' '+(z.a/l.length*100).toFixed(2)+'% '+(z.b/l.length*100).toFixed(2)+'%').join(',')+')'}
  vue({x,i},k,st){const g=G[x.g]||['#b3a88e','#141518'],g2=G[x.g2],r=R[x.r],j=i+BASE;
    return {t:x.t,g:x.g,gb:g[0],gi:g[1],g2:g2?x.g2:'',g2b:g2?g2[0]:'',g2i:g2?g2[1]:'',p:x.p,lcd:x.l,r:x.r,rc:r[0],rcol:r[1],rbg:r[2],rfg:r[3],holo:x.h==='prismatic'?'prisma':x.h,x:x.n>1?'×'+x.n:'',
      bi:'url('+O.planche+')',bp:(j%14)/13*100+'% '+Math.floor(j/14)/12*100+'%',aria:x.t+', '+detail(x),touche:e=>this.ouvre(e.currentTarget)}}
  rang(e){return e.closest('[data-rang]')}
  montre(sec,k){const l=this.L[sec.dataset.rang],b=sec.querySelectorAll('.k7');if(sec.__k!==k){if(sec.__k>=0&&b[sec.__k])b[sec.__k].removeAttribute('data-on');if(k>=0&&b[k])b[k].setAttribute('data-on','');sec.__k=k}
    const o=l[k>=0?k:sec.__g||0];if(o)txt(sec.querySelector('[data-ou]'),this.groupe(o.x)[0])}
  ouvre(b){const s=this.rang(b),k=[...s.querySelectorAll('.k7')].indexOf(b);this.montre(s,!O.auto&&s.__k===k?-1:k)}
  part(p){const m=p.scrollWidth-p.clientWidth;return m>4?Math.max(0,Math.min(1,p.scrollLeft/m)):0}
  suit(s){const p=s.querySelector('[data-piste]'),t=this.part(p),n=this.L[s.dataset.rang].length,k=Math.round(t*(n-1)),g=s.querySelector('.reglette');if(g&&document.activeElement!==g||g&&!this.tire)g.value=t*1000;s.__g=k;
    if(O.auto)this.montre(s,k);else{if(s.__k>=0&&Math.abs(p.scrollLeft-(s.__x||0))>40)this.montre(s,-1);else this.montre(s,s.__k===undefined?-1:s.__k)}}
  place(){this.tire=false;
    if(O.bac){const p=document.querySelector('[data-bac] [data-piste]');p.scrollLeft=this.vu?0:7*64;this.vu=true;this.feuilles(p);return}
    document.querySelectorAll('[data-rang]').forEach((s,i)=>{const p=s.querySelector('[data-piste]');s.querySelectorAll('.k7[data-on]').forEach(b=>b.removeAttribute('data-on'));s.__k=undefined;p.scrollLeft=0;
      const d=O.depart&&!this.vu?O.depart[i]:-1;if(d>0){p.scrollLeft=Math.max(0,d*57-160);s.__x=p.scrollLeft;this.montre(s,d);const g=s.querySelector('.reglette');if(g)g.value=this.part(p)*1000}
      else if(O.auto&&!this.vu&&this.L[s.dataset.rang].length>9){p.scrollLeft=(p.scrollWidth-p.clientWidth)*[.18,.3,0][i];this.suit(s)}else this.suit(s)});this.vu=true}
  componentDidMount(){requestAnimationFrame(()=>this.place())}
  componentDidUpdate(a,b){if(!b||b.mode!==this.state.mode||b.st!==this.state.st||b.dbl!==this.state.dbl)this.place()}
  feuilles(p){const l=this.L.bac,k=[...document.querySelectorAll('[data-k7]')],f=p.scrollLeft/64;
    k.forEach((e,i)=>{const t=i-f,a=Math.abs(t);if(a>5.6){e.style.visibility='hidden';return}
      const c=Math.max(-1,Math.min(1,t)),x=c*122+(t-c)*36,s=1-Math.min(1,a)*.2-Math.max(0,a-1)*.035;
      e.style.visibility='visible';e.style.zIndex=String(40-Math.round(a*4));e.style.transform='perspective(900px) translateX('+x.toFixed(1)+'px) scale('+s.toFixed(3)+') rotateY('+(-c*50).toFixed(1)+'deg)';e.style.filter='brightness('+(1-Math.min(.42,a*.13)).toFixed(2)+')'});
    const o=l[Math.max(0,Math.min(l.length-1,Math.round(f)))];if(o){txt(document.querySelector('[data-ti]'),o.x.t);txt(document.querySelector('[data-me]'),detail(o.x))}
    const g=document.querySelector('.reglette');if(g&&!this.tire)g.value=l.length>1?f/(l.length-1)*1000:0}
  renderVals(){const {mode,st}=this.state;this.L={bac:[]};
    const rangs=O.bac?[]:ST.map(([k,nom],i)=>{const l=this.L[k]=this.liste(k);return {k,nom,n:String(l.length),c:l.map((o,j)=>this.vue(o,j,k)),vide:!l.length,ou:l.length?this.groupe(l[0].x)[0]:'–',long:l.length>6,bande:l.length?this.bande(l):'none',aide:'Parcourir : '+nom,fin:i===2?'92px':'14px'}});
    const l=O.bac?(this.L.bac=this.liste(st)):[];
    return {rangs,bac:l.map((o,j)=>this.vue(o,j,st)),bande:l.length?this.bande(l):'none',large:390+(l.length-1)*64+'px',fiche:l.length?{t:l[0].x.t,m:detail(l[0].x)}:{t:'',m:''},
      onglets:ST.map(([k,nom])=>({nom,n:String(this.liste(k).length),on:k===st?'true':'false',f:k===st?'#fffdf7':'transparent',va:()=>this.setState({st:k})})),
      modes:M.map(([k,nom])=>({nom,on:k===mode?'true':'false',b:k===mode?'#33261c':'#e3d7bb',f:k===mode?'#33261c':'#fffdf7',c:k===mode?'#ffffff':'#33261c',va:()=>this.setState({mode:k})})).concat([{nom:'Doublons',on:this.state.dbl?'true':'false',b:this.state.dbl?'#33261c':'#e3d7bb',f:this.state.dbl?'#33261c':'#fffdf7',c:this.state.dbl?'#ffffff':'#33261c',va:()=>this.setState({dbl:!this.state.dbl})}]),
      defile:e=>this.suit(this.rang(e.currentTarget)),
      regle:e=>{const s=this.rang(e.currentTarget),p=s.querySelector('[data-piste]');this.tire=true;p.scrollLeft=e.currentTarget.value/1000*(p.scrollWidth-p.clientWidth);clearTimeout(this.h);this.h=setTimeout(()=>{this.tire=false},200)},
      feuillette:e=>{const p=e.currentTarget;this.feuilles(p);clearTimeout(this.w);this.w=setTimeout(()=>{const x=Math.round(p.scrollLeft/64)*64;if(!this.tire&&Math.abs(x-p.scrollLeft)>1)p.scrollTo({left:x,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})},140)},
      vise:e=>{const p=e.currentTarget,q=p.getBoundingClientRect(),d=(e.clientX-q.left)/q.width*390-195;if(Math.abs(d)>70)p.scrollTo({left:(Math.round(p.scrollLeft/64)+Math.sign(d)*(1+Math.floor(Math.max(0,Math.abs(d)-122)/36)))*64,behavior:'smooth'})},
      regleBac:e=>{const p=document.querySelector('[data-bac] [data-piste]');this.tire=true;p.scrollLeft=e.currentTarget.value/1000*(this.L.bac.length-1)*64;clearTimeout(this.h);this.h=setTimeout(()=>{this.tire=false},200)}}}
}
