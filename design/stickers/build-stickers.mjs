// Generates design/stickers/collection-permanente.html (static SVG stickers + table).
import { writeFileSync } from 'node:fs';

const OUT = '/Users/thibautsainrat/mememaster/design/stickers/collection-permanente.html';
const STICKERS_PER_BOOSTER = 3.25; // POC rollRandomStickers: 0.65 / cassette × 5

/* ---------- helpers ---------- */
const f = (n) => Number(n.toFixed(2));
function starPath(cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  let d = `M${cx},${cy - outerR}`;
  for (let i = 0; i < spikes; i++) {
    d += ` L${f(cx + Math.cos(rot) * outerR)},${f(cy + Math.sin(rot) * outerR)}`;
    rot += step;
    d += ` L${f(cx + Math.cos(rot) * innerR)},${f(cy + Math.sin(rot) * innerR)}`;
    rot += step;
  }
  return d + ' Z';
}
function llamaPath() {
  const sc = 2.05, o = -28.5;
  const P = (x, y) => `${f((x + o) * sc)},${f((y + o) * sc)}`;
  return `M${P(7, 0)} L${P(11, 0)} L${P(11, 8.5)} L${P(14, 8.5)} L${P(14, 0)} L${P(18, 0)} L${P(18, 24.5)} Q${P(18, 26)} ${P(19.5, 26)} L${P(50, 26)} Q${P(54, 26)} ${P(54, 30)} L${P(54, 34)} L${P(51, 34)} L${P(51, 30)} L${P(46, 30)} L${P(46, 57)} L${P(40, 57)} L${P(40, 43)} L${P(18, 43)} L${P(18, 57)} L${P(12, 57)} L${P(12, 43)} Q${P(9, 43)} ${P(9, 40)} L${P(9, 15)} L${P(3, 15)} L${P(3, 9)} L${P(7, 9)} Z`;
}
function pixelCells(rows) {
  const cells = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') cells.push({ x, y, c }); }));
  return cells;
}
const pxRects = (cells, s, ox, oy, pad = 0, fill = '', filter = () => true) =>
  cells.filter(filter).map((p) =>
    `<rect x="${ox + p.x * s - pad}" y="${oy + p.y * s - pad}" width="${s + pad * 2}" height="${s + pad * 2}"${fill ? ` fill="${fill}"` : ''}/>`).join('');

// seeded PRNG for glitter
let seed = 20261123;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

/* ---------- effect layers ---------- */
const grain = (clip, op = 0.16) =>
  `<rect x="-130" y="-100" width="260" height="200" filter="url(#f-grain)" clip-path="url(#${clip})" opacity="${op}" style="mix-blend-mode:multiply"/>`;
const sweep = (clip, op = 0.6, attr = 'clip-path') =>
  `<g ${attr}="url(#${clip})"><g class="fx-sweep"><rect x="-34" y="-160" width="62" height="320" fill="url(#g-gloss)" opacity="${op}" transform="skewX(-20)"/></g></g>`;
const holo = (clip, op = 0.85, blend = 'multiply', attr = 'clip-path') =>
  `<g ${attr}="url(#${clip})" style="mix-blend-mode:${blend}" opacity="${op}"><g class="fx-ptr"><g class="fx-holo"><rect x="-400" y="-160" width="800" height="320" fill="url(#g-rainbow)"/></g></g></g>`;

