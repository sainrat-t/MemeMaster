/**
 * Ce qu'il y a dans la cabine du « Chat Mouillé ». Lazare et Joseph y vivent à deux, et chaque objet est à l'un ou à l'autre :
 * bleu marine, laiton et bouées pour Lazare ; rouge, écru et cannes pour Joseph. Le plan de la cabine est dans `cabineLazare.ts`.
 */
import * as THREE from 'three';
import { BOIS, BOIS_CLAIR, type Site } from './batiments';
import { courber } from './courbure';
import { coupon, fourreau, litDefait, oreiller, parapluie, type Pan } from './etoffe';
import { forme, hasard, matrice, type Couleur, type Lot, type Pose } from './lot';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tourne } from './meubles';
import { toile } from './piece';
import { TOILE, barre, bouee, quartier } from './port';
import { DESSINS, livres } from './repaire';

export const MARINE: [string, string] = ['#2f4778', '#3f5c96'];
export const LAITON = '#e8b84e';
export const CREME = '#fff6e2';
export const ROUGE: [string, string] = ['#b8352f', '#d9483f'];
const KAKI = '#c99f52';
const CORDE = '#dcc190';
const EMAIL: [string, string] = ['#e6e2d6', '#fffdf6'];
const METAL: [string, string] = ['#8a93a6', '#b9c1d0'];
const NOIR = '#3b2f33';
const VERRE = '#bfe3ea';

type P3 = [number, number, number];
const V = (p: P3) => new THREE.Vector3(...p);
const tube = (pts: P3[], r: number, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), n, r, 8, false);

// ------------------------------------------------------------------ images
/** Une image encadrée, posée contre un mur. */
function tableau(s: Site, p: Pose, l: number, h: number, map: THREE.Texture, cadre: Couleur | null = BOIS) {
  if (cadre) tourne(s, p).dur.ajoute(forme.boite(l + 0.12, h + 0.12, 0.06, 0.025, 1), cadre, {});
  const g = new THREE.PlaneGeometry(l, h).translate(0, 0, 0.036).applyMatrix4(matrice(p));
  const m = new THREE.Mesh(g, courber(new THREE.MeshLambertMaterial({ map }), { trou: true }));
  m.frustumCulled = false;
  m.receiveShadow = true;
  s.pose(m, 0, 0, 0);
}

const rond = (c: CanvasRenderingContext2D, ton: string, x: number, y: number, rx: number, ry = rx, a = 0) => {
  c.fillStyle = ton;
  c.beginPath();
  c.ellipse(x, y, rx, ry, a, 0, 7);
  c.fill();
};
const trait = (c: CanvasRenderingContext2D, ton: string, ep: number, pts: [number, number][]) => {
  c.strokeStyle = ton;
  c.lineWidth = ep;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  pts.forEach(([x, y]) => c.lineTo(x, y));
  c.stroke();
};
/** Une vague en festons, pleine jusqu'en bas. */
const vague = (c: CanvasRenderingContext2D, ton: string, y: number, amp: number, pas: number, phase: number, l: number, h: number) => {
  c.fillStyle = ton;
  c.beginPath();
  c.moveTo(0, h);
  for (let x = 0; x <= l; x += 4) c.lineTo(x, y - Math.abs(Math.sin((x / pas) * Math.PI + phase)) * amp);
  c.lineTo(l, h);
  c.fill();
};
const poissonDessin = (c: CanvasRenderingContext2D, ton: string, x: number, y: number, k: number) => {
  c.fillStyle = ton;
  c.beginPath();
  c.moveTo(x - 20 * k, y);
  c.lineTo(x - 38 * k, y - 13 * k);
  c.lineTo(x - 38 * k, y + 13 * k);
  c.fill();
  rond(c, ton, x, y, 25 * k, 15 * k);
  rond(c, '#fff', x + 12 * k, y - 3 * k, 4.5 * k);
  rond(c, NOIR, x + 13 * k, y - 3 * k, 2.4 * k);
  trait(c, NOIR, 2 * k, [[x + 15 * k, y + 5 * k], [x + 19 * k, y + 5.5 * k], [x + 22 * k, y + 3 * k]]);
};
/** Les deux colocataires, en médaillon. */
const tetes = {
  lazare: (c: CanvasRenderingContext2D, x: number, y: number, k: number) => {
    for (const s of [-1, 1]) {
      rond(c, '#4b2d20', x + s * 26 * k, y - 20 * k, 12 * k);
      rond(c, '#f3c3a6', x + s * 26 * k, y - 18 * k, 6 * k);
    }
    rond(c, '#e9a94c', x, y, 36 * k, 31 * k);
    for (const [dx, dy] of [[-29, -2], [29, -2], [-27, 9], [27, 9]]) rond(c, '#4b2d20', x + dx * k, y + dy * k, 3.4 * k, 2.6 * k);
    rond(c, '#fff2da', x, y + 13 * k, 17 * k, 12 * k);
    rond(c, '#84483f', x, y + 6 * k, 5 * k, 3.6 * k);
    for (const s of [-1, 1]) {
      rond(c, NOIR, x + s * 14 * k, y - 2 * k, 3.6 * k, 4.4 * k);
      // Il fait la tête
      trait(c, '#4b2d20', 3.4 * k, [[x + s * 21 * k, y - 11 * k], [x + s * 8 * k, y - 7 * k]]);
    }
    trait(c, NOIR, 2.4 * k, [[x - 7 * k, y + 19 * k], [x, y + 16 * k], [x + 7 * k, y + 19 * k]]);
    // Casquette
    rond(c, '#fffdf6', x, y - 29 * k, 31 * k, 12 * k);
    c.fillStyle = '#26365c';
    c.fillRect(x - 24 * k, y - 27 * k, 48 * k, 9 * k);
    rond(c, '#1b1e2b', x, y - 17 * k, 25 * k, 4.4 * k);
    rond(c, '#f2bc3c', x, y - 24 * k, 4 * k);
  },
  joseph: (c: CanvasRenderingContext2D, x: number, y: number, k: number) => {
    rond(c, '#7cc4a4', x, y, 35 * k, 30 * k);
    rond(c, '#fff3d3', x, y + 17 * k, 26 * k, 12 * k);
    rond(c, '#7cc4a4', x, y + 7 * k, 19 * k, 10 * k);
    for (const s of [-1, 1]) {
      rond(c, '#fff', x + s * 14 * k, y - 2 * k, 10.5 * k);
      rond(c, NOIR, x + s * 13 * k, y - 1 * k, 4.6 * k);
      c.strokeStyle = '#8a4b2c';
      c.lineWidth = 3 * k;
      c.beginPath();
      c.arc(x + s * 14 * k, y - 2 * k, 11.5 * k, 0, 7);
      c.stroke();
    }
    c.strokeStyle = NOIR;
    c.lineWidth = 2.4 * k;
    c.beginPath();
    c.arc(x, y + 10 * k, 10 * k, 0.3, Math.PI - 0.3);
    c.stroke();
    trait(c, '#e2566a', 3 * k, [[x, y + 20 * k], [x, y + 29 * k], [x + 4 * k, y + 33 * k]]);
    // Bonnet
    c.fillStyle = '#d9483f';
    c.beginPath();
    c.ellipse(x, y - 20 * k, 30 * k, 20 * k, 0, Math.PI, 0);
    c.fill();
    c.fillStyle = '#b8352f';
    c.beginPath();
    c.roundRect(x - 32 * k, y - 25 * k, 64 * k, 11 * k, 5 * k);
    c.fill();
  },
};

/** Leurs affiches, toutes de mer, sans titre : la tempête de Lazare, la baleine de Joseph, le poulpe, le bateau trop petit. */
const AFFICHES_MER: ((c: CanvasRenderingContext2D) => void)[] = [
  (c) => {
    c.fillStyle = '#26304f';
    c.fillRect(0, 0, 256, 384);
    for (let i = 0; i < 7; i++) rond(c, i % 2 ? '#3a4770' : '#33406a', (i * 53) % 256, 30 + (i % 3) * 22, 58, 30);
    trait(c, '#ffe79a', 7, [[178, 62], [156, 112], [180, 112], [158, 172]]);
    vague(c, '#3f6f93', 236, 52, 150, 0.5, 256, 384);
    c.save();
    c.translate(112, 196);
    c.rotate(-0.38);
    c.fillStyle = '#e2675a';
    c.beginPath();
    c.moveTo(-46, 0);
    c.lineTo(50, 0);
    c.lineTo(30, 27);
    c.lineTo(-34, 27);
    c.fill();
    c.fillStyle = CREME;
    c.fillRect(-18, -28, 32, 28);
    c.fillStyle = '#ffd98a';
    c.fillRect(-10, -20, 10, 10);
    trait(c, CREME, 4, [[24, 0], [24, -58]]);
    c.restore();
    vague(c, '#2f5878', 270, 40, 110, 2, 256, 384);
    vague(c, '#24435f', 320, 26, 84, 1, 256, 384);
  },
  (c) => {
    c.fillStyle = '#f2c98e';
    c.fillRect(0, 0, 256, 384);
    rond(c, '#f08a5c', 128, 150, 62);
    vague(c, '#4f9db3', 196, 9, 46, 0, 256, 384);
    // La baleine, sous la barque
    rond(c, '#2f4a6b', 122, 268, 96, 46);
    c.fillStyle = '#2f4a6b';
    c.beginPath();
    c.moveTo(196, 262);
    c.quadraticCurveTo(232, 246, 240, 206);
    c.quadraticCurveTo(222, 214, 212, 224);
    c.quadraticCurveTo(204, 208, 186, 208);
    c.quadraticCurveTo(190, 240, 172, 256);
    c.fill();
    c.fillStyle = '#e9e2cf';
    c.beginPath();
    c.ellipse(108, 292, 74, 21, 0.06, 0, Math.PI);
    c.fill();
    rond(c, CREME, 66, 264, 7);
    rond(c, NOIR, 65, 264, 4);
    c.fillStyle = '#8a4b2c';
    c.beginPath();
    c.moveTo(94, 184);
    c.lineTo(158, 184);
    c.lineTo(146, 202);
    c.lineTo(106, 202);
    c.fill();
    trait(c, '#8a4b2c', 3, [[126, 184], [126, 140]]);
    c.fillStyle = CREME;
    c.beginPath();
    c.moveTo(130, 142);
    c.lineTo(130, 176);
    c.lineTo(156, 176);
    c.fill();
  },
  (c) => {
    c.fillStyle = '#1f5a66';
    c.fillRect(0, 0, 256, 384);
    c.fillStyle = '#2b7480';
    for (const x of [30, 110, 190]) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 40, 0);
      c.lineTo(x - 20, 384);
      c.lineTo(x - 80, 384);
      c.fill();
    }
    const bras: [number, number][][] = [
      [[100, 190], [60, 220], [34, 274], [60, 306]], [[112, 200], [88, 260], [96, 316], [70, 336]], [[144, 200], [168, 260], [160, 316], [188, 336]],
      [[156, 190], [196, 220], [222, 274], [196, 306]], [[92, 176], [44, 176], [26, 132], [52, 116]], [[164, 176], [212, 176], [230, 132], [204, 116]],
    ];
    for (const b of bras) {
      c.strokeStyle = '#e2675a';
      c.lineWidth = 20;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(...b[0]);
      c.bezierCurveTo(...b[1], ...b[2], ...b[3]);
      c.stroke();
    }
    rond(c, '#e2675a', 128, 136, 54, 64);
    for (const s of [-1, 1]) {
      rond(c, CREME, 128 + s * 20, 160, 12);
      rond(c, NOIR, 128 + s * 18, 161, 6);
    }
    // Trois cœurs, comme les vrais
    for (const [x, y] of [[128, 106], [104, 122], [152, 122]]) {
      for (const s of [-1, 1]) rond(c, '#f9c6b6', x + s * 4.5, y, 6);
      c.beginPath();
      c.moveTo(x - 10, y + 2);
      c.lineTo(x + 10, y + 2);
      c.lineTo(x, y + 14);
      c.fill();
    }
  },
  DESSINS[1],
];

