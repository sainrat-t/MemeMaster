/**
 * Le coin reporter d'Erickson, au vidéoclub : la carte de ses voyages, ses photos qui sèchent, sa machine à écrire,
 * et le plateau de ses interviews. Le bureau ouvre son blog, Le Piquant ; le plateau est du décor, on peut seulement s'y asseoir.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOIS, BOIS_CLAIR, type Site } from './batiments';
import type { Obstacle } from './chemin';
import { courber } from './courbure';
import { forme, matrice, type Pose } from './lot';
import { tapisRond, tourne } from './meubles';
import { enseigne } from './panneaux';
import { point, toile } from './piece';
import { camera, chaiseRealisateur, projecteurStudio } from './repaire';
import type { PointAction, Siege } from './types';

const NOIR = '#3b2f33';
const LAITON = '#d9a441';
const CREME = '#fff6e2';
const ROUGE = '#c8322a';
const CUIR: [string, string] = ['#8a4f2c', '#b06c3f'];
/** Une seule image : la carte en haut, quatre photos en bas. */
const PLANCHE = { l: 512, h: 384, carte: 256, photo: 128 };

function dessiner(c: CanvasRenderingContext2D) {
  // La carte de l'archipel, et le trajet du ferry
  c.fillStyle = '#56c5d0';
  c.fillRect(0, 0, 512, 256);
  c.fillStyle = '#a5e3e4';
  for (let i = 0; i < 26; i++) c.fillRect((i * 83) % 500, 12 + ((i * 47) % 236), 16, 3);
  const iles: [number, number, number][] = [[62, 70, 30], [150, 176, 36], [232, 78, 32], [322, 184, 34], [404, 86, 38], [470, 200, 26]];
  c.strokeStyle = CREME;
  c.lineWidth = 6;
  c.setLineDash([14, 11]);
  c.beginPath();
  iles.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
  c.setLineDash([]);
  for (const [x, y, r] of iles) {
    for (const [ton, k] of [['#fbe6b2', 1], ['#79c65c', 0.76]] as const) {
      c.fillStyle = ton;
      c.beginPath();
      c.ellipse(x, y, r * k, r * k * 0.72, 0, 0, 7);
      c.fill();
    }
    c.fillStyle = CREME;
    c.fillRect(x - 9, y - 16, 18, 16);
    c.fillStyle = ROUGE;
    c.fillRect(x - 12, y - 22, 24, 8);
  }
  // Les photos : un cinéma, deux personnes devant, un autre ciel à chaque fois
  const tons = [['#8fd3f2', '#c98a2f', '#e0784a'], ['#ffd9b0', '#fff0d2', '#7f94ea'], ['#a8def0', '#8a8f9a', '#4aa79c'], ['#e9c6f0', '#c4545a', '#f2b53a']];
  tons.forEach(([ciel, invite, haut], i) => {
    const x = i * 128;
    c.fillStyle = '#fffdf6';
    c.fillRect(x, 256, 128, 128);
    c.save();
    c.beginPath();
    c.rect(x + 9, 264, 110, 88);
    c.clip();
    c.fillStyle = ciel;
    c.fillRect(x, 256, 128, 128);
    c.fillStyle = '#fff0d2';
    c.fillRect(x + 28, 284, 72, 60);
    c.fillStyle = ROUGE;
    c.fillRect(x + 22, 278, 84, 12);
    c.fillStyle = '#7b4d2f';
    c.fillRect(x + 54, 312, 20, 32);
    c.fillStyle = '#79c65c';
    c.fillRect(x, 338, 128, 30);
    for (const [dx, tete, corps] of [[-20, '#6b4a35', '#3f8f7a'], [20, invite, haut]] as const) {
      const cx = x + 64 + (i % 2 ? -dx : dx);
      c.fillStyle = corps;
      c.fillRect(cx - 10, 330, 20, 26);
      c.fillStyle = tete;
      c.beginPath();
      c.arc(cx, 322, 15, 0, 7);
      c.fill();
    }
    c.restore();
    c.fillStyle = '#b9a98f';
    c.fillRect(x + 34, 362, 60, 7);
  });
}

