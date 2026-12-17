/**
 * High-DPI Procedural Canvas Textures for MemeMasters 3D Hardware:
 *  - createCaseStickerOverlayTexture: Collector, seasonal & retro stickers pasted ON the outer 3D Jewel Case
 *    (in safe zones with random jitter/rotation; ZERO redundant "FOIL CASE" text stickers — the 3D material speaks for itself!)
 *  - createFrontLabelTexture: Authentic 90s handwritten paper label on the inner mini-cassette
 *  - createCassetteBackScreenTexture: Embedded 9:16 dark glass LCD screen on the back of the inner mini-cassette
 *  - createShellFooterTexture: Rarity stamp on the inner mini-cassette bottom
 *  - createSpineTexture: J-card spine visible through the clear left side of the jewel case
 *  - createBackJCardTexture: Detailed back J-card verso (stats, #tag, stickers, handwritten provenance — NO barcode!)
 *  - createBoosterLidTexture & createBoosterFrontPlateTexture: 5-Pack Booster Caddy art
 */

import * as THREE from 'three';
import { RARITIES, THEMES, HOLO_META, STICKER_CATALOG } from '../catalog.js?v=15';

function configureTexture(canvas, isSRGB = true) {
  const tex = new THREE.CanvasTexture(canvas);
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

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

/**
 * Draws a single collector/seasonal/retro sticker centered at (0, 0) in local transform space.
 */
function drawCollectorSticker(ctx, stickerId) {
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  switch (stickerId) {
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
      // Black & gold Founder / Day One lightning sticker
      ctx.fillStyle = '#141518';
      ctx.beginPath();
      ctx.roundRect(-108, -40, 216, 80, 12);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = '#FFD43B';
      ctx.font = '400 22px "Michroma", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡ DAY ONE', 0, -10);
      ctx.fillStyle = '#F2EEE2';
      ctx.font = '700 15px "DM Sans", sans-serif';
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
      // Warning triangle/diamond viral sticker
      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(74, 52);
      ctx.lineTo(-74, 52);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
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

    default:
      break;
  }
}

/**
 * Generates the transparent high-DPI sticker layer pasted directly onto the OUTER 3D JEWEL CASE LID.
 * Strictly respects user decisions:
 *   - NO redundant case finish text stickers ("FOIL CASE", "PRISMA", "GOLD EDITION") — 3D material is explicit!
 *   - Random/seasonal/retro stickers placed in safe zones with randomized jitter & rotation
 *   - Mechanical stamps: Serial ("No. 042/500"), Early Pull ("UPGRADED was C"), Lost Media ("ERASED" + scratches)
 */
export function createCaseStickerOverlayTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1152;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 768, 1152);

  const holo = tape.holo || 'none';

  // 1. Collector / Seasonal / Retro Stickers placed in safe zones
  const stickers = Array.isArray(tape.stickers) ? tape.stickers : [];
  for (const item of stickers) {
    const id = typeof item === 'string' ? item : item.id;
    if (!STICKER_CATALOG[id]) continue;
    const x = typeof item === 'object' && Number.isFinite(item.x) ? item.x : 162;
    const y = typeof item === 'object' && Number.isFinite(item.y) ? item.y : 118;
    const rot = typeof item === 'object' && Number.isFinite(item.rot) ? item.rot : 0;
    const scale = typeof item === 'object' && Number.isFinite(item.scale) ? item.scale : 1;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    drawCollectorSticker(ctx, id);
    ctx.restore();
  }

  // 2. Limited Serial collector stamp ("No. 042/500") pasted ON THE CASE (bottom-right safe slot)
  if (tape.serial) {
    ctx.save();
    ctx.translate(580, 1006);
    ctx.rotate(-0.1);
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
    ctx.fillText(`No. ${tape.serial}`, 0, 2);
    ctx.restore();
  }

  // 3. Early Pull round yellow sticker ("UPGRADED was C") pasted ON THE CASE (mid-right safe margin)
  if (tape.earlyFrom) {
    ctx.save();
    ctx.translate(642, 824);
    ctx.rotate(0.14);
    ctx.beginPath();
    ctx.arc(0, 0, 72, 0, Math.PI * 2);
    ctx.fillStyle = '#FFD43B';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#141518';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#141518';
    ctx.font = '700 20px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UPGRADED', 0, -13);
    ctx.font = '500 19px "DM Sans", sans-serif';
    ctx.fillText(`was ${tape.earlyFrom}`, 0, 15);
    ctx.restore();
  }

  // 4. Lost Media ("ERASED") red stamp + weathered scratches ON THE CASE
  if (tape.lost) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(54 + i * 76, 130 + (i % 3) * 190);
      ctx.lineTo(175 + i * 68, 285 + (i % 2) * 260);
      ctx.stroke();
    }
    ctx.translate(384, 540);
    ctx.rotate(-0.22);
    ctx.fillStyle = 'rgba(20, 21, 24, 0.84)';
    ctx.fillRect(-200, -56, 400, 112);
    ctx.strokeStyle = '#E74C3C';
    ctx.lineWidth = 8;
    ctx.strokeRect(-200, -56, 400, 112);
    ctx.fillStyle = '#E74C3C';
    ctx.font = '400 58px "Michroma", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ERASED', 0, 2);
    ctx.restore();
  }

  return configureTexture(canvas, true);
}

