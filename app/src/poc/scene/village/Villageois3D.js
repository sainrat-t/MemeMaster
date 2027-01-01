/**
 * Constructeur procédural haute finition des villageois 3D (7 espèces jouables + Boby).
 *
 * Sculpté façon figurine vinyle mat illustrée (tête joufflue lisse, contours bruns doux,
 * vraies ombres portées, zéro nez en triangle, Groom strictement réservé à Boby).
 *
 * Gabarit :
 * - Espèces joueur : 1,00 H (sol à y = 0, bas du crâne 0,55 H, sommet 1,00 H)
 * - Boby           : 7/9 H ≈ 0,778 H (tête, képi et costume propres dans boby.js)
 */

import * as THREE from 'three';
import { GABARIT, getEspeceSpec } from './especes.js';
import {
  FACE_MASK_UV,
  MOUTH_MASK_UV,
  getCrocEyeBumpTexture,
  getFaceMaskTexture,
  getMouthMaskTexture,
} from './visages.js';
import { buildBas, buildTenuePieces, createTorsoLatheGeometry } from './tenues.js';
import { buildChapeau } from './chapeaux.js';
import { buildObjetTenu } from './objets.js';
import { lieuObjet } from './objetsCommuns.js';
import { applyVillageoisAnimation, createBlinkController } from './animations.js';
import { creerDemarche } from './demarche.js';
import { mergeGeometries, tour } from './fonte.js';
import { creerCorne, creerSabot, creerToison, sansManches } from './laine.js';
import { creerOreille, creerTouffes, sculpterTete } from './boby.js';
import { creerBasket, creerBecFlamant, creerHouppeFlamant, creerLunettesGeek, creerPiquantsTete, TENUES_RESERVEES } from './pnj.js';
import { creerChaussureBateau, creerMufleJaguar, creerOreilleJaguar, creerQueueJaguar, pelageTeteJaguar, sculpterTeteJaguar } from './lazare.js';
import { creerCorpsSerpent, creerLunettesSerpent, creerMufleSerpent, peauMuseauSerpent, peauTeteSerpent, sculpterTeteSerpent } from './joseph.js';
import { creerChaussureEmile, creerMufleBlaireau, creerOreilleBlaireau, creerQueueBlaireau, pelageTeteBlaireau, sculpterTeteBlaireau } from './emile.js';
import { creerBecCanard, creerGantFaussaire, creerLoupeFaussaire, creerQueueCanard, plumageTeteCanard } from './faussaire.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

const DEG = Math.PI / 180;

/** Profil lissé : la silhouette perd ses facettes, les textures restent calées (v suit les points). */
function lisse(pts, pas = 4) {
  const c = new THREE.SplineCurve(pts);
  const n = (pts.length - 1) * pas;
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = c.getPoint(i / n);
    return new THREE.Vector2(Math.max(0, p.x), p.y);
  });
}
const bellyTextureCache = new Map();
const headGradientTexCache = new Map();
const limbAoTexCache = new Map();
const earTexCache = new Map();
const ringedTailTexCache = new Map();
const foxTailTexCache = new Map();
const noseTexCache = new Map();
const hornTexCache = new Map();
const crocSnoutTexCache = new Map();

function shadeHex(hex, factor) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function getHeadVinylTexture(mainHex) {
  if (headGradientTexCache.has(mainHex)) return headGradientTexCache.get(mainHex);
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, shadeHex(mainHex, 1.04));
  g.addColorStop(0.45, mainHex);
  g.addColorStop(0.84, shadeHex(mainHex, 0.96));
  g.addColorStop(1.0, shadeHex(mainHex, 0.86));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  headGradientTexCache.set(mainHex, tex);
  return tex;
}

function getLimbAoTexture(hex) {
  if (limbAoTexCache.has(hex)) return limbAoTexCache.get(hex);
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, shadeHex(hex, 0.80));
  g.addColorStop(0.28, hex);
  g.addColorStop(0.88, hex);
  g.addColorStop(1.0, shadeHex(hex, 0.92));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  limbAoTexCache.set(hex, tex);
  return tex;
}

function getNoseTexture(hex) {
  if (noseTexCache.has(hex)) return noseTexCache.get(hex);
  const W = 128;
  const H = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255, 250, 240, 0.42)';
  ctx.beginPath();
  ctx.ellipse(W * 0.5, H * 0.28, 18, 7, -0.1, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  noseTexCache.set(hex, tex);
  return tex;
}

function getBellyTorsoTexture(mainHex, lightHex) {
  const key = `hd|${mainHex}|${lightHex}`;
  if (bellyTextureCache.has(key)) return bellyTextureCache.get(key);

  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, shadeHex(mainHex, 0.88));
  g.addColorStop(0.22, mainHex);
  g.addColorStop(1.0, shadeHex(mainHex, 0.94));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = lightHex;
  ctx.beginPath();
  ctx.ellipse(W / 2, H * 0.62, 92, 94, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  bellyTextureCache.set(key, tex);
  return tex;
}

/**
 * Texture d'oreille front/back générique (évite tout Z-fighting entre face avant et arrière).
 */
function getEarFrontBackTexture(kind, outerHex, innerHex, rimHex = null) {
  const key = `${kind}|${outerHex}|${innerHex}|${rimHex || ''}`;
  if (earTexCache.has(key)) return earTexCache.get(key);

  const W = 512;
  const H = kind === 'lapin' ? 512 : 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (kind === 'lapin') {
    const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
    baseGrad.addColorStop(0.0, shadeHex(outerHex, 1.03));
    baseGrad.addColorStop(0.75, outerHex);
    baseGrad.addColorStop(1.0, shadeHex(outerHex, 0.90));
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);

    const pinkGrad = ctx.createLinearGradient(0, 56, 0, H - 56);
    pinkGrad.addColorStop(0.0, '#F7B5AE');
    pinkGrad.addColorStop(0.45, innerHex || '#F4A6A0');
    pinkGrad.addColorStop(1.0, '#DF8B85');
    ctx.fillStyle = pinkGrad;
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 0.53, 84, 176, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'chat') {
    const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
    baseGrad.addColorStop(0.0, shadeHex(outerHex, 1.02));
    baseGrad.addColorStop(1.0, shadeHex(outerHex, 0.92));
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);

    // Triangle adouci rose à l'intérieur devant (u = 0.5)
    ctx.fillStyle = innerHex || '#F4A6A0';
    ctx.beginPath();
    ctx.moveTo(W / 2, H * 0.24);
    ctx.quadraticCurveTo(W / 2 + 82, H * 0.65, W / 2 + 64, H * 0.88);
    ctx.lineTo(W / 2 - 64, H * 0.88);
    ctx.quadraticCurveTo(W / 2 - 82, H * 0.65, W / 2, H * 0.24);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'renard') {
    // Grande oreille pointue de renard : base rousse, pointe sombre (#3B2318), intérieur crème devant (u = 0.5)
    const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
    baseGrad.addColorStop(0.0, rimHex || '#3B2318');
    baseGrad.addColorStop(0.32, rimHex || '#3B2318');
    baseGrad.addColorStop(0.46, outerHex);
    baseGrad.addColorStop(1.0, shadeHex(outerHex, 0.92));
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);

    // Intérieur crème doux bien centré devant (+Z -> u = 0.5)
    ctx.fillStyle = innerHex || '#FFF5E2';
    ctx.beginPath();
    ctx.moveTo(W / 2, H * 0.22);
    ctx.quadraticCurveTo(W / 2 + 86, H * 0.64, W / 2 + 68, H * 0.90);
    ctx.lineTo(W / 2 - 68, H * 0.90);
    ctx.quadraticCurveTo(W / 2 - 86, H * 0.64, W / 2, H * 0.22);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'ours' || kind === 'souris') {
    // Disque / demi-sphère avec grand intérieur centré sur +Z (u = 0.5)
    ctx.fillStyle = outerHex;
    ctx.fillRect(0, 0, W, H);
    const rx = kind === 'souris' ? 98 : 84;
    const ry = kind === 'souris' ? 86 : 74;
    ctx.fillStyle = innerHex;
    ctx.beginPath();
    ctx.ellipse(W / 2, H * 0.54, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  earTexCache.set(key, tex);
  return tex;
}

function getHornTexture(hornHex) {
  if (hornTexCache.has(hornHex)) return hornTexCache.get(hornHex);
  const W = 256;
  const H = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = hornHex || '#D8C29A';
  ctx.fillRect(0, 0, W, H);
  // Stries douces de corne de bélier
  ctx.strokeStyle = 'rgba(110, 82, 46, 0.35)';
  ctx.lineWidth = 6;
  for (let x = 14; x < W; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  hornTexCache.set(hornHex, tex);
  return tex;
}

function getCrocSnoutTexture(mainHex, bellyHex) {
  const key = `${mainHex}|${bellyHex}`;
  if (crocSnoutTexCache.has(key)) return crocSnoutTexCache.get(key);
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Dessus vert crocodile, dessous crème-vert clair (#DCEB9E) avec ligne de sourire nette !
  ctx.fillStyle = mainHex;
  ctx.fillRect(0, 0, W, H * 0.60);
  ctx.fillStyle = bellyHex;
  ctx.fillRect(0, H * 0.60, W, H * 0.40);

  // Ligne de bouche souriante tout le long du museau
  ctx.strokeStyle = '#315824';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.56);
  ctx.quadraticCurveTo(W * 0.25, H * 0.64, W * 0.5, H * 0.61);
  ctx.quadraticCurveTo(W * 0.75, H * 0.64, W, H * 0.56);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  crocSnoutTexCache.set(key, tex);
  return tex;
}

function getFoxTailTexture(mainHex, tipHex) {
  const key = `${mainHex}|${tipHex}`;
  if (foxTailTexCache.has(key)) return foxTailTexCache.get(key);
  const W = 512;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // u (X) court de la racine (0) au bout touffu crème (1)
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0.0, mainHex);
  g.addColorStop(0.56, mainHex);
  g.addColorStop(0.68, tipHex || '#FFF5E2');
  g.addColorStop(1.0, tipHex || '#FFF5E2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  foxTailTexCache.set(key, tex);
  return tex;
}

function getRingedTailTexture(rustHex, darkHex) {
  const key = `${rustHex}|${darkHex}`;
  if (ringedTailTexCache.has(key)) return ringedTailTexCache.get(key);

  const W = 512;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0.00, rustHex);
  g.addColorStop(0.17, rustHex);
  g.addColorStop(0.21, darkHex);
  g.addColorStop(0.36, darkHex);
  g.addColorStop(0.40, rustHex);
  g.addColorStop(0.56, rustHex);
  g.addColorStop(0.60, darkHex);
  g.addColorStop(0.75, darkHex);
  g.addColorStop(0.79, rustHex);
  g.addColorStop(0.88, rustHex);
  g.addColorStop(0.93, darkHex);
  g.addColorStop(1.00, darkHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  ringedTailTexCache.set(key, tex);
  return tex;
}

const HEAD_PROFILE_POINTS = [
  [0.0, 0.0],
  [0.072, 0.004],
  [0.132, 0.016],
  [0.184, 0.038],
  [0.222, 0.070],
  [0.244, 0.112],
  [0.250, 0.156],
  [0.245, 0.204],
  [0.232, 0.254],
  [0.212, 0.304],
  [0.184, 0.352],
  [0.146, 0.394],
  [0.098, 0.426],
  [0.048, 0.444],
  [0.0, 0.450],
];

function applyOrganicCheekSculpt(geo) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const cheekBand = Math.exp(-Math.pow((y - 0.14) / 0.09, 2));
    const frontFactor = Math.max(0, z / 0.24);
    const sideFactor = Math.min(1, Math.abs(x) / 0.16);
    const puff = cheekBand * frontFactor * sideFactor * 0.012;
    pos.setX(i, x + Math.sign(x) * puff);
    pos.setZ(i, z + puff * 0.65);
  }
  geo.computeVertexNormals();
  return geo;
}