/* ---------- the 20 stickers ---------- */
const ART = {
  rewind: () => {
    const shape = `<rect x="-118" y="-38" width="236" height="76" rx="8"/>`;
    return `<defs><clipPath id="c-rewind">${shape}</clipPath></defs>
      <rect x="-118" y="-38" width="236" height="76" rx="8" fill="#FFD43B"/>
      ${grain('c-rewind')}
      <rect x="-118" y="-38" width="236" height="76" rx="8" fill="none" stroke="#141518" stroke-width="5"/>
      <text class="t-dm" font-weight="700" font-size="20" y="-12" fill="#141518">◀◀ BE KIND ◀◀</text>
      <text class="t-mi" font-size="21" y="15" fill="#141518">REWIND</text>`;
  },

  price_tag: () => `<defs><clipPath id="c-price"><rect x="-84" y="-44" width="168" height="88" rx="6"/></clipPath></defs>
      <rect x="-84" y="-44" width="168" height="88" rx="6" fill="#FF5C1A"/>
      ${grain('c-price', 0.14)}
      <rect x="-76" y="-36" width="152" height="72" fill="none" stroke="#FFF3E0" stroke-width="3"/>
      <text class="t-dm" font-weight="700" font-size="16" y="-17" fill="#141518">VIDEO RENTAL</text>
      <text class="t-vt" font-size="46" y="13" fill="#141518">$2.99</text>`,

  hifi: () => `<defs><linearGradient id="g-hifi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1B1E24"/><stop offset=".5" stop-color="#343A46"/><stop offset="1" stop-color="#141518"/></linearGradient></defs>
      <rect x="-96" y="-34" width="192" height="68" rx="6" fill="url(#g-hifi)" stroke="#DCE3EE" stroke-width="4"/>
      <text class="t-mi" font-size="22" y="-9" fill="#A8F07A">HI-FI HQ</text>
      <text class="t-dm" font-weight="700" font-size="15" y="16" fill="#E8E6E1">STEREO · MASTER</text>`,

  llama: () => {
    const d = llamaPath();
    return `<path d="${d}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="18" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="${d}" fill="#0D0E11"/>`;
  },

  rec: () => `<rect x="-104" y="-36" width="208" height="72" rx="36" fill="#141518" stroke="#F4F1D0" stroke-width="4"/>
      <circle cx="-64" cy="0" r="17" fill="#3A1513"/>
      <circle class="rec-dot" cx="-64" cy="0" r="15" fill="#FF453A"/>
      <text class="t-mi ta-s" font-size="26" x="-36" y="-8" fill="#F4F1D0">REC</text>
      <text class="t-vt ta-s" font-size="22" x="-36" y="17" fill="#A8F07A">SP 0:00:07</text>`,

  new_release: () => `<path d="M-122,-34 H122 L104,0 L122,34 H-122 L-104,0 Z" fill="#D62828" stroke="#FFF3E0" stroke-width="4" stroke-linejoin="round"/>
      <text class="t-mi" font-size="17" y="-6" fill="#FFD43B">NEW RELEASE</text>
      <text class="t-dm" font-weight="700" font-size="12.5" y="17" letter-spacing="2.4" fill="#FFF3E0">THIS WEEK ONLY</text>`,

  late_fee: () => `<defs>
        <path id="lf-top" d="M-54.5,0 A54.5,54.5 0 0 1 54.5,0"/>
        <path id="lf-bot" d="M-54.5,0 A54.5,54.5 0 0 0 54.5,0"/>
        <clipPath id="c-late"><circle r="70"/></clipPath>
      </defs>
      <g transform="rotate(-9)">
        <circle r="70" fill="#F2EEE2"/>
        ${grain('c-late', 0.2)}
        <g filter="url(#f-ink)">
          <circle r="62" fill="none" stroke="#C92A2A" stroke-width="5"/>
          <circle r="47" fill="none" stroke="#C92A2A" stroke-width="2"/>
          <text class="t-dm" font-weight="700" font-size="12.5" letter-spacing="2.2" fill="#C92A2A"><textPath href="#lf-top" startOffset="50%">LATE RETURN</textPath></text>
          <text class="t-dm" font-weight="700" font-size="12.5" letter-spacing="2.2" fill="#C92A2A"><textPath href="#lf-bot" startOffset="50%">$1.00 PER DAY</textPath></text>
          <text class="t-dm" font-size="11" x="-55" y="0" fill="#C92A2A">★</text>
          <text class="t-dm" font-size="11" x="55" y="0" fill="#C92A2A">★</text>
          <rect x="-60" y="-16" width="120" height="32" fill="#C92A2A"/>
          <text class="t-mi" font-size="15" y="1" fill="#F2EEE2">OVERDUE</text>
        </g>
      </g>`,

  loading: () => {
    let blocks = '';
    for (let i = 0; i < 10; i++) {
      const x = -94 + i * 19;
      blocks += `<rect x="${x}" y="6" width="15" height="13" fill="#2C4127"/>`;
      blocks += `<rect class="ld-b" x="${x}" y="6" width="15" height="13" fill="#A8F07A" opacity="${i < 7 ? 1 : 0}"/>`;
    }
    return `<rect x="-112" y="-36" width="224" height="72" rx="10" fill="#1D2A1B" stroke="#0E150D" stroke-width="4"/>
      <rect x="-104" y="-28" width="208" height="56" rx="4" fill="none" stroke="#2C3F29" stroke-width="2"/>
      <g filter="url(#f-lcd)">
        <text class="t-vt ta-s" font-size="25" x="-95" y="-11" fill="#A8F07A">LOADING...</text>
        <text class="t-vt ta-e ld-pct" font-size="25" x="95" y="-11" fill="#A8F07A">70%</text>
        ${blocks}
      </g>`;
  },

  pixel_heart: () => {
    const rows = ['.##.##.', '#hh####', '#h#####', '.#####.', '..###..', '...#...'];
    const cells = pixelCells(rows), s = 16, ox = -56, oy = -52;
    return `<defs><clipPath id="c-heart">${pxRects(cells, s, ox, oy)}</clipPath></defs>
      <g fill="#FFFFFF">${pxRects(cells, s, ox, oy, 9)}</g>
      <g fill="#FF2E5B">${pxRects(cells, s, ox, oy)}</g>
      <g fill="#C9184A">${pxRects(cells, s, ox, oy, 0, '', (p) => (p.y === 3 && p.x === 5) || (p.y === 4 && p.x === 4) || (p.y === 2 && p.x === 6) || (p.y === 5))}</g>
      <g fill="#FFD1DC">${pxRects(cells, s, ox, oy, 0, '', (p) => p.c === 'h')}</g>
      <rect x="-56" y="-52" width="112" height="96" fill="url(#g-puffy)" clip-path="url(#c-heart)"/>
      <ellipse cx="-30" cy="-30" rx="9" ry="5" fill="#FFFFFF" opacity=".7" transform="rotate(-30 -30 -30)"/>
      <text class="t-vt" font-size="40" x="2" y="-8" fill="#FFFFFF">+1</text>`;
  },

  cursor: () => {
    const P = [[0, 0], [0, 16], [4, 12], [7, 19], [10, 18], [7, 11], [12, 11]].map(([x, y]) => `${-62 + x * 6},${-64 + y * 6}`).join(' ');
    return `<g transform="translate(-32,6)">
      <g fill="#FFFFFF" stroke="#FFFFFF" stroke-width="20" stroke-linejoin="round">
        <polygon points="${P}"/>
        <rect x="18" y="16" width="112" height="34"/>
      </g>
      <polygon points="${P}" fill="#FFFFFF" stroke="#141518" stroke-width="5" stroke-linejoin="miter"/>
      <rect x="18" y="16" width="112" height="34" fill="#FFFFE1" stroke="#141518" stroke-width="2.5"/>
      <text class="t-dm" font-weight="700" font-size="15" x="74" y="33" letter-spacing="1" fill="#141518">CLICK ME</text>
      </g>`;
  },

  staff_pick: () => {
    const d = starPath(0, 0, 18, 66, 58);
    return `<defs><clipPath id="c-staff"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="#E03131"/>
      ${sweep('c-staff', 0.5)}
      <path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="4"/>
      <text class="t-dm" font-weight="700" font-size="20" y="-12" fill="#FFFFFF">★ STAFF ★</text>
      <text class="t-mi" font-size="24" y="15" fill="#FFFFFF">PICK</text>`;
  },

  viral_alert: () => {
    const d = 'M0,-64 L74,52 L-74,52 Z';
    return `<defs><clipPath id="c-viral"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="#FFD43B"/>
      <rect x="-80" y="-70" width="160" height="130" fill="url(#p-prism)" clip-path="url(#c-viral)"/>
      ${sweep('c-viral', 0.85)}
      <path d="${d}" fill="none" stroke="#141518" stroke-width="7" stroke-linejoin="round"/>
      <text class="t-dm" font-weight="700" font-size="34" y="-6" fill="#D62828">!</text>
      <text class="t-mi" font-size="17" y="30" fill="#141518">VIRAL</text>`;
  },

  deal_with_it: () => {
    const rows = [
      '######################',
      '.##WW#######WW#######.',
      '..##WW###....##WW###..',
      '...#####......#####...',
    ];
    const cells = pixelCells(rows), s = 10, ox = -110, oy = -42;
    const lens = (p) => p.y >= 1;
    return `<defs><clipPath id="c-lens">${pxRects(cells, s, ox, oy, 0, '', lens)}</clipPath></defs>
      <g fill="#FFFFFF">${pxRects(cells, s, ox, oy, 8)}<rect x="-86" y="6" width="172" height="46" rx="4"/></g>
      <g fill="#141518">${pxRects(cells, s, ox, oy, 0, '', (p) => p.c === '#')}</g>
      <g clip-path="url(#c-lens)"><g class="fx-ptr"><g class="fx-holo"><rect x="-400" y="-60" width="800" height="120" fill="url(#g-mirror)"/></g></g></g>
      <g fill="#FFFFFF">${pxRects(cells, s, ox, oy, 0, '', (p) => p.c === 'W')}</g>
      <rect x="-78" y="14" width="156" height="30" rx="3" fill="#141518"/>
      <text class="t-mi" font-size="12" y="29.5" fill="#FFFFFF">DEAL WITH IT</text>`;
  },

  err_404: () => `<defs><clipPath id="c-404"><rect x="-102" y="-58" width="204" height="116" rx="10"/></clipPath></defs>
      <rect x="-102" y="-58" width="204" height="116" rx="10" fill="#1D3BA8"/>
      <g class="gl-c"><text class="t-mi" font-size="46" y="-14" fill="#00F5D4">404</text></g>
      <g class="gl-m"><text class="t-mi" font-size="46" y="-14" fill="#FF006E">404</text></g>
      <text class="t-mi" font-size="46" y="-14" fill="#F2EEE2">404</text>
      <text class="t-vt" font-size="25" y="26" fill="#F2EEE2">TAPE NOT FOUND</text>
      <g class="gl-slice" clip-path="url(#c-404)"><rect x="-102" y="10" width="204" height="7" fill="#00F5D4" opacity=".35"/></g>
      <rect x="-102" y="-58" width="204" height="116" fill="url(#p-scan)" clip-path="url(#c-404)"/>
      <rect x="-102" y="-58" width="204" height="116" rx="10" fill="none" stroke="#F2EEE2" stroke-width="4"/>`,

  hologram: () => {
    let rings = '';
    for (let i = 0; i < 7; i++) rings += `<ellipse rx="${90 - i * 7}" ry="${58 - i * 4.5}" fill="none" stroke="#FFFFFF" stroke-width=".9" opacity=".55"/>`;
    return `<defs><clipPath id="c-holo"><ellipse rx="96" ry="64"/></clipPath></defs>
      <ellipse rx="96" ry="64" fill="url(#g-silver)"/>
      ${holo('c-holo', 0.95)}
      <g clip-path="url(#c-holo)">${rings}</g>
      ${sweep('c-holo', 0.7)}
      <ellipse rx="96" ry="64" fill="none" stroke="#8C939E" stroke-width="3"/>
      <rect x="-70" y="-24" width="140" height="48" rx="4" fill="#FFFFFF" opacity=".35"/>
      <text class="t-mi" font-size="19" y="-7" fill="#1B2230">GENUINE</text>
      <text class="t-dm" font-weight="700" font-size="11.5" letter-spacing="3" y="14" fill="#1B2230">ORIGINAL TAPE</text>`;
  },

  midnight_show: () => {
    const shapes = `<circle cx="-14" cy="-14" r="30" mask="url(#m-moon)"/>
        <path d="${starPath(36, -30, 5, 10, 4.2)}"/>
        <path d="${starPath(30, 2, 5, 6, 2.6)}"/>
        <path d="${starPath(-44, 16, 5, 5, 2.2)}"/>
        <text class="t-mi" font-size="13.5" y="27">MIDNIGHT</text>
        <text class="t-vt" font-size="19" y="44">SHOW 00:00</text>`;
    return `<defs><mask id="m-moon" maskUnits="userSpaceOnUse" x="-130" y="-100" width="260" height="200"><circle cx="-14" cy="-14" r="30" fill="#fff"/><circle cx="-1" cy="-24" r="26" fill="#000"/></mask></defs>
      <circle r="66" fill="#121A33" stroke="#C9E8A6" stroke-width="3"/>
      <g class="fx-phos" fill="#B6FF7A" filter="url(#f-phos)">${shapes}</g>
      <g fill="#E9FFC4">${shapes}</g>`;
  },

  seen_it: () => `<defs><clipPath id="c-seen"><circle r="64"/></clipPath></defs>
      <circle r="64" fill="#F2EEE2"/>
      ${holo('c-seen', 0.35)}
      <g class="eye-open">
        <path d="M-46,-6 Q0,-46 46,-6 Q0,34 -46,-6 Z" fill="#FFFFFF" stroke="#141518" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="0" cy="-6" r="18" fill="#1D3BA8"/>
        <circle cx="0" cy="-6" r="8" fill="#141518"/>
        <circle cx="6" cy="-12" r="4" fill="#FFFFFF"/>
      </g>
      <g class="eye-closed" fill="none" stroke="#141518" stroke-width="5" stroke-linecap="round">
        <path d="M-46,-8 Q0,22 46,-8"/>
        <path d="M-28,4 L-34,16 M-9,10 L-11,23 M9,10 L11,23 M28,4 L34,16"/>
      </g>
      <rect x="-70" y="-70" width="140" height="140" fill="url(#p-lenti)" clip-path="url(#c-seen)"/>
      <circle r="64" fill="none" stroke="#141518" stroke-width="4"/>
      <text class="t-mi" font-size="11.5" y="42" fill="#141518">SEEN IT</text>`,

  golden_spool: () => {
    const cx = -22, cy = -8;
    let holes = '';
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      holes += `<circle cx="${f(cx + Math.cos(a) * 36)}" cy="${f(cy + Math.sin(a) * 36)}" r="14" fill="#000"/>`;
    }
    let teeth = '';
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      teeth += `<rect x="${cx - 2.5}" y="${cy - 14}" width="5" height="6" fill="#fff" transform="rotate(${f((a * 180) / Math.PI)} ${cx} ${cy})"/>`;
    }
    return `<defs><mask id="m-spool" maskUnits="userSpaceOnUse" x="-130" y="-100" width="260" height="200">
        <circle cx="${cx}" cy="${cy}" r="62" fill="#fff"/>${holes}<circle cx="${cx}" cy="${cy}" r="12" fill="#000"/>${teeth}
      </mask>
      <linearGradient id="g-tape" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7A5233"/><stop offset=".5" stop-color="#3E2817"/><stop offset="1" stop-color="#5A3B22"/></linearGradient></defs>
      <path d="M${cx},${cy + 62} C20,60 56,40 108,62 L112,50 C60,28 24,48 ${cx},${cy + 50} Z" fill="url(#g-tape)" stroke="#2A1A0E" stroke-width="1.5"/>
      <g mask="url(#m-spool)">
        <circle cx="${cx}" cy="${cy}" r="62" fill="url(#g-gold)"/>
        <g class="fx-sweep"><rect x="-34" y="-160" width="62" height="320" fill="url(#g-gloss)" opacity=".85" transform="skewX(-20)"/></g>
      </g>
      <circle cx="${cx}" cy="${cy}" r="62" fill="none" stroke="#5E4209" stroke-width="2.5"/>
      <circle cx="${cx}" cy="${cy}" r="55" fill="none" stroke="#FFF1B8" stroke-width="1.4" opacity=".8"/>
      <circle cx="${cx}" cy="${cy}" r="21" fill="none" stroke="#5E4209" stroke-width="1.6" opacity=".7"/>`;
  },

  vip_member: () => `<defs><clipPath id="c-vip"><rect x="-112" y="-70" width="224" height="140" rx="12"/></clipPath>
        <clipPath id="c-vip-chip"><rect x="56" y="-54" width="38" height="30" rx="4"/></clipPath></defs>
      <rect x="-112" y="-70" width="224" height="140" rx="12" fill="url(#g-chrome)"/>
      ${holo('c-vip', 0.5)}
      ${holo('c-vip-chip', 1, 'normal')}
      ${sweep('c-vip', 0.65)}
      <rect x="-112" y="-70" width="224" height="140" rx="12" fill="none" stroke="#4B5260" stroke-width="2.5"/>
      <text class="t-mi ta-s" font-size="10.5" letter-spacing="2" x="-96" y="-42" fill="#1B2230">VIDEOCLUB</text>
      <text class="t-mi ta-s" font-size="18" x="-96" y="-6" fill="#1B2230">VIP MEMBER</text>
      <text class="t-vt ta-s" font-size="30" letter-spacing="3" x="-95" y="27" fill="#FFFFFF" opacity=".7">0000 0001</text>
      <text class="t-vt ta-s" font-size="30" letter-spacing="3" x="-96" y="26" fill="#1B2230">0000 0001</text>
      <text class="t-dm ta-s" font-weight="700" font-size="10" letter-spacing="2" x="-96" y="52" fill="#1B2230">MEMBER SINCE '94</text>`,

  master_tape: () => {
    let d = 'M-118,-32';
    for (let x = -118 + 12; x <= 118; x += 12) d += ` L${x},${-32 + (Math.round(x / 12) % 2 ? 1.2 : -0.8)}`;
    for (let y = -32 + 8, k = 0; y <= 32; y += 8, k++) d += ` L${k % 2 ? 118 : 126},${y}`;
    for (let x = 118 - 12; x >= -118; x -= 12) d += ` L${x},${32 + (Math.round(x / 12) % 2 ? -1 : 0.8)}`;
    for (let y = 32 - 8, k = 0; y >= -32; y -= 8, k++) d += ` L${k % 2 ? -118 : -126},${y}`;
    d += ' Z';
    const groups = { a: '', b: '', c: '' };
    const pastel = ['#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFE885', '#9ED8FF', '#FF9EBB', '#9CFFCE'];
    for (let i = 0; i < 120; i++) {
      const x = f(-124 + rnd() * 248), y = f(-31 + rnd() * 62), r = f(0.7 + rnd() * 1.5);
      const g = ['a', 'b', 'c'][i % 3];
      groups[g] += `<circle cx="${x}" cy="${y}" r="${r}" fill="${pastel[Math.floor(rnd() * pastel.length)]}"/>`;
    }
    const sparkle = (x, y, s) => `<path d="M${x},${y - s} L${x + s * 0.28},${y - s * 0.28} L${x + s},${y} L${x + s * 0.28},${y + s * 0.28} L${x},${y + s} L${x - s * 0.28},${y + s * 0.28} L${x - s},${y} L${x - s * 0.28},${y - s * 0.28} Z" fill="#FFFFFF"/>`;
    return `<defs><clipPath id="c-master"><path d="${d}"/></clipPath></defs>
      <g transform="rotate(-5)">
        <path d="${d}" fill="url(#g-pearl)"/>
        ${holo('c-master', 0.95)}
        <g clip-path="url(#c-master)">
          <g class="tw tw-a">${groups.a}${sparkle(-92, -18, 6)}${sparkle(70, 20, 5)}</g>
          <g class="tw tw-b">${groups.b}${sparkle(96, -16, 7)}${sparkle(-40, 22, 4)}</g>
          <g class="tw tw-c">${groups.c}${sparkle(20, -22, 5)}${sparkle(-108, 14, 4)}</g>
        </g>
        ${sweep('c-master', 0.6)}
        <path d="${d}" fill="none" stroke="#FFFFFF" stroke-opacity=".7" stroke-width="1.5"/>
        <text class="t-pm" font-size="37" x="-4" y="-7" fill="#141518" transform="rotate(-2)">MASTER</text>
        <text class="t-pm" font-size="15.5" x="4" y="20" fill="#C92A2A">DO NOT ERASE</text>
      </g>`;
  },
};

