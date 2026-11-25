/**
 * MemeMasters — reference Canvas2D drawing for themed pack art (v1 · 2026-11-23).
 *
 * Pure functions: they only need a 2D context and a skin from packThemes.js (PACK_THEMES[code]
 * or resolvePackSkin()). Port them into CassetteTextures.js as createBoosterLidTexture /
 * createBoosterFrontPlateTexture; the output is meant to match design/packs/planche-packs.html.
 *
 * Canvas sizes match the 3D planes they are mapped on, so nothing gets stretched:
 *   lid art   PlaneGeometry(CADDY_W - 0.22, CADDY_D * 0.56) = 2.73 x 1.27  -> 1024 x 475
 *   front     PlaneGeometry(CADDY_W - 0.28, baseH - 0.22)   = 2.67 x 0.82  -> 1024 x 314
 * Fonts must be loaded before drawing: "Michroma" 400 and "DM Sans" 700.
 */

export const LID_SIZE = { w: 1024, h: 475 };
export const PLATE_SIZE = { w: 1024, h: 314 };

const ANGLE = -0.22; // same as PACK_STRIPE_ANGLE
const BAND_H = 36; // each of the 3 bands
const BLOCK_H = BAND_H * 3;
const SPAN = 760; // half-length of the bands in the rotated frame (covers the canvas)

/* ---------- small helpers ---------- */

// Deterministic 0..1 noise so every render of a pack is identical.
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function setFont(ctx, weight, size, family) {
  ctx.font = `${weight} ${size}px "${family}"`;
}

// Writes text, shrinking the font until it fits maxW.
function fitText(ctx, text, x, y, { weight = 400, size, family, maxW, spacing = 0 }) {
  let s = size;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  setFont(ctx, weight, s, family);
  while (s > 8 && ctx.measureText(text).width > maxW) {
    s -= 2;
    setFont(ctx, weight, s, family);
  }
  ctx.fillText(text, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function fillBackground(ctx, skin, w, h) {
  if (skin.bodyGradient) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, skin.bodyGradient[0]);
    g.addColorStop(0.5, skin.bodyGradient[1]);
    g.addColorStop(1, skin.bodyGradient[2]);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = skin.body;
  }
  ctx.fillRect(0, 0, w, h);
}

/* ---------- motifs: tone-on-tone background, drawn before the bands ---------- */

function paw(ctx, x, y, s, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.ellipse(0, 6, 9, 7.5, 0, 0, Math.PI * 2);
  [[-9.5, -4], [-3.6, -10], [3.6, -10], [9.5, -4]].forEach(([tx, ty]) => {
    ctx.moveTo(tx + 3.8, ty);
    ctx.arc(tx, ty, 3.8, 0, Math.PI * 2);
  });
  ctx.fill();
  ctx.restore();
}

