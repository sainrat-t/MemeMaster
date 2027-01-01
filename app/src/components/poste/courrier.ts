/**
 * Ce qui s'entasse dans les casiers derrière Floyd : un seul petit colis au niveau 1, des étagères qui débordent au niveau 7.
 * Tout tient dans un seul mesh. Chaque objet porte son moment d'arrivée ; il surgit quand `rempli` le dépasse.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { courber } from '../../monde/courbure';
import { Lot, forme } from '../../monde/lot';

export interface Casiers {
  cols: number;
  rangs: number;
  pas: number;
  haut: number;
  /** Dessus de la planche du bas. */
  bas: number;
}

/** Part des casiers garnis à chaque niveau. */
const REMPLIS = [0, 0.16, 0.34, 0.54, 0.76, 1, 1];
/** Part des casiers qui reçoivent une seconde couche, serrée contre la première. */
const COMBLES = [0, 0, 0, 0.12, 0.34, 0.66, 1];
/** Le tout premier colis, seul dans son casier. */
const PREMIER = { i: 6, j: 3 };
/** Les casiers qu'un téléphone montre autour de Floyd (« colonne,rang »), par niveau d'arrivée : chacun apporte sa part. */
const AUTOUR: readonly string[][] = [[], ['3,3', '4,2', '5,4'], ['6,4', '3,2', '4,4'], ['3,4', '6,1', '4,1', '5,3'], ['3,1', '6,2', '4,3', '5,2', '5,1']];
const DUREE = 2.3;
/** Le défilé commence sous l'annonce du niveau et se finit après elle, pour qu'on le voie. */
const ATTENTE = 1.7;
/** Durée d'un surgissement, en part du niveau. */
const POP = 0.16;

const PAPIERS = ['#e88a7c', '#8fcabb', '#f2c75c', '#9fb0ec', '#f0b0c6'];
const RUBANS = ['#fff6e2', '#e0544e', '#2f6f68', '#fff6e2', '#a93b45'];
const LETTRES = ['#fffdf4', '#bfe3ea', '#f6b7cd', '#ffe08a'];
const CARTONS = ['#d8b07a', '#c9995f', '#e0bd8a'];
const FICELLES = ['#e0544e', '#5fb3a3', '#fff0d2'];

type Pieces = (l: Lot, v: number) => void;

const carton = (l: Lot, v: number, x: number, y: number, w: number, h: number, p = 0.22, ry = 0) => {
  const r = l.repere({ x, y: y + h / 2, ry });
  r.ajoute(forme.boite(w, h, p, 0.035), CARTONS[v % 3]);
  r.ajoute(forme.boite(0.045, h + 0.01, p + 0.01, 0.01, 1), FICELLES[v % 3], { x: -w * 0.16 });
};
const cadeau = (l: Lot, v: number, x: number, y: number, w: number, h: number) => {
  const r = l.repere({ x, y: y + h / 2 });
  const ruban = RUBANS[v % 5];
  r.ajoute(forme.boite(w, h, 0.22, 0.03), PAPIERS[v % 5]);
  r.ajoute(forme.boite(0.05, h + 0.01, 0.23, 0.01, 1), ruban);
  r.ajoute(forme.boite(w + 0.01, 0.045, 0.23, 0.01, 1), ruban);
  for (const c of [-1, 1]) r.ajoute(forme.sphere(0.04, 8), ruban, { x: c * 0.042, y: h / 2 + 0.02, z: 0.04, rz: c * 0.5, sy: 0.65 });
};
const debout = (l: Lot, v: number, x: number, n: number) => {
  for (let k = 0; k < n; k++) l.ajoute(forme.boite(0.046, 0.26 + ((v + k * 5) % 4) * 0.02, 0.22, 0.01, 1), LETTRES[(k + v) % 4], { x: x + k * 0.066, y: 0.15, z: 0.01, rz: k === n - 1 ? 0.16 : 0.04 });
};
const couchees = (l: Lot, v: number, x: number, y: number, n: number) => {
  for (let k = 0; k < n; k++) l.ajoute(forme.boite(0.32, 0.026, 0.24, 0.008, 1), LETTRES[(k * 3 + v) % 4], { x: x + (((v + k) % 3) - 1) * 0.018, y: y + 0.014 + k * 0.028, z: 0.02, ry: (((k + v) % 3) - 1) * 0.12 });
};
const rouleaux = (l: Lot, v: number) => {
  [[-0.13, 0.085], [0.045, 0.085], [-0.042, 0.232]].forEach(([x, y], k) => {
    l.ajoute(forme.cylindre(0.083, 0.083, 0.24, 14), PAPIERS[(v + k) % 5], { x, y, rx: Math.PI / 2 });
    l.ajoute(forme.cylindre(0.055, 0.055, 0.246, 14), '#fff6e2', { x, y, rx: Math.PI / 2 });
  });
};
/** Une peluche de flamant, oubliée là par un expéditeur. */
const peluche = (l: Lot) => {
  l.ajoute(forme.sphere(0.12, 12), '#f59aae', { x: 0.03, y: 0.12, sx: 1.15, sy: 0.9 });
  l.ajoute(forme.cylindre(0.032, 0.04, 0.2, 10), '#f59aae', { x: -0.06, y: 0.24, z: 0.06, rz: 0.12 });
  l.ajoute(forme.sphere(0.068, 12), '#f7a8ba', { x: -0.07, y: 0.34, z: 0.07 });
  l.ajoute(forme.sphere(0.032, 8), '#3a2c2a', { x: -0.09, y: 0.325, z: 0.14, sy: 1.3 });
  for (const c of [-1, 1]) l.ajoute(forme.sphere(0.011, 6), '#2b1d17', { x: -0.07 + c * 0.035, y: 0.36, z: 0.128 });
};