/* ---------- data ---------- */
const TIERS = [
  { id: 'common', name: 'Common', color: '#9EA4B0' },
  { id: 'uncommon', name: 'Uncommon', color: '#3FE08C' },
  { id: 'rare', name: 'Rare', color: '#4E8EFF' },
  { id: 'epic', name: 'Epic', color: '#B27AFF' },
  { id: 'legendary', name: 'Legendary', color: '#FFD43B' },
  { id: 'mythic', name: 'Mythic', color: '#FF4D79' },
];

const FX = {
  'Papier mat': 'Papier imprimé, grain visible.',
  'Papier fluo': 'Orange fluorescent, ressort sur toutes les cases.',
  'Vinyle': 'Vinyle imprimé, finition satinée.',
  'Vinyle découpé': 'Découpé à la forme, contour blanc.',
  'Tampon encreur': 'Encre irrégulière, le papier perce dans les manques.',
  'Bombé': 'Résine bombée, reflet en relief.',
  'Rétroéclairé': 'LCD vert lumineux, la barre se remplit.',
  'Vinyle brillant': 'Un reflet balaie la surface.',
  'Réfléchissant': 'Micro-prismes de panneau routier, reflet vif.',
  'Verres miroir': 'Seuls les verres reflètent, en arc-en-ciel.',
  'Glitch': 'Décalage RVB et lignes de balayage.',
  'Irisé': "L'arc-en-ciel glisse selon l'inclinaison.",
  'Phosphorescent': 'Brille dans le noir, la lueur pulse.',
  'Lenticulaire': "Deux images selon l'angle : l'œil cligne.",
  'Dorure à chaud': "Feuille d'or, reflet métallique.",
  'Chrome irisé': 'Argent miroir, reflets arc-en-ciel.',
  'Holo pailleté': 'Holographique et pailleté, scintille en continu.',
};