/** `n` : 0 la tempête, 1 la baleine, 2 le poulpe, 3 le canard et la grande bouche. */
export function affichesMer(s: Site, cadres: (Pose & { n: number; l: number })[]) {
  const map = toile(1024, 384, (c) => AFFICHES_MER.forEach((d, i) => {
    c.save();
    c.translate(i * 256, 0);
    c.beginPath();
    c.rect(0, 0, 256, 384);
    c.clip();
    d(c);
    c.fillStyle = 'rgba(255,246,226,.85)';
    c.fillRect(52, 346, 152, 9);
    c.fillRect(78, 362, 100, 6);
    c.restore();
  }), 1, 1);
  const plans = cadres.map(({ n, l, ...p }) => {
    const g = new THREE.PlaneGeometry(l, l * 1.5);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, (n + 0.004 + uv.getX(i) * 0.992) / 4);
    tourne(s, p).dur.ajoute(forme.boite(l + 0.14, l * 1.5 + 0.14, 0.06, 0.025, 1), n % 2 ? BOIS_CLAIR : MARINE, {});
    return g.translate(0, 0, 0.036).applyMatrix4(matrice(p));
  });
  const m = new THREE.Mesh(mergeGeometries(plans), courber(new THREE.MeshLambertMaterial({ map }), { trou: true }));
  m.frustumCulled = false;
  m.receiveShadow = true;
  s.pose(m, 0, 0, 0);
}

// ------------------------------------------------------------------ la mer derrière les vitres
/** Une seule matière pour tous les hublots : l'horizon monte, descend et penche avec la houle. */
export function vueMer(): { mat: THREE.MeshBasicMaterial; maj: (t: number) => void } {
  const map = toile(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#8fd2f5');
    g.addColorStop(1, '#dff4fb');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 128);
    for (const [x, y, r] of [[60, 84, 12], [76, 78, 16], [94, 84, 11], [176, 62, 9], [189, 58, 12], [204, 63, 8]]) rond(c, '#fff', x, y, r);
    c.fillStyle = '#4fb0cf';
    c.fillRect(0, 128, 256, 128);
    c.fillStyle = '#3f9abd';
    c.fillRect(0, 178, 256, 78);
    c.fillStyle = 'rgba(255,255,255,.65)';
    for (const [x, y, l] of [[20, 142, 30], [120, 138, 22], [190, 150, 34], [70, 164, 26], [150, 172, 30], [30, 192, 36], [200, 200, 28]]) c.fillRect(x, y, l, 3.5);
  }, 0.62, 0.62);
  map.center.set(0.5, 0.5);
  return {
    mat: courber(new THREE.MeshBasicMaterial({ map })),
    maj: (t) => {
      map.offset.set((t * 0.006) % 1, Math.sin(t * 0.9) * 0.055);
      map.rotation = Math.sin(t * 0.72 + 1) * 0.035;
    },
  };
}

/** Hublot en laiton, contre un mur. */
export function hublot(s: Site, mat: THREE.Material, p: Pose, r: number) {
  const g = new THREE.CircleGeometry(r, 28).translate(0, 0, 0.05).applyMatrix4(matrice(p));
  const v = new THREE.Mesh(g, mat);
  v.frustumCulled = false;
  s.pose(v, 0, 0, 0);
  const h = tourne(s, p);
  h.dur.ajoute(forme.tore(r, r * 0.17, 30), LAITON, { z: 0.06 });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.39;
    h.fin.ajoute(forme.sphere(0.028, 8), '#fff0c4', { x: Math.cos(a) * r, y: Math.sin(a) * r, z: 0.06 + r * 0.16 });
  }
  // Sa charnière et son loquet
  for (const c of [-1, 1]) h.dur.ajoute(forme.boite(0.12, 0.1, 0.1, 0.03, 1), '#c98f1f', { x: c * r * 1.16, z: 0.08 });
}

// ------------------------------------------------------------------ les toilettes
/** Une bouée en guise de lunette : avec Lazare, on n'est jamais trop prudent. Origine au pied du mur. */
export function toilettes(s: Site) {
  s.dur.ajoute(forme.cylindre(0.17, 0.24, 0.34, 20), EMAIL, { y: 0.17, z: 0.56 });
  s.dur.ajoute(forme.sphere(0.33, 22), EMAIL, { y: 0.36, z: 0.6, sy: 0.5, sz: 1.12 });
  s.fin.ajoute(forme.cylindre(0.2, 0.2, 0.02, 22), '#8fd3e6', { y: 0.49, z: 0.62 });
  bouee(s.dur, { y: 0.53, z: 0.62, rx: Math.PI / 2 }, 0.26);
  // Le couvercle relevé, en bois
  s.dur.ajoute(forme.cylindre(0.31, 0.31, 0.05, 26), BOIS_CLAIR, { y: 0.83, z: 0.24, rx: Math.PI / 2 - 0.14 });
  // Chasse d'eau haute, et sa chaîne au bout d'un petit flotteur
  s.dur.ajoute(forme.cylindre(0.045, 0.045, 1.5, 10), LAITON, { y: 1.35, z: 0.1 });
  s.dur.ajoute(forme.boite(0.66, 0.4, 0.3, 0.06), BOIS, { y: 2.3, z: 0.2 });
  s.dur.ajoute(forme.boite(0.72, 0.07, 0.36, 0.03, 1), BOIS_CLAIR, { y: 2.53, z: 0.2 });
  for (let i = 0; i < 11; i++) s.fin.ajoute(forme.sphere(0.018, 6), LAITON, { x: 0.27, y: 2.08 - i * 0.055, z: 0.3 });
  s.dur.ajoute(forme.sphere(0.06, 12), ROUGE[1], { x: 0.27, y: 1.42, z: 0.3 });
  s.fin.ajoute(forme.cylindre(0.062, 0.062, 0.03, 14), CREME, { x: 0.27, y: 1.42, z: 0.3 });
}

/** Ce qui traîne à côté : le papier, la brosse, des revues. */
export function coinLecture(s: Site) {
  for (let i = 0; i < 6; i++) s.dur.ajoute(forme.boite(0.34, 0.035, 0.26, 0.01, 1), ['#4f8fb8', CREME, '#e2675a', '#2f6f68', '#f2b53a', '#4f8fb8'][i], { y: 0.03 + i * 0.036, ry: Math.sin(i * 2.3) * 0.25 });
  s.fin.ajoute(forme.boite(0.2, 0.01, 0.12, 0.004, 1), '#dff2f4', { y: 0.232, ry: -0.24 });
}

// ------------------------------------------------------------------ la salle d'eau
/** Baignoire à pattes, pleine de mousse : c'est Joseph qui s'en sert. Le long de x, origine au sol, en son centre. */
export function baignoire(s: Site) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) s.dur.ajoute(forme.sphere(0.085, 12), LAITON, { x: a * 0.52, y: 0.07, z: b * 0.24, sy: 0.9 });
  // La cuve : un profil tourné, étiré dans la longueur
  const profil = [[0, 0.12], [0.3, 0.12], [0.4, 0.2], [0.45, 0.42], [0.47, 0.64], [0.5, 0.67], [0.52, 0.65], [0.51, 0.62]].map(([x, y]) => new THREE.Vector2(x, y));
  s.dur.ajoute(new THREE.LatheGeometry(profil, 40).scale(1, 1, 1), EMAIL, { sx: 1.62, sz: 0.86 });
  s.dur.ajoute(forme.tore(0.495, 0.045, 40), '#fffdf6', { y: 0.66, rx: Math.PI / 2, sx: 1.62, sy: 0.86 });
  const r = hasard(5);
  for (let i = 0; i < 30; i++) {
    const a = i * 2.4;
    const k = Math.sqrt((i + 0.5) / 30);
    s.fin.ajoute(forme.sphere(0.11, 10), i % 5 ? '#fdfefe' : '#dff1f7', { x: Math.cos(a) * 0.63 * k, y: 0.63 + (1 - k) * 0.12 + r() * 0.05, z: Math.sin(a) * 0.3 * k, s: 0.75 + r() * 0.6 });
  }
  // Le canard porte un gilet de sauvetage
  const c = tourne(s, { x: -0.34, y: 0.8, z: 0.1, ry: 0.5 });
  c.dur.ajoute(forme.sphere(0.11, 14), '#ffd34f', { sy: 0.8, sz: 1.25 });
  c.dur.ajoute(forme.sphere(0.075, 12), '#ffd34f', { y: 0.13, z: 0.07 });
  c.dur.ajoute(forme.sphere(0.035, 8), '#ee8b3a', { y: 0.12, z: 0.145, sy: 0.5 });
  for (const k of [-1, 1]) c.fin.ajoute(forme.sphere(0.011, 6), NOIR, { x: k * 0.045, y: 0.155, z: 0.125 });
  c.dur.ajoute(forme.tore(0.088, 0.034, 18), '#f0703a', { y: 0.05, z: 0.03, rx: Math.PI / 2 - 0.3, sy: 1.1 });
  // La brosse à long manche de Joseph : il n'a pas de mains, mais un long dos
  s.dur.ajoute(forme.cylindre(0.022, 0.022, 0.7, 8), BOIS_CLAIR, { x: 0.72, y: 0.82, z: 0.28, rz: -0.5, rx: 0.2 });
  s.dur.ajoute(forme.boite(0.24, 0.07, 0.11, 0.03), ROUGE, { x: 0.9, y: 1.12, z: 0.34, rz: 1.07 });
}

/** La douche de Lazare : un parapluie ouvert est ficelé sous la pomme. Origine au pied du mur. */
export function doucheParapluie(s: Site) {
  s.dur.ajoute(forme.cylindre(0.03, 0.03, 2.3, 10), LAITON, { y: 1.95, z: 0.08 });
  s.dur.ajoute(tube([[0, 3.08, 0.08], [0, 3.2, 0.2], [0, 3.2, 0.42], [0, 3.1, 0.52]], 0.03), LAITON);
  s.dur.ajoute(forme.cylindre(0.05, 0.17, 0.1, 18), LAITON, { y: 3.04, z: 0.53 });
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.cylindre(0.05, 0.05, 0.07, 12), LAITON, { x: c * 0.16, y: 1.16, z: 0.13, rx: Math.PI / 2 });
    s.fin.ajoute(forme.sphere(0.03, 8), c < 0 ? ROUGE[1] : '#4f8fb8', { x: c * 0.16, y: 1.16, z: 0.18 });
  }
  s.dur.ajoute(forme.cylindre(0.025, 0.025, 0.32, 8), LAITON, { y: 1.16, z: 0.11, rz: Math.PI / 2 });
  const p = tourne(s, { x: 0.02, y: 2.86, z: 0.56, rx: 0.1, rz: -0.08, s: 0.62 });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    p.dur.ajoute(quartier(), i % 2 ? '#fffaf0' : '#4f6ea8', { ry: a });
    p.dur.ajoute(forme.sphere(0.04, 8), BOIS, { x: Math.cos(a) * TOILE.bord, y: -TOILE.creux, z: Math.sin(a) * TOILE.bord });
  }
  p.dur.ajoute(forme.cylindre(0.03, 0.03, 1.5, 8), '#7a4e2c', { y: -0.75 });
  p.dur.ajoute(forme.tore(0.09, 0.03, 12, Math.PI), '#7a4e2c', { x: 0.09, y: -1.5, rz: Math.PI });
}

