// Generates design/tape-report/tape-report.html: the post-refresh push, the Tape Report sequence and the
// storyboards of the two tape changes (Lost Media "ERASED", rarity upgrade "RE-RECORD"). Manifesto §19, 24/11/2026.
// Visual primitives copied from design/onboarding/build-tuto.mjs (same POC language).
// Run: node design/tape-report/build-tape-report.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./tape-report.html', import.meta.url));

const F = {
  mi: "Michroma, 'Eurostile', 'Arial Black', sans-serif",
  dm: "'DM Sans', system-ui, sans-serif",
  vt: "VT323, ui-monospace, monospace",
  pm: "'Permanent Marker', 'Comic Sans MS', cursive",
};
const INK = '#1F3FAF';
const RED = '#D62828';
const UP_INK = '#2F8F4E';
const t = (x, y, size, font, fill, txt, extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" font-family="${F[font]}" fill="${fill}" ${extra}>${txt}</text>`;

// Deterministic noise (snow on the camcorder screen).
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

/* ---------- shared defs ---------- */
const defs = `<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="g-c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6F737B"/><stop offset=".45" stop-color="#8A8E96"/><stop offset="1" stop-color="#6F737B"/></linearGradient>
  <linearGradient id="g-u" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#AEB3BC"/><stop offset=".45" stop-color="#D3D8E0"/><stop offset="1" stop-color="#AEB3BC"/></linearGradient>
  <linearGradient id="g-r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2C5BC9"/><stop offset=".45" stop-color="#3D7BFF"/><stop offset="1" stop-color="#2C5BC9"/></linearGradient>
  <linearGradient id="g-gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="g-blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2447D8"/><stop offset="1" stop-color="#1834A8"/></linearGradient>
  <clipPath id="c-tape"><rect width="120" height="160" rx="8"/></clipPath>
  <g id="case-std">
    <rect x="-9" y="-9" width="138" height="178" rx="7" fill="#DDE6F0" fill-opacity=".08" stroke="#DCE6F2" stroke-opacity=".65" stroke-width="2.2"/>
    <rect x="-9" y="-9" width="11" height="178" rx="3" fill="#DCE6F2" fill-opacity=".14"/>
    <rect x="86" y="-9" width="22" height="178" fill="url(#g-gloss)" opacity=".16" transform="skewX(-10)"/>
    <path d="M10,-3 H44" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
  </g>
</defs></svg>`;

/* ---------- tape ---------- */
// erased: grey (demagnetised) tape in the window. cover: share of the title already rubbed out (0..1).
const tape = ({ x, y, s = 1, shell = 'g-c', shell2 = null, wipe = 0, title = [], foot = 'COMMON', withCase = true, erased = false, cover = 0, under = '', extra = '' }) => {
  const reel = erased ? '#7C7873' : '#3B2A1F';
  const edge = 12 + 96 * cover;
  const rubbed = cover
    ? `<path d="M12,37 H${edge} l3,5 -3,5 4,5 -4,5 3,5 -3,5 4,5 -2,5 V80 H12 Z" fill="#F2EEE2"/>
       <g stroke="#D9D2C2" stroke-width="2.4" stroke-linecap="round" opacity=".7"><path d="M16,47 L${edge - 10},45"/><path d="M18,60 L${edge - 16},62"/></g>`
    : '';
  const head = shell2
    ? `<g clip-path="url(#c-tape)"><rect width="${120 * wipe}" height="160" fill="url(#${shell2})"/></g>`
    : '';
  const headLine = shell2
    ? `<rect x="${120 * wipe - 9}" y="-6" width="18" height="172" fill="#fff" opacity=".16"/><rect x="${120 * wipe - 1.5}" y="-6" width="3" height="172" fill="#fff" opacity=".9"/>`
    : '';
  return `
  <g transform="translate(${x},${y}) scale(${s})">
    ${under}
    <rect width="120" height="160" rx="8" fill="url(#${shell})"/>
    ${head}
    <g stroke="#000" stroke-opacity=".28" stroke-width="2"><line x1="22" y1="9" x2="98" y2="9"/><line x1="22" y1="14" x2="98" y2="14"/><line x1="22" y1="19" x2="98" y2="19"/></g>
    <rect x="10" y="26" width="100" height="56" rx="3" fill="#F2EEE2"/>
    <rect x="10" y="26" width="100" height="9" rx="2" fill="#1D2B5C"/>
    <text x="14" y="33" font-size="5.4" font-family="${F.mi}" fill="#E8E6E1" letter-spacing=".6">MM-DV</text>
    ${title.map((l, i) => t(15, 49 + i * 13, 11.5, 'pm', INK, l)).join('')}
    ${rubbed}
    <g stroke="#C9C1AC" stroke-width=".8"><line x1="14" y1="52" x2="106" y2="52"/><line x1="14" y1="65" x2="106" y2="65"/></g>
    <rect x="22" y="90" width="76" height="30" rx="4" fill="#0B0F1E"/>
    <circle cx="41" cy="105" r="9.5" fill="${reel}"/><circle cx="41" cy="105" r="3.2" fill="#EDE6D6"/>
    <circle cx="79" cy="105" r="7" fill="${reel}"/><circle cx="79" cy="105" r="3.2" fill="#EDE6D6"/>
    <rect y="134" width="120" height="26" fill="#000" fill-opacity=".22" clip-path="url(#c-tape)"/>
    <rect x="100" y="144" width="11" height="6" rx="1" fill="#FF453A"/>
    ${t(9, 151, 7, 'mi', '#F2EEE2', foot, 'letter-spacing=".8"')}
    ${headLine}
    ${withCase ? '<use href="#case-std"/>' : ''}
    ${extra}
  </g>`;
};

/* ---------- stamps, props ---------- */
const stampUpgraded = (from) => `
  <g transform="translate(72,40) rotate(-9)">
    <rect x="-46" y="-16" width="92" height="32" rx="3" fill="#F2EEE2" fill-opacity=".94" stroke="${UP_INK}" stroke-width="2.4"/>
    <rect x="-42" y="-12" width="84" height="24" fill="none" stroke="${UP_INK}" stroke-width=".9"/>
    ${t(0, -1, 7.4, 'mi', UP_INK, 'UPGRADED', 'text-anchor="middle" letter-spacing=".3"')}
    ${t(0, 9.5, 12, 'vt', UP_INK, `— was ${from}`, 'text-anchor="middle"')}
  </g>`;

const stampErased = (date) => `
  <g transform="translate(60,84) rotate(-16)" opacity=".94">
    <rect x="-58" y="-22" width="116" height="44" rx="3" fill="none" stroke="${RED}" stroke-width="3.2"/>
    <rect x="-53" y="-17" width="106" height="34" fill="none" stroke="${RED}" stroke-width="1.1"/>
    ${t(0, 4, 17, 'mi', RED, 'ERASED', 'text-anchor="middle" letter-spacing="2.4"')}
    ${t(0, 14.5, 11, 'vt', RED, date, 'text-anchor="middle"')}
  </g>`;

const tracking = `<g>
  <rect x="-14" y="18" width="148" height="3" fill="#fff" opacity=".6"/><rect x="-10" y="21" width="130" height="1.4" fill="#9ED8FF" opacity=".55"/>
  <rect x="-14" y="71" width="148" height="2.4" fill="#fff" opacity=".45"/>
  <rect x="-14" y="124" width="148" height="3.4" fill="#fff" opacity=".55"/><rect x="-6" y="127.4" width="110" height="1.4" fill="#FF9EBB" opacity=".5"/>
</g>`;

const arc = (cx, cy, r, a0, a1) => {
  const p = (a) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)].map((v) => v.toFixed(1)).join(',');
  return `<path d="M${p(a0)} A${r},${r} 0 0 1 ${p(a1)}" fill="none" stroke="#E8E6E1" stroke-opacity=".8" stroke-width="1.6" stroke-linecap="round"/>`;
};
const spin = arc(41, 105, 14, 200, 290) + arc(41, 105, 14, 20, 110) + arc(79, 105, 11, 200, 290) + arc(79, 105, 11, 20, 110);

