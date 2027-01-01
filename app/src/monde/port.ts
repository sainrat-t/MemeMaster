/**
 * Le port de Lazare, au sud de la plage : long ponton, quai, cabane, petit phare et son bateau, « Le Chat Mouillé ».
 * Lazare déteste l'eau : il y a des bouées partout. On embarque en lui parlant.
 * Le plan (où l'on marche) est dans `portPlan.ts`.
 */
import * as THREE from 'three';
import type { MomentDuJour } from '../domain/semaine';
import { BOIS, BOIS_CLAIR, banc, site, type Chantier, type Site } from './batiments';
import type { Champ } from './champ';
import type { Obstacle } from './chemin';
import { courber, uniformsCourbure } from './courbure';
import { Lot, forme, hasard, materiauLot, type Couleur, type Pose } from './lot';
import { enseigne } from './panneaux';
import { chantier, finir } from './piece';
import { BATEAU, JOSEPH, LAZARE, MAT, PONTON, QUAI, hauteurPonton, houle } from './portPlan';
import { NIVEAU_EAU, relief, uniformsEau } from './terrain';
import type { Etape, PointAction } from './types';

const MARINE: Couleur = ['#2f4778', '#3f5c96'];
const MARINE_UNI = '#35508a';
const CREME: Couleur = ['#efe4cd', '#fffaf0'];
const CORAIL = '#e2675a';
const CORDE = '#dcc190';
const PLANCHES = ['#b9804f', '#c58d59', '#b07848', '#bf8752'];
const PILOTIS: Couleur = ['#5f3f29', '#8a5c39'];
/** Bas des pilotis, sous le fond visible. */
const FOND = -1.15;

const BANC = { x: 1.6, z: 32.05 };
/** `porte` : décalage de la porte sur la façade. */
const CABANE = { x: -2.35, z: 30.7, l: 3, p: 1.9, porte: -0.62 };
/** `feu` : hauteur de la lampe au-dessus du quai. */
const PHARE = { x: 4.7, z: 29.25, r: 1.28, feu: 4.78 };
/** Lanternes du ponton, une rive puis l'autre. */
const LANTERNES = [20, 23, 26].map((z, i) => ({ x: PONTON.x + (i % 2 ? 1 : -1), z }));

const Y = new THREE.Vector3(0, 1, 0);

/** Barre ronde tendue entre deux points. */
export function barre(l: Lot, a: THREE.Vector3, b: THREE.Vector3, r: number, ton: Couleur) {
  const d = b.clone().sub(a);
  const n = d.length();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.divideScalar(n)));
  l.ajoute(forme.cylindre(1, 1, 1, 8), ton, {
    x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, rx: e.x, ry: e.y, rz: e.z, sx: r, sy: n + r * 0.6, sz: r,
  });
}

/** Cordage qui pend entre deux points. */
export function corde(l: Lot, a: THREE.Vector3, b: THREE.Vector3, creux: number, r = 0.028) {
  const n = 6;
  const p = (u: number) => a.clone().lerp(b, u).setY(a.y + (b.y - a.y) * u - 4 * creux * u * (1 - u));
  for (let i = 0; i < n; i++) barre(l, p(i / n), p((i + 1) / n), r, CORDE);
}

/** Bouée de sauvetage, à plat dans le plan xy. */
export function bouee(l: Lot, p: Pose, r = 0.25) {
  const b = l.repere(p);
  b.ajoute(forme.tore(r, r * 0.34, 28), '#fffaf0', {});
  for (let i = 0; i < 4; i++) b.ajoute(forme.tore(r, r * 0.37, 8, 0.62), CORAIL, { rz: (i * Math.PI) / 2 + 0.47 });
}

function caisse(l: Lot, p: Pose, c: number, ton: Couleur = BOIS_CLAIR) {
  const b = l.repere(p);
  b.ajoute(forme.boite(c, c, c, 0.03, 1), ton, { y: c / 2 });
  for (const s of [-1, 1]) {
    b.ajoute(forme.boite(0.07, c + 0.03, c + 0.04, 0.02, 1), BOIS, { x: s * (c / 2 - 0.05), y: c / 2 });
    b.ajoute(forme.boite(c - 0.1, 0.07, c + 0.03, 0.02, 1), BOIS, { y: c / 2 + s * (c / 2 - 0.05) });
  }
}

/** Les pieds plantés dans l'eau : c'est d'eux que partent les ondes. */
const pieds: { x: number; z: number; r: number }[] = [];

function pilotis(l: Lot, x: number, z: number, haut: number, r = 0.1) {
  if (relief(x, z) < NIVEAU_EAU - 0.06) pieds.push({ x, z, r: r * 1.08 });
  l.ajoute(forme.cylindre(r, r * 1.12, haut - FOND, 10), PILOTIS, { x, y: (haut + FOND) / 2, z });
}

