/** Arbres, buissons, fleurs, rochers : géométries instanciées, qui bougent doucement au vent. */
import * as THREE from 'three';
import type { Champ } from './champ';
import { Lot, forme, hasard, materiauLot } from './lot';

type V3 = [number, number, number];

/** Boule de feuillage : volumes bosselés, hérissés de feuilles arrondies. */
function feuillage(lot: Lot, boules: [V3, number][], bas: string, haut: string, feuilles: number, graine: number, seg = 11) {
  const r = hasard(graine);
  const y0 = Math.min(...boules.map(([p, k]) => p[1] - k));
  const y1 = Math.max(...boules.map(([p, k]) => p[1] + k));
  const cb = new THREE.Color(bas);
  const ch = new THREE.Color(haut);
  const teinte = (y: number, d = 0) => {
    const u = Math.min(1, Math.max(0, (y - y0) / (y1 - y0) + d));
    return `#${cb.clone().lerp(ch, u).getHexString()}`;
  };
  for (const [p, k] of boules)
    lot.ajoute(forme.sphere(k, seg), [teinte(p[1] - k), teinte(p[1] + k)], { x: p[0], y: p[1], z: p[2], sy: 0.92 });

  const total = boules.reduce((s, [, k]) => s + k * k, 0);
  const feuille = new THREE.CircleGeometry(1, 6);
  feuille.scale(0.7, 1, 1);
  const dir = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [p, k] of boules) {
    const n = Math.round((feuilles * k * k) / total);
    for (let i = 0; i < n; i++) {
      const yy = 1 - ((i + 0.5) / n) * 1.72;
      const rad = Math.sqrt(Math.max(0, 1 - yy * yy));
      const a = i * 2.39996 + r() * 0.5;
      dir.set(Math.cos(a) * rad, yy, Math.sin(a) * rad);
      const px = p[0] + dir.x * k;
      const py = p[1] + dir.y * k * 0.92;
      const pz = p[2] + dir.z * k;
      // Une feuille enfouie dans une boule voisine ne se voit pas
      if (boules.some(([o, ko]) => o !== p && Math.hypot(px - o[0], (py - o[1]) / 0.92, pz - o[2]) < ko * 0.94)) continue;
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().add(new THREE.Vector3(0, -0.55, 0)).normalize());
      e.setFromQuaternion(q);
      const g = feuille.clone();
      // Normales de la boule, pour un ombrage doux et continu
      const N = g.getAttribute('normal');
      const inv = dir.clone().applyQuaternion(q.clone().invert());
      for (let j = 0; j < N.count; j++) N.setXYZ(j, inv.x, inv.y, inv.z);
      const t = teinte(py, r() < 0.5 ? 0.16 + r() * 0.34 : -0.06 - r() * 0.2);
      lot.ajoute(g, t, { x: px + dir.x * 0.05, y: py + dir.y * 0.05, z: pz + dir.z * 0.05, rx: e.x, ry: e.y, rz: e.z, s: k * (0.24 + r() * 0.1) });
    }
  }
}

function tronc(lot: Lot, h: number, r: number) {
  lot.ajoute(forme.cylindre(r * 0.78, r, h, 10), ['#7a5136', '#9b6b45'], { y: h / 2 });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.5;
    lot.ajoute(forme.sphere(r * 0.62, 8), '#7a5136', { x: Math.cos(a) * r * 0.75, y: 0.04, z: Math.sin(a) * r * 0.75, sy: 0.7 });
  }
}

export type Essence =
  | 'chene'
  | 'clair'
  | 'fleuri'
  | 'bouleau'
  | 'erable'
  | 'sapin'
  | 'cypres'
  | 'palmier'
  | 'buisson'
  | 'hortensia'
  | 'azalee'
  | 'rocher'
  | 'souche';