function createHeadLatheGeometry(sculpter = null, radialSegments = 52) {
  const pts = lisse(HEAD_PROFILE_POINTS.map(([r, y]) => new THREE.Vector2(r, y)), 3);
  const geo = new THREE.LatheGeometry(pts, radialSegments, -Math.PI, Math.PI * 2);
  geo.scale(1.0, 1.0, 0.91);
  sculpter?.(geo);
  applyOrganicCheekSculpt(geo);

  const norm = geo.attributes.normal;
  const rows = pts.length;
  const nA = new THREE.Vector3();
  const nB = new THREE.Vector3();
  for (let r = 0; r < rows; r++) {
    const iStart = r;
    const iEnd = radialSegments * rows + r;
    nA.fromBufferAttribute(norm, iStart);
    nB.fromBufferAttribute(norm, iEnd);
    nA.add(nB).normalize();
    norm.setXYZ(iStart, nA.x, nA.y, nA.z);
    norm.setXYZ(iEnd, nA.x, nA.y, nA.z);
  }
  norm.needsUpdate = true;
  return geo;
}

function createFaceMaskLatheGeometry(sculpter = null) {
  // Mêmes points que le crâne, à un rien au-dessus
  const innerPts = lisse(HEAD_PROFILE_POINTS.map(([r, y]) => new THREE.Vector2(r, y)), 3)
    .slice(6, -6)
    .map((p) => new THREE.Vector2(p.x * 1.008, p.y));
  const halfPhi = FACE_MASK_UV.phiLength * 0.5;
  const geo = new THREE.LatheGeometry(innerPts, 32, -halfPhi, FACE_MASK_UV.phiLength);
  geo.scale(1.0, 1.0, 0.91);
  sculpter?.(geo);
  return applyOrganicCheekSculpt(geo);
}

function createLegLatheGeometry(bodyScale = null) {
  const sy = bodyScale?.y ?? 1.0;
  const sxz = bodyScale?.xz ?? 1.0;
  const h = GABARIT.jambeHauteur * sy;
  const pts = [
    new THREE.Vector2(0.0, -h),
    new THREE.Vector2(0.036 * sxz, -h + 0.004 * sy),
    new THREE.Vector2(0.042 * sxz, -h + 0.024 * sy),
    new THREE.Vector2(0.045 * sxz, -h * 0.62),
    new THREE.Vector2(0.053 * sxz, -h * 0.28),
    new THREE.Vector2(0.058 * sxz, -0.012 * sy),
    new THREE.Vector2(0.054 * sxz, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  return new THREE.LatheGeometry(lisse(pts, 3), 22);
}

/**
 * Patte d'oiseau d'un seul tenant : genou, cheville, trois longs doigts palmés à la base, un doigt arrière.
 * Le bas des doigts touche le sol (y = -bassinY).
 */
function createBirdLegGeometry(isHeron = false, bodyScale = null, palmee = false) {
  const g = GABARIT.bassinY * (bodyScale?.y ?? 1.0);
  const k = isHeron ? 1 : 1.12;
  const f = isHeron ? 1 : 0.86;
  const geos = [
    tour(
      [[0, -g + 0.008], [0.021, -g + 0.012], [0.0165, -g + 0.04], [0.0145, -g * 0.66], [0.0215, -g * 0.5], [0.0155, -g * 0.36], [0.018, -0.02], [0, 0]]
        .map(([x, y]) => [x * k, y]), 16, 3),
  ];
  const doigt = (l, angle, gros = 1) => {
    const d = tour([[0, -0.012], [0.012, -0.006], [0.0135, l * 0.35], [0.0195, l * 0.78], [0.015, l * 0.95], [0, l]].map(([x, y]) => [x * gros, y]), 14, 3);
    d.rotateX(Math.PI / 2);
    d.scale(1, 0.78, 1);
    d.rotateY(angle);
    return d;
  };
  const pied = [doigt(0.1, 0), doigt(0.09, 0.5), doigt(0.09, -0.5), doigt(0.05, Math.PI, 0.8)];
  // Palmure : un éventail plat entre les doigts
  const palme = new THREE.SphereGeometry(1, 18, 10);
  if (palmee) palme.scale(0.072, 0.0105, 0.054);
  else palme.scale(0.044, 0.0085, 0.05);
  palme.translate(0, -0.003, palmee ? 0.046 : 0.034);
  pied.push(palme);
  for (const d of pied) {
    d.scale(f, f, f);
    d.translate(0, -g + 0.0145 * f, -0.004);
  }
  geos.push(...pied);
  const geo = mergeGeometries(geos);
  geos.forEach((x) => x.dispose());
  return geo;
}

/** Culotte de plumes en haut de la patte : elle relie la patte au ventre. */
function createBirdThighGeometry(isHeron = false, bodyScale = null) {
  const sy = bodyScale?.y ?? 1.0;
  const l = isHeron ? 0.1 : 0.07;
  return tour([[0, -l], [0.026, -l * 0.94], [0.043, -l * 0.62], [0.052, -l * 0.15], [0.048, 0.012], [0, 0.02]].map(([x, y]) => [x, y * sy]), 20, 3);
}

/** Plume souple : une goutte aplatie, courbée vers l'arrière puis vers le bas. */
function createPlumeGeometry(longueur, rayon, depart, courbe) {
  const geo = tour([[0, 0], [rayon * 0.6, longueur * 0.06], [rayon, longueur * 0.45], [rayon * 0.72, longueur * 0.8], [0, longueur]], 14, 5);
  geo.scale(1, 1, 0.6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getY(i);
    const e = pos.getZ(i);
    const k = courbe / longueur;
    const a = depart + k * u;
    // Arc de cercle d'angle `depart` (0 = vertical) à `depart + courbe`
    const y = (Math.sin(a) - Math.sin(depart)) / k;
    const z = (Math.cos(a) - Math.cos(depart)) / k;
    pos.setY(i, y + Math.sin(a) * e);
    pos.setZ(i, z + Math.cos(a) * e);
  }
  geo.computeVertexNormals();
  return geo;
}

function createFootGeometry(bodyScale = null) {
  const sxz = bodyScale?.xz ?? 1.0;
  const sy = Math.max(0.75, bodyScale?.y ?? 1.0);
  const geo = new THREE.SphereGeometry(1, 18, 12);
  geo.scale(0.049 * sxz, 0.032 * sy, 0.062 * sxz);
  const pos = geo.attributes.position;
  const flatY = -0.016 * sy;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < flatY) pos.setY(i, flatY);
  }
  geo.computeVertexNormals();
  return geo;
}

function disposeObjectTree(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.isMesh) {
      if (obj.geometry) obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m && m.dispose && m.dispose());
      } else if (obj.material && obj.material.dispose) {
        obj.material.dispose();
      }
    }
  });
}

function clearSlot(slot) {
  while (slot.children.length > 0) {
    const child = slot.children[0];
    slot.remove(child);
    disposeObjectTree(child);
  }
}

/**
 * Construit les oreilles (et cornes pour le Mouton) selon la fiche dans especes.js.
 */