/** Une première couche, puis de quoi combler le vide qu'elle laisse. */
const GARNITURES: { un: Pieces; deux: Pieces }[] = [
  { un: (l, v) => carton(l, v, 0, 0, 0.36, 0.25), deux: (l, v) => couchees(l, v, 0, 0.25, 5) },
  { un: (l, v) => debout(l, v, -0.19, 3), deux: (l, v) => debout(l, v + 1, 0.02, 3) },
  { un: (l, v) => cadeau(l, v, -0.07, 0, 0.3, 0.27), deux: (l, v) => debout(l, v, 0.13, 2) },
  { un: rouleaux, deux: (l, v) => debout(l, v, 0.16, 1) },
  { un: (l, v) => couchees(l, v, 0, 0, 5), deux: (l, v) => carton(l, v, 0.02, 0.145, 0.32, 0.22, 0.2, 0.1) },
  { un: (l, v) => debout(l, v, -0.19, 4), deux: (l, v) => carton(l, v, 0.15, 0, 0.16, 0.3) },
  { un: peluche, deux: (l, v) => couchees(l, v, 0.02, 0, 1) },
];
const PELUCHE = 6;

/** Suite qui répartit : deux casiers voisins n'arrivent jamais ensemble, et chaque niveau se voit partout. */
const etale = (n: number, k: number) => (n * 0.61803399 + k) % 1;
const palier = (parts: readonly number[], u: number) => parts.findIndex((p) => u < p);

export class Courrier {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  /** Niveau en cours de remplissage : 2,4 = tout le niveau 3 (indice 2), et les premiers objets du suivant. */
  private readonly rempli = { value: 1 };
  private but = 1;
  private attente = 0;

