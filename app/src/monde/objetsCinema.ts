/**
 * Les objets du hall. Ils appartiennent au joueur : au départ, c'est ce que Boby a laissé en partant.
 * Chacun se construit seul, autour de sa propre origine, pour pouvoir être déplacé, tourné ou rangé.
 * Le bâtiment (murs, sol, portes, taches, lames relevées) est dans `cinemaDepart.ts` et ne se déplace pas.
 */
import * as THREE from 'three';
import { BOIS, BOIS_CLAIR, type Site } from './batiments';
import { carton } from './bazar';
import type { Obstacle } from './chemin';
import { courber } from './courbure';
import { coupon, type Pan } from './etoffe';
import { forme, hasard, type Couleur } from './lot';
import { tourne } from './meubles';

export const PEINTURE = '#b4474b';
/** Ce qui est tombé par terre : jamais de rouge, on croirait du sang. */
export const VERT = '#4fa396';
export const METAL: Couleur = ['#8f98a8', '#c3cad6'];

/** Pot de peinture ouvert, avec ses coulures. */
export function pot(s: Site, x: number, y: number, z: number, ton: string, graine = 1) {
  s.dur.ajoute(forme.cylindre(0.17, 0.16, 0.32, 20), METAL, { x, y: y + 0.16, z });
  s.fin.ajoute(forme.tore(0.165, 0.016, 22), '#dfe4ec', { x, y: y + 0.32, z, rx: Math.PI / 2 });
  s.fin.ajoute(forme.cylindre(0.15, 0.15, 0.02, 20), ton, { x, y: y + 0.315, z });
  s.fin.ajoute(forme.cylindre(0.176, 0.168, 0.15, 20), '#fff6e2', { x, y: y + 0.14, z });
  const r = hasard(graine);
  for (let i = 0; i < 4; i++) {
    const a = 0.4 + i * 0.75;
    const h = 0.08 + r() * 0.16;
    s.fin.ajoute(forme.boite(0.045, h, 0.02, 0.009, 1), ton, { x: x + Math.cos(a) * 0.176, y: y + 0.32 - h / 2, z: z + Math.sin(a) * 0.176, ry: Math.PI / 2 - a });
  }
}

function escabeau(s: Site, p: { x: number; y: number; z: number; ry: number }) {
  const e = tourne(s, p);
  const H = 2.1;
  for (const c of [-1, 1]) {
    e.dur.ajoute(forme.boite(0.08, H + 0.1, 0.1, 0.02, 1), BOIS_CLAIR, { x: c * 0.36, y: H / 2, z: 0.32, rx: -0.26 });
    e.dur.ajoute(forme.boite(0.07, H + 0.05, 0.07, 0.02, 1), BOIS, { x: c * 0.33, y: H / 2, z: -0.3, rx: 0.24 });
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.4 + i * 0.44;
    e.dur.ajoute(forme.boite(0.72, 0.06, 0.24, 0.02, 1), BOIS_CLAIR, { y, z: 0.59 - y * 0.26 });
  }
  e.dur.ajoute(forme.boite(0.84, 0.08, 0.46, 0.02, 1), BOIS_CLAIR, { y: H, z: 0.02 });
  e.fin.ajoute(forme.boite(0.66, 0.05, 0.05, 0.01, 1), BOIS, { y: 0.8, z: -0.36 });
  pot(e, 0.16, H + 0.04, 0, PEINTURE, 4);
}

/** La bâche de chantier, étalée à la va-vite. */
function bache(s: Site, p: { x: number; y: number; z: number; ry: number }, l: number, prof: number) {
  const b = tourne(s, p);
  const toileDeSol: Pan = (u, v, d) => {
    const x = (u - 0.5) * l + 0.07 * Math.sin(v * 9 + 1);
    const z = (v - 0.5) * prof + 0.06 * Math.sin(u * 11);
    const bord = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 14);
    const pli = 0.016 * (1 + Math.sin(x * 6 + z * 3.4 + Math.sin(z * 4))) + 0.02 * Math.max(0, Math.sin(x * 2.3 - z * 4.1)) ** 4;
    return [x, 0.012 + pli * bord + d, z];
  };
  b.dur.ajoute(coupon(toileDeSol, { nu: 40, nv: 30 }), '#f1e7d0');
  b.fin.ajoute(coupon(toileDeSol, { v: [0.03, 0.055], nu: 40, nv: 1, d: 0.006 }), '#c9b58c');
  b.fin.ajoute(coupon(toileDeSol, { v: [0.945, 0.97], nu: 40, nv: 1, d: 0.006 }), '#c9b58c');
  for (const [u, v, t, ton] of [[0.3, 0.6, 0.05, '#e8b95a'], [0.66, 0.34, 0.035, VERT], [0.5, 0.78, 0.03, VERT]] as const)
    b.fin.ajoute(coupon((a, q, d) => toileDeSol(u + Math.cos(a * 6.283) * q * t, v + Math.sin(a * 6.283) * q * t * 1.3, d), { nu: 18, nv: 3, d: 0.008 }), ton);
}