/**
 * Generates the authentic 90s handwritten paper label on the INNER MINI-CASSETTE.
 * Clean archival paper — ZERO clutter, ZERO "Proposé par" (which lives handwritten on the back J-card only!).
 */
export function createFrontLabelTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const theme = THEMES[tape.theme] || THEMES.humor;

  // Warm 90s matte archival cassette paper
  ctx.fillStyle = '#F2EEE2';
  ctx.fillRect(0, 0, 768, 512);

  // Subtle horizontal ruled lines like a blank camcorder tape sticker
  ctx.strokeStyle = 'rgba(29, 59, 168, 0.09)';
  ctx.lineWidth = 2;
  for (let y = 148; y < 480; y += 54) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(740, y);
    ctx.stroke();
  }

  // Top theme header band
  ctx.fillStyle = theme.color;
  ctx.fillRect(0, 0, 768, 76);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '400 24px "Michroma", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`MM-DV · #${tape.num}`, 28, 39);

  ctx.textAlign = 'right';
  ctx.fillText(theme.name, 740, 39);

  // Handwritten title in Permanent Marker blue ink
  ctx.save();
  ctx.translate(38, 148);
  ctx.rotate(-0.022);
  ctx.fillStyle = '#1D3BA8';
  ctx.font = '400 66px "Permanent Marker", cursive';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawWrappedText(ctx, tape.title.toUpperCase(), 0, 0, 680, 74, 3);
  ctx.restore();

  // Bottom metadata row: Creator + Duration
  ctx.fillStyle = '#3C3F47';
  ctx.font = '700 32px "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(tape.creator, 34, 462);

  ctx.fillStyle = '#1D3BA8';
  ctx.font = '400 42px "Permanent Marker", cursive';
  ctx.textAlign = 'right';
  ctx.fillText(tape.duration, 734, 464);

  return configureTexture(canvas, true);
}

/**
 * Generates the BACK FACE of the INNER MINI-CASSETTE:
 * Embedded 9:16 camcorder video screen framed in the CASSETTE'S RARITY SHELL COLOR!
 */
