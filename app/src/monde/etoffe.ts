/**
 * Le tissu du décor : draps, couvertures, vêtements accrochés. Une boîte arrondie ne fait jamais un drap ;
 * ici, une surface souple est décrite par une fonction (`Pan`), et tout ce qui est cousu dessus (rayures, poche,
 * ourlet) en est un morceau, un peu décollé : les détails suivent les plis.
 */
import * as THREE from 'three';
import { forme, type Couleur, type Lot } from './lot';

type P3 = [number, number, number];
/** Un point du tissu. `u` va de gauche à droite, `v` du haut vers le bas (ou de la tête au pied) ; `d` décolle vers l'extérieur. */
export type Pan = (u: number, v: number, d: number) => P3;

interface Coupe {
  u?: [number, number];
  v?: [number, number];
  nu?: number;
  nv?: number;
  /** Décollement : un détail posé sur le tissu. */
  d?: number;
}

/** Un morceau du tissu `f`. Une seule face, vers l'extérieur : la caméra ne passe jamais derrière. */
export function coupon(f: Pan, { u = [0, 1], v = [0, 1], nu = 24, nv = 20, d = 0 }: Coupe = {}): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      pos.push(...f(u[0] + ((u[1] - u[0]) * i) / nu, v[0] + ((v[1] - v[0]) * j) / nv, d));
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i;
        const b = a + nu + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const adouci = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bosse = (x: number, c: number, l: number) => Math.exp(-(((x - c) / l) ** 2));
/** Une ligne brisée, adoucie : [[position, valeur], …]. */
const suit = (pts: [number, number][], x: number) => {
  let i = 0;
  while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
  return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * adouci(pts[i][0], pts[i + 1][0], x);
};

// ------------------------------------------------------------------ le lit
/** Tombe du tissu passé un bord : l'avancée, puis la chute, avec un angle rond. */
function tombe(a: number, bord: number, r = 0.055): [avance: number, chute: number] {
  const d = Math.abs(a) - bord;
  if (d <= 0) return [a, 0];
  const s = Math.sign(a);
  const t = Math.min(Math.PI / 2, d / r);
  return [s * (bord + Math.sin(t) * r), (1 - Math.cos(t)) * r + Math.max(0, d - (r * Math.PI) / 2)];
}

/**
 * Le lit défait, dans le repère de `b` : la tête est en -z, la pièce du côté +x. `y` est le dessus du matelas,
 * `l` et `p` ses demi-mesures. Il s'est levé côté pièce : la couverture y est repoussée plus bas, un coin traîne.
 */