function buildEars(spec, fur, headPivot) {
  const earCfg = spec.oreilles;
  const dynamicEarUpdaters = [];
  if (!earCfg || earCfg.type === 'aucune') {
    return { oreilleG: null, oreilleD: null, oreilleBase: null, dynamicEarUpdaters };
  }

  const oreilleG = new THREE.Group();
  oreilleG.name = 'oreille_G';
  const oreilleD = new THREE.Group();
  oreilleD.name = 'oreille_D';

  const localY = earCfg.y - GABARIT.teteBaseY;
  const localZ = earCfg.z ?? 0;

  oreilleG.position.set(earCfg.x, localY, localZ);
  oreilleD.position.set(-earCfg.x, localY, localZ);

  const tiltZ = (earCfg.inclinaisonZDeg || 0) * DEG;
  const tiltX = (earCfg.inclinaisonXDeg || 0) * DEG;

  const oreilleBase = {
    left: { x: tiltX, y: 0, z: -tiltZ },
    right: { x: tiltX, y: 0, z: tiltZ },
  };
  oreilleG.rotation.set(oreilleBase.left.x, 0, oreilleBase.left.z);
  oreilleD.rotation.set(oreilleBase.right.x, 0, oreilleBase.right.z);

  if (earCfg.type === 'lapin') {
    const r = earCfg.rayon || 0.05;
    const len = earCfg.longueur || 0.30;
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(r * 0.60, len * 0.06),
      new THREE.Vector2(r * 0.82, len * 0.20),
      new THREE.Vector2(r * 1.00, len * 0.42),
      new THREE.Vector2(r * 1.10, len * 0.64),
      new THREE.Vector2(r * 1.02, len * 0.80),
      new THREE.Vector2(r * 0.78, len * 0.92),
      new THREE.Vector2(r * 0.42, len * 0.98),
      new THREE.Vector2(0.0, len),
    ];
    const earGeo = new THREE.LatheGeometry(lisse(pts, 3), 28, -Math.PI, Math.PI * 2);
    earGeo.scale(1.0, 1.0, 0.52);

    const pos = earGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (z > 0) {
        const yBand = Math.sin(Math.min(1, Math.max(0, y / len)) * Math.PI);
        const xCenter = Math.max(0, 1 - Math.abs(x) / (r * 0.85));
        pos.setZ(i, z - yBand * xCenter * 0.011);
      }
    }
    earGeo.computeVertexNormals();

    const earMat = createVillageMaterial({
      map: getEarFrontBackTexture('lapin', fur.principal, earCfg.interieurCouleur || '#F4A6A0'),
    });
    dynamicEarUpdaters.push((nextFur) => {
      earMat.map = getEarFrontBackTexture('lapin', nextFur.principal, earCfg.interieurCouleur || '#F4A6A0');
      earMat.needsUpdate = true;
    });

    for (const pivot of [oreilleG, oreilleD]) {
      const ear = createSculptMesh(earGeo.clone(), earMat, { outline: 0.0058 });
      ear.position.y = -0.012;
      pivot.add(ear);
    }
    earGeo.dispose();
  } else if (earCfg.type === 'chat') {
    const r = earCfg.rayon || 0.072;
    const h = earCfg.hauteur || 0.145;
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(r * 0.96, h * 0.08),
      new THREE.Vector2(r * 0.86, h * 0.32),
      new THREE.Vector2(r * 0.62, h * 0.62),
      new THREE.Vector2(r * 0.30, h * 0.88),
      new THREE.Vector2(r * 0.10, h * 0.97),
      new THREE.Vector2(0.0, h),
    ];
    const earGeo = new THREE.LatheGeometry(lisse(pts, 3), 28, -Math.PI, Math.PI * 2);
    earGeo.scale(1.0, 1.0, 0.52);

    const earMat = createVillageMaterial({
      map: getEarFrontBackTexture('chat', fur.principal, earCfg.interieurCouleur || '#F4A6A0'),
    });
    dynamicEarUpdaters.push((nextFur) => {
      earMat.map = getEarFrontBackTexture('chat', nextFur.principal, earCfg.interieurCouleur || '#F4A6A0');
      earMat.needsUpdate = true;
    });

    for (const pivot of [oreilleG, oreilleD]) {
      const ear = createSculptMesh(earGeo.clone(), earMat, { outline: 0.0056 });
      // Enfoncée de -0.032 dans le crâne pour supprimer tout espace/décollement sous tous les angles
      ear.position.y = -0.032;
      pivot.add(ear);
    }
    earGeo.dispose();
  } else if (earCfg.type === 'renard') {
    // Grandes oreilles pointues de renard, pointes foncées, intérieur crème, bien ancrées au crâne
    const r = earCfg.rayon || 0.084;
    const h = earCfg.hauteur || 0.205;
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(r * 0.98, h * 0.08),
      new THREE.Vector2(r * 0.90, h * 0.30),
      new THREE.Vector2(r * 0.66, h * 0.60),
      new THREE.Vector2(r * 0.34, h * 0.86),
      new THREE.Vector2(r * 0.12, h * 0.96),
      new THREE.Vector2(0.0, h),
    ];
    const earGeo = new THREE.LatheGeometry(lisse(pts, 3), 28, -Math.PI, Math.PI * 2);
    earGeo.scale(1.0, 1.0, 0.52);

    const earMat = createVillageMaterial({
      map: getEarFrontBackTexture('renard', fur.principal, fur.clair, fur.pointes || '#3B2318'),
    });
    dynamicEarUpdaters.push((nextFur) => {
      earMat.map = getEarFrontBackTexture(
        'renard',
        nextFur.principal,
        nextFur.clair,
        nextFur.pointes || '#3B2318',
      );
      earMat.needsUpdate = true;
    });

    for (const pivot of [oreilleG, oreilleD]) {
      const ear = createSculptMesh(earGeo.clone(), earMat, { outline: 0.0056 });
      ear.position.y = -0.032;
      pivot.add(ear);
    }
    earGeo.dispose();
  } else if (earCfg.type === 'chien') {
    // Grandes oreilles larges, dodues et bien tombantes façon chiot (planche 2 #3)
    const [rx, ry, rz] = earCfg.rayons || [0.075, 0.2, 0.034];
    const pts = [
      new THREE.Vector2(0.0, -ry * 1.3),
      new THREE.Vector2(rx * 0.62, -ry * 1.24),
      new THREE.Vector2(rx * 1.0, -ry * 1.0),
      new THREE.Vector2(rx * 1.02, -ry * 0.68),
      new THREE.Vector2(rx * 0.8, -ry * 0.3),
      new THREE.Vector2(rx * 0.56, 0),
      new THREE.Vector2(0.0, ry * 0.16),
    ];
    const earGeo = new THREE.LatheGeometry(lisse(pts, 3), 28, -Math.PI, Math.PI * 2);
    earGeo.scale(1.0, 1.0, rz / rx);

    const earMat = createVillageMaterial({ color: fur.oreilles || shadeHex(fur.principal, 0.72) });
    dynamicEarUpdaters.push((nextFur) => {
      earMat.color.set(nextFur.oreilles || shadeHex(nextFur.principal, 0.72));
    });

    for (const [sx, pivot] of [
      [1, oreilleG],
      [-1, oreilleD],
    ]) {
      const ear = createSculptMesh(earGeo.clone(), earMat, { outline: 0.0058 });
      // Léger déport externe pour que le large lobe tombant encadre nettement les joues
      ear.position.set(sx * 0.012, 0, 0.01);
      // Posée contre la joue, l'avant légèrement ouvert
      ear.rotation.y = sx * 0.95;
      pivot.add(ear);
    }
    earGeo.dispose();
  } else if (earCfg.type === 'ours') {
    // 2 petites oreilles rondes dodues orientées plein face (+Z), avec creux couleur museau
    const r = earCfg.rayon || 0.068;
    // phiStart = -PI/2 -> u = 0.5 tombe exactement sur +Z sans tourner le disque !
    const earGeo = new THREE.SphereGeometry(r, 32, 20, -Math.PI / 2, Math.PI * 2);
    earGeo.scale(1.0, 0.95, 0.56);

    const earMat = createVillageMaterial({
      map: getEarFrontBackTexture('ours', fur.principal, fur.clair),
    });
    dynamicEarUpdaters.push((nextFur) => {
      earMat.map = getEarFrontBackTexture('ours', nextFur.principal, nextFur.clair);
      earMat.needsUpdate = true;
    });

    for (const pivot of [oreilleG, oreilleD]) {
      const ear = createSculptMesh(earGeo.clone(), earMat, { outline: 0.0055 });
      pivot.add(ear);
    }
    earGeo.dispose();
  } else if (earCfg.type === 'souris') {
    // 2 très grands disques ronds plein face (+Z), intérieur rose #F4A6A0
    const r = earCfg.rayon || 0.122;
    const earGeo = new THREE.SphereGeometry(r, 40, 22, -Math.PI / 2, Math.PI * 2);
    earGeo.scale(1.0, 1.0, (earCfg.epaisseur || 0.026) / r);

    const earMat = createVillageMaterial({
      map: getEarFrontBackTexture('souris', fur.principal, earCfg.interieurCouleur || '#F4A6A0'),
    });
    dynamicEarUpdaters.push((nextFur) => {
      earMat.map = getEarFrontBackTexture('souris', nextFur.principal, earCfg.interieurCouleur || '#F4A6A0');
      earMat.needsUpdate = true;
    });

    for (const pivot of [oreilleG, oreilleD]) {
      const ear = createSculptMesh(earGeo.clone(), earMat, { outline: 0.0062 });
      pivot.add(ear);
    }
    earGeo.dispose();
  } else if (earCfg.type === 'mouton') {
    // Ses oreilles sont sous la laine : seules les cornes dépassent
    const hornMat = createVillageMaterial({ map: getHornTexture(fur.cornes || '#D8C29A') });
    dynamicEarUpdaters.push((nextFur) => {
      hornMat.map = getHornTexture(nextFur.cornes || '#D8C29A');
      hornMat.needsUpdate = true;
    });

    const [hx, hy, hz] = earCfg.cornesPos || [0.21, 0.835, 0.0];
    for (const sx of [-1, 1]) {
      const hornMesh = createSculptMesh(creerCorne(sx), hornMat, { outline: 0.0052 });
      hornMesh.rotation.y = sx * -0.42;
      hornMesh.position.set(sx * hx, hy - GABARIT.teteBaseY, hz);
      headPivot.add(hornMesh);
    }
  } else if (earCfg.type === 'panda_roux') {
    for (const pivot of [oreilleG, oreilleD]) pivot.add(creerOreille(fur, earCfg));
  } else if (earCfg.type === 'jaguar') {
    for (const pivot of [oreilleG, oreilleD]) pivot.add(creerOreilleJaguar(fur, earCfg.rayon, pivot === oreilleD));
  } else if (earCfg.type === 'blaireau') {
    for (const pivot of [oreilleG, oreilleD]) pivot.add(creerOreilleBlaireau(fur, earCfg.rayon));
  }

  headPivot.add(oreilleG, oreilleD);
  return { oreilleG, oreilleD, oreilleBase, dynamicEarUpdaters };
}