const FABRIQUES: Record<Essence, (loin?: boolean) => Lot> = {
  chene: (loin) => arbreRond('#3f8f3f', '#93d659', 5, loin),
  clair: (loin) => arbreRond('#5aa03c', '#bfe35f', 9, loin),
  fleuri: (loin) => arbreRond('#dd7d9f', '#ffd3df', 13, loin),
  bouleau: (loin) => {
    const l = new Lot();
    // Tronc fin et clair, strié de quelques anneaux d'écorce sombre
    l.ajoute(forme.cylindre(0.11, 0.145, 1.32, 10), ['#dcd5c6', '#f5f1e7'], { y: 0.66 });
    for (const [y, r] of [[0.34, 0.142], [0.68, 0.132], [0.98, 0.122]])
      l.ajoute(forme.cylindre(r, r * 1.02, 0.055, 10), '#6a5d52', { y });
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.4;
      l.ajoute(forme.sphere(0.085, 7), '#d3cbb9', { x: Math.cos(a) * 0.11, y: 0.03, z: Math.sin(a) * 0.11, sy: 0.65 });
    }
    feuillage(
      l,
      [
        [[0, 1.82, 0], 0.68],
        [[0.44, 1.66, 0.18], 0.46],
        [[-0.44, 1.72, 0.14], 0.48],
        [[0.06, 1.62, 0.44], 0.42],
        [[-0.04, 1.66, -0.42], 0.44],
        [[0.08, 2.32, 0.02], 0.48],
      ],
      '#6cb23f',
      '#dbe768',
      loin ? 42 : 102,
      19,
      loin ? 8 : 11,
    );
    return l;
  },
  erable: (loin) => {
    const l = new Lot();
    l.ajoute(forme.cylindre(0.15, 0.2, 1.12, 10), ['#6c4230', '#8d5a42'], { y: 0.56 });
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.3;
      l.ajoute(forme.sphere(0.12, 8), '#6c4230', { x: Math.cos(a) * 0.15, y: 0.04, z: Math.sin(a) * 0.15, sy: 0.68 });
    }
    feuillage(
      l,
      [
        [[0, 1.62, 0], 0.76],
        [[0.54, 1.44, 0.2], 0.54],
        [[-0.5, 1.48, 0.16], 0.52],
        [[0.08, 1.38, 0.52], 0.48],
        [[-0.06, 1.42, -0.48], 0.5],
        [[0.1, 2.12, 0.05], 0.54],
      ],
      '#cb6336',
      '#f7be57',
      loin ? 44 : 110,
      27,
      loin ? 8 : 11,
    );
    return l;
  },
  sapin: (loin) => {
    const l = new Lot();
    tronc(l, 0.6, 0.17);
    const etages: [number, number, number][] = [[0.62, 0.98, 0.9], [1.12, 0.8, 0.85], [1.6, 0.6, 0.8], [2.05, 0.38, 0.75]];
    etages.forEach(([y, r, h], n) => {
      l.ajoute(new THREE.ConeGeometry(r, h, 11), ['#2c6f4c', '#5fae6b'], { y: y + h / 2 - 0.1 });
      const nb = loin ? 0 : 11 - n * 2;
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * Math.PI * 2 + n * 0.3;
        l.ajoute(forme.sphere(r * 0.27, 6), ['#2c6f4c', '#6dbb74'], { x: Math.cos(a) * r * 0.86, y: y - 0.02, z: Math.sin(a) * r * 0.86, sy: 0.72 });
      }
    });
    l.ajoute(forme.sphere(0.09, 8), '#7cc77d', { y: 2.72 });
    return l;
  },
  cypres: () => {
    const l = new Lot();
    l.ajoute(forme.cylindre(0.11, 0.145, 0.5, 9), ['#6a4732', '#865b3e'], { y: 0.25 });
    const etages: [number, number, number][] = [
      [0.82, 0.58, 1.05],
      [1.48, 0.52, 1.0],
      [2.12, 0.42, 0.95],
      [2.68, 0.28, 0.82],
    ];
    for (const [y, r, h] of etages) {
      l.ajoute(forme.sphere(r, 10), ['#265c50', '#58a17b'], { y, sy: h / (r * 1.65) });
    }
    l.ajoute(forme.sphere(0.13, 8), '#69b489', { y: 3.08, sy: 1.4 });
    return l;
  },
  palmier: () => {
    const l = new Lot();
    for (let i = 0; i < 8; i++) {
      const u = i / 7;
      l.ajoute(forme.cylindre(0.15 - u * 0.04, 0.17 - u * 0.04, 0.34, 10), i % 2 ? '#b48a58' : '#a67b4c', { x: u * u * 0.55, y: 0.15 + i * 0.29, rz: -u * 0.35 });
    }
    // Palmes : rubans nervurés qui retombent
    for (let n = 0; n < 9; n++) {
      const palme = new THREE.PlaneGeometry(1, 0.62, 9, 2);
      const Q = palme.getAttribute('position');
      const long = 1.5 + (n % 3) * 0.16;
      for (let i = 0; i < Q.count; i++) {
        const u = Q.getX(i) + 0.5;
        const v = Q.getY(i) / 0.31;
        const larg = 0.34 * Math.sin(Math.min(1, u * 1.08 + 0.12) * Math.PI) ** 0.6 * (1 - 0.22 * (Math.round(u * 9) % 2));
        Q.setXYZ(i, u * long, Math.sin(u * 2.3) * 0.5 - u * u * 0.95 - Math.abs(v) * 0.13, -v * (larg || 0));
      }
      palme.computeVertexNormals();
      const I = palme.getIndex()!;
      const env = I.array.slice();
      for (let i = 0; i < env.length; i += 3) [env[i + 1], env[i + 2]] = [env[i + 2], env[i + 1]];
      const p = { x: 0.55, y: 2.32, ry: (n / 9) * Math.PI * 2 };
      l.ajoute(palme, ['#4f9e45', '#a6de62'], p);
      const dessous = palme.clone();
      dessous.setIndex(new THREE.BufferAttribute(env, 1));
      l.ajoute(dessous, '#3f8a3e', p);
    }
    for (const a of [0.4, 2.6, 4.6]) l.ajoute(forme.sphere(0.14, 10), ['#6d4528', '#94633a'], { x: 0.55 + Math.cos(a) * 0.17, y: 2.16, z: Math.sin(a) * 0.17 });
    return l;
  },
  buisson: () => buisson('#478f3d', '#96d45c'),
  hortensia: () => buisson('#478f3d', '#8bcb56', ['#7f9cf0', '#a9bcff', '#c4a6f2']),
  azalee: () => buisson('#478f3d', '#8bcb56', ['#f2789b', '#ffb0c4', '#fff0ea']),
  rocher: () => {
    const l = new Lot();
    l.ajoute(forme.boite(0.95, 0.62, 0.75, 0.26, 3), ['#8b8f97', '#bcc1c7'], { y: 0.26, ry: 0.3 });
    l.ajoute(forme.boite(0.55, 0.4, 0.5, 0.17, 3), ['#83878f', '#aeb3ba'], { x: 0.5, y: 0.15, z: 0.2, ry: -0.4 });
    return l;
  },
  souche: () => {
    const l = new Lot();
    l.ajoute(forme.cylindre(0.24, 0.3, 0.36, 10), ['#754d32', '#956744'], { y: 0.18 });
    l.ajoute(forme.cylindre(0.21, 0.21, 0.03, 10), '#e2c598', { y: 0.365 });
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.4;
      l.ajoute(forme.sphere(0.11, 7), '#754d32', { x: Math.cos(a) * 0.24, y: 0.04, z: Math.sin(a) * 0.24, sy: 0.65 });
    }
    // Deux petits champignons discrets au pied de la souche
    l.ajoute(forme.cylindre(0.028, 0.036, 0.12, 6), '#f5ead6', { x: 0.3, y: 0.06, z: 0.12 });
    l.ajoute(forme.sphere(0.085, 8), ['#c94d42', '#e86f5e'], { x: 0.3, y: 0.13, z: 0.12, sy: 0.65 });
    l.ajoute(forme.cylindre(0.02, 0.026, 0.08, 6), '#f5ead6', { x: 0.21, y: 0.04, z: 0.23 });
    l.ajoute(forme.sphere(0.058, 7), ['#d89548', '#f5c26b'], { x: 0.21, y: 0.09, z: 0.23, sy: 0.65 });
    return l;
  },
};