export function createCassetteBackScreenTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  const rarity = RARITIES[tape.rarity] || RARITIES.common;
  const theme = THEMES[tape.theme] || THEMES.humor;

  if (tape.lost) {
    ctx.fillStyle = '#5E6068';
  } else if (rarity.id === 'legendary') {
    const g = ctx.createLinearGradient(0, 0, 640, 960);
    g.addColorStop(0, '#8C6A2E');
    g.addColorStop(0.4, '#F4DC97');
    g.addColorStop(0.65, '#A8823A');
    g.addColorStop(1, '#E9CB7E');
    ctx.fillStyle = g;
  } else if (rarity.id === 'iconic') {
    const g = ctx.createLinearGradient(0, 0, 640, 960);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.45, '#F2EBDC');
    g.addColorStop(1, '#E5D6B5');
    ctx.fillStyle = g;
  } else if (rarity.id === 'mythic') {
    const g = ctx.createLinearGradient(0, 0, 640, 960);
    g.addColorStop(0, '#A31036');
    g.addColorStop(0.5, '#FF2E5B');
    g.addColorStop(1, '#C9184A');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = rarity.shellHex;
  }
  ctx.fillRect(0, 0, 640, 960);

  const shade = ctx.createLinearGradient(0, 0, 640, 960);
  shade.addColorStop(0, 'rgba(255,255,255,0.2)');
  shade.addColorStop(0.4, 'rgba(0,0,0,0.06)');
  shade.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 640, 960);

  // Clean dark glass 9:16 screen viewport (matching minimalist flat player — no extra bezel clutter!)
  ctx.fillStyle = '#07080A';
  ctx.fillRect(36, 36, 568, 806);
  ctx.strokeStyle = rarity.id === 'iconic' ? '#C9A24A' : '#2B2E36';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, 568, 806);

  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 40; y < 840; y += 6) {
    ctx.fillRect(38, y, 564, 2);
  }

  ctx.fillStyle = 'rgba(244, 241, 208, 0.36)';
  ctx.font = '400 34px "VT323", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`TAPE #${tape.num}`, 320, 440);

  // Pure archival paper title strip on the cassette back bezel
  ctx.fillStyle = '#F2EEE2';
  ctx.fillRect(36, 862, 568, 66);
  ctx.fillStyle = '#1D3BA8';
  ctx.font = '400 32px "Permanent Marker", cursive';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let t = tape.title.toUpperCase();
  if (t.length > 20) t = t.slice(0, 19) + '…';
  ctx.fillText(t, 54, 896);

  ctx.fillStyle = '#4A4D55';
  ctx.font = '400 16px "Michroma", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${rarity.code} · ${theme.name}`, 586, 896);

  return configureTexture(canvas, true);
}

/**
 * Generates the bottom printed RARITY footer on the INNER MINI-CASSETTE shell
 */
export function createShellFooterTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const rarity = RARITIES[tape.rarity] || RARITIES.common;

  ctx.fillStyle = rarity.id === 'iconic' ? 'rgba(20, 21, 24, 0.78)' : 'rgba(0, 0, 0, 0.36)';
  ctx.fillRect(0, 0, 512, 96);

  ctx.fillStyle = rarity.id === 'iconic' ? '#FFE89E' : 'rgba(255, 255, 255, 0.94)';
  ctx.font = '400 26px "Michroma", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(rarity.name, 34, 50);

  return configureTexture(canvas, true);
}

/**
 * Generates the outer left spine sticker pasted directly ON THE CASE spine
 * (100% crisp & visible on every case finish: Standard, Foil, Prisma, Gold, Glitch, Events).
 */
export function createSpineTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const theme = THEMES[tape.theme] || THEMES.humor;
  const rarity = RARITIES[tape.rarity] || RARITIES.common;

  ctx.clearRect(0, 0, 160, 1024);

  // Rounded matte archival sticker pasted onto the outer spine
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(8, 8, 144, 1008, 16);
  ctx.clip();

  ctx.fillStyle = '#EFECE2';
  ctx.fillRect(8, 8, 144, 1008);

  // Top archetype color cap
  ctx.fillStyle = theme.color;
  ctx.fillRect(8, 8, 144, 156);

  // Bottom rarity color cap
  ctx.fillStyle = rarity.shellHex;
  ctx.fillRect(8, 868, 144, 148);
  if (rarity.id === 'iconic') {
    ctx.strokeStyle = '#C9A24A';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 870, 140, 144);
  }

  ctx.save();
  ctx.translate(80, 512);
  ctx.rotate(-Math.PI / 2);

  // Bottom cap: rarity code
  ctx.fillStyle = rarity.lightShell ? '#141518' : '#FFFFFF';
  ctx.font = '400 30px "Michroma", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rarity.code, -430, 0);

  // Center: handwritten title
  ctx.fillStyle = '#1D3BA8';
  ctx.font = '400 46px "Permanent Marker", cursive';
  let shortTitle = tape.title.toUpperCase();
  if (shortTitle.length > 21) shortTitle = shortTitle.slice(0, 20) + '…';
  ctx.fillText(shortTitle, 8, 4);

  // Top cap: tape number
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '400 24px "Michroma", sans-serif';
  ctx.fillText(`#${tape.num}`, 426, 0);
  ctx.restore();

  // Subtle crisp sticker edge outline
  ctx.strokeStyle = 'rgba(20, 21, 24, 0.28)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(8, 8, 144, 1008, 16);
  ctx.stroke();

  ctx.restore();

  return configureTexture(canvas, true);
}

