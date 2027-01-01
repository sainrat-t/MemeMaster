/** L'escalier de service du bureau, en métal, qui monte à la cabine d'Émile. Ni tapis, ni velours : c'est un accès technique. Le joueur le gravit pour de vrai (`hauteurEscalier`). */
import * as THREE from 'three';
import type { Site } from './batiments';
import type { Obstacle } from './chemin';
import { courber } from './courbure';
import { forme } from './lot';
import { tourne } from './meubles';
import { lueurs } from './repaire';
import type { PointAction } from './types';

/** Contre le mur de droite, vers le fond : `n` marches, puis un palier devant la porte. */
const E = { x: 4.4, l: 1.4, palier: 1.35, n: 9, h: 0.26, giron: 0.31 };
const HAUT = E.n * E.h;
const BAS_Z = E.palier + (E.n - 1) * E.giron;
const LAITON = '#d9a441';
const JAUNE = '#e3b23c';
const TOLE: [string, string] = ['#7c8796', '#97a2b1'];
const ACIER: [string, string] = ['#4c5765', '#66727f'];

/** Hauteur du sol : les marches, le palier, sinon le parquet. */
export function hauteurEscalier(x: number, z: number): number {
  if (Math.abs(x - E.x) > E.l / 2 || z > BAS_Z) return 0;
  return z <= E.palier ? HAUT : HAUT - Math.ceil((z - E.palier) / E.giron) * E.h;
}

export const surEscalier = (x: number, z: number) => hauteurEscalier(x, z) > 0;