function arbreRond(bas: string, haut: string, graine: number, loin = false): Lot {
  const l = new Lot();
  tronc(l, 1.15, 0.2);
  feuillage(
    l,
    [
      [[0, 1.62, 0], 0.78],
      [[0.52, 1.42, 0.22], 0.54],
      [[-0.52, 1.46, 0.18], 0.55],
      [[0.08, 1.38, 0.55], 0.5],
      [[0, 1.42, -0.5], 0.52],
      [[0.14, 2.14, 0.04], 0.55],
    ],
    bas,
    haut,
    loin ? 46 : 118,
    graine,
    loin ? 8 : 11,
  );
  return l;
}

function buisson(bas: string, haut: string, fleurs?: string[]): Lot {
  const l = new Lot();
  feuillage(l, [[[0, 0.3, 0], 0.42], [[0.3, 0.24, 0.08], 0.3], [[-0.3, 0.25, 0.06], 0.31]], bas, haut, 48, 3);
  if (fleurs) {
    const r = hasard(8);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const h = 0.2 + r() * 0.5;
      const k = Math.sqrt(Math.max(0.05, 1 - ((h - 0.3) / 0.44) ** 2));
      l.ajoute(forme.sphere(0.085, 8), fleurs[i % fleurs.length], { x: Math.cos(a) * k * 0.58, y: h, z: Math.sin(a) * k * 0.42, sy: 0.75 });
    }
  }
  return l;
}