/** Une serviette pliée sur sa barre, avec son liseré. Origine : la barre, longue de `l`. */
function serviette(s: Site, x: number, l: number, h: number, ton: Couleur, bande: string) {
  const pan: Pan = (u, v, d) => {
    const a = v * (0.09 + h);
    const t = Math.min(Math.PI / 2, a / 0.055);
    return [x + (u - 0.5) * l * (1 + 0.03 * Math.sin(v * 7)), Math.cos(t) * (0.045 + d) - Math.max(0, a - 0.085), Math.sin(t) * (0.045 + d) + 0.012 * Math.sin(u * 15 + v * 2) * Math.min(1, v * 3)];
  };
  s.dur.ajoute(coupon(pan, { nu: 20, nv: 18 }), ton);
  for (const [a, b] of [[0.78, 0.83], [0.87, 0.9]]) s.fin.ajoute(coupon(pan, { v: [a, b], nu: 20, nv: 1, d: 0.006 }), bande);
}

/** Le lavabo : deux verres, deux brosses, deux serviettes. Origine au pied du mur. */
export function lavabo(s: Site) {
  s.dur.ajoute(forme.cylindre(0.11, 0.17, 0.72, 18), EMAIL, { y: 0.36, z: 0.3 });
  s.dur.ajoute(forme.boite(0.74, 0.2, 0.52, 0.09), EMAIL, { y: 0.8, z: 0.3 });
  s.fin.ajoute(forme.cylindre(0.2, 0.2, 0.02, 24), '#cfe3e8', { y: 0.9, z: 0.33, sx: 1.25 });
  s.dur.ajoute(tube([[0, 0.9, 0.12], [0, 1.1, 0.12], [0, 1.13, 0.22], [0, 1.05, 0.28]], 0.026), LAITON);
  // Le miroir, rond comme un hublot
  s.dur.ajoute(forme.tore(0.34, 0.05, 32), LAITON, { y: 1.88, z: 0.07 });
  s.fin.ajoute(forme.disque(0.33), ['#9fd0dc', '#e9f8fa'], { y: 1.88, z: 0.06 });
  for (const [x, y, l] of [[-0.1, 1.98, 0.26], [0.0, 1.88, 0.14]]) s.fin.ajoute(forme.boite(0.035, l, 0.01, 0.004, 1), '#ffffff', { x, y, z: 0.07, rz: -0.7 });
  // La tablette
  s.dur.ajoute(forme.boite(0.8, 0.05, 0.2, 0.02, 1), BOIS_CLAIR, { y: 1.36, z: 0.14 });
  const verre = (x: number, ton: string) => s.dur.ajoute(forme.cylindre(0.055, 0.045, 0.13, 14), ton, { x, y: 1.45, z: 0.15 });
  // Lazare : une brosse de bain, bien trop grande, et son peigne à moustaches
  verre(-0.24, '#4f6ea8');
  s.dur.ajoute(forme.cylindre(0.016, 0.016, 0.32, 8), LAITON, { x: -0.22, y: 1.6, z: 0.15, rz: -0.16 });
  s.dur.ajoute(forme.boite(0.07, 0.15, 0.08, 0.02), EMAIL, { x: -0.19, y: 1.76, z: 0.17, rz: -0.16 });
  s.fin.ajoute(forme.boite(0.17, 0.03, 0.05, 0.01, 1), '#8a4b2c', { x: 0.0, y: 1.4, z: 0.16, ry: 0.3 });
  // Joseph : une brosse à deux têtes, une par croc
  verre(0.25, ROUGE[1]);
  s.dur.ajoute(forme.cylindre(0.012, 0.012, 0.2, 8), CREME, { x: 0.26, y: 1.54, z: 0.15, rz: -0.1 });
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.cylindre(0.01, 0.01, 0.09, 6), CREME, { x: 0.27 + c * 0.03, y: 1.66, z: 0.15, rz: -c * 0.7 });
    s.fin.ajoute(forme.boite(0.035, 0.055, 0.04, 0.01, 1), '#4aa79c', { x: 0.27 + c * 0.06, y: 1.71, z: 0.165 });
  }
}

/** Barre à deux serviettes : la grande, marine, à l'ancre ; la petite, rouge. Origine : le milieu de la barre. */
export function serviettes(s: Site) {
  s.dur.ajoute(forme.cylindre(0.022, 0.022, 1.06, 8), LAITON, { rz: Math.PI / 2 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.05, 0.05, 0.14, 0.02, 1), LAITON, { x: c * 0.5, z: -0.07 });
  serviette(s, -0.2, 0.5, 0.74, MARINE, LAITON);
  serviette(s, 0.3, 0.3, 0.42, ROUGE, CREME);
}

// ------------------------------------------------------------------ la couchette de Lazare
/** Un poulpe en peluche, trois cœurs cousus sur le front. */
function poulpe(s: Site, p: Pose) {
  const o = tourne(s, p);
  const ton: [string, string] = ['#b8567a', '#e08aa8'];
  o.dur.ajoute(forme.sphere(0.19, 18), ton, { y: 0.24, sy: 1.12 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.25;
    const q = o.dur.repere({ ry: -a });
    q.ajoute(tube([[0.08, 0.1, 0], [0.2, 0.06, 0.01], [0.29, 0.045, 0.03], [0.34, 0.09, 0.04]], 0.042, 12), ton);
    q.ajoute(forme.sphere(0.042, 8), ton[1], { x: 0.34, y: 0.09, z: 0.04 });
  }
  for (const c of [-1, 1]) {
    o.fin.ajoute(forme.sphere(0.036, 10), CREME, { x: c * 0.07, y: 0.23, z: 0.165 });
    o.fin.ajoute(forme.sphere(0.019, 8), NOIR, { x: c * 0.068, y: 0.23, z: 0.196 });
  }
  for (const [x, y] of [[0, 0.37], [-0.07, 0.33], [0.07, 0.33]]) o.fin.ajoute(forme.sphere(0.02, 8), '#fbd3dd', { x, y, z: 0.145 + (x ? -0.005 : -0.015) });
}

/**
 * Un lit clos de marin, le long du mur, tête à droite. Origine au pied du mur, au milieu ; 2,3 de long.
 * Sous le lit, le tricot qu'il cache : c'est lui qui a fait le bonnet de Joseph.
 */
export function couchette(s: Site) {
  const L = 2.3;
  const P = 1.3;
  s.dur.ajoute(forme.boite(L, 0.5, P - 0.1, 0.05), ['#7b4d2f', '#94613a'], { y: 0.29, z: P / 2 });
  s.dur.ajoute(forme.boite(L + 0.06, 0.08, P + 0.02, 0.03, 1), BOIS_CLAIR, { y: 0.57, z: P / 2 });
  // Deux tiroirs fermés ; celui du milieu, ouvert, n'a que des marinières
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.66, 0.34, 0.05, 0.03), BOIS_CLAIR, { x: c * 0.74, y: 0.29, z: P - 0.04 });
    s.fin.ajoute(forme.tore(0.05, 0.014, 12), LAITON, { x: c * 0.74, y: 0.29, z: P + 0.0 });
  }
  const t = tourne(s, { y: 0.27, z: P + 0.14 });
  t.dur.ajoute(forme.boite(0.7, 0.34, 0.05, 0.03), BOIS_CLAIR, { z: 0.16, y: -0.01 });
  t.fin.ajoute(forme.tore(0.05, 0.014, 12), LAITON, { z: 0.2 });
  for (const c of [-1, 1]) t.dur.ajoute(forme.boite(0.04, 0.26, 0.34, 0.015, 1), BOIS, { x: c * 0.31, y: -0.02 });
  t.fin.ajoute(forme.boite(0.6, 0.02, 0.32, 0.01, 1), '#5b3a28', { y: -0.1 });
  for (const c of [-1, 1]) {
    t.dur.ajoute(forme.boite(0.27, 0.16, 0.26, 0.05), '#fff8ea', { x: c * 0.145, y: 0.03 });
    for (let i = 0; i < 4; i++) t.fin.ajoute(forme.boite(0.276, 0.012, 0.264, 0.005, 1), '#2f4a73', { x: c * 0.145, y: -0.02 + i * 0.034 });
  }
  // Montants, tête et pied, un ciel de lit étroit
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.12, 2.5, 0.14, 0.04), BOIS, { x: c * (L / 2 + 0.03), y: 1.25, z: P - 0.02 });
    s.dur.ajoute(forme.boite(0.08, 0.62, P, 0.04), BOIS_CLAIR, { x: c * (L / 2 + 0.03), y: 0.86, z: P / 2 });
    s.dur.ajoute(forme.sphere(0.085, 12), LAITON, { x: c * (L / 2 + 0.03), y: 2.55, z: P - 0.02 });
  }
  s.dur.ajoute(forme.boite(L + 0.24, 0.14, 0.12, 0.04), BOIS, { y: 2.4, z: P - 0.02 });
  s.dur.ajoute(forme.boite(L - 0.12, 0.24, P - 0.18, 0.09), ['#e9dcc2', '#fffaf0'], { y: 0.72, z: P / 2 });
  const b = tourne(s, { z: P / 2 + 0.02, ry: -Math.PI / 2 });
  litDefait(b, 0.83, 0.54, 1.07, ['#26365c', '#46639c'], '#f3e6c6', LAITON);
  b.dur.ajoute(oreiller(0.36, 0.12, 0.22), ['#dfe5ee', '#ffffff'], { y: 0.94, z: -0.82, rx: 0.2, ry: -0.1 });
  poulpe(s, { x: 0.56, y: 0.87, z: 0.66, ry: -0.35, rz: -0.08 });
  // Le rideau marine, tiré au pied du lit
  const rideau: Pan = (u, v, d) => {
    const serre = 1 - 0.42 * Math.exp(-(((v - 0.58) / 0.16) ** 2));
    const x = (u - 0.5) * 0.52 * serre;
    return [-L / 2 + 0.34 + x - 0.1 * (1 - serre), 2.33 - v * 1.72, P + 0.03 + 0.045 * Math.sin(u * 31) * serre + d];
  };
  s.dur.ajoute(coupon(rideau, { nu: 44, nv: 24 }), ['#22345c', '#3f5c96']);
  s.fin.ajoute(coupon(rideau, { v: [0.56, 0.61], nu: 44, nv: 2, d: 0.014 }), LAITON);
  s.fin.ajoute(coupon(rideau, { v: [0.96, 0.985], nu: 44, nv: 1, d: 0.006 }), LAITON);
  // L'étagère au-dessus : les encyclopédies des mers, une petite baleine, une bouteille avec un bateau bien au sec
  s.dur.ajoute(forme.boite(L - 0.1, 0.07, 0.36, 0.03), BOIS_CLAIR, { y: 1.66, z: 0.2 });
  s.dur.ajoute(forme.boite(L - 0.1, 0.05, 0.03, 0.012, 1), LAITON, { y: 1.77, z: 0.38 });
  livres(s, -0.2, 0.62, 1.7, 0.2, 9);
  const bo = tourne(s, { x: -0.56, y: 1.83, z: 0.22, rz: Math.PI / 2 });
  bo.vitre.ajoute(forme.cylindre(0.115, 0.115, 0.36, 18), VERRE);
  bo.vitre.ajoute(forme.cylindre(0.04, 0.1, 0.1, 14), VERRE, { y: 0.23 });
  bo.dur.ajoute(forme.cylindre(0.042, 0.038, 0.09, 12), '#b98a58', { y: 0.3 });
  s.dur.ajoute(forme.boite(0.16, 0.05, 0.07, 0.02), '#e2675a', { x: -0.54, y: 1.77, z: 0.33 });
  for (const [dx, h] of [[-0.02, 0.1], [0.04, 0.07]]) s.fin.ajoute(forme.pignon(0.06, h, 0.012), CREME, { x: -0.54 + dx, y: 1.8, z: 0.342 });
  const ba = tourne(s, { x: 0.86, y: 1.8, z: 0.24 });
  ba.dur.ajoute(forme.sphere(0.13, 16), ['#9fc3dc', '#4f86ad'], { sx: 1.35, sy: 0.8 });
  for (const c of [-1, 1]) ba.dur.ajoute(forme.sphere(0.06, 8), '#4f86ad', { x: 0.22, y: 0.1, z: c * 0.05, sx: 1.1, sy: 0.4, ry: c * 0.5 });
  ba.fin.ajoute(forme.sphere(0.014, 6), NOIR, { x: -0.11, y: 0.0, z: 0.085 });
}

