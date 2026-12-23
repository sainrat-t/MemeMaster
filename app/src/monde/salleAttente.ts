/** La poste : chaises d'attente, stands de colis et file en serpentin. */
import * as THREE from 'three';
import { BOIS, BOIS_CLAIR, auvent, type Site } from './batiments';
import type { Obstacle } from './chemin';
import { forme, hasard, type Couleur } from './lot';
import { tourne } from './meubles';
import type { Siege } from './types';

const LAITON = '#e4b65b';
const ACIER: Couleur = ['#8f98a6', '#bcc5d0'];

/** Chaises coques sur une même poutre, alignées le long de leur axe x, face vers +z. */
export function chaisesAttente(s: Site, x: number, z: number, dir: number, n: number, tons: [string, string][], obstacles: Obstacle[], sieges: Siege[]) {
  const pas = 0.82;
  const f = tourne(s, { x, z, ry: dir });
  const l = n * pas;
  f.dur.ajoute(forme.boite(l - 0.2, 0.07, 0.09, 0.02, 1), ACIER, { y: 0.22, z: -0.04 });
  for (const c of [-1, 1]) {
    f.dur.ajoute(forme.boite(0.07, 0.2, 0.08, 0.02, 1), ACIER, { x: c * (l / 2 - 0.4), y: 0.12, z: -0.04 });
    f.dur.ajoute(forme.boite(0.08, 0.05, 0.6, 0.02, 1), ACIER, { x: c * (l / 2 - 0.4), y: 0.03 });
  }
  for (let i = 0; i < n; i++) {
    const dx = (i - (n - 1) / 2) * pas;
    const ton = tons[i % tons.length];
    f.dur.ajoute(forme.boite(0.68, 0.1, 0.6, 0.05), ton, { x: dx, y: 0.31, z: 0.03 });
    f.dur.ajoute(forme.boite(0.68, 0.56, 0.1, 0.05), ton, { x: dx, y: 0.62, z: -0.28, rx: -0.12 });
    sieges.push({ x: x + Math.cos(dir) * dx, z: z - Math.sin(dir) * dx, dir, y: 0.36 });
  }
  const cote = Math.abs(Math.sin(dir)) > 0.5;
  const dx = cote ? 0.38 : l / 2;
  const dz = cote ? l / 2 : 0.38;
  obstacles.push({ type: 'boite', x0: x - dx, x1: x + dx, z0: z - dz, z1: z + dz });
}

const CARTONS = ['#d8b07a', '#c9995f', '#e0bd8a'];
const PAPIERS = ['#e88a7c', '#8fcabb', '#f2c75c', '#9fb0ec', '#f0b0c6'];
const RUBANS = ['#fff6e2', '#e0544e', '#2f6f68', '#fff6e2', '#a93b45'];

/** Un colis ficelé ; les colis en papier de couleur ont un nœud. */
function colis(s: Site, p: { x: number; y: number; z: number; ry?: number }, l: number, h: number, prof: number, k: number) {
  const c = tourne(s, p);
  const cadeau = k % 3 !== 0;
  const ruban = cadeau ? RUBANS[k % 5] : '#fff0d2';
  c.dur.ajoute(forme.boite(l, h, prof, 0.03, 1), cadeau ? PAPIERS[k % 5] : CARTONS[k % 3], { y: h / 2 });
  c.fin.ajoute(forme.boite(l * 0.16, h + 0.012, prof + 0.012, 0.006, 1), ruban, { y: h / 2 });
  if (!cadeau) return;
  c.fin.ajoute(forme.boite(l + 0.012, h + 0.012, prof * 0.16, 0.006, 1), ruban, { y: h / 2 });
  for (const d of [-1, 1]) c.fin.ajoute(forme.sphere(0.055, 8), ruban, { x: d * 0.055, y: h + 0.035, rz: d * 0.5, sy: 0.6 });
}

/** Le stand de colis, contre le mur : gradins garnis et auvent. Sans enseigne : c'est du décor, on n'y achète rien. Origine au pied du mur. */
export function standColis(s: Site, x: number, l: number) {
  const m = tourne(s, { x });
  const al = hasard(6);
  m.dur.ajoute(forme.boite(l, 2.2, 0.1, 0.04), '#6b7420', { y: 1.1, z: 0.12 });
  for (const c of [-1, 1]) m.dur.ajoute(forme.boite(0.1, 2.5, 0.1, 0.03), BOIS_CLAIR, { x: (c * l) / 2, y: 1.25, z: 0.62 });
  for (let e = 0; e < 3; e++) {
    const y = 0.42 + e * 0.52;
    const z = 0.94 - e * 0.27;
    m.dur.ajoute(forme.boite(l, y, 0.42, 0.04), e % 2 ? BOIS : BOIS_CLAIR, { y: y / 2, z });
    m.fin.ajoute(forme.boite(l - 0.08, 0.09, 0.02, 0.01, 1), '#fffbe9', { y: y - 0.09, z: z + 0.215 });
    const n = 5;
    for (let i = 0; i < n; i++) {
      const t = 0.3 + al() * 0.12;
      colis(m, { x: -l / 2 + ((i + 0.5) * l) / n, y, z, ry: (al() - 0.5) * 0.35 }, t, t * (0.6 + al() * 0.35), 0.3, i * 2 + e * 3 + 1);
    }
  }
  auvent(m, 0, 2.86, 0.14, l + 0.2, 0.9, ['#e88a7c', '#fffbe9']);
}

