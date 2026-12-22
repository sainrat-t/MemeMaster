// Generates design/stickers/collection-jeu.html — the 23 gameplay stickers of the Fantasy Box-Office pivot
// (manifesto §5.3), the family grammar, a reveal mockup, variable-text templates and the cosmetic stamps (§5.4).
// Rates are per-card drop rates, like the `stickers.drop_rate` column (independent roll on each card).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('./collection-jeu.html', import.meta.url));
const CARDS_PER_BOOSTER = 5;
const PACES = [2, 3]; // boosters per day: 2 free, + the daily-routine one (manifesto §6.1)
const DEFAULT_PACE = 3;
const WEEK = 7;

/* ---------- helpers ---------- */
const f = (n) => Number(n.toFixed(2));
let seed = 20261201;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
// Surcharge silhouette: horizontal strip with cut corners (the "bandeau" pasted over a poster).
const band = (w, h, c) => `M${-w + c},${-h} H${w - c} L${w},${-h + c} V${h - c} L${w - c},${h} H${-w + c} L${-w},${h - c} V${-h + c} Z`;
function pixelCells(rows) {
  const cells = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') cells.push({ x, y, c }); }));
  return cells;
}
const pxRects = (cells, s, ox, oy) => cells.map((p) => `<rect x="${f(ox + p.x * s)}" y="${f(oy + p.y * s)}" width="${s}" height="${s}"/>`).join('');
const arcDefs = (u, n, r) =>
  `<path id="${n}t${u}" d="M${-r},0 A${r},${r} 0 0 1 ${r},0"/><path id="${n}b${u}" d="M${-r},0 A${r},${r} 0 0 0 ${r},0"/>`;

// Variable-text fit (same rule handed to Antigravity): base size, shrink to a floor, then compress glyphs.
function fitText(text, base, min, maxW, k) {
  const est = (size) => text.length * k * size;
  let size = base;
  if (est(base) > maxW) size = Math.max(min, f((base * maxW) / est(base)));
  const len = est(size) > maxW ? ` textLength="${maxW}" lengthAdjust="spacingAndGlyphs"` : '';
  return { size, len };
}

/* ---------- effect layers ---------- */
const grain = (clip, op = 0.16) =>
  `<rect x="-130" y="-100" width="260" height="200" filter="url(#f-grain)" clip-path="url(#${clip})" opacity="${op}" style="mix-blend-mode:multiply"/>`;
const sweep = (clip, op = 0.6) =>
  `<g clip-path="url(#${clip})"><g class="fx-sweep"><rect x="-34" y="-160" width="62" height="320" fill="url(#g-gloss)" opacity="${op}" transform="skewX(-20)"/></g></g>`;
const holo = (clip, op = 0.85, blend = 'multiply') =>
  `<g clip-path="url(#${clip})" style="mix-blend-mode:${blend}" opacity="${op}"><g class="fx-ptr"><g class="fx-holo"><rect x="-400" y="-160" width="800" height="320" fill="url(#g-rainbow)"/></g></g></g>`;
const sparkle = (x, y, s) =>
  `<path d="M${x},${y - s} L${f(x + s * 0.28)},${f(y - s * 0.28)} L${x + s},${y} L${f(x + s * 0.28)},${f(y + s * 0.28)} L${x},${y + s} L${f(x - s * 0.28)},${f(y + s * 0.28)} L${x - s},${y} L${f(x - s * 0.28)},${f(y - s * 0.28)} Z" fill="#FFFFFF"/>`;

function llamaPath() {
  const sc = 2.05, o = -28.5;
  const P = (x, y) => `${f((x + o) * sc)},${f((y + o) * sc)}`;
  return `M${P(7, 0)} L${P(11, 0)} L${P(11, 8.5)} L${P(14, 8.5)} L${P(14, 0)} L${P(18, 0)} L${P(18, 24.5)} Q${P(18, 26)} ${P(19.5, 26)} L${P(50, 26)} Q${P(54, 26)} ${P(54, 30)} L${P(54, 34)} L${P(51, 34)} L${P(51, 30)} L${P(46, 30)} L${P(46, 57)} L${P(40, 57)} L${P(40, 43)} L${P(18, 43)} L${P(18, 57)} L${P(12, 57)} L${P(12, 43)} Q${P(9, 43)} ${P(9, 40)} L${P(9, 15)} L${P(3, 15)} L${P(3, 9)} L${P(7, 9)} Z`;
}
const LLAMA = llamaPath();
const KNIGHT = 'M-3,-28 L3,-22 C13,-20 20,-8 20,6 L20,24 L-14,24 C-14,14 -9,8 -3,4 C-9,4 -15,2 -19,-3 L-21,-9 C-19,-13 -13,-13 -9,-11 C-7,-17 -5,-22 -3,-28 Z';
const TROJAN = `<g fill="#8A5A2B">
    <path d="M-26,-4 H14 L20,-10 L24,-22 L28,-23 L30,-30 L32,-23 L34,-24 L36,-16 L28,-12 L24,2 L18,8 H-26 Z"/>
    <path d="M-26,-2 L-34,8 L-30,9 L-24,2 Z"/>
    <rect x="-22" y="8" width="4" height="8"/><rect x="-14" y="8" width="4" height="8"/><rect x="6" y="8" width="4" height="8"/><rect x="13" y="8" width="4" height="8"/>
    <rect x="-32" y="16" width="58" height="4"/>
  </g>
  <g fill="#1A1712"><circle cx="-26" cy="23" r="3.6"/><circle cx="-8" cy="23" r="3.6"/><circle cx="8" cy="23" r="3.6"/><circle cx="21" cy="23" r="3.6"/></g>
  <circle cx="30" cy="-19" r="1.3" fill="#1A1712"/>`;