/** La boîte à tricot, et la pelote rouge qui s'en est échappée. Le fil mène droit au hamac. Origine : la boîte. */
export function tricot(s: Site, fil: P3[]) {
  s.dur.ajoute(forme.cylindre(0.2, 0.16, 0.2, 18), ['#b98a58', '#d8b27a'], { y: 0.1 });
  s.dur.ajoute(forme.tore(0.2, 0.024, 22), '#a67c4a', { y: 0.2, rx: Math.PI / 2 });
  for (const [x, z, t, r] of [[-0.07, 0.04, CREME, 0.1], [0.08, 0.05, '#4f6ea8', 0.095], [0.0, -0.07, ROUGE[1], 0.1]] as const) s.dur.ajoute(forme.sphere(r, 14), t, { x, y: 0.22, z });
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.cylindre(0.011, 0.011, 0.42, 6), BOIS_CLAIR, { x: c * 0.06, y: 0.4, z: 0, rz: c * 0.5 });
    s.dur.ajoute(forme.sphere(0.024, 8), LAITON, { x: -c * -0.16, y: 0.585, z: 0 });
  }
  s.fin.ajoute(tube(fil, 0.012, 60), ROUGE[1]);
  const [x, , z] = fil[0];
  s.dur.ajoute(forme.sphere(0.095, 16), ROUGE, { x, y: 0.095, z });
  for (const [rx, ry] of [[0.4, 0.2], [1.3, 0.9], [0.9, 2.2]]) s.fin.ajoute(forme.tore(0.094, 0.007, 20), '#f0786e', { x, y: 0.095, z, rx, ry });
}

/** Ses chaussures bateau, rangées au carré. */
export function chaussures(s: Site) {
  for (const c of [-1, 1]) {
    const p = tourne(s, { x: c * 0.1, ry: c * 0.04 });
    p.dur.ajoute(forme.boite(0.15, 0.035, 0.32, 0.016, 1), '#fffdf6', { y: 0.02 });
    p.dur.ajoute(forme.sphere(0.08, 14), '#9a5b33', { y: 0.06, z: 0.07, sz: 1.2, sy: 0.72 });
    p.dur.ajoute(forme.cylindre(0.06, 0.075, 0.07, 16), '#9a5b33', { y: 0.07, z: -0.07, sz: 1.2 });
    p.fin.ajoute(forme.cylindre(0.048, 0.048, 0.008, 16), '#4b2d20', { y: 0.108, z: -0.07, sz: 1.2 });
    p.fin.ajoute(forme.tore(0.022, 0.006, 10), CREME, { y: 0.115, z: 0.05, rx: 1.2 });
  }
}

// ------------------------------------------------------------------ le coin de Joseph
/** Le hamac, dans le repère de sa corde d'attache (il se balance autour). `l` : demi-longueur ; `creux` : du crochet au fond. */
export function hamac(d: { dur: Lot; fin: Lot }, l: number, creux: number) {
  const fond = (u: number) => 1 - Math.abs(u * 2 - 1) ** 3;
  const f: Pan = (u, v, e) => {
    const a = v * 2 - 1;
    const g = fond(u);
    const large = 0.06 + 0.56 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.5;
    // Le fond est plat là où il dort, les bords remontent
    const leve = Math.max(0, (Math.abs(a) - 0.5) / 0.5) ** 1.6 * 0.3 * g;
    const fronce = (1 - g) * 0.02 * Math.sin(a * 16);
    return [(u - 0.5) * 2 * l * 0.84, -0.3 - (creux - 0.3) * g + leve + fronce - e, a * large];
  };
  const envers: Pan = (u, v, e) => f(1 - u, v, -e);
  const rayures = ['#fff3dc', ROUGE[1], '#fff3dc', ROUGE[1], '#fff3dc', KAKI, '#fff3dc', ROUGE[1], '#fff3dc', ROUGE[1], '#fff3dc'];
  const n = rayures.length;
  rayures.forEach((t, i) => {
    d.dur.ajoute(coupon(f, { v: [i / n, (i + 1) / n], nu: 40, nv: 3, d: 0.006 }), t);
    d.dur.ajoute(coupon(envers, { v: [i / n, (i + 1) / n], nu: 40, nv: 3, d: 0.006 }), t);
  });
  // Ourlets en corde, et la patte-d'oie jusqu'au crochet
  for (const v of [0, 1]) d.dur.ajoute(tube(Array.from({ length: 15 }, (_, i) => f(i / 14, v, 0)), 0.02, 50), CORDE);
  for (const u of [0, 1]) {
    const c = new THREE.Vector3((u * 2 - 1) * l, 0, 0);
    for (const v of [0, 0.25, 0.5, 0.75, 1]) barre(d.fin, V(f(u, v, 0)), c, 0.011, CORDE);
    d.dur.ajoute(forme.tore(0.05, 0.016, 14), LAITON, { x: c.x, ry: Math.PI / 2 });
  }
  // Des pompons sur le bord de devant
  for (let i = 1; i < 10; i++) {
    const [x, y, z] = f(i / 10, 1, 0);
    d.fin.ajoute(forme.sphere(0.036, 8), i % 2 ? CREME : ROUGE[1], { x, y: y - 0.05, z: z + 0.015 });
  }
}

/** Sa bibliothèque basse : quarante livres sur la carpe. Origine au pied du mur, 2 de long. */
export function bibliothequeCarpe(s: Site) {
  const l = 2.0;
  s.dur.ajoute(forme.boite(l, 1.06, 0.06, 0.02, 1), '#6b4630', { y: 0.55, z: 0.05 });
  for (const c of [-1, 0, 1]) s.dur.ajoute(forme.boite(0.07, 1.06, 0.38, 0.025), BOIS_CLAIR, { x: c * (l / 2), y: 0.55, z: 0.22 });
  for (const y of [0.07, 0.56, 1.07]) s.dur.ajoute(forme.boite(l + 0.08, 0.07, 0.4, 0.025), BOIS_CLAIR, { y, z: 0.22 });
  livres(s, -0.94, -0.06, 0.1, 0.24, 31);
  livres(s, 0.06, 0.94, 0.1, 0.24, 47);
  livres(s, -0.94, -0.06, 0.59, 0.24, 53);
  livres(s, 0.06, 0.62, 0.59, 0.24, 68);
  // Le bocal des vers : de la bonne terre, un petit coussin, et deux têtes qui dépassent
  const b = tourne(s, { x: 0.8, y: 0.6, z: 0.24 });
  b.dur.ajoute(forme.cylindre(0.115, 0.115, 0.16, 18), ['#5b3a28', '#7a5136'], { y: 0.09 });
  b.fin.ajoute(forme.tore(0.117, 0.01, 22), VERRE, { y: 0.3, rx: Math.PI / 2 });
  for (const [x, z, k] of [[-0.035, 0.02, 1], [0.05, -0.01, -1]]) {
    b.dur.ajoute(tube([[x, 0.15, z], [x + k * 0.012, 0.22, z + 0.01], [x, 0.28, z + 0.03]], 0.025, 10), '#f0a0a0');
    b.dur.ajoute(forme.sphere(0.032, 10), '#f4b0ac', { x, y: 0.285, z: z + 0.03 });
    for (const c of [-1, 1]) b.fin.ajoute(forme.sphere(0.006, 6), NOIR, { x: x + c * 0.012, y: 0.292, z: z + 0.06 });
  }
  // Sur le dessus : sa boîte à mouches ouverte et un globe
  const m = tourne(s, { x: -0.56, y: 1.11, z: 0.24 });
  m.dur.ajoute(forme.boite(0.56, 0.1, 0.28, 0.03), ['#3f7f7a', '#5fa39b'], { y: 0.05 });
  m.dur.ajoute(forme.boite(0.56, 0.26, 0.05, 0.02, 1), ['#3f7f7a', '#5fa39b'], { y: 0.21, z: -0.15, rx: -0.2 });
  m.fin.ajoute(forme.boite(0.5, 0.02, 0.22, 0.008, 1), '#f3dcae', { y: 0.1, z: 0.01 });
  for (let i = 0; i < 8; i++) {
    const [x, z] = [-0.19 + (i % 4) * 0.125, -0.03 + Math.floor(i / 4) * 0.09];
    m.fin.ajoute(forme.sphere(0.022, 8), ['#e0544e', '#6fb7d6', '#f2bc3c', '#8a6bc4'][(i * 3) % 4], { x, y: 0.125, z, sy: 0.8 });
    m.fin.ajoute(new THREE.ConeGeometry(0.022, 0.06, 6), ['#f2bc3c', CREME, '#4aa79c'][i % 3], { x, y: 0.15, z: z - 0.01, rx: -0.5 });
  }
}

/** Trois bambous au râtelier. Origine : le milieu, contre le mur. */
export function ratelier(s: Site) {
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.08, 0.5, 0.08, 0.025, 1), BOIS, { x: c * 0.62, z: 0.05 });
    for (let i = 0; i < 3; i++) s.dur.ajoute(forme.boite(0.06, 0.04, 0.16, 0.015, 1), BOIS, { x: c * 0.62, y: -0.17 + i * 0.16, z: 0.12 });
  }
  for (let i = 0; i < 3; i++) {
    const y = -0.125 + i * 0.16;
    const bouts: P3[] = [[-1.02, y, 0.15], [-0.4, y, 0.15], [0.3, y + 0.01, 0.15], [1.05 - i * 0.1, y + 0.05, 0.17]];
    s.dur.ajoute(tube(bouts, 0.02 - i * 0.003, 20), ['#cda544', '#d8b453', '#b98f3a'][i]);
    for (const x of [-0.82, -0.5, -0.1, 0.34, 0.68]) s.fin.ajoute(forme.cylindre(0.024, 0.024, 0.018, 8), '#a67c2b', { x: x + i * 0.05, y: y + Math.max(0, x) * 0.02, z: 0.15, rz: Math.PI / 2 });
    s.fin.ajoute(forme.cylindre(0.024, 0.024, 0.09, 8), '#e2675a', { x: -0.93, y, z: 0.15, rz: Math.PI / 2 });
  }
}

