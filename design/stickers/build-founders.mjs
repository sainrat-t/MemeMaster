// Generates design/stickers/collection-founder.html (static SVG stickers + table + player-pace selector).
// Rates are per-cassette drop rates, like the `stickers.drop_rate` column (independent roll on each cassette).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./collection-founder.html', import.meta.url));
const DAYS = 122; // 4 months
const CASSETTES_PER_BOOSTER = 5;
const PACES = [1, 3, 6]; // boosters per day; 6 = free recharge max (1 every 4 h)
const DEFAULT_PACE = 3;

/* ---------- helpers ---------- */
const f = (n) => Number(n.toFixed(2));
let seed = 20260001;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

const BOLT = 'M0.5,-11 H7.5 L2.5,-2.5 H7 L-4.5,11.5 L-1,1.5 H-6 Z';
const bolt = (x, y, s = 1, fill = 'url(#g-gold)') =>
  `<path d="${BOLT}" transform="translate(${x},${y}) scale(${s})" fill="${fill}"/>`;
// collection mark: the Day One bolt on a black disc
const badge = (x, y) =>
  `<g transform="translate(${x},${y})"><circle r="14" fill="#141518" stroke="#F2EEE2" stroke-width="2.5"/>${bolt(0.4, 0, 0.82, '#FFD43B')}</g>`;

const grain = (clip, op = 0.16) =>
  `<rect x="-130" y="-100" width="260" height="200" filter="url(#f-grain)" clip-path="url(#${clip})" opacity="${op}" style="mix-blend-mode:multiply"/>`;
const sweep = (clip, op = 0.6) =>
  `<g clip-path="url(#${clip})"><g class="fx-sweep"><rect x="-34" y="-160" width="62" height="320" fill="url(#g-gloss)" opacity="${op}" transform="skewX(-20)"/></g></g>`;
const holo = (clip, op = 0.85, blend = 'multiply') =>
  `<g clip-path="url(#${clip})" style="mix-blend-mode:${blend}" opacity="${op}"><g class="fx-ptr"><g class="fx-holo"><rect x="-400" y="-160" width="800" height="320" fill="url(#g-rainbow)"/></g></g></g>`;
const sparkle = (x, y, s) =>
  `<path d="M${x},${y - s} L${f(x + s * 0.28)},${f(y - s * 0.28)} L${x + s},${y} L${f(x + s * 0.28)},${f(y + s * 0.28)} L${x},${y + s} L${f(x - s * 0.28)},${f(y + s * 0.28)} L${x - s},${y} L${f(x - s * 0.28)},${f(y - s * 0.28)} Z" fill="#FFFFFF"/>`;

