/**
 * La cabine d'Émile, au-dessus des salles : une longue pièce, cinq magnétoscopes-projecteurs, cinq hublots.
 * On y monte par l'escalier du bureau. Tout y est VHS : ni bobine, ni pellicule.
 * Chaque machine a son histoire (`HISTOIRES`) ; Émile vit à gauche, il répare à droite, et fait sa ronde (`etapes`).
 * Un projecteur ne tourne que si sa salle a un film.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dessinerLogo, TONS_LOGO } from '../components/cabine/traceSubBadger';
import { BOIS, BOIS_CLAIR, site, type Site } from './batiments';
import { carton, feuille, pile } from './bazar';
import type { Obstacle } from './chemin';
import { courber } from './courbure';
import { chaussette, echarpe, litDefait, oreiller, parapluie, patchwork, tenueSurCintre } from './etoffe';
import { TEINTES } from './interieurs';
import { Lot, forme, hasard, materiauLot, matrice, type Couleur } from './lot';
import { lieu } from './maisons';
import { CASSETTES, etagere, fauteuil, plante, rangee, tapisRond, tourne, verre } from './meubles';
import { EcranSalle, enseigne } from './panneaux';
import { boiseries, chantier, paillasson, piece, toile } from './piece';
import { gueridon, lueurs } from './repaire';
import { type PointAction, aLaffiche, type Etape, type Lieu, type Siege } from './types';

export type Num = 1 | 2 | 3 | 4 | 5;
type P3 = [number, number, number];
const NUMS: Num[] = [1, 2, 3, 4, 5];

const L = 25;
const PROF = 7.4;
const H = 6.2;
/** Écart entre deux projecteurs. Le troisième est face à l'entrée. */
const ECART = 3.6;
export const xDe = (n: number) => (n - 3) * ECART;
/** Les machines, assez loin du mur pour qu'on voie leur faisceau. */
export const ZM = 2.15;
const HUBLOT = { y: 2.62, l: 1.5, h: 0.92 };
/** Le bout de l'objectif, dans le repère de la pièce : le faisceau part de là. */
export const PIVOT = { y: 1.9, z: ZM - 0.4 };
const VISEE = Math.atan2(HUBLOT.y - PIVOT.y, PIVOT.z);
const BOUT = { y: PIVOT.y + Math.sin(VISEE) * 0.62, z: PIVOT.z - Math.cos(VISEE) * 0.62 };

const NOIR = '#33292f';
const CREME = '#fff6e2';
const LAITON = '#d9a441';
const BORDEAUX: [string, string] = ['#7a2130', '#a63a48'];
const ARDOISE: [string, string] = ['#33506d', '#4b6b8c'];
const METAL: [string, string] = ['#8a93a6', '#b9c1d0'];
const BANDE = '#3a2622';

export const tube = (pts: P3[], r: number, n = 26) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 7, false);

// ------------------------------------------------------------------ murs et sol
/** Briques peintes en bleu nuit : une cabine est sombre, pour ne pas éclairer les salles. */
export const briques = (rx: number, ry: number, joint = '#33475a', tons = ['#486079', '#445b73', '#4d667f', '#41576e', '#4a637c'], eclat = '#5a7590') =>
  toile(512, 512, (c) => {
    const al = hasard(31);
    c.fillStyle = joint;
    c.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 8; i++) {
        // Le dernier rang de briques se raccorde au premier
        c.fillStyle = al() > 0.95 ? eclat : tons[((i + 8) % 8) * 3 % 5 === j % 5 ? 2 : (((i + 8) % 8) + j * 2) % 5];
        c.beginPath();
        c.roundRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28, 5);
        c.fill();
      }
  }, rx, ry);