/** Un établi : une planche sur deux tréteaux, et ce qu'il n'a pas rangé. */
function etabli(s: Site, p: { x: number; y: number; z: number; ry: number }) {
  const e = tourne(s, p);
  for (const c of [-1, 1]) {
    e.dur.ajoute(forme.boite(0.1, 0.1, 0.74, 0.02, 1), BOIS, { x: c * 0.72, y: 0.72 });
    for (const d of [-1, 1]) for (const f of [-1, 1]) e.dur.ajoute(forme.boite(0.06, 0.78, 0.06, 0.02, 1), BOIS, { x: c * 0.72 + f * 0.1, y: 0.37, z: d * 0.27, rz: f * 0.2 });
  }
  // La planche n'est pas de niveau non plus
  e.dur.ajoute(forme.boite(2.1, 0.07, 0.8, 0.02, 1), ['#c99a66', '#dcb483'], { y: 0.81, rz: 0.015 });
  // Scie
  e.fin.ajoute(forme.boite(0.62, 0.014, 0.13, 0.004, 1), '#cfd6e0', { x: -0.42, y: 0.862, z: 0.1, ry: 0.35 });
  e.dur.ajoute(forme.boite(0.2, 0.05, 0.2, 0.025, 2), '#e0544e', { x: -0.08, y: 0.875, z: -0.03, ry: 0.35 });
  // Marteau
  e.dur.ajoute(forme.cylindre(0.022, 0.026, 0.42, 10), BOIS_CLAIR, { x: 0.34, y: 0.875, z: 0.18, rz: Math.PI / 2, ry: -0.5 });
  e.dur.ajoute(forme.boite(0.08, 0.08, 0.2, 0.02, 1), METAL, { x: 0.53, y: 0.89, z: 0.28, ry: -0.5 });
  // Le rouleau, dans son bac
  e.dur.ajoute(forme.boite(0.42, 0.06, 0.34, 0.02, 1), '#3f6f86', { x: 0.72, y: 0.875, z: -0.16 });
  e.fin.ajoute(forme.boite(0.36, 0.02, 0.28, 0.008, 1), PEINTURE, { x: 0.72, y: 0.9, z: -0.16 });
  e.dur.ajoute(forme.cylindre(0.065, 0.065, 0.28, 16), [PEINTURE, '#c9605f'], { x: 0.72, y: 0.95, z: -0.14, rz: Math.PI / 2 });
}

/** Le seau, et la fuite qui va avec : où qu'on le pose, ça goutte dedans. */
function seau(s: Site, { piece, x, y, z }: Ou): (t: number) => void {
  s.dur.ajoute(forme.cylindre(0.24, 0.18, 0.36, 20), ['#4f7f94', '#7fb0c2'], { y: 0.18 });
  s.fin.ajoute(forme.tore(0.24, 0.018, 24), '#a8d0dd', { y: 0.36, rx: Math.PI / 2 });
  s.fin.ajoute(forme.cylindre(0.21, 0.21, 0.02, 20), '#bfe4ee', { y: 0.29 });
  const goutte = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), courber(new THREE.MeshBasicMaterial({ color: '#bfe4ee' })));
  goutte.frustumCulled = false;
  goutte.scale.y = 1.5;
  piece.pose(goutte, x, 5, z);
  return (t) => {
    // Une goutte toutes les 2,6 s
    const u = (t % 2.6) / 0.85;
    goutte.visible = u < 1;
    goutte.position.y = 5 - (4.7 - y) * Math.min(1, u) ** 2;
  };
}

// ------------------------------------------------------------------ le catalogue
/** Où l'objet est posé, dans le repère de la pièce. */
interface Ou {
  piece: Site;
  x: number;
  y: number;
  z: number;
}

interface ObjetCinema {
  nom: string;
  /** Largeur et profondeur au sol ; absent : on marche dessus. */
  emprise?: { l: number; p: number };
  /** S'appuie sur le mur de droite : il ne tient pas debout ailleurs. */
  contreMur?: true;
  /** Peut rendre une fonction appelée à chaque image, avec l'heure du monde. */
  construire: (s: Site, ou: Ou) => void | ((t: number) => void);
}

export type ObjetCinemaId = 'bache' | 'escabeau' | 'etabli' | 'etai' | 'pot_rouge' | 'pot_jaune' | 'pot_renverse' | 'cartons' | 'planches' | 'seau';

const PETIT = { l: 0.5, p: 0.5 };