/* ---------- the 10 stickers ---------- */
const ART = {
  // Reused from CassetteTextures.js (case 'day_one'): same box, colours and text; emoji bolt redrawn as a vector.
  day_one: () => `<defs><mask id="m-day" maskUnits="userSpaceOnUse" x="-130" y="-100" width="260" height="200">
        <rect x="-108" y="-40" width="216" height="80" rx="12" fill="none" stroke="#fff" stroke-width="5"/>
        <path d="${BOLT}" transform="translate(-68,-10) scale(1.05)" fill="#fff"/>
        <text class="t-mi ta-s" font-size="22" x="-52" y="-10" fill="#fff">DAY ONE</text>
      </mask></defs>
      <rect x="-108" y="-40" width="216" height="80" rx="12" fill="#141518"/>
      <rect x="-108" y="-40" width="216" height="80" rx="12" fill="none" stroke="url(#g-gold)" stroke-width="5"/>
      ${bolt(-68, -10, 1.05)}
      <text class="t-mi ta-s" font-size="22" x="-52" y="-10" fill="url(#g-gold)">DAY ONE</text>
      <text class="t-dm" font-weight="700" font-size="15" y="16" fill="#F2EEE2">FOUNDER EDITION</text>
      <g mask="url(#m-day)"><g class="fx-sweep"><rect x="-34" y="-160" width="62" height="320" fill="url(#g-gloss)" opacity=".95" transform="skewX(-20)"/></g></g>`,

  first_comment: () => {
    const d = 'M-84,-54 H84 Q104,-54 104,-34 V8 Q104,28 84,28 H-30 L-64,58 L-58,28 H-84 Q-104,28 -104,8 V-34 Q-104,-54 -84,-54 Z';
    return `<path d="${d}" fill="#FFFFFF" stroke="#141518" stroke-width="5" stroke-linejoin="round"/>
      <text class="t-pm" font-size="46" y="-16" fill="#E03131" transform="rotate(-4)">FIRST!</text>
      <text class="t-dm" font-weight="700" font-size="11" letter-spacing="2.2" y="13" fill="#6B6E76">COMMENT #1 · 0:01</text>
      ${badge(94, -50)}`;
  },

  early_bird: () => {
    let rays = '';
    for (let a = -160; a <= -20; a += 20) {
      const r = (a * Math.PI) / 180;
      rays += `<line x1="${f(Math.cos(r) * 36)}" y1="${f(8 + Math.sin(r) * 36)}" x2="${f(Math.cos(r) * 56)}" y2="${f(8 + Math.sin(r) * 56)}"/>`;
    }
    return `<defs><clipPath id="c-bird"><circle r="60"/></clipPath>
        <linearGradient id="g-dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF6A2B"/><stop offset=".6" stop-color="#FFA94D"/><stop offset="1" stop-color="#FFD98A"/></linearGradient>
        <path id="eb-bot" d="M-45,0 A45,45 0 0 0 45,0"/></defs>
      <circle r="68" fill="#F2EEE2"/>
      <g clip-path="url(#c-bird)">
        <rect x="-60" y="-60" width="120" height="70" fill="url(#g-dawn)"/>
        <g stroke="#FFF1B8" stroke-width="4" stroke-linecap="round" opacity=".85">${rays}</g>
        <circle cy="8" r="30" fill="#FFF1B8"/>
        <rect x="-60" y="8" width="120" height="52" fill="#141518"/>
        <g fill="#141518">
          <polygon points="-15,-8 -34,-16 -29,-1"/>
          <ellipse cx="-2" cy="-6" rx="16" ry="11.5"/>
          <circle cx="12" cy="-17" r="8.5"/>
          <polygon points="19,-20 29,-16.5 19,-13"/>
        </g>
        <path d="M-6,5 V8 M2,5 V8" stroke="#141518" stroke-width="2.4"/>
        <circle cx="14.5" cy="-19" r="1.8" fill="#F2EEE2"/>
        <path d="M27,-16 q6,5 1,10 q-5,5 2,9" fill="none" stroke="#7A4A22" stroke-width="3" stroke-linecap="round"/>
      </g>
      ${grain('c-bird', 0.2)}
      <circle r="60" fill="none" stroke="#141518" stroke-width="3"/>
      <text class="t-mi" font-size="11" letter-spacing=".6" fill="#FFD43B"><textPath href="#eb-bot" startOffset="50%">EARLY BIRD</textPath></text>
      ${badge(50, -50)}`;
  },

  grand_opening: () => {
    const sign = '<rect x="-108" y="-66" width="216" height="62" rx="6"/>';
    const ribL = 'M-118,6 H-5 L-11,22 H-118 Z';
    const ribR = 'M5,6 H118 V22 H-1 Z';
    const blades = '<polygon points="-3,36 -18,2 -12,0 3,33"/><polygon points="3,36 18,2 12,0 -3,33"/>';
    return `<g fill="#FFFFFF" stroke="#FFFFFF" stroke-width="16" stroke-linejoin="round">${sign}<path d="${ribL}"/><path d="${ribR}"/>${blades}<circle cx="-11" cy="47" r="9"/><circle cx="11" cy="47" r="9"/></g>
      <rect x="-108" y="-66" width="216" height="62" rx="6" fill="#141518"/>
      <rect x="-102" y="-60" width="204" height="50" rx="3" fill="none" stroke="#FFD43B" stroke-width="1.5"/>
      <text class="t-dm" font-weight="700" font-size="12.5" letter-spacing="3.5" y="-47" fill="#FFD43B">★ GRAND ★</text>
      <text class="t-mi" font-size="23" y="-24" fill="#F2EEE2">OPENING</text>
      <path d="${ribL}" fill="#E03131"/><path d="${ribR}" fill="#E03131"/>
      <path d="M-118,18 H-9.5 L-11,22 H-118 Z" fill="#A61E1E"/><path d="M0.5,18 H118 V22 H-1 Z" fill="#A61E1E"/>
      <g fill="#DCE3EE" stroke="#141518" stroke-width="2" stroke-linejoin="round">${blades}</g>
      <path d="M-2,35 L-7,40 M2,35 L7,40" stroke="#141518" stroke-width="4" stroke-linecap="round"/>
      <circle cx="-11" cy="47" r="8" fill="none" stroke="#E03131" stroke-width="5"/>
      <circle cx="11" cy="47" r="8" fill="none" stroke="#E03131" stroke-width="5"/>
      <circle cy="34.5" r="2.6" fill="#141518"/>
      ${badge(102, -62)}`;
  },

  beta_tester: () => `<defs><clipPath id="c-beta"><rect x="-112" y="-56" width="224" height="112" rx="8"/></clipPath></defs>
      <rect x="-112" y="-56" width="224" height="112" rx="8" fill="#0A100A"/>
      <rect x="-112" y="-56" width="224" height="22" fill="#F2EEE2" clip-path="url(#c-beta)"/>
      <text class="t-dm ta-s" font-weight="700" font-size="10.5" letter-spacing="2" x="-100" y="-45" fill="#141518">BUILD 0.1 · BETA</text>
      <g fill="none" stroke="#141518" stroke-width="1.6"><rect x="66" y="-49" width="8" height="8"/><rect x="80" y="-49" width="8" height="8"/><path d="M94,-49 l8,8 M102,-49 l-8,8"/></g>
      <g filter="url(#f-lcd)">
        <text class="t-vt ta-s" font-size="29" x="-100" y="-13" fill="#A8F07A">&gt; BETA_TESTER</text>
        <text class="t-vt ta-s" font-size="21" x="-100" y="11" fill="#A8F07A">BUGS FOUND: 042</text>
        <text class="t-vt ta-s" font-size="21" x="-100" y="33" fill="#A8F07A">&gt;</text>
        <rect class="blink" x="-88" y="25" width="10" height="16" fill="#A8F07A"/>
      </g>
      <rect x="-112" y="-56" width="224" height="112" fill="url(#p-scan)" clip-path="url(#c-beta)"/>
      <rect x="-112" y="-56" width="224" height="112" rx="8" fill="none" stroke="#F2EEE2" stroke-width="4"/>
      ${badge(96, 40)}`,

  first_in_line: () => {
    const d = 'M-118,-46 H-76 A6,6 0 0 0 -64,-46 H118 V46 H-64 A6,6 0 0 0 -76,46 H-118 Z';
    return `<defs><clipPath id="c-tix"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="#F2EEE2"/>
      <rect x="-118" y="-46" width="48" height="92" fill="#E03131" clip-path="url(#c-tix)"/>
      ${grain('c-tix', 0.2)}
      <line x1="-70" y1="-38" x2="-70" y2="38" stroke="#141518" stroke-width="2" stroke-dasharray="3 4"/>
      <text class="t-dm" font-weight="700" font-size="11" letter-spacing="2.6" fill="#F2EEE2" transform="translate(-94,0) rotate(-90)">ADMIT ONE</text>
      <text class="t-mi" font-size="24" x="27" y="-24" fill="#141518">FIRST</text>
      <text class="t-mi" font-size="12.5" letter-spacing="2.5" x="27" y="-1" fill="#141518">IN LINE</text>
      <g filter="url(#f-ink)" transform="translate(27,27) rotate(-7)">
        <rect x="-54" y="-14" width="108" height="28" rx="2" fill="none" stroke="#C92A2A" stroke-width="3"/>
        <text class="t-vt" font-size="27" fill="#C92A2A">N° 0001</text>
      </g>
      <path d="${d}" fill="none" stroke="#141518" stroke-width="1.5" opacity=".3"/>
      ${badge(106, -44)}`;
  },

  og: () => {
    const T = (attrs) => `<text class="t-mi" font-size="94" y="-10" ${attrs}>OG</text>`;
    return `<defs><clipPath id="c-og">${T('')}</clipPath>
        <radialGradient id="g-velvet" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".55"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient></defs>
      <g fill="#FFFFFF" stroke="#FFFFFF" stroke-width="20" stroke-linejoin="round">${T('')}<rect x="-76" y="34" width="152" height="26" rx="13"/></g>
      ${T('fill="none" stroke="url(#g-gold)" stroke-width="7" stroke-linejoin="round"')}
      ${T('fill="#17161B" filter="url(#f-flock)"')}
      <g clip-path="url(#c-og)" style="mix-blend-mode:screen"><g class="fx-ptr"><ellipse cx="-24" cy="-30" rx="78" ry="30" fill="url(#g-velvet)" opacity=".6"/></g></g>
      <rect x="-76" y="34" width="152" height="26" rx="13" fill="#141518" stroke="url(#g-gold)" stroke-width="2"/>
      ${bolt(-56, 47, 0.55, '#FFD43B')}
      <text class="t-dm" font-weight="700" font-size="11" letter-spacing="2.4" x="7" y="47" fill="#FFD43B">SINCE DAY ONE</text>`;
  },

  founders_seal: () => {
    const pts = [];
    for (let i = 0; i < 120; i++) {
      const t = (i / 120) * Math.PI * 2;
      const r = 58 + 3 * Math.sin(5 * t + 0.6) + 1.8 * Math.sin(11 * t + 1.9) + Math.sin(17 * t + 0.3)
        + 7 * Math.exp(-(((t - 2.2) / 0.13) ** 2)) + 5 * Math.exp(-(((t - 0.95) / 0.11) ** 2));
      pts.push(`${f(Math.cos(t) * r)},${f(Math.sin(t) * r)}`);
    }
    const blob = `M${pts.join(' L')} Z`;
    const leaf = (a) => {
      const r = (a * Math.PI) / 180, x = f(Math.cos(r) * 29), y = f(Math.sin(r) * 29);
      return `<ellipse cx="${x}" cy="${y}" rx="5.4" ry="2.4" transform="rotate(${f(a + 90 + (a > 90 ? 28 : -28))} ${x} ${y})"/>`;
    };
    let leaves = '';
    for (let a = 120; a <= 172; a += 13) leaves += leaf(a);
    for (let a = 60; a >= 8; a -= 13) leaves += leaf(a);
    const E = `<text class="t-dm" font-weight="700" font-size="9.5" letter-spacing="3"><textPath href="#fs-top" startOffset="50%">FOUNDERS</textPath></text>
        <text class="t-mi" font-size="30" y="-2">F</text>${leaves}
        <path d="${BOLT}" transform="translate(0.6,23) scale(.6)"/>`;
    return `<defs><clipPath id="c-seal"><path d="${blob}"/></clipPath>
        <path id="fs-top" d="M-33,0 A33,33 0 0 1 33,0"/>
        <radialGradient id="g-wax" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#E8474C"/><stop offset=".5" stop-color="#B5161D"/><stop offset="1" stop-color="#7A0B10"/></radialGradient>
        <linearGradient id="g-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F06A6E"/><stop offset=".5" stop-color="#B5161D"/><stop offset="1" stop-color="#5E070B"/></linearGradient></defs>
      <g transform="translate(0,-12)">
        <g fill="#141518" stroke="url(#g-gold)" stroke-width="2" stroke-linejoin="round">
          <path d="M-30,24 L-8,32 L-30,96 L-40,84 L-54,90 Z"/>
          <path d="M30,24 L8,32 L30,96 L40,84 L54,90 Z"/>
        </g>
        <path d="${blob}" fill="url(#g-wax)"/>
        <circle r="45" fill="#A9161C"/>
        <circle r="45" fill="none" stroke="url(#g-rim)" stroke-width="3"/>
        <g transform="translate(1.1,1.3)" fill="#5E080C">${E}</g>
        <g transform="translate(-.8,-.9)" fill="#F47A7E" opacity=".7">${E}</g>
        <g fill="#A9161C">${E}</g>
        <ellipse cx="-26" cy="-38" rx="15" ry="5.5" fill="#FFFFFF" opacity=".4" transform="rotate(-32 -26 -38)" filter="url(#f-blur3)"/>
        ${sweep('c-seal', 0.4)}
      </g>`;
  },

  first_pressing: () => {
    let grooves = '';
    for (let r = 36, k = 0; r <= 71; r += 2.3, k++) {
      grooves += `<circle r="${f(r)}" stroke="${k % 2 ? '#FFF1B8' : '#5E4209'}" stroke-opacity="${k % 2 ? 0.22 : 0.32}"/>`;
    }
    const cones = (w, fill, filt, op) =>
      `<path d="M0,0 L-96,-${w} L-96,${w} Z M0,0 L96,-${w} L96,${w} Z" fill="${fill}" filter="url(#${filt})" opacity="${op}"/>`;
    return `<defs><mask id="m-groove" maskUnits="userSpaceOnUse" x="-130" y="-100" width="260" height="200"><circle r="72" fill="#fff"/><circle r="34" fill="#000"/></mask></defs>
      <circle r="74" fill="url(#g-gold)"/>
      <g fill="none" stroke-width=".8">${grooves}</g>
      <g mask="url(#m-groove)" style="mix-blend-mode:overlay"><g class="fx-osc"><g class="fx-turn">${cones(30, 'url(#g-spectrum)', 'f-blur6', 0.95)}</g></g></g>
      <g mask="url(#m-groove)" style="mix-blend-mode:screen"><g class="fx-osc"><g class="fx-turn">${cones(5, '#FFFFFF', 'f-blur3', 0.65)}</g></g></g>
      <circle r="74" fill="none" stroke="#5E4209" stroke-width="2"/>
      <circle r="72.5" fill="none" stroke="#FFF1B8" stroke-width="1" opacity=".6"/>
      <circle r="33" fill="#141518"/>
      <circle r="33" fill="none" stroke="url(#g-gold)" stroke-width="2"/>
      <text class="t-mi" font-size="16" y="-14" fill="url(#g-gold)">1ST</text>
      <circle r="3" fill="#000000" stroke="#FFD43B" stroke-width=".8"/>
      <text class="t-dm" font-weight="700" font-size="8" letter-spacing="1.6" y="12" fill="#F2EEE2">PRESSING</text>
      ${bolt(0.6, 24, 0.42, '#FFD43B')}`;
  },

  numero_uno: () => {
    const parts = `<rect x="-34" y="-84" width="32" height="88" rx="16"/>
        <rect x="-46" y="-22" width="92" height="74" rx="24"/>
        <rect x="-60" y="2" width="44" height="22" rx="11" transform="rotate(-18 -38 13)"/>
        <rect x="-38" y="44" width="76" height="32" rx="5"/>`;
    const groups = { a: '', b: '', c: '' };
    const pal = ['#FFFFFF', '#FFFFFF', '#FFF1B8', '#FFE885', '#FF9EBB', '#9ED8FF', '#9CFFCE'];
    for (let i = 0; i < 110; i++) {
      const x = f(-62 + rnd() * 110), y = f(-86 + rnd() * 160), r = f(0.7 + rnd() * 1.5);
      groups[['a', 'b', 'c'][i % 3]] += `<circle cx="${x}" cy="${y}" r="${r}" fill="${pal[Math.floor(rnd() * pal.length)]}"/>`;
    }
    return `<defs><clipPath id="c-uno">${parts}</clipPath></defs>
      <g transform="rotate(-7) translate(4,-2)">
        <g fill="#FFFFFF" stroke="#FFFFFF" stroke-width="22" stroke-linejoin="round">${parts}</g>
        <g fill="#5E4209" stroke="#5E4209" stroke-width="7" stroke-linejoin="round">${parts}</g>
        <rect x="-72" y="-92" width="134" height="174" fill="url(#g-gold)" clip-path="url(#c-uno)"/>
        <rect x="-38" y="52" width="76" height="4" fill="#141518"/>
        ${holo('c-uno', 0.45)}
        <!-- clip on each animated group: Chrome lets a composited opacity animation escape an ancestor's clip-path -->
        <g class="tw tw-a" clip-path="url(#c-uno)">${groups.a}${sparkle(-20, -60, 6)}${sparkle(30, 30, 5)}</g>
        <g class="tw tw-b" clip-path="url(#c-uno)">${groups.b}${sparkle(24, -10, 7)}${sparkle(-30, 40, 4)}</g>
        <g class="tw tw-c" clip-path="url(#c-uno)">${groups.c}${sparkle(-12, -30, 5)}${sparkle(36, 8, 4)}</g>
        ${sweep('c-uno', 0.7)}
        <text class="t-mi" font-size="34" x="3" y="13" fill="#141518" stroke="#141518" stroke-width="6" stroke-linejoin="round">#1</text>
        <text class="t-mi" font-size="34" x="3" y="13" fill="#E03131">#1</text>
      </g>
      <path d="M-112,50 H112 L101,64 L112,78 H-112 L-101,64 Z" fill="#141518" stroke="#FFD43B" stroke-width="2" stroke-linejoin="round"/>
      <text class="t-mi" font-size="13" letter-spacing="1.6" y="64" fill="#FFD43B">NUMERO UNO</text>
      ${badge(-90, -60)}`;
  },
};