/** Les portraits de ses poissons, avant de les relâcher, pincés sur un fil. Origine : le milieu du fil. */
export function portraits(s: Site, l: number) {
  const n = 5;
  const creux = (u: number) => -0.16 * 4 * u * (1 - u);
  s.fin.ajoute(tube(Array.from({ length: 11 }, (_, i): P3 => [(i / 10 - 0.5) * l, creux(i / 10), 0.06]), 0.009, 30), CORDE);
  const map = toile(1024, 256, (c) => {
    c.fillStyle = '#fffdf6';
    c.fillRect(0, 0, 1024, 256);
    ['#58b7d8', '#f08a3c', '#8a6bc4', '#6fae52', '#e58fb0'].forEach((t, i) => {
      const x = i * 204.8;
      c.fillStyle = ['#dff2f4', '#fff0c8', '#e6f0dc', '#fbe3d6', '#dde6f6'][i];
      c.fillRect(x + 14, 14, 177, 170);
      poissonDessin(c, t, x + 108, 100, [1.9, 1.6, 2.1, 1.3, 1.8][i]);
      // Un petit cœur au feutre sous chacun
      c.fillStyle = '#d9483f';
      for (const k of [-1, 1]) {
        c.beginPath();
        c.arc(x + 102 + k * 9, 212, 11, 0, 7);
        c.fill();
      }
      c.beginPath();
      c.moveTo(x + 82, 216);
      c.lineTo(x + 122, 216);
      c.lineTo(x + 102, 240);
      c.fill();
    });
  }, 1, 1);
  const plans = Array.from({ length: n }, (_, i) => {
    const u = (i + 0.5) / n;
    const g = new THREE.PlaneGeometry(0.27, 0.34);
    const uv = g.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / n);
    const p = { x: (u - 0.5) * l, y: creux(u) - 0.19, z: 0.07, rz: Math.sin(i * 2.7) * 0.09 };
    s.fin.ajoute(forme.boite(0.035, 0.08, 0.035, 0.01, 1), i % 2 ? '#4aa79c' : KAKI, { x: p.x, y: creux(u) - 0.01, z: 0.085 });
    return g.applyMatrix4(matrice(p));
  });
  const m = new THREE.Mesh(mergeGeometries(plans), courber(new THREE.MeshLambertMaterial({ map }), { trou: true }));
  m.frustumCulled = false;
  s.pose(m, 0, 0, 0);
}

/** Sa caisse de chevet : lanterne, carnet de relevés, crayon. Origine au sol. Les lunettes se posent à part. */
export function chevet(s: Site) {
  s.dur.ajoute(forme.boite(0.56, 0.46, 0.46, 0.03, 1), BOIS_CLAIR, { y: 0.23 });
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.07, 0.49, 0.49, 0.02, 1), BOIS, { x: c * 0.23, y: 0.23 });
    s.dur.ajoute(forme.boite(0.48, 0.06, 0.49, 0.02, 1), BOIS, { y: 0.23 + c * 0.19 });
  }
  const l = tourne(s, { x: -0.13, y: 0.47, z: -0.08 });
  l.dur.ajoute(forme.cylindre(0.1, 0.11, 0.05, 14), ROUGE, { y: 0.025 });
  l.ampoule.ajoute(forme.cylindre(0.075, 0.085, 0.17, 14), ['#ffd98a', '#fff3cf'], { y: 0.135 });
  l.dur.ajoute(forme.cylindre(0.03, 0.1, 0.08, 14), ROUGE, { y: 0.255 });
  l.dur.ajoute(forme.tore(0.055, 0.01, 14, Math.PI), METAL, { y: 0.29 });
  s.dur.ajoute(forme.boite(0.19, 0.045, 0.15, 0.01, 1), '#3f6e8c', { x: 0.13, y: 0.49, z: -0.1, ry: 0.25 });
}

// ------------------------------------------------------------------ le vestiaire commun
/** La mue de l'an dernier, gardée sur un cintre comme un beau manteau. */
function mue(s: Site) {
  const pts: P3[] = [[-0.1, -1.02, 0.02], [-0.085, -0.5, 0.05], [-0.06, -0.1, 0.05], [0, 0.03, 0.03], [0.065, -0.1, 0.05], [0.09, -0.6, 0.06], [0.07, -1.12, 0.05], [0.13, -1.34, 0.05], [0.24, -1.37, 0.04]];
  const c = new THREE.CatmullRomCurve3(pts.map(V));
  s.dur.ajoute(tube(pts, 0.052, 60), '#e4ead0', { sz: 0.7 });
  s.dur.ajoute(forme.sphere(0.052, 10), '#e4ead0', { x: 0.24, y: -1.37, z: 0.03, sz: 0.7 });
  // Les selles de son dos, à peine teintées
  for (let i = 1; i < 19; i++) {
    const q = c.getPointAt(i / 19);
    const t = c.getTangentAt(i / 19);
    s.fin.ajoute(forme.sphere(0.033, 8), i % 2 ? '#b9cfb0' : '#c9dabd', { x: q.x, y: q.y, z: q.z * 0.7 + 0.034, sy: 1.25, sz: 0.25, rz: Math.atan2(t.y, t.x) + Math.PI / 2 });
  }
}

/** Le pull de rechange de Joseph : écru, à torsades, sans manches. C'est du sur-mesure. L'origine est le crochet. */
function pullSansManches(s: Site) {
  s.dur.ajoute(forme.tore(0.035, 0.009, 14, Math.PI * 1.35), METAL, { rz: -0.6 });
  s.dur.ajoute(forme.cylindre(0.009, 0.009, 0.1, 6), METAL, { y: -0.08 });
  const f = fourreau({
    l: [[0, 0.085], [0.14, 0.095], [0.26, 0.19], [0.5, 0.225], [0.9, 0.215], [1, 0.2]],
    p: [[0, 0.07], [0.14, 0.075], [0.3, 0.1], [1, 0.1]],
    axe: (v) => [0, -0.1 - v * 0.72, 0],
    plis: [4, 0.03, 0.4],
  });
  s.dur.ajoute(coupon(f, { nu: 36, nv: 24 }), ['#efe0bd', '#fff6e2']);
  for (const v of [0.02, 0.92]) s.dur.ajoute(coupon(f, { v: [v, v + 0.1], nu: 36, nv: 3, d: 0.012 }), v < 0.5 ? '#fff6e2' : '#e2d0ac');
  for (const k of [-1, 0, 1]) for (let i = 0; i < 7; i++) {
    const [x, y, z] = f(0.5 + k * 0.07, 0.24 + i * 0.1, 0.004);
    s.fin.ajoute(forme.sphere(0.03, 8), '#e2d0ac', { x, y, z, sy: 1.3, sz: 0.4, rz: i % 2 ? 0.5 : -0.5 });
  }
}

/** Le ciré jaune de Lazare, capuche comprise. L'origine est le crochet. */
function cire(s: Site) {
  const JAUNE: [string, string] = ['#dba42c', '#f7cf52'];
  const corps = fourreau({
    l: [[0, 0.07], [0.1, 0.12], [0.2, 0.24], [0.6, 0.27], [1, 0.32]],
    p: [[0, 0.07], [0.2, 0.11], [1, 0.14]],
    axe: (v) => [0, -0.06 - v * 1.02, 0],
    plis: [4, 0.045, 1.1],
  });
  s.dur.ajoute(coupon(corps, { nu: 40, nv: 24 }), JAUNE);
  s.dur.ajoute(forme.sphere(0.13, 16), JAUNE, { y: -0.1, z: 0.04, sy: 0.85, sz: 0.75 });
  s.fin.ajoute(forme.sphere(0.085, 12), '#a8781c', { y: -0.1, z: 0.1, sz: 0.5 });
  for (const c of [-1, 1]) {
    const m = fourreau({
      l: [[0, 0.04], [0.15, 0.085], [1, 0.078]],
      p: [[0, 0.05], [0.15, 0.085], [1, 0.07]],
      axe: (v) => [c * (0.22 + 0.1 * v), -0.24 - v * 0.56, 0.01 + 0.03 * v],
      plis: [3, 0.05, c],
    });
    s.dur.ajoute(coupon(m, { nu: 18, nv: 14 }), JAUNE);
    s.dur.ajoute(coupon(corps, { u: [0.5 + c * 0.13 - 0.055, 0.5 + c * 0.13 + 0.055], v: [0.64, 0.7], nu: 8, nv: 2, d: 0.012 }), '#c98f1f');
  }
  s.fin.ajoute(coupon(corps, { u: [0.475, 0.525], v: [0.2, 1], nu: 2, nv: 18, d: 0.006 }), '#ffe08a');
  for (let i = 0; i < 4; i++) {
    const [x, y, z] = corps(0.5, 0.28 + i * 0.18, 0.016);
    s.fin.ajoute(forme.sphere(0.022, 8), MARINE[0], { x, y, z, sz: 0.5 });
  }
}

/** Le portemanteau : à gauche, tout ce que Lazare met contre l'eau ; à droite, le pull et la mue de Joseph. 2,3 de long. */
export function portemanteau(s: Site) {
  s.dur.ajoute(forme.boite(2.3, 0.17, 0.08, 0.03), BOIS_CLAIR, { z: 0.05 });
  for (const x of [-0.84, -0.42, -0.16, 0.38, 0.88]) {
    s.dur.ajoute(forme.cylindre(0.022, 0.022, 0.2, 8), LAITON, { x, z: 0.14, rx: Math.PI / 2 });
    s.dur.ajoute(forme.sphere(0.036, 10), LAITON, { x, z: 0.24 });
  }
  cire(tourne(s, { x: -0.84, z: 0.22, s: 1.12 }));
  parapluie(tourne(s, { x: -0.38, z: 0.22, ry: -0.2, s: 1.05 }), ['#2f4778', '#4f6ea8'], BOIS, LAITON);
  parapluie(tourne(s, { x: -0.12, z: 0.22, ry: 0.3, s: 0.96 }), ['#c98f1f', '#f2c14b'], BOIS, LAITON);
  pullSansManches(tourne(s, { x: 0.38, z: 0.2, s: 1.1 }));
  mue(tourne(s, { x: 0.88, z: 0.2, s: 1.15 }));
  // Ses bottes, et un gilet de sauvetage de secours
  for (const [x, ry] of [[-0.96, 0.1], [-0.72, -0.2]]) {
    const b = tourne(s, { x, y: -2.55, z: 0.34, ry });
    b.dur.ajoute(forme.cylindre(0.1, 0.09, 0.42, 14), MARINE, { y: 0.24 });
    b.dur.ajoute(forme.sphere(0.115, 12), MARINE, { y: 0.085, z: 0.07, sy: 0.72, sz: 1.35 });
    b.dur.ajoute(forme.cylindre(0.108, 0.108, 0.05, 14), CREME, { y: 0.44 });
    b.fin.ajoute(forme.cylindre(0.085, 0.085, 0.01, 14), '#1b2440', { y: 0.467 });
  }
}

