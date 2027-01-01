/** Le repaire du Ciné-Club : velours, bibliothèque, poêle, affiches et matériel de tournage. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { afficheCulte } from './affichesCultes';
import { BOIS, BOIS_CLAIR, ampoules, type Site } from './batiments';
import type { Obstacle } from './chemin';
import { courber } from './courbure';
import { forme, hasard, matrice, type Couleur, type Pose } from './lot';
import { plante, rangee, tourne } from './meubles';
import { toile } from './piece';
import type { Siege } from './types';

const LAITON = '#d9a441';
const VELOURS: Couleur = ['#7a2130', '#b43c4a'];
const NOIR = '#3b2f33';
const CREME = '#fff6e2';
const METAL: Couleur = ['#8a93a6', '#b9c1d0'];

// ---------------------------------------------------------------------------
// Affiches de genre, sans titre : des clins d'œil à reconnaître. Les personnages sont des animaux.
type Dessin = (c: CanvasRenderingContext2D) => void;
const rond = (c: CanvasRenderingContext2D, x: number, y: number, r: number, ton: string) => {
  c.fillStyle = ton;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
};
const ovale = (c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, ton: string, angle = 0) => {
  c.fillStyle = ton;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, 7);
  c.fill();
};
const trace = (c: CanvasRenderingContext2D, ton: string, pts: [number, number][]) => {
  c.fillStyle = ton;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.fill();
};

/** Tuiles de 256 × 384. */
export const DESSINS: Dessin[] = [
  // La fusée dans l'œil de la lune
  (c) => {
    c.fillStyle = '#2b3a67';
    c.fillRect(0, 0, 256, 384);
    for (let i = 0; i < 26; i++) rond(c, (i * 97) % 256, (i * 61) % 330, 1.5 + (i % 3), '#ffe9b8');
    rond(c, 128, 180, 92, '#f6dc9a');
    for (const [x, y, r] of [[70, 220, 13], [170, 238, 16], [120, 108, 10]]) rond(c, x, y, r, '#e3c077');
    rond(c, 96, 166, 10, '#5a4030');
    c.strokeStyle = '#5a4030';
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(124, 200, 36, 0.35, 2.5);
    c.stroke();
    c.save();
    c.translate(166, 152);
    c.rotate(0.7);
    c.fillStyle = '#e0544e';
    c.beginPath();
    c.roundRect(-17, -76, 34, 78, 15);
    c.fill();
    c.fillStyle = CREME;
    c.fillRect(-17, -48, 34, 9);
    c.restore();
  },
  // Un canard fait la planche, et ce qui monte
  (c) => {
    c.fillStyle = '#f7ead0';
    c.fillRect(0, 0, 256, 384);
    c.fillStyle = '#3f93b8';
    c.fillRect(0, 120, 256, 264);
    c.fillStyle = '#2f7598';
    c.fillRect(0, 250, 256, 134);
    // Canard, bonnet de bain à pois
    trace(c, '#f2c33c', [[76, 104], [100, 92], [104, 118]]);
    ovale(c, 122, 110, 38, 18, '#ffd95e');
    ovale(c, 112, 106, 19, 9, '#f2c33c', -0.2);
    rond(c, 150, 82, 20, '#ffd95e');
    ovale(c, 173, 87, 11, 5.5, '#ee8b3a');
    rond(c, 156, 81, 3.2, NOIR);
    c.fillStyle = '#e0544e';
    c.beginPath();
    c.arc(149, 79, 21.5, Math.PI * 0.95, Math.PI * 1.93);
    c.fill();
    for (const [x, y] of [[138, 70], [149, 64], [159, 69]]) rond(c, x, y, 2.6, CREME);
    c.fillStyle = '#3f93b8';
    c.fillRect(70, 120, 116, 14);
    c.fillStyle = 'rgba(255,255,255,.6)';
    c.fillRect(64, 119, 124, 3);
    trace(c, '#dfe7ea', [[128, 176], [186, 290], [178, 384], [78, 384], [70, 290]]);
    trace(c, '#4c3036', [[92, 292], [128, 262], [164, 292], [150, 326], [106, 326]]);
    for (let i = 0; i < 5; i++) trace(c, CREME, [[98 + i * 13, 288 - (i === 2 ? 14 : i % 4 ? 8 : 0)], [110 + i * 13, 288 - (i === 2 ? 14 : i % 4 ? 8 : 0)], [104 + i * 13, 304]]);
    rond(c, 100, 246, 5, NOIR);
    rond(c, 156, 246, 5, NOIR);
  },
  // La soucoupe
  (c) => {
    c.fillStyle = '#3b2f5c';
    c.fillRect(0, 0, 256, 384);
    for (let i = 0; i < 20; i++) rond(c, (i * 83) % 256, (i * 47) % 200, 2, '#cfe9ff');
    trace(c, 'rgba(255,232,150,.75)', [[100, 126], [156, 126], [222, 330], [34, 330]]);
    rond(c, 128, 104, 34, '#9fdccf');
    c.fillStyle = '#b9c1d0';
    c.beginPath();
    c.ellipse(128, 118, 84, 20, 0, 0, 7);
    c.fill();
    for (let i = 0; i < 5; i++) rond(c, 68 + i * 30, 120, 6, i % 2 ? '#e0544e' : '#ffe08a');
    c.fillStyle = '#4f8a56';
    c.fillRect(0, 318, 256, 66);
    c.fillStyle = CREME;
    c.beginPath();
    c.roundRect(98, 232, 60, 34, 14);
    c.fill();
    for (const x of [104, 116, 138, 149]) c.fillRect(x, 260, 7, 22);
    rond(c, 164, 234, 14, CREME);
    rond(c, 118, 246, 9, NOIR);
    rond(c, 142, 252, 7, NOIR);
  },
  // Soleil couchant sur l'Ouest
  (c) => {
    c.fillStyle = '#f2a24a';
    c.fillRect(0, 0, 256, 384);
    c.fillStyle = '#f7bf62';
    c.fillRect(0, 130, 256, 254);
    rond(c, 128, 210, 72, '#e0544e');
    trace(c, '#9c4a36', [[0, 250], [40, 180], [92, 180], [112, 262], [256, 262], [256, 384], [0, 384]]);
    c.fillStyle = '#5b2f2a';
    c.fillRect(0, 306, 256, 78);
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = '#2f5f4c';
    c.lineWidth = 24;
    c.beginPath();
    c.moveTo(188, 316);
    c.lineTo(188, 180);
    c.moveTo(188, 268);
    c.lineTo(150, 268);
    c.lineTo(150, 228);
    c.moveTo(188, 246);
    c.lineTo(226, 246);
    c.lineTo(226, 206);
    c.stroke();
    c.fillStyle = '#4c3036';
    c.beginPath();
    c.ellipse(76, 288, 48, 11, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.roundRect(50, 246, 52, 42, 16);
    c.fill();
  },
  // La maison sur la colline
  (c) => {
    c.fillStyle = '#26465a';
    c.fillRect(0, 0, 256, 384);
    rond(c, 172, 104, 58, '#ffe9b8');
    trace(c, '#182a33', [[0, 384], [0, 330], [90, 262], [170, 262], [256, 340], [256, 384]]);
    c.fillStyle = '#182a33';
    c.fillRect(88, 176, 78, 92);
    c.fillRect(66, 146, 34, 122);
    trace(c, '#182a33', [[78, 178], [127, 122], [176, 178]]);
    trace(c, '#182a33', [[58, 148], [83, 92], [108, 148]]);
    for (const [x, y] of [[74, 168], [108, 198], [138, 198]]) {
      c.fillStyle = '#ffc85a';
      c.fillRect(x, y, 16, 24);
    }
    for (const [x, y, k] of [[150, 82, 1], [200, 126, 0.7], [66, 60, 0.8]]) trace(c, '#182a33', [[x - 24 * k, y - 8 * k], [x - 8 * k, y], [x, y - 7 * k], [x + 8 * k, y], [x + 24 * k, y - 8 * k], [x, y + 14 * k]]);
  },
  // Un renard détective, derrière son store
  (c) => {
    c.fillStyle = '#e9b949';
    c.fillRect(0, 0, 256, 384);
    // Imperméable, col relevé, cravate
    trace(c, '#8a6a48', [[28, 384], [50, 276], [98, 236], [158, 236], [206, 276], [228, 384]]);
    trace(c, CREME, [[108, 238], [148, 238], [128, 300]]);
    trace(c, '#a93b45', [[122, 248], [134, 248], [138, 306], [128, 320], [118, 306]]);
    for (const k of [-1, 1]) trace(c, '#a8845c', [[128 + k * 18, 232], [128 + k * 58, 226], [128 + k * 64, 272], [128 + k * 10, 316]]);
    // Tête : joues claires, long museau, regard en coin
    for (const k of [-1, 1]) {
      trace(c, '#d9702f', [[128 + k * 38, 150], [128 + k * 72, 108], [128 + k * 70, 176]]);
      trace(c, '#4a2a24', [[128 + k * 50, 146], [128 + k * 67, 122], [128 + k * 66, 162]]);
    }
    trace(c, '#d9702f', [[66, 158], [128, 134], [190, 158], [178, 200], [128, 252], [78, 200]]);
    for (const k of [-1, 1]) {
      trace(c, CREME, [[128 + k * 62, 172], [128 + k * 50, 206], [128, 252], [128 + k * 8, 206]]);
      ovale(c, 128 + k * 25, 180, 8, 5.5, CREME);
      rond(c, 128 + k * 25 + 3, 180, 4, NOIR);
      trace(c, '#9c4a20', [[128 + k * 14, 173], [128 + k * 38, 168], [128 + k * 38, 175], [128 + k * 14, 179]]);
    }
    ovale(c, 128, 238, 10, 7.5, NOIR);
    // Chapeau, posé entre les oreilles
    c.fillStyle = '#4a3a34';
    c.beginPath();
    c.roundRect(82, 76, 92, 76, 26);
    c.fill();
    trace(c, '#33262a', [[112, 76], [144, 76], [128, 90]]);
    c.fillStyle = '#a93b45';
    c.fillRect(82, 128, 92, 15);
    ovale(c, 128, 150, 84, 14, '#4a3a34', -0.04);
    c.fillStyle = 'rgba(255,240,200,.32)';
    for (let i = 0; i < 9; i++) c.fillRect(0, 20 + i * 42, 256, 14);
  },
  // Deux manchots amoureux sous un parapluie
  (c) => {
    c.fillStyle = '#5a78a8';
    c.fillRect(0, 0, 256, 384);
    c.strokeStyle = 'rgba(230,242,255,.5)';
    c.lineWidth = 3;
    for (let i = 0; i < 34; i++) {
      const x = (i * 71) % 270;
      const y = (i * 53) % 330;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - 7, y + 22);
      c.stroke();
    }
    c.fillStyle = '#3c5580';
    c.fillRect(0, 322, 256, 62);
    c.fillStyle = '#ffd257';
    c.beginPath();
    c.arc(128, 188, 92, Math.PI, 0);
    c.fill();
    c.fillStyle = '#e9b23c';
    c.beginPath();
    c.ellipse(128, 188, 32, 92, 0, Math.PI, 0);
    c.fill();
    c.fillStyle = NOIR;
    c.fillRect(125, 184, 6, 96);
    for (const [k, t] of [[-1, '#e0544e'], [1, '#4fa396']] as const) {
      const x = 128 + k * 31;
      ovale(c, x - 9, 334, 10, 5, '#ee8b3a');
      ovale(c, x + 9, 334, 10, 5, '#ee8b3a');
      ovale(c, x, 286, 28, 48, '#2b3350');
      ovale(c, x - k * 5, 294, 19, 38, CREME);
      ovale(c, x + k * 25, 284, 7, 25, '#1f2640', -k * 0.25);
      rond(c, x, 232, 22, '#2b3350');
      ovale(c, x - k * 7, 236, 13, 14, CREME);
      trace(c, '#ee8b3a', [[x - k * 15, 233], [x - k * 27, 239], [x - k * 14, 243]]);
      // Yeux fermés, joue rose
      c.strokeStyle = NOIR;
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(x - k * 8, 231, 4, Math.PI * 1.1, Math.PI * 1.9);
      c.stroke();
      rond(c, x - k * 6, 242, 3.6, 'rgba(224,84,110,.5)');
      c.fillStyle = t;
      c.beginPath();
      c.roundRect(x - 22, 250, 44, 11, 5);
      c.fill();
      c.beginPath();
      c.roundRect(x + k * 9 - 5, 254, 10, 30, 4);
      c.fill();
    }
    c.fillStyle = '#e0544e';
    c.beginPath();
    c.moveTo(128, 222);
    c.bezierCurveTo(112, 210, 116, 198, 128, 206);
    c.bezierCurveTo(140, 198, 144, 210, 128, 222);
    c.fill();
  },
  // Le robot
  (c) => {
    c.fillStyle = '#d95f4c';
    c.fillRect(0, 0, 256, 384);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      trace(c, '#e9785f', [[128, 176], [128 + Math.cos(a) * 320, 176 + Math.sin(a) * 320], [128 + Math.cos(a + 0.26) * 320, 176 + Math.sin(a + 0.26) * 320]]);
    }
    c.fillStyle = '#9fdccf';
    c.beginPath();
    c.roundRect(76, 96, 104, 86, 20);
    c.fill();
    c.fillStyle = '#7fc0b4';
    c.beginPath();
    c.roundRect(62, 196, 132, 130, 22);
    c.fill();
    c.fillRect(125, 70, 6, 28);
    rond(c, 128, 66, 10, '#ffe08a');
    for (const x of [106, 150]) {
      rond(c, x, 132, 15, CREME);
      rond(c, x, 132, 7, NOIR);
    }
    c.fillStyle = NOIR;
    c.fillRect(102, 158, 52, 8);
    for (let i = 0; i < 3; i++) rond(c, 98 + i * 30, 240, 9, ['#ffe08a', '#e0544e', CREME][i]);
  },
];

