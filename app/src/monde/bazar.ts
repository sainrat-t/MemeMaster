/** Le bazar du bureau : cartons, scénarios, papiers froissés, pellicule déroulée. */
import type { Site } from './batiments';
import type { Obstacle } from './chemin';
import { forme, hasard, type Couleur } from './lot';
import { rangee, tourne } from './meubles';

const PAPIER = ['#fffdf4', '#fff3cf', '#fffdf4', '#e4f1ea'];
const NOTES = ['#ffe08a', '#f7b3c2', '#9fdccf', '#ffc58a'];

/** Une feuille tapée à la machine. */
export function feuille(s: Site, x: number, y: number, z: number, ry: number, ton = PAPIER[0]) {
  const f = tourne(s, { x, y, z, ry });
  f.fin.ajoute(forme.boite(0.34, 0.012, 0.46, 0.005, 1), ton, {});
  for (let i = 0; i < 4; i++) f.fin.ajoute(forme.boite(i === 3 ? 0.13 : 0.23, 0.006, 0.022, 0.002, 1), '#a99a8a', { x: i === 3 ? -0.05 : 0, y: 0.009, z: -0.13 + i * 0.085 });
}

/** Pile de scénarios, jamais bien droite. */
export function pile(s: Site, x: number, y: number, z: number, n: number, graine: number) {
  const r = hasard(graine);
  const tons = ['#e0544e', '#f2b53a', '#4aa79c', '#fff0d2', '#7f94ea', '#fff0d2'];
  for (let i = 0; i < n; i++) {
    const p = tourne(s, { x: x + (r() - 0.5) * 0.09, y: y + 0.05 + i * 0.1, z: z + (r() - 0.5) * 0.09, ry: (r() - 0.5) * 0.7 });
    p.dur.ajoute(forme.boite(0.44, 0.09, 0.56, 0.015, 1), tons[(i * 5 + graine) % tons.length], {});
    p.fin.ajoute(forme.boite(0.4, 0.06, 0.02, 0.004, 1), '#fffdf4', { z: 0.28 });
  }
  feuille(s, x, y + n * 0.1 + 0.012, z, r() * 1.2);
}

export function carton(s: Site, p: { x: number; y?: number; z: number; ry: number; s?: number }, dedans?: 'cassettes' | 'rouleaux') {
  const c = tourne(s, p);
  c.dur.ajoute(forme.boite(0.96, 0.6, 0.7, 0.03, 1), ['#b98550', '#d6a670'], { y: 0.3 });
  c.fin.ajoute(forme.boite(0.16, 0.3, 0.02, 0.005, 1), '#f0dcae', { y: 0.45, z: 0.35 });
  c.fin.ajoute(forme.boite(0.3, 0.15, 0.02, 0.005, 1), '#fffdf4', { x: 0.26, y: 0.2, z: 0.35 });
  if (!dedans) {
    c.fin.ajoute(forme.boite(0.16, 0.02, 0.7, 0.005, 1), '#f0dcae', { y: 0.605 });
    return;
  }
  // Rabats ouverts et fond sombre
  c.fin.ajoute(forme.boite(0.86, 0.02, 0.6, 0.005, 1), '#6b4630', { y: 0.6 });
  for (const k of [-1, 1]) {
    c.dur.ajoute(forme.boite(0.92, 0.03, 0.3, 0.01, 1), '#dcae7a', { y: 0.55, z: k * 0.47, rx: k * 0.6 });
    c.dur.ajoute(forme.boite(0.3, 0.03, 0.64, 0.01, 1), '#dcae7a', { x: k * 0.6, y: 0.56, rz: -k * 0.5 });
  }
  if (dedans === 'cassettes') {
    rangee(c, -0.42, 0.42, 0.54, -0.14, 3);
    rangee(c, -0.38, 0.4, 0.48, 0.14, 8);
  } else {
    [['#fff0d2', -0.26, 0.2], ['#9fdccf', -0.02, -0.12], ['#f7b3c2', 0.2, 0.1], ['#fff0d2', 0.32, -0.3]].forEach(([ton, x, rz], i) =>
      c.dur.ajoute(forme.cylindre(0.07, 0.07, 0.86, 12), ton as Couleur, { x: x as number, y: 0.86, z: (i % 2) * 0.2 - 0.1, rz: rz as number }),
    );
  }
}

