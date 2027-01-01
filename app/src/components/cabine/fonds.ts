/**
 * Le coin de cabine de chaque machine. C'est tout ce que le choix de la machine change : les murs, les objets, la lumière.
 * Rien ici ne touche au rythme, à la notation ni aux Bobines.
 */
import { BOIS, BOIS_CLAIR, ampoules, type Site } from '../../monde/batiments';
import { carton, pile } from '../../monde/bazar';
import { briques } from '../../monde/cabineProjection';
import { forme, hasard } from '../../monde/lot';
import { CASSETTES, etagere, plante, rangee, tourne } from '../../monde/meubles';
import { papierPeint, toile } from '../../monde/piece';
import type { Machine } from './machines';

const LAITON = '#d9a441';
const CREME = '#fff6e2';
const NOIR = '#33292f';

export interface Fond {
  mur: () => ReturnType<typeof toile>;
  sol: string[];
  boiserie: [string, string];
  /** Teinte de la lumière, et sa force. */
  lumiere: string;
  force: number;
  /** Halo des lampes, sur le mur. */
  halo: string;
  meubler: (s: Site) => void;
}

const planche = (s: Site, x: number, y: number, l: number) => {
  s.dur.ajoute(forme.boite(l, 0.08, 0.4, 0.03), BOIS_CLAIR, { x, y, z: 0.22 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.06, 0.2, 0.28, 0.02, 1), BOIS, { x: x + c * (l / 2 - 0.16), y: y - 0.12, z: 0.16 });
};

const cadre = (s: Site, x: number, y: number, l: number, h: number, ton: string, fond: string, dessin: (c: Site) => void, rz = 0) => {
  const c = tourne(s, { x, y, z: 0.05, rz });
  c.dur.ajoute(forme.boite(l + 0.14, h + 0.14, 0.08, 0.03), ton);
  c.fin.ajoute(forme.boite(l, h, 0.02, 0.01, 1), fond, { z: 0.045 });
  dessin(c);
};

/** Une petite tête d'animal, en relief, pour les cadres. */
const portrait = (c: Site, ton: string, oreille: 'ronde' | 'pointue' | 'longue') => {
  c.fin.ajoute(forme.sphere(0.15, 16), ton, { y: -0.03, z: 0.055, sz: 0.12 });
  c.fin.ajoute(forme.boite(0.3, 0.16, 0.02, 0.06), '#4b6b8c', { y: -0.24, z: 0.052 });
  for (const k of [-1, 1]) {
    const [sx, sy, y] = oreille === 'ronde' ? [1, 1, 0.11] : oreille === 'longue' ? [0.7, 2.4, 0.2] : [0.8, 1.5, 0.13];
    c.fin.ajoute(forme.sphere(0.06, 10), ton, { x: k * 0.1, y, z: 0.053, sx, sy, sz: 0.2, rz: -k * 0.2 });
    c.fin.ajoute(forme.sphere(0.018, 8), NOIR, { x: k * 0.055, y: -0.01, z: 0.075, sz: 0.4 });
  }
  c.fin.ajoute(forme.sphere(0.022, 8), NOIR, { y: -0.07, z: 0.078, sz: 0.4 });
};

/** Un pot suspendu, dont les feuilles retombent. */
const suspendu = (s: Site, x: number, y: number, k = 1) => {
  s.dur.ajoute(forme.cylindre(0.012, 0.012, 6.6 - y, 5), NOIR, { x, y: (6.6 + y) / 2, z: 0.75 });
  const p = tourne(s, { x, y, z: 0.75, s: k });
  p.dur.ajoute(forme.cylindre(0.3, 0.2, 0.32, 18), ['#e08f9d', '#f3bfc6']);
  p.dur.ajoute(forme.cylindre(0.33, 0.33, 0.08, 18), CREME, { y: 0.16 });
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const l = 0.14 + (i % 4) * 0.13;
    p.dur.ajoute(forme.sphere(0.12, 9), i % 3 ? ['#3f8f4a', '#79c65c'] : ['#4fa396', '#8fd2b4'], { x: Math.sin(a) * 0.32, y: 0.16 - l, z: Math.cos(a) * 0.32, sx: 0.7, sy: 1.5, sz: 0.4, ry: a });
  }
};