const eraser = `
  <g transform="translate(70,40) rotate(-22)">
    <rect x="0" y="0" width="44" height="18" rx="4" fill="#F2A5B5"/>
    <rect x="18" y="0" width="26" height="18" rx="2" fill="#2C5BC9"/>
    ${t(31, 12, 5.5, 'mi', '#F2EEE2', 'ERASE', 'text-anchor="middle"')}
  </g>
  <g fill="#C9A9AE"><circle cx="58" cy="76" r="1.4"/><circle cx="64" cy="79" r="1"/><circle cx="52" cy="80" r="1.2"/><circle cx="70" cy="75" r="1"/></g>`;

const snow = (x, y, w, h, n, seed) => {
  const r = rng(seed);
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#2A2C33"/>`;
  for (let i = 0; i < n; i++) {
    const g = Math.floor(120 + r() * 135);
    out += `<rect x="${(x + r() * (w - 3)).toFixed(1)}" y="${(y + r() * (h - 2)).toFixed(1)}" width="${(1 + r() * 3).toFixed(1)}" height="1.4" fill="rgb(${g},${g},${g})"/>`;
  }
  return out;
};

/* ---------- frame (phone, Tape Report chrome) ---------- */
const TOTAL = 4;
const frame = ({ body, footer = '', tap = false, label, chip = null, cur = 0, skip = true }) => {
  const segW = (272 - (TOTAL - 1) * 6) / TOTAL;
  const segs = chip
    ? Array.from({ length: TOTAL }, (_, i) => {
      const fill = i < cur - 1 ? '#A8F07A' : i === cur - 1 ? '#FFD43B' : '#33363D';
      return `<rect x="${(14 + i * (segW + 6)).toFixed(1)}" y="54" width="${segW.toFixed(1)}" height="4" rx="2" fill="${cur === 0 ? '#A8F07A' : fill}"/>`;
    }).join('')
    : '';
  return `
  <svg viewBox="0 0 300 620" role="img" aria-label="${label}">
    <rect width="300" height="620" rx="22" fill="#121316"/>
    ${chip ? `<rect x="14" y="18" width="196" height="26" rx="4" fill="#16220F" stroke="#2C4220"/>${t(23, 36.5, 15, 'vt', '#A8F07A', chip)}` : ''}
    ${chip && skip ? `<rect x="218" y="17" width="68" height="28" rx="6" fill="#23252B" stroke="#3A3D45"/>${t(252, 35, 8, 'mi', '#E8E6E1', 'SKIP ALL', 'text-anchor="middle"')}` : ''}
    ${segs}
    ${body}
    ${footer ? t(150, 560, 10, 'mi', '#E8E6E1', footer, 'text-anchor="middle" letter-spacing="1.5"') : ''}
    ${tap ? t(150, 590, 15, 'vt', '#6B6E76', 'TAP TO CONTINUE', 'text-anchor="middle"') : ''}
  </svg>`;
};

