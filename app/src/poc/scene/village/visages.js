/**
 * Générateur de textures canvas haute définition (1024×1024 pour le visage, 512×512 pour la bouche)
 * inspiré du rendu figurine illustrée des planches de référence :
 * - Yeux expressifs chaleureux à double reflet, iris brun chaud et cil délicat
 * - Joues rosées fondues à l'aérographe + légère occlusion douce autour du museau
 * - Grand masque crème panda roux et sourcils ronds nets pour Boby
 * - 8 expressions + clignement, zéro nez en triangle.
 */

import * as THREE from 'three';

export const EXPRESSIONS_CATALOG = [
  { id: 'neutre', nom: 'Neutre', pour: 'tous' },
  { id: 'joyeux', nom: 'Joyeux', pour: 'tous' },
  { id: 'emerveille', nom: 'Émerveillé', pour: 'tous' },
  { id: 'concentre', nom: 'Concentré', pour: 'joueur' },
  { id: 'surpris', nom: 'Surpris', pour: 'tous' },
  { id: 'calcul', nom: 'Calcul', pour: 'boby' },
  { id: 'fatigue', nom: 'Fatigué', pour: 'boby' },
  { id: 'fier', nom: 'Fier', pour: 'boby' },
];

export const EXPRESSION_IDS = EXPRESSIONS_CATALOG.map((e) => e.id);

export const FACE_MASK_UV = Object.freeze({
  phiStart: Math.PI / 2 - 0.96,
  phiLength: 1.92,
  thetaStart: Math.PI / 2 - 0.92,
  thetaLength: 1.86,
});

export const MOUTH_MASK_UV = Object.freeze({
  phiStart: Math.PI / 2 - 0.88,
  phiLength: 1.76,
  thetaStart: Math.PI / 2 - 0.65,
  thetaLength: 1.38,
});

const faceTextureCache = new Map();
const mouthTextureCache = new Map();
const crocEyeTexCache = new Map();

