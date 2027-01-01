/**
 * Les 6 lieux du village. Repère local : origine au sol, au milieu de la façade ; +z regarde le joueur.
 * Le toit de chaque lieu reprend la couleur de son icône dans le téléphone.
 */
import * as THREE from 'three';
import { Lot, forme, type Couleur } from './lot';
import { Affiche, enseigne, renommerEnseigne } from './panneaux';
import type { Tapis } from './surfaces';

export interface Chantier {
  /** Matière mate, avec contour brun. */
  dur: Lot;
  /** Petits détails sans contour (tuiles, carreaux, feuilles). */
  fin: Lot;
  /** Vitres : claires le jour, chaudes la nuit. */
  vitre: Lot;
  /** Ampoules, toujours vives. */
  ampoule: Lot;
  /** Enseignes et affiches. */
  libre: THREE.Group;
  /** Tapis posés au sol : les pas y sont étouffés. */
  tapis: Tapis[];
}

export interface Site {
  dur: Lot;
  fin: Lot;
  vitre: Lot;
  ampoule: Lot;
  pose: (m: THREE.Object3D, x: number, y: number, z: number, rx?: number) => void;
  /** Déclare un tapis, pour le bruit des pas. Comme `pose`, dans le repère de la pièce. */
  tapis: (t: Tapis) => void;
}

/** `y` : hauteur du sol, pour ce qui est posé sur le quai du port. */
export function site(ch: Chantier, x: number, z: number, y = 0): Site {
  const p = { x, y, z };
  return {
    dur: ch.dur.repere(p),
    fin: ch.fin.repere(p),
    vitre: ch.vitre.repere(p),
    ampoule: ch.ampoule.repere(p),
    pose: (m, mx, my, mz, rx = 0) => {
      m.position.set(x + mx, y + my, z + mz);
      m.rotation.x = rx;
      ch.libre.add(m);
    },
    tapis: (t) => ch.tapis.push({ ...t, x: x + t.x, z: z + t.z }),
  };
}

export const BOIS: Couleur = ['#7b4d2f', '#94613a'];
export const BOIS_CLAIR: Couleur = ['#b57f4c', '#cb965d'];
const PIERRE: Couleur = ['#cdb996', '#e6d5b5'];
const VITRE = '#cfeaf2';

/** Pan de toit incliné vers le joueur, couvert d'écailles arrondies. */
export function panEcailles(s: Site, o: { x?: number; y: number; z: number; l: number; long: number; pente: number; ry?: number; tons: string[]; creux?: boolean }) {
  const rep = { x: o.x ?? 0, y: o.y, z: o.z, ry: o.ry ?? 0 };
  const base = s.fin.repere(rep).repere({ rx: o.pente });
  const socle = s.dur.repere(rep).repere({ rx: o.pente });
  socle.ajoute(forme.boite(o.l, 0.16, o.long, 0.06), o.tons[0], { z: o.long / 2 - 0.02, y: -0.06 });
  const pas = o.creux ? 0.36 : 0.38;
  const rang = o.creux ? 0.46 : 0.32;
  const nr = Math.max(2, Math.round(o.long / rang));
  for (let j = 0; j < nr; j++) {
    const nc = Math.round(o.l / pas);
    for (let i = 0; i < nc + (j % 2 && !o.creux ? 1 : 0); i++) {
      const x = (i + 0.5) * (o.l / nc) - o.l / 2 - (j % 2 && !o.creux ? o.l / nc / 2 : 0);
      const ton = o.tons[(i * 7 + j * 3) % o.tons.length];
      const z = ((j + 0.62) * o.long) / nr;
      if (o.creux) base.ajoute(forme.cylindre(0.15, 0.19, o.long / nr + 0.1, 9), ton, { x, y: 0.0, z, rx: Math.PI / 2 - 0.05 });
      else base.ajoute(forme.sphere(0.22, 7), ton, { x, y: 0.03, z: z - 0.04, sy: 0.3, sz: 1.15 });
    }
  }
}

