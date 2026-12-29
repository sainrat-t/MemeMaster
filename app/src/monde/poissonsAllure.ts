/** L'allure de chaque poisson en 3D : silhouette, regard, bouche, peau, nageoires. Les couleurs viennent de son gabarit. */
import * as THREE from 'three';
import type { Espece, Gabarit } from '../components/peche/poissons';
import { boule, forme } from '../poc/scene/village/fonte.js';
import { melange, type Allure, type Atelier, type Point } from './poisson3d';

const PI = Math.PI;
const NOIR = '#33261c';
const cloche = (t: number): number => Math.sin(Math.min(1, Math.max(0, t)) * PI);
const fonce = (c: string, t = 0.25): string => melange(c, '#1c1830', t);

const DODU: Point[] = [[0, 0.22], [0.22, 0.6], [0.55, 0.98], [0.78, 1], [1, 0.82]];
const ROND: Point[] = [[0, 0.2], [0.16, 0.6], [0.48, 1], [0.8, 0.98], [1, 0.8]];
const REQUIN: Point[] = [[0, 0.18], [0.25, 0.6], [0.58, 0.98], [0.8, 0.94], [1, 0.62]];

/** Un poisson simple. Une nouvelle espèce sans fiche prend celle-ci. */
const base = (g: Gabarit): Allure => ({
  h: Math.min(0.42, (g.h / g.l) * 0.5),
  e: 0.72,
  haut: g.corps === 'rond' ? ROND : DODU,
  bas: g.corps === 'rond' ? ROND : DODU,
  museau: 0.7,
  queue: 0.22,
  oeil: { u: 0.8, v: 0.42, r: 0.27 },
  bouche: { bas: 0.24, recul: 0.09, sourire: 0.14 },
  peindre: (p) => {
    p.fond();
    p.ecailles(fonce(g.dos));
    p.ouie(0.67, fonce(g.flanc, 0.3));
  },
  nageoires: (a) => {
    a.fourche(1, 1);
    a.aileron(0.38, 0.62, 0.6, { rayons: 2 });
    a.pectorales(0.58, 0.6, 0.6);
  },
});

/** Des petites nageoires en file, près de la queue. */
const pinnules = (a: Atelier, ton: string) => {
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) a.aileron(0.06 + i * 0.075, 0.115 + i * 0.075, 0.13, { s, ton, couche: 0.4 });
};
/** La queue d'un requin : le lobe du haut est le plus grand. */
const requin = (a: Atelier, k = 1) => {
  a.fourche(1.35 * k, 0.85 * k, 0.62);
  a.aileron(0.44, 0.68, 0.95 * k, { couche: 0.35 });
  a.aileron(0.1, 0.19, 0.24, { couche: 0.5 });
  a.aileron(0.14, 0.23, 0.22, { s: -1, couche: 0.5 });
  a.pectorales(0.6, 0.66, 1.05 * k, { dir: -2.35, ouvert: 0.62, n: 3, ecart: 0.6, forme: (t) => 0.62 + 0.5 * t });
};