/**
 * Touffes de fourrure douces sur les joues (Renard bicolore ; celles de Boby sont dans boby.js).
 */
function buildCheekTufts(fur, headPivot) {
  const upperMat = createVillageMaterial({ color: fur.principal });
  const lowerMat = createVillageMaterial({ color: fur.clair });
  // Trois mèches par joue, du haut vers le bas ; la plus basse est claire
  const meches = [
    [upperMat, 0.172, 0.036, 0.1, -1.42],
    [upperMat, 0.134, 0.042, 0.112, -1.7],
    [lowerMat, 0.094, 0.036, 0.096, -2.02],
  ];
  for (const [mat, y, r, l, a] of meches) {
    const geos = [-1, 1].map((sx) => {
      const g = tour([[0, 0], [r, 0.012], [r * 0.98, l * 0.42], [r * 0.6, l * 0.82], [0, l]], 14, 2);
      g.scale(1, 1, 0.66);
      g.rotateZ(sx * a);
      g.rotateY(sx * -0.12);
      g.translate(sx * 0.176, y, 0.05);
      return g;
    });
    headPivot.add(createSculptMesh(mergeGeometries(geos), mat, { outline: 0.0046 }));
    geos.forEach((g) => g.dispose());
  }

  return (nextFur) => {
    upperMat.color.set(nextFur.principal);
    lowerMat.color.set(nextFur.clair);
  };
}

/**
 * Houppe / crête de plumes pour Oiseau et Héron (reconnaissance de dos).
 */
function buildBirdCrest(fur, headPivot, kind = 'oiseau') {
  const mat = createVillageMaterial({ color: kind === 'heron' ? fur.ailes || '#8B98A8' : fur.principal });
  if (kind === 'heron') {
    // Aigrette : trois plumes souples qui partent du haut du crâne et retombent sur la nuque
    const plumes = [
      [0.2, 0.024, 0, 0.42, -0.1, 0],
      [0.16, 0.021, 0.034, 0.405, -0.115, 0.3],
      [0.16, 0.021, -0.034, 0.405, -0.115, -0.3],
    ].map(([l, ray, x, y, z, a]) => {
      const g = createPlumeGeometry(l, ray, 0.95, 1.25);
      g.rotateY(a);
      g.translate(x, y, z);
      return g;
    });
    headPivot.add(createSculptMesh(mergeGeometries(plumes), mat, { outline: 0.0046 }));
    plumes.forEach((g) => g.dispose());
  } else {
    // Petite houppe douce de 2 plumettes au sommet du crâne
    const pGeo = new THREE.SphereGeometry(0.028, 12, 8);
    pGeo.scale(0.7, 1.35, 0.7);
    const p1 = createSculptMesh(pGeo, mat, { outline: 0.0042 });
    p1.position.set(0, 0.455, -0.025);
    p1.rotation.x = -0.38;
    const p2 = createSculptMesh(pGeo, mat, { outline: 0.0038 });
    p2.position.set(0, 0.440, -0.068);
    p2.scale.setScalar(0.76);
    p2.rotation.x = -0.78;
    headPivot.add(p1, p2);
  }
  return (nextFur) => {
    mat.color.set(kind === 'heron' ? nextFur.ailes || '#8B98A8' : nextFur.principal);
  };
}

/**
 * Bec 3D sculpté pour l'Oiseau (court et dodu) ou le Héron (long et fuselé).
 */
function buildBirdBeak(fur, headPivot, isHeron = false) {
  const beakGroup = new THREE.Group();
  beakGroup.name = isHeron ? 'bec_heron' : 'bec_oiseau';
  const mat = createVillageMaterial({ color: fur.bec || '#E8963C' });
  const lowerMat = createVillageMaterial({ color: shadeHex(fur.bec || '#E8963C', 0.88) });

  if (isHeron) {
    // Long bec pointu mais doux au bout (planche 1 #5)
    const upperGeo = tour([[0, 0], [0.05, 0.006], [0.042, 0.08], [0.022, 0.18], [0.008, 0.235], [0, 0.24]], 20, 3);
    upperGeo.translate(0, -0.105, 0);
    upperGeo.rotateX(Math.PI / 2);
    upperGeo.scale(0.92, 0.7, 1.0);
    const upper = createSculptMesh(upperGeo, mat, { outline: 0.0048 });
    upper.position.set(0, 0.006, 0.092);
    upper.rotation.x = 0.06;

    const lowerGeo = new THREE.ConeGeometry(0.03, 0.13, 16);
    lowerGeo.rotateX(Math.PI / 2);
    lowerGeo.scale(0.85, 0.45, 1.0);
    const lower = createSculptMesh(lowerGeo, lowerMat, { outline: 0.0042 });
    lower.position.set(0, -0.02, 0.05);
    lower.rotation.x = 0.1;

    beakGroup.position.set(0, 0.710 - GABARIT.teteBaseY, 0.196);
    beakGroup.add(upper, lower);
  } else {
    // Petit bec d'oiseau rond et souriant (planche 2 #5)
    const upperGeo = tour([[0, 0], [0.064, 0.006], [0.056, 0.05], [0.03, 0.096], [0, 0.112]], 22, 3);
    upperGeo.translate(0, -0.05, 0);
    upperGeo.rotateX(Math.PI / 2);
    upperGeo.scale(1.12, 0.66, 1.0);
    const upper = createSculptMesh(upperGeo, mat, { outline: 0.0048 });
    upper.position.set(0, 0.008, 0.044);
    upper.rotation.x = 0.08;

    const lowerGeo = new THREE.SphereGeometry(0.036, 14, 10);
    lowerGeo.scale(1.15, 0.52, 1.25);
    const lower = createSculptMesh(lowerGeo, lowerMat, { outline: 0.0042 });
    lower.position.set(0, -0.012, 0.028);

    beakGroup.position.set(0, 0.706 - GABARIT.teteBaseY, 0.202);
    beakGroup.add(upper, lower);
  }

  headPivot.add(beakGroup);
  return (nextFur) => {
    const col = nextFur.bec || '#E8963C';
    mat.color.set(col);
    lowerMat.color.set(shadeHex(col, 0.88));
  };
}

/**
 * Bosses oculaires sur le sommet du crâne du Crocodile + 2 masques d'yeux synchronisés aux 8 expressions.
 */
function buildCrocEyeBumps(fur, headPivot, initialExpression) {
  const bumpMat = createVillageMaterial({ color: fur.principal });
  const bumpGeo = new THREE.SphereGeometry(0.064, 18, 14);
  bumpGeo.scale(0.95, 1.05, 0.95);

  const eyeCapGeo = new THREE.SphereGeometry(
    0.0655,
    14,
    12,
    Math.PI / 2 - 0.85,
    1.70,
    Math.PI / 2 - 0.85,
    1.70,
  );
  eyeCapGeo.scale(0.95, 1.05, 0.95);

  const eyeMats = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.088, 0.405, 0.065);

    const bump = createSculptMesh(bumpGeo.clone(), bumpMat, { outline: 0.0054 });
    pivot.add(bump);

    const eyeMat = createVillageMaterial({
      map: getCrocEyeBumpTexture(initialExpression, sx),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const eyeCap = new THREE.Mesh(eyeCapGeo.clone(), eyeMat);
    eyeCap.renderOrder = 3;
    pivot.add(eyeCap);

    eyeMats.push({ mat: eyeMat, side: sx });
    headPivot.add(pivot);
  }
  bumpGeo.dispose();
  eyeCapGeo.dispose();

  return {
    updateFur(nextFur) {
      bumpMat.color.set(nextFur.principal);
    },
    updateExpression(expr) {
      for (const item of eyeMats) {
        item.mat.map = getCrocEyeBumpTexture(expr, item.side);
        item.mat.needsUpdate = true;
      }
    },
  };
}

/**
 * Long museau sculpté du Crocodile (avance jusqu'à z ≈ 0,31, narines en bosse, 2 petites dents blanches).
 */
function buildCrocSnout(fur, headPivot) {
  const snoutGroup = new THREE.Group();
  snoutGroup.name = 'museau_crocodile';
  snoutGroup.position.set(0, 0.702 - GABARIT.teteBaseY, 0.215);

  const snoutMat = createVillageMaterial({ map: getCrocSnoutTexture(fur.principal, fur.clair) });
  const snoutGeo = new THREE.SphereGeometry(1, 24, 16);
  snoutGeo.scale(0.138, 0.068, 0.135);
  const snoutMesh = createSculptMesh(snoutGeo, snoutMat, { outline: 0.0058 });
  snoutGroup.add(snoutMesh);

  // 2 narines en bosse au bout du museau
  const nostrilOuterMat = createVillageMaterial({ color: fur.principal });
  const nostrilDotMat = createVillageMaterial({ color: fur.truffe || '#244A1E' });
  const bumpGeo = new THREE.SphereGeometry(0.022, 12, 10);
  const dotGeo = new THREE.SphereGeometry(0.0085, 8, 6);
  for (const sx of [-1, 1]) {
    const b = createSculptMesh(bumpGeo, nostrilOuterMat, { outline: 0.0032 });
    b.position.set(sx * 0.044, 0.046, 0.095);
    snoutGroup.add(b);

    const d = new THREE.Mesh(dotGeo, nostrilDotMat);
    d.position.set(sx * 0.046, 0.052, 0.112);
    snoutGroup.add(d);
  }

  // 2 petites dents blanches arrondies qui dépassent joliment sur le bord
  const toothMat = createVillageMaterial({ color: '#FFFDF7' });
  const toothGeo = new THREE.ConeGeometry(0.014, 0.032, 10);
  for (const sx of [-1, 1]) {
    const tooth = createSculptMesh(toothGeo, toothMat, { outline: 0.0026, castShadow: false });
    tooth.position.set(sx * 0.092, -0.022, 0.072);
    tooth.rotation.z = sx * -0.18;
    tooth.rotation.x = Math.PI; // pointe vers le bas (ou vers le haut selon planche 2 #4 -> vers le haut !)
    tooth.rotation.x = 0.08;
    snoutGroup.add(tooth);
  }

  headPivot.add(snoutGroup);
  return (nextFur) => {
    snoutMat.map = getCrocSnoutTexture(nextFur.principal, nextFur.clair);
    snoutMat.needsUpdate = true;
    nostrilOuterMat.color.set(nextFur.principal);
    nostrilDotMat.color.set(nextFur.truffe || '#244A1E');
  };
}