export function fenetre(s: Site, x: number, y: number, z: number, l: number, h: number, o: { cadre?: Couleur; volets?: string; fleurs?: string[]; arche?: boolean } = {}) {
  const cadre = o.cadre ?? '#fff6e2';
  if (o.arche) {
    s.dur.ajoute(forme.arche(l + 0.2, h - l / 2, 0.14), cadre, { x, y: y - 0.06, z });
    s.vitre.ajoute(forme.arche(l, h - l / 2 - 0.04, 0.1), VITRE, { x, y: y + 0.02, z: z + 0.045 });
  } else {
    s.dur.ajoute(forme.boite(l + 0.2, h + 0.2, 0.14, 0.07), cadre, { x, y: y + h / 2, z });
    s.vitre.ajoute(forme.boite(l, h, 0.1, 0.04), VITRE, { x, y: y + h / 2, z: z + 0.045 });
  }
  s.fin.ajoute(forme.boite(0.05, h * (o.arche ? 1.02 : 1), 0.05, 0.02, 1), cadre, { x, y: y + h / 2, z: z + 0.1 });
  s.fin.ajoute(forme.boite(l, 0.05, 0.05, 0.02, 1), cadre, { x, y: y + h * 0.52, z: z + 0.1 });
  if (o.volets)
    for (const c of [-1, 1]) {
      s.dur.ajoute(forme.boite(l * 0.46, h + 0.1, 0.08, 0.04), o.volets, { x: x + c * (l * 0.73 + 0.1), y: y + h / 2, z });
      for (let i = 0; i < 4; i++) s.fin.ajoute(forme.boite(l * 0.32, 0.04, 0.03, 0.01, 1), '#fff6e2', { x: x + c * (l * 0.73 + 0.1), y: y + h * (0.2 + i * 0.2), z: z + 0.05 });
    }
  if (o.fleurs) {
    s.dur.ajoute(forme.boite(l + 0.34, 0.2, 0.28, 0.07), BOIS_CLAIR, { x, y: y - 0.16, z: z + 0.12 });
    for (let i = 0; i < 7; i++) {
      const fx = x - (l + 0.1) / 2 + ((l + 0.1) * i) / 6;
      s.fin.ajoute(forme.sphere(0.12, 8), ['#4c9a40', '#7cc655'], { x: fx, y: y, z: z + 0.14 });
      s.fin.ajoute(forme.sphere(0.085, 8), o.fleurs[i % o.fleurs.length], { x: fx + 0.03, y: y + 0.09, z: z + 0.2 });
    }
  }
}

/** Auvent rayé, bord festonné. */
export function auvent(s: Site, x: number, y: number, z: number, l: number, prof: number, tons: [string, string], facettes = 14) {
  const n = Math.max(5, Math.round(l / 0.36) | 1);
  const w = l / n;
  for (let i = 0; i < n; i++) {
    const cx = x - l / 2 + w * (i + 0.5);
    const ton = tons[i % 2];
    s.fin.repere({ x: cx, y, z }).repere({ rx: 0.5 }).ajoute(forme.boite(w, 0.06, prof, 0.02, 1), ton, { z: prof / 2 });
    s.fin.ajoute(forme.cylindre(w / 2, w / 2, 0.05, facettes), ton, { x: cx, y: y - Math.sin(0.5) * prof - 0.02, z: z + Math.cos(0.5) * prof, rx: Math.PI / 2 });
  }
  s.dur.ajoute(forme.boite(l + 0.08, 0.1, 0.1, 0.04), tons[0], { x, y: y + 0.03, z: z + 0.02 });
}

export function porte(s: Site, z: number, l: number, h: number, o: { ton: Couleur; cadre?: Couleur; double?: boolean; hublot?: boolean }) {
  s.dur.ajoute(forme.arche(l + 0.42, h - l / 2, 0.26), o.cadre ?? PIERRE, { z: z + 0.02 });
  s.dur.ajoute(forme.arche(l, h - l / 2 - 0.04, 0.2), o.ton, { z: z + 0.1 });
  const cotes = o.double ? [-1, 1] : [0];
  for (const c of cotes) {
    const cx = (c * l) / 4;
    if (o.hublot) {
      s.dur.ajoute(forme.tore(l * 0.2, 0.04, 20), '#e8c06a', { x: cx, y: h * 0.66, z: z + 0.21 });
      s.vitre.ajoute(forme.cylindre(l * 0.2, l * 0.2, 0.05, 20), VITRE, { x: cx, y: h * 0.66, z: z + 0.2, rx: Math.PI / 2 });
    } else {
      const lv = o.double ? l * 0.3 : l * 0.46;
      s.vitre.ajoute(forme.arche(lv, h * 0.22, 0.04), VITRE, { x: cx, y: h * 0.44, z: z + 0.21 });
    }
    s.fin.ajoute(forme.boite(o.double ? l * 0.3 : l * 0.56, h * 0.2, 0.05, 0.04), '#a9744a', { x: cx, y: h * 0.23, z: z + 0.2 });
    s.fin.ajoute(forme.sphere(0.05, 10), '#f2c65a', { x: o.double ? c * 0.09 : l * 0.33, y: h * 0.42, z: z + 0.24 });
  }
  if (o.double) s.fin.ajoute(forme.boite(0.03, h * 0.86, 0.03, 0.01, 1), '#5b3722', { y: h * 0.44, z: z + 0.21 });
  s.dur.ajoute(forme.boite(l + 0.9, 0.14, 0.7, 0.06), PIERRE, { y: 0.05, z: z + 0.38 });
}

function lambris(s: Site, l: number, h: number, z: number, ton: string) {
  const n = Math.round(h / 0.34);
  for (let i = 1; i < n; i++) s.fin.ajoute(forme.boite(l - 0.1, 0.025, 0.02, 0.008, 1), ton, { y: (i * h) / n, z });
}

export function ampoules(s: Site, pts: [number, number, number][], r = 0.065) {
  pts.forEach(([x, y, z], i) => s.ampoule.ajoute(forme.sphere(r, 10), i % 2 ? '#fff1c0' : '#ffdf86', { x, y, z }));
}