function drawFourPointStar(ctx, cx, cy, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawRedPandaMarkings(ctx, cx, eyeY, eyeOffset, lightHex) {
  ctx.save();
  ctx.fillStyle = lightHex || '#FFF4DC';

  // Bandes sombres, de l'œil à la mâchoire, de part et d'autre du museau
  ctx.fillStyle = '#A3431F';
  for (const sx of [-1, 1]) {
    const x = (d) => cx + sx * d;
    ctx.beginPath();
    ctx.moveTo(x(150), eyeY + 40);
    ctx.bezierCurveTo(x(210), eyeY + 14, x(262), eyeY + 30, x(286), eyeY + 78);
    ctx.bezierCurveTo(x(312), eyeY + 150, x(318), eyeY + 206, x(262), eyeY + 262);
    ctx.quadraticCurveTo(x(170), eyeY + 296, x(60), eyeY + 268);
    ctx.lineTo(x(90), eyeY + 120);
    ctx.closePath();
    ctx.fill();
  }

  // Joues crème : bord intérieur en mèches
  ctx.fillStyle = lightHex || '#FFF4DC';
  for (const sx of [-1, 1]) {
    const x = (d) => cx + sx * d;
    ctx.beginPath();
    ctx.moveTo(x(330), eyeY + 34);
    ctx.quadraticCurveTo(x(300), eyeY + 84, x(262), eyeY + 104);
    ctx.quadraticCurveTo(x(292), eyeY + 122, x(300), eyeY + 142);
    ctx.quadraticCurveTo(x(274), eyeY + 170, x(244), eyeY + 178);
    ctx.quadraticCurveTo(x(280), eyeY + 200, x(292), eyeY + 218);
    ctx.quadraticCurveTo(x(268), eyeY + 250, x(238), eyeY + 262);
    ctx.quadraticCurveTo(x(330), eyeY + 306, x(420), eyeY + 236);
    ctx.quadraticCurveTo(x(470), eyeY + 150, x(420), eyeY + 74);
    ctx.quadraticCurveTo(x(380), eyeY + 36, x(330), eyeY + 34);
    ctx.fill();
  }

  // Sourcils crème, ovales
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + sx * (eyeOffset - 24), eyeY - 136, 58, 38, sx * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMuzzleAmbientHalo(ctx, cx, eyeY) {
  // Occlusion douce chaude autour de l'implantation du museau pour le fondre organiquement dans les joues
  ctx.save();
  const rg = ctx.createRadialGradient(cx, eyeY + 102, 54, cx, eyeY + 108, 160);
  rg.addColorStop(0, 'rgba(92, 56, 36, 0.16)');
  rg.addColorStop(0.55, 'rgba(92, 56, 36, 0.06)');
  rg.addColorStop(1, 'rgba(92, 56, 36, 0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 108, 165, 118, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCheeks(ctx, cx, eyeY, expression, isRedPanda) {
  const alpha =
    expression === 'joyeux' || expression === 'emerveille' || expression === 'fier'
      ? 0.64
      : expression === 'fatigue'
        ? 0.30
        : 0.50;

  const cheekX = isRedPanda ? 292 : 276;
  const cheekY = isRedPanda ? eyeY + 106 : eyeY + 94;

  for (const sx of [-1, 1]) {
    const bx = cx + sx * cheekX;
    const rg = ctx.createRadialGradient(bx, cheekY, 10, bx, cheekY, 92);
    rg.addColorStop(0, `rgba(244, 132, 120, ${alpha})`);
    rg.addColorStop(0.58, `rgba(244, 132, 120, ${alpha * 0.52})`);
    rg.addColorStop(1, 'rgba(244, 132, 120, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(bx, cheekY, 94, 58, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWhiskers(ctx, cx, eyeY) {
  ctx.save();
  ctx.strokeStyle = 'rgba(64, 44, 34, 0.72)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  for (const sx of [-1, 1]) {
    const lines = [
      [-24, -0.22],
      [8, 0.0],
      [40, 0.2],
    ];
    for (const [dy, slope] of lines) {
      const x1 = cx + sx * 246;
      const y1 = eyeY + 104 + dy;
      const x2 = x1 + sx * 112;
      const y2 = y1 + slope * 112;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawEye(ctx, ex, ey, sx, expression) {
  const ink = '#332219';
  const rx = 48;
  const ry = 76;

  ctx.save();
  // Grands yeux : plus lisibles de loin, plus doux de près
  ctx.translate(ex, ey);
  ctx.scale(1.16, 1.16);
  ctx.translate(-ex, -ey);
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (expression === 'cligne') {
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(ex, ey - 4, 48, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (expression === 'joyeux') {
    // Beaux arcs souriants façon planche 2 (Lapin joyeux)
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(ex, ey + 28, 54, Math.PI * 1.13, Math.PI * 1.87);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (expression === 'fier') {
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(ex, ey + 20, 50, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(ex - sx * 36, ey - 74);
    ctx.quadraticCurveTo(ex, ey - 94, ex + sx * 36, ey - 70);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (expression === 'surpris') {
    const r = 40;
    ctx.beginPath();
    ctx.arc(ex, ey - 4, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex + 12, ey - 16, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(ex, ey - 68, 42, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (expression === 'emerveille') {
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx * 1.16, ry * 1.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7A4E34';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 28, rx * 0.72, ry * 0.34, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    drawFourPointStar(ctx, ex + 8, ey - 26, 32, 12);
    ctx.beginPath();
    ctx.arc(ex - 20, ey + 28, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (expression === 'calcul') {
    if (sx === -1) {
      ctx.beginPath();
      ctx.ellipse(ex, ey + 12, rx * 1.05, ry * 0.44, -0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex + 12, ey + 2, 12, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 17;
      ctx.beginPath();
      ctx.moveTo(ex - 52, ey - 36);
      ctx.lineTo(ex + 50, ey - 20);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx * 0.98, ry * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex + 12, ey - 28, 16, 20, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(ex, ey - 72, 44, Math.PI * 1.18, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (expression === 'fatigue') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ex - rx - 12, ey + 4, (rx + 12) * 2, ry + 20);
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex + 12, ey + 22, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = ink;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(ex - rx - 8, ey + 4 + sx * -8);
    ctx.lineTo(ex + rx + 8, ey + 4 + sx * 8);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Neutre & Concentré : grands yeux brillants façon figurine illustrée
  ctx.beginPath();
  ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iris noisette qui s'éclaire vers le bas
  const iris = ctx.createLinearGradient(0, ey - 10, 0, ey + ry);
  iris.addColorStop(0, 'rgba(122,76,48,0)');
  iris.addColorStop(0.55, 'rgba(142,88,54,.85)');
  iris.addColorStop(1, '#C08552');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.ellipse(ex, ey + 8, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(ex, ey - 2, rx * 0.46, ry * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Grand reflet lumineux blanc en haut
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(ex + 13, ey - 30, 19, 25, -0.22, 0, Math.PI * 2);
  ctx.fill();
  // Petit reflet secondaire
  ctx.beginPath();
  ctx.arc(ex - 15, ey + 24, 8, 0, Math.PI * 2);
  ctx.fill();

  // Petit cil externe très délicat pour la douceur illustrée
  ctx.strokeStyle = ink;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(ex + sx * (rx - 4), ey - 24);
  ctx.lineTo(ex + sx * (rx + 12), ey - 32);
  ctx.stroke();

  if (expression === 'concentre') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 19;
    ctx.beginPath();
    ctx.moveTo(ex - sx * 48, ey - 86);
    ctx.lineTo(ex + sx * 40, ey - 110);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCatForeheadStripes(ctx, cx, eyeY, stripeHex) {
  ctx.save();
  ctx.fillStyle = stripeHex || 'rgba(130, 92, 52, 0.55)';
  const stripes = [
    { dx: 0, w: 18, h: 78, rot: 0 },
    { dx: -52, w: 16, h: 66, rot: -0.14 },
    { dx: 52, w: 16, h: 66, rot: 0.14 },
  ];
  for (const s of stripes) {
    ctx.save();
    ctx.translate(cx + s.dx, eyeY - 210);
    ctx.rotate(s.rot);
    ctx.beginPath();
    ctx.roundRect(-s.w / 2, 0, s.w, s.h, s.w / 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawDogMarkings(ctx, cx, eyeY, eyeOffset, lightHex) {
  // Taches douces claires autour des yeux et du front façon chiot (planche 2)
  ctx.save();
  ctx.fillStyle = lightHex || '#F1E2BF';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + sx * (eyeOffset - 6), eyeY - 12, 92, 108, sx * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 86, 170, 96, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFoxMarkings(ctx, cx, eyeY, lightHex) {
  // Large masque crème sur le bas des joues remontant en pointe douce vers les côtés (planche 1 #2)
  ctx.save();
  ctx.fillStyle = lightHex || '#FFF5E2';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + sx * 228, eyeY + 116, 178, 108, sx * -0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 178, 260, 120, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Hérisson : visage crème en cœur, sous la ligne des piquants. */
function drawHedgehogFace(ctx, cx, eyeY, lightHex) {
  ctx.save();
  ctx.fillStyle = lightHex;
  ctx.beginPath();
  ctx.moveTo(cx, eyeY - 176);
  for (const s of [1, -1]) {
    const x = (d) => cx + s * d;
    const pts = [[x(90), eyeY - 262, x(330), eyeY - 236, x(430), eyeY - 40], [x(500), eyeY + 130, x(420), eyeY + 330, x(250), eyeY + 420], [x(140), eyeY + 480, x(60), eyeY + 490, cx, eyeY + 490]];
    if (s === 1) for (const p of pts) ctx.bezierCurveTo(...p);
    else {
      ctx.bezierCurveTo(x(60), eyeY + 490, x(140), eyeY + 480, x(250), eyeY + 420);
      ctx.bezierCurveTo(x(420), eyeY + 330, x(500), eyeY + 130, x(430), eyeY - 40);
      ctx.bezierCurveTo(x(330), eyeY - 236, x(90), eyeY - 262, cx, eyeY - 176);
    }
  }
  ctx.fill();
  ctx.restore();
}

/** Jaguar : clair autour des yeux et de la mâchoire, petites taches pleines au front et aux joues. */
function drawJaguarFace(ctx, cx, eyeY, lightHex, spotHex) {
  ctx.save();
  ctx.fillStyle = lightHex;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * 196, eyeY + 30, 92, 104, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + s * 170, eyeY + 214, 196, 118, s * -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 290, 240, 130, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = spotHex;
  for (const s of [-1, 1]) {
    const tache = (d, dy, rx, ry, rot = 0) => {
      ctx.beginPath();
      ctx.ellipse(cx + s * d, eyeY + dy, rx, ry, s * rot, 0, Math.PI * 2);
      ctx.fill();
    };
    // Front, en rangs qui s'écartent
    tache(34, -152, 11, 20, 0.2);
    tache(50, -212, 13, 22, 0.3);
    tache(102, -186, 14, 21, 0.55);
    tache(124, -248, 15, 23, 0.6);
    tache(182, -204, 15, 21, 0.9);
    tache(262, -168, 16, 22, 1.1);
    tache(322, -96, 17, 23, 0.4);
    // Joues
    tache(372, 6, 17, 23, 0.1);
    tache(402, 92, 17, 21, 0);
    tache(330, 214, 15, 18, 0.2);
    tache(392, 182, 16, 19, 0.2);
    // Larmier, du coin de l'œil au museau
    ctx.strokeStyle = spotHex;
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + s * 132, eyeY + 44);
    ctx.quadraticCurveTo(cx + s * 108, eyeY + 66, cx + s * 104, eyeY + 100);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(cx, eyeY - 262, 13, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Blaireau (Émile) : les bandes et joues sont peintes sur tout le crâne (zéro couture) ; ici les sourcils crème expressifs. */
function drawBadgerFace(ctx, cx, eyeY, eyeOffset, lightHex) {
  ctx.save();
  ctx.fillStyle = lightHex || '#FAF5E8';
  // Sourcils crème expressifs au-dessus des yeux (comme Boby) pour lire l'expression sur la bande sombre
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * (eyeOffset - 10), eyeY - 134, 56, 26, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Yeux d'Émile sur la bande sombre : iris ambre-noisette lumineux + contour doux pour briller sur le pelage charbon. */
function drawBadgerEye(ctx, ex, ey, sx, expression, lightHex) {
  const creme = lightHex || '#FAF5E8';
  if (expression === 'cligne' || expression === 'joyeux' || expression === 'fier') {
    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(1.12, 1.12);
    ctx.translate(-ex, -ey);
    ctx.strokeStyle = creme;
    ctx.lineCap = 'round';
    ctx.lineWidth = 22;
    ctx.beginPath();
    if (expression === 'cligne') {
      ctx.arc(ex, ey - 4, 46, Math.PI * 0.14, Math.PI * 0.86);
    } else {
      ctx.arc(ex, ey + 24, 50, Math.PI * 1.14, Math.PI * 1.86);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (expression === 'emerveille') {
    // Des étoiles plein les yeux : il pense à son SubBadger
    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(1.3, 1.24);
    for (const [ton, l, h] of [[creme, 60, 80], ['#332219', 52, 72]]) {
      ctx.fillStyle = ton;
      ctx.beginPath();
      ctx.ellipse(0, 0, l, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFD257';
    drawFourPointStar(ctx, 0, -8, 50, 17);
    ctx.fillStyle = '#FFFFFF';
    drawFourPointStar(ctx, 0, -8, 24, 9);
    drawFourPointStar(ctx, sx * 22, 44, 17, 6);
    ctx.restore();
    return;
  }
  // Petit cerne blanc-crème discret autour de l'œil pour qu'il se détache nettement sur le pelage charbon
  ctx.save();
  ctx.translate(ex, ey);
  ctx.scale(1.16, 1.16);
  ctx.translate(-ex, -ey);
  ctx.fillStyle = 'rgba(250, 245, 232, 0.86)';
  ctx.beginPath();
  ctx.ellipse(ex, ey, 56, 84, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawEye(ctx, ex, ey, sx, expression);
}

/** Le regard de Lazare : iris doré, paupière lourde qui tombe vers le nez, sourcil froncé. */
function drawGrumpyEye(ctx, ex, ey, sx, expression, spotHex) {
  const ink = '#332219';
  const ferme = expression === 'cligne';
  const x = (d) => ex + sx * d;
  if (ferme) drawEye(ctx, ex, ey, sx, 'cligne');
  else {
    ctx.save();
    // Ce qui dépasse sous la paupière
    ctx.beginPath();
    ctx.moveTo(x(-80), ey - 8);
    ctx.lineTo(x(80), ey - 46);
    ctx.lineTo(x(80), ey + 110);
    ctx.lineTo(x(-80), ey + 110);
    ctx.clip();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 60, 82, 0, 0, Math.PI * 2);
    ctx.fill();
    const iris = ctx.createLinearGradient(0, ey - 40, 0, ey + 74);
    iris.addColorStop(0, '#A9761F');
    iris.addColorStop(1, '#F3CB52');
    ctx.fillStyle = iris;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 4, 48, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 8, 25, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(ex + 16, ey - 8, 13, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Bord de la paupière
    ctx.save();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x(-62), ey - 10);
    ctx.quadraticCurveTo(x(4), ey - 38, x(70), ey - 42);
    ctx.stroke();
    ctx.restore();
  }
  // Sourcil épais, plus bas côté nez
  const b = expression === 'concentre' ? 12 : 0;
  ctx.save();
  ctx.fillStyle = spotHex;
  ctx.beginPath();
  ctx.moveTo(x(-84), ey - 58 + b);
  ctx.quadraticCurveTo(x(-88), ey - 88 + b, x(-56), ey - 92 + b);
  ctx.quadraticCurveTo(x(20), ey - 124 + b, x(84), ey - 104 + b);
  ctx.quadraticCurveTo(x(26), ey - 96 + b, x(-84), ey - 58 + b);
  ctx.fill();
  ctx.restore();
}

/**
 * Le regard du canard faussaire, sur un plumage sombre : blanc d'œil, paupière lourde, pupille en coin.
 * Le côté de la loupe (sx = 1) est grossi, et ne se ferme jamais tout à fait.
 */
function drawSlyEye(ctx, ex, ey, sx, expression, sombre, paupiere) {
  const loupe = sx > 0;
  const k = loupe ? 1.14 : 1;
  const grand = expression === 'surpris' || expression === 'emerveille';
  const content = expression === 'joyeux' || expression === 'fier';
  const ferme = expression === 'cligne';
  const ink = '#2A1E26';
  ctx.save();
  ctx.translate(ex, ey);
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  // Hauteurs des paupières, du haut (-84) au bas (84)
  const haut = ferme ? 30 : grand ? -90 : content ? -14 : expression === 'fatigue' ? 12 : loupe ? -36 : -20;
  const bas = content ? 34 : 90;
  const penche = grand ? 0 : sx * (expression === 'concentre' ? 26 : 15);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 66, 84, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#FFFBEA';
  ctx.fillRect(-90, -100, 180, 200);
  const px = grand ? 0 : expression === 'calcul' ? 24 : -14;
  ctx.fillStyle = '#C9962E';
  ctx.beginPath();
  ctx.ellipse(px, 14, grand ? 30 : 41, grand ? 34 : 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(px, 14, grand ? 17 : 26, grand ? 20 : 33, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(px + 13, 4, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Paupières
  ctx.fillStyle = paupiere;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(-110, -130);
  ctx.lineTo(-110, haut - penche);
  ctx.quadraticCurveTo(0, haut - 10, 110, haut + penche * -1 + penche * 2);
  ctx.lineTo(110, -130);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (content || ferme) {
    ctx.beginPath();
    ctx.moveTo(-110, 130);
    ctx.lineTo(-110, bas - (ferme ? 50 : 0) + 8);
    ctx.quadraticCurveTo(0, bas - (ferme ? 52 : 26), 110, bas - (ferme ? 50 : 0) + 8);
    ctx.lineTo(110, 130);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.ellipse(0, 0, 66, 84, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Sourcil : levé du côté de la loupe, bas de l'autre
  const s = (loupe ? -124 : -92) + (grand ? -18 : expression === 'concentre' ? 14 : 0);
  ctx.strokeStyle = sombre;
  ctx.lineWidth = 27;
  ctx.beginPath();
  if (loupe) {
    ctx.moveTo(-54, s + 10);
    ctx.quadraticCurveTo(4, s - 30, 66, s + 12);
  } else {
    ctx.moveTo(56, s + 24);
    ctx.quadraticCurveTo(0, s - 2, -64, s - 10);
  }
  ctx.stroke();
  ctx.restore();
}

function drawBearEyebrows(ctx, cx, eyeY, eyeOffset) {
  ctx.save();
  ctx.fillStyle = '#5A3A24';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(cx + sx * eyeOffset - 36, eyeY - 132, 72, 26, 13);
    ctx.fill();
  }
  ctx.restore();
}

export function getFaceMaskTexture({
  expression = 'neutre',
  visageType = 'standard',
  moustaches = false,
  clairCouleur = '#FFF4DC',
  accentCouleur = '',
} = {}) {
  const key = `hd|${expression}|${visageType}|${moustaches ? 1 : 0}|${clairCouleur}|${accentCouleur}`;
  if (faceTextureCache.has(key)) return faceTextureCache.get(key);

  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  const cx = S / 2;
  const eyeOffset = 186;
  const eyeY = 528;

  // Pour le crocodile, les yeux sont portés par les 2 bosses oculaires au sommet du crâne (§2) :
  // le masque principal ne dessine que les joues rosées douces sur les côtés du museau.
  if (visageType === 'crocodile') {
    drawCheeks(ctx, cx, eyeY + 20, expression, false);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    faceTextureCache.set(key, tex);
    return tex;
  }

  const isRedPanda = visageType === 'panda_roux';
  const isBird = visageType === 'oiseau' || visageType === 'heron' || visageType === 'canard';

  if (isRedPanda) {
    drawRedPandaMarkings(ctx, cx, eyeY, eyeOffset, clairCouleur);
  } else if (visageType === 'herisson') {
    drawHedgehogFace(ctx, cx, eyeY, clairCouleur);
  } else if (visageType === 'jaguar') {
    drawJaguarFace(ctx, cx, eyeY, clairCouleur, accentCouleur);
  } else if (visageType === 'blaireau') {
    drawBadgerFace(ctx, cx, eyeY, eyeOffset, clairCouleur, accentCouleur);
  } else if (visageType === 'renard') {
    drawFoxMarkings(ctx, cx, eyeY, clairCouleur);
  } else if (visageType === 'chat') {
    drawCatForeheadStripes(ctx, cx, eyeY, accentCouleur);
  } else if (visageType === 'chien') {
    drawDogMarkings(ctx, cx, eyeY, eyeOffset, clairCouleur);
  }

  if (!isBird) {
    drawMuzzleAmbientHalo(ctx, cx, eyeY);
  }
  if (visageType !== 'canard') drawCheeks(ctx, cx, eyeY, expression, isRedPanda);

  const activeEyeOffset = isBird ? 196 : eyeOffset;
  const activeEyeY = isBird ? 506 : eyeY;

  for (const sx of [-1, 1]) {
    if (visageType === 'jaguar' && ['neutre', 'concentre', 'cligne'].includes(expression)) {
      drawGrumpyEye(ctx, cx + sx * activeEyeOffset, activeEyeY, sx, expression, accentCouleur);
    } else if (visageType === 'blaireau') {
      drawBadgerEye(ctx, cx + sx * activeEyeOffset, activeEyeY, sx, expression, clairCouleur);
    } else if (visageType === 'canard') {
      drawSlyEye(ctx, cx + sx * activeEyeOffset, activeEyeY, sx, expression, '#173F36', accentCouleur);
    } else drawEye(ctx, cx + sx * activeEyeOffset, activeEyeY, sx, expression);
  }

  if (visageType === 'ours' && expression === 'neutre') {
    drawBearEyebrows(ctx, cx, eyeY, eyeOffset);
  }

  if (moustaches) {
    drawWhiskers(ctx, cx, eyeY);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  faceTextureCache.set(key, tex);
  return tex;
}

/**
 * Texture 256×256 d'un œil individuel peint sur chacune des 2 bosses oculaires du crocodile.
 * S'adapte aux 8 expressions + clignement.
 */
export function getCrocEyeBumpTexture(expression = 'neutre', side = 1) {
  const key = `${expression}|${side}`;
  if (crocEyeTexCache.has(key)) return crocEyeTexCache.get(key);

  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  const cx = S / 2;
  const cy = S / 2 + 6;
  const ink = '#2B211C';

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Fond blanc d'œil rond dans la bosse (comme planche 2 #4 crocodile !)
  if (expression !== 'cligne' && expression !== 'joyeux' && expression !== 'fier') {
    ctx.fillStyle = '#FFFDF6';
    ctx.strokeStyle = '#3B6E2A';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 56, 72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (expression === 'cligne') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
  } else if (expression === 'joyeux' || expression === 'fier') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(cx, cy + 16, 40, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (expression === 'surpris') {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx + 8, cy - 8, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === 'emerveille') {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 38, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    drawFourPointStar(ctx, cx + 4, cy - 14, 22, 8);
  } else if (expression === 'fatigue') {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 12, 32, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5FA845';
    ctx.fillRect(cx - 64, cy - 76, 128, 76);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(cx - 52, cy);
    ctx.lineTo(cx + 52, cy);
    ctx.stroke();
  } else {
    // Neutre, Concentré, Calcul
    const pupH = expression === 'calcul' && side === -1 ? 26 : 48;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 34, pupH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(cx + 10, cy - 14, 12, 16, -0.2, 0, Math.PI * 2);
    ctx.fill();

    if (expression === 'concentre') {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(cx - side * 44, cy - 42);
      ctx.lineTo(cx + side * 44, cy - 66);
      ctx.stroke();
    }
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  crocEyeTexCache.set(key, tex);
  return tex;
}

/** Où naissent les crocs de Lazare : [x, y] sur la ligne de la bouche, depuis son centre, et leur taille. */
const CROCS = {
  bougon: [[-56, 7, 1], [56, 7, 1]],
  sourire_felin: [[-58, 32, 1], [58, 32, 1]],
  emerveille: [[-48, -4, 0.82], [48, -4, 0.82]],
  surpris: [[-17, -12, 0.55], [17, -12, 0.55]],
  fatigue: [[-19, 6, 0.5], [19, 6, 0.5]],
  calcul: [[-18, 24, 0.9], [45, 4, 0.9]],
};

/** Crocs peints avec la bouche : ils suivent chaque expression. La texture est deux fois plus étirée en largeur. */
function drawFangs(ctx, cx, my, expression) {
  for (const [dx, dy, k] of CROCS[expression] ?? []) {
    ctx.save();
    ctx.translate(cx + dx, my + dy);
    ctx.scale(k, k * 2);
    ctx.fillStyle = '#FFFDF4';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-17, 0);
    ctx.quadraticCurveTo(-15, 22, 0, 40);
    ctx.quadraticCurveTo(15, 22, 17, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function getMouthMaskTexture(expression = 'neutre', crocs = false) {
  const exprKey = expression === 'cligne' ? 'neutre' : expression;
  const cle = crocs ? `${exprKey}|crocs` : exprKey;
  if (mouthTextureCache.has(cle)) return mouthTextureCache.get(cle);

  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  const cx = S / 2;
  const my = 304;
  const strokeColor = '#563425';

  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = '#D96A60';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const ouverte = ['emerveille', 'surpris', 'fatigue'].includes(exprKey);
  // Bouche fermée : la lèvre passe par-dessus la racine des crocs
  if (crocs && !ouverte) drawFangs(ctx, cx, my, exprKey);

  if (exprKey === 'joyeux' || exprKey === 'emerveille') {
    ctx.beginPath();
    ctx.moveTo(cx - 84, my - 12);
    ctx.quadraticCurveTo(cx, my + 4, cx + 84, my - 12);
    ctx.quadraticCurveTo(cx + 76, my + 96, cx, my + 96);
    ctx.quadraticCurveTo(cx - 76, my + 96, cx - 84, my - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F29A8E';
    ctx.beginPath();
    ctx.ellipse(cx, my + 60, 40, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (exprKey === 'sourire_felin') {
    // Large sourire fermé, babines relevées
    ctx.beginPath();
    ctx.moveTo(cx, my - 44);
    ctx.lineTo(cx, my + 4);
    for (const s of [-1, 1]) {
      ctx.moveTo(cx, my + 4);
      ctx.bezierCurveTo(cx + s * 26, my + 48, cx + s * 84, my + 44, cx + s * 112, my - 22);
    }
    ctx.stroke();
  } else if (exprKey === 'sourire_serpent') {
    // Le sourire de Joseph : une seule ligne, d'une joue à l'autre
    ctx.beginPath();
    ctx.moveTo(cx - 158, my - 44);
    ctx.quadraticCurveTo(cx - 136, my - 18, cx - 104, my - 6);
    ctx.quadraticCurveTo(cx, my + 34, cx + 104, my - 6);
    ctx.quadraticCurveTo(cx + 136, my - 18, cx + 158, my - 44);
    ctx.stroke();
  } else if (exprKey === 'bougon') {
    // La moue de Lazare : un « w » à l'envers
    ctx.beginPath();
    ctx.moveTo(cx, my - 44);
    ctx.lineTo(cx, my - 2);
    ctx.moveTo(cx - 96, my + 44);
    ctx.quadraticCurveTo(cx - 62, my - 8, cx, my - 2);
    ctx.quadraticCurveTo(cx + 62, my - 8, cx + 96, my + 44);
    ctx.stroke();
  } else if (exprKey === 'concentre') {
    ctx.beginPath();
    ctx.moveTo(cx - 60, my + 16);
    ctx.lineTo(cx + 60, my + 16);
    ctx.stroke();
  } else if (exprKey === 'surpris') {
    ctx.beginPath();
    ctx.ellipse(cx, my + 24, 36, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (exprKey === 'calcul') {
    ctx.beginPath();
    ctx.moveTo(cx - 60, my + 28);
    ctx.quadraticCurveTo(cx + 16, my + 28, cx + 76, my - 16);
    ctx.stroke();
  } else if (exprKey === 'fatigue') {
    ctx.beginPath();
    ctx.ellipse(cx, my + 28, 40, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (exprKey === 'fier') {
    ctx.beginPath();
    ctx.moveTo(cx - 76, my + 4);
    ctx.quadraticCurveTo(cx, my + 64, cx + 76, my + 4);
    ctx.stroke();
  } else {
    // Sourire « w » doux et généreux façon figurine (comme sur les 3 planches)
    ctx.beginPath();
    ctx.moveTo(cx, my - 44);
    ctx.lineTo(cx, my + 6);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx - 46, my + 6, 46, 0.08 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 46, my + 6, 46, 0.12 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
  }

  if (crocs && ouverte) drawFangs(ctx, cx, my, exprKey);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  mouthTextureCache.set(cle, tex);
  return tex;
}
