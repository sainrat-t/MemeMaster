/**
 * Le dépôt de colis sur le toit de la Poste : les flamants qui livrent en volant les lâchent dans ce grand entonnoir.
 * Il est à gauche, au-dessus de la machine à colis de la pièce (`tapisColis.ts`). Du décor : ni enseigne, ni action.
 */
import * as THREE from 'three';
import { BOIS, BOIS_CLAIR, type Site } from './batiments';
import { courber } from './courbure';
import { forme, materiauContour, type Couleur } from './lot';
import { tourne } from './meubles';
import { colis } from './salleAttente';

const TOLE: Couleur = ['#8c9726', '#b3bf33'];
const CREME = '#fffbe9';
const ROSE = '#f59bb0';
const ROSE_VIF = '#ec7f9a';

/** Axe de l'entonnoir, sur le faîte du toit de `poste`. */
const X = -1.3;
const Z = -1.62;
const PLANCHER = 4.16;
const BORD = 5.02;

/** Attache de la manche à air, dans le repère de la Poste. */
export const MAT = { x: X - 0.72, y: PLANCHER + 2.12, z: Z - 0.42 };

/** Hauteur des tuiles sur le pan avant. */
const toit = (z: number) => 3.95 - (z + 1.65) * Math.tan(0.62);

export function depotToit(s: Site): void {
  // Une estrade de planches, à cheval sur le faîte
  for (const dx of [-0.62, 0.62]) {
    for (const dz of [-0.5, 0.52]) {
      const bas = dz > 0 ? toit(Z + dz) - 0.1 : 3.5;
      s.dur.ajoute(forme.boite(0.13, PLANCHER - bas, 0.13, 0.03), BOIS, { x: X + dx, y: (PLANCHER + bas) / 2, z: Z + dz });
    }
  }
  for (let i = 0; i < 5; i++) s.dur.ajoute(forme.boite(1.62, 0.09, 0.25, 0.03), i % 2 ? BOIS_CLAIR : ['#c08a54', '#d6a468'], { x: X, y: PLANCHER, z: Z - 0.52 + i * 0.26 });

  // L'entonnoir, ouvert : on voit dedans
  const profil = [[0.3, 0], [0.36, 0.14], [0.8, 0.8], [0.83, 0.88], [0.75, 0.88], [0.7, 0.78], [0.27, 0.14], [0.27, 0]].map(([r, y]) => new THREE.Vector2(r, y));
  s.dur.ajoute(new THREE.LatheGeometry(profil, 28), TOLE, { x: X, y: PLANCHER + 0.02, z: Z });
  s.dur.ajoute(forme.tore(0.8, 0.065, 32), CREME, { x: X, y: BORD + 0.02, z: Z, rx: Math.PI / 2 });
  s.fin.ajoute(forme.disque(0.6), '#5b6320', { x: X, y: PLANCHER + 0.58, z: Z, rx: -Math.PI / 2 });

  // Les derniers arrivés attendent leur tour de tomber
  const tas: [number, number, number, number, number, number, number, number][] = [
    // x, y, z, ry, largeur, hauteur, profondeur, modèle
    [-0.27, 0.56, 0.1, 0.35, 0.5, 0.4, 0.42, 1],
    [0.28, 0.58, 0.18, -0.3, 0.44, 0.34, 0.4, 3],
    [0.02, 0.6, -0.3, 0.1, 0.52, 0.42, 0.36, 2],
    [0.03, 0.98, 0.0, -0.5, 0.4, 0.3, 0.34, 4],
  ];
  for (const [x, y, z, ry, l, h, p, k] of tas) colis(s, { x: X + x, y: PLANCHER + y, z: Z + z, ry }, l, h, p, k);

  // Celui-là a manqué l'entonnoir : il a glissé jusqu'à la lucarne
  const rate = tourne(s, { x: -1.02, y: toit(-0.5) + 0.1, z: -0.5, ry: 0 });
  colis({ ...rate, dur: rate.dur.repere({ rx: 0.62, ry: 0.3 }), fin: rate.fin.repere({ rx: 0.62, ry: 0.3 }) }, { x: 0, y: 0, z: 0 }, 0.42, 0.3, 0.36, 5);

  // Le mât de la manche à air
  const pied = MAT.y - 2.12;
  s.dur.ajoute(forme.cylindre(0.035, 0.045, 2.3, 10), CREME, { x: MAT.x, y: pied + 1.15, z: MAT.z });
  s.dur.ajoute(forme.sphere(0.075, 12), '#e2b04a', { x: MAT.x, y: pied + 2.33, z: MAT.z });
  s.dur.ajoute(forme.cylindre(0.058, 0.058, 0.07, 12), '#e2b04a', { x: MAT.x, y: MAT.y, z: MAT.z });
}