const STICKERS = [
  { id: 'rewind', name: 'Be Kind Rewind', poc: true, tier: 'common', fx: 'Papier mat', pct: 13, desc: 'Étiquette de vidéoclub : rembobinez avant de rendre.' },
  { id: 'price_tag', name: 'Rental $2.99', poc: true, tier: 'common', fx: 'Papier fluo', pct: 12, desc: 'Prix de location sur papier fluo, cadre blanc.' },
  { id: 'hifi', name: 'Hi-Fi Stereo', poc: true, tier: 'common', fx: 'Vinyle', pct: 10.5, desc: 'Badge technique de cassette, texte LCD vert.' },
  { id: 'llama', name: 'Llama', poc: true, tier: 'common', fx: 'Vinyle découpé', pct: 9.5, desc: 'Silhouette de lama en vinyle noir.' },
  { id: 'rec', name: 'REC', poc: false, tier: 'common', fx: 'Vinyle', pct: 9, desc: "Témoin d'enregistrement du caméscope. Le point rouge clignote." },

  { id: 'new_release', name: 'New Release', poc: false, tier: 'uncommon', fx: 'Vinyle', pct: 6.5, desc: 'Banderole des nouveautés de la semaine.' },
  { id: 'late_fee', name: 'Late Fee', poc: false, tier: 'uncommon', fx: 'Tampon encreur', pct: 5.5, desc: 'Tampon de retour en retard, 1 $ par jour.' },
  { id: 'loading', name: 'Loading', poc: false, tier: 'uncommon', fx: 'Rétroéclairé', pct: 5, desc: 'Barre de chargement sur écran LCD.' },
  { id: 'pixel_heart', name: 'Pixel Heart', poc: false, tier: 'uncommon', fx: 'Bombé', pct: 4.75, desc: 'Cœur 8-bit +1, gonflé comme un sticker puffy.' },
  { id: 'cursor', name: 'Click Me', poc: false, tier: 'uncommon', fx: 'Vinyle découpé', pct: 4.25, desc: 'Flèche de souris et son infobulle.' },

  { id: 'staff_pick', name: 'Staff Pick', poc: true, tier: 'rare', fx: 'Vinyle brillant', pct: 4, desc: "Sceau festonné du vidéoclub. Posé d'office sur les cartes Mythic et Iconic." },
  { id: 'viral_alert', name: 'Viral Alert', poc: true, tier: 'rare', fx: 'Réfléchissant', pct: 3.5, desc: 'Panneau de danger en film routier.' },
  { id: 'deal_with_it', name: 'Deal With It', poc: false, tier: 'rare', fx: 'Verres miroir', pct: 3, desc: 'Les lunettes pixel du mème.' },
  { id: 'err_404', name: '404 Tape Not Found', poc: false, tier: 'rare', fx: 'Glitch', pct: 2.5, desc: "Écran bleu de cassette introuvable. L'image décroche." },

  { id: 'hologram', name: 'Genuine Hologram', poc: false, tier: 'epic', fx: 'Irisé', pct: 2.2, desc: "Sceau d'authenticité ovale des cassettes originales." },
  { id: 'midnight_show', name: 'Midnight Show', poc: false, tier: 'epic', fx: 'Phosphorescent', pct: 1.8, desc: 'Lune et étoiles de la séance de minuit.' },
  { id: 'seen_it', name: 'Seen It', poc: false, tier: 'epic', fx: 'Lenticulaire', pct: 1.4, desc: "Un œil qui cligne quand on incline la case." },

  { id: 'golden_spool', name: 'Golden Spool', poc: false, tier: 'legendary', fx: 'Dorure à chaud', pct: 0.9, desc: 'Bobine dorée avec sa bande, comme la monnaie Spools.' },
  { id: 'vip_member', name: 'VIP Member', poc: false, tier: 'legendary', fx: 'Chrome irisé', pct: 0.6, desc: 'Carte de membre du vidéoclub n° 0000 0001.' },

  { id: 'master_tape', name: 'Master Tape', poc: false, tier: 'mythic', fx: 'Holo pailleté', pct: 0.1, desc: 'La bande mère, annotée au marqueur : DO NOT ERASE.' },
];