export function litDefait(b: { dur: Lot; fin: Lot }, y: number, l: number, p: number, laine: [string, string], creme: string, ourlet = '#5d1623') {
  // Le drap du dessous, froissé là où il dort
  const drap: Pan = (u, v, d) => {
    const a = (u * 2 - 1) * (l + 0.17 + 0.035 * Math.sin(v * 9));
    const [x, c] = tombe(a, l);
    const z = -p + 0.03 + v * (p * 2 - 0.06);
    const creux = bosse(x, 0.05, 0.3) * bosse(z, -0.25, 0.5);
    const fronce = 0.013 * Math.sin(13 * x + 8 * z + 2 * Math.sin(4 * z)) * creux + 0.008 * Math.sin(21 * z - 9 * x) * (0.3 + creux);
    const pli = Math.min(1, c / 0.1) * 0.012 * Math.sin(z * 17 + Math.sin(z * 5));
    return [x + Math.sign(x) * (pli + (c > 0.03 ? d : 0)), y + 0.036 + fronce - 0.014 * creux - c + (c > 0.03 ? 0 : d), z];
  };
  b.dur.ajoute(coupon(drap, { nu: 34, nv: 34 }), ['#e3d3b4', '#fff8ea']);
  b.fin.ajoute(coupon(drap, { u: [0.965, 0.985], nu: 1, nv: 46, d: 0.004 }), '#c9a86a');

  const haut = (u: number) => -0.42 + 0.5 * adouci(0.25, 1, u) + 0.05 * Math.sin(u * 7);
  const couverture: Pan = (u, v, d) => {
    const a = (u * 2 - 1) * (l + 0.3 + 0.12 * adouci(0.5, 1, v));
    const [x, c] = tombe(a, l + 0.05);
    // Le bas du lit : la laine passe par-dessus et pend
    const [z, cz] = tombe(haut(u) + v * (p + 0.24 - haut(u)), p + 0.05);
    const pente = c + cz;
    // Le bourrelet du réveil, puis des plis qui partent en biais et s'éteignent vers le pied
    const bourrelet = 0.105 * bosse(v, 0.1, 0.085) * (0.75 + 0.25 * Math.sin(u * 9 + 1)) + 0.045 * bosse(v, 0.29 + 0.1 * u, 0.055) + 0.028 * bosse(v, 0.47 - 0.09 * u, 0.05);
    const biais = 0.012 * Math.sin(u * 11 - v * 9) * (1 - v * 0.6) + 0.006 * Math.sin(u * 23 + v * 14);
    const fin = -0.03 * bosse(v, 0, 0.03);
    // Les plis de la partie qui pend, larges et réguliers comme des godets
    const g = Math.min(1, pente / 0.18);
    const godet = g * 0.024 * (1 + Math.sin((c > cz ? z * 13 : x * 14) + 0.8));
    const cote = c > 0.05;
    const pied = cz > 0.05;
    return [
      x + (cote ? Math.sign(x) * (godet + d) : 0),
      y + 0.062 + (bourrelet + biais + fin) * (1 - Math.min(1, pente / 0.25)) - pente + (cote || pied ? 0 : d),
      z + (pied ? godet + d : 0),
    ];
  };
  b.dur.ajoute(coupon(couverture, { nu: 44, nv: 46 }), laine);
  // Le revers du drap, les rayures tissées et l'ourlet suivent les plis
  b.dur.ajoute(coupon(couverture, { v: [0.0, 0.19], nu: 44, nv: 16, d: 0.012 }), creme);
  for (const [v0, v1] of [[0.52, 0.565], [0.6, 0.62], [0.7, 0.72], [0.755, 0.8]]) b.fin.ajoute(coupon(couverture, { v: [v0, v1], nu: 44, nv: 4, d: 0.005 }), creme);
  b.fin.ajoute(coupon(couverture, { v: [0.975, 1], nu: 44, nv: 2, d: 0.006 }), ourlet);
  for (const u of [[0, 0.018], [0.982, 1]] as [number, number][]) b.fin.ajoute(coupon(couverture, { u, v: [0.19, 1], nu: 1, nv: 50, d: 0.006 }), ourlet);
}

/** Un oreiller : coins pincés, ventre rond, et le creux de la tête. Demi-mesures `l`, `h`, `p`. */
export function oreiller(l: number, h: number, p: number): THREE.BufferGeometry {
  const face = (dessus: number): Pan => (u, v) => {
    const [a, c] = [u * 2 - 1, v * 2 - 1];
    const bord = (1 - a ** 4) * (1 - c ** 4);
    // Les côtés rentrent un peu entre deux coins
    const [x, z] = [a * l * (1 - 0.09 * (1 - c * c)), c * p * (1 - 0.12 * (1 - a * a))];
    const plis = 0.1 * Math.sin(a * 9 + c * 4) * (1 - bord) + 0.05 * Math.sin(a * 5 - c * 8);
    const creux = dessus > 0 ? 0.42 * bosse(a, 0.1, 0.42) * bosse(c, 0.05, 0.5) : 0;
    return [x * dessus, dessus * h * bord ** 0.55 * (1 + plis - creux), z];
  };
  const g = coupon(face(1), { nu: 28, nv: 20 });
  const dessous = coupon(face(-1), { nu: 28, nv: 20 });
  // Deux faces cousues : on les réunit à la main, l'ourlet reste vif
  const n = g.getAttribute('position').count;
  const joint = new THREE.BufferGeometry();
  for (const cle of ['position', 'normal']) joint.setAttribute(cle, new THREE.Float32BufferAttribute([...g.getAttribute(cle).array, ...dessous.getAttribute(cle).array], 3));
  joint.setIndex([...g.getIndex()!.array, ...[...dessous.getIndex()!.array].map((i) => i + n)]);
  return joint;
}