export interface Cadre extends Pose {
  n: number;
  l: number;
}

/** Des affiches encadrées, sur une seule texture et un seul appel de dessin. */
export function galerie(s: Site, cadres: Cadre[]) {
  const map = toile(1024, 768, (c) => {
    DESSINS.forEach((d, i) => {
      c.save();
      c.beginPath();
      c.translate((i % 4) * 256, Math.floor(i / 4) * 384);
      c.rect(0, 0, 256, 384);
      c.clip();
      d(c);
      // Le générique : des traits, trop petits pour être lus
      c.fillStyle = 'rgba(255,246,226,.85)';
      c.fillRect(52, 344, 152, 10);
      c.fillRect(78, 361, 100, 6);
      c.restore();
    });
  }, 1, 1);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const plans = cadres.map(({ n, l, ...p }) => {
    const g = new THREE.PlaneGeometry(l, l * 1.5);
    const uv = g.getAttribute('uv');
    // Léger retrait : les tuiles voisines ne bavent pas
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ((n % 4) + 0.004 + uv.getX(i) * 0.992) / 4, (1 - Math.floor(n / 4) + 0.004 + uv.getY(i) * 0.992) / 2);
    const f = tourne(s, p);
    f.dur.ajoute(forme.boite(l + 0.16, l * 1.5 + 0.16, 0.07, 0.03, 1), n % 2 ? BOIS : LAITON, {});
    g.translate(0, 0, 0.042);
    return g.applyMatrix4(matrice(p));
  });
  const m = new THREE.Mesh(mergeGeometries(plans), courber(new THREE.MeshLambertMaterial({ map }), { trou: true }));
  m.frustumCulled = false;
  m.receiveShadow = true;
  s.pose(m, 0, 0, 0);
}