// ---------------------------------------------------------------------------
export function cinema(ch: Chantier, x: number, z: number): { affiches: Affiche[] } {
  const s = site(ch, x, z);
  const { dur, fin } = s;
  const L = 8.4;
  dur.ajoute(forme.boite(L, 4.5, 4.6, 0.14), ['#e9d3a9', '#fbeccb'], { y: 2.25, z: -2.3 });
  dur.ajoute(forme.boite(L + 0.24, 0.5, 4.8, 0.1), PIERRE, { y: 0.24, z: -2.28 });
  for (const c of [-1, 1]) dur.ajoute(forme.boite(0.6, 4.5, 0.3, 0.09), ['#e6cc9d', '#fff3d8'], { x: c * (L / 2 - 0.32), y: 2.25, z: 0.05 });

  // Fronton cintré
  dur.ajoute(forme.arche(5.0, 0.62, 0.7, 1.5), '#fff3d8', { y: 4.4, z: -0.2 });
  dur.ajoute(forme.arche(4.5, 0.56, 0.72, 1.24), ['#efd9b0', '#fbeccb'], { y: 4.42, z: -0.12 });
  dur.ajoute(forme.boite(5.4, 0.24, 0.9, 0.09), '#fff3d8', { y: 4.52, z: -0.12 });
  dur.ajoute(forme.boite(3.9, 0.98, 0.16, 0.12), BOIS, { y: 5.2, z: 0.3 });
  dur.ajoute(forme.boite(3.64, 0.76, 0.1, 0.09), '#5a3522', { y: 5.2, z: 0.36 });
  s.pose(enseigne('CINÉMA', 3.5, 0.72, { fond: null, encre: '#ffd980', taille: 0.8 }), 0, 5.2, 0.42);
  // Bobine de film au sommet
  dur.ajoute(forme.cylindre(0.46, 0.46, 0.16, 28), '#f0b63f', { y: 6.62, z: -0.1, rx: Math.PI / 2 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    fin.ajoute(forme.cylindre(0.1, 0.1, 0.05, 14), '#7a4c1e', { x: Math.cos(a) * 0.25, y: 6.62 + Math.sin(a) * 0.25, z: 0, rx: Math.PI / 2 });
  }
  fin.ajoute(forme.cylindre(0.06, 0.06, 0.05, 12), '#7a4c1e', { y: 6.62, z: 0, rx: Math.PI / 2 });

  // Tuiles rondes de part et d'autre
  const terre = ['#c8643f', '#d97a50', '#e08a5c', '#cf6e47'];
  for (const c of [-1, 1]) panEcailles(s, { x: c * 3.42, y: 5.12, z: -1.05, l: 1.95, long: 1.75, pente: 0.44, tons: terre, creux: true });
  dur.ajoute(forme.boite(L + 0.1, 0.5, 3.4, 0.1), ['#c8643f', '#d97a50'], { y: 4.72, z: -2.9 });

  // Marquise et ses 5 affiches
  dur.ajoute(forme.boite(7.5, 2.18, 0.5, 0.12), ['#5a3522', '#744629'], { y: 3.28, z: 0.24 });
  dur.ajoute(forme.boite(7.04, 1.74, 0.12, 0.06), '#46281a', { y: 3.28, z: 0.48 });
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 20; i++) for (const yy of [2.3, 4.26]) pts.push([-3.62 + (7.24 * i) / 19, yy, 0.52]);
  for (let i = 1; i < 6; i++) for (const c of [-1, 1]) pts.push([c * 3.62, 2.3 + (1.96 * i) / 6, 0.52]);
  ampoules(s, pts);
  const affiches: Affiche[] = [];
  for (let i = 0; i < 5; i++) {
    const px = (i - 2) * 1.36;
    dur.ajoute(forme.boite(1.18, 1.66, 0.08, 0.05), '#e4b65b', { x: px, y: 3.28, z: 0.55 });
    const a = new Affiche(i + 1, 1.02, 1.5);
    s.pose(a.mesh, px, 3.28, 0.605);
    affiches.push(a);
  }

  // Entrée
  porte(s, 0.02, 1.7, 2.1, { ton: BOIS, double: true });
  dur.ajoute(forme.boite(1.5, 0.05, 2.1, 0.02, 1), '#c3423f', { y: 0.06, z: 1.6 });
  for (const c of [-1, 1]) fin.ajoute(forme.boite(0.07, 0.02, 2.06, 0.01, 1), '#f2c65a', { x: c * 0.62, y: 0.09, z: 1.6 });
  for (const c of [-1, 1]) {
    fenetre(s, c * 2.75, 0.62, 0.04, 1.0, 1.35, { cadre: BOIS, arche: true });
    topiaire(s, c * 1.55, 0.62);
  }
  return { affiches };
}