/** Un patchwork jeté sur le dossier d'un `fauteuil` : il en épouse l'arrondi, plus long derrière, un coin de travers. */
export function patchwork(f: { dur: Lot; fin: Lot }, tons: string[], fond: string) {
  const [Y, Z, R] = [0.665, -0.36, 0.165];
  const pan: Pan = (u, v, d) => {
    const biais = (u - 0.5) * 0.12;
    const [bas, arc, devant] = [0.42 + biais, Math.PI * R, 0.24 - biais];
    const a = v * (bas + arc + devant);
    const pli = 0.011 * Math.sin(u * 19 + 1.4 * Math.sin(v * 5)) + 0.006 * Math.sin(u * 37 - v * 6);
    const x = (u - 0.5) * (0.86 + 0.05 * Math.sin(v * 8));
    const t = Math.min(Math.PI, Math.max(0, (a - bas) / R));
    const r = R + d + pli * (t > 0 && t < Math.PI ? 0.5 : 1);
    return [x, Y + Math.sin(t) * (R + d + pli * 0.5) - Math.max(0, bas - a) - Math.max(0, a - bas - arc), Z - Math.cos(t) * r];
  };
  f.dur.ajoute(coupon(pan, { nu: 34, nv: 40 }), fond);
  const [nx, ny] = [5, 7];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const [u, v] = [0.03 + (i * 0.94) / nx, 0.03 + (j * 0.94) / ny];
    const carre = (m: number, d: number, ton: string) =>
      f.fin.ajoute(coupon(pan, { u: [u + m / nx, u + (0.94 - m) / nx], v: [v + m / ny, v + (0.94 - m) / ny], nu: 6, nv: 6, d }), ton);
    carre(0.05, 0.004, tons[(i * 2 + j * 3) % tons.length]);
    carre(0.29, 0.007, tons[(i + j * 2 + 3) % tons.length]);
  }
}

// ------------------------------------------------------------------ les vêtements accrochés
export interface Fourreau {
  /** Demi-largeur et demi-épaisseur, du haut (0) vers le bas (1). */
  l: [number, number][];
  p: [number, number][];
  /** Le chemin du centre, du haut vers le bas. */
  axe: (v: number) => P3;
  /** Plis : nombre, creux en bas, décalage. */
  plis: [n: number, creux: number, phase: number];
}
/** Une manche, une jambe, un buste : un fourreau de tissu vide, qui pend. `u` = 0,5 devant. */
export const fourreau = ({ l, p, axe, plis: [n, creux, phase] }: Fourreau): Pan => (u, v, d) => {
  const a = (u - 0.5) * Math.PI * 2;
  const k = 1 + creux * adouci(0.05, 0.9, v) * (Math.sin(a * n + phase + v * 1.6) + 0.45 * Math.sin(a * (n * 2 + 1) - v * 2.4 + phase * 2));
  // Vide, le tissu casse par endroits
  const casse = 0.05 * Math.sin(v * 15 + a * 1.5 + phase) * creux * 6;
  const [x, y, z] = axe(v);
  return [x + Math.sin(a) * (suit(l, v) * (k + casse * 0.5) + d), y, z + Math.cos(a) * (suit(p, v) * (k + casse) + d)];
};

const OLIVE: Couleur = ['#5f6a33', '#7f8b48'];
const OLIVE_FONCE = '#525b2c';
const OLIVE_CLAIR = '#949e58';
const FIL = '#e3c980';
const CHEMISE: Couleur = ['#dfc79b', '#f7e7c4'];

/**
 * La tenue de rechange d'Émile, sur son cintre : la même que la sienne (`TENUE_CABINE_EMILE`, `emile.js`),
 * change les deux ensemble. L'origine est le crochet.
 */