// ------------------------------------------------------------------ l'aquarium
/** Grand aquarium sur son meuble. Origine au pied du mur. Les poissons nagent à part. */
export const AQUARIUM = { l: 1.34, h: 0.84, p: 0.56, y: 0.86, z: 0.42 };
export function aquarium(s: Site): THREE.Mesh {
  const { l, h, p, y, z } = AQUARIUM;
  s.dur.ajoute(forme.boite(l + 0.14, 0.74, p + 0.1, 0.05), MARINE, { y: 0.4, z });
  s.dur.ajoute(forme.boite(l + 0.22, 0.08, p + 0.16, 0.03), BOIS_CLAIR, { y: 0.81, z });
  for (const c of [-1, 1]) {
    s.fin.ajoute(forme.boite(l / 2 - 0.06, 0.56, 0.04, 0.03), MARINE[1], { x: c * (l / 4 + 0.02), y: 0.4, z: z + p / 2 + 0.05 });
    s.fin.ajoute(forme.sphere(0.035, 8), LAITON, { x: c * 0.09, y: 0.44, z: z + p / 2 + 0.09 });
  }
  const a = tourne(s, { y, z });
  // Le fond de la cuve, lumineux : c'est la plus belle chose du bateau
  a.ampoule.ajoute(forme.plan(l, h), ['#2f9fb5', '#a8ecec'], { y: h / 2, z: -p / 2 + 0.02 });
  for (const c of [-1, 1]) a.ampoule.ajoute(forme.plan(p, h), ['#2b93aa', '#8fe0e2'], { x: c * (l / 2 - 0.01), y: h / 2, ry: -c * (Math.PI / 2) });
  a.dur.ajoute(forme.boite(l - 0.02, 0.1, p - 0.04, 0.03), ['#dfc07c', '#f6e3b0'], { y: 0.05 });
  for (let i = 0; i < 4; i++) a.dur.ajoute(forme.boite(0.05, h, 0.05, 0.015, 1), LAITON, { x: (i % 2 ? 1 : -1) * (l / 2), y: h / 2, z: (i < 2 ? 1 : -1) * (p / 2) });
  for (const yy of [0.01, h]) for (const c of [-1, 1]) {
    a.dur.ajoute(forme.boite(l + 0.06, 0.05, 0.05, 0.015, 1), LAITON, { y: yy, z: c * (p / 2) });
    a.dur.ajoute(forme.boite(0.05, 0.05, p, 0.015, 1), LAITON, { x: c * (l / 2), y: yy });
  }
  // Algues, corail, et une amphore pour la sieste
  const r = hasard(12);
  for (const [x, hh, t] of [[-0.56, 0.52, '#4f9c58'], [-0.47, 0.36, '#7cc46a'], [-0.38, 0.44, '#5fae58'], [0.52, 0.58, '#4f9c58'], [0.43, 0.34, '#7cc46a']] as const) {
    const [k, zz] = [r() * 6, -0.14 + r() * 0.16];
    a.fin.ajoute(tube(Array.from({ length: 6 }, (_, i): P3 => [x + Math.sin(i * 1.3 + k) * 0.035, 0.08 + (hh * i) / 5, zz]), 0.022, 16), t, {});
  }
  for (const [x, hh, rz] of [[0.2, 0.2, 0.5], [0.24, 0.26, 0], [0.29, 0.19, -0.5]]) a.fin.ajoute(forme.cylindre(0.022, 0.032, hh, 8), '#e2675a', { x, y: 0.1 + hh / 2, z: 0.02, rz });
  const am = tourne(a, { x: -0.1, y: 0.17, z: 0.06, rz: 1.35, ry: 0.4 });
  am.fin.ajoute(forme.sphere(0.1, 14), '#c9744a', { sy: 1.35 });
  am.fin.ajoute(forme.cylindre(0.045, 0.06, 0.1, 12), '#d98a5c', { y: 0.15 });
  for (let i = 0; i < 9; i++) a.fin.ajoute(forme.sphere(0.035, 8), ['#b9a58a', '#8fa3a8', '#e6d5b5'][i % 3], { x: -0.6 + r() * 1.2, y: 0.11, z: 0.1 + r() * 0.12, sy: 0.6 });
  // Une lampe au-dessus
  s.dur.ajoute(forme.boite(l * 0.72, 0.09, 0.2, 0.03), MARINE, { y: y + h + 0.1, z: z - 0.06 });
  s.ampoule.ajoute(forme.boite(l * 0.66, 0.03, 0.14, 0.01, 1), '#fff6da', { y: y + h + 0.05, z: z - 0.06 });
  // La vitre et l'eau, devant
  const verre = new THREE.Mesh(new THREE.PlaneGeometry(l, h - 0.02), courber(new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false,
    map: toile(128, 80, (c) => {
      c.fillStyle = 'rgba(120,214,224,.2)';
      c.fillRect(0, 7, 128, 73);
      c.fillStyle = 'rgba(255,255,255,.75)';
      c.fillRect(0, 6, 128, 2);
      c.fillStyle = 'rgba(255,255,255,.3)';
      for (const [x, e] of [[74, 15], [96, 5]]) {
        c.beginPath();
        c.moveTo(x, 8);
        c.lineTo(x + e, 8);
        c.lineTo(x + e - 30, 80);
        c.lineTo(x - 30, 80);
        c.fill();
      }
    }, 1, 1),
  })));
  verre.frustumCulled = false;
  verre.renderOrder = 2;
  s.pose(verre, 0, y + h / 2, z + p / 2);
  return verre;
}

/** Un poisson d'aquarium, le nez vers +x. Le même que celui qu'on voit du quai. */
export function poisson(l: Lot, ton: string, raie: string) {
  l.ajoute(forme.sphere(0.085, 14), ton, { sx: 1.3, sy: 0.95, sz: 0.5 });
  l.ajoute(forme.boite(0.03, 0.13, 0.082, 0.012, 1), raie, { x: 0.005 });
  l.ajoute(forme.pignon(0.13, 0.1, 0.02), ton, { x: -0.19, rz: -Math.PI / 2 });
  l.ajoute(forme.pignon(0.1, 0.05, 0.015), raie, { x: -0.01, y: 0.07 });
  for (const c of [-1, 1]) {
    l.ajoute(forme.sphere(0.02, 8), '#ffffff', { x: 0.065, y: 0.018, z: c * 0.033, sz: 0.5 });
    l.ajoute(forme.sphere(0.012, 6), '#2b1d17', { x: 0.072, y: 0.018, z: c * 0.041, sz: 0.5 });
  }
}

// ------------------------------------------------------------------ la cuisine
/** La tasse de chacun : une ancre et une anse pour Lazare, une paille pour Joseph. */
export function tasse(s: Site, p: Pose, a: 'lazare' | 'joseph') {
  const t = tourne(s, p);
  const l = a === 'lazare';
  t.dur.ajoute(forme.cylindre(0.072, 0.06, 0.14, 16), l ? MARINE : ROUGE, { y: 0.07 });
  t.fin.ajoute(forme.cylindre(0.06, 0.06, 0.008, 16), l ? '#4a2c1c' : '#fff0d2', { y: 0.138 });
  if (l) {
    t.dur.ajoute(forme.tore(0.042, 0.013, 14), MARINE[1], { x: 0.085, y: 0.07 });
    t.fin.ajoute(forme.boite(0.012, 0.06, 0.01, 0.004, 1), LAITON, { y: 0.07, z: 0.068 });
    t.fin.ajoute(forme.tore(0.024, 0.006, 10, Math.PI), LAITON, { y: 0.058, z: 0.068, rz: Math.PI });
  } else {
    t.dur.ajoute(tube([[0.02, 0.1, 0], [0.03, 0.24, 0], [0.045, 0.28, 0.01], [0.1, 0.31, 0.02]], 0.011, 14), CREME);
    for (const y of [0.17, 0.21, 0.25]) t.fin.ajoute(forme.cylindre(0.0125, 0.0125, 0.016, 8), '#4aa79c', { x: 0.027, y });
  }
}

/** Un sandwich en triangle, croûte retirée. */
export function sandwich(s: Site, p: Pose) {
  const g = tourne(s, p);
  for (const [y, t] of [[0.02, '#f3dcae'], [0.047, '#7cc46a'], [0.064, '#f2b53a'], [0.092, '#f3dcae']] as const)
    g.dur.ajoute(forme.pignon(0.24, 0.14, t === '#f3dcae' ? 0.034 : 0.016), t, { y, z: 0.05, rx: -Math.PI / 2 });
}

/** Le plan de travail : réchaud, évier, vaisselle par deux. Origine au pied du mur, 2,2 de long. */
export function cuisine(s: Site) {
  const l = 2.2;
  s.dur.ajoute(forme.boite(l, 0.82, 0.62, 0.05), ['#4f8a86', '#6fada6'], { y: 0.43, z: 0.34 });
  s.dur.ajoute(forme.boite(l + 0.1, 0.09, 0.72, 0.03), BOIS_CLAIR, { y: 0.88, z: 0.37 });
  for (let i = 0; i < 4; i++) {
    const x = -l / 2 + (i + 0.5) * (l / 4);
    s.fin.ajoute(forme.boite(l / 4 - 0.09, i === 1 ? 0.3 : 0.62, 0.04, 0.03), '#8cc2ba', { x, y: i === 1 ? 0.24 : 0.43, z: 0.655 });
    if (i !== 1) s.fin.ajoute(forme.sphere(0.03, 8), LAITON, { x: x + (i % 2 ? -0.17 : 0.17), y: 0.56, z: 0.69 });
  }
  // Le réchaud, sa barre anti-roulis et la bouilloire
  const r = tourne(s, { x: -0.64, y: 0.93, z: 0.38 });
  r.dur.ajoute(forme.boite(0.74, 0.1, 0.5, 0.03), NOIR, { y: 0.05 });
  for (const c of [-1, 1]) {
    r.fin.ajoute(forme.tore(0.11, 0.016, 18), '#77808f', { x: c * 0.18, y: 0.11, rx: Math.PI / 2 });
    r.fin.ajoute(forme.cylindre(0.035, 0.035, 0.03, 12), LAITON, { x: c * 0.18, y: 0.05, z: 0.255, rx: Math.PI / 2 });
  }
  r.dur.ajoute(forme.cylindre(0.014, 0.014, 0.76, 8), LAITON, { y: 0.19, z: 0.25, rz: Math.PI / 2 });
  for (const c of [-1, 1]) r.dur.ajoute(forme.cylindre(0.014, 0.014, 0.12, 8), LAITON, { x: c * 0.37, y: 0.13, z: 0.25 });
  const b = tourne(r, { x: -0.18, y: 0.12 });
  b.dur.ajoute(forme.sphere(0.155, 18), ROUGE, { y: 0.12, sy: 0.82 });
  b.dur.ajoute(forme.cylindre(0.025, 0.04, 0.17, 8), ROUGE[1], { x: 0.15, y: 0.16, rz: -0.8 });
  b.dur.ajoute(forme.tore(0.11, 0.016, 16, Math.PI), NOIR, { y: 0.2 });
  b.dur.ajoute(forme.sphere(0.028, 8), LAITON, { y: 0.255 });
  const c = tourne(r, { x: 0.19, y: 0.12 });
  c.dur.ajoute(forme.cylindre(0.14, 0.13, 0.17, 20), METAL, { y: 0.085 });
  c.fin.ajoute(forme.cylindre(0.125, 0.125, 0.01, 20), '#e88a4a', { y: 0.168 });
  for (const [x, z, t] of [[0.03, 0.04, '#f2b53a'], [-0.05, -0.02, '#7cc46a'], [0.05, -0.05, '#f2b53a']] as const) c.fin.ajoute(forme.sphere(0.025, 8), t, { x, y: 0.172, z, sy: 0.5 });
  c.dur.ajoute(forme.cylindre(0.012, 0.012, 0.3, 6), BOIS_CLAIR, { x: 0.05, y: 0.27, rz: -0.45 });
  // L'évier : deux assiettes qui sèchent
  s.dur.ajoute(forme.boite(0.58, 0.05, 0.44, 0.02), METAL, { x: 0.06, y: 0.925, z: 0.38 });
  s.fin.ajoute(forme.boite(0.46, 0.02, 0.32, 0.01, 1), '#6f7c90', { x: 0.06, y: 0.945, z: 0.4 });
  s.dur.ajoute(tube([[0.06, 0.94, 0.16], [0.06, 1.2, 0.16], [0.06, 1.25, 0.26], [0.06, 1.16, 0.33]], 0.024), LAITON);
  for (const [x, t] of [[0.5, MARINE[1]], [0.6, ROUGE[1]]] as const) {
    s.dur.ajoute(forme.cylindre(0.155, 0.155, 0.025, 24), '#fffdf6', { x, y: 1.08, z: 0.34, rz: Math.PI / 2 + 0.12 });
    s.fin.ajoute(forme.tore(0.13, 0.01, 24), t, { x: x - 0.016, y: 1.08, z: 0.34, ry: Math.PI / 2, rx: 0 });
  }
  for (let i = 0; i < 4; i++) s.fin.ajoute(forme.cylindre(0.01, 0.01, 0.16, 6), METAL, { x: 0.44 + i * 0.09, y: 1.0, z: 0.34 });
  // Les sandwichs sous cloche, fermée à clé : Lazare connaît les mouettes
  const k = tourne(s, { x: 0.88, y: 0.93, z: 0.36 });
  k.dur.ajoute(forme.cylindre(0.2, 0.2, 0.035, 26), BOIS, { y: 0.02 });
  sandwich(k, { x: -0.05, y: 0.04, z: 0.02, ry: 0.5 });
  sandwich(k, { x: 0.05, y: 0.045, z: -0.02, ry: 2.6 });
  k.fin.ajoute(forme.tore(0.19, 0.012, 28), LAITON, { y: 0.045, rx: Math.PI / 2 });
  k.dur.ajoute(forme.boite(0.07, 0.065, 0.035, 0.012, 1), LAITON, { y: 0.02, z: 0.215 });
  k.dur.ajoute(forme.tore(0.022, 0.008, 10, Math.PI), METAL, { y: 0.052, z: 0.215 });
  const cloche = new THREE.Mesh(new THREE.SphereGeometry(0.19, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1), courber(new THREE.MeshLambertMaterial({ color: '#dff4f8', transparent: true, opacity: 0.34, depthWrite: false })));
  cloche.frustumCulled = false;
  cloche.renderOrder = 2;
  k.dur.ajoute(forme.sphere(0.032, 10), LAITON, { y: 0.28 });
  s.pose(cloche, 0.88, 0.975, 0.36);
}