function images(s: Site, morceaux: (Pose & { l: number; h: number; u: number; v: number; ul: number; vh: number })[]) {
  const map = toile(PLANCHE.l, PLANCHE.h, dessiner, 1, 1);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const plans = morceaux.map(({ l, h, u, v, ul, vh, ...p }) => {
    const g = new THREE.PlaneGeometry(l, h);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (u + 1 + uv.getX(i) * (ul - 2)) / PLANCHE.l, 1 - (v + 1 + (1 - uv.getY(i)) * (vh - 2)) / PLANCHE.h);
    return g.applyMatrix4(matrice(p));
  });
  const m = new THREE.Mesh(mergeGeometries(plans), courber(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }), { trou: true }));
  m.frustumCulled = false;
  m.receiveShadow = true;
  return m;
}

/** Appareil à soufflet, son flash en coupelle. L'objectif regarde vers +z. */
function appareilPhoto(s: Site, p: Pose) {
  const a = tourne(s, p);
  a.dur.ajoute(forme.boite(0.34, 0.24, 0.13, 0.04), CUIR, { y: 0.13 });
  a.dur.ajoute(forme.boite(0.35, 0.06, 0.14, 0.02), LAITON, { y: 0.26 });
  for (let i = 0; i < 3; i++) a.dur.ajoute(forme.boite(0.19 - i * 0.025, 0.18 - i * 0.025, 0.04, 0.012, 1), NOIR, { y: 0.13, z: 0.085 + i * 0.04 });
  a.fin.ajoute(forme.cylindre(0.062, 0.062, 0.05, 16), LAITON, { y: 0.13, z: 0.21, rx: Math.PI / 2 });
  a.fin.ajoute(forme.cylindre(0.042, 0.042, 0.02, 14), '#9fd4dc', { y: 0.13, z: 0.24, rx: Math.PI / 2 });
  a.dur.ajoute(forme.cylindre(0.022, 0.022, 0.34, 8), '#8d8d96', { x: 0.21, y: 0.26 });
  a.dur.ajoute(forme.cylindre(0.13, 0.05, 0.07, 18), '#d8dbe2', { x: 0.21, y: 0.46, z: 0.04, rx: Math.PI / 2 });
  a.ampoule.ajoute(forme.sphere(0.035, 8), '#fff6da', { x: 0.21, y: 0.46, z: 0.085 });
}

function machineAEcrire(s: Site, p: Pose) {
  const m = tourne(s, p);
  m.dur.ajoute(forme.boite(0.5, 0.12, 0.42, 0.04), ['#3f7f7a', '#5fa39b'], { y: 0.07 });
  m.dur.ajoute(forme.boite(0.46, 0.15, 0.18, 0.05), ['#3f7f7a', '#5fa39b'], { y: 0.17, z: -0.1 });
  m.dur.ajoute(forme.cylindre(0.045, 0.045, 0.6, 12), NOIR, { y: 0.27, z: -0.12, rz: Math.PI / 2 });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) m.fin.ajoute(forme.cylindre(0.024, 0.024, 0.025, 8), CREME, { x: (i - 2.5) * 0.068 + (r % 2) * 0.02, y: 0.145 - r * 0.004, z: 0.03 + r * 0.062 });
  // La page en cours : des lignes, trop petites pour être lues
  const f = tourne(m, { y: 0.41, z: -0.15, rx: -0.2 });
  f.fin.ajoute(forme.boite(0.32, 0.3, 0.012, 0.004, 1), '#fffdf6', {});
  for (let i = 0; i < 4; i++) f.fin.ajoute(forme.boite(i === 3 ? 0.12 : 0.23, 0.018, 0.006, 0.002, 1), '#7a6a5c', { x: i === 3 ? -0.055 : 0, y: 0.09 - i * 0.055, z: 0.009 });
}