/* ---------- the 23 game stickers of §5.3 ---------- */
// Grammar: acquis = rectangle with perforations · pari = round seal · surcharge = cut-corner strip · joker = clapperboard.
const ART = {
  /* ----- Common ----- */
  ticket_stub: (u) => {
    let zz = '';
    for (let i = 0; i <= 14; i++) zz += ` L${i % 2 ? 107 : 112},${f(-46 + (92 * i) / 14)}`;
    const shape = `M-106,-46 L112,-46${zz} L-106,46 Q-112,46 -112,40 V10 A10,10 0 0 0 -112,-10 V-40 Q-112,-46 -106,-46 Z`;
    let holes = '';
    for (let y = -40; y <= 40; y += 8) holes += `<circle cx="48" cy="${y}" r="1.8" fill="#000"/>`;
    return `<defs><mask id="m-tk${u}" maskUnits="userSpaceOnUse" x="-130" y="-100" width="260" height="200"><path d="${shape}" fill="#fff"/>${holes}</mask><clipPath id="c-tk${u}"><path d="${shape}"/></clipPath></defs>
      <g mask="url(#m-tk${u})">
        <path d="${shape}" fill="#F6B6C4"/>
        ${grain(`c-tk${u}`, 0.24)}
        <rect x="-100" y="-36" width="138" height="72" rx="3" fill="none" stroke="#7A1631" stroke-width="1.6"/>
        <text class="t-dm" font-weight="700" font-size="9.5" letter-spacing="3.2" x="-31" y="-24" fill="#7A1631">CINÉMA</text>
        <text class="t-bb" font-size="44" letter-spacing="1" x="-31" y="3" fill="#7A1631">ENTRÉE</text>
        <text class="t-dm" font-weight="700" font-size="7" letter-spacing="1.5" x="-31" y="27" fill="#7A1631">CONSERVEZ CE TALON</text>
        <text class="t-bb" font-size="24" letter-spacing="2.5" fill="#7A1631" transform="translate(78,0) rotate(-90)">ADMIS</text>
      </g>`;
  },

  prime_time: (u) => {
    const d = band(98, 32, 12);
    let ticks = '';
    for (let i = 3; i <= 12; i++) { const a = (i * Math.PI) / 6 - Math.PI / 2; ticks += `<line x1="${f(Math.cos(a) * 18.5)}" y1="${f(Math.sin(a) * 18.5)}" x2="${f(Math.cos(a) * 21.5)}" y2="${f(Math.sin(a) * 21.5)}"/>`; }
    return `<defs><clipPath id="c-pt${u}"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="#FF6A1A"/>
      ${grain(`c-pt${u}`, 0.12)}
      <path d="${band(93, 27, 10)}" fill="none" stroke="#1A0E08" stroke-width="2"/>
      <g transform="translate(-61,1)">
        <path d="M0,0 L0,-24 A24,24 0 1 0 24,0 Z" fill="#FFF3E0" stroke="#1A0E08" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M4,-4 L4,-24 A20,20 0 0 1 24,-4 Z" fill="none" stroke="#1A0E08" stroke-width="1.7" stroke-dasharray="3.4 2.6" stroke-linejoin="round"/>
        <g stroke="#1A0E08" stroke-width="1.8" stroke-linecap="round">${ticks}</g>
        <g><line x1="0" y1="5" x2="0" y2="-17" stroke="#E0242F" stroke-width="2.4" stroke-linecap="round"/><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="8s" repeatCount="indefinite"/></g>
        <circle r="2.8" fill="#1A0E08"/>
      </g>
      <text class="t-bb" font-size="36" letter-spacing="1.2" x="27" y="-5" fill="#1A0E08">NON-STOP</text>
      <text class="t-dm" font-weight="700" font-size="9" letter-spacing="2.4" x="27" y="16" fill="#1A0E08">SANS ENTRACTE</text>`;
  },

  premiere_seance: (u) => {
    const d = starPath(0, 0, 22, 68, 60);
    return `<defs><clipPath id="c-ps${u}"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="#E0242F"/>
      <circle r="50" fill="#FFF3E0"/>
      <circle r="45" fill="none" stroke="#E0242F" stroke-width="2"/>
      <text class="t-mi" font-size="9.5" y="-18" fill="#E0242F">PREMIÈRE</text>
      <text class="t-bb" font-size="34" letter-spacing="1" y="4" fill="#1A0E08">SÉANCE</text>
      <text class="t-dm" font-weight="700" font-size="8" letter-spacing="2.4" y="26" fill="#E0242F">MERCREDI</text>
      <path d="${d}" fill="url(#g-vinyl)" clip-path="url(#c-ps${u})"/>`;
  },

  prolongation: (u) => `<defs>${arcDefs(u, 'pl', 54.5)}<clipPath id="c-pl${u}"><circle r="70"/></clipPath></defs>
      <g transform="rotate(-8)">
        <circle r="70" fill="#F2EEE2"/>
        ${grain(`c-pl${u}`, 0.2)}
        <g filter="url(#f-ink-soft)" fill="#2346B0">
          <circle r="62" fill="none" stroke="#2346B0" stroke-width="5"/>
          <circle r="47" fill="none" stroke="#2346B0" stroke-width="2"/>
          <text class="t-dm" font-weight="700" font-size="11" letter-spacing="2.4"><textPath href="#plt${u}" startOffset="50%">À LA DEMANDE</textPath></text>
          <text class="t-dm" font-weight="700" font-size="11" letter-spacing="2.4"><textPath href="#plb${u}" startOffset="50%">GÉNÉRALE</textPath></text>
          <rect x="-66" y="-16" width="132" height="32"/>
          <text class="t-mi" font-size="13" y="1" fill="#F2EEE2">PROLONGÉ</text>
        </g>
      </g>`,

  visa_cnc: (u) => {
    const d = band(116, 32, 12);
    return `<defs><clipPath id="c-vi${u}"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="16" stroke-linejoin="round"/>
      <path d="${d}" fill="#F5F2EA"/>
      <g clip-path="url(#c-vi${u})"><rect x="-116" y="-40" width="13" height="80" fill="#1D4FA0"/><rect x="-90" y="-40" width="13" height="80" fill="#E03A3E"/></g>
      <line x1="-77" y1="-32" x2="-77" y2="32" stroke="#141518" stroke-width="1.5"/>
      <text class="t-dm" font-weight="700" font-size="9" letter-spacing="2.4" x="20" y="-15" fill="#1D4FA0">VISA D'EXPLOITATION</text>
      <text class="t-bb" font-size="30" letter-spacing="1" x="20" y="8" fill="#141518">FILM FRANÇAIS</text>
      <path d="${d}" fill="none" stroke="#141518" stroke-width="2"/>`;
  },

  /* ----- Uncommon ----- */
  seance_privee: (u) => {
    const post = (x) => `<g transform="translate(${x},0)"><ellipse cy="35" rx="10" ry="3.4" fill="#A8782A"/><rect x="-2.6" y="-4" width="5.2" height="38" fill="#E2B65A"/><rect x="-2.6" y="-4" width="1.8" height="38" fill="#FFE6A6"/><circle cy="-8" r="5.4" fill="#E2B65A"/><circle cx="-1.6" cy="-9.8" r="1.7" fill="#FFF3CF"/></g>`;
    return `<defs>${arcDefs(u, 'sp', 55.5)}<clipPath id="c-sp${u}"><circle r="68"/></clipPath><clipPath id="c-spi${u}"><circle r="45"/></clipPath></defs>
      <circle r="68" fill="#33194A"/>
      <circle r="64.5" fill="none" stroke="#E2B65A" stroke-width="2"/>
      <circle r="45" fill="#1D0E2C"/>
      <g clip-path="url(#c-spi${u})">
        <path d="M-7,-46 H7 L34,40 H-34 Z" fill="#FFE9B0" opacity=".24"/>
        <ellipse cy="31" rx="30" ry="6.5" fill="#FFE9B0" opacity=".3"/>
        <g transform="translate(0,-3)">
          <path d="M-14,-23 Q-14,-30 -7,-30 H7 Q14,-30 14,-23 V8 H-14 Z" fill="#F4C95D"/>
          <path d="M-9,-22 Q-9,-25 -6,-25 H6 Q9,-25 9,-22 V4 H-9 Z" fill="#FFDC86"/>
          <rect x="-15" y="4" width="30" height="13" rx="4" fill="#F4C95D"/>
          <rect x="-22" y="-5" width="9" height="25" rx="4" fill="#D9A336"/><rect x="13" y="-5" width="9" height="25" rx="4" fill="#D9A336"/>
          <rect x="-18" y="20" width="4" height="9" fill="#7A5518"/><rect x="14" y="20" width="4" height="9" fill="#7A5518"/>
        </g>
      </g>
      <circle r="45" fill="none" stroke="#E2B65A" stroke-width="2.4"/>
      <path d="M-37,0 C-24,30 24,30 37,0" fill="none" stroke="#7D0F20" stroke-width="9.5" stroke-linecap="round"/>
      <path d="M-37,-0.6 C-24,28.6 24,28.6 37,-0.6" fill="none" stroke="#DB2A40" stroke-width="6.4" stroke-linecap="round"/>
      ${post(-38)}${post(38)}
      <text class="t-dm" font-weight="700" font-size="12" letter-spacing="4" fill="#F7E3B2"><textPath href="#spt${u}" startOffset="50%">SÉANCE</textPath></text>
      <text class="t-dm" font-weight="700" font-size="12" letter-spacing="4" fill="#F7E3B2"><textPath href="#spb${u}" startOffset="50%">PRIVÉE</textPath></text>
      <rect x="-70" y="-70" width="140" height="140" fill="url(#g-vinyl)" clip-path="url(#c-sp${u})"/>`;
  },

  file_attente: (u) => {
    const coats = ['#E0475B', '#F5C542', '#2C4A8C', '#F2EEE2', '#E9803A', '#6B3F8F', '#F2A7B8', '#E0475B', '#2C4A8C', '#F5C542', '#F2EEE2'];
    const skins = ['#F3C9A3', '#8A5A3C', '#E0A878', '#5C3A28'];
    const hairs = ['#3A2418', '#1A1412', '#C9772E', '#2A1D3D'];
    const N = coats.length;
    let queue = '';
    coats.forEach((c, i) => {
      const a = f(38 + (i * 284) / (N - 1)), hat = i % 4 === 2;
      const tall = [0, 2, -2][i % 3];
      queue += `<g transform="rotate(${a}) translate(0,-38)">
        <path d="M-8.2,1 V${-8 - tall} Q-8.2,${-14 - tall} 0,${-14 - tall} Q8.2,${-14 - tall} 8.2,${-8 - tall} V1 Z" fill="${c}" stroke="#12312F" stroke-width="1.6"/>
        <circle cy="${-18.6 - tall}" r="5.6" fill="${skins[i % 4]}" stroke="#12312F" stroke-width="1.6"/>
        ${hat ? `<path d="M-7.5,${-20 - tall} H7.5 M-4.5,${-20.6 - tall} V${-24 - tall} H4.5 V${-20.6 - tall}" fill="#12312F" stroke="#12312F" stroke-width="2.2" stroke-linejoin="round"/>` : `<path d="M-5.6,${-18.8 - tall} A5.6,5.6 0 0 1 5.6,${-18.8 - tall} Q0,${-22 - tall} -5.6,${-18.8 - tall} Z" fill="${hairs[(i + 1) % 4]}"/>`}
      </g>`;
    });
    let awning = '';
    for (let i = 0; i < 5; i++) awning += `<path d="M${-17 + i * 6.8},-61 h6.8 v7 a3.4,3.4 0 0 1 -6.8,0 Z" fill="${i % 2 ? '#FFFFFF' : '#E0242F'}"/>`;
    return `<circle r="70" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="6"/>
      <circle r="67" fill="#27A398"/>
      <circle r="67" fill="none" stroke="#12312F" stroke-width="2.4"/>
      ${queue}
      <g stroke-linejoin="round">
        <rect x="-14" y="-58" width="28" height="22" fill="#B5702F" stroke="#12312F" stroke-width="1.8"/>
        <path d="M-8,-41 V-47 A8,6 0 0 1 8,-47 V-41 Z" fill="#FFE9A8" stroke="#12312F" stroke-width="1.4"/>
        ${awning}
        <path d="M-17,-61 H17 V-54 a3.4,3.4 0 0 1 -6.8,0 a3.4,3.4 0 0 1 -6.8,0 a3.4,3.4 0 0 1 -6.8,0 a3.4,3.4 0 0 1 -6.8,0 a3.4,3.4 0 0 1 -6.8,0 Z" fill="none" stroke="#12312F" stroke-width="1.6"/>
      </g>
      <circle r="37" fill="#FFF3E0" stroke="#12312F" stroke-width="2.4"/>
      <text class="t-dm" font-weight="700" font-size="7.5" letter-spacing="2" y="-15" fill="#12312F">CE SOIR</text>
      <text class="t-bb" font-size="21.5" letter-spacing=".6" y="3" fill="#E0242F">COMPLET</text>
      <path d="M-20,18 H20" stroke="#12312F" stroke-width="2" stroke-linecap="round"/>`;
  },

  ventre_mou: (u) => {
    let stripes = '', ticks = '';
    for (let i = 0; i < 4; i++) stripes += `<path d="M-72,${-62 + i * 12} Q0,${-49 + i * 12} 72,${-62 + i * 12}" fill="none" stroke="#24407A" stroke-width="5"/>`;
    for (let i = -10; i <= 10; i++) {
      const x = i * 6.4, y = (k) => f(k + 11 * (1 - (x / 68) ** 2));
      ticks += `<line x1="${f(x)}" y1="${y(8)}" x2="${f(x)}" y2="${y(i % 5 === 0 ? 14 : 11.5)}"/>`;
    }
    return `<defs><clipPath id="c-vm${u}"><circle r="67"/></clipPath><path id="vmt${u}" d="M-68,21 Q0,43 68,21"/></defs>
      <circle r="67" fill="#F4C096"/>
      <g clip-path="url(#c-vm${u})">
        <path d="M-70,-70 H70 V-20 Q0,-2 -70,-20 Z" fill="#C98F68" opacity=".45" transform="translate(0,5)"/>
        <path d="M-70,-70 H70 V-20 Q0,-2 -70,-20 Z" fill="#FBF6EA"/>
        ${stripes}
        <path d="M-70,-20 Q0,-2 70,-20" fill="none" stroke="#3B2416" stroke-width="2.2"/>
        <path d="M-70,44 Q0,62 70,44 V72 H-70 Z" fill="#35588F"/>
        <path d="M-70,44 Q0,62 70,44" fill="none" stroke="#3B2416" stroke-width="2.2"/>
        <path d="M-70,49.5 Q0,67.5 70,49.5" fill="none" stroke="#F5C542" stroke-width="1.4" stroke-dasharray="4 3"/>
        <path d="M-5,1.5 Q0,7 5,1.5" fill="none" stroke="#8A4B2A" stroke-width="3" stroke-linecap="round"/>
        <path d="M-70,8 Q0,30 70,8 V31 Q0,53 -70,31 Z" fill="#FFD43B" stroke="#3B2416" stroke-width="2.2"/>
        <g stroke="#3B2416" stroke-width="1.5">${ticks}</g>
      </g>
      <text class="t-bb" font-size="18.5" letter-spacing="2.6" fill="#3B2416"><textPath href="#vmt${u}" startOffset="50%">VENTRE MOU</textPath></text>
      <rect x="-70" y="-70" width="140" height="140" fill="url(#g-puffy)" clip-path="url(#c-vm${u})"/>
      <circle r="67" fill="none" stroke="#3B2416" stroke-width="2.6"/>`;
  },

  echo: (u) => {
    const lips = pixelCells(['.##..##.', '########', '.######.', '..####..']);
    const cx = -20, cy = 14;
    const arc = (r) => `M${f(cx + r * Math.cos(-Math.PI / 4))},${f(cy + r * Math.sin(-Math.PI / 4))} A${r},${r} 0 0 1 ${f(cx + r * Math.cos(Math.PI / 4))},${f(cy + r * Math.sin(Math.PI / 4))}`;
    return `<defs>${arcDefs(u, 'ec', 47)}</defs>
      <circle r="66" fill="#1D2A1B" stroke="#0E150D" stroke-width="5"/>
      <circle r="58" fill="none" stroke="#2C3F29" stroke-width="2"/>
      <g filter="url(#f-lcd)">
        <text class="t-vt" font-size="17" letter-spacing="1" fill="#A8F07A"><textPath href="#ect${u}" startOffset="50%">BOUCHE-À-OREILLE</textPath></text>
        <g fill="#A8F07A">${pxRects(lips, 3.4, -49, 7)}</g>
        <g fill="none" stroke="#A8F07A" stroke-width="3" stroke-linecap="round">
          <path class="rp rp-1" d="${arc(9)}"/><path class="rp rp-2" d="${arc(17)}"/><path class="rp rp-3" d="${arc(25)}"/>
          <path d="M26,0 C26,-12 46,-12 46,3 C46,14 37,16 37,25 C37,33 29,33 27,28"/>
          <path d="M33,3 C33,-3 40,-3 40,4"/>
        </g>
      </g>`;
  },

  version_us: (u) => {
    const d = band(116, 32, 12);
    let stars = '';
    for (let r = 0; r < 3; r++) for (let c = 0; c < (r === 1 ? 2 : 3); c++) stars += `<path d="${starPath((r === 1 ? -94 : -102) + c * 16, -16 + r * 16, 5, 5, 2.1)}"/>`;
    return `<defs><clipPath id="c-us${u}"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="#F5F2EA"/>
      <g clip-path="url(#c-us${u})">
        <rect x="-116" y="-40" width="232" height="14" fill="#C8102E"/>
        <rect x="-116" y="26" width="232" height="14" fill="#C8102E"/>
        <rect x="-116" y="-40" width="60" height="80" fill="#1B2A5C"/>
        <g fill="#F5F2EA">${stars}</g>
        <rect x="-120" y="-40" width="240" height="80" fill="url(#g-vinyl)"/>
      </g>
      <text class="t-bb" font-size="31" letter-spacing="1.5" x="30" y="-5" fill="#1B2A5C">MADE IN USA</text>
      <text class="t-vt" font-size="16" letter-spacing="1.5" x="30" y="14" fill="#C8102E">NTSC · IMPORT</text>
      <path d="${d}" fill="none" stroke="#1B2A5C" stroke-width="2.5"/>`;
  },

  frisson: (u) => {
    const d = band(114, 26, 10);
    const drip = (x, L, w = 6) => `M${x - w},22 C${x - w},${f(24 + L * 0.55)} ${f(x - w * 0.9)},${24 + L} ${x},${24 + L} C${f(x + w * 0.9)},${24 + L} ${x + w},${f(24 + L * 0.55)} ${x + w},22 Z`;
    const drips = [drip(-74, 22), drip(-30, 13, 5), drip(28, 28, 7), drip(78, 15, 5)].join(' ');
    const all = `<path d="${d}"/><path d="${drips}"/>`;
    return `<defs><clipPath id="c-fr${u}">${all}</clipPath></defs>
      <g fill="#FFFFFF" stroke="#FFFFFF" stroke-width="14" stroke-linejoin="round">${all}</g>
      <g fill="#B0101E">${all}</g>
      <rect x="-120" y="-30" width="240" height="90" fill="url(#g-blood)" clip-path="url(#c-fr${u})"/>
      <text class="t-bb" font-size="31" letter-spacing="1.5" y="-5" fill="#130507">ÂMES SENSIBLES</text>
      <text class="t-dm" font-weight="700" font-size="8.5" letter-spacing="4" y="15" fill="#F7E6D6">S'ABSTENIR</text>`;
  },

  director_cut: (u) => {
    const d = band(124, 28, 10);
    return `<defs><clipPath id="c-dc${u}"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="#D6BC8E"/>
      ${grain(`c-dc${u}`, 0.32)}
      <g filter="url(#f-ink-soft)">
        <path d="${band(115, 20, 7)}" fill="none" stroke="#1E1812" stroke-width="3"/>
        <path d="M-106,0 L-95,-8 V8 Z M106,0 L95,-8 V8 Z" fill="#1E1812"/>
        <text class="t-bb" font-size="29" letter-spacing="1.2" y="1" fill="#1E1812">VERSION LONGUE</text>
      </g>
      <path d="${d}" fill="none" stroke="#A88B5C" stroke-width="1.2"/>`;
  },

  /* ----- Rare ----- */
  plaisir_coupable: (u) => {
    const cy = -10;
    const ribbon = (s) => `<path d="M${s * -28},24 L${s * -6},24 L${s * -18},76 L${s * -26},66 L${s * -36},74 Z" fill="#6B2D8C"/><path d="M${s * -17},24 L${s * -27},70" stroke="#F4EEF6" stroke-width="4"/>`;
    return `<defs>${arcDefs(u, 'nv', 43)}<clipPath id="c-nv${u}"><circle cy="${cy}" r="56"/></clipPath></defs>
      ${ribbon(1)}${ribbon(-1)}
      <circle cy="${cy}" r="56" fill="#D6A21E"/>
      <circle cy="${cy}" r="50" fill="none" stroke="#9C7414" stroke-width="2.5"/>
      <circle cy="${cy}" r="36" fill="#E9B934"/>
      <g transform="translate(0,${cy})">
        <text class="t-dm" font-weight="700" font-size="9" letter-spacing="2" fill="#5C430B"><textPath href="#nvt${u}" startOffset="50%">NAVET D'OR</textPath></text>
        <text class="t-dm" font-weight="700" font-size="9" letter-spacing="1.6" fill="#5C430B"><textPath href="#nvb${u}" startOffset="50%">PRIX DU PUBLIC</textPath></text>
        <g transform="translate(0,4)">
          <path d="M0,-12 C-6,-22 -16,-26 -14,-32 C-6,-31 -2,-24 0,-14 Z M0,-12 C2,-24 6,-30 12,-32 C14,-25 8,-18 1,-12 Z M0,-12 C-1,-21 0,-28 2,-34 C5,-27 3,-20 1,-12 Z" fill="#3E8E3E"/>
          <path d="M0,-14 C14,-14 20,-2 13,10 C9,15 4,18 0,26 C-4,18 -9,15 -13,10 C-20,-2 -14,-14 0,-14 Z" fill="url(#g-navet)"/>
          <path d="M0,26 L0,31" stroke="#C9B9CF" stroke-width="1.5"/>
        </g>
      </g>
      ${sweep(`c-nv${u}`, 0.7)}`;
  },

  outsider: (u) => {
    const cy = -10;
    let pleats = '';
    const N = 36;
    const p = (r, a) => `${f(Math.cos(a) * r)},${f(cy + Math.sin(a) * r)}`;
    for (let i = 0; i < N; i++) {
      const a0 = (i * 2 * Math.PI) / N, a1 = ((i + 1) * 2 * Math.PI) / N;
      pleats += `<path d="M${p(37, a0)} L${p(64, a0)} L${p(64, a1)} L${p(37, a1)} Z" fill="${i % 2 ? '#1E6B47' : '#2E8E5F'}"/>`;
    }
    const ribbon = (s) => `<path d="M${s * -28},24 L${s * -6},24 L${s * -16},78 L${s * -25},68 L${s * -36},76 Z" fill="#1E6B47"/><path d="M${s * -17},24 L${s * -26},72" stroke="#E9D9A6" stroke-width="3.5"/>`;
    const k = `<path d="${KNIGHT}" transform="translate(0,${cy})"`;
    return `<defs><clipPath id="c-ou${u}">${k}/></clipPath></defs>
      ${ribbon(1)}${ribbon(-1)}
      ${pleats}
      <circle cy="${cy}" r="64" fill="none" stroke="#14452E" stroke-width="1.5"/>
      <circle cy="${cy}" r="38" fill="#141518" stroke="#E9D9A6" stroke-width="3"/>
      ${k} fill="#2A2D35"/>
      <g clip-path="url(#c-ou${u})"><g class="fx-ptr"><g class="fx-holo"><rect x="-400" y="-70" width="800" height="120" fill="url(#g-mirror)"/></g></g></g>
      ${k} fill="none" stroke="#E9D9A6" stroke-width="1.2"/>
      <circle cx="-2" cy="${cy - 12}" r="1.7" fill="#141518"/>
      <g transform="translate(0,47)"><path d="${band(50, 10, 5)}" fill="#141518" stroke="#E9D9A6" stroke-width="1.5"/><text class="t-mi" font-size="9.5" letter-spacing="1" fill="#E9D9A6">OUTSIDER</text></g>`;
  },

  passeport: (u) => {
    const d = band(118, 30, 10);
    const title = (fill) => `<text class="t-mi" font-size="21" letter-spacing="3" y="-9" fill="${fill}">VOSTF</text>`;
    return `<defs><clipPath id="c-vo${u}"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="#0B0C10"/>
      <g class="gl-c">${title('#00F5D4')}</g>
      <g class="gl-m">${title('#FF006E')}</g>
      ${title('#F2EEE2')}
      <text class="t-dm" font-weight="700" font-style="italic" font-size="11.5" y="15" fill="#FFF27A" stroke="#0B0C10" stroke-width="3" paint-order="stroke">— Et toi, tu viens d'où ?</text>
      <g class="gl-slice" clip-path="url(#c-vo${u})"><rect x="-120" y="-2" width="240" height="6" fill="#00F5D4" opacity=".35"/></g>
      <rect x="-120" y="-32" width="240" height="64" fill="url(#p-scan)" clip-path="url(#c-vo${u})"/>
      <path d="${d}" fill="none" stroke="#F2EEE2" stroke-width="2.5"/>`;
  },

  increvable: (u) => {
    let dots = '';
    for (let py = -64; py <= 64; py += 9) for (let px = -64; px <= 64; px += 9) dots += `<circle cx="${px + (py % 18 === 0 ? 0 : 4.5)}" cy="${py}" r="1.7"/>`;
    return `<defs>${arcDefs(u, 'ta', 50)}<clipPath id="c-ta${u}"><circle r="66"/></clipPath></defs>
      <circle r="66" fill="#1E4FA3"/>
      <g fill="#FFFFFF" opacity=".2" clip-path="url(#c-ta${u})">${dots}</g>
      ${sweep(`c-ta${u}`, 0.75)}
      <circle r="60" fill="none" stroke="#FFFFFF" stroke-width="3.5"/>
      <circle r="40" fill="none" stroke="#FFFFFF" stroke-width="1.5"/>
      <text class="t-bb" font-size="18" letter-spacing="3" fill="#FFFFFF"><textPath href="#tat${u}" startOffset="50%">TOUJOURS</textPath></text>
      <text class="t-bb" font-size="18" letter-spacing="3" fill="#FFFFFF"><textPath href="#tab${u}" startOffset="50%">À L'AFFICHE</textPath></text>
      <g transform="translate(2,4) rotate(-6)">
        <rect x="-10" y="-20" width="30" height="36" rx="2" fill="#AFC2E6"/>
        <rect x="-14" y="-22" width="30" height="36" rx="2" fill="#DCE5F5"/>
        <rect x="-18" y="-24" width="30" height="36" rx="2" fill="#FFFFFF"/>
        <path d="M-16,-24 H10 A2,2 0 0 1 12,-22 V-15 H-18 V-22 A2,2 0 0 1 -16,-24 Z" fill="#E0242F"/>
        <circle cx="-10" cy="-24" r="2" fill="#141518"/><circle cx="4" cy="-24" r="2" fill="#141518"/>
        <path d="M-3,0 C-7,-6 -13,-6 -13,0 C-13,6 -7,6 -3,0 C1,-6 7,-6 7,0 C7,6 1,6 -3,0 Z" fill="none" stroke="#1E4FA3" stroke-width="2.6"/>
      </g>`;
  },

  /* ----- Epic ----- */
  immunite_cut: (u) => {
    let holes = '';
    for (let i = 0; i < 8; i++) {
      const y = f(-48 + i * 13.7 - 3.5);
      holes += `<rect x="-96" y="${y}" width="7" height="7" rx="1.5" fill="#000"/><rect x="89" y="${y}" width="7" height="7" rx="1.5" fill="#000"/>`;
    }
    return `<defs><mask id="m-lp${u}" maskUnits="userSpaceOnUse" x="-130" y="-100" width="260" height="200"><rect x="-104" y="-68" width="208" height="136" rx="10" fill="#fff"/>${holes}<rect x="-20" y="-60" width="40" height="9" rx="4.5" fill="#000"/></mask>
        <clipPath id="c-lp${u}"><rect x="-104" y="-68" width="208" height="136" rx="10"/></clipPath><clipPath id="c-lps${u}"><circle cx="58" cy="36" r="15"/></clipPath></defs>
      <g mask="url(#m-lp${u})">
        <rect x="-104" y="-68" width="208" height="136" rx="10" fill="url(#g-silver)"/>
        ${holo(`c-lp${u}`, 0.55)}
        <rect x="-82" y="-44" width="164" height="22" fill="#141518"/>
        <text class="t-mi" font-size="10" letter-spacing=".6" y="-33" fill="#E8ECF2">LAISSEZ-PASSER</text>
        <text class="t-bb" font-size="40" letter-spacing="2" x="-22" y="3" fill="#1B2230">ACCÈS</text>
        <text class="t-dm" font-weight="700" font-size="8.5" letter-spacing="2.4" x="-22" y="29" fill="#1B2230">TOUTES SALLES</text>
        <text class="t-dm" font-weight="700" font-size="8.5" letter-spacing="2.4" x="-22" y="43" fill="#1B2230">TOUTES SÉANCES</text>
        <circle cx="58" cy="36" r="15" fill="url(#g-silver)"/>
        ${holo(`c-lps${u}`, 1, 'normal')}
        <circle cx="58" cy="36" r="9" fill="none" stroke="#FFFFFF" stroke-width="1" opacity=".75"/>
        <path d="${starPath(58, 36, 5, 6, 2.5)}" fill="#FFFFFF" opacity=".9"/>
        ${sweep(`c-lp${u}`, 0.6)}
      </g>
      <circle cx="58" cy="36" r="15" fill="none" stroke="#4B5260" stroke-width="1.2"/>
      <rect x="-104" y="-68" width="208" height="136" rx="10" fill="none" stroke="#4B5260" stroke-width="2"/>`;
  },

  label_art_essai: (u) => {
    const d = band(116, 34, 12);
    return `<defs><clipPath id="c-ae${u}"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="#F3EEDF"/>
      <path d="${band(108, 26, 9)}" fill="none" stroke="#1A1712" stroke-width="1.2"/>
      <path d="${band(104, 22, 7)}" fill="none" stroke="#1A1712" stroke-width=".6"/>
      <g class="lz-a"><text class="t-si" font-size="31" y="1" fill="#1A1712">Art et Essai</text></g>
      <g class="lz-b"><g transform="translate(-52,-2) scale(.6)">${TROJAN}</g><text class="t-si" font-size="16" x="24" y="1" fill="#1A1712">Art et Essai</text></g>
      <rect x="-120" y="-40" width="240" height="80" fill="url(#p-lenti)" clip-path="url(#c-ae${u})"/>
      ${holo(`c-ae${u}`, 0.22)}
      <path d="${d}" fill="none" stroke="#1A1712" stroke-width="2.2"/>`;
  },

  marquee_cameo: (u, name = 'OMAR SY') => {
    const d = band(120, 46, 12);
    let base = '', lit = '';
    for (let i = 0; i < 17; i++) {
      const x = f(-102 + i * 12.75);
      for (const y of [-35, 35]) {
        base += `<circle cx="${x}" cy="${y}" r="3.6"/>`;
        lit += `<circle class="bl ${i % 2 ? 'bl-b' : 'bl-a'}" cx="${x}" cy="${y}" r="3.3"/>`;
      }
    }
    const fit = fitText(name, 30, 22, 192, 0.41);
    return `<path d="${d}" fill="#1E1712"/>
      <path d="${band(114, 40, 10)}" fill="none" stroke="#C9A24A" stroke-width="1.5"/>
      <g fill="#5A4A28">${base}</g>
      <g fill="#FFE9A8" filter="url(#f-bulb)">${lit}</g>
      <text class="t-mi" font-size="8" letter-spacing="3" y="-20" fill="#FFE9A8">AVEC</text>
      <rect x="-102" y="-12" width="204" height="30" rx="2" fill="url(#g-lightbox)"/>
      <line x1="-102" y1="-9" x2="102" y2="-9" stroke="#CFC6AE" stroke-width="1"/><line x1="-102" y1="15" x2="102" y2="15" stroke="#CFC6AE" stroke-width="1"/>
      <text class="t-bb" font-size="${fit.size}" letter-spacing=".5" y="4" fill="#141518"${fit.len}>${esc(name)}</text>
      <path d="${d}" fill="none" stroke="#C9A24A" stroke-width="3"/>`;
  },

  /* ----- Legendary ----- */
  cyanotype_auteur: (u, name = 'Justine Triet') => {
    const d = band(120, 42, 12);
    const pts = [];
    for (let x = -108; x <= 108; x += 9) pts.push([x, -32 + (rnd() - 0.5) * 6]);
    for (let y = -24; y <= 24; y += 8) pts.push([108 + (rnd() - 0.5) * 6, y]);
    for (let x = 108; x >= -108; x -= 9) pts.push([x, 32 + (rnd() - 0.5) * 6]);
    for (let y = 24; y >= -24; y -= 8) pts.push([-108 + (rnd() - 0.5) * 6, y]);
    const emul = 'M' + pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' L') + ' Z';
    let reelHoles = '';
    for (let i = 0; i < 5; i++) { const a = (i * 2 * Math.PI) / 5 - Math.PI / 2; reelHoles += `<circle cx="${f(-78 + Math.cos(a) * 12)}" cy="${f(Math.sin(a) * 12)}" r="5.5" fill="#000"/>`; }
    const fit = fitText(name, 25, 16, 150, 0.52);
    const nameText = (attrs) => `<text class="t-si" font-size="${fit.size}" x="28" y="8"${fit.len}${attrs}>${esc(name)}</text>`;
    return `<defs><clipPath id="c-cy${u}"><path d="${emul}"/></clipPath><clipPath id="c-cyn${u}">${nameText('')}</clipPath>
        <mask id="m-reel${u}" maskUnits="userSpaceOnUse" x="-130" y="-100" width="260" height="200"><circle cx="-78" cy="0" r="22" fill="#fff"/>${reelHoles}<circle cx="-78" cy="0" r="3.5" fill="#000"/></mask></defs>
      <path d="${d}" fill="#EFE9DA"/>
      <path d="${emul}" fill="url(#g-cyan)"/>
      ${grain(`c-cy${u}`, 0.4)}
      <g mask="url(#m-reel${u})"><circle cx="-78" cy="0" r="22" fill="#FFFFFF" opacity=".82"/></g>
      <path d="M-62,15 C-50,24 -46,30 -38,30" fill="none" stroke="#FFFFFF" stroke-width="5" opacity=".55"/>
      <text class="t-dm" font-weight="700" font-size="8" letter-spacing="3.2" x="28" y="-15" fill="#E8F0FF">UN FILM DE</text>
      ${nameText(' fill="url(#g-chrome)"')}
      ${holo(`c-cyn${u}`, 0.7)}
      ${sweep(`c-cyn${u}`, 0.9)}
      <path d="${d}" fill="none" stroke="#B9B09A" stroke-width="1.5"/>`;
  },

  copie_zero: (u) => {
    let holes = '';
    for (let x = -112; x <= 104; x += 16) holes += `<rect x="${x}" y="-42" width="9" height="8" rx="1.6" fill="#000"/><rect x="${x}" y="34" width="9" height="8" rx="1.6" fill="#000"/>`;
    const frames = [-71, 0, 71].map((x) => `<rect x="${x - 31}" y="-26" width="62" height="52" rx="3" fill="#2B1F08" stroke="#FFF1B8" stroke-width="1" stroke-opacity=".6"/>`).join('');
    return `<defs><mask id="m-cz${u}" maskUnits="userSpaceOnUse" x="-130" y="-100" width="260" height="200"><rect x="-120" y="-48" width="240" height="96" rx="3" fill="#fff"/>${holes}</mask></defs>
      <g transform="rotate(-4)">
        <g mask="url(#m-cz${u})">
          <rect x="-120" y="-48" width="240" height="96" rx="3" fill="url(#g-gold)"/>
          ${frames}
          <g class="fx-sweep"><rect x="-34" y="-160" width="62" height="320" fill="url(#g-gloss)" opacity=".85" transform="skewX(-20)"/></g>
        </g>
        <rect x="-120" y="-48" width="240" height="96" rx="3" fill="none" stroke="#5E4209" stroke-width="1.5"/>
        <text class="t-mi" font-size="9.5" x="-71" y="1" fill="url(#g-gold)">COPIE</text>
        <path d="${starPath(0, 0, 5, 17, 7)}" fill="url(#g-gold)"/>
        <text class="t-mi" font-size="9.5" x="71" y="1" fill="url(#g-gold)">ZÉRO</text>
      </g>`;
  },

  /* ----- Joker #2 : Lama copieur. Front llama + its grey carbon copy behind. ----- */
  llama: (u) => `<defs><clipPath id="c-ll${u}"><path d="${LLAMA}" transform="translate(10,9)"/></clipPath>
        <linearGradient id="g-velvet${u}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#C9B8FF" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
      <g transform="translate(-13,-11)">
        <path d="${LLAMA}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="18" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="${LLAMA}" fill="#4A4D57" filter="url(#f-flock)"/>
      </g>
      <g transform="translate(10,9)">
        <path d="${LLAMA}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="18" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="${LLAMA}" fill="#0D0E11" filter="url(#f-flock)"/>
      </g>
      <g clip-path="url(#c-ll${u})"><g class="fx-ptr"><g class="fx-holo"><rect x="-80" y="-70" width="120" height="160" fill="url(#g-velvet${u})" transform="skewX(-14)"/></g></g></g>`,

  /* ----- Mythic ----- */
  carte_blanche: (u) => {
    const bar = (y, h, id) => {
      let s = `<rect x="-100" y="${y}" width="200" height="${h}" rx="3" fill="#141518"/><g clip-path="url(#${id})">`;
      for (let i = 0; i < 8; i++) { const x = -100 + i * 25 + 4; s += `<path d="M${x},${y + h} L${x + 12},${y} L${x + 24},${y} L${x + 12},${y + h} Z" fill="url(#g-clap)"/>`; }
      return s + '</g>';
    };
    const groups = { a: '', b: '', c: '' };
    const pastel = ['#FFFFFF', '#FFFFFF', '#FFE885', '#9ED8FF', '#FF9EBB', '#9CFFCE'];
    for (let i = 0; i < 90; i++) {
      const g = ['a', 'b', 'c'][i % 3];
      groups[g] += `<circle cx="${f(-96 + rnd() * 192)}" cy="${f(-6 + rnd() * 68)}" r="${f(0.7 + rnd() * 1.4)}" fill="${pastel[Math.floor(rnd() * pastel.length)]}"/>`;
    }
    const field = (x, y, label) => `<text class="t-dm ta-s" font-weight="700" font-size="7.5" letter-spacing="1.2" x="${x}" y="${y}" fill="#6B6E76">${label}</text><line x1="${x + 30}" y1="${y + 4}" x2="${x + 84}" y2="${y + 4}" stroke="#9AA0AA" stroke-width="1.2"/>`;
    return `<defs><clipPath id="c-cb${u}"><rect x="-100" y="-10" width="200" height="76" rx="6"/></clipPath>
        <clipPath id="c-cbt${u}"><rect x="-100" y="-46" width="200" height="20" rx="3"/></clipPath><clipPath id="c-cbl${u}"><rect x="-100" y="-24" width="200" height="14" rx="3"/></clipPath></defs>
      <g transform="translate(0,2) rotate(-3)">
        <rect x="-100" y="-10" width="200" height="76" rx="6" fill="url(#g-pearl)"/>
        ${holo(`c-cb${u}`, 0.9)}
        <g class="tw tw-a" clip-path="url(#c-cb${u})">${groups.a}${sparkle(-80, 6, 5)}${sparkle(70, 56, 4)}</g>
        <g class="tw tw-b" clip-path="url(#c-cb${u})">${groups.b}${sparkle(88, 8, 6)}${sparkle(-30, 58, 4)}</g>
        <g class="tw tw-c" clip-path="url(#c-cb${u})">${groups.c}${sparkle(10, 40, 4)}${sparkle(-92, 44, 4)}</g>
        ${sweep(`c-cb${u}`, 0.6)}
        <rect x="-100" y="-10" width="200" height="76" rx="6" fill="none" stroke="#2A2D35" stroke-width="2"/>
        <text class="t-mi" font-size="12" y="6" fill="#2A2D35">CARTE BLANCHE</text>
        ${field(-90, 28, 'RÉAL.')}${field(6, 28, 'PROD.')}
        ${field(-90, 50, 'SCÈNE')}${field(6, 50, 'PRISE')}
        ${bar(-24, 14, `c-cbl${u}`)}
        <g transform="rotate(-7 -100 -26)">${bar(-46, 20, `c-cbt${u}`)}</g>
        <circle cx="-95" cy="-25" r="3.2" fill="#C9CED6" stroke="#141518" stroke-width="1.2"/>
      </g>`;
  },
};

