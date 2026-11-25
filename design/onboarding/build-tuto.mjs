// Generates design/onboarding/tuto-premier-reveal.html:
// the First Tape sticker (3 tracks) + the storyboard of the guided first reveal (manifesto §16.2, v2 of 24/11/2026).
// Run: node design/onboarding/build-tuto.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./tuto-premier-reveal.html', import.meta.url));

const F = {
  mi: "Michroma, 'Eurostile', 'Arial Black', sans-serif",
  dm: "'DM Sans', system-ui, sans-serif",
  vt: "VT323, ui-monospace, monospace",
  pm: "'Permanent Marker', 'Comic Sans MS', cursive",
};
const INK = '#1F3FAF';
const t = (x, y, size, font, fill, txt, extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" font-family="${F[font]}" fill="${fill}" ${extra}>${txt}</text>`;

/* ---------- stickers (viewBox -130 -100 260 200, same frame as design/stickers) ---------- */
const STICKER = {
  // A · home-video spine label, handwritten. Date = day of the player's first pull (drawn at runtime).
  homeVideo: (date = '24 Nov 2026', id = 'a') => `
    <defs><clipPath id="c-hv-${id}"><rect x="-114" y="-60" width="228" height="120" rx="7"/></clipPath>
      <filter id="f-grain-${id}" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix type="saturate" values="0"/></filter></defs>
    <g transform="rotate(-4)">
      <rect x="-114" y="-60" width="228" height="120" rx="7" fill="#F4EFE1"/>
      <g clip-path="url(#c-hv-${id})">
        <rect x="-114" y="-60" width="228" height="25" fill="#D62828"/>
        <rect x="-114" y="-35" width="228" height="3" fill="#141518" opacity=".85"/>
        <rect x="-130" y="-100" width="260" height="200" filter="url(#f-grain-${id})" opacity=".13" style="mix-blend-mode:multiply"/>
      </g>
      ${t(-102, -42, 11.5, 'mi', '#F4EFE1', 'HOME VIDEO', 'letter-spacing="1.6"')}
      ${t(102, -41, 17, 'vt', '#FFD43B', 'MM-DV', 'text-anchor="end"')}
      ${t(-102, 4, 27, 'pm', INK, 'My first tape!', 'transform="rotate(-2)"')}
      <line x1="-102" y1="20" x2="102" y2="20" stroke="#C9C1AC" stroke-width="1.5"/>
      ${t(-102, 43, 9, 'dm', '#6B6E76', 'DATE', 'font-weight="700" letter-spacing="1.5"')}
      ${t(-72, 45, 16, 'pm', INK, date)}
      <g font-family="${F.dm}" font-weight="700" font-size="9" fill="#6B6E76" letter-spacing="1">
        <rect x="36" y="33" width="11" height="11" fill="none" stroke="#6B6E76" stroke-width="1.5"/>
        <path d="M37.5,38 L41,42 L50,29" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="50" y="42">SP</text>
        <rect x="68" y="33" width="11" height="11" fill="none" stroke="#6B6E76" stroke-width="1.5"/><text x="82" y="42">LP</text>
      </g>
    </g>`,

  // B · clapperboard: scene 1, take 1. Chalk handwriting.
  clapper: (date = '24.11.26') => {
    let stripes = '';
    for (let i = 0; i < 8; i++) stripes += `<polygon points="${-104 + i * 28},-28 ${-90 + i * 28},-28 ${-76 + i * 28},-52 ${-90 + i * 28},-52" fill="#F2EEE2"/>`;
    return `
    <defs><clipPath id="c-arm"><rect x="-104" y="-52" width="208" height="24" rx="3"/></clipPath></defs>
    <g transform="rotate(3)">
      <g transform="rotate(-9 -104 -28)"><rect x="-104" y="-52" width="208" height="24" rx="3" fill="#141518"/><g clip-path="url(#c-arm)">${stripes}</g></g>
      <rect x="-104" y="-22" width="208" height="90" rx="4" fill="#141518"/>
      <circle cx="-96" cy="-26" r="4.5" fill="#6B6E76"/>
      <g stroke="#6B6E76" stroke-width="1.5"><line x1="-104" y1="8" x2="104" y2="8"/><line x1="-2" y1="-22" x2="-2" y2="8"/></g>
      ${t(-96, -9, 8.5, 'dm', '#9EA4B0', 'SCENE', 'font-weight="700" letter-spacing="1.5"')}
      ${t(6, -9, 8.5, 'dm', '#9EA4B0', 'TAKE', 'font-weight="700" letter-spacing="1.5"')}
      ${t(-54, 3, 24, 'pm', '#F2EEE2', '1')}
      ${t(46, 3, 24, 'pm', '#F2EEE2', '1')}
      ${t(-96, 24, 8.5, 'dm', '#9EA4B0', 'ROLL', 'font-weight="700" letter-spacing="1.5"')}
      ${t(-62, 28, 17, 'pm', '#F2EEE2', 'My first tape')}
      ${t(-96, 54, 8.5, 'dm', '#9EA4B0', 'DATE', 'font-weight="700" letter-spacing="1.5"')}
      ${t(-62, 57, 15, 'pm', '#F2EEE2', date)}
    </g>`;
  },

  // C · award rosette, blue ribbon.
  rosette: () => {
    const n = 28, pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (Math.PI * i) / n, r = i % 2 ? 54 : 62;
      pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r - 22).toFixed(1)}`);
    }
    return `
    <path d="M-30,20 L-50,92 L-36,82 L-24,96 L-6,24 Z" fill="#2C5BC9" stroke="#F2EEE2" stroke-width="3" stroke-linejoin="round"/>
    <path d="M30,20 L50,92 L36,82 L24,96 L6,24 Z" fill="#2C5BC9" stroke="#F2EEE2" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="${pts.join(' ')}" fill="#3D7BFF" stroke="#F2EEE2" stroke-width="3" stroke-linejoin="round"/>
    <circle cy="-22" r="41" fill="#F2EEE2"/>
    <circle cy="-22" r="35" fill="none" stroke="#2C5BC9" stroke-width="2"/>
    ${t(0, -20, 23, 'mi', '#1E3F99', '1ST', 'text-anchor="middle"')}
    ${t(0, -2, 11, 'dm', '#1E3F99', 'TAPE', 'text-anchor="middle" font-weight="700" letter-spacing="3"')}`;
  },

  // Day One, as drawn in design/stickers/build-founders.mjs (for the comparison).
  dayOne: () => `
    <rect x="-108" y="-40" width="216" height="80" rx="12" fill="#141518"/>
    <rect x="-108" y="-40" width="216" height="80" rx="12" fill="none" stroke="url(#g-gold)" stroke-width="5"/>
    <path d="M0.5,-11 H7.5 L2.5,-2.5 H7 L-4.5,11.5 L-1,1.5 H-6 Z" transform="translate(-68,-10) scale(1.05)" fill="url(#g-gold)"/>
    ${t(-52, -10, 22, 'mi', 'url(#g-gold)', 'DAY ONE', 'dominant-baseline="middle"')}
    ${t(0, 16, 15, 'dm', '#F2EEE2', 'FOUNDER EDITION', 'text-anchor="middle" dominant-baseline="middle" font-weight="700"')}`,
};

/* ---------- shared defs ---------- */
const rainbow = ['#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF'];
const defs = `<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="g-c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6F737B"/><stop offset=".45" stop-color="#8A8E96"/><stop offset="1" stop-color="#6F737B"/></linearGradient>
  <linearGradient id="g-u" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#AEB3BC"/><stop offset=".45" stop-color="#D3D8E0"/><stop offset="1" stop-color="#AEB3BC"/></linearGradient>
  <linearGradient id="g-r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2C5BC9"/><stop offset=".45" stop-color="#3D7BFF"/><stop offset="1" stop-color="#2C5BC9"/></linearGradient>
  <linearGradient id="g-e" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6E3FCB"/><stop offset=".45" stop-color="#9B5CFF"/><stop offset="1" stop-color="#6E3FCB"/></linearGradient>
  <linearGradient id="g-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8C6A2E"/><stop offset=".28" stop-color="#F4DC97"/><stop offset=".48" stop-color="#A8823A"/><stop offset=".66" stop-color="#FFF1B8"/><stop offset=".84" stop-color="#B88922"/><stop offset="1" stop-color="#8C6A2E"/></linearGradient>
  <linearGradient id="g-rainbow" x1="0" y1="0" x2="1" y2=".4">${rainbow.map((c, i) => `<stop offset="${(i / (rainbow.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>
  <linearGradient id="g-prisma" x1="0" y1="0" x2="1" y2="1">${['#FF2E5B', '#FFB020', '#FFF06A', '#2EE07A', '#2EA8FF', '#8A5CFF'].map((c, i, a) => `<stop offset="${(i / a.length).toFixed(2)}" stop-color="${c}"/><stop offset="${((i + 1) / a.length).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>
  <linearGradient id="g-gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <clipPath id="c-tape"><rect width="120" height="160" rx="8"/></clipPath>
  <g id="tape-d">
    <g stroke="#000" stroke-opacity=".28" stroke-width="2"><line x1="22" y1="9" x2="98" y2="9"/><line x1="22" y1="14" x2="98" y2="14"/><line x1="22" y1="19" x2="98" y2="19"/></g>
    <rect x="10" y="26" width="100" height="56" rx="3" fill="#F2EEE2"/>
    <rect x="10" y="26" width="100" height="9" rx="2" fill="#1D2B5C"/>
    <text x="14" y="33" font-size="5.4" font-family="${F.mi}" fill="#E8E6E1" letter-spacing=".6">MM-DV</text>
    <rect x="22" y="90" width="76" height="30" rx="4" fill="#0B0F1E"/>
    <circle cx="41" cy="105" r="9.5" fill="#3B2A1F"/><circle cx="41" cy="105" r="3.2" fill="#EDE6D6"/>
    <circle cx="79" cy="105" r="7" fill="#3B2A1F"/><circle cx="79" cy="105" r="3.2" fill="#EDE6D6"/>
    <rect y="134" width="120" height="26" fill="#000" fill-opacity=".22" clip-path="url(#c-tape)"/>
    <rect x="100" y="144" width="11" height="6" rx="1" fill="#FF453A"/>
  </g>
  <g id="case-std">
    <rect x="-9" y="-9" width="138" height="178" rx="7" fill="#DDE6F0" fill-opacity=".08" stroke="#DCE6F2" stroke-opacity=".65" stroke-width="2.2"/>
    <rect x="-9" y="-9" width="11" height="178" rx="3" fill="#DCE6F2" fill-opacity=".14"/>
    <rect x="86" y="-9" width="22" height="178" fill="url(#g-gloss)" opacity=".16" transform="skewX(-10)"/>
    <path d="M10,-3 H44" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
  </g>
  <g id="case-foil"><use href="#case-std"/><rect x="-9" y="-9" width="138" height="178" rx="7" fill="url(#g-rainbow)" fill-opacity=".32"/><rect x="-9" y="-9" width="138" height="178" rx="7" fill="none" stroke="url(#g-rainbow)" stroke-width="3.5"/></g>
  <g id="case-prisma"><use href="#case-std"/><rect x="-9" y="-9" width="138" height="178" rx="7" fill="url(#g-prisma)" fill-opacity=".26"/><rect x="-9" y="-9" width="138" height="178" rx="7" fill="none" stroke="url(#g-prisma)" stroke-width="3.5"/></g>
  <g id="case-gold"><use href="#case-std"/><rect x="-9" y="-9" width="138" height="178" rx="7" fill="url(#g-gold)" fill-opacity=".22"/><rect x="-9" y="-9" width="138" height="178" rx="7" fill="none" stroke="url(#g-gold)" stroke-width="5"/></g>
  <g id="case-glitch">
    <rect x="-12" y="-9" width="138" height="178" rx="7" fill="none" stroke="#FF2E5B" stroke-width="2.5" opacity=".8"/>
    <rect x="-6" y="-9" width="138" height="178" rx="7" fill="none" stroke="#2EA8FF" stroke-width="2.5" opacity=".8"/>
    <rect x="-9" y="-9" width="138" height="178" rx="7" fill="#0E0F12" stroke="#3A3D45" stroke-width="2"/>
    <rect x="-9" y="52" width="138" height="9" fill="#2A2C33"/><rect x="20" y="98" width="100" height="6" fill="#2A2C33"/>
    <text x="60" y="104" font-size="70" font-family="${F.vt}" fill="#A8F07A" text-anchor="middle">?</text>
  </g>
  <g id="stk-first" transform="scale(1)">${STICKER.homeVideo('24 Nov 2026', 'u')}</g>
</defs></svg>`;

/* ---------- storyboard building blocks ---------- */
const tape = ({ x, y, s = 1, shell = 'g-c', title = [], foot = 'COMMON', caseId = null, extra = '' }) => `
  <g transform="translate(${x},${y}) scale(${s})">
    <rect width="120" height="160" rx="8" fill="url(#${shell})"/>
    <use href="#tape-d"/>
    ${title.map((l, i) => t(15, 49 + i * 13, 11.5, 'pm', INK, l)).join('')}
    ${t(9, 151, 7, 'mi', '#F2EEE2', foot, 'letter-spacing=".8"')}
    ${caseId ? `<use href="#${caseId}"/>` : ''}
    ${extra}
  </g>`;

const pill = (x, label, state) => {
  const st = {
    active: { fill: '#FFD43B', stroke: '#FFD43B', txt: '#141518' },
    done: { fill: 'none', stroke: '#2C4220', txt: '#A8F07A' },
    todo: { fill: 'none', stroke: '#33363D', txt: '#6B6E76' },
  }[state];
  return `<rect x="${x}" y="68" width="86" height="22" rx="11" fill="${st.fill}" stroke="${st.stroke}" stroke-width="1.5"/>
    ${t(x + 43, 83, 9.5, 'dm', st.txt, label, 'text-anchor="middle" font-weight="700" letter-spacing=".8"')}`;
};

const bubble = ({ y, lines, px = 150, dir = 'up', w = 254 }) => {
  const x = 150 - w / 2, h = 16 + lines.length * 18;
  const tri = dir === 'up'
    ? `<path d="M${px - 8},${y} L${px},${y - 9} L${px + 8},${y} Z" fill="#FFD43B"/>`
    : `<path d="M${px - 8},${y + h} L${px},${y + h + 9} L${px + 8},${y + h} Z" fill="#FFD43B"/>`;
  return `${tri}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#FFD43B"/>
    ${lines.map((l, i) => t(150, y + 22 + i * 18, 13.5, 'dm', '#141518', l, 'text-anchor="middle" font-weight="700"')).join('')}`;
};

const frame = ({ hud, body, footer = '', tap = true, label, chip = 'STEP 1/4 · YOUR FIRST TAPE', prog = 1 }) => `
  <svg viewBox="0 0 300 620" role="img" aria-label="${label}">
    <rect width="300" height="620" rx="22" fill="#121316"/>
    <rect x="14" y="18" width="196" height="26" rx="4" fill="#16220F" stroke="#2C4220"/>
    ${t(23, 36.5, 15, 'vt', '#A8F07A', chip)}
    <rect x="238" y="17" width="48" height="28" rx="6" fill="#23252B" stroke="#3A3D45"/>
    ${t(262, 35, 8.5, 'mi', '#E8E6E1', 'SKIP', 'text-anchor="middle"')}
    ${[14, 84, 154, 224].map((x, i) => `<rect x="${x}" y="54" width="62" height="4" rx="2" fill="${i < prog ? '#A8F07A' : '#33363D'}"/>`).join('')}
    ${hud ? pill(14, '1 · RARITY', hud[0]) + pill(107, '2 · CASE', hud[1]) + pill(200, '3 · STICKERS', hud[2]) : ''}
    ${body}
    ${footer ? t(150, 560, 10, 'mi', '#E8E6E1', footer, 'text-anchor="middle" letter-spacing="1.5"') : ''}
    ${tap ? t(150, 590, 15, 'vt', '#6B6E76', 'TAP TO CONTINUE', 'text-anchor="middle"') : ''}
  </svg>`;

/* F1 · cassette + rarity ladder */
const LADDER = [['C', 'g-c', '#F2EEE2'], ['U', 'g-u', '#141518'], ['R', 'g-r', '#F2EEE2'], ['E', 'g-e', '#F2EEE2'], ['?'], ['?'], ['?']];
const ladder = (y) => `${t(26, y - 8, 8, 'dm', '#9EA4B0', '7 RARITIES', 'font-weight="700" letter-spacing="2"')}
  ${LADDER.map(([l, g, c], i) => {
    const x = 26 + i * 36;
    if (!g) return `<rect x="${x}" y="${y}" width="30" height="38" rx="4" fill="#0D0E11" stroke="#2A2C33"/>${t(x + 15, y + 26, 18, 'vt', '#A8F07A', '?', 'text-anchor="middle"')}`;
    return `<rect x="${x}" y="${y}" width="30" height="38" rx="4" fill="url(#${g})"/>${t(x + 15, y + 26, 17, 'vt', c, l, 'text-anchor="middle"')}`
      + (i === 0 ? `<rect x="${x - 4}" y="${y - 4}" width="38" height="46" rx="6" fill="none" stroke="#FFD43B" stroke-width="2.5"/>` : '');
  }).join('')}`;

const f1 = frame({
  label: 'Pause 1, la cassette',
  hud: ['active', 'todo', 'todo'],
  body: tape({ x: 90, y: 118, title: ['Grandma rates', 'gas snacks'] })
    + bubble({ y: 300, lines: ['Shell color = rarity.', 'Seven levels. This one: Common.'] })
    + ladder(400),
  footer: 'CASSETTE · COMMON',
});

/* F2 · case parade */
const orbit = { cx: 150, cy: 240, rx: 112, ry: 92 };
const onOrbit = (deg) => [orbit.cx + orbit.rx * Math.cos((deg * Math.PI) / 180), orbit.cy + orbit.ry * Math.sin((deg * Math.PI) / 180)];
const parade = [[180, 'case-std', 'STANDARD', -8], [240, 'case-foil', 'FOIL', -4], [300, 'case-prisma', 'PRISMA', 4], [0, 'case-gold', 'GOLD', 8], [90, 'case-glitch', '???', 0]]
  .map(([deg, id, name, rot]) => {
    const [cx, cy] = onOrbit(deg), s = 0.4;
    return `<g transform="translate(${(cx - 60 * s).toFixed(1)},${(cy - 80 * s).toFixed(1)}) rotate(${rot} ${60 * s} ${80 * s}) scale(${s})"><use href="#${id}"/></g>
      ${t(cx.toFixed(1), (cy + 80 * s + 14).toFixed(1), 7.5, 'dm', '#9EA4B0', name, 'text-anchor="middle" font-weight="700" letter-spacing="1.5"')}`;
  }).join('');
const arrows = [210, 270, 330].map((deg) => {
  const [x, y] = onOrbit(deg);
  return `<path d="M-4,-4 L3,0 L-4,4" fill="none" stroke="#9EA4B0" stroke-width="1.6" transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${deg + 90})"/>`;
}).join('');
const f2 = frame({
  label: 'Pause 2, le défilé de cases',
  hud: ['done', 'active', 'todo'],
  body: `<ellipse cx="${orbit.cx}" cy="${orbit.cy}" rx="${orbit.rx}" ry="${orbit.ry}" fill="none" stroke="#3A3D45" stroke-width="1.5" stroke-dasharray="3 5"/>${arrows}`
    + tape({ x: 115, y: 198, s: 0.58, title: ['Grandma rates', 'gas snacks'] })
    + parade
    + bubble({ y: 412, lines: ['The case is the finish.', 'Some are rare.'] }),
  footer: 'CASE · ?',
});