const BANDES = 5;
const PAR_BANDE = 4;
const TOUR = 16;
const LONG = 1.15;

/** Force du vent, de 0,4 (elle retombe) à 1 (elle est tendue), avec une rafale de temps en temps. */
function vent(t: number): number {
  const rafale = Math.max(0, Math.sin(t * 0.43 + 0.6)) ** 6 * 0.36;
  return Math.min(1, 0.58 + Math.sin(t * 0.61) * 0.13 + Math.sin(t * 1.37 + 1) * 0.07 + rafale);
}

/**
 * La manche à air, rose comme les facteurs : un tube de tissu souple, qui claque de plus en plus vers le bout.
 * Tout se calcule d'après le temps. À `t = 0` (mouvement réduit), elle garde une pose déjà courbée.
 */
export function creerManche(): { groupe: THREE.Group; maj: (t: number) => void } {
  const anneaux: number[] = [];
  for (let b = 0; b < BANDES; b++) for (let k = 0; k <= PAR_BANDE; k++) anneaux.push((b + k / PAR_BANDE) / BANDES);
  const n = anneaux.length * (TOUR + 1);
  const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const col = new Float32Array(n * 3);
  const idx: number[] = [];
  const tons = [ROSE_VIF, CREME, ROSE, CREME, ROSE].map((c) => new THREE.Color(c));
  anneaux.forEach((_, i) => {
    const b = Math.floor(i / (PAR_BANDE + 1));
    for (let j = 0; j <= TOUR; j++) tons[b].toArray(col, (i * (TOUR + 1) + j) * 3);
    if (i % (PAR_BANDE + 1) === PAR_BANDE) return;
    for (let j = 0; j < TOUR; j++) {
      const a = i * (TOUR + 1) + j;
      const c = a + TOUR + 1;
      idx.push(a, a + 1, c, c, a + 1, c + 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', pos);
  geo.setAttribute('normal', nor);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);

  const tissu = new THREE.Mesh(geo, courber(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { trou: true }));
  tissu.castShadow = true;
  const trait = new THREE.Mesh(geo, materiauContour(0.02));
  const groupe = new THREE.Group();
  groupe.add(tissu, trait);
  for (const m of [tissu, trait]) m.frustumCulled = false;

  const maj = (t: number) => {
    const w = vent(t);
    const cap = 0.12 + Math.sin(t * 0.47) * 0.3;
    let x = 0;
    let y = 0;
    let z = 0;
    let avant = 0;
    anneaux.forEach((s, i) => {
      // Elle pend quand le vent tombe, et l'onde part du mât vers le bout
      const a = (1 - w) * (0.45 + 1.25 * s) + Math.sin(t * 5.4 - s * 5.2) * (0.05 + 0.42 * s) * (0.35 + 0.65 * w);
      const q = cap + Math.sin(t * 4.1 - s * 4.4 + 1) * 0.42 * s;
      const [ca, sa, cq, sq] = [Math.cos(a), Math.sin(a), Math.cos(q), Math.sin(q)];
      const pas = i ? (s - avant) * LONG : 0.08;
      avant = s;
      x += ca * cq * pas;
      y -= sa * pas;
      z += ca * sq * pas;
      const r = 0.2 - 0.115 * s;
      // Le bout se dégonfle un peu sans vent, et le tissu frémit
      const plat = 1 - (1 - w) * 0.5 * s;
      for (let j = 0; j <= TOUR; j++) {
        const f = (j / TOUR) * Math.PI * 2;
        const haut = Math.cos(f) * plat;
        const cote = Math.sin(f);
        const nx = sa * cq * haut - sq * cote;
        const ny = ca * haut;
        const nz = sa * sq * haut + cq * cote;
        const k = i * (TOUR + 1) + j;
        const re = r * (1 + Math.sin(t * 9 - s * 11 + f * 2) * 0.07 * s);
        pos.setXYZ(k, x + nx * re, y + ny * re, z + nz * re);
        nor.setXYZ(k, nx, ny, nz);
      }
    });
    pos.needsUpdate = true;
    nor.needsUpdate = true;
  };
  maj(0);
  return { groupe, maj };
}