export function topiaire(s: Site, x: number, z: number) {
  s.dur.ajoute(forme.cylindre(0.25, 0.18, 0.36, 16), ['#b95f3e', '#da7f55'], { x, y: 0.2, z });
  s.dur.ajoute(forme.cylindre(0.28, 0.28, 0.09, 16), '#e08a5c', { x, y: 0.38, z });
  s.fin.ajoute(forme.cylindre(0.045, 0.045, 0.4, 8), '#7a5136', { x, y: 0.58, z });
  s.dur.ajoute(forme.sphere(0.34, 16), ['#3f8a3e', '#86cb57'], { x, y: 0.98, z });
  s.fin.ajoute(forme.sphere(0.2, 12), ['#5fae4a', '#a5de68'], { x, y: 1.32, z });
}

/** Les tons du stand de packs, les mêmes au village et sur `/open` : bois, vert d'eau, crème. */
export const STAND = {
  toile: ['#4f978d', '#fff6e2'] as [string, string],
  fond: '#24524d',
  lattes: ['#2b635d', '#2f6b65'],
  plateau: ['#b9804f', '#d29a63'] as Couleur,
  montant: ['#c08a55', '#dba871'] as Couleur,
  laiton: ['#cf9a3c', '#f0c867'] as Couleur,
  boites: ['#efe0c0', '#5f9d93', '#d9b98a', '#417f76', '#f6ecd4', '#a9c9ba'],
};

/** La mallette de 5 cassettes, posée sur son dessous. `k` : sa largeur. */
export function mallette(s: Site, x: number, y: number, z: number, k: number, ry = 0) {
  const rep = { x, y, z, ry, sx: k, sy: k, sz: k };
  const dur = s.dur.repere(rep);
  const fin = s.fin.repere(rep);
  const ORANGE: Couleur = ['#d9693f', '#ea8157'];
  dur.ajoute(forme.boite(1, 0.36, 0.62, 0.03), ['#e6dcc6', '#f4ecda'], { y: 0.18 });
  dur.ajoute(forme.boite(1.02, 0.28, 0.64, 0.03), ['#efe6d2', '#fbf5e6'], { y: 0.5 });
  for (const c of [-1, 1]) dur.ajoute(forme.boite(0.08, 0.37, 0.65, 0.02), STAND.laiton, { x: c * 0.48, y: 0.18 });
  // Bandes, fermoir et poignée
  ['#ea8157', '#f0c25a', '#7fb069'].forEach((ton, i) => fin.ajoute(forme.boite(1.025, 0.035, 0.02, 0.005, 1), ton, { y: 0.56 - i * 0.04, z: 0.32 }));
  dur.ajoute(forme.boite(0.2, 0.17, 0.05, 0.03), ORANGE, { y: 0.36, z: 0.33 });
  for (const c of [-1, 1]) dur.ajoute(forme.boite(0.05, 0.14, 0.06, 0.015), ORANGE, { x: c * 0.2, y: 0.7 });
  dur.ajoute(forme.boite(0.45, 0.06, 0.07, 0.025), ORANGE, { y: 0.78 });
}

/** Le stand de packs. Même décor que la vue `comptoir` de `/open` : garde les deux ensemble. */
export function guichet(ch: Chantier, x: number, z: number) {
  const s = site(ch, x, z);
  // Façade en lattes et plateau
  s.dur.ajoute(forme.boite(2.1, 1.06, 1.5, 0.06), STAND.fond, { y: 0.53, z: -0.77 });
  for (let i = 0; i < 9; i++) s.fin.ajoute(forme.boite(0.225, 0.98, 0.05, 0.02), STAND.lattes[i % 2], { x: (i - 4) * 0.232, y: 0.55, z: 0 });
  s.dur.ajoute(forme.boite(2.16, 0.12, 1.56, 0.04), BOIS, { y: 0.06, z: -0.76 });
  s.dur.ajoute(forme.boite(2.4, 0.12, 1.85, 0.05), STAND.plateau, { y: 1.12, z: -0.7 });
  // Fond et étagères de packs
  s.dur.ajoute(forme.boite(2.1, 1.44, 0.1, 0.03), ['#6b4630', '#835a3d'], { y: 1.86, z: -1.42 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.1, 1.44, 0.5, 0.03), BOIS, { x: c * 1.0, y: 1.86, z: -1.2 });
  for (let i = 0; i < 2; i++) {
    const y = 1.24 + i * 0.5;
    if (i) s.dur.ajoute(forme.boite(1.94, 0.06, 0.36, 0.02, 1), BOIS_CLAIR, { y, z: -1.2 });
    for (let k = 0; k < 11; k++) {
      const v = (k * 7 + i * 5) % 11;
      if (v === 4) continue;
      const h = 0.38 - (v % 3) * 0.035;
      s.fin.ajoute(forme.boite(0.14, h, 0.22, 0.02, 1), STAND.boites[(k * 3 + i * 4 + v) % STAND.boites.length], { x: (k - 5) * 0.168, y: y + 0.03 + h / 2, z: -1.16, rz: v === 7 ? 0.12 : 0 });
    }
  }
  // Montants, auvent et ampoules sur son arête
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.cylindre(0.065, 0.065, 1.12, 14), STAND.montant, { x: c * 1.02, y: 1.73, z: 0.02 });
    s.dur.ajoute(forme.cylindre(0.1, 0.115, 0.12, 16), STAND.laiton, { x: c * 1.02, y: 1.23, z: 0.02 });
  }
  auvent(s, 0, 2.62, -0.45, 2.5, 1.0, STAND.toile, 24);
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 13; i++) pts.push([(i - 6) * (2.5 / 14), 2.19, 0.48]);
  ampoules(s, pts, 0.04);
  s.dur.ajoute(forme.boite(2.4, 0.2, 1.4, 0.08), BOIS_CLAIR, { y: 2.6, z: -0.95 });
  // Une mallette à vendre, et une géante en enseigne
  mallette(s, 0, 1.18, -0.36, 0.7, -0.28);
  mallette(s, 0, 2.7, -0.86, 1.5, -0.2);
}

