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
  const isBird = visageType === 'oiseau' || visageType === 'heron';

  if (isRedPanda) {
    drawRedPandaMarkings(ctx, cx, eyeY, eyeOffset, clairCouleur);
  } else if (visageType === 'herisson') {
    drawHedgehogFace(ctx, cx, eyeY, clairCouleur);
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
  drawCheeks(ctx, cx, eyeY, expression, isRedPanda);

  const activeEyeOffset = isBird ? 196 : eyeOffset;
  const activeEyeY = isBird ? 506 : eyeY;

  for (const sx of [-1, 1]) {
    drawEye(ctx, cx + sx * activeEyeOffset, activeEyeY, sx, expression);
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

export function getMouthMaskTexture(expression = 'neutre') {
  const exprKey = expression === 'cligne' ? 'neutre' : expression;
  if (mouthTextureCache.has(exprKey)) return mouthTextureCache.get(exprKey);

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

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  mouthTextureCache.set(exprKey, tex);
  return tex;
}