/** Cercles clairs qui s'élargissent à la surface, autour de chaque pied. Un seul appel de dessin. */
function ondes(): THREE.Mesh {
  // Serrées et légères : elles ancrent le ponton dans l'eau, sans se faire remarquer
  const PORTEE = 0.7;
  const n = 2;
  const pos: number[] = [];
  const local: number[] = [];
  const pied: number[] = [];
  const index: number[] = [];
  const al = hasard(41);
  for (const p of pieds) {
    const o = pos.length / 3;
    const phase = al();
    // Quelques bandes en profondeur, pour épouser la courbure
    for (let j = 0; j <= n; j++)
      for (const c of [-1, 1]) {
        const dz = ((j / n) * 2 - 1) * PORTEE;
        pos.push(p.x + c * PORTEE, NIVEAU_EAU + 0.02, p.z + dz);
        local.push(c * PORTEE, dz);
        pied.push(p.r, phase);
      }
    for (let j = 0; j < n; j++) {
      const a = o + j * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aLocal', new THREE.Float32BufferAttribute(local, 2));
  g.setAttribute('aPied', new THREE.Float32BufferAttribute(pied, 2));
  g.setIndex(index);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniformsCourbure, ...uniformsEau, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) },
    fog: true,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uCourbure; uniform float uCentreZ;
      attribute vec2 aLocal; attribute vec2 aPied;
      varying vec2 vL; varying vec2 vPied;
      #include <fog_pars_vertex>
      void main() {
        vL = aLocal; vPied = aPied;
        vec4 p = modelMatrix * vec4(position, 1.0);
        float dz = p.z - uCentreZ;
        p.y -= uCourbure * dz * dz;
        vec4 mvPosition = viewMatrix * p;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTemps; uniform vec3 uClair; uniform vec3 uEcume;
      varying vec2 vL; varying vec2 vPied;
      #include <fog_pars_fragment>
      float cercle(float d, float r, float e) { return 1.0 - smoothstep(e * 0.45, e, abs(d - r)); }
      void main() {
        float an = atan(vL.y, vL.x);
        float g = vPied.y * 40.0;
        float f = fract(uTemps * 0.2 + vPied.y);
        // Contour irrégulier, propre à chaque pied : il ondule et se creuse à mesure que le cercle s'écarte
        float va = f * 5.0;
        float houle = sin(an * 2.0 + g + va * 0.6) * 0.5 + sin(an * 3.0 - g * 1.7 - va) * 0.4 + sin(an * 5.0 + g * 2.3 + va * 1.3) * 0.22;
        float trait = 0.7 + 0.3 * sin(an * 2.0 - g * 1.3 + va * 0.5);
        float l = length(vL);
        // Un liseré au pied, puis un cercle qui s'éloigne et s'efface
        float a = cercle(l * (1.0 + 0.06 * sin(an * 3.0 + g + uTemps * 0.8)), vPied.x + 0.03, 0.05) * 0.34;
        float r = mix(vPied.x + 0.03, ${(PORTEE - 0.12).toFixed(2)}, f);
        a = max(a, cercle(l * (1.0 + houle * mix(0.05, 0.16, f)), r, 0.036) * smoothstep(0.0, 0.15, f) * (1.0 - f * f) * 0.36 * trait);
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(uClair, uEcume, 0.7), a);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.userData.courbe = true;
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

// ------------------------------------------------------------------ ponton
const ROTULES = [17, 20, 23, 26, 28.4];

function ponton(ch: Chantier, z0: number, z1: number) {
  const r = hasard(Math.round(z0 * 10));
  const pas = 0.4;
  for (let z = z0 + pas / 2; z < z1; z += pas) {
    const y = hauteurPonton(z);
    const pente = Math.atan(hauteurPonton(z + 0.1) - hauteurPonton(z - 0.1)) / 0.2;
    ch.dur.ajoute(forme.boite(PONTON.demi * 2 + 0.06, 0.09, pas - 0.035, 0.025, 1), PLANCHES[Math.floor(r() * 4)], {
      x: PONTON.x + (r() - 0.5) * 0.07, y: y - 0.045, z, rx: -pente * 0.2, ry: (r() - 0.5) * 0.02,
    });
  }
}

/** Poteaux et cordages, d'une rotule à la suivante. */
function gardeCorps(ch: Chantier, i: number) {
  const z = ROTULES[i];
  const y = hauteurPonton(z);
  for (const c of [-1, 1]) {
    const x = PONTON.x + c * PONTON.demi;
    pilotis(ch.dur, x, z, y + 0.42);
    ch.dur.ajoute(forme.sphere(0.115, 10), '#9a6b42', { x, y: y + 0.42, z, sy: 0.55 });
    if (i === ROTULES.length - 1) continue;
    const zs = ROTULES[i + 1];
    const ys = hauteurPonton(zs);
    corde(ch.dur, new THREE.Vector3(x, y + 0.34, z), new THREE.Vector3(x, ys + 0.34, zs), 0.13);
    // Poutre et pilotis intermédiaire, sous les planches
    ch.dur.ajoute(forme.boite(0.12, 0.14, zs - z, 0.03, 1), BOIS, {
      x: x - c * 0.14, y: (y + ys) / 2 - 0.16, z: (z + zs) / 2, rx: Math.atan((y - ys) / (zs - z)),
    });
    pilotis(ch.dur, x - c * 0.12, (z + zs) / 2, (y + ys) / 2 - 0.08, 0.08);
  }
}

function lanterne(ch: Chantier, x: number, z: number, y: number, h = 1.45) {
  const s = site(ch, x, z, y);
  const F = '#2f4778';
  s.dur.ajoute(forme.cylindre(0.045, 0.06, h, 8), PILOTIS, { y: h / 2 });
  s.dur.ajoute(forme.cylindre(0.13, 0.09, 0.05, 10), F, { y: h });
  s.ampoule.ajoute(forme.cylindre(0.1, 0.085, 0.2, 10), '#ffe7a6', { y: h + 0.12 });
  s.dur.ajoute(forme.cylindre(0.03, 0.15, 0.11, 10), F, { y: h + 0.27 });
  s.dur.ajoute(forme.tore(0.045, 0.012, 10), F, { y: h + 0.35 });
}

// ------------------------------------------------------------------ quai
function plancher(ch: Chantier) {
  const { x0, x1, z0, z1 } = QUAI;
  const r = hasard(118);
  const n = 12;
  const pas = (z1 - z0) / n;
  const long = 2.7;
  // Décalage de chaque rangée, en part de planche : d'une rangée à l'autre, le joint saute d'un quart de planche au moins
  const DECALAGES = [0.3, 0.8, 0.5, 0, 0.65, 0.15, 0.9, 0.4, 0.1, 0.6, 0.25, 0.75];
  let ton = 0;
  for (let i = 0; i < n; i++) {
    const joints = [x0];
    for (let x = x0 + DECALAGES[i] * long; x < x1 - 0.6; x += long) if (x > x0 + 0.6) joints.push(x + (r() - 0.5) * 0.16);
    joints.push(x1);
    for (let k = 1; k < joints.length; k++) {
      const [a, b] = [joints[k - 1], joints[k]];
      ton = (ton + 1 + Math.floor(r() * 3)) % 4;
      ch.dur.ajoute(forme.boite(b - a - 0.03, 0.1, pas - 0.03, 0.025, 1), PLANCHES[ton], { x: (a + b) / 2, y: QUAI.y - 0.05, z: z0 + (i + 0.5) * pas });
    }
  }
  ch.dur.ajoute(forme.boite(x1 - x0, 0.2, 0.12, 0.03, 1), BOIS, { x: (x0 + x1) / 2, y: QUAI.y - 0.2, z: z1 - 0.12 });
  for (const u of [0.02, 0.26, 0.5, 0.74, 0.98])
    for (const z of [z0 + 0.15, z1 - 0.1]) pilotis(ch.dur, x0 + (x1 - x0) * u, z, QUAI.y - 0.08, 0.12);
}

function bitte(ch: Chantier, x: number, z: number) {
  const s = site(ch, x, z, QUAI.y);
  s.dur.ajoute(forme.cylindre(0.1, 0.13, 0.26, 12), '#4b566b', { y: 0.13 });
  s.dur.ajoute(forme.sphere(0.15, 12), '#5a6780', { y: 0.27, sy: 0.55 });
  s.dur.ajoute(forme.tore(0.135, 0.032, 16), CORDE, { y: 0.09, rx: Math.PI / 2 });
}

function cabane(ch: Chantier) {
  const { l, p } = CABANE;
  const s = site(ch, CABANE.x, CABANE.z, QUAI.y);
  const h = 1.75;
  const faite = 0.95;
  s.dur.ajoute(forme.boite(l + 0.16, 0.16, p + 0.16, 0.04, 1), BOIS, { y: 0.08, z: -p / 2 });
  s.dur.ajoute(forme.boite(l, h, p, 0.05, 1), MARINE, { y: 0.1 + h / 2, z: -p / 2 });
  for (const z of [-0.06, -p + 0.06]) s.dur.ajoute(forme.pignon(l, faite, 0.1), MARINE[1], { y: h + 0.06, z });
  // Bardage vertical et cornières crème
  for (let i = 1; i < 10; i++) {
    const x = -l / 2 + (l * i) / 10;
    const haut = h + faite * (1 - Math.abs(x) / (l / 2)) - 0.12;
    s.fin.ajoute(forme.boite(0.025, haut, 0.02, 0.008, 1), '#263c68', { x, y: 0.12 + haut / 2, z: 0.005 });
  }
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.12, h, 0.12, 0.03, 1), CREME, { x: c * (l / 2 - 0.03), y: 0.1 + h / 2, z: -0.03 });
  // Toit à deux pans, planches délavées
  const pente = Math.atan(faite / (l / 2));
  const long = Math.hypot(faite, l / 2) + 0.32;
  for (const c of [-1, 1]) {
    const t = s.dur.repere({ y: h + 0.06 + faite + 0.07, z: -p / 2, rz: -c * pente });
    for (let i = 0; i < 5; i++)
      t.ajoute(forme.boite(long / 5 + 0.05, 0.08, p + 0.5, 0.03, 1), i % 2 ? '#c9a06f' : '#b98d5d', {
        x: c * ((i + 0.5) * long) / 5, y: 0.02 - i * 0.012, rz: c * 0.05,
      });
  }
  s.dur.ajoute(forme.boite(0.2, 0.12, p + 0.54, 0.04, 1), BOIS, { y: h + faite + 0.16, z: -p / 2 });
  // Porte
  s.dur.ajoute(forme.boite(0.92, 1.5, 0.08, 0.03, 1), CREME, { x: -0.62, y: 0.86, z: 0.02 });
  s.dur.ajoute(forme.boite(0.74, 1.38, 0.08, 0.03, 1), BOIS_CLAIR, { x: -0.62, y: 0.82, z: 0.06 });
  for (const y of [0.42, 1.2]) s.fin.ajoute(forme.boite(0.68, 0.09, 0.03, 0.01, 1), BOIS, { x: -0.62, y, z: 0.115 });
  s.fin.ajoute(forme.sphere(0.045, 10), '#e8b84e', { x: -0.35, y: 0.8, z: 0.13 });
  // Hublot
  s.dur.ajoute(forme.tore(0.3, 0.06, 24), '#e8b84e', { x: 0.68, y: 1.16, z: 0.03 });
  s.vitre.ajoute(forme.disque(0.3), '#cfeaf2', { x: 0.68, y: 1.16, z: 0.02 });
  for (const rz of [0, Math.PI / 2]) s.fin.ajoute(forme.boite(0.58, 0.035, 0.03, 0.01, 1), '#e8b84e', { x: 0.68, y: 1.16, z: 0.035, rz });
  bouee(s.dur, { x: 0, y: h + 0.42, z: 0.06 }, 0.22);
  // Tuyau de poêle
  s.dur.ajoute(forme.cylindre(0.09, 0.09, 0.8, 10), '#6b7688', { x: 0.85, y: h + 0.75, z: -p * 0.62 });
  s.dur.ajoute(forme.cylindre(0.05, 0.16, 0.12, 10), '#4b566b', { x: 0.85, y: h + 1.2, z: -p * 0.62 });
  // Bottes jaunes, jamais mouillées
  for (const [x, ry] of [[-1.28, 0.1], [-1.1, -0.25]]) {
    const b = s.dur.repere({ x, z: 0.24, ry });
    b.ajoute(forme.cylindre(0.075, 0.07, 0.3, 10), '#f2c14b', { y: 0.17 });
    b.ajoute(forme.sphere(0.085, 10), '#f2c14b', { y: 0.06, z: 0.05, sy: 0.7, sz: 1.3 });
  }
}