/** Rend le point d'action, et de quoi faire vaciller le filet de lumière qui passe par la porte. */
export function escalierCabine(s: Site, obstacles: Obstacle[]): { point: PointAction; maj: (t: number) => void } {
  const { x, l } = E;
  const g = x - l / 2 + 0.06;
  const d = x + l / 2 - 0.06;
  // Marches de tôle, à claire-voie : quatre stries antidérapantes et un nez jaune, usé au milieu
  const marche = (y: number, z0: number, z1: number, stries: number) => {
    const z = (z0 + z1) / 2;
    const p = z1 - z0;
    s.dur.ajoute(forme.boite(l - 0.12, 0.06, p + 0.03, 0.015, 1), TOLE, { x, y: y - 0.03, z });
    for (let i = 0; i < stries; i++) s.fin.ajoute(forme.boite(l - 0.3, 0.012, 0.022, 0.004, 1), '#aab3c0', { x, y: y + 0.004, z: z0 + ((i + 0.6) * p) / (stries + 0.6) });
    for (const c of [-1, 1]) s.fin.ajoute(forme.boite((l - 0.52) / 2, 0.035, 0.05, 0.01, 1), JAUNE, { x: x + c * ((l - 0.52) / 4 + 0.19), y: y - 0.008, z: z1 });
    s.fin.ajoute(forme.boite(0.4, 0.034, 0.048, 0.01, 1), '#b9a77a', { x, y: y - 0.009, z: z1 });
  };
  marche(HAUT, 0, E.palier, 9);
  for (let i = 1; i < E.n; i++) marche(HAUT - i * E.h, E.palier + (i - 1) * E.giron, E.palier + i * E.giron, 2);

  // Les limons, le cadre du palier et ses poteaux
  const pente = Math.atan2(E.h, E.giron);
  const long = Math.hypot(BAS_Z - E.palier, HAUT - E.h);
  for (const c of [g, d]) {
    s.dur.ajoute(forme.boite(0.08, 0.2, long + 0.3, 0.02, 1), ACIER, { x: c, y: HAUT / 2 - 0.02, z: (E.palier + BAS_Z) / 2, rx: pente });
    s.dur.ajoute(forme.boite(0.08, 0.2, E.palier, 0.02, 1), ACIER, { x: c, y: HAUT - 0.14, z: E.palier / 2 });
    s.dur.ajoute(forme.boite(0.1, HAUT - 0.2, 0.1, 0.02, 1), ACIER, { x: c, y: (HAUT - 0.2) / 2, z: E.palier - 0.12 });
    s.fin.ajoute(forme.boite(0.24, 0.03, 0.24, 0.01, 1), ACIER[0], { x: c, y: 0.015, z: E.palier - 0.12 });
  }
  s.dur.ajoute(forme.boite(l - 0.1, 0.2, 0.06, 0.02, 1), ACIER, { x, y: HAUT - 0.17, z: E.palier - 0.02 });

  // Le garde-corps, en tube : une main courante et une lisse
  const tube = (y0: number, z0: number, y1: number, z1: number, r: number, ton: string) =>
    s.dur.ajoute(forme.cylindre(r, r, Math.hypot(y1 - y0, z1 - z0), 10), ton, { x: g, y: (y0 + y1) / 2, z: (z0 + z1) / 2, rx: Math.atan2(z1 - z0, y1 - y0) });
  const zp = BAS_Z - E.giron / 2;
  const zh = E.palier + E.giron / 2;
  for (const [dy, r, ton] of [[0.92, 0.042, JAUNE], [0.48, 0.026, ACIER[1]]] as const) {
    tube(HAUT + dy, 0.1, HAUT + dy, E.palier - 0.1, r, ton);
    tube(HAUT + dy, E.palier - 0.1, HAUT - E.h + dy, zh, r, ton);
    tube(HAUT - E.h + dy, zh, E.h + dy, zp, r, ton);
    for (const [y, z] of [[HAUT, E.palier - 0.1], [HAUT - E.h, zh], [E.h, zp]]) s.dur.ajoute(forme.sphere(r, 10), ton, { x: g, y: y + dy, z });
  }
  tube(0, zp, E.h + 0.92, zp, 0.036, ACIER[1]);
  for (const i of [3, 5]) tube(HAUT - i * E.h, E.palier + (i - 0.5) * E.giron, HAUT - i * E.h + 0.92, E.palier + (i - 0.5) * E.giron, 0.03, ACIER[1]);
  for (const z of [0.1, E.palier - 0.1]) tube(HAUT, z, HAUT + 0.92, z, 0.03, ACIER[1]);

  // La porte de service, à peine entrouverte : un filet de lumière, rien d'autre à voir
  const p = tourne(s, { x, y: HAUT });
  p.dur.ajoute(forme.boite(1.2, 2.0, 0.14, 0.03), ACIER, { y: 1.0, z: 0.03 });
  const filet = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 1.86), courber(new THREE.MeshBasicMaterial({ color: '#ffe2a8' })));
  s.pose(filet, x, HAUT + 0.94, 0.107);
  const v = tourne(p, { x: 0.49, z: 0.13, ry: 0.24 });
  v.dur.ajoute(forme.boite(0.97, 1.86, 0.07, 0.02), ['#3f5f7c', '#557a9b'], { x: -0.485, y: 0.94 });
  v.fin.ajoute(forme.boite(0.78, 0.7, 0.02, 0.02, 1), '#4a6c8b', { x: -0.485, y: 1.38, z: 0.035 });
  v.fin.ajoute(forme.boite(0.78, 0.5, 0.02, 0.02, 1), '#4a6c8b', { x: -0.485, y: 0.62, z: 0.035 });
  // Plaque de propreté, poignée
  v.fin.ajoute(forme.boite(0.86, 0.2, 0.02, 0.01, 1), '#aab3c0', { x: -0.485, y: 0.16, z: 0.036 });
  v.fin.ajoute(forme.boite(0.09, 0.24, 0.02, 0.01, 1), '#aab3c0', { x: -0.86, y: 0.96, z: 0.04 });
  v.dur.ajoute(forme.cylindre(0.022, 0.022, 0.2, 8), LAITON, { x: -0.79, y: 0.99, z: 0.09, rz: Math.PI / 2 });
  // La lampe grillagée, à côté
  p.dur.ajoute(forme.boite(0.34, 0.1, 0.12, 0.03), ACIER, { x: -0.84, y: 1.52, z: 0.06 });
  p.ampoule.ajoute(forme.sphere(0.12, 14), '#ffe6a6', { x: -0.84, y: 1.52, z: 0.13, sx: 1.2, sy: 0.75 });
  for (const c of [-1, 0, 1]) p.fin.ajoute(forme.tore(0.12, 0.012, 14, Math.PI), ACIER[0], { x: -0.84 + c * 0.09, y: 1.52, z: 0.13, rx: Math.PI / 2, ry: 0, rz: Math.PI / 2 });
  const sol = lueurs(s, [
    { x: x - 0.84, y: HAUT + 1.52, z: 0.035, r: 0.85, ton: '#ffcf8a' },
    { x: x - 0.4, y: HAUT + 0.02, z: 0.42, rx: -Math.PI / 2, r: 0.36, ton: '#ffe2b0' },
  ], 0.45);

  // Une cassette oubliée sur une marche, contre le mur
  s.dur.ajoute(forme.boite(0.24, 0.08, 0.2, 0.02, 1), '#33292f', { x: x + 0.53, y: 3 * E.h + 0.04, z: BAS_Z - 2.5 * E.giron, ry: 0.3 });
  s.fin.ajoute(forme.boite(0.16, 0.012, 0.09, 0.004, 1), '#fff6e2', { x: x + 0.53, y: 3 * E.h + 0.085, z: BAS_Z - 2.5 * E.giron, ry: 0.3 });

  // Le garde-corps : on monte par le bas, pas par le côté
  obstacles.push({ type: 'boite', x0: x - l / 2 - 0.04, x1: x - l / 2 + 0.1, z0: 0, z1: BAS_Z + 0.08 });
  return {
    // La bulle ne sort qu'en haut, sur le palier (demande de l'utilisateur) ; d'en bas, toucher l'escalier le fait monter
    point: {
      id: 'projection', x, z: 0.75, r: 0.65,
      ancre: [x, HAUT + 2.12, 0.2],
      boite: new THREE.Box3(new THREE.Vector3(x - l / 2, 0, -0.3), new THREE.Vector3(x + l / 2 + 0.1, HAUT + 2.1, BAS_Z + 0.1)),
    },
    maj: (t) => {
      const plan = Math.floor(t * 0.8);
      const k = 0.8 + ((plan * 7) % 5) * 0.05 + Math.sin(t * 21) * 0.015;
      filet.material.color.set(['#fff0c8', '#ffe2a8', '#ffd9b0'][plan % 3]).multiplyScalar(k);
      sol.opacity = k * 0.5;
    },
  };
}
