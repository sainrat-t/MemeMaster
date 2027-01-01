/**
 * La façade du cinéma de départ : une vieille grange que Boby a transformée tout seul.
 * Pignon de planches, tuiles de toutes les couleurs, peinture arrêtée là où l'échelle n'allait plus.
 * Même largeur de parvis, même porte et mêmes cinq affiches que le grand cinéma (`cinema` dans `batiments.ts`).
 */
import { BOIS, BOIS_CLAIR, ampoules, fenetre, panEcailles, porte, site, type Chantier, type Site } from './batiments';
import type { Obstacle } from './chemin';
import { forme, hasard, type Couleur } from './lot';
import { tourne } from './meubles';
import { PEINTURE, VERT, pot } from './objetsCinema';
import { Affiche, enseigne } from './panneaux';

/** Ce que le village doit savoir d'une façade de cinéma, dans le repère de la façade. */
export interface Facade {
  affiches: Affiche[];
  /** Ce qui dépasse devant le mur. */
  obstacles: Obstacle[];
  /** D'où partent les faisceaux, le soir. */
  toit: number;
}

const L = 7.6;
const MUR = 3.9;
const FAITE = 5.95;
/** Débord du toit, de chaque côté. */
const DEMI = 4.05;
const PENTE = Math.atan2(FAITE - MUR, DEMI);
const PLANCHES: Couleur[] = [['#a87a52', '#c39767'], ['#b98a5c', '#d0a273'], ['#9c7048', '#b88a5e'], ['#c39767', '#dcb483']];

/** Un pot de peinture vidé, devenu pot de fleurs. La plante fait ce qu'elle peut. */
function potDeFleurs(s: Site, x: number, z: number, ton: string, fleur: string, penche: number) {
  const p = tourne(s, { x, z, s: 1.25 });
  pot(p, 0, 0, 0, ton, 3);
  p.fin.ajoute(forme.cylindre(0.15, 0.15, 0.03, 16), '#6a4632', { y: 0.325 });
  p.fin.ajoute(forme.cylindre(0.025, 0.03, 0.44, 8), '#5f8f45', { x: penche * 0.09, y: 0.52, rz: -penche * 0.4 });
  for (const [dx, dy, r] of [[0.02, 0.42, 0.11], [0.2, 0.62, 0.13], [0.06, 0.72, 0.12]]) p.dur.ajoute(forme.sphere(r, 10), ['#4c9a40', '#86cb57'], { x: penche * dx, y: dy, sy: 0.75 });
  p.dur.ajoute(forme.sphere(0.085, 10), fleur, { x: penche * 0.24, y: 0.78, z: 0.04 });
  p.fin.ajoute(forme.sphere(0.04, 8), '#ffdf86', { x: penche * 0.24, y: 0.79, z: 0.11 });
}

/** L'échelle, appuyée là où il s'est arrêté de peindre. */
function echelle(s: Site, x: number) {
  const e = s.dur.repere({ x, y: 0, z: 0.86 }).repere({ rx: -0.19 });
  for (const c of [-1, 1]) e.ajoute(forme.boite(0.08, 3.9, 0.08, 0.02, 1), BOIS_CLAIR, { x: c * 0.25, y: 1.95 });
  for (let i = 0; i < 8; i++) e.ajoute(forme.boite(0.5, 0.06, 0.06, 0.015, 1), BOIS, { y: 0.4 + i * 0.44 });
}