/* F3 · the real case closes */
const f3 = frame({
  label: 'Pause 2, la vraie case se referme',
  hud: ['done', 'active', 'todo'],
  body: tape({ x: 90, y: 118, title: ['Grandma rates', 'gas snacks'], caseId: 'case-std' })
    + bubble({ y: 310, lines: ['Standard. Shiny cases', 'start at Rare.'] })
    + `<g transform="translate(26,410)">${['STANDARD', 'FOIL', 'PRISMA', 'GOLD'].map((n, i) => `
        <rect x="${i * 64}" y="0" width="56" height="30" rx="4" fill="${i ? '#16171B' : '#23252B'}" stroke="${i ? '#2A2C33' : '#DCE6F2'}" stroke-opacity="${i ? 1 : 0.6}"/>
        ${t(i * 64 + 28, 13, 6.5, 'dm', i ? '#6B6E76' : '#E8E6E1', n, 'text-anchor="middle" font-weight="700" letter-spacing="1"')}
        ${t(i * 64 + 28, 24, 6.5, 'dm', i ? '#6B6E76' : '#A8F07A', ['ALL TAPES', 'RARE+', 'EPIC+', 'LEGEND.+'][i], 'text-anchor="middle" font-weight="700" letter-spacing=".8"')}`).join('')}</g>`,
  footer: 'CASE · STANDARD',
});