const key = (x, y, w, label, { primary = false, danger = false } = {}) => `
  <rect x="${x}" y="${y}" width="${w}" height="34" rx="7" fill="${primary ? (danger ? '#E5484D' : '#E3E0D8') : '#23252B'}" stroke="${primary ? (danger ? '#B83A3E' : '#B9B5AC') : '#3A3D45'}"/>
  ${t(x + w / 2, y + 21, 8, 'mi', primary ? (danger ? '#FFFFFF' : '#141518') : '#E8E6E1', label, 'text-anchor="middle" letter-spacing=".8"')}`;

const note = (x, y, txt, anchor = 'start') => t(x, y, 9, 'dm', '#6B6E76', txt, `font-weight="700" letter-spacing="1.2" text-anchor="${anchor}"`);

/* ---------- ERASED, tape 1/4 ---------- */
const ERASE_DATE = '30 NOV 2026';
const ICE = ['Ice cube in', 'the microwave'];
const chip1 = 'TAPE REPORT · 1/4';

const viewfinder = `
  <rect x="58" y="76" width="184" height="118" rx="10" fill="#0E0F12" stroke="#3A3D45"/>
  <g>
    ${snow(68, 86, 164, 44, 230, 7)}
    <path d="M68,130 H232 V134 L220,131 200,135 176,131 150,134 122,131 96,135 68,131 Z" fill="#E8E6E1" opacity=".5"/>
    <rect x="68" y="133" width="164" height="51" fill="url(#g-blue)"/>
    ${t(150, 166, 21, 'vt', '#F2EEE2', 'NO SIGNAL', 'text-anchor="middle"')}
  </g>`;

const e1 = frame({
  label: 'Lost Media, temps 1 : signal perdu',
  chip: chip1, cur: 1,
  body: viewfinder + tape({ x: 90, y: 232, shell: 'g-r', title: ICE, foot: 'RARE' }),
  footer: 'SIGNAL LOST',
});

const e2 = frame({
  label: 'Lost Media, temps 2 : effacement',
  chip: chip1, cur: 1,
  body: tape({ x: 90, y: 150, shell: 'g-r', title: ICE, foot: 'RARE', erased: true, cover: 0.55, extra: eraser }),
  footer: 'ERASING…',
});

const slider = `
  <line x1="196" y1="172" x2="214" y2="196" stroke="#E8E6E1" stroke-opacity=".5" stroke-width="1.5"/>
  <circle cx="234" cy="226" r="50" fill="#1A1B1F" stroke="#E8E6E1" stroke-opacity=".55" stroke-width="1.5"/>
  ${note(234, 196, 'BACK', 'middle')}
  ${t(208, 214, 7, 'mi', '#6B6E76', 'REC', 'text-anchor="middle"')}
  ${t(260, 214, 7, 'mi', '#FFD43B', 'SAVE', 'text-anchor="middle"')}
  <rect x="198" y="220" width="72" height="20" rx="10" fill="#0B0F1E" stroke="#3A3D45"/>
  <rect x="236" y="222" width="32" height="16" rx="8" fill="#E8E6E1"/>
  <g stroke="#FFD43B" stroke-width="1.6" stroke-linecap="round"><line x1="206" y1="226" x2="226" y2="226"/><line x1="210" y1="234" x2="228" y2="234"/></g>
  ${t(234, 260, 14, 'vt', '#FFD43B', 'CLICK', 'text-anchor="middle"')}`;

const e3 = frame({
  label: 'Lost Media, temps 3 : protection en écriture',
  chip: chip1, cur: 1,
  body: tape({ x: 60, y: 150, shell: 'g-r', foot: 'RARE', erased: true }) + slider,
  footer: 'ARCHIVED',
});

const e4 = frame({
  label: 'Lost Media, temps 4 : tampon ERASED',
  chip: chip1, cur: 1,
  body: tape({ x: 90, y: 150, shell: 'g-r', foot: 'RARE', erased: true, extra: stampErased(ERASE_DATE) }),
  footer: 'ERASED · 47 COPIES LEFT',
  tap: true,
});