const total = STICKERS.reduce((a, s) => a + s.pct, 0);
if (Math.abs(total - 100) > 1e-9) throw new Error('Pool total = ' + total);
if (STICKERS.length !== 20) throw new Error('count ' + STICKERS.length);

const frFmt = (n) => String(n).replace('.', ',');
const pctTxt = (n) => `${frFmt(n)}&#8239;%`;
const maxPct = Math.max(...STICKERS.map((s) => s.pct));
const tierOf = (id) => TIERS.find((t) => t.id === id);

/* ---------- html ---------- */
const svgFor = (s, i) =>
  `<div class="stk" data-id="${s.id}"><svg viewBox="-130 -100 260 200" role="img" aria-label="Sticker ${s.name}" style="--d:${-((i * 0.83) % 5).toFixed(2)}s">${ART[s.id]()}</svg></div>`;

const tierSummary = TIERS.map((t) => {
  const list = STICKERS.filter((s) => s.tier === t.id);
  const share = f(list.reduce((a, s) => a + s.pct, 0));
  const fx = [...new Set(list.map((s) => s.fx))].join(', ');
  return { ...t, n: list.length, share, fx };
});

const rowsHtml = TIERS.map((t) => {
  const sum = tierSummary.find((x) => x.id === t.id);
  const list = STICKERS.filter((s) => s.tier === t.id);
  const head = `<tr class="tier-row" style="--tc:${t.color}"><th colspan="6" scope="rowgroup"><span class="tier-dot"></span>${t.name}<span class="tier-meta">${sum.n} sticker${sum.n > 1 ? 's' : ''} · ${pctTxt(sum.share)} du pool</span></th></tr>`;
  const rows = list.map((s) => {
    const i = STICKERS.indexOf(s);
    const n = Math.round(1 / (STICKERS_PER_BOOSTER * (s.pct / 100)));
    return `<tr class="s-row" style="--tc:${t.color}">
      <td class="c-vis"><div class="vis">${svgFor(s, i)}</div></td>
      <td class="c-name"><div class="nm">${s.name}</div><div class="meta"><code>${s.id}</code><span class="st ${s.poc ? 'st-poc' : 'st-new'}">${s.poc ? 'Repris du POC' : 'Nouveau'}</span></div><p class="desc">${s.desc}</p></td>
      <td class="c-rar"><span class="pill">${t.name}</span></td>
      <td class="c-fx"><div class="fx-name">${s.fx}</div><div class="fx-desc">${FX[s.fx]}</div></td>
      <td class="c-drop"><div class="pct">${pctTxt(s.pct)}</div><div class="bar" aria-hidden="true"><i style="width:${f((s.pct / maxPct) * 100)}%"></i></div></td>
      <td class="c-freq"><span class="freq-k">1 booster sur</span><b>${n}</b></td>
    </tr>`;
  }).join('');
  return `<tbody>${head}${rows}</tbody>`;
}).join('');