export interface Plant {
  t: Essence;
  x: number;
  z: number;
  y?: number;
  s?: number;
}

/** Rayon de collision par essence, à l'échelle 1. */
export const RAYON: Record<Essence, number> = {
  chene: 0.34, clair: 0.34, fleuri: 0.34, bouleau: 0.3, erable: 0.34, sapin: 0.4, cypres: 0.32, palmier: 0.24, buisson: 0.46, hortensia: 0.46, azalee: 0.46, rocher: 0.52, souche: 0.34,
};

/** Sans ombre : arbres hors d'atteinte, en version allégée. Le `champ` ne dessine que ceux qui se voient. */
export function planter(plants: Plant[], champ: Champ, ombre = true): THREE.Group {
  const g = new THREE.Group();
  const mat = materiauLot(0.022);
  const dur = materiauLot();
  const parType = new Map<Essence, Plant[]>();
  for (const p of plants) parType.set(p.t, [...(parType.get(p.t) ?? []), p]);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (const [t, liste] of parType) {
    const fixe = t === 'rocher' || t === 'souche';
    const im = new THREE.InstancedMesh(FABRIQUES[t](!ombre).geometrie(), fixe ? dur : mat, liste.length);
    liste.forEach((p, i) => {
      const s = p.s ?? 1;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (p.x * 12.9 + p.z * 7.3) % 6.28);
      m.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), q, new THREE.Vector3(s, s, s));
      im.setMatrixAt(i, m);
    });
    im.castShadow = ombre;
    im.receiveShadow = ombre;
    im.frustumCulled = false;
    champ.massif(im);
    g.add(im);
  }
  return g;
}

/** Côté des cases de fleurs et d'herbe : trop nombreuses pour être triées une par une. */
const CASE_SEMIS = 3;

/** Fleurs et brins d'herbe : petits, nombreux, sans ombre portée ni collision. */
export function semer(fleurs: { x: number; y?: number; z: number; c: string }[], brins: { x: number; y?: number; z: number }[], champ: Champ): THREE.Group {
  const g = new THREE.Group();
  const vent = materiauLot(0.12);
  const parCouleur = new Map<string, { x: number; y?: number; z: number }[]>();
  for (const f of fleurs) parCouleur.set(f.c, [...(parCouleur.get(f.c) ?? []), f]);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const haut = new THREE.Vector3(0, 1, 0);
  const poser = (lot: Lot, liste: { x: number; y?: number; z: number }[]) => {
    const im = new THREE.InstancedMesh(lot.geometrie(), vent, liste.length);
    liste.forEach((p, i) => {
      const s = 0.85 + ((p.x * 31.7 + p.z * 17.1) % 1 + 1) % 1 * 0.4;
      q.setFromAxisAngle(haut, p.x * 9.1);
      m.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), q, new THREE.Vector3(s, s, s));
      im.setMatrixAt(i, m);
    });
    im.receiveShadow = true;
    im.frustumCulled = false;
    champ.massif(im, CASE_SEMIS);
    g.add(im);
  };
  for (const [c, liste] of parCouleur) {
    const l = new Lot();
    l.ajoute(forme.cylindre(0.014, 0.018, 0.24, 5), '#4f9a3f', { y: 0.12 });
    l.ajoute(forme.sphere(0.07, 5), '#5cab48', { x: 0.07, y: 0.07, sx: 1.2, sy: 0.3, sz: 0.6 });
    l.ajoute(forme.sphere(0.07, 5), '#5cab48', { x: -0.06, y: 0.1, z: 0.03, sx: 1.2, sy: 0.3, sz: 0.6 });
    const tete = l.repere({ y: 0.27, rx: 0.6 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      tete.ajoute(forme.sphere(0.055, 5), c, { x: Math.cos(a) * 0.062, z: Math.sin(a) * 0.062, sy: 0.45 });
    }
    tete.ajoute(forme.sphere(0.035, 5), '#ffd257', { y: 0.02 });
    poser(l, liste);
  }
  const l = new Lot();
  const lame = new THREE.ConeGeometry(0.03, 0.24, 4);
  for (const [x, z, rx, rz] of [[0, 0, 0, 0.1], [0.05, 0.02, 0.2, -0.35], [-0.05, 0.01, 0, 0.42]])
    l.ajoute(lame, ['#5ba443', '#a6de6b'], { x, y: 0.1, z, rx, rz });
  poser(l, brins);
  return g;
}