export const OBJETS_CINEMA: Record<ObjetCinemaId, ObjetCinema> = {
  bache: { nom: 'Bâche de chantier', construire: (s) => bache(s, { x: 0, y: 0, z: 0, ry: 0 }, 2.3, 2.0) },
  escabeau: { nom: 'Escabeau', emprise: { l: 0.86, p: 1.0 }, construire: (s) => escabeau(s, { x: 0, y: 0, z: 0, ry: 0 }) },
  etabli: { nom: 'Établi', emprise: { l: 2.1, p: 0.8 }, construire: (s) => etabli(s, { x: 0, y: 0, z: 0, ry: 0 }) },
  etai: {
    nom: 'Étai',
    emprise: PETIT,
    construire: (s) => {
      s.dur.ajoute(forme.cylindre(0.1, 0.12, 7.6, 14), ['#c9763c', '#e0935a'], { y: 3.7 });
      s.dur.ajoute(forme.boite(0.5, 0.06, 0.5, 0.02, 1), METAL, { y: 0.03 });
      s.dur.ajoute(forme.cylindre(0.15, 0.15, 0.14, 14), METAL, { y: 1.2 });
    },
  },
  pot_rouge: { nom: 'Pot de peinture rouge', emprise: PETIT, construire: (s) => pot(s, 0, 0, 0, PEINTURE, 2) },
  pot_jaune: { nom: 'Pot de peinture jaune', emprise: PETIT, construire: (s) => pot(s, 0, 0, 0, '#e8b95a', 7) },
  pot_renverse: { nom: 'Pot renversé', emprise: PETIT, construire: (s) => pot(tourne(s, { y: 0.17, rz: 1.5 }), 0, -0.16, 0, VERT, 9) },
  cartons: {
    nom: 'Pile de cartons',
    emprise: { l: 1.1, p: 0.9 },
    construire: (s) => {
      carton(s, { x: 0, z: 0, ry: 0 });
      carton(s, { x: 0.05, y: 0.6, z: -0.02, ry: -0.45, s: 0.78 }, 'rouleaux');
    },
  },
  planches: {
    nom: 'Planches',
    emprise: { l: 0.9, p: 1.65 },
    contreMur: true,
    construire: (s) => {
      for (let i = 0; i < 4; i++) s.dur.ajoute(forme.boite(0.3, 2.7 - i * 0.24, 0.06, 0.015, 1), i % 2 ? ['#c99a66', '#dcb483'] : ['#7b4d2f', '#94613a'], { x: -i * 0.05, y: 1.36 - i * 0.1, z: -0.57 + i * 0.36, rz: -0.13 });
    },
  },
  seau: { nom: 'Seau sous la fuite', emprise: PETIT, construire: seau },
};

export interface ObjetPose {
  objet: ObjetCinemaId;
  x: number;
  z: number;
  ry?: number;
}

/** Ce que chaque joueur possède en arrivant, à la place où Boby l'a laissé. */
export const OBJETS_DEPART: readonly ObjetPose[] = [
  { objet: 'bache', x: 6.1, z: 1.5, ry: 0.12 },
  { objet: 'escabeau', x: 6.25, z: 1.25, ry: -0.35 },
  { objet: 'etabli', x: -5.6, z: 5.2, ry: 0.08 },
  { objet: 'etai', x: -6.85, z: 3.35 },
  { objet: 'pot_rouge', x: 5.15, z: 3.55 },
  { objet: 'pot_jaune', x: 5.5, z: 3.95 },
  { objet: 'pot_renverse', x: 2.35, z: 3.55, ry: 0.5 },
  { objet: 'cartons', x: -6.75, z: 1.5, ry: 0.25 },
  { objet: 'planches', x: 7.05, z: 5.57 },
  { objet: 'seau', x: -1.95, z: 5.4 },
];

/** Pose les objets dans la pièce `s` ; `sol` donne la hauteur du plancher. À appeler avant de créer le `Navigateur`. */
export function poserObjets(s: Site, poses: readonly ObjetPose[], sol: (x: number) => number): { obstacles: Obstacle[]; maj: (t: number) => void } {
  const obstacles: Obstacle[] = [];
  const vivants: ((t: number) => void)[] = [];
  for (const { objet, x, z, ry = 0 } of poses) {
    const { emprise, construire } = OBJETS_CINEMA[objet];
    const y = sol(x);
    const vie = construire(tourne(s, { x, y, z, ry }), { piece: s, x, y, z });
    if (vie) vivants.push(vie);
    if (!emprise) continue;
    const [c, q] = [Math.abs(Math.cos(ry)) / 2, Math.abs(Math.sin(ry)) / 2];
    const [dx, dz] = [emprise.l * c + emprise.p * q, emprise.l * q + emprise.p * c];
    obstacles.push({ type: 'boite', x0: x - dx, x1: x + dx, z0: z - dz, z1: z + dz });
  }
  return { obstacles, maj: (t) => vivants.forEach((f) => f(t)) };
}