export function videoclub(ch: Chantier, x: number, z: number) {
  const s = site(ch, x, z);
  const L = 5.6;
  s.dur.ajoute(forme.boite(L, 3.1, 3.8, 0.14), ['#d9d3f2', '#f3efff'], { y: 1.55, z: -1.9 });
  s.dur.ajoute(forme.boite(L + 0.2, 0.42, 4, 0.1), PIERRE, { y: 0.2, z: -1.88 });
  s.dur.ajoute(forme.boite(L + 0.4, 0.34, 4.1, 0.12), '#6c80d8', { y: 3.2, z: -1.9 });
  panEcailles(s, { y: 4.2, z: -1.7, l: L + 0.3, long: 2.05, pente: 0.5, tons: ['#7389e0', '#889df0', '#9cafff', '#7f94ea'] });
  s.dur.ajoute(forme.boite(L + 0.1, 0.9, 1.9, 0.1), '#7389e0', { y: 3.7, z: -2.8 });
  // Vitrine : des cassettes sur trois rangs
  s.dur.ajoute(forme.boite(2.7, 1.62, 0.2, 0.08), BOIS_CLAIR, { x: -1.15, y: 1.42, z: 0 });
  s.vitre.ajoute(forme.boite(2.46, 1.38, 0.1, 0.04), VITRE, { x: -1.15, y: 1.42, z: 0.07 });
  const tons = ['#e0544e', '#f2b53a', '#4aa79c', '#7f94ea', '#e58fb0', '#6fae52', '#8a6bc4', '#e88a4a'];
  for (let j = 0; j < 3; j++) {
    s.fin.ajoute(forme.boite(2.4, 0.05, 0.1, 0.02, 1), '#94613a', { x: -1.15, y: 0.86 + j * 0.44, z: 0.13 });
    for (let i = 0; i < 12; i++)
      s.fin.ajoute(forme.boite(0.14, 0.32 - ((i * 5 + j) % 3) * 0.025, 0.07, 0.02, 1), tons[(i * 3 + j * 5) % 8], { x: -2.2 + i * 0.192, y: 1.04 + j * 0.44, z: 0.14, rz: (i + j) % 7 === 0 ? 0.13 : 0 });
  }
  auvent(s, -1.15, 2.66, 0.05, 3.0, 0.72, ['#6c80d8', '#fff6e2']);
  const d = { ...s, dur: s.dur.repere({ x: 1.55 }), fin: s.fin.repere({ x: 1.55 }), vitre: s.vitre.repere({ x: 1.55 }) };
  porte(d, 0.02, 1.2, 1.95, { ton: ['#5468bd', '#6c80d8'] });
  // Cassette géante sur le toit
  const c = { dur: s.dur.repere({ y: 4.75, z: -0.75, rx: -0.14 }), fin: s.fin.repere({ y: 4.75, z: -0.75, rx: -0.14 }) };
  for (const k of [-1, 1]) s.dur.ajoute(forme.cylindre(0.07, 0.07, 0.8, 10), BOIS, { x: k * 0.8, y: 4.0, z: -0.85 });
  c.dur.ajoute(forme.boite(2.7, 1.5, 0.42, 0.12), ['#33304a', '#4a4668'], {});
  c.fin.ajoute(forme.boite(2.3, 0.62, 0.06, 0.06), '#fff6e2', { y: 0.32, z: 0.2 });
  c.fin.ajoute(forme.boite(1.7, 0.5, 0.06, 0.1), '#23203a', { y: -0.36, z: 0.2 });
  for (const k of [-1, 1]) {
    c.fin.ajoute(forme.cylindre(0.2, 0.2, 0.06, 18), '#fff6e2', { x: k * 0.55, y: -0.36, z: 0.22, rx: Math.PI / 2 });
    for (let i = 0; i < 6; i++) c.fin.ajoute(forme.boite(0.05, 0.09, 0.05, 0.015, 1), '#23203a', { x: k * 0.55 + Math.cos(i * 1.047) * 0.13, y: -0.36 + Math.sin(i * 1.047) * 0.13, z: 0.25, rz: i * 1.047 + 1.57 });
  }
  const e = enseigne('VIDÉOCLUB', 2.2, 0.52, { fond: null, encre: '#3d4c9a', taille: 0.9 });
  s.pose(e, 0, 5.1, -0.565, -0.14);
}

