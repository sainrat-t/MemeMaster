/**
 * High-DPI Procedural Canvas Textures for MemeMasters 3D Hardware:
 *  - createCaseStickerOverlayTexture: Collector, seasonal & retro stickers pasted ON the outer 3D Jewel Case
 *    (in safe zones with random jitter/rotation; ZERO redundant "FOIL CASE" text stickers — the 3D material speaks for itself!)
 *  - createFrontPosterTexture: Piste D full 2:3 movie poster on the front face of the inner mini-cassette
 *  - createFrontPosterFooterTexture: Piste D compact genre ticks + country oval + rarity name footer on the front face
 *  - createFrontLabelTexture: Authentic 90s handwritten paper label on the back (mechanical) face of the inner mini-cassette
 *  - createShellFooterTexture: Rarity stamp on the back (mechanical) face of the inner mini-cassette bottom
 *  - createSpineTexture: J-card spine visible through the clear left side of the jewel case
 *  - createBackJCardTexture: Piste D full film sheet J-card verso (no poster, tagline, 6 rows, LCD, VHS tech band)
 *  - createBoosterLidTexture & createBoosterFrontPlateTexture: 5-Pack Booster Caddy art
 */

import * as THREE from 'three';
import { RARITIES, THEMES, HOLO_META, STICKER_CATALOG, STICKER_SAFE_ZONES, getContrastInk } from '../catalog.js';
import { PACK_STRIPE_ANGLE, resolvePackSkin } from '../boosterSkin.js';
import {
  formatCountryNameFr,
  formatDirectorsFull,
  formatDirectorsShort,
  formatFilmRuntime,
  formatFrenchInt,
  formatFrenchReleaseTag,
  formatFrenchStampDate,
  formatLanguageNameFr,
  formatOriginalLanguage,
  formatSpineDayMonth,
  hasPreReleaseTag,
  hasSubBadgerPromo,
  normalizeVisa,
  resolveEffectiveReleaseDate,
  resolveFilmGenres,
  resolveTmdbPosterUrl,
} from '../cinemaMeta.js';
import {
  GAME_ANIMATED_STICKER_IDS,
  GAME_BESPOKE_3D_STICKER_IDS,
  GAME_STICKER_FX_CHANNELS,
  computeGameAnimatedStickerState,
  createLlamaVelvet3DAssets,
  drawDerniereSeanceStamp,
  drawGameSticker,
  drawUpcomingPriceTag,
  traceGameStickerFxSilhouette,
} from './GameStickerArt.js';

import { dessinerLogo, TONS_LOGO } from '../../components/cabine/traceSubBadger';

export { createLlamaVelvet3DAssets };

function configureTexture(canvas, isSRGB = true) {
  const tex = new THREE.CanvasTexture(canvas);
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const CANVAS_FONT_SPECS = [
  '400 66px "Permanent Marker"',
  '400 24px "Michroma"',
  '400 32px "VT323"',
  '700 32px "DM Sans"',
  '400 30px "Bebas Neue"',
  'italic 400 25px "DM Serif Display"',
  'italic 700 27px "Playfair Display"',
];

let _canvasFontsReady = false;
let _canvasFontsPromise = null;

function areCanvasFontsLoaded() {
  if (_canvasFontsReady) return true;
  if (typeof document === 'undefined' || !document.fonts || typeof document.fonts.check !== 'function') {
    return true;
  }
  const ok = CANVAS_FONT_SPECS.every((spec) => document.fonts.check(spec));
  if (ok) _canvasFontsReady = true;
  return ok;
}

/**
 * Eagerly triggers Web Font downloads for all 3D Canvas textures (especially Permanent Marker,
 * which browsers otherwise lazy-load only after the first canvas draw).
 */
export function ensureCanvasFontsLoaded() {
  if (areCanvasFontsLoaded()) return Promise.resolve();
  if (_canvasFontsPromise) return _canvasFontsPromise;
  if (typeof document === 'undefined' || !document.fonts || typeof document.fonts.load !== 'function') {
    _canvasFontsReady = true;
    return Promise.resolve();
  }
  _canvasFontsPromise = Promise.all(CANVAS_FONT_SPECS.map((spec) => document.fonts.load(spec)))
    .then(() => {
      _canvasFontsReady = true;
    })
    .catch(() => {});
  return _canvasFontsPromise;
}

/**
 * Redraws a 3D CanvasTexture once all bundled fonts (Permanent Marker, Michroma, VT323, DM Sans)
 * finish loading so system fallback fonts (like Apple Chancery) are never baked into the first tape.
 */
function redrawWhenFontsReady(canvas, tex, drawFn) {
  if (areCanvasFontsLoaded()) return;

  let disposed = false;
  const origDispose = tex.dispose.bind(tex);
  tex.dispose = () => {
    disposed = true;
    origDispose();
  };

  ensureCanvasFontsLoaded().then(() => {
    if (disposed) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawFn(ctx);
    tex.needsUpdate = true;
  });
}

// Kick off eager preload as soon as the 3D texture module is imported
ensureCanvasFontsLoaded();

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text || '').split(/\s+/);
  let line = '';
  const lines = [];
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = words[i];
      if (lines.length === maxLines - 1) {
        line = words.slice(i).join(' ');
        break;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  lines.slice(0, maxLines).forEach((l, idx) => {
    let out = l;
    while (ctx.measureText(out).width > maxWidth && out.length > 4) {
      out = out.slice(0, -2) + '…';
    }
    ctx.fillText(out, x, y + idx * lineHeight);
  });
}

function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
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

export const ANIMATED_STICKER_IDS = new Set([
  ...GAME_ANIMATED_STICKER_IDS,
  'rec',
  'loading',
  'err_404',
  'seen_it',
  'beta_tester',
]);
export const BESPOKE_3D_STICKER_IDS = new Set([...GAME_BESPOKE_3D_STICKER_IDS]);

/**
 * Computes the discrete visual state for time- or tilt-animated stickers
 * so textures only redraw when a frame actually changes (zero per-frame overhead).
 */
export function computeAnimatedStickerState(stickerId, elapsed = 0, tiltY = 0, reducedMotion = false) {
  if (GAME_ANIMATED_STICKER_IDS.has(stickerId)) {
    return computeGameAnimatedStickerState(stickerId, elapsed, tiltY, reducedMotion);
  }
  switch (stickerId) {
    case 'rec':
      if (reducedMotion) return 1;
      return (elapsed % 1.4) / 1.4 < 0.5 ? 1 : 0;
    case 'beta_tester':
      if (reducedMotion) return 1;
      return (elapsed % 1.1) / 1.1 < 0.5 ? 1 : 0;
    case 'loading':
      if (reducedMotion) return 7;
      return Math.floor(elapsed / 0.42) % 11;
    case 'err_404': {
      if (reducedMotion) return 0;
      const p = (elapsed % 2.8) / 2.8;
      if (p >= 0.62 && p < 0.66) return 1;
      if (p >= 0.66 && p < 0.70) return 2;
      return 0;
    }
    case 'seen_it': {
      // Lenticular tilt: tilting the case to the right closes the eye!
      if (Math.sin(tiltY) > 0.14) return 1;
      if (reducedMotion) return 0;
      const p = (elapsed % 4.2) / 4.2;
      return p >= 0.86 && p <= 0.95 ? 1 : 0;
    }
    default:
      return 0;
  }
}

function makeGoldGradient(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, '#8C6A2E');
  g.addColorStop(0.28, '#F4DC97');
  g.addColorStop(0.48, '#A8823A');
  g.addColorStop(0.66, '#FFF1B8');
  g.addColorStop(0.84, '#B88922');
  g.addColorStop(1.0, '#8C6A2E');
  return g;
}