/**
 * Generates the detailed Back J-Card Verso ("Sticker dorsal") pasted on the back of the jewel case.
 * User decisions applied:
 *  - NO barcode (freed space used cleanly!)
 *  - Shows #tag, uploaded date, case finish, stickers list, stats & recycle value
 *  - Dedicated vintage lined "NOTES / PROVENANCE" area at the bottom with HANDWRITTEN
 *    "Proposé par @Pseudo" and/or "Échangé avec @Pseudo" (like a friend signing their tape!)
 */
export function createBackJCardTexture(tape) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1152;
  const ctx = canvas.getContext('2d');
  const rarity = RARITIES[tape.rarity] || RARITIES.common;
  const theme = THEMES[tape.theme] || THEMES.humor;
  const holo = HOLO_META[tape.holo] || HOLO_META.none;

  ctx.clearRect(0, 0, 768, 1152);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(52, 52, 664, 1048, 22);
  ctx.clip();

  // Matte archival paper card
  ctx.fillStyle = '#EFECE2';
  ctx.fillRect(52, 52, 664, 1048);

  // Header band in Archetype color
  ctx.fillStyle = theme.color;
  ctx.fillRect(52, 52, 664, 104);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '400 24px "Michroma", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MEMEMASTERS ARCHIVE', 80, 88);
  ctx.font = '400 18px "Michroma", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const tagPart = tape.tag ? ` · ${tape.tag.toUpperCase()}` : '';
  ctx.fillText(`${theme.name}${tagPart}`, 80, 124);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '400 32px "VT323", monospace';
  ctx.fillText(`#${tape.num}`, 686, 104);

  // Handwritten title + Creator
  ctx.fillStyle = '#0D216B';
  ctx.font = '400 46px "Permanent Marker", cursive';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawWrappedText(ctx, tape.title.toUpperCase(), 80, 178, 608, 52, 2);

  ctx.fillStyle = '#111318';
  ctx.font = '700 24px "DM Sans", sans-serif';
  ctx.fillText(`CREATOR  ${tape.creator}`, 80, 294);
  if (tape.date) {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1A1D24';
    ctx.font = '400 25px "VT323", monospace';
    ctx.fillText(tape.date, 688, 294);
    ctx.textAlign = 'left';
  }

  ctx.strokeStyle = '#0D0E12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(80, 336);
  ctx.lineTo(688, 336);
  ctx.stroke();

  const stickers = Array.isArray(tape.stickers) ? tape.stickers : [];
  const stickerNames = stickers
    .map((s) => STICKER_CATALOG[typeof s === 'string' ? s : s.id]?.name)
    .filter(Boolean);

  const rows = [
    ['TAPE RARITY', rarity.name + (tape.earlyFrom ? ` (WAS ${tape.earlyFrom})` : '')],
    ['CASE FINISH', holo.caseLabel + (tape.serial ? ` · #${tape.serial}` : '')],
    ['STICKERS', stickerNames.length ? stickerNames.join(', ') : 'NONE (MINT)'],
    ['TOTAL VIEWS', tape.views ? tape.views.toLocaleString('en-US') : '—'],
    ['LIKES · ENG.', `${tape.likes ? tape.likes.toLocaleString('en-US') : '—'} · ${tape.engagement || '—'}`],
    ['RUNTIME', tape.duration || '—'],
    ['RECYCLE VALUE', `${tape.recycleValue} SHARDS`],
  ];

  let y = 364;
  rows.forEach(([k, v]) => {
    ctx.fillStyle = '#1C1F26';
    ctx.font = '400 17px "Michroma", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(k, 80, y);

    ctx.fillStyle = '#08090C';
    ctx.font = '700 23px "DM Sans", sans-serif';
    ctx.textAlign = 'right';
    let valStr = String(v);
    if (valStr.length > 30) valStr = valStr.slice(0, 29) + '…';
    ctx.fillText(valStr, 688, y - 3);

    ctx.strokeStyle = 'rgba(14, 16, 20, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(80, y + 32);
    ctx.lineTo(688, y + 32);
    ctx.stroke();
    y += 54;
  });

  // Compact technical badges row
  const badgeY = 754;
  ctx.fillStyle = '#0E1015';
  ctx.fillRect(80, badgeY, 136, 40);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '400 17px "Michroma", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HI-FI SP', 148, badgeY + 20);

  ctx.strokeStyle = '#0E1015';
  ctx.lineWidth = 3;
  ctx.strokeRect(230, badgeY, 152, 40);
  ctx.fillStyle = '#0E1015';
  ctx.fillText(tape.tag ? tape.tag.toUpperCase() : '9:16 SHORT', 306, badgeY + 20);

  ctx.fillStyle = rarity.shellHex;
  ctx.fillRect(396, badgeY, 292, 40);
  if (rarity.id === 'iconic') {
    ctx.strokeStyle = '#C9A24A';
    ctx.lineWidth = 3;
    ctx.strokeRect(396, badgeY, 292, 40);
  }
  ctx.fillStyle = rarity.lightShell ? '#0E1015' : '#FFFFFF';
  ctx.fillText(rarity.name, 542, badgeY + 20);

  // =========================================================================
  // HANDWRITTEN PROVENANCE / "LENT BY" MEMO BOX (Replaces Barcode!)
  // Looks like a real cassette J-card where someone wrote their name by hand
  // =========================================================================
  const boxX = 80;
  const boxY = 824;
  const boxW = 608;
  const boxH = 216;

  ctx.fillStyle = '#F7F4EA';
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = 'rgba(14, 16, 20, 0.52)';
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  // Small printed micro-header inside the memo box
  ctx.fillStyle = '#1E2129';
  ctx.font = '400 15px "Michroma", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('NOTES / PROVENANCE', boxX + 18, boxY + 14);

  // Ruled notebook lines inside the box
  ctx.strokeStyle = 'rgba(20, 42, 128, 0.22)';
  ctx.lineWidth = 2;
  for (let ly = boxY + 86; ly <= boxY + 186; ly += 50) {
    ctx.beginPath();
    ctx.moveTo(boxX + 18, ly);
    ctx.lineTo(boxX + boxW - 18, ly);
    ctx.stroke();
  }

  const proposedBy = (tape.proposedBy || '').trim();
  const tradedFrom = (tape.tradedFrom || '').trim();

  if (proposedBy || tradedFrom) {
    let lineIdx = 0;
    if (proposedBy) {
      ctx.save();
      ctx.translate(boxX + 26, boxY + 52 + lineIdx * 54);
      ctx.rotate(-0.018);
      ctx.fillStyle = '#0D216B'; // Deep blue ballpoint/marker ink
      ctx.font = '400 34px "Permanent Marker", cursive';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`Proposé par ${proposedBy}`, 0, 0);
      ctx.restore();
      lineIdx += 1;
    }
    if (tradedFrom) {
      ctx.save();
      ctx.translate(boxX + 34, boxY + 58 + lineIdx * 56);
      ctx.rotate(0.015);
      ctx.fillStyle = '#0B0C10'; // Deep black felt pen ink (different hand!)
      ctx.font = '400 31px "Permanent Marker", cursive';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`Échangé avec ${tradedFrom}`, 0, 0);
      ctx.restore();
    }
  } else {
    // Empty blank ruled lines waiting for a signature
    ctx.save();
    ctx.fillStyle = '#3A3E48';
    ctx.font = '400 24px "Permanent Marker", cursive';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('— original owner copy —', boxX + boxW / 2, boxY + 122);
    ctx.restore();
  }

  // Archival footer line
  ctx.fillStyle = '#1E2129';
  ctx.font = '400 21px "VT323", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`MM-${tape.num}-${(tape.videoId || 'SHORT').toUpperCase().slice(0, 6)}`, 80, 1052);

  ctx.textAlign = 'right';
  ctx.font = '700 15px "DM Sans", sans-serif';
  ctx.fillText('EJECT TAPE TO PLAY · OFFICIAL YT EMBED', 688, 1055);

  ctx.restore();

  return configureTexture(canvas, true);
}