/** Bobine posée à plat, et sa pellicule qui se déroule sur le sol. */
function bobineDeroulee(s: Site, x: number, z: number) {
  s.dur.ajoute(forme.cylindre(0.38, 0.38, 0.05, 26), '#9aa3b5', { x, y: 0.03, z });
  s.dur.ajoute(forme.cylindre(0.3, 0.3, 0.1, 24), '#3b2f33', { x, y: 0.09, z });
  s.dur.ajoute(forme.cylindre(0.38, 0.38, 0.04, 26), ['#aab3c4', '#c9d0dc'], { x, y: 0.16, z });
  for (let i = 0; i < 5; i++) s.fin.ajoute(forme.cylindre(0.075, 0.075, 0.02, 14), '#3b2f33', { x: x + Math.cos(i * 1.257) * 0.22, y: 0.175, z: z + Math.sin(i * 1.257) * 0.22 });
  let px = x - 0.3;
  let pz = z + 0.16;
  let a = 2.5;
  for (let i = 0; i < 30; i++) {
    a += Math.sin(i * 0.36) * 0.26;
    px += Math.cos(a) * 0.1;
    pz += Math.sin(a) * 0.1;
    const m = tourne(s, { x: px, y: 0.05 + (i % 2) * 0.002, z: pz, ry: -a });
    m.fin.ajoute(forme.boite(0.115, 0.012, 0.17, 0.003, 1), '#3b2f33', {});
    m.fin.ajoute(forme.boite(0.07, 0.006, 0.09, 0.002, 1), i % 3 ? '#e9b872' : '#f3dcae', { y: 0.008 });
  }
}

function corbeille(s: Site, x: number, z: number) {
  s.dur.ajoute(forme.cylindre(0.27, 0.2, 0.52, 18), ['#4f7f94', '#7fb0c2'], { x, y: 0.27, z });
  const r = hasard(5);
  const boule = (bx: number, by: number, bz: number) =>
    s.dur.ajoute(forme.sphere(0.1, 7), PAPIER[Math.floor(r() * 4)], { x: bx, y: by, z: bz, ry: r() * 3, rx: r() * 3, sx: 1, sy: 0.82, sz: 0.92 });
  for (const [dx, dy, dz] of [[-0.1, 0.55, 0.05], [0.1, 0.56, 0.06], [0, 0.58, -0.1], [0.01, 0.68, 0.02]]) boule(x + dx, dy, z + dz);
  for (const [dx, dz] of [[-0.45, 0.32], [-0.28, 0.72], [0.36, 0.42], [-0.8, 0.12], [0.2, 1.0]]) boule(x + dx, 0.085, z + dz);
}

/** Pot de pop-corn renversé. */
function popcorn(s: Site, x: number, z: number) {
  const p = tourne(s, { x, y: 0.2, z, ry: 0.5 });
  p.dur.ajoute(forme.cylindre(0.2, 0.15, 0.44, 16), '#fffdf4', { rz: Math.PI / 2 });
  for (let i = 0; i < 3; i++) p.fin.ajoute(forme.cylindre(0.193 - i * 0.016, 0.185 - i * 0.016, 0.06, 16), '#e0544e', { x: -0.14 + i * 0.13, rz: Math.PI / 2, s: 1.03 });
  const r = hasard(12);
  for (let i = 0; i < 16; i++) p.fin.ajoute(forme.sphere(0.05, 7), i % 3 ? '#fff6dc' : '#ffe08a', { x: -0.28 - r() * 0.62, y: -0.155 + (i < 4 ? 0.06 : 0), z: (r() - 0.5) * (i < 4 ? 0.2 : 0.7) });
}