/* F4 · the First Tape sticker + 2 ghost slots */
const ghosts = `<rect x="2" y="96" width="46" height="34" rx="5" fill="none" stroke="#E8E6E1" stroke-opacity=".75" stroke-width="1.6" stroke-dasharray="4 3" transform="rotate(4 25 113)"/>
  <rect x="68" y="122" width="46" height="34" rx="5" fill="none" stroke="#E8E6E1" stroke-opacity=".75" stroke-width="1.6" stroke-dasharray="4 3" transform="rotate(-3 91 139)"/>`;
const slapped = `<g transform="translate(92,22) rotate(-6) scale(.27)"><use href="#stk-first"/></g>`;
const f4 = frame({
  label: 'Pause 3, le sticker First Tape',
  hud: ['done', 'done', 'active'],
  body: tape({ x: 90, y: 118, title: ['Grandma rates', 'gas snacks'], caseId: 'case-std', extra: ghosts + slapped })
    + bubble({ y: 316, lines: ['Stickers come last. This one', 'marks your first tape.'] })
    + `<g transform="translate(108,410)">${[0, 1, 2].map((i) => i === 0
      ? `<rect x="0" y="0" width="22" height="16" rx="3" fill="#F4EFE1"/><rect x="0" y="0" width="22" height="5" rx="2" fill="#D62828"/>`
      : `<rect x="${i * 30}" y="0" width="22" height="16" rx="3" fill="none" stroke="#9EA4B0" stroke-dasharray="3 2"/>`).join('')}
      ${t(42, 32, 14, 'vt', '#A8F07A', 'STICKERS 1/3', 'text-anchor="middle"')}</g>`,
  footer: '+ STICKER · FIRST TAPE',
});