/**
 * Booster 5-Pack Lid Graphic Decal
 */
export function createBoosterLidTexture({ style = 'navy', isGodPack = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');

  if (isGodPack) {
    const g = ctx.createLinearGradient(0, 0, 1024, 680);
    g.addColorStop(0, '#1B160B');
    g.addColorStop(0.5, '#33260F');
    g.addColorStop(1, '#141008');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 680);
  } else if (style === 'crate') {
    ctx.fillStyle = '#F4C900';
    ctx.fillRect(0, 0, 1024, 680);
  } else {
    ctx.fillStyle = '#131B3D';
    ctx.fillRect(0, 0, 1024, 680);
  }

  ctx.save();
  ctx.translate(512, 410);
  ctx.rotate(-0.22);
  if (isGodPack) {
    ctx.fillStyle = '#FFD43B';
    ctx.fillRect(-700, -78, 1400, 48);
    ctx.fillStyle = '#FFF3C4';
    ctx.fillRect(-700, -30, 1400, 48);
    ctx.fillStyle = '#FF9F1C';
    ctx.fillRect(-700, 18, 1400, 48);
  } else if (style === 'crate') {
    ctx.fillStyle = '#D62828';
    ctx.fillRect(-700, -72, 1400, 46);
    ctx.fillStyle = '#141518';
    ctx.fillRect(-700, -26, 1400, 20);
  } else {
    ctx.fillStyle = '#FF453A';
    ctx.fillRect(-700, -78, 1400, 52);
    ctx.fillStyle = '#FF9F1C';
    ctx.fillRect(-700, -26, 1400, 52);
    ctx.fillStyle = '#FFD43B';
    ctx.fillRect(-700, 26, 1400, 52);
  }
  ctx.restore();

  const inkMain = style === 'crate' && !isGodPack ? '#D62828' : '#FFFFFF';
  const inkSub = style === 'crate' && !isGodPack ? '#141518' : (isGodPack ? '#FFD43B' : '#C9CCE0');

  ctx.fillStyle = inkSub;
  ctx.font = '400 28px "Michroma", sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(isGodPack ? 'MM-DV 60 · GOLD MASTER' : 'MM-DV 60 · SP', 48, 44);
  ctx.textAlign = 'right';
  ctx.fillText(isGodPack ? 'GOD PACK' : 'HIGH GRADE', 976, 44);

  ctx.fillStyle = inkMain;
  ctx.font = '400 116px "Michroma", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(isGodPack ? 'GOD PACK' : '5-PACK', 46, 114);

  ctx.fillStyle = inkSub;
  ctx.font = '700 30px "DM Sans", sans-serif';
  ctx.fillText(isGodPack ? '5× HOLO COLLECTOR CASES INSIDE' : '5 SEALED MYSTERY TAPES INSIDE', 52, 260);

  ctx.strokeStyle = inkSub;
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 976, 632);

  return configureTexture(canvas, true);
}