/** Halos de lampes, posés au sol ou contre un mur. Un seul appel de dessin. */
export function lueurs(s: Site, halos: (Pose & { r: number; ton?: string })[], force = 0.5): THREE.MeshBasicMaterial {
  const map = toile(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }, 1, 1);
  const plans = halos.map(({ r, ton = '#ffb765', ...p }) => {
    const g = new THREE.PlaneGeometry(r * 2, r * 2);
    const t = new THREE.Color(ton);
    g.setAttribute('color', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [t.r, t.g, t.b]), 3));
    return g.applyMatrix4(matrice(p));
  });
  const mat = courber(new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, opacity: force, depthWrite: false, blending: THREE.AdditiveBlending }));
  const m = new THREE.Mesh(mergeGeometries(plans), mat);
  m.frustumCulled = false;
  s.pose(m, 0, 0, 0);
  return mat;
}

// ---------------------------------------------------------------------------
/** Rideaux de velours et lambrequin, autour de l'écran. */
export function rideauxEcran(s: Site, x: number) {
  for (const c of [-1, 1]) {
    for (let i = 0; i < 4; i++) s.dur.ajoute(forme.cylindre(0.08, 0.13, 2.95, 10), VELOURS, { x: x + c * (2.06 + i * 0.14), y: 2.52, z: 0.24 + (i % 2) * 0.06 });
    s.dur.ajoute(forme.boite(0.62, 0.11, 0.3, 0.05), LAITON, { x: x + c * 2.27, y: 1.9, z: 0.28, rz: c * 0.14 });
    s.dur.ajoute(forme.sphere(0.08, 10), '#f0c05c', { x: x + c * 2.0, y: 1.76, z: 0.42 });
    s.fin.ajoute(forme.cylindre(0.02, 0.07, 0.2, 8), LAITON, { x: x + c * 2.0, y: 1.62, z: 0.42 });
  }
  s.dur.ajoute(forme.boite(5.3, 0.3, 0.22, 0.06), VELOURS, { x, y: 4.02, z: 0.25 });
  for (let i = 0; i < 11; i++) {
    const fx = x + (i - 5) * 0.475;
    s.dur.ajoute(forme.cylindre(0.25, 0.25, 0.08, 18), i % 2 ? '#a93545' : '#b94452', { x: fx, y: 3.92, z: 0.32, rx: Math.PI / 2 });
    s.fin.ajoute(forme.sphere(0.045, 8), '#f0c05c', { x: fx, y: 3.66, z: 0.35 });
  }
  s.dur.ajoute(forme.boite(5.44, 0.08, 0.3, 0.03), LAITON, { x, y: 4.2, z: 0.25 });
}