/** À l'échelle des personnages : on doit pouvoir passer la porte. Sa base en pierre descend dans l'eau. */
function phare(ch: Chantier) {
  const s = site(ch, PHARE.x, PHARE.z, QUAI.y);
  const pied = 0.2;
  const PIERRE: Couleur = ['#a99d8b', '#d8ccb6'];
  s.dur.ajoute(forme.cylindre(PHARE.r, PHARE.r + 0.1, pied + QUAI.y - FOND, 30), PIERRE, { y: pied - (pied + QUAI.y - FOND) / 2 });
  // Tour : cinq anneaux qui se resserrent, crème et marine
  const n = 5;
  const h = 0.82;
  const ray = (y: number) => 1.04 - (y - pied) * 0.094;
  for (let i = 0; i < n; i++) {
    const y = pied + i * h;
    s.dur.ajoute(forme.cylindre(ray(y + h), ray(y), h, 30), i % 2 ? MARINE : CREME, { y: y + h / 2 });
  }
  // Galerie, lampe et coiffe
  const y = pied + n * h;
  s.dur.ajoute(forme.cylindre(0.92, 0.68, 0.18, 30), CREME, { y: y + 0.06 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    s.fin.ajoute(forme.cylindre(0.022, 0.022, 0.42, 6), '#2f4778', { x: Math.cos(a) * 0.85, y: y + 0.35, z: Math.sin(a) * 0.85 });
  }
  s.dur.ajoute(forme.tore(0.85, 0.03, 36), '#2f4778', { y: y + 0.56, rx: Math.PI / 2 });
  s.dur.ajoute(forme.cylindre(0.5, 0.52, 0.16, 22), MARINE, { y: y + 0.22 });
  s.ampoule.ajoute(forme.cylindre(0.45, 0.45, 0.6, 22), '#ffe7a6', { y: y + 0.58 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    s.fin.ajoute(forme.cylindre(0.024, 0.024, 0.6, 6), '#2f4778', { x: Math.cos(a) * 0.46, y: y + 0.58, z: Math.sin(a) * 0.46 });
  }
  s.dur.ajoute(forme.cylindre(0.08, 0.64, 0.5, 26), MARINE, { y: y + 1.12 });
  s.dur.ajoute(forme.sphere(0.1, 12), '#e8b84e', { y: y + 1.42 });
  // Porte à la taille de celle de la cabane, avec sa marche
  s.dur.ajoute(forme.boite(1.1, 0.12, 0.34, 0.03, 1), PIERRE, { y: 0.06, z: PHARE.r + 0.06 });
  s.dur.ajoute(forme.arche(0.96, 1.02, 0.3), CREME, { y: pied, z: 0.94, rx: -0.07 });
  s.dur.ajoute(forme.arche(0.76, 0.98, 0.3), BOIS_CLAIR, { y: pied, z: 0.99, rx: -0.07 });
  for (const hy of [0.34, 0.92]) s.fin.ajoute(forme.boite(0.7, 0.09, 0.03, 0.01, 1), BOIS, { y: pied + hy, z: 1.15 - hy * 0.07, rx: -0.07 });
  s.fin.ajoute(forme.sphere(0.045, 10), '#e8b84e', { x: 0.25, y: pied + 0.64, z: 1.13 });
  // Deux fenêtres, sur les anneaux crème
  for (const hy of [2.4, 3.86]) {
    const z = ray(hy) - 0.03;
    s.dur.ajoute(forme.arche(0.46, 0.34, 0.16), '#fffaf0', { y: hy - 0.26, z, rx: -0.09 });
    s.vitre.ajoute(forme.arche(0.3, 0.3, 0.04, 0.13), '#cfeaf2', { y: hy - 0.2, z: z + 0.09, rx: -0.09 });
    s.fin.ajoute(forme.boite(0.3, 0.03, 0.02, 0.008, 1), '#fffaf0', { y: hy - 0.02, z: z + 0.105, rx: -0.09 });
  }
}

/** Caisses, filets et beaucoup trop de bouées. */
function fourbi(ch: Chantier) {
  const s = site(ch, -3.65, 32.55, QUAI.y);
  caisse(s.dur, { x: -0.1, z: 0.1, ry: 0.12 }, 0.6);
  caisse(s.dur, { x: 0.62, z: 0.2, ry: -0.2 }, 0.46);
  caisse(s.dur, { x: -0.05, y: 0.62, z: 0.08, ry: -0.35 }, 0.4);
  bouee(s.dur, { x: 0.62, y: 0.53, z: 0.2, rx: Math.PI / 2 }, 0.24);
  bouee(s.dur, { x: 0.68, y: 0.68, z: 0.22, rx: Math.PI / 2 }, 0.24);
  bouee(s.dur, { x: 0.6, y: 0.83, z: 0.18, rx: Math.PI / 2 }, 0.24);
  bouee(s.dur, { x: 0.2, y: 0.3, z: 0.47, rx: -0.25 }, 0.25);
  // Filet en tas et ses flotteurs
  const f = site(ch, -2.15, 32.75, QUAI.y);
  f.dur.ajoute(forme.sphere(0.42, 14), ['#4d8f86', '#79b8a9'], { y: 0.06, sy: 0.42, sz: 0.72 });
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    f.fin.ajoute(forme.tore(0.2 + (i % 3) * 0.07, 0.012, 14), '#3d786f', { x: Math.cos(a) * 0.12, y: 0.17, z: Math.sin(a) * 0.08, rx: 1.35, rz: a });
    if (i % 2) f.dur.ajoute(forme.sphere(0.07, 10), '#f0a94a', { x: Math.cos(a) * 0.34, y: 0.15, z: Math.sin(a) * 0.23 });
  }
}

// ------------------------------------------------------------------ bateau
/** Demi-largeur de la coque, de la poupe (x négatif) à la proue. */
const COUPES: [number, number][] = [
  [-3.7, 1.36], [-3.1, 1.48], [-2.2, 1.55], [-1.2, 1.57], [0, 1.56], [1, 1.47], [1.9, 1.26], [2.7, 0.92], [3.3, 0.56], [3.8, 0.22], [4.02, 0.04],
];
const LISSE = (x: number) => 0.8 + 0.5 * Math.max(0, (x - 0.3) / 3.7) ** 1.7;
const EVASEMENT = (y: number) => 0.8 + 0.2 * Math.min(1, Math.max(0, (y + 0.45) / 1.1)) ** 0.7;

/** Bande de coque entre deux hauteurs. `dedans` : la face intérieure du bordé. */
function bande(bas: (x: number) => number, haut: (x: number) => number, cote: number, dedans = false): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const nv = 4;
  COUPES.forEach(([x, w]) => {
    for (let j = 0; j <= nv; j++) {
      const y = bas(x) + ((haut(x) - bas(x)) * j) / nv;
      pos.push(x - (dedans ? Math.max(0, x - 3) * 0.12 : 0), y, cote * Math.max(0.01, w * EVASEMENT(y) - (dedans ? 0.09 : 0)));
    }
  });
  const m = nv + 1;
  for (let i = 0; i < COUPES.length - 1; i++)
    for (let j = 0; j < nv; j++) {
      const a = i * m + j;
      const q = [a, a + m, a + m + 1, a, a + m + 1, a + 1];
      if (cote > 0 === !dedans) idx.push(...q);
      else idx.push(q[0], q[2], q[1], q[3], q[5], q[4]);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function bateau(ch: Chantier) {
  const { dur, fin, vitre, ampoule } = ch;
  const D = BATEAU.y;
  const pli = (x: number) => LISSE(x) - 0.34;
  for (const c of [-1, 1]) {
    dur.ajoute(bande(() => -0.55, () => -0.12, c), CORAIL);
    dur.ajoute(bande(() => -0.12, pli, c), '#fffaf0');
    dur.ajoute(bande(pli, LISSE, c), MARINE_UNI);
    fin.ajoute(bande(() => D - 0.05, LISSE, c, true), '#e9dcc2');
    // Lisse en bois, tout le long
    for (let i = 0; i < COUPES.length - 1; i++) {
      const [xa, wa] = COUPES[i];
      const [xb, wb] = COUPES[i + 1];
      barre(dur, new THREE.Vector3(xa, LISSE(xa), c * (wa - 0.04)), new THREE.Vector3(xb, LISSE(xb), c * Math.max(0.02, wb - 0.04)), 0.07, '#a9713f');
    }
    // Tableau arrière, ouvert au milieu pour la passerelle
    dur.ajoute(forme.boite(0.1, 0.4, 0.56, 0.03, 1), MARINE, { x: -3.68, y: D + 0.12, z: c * 1.06 });
    dur.ajoute(forme.boite(0.14, 0.08, 0.6, 0.03, 1), '#a9713f', { x: -3.68, y: D + 0.33, z: c * 1.06 });
  }
  dur.ajoute(forme.boite(0.1, 0.94, 2.16, 0.03, 1), '#fffaf0', { x: -3.66, y: D - 0.53 });
  // Pont : lames dans la longueur
  const n = 11;
  for (let i = 0; i < n; i++) {
    const z = -1.4 + (2.8 * (i + 0.5)) / n;
    const w = Math.abs(z) + 0.18;
    let x1 = -3.62;
    for (let k = 1; k < COUPES.length; k++) {
      const [xa, wa] = COUPES[k - 1];
      const [xb, wb] = COUPES[k];
      if (wb >= w) x1 = xb;
      else {
        x1 = Math.max(x1, xa + ((wa - w) / (wa - wb)) * (xb - xa));
        break;
      }
    }
    dur.ajoute(forme.boite(x1 + 3.62, 0.08, 2.8 / n - 0.015, 0.015, 1), PLANCHES[(i * 3) % 4], { x: (x1 - 3.62) / 2, y: D - 0.04, z });
  }

  // Cabine
  const X = 1.15;
  const l = 2.1;
  const h = 1.7;
  const p = 1.8;
  dur.ajoute(forme.boite(l, h, p, 0.08, 2), CREME, { x: X, y: D + h / 2 });
  dur.ajoute(forme.boite(l + 0.04, 0.22, p + 0.04, 0.05, 1), MARINE, { x: X, y: D + 0.11 });
  dur.ajoute(forme.boite(l + 0.4, 0.14, p + 0.36, 0.06, 2), MARINE, { x: X, y: D + h + 0.05 });
  dur.ajoute(forme.boite(l + 0.1, 0.1, p + 0.06, 0.05, 2), CREME, { x: X, y: D + h + 0.16 });
  bouee(dur, { x: X + 0.25, y: D + h + 0.28, z: 0.1, rx: Math.PI / 2 }, 0.3);
  bouee(dur, { x: X + 0.3, y: D + h + 0.45, z: 0.06, rx: Math.PI / 2 }, 0.3);
  dur.ajoute(forme.cylindre(0.13, 0.15, 0.55, 14), CREME, { x: X - 0.55, y: D + h + 0.44, z: -0.25 });
  dur.ajoute(forme.cylindre(0.145, 0.145, 0.14, 14), CORAIL, { x: X - 0.55, y: D + h + 0.62, z: -0.25 });
  // Porte, côté poupe
  const xp = X - l / 2 - 0.02;
  dur.ajoute(forme.boite(0.06, 1.5, 0.82, 0.03, 1), BOIS, { x: xp + 0.01, y: D + 0.77, z: 0.2 });
  dur.ajoute(forme.boite(0.07, 1.4, 0.7, 0.03, 1), BOIS_CLAIR, { x: xp - 0.01, y: D + 0.74, z: 0.2 });
  const oeil = { x: xp - 0.05, y: D + 1.08, z: 0.2, ry: -Math.PI / 2 };
  vitre.ajoute(forme.disque(0.15), '#8fdbe0', oeil);
  dur.ajoute(forme.tore(0.155, 0.032, 22), '#e8b84e', oeil);
  dur.ajoute(forme.sphere(0.045, 10), '#e8b84e', { x: xp - 0.07, y: D + 0.7, z: 0.44 });
  // Une lanterne, et un paillasson devant
  dur.ajoute(forme.boite(0.18, 0.04, 0.04, 0.012, 1), MARINE, { x: xp - 0.08, y: D + 1.52, z: 0.74 });
  ampoule.ajoute(forme.cylindre(0.05, 0.06, 0.14, 12), ['#ffe2a0', '#fff6da'], { x: xp - 0.14, y: D + 1.38, z: 0.74 });
  dur.ajoute(forme.cylindre(0.03, 0.08, 0.06, 12), MARINE, { x: xp - 0.14, y: D + 1.48, z: 0.74 });
  dur.ajoute(forme.boite(0.34, 0.03, 0.66, 0.014, 1), ['#c9ae7c', '#e6d2a4'], { x: xp - 0.26, y: D + 0.02, z: 0.2 });
  // L'aquarium, soigné avec amour, derrière la grande vitre
  const az = p / 2 + 0.01;
  dur.ajoute(forme.boite(1.42, 0.86, 0.08, 0.05, 2), BOIS_CLAIR, { x: X, y: D + 0.78, z: az });
  vitre.ajoute(forme.plan(1.22, 0.66), ['#4fbccb', '#a8ecec'], { x: X, y: D + 0.78, z: az + 0.045 });
  fin.ajoute(forme.boite(1.22, 0.1, 0.05, 0.02, 1), '#f3dfae', { x: X, y: D + 0.5, z: az + 0.05 });
  for (const [x, hh, ton] of [[-0.5, 0.34, '#5fae58'], [-0.4, 0.24, '#7cc46a'], [0.46, 0.4, '#5fae58'], [0.36, 0.22, '#7cc46a']] as const)
    fin.ajoute(forme.sphere(0.5, 8), ton, { x: X + x, y: D + 0.53 + hh / 2, z: az + 0.05, sx: 0.09, sy: hh, sz: 0.05 });
  fin.ajoute(forme.sphere(0.07, 8), '#f08f86', { x: X + 0.12, y: D + 0.56, z: az + 0.055, sz: 0.4 });

  // Mât : fanal, haubans et fanions
  const mx = MAT.x - BATEAU.x;
  const mz = MAT.z - BATEAU.z;
  // Assez haut pour que cordes et fanions passent au-dessus du parapluie
  const H = D + 4;
  dur.ajoute(forme.cylindre(0.05, 0.075, H - D, 12), BOIS_CLAIR, { x: mx, y: (H + D) / 2, z: mz });
  dur.ajoute(forme.cylindre(0.13, 0.15, 0.1, 14), BOIS, { x: mx, y: D + 0.05, z: mz });
  ampoule.ajoute(forme.sphere(0.11, 12), '#ffe7a6', { x: mx, y: H + 0.06, z: mz });
  dur.ajoute(forme.cylindre(0.03, 0.13, 0.1, 10), MARINE, { x: mx, y: H + 0.17, z: mz });
  const haut = new THREE.Vector3(mx, H - 0.12, mz);
  for (const bout of [new THREE.Vector3(3.7, D + 1.85, 0), new THREE.Vector3(-3.62, D + 1.34, -1.2)]) {
    corde(fin, haut, bout, 0.12, 0.014);
    const nb = bout.x > 0 ? 9 : 5;
    for (let i = 1; i <= nb; i++) {
      const u = i / (nb + 1);
      const q = haut.clone().lerp(bout, u);
      q.y -= 0.48 * u * (1 - u);
      fin.ajoute(forme.pignon(0.24, 0.26, 0.012), [CORAIL, '#fffaf0', '#f2c14b', MARINE_UNI][i % 4], { x: q.x, y: q.y, z: q.z, rz: Math.PI });
    }
  }

  // Un poteau à chaque bout tient les cordes au-dessus du parapluie, des bouées et du toit
  for (const [x, z, ht] of [[-3.62, -1.2, 1.4], [3.7, 0, 1.91]]) {
    dur.ajoute(forme.cylindre(0.035, 0.045, ht, 10), BOIS_CLAIR, { x, y: D + ht / 2, z });
    dur.ajoute(forme.sphere(0.06, 10), MARINE, { x, y: D + ht + 0.02, z });
  }

  // Un parapluie ficelé au mât : son abri, par tous les temps
  const abri = dur.repere({ x: mx, y: D + 2.72, z: mz, rz: 0.07, rx: 0.05 });
  for (let i = 0; i < 8; i++) {
    abri.ajoute(quartier(), i % 2 ? '#fffaf0' : '#f2c14b', { ry: (i * Math.PI) / 4 });
    // Baleines, avec leur embout
    const a = (i * Math.PI) / 4;
    abri.ajoute(forme.sphere(0.035, 8), BOIS, { x: Math.cos(a) * TOILE.bord, y: -TOILE.creux, z: Math.sin(a) * TOILE.bord });
  }
  // Son manche contre le mât, poignée courbe en bas, deux tours de corde
  dur.ajoute(forme.cylindre(0.024, 0.024, 1.5, 8), '#7a4e2c', { x: mx + 0.02, y: D + 1.96, z: mz + 0.1 });
  dur.ajoute(forme.tore(0.08, 0.026, 12, Math.PI), '#7a4e2c', { x: mx + 0.1, y: D + 1.21, z: mz + 0.1, rz: Math.PI });
  for (const y of [1.5, 2.05]) for (const k of [-0.045, 0, 0.045]) dur.ajoute(forme.tore(0.1, 0.022, 14), CORDE, { x: mx + 0.01, y: D + y + k, z: mz + 0.04, rx: Math.PI / 2, sy: 1.25 });

  // Bouées sur le bordé, siège de pêche
  for (const x of [-3.15, -2.45]) bouee(dur, { x, y: 0.36, z: 1.55, rx: -0.12 }, 0.23);
  // Celle de la proue pend à plat contre la cabine, à son crochet : de biais, elle entrait dans le mur
  const mur = X + l / 2;
  bouee(dur, { x: mur + 0.09, y: D + 0.66, z: 0.36, ry: Math.PI / 2 }, 0.22);
  dur.ajoute(forme.boite(0.2, 0.05, 0.06, 0.015, 1), '#a9713f', { x: mur + 0.08, y: D + 0.91, z: 0.36 });
  caisse(dur, { x: -0.42, y: D, z: 0.98, ry: 0.15 }, 0.34);
  // Seau à poissons, vide
  dur.ajoute(forme.cylindre(0.15, 0.11, 0.24, 14), '#7f93b5', { x: -0.95, y: D + 0.12, z: 1.08 });
  fin.ajoute(forme.disque(0.135, 14), '#33415f', { x: -0.95, y: D + 0.243, z: 1.08, rx: -Math.PI / 2 });

  const nom = enseigne('Le Chat Mouillé', 2.3, 0.36, { fond: null, encre: '#2f4778', taille: 0.8 });
  nom.position.set(-0.75, 0.2, 1.545);
  nom.rotation.x = 0.1;
  ch.libre.add(nom);
}

/** Le bateau seul, pour la traversée (`Traversee.tsx`). Même repère que dans le port : le pont est à `BATEAU.y`. */
export function maquetteBateau(): THREE.Group {
  const ch = chantier();
  bateau(ch);
  const g = new THREE.Group();
  finir(g, ch);
  return g;
}

/** Un huitième de toile de parapluie. */
let toile: THREE.BufferGeometry | null = null;
export const quartier = () => (toile ??= new THREE.SphereGeometry(1.3, 5, 6, 0, Math.PI / 4, 0, TOILE.angle).translate(0, -1.3, 0));
export const TOILE = { angle: 0.95, bord: Math.sin(0.95) * 1.3, creux: (1 - Math.cos(0.95)) * 1.3 };

function passerelle(ch: Chantier) {
  const a = new THREE.Vector3(QUAI.x1 - 0.12, QUAI.y + 0.02, BATEAU.z);
  const b = new THREE.Vector3(BATEAU.x - 3.45, BATEAU.y + 0.03, BATEAU.z);
  const long = b.x - a.x;
  const p = ch.dur.repere({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: BATEAU.z, rz: Math.atan2(b.y - a.y, long) });
  for (let i = 0; i < 5; i++) p.ajoute(forme.boite(long, 0.06, 0.26, 0.02, 1), PLANCHES[(i * 3 + 1) % 4], { y: -0.03, z: -0.56 + i * 0.28 });
  for (let i = 0; i < 4; i++) p.ajoute(forme.boite(0.06, 0.035, 1.34, 0.012, 1), BOIS, { x: long * ((i + 0.5) / 4 - 0.5), y: 0.012 });
}

// ------------------------------------------------------------------ bêtes
function poisson(mat: THREE.Material, ton: string): THREE.Group {
  const l = new Lot();
  l.ajoute(forme.sphere(0.075, 10), ton, { sx: 1.35, sy: 0.85, sz: 0.3 });
  l.ajoute(forme.pignon(0.11, 0.09, 0.02), ton, { x: -0.16, rz: -Math.PI / 2 });
  l.ajoute(forme.sphere(0.014, 6), '#2b1d17', { x: 0.055, y: 0.012, z: 0.022 });
  return l.mesh(mat, { ombre: false });
}

function mouette(mat: THREE.Material): { g: THREE.Group; ailes: THREE.Group[] } {
  const corps = new Lot();
  corps.ajoute(forme.sphere(0.15, 14), ['#e9edf2', '#ffffff'], { y: 0.2, sx: 0.82, sy: 0.8, sz: 1.35 });
  corps.ajoute(forme.sphere(0.095, 12), '#ffffff', { y: 0.36, z: 0.14 });
  corps.ajoute(forme.boite(0.11, 0.03, 0.17, 0.012, 1), '#4b566b', { y: 0.22, z: -0.24, rx: 0.2 });
  corps.ajoute(new THREE.ConeGeometry(0.03, 0.12, 8), '#f2a83b', { y: 0.345, z: 0.27, rx: Math.PI / 2 + 0.12 });
  for (const c of [-1, 1]) {
    corps.ajoute(forme.sphere(0.017, 8), '#2b1d17', { x: c * 0.06, y: 0.385, z: 0.205 });
    corps.ajoute(forme.cylindre(0.011, 0.011, 0.1, 6), '#f2a83b', { x: c * 0.05, y: 0.05 });
  }
  const g = corps.mesh(mat, { contour: 0.011 });
  const ailes = [-1, 1].map((c) => {
    const l = new Lot();
    l.ajoute(forme.sphere(0.15, 10), '#b9c3d0', { x: c * 0.13, sx: 1.05, sy: 0.16, sz: 0.62 });
    l.ajoute(forme.sphere(0.06, 8), '#4b566b', { x: c * 0.29, sx: 1.1, sy: 0.18, sz: 0.7 });
    const a = l.mesh(mat, { contour: 0.009 });
    a.position.set(c * 0.09, 0.27, -0.02);
    g.add(a);
    return a;
  });
  return { g, ailes };
}

/** La lueur du phare : deux traînées floues à plat, qui s'éteignent vite. À peine visibles, ce n'est pas un projecteur. */
function traineeLumiere(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(256, 64);
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 256; i++) {
      const u = Math.abs(i - 127.5) / 127.5;
      const v = Math.abs(j - 31.5) / 31.5 / (0.3 + 0.7 * u);
      const f = Math.max(0, 1 - u) ** 1.5 * Math.max(0, 1 - v * v) ** 2;
      img.data.set([255, 226, 160, f * 255], (j * 256 + i) * 4);
    }
  c.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(cv);
}

export interface Outils {
  scene: THREE.Scene;
  champ: Champ;
  monter: (f: (ch: Chantier) => void) => THREE.Group;
  meubler: (x: number, z: number, f: (ch: Chantier) => void) => void;
  halo: (x: number, z: number, l: number, p?: number, y?: number) => void;
}

export interface Port {
  obstacles: Obstacle[];
  sieges: { x: number; z: number; dir: number }[];
  etapes: Etape[];
  /** Les portes de la cabane, du phare et de la cabine du bateau. */
  points: PointAction[];
  /** À appeler une fois les quartiers montés : les ondes partent des pieds déjà posés. */
  ondes: () => void;
  ambiance: (m: MomentDuJour) => void;
  maj: (dt: number, t: number, j: THREE.Vector3) => void;
  /** Joseph fait la sieste à bord : ses affaires gardent sa place. */
  josephAbsent: (absent: boolean) => void;
  /** Toutes les mouettes s'envolent, pour un bon moment. */
  degager: () => void;
}

/** Pose le port dans le village. À appeler avant que `meubler` ne soit clos. */
/** Sa canne calée sur une fourche, la ligne à l'eau, le seau et le coussin encore creusé. */
function affairesJoseph(s: Site) {
  const pts = [[0.02, 0.1, -0.22], [0.01, 0.42, 0.14], [0, 0.72, 0.5], [-0.01, 0.94, 0.95]].map((p) => new THREE.Vector3(...(p as [number, number, number])));
  s.dur.ajoute(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.016, 8), '#d8b453');
  for (const c of [-1, 1]) barre(s.dur, new THREE.Vector3(c * 0.02, 0, 0.2), new THREE.Vector3(c * 0.07, 0.56, 0.2), 0.016, BOIS);
  barre(s.fin, pts[3], new THREE.Vector3(-0.01, NIVEAU_EAU - QUAI.y + 0.05, 1.05), 0.004, '#f7f1e2');
  s.dur.ajoute(forme.sphere(0.05, 12), '#33908c', { x: -0.01, y: NIVEAU_EAU - QUAI.y + 0.05, z: 1.05 });
  for (const [y, r, ton] of [[0.05, 0.25, '#b8352f'], [0.12, 0.23, '#fff6e2']] as const) s.dur.ajoute(forme.tore(r, 0.062, 26), ton, { x: 0.02, y, z: -0.24, rx: Math.PI / 2 });
  s.dur.ajoute(forme.cylindre(0.15, 0.11, 0.25, 16), ['#8a93a6', '#b9c1d0'], { x: 0.4, y: 0.13, z: -0.08 });
  s.fin.ajoute(forme.cylindre(0.135, 0.135, 0.01, 16), '#8fd3e6', { x: 0.4, y: 0.235, z: -0.08 });
  s.dur.ajoute(forme.tore(0.14, 0.01, 18, Math.PI), '#8a93a6', { x: 0.4, y: 0.25, z: -0.08, rx: 0.5 });
}