/* F5 · the sticker frieze, grouped by set */
const TIER = { C: '#9EA4B0', U: '#3FE08C', R: '#4E8EFF', E: '#B27AFF', L: '#FFD43B', M: '#FF4D79' };
const mini = {
  rewind: `<rect x="0" y="4" width="34" height="18" rx="2" fill="#FFD43B" stroke="#141518" stroke-width="1.2"/>${t(17, 16, 4.6, 'mi', '#141518', 'REWIND', 'text-anchor="middle"')}`,
  rec: `<rect x="0" y="5" width="34" height="16" rx="8" fill="#141518" stroke="#F4F1D0" stroke-width="1.2"/><circle cx="8" cy="13" r="3.6" fill="#FF453A"/>${t(22, 16, 6, 'mi', '#F4F1D0', 'REC', 'text-anchor="middle"')}`,
  tag: `<rect x="2" y="3" width="30" height="20" rx="2" fill="#FF5C1A"/>${t(17, 17, 11, 'vt', '#141518', '$2.99', 'text-anchor="middle"')}`,
  first: `<path d="M2,3 H32 V18 H12 L6,24 L7,18 H2 Z" fill="#fff" stroke="#141518" stroke-width="1.2"/>${t(17, 14, 7, 'pm', '#E03131', 'FIRST!', 'text-anchor="middle"')}`,
  ghostStar: `<path d="M17,1 L21,10 L31,10 L23,16 L26,25 L17,20 L8,25 L11,16 L3,10 L13,10 Z" fill="#26282E"/>${t(17, 19, 11, 'vt', '#5A5D66', '?', 'text-anchor="middle"')}`,
  ghostDisc: `<circle cx="17" cy="13" r="12" fill="#26282E"/>${t(17, 18, 13, 'vt', '#5A5D66', '?', 'text-anchor="middle"')}`,
  ghostBox: `<rect x="1" y="4" width="32" height="18" rx="9" fill="#26282E"/>${t(17, 18, 13, 'vt', '#5A5D66', '?', 'text-anchor="middle"')}`,
};
const frieze = [
  ['PERMANENT', 14, [['rewind', 'C'], ['rec', 'C'], ['ghostStar', 'E']]],
  ['FOUNDER', 140, [['first', 'C'], ['ghostDisc', 'L']]],
  ['SEASONAL', 230, [['ghostBox', null]]],
];
const friezeSvg = `<rect x="0" y="282" width="300" height="104" fill="#17181C"/>
  ${frieze.map(([name, x0, items]) => `${t(x0, 302, 6.5, 'mi', '#9EA4B0', name, 'letter-spacing="1.2"')}
    ${items.map(([k, tier], i) => {
      const x = x0 + i * 38;
      return `<g transform="translate(${x},312)">${mini[k]}</g>`
        + (tier ? `<circle cx="${x + 13}" cy="${352}" r="3.5" fill="${TIER[tier]}"/>${t(x + 20, 355.5, 10, 'vt', TIER[tier], tier)}` : t(x + 17, 355.5, 10, 'vt', '#6B6E76', '2,5 %', 'text-anchor="middle"'));
    }).join('')}`).join('')}
  ${t(150, 376, 7, 'dm', '#6B6E76', 'C · U · R · E · L · M', 'text-anchor="middle" font-weight="700" letter-spacing="2"')}`;