/** `x`, `z` : milieu du bureau. Le coin s'étend devant lui, vers +z. Rend le point qui ouvre le blog. */
export function coinReporter(s: Site, x: number, z: number, obstacles: Obstacle[], sieges: Siege[]): PointAction {
  const b = tourne(s, { x, z });
  b.dur.ajoute(forme.boite(1.76, 0.08, 0.74, 0.03), BOIS_CLAIR, { y: 0.76 });
  b.dur.ajoute(forme.boite(0.5, 0.68, 0.62, 0.04), BOIS, { x: 0.58, y: 0.36 });
  for (let i = 0; i < 2; i++) {
    b.fin.ajoute(forme.boite(0.42, 0.27, 0.03, 0.02, 1), '#a9744a', { x: 0.58, y: 0.21 + i * 0.31, z: 0.315 });
    b.fin.ajoute(forme.sphere(0.03, 8), LAITON, { x: 0.58, y: 0.21 + i * 0.31, z: 0.345 });
  }
  for (const d of [-1, 1]) b.dur.ajoute(forme.boite(0.08, 0.72, 0.08, 0.02, 1), BOIS, { x: -0.8, y: 0.37, z: d * 0.28 });

  // Son panneau : la carte, punaisée
  b.dur.ajoute(forme.boite(1.72, 0.86, 0.07, 0.03), BOIS, { y: 1.23, z: -0.32 });
  for (const [dx, dy] of [[-0.75, 0.34], [0.75, 0.34], [-0.75, -0.34], [0.75, -0.34]]) b.fin.ajoute(forme.sphere(0.028, 8), '#ffcf3f', { x: dx, y: 1.23 + dy, z: -0.265 });

  // Le nom de son blog, tenu par les deux montants
  b.dur.ajoute(forme.boite(1.5, 0.36, 0.1, 0.08), '#ffcf3f', { y: 2.38, z: -0.32 });
  s.pose(enseigne('LE PIQUANT', 1.36, 0.3, { fond: null, encre: '#1f2a4d', taille: 0.8 }), x, 2.38, z - 0.265);

  // Le fil où sèchent les photos
  for (const c of [-1, 1]) b.dur.ajoute(forme.cylindre(0.026, 0.026, 0.62, 8), BOIS_CLAIR, { x: c * 0.83, y: 1.9, z: -0.32 });
  const creux = (dx: number) => 2.14 - 0.1 * (1 - (dx / 0.83) ** 2);
  for (let i = 0; i < 8; i++) {
    const [a, c] = [i, i + 1].map((k) => -0.83 + (k * 1.66) / 8);
    b.fin.ajoute(forme.cylindre(0.009, 0.009, 1, 5), CREME, { x: (a + c) / 2, y: (creux(a) + creux(c)) / 2, z: -0.32, rz: Math.atan2(creux(c) - creux(a), c - a) - Math.PI / 2, sy: Math.hypot(c - a, creux(c) - creux(a)) + 0.01 });
  }
  const photos = [-0.58, -0.2, 0.19, 0.57].map((dx, i) => {
    const rz = [0.05, -0.04, 0.03, -0.06][i];
    b.fin.ajoute(forme.boite(0.035, 0.08, 0.035, 0.01, 1), ROUGE, { x: dx, y: creux(dx) - 0.01, z: -0.31 });
    return { x: x + dx, y: creux(dx) - 0.18, z: z - 0.3, rz, l: 0.3, h: 0.3, u: i * PLANCHE.photo, v: PLANCHE.carte, ul: PLANCHE.photo, vh: PLANCHE.photo };
  });
  s.pose(images(s, [{ x, y: 1.23, z: z - 0.28, l: 1.58, h: 0.74, u: 0, v: 0, ul: 512, vh: 240 }, ...photos]), 0, 0, 0);

  machineAEcrire(b, { x: -0.42, y: 0.8, z: 0.06, ry: 0.12 });
  appareilPhoto(b, { x: 0.2, y: 0.8, z: 0.06, ry: -0.25 });
  // Lampe rouge du labo
  b.dur.ajoute(forme.cylindre(0.09, 0.11, 0.05, 16), NOIR, { x: 0.68, y: 0.82, z: -0.06 });
  b.dur.ajoute(forme.cylindre(0.016, 0.016, 0.26, 8), LAITON, { x: 0.68, y: 0.95, z: -0.06 });
  b.ampoule.ajoute(forme.cylindre(0.07, 0.13, 0.16, 16), ['#ff5a45', '#ff8f6e'], { x: 0.68, y: 1.12, z: -0.06 });
  // Pellicules
  for (const [dx, dz, t] of [[0.56, 0.24, '#f2b53a'], [0.7, 0.2, '#4aa79c']] as const) b.dur.ajoute(forme.cylindre(0.045, 0.045, 0.11, 12), [t, t], { x: dx, y: 0.855, z: dz });
  obstacles.push({ type: 'boite', x0: x - 0.92, x1: x + 0.92, z0: z - 0.42, z1: z + 0.4 });

  // Sous le bureau, sa valise de voyage couverte d'autocollants
  const v = tourne(s, { x: x - 0.2, z: z + 0.16, ry: 0.1 });
  v.dur.ajoute(forme.boite(0.68, 0.5, 0.24, 0.06), CUIR, { y: 0.27 });
  for (const c of [-1, 1]) v.dur.ajoute(forme.boite(0.07, 0.52, 0.26, 0.02, 1), '#6b3b22', { x: c * 0.21, y: 0.27 });
  v.dur.ajoute(forme.tore(0.08, 0.018, 16), '#6b3b22', { y: 0.53 });
  v.fin.ajoute(forme.cylindre(0.075, 0.075, 0.012, 18), '#4aa79c', { x: -0.02, y: 0.36, z: 0.122, rx: Math.PI / 2 });
  v.fin.ajoute(forme.boite(0.15, 0.1, 0.012, 0.004, 1), '#ffcf3f', { x: 0.03, y: 0.18, z: 0.122, rz: 0.2 });

  // Les journaux de la semaine, ficelés, au pied du bureau
  const j = tourne(s, { x: x + 1.24, z: z + 0.1, ry: -0.2 });
  for (let i = 0; i < 6; i++) j.dur.ajoute(forme.boite(0.36, 0.055, 0.28, 0.012, 1), i % 2 ? '#e9dfc8' : CREME, { y: 0.03 + i * 0.056, ry: ((i % 3) - 1) * 0.06 });
  j.fin.ajoute(forme.boite(0.03, 0.35, 0.3, 0.008, 1), ROUGE, { y: 0.172 });
  obstacles.push({ type: 'rond', x: x + 1.24, z: z + 0.1, r: 0.24 });

  // Le plateau de l'interview, comme à la télé (`interview.ts`) : la chaise verte d'Erickson, la rouge de l'invité
  const [xi, zi] = [x + 1.85, z + 2.3];
  tapisRond(s, xi, zi, 1.5, [ROUGE, '#d8483d']);
  chaiseRealisateur(s, xi - 0.72, zi - 0.1, 0.5, ['#2f6f4c', '#4f9a6c'], obstacles, sieges);
  chaiseRealisateur(s, xi + 0.72, zi - 0.1, -0.5, ['#a8424a', '#cf646a'], obstacles, sieges);
  camera(s, xi - 1.75, zi + 1.35, Math.atan2(1.75, -1.35), obstacles);
  projecteurStudio(s, xi + 1.75, zi - 1.0, Math.atan2(-1.75, 1.0), obstacles);

  const p = point('boxoffice', x, z + 0.95, 0.95, 2.56, 1.1);
  p.ancre = [x, 2.62, z - 0.3];
  p.boite.min.z = z - 0.42;
  p.boite.max.z = z + 0.42;
  return p;
}
