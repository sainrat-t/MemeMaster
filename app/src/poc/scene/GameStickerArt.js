/**
 * Procedural 2D Canvas & 3D Asset Renderers for the 23 Fantasy Box-Office Game Stickers,
 * Lama Copieur velvet 3D assets, DERNIÈRE SÉANCE stamp, and film status lid marks.
 *
 * Drawing reference: `design/stickers/build-stickers-jeu.mjs` (viewBox -130 -100 260 200,
 * mapping 1:1 to the 320x240 centered sticker frame in CassetteTextures.js) and
 * `design/cassette-affiche/PROMPT_ANTIGRAVITY_CASSETTE_AFFICHE.md` §7.
 *
 * Golden visual rule: ZERO numbers, percentages, or rule text on any of the 23 stickers.
 */

import * as THREE from 'three';

/* ---------- deterministic helpers ---------- */
function createRng(seedInit = 20261202) {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function traceStar(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

/** Surcharge silhouette: horizontal strip with cut corners. */
export function traceBand(ctx, w, h, c) {
  ctx.beginPath();
  ctx.moveTo(-w + c, -h);
  ctx.lineTo(w - c, -h);
  ctx.lineTo(w, -h + c);
  ctx.lineTo(w, h - c);
  ctx.lineTo(w - c, h);
  ctx.lineTo(-w + c, h);
  ctx.lineTo(-w, h - c);
  ctx.lineTo(-w, -h + c);
  ctx.closePath();
}

/** Traces the exact pixel-faithful llama silhouette centered at (0, 0). */
export function traceLlamaSilhouette(ctx) {
  const sc = 2.05;
  const o = -28.5;
  const X = (x) => (x + o) * sc;
  const Y = (y) => (y + o) * sc;
  ctx.beginPath();
  ctx.moveTo(X(7), Y(0));
  ctx.lineTo(X(11), Y(0));
  ctx.lineTo(X(11), Y(8.5));
  ctx.lineTo(X(14), Y(8.5));
  ctx.lineTo(X(14), Y(0));
  ctx.lineTo(X(18), Y(0));
  ctx.lineTo(X(18), Y(24.5));
  ctx.quadraticCurveTo(X(18), Y(26), X(19.5), Y(26));
  ctx.lineTo(X(50), Y(26));
  ctx.quadraticCurveTo(X(54), Y(26), X(54), Y(30));
  ctx.lineTo(X(54), Y(34));
  ctx.lineTo(X(51), Y(34));
  ctx.lineTo(X(51), Y(30));
  ctx.lineTo(X(46), Y(30));
  ctx.lineTo(X(46), Y(57));
  ctx.lineTo(X(40), Y(57));
  ctx.lineTo(X(40), Y(43));
  ctx.lineTo(X(18), Y(43));
  ctx.lineTo(X(18), Y(57));
  ctx.lineTo(X(12), Y(57));
  ctx.lineTo(X(12), Y(43));
  ctx.quadraticCurveTo(X(9), Y(43), X(9), Y(40));
  ctx.lineTo(X(9), Y(15));
  ctx.lineTo(X(3), Y(15));
  ctx.lineTo(X(3), Y(9));
  ctx.lineTo(X(7), Y(9));
  ctx.closePath();
}

function drawSpacedText(ctx, str, x, y, font, fill, letterSpacing = 0) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (!letterSpacing || str.length <= 1) {
    ctx.fillText(str, x, y);
    ctx.restore();
    return;
  }
  const widths = [...str].map((ch) => ctx.measureText(ch).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + letterSpacing * (str.length - 1);
  let cursor = x - totalW / 2;
  for (let i = 0; i < str.length; i++) {
    ctx.fillText(str[i], cursor + widths[i] / 2, y);
    cursor += widths[i] + letterSpacing;
  }
  ctx.restore();
}

function drawQuadraticCurveText(ctx, str, p0, p1, p2, font, fill, letterSpacing = 2.6) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const N = 120;
  const pts = [];
  let accLen = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const mt = 1 - t;
    const x = mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0];
    const y = mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1];
    const dx = 2 * mt * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * mt * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    if (i > 0) accLen += Math.hypot(x - pts[i - 1].x, y - pts[i - 1].y);
    pts.push({ x, y, angle: Math.atan2(dy, dx), s: accLen });
  }
  const totalCurveLen = accLen;
  const sampleAt = (sTarget) => {
    const clamped = Math.max(0, Math.min(totalCurveLen, sTarget));
    let lo = 0;
    let hi = N;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s < clamped) lo = mid + 1;
      else hi = mid;
    }
    return pts[lo];
  };

  const chars = [...str];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const textLen = widths.reduce((a, b) => a + b, 0) + letterSpacing * Math.max(0, chars.length - 1);
  let cursor = (totalCurveLen - textLen) / 2;

  for (let i = 0; i < chars.length; i++) {
    const pt = sampleAt(cursor + widths[i] / 2);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.angle);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    cursor += widths[i] + letterSpacing;
  }
  ctx.restore();
}

function drawCurvedArcText(ctx, str, radius, top, font, fill, spreadPerChar = 0.145) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const spread = str.length * spreadPerChar;
  for (let i = 0; i < str.length; i++) {
    const frac = str.length > 1 ? i / (str.length - 1) - 0.5 : 0;
    const angle = top ? -Math.PI / 2 + frac * spread : Math.PI / 2 - frac * spread;
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(0, top ? -radius : radius);
    if (!top) ctx.rotate(Math.PI);
    ctx.fillText(str[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function makeGoldGrad(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, '#8C6A2E');
  g.addColorStop(0.28, '#F4DC97');
  g.addColorStop(0.48, '#A8823A');
  g.addColorStop(0.66, '#FFF1B8');
  g.addColorStop(0.84, '#B88922');
  g.addColorStop(1.0, '#8C6A2E');
  return g;
}

function makeSilverGrad(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, '#F4F6F9');
  g.addColorStop(0.35, '#C9D0DA');
  g.addColorStop(0.55, '#F7F8FA');
  g.addColorStop(0.8, '#B8C0CC');
  g.addColorStop(1.0, '#EEF1F5');
  return g;
}

function makeChromeGrad(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, '#B9C1CE');
  g.addColorStop(0.22, '#FFFFFF');
  g.addColorStop(0.4, '#C3CAD5');
  g.addColorStop(0.58, '#F4F6F9');
  g.addColorStop(0.78, '#AEB6C3');
  g.addColorStop(1.0, '#F1F3F6');
  return g;
}

function makeClapRainbowGrad(ctx) {
  const g = ctx.createLinearGradient(-100, 0, 100, 0);
  const cols = ['#FF9EBB', '#FFE885', '#9CFFCE', '#9ED8FF', '#D4A8FF', '#FF9EBB'];
  cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c));
  return g;
}

function drawSparkle(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s * 0.28, y - s * 0.28);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x + s * 0.28, y + s * 0.28);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s * 0.28, y + s * 0.28);
  ctx.lineTo(x - s, y);
  ctx.lineTo(x - s * 0.28, y - s * 0.28);
  ctx.closePath();
  ctx.fill();
}

/**
 * Variable-text fitter using `ctx.measureText` (brief stickers §4):
 *  - Caméo (`marquee_cameo`): Bebas Neue uppercase, 30px -> min 22px, maxW 192px, compress if wider.
 *  - Un film de… (`cyanotype_auteur`): DM Serif Display italic, 25px -> min 16px, maxW 150px,
 *    compress if wider; if horizontal compression < 0.70, abbreviate first name ("A. Weerasethakul").
 */
function abbreviateFirstName(name) {
  const parts = String(name || '').trim().split(/\s+/);
  if (parts.length < 2) return String(name || '').trim();
  const initial = parts[0].charAt(0).toUpperCase();
  return `${initial}. ${parts.slice(1).join(' ')}`;
}

function drawFittedName(ctx, rawName, x, y, { fontPrefix, baseSize, minSize, maxW, allowInitialFallback = false, fillStyle }) {
  const measureAt = (text, sz) => {
    ctx.font = `${fontPrefix} ${sz}px`;
    // Caller passes full font template with `{sz}` placeholder
    return ctx.measureText(text).width;
  };
  const makeFont = (sz) => fontPrefix.replace('{sz}', String(sz));

  let text = String(rawName || '').trim();
  const computeFit = (candidate) => {
    let sz = baseSize;
    ctx.font = makeFont(sz);
    let w = ctx.measureText(candidate).width;
    if (w > maxW) {
      sz = Math.max(minSize, Math.floor((baseSize * maxW) / Math.max(1, w) * 10) / 10);
      ctx.font = makeFont(sz);
      w = ctx.measureText(candidate).width;
    }
    const scaleX = w > maxW ? maxW / w : 1;
    return { candidate, sz, scaleX };
  };

  let fit = computeFit(text);
  if (allowInitialFallback && fit.scaleX < 0.7) {
    const abbr = abbreviateFirstName(text);
    if (abbr !== text) {
      fit = computeFit(abbr);
    }
  }

  ctx.save();
  ctx.translate(x, y);
  if (fit.scaleX < 1) ctx.scale(fit.scaleX, 1);
  ctx.font = makeFont(fit.sz);
  ctx.fillStyle = fillStyle;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fit.candidate, 0, 0);
  ctx.restore();
}