/** Une pellicule géante au-dessus de la corniche. */
export function frisePellicule(s: Site, l: number, y: number) {
  s.fin.ajoute(forme.boite(l, 0.78, 0.04, 0.02, 1), NOIR, { y, z: 0.03 });
  const n = Math.round(l / 0.24);
  for (let i = 0; i < n; i++) for (const c of [-1, 1]) s.fin.ajoute(forme.plan(0.12, 0.09), '#f3dcae', { x: -l / 2 + ((i + 0.5) * l) / n, y: y + c * 0.31, z: 0.056 });
  const k = Math.round(l / 0.9);
  const tons: [string, string][] = [['#e8a04c', '#f6cf7e'], ['#c4545a', '#e88a80'], ['#5aa79a', '#a4dccb'], ['#8a78b8', '#c9b8e6'], ['#d98a5a', '#f7c79a']];
  for (let i = 0; i < k; i++) s.fin.ajoute(forme.plan(l / k - 0.1, 0.42), tons[i % 5], { x: -l / 2 + ((i + 0.5) * l) / k, y, z: 0.056 });
}

/** Boîtes de film en métal, empilées un peu de travers. */
export function boitesFilm(s: Site, x: number, y: number, z: number, n: number, r = 0.2, graine = 1) {
  const al = hasard(graine);
  const tons: Couleur[] = [METAL, ['#c99a3e', '#ecc468'], METAL, ['#6d8f8a', '#93b8b0']];
  for (let i = 0; i < n; i++) {
    const p = { x: x + (al() - 0.5) * r * 0.3, y: y + 0.04 + i * 0.085, z: z + (al() - 0.5) * r * 0.3 };
    s.dur.ajoute(forme.cylindre(r, r, 0.07, 22), tons[(i + graine) % 4], p);
    s.fin.ajoute(forme.boite(r * 0.55, 0.035, 0.02, 0.005, 1), '#fff3cf', { ...p, z: p.z + r * 0.97 });
  }
}

export function livres(s: Site, x0: number, x1: number, y: number, z: number, graine: number) {
  const al = hasard(graine);
  const tons = ['#8c3b41', '#2f6f68', '#c98a2f', '#4a4f86', '#efe0bd', '#7a4a33', '#5d7d4c', '#b9604a'];
  let x = x0;
  while (x < x1 - 0.12) {
    const l = 0.07 + al() * 0.07;
    const h = 0.29 + al() * 0.13;
    const penche = al() > 0.9 ? 0.16 : 0;
    const p = { x: x + l / 2, y: y + h / 2, z, rz: penche };
    s.fin.ajoute(forme.boite(l * 0.94, h, 0.26, 0.012, 1), tons[Math.floor(al() * 8)], p);
    s.fin.ajoute(forme.boite(l * 0.8, 0.03, 0.02, 0.004, 1), '#f0cf86', { ...p, y: p.y + h * 0.26, z: z + 0.126 });
    x += l + penche * 0.4;
  }
}

function robot(s: Site, x: number, y: number, z: number) {
  const r = tourne(s, { x, y, z });
  r.dur.ajoute(forme.boite(0.24, 0.2, 0.16, 0.04), ['#5fb0a4', '#93d6c8'], { y: 0.18 });
  r.dur.ajoute(forme.boite(0.18, 0.14, 0.14, 0.04), '#93d6c8', { y: 0.36 });
  for (const c of [-1, 1]) {
    r.fin.ajoute(forme.sphere(0.026, 8), '#ffe08a', { x: c * 0.045, y: 0.37, z: 0.075 });
    r.fin.ajoute(forme.cylindre(0.03, 0.035, 0.1, 8), '#4a4668', { x: c * 0.065, y: 0.05 });
    r.fin.ajoute(forme.cylindre(0.024, 0.024, 0.17, 8), '#e0544e', { x: c * 0.15, y: 0.19, rz: c * 0.25 });
  }
  r.fin.ajoute(forme.sphere(0.03, 8), '#e0544e', { y: 0.47 });
}

function fusee(s: Site, x: number, y: number, z: number) {
  s.dur.ajoute(forme.sphere(0.1, 12), ['#d2433f', '#fff0d2'], { x, y: y + 0.24, z, sy: 2.0 });
  for (let i = 0; i < 3; i++) s.dur.ajoute(forme.boite(0.03, 0.16, 0.13, 0.012, 1), '#f2b53a', { x: x + Math.sin(i * 2.09) * 0.09, y: y + 0.08, z: z + Math.cos(i * 2.09) * 0.09, ry: i * 2.09 });
}

function clap(s: Site, p: Pose) {
  const k = tourne(s, p);
  k.dur.ajoute(forme.boite(0.46, 0.3, 0.05, 0.02), '#33434a', { y: 0.15 });
  const bras = tourne(k, { x: -0.22, y: 0.33, rz: 0.3 });
  bras.dur.ajoute(forme.boite(0.46, 0.08, 0.05, 0.015), '#33434a', { x: 0.22 });
  for (let i = 0; i < 4; i++) {
    bras.fin.ajoute(forme.boite(0.055, 0.07, 0.012, 0.004, 1), CREME, { x: 0.06 + i * 0.11, z: 0.03, rz: -0.4 });
    if (i < 3) k.fin.ajoute(forme.boite(0.34, 0.012, 0.01, 0.003, 1), '#a9b6b8', { y: 0.06 + i * 0.08, z: 0.028 });
  }
}