const f5 = frame({
  label: 'Pause 3, la frise de stickers',
  hud: ['done', 'done', 'active'],
  body: tape({ x: 107, y: 104, s: 0.72, title: ['Grandma rates', 'gas snacks'], caseId: 'case-std', extra: ghosts + slapped })
    + friezeSvg
    + bubble({ y: 404, lines: ['Up to 3 per case.', 'Sets and rarities vary.'] }),
  footer: '+ STICKER · FIRST TAPE',
});

/* F6 · tape 5, the promise kept */
const sparkles = [[78, 130, 7], [222, 150, 5], [70, 250, 5], [232, 262, 8], [150, 100, 4]]
  .map(([x, y, s]) => `<path d="M${x},${y - s} L${x + s * 0.28},${y - s * 0.28} L${x + s},${y} L${x + s * 0.28},${y + s * 0.28} L${x},${y + s} L${x - s * 0.28},${y + s * 0.28} L${x - s},${y} L${x - s * 0.28},${y - s * 0.28} Z" fill="#FFF1B8"/>`).join('');
const f6 = frame({
  label: 'Cassette 5, la promesse tenue',
  chip: 'STEP 2/4 · REVEAL THE REST',
  prog: 2,
  hud: ['done', 'active', 'todo'],
  body: `<ellipse cx="150" cy="200" rx="110" ry="110" fill="#3D7BFF" opacity=".09"/>`
    + tape({ x: 90, y: 118, shell: 'g-r', title: ['Kickflip 12 stairs', '1st try'], foot: 'RARE · FOIL', caseId: 'case-foil' })
    + sparkles
    + bubble({ y: 310, lines: ['Told you: Foil.'], w: 170 }),
  footer: 'CASE · FOIL',
  tap: false,
});

/* P1-P3 · play the first tape: OPEN CASE → PLAY SHORT → EJECT (real controls of OpenBoosterPage / CamcorderPlayer) */
const key = (x, y, w, label, { primary = false, focus = false, icon = false } = {}) => `
  ${focus ? `<rect x="${x - 5}" y="${y - 5}" width="${w + 10}" height="44" rx="10" fill="none" stroke="#FFD43B" stroke-width="2.5"/><rect x="${x - 9}" y="${y - 9}" width="${w + 18}" height="52" rx="13" fill="none" stroke="#FFD43B" stroke-opacity=".3" stroke-width="2"/>` : ''}
  <rect x="${x}" y="${y}" width="${w}" height="34" rx="7" fill="${primary ? '#E3E0D8' : '#23252B'}" stroke="${primary ? '#B9B5AC' : '#3A3D45'}"/>
  ${icon ? `<path d="M${x + 14},${y + 12} L${x + 22},${y + 17} L${x + 14},${y + 22} Z" fill="#141518"/>` : ''}
  ${t(x + w / 2 + (icon ? 6 : 0), y + 21, 8, 'mi', primary ? '#141518' : '#E8E6E1', label, 'text-anchor="middle" letter-spacing=".8"')}`;

const p1 = frame({
  label: 'Lecture, ouvrir la case',
  hud: ['done', 'done', 'done'],
  body: tape({ x: 90, y: 118, title: ['Grandma rates', 'gas snacks'], caseId: 'case-std', extra: slapped })
    + bubble({ y: 432, lines: ['Open the case.'], px: 226, dir: 'down', w: 150 })
    + key(14, 500, 82, 'FLIP BACK') + key(104, 500, 58, 'LID') + key(170, 500, 116, 'OPEN CASE', { primary: true, focus: true, icon: true }),
  tap: false,
});

const p2 = frame({
  label: 'Lecture, lancer le Short',
  hud: ['done', 'done', 'done'],
  body: `<g transform="translate(62,128) rotate(-6 60 80) scale(.86)" opacity=".6"><use href="#case-std"/>${slapped}</g>`
    + tape({ x: 104, y: 112, title: ['Grandma rates', 'gas snacks'], extra: '' }).replace('<g transform="translate(104,112) scale(1)">', '<g transform="translate(104,112) rotate(5 60 80)">')
    + bubble({ y: 420, lines: ['Press play.', "It's a real Short."], px: 214, dir: 'down', w: 170 })
    + key(14, 500, 110, 'IN CASE') + key(132, 500, 154, 'PLAY SHORT', { primary: true, focus: true, icon: true }),
  tap: false,
});