const fleur = (s: Site, x: number, y: number, z: number, ton: string) => {
  for (let i = 0; i < 5; i++) s.fin.ajoute(forme.sphere(0.055, 8), ton, { x: x + Math.sin(i * 1.257) * 0.07, y: y + Math.cos(i * 1.257) * 0.07, z, sz: 0.5 });
  s.fin.ajoute(forme.sphere(0.04, 8), '#ffe27a', { x, y, z: z + 0.03 });
};

const ballon = (s: Site, x: number, y: number, z: number, ton: [string, string]) => {
  s.dur.ajoute(forme.sphere(0.34, 20), ton, { x, y, z, sy: 1.16 });
  s.fin.ajoute(forme.sphere(0.07, 10), '#ffffff', { x: x - 0.12, y: y + 0.15, z: z + 0.27, sy: 1.5, sz: 0.4, rz: -0.5 });
  s.dur.ajoute(forme.cylindre(0.012, 0.012, 1.5, 5), CREME, { x, y: y - 1.14, z });
};

export const FONDS: Record<Machine, Fond> = {
  // La Doyenne : le coin des souvenirs, papier peint passé et étagères pleines depuis toujours
  1: {
    mur: () => papierPeint('#c99a68', '#c0905e', '#a87848', 5, 2.6),
    sol: ['#7d5436', '#744c30', '#875d3d', '#6e472c'],
    boiserie: ['#5a3826', '#7a4f35'],
    lumiere: '#ffe2b4',
    force: 0.82,
    halo: '#e09a4a',
    meubler: (s) => {
      for (const c of [-1, 1]) {
        for (const y of [2.5, 3.5, 4.5]) {
          planche(s, c * 3.1, y, 1.9);
          rangee(s, c * 3.1 - 0.8, c * 3.1 + 0.8, y + 0.04, 0.24, Math.round(y * 3 + c), 0.17, ['#a93b45', '#8a6a48', '#c9a86a', '#4b6b8c', '#6f7c50', '#7a4a5c']);
        }
        carton(s, { x: c * 3.3, z: 0.7, ry: c * 0.2 }, 'cassettes');
      }
      cadre(s, -1.15, 5.4, 0.62, 0.7, LAITON, '#e9d6ab', (c) => portrait(c, '#6e727d', 'ronde'), 0.05);
      cadre(s, 0, 5.5, 0.62, 0.7, '#5a3826', '#c3d2c0', (c) => portrait(c, '#c0683f', 'pointue'));
      cadre(s, 1.15, 5.4, 0.62, 0.7, LAITON, '#d9c0c0', (c) => portrait(c, '#efe2cf', 'longue'), -0.05);
      pile(s, 2.5, 0, 0.8, 7, 3);
      pile(s, -2.5, 0, 0.8, 5, 8);
    },
  },
  // La Coquette : un jardin d'intérieur, des napperons et des fleurs
  2: {
    mur: () =>
      toile(256, 256, (c) => {
        c.fillStyle = '#8fb6d3';
        c.fillRect(0, 0, 256, 256);
        for (const [x, y, t] of [[64, 60, '#fff6e2'], [192, 188, '#f3bfc6']] as const) {
          c.fillStyle = '#6f9c86';
          for (const k of [-1, 1]) {
            c.beginPath();
            c.ellipse(x + k * 25, y + 26, 17, 7, k * 0.6, 0, 7);
            c.fill();
          }
          c.fillStyle = t;
          for (let i = 0; i < 5; i++) {
            c.beginPath();
            c.arc(x + Math.sin(i * 1.257) * 17, y + Math.cos(i * 1.257) * 17, 13, 0, 7);
            c.fill();
          }
          c.fillStyle = '#f2b53a';
          c.beginPath();
          c.arc(x, y, 9, 0, 7);
          c.fill();
        }
        c.fillStyle = 'rgba(255,246,226,.55)';
        for (const [x, y] of [[192, 60], [64, 188]]) {
          c.beginPath();
          c.arc(x, y, 5, 0, 7);
          c.fill();
        }
      }, 9, 4.6),
    sol: ['#c49a6c', '#bd9264', '#cba377', '#b58a5d'],
    boiserie: ['#e6dcc6', '#fff8ea'],
    lumiere: '#fffaf0',
    force: 0.98,
    halo: '#fff0c4',
    meubler: (s) => {
      suspendu(s, -2.75, 4.5, 1.15);
      suspendu(s, 2.85, 4.15, 1.05);
      suspendu(s, 0, 5.75, 0.9);
      for (const c of [-1, 1]) {
        plante(s, c * 3.0, 0.8, 1.7);
        plante(s, c * 3.9, 1.3, 1.25);
        planche(s, c * 3.2, 2.5, 1.7);
        // Le napperon qui dépasse, puis les pots de fleurs
        for (let i = 0; i < 7; i++) s.fin.ajoute(forme.cylindre(0.13, 0.13, 0.015, 14), CREME, { x: c * 3.2 - 0.6 + i * 0.2, y: 2.5, z: 0.43, rx: Math.PI / 2 });
        [-0.5, 0, 0.5].forEach((d, i) => {
          const x = c * 3.2 + d;
          s.dur.ajoute(forme.cylindre(0.13, 0.1, 0.22, 14), i % 2 ? ['#e8b95a', '#f6d590'] : ['#456d98', '#6d97c0'], { x, y: 2.66, z: 0.24 });
          s.dur.ajoute(forme.cylindre(0.015, 0.015, 0.32, 6), '#4f8f45', { x, y: 2.9, z: 0.24 });
          fleur(s, x, 3.08, 0.26, ['#e2534b', '#fff6e2', '#e58fb0'][(i + (c > 0 ? 1 : 0)) % 3]);
        });
      }
    },
  },
  // La Favorite : une loge de théâtre, velours et ampoules
  3: {
    mur: () =>
      toile(256, 256, (c) => {
        c.fillStyle = '#54407a';
        c.fillRect(0, 0, 256, 256);
        c.strokeStyle = '#6b5595';
        c.lineWidth = 5;
        for (const [x, y] of [[128, 128], [0, 0], [256, 0], [0, 256], [256, 256]]) {
          c.beginPath();
          c.moveTo(x, y - 116);
          c.lineTo(x + 116, y);
          c.lineTo(x, y + 116);
          c.lineTo(x - 116, y);
          c.closePath();
          c.stroke();
          c.fillStyle = '#d9a441';
          c.beginPath();
          for (let i = 0; i < 10; i++) {
            const [a, r] = [(i * Math.PI) / 5, i % 2 ? 9 : 21];
            c.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r);
          }
          c.fill();
        }
      }, 9, 4.6),
    sol: ['#6a3b34', '#60342e', '#74423a', '#592f29'],
    boiserie: ['#4a2a3c', '#6b3f56'],
    lumiere: '#ffe6d2',
    force: 0.84,
    halo: '#ffb765',
    meubler: (s) => {
      // Deux rideaux de velours, retenus par une embrasse
      for (const c of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          s.dur.ajoute(forme.cylindre(0.19, 0.15, 2.9, 12), i % 2 ? ['#8c2f3a', '#a63a48'] : ['#a63a48', '#c9505a'], { x: c * (2.35 + i * 0.29), y: 4.6, z: 0.3 });
          s.dur.ajoute(forme.cylindre(0.13, 0.2, 2.9, 12), i % 2 ? ['#8c2f3a', '#a63a48'] : ['#a63a48', '#c9505a'], { x: c * (2.62 + i * 0.23), y: 1.75, z: 0.3 });
        }
        s.dur.ajoute(forme.boite(1.5, 0.16, 0.42, 0.06), LAITON, { x: c * 3.2, y: 3.17, z: 0.32 });
        s.dur.ajoute(forme.sphere(0.13, 12), LAITON, { x: c * 2.5, y: 2.98, z: 0.5, sy: 1.5 });
        s.dur.ajoute(forme.cylindre(0.16, 0.2, 0.9, 16), LAITON, { x: c * 3.0, y: 0.45, z: 1.0 });
        s.dur.ajoute(forme.sphere(0.2, 16), ['#a63a48', '#c9505a'], { x: c * 3.0, y: 1.0, z: 1.0, sy: 0.8 });
      }
      for (let i = 0; i < 9; i++) s.dur.ajoute(forme.sphere(0.62, 16), i % 2 ? ['#8c2f3a', '#a63a48'] : ['#a63a48', '#c9505a'], { x: (i - 4) * 1.02, y: 6.15, z: 0.3, sy: 0.78, sz: 0.42 });
      s.dur.ajoute(forme.boite(9.4, 0.14, 0.4, 0.05), LAITON, { y: 6.55, z: 0.36 });
      // Les ampoules autour du hublot
      const pts: [number, number, number][] = [];
      for (let i = 0; i < 9; i++) for (const y of [2.42, 4.68]) pts.push([(i - 4) * 0.44, y, 0.24]);
      for (let i = 1; i < 5; i++) for (const c of [-1, 1]) pts.push([c * 1.76, 2.42 + i * 0.452, 0.24]);
      ampoules(s, pts, 0.075);
    },
  },
  // La Capricieuse : l'atelier, où Émile finit toujours par rouvrir le capot
  4: {
    mur: () => briques(4.4, 2.2, '#8a4f56', ['#b9757c', '#b06c74', '#bf7e84', '#a9656d', '#b47178'], '#cf969a'),
    sol: ['#8d8890', '#85808a', '#969199', '#7d7882'],
    boiserie: ['#4d5560', '#6f7986'],
    lumiere: '#fff0dc',
    force: 0.88,
    halo: '#ffc27a',
    meubler: (s) => {
      // Un panneau d'outils de chaque côté
      for (const c of [-1, 1]) {
        const p = tourne(s, { x: c * 3.05, y: 3.45, z: 0.06 });
        p.dur.ajoute(forme.boite(1.9, 2.0, 0.08, 0.03), ['#c9a070', '#d9b384']);
        for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) p.fin.ajoute(forme.cylindre(0.018, 0.018, 0.02, 6), '#8a6238', { x: -0.78 + i * 0.26, y: -0.78 + j * 0.26, z: 0.045, rx: Math.PI / 2 });
        const METAL: [string, string] = ['#8a93a6', '#c3cad6'];
        // Tournevis, clé, marteau
        ['#e2534b', '#f2b53a', '#4b6b8c'].forEach((t, i) => {
          p.dur.ajoute(forme.cylindre(0.055, 0.045, 0.3, 10), t, { x: -0.68 + i * 0.24, y: 0.6, z: 0.12 });
          p.dur.ajoute(forme.cylindre(0.02, 0.02, 0.4, 8), METAL, { x: -0.68 + i * 0.24, y: 0.27, z: 0.12 });
        });
        p.dur.ajoute(forme.boite(0.1, 0.78, 0.06, 0.03), METAL, { x: 0.22, y: 0.36, z: 0.12, rz: 0.12 });
        p.dur.ajoute(forme.tore(0.11, 0.045, 14, 4.6), METAL, { x: 0.17, y: 0.8, z: 0.12, rz: 2.5 });
        p.dur.ajoute(forme.cylindre(0.045, 0.04, 0.72, 10), BOIS_CLAIR, { x: 0.66, y: 0.24, z: 0.12 });
        p.dur.ajoute(forme.boite(0.42, 0.17, 0.15, 0.04), METAL, { x: 0.66, y: 0.62, z: 0.14 });
        // Rouleaux de câble
        [[-0.55, '#e88a4a'], [0.05, '#4fa396'], [0.62, '#7f94ea']].forEach(([x, t]) => {
          for (const r of [0.17, 0.21]) p.dur.ajoute(forme.tore(r, 0.03, 20), t as string, { x: x as number, y: -0.6, z: 0.1 + r * 0.2 });
        });
        // Une bande de chantier au pied du mur
        for (let i = 0; i < 9; i++) s.fin.ajoute(forme.boite(0.24, 0.16, 0.02, 0.01, 1), i % 2 ? '#2b2226' : '#f2b53a', { x: c * (1.95 + i * 0.24), y: 1.34, z: 0.13 });
      }
      carton(s, { x: 3.3, z: 0.75, ry: -0.25 }, 'rouleaux');
      carton(s, { x: -3.35, z: 0.75, ry: 0.2 });
      const al = hasard(12);
      for (let i = 0; i < 12; i++) s.fin.ajoute(forme.cylindre(0.05, 0.05, 0.02, 6), i % 2 ? '#c3cad6' : LAITON, { x: (al() - 0.5) * 6, y: 0.012, z: 3.6 + al() * 1.4 });
      for (const [x, t] of [[-0.9, '#e88a4a'], [0.7, '#4fa396'], [1.0, '#7f94ea']] as const) s.dur.ajoute(forme.tore(0.9, 0.028, 22, Math.PI), t, { x, y: 6.1, z: 0.3, rz: Math.PI, sx: 1.7 });
    },
  },
  // La Nouvelle : on fête encore son arrivée
  5: {
    mur: () =>
      toile(256, 256, (c) => {
        c.fillStyle = '#f6d58c';
        c.fillRect(0, 0, 256, 256);
        [[40, 40, '#fff6dd'], [168, 40, '#eebf66'], [104, 104, '#fff6dd'], [232, 104, '#e98f6e'], [40, 168, '#eebf66'], [168, 168, '#fff6dd'], [104, 232, '#e98f6e'], [232, 232, '#fff6dd']].forEach(([x, y, t]) => {
          c.fillStyle = t as string;
          c.beginPath();
          c.arc(x as number, y as number, 15, 0, 7);
          c.fill();
        });
      }, 8, 4),
    sol: ['#d6b27c', '#cfa971', '#ddbb88', '#c8a168'],
    boiserie: ['#fff4dc', '#fffdf4'],
    lumiere: '#fff8ea',
    force: 0.98,
    halo: '#fff2b8',
    meubler: (s) => {
      // Des fanions, deux festons
      const tons = ['#e2534b', '#4fa396', '#7f94ea', '#e58fb0', '#f2b53a'];
      for (let i = 0; i < 22; i++) {
        const u = (i % 11) / 10;
        const x = -4.4 + (i / 21) * 8.8;
        const y = 5.95 - Math.sin(u * Math.PI) * 0.5;
        s.dur.ajoute(forme.pignon(0.34, 0.36, 0.03), tons[i % 5], { x, y, z: 0.32, rz: Math.PI });
        s.fin.ajoute(forme.boite(0.42, 0.03, 0.03, 0.01, 1), CREME, { x, y: y + 0.01, z: 0.32, rz: Math.cos(u * Math.PI) * -0.33 });
      }
      ballon(s, -2.6, 4.3, 0.7, ['#d2433f', '#ee7a70']);
      ballon(s, -3.25, 3.75, 0.9, ['#4fa396', '#8fd2b4']);
      ballon(s, 2.7, 4.05, 0.7, ['#6f82dd', '#a5b3f4']);
      ballon(s, 3.35, 4.55, 0.85, ['#d9709a', '#f4a9c4']);
      // Les cadeaux, encore emballés
      const cadeau = (x: number, z: number, l: number, h: number, t: [string, string], r: string, ry: number, y = 0) => {
        const g = tourne(s, { x, y, z, ry });
        g.dur.ajoute(forme.boite(l, h, l, 0.03), t, { y: h / 2 });
        g.fin.ajoute(forme.boite(0.14, h + 0.02, l + 0.02, 0.01, 1), r, { y: h / 2 });
        g.fin.ajoute(forme.boite(l + 0.02, h + 0.02, 0.14, 0.01, 1), r, { y: h / 2 });
        for (const c of [-1, 1]) g.dur.ajoute(forme.tore(0.11, 0.04, 14), r, { x: c * 0.13, y: h + 0.07, rz: c * 0.4, sy: 0.75 });
      };
      cadeau(-3.1, 0.95, 0.95, 0.85, ['#4fa396', '#7cc4b2'], CREME, 0.2);
      cadeau(-3.05, 0.95, 0.6, 0.5, ['#e2534b', '#f07d72'], '#ffe27a', -0.2, 0.92);
      cadeau(-2.3, 0.65, 0.55, 0.45, ['#7f94ea', '#a5b3f4'], CREME, -0.3);
      const al = hasard(6);
      for (let i = 0; i < 46; i++) s.fin.ajoute(forme.boite(0.1, 0.006, 0.05, 0.003, 1), tons[i % 5], { x: (al() - 0.5) * 7.4, y: 0.01, z: 2.4 + al() * 2.8, ry: al() * 3 });
      etagere(s, 3.7, 1.2, 1.6, 3, 7);
      rangee(s, 3.2, 4.2, 1.85, 0.3, 3, 0.17, CASSETTES);
    },
  },
};