export function installerPort({ scene, champ, monter, meubler, halo }: Outils): Port {
  pieds.length = 0;
  meubler(PONTON.x, 17, (ch) => ponton(ch, PONTON.z0, 19.7));
  meubler(PONTON.x, 22, (ch) => ponton(ch, 19.7, 24.5));
  meubler(PONTON.x, 27, (ch) => ponton(ch, 24.5, QUAI.z0));
  ROTULES.forEach((z, i) => meubler(PONTON.x, z, (ch) => gardeCorps(ch, i)));
  for (const { x, z } of LANTERNES) {
    meubler(x, z, (ch) => lanterne(ch, x, z, hauteurPonton(z)));
    halo(x, z, 3.4, 3.4, hauteurPonton(z) + 0.05);
  }
  meubler((QUAI.x0 + QUAI.x1) / 2, 31, plancher);
  meubler(CABANE.x, 31, cabane);
  meubler(-3, 32, fourbi);
  meubler(PHARE.x, 31, phare);
  meubler(BANC.x, BANC.z, (ch) => banc(ch, BANC.x, BANC.z, QUAI.y));
  meubler(6, 31, passerelle);
  const bittes: [number, number][] = [[6.1, 30.25], [5.95, 33]];
  for (const [x, z] of bittes) {
    meubler(x, z, (ch) => {
      bitte(ch, x, z);
      corde(ch.dur, new THREE.Vector3(x + 0.1, QUAI.y + 0.12, z), new THREE.Vector3(BATEAU.x - 3.66, BATEAU.y + 0.2, BATEAU.z + (z < BATEAU.z ? -1.1 : 1.1)), 0.16, 0.026);
    });
  }
  meubler(6, 28, (ch) => lanterne(ch, QUAI.x1 - 0.12, QUAI.z0 + 0.15, QUAI.y));
  halo(CABANE.x + 0.4, CABANE.z + 0.9, 4.4, 2.8, QUAI.y + 0.05);
  halo(PHARE.x, PHARE.z + 1.5, 4.4, 2.8, QUAI.y + 0.05);

  // Le bateau tangue : il est à part, dans son propre repère
  const mat = materiauLot();
  const nef = monter(bateau);
  nef.position.set(BATEAU.x, 0, BATEAU.z);
  champ.suivre(nef, new THREE.Vector3(BATEAU.x, 1.4, BATEAU.z), 4.6);
  const bocal = new THREE.Group();
  bocal.position.set(1.15, BATEAU.y + 0.8, 0.97);
  nef.add(bocal);
  const poissons = ['#f08a3c', '#f2c14b'].map((ton) => {
    const g = poisson(mat, ton);
    bocal.add(g);
    return g;
  });

  // Quand Joseph dort à bord, sa canne et son seau gardent sa place
  const garde = monter((ch) => affairesJoseph(site(ch, JOSEPH.x, JOSEPH.z, QUAI.y)));
  const affaires = new THREE.Group();
  affaires.add(garde);
  affaires.visible = false;
  scene.add(affaires);
  champ.suivre(garde, new THREE.Vector3(JOSEPH.x, QUAI.y + 0.6, JOSEPH.z + 0.4), 1.3);

  const lumiere = courber(new THREE.MeshBasicMaterial({
    map: traineeLumiere(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  }));
  const feu = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.7, 20, 2).rotateX(-Math.PI / 2), lumiere);
  feu.position.set(PHARE.x, QUAI.y + PHARE.feu, PHARE.z);
  feu.frustumCulled = false;
  feu.renderOrder = 3;
  const tour = new THREE.Group();
  tour.add(feu);
  scene.add(tour);
  champ.suivre(tour, feu.position, 5.6);

  // Mouettes sur les poteaux : elles s'envolent quand on approche et reviennent
  const perchoirs: [number, number, number, number][] = [
    [PONTON.x + 1, hauteurPonton(20) + 0.47, 20, 0.7],
    [PONTON.x - 1, hauteurPonton(23) + 0.47, 23, -0.5],
    [PONTON.x + 1, hauteurPonton(26) + 0.47, 26, 2.4],
  ];
  const mouettes = perchoirs.map(([x, y, z, dir], i) => {
    const { g, ailes } = mouette(mat);
    const cage = new THREE.Group();
    cage.add(g);
    scene.add(cage);
    g.position.set(x, y, z);
    champ.suivre(cage, g.position, 0.5, 0.2);
    return { g, ailes, x, y, z, dir, i, vol: 0, monte: false, repos: 0 };
  });

  const porte = (id: 'cabane' | 'phare', x: number, z: number, x0: number, x1: number, z0: number, haut: number): PointAction => ({
    id, x, z, r: 0.95, ancre: [x, 1.62 + QUAI.y, z],
    boite: new THREE.Box3(new THREE.Vector3(x0, QUAI.y, z0), new THREE.Vector3(x1, haut, z - 0.6)),
    regard: Math.PI,
  });
  const rond = (x: number, z: number, r: number): Obstacle => ({ type: 'rond', x, z, r });
  return {
    obstacles: [
      { type: 'boite', x0: CABANE.x - CABANE.l / 2, x1: CABANE.x + CABANE.l / 2, z0: CABANE.z - CABANE.p, z1: CABANE.z + 0.1 },
      rond(CABANE.x - 1.2, CABANE.z + 0.25, 0.15),
      rond(PHARE.x, PHARE.z, PHARE.r + 0.05),
      { type: 'boite', x0: -4.4, x1: -2.75, z0: 32.2, z1: 33.4 },
      rond(-2.15, 32.75, 0.4),
      { type: 'boite', x0: BANC.x - 0.8, x1: BANC.x + 0.8, z0: BANC.z - 0.35, z1: BANC.z + 0.22 },
      ...bittes.map(([x, z]) => rond(x, z, 0.16)),
      rond(LAZARE.x, LAZARE.z, 0.32),
      rond(JOSEPH.x, JOSEPH.z, 0.36),
      rond(MAT.x, MAT.z, 0.16),
      rond(BATEAU.x - 0.95, BATEAU.z + 1.08, 0.16),
      rond(BATEAU.x - 0.42, BATEAU.z + 0.98, 0.24),
    ],
    sieges: [-0.4, 0.4].map((d) => ({ x: BANC.x + d, z: BANC.z - 0.02, dir: 0 })),
    etapes: [
      ...[-0.4, 0.4].map((d): Etape => ({ genre: 'siege', x: BANC.x + d, z: BANC.z - 0.02, dir: 0 })),
      { genre: 'regard', x: 0, z: 32.8, dir: 0, humeur: 'goutte' },
      { genre: 'regard', x: 5.2, z: 31.6, dir: Math.PI / 2, humeur: 'coeur' },
    ],
    points: [
      porte('cabane', CABANE.x + CABANE.porte, CABANE.z + 0.8, CABANE.x - CABANE.l / 2, CABANE.x + CABANE.l / 2, CABANE.z - CABANE.p, 3.1),
      porte('phare', PHARE.x, PHARE.z + PHARE.r + 0.75, PHARE.x - 1.1, PHARE.x + 1.1, PHARE.z - 1.1, 6),
      // La porte de la cabine regarde la poupe : on la voit de côté, alors toute la cabine se touche
      {
        id: 'bateau', x: 10.62, z: BATEAU.z + 0.2, r: 0.85, ancre: [10.9, 1.62 + BATEAU.y, BATEAU.z + 0.2], regard: Math.PI / 2,
        boite: new THREE.Box3(new THREE.Vector3(BATEAU.x + 0.02, BATEAU.y, BATEAU.z - 0.95), new THREE.Vector3(BATEAU.x + 2.3, BATEAU.y + 2.1, BATEAU.z + 1.05)),
      },
    ],
    ondes: () => {
      const m = ondes();
      scene.add(m);
      champ.suivreFixe(m);
    },
    ambiance: (m) => {
      feu.visible = m !== 'jour';
      lumiere.opacity = m === 'nuit' ? 0.22 : 0.12;
    },
    josephAbsent: (absent) => {
      affaires.visible = absent;
    },
    degager: () => {
      for (const o of mouettes) {
        o.monte = true;
        o.repos = 20;
      }
    },
    maj: (dt, t, j) => {
      houle.y = Math.sin(t * 0.9) * 0.035;
      houle.rx = Math.sin(t * 0.72 + 1) * 0.022;
      houle.rz = Math.sin(t * 0.55) * 0.012;
      nef.position.y = houle.y;
      nef.rotation.set(houle.rx, 0, houle.rz);
      feu.rotation.y = t * 0.35;
      poissons.forEach((p, i) => {
        const a = t * (0.5 + i * 0.17) + i * 2;
        p.position.set(Math.sin(a) * 0.4, Math.sin(a * 1.7) * 0.07 + i * 0.13 - 0.03, i * 0.02);
        p.scale.x = Math.cos(a) > 0 ? 1 : -1;
      });
      for (const o of mouettes) {
        const pres = Math.hypot(j.x - o.x, j.z - o.z) < 1.9;
        if (pres && t > 0) {
          o.monte = true;
          o.repos = 5 + o.i * 1.5;
        } else if (o.monte && o.vol >= 1 && (o.repos -= dt) < 0) o.monte = false;
        o.vol = Math.min(1, Math.max(0, o.vol + (dt / 2.4) * (o.monte ? 1 : -1)));
        const u = o.vol * o.vol * (3 - 2 * o.vol);
        const sens = o.x > PONTON.x ? 1 : -1;
        o.g.visible = o.vol < 1;
        o.g.position.set(o.x + sens * u * 9, o.y + u * 5.5, o.z - u * 2);
        o.g.rotation.y = o.vol > 0 ? sens * (o.monte ? 1.75 : -1.4) : o.dir + Math.sin(t * 0.35 + o.i * 2) * 0.5;
        // Ailes repliées au repos
        const bat = o.vol > 0 ? Math.sin(t * 15 + o.i) * 0.65 : null;
        o.ailes.forEach((a, k) => {
          const c = k ? 1 : -1;
          a.rotation.set(0, bat === null ? c * 1.25 : 0, bat === null ? -c * 0.35 : c * bat);
        });
      }
    },
  };
}