export function facadeDepart(ch: Chantier, x: number, z: number): Facade {
  const s = site(ch, x, z);
  const { dur, fin } = s;
  const r = hasard(77);

  // Les murs de la grange : du plâtre, et un soubassement de pierres
  dur.ajoute(forme.boite(L, MUR, 4.4, 0.1), ['#dcc59c', '#efdfbf'], { y: MUR / 2, z: -2.2 });
  for (let i = 0; i < 12; i++) dur.ajoute(forme.boite(0.6, 0.34 + (i % 3) * 0.06, 0.22, 0.1), ['#b9a98f', '#d3c4a8'], { x: -3.48 + i * 0.633, y: 0.16, z: -0.02 });
  // La peinture : des passes de rouleau, de gauche à droite, jusqu'à l'échelle
  for (let i = 0; i < 12; i++) {
    const h = 3.15 + (r() - 0.5) * 0.7 - (i > 9 ? 0.5 : 0);
    fin.ajoute(forme.boite(0.5, h, 0.03, 0.014, 1), i % 2 ? PEINTURE : '#be5253', { x: -3.55 + i * 0.492, y: 0.34 + h / 2, z: 0.012 + (i % 2) * 0.006 });
  }
  for (const [px, py, h] of [[2.19, 2.3, 0.6], [2.3, 1.7, 0.34], [2.12, 1.25, 0.5]]) fin.ajoute(forme.boite(0.06, h, 0.02, 0.01, 1), PEINTURE, { x: px, y: py, z: 0.01 });
  // Le plâtre est tombé au coin
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 4 - Math.abs(j - 2); i++)
      fin.ajoute(forme.boite(0.27, 0.13, 0.05, 0.02, 1), ['#c9805c', '#bd7350', '#d28f6a'][(i + j) % 3], { x: 3.5 - i * 0.3 - (j % 2) * 0.14, y: 1.0 + j * 0.16, z: 0.01 });
  for (const c of [-1, 1]) dur.ajoute(forme.boite(0.24, MUR, 0.24, 0.05), BOIS, { x: c * (L / 2 - 0.06), y: MUR / 2, z: 0.02 });
  // Un rondin cale le mur de gauche
  dur.ajoute(forme.cylindre(0.1, 0.12, 2.5, 12), ['#8a5a38', '#a9744a'], { x: -4.02, y: 1.2, z: -0.5, rz: -0.2 });

  // Le pignon : des planches qui ne tombent pas juste
  for (let i = 0; i < 7; i++) {
    const y = MUR + 0.13 + i * 0.27;
    const demi = DEMI * (1 - (y + 0.1 - MUR) / (FAITE - MUR));
    dur.ajoute(forme.boite(demi * 2, 0.25, 0.14, 0.03, 1), PLANCHES[(i * 3) % 4], { y, z: -0.04 + (i % 2) * 0.03, rz: (r() - 0.5) * 0.012 });
  }
  dur.ajoute(forme.boite(L + 0.3, 0.2, 0.26, 0.05), BOIS, { y: MUR, z: 0.04, rz: 0.008 });

  // Le toit : deux pans, des tuiles de récupération
  const tuiles = ['#c8643f', '#b9805a', '#d97a50', '#8d7f86', '#e08a5c', '#a5623f', '#cf6e47'];
  for (const c of [-1, 1]) panEcailles(s, { y: FAITE + 0.06, z: -2.02, ry: (c * Math.PI) / 2, l: 4.9, long: 4.55, pente: PENTE, tons: tuiles });
  for (const c of [-1, 1]) dur.repere({ y: FAITE + 0.03, z: 0.42 }).repere({ rz: -c * PENTE }).ajoute(forme.boite(4.6, 0.24, 0.14, 0.04), BOIS, { x: c * 2.26 });
  dur.ajoute(forme.cylindre(0.14, 0.14, 4.95, 12), ['#a5623f', '#cf6e47'], { y: FAITE + 0.12, z: -2.0, rx: Math.PI / 2 });
  // Là où il pleuvait : une tôle, et une bâche tenue par des planches
  const pan = (c: number) => tourne(tourne(s, { y: FAITE + 0.06, z: -2.02, ry: (c * Math.PI) / 2 }), { rx: PENTE });
  const droite = pan(1);
  droite.dur.ajoute(forme.boite(1.5, 0.05, 1.7, 0.02, 1), ['#8f98a8', '#b6bfcc'], { x: -1.0, y: 0.16, z: 2.5, ry: 0.07 });
  for (let i = 0; i < 6; i++) droite.fin.ajoute(forme.cylindre(0.04, 0.04, 1.66, 8), '#c3cad6', { x: -1.6 + i * 0.24, y: 0.19, z: 2.5 + (i - 2.5) * -0.017, rx: Math.PI / 2, rz: -0.07 });
  const gauche = pan(-1);
  gauche.dur.ajoute(forme.boite(1.7, 0.05, 1.5, 0.02, 1), ['#3f8f86', VERT], { x: 1.0, y: 0.16, z: 1.9, ry: -0.1 });
  for (const d of [-1, 1]) gauche.dur.ajoute(forme.boite(1.9, 0.06, 0.14, 0.02, 1), BOIS_CLAIR, { x: 1.0 + d * 0.06, y: 0.21, z: 1.9 + d * 0.58, ry: -0.1 + d * 0.03 });

  // L'enseigne : une planche peinte à la main, qui a lâché d'un côté
  const n = tourne(s, { y: 4.56, z: 0.2, rz: -0.06 });
  n.dur.ajoute(forme.boite(3.3, 0.78, 0.1, 0.03, 1), ['#fbeccb', '#fff6e2'], {});
  for (const c of [-1, 1]) n.fin.ajoute(forme.sphere(0.045, 8), '#8f98a8', { x: c * 1.52, y: 0.26, z: 0.06 });
  const nom = enseigne('CINÉMA', 2.9, 0.66, { fond: null, encre: '#8c2f3a', taille: 0.86 });
  nom.rotation.z = -0.06;
  s.pose(nom, 0, 4.56, 0.262);
  // Sa bobine, au sommet, taillée dans une planche
  dur.ajoute(forme.boite(0.12, 0.6, 0.1, 0.03, 1), BOIS, { y: FAITE + 0.25, z: 0.36 });
  const b = tourne(s, { x: 0.03, y: FAITE + 0.66, z: 0.42, rz: 0.2 });
  b.dur.ajoute(forme.cylindre(0.44, 0.44, 0.1, 26), ['#c99a66', '#e6c08c'], { rx: Math.PI / 2 });
  for (let i = 0; i < 5; i++) b.fin.ajoute(forme.cylindre(0.1, 0.1, 0.03, 14), '#7a4c1e', { x: Math.cos(i * 1.257) * 0.25, y: Math.sin(i * 1.257) * 0.25, z: 0.05, rx: Math.PI / 2 });
  b.fin.ajoute(forme.cylindre(0.05, 0.05, 0.03, 12), '#7a4c1e', { z: 0.05, rx: Math.PI / 2 });

  // Cinq cadres, cinq tailles de bois, aucun de niveau
  const affiches: Affiche[] = [];
  const cadres: Couleur[] = ['#e4b65b', BOIS_CLAIR, '#8cc6b9', '#e4b65b', BOIS];
  [[0.03, 0.03], [-0.045, -0.04], [0.012, 0.05], [0.05, 0], [-0.03, -0.05]].forEach(([rz, dy], i) => {
    const px = (i - 2) * 1.36;
    const py = 3.03 + dy * 0.8;
    dur.ajoute(forme.boite(1.0, 1.38, 0.08, 0.03, 1), cadres[i], { x: px, y: py, z: 0.1, rz });
    const a = new Affiche(i + 1, 0.86, 1.24);
    a.mesh.rotation.z = rz;
    s.pose(a.mesh, px, py, 0.15);
    affiches.push(a);
  });
  // La guirlande : trois ampoules ont grillé
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 19; i++) pts.push([-3.5 + i * 0.389, 4.0 - 0.13 * Math.abs(Math.sin((i * Math.PI) / 6)), 0.24]);
  ampoules(s, pts.filter((_, i) => ![4, 11, 12].includes(i)));
  for (const i of [4, 11, 12]) fin.ajoute(forme.sphere(0.06, 10), '#6d6460', { x: pts[i][0], y: pts[i][1], z: pts[i][2] });
  for (let i = 1; i < pts.length; i++) {
    const [a, q] = [pts[i - 1], pts[i]];
    fin.ajoute(forme.cylindre(0.014, 0.014, 0.41, 6), '#3f2a1e', { x: (a[0] + q[0]) / 2, y: (a[1] + q[1]) / 2 + 0.06, z: 0.22, rz: Math.atan2(q[1] - a[1], q[0] - a[0]) + Math.PI / 2 });
  }

  // L'entrée : la porte de la grange, et trois planches en guise de tapis
  porte(s, 0.02, 1.7, 2.1, { ton: ['#2f6f68', '#4fa396'], cadre: BOIS_CLAIR, double: true });
  for (let i = 0; i < 3; i++) dur.ajoute(forme.boite(1.7 - (i % 2) * 0.16, 0.06, 0.42, 0.02, 1), PLANCHES[i + 1], { x: (i - 1) * 0.05, y: 0.04, z: 1.0 + i * 0.5, ry: [0.03, -0.05, 0.02][i] });
  // Une fenêtre avec un seul volet, une autre condamnée
  fenetre(s, -2.75, 0.72, 0.04, 0.95, 1.1, { cadre: BOIS_CLAIR });
  dur.ajoute(forme.boite(0.46, 1.24, 0.07, 0.03, 1), VERT, { x: -3.47, y: 1.25, z: 0.08, rz: 0.05 });
  fenetre(s, 2.55, 0.72, 0.04, 0.95, 1.1, { cadre: BOIS });
  for (const d of [-1, 1]) dur.ajoute(forme.boite(1.45, 0.2, 0.06, 0.02, 1), PLANCHES[d + 1], { x: 2.55, y: 1.27, z: 0.17 + d * 0.03, rz: d * 0.5 });
  potDeFleurs(s, -1.55, 0.62, VERT, '#f7b3c2', -1);
  potDeFleurs(s, 1.55, 0.62, '#e8b95a', '#fff6e2', 1);
  echelle(s, 3.45);
  pot(s, 2.9, 0, 0.75, PEINTURE, 5);

  return {
    affiches,
    obstacles: [
      { type: 'rond', x: -1.55, z: 0.62, r: 0.28 },
      { type: 'rond', x: 1.55, z: 0.62, r: 0.28 },
      { type: 'boite', x0: 2.65, x1: 3.8, z0: 0, z1: 1.0 },
    ],
    toit: 4.1,
  };
}