function drawFounderBolt(ctx, x, y, s = 1, fill = '#FFD43B') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0.5, -11);
  ctx.lineTo(7.5, -11);
  ctx.lineTo(2.5, -2.5);
  ctx.lineTo(7, -2.5);
  ctx.lineTo(-4.5, 11.5);
  ctx.lineTo(-1, 1.5);
  ctx.lineTo(-6, 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFounderBadge(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#141518';
  ctx.strokeStyle = '#F2EEE2';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawFounderBolt(ctx, 0.4, 0, 0.82, '#FFD43B');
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

const FIRST_TAPE_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Formats a card pull timestamp as "24 Nov 2026" for the First Tape sticker. */
export function formatFirstTapeDate(pulledAt = null) {
  const d = pulledAt ? new Date(pulledAt) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getDate()} ${FIRST_TAPE_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  }
  return `${d.getDate()} ${FIRST_TAPE_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Draws a single collector/seasonal/retro sticker centered at (0, 0) in local transform space.
 */
function drawCollectorSticker(ctx, stickerId, animState = null, meta = null) {
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  if (drawGameSticker(ctx, stickerId, animState, meta)) {
    return;
  }

  switch (stickerId) {
    case 'first_tape': {
      // Piste A (retained 24/11/2026): matte cream Home Video spine label, handwritten blue ink,
      // runtime pull date ("24 Nov 2026"), SP checked, zero gold (gold belongs to Day One).
      const ink = '#1F3FAF';
      const dateStr = formatFirstTapeDate(meta?.pulledAt);

      ctx.save();
      ctx.rotate(-0.07); // -4 deg natural sticker cant

      // Cream matte paper card
      ctx.fillStyle = '#F4EFE1';
      ctx.beginPath();
      ctx.roundRect(-114, -60, 228, 120, 7);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Clipped red "HOME VIDEO" top header + dark rule + subtle matte paper fiber grain
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-114, -60, 228, 120, 7);
      ctx.clip();

      ctx.fillStyle = '#D62828';
      ctx.fillRect(-114, -60, 228, 25);
      ctx.fillStyle = 'rgba(20, 21, 24, 0.85)';
      ctx.fillRect(-114, -35, 228, 3);

      // Subtle deterministic matte paper texture speckles (no gloss / no gold)
      ctx.fillStyle = 'rgba(92, 82, 64, 0.06)';
      for (let i = 0; i < 48; i++) {
        const gx = ((i * 53) % 220) - 110;
        const gy = ((i * 37) % 90) - 30;
        ctx.fillRect(gx, gy, 2, 1.5);
      }
      ctx.restore();

      // Header copy: "HOME VIDEO" (left) & "MM-DV" (right)
      ctx.fillStyle = '#F4EFE1';
      ctx.font = '400 11.5px "Michroma", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('HOME VIDEO', -102, -47);

      ctx.fillStyle = '#FFD43B';
      ctx.font = '400 18px "VT323", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('MM-DV', 102, -47);

      // Handwritten blue felt-tip title
      ctx.save();
      ctx.rotate(-0.035);
      ctx.fillStyle = ink;
      ctx.font = '400 26px "Permanent Marker", "Comic Sans MS", cursive';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('My first tape!', -102, 4);
      ctx.restore();

      // Divider rule
      ctx.strokeStyle = '#C9C1AC';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-102, 20);
      ctx.lineTo(102, 20);
      ctx.stroke();

      // DATE label + runtime handwritten pull date
      ctx.fillStyle = '#6B6E76';
      ctx.font = '700 9px "DM Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('DATE', -102, 43);

      ctx.fillStyle = ink;
      ctx.font = '400 16px "Permanent Marker", "Comic Sans MS", cursive';
      ctx.fillText(dateStr, -72, 45);

      // SP (checked) & LP (unchecked) speed boxes
      ctx.strokeStyle = '#6B6E76';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(36, 33, 11, 11);
      ctx.strokeRect(68, 33, 11, 11);

      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(37.5, 38);
      ctx.lineTo(41, 42);
      ctx.lineTo(50, 29);
      ctx.stroke();

      ctx.fillStyle = '#6B6E76';
      ctx.font = '700 9px "DM Sans", sans-serif';
      ctx.fillText('SP', 50, 42);
      ctx.fillText('LP', 82, 42);

      // Crisp paper edge hairline
      ctx.strokeStyle = 'rgba(20, 21, 24, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-114, -60, 228, 120, 7);
      ctx.stroke();

      ctx.restore();
      break;
    }

    case 'halloween': {
      // Die-cut spooky orange/black VHS tape sticker
      ctx.fillStyle = '#18131E';
      ctx.beginPath();
      ctx.roundRect(-114, -44, 228, 88, 16);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#FF6B00';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Cute pumpkin badge on left
      ctx.fillStyle = '#FF6B00';
      ctx.beginPath();
      ctx.ellipse(-74, 2, 22, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#43A047';
      ctx.fillRect(-78, -20, 8, 8);
      ctx.fillStyle = '#18131E';
      ctx.beginPath();
      ctx.moveTo(-84, -3); ctx.lineTo(-78, -3); ctx.lineTo(-81, 3); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-70, -3); ctx.lineTo(-64, -3); ctx.lineTo(-67, 3); ctx.fill();
      ctx.fillRect(-82, 8, 16, 4);

      ctx.fillStyle = '#FF9E2C';
      ctx.font = '400 22px "Michroma", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('CURSED', -40, -11);
      ctx.fillStyle = '#E8D6FF';
      ctx.font = '700 17px "DM Sans", sans-serif';
      ctx.fillText("OCT '26 DROP", -40, 17);
      break;
    }

    case 'winter': {
      // Frosted holographic ice crest
      const g = ctx.createLinearGradient(-110, -44, 110, 44);
      g.addColorStop(0, '#D4F5FF');
      g.addColorStop(0.5, '#FFFFFF');
      g.addColorStop(1, '#98E4FF');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-112, -42, 224, 84, 42);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#1C6EA4';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Snowflake vector on left
      ctx.save();
      ctx.translate(-70, 0);
      ctx.strokeStyle = '#0D4F8B';
      ctx.lineWidth = 4;
      for (let a = 0; a < 3; a++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#0B3558';
      ctx.font = '400 21px "Michroma", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('WINTER', -38, -11);
      ctx.font = '700 17px "DM Sans", sans-serif';
      ctx.fillStyle = '#1C6EA4';
      ctx.fillText("DEC '26 · ICE", -38, 16);
      break;
    }

    case 'summer': {
      // 80s Sunset wave sticker
      const g = ctx.createLinearGradient(0, -44, 0, 44);
      g.addColorStop(0, '#FF4D79');
      g.addColorStop(0.52, '#FF9E2C');
      g.addColorStop(1, '#FFE66D');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-110, -42, 220, 84, 14);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Retro striped sun disc
      ctx.fillStyle = '#FFF5B8';
      ctx.beginPath();
      ctx.arc(-68, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FF6B4A';
      ctx.fillRect(-90, 4, 44, 4);
      ctx.fillRect(-90, 12, 44, 4);

      ctx.fillStyle = '#1A1128';
      ctx.font = '400 21px "Michroma", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('SUMMER', -36, -11);
      ctx.font = '700 17px "DM Sans", sans-serif';
      ctx.fillText("'26 HEAT WAVE", -36, 16);
      break;
    }

    case 'sakura': {
      // Pearlescent Sakura Spring badge
      const g = ctx.createLinearGradient(-105, -42, 105, 42);
      g.addColorStop(0, '#FFE0EE');
      g.addColorStop(0.5, '#FFF8FB');
      g.addColorStop(1, '#FFC2DC');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-108, -40, 216, 80, 22);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#D84E8A';
      ctx.lineWidth = 4;
      ctx.stroke();

      // 5-petal blossom
      ctx.save();
      ctx.translate(-68, 0);
      ctx.fillStyle = '#FF6FA8';
      for (let i = 0; i < 5; i++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.beginPath();
        ctx.ellipse(0, -11, 6, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFE066';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#7A1B47';
      ctx.font = '400 20px "Michroma", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('SAKURA', -36, -10);
      ctx.font = '700 16px "DM Sans", sans-serif';
      ctx.fillText('SPRING EDITION', -36, 15);
      break;
    }

    case 'rewind': {
      // Classic 90s Video Rental yellow/black "BE KIND, REWIND" sticker
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.roundRect(-118, -38, 236, 76, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = '#141518';
      ctx.font = '700 20px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('◀◀ BE KIND ◀◀', 0, -13);
      ctx.font = '400 21px "Michroma", sans-serif';
      ctx.fillText('REWIND', 0, 15);
      break;
    }

    case 'staff_pick': {
      // Scalloped red/white video store "STAFF PICK" seal
      ctx.fillStyle = '#E03131';
      drawStar(ctx, 0, 0, 18, 66, 58);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 20px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ STAFF ★', 0, -13);
      ctx.font = '400 24px "Michroma", sans-serif';
      ctx.fillText('PICK', 0, 15);
      break;
    }

    case 'price_tag': {
      // Fluorescent orange notched thrift/rental price sticker
      ctx.fillStyle = '#FF5C1A';
      ctx.beginPath();
      ctx.roundRect(-84, -44, 168, 88, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#FFF3E0';
      ctx.lineWidth = 3;
      ctx.strokeRect(-76, -36, 152, 72);

      ctx.fillStyle = '#141518';
      ctx.font = '700 16px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('VIDEO RENTAL', 0, -18);
      ctx.font = '400 44px "VT323", monospace';
      ctx.fillText('$2.99', 0, 14);
      break;
    }

    case 'hifi': {
      // 90s TDK/Sony technical metallic silver badge
      const g = ctx.createLinearGradient(-96, -34, 96, 34);
      g.addColorStop(0, '#1B1E24');
      g.addColorStop(0.5, '#343A46');
      g.addColorStop(1, '#141518');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-96, -34, 192, 68, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#DCE3EE';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#A8F07A';
      ctx.font = '400 22px "Michroma", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('HI-FI HQ', 0, -10);
      ctx.fillStyle = '#E8E6E1';
      ctx.font = '700 15px "DM Sans", sans-serif';
      ctx.fillText('STEREO · MASTER', 0, 16);
      break;
    }

    case 'certified': {
      // Embossed gold starburst seal
      const g = ctx.createLinearGradient(-64, -64, 64, 64);
      g.addColorStop(0, '#B88922');
      g.addColorStop(0.45, '#FFF1B8');
      g.addColorStop(0.75, '#D9A736');
      g.addColorStop(1, '#9E7116');
      ctx.fillStyle = g;
      drawStar(ctx, 0, 0, 16, 68, 57);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#5E4209';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#1A1407';
      ctx.font = '700 16px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CERTIFIED', 0, -14);
      ctx.font = '400 18px "Michroma", sans-serif';
      ctx.fillText('CLASSIC', 0, 12);
      break;
    }

    case 'day_one': {
      // Black & hot-stamped gold Founder / Day One sticker with vector lightning bolt
      const gold = makeGoldGradient(ctx, -108, -40, 108, 40);
      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.roundRect(-108, -40, 216, 80, 12);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = gold;
      ctx.lineWidth = 5;
      ctx.stroke();

      drawFounderBolt(ctx, -68, -10, 1.05, gold);

      ctx.fillStyle = gold;
      ctx.font = '400 22px "Michroma", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('DAY ONE', -52, -10);
      ctx.fillStyle = '#F2EEE2';
      ctx.font = '700 15px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FOUNDER EDITION', 0, 16);
      break;
    }

    case 'god_pull': {
      // Rainbow holographic prism pill sticker
      const g = ctx.createLinearGradient(-116, -38, 116, 38);
      g.addColorStop(0.0, '#FF9EBB');
      g.addColorStop(0.25, '#FFE885');
      g.addColorStop(0.5, '#9CFFCE');
      g.addColorStop(0.75, '#9ED8FF');
      g.addColorStop(1.0, '#D4A8FF');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-118, -38, 236, 76, 38);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = '#141518';
      ctx.font = '400 21px "Michroma", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ GOD PULL ★', 0, -9);
      ctx.font = '700 15px "DM Sans", sans-serif';
      ctx.fillText('1 / 667 PACK', 0, 16);
      break;
    }

    case 'viral_alert': {
      // Warning triangle/diamond viral sticker with micro-prism reflective pattern
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(74, 52);
      ctx.lineTo(-74, 52);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Subtle micro-prism road-sign dots clipped inside triangle
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      for (let py = -60; py <= 52; py += 9) {
        for (let px = -72; px <= 72; px += 9) {
          ctx.beginPath();
          ctx.arc(px + ((py % 18 === 0) ? 0 : 4.5), py, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(74, 52);
      ctx.lineTo(-74, 52);
      ctx.closePath();
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.fillStyle = '#D62828';
      ctx.font = '700 34px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, -6);
      ctx.fillStyle = '#141518';
      ctx.font = '400 17px "Michroma", sans-serif';
      ctx.fillText('VIRAL', 0, 30);
      break;
    }

    case 'llama': {
      // Die-cut black silhouette Llama vinyl sticker with crisp white outer border
      const sc = 2.05;
      const ox = -28.5;
      const oy = -28.5;
      const traceLlama = () => {
        ctx.beginPath();
        ctx.moveTo((7 + ox) * sc, (0 + oy) * sc);
        ctx.lineTo((11 + ox) * sc, (0 + oy) * sc);
        ctx.lineTo((11 + ox) * sc, (8.5 + oy) * sc);
        ctx.lineTo((14 + ox) * sc, (8.5 + oy) * sc);
        ctx.lineTo((14 + ox) * sc, (0 + oy) * sc);
        ctx.lineTo((18 + ox) * sc, (0 + oy) * sc);
        ctx.lineTo((18 + ox) * sc, (24.5 + oy) * sc);
        ctx.quadraticCurveTo((18 + ox) * sc, (26 + oy) * sc, (19.5 + ox) * sc, (26 + oy) * sc);
        ctx.lineTo((50 + ox) * sc, (26 + oy) * sc);
        ctx.quadraticCurveTo((54 + ox) * sc, (26 + oy) * sc, (54 + ox) * sc, (30 + oy) * sc);
        ctx.lineTo((54 + ox) * sc, (34 + oy) * sc);
        ctx.lineTo((51 + ox) * sc, (34 + oy) * sc);
        ctx.lineTo((51 + ox) * sc, (30 + oy) * sc);
        ctx.lineTo((46 + ox) * sc, (30 + oy) * sc);
        ctx.lineTo((46 + ox) * sc, (57 + oy) * sc);
        ctx.lineTo((40 + ox) * sc, (57 + oy) * sc);
        ctx.lineTo((40 + ox) * sc, (43 + oy) * sc);
        ctx.lineTo((18 + ox) * sc, (43 + oy) * sc);
        ctx.lineTo((18 + ox) * sc, (57 + oy) * sc);
        ctx.lineTo((12 + ox) * sc, (57 + oy) * sc);
        ctx.lineTo((12 + ox) * sc, (43 + oy) * sc);
        ctx.quadraticCurveTo((9 + ox) * sc, (43 + oy) * sc, (9 + ox) * sc, (40 + oy) * sc);
        ctx.lineTo((9 + ox) * sc, (15 + oy) * sc);
        ctx.lineTo((3 + ox) * sc, (15 + oy) * sc);
        ctx.lineTo((3 + ox) * sc, (9 + oy) * sc);
        ctx.lineTo((7 + ox) * sc, (9 + oy) * sc);
        ctx.closePath();
      };

      // 1. Thick white die-cut vinyl contour + drop shadow
      traceLlama();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 18;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fill();

      // 2. Crisp jet-black llama silhouette on top
      traceLlama();
      ctx.fillStyle = '#0D0E11';
      ctx.fill();
      break;
    }

    case 'rec': {
      // Camcorder REC indicator pill with blinking red LED & green timecode
      const lit = animState === null ? 1 : animState;
      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.roundRect(-104, -36, 208, 72, 36);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#F4F1D0';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#3A1513';
      ctx.beginPath();
      ctx.arc(-64, 0, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (lit) {
        ctx.shadowColor = 'rgba(255, 69, 58, 0.9)';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#FF453A';
      } else {
        ctx.fillStyle = '#561C19';
      }
      ctx.beginPath();
      ctx.arc(-64, 0, 14.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (lit) {
        ctx.fillStyle = 'rgba(255, 220, 210, 0.58)';
        ctx.beginPath();
        ctx.arc(-68, -4, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#F4F1D0';
      ctx.font = '400 26px "Michroma", sans-serif';
      ctx.fillText('REC', -36, -8);
      ctx.fillStyle = '#A8F07A';
      ctx.font = '400 22px "VT323", monospace';
      ctx.fillText('SP 0:00:07', -36, 17);
      break;
    }

    case 'new_release': {
      // Classic video-store notched red ribbon banner
      ctx.fillStyle = '#D62828';
      ctx.beginPath();
      ctx.moveTo(-122, -34);
      ctx.lineTo(122, -34);
      ctx.lineTo(104, 0);
      ctx.lineTo(122, 34);
      ctx.lineTo(-122, 34);
      ctx.lineTo(-104, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#FFF3E0';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFD43B';
      ctx.font = '400 17px "Michroma", sans-serif';
      ctx.fillText('NEW RELEASE', 0, -6);
      ctx.fillStyle = '#FFF3E0';
      ctx.font = '700 12.5px "DM Sans", sans-serif';
      ctx.fillText('THIS WEEK ONLY', 0, 17);
      break;
    }

    case 'late_fee': {
      // Distressed red rubber return stamp on cream paper disc
      ctx.save();
      ctx.rotate(-0.157);
      ctx.fillStyle = '#F2EEE2';
      ctx.beginPath();
      ctx.arc(0, 0, 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = '#C92A2A';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 47, 0, Math.PI * 2);
      ctx.stroke();

      // Curved arc text helper for top/bottom stamp ring
      const drawArcText = (str, radius, top) => {
        ctx.font = '700 11.5px "DM Sans", sans-serif';
        ctx.fillStyle = '#C92A2A';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const spread = str.length * 0.145;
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
      };
      drawArcText('LATE RETURN', 54, true);
      drawArcText('$1.00 PER DAY', 54, false);

      ctx.fillStyle = '#C92A2A';
      ctx.font = '700 11px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', -55, 0);
      ctx.fillText('★', 55, 0);

      ctx.fillRect(-60, -16, 120, 32);
      ctx.fillStyle = '#F2EEE2';
      ctx.font = '400 15px "Michroma", sans-serif';
      ctx.fillText('OVERDUE', 0, 1);

      // Subtle paper-speckle distress over the ink
      ctx.fillStyle = 'rgba(242, 238, 226, 0.36)';
      for (let i = 0; i < 42; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const r = 10 + ((i * 19) % 54);
        ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r, 3.5, 2.2);
      }
      ctx.restore();
      break;
    }

    case 'loading': {
      // Backlit green camcorder LCD loading bar (animated 0%..100% steps)
      const step = animState === null ? 7 : Math.max(0, Math.min(10, animState));
      ctx.fillStyle = '#1D2A1B';
      ctx.beginPath();
      ctx.roundRect(-112, -36, 224, 72, 10);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#0E150D';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.strokeStyle = '#2C3F29';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-104, -28, 208, 56, 4);
      ctx.stroke();

      ctx.save();
      ctx.shadowColor = 'rgba(168, 240, 122, 0.75)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#A8F07A';
      ctx.font = '400 25px "VT323", monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText('LOADING...', -95, -11);
      ctx.textAlign = 'right';
      ctx.fillText(`${step * 10}%`, 95, -11);

      for (let i = 0; i < 10; i++) {
        const bx = -94 + i * 19;
        const on = i < step;
        ctx.shadowBlur = on ? 8 : 0;
        ctx.fillStyle = on ? '#A8F07A' : '#2C4127';
        ctx.fillRect(bx, 6, 15, 13);
      }
      ctx.restore();
      break;
    }

    case 'pixel_heart': {
      // Puffy 8-bit +1 pixel heart with thick white vinyl die-cut border
      const rows = ['.##.##.', '#hh####', '#h#####', '.#####.', '..###..', '...#...'];
      const s = 16;
      const ox = -56;
      const oy = -52;
      const cells = [];
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] !== '.') cells.push({ x: rx, y: ry, c: row[rx] });
        }
      });

      // White die-cut backing
      ctx.fillStyle = '#FFFFFF';
      for (const p of cells) {
        ctx.fillRect(ox + p.x * s - 9, oy + p.y * s - 9, s + 18, s + 18);
      }
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Heart pixels + puffy radial shading clipped to heart cells
      ctx.save();
      ctx.beginPath();
      for (const p of cells) {
        ctx.rect(ox + p.x * s, oy + p.y * s, s, s);
      }
      ctx.clip();

      ctx.fillStyle = '#FF2E5B';
      ctx.fillRect(ox, oy, 112, 96);

      ctx.fillStyle = '#C9184A';
      for (const p of cells) {
        if ((p.y === 3 && p.x === 5) || (p.y === 4 && p.x === 4) || (p.y === 2 && p.x === 6) || p.y === 5) {
          ctx.fillRect(ox + p.x * s, oy + p.y * s, s, s);
        }
      }
      ctx.fillStyle = '#FFD1DC';
      for (const p of cells) {
        if (p.c === 'h') ctx.fillRect(ox + p.x * s, oy + p.y * s, s, s);
      }

      const puffy = ctx.createRadialGradient(-20, -27, 4, 0, -4, 72);
      puffy.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      puffy.addColorStop(0.42, 'rgba(255, 255, 255, 0)');
      puffy.addColorStop(0.82, 'rgba(0, 0, 0, 0.14)');
      puffy.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
      ctx.fillStyle = puffy;
      ctx.fillRect(ox, oy, 112, 96);
      ctx.restore();

      ctx.save();
      ctx.translate(-30, -30);
      ctx.rotate(-0.52);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '400 40px "VT323", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+1', 2, -8);
      break;
    }

    case 'cursor': {
      // Die-cut mouse pointer + retro yellow CLICK ME tooltip
      const pts = [
        [0, 0], [0, 16], [4, 12], [7, 19], [10, 18], [7, 11], [12, 11],
      ].map(([x, y]) => [-62 + x * 6, -64 + y * 6]);

      ctx.save();
      ctx.translate(-32, 6);
      const traceArrow = () => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
      };

      // Thick white die-cut contour around arrow + tooltip
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 20;
      ctx.lineJoin = 'round';
      traceArrow();
      ctx.stroke();
      ctx.strokeRect(18, 16, 112, 34);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      traceArrow();
      ctx.fill();
      ctx.fillRect(18, 16, 112, 34);

      // Foreground arrow + tooltip
      traceArrow();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'miter';
      ctx.stroke();

      ctx.fillStyle = '#FFFFE1';
      ctx.fillRect(18, 16, 112, 34);
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(18, 16, 112, 34);

      ctx.fillStyle = '#141518';
      ctx.font = '700 15px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CLICK ME', 74, 33);
      ctx.restore();
      break;
    }

    case 'deal_with_it': {
      // Pixel meme sunglasses with rainbow-mirrored lenses + DEAL WITH IT pill
      const rows = [
        '######################',
        '.##WW#######WW#######.',
        '..##WW###....##WW###..',
        '...#####......#####...',
      ];
      const s = 10;
      const ox = -110;
      const oy = -42;
      const cells = [];
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] !== '.') cells.push({ x: rx, y: ry, c: row[rx] });
        }
      });

      // White vinyl die-cut backing
      ctx.fillStyle = '#FFFFFF';
      for (const p of cells) {
        ctx.fillRect(ox + p.x * s - 8, oy + p.y * s - 8, s + 16, s + 16);
      }
      ctx.beginPath();
      ctx.roundRect(-86, 6, 172, 46, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Black pixel frame
      ctx.fillStyle = '#141518';
      for (const p of cells) {
        if (p.c === '#') ctx.fillRect(ox + p.x * s, oy + p.y * s, s, s);
      }

      // Rainbow mirrored sheen clipped strictly to the lenses (y >= 1)
      ctx.save();
      ctx.beginPath();
      for (const p of cells) {
        if (p.y >= 1) ctx.rect(ox + p.x * s, oy + p.y * s, s, s);
      }
      ctx.clip();
      const mg = ctx.createLinearGradient(-90, -32, 90, 0);
      mg.addColorStop(0, 'rgba(158, 216, 255, 0.1)');
      mg.addColorStop(0.32, 'rgba(158, 216, 255, 0.65)');
      mg.addColorStop(0.5, 'rgba(244, 246, 249, 0.85)');
      mg.addColorStop(0.68, 'rgba(255, 158, 187, 0.65)');
      mg.addColorStop(1, 'rgba(158, 216, 255, 0.1)');
      ctx.fillStyle = mg;
      ctx.fillRect(-110, -42, 220, 44);
      ctx.restore();

      // White pixel glare blocks
      ctx.fillStyle = '#FFFFFF';
      for (const p of cells) {
        if (p.c === 'W') ctx.fillRect(ox + p.x * s, oy + p.y * s, s, s);
      }

      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.roundRect(-78, 14, 156, 30, 3);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '400 12px "Michroma", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DEAL WITH IT', 0, 29.5);
      break;
    }

    case 'err_404': {
      // Blue screen 404 Tape Not Found with animated RGB chromatic glitch & slice tear
      const phase = animState === null ? 0 : animState;
      const cDx = phase === 1 ? -8 : phase === 2 ? -2 : -3;
      const cDy = phase === 1 ? 2 : phase === 2 ? -1 : 0;
      const mDx = phase === 1 ? 7 : phase === 2 ? 2 : 3;
      const mDy = phase === 1 ? -2 : phase === 2 ? 1 : 0;

      ctx.fillStyle = '#1D3BA8';
      ctx.beginPath();
      ctx.roundRect(-102, -58, 204, 116, 10);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-102, -58, 204, 116, 10);
      ctx.clip();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '400 46px "Michroma", sans-serif';
      ctx.fillStyle = '#00F5D4';
      ctx.fillText('404', cDx, -14 + cDy);
      ctx.fillStyle = '#FF006E';
      ctx.fillText('404', mDx, -14 + mDy);
      ctx.fillStyle = '#F2EEE2';
      ctx.fillText('404', phase === 1 ? -1.5 : 0, -14);

      ctx.font = '400 25px "VT323", monospace';
      ctx.fillText('TAPE NOT FOUND', phase === 1 ? 2 : 0, 26);

      // Animated cyan glitch tear slice (visible during glitch bursts)
      if (phase === 1) {
        ctx.fillStyle = 'rgba(0, 245, 212, 0.42)';
        ctx.fillRect(-102, -24, 204, 7);
      } else if (phase === 2) {
        ctx.fillStyle = 'rgba(0, 245, 212, 0.36)';
        ctx.fillRect(-102, 2, 204, 7);
      }

      // CRT scanlines
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      for (let sy = -58; sy < 58; sy += 4) {
        ctx.fillRect(-102, sy, 204, 1.6);
      }
      ctx.restore();

      ctx.strokeStyle = '#F2EEE2';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-102, -58, 204, 116, 10);
      ctx.stroke();
      break;
    }

    case 'hologram': {
      // Genuine Original Tape oval holographic authenticity seal
      const sg = ctx.createLinearGradient(-96, -64, 96, 64);
      sg.addColorStop(0, '#F4F6F9');
      sg.addColorStop(0.35, '#C9D0DA');
      sg.addColorStop(0.55, '#F7F8FA');
      sg.addColorStop(0.8, '#B8C0CC');
      sg.addColorStop(1, '#EEF1F5');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 96, 64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, 96, 64, 0, 0, Math.PI * 2);
      ctx.clip();

      const rg = ctx.createLinearGradient(-96, -30, 96, 30);
      rg.addColorStop(0, 'rgba(255, 158, 187, 0.55)');
      rg.addColorStop(0.25, 'rgba(255, 232, 133, 0.55)');
      rg.addColorStop(0.5, 'rgba(156, 255, 206, 0.55)');
      rg.addColorStop(0.75, 'rgba(158, 216, 255, 0.55)');
      rg.addColorStop(1, 'rgba(212, 168, 255, 0.55)');
      ctx.fillStyle = rg;
      ctx.fillRect(-96, -64, 192, 128);

      // Concentric anti-counterfeit security ellipses
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 90 - i * 7, 58 - i * 4.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = '#8C939E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 96, 64, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.beginPath();
      ctx.roundRect(-70, -24, 140, 48, 4);
      ctx.fill();

      ctx.fillStyle = '#1B2230';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '400 19px "Michroma", sans-serif';
      ctx.fillText('GENUINE', 0, -7);
      ctx.font = '700 11.5px "DM Sans", sans-serif';
      ctx.fillText('ORIGINAL TAPE', 0, 14);
      break;
    }

    case 'midnight_show': {
      // Phosphorescent glow-in-the-dark crescent moon & stars disc
      ctx.fillStyle = '#121A33';
      ctx.beginPath();
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#C9E8A6';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Crescent moon drawn cleanly via offscreen/clip or dual-arc path
      const drawMoonAndStars = (color, glow) => {
        ctx.save();
        if (glow) {
          ctx.shadowColor = '#8CFF4A';
          ctx.shadowBlur = 14;
        }
        ctx.fillStyle = color;

        // Crescent moon
        ctx.beginPath();
        ctx.arc(-14, -14, 28, 0.48, Math.PI * 2 - 1.12, false);
        ctx.quadraticCurveTo(-16, -24, -14 + Math.cos(0.48) * 28, -14 + Math.sin(0.48) * 28);
        ctx.closePath();
        ctx.fill();

        // 3 stars
        drawStar(ctx, 36, -30, 5, 10, 4.2);
        ctx.fill();
        drawStar(ctx, 30, 2, 5, 6, 2.6);
        ctx.fill();
        drawStar(ctx, -44, 16, 5, 5, 2.2);
        ctx.fill();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '400 13.5px "Michroma", sans-serif';
        ctx.fillText('MIDNIGHT', 0, 27);
        ctx.font = '400 19px "VT323", monospace';
        ctx.fillText('SHOW 00:00', 0, 44);
        ctx.restore();
      };
      drawMoonAndStars('#B6FF7A', true);
      drawMoonAndStars('#E9FFC4', false);
      break;
    }

    case 'seen_it': {
      // Lenticular blinking / tilt-reactive eye disc
      const closed = animState === 1;
      ctx.fillStyle = '#F2EEE2';
      ctx.beginPath();
      ctx.arc(0, 0, 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 64, 0, Math.PI * 2);
      ctx.clip();

      const rg = ctx.createLinearGradient(-64, -30, 64, 30);
      rg.addColorStop(0, 'rgba(255, 158, 187, 0.28)');
      rg.addColorStop(0.5, 'rgba(156, 255, 206, 0.28)');
      rg.addColorStop(1, 'rgba(158, 216, 255, 0.28)');
      ctx.fillStyle = rg;
      ctx.fillRect(-64, -64, 128, 128);

      if (closed) {
        // Closed lenticular eyelid + downward eyelashes
        ctx.strokeStyle = '#141518';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-46, -8);
        ctx.quadraticCurveTo(0, 22, 46, -8);
        ctx.moveTo(-28, 4);
        ctx.lineTo(-34, 16);
        ctx.moveTo(-9, 10);
        ctx.lineTo(-11, 23);
        ctx.moveTo(9, 10);
        ctx.lineTo(11, 23);
        ctx.moveTo(28, 4);
        ctx.lineTo(34, 16);
        ctx.stroke();
      } else {
        // Open eye graphic
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#141518';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-46, -6);
        ctx.quadraticCurveTo(0, -46, 46, -6);
        ctx.quadraticCurveTo(0, 34, -46, -6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#1D3BA8';
        ctx.beginPath();
        ctx.arc(0, -6, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#141518';
        ctx.beginPath();
        ctx.arc(0, -6, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(6, -12, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fine vertical lenticular ridge lines
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      for (let lx = -64; lx <= 64; lx += 4.5) {
        ctx.fillRect(lx, -64, 1.4, 128);
      }
      ctx.restore();

      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 64, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#141518';
      ctx.font = '400 11.5px "Michroma", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SEEN IT', 0, 42);
      break;
    }

    case 'golden_spool': {
      // Hot-stamped 24K gold cassette spool with trailing magnetic ribbon
      const cx = -22;
      const cy = -8;

      // Trailing magnetic ribbon
      const tg = ctx.createLinearGradient(0, 36, 0, 64);
      tg.addColorStop(0, '#7A5233');
      tg.addColorStop(0.5, '#3E2817');
      tg.addColorStop(1, '#5A3B22');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 62);
      ctx.bezierCurveTo(20, 60, 56, 40, 108, 62);
      ctx.lineTo(112, 50);
      ctx.bezierCurveTo(60, 28, 24, 48, cx, cy + 50);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2A1A0E';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Gold wheel using evenodd path for crisp circular cutouts
      const gg = ctx.createLinearGradient(cx - 62, cy - 62, cx + 62, cy + 62);
      gg.addColorStop(0, '#8C6A2E');
      gg.addColorStop(0.28, '#F4DC97');
      gg.addColorStop(0.48, '#A8823A');
      gg.addColorStop(0.66, '#FFF1B8');
      gg.addColorStop(0.84, '#B88922');
      gg.addColorStop(1, '#8C6A2E');

      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
        const hx = cx + Math.cos(a) * 36;
        const hy = cy + Math.sin(a) * 36;
        ctx.moveTo(hx + 14, hy);
        ctx.arc(hx, hy, 14, 0, Math.PI * 2, true);
      }
      ctx.moveTo(cx + 12, cy);
      ctx.arc(cx, cy, 12, 0, Math.PI * 2, true);
      ctx.fillStyle = gg;
      ctx.fill('evenodd');
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // 6 inner drive teeth
      ctx.fillStyle = '#F4DC97';
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((Math.PI * 2 * i) / 6);
        ctx.fillRect(-2.5, -14, 5, 6);
        ctx.restore();
      }

      ctx.strokeStyle = '#5E4209';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 241, 184, 0.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(94, 66, 9, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 21, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'vip_member': {
      // Iridescent chrome Videoclub VIP membership card #0000 0001
      const cg = ctx.createLinearGradient(-112, -70, 112, 70);
      cg.addColorStop(0, '#7B8391');
      cg.addColorStop(0.22, '#F4F6F9');
      cg.addColorStop(0.4, '#A7AEBA');
      cg.addColorStop(0.58, '#EEF0F3');
      cg.addColorStop(0.78, '#8A92A0');
      cg.addColorStop(1, '#F1F3F6');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.roundRect(-112, -70, 224, 140, 12);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-112, -70, 224, 140, 12);
      ctx.clip();
      const rg = ctx.createLinearGradient(-112, -30, 112, 40);
      rg.addColorStop(0, 'rgba(255, 158, 187, 0.25)');
      rg.addColorStop(0.35, 'rgba(156, 255, 206, 0.25)');
      rg.addColorStop(0.7, 'rgba(158, 216, 255, 0.28)');
      rg.addColorStop(1, 'rgba(212, 168, 255, 0.25)');
      ctx.fillStyle = rg;
      ctx.fillRect(-112, -70, 224, 140);
      ctx.restore();

      // Holographic EMV-style security chip
      const chipG = ctx.createLinearGradient(56, -54, 94, -24);
      chipG.addColorStop(0, '#FF9EBB');
      chipG.addColorStop(0.35, '#FFE885');
      chipG.addColorStop(0.65, '#9CFFCE');
      chipG.addColorStop(1, '#9ED8FF');
      ctx.fillStyle = chipG;
      ctx.beginPath();
      ctx.roundRect(56, -54, 38, 30, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(27, 34, 48, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.strokeStyle = '#4B5260';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-112, -70, 224, 140, 12);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1B2230';
      ctx.font = '400 10.5px "Michroma", sans-serif';
      ctx.fillText('VIDEOCLUB', -96, -42);
      ctx.font = '400 18px "Michroma", sans-serif';
      ctx.fillText('VIP MEMBER', -96, -6);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.font = '400 30px "VT323", monospace';
      ctx.fillText('0000 0001', -95, 27);
      ctx.fillStyle = '#1B2230';
      ctx.fillText('0000 0001', -96, 26);

      ctx.font = '700 10px "DM Sans", sans-serif';
      ctx.fillText("MEMBER SINCE '94", -96, 52);
      break;
    }

    case 'master_tape': {
      // Mythic torn pearlescent holo glitter masking-tape strip: MASTER / DO NOT ERASE
      ctx.save();
      ctx.rotate(-0.087);
      const traceTornTape = () => {
        ctx.beginPath();
        ctx.moveTo(-118, -32);
        for (let x = -106; x <= 118; x += 12) {
          ctx.lineTo(x, -32 + (Math.round(x / 12) % 2 ? 1.2 : -0.8));
        }
        for (let y = -24, k = 0; y <= 32; y += 8, k++) {
          ctx.lineTo(k % 2 ? 118 : 126, y);
        }
        for (let x = 106; x >= -118; x -= 12) {
          ctx.lineTo(x, 32 + (Math.round(x / 12) % 2 ? -1 : 0.8));
        }
        for (let y = 24, k = 0; y >= -32; y -= 8, k++) {
          ctx.lineTo(k % 2 ? -118 : -126, y);
        }
        ctx.closePath();
      };

      const pg = ctx.createLinearGradient(-120, -32, 120, 32);
      pg.addColorStop(0, '#FF9EBB');
      pg.addColorStop(0.24, '#FFE885');
      pg.addColorStop(0.5, '#9CFFCE');
      pg.addColorStop(0.76, '#9ED8FF');
      pg.addColorStop(1, '#D4A8FF');

      traceTornTape();
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Pastel glitter flecks + 4-point sparkles clipped inside tape
      ctx.save();
      traceTornTape();
      ctx.clip();
      let gSeed = 20261123;
      const gRnd = () => ((gSeed = (gSeed * 1664525 + 1013904223) % 4294967296) / 4294967296);
      const pastel = ['#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFE885', '#9ED8FF', '#FF9EBB', '#9CFFCE'];
      for (let i = 0; i < 95; i++) {
        const gx = -122 + gRnd() * 244;
        const gy = -30 + gRnd() * 60;
        const gr = 0.9 + gRnd() * 1.5;
        ctx.fillStyle = pastel[Math.floor(gRnd() * pastel.length)];
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
      }
      const drawSpark = (sx, sy, sz) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(sx, sy - sz);
        ctx.lineTo(sx + sz * 0.28, sy - sz * 0.28);
        ctx.lineTo(sx + sz, sy);
        ctx.lineTo(sx + sz * 0.28, sy + sz * 0.28);
        ctx.lineTo(sx, sy + sz);
        ctx.lineTo(sx - sz * 0.28, sy + sz * 0.28);
        ctx.lineTo(sx - sz, sy);
        ctx.lineTo(sx - sz * 0.28, sy - sz * 0.28);
        ctx.closePath();
        ctx.fill();
      };
      drawSpark(-92, -18, 6);
      drawSpark(70, 20, 5);
      drawSpark(96, -16, 7);
      drawSpark(-40, 22, 4);
      drawSpark(20, -22, 5);
      drawSpark(-108, 14, 4);
      ctx.restore();

      traceTornTape();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.rotate(-0.035);
      ctx.fillStyle = '#141518';
      ctx.font = '400 37px "Permanent Marker", cursive';
      ctx.fillText('MASTER', -4, -7);
      ctx.restore();
      ctx.fillStyle = '#C92A2A';
      ctx.font = '400 15.5px "Permanent Marker", cursive';
      ctx.fillText('DO NOT ERASE', 4, 20);
      ctx.restore();
      break;
    }

    // -------------------------------------------------------------------------
    // FOUNDER COLLECTION (9 limited-window stickers + Day One above)
    // -------------------------------------------------------------------------

    case 'first_comment': {
      // White speech bubble with bold red marker FIRST! + Founder signature bolt
      const traceBubble = () => {
        ctx.beginPath();
        ctx.moveTo(-84, -54);
        ctx.lineTo(84, -54);
        ctx.quadraticCurveTo(104, -54, 104, -34);
        ctx.lineTo(104, 8);
        ctx.quadraticCurveTo(104, 28, 84, 28);
        ctx.lineTo(-30, 28);
        ctx.lineTo(-64, 58);
        ctx.lineTo(-58, 28);
        ctx.lineTo(-84, 28);
        ctx.quadraticCurveTo(-104, 28, -104, 8);
        ctx.lineTo(-104, -34);
        ctx.quadraticCurveTo(-104, -54, -84, -54);
        ctx.closePath();
      };
      traceBubble();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.save();
      ctx.rotate(-0.07);
      ctx.fillStyle = '#E03131';
      ctx.font = '400 46px "Permanent Marker", cursive';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FIRST!', 0, -16);
      ctx.restore();

      ctx.fillStyle = '#6B6E76';
      ctx.font = '700 11px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('COMMENT #1 · 0:01', 0, 13);

      drawFounderBadge(ctx, 94, -50);
      break;
    }

    case 'early_bird': {
      // Dawn matte paper disc with silhouette bird carrying magnetic tape worm
      ctx.fillStyle = '#F2EEE2';
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 60, 0, Math.PI * 2);
      ctx.clip();

      const dawn = ctx.createLinearGradient(0, -60, 0, 10);
      dawn.addColorStop(0, '#FF6A2B');
      dawn.addColorStop(0.6, '#FFA94D');
      dawn.addColorStop(1, '#FFD98A');
      ctx.fillStyle = dawn;
      ctx.fillRect(-60, -60, 120, 70);

      // Sun rays
      ctx.strokeStyle = 'rgba(255, 241, 184, 0.85)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let a = -160; a <= -20; a += 20) {
        const r = (a * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(Math.cos(r) * 36, 8 + Math.sin(r) * 36);
        ctx.lineTo(Math.cos(r) * 56, 8 + Math.sin(r) * 56);
        ctx.stroke();
      }

      // Rising sun
      ctx.fillStyle = '#FFF1B8';
      ctx.beginPath();
      ctx.arc(0, 8, 30, 0, Math.PI * 2);
      ctx.fill();

      // Dark horizon ground
      ctx.fillStyle = '#141518';
      ctx.fillRect(-60, 8, 120, 52);

      // Bird silhouette
      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.moveTo(-15, -8);
      ctx.lineTo(-34, -16);
      ctx.lineTo(-29, -1);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(-2, -6, 16, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(12, -17, 8.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(19, -20);
      ctx.lineTo(29, -16.5);
      ctx.lineTo(19, -13);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-6, 5);
      ctx.lineTo(-6, 8);
      ctx.moveTo(2, 5);
      ctx.lineTo(2, 8);
      ctx.stroke();

      // Cream eye dot
      ctx.fillStyle = '#F2EEE2';
      ctx.beginPath();
      ctx.arc(14.5, -19, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Magnetic tape worm in beak
      ctx.strokeStyle = '#7A4A22';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(27, -16);
      ctx.quadraticCurveTo(33, -11, 28, -6);
      ctx.quadraticCurveTo(23, -1, 30, 3);
      ctx.stroke();

      // Subtle matte paper grain
      ctx.fillStyle = 'rgba(20, 21, 24, 0.08)';
      for (let i = 0; i < 48; i++) {
        const gx = -56 + ((i * 29) % 112);
        const gy = -56 + ((i * 41) % 112);
        ctx.fillRect(gx, gy, 2, 2);
      }
      ctx.restore();

      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 60, 0, Math.PI * 2);
      ctx.stroke();

      drawCurvedArcText(ctx, 'EARLY BIRD', 45, false, '400 11px "Michroma", sans-serif', '#FFD43B', 0.165);
      drawFounderBadge(ctx, 50, -50);
      break;
    }

    case 'grand_opening': {
      // Die-cut Grand Opening marquee + snipped red ribbon + scissors
      const traceShapes = () => {
        ctx.beginPath();
        ctx.roundRect(-108, -66, 216, 62, 6);
        // Left ribbon
        ctx.moveTo(-118, 6);
        ctx.lineTo(-5, 6);
        ctx.lineTo(-11, 22);
        ctx.lineTo(-118, 22);
        ctx.closePath();
        // Right ribbon
        ctx.moveTo(5, 6);
        ctx.lineTo(118, 6);
        ctx.lineTo(118, 22);
        ctx.lineTo(-1, 22);
        ctx.closePath();
        // Blades
        ctx.moveTo(-3, 36);
        ctx.lineTo(-18, 2);
        ctx.lineTo(-12, 0);
        ctx.lineTo(3, 33);
        ctx.closePath();
        ctx.moveTo(3, 36);
        ctx.lineTo(18, 2);
        ctx.lineTo(12, 0);
        ctx.lineTo(-3, 33);
        ctx.closePath();
      };

      // Thick white die-cut backing
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 16;
      ctx.lineJoin = 'round';
      traceShapes();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-11, 47, 9, 0, Math.PI * 2);
      ctx.arc(11, 47, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      traceShapes();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-11, 47, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(11, 47, 9, 0, Math.PI * 2);
      ctx.fill();

      // Marquee sign
      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.roundRect(-108, -66, 216, 62, 6);
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-102, -60, 204, 50, 3);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFD43B';
      ctx.font = '700 12.5px "DM Sans", sans-serif';
      ctx.fillText('★  G R A N D  ★', 0, -47);
      ctx.fillStyle = '#F2EEE2';
      ctx.font = '400 23px "Michroma", sans-serif';
      ctx.fillText('OPENING', 0, -24);

      // Cut red ribbon + shadow underside
      ctx.fillStyle = '#E03131';
      ctx.beginPath();
      ctx.moveTo(-118, 6);
      ctx.lineTo(-5, 6);
      ctx.lineTo(-11, 22);
      ctx.lineTo(-118, 22);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(5, 6);
      ctx.lineTo(118, 6);
      ctx.lineTo(118, 22);
      ctx.lineTo(-1, 22);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#A61E1E';
      ctx.beginPath();
      ctx.moveTo(-118, 18);
      ctx.lineTo(-9.5, 18);
      ctx.lineTo(-11, 22);
      ctx.lineTo(-118, 22);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0.5, 18);
      ctx.lineTo(118, 18);
      ctx.lineTo(118, 22);
      ctx.lineTo(-1, 22);
      ctx.closePath();
      ctx.fill();

      // Scissors blades
      ctx.fillStyle = '#DCE3EE';
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-3, 36);
      ctx.lineTo(-18, 2);
      ctx.lineTo(-12, 0);
      ctx.lineTo(3, 33);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3, 36);
      ctx.lineTo(18, 2);
      ctx.lineTo(12, 0);
      ctx.lineTo(-3, 33);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Handle stems & red rings
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, 35);
      ctx.lineTo(-7, 40);
      ctx.moveTo(2, 35);
      ctx.lineTo(7, 40);
      ctx.stroke();

      ctx.strokeStyle = '#E03131';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(-11, 47, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(11, 47, 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.arc(0, 34.5, 2.6, 0, Math.PI * 2);
      ctx.fill();

      drawFounderBadge(ctx, 102, -62);
      break;
    }

    case 'beta_tester': {
      // Backlit green CRT terminal window with animated blinking block cursor
      const cursorOn = animState === null ? 1 : animState;
      ctx.fillStyle = '#0A100A';
      ctx.beginPath();
      ctx.roundRect(-112, -56, 224, 112, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-112, -56, 224, 112, 8);
      ctx.clip();

      // Retro OS title bar
      ctx.fillStyle = '#F2EEE2';
      ctx.fillRect(-112, -56, 224, 22);
      ctx.fillStyle = '#141518';
      ctx.font = '700 10.5px "DM Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('BUILD 0.1 · BETA', -100, -45);

      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(66, -49, 8, 8);
      ctx.strokeRect(80, -49, 8, 8);
      ctx.beginPath();
      ctx.moveTo(94, -49);
      ctx.lineTo(102, -41);
      ctx.moveTo(102, -49);
      ctx.lineTo(94, -41);
      ctx.stroke();

      // Glowing backlit green terminal text
      ctx.save();
      ctx.shadowColor = 'rgba(168, 240, 122, 0.78)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#A8F07A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '400 29px "VT323", monospace';
      ctx.fillText('> BETA_TESTER', -100, -13);
      ctx.font = '400 21px "VT323", monospace';
      ctx.fillText('BUGS FOUND: 042', -100, 11);
      ctx.fillText('>', -100, 33);
      if (cursorOn) {
        ctx.fillRect(-88, 25, 10, 16);
      }
      ctx.restore();

      // CRT scanlines
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      for (let sy = -34; sy < 56; sy += 4) {
        ctx.fillRect(-112, sy, 224, 1.6);
      }
      ctx.restore();

      ctx.strokeStyle = '#F2EEE2';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-112, -56, 224, 112, 8);
      ctx.stroke();

      drawFounderBadge(ctx, 96, 40);
      break;
    }

    case 'first_in_line': {
      // Notched vintage admit-one ticket with distressed red rubber stamp N° 0001
      const traceTicket = () => {
        ctx.beginPath();
        ctx.moveTo(-118, -46);
        ctx.lineTo(-76, -46);
        ctx.arc(-70, -46, 6, Math.PI, 0, true);
        ctx.lineTo(118, -46);
        ctx.lineTo(118, 46);
        ctx.lineTo(-64, 46);
        ctx.arc(-70, 46, 6, 0, Math.PI, true);
        ctx.lineTo(-118, 46);
        ctx.closePath();
      };
      traceTicket();
      ctx.fillStyle = '#F2EEE2';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.save();
      traceTicket();
      ctx.clip();
      ctx.fillStyle = '#E03131';
      ctx.fillRect(-118, -46, 48, 92);

      // Subtle paper grain
      ctx.fillStyle = 'rgba(20, 21, 24, 0.06)';
      for (let i = 0; i < 40; i++) {
        ctx.fillRect(-114 + ((i * 37) % 228), -42 + ((i * 23) % 84), 2.5, 2);
      }
      ctx.restore();

      // Perforation line
      ctx.save();
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(-70, -38);
      ctx.lineTo(-70, 38);
      ctx.stroke();
      ctx.restore();

      // Vertical ADMIT ONE on red stub
      ctx.save();
      ctx.translate(-94, 0);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#F2EEE2';
      ctx.font = '700 10.5px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ADMIT ONE', 0, 0);
      ctx.restore();

      ctx.fillStyle = '#141518';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '400 24px "Michroma", sans-serif';
      ctx.fillText('FIRST', 27, -24);
      ctx.font = '400 12px "Michroma", sans-serif';
      ctx.fillText('IN LINE', 27, -1);

      // Distressed red rubber stamp N° 0001
      ctx.save();
      ctx.translate(27, 27);
      ctx.rotate(-0.122);
      ctx.strokeStyle = '#C92A2A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-54, -14, 108, 28, 2);
      ctx.stroke();
      ctx.fillStyle = '#C92A2A';
      ctx.font = '400 27px "VT323", monospace';
      ctx.fillText('N° 0001', 0, 1);

      // Paper-bleed ink speckle distress
      ctx.fillStyle = 'rgba(242, 238, 226, 0.38)';
      for (let i = 0; i < 26; i++) {
        ctx.fillRect(-52 + ((i * 19) % 104), -13 + ((i * 11) % 26), 3, 2);
      }
      ctx.restore();

      traceTicket();
      ctx.strokeStyle = 'rgba(20, 21, 24, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      drawFounderBadge(ctx, 106, -44);
      break;
    }

    case 'og': {
      // Die-cut flocked black velvet OG letters with gold outline + SINCE DAY ONE pill
      const gold = makeGoldGradient(ctx, -96, -54, 96, 54);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '400 94px "Michroma", sans-serif';

      // Thick white die-cut contour
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 20;
      ctx.lineJoin = 'round';
      ctx.strokeText('OG', 0, -10);
      ctx.beginPath();
      ctx.roundRect(-76, 34, 152, 26, 13);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillText('OG', 0, -10);
      ctx.fill();

      // Gold metallic outline around OG
      ctx.strokeStyle = gold;
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.strokeText('OG', 0, -10);

      // Deep velvet fill + soft velvet sheen highlight over upper-left of OG letters
      ctx.fillStyle = '#15141A';
      ctx.fillText('OG', 0, -10);

      const velvet = ctx.createRadialGradient(-24, -26, 4, -24, -26, 72);
      velvet.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      velvet.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = velvet;
      ctx.fillText('OG', 0, -10);

      // Bottom black/gold pill
      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.roundRect(-76, 34, 152, 26, 13);
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 2;
      ctx.stroke();

      drawFounderBolt(ctx, -56, 47, 0.55, '#FFD43B');
      ctx.fillStyle = '#FFD43B';
      ctx.font = '700 10.5px "DM Sans", sans-serif';
      ctx.fillText('SINCE DAY ONE', 8, 47);
      break;
    }

    case 'founders_seal': {
      // Glossy crimson embossed wax seal over two black & gold swallowtail ribbons
      const gold = makeGoldGradient(ctx, -54, 24, 54, 96);
      ctx.save();
      ctx.translate(0, -12);

      // Two swallowtail ribbons behind the wax
      ctx.fillStyle = '#141518';
      ctx.strokeStyle = gold;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-30, 24);
      ctx.lineTo(-8, 32);
      ctx.lineTo(-30, 96);
      ctx.lineTo(-40, 84);
      ctx.lineTo(-54, 90);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(30, 24);
      ctx.lineTo(8, 32);
      ctx.lineTo(30, 96);
      ctx.lineTo(40, 84);
      ctx.lineTo(54, 90);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Organic melted wax outer blob (120 vertices matching build-founders.mjs)
      const traceWax = () => {
        ctx.beginPath();
        for (let i = 0; i < 120; i++) {
          const t = (i / 120) * Math.PI * 2;
          const r =
            58 +
            3 * Math.sin(5 * t + 0.6) +
            1.8 * Math.sin(11 * t + 1.9) +
            Math.sin(17 * t + 0.3) +
            7 * Math.exp(-(((t - 2.2) / 0.13) ** 2)) +
            5 * Math.exp(-(((t - 0.95) / 0.11) ** 2));
          const px = Math.cos(t) * r;
          const py = Math.sin(t) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      const waxGrad = ctx.createRadialGradient(-18, -24, 6, 0, 0, 68);
      waxGrad.addColorStop(0, '#E8474C');
      waxGrad.addColorStop(0.5, '#B5161D');
      waxGrad.addColorStop(1, '#7A0B10');
      traceWax();
      ctx.fillStyle = waxGrad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Recessed center medallion + beveled rim
      ctx.fillStyle = '#A9161C';
      ctx.beginPath();
      ctx.arc(0, 0, 45, 0, Math.PI * 2);
      ctx.fill();

      const rimGrad = ctx.createLinearGradient(-45, -45, 45, 45);
      rimGrad.addColorStop(0, '#F06A6E');
      rimGrad.addColorStop(0.5, '#B5161D');
      rimGrad.addColorStop(1, '#5E070B');
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Embossed inner relief drawn in 3 bevel passes (shadow, highlight, fill)
      const drawEmbossedMotif = (ox, oy, fillColor, alpha = 1) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.globalAlpha = alpha;
        drawCurvedArcText(ctx, 'FOUNDERS', 33, true, '700 9.2px "DM Sans", sans-serif', fillColor, 0.24);
        ctx.fillStyle = fillColor;
        ctx.font = '400 30px "Michroma", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('F', 0, -2);

        const drawLeaf = (deg) => {
          const rad = (deg * Math.PI) / 180;
          const lx = Math.cos(rad) * 29;
          const ly = Math.sin(rad) * 29;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(((deg + 90 + (deg > 90 ? 28 : -28)) * Math.PI) / 180);
          ctx.beginPath();
          ctx.ellipse(0, 0, 5.4, 2.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };
        for (let a = 120; a <= 172; a += 13) drawLeaf(a);
        for (let a = 60; a >= 8; a -= 13) drawLeaf(a);

        drawFounderBolt(ctx, 0.6, 23, 0.6, fillColor);
        ctx.restore();
      };

      drawEmbossedMotif(1.1, 1.3, '#5E080C', 1);
      drawEmbossedMotif(-0.8, -0.9, '#F47A7E', 0.72);
      drawEmbossedMotif(0, 0, '#A9161C', 1);

      // Soft glossy specular wax reflection
      ctx.save();
      ctx.translate(-26, -38);
      ctx.rotate(-0.558);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
      break;
    }

    case 'first_pressing': {
      // 24K Gold Vinyl Record ("1ST PRESSING") with fine grooves (iridescent radial cones in 3D shader!)
      const gold = makeGoldGradient(ctx, -74, -74, 74, 74);
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Concentric micro-grooves
      ctx.lineWidth = 0.85;
      for (let r = 36, k = 0; r <= 71; r += 2.3, k++) {
        ctx.strokeStyle = k % 2 ? 'rgba(255, 241, 184, 0.25)' : 'rgba(94, 66, 9, 0.34)';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Outer bevel strokes
      ctx.strokeStyle = '#5E4209';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 241, 184, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 72.5, 0, Math.PI * 2);
      ctx.stroke();

      // Center black record label
      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.arc(0, 0, 33, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = gold;
      ctx.font = '400 16px "Michroma", sans-serif';
      ctx.fillText('1ST', 0, -14);

      // Center spindle hole
      ctx.fillStyle = '#000000';
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F2EEE2';
      ctx.font = '700 8px "DM Sans", sans-serif';
      ctx.fillText('PRESSING', 0, 12);
      drawFounderBolt(ctx, 0.6, 24, 0.42, '#FFD43B');
      break;
    }

    case 'numero_uno': {
      // Mythic Gold Holo-Glitter #1 Foam Finger + NUMERO UNO ribbon banner
      const traceFoamFinger = () => {
        ctx.beginPath();
        ctx.roundRect(-34, -84, 32, 88, 16);
        ctx.roundRect(-46, -22, 92, 74, 24);
        ctx.roundRect(-38, 44, 76, 32, 5);
      };
      const traceThumb = () => {
        ctx.save();
        ctx.translate(-38, 13);
        ctx.rotate(-0.314);
        ctx.beginPath();
        ctx.roundRect(-22, -11, 44, 22, 11);
        ctx.restore();
      };

      ctx.save();
      ctx.rotate(-0.122);
      ctx.translate(4, -2);

      // White die-cut contour
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 22;
      ctx.lineJoin = 'round';
      traceFoamFinger();
      ctx.stroke();
      traceThumb();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      traceFoamFinger();
      ctx.fill();
      traceThumb();
      ctx.fill();

      // Bronze-gold outline
      ctx.fillStyle = '#5E4209';
      ctx.strokeStyle = '#5E4209';
      ctx.lineWidth = 7;
      traceFoamFinger();
      ctx.stroke();
      traceThumb();
      ctx.stroke();

      // Clipped gold metallic + pastel holo glitter body
      ctx.save();
      traceFoamFinger();
      ctx.save();
      ctx.translate(-38, 13);
      ctx.rotate(-0.314);
      ctx.roundRect(-22, -11, 44, 22, 11);
      ctx.restore();
      ctx.clip();

      ctx.fillStyle = makeGoldGradient(ctx, -72, -92, 62, 82);
      ctx.fillRect(-72, -92, 134, 174);

      const holoTint = ctx.createLinearGradient(-72, -92, 62, 82);
      holoTint.addColorStop(0, 'rgba(255, 158, 187, 0.25)');
      holoTint.addColorStop(0.35, 'rgba(255, 232, 133, 0.22)');
      holoTint.addColorStop(0.68, 'rgba(156, 255, 206, 0.22)');
      holoTint.addColorStop(1, 'rgba(212, 168, 255, 0.25)');
      ctx.fillStyle = holoTint;
      ctx.fillRect(-72, -92, 134, 174);

      // Cuff stripe
      ctx.fillStyle = '#141518';
      ctx.fillRect(-38, 52, 76, 4);

      // Deterministic glitter flecks + 4-point sparkles
      let uSeed = 20260001;
      const uRnd = () => ((uSeed = (uSeed * 1664525 + 1013904223) % 4294967296) / 4294967296);
      const pal = ['#FFFFFF', '#FFFFFF', '#FFF1B8', '#FFE885', '#FF9EBB', '#9ED8FF', '#9CFFCE'];
      for (let i = 0; i < 110; i++) {
        const gx = -62 + uRnd() * 110;
        const gy = -86 + uRnd() * 160;
        const gr = 0.8 + uRnd() * 1.5;
        ctx.fillStyle = pal[Math.floor(uRnd() * pal.length)];
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
      }
      const drawSpark = (sx, sy, sz) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(sx, sy - sz);
        ctx.lineTo(sx + sz * 0.28, sy - sz * 0.28);
        ctx.lineTo(sx + sz, sy);
        ctx.lineTo(sx + sz * 0.28, sy + sz * 0.28);
        ctx.lineTo(sx, sy + sz);
        ctx.lineTo(sx - sz * 0.28, sy + sz * 0.28);
        ctx.lineTo(sx - sz, sy);
        ctx.lineTo(sx - sz * 0.28, sy - sz * 0.28);
        ctx.closePath();
        ctx.fill();
      };
      drawSpark(-20, -60, 6);
      drawSpark(30, 30, 5);
      drawSpark(24, -10, 7);
      drawSpark(-30, 40, 4);
      drawSpark(-12, -30, 5);
      drawSpark(36, 8, 4);
      ctx.restore();

      // Bold #1 emblem
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '400 34px "Michroma", sans-serif';
      ctx.strokeStyle = '#141518';
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.strokeText('#1', 3, 13);
      ctx.fillStyle = '#E03131';
      ctx.fillText('#1', 3, 13);
      ctx.restore();

      // Foreground notched black & gold ribbon banner NUMERO UNO
      ctx.beginPath();
      ctx.moveTo(-112, 50);
      ctx.lineTo(112, 50);
      ctx.lineTo(101, 64);
      ctx.lineTo(112, 78);
      ctx.lineTo(-112, 78);
      ctx.lineTo(-101, 64);
      ctx.closePath();
      ctx.fillStyle = '#141518';
      ctx.fill();
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.fillStyle = '#FFD43B';
      ctx.font = '400 13px "Michroma", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('NUMERO UNO', 0, 64);

      drawFounderBadge(ctx, -90, -60);
      break;
    }

    default:
      break;
  }
}

export const DEFAULT_STICKER_RENDER_SCALE = 1.55;

export function resolveStickerTransform(item, globalScale = DEFAULT_STICKER_RENDER_SCALE) {
  const baseScale = typeof item === 'object' && Number.isFinite(item.scale) ? item.scale : 1;
  const scale = baseScale * globalScale;
  const rawX = typeof item === 'object' && Number.isFinite(item.x) ? item.x : 162;
  const rawY = typeof item === 'object' && Number.isFinite(item.y) ? item.y : 118;
  const rot = typeof item === 'object' && Number.isFinite(item.rot) ? item.rot : 0;
  // Soft edge margin so larger stickers never clip off the 768x1152 lid canvas
  const padX = Math.min(205, 118 * scale);
  const padY = Math.min(145, 76 * scale);
  const x = Math.max(padX, Math.min(768 - padX, rawX));
  const y = Math.max(padY, Math.min(1152 - padY, rawY));
  return { x, y, rot, scale };
}

/**
 * Renders a single collector sticker onto a crisp transparent 320x240 canvas
 * for real 3D slap-on / peel-press drop animations and live animated stickers in Cassette3D.
 */
/**
 * Renders a single collector sticker onto a crisp transparent 320x240 canvas
 * for real 3D slap-on / peel-press drop animations and live animated stickers in Cassette3D.
 * @param {string} stickerId
 * @param {unknown} [animState]
 * @param {{ name?: string, pulledAt?: string | Date | null } | null} [meta]
 */
export function createSingleStickerTexture(stickerId, animState = null, meta = null) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 320, 240);
  ctx.save();
  ctx.translate(160, 120);
  drawCollectorSticker(ctx, stickerId, animState, meta);
  ctx.restore();
  return configureTexture(canvas, true);
}

/**
 * Redraws an existing 320x240 single-sticker CanvasTexture in-place when its discrete animation frame changes.
 */
export function redrawSingleStickerTexture(tex, stickerId, animState = null, meta = null) {
  const canvas = tex?.image;
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width * 0.5, canvas.height * 0.5);
  drawCollectorSticker(ctx, stickerId, animState, meta);
  ctx.restore();
  tex.needsUpdate = true;
}

/**
 * Renders 2 dashed empty sticker slots onto free safe zones of the 768x1152 outer case lid.
 * Shown exclusively during Tutorial Pause D so the player visually grasps the "1/3 stickers" capacity.
 */
export function createGhostSlotsOverlayTexture(tape = null) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1152;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 768, 1152);

  const stickers = Array.isArray(tape?.stickers) ? tape.stickers : [];
  const usedZones = new Set(
    stickers.map((item) => (typeof item === 'object' && item?.zone ? item.zone : null)).filter(Boolean),
  );
  const usedPts = stickers
    .map((item) => (typeof item === 'object' && Number.isFinite(item?.x) ? { x: item.x, y: item.y } : null))
    .filter(Boolean);

  // Pick 2 well-spaced free safe zones (prefer bottom_left & bottom_right, then top_left / top_right)
  const preferredOrder = ['bottom_left', 'bottom_right', 'top_left', 'top_right', 'mid_left', 'mid_right'];
  const candidates = preferredOrder
    .map((id) => STICKER_SAFE_ZONES.find((z) => z.id === id))
    .filter((z) => z && !usedZones.has(z.id));

  const picked = [];
  for (const z of candidates) {
    if (picked.length >= 2) break;
    const farFromUsed = usedPts.every((p) => (z.cx - p.x) ** 2 + (z.cy - p.y) ** 2 >= 260 * 260);
    const farFromPicked = picked.every((p) => (z.cx - p.cx) ** 2 + (z.cy - p.cy) ** 2 >= 260 * 260);
    if (farFromUsed && farFromPicked) picked.push(z);
  }
  while (picked.length < 2 && candidates.length > picked.length) {
    const next = candidates.find((c) => !picked.includes(c));
    if (!next) break;
    picked.push(next);
  }

  picked.forEach((zone, i) => {
    ctx.save();
    ctx.translate(zone.cx, zone.cy);
    ctx.rotate(i === 0 ? 0.07 : -0.06);

    ctx.fillStyle = 'rgba(232, 230, 225, 0.07)';
    ctx.strokeStyle = 'rgba(232, 230, 225, 0.85)';
    ctx.lineWidth = 7;
    ctx.setLineDash([20, 14]);
    ctx.beginPath();
    ctx.roundRect(-130, -78, 260, 156, 20);
    ctx.fill();
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(232, 230, 225, 0.48)';
    ctx.font = '400 54px "VT323", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', 0, 2);

    ctx.restore();
  });

  return configureTexture(canvas, true);
}

function drawSerialStampSticker(ctx, serial, holo = 'none') {
  const isDarkGold = holo === 'gold' || holo === 'glitch' || holo === 'halloween';
  ctx.fillStyle = isDarkGold ? '#1A1407' : 'rgba(255, 255, 255, 0.94)';
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 10;
  ctx.fillRect(-132, -34, 264, 68);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = isDarkGold ? '#FFD43B' : '#C0392B';
  ctx.lineWidth = 6;
  ctx.strokeRect(-132, -34, 264, 68);
  ctx.fillStyle = isDarkGold ? '#FFD43B' : '#C0392B';
  ctx.font = '400 46px "VT323", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`No. ${serial}`, 0, 2);
}

/**
 * Renders the Limited Edition Serial Stamp ("No. 042/500") onto a crisp transparent
 * 320x240 canvas matching createSingleStickerTexture so it slaps onto the case in Stage 3.
 */
export function createSerialStampStickerTexture(serial, holo = 'none') {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 320, 240);
  ctx.save();
  ctx.translate(160, 120);
  drawSerialStampSticker(ctx, serial, holo);
  ctx.restore();
  return configureTexture(canvas, true);
}

// Piste D lid stamp positions (768×1152): kept near left/right edges so poster center stays unobstructed
export const UPGRADED_STAMP_POS = { x: 178, y: 768, rot: -0.157 }; // left edge, lower third
export const ERASED_STAMP_POS = { x: 204, y: 836, rot: -0.122 };   // -7 deg (DERNIÈRE SÉANCE, left edge)
export const UPCOMING_TAG_POS = { x: 626, y: 114, rot: 0.07 };     // +4 deg orange pre-release tag, top-right edge

export function resolvePreReleaseTagTransform(tape) {
  const stickers = Array.isArray(tape?.stickers) ? tape.stickers : [];
  let topRightOccupied = false;
  for (const item of stickers) {
    const id = typeof item === 'string' ? item : item?.id;
    if (!STICKER_CATALOG[id]) continue;
    if (typeof item === 'object' && item?.zone === 'top_right') {
      topRightOccupied = true;
      break;
    }
  }
  return {
    x: topRightOccupied ? 142 : UPCOMING_TAG_POS.x,
    y: UPCOMING_TAG_POS.y,
    rot: UPCOMING_TAG_POS.rot,
    scale: 1,
  };
}

/**
 * Renders the permanent orange pre-release tag ("EN SALLE ...") onto a crisp transparent
 * 320x240 canvas matching createSingleStickerTexture so it slaps onto the case in Stage 3.
 */
export function createPreReleaseStickerTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 240;
  const releaseTag = formatFrenchReleaseTag(resolveEffectiveReleaseDate(tape), true) || 'MER. PROCHAIN';
  const draw = (ctx) => {
    ctx.clearRect(0, 0, 320, 240);
    ctx.save();
    ctx.translate(160, 120);
    drawUpcomingPriceTag(ctx, releaseTag);
    ctx.restore();
  };
  draw(canvas.getContext('2d'));
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

/**
 * Renders Émile's promotional SubBadger™ sticker onto a crisp transparent 320x240 canvas
 * matching createSingleStickerTexture so it peels & slaps onto the case in Stage 3.
 */
export function createSubBadgerPromoStickerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 240;
  const draw = (ctx) => {
    ctx.clearRect(0, 0, 320, 240);
    ctx.save();
    ctx.translate(160, 120);
    drawSubBadgerPromoSticker(ctx);
    ctx.restore();
  };
  draw(canvas.getContext('2d'));
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

export function formatErasedDateLabel(erasedDate, erasedAt) {
  if (erasedDate && typeof erasedDate === 'string' && erasedDate.trim()) {
    return erasedDate.trim().toUpperCase();
  }
  if (erasedAt) {
    const d = new Date(erasedAt);
    if (!Number.isNaN(d.getTime())) {
      const day = String(d.getUTCDate()).padStart(2, '0');
      const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      return `${day} ${months[d.getUTCMonth()] || 'NOV'} ${d.getUTCFullYear()}`;
    }
  }
  return '';
}

function drawUpgradedStamp(ctx, earlyFrom) {
  const UP_INK = '#2F8F4E';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(242, 238, 226, 0.96)';
  ctx.beginPath();
  ctx.roundRect(-146, -54, 292, 108, 10);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = UP_INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(-146, -54, 292, 108, 10);
  ctx.stroke();

  ctx.lineWidth = 2.6;
  ctx.strokeRect(-134, -42, 268, 84);

  ctx.fillStyle = UP_INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 26px "Michroma", sans-serif';
  ctx.fillText('UPGRADED', 0, -14);
  ctx.font = '400 40px "VT323", monospace';
  ctx.fillText(`— was ${earlyFrom}`, 0, 22);
  ctx.restore();
}

function drawErasedStamp(ctx, erasedDate) {
  drawDerniereSeanceStamp(ctx, formatFrenchStampDate(erasedDate));
}

/**
 * Standalone mechanical stamp textures for 3D slap-on animations (RE-RECORD & ERASED).
 */
export function createUpgradedStampTexture(earlyFrom = 'C') {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 180;
  const draw = (ctx) => {
    ctx.clearRect(0, 0, 360, 180);
    ctx.save();
    ctx.translate(180, 90);
    drawUpgradedStamp(ctx, earlyFrom);
    ctx.restore();
  };
  draw(canvas.getContext('2d'));
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

export function createErasedStampTexture(erasedDate = '') {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 240;
  const label = formatErasedDateLabel(erasedDate, null);
  const draw = (ctx) => {
    ctx.clearRect(0, 0, 560, 240);
    ctx.save();
    ctx.translate(280, 120);
    drawErasedStamp(ctx, label);
    ctx.restore();
  };
  draw(canvas.getContext('2d'));
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

/**
 * Generates the transparent high-DPI sticker layer pasted directly onto the OUTER 3D JEWEL CASE LID.
 * Strictly respects user decisions:
 *   - NO redundant case finish text stickers ("FOIL CASE", "PRISMA", "GOLD EDITION") — 3D material is explicit!
 *   - Random/seasonal/retro stickers placed in safe zones with randomized jitter & rotation
 *   - Mechanical stamps: Serial ("No. 042/500"), Early Pull ("UPGRADED — was C"), Lost Media ("ERASED" + date)
 */
function drawSubBadgerPromoSticker(ctx) {
  const w = 266;
  const h = 104;
  // Soft sticker drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(20, 14, 24, 0.36)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;
  // Die-cut cream paper rim
  ctx.fillStyle = '#fff6e2';
  ctx.beginPath();
  ctx.roundRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16, 20);
  ctx.fill();
  ctx.restore();

  // Dark aubergine hi-fi badge body (same palette as Émile's workshop plaque)
  ctx.fillStyle = TONS_LOGO.plaque;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 14);
  ctx.fill();

  // Subtle retro inner accent frame
  ctx.strokeStyle = 'rgba(255, 241, 207, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 10);
  ctx.stroke();

  // Official hand-traced SubBadger™ logo (single source: traceSubBadger.ts)
  dessinerLogo(ctx, 0, -6, 224);

  // Small promotional baseline in Émile's hi-fi style
  ctx.fillStyle = TONS_LOGO.onde;
  ctx.font = '700 13px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BASSES ARTISANALES · CABINE', 0, 34);

  // Subtle glossy diagonal sheen
  const sheen = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.42, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 14);
  ctx.fill();
}

export function createCaseStickerOverlayTexture(
  tape,
  {
    skipDecorative = false,
    skipAnimated = false,
    skipBespoke3D = false,
    skipSerial = false,
    skipPreRelease = false,
    skipSubBadger = false,
    skipUpgraded = false,
    skipErased = false,
  } = {},
) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1152;
  const holo = tape.holo || 'none';
  const globalScale = Number.isFinite(tape.stickerScaleMult)
    ? tape.stickerScaleMult
    : DEFAULT_STICKER_RENDER_SCALE;
  const erasedDate = formatErasedDateLabel(tape.erasedDate, tape.erasedAt);

  const draw = (ctx) => {
    ctx.clearRect(0, 0, 768, 1152);

    // 1. Collector / Game Stickers placed in safe zones
    const stickers = skipDecorative ? [] : Array.isArray(tape.stickers) ? tape.stickers : [];
    const occupiedZones = new Set();
    for (const item of stickers) {
      const id = typeof item === 'string' ? item : item.id;
      if (!STICKER_CATALOG[id]) continue;
      if (typeof item === 'object' && item?.zone) occupiedZones.add(item.zone);
      if (skipAnimated && ANIMATED_STICKER_IDS.has(id)) continue;
      if (skipBespoke3D && BESPOKE_3D_STICKER_IDS.has(id)) continue;
      const { x, y, rot, scale } = resolveStickerTransform(item, globalScale);
      const itemMeta = {
        pulledAt: tape?.pulledAt,
        name: typeof item === 'object' ? item?.name || item?.paramValue || item?.param_value || null : null,
      };

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      drawCollectorSticker(ctx, id, null, itemMeta);
      ctx.restore();
    }

    // 2. Limited Serial collector stamp ("No. 042/500") pasted ON THE CASE (bottom-right safe slot)
    if (tape.serial && !skipSerial) {
      ctx.save();
      ctx.translate(580, 1006);
      ctx.rotate(-0.1);
      drawSerialStampSticker(ctx, tape.serial, holo);
      ctx.restore();
    }

    // 3. Early Pull mechanical stamp ("UPGRADED — was X") pasted ON THE CASE (§3.3)
    if (tape.earlyFrom && !skipUpgraded) {
      ctx.save();
      ctx.translate(UPGRADED_STAMP_POS.x, UPGRADED_STAMP_POS.y);
      ctx.rotate(UPGRADED_STAMP_POS.rot);
      drawUpgradedStamp(ctx, tape.earlyFrom);
      ctx.restore();
    }

    // 4. Permanent orange pre-release sticker (stays on the case once pulled before release;
    //    if the film's release date is moved/postponed, we simply show the updated date).
    const filmStatus = String(tape.filmStatus || tape.film_status || '').toUpperCase();
    const isArchived = Boolean(tape.lost) || filmStatus === 'ARCHIVED';
    const showPreReleaseTag = hasPreReleaseTag(tape);

    if (showPreReleaseTag && !skipErased && !skipPreRelease) {
      // Stay on right or left edge — never top_center over the poster title
      const tagTf = resolvePreReleaseTagTransform(tape);
      const releaseTag = formatFrenchReleaseTag(resolveEffectiveReleaseDate(tape), true) || 'MER. PROCHAIN';
      ctx.save();
      ctx.translate(tagTf.x, tagTf.y);
      ctx.rotate(tagTf.rot);
      drawUpcomingPriceTag(ctx, releaseTag);
      ctx.restore();
    }

    const hasUpgradedOnLeft = Boolean(tape.earlyFrom && !skipUpgraded);

    // 5. ARCHIVED ("DERNIÈRE SÉANCE" + French date) purple card stamp ON THE CASE (replaces ERASED)
    if (isArchived && !skipErased) {
      const stampDate = formatFrenchStampDate(tape.lastShowingDate || tape.erasedDate || tape.erasedAt || erasedDate);
      ctx.save();
      ctx.translate(hasUpgradedOnLeft ? 564 : ERASED_STAMP_POS.x, ERASED_STAMP_POS.y);
      ctx.rotate(ERASED_STAMP_POS.rot);
      drawDerniereSeanceStamp(ctx, stampDate);
      ctx.restore();
    }

    // 6. Émile's decorative promotional SubBadger™ sticker (pasted on every cassette crafted at his workshop)
    if (hasSubBadgerPromo(tape) && !skipSubBadger) {
      ctx.save();
      ctx.translate(574, 178);
      ctx.rotate(-0.11);
      drawSubBadgerPromoSticker(ctx);
      ctx.restore();
    }
  };

  draw(canvas.getContext('2d'));
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

/**
 * Generates an RGB FX mask texture (256x384, exact 1/3 UV mirror of the 768x1152 sticker lid)
 * for dynamic 3D tilt-reactive sticker finishes in Cassette3D:
 *   R = Specular gloss / reflective / 24K gold foil sweep
 *   G = Rainbow holographic / mirror / lenticular iridescence
 *   B = Emissive phosphorescent / LCD / glitter sparkle pulse
 * Returns null if the tape has no FX stickers (zero extra draw calls).
 */
const STICKER_FX_CHANNELS = {
  ...GAME_STICKER_FX_CHANNELS,
  staff_pick: [215, 0, 0],
  viral_alert: [255, 0, 0],
  deal_with_it: [120, 230, 0],
  hologram: [190, 255, 0],
  midnight_show: [40, 0, 255],
  seen_it: [110, 200, 0],
  golden_spool: [255, 70, 80],
  vip_member: [220, 220, 40],
  master_tape: [220, 255, 255],
  loading: [40, 0, 160],
  beta_tester: [35, 0, 155],
  numero_uno: [235, 240, 255],
  god_pull: [190, 255, 160],
  day_one: [220, 40, 60],
  certified: [240, 40, 60],
  winter: [160, 110, 80],
  summer: [160, 60, 0],
  sakura: [150, 90, 0],
};

function traceStickerFxSilhouette(ctx, id) {
  if (traceGameStickerFxSilhouette(ctx, id)) return;
  ctx.beginPath();
  switch (id) {
    case 'staff_pick':
      drawStar(ctx, 0, 0, 18, 66, 58);
      break;
    case 'viral_alert':
      ctx.moveTo(0, -64);
      ctx.lineTo(74, 52);
      ctx.lineTo(-74, 52);
      ctx.closePath();
      break;
    case 'deal_with_it':
      ctx.roundRect(-100, -34, 200, 34, 6);
      break;
    case 'err_404':
      ctx.roundRect(-102, -58, 204, 116, 10);
      break;
    case 'hologram':
      ctx.ellipse(0, 0, 96, 64, 0, 0, Math.PI * 2);
      break;
    case 'midnight_show':
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      break;
    case 'seen_it':
      ctx.arc(0, 0, 64, 0, Math.PI * 2);
      break;
    case 'golden_spool':
      ctx.arc(-22, -8, 62, 0, Math.PI * 2);
      break;
    case 'vip_member':
      ctx.roundRect(-112, -70, 224, 140, 12);
      break;
    case 'master_tape':
      ctx.rotate(-0.087);
      ctx.roundRect(-124, -33, 248, 66, 6);
      break;
    case 'pixel_heart':
      ctx.arc(0, -6, 54, 0, Math.PI * 2);
      break;
    case 'loading':
      ctx.roundRect(-112, -36, 224, 72, 10);
      break;
    case 'beta_tester':
      ctx.roundRect(-112, -34, 224, 90, 6);
      break;
    case 'og':
      ctx.roundRect(-94, -52, 188, 82, 22);
      break;
    case 'founders_seal':
      ctx.arc(0, -12, 58, 0, Math.PI * 2);
      break;
    case 'first_pressing':
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      break;
    case 'numero_uno':
      ctx.rotate(-0.122);
      ctx.roundRect(-48, -86, 104, 158, 26);
      break;
    case 'rec':
      ctx.arc(-64, 0, 18, 0, Math.PI * 2);
      break;
    case 'god_pull':
      ctx.roundRect(-118, -38, 236, 76, 38);
      break;
    case 'certified':
      drawStar(ctx, 0, 0, 16, 68, 57);
      break;
    default:
      ctx.roundRect(-110, -42, 220, 84, 16);
      break;
  }
}

export function createCaseStickerFxMaskTexture(tape) {
  const stickers = Array.isArray(tape.stickers) ? tape.stickers : [];
  const fxItems = stickers.filter((item) => {
    const id = typeof item === 'string' ? item : item.id;
    return Boolean(STICKER_FX_CHANNELS[id]);
  });
  if (fxItems.length === 0) return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 384);

  const globalScale = Number.isFinite(tape.stickerScaleMult)
    ? tape.stickerScaleMult
    : DEFAULT_STICKER_RENDER_SCALE;

  ctx.save();
  ctx.scale(1 / 3, 1 / 3);
  for (const item of fxItems) {
    const id = typeof item === 'string' ? item : item.id;
    const [r, g, b] = STICKER_FX_CHANNELS[id];
    const { x, y, rot, scale } = resolveStickerTransform(item, globalScale);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    traceStickerFxSilhouette(ctx, id);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// =============================================================================
// BESPOKE 3D MATERIAL STICKER ASSET BUILDERS
// (founders_seal wax relief, first_pressing gold vinyl, og velvet flock, pixel_heart epoxy dome)
// =============================================================================

const BESPOKE_W = 512;
const BESPOKE_H = 384;
const BESPOKE_SCALE = 1.6; // Maps logical 320x240 sticker frame onto crisp 512x384 textures

function smoothstepJS(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Fast separable 2D box blur on a Float32Array (2 passes approximate a smooth Gaussian).
 */
function smoothFloatField(src, w, h, radius) {
  const tmp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const diam = radius * 2 + 1;
  const inv = 1 / diam;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += src[row + Math.max(0, Math.min(w - 1, k))];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum * inv;
      const removeIdx = Math.max(0, x - radius);
      const addIdx = Math.min(w - 1, x + radius + 1);
      sum += src[row + addIdx] - src[row + removeIdx];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += tmp[Math.max(0, Math.min(h - 1, k)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum * inv;
      const removeY = Math.max(0, y - radius);
      const addY = Math.min(h - 1, y + radius + 1);
      sum += tmp[addY * w + x] - tmp[removeY * w + x];
    }
  }
  return dst;
}

/**
 * Exact O(W*H) 2D Euclidean Distance Transform (Felzenszwalb & Huttenlocher).
 * Returns pixel distance to nearest outside (0) pixel for every inside (1) pixel.
 */
function computeEuclideanDistanceField(insideMask, w, h) {
  const INF = 1e12;
  const nMax = Math.max(w, h);
  const f = new Float32Array(nMax);
  const d = new Float32Array(nMax);
  const v = new Int32Array(nMax);
  const z = new Float32Array(nMax + 1);

  const edt1d = (len) => {
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      const dq = q - v[k];
      d[q] = dq * dq + f[v[k]];
    }
  };

  const grid = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    grid[i] = insideMask[i] ? INF : 0;
  }

  // Transform along columns
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(h);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }

  // Transform along rows
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[row + x];
    edt1d(w);
    for (let x = 0; x < w; x++) grid[row + x] = Math.sqrt(d[x]);
  }

  return grid;
}

/**
 * Generates a linear tangent-space normal map CanvasTexture from a Float32 heightfield (0..1).
 * Matches Three.js PlaneGeometry UVs (flipY = true: +u = +X, +v = +Y = -canvasY).
 */
function createNormalMapTextureFromHeight(heightField, w, h, strength = 10.0) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const out = img.data;

  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1) * w;
    const y0 = y * w;
    const yp = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(w - 1, x + 1);

      const tl = heightField[ym + xm];
      const t = heightField[ym + x];
      const tr = heightField[ym + xp];
      const l = heightField[y0 + xm];
      const r = heightField[y0 + xp];
      const bl = heightField[yp + xm];
      const b = heightField[yp + x];
      const br = heightField[yp + xp];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * 0.25;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * 0.25;

      let nx = -dx * strength;
      let ny = dy * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y0 + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function configureLinearMaskTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Bespoke 3D Asset Builder #1: `founders_seal` — Cire à cacheter
 * Produces high-res albedo, real sculpted heightfield (melted wax rim + pressed medallion basin
 * + embossed FOUNDERS/F/laurel/bolt relief), tangent-space normal map, and material mask.
 */
export function createFoundersSeal3DAssets() {
  const W = BESPOKE_W;
  const H = BESPOKE_H;
  const S = BESPOKE_SCALE;

  const waxRadiusAt = (t) =>
    58 +
    3 * Math.sin(5 * t + 0.6) +
    1.8 * Math.sin(11 * t + 1.9) +
    Math.sin(17 * t + 0.3) +
    7 * Math.exp(-(((t - 2.2) / 0.13) ** 2)) +
    5 * Math.exp(-(((t - 0.95) / 0.11) ** 2));

  const traceWaxBlob = (ctx) => {
    ctx.beginPath();
    for (let i = 0; i < 160; i++) {
      const t = (i / 160) * Math.PI * 2;
      const r = waxRadiusAt(t);
      const px = Math.cos(t) * r;
      const py = Math.sin(t) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  const drawSealMotif = (ctx, fillStyle) => {
    ctx.save();
    drawCurvedArcText(ctx, 'FOUNDERS', 32.5, true, '700 9.6px "DM Sans", sans-serif', fillStyle, 0.24);
    ctx.fillStyle = fillStyle;
    ctx.font = '400 31px "Michroma", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('F', 0, -2);

    const drawLeaf = (deg) => {
      const rad = (deg * Math.PI) / 180;
      const lx = Math.cos(rad) * 29;
      const ly = Math.sin(rad) * 29;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(((deg + 90 + (deg > 90 ? 28 : -28)) * Math.PI) / 180);
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.6, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    for (let a = 120; a <= 172; a += 13) drawLeaf(a);
    for (let a = 60; a >= 8; a -= 13) drawLeaf(a);

    drawFounderBolt(ctx, 0.6, 23, 0.62, fillStyle);
    ctx.restore();
  };

  // 1. Render pressed-in relief motif to extract smooth sculpted heightfield
  const motifCanvas = document.createElement('canvas');
  motifCanvas.width = W;
  motifCanvas.height = H;
  const mctx = motifCanvas.getContext('2d');
  mctx.save();
  mctx.translate(W * 0.5, H * 0.5);
  mctx.scale(S, S);
  mctx.translate(0, -12);
  drawSealMotif(mctx, '#FFFFFF');
  mctx.restore();

  const motifPixels = mctx.getImageData(0, 0, W, H).data;
  const motifRaw = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    motifRaw[i] = motifPixels[i * 4 + 3] / 255;
  }
  const motifBevel = smoothFloatField(smoothFloatField(motifRaw, W, H, 2), W, H, 2);

  // 2. Build full wax heightfield + material mask channels
  const heightData = new Float32Array(W * H);
  const waxMaskArr = new Float32Array(W * H);
  const reliefMaskArr = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const ly = (y - H * 0.5) / S + 12;
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const lx = (x - W * 0.5) / S;
      const dist = Math.hypot(lx, ly);
      let t = Math.atan2(ly, lx);
      if (t < 0) t += Math.PI * 2;
      const outerR = waxRadiusAt(t);
      const edgeDist = outerR - dist;

      if (edgeDist > 0) {
        const wMask = smoothstepJS(0, 1.4, edgeDist);
        waxMaskArr[row + x] = wMask;

        // Plump molten wax meniscus rising cleanly from lid up to outer ridge
        const outerRoll = smoothstepJS(0, 9.0, edgeDist);
        const meniscus = Math.sqrt(Math.max(0, 1 - (1 - outerRoll) * (1 - outerRoll)));

        // Pressed-in circular stamp basin (r < 44.5) with crisp concave wall at r = 43..47
        const rimStep = smoothstepJS(42.2, 47.0, dist);
        // Subtle organic molten wax swell along outer collar
        const collarWave = 0.03 * Math.sin(5 * t + 0.6) + 0.02 * Math.cos(3 * t - 0.8);
        const outerHeight = (0.9 + collarWave) * meniscus;

        // Recessed medallion floor + raised embossed relief motif
        const idx = row + x;
        const motifElev = Math.min(1, motifBevel[idx] * 0.85 + motifRaw[idx] * 0.25);
        // Subtle raised double ring inside stamp rim
        const innerRing = Math.exp(-Math.pow((dist - 40.5) / 1.5, 2)) * 0.14;
        const basinHeight = (0.38 + motifElev * 0.48 + innerRing) * meniscus;

        const hVal = basinHeight * (1 - rimStep) + outerHeight * rimStep;
        heightData[idx] = Math.max(0, Math.min(1, hVal));
        reliefMaskArr[idx] = Math.max(0, Math.min(1, rimStep * 0.72 + motifElev * 0.95 + innerRing));
      }
    }
  }

  // Slight final smoothing pass only to eliminate any sub-pixel aliasing while keeping crisp bevels
  const heightSmooth = smoothFloatField(heightData, W, H, 1);
  const normalMap = createNormalMapTextureFromHeight(heightSmooth, W, H, 13.5);

  // 3. Albedo color map (ribbons + rich crimson sealing wax + subtle recessed cavity AO)
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');
  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(S, S);
  ctx.translate(0, -12);

  const gold = makeGoldGradient(ctx, -54, 24, 54, 96);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  // Swallowtail ribbons behind wax
  ctx.fillStyle = '#141518';
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-30, 24);
  ctx.lineTo(-8, 32);
  ctx.lineTo(-30, 96);
  ctx.lineTo(-40, 84);
  ctx.lineTo(-54, 90);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(30, 24);
  ctx.lineTo(8, 32);
  ctx.lineTo(30, 96);
  ctx.lineTo(40, 84);
  ctx.lineTo(54, 90);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rich crimson wax body
  const waxGrad = ctx.createRadialGradient(-16, -20, 6, 0, 0, 68);
  waxGrad.addColorStop(0, '#D9262E');
  waxGrad.addColorStop(0.55, '#AE131A');
  waxGrad.addColorStop(1, '#75090E');
  traceWaxBlob(ctx);
  ctx.fillStyle = waxGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Slightly deeper pressed-in medallion cavity tint + soft AO ring at stamp wall
  ctx.fillStyle = '#9D1118';
  ctx.beginPath();
  ctx.arc(0, 0, 44.5, 0, Math.PI * 2);
  ctx.fill();

  const grooveAO = ctx.createRadialGradient(0, 0, 38, 0, 0, 47);
  grooveAO.addColorStop(0, 'rgba(70, 4, 8, 0)');
  grooveAO.addColorStop(0.65, 'rgba(65, 3, 7, 0.42)');
  grooveAO.addColorStop(0.86, 'rgba(255, 110, 115, 0.16)');
  grooveAO.addColorStop(1, 'rgba(70, 4, 8, 0)');
  ctx.fillStyle = grooveAO;
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fill();

  // Subtle AO crevice under the embossed relief so the pressed motif has rich depth in all lighting
  ctx.save();
  ctx.shadowColor = 'rgba(58, 3, 6, 0.58)';
  ctx.shadowBlur = 3.2;
  drawSealMotif(ctx, '#BA1920');
  ctx.restore();
  ctx.restore();

  // 4. Material mask texture (R = wax, G = gold ribbon trim, B = embossed elevation)
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const kctx = maskCanvas.getContext('2d');
  kctx.fillStyle = '#000000';
  kctx.fillRect(0, 0, W, H);

  // Draw gold ribbon trim into green channel first
  kctx.save();
  kctx.translate(W * 0.5, H * 0.5);
  kctx.scale(S, S);
  kctx.translate(0, -12);
  kctx.strokeStyle = '#00FF00';
  kctx.lineWidth = 3.0;
  kctx.lineJoin = 'round';
  kctx.beginPath();
  kctx.moveTo(-30, 24);
  kctx.lineTo(-8, 32);
  kctx.lineTo(-30, 96);
  kctx.lineTo(-40, 84);
  kctx.lineTo(-54, 90);
  kctx.closePath();
  kctx.stroke();
  kctx.beginPath();
  kctx.moveTo(30, 24);
  kctx.lineTo(8, 32);
  kctx.lineTo(30, 96);
  kctx.lineTo(40, 84);
  kctx.lineTo(54, 90);
  kctx.closePath();
  kctx.stroke();
  kctx.restore();

  const maskImg = kctx.getImageData(0, 0, W, H);
  const md = maskImg.data;
  for (let i = 0; i < W * H; i++) {
    const wVal = waxMaskArr[i];
    md[i * 4] = Math.round(wVal * 255);
    if (wVal > 0.5) md[i * 4 + 1] = 0; // wax sits over ribbons
    md[i * 4 + 2] = Math.round(reliefMaskArr[i] * 255);
    md[i * 4 + 3] = 255;
  }
  kctx.putImageData(maskImg, 0, 0);

  return {
    map: configureTexture(colorCanvas, true),
    normalMap,
    maskMap: configureLinearMaskTexture(maskCanvas),
    heightData: heightSmooth,
    width: W,
    height: H,
  };
}

/**
 * Bespoke 3D Asset Builder #2: `first_pressing` — Sillons irisés
 * Crisp 1.6x supersampled 24K gold vinyl disc with micro-grooves and black/gold center label
 * paired with a full-disc rotating rainbow diffraction shader in Cassette3D.
 */
export function createFirstPressing3DAssets() {
  const W = BESPOKE_W;
  const H = BESPOKE_H;
  const S = BESPOKE_SCALE;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(S, S);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  const gold = makeGoldGradient(ctx, -74, -74, 74, 74);
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Fine concentric micro-grooves across the playing band (r = 35..71.5)
  ctx.lineWidth = 0.78;
  for (let r = 35.5, k = 0; r <= 71.5; r += 1.9, k++) {
    ctx.strokeStyle = k % 2 ? 'rgba(255, 245, 198, 0.30)' : 'rgba(84, 56, 6, 0.40)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer bevel rim
  ctx.strokeStyle = '#5E4209';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 241, 184, 0.72)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 72.4, 0, Math.PI * 2);
  ctx.stroke();

  // Black center record label
  ctx.fillStyle = '#141518';
  ctx.beginPath();
  ctx.arc(0, 0, 33, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = gold;
  ctx.font = '400 16px "Michroma", sans-serif';
  ctx.fillText('1ST', 0, -14);

  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#FFD43B';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F2EEE2';
  ctx.font = '700 8px "DM Sans", sans-serif';
  ctx.fillText('PRESSING', 0, 12);
  drawFounderBolt(ctx, 0.6, 24, 0.42, '#FFD43B');

  ctx.restore();
  return {
    map: configureTexture(canvas, true),
    width: W,
    height: H,
  };
}

/**
 * Bespoke 3D Asset Builder #3: `og` — Flocage velours
 * Produces crisp 1.6x albedo + pixel-exact RGB material mask:
 *   R = strictly interior of "OG" velvet letter glyphs
 *   G = metallic gold outline around "OG" + pill border & lightning bolt
 *   B = soft inner cushion edge of the flocked "OG" letters
 */
export function createOgVelvet3DAssets() {
  const W = BESPOKE_W;
  const H = BESPOKE_H;
  const S = BESPOKE_SCALE;

  // 1. Albedo color map (clean obsidian base inside OG — dynamic velvet flock sheen runs in 3D shader)
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');
  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(S, S);

  const gold = makeGoldGradient(ctx, -96, -54, 96, 54);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 94px "Michroma", sans-serif';

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  // Thick white die-cut contour
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 20;
  ctx.lineJoin = 'round';
  ctx.strokeText('OG', 0, -10);
  ctx.beginPath();
  ctx.roundRect(-76, 34, 152, 26, 13);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillText('OG', 0, -10);
  ctx.fill();

  // Metallic gold outline around OG
  ctx.strokeStyle = gold;
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.strokeText('OG', 0, -10);

  // Pure deep velvet obsidian base inside OG
  ctx.fillStyle = '#131218';
  ctx.fillText('OG', 0, -10);

  // Bottom black/gold pill
  ctx.fillStyle = '#141518';
  ctx.beginPath();
  ctx.roundRect(-76, 34, 152, 26, 13);
  ctx.fill();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawFounderBolt(ctx, -56, 47, 0.55, '#FFD43B');
  ctx.fillStyle = '#FFD43B';
  ctx.font = '700 10.5px "DM Sans", sans-serif';
  ctx.fillText('SINCE DAY ONE', 8, 47);
  ctx.restore();

  // 2. Pixel-exact OG velvet letter mask (R) + inner soft cushion (B)
  const letterCanvas = document.createElement('canvas');
  letterCanvas.width = W;
  letterCanvas.height = H;
  const lctx = letterCanvas.getContext('2d');
  lctx.save();
  lctx.translate(W * 0.5, H * 0.5);
  lctx.scale(S, S);
  lctx.textAlign = 'center';
  lctx.textBaseline = 'middle';
  lctx.font = '400 94px "Michroma", sans-serif';
  lctx.fillStyle = '#FFFFFF';
  lctx.fillText('OG', 0, -10);
  lctx.restore();

  const letterData = lctx.getImageData(0, 0, W, H).data;
  const letterRaw = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    letterRaw[i] = letterData[i * 4 + 3] / 255;
  }
  // Blurred version gives smooth interior distance (lower along fuzzy edges, 1 in stroke center)
  const letterInner = smoothFloatField(smoothFloatField(letterRaw, W, H, 4), W, H, 3);

  // 3. Gold metallic outline & pill trim mask (G)
  const goldCanvas = document.createElement('canvas');
  goldCanvas.width = W;
  goldCanvas.height = H;
  const gctx = goldCanvas.getContext('2d');
  gctx.save();
  gctx.translate(W * 0.5, H * 0.5);
  gctx.scale(S, S);
  gctx.textAlign = 'center';
  gctx.textBaseline = 'middle';
  gctx.font = '400 94px "Michroma", sans-serif';
  gctx.strokeStyle = '#FFFFFF';
  gctx.lineWidth = 7.4;
  gctx.lineJoin = 'round';
  gctx.strokeText('OG', 0, -10);
  gctx.beginPath();
  gctx.roundRect(-76, 34, 152, 26, 13);
  gctx.lineWidth = 2.6;
  gctx.stroke();
  drawFounderBolt(gctx, -56, 47, 0.55, '#FFFFFF');
  gctx.restore();

  const goldData = gctx.getImageData(0, 0, W, H).data;

  // Pack RGB mask
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const kctx = maskCanvas.getContext('2d');
  const maskImg = kctx.createImageData(W, H);
  const md = maskImg.data;
  for (let i = 0; i < W * H; i++) {
    const rVal = letterRaw[i];
    const gVal = (goldData[i * 4 + 3] / 255) * (1 - rVal); // gold rim strictly outside black velvet
    const bVal = letterInner[i] * rVal;
    md[i * 4] = Math.round(rVal * 255);
    md[i * 4 + 1] = Math.round(gVal * 255);
    md[i * 4 + 2] = Math.round(bVal * 255);
    md[i * 4 + 3] = 255;
  }
  kctx.putImageData(maskImg, 0, 0);

  return {
    map: configureTexture(colorCanvas, true),
    maskMap: configureLinearMaskTexture(maskCanvas),
    width: W,
    height: H,
  };
}

/**
 * Bespoke 3D Asset Builder #4: `pixel_heart` — Bombé (Résine bombée, reflet en relief)
 * Computes an exact Euclidean Distance Transform dome heightfield strictly matching the
 * pixel-heart silhouette, smooth liquid-epoxy meniscus normals, and clear-resin depth mask.
 */
export function createPixelHeart3DAssets() {
  const W = BESPOKE_W;
  const H = BESPOKE_H;
  const S = BESPOKE_SCALE;

  const rows = ['.##.##.', '#hh####', '#h#####', '.#####.', '..###..', '...#...'];
  const cellS = 16;
  const ox = -56;
  const oy = -52;
  const cells = [];
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      if (row[rx] !== '.') cells.push({ x: rx, y: ry, c: row[rx] });
    }
  });

  // 1. Clean 1.6x albedo color map (without baked static white oval — real 3D dome specular takes over!)
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');
  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(S, S);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 3;

  // White die-cut puffy cushion backing
  ctx.fillStyle = '#FFFFFF';
  for (const p of cells) {
    ctx.fillRect(ox + p.x * cellS - 9, oy + p.y * cellS - 9, cellS + 18, cellS + 18);
  }
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Pixel heart cells clipped strictly to the 8-bit grid
  ctx.save();
  ctx.beginPath();
  for (const p of cells) {
    ctx.rect(ox + p.x * cellS, oy + p.y * cellS, cellS, cellS);
  }
  ctx.clip();

  ctx.fillStyle = '#FF2E5B';
  ctx.fillRect(ox, oy, 112, 96);

  ctx.fillStyle = '#C9184A';
  for (const p of cells) {
    if ((p.y === 3 && p.x === 5) || (p.y === 4 && p.x === 4) || (p.y === 2 && p.x === 6) || p.y === 5) {
      ctx.fillRect(ox + p.x * cellS, oy + p.y * cellS, cellS, cellS);
    }
  }
  ctx.fillStyle = '#FFD1DC';
  for (const p of cells) {
    if (p.c === 'h') ctx.fillRect(ox + p.x * cellS, oy + p.y * cellS, cellS, cellS);
  }
  ctx.restore();

  // Crisp +1 under the clear resin dome
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '400 40px "VT323", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('+1', 2, -8);
  ctx.restore();

  // 2. Render exact silhouette masks (outer white die-cut + inner red heart)
  const outerCanvas = document.createElement('canvas');
  outerCanvas.width = W;
  outerCanvas.height = H;
  const octx = outerCanvas.getContext('2d');
  octx.save();
  octx.translate(W * 0.5, H * 0.5);
  octx.scale(S, S);
  octx.fillStyle = '#FFFFFF';
  for (const p of cells) {
    octx.fillRect(ox + p.x * cellS - 9, oy + p.y * cellS - 9, cellS + 18, cellS + 18);
  }
  octx.restore();

  const innerCanvas = document.createElement('canvas');
  innerCanvas.width = W;
  innerCanvas.height = H;
  const ictx = innerCanvas.getContext('2d');
  ictx.save();
  ictx.translate(W * 0.5, H * 0.5);
  ictx.scale(S, S);
  ictx.fillStyle = '#FFFFFF';
  for (const p of cells) {
    ictx.fillRect(ox + p.x * cellS, oy + p.y * cellS, cellS, cellS);
  }
  ictx.restore();

  const outerPx = octx.getImageData(0, 0, W, H).data;
  const innerPx = ictx.getImageData(0, 0, W, H).data;
  const binaryOuter = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    binaryOuter[i] = outerPx[i * 4 + 3] > 128 ? 1 : 0;
  }

  // Exact Euclidean distance field + liquid surface-tension smoothing
  const distField = computeEuclideanDistanceField(binaryOuter, W, H);
  let maxDist = 1;
  for (let i = 0; i < W * H; i++) {
    if (distField[i] > maxDist) maxDist = distField[i];
  }
  const smoothDist = smoothFloatField(smoothFloatField(distField, W, H, 6), W, H, 5);

  const heightData = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const ly = (y - H * 0.5) / S;
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const idx = row + x;
      if (!binaryOuter[idx]) continue;
      const lx = (x - W * 0.5) / S;
      const u = Math.max(0, Math.min(1, smoothDist[idx] / (maxDist * 0.98)));
      // Continuous spherical-cap resin meniscus: steep glossy outer roll + continuous curved dome belly
      const meniscus = Math.sqrt(Math.max(0, 1 - Math.pow(1 - u, 2.0)));
      // Continuous radial dome across the heart so normals curve smoothly everywhere (never flat on top!)
      const rNorm = Math.min(1, Math.hypot(lx / 66, (ly + 10) / 56));
      const sphereBell = Math.sqrt(Math.max(0.04, 1 - 0.72 * rNorm * rNorm));
      const pillow = meniscus * (0.42 + 0.58 * sphereBell);
      heightData[idx] = Math.max(0, Math.min(1, pillow));
    }
  }

  const heightSmooth = smoothFloatField(heightData, W, H, 2);
  const normalMap = createNormalMapTextureFromHeight(heightSmooth, W, H, 16.5);

  // 3. Pack material mask (R = domed sticker mask, G = inner red heart mask, B = dome height)
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const kctx = maskCanvas.getContext('2d');
  const maskImg = kctx.createImageData(W, H);
  const md = maskImg.data;
  for (let i = 0; i < W * H; i++) {
    md[i * 4] = outerPx[i * 4 + 3];
    md[i * 4 + 1] = innerPx[i * 4 + 3];
    md[i * 4 + 2] = Math.round(heightSmooth[i] * 255);
    md[i * 4 + 3] = 255;
  }
  kctx.putImageData(maskImg, 0, 0);

  return {
    map: configureTexture(colorCanvas, true),
    normalMap,
    maskMap: configureLinearMaskTexture(maskCanvas),
    heightData: heightSmooth,
    width: W,
    height: H,
  };
}

// =============================================================================
// SHARED CINEMA CANVAS SIGNS (Rayon header, country oval, visa disc, TMDB poster cache)
// Brief cassette-affiche §§1–4
// =============================================================================

const _posterImageCache = new Map();

function loadPosterImage(url, onLoad) {
  if (!url || typeof Image === 'undefined') return null;
  let entry = _posterImageCache.get(url);
  if (!entry) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    entry = { img, status: 'loading', listeners: new Set() };
    img.onload = () => {
      entry.status = 'loaded';
      entry.listeners.forEach((fn) => fn(img));
      entry.listeners.clear();
    };
    img.onerror = () => {
      entry.status = 'error';
      entry.listeners.clear();
    };
    img.src = url;
    _posterImageCache.set(url, entry);
  }
  if (entry.status === 'loaded') return entry.img;
  if (entry.status === 'loading' && typeof onLoad === 'function') {
    entry.listeners.add(onLoad);
  }
  return null;
}

/** Charge l'affiche dans le cache des jaquettes, pour qu'une cassette fabriquée ensuite l'ait dès la première image. */
export function prechargerAffiche(posterPath) {
  const url = resolveTmdbPosterUrl(posterPath);
  return new Promise((fini) => {
    if (!url || typeof Image === 'undefined' || loadPosterImage(url)) return fini();
    const { img, listeners, status } = _posterImageCache.get(url);
    if (status !== 'loading') return fini();
    listeners.add(() => fini());
    img.addEventListener('error', () => fini(), { once: true });
  });
}

function drawCountryOval(ctx, cx, cy, rx, ry, code) {
  if (!code) return;
  const iso = String(code).trim().toUpperCase().slice(0, 2);
  if (!iso) return;
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#141518';
  ctx.lineWidth = Math.max(2, ry * 0.14);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#141518';
  ctx.font = `700 ${Math.round(ry * 1.15)}px "DM Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(iso, cx, cy + 1);
  ctx.restore();
}

function drawVisaDisc(ctx, cx, cy, r, visa) {
  if (!visa) return;
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = visa.restricted ? '#D62828' : '#141518';
  ctx.lineWidth = visa.restricted ? Math.max(4, r * 0.18) : Math.max(2, r * 0.085);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#141518';
  ctx.font = `700 ${Math.round(r * 0.86)}px "DM Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(visa.label, cx, cy + 1);
  ctx.restore();
}

function drawRayonHeader(ctx, x, y, w, h, genres, countryCode, { useFullNames = true } = {}) {
  const g1 = genres[0];
  const g2 = genres[1] || null;
  const hasCountry = Boolean(countryCode);
  const countryCapW = hasCountry ? Math.round(h * 1.48) : 0;
  const bandW = w - countryCapW;

  ctx.save();
  if (g2) {
    const w1 = Math.round(bandW * 0.63);
    const w2 = bandW - w1;

    ctx.fillStyle = g1.bg;
    ctx.fillRect(x, y, w1, h);
    ctx.fillStyle = g2.bg;
    ctx.fillRect(x + w1, y, w2, h);

    ctx.fillStyle = 'rgba(20, 21, 24, 0.25)';
    ctx.fillRect(x + w1 - 1, y, 2, h);

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = g1.ink;
    const label1 = useFullNames ? `${g1.code} · ${g1.name.toUpperCase()}` : g1.code;
    ctx.font = `400 ${Math.round(h * 0.30)}px "Michroma", sans-serif`;
    ctx.fillText(label1, x + 20, y + h * 0.52, w1 - 30);

    ctx.fillStyle = g2.ink;
    const label2 = useFullNames ? `${g2.code} · ${g2.name.toUpperCase()}` : g2.code;
    ctx.font = `400 ${Math.round(h * 0.25)}px "Michroma", sans-serif`;
    ctx.fillText(label2, x + w1 + 14, y + h * 0.52, w2 - 22);
  } else {
    ctx.fillStyle = g1.bg;
    ctx.fillRect(x, y, bandW, h);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = g1.ink;
    ctx.font = `400 ${Math.round(h * 0.31)}px "Michroma", sans-serif`;
    ctx.fillText(`${g1.code} · ${g1.name.toUpperCase()}`, x + 22, y + h * 0.52, bandW - 36);
  }

  if (hasCountry) {
    ctx.fillStyle = '#F2EEE2';
    ctx.fillRect(x + bandW, y, countryCapW, h);
    ctx.fillStyle = 'rgba(20, 21, 24, 0.28)';
    ctx.fillRect(x + bandW, y, 2, h);
    drawCountryOval(ctx, x + bandW + countryCapW * 0.5, y + h * 0.5, countryCapW * 0.36, h * 0.33, countryCode);
  }
  ctx.restore();
}

function paintFrontLabel(ctx, tape, eraseCover = 0) {
  const genres = resolveFilmGenres(tape);
  const countryCode = tape.country || tape.origin_country || 'FR';
  const visa = normalizeVisa(tape.certificationFr || tape.certification_fr || tape.visa);
  const directorShort = formatDirectorsShort(tape);
  const year = tape.year || tape.releaseYear || '';
  const runtimeStr = formatFilmRuntime(tape.runtimeMinutes || tape.runtime || tape.duration, true);

  // Warm 90s matte archival cassette paper (ARCHIVED films keep 100% of their metadata — Manifesto §14!)
  ctx.fillStyle = '#F2EEE2';
  ctx.fillRect(0, 0, 768, 512);

  // Top rayon header band (76px): Genre 1 (63%) + Genre 2 (37%) + oval country plate
  drawRayonHeader(ctx, 0, 0, 768, 76, genres, countryCode, { useFullNames: true });

  // Horizontal archival ruled lines
  ctx.strokeStyle = 'rgba(29, 59, 168, 0.11)';
  ctx.lineWidth = 2;
  for (let y = 148; y < 420; y += 54) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(740, y);
    ctx.stroke();
  }

  // Handwritten film title
  if (tape.title) {
    ctx.save();
    ctx.translate(38, 132);
    ctx.rotate(-0.02);
    ctx.fillStyle = '#1D3BA8';
    ctx.font = '400 62px "Permanent Marker", cursive';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, tape.title.toUpperCase(), 0, 0, 690, 72, 3);
    ctx.restore();
  }

  // Bottom-left: Réal. M. Rumani, N. Slomka · 2026 (initials when multiple directors)
  const realLine = [directorShort ? `Réal. ${directorShort}` : '', year ? String(year) : '']
    .filter(Boolean)
    .join(' · ');
  if (realLine) {
    ctx.fillStyle = '#2B2E36';
    ctx.font = '700 28px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(realLine, 34, 456, visa ? 460 : 540);
  }

  // Bottom-right: duration ("1 h 32") + visa disc (only if known!)
  const visaR = 26;
  const visaCx = 716;
  const visaCy = 454;
  if (visa) {
    drawVisaDisc(ctx, visaCx, visaCy, visaR, visa);
  }

  if (runtimeStr) {
    ctx.fillStyle = '#1D3BA8';
    ctx.font = '400 38px "Permanent Marker", cursive';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(runtimeStr, visa ? visaCx - visaR - 18 : 736, 456);
  }

  void eraseCover;
}

/**
 * Generates the authentic 90s handwritten paper label on the INNER MINI-CASSETTE.
 * Clean archival paper — ZERO clutter, ZERO "Proposé par" (which lives handwritten on the back J-card only!).
 * On an erased (Lost Media) tape, only the theme band, MM-DV number, and blank ruled lines remain (§19.3).
 */
export function createFrontLabelTexture(tape, { eraseCover = 0 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;

  const draw = (ctx) => paintFrontLabel(ctx, tape, eraseCover);
  draw(canvas.getContext('2d'));
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

export function redrawFrontLabelTexture(tex, tape, eraseCover = 0) {
  if (!tex?.image) return;
  const ctx = tex.image.getContext('2d');
  if (!ctx) return;
  paintFrontLabel(ctx, tape, eraseCover);
  tex.needsUpdate = true;
}

/**
 * Piste D — Front face movie poster (exact 2:3 canvas 768×1152 for 186×279 u plane).
 *  - Rounded 3 u corners (12px) + thin dark framing hairline
 *  - Cover-fit TMDB w500 FR poster loaded with CORS + live redraw
 *  - Fallback: flat genre-1 background + genre label + felt-pen title sized to longest word (never splits a word)
 */
export function createFrontPosterTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1152;
  const genres = resolveFilmGenres(tape);
  const g1 = genres[0];
  const posterUrl = resolveTmdbPosterUrl(tape.posterPath || tape.poster_path || tape.posterUrl);
  let loadedPosterImg = null;
  let monochromeProgress =
    tape?.lost || String(tape?.filmStatus || '').toUpperCase() === 'ARCHIVED' ? 1 : 0;

  const draw = (ctx) => {
    ctx.clearRect(0, 0, 768, 1152);
    const r = 12; // 3 u on 186 u width (~12.4px)

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(2, 2, 764, 1148, r);
    ctx.clip();

    if (loadedPosterImg && loadedPosterImg.naturalWidth > 0) {
      const imgRatio = loadedPosterImg.naturalWidth / loadedPosterImg.naturalHeight;
      const boxRatio = 764 / 1148;
      let sx = 0;
      let sy = 0;
      let sw = loadedPosterImg.naturalWidth;
      let sh = loadedPosterImg.naturalHeight;
      if (imgRatio > boxRatio) {
        sw = loadedPosterImg.naturalHeight * boxRatio;
        sx = (loadedPosterImg.naturalWidth - sw) * 0.5;
      } else {
        sh = loadedPosterImg.naturalWidth / boxRatio;
        sy = (loadedPosterImg.naturalHeight - sh) * 0.5;
      }
      ctx.drawImage(loadedPosterImg, sx, sy, sw, sh, 2, 2, 764, 1148);
    } else {
      // Flat genre-1 fallback with title sized to longest word (never cuts a word)
      ctx.fillStyle = g1.bg;
      ctx.fillRect(0, 0, 768, 1152);

      const pad = 58; // 14 u
      const maxW = 768 - pad * 2;
      const title = String(tape.title || 'SANS TITRE').trim().toUpperCase();
      const words = title.split(/\s+/).filter(Boolean);
      const longestLen = Math.max(1, ...words.map((w) => w.length));
      // Mirror piste-d.html: fs = clamp(200 / maxWordLen, 13, 26) in u -> ~4.13 px/u
      let fontSize = Math.round(Math.min(26, Math.max(13, 200 / longestLen)) * (768 / 186));
      ctx.font = `400 ${fontSize}px "Permanent Marker", cursive`;
      while (fontSize > 38) {
        const widestWord = Math.max(...words.map((w) => ctx.measureText(w).width));
        if (widestWord <= maxW) break;
        fontSize -= 4;
        ctx.font = `400 ${fontSize}px "Permanent Marker", cursive`;
      }

      // Wrap words cleanly onto lines without splitting any word
      const lines = [];
      let cur = '';
      for (const word of words) {
        const test = cur ? `${cur} ${word}` : word;
        if (cur && ctx.measureText(test).width > maxW) {
          lines.push(cur);
          cur = word;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);

      const lineH = Math.round(fontSize * 1.04);
      const totalTitleH = lines.length * lineH;
      const titleTopY = 1152 - pad - totalTitleH;

      ctx.fillStyle = g1.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, pad, titleTopY + idx * lineH);
      });

      // Genre label just above the fallback title
      const genreStr = genres.map((g) => g.name.toUpperCase()).join(' · ');
      ctx.font = '400 26px "Michroma", sans-serif';
      ctx.textBaseline = 'bottom';
      ctx.fillText(genreStr, pad, titleTopY - 18, maxW);
    }

    // Subtle printed-under-varnish specular gradient + thin dark border
    const sheen = ctx.createLinearGradient(0, 0, 768, 1152);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    sheen.addColorStop(0.32, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(0.72, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 768, 1152);

    // Transition Couleur -> Noir & Blanc (Dernière Séance / Archive Collector)
    if (monochromeProgress > 0) {
      const wipeY = Math.round(1152 * Math.max(0, Math.min(1, monochromeProgress)));
      if (wipeY > 2) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 768, wipeY);
        ctx.clip();

        ctx.globalCompositeOperation = 'saturation';
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 768, wipeY);

        // Légère patine argentique N&B sans masquer le film
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(18, 17, 16, 0.16)';
        ctx.fillRect(0, 0, 768, wipeY);
        ctx.restore();
      }

      if (monochromeProgress > 0.01 && monochromeProgress < 0.99) {
        const beamGrad = ctx.createLinearGradient(0, wipeY - 28, 0, wipeY + 28);
        beamGrad.addColorStop(0, 'rgba(255, 224, 130, 0)');
        beamGrad.addColorStop(0.46, 'rgba(255, 224, 130, 0.72)');
        beamGrad.addColorStop(0.5, 'rgba(255, 250, 228, 0.95)');
        beamGrad.addColorStop(0.54, 'rgba(255, 224, 130, 0.72)');
        beamGrad.addColorStop(1, 'rgba(255, 224, 130, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(0, wipeY - 28, 768, 56);
      }
    }

    ctx.restore();

    // Thin dark outer hairline (0.8 u)
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(2, 2, 764, 1148, r);
    ctx.stroke();
  };

  let disposed = false;
  let tex = null;
  if (posterUrl) {
    loadedPosterImg = loadPosterImage(posterUrl, (img) => {
      if (disposed || !tex) return;
      loadedPosterImg = img;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      draw(ctx);
      tex.needsUpdate = true;
    });
  }

  draw(canvas.getContext('2d'));
  tex = configureTexture(canvas, true);
  tex.userData.setMonochromeProgress = (progress = 1) => {
    const next = Math.max(0, Math.min(1, Number(progress) || 0));
    if (disposed || Math.abs(next - monochromeProgress) < 0.005) return;
    monochromeProgress = next;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    draw(ctx);
    tex.needsUpdate = true;
  };
  const origDispose = tex.dispose.bind(tex);
  tex.dispose = () => {
    disposed = true;
    origDispose();
  };
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

/**
 * Piste D — Front face compact footer (y 289..302 u):
 * Left: genre rayon ticks (16×5.5 u) + small country oval (17×10 u).
 * Right: rarity name in Michroma (dark ink on light shells: legendary, iconic).
 */
export function createFrontPosterFooterTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 58;
  const rarity = RARITIES[tape.rarity] || RARITIES.common;
  const genres = resolveFilmGenres(tape);
  const countryCode = tape.country || tape.origin_country || 'FR';
  const isLightShell = rarity.id === 'legendary' || rarity.id === 'iconic';

  const draw = (ctx) => {
    ctx.clearRect(0, 0, 768, 58);
    const scale = 768 / 198; // plane width 1.98 (198 u)
    const cy = 29;
    let curX = Math.round(8 * scale); // aligns with x = 10 u on 202 u shell

    // Genre color ticks (16 × 5.5 u)
    const tickW = Math.round(16 * scale);
    const tickH = Math.round(5.5 * scale);
    const gap = Math.round(3 * scale);
    for (const g of genres) {
      ctx.save();
      ctx.fillStyle = g.bg;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(curX, cy - tickH / 2, tickW, tickH, 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      curX += tickW + gap;
    }

    // Small country oval (17 × 10 u)
    if (countryCode) {
      const ovalRx = Math.round((17 * scale) / 2);
      const ovalRy = Math.round((10 * scale) / 2);
      drawCountryOval(ctx, curX + ovalRx, cy, ovalRx, ovalRy, countryCode);
    }

    // Rarity name on the right (Michroma 6.5 u)
    ctx.fillStyle = isLightShell ? '#141518' : 'rgba(255, 255, 255, 0.95)';
    ctx.font = `400 ${Math.round(6.5 * scale)}px "Michroma", sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(rarity.name, 768 - Math.round(8 * scale), cy + 1);
  };

  draw(canvas.getContext('2d'));
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

/**
 * Generates the bottom printed RARITY footer on the BACK (mechanical) face of the INNER MINI-CASSETTE shell
 */
export function createShellFooterTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const rarity = RARITIES[tape.rarity] || RARITIES.common;
  const isLightShell = rarity.id === 'legendary' || rarity.id === 'iconic';

  const draw = (ctx) => {
    ctx.fillStyle = isLightShell ? 'rgba(0, 0, 0, 0.20)' : 'rgba(0, 0, 0, 0.36)';
    ctx.fillRect(0, 0, 512, 96);

    ctx.fillStyle = isLightShell ? '#141518' : 'rgba(255, 255, 255, 0.94)';
    ctx.font = '400 26px "Michroma", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(rarity.name, 34, 50);
  };

  draw(canvas.getContext('2d'));
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

/**
 * Generates the outer left spine sticker pasted directly ON THE CASE spine
 * (100% crisp & visible on every case finish: Standard, Foil, Prisma, Gold, Glitch, Events).
 */
export function createSpineTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 1024;
  const theme = THEMES[tape.theme] || THEMES.humor;
  const rarity = RARITIES[tape.rarity] || RARITIES.common;
  const holo = tape.holo || 'none';
  const isLost = Boolean(tape.lost);

  const draw = (ctx) => {
    ctx.clearRect(0, 0, 160, 1024);

  // Rounded archival sticker pasted onto the outer spine
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(8, 8, 144, 1008, 16);
  ctx.clip();

  // Base paper reflects outer case finish subtly so rare cases read immediately on the spine
  let titleColor = '#1D3BA8';
  let borderColor = 'rgba(20, 21, 24, 0.28)';
  if (isLost) {
    ctx.fillStyle = '#C9CCD2';
    titleColor = '#40444D';
  } else if (holo === 'foil') {
    const g = ctx.createLinearGradient(8, 8, 152, 1016);
    g.addColorStop(0, '#DCE2EA');
    g.addColorStop(0.28, '#FFFFFF');
    g.addColorStop(0.54, '#BCC4CF');
    g.addColorStop(0.78, '#F5F8FC');
    g.addColorStop(1, '#CBD2DC');
    ctx.fillStyle = g;
    borderColor = 'rgba(220, 235, 255, 0.85)';
  } else if (holo === 'prisma') {
    const g = ctx.createLinearGradient(8, 8, 152, 1016);
    g.addColorStop(0, '#FFD6E7');
    g.addColorStop(0.24, '#FFF2BE');
    g.addColorStop(0.48, '#CCFCE3');
    g.addColorStop(0.74, '#CBE7FF');
    g.addColorStop(1, '#E6CCFF');
    ctx.fillStyle = g;
    borderColor = 'rgba(255, 255, 255, 0.9)';
  } else if (holo === 'gold') {
    const g = ctx.createLinearGradient(8, 8, 152, 1016);
    g.addColorStop(0, '#BA8E2C');
    g.addColorStop(0.28, '#FFF0B3');
    g.addColorStop(0.55, '#C8982E');
    g.addColorStop(0.8, '#F8DE82');
    g.addColorStop(1, '#9E7118');
    ctx.fillStyle = g;
    titleColor = '#191407';
    borderColor = '#FFF3C4';
  } else if (holo === 'glitch') {
    const g = ctx.createLinearGradient(8, 8, 152, 1016);
    g.addColorStop(0, '#0D131D');
    g.addColorStop(0.5, '#1B142B');
    g.addColorStop(1, '#0B161B');
    ctx.fillStyle = g;
    titleColor = '#00F5D4';
    borderColor = '#00F5D4';
  } else if (holo === 'halloween') {
    const g = ctx.createLinearGradient(8, 8, 152, 1016);
    g.addColorStop(0, '#221231');
    g.addColorStop(0.5, '#2E173D');
    g.addColorStop(1, '#26141F');
    ctx.fillStyle = g;
    titleColor = '#FFB347';
    borderColor = '#FF7B1C';
  } else if (holo === 'winter') {
    const g = ctx.createLinearGradient(8, 8, 152, 1016);
    g.addColorStop(0, '#D4F4FF');
    g.addColorStop(0.5, '#F5FDFF');
    g.addColorStop(1, '#B3E8FF');
    ctx.fillStyle = g;
    titleColor = '#0D447A';
    borderColor = '#8CE4FF';
  } else if (holo === 'neon90s') {
    const g = ctx.createLinearGradient(8, 8, 152, 1016);
    g.addColorStop(0, '#D4FFF0');
    g.addColorStop(0.5, '#ECFFFA');
    g.addColorStop(1, '#C4F7FF');
    ctx.fillStyle = g;
    titleColor = '#0B4D42';
    borderColor = '#38FFD2';
  } else {
    ctx.fillStyle = '#EFECE2';
  }
  ctx.fillRect(8, 8, 144, 1008);

  // Subtle scanlines on Glitch spine paper
  if (holo === 'glitch' && !isLost) {
    ctx.fillStyle = 'rgba(255, 0, 110, 0.24)';
    ctx.fillRect(8, 286, 144, 10);
    ctx.fillRect(8, 692, 144, 8);
    ctx.fillStyle = 'rgba(0, 245, 212, 0.2)';
    ctx.fillRect(8, 296, 144, 6);
    ctx.fillRect(8, 700, 144, 5);
  }

  // Top cap: 2 stacked genre rayon badges (NO red NEW pip, NO #num — brief cassette §§4-5)
  const genres = resolveFilmGenres(tape);
  const g1 = genres[0];
  const g2 = genres[1] || null;
  if (g2) {
    ctx.fillStyle = g1.bg;
    ctx.fillRect(8, 8, 144, 72);
    ctx.fillStyle = g2.bg;
    ctx.fillRect(8, 80, 144, 72);
    ctx.fillStyle = 'rgba(20, 21, 24, 0.25)';
    ctx.fillRect(8, 79, 144, 2);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '400 24px "Michroma", sans-serif';
    ctx.fillStyle = g1.ink;
    ctx.fillText(g1.code, 80, 44);
    ctx.fillStyle = g2.ink;
    ctx.fillText(g2.code, 80, 116);
  } else {
    ctx.fillStyle = g1.bg;
    ctx.fillRect(8, 8, 144, 144);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '400 28px "Michroma", sans-serif';
    ctx.fillStyle = g1.ink;
    ctx.fillText(g1.code, 80, 80);
  }

  // Bottom rarity color cap
  if (rarity.id === 'legendary') {
    const g = ctx.createLinearGradient(8, 884, 152, 1016);
    g.addColorStop(0, '#9E7622');
    g.addColorStop(0.45, '#FCE8A6');
    g.addColorStop(1, '#B38528');
    ctx.fillStyle = g;
  } else if (rarity.id === 'mythic') {
    const g = ctx.createLinearGradient(8, 884, 152, 1016);
    g.addColorStop(0, '#B0123A');
    g.addColorStop(0.5, '#FF3B6B');
    g.addColorStop(1, '#C41645');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = rarity.shellHex;
  }
  ctx.fillRect(8, 884, 144, 132);
  if (rarity.id === 'iconic') {
    ctx.strokeStyle = '#C9A24A';
    ctx.lineWidth = 6;
    ctx.strokeRect(11, 887, 138, 126);
  }

  // Dashed divider + Country oval + LCD trait line above rarity cap (brief cassette §4)
  const filmStatus = String(tape.filmStatus || tape.film_status || '').toUpperCase();
  const isArchived = isLost || filmStatus === 'ARCHIVED';
  const isFutureRelease =
    filmStatus === 'EN SALLE MERCREDI PROCHAIN' ||
    filmStatus === 'UPCOMING' ||
    filmStatus === 'SORTIE REPORTÉE' ||
    filmStatus === 'POSTPONED';
  const countryCode = tape.country || tape.origin_country || 'FR';

  ctx.save();
  ctx.strokeStyle = 'rgba(20, 21, 24, 0.36)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(18, 742);
  ctx.lineTo(142, 742);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  drawCountryOval(ctx, 80, 784, 42, 24, countryCode);

  let spineLcd = '';
  const spineLcdColor = holo === 'glitch' || holo === 'halloween' ? '#E8E6E1' : '#141518';
  if (isArchived) {
    spineLcd = 'FIN';
  } else if (isFutureRelease) {
    spineLcd = formatSpineDayMonth(resolveEffectiveReleaseDate(tape)) || 'MER.';
  } else {
    const wk = tape.weekNumber || tape.week || 1;
    const cop = tape.releaseCopies || tape.copies || null;
    spineLcd = cop ? `S${wk}·${cop}` : `S${wk}`;
  }
  ctx.fillStyle = spineLcdColor;
  ctx.font = '400 32px "VT323", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spineLcd, 80, 846, 130);

  // Rarity code on bottom cap
  ctx.fillStyle = rarity.lightShell ? '#141518' : '#FFFFFF';
  ctx.font = '400 32px "Michroma", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rarity.code, 80, 950);

  // Vertical film title (supports 2 columns for long titles — brief cassette §4)
  ctx.save();
  ctx.translate(80, 446);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = titleColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rawTitle = (tape.title || 'FILM').toUpperCase();
  const maxSingleW = 540;
  ctx.font = '400 36px "Permanent Marker", cursive';
  if (ctx.measureText(rawTitle).width <= maxSingleW) {
    ctx.fillText(rawTitle, 0, 0, maxSingleW);
  } else {
    // Split into 2 vertical columns
    const words = rawTitle.split(/\s+/);
    const mid = Math.ceil(words.length / 2);
    const line1 = words.slice(0, mid).join(' ');
    const line2 = words.slice(mid).join(' ');
    ctx.font = '400 30px "Permanent Marker", cursive';
    ctx.fillText(line1, 0, -24, maxSingleW);
    if (line2) ctx.fillText(line2, 0, 22, maxSingleW);
  }
  ctx.restore();

  // Crisp sticker edge outline
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = holo !== 'none' ? 6 : 4;
  ctx.beginPath();
  ctx.roundRect(8, 8, 144, 1008, 16);
  ctx.stroke();

  ctx.restore();
  };

  draw(canvas.getContext('2d'));
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

/**
 * Generates the Back J-Card Verso ("Autocollant arrière", Piste C retenue le 02/12):
 *  - Rayon header band (Genre 1 + Genre 2 + oval country plate) at y 52..117
 *  - Full 2:3 TMDB w500 movie poster at (87, 141, 442x662) with live CORS load & genre-1 fallback
 *  - Right column (559..681): visa disc + outline pills (copies, week, runtime)
 *  - Handwritten title (1 line), Réal. · year · VO language, AVEC 3 top cast (max 2 lines)
 *  - Provenance ("Échangé avec @pseudo" only), LCD status footer bar
 *  - Removed: YouTube stats, case finish, stickers, recycle value, "Proposé par"
 */
/**
 * Piste D — Back J-Card sticker on the outer case back (768×1152, paper 664×1048 at 52,52):
 *  - NO poster (the poster moved to the cassette front face)
 *  - Rayon header band (genres + oval country plate), y 52..117
 *  - Felt-pen title (≈68px, 1 line)
 *  - Optional TMDB tagline (Playfair Display italic serif ≈27px, max 2 lines; collapses if absent)
 *  - 6 metadata rows (RÉAL., AVEC 1/line, PAYS · VO, GENRE, SORTIE, SEMAINE)
 *  - LCD status line right below rows (hidden on UPCOMING / POSTPONED)
 *  - Optional handwritten provenance ("Échangé avec @pseudo")
 *  - VHS technical footer band: visa disc (if known), DURÉE box (if known), VO box, rarity code square
 */
export function createBackJCardTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1152;
  const rarity = RARITIES[tape.rarity] || RARITIES.common;
  const isLightShell = rarity.id === 'legendary' || rarity.id === 'iconic';
  const genres = resolveFilmGenres(tape);
  const countryCode = tape.country || (Array.isArray(tape.originCountry) ? tape.originCountry[0] : tape.origin_country) || 'FR';
  const countryName = formatCountryNameFr(countryCode);
  const langName = formatLanguageNameFr(
    tape.originalLanguage || tape.original_language,
    tape.originalLanguageLabel || tape.original_language_label,
  );
  const visa = normalizeVisa(tape.certificationFr || tape.certification_fr || tape.visa);
  const filmStatus = String(tape.filmStatus || tape.film_status || '').toUpperCase();
  const isArchived = Boolean(tape.lost) || filmStatus === 'ARCHIVED';
  const isFutureRelease =
    !isArchived &&
    (filmStatus === 'EN SALLE MERCREDI PROCHAIN' ||
      filmStatus === 'UPCOMING' ||
      filmStatus === 'SORTIE REPORTÉE' ||
      filmStatus === 'POSTPONED');
  const isInTheaters = !isArchived && !isFutureRelease;

  const draw = (ctx) => {
    ctx.clearRect(0, 0, 768, 1152);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(52, 52, 664, 1048, 22);
    ctx.clip();

    // Matte warm archival J-card paper
    ctx.fillStyle = '#EFECE2';
    ctx.fillRect(52, 52, 664, 1048);

    // 1. Rayon header (y 52 -> 117, height 65)
    drawRayonHeader(ctx, 52, 52, 664, 65, genres, countryCode, { useFullNames: true });

    const leftX = 87;
    const rightX = 681;
    const contentW = rightX - leftX; // 594

    // 2. Title (Permanent Marker, ≈68px, single line, top ≈ 137)
    ctx.fillStyle = '#0D216B';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let titleFontSize = 68;
    const rawTitle = String(tape.title || 'SANS TITRE').toUpperCase();
    ctx.font = `400 ${titleFontSize}px "Permanent Marker", cursive`;
    while (titleFontSize > 40 && ctx.measureText(rawTitle).width > contentW) {
      titleFontSize -= 3;
      ctx.font = `400 ${titleFontSize}px "Permanent Marker", cursive`;
    }
    let singleTitle = rawTitle;
    while (ctx.measureText(singleTitle).width > contentW && singleTitle.length > 4) {
      singleTitle = singleTitle.slice(0, -2) + '…';
    }
    ctx.fillText(singleTitle, leftX, 137);

    // 3. Optional TMDB Tagline (italic serif ≈27px, max 2 lines, top ≈ 223; absent -> everything shifts up)
    const tagline = String(tape.tagline || '').trim();
    let curY = 230;
    if (tagline) {
      ctx.fillStyle = '#3C3F47';
      ctx.font = 'italic 700 27px "Playfair Display", "DM Serif Display", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      // Measure lines (max 2)
      const tWords = tagline.split(/\s+/).filter(Boolean);
      const tLines = [];
      let tCur = '';
      for (const w of tWords) {
        const test = tCur ? `${tCur} ${w}` : w;
        if (tCur && ctx.measureText(test).width > contentW) {
          tLines.push(tCur);
          tCur = w;
          if (tLines.length === 1) break;
        } else {
          tCur = test;
        }
      }
      if (tCur) {
        // Put remaining words on line 2 and truncate cleanly if overflow
        const consumed = tLines.length === 0 ? tWords.length : tLines[0].split(/\s+/).length;
        let line2 = tLines.length === 0 ? tCur : tWords.slice(consumed).join(' ');
        while (ctx.measureText(line2).width > contentW && line2.length > 4) {
          line2 = line2.slice(0, -2) + '…';
        }
        tLines.push(line2);
      }
      tLines.slice(0, 2).forEach((ln, idx) => {
        ctx.fillText(ln, leftX, 223 + idx * 33);
      });
      curY = 223 + Math.min(2, tLines.length) * 33 + 22;
    }

    // 4. Metadata rows (key Michroma 16px left, value DM Sans 700 25px right, hairline below each)
    const directorsFull = formatDirectorsFull(tape);
    const castList = Array.isArray(tape.cast) ? tape.cast.slice(0, 3).filter(Boolean) : [];
    const paysVo = [countryName, langName].filter(Boolean).join(' · ');
    const genreLine = genres.map((g) => g.name).join(', ');

    const releaseTag = formatFrenchReleaseTag(resolveEffectiveReleaseDate(tape), true);
    const copiesVal = tape.releaseCopies || tape.copies;
    let sortieVal = '';
    if (isFutureRelease) {
      sortieVal = releaseTag || 'BIENTÔT EN SALLE';
    } else {
      sortieVal = [releaseTag, copiesVal ? `${copiesVal} copies` : ''].filter(Boolean).join(' · ');
    }

    const weekVal = isInTheaters && (tape.weekNumber || tape.week) ? `S${tape.weekNumber || tape.week}` : '';

    const rows = [];
    if (directorsFull) rows.push({ k: 'RÉAL.', v: [directorsFull], wrap: true });
    if (castList.length > 0) rows.push({ k: 'AVEC', v: castList, wrap: false });
    if (paysVo) rows.push({ k: 'PAYS · VO', v: [paysVo], wrap: false });
    if (genreLine) rows.push({ k: 'GENRE', v: [genreLine], wrap: false });
    if (sortieVal) rows.push({ k: 'SORTIE', v: [sortieVal], wrap: false });
    if (weekVal) rows.push({ k: 'SEMAINE', v: [weekVal], wrap: false });

    const valueMaxW = 420;
    const rowLineH = 31;
    const rowPadBottom = 10;
    const rowGap = 18;

    for (const row of rows) {
      // Split single wrapped strings (e.g. long multi-director string) into at most 2 right-aligned lines
      ctx.font = '700 25px "DM Sans", sans-serif';
      let vLines = row.v;
      if (row.wrap && vLines.length === 1 && ctx.measureText(vLines[0]).width > valueMaxW) {
        const parts = vLines[0].split(' · ');
        if (parts.length >= 2) {
          vLines = [parts[0], parts.slice(1).join(' · ')];
        } else {
          const words = vLines[0].split(/\s+/);
          let l1 = '';
          let splitIdx = words.length;
          for (let i = 0; i < words.length; i++) {
            const test = l1 ? `${l1} ${words[i]}` : words[i];
            if (l1 && ctx.measureText(test).width > valueMaxW) {
              splitIdx = i;
              break;
            }
            l1 = test;
          }
          const l2 = words.slice(splitIdx).join(' ');
          vLines = l2 ? [l1, l2] : [l1];
        }
      }

      // Draw left key (baseline aligned with first value line)
      ctx.fillStyle = '#1C1F26';
      ctx.font = '400 16px "Michroma", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(row.k, leftX, curY + 6);

      // Draw right-aligned value line(s)
      ctx.fillStyle = '#08090C';
      ctx.font = '700 25px "DM Sans", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      vLines.forEach((ln, idx) => {
        ctx.fillText(ln, rightX, curY + idx * rowLineH, valueMaxW);
      });

      const blockH = Math.max(1, vLines.length) * rowLineH;
      const ruleY = curY + blockH + rowPadBottom;
      ctx.fillStyle = 'rgba(14, 16, 20, 0.24)';
      ctx.fillRect(leftX, ruleY, contentW, 2);

      curY = ruleY + rowGap;
    }

    // 5. LCD line right below rows (according to film status; empty on UPCOMING / POSTPONED)
    let lcdText = '';
    if (isArchived) {
      const bestR = tape.careerBestRank || tape.best_rank;
      const totS = tape.careerTotalScreenings || tape.total_screenings;
      const totW = tape.careerWeeks || tape.weeks_in_theaters;
      const parts = [
        bestR ? `#${bestR}` : null,
        totS ? `${formatFrenchInt(totS)} SÉANCES` : null,
        totW ? `${totW} SEM.` : null,
      ].filter(Boolean);
      lcdText = parts.length ? `CARRIÈRE : ${parts.join(' · ')}` : 'CARRIÈRE TERMINÉE';
    } else if (isInTheaters) {
      const lastW = tape.lastWeekNumber || Math.max(1, (tape.weekNumber || tape.week || 2) - 1);
      const scr = tape.lastWeekScreenings ?? tape.screenings;
      const rank = tape.lastWeekRank ?? tape.top20Rank ?? tape.rank;
      if (scr != null) {
        lcdText = `S${lastW} : ${formatFrenchInt(scr)} SÉANCES${rank && rank <= 20 ? ` · #${rank}` : ''}`;
      }
    }

    if (lcdText) {
      ctx.fillStyle = '#141518';
      ctx.font = '400 36px "VT323", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(lcdText, leftX, Math.min(curY + 4, 868), contentW);
    }

    // 6. Provenance ("Échangé avec @pseudo" in felt pen ONLY if traded, y ≈ 920)
    const tradedFrom = (tape.tradedFrom || tape.traded_from || '').trim();
    if (tradedFrom) {
      ctx.save();
      ctx.translate(leftX, 920);
      ctx.rotate(0.017); // +1 deg like piste-d.html
      ctx.fillStyle = '#0B0C10';
      ctx.font = '400 29px "Permanent Marker", cursive';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`Échangé avec ${tradedFrom}`, 0, 0, contentW);
      ctx.restore();
    }

    // 7. VHS technical footer band (y ≈ 977 -> 1066)
    const specTopY = 977;
    const specCy = 1030;
    ctx.fillStyle = '#111111';
    ctx.fillRect(leftX, specTopY, contentW, 3);

    let bxX = leftX;
    const bxGap = 14;

    // Visa disc (ONLY if known — NEVER default to TP!)
    if (visa) {
      const visaR = 26;
      drawVisaDisc(ctx, bxX + visaR, specCy, visaR, visa);
      bxX += visaR * 2 + bxGap;
    }

    const drawSpecBox = (smallLabel, mainVal) => {
      ctx.save();
      ctx.font = '400 13px "Michroma", sans-serif';
      const wSmall = ctx.measureText(smallLabel).width;
      ctx.font = '700 22px "DM Sans", sans-serif';
      const wMain = ctx.measureText(mainVal).width;
      const boxW = Math.ceil(Math.max(wSmall, wMain)) + 24;
      const boxH = 54;
      const boxY = specCy - boxH / 2;

      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(bxX, boxY, boxW, boxH, 6);
      ctx.stroke();

      ctx.fillStyle = '#111111';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = '400 13px "Michroma", sans-serif';
      ctx.fillText(smallLabel, bxX + 12, boxY + 8);
      ctx.font = '700 22px "DM Sans", sans-serif';
      ctx.fillText(mainVal, bxX + 12, boxY + 25);
      ctx.restore();
      bxX += boxW + bxGap;
    };

    // DURÉE box (ONLY if runtimeMinutes > 0!)
    const rtMin = Number(tape.runtimeMinutes || tape.runtime_minutes || 0);
    if (Number.isFinite(rtMin) && rtMin > 0) {
      drawSpecBox('DURÉE', `${Math.round(rtMin)} MIN`);
    }

    // VO box
    if (langName) {
      drawSpecBox('VO', langName.toUpperCase());
    }

    // Rarity code square on the far right (59×59 px, shell color + rarity code)
    const sqSize = 59;
    const sqX = rightX - sqSize;
    const sqY = specCy - sqSize / 2;
    ctx.save();
    ctx.fillStyle = rarity.shellHex;
    ctx.beginPath();
    ctx.roundRect(sqX, sqY, sqSize, sqSize, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = isLightShell ? '#141518' : '#FFFFFF';
    ctx.font = '400 23px "Michroma", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rarity.code, sqX + sqSize / 2, sqY + sqSize / 2 + 1);
    ctx.restore();

    ctx.restore();
  };

  draw(canvas.getContext('2d'));
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, draw);
  return tex;
}