/* ---------- data ---------- */
const TIERS = [
  { id: 'garanti', name: 'Garanti', color: '#F2EEE2' },
  { id: 'common', name: 'Common', color: '#9EA4B0' },
  { id: 'uncommon', name: 'Uncommon', color: '#3FE08C' },
  { id: 'rare', name: 'Rare', color: '#4E8EFF' },
  { id: 'epic', name: 'Epic', color: '#B27AFF' },
  { id: 'legendary', name: 'Legendary', color: '#FFD43B' },
  { id: 'mythic', name: 'Mythic', color: '#FF4D79' },
];

// code = fx key used by the 3D sticker shader (catalog.js `fx`); isNew = not in the shader yet
const FX = {
  'Dorure à chaud': { code: 'gold_foil', desc: "Feuille d'or, un reflet passe sur l'éclair et le texte." },
  'Vinyle': { code: 'vinyl', desc: 'Vinyle imprimé, finition satinée.' },
  'Papier mat': { code: 'matte', desc: 'Papier imprimé, grain visible.' },
  'Vinyle découpé': { code: 'diecut', desc: 'Découpé à la forme, contour blanc.' },
  'Rétroéclairé': { code: 'lcd', desc: 'Écran vert lumineux, le curseur clignote.' },
  'Tampon encreur': { code: 'stamp', desc: 'Encre irrégulière, le papier perce dans les manques.' },
  'Flocage velours': { code: 'flock', isNew: true, desc: "Lettres en velours noir, un reflet doux suit l'inclinaison." },
  'Cire à cacheter': { code: 'wax', isNew: true, desc: 'Cire brillante, motif pressé en relief dans la masse.' },
  'Sillons irisés': { code: 'grooves', isNew: true, desc: "Un reflet arc-en-ciel tourne dans les sillons selon l'angle." },
  'Or holo pailleté': { code: 'holo_glitter', desc: 'Mousse dorée, holographique et pailletée.' },
};