const distBar = tierSummary.map((t) => `<span class="seg" style="--tc:${t.color};flex-grow:${t.share}" title="${t.name} · ${frFmt(t.share)} %"></span>`).join('');
const legend = tierSummary.map((t) => `<li style="--tc:${t.color}"><span class="tier-dot"></span><b>${t.name}</b><span class="lg-n">${t.n} · ${pctTxt(t.share)}</span><span class="lg-fx">${t.fx}</span></li>`).join('');

const sharedDefs = `<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="g-gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="g-rainbow" x1="0" y1="0" x2="1" y2=".3">${['#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF'].flatMap((c) => [c]).concat(['#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB']).map((c, i, a) => `<stop offset="${f(i / (a.length - 1))}" stop-color="${c}"/>`).join('')}</linearGradient>
  <linearGradient id="g-mirror" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#141518" stop-opacity="0"/><stop offset=".38" stop-color="#141518" stop-opacity="0"/><stop offset=".45" stop-color="#9ED8FF" stop-opacity=".75"/><stop offset=".5" stop-color="#F4F6F9" stop-opacity=".9"/><stop offset=".55" stop-color="#FF9EBB" stop-opacity=".7"/><stop offset=".62" stop-color="#141518" stop-opacity="0"/><stop offset="1" stop-color="#141518" stop-opacity="0"/></linearGradient>
  <linearGradient id="g-silver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F4F6F9"/><stop offset=".35" stop-color="#C9D0DA"/><stop offset=".55" stop-color="#F7F8FA"/><stop offset=".8" stop-color="#B8C0CC"/><stop offset="1" stop-color="#EEF1F5"/></linearGradient>
  <linearGradient id="g-chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7B8391"/><stop offset=".22" stop-color="#F4F6F9"/><stop offset=".4" stop-color="#A7AEBA"/><stop offset=".58" stop-color="#EEF0F3"/><stop offset=".78" stop-color="#8A92A0"/><stop offset="1" stop-color="#F1F3F6"/></linearGradient>
  <linearGradient id="g-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8C6A2E"/><stop offset=".28" stop-color="#F4DC97"/><stop offset=".48" stop-color="#A8823A"/><stop offset=".66" stop-color="#FFF1B8"/><stop offset=".84" stop-color="#B88922"/><stop offset="1" stop-color="#8C6A2E"/></linearGradient>
  <linearGradient id="g-pearl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF6FB"/><stop offset=".5" stop-color="#F3F7FF"/><stop offset="1" stop-color="#F7FFF8"/></linearGradient>
  <radialGradient id="g-puffy" cx=".32" cy=".26" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></radialGradient>
  <pattern id="p-prism" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.5" fill="#fff" opacity=".4"/></pattern>
  <pattern id="p-lenti" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="1.3" height="4" fill="#fff" opacity=".3"/></pattern>
  <pattern id="p-scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.6" fill="#000" opacity=".28"/></pattern>
  <filter id="f-grain" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix type="saturate" values="0"/></filter>
  <filter id="f-ink" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="11" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.6 0 0 0 2.05" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
  <filter id="f-phos" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feGaussianBlur in="SourceAlpha" stdDeviation="5" result="b"/><feFlood flood-color="#8CFF4A"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/></feMerge></filter>
  <filter id="f-lcd" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="b"/><feFlood flood-color="#A8F07A" flood-opacity=".75"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs></svg>`;