const p3 = frame({
  label: 'Lecture, le caméscope puis EJECT',
  hud: null,
  body: `<rect x="40" y="76" width="220" height="26" rx="4" fill="#16220F" stroke="#2C4220"/>
    ${t(150, 94, 16, 'vt', '#A8F07A', 'FIRST WATCH! +5 SPOOLS', 'text-anchor="middle"')}
    <rect x="34" y="112" width="232" height="300" rx="14" fill="#1A1B1F" stroke="#33363D"/>
    <defs><linearGradient id="g-vid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A4A6E"/><stop offset=".55" stop-color="#6E5A48"/><stop offset="1" stop-color="#22252C"/></linearGradient></defs>
    <rect x="72" y="124" width="156" height="252" rx="6" fill="url(#g-vid)"/>
    <ellipse cx="150" cy="300" rx="44" ry="20" fill="#000" opacity=".25"/>
    <circle cx="150" cy="246" r="34" fill="#C9A27A" opacity=".75"/><circle cx="138" cy="240" r="4" fill="#22252C"/><circle cx="162" cy="240" r="4" fill="#22252C"/>
    ${t(80, 142, 14, 'vt', '#A8F07A', '▶ PLAY  0:07')}
    ${t(220, 142, 12, 'vt', '#A8F07A', 'TRACKING', 'text-anchor="end"')}
    <rect x="72" y="380" width="156" height="22" fill="#0E0F12"/>
    ${t(78, 395, 7, 'dm', '#E8E6E1', 'Grandma rates gas snacks', 'font-weight="700"')}
    ${t(222, 395, 12, 'vt', '#A8F07A', 'C · FOOD', 'text-anchor="end"')}`
    + bubble({ y: 424, lines: ["Eject when you're done.", 'Four tapes left.'], px: 216, dir: 'down', w: 190 })
    + key(14, 500, 120, 'DISPLAY') + key(142, 500, 144, 'EJECT', { primary: true, focus: true }),
  tap: false,
});

/* ---------- page ---------- */
const stickerCard = (key, svg, { name, code, fx, idea, rec }) => `
  <article class="stk-card${rec ? ' is-rec' : ''}">
    <div class="vis"><svg viewBox="-130 -100 260 200" role="img" aria-label="Sticker ${name}">${svg}</svg></div>
    <div class="stk-body">
      <div class="stk-head"><h3>${name}</h3>${rec ? '<span class="tag tag-rec">Retenue</span>' : ''}</div>
      <p class="meta"><code>first_tape</code><span>${fx}</span></p>
      <p>${idea}</p>
    </div>
  </article>`;

const frames = [
  [f1, 'Pause 1 · Cassette', 'La cassette nue tourne, la case reste cachée. Arrêt.', "La bande des 7 coques, comme sur l'écran d'accueil : C, U, R, E visibles, trois « ? ». La coque du joueur est entourée.", 'Les coques Legendary, Mythic, Iconic.'],
  [f2, 'Pause 2 · Le défilé', "Des cases vides tournent autour de la cassette : Standard, Foil, Prisma, Gold, et une silhouette sombre « ? » pour Glitch. Elles ralentissent, s'écartent.", 'Le nom de chaque finition sous sa case.', 'Glitch, les finitions saisonnières.'],
  [f3, 'Pause 2 · La vraie case', 'La case Standard arrive et claque sur la cassette (approche + fermeture du reveal normal).', "Une ligne de 4 finitions avec la rareté minimale de chacune. Standard est allumée. C'est la promesse que la cassette 5 tiendra.", '—'],
  [f4, 'Pause 3 · First Tape', 'Le sticker se plaque. Deux emplacements vides en pointillé apparaissent sur la case, seulement pendant cette pause.', 'Compteur « STICKERS 1/3 ».', '—'],
  [f5, 'Pause 3 · La frise', "La case recule. Une frise de stickers défile dessous, groupée par collection active : quelques stickers communs visibles, les plus rares en silhouette, une pastille de rareté sous chacun.", "Le nom de chaque collection. N'affiche que les collections actives à ce moment (Founder pendant sa fenêtre, une saisonnière si elle tourne).", 'Le dessin des stickers rares, la liste complète.'],
  [p1, 'Lecture 1 · Open case', "Aucune pause de plus : les boutons d'inspection habituels apparaissent sous la cassette.", "Projecteur et anneau qui pulse sur OPEN CASE. FLIP BACK et LID restent actifs mais ne sont pas enseignés.", '—'],
  [p2, 'Lecture 2 · Play short', "La cassette sort de sa case (animation d'inspection existante).", 'Projecteur sur PLAY SHORT. La bulle porte le « aha » : c\'est un vrai Short.', '—'],
  [p3, 'Lecture 3 · Eject', "Le caméscope lit le Short, son activé. Si le navigateur bloque le son, une bulle « Tap for sound. » pointe le haut-parleur.", "Le +5 Spools du premier visionnage s'affiche (toast existant). La bulle sur EJECT n'arrive qu'après une boucle complète du Short, ou 15 s, pour laisser regarder.", '—'],
  [f6, 'Cassette 5 · La promesse', 'Étape 2. Retour au pack après EJECT, bulle sur REVEAL CASE 2/5 : « Four to go. The rarest is last. » Cassettes 2 à 4 : rythme normal, sans bulle. Cassette 5 : la Rare Foil, reveal normal.', 'Une bulle pendant la fermeture de la case, sans arrêt (pas de « tap to continue »).', '—'],
].map(([svg, title, d3, overlay, hidden]) => `
  <figure class="frame">
    <div class="phone">${svg}</div>
    <figcaption>
      <h3>${title}</h3>
      <dl>
        <div><dt>3D</dt><dd>${d3}</dd></div>
        <div><dt>Calque</dt><dd>${overlay}</dd></div>
        ${hidden !== '—' ? `<div><dt>Caché</dt><dd>${hidden}</dd></div>` : ''}
      </dl>
    </figcaption>
  </figure>`).join('');