  constructor({ cols, rangs, pas, haut, bas }: Casiers, niveau: number) {
    const morceaux: THREE.BufferGeometry[] = [];
    /** `arrivee` : le niveau, plus sa place dans le défilé de ce niveau. Il surgit depuis `pied`. */
    const poser = (faire: (l: Lot) => void, x: number, y: number, z: number, arrivee: number, ry = 0) => {
      const lot = new Lot();
      faire(lot.repere({ x, y, z, ry }));
      const g = lot.geometrie();
      const n = g.getAttribute('position').count;
      const a = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) a.set([x, y, z, arrivee], i * 4);
      g.setAttribute('aSurgit', new THREE.BufferAttribute(a, 4));
      morceaux.push(g);
    };
    const place = (u: number) => u * (1 - POP);

    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rangs; j++) {
        const x = (i + 0.5 - cols / 2) * pas;
        const y = bas + j * haut;
        const n = i * rangs + j;
        const v = i * 5 + j * 3;
        if (i === PREMIER.i && j === PREMIER.j) {
          poser((l) => carton(l, 1, 0, 0, 0.28, 0.2, 0.2, 0.18), x, y, 0.32, 0);
          poser((l) => couchees(l, 2, 0, 0.2, 5), x, y, 0.32, 4.4);
          continue;
        }
        const u = etale(n, 0.09);
        const choisi = AUTOUR.findIndex((l) => l.includes(`${i},${j}`));
        const arrive = choisi > 0 ? choisi : palier(REMPLIS, u);
        // Les paquets cadeaux et les peluches n'arrivent pas tout de suite : chaque niveau apporte du nouveau
        const sorte = arrive >= 5 && v % 4 === 1 ? PELUCHE : v % Math.min(6, 2 + arrive);
        poser((l) => GARNITURES[sorte].un(l, v), x, y, 0.31, arrive + place(etale(n, 0.5)));
        const w = etale(n * 3 + 1, 0.27);
        const comble = Math.max(arrive + 1, palier(COMBLES, w));
        if (comble < 7) poser((l) => GARNITURES[sorte].deux(l, v + 2), x, y, 0.33, comble + place(etale(n, 0.8)));
      }

    // Ça déborde : des piles devant les casiers, de chaque côté de Floyd
    const pile = (x: number, arrivee: number, etages: [w: number, h: number, sorte: 'carton' | 'cadeau'][]) => {
      let y = 1.6;
      etages.forEach(([w, h, sorte], k) => {
        const f = sorte === 'carton' ? carton : cadeau;
        poser((l) => f(l, k * 2 + Math.round(x * 3 + 6), 0, 0, w, h), x + (k % 2 ? 0.03 : -0.02), y, 0.72, arrivee + k * 0.14, (k % 2 ? -1 : 1) * 0.12);
        y += h;
      });
    };
    pile(-0.98, 5.3, [[0.46, 0.3, 'carton'], [0.38, 0.24, 'cadeau']]);
    pile(1.0, 6.05, [[0.48, 0.32, 'carton'], [0.42, 0.28, 'cadeau'], [0.34, 0.24, 'carton'], [0.26, 0.2, 'cadeau']]);
    poser((l) => carton(l, 4, 0, 0, 0.32, 0.24), -0.96, 2.14, 0.72, 6.3, 0.2);
    poser((l) => couchees(l, 1, 0, 0, 6), -0.97, 2.38, 0.72, 6.6);

    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.userData.cle = 'courrier';
    mat.onBeforeCompile = (s) => {
      s.uniforms.uRempli = this.rempli;
      s.vertexShader = `attribute vec4 aSurgit;\nuniform float uRempli;\n${s.vertexShader}`.replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        {
          float u = clamp((uRempli - aSurgit.w) / ${POP.toFixed(3)}, 0.0, 1.0);
          float w = u - 1.0;
          float k = u <= 0.0 ? 0.0 : 1.0 + 2.9 * w * w * w + 1.9 * w * w;
          transformed = aSurgit.xyz + (transformed - aSurgit.xyz) * vec3(k, k, k);
        }`,
      );
    };
    this.mesh = new THREE.Mesh(mergeGeometries(morceaux), courber(mat));
    morceaux.forEach((g) => g.dispose());
    this.mesh.frustumCulled = false;
    this.passer(niveau, true);
  }

  passer(niveau: number, net = false): void {
    this.but = niveau + 1;
    this.attente = net ? 0 : ATTENTE;
    if (net) this.rempli.value = this.but;
  }

  maj(dt: number): void {
    if ((this.attente -= dt) > 0) return;
    this.rempli.value = Math.min(this.but, this.rempli.value + dt / DUREE);
  }
}
