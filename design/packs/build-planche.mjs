// Generates design/packs/planche-packs.html from packThemes.js + packArt.js (inlined, no imports).
// Usage: node design/packs/build-planche.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const strip = (src) => src.replace(/^export\s+/gm, '');
const themesSrc = strip(readFileSync(here('./packThemes.js'), 'utf8'));
const artSrc = strip(readFileSync(here('./packArt.js'), 'utf8'));

const CONCEPTS = {
  global: ['Global', 'Navy d’origine, inchangé. Référence du système.'],
  humor: ['Humor', 'Impression BD : jaune, bandes CMJN, bord en dents de scie, trame Ben-Day.'],
  gaming: ['Gaming', 'Borne d’arcade : ultraviolet, bandes RVB en escalier 8-bit, scanlines.'],
  sports: ['Sports', 'Piste et maillot : rouge, blanc / or médaille / noir en traits de vitesse.'],
  science: ['Science', 'Labo et oscilloscope : bleu pétrole, bandes sinusoïdales, papier millimétré.'],
  animals: ['Animals', 'Jungle : vert forêt, bandes tigrées ambre / noir / sable, empreintes.'],
  music: ['Music', 'Vinyle et VU-mètre : magenta, bandes en égaliseur, sillons de disque.'],
  irl: ['IRL / DIY', 'Caisse à outils : orange sécurité, ruban de chantier, réglet, panneau perforé.'],
  culture: ['Culture', 'Archives et cinéma : parchemin, indigo / rouge / pellicule, fiche lignée.'],
  cooking: ['Cooking', 'Cuisine rétro : vert menthe d’électroménager, ketchup / moutarde / chocolat qui coule, nappe vichy.'],
};