// rate = drop rate per cassette, in % (null = granted, not rolled)
const STICKERS = [
  { id: 'day_one', name: 'Day One', fromCode: true, tier: 'garanti', fx: 'Dorure à chaud', rate: null, desc: "Collé d'office sur la première cassette de chaque compte créé pendant la fenêtre." },

  { id: 'first_comment', name: 'First!', tier: 'common', fx: 'Vinyle', rate: 1.0, desc: 'Le premier commentaire sous la vidéo, posté à 0:01.' },
  { id: 'early_bird', name: 'Early Bird', tier: 'common', fx: 'Papier mat', rate: 0.85, desc: "L'oiseau du matin, une bande magnétique au bec." },
  { id: 'grand_opening', name: 'Grand Opening', tier: 'common', fx: 'Vinyle découpé', rate: 0.7, desc: "Inauguration du vidéoclub, le ruban vient d'être coupé." },

  { id: 'beta_tester', name: 'Beta Tester', tier: 'uncommon', fx: 'Rétroéclairé', rate: 0.5, desc: 'Terminal de la build 0.1, 42 bugs trouvés.' },
  { id: 'first_in_line', name: 'First in Line', tier: 'uncommon', fx: 'Tampon encreur', rate: 0.4, desc: "Ticket d'entrée tamponné N° 0001." },

  { id: 'og', name: 'OG', tier: 'rare', fx: 'Flocage velours', rate: 0.35, desc: "Lettres en velours cerclées d'or, « since day one »." },

  { id: 'founders_seal', name: 'Founders Seal', tier: 'epic', fx: 'Cire à cacheter', rate: 0.14, desc: 'Sceau de cire rouge du club des fondateurs, sur deux rubans.' },

  { id: 'first_pressing', name: 'First Pressing', tier: 'legendary', fx: 'Sillons irisés', rate: 0.05, desc: "Disque d'or du premier pressage." },

  { id: 'numero_uno', name: 'Numero Uno', tier: 'mythic', fx: 'Or holo pailleté', rate: 0.01, desc: 'La main en mousse #1 des tribunes, en or.' },
];

if (STICKERS.length !== 10) throw new Error('count ' + STICKERS.length);
const DROPS = STICKERS.filter((s) => s.rate !== null);
const POOL = f(DROPS.reduce((a, s) => a + s.rate, 0));
if (Math.abs(POOL - 4) > 1e-9) throw new Error('pool = ' + POOL);

/* ---------- maths ---------- */
const pBooster = (r) => 1 - (1 - r / 100) ** CASSETTES_PER_BOOSTER;
const pWindow = (r, pace) => 1 - (1 - r / 100) ** (CASSETTES_PER_BOOSTER * pace * DAYS);
const stats = (pace) => {
  const n = CASSETTES_PER_BOOSTER * pace * DAYS;
  const noMythic = DROPS.filter((s) => s.tier !== 'mythic').reduce((a, s) => a * pWindow(s.rate, pace), 1);
  const all = DROPS.reduce((a, s) => a * pWindow(s.rate, pace), 1);
  return { expected: Math.round((POOL / 100) * n), noMythic, all };
};