/* ---------- RE-RECORD, tape 4/4 (Common → Rare, two levels) ---------- */
const DOG = ['Dog hears its', 'own bark'];
const chip4 = 'TAPE REPORT · 4/4';

const u1 = frame({
  label: 'Montée de rareté, temps 1 : ancienne couleur',
  chip: chip4, cur: 4,
  body: tape({ x: 90, y: 150, shell: 'g-c', title: DOG, foot: 'COMMON' }),
  footer: 'COMMON',
});

const u2 = frame({
  label: 'Montée de rareté, temps 2 : réenregistrement',
  chip: chip4, cur: 4,
  body: tape({ x: 90, y: 150, shell: 'g-u', shell2: 'g-r', wipe: 0.56, title: DOG, foot: 'RARE', extra: tracking + spin })
    + `<g transform="translate(103,360)">${['C', 'U', 'R'].map((l, i) => `
      <rect x="${i * 34}" y="0" width="26" height="32" rx="4" fill="url(#g-${l.toLowerCase()})" opacity="${i === 2 ? 1 : 0.45}"/>
      ${t(i * 34 + 13, 22, 16, 'vt', i === 1 ? '#141518' : '#F2EEE2', l, 'text-anchor="middle"')}`).join('')}
      ${note(47, 50, 'PASS 2 OF 2', 'middle')}</g>`,
  footer: 'COMMON → RARE',
});

const u3 = frame({
  label: 'Montée de rareté, temps 3 : tampon UPGRADED',
  chip: chip4, cur: 4,
  body: `<ellipse cx="150" cy="232" rx="112" ry="112" fill="#3D7BFF" opacity=".09"/>`
    + tape({ x: 90, y: 150, shell: 'g-r', title: DOG, foot: 'RARE', extra: stampUpgraded('C') }),
  footer: 'COMMON → RARE',
  tap: true,
});

/* ---------- recap ---------- */
const ROWS = [
  { shell: 'g-r', erased: true, l1: 'Erased tape', l2: 'RARE · 47 COPIES LEFT' },
  { shell: 'g-u', l1: 'Grandma rates gas snacks', l2: 'COMMON → UNCOMMON' },
  { shell: 'g-r', l1: 'Goose steals my fries', l2: 'UNCOMMON → RARE', n: 2 },
  { shell: 'g-r', l1: 'Dog hears its own bark', l2: 'COMMON → RARE' },
];
const recap = frame({
  label: 'Écran récap du Tape Report',
  chip: 'TAPE REPORT · 30 NOV', cur: 0, skip: false,
  body: ROWS.map((r, i) => {
    const y = 84 + i * 72;
    return `<rect x="14" y="${y}" width="272" height="62" rx="8" fill="#1A1B1F" stroke="#2A2C33"/>
      <rect x="26" y="${y + 11}" width="30" height="40" rx="4" fill="url(#${r.shell})"/>
      <rect x="29" y="${y + 17}" width="24" height="12" rx="1.5" fill="#F2EEE2"/>
      ${r.erased ? `<rect x="22" y="${y + 24}" width="38" height="11" rx="1.5" fill="none" stroke="${RED}" stroke-width="1.6" transform="rotate(-14 41 ${y + 30})"/>` : `<line x1="31" y1="${y + 22}" x2="47" y2="${y + 22}" stroke="${INK}" stroke-width="1.6"/>`}
      ${r.erased
        ? t(70, y + 27, 8.5, 'mi', RED, 'ERASED', 'letter-spacing="1.4"')
        : t(70, y + 27, 12, 'dm', '#E8E6E1', r.l1, 'font-weight="700"')}
      ${t(70, y + 46, 15, 'vt', '#A8F07A', r.l2)}
      ${r.n ? `<rect x="234" y="${y + 21}" width="24" height="20" rx="10" fill="#23252B" stroke="#3A3D45"/>${t(246, y + 36, 13, 'vt', '#E8E6E1', `×${r.n}`, 'text-anchor="middle"')}` : ''}
      <path d="M268,${y + 25} L274,${y + 31} L268,${y + 37}" fill="none" stroke="#6B6E76" stroke-width="1.8" stroke-linecap="round"/>`;
  }).join('')
    + key(14, 520, 272, 'DONE', { primary: true }),
});