/** Un seul plancher peint, usé là où Émile fait les cent pas depuis toujours. */
const plancher = () =>
  toile(2048, 606, (c) => {
    const u = 2048 / L;
    const al = hasard(8);
    const tons = ['#8a5f41', '#825839', '#93684a', '#7c5436'];
    const rang = 0.46 * u;
    for (let j = 0; j * rang < 606; j++)
      for (let x = -al() * 200; x < 2048; ) {
        const l = 150 + al() * 130;
        c.fillStyle = tons[Math.floor(al() * 4)];
        c.fillRect(x, j * rang, l, rang);
        c.fillStyle = 'rgba(45,24,12,.4)';
        c.fillRect(x, j * rang, 2.5, rang);
        c.fillStyle = 'rgba(45,24,12,.36)';
        c.fillRect(x, j * rang, l, 2.5);
        c.fillStyle = 'rgba(40,20,10,.5)';
        for (const [a, b] of [[9, 9], [9, rang - 8], [l - 8, 9], [l - 8, rang - 8]]) c.fillRect(x + a, j * rang + b, 2.5, 2.5);
        x += l;
      }
    const usure = (x: number, z: number, rx: number, rz: number, a: number) => {
      c.save();
      c.translate((x + L / 2) * u, z * u);
      c.scale(rx * u, rz * u);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(255,222,170,${a})`);
      g.addColorStop(0.55, `rgba(255,222,170,${a * 0.6})`);
      g.addColorStop(1, 'rgba(255,222,170,0)');
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    };
    usure(0, 3.85, 11.5, 0.75, 0.3);
    for (const n of NUMS) usure(xDe(n), 3.45, 1.0, 0.6, n === 4 ? 0.42 : 0.26);
    usure(0, 5.4, 0.9, 1.6, 0.22);
    usure(10.2, 1.7, 1.2, 0.7, 0.3);
  }, 1, 1);

// ------------------------------------------------------------------ ce qu'on voit par les hublots
/** La salle, plongée dans le noir. Teintée par la couleur de chaque salle. */
export const vueSalle = () =>
  toile(384, 236, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 236);
    g.addColorStop(0, '#2b2330');
    g.addColorStop(1, '#6a5c66');
    c.fillStyle = g;
    c.fillRect(0, 0, 384, 236);
    // Murs qui filent vers l'écran
    c.fillStyle = 'rgba(0,0,0,.28)';
    for (const [a, b] of [[0, 70], [384, 314]]) {
      c.beginPath();
      c.moveTo(a, 0);
      c.lineTo(b, 26);
      c.lineTo(b, 166);
      c.lineTo(a, 236);
      c.fill();
    }
    // Lueur de l'écran, puis les rangs
    const h = c.createRadialGradient(192, 92, 20, 192, 92, 190);
    h.addColorStop(0, 'rgba(255,240,205,.75)');
    h.addColorStop(1, 'rgba(255,240,205,0)');
    c.fillStyle = h;
    c.fillRect(0, 0, 384, 236);
    [[168, 11, 15, '#7d6a72'], [186, 9, 20, '#5e4e58'], [210, 7, 28, '#40333d']].forEach(([y, n, r, t]) => {
      c.fillStyle = t as string;
      for (let i = 0; i < (n as number); i++) {
        c.beginPath();
        c.roundRect(192 + (i - ((n as number) - 1) / 2) * (r as number) * 2.05 - (r as number) * 0.9, y as number, (r as number) * 1.8, 60, (r as number) * 0.5);
        c.fill();
      }
    });
  }, 1, 1);

/** Le public, de dos : des oreilles devant l'écran. La toile se répète, chaque salle en montre un autre bout. */
export const public_ = () =>
  toile(1024, 236, (c) => {
    c.fillStyle = '#1d151c';
    const al = hasard(77);
    const tete = (x: number, y: number, r: number, genre: number) => {
      const oreille = (dx: number, dy: number, rx: number, ry: number, a = 0) => {
        c.beginPath();
        c.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, a, 0, 7);
        c.fill();
      };
      oreille(0, 0, 1, 0.92);
      for (const k of [-1, 1]) {
        if (genre === 0) oreille(k * 0.42, -1.35, 0.24, 0.8, k * 0.14);
        else if (genre === 1) oreille(k * 0.72, -0.72, 0.4, 0.4);
        else if (genre === 2) {
          c.beginPath();
          c.moveTo(x + k * 0.95 * r, y - 0.2 * r);
          c.lineTo(x + k * 0.82 * r, y - 1.42 * r);
          c.lineTo(x + k * 0.12 * r, y - 0.8 * r);
          c.fill();
        } else oreille(k * 0.95, -0.7, 0.56, 0.6);
      }
      c.beginPath();
      c.roundRect(x - r * 0.9, y + r * 0.6, r * 1.8, r * 3, r * 0.7);
      c.fill();
    };
    for (let i = 0; i < 15; i++) if (al() > 0.3) tete(36 + i * 68, 178 + al() * 4, 17, Math.floor(al() * 4));
    for (let i = 0; i < 10; i++) if (al() > 0.45) tete(60 + i * 102, 212 + al() * 5, 25, Math.floor(al() * 4));
  }, 1, 1);

// ------------------------------------------------------------------ les magnétoscopes-projecteurs
export const COQUES: Record<Num, [string, string]> = {
  1: ['#c9b68d', '#efe2c0'],
  2: ['#8a93a6', '#c3cad6'],
  3: ['#3d3843', '#5f5867'],
  4: ['#8d6a55', '#b48e74'],
  5: ['#e4e0d6', '#fffdf6'],
};

/** Les deux bobines d'une cassette, de part et d'autre de sa fenêtre. */
export const MOYEUX = [-0.3, 0.3];
/** Où en est chaque film : 0, il commence ; 1, il finit. La 2 est rembobinée, la 4 a mâché sa bande dès le début. */
const AVANCE: Record<Num, number> = { 1: 0.86, 2: 0.03, 3: 0.42, 4: 0.17, 5: 0.66 };
/** Durée d'un film, en secondes, pour l'heure des magnétoscopes. */
const DUREE = 6600;
/** Rayon de la bande sur chaque bobine : ce qui quitte la gauche s'enroule à droite, la quantité totale ne change pas. */
const bobines = (n: Num): [number, number] => {
  const [vide, plein] = [0.092 ** 2, 0.226 ** 2];
  return [Math.sqrt(plein - (plein - vide) * AVANCE[n]), Math.sqrt(vide + (plein - vide) * AVANCE[n])];
};
export const BERCEAU = { y: 1.36, z: 0.2, rx: -0.14 };

/** `seul` : sans la gaine ni le câble, qui cacheraient l'écran dans le mini-jeu. */
export function magnetoscope(s: Site, n: Num, seul = false) {
  const m = tourne(s, { x: xDe(n), z: ZM });
  const [fonce, clair] = TEINTES[n];
  // Le meuble, aux couleurs de la salle, et les cassettes d'avance
  m.dur.ajoute(forme.boite(1.64, 0.12, 1.02, 0.04), NOIR, { y: 0.06 });
  m.dur.ajoute(forme.boite(1.56, 0.68, 1.0, 0.07), [fonce, clair], { y: 0.45 });
  m.fin.ajoute(forme.boite(1.3, 0.48, 0.03, 0.04), '#2b2024', { y: 0.45, z: 0.495 });
  rangee(m, -0.6, 0.6, 0.24, 0.47, n * 4);
  m.dur.ajoute(forme.boite(1.76, 0.08, 1.16, 0.035), BOIS_CLAIR, { y: 0.82 });
  // Le magnétoscope : fente, boutons, molettes. L'heure est peinte à part (`afficheurs`)
  m.dur.ajoute(forme.boite(1.6, 0.46, 1.0, 0.07), COQUES[n], { y: 1.1 });
  m.fin.ajoute(forme.boite(1.46, 0.34, 0.03, 0.05), n === 5 ? '#45424f' : NOIR, { y: 1.1, z: 0.495 });
  m.fin.ajoute(forme.boite(0.78, 0.11, 0.02, 0.02, 1), '#0f0b0e', { x: -0.27, y: 1.18, z: 0.512 });
  m.fin.ajoute(forme.boite(0.74, 0.03, 0.02, 0.01, 1), '#6b5f68', { x: -0.27, y: 1.225, z: 0.52 });
  ['#58c07a', '#fff0d2', '#fff0d2', '#fff0d2', '#e2534b'].forEach((t, i) =>
    m.fin.ajoute(forme.boite(0.12, 0.07, 0.05, 0.02, 1), t, { x: -0.6 + i * 0.155, y: 1.01, z: 0.515 }));
  for (const x of [0.36, 0.56]) {
    m.fin.ajoute(forme.cylindre(0.065, 0.07, 0.06, 16), LAITON, { x, y: 1.0, z: 0.53, rx: Math.PI / 2 });
    m.fin.ajoute(forme.boite(0.016, 0.055, 0.02, 0.005, 1), NOIR, { x, y: 1.015, z: 0.562 });
  }
  // La cassette, debout dans son berceau : on voit la bande défiler
  const b = tourne(m, BERCEAU);
  b.dur.ajoute(forme.boite(1.34, 0.12, 0.36, 0.05), COQUES[n], { y: 0.02 });
  for (const c of [-1, 1]) b.dur.ajoute(forme.boite(0.08, 0.3, 0.26, 0.03), LAITON, { x: c * 0.62, y: 0.15 });
  b.dur.ajoute(forme.boite(1.16, 0.68, 0.17, 0.045), ['#2f262c', '#463b43'], { y: 0.41 });
  b.fin.ajoute(forme.boite(0.96, 0.15, 0.02, 0.015, 1), CREME, { y: 0.635, z: 0.085 });
  b.fin.ajoute(forme.boite(0.96, 0.045, 0.022, 0.01, 1), clair, { y: 0.585, z: 0.086 });
  b.fin.ajoute(forme.boite(0.5, 0.03, 0.022, 0.01, 1), '#8a7a70', { x: -0.14, y: 0.66, z: 0.088 });
  bobines(n).forEach((r, k) => {
    const x = MOYEUX[k];
    b.fin.ajoute(forme.cylindre(0.235, 0.235, 0.02, 28), '#130e12', { x, y: 0.3, z: 0.08, rx: Math.PI / 2 });
    b.fin.ajoute(forme.cylindre(r, r, 0.02, 28), '#7a4c38', { x, y: 0.3, z: 0.087, rx: Math.PI / 2 });
  });
  // La lanterne et son objectif, pointé vers le hublot
  m.dur.ajoute(forme.boite(0.84, 0.76, 0.62, 0.12), COQUES[n], { y: 1.71, z: -0.24 });
  for (let i = 0; i < 4; i++) m.fin.ajoute(forme.boite(0.46, 0.02, 0.05, 0.01, 1), NOIR, { y: 2.09, z: -0.42 + i * 0.11 });
  const o = tourne(m, { y: PIVOT.y, z: PIVOT.z - ZM, rx: VISEE });
  o.dur.ajoute(forme.cylindre(0.17, 0.19, 0.3, 20), NOIR, { z: -0.2, rx: -Math.PI / 2 });
  o.dur.ajoute(forme.cylindre(0.13, 0.13, 0.26, 20), METAL, { z: -0.44, rx: -Math.PI / 2 });
  o.fin.ajoute(forme.tore(0.135, 0.022, 22), LAITON, { z: -0.58 });
  if (seul) return;
  // La gaine qui évacue la chaleur, et le câble de la salle, à sa couleur
  const x = xDe(n);
  s.dur.ajoute(tube([[x - 0.38, 1.82, ZM - 0.2], [x - 0.8, 1.92, ZM - 0.24], [x - 1.02, 2.5, 1.2], [x - 1.04, 3.4, 0.5], [x - 1.04, 4.2, 0.36]], 0.095, 30), METAL);
  for (const [y, z] of [[2.72, 1.03], [3.4, 0.5], [3.9, 0.38]]) s.fin.ajoute(forme.cylindre(0.118, 0.118, 0.06, 14), LAITON, { x: x - 1.035, y, z, rx: y < 3 ? -0.7 : -0.2 });
  s.dur.ajoute(tube([[x + 0.7, 1.05, ZM - 0.42], [x + 0.98, 0.5, ZM - 0.7], [x + 1.08, 0.06, 1.1], [x + 1.1, 0.2, 0.3], [x + 1.1, 1.4, 0.2], [x + 1.1, 4.15, 0.24]], 0.035, 40), clair);
}

function hublot(s: Site, n: Num) {
  const x = xDe(n);
  const [fonce, clair] = TEINTES[n];
  const { y, l, h } = HUBLOT;
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.13, h + 0.26, 0.24, 0.04), [fonce, clair], { x: x + c * (l / 2 + 0.05), y, z: 0.1 });
    s.dur.ajoute(forme.boite(l + 0.23, 0.13, 0.24, 0.04), c > 0 ? clair : fonce, { x, y: y + c * (h / 2 + 0.05), z: 0.1 });
    for (const d of [-1, 1]) s.fin.ajoute(forme.sphere(0.032, 8), LAITON, { x: x + c * (l / 2 + 0.05), y: y + d * (h / 2 + 0.05), z: 0.225 });
  }
  // Le même numéro que sur la porte, en bas
  s.dur.ajoute(forme.cylindre(0.24, 0.24, 0.08, 24), CREME, { x, y: 3.42, z: 0.1, rx: Math.PI / 2 });
  s.pose(enseigne(String(n), 0.34, 0.34, { fond: null, encre: fonce, taille: 0.95 }), x, 3.42, 0.15);
}

/** Les heures des cinq magnétoscopes, sur une seule toile. Celui de la doyenne n'a jamais été réglé. */
function afficheurs(s: Site) {
  const cv = document.createElement('canvas');
  cv.width = 160;
  cv.height = 300;
  const c = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plans = NUMS.map((n) => {
    const g = new THREE.PlaneGeometry(0.42, 0.157);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < 4; i++) uv.setY(i, 1 - (n - uv.getY(i)) / 5);
    return g.translate(xDe(n) + 0.45, 1.18, ZM + 0.514);
  });
  s.pose(new THREE.Mesh(mergeGeometries(plans), courber(new THREE.MeshBasicMaterial({ map: tex }))), 0, 0, 0);
  let der = '';
  return (t: number, tourne_: boolean[]) => {
    const k = Math.floor(t * 2);
    const cle = `${k}|${tourne_.join()}`;
    if (cle === der) return;
    der = cle;
    c.fillStyle = '#0d1512';
    c.fillRect(0, 0, 160, 300);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 40px ui-monospace, Menlo, monospace';
    NUMS.forEach((n, i) => {
      const s_ = Math.floor(k / 2) + Math.round(AVANCE[n] * DUREE);
      const deux = (v: number) => String(v % 60).padStart(2, '0');
      const texte = n === 1 ? (k % 2 ? '' : '12:00') : tourne_[i] ? `${Math.floor(s_ / 3600)}:${deux(Math.floor(s_ / 60))}:${deux(s_)}` : '--:--';
      c.fillStyle = tourne_[i] ? '#8dffc0' : '#4b8f6c';
      c.fillText(texte, 80, i * 60 + 32, 146);
    });
    tex.needsUpdate = true;
  };
}

/** Un moyeu de cassette, qu'on fait tourner à part. */
export function moyeu(): THREE.BufferGeometry {
  const lotMoyeu = new Lot();
  lotMoyeu.ajoute(forme.cylindre(0.085, 0.085, 0.03, 20), CREME, { rx: Math.PI / 2 });
  lotMoyeu.ajoute(forme.cylindre(0.045, 0.045, 0.034, 12), '#2b2226', { rx: Math.PI / 2 });
  for (let i = 0; i < 6; i++) lotMoyeu.ajoute(forme.boite(0.02, 0.034, 0.04, 0.005, 1), CREME, { x: Math.sin((i * Math.PI) / 3) * 0.035, y: Math.cos((i * Math.PI) / 3) * 0.035, rz: (-i * Math.PI) / 3 });
  for (let i = 0; i < 3; i++) lotMoyeu.ajoute(forme.boite(0.022, 0.03, 0.034, 0.005, 1), '#c9a86a', { x: Math.sin(i * 2.09) * 0.067, y: Math.cos(i * 2.09) * 0.067, rz: -i * 2.09 });
  return lotMoyeu.geometrie();
}

/** Ce qui rend chaque machine unique. */
export const HISTOIRES: Record<Num, (m: Site, s: Site, obstacles: Obstacle[]) => void> = {
  // La doyenne : rafistolée au ruban adhésif, calée par deux livres
  1: (m) => {
    for (const rz of [0.6, -0.5]) m.fin.ajoute(forme.boite(0.46, 0.09, 0.012, 0.004, 1), '#d8cfae', { x: 0.52, y: 1.3, z: 0.503, rz });
    m.fin.ajoute(forme.boite(0.12, 0.012, 0.5, 0.004, 1), '#d8cfae', { x: 0.24, y: 2.096, z: -0.24, ry: 0.4 });
    m.dur.ajoute(forme.boite(0.42, 0.075, 0.32, 0.015, 1), '#a93b45', { x: -0.78, y: 0.04, z: 0.5, ry: 0.2 });
    m.dur.ajoute(forme.boite(0.38, 0.06, 0.3, 0.015, 1), '#2f6f68', { x: -0.77, y: 0.107, z: 0.49, ry: -0.1 });
    for (const c of [-1, 1]) m.dur.ajoute(forme.boite(0.05, 0.48, 1.02, 0.02, 1), BOIS, { x: c * 0.8, y: 1.1 });
    // Le pied du ventilateur qui l'empêche de chauffer
    m.dur.ajoute(forme.cylindre(0.13, 0.16, 0.05, 16), ARDOISE, { x: 0.62, y: 1.355, z: -0.28 });
    m.dur.ajoute(forme.cylindre(0.025, 0.025, 0.5, 8), METAL, { x: 0.62, y: 1.6, z: -0.28 });
    m.dur.ajoute(forme.tore(0.24, 0.022, 26), METAL, { x: 0.62, y: 1.96, z: -0.2 });
    for (let i = 0; i < 4; i++) m.fin.ajoute(forme.boite(0.47, 0.012, 0.012, 0.004, 1), '#c9d0dc', { x: 0.62, y: 1.96, z: -0.16, rz: (i * Math.PI) / 4 });
  },
  // La coquette : un napperon et une plante, comme sur une télé de grand-mère
  2: (m) => {
    m.fin.ajoute(forme.cylindre(0.36, 0.36, 0.014, 28), CREME, { y: 2.098, z: -0.24, sz: 0.8 });
    for (let i = 0; i < 16; i++) m.fin.ajoute(forme.cylindre(0.06, 0.06, 0.013, 10), CREME, { x: Math.cos(i * 0.3927) * 0.36, y: 2.097, z: -0.24 + Math.sin(i * 0.3927) * 0.29 });
    plante(tourne(m, { y: 2.1, z: -0.24, s: 0.5 }), 0, 0);
  },
  // La favorite : laitons astiqués, chiffon et vaporisateur encore dessus
  3: (m) => {
    for (const y of [0.9, 1.31]) m.fin.ajoute(forme.boite(1.61, 0.03, 1.01, 0.01, 1), '#f0c05c', { y });
    for (const c of [-1, 1]) {
      m.dur.ajoute(forme.cylindre(0.03, 0.05, 0.42, 10), LAITON, { x: c * 0.68, y: 1.54, z: -0.25 });
      m.ampoule.ajoute(forme.sphere(0.1, 14), '#ffe6a6', { x: c * 0.68, y: 1.82, z: -0.25 });
    }
    m.dur.ajoute(forme.boite(0.36, 0.03, 0.3, 0.012, 1), '#f4c766', { x: 0.62, y: 0.875, z: 0.52, ry: 0.1 });
    m.dur.ajoute(forme.boite(0.36, 0.24, 0.03, 0.012, 1), '#f4c766', { x: 0.63, y: 0.75, z: 0.6, rz: 0.06 });
  },
  // La capricieuse : capot ouvert, elle vient de mâcher une bande
  4: (m, s, obstacles) => {
    // Le capot, posé contre le meuble, et ce qu'il cachait
    m.dur.ajoute(forme.boite(0.05, 0.62, 0.86, 0.03), COQUES[4], { x: 0.98, y: 0.33, z: 0.1, rz: 0.22 });
    m.fin.ajoute(forme.boite(0.03, 0.54, 0.44, 0.02, 1), '#241a1e', { x: 0.415, y: 1.72, z: -0.22 });
    ['#e2534b', '#f2b53a', '#58c07a', '#7f94ea'].forEach((t, i) =>
      m.fin.ajoute(tube([[0.42, 1.55 + i * 0.1, -0.3 + i * 0.05], [0.62 + (i % 2) * 0.1, 1.6 + i * 0.12, -0.2], [0.6, 1.42 + i * 0.05, -0.05 + i * 0.05], [0.45, 1.36, 0.02 + i * 0.04]], 0.014, 14), t));
    m.dur.ajoute(forme.tore(0.09, 0.02, 16), '#d9a441', { x: 0.45, y: 1.78, z: -0.15, ry: Math.PI / 2 });
    // La bande sort de la fente et finit en tas
    const al = hasard(19);
    for (let i = 0; i < 3; i++) m.fin.ajoute(tube([[-0.5 + i * 0.16, 1.17, 0.5], [-0.52 + i * 0.12, 1.12, 0.72], [-0.6 + i * 0.2, 0.6, 0.78], [-0.4 + i * 0.05, 0.12, 0.95]], 0.016, 22), BANDE);
    for (let i = 0; i < 22; i++) m.fin.ajoute(forme.tore(0.13 + (i % 4) * 0.04, 0.014, 18), i % 4 ? BANDE : '#6b4636', { x: -0.36 + (al() - 0.5) * 0.62, y: 0.05 + al() * 0.16, z: 0.98 + (al() - 0.5) * 0.4, rx: Math.PI / 2 + (al() - 0.5) * 1.5, ry: (al() - 0.5) * 1.3 });
    m.dur.ajoute(forme.boite(0.44, 0.09, 0.28, 0.02, 1), ['#2f262c', '#463b43'], { x: -0.66, y: 0.05, z: 1.1, ry: 0.5 });
    // La caisse à outils
    const o = tourne(m, { x: 0.52, z: 0.98, ry: -0.25 });
    o.dur.ajoute(forme.boite(0.62, 0.26, 0.32, 0.04), ['#a32f2c', '#d2433f'], { y: 0.14 });
    o.fin.ajoute(forme.boite(0.54, 0.02, 0.25, 0.005, 1), '#3a1c1c', { y: 0.275 });
    for (const c of [-1, 1]) o.dur.ajoute(forme.boite(0.03, 0.22, 0.04, 0.01, 1), METAL, { x: c * 0.27, y: 0.36 });
    o.dur.ajoute(forme.cylindre(0.025, 0.025, 0.56, 10), BOIS_CLAIR, { y: 0.46, rz: Math.PI / 2 });
    o.dur.ajoute(forme.cylindre(0.03, 0.03, 0.2, 8), '#f2b53a', { x: -0.1, y: 0.34, z: 0.05, rz: 0.5 });
    o.dur.ajoute(forme.cylindre(0.014, 0.014, 0.3, 6), METAL, { x: 0.1, y: 0.34, z: -0.04, rz: -0.6 });
    obstacles.push({ type: 'boite', x0: xDe(4) - 0.9, x1: xDe(4) + 1.1, z0: ZM, z1: ZM + 1.25 });
    // Une baladeuse, pour y voir clair
    s.dur.ajoute(tube([[xDe(4) + 1.3, 4.1, 0.4], [xDe(4) + 1.05, 3.1, 1.0], [xDe(4) + 0.8, 2.5, ZM - 0.2]], 0.018, 16), '#e88a4a');
    m.dur.ajoute(forme.cylindre(0.045, 0.06, 0.16, 10), '#e88a4a', { x: 0.8, y: 2.45, z: -0.2 });
    m.ampoule.ajoute(forme.sphere(0.1, 12), '#fff1c0', { x: 0.8, y: 2.3, z: -0.2 });
  },
  // La petite nouvelle : le nœud du cadeau n'est pas encore défait
  5: (m, s, obstacles) => {
    m.fin.ajoute(forme.boite(0.13, 0.78, 0.64, 0.01, 1), '#d2433f', { y: 1.715, z: -0.24 });
    m.fin.ajoute(forme.boite(0.86, 0.78, 0.12, 0.01, 1), '#d2433f', { y: 1.715, z: -0.24 });
    for (const c of [-1, 1]) {
      m.dur.ajoute(forme.tore(0.13, 0.045, 18), '#e2534b', { x: c * 0.16, y: 2.2, z: -0.22, rz: c * 0.4, sx: 1.2, sy: 0.75 });
      m.dur.ajoute(forme.boite(0.09, 0.24, 0.03, 0.01, 1), '#d2433f', { x: c * 0.12, y: 2.02, z: 0.02, rz: c * 0.35, rx: -0.3 });
    }
    m.dur.ajoute(forme.sphere(0.075, 12), '#e2534b', { y: 2.18, z: -0.2 });
    // Son carton, plein de billes de calage, et la notice jamais lue
    const c = { x: xDe(5) + 1.72, z: 2.2 };
    s.dur.ajoute(forme.boite(1.0, 0.72, 0.8, 0.03, 1), ['#b98550', '#d6a670'], { x: c.x, y: 0.36, z: c.z, ry: -0.12 });
    s.fin.ajoute(forme.boite(0.9, 0.02, 0.7, 0.01, 1), '#8a5f38', { x: c.x, y: 0.72, z: c.z, ry: -0.12 });
    for (const k of [-1, 1]) s.dur.ajoute(forme.boite(0.34, 0.03, 0.74, 0.01, 1), '#dcae7a', { x: c.x + k * 0.62, y: 0.68, z: c.z - k * 0.07, ry: -0.12, rz: -k * 0.5 });
    const al = hasard(4);
    for (let i = 0; i < 30; i++) s.fin.ajoute(forme.sphere(0.065, 7), i % 3 ? '#fffdf6' : '#eef3f4', { x: c.x + (al() - 0.5) * 0.76, y: 0.74 + al() * 0.09, z: c.z + (al() - 0.5) * 0.56 });
    for (const [dx, dz] of [[-0.5, 0.75], [-0.1, 0.62], [0.3, 0.8], [-0.75, 1.0], [0.05, 1.05]]) s.fin.ajoute(forme.sphere(0.06, 7), '#fffdf6', { x: c.x + dx, y: 0.05, z: c.z + dz });
    feuille(s, c.x - 0.35, 0.02, c.z + 1.0, 0.5);
    obstacles.push({ type: 'boite', x0: c.x - 0.6, x1: c.x + 0.6, z0: c.z - 0.5, z1: c.z + 0.48 });
  },
};

// ------------------------------------------------------------------ entre les machines
/** Les séances sans coupure, à la craie. La salle 4 vient de repartir de zéro. */
function ardoise(s: Site, x: number) {
  s.dur.ajoute(forme.boite(1.36, 1.26, 0.1, 0.05), BOIS_CLAIR, { x, y: 2.6, z: 0.08 });
  s.dur.ajoute(forme.boite(1.2, 0.05, 0.16, 0.02, 1), BOIS, { x, y: 1.95, z: 0.18 });
  s.fin.ajoute(forme.boite(0.12, 0.03, 0.03, 0.01, 1), '#fffdf6', { x: x - 0.3, y: 1.99, z: 0.2, ry: 0.3 });
  s.fin.ajoute(forme.boite(0.2, 0.07, 0.09, 0.02, 1), '#d8a07a', { x: x + 0.32, y: 2.0, z: 0.19 });
  const map = toile(384, 352, (c) => {
    c.fillStyle = '#2c4038';
    c.fillRect(0, 0, 384, 352);
    c.fillStyle = 'rgba(255,255,255,.05)';
    for (let i = 0; i < 7; i++) c.fillRect(20 + i * 47, (i * 67) % 260, 120, 26);
    // La trace du coup d'éponge
    c.fillStyle = 'rgba(255,255,255,.16)';
    c.beginPath();
    c.roundRect(92, 214, 270, 46, 22);
    c.fill();
    c.lineCap = 'round';
    c.lineWidth = 5;
    [28, 23, 30, 2, 9].forEach((nb, r) => {
      const y = 40 + r * 66;
      c.fillStyle = TEINTES[(r + 1) as Num][1];
      c.beginPath();
      c.arc(44, y, 19, 0, 7);
      c.fill();
      c.strokeStyle = 'rgba(255,253,244,.92)';
      for (let i = 0; i < nb; i++) {
        const g = Math.floor(i / 5);
        const x0 = 90 + g * 46;
        c.beginPath();
        if (i % 5 < 4) {
          c.moveTo(x0 + (i % 5) * 8.5, y - 18);
          c.lineTo(x0 + (i % 5) * 8.5 - 2, y + 18);
        } else {
          c.moveTo(x0 - 7, y + 12);
          c.lineTo(x0 + 33, y - 12);
        }
        c.stroke();
      }
    });
  }, 1, 1);
  s.pose(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.1), courber(new THREE.MeshLambertMaterial({ map }))), x, 2.6, 0.14);
}

/** Le tableau électrique : une manette et un voyant par salle. */
function tableauElectrique(s: Site, x: number) {
  s.dur.ajoute(forme.boite(1.24, 1.1, 0.24, 0.06), ['#6f7c70', '#94a294'], { x, y: 2.6, z: 0.12 });
  s.fin.ajoute(forme.boite(1.08, 0.94, 0.03, 0.04), '#c9d2c2', { x, y: 2.6, z: 0.24 });
  for (const n of NUMS) {
    const mx = x + (n - 3) * 0.2;
    s.fin.ajoute(forme.boite(0.07, 0.4, 0.03, 0.02, 1), NOIR, { x: mx, y: 2.5, z: 0.255 });
    s.dur.ajoute(forme.boite(0.05, 0.05, 0.16, 0.02, 1), METAL, { x: mx, y: 2.6, z: 0.32, rx: -0.4 });
    s.dur.ajoute(forme.sphere(0.06, 12), TEINTES[n][1], { x: mx, y: 2.64, z: 0.41 });
    s.fin.ajoute(forme.cylindre(0.045, 0.045, 0.03, 12), NOIR, { x: mx, y: 2.9, z: 0.255, rx: Math.PI / 2 });
  }
  for (const dx of [-0.3, 0, 0.3]) s.dur.ajoute(forme.cylindre(0.04, 0.04, 1.05, 10), METAL, { x: x + dx, y: 3.65, z: 0.14 });
}

/** La grosse horloge : elle donne l'heure qu'il est vraiment. */
function horloge(s: Site, x: number, y: number) {
  s.dur.ajoute(forme.cylindre(0.56, 0.56, 0.14, 36), BORDEAUX[0], { x, y, z: 0.1, rx: Math.PI / 2 });
  s.dur.ajoute(forme.tore(0.53, 0.05, 36), LAITON, { x, y, z: 0.17 });
  s.fin.ajoute(forme.cylindre(0.48, 0.48, 0.02, 36), '#fff9ea', { x, y, z: 0.175, rx: Math.PI / 2 });
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    s.fin.ajoute(forme.boite(i % 3 ? 0.025 : 0.045, i % 3 ? 0.06 : 0.1, 0.012, 0.004, 1), NOIR, { x: x + Math.sin(a) * 0.4, y: y + Math.cos(a) * 0.4, z: 0.19, rz: -a });
  }
  const aiguille = (l: number, e: number, z: number, ton: string) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(e, l, 0.015).translate(0, l * 0.42, 0), courber(new THREE.MeshLambertMaterial({ color: ton })));
    s.pose(m, x, y, z);
    return m;
  };
  const h = aiguille(0.27, 0.05, 0.205, NOIR);
  const min = aiguille(0.38, 0.034, 0.215, NOIR);
  const sec = aiguille(0.4, 0.014, 0.225, '#e2534b');
  s.fin.ajoute(forme.sphere(0.035, 10), LAITON, { x, y, z: 0.225 });
  let der = -1;
  return () => {
    const d = new Date();
    if (d.getSeconds() === der) return;
    der = d.getSeconds();
    const m = d.getMinutes() + der / 60;
    sec.rotation.z = (-der * Math.PI) / 30;
    min.rotation.z = (-m * Math.PI) / 30;
    h.rotation.z = (-(d.getHours() % 12) - m / 60) * (Math.PI / 6);
  };
}

/** Un radiateur en fonte, et les chaussettes d'Émile qui sèchent dessus. */
function radiateur(s: Site, x: number) {
  for (let i = 0; i < 8; i++) s.dur.ajoute(forme.boite(0.13, 0.82, 0.26, 0.06), ['#c9c2b2', '#ece6d6'], { x: x - 0.53 + i * 0.151, y: 0.54, z: 0.36 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.08, 0.16, 0.22, 0.03), '#c9c2b2', { x: x + c * 0.45, y: 0.08, z: 0.36 });
  // La paire qui sèche : l'une a déjà été reprisée
  chaussette(tourne(s, { x: x - 0.25, y: 0.975, z: 0.49, rz: 0.03 }), 1, '#a63a48', CREME);
  chaussette(tourne(s, { x: x + 0.18, y: 0.975, z: 0.49, rz: -0.05, s: 0.98 }), 1, '#a63a48', CREME, '#4b6b8c');
}

/** Une vie en quatre photos : le jeune Émile et la doyenne, l'ouverture, une séance, et le jour du cadeau. */
function photos(s: Site, x: number) {
  const map = toile(512, 128, (c) => {
    const rond = (px: number, py: number, r: number, t: string) => {
      c.fillStyle = t;
      c.beginPath();
      c.arc(px, py, r, 0, 7);
      c.fill();
    };
    const blaireau = (px: number, py: number, r: number, casquette: boolean) => {
      c.fillStyle = '#5b6b80';
      c.beginPath();
      c.roundRect(px - r * 0.85, py + r * 0.6, r * 1.7, r * 2.2, r * 0.6);
      c.fill();
      for (const k of [-1, 1]) rond(px + k * r * 0.8, py - r * 0.7, r * 0.3, '#3c3a40');
      rond(px, py, r, '#f6eedb');
      c.fillStyle = '#3c3a40';
      for (const k of [-1, 1]) {
        c.beginPath();
        c.ellipse(px + k * r * 0.42, py - r * 0.1, r * 0.2, r * 0.8, k * 0.12, 0, 7);
        c.fill();
        rond(px + k * r * 0.4, py + r * 0.05, r * 0.1, '#fff6e2');
      }
      rond(px, py + r * 0.45, r * 0.16, '#2b2226');
      if (casquette) {
        c.fillStyle = '#4b6b8c';
        c.beginPath();
        c.ellipse(px, py - r * 0.85, r * 0.95, r * 0.42, 0, 0, 7);
        c.fill();
      }
    };
    const machine = (px: number, py: number, k: number, t: string) => {
      c.fillStyle = t;
      c.beginPath();
      c.roundRect(px, py, 44 * k, 22 * k, 4);
      c.roundRect(px + 10 * k, py - 20 * k, 24 * k, 20 * k, 4);
      c.fill();
      rond(px + 17 * k, py - 10 * k, 4 * k, '#fff6e2');
      rond(px + 27 * k, py - 10 * k, 4 * k, '#fff6e2');
    };
    ['#d9c49a', '#c3b795', '#5a4a5c', '#a8cbd2'].forEach((t, i) => {
      c.fillStyle = '#fffaf0';
      c.fillRect(i * 128, 0, 128, 128);
      c.save();
      c.beginPath();
      c.rect(i * 128 + 9, 9, 110, 98);
      c.clip();
      c.fillStyle = t;
      c.fillRect(i * 128, 0, 128, 128);
      c.restore();
    });
    machine(66, 82, 1.05, '#8f7a52');
    blaireau(42, 62, 17, false);
    // Le cinéma, un jour de fête, Boby tout petit à côté de lui
    c.fillStyle = '#8a6f4e';
    c.fillRect(128 + 26, 30, 76, 77);
    c.fillStyle = '#e8d6a8';
    c.fillRect(128 + 34, 38, 60, 16);
    c.fillStyle = '#4a3828';
    c.fillRect(128 + 52, 72, 24, 35);
    blaireau(128 + 40, 82, 12, true);
    rond(128 + 86, 90, 9, '#b0623c');
    c.fillStyle = '#8c2f3a';
    c.fillRect(128 + 80, 76, 12, 8);
    // Le faisceau dans le noir
    c.fillStyle = 'rgba(255,240,190,.75)';
    c.beginPath();
    c.moveTo(256 + 78, 62);
    c.lineTo(256 + 14, 20);
    c.lineTo(256 + 14, 86);
    c.fill();
    blaireau(256 + 92, 66, 15, true);
    machine(384 + 58, 80, 1.1, '#f4efe2');
    c.fillStyle = '#d2433f';
    c.fillRect(384 + 80, 58, 5, 46);
    blaireau(384 + 36, 60, 17, true);
  }, 1, 1);
  const cadres = [[-0.42, 2.98, 0.6, -0.03], [0.32, 2.94, 0.68, 0.04], [-0.3, 2.24, 0.66, 0.03], [0.4, 2.2, 0.58, -0.05]];
  const plans = cadres.map(([dx, y, l, rz], i) => {
    s.dur.ajoute(forme.boite(l + 0.1, l + 0.1, 0.06, 0.02, 1), i % 2 ? BOIS_CLAIR : LAITON, { x: x + dx, y, z: 0.04, rz });
    const g = new THREE.PlaneGeometry(l, l);
    const uv = g.getAttribute('uv');
    for (let k = 0; k < 4; k++) uv.setX(k, (i + 0.01 + uv.getX(k) * 0.98) / 4);
    return g.applyMatrix4(matrice({ x: x + dx, y, z: 0.078, rz }));
  });
  s.pose(new THREE.Mesh(mergeGeometries(plans), courber(new THREE.MeshLambertMaterial({ map }))), 0, 0, 0);
}

function suspension(s: Site, x: number) {
  s.dur.ajoute(forme.cylindre(0.018, 0.018, H - 4.1, 6), NOIR, { x, y: (H + 4.1) / 2, z: 1.0 });
  s.dur.ajoute(forme.cylindre(0.07, 0.34, 0.26, 20), ['#7a2130', '#a63a48'], { x, y: 4.0, z: 1.0 });
  s.ampoule.ajoute(forme.sphere(0.13, 14), '#fff1c0', { x, y: 3.86, z: 1.0, sy: 0.8 });
}

// ------------------------------------------------------------------ chez Émile
/** La lucarne : un petit œil-de-bœuf sous le toit, fermé, vitre poussiéreuse. On n'y voit que du ciel. */
function lucarne(s: Site, x: number, y: number, r: number): THREE.MeshBasicMaterial {
  const vue = toile(128, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#7cc4ee');
    g.addColorStop(1, '#e2f4fb');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    // La poussière s'est mise dans les bords
    const p = c.createRadialGradient(64, 58, 38, 64, 64, 68);
    p.addColorStop(0, 'rgba(120,104,84,0)');
    p.addColorStop(1, 'rgba(120,104,84,.5)');
    c.fillStyle = p;
    c.fillRect(0, 0, 128, 128);
  }, 1, 1);
  const mat = courber(new THREE.MeshBasicMaterial({ map: vue }));
  s.pose(new THREE.Mesh(new THREE.CircleGeometry(r, 32), mat), x, y, 0.05);
  s.dur.ajoute(forme.tore(r + 0.03, 0.065, 32), BOIS_CLAIR, { x, y, z: 0.06 });
  for (const rz of [0, Math.PI / 2]) s.fin.ajoute(forme.boite(r * 2, 0.04, 0.05, 0.015, 1), BOIS_CLAIR, { x, y, z: 0.07, rz });
  // Le loquet
  s.dur.ajoute(forme.boite(0.05, 0.12, 0.05, 0.02, 1), LAITON, { x: x + r + 0.03, y, z: 0.13 });
  return mat;
}

/** Au-dessus du café : les boîtes en fer, et les tasses pendues dessous. */
function etagereCafe(s: Site, x: number, y: number) {
  s.dur.ajoute(forme.boite(1.5, 0.07, 0.34, 0.025), BOIS_CLAIR, { x, y, z: 0.19 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.05, 0.2, 0.26, 0.02, 1), BOIS, { x: x + c * 0.62, y: y - 0.12, z: 0.15 });
  ([[-0.56, 0.12, 0.3, '#a63a48'], [-0.3, 0.1, 0.24, '#f2b53a'], [-0.08, 0.085, 0.19, '#3f7f7a']] as const).forEach(([dx, r, h, t]) => {
    s.dur.ajoute(forme.cylindre(r, r, h, 20), t, { x: x + dx, y: y + 0.035 + h / 2, z: 0.19 });
    s.dur.ajoute(forme.cylindre(r + 0.008, r + 0.008, 0.045, 20), '#cfd5de', { x: x + dx, y: y + 0.05 + h, z: 0.19 });
    s.fin.ajoute(forme.cylindre(r + 0.004, r + 0.004, h * 0.42, 20), CREME, { x: x + dx, y: y + 0.03 + h * 0.48, z: 0.19 });
  });
  // Trois cassettes qu'il n'a jamais rangées, un pot de sucre
  for (let i = 0; i < 3; i++) s.dur.ajoute(forme.boite(0.36, 0.075, 0.2, 0.012, 1), [ARDOISE[1], '#d2603f', '#5fa39b'][i], { x: x + 0.28 + i * 0.012, y: y + 0.075 + i * 0.077, z: 0.18, ry: [0.08, -0.12, 0.05][i] });
  s.dur.ajoute(forme.cylindre(0.08, 0.065, 0.13, 16), CREME, { x: x + 0.62, y: y + 0.1, z: 0.2 });
  ([[-0.4, '#4b6b8c'], [-0.12, CREME], [0.16, '#d2603f'], [0.44, '#5fa39b']] as const).forEach(([dx, t], i) => {
    s.fin.ajoute(forme.tore(0.022, 0.007, 10), LAITON, { x: x + dx, y: y - 0.05, z: 0.22 });
    const k = tourne(s, { x: x + dx, y: y - 0.15, z: 0.22, rz: 1.35 + (i % 2) * 0.12 });
    k.dur.ajoute(forme.tore(0.045, 0.013, 14), t, { x: 0.085 });
    k.dur.ajoute(forme.cylindre(0.078, 0.066, 0.14, 16), t, {});
  });
}

function coinCafe(s: Site, x: number) {
  const k = tourne(s, { x, z: 0.45 });
  k.dur.ajoute(forme.boite(1.86, 0.84, 0.66, 0.06), ['#3f7f7a', '#5fa39b'], { y: 0.43 });
  k.dur.ajoute(forme.boite(1.98, 0.09, 0.78, 0.03), BOIS_CLAIR, { y: 0.89 });
  for (const c of [-1, 1]) {
    k.fin.ajoute(forme.boite(0.8, 0.62, 0.04, 0.04), '#79bdb4', { x: c * 0.44, y: 0.44, z: 0.33 });
    k.fin.ajoute(forme.sphere(0.04, 10), '#f0c05c', { x: c * 0.12, y: 0.5, z: 0.37 });
  }
  // La plaque, encore chaude, et la cafetière
  k.dur.ajoute(forme.boite(0.52, 0.09, 0.46, 0.03), '#ece6d6', { x: -0.55, y: 0.975 });
  k.ampoule.ajoute(forme.tore(0.15, 0.018, 22), '#ff7b4a', { x: -0.55, y: 1.025, rx: Math.PI / 2 });
  k.dur.ajoute(forme.cylindre(0.11, 0.15, 0.2, 8), METAL, { x: -0.55, y: 1.13 });
  k.dur.ajoute(forme.cylindre(0.15, 0.1, 0.2, 8), ['#a5aebd', '#d3d9e3'], { x: -0.55, y: 1.33 });
  k.dur.ajoute(forme.sphere(0.035, 8), NOIR, { x: -0.55, y: 1.46 });
  k.dur.ajoute(forme.tore(0.09, 0.022, 14, Math.PI), NOIR, { x: -0.41, y: 1.32, rz: -Math.PI / 2 });
  // Les tasses : la propre, et toutes les autres
  ([[-0.1, 0.1, '#a63a48'], [0.12, -0.08, '#f2b53a'], [0.3, 0.12, '#4b6b8c'], [0.27, -0.14, CREME]] as const).forEach(([dx, z, t], i) => {
    k.dur.ajoute(forme.cylindre(0.08, 0.07, 0.15, 14), t, { x: dx, y: 1.01, z });
    k.fin.ajoute(forme.cylindre(0.062, 0.062, 0.01, 14), i ? '#4a2c1c' : '#fffdf6', { x: dx, y: 1.087, z });
    k.fin.ajoute(forme.tore(0.045, 0.014, 12), t, { x: dx + 0.09, y: 1.01, z });
  });
  // Le bocal de pop-corn
  k.vitre.ajoute(forme.cylindre(0.15, 0.15, 0.32, 18), '#fff0c8', { x: 0.68, y: 1.1 });
  k.dur.ajoute(forme.cylindre(0.16, 0.16, 0.07, 18), '#d2433f', { x: 0.68, y: 1.29 });
}

/** Il dort là, les soirs de dernière séance. */
function litDeCamp(s: Site, x: number, z: number) {
  const b = tourne(s, { x, z });
  for (const c of [-1, 1]) {
    for (const d of [-1, 1]) b.dur.ajoute(forme.cylindre(0.03, 0.03, 0.5, 8), METAL, { x: c * 0.42, y: 0.2, z: d * 0.75, rx: d * 0.4 });
    b.dur.ajoute(forme.cylindre(0.035, 0.035, 2.06, 8), BOIS_CLAIR, { x: c * 0.47, y: 0.4, rx: Math.PI / 2 });
  }
  b.dur.ajoute(forme.boite(0.94, 0.12, 2.0, 0.05), ['#5d7d4c', '#7b9b66'], { y: 0.4 });
  b.dur.ajoute(forme.boite(0.9, 0.13, 1.94, 0.06), '#efe2c8', { y: 0.49 });
  litDefait(b, 0.555, 0.45, 0.97, ['#6b1b29', '#a63a48'], '#f3dcae');
  b.dur.ajoute(oreiller(0.36, 0.115, 0.23), ['#e6d8bd', '#fffaf0'], { x: -0.02, y: 0.66, z: -0.71, rx: 0.2, ry: 0.13 });
  // Ses souliers de ville : à la cabine, il ne quitte pas ses chaussons
  for (const [dx, dz, ry] of [[0.8, -0.42, 1.2], [0.86, -0.12, 1.75]]) {
    const p = tourne(b, { x: dx, z: dz, ry });
    p.dur.ajoute(forme.boite(0.15, 0.035, 0.34, 0.016, 1), '#3a2622', { y: 0.02 });
    p.dur.ajoute(forme.sphere(0.085, 14), '#7a4a2c', { y: 0.06, z: 0.075, sz: 1.2, sy: 0.72 });
    p.dur.ajoute(forme.cylindre(0.062, 0.078, 0.12, 16), '#7a4a2c', { y: 0.09, z: -0.07, sz: 1.25 });
    p.fin.ajoute(forme.cylindre(0.05, 0.05, 0.008, 16), '#33221a', { y: 0.151, z: -0.07, sz: 1.25 });
    for (let i = 0; i < 2; i++) p.fin.ajoute(forme.boite(0.07, 0.012, 0.014, 0.005, 1), CREME, { y: 0.125 - i * 0.014, z: 0.03 + i * 0.035, rx: 0.5 });
  }
}

function porteManteau(s: Site, x: number) {
  s.dur.ajoute(forme.boite(1.5, 0.16, 0.08, 0.03), BOIS_CLAIR, { x, y: 2.6, z: 0.06 });
  for (const dx of [-0.42, 0.1, 0.44]) s.dur.ajoute(forme.cylindre(0.024, 0.024, 0.22, 8), LAITON, { x: x + dx, y: 2.6, z: 0.16, rx: Math.PI / 2 });
  // Sa tenue de rechange, l'écharpe, le crochet vide du casque, le parapluie
  tenueSurCintre(tourne(s, { x: x - 0.42, y: 2.6, z: 0.22, ry: 0.06, s: 1.12 }));
  echarpe(tourne(s, { x: x + 0.1, y: 2.6, z: 0.14 }), ['#a63a48', CREME]);
  parapluie(tourne(s, { x: x + 0.5, y: 2.6, z: 0.24, ry: -0.3, s: 1.08 }), ['#2f6f68', '#4fa396'], BOIS, LAITON);
}

function radio(s: Site, x: number) {
  s.dur.ajoute(forme.boite(1.3, 0.62, 0.52, 0.05), BOIS, { x, y: 0.32, z: 0.4 });
  for (const c of [-1, 1]) s.fin.ajoute(forme.boite(0.54, 0.42, 0.04, 0.03), '#a9744a', { x: x + c * 0.3, y: 0.32, z: 0.66 });
  const r = tourne(s, { x: x - 0.12, y: 0.63, z: 0.42 });
  r.dur.ajoute(forme.boite(0.86, 0.46, 0.34, 0.12), ['#8a4f2c', '#b06c3f'], { y: 0.24 });
  r.fin.ajoute(forme.boite(0.36, 0.3, 0.02, 0.05), '#e9d3a6', { x: -0.18, y: 0.25, z: 0.17 });
  for (let i = 0; i < 5; i++) r.fin.ajoute(forme.boite(0.3, 0.016, 0.02, 0.005, 1), '#8a6a48', { x: -0.18, y: 0.15 + i * 0.05, z: 0.18 });
  r.ampoule.ajoute(forme.boite(0.26, 0.09, 0.02, 0.02, 1), '#ffd98a', { x: 0.21, y: 0.32, z: 0.17 });
  for (const dx of [0.14, 0.28]) r.fin.ajoute(forme.cylindre(0.045, 0.045, 0.05, 12), LAITON, { x: dx, y: 0.17, z: 0.18, rx: Math.PI / 2 });
  r.fin.ajoute(forme.cylindre(0.01, 0.01, 0.6, 6), METAL, { x: 0.32, y: 0.72, z: -0.08, rz: -0.35 });
}

// ------------------------------------------------------------------ l'atelier
function atelier(s: Site, x: number) {
  const e = tourne(s, { x, z: 0.52 });
  e.dur.ajoute(forme.boite(2.9, 0.12, 0.9, 0.04), BOIS_CLAIR, { y: 0.92 });
  for (const c of [-1, 1]) e.dur.ajoute(forme.boite(0.62, 0.86, 0.78, 0.05), ARDOISE, { x: c * 1.08, y: 0.43 });
  for (const c of [-1, 1]) for (let i = 0; i < 3; i++) {
    e.fin.ajoute(forme.boite(0.5, 0.21, 0.04, 0.03), '#6e8db0', { x: c * 1.08, y: 0.18 + i * 0.26, z: 0.39 });
    e.fin.ajoute(forme.sphere(0.03, 8), '#f0c05c', { x: c * 1.08, y: 0.18 + i * 0.26, z: 0.42 });
  }
  // Le panneau d'outils : chaque ombre a son outil, sauf celle du tournevis, resté salle 4
  e.dur.ajoute(forme.boite(2.6, 1.24, 0.08, 0.04), ['#b98a58', '#d2a570'], { y: 2.5, z: -0.44 });
  const mur = tourne(e, { y: 2.5, z: -0.39 });
  for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) mur.fin.ajoute(forme.disque(0.014, 6), '#8a6038', { x: -1.15 + i * 0.209, y: -0.46 + j * 0.23, z: 0.003 });
  const marteau = (o: Site, ombre: boolean) => {
    o.dur.ajoute(forme.cylindre(0.035, 0.04, 0.56, 8), ombre ? NOIR : BOIS, { y: -0.1 });
    o.dur.ajoute(forme.boite(0.32, 0.13, 0.1, 0.03), ombre ? NOIR : METAL, { y: 0.2 });
  };
  marteau(tourne(mur, { x: -1.0, y: 0.1, z: 0.07 }), false);
  for (let i = 0; i < 4; i++) {
    const cx = -0.62 + i * 0.2;
    if (i === 2) {
      // L'ombre seule
      mur.fin.ajoute(forme.boite(0.085, 0.24, 0.012, 0.005, 1), '#4a3222', { x: cx, y: 0.16, z: 0.008 });
      mur.fin.ajoute(forme.boite(0.03, 0.34, 0.012, 0.005, 1), '#4a3222', { x: cx, y: -0.12, z: 0.008 });
      continue;
    }
    mur.dur.ajoute(forme.cylindre(0.045, 0.04, 0.24, 10), ['#e2534b', '#f2b53a', '', '#58c07a'][i], { x: cx, y: 0.16, z: 0.06 });
    mur.dur.ajoute(forme.cylindre(0.015, 0.015, 0.34, 6), METAL, { x: cx, y: -0.12, z: 0.06 });
  }
  for (const c of [-1, 1]) mur.dur.ajoute(forme.boite(0.05, 0.34, 0.05, 0.02, 1), '#e2534b', { x: 0.38 + c * 0.07, y: -0.14, z: 0.06, rz: -c * 0.16 });
  for (const c of [-1, 1]) mur.dur.ajoute(forme.boite(0.05, 0.22, 0.05, 0.02, 1), METAL, { x: 0.38 + c * 0.03, y: 0.12, z: 0.06, rz: c * 0.16 });
  // Rouleaux de ruban adhésif
  ['#d8cfae', '#d2433f', '#4b6b8c'].forEach((t, i) => mur.dur.ajoute(forme.tore(0.12, 0.05, 20), t, { x: 0.86, y: 0.34 - i * 0.31, z: 0.08 }));

  // Un magnétoscope ouvert, ses tripes à l'air
  const v = tourne(e, { x: -0.42, y: 0.98, z: 0.04, ry: 0.08 });
  v.dur.ajoute(forme.boite(0.98, 0.16, 0.6, 0.03), ['#4a4550', '#6a6472'], { y: 0.08 });
  v.fin.ajoute(forme.boite(0.88, 0.02, 0.5, 0.01, 1), '#2f7a58', { y: 0.165 });
  v.dur.ajoute(forme.cylindre(0.12, 0.12, 0.12, 20), METAL, { x: -0.16, y: 0.23, rz: 0.12 });
  for (const [dx, dz, t] of [[0.18, -0.1, '#f2b53a'], [0.3, 0.06, '#e2534b'], [0.2, 0.14, NOIR], [0.36, -0.14, '#7f94ea'], [-0.36, 0.13, NOIR]] as const) v.fin.ajoute(forme.boite(0.09, 0.06, 0.07, 0.01, 1), t, { x: dx, y: 0.2, z: dz });
  // Lampe articulée
  const l = tourne(e, { x: -1.22, y: 0.98, z: -0.12 });
  l.dur.ajoute(forme.cylindre(0.14, 0.16, 0.06, 16), '#a63a48', { y: 0.03 });
  l.dur.ajoute(forme.cylindre(0.022, 0.022, 0.56, 8), LAITON, { x: -0.06, y: 0.3, rz: 0.24 });
  l.dur.ajoute(forme.cylindre(0.022, 0.022, 0.5, 8), LAITON, { x: 0.07, y: 0.72, rz: -0.8 });
  l.dur.ajoute(forme.cylindre(0.06, 0.18, 0.2, 16), BORDEAUX, { x: 0.3, y: 0.84, rz: 0.5 });
  l.ampoule.ajoute(forme.sphere(0.085, 12), '#fff1c0', { x: 0.34, y: 0.75 });
  // Le rembobineur en forme de voiture
  const a = tourne(e, { x: 0.5, y: 0.98, z: 0.16, ry: -0.25 });
  a.dur.ajoute(forme.boite(0.62, 0.15, 0.32, 0.06), ['#b8322e', '#e2534b'], { y: 0.13 });
  a.dur.ajoute(forme.boite(0.34, 0.14, 0.27, 0.05), '#e2534b', { x: -0.04, y: 0.25 });
  a.fin.ajoute(forme.boite(0.28, 0.08, 0.28, 0.02, 1), '#bfe3ea', { x: -0.04, y: 0.26 });
  for (const c of [-1, 1]) for (const d of [-1, 1]) a.dur.ajoute(forme.cylindre(0.07, 0.07, 0.05, 14), NOIR, { x: c * 0.19, y: 0.07, z: d * 0.16, rx: Math.PI / 2 });
  for (const d of [-1, 1]) a.ampoule.ajoute(forme.sphere(0.03, 8), '#fff1c0', { x: 0.31, y: 0.15, z: d * 0.09 });
  // Le métronome : il ne travaille jamais sans
  const mt = tourne(e, { x: 1.12, y: 0.98, z: -0.02 });
  mt.dur.ajoute(forme.cylindre(0.075, 0.2, 0.5, 4), BOIS, { y: 0.27, ry: Math.PI / 4 });
  mt.dur.ajoute(forme.boite(0.34, 0.05, 0.34, 0.02, 1), BOIS_CLAIR, { y: 0.025 });
  mt.fin.ajoute(forme.boite(0.13, 0.32, 0.02, 0.01, 1), '#f6e6c4', { y: 0.27, z: 0.105, rx: -0.17 });
}

// ------------------------------------------------------------------ le SubBadger™
const BAFFLE = '#2c2230';
/** Un haut-parleur sans sa membrane, face à +z : la membrane bouge, elle est à part. */
function saladier(o: Site, r: number, y: number, z: number) {
  o.dur.ajoute(forme.tore(r, r * 0.13, 30), METAL, { y, z });
  o.fin.ajoute(forme.disque(r, 30), '#1d161f', { y, z: z + 0.004 });
}

/** La membrane, repère au centre : un cône crème, son cache-poussière et une rustine. */
function membrane(r: number): THREE.BufferGeometry {
  return new Lot()
    .ajoute(forme.tore(r * 0.86, r * 0.1, 28), NOIR, {})
    .ajoute(forme.cylindre(r * 0.82, r * 0.34, r * 0.3, 28), ['#c9652a', '#ff9b3d'], { z: -r * 0.12, rx: Math.PI / 2 })
    .ajoute(forme.sphere(r * 0.36, 18), CREME, { z: r * 0.06, sz: 0.5 })
    .geometrie();
}

/** Le bouton pour le lancer à la main : c'est tout son problème, et Émile ne le voit pas. */
function poussoir(o: Site, y: number, r: number) {
  o.dur.ajoute(forme.cylindre(r * 1.35, r * 1.5, r * 0.5, 20), LAITON, { y: y + r * 0.25 });
  o.dur.ajoute(forme.sphere(r, 18), ['#b8322e', '#e2534b'], { y: y + r * 0.5, sy: 0.72 });
}

/** Le plan punaisé au mur : le module, et son rêve, les cinq salles branchées ensemble. */
const plan = () =>
  toile(400, 512, (c) => {
    c.fillStyle = '#2f5d86';
    c.fillRect(0, 0, 400, 512);
    c.strokeStyle = 'rgba(255,255,255,.13)';
    c.lineWidth = 1.5;
    c.beginPath();
    for (let i = 1; i < 16; i++) c.moveTo(i * 26, 0), c.lineTo(i * 26, 512), c.moveTo(0, i * 32), c.lineTo(400, i * 32);
    c.stroke();
    dessinerLogo(c, 200, 62, 310, '#fff6e2');
    c.strokeStyle = '#e9f3fa';
    c.lineCap = c.lineJoin = 'round';
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(118, 128, 164, 170, 12);
    for (const r of [60, 46, 17]) c.moveTo(200 + r, 218), c.arc(200, 218, r, 0, Math.PI * 2);
    c.moveTo(180, 128), c.arc(200, 128, 20, Math.PI, 0);
    c.stroke();
    // Les ondes, de chaque côté
    c.lineWidth = 4;
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(200 + k * 70, 213, 36 + i * 20, k > 0 ? -0.6 : Math.PI - 0.6, k > 0 ? 0.6 : Math.PI + 0.6);
      c.stroke();
    }
    // Un seul fil pour les cinq salles
    c.beginPath();
    c.moveTo(200, 298), c.lineTo(200, 352), c.moveTo(56, 352), c.lineTo(344, 352);
    NUMS.forEach((_, i) => (c.moveTo(56 + i * 72, 352), c.lineTo(56 + i * 72, 384)));
    c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '600 34px "Fredoka", sans-serif';
    NUMS.forEach((n, i) => {
      c.fillStyle = TEINTES[n][1];
      c.beginPath();
      c.roundRect(28 + i * 72, 384, 56, 56, 10);
      c.fill();
      c.stroke();
      c.fillStyle = '#fff6e2';
      c.fillText(String(n), 56 + i * 72, 414);
    });
    // Entouré trois fois au crayon : il en rêve
    c.strokeStyle = '#ffd257';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.ellipse(200, 412 + i * 2, 186 - i * 3, 50 + i * 4, (i - 1) * 0.025, 0.3 * i, Math.PI * 2 + 0.3 * i);
      c.stroke();
    }
  }, 1, 1);

/**
 * L'invention d'Émile, autour de son établi : le grand prototype, qui bat au rythme du métronome, le plan, et les cinq
 * modules à finir, un par salle. Rend l'animation.
 */
function subBadger(s: Site, x: number): (t: number) => void {
  // Le prototype, monté dans un vieux meuble, sur des roulettes
  const px = x - 1.95;
  const e = tourne(s, { x: px, z: 0.52 });
  const [l, h, y0] = [0.94, 1.36, 0.14];
  for (const a of [-1, 1]) for (const b of [-1, 1]) e.dur.ajoute(forme.sphere(0.075, 10), NOIR, { x: a * 0.36, y: 0.075, z: b * 0.26 });
  e.dur.ajoute(forme.boite(l, h, 0.74, 0.07), BOIS, { y: y0 + h / 2 });
  e.dur.ajoute(forme.boite(l - 0.12, h - 0.12, 0.05, 0.05), BAFFLE, { y: y0 + h / 2, z: 0.365 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) e.dur.ajoute(forme.boite(0.17, 0.17, 0.1, 0.03, 1), LAITON, { x: a * (l / 2 - 0.05), y: y0 + h / 2 + b * (h / 2 - 0.05), z: 0.35 });
  saladier(e, 0.33, 0.66, 0.4);
  poussoir(e, y0 + h, 0.11);
  // Rafistolé : du ruban adhésif, et le gros câble qui part à l'établi
  e.fin.ajoute(forme.boite(0.3, 0.075, 0.012, 0.004, 1), '#d8cfae', { x: -0.3, y: 0.27, z: 0.395, rz: 0.5 });
  s.dur.ajoute(tube([[px + 0.46, 1.2, 0.3], [px + 0.62, 1.32, 0.34], [px + 0.72, 1.12, 0.4], [px + 0.9, 1.0, 0.42], [px + 1.12, 1.02, 0.5]], 0.028), '#e2534b');
  const plaque = toile(512, 144, (c) => {
    c.fillStyle = TONS_LOGO.plaque;
    c.fillRect(0, 0, 512, 144);
    dessinerLogo(c, 256, 74, 470);
  }, 1, 1);
  s.pose(new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.214), courber(new THREE.MeshBasicMaterial({ map: plaque }))), px, 1.24, 0.914);
  s.pose(new THREE.Mesh(new THREE.PlaneGeometry(0.94, 1.2), courber(new THREE.MeshBasicMaterial({ map: plan(), color: '#d8d2cc' }))), px + 0.02, 2.62, 0.05);
  for (const a of [-1, 1]) for (const b of [-1, 1]) s.dur.ajoute(forme.sphere(0.03, 8), '#e2534b', { x: px + 0.02 + a * 0.42, y: 2.62 + b * 0.55, z: 0.07 });

  // Les cinq modules, sur leur étagère : deux finis, un sans sa membrane, un en bois nu, et un carton pour le dernier
  const ye = 3.3;
  s.dur.ajoute(forme.boite(2.66, 0.08, 0.44, 0.03), BOIS, { x, y: ye, z: 0.26 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.07, 0.24, 0.3, 0.02, 1), BOIS, { x: x + c * 1.0, y: ye - 0.14, z: 0.18 });
  const finis: number[] = [];
  NUMS.forEach((n, i) => {
    const mx = x + (i - 2) * 0.52;
    const m = tourne(s, { x: mx, y: ye + 0.04, z: 0.27, ry: [0.05, -0.06, 0.04, -0.03, 0.12][i] });
    const [a, b] = [0.42, 0.44];
    if (n === 5) {
      m.dur.ajoute(forme.boite(a, 0.36, 0.3, 0.02, 1), ['#b98a58', '#d2a570'], { y: 0.18 });
      m.fin.ajoute(forme.tore(0.11, 0.012, 24), BANDE, { y: 0.18, z: 0.152 });
      m.fin.ajoute(forme.disque(0.035, 16), BANDE, { y: 0.18, z: 0.153 });
      return;
    }
    m.dur.ajoute(forme.boite(a, b, 0.32, 0.045), n === 4 ? BOIS_CLAIR : TEINTES[n], { y: b / 2 });
    if (n === 4) {
      m.fin.ajoute(forme.disque(0.15, 28), '#5a3826', { y: 0.2, z: 0.162 });
      return;
    }
    saladier(m, 0.15, 0.2, 0.165);
    if (n === 3) {
      // Il attend sa membrane : les fils pendent
      for (const [k, ton] of [[-0.05, '#e2534b'], [0.03, '#f2b53a'], [0.07, '#58c07a']] as const) m.fin.ajoute(tube([[k, 0.24, 0.17], [k * 1.4, 0.2, 0.25], [k * 2, 0.06, 0.24], [k * 2.4, -0.1 - Math.abs(k), 0.26]], 0.011, 14), ton);
      return;
    }
    poussoir(m, b, 0.05);
    finis.push(mx);
  });

  // Ce qui bat : les trois membranes, et des écrous qui sautent sur le prototype
  const bat = [[px, 0.66, 0.935, 0.31], ...finis.map((mx) => [mx, ye + 0.24, 0.45, 0.138])].map(([bx, by, bz, r]) => {
    const g = new THREE.Mesh(membrane(r), materiauLot());
    g.frustumCulled = false;
    s.pose(g, bx, by, bz);
    return { g, bz, r };
  });
  const N = 6;
  const ecrous = new THREE.InstancedMesh(new THREE.TorusGeometry(0.036, 0.016, 6, 6), courber(new THREE.MeshStandardMaterial({ color: '#c9d0dc', roughness: 0.5 })), N);
  ecrous.frustumCulled = false;
  s.pose(ecrous, 0, 0, 0);
  const al = hasard(12);
  const places = Array.from({ length: N }, (_, i) => ({ x: px + (i % 2 ? 1 : -1) * (0.2 + al() * 0.2), z: 0.32 + al() * 0.42, h: 0.05 + al() * 0.07, a: al() * 3 }));
  return (t) => {
    // Calé sur le métronome, à 95 battements par minute
    const u = (t * 95) / 60;
    const f = u - Math.floor(u);
    const coup = t ? Math.exp(-f * 7) * Math.cos(f * 26) : 0;
    for (const { g, bz, r } of bat) g.position.z = bz + coup * r * 0.17;
    const saut = t ? Math.max(0, Math.sin(Math.min(1, f / 0.42) * Math.PI)) : 0;
    places.forEach((q, i) => ecrous.setMatrixAt(i, matrice({ x: q.x, y: 1.52 + saut * q.h, z: q.z, rx: Math.PI / 2 + saut * q.a * 0.4, rz: q.a })));
    ecrous.instanceMatrix.needsUpdate = true;
  };
}

/** Le bac des cassettes perdues : il ne jette rien, on ne sait jamais. */
function cimetiere(s: Site, x: number, z: number) {
  s.dur.ajoute(forme.cylindre(0.46, 0.38, 0.62, 20), ['#5a636f', '#808b99'], { x, y: 0.32, z });
  s.dur.ajoute(forme.tore(0.46, 0.03, 26), METAL, { x, y: 0.63, z, rx: Math.PI / 2 });
  const al = hasard(23);
  for (let i = 0; i < 9; i++) s.dur.ajoute(forme.boite(0.44, 0.09, 0.27, 0.02, 1), i % 3 ? ['#2f262c', '#463b43'] : CASSETTES[i % 9], { x: x + (al() - 0.5) * 0.42, y: 0.62 + al() * 0.2, z: z + (al() - 0.5) * 0.42, rx: al() * 1.4 - 0.7, ry: al() * 3, rz: al() * 1.2 - 0.6 });
  for (let i = 0; i < 16; i++) s.fin.ajoute(forme.tore(0.12 + (i % 3) * 0.05, 0.013, 16), BANDE, { x: x + (al() - 0.5) * 0.62, y: 0.7 + al() * 0.16, z: z + (al() - 0.5) * 0.5, rx: al() * 3, ry: al() * 3 });
  s.fin.ajoute(tube([[x - 0.4, 0.68, z + 0.1], [x - 0.56, 0.4, z + 0.2], [x - 0.6, 0.05, z + 0.3], [x - 0.9, 0.03, z + 0.2], [x - 1.05, 0.03, z + 0.45]], 0.015, 24), BANDE);
}

// ------------------------------------------------------------------ ce qui bouge
/** Le cône de lumière, de l'objectif au hublot. Un matériau chacun : les films n'ont pas la même lumière. */
function faisceau(): THREE.BufferGeometry {
  const a = new THREE.Vector3(0, BOUT.y, BOUT.z);
  const b = new THREE.Vector3(0, HUBLOT.y, 0.12);
  const long = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(1, 0.17, 1, 28, 1, true);
  const p = g.getAttribute('position');
  const ton: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const loin = p.getY(i) > 0;
    // Rond à l'objectif, large comme l'image au hublot
    p.setXYZ(i, p.getX(i) * (loin ? 0.56 : 0.6), (p.getY(i) + 0.5) * long, p.getZ(i) * (loin ? 0.34 : 0.6));
    // Presque éteint au hublot, sinon on ne voit plus le film
    ton.push(...(loin ? [0.1, 0.1, 0.1] : [1, 1, 1]));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(ton, 3));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  return g.translate(a.x, a.y, a.z);
}

const LUEURS_FILM = ['#fff0c8', '#cfe4ff', '#ffe0b4', '#ffd2d8', '#e6f2d0'].map((t) => new THREE.Color(t));

/** Poussière qui danse dans les faisceaux allumés. */
function poussiere(s: Site) {
  const N = 26;
  const pos = new Float32Array(5 * N * 3);
  const al = hasard(55);
  const g = Array.from({ length: 5 * N }, () => [al(), al() * 6.28, al(), 0.4 + al() * 0.8]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(geo, courber(new THREE.PointsMaterial({
    size: 0.05, map: toile(32, 32, (c) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(16, 16, 14, 0, 7);
      c.fill();
    }, 1, 1), color: '#fff3cf', transparent: true, opacity: 0.8, depthWrite: false,
  })));
  m.frustumCulled = false;
  s.pose(m, 0, 0, 0);
  return (t: number, allume: boolean[]) => {
    g.forEach(([a, b, r, v], i) => {
      const n = Math.floor(i / N);
      const u = (a + t * 0.022 * v) % 1;
      const large = (0.12 + u * 0.4) * Math.sqrt(r);
      const w = b + t * 0.3 * v;
      pos[i * 3] = xDe(n + 1) + Math.cos(w) * large;
      pos[i * 3 + 1] = allume[n] ? BOUT.y + (HUBLOT.y - BOUT.y) * u + Math.sin(w * 1.3) * large * 0.6 : -20;
      pos[i * 3 + 2] = BOUT.z + (0.14 - BOUT.z) * u;
    });
    geo.attributes.position.needsUpdate = true;
  };
}

/** Le papillon de nuit : il habite la cabine, et suit la lumière. */
function papillon(s: Site) {
  const g = new THREE.Group();
  const mat = courber(new THREE.MeshBasicMaterial({ color: '#f1dfb8', side: THREE.DoubleSide }));
  const ailes = [-1, 1].map((c) => {
    const f = new THREE.Shape();
    f.moveTo(0, -0.03);
    f.quadraticCurveTo(c * 0.1, -0.12, c * 0.13, -0.02);
    f.quadraticCurveTo(c * 0.17, 0.12, 0, 0.05);
    const a = new THREE.Mesh(new THREE.ShapeGeometry(f), mat);
    g.add(a);
    return a;
  });
  const corps = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), courber(new THREE.MeshBasicMaterial({ color: '#8a6a48' })));
  corps.scale.set(0.8, 2.4, 0.8);
  g.add(corps);
  s.pose(g, 0, -20, 0);
  let x = 0;
  let la = false;
  return (t: number, dt: number, j: THREE.Vector3, allume: boolean[]) => {
    const vus = NUMS.filter((n) => allume[n - 1]).sort((a, b) => Math.abs(xDe(a) - j.x) - Math.abs(xDe(b) - j.x));
    g.visible = vus.length > 0;
    if (!vus.length) return;
    const but = xDe(vus[0]);
    x = la ? x + (but - x) * (1 - Math.exp(-dt * 0.9)) : but;
    la = true;
    g.position.set(x + Math.sin(t * 1.1) * 0.42 + Math.sin(t * 2.7) * 0.12, 2.5 + Math.sin(t * 1.7) * 0.24 + Math.sin(t * 5.1) * 0.04, 1.35 + Math.cos(t * 1.1) * 0.34);
    g.rotation.z = Math.sin(t * 1.9) * 0.5;
    const b = Math.sin(t * 21) * 0.95;
    ailes[0].rotation.y = b;
    ailes[1].rotation.y = -b;
  };
}

/** Vapeur de la cafetière : Émile n'est jamais loin. */
function vapeur(s: Site, x: number, y: number, z: number) {
  const bouffees = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), courber(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })));
    s.pose(m, x, y, z);
    return m;
  });
  return (t: number) =>
    bouffees.forEach((m, i) => {
      const u = (t * 0.28 + i / 4) % 1;
      m.position.set(x + Math.sin(u * 5 + i) * 0.06, y + u * 0.72, z);
      m.scale.setScalar(0.45 + u * 1.1);
      m.material.opacity = Math.sin(u * Math.PI) * 0.34;
    });
}

// ---------------------------------------------------------------------------
export function creerCabineProjection(): Lieu {
  const p = piece(L, PROF, H, { mur: briques(L / 4, H / 4), cote: briques(PROF / 4, H / 4), sol: plancher(), fond: '#1a2029' });
  const ch = chantier();
  const s = site(ch, 0, 0);
  boiseries(s, L, PROF, H, 4.75, ['#5a3826', '#7a4f35']);
  const obstacles: Obstacle[] = [];
  const sieges: Siege[] = [];

  // --- Les cinq projecteurs et leurs hublots
  const plans: THREE.BufferGeometry[] = [];
  const bords: THREE.BufferGeometry[] = [];
  for (const n of NUMS) {
    const x = xDe(n);
    magnetoscope(s, n);
    hublot(s, n);
    HISTOIRES[n](tourne(s, { x, z: ZM }), s, obstacles);
    obstacles.push({ type: 'boite', x0: x - 0.9, x1: x + 0.9, z0: 0, z1: ZM + 0.62 });
    // Sa marque au sol, en ruban adhésif, comme sur un plateau
    for (const c of [-1, 1]) s.fin.ajoute(forme.boite(0.42, 0.012, 0.07, 0.004, 1), TEINTES[n][1], { x: x + (n === 4 ? 0.1 : 0), y: 0.008 + c * 0.002, z: n === 4 ? 3.85 : 3.4, ry: (c * Math.PI) / 4 });
    const g = new THREE.PlaneGeometry(HUBLOT.l, HUBLOT.h).translate(x, HUBLOT.y, 0.03);
    const t = new THREE.Color(TEINTES[n][1]).lerp(new THREE.Color('#ffffff'), 0.25);
    g.setAttribute('color', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [t.r, t.g, t.b]), 3));
    plans.push(g);
    const v = new THREE.PlaneGeometry(HUBLOT.l, HUBLOT.h);
    const uv = v.getAttribute('uv');
    for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * 0.375 + n * 0.17);
    bords.push(v);
  }
  s.pose(new THREE.Mesh(mergeGeometries(plans), courber(new THREE.MeshBasicMaterial({ map: vueSalle(), vertexColors: true }))), 0, 0, 0);
  const ecrans = NUMS.map((n) => {
    const e = new EcranSalle(n, 0.9, 0.46, 384);
    s.pose(e.mesh, xDe(n), HUBLOT.y + 0.1, 0.045);
    return e;
  });
  const mapPublic = public_();
  const matPublic = courber(new THREE.MeshBasicMaterial({ map: mapPublic, transparent: true, depthWrite: false }));
  const publics = bords.map((g, i) => {
    const m = new THREE.Mesh(g, matPublic);
    s.pose(m, xDe(i + 1), HUBLOT.y, 0.06);
    return m;
  });
  for (const n of NUMS) s.pose(verre(HUBLOT.l, HUBLOT.h), xDe(n), HUBLOT.y, 0.08);

  const cone = faisceau();
  const cones = NUMS.map((n) => {
    const m = new THREE.Mesh(cone, courber(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
    m.frustumCulled = false;
    s.pose(m, xDe(n), 0, 0);
    return m;
  });
  // Les moyeux des cassettes : dix pièces, un seul appel de dessin
  const moyeux = new THREE.InstancedMesh(moyeu(), materiauLot(), 10);
  moyeux.frustumCulled = false;
  s.pose(moyeux, 0, 0, 0);
  const berceaux = NUMS.map((n) => matrice({ x: xDe(n), z: ZM }).multiply(matrice(BERCEAU)));
  // Les pales du ventilateur de la doyenne
  const lotPales = new Lot();
  for (let i = 0; i < 4; i++) lotPales.ajoute(forme.boite(0.1, 0.19, 0.012, 0.005, 1), '#6e8db0', { x: Math.sin(i * 1.571) * 0.1, y: Math.cos(i * 1.571) * 0.1, rz: -i * 1.571, ry: 0.4 });
  const pales = new THREE.Mesh(lotPales.geometrie(), materiauLot());
  s.pose(pales, xDe(1) + 0.62, 1.96, ZM - 0.2);
  // Le voyant de chaque salle, au tableau électrique
  const xt = -ECART / 2;
  const voyants = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 12, 8), courber(new THREE.MeshBasicMaterial()), 5);
  voyants.frustumCulled = false;
  NUMS.forEach((n, i) => voyants.setMatrixAt(i, matrice({ x: xt + (n - 3) * 0.2, y: 2.9, z: 0.28 })));
  s.pose(voyants, 0, 0, 0);

  // --- Entre les machines
  ardoise(s, xDe(1) + ECART / 2);
  carton(s, { x: xDe(1) + ECART / 2 + 0.05, z: 0.62, ry: 0.1, s: 0.9 }, 'cassettes');
  tableauElectrique(s, xt);
  // Seau et balai, puis l'extincteur
  s.dur.ajoute(forme.cylindre(0.2, 0.15, 0.36, 16), ['#4f7f94', '#7fb0c2'], { x: xt - 0.24, y: 0.19, z: 0.5 });
  s.dur.ajoute(forme.cylindre(0.024, 0.024, 1.6, 8), BOIS_CLAIR, { x: xt - 0.24, y: 0.98, z: 0.32, rx: -0.16 });
  s.dur.ajoute(forme.cylindre(0.13, 0.13, 0.5, 16), ['#b8322e', '#e2534b'], { x: xt + 0.3, y: 0.32, z: 0.4 });
  s.dur.ajoute(forme.sphere(0.13, 14), '#e2534b', { x: xt + 0.3, y: 0.57, z: 0.4, sy: 0.6 });
  s.dur.ajoute(forme.boite(0.2, 0.05, 0.06, 0.02, 1), NOIR, { x: xt + 0.34, y: 0.7, z: 0.4 });
  const heure = horloge(s, ECART / 2, 2.62);
  radiateur(s, ECART / 2);
  photos(s, ECART * 1.5);
  carton(s, { x: ECART * 1.5 - 0.08, z: 0.55, ry: -0.08, s: 0.95 });
  carton(s, { x: ECART * 1.5, y: 0.57, z: 0.52, ry: 0.16, s: 0.7 });
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * ECART;
    suspension(s, x);
    obstacles.push({ type: 'boite', x0: x - 0.7, x1: x + 0.7, z0: 0, z1: 1.0 });
  }
  // Le chemin de câbles, d'un bout à l'autre
  for (const z of [0.1, 0.5]) s.dur.ajoute(forme.boite(L - 0.4, 0.09, 0.04, 0.015, 1), METAL, { y: 4.22, z });
  for (let i = 0; i < 40; i++) s.fin.ajoute(forme.boite(0.05, 0.03, 0.4, 0.01, 1), '#8a93a6', { x: -L / 2 + 0.5 + i * 0.615, y: 4.2, z: 0.3 });
  NUMS.forEach((n, i) => s.fin.ajoute(forme.cylindre(0.032, 0.032, L - 0.6, 7), TEINTES[n][i % 2], { y: 4.27 + (i % 2) * 0.03, z: 0.18 + i * 0.062, rz: Math.PI / 2 }));

  // --- À gauche, chez Émile
  const xf = -11.1;
  const vitre = lucarne(s, xf - 0.1, 3.52, 0.34);
  etagereCafe(s, xf, 2.36);
  coinCafe(s, xf);
  const fume = vapeur(s, xf - 0.55, 1.5, 0.45);
  porteManteau(s, -9.22);
  radio(s, -9.2);
  obstacles.push({ type: 'boite', x0: -L / 2, x1: -8.45, z0: 0, z1: 0.86 });
  tapisRond(s, -9.75, 4.35, 1.55, ['#6e1e2a', '#f3dcae', '#33506d', '#4b6b8c']);
  // De son fauteuil, il voit toute la rangée
  const f = { x: -9.95, z: 4.5, dir: Math.PI / 2 };
  fauteuil(s, f.x, f.z, f.dir, 1, ['#6b3f28', '#8f5a3a'], obstacles, sieges);
  patchwork(tourne(s, { x: f.x, z: f.z, ry: f.dir }), ['#f3dcae', '#4fa396', '#e08f9d', '#a93b45', '#f2b53a', '#4b6b8c'], CREME);
  gueridon(s, -9.95, 3.32, obstacles);
  litDeCamp(s, -11.75, 4.5);
  obstacles.push({ type: 'boite', x0: -L / 2, x1: -11.2, z0: 3.3, z1: 5.6 });
  // Une caisse en guise de table de nuit, et le réveil
  s.dur.ajoute(forme.boite(0.56, 0.42, 0.46, 0.03, 1), BOIS_CLAIR, { x: -12.0, y: 0.21, z: 2.98 });
  s.dur.ajoute(forme.cylindre(0.12, 0.12, 0.09, 20), '#e2534b', { x: -11.95, y: 0.56, z: 3.0, rx: Math.PI / 2 });
  s.fin.ajoute(forme.cylindre(0.095, 0.095, 0.02, 20), '#fff9ea', { x: -11.95, y: 0.56, z: 3.045, rx: Math.PI / 2 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.sphere(0.045, 10), LAITON, { x: -11.95 + c * 0.07, y: 0.69, z: 3.0 });
  obstacles.push({ type: 'boite', x0: -L / 2, x1: -11.7, z0: 2.7, z1: 3.3 });
  plante(s, -11.9, 6.5, 1.1);
  obstacles.push({ type: 'rond', x: -11.9, z: 6.5, r: 0.3 });

  // --- À droite, l'atelier
  const xa = 10.75;
  atelier(s, xa);
  const bat = subBadger(s, xa);
  obstacles.push({ type: 'boite', x0: xa - 2.45, x1: L / 2, z0: 0, z1: 1.0 });
  const balancier = new THREE.Mesh(
    new Lot().ajoute(forme.cylindre(0.01, 0.01, 0.46, 6), LAITON, { y: 0.23 }).ajoute(forme.boite(0.07, 0.06, 0.03, 0.01, 1), '#e2534b', { y: 0.34 }).geometrie(),
    materiauLot(),
  );
  balancier.frustumCulled = false;
  s.pose(balancier, xa + 1.12, 1.1, 0.67);
  // Le tabouret
  const tb = { x: xa - 0.5, z: 1.75 };
  for (let i = 0; i < 4; i++) s.dur.ajoute(forme.cylindre(0.025, 0.03, 0.42, 8), METAL, { x: tb.x + Math.cos(i * 1.571 + 0.785) * 0.17, y: 0.2, z: tb.z + Math.sin(i * 1.571 + 0.785) * 0.17 });
  s.dur.ajoute(forme.cylindre(0.27, 0.25, 0.1, 22), BORDEAUX, { x: tb.x, y: 0.42, z: tb.z });
  sieges.push({ x: tb.x, z: tb.z, dir: Math.PI, y: 0.46 });
  obstacles.push({ type: 'rond', x: tb.x, z: tb.z, r: 0.28 });
  // Ses archives, contre le mur
  etagere(tourne(s, { x: L / 2, z: 3.75, ry: -Math.PI / 2 }), 0, 3.0, 2.72, 5, 6);
  obstacles.push({ type: 'boite', x0: L / 2 - 0.62, x1: L / 2, z0: 2.1, z1: 5.4 });
  cimetiere(s, 11.55, 6.3);
  obstacles.push({ type: 'rond', x: 11.55, z: 6.3, r: 0.48 });
  pile(s, 9.35, 0, 1.6, 4, 5);
  obstacles.push({ type: 'rond', x: 9.35, z: 1.6, r: 0.34 });

  paillasson(s, PROF - 0.75);

  const halo = lueurs(s, [
    // Sous les suspensions, sur le mur puis au sol
    ...[-1.5, -0.5, 0.5, 1.5].flatMap((k) => [
      { x: k * ECART, y: 3.3, z: 0.03, r: 1.7, ton: '#c9823f' },
      { x: k * ECART, y: 0.05, z: 2.2, rx: -Math.PI / 2, r: 1.7, ton: '#c98a4a' },
    ]),
    { x: -9.95, y: 0.06, z: 3.6, rx: -Math.PI / 2, r: 1.6, ton: '#d98f4a' },
    { x: xa - 0.6, y: 1.9, z: 0.14, r: 1.3, ton: '#d99a55' },
    { x: xa - 0.6, y: 0.05, z: 1.9, rx: -Math.PI / 2, r: 1.5, ton: '#c98a4a' },
    { x: 0, y: 0.05, z: 5.2, rx: -Math.PI / 2, r: 1.9, ton: '#a8713c' },
  ], 0.5);

  // La ronde d'Émile : ses machines d'abord, et le reste de sa vie entre deux
  const nord = Math.PI;
  const devant = (n: Num, z = 3.4): Etape => ({ genre: 'regard', x: xDe(n), z, dir: nord, humeur: n === 4 ? 'goutte' : n === 2 ? 'fleur' : 'note' });
  const etapes: Etape[] = [
    // À côté de la 3, pour que le joueur ne le cache pas en arrivant
    { ...devant(3, 3.3), x: 1.05, dir: -2.6 }, devant(1), devant(2), devant(4, 3.85), devant(5),
    { genre: 'regard', x: xDe(1) + ECART / 2, z: 1.35, dir: nord, pose: 'fouiller', humeur: 'film' },
    { genre: 'regard', x: xa + 0.5, z: 1.35, dir: nord, pose: 'fouiller', humeur: 'goutte' },
    { genre: 'regard', x: -9.2, z: 1.25, dir: nord, pose: 'danser', humeur: 'note' },
    { genre: 'regard', x: xf + 0.4, z: 1.25, dir: nord, humeur: 'coeur' },
    { genre: 'siege', x: f.x, z: f.z, dir: f.dir, y: sieges[0].y },
  ];

  const allume = NUMS.map(() => false);
  const montre = afficheurs(s);
  const grains = poussiere(s);
  const vole = papillon(s);
  const spin = new THREE.Matrix4();
  const tours = NUMS.map((n) => bobines(n).map((r) => 0.37 / r));
  const tourner = (t: number) => {
    berceaux.forEach((b, i) => MOYEUX.forEach((x, k) => {
      // La bande va à la même vitesse partout : une petite bobine tourne plus vite qu'une grosse
      spin.makeRotationZ(allume[i] ? -t * tours[i][k] - i : i).setPosition(x, 0.3, 0.115);
      moyeux.setMatrixAt(i * 2 + k, spin.premultiply(b));
    }));
    moyeux.instanceMatrix.needsUpdate = true;
  };

  // On s'installe devant la machine de son choix : elle ne change que le décor du mini-jeu
  const machines = NUMS.map((n): PointAction => {
    const [x, z] = [xDe(n) + (n === 4 ? 0.1 : 0), n === 4 ? 3.85 : 3.4];
    return { id: `machine-${n}`, x, z, r: 1.2, ancre: [x, 1.62, z], regard: nord, boite: new THREE.Box3(new THREE.Vector3(xDe(n) - 0.9, 0, ZM - 0.6), new THREE.Vector3(xDe(n) + 0.9, 2.5, ZM + 0.6)) };
  });

  // L'atelier d'Émile, au fond à droite : seul endroit du village où fabriquer une cassette (manifeste §13.4)
  const pointAtelier: PointAction = {
    id: 'atelier',
    x: xa + 0.45,
    z: 1.55,
    r: 1.65,
    ancre: [xa, 1.95, 0.55],
    regard: nord,
    boite: new THREE.Box3(new THREE.Vector3(xa - 1.5, 0, 0), new THREE.Vector3(xa + 1.5, 2.6, 1.15)),
  };

  const base = lieu({ id: 'projection', p, ch, L, PROF, obstacles, sieges, vitres: [vitre], largeur: 6.6, points: [...machines, pointAtelier], tamis: 0.74 });
  return {
    ...base,
    vie: { etapes, amis: false, passants: 0, ronde: true },
    affiches: (enCours, prochaines, secret = false) => {
      const passe = aLaffiche(enCours, prochaines);
      const vert = new THREE.Color('#7dffb0');
      const rouge = new THREE.Color('#c8463f');
      NUMS.forEach((_, i) => {
        const film = passe[i];
        allume[i] = Boolean(film?.titre);
        ecrans[i].montrer(film?.titre ?? null, film?.url ?? null, secret);
        cones[i].visible = publics[i].visible = allume[i];
        voyants.setColorAt(i, allume[i] ? vert : rouge);
      });
      if (voyants.instanceColor) voyants.instanceColor.needsUpdate = true;
    },
    maj: (dt, t, j, demi) => {
      base.maj(dt, t, j, demi);
      heure();
      montre(t, allume);
      tourner(t);
      grains(t, allume);
      vole(t, dt, j, allume);
      fume(t);
      cones.forEach((m, i) => {
        // La lumière change à chaque plan du film, et tremble un peu entre deux
        const plan = Math.floor(t * 0.7 + i * 2.3);
        m.material.color.copy(LUEURS_FILM[(plan * 3 + i) % 5]);
        m.material.opacity = 0.34 + ((plan * 7 + i * 3) % 5) * 0.045 + Math.sin(t * 23 + i) * 0.02;
      });
      halo.opacity = 0.5 + Math.sin(t * 1.3) * 0.015;
      bat(t);
      pales.rotation.z = -t * 11;
      balancier.rotation.z = Math.sin(t * Math.PI * (95 / 60)) * 0.42;
    },
  };
}