export function drawMotif(ctx, skin, w, h) {
  if (!skin.motif) return;
  ctx.save();
  ctx.fillStyle = skin.motifInk;
  ctx.strokeStyle = skin.motifInk;

  switch (skin.motif) {
    case 'halftone': {
      // Ben-Day dots, biggest around a focus point above the bands on the right.
      const fx = w * 0.8, fy = h * 0.32, reach = w * 0.42, step = 18;
      for (let row = 0, y = 9; y < h + step; y += step, row++) {
        for (let x = row % 2 ? step / 2 : 0; x < w + step; x += step) {
          const t = 1 - Math.hypot(x - fx, y - fy) / reach;
          if (t <= 0.04) continue;
          ctx.beginPath();
          ctx.arc(x, y, 1 + 6 * t, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'scanlines': {
      for (let y = 0; y < h; y += 5) ctx.fillRect(0, y, w, 2);
      break;
    }
    case 'lanes': {
      // Running-track bend in the lower right.
      ctx.lineWidth = 3;
      for (let r = 200; r < 900; r += 46) {
        ctx.beginPath();
        ctx.arc(w + 80, h + 140, r, Math.PI, Math.PI * 1.5);
        ctx.stroke();
      }
      break;
    }
    case 'grid': {
      // Graph paper: thin 22 px cells, thicker line every 5 cells.
      for (let i = 0, x = 0; x <= w; x += 22, i++) {
        ctx.lineWidth = i % 5 === 0 ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); ctx.stroke();
      }
      for (let i = 0, y = 0; y <= h; y += 22, i++) {
        ctx.lineWidth = i % 5 === 0 ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); ctx.stroke();
      }
      break;
    }
    case 'paws': {
      for (let i = 0; i < 22; i++) {
        const x = 30 + hash(i) * (w - 60);
        const y = 30 + hash(i + 50) * (h - 60);
        paw(ctx, x, y, 1.2 + hash(i + 99) * 0.9, (hash(i + 7) - 0.5) * 1.4);
      }
      break;
    }
    case 'grooves': {
      // Vinyl record peeking from the top right.
      ctx.lineWidth = 1.6;
      const cx = w * 0.88, cy = h * 0.22;
      for (let r = 34; r < 560; r += 6) {
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'pegboard': {
      for (let y = 17; y < h; y += 34) {
        for (let x = 17; x < w; x += 34) {
          ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      break;
    }
    case 'gingham': {
      // Vichy tablecloth: translucent stripes both ways, darker where they cross.
      const step = 26;
      for (let x = 0; x < w; x += step) ctx.fillRect(x, 0, step / 2, h);
      for (let y = 0; y < h; y += step) ctx.fillRect(0, y, w, step / 2);
      break;
    }
    case 'ruled': {
      // Index card: ruled lines + red margin.
      ctx.lineWidth = 2;
      for (let y = 60; y < h; y += 28) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(229, 72, 77, 0.38)';
      ctx.beginPath(); ctx.moveTo(64, 0); ctx.lineTo(64, h); ctx.stroke();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

/* ---------- band profiles: the 3 diagonal bands, drawn in the rotated frame ---------- */

// Band k spans y = -BLOCK_H/2 + k*BAND_H .. +BAND_H in the rotated frame.
const bandTop = (k) => -BLOCK_H / 2 + k * BAND_H;

// Fills the 3 bands between 4 parallel edges that share the same offset(x).
function fillParallel(ctx, colors, offset, step) {
  const x0 = Math.floor(-SPAN / step) * step;
  const edge = (yBase) => {
    const pts = [];
    for (let x = x0; x <= SPAN + step; x += step) pts.push([x, yBase + offset(x)]);
    return pts;
  };
  for (let k = 0; k < 3; k++) {
    const top = edge(bandTop(k));
    const bot = edge(bandTop(k) + BAND_H).reverse();
    ctx.beginPath();
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    bot.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fillStyle = colors[k];
    // a hair of overlap so no seam shows between bands
    ctx.strokeStyle = colors[k];
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
  }
}

function straight(ctx, c) {
  c.forEach((col, k) => {
    ctx.fillStyle = col;
    ctx.fillRect(-SPAN, bandTop(k), SPAN * 2, BAND_H + (k < 2 ? 0.5 : 0));
  });
}

function zigzag(ctx, c) {
  const P = 44, A = 9;
  fillParallel(ctx, c, (x) => {
    const u = (((x / P) % 1) + 1) % 1;
    return A * (4 * Math.abs(u - 0.5) - 1);
  }, P / 2);
}

function wave(ctx, c) {
  fillParallel(ctx, c, (x) => 10 * Math.sin((x / 150) * Math.PI * 2), 6);
}

function dash(ctx, c) {
  // Each band starts as short forward-leaning dashes on the left that lengthen, then runs solid.
  const skew = 22;
  c.forEach((col, k) => {
    const y0 = bandTop(k), y1 = y0 + BAND_H;
    ctx.fillStyle = col;
    let x = -SPAN + k * 30, len = 16, gap = 26;
    while (x < -120 + k * 40) {
      ctx.beginPath();
      ctx.moveTo(x + skew, y0); ctx.lineTo(x + len + skew, y0);
      ctx.lineTo(x + len, y1); ctx.lineTo(x, y1);
      ctx.closePath(); ctx.fill();
      x += len + gap; len *= 1.55; gap *= 0.78;
    }
    ctx.beginPath();
    ctx.moveTo(x + skew, y0); ctx.lineTo(SPAN, y0); ctx.lineTo(SPAN, y1); ctx.lineTo(x, y1);
    ctx.closePath(); ctx.fill();
  });
}

function tiger(ctx, c) {
  // Pelt: bands 1-2 are one amber field crossed by tapered black stripes, band 3 is sand.
  // Here stripes[1] is the stripe ink, not a band of its own.
  const top = bandTop(0), seam = bandTop(2);
  ctx.fillStyle = c[0];
  ctx.fillRect(-SPAN, top, SPAN * 2, seam - top + 0.5);
  ctx.fillStyle = c[2];
  ctx.fillRect(-SPAN, seam, SPAN * 2, BAND_H);

  // Tapered stroke from a base (wide) to a tip, bent sideways by `bend`.
  const blade = (bx, by, tx, ty, w, bend) => {
    const mx = (bx + tx) / 2 + bend, my = (by + ty) / 2;
    ctx.beginPath();
    ctx.moveTo(bx - w / 2, by);
    ctx.quadraticCurveTo(mx - w / 3, my, tx, ty);
    ctx.quadraticCurveTo(mx + w / 3, my, bx + w / 2, by);
    ctx.closePath();
    ctx.fill();
  };
  // Floating stripe, pointed at both ends.
  const lens = (ax, ay, bx2, by2, w) => {
    const mx = (ax + bx2) / 2, my = (ay + by2) / 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(mx - w, my, bx2, by2);
    ctx.quadraticCurveTo(mx + w, my, ax, ay);
    ctx.closePath();
    ctx.fill();
  };

  ctx.fillStyle = c[1];
  const field = seam - top;
  for (let i = 0; i < 34; i++) {
    const x = -SPAN + 20 + i * 46 + (hash(i) - 0.5) * 16;
    const len = field * (0.45 + hash(i + 3) * 0.35);
    const w = 14 + hash(i + 7) * 10;
    if (i % 3 === 0) blade(x, top, x + 12, top + len, w, 6); // from the top edge
    else if (i % 3 === 1) blade(x, seam, x - 10, seam - len, w, -6); // up from the sand seam
    else lens(x - 6, top + field * 0.26, x + 10, top + field * 0.8, w * 0.7); // floating
  }
  // Seam line between pelt and sand.
  ctx.fillRect(-SPAN, seam - 1.5, SPAN * 2, 3);
}

function eq(ctx, c) {
  // Equaliser: bars grow up from the block bottom; colour by level (bottom band = low).
  const bar = 20, gap = 6, seg = 7, segGap = 2;
  const yBottom = BLOCK_H / 2;
  for (let i = 0, x = -SPAN; x < SPAN; x += bar + gap, i++) {
    const v = Math.min(1, Math.abs(Math.sin(i * 0.55) * 0.62 + Math.sin(i * 1.7 + 1) * 0.38));
    const hgt = BLOCK_H * (0.24 + 0.76 * v);
    for (let y = yBottom; y - seg >= yBottom - hgt - 0.1; y -= seg + segGap) {
      const level = (yBottom - y) / BAND_H; // 0..3 from the bottom
      ctx.fillStyle = c[2 - Math.min(2, Math.floor(level))];
      ctx.fillRect(x, y - seg, bar, seg);
    }
    // peak-hold LED
    ctx.fillStyle = c[0];
    ctx.fillRect(x, yBottom - hgt - 12, bar, 4);
  }
}

function hazard(ctx, c) {
  straight(ctx, c);
  // Caution-tape hatching inside the middle band.
  const y0 = bandTop(1), y1 = y0 + BAND_H;
  ctx.save();
  ctx.beginPath(); ctx.rect(-SPAN, y0, SPAN * 2, BAND_H); ctx.clip();
  ctx.fillStyle = c[0];
  for (let x = -SPAN - 40; x < SPAN + 40; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, y0); ctx.lineTo(x + 15, y0);
    ctx.lineTo(x + 15 - BAND_H, y1); ctx.lineTo(x - BAND_H, y1);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Ruler ticks along the bottom edge of the last band.
  const yb = bandTop(2) + BAND_H;
  ctx.fillStyle = c[1];
  for (let i = 0, x = -SPAN; x < SPAN; x += 10, i++) {
    const len = i % 10 === 0 ? 18 : i % 5 === 0 ? 12 : 6;
    ctx.fillRect(x, yb - len - 3, 2, len);
  }
}

function film(ctx, c, holeColor) {
  straight(ctx, c);
  // Sprocket holes along both edges of the last band.
  const y0 = bandTop(2);
  ctx.fillStyle = holeColor;
  for (let x = -SPAN; x < SPAN; x += 22) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y0 + 5, 11, 8, 2);
      ctx.roundRect(x, y0 + BAND_H - 13, 11, 8, 2);
    } else {
      ctx.rect(x, y0 + 5, 11, 8);
      ctx.rect(x, y0 + BAND_H - 13, 11, 8);
    }
    ctx.fill();
  }
}

// Sauce drips hanging from the last band, straight down in canvas space (gravity), glossy bulb.
function drips(ctx, color, cx, cy, w, h) {
  const cos = Math.cos(ANGLE), sin = Math.sin(ANGLE);
  const yb = BLOCK_H / 2 - 1; // bottom edge of the last band, rotated frame
  ctx.fillStyle = color;
  for (let i = 0, x = -SPAN; x < SPAN; i++) {
    x += 36 + hash(i + 401) * 56;
    const px = cx + x * cos - yb * sin;
    const py = cy + x * sin + yb * cos;
    if (px < -20 || px > w + 20 || py > h + 20) continue;
    const dw = 17 + hash(i + 409) * 11;
    const len = 4 + hash(i + 419) ** 1.6 * 44;
    const top = py - dw * 0.6;
    ctx.beginPath();
    ctx.moveTo(px - dw / 2 - 5, top);
    ctx.quadraticCurveTo(px - dw / 2, top + 1, px - dw / 2, top + 9);
    ctx.lineTo(px - dw / 2, py + len);
    ctx.arc(px, py + len, dw / 2, Math.PI, 0, true);
    ctx.lineTo(px + dw / 2, top + 9);
    ctx.quadraticCurveTo(px + dw / 2, top + 1, px + dw / 2 + 5, top);
    ctx.closePath();
    ctx.fill();
    if (len > 18) {
      ctx.beginPath();
      ctx.arc(px, py + len + 1, dw * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.ellipse(px - dw * 0.2, py + len - dw * 0.12, dw * 0.14, dw * 0.24, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

// 8-bit staircase: drawn in canvas space on an 18 px pixel grid, a few stray pixels on the outer edges.
function pixel(ctx, c, cx, cy, w, h) {
  const cell = 18;
  const cos = Math.cos(ANGLE), sin = Math.sin(ANGLE);
  for (let y = 0, row = 0; y < h; y += cell, row++) {
    for (let x = 0, col = 0; x < w; x += cell, col++) {
      const dx = x + cell / 2 - cx, dy = y + cell / 2 - cy;
      const yr = -dx * sin + dy * cos; // inverse rotation
      let k = Math.floor((yr + BLOCK_H / 2) / BAND_H);
      if (k < 0 || k > 2) {
        const out = yr < 0 ? -BLOCK_H / 2 - yr : yr - BLOCK_H / 2; // distance outside the block
        if (out > cell * 0.9 || hash(row * 131 + col) > 0.16) continue;
        k = yr < 0 ? 0 : 2;
      }
      ctx.fillStyle = c[k];
      ctx.fillRect(x, y, cell, cell);
    }
  }
}

export function drawBands(ctx, skin, cx, cy, w, h) {
  const c = skin.stripes;
  if (skin.profile === 'pixel') {
    pixel(ctx, c, cx, cy, w, h);
    return;
  }
  if (skin.profile === 'drip') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ANGLE);
    straight(ctx, c);
    ctx.restore();
    drips(ctx, c[2], cx, cy, w, h);
    return;
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ANGLE);
  switch (skin.profile) {
    case 'zigzag': zigzag(ctx, c); break;
    case 'wave': wave(ctx, c); break;
    case 'dash': dash(ctx, c); break;
    case 'tiger': tiger(ctx, c); break;
    case 'eq': eq(ctx, c); break;
    case 'hazard': hazard(ctx, c); break;
    case 'film': film(ctx, c, skin.body); break;
    default: straight(ctx, c);
  }
  ctx.restore();
}

/* ---------- the two textures ---------- */

/** Lid art, 1024 x 475. */
export function drawLid(ctx, skin) {
  const { w, h } = LID_SIZE;
  const t = skin.text;
  fillBackground(ctx, skin, w, h);
  drawMotif(ctx, skin, w, h);
  drawBands(ctx, skin, 512, 330, w, h);

  ctx.textBaseline = 'top';
  ctx.fillStyle = skin.inkSub;
  ctx.textAlign = 'left';
  fitText(ctx, t.code, 40, 38, { size: 22, family: 'Michroma', maxW: 560 });
  ctx.textAlign = 'right';
  fitText(ctx, t.corner, 984, 38, { size: 22, family: 'Michroma', maxW: 360 });

  ctx.fillStyle = skin.inkMain;
  ctx.textAlign = 'left';
  fitText(ctx, t.title, 36, 74, { size: 92, family: 'Michroma', maxW: 948 });

  ctx.fillStyle = skin.inkSub;
  fitText(ctx, t.tagline, 40, 186, { weight: 700, size: 24, family: 'DM Sans', maxW: 600, spacing: 1 });

  ctx.strokeStyle = skin.inkSub;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);
}

/** Front plate, 1024 x 314. */
export function drawFrontPlate(ctx, skin) {
  const { w, h } = PLATE_SIZE;
  const t = skin.text;
  fillBackground(ctx, skin, w, h);
  drawMotif(ctx, skin, w, h);

  ctx.strokeStyle = skin.accent;
  ctx.lineWidth = 7;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  ctx.fillStyle = skin.inkMain;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitText(ctx, t.plateTitle, 512, 114, { size: 54, family: 'Michroma', maxW: 900 });

  ctx.fillStyle = skin.accent;
  ctx.fillRect(120, 192, 784, 52);
  ctx.fillStyle = skin.plateBandInk;
  fitText(ctx, `PRESS LATCH TO OPEN · ${t.jp}`, 512, 219, { weight: 700, size: 22, family: 'DM Sans', maxW: 750, spacing: 1 });
}