/* ---------- the erased tape elsewhere ---------- */
const camcorder = frame({
  label: 'Caméscope : lecture d\'une cassette effacée',
  body: `<rect x="34" y="70" width="232" height="330" rx="14" fill="#1A1B1F" stroke="#33363D"/>
    <rect x="72" y="84" width="156" height="252" rx="6" fill="url(#g-blue)"/>
    <g stroke="#000" stroke-opacity=".12">${Array.from({ length: 42 }, (_, i) => `<line x1="72" y1="${86 + i * 6}" x2="228" y2="${86 + i * 6}"/>`).join('')}</g>
    ${t(80, 102, 14, 'vt', '#F2EEE2', '▶ PLAY  0:00')}
    ${t(150, 206, 28, 'vt', '#F2EEE2', 'NO SIGNAL', 'text-anchor="middle"')}
    ${t(150, 232, 9, 'mi', '#F2EEE2', 'ERASED', 'text-anchor="middle" letter-spacing="2"')}
    ${t(150, 250, 15, 'vt', '#F2EEE2', ERASE_DATE, 'text-anchor="middle"')}
    <rect x="72" y="340" width="156" height="22" fill="#0E0F12"/>
    ${t(78, 355, 12, 'vt', '#E8E6E1', 'MM-DV #0412')}
    ${t(222, 355, 12, 'vt', '#A8F07A', 'R · SCIENCE', 'text-anchor="end"')}`
    + key(14, 500, 120, 'DISPLAY') + key(142, 500, 144, 'EJECT', { primary: true }),
});

const recycle = frame({
  label: 'Feuille de recyclage d\'une cassette effacée',
  body: `<g opacity=".25">${tape({ x: 90, y: 70, shell: 'g-r', foot: 'RARE', erased: true, extra: stampErased(ERASE_DATE) })}</g>
    <rect x="0" y="262" width="300" height="358" rx="20" fill="#1C1E23"/>
    <rect x="128" y="272" width="44" height="4" rx="2" fill="#3A3D45"/>
    ${tape({ x: 22, y: 300, s: 0.5, shell: 'g-r', foot: 'RARE', erased: true, extra: stampErased(ERASE_DATE) })}
    ${t(100, 314, 10, 'mi', '#E8E6E1', 'RECYCLE?', 'letter-spacing="1.2"')}
    ${t(100, 334, 15, 'vt', '#A8F07A', 'RARE · ERASED')}
    ${t(100, 362, 13, 'dm', '#FFD43B', '47 copies left.', 'font-weight="700"')}
    ${t(100, 380, 13, 'dm', '#FFD43B', '46 after this one.', 'font-weight="700"')}
    ${t(100, 402, 12, 'dm', '#A29F97', 'Its stickers will be lost.')}
    <line x1="22" y1="430" x2="278" y2="430" stroke="#2A2C33"/>
    ${t(22, 462, 26, 'vt', '#A8F07A', '+150 SPOOLS')}
    ${t(278, 460, 13, 'vt', '#6B6E76', '60 × 2.5', 'text-anchor="end"')}`
    + key(14, 500, 120, 'KEEP') + key(142, 500, 144, 'RECYCLE', { primary: true, danger: true }),
});

/* ---------- page ---------- */
const figure = (svg, title, rows) => `
  <figure class="frame">
    <div class="phone">${svg}</div>
    <figcaption>
      <h3>${title}</h3>
      <dl>${rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    </figcaption>
  </figure>`;

const erasedBoard = [
  figure(e1, '1 · Signal lost', [
    ['3D', "La cassette dans sa case, à sa couleur de rareté. Au-dessus, l'écran du caméscope passe à la neige, puis à l'écran bleu."],
    ['Son', 'Souffle de neige, puis silence.'],
  ]),
  figure(e2, '2 · Erasing', [
    ['3D', "Les bobines freinent net. La bande dans la fenêtre passe du brun au gris. Une gomme efface le titre manuscrit : il reste les lignes vides."],
    ['Son', 'Couinement de bande qui freine, frottement de gomme.'],
  ]),
  figure(e3, '3 · Archived', [
    ['3D', "La cassette pivote. Au dos, le curseur de protection REC/SAVE claque sur SAVE : plus personne ne peut enregistrer dessus. La bulle « BACK » n'est qu'une loupe pour cette planche."],
    ['Son', 'Clic sec.'],
  ]),
  figure(e4, '4 · Erased', [
    ['3D', 'La cassette revient de face. Le tampon rouge ERASED, avec la date, se plaque en diagonale sur la case.'],
    ['Écran', 'Bandeau <code>+ STAMP · ERASED</code>, puis le bandeau final. Tenu jusqu\'au tap.'],
    ['Son', 'Coup de tampon.'],
  ]),
].join('');

const upBoard = [
  figure(u1, '1 · Ancienne couleur', [
    ['3D', 'La cassette dans sa case, à sa couleur avant la montée.'],
    ['Son', 'Clic de touche REC.'],
  ]),
  figure(u2, '2 · Re-record', [
    ['3D', "Des lignes de tracking balaient la coque. La nouvelle couleur la remplit d'un bout à l'autre, comme une tête d'enregistrement qui passe. Les bobines s'emballent avec l'effet de reveal de la nouvelle rareté."],
    ['Niveaux', "Un passage par niveau gagné : ici gris (Uncommon), puis bleu (Rare). La rangée C · U · R n'est qu'une aide de lecture de la planche."],
    ['Son', 'Rembobinage, puis la signature de reveal de la nouvelle rareté.'],
  ]),
  figure(u3, '3 · Upgraded', [
    ['3D', "Le tampon UPGRADED — was C se plaque sur la case, avec le geste des stickers. Un exemplaire déjà tamponné garde son « was X »."],
    ['Écran', 'Bandeau <code>+ STAMP · UPGRADED</code>, puis le bandeau final. Tenu jusqu\'au tap. Aucune valeur en Spools.'],
    ['Son', 'Coup de tampon.'],
  ]),
].join('');