/** La bibliothèque : livres, cassettes, boîtes de film et jouets. Origine au pied du mur, face vers +z. */
export function bibliotheque(s: Site, l: number) {
  const H = 2.5;
  s.dur.ajoute(forme.boite(l, H, 0.08, 0.03), '#5a3826', { y: H / 2, z: 0.1 });
  for (const c of [-1, 0, 1]) s.dur.ajoute(forme.boite(0.11, H, 0.48, 0.04), BOIS_CLAIR, { x: (c * l) / 2, y: H / 2, z: 0.3 });
  s.dur.ajoute(forme.boite(l + 0.2, 0.22, 0.54, 0.05), BOIS, { y: 0.11, z: 0.3 });
  s.dur.ajoute(forme.boite(l + 0.28, 0.13, 0.6, 0.05), BOIS_CLAIR, { y: H + 0.04, z: 0.32 });
  const g = l / 2 - 0.14;
  for (let e = 0; e < 4; e++) {
    const y = 0.24 + e * 0.57;
    if (e) s.dur.ajoute(forme.boite(l, 0.07, 0.45, 0.02, 1), BOIS_CLAIR, { y: y - 0.035, z: 0.3 });
    for (const c of [0, 1]) {
      const x = c ? 0.09 : -l / 2 + 0.09;
      const z = 0.36;
      switch ((e * 2 + c) % 8) {
        case 0:
          for (let i = 0; i < 3; i++) boitesFilm(s, x + 0.26 + i * 0.47, y, 0.32, 3 + (i % 2) * 2, 0.19, i + 2);
          break;
        case 1:
          rangee(s, x, x + g, y, z, 4);
          break;
        case 2:
          livres(s, x, x + g * 0.62, y, z, 9);
          robot(s, x + g * 0.8, y, z);
          break;
        case 3:
          livres(s, x, x + g, y, z, 17);
          break;
        case 4:
          rangee(s, x, x + g, y, z, 7);
          break;
        case 5:
          clap(s, { x: x + 0.3, y, z, ry: 0.15 });
          livres(s, x + 0.66, x + g, y, z, 23);
          break;
        case 6:
          livres(s, x, x + g * 0.7, y, z, 31);
          fusee(s, x + g * 0.86, y, z);
          break;
        default:
          rangee(s, x, x + g * 0.55, y, z, 12);
          boitesFilm(s, x + g * 0.78, y, 0.32, 4, 0.19, 6);
      }
    }
  }
  // Sur le dessus
  boitesFilm(s, -l / 2 + 0.4, H + 0.1, 0.32, 5, 0.24, 8);
  plante(tourne(s, { x: l / 2 - 0.4, y: H + 0.1, z: 0.32, s: 0.6 }), 0, 0);
  ampoules(s, Array.from({ length: 9 }, (_, i): [number, number, number] => [-l / 2 + 0.2 + (i * (l - 0.4)) / 8, H - 0.06 - (i % 2) * 0.05, 0.6]), 0.045);
}

/** Petit poêle en fonte, sa bouilloire et ses bûches. Rend la matière du feu, à faire vaciller. */
export function poele(s: Site, x: number, z: number): (t: number) => void {
  const p = tourne(s, { x, z });
  const fonte: Couleur = ['#3a3337', '#5a5058'];
  p.dur.ajoute(forme.cylindre(0.62, 0.62, 0.05, 28), ['#a5786a', '#b98a78'], { y: 0.025 });
  for (let i = 0; i < 4; i++) p.dur.ajoute(forme.cylindre(0.045, 0.03, 0.16, 8), fonte, { x: Math.cos(i * 1.57 + 0.78) * 0.28, y: 0.13, z: Math.sin(i * 1.57 + 0.78) * 0.28 });
  p.dur.ajoute(forme.cylindre(0.4, 0.42, 0.86, 24), fonte, { y: 0.63 });
  for (const y of [0.24, 1.06]) p.dur.ajoute(forme.cylindre(0.46, 0.46, 0.07, 24), fonte, { y });
  p.dur.ajoute(forme.cylindre(0.1, 0.1, 5.4, 12), fonte, { y: 3.7, z: -0.18 });
  for (const y of [1.9, 3.4]) p.dur.ajoute(forme.cylindre(0.13, 0.13, 0.08, 12), LAITON, { y, z: -0.18 });
  p.dur.ajoute(forme.boite(0.5, 0.5, 0.1, 0.07), fonte, { y: 0.66, z: 0.4 });
  p.fin.ajoute(forme.sphere(0.035, 8), LAITON, { x: 0.2, y: 0.66, z: 0.47 });
  // Bouilloire
  p.dur.ajoute(forme.sphere(0.17, 14), ['#d2433f', '#ee7b6c'], { x: 0.1, y: 1.2, z: 0.12, sy: 0.8 });
  p.dur.ajoute(forme.cylindre(0.025, 0.045, 0.2, 8), '#ee7b6c', { x: -0.08, y: 1.24, z: 0.16, rz: 0.8 });
  p.fin.ajoute(forme.tore(0.12, 0.018, 14, Math.PI), NOIR, { x: 0.1, y: 1.3, z: 0.12 });
  // Bûches
  for (const [bx, by] of [[0.75, 0.1], [0.96, 0.1], [0.855, 0.28]]) {
    p.dur.ajoute(forme.cylindre(0.1, 0.1, 0.5, 12), ['#7a5136', '#8f6242'], { x: bx, y: by, z: 0.1, rx: Math.PI / 2 });
    p.fin.ajoute(forme.cylindre(0.08, 0.08, 0.02, 12), '#ecc994', { x: bx, y: by, z: 0.355, rx: Math.PI / 2 });
  }
  const feu = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), courber(new THREE.MeshBasicMaterial({
    map: toile(64, 64, (c) => {
      const g = c.createRadialGradient(32, 50, 2, 32, 40, 38);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(0.4, '#ffb347');
      g.addColorStop(1, '#b8391f');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }, 1, 1),
  })));
  s.pose(feu, x, 0.66, z + 0.456);
  const mat = lueurs(s, [
    { x, y: 0.07, z: z + 0.95, rx: -Math.PI / 2, r: 1.7, ton: '#ff8a3c' },
    { x, y: 0.7, z: z + 0.5, r: 0.75, ton: '#ff8a3c' },
  ]);
  return (t) => {
    const v = Math.sin(t * 3.1) * 0.06 + Math.sin(t * 7.3) * 0.04;
    mat.opacity = 0.62 + v;
    feu.material.color.setScalar(0.92 + v);
  };
}