/** Panneau de liège couvert de notes, au mur du fond. */
function liege(s: Site, x: number, y: number) {
  s.dur.ajoute(forme.boite(1.3, 0.94, 0.06, 0.03), '#8a5a38', { x, y, z: 0.04, rz: -0.03 });
  const l = tourne(s, { x, y, z: 0.075, rz: -0.03 });
  l.fin.ajoute(forme.boite(1.18, 0.82, 0.02, 0.01, 1), ['#c8965e', '#d8aa72'], {});
  const notes: [number, number, number, number, number][] = [
    [-0.4, 0.2, 0.24, 0.12, 0], [-0.08, 0.24, 0.3, -0.08, 1], [0.32, 0.17, 0.26, 0.16, 2], [-0.36, -0.18, 0.3, -0.1, 3], [0.03, -0.13, 0.24, 0.2, 0], [0.38, -0.2, 0.28, -0.14, 1],
  ];
  for (const [nx, ny, t, rz, k] of notes) {
    const n = tourne(l, { x: nx, y: ny, z: 0.02, rz });
    n.fin.ajoute(forme.boite(t, t, 0.012, 0.004, 1), NOTES[k], {});
    n.fin.ajoute(forme.boite(t * 0.6, 0.02, 0.006, 0.002, 1), '#8a6a50', { y: -0.01, z: 0.009 });
    n.fin.ajoute(forme.boite(t * 0.45, 0.02, 0.006, 0.002, 1), '#8a6a50', { x: -0.02, y: -0.06, z: 0.009 });
    n.fin.ajoute(forme.sphere(0.028, 8), '#e0544e', { y: t * 0.4, z: 0.025 });
  }
}

/** Les meubles du bureau sont poussés à gauche de la pièce : l'escalier de la cabine occupe la droite. */
export const DECALAGE = -0.9;
/** Le carton de cassettes, avant `DECALAGE` : il ouvre la Vidéothèque. */
export const CAISSE = { x: 3.5, z: 2.85 };

/** Là où Boby s'affaire (`bobyBureau.ts`). Dans le repère de la pièce : à déplacer avec les meubles, `DECALAGE` compris. */
export const COINS = {
  fouille: { x: 1.85, z: 1.8, dir: Math.PI },
  fenetre: { x: -3.5, z: 1.62, dir: Math.PI },
  /** Le dessus du gros carton, sous la fenêtre. */
  perchoir: { x: -3.48, y: 0.65, z: 0.72 },
  cartons: { x: -3.5, z: 1.68, dir: -Math.PI / 2, caisse: { x: -4.3, z: 1.6 } },
  la: { x: 1.25, z: 4.5, dir: 0, caisse: { x: 1.27, z: 5.14 } },
  balaie: { x: 0.45, z: 2.95, dir: -1.2 },
  musique: { x: 0.4, z: 3.7, dir: 0.15 },
  arrose: { x: 2.7, z: 6.1, dir: Math.PI / 2 },
  ronde: [{ x: 0.45, z: 2.95 }, { x: -0.55, z: 3.15 }, { x: -2.15, z: 3.3 }, { x: -2.2, z: 5.4 }, { x: 0, z: 5.2 }],
};