const endBoard = [
  figure(recap, 'Récap', [
    ['Écran', "Tous les changements, dans l'ordre du report. Chaque ligne ouvre sa cassette. DONE mène à HOME. SKIP ALL arrive aussi ici."],
    ['Règle', 'Une ligne par carte ; ×2 quand le joueur a plusieurs exemplaires. Une cassette effacée n\'a jamais de titre.'],
  ]),
  figure(camcorder, 'Lire une cassette effacée', [
    ['Écran', "PLAY SHORT ouvre le caméscope sans charger de lecteur YouTube : écran bleu NO SIGNAL et date d'effacement. Le bandeau garde nos données : numéro MM-DV, rareté, archétype."],
  ]),
  figure(recycle, 'Recycler une cassette effacée', [
    ['Écran', 'La feuille annonce le stock avant la confirmation. Valeur ×2,5 (ici une Rare : 60 × 2,5).'],
    ['Règle', 'Chaque recyclage fait baisser le compteur pour tout le monde.'],
  ]),
].join('');

const PUSHES = [
  ['1 montée', 'Dog hears its own bark went Rare. You pulled it as Common.'],
  ['Plusieurs montées', '3 of your tapes leveled up.'],
  ['1 effacement', 'One of your tapes was erased. 47 copies left.'],
  ['Plusieurs effacements', '2 of your tapes were erased.'],
  ['Montées et effacements', 'Tape report: 3 up, 1 erased.'],
];

const COPY = [
  ['Push · 1 montée', '{title} went {Rarity}. You pulled it as {Rarity}.'],
  ['Push · plusieurs montées', '{n} of your tapes leveled up.'],
  ['Push · 1 effacement', 'One of your tapes was erased. {N} copies left.'],
  ['Push · plusieurs effacements', '{m} of your tapes were erased.'],
  ['Push · mélange', 'Tape report: {n} up, {m} erased.'],
  ['Notifications · montée', '{title} → {RARITY} · pulled as {RARITY}'],
  ['Notifications · effacement', 'Tape erased · {N} copies left'],
  ['Chrome du report', 'TAPE REPORT · {i}/{total} &nbsp;·&nbsp; SKIP ALL &nbsp;·&nbsp; TAP TO CONTINUE'],
  ['ERASED · bandeaux, dans l\'ordre', 'SIGNAL LOST<br>ERASING…<br>ARCHIVED<br>+ STAMP · ERASED<br>ERASED · {N} COPIES LEFT'],
  ['RE-RECORD · bandeaux, dans l\'ordre', '{OLD}<br>{OLD} → {NEW}<br>+ STAMP · UPGRADED<br>{OLD} → {NEW}'],
  ['Récap', 'TAPE REPORT · {date} &nbsp;·&nbsp; DONE'],
  ['Caméscope', 'NO SIGNAL · ERASED · {date}'],
  ['Recyclage', '{N} copies left. {N-1} after this one.'],
  ['Wishlist', 'TRADE ONLY'],
];