/**
 * Booster Front Graphic Plate
 */
export function createBoosterFrontPlateTexture({ style = 'navy', isGodPack = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (isGodPack) {
    ctx.fillStyle = '#241B0B';
  } else if (style === 'crate') {
    ctx.fillStyle = '#F4C900';
  } else {
    ctx.fillStyle = '#131B3D';
  }
  ctx.fillRect(0, 0, 1024, 256);

  const accent = isGodPack ? '#FFD43B' : (style === 'crate' ? '#D62828' : '#FF453A');
  const textCol = isGodPack ? '#FFF3C4' : (style === 'crate' ? '#D62828' : '#E8E6E1');

  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(26, 24, 972, 208);

  ctx.fillStyle = textCol;
  ctx.font = '400 66px "Michroma", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isGodPack ? 'MEMEMASTERS GOLD' : 'CASSETTE · 5-PACK', 512, 104);

  ctx.fillStyle = accent;
  ctx.fillRect(140, 162, 744, 44);
  ctx.fillStyle = style === 'crate' && !isGodPack ? '#F4C900' : '#141518';
  ctx.font = '700 24px "DM Sans", sans-serif';
  ctx.fillText(isGodPack ? 'PRESS LATCH TO UNLEASH 5 HOLO CASES' : 'PRESS LATCH TO EJECT · カセット 5本入', 512, 185);

  return configureTexture(canvas, true);
}