export type TypeCoquillage = 'coquille' | 'conque' | 'palourde' | 'etoile';

export interface Coquillage {
  t: TypeCoquillage;
  x: number;
  y: number;
  z: number;
  ry: number;
  s?: number;
  tons: [string, string];
}

/** Coquillages et étoiles de mer posés sur le sable : un seul Lot, sans collision. */
export function coquillages(liste: Coquillage[]): THREE.Group {
  const lot = new Lot();
  for (const q of liste) {
    const k = q.s ?? 1;
    const l = lot.repere({ x: q.x, y: q.y, z: q.z, rx: 0.07, ry: q.ry, s: k });
    if (q.t === 'coquille') {
      // Coquille Saint-Jacques côtelée en éventail + petite charnière
      l.ajoute(forme.boite(0.11, 0.032, 0.055, 0.014, 1), q.tons[0], { y: 0.016, z: -0.09 });
      for (let i = -2; i <= 2; i++) {
        const a = i * 0.26;
        const long = 1.0 - Math.abs(i) * 0.11;
        l.ajoute(forme.sphere(0.055, 8), i % 2 === 0 ? q.tons : [q.tons[0], '#fff8f0'], {
          x: Math.sin(a) * 0.068,
          y: 0.024 + (2 - Math.abs(i)) * 0.004,
          z: Math.cos(a) * 0.03 - 0.02,
          rx: 0.08,
          ry: a,
          sx: 0.62,
          sy: 0.48,
          sz: 1.95 * long,
        });
      }
    } else if (q.t === 'conque') {
      // Coquillage spiralé allongé (conque / turritelle)
      const spires: [number, number, number][] = [
        [-0.075, 0.058, 1.3],
        [-0.01, 0.048, 1.15],
        [0.046, 0.037, 1.05],
        [0.092, 0.025, 1.0],
        [0.126, 0.015, 0.9],
      ];
      spires.forEach(([x, r, sx], idx) => {
        l.ajoute(forme.sphere(r, 9), idx % 2 === 0 ? q.tons : [q.tons[0], '#fff4e4'], {
          x,
          y: r * 0.72,
          sx,
          sy: 0.88,
          sz: 0.92,
        });
      });
      // Petite lèvre nacrée à l'ouverture
      l.ajoute(forme.sphere(0.044, 8), '#fff3e2', { x: -0.092, y: 0.034, z: 0.026, sx: 1.15, sy: 0.65, sz: 0.72 });
    } else if (q.t === 'palourde') {
      // Palourde bombée nacrée avec crête douce
      l.ajoute(forme.sphere(0.105, 11), q.tons, { y: 0.03, sx: 1.18, sy: 0.56, sz: 0.96 });
      l.ajoute(forme.sphere(0.068, 9), [q.tons[1], '#fffaf5'], { y: 0.052, z: -0.02, sx: 1.08, sy: 0.42, sz: 0.85 });
      l.ajoute(forme.sphere(0.042, 8), q.tons[0], { y: 0.022, z: -0.088, sx: 1.15, sy: 0.65, sz: 0.7 });
    } else {
      // Étoile de mer potelée à 5 branches
      l.ajoute(forme.sphere(0.068, 10), q.tons, { y: 0.028, sy: 0.58 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const dx = Math.sin(a);
        const dz = Math.cos(a);
        l.ajoute(forme.sphere(0.044, 8), q.tons, { x: dx * 0.075, y: 0.024, z: dz * 0.075, ry: a, sx: 0.76, sy: 0.54, sz: 1.55 });
        l.ajoute(forme.sphere(0.026, 7), q.tons[1], { x: dx * 0.132, y: 0.018, z: dz * 0.132, ry: a, sx: 0.72, sy: 0.48, sz: 1.2 });
        l.ajoute(forme.sphere(0.012, 6), '#fff4dc', { x: dx * 0.068, y: 0.046, z: dz * 0.068, sy: 0.6 });
      }
    }
  }
  return lot.mesh(materiauLot(), { contour: 0.006, ombre: true, recoit: true });
}