export function tenueSurCintre(s: { dur: Lot; fin: Lot }) {
  // Le cintre
  s.dur.ajoute(forme.tore(0.035, 0.009, 14, Math.PI * 1.35), '#8a93a6', { y: 0.0, rz: -0.6 });
  s.dur.ajoute(forme.cylindre(0.009, 0.009, 0.1, 6), '#8a93a6', { y: -0.08 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.cylindre(0.018, 0.022, 0.27, 8), '#b98252', { x: c * 0.115, y: -0.158, rz: c * (Math.PI / 2 - 0.27) });

  // La chemise
  const haut = -0.115;
  const chemise = fourreau({
    l: [[0, 0.055], [0.07, 0.1], [0.17, 0.235], [0.26, 0.25], [0.8, 0.232], [1, 0.19]],
    p: [[0, 0.045], [0.12, 0.066], [0.3, 0.088], [0.8, 0.095], [1, 0.07]],
    axe: (v) => [0, haut - v * 0.5, 0],
    plis: [4, 0.035, 0.6],
  });
  s.dur.ajoute(coupon(chemise, { nu: 36, nv: 20 }), CHEMISE);
  for (let i = -5; i <= 5; i++) if (i) s.fin.ajoute(coupon(chemise, { u: [0.5 + i * 0.043 - 0.0035, 0.5 + i * 0.043 + 0.0035], v: [0.14, 0.82], nu: 1, nv: 18, d: 0.003 }), '#cf8f84');
  // La patte et ses boutons, le col ouvert
  s.fin.ajoute(coupon(chemise, { u: [0.482, 0.518], v: [0.08, 0.82], nu: 2, nv: 18, d: 0.004 }), '#fff3d8');
  for (const v of [0.18, 0.31]) s.fin.ajoute(forme.sphere(0.011, 8), '#7a5a3c', matricePose(chemise(0.5, v, 0.008)));
  for (const c of [-1, 1]) {
    const pointe: Pan = (u, v, d) => {
      const t = u - 0.5;
      return [c * (0.028 + 0.05 * v) + t * 0.085 * (1 - v * 0.75), haut + 0.03 - v * 0.095 - Math.abs(t) * 0.02, 0.05 + 0.034 * Math.sin(Math.min(1, v * 1.4) * 1.6) - Math.abs(t) * 0.02 + d];
    };
    s.dur.ajoute(coupon(pointe, { nu: 8, nv: 8 }), '#fff3d8');
    // Les manches pendent, un peu cassées au coude, la gauche encore roulée
    const roulee = c < 0;
    const long = roulee ? 0.3 : 0.45;
    const manche = fourreau({
      l: [[0, 0.03], [0.12, 0.066], [0.55, 0.062], [1, 0.054]],
      p: [[0, 0.04], [0.14, 0.07], [0.6, 0.058], [1, 0.05]],
      axe: (v) => [c * (0.208 + 0.07 * adouci(0, 0.5, v) + (roulee ? 0.02 : -0.012) * v), haut - 0.055 - v * long, 0.004 + 0.03 * bosse(v, 0.55, 0.25) + 0.02 * v],
      plis: [3, 0.06, c * 1.3],
    });
    s.dur.ajoute(coupon(manche, { nu: 18, nv: 16 }), CHEMISE);
    s.dur.ajoute(coupon(manche, { v: [roulee ? 0.8 : 0.9, 1], nu: 22, nv: 4, d: roulee ? 0.011 : 0.006 }), roulee ? '#d9be8c' : '#fff3d8');
    if (roulee) s.dur.ajoute(coupon(manche, { v: [0.72, 0.84], nu: 22, nv: 3, d: 0.007 }), '#e8d1a2');
  }

  // La salopette par-dessus : bretelles, bavette, culotte et jambes vides
  for (const c of [-1, 1]) s.dur.ajoute(coupon(chemise, { u: [0.5 + c * 0.108 - 0.02, 0.5 + c * 0.108 + 0.02], v: [0.09, 0.36], nu: 3, nv: 14, d: 0.011 }), OLIVE_FONCE);
  s.dur.ajoute(coupon(chemise, { u: [0.355, 0.645], v: [0.34, 0.82], nu: 22, nv: 14, d: 0.013 }), ['#75803f', '#848f4c']);
  for (const [v, t, h] of [[0.345, OLIVE_FONCE, 0.02], [0.4, FIL, 0.01]] as const) s.fin.ajoute(coupon(chemise, { u: [0.36, 0.64], v: [v, v + h], nu: 22, nv: 1, d: 0.017 }), t);
  // La poche de poitrine, un crayon dedans, les boucles
  s.dur.ajoute(coupon(chemise, { u: [0.435, 0.565], v: [0.48, 0.7], nu: 12, nv: 6, d: 0.023 }), OLIVE_CLAIR);
  s.fin.ajoute(coupon(chemise, { u: [0.435, 0.565], v: [0.48, 0.5], nu: 12, nv: 1, d: 0.027 }), OLIVE_FONCE);
  s.dur.ajoute(forme.cylindre(0.009, 0.009, 0.09, 6), '#f2b53a', { ...matricePose(chemise(0.545, 0.46, 0.02)), rz: -0.12 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.046, 0.03, 0.014, 0.006, 1), '#a4aebc', { ...matricePose(chemise(0.5 + c * 0.108, 0.365, 0.02)), ry: c * 0.4 });

  const taille = haut - 0.4;
  const culotte = fourreau({
    l: [[0, 0.236], [0.5, 0.25], [1, 0.236]],
    p: [[0, 0.108], [1, 0.1]],
    axe: (v) => [0, taille - v * 0.17, 0],
    plis: [4, 0.03, 0.6],
  });
  s.dur.ajoute(coupon(culotte, { nu: 48, nv: 10 }), OLIVE);
  s.fin.ajoute(coupon(culotte, { v: [0, 0.14], nu: 48, nv: 2, d: 0.005 }), OLIVE_FONCE);
  for (const c of [-1, 1]) {
    const jambe = fourreau({
      l: [[0, 0.1], [0.12, 0.116], [0.5, 0.108], [1, 0.112]],
      p: [[0, 0.05], [0.2, 0.084], [0.5, 0.078], [1, 0.08]],
      axe: (v) => [c * (0.118 + 0.016 * v), taille - 0.13 - v * (c > 0 ? 0.43 : 0.415), 0.004 + 0.02 * bosse(v, 0.5, 0.25) + 0.01 * v * c],
      plis: [3, 0.07, c + 0.4],
    });
    s.dur.ajoute(coupon(jambe, { nu: 24, nv: 18 }), OLIVE);
    s.dur.ajoute(coupon(jambe, { v: [0.89, 1], nu: 30, nv: 4, d: 0.009 }), OLIVE_CLAIR);
    s.fin.ajoute(coupon(jambe, { u: [0.5 + c * 0.19 - 0.004, 0.5 + c * 0.19 + 0.004], v: [0.05, 0.88], nu: 1, nv: 22, d: 0.004 }), FIL);
    // La pièce au genou
    if (c < 0) {
      s.fin.ajoute(coupon(jambe, { u: [0.4, 0.58], v: [0.38, 0.64], nu: 10, nv: 8, d: 0.005 }), FIL);
      s.fin.ajoute(coupon(jambe, { u: [0.41, 0.57], v: [0.4, 0.62], nu: 10, nv: 8, d: 0.008 }), '#a63a48');
    }
  }
}

/** L'écharpe jetée sur son crochet : deux pans inégaux, rayures et franges. L'origine est le crochet. */
export function echarpe(s: { dur: Lot; fin: Lot }, tons: [string, string]) {
  for (const [c, long] of [[-1, 0.92], [1, 0.68]]) {
    const pan: Pan = (u, v, d) => {
      const t = u - 0.5;
      const large = 0.075 + 0.05 * adouci(0, 0.35, v);
      return [c * (0.012 + 0.062 * adouci(0, 0.45, v)) + t * large, 0.035 - v * long, 0.05 + 0.03 * Math.sin(Math.min(1, v * 7) * 1.57) + 0.013 * Math.sin(t * 15 + v * 5 + c) + 0.008 * Math.sin(v * 13) + (c > 0 ? 0.022 : 0) + d];
    };
    const n = Math.round(long * 9);
    for (let i = 0; i < n; i++) s.dur.ajoute(coupon(pan, { v: [i / n, (i + 1) / n], nu: 8, nv: 4 }), tons[(i + (c > 0 ? 1 : 0)) % 2]);
    for (let i = 0; i < 6; i++) s.fin.ajoute(forme.cylindre(0.006, 0.008, 0.075, 5), tons[1], { ...matricePose(pan(0.06 + i * 0.176, 1, 0)), rz: (i % 3 - 1) * 0.12 });
  }
}

// ------------------------------------------------------------------ chaussettes et parapluie
/** Un boyau de tissu le long d'un chemin (chaussette, crosse). `rayon(v)` va de l'entrée au bout, `plat` l'aplatit en z. */
function boyau(chemin: P3[], rayon: (v: number, a: number) => number, plat = 1): Pan {
  const c = new THREE.CatmullRomCurve3(chemin.map((q) => new THREE.Vector3(...q)));
  const N = 48;
  const { normals, binormals } = c.computeFrenetFrames(N, false);
  const [n, b] = [new THREE.Vector3(), new THREE.Vector3()];
  return (u, v, d) => {
    const k = Math.min(N - 1e-6, Math.max(0, v * N));
    const i = Math.floor(k);
    n.copy(normals[i]).lerp(normals[i + 1], k - i).normalize();
    b.copy(binormals[i]).lerp(binormals[i + 1], k - i).normalize();
    const a = -u * Math.PI * 2;
    const m = c.getPointAt(Math.min(1, v));
    const r = rayon(v, a) + d;
    const [co, si] = [Math.cos(a) * r, Math.sin(a) * r];
    return [m.x + n.x * co + b.x * si, m.y + n.y * co + b.y * si, m.z + (n.z * co + b.z * si) * plat];
  };
}
/** Un bout rond : le rayon se referme sur la fin du chemin. */
const bout = (v: number, debut: number) => (v < debut ? 1 : Math.sqrt(Math.max(0, 1 - ((v - debut) / (1 - debut)) ** 2)));

/** Une chaussette mise à sécher : bord-côte rabattu derrière, talon, pied qui pend de côté. L'origine est l'arête du radiateur. */
export function chaussette(s: { dur: Lot; fin: Lot }, k: number, laine: string, creme: string, reprise?: string) {
  const f = boyau(
    [[0, -0.02, -0.2], [0, 0.028, -0.1], [0, 0.02, 0.0], [0.004, -0.09, 0.036], [0, -0.22, 0.03], [k * 0.004, -0.33, 0.034], [k * 0.05, -0.405, 0.04], [k * 0.125, -0.44, 0.04], [k * 0.19, -0.475, 0.032]],
    (v, a) => (suit([[0, 0.078], [0.3, 0.074], [0.55, 0.066], [0.72, 0.077], [0.85, 0.066], [1, 0.06]], v)
      + 0.0035 * Math.sin(v * 46) * bosse(v, 0.52, 0.12) + 0.004 * Math.sin(a * 3 + v * 8)) * bout(v, 0.88), 0.55);
  // Les bandes tricotées : le talon et la pointe sont crème
  const bandes: [number, number, string][] = [[0, 0.42, creme], [0.42, 0.46, laine], [0.46, 0.5, creme], [0.5, 0.88, laine], [0.88, 1, creme]];
  for (const [v0, v1, t] of bandes) s.dur.ajoute(coupon(f, { v: [v0, v1], nu: 24, nv: Math.max(3, Math.round((v1 - v0) * 46)) }), t);
  // Les côtes du bord, en relief
  for (let i = 0; i < 12; i++) s.fin.ajoute(coupon(f, { u: [i / 12, (i + 0.42) / 12], v: [0, 0.415], nu: 2, nv: 18, d: 0.004 }), '#dcc9a2');
  // Le talon, du côté opposé au pied, et la pièce reprisée
  const talon = new THREE.Vector3(-k * 0.032, -0.4, 0.05);
  s.dur.ajoute(forme.sphere(0.056, 16), creme, { x: talon.x, y: talon.y, z: talon.z - 0.012, sz: 0.7, sy: 0.95 });
  if (reprise) {
    s.fin.ajoute(forme.boite(0.056, 0.05, 0.012, 0.005, 1), reprise, { x: k * 0.13, y: -0.443, z: 0.078, rz: -k * 0.35 });
    for (const i of [-1, 0, 1]) s.fin.ajoute(forme.boite(0.006, 0.066, 0.008, 0.002, 1), creme, { x: k * 0.13 + i * 0.019, y: -0.443 - i * k * 0.007, z: 0.084, rz: -k * 0.35 });
  }
}

/** Un parapluie fermé, pendu par sa poignée courbe : toile roulée en huit pans, baleines, sangle. L'origine est le crochet. */
export function parapluie(s: { dur: Lot; fin: Lot }, [fonce, clair]: [string, string], bois: Couleur, metal: string) {
  // La crosse passe sur le crochet, le manche descend
  const crosse = boyau([[-0.13, -0.095, 0], [-0.132, -0.03, 0], [-0.1, 0.022, 0], [-0.05, 0.036, 0], [-0.008, 0.012, 0], [0, -0.05, 0], [0, -0.16, 0], [0, -0.3, 0]], (v) => 0.0185 * Math.min(1, 0.55 + bout(1 - v, 0.96)), 1);
  s.dur.ajoute(coupon(crosse, { nu: 12, nv: 40 }), bois);
  s.dur.ajoute(forme.sphere(0.0195, 10), metal, { x: -0.13, y: -0.097 });
  s.dur.ajoute(forme.cylindre(0.023, 0.023, 0.035, 14), metal, { y: -0.2 });
  // La toile : lâche en haut, serrée par la sangle, puis roulée jusqu'à la pointe
  const HAUT = -0.27;
  const toile: Pan = (u, v, d) => {
    const a = (u - 0.5) * Math.PI * 2;
    const r = suit([[0, 0.088], [0.1, 0.092], [0.27, 0.062], [0.42, 0.072], [0.8, 0.036], [1, 0.012]], v);
    // Huit pans, chacun rabattu sur le suivant
    const w = (((u * 8 + v * 0.9) % 1) + 1) % 1;
    const pan = 0.87 + 0.17 * (w < 0.82 ? Math.sin((w / 0.82) * 1.57) : 1 - (w - 0.82) / 0.18);
    // Entre deux baleines, l'ourlet remonte
    const feston = 0.03 * Math.sin(w * Math.PI) * (1 - adouci(0, 0.16, v));
    return [Math.sin(a) * (r * pan + d), HAUT + feston - v * 0.68, Math.cos(a) * (r * pan + d)];
  };
  s.dur.ajoute(coupon(toile, { nu: 72, nv: 18 }), [fonce, clair]);
  s.fin.ajoute(coupon(toile, { v: [0, 0.03], nu: 72, nv: 1, d: 0.003 }), '#e3c980');
  // La sangle et son bouton
  s.fin.ajoute(coupon(toile, { v: [0.25, 0.3], nu: 72, nv: 2, d: 0.006 }), fonce);
  const [bx, by, bz] = toile(0.53, 0.275, 0.012);
  s.dur.ajoute(forme.sphere(0.014, 10), metal, { x: bx, y: by, z: bz, sz: 0.6 });
  // Le bout des baleines, et la pointe
  for (let i = 0; i < 8; i++) s.fin.ajoute(forme.sphere(0.009, 8), metal, matricePose(toile((i + 0.02) / 8, 0, 0.004)));
  s.dur.ajoute(forme.cylindre(0.013, 0.006, 0.1, 10), metal, { y: HAUT - 0.72 });
}

const matricePose = ([x, y, z]: P3) => ({ x, y, z });