export function cineclub(ch: Chantier, x: number, z: number) {
  const s = site(ch, x, z);
  const L = 4.6;
  s.dur.ajoute(forme.boite(L, 2.7, 3.8, 0.12), ['#e3efe0', '#fbfff2'], { y: 1.35, z: -1.9 });
  s.dur.ajoute(forme.boite(L + 0.2, 0.42, 4, 0.1), PIERRE, { y: 0.2, z: -1.88 });
  lambris(s, L, 2.7, 0.01, '#cbdcc8');
  s.dur.ajoute(forme.pignon(L + 0.1, 2.1, 0.24), ['#eaf5e6', '#fbfff2'], { y: 2.65, z: -0.1 });
  const tons = ['#5dbfa0', '#6fcbae', '#82d5bb', '#66c5a7'];
  // Toit à deux pans, faîtage vers le joueur
  const pente = Math.atan(2.1 / (L / 2));
  const long = Math.hypot(2.1, L / 2) + 0.5;
  for (const c of [-1, 1]) panEcailles(s, { x: 0, y: 4.86, z: -1.75, l: 4.3, long, pente, ry: (c * Math.PI) / 2, tons });
  s.dur.ajoute(forme.cylindre(0.13, 0.13, 4.45, 12), '#4ba88b', { y: 4.92, z: -1.75, rx: Math.PI / 2 });
  porte(s, 0.02, 1.2, 1.95, { ton: ['#3f8f79', '#53ab92'], hublot: true });
  for (const c of [-1, 1]) fenetre(s, c * 1.55, 0.85, 0.03, 0.8, 0.95, { volets: undefined, fleurs: ['#ffd257', '#fffaf0', '#f2789b'] });
  // Clap de cinéma en enseigne
  const k = { dur: s.dur.repere({ y: 3.42, z: 0.14 }), fin: s.fin.repere({ y: 3.42, z: 0.14 }) };
  k.dur.ajoute(forme.boite(1.9, 0.62, 0.12, 0.07), '#33434a', { y: -0.14 });
  k.dur.repere({ x: -0.92, y: 0.28, rz: 0.2 }).ajoute(forme.boite(1.9, 0.2, 0.12, 0.05), '#33434a', { x: 0.92 });
  const bras = k.fin.repere({ x: -0.92, y: 0.28, rz: 0.2 });
  for (let i = 0; i < 5; i++) bras.ajoute(forme.boite(0.17, 0.17, 0.05, 0.02, 1), '#fff6e2', { x: 0.18 + i * 0.37, z: 0.05, rz: -0.35 });
  s.pose(enseigne('CINÉ-CLUB', 1.76, 0.46, { fond: null, encre: '#fff6e2', taille: 0.74 }), 0, 3.28, 0.215);
  // Fanions
  const f = ['#fc736d', '#ffd257', '#889df0', '#fff6e2'];
  for (let i = 0; i < 11; i++) {
    const u = i / 10;
    s.fin.ajoute(new THREE.ConeGeometry(0.11, 0.24, 3), f[i % 4], { x: -2.2 + 4.4 * u, y: 2.62 - Math.sin(u * Math.PI) * 0.26, z: 0.2, rx: Math.PI, sz: 0.25 });
  }
}