const nb = '&#8239;';
const frFmt = (n) => String(n).replace('.', ',');
const rateTxt = (r) => `${r.toFixed(2).replace('.', ',')}${nb}%`;
const chanceTxt = (p) => {
  if (p >= 0.995) return `&gt;${nb}99${nb}%`;
  if (p < 0.1) return `${(p * 100).toFixed(1).replace('.', ',')}${nb}%`;
  return `${Math.round(p * 100)}${nb}%`;
};
const maxRate = Math.max(...DROPS.map((s) => s.rate));
const tierOf = (id) => TIERS.find((t) => t.id === id);

/* ---------- html ---------- */
const svgFor = (s, i) =>
  `<div class="stk" data-id="${s.id}"><svg viewBox="-130 -100 260 200" role="img" aria-label="Sticker ${s.name}" style="--d:${-((i * 0.83) % 5).toFixed(2)}s">${ART[s.id]()}</svg></div>`;

const tierSummary = TIERS.filter((t) => t.id !== 'garanti').map((t) => {
  const list = STICKERS.filter((s) => s.tier === t.id);
  const sum = f(list.reduce((a, s) => a + s.rate, 0));
  const fx = [...new Set(list.map((s) => s.fx))].join(', ');
  return { ...t, n: list.length, sum, fx };
});

const rowsHtml = TIERS.map((t) => {
  const list = STICKERS.filter((s) => s.tier === t.id);
  const meta = t.id === 'garanti'
    ? '1 sticker · hors tirage'
    : `${list.length} sticker${list.length > 1 ? 's' : ''} · ${rateTxt(tierSummary.find((x) => x.id === t.id).sum)} par cassette`;
  const head = `<tr class="tier-row" style="--tc:${t.color}"><th colspan="7" scope="rowgroup"><span class="tier-dot"></span>${t.name}<span class="tier-meta">${meta}</span></th></tr>`;
  const rows = list.map((s) => {
    const i = STICKERS.indexOf(s);
    const fx = FX[s.fx];
    const granted = s.rate === null;
    const drop = granted
      ? '<div class="pct pct-word">Offert</div><div class="rate-sub">1re cassette du compte</div>'
      : `<div class="pct">${rateTxt(s.rate)}</div><div class="bar" aria-hidden="true"><i style="width:${f((s.rate / maxRate) * 100)}%"></i></div>`;
    const freq = granted
      ? '<span class="freq-k">Reçu au</span><b class="b-word">1er booster</b>'
      : `<span class="freq-k">1 booster sur</span><b>${Math.round(1 / pBooster(s.rate)).toLocaleString('fr-FR').replace(/ | /g, nb)}</b>`;
    const chance = granted
      ? `<span class="freq-k">Avant la fermeture</span><b>100${nb}%</b>`
      : `<span class="freq-k">Avant la fermeture</span><b class="ch" data-rate="${s.rate}">${chanceTxt(pWindow(s.rate, DEFAULT_PACE))}</b>`;
    return `<tr class="s-row" style="--tc:${t.color}">
      <td class="c-vis"><div class="vis">${svgFor(s, i)}</div></td>
      <td class="c-name"><div class="nm">${s.name}</div><div class="meta"><code>${s.id}</code><span class="st ${s.fromCode ? 'st-poc' : 'st-new'}">${s.fromCode ? 'Repris du code' : 'Nouveau'}</span></div><p class="desc">${s.desc}</p></td>
      <td class="c-rar"><span class="pill">${t.name}</span></td>
      <td class="c-fx"><div class="fx-name">${s.fx}</div><div class="fx-desc">${fx.desc}</div><div class="fx-code"><code>${fx.code}</code>${fx.isNew ? '<span class="st st-fx">Effet à créer</span>' : ''}</div></td>
      <td class="c-drop">${drop}</td>
      <td class="c-freq">${freq}</td>
      <td class="c-chance">${chance}</td>
    </tr>`;
  }).join('');
  return `<tbody>${head}${rows}</tbody>`;
}).join('');

const distBar = tierSummary.map((t) => `<span class="seg" style="--tc:${t.color};flex-grow:${t.sum}" title="${t.name} · ${frFmt(t.sum)} %"></span>`).join('');
const legend = tierSummary.map((t) => `<li style="--tc:${t.color}"><span class="tier-dot"></span><b>${t.name}</b><span class="lg-n">${t.n} · ${rateTxt(t.sum)}</span><span class="lg-fx">${t.fx}</span></li>`).join('');
const distLabel = tierSummary.map((t) => `${t.name} ${frFmt(t.sum)} %`).join(', ');

const s0 = stats(DEFAULT_PACE);
const paceInputs = PACES.map((p) => `<label class="seg-opt"><input type="radio" name="pace" id="pace-${p}" value="${p}"${p === DEFAULT_PACE ? ' checked' : ''}><span>${p} booster${p > 1 ? 's' : ''} / jour${p === 6 ? '<small>recharge gratuite max</small>' : ''}</span></label>`).join('');

const sharedDefs = `<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="g-gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="g-rainbow" x1="0" y1="0" x2="1" y2=".3">${['#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB'].map((c, i, a) => `<stop offset="${f(i / (a.length - 1))}" stop-color="${c}"/>`).join('')}</linearGradient>
  <linearGradient id="g-spectrum" x1="0" y1="0" x2="1" y2="0">${['#FF2E5B', '#FFB020', '#FFF06A', '#2EE07A', '#2EA8FF', '#8A5CFF', '#FF2E5B', '#FFB020', '#FFF06A', '#2EE07A', '#2EA8FF', '#8A5CFF'].map((c, i, a) => `<stop offset="${f(i / (a.length - 1))}" stop-color="${c}"/>`).join('')}</linearGradient>
  <linearGradient id="g-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8C6A2E"/><stop offset=".28" stop-color="#F4DC97"/><stop offset=".48" stop-color="#A8823A"/><stop offset=".66" stop-color="#FFF1B8"/><stop offset=".84" stop-color="#B88922"/><stop offset="1" stop-color="#8C6A2E"/></linearGradient>
  <pattern id="p-scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.6" fill="#000" opacity=".3"/></pattern>
  <filter id="f-grain" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix type="saturate" values="0"/></filter>
  <filter id="f-ink" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="11" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.6 0 0 0 2.05" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
  <filter id="f-lcd" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="b"/><feFlood flood-color="#A8F07A" flood-opacity=".75"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="f-flock" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 -.24" result="s"/><feComposite in="s" in2="d" operator="in" result="s2"/><feMerge><feMergeNode in="d"/><feMergeNode in="s2"/></feMerge></filter>
  <filter id="f-blur3" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="f-blur6" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="6"/></filter>
</defs></svg>`;