const FICHES: Record<string, (g: Gabarit) => Partial<Allure>> = {
  sardine: (g) => ({
    h: 0.185, e: 0.7, oeil: { u: 0.8, v: 0.44, r: 0.36 }, bouche: { bas: 0.22, recul: 0.06, sourire: 0.12 },
    peindre: (p) => {
      p.fond(0.36, 0.7, 0.05);
      p.ecailles(g.nageoire, 0.35, 0.04, 0.66, 0.8, 34);
      for (let i = 0; i < 6; i++) p.rond(0.16 + i * 0.085, 0.4, 0.1 + i * 0.008, g.motif!.ton);
      p.ouie(0.67, g.nageoire);
    },
  }),
  gobie: (g) => ({
    // Une grosse tête, deux yeux posés dessus, des lèvres
    h: 0.24, e: 0.95, museau: 0.62, queue: 0.2,
    haut: [[0, 0.26], [0.3, 0.52], [0.62, 0.84], [0.82, 0.98], [1, 0.86]],
    bas: [[0, 0.24], [0.3, 0.56], [0.6, 0.82], [0.82, 0.9], [1, 0.8]],
    oeil: { u: 0.79, v: 0.24, r: 0.36 }, bouche: { bas: 0.16, recul: 0.13, sourire: 0.1, levres: melange(g.dos, '#E98A6A', 0.4) },
    peindre: (p) => {
      p.fond(0.38, 0.7, 0.1);
      for (const [u, v, r] of [[0.12, 0.3, 0.14], [0.24, 0.42, 0.17], [0.34, 0.2, 0.15], [0.42, 0.4, 0.2], [0.53, 0.24, 0.16], [0.6, 0.46, 0.13], [0.2, 0.12, 0.12], [0.46, 0.08, 0.14]] as const) p.rond(u, v, r, g.motif!.ton, 0.6);
    },
    nageoires: (a) => {
      a.eventail({ p: [a.X(0.03), 0], dir: PI, ouvert: 1.5, r: 1.05, n: 5 });
      a.crete(0.14, 0.42, (t) => 0.3 + 0.28 * t, 4);
      a.crete(0.47, 0.62, (t) => 0.35 + 0.35 * t, 3);
      a.pectorales(0.55, 0.62, 0.95, { ouvert: 1.6, n: 6, ecart: 0.75 });
    },
  }),
  maquereau: (g) => ({
    h: 0.19, e: 0.78, oeil: { u: 0.81, v: 0.44, r: 0.33 }, bouche: { bas: 0.2, recul: 0.1, sourire: 0.16 },
    peindre: (p) => {
      p.fond(0.42, 0.68, 0.05);
      for (let i = 0; i < 9; i++) p.bande(0.08 + i * 0.068, 0.03, g.motif!.ton, { v1: 0.44, courbe: 0.02, vague: 0.012, pointe: 0.75 });
      p.ligne(0.53, 0.022, melange(g.dos, '#FFFFFF', 0.3), 0.05, 0.66);
      p.ouie(0.69, g.nageoire);
    },
    nageoires: (a) => {
      a.fourche(1.25, 1.25, 0.72);
      pinnules(a, g.nageoire);
      a.aileron(0.52, 0.7, 0.55, { rayons: 2 });
      a.pectorales(0.6, 0.56, 0.6, { ouvert: 0.8, n: 3 });
    },
  }),
  rouget: (g) => ({
    h: 0.215, e: 0.8, museau: 0.66,
    haut: [[0, 0.22], [0.25, 0.55], [0.6, 1], [0.8, 1], [1, 0.9]],
    bas: [[0, 0.2], [0.25, 0.5], [0.6, 0.82], [0.82, 0.82], [1, 0.7]],
    oeil: { u: 0.8, v: 0.35, r: 0.31 }, bouche: { bas: 0.34, recul: 0.09, sourire: 0.12, levres: melange(g.flanc, '#FFFFFF', 0.25) },
    peindre: (p) => {
      p.fond(0.36, 0.7, 0.09);
      p.ecailles(fonce(g.dos), 0.3);
      p.ligne(0.5, 0.075, g.motif!.ton, 0.03, 0.66, 0.02);
      p.ouie(0.67, fonce(g.flanc, 0.25));
    },
    nageoires: (a) => {
      a.fourche(1.05, 1.05, 0.55);
      a.crete(0.5, 0.72, (t) => 0.3 + 0.5 * cloche(0.25 + t * 0.6), 4);
      a.aileron(0.24, 0.4, 0.42, { rayons: 1 });
      a.aileron(0.24, 0.38, 0.32, { s: -1 });
      a.pectorales(0.6, 0.62, 0.65);
      // Ses deux barbillons
      const [x, y] = [a.X(0.9), a.bord(0.9, -1, 0.9)];
      for (const s of [-1, 1]) a.fil([[x, y, s * 0.02], [x - 0.012, y - a.H * 0.35, s * 0.035], [x - 0.05, y - a.H * 0.55, s * 0.045]], 0.007, g.motif!.ton, 0.011);
    },
  }),
  daurade: (g) => ({
    // Un front haut, un bandeau d'or entre les yeux
    h: 0.29, e: 0.58, museau: 0.66,
    haut: [[0, 0.18], [0.18, 0.5], [0.52, 1], [0.78, 1.1], [1, 0.9]],
    bas: [[0, 0.18], [0.18, 0.5], [0.5, 0.85], [0.8, 0.78], [1, 0.62]],
    oeil: { u: 0.82, v: 0.39, r: 0.24 }, bouche: { bas: 0.27, recul: 0.08, sourire: 0.06, levres: '#D8B7B0' },
    peindre: (p) => {
      p.fond(0.3, 0.7, 0.12, ['#7C9CCB', '#D3E2F4', '#FFFFFF']);
      p.ecailles(g.dos, 0.45, 0.04, 0.64, 0.78, 34);
      for (let i = 0; i < 3; i++) p.ligne(0.3 + i * 0.1, 0.014, melange(g.motif!.ton, g.flanc, 0.35), 0.06, 0.62, 0.03);
      p.bande(0.9, 0.055, g.motif!.ton, { v1: 0.3, courbe: -0.02 });
      p.ouie(0.68, g.dos);
      p.rond(0.66, 0.36, 0.11, fonce(g.dos, 0.45), 0.8);
    },
    nageoires: (a) => {
      a.fourche(0.92, 0.92, 0.55);
      a.crete(0.2, 0.72, (t) => 0.16 + 0.3 * cloche(0.12 + t * 0.7), 8);
      a.aileron(0.2, 0.38, 0.24, { s: -1, rayons: 1 });
      a.pectorales(0.58, 0.6, 0.62, { ouvert: 0.75, n: 3 });
    },
  }),
  clown: (g) => ({
    h: 0.29, e: 0.66, museau: 0.6, queue: 0.21, haut: ROND, bas: ROND,
    oeil: { u: 0.83, v: 0.42, r: 0.28 }, bouche: { bas: 0.22, recul: 0.12, sourire: 0.18 },
    peindre: (p) => {
      p.fond(0.26, 0.76, 0.14);
      for (const [u, l, c] of [[0.1, 0.05, 0.01], [0.38, 0.1, 0.055], [0.66, 0.085, 0.04]]) {
        p.bande(u, l + 0.034, NOIR, { courbe: c });
        p.bande(u, l, g.motif!.ton, { courbe: c });
      }
    },
    nageoires: (a) => {
      a.eventail({ p: [a.X(0.02), 0], dir: PI, ouvert: 1.5, r: 0.82, n: 5, lisere: NOIR });
      a.crete(0.18, 0.7, (t) => 0.22 + 0.2 * Math.abs(Math.cos(t * PI * 1.25)), 7, { lisere: NOIR });
      a.crete(0.18, 0.4, (t) => 0.3 * cloche(0.2 + t * 0.6), 3, { s: -1, lisere: NOIR });
      a.pectorales(0.55, 0.6, 0.62, { ouvert: 1.6, n: 5, ecart: 0.7, lisere: NOIR });
    },
  }),
  coffre: (g) => ({
    // Un cube à pois, deux petites cornes, une bouche en bisou
    h: 0.335, e: 0.92, carre: 0.6, museau: 0.72, queue: 0.22,
    haut: [[0, 0.3], [0.1, 0.72], [0.3, 1], [0.8, 0.98], [1, 0.72]],
    bas: [[0, 0.3], [0.1, 0.72], [0.3, 0.98], [0.8, 0.94], [1, 0.66]],
    oeil: { u: 0.76, v: 0.35, r: 0.25 }, bouche: { bas: 0.2, recul: 0.015, sourire: 0.02, levres: '#F29A6B' },
    peindre: (p) => {
      p.fond(0.24, 0.78, 0.16);
      for (const [u, v, r] of [[0.12, 0.4, 0.07], [0.24, 0.24, 0.09], [0.25, 0.56, 0.1], [0.38, 0.4, 0.11], [0.4, 0.12, 0.09], [0.51, 0.24, 0.08], [0.41, 0.7, 0.08], [0.55, 0.52, 0.09], [0.6, 0.74, 0.07], [0.62, 0.1, 0.08], [0.2, 0.08, 0.07]]) p.rond(u, v, r, g.motif!.ton);
    },
    nageoires: (a) => {
      a.eventail({ p: [a.X(0.01), 0], dir: PI, ouvert: 1.2, r: 0.72, n: 4 });
      a.eventail({ p: [a.X(0.2), a.bord(0.2, 1, 0.92)], dir: 2.1, ouvert: 0.9, r: 0.36, n: 3 });
      a.eventail({ p: [a.X(0.18), a.bord(0.18, -1, 0.92)], dir: -2.1, ouvert: 0.9, r: 0.32, n: 3 });
      a.pectorales(0.5, 0.56, 0.42, { ouvert: 1.5, n: 4, ecart: 0.8 });
      for (const c of [-1, 1]) a.piquant(0.82, 0.12, 0.3, 0.09, melange(g.ventre, '#FFFFFF', 0.4), c);
    },
  }),
  rascasse: (g) => ({
    // Bougonne : sourcils bas, moue, grande crête de piquants
    h: 0.27, e: 0.82, museau: 0.66,
    haut: [[0, 0.22], [0.25, 0.55], [0.6, 1], [0.8, 0.94], [1, 0.76]],
    bas: [[0, 0.22], [0.25, 0.55], [0.58, 0.9], [0.82, 0.95], [1, 0.84]],
    oeil: { u: 0.8, v: 0.33, r: 0.26, paupiere: 0.28, sourcil: -0.35 }, bouche: { bas: 0.28, recul: 0.13, sourire: -0.16, levres: melange(g.dos, '#FFFFFF', 0.12) },
    peindre: (p) => {
      p.fond(0.36, 0.72, 0.1);
      for (const [u, l] of [[0.12, 0.06], [0.28, 0.08], [0.46, 0.09], [0.62, 0.06]]) p.bande(u, l, g.motif!.ton, { v1: 0.74, courbe: 0.03, vague: 0.014, pointe: 0.6 });
      for (let i = 0; i < 9; i++) p.rond(0.1 + ((i * 0.37) % 0.6), 0.2 + ((i * 0.23) % 0.45), 0.05, g.ventre, 0.75);
    },
    nageoires: (a) => {
      a.eventail({ p: [a.X(0.02), 0], dir: PI, ouvert: 1.35, r: 0.95, n: 5 });
      a.crete(0.2, 0.74, (t) => 0.3 + 0.55 * cloche(0.1 + t * 0.75), 8, { creux: 0.42 });
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const u = 0.2 + 0.54 * t;
        const h = 0.3 + 0.55 * cloche(0.1 + t * 0.75);
        a.formes.push(forme(boule(a.H * 0.05, 8, 6), g.ventre, [a.X(u) - 0.03 * h * a.corps.lc, a.bord(u) + h * a.H * 1.02, 0]));
      }
      a.crete(0.16, 0.34, () => 0.3, 3, { s: -1, creux: 0.5 });
      a.pectorales(0.56, 0.62, 1.05, { ouvert: 1.7, n: 7, ecart: 0.72 });
      for (const [u, v, r] of [[0.9, 0.26, 0.05], [0.72, 0.52, 0.055], [0.68, 0.44, 0.04], [0.88, 0.5, 0.04]]) a.bosse(u, v, r, melange(g.dos, '#FFFFFF', 0.18));
    },
  }),
  globe: (g) => ({
    // Gonflé à bloc
    h: 0.39, e: 0.98, museau: 0.42, queue: 0.15,
    haut: [[0, 0.24], [0.08, 0.56], [0.3, 0.96], [0.5, 1], [1, 1]],
    bas: [[0, 0.24], [0.08, 0.6], [0.3, 1.04], [0.5, 1.08], [1, 1.08]],
    oeil: { u: 0.83, v: 0.36, r: 0.25 }, bouche: { bas: 0.13, recul: 0.012, sourire: 0.02, levres: '#F2A08C' }, joues: 1.25,
    peindre: (p) => {
      p.fond(0.36, 0.56, 0.06);
      for (const [u, v, r] of [[0.16, 0.16, 0.1], [0.3, 0.3, 0.12], [0.34, 0.08, 0.1], [0.48, 0.2, 0.13], [0.62, 0.08, 0.1], [0.62, 0.32, 0.08], [0.2, 0.42, 0.08], [0.45, 0.42, 0.09]]) p.rond(u, v, r, g.motif!.ton, 0.85);
    },
    nageoires: (a) => {
      a.eventail({ p: [a.X(0.01), 0], dir: PI, ouvert: 1.3, r: 0.44, n: 4 });
      a.eventail({ p: [a.X(0.14), a.bord(0.14, 1, 0.9)], dir: 2.2, ouvert: 0.9, r: 0.3, n: 3 });
      a.pectorales(0.55, 0.52, 0.36, { ouvert: 1.6, n: 4, ecart: 0.85 });
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 6; j++) {
          const [u, v] = [0.1 + i * 0.125, 0.06 + j * 0.165 + (i % 2) * 0.08];
          if (v > 0.97 || (u > 0.68 && v > 0.2 && v < 0.62) || (Math.abs(u - 0.5) < 0.16 && Math.abs(v - 0.55) < 0.08)) continue;
          for (const c of [-1, 1]) a.piquant(u, v, 0.15, 0.036, v > 0.5 ? '#F2E3BE' : melange(g.dos, '#FFFFFF', 0.35), c);
        }
    },
  }),
  murene: (g) => ({
    h: 0.085, e: 0.92, museau: 0.86, queue: 0.03, souplesse: 1.5,
    haut: [[0, 0.3], [0.2, 0.68], [0.66, 0.92], [0.88, 1.5], [1, 1.25]],
    bas: [[0, 0.3], [0.2, 0.68], [0.66, 0.9], [0.88, 1.35], [1, 1.2]],
    axe: (u) => Math.sin(u * PI * 2.1 + 0.3) * 1.05 * (1 - u * 0.25),
    oeil: { u: 0.92, v: 0.29, r: 0.5, paupiere: 0.12 }, bouche: { bas: 0.12, recul: 0.075, sourire: 0.3, ouvre: 0.42, dents: 7 }, joues: 0.7,
    peindre: (p) => {
      p.fond(0.4, 0.74, 0.1);
      for (let i = 0; i < 17; i++) p.rond(0.04 + i * 0.049, [0.2, 0.44, 0.3][i % 3], [0.24, 0.17, 0.2][i % 3], g.motif!.ton);
    },
    nageoires: (a) => {
      a.crete(0.01, 0.78, (t) => 0.45 + 0.35 * cloche(t * 0.9 + 0.08), 18, { creux: 0.85, penche: 0 });
      a.crete(0.01, 0.4, (t) => 0.4 * (1 - t * 0.6), 9, { s: -1, creux: 0.85, penche: 0 });
    },
  }),
  espadon: (g) => ({
    h: 0.175, e: 0.74, museau: 0.74, queue: 0.24,
    haut: [[0, 0.16], [0.2, 0.45], [0.56, 0.98], [0.8, 0.95], [1, 0.7]],
    bas: [[0, 0.16], [0.2, 0.42], [0.56, 0.9], [0.8, 0.86], [1, 0.62]],
    oeil: { u: 0.81, v: 0.42, r: 0.29, sourcil: -0.12 }, bouche: { bas: 0.3, recul: 0.12, sourire: 0.18 },
    peindre: (p) => {
      p.fond(0.42, 0.66, 0.05);
      p.ligne(0.5, 0.02, '#FFFFFF', 0.04, 0.68);
      for (let i = 0; i < 6; i++) p.bande(0.14 + i * 0.095, 0.02, melange(g.dos, g.flanc, 0.45), { v1: 0.4, pointe: 0.6 });
      p.ouie(0.68, fonce(g.flanc, 0.35));
    },
    nageoires: (a) => {
      a.fourche(1.7, 1.7, 0.75);
      a.crete(0.34, 0.76, (t) => 0.4 + 1.05 * t ** 1.3, 7, { creux: 0.86, penche: 0.12 });
      a.aileron(0.18, 0.32, 0.4, { s: -1 });
      a.pectorales(0.6, 0.62, 0.95, { ouvert: 0.5, n: 2, dir: -2.4, forme: (t) => 0.7 + 0.4 * t });
      // L'épée, un peu relevée
      const x = a.X(0.96);
      const l = a.corps.L * 0.32;
      a.formes.push(forme(new THREE.ConeGeometry(a.H * 0.17, l, 14), melange(g.dos, g.flanc, 0.35), [x + l * 0.48, a.H * 0.05, 0], [0, 0, -PI / 2 + 0.04], [1, 1, 0.7]));
    },
  }),
  lune: (g) => ({
    // Un disque, deux grandes ailes, l'air à moitié endormi
    h: 0.4, e: 0.42, museau: 0.5, queue: 0.1,
    haut: [[0, 0.72], [0.2, 0.92], [0.45, 1], [0.7, 1], [1, 0.92]],
    bas: [[0, 0.72], [0.2, 0.92], [0.45, 1], [0.7, 1], [1, 0.92]],
    oeil: { u: 0.8, v: 0.42, r: 0.17, paupiere: 0.42 }, bouche: { bas: 0.1, recul: 0.03, sourire: 0.03, levres: '#E8A77C' }, joues: 1.2,
    peindre: (p) => {
      p.fond(0.3, 0.72, 0.16);
      for (const [u, v, r] of [[0.2, 0.28, 0.11], [0.36, 0.18, 0.14], [0.34, 0.44, 0.09], [0.52, 0.3, 0.1], [0.18, 0.56, 0.08], [0.44, 0.62, 0.12], [0.6, 0.16, 0.08], [0.28, 0.76, 0.07]]) {
        // Des cratères
        p.rond(u, v, r, g.motif!.ton, 0.6);
        p.rond(u + 0.008, v + 0.012, r * 0.72, melange(g.motif!.ton, g.flanc, 0.5), 0.8);
      }
    },
    nageoires: (a) => {
      const L = a.corps.L;
      const [x, h] = [a.X(0.03), a.corps.haut(0.05) * 0.9];
      const s = new THREE.Shape();
      s.moveTo(x, h);
      for (let i = 0; i < 6; i++) {
        const y = (k: number) => h * (1 - (k / 6) * 2);
        s.quadraticCurveTo(-L / 2 - L * 0.035, y(i + 0.5), -L / 2 + L * 0.03 + Math.abs(i - 2.5) * L * 0.006, y(i + 1));
      }
      s.lineTo(x, -h);
      a.plaque(s);
      for (const c of [1, -1]) a.aileron(0.12, 0.36, 0.5, { s: c, couche: 0.12, rayons: 3 });
      a.pectorales(0.56, 0.52, 0.3, { ouvert: 1.4, n: 4 });
    },
  }),
  citron: (g) => ({
    h: 0.17, e: 0.86, museau: 0.7, queue: 0.25, haut: REQUIN, bas: REQUIN, axe: (u) => 0.22 * u ** 4,
    oeil: { u: 0.83, v: 0.42, r: 0.25 }, bouche: { bas: 0.42, recul: 0.16, sourire: 0.3, dents: 9 },
    peindre: (p) => {
      p.fond(0.44, 0.62, 0.04);
      // Une peau de citron
      for (let i = 0; i < 46; i++) p.rond(0.05 + ((i * 0.6180339) % 0.72), 0.03 + ((i * 0.3819) % 0.36), 0.03, fonce(g.dos, 0.14), 0.7);
      p.ouie(0.7, fonce(g.dos, 0.3), 4);
    },
    nageoires: (a) => requin(a),
  }),
  regalec: (g) => ({
    // Un long ruban d'argent, une crinière rouge
    h: 0.072, e: 0.66, museau: 0.88, queue: 0.03, souplesse: 1.6,
    haut: [[0, 0.24], [0.3, 0.72], [0.7, 0.95], [0.9, 1.5], [1, 1.25]],
    bas: [[0, 0.24], [0.3, 0.72], [0.7, 0.95], [0.9, 1.35], [1, 1.15]],
    axe: (u) => Math.sin(u * PI * 2.6 - 0.4) * 1.25 * (1 - u * 0.3),
    oeil: { u: 0.94, v: 0.38, r: 0.55 }, bouche: { bas: 0.34, recul: 0.03, sourire: 0.12 },
    peindre: (p) => {
      p.fond(0.2, 0.8, 0.14);
      for (let i = 0; i < 24; i++) p.bande(0.05 + i * 0.034, 0.009, g.motif!.ton, { v0: 0.22, v1: 0.66, courbe: 0.006, pointe: 0.7 });
      for (let i = 0; i < 12; i++) p.rond(0.08 + i * 0.066, 0.52, 0.13, g.motif!.ton, 0.7);
    },
    nageoires: (a) => {
      a.crete(0.01, 0.9, (t) => 0.42 + 0.25 * cloche(t), 26, { creux: 0.8, penche: 0 });
      for (let i = 0; i < 5; i++) {
        const [x, y] = [a.X(0.88 + i * 0.02), a.bord(0.88 + i * 0.02, 1, 0.9)];
        const h = a.H * (2.6 - i * 0.32);
        a.fil([[x, y, 0], [x + 0.004, y + h * 0.55, 0], [x - 0.035 - (4 - i) * 0.012, y + h, 0]], 0.006, g.nageoire, 0.014);
      }
      // Ses deux longs filets, comme des rames
      for (const s of [-1, 1]) {
        const [x, y] = [a.X(0.84), a.bord(0.84, -1, 0.85)];
        a.fil([[x, y, s * 0.012], [x - 0.03, y - a.H * 1.2, s * 0.05], [x - 0.12, y - a.H * 2, s * 0.06]], 0.0055, g.nageoire, 0.017);
      }
    },
  }),
  baudroie: (g) => ({
    // Une gueule immense, des dents qui dépassent, sa petite lampe
    h: 0.35, e: 0.92, museau: 0.5, queue: 0.17,
    haut: [[0, 0.24], [0.14, 0.5], [0.42, 0.9], [0.7, 0.98], [1, 0.9]],
    bas: [[0, 0.24], [0.14, 0.56], [0.42, 1.02], [0.7, 1.14], [1, 1.1]],
    oeil: { u: 0.8, v: 0.31, r: 0.2, blanc: '#FFF3B8' }, bouche: { bas: 0.02, recul: 0.24, sourire: 0.04, ouvre: 0.3, dents: 6, dentsBas: 8 }, joues: 0.8,
    peindre: (p) => {
      p.fond(0.36, 0.78, 0.12);
      for (const [u, v, r] of [[0.14, 0.3, 0.06], [0.26, 0.18, 0.08], [0.3, 0.44, 0.07], [0.42, 0.3, 0.09], [0.46, 0.1, 0.06], [0.2, 0.58, 0.06], [0.44, 0.62, 0.07], [0.56, 0.22, 0.05]]) p.rond(u, v, r, melange(g.ventre, '#FFFFFF', 0.1), 0.45);
    },
    nageoires: (a) => {
      a.eventail({ p: [a.X(0.02), 0], dir: PI, ouvert: 1.4, r: 0.52, n: 5 });
      a.crete(0.16, 0.46, (t) => 0.14 + 0.2 * cloche(t * 0.8 + 0.1), 5, { creux: 0.5 });
      a.pectorales(0.42, 0.6, 0.42, { ouvert: 1.6, n: 5, ecart: 0.8 });
      const [x, y] = [a.X(0.62), a.bord(0.62, 1, 0.92)];
      a.fil([[x, y, 0], [x + 0.02, y + a.H * 0.42, 0], [x + a.H * 0.5, y + a.H * 0.62, 0], [a.X(1.03), y + a.H * 0.32, 0]], a.H * 0.035, melange(g.flanc, '#FFFFFF', 0.12), a.H * 0.15, '#FFE56B');
      a.halo = { p: [a.X(1.03), y + a.H * 0.32, 0], r: a.H * 0.24, ton: '#FFE56B' };
      for (const [u, v] of [[0.6, 0.2], [0.34, 0.3], [0.66, 0.48]]) a.bosse(u, v, 0.05, melange(g.flanc, '#FFFFFF', 0.15));
    },
  }),
  coelacanthe: (g) => ({
    // Un vieux de la vieille : nageoires charnues, écailles épaisses, sourire tranquille
    h: 0.25, e: 0.8, museau: 0.66, queue: 0.2,
    haut: [[0, 0.52], [0.24, 0.72], [0.55, 1], [0.8, 0.98], [1, 0.8]],
    bas: [[0, 0.52], [0.24, 0.72], [0.55, 0.98], [0.8, 0.96], [1, 0.84]],
    oeil: { u: 0.82, v: 0.38, r: 0.23, paupiere: 0.2, blanc: '#FFF6D8' }, bouche: { bas: 0.2, recul: 0.15, sourire: 0.12 },
    peindre: (p) => {
      p.fond(0.4, 0.74, 0.1);
      p.ecailles('#FFFFFF', 0.4, 0.02, 0.68, 0.84, 42);
      for (const [u, v, r] of [[0.08, 0.36, 0.12], [0.2, 0.2, 0.14], [0.24, 0.52, 0.12], [0.36, 0.34, 0.17], [0.42, 0.12, 0.12], [0.48, 0.56, 0.13], [0.55, 0.28, 0.14], [0.62, 0.48, 0.09], [0.76, 0.18, 0.09], [0.66, 0.1, 0.08]]) p.rond(u, v, r, g.motif!.ton, 0.92, 1.2);
      p.ouie(0.7, fonce(g.dos, 0.3));
    },
    nageoires: (a) => {
      // Trois lobes à la queue
      const x = a.X(0.04);
      for (const s of [1, -1]) a.eventail({ p: [x, s * a.H * 0.22], dir: PI - s * 0.72, ouvert: 1, r: 0.98, n: 5 });
      a.eventail({ p: [x, 0], dir: PI, ouvert: 0.55, r: 1.02, n: 3, ton: melange(g.nageoire, g.flanc, 0.4) });
      a.crete(0.5, 0.7, (t) => 0.4 + 0.3 * t, 5, { creux: 0.6 });
      const charnue = (u: number, s: number, dir: number, r: number) => {
        const [px, py] = [a.X(u), a.bord(u, s, 0.95)];
        a.formes.push(forme(boule(a.H * 0.2, 14, 10), g.dos, [px + Math.cos(dir) * a.H * 0.1, py + Math.sin(dir) * a.H * 0.1, 0], [0, 0, dir], [1.5, 0.85, 0.75]));
        a.eventail({ p: [px + Math.cos(dir) * a.H * 0.22, py + Math.sin(dir) * a.H * 0.22], dir, ouvert: 1.5, r, n: 5 });
      };
      charnue(0.24, 1, 2.2, 0.42);
      charnue(0.22, -1, -2.2, 0.42);
      charnue(0.46, -1, -2.1, 0.44);
      a.pectorales(0.62, 0.64, 0.75, { ouvert: 1.3, n: 5, ecart: 0.72 });
      a.bosse(0.61, 0.64, 0.15, g.dos, 0.8);
    },
  }),
  thon_or: (g) => ({
    h: 0.225, e: 0.82, museau: 0.68, queue: 0.21,
    haut: [[0, 0.12], [0.14, 0.34], [0.52, 1], [0.78, 0.98], [1, 0.74]],
    bas: [[0, 0.12], [0.14, 0.34], [0.52, 1], [0.78, 0.94], [1, 0.7]],
    oeil: { u: 0.82, v: 0.42, r: 0.24, sourcil: -0.1 }, bouche: { bas: 0.22, recul: 0.13, sourire: 0.16 },
    peindre: (p) => {
      p.fond(0.36, 0.68, 0.08);
      p.ecailles('#FFF6C8', 0.55, 0.04, 0.66, 0.74, 34);
      p.ligne(0.5, 0.05, g.motif!.ton, 0.03, 0.68, 0.02);
      // Un reflet sur le dos
      p.ligne(0.2, 0.05, '#FFF3B0', 0.24, 0.72, 0.03);
      p.ouie(0.7, g.nageoire);
    },
    nageoires: (a) => {
      a.fourche(1.35, 1.35, 0.78);
      pinnules(a, '#FFE27A');
      a.crete(0.54, 0.74, (t) => 0.25 + 0.4 * t, 4);
      a.aileron(0.36, 0.48, 0.62, { couche: 0.8, ton: '#FFC73A' });
      a.aileron(0.34, 0.46, 0.56, { s: -1, couche: 0.8, ton: '#FFC73A' });
      a.pectorales(0.62, 0.56, 0.95, { ouvert: 0.45, n: 2, dir: -2.75, forme: (t) => 0.75 + 0.35 * t });
    },
  }),
  fantome: (g) => ({
    // Un drap qui nage : la queue et les nageoires s'effilochent
    h: 0.175, e: 0.88, museau: 0.66, queue: 0.27, haut: REQUIN, bas: REQUIN, axe: (u) => 0.18 * u ** 4, souplesse: 1.25,
    oeil: { u: 0.83, v: 0.42, r: 0.29 }, bouche: { bas: 0.36, recul: 0.13, sourire: 0.26 },
    peindre: (p) => {
      p.fond(0.4, 0.66, 0.14);
      p.ligne(0.5, 0.035, g.motif!.ton, 0.04, 0.6, 0.03);
      for (const [u, v, r] of [[0.16, 0.24, 0.13], [0.3, 0.14, 0.1], [0.42, 0.27, 0.12], [0.55, 0.14, 0.09]]) p.rond(u, v, r, '#FFFFFF', 0.4);
      p.ouie(0.69, g.nageoire, 3);
    },
    nageoires: (a) => {
      const x = a.X(0.03);
      for (const [dir, r, ton] of [[2.35, 1.75, g.nageoire], [-2.45, 1.4, g.nageoire], [2.85, 1.55, g.dos], [-2.95, 1.45, g.dos]] as const) {
        // Une mèche en S, comme une flamme
        const [c, s] = [Math.cos(dir), Math.sin(dir)];
        const en = (d: number, l: number): Point => [x + (c * d - s * l) * a.H * r, (s * d + c * l) * a.H * r];
        const k = dir > 0 ? 1 : -1;
        const f = new THREE.Shape();
        f.moveTo(...en(-0.05, 0.14));
        f.bezierCurveTo(...en(0.4, 0.3), ...en(0.6, -0.05 * k), ...en(1, 0.16 * k));
        f.bezierCurveTo(...en(0.7, -0.2 * k), ...en(0.45, -0.22), ...en(-0.05, -0.14));
        a.plaque(f, ton);
      }
      a.aileron(0.42, 0.66, 0.95, { couche: 0.6 });
      a.aileron(0.12, 0.22, 0.28, { couche: 0.8 });
      a.pectorales(0.6, 0.66, 1.05, { dir: -2.45, ouvert: 0.8, n: 4, ecart: 0.6, forme: (t) => 0.6 + 0.5 * t });
    },
  }),
  megalodon: (g) => ({
    // Le roi du fond : un sourire plein de dents et une cicatrice
    h: 0.215, e: 0.92, museau: 0.62, queue: 0.23,
    haut: [[0, 0.16], [0.24, 0.52], [0.56, 0.98], [0.8, 0.98], [1, 0.76]],
    bas: [[0, 0.16], [0.24, 0.5], [0.56, 0.98], [0.8, 1.02], [1, 0.84]], axe: (u) => 0.12 * u ** 4,
    oeil: { u: 0.82, v: 0.37, r: 0.19, paupiere: 0.18, sourcil: -0.32 }, bouche: { bas: 0.2, recul: 0.2, sourire: 0.2, ouvre: 0.34, dents: 13, dentsBas: 9 }, joues: 0.9,
    peindre: (p) => {
      p.fond(0.46, 0.64, 0.04);
      for (const u of [0.14, 0.3, 0.46]) p.bande(u, 0.062, g.motif!.ton, { v1: 0.56, courbe: 0.03, pointe: 0.85 });
      p.ouie(0.63, fonce(g.dos, 0.35), 4);
      // Sa cicatrice
      p.bande(0.71, 0.012, '#F6D9CF', { v0: 0.13, v1: 0.3, courbe: 0.02 });
      for (const v of [0.17, 0.215, 0.26]) p.rond(0.721, v, 0.05, '#F6D9CF', 1, 1.6);
    },
    nageoires: (a) => requin(a, 0.95),
  }),
};

export function allureDe({ id, gabarit }: Espece): Allure {
  return { ...base(gabarit), ...FICHES[id]?.(gabarit) };
}