export function poste(ch: Chantier, x: number, z: number) {
  const s = site(ch, x, z);
  const L = 4.2;
  s.dur.ajoute(forme.boite(L, 2.5, 3.3, 0.14), ['#f0dfae', '#fff6d6'], { y: 1.25, z: -1.65 });
  s.dur.ajoute(forme.boite(L + 0.2, 0.42, 3.5, 0.1), PIERRE, { y: 0.2, z: -1.63 });
  s.dur.ajoute(forme.boite(L + 0.3, 0.26, 3.6, 0.1), '#fffbe9', { y: 2.55, z: -1.65 });
  const tons = ['#a9b52c', '#bcc83a', '#d1da49', '#b3bf33'];
  panEcailles(s, { y: 3.95, z: -1.65, l: L + 0.5, long: 2.4, pente: 0.62, tons });
  s.dur.ajoute(forme.boite(L + 0.3, 1.0, 1.6, 0.1), tons[0], { y: 3.1, z: -2.5 });
  s.dur.ajoute(forme.cylindre(0.13, 0.13, L + 0.6, 12), '#949f22', { y: 3.98, z: -1.68, rz: Math.PI / 2 });
  // Lucarne : une enveloppe
  s.dur.ajoute(forme.boite(1.5, 1.0, 0.7, 0.1), '#fffbe9', { y: 3.42, z: -0.42 });
  s.dur.ajoute(forme.boite(1.24, 0.78, 0.1, 0.08), '#fffdf4', { y: 3.42, z: -0.04 });
  for (const c of [-1, 1]) {
    s.fin.ajoute(forme.boite(0.76, 0.05, 0.04, 0.015, 1), '#c9a86a', { x: c * 0.29, y: 3.58, z: 0.03, rz: c * 0.58 });
  }
  s.fin.ajoute(forme.cylindre(0.12, 0.12, 0.06, 16), '#e0544e', { y: 3.39, z: 0.04, rx: Math.PI / 2 });
  porte(s, 0.02, 1.1, 1.85, { ton: ['#8c9726', '#a9b52c'] });
  for (const c of [-1, 1]) fenetre(s, c * 1.4, 0.8, 0.03, 0.72, 0.95, { cadre: '#fffbe9' });
  // Accrochée au bord du toit, qui la cachait
  s.dur.ajoute(forme.boite(1.7, 0.48, 0.1, 0.08), '#7d8720', { y: 2.44, z: 0.5 });
  s.pose(enseigne('POSTE', 1.5, 0.4, { fond: null, encre: '#fffbe9', taille: 0.86 }), 0, 2.44, 0.56);
  // Boîte aux lettres
  s.dur.ajoute(forme.cylindre(0.27, 0.27, 0.92, 18), ['#c23d38', '#e0544e'], { x: -2.6, y: 0.5, z: 0.55 });
  s.dur.ajoute(forme.sphere(0.3, 16), '#ea6a62', { x: -2.6, y: 0.96, z: 0.55, sy: 0.55 });
  s.fin.ajoute(forme.boite(0.32, 0.06, 0.06, 0.02, 1), '#4a1f1c', { x: -2.6, y: 0.78, z: 0.81 });
  s.fin.ajoute(forme.boite(0.26, 0.2, 0.03, 0.02, 1), '#fff6e2', { x: -2.6, y: 0.52, z: 0.82 });
}

export function maison(ch: Chantier, x: number, z: number, pseudo: string) {
  const s = site(ch, x, z);
  const L = 4.4;
  s.dur.ajoute(forme.boite(L, 2.45, 3.6, 0.14), ['#f0d6b6', '#fff0da'], { y: 1.22, z: -1.8 });
  s.dur.ajoute(forme.boite(L + 0.2, 0.46, 3.8, 0.1), ['#a48a6d', '#c0a686'], { y: 0.22, z: -1.78 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.2, 2.45, 0.16, 0.05), BOIS, { x: c * (L / 2 - 0.1), y: 1.22, z: 0.03 });
  s.dur.ajoute(forme.boite(L, 0.18, 0.16, 0.05), BOIS, { y: 2.36, z: 0.03 });
  s.dur.ajoute(forme.pignon(L, 1.95, 0.24), ['#f7e2c6', '#fff0da'], { y: 2.4, z: -0.1 });
  const pente = Math.atan(1.95 / (L / 2));
  const long = Math.hypot(1.95, L / 2) + 0.55;
  const tons = ['#639f63', '#76b476', '#8ac68a', '#6daa6d'];
  for (const c of [-1, 1]) panEcailles(s, { y: 4.48, z: -1.65, l: 4.2, long, pente, ry: (c * Math.PI) / 2, tons });
  s.dur.ajoute(forme.cylindre(0.13, 0.13, 4.35, 12), '#568d56', { y: 4.54, z: -1.65, rx: Math.PI / 2 });
  s.dur.ajoute(forme.boite(0.6, 1.5, 0.6, 0.08), ['#b0704f', '#c98663'], { x: 1.25, y: 4.3, z: -2.3 });
  s.dur.ajoute(forme.boite(0.74, 0.16, 0.74, 0.05), '#e6d5b5', { x: 1.25, y: 5.08, z: -2.3 });
  porte(s, 0.02, 1.15, 1.9, { ton: ['#c0603d', '#da7f55'], cadre: BOIS });
  for (const c of [-1, 1]) fenetre(s, c * 1.5, 0.92, 0.03, 0.74, 0.84, { fleurs: ['#f2789b', '#ffd257', '#fffaf0'] });
  s.dur.ajoute(forme.tore(0.34, 0.07, 22), BOIS, { y: 3.1, z: 0.05 });
  s.vitre.ajoute(forme.cylindre(0.33, 0.33, 0.08, 22), VITRE, { y: 3.1, z: 0.03, rx: Math.PI / 2 });
  s.fin.ajoute(forme.boite(0.05, 0.62, 0.04, 0.01, 1), '#94613a', { y: 3.1, z: 0.09 });
  s.fin.ajoute(forme.boite(0.62, 0.05, 0.04, 0.01, 1), '#94613a', { y: 3.1, z: 0.09 });
  // Écriteau au nom du joueur
  s.dur.ajoute(forme.cylindre(0.05, 0.06, 0.75, 8), BOIS, { x: 1.55, y: 0.36, z: 1.25 });
  s.dur.ajoute(forme.boite(1.3, 0.46, 0.1, 0.09), BOIS_CLAIR, { x: 1.55, y: 0.84, z: 1.25 });
  const ecriteau = enseigne(pseudo, 1.2, 0.36, { fond: null, encre: '#4c3020', taille: 0.72 });
  s.pose(ecriteau, 1.55, 0.84, 1.31);
  let nomActuel = pseudo;
  return {
    renommer: (nouveau: string) => {
      if (nouveau === nomActuel) return;
      nomActuel = nouveau;
      renommerEnseigne(ecriteau, nouveau, 1.2, 0.36, { fond: null, encre: '#4c3020', taille: 0.72 });
    },
  };
}