/** L'étagère de cuisine : bocaux, et les deux tasses de rechange pendues dessous. Origine contre le mur, 1,5 de long. */
export function etagereCuisine(s: Site) {
  s.dur.ajoute(forme.boite(1.5, 0.06, 0.3, 0.02), BOIS_CLAIR, { z: 0.17 });
  s.dur.ajoute(forme.cylindre(0.014, 0.014, 1.5, 8), LAITON, { y: 0.12, z: 0.3, rz: Math.PI / 2 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.05, 0.2, 0.28, 0.02), BOIS, { x: c * 0.72, y: 0.06, z: 0.16 });
  for (const [x, h, t, b] of [[-0.56, 0.24, '#f2d9a0', '#4aa79c'], [-0.34, 0.3, '#c98a5a', ROUGE[1]], [-0.12, 0.2, '#fff0d2', LAITON], [0.12, 0.28, '#8fb56a', '#4f6ea8'], [0.36, 0.22, '#e88a4a', CREME], [0.57, 0.3, '#f2c14b', '#2f6f68']] as const) {
    s.dur.ajoute(forme.cylindre(0.085, 0.085, h, 16), t, { x, y: 0.03 + h / 2, z: 0.16 });
    s.dur.ajoute(forme.cylindre(0.09, 0.09, 0.05, 16), b, { x, y: 0.05 + h, z: 0.16 });
    s.fin.ajoute(forme.boite(0.1, 0.08, 0.02, 0.01, 1), CREME, { x, y: 0.03 + h * 0.5, z: 0.24 });
  }
}

/** Le tour de corvées : le médaillon de chacun, et des étoiles. Lazare fait la vaisselle, Joseph ne touche pas au balai. */
export function corvees(s: Site, p: Pose) {
  tableau(s, p, 0.66, 0.84, toile(330, 420, (c) => {
    c.fillStyle = '#3d4f4a';
    c.fillRect(0, 0, 330, 420);
    c.strokeStyle = 'rgba(255,246,226,.55)';
    c.lineWidth = 4;
    c.beginPath();
    for (const y of [108, 184, 260, 336]) {
      c.moveTo(14, y);
      c.lineTo(316, y);
    }
    for (const x of [118, 218]) {
      c.moveTo(x, 20);
      c.lineTo(x, 404);
    }
    c.stroke();
    tetes.lazare(c, 168, 66, 0.98);
    tetes.joseph(c, 268, 62, 0.98);
    // Assiette, balai, goutte, poisson
    c.strokeStyle = CREME;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(66, 146, 24, 0, 7);
    c.moveTo(80, 146);
    c.arc(66, 146, 13, 0, 7);
    c.stroke();
    trait(c, CREME, 6, [[84, 196], [58, 232]]);
    for (const d of [-14, -4, 6]) trait(c, '#f2c14b', 7, [[58 + d * 0.4, 232], [46 + d, 250]]);
    c.fillStyle = '#8fd3e6';
    c.beginPath();
    c.moveTo(66, 272);
    c.quadraticCurveTo(96, 312, 66, 322);
    c.quadraticCurveTo(36, 312, 66, 272);
    c.fill();
    poissonDessin(c, '#f08a3c', 72, 372, 1.1);
    const etoile = (x: number, y: number, ton: string) => {
      c.fillStyle = ton;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 9 : 20;
        c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      c.fill();
    };
    for (const [col, lig] of [[0, 0], [0, 1], [1, 2], [0, 3], [1, 3]]) etoile(168 + col * 100, 146 + lig * 76, col ? '#f0786e' : '#f2c14b');
  }, 1, 1), BOIS_CLAIR);
}

/** La photo des deux amis : Lazare ne sourit pas, c'est donc une très bonne photo. */
export function photoAmis(s: Site, p: Pose) {
  tableau(s, p, 0.7, 0.52, toile(350, 260, (c) => {
    c.fillStyle = '#bfe6f4';
    c.fillRect(0, 0, 350, 260);
    rond(c, '#ffe08a', 300, 48, 26);
    vague(c, '#4fb0cf', 150, 6, 40, 0, 350, 260);
    // Le caban et le pull
    c.fillStyle = '#3d5684';
    c.beginPath();
    c.roundRect(62, 190, 120, 90, 34);
    c.fill();
    c.fillStyle = CREME;
    c.fillRect(104, 190, 36, 70);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#2f4a73';
      c.fillRect(104, 198 + i * 14, 36, 6);
    }
    c.fillStyle = CREME;
    c.beginPath();
    c.roundRect(192, 192, 92, 90, 32);
    c.fill();
    c.fillStyle = '#c99f52';
    c.fillRect(192, 208, 24, 60);
    c.fillRect(260, 208, 24, 60);
    tetes.lazare(c, 122, 142, 1.75);
    tetes.joseph(c, 240, 150, 1.6);
  }, 1, 1), LAITON);
}

// ------------------------------------------------------------------ la table
/** La table du carré, à rebord : deux couverts, et une partie de cartes. Joseph a un porte-cartes. Origine au sol, au centre. */
export function tableCarre(s: Site) {
  s.dur.ajoute(forme.cylindre(0.1, 0.14, 0.52, 14), BOIS, { y: 0.28 });
  s.dur.ajoute(forme.cylindre(0.3, 0.34, 0.06, 20), BOIS, { y: 0.03 });
  s.dur.ajoute(forme.boite(1.5, 0.08, 0.98, 0.035), BOIS_CLAIR, { y: 0.57 });
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(1.54, 0.07, 0.05, 0.02, 1), BOIS, { y: 0.62, z: c * 0.48 });
    s.dur.ajoute(forme.boite(0.05, 0.07, 0.98, 0.02, 1), BOIS, { x: c * 0.75, y: 0.62 });
  }
  const t = tourne(s, { y: 0.61 });
  // Côté Lazare : café noir et sandwich entamé
  t.dur.ajoute(forme.cylindre(0.15, 0.12, 0.025, 22), '#fffdf6', { x: -0.5, y: 0.015, z: 0.18 });
  t.fin.ajoute(forme.tore(0.13, 0.008, 22), MARINE[1], { x: -0.5, y: 0.03, z: 0.18, rx: Math.PI / 2 });
  sandwich(t, { x: -0.5, y: 0.03, z: 0.19, ry: 0.8 });
  tasse(t, { x: -0.54, z: -0.2, ry: 0.6 }, 'lazare');
  // Côté Joseph : du lait chaud à la paille
  t.dur.ajoute(forme.cylindre(0.15, 0.12, 0.025, 22), '#fffdf6', { x: 0.5, y: 0.015, z: 0.2 });
  t.fin.ajoute(forme.tore(0.13, 0.008, 22), ROUGE[1], { x: 0.5, y: 0.03, z: 0.2, rx: Math.PI / 2 });
  for (const [x, z] of [[0.46, 0.17], [0.55, 0.19], [0.5, 0.26]]) t.dur.ajoute(forme.cylindre(0.05, 0.05, 0.02, 14), '#d9a05c', { x, y: 0.04, z });
  tasse(t, { x: 0.52, z: -0.22, ry: 2.9 }, 'joseph');
  // La partie en cours
  const carte = (p: Pose, dos: string | null, signe = ROUGE[1]) => {
    const c = tourne(t, p);
    c.fin.ajoute(forme.boite(0.1, 0.006, 0.15, 0.002, 1), dos ?? '#fffdf6', {});
    c.fin.ajoute(forme.sphere(0.022, 8), dos ? CREME : signe, { y: 0.003, sy: 0.15 });
  };
  for (let i = 0; i < 5; i++) carte({ x: 0.02, y: 0.006 + i * 0.006, z: -0.22, ry: 0.1 + i * 0.03 }, MARINE[1]);
  for (const [i, [x, z, ry]] of ([[-0.08, 0.06, 0.4], [0.04, 0.02, -0.3], [0.1, 0.13, 0.9]] as P3[]).entries()) carte({ x, y: 0.006 + i * 0.006, z, ry }, null, i % 2 ? NOIR : ROUGE[1]);
  t.dur.ajoute(forme.boite(0.06, 0.05, 0.38, 0.015, 1), BOIS, { x: 0.3, y: 0.03, z: -0.02 });
  for (let i = 0; i < 4; i++) carte({ x: 0.3, y: 0.1, z: -0.14 + i * 0.08, rz: Math.PI / 2 - 0.2, rx: 0 }, ROUGE[0]);
  for (let i = 0; i < 4; i++) carte({ x: -0.28, y: 0.006 + i * 0.004, z: -0.1 + i * 0.05, ry: -0.5 + i * 0.28 }, MARINE[1]);
}

/** Le fauteuil du capitaine, à barreaux. Face vers +z. Assise à 0,36. */
export function fauteuilCapitaine(s: Site) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) s.dur.ajoute(forme.cylindre(0.032, 0.04, 0.3, 10), BOIS, { x: a * 0.24, y: 0.15, z: b * 0.2, rz: a * 0.1, rx: -b * 0.1 });
  s.dur.ajoute(forme.boite(0.66, 0.07, 0.58, 0.03), BOIS_CLAIR, { y: 0.305 });
  s.dur.ajoute(forme.boite(0.54, 0.06, 0.46, 0.028), MARINE, { y: 0.35, z: 0.02 });
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    s.dur.ajoute(forme.cylindre(0.018, 0.018, 0.36, 8), BOIS, { x: Math.cos(a) * 0.3, y: 0.5, z: Math.sin(a) * 0.25 + 0.02 });
  }
  s.dur.ajoute(forme.tore(0.31, 0.04, 24, Math.PI), BOIS_CLAIR, { y: 0.69, z: 0.02, rx: -Math.PI / 2, sy: 0.84 });
}

/** Le siège de Joseph : trois boudins empilés, creusés au milieu. On s'y love. */
export function siegeLove(s: Site) {
  for (const [y, r, t] of [[0.09, 0.32, ROUGE], [0.22, 0.31, [CREME, CREME]], [0.33, 0.29, ROUGE]] as const) s.dur.ajoute(forme.tore(r, 0.092, 30), t as Couleur, { y, rx: Math.PI / 2, sz: 0.85 });
  s.dur.ajoute(forme.cylindre(0.28, 0.3, 0.3, 22), KAKI, { y: 0.18 });
  s.fin.ajoute(forme.sphere(0.24, 18), '#dbb56b', { y: 0.33, sy: 0.16 });
}