const html = `<meta charset="utf-8">
<title>First Tape et premier reveal</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Michroma&family=Permanent+Marker&family=VT323&display=swap">
<style>
/* Layout: design spec in the POC language (web/styles.css). Sticker tracks first, then the storyboard as a row of phone frames with their notes. Single dark look on purpose: the app is dark. */
:root {
  --bg: #141518;
  --bg-spot: #23201a;
  --panel: #1c1e23;
  --line: #33363d;
  --line-soft: #26282f;
  --text: #e8e6e1;
  --dim: #a29f97;
  --yellow: #ffd43b;
  --lcd: #a8f07a;
  --cream: #f2eee2;
  --f-display: 'Michroma', 'Eurostile', 'Arial Black', sans-serif;
  --f-body: 'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --f-lcd: 'VT323', ui-monospace, 'SFMono-Regular', monospace;
  color-scheme: dark;
}
* { box-sizing: border-box; }
body {
  background-color: var(--bg);
  background-image: radial-gradient(120% 34rem at 50% 0%, var(--bg-spot) 0%, var(--bg) 70%);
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
  gap: 56px;
}
.eyebrow { font-weight: 700; font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: var(--dim); margin: 0 0 14px; }
h1 { font-family: var(--f-display); font-weight: 400; font-size: clamp(26px, 4.4vw, 42px); line-height: 1.15; margin: 0 0 14px; text-wrap: balance; }
h2 { font-family: var(--f-display); font-weight: 400; font-size: 16px; letter-spacing: .08em; text-transform: uppercase; margin: 0; }
h3 { font-size: 17px; margin: 0; line-height: 1.25; }
.lead { margin: 0; max-width: 66ch; font-size: 17px; }
.lead b { color: var(--yellow); }
section { display: grid; gap: 20px; }
.sec-head { display: grid; gap: 6px; }
.sec-head p { margin: 0; color: var(--dim); max-width: 70ch; }
code { font-family: var(--f-lcd); font-size: 17px; color: var(--lcd); line-height: 1; }

/* sticker tracks */
.tracks { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
.stk-card { display: grid; gap: 14px; align-content: start; padding: 16px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); min-width: 0; }
.stk-card.is-rec { border-color: var(--yellow); }
.vis {
  aspect-ratio: 260 / 200; max-width: 100%; border-radius: 6px; border: 1px solid var(--line);
  background: linear-gradient(112deg, transparent 0 58%, rgba(255,255,255,.05) 58% 66%, transparent 66%), linear-gradient(135deg, #2b2e35, #1a1c21);
  display: grid; place-items: center; padding: 10px;
}
.vis svg { width: 100%; height: 100%; overflow: visible; }
.stk-body { display: grid; gap: 6px; min-width: 0; }
.stk-body p { margin: 0; color: var(--dim); font-size: 14px; }
.stk-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.meta { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; }
.meta span { font-size: 13px; color: var(--text); }
.tag { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; padding: 2px 8px; border-radius: 3px; }
.tag-rec { background: var(--yellow); color: #141518; }

/* rules */
.rules { overflow-x: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
table { width: 100%; border-collapse: collapse; min-width: 620px; }
th, td { text-align: left; vertical-align: top; padding: 12px 14px; border-bottom: 1px solid var(--line-soft); font-size: 14px; }
tr:last-child th, tr:last-child td { border-bottom: 0; }
thead th { font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--dim); border-bottom: 1px solid var(--line); }
thead th .mini { display: block; width: 112px; margin-top: 8px; }
tbody th { font-weight: 700; color: var(--dim); width: 16%; white-space: nowrap; }
td b { color: var(--yellow); font-weight: 700; }
.note { margin: 0; font-size: 14px; color: var(--dim); max-width: 80ch; }
.note b { color: var(--text); }

/* timeline */
.timeline { display: flex; gap: 8px; flex-wrap: wrap; margin: 0; padding: 0; list-style: none; }
.timeline li { flex: 1 1 140px; min-width: 0; padding: 10px 12px; border-radius: 6px; border: 1px solid var(--line); background: var(--panel); display: grid; gap: 2px; }
.timeline .n { font-family: var(--f-lcd); font-size: 22px; line-height: 1; color: var(--lcd); }
.timeline .k { font-size: 13px; color: var(--dim); }
.timeline .is-key { border-color: var(--yellow); }
.timeline .is-key .n { color: var(--yellow); }

/* storyboard */
.board { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 28px 20px; }
.frame { margin: 0; display: grid; gap: 14px; align-content: start; min-width: 0; }
.phone { max-width: 300px; width: 100%; justify-self: center; }
.phone svg { display: block; width: 100%; height: auto; border-radius: 22px; box-shadow: 0 0 0 1px var(--line), 0 18px 40px rgba(0,0,0,.45); }
figcaption { display: grid; gap: 8px; }
dl { margin: 0; display: grid; gap: 6px; }
dl div { display: grid; grid-template-columns: 58px 1fr; gap: 8px; }
dt { font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--dim); padding-top: 2px; }
dd { margin: 0; font-size: 14px; }

.copy { overflow-x: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
.copy td:first-child { white-space: nowrap; color: var(--dim); }
.copy td:nth-child(2) { font-weight: 700; color: var(--yellow); }
.copy td:last-child { font-family: var(--f-lcd); font-size: 18px; color: var(--lcd); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
</style>
${defs}
<main class="page">
  <header>
    <p class="eyebrow">Onboarding · tuto v2 · 24/11/2026</p>
    <h1>Le premier reveal guidé</h1>
    <p class="lead">La toute première cassette du tuto s'arrête trois fois pour expliquer les trois étapes du reveal : <b>cassette</b>, <b>case</b>, <b>stickers</b>. Puis le joueur apprend à la lire : <b>OPEN CASE</b>, <b>PLAY SHORT</b>, <b>EJECT</b>. Elle reçoit un sticker que tout le monde a, une seule fois : <b>First Tape</b>. Day One passe au premier booster ouvert après le tuto.</p>
  </header>

  <section aria-labelledby="h-stk">
    <div class="sec-head">
      <h2 id="h-stk">Le sticker First Tape · piste A retenue</h2>
      <p>Thibaut a retenu la piste A le 24/11/2026. B et C restent ici pour mémoire. Posé sur la première cassette de tous les comptes, pour toujours. Il reste modeste : pas d'or, l'or appartient à Day One. Les trois utilisent un effet de shader qui existe déjà.</p>
    </div>
    <div class="tracks">
      ${stickerCard('a', STICKER.homeVideo('24 Nov 2026', 'a'), { name: 'A · Home Video', fx: 'Papier mat (<code>matte</code>)', rec: true, idea: "L'étiquette qu'on écrivait à la main sur ses cassettes de famille. La date est celle du tirage du joueur, écrite au feutre : chaque exemplaire est unique. Case SP cochée, comme sur les vraies étiquettes VHS." })}
      ${stickerCard('b', STICKER.clapper('24.11.26'), { name: 'B · Scene 1, Take 1', fx: 'Vinyle (<code>vinyl</code>)', idea: 'Le clap de la première prise : le début du film, côté caméscope. Écriture à la craie, date du tirage. Plus graphique, moins intime.' })}
      ${stickerCard('c', STICKER.rosette(), { name: 'C · 1st Tape', fx: 'Vinyle découpé (<code>diecut</code>)', idea: "La rosette bleue du premier prix. Lisible de loin, mais c'est une récompense : elle promet un mérite que le joueur n'a pas encore." })}
    </div>
  </section>

  <section aria-labelledby="h-rules">
    <div class="sec-head">
      <h2 id="h-rules">First Tape et Day One</h2>
      <p>Deux stickers conditionnels, posés à 100 % hors tirage, jamais sur la même cassette sauf un cas.</p>
    </div>
    <div class="rules">
      <table>
        <thead><tr><th scope="col"></th>
          <th scope="col">First Tape <code>first_tape</code><svg class="mini" viewBox="-130 -100 260 200" aria-hidden="true">${STICKER.homeVideo('24 Nov 2026', 'm')}</svg></th>
          <th scope="col">Day One <code>day_one</code><svg class="mini" viewBox="-130 -100 260 200" aria-hidden="true">${STICKER.dayOne()}</svg></th></tr></thead>
        <tbody>
          <tr><th scope="row">Qui</th><td>Tous les comptes, sans limite de date.</td><td>Les comptes créés pendant la fenêtre Founder (4 mois après le lancement).</td></tr>
          <tr><th scope="row">Où</th><td>La <b>première cassette révélée</b> du tout premier booster du compte : le pack tuto n°1.</td><td>La <b>première cassette révélée</b> du premier booster ouvert <b>hors tuto</b>, une fois le tuto fini ou passé.</td></tr>
          <tr><th scope="row">Quand on le voit</th><td>Pause 3 du premier reveal guidé.</td><td>Au reveal, avec une bulle unique : « Day One: only the first players get this one. »</td></tr>
          <tr><th scope="row">Plafond</th><td colspan="2">Compte dans les 3 stickers de la case. Posé avant le tirage aléatoire, qui remplit les places restantes.</td></tr>
          <tr><th scope="row">Recyclage</th><td colspan="2">Perdu avec la cassette, comme une finition (§4.3). La feuille de recyclage le dit avant de confirmer.</td></tr>
          <tr><th scope="row">Échange</th><td colspan="2">Suit l'exemplaire.</td></tr>
          <tr><th scope="row">Effet</th><td>Papier mat. La date du tirage est écrite au moment du tirage.</td><td>Dorure à chaud (inchangé).</td></tr>
        </tbody>
      </table>
    </div>
    <p class="note"><b>Le cas où ils se croisent :</b> un joueur de la fenêtre Founder qui passe le tuto avant d'ouvrir un pack. Son premier booster est aussi son premier booster hors tuto : les deux stickers vont sur la même cassette.</p>
  </section>

  <section aria-labelledby="h-board">
    <div class="sec-head">
      <h2 id="h-board">Storyboard · étapes 1 et 2 du tuto</h2>
      <p>Pack tuto n°1 : 2 Common, 2 Uncommon, 1 Rare Foil. La plus rare sort en dernier, donc la cassette guidée est une Common en case Standard. Chaque pause attend un tap. Une fois les trois étapes montrées, le joueur apprend à lire cette même cassette : OPEN CASE, PLAY SHORT, EJECT. SKIP reste là et termine tout le tuto.</p>
    </div>
    <ol class="timeline">
      <li class="is-key"><span class="n">1</span><span class="k">Étape 1 · Common · 3 pauses, First Tape, puis lecture</span></li>
      <li><span class="n">2</span><span class="k">Étape 2 · Common · rythme normal</span></li>
      <li><span class="n">3</span><span class="k">Étape 2 · Uncommon · rythme normal</span></li>
      <li><span class="n">4</span><span class="k">Étape 2 · Uncommon · rythme normal</span></li>
      <li class="is-key"><span class="n">5</span><span class="k">Étape 2 · Rare Foil · « Told you »</span></li>
    </ol>
    <div class="board">${frames}</div>
  </section>

  <section aria-labelledby="h-copy">
    <div class="sec-head">
      <h2 id="h-copy">Texte de référence</h2>
      <p>En anglais, 12 mots au plus par bulle. Une bulle à la fois.</p>
    </div>
    <div class="copy">
      <table>
        <thead><tr><th scope="col">Moment</th><th scope="col">Bulle</th><th scope="col">Bandeau bas</th></tr></thead>
        <tbody>
          <tr><td>Pause 1</td><td>Shell color = rarity. Seven levels. This one: Common.</td><td>CASSETTE · COMMON</td></tr>
          <tr><td>Pause 2, défilé</td><td>The case is the finish. Some are rare.</td><td>CASE · ?</td></tr>
          <tr><td>Pause 2, fermée</td><td>Standard. Shiny cases start at Rare.</td><td>CASE · STANDARD</td></tr>
          <tr><td>Pause 3, sticker</td><td>Stickers come last. This one marks your first tape.</td><td>+ STICKER · FIRST TAPE</td></tr>
          <tr><td>Pause 3, frise</td><td>Up to 3 per case. Sets and rarities vary.</td><td>+ STICKER · FIRST TAPE</td></tr>
          <tr><td>Lecture 1</td><td>Open the case.</td><td>— (spot sur OPEN CASE)</td></tr>
          <tr><td>Lecture 2</td><td>Press play. It's a real Short.</td><td>— (spot sur PLAY SHORT)</td></tr>
          <tr><td>Lecture 3, son bloqué</td><td>Tap for sound.</td><td>— (spot sur le haut-parleur)</td></tr>
          <tr><td>Lecture 3</td><td>Eject when you're done. Four tapes left.</td><td>— (spot sur EJECT)</td></tr>
          <tr><td>Retour au pack</td><td>Four to go. The rarest is last.</td><td>— (spot sur REVEAL CASE 2/5)</td></tr>
          <tr><td>Cassette 5</td><td>Told you: Foil.</td><td>CASE · FOIL</td></tr>
          <tr><td>Day One (après le tuto)</td><td>Day One: only the first players get this one.</td><td>+ STICKER · DAY ONE</td></tr>
        </tbody>
      </table>
    </div>
  </section>
</main>`;

writeFileSync(OUT, html);
console.log('wrote', OUT, (html.length / 1024).toFixed(1) + ' KB');