/** `d` : centre du bureau. Rien ne gêne le trajet entre la porte et l'ordinateur. */
export function bazarBureau(s: Site, d: { x: number; z: number }, obstacles: Obstacle[]) {
  liege(tourne(s, { x: 3.46, y: 3.12, s: 0.8 }), 0, 0);

  // Sous la fenêtre, puis à droite devant les classeurs
  carton(s, { x: -2.58, z: 0.68, ry: 0.06, s: 1.08 });
  carton(s, { x: -3.6, z: 0.64, ry: 0.14, s: 0.86 }, 'rouleaux');
  carton(s, { ...CAISSE, ry: -0.3, s: 1.02 }, 'cassettes');
  pile(s, -1.86, 0, 1.55, 6, 2);
  pile(s, 3.6, 0, 3.95, 4, 7);
  corbeille(s, 1.74, 2.2);
  obstacles.push(
    { type: 'boite', x0: -4.3, x1: -2.0, z0: 0, z1: 1.2 },
    // La place du carton que Boby promène
    { type: 'boite', x0: -4.3, x1: -3.0, z0: 1.2, z1: 1.95 },
    { type: 'boite', x0: 2.9, x1: 4.1, z0: 2.4, z1: 3.3 },
    // Le tiroir ouvert
    { type: 'boite', x0: 2.25, x1: 3.2, z0: 0, z1: 1.35 },
    { type: 'rond', x: -1.86, z: 1.55, r: 0.34 },
    { type: 'rond', x: 3.6, z: 3.95, r: 0.34 },
    { type: 'rond', x: 1.74, z: 2.2, r: 0.28 },
  );

  // Tiroir du haut resté ouvert, papiers qui dépassent
  s.dur.ajoute(forme.boite(0.64, 0.4, 0.5, 0.03, 1), '#6fb0a2', { x: 2.75, y: 1.4, z: 1.02 });
  s.dur.ajoute(forme.boite(0.68, 0.47, 0.06, 0.03), '#8cc6b9', { x: 2.75, y: 1.42, z: 1.28 });
  s.fin.ajoute(forme.boite(0.24, 0.05, 0.05, 0.02, 1), '#f0c05c', { x: 2.75, y: 1.48, z: 1.33 });
  for (let i = 0; i < 5; i++) s.fin.ajoute(forme.boite(0.44, 0.4, 0.015, 0.005, 1), PAPIER[i % 4], { x: 2.7 + (i % 3) * 0.05, y: 1.54 + (i % 2) * 0.07, z: 0.88 + i * 0.08, rz: (i % 3) * 0.16 - 0.14 });

  // Sur le bureau
  const y = 0.94;
  pile(s, d.x - 1.02, y, d.z - 0.12, 3, 4);
  s.dur.ajoute(forme.cylindre(0.09, 0.08, 0.18, 14), ['#4f7f94', '#7fb0c2'], { x: d.x - 1.5, y: y + 0.09, z: d.z + 0.36 });
  s.dur.ajoute(forme.cylindre(0.09, 0.08, 0.18, 14), ['#d9a441', '#f0c05c'], { x: d.x + 1.42, y: y + 0.09, z: d.z + 0.48 });
  feuille(s, d.x - 0.92, y + 0.012, d.z + 0.44, 0.5, PAPIER[1]);
  // Notes collées sur l'écran
  [[-0.66, 1.3, 0.1], [0.66, 1.18, -0.14], [0.67, 0.98, 0.1]].forEach(([nx, ny, rz], i) =>
    s.fin.ajoute(forme.boite(0.17, 0.17, 0.012, 0.004, 1), NOTES[i], { x: d.x + nx, y: y + ny, z: d.z + 0.235, rz }),
  );

  // Par terre
  bobineDeroulee(s, 2.35, 4.2);
  popcorn(s, 1.6, 5.6);
  const sol: [number, number, number][] = [
    [-1.75, 2.45, 0.5], [-1.45, 2.7, -0.4], [0.95, 2.4, 0.9], [1.95, 3.15, -0.3], [-0.55, 3.75, 1.1], [0.95, 4.75, -0.6], [2.95, 5.05, 0.3], [-1.75, 5.75, 0.8], [-2.0, 5.95, -0.2], [2.75, 3.6, 1.4],
  ];
  sol.forEach(([x, z, ry], i) => feuille(s, x, 0.05 + (i % 2) * 0.008, z, ry, PAPIER[i % 4]));
}