// ------------------------------------------------------------------ le poste de barre
/** La barre à roue, face au large. Origine au sol. */
export function barreRoue(s: Site) {
  s.dur.ajoute(forme.boite(0.3, 0.86, 0.26, 0.05), BOIS, { y: 0.47 });
  s.dur.ajoute(forme.boite(0.46, 0.08, 0.4, 0.03), BOIS, { y: 0.04 });
  s.dur.ajoute(forme.boite(0.36, 0.06, 0.32, 0.02), LAITON, { y: 0.91 });
  const r = tourne(s, { y: 1.06, z: 0.2 });
  r.dur.ajoute(forme.tore(0.42, 0.042, 34), BOIS_CLAIR);
  r.fin.ajoute(forme.tore(0.42, 0.014, 34), LAITON, { z: 0.038 });
  r.dur.ajoute(forme.cylindre(0.1, 0.1, 0.12, 20), LAITON, { rx: Math.PI / 2 });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.16;
    r.dur.ajoute(forme.cylindre(0.022, 0.022, 0.36, 8), BOIS_CLAIR, { x: Math.cos(a) * 0.24, y: Math.sin(a) * 0.24, rz: a + Math.PI / 2 });
    r.dur.ajoute(forme.cylindre(0.03, 0.022, 0.16, 10), BOIS, { x: Math.cos(a) * 0.53, y: Math.sin(a) * 0.53, rz: a - Math.PI / 2 });
  }
}

/** Le tableau de bord : compas, baromètre, transmetteur d'ordres, et la longue-vue de rechange. Contre le mur, 1,7 de long. */
export function pupitre(s: Site) {
  s.dur.ajoute(forme.boite(1.7, 0.86, 0.46, 0.05), BOIS, { y: 0.45, z: 0.26 });
  s.dur.ajoute(forme.boite(1.8, 0.08, 0.6, 0.03), BOIS_CLAIR, { y: 0.92, z: 0.3 });
  for (const c of [-1, 1]) s.fin.ajoute(forme.boite(0.72, 0.6, 0.04, 0.03), '#a9744a', { x: c * 0.4, y: 0.45, z: 0.49 });
  // Transmetteur d'ordres : Lazare le laisse sur « stop »
  const t = tourne(s, { x: -0.6, y: 0.96, z: 0.3 });
  t.dur.ajoute(forme.cylindre(0.05, 0.08, 0.2, 14), LAITON, { y: 0.1 });
  t.dur.ajoute(forme.cylindre(0.18, 0.18, 0.1, 26), LAITON, { y: 0.34, rx: Math.PI / 2 });
  t.fin.ajoute(forme.cylindre(0.145, 0.145, 0.01, 26), CREME, { y: 0.34, z: 0.052, rx: Math.PI / 2 });
  for (const [a, c] of [[0.3, '#58a06a'], [0.95, '#8cc28a'], [1.57, ROUGE[1]], [2.2, '#f2c14b'], [2.84, '#e88a4a']] as const) t.fin.ajoute(forme.cylindre(0.03, 0.03, 0.012, 10), c, { x: Math.cos(a) * 0.1, y: 0.34 + Math.sin(a) * 0.1, z: 0.055, rx: Math.PI / 2 });
  t.dur.ajoute(forme.boite(0.03, 0.26, 0.04, 0.012, 1), ROUGE[1], { y: 0.45, z: 0.075 });
  t.dur.ajoute(forme.sphere(0.035, 10), NOIR, { y: 0.59, z: 0.075 });
  // Compas sous son dôme
  const k = tourne(s, { x: 0.66, y: 0.96, z: 0.3 });
  k.dur.ajoute(forme.cylindre(0.15, 0.17, 0.12, 24), MARINE, { y: 0.06 });
  k.fin.ajoute(forme.cylindre(0.13, 0.13, 0.01, 24), CREME, { y: 0.125 });
  for (const c of [-1, 1]) k.fin.ajoute(forme.pignon(0.04, 0.11, 0.01), c > 0 ? ROUGE[1] : MARINE[0], { y: 0.135, rx: -Math.PI / 2 * c, ry: 0, rz: 0.5 });
  k.dur.ajoute(forme.tore(0.14, 0.016, 24), LAITON, { y: 0.13, rx: Math.PI / 2 });
}

/** La carte de l'archipel, sur une table inclinée. Chaque route fait un long détour pour éviter l'eau profonde. Origine au sol, face vers +z. */
export function tableCartes(s: Site) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) s.dur.ajoute(forme.cylindre(0.035, 0.035, b > 0 ? 0.68 : 0.84, 10), BOIS, { x: a * 0.72, y: b > 0 ? 0.34 : 0.42, z: 0.45 + b * 0.32 });
  const p = { y: 0.79, z: 0.45, rx: 0.2 };
  tourne(s, p).dur.ajoute(forme.boite(1.64, 0.07, 0.9, 0.03), BOIS_CLAIR, {});
  tourne(s, p).dur.ajoute(forme.boite(1.64, 0.07, 0.05, 0.02, 1), BOIS, { y: 0.05, z: 0.43 });
  const map = toile(512, 288, (c) => {
    c.fillStyle = '#f0e2bd';
    c.fillRect(0, 0, 512, 288);
    c.fillStyle = '#bfe0dd';
    c.beginPath();
    c.roundRect(16, 16, 480, 256, 10);
    c.fill();
    c.strokeStyle = 'rgba(47,71,120,.2)';
    c.lineWidth = 2;
    for (let i = 1; i < 8; i++) {
      c.beginPath();
      c.moveTo(16 + i * 60, 16);
      c.lineTo(16 + i * 60, 272);
      c.stroke();
    }
    const iles: [number, number, number][] = [[92, 92, 30], [214, 66, 22], [330, 110, 34], [438, 70, 24], [148, 206, 28], [286, 218, 24], [420, 204, 32]];
    for (const [x, y, r] of iles) {
      rond(c, '#f6e3b0', x, y, r * 1.3, r);
      rond(c, '#8cc07a', x - 2, y - 2, r, r * 0.72);
    }
    c.setLineDash([9, 8]);
    c.strokeStyle = '#d9483f';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(92, 92);
    c.bezierCurveTo(130, 20, 180, 30, 214, 66);
    c.bezierCurveTo(250, 130, 200, 170, 148, 206);
    c.bezierCurveTo(190, 262, 250, 262, 286, 218);
    c.bezierCurveTo(300, 160, 270, 130, 330, 110);
    c.stroke();
    c.setLineDash([]);
    // Là, c'est trop mouillé
    for (const [x, y] of [[262, 30], [376, 160], [70, 160]]) for (const k of [-1, 1]) trait(c, '#2f4778', 5, [[x - 10, y - 10 * k], [x + 10, y + 10 * k]]);
    poissonDessin(c, '#4f8fb8', 226, 148, 0.7);
    poissonDessin(c, '#e88a4a', 366, 252, 0.6);
  }, 1, 1);
  const g = new THREE.PlaneGeometry(1.34, 0.75).rotateX(-Math.PI / 2).translate(0, 0.04, -0.02).applyMatrix4(matrice(p));
  const m = new THREE.Mesh(g, courber(new THREE.MeshLambertMaterial({ map }), { trou: true }));
  m.frustumCulled = false;
  m.receiveShadow = true;
  s.pose(m, 0, 0, 0);
  const t = tourne(s, p);
  // Compas à pointes, loupe, et une tasse qui a laissé un rond
  for (const c of [-1, 1]) t.dur.ajoute(forme.cylindre(0.011, 0.005, 0.26, 6), LAITON, { x: -0.3 + c * 0.05, y: 0.055, z: 0.12, rx: Math.PI / 2, rz: c * 0.35 });
  t.dur.ajoute(forme.sphere(0.022, 8), LAITON, { x: -0.3, y: 0.06, z: 0.0 });
  t.dur.ajoute(forme.tore(0.085, 0.014, 20), LAITON, { x: 0.36, y: 0.055, z: 0.14, rx: Math.PI / 2 });
  t.dur.ajoute(forme.cylindre(0.014, 0.018, 0.17, 8), BOIS, { x: 0.47, y: 0.055, z: 0.24, rx: Math.PI / 2, rz: -0.75 });
}

/** Un tonneau de cartes roulées. */
export function cartesRoulees(s: Site) {
  s.dur.ajoute(forme.cylindre(0.22, 0.2, 0.5, 18), BOIS_CLAIR, { y: 0.25 });
  for (const y of [0.1, 0.4]) s.dur.ajoute(forme.tore(0.222, 0.018, 24), METAL, { y, rx: Math.PI / 2 });
  s.fin.ajoute(forme.cylindre(0.19, 0.19, 0.01, 18), '#4a3222', { y: 0.5 });
  for (const [x, z, h, rx, rz] of [[-0.08, 0.04, 0.9, 0.06, 0.16], [0.07, 0.06, 0.8, 0.14, -0.14], [0, -0.08, 1.02, -0.1, 0.03], [0.1, -0.05, 0.74, -0.05, -0.22]]) {
    s.dur.ajoute(forme.cylindre(0.042, 0.042, h, 12), '#f0e2bd', { x, y: h / 2 + 0.06, z, rx, rz });
    s.fin.ajoute(forme.cylindre(0.045, 0.045, 0.04, 12), ROUGE[1], { x: x - rz * 0.2, y: h * 0.72, z: z + rx * 0.2, rx, rz });
  }
}

// ------------------------------------------------------------------ le coin télé
/** La scène que Lazare se repasse : la tempête. Un seul petit canvas, redessiné huit fois par seconde. */
export function filmTempete(l: number, h: number): { mesh: THREE.Mesh; maj: (t: number) => void } {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = Math.round((128 * h) / l);
  const H = cv.height;
  const c = cv.getContext('2d')!;
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  let der = -1;
  const maj = (t: number) => {
    const k = Math.floor(t * 8);
    if (k === der) return;
    der = k;
    const u = k / 8;
    const eclair = k % 37 < 2;
    c.fillStyle = eclair ? '#8fa0c8' : '#2c3658';
    c.fillRect(0, 0, 128, H);
    if (eclair) trait(c, '#fff7c8', 3, [[92, 0], [84, 18], [94, 20], [82, 42]]);
    vague(c, '#47708f', H * 0.62, 14, 62, u * 1.1, 128, H);
    c.save();
    c.translate(60, H * 0.56 + Math.sin(u * 1.9) * 8);
    c.rotate(Math.sin(u * 1.9 + 1) * 0.34);
    c.fillStyle = '#e2675a';
    c.beginPath();
    c.moveTo(-22, 0);
    c.lineTo(24, 0);
    c.lineTo(15, 12);
    c.lineTo(-16, 12);
    c.fill();
    c.fillStyle = CREME;
    c.fillRect(-9, -13, 15, 13);
    trait(c, CREME, 2, [[12, 0], [12, -27]]);
    c.restore();
    vague(c, '#335a78', H * 0.78, 12, 48, -u * 1.5, 128, H);
    c.strokeStyle = 'rgba(220,235,255,.5)';
    c.lineWidth = 1.4;
    c.beginPath();
    for (let i = 0; i < 24; i++) {
      const x = (i * 37 + k * 11) % 140;
      const y = (i * 23 + k * 17) % H;
      c.moveTo(x, y);
      c.lineTo(x - 4, y + 9);
    }
    c.stroke();
    map.needsUpdate = true;
  };
  maj(0);
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(l, h), courber(new THREE.MeshBasicMaterial({ map }))), maj };
}