/* ============================================================================
 * 5-Pack Booster Caddy Art (Lid 1024x475 & Front Plate 1024x314)
 * Ported from design/packs/packArt.js (exact 3D plane aspect ratios, zero stretch)
 * ============================================================================ */

const PACK_LID_SIZE = { w: 1024, h: 475 };
const PACK_PLATE_SIZE = { w: 1024, h: 314 };
const PACK_BAND_H = 36;
const PACK_BLOCK_H = PACK_BAND_H * 3;
const PACK_SPAN = 760;

const packHash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function packSetFont(ctx, weight, size, family) {
  ctx.font = `${weight} ${size}px "${family}", sans-serif`;
}

function packFitText(ctx, text, x, y, { weight = 400, size, family, maxW, spacing = 0 }) {
  let s = size;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  packSetFont(ctx, weight, s, family);
  while (s > 8 && ctx.measureText(text).width > maxW) {
    s -= 2;
    packSetFont(ctx, weight, s, family);
  }
  ctx.fillText(text, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function packFillBackground(ctx, skin, w, h) {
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

function drawPackPaw(ctx, x, y, s, rot) {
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

function drawPackMotif(ctx, skin, w, h) {
  if (!skin.motif) return;
  ctx.save();
  ctx.fillStyle = skin.motifInk;
  ctx.strokeStyle = skin.motifInk;

  switch (skin.motif) {
    case 'halftone': {
      const fx = w * 0.8;
      const fy = h * 0.32;
      const reach = w * 0.42;
      const step = 18;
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
      ctx.lineWidth = 3;
      for (let r = 200; r < 900; r += 46) {
        ctx.beginPath();
        ctx.arc(w + 80, h + 140, r, Math.PI, Math.PI * 1.5);
        ctx.stroke();
      }
      break;
    }
    case 'grid': {
      for (let i = 0, x = 0; x <= w; x += 22, i++) {
        ctx.lineWidth = i % 5 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
        ctx.stroke();
      }
      for (let i = 0, y = 0; y <= h; y += 22, i++) {
        ctx.lineWidth = i % 5 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
        ctx.stroke();
      }
      break;
    }
    case 'paws': {
      for (let i = 0; i < 22; i++) {
        const x = 30 + packHash(i) * (w - 60);
        const y = 30 + packHash(i + 50) * (h - 60);
        drawPackPaw(ctx, x, y, 1.2 + packHash(i + 99) * 0.9, (packHash(i + 7) - 0.5) * 1.4);
      }
      break;
    }
    case 'grooves': {
      ctx.lineWidth = 1.6;
      const cx = w * 0.88;
      const cy = h * 0.22;
      for (let r = 34; r < 560; r += 6) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pegboard': {
      for (let y = 17; y < h; y += 34) {
        for (let x = 17; x < w; x += 34) {
          ctx.beginPath();
          ctx.arc(x, y, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'gingham': {
      const step = 26;
      for (let x = 0; x < w; x += step) ctx.fillRect(x, 0, step / 2, h);
      for (let y = 0; y < h; y += step) ctx.fillRect(0, y, w, step / 2);
      break;
    }
    case 'ruled': {
      ctx.lineWidth = 2;
      for (let y = 60; y < h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(229, 72, 77, 0.38)';
      ctx.beginPath();
      ctx.moveTo(64, 0);
      ctx.lineTo(64, h);
      ctx.stroke();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

const packBandTop = (k) => -PACK_BLOCK_H / 2 + k * PACK_BAND_H;

function packFillParallel(ctx, colors, offset, step) {
  const x0 = Math.floor(-PACK_SPAN / step) * step;
  const edge = (yBase) => {
    const pts = [];
    for (let x = x0; x <= PACK_SPAN + step; x += step) pts.push([x, yBase + offset(x)]);
    return pts;
  };
  for (let k = 0; k < 3; k++) {
    const top = edge(packBandTop(k));
    const bot = edge(packBandTop(k) + PACK_BAND_H).reverse();
    ctx.beginPath();
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    bot.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fillStyle = colors[k];
    ctx.strokeStyle = colors[k];
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
  }
}

function packBandStraight(ctx, c) {
  c.forEach((col, k) => {
    ctx.fillStyle = col;
    ctx.fillRect(-PACK_SPAN, packBandTop(k), PACK_SPAN * 2, PACK_BAND_H + (k < 2 ? 0.5 : 0));
  });
}

function packBandZigzag(ctx, c) {
  const P = 44;
  const A = 9;
  packFillParallel(
    ctx,
    c,
    (x) => {
      const u = (((x / P) % 1) + 1) % 1;
      return A * (4 * Math.abs(u - 0.5) - 1);
    },
    P / 2,
  );
}

function packBandWave(ctx, c) {
  packFillParallel(ctx, c, (x) => 10 * Math.sin((x / 150) * Math.PI * 2), 6);
}

function packBandDash(ctx, c) {
  const skew = 22;
  c.forEach((col, k) => {
    const y0 = packBandTop(k);
    const y1 = y0 + PACK_BAND_H;
    ctx.fillStyle = col;
    let x = -PACK_SPAN + k * 30;
    let len = 16;
    let gap = 26;
    while (x < -120 + k * 40) {
      ctx.beginPath();
      ctx.moveTo(x + skew, y0);
      ctx.lineTo(x + len + skew, y0);
      ctx.lineTo(x + len, y1);
      ctx.lineTo(x, y1);
      ctx.closePath();
      ctx.fill();
      x += len + gap;
      len *= 1.55;
      gap *= 0.78;
    }
    ctx.beginPath();
    ctx.moveTo(x + skew, y0);
    ctx.lineTo(PACK_SPAN, y0);
    ctx.lineTo(PACK_SPAN, y1);
    ctx.lineTo(x, y1);
    ctx.closePath();
    ctx.fill();
  });
}

function packBandTiger(ctx, c) {
  const top = packBandTop(0);
  const seam = packBandTop(2);
  ctx.fillStyle = c[0];
  ctx.fillRect(-PACK_SPAN, top, PACK_SPAN * 2, seam - top + 0.5);
  ctx.fillStyle = c[2];
  ctx.fillRect(-PACK_SPAN, seam, PACK_SPAN * 2, PACK_BAND_H);

  const blade = (bx, by, tx, ty, w, bend) => {
    const mx = (bx + tx) / 2 + bend;
    const my = (by + ty) / 2;
    ctx.beginPath();
    ctx.moveTo(bx - w / 2, by);
    ctx.quadraticCurveTo(mx - w / 3, my, tx, ty);
    ctx.quadraticCurveTo(mx + w / 3, my, bx + w / 2, by);
    ctx.closePath();
    ctx.fill();
  };
  const lens = (ax, ay, bx2, by2, w) => {
    const mx = (ax + bx2) / 2;
    const my = (ay + by2) / 2;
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
    const x = -PACK_SPAN + 20 + i * 46 + (packHash(i) - 0.5) * 16;
    const len = field * (0.45 + packHash(i + 3) * 0.35);
    const w = 14 + packHash(i + 7) * 10;
    if (i % 3 === 0) blade(x, top, x + 12, top + len, w, 6);
    else if (i % 3 === 1) blade(x, seam, x - 10, seam - len, w, -6);
    else lens(x - 6, top + field * 0.26, x + 10, top + field * 0.8, w * 0.7);
  }
  ctx.fillRect(-PACK_SPAN, seam - 1.5, PACK_SPAN * 2, 3);
}

function packBandEq(ctx, c) {
  const bar = 20;
  const gap = 6;
  const seg = 7;
  const segGap = 2;
  const yBottom = PACK_BLOCK_H / 2;
  for (let i = 0, x = -PACK_SPAN; x < PACK_SPAN; x += bar + gap, i++) {
    const v = Math.min(1, Math.abs(Math.sin(i * 0.55) * 0.62 + Math.sin(i * 1.7 + 1) * 0.38));
    const hgt = PACK_BLOCK_H * (0.24 + 0.76 * v);
    for (let y = yBottom; y - seg >= yBottom - hgt - 0.1; y -= seg + segGap) {
      const level = (yBottom - y) / PACK_BAND_H;
      ctx.fillStyle = c[2 - Math.min(2, Math.floor(level))];
      ctx.fillRect(x, y - seg, bar, seg);
    }
    ctx.fillStyle = c[0];
    ctx.fillRect(x, yBottom - hgt - 12, bar, 4);
  }
}

function packBandHazard(ctx, c) {
  packBandStraight(ctx, c);
  const y0 = packBandTop(1);
  const y1 = y0 + PACK_BAND_H;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-PACK_SPAN, y0, PACK_SPAN * 2, PACK_BAND_H);
  ctx.clip();
  ctx.fillStyle = c[0];
  for (let x = -PACK_SPAN - 40; x < PACK_SPAN + 40; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + 15, y0);
    ctx.lineTo(x + 15 - PACK_BAND_H, y1);
    ctx.lineTo(x - PACK_BAND_H, y1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const yb = packBandTop(2) + PACK_BAND_H;
  ctx.fillStyle = c[1];
  for (let i = 0, x = -PACK_SPAN; x < PACK_SPAN; x += 10, i++) {
    const len = i % 10 === 0 ? 18 : i % 5 === 0 ? 12 : 6;
    ctx.fillRect(x, yb - len - 3, 2, len);
  }
}

function packBandFilm(ctx, c, holeColor) {
  packBandStraight(ctx, c);
  const y0 = packBandTop(2);
  ctx.fillStyle = holeColor;
  for (let x = -PACK_SPAN; x < PACK_SPAN; x += 22) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y0 + 5, 11, 8, 2);
      ctx.roundRect(x, y0 + PACK_BAND_H - 13, 11, 8, 2);
    } else {
      ctx.rect(x, y0 + 5, 11, 8);
      ctx.rect(x, y0 + PACK_BAND_H - 13, 11, 8);
    }
    ctx.fill();
  }
}

function packBandDrips(ctx, color, cx, cy, w, h) {
  const cos = Math.cos(PACK_STRIPE_ANGLE);
  const sin = Math.sin(PACK_STRIPE_ANGLE);
  const yb = PACK_BLOCK_H / 2 - 1;
  ctx.fillStyle = color;
  for (let i = 0, x = -PACK_SPAN; x < PACK_SPAN; i++) {
    x += 36 + packHash(i + 401) * 56;
    const px = cx + x * cos - yb * sin;
    const py = cy + x * sin + yb * cos;
    if (px < -20 || px > w + 20 || py > h + 20) continue;
    const dw = 17 + packHash(i + 409) * 11;
    const len = 4 + packHash(i + 419) ** 1.6 * 44;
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

function packBandPixel(ctx, c, cx, cy, w, h) {
  const cell = 18;
  const cos = Math.cos(PACK_STRIPE_ANGLE);
  const sin = Math.sin(PACK_STRIPE_ANGLE);
  for (let y = 0, row = 0; y < h; y += cell, row++) {
    for (let x = 0, col = 0; x < w; x += cell, col++) {
      const dx = x + cell / 2 - cx;
      const dy = y + cell / 2 - cy;
      const yr = -dx * sin + dy * cos;
      let k = Math.floor((yr + PACK_BLOCK_H / 2) / PACK_BAND_H);
      if (k < 0 || k > 2) {
        const out = yr < 0 ? -PACK_BLOCK_H / 2 - yr : yr - PACK_BLOCK_H / 2;
        if (out > cell * 0.9 || packHash(row * 131 + col) > 0.16) continue;
        k = yr < 0 ? 0 : 2;
      }
      ctx.fillStyle = c[k];
      ctx.fillRect(x, y, cell, cell);
    }
  }
}

function drawPackBands(ctx, skin, cx, cy, w, h) {
  const c = skin.stripes;
  if (skin.profile === 'pixel') {
    packBandPixel(ctx, c, cx, cy, w, h);
    return;
  }
  if (skin.profile === 'drip') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(PACK_STRIPE_ANGLE);
    packBandStraight(ctx, c);
    ctx.restore();
    packBandDrips(ctx, c[2], cx, cy, w, h);
    return;
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(PACK_STRIPE_ANGLE);
  switch (skin.profile) {
    case 'zigzag': packBandZigzag(ctx, c); break;
    case 'wave': packBandWave(ctx, c); break;
    case 'dash': packBandDash(ctx, c); break;
    case 'tiger': packBandTiger(ctx, c); break;
    case 'eq': packBandEq(ctx, c); break;
    case 'hazard': packBandHazard(ctx, c); break;
    case 'film': packBandFilm(ctx, c, skin.body); break;
    default: packBandStraight(ctx, c);
  }
  ctx.restore();
}

function drawPackLid(ctx, skin) {
  const { w, h } = PACK_LID_SIZE;
  const t = skin.text;
  packFillBackground(ctx, skin, w, h);
  drawPackMotif(ctx, skin, w, h);
  drawPackBands(ctx, skin, 512, 330, w, h);

  ctx.textBaseline = 'top';
  ctx.fillStyle = skin.inkSub;
  ctx.textAlign = 'left';
  packFitText(ctx, t.code, 40, 38, { size: 22, family: 'Michroma', maxW: 560 });
  ctx.textAlign = 'right';
  packFitText(ctx, t.corner, 984, 38, { size: 22, family: 'Michroma', maxW: 360 });

  ctx.fillStyle = skin.inkMain;
  ctx.textAlign = 'left';
  packFitText(ctx, t.title, 36, 74, { size: 92, family: 'Michroma', maxW: 948 });

  ctx.fillStyle = skin.inkSub;
  packFitText(ctx, t.tagline, 40, 186, { weight: 700, size: 24, family: 'DM Sans', maxW: 600, spacing: 1 });

  ctx.strokeStyle = skin.inkSub;
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);
}

function drawPackFrontPlate(ctx, skin) {
  const { w, h } = PACK_PLATE_SIZE;
  const t = skin.text;
  packFillBackground(ctx, skin, w, h);
  drawPackMotif(ctx, skin, w, h);

  ctx.strokeStyle = skin.accent;
  ctx.lineWidth = 7;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  ctx.fillStyle = skin.inkMain;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  packFitText(ctx, t.plateTitle, 512, 114, { size: 54, family: 'Michroma', maxW: 900 });

  ctx.fillStyle = skin.accent;
  ctx.fillRect(120, 192, 784, 52);
  ctx.fillStyle = skin.plateBandInk;
  packFitText(ctx, `PRESS LATCH TO OPEN · ${t.jp}`, 512, 219, {
    weight: 700,
    size: 22,
    family: 'DM Sans',
    maxW: 750,
    spacing: 1,
  });
}

export function createBoosterLidTexture({ skin, boosterType = 'global', isGodPack = false } = {}) {
  const resolvedSkin = skin || resolvePackSkin(boosterType, isGodPack);
  const canvas = document.createElement('canvas');
  canvas.width = PACK_LID_SIZE.w;
  canvas.height = PACK_LID_SIZE.h;
  const ctx = canvas.getContext('2d');
  drawPackLid(ctx, resolvedSkin);
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, (c) => drawPackLid(c, resolvedSkin));
  return tex;
}

/**
 * Booster Front Graphic Plate (1024 x 314)
 */
export function createBoosterFrontPlateTexture({ skin, boosterType = 'global', isGodPack = false } = {}) {
  const resolvedSkin = skin || resolvePackSkin(boosterType, isGodPack);
  const canvas = document.createElement('canvas');
  canvas.width = PACK_PLATE_SIZE.w;
  canvas.height = PACK_PLATE_SIZE.h;
  const ctx = canvas.getContext('2d');
  drawPackFrontPlate(ctx, resolvedSkin);
  const tex = configureTexture(canvas, true);
  redrawWhenFontsReady(canvas, tex, (c) => drawPackFrontPlate(c, resolvedSkin));
  return tex;
}