/**
 * Construit la queue d'après la fiche d'espèce.
 */
function buildTail(spec, fur, bassin, bodyScale = null) {
  const qCfg = spec.queue;
  const tailUpdaters = [];
  if (!qCfg) return { queue: null, tailUpdaters };

  const sy = bodyScale?.y ?? 1.0;
  const sxz = bodyScale?.xz ?? 1.0;
  const queue = new THREE.Group();
  queue.name = 'queue';
  const [qx, qy, qz] = qCfg.pos || GABARIT.queuePos;
  queue.position.set(qx * sxz, (qy - GABARIT.bassinY) * sy, qz * sxz);

  if (qCfg.type === 'laine') {
    // Posée avec la toison (laine.js)
  } else if (qCfg.type === 'jaguar') {
    queue.add(creerQueueJaguar(fur, qCfg.rayon));
  } else if (qCfg.type === 'blaireau') {
    queue.add(creerQueueBlaireau(fur));
  } else if (qCfg.type === 'canard') {
    queue.add(creerQueueCanard(fur));
  } else if (qCfg.type === 'pompon') {
    const r = qCfg.rayon || 0.054;
    const mat = createVillageMaterial({ color: qCfg.useMainFur ? fur.principal : fur.clair });
    const mesh = createSculptMesh(new THREE.SphereGeometry(r, 16, 12), mat, { outline: 0.0055 });
    mesh.position.set(0, 0.010, -r * 0.82);
    queue.add(mesh);
    tailUpdaters.push((nextFur) => mat.color.set(qCfg.useMainFur ? nextFur.principal : nextFur.clair));
  } else if (qCfg.type === 'chat') {
    // Tube fin (rayon 0,025, longueur 0,28) qui remonte en élégante courbe en S
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.0, 0.0),
      new THREE.Vector3(0.04, 0.01, -0.09),
      new THREE.Vector3(0.11, 0.08, -0.15),
      new THREE.Vector3(0.14, 0.19, -0.13),
      new THREE.Vector3(0.11, 0.25, -0.10),
    ]);
    const r = qCfg.rayon || 0.025;
    const mat = createVillageMaterial({ color: fur.principal });
    const tube = createSculptMesh(new THREE.TubeGeometry(curve, 24, r, 12, false), mat, { outline: 0.005 });
    const tip = createSculptMesh(new THREE.SphereGeometry(r * 1.05, 10, 8), mat, { outline: 0.0046 });
    tip.position.copy(curve.getPointAt(1));
    queue.add(tube, tip);
    tailUpdaters.push((nextFur) => mat.color.set(nextFur.principal));
  } else if (qCfg.type === 'chien') {
    // Capsule courte et dodue dressée joyeusement
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.0, 0.0),
      new THREE.Vector3(0.02, 0.03, -0.06),
      new THREE.Vector3(0.04, 0.11, -0.09),
    ]);
    const r = qCfg.rayon || 0.030;
    const mat = createVillageMaterial({ color: fur.principal });
    const tube = createSculptMesh(new THREE.TubeGeometry(curve, 16, r, 12, false), mat, { outline: 0.005 });
    const tip = createSculptMesh(new THREE.SphereGeometry(r * 0.96, 10, 8), mat, { outline: 0.0048 });
    tip.position.copy(curve.getPointAt(1));
    queue.add(tube, tip);
    tailUpdaters.push((nextFur) => mat.color.set(nextFur.principal));
  } else if (qCfg.type === 'souris') {
    // Tube très fin (rayon 0,013, longueur 0,35) qui s'enroule vers le côté
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.0, 0.0),
      new THREE.Vector3(0.07, -0.03, -0.08),
      new THREE.Vector3(0.18, -0.02, -0.10),
      new THREE.Vector3(0.24, 0.05, -0.05),
      new THREE.Vector3(0.22, 0.12, -0.01),
    ]);
    const r = qCfg.rayon || 0.013;
    const mat = createVillageMaterial({ color: fur.queueCouleur || '#E5A8AC' });
    const tube = createSculptMesh(new THREE.TubeGeometry(curve, 28, r, 10, false), mat, { outline: 0.0038 });
    const tip = createSculptMesh(new THREE.SphereGeometry(r, 8, 6), mat, { outline: 0.0034 });
    tip.position.copy(curve.getPointAt(1));
    queue.add(tube, tip);
    tailUpdaters.push((nextFur) => mat.color.set(nextFur.queueCouleur || '#E5A8AC'));
  } else if (qCfg.type === 'crocodile') {
    // Queue épaisse conique vers l'arrière et le côté + 3 petites écailles dorsales vert foncé
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.0, 0.0),
      new THREE.Vector3(0.06, -0.02, -0.10),
      new THREE.Vector3(0.16, -0.01, -0.18),
      new THREE.Vector3(0.26, 0.04, -0.17),
    ]);
    const baseR = qCfg.rayon || 0.072;
    const tubeGeo = new THREE.TubeGeometry(curve, 24, baseR, 14, false);
    const pos = tubeGeo.attributes.position;
    const uv = tubeGeo.attributes.uv;
    const c = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const u = Math.min(1, Math.max(0, uv.getX(i)));
      curve.getPointAt(u, c);
      v.fromBufferAttribute(pos, i).sub(c);
      v.multiplyScalar(Math.max(0.18, 1.0 - u * 0.84));
      pos.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z);
    }
    tubeGeo.computeVertexNormals();

    const mat = createVillageMaterial({ color: fur.principal });
    const ridgeMat = createVillageMaterial({ color: fur.crete || '#3B7D34' });
    const tube = createSculptMesh(tubeGeo, mat, { outline: 0.006 });
    queue.add(tube);

    const ridgeGeo = new THREE.SphereGeometry(0.022, 10, 8);
    ridgeGeo.scale(0.65, 1.15, 1.1);
    for (const u of [0.28, 0.52, 0.74]) {
      const pt = curve.getPointAt(u);
      const rScale = 1.0 - u * 0.45;
      const sc = createSculptMesh(ridgeGeo, ridgeMat, { outline: 0.0032 });
      sc.position.set(pt.x, pt.y + baseR * (1 - u * 0.75) * 0.85, pt.z);
      sc.scale.setScalar(rScale);
      queue.add(sc);
    }

    tailUpdaters.push((nextFur) => {
      mat.color.set(nextFur.principal);
      ridgeMat.color.set(nextFur.crete || '#3B7D34');
    });
  } else if (qCfg.type === 'renard') {
    // Grosse queue touffue de renard à bout crème, bien visible de face et de trois-quarts (planche 1 #2)
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.0, 0.0),
      new THREE.Vector3(0.09, -0.01, -0.08),
      new THREE.Vector3(0.20, 0.03, -0.11),
      new THREE.Vector3(0.27, 0.10, -0.08),
      new THREE.Vector3(0.29, 0.16, -0.04),
    ]);
    const baseR = qCfg.rayon || 0.068;
    const tubeGeo = new THREE.TubeGeometry(curve, 28, baseR, 16, false);
    const pos = tubeGeo.attributes.position;
    const uv = tubeGeo.attributes.uv;
    const c = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const u = Math.min(1, Math.max(0, uv.getX(i)));
      curve.getPointAt(u, c);
      v.fromBufferAttribute(pos, i).sub(c);
      const radiusFactor = 0.48 + Math.sin(Math.pow(u, 0.72) * Math.PI * 0.94) * 0.72;
      v.multiplyScalar(radiusFactor);
      pos.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z);
    }
    tubeGeo.computeVertexNormals();

    const tailMat = createVillageMaterial({ map: getFoxTailTexture(fur.principal, fur.clair) });
    const tipMat = createVillageMaterial({ color: fur.clair });
    const tube = createSculptMesh(tubeGeo, tailMat, { outline: 0.006 });
    const tip = createSculptMesh(new THREE.SphereGeometry(baseR * 0.56, 12, 10), tipMat, { outline: 0.0052 });
    tip.position.copy(curve.getPointAt(1));
    queue.add(tube, tip);

    tailUpdaters.push((nextFur) => {
      tailMat.map = getFoxTailTexture(nextFur.principal, nextFur.clair);
      tailMat.needsUpdate = true;
      tipMat.color.set(nextFur.clair);
    });
  } else if (qCfg.type === 'plumes') {
    // Petite queue en éventail de 3 plumes arrondies (Oiseau & Héron)
    const mat = createVillageMaterial({ color: fur.ailes || fur.principal });
    const fGeo = new THREE.SphereGeometry(0.036, 14, 10);
    fGeo.scale(0.75, 0.38, 1.85);
    const angles = [-0.36, 0, 0.36];
    for (const ang of angles) {
      const f = createSculptMesh(fGeo, mat, { outline: 0.0046 });
      f.position.set(Math.sin(ang) * 0.038, 0.015, -0.055 - Math.cos(ang) * 0.025);
      f.rotation.y = ang;
      f.rotation.x = 0.25;
      queue.add(f);
    }
    tailUpdaters.push((nextFur) => mat.color.set(nextFur.ailes || nextFur.principal));
  } else if (qCfg.type === 'annelee') {
    // Queue touffue annelée de Boby qui dépasse joliment sur le côté droit (+X)
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.0, 0.0),
      new THREE.Vector3(0.1 * sxz, -0.02, -0.085 * sxz),
      new THREE.Vector3(0.23 * sxz, 0.0, -0.13 * sxz),
      new THREE.Vector3(0.32 * sxz, 0.085, -0.12 * sxz),
      new THREE.Vector3(0.335 * sxz, 0.185, -0.085 * sxz),
    ]);

    const baseR = (qCfg.rayon || 0.060) * sxz;
    const tubeGeo = new THREE.TubeGeometry(curve, 40, baseR, 22, false);
    const pos = tubeGeo.attributes.position;
    const uv = tubeGeo.attributes.uv;
    const center = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const u = Math.min(1, Math.max(0, uv.getX(i)));
      curve.getPointAt(u, center);
      v.fromBufferAttribute(pos, i).sub(center);
      const radiusFactor = 0.56 + Math.sin(Math.pow(u, 0.72) * Math.PI * 0.92) * 0.62;
      v.multiplyScalar(radiusFactor);
      pos.setXYZ(i, center.x + v.x, center.y + v.y, center.z + v.z);
    }
    tubeGeo.computeVertexNormals();

    const tailMat = createVillageMaterial({
      map: getRingedTailTexture(fur.principal, fur.queueSombre || '#7B3219'),
    });
    const tailMesh = createSculptMesh(tubeGeo, tailMat, { outline: 0.0058 });
    queue.add(tailMesh);

    const tipEnd = curve.getPointAt(1.0);
    const tipMat = createVillageMaterial({ color: fur.queueSombre || '#7B3219' });
    const tipMesh = createSculptMesh(new THREE.SphereGeometry(baseR * 0.68, 14, 10), tipMat, {
      outline: 0.0052,
    });
    tipMesh.position.copy(tipEnd);
    queue.add(tipMesh);
  }

  bassin.add(queue);
  return { queue, tailUpdaters };
}