/** L'îlot des colis à emporter : une table garnie, visible des deux côtés. */
export function ilotColis(s: Site, x: number, z: number, obstacles: Obstacle[]) {
  const m = tourne(s, { x, z });
  m.dur.ajoute(forme.boite(1.7, 0.5, 0.86, 0.07), ['#8c9726', '#b3bf33'], { y: 0.25 });
  m.dur.ajoute(forme.boite(1.86, 0.09, 1.0, 0.04), BOIS_CLAIR, { y: 0.54 });
  for (let i = 0; i < 3; i++) m.fin.ajoute(forme.boite(0.42, 0.28, 0.03, 0.02, 1), '#fffbe9', { x: (i - 1) * 0.54, y: 0.26, z: 0.43 });
  colis(m, { x: -0.55, y: 0.585, z: -0.05, ry: 0.1 }, 0.54, 0.36, 0.46, 1);
  colis(m, { x: -0.55, y: 0.945, z: -0.05, ry: -0.25 }, 0.38, 0.26, 0.34, 5);
  colis(m, { x: 0.06, y: 0.585, z: 0.18, ry: -0.2 }, 0.4, 0.24, 0.34, 7);
  colis(m, { x: 0.08, y: 0.585, z: -0.24, ry: 0.2 }, 0.42, 0.38, 0.32, 3);
  colis(m, { x: 0.58, y: 0.585, z: 0.02, ry: 0.15 }, 0.44, 0.3, 0.42, 4);
  colis(m, { x: 0.58, y: 0.885, z: 0.02, ry: 0.5 }, 0.3, 0.2, 0.26, 8);
  obstacles.push({ type: 'boite', x0: x - 0.93, x1: x + 0.93, z0: z - 0.5, z1: z + 0.5 });
}

function poteau(s: Site, x: number, z: number) {
  s.dur.ajoute(forme.cylindre(0.15, 0.18, 0.06, 16), '#c99a3e', { x, y: 0.03, z });
  s.dur.ajoute(forme.cylindre(0.04, 0.04, 0.78, 10), LAITON, { x, y: 0.43, z });
  s.dur.ajoute(forme.sphere(0.075, 12), '#f5d180', { x, y: 0.85, z });
}

function cordon(s: Site, a: [number, number], b: [number, number]) {
  const n = 8;
  const pt = (i: number) => {
    const u = i / n;
    return new THREE.Vector3(a[0] + (b[0] - a[0]) * u, 0.75 - Math.sin(u * Math.PI) * 0.2, a[1] + (b[1] - a[1]) * u);
  };
  for (let i = 0; i < n; i++) {
    const p = pt(i);
    const d = pt(i + 1).sub(p);
    const c = p.clone().addScaledVector(d, 0.5);
    tourne(s, { x: c.x, y: c.y, z: c.z, ry: Math.atan2(d.x, d.z) }).dur.ajoute(forme.cylindre(0.034, 0.034, 1, 8), '#c3423f', { rx: Math.acos(d.y / d.length()), sy: d.length() * 1.06 });
  }
}

/**
 * La file en serpentin : trois couloirs de 1,2 m, une entrée au sud-ouest, une sortie devant le comptoir.
 * Rien n'oblige le joueur à la suivre. Rend les places de ceux qui attendent, de la tête à la queue.
 */
export function serpentin(s: Site, x0: number, x1: number, z0: number, obstacles: Obstacle[]): { x: number; z: number; dir: number }[] {
  const C = 1.2;
  const passage = 1.3;
  const lignes: [number, number, number, number][] = [
    [x0, z0, x1 - passage, z0],
    [x0 + passage, z0 + C, x1, z0 + C],
    [x0, z0 + 2 * C, x1 - passage, z0 + 2 * C],
    [x0, z0 + 3 * C, x1, z0 + 3 * C],
    // Le côté fermé, entre l'entrée et le premier couloir
    [x0, z0, x0, z0 + 2 * C],
  ];
  const vus = new Set<string>();
  for (const [ax, az, bx, bz] of lignes) {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.2));
    const pts = Array.from({ length: n + 1 }, (_, i): [number, number] => [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n]);
    pts.forEach((p, i) => {
      const cle = p.map((v) => v.toFixed(2)).join();
      if (!vus.has(cle)) poteau(s, p[0], p[1]);
      vus.add(cle);
      if (i) cordon(s, pts[i - 1], p);
    });
    obstacles.push({ type: 'boite', x0: ax - 0.05, x1: bx + 0.05, z0: az - 0.05, z1: bz + 0.05 });
  }
  // Le sens de la marche, au sol : vers l'est, puis l'ouest, puis l'est
  const m = (x0 + x1) / 2;
  s.fin.ajoute(forme.boite(x1 - x0 - 0.1, 0.02, 3 * C - 0.1, 0.01, 1), '#dfe3a0', { x: m, y: 0.012, z: z0 + 1.5 * C });
  const fleche = new THREE.CircleGeometry(0.17, 3);
  for (let r = 0; r < 3; r++) for (const d of [-1.3, 0, 1.3]) s.fin.ajoute(fleche, '#a9b52c', { x: m + d, y: 0.03, z: z0 + (r + 0.5) * C, rx: -Math.PI / 2, rz: r === 1 ? Math.PI : 0 });
  const est = Math.PI / 2;
  return [
    { x: x1 - 0.75, z: z0 + 0.6, dir: Math.PI },
    { x: m - 0.3, z: z0 + 0.6, dir: est },
    { x: m + 0.5, z: z0 + C + 0.6, dir: -est },
    { x: m - 0.4, z: z0 + 2 * C + 0.6, dir: est },
  ];
}