const html = `<meta charset="utf-8">
<title>Packs thématiques MemeMasters</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Michroma&family=VT323&display=swap">
<style>
/* Layout: one dark hardware page (the app's own POC tokens), a shelf of caddies, then one sheet per pack, then gold, shop, rules. */
:root {
  color-scheme: dark;
  --bg: #141518;
  --bg-top: #26282e;
  --panel: #1f2126;
  --panel-deep: #0e0f11;
  --line: #33363d;
  --text: #e8e6e1;
  --dim: #a29f97;
  --lcd-bg: #1d2a1b;
  --lcd: #a8f07a;
  --yellow: #ffd43b;
  --stripe: linear-gradient(90deg, #e8402e 0 33%, #f2902a 33% 66%, #f5c83a 66% 100%);
  --f-display: 'Michroma', 'Arial Black', sans-serif;
  --f-body: 'DM Sans', system-ui, -apple-system, sans-serif;
  --f-lcd: 'VT323', ui-monospace, monospace;
}
* { box-sizing: border-box; }
body {
  background: radial-gradient(1200px 600px at 50% -200px, var(--bg-top), var(--bg)) var(--bg);
  color: var(--text);
  font-family: var(--f-body);
  font-size: 15px;
  line-height: 1.5;
}
.wrap {
  max-width: 1180px;
  margin: 0 auto;
  padding-block: 28px 64px;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  display: flex;
  flex-direction: column;
  gap: 56px;
}
h1, h2 { font-family: var(--f-display); font-weight: 400; margin: 0; text-wrap: balance; }
h1 { font-size: clamp(22px, 4vw, 34px); letter-spacing: 0.04em; }
h2 { font-size: 13px; letter-spacing: 0.16em; color: var(--dim); }
p { margin: 0; }
.lead { max-width: 64ch; color: var(--dim); }
.stripe { height: 6px; border-radius: 2px; background: var(--stripe); width: 132px; }
header { display: flex; flex-direction: column; gap: 14px; }
section { display: flex; flex-direction: column; gap: 18px; }
.secHead { display: flex; flex-direction: column; gap: 6px; }
.secHead p { color: var(--dim); max-width: 70ch; }

/* ---------- shelf: CSS 3D caddies ---------- */
.shelf { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px 12px; }
/* Global on its own row as the reference, then the 9 themes in a 3 x 3 grid. */
@media (min-width: 620px) { .shelf { grid-template-columns: repeat(3, minmax(0, 1fr)); } .slot:first-child { grid-column: 1 / -1; } }
@media (min-width: 620px) and (max-width: 899px) { .scene { zoom: 0.72; } }
.slot { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.scene { width: 250px; height: 228px; perspective: 900px; display: grid; place-items: center; position: relative; }
.scene::after {
  content: ''; position: absolute; left: 50%; bottom: 22px; width: 210px; height: 26px; transform: translateX(-50%);
  background: radial-gradient(closest-side, rgba(0,0,0,0.55), transparent); z-index: 0;
}
.caddy {
  --w: 196px; --h: 128px; --d: 150px; --seam: 59px;
  position: relative; width: var(--w); height: var(--h);
  transform-style: preserve-3d; transform: rotateX(-36deg) rotateY(-30deg); z-index: 1;
  transition: transform 0.6s cubic-bezier(.2,.7,.2,1);
}
.slot:hover .caddy { transform: rotateX(-28deg) rotateY(-12deg); }
@media (prefers-reduced-motion: reduce) { .caddy { transition: none; } }
.face { position: absolute; overflow: hidden; outline: 1px solid rgba(255,255,255,0.14); outline-offset: -1px; }
.front { left: 0; top: 0; width: var(--w); height: var(--h); transform: translateZ(calc(var(--d) / 2));
  background: linear-gradient(180deg, var(--pk-body) 0%, var(--pk-deep) 100%); }
.front .seam { position: absolute; left: 0; right: 0; top: var(--seam); height: 2px; background: rgba(0,0,0,0.35); }
.front .plate { position: absolute; left: 4.6%; width: 90.8%; top: calc(var(--seam) + 8px); height: 54px; object-fit: fill; }
.front .latch { position: absolute; left: 50%; width: 38px; height: 28px; top: calc(var(--seam) - 17px); transform: translateX(-50%);
  background: var(--pk-accent); border-radius: 3px; box-shadow: inset 0 -3px 0 rgba(0,0,0,0.25), 0 2px 4px rgba(0,0,0,0.4); }
.front .latch::before { content: ''; position: absolute; left: 6px; right: 6px; top: 8px; height: 2px; background: var(--pk-trim);
  box-shadow: 0 5px 0 var(--pk-trim), 0 10px 0 var(--pk-trim); opacity: 0.8; }
.front .pillar { position: absolute; top: var(--seam); bottom: 0; width: 10px; background: var(--pk-trim); }
.front .pillar.l { left: 0; } .front .pillar.r { right: 0; }
.top { left: 0; top: calc((var(--h) - var(--d)) / 2); width: var(--w); height: var(--d);
  transform: rotateX(90deg) translateZ(calc(var(--h) / 2)); background: var(--pk-body); }
.top::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(255,255,255,0.10), rgba(255,255,255,0)); }
.top .art { position: absolute; left: 3.7%; width: 92.6%; top: 2.5%; height: 56%; object-fit: fill; }
.top .win { position: absolute; left: 4.7%; width: 90.6%; top: 62%; height: 28%; border-radius: 2px;
  background: linear-gradient(180deg, rgba(38,42,52,0.75), rgba(14,15,19,0.9));
  box-shadow: inset 0 0 0 1px rgba(220,228,240,0.35); }
.top .win i { position: absolute; top: 18%; bottom: 18%; width: 11%; border-radius: 2px; background: rgba(216,213,204,0.22); }
.top .handle { position: absolute; left: 28%; width: 44%; top: 1%; height: 6px; border-radius: 2px; background: var(--pk-accent); opacity: 0.95; }
.side { left: calc((var(--w) - var(--d)) / 2); top: 0; width: var(--d); height: var(--h);
  transform: rotateY(90deg) translateZ(calc(var(--w) / 2)); background: var(--pk-deep); }
.side::after { content: ''; position: absolute; inset: 0; background: rgba(0,0,0,0.22); }
.side .peek { position: absolute; left: 12px; right: 12px; top: calc(var(--seam) + 12px); bottom: 22px; border-radius: 2px;
  background: repeating-linear-gradient(90deg, #1a1c22 0 22px, #262a34 22px 26px); box-shadow: inset 0 0 0 2px rgba(0,0,0,0.4); }
.slotName { font-family: var(--f-display); font-size: 11px; letter-spacing: 0.14em; }
.slotNote { font-size: 13px; color: var(--dim); text-align: center; max-width: 30ch; }

/* ---------- sheets ---------- */
.sheets { display: flex; flex-direction: column; gap: 20px; }
.sheet {
  display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 20px;
  padding: 18px; border-radius: 12px; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line);
  position: relative; overflow: hidden;
}
.sheet::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 5px; background: var(--pk-stripe); }
.sheet .visuals { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.sheet img { display: block; width: 100%; height: auto; border-radius: 4px; }
.sheet .meta { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.sheet h3 { margin: 0; font-family: var(--f-display); font-weight: 400; font-size: 18px; letter-spacing: 0.08em; }
.sheet .concept { color: var(--dim); }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { font-family: var(--f-lcd); font-size: 18px; line-height: 1; padding: 4px 7px 3px; border-radius: 3px; background: var(--lcd-bg); color: var(--lcd); }
.tokens { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 12px; margin: 0; padding: 0; list-style: none; }
.tokens li { display: flex; align-items: center; gap: 8px; min-width: 0; }
.sw { flex: none; width: 22px; height: 22px; border-radius: 4px; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.18); }
.tk { font-size: 12px; color: var(--dim); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hex { font-family: var(--f-lcd); font-size: 18px; line-height: 1; color: var(--text); margin-left: auto; }
.copy { margin: 0; display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 4px 12px; font-size: 13px; }
.copy dt { color: var(--dim); }
.copy dd { margin: 0; font-weight: 500; overflow-wrap: anywhere; }

/* ---------- gold ---------- */
.gold { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
.gold figure { margin: 0; display: flex; flex-direction: column; gap: 6px; }
.gold img { width: 100%; height: auto; border-radius: 4px; display: block; }
.gold figcaption { font-family: var(--f-display); font-size: 10px; letter-spacing: 0.14em; color: var(--dim); }

/* ---------- shop mock ---------- */
.shopRow { display: grid; grid-template-columns: minmax(0, 390px) minmax(0, 1fr); gap: 28px; align-items: start; }
.phone { background: var(--bg); border-radius: 22px; box-shadow: inset 0 0 0 1px var(--line), 0 20px 50px rgba(0,0,0,0.5); padding: 18px 16px 22px; }
.phoneTitle { font-family: var(--f-display); font-size: 13px; letter-spacing: 0.12em; margin-bottom: 14px; }
.lbl { display: flex; justify-content: space-between; align-items: baseline; margin: 16px 0 8px; }
.lbl b { font-family: var(--f-display); font-weight: 400; font-size: 9px; letter-spacing: 0.16em; color: var(--dim); }
.lbl span { font-size: 12px; color: var(--dim); }
.global {
  position: relative; padding: 16px 12px 12px; border-radius: 10px; overflow: hidden;
  background: linear-gradient(180deg, #1b2952 0%, #131c3d 100%);
  box-shadow: inset 0 0 0 1px #2b3b74, 0 10px 18px rgba(0,0,0,0.4); display: flex; align-items: center; gap: 12px;
}
.global::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 5px; background: var(--stripe); }
.global .gt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.pk { font-family: var(--f-display); font-size: 10px; letter-spacing: 0.12em; }
.gsub { font-size: 13px; color: #c3cbe6; }
.price { flex: none; display: inline-flex; align-items: center; gap: 5px; height: 40px; padding: 0 12px; border-radius: 6px;
  background: #1f2e5c; box-shadow: inset 0 0 0 1px #3a4d8f, 0 4px 0 #0b1129; font-family: var(--f-lcd); font-size: 24px; color: var(--text); }
.themes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.tile {
  position: relative; height: 54px; padding: 4px 8px 0 12px; border: 0; border-radius: 8px; overflow: hidden;
  background: linear-gradient(180deg, var(--pk-body) 0%, var(--pk-deep) 100%);
  box-shadow: inset 0 0 0 1px rgba(255,255,255,0.10), 0 3px 0 color-mix(in srgb, var(--pk-deep) 55%, #000);
  color: var(--pk-ink); display: flex; align-items: center; gap: 8px; cursor: pointer; text-align: left; font: inherit;
}
.tile:last-child:nth-child(odd) { grid-column: 1 / -1; }
.tile::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 4px; background: var(--pk-stripe); }
.tile:active:not(:disabled) { transform: translateY(2px); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.10), 0 1px 0 color-mix(in srgb, var(--pk-deep) 55%, #000); }
.tile:focus-visible { outline: 2px solid var(--yellow); outline-offset: 2px; }
.tile:disabled { cursor: not-allowed; filter: saturate(0.2) brightness(0.75); }
.tname { flex: 1; min-width: 0; font-family: var(--f-display); font-size: 8.5px; letter-spacing: 0.06em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tprice { flex: none; display: inline-flex; align-items: center; gap: 4px; height: 26px; padding: 0 6px; border-radius: 4px;
  background: var(--lcd-bg); font-family: var(--f-lcd); font-size: 19px; color: var(--lcd); }
.toggle { display: inline-flex; gap: 8px; align-items: center; font-size: 13px; color: var(--dim); margin-top: 12px; }
.toggle input { accent-color: var(--yellow); }

/* ---------- rules ---------- */
.rules { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px; }
.rule { padding: 14px 16px; border-radius: 10px; background: var(--panel); box-shadow: inset 0 0 0 1px var(--line); display: flex; flex-direction: column; gap: 6px; }
.rule.wide { grid-column: 1 / -1; }
.rule b { font-family: var(--f-display); font-weight: 400; font-size: 10px; letter-spacing: 0.14em; color: var(--yellow); }
.rule p { font-size: 14px; color: var(--text); }
code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.88em; color: var(--lcd); }

@media (max-width: 760px) {
  .sheet { grid-template-columns: minmax(0, 1fr); }
  .shopRow { grid-template-columns: minmax(0, 1fr); }
  .tokens { grid-template-columns: minmax(0, 1fr); }
}
</style>

<div class="wrap">
  <header>
    <div class="stripe" aria-hidden="true"></div>
    <h1>Packs thématiques · v1</h1>
    <p class="lead">Un coloris par archétype sur le même caddy 5-pack. La bande diagonale reste la signature de la marque, au même angle partout : ce qui change, c’est sa couleur, la forme de son bord et le motif de fond. Les cassettes à l’intérieur ne changent pas.</p>
  </header>

  <section>
    <div class="secHead"><h2>LE RAYON</h2><p>Survolez un caddy pour le tourner.</p></div>
    <div class="shelf" id="shelf"></div>
  </section>

  <section>
    <div class="secHead"><h2>FICHES</h2><p>Couvercle (1024 × 475) et plaque avant (1024 × 314), aux proportions réelles des faces 3D. Les tokens viennent de <code>packThemes.js</code>.</p></div>
    <div class="sheets" id="sheets"></div>
  </section>

  <section>
    <div class="secHead"><h2>GOD PACK</h2><p>L’or remplace les couleurs du thème, mais le bord de bande et le motif restent : un God Pack Humor garde ses dents de scie et sa trame.</p></div>
    <div class="gold" id="gold"></div>
  </section>

  <section>
    <div class="secHead"><h2>BOUTIQUE</h2><p>Tuiles THEME PACKS de l’écran BOOSTER SHOP : fond au coloris du pack, bande de 4 px en haut, prix inchangé.</p></div>
    <div class="shopRow">
      <div class="phone">
        <div class="phoneTitle">BOOSTER SHOP</div>
        <div class="lbl"><b>WITH SPOOLS</b></div>
        <div class="global">
          <span class="gt"><span class="pk">GLOBAL 5-PACK</span><span class="gsub">All 9 archetypes, every rarity.</span></span>
          <span class="price">${'<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0 12 6 6 12 0 6Z" fill="#A8F07A"/></svg>'}250</span>
        </div>
        <div class="lbl"><b>THEME PACKS</b><span>Fill one compartment faster</span></div>
        <div class="themes" id="tiles"></div>
        <label class="toggle"><input type="checkbox" id="poor"> Pas assez de spools (état désactivé)</label>
      </div>
      <div class="rules" id="shopRules">
        <div class="rule"><b>FOND</b><p><code>linear-gradient(180deg, body, bodyDeep)</code>, ombre de touche 3 px en <code>bodyDeep</code> assombri.</p></div>
        <div class="rule"><b>BANDE</b><p>4 px en haut, les 3 couleurs <code>stripes</code> en tiers égaux, comme la carte Global.</p></div>
        <div class="rule"><b>NOM</b><p>Couleur <code>inkMain</code>. Le nom reste écrit : le coloris seul ne suffit pas aux daltoniens.</p></div>
        <div class="rule"><b>PRIX</b><p>Puce LCD verte inchangée sur tous les coloris.</p></div>
        <div class="rule wide"><b>NOMBRE IMPAIR</b><p>Avec 9 thèmes, la dernière tuile prend toute la largeur : <code>.theme:last-child:nth-child(odd)</code> → <code>grid-column: 1 / -1</code>.</p></div>
      </div>
    </div>
  </section>

  <section>
    <div class="secHead"><h2>RÈGLES</h2></div>
    <div class="rules">
      <div class="rule"><b>ZÉRO SPOILER</b><p>Le coloris habille le caddy seulement. Cassettes fumées, tranche neutre et lumières de révélation ne changent pas.</p></div>
      <div class="rule"><b>THÈME ≠ RARETÉ</b><p>Une coque de cassette ne prend jamais une couleur de pack. La rareté se lit à la coque et au halo, le thème au caddy.</p></div>
      <div class="rule"><b>FORME + COULEUR</b><p>Chaque pack se reconnaît aussi par le bord de sa bande et par son nom écrit.</p></div>
      <div class="rule"><b>OPEN</b><p>Plaque avant : « PRESS LATCH TO OPEN ». EJECT reste réservé au caméscope.</p></div>
    </div>
  </section>
</div>

<script>
${themesSrc}
${artSrc}

const CONCEPTS = ${JSON.stringify(CONCEPTS)};
const ORDER = ['global', 'humor', 'gaming', 'sports', 'science', 'animals', 'music', 'irl', 'culture', 'cooking'];
const TOKEN_ROLES = [
  ['body', 'body · plastique'], ['bodyDeep', 'bodyDeep · dégradé'], ['trim', 'trim · piliers'], ['accent', 'accent · loquet, poignée'],
  ['inkMain', 'inkMain · titre'], ['inkSub', 'inkSub · petits textes'], ['glow', 'glow · spot au repos'], ['plateBandInk', 'plateBandInk · bandeau'],
];

const stripeCss = (s) => 'linear-gradient(90deg, ' + s[0] + ' 0 33.4%, ' + s[1] + ' 33.4% 66.7%, ' + s[2] + ' 66.7% 100%)';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function render(drawFn, size, skin) {
  const c = document.createElement('canvas');
  c.width = size.w; c.height = size.h;
  drawFn(c.getContext('2d'), skin);
  return c.toDataURL('image/png');
}

function vars(skin) {
  return '--pk-body:' + skin.body + ';--pk-deep:' + skin.bodyDeep + ';--pk-trim:' + skin.trim + ';--pk-accent:' + skin.accent +
    ';--pk-ink:' + skin.inkMain + ';--pk-stripe:' + stripeCss(skin.stripes);
}

async function main() {
  await Promise.all([
    document.fonts.load('92px "Michroma"'),
    document.fonts.load('700 24px "DM Sans"'),
    document.fonts.load('19px "VT323"'),
  ]).catch(() => {});

  const shelf = document.getElementById('shelf');
  const sheets = document.getElementById('sheets');
  const gold = document.getElementById('gold');
  const tiles = document.getElementById('tiles');

  for (const code of ORDER) {
    const skin = PACK_THEMES[code];
    const lid = render(drawLid, LID_SIZE, skin);
    const plate = render(drawFrontPlate, PLATE_SIZE, skin);
    const [name, concept] = CONCEPTS[code];

    shelf.insertAdjacentHTML('beforeend',
      '<div class="slot" style="' + vars(skin) + '">' +
        '<div class="scene"><div class="caddy">' +
          '<div class="face top"><img class="art" alt="" src="' + lid + '"><div class="win">' +
            [8, 26, 44, 62, 80].map((l) => '<i style="left:' + l + '%"></i>').join('') + '</div><div class="handle"></div></div>' +
          '<div class="face side"><div class="peek"></div></div>' +
          '<div class="face front"><div class="seam"></div><span class="pillar l"></span><span class="pillar r"></span>' +
            '<img class="plate" alt="" src="' + plate + '"><div class="latch"></div></div>' +
        '</div></div>' +
        '<span class="slotName">' + esc(name.toUpperCase()) + '</span>' +
      '</div>');

    const tokenItems = TOKEN_ROLES.map(([k, label]) =>
      '<li><span class="sw" style="background:' + skin[k] + '"></span><span class="tk">' + esc(label) + '</span><span class="hex">' + skin[k].toUpperCase() + '</span></li>').join('') +
      skin.stripes.map((s, i) =>
      '<li><span class="sw" style="background:' + s + '"></span><span class="tk">stripes[' + i + '] · bande ' + (i + 1) + '</span><span class="hex">' + s.toUpperCase() + '</span></li>').join('');
    const t = skin.text;
    sheets.insertAdjacentHTML('beforeend',
      '<article class="sheet" style="' + vars(skin) + '" aria-label="' + esc(name) + '">' +
        '<div class="visuals"><img alt="Couvercle ' + esc(name) + '" src="' + lid + '"><img alt="Plaque avant ' + esc(name) + '" src="' + plate + '"></div>' +
        '<div class="meta">' +
          '<h3>' + esc(name.toUpperCase()) + '</h3>' +
          '<p class="concept">' + esc(concept) + '</p>' +
          '<div class="chips"><span class="chip">profile: ' + skin.profile + '</span><span class="chip">motif: ' + (skin.motif || 'aucun') + '</span></div>' +
          '<ul class="tokens">' + tokenItems + '</ul>' +
          '<dl class="copy">' +
            '<dt>Code</dt><dd>' + esc(t.code) + '</dd>' +
            '<dt>Coin</dt><dd>' + esc(t.corner) + '</dd>' +
            '<dt>Titre</dt><dd>' + esc(t.title) + '</dd>' +
            '<dt>Accroche</dt><dd>' + esc(t.tagline) + '</dd>' +
            '<dt>Plaque</dt><dd>' + esc(t.plateTitle) + '</dd>' +
            '<dt>Bandeau</dt><dd>PRESS LATCH TO OPEN · ' + esc(t.jp) + '</dd>' +
          '</dl>' +
        '</div>' +
      '</article>');

    const g = resolvePackSkin(code === 'global' ? 'global' : 'theme:' + code, true);
    gold.insertAdjacentHTML('beforeend',
      '<figure><img alt="God Pack ' + esc(name) + '" src="' + render(drawLid, LID_SIZE, g) + '"><figcaption>' + esc(name.toUpperCase()) + '</figcaption></figure>');

    if (code !== 'global') {
      tiles.insertAdjacentHTML('beforeend',
        '<button type="button" class="tile" style="' + vars(skin) + '">' +
          '<span class="tname">' + esc(t.title) + '</span>' +
          '<span class="tprice"><svg width="9" height="9" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0 12 6 6 12 0 6Z" fill="#A8F07A"/></svg>320</span>' +
        '</button>');
    }
  }

  document.getElementById('poor').addEventListener('change', (e) => {
    tiles.querySelectorAll('.tile').forEach((b) => { b.disabled = e.target.checked; });
  });
}

main();
</script>
`;

writeFileSync(here('./planche-packs.html'), html);
console.log('wrote design/packs/planche-packs.html');