// ---------------------------------------------------------------------------
// Mobilier
// ---------------------------------------------------------------------------
export function reverbere(ch: Chantier, x: number, z: number) {
  const s = site(ch, x, z);
  const F: Couleur = ['#3f4b45', '#5a6a61'];
  s.dur.ajoute(forme.cylindre(0.13, 0.19, 0.3, 12), F, { y: 0.15 });
  s.dur.ajoute(forme.cylindre(0.05, 0.065, 2.1, 10), F, { y: 1.25 });
  s.dur.ajoute(forme.cylindre(0.17, 0.09, 0.12, 12), F, { y: 2.32 });
  s.ampoule.ajoute(forme.sphere(0.2, 14), '#ffedb5', { y: 2.55, sy: 1.1 });
  s.dur.ajoute(forme.cylindre(0.05, 0.25, 0.16, 12), F, { y: 2.8 });
  s.dur.ajoute(forme.sphere(0.06, 10), '#5a6a61', { y: 2.92 });
}

export function banc(ch: Chantier, x: number, z: number, y = 0) {
  const s = site(ch, x, z, y);
  const dos = s.dur.repere({ y: 0.34, z: -0.245, rx: -0.12 });
  for (const c of [-1, 1]) {
    const cx = c * 0.76;
    // Armature métallique latérale (pieds, support d'assise et montant de dossier)
    s.dur.ajoute(forme.boite(0.08, 0.36, 0.09, 0.025), '#5a6a61', { x: cx, y: 0.18, z: 0.21 });
    s.dur.ajoute(forme.boite(0.08, 0.36, 0.09, 0.025), '#5a6a61', { x: cx, y: 0.18, z: -0.23 });
    s.dur.ajoute(forme.boite(0.08, 0.1, 0.56, 0.03), '#5a6a61', { x: cx, y: 0.355, z: -0.02 });
    dos.ajoute(forme.boite(0.08, 0.52, 0.1, 0.03), '#5a6a61', { x: cx, y: 0.23, z: -0.005 });
  }
  for (let i = 0; i < 3; i++) s.dur.ajoute(forme.boite(1.52, 0.07, 0.15, 0.03, 1), '#cb965d', { y: 0.36, z: -0.17 + i * 0.17 });
  for (let i = 0; i < 2; i++) dos.ajoute(forme.boite(1.52, 0.14, 0.07, 0.03, 1), '#cb965d', { y: 0.22 + i * 0.18 });
}

export function cloture(ch: Chantier, x0: number, x1: number, z: number) {
  const n = Math.round((x1 - x0) / 0.42);
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    ch.dur.ajoute(forme.boite(0.17, 0.56, 0.08, 0.035, 1), ['#e8dcc4', '#fffaf0'], { x, y: 0.28, z });
    ch.dur.ajoute(forme.sphere(0.085, 8), '#fffaf0', { x, y: 0.57, z, sz: 0.5 });
  }
  for (const y of [0.18, 0.4]) ch.fin.ajoute(forme.boite(x1 - x0, 0.07, 0.05, 0.02, 1), '#f3e8d2', { x: (x0 + x1) / 2, y, z: z - 0.04 });
}

/** Fontaine de la place : une bobine de film couchée, d'où retombe l'eau. */
export function fontaine(ch: Chantier, x: number, z: number) {
  const s = site(ch, x, z);
  s.dur.ajoute(forme.cylindre(1.5, 1.6, 0.42, 36), PIERRE, { y: 0.21 });
  s.dur.ajoute(forme.tore(1.42, 0.13, 40), '#f3e6cc', { y: 0.43, rx: Math.PI / 2 });
  s.fin.ajoute(forme.cylindre(1.33, 1.33, 0.05, 36), '#6fd3d6', { y: 0.42 });
  s.dur.ajoute(forme.cylindre(0.2, 0.32, 0.72, 16), PIERRE, { y: 0.72 });
  s.dur.ajoute(forme.cylindre(0.72, 0.72, 0.1, 30), '#f0b63f', { y: 1.08 });
  s.dur.ajoute(forme.cylindre(0.34, 0.34, 0.2, 20), '#8a5a2a', { y: 1.22 });
  s.dur.ajoute(forme.cylindre(0.72, 0.72, 0.1, 30), '#f5c558', { y: 1.36 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    s.fin.ajoute(forme.cylindre(0.15, 0.15, 0.04, 16), '#8a5a2a', { x: Math.cos(a) * 0.43, y: 1.41, z: Math.sin(a) * 0.43 });
  }
  s.dur.ajoute(forme.sphere(0.13, 12), '#f5c558', { y: 1.46 });
}