/** Tapis en forme de photogramme, perforations comprises. */
export function tapisPellicule(s: Site, x: number, z: number, l: number, p: number) {
  s.tapis({ x, z, l, p });
  s.fin.ajoute(forme.boite(l, 0.03, p, 0.01, 1), '#4a2730', { x, y: 0.015, z });
  const n = Math.round(l / 0.42);
  for (let i = 0; i < n; i++) for (const c of [-1, 1]) s.fin.ajoute(forme.boite(0.22, 0.02, 0.17, 0.01, 1), '#f3dcae', { x: x - l / 2 + ((i + 0.5) * l) / n, y: 0.026, z: z + c * (p / 2 - 0.2) });
  s.fin.ajoute(forme.boite(l - 0.3, 0.02, p - 0.78, 0.01, 1), '#a93b45', { x, y: 0.03, z });
  s.fin.ajoute(forme.boite(l - 0.62, 0.02, p - 1.1, 0.01, 1), '#c25059', { x, y: 0.037, z });
}

/** Plaid au crochet jeté sur un dossier, et coussins. Même repère que `fauteuil`. */
export function plaid(s: Site, p: { x: number; z: number; dir: number }, dx: number) {
  const f = tourne(s, { x: p.x, z: p.z, ry: p.dir });
  const tons = ['#f3dcae', '#4fa396', '#e08f9d', '#a93b45', '#f2b53a', '#fff6e2'];
  f.dur.ajoute(forme.boite(0.98, 0.05, 0.36, 0.02, 1), '#f3dcae', { x: dx, y: 0.825, z: -0.36 });
  f.dur.ajoute(forme.boite(0.98, 0.52, 0.04, 0.015, 1), '#f3dcae', { x: dx, y: 0.58, z: -0.52 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const o = { x: dx - 0.36 + i * 0.24, y: 0.7 - j * 0.24, z: -0.545 };
    f.fin.ajoute(forme.boite(0.2, 0.2, 0.02, 0.01, 1), tons[(i * 2 + j * 3 + 1) % 6], o);
    f.fin.ajoute(forme.boite(0.09, 0.09, 0.02, 0.01, 1), tons[(i + j * 2 + 3) % 6], { ...o, z: -0.556 });
  }
  for (let i = 0; i < 9; i++) f.fin.ajoute(forme.boite(0.03, 0.09, 0.02, 0.005, 1), '#e0544e', { x: dx - 0.44 + i * 0.11, y: 0.29, z: -0.525 });
}

export function coussin(s: Site, p: { x: number; z: number; dir: number }, dx: number, ton: Couleur) {
  const f = tourne(s, { x: p.x, z: p.z, ry: p.dir });
  f.dur.ajoute(forme.boite(0.36, 0.36, 0.14, 0.069), ton, { x: dx, y: 0.52, z: -0.16, rx: -0.3, rz: dx > 0 ? -0.2 : 0.2 });
}

/** Pouf rond, pour s'asseoir au premier rang. */
export function pouf(s: Site, x: number, z: number, ton: [string, string], obstacles: Obstacle[], sieges: Siege[]) {
  s.dur.ajoute(forme.sphere(0.38, 18), ton, { x, y: 0.19, z, sy: 0.52 });
  s.fin.ajoute(forme.tore(0.375, 0.02, 26), CREME, { x, y: 0.19, z, rx: Math.PI / 2 });
  s.fin.ajoute(forme.sphere(0.05, 10), CREME, { x, y: 0.38, z, sy: 0.6 });
  sieges.push({ x, z, dir: Math.PI, y: 0.38 });
  obstacles.push({ type: 'rond', x, z, r: 0.36 });
}

/** Tout ce qui traîne sur la table basse. `y` : dessus du plateau. */
export function table(s: Site, x: number, y: number, z: number) {
  // Pop-corn
  s.dur.ajoute(forme.cylindre(0.24, 0.17, 0.26, 16), ['#e0544e', CREME], { x: x - 0.2, y: y + 0.13, z });
  for (let i = 0; i < 9; i++) s.fin.ajoute(forme.sphere(0.075, 7), i % 2 ? '#fff0b8' : '#ffe08a', { x: x - 0.2 + Math.cos(i * 2.4) * 0.13, y: y + 0.28 + (i % 3) * 0.02, z: z + Math.sin(i * 2.4) * 0.13 });
  // Cassettes, sodas, bougie, magazine
  ['#4a4668', '#e88a4a', '#4aa79c'].forEach((t, i) => s.dur.ajoute(forme.boite(0.36, 0.075, 0.22, 0.02, 1), t, { x: x + 0.42, y: y + 0.04 + i * 0.077, z: z + 0.08, ry: 0.4 - i * 0.3 }));
  for (const [dx, dz, t] of [[0.12, 0.26, '#4aa79c'], [-0.58, 0.24, '#f2b53a']] as const) {
    s.dur.ajoute(forme.cylindre(0.075, 0.055, 0.2, 12), [t, CREME], { x: x + dx, y: y + 0.1, z: z + dz });
    s.fin.ajoute(forme.cylindre(0.012, 0.012, 0.2, 6), '#e0544e', { x: x + dx + 0.02, y: y + 0.26, z: z + dz, rz: -0.2 });
  }
  s.dur.ajoute(forme.cylindre(0.06, 0.06, 0.12, 12), CREME, { x: x + 0.12, y: y + 0.06, z: z - 0.24 });
  s.ampoule.ajoute(forme.sphere(0.035, 8), '#ffd27a', { x: x + 0.12, y: y + 0.17, z: z - 0.24, sy: 1.7 });
  s.fin.ajoute(forme.boite(0.28, 0.015, 0.36, 0.005, 1), '#7f94ea', { x: x - 0.56, y: y + 0.01, z: z - 0.16, ry: 0.3 });
  s.fin.ajoute(forme.boite(0.2, 0.012, 0.14, 0.004, 1), '#ffe08a', { x: x - 0.55, y: y + 0.02, z: z - 0.13, ry: 0.3 });
}

/** Buffet des séances : machine à pop-corn et platine pour les bandes originales. Face vers +z. */
export function buffet(s: Site) {
  s.dur.ajoute(forme.boite(2.5, 0.68, 0.56, 0.06), BOIS, { y: 0.44, z: 0.34 });
  s.dur.ajoute(forme.boite(2.62, 0.09, 0.64, 0.04), BOIS_CLAIR, { y: 0.82, z: 0.36 });
  for (let i = 0; i < 4; i++) {
    s.fin.ajoute(forme.boite(0.54, 0.5, 0.04, 0.03, 1), '#a9744a', { x: -0.92 + i * 0.615, y: 0.45, z: 0.63 });
    s.fin.ajoute(forme.sphere(0.035, 8), '#f0c05c', { x: -0.92 + i * 0.615 + (i % 2 ? -0.2 : 0.2), y: 0.47, z: 0.67 });
  }
  // Machine à pop-corn
  const m = tourne(s, { x: -0.72, y: 0.87, z: 0.34 });
  m.dur.ajoute(forme.boite(0.72, 0.2, 0.5, 0.05), '#d2433f', { y: 0.1 });
  m.vitre.ajoute(forme.boite(0.62, 0.52, 0.42, 0.04), '#fff7e0', { y: 0.44 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.fin.ajoute(forme.cylindre(0.025, 0.025, 0.54, 8), '#f0c05c', { x: a * 0.32, y: 0.45, z: b * 0.22 });
  m.dur.ajoute(forme.boite(0.78, 0.18, 0.56, 0.07), '#d2433f', { y: 0.78 });
  m.dur.ajoute(forme.boite(0.5, 0.12, 0.36, 0.05), '#f2b53a', { y: 0.92 });
  for (let i = 0; i < 18; i++) m.fin.ajoute(forme.sphere(0.055, 7), i % 3 ? '#fff3c4' : '#ffe08a', { x: -0.24 + (i % 6) * 0.096, y: 0.24 + Math.floor(i / 6) * 0.07, z: 0.215 });
  // Platine, et le disque qui attend
  const p = tourne(s, { x: 0.32, y: 0.87, z: 0.36 });
  p.dur.ajoute(forme.boite(0.66, 0.13, 0.5, 0.04), ['#3f7f7a', '#5fa39b'], { y: 0.07 });
  p.dur.ajoute(forme.cylindre(0.2, 0.2, 0.03, 26), '#2f2a30', { x: -0.07, y: 0.15 });
  p.fin.ajoute(forme.cylindre(0.07, 0.07, 0.035, 16), '#f2b53a', { x: -0.07, y: 0.152 });
  p.fin.ajoute(forme.boite(0.025, 0.02, 0.3, 0.008, 1), '#e6e2d6', { x: 0.21, y: 0.19, z: 0.02, ry: 0.35 });
  ['#c4545a', '#f3dcae', '#4a4f86', '#e88a4a', '#4aa79c'].forEach((t, i) => s.dur.ajoute(forme.boite(0.035, 0.38, 0.38, 0.008, 1), t, { x: 0.84 + i * 0.07, y: 1.06, z: 0.34, rz: -0.12 }));
}

/** Chaise de réalisateur en toile. */
export function chaiseRealisateur(s: Site, x: number, z: number, dir: number, ton: [string, string], obstacles: Obstacle[], sieges: Siege[]) {
  const f = tourne(s, { x, z, ry: dir });
  for (const b of [-1, 1]) for (const c of [-1, 1]) f.dur.ajoute(forme.boite(0.06, 0.06, 0.74, 0.02, 1), BOIS_CLAIR, { x: b * 0.33, y: 0.2, z: 0, rx: c * 0.5 });
  for (const c of [-1, 1]) {
    f.dur.ajoute(forme.boite(0.06, 0.82, 0.06, 0.02, 1), BOIS_CLAIR, { x: c * 0.36, y: 0.6, z: -0.3 });
    f.dur.ajoute(forme.boite(0.06, 0.24, 0.06, 0.02, 1), BOIS_CLAIR, { x: c * 0.36, y: 0.46, z: 0.24 });
    f.dur.ajoute(forme.boite(0.1, 0.05, 0.64, 0.02), BOIS, { x: c * 0.36, y: 0.6, z: -0.02 });
  }
  f.dur.ajoute(forme.boite(0.68, 0.05, 0.56, 0.02), ton, { y: 0.34 });
  f.dur.ajoute(forme.boite(0.72, 0.32, 0.05, 0.02), ton, { y: 0.84, z: -0.3 });
  f.fin.ajoute(etoile(0.1, 0.02), CREME, { y: 0.84, z: -0.34 });
  f.fin.ajoute(etoile(0.1, 0.02), CREME, { y: 0.84, z: -0.272 });
  sieges.push({ x, z, dir, y: 0.365 });
  obstacles.push({ type: 'rond', x, z, r: 0.42 });
}

function etoile(r: number, ep: number): THREE.BufferGeometry {
  const f = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.45 : r;
    if (i) f.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    else f.moveTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  return new THREE.ExtrudeGeometry(f, { depth: ep, bevelEnabled: false }).translate(0, 0, -ep / 2);
}

/** Étoile en tube de néon. */
export function neon(s: Site, x: number, y: number, r: number, ton: string) {
  for (let i = 0; i < 10; i++) {
    const [a, b] = [i, i + 1].map((k) => {
      const t = Math.PI / 2 + (k * Math.PI) / 5;
      const q = k % 2 ? r * 0.48 : r;
      return [Math.cos(t) * q, Math.sin(t) * q];
    });
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    s.ampoule.ajoute(forme.cylindre(0.026, 0.026, 1, 8), ton, { x: x + (a[0] + b[0]) / 2, y: y + (a[1] + b[1]) / 2, z: 0.14, rz: Math.atan2(dy, dx) - Math.PI / 2, sy: Math.hypot(dx, dy) + 0.03 });
  }
}

function trepied(s: Site, h: number, ton: Couleur) {
  for (let i = 0; i < 3; i++) s.dur.ajoute(forme.cylindre(0.03, 0.03, h * 1.06, 8), ton, { x: Math.cos(i * 2.09 + 0.5) * 0.24, y: h / 2, z: Math.sin(i * 2.09 + 0.5) * 0.24, rz: Math.cos(i * 2.09 + 0.5) * (0.46 / h), rx: -Math.sin(i * 2.09 + 0.5) * (0.46 / h) });
}

/** Vieille caméra à manivelle, sur son trépied. L'objectif regarde vers +z. */
export function camera(s: Site, x: number, z: number, dir: number, obstacles: Obstacle[]) {
  const c = tourne(s, { x, z, ry: dir });
  trepied(c, 1.0, BOIS_CLAIR);
  c.dur.ajoute(forme.boite(0.34, 0.42, 0.56, 0.05), ['#5a3826', '#7b4d2f'], { y: 1.24 });
  c.dur.ajoute(forme.cylindre(0.11, 0.09, 0.2, 16), LAITON, { y: 1.28, z: 0.36, rx: Math.PI / 2 });
  c.fin.ajoute(forme.cylindre(0.08, 0.08, 0.02, 16), '#9fd4dc', { y: 1.28, z: 0.465, rx: Math.PI / 2 });
  for (const k of [-0.2, 0.16]) c.dur.ajoute(forme.cylindre(0.2, 0.2, 0.16, 20), NOIR, { y: 1.62, z: k, rz: Math.PI / 2 });
  c.fin.ajoute(forme.cylindre(0.12, 0.12, 0.03, 18), LAITON, { x: 0.18, y: 1.24, rz: Math.PI / 2 });
  c.fin.ajoute(forme.boite(0.03, 0.18, 0.035, 0.01, 1), LAITON, { x: 0.22, y: 1.31 });
  c.fin.ajoute(forme.cylindre(0.025, 0.025, 0.1, 8), BOIS, { x: 0.27, y: 1.39, rz: Math.PI / 2 });
  obstacles.push({ type: 'rond', x, z, r: 0.36 });
}

/** Projecteur de studio allumé, sur pied. La lumière part vers +z. */
export function projecteurStudio(s: Site, x: number, z: number, dir: number, obstacles: Obstacle[]) {
  const c = tourne(s, { x, z, ry: dir });
  trepied(c, 1.2, NOIR);
  const t = tourne(c, { y: 1.42, rx: 0.3 });
  t.dur.ajoute(forme.cylindre(0.25, 0.2, 0.38, 20), ['#4a4668', '#66618a'], { rx: Math.PI / 2 });
  t.ampoule.ajoute(forme.cylindre(0.21, 0.21, 0.03, 20), ['#ffe2a0', '#fff6da'], { z: 0.19, rx: Math.PI / 2 });
  for (const k of [-1, 1]) {
    t.dur.ajoute(forme.boite(0.02, 0.36, 0.24, 0.008, 1), NOIR, { x: k * 0.3, z: 0.3, ry: k * 0.5 });
    t.dur.ajoute(forme.boite(0.36, 0.02, 0.24, 0.008, 1), NOIR, { y: k * 0.3, z: 0.3, rx: -k * 0.5 });
  }
  obstacles.push({ type: 'rond', x, z, r: 0.34 });
}

/** Guéridon : lampe, tasse et livre ouvert. */
export function gueridon(s: Site, x: number, z: number, obstacles: Obstacle[]) {
  s.dur.ajoute(forme.cylindre(0.36, 0.36, 0.07, 24), BOIS_CLAIR, { x, y: 0.52, z });
  s.dur.ajoute(forme.cylindre(0.05, 0.07, 0.48, 10), BOIS, { x, y: 0.26, z });
  s.dur.ajoute(forme.cylindre(0.2, 0.24, 0.05, 18), BOIS, { x, y: 0.03, z });
  s.dur.ajoute(forme.sphere(0.12, 14), ['#2f6f68', '#4fa396'], { x: x - 0.06, y: 0.66, z: z - 0.08 });
  s.ampoule.ajoute(forme.cylindre(0.13, 0.25, 0.28, 18), ['#ffe2a0', '#fff6da'], { x: x - 0.06, y: 0.93, z: z - 0.08 });
  s.dur.ajoute(forme.cylindre(0.065, 0.055, 0.12, 12), ['#d2433f', '#ee7b6c'], { x: x + 0.2, y: 0.615, z: z + 0.1 });
  obstacles.push({ type: 'rond', x, z, r: 0.36 });
}

/** Devant la maison du club : guirlande sous le toit, lanternes et affiche de la semaine sur chevalet. Rend de quoi la changer. */
export function devantureClub(s: Site): () => void {
  const pts: [number, number, number][] = [];
  for (const c of [-1, 1]) for (let i = 0; i < 9; i++) {
    const u = (i + 0.5) / 9;
    pts.push([c * u * 2.42, 4.52 - u * 2.12, 0.3]);
  }
  ampoules(s, pts, 0.07);
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.05, 0.05, 0.24, 0.02, 1), LAITON, { x: c * 0.9, y: 2.02, z: 0.14 });
    s.dur.ajoute(forme.cylindre(0.05, 0.13, 0.08, 10), NOIR, { x: c * 0.9, y: 1.94, z: 0.24 });
    s.ampoule.ajoute(forme.cylindre(0.1, 0.08, 0.2, 10), ['#ffdf86', '#fff1c0'], { x: c * 0.9, y: 1.81, z: 0.24 });
    s.dur.ajoute(forme.cylindre(0.09, 0.09, 0.04, 10), NOIR, { x: c * 0.9, y: 1.69, z: 0.24 });
  }
  const p = { x: -1.62, y: 0.74, z: 0.72, rx: -0.16, ry: 0.12 };
  const k = tourne(s, p);
  const affiche = afficheCulte(0.72, p);
  s.pose(affiche.mesh, 0, 0, 0);
  k.dur.ajoute(forme.boite(0.88, 1.24, 0.07, 0.03, 1), LAITON, {});
  for (const c of [-1, 1]) k.dur.ajoute(forme.boite(0.07, 1.4, 0.06, 0.02, 1), BOIS, { x: c * 0.4, y: -0.02, z: -0.05 });
  k.dur.ajoute(forme.boite(0.06, 1.35, 0.05, 0.02, 1), BOIS, { y: -0.04, z: -0.3, rx: 0.36 });
  return affiche.actualiser;
}
/** Emprise de la devanture, dans le même repère. */
export const DEVANTURE: { x: number; z: number; r: number }[] = [{ x: -1.62, z: 0.66, r: 0.42 }];