/* ---------- cosmetic stamps (§5.4): no game effect, outside the 3 slots ---------- */
const BOLT = 'M0.5,-11 H7.5 L2.5,-2.5 H7 L-4.5,11.5 L-1,1.5 H-6 Z';
const STAMP_ART = {
  upgraded: () => `<g transform="rotate(-7) scale(.78)">
      <rect x="-146" y="-54" width="292" height="108" rx="10" fill="#F2EEE2" stroke="#2F8F4E" stroke-width="7"/>
      <rect x="-134" y="-42" width="268" height="84" fill="none" stroke="#2F8F4E" stroke-width="2.6"/>
      <text class="t-mi" font-size="26" y="-14" fill="#2F8F4E">UPGRADED</text>
      <text class="t-vt" font-size="40" y="22" fill="#2F8F4E">— was R</text>
    </g>`,

  derniere_seance: () => `<g transform="rotate(-7)">
      <rect x="-124" y="-54" width="248" height="108" rx="6" fill="#F2EEE2"/>
      <rect x="-124" y="-54" width="248" height="108" rx="6" fill="none" stroke="#141518" stroke-opacity=".14" stroke-width="1.5"/>
      <g filter="url(#f-ink-soft)">
        <rect x="-114" y="-44" width="228" height="88" rx="5" fill="none" stroke="#5B2D8E" stroke-width="4"/>
        <rect x="-107" y="-37" width="214" height="74" rx="3" fill="none" stroke="#5B2D8E" stroke-width="1.3"/>
        <circle cx="-70" cy="0" r="26" fill="none" stroke="#5B2D8E" stroke-width="2.2"/>
        <text class="t-si" font-size="27" x="-70" y="1" fill="#5B2D8E">Fin</text>
        <text class="t-mi" font-size="13.5" x="32" y="-21" fill="#5B2D8E">DERNIÈRE</text>
        <text class="t-mi" font-size="13.5" x="32" y="-3" fill="#5B2D8E">SÉANCE</text>
        <line x1="-30" y1="10" x2="94" y2="10" stroke="#5B2D8E" stroke-width="1.3"/>
        <text class="t-vt" font-size="26" x="32" y="25" fill="#5B2D8E">14 JANV 2027</text>
      </g>
    </g>`,

  god_pull: () => `<defs><linearGradient id="g-godpull" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9EBB"/><stop offset=".25" stop-color="#FFE885"/><stop offset=".5" stop-color="#9CFFCE"/><stop offset=".75" stop-color="#9ED8FF"/><stop offset="1" stop-color="#D4A8FF"/></linearGradient></defs>
      <rect x="-118" y="-38" width="236" height="76" rx="38" fill="url(#g-godpull)" stroke="#141518" stroke-width="5"/>
      <text class="t-mi" font-size="20" y="-9" fill="#141518">★ GOD PULL ★</text>
      <text class="t-dm" font-weight="700" font-size="15" y="16" fill="#141518">1 / 667 PACK</text>`,

  serial: () => `<g transform="scale(.82) rotate(-6)">
      <rect x="-132" y="-34" width="264" height="68" fill="#FFFFFF" fill-opacity=".94" stroke="#C0392B" stroke-width="6"/>
      <text class="t-vt" font-size="46" y="2" fill="#C0392B">No. 042/500</text>
    </g>`,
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

const FAMILIES = {
  acquis: { name: 'Acquis', code: 'Inconditionnel', shape: 'Rectangle perforé', read: "Un ticket, un badge, une pellicule : c'est payé d'avance, le bonus tombe chaque semaine." },
  pari: { name: 'Pari', code: 'Conditionnel', shape: 'Sceau rond', read: 'Un tampon, une médaille, une cocarde : il se valide (ou non) au Tape Report, selon la semaine du film.' },
  surcharge: { name: 'Surcharge', code: 'Surcharge', shape: 'Bandeau à pans coupés', read: "Le bandeau qu'on colle sur une affiche : il ajoute une mention au film, donc un trait pour une synergie." },
  joker: { name: 'Joker', code: 'Joker', shape: 'Découpe à la silhouette', read: "La seule famille sans forme géométrique : découpée au contour du sujet (clap, lama). Elle tord une règle du jeu." },
};

// code = fx key of the 3D sticker shader (catalog.js `fx`). All already exist in the shader.
const FX = {
  'Papier mat': { code: 'matte', desc: 'Papier imprimé, grain visible.' },
  'Papier fluo': { code: 'fluo', desc: 'Orange fluorescent, ressort sur toutes les cases.' },
  'Vinyle': { code: 'vinyl', desc: 'Vinyle imprimé, finition satinée.' },
  'Tampon encreur': { code: 'stamp', desc: 'Encre irrégulière, le papier perce dans les manques.' },
  'Vinyle découpé': { code: 'diecut', desc: 'Découpé à la forme, contour blanc.' },
  'Bombé': { code: 'puffy', desc: 'Résine bombée, reflet en relief.' },
  'Rétroéclairé': { code: 'lcd', desc: 'Écran LCD vert, lumineux.' },
  'Vinyle brillant': { code: 'gloss', desc: 'Un reflet balaie la surface.' },
  'Miroir': { code: 'mirror', desc: "Seule la silhouette reflète, en arc-en-ciel." },
  'Glitch': { code: 'glitch', desc: 'Décalage RVB et lignes de balayage.' },
  'Réfléchissant': { code: 'reflective', desc: 'Micro-prismes de panneau routier, reflet vif.' },
  'Irisé': { code: 'holo', desc: "L'arc-en-ciel glisse selon l'inclinaison." },
  'Lenticulaire': { code: 'lenticular', desc: "Deux images selon l'angle." },
  'Phosphorescent': { code: 'phospho', desc: 'Brille dans le noir, la lueur pulse.' },
  'Argent irisé': { code: 'chrome_holo', desc: 'Sur le nom seulement : argent miroir, reflets arc-en-ciel.' },
  'Dorure à chaud': { code: 'gold_foil', desc: "Feuille d'or, reflet métallique." },
  'Flocage velours': { code: 'flock', desc: 'Velours noir mat, un reflet doux suit le doigt.' },
  'Holo pailleté': { code: 'holo_glitter', desc: 'Holographique et pailleté, scintille en continu.' },
};

const SYN = {
  ec: ['Exception Culturelle', '+1,0'],
  tdm: ['Tour du Monde', '+0,8'],
  nus: ['Nuit US', '+0,3'],
  trio: ['Trio de genre', '+0,3'],
  quinte: ['Quinte de genre', '+1,0'],
  mara: ['Marathon', '+0,3'],
  express: ['Séance Express', '+0,5'],
  indie: ['Circuit Indé', '+0,6'],
  cycle: ['Cycle Acteur', '+0,6'],
  dreal: ['Double Réal', '+0,6'],
  all: ['Toutes', ''],
};

// rate = drop rate per card, in %. anim = needs a new animated state in computeAnimatedStickerState.
const STICKERS = [
  { id: 'ticket_stub', name: 'Talon de ticket', tier: 'common', fam: 'acquis', fx: 'Papier mat', rate: 1.3, rule: '+0,1 multi sur toute ta programmation.', desc: "Le talon qu'on garde après la séance : l'entrée est payée, le bonus est acquis." },
  { id: 'premiere_seance', name: 'Première séance', tier: 'common', fam: 'pari', fx: 'Vinyle', rate: 1.15, rule: '+0,2 multi si ce film joue sa semaine de sortie.', desc: 'Pastille rouge des sorties du mercredi, le jour où les films arrivent en salle.' },
  { id: 'visa_cnc', name: 'Visa tricolore', tier: 'common', fam: 'surcharge', fx: 'Vinyle découpé', rate: 1.05, rule: 'Ce film compte aussi comme français.', syn: ['ec', 'tdm'], desc: "Bandeau tricolore de visa d'exploitation, sans numéro ni logo officiel." },
  { id: 'prime_time', name: 'Non-stop', tier: 'common', fam: 'surcharge', fx: 'Papier fluo', rate: 1.0, anim: true, isNew: true, rule: '−45 min à la durée de ce film.', syn: ['express'], desc: "Bandeau fluo, le plus court de la collection. Une part de l'horloge a été coupée, la trotteuse continue." },
  { id: 'prolongation', name: 'Prolongation', tier: 'common', fam: 'pari', fx: 'Tampon encreur', rate: 0.9, rule: "+0,3 multi si ce film a plus de séances que la semaine d'avant.", desc: 'Tampon bleu du gérant : prolongé à la demande générale.' },

  { id: 'version_us', name: 'Import US', tier: 'uncommon', fam: 'surcharge', fx: 'Vinyle', rate: 0.46, rule: 'Ce film compte aussi comme américain.', syn: ['nus', 'tdm'], desc: "Bandeau de cassette d'import : bannière étoilée et standard NTSC." },
  { id: 'seance_privee', name: 'Séance privée', tier: 'uncommon', fam: 'pari', fx: 'Vinyle', rate: 0.4, isNew: true, rule: '+0,3 multi si moins de 10 % des joueurs ont programmé ce film, ou si tu es le seul.', desc: 'Un seul fauteuil sous le projecteur, derrière le cordon rouge.' },
  { id: 'frisson', name: 'Âmes sensibles', tier: 'uncommon', fam: 'surcharge', fx: 'Vinyle découpé', rate: 0.4, rule: "Ce film compte aussi comme film d'horreur.", syn: ['trio', 'quinte'], desc: "Bandeau d'affiche d'horreur, découpé le long des coulures." },
  { id: 'file_attente', name: "File d'attente", tier: 'uncommon', fam: 'pari', fx: 'Vinyle découpé', rate: 0.36, isNew: true, rule: "+0,3 multi si ce film est l'un des 3 plus programmés par les joueurs.", desc: 'La queue fait le tour du guichet, et la séance affiche complet.' },
  { id: 'director_cut', name: 'Version longue', tier: 'uncommon', fam: 'surcharge', fx: 'Tampon encreur', rate: 0.36, rule: '+45 min à la durée de ce film.', syn: ['mara'], desc: 'Bandeau kraft tamponné, le plus long de la collection.' },
  { id: 'ventre_mou', name: 'Ventre mou', tier: 'uncommon', fam: 'pari', fx: 'Bombé', rate: 0.32, isNew: true, rule: '+0,3 multi si ce film finit entre la 11e et la 20e place du box-office.', desc: 'Un ventre rond sous une marinière trop courte, mètre ruban sans chiffres. Le relief bombé fait le reste.' },
  { id: 'echo', name: 'Bouche-à-oreille', tier: 'uncommon', fam: 'pari', fx: 'Rétroéclairé', rate: 0.3, anim: true, rule: "Ajoute en jetons 20 % de ce que ce film a fait la semaine d'avant.", desc: 'Écran LCD : une bouche, des ondes, une oreille. Les ondes partent en boucle.' },

  { id: 'increvable', name: "Toujours à l'affiche", tier: 'rare', fam: 'pari', fx: 'Réfléchissant', rate: 0.4, rule: '+0,3 multi si ce film est en semaine 3 ou 4, +0,5 à partir de la semaine 5.', desc: 'Panneau rond réfléchissant, éphéméride sans date et signe infini.' },
  { id: 'plaisir_coupable', name: "Navet d'or", tier: 'rare', fam: 'pari', fx: 'Vinyle brillant', rate: 0.34, rule: '+0,5 multi si ce film, tiré Epic ou plus, est hors du Top 10 du box-office pendant ses 2 premières semaines.', desc: 'Médaille en toc : un navet sur fausse dorure imprimée, ruban du prix du public.' },
  { id: 'outsider', name: 'Outsider', tier: 'rare', fam: 'pari', fx: 'Miroir', rate: 0.3, rule: '+0,5 multi si ce film, tiré Common ou Uncommon, entre dans le Top 20 du box-office.', desc: 'Cocarde de course verte, le cheval noir en miroir.' },
  { id: 'passeport', name: 'VOSTF', tier: 'rare', fam: 'surcharge', fx: 'Glitch', rate: 0.26, anim: true, rule: "Ce film compte aussi pour un pays absent de tes 4 autres films.", syn: ['tdm'], desc: "Bas d'écran noir et sous-titre jaune ; le titre décroche comme une piste désynchronisée." },

  { id: 'immunite_cut', name: 'Laissez-passer', tier: 'epic', fam: 'acquis', fx: 'Irisé', rate: 0.17, rule: "+0,3 multi sur toute ta programmation. Hors du Top 20 du box-office, ce film marque quand même +50 jetons.", desc: 'Badge argent percé pour le cordon, perforations de pellicule et sceau holographique.' },
  { id: 'marquee_cameo', name: 'Caméo', tier: 'epic', fam: 'surcharge', fx: 'Phosphorescent', rate: 0.14, anim: true, param: 'acteur', rule: 'Ce film compte aussi {acteur} à son casting.', syn: ['cycle'], desc: 'Lettres de marquise sur caisson lumineux, ampoules en chenillard. Le nom change à chaque exemplaire.' },
  { id: 'label_art_essai', name: 'Art et Essai', tier: 'epic', fam: 'surcharge', fx: 'Lenticulaire', rate: 0.12, anim: true, rule: 'Ce film compte aussi comme petite sortie (moins de 500 séances le premier jour).', syn: ['indie'], desc: 'Bandeau crème en serif italique. En inclinant la case, un cheval de Troie apparaît.' },
  { id: 'llama', name: 'Lama copieur', tier: 'epic', fam: 'joker', fx: 'Flocage velours', rate: 0.11, rule: "Copie sur ce film l'effet du meilleur sticker d'un autre film de ton affiche.", note: "Meilleur : celui qui rapporte le plus ici, calculé au Tape Report. Ne copie ni un autre lama ni Carte blanche.", desc: 'Le lama de la collection permanente, en velours noir, et sa copie carbone grise derrière lui.' },

  { id: 'cyanotype_auteur', name: 'Un film de…', tier: 'legendary', fam: 'surcharge', fx: 'Argent irisé', rate: 0.09, param: 'réalisateur', rule: 'Ce film compte aussi comme réalisé par {réalisateur}.', syn: ['dreal'], desc: 'Tirage cyanotype au pinceau, photogramme de bobine, nom du réalisateur en argent.' },
  { id: 'copie_zero', name: 'Copie zéro', tier: 'legendary', fam: 'acquis', fx: 'Dorure à chaud', rate: 0.06, rule: '+0,6 multi sur toute ta programmation.', desc: "Bande de pellicule à la feuille d'or : la première copie validée." },

  { id: 'carte_blanche', name: 'Carte blanche', tier: 'mythic', fam: 'joker', fx: 'Holo pailleté', rate: 0.01, rule: "Compte comme n'importe quel trait pour chaque combo, et ×1,5 multi sur toute ta programmation.", syn: ['all'], desc: 'Clap nacré, bandes holographiques, tous les champs laissés vides.' },
];

const STAMPS = [
  { id: 'derniere_seance', name: 'Dernière séance', isNew: true, when: "Posé au Tape Report sur chaque exemplaire d'un film qui passe ARCHIVED (§14). Remplace ERASED.", note: "Fiche de programmation crème, tampon à l'encre violette des administrations. Date du dernier jour d'exploitation, en français." },
  { id: 'upgraded', name: 'UPGRADED — was X', ask: true, when: "Au Tape Report, un film qui entre au Top 20 monte au moins Rare, au Top 10 au moins Epic, au Top 3 au moins Legendary (§3.3). Le tampon se pose sur les exemplaires tirés avant.", note: 'Repris du code (drawUpgradedStamp). Gardé si la montée du §3.3 est retenue.' },
  { id: 'god_pull', name: 'God Pull', when: 'Cartes d’un God Pack (§3.4).', note: 'Repris du code.' },
  { id: 'serial', name: 'No. XXX/NNN', when: 'Cartes numérotées.', note: 'Repris du code (drawSerialStampSticker).' },
];

if (STICKERS.length !== 23) throw new Error('count ' + STICKERS.length);
const SHARE = { common: 5.4, uncommon: 2.6, rare: 1.3, epic: 0.54, legendary: 0.15, mythic: 0.01 };
const COUNT = { common: 5, uncommon: 7, rare: 4, epic: 4, legendary: 2, mythic: 1 };
for (const t of TIERS) {
  const list = STICKERS.filter((s) => s.tier === t.id);
  const sum = f(list.reduce((a, s) => a + s.rate, 0));
  if (Math.abs(sum - SHARE[t.id]) > 1e-9) throw new Error(`${t.id} share ${sum}`);
  if (list.length !== COUNT[t.id]) throw new Error(`${t.id} count ${list.length}`);
}
const POOL = f(STICKERS.reduce((a, s) => a + s.rate, 0));
if (Math.abs(POOL - 10) > 1e-9) throw new Error('pool ' + POOL);

/* ---------- maths ---------- */
// Independent roll on each card + 1 guaranteed sticker per booster, weighted by the same rates (manifesto §5.1).
const pBooster = (r) => 1 - (1 - r / 100) ** CARDS_PER_BOOSTER * (1 - r / POOL);
const pWeek = (r, pace) => 1 - (1 - pBooster(r)) ** (pace * WEEK);
const RATE_EPIC_PLUS = STICKERS.filter((s) => ['epic', 'legendary', 'mythic'].includes(s.tier)).reduce((a, s) => a + s.rate, 0);
const RATE_ZERO = STICKERS.find((s) => s.id === 'copie_zero').rate;
const stats = (pace) => {
  return {
    perWeek: ((POOL / 100) * CARDS_PER_BOOSTER + 1) * pace * WEEK,
    epicPlus: pWeek(RATE_EPIC_PLUS, pace),
    xWeeks: 1 / (pBooster(RATE_ZERO) * pace * WEEK),
  };
};

const nb = '&#8239;';
const frFmt = (n) => String(n).replace('.', ',');
const rateTxt = (r) => `${r.toFixed(2).replace('.', ',')}${nb}%`;
const chanceTxt = (p) => {
  if (p >= 0.995) return `&gt;${nb}99${nb}%`;
  if (p < 0.1) return `${(p * 100).toFixed(1).replace('.', ',')}${nb}%`;
  return `${Math.round(p * 100)}${nb}%`;
};
const maxRate = Math.max(...STICKERS.map((s) => s.rate));
const tierOf = (id) => TIERS.find((t) => t.id === id);

/* ---------- html pieces ---------- */
let uid = 0;
const svgFor = (id, opts = {}) => {
  const u = `-${++uid}`;
  const art = opts.stamp ? STAMP_ART[id]() : ART[id](u, opts.name);
  const label = opts.label || id;
  return `<div class="stk" data-id="${id}"><svg viewBox="-130 -100 260 200" role="img" aria-label="${esc(label)}" style="--d:${-((uid * 0.83) % 5).toFixed(2)}s">${art}</svg></div>`;
};

const FAM_ICON = {
  acquis: '<svg viewBox="0 0 22 14" aria-hidden="true"><rect x="1" y="1.5" width="20" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="15" y1="3" x2="15" y2="11" stroke="currentColor" stroke-width="1.4" stroke-dasharray="1.4 1.6"/></svg>',
  pari: '<svg viewBox="0 0 22 14" aria-hidden="true"><circle cx="11" cy="7" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="11" cy="7" r="3.4" fill="none" stroke="currentColor" stroke-width="1"/></svg>',
  surcharge: '<svg viewBox="0 0 22 14" aria-hidden="true"><path d="M3,3.5 H19 L21,5.5 V8.5 L19,10.5 H3 L1,8.5 V5.5 Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  joker: '<svg viewBox="0 0 22 14" aria-hidden="true"><rect x="2" y="6" width="18" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2,5 L19,1.6 L19.6,4 L2.6,7.3 Z" fill="currentColor"/></svg>',
};
const famChip = (fam) => `<span class="fam">${FAM_ICON[fam]}${FAMILIES[fam].name}</span>`;

// Neutral silhouettes for the grammar section
const SIL = {
  acquis: `<svg viewBox="-130 -70 260 140" aria-hidden="true"><path d="M-106,-46 H112 V46 H-106 Q-112,46 -112,40 V10 A10,10 0 0 0 -112,-10 V-40 Q-112,-46 -106,-46 Z" fill="var(--sil-fill)" stroke="currentColor" stroke-width="3"/><line x1="48" y1="-40" x2="48" y2="40" stroke="currentColor" stroke-width="4" stroke-dasharray="3.5 5" stroke-linecap="round"/></svg>`,
  pari: `<svg viewBox="-130 -70 260 140" aria-hidden="true"><circle r="62" fill="var(--sil-fill)" stroke="currentColor" stroke-width="3"/><circle r="46" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  surcharge: `<svg viewBox="-130 -70 260 140" aria-hidden="true"><path d="${band(118, 32, 12)}" fill="var(--sil-fill)" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`,
  joker: `<svg viewBox="-130 -70 260 140" aria-hidden="true"><g transform="translate(-58,4) scale(.55)"><rect x="-92" y="-14" width="184" height="72" rx="6" fill="var(--sil-fill)" stroke="currentColor" stroke-width="5"/><g transform="rotate(-8 -92 -18)"><rect x="-92" y="-38" width="184" height="18" rx="3" fill="var(--sil-fill)" stroke="currentColor" stroke-width="5"/></g></g><g transform="translate(62,0) scale(.62)"><path d="${LLAMA}" fill="var(--sil-fill)" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/></g></svg>`,
};

const famCards = Object.entries(FAMILIES).map(([k, fam]) => {
  const members = STICKERS.filter((s) => s.fam === k);
  return `<li class="fam-card">
      <div class="fam-sil">${SIL[k]}</div>
      <div class="fam-body">
        <h3>${FAM_ICON[k]}${fam.name}<span class="fam-n">${members.length}</span></h3>
        <p class="fam-shape">${fam.shape}${fam.code !== fam.name ? ` · <span>${fam.code} dans le manifeste</span>` : ''}</p>
        <p class="fam-read">${fam.read}</p>
        <p class="fam-members">${members.map((s) => s.name).join(' · ')}</p>
      </div>
    </li>`;
}).join('');

const ladder = TIERS.map((t) => {
  const list = STICKERS.filter((s) => s.tier === t.id);
  const fx = [...new Set(list.map((s) => s.fx))].join(', ');
  return `<li style="--tc:${t.color}"><span class="tier-dot"></span><b>${t.name}</b><span class="lg-n">${list.length} · ${rateTxt(SHARE[t.id])}</span><span class="lg-fx">${fx}</span></li>`;
}).join('');

const ruleHtml = (s) => {
  const rule = esc(s.rule).replace(/\{(acteur|réalisateur)\}/g, '<var>$1</var>');
  const syn = s.syn ? `<div class="syn">${s.syn.map((k) => `<span class="syn-chip">${SYN[k][0]}${SYN[k][1] ? `<b>${SYN[k][1]}</b>` : ''}</span>`).join('')}</div>` : '';
  const note = s.note ? `<p class="rule-note">${esc(s.note)}</p>` : '';
  return `<p class="rule">${rule}</p>${note}${syn}`;
};

const rowsHtml = TIERS.map((t) => {
  const list = STICKERS.filter((s) => s.tier === t.id);
  const head = `<tr class="tier-row" style="--tc:${t.color}"><th colspan="7" scope="rowgroup"><span class="tier-dot"></span>${t.name}<span class="tier-meta">${list.length} sticker${list.length > 1 ? 's' : ''} · ${rateTxt(SHARE[t.id])} par carte</span></th></tr>`;
  const rows = list.map((s) => {
    const fx = FX[s.fx];
    return `<tr class="s-row" style="--tc:${t.color}">
      <td class="c-vis"><div class="vis">${svgFor(s.id, { label: `Sticker ${s.name}` })}</div></td>
      <td class="c-name"><div class="nm">${esc(s.name)}</div><div class="meta"><code>${s.id}</code>${famChip(s.fam)}${s.isNew ? '<span class="st st-new">Nouveau dessin</span>' : ''}${s.param ? `<span class="st st-param">Texte variable</span>` : ''}</div><p class="desc">${s.desc}</p></td>
      <td class="c-rule">${ruleHtml(s)}</td>
      <td class="c-fx"><div class="fx-name">${s.fx}</div><div class="fx-desc">${fx.desc}</div><div class="fx-code"><code>${fx.code}</code>${s.anim ? '<span class="st st-fx">Animation à créer</span>' : ''}</div></td>
      <td class="c-drop"><div class="pct">${rateTxt(s.rate)}</div><div class="bar" aria-hidden="true"><i style="width:${f((s.rate / maxRate) * 100)}%"></i></div></td>
      <td class="c-freq"><span class="freq-k">1 booster sur</span><b>${Math.round(1 / pBooster(s.rate)).toLocaleString('fr-FR').replace(/ | /g, nb)}</b></td>
      <td class="c-chance"><span class="freq-k">Au moins 1 par semaine</span><b class="ch" data-rate="${s.rate}">${chanceTxt(pWeek(s.rate, DEFAULT_PACE))}</b></td>
    </tr>`;
  }).join('');
  return `<tbody>${head}${rows}</tbody>`;
}).join('');

const distBar = TIERS.map((t) => `<span class="seg" style="--tc:${t.color};flex-grow:${SHARE[t.id]}" title="${t.name} · ${frFmt(SHARE[t.id])} %"></span>`).join('');
const distLabel = TIERS.map((t) => `${t.name} ${frFmt(SHARE[t.id])} %`).join(', ');

const s0 = stats(DEFAULT_PACE);
const paceInputs = PACES.map((p) => `<label class="seg-opt"><input type="radio" name="pace" id="pace-${p}" value="${p}"${p === DEFAULT_PACE ? ' checked' : ''}><span>${p} boosters / jour${p === 3 ? '<small>avec celui de la routine</small>' : '<small>les 2 gratuits</small>'}</span></label>`).join('');
const weeksTxt = (w) => `≈${nb}1 toutes les ${Math.round(w)} semaines`;

/* templates */
const TEMPLATES = [
  { id: 'marquee_cameo', title: 'Caméo', names: ['OMAR SY', 'LÉA SEYDOUX', 'JEAN-PIERRE DARROUSSIN'], rule: 'Bebas Neue en capitales, 30 px. Au-delà de 192 px de large : réduire jusqu’à 22 px, puis compresser les lettres. Le mot AVEC ne change pas.' },
  { id: 'cyanotype_auteur', title: 'Un film de…', names: ['Céline Sciamma', 'Jacques Audiard', 'Apichatpong Weerasethakul'], rule: 'DM Serif Display italique, 25 px, casse du générique. Au-delà de 150 px : réduire jusqu’à 16 px, puis compresser. Sous 70 % de compression, initiale du prénom (A. Weerasethakul).' },
];
const templatesHtml = TEMPLATES.map((t) => `<div class="tpl">
    <h3>${t.title} <code>${t.id}</code></h3>
    <ul class="tpl-row">${t.names.map((n) => `<li><div class="vis vis-sm">${svgFor(t.id, { name: n, label: `${t.title} ${n}` })}</div><span>${esc(n)}</span></li>`).join('')}</ul>
    <p class="tpl-rule">${t.rule}</p>
  </div>`).join('');

/* llama options */
const LLAMA_OPTS = [
  { name: 'Lama copieur', pick: true, rarity: 'epic', rule: "Copie sur ce film l'effet du meilleur sticker d'un autre film de ton affiche.", why: "Le joker de Balatro qui copie son voisin. Il double n'importe quel sticker, donc chaque reveal devient une piste de combo : un lama à côté d'une Copie zéro, c'est +0,6 deux fois.", limit: "Ne copie ni un autre lama ni Carte blanche." },
  { name: "L'intrus", rarity: 'rare', rule: '+0,6 multi si ce film ne partage ni genre ni pays avec les 4 autres films de ton affiche.', why: "Le lama au milieu du troupeau de vaches. Il paie le film qui ne colle à rien, en tension avec les synergies. Se lit au lock.", limit: '' },
  { name: 'Mascotte', rarity: 'rare', rule: '+0,1 multi par autre sticker posé sur ton affiche.', why: "La mascotte du vidéoclub, collée partout. Elle grandit avec la collection de stickers : de +0,3 en début de partie à plus de +1 sur une affiche chargée.", limit: '' },
  { name: 'Têtu', rarity: 'rare', rule: '+0,1 multi par semaine consécutive où ce film est sur ton affiche.', why: "Un lama ne bouge pas. Il récompense la fidélité à un film, jusqu'à son archivage. Demande de compter les semaines alignées par exemplaire.", limit: '' },
];
const llamaHtml = `<div class="ll">
    <div class="ll-vis"><div class="vis">${svgFor('llama', { label: 'Sticker Lama' })}</div>
      <p class="desc">La silhouette de la collection permanente, inchangée, passée en <b>flocage velours</b> noir (<code>flock</code>, déjà dans le shader) avec son contour blanc. Derrière lui, sa copie carbone en velours gris : le pouvoir se lit sans un mot. La découpe suit les deux silhouettes.</p></div>
    <ol class="ll-opts">${LLAMA_OPTS.map((o) => { const t = tierOf(o.rarity); return `<li class="ll-opt${o.pick ? ' is-reco' : ' is-off'}" style="--tc:${t.color}">
        <div class="nm">${o.name}${o.pick ? '<span class="st st-new">Retenu</span>' : '<span class="st st-off">Écarté</span>'}<span class="pill">${t.name}</span></div>
        <p class="rule">${esc(o.rule)}</p>
        <p class="desc">${o.why}${o.limit ? ` ${o.limit}` : ''}</p>
      </li>`; }).join('')}</ol>
  </div>`;

/* stamps */
const stampsHtml = STAMPS.map((s) => `<li class="stamp">
    <div class="vis">${svgFor(s.id, { stamp: true, label: `Tampon ${s.name}` })}</div>
    <div class="stamp-body"><div class="nm">${esc(s.name)}${s.isNew ? '<span class="st st-new">Nouveau</span>' : ''}${s.ask ? '<span class="st st-param">À confirmer</span>' : ''}</div><p class="stamp-when">${s.when}</p><p class="desc">${s.note}</p></div>
  </li>`).join('');

/* reveal mockup */
const REVEALS = [
  { key: 'acquis', id: 'ticket_stub', value: '+0,1 multi', cond: 'sur toute ta programmation', extra: '' },
  { key: 'pari', id: 'ventre_mou', value: '+0,3 multi', cond: 'si ce film finit entre la 11e et la 20e place du box-office', extra: 'La semaine dernière : 14e' },
  { key: 'surcharge', id: 'marquee_cameo', value: '+ Omar Sy', cond: 'au casting · débloque Cycle Acteur (+0,6)', extra: 'Omar Sy joue dans 2 films de ton Caddy' },
];
const DEFAULT_REVEAL = 'pari';
const posterDefs = `<defs><linearGradient id="g-poster" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0C1B2E"/><stop offset=".55" stop-color="#1E4B66"/><stop offset=".82" stop-color="#C77A45"/><stop offset="1" stop-color="#E9A45E"/></linearGradient>
  <linearGradient id="g-beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFF1C2" stop-opacity=".55"/><stop offset="1" stop-color="#FFF1C2" stop-opacity="0"/></linearGradient></defs>`;
const revealScene = (r) => {
  const s = STICKERS.find((x) => x.id === r.id);
  const t = tierOf(s.tier);
  const u = `-rv${++uid}`;
  return `<div class="rv-scene${r.key === DEFAULT_REVEAL ? ' play' : ''}" data-key="${r.key}"${r.key === DEFAULT_REVEAL ? '' : ' hidden'} style="--tc:${t.color}">
    <svg class="rv-case stk" viewBox="0 0 768 1152" role="img" aria-label="Cassette avec le sticker ${esc(s.name)}">
      <rect x="10" y="10" width="748" height="1132" rx="28" fill="#0D0E11" stroke="#454A55" stroke-width="6"/>
      <rect x="52" y="44" width="672" height="1064" rx="8" fill="url(#g-poster)"/>
      <path d="M430,560 L724,430 L724,690 Z" fill="url(#g-beam)"/>
      <path d="M392,520 L412,520 L426,830 L378,830 Z" fill="#0A1420"/>
      <rect x="386" y="500" width="32" height="22" fill="#FFE9A8"/>
      <path d="M380,500 L402,478 L424,500 Z" fill="#0A1420"/>
      <path d="M52,830 C210,800 330,860 470,826 C580,800 660,820 724,808 V1108 H52 Z" fill="#081018"/>
      <text class="t-bb" font-size="104" letter-spacing="6" x="388" y="930" fill="#F2EEE2">LE DERNIER</text>
      <text class="t-bb" font-size="176" letter-spacing="10" x="388" y="1040" fill="#F2EEE2">PHARE</text>
      <path d="M10,10 L300,10 L120,1142 L10,1142 Z" fill="#FFFFFF" opacity=".035"/>
      <g transform="translate(178 150) rotate(-7) scale(1.55)"><g class="slap">${ART[r.id](u)}</g></g>
    </svg>
    <div class="rv-pill">
      <div class="rv-head">${FAM_ICON[s.fam]}<span>STICKER · ${esc(s.name.toUpperCase())}</span></div>
      <p class="rv-val"><b>${r.value}</b> ${r.cond}</p>
      ${r.extra ? `<p class="rv-extra">${r.extra}</p>` : ''}
    </div>
  </div>`;
};
const revealTabs = REVEALS.map((r) => `<button type="button" class="rv-tab" data-key="${r.key}" aria-pressed="${r.key === DEFAULT_REVEAL}">${FAM_ICON[STICKERS.find((x) => x.id === r.id).fam]}${FAMILIES[r.key].name}</button>`).join('');

/* ---------- shared defs ---------- */
const stops = (cols) => cols.map((c, i, a) => `<stop offset="${f(i / (a.length - 1))}" stop-color="${c}"/>`).join('');
const sharedDefs = `<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="g-gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="g-rainbow" x1="0" y1="0" x2="1" y2=".3">${stops(['#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB'])}</linearGradient>
  <linearGradient id="g-spectrum" x1="0" y1="0" x2="1" y2="1">${stops(['#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF'])}</linearGradient>
  <linearGradient id="g-clap" gradientUnits="userSpaceOnUse" x1="-100" y1="0" x2="100" y2="0">${stops(['#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB'])}</linearGradient>
  <linearGradient id="g-mirror" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#141518" stop-opacity="0"/><stop offset=".38" stop-color="#141518" stop-opacity="0"/><stop offset=".45" stop-color="#9ED8FF" stop-opacity=".75"/><stop offset=".5" stop-color="#F4F6F9" stop-opacity=".9"/><stop offset=".55" stop-color="#FF9EBB" stop-opacity=".7"/><stop offset=".62" stop-color="#141518" stop-opacity="0"/><stop offset="1" stop-color="#141518" stop-opacity="0"/></linearGradient>
  <linearGradient id="g-silver" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F4F6F9"/><stop offset=".35" stop-color="#C9D0DA"/><stop offset=".55" stop-color="#F7F8FA"/><stop offset=".8" stop-color="#B8C0CC"/><stop offset="1" stop-color="#EEF1F5"/></linearGradient>
  <linearGradient id="g-chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B9C1CE"/><stop offset=".22" stop-color="#FFFFFF"/><stop offset=".4" stop-color="#C3CAD5"/><stop offset=".58" stop-color="#F4F6F9"/><stop offset=".78" stop-color="#AEB6C3"/><stop offset="1" stop-color="#F1F3F6"/></linearGradient>
  <linearGradient id="g-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8C6A2E"/><stop offset=".28" stop-color="#F4DC97"/><stop offset=".48" stop-color="#A8823A"/><stop offset=".66" stop-color="#FFF1B8"/><stop offset=".84" stop-color="#B88922"/><stop offset="1" stop-color="#8C6A2E"/></linearGradient>
  <linearGradient id="g-pearl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF6FB"/><stop offset=".5" stop-color="#F3F7FF"/><stop offset="1" stop-color="#F7FFF8"/></linearGradient>
  <linearGradient id="g-vinyl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient>
  <linearGradient id="g-blood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3A0006" stop-opacity=".55"/></linearGradient>
  <linearGradient id="g-navet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7B2D8E"/><stop offset=".38" stop-color="#9A4BB0"/><stop offset=".52" stop-color="#F4EEF6"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient>
  <linearGradient id="g-cyan" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0F2D63"/><stop offset=".5" stop-color="#1B4A93"/><stop offset="1" stop-color="#123A78"/></linearGradient>
  <radialGradient id="g-lightbox" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#FFFDF5"/><stop offset=".7" stop-color="#FFF6DC"/><stop offset="1" stop-color="#F6DFA0"/></radialGradient>
  <radialGradient id="g-puffy" cx=".32" cy=".26" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></radialGradient>
  <pattern id="p-lenti" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="1.3" height="4" fill="#000" opacity=".07"/></pattern>
  <pattern id="p-scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.6" fill="#000" opacity=".3"/></pattern>
  <filter id="f-grain" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix type="saturate" values="0"/></filter>
  <filter id="f-ink" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="11" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.6 0 0 0 2.05" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
  <filter id="f-ink-soft" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="3" seed="23" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.2 0 0 0 2.1" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
  <filter id="f-flock" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 -.24" result="s"/><feComposite in="s" in2="d" operator="in" result="s2"/><feMerge><feMergeNode in="d"/><feMergeNode in="s2"/></feMerge></filter>
  <filter id="f-lcd" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="b"/><feFlood flood-color="#A8F07A" flood-opacity=".75"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="f-bulb" x="-130" y="-100" width="260" height="200" filterUnits="userSpaceOnUse"><feGaussianBlur in="SourceGraphic" stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  ${posterDefs.replace(/^<defs>|<\/defs>$/g, '')}
</defs></svg>`;

const html = `<!DOCTYPE html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Stickers de jeu Fantasy Box-Office</title>
<meta name="claude:search" content="Planche de design des 23 stickers de jeu d'un jeu de cassettes sur le box-office du cinéma. Un tableau montre chaque sticker dessiné, sa règle, sa finition et son taux de tirage, avec un choix de rythme de 2 ou 3 boosters par jour. Fond sombre, grammaire des quatre familles, maquette du reveal et tampons. Autres noms : catalogue de stickers, planche de bonus.">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:ital,wght@0,400;0,500;0,700;1,700&family=DM+Serif+Display:ital@0;1&family=Michroma&family=Permanent+Marker&family=VT323&display=swap">
<style>
/* Layout: one column like the two earlier sticker boards — header, family grammar, rates + pace selector, table grouped
   by rarity, variable-text templates, reveal mockup, stamps, notes. Single dark look on purpose: the POC palette
   (web/styles.css) with a velvet-red spotlight; stickers live on dark jewel cases. */
:root {
  --bg: #141518;
  --bg-spot: #2c1719;
  --panel: #1f2126;
  --line: #33363d;
  --line-soft: #262830;
  --text: #e8e6e1;
  --dim: #a29f97;
  --yellow: #ffd43b;
  --cream: #f2eee2;
  --lcd-green: #a8f07a;
  --sil-fill: #1b1d22;
  --f-display: 'Michroma', 'Eurostile', 'Arial Black', sans-serif;
  --f-poster: 'Bebas Neue', 'Oswald', 'Arial Narrow', sans-serif;
  --f-body: 'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --f-serif: 'DM Serif Display', Georgia, 'Times New Roman', serif;
  --f-lcd: 'VT323', ui-monospace, 'SFMono-Regular', monospace;
  --f-marker: 'Permanent Marker', 'Comic Sans MS', cursive;
  color-scheme: dark;
}
* { box-sizing: border-box; }
body {
  background-color: var(--bg);
  background-image: radial-gradient(120% 38rem at 50% 0%, var(--bg-spot) 0%, var(--bg) 70%);
  background-repeat: no-repeat;
  color: var(--text);
  font-family: var(--f-body);
  font-size: 15px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
.defs { position: absolute; width: 0; height: 0; overflow: hidden; }
.page {
  max-width: 1260px;
  margin: 0 auto;
  padding-block: 44px 72px;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  display: grid;
  gap: 48px;
}
section { display: grid; gap: 16px; min-width: 0; }

/* header */
.eyebrow { font-weight: 700; font-size: 12px; letter-spacing: .16em; text-transform: uppercase; color: var(--dim); margin: 0 0 14px; }
h1 { font-family: var(--f-display); font-weight: 400; font-size: clamp(26px, 4.6vw, 44px); line-height: 1.15; letter-spacing: .01em; margin: 0 0 14px; text-wrap: balance; }
.lead { margin: 0; max-width: 66ch; font-size: 17px; }
.lead b { color: var(--yellow); font-weight: 700; }
h2 { font-family: var(--f-display); font-weight: 400; font-size: 14px; letter-spacing: .08em; margin: 0; text-transform: uppercase; text-wrap: balance; }
.sec-cap { margin: -8px 0 0; font-size: 14px; color: var(--dim); max-width: 72ch; }

/* families */
.fams { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.fam-card { border: 1px solid var(--line); border-radius: 8px; background: var(--panel); padding: 16px; display: grid; gap: 12px; align-content: start; min-width: 0; }
.fam-sil { color: var(--dim); }
.fam-sil svg { display: block; width: 100%; max-width: 220px; height: auto; margin: 0 auto; }
.fam-body { display: grid; gap: 6px; min-width: 0; }
.fam-card h3 { margin: 0; display: flex; align-items: center; gap: 8px; font-family: var(--f-display); font-weight: 400; font-size: 14px; letter-spacing: .06em; text-transform: uppercase; }
.fam-card h3 svg { width: 22px; height: 14px; flex: none; }
.fam-n { margin-left: auto; font-family: var(--f-lcd); font-size: 22px; color: var(--dim); }
.fam-shape { margin: 0; font-weight: 700; font-size: 14px; }
.fam-shape span { font-weight: 400; color: var(--dim); }
.fam-read { margin: 0; font-size: 14px; color: var(--dim); }
.fam-members { margin: 0; font-size: 13px; color: var(--text); }
.legend { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 24px; }
.legend li { display: grid; grid-template-columns: auto auto 1fr; align-items: baseline; column-gap: 8px; min-width: 0; }
.legend b { font-weight: 700; color: var(--tc); }
.lg-n { font-family: var(--f-lcd); font-size: 19px; font-variant-numeric: tabular-nums; }
.lg-fx { grid-column: 2 / -1; font-size: 13px; color: var(--dim); }
.tier-dot { width: 10px; height: 10px; border-radius: 2px; background: var(--tc); display: inline-block; flex: none; transform: translateY(-1px); }
h3.sub { margin: 8px 0 0; font-size: 13px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--dim); }

/* pool + pace */
.dist { display: flex; height: 16px; border-radius: 3px; overflow: hidden; gap: 2px; background: var(--panel); }
.dist .seg { background: var(--tc); min-width: 4px; flex-basis: 0; }
.pace-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 24px; }
.seg-ctl { display: inline-flex; border: 1px solid var(--line); border-radius: 6px; padding: 3px; gap: 3px; margin: 0; background: var(--panel); }
.seg-opt { position: relative; cursor: pointer; }
.seg-opt input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.seg-opt span { display: grid; padding: 6px 14px; border-radius: 4px; font-weight: 700; font-size: 14px; line-height: 1.25; text-align: center; }
.seg-opt small { font-weight: 400; font-size: 11px; color: var(--dim); }
.seg-opt input:checked + span { background: var(--yellow); color: #141518; }
.seg-opt input:checked + span small { color: #3d3a2e; }
.seg-opt input:focus-visible + span { outline: 2px solid var(--yellow); outline-offset: 2px; }
.tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 0; }
.tile { border: 1px solid var(--line); border-radius: 8px; padding: 12px 14px; background: var(--panel); display: grid; gap: 2px; }
.tile dt { font-size: 13px; color: var(--dim); }
.tile dd { margin: 0; font-family: var(--f-lcd); font-size: 34px; line-height: 1; font-variant-numeric: tabular-nums; }
.tile dd.dd-sm { font-size: 26px; line-height: 1.15; }
.hint { margin: 0; font-size: 13px; color: var(--dim); }

/* table */
.tbl-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
thead th { font-size: 11px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--dim); text-align: left; padding: 0 12px 10px; border-bottom: 1px solid var(--line); white-space: nowrap; }
td { padding: 16px 12px; border-bottom: 1px solid var(--line-soft); vertical-align: middle; }
.tier-row th { text-align: left; padding: 30px 12px 10px; border-bottom: 1px solid var(--line); font-family: var(--f-display); font-weight: 400; font-size: 13px; letter-spacing: .1em; text-transform: uppercase; color: var(--tc); }
.tier-row th .tier-dot { margin-right: 10px; }
.tier-meta { font-family: var(--f-body); font-size: 13px; letter-spacing: 0; text-transform: none; color: var(--dim); margin-left: 14px; }
.c-vis { width: 196px; padding-left: 0; }
.vis {
  width: 180px; max-width: 100%; aspect-ratio: 260 / 200; border-radius: 6px; border: 1px solid var(--line);
  background: linear-gradient(112deg, transparent 0 58%, rgba(255,255,255,.055) 58% 66%, transparent 66%), linear-gradient(135deg, #2b2e35, #1a1c21);
  display: grid; place-items: center; padding: 6px;
}
.vis-sm { width: 168px; }
.c-name { min-width: 200px; }
.nm { font-weight: 700; font-size: 17px; line-height: 1.25; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 4px; }
code { font-family: var(--f-lcd); font-size: 17px; color: var(--lcd-green); line-height: 1; }
.fam { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--cream); border: 1px solid var(--line); border-radius: 3px; padding: 2px 7px 2px 5px; line-height: 1.4; }
.fam svg { width: 18px; height: 12px; }
.st { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; padding: 2px 7px; border-radius: 3px; line-height: 1.4; white-space: nowrap; }
.st-new { color: #141518; background: var(--yellow); }
.st-param { color: var(--yellow); border: 1px solid color-mix(in srgb, var(--yellow) 55%, transparent); }
.st-fx { color: #141518; background: var(--lcd-green); }
.desc { margin: 6px 0 0; font-size: 13.5px; color: var(--dim); max-width: 40ch; }
.c-rule { min-width: 220px; }
.rule { margin: 0; font-size: 15px; font-weight: 500; max-width: 34ch; }
.rule var { font-style: normal; color: var(--yellow); border-bottom: 1px dashed currentColor; }
.syn { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.syn-chip { font-size: 12px; color: var(--dim); border: 1px solid var(--line); border-radius: 999px; padding: 1px 9px; white-space: nowrap; }
.syn-chip b { color: var(--text); font-weight: 700; margin-left: 6px; }
.c-fx { min-width: 150px; }
.fx-name { font-weight: 700; font-size: 15px; }
.fx-desc { font-size: 13px; color: var(--dim); max-width: 26ch; }
.fx-code { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-top: 4px; }
.c-drop { width: 120px; }
.pct { font-family: var(--f-lcd); font-size: 28px; line-height: 1; font-variant-numeric: tabular-nums; white-space: nowrap; }
.bar { margin-top: 6px; height: 6px; background: var(--panel); border-radius: 3px; overflow: hidden; }
.bar i { display: block; height: 100%; min-width: 2px; background: var(--tc); border-radius: 3px; }
.c-freq, .c-chance { width: 112px; white-space: nowrap; }
.freq-k { display: block; font-size: 12px; color: var(--dim); white-space: normal; }
.c-freq b, .c-chance b { font-family: var(--f-lcd); font-weight: 400; font-size: 28px; line-height: 1; font-variant-numeric: tabular-nums; }

/* stickers */
.stk { width: 100%; perspective: 700px; touch-action: pan-y; }
.stk svg {
  display: block; width: 100%; height: auto; overflow: visible;
  filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 8px 10px rgba(0,0,0,.25));
  transform: rotateY(calc(var(--px, 0) * 16deg)) rotateX(calc(var(--py, 0) * -12deg)) scale(var(--sc, 1));
  transition: transform .3s ease-out;
}
.stk.is-tilt svg { --sc: 1.05; transition: transform .08s linear; }
.stk[data-id="prime_time"] svg { filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 0 12px rgba(255,106,26,.5)); }
.stk[data-id="copie_zero"] svg { filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 0 14px rgba(255,212,59,.25)); }
.stk[data-id="marquee_cameo"] svg { filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 0 14px rgba(255,233,168,.25)); }
.stk[data-id="carte_blanche"] svg { filter: drop-shadow(0 3px 3px rgba(0,0,0,.5)) drop-shadow(0 0 16px rgba(212,168,255,.35)); }
.stk text { text-anchor: middle; dominant-baseline: central; }
.stk .ta-s { text-anchor: start; }
.stk .ta-e { text-anchor: end; }
.t-mi { font-family: var(--f-display); }
.t-dm { font-family: var(--f-body); }
.t-vt { font-family: var(--f-lcd); }
.t-pm { font-family: var(--f-marker); }
.t-bb { font-family: var(--f-poster); }
.t-si { font-family: var(--f-serif); font-style: italic; }

.fx-sweep { animation: sweep 5.2s ease-in-out infinite; animation-delay: var(--d, 0s); transform: translateX(-300px); }
@keyframes sweep { 0% { transform: translateX(-300px); } 55%, 100% { transform: translateX(300px); } }
.fx-holo { animation: holo 7s ease-in-out infinite alternate; animation-delay: var(--d, 0s); }
@keyframes holo { from { transform: translateX(-130px); } to { transform: translateX(130px); } }
.fx-ptr { transform: translateX(calc(var(--px, 0) * 110px)); transition: transform .3s ease-out; }
.rp { animation: rp 1.8s ease-out infinite; opacity: .15; }
.rp-2 { animation-delay: .3s; }
.rp-3 { animation-delay: .6s; }
@keyframes rp { 0% { opacity: .15; } 25% { opacity: 1; } 60%, 100% { opacity: .15; } }
.bl-a { animation: bla 1s steps(1) infinite; }
.bl-b { animation: blb 1s steps(1) infinite; }
@keyframes bla { 0% { opacity: 1; } 50% { opacity: .12; } }
@keyframes blb { 0% { opacity: .12; } 50% { opacity: 1; } }
.gl-c { animation: glc 2.8s steps(1) infinite; transform: translate(-2px, 0); }
.gl-m { animation: glm 2.8s steps(1) infinite; transform: translate(2px, 0); }
.gl-slice { animation: gls 2.8s steps(1) infinite; opacity: 0; }
@keyframes glc { 0% { transform: translate(-2px,0); } 62% { transform: translate(-7px,2px); } 66% { transform: translate(-2px,-1px); } 70% { transform: translate(-2px,0); } }
@keyframes glm { 0% { transform: translate(2px,0); } 62% { transform: translate(6px,-2px); } 66% { transform: translate(2px,1px); } 70% { transform: translate(2px,0); } }
@keyframes gls { 0% { opacity: 0; transform: translateY(0); } 62% { opacity: 1; transform: translateY(-14px); } 66% { opacity: 1; transform: translateY(6px); } 70% { opacity: 0; } }
.lz-a { animation: lza 5s infinite; }
.lz-b { animation: lzb 5s infinite; opacity: 0; }
@keyframes lza { 0%, 78%, 100% { opacity: 1; } 80%, 96% { opacity: 0; } }
@keyframes lzb { 0%, 78%, 100% { opacity: 0; } 80%, 96% { opacity: 1; } }
.stk.is-tilt .lz-a, .stk.is-tilt .lz-b { animation: none; }
.stk.tilt-r .lz-a { opacity: 0; }
.stk.tilt-r .lz-b { opacity: 1; }
.tw { animation: tw 1.9s ease-in-out infinite; }
.tw-b { animation-delay: -.63s; }
.tw-c { animation-delay: -1.26s; }
@keyframes tw { 0%, 100% { opacity: .15; } 50% { opacity: 1; } }

/* templates */
.tpls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.tpl { border: 1px solid var(--line); border-radius: 8px; background: var(--panel); padding: 16px; display: grid; gap: 12px; min-width: 0; }
.tpl h3 { margin: 0; font-size: 16px; display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.tpl-row { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.tpl-row li { display: grid; gap: 6px; justify-items: center; font-size: 12px; color: var(--dim); text-align: center; min-width: 0; }
.tpl-row .vis { width: 100%; }
.tpl-rule { margin: 0; font-size: 13.5px; color: var(--dim); }

/* reveal mockup */
.rv { display: grid; grid-template-columns: minmax(0, 340px) minmax(0, 1fr); gap: 28px; align-items: start; }
.phone { width: 100%; max-width: 340px; aspect-ratio: 340 / 640; border-radius: 34px; border: 6px solid #2a2c32; background: radial-gradient(90% 60% at 50% 38%, #24262c, #0b0c0e 80%); position: relative; overflow: hidden; }
.rv-scene { position: absolute; inset: 0; display: grid; grid-template-rows: 1fr auto; padding: 26px 18px 16px; gap: 14px; }
.rv-scene[hidden] { display: none !important; }
.rv-case { width: 84%; justify-self: center; align-self: center; height: auto; filter: drop-shadow(0 18px 28px rgba(0,0,0,.6)) drop-shadow(0 0 22px color-mix(in srgb, var(--tc) 35%, transparent)); transform: none !important; }
.rv-case text { font-family: var(--f-poster); }
.rv-pill { border: 1.5px solid var(--tc); border-radius: 14px; background: rgba(12,13,16,.9); padding: 10px 14px; display: grid; gap: 4px; box-shadow: 0 0 24px color-mix(in srgb, var(--tc) 30%, transparent); }
.rv-head { display: flex; align-items: center; gap: 7px; font-family: var(--f-display); font-size: 10.5px; letter-spacing: .08em; color: var(--tc); }
.rv-head svg { width: 20px; height: 13px; flex: none; }
.rv-val { margin: 0; font-size: 14px; line-height: 1.35; }
.rv-val b { font-family: var(--f-lcd); font-weight: 400; font-size: 27px; line-height: 1; color: var(--yellow); margin-right: 4px; vertical-align: -2px; }
.rv-extra { margin: 0; font-size: 12.5px; color: var(--dim); }
.rv-scene.play .slap { animation: slap .7s cubic-bezier(.2,.9,.3,1.25) both; transform-box: fill-box; transform-origin: 50% 50%; }
@keyframes slap { 0% { transform: scale(2.3) rotate(12deg); opacity: 0; } 55% { transform: scale(.94) rotate(-1deg); opacity: 1; } 100% { transform: scale(1) rotate(0); opacity: 1; } }
.rv-scene.play .rv-pill { animation: pill .45s .6s ease-out both; }
@keyframes pill { from { transform: translateY(14px); opacity: 0; } to { transform: none; opacity: 1; } }
.rv-side { display: grid; gap: 14px; min-width: 0; }
.rv-tabs { display: flex; flex-wrap: wrap; gap: 8px; }
.rv-tab { display: inline-flex; align-items: center; gap: 7px; font: 700 14px/1 var(--f-body); color: var(--text); background: var(--panel); border: 1px solid var(--line); border-radius: 6px; padding: 9px 14px; cursor: pointer; }
.rv-tab svg { width: 20px; height: 13px; }
.rv-tab[aria-pressed="true"] { background: var(--yellow); color: #141518; border-color: var(--yellow); }
.rv-tab:hover { border-color: var(--dim); }
.rv-notes { margin: 0; padding-left: 18px; display: grid; gap: 8px; font-size: 14px; color: var(--dim); max-width: 60ch; }
.rv-notes b { color: var(--text); }

/* llama */
.ll { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 24px; align-items: start; }
.ll-vis { display: grid; gap: 10px; }
.ll-vis .vis { width: 260px; }
.ll-vis .desc b { color: var(--text); }
.ll-opts { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ll-opt { border: 1px solid var(--line); border-radius: 8px; background: var(--panel); padding: 14px 16px; display: grid; gap: 6px; align-content: start; min-width: 0; }
.ll-opt.is-reco { border-color: var(--yellow); }
.ll-opt.is-off { opacity: .55; }
.st-off { color: var(--dim); border: 1px solid var(--line); }
.rule-note { margin: 4px 0 0; font-size: 12.5px; color: var(--dim); max-width: 36ch; }
.ll-opt .rule { max-width: none; }
.ll-opt .desc { max-width: none; margin: 0; }
.pill { font-size: 11px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--tc); border: 1px solid var(--tc); background: color-mix(in srgb, var(--tc) 13%, transparent); padding: 2px 8px; border-radius: 3px; white-space: nowrap; }

/* stamps */
.stamps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.stamp { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 14px; align-items: center; border: 1px dashed var(--line); border-radius: 8px; padding: 12px; min-width: 0; }
.stamp .vis { width: 150px; }
.stamp-body { min-width: 0; }
.stamp-when { margin: 4px 0 0; font-size: 13.5px; }
.no-effect { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--cream); border: 1px solid var(--line); border-radius: 3px; padding: 3px 8px; justify-self: start; }

/* notes */
.notes ul { margin: 0; padding-left: 18px; display: grid; gap: 8px; color: var(--dim); font-size: 14px; max-width: 82ch; }
.notes b { color: var(--text); }
.notes code { font-size: 16px; }

:focus-visible { outline: 2px solid var(--yellow); outline-offset: 2px; }

@media (prefers-reduced-motion: reduce) {
  .fx-sweep, .fx-holo, .rp, .bl-a, .bl-b, .gl-c, .gl-m, .gl-slice, .lz-a, .lz-b, .tw, .rv-scene.play .slap, .rv-scene.play .rv-pill { animation: none; }
  .fx-sweep { transform: translateX(-30px); }
  .rp, .bl-a, .bl-b { opacity: 1; }
  .tw { opacity: .7; }
  .stk svg, .fx-ptr { transition: none; }
}
@media (max-width: 1000px) {
  .fams { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .stamps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ll { grid-template-columns: minmax(0, 1fr); }
  .legend { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .tbl-wrap { overflow: visible; }
  thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  table, tbody, tr, td, th { display: block; }
  .tier-row th { padding: 26px 0 10px; }
  .tier-meta { display: block; margin: 4px 0 0; }
  tr.s-row { display: grid; grid-template-columns: 128px minmax(0, 1fr); grid-template-areas: "vis name" "rule rule" "fx fx" "drop freq" "chance chance"; column-gap: 14px; row-gap: 10px; padding: 16px 0; border-bottom: 1px solid var(--line-soft); }
  tr.s-row td { border: 0; padding: 0; width: auto; min-width: 0; }
  .c-vis { grid-area: vis; align-self: start; }
  .vis { width: 128px; }
  .c-name { grid-area: name; }
  .c-rule { grid-area: rule; }
  .c-fx { grid-area: fx; }
  .c-drop { grid-area: drop; }
  .c-freq { grid-area: freq; }
  .c-chance { grid-area: chance; }
  .fams, .tpls, .stamps, .tiles, .legend, .ll, .ll-opts { grid-template-columns: minmax(0, 1fr); }
  .ll-vis .vis { width: 220px; }
  .rv { grid-template-columns: minmax(0, 1fr); }
  .phone { justify-self: center; }
  .stamp { grid-template-columns: 120px minmax(0, 1fr); }
  .stamp .vis { width: 120px; }
  .tpl-row { grid-template-columns: minmax(0, 1fr); }
  .tpl-row .vis { width: 200px; }
}
</style>

${sharedDefs}

<main class="page">
  <header>
    <p class="eyebrow">Fantasy Box-Office · Stickers de case · v2 · 22 décembre 2026</p>
    <h1>Planche des stickers de jeu</h1>
    <p class="lead">Les 23 stickers qui font monter le multi de toute la programmation. <b>La forme dit la famille, la finition dit la rareté.</b> Aucun chiffre sur le visuel : la règle exacte s'affiche dans l'app, et on peut rééquilibrer sans toucher aux assets 3D.</p>
  </header>

  <section aria-labelledby="fam-title">
    <h2 id="fam-title">Grammaire des familles</h2>
    <p class="sec-cap">Une silhouette par famille, quel que soit l'objet. Sur la case, le joueur sait de quelle sorte de sticker il s'agit avant d'avoir lu un mot.</p>
    <ul class="fams">${famCards}</ul>
    <h3 class="sub">Finition par rareté</h3>
    <ul class="legend">${ladder}</ul>
  </section>

  <section aria-labelledby="pool-title">
    <div class="pace-head">
      <h2 id="pool-title">Taux de drop</h2>
      <fieldset class="seg-ctl"><legend class="defs">Rythme du joueur</legend>${paceInputs}</fieldset>
    </div>
    <div class="dist" role="img" aria-label="${distLabel}">${distBar}</div>
    <dl class="tiles">
      <div class="tile"><dt>Stickers reçus par semaine</dt><dd id="st-week">≈${nb}${Math.round(s0.perWeek)}</dd></div>
      <div class="tile"><dt>Au moins un Epic ou mieux dans la semaine</dt><dd id="st-epic">${chanceTxt(s0.epicPlus)}</dd></div>
      <div class="tile"><dt>Une Copie zéro</dt><dd id="st-x" class="dd-sm">${weeksTxt(s0.xWeeks)}</dd></div>
    </dl>
    <p class="hint">${rateTxt(POOL)} par carte, chaque sticker tiré indépendamment sur chaque carte, 5 cartes par booster, plus 1 sticker garanti par booster. La dernière colonne suit le rythme choisi. Survolez un sticker (ou glissez dessus au doigt) pour incliner la case.</p>
  </section>

  <div class="tbl-wrap">
    <table>
      <thead><tr><th scope="col">Visuel</th><th scope="col">Sticker</th><th scope="col">Règle dans l'app</th><th scope="col">Finition</th><th scope="col">Taux / carte</th><th scope="col">Fréquence ≈</th><th scope="col">Par semaine</th></tr></thead>
      ${rowsHtml}
    </table>
  </div>

  <section aria-labelledby="ll-title">
    <h2 id="ll-title">Le lama, deuxième Joker</h2>
    <p class="sec-cap">Il revient de la collection permanente et rejoint Carte blanche dans la famille Joker. Pouvoir retenu le 2 décembre : Lama copieur, Epic, 0,11 % par carte. Son taux est pris sur la part Epic, la densité reste à 10 % par carte.</p>
    ${llamaHtml}
  </section>

  <section aria-labelledby="tpl-title">
    <h2 id="tpl-title">Gabarits à texte variable</h2>
    <p class="sec-cap">Le nom est pioché au tirage parmi les films du Top 20 actif et stocké sur l'exemplaire. Le visuel est un gabarit : seul le texte change.</p>
    <div class="tpls">${templatesHtml}</div>
  </section>

  <section aria-labelledby="rv-title">
    <h2 id="rv-title">Au reveal</h2>
    <div class="rv">
      <div class="phone">${REVEALS.map(revealScene).join('')}</div>
      <div class="rv-side">
        <div class="rv-tabs" role="group" aria-label="Exemple affiché">${revealTabs}<button type="button" class="rv-tab" id="rv-replay">Rejouer</button></div>
        <ul class="rv-notes">
          <li><b>Le sticker se pose, puis la pastille du bas affiche sa valeur.</b> C'est la pastille <code>stage-callout-pill</code> du reveal actuel (« STICKER · NOM ») avec une ligne de plus : la règle, la valeur en jaune.</li>
          <li><b>Pari</b> : la ligne garde le « si… ». Quand la donnée existe déjà, une deuxième ligne la montre, pour que le joueur jauge ses chances.</li>
          <li><b>Surcharge</b> : la valeur est le trait ajouté, suivi du combo qu'il débloque. Le lien avec le Caddy vient du §7.</li>
          <li>L'icône de famille précède le nom : la même que sur la fiche et dans le Caddy.</li>
        </ul>
      </div>
    </div>
  </section>

  <section aria-labelledby="stamp-title">
    <h2 id="stamp-title">Tampons</h2>
    <span class="no-effect">Sans effet de jeu · hors des 3 places de stickers</span>
    <p class="sec-cap">Ils racontent l'histoire de l'exemplaire, jamais son score. Ce sont des marques mécaniques (encre, étiquette, numéro) : aucune ne reprend une silhouette de famille.</p>
    <ul class="stamps">${stampsHtml}</ul>
  </section>

  <section class="notes" aria-labelledby="notes-title">
    <h2 id="notes-title">Calcul et branchement 3D</h2>
    <ul>
      <li><b>Taux</b> : chance par carte, comme la colonne <code>stickers.drop_rate</code>. Les parts par rareté sont celles du manifeste (5,4 / 2,6 / 1,3 / 0,54 / 0,15 / 0,01 %). Dans une rareté, le sticker le plus fort ou le plus combinable est le plus rare.</li>
      <li><b>Fréquence</b> : par booster, sticker garanti compris. <b>Par semaine</b> : sur 7 jours au rythme choisi. Le plafond de 3 stickers par case ne change rien en pratique.</li>
      <li><b>Effets 3D</b> : les 18 finitions existent déjà dans le shader (dont le flocage du lama). 5 stickers demandent un état animé de plus (<code>computeAnimatedStickerState</code>) : trotteuse, ondes, chenillard, lenticulaire, glitch.</li>
      <li><b>Polices</b> : deux de plus dans le canvas, Bebas Neue (bandeaux, marquise) et DM Serif Display italique (Art et Essai, Un film de…, Fin).</li>
      <li><b>Aucun chiffre</b> sur les 23 visuels, même décoratif : pas de numéro de visa, d'heure ou de date. Les chiffres restent aux tampons.</li>
    </ul>
  </section>
</main>

<script>
(() => {
  const CPB = ${CARDS_PER_BOOSTER}, WEEK = ${WEEK};
  const POOL = ${POOL}, EPIC = ${f(RATE_EPIC_PLUS)}, ZERO = ${RATE_ZERO};
  const nb = '\\u202f';
  const fmt = (p) => p >= 0.995 ? '>' + nb + '99' + nb + '%' : p < 0.1 ? (p * 100).toFixed(1).replace('.', ',') + nb + '%' : Math.round(p * 100) + nb + '%';
  const pb = (r) => 1 - Math.pow(1 - r / 100, CPB) * (1 - r / POOL);
  const pw = (r, pace) => 1 - Math.pow(1 - pb(r), pace * WEEK);
  const apply = (pace) => {
    document.querySelectorAll('.ch').forEach((el) => { el.textContent = fmt(pw(parseFloat(el.dataset.rate), pace)); });
    document.getElementById('st-week').textContent = '≈' + nb + Math.round((POOL / 100 * CPB + 1) * pace * WEEK);
    document.getElementById('st-epic').textContent = fmt(pw(EPIC, pace));
    document.getElementById('st-x').textContent = '≈' + nb + '1 toutes les ' + Math.round(1 / (pb(ZERO) * pace * WEEK)) + ' semaines';
  };
  document.querySelectorAll('input[name="pace"]').forEach((el) => el.addEventListener('change', () => apply(Number(el.value))));
  const checked = document.querySelector('input[name="pace"]:checked');
  if (checked) apply(Number(checked.value));

  document.querySelectorAll('.stk:not(.rv-case)').forEach((el) => {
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

  const scenes = [...document.querySelectorAll('.rv-scene')];
  const tabs = [...document.querySelectorAll('.rv-tab[data-key]')];
  const play = (key) => {
    scenes.forEach((s) => {
      const on = s.dataset.key === key;
      s.hidden = !on;
      s.classList.remove('play');
      if (on) { void s.offsetWidth; s.classList.add('play'); }
    });
    tabs.forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.key === key)));
  };
  tabs.forEach((t) => t.addEventListener('click', () => play(t.dataset.key)));
  document.getElementById('rv-replay').addEventListener('click', () => {
    const cur = tabs.find((t) => t.getAttribute('aria-pressed') === 'true');
    if (cur) play(cur.dataset.key);
  });

  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) document.querySelectorAll('svg').forEach((s) => { if (s.pauseAnimations) s.pauseAnimations(); });
})();
</script>
`;

writeFileSync(OUT, html);
console.log('written', OUT, (html.length / 1024).toFixed(1) + ' KB', 'pool', POOL);
for (const p of PACES) {
  const s = stats(p);
  console.log(`pace ${p}/day: ${s.perWeek.toFixed(1)} stickers/week, epic+ ${(s.epicPlus * 100).toFixed(1)}%/week, Copie zéro every ${s.xWeeks.toFixed(1)} weeks`);
}
for (const s of STICKERS) console.log(s.id.padEnd(18), String(s.rate).padEnd(5), '1/' + Math.round(1 / pBooster(s.rate)), PACES.map((p) => (pWeek(s.rate, p) * 100).toFixed(1) + '%').join(' '));