function drawTrojanHorse(ctx) {
  ctx.save();
  ctx.fillStyle = '#8A5A2B';
  // Body & neck/head
  ctx.beginPath();
  ctx.moveTo(-26, -4);
  ctx.lineTo(14, -4);
  ctx.lineTo(20, -10);
  ctx.lineTo(24, -22);
  ctx.lineTo(28, -23);
  ctx.lineTo(30, -30);
  ctx.lineTo(32, -23);
  ctx.lineTo(34, -24);
  ctx.lineTo(36, -16);
  ctx.lineTo(28, -12);
  ctx.lineTo(24, 2);
  ctx.lineTo(18, 8);
  ctx.lineTo(-26, 8);
  ctx.closePath();
  ctx.fill();
  // Tail
  ctx.beginPath();
  ctx.moveTo(-26, -2);
  ctx.lineTo(-34, 8);
  ctx.lineTo(-30, 9);
  ctx.lineTo(-24, 2);
  ctx.closePath();
  ctx.fill();
  // Legs + wheeled platform
  ctx.fillRect(-22, 8, 4, 8);
  ctx.fillRect(-14, 8, 4, 8);
  ctx.fillRect(6, 8, 4, 8);
  ctx.fillRect(13, 8, 4, 8);
  ctx.fillRect(-32, 16, 58, 4);
  // Wheels + eye
  ctx.fillStyle = '#1A1712';
  for (const wx of [-26, -8, 8, 21]) {
    ctx.beginPath();
    ctx.arc(wx, 23, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(30, -19, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function traceKnightPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(-3, -28);
  ctx.lineTo(3, -22);
  ctx.bezierCurveTo(13, -20, 20, -8, 20, 6);
  ctx.lineTo(20, 24);
  ctx.lineTo(-14, 24);
  ctx.bezierCurveTo(-14, 14, -9, 8, -3, 4);
  ctx.bezierCurveTo(-9, 4, -15, 2, -19, -3);
  ctx.lineTo(-21, -9);
  ctx.bezierCurveTo(-19, -13, -13, -13, -9, -11);
  ctx.bezierCurveTo(-7, -17, -5, -22, -3, -28);
  ctx.closePath();
}

function traceTicketStubPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(-106, -46);
  ctx.lineTo(112, -46);
  for (let i = 0; i <= 14; i++) {
    ctx.lineTo(i % 2 ? 107 : 112, -46 + (92 * i) / 14);
  }
  ctx.lineTo(-106, 46);
  ctx.quadraticCurveTo(-112, 46, -112, 40);
  ctx.lineTo(-112, 10);
  ctx.arc(-112, 0, 10, Math.PI / 2, -Math.PI / 2, true);
  ctx.lineTo(-112, -40);
  ctx.quadraticCurveTo(-112, -46, -106, -46);
  ctx.closePath();
}

function traceFrissonDrip(ctx, x, L, w = 6) {
  ctx.moveTo(x - w, 22);
  ctx.bezierCurveTo(x - w, 24 + L * 0.55, x - w * 0.9, 24 + L, x, 24 + L);
  ctx.bezierCurveTo(x + w * 0.9, 24 + L, x + w, 24 + L * 0.55, x + w, 22);
  ctx.closePath();
}

/* ---------- 5 animated game stickers ---------- */
export const GAME_ANIMATED_STICKER_IDS = new Set([
  'prime_time',
  'echo',
  'marquee_cameo',
  'label_art_essai',
  'passeport',
]);

export const GAME_BESPOKE_3D_STICKER_IDS = new Set(['llama']);

/**
 * Discrete animation states for the 5 animated game stickers (brief stickers §3).
 */
export function computeGameAnimatedStickerState(stickerId, elapsed = 0, tiltY = 0, reducedMotion = false) {
  switch (stickerId) {
    case 'prime_time':
      if (reducedMotion) return 0;
      // 48 discrete steps per 8s full revolution (~6 fps crisp quartz sweep, low redraw cost)
      return Math.floor(((elapsed % 8) / 8) * 48) % 48;
    case 'echo':
      if (reducedMotion) return 3; // 3 = all three arcs static & visible
      return Math.floor((elapsed % 1.8) / 0.45) % 4; // 0: arc1, 1: arc2, 2: arc3, 3: pause
    case 'marquee_cameo':
      if (reducedMotion) return 2; // 2 = all bulbs lit
      return Math.floor(elapsed / 0.5) % 2; // 0 / 1 alternating chase
    case 'label_art_essai': {
      // Lenticular: stays tilt-driven even when reducedMotion is enabled
      if (Math.sin(tiltY) > 0.14) return 1;
      if (reducedMotion) return 0;
      const p = (elapsed % 5.0) / 5.0;
      return p >= 0.80 && p <= 0.96 ? 1 : 0;
    }
    case 'passeport': {
      if (reducedMotion) return 0;
      const p = (elapsed % 2.8) / 2.8;
      if (p >= 0.62 && p < 0.66) return 1;
      if (p >= 0.66 && p < 0.70) return 2;
      return 0;
    }
    default:
      return 0;
  }
}

/**
 * RGB FX channels for the 21 game stickers (reusing existing 3D shader in Cassette3D):
 *   R = specular gloss / reflective / 24K gold foil
 *   G = rainbow holo / mirror / lenticular iridescence
 *   B = emissive phospho / LCD / glitter sparkle
 */
export const GAME_STICKER_FX_CHANNELS = {
  echo: [40, 0, 165],             // lcd
  increvable: [255, 0, 0],        // reflective
  plaisir_coupable: [215, 0, 0],  // gloss
  outsider: [120, 230, 0],        // mirror
  passeport: [40, 110, 120],      // glitch
  immunite_cut: [190, 255, 0],    // holo
  marquee_cameo: [50, 0, 255],    // phospho
  label_art_essai: [110, 200, 0], // lenticular
  cyanotype_auteur: [220, 220, 45], // chrome_holo
  copie_zero: [255, 75, 85],      // gold_foil
  carte_blanche: [225, 255, 255], // holo_glitter
};

/**
 * Traces the exact FX silhouette mask for each of the 21 game stickers.
 * Returns `true` if handled, `false` otherwise.
 */
export function traceGameStickerFxSilhouette(ctx, id) {
  switch (id) {
    case 'ticket_stub':
      traceTicketStubPath(ctx);
      return true;
    case 'premiere_seance':
      traceStar(ctx, 0, 0, 22, 68, 60);
      return true;
    case 'visa_cnc':
      traceBand(ctx, 122, 38, 14);
      return true;
    case 'prime_time':
      traceBand(ctx, 98, 32, 12);
      return true;
    case 'prolongation':
      ctx.beginPath();
      ctx.arc(0, 0, 70, 0, Math.PI * 2);
      return true;
    case 'version_us':
      traceBand(ctx, 116, 32, 12);
      return true;
    case 'seance_privee':
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      return true;
    case 'file_attente':
      ctx.beginPath();
      ctx.arc(0, 0, 70, 0, Math.PI * 2);
      return true;
    case 'ventre_mou':
      ctx.beginPath();
      ctx.arc(0, 0, 67, 0, Math.PI * 2);
      return true;
    case 'sceau_critique':
      ctx.beginPath();
      ctx.arc(0, 0, 69, 0, Math.PI * 2);
      return true;
    case 'frisson':
      traceBand(ctx, 118, 30, 11);
      return true;
    case 'director_cut':
      traceBand(ctx, 124, 28, 10);
      return true;
    case 'echo':
      ctx.beginPath();
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      return true;
    case 'increvable':
      ctx.beginPath();
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      return true;
    case 'plaisir_coupable':
      ctx.beginPath();
      ctx.arc(0, -10, 56, 0, Math.PI * 2);
      return true;
    case 'outsider':
      ctx.save();
      ctx.translate(0, -10);
      traceKnightPath(ctx);
      ctx.restore();
      return true;
    case 'passeport':
      traceBand(ctx, 118, 30, 10);
      return true;
    case 'immunite_cut':
      ctx.beginPath();
      ctx.roundRect(-104, -68, 208, 136, 10);
      return true;
    case 'marquee_cameo':
      traceBand(ctx, 120, 46, 12);
      return true;
    case 'label_art_essai':
      traceBand(ctx, 116, 34, 12);
      return true;
    case 'llama':
      ctx.save();
      ctx.translate(10, 9);
      traceLlamaSilhouette(ctx);
      ctx.restore();
      return true;
    case 'cyanotype_auteur':
      // Chrome holo strictly over the director name area on the right of the cyanotype strip
      ctx.beginPath();
      ctx.roundRect(-50, -10, 156, 36, 6);
      return true;
    case 'copie_zero':
      ctx.rotate(-0.07);
      ctx.beginPath();
      ctx.roundRect(-120, -48, 240, 96, 3);
      return true;
    case 'carte_blanche':
      ctx.rotate(-0.052);
      ctx.beginPath();
      ctx.roundRect(-100, -44, 200, 112, 6);
      return true;
    default:
      return false;
  }
}

/**
 * Draws one of the 21 Fantasy Box-Office game stickers centered at (0, 0).
 * Returns `true` if `stickerId` was drawn, `false` to fall back to legacy cases.
 */
export function drawGameSticker(ctx, stickerId, animState = null, meta = null) {
  const paramName = meta?.name || meta?.paramValue || meta?.param_value || null;

  switch (stickerId) {
    /* -------------------- COMMON (5) -------------------- */
    case 'ticket_stub': {
      // Offscreen punch-out for crisp transparent perforation holes at x=48
      const off = document.createElement('canvas');
      off.width = 320;
      off.height = 240;
      const o = off.getContext('2d');
      o.save();
      o.translate(160, 120);

      traceTicketStubPath(o);
      o.fillStyle = '#F6B6C4';
      o.fill();

      // Subtle paper grain dots
      o.save();
      traceTicketStubPath(o);
      o.clip();
      const rng = createRng(101);
      o.fillStyle = 'rgba(122, 22, 49, 0.06)';
      for (let i = 0; i < 160; i++) {
        o.fillRect(-114 + rng() * 228, -48 + rng() * 96, 2, 2);
      }
      o.restore();

      // Inner ticket frame & typography
      o.strokeStyle = '#7A1631';
      o.lineWidth = 1.6;
      o.beginPath();
      o.roundRect(-100, -36, 138, 72, 3);
      o.stroke();

      o.fillStyle = '#7A1631';
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      o.font = '700 9.5px "DM Sans", sans-serif';
      o.fillText('CINÉMA', -31, -24);
      o.font = '400 44px "Bebas Neue", sans-serif';
      o.fillText('ENTRÉE', -31, 4);
      o.font = '700 7px "DM Sans", sans-serif';
      o.fillText('CONSERVEZ CE TALON', -31, 27);

      o.save();
      o.translate(78, 0);
      o.rotate(-Math.PI / 2);
      o.font = '400 24px "Bebas Neue", sans-serif';
      o.fillText('ADMIS', 0, 0);
      o.restore();

      // Punch perforation holes
      o.globalCompositeOperation = 'destination-out';
      for (let y = -40; y <= 40; y += 8) {
        o.beginPath();
        o.arc(48, y, 1.9, 0, Math.PI * 2);
        o.fill();
      }
      o.restore();

      ctx.drawImage(off, -160, -120);
      return true;
    }

    case 'premiere_seance': {
      traceStar(ctx, 0, 0, 22, 68, 60);
      ctx.fillStyle = '#E0242F';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.fillStyle = '#FFF3E0';
      ctx.beginPath();
      ctx.arc(0, 0, 50, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#E0242F';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 45, 0, Math.PI * 2);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#E0242F';
      ctx.font = '400 9.5px "Michroma", sans-serif';
      ctx.fillText('PREMIÈRE', 0, -18);

      ctx.fillStyle = '#1A0E08';
      ctx.font = '400 34px "Bebas Neue", sans-serif';
      ctx.fillText('SÉANCE', 0, 5);

      ctx.fillStyle = '#E0242F';
      ctx.font = '700 8px "DM Sans", sans-serif';
      ctx.fillText('MERCREDI', 0, 26);

      // Subtle vinyl satin highlight
      ctx.save();
      traceStar(ctx, 0, 0, 22, 68, 60);
      ctx.clip();
      const vGrad = ctx.createLinearGradient(0, -68, 0, 68);
      vGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
      vGrad.addColorStop(0.45, 'rgba(255,255,255,0)');
      vGrad.addColorStop(1, 'rgba(0,0,0,0.10)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(-72, -72, 144, 144);
      ctx.restore();
      return true;
    }

    case 'visa_cnc': {
      // Die-cut white border
      traceBand(ctx, 116, 32, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 16;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Cream body + tricolor stripes (zero CNC logo or number)
      traceBand(ctx, 116, 32, 12);
      ctx.fillStyle = '#F5F2EA';
      ctx.fill();

      ctx.save();
      traceBand(ctx, 116, 32, 12);
      ctx.clip();
      ctx.fillStyle = '#1D4FA0';
      ctx.fillRect(-116, -40, 13, 80);
      ctx.fillStyle = '#E03A3E';
      ctx.fillRect(-90, -40, 13, 80);
      ctx.restore();

      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-77, -32);
      ctx.lineTo(-77, 32);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1D4FA0';
      ctx.font = '700 8.8px "DM Sans", sans-serif';
      ctx.fillText("VISA D'EXPLOITATION", 20, -15);

      ctx.fillStyle = '#141518';
      ctx.font = '400 30px "Bebas Neue", sans-serif';
      ctx.fillText('FILM FRANÇAIS', 20, 9);

      traceBand(ctx, 116, 32, 12);
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 2;
      ctx.stroke();
      return true;
    }

    case 'prime_time': {
      const step = typeof animState === 'number' ? animState : 0;
      const secondAngle = (step / 48) * Math.PI * 2;

      // Shortest cut-corner orange fluo strip of the collection
      traceBand(ctx, 98, 32, 12);
      ctx.fillStyle = '#FF6A1A';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Subtle paper grain clipped to the strip
      ctx.save();
      traceBand(ctx, 98, 32, 12);
      ctx.clip();
      const rng = createRng(2212);
      ctx.fillStyle = 'rgba(26, 14, 8, 0.06)';
      for (let i = 0; i < 65; i++) {
        ctx.fillRect(-98 + rng() * 196, -32 + rng() * 64, 1.5, 1.5);
      }
      ctx.restore();

      // Inner dark outline
      traceBand(ctx, 93, 27, 10);
      ctx.strokeStyle = '#1A0E08';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Clock with missing top-right quarter, centered at (-61, 1)
      ctx.save();
      ctx.translate(-61, 1);

      // 3/4 dial (12 o'clock CCW to 3 o'clock)
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -24);
      ctx.arc(0, 0, 24, -Math.PI / 2, 0, true);
      ctx.closePath();
      ctx.fillStyle = '#FFF3E0';
      ctx.fill();
      ctx.strokeStyle = '#1A0E08';
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Cut-out dashed quarter slice offset to (4, -4)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(4, -4);
      ctx.lineTo(4, -24);
      ctx.arc(4, -4, 20, -Math.PI / 2, 0, false);
      ctx.closePath();
      ctx.strokeStyle = '#1A0E08';
      ctx.lineWidth = 1.7;
      ctx.lineJoin = 'round';
      ctx.setLineDash([3.4, 2.6]);
      ctx.stroke();
      ctx.restore();

      // Clock ticks for hours 3..12
      ctx.strokeStyle = '#1A0E08';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      for (let i = 3; i <= 12; i++) {
        const a = (i * Math.PI) / 6 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 18.5, Math.sin(a) * 18.5);
        ctx.lineTo(Math.cos(a) * 21.5, Math.sin(a) * 21.5);
        ctx.stroke();
      }

      // Animated red sweeping second hand (8s/turn)
      ctx.save();
      ctx.rotate(secondAngle);
      ctx.strokeStyle = '#E0242F';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(0, -17);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#1A0E08';
      ctx.beginPath();
      ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Strip typography
      drawSpacedText(ctx, 'NON-STOP', 27, -4, '400 36px "Bebas Neue", sans-serif', '#1A0E08', 1.2);
      drawSpacedText(ctx, 'SANS ENTRACTE', 27, 16, '700 9px "DM Sans", sans-serif', '#1A0E08', 2.4);
      return true;
    }

    case 'prolongation': {
      ctx.save();
      ctx.rotate(-0.14); // -8 deg
      ctx.fillStyle = '#F2EEE2';
      ctx.beginPath();
      ctx.arc(0, 0, 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Crisp stamp ink (keep text sharp per brief §1)
      const ink = '#2346B0';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 47, 0, Math.PI * 2);
      ctx.stroke();

      drawCurvedArcText(ctx, 'À LA DEMANDE', 54.5, true, '700 10.5px "DM Sans", sans-serif', ink, 0.155);
      drawCurvedArcText(ctx, 'GÉNÉRALE', 54.5, false, '700 10.5px "DM Sans", sans-serif', ink, 0.165);

      ctx.fillStyle = ink;
      ctx.fillRect(-66, -16, 132, 32);

      ctx.fillStyle = '#F2EEE2';
      ctx.font = '400 13px "Michroma", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PROLONGÉ', 0, 1);

      // Light ink grain speckles on the outer ring only (never obscuring text)
      const rng = createRng(204);
      ctx.fillStyle = 'rgba(242, 238, 226, 0.38)';
      for (let i = 0; i < 40; i++) {
        const a = rng() * Math.PI * 2;
        const r = 59 + rng() * 6;
        ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r, 2.2, 2.2);
      }
      ctx.restore();
      return true;
    }

    /* -------------------- UNCOMMON (7) -------------------- */
    case 'seance_privee': {
      // Aubergine & gold vinyl round seal: single armchair under spotlight behind red velvet rope
      ctx.fillStyle = '#33194A';
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = '#E2B65A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 64.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#1D0E2C';
      ctx.beginPath();
      ctx.arc(0, 0, 45, 0, Math.PI * 2);
      ctx.fill();

      // Inner scene clipped to r=45
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 45, 0, Math.PI * 2);
      ctx.clip();

      // Spotlight cone + floor pool
      ctx.fillStyle = 'rgba(255, 233, 176, 0.24)';
      ctx.beginPath();
      ctx.moveTo(-7, -46);
      ctx.lineTo(7, -46);
      ctx.lineTo(34, 40);
      ctx.lineTo(-34, 40);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 233, 176, 0.30)';
      ctx.beginPath();
      ctx.ellipse(0, 31, 30, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Single gold cinema armchair
      ctx.save();
      ctx.translate(0, -3);
      ctx.fillStyle = '#F4C95D';
      ctx.beginPath();
      ctx.moveTo(-14, -23);
      ctx.quadraticCurveTo(-14, -30, -7, -30);
      ctx.lineTo(7, -30);
      ctx.quadraticCurveTo(14, -30, 14, -23);
      ctx.lineTo(14, 8);
      ctx.lineTo(-14, 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFDC86';
      ctx.beginPath();
      ctx.moveTo(-9, -22);
      ctx.quadraticCurveTo(-9, -25, -6, -25);
      ctx.lineTo(6, -25);
      ctx.quadraticCurveTo(9, -25, 9, -22);
      ctx.lineTo(9, 4);
      ctx.lineTo(-9, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#F4C95D';
      ctx.beginPath();
      ctx.roundRect(-15, 4, 30, 13, 4);
      ctx.fill();

      ctx.fillStyle = '#D9A336';
      ctx.beginPath();
      ctx.roundRect(-22, -5, 9, 25, 4);
      ctx.roundRect(13, -5, 9, 25, 4);
      ctx.fill();

      ctx.fillStyle = '#7A5518';
      ctx.fillRect(-18, 20, 4, 9);
      ctx.fillRect(14, 20, 4, 9);
      ctx.restore();
      ctx.restore();

      // Gold inner border
      ctx.strokeStyle = '#E2B65A';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 45, 0, Math.PI * 2);
      ctx.stroke();

      // Red velvet rope (shadow + main cord)
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#7D0F20';
      ctx.lineWidth = 9.5;
      ctx.beginPath();
      ctx.moveTo(-37, 0);
      ctx.bezierCurveTo(-24, 30, 24, 30, 37, 0);
      ctx.stroke();

      ctx.strokeStyle = '#DB2A40';
      ctx.lineWidth = 6.4;
      ctx.beginPath();
      ctx.moveTo(-37, -0.6);
      ctx.bezierCurveTo(-24, 28.6, 24, 28.6, 37, -0.6);
      ctx.stroke();

      // Two gold stanchion posts
      for (const px of [-38, 38]) {
        ctx.save();
        ctx.translate(px, 0);
        ctx.fillStyle = '#A8782A';
        ctx.beginPath();
        ctx.ellipse(0, 35, 10, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E2B65A';
        ctx.fillRect(-2.6, -4, 5.2, 38);
        ctx.fillStyle = '#FFE6A6';
        ctx.fillRect(-2.6, -4, 1.8, 38);
        ctx.fillStyle = '#E2B65A';
        ctx.beginPath();
        ctx.arc(0, -8, 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF3CF';
        ctx.beginPath();
        ctx.arc(-1.6, -9.8, 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      drawCurvedArcText(ctx, 'SÉANCE', 55.5, true, '700 12px "DM Sans", sans-serif', '#F7E3B2', 0.21);
      drawCurvedArcText(ctx, 'PRIVÉE', 55.5, false, '700 12px "DM Sans", sans-serif', '#F7E3B2', 0.21);

      // Soft satin vinyl sheen clipped to r=68
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.clip();
      const spGrad = ctx.createLinearGradient(0, -68, 0, 68);
      spGrad.addColorStop(0, 'rgba(255,255,255,0.18)');
      spGrad.addColorStop(0.45, 'rgba(255,255,255,0)');
      spGrad.addColorStop(1, 'rgba(0,0,0,0.14)');
      ctx.fillStyle = spGrad;
      ctx.fillRect(-70, -70, 140, 140);
      ctx.restore();
      return true;
    }

    case 'file_attente': {
      // Diecut white-bordered turquoise seal: cinema queue wrapping around a ticket booth
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 73, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.fillStyle = '#27A398';
      ctx.beginPath();
      ctx.arc(0, 0, 67, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#12312F';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      const coats = [
        '#E0475B', '#F5C542', '#2C4A8C', '#F2EEE2', '#E9803A',
        '#6B3F8F', '#F2A7B8', '#E0475B', '#2C4A8C', '#F5C542', '#F2EEE2',
      ];
      const skins = ['#F3C9A3', '#8A5A3C', '#E0A878', '#5C3A28'];
      const hairs = ['#3A2418', '#1A1412', '#C9772E', '#2A1D3D'];
      const N = coats.length;

      coats.forEach((coat, i) => {
        const deg = 38 + (i * 284) / (N - 1);
        const hat = i % 4 === 2;
        const tall = [0, 2, -2][i % 3];
        ctx.save();
        ctx.rotate((deg * Math.PI) / 180);
        ctx.translate(0, -38);

        // Shoulders & coat
        ctx.fillStyle = coat;
        ctx.strokeStyle = '#12312F';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-8.2, 1);
        ctx.lineTo(-8.2, -8 - tall);
        ctx.quadraticCurveTo(-8.2, -14 - tall, 0, -14 - tall);
        ctx.quadraticCurveTo(8.2, -14 - tall, 8.2, -8 - tall);
        ctx.lineTo(8.2, 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Head
        ctx.fillStyle = skins[i % 4];
        ctx.beginPath();
        ctx.arc(0, -18.6 - tall, 5.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Hat or hair cap
        if (hat) {
          ctx.strokeStyle = '#12312F';
          ctx.fillStyle = '#12312F';
          ctx.lineWidth = 2.2;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(-7.5, -20 - tall);
          ctx.lineTo(7.5, -20 - tall);
          ctx.stroke();
          ctx.fillRect(-4.5, -24 - tall, 9, 3.8);
          ctx.strokeRect(-4.5, -24 - tall, 9, 3.8);
        } else {
          ctx.fillStyle = hairs[(i + 1) % 4];
          ctx.beginPath();
          ctx.arc(0, -18.8 - tall, 5.6, Math.PI, 0, false);
          ctx.quadraticCurveTo(0, -22 - tall, -5.6, -18.8 - tall);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      });

      // Ticket booth at top (12 o'clock)
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.fillStyle = '#B5702F';
      ctx.strokeStyle = '#12312F';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-14, -58, 28, 22);
      ctx.strokeRect(-14, -58, 28, 22);

      // Arched yellow ticket window
      ctx.fillStyle = '#FFE9A8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-8, -41);
      ctx.lineTo(-8, -47);
      ctx.ellipse(0, -47, 8, 6, 0, Math.PI, 0, false);
      ctx.lineTo(8, -41);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 5 scalloped awning stripes
      for (let i = 0; i < 5; i++) {
        const ax = -17 + i * 6.8;
        ctx.fillStyle = i % 2 ? '#FFFFFF' : '#E0242F';
        ctx.beginPath();
        ctx.moveTo(ax, -61);
        ctx.lineTo(ax + 6.8, -61);
        ctx.lineTo(ax + 6.8, -54);
        ctx.arc(ax + 3.4, -54, 3.4, 0, Math.PI, false);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#12312F';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-17, -61);
      ctx.lineTo(17, -61);
      ctx.lineTo(17, -54);
      for (let i = 4; i >= 0; i--) {
        const cx = -17 + i * 6.8 + 3.4;
        ctx.arc(cx, -54, 3.4, 0, Math.PI, false);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Center cream badge
      ctx.fillStyle = '#FFF3E0';
      ctx.strokeStyle = '#12312F';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 37, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawSpacedText(ctx, 'CE SOIR', 0, -15, '700 7.5px "DM Sans", sans-serif', '#12312F', 2.0);
      drawSpacedText(ctx, 'COMPLET', 0, 3, '400 21.5px "Bebas Neue", sans-serif', '#E0242F', 0.6);

      ctx.strokeStyle = '#12312F';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-20, 18);
      ctx.lineTo(20, 18);
      ctx.stroke();
      return true;
    }

    case 'ventre_mou': {
      // Puffy round belly seal: cropped mariniere, belly button, numberless yellow tape measure
      ctx.fillStyle = '#F4C096';
      ctx.beginPath();
      ctx.arc(0, 0, 67, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 67, 0, Math.PI * 2);
      ctx.clip();

      // Shirt shadow
      ctx.save();
      ctx.translate(0, 5);
      ctx.fillStyle = 'rgba(201, 143, 104, 0.45)';
      ctx.beginPath();
      ctx.moveTo(-70, -70);
      ctx.lineTo(70, -70);
      ctx.lineTo(70, -20);
      ctx.quadraticCurveTo(0, -2, -70, -20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Cream mariniere shirt
      ctx.fillStyle = '#FBF6EA';
      ctx.beginPath();
      ctx.moveTo(-70, -70);
      ctx.lineTo(70, -70);
      ctx.lineTo(70, -20);
      ctx.quadraticCurveTo(0, -2, -70, -20);
      ctx.closePath();
      ctx.fill();

      // 4 curved navy stripes
      ctx.strokeStyle = '#24407A';
      ctx.lineWidth = 5;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-72, -62 + i * 12);
        ctx.quadraticCurveTo(0, -49 + i * 12, 72, -62 + i * 12);
        ctx.stroke();
      }

      // Shirt hem line
      ctx.strokeStyle = '#3B2416';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-70, -20);
      ctx.quadraticCurveTo(0, -2, 70, -20);
      ctx.stroke();

      // Denim waistband at bottom
      ctx.fillStyle = '#35588F';
      ctx.beginPath();
      ctx.moveTo(-70, 44);
      ctx.quadraticCurveTo(0, 62, 70, 44);
      ctx.lineTo(70, 72);
      ctx.lineTo(-70, 72);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#3B2416';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-70, 44);
      ctx.quadraticCurveTo(0, 62, 70, 44);
      ctx.stroke();

      ctx.save();
      ctx.strokeStyle = '#F5C542';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(-70, 49.5);
      ctx.quadraticCurveTo(0, 67.5, 70, 49.5);
      ctx.stroke();
      ctx.restore();

      // Belly button
      ctx.strokeStyle = '#8A4B2A';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, 1.5);
      ctx.quadraticCurveTo(0, 7, 5, 1.5);
      ctx.stroke();

      // Yellow measuring tape (no numbers!)
      ctx.fillStyle = '#FFD43B';
      ctx.strokeStyle = '#3B2416';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-70, 8);
      ctx.quadraticCurveTo(0, 30, 70, 8);
      ctx.lineTo(70, 31);
      ctx.quadraticCurveTo(0, 53, -70, 31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Measuring tape tick marks
      ctx.strokeStyle = '#3B2416';
      ctx.lineWidth = 1.5;
      for (let i = -10; i <= 10; i++) {
        const tx = i * 6.4;
        const yAt = (k) => k + 11 * (1 - (tx / 68) ** 2);
        ctx.beginPath();
        ctx.moveTo(tx, yAt(8));
        ctx.lineTo(tx, yAt(i % 5 === 0 ? 14 : 11.5));
        ctx.stroke();
      }
      ctx.restore();

      // Curved title along the measuring tape
      drawQuadraticCurveText(
        ctx,
        'VENTRE MOU',
        [-68, 21],
        [0, 43],
        [68, 21],
        '400 18.5px "Bebas Neue", sans-serif',
        '#3B2416',
        2.6,
      );

      // Puffy dome relief over the ENTIRE belly circle (not just the measuring tape)
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 67, 0, Math.PI * 2);
      ctx.clip();
      const vmPuffy = ctx.createRadialGradient(-21, -23, 4, 0, 0, 68);
      vmPuffy.addColorStop(0, 'rgba(255,255,255,0.44)');
      vmPuffy.addColorStop(0.42, 'rgba(255,255,255,0)');
      vmPuffy.addColorStop(0.80, 'rgba(0,0,0,0.12)');
      vmPuffy.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = vmPuffy;
      ctx.fillRect(-70, -70, 140, 140);
      ctx.restore();

      // Outer seal outline
      ctx.strokeStyle = '#3B2416';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 67, 0, Math.PI * 2);
      ctx.stroke();
      return true;
    }

    case 'version_us': {
      traceBand(ctx, 116, 32, 12);
      ctx.fillStyle = '#F5F2EA';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.save();
      traceBand(ctx, 116, 32, 12);
      ctx.clip();
      ctx.fillStyle = '#C8102E';
      ctx.fillRect(-116, -40, 232, 14);
      ctx.fillRect(-116, 26, 232, 14);
      ctx.fillStyle = '#1B2A5C';
      ctx.fillRect(-116, -40, 60, 80);

      ctx.fillStyle = '#F5F2EA';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < (r === 1 ? 2 : 3); c++) {
          traceStar(ctx, (r === 1 ? -94 : -102) + c * 16, -16 + r * 16, 5, 5, 2.1);
          ctx.fill();
        }
      }

      const vGrad = ctx.createLinearGradient(0, -32, 0, 32);
      vGrad.addColorStop(0, 'rgba(255,255,255,0.20)');
      vGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
      vGrad.addColorStop(1, 'rgba(0,0,0,0.10)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(-120, -40, 240, 80);
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1B2A5C';
      ctx.font = '400 31px "Bebas Neue", sans-serif';
      ctx.fillText('MADE IN USA', 30, -4);
      ctx.fillStyle = '#C8102E';
      ctx.font = '400 16px "VT323", monospace';
      ctx.fillText('NTSC · IMPORT', 30, 15);

      traceBand(ctx, 116, 32, 12);
      ctx.strokeStyle = '#1B2A5C';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      return true;
    }

    case 'sceau_critique': {
      ctx.fillStyle = '#7A1730';
      ctx.beginPath();
      ctx.arc(0, 0, 61, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI * 2) / 24;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 60, Math.sin(a) * 60, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#F3E6C8';
      ctx.beginPath();
      ctx.arc(0, 0, 47, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7A1730';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 43, 0, Math.PI * 2);
      ctx.stroke();

      drawCurvedArcText(ctx, 'LA PRESSE', 55.5, true, '700 9.5px "DM Sans", sans-serif', '#F3E6C8', 0.16);
      drawCurvedArcText(ctx, 'EST UNANIME', 55.5, false, '700 9.5px "DM Sans", sans-serif', '#F3E6C8', 0.15);

      // Quill pen
      ctx.save();
      ctx.translate(4, -8);
      ctx.fillStyle = '#7A1730';
      ctx.beginPath();
      ctx.moveTo(-20, 14);
      ctx.bezierCurveTo(-12, -2, 4, -20, 24, -28);
      ctx.bezierCurveTo(18, -12, 4, 4, -14, 15);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#F3E6C8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-18, 13);
      ctx.bezierCurveTo(-4, -2, 8, -14, 20, -24);
      ctx.stroke();

      ctx.strokeStyle = '#1A0E08';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-20, 14);
      ctx.lineTo(-26, 22);
      ctx.stroke();
      ctx.restore();

      // 5 gold stars
      ctx.fillStyle = '#C8901A';
      for (let i = -2; i <= 2; i++) {
        traceStar(ctx, i * 11, 28, 5, 5, 2.1);
        ctx.fill();
      }

      // Soft puffy dome specular sheen
      const pGrad = ctx.createRadialGradient(-22, -26, 4, 0, 0, 70);
      pGrad.addColorStop(0, 'rgba(255,255,255,0.42)');
      pGrad.addColorStop(0.42, 'rgba(255,255,255,0)');
      pGrad.addColorStop(0.82, 'rgba(0,0,0,0.12)');
      pGrad.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }

    case 'frisson': {
      const drawShape = () => {
        traceBand(ctx, 114, 26, 10);
        traceFrissonDrip(ctx, -74, 22, 6);
        traceFrissonDrip(ctx, -30, 13, 5);
        traceFrissonDrip(ctx, 28, 28, 7);
        traceFrissonDrip(ctx, 78, 15, 5);
      };

      // White die-cut contour following drips
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 14;
      ctx.lineJoin = 'round';
      drawShape();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Crimson body + blood gradient
      ctx.save();
      drawShape();
      const bGrad = ctx.createLinearGradient(0, -26, 0, 54);
      bGrad.addColorStop(0, '#B0101E');
      bGrad.addColorStop(0.55, '#B0101E');
      bGrad.addColorStop(1, '#5A030B');
      ctx.fillStyle = bGrad;
      ctx.fill();
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#130507';
      ctx.font = '400 31px "Bebas Neue", sans-serif';
      ctx.fillText('ÂMES SENSIBLES', 0, -4);

      ctx.fillStyle = '#F7E6D6';
      ctx.font = '700 8.5px "DM Sans", sans-serif';
      ctx.fillText("S'ABSTENIR", 0, 15);
      return true;
    }

    case 'director_cut': {
      traceBand(ctx, 124, 28, 10);
      ctx.fillStyle = '#D6BC8E';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Subtle kraft paper grain
      ctx.save();
      traceBand(ctx, 124, 28, 10);
      ctx.clip();
      const rng = createRng(309);
      ctx.fillStyle = 'rgba(30, 24, 18, 0.08)';
      for (let i = 0; i < 140; i++) {
        ctx.fillRect(-124 + rng() * 248, -28 + rng() * 56, 2, 1.5);
      }
      ctx.restore();

      traceBand(ctx, 115, 20, 7);
      ctx.strokeStyle = '#1E1812';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Left & right expansion arrows
      ctx.fillStyle = '#1E1812';
      ctx.beginPath();
      ctx.moveTo(-106, 0);
      ctx.lineTo(-95, -8);
      ctx.lineTo(-95, 8);
      ctx.closePath();
      ctx.moveTo(106, 0);
      ctx.lineTo(95, -8);
      ctx.lineTo(95, 8);
      ctx.closePath();
      ctx.fill();

      ctx.font = '400 29px "Bebas Neue", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VERSION LONGUE', 0, 2);

      traceBand(ctx, 124, 28, 10);
      ctx.strokeStyle = '#A88B5C';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      return true;
    }

    case 'echo': {
      const wavePhase = typeof animState === 'number' ? animState : 3;

      ctx.fillStyle = '#1D2A1B';
      ctx.strokeStyle = '#0E150D';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = '#2C3F29';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.shadowColor = 'rgba(168, 240, 122, 0.75)';
      ctx.shadowBlur = 6;
      drawCurvedArcText(ctx, 'BOUCHE-À-OREILLE', 47, true, '400 17px "VT323", monospace', '#A8F07A', 0.145);

      // Pixel lips
      const lipRows = ['.##..##.', '########', '.######.', '..####..'];
      ctx.fillStyle = '#A8F07A';
      lipRows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] !== '.') ctx.fillRect(-49 + rx * 3.4, 7 + ry * 3.4, 3.4, 3.4);
        }
      });

      // 3 sound wave arcs animating sequentially (wavePhase === 3 -> all bright for reducedMotion / full pulse)
      const cx = -20;
      const cy = 14;
      const radii = [9, 17, 25];
      ctx.lineCap = 'round';
      ctx.lineWidth = 3;
      radii.forEach((r, idx) => {
        const active = wavePhase === 3 || wavePhase === idx;
        ctx.strokeStyle = active ? '#A8F07A' : 'rgba(168, 240, 122, 0.22)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI / 4, Math.PI / 4);
        ctx.stroke();
      });

      // Ear outline
      ctx.strokeStyle = '#A8F07A';
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.bezierCurveTo(26, -12, 46, -12, 46, 3);
      ctx.bezierCurveTo(46, 14, 37, 16, 37, 25);
      ctx.bezierCurveTo(37, 33, 29, 33, 27, 28);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(33, 3);
      ctx.bezierCurveTo(33, -3, 40, -3, 40, 4);
      ctx.stroke();
      ctx.restore();
      return true;
    }

    /* -------------------- RARE (4) -------------------- */
    case 'increvable': {
      ctx.fillStyle = '#1E4FA3';
      ctx.beginPath();
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Reflective micro-prism dot matrix
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
      for (let py = -64; py <= 64; py += 9) {
        for (let px = -64; px <= 64; px += 9) {
          ctx.beginPath();
          ctx.arc(px + (py % 18 === 0 ? 0 : 4.5), py, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 60, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 2);
      ctx.stroke();

      drawCurvedArcText(ctx, 'TOUJOURS', 50, true, '400 18px "Bebas Neue", sans-serif', '#FFFFFF', 0.195);
      drawCurvedArcText(ctx, "À L'AFFICHE", 50, false, '400 18px "Bebas Neue", sans-serif', '#FFFFFF', 0.17);

      // Stacked calendar pad + infinity symbol
      ctx.save();
      ctx.translate(2, 4);
      ctx.rotate(-0.105); // -6 deg
      ctx.fillStyle = '#AFC2E6';
      ctx.beginPath();
      ctx.roundRect(-10, -20, 30, 36, 2);
      ctx.fill();
      ctx.fillStyle = '#DCE5F5';
      ctx.beginPath();
      ctx.roundRect(-14, -22, 30, 36, 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-18, -24, 30, 36, 2);
      ctx.fill();
      ctx.fillStyle = '#E0242F';
      ctx.beginPath();
      ctx.roundRect(-18, -24, 30, 9, [2, 2, 0, 0]);
      ctx.fill();
      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.arc(-10, -24, 2, 0, Math.PI * 2);
      ctx.arc(4, -24, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1E4FA3';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.bezierCurveTo(-7, -6, -13, -6, -13, 0);
      ctx.bezierCurveTo(-13, 6, -7, 6, -3, 0);
      ctx.bezierCurveTo(1, -6, 7, -6, 7, 0);
      ctx.bezierCurveTo(7, 6, 1, 6, -3, 0);
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'plaisir_coupable': {
      const cy = -10;
      const drawRibbon = (s) => {
        ctx.fillStyle = '#6B2D8C';
        ctx.beginPath();
        ctx.moveTo(s * -28, 24);
        ctx.lineTo(s * -6, 24);
        ctx.lineTo(s * -18, 76);
        ctx.lineTo(s * -26, 66);
        ctx.lineTo(s * -36, 74);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#F4EEF6';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(s * -17, 24);
        ctx.lineTo(s * -27, 70);
        ctx.stroke();
      };
      drawRibbon(1);
      drawRibbon(-1);

      ctx.fillStyle = '#D6A21E';
      ctx.beginPath();
      ctx.arc(0, cy, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = '#9C7414';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, cy, 50, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#E9B934';
      ctx.beginPath();
      ctx.arc(0, cy, 36, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, cy);
      drawCurvedArcText(ctx, "NAVET D'OR", 43, true, '700 9px "DM Sans", sans-serif', '#5C430B', 0.18);
      drawCurvedArcText(ctx, 'PRIX DU PUBLIC', 43, false, '700 8.5px "DM Sans", sans-serif', '#5C430B', 0.15);

      // Turnip icon
      ctx.translate(0, 4);
      ctx.fillStyle = '#3E8E3E';
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.bezierCurveTo(-6, -22, -16, -26, -14, -32);
      ctx.bezierCurveTo(-6, -31, -2, -24, 0, -14);
      ctx.closePath();
      ctx.moveTo(0, -12);
      ctx.bezierCurveTo(2, -24, 6, -30, 12, -32);
      ctx.bezierCurveTo(14, -25, 8, -18, 1, -12);
      ctx.closePath();
      ctx.moveTo(0, -12);
      ctx.bezierCurveTo(-1, -21, 0, -28, 2, -34);
      ctx.bezierCurveTo(5, -27, 3, -20, 1, -12);
      ctx.closePath();
      ctx.fill();

      const nGrad = ctx.createLinearGradient(0, -14, 0, 26);
      nGrad.addColorStop(0, '#7B2D8E');
      nGrad.addColorStop(0.38, '#9A4BB0');
      nGrad.addColorStop(0.52, '#F4EEF6');
      nGrad.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = nGrad;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.bezierCurveTo(14, -14, 20, -2, 13, 10);
      ctx.bezierCurveTo(9, 15, 4, 18, 0, 26);
      ctx.bezierCurveTo(-4, 18, -9, 15, -13, 10);
      ctx.bezierCurveTo(-20, -2, -14, -14, 0, -14);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#C9B9CF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.lineTo(0, 31);
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'outsider': {
      const cy = -10;
      const drawRibbon = (s) => {
        ctx.fillStyle = '#1E6B47';
        ctx.beginPath();
        ctx.moveTo(s * -28, 24);
        ctx.lineTo(s * -6, 24);
        ctx.lineTo(s * -16, 78);
        ctx.lineTo(s * -25, 68);
        ctx.lineTo(s * -36, 76);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#E9D9A6';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(s * -17, 24);
        ctx.lineTo(s * -26, 72);
        ctx.stroke();
      };
      drawRibbon(1);
      drawRibbon(-1);

      // 36-pleat racing rosette
      const N = 36;
      for (let i = 0; i < N; i++) {
        const a0 = (i * 2 * Math.PI) / N;
        const a1 = ((i + 1) * 2 * Math.PI) / N;
        ctx.fillStyle = i % 2 ? '#1E6B47' : '#2E8E5F';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a0) * 37, cy + Math.sin(a0) * 37);
        ctx.lineTo(Math.cos(a0) * 64, cy + Math.sin(a0) * 64);
        ctx.lineTo(Math.cos(a1) * 64, cy + Math.sin(a1) * 64);
        ctx.lineTo(Math.cos(a1) * 37, cy + Math.sin(a1) * 37);
        ctx.closePath();
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = '#14452E';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, cy, 64, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#141518';
      ctx.strokeStyle = '#E9D9A6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, cy, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mirror knight silhouette
      ctx.save();
      ctx.translate(0, cy);
      traceKnightPath(ctx);
      ctx.fillStyle = '#2A2D35';
      ctx.fill();
      ctx.strokeStyle = '#E9D9A6';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.arc(-2, -12, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Bottom OUTSIDER band
      ctx.save();
      ctx.translate(0, 47);
      traceBand(ctx, 50, 10, 5);
      ctx.fillStyle = '#141518';
      ctx.fill();
      ctx.strokeStyle = '#E9D9A6';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#E9D9A6';
      ctx.font = '400 9.5px "Michroma", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('OUTSIDER', 0, 0.5);
      ctx.restore();
      return true;
    }

    case 'passeport': {
      const glitchPhase = typeof animState === 'number' ? animState : 0;
      const cxOff = glitchPhase === 1 ? -7 : glitchPhase === 2 ? -2 : -2;
      const cyOff = glitchPhase === 1 ? 2 : glitchPhase === 2 ? -1 : 0;
      const mxOff = glitchPhase === 1 ? 6 : glitchPhase === 2 ? 2 : 2;
      const myOff = glitchPhase === 1 ? -2 : glitchPhase === 2 ? 1 : 0;
      const subShiftX = glitchPhase === 1 ? 5 : glitchPhase === 2 ? -4 : 0;

      traceBand(ctx, 118, 30, 10);
      ctx.fillStyle = '#0B0C10';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.save();
      traceBand(ctx, 118, 30, 10);
      ctx.clip();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '400 21px "Michroma", sans-serif';
      ctx.fillStyle = '#00F5D4';
      ctx.fillText('VOSTF', cxOff, -9 + cyOff);
      ctx.fillStyle = '#FF006E';
      ctx.fillText('VOSTF', mxOff, -9 + myOff);
      ctx.fillStyle = '#F2EEE2';
      ctx.fillText('VOSTF', 0, -9);

      // Yellow cinema subtitle (slips during glitch state)
      ctx.font = 'italic 700 11.5px "DM Sans", sans-serif';
      ctx.strokeStyle = '#0B0C10';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.strokeText("— Et toi, tu viens d'où ?", subShiftX, 15);
      ctx.fillStyle = '#FFF27A';
      ctx.fillText("— Et toi, tu viens d'où ?", subShiftX, 15);

      if (glitchPhase === 1 || glitchPhase === 2) {
        ctx.fillStyle = 'rgba(0, 245, 212, 0.35)';
        ctx.fillRect(-120, glitchPhase === 1 ? -16 : 4, 240, 6);
      }

      // CRT scanlines
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      for (let sy = -30; sy <= 30; sy += 4) {
        ctx.fillRect(-120, sy, 240, 1.5);
      }
      ctx.restore();

      traceBand(ctx, 118, 30, 10);
      ctx.strokeStyle = '#F2EEE2';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      return true;
    }

    /* -------------------- EPIC (4) -------------------- */
    case 'immunite_cut': {
      const off = document.createElement('canvas');
      off.width = 320;
      off.height = 240;
      const o = off.getContext('2d');
      o.save();
      o.translate(160, 120);

      o.beginPath();
      o.roundRect(-104, -68, 208, 136, 10);
      o.fillStyle = makeSilverGrad(o, -104, -68, 104, 68);
      o.fill();

      o.fillStyle = '#141518';
      o.fillRect(-82, -44, 164, 22);

      o.textAlign = 'center';
      o.textBaseline = 'middle';
      o.fillStyle = '#E8ECF2';
      o.font = '400 10px "Michroma", sans-serif';
      o.fillText('LAISSEZ-PASSER', 0, -33);

      o.fillStyle = '#1B2230';
      o.font = '400 40px "Bebas Neue", sans-serif';
      o.fillText('ACCÈS', -22, 4);
      o.font = '700 8.5px "DM Sans", sans-serif';
      o.fillText('TOUTES SALLES', -22, 29);
      o.fillText('TOUTES SÉANCES', -22, 43);

      // Holographic star seal
      const sealG = o.createLinearGradient(43, 21, 73, 51);
      sealG.addColorStop(0, '#FF9EBB');
      sealG.addColorStop(0.25, '#FFE885');
      sealG.addColorStop(0.5, '#9CFFCE');
      sealG.addColorStop(0.75, '#9ED8FF');
      sealG.addColorStop(1, '#D4A8FF');
      o.fillStyle = sealG;
      o.beginPath();
      o.arc(58, 36, 15, 0, Math.PI * 2);
      o.fill();
      o.strokeStyle = 'rgba(255,255,255,0.75)';
      o.lineWidth = 1;
      o.beginPath();
      o.arc(58, 36, 9, 0, Math.PI * 2);
      o.stroke();
      o.fillStyle = 'rgba(255,255,255,0.92)';
      traceStar(o, 58, 36, 5, 6, 2.5);
      o.fill();
      o.strokeStyle = '#4B5260';
      o.lineWidth = 1.2;
      o.beginPath();
      o.arc(58, 36, 15, 0, Math.PI * 2);
      o.stroke();

      // Outer border
      o.strokeStyle = '#4B5260';
      o.lineWidth = 2;
      o.beginPath();
      o.roundRect(-104, -68, 208, 136, 10);
      o.stroke();

      // Punch lanyard slot & 16 film sprocket holes
      o.globalCompositeOperation = 'destination-out';
      o.beginPath();
      o.roundRect(-20, -60, 40, 9, 4.5);
      o.fill();
      for (let i = 0; i < 8; i++) {
        const y = -48 + i * 13.7 - 3.5;
        o.beginPath();
        o.roundRect(-96, y, 7, 7, 1.5);
        o.roundRect(89, y, 7, 7, 1.5);
        o.fill();
      }
      o.restore();

      ctx.drawImage(off, -160, -120);
      return true;
    }

    case 'marquee_cameo': {
      const chasePhase = typeof animState === 'number' ? animState : 2;
      const actorName = String(paramName || 'OMAR SY').toUpperCase();

      traceBand(ctx, 120, 46, 12);
      ctx.fillStyle = '#1E1712';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      traceBand(ctx, 114, 40, 10);
      ctx.strokeStyle = '#C9A24A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Perimeter bulbs (chenillard)
      for (let i = 0; i < 17; i++) {
        const bx = -102 + i * 12.75;
        const isLit = chasePhase === 2 || i % 2 === chasePhase;
        for (const by of [-35, 35]) {
          ctx.fillStyle = '#5A4A28';
          ctx.beginPath();
          ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
          ctx.fill();
          if (isLit) {
            ctx.save();
            ctx.shadowColor = '#FFE9A8';
            ctx.shadowBlur = 6;
            ctx.fillStyle = '#FFE9A8';
            ctx.beginPath();
            ctx.arc(bx, by, 3.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFE9A8';
      ctx.font = '400 8px "Michroma", sans-serif';
      ctx.fillText('AVEC', 0, -20);

      // Marquee lightbox
      const lbGrad = ctx.createRadialGradient(0, 3, 4, 0, 3, 106);
      lbGrad.addColorStop(0, '#FFFDF5');
      lbGrad.addColorStop(0.7, '#FFF6DC');
      lbGrad.addColorStop(1, '#F6DFA0');
      ctx.fillStyle = lbGrad;
      ctx.beginPath();
      ctx.roundRect(-102, -12, 204, 30, 2);
      ctx.fill();

      ctx.strokeStyle = '#CFC6AE';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-102, -9);
      ctx.lineTo(102, -9);
      ctx.moveTo(-102, 15);
      ctx.lineTo(102, 15);
      ctx.stroke();

      drawFittedName(ctx, actorName, 0, 4.5, {
        fontPrefix: '400 {sz}px "Bebas Neue", "Oswald", sans-serif',
        baseSize: 30,
        minSize: 22,
        maxW: 192,
        allowInitialFallback: false,
        fillStyle: '#141518',
      });

      traceBand(ctx, 120, 46, 12);
      ctx.strokeStyle = '#C9A24A';
      ctx.lineWidth = 3;
      ctx.stroke();
      return true;
    }

    case 'label_art_essai': {
      const showTrojan = animState === 1;

      traceBand(ctx, 116, 34, 12);
      ctx.fillStyle = '#F3EEDF';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      traceBand(ctx, 108, 26, 9);
      ctx.strokeStyle = '#1A1712';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      traceBand(ctx, 104, 22, 7);
      ctx.lineWidth = 0.6;
      ctx.stroke();

      ctx.fillStyle = '#1A1712';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (!showTrojan) {
        ctx.font = 'italic 400 31px "DM Serif Display", Georgia, serif';
        ctx.fillText('Art et Essai', 0, 1);
      } else {
        ctx.save();
        ctx.translate(-52, -2);
        ctx.scale(0.6, 0.6);
        drawTrojanHorse(ctx);
        ctx.restore();
        ctx.font = 'italic 400 16px "DM Serif Display", Georgia, serif';
        ctx.fillText('Art et Essai', 24, 1);
      }

      // Subtle vertical lenticular micro-ribs
      ctx.save();
      traceBand(ctx, 116, 34, 12);
      ctx.clip();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.065)';
      for (let lx = -116; lx <= 116; lx += 4) {
        ctx.fillRect(lx, -36, 1.3, 72);
      }
      ctx.restore();

      traceBand(ctx, 116, 34, 12);
      ctx.strokeStyle = '#1A1712';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      return true;
    }

    case 'llama': {
      // 2D fallback / thumbnail rendering of Lama Copieur (3D lid uses bespoke velvet flock mesh!)
      ctx.save();
      // Back grey carbon-copy llama (-13, -11)
      ctx.save();
      ctx.translate(-13, -11);
      traceLlamaSilhouette(ctx);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 18;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      traceLlamaSilhouette(ctx);
      ctx.fillStyle = '#4A4D57';
      ctx.fill();
      ctx.restore();

      // Front jet-black velvet llama (+10, +9)
      ctx.save();
      ctx.translate(10, 9);
      traceLlamaSilhouette(ctx);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 18;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.fill();
      traceLlamaSilhouette(ctx);
      ctx.fillStyle = '#0D0E11';
      ctx.fill();
      ctx.restore();

      ctx.restore();
      return true;
    }

    /* -------------------- LEGENDARY (2) -------------------- */
    case 'cyanotype_auteur': {
      const directorName = String(paramName || 'Justine Triet').trim();

      traceBand(ctx, 120, 42, 12);
      ctx.fillStyle = '#EFE9DA';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Deterministic rough-brushed cyanotype emulsion rectangle
      const rng = createRng(20261201);
      ctx.beginPath();
      let first = true;
      const pt = (x, y) => {
        if (first) {
          ctx.moveTo(x, y);
          first = false;
        } else {
          ctx.lineTo(x, y);
        }
      };
      for (let x = -108; x <= 108; x += 9) pt(x, -32 + (rng() - 0.5) * 6);
      for (let y = -24; y <= 24; y += 8) pt(108 + (rng() - 0.5) * 6, y);
      for (let x = 108; x >= -108; x -= 9) pt(x, 32 + (rng() - 0.5) * 6);
      for (let y = 24; y >= -24; y -= 8) pt(-108 + (rng() - 0.5) * 6, y);
      ctx.closePath();

      const cGrad = ctx.createLinearGradient(-108, -32, 108, 32);
      cGrad.addColorStop(0, '#0F2D63');
      cGrad.addColorStop(0.5, '#1B4A93');
      cGrad.addColorStop(1, '#123A78');
      ctx.fillStyle = cGrad;
      ctx.fill();

      // Photogram film reel silhouette on left (offscreen mask punch-out)
      const reelOff = document.createElement('canvas');
      reelOff.width = 64;
      reelOff.height = 64;
      const rctx = reelOff.getContext('2d');
      rctx.translate(32, 32);
      rctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      rctx.beginPath();
      rctx.arc(0, 0, 22, 0, Math.PI * 2);
      rctx.fill();
      rctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        rctx.beginPath();
        rctx.arc(Math.cos(a) * 12, Math.sin(a) * 12, 5.5, 0, Math.PI * 2);
        rctx.fill();
      }
      rctx.beginPath();
      rctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      rctx.fill();
      ctx.drawImage(reelOff, -78 - 32, -32);

      // Film tail
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-62, 15);
      ctx.bezierCurveTo(-50, 24, -46, 30, -38, 30);
      ctx.stroke();

      ctx.fillStyle = '#E8F0FF';
      ctx.font = '700 8px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('UN FILM DE', 28, -15);

      const chromeGrad = makeChromeGrad(ctx, -45, -8, 105, 22);
      drawFittedName(ctx, directorName, 28, 8, {
        fontPrefix: 'italic 400 {sz}px "DM Serif Display", Georgia, serif',
        baseSize: 25,
        minSize: 16,
        maxW: 150,
        allowInitialFallback: true,
        fillStyle: chromeGrad,
      });

      traceBand(ctx, 120, 42, 12);
      ctx.strokeStyle = '#B9B09A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      return true;
    }

    case 'copie_zero': {
      const off = document.createElement('canvas');
      off.width = 320;
      off.height = 240;
      const o = off.getContext('2d');
      o.save();
      o.translate(160, 120);
      o.rotate(-0.07); // -4 deg

      const gold = makeGoldGrad(o, -120, -48, 120, 48);
      o.fillStyle = gold;
      o.beginPath();
      o.roundRect(-120, -48, 240, 96, 3);
      o.fill();

      // 3 dark cinema frames
      for (const fx of [-71, 0, 71]) {
        o.fillStyle = '#2B1F08';
        o.strokeStyle = 'rgba(255, 241, 184, 0.6)';
        o.lineWidth = 1;
        o.beginPath();
        o.roundRect(fx - 31, -26, 62, 52, 3);
        o.fill();
        o.stroke();
      }

      // Punch top & bottom filmstrip sprocket holes
      o.globalCompositeOperation = 'destination-out';
      for (let hx = -112; hx <= 104; hx += 16) {
        o.beginPath();
        o.roundRect(hx, -42, 9, 8, 1.6);
        o.roundRect(hx, 34, 9, 8, 1.6);
        o.fill();
      }
      o.globalCompositeOperation = 'source-over';

      o.strokeStyle = '#5E4209';
      o.lineWidth = 1.5;
      o.beginPath();
      o.roundRect(-120, -48, 240, 96, 3);
      o.stroke();

      o.fillStyle = gold;
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      o.font = '400 9.5px "Michroma", sans-serif';
      o.fillText('COPIE', -71, 1);
      traceStar(o, 0, 0, 5, 17, 7);
      o.fill();
      o.fillText('ZÉRO', 71, 1);
      o.restore();

      ctx.drawImage(off, -160, -120);
      return true;
    }

    /* -------------------- MYTHIC (1) -------------------- */
    case 'carte_blanche': {
      ctx.save();
      ctx.translate(0, 2);
      ctx.rotate(-0.052); // -3 deg

      // Pearlescent slate body
      const pGrad = ctx.createLinearGradient(-100, -10, 100, 66);
      pGrad.addColorStop(0, '#FFF6FB');
      pGrad.addColorStop(0.5, '#F3F7FF');
      pGrad.addColorStop(1, '#F7FFF8');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.roundRect(-100, -10, 200, 76, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Subtle holographic pastel wash + glitter dots clipped inside slate
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-100, -10, 200, 76, 6);
      ctx.clip();
      const wash = makeClapRainbowGrad(ctx);
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = wash;
      ctx.fillRect(-100, -10, 200, 76);
      ctx.globalAlpha = 1;

      const rng = createRng(909);
      const pastel = ['#FFFFFF', '#FFFFFF', '#FFE885', '#9ED8FF', '#FF9EBB', '#9CFFCE'];
      for (let i = 0; i < 64; i++) {
        ctx.fillStyle = pastel[Math.floor(rng() * pastel.length)];
        ctx.beginPath();
        ctx.arc(-96 + rng() * 192, -6 + rng() * 68, 0.8 + rng() * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFFFFF';
      drawSparkle(ctx, -80, 6, 5);
      drawSparkle(ctx, 70, 56, 4);
      drawSparkle(ctx, 88, 8, 5.5);
      drawSparkle(ctx, -30, 58, 4);
      ctx.restore();

      ctx.strokeStyle = '#2A2D35';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-100, -10, 200, 76, 6);
      ctx.stroke();

      ctx.fillStyle = '#2A2D35';
      ctx.font = '400 12px "Michroma", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CARTE BLANCHE', 0, 6);

      // Empty clapperboard fields
      const drawField = (fx, fy, label) => {
        ctx.fillStyle = '#6B6E76';
        ctx.font = '700 7.5px "DM Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, fx, fy);
        ctx.strokeStyle = '#9AA0AA';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(fx + 30, fy + 4);
        ctx.lineTo(fx + 84, fy + 4);
        ctx.stroke();
      };
      drawField(-90, 28, 'RÉAL.');
      drawField(6, 28, 'PROD.');
      drawField(-90, 50, 'SCÈNE');
      drawField(6, 50, 'PRISE');

      // Continuous user-space rainbow clap bars (brief §1: never color stripes individually!)
      const drawClapBar = (by, bh) => {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-100, by, 200, bh, 3);
        ctx.fillStyle = '#141518';
        ctx.fill();
        ctx.clip();
        ctx.fillStyle = makeClapRainbowGrad(ctx);
        for (let i = 0; i < 8; i++) {
          const sx = -100 + i * 25 + 4;
          ctx.beginPath();
          ctx.moveTo(sx, by + bh);
          ctx.lineTo(sx + 12, by);
          ctx.lineTo(sx + 24, by);
          ctx.lineTo(sx + 12, by + bh);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };

      drawClapBar(-24, 14);
      ctx.save();
      ctx.translate(-100, -26);
      ctx.rotate(-0.122); // -7 deg hinged open
      ctx.translate(100, 26);
      drawClapBar(-46, 20);
      ctx.restore();

      // Hinge rivet
      ctx.fillStyle = '#C9CED6';
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-95, -25, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      return true;
    }

    default:
      return false;
  }
}

/* ============================================================================
 * BESPOKE 3D VELVET ASSET BUILDER: `llama` — Lama copieur (brief stickers §2)
 *   - Albedo: back grey copy (-13,-11) #4A4D57 + white 18px border,
 *             front black llama (+10,+9) #0D0E11 + white 18px border separating them.
 *   - RGB Mask:
 *       R = interior of front black velvet llama
 *       G = 0 (unused, replaces og gold)
 *       B = interior of back grey carbon-copy velvet llama (strictly outside front llama & its white border)
 * ============================================================================ */
export function createLlamaVelvet3DAssets() {
  const W = 512;
  const H = 384;
  const S = 1.6;

  // 1. Albedo canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');
  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(S, S);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  // Back grey carbon-copy llama (-13, -11)
  ctx.save();
  ctx.translate(-13, -11);
  traceLlamaSilhouette(ctx);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 18;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  traceLlamaSilhouette(ctx);
  ctx.fillStyle = '#4A4D57';
  ctx.fill();
  ctx.restore();

  // Front jet-black velvet llama (+10, +9)
  ctx.save();
  ctx.translate(10, 9);
  traceLlamaSilhouette(ctx);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 18;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.fill();
  traceLlamaSilhouette(ctx);
  ctx.fillStyle = '#0D0E11';
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // 2. Front llama interior mask (R) & full front silhouette + white contour occlusion mask
  const frontInnerCanvas = document.createElement('canvas');
  frontInnerCanvas.width = W;
  frontInnerCanvas.height = H;
  const fiCtx = frontInnerCanvas.getContext('2d');
  fiCtx.save();
  fiCtx.translate(W * 0.5, H * 0.5);
  fiCtx.scale(S, S);
  fiCtx.translate(10, 9);
  traceLlamaSilhouette(fiCtx);
  fiCtx.fillStyle = '#FFFFFF';
  fiCtx.fill();
  fiCtx.restore();

  const frontFullCanvas = document.createElement('canvas');
  frontFullCanvas.width = W;
  frontFullCanvas.height = H;
  const ffCtx = frontFullCanvas.getContext('2d');
  ffCtx.save();
  ffCtx.translate(W * 0.5, H * 0.5);
  ffCtx.scale(S, S);
  ffCtx.translate(10, 9);
  traceLlamaSilhouette(ffCtx);
  ffCtx.fillStyle = '#FFFFFF';
  ffCtx.strokeStyle = '#FFFFFF';
  ffCtx.lineWidth = 18;
  ffCtx.lineJoin = 'round';
  ffCtx.lineCap = 'round';
  ffCtx.stroke();
  ffCtx.fill();
  ffCtx.restore();

  // 3. Back grey llama interior mask (B)
  const backInnerCanvas = document.createElement('canvas');
  backInnerCanvas.width = W;
  backInnerCanvas.height = H;
  const biCtx = backInnerCanvas.getContext('2d');
  biCtx.save();
  biCtx.translate(W * 0.5, H * 0.5);
  biCtx.scale(S, S);
  biCtx.translate(-13, -11);
  traceLlamaSilhouette(biCtx);
  biCtx.fillStyle = '#FFFFFF';
  biCtx.fill();
  biCtx.restore();

  const fIn = fiCtx.getImageData(0, 0, W, H).data;
  const fFull = ffCtx.getImageData(0, 0, W, H).data;
  const bIn = biCtx.getImageData(0, 0, W, H).data;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const kctx = maskCanvas.getContext('2d');
  const maskImg = kctx.createImageData(W, H);
  const md = maskImg.data;
  for (let i = 0; i < W * H; i++) {
    const rVal = fIn[i * 4 + 3] / 255;
    const occl = fFull[i * 4 + 3] / 255;
    const bVal = (bIn[i * 4 + 3] / 255) * (1 - occl); // strictly visible grey velvet behind front border
    md[i * 4] = Math.round(rVal * 255);
    md[i * 4 + 1] = 0; // G unused
    md[i * 4 + 2] = Math.round(bVal * 255);
    md[i * 4 + 3] = 255;
  }
  kctx.putImageData(maskImg, 0, 0);

  const mapTex = new THREE.CanvasTexture(colorCanvas);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  mapTex.anisotropy = 8;
  mapTex.needsUpdate = true;

  const maskTex = new THREE.CanvasTexture(maskCanvas);
  maskTex.colorSpace = THREE.NoColorSpace;
  maskTex.minFilter = THREE.LinearFilter;
  maskTex.magFilter = THREE.LinearFilter;
  maskTex.anisotropy = 4;
  maskTex.needsUpdate = true;

  return { map: mapTex, maskMap: maskTex, width: W, height: H };
}

/* ============================================================================
 * TAMPONS & STATUTS DU FILM SUR LE COUVERCLE (brief stickers §5 & cassette §7)
 * ============================================================================ */

/**
 * DERNIÈRE SÉANCE stamp (`STAMP_ART.derniere_seance`, brief stickers §5):
 * Cream programming card tilted -7°, purple #5B2D8E ink, italic "Fin" circle,
 * "DERNIÈRE / SÉANCE" in Michroma, French date in VT323.
 * Replaces `drawErasedStamp` at `ERASED_STAMP_POS`.
 */
export function drawDerniereSeanceStamp(ctx, dateLabel = '') {
  const INK = '#5B2D8E';
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;

  // Cream programming card (-124, -54, 248, 108, rx 6) scaled 1.38x to read clearly on 768x1152 lid
  ctx.scale(1.38, 1.38);
  ctx.fillStyle = '#F2EEE2';
  ctx.beginPath();
  ctx.roundRect(-124, -54, 248, 108, 6);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = 'rgba(20, 21, 24, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Purple double border
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-114, -44, 228, 88, 5);
  ctx.stroke();

  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-107, -37, 214, 74, 3);
  ctx.stroke();

  // "Fin" circle on the left
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(-70, 0, 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 400 27px "DM Serif Display", Georgia, serif';
  ctx.fillText('Fin', -70, 1);

  // "DERNIÈRE / SÉANCE" + rule + French date
  ctx.font = '400 13.5px "Michroma", sans-serif';
  ctx.fillText('DERNIÈRE', 32, -21);
  ctx.fillText('SÉANCE', 32, -3);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-30, 10);
  ctx.lineTo(94, 10);
  ctx.stroke();

  ctx.font = '400 26px "VT323", monospace';
  ctx.fillText(dateLabel || 'ARCHIVÉ', 32, 26);

  ctx.restore();
}

/**
 * Permanent orange videoclub price tag placed on any case pulled before the film's official release date.
 * Stays on the case after release as a collector marker; if the release date shifts, its date simply updates.
 * Placed top-right around (539, 120) tilted +4° (or shifted left if top_right is occupied by a sticker).
 */
export function drawUpcomingPriceTag(ctx, releaseLabel = 'MER. 9 DÉC.') {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  // Classic notched price-gun sticker
  ctx.fillStyle = '#FF8C1A';
  ctx.beginPath();
  ctx.roundRect(-112, -46, 224, 92, 10);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.strokeStyle = '#141518';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Inner top micro-label
  ctx.fillStyle = '#141518';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 13px "DM Sans", sans-serif';
  ctx.fillText('EN SALLE', 0, -23);

  ctx.font = '400 42px "VT323", monospace';
  ctx.fillText(String(releaseLabel || 'BIENTÔT').toUpperCase(), 0, 14);
  ctx.restore();
}