const html = `<meta charset="utf-8">
<title>Tape Report</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Michroma&family=Permanent+Marker&family=VT323&display=swap">
<style>
/* Layout: design spec in the POC language (web/styles.css), same as the tuto planche. The refresh flow, then the two storyboards as rows of phone frames with notes, then the erased tape elsewhere and the reference copy. Single dark look on purpose: the app is dark. */
:root {
  --bg: #141518;
  --bg-spot: #1b2030;
  --panel: #1c1e23;
  --line: #33363d;
  --line-soft: #26282f;
  --text: #e8e6e1;
  --dim: #a29f97;
  --yellow: #ffd43b;
  --lcd: #a8f07a;
  --red: #ff6b6b;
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
.sec-head p { margin: 0; color: var(--dim); max-width: 72ch; }
code { font-family: var(--f-lcd); font-size: 17px; color: var(--lcd); line-height: 1; }

/* timeline */
.timeline { display: flex; gap: 8px; flex-wrap: wrap; margin: 0; padding: 0; list-style: none; }
.timeline li { flex: 1 1 160px; min-width: 0; padding: 10px 12px; border-radius: 6px; border: 1px solid var(--line); background: var(--panel); display: grid; gap: 2px; }
.timeline .n { font-family: var(--f-lcd); font-size: 22px; line-height: 1; color: var(--lcd); }
.timeline .k { font-size: 13px; color: var(--dim); }
.timeline .is-key { border-color: var(--yellow); }
.timeline .is-key .n { color: var(--yellow); }
.timeline .is-red .n { color: var(--red); }

/* pushes */
.pushes { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px; }
.push-case { display: grid; gap: 6px; min-width: 0; }
.push-case > span { font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--dim); }
.push { display: grid; grid-template-columns: 38px 1fr; gap: 10px; align-items: start; padding: 12px; border-radius: 16px; background: #24262c; border: 1px solid var(--line); }
.push .icon { width: 38px; height: 38px; border-radius: 9px; background: var(--yellow); color: #141518; font-family: var(--f-lcd); font-size: 20px; display: grid; place-items: center; }
.push p { margin: 0; font-size: 14px; line-height: 1.35; min-width: 0; }
.push .head { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; color: var(--dim); }
.push .head b { color: var(--text); }

/* rules */
.rules { overflow-x: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
table { width: 100%; border-collapse: collapse; min-width: 560px; }
th, td { text-align: left; vertical-align: top; padding: 12px 14px; border-bottom: 1px solid var(--line-soft); font-size: 14px; }
tr:last-child th, tr:last-child td { border-bottom: 0; }
thead th { font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--dim); border-bottom: 1px solid var(--line); }
tbody th { font-weight: 700; color: var(--dim); width: 22%; }
td b { color: var(--yellow); font-weight: 700; }
.note { margin: 0; font-size: 14px; color: var(--dim); max-width: 80ch; }
.note b { color: var(--text); }
.keep-lose { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
.keep-lose div { padding: 14px 16px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); display: grid; gap: 4px; min-width: 0; }
.keep-lose h3 { font-size: 13px; letter-spacing: .12em; text-transform: uppercase; }
.keep-lose .keep h3 { color: var(--lcd); }
.keep-lose .lose h3 { color: var(--red); }
.keep-lose p { margin: 0; font-size: 14px; }

/* storyboard */
.board { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 28px 20px; }
.frame { margin: 0; display: grid; gap: 14px; align-content: start; min-width: 0; }
.phone { max-width: 300px; width: 100%; justify-self: center; }
.phone svg { display: block; width: 100%; height: auto; border-radius: 22px; box-shadow: 0 0 0 1px var(--line), 0 18px 40px rgba(0,0,0,.45); }
figcaption { display: grid; gap: 8px; }
dl { margin: 0; display: grid; gap: 6px; }
dl div { display: grid; grid-template-columns: 62px 1fr; gap: 8px; }
dt { font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--dim); padding-top: 2px; }
dd { margin: 0; font-size: 14px; }

.copy { overflow-x: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); }
.copy td:first-child { white-space: nowrap; color: var(--dim); width: 24%; }
.copy td:last-child { font-family: var(--f-lcd); font-size: 18px; line-height: 1.35; color: var(--lcd); }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
</style>
${defs}
<main class="page">
  <header>
    <p class="eyebrow">Game design · manifeste §19 · 24/11/2026</p>
    <h1>Le Tape Report</h1>
    <p class="lead">Après chaque refresh du catalogue, le joueur découvre ce qui est arrivé à ses cassettes depuis le précédent : celles dont la <b>rareté a monté</b>, et celles dont le Short a <b>disparu de YouTube</b>. Une notification, puis une séquence qui anime chaque changement, une cassette à la fois.</p>
  </header>

  <section aria-labelledby="h-refresh">
    <div class="sec-head">
      <h2 id="h-refresh">Après un refresh</h2>
      <p>Au lancement, Thibaut lance le refresh à la main, sans jour fixe, et au moins tous les 30 jours. Chaque joueur dont les cassettes ont changé reçoit une seule push.</p>
    </div>
    <ol class="timeline">
      <li><span class="n">REFRESH</span><span class="k">Lancé à la main : vues, Score de Culte, Shorts encore en ligne</span></li>
      <li><span class="n">PUSH</span><span class="k">Une par joueur, à la fin du refresh. Entre 22 h et 9 h (heure locale), elle part à 9 h</span></li>
      <li class="is-key"><span class="n">1RE OUVERTURE</span><span class="k">Le Tape Report se lance avant HOME, une fois</span></li>
      <li><span class="n">FIN</span><span class="k">Récap, puis HOME</span></li>
    </ol>
    <div class="pushes">
      ${PUSHES.map(([k, p]) => `<div class="push-case"><span>${k}</span><div class="push"><div class="icon" aria-hidden="true">MM</div><div><p class="head"><b>MemeMasters</b><span>now</span></p><p>${p}</p></div></div></div>`).join('')}
    </div>
    <p class="note"><b>Une push d'effacement ne cite jamais le titre :</b> il n'existe plus. Le report s'ouvre aussi en tapant la push. Si l'app s'ouvre sur un lien d'échange ou de partage, il attend le prochain passage sur HOME.</p>
  </section>

  <section aria-labelledby="h-order">
    <div class="sec-head">
      <h2 id="h-order">L'ordre du report</h2>
      <p>Toutes les cassettes changées sont animées, une par carte (pas par exemplaire). Les effacements d'abord, puis les montées de la plus petite à la plus grosse : la meilleure arrive en dernier, comme au reveal. Un tap à la fin d'une animation passe à la suivante ; SKIP ALL mène au récap. Un joueur absent pendant plusieurs refresh reçoit un seul report qui cumule tout.</p>
    </div>
    <ol class="timeline">
      <li class="is-red"><span class="n">1/4</span><span class="k">Rare effacée · ERASED</span></li>
      <li><span class="n">2/4</span><span class="k">Common → Uncommon</span></li>
      <li><span class="n">3/4</span><span class="k">Uncommon → Rare · 2 exemplaires</span></li>
      <li class="is-key"><span class="n">4/4</span><span class="k">Common → Rare · deux niveaux</span></li>
    </ol>
  </section>

  <section aria-labelledby="h-erased">
    <div class="sec-head">
      <h2 id="h-erased">ERASED · une Lost Media (1/4)</h2>
      <p>Environ 5 s. Même grammaire que le reveal : la cassette, puis la case. Le Short est constaté hors ligne à deux refresh espacés d'au moins 7 jours ; la cassette perd alors toutes ses données YouTube.</p>
    </div>
    <div class="board">${erasedBoard}</div>
  </section>

  <section aria-labelledby="h-up">
    <div class="sec-head">
      <h2 id="h-up">RE-RECORD · une montée de rareté (4/4)</h2>
      <p>Environ 3 s, plus 1 s par niveau supplémentaire. Ici une Common qui passe Rare en un seul refresh.</p>
    </div>
    <div class="board">${upBoard}</div>
    <p class="note"><b>Version courte</b> (mode rapide, réduction de mouvement) : fondu de l'ancien état au nouveau, tampon posé sans geste, bandeau final. <b>Aucune valeur</b> (Spools, recyclage) dans les deux animations.</p>
  </section>

  <section aria-labelledby="h-after">
    <div class="sec-head">
      <h2 id="h-after">Après le report, et la cassette effacée partout</h2>
      <p>Les règles de l'API YouTube limitent à 30 jours la conservation du titre, de la miniature, du nom de chaîne et des stats ; une vidéo supprimée ne peut plus être rafraîchie. Une cassette effacée perd donc ces données dès son passage en Lost Media, partout dans l'app. Texte exact de la règle à confirmer par Antigravity et le juriste.</p>
    </div>
    <div class="keep-lose">
      <div class="keep"><h3>Elle garde</h3><p>Rareté (figée), archétype, tag, numéro MM-DV, date du tirage, date d'effacement, case et finition, stickers, numéro de série, PROPOSÉ PAR, « Échangé avec ».</p></div>
      <div class="lose"><h3>Elle perd</h3><p>Titre, créateur, miniature, vues, likes, engagement, et la vidéo. Plus aucune montée de rareté.</p></div>
    </div>
    <div class="board">${endBoard}</div>
    <div class="rules">
      <table>
        <thead><tr><th scope="col">Où</th><th scope="col">Cassette effacée</th></tr></thead>
        <tbody>
          <tr><th scope="row">Case</th><td>Tampon mécanique <code>ERASED</code> daté, hors plafond de 3 stickers.</td></tr>
          <tr><th scope="row">J-card verso</th><td>Les stats YouTube laissent place à <code>ERASED {date}</code> et au compteur de copies.</td></tr>
          <tr><th scope="row">Caddy, vitrine</th><td>Label vide, bande grise, tampon. Elle reste à sa place.</td></tr>
          <tr><th scope="row">Barres d'archétype</th><td>Sort du total à compléter pour ceux qui ne l'ont pas ; reste comptée pour ceux qui l'ont.</td></tr>
          <tr><th scope="row">Tirages, craft</th><td>Retirée des deux. <b>L'échange devient le seul moyen de l'obtenir.</b></td></tr>
          <tr><th scope="row">Compteur</th><td><code>{N} COPIES LEFT</code> : tous les exemplaires, tous joueurs confondus. Le stock est figé et baisse à chaque recyclage.</td></tr>
          <tr><th scope="row">Wishlist</th><td>Marquée <code>TRADE ONLY</code>.</td></tr>
          <tr><th scope="row">Bibliothèque, partage</th><td>Fiche ERASED sans titre ni vidéo, avec le compteur. Le lien de partage y mène.</td></tr>
          <tr><th scope="row">Offres d'échange ouvertes</th><td>Annulées, les deux joueurs prévenus. Pareil pour une montée de rareté.</td></tr>
          <tr><th scope="row">Badge Archivist</th><td>Paliers à 1, 10 et 25 Lost Media différentes possédées, au total.</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section aria-labelledby="h-copy">
    <div class="sec-head">
      <h2 id="h-copy">Texte de référence</h2>
      <p>En anglais, ton VHS. À reprendre mot pour mot ; les accolades sont des données.</p>
    </div>
    <div class="copy">
      <table>
        <thead><tr><th scope="col">Moment</th><th scope="col">Texte</th></tr></thead>
        <tbody>${COPY.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</tbody>
      </table>
    </div>
  </section>
</main>`;

writeFileSync(OUT, html);
console.log('wrote', OUT, (html.length / 1024).toFixed(1) + ' KB');