export function countTriangles(object3D) {
  let total = 0;
  if (!object3D) return 0;
  object3D.traverse((obj) => {
    if (!obj.isMesh || !obj.visible || !obj.geometry || obj.userData?.isOutline) return;
    const geo = obj.geometry;
    if (geo.index) {
      total += geo.index.count / 3;
    } else if (geo.attributes && geo.attributes.position) {
      total += geo.attributes.position.count / 3;
    }
  });
  return Math.round(total);
}

function resolveTenueForSpecies(spec, requestedTenue) {
  if (spec.tenueFixe) return spec.tenueFixe;
  if (TENUES_RESERVEES.includes(requestedTenue)) {
    if (import.meta.env?.DEV) {
      throw new Error(`createVillageois: la tenue '${requestedTenue}' est réservée (reçu espece='${spec.id}').`);
    }
    return 'ouvreur';
  }
  return requestedTenue || 'ouvreur';
}

export function createVillageois({
  espece = 'lapin',
  fourrure = 0,
  tenue = 'ouvreur',
  chapeau = null,
  expression = 'neutre',
  objet = null,
} = {}) {
  const spec = getEspeceSpec(espece);
  const isBoby = spec.id === 'boby';
  /** Boby et les PNJ gardent leur tenue et leur coiffe. */
  const fige = Boolean(spec.tenueFixe);
  const isHerisson = spec.id === 'herisson';
  const isJaguar = spec.id === 'jaguar';
  const isBlaireau = spec.id === 'blaireau';
  const isCanard = spec.id === 'canard';
  /** Ni bras ni jambes : leurs pivots restent, vides, pour les animations. */
  const isSerpent = spec.id === 'serpent';
  const bodyScale = spec.corpsEchelle || null;
  const bsy = bodyScale?.y ?? 1.0;
  const bsxz = bodyScale?.xz ?? 1.0;
  const neckH = spec.couHauteur || 0;
  const headScaleGlobal = spec.teteEchelleGlobale || 1.0;
  const isBird = spec.membresType === 'oiseau' || spec.membresType === 'heron';
  const isHeron = spec.membresType === 'heron';

  let currentFourrureIdx = Math.max(0, Math.min(fourrure || 0, spec.fourrures.length - 1));
  let currentFourrure = spec.fourrures[currentFourrureIdx];
  let currentTenue = resolveTenueForSpecies(spec, tenue);
  let currentChapeau = fige ? null : chapeau || null;
  let currentExpression = expression || 'neutre';
  // Boby sourit bouche fermée
  const bouche = () => {
    if (isJaguar) return { neutre: 'bougon', concentre: 'bougon', joyeux: 'sourire_felin', fier: 'sourire_felin' }[currentExpression] ?? currentExpression;
    if (isSerpent && ['neutre', 'joyeux', 'fier'].includes(currentExpression)) return 'sourire_serpent';
    return (isBoby || isHerisson) && currentExpression === 'joyeux' ? 'neutre' : currentExpression;
  };
  let currentAnim = 'repos';
  let currentObjet = objet || null;
  let animTime = 0;

  const blinkCtrl = createBlinkController();

  const group = new THREE.Group();
  group.name = `villageois_${spec.id}`;

  const bassin = new THREE.Group();
  bassin.name = 'bassin';
  bassin.position.set(0, GABARIT.bassinY * bsy, 0);
  group.add(bassin);

  const peauTete = (ton) => (isJaguar ? pelageTeteJaguar(currentFourrure) : isSerpent ? peauTeteSerpent(currentFourrure) : isBlaireau ? pelageTeteBlaireau(currentFourrure) : isCanard ? plumageTeteCanard(currentFourrure) : getHeadVinylTexture(ton));
  const headBaseColor = currentFourrure.visage || currentFourrure.principal;
  const limbColor =
    currentFourrure.pattes || currentFourrure.membres || currentFourrure.visage || currentFourrure.principal;
  const armColor =
    currentFourrure.ailes || currentFourrure.membres || currentFourrure.visage || currentFourrure.principal;

  const headFurMat = createVillageMaterial({ map: peauTete(headBaseColor) });
  const lightFurMat = createVillageMaterial({ color: currentFourrure.clair });
  const limbFurMat = createVillageMaterial({ map: getLimbAoTexture(limbColor) });
  const estMouton = spec.id === 'mouton';
  const pawFurMat = createVillageMaterial({ color: currentFourrure.sabots || limbColor });
  const armFurMat = createVillageMaterial({ color: armColor });
  const truffeMat = createVillageMaterial({
    map: getNoseTexture(currentFourrure.truffe || '#4A2E20'),
    roughness: 0.52,
  });
  const torsoBareMat = createVillageMaterial({
    map: getBellyTorsoTexture(currentFourrure.principal, currentFourrure.clair),
  });

  // --- Jambes fuselées & Pattes stables (ou pattes fines d'oiseau/héron) ---
  const legGeo = isBird ? createBirdLegGeometry(isHeron, bodyScale, isCanard) : createLegLatheGeometry(bodyScale);
  const footGeo = isBird ? null : estMouton ? creerSabot() : createFootGeometry(bodyScale);
  const thighGeo = isBird ? createBirdThighGeometry(isHeron, bodyScale) : null;
  const thighMat = isBird ? createVillageMaterial({ color: currentFourrure.principal }) : null;
  const footSy = Math.max(0.75, bsy);

  function makeLeg(sideName, xPos) {
    const pivot = new THREE.Group();
    pivot.name = sideName;
    pivot.position.set(xPos * bsxz, 0, 0);
    if (isSerpent) {
      bassin.add(pivot);
      return pivot;
    }

    const leg = createSculptMesh(legGeo, isBird ? pawFurMat : limbFurMat, {
      outline: isBird ? 0.0042 : 0.0056,
    });
    pivot.add(leg);

    if (isBird) {
      pivot.add(createSculptMesh(thighGeo, thighMat, { outline: 0.0052 }));
    } else {
      const foot = isHerisson ? creerBasket(bodyScale) : isJaguar ? creerChaussureBateau(bodyScale) : isBlaireau ? creerChaussureEmile(bodyScale) : createSculptMesh(footGeo, pawFurMat, { outline: 0.0056 });
      foot.position.set(0, -GABARIT.bassinY * bsy + 0.016 * footSy, GABARIT.piedCentreZ * bsxz);
      pivot.add(foot);
    }

    bassin.add(pivot);
    return pivot;
  }

  const jambeG = makeLeg('jambe_G', GABARIT.hancheX + 0.006);
  const jambeD = makeLeg('jambe_D', -(GABARIT.hancheX + 0.006));

  const serpent = isSerpent ? creerCorpsSerpent(currentFourrure) : null;
  if (serpent) group.add(serpent.anneaux, serpent.queue);
  let langue = null;

  // --- Queue ---
  const { queue, tailUpdaters } = buildTail(spec, currentFourrure, bassin, bodyScale);

  // --- Torse ---
  const torse = new THREE.Group();
  torse.name = 'torse';
  bassin.add(torse);

  const torsoMesh = createSculptMesh(createTorsoLatheGeometry(0, 28, bodyScale), torsoBareMat, {
    outline: 0.0068,
  });
  torsoMesh.name = 'torse_corps';
  torse.add(torsoMesh);

  // Long cou gracieux du Héron profondément ancré dans le torse et dans la tête (zéro anneau/interstice)
  let neckMat = null;
  if (neckH > 0) {
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.24 * bsy, (spec.couCourbe || 0) * 0.2),
      new THREE.Vector3(0, 0.28 * bsy + neckH * 0.48, -0.015 - (spec.couCourbe || 0)),
      new THREE.Vector3(0, (GABARIT.teteBaseY - GABARIT.bassinY) * bsy + neckH + 0.085, 0.008),
    ]);
    const neckGeo = new THREE.TubeGeometry(neckCurve, 24, spec.couRayon ?? 0.046, 20, false);
    // Évasé vers les épaules et vers la tête
    const np = neckGeo.attributes.position;
    const y0 = 0.24 * bsy;
    const y1 = (GABARIT.teteBaseY - GABARIT.bassinY) * bsy + neckH + 0.085;
    for (let i = 0; i < np.count; i++) {
      const u = (np.getY(i) - y0) / (y1 - y0);
      const k = 1 + (spec.couEvase ?? 1.25) * Math.pow(Math.max(0, 1 - u), 3.2) + 0.5 * Math.pow(Math.max(0, u), 5);
      np.setX(i, np.getX(i) * k);
      np.setZ(i, np.getZ(i) * k);
    }
    neckGeo.computeVertexNormals();
    neckMat = createVillageMaterial({ color: currentFourrure.principal });
    const neckMesh = createSculptMesh(neckGeo, neckMat, { outline: 0.0056 });
    neckMesh.name = 'cou_heron';
    torse.add(neckMesh);
  }

  const tenueTorsoSlot = new THREE.Group();
  tenueTorsoSlot.name = 'tenue_torse_slot';
  torse.add(tenueTorsoSlot);

  // --- Bras & Mains en boule (ou ailes stylisées pour Oiseau & Héron) ---
  const armLenFactor = Math.max(0.68, bsy * 1.12);
  const armLen = GABARIT.brasLongueur * armLenFactor;
  const armRadius = GABARIT.brasRayon * bsxz;
  const armCylLen = Math.max(0.015, armLen - armRadius * 2);
  const armGeo = new THREE.CapsuleGeometry(armRadius, armCylLen, 8, 16);
  const handGeo = isBird
    ? new THREE.SphereGeometry(0.044, 18, 12)
    : estMouton
    ? creerSabot(true)
    : new THREE.SphereGeometry(GABARIT.mainRayon * Math.max(0.86, bsxz), 16, 12);
  if (isBird) {
    handGeo.scale(0.92, 1.5, 0.5);
  }

  function makeArm(sideName, xPos) {
    const pivot = new THREE.Group();
    pivot.name = sideName;
    pivot.position.set(xPos * bsxz, (GABARIT.epauleY - GABARIT.bassinY) * bsy, 0);

    if (isSerpent) {
      torse.add(pivot);
      return { pivot, sleeveSlot: new THREE.Group(), hand: null };
    }

    const arm = createSculptMesh(armGeo, armFurMat, { outline: 0.0052 });
    arm.position.y = -armLen * 0.5;
    pivot.add(arm);

    const sleeveSlot = new THREE.Group();
    sleeveSlot.name = `${sideName}_manche_slot`;
    pivot.add(sleeveSlot);

    const handMat = isBlaireau ? createVillageMaterial({ color: '#FAF6EC' }) : estMouton ? pawFurMat : armFurMat;
    const hand = isCanard ? creerGantFaussaire() : createSculptMesh(handGeo, handMat, { outline: 0.0052 });
    hand.position.y = isBird ? -armLen - 0.01 : -armLen;
    pivot.add(hand);

    torse.add(pivot);
    return { pivot, sleeveSlot, hand };
  }

  const armLeft = makeArm('bras_G', GABARIT.epauleX);
  const armRight = makeArm('bras_D', -GABARIT.epauleX);

  const objetPivot = new THREE.Group();
  objetPivot.name = 'point_objet';
  if (serpent) serpent.prise.add(objetPivot);
  else {
    objetPivot.position.set(0, -armLen, 0.035);
    armRight.pivot.add(objetPivot);
  }

  // Ce qui se porte au lieu de se tenir : lunettes, écharpe, sac…
  const porteTorse = new THREE.Group();
  porteTorse.scale.set(bsxz, bsy, bsxz);
  torse.add(porteTorse);
  const porteTete = new THREE.Group();

  // Pantalon : une jambe par pivot
  const basG = new THREE.Group();
  const basD = new THREE.Group();
  jambeG.add(basG);
  jambeD.add(basD);

  // --- Tête sculptée haute résolution ---
  const sculpteur = isBoby ? sculpterTete : isJaguar ? sculpterTeteJaguar : isSerpent ? sculpterTeteSerpent : isBlaireau ? sculpterTeteBlaireau : null;
  const tete = new THREE.Group();
  tete.name = 'tete';
  tete.position.set(0, (GABARIT.teteBaseY - GABARIT.bassinY) * bsy + neckH, 0);
  tete.scale.fromArray(spec.formeTete || [1, 1, 1]).multiplyScalar(headScaleGlobal);
  torse.add(tete);
  const lun = spec.lunettes || {};
  porteTete.position.set(0, lun.y ?? 0.196, lun.z ?? 0.226);
  tete.add(porteTete);

  const headMesh = createSculptMesh(createHeadLatheGeometry(sculpteur), headFurMat, { outline: 0.0074 });
  headMesh.name = 'crane';
  tete.add(headMesh);

  const faceMaskMat = createVillageMaterial({
    map: getFaceMaskTexture({
      expression: currentExpression,
      visageType: spec.visage?.type || 'standard',
      moustaches: Boolean(spec.visage?.moustaches),
      clairCouleur: currentFourrure.visageClair || currentFourrure.clair,
      accentCouleur: currentFourrure.reflet || currentFourrure.bande || currentFourrure.rayures || currentFourrure.ailes || '',
    }),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const faceMaskMesh = new THREE.Mesh(createFaceMaskLatheGeometry(sculpteur), faceMaskMat);
  faceMaskMesh.name = 'masque_visage';
  faceMaskMesh.renderOrder = 2;
  faceMaskMesh.receiveShadow = true;
  tete.add(faceMaskMesh);

  // Particularités de tête selon l'espèce
  const updateCheekTufts = spec.visage?.touffesJoues
    ? buildCheekTufts(currentFourrure, tete)
    : null;
  if (isBoby) tete.add(creerTouffes(currentFourrure));
  if (isHerisson) tete.add(creerPiquantsTete(currentFourrure), creerLunettesGeek());
  if (isSerpent) tete.add(creerLunettesSerpent());
  if (isCanard) tete.add(creerLoupeFaussaire());
  const updateBirdCrest = spec.visage?.houppe
    ? buildBirdCrest(currentFourrure, tete, spec.visage.houppe)
    : null;
  const crocEyesCtrl = spec.visage?.bossesYeux
    ? buildCrocEyeBumps(currentFourrure, tete, currentExpression)
    : null;

  // --- Museau / Bec + Bouche + Truffe ---
  const muzCfg = spec.museau || {};
  let mouthMaskMat = null;
  let updateCrocSnout = null;
  let updateBirdBeak = null;

  if (muzCfg.type === 'bec_flamant') {
    tete.add(creerBecFlamant(currentFourrure), creerHouppeFlamant(currentFourrure));
  } else if (muzCfg.type === 'bec_canard') {
    tete.add(creerBecCanard(currentFourrure));
  } else if (muzCfg.type === 'crocodile') {
    updateCrocSnout = buildCrocSnout(currentFourrure, tete);
  } else if (muzCfg.type === 'bec_oiseau' || muzCfg.type === 'bec_heron') {
    updateBirdBeak = buildBirdBeak(currentFourrure, tete, muzCfg.type === 'bec_heron');
  } else {
    const [mrx, mry, mrz] = muzCfg.rayons || GABARIT.museauRayonsDefaut;
    const [mx, my, mz] = muzCfg.pos || GABARIT.museauPos;

    const museauGroup = new THREE.Group();
    museauGroup.name = 'museau_groupe';
    museauGroup.position.set(mx, my - GABARIT.teteBaseY, mz);
    tete.add(museauGroup);

    const museauGeo = new THREE.SphereGeometry(1, 24, 16);
    if (muzCfg.type === 'pointu') {
      // Museau légèrement effilé pour la Souris
      const pos = museauGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const z = pos.getZ(i);
        if (z > 0) {
          const pinch = 1.0 - z * 0.38;
          pos.setX(i, pos.getX(i) * pinch);
          pos.setY(i, pos.getY(i) * pinch);
        }
      }
      museauGeo.computeVertexNormals();
    }
    museauGeo.scale(mrx, mry, mrz);

    const isPointyOrLong = muzCfg.type === 'pointu' || mrz > 0.06;
    const museauMesh = createSculptMesh(museauGeo, isSerpent ? createVillageMaterial({ map: peauMuseauSerpent(currentFourrure) }) : lightFurMat, {
      outline: isPointyOrLong ? 0.0034 : 0,
      castShadow: false,
    });
    museauGroup.add(museauMesh);

    const mouthMaskGeo = new THREE.SphereGeometry(
      1.022,
      18,
      12,
      MOUTH_MASK_UV.phiStart,
      MOUTH_MASK_UV.phiLength,
      MOUTH_MASK_UV.thetaStart,
      MOUTH_MASK_UV.thetaLength,
    );
    mouthMaskGeo.scale(mrx, mry, mrz);
    mouthMaskMat = createVillageMaterial({
      map: getMouthMaskTexture(bouche(), isJaguar),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mouthMaskMesh = new THREE.Mesh(mouthMaskGeo, mouthMaskMat);
    mouthMaskMesh.name = 'masque_bouche';
    mouthMaskMesh.renderOrder = 3;
    museauGroup.add(mouthMaskMesh);

    const truffeGeo = new THREE.SphereGeometry(GABARIT.truffeRayon, 16, 12);
    const te = muzCfg.truffeEchelle ?? 1;
    truffeGeo.scale(1.12 * te, 0.72 * te, 0.74 * te);
    const truffeMesh = createSculptMesh(truffeGeo, truffeMat, { outline: 0, castShadow: false });
    truffeMesh.name = 'truffe';
    const [tx, ty, tz] = muzCfg.truffeOffset || [0, mry * 0.42, mrz * 0.88];
    truffeMesh.position.set(tx, ty, tz);
    if (!isSerpent) museauGroup.add(truffeMesh);
    if (isJaguar) museauGroup.add(creerMufleJaguar(currentFourrure, [mrx, mry, mrz]));
    if (isBlaireau) museauGroup.add(creerMufleBlaireau(currentFourrure, [mrx, mry, mrz]));
    if (isSerpent) {
      const m = creerMufleSerpent(currentFourrure, [mrx, mry, mrz]);
      museauGroup.add(m.mufle);
      langue = m.langue;
    }
  }

  // --- Oreilles (& cornes) ---
  const { oreilleG, oreilleD, oreilleBase, dynamicEarUpdaters } = buildEars(
    spec,
    currentFourrure,
    tete,
  );

  // --- Point d'accroche Chapeau ---
  const chapeauPivot = new THREE.Group();
  chapeauPivot.name = 'point_chapeau';
  const hatCfg = spec.chapeau || { offset: [0, 0.44, 0], echelle: 1.0, inclinaisonXDeg: 0 };
  chapeauPivot.position.set(hatCfg.offset[0], hatCfg.offset[1], hatCfg.offset[2]);
  chapeauPivot.scale.setScalar(hatCfg.echelle ?? 1.0);
  chapeauPivot.rotation.set(
    (hatCfg.inclinaisonXDeg || 0) * DEG,
    (hatCfg.inclinaisonYDeg || 0) * DEG,
    (hatCfg.inclinaisonZDeg || 0) * DEG,
  );
  tete.add(chapeauPivot);

  const laine = estMouton
    ? creerToison(currentFourrure, { tete, torse, brasG: armLeft.pivot, brasD: armRight.pivot, queue })
    : null;

  function refreshFaceTextures(useBlink = false) {
    const faceExpr = useBlink ? 'cligne' : currentExpression;
    faceMaskMat.map = getFaceMaskTexture({
      expression: faceExpr,
      visageType: spec.visage?.type || 'standard',
      moustaches: Boolean(spec.visage?.moustaches),
      clairCouleur: currentFourrure.visageClair || currentFourrure.clair,
      accentCouleur: currentFourrure.reflet || currentFourrure.bande || currentFourrure.rayures || currentFourrure.ailes || '',
    });
    faceMaskMat.needsUpdate = true;

    if (mouthMaskMat) {
      mouthMaskMat.map = getMouthMaskTexture(bouche(), isJaguar);
      mouthMaskMat.needsUpdate = true;
    }
    if (crocEyesCtrl) {
      crocEyesCtrl.updateExpression(faceExpr);
    }
  }

  function applyTenueVisual(nextTenueId) {
    clearSlot(tenueTorsoSlot);
    clearSlot(armLeft.sleeveSlot);
    clearSlot(armRight.sleeveSlot);
    clearSlot(basG);
    clearSlot(basD);
    laine?.tenue(nextTenueId);
    // Le mouton ne porte que le haut : sa laine traverserait le pantalon
    for (const s of laine ? [] : [basG, basD]) {
      const bas = buildBas(nextTenueId, bodyScale);
      if (bas) s.add(bas);
    }

    const { torsoGroup, sleeveL, sleeveR, calot } = buildTenuePieces(nextTenueId, bodyScale, currentFourrure);
    torsoMesh.visible = !torsoGroup;
    const manches = !(laine && sansManches(nextTenueId));
    if (torsoGroup) tenueTorsoSlot.add(torsoGroup);
    if (manches && sleeveL) armLeft.sleeveSlot.add(sleeveL);
    if (manches && sleeveR) armRight.sleeveSlot.add(sleeveR);

    if (fige) {
      clearSlot(chapeauPivot);
      if (calot) chapeauPivot.add(calot);
    }
  }

  function applyChapeauVisual(nextChapeauId) {
    if (fige) return;
    clearSlot(chapeauPivot);
    if (laine) chapeauPivot.position.y = laine.chapeau(nextChapeauId, hatCfg.offset[1]);
    const hatGroup = buildChapeau(nextChapeauId);
    if (hatGroup) chapeauPivot.add(hatGroup);
  }

  function applyObjetVisual(nextObjetId) {
    [objetPivot, porteTorse, porteTete].forEach(clearSlot);
    const propGroup = buildObjetTenu(nextObjetId, lun);
    if (propGroup) ({ main: objetPivot, torse: porteTorse, tete: porteTete })[lieuObjet(nextObjetId)].add(propGroup);
  }

  applyTenueVisual(currentTenue);
  if (!fige) {
    applyChapeauVisual(currentChapeau);
  }
  applyObjetVisual(currentObjet);

  const rig = {
    bassin,
    torse,
    tete,
    brasG: armLeft.pivot,
    brasD: armRight.pivot,
    jambeG,
    jambeD,
    queue,
    oreilleG,
    oreilleD,
    oreilleBase,
    chapeauPivot,
    objetPivot,
    bodyScaleY: bsy,
    angleSalut: isBoby || isHerisson || isJaguar || isBlaireau ? -112 : undefined,
    neckHeight: neckH,
  };

  const animer = (anim, t) => {
    applyVillageoisAnimation(rig, anim, t, currentExpression);
    serpent?.animer(rig, langue, anim, t);
  };
  animer(currentAnim, 0);
  const demarche = creerDemarche(rig);
  let anime = false;

  return {
    group,
    rig,
    espece: spec.id,
    getState() {
      return {
        espece: spec.id,
        fourrure: currentFourrureIdx,
        tenue: currentTenue,
        chapeau: isBoby ? 'kepi_directeur' : currentChapeau,
        expression: currentExpression,
        animation: currentAnim,
        objet: currentObjet,
      };
    },
    setExpression(nextExpr) {
      currentExpression = nextExpr || 'neutre';
      refreshFaceTextures(false);
      animer(currentAnim, animTime);
    },
    setTenue(nextTenue) {
      currentTenue = resolveTenueForSpecies(spec, nextTenue);
      applyTenueVisual(currentTenue);
    },
    setChapeau(nextChapeau) {
      if (fige) return;
      currentChapeau = nextChapeau || null;
      applyChapeauVisual(currentChapeau);
    },
    setFourrure(index) {
      const clamped = Math.max(0, Math.min(index || 0, spec.fourrures.length - 1));
      currentFourrureIdx = clamped;
      currentFourrure = spec.fourrures[clamped];

      const nextHead = currentFourrure.visage || currentFourrure.principal;
      const nextLimb =
        currentFourrure.pattes || currentFourrure.membres || currentFourrure.visage || currentFourrure.principal;
      const nextArm =
        currentFourrure.ailes || currentFourrure.membres || currentFourrure.visage || currentFourrure.principal;

      headFurMat.map = peauTete(nextHead);
      headFurMat.needsUpdate = true;
      lightFurMat.color.set(currentFourrure.clair);
      limbFurMat.map = getLimbAoTexture(nextLimb);
      limbFurMat.needsUpdate = true;
      pawFurMat.color.set(currentFourrure.sabots || nextLimb);
      armFurMat.color.set(nextArm);
      if (neckMat) neckMat.color.set(currentFourrure.principal);
      if (thighMat) thighMat.color.set(currentFourrure.principal);
      truffeMat.map = getNoseTexture(currentFourrure.truffe || '#4A2E20');
      truffeMat.needsUpdate = true;

      torsoBareMat.map = getBellyTorsoTexture(currentFourrure.principal, currentFourrure.clair);
      torsoBareMat.needsUpdate = true;

      for (const fn of dynamicEarUpdaters) fn(currentFourrure);
      for (const fn of tailUpdaters) fn(currentFourrure);
      if (updateCheekTufts) updateCheekTufts(currentFourrure);
      laine?.couleur(currentFourrure);
      if (updateBirdCrest) updateBirdCrest(currentFourrure);
      if (crocEyesCtrl) crocEyesCtrl.updateFur(currentFourrure);
      if (updateCrocSnout) updateCrocSnout(currentFourrure);
      if (updateBirdBeak) updateBirdBeak(currentFourrure);

      refreshFaceTextures(blinkCtrl.isBlinking());
    },
    setObjet(nextObjet) {
      currentObjet = nextObjet || null;
      applyObjetVisual(currentObjet);
    },
    play(animName) {
      // On ne tend pas la main pour un objet porté
      const suivante = !animName || (animName === 'tenir' && currentObjet && lieuObjet(currentObjet) !== 'main') ? 'repos' : animName;
      // Une fois animé, on fond la pose affichée dans la suivante ; une image fixe la prend d'un coup
      if (anime && suivante !== currentAnim) demarche.changer();
      currentAnim = suivante;
      if (!anime) animer(currentAnim, animTime);
    },
    /** `vitesse` (unités/s) fait trottiner le villageois par-dessus l'animation en cours. */
    update(dt = 0, { vitesse = 0, virage = 0 } = {}) {
      const safeDt = Math.min(dt, 0.1);
      if (safeDt > 0) anime = true;
      animTime += safeDt;
      demarche.neutraliser();
      const enMarche = currentAnim === 'marche';
      animer(enMarche ? 'repos' : currentAnim, animTime);
      demarche.appliquer(safeDt, enMarche ? vitesse || 1.6 : vitesse, virage, currentAnim === 'tenir' ? 'droite' : currentAnim === 'porter' || currentAnim === 'balayer' ? 'deux' : '');

      const canBlink = currentExpression !== 'joyeux' && currentExpression !== 'fier';
      if (canBlink) {
        const b = blinkCtrl.update(safeDt);
        if (b.changed) {
          refreshFaceTextures(b.blinking);
        }
      }
    },
    /** Pattes posées depuis le début (voir `demarche.js`). */
    get pas() {
      return demarche.pas;
    },
    getTriangleCount() {
      return countTriangles(group);
    },
    dispose() {
      disposeObjectTree(group);
    },
  };
}