const html = `<meta charset="utf-8">
<title>Stickers Founder MemeMasters</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Michroma&family=Permanent+Marker&family=VT323&display=swap">
<style>
/* Layout: same skeleton as collection-permanente.html (header, pool split, table grouped by rarity) plus a player-pace selector
   that drives the "avant la fermeture" column. Single dark look on purpose: POC palette (web/styles.css), stickers live on dark cases. */
:root {
  --bg: #141518;
  --bg-spot: #2a2619;
  --panel: #1f2126;
  --line: #33363d;
  --line-soft: #262830;
  --text: #e8e6e1;
  --dim: #a29f97;
  --yellow: #ffd43b;
  --cream: #f2eee2;
  --lcd-green: #a8f07a;
  --f-display: 'Michroma', 'Eurostile', 'Arial Black', sans-serif;
  --f-body: 'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --f-lcd: 'VT323', ui-monospace, 'SFMono-Regular', monospace;
  --f-marker: 'Permanent Marker', 'Comic Sans MS', cursive;
  color-scheme: dark;
}
* { box-sizing: border-box; }
body {
  background-color: var(--bg);
  background-image: radial-gradient(120% 36rem at 50% 0%, var(--bg-spot) 0%, var(--bg) 70%);
  background-repeat: no-repeat;
  color: var(--text);
  font-family: var(--f-body);
  font-size: 15px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
.defs { position: absolute; width: 0; height: 0; overflow: hidden; }
.page {
  max-width: 1240px;
  margin: 0 auto;
  padding-block: 44px 72px;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  display: grid;
  gap: 36px;
}

/* header */
.eyebrow { font-weight: 700; font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: var(--dim); margin: 0 0 14px; display: flex; align-items: center; gap: 10px; }
.eyebrow svg { width: 14px; height: 20px; flex: none; }
h1 { font-family: var(--f-display); font-weight: 400; font-size: clamp(26px, 4.6vw, 44px); line-height: 1.15; letter-spacing: .01em; margin: 0 0 14px; text-wrap: balance; }
.lead { margin: 0; max-width: 64ch; color: var(--text); font-size: 17px; }
.lead b { color: var(--yellow); font-weight: 700; }

/* pool split */
.pool { display: grid; gap: 14px; }
.pool-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 16px; }
.pool h2, .pace h2, .notes h2 { font-family: var(--f-display); font-weight: 400; font-size: 14px; letter-spacing: .08em; margin: 0; text-transform: uppercase; }
.pool-cap { font-size: 13px; color: var(--dim); margin: 0; }
.dist { display: flex; height: 16px; border-radius: 3px; overflow: hidden; gap: 2px; background: var(--panel); }
.dist .seg { background: var(--tc); min-width: 4px; flex-basis: 0; }
.legend { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 24px; }
.legend li { display: grid; grid-template-columns: auto auto 1fr; align-items: baseline; column-gap: 8px; min-width: 0; }
.legend b { font-weight: 700; color: var(--tc); }
.lg-n { font-family: var(--f-lcd); font-size: 19px; color: var(--text); font-variant-numeric: tabular-nums; }
.lg-fx { grid-column: 2 / -1; font-size: 13px; color: var(--dim); }
.tier-dot { width: 10px; height: 10px; border-radius: 2px; background: var(--tc); display: inline-block; flex: none; transform: translateY(-1px); }

/* pace selector */
.pace { display: grid; gap: 14px; padding: 18px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); }
.pace-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; }
.seg-ctl { display: flex; flex-wrap: wrap; gap: 6px; border: 0; margin: 0; padding: 0; min-width: 0; }
.seg-opt { position: relative; }
.seg-opt input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.seg-opt span { display: grid; place-items: center; min-height: 44px; padding: 6px 14px; border: 1px solid var(--line); border-radius: 4px; font-weight: 700; font-size: 14px; color: var(--text); text-align: center; line-height: 1.2; cursor: pointer; transition: background .15s, color .15s, border-color .15s; }
.seg-opt small { display: block; font-weight: 500; font-size: 11px; color: var(--dim); }
.seg-opt input:checked + span { background: var(--yellow); border-color: var(--yellow); color: #141518; }
.seg-opt input:checked + span small { color: #141518; }
.seg-opt input:focus-visible + span { outline: 2px solid var(--yellow); outline-offset: 2px; }
.seg-opt:hover input:not(:checked) + span { border-color: var(--dim); }
.tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 0; }
.tile { display: grid; gap: 2px; min-width: 0; }
.tile dt { font-size: 13px; color: var(--dim); }
.tile dd { margin: 0; font-family: var(--f-lcd); font-size: 40px; line-height: 1; font-variant-numeric: tabular-nums; color: var(--text); }
.pace-cap { margin: 0; font-size: 13px; color: var(--dim); }

.hint { margin: -14px 0 0; font-size: 13px; color: var(--dim); }

/* table */
.tbl-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
thead th { font-size: 11px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--dim); text-align: left; padding: 0 12px 10px; border-bottom: 1px solid var(--line); white-space: nowrap; }
td { padding: 16px 12px; border-bottom: 1px solid var(--line-soft); vertical-align: middle; }
.tier-row th { text-align: left; padding: 30px 12px 10px; border-bottom: 1px solid var(--line); font-family: var(--f-display); font-weight: 400; font-size: 13px; letter-spacing: .1em; text-transform: uppercase; color: var(--tc); }
.tier-row th .tier-dot { margin-right: 10px; }
.tier-meta { font-family: var(--f-body); font-size: 13px; letter-spacing: 0; text-transform: none; color: var(--dim); margin-left: 14px; }
.c-vis { width: 212px; padding-left: 0; }
.vis {
  width: 196px;
  max-width: 100%;
  aspect-ratio: 260 / 200;
  border-radius: 6px;
  border: 1px solid var(--line);
  background:
    linear-gradient(112deg, transparent 0 58%, rgba(255,255,255,.055) 58% 66%, transparent 66%),
    linear-gradient(135deg, #2b2e35, #1a1c21);
  display: grid;
  place-items: center;
  padding: 6px;
}
.c-name { min-width: 200px; }
.nm { font-weight: 700; font-size: 17px; line-height: 1.25; }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 4px; }
code { font-family: var(--f-lcd); font-size: 17px; color: var(--lcd-green); line-height: 1; }
.st { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; padding: 2px 7px; border-radius: 3px; line-height: 1.4; }
.st-poc { color: var(--dim); border: 1px solid var(--line); }
.st-new { color: #141518; background: var(--yellow); }
.st-fx { color: var(--cream); border: 1px dashed var(--dim); }
.desc { margin: 6px 0 0; font-size: 14px; color: var(--dim); max-width: 40ch; }
.pill { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--tc); border: 1px solid var(--tc); background: color-mix(in srgb, var(--tc) 13%, transparent); padding: 3px 8px; border-radius: 3px; white-space: nowrap; }
.c-fx { min-width: 170px; }
.fx-name { font-weight: 700; font-size: 15px; }
.fx-desc { font-size: 13px; color: var(--dim); max-width: 28ch; }
.fx-code { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-top: 6px; }
.fx-code code { font-size: 16px; }
.c-drop { width: 140px; }
.pct { font-family: var(--f-lcd); font-size: 30px; line-height: 1; font-variant-numeric: tabular-nums; }
.pct-word { color: var(--cream); }
.rate-sub { font-size: 12px; color: var(--dim); margin-top: 4px; }
.bar { margin-top: 6px; height: 6px; background: var(--bg); border-radius: 3px; overflow: hidden; }
.bar i { display: block; height: 100%; min-width: 2px; background: var(--tc); border-radius: 3px; }
.c-freq, .c-chance { width: 118px; white-space: nowrap; }
.freq-k { display: block; font-size: 12px; color: var(--dim); }
.c-freq b, .c-chance b { font-family: var(--f-lcd); font-weight: 400; font-size: 30px; line-height: 1; font-variant-numeric: tabular-nums; }
.b-word { color: var(--cream); }
.c-chance b { color: var(--text); }

/* stickers */
.stk { width: 100%; perspective: 700px; touch-action: pan-y; }
.stk svg {
  display: block; width: 100%; height: auto; overflow: visible;
  filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 8px 10px rgba(0,0,0,.25));
  transform: rotateY(calc(var(--px, 0) * 16deg)) rotateX(calc(var(--py, 0) * -12deg)) scale(var(--sc, 1));
  transition: transform .3s ease-out;
}
.stk.is-tilt svg { --sc: 1.05; transition: transform .08s linear; }
.stk[data-id="day_one"] svg, .stk[data-id="first_pressing"] svg { filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 0 14px rgba(255,212,59,.22)); }
.stk[data-id="numero_uno"] svg { filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 0 18px rgba(255,212,59,.35)); }
.stk text { text-anchor: middle; dominant-baseline: central; }
.stk .ta-s { text-anchor: start; }
.t-mi { font-family: var(--f-display); }
.t-dm { font-family: var(--f-body); }
.t-vt { font-family: var(--f-lcd); }
.t-pm { font-family: var(--f-marker); }

.fx-sweep { animation: sweep 5.2s ease-in-out infinite; animation-delay: var(--d, 0s); transform: translateX(-300px); }
@keyframes sweep { 0% { transform: translateX(-300px); } 55%, 100% { transform: translateX(300px); } }
.fx-holo { animation: holo 7s ease-in-out infinite alternate; animation-delay: var(--d, 0s); }
@keyframes holo { from { transform: translateX(-130px); } to { transform: translateX(130px); } }
.fx-ptr { transform: translateX(calc(var(--px, 0) * 110px)); transition: transform .3s ease-out; }
.fx-osc, .fx-turn { transform-box: view-box; transform-origin: 0 0; }
.fx-osc { animation: osc 6s ease-in-out infinite alternate; animation-delay: var(--d, 0s); }
@keyframes osc { from { transform: rotate(-16deg); } to { transform: rotate(16deg); } }
.fx-turn { transform: rotate(calc(var(--px, 0) * 60deg)); transition: transform .3s ease-out; }
.blink { animation: blink 1.1s steps(1) infinite; }
@keyframes blink { 50% { opacity: 0; } }
.tw { animation: tw 1.9s ease-in-out infinite; }
.tw-b { animation-delay: -.63s; }
.tw-c { animation-delay: -1.26s; }
@keyframes tw { 0%, 100% { opacity: .15; } 50% { opacity: 1; } }

@media (prefers-reduced-motion: reduce) {
  .fx-sweep, .fx-holo, .fx-osc, .blink, .tw { animation: none; }
  .fx-sweep { transform: translateX(-30px); }
  .tw { opacity: .7; }
  .stk svg, .fx-ptr, .fx-turn { transition: none; }
}

/* notes */
.notes { display: grid; gap: 12px; max-width: 80ch; }
.notes ul { margin: 0; padding-left: 18px; display: grid; gap: 8px; color: var(--dim); font-size: 14px; }
.notes b { color: var(--text); }
.notes code { font-size: 16px; }

:focus-visible { outline: 2px solid var(--yellow); outline-offset: 2px; }

@media (max-width: 900px) {
  .legend { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
/* the 7-column table needs ~1100px; below that each row becomes a card */
@media (max-width: 1080px) {
  .tbl-wrap { overflow: visible; }
  thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  table, tbody, tr, td, th { display: block; }
  .tier-row th { padding: 26px 0 10px; }
  .tier-meta { display: block; margin: 4px 0 0; }
  tr.s-row {
    display: grid;
    grid-template-columns: 196px minmax(0, 1fr) minmax(0, 1fr);
    grid-template-areas: "vis name name" "vis rar rar" "vis fx fx" "drop freq chance";
    column-gap: 18px;
    row-gap: 8px;
    padding: 16px 0;
    border-bottom: 1px solid var(--line-soft);
  }
  tr.s-row td { border: 0; padding: 0; width: auto; min-width: 0; white-space: normal; }
  .c-vis { grid-area: vis; align-self: start; }
  .c-name { grid-area: name; }
  .c-rar { grid-area: rar; }
  .c-fx { grid-area: fx; }
  .c-drop { grid-area: drop; }
  .c-freq { grid-area: freq; align-self: end; }
  .c-chance { grid-area: chance; align-self: end; }
}
@media (max-width: 760px) {
  tr.s-row { grid-template-columns: 132px minmax(0, 1fr) minmax(0, 1fr); column-gap: 14px; }
  .vis { width: 132px; }
  .c-freq b, .c-chance b, .pct { font-size: 26px; }
  .desc { font-size: 13px; }
  .legend { grid-template-columns: minmax(0, 1fr); }
  .tiles { grid-template-columns: minmax(0, 1fr); }
  .tile { grid-template-columns: minmax(0, 1fr) auto; align-items: baseline; }
  .tile dd { font-size: 32px; }
}
</style>

${sharedDefs}

<main class="page">
  <header>
    <p class="eyebrow"><svg viewBox="-8 -12 16 24" aria-hidden="true"><path d="${BOLT}" fill="#FFD43B"/></svg>MemeMasters · Stickers de case · Collection limitée · 23/11/2026</p>
    <h1>Collection Founder</h1>
    <p class="lead">Les 10 stickers des 4 premiers mois de l'app. <b>Day One est offert</b> à chaque compte créé pendant cette fenêtre, les <b>9 autres tombent dans les boosters</b>. À la fermeture, plus aucun ne tombe : ceux déjà collés sur une case restent la preuve d'avoir été là au début.</p>
  </header>

  <section class="pool" aria-labelledby="pool-title">
    <div class="pool-head">
      <h2 id="pool-title">Répartition des 9 stickers tirés</h2>
      <p class="pool-cap">${rateTxt(POOL)} par cassette au total. Barre à l'échelle ; Mythic élargi à 4&#8239;px pour rester visible.</p>
    </div>
    <div class="dist" role="img" aria-label="${distLabel}">${distBar}</div>
    <ul class="legend">${legend}</ul>
  </section>

  <section class="pace" aria-labelledby="pace-title">
    <div class="pace-head">
      <h2 id="pace-title">Ce qu'un founder récupère en 4 mois</h2>
      <fieldset class="seg-ctl"><legend class="defs">Rythme du joueur</legend>${paceInputs}</fieldset>
    </div>
    <dl class="tiles">
      <div class="tile"><dt>Stickers Founder reçus</dt><dd id="st-exp">≈ ${s0.expected}</dd></div>
      <div class="tile"><dt>Tout sauf Numero Uno</dt><dd id="st-nomyth">${chanceTxt(s0.noMythic)}</dd></div>
      <div class="tile"><dt>Collection complète</dt><dd id="st-all">${chanceTxt(s0.all)}</dd></div>
    </dl>
    <p class="pace-cap">Sur ${DAYS} jours, 5 cassettes par booster. Day One compté comme acquis. Les chances de la dernière colonne du tableau suivent ce réglage.</p>
  </section>

  <p class="hint">Survolez un sticker (ou glissez dessus au doigt) pour incliner la case et voir l'effet bouger.</p>

  <div class="tbl-wrap">
    <table>
      <thead><tr><th scope="col">Visuel</th><th scope="col">Sticker</th><th scope="col">Rareté</th><th scope="col">Effet</th><th scope="col">Taux / cassette</th><th scope="col">Fréquence ≈</th><th scope="col">Avant la fermeture</th></tr></thead>
      ${rowsHtml}
    </table>
  </div>

  <section class="notes" aria-labelledby="notes-title">
    <h2 id="notes-title">Règles proposées et branchement</h2>
    <ul>
      <li><b>Fenêtre</b> : 4 mois à partir du lancement (${DAYS} jours). Les 9 stickers tirés se branchent comme des saisonniers : lignes <code>seasonal</code> de la table <code>stickers</code>, avec <code>starts_at</code> et <code>ends_at</code> sur la fenêtre. Le tirage indépendant sur chaque cassette existe déjà.</li>
      <li><b>Day One</b> : le sticker conditionnel <code>day_one</code> (condition <code>day_one_founder</code>) existe déjà, inactif. Reste à coder la condition proposée : la première cassette d'un compte créé pendant la fenêtre. Son éclair est redessiné en vecteur ; le code utilise l'emoji ⚡.</li>
      <li><b>Taux</b> : même échelle que la collection permanente (Mythic à 0,01&#8239;%, comme Master Tape). Le pool Founder pèse ${rateTxt(POOL)} par cassette contre 10&#8239;% pour la permanente : pendant la fenêtre, environ 2 stickers tirés sur 7 sont Founder.</li>
      <li><b>Calcul des chances</b> : tirages indépendants sur chaque cassette. Le plafond de 3 stickers par case ne change rien en pratique : moins d'une case sur 10&#8239;000 recevrait un 4e sticker.</li>
      <li><b>Effets</b> : 7 existent déjà dans le shader 3D (<code>vinyl</code>, <code>matte</code>, <code>diecut</code>, <code>lcd</code>, <code>stamp</code>, <code>gold_foil</code>, <code>holo_glitter</code>). 3 sont à créer : <code>flock</code>, <code>wax</code>, <code>grooves</code>.</li>
      <li><b>Signature</b> : chaque sticker porte l'éclair doré de Day One, pour reconnaître la collection d'un coup d'œil sur une case.</li>
      <li><b>À valider</b> : taux, durée et condition de Day One avec le game design ; les 9 tracés et les 3 nouveaux effets avec la scène 3D.</li>
    </ul>
  </section>
</main>

<script>
(() => {
  const DAYS = ${DAYS}, CPB = ${CASSETTES_PER_BOOSTER};
  const RATES = ${JSON.stringify(DROPS.map((s) => ({ r: s.rate, m: s.tier === 'mythic' })))};
  const nb = '\\u202f';
  const fmt = (p) => p >= 0.995 ? '>' + nb + '99' + nb + '%' : p < 0.1 ? (p * 100).toFixed(1).replace('.', ',') + nb + '%' : Math.round(p * 100) + nb + '%';
  const pw = (r, pace) => 1 - Math.pow(1 - r / 100, CPB * pace * DAYS);
  const apply = (pace) => {
    document.querySelectorAll('.ch').forEach((el) => { el.textContent = fmt(pw(parseFloat(el.dataset.rate), pace)); });
    const total = RATES.reduce((a, x) => a + x.r, 0);
    const noM = RATES.filter((x) => !x.m).reduce((a, x) => a * pw(x.r, pace), 1);
    const all = RATES.reduce((a, x) => a * pw(x.r, pace), 1);
    document.getElementById('st-exp').textContent = '≈ ' + Math.round(total / 100 * CPB * pace * DAYS);
    document.getElementById('st-nomyth').textContent = fmt(noM);
    document.getElementById('st-all').textContent = fmt(all);
  };
  document.querySelectorAll('input[name="pace"]').forEach((el) => el.addEventListener('change', () => apply(Number(el.value))));
  const checked = document.querySelector('input[name="pace"]:checked');
  if (checked) apply(Number(checked.value));

  document.querySelectorAll('.stk').forEach((el) => {
    const set = (e) => {
      const r = el.getBoundingClientRect();
      const px = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      const py = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      el.style.setProperty('--px', px.toFixed(3));
      el.style.setProperty('--py', py.toFixed(3));
      el.classList.add('is-tilt');
    };
    const reset = () => {
      el.style.setProperty('--px', '0');
      el.style.setProperty('--py', '0');
      el.classList.remove('is-tilt');
    };
    el.addEventListener('pointermove', set);
    el.addEventListener('pointerdown', set);
    el.addEventListener('pointerleave', reset);
    el.addEventListener('pointercancel', reset);
  });
})();
</script>
`;

writeFileSync(OUT, html);
console.log('written', OUT, (html.length / 1024).toFixed(1) + ' KB');
for (const p of PACES) {
  const s = stats(p);
  console.log(`pace ${p}/day: expected ${s.expected}, noMythic ${(s.noMythic * 100).toFixed(1)}%, all ${(s.all * 100).toFixed(1)}%`);
}
for (const s of DROPS) console.log(s.id, s.rate, '1/' + Math.round(1 / pBooster(s.rate)), PACES.map((p) => (pWindow(s.rate, p) * 100).toFixed(1) + '%').join(' '));