const html = `<title>Stickers permanents MemeMasters</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Michroma&family=Permanent+Marker&family=VT323&display=swap">
<style>
/* Layout: one column — header, pool split, then a single table grouped by rarity; each visual sits on a jewel-case swatch.
   Single dark look on purpose: it is the POC palette (web/styles.css) and the stickers live on dark cases. */
:root {
  --bg: #141518;
  --bg-spot: #26282e;
  --panel: #1f2126;
  --line: #33363d;
  --line-soft: #262830;
  --text: #e8e6e1;
  --dim: #a29f97;
  --yellow: #ffd43b;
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
  max-width: 1180px;
  margin: 0 auto;
  padding-block: 44px 72px;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  display: grid;
  gap: 36px;
}

/* header */
.eyebrow { font-weight: 700; font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: var(--dim); margin: 0 0 14px; }
h1 { font-family: var(--f-display); font-weight: 400; font-size: clamp(26px, 4.6vw, 44px); line-height: 1.15; letter-spacing: .01em; margin: 0 0 14px; text-wrap: balance; }
.lead { margin: 0; max-width: 62ch; color: var(--text); font-size: 17px; }
.lead b { color: var(--yellow); font-weight: 700; }

/* pool split */
.pool { display: grid; gap: 14px; }
.pool-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 16px; }
.pool h2, .notes h2 { font-family: var(--f-display); font-weight: 400; font-size: 14px; letter-spacing: .08em; margin: 0; text-transform: uppercase; }
.pool-cap { font-size: 13px; color: var(--dim); margin: 0; }
.dist { display: flex; height: 16px; border-radius: 3px; overflow: hidden; gap: 2px; background: var(--panel); }
.dist .seg { background: var(--tc); min-width: 4px; flex-basis: 0; }
.legend { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 24px; }
.legend li { display: grid; grid-template-columns: auto auto 1fr; align-items: baseline; column-gap: 8px; min-width: 0; }
.legend b { font-weight: 700; color: var(--tc); }
.lg-n { font-family: var(--f-lcd); font-size: 19px; color: var(--text); font-variant-numeric: tabular-nums; }
.lg-fx { grid-column: 2 / -1; font-size: 13px; color: var(--dim); }
.tier-dot { width: 10px; height: 10px; border-radius: 2px; background: var(--tc); display: inline-block; flex: none; transform: translateY(-1px); }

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
.c-name { min-width: 220px; }
.nm { font-weight: 700; font-size: 17px; line-height: 1.25; }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 4px; }
code { font-family: var(--f-lcd); font-size: 17px; color: var(--lcd-green); line-height: 1; }
.st { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; padding: 2px 7px; border-radius: 3px; line-height: 1.4; }
.st-poc { color: var(--dim); border: 1px solid var(--line); }
.st-new { color: #141518; background: var(--yellow); }
.desc { margin: 6px 0 0; font-size: 14px; color: var(--dim); max-width: 42ch; }
.pill { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--tc); border: 1px solid var(--tc); background: color-mix(in srgb, var(--tc) 13%, transparent); padding: 3px 8px; border-radius: 3px; white-space: nowrap; }
.c-fx { min-width: 170px; }
.fx-name { font-weight: 700; font-size: 15px; }
.fx-desc { font-size: 13px; color: var(--dim); max-width: 28ch; }
.c-drop { width: 150px; }
.pct { font-family: var(--f-lcd); font-size: 30px; line-height: 1; font-variant-numeric: tabular-nums; }
.bar { margin-top: 6px; height: 6px; background: var(--panel); border-radius: 3px; overflow: hidden; }
.bar i { display: block; height: 100%; min-width: 2px; background: var(--tc); border-radius: 3px; }
.c-freq { width: 120px; white-space: nowrap; }
.freq-k { display: block; font-size: 12px; color: var(--dim); }
.c-freq b { font-family: var(--f-lcd); font-weight: 400; font-size: 30px; line-height: 1; font-variant-numeric: tabular-nums; }

/* stickers */
.stk { width: 100%; perspective: 700px; touch-action: pan-y; }
.stk svg {
  display: block; width: 100%; height: auto; overflow: visible;
  filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 8px 10px rgba(0,0,0,.25));
  transform: rotateY(calc(var(--px, 0) * 16deg)) rotateX(calc(var(--py, 0) * -12deg)) scale(var(--sc, 1));
  transition: transform .3s ease-out;
}
.stk.is-tilt svg { --sc: 1.05; transition: transform .08s linear; }
.stk[data-id="price_tag"] svg { filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 0 12px rgba(255,92,26,.45)); }
.stk[data-id="golden_spool"] svg { filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 0 14px rgba(255,212,59,.25)); }
.stk[data-id="master_tape"] svg { filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 0 16px rgba(212,168,255,.35)); }
.stk text { text-anchor: middle; dominant-baseline: central; }
.stk .ta-s { text-anchor: start; }
.stk .ta-e { text-anchor: end; }
.t-mi { font-family: var(--f-display); }
.t-dm { font-family: var(--f-body); }
.t-vt { font-family: var(--f-lcd); }
.t-pm { font-family: var(--f-marker); }

.fx-sweep { animation: sweep 5.2s ease-in-out infinite; animation-delay: var(--d, 0s); transform: translateX(-300px); }
@keyframes sweep { 0% { transform: translateX(-300px); } 55%, 100% { transform: translateX(300px); } }
.fx-holo { animation: holo 7s ease-in-out infinite alternate; animation-delay: var(--d, 0s); }
@keyframes holo { from { transform: translateX(-130px); } to { transform: translateX(130px); } }
.fx-ptr { transform: translateX(calc(var(--px, 0) * 110px)); transition: transform .3s ease-out; }
.rec-dot { animation: blink 1.4s steps(1) infinite; }
@keyframes blink { 50% { opacity: .12; } }
.fx-phos { animation: phos 3.2s ease-in-out infinite; }
@keyframes phos { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
.gl-c { animation: glc 2.8s steps(1) infinite; transform: translate(-3px, 0); }
.gl-m { animation: glm 2.8s steps(1) infinite; transform: translate(3px, 0); }
.gl-slice { animation: gls 2.8s steps(1) infinite; opacity: 0; }
@keyframes glc { 0% { transform: translate(-3px,0); } 62% { transform: translate(-8px,2px); } 66% { transform: translate(-2px,-1px); } 70% { transform: translate(-3px,0); } }
@keyframes glm { 0% { transform: translate(3px,0); } 62% { transform: translate(7px,-2px); } 66% { transform: translate(2px,1px); } 70% { transform: translate(3px,0); } }
@keyframes gls { 0% { opacity: 0; transform: translateY(0); } 62% { opacity: 1; transform: translateY(-34px); } 66% { opacity: 1; transform: translateY(-8px); } 70% { opacity: 0; } }
.eye-open { animation: eyeo 4.2s infinite; }
.eye-closed { animation: eyec 4.2s infinite; opacity: 0; }
@keyframes eyeo { 0%, 84%, 100% { opacity: 1; } 86%, 95% { opacity: 0; } }
@keyframes eyec { 0%, 84%, 100% { opacity: 0; } 86%, 95% { opacity: 1; } }
.stk.is-tilt .eye-open, .stk.is-tilt .eye-closed { animation: none; }
.stk.tilt-r .eye-open { opacity: 0; }
.stk.tilt-r .eye-closed { opacity: 1; }
.tw { animation: tw 1.9s ease-in-out infinite; }
.tw-b { animation-delay: -.63s; }
.tw-c { animation-delay: -1.26s; }
@keyframes tw { 0%, 100% { opacity: .15; } 50% { opacity: 1; } }

@media (prefers-reduced-motion: reduce) {
  .fx-sweep, .fx-holo, .rec-dot, .fx-phos, .gl-c, .gl-m, .gl-slice, .eye-open, .eye-closed, .tw { animation: none; }
  .fx-sweep { transform: translateX(-30px); }
  .fx-phos { opacity: .8; }
  .tw { opacity: .7; }
  .stk svg, .fx-ptr { transition: none; }
}

/* notes */
.notes { display: grid; gap: 12px; max-width: 78ch; }
.notes ul { margin: 0; padding-left: 18px; display: grid; gap: 8px; color: var(--dim); font-size: 14px; }
.notes b { color: var(--text); }
.notes code { font-size: 16px; }

:focus-visible { outline: 2px solid var(--yellow); outline-offset: 2px; }

@media (max-width: 900px) {
  .legend { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .tbl-wrap { overflow: visible; }
  thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  table, tbody, tr, td, th { display: block; }
  .tier-row th { padding: 26px 0 10px; }
  .tier-meta { display: block; margin: 4px 0 0; }
  tr.s-row {
    display: grid;
    grid-template-columns: 132px minmax(0, 1fr);
    grid-template-areas: "vis name" "vis rar" "vis fx" "drop freq";
    column-gap: 14px;
    row-gap: 8px;
    padding: 16px 0;
    border-bottom: 1px solid var(--line-soft);
  }
  tr.s-row td { border: 0; padding: 0; width: auto; min-width: 0; }
  .c-vis { grid-area: vis; align-self: start; }
  .vis { width: 132px; }
  .c-name { grid-area: name; }
  .c-rar { grid-area: rar; }
  .c-fx { grid-area: fx; }
  .c-drop { grid-area: drop; }
  .c-freq { grid-area: freq; align-self: end; }
  .desc { font-size: 13px; }
  .legend { grid-template-columns: minmax(0, 1fr); }
}
</style>

${sharedDefs}

<main class="page">
  <header>
    <p class="eyebrow">MemeMasters · Stickers de case · 23/11/2026</p>
    <h1>Collection permanente</h1>
    <p class="lead">Les 20 stickers qui peuvent tomber toute l'année, hors saisons et événements. <b>6 repris du POC</b>, <b>14 nouveaux</b>, du papier mat jusqu'à l'holo pailleté.</p>
  </header>

  <section class="pool" aria-labelledby="pool-title">
    <div class="pool-head">
      <h2 id="pool-title">Répartition du pool</h2>
      <p class="pool-cap">Barre à l'échelle ; Mythic élargi à 4&#8239;px pour rester visible.</p>
    </div>
    <div class="dist" role="img" aria-label="Common 54 %, Uncommon 26 %, Rare 13 %, Epic 5,4 %, Legendary 1,5 %, Mythic 0,1 %">${distBar}</div>
    <ul class="legend">${legend}</ul>
  </section>

  <p class="hint">Survolez un sticker (ou glissez dessus au doigt) pour incliner la case et voir l'effet bouger.</p>

  <div class="tbl-wrap">
    <table>
      <thead><tr><th scope="col">Visuel</th><th scope="col">Sticker</th><th scope="col">Rareté</th><th scope="col">Effet</th><th scope="col">Taux de drop</th><th scope="col">Fréquence ≈</th></tr></thead>
      ${rowsHtml}
    </table>
  </div>

  <section class="notes" aria-labelledby="notes-title">
    <h2 id="notes-title">Calcul et écarts avec le code</h2>
    <ul>
      <li><b>Taux de drop</b> : part de ce sticker parmi tous les stickers permanents tirés. Les 20 taux font 100&#8239;%.</li>
      <li><b>Fréquence</b> : calculée sur la loi actuelle du POC (<code>rollRandomStickers</code>), soit 0,65 sticker par cassette et 3,25 par booster de 5. Si cette densité change, toutes les fréquences bougent dans la même proportion.</li>
      <li><b>Dans le code aujourd'hui</b> : le tirage est uniforme sur les 13 stickers du catalogue, saisonniers et prestige compris. Ces poids remplacent ce tirage pour la collection permanente ; saisonniers et prestige restent des pools à part.</li>
      <li><b>Repris du POC</b> : les 6 visuels et leurs raretés sont inchangés. Seuls Staff Pick (vinyle brillant) et Viral Alert (réfléchissant) gagnent un effet.</li>
      <li><b>À valider</b> : les taux et les bonus Spools au recyclage avec le game design ; le rendu des effets sur la case 3D avec la scène d'ouverture.</li>
    </ul>
  </section>
</main>

<script>
(() => {
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.stk').forEach((el) => {
    const set = (e) => {
      const r = el.getBoundingClientRect();
      const px = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      const py = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      el.style.setProperty('--px', px.toFixed(3));
      el.style.setProperty('--py', py.toFixed(3));
      el.classList.add('is-tilt');
      el.classList.toggle('tilt-r', px > 0.15);
    };
    const reset = () => {
      el.style.setProperty('--px', '0');
      el.style.setProperty('--py', '0');
      el.classList.remove('is-tilt', 'tilt-r');
    };
    el.addEventListener('pointermove', set);
    el.addEventListener('pointerdown', set);
    el.addEventListener('pointerleave', reset);
    el.addEventListener('pointercancel', reset);
  });
  if (reduce) return;
  const ld = document.querySelector('.stk[data-id="loading"]');
  if (!ld) return;
  const blocks = [...ld.querySelectorAll('.ld-b')];
  const pct = ld.querySelector('.ld-pct');
  let step = 7;
  setInterval(() => {
    step = (step + 1) % 11;
    blocks.forEach((b, i) => b.setAttribute('opacity', i < step ? '1' : '0'));
    pct.textContent = step * 10 + '%';
  }, 420);
})();
</script>
`;

writeFileSync(OUT, html);
console.log('written', OUT, (html.length / 1024).toFixed(1) + ' KB', 'total', total);
