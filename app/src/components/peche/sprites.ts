/** Dessins en pixels du mini-jeu : poissons, ver, coraux, fonds. Tout est peint en code, une seule fois. */
import type { Espece } from './poissons';
import { peindrePoisson } from './poissonsPixels';
import { N, PAR_NIVEAU, niveauDe, tirage, type Etage } from './partie';

/** Côté d'une case, en pixels du jeu. */
export const C = 16;
export const TAILLE = N * C;
export const ENCRE = '#1B1430';

type Ctx = CanvasRenderingContext2D;
export function toile(l: number, h: number): [HTMLCanvasElement, Ctx] {
  const cv = document.createElement('canvas');
  cv.width = l;
  cv.height = h;
  return [cv, cv.getContext('2d')!];
}
const px = (x: Ctx, c: string, a: number, b: number, l = 1, h = 1) => {
  x.fillStyle = c;
  x.fillRect(Math.round(a), Math.round(b), l, h);
};
/** Disque sans lissage. */
export function disque(x: Ctx, c: string, a: number, b: number, r: number): void {
  x.fillStyle = c;
  const [ca, cb] = [Math.round(a), Math.round(b)];
  for (let j = -Math.ceil(r); j <= r; j++) {
    const l = Math.floor(Math.sqrt(Math.max(0, r * r - j * j)));
    if (Math.abs(j) <= r) x.fillRect(ca - l, cb + j, l * 2 + 1, 1);
  }
}

/** Entoure de noir tout ce qui est peint. */
function cerner(cv: HTMLCanvasElement, ton: string): HTMLCanvasElement {
  const [out, o] = toile(cv.width, cv.height);
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) o.drawImage(cv, a, b);
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = ton;
  o.fillRect(0, 0, cv.width, cv.height);
  o.globalCompositeOperation = 'source-over';
  o.drawImage(cv, 0, 0);
  return out;
}

// ---------------------------------------------------------------- poissons
export interface SpritePoisson {
  /** Deux images : la queue bat. */
  images: HTMLCanvasElement[];
  /** Un exceptionnel est cerné de lumière : les deux mêmes images, avec leur halo. */
  halo?: HTMLCanvasElement[];
  /** Où est l'œil, pour le faire briller dans le noir. */
  oeil: [number, number];
  /** Le corps, sans ses nageoires. */
  l: number;
  h: number;
}

const poissons = new Map<string, SpritePoisson>();
export function spritePoisson(e: Espece): SpritePoisson {
  let s = poissons.get(e.id);
  if (!s) {
    const [a, b] = [peindrePoisson(e, 0), peindrePoisson(e, 1)];
    const images = [a, b].map((d) => cerner(d.image, ENCRE));
    if (e.gabarit.extra === 'lanterne') for (const cv of images) lanterne(cv, a.oeil);
    const halo = e.aura ? images.map((cv) => cerner(cerner(cerner(cv, '#FFFFFF'), e.aura!), e.aura!)) : undefined;
    s = { images, halo, oeil: a.oeil, l: a.l, h: a.h };
    poissons.set(e.id, s);
  }
  return s;
}

/** La petite lampe de la baudroie, au bout de sa tige : sans contour, elle éclaire. */
function lanterne(cv: HTMLCanvasElement, [a, b]: [number, number]): void {
  const o = cv.getContext('2d')!;
  for (const [x, y, l, h] of [[-1, -7, 1, 5], [0, -8, 2, 1], [2, -9, 5, 1], [7, -8, 2, 1], [9, -7, 1, 2]]) px(o, '#C9A5D6', a + x, b + y, l, h);
  disque(o, '#FFE56B', a + 9, b - 3, 2.2);
  px(o, '#FFFFFF', a + 8, b - 4);
}

// ---------------------------------------------------------------- étages
interface Palette {
  eau: [string, string, string];
  roche: [string, string, string];
  /** Un ton foncé et un ton vif par forme de corail. */
  coraux: [string, string, string][];
}
/** Une par rareté, de l'eau claire du ponton au noir des grands fonds. */
export const PALETTES: Palette[] = [
  { eau: ['#7FD8E8', '#5CC4DE', '#48B0D4'], roche: ['#C9A46B', '#E8CB8E', '#9C7A4C'], coraux: [['#C7385A', '#F2647E', '#FFC2C8'], ['#D9652B', '#FF9448', '#FFD79A'], ['#B8408F', '#E86FBE', '#FFC4EA']] },
  { eau: ['#4FB6D9', '#3A9ECB', '#2D89BC'], roche: ['#A98C62', '#CDB07C', '#7C6442'], coraux: [['#C7385A', '#F2647E', '#FFC2C8'], ['#D98A1F', '#FFB938', '#FFE9A6'], ['#8A3FB0', '#BC6FE0', '#E8C2FA']] },
  { eau: ['#3590C6', '#2877B2', '#20659E'], roche: ['#7E7A78', '#A5A09A', '#57534F'], coraux: [['#D9502E', '#FF7F50', '#FFC9A8'], ['#C2357A', '#F05FA2', '#FFBCDC'], ['#D98A1F', '#FFB938', '#FFE9A6']] },
  { eau: ['#2A6AA8', '#205690', '#1A487C'], roche: ['#5C6484', '#8088A8', '#3E4562'], coraux: [['#B02E6E', '#E85A9C', '#FFB6D6'], ['#C7482E', '#F5774F', '#FFC4A6'], ['#7A3BC2', '#A86CF0', '#DCC2FF']] },
  { eau: ['#22487E', '#1A3A69', '#152F58'], roche: ['#454C70', '#666E94', '#2D334E'], coraux: [['#A62B66', '#E0508F', '#FFAACB'], ['#6E35B5', '#9C62E8', '#D6BAFF'], ['#1F9A8C', '#3FCDB8', '#B8FFF0']] },
  { eau: ['#1B2F5E', '#15254C', '#111D3E'], roche: ['#34385C', '#51567E', '#20233E'], coraux: [['#8E2A8A', '#CC4FC4', '#FFB4F8'], ['#1C8CA0', '#38C4D8', '#B4F6FF'], ['#C2356A', '#F05C90', '#FFB8D0']] },
  { eau: ['#171C42', '#121636', '#0E112B'], roche: ['#2A2A4C', '#45456E', '#191932'], coraux: [['#C2356A', '#FF5C90', '#FFC0D4'], ['#1F9AA8', '#38DCE8', '#C0FCFF'], ['#C28A1F', '#FFC438', '#FFF0B0']] },
];

/** Le second étage d'une rareté est à mi-chemin de la suivante. */
function palette(n: number): Palette {
  const k = Math.min(PALETTES.length - 1, niveauDe(n));
  const [a, b] = [PALETTES[k], PALETTES[Math.min(PALETTES.length - 1, k + 1)]];
  if (n % PAR_NIVEAU === 0) return a;
  const milieu = (c: string, d: string) => `#${[1, 3, 5].map((i) => Math.round((parseInt(c.slice(i, i + 2), 16) + parseInt(d.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`;
  const trois = (c: [string, string, string], d: [string, string, string]) => c.map((v, i) => milieu(v, d[i])) as [string, string, string];
  return { eau: trois(a.eau, b.eau), roche: trois(a.roche, b.roche), coraux: a.coraux };
}

function corail(x: Ctx, forme: number, a: number, b: number, tons: [string, string, string], r: () => number): void {
  const [fonce, vif, clair] = tons;
  const [cv, o] = toile(C + 6, C + 6);
  const m = (C + 6) / 2;
  if (forme === 1) {
    // Branches
    for (const [dx, h] of [[-5, 9], [0, 14], [5, 11]]) {
      const k = Math.round(h + r() * 3);
      px(o, vif, m + dx - 1, m + 7 - k, 3, k);
      px(o, vif, m + dx + (dx > 0 ? 2 : -3), m + 8 - k + 2, 2, 4);
      px(o, clair, m + dx - 1, m + 7 - k, 3, 2);
      px(o, fonce, m + dx + 1, m + 9 - k, 1, k - 3);
    }
    px(o, fonce, m - 6, m + 5, 13, 3);
  } else if (forme === 2) {
    // Boule plissée
    disque(o, fonce, m, m, 8);
    disque(o, vif, m - 1, m - 1, 7);
    for (let i = -5; i <= 4; i += 3) for (let j = -5; j <= 4; j++) px(o, (j + i) % 5 ? fonce : vif, m + i + (j % 4 > 1 ? 1 : 0), m + j, 1, 1);
    px(o, clair, m - 5, m - 5, 4, 2);
  } else {
    // Tubes
    for (const [dx, dy, l] of [[-5, 0, 5], [1, -5, 5], [5, 2, 4]]) {
      px(o, vif, m + dx - 2, m + dy - 2, l, 10 - dy);
      px(o, fonce, m + dx - 2 + l - 1, m + dy - 1, 1, 9 - dy);
      px(o, clair, m + dx - 2, m + dy - 3, l, 2);
      px(o, ENCRE, m + dx - 1, m + dy - 3, l - 2, 1);
    }
  }
  x.drawImage(cerner(cv, ENCRE), a + C / 2 - m, b + C / 2 - m);
}

const decors = new WeakMap<Etage, HTMLCanvasElement>();
/** Le fond et les coraux d'un étage : ils ne bougent pas. */
export function decorEtage(e: Etage): HTMLCanvasElement {
  const deja = decors.get(e);
  if (deja) return deja;
  const [cv, x] = toile(TAILLE, TAILLE);
  const p = palette(e.n);
  const suite = palette(e.n + 1).eau[0];
  const r = tirage(e.n * 977 + e.entree * 31 + 5);
  // Eau en paliers, avec une trame à chaque changement de ton
  const tons = [...p.eau, suite];
  const palier = TAILLE / 3;
  for (let j = 0; j < TAILLE; j += 2)
    for (let i = 0; i < TAILLE; i += 2) {
      const u = j / palier;
      const k = Math.min(2, Math.floor(u));
      const reste = u - k;
      const trame = ((i / 2 + j / 2) % 2 ? 0.86 : 0.7) + ((i / 2) % 4 === 0 ? 0.06 : 0);
      px(x, tons[reste > trame ? k + 1 : k], i, j, 2, 2);
    }
  // Lointains : silhouettes de rochers et d'algues
  x.globalAlpha = 0.32;
  for (let i = 0; i < 9; i++) {
    const a = r() * TAILLE;
    const l = 14 + r() * 34;
    const h = 20 + r() * 70;
    for (let j = 0; j < h; j += 2) px(x, p.eau[2], a - (l / 2) * Math.sqrt(j / h), TAILLE - 24 - h + j, l * Math.sqrt(j / h), 2);
  }
  x.globalAlpha = 1;
  // Fond rocheux
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      if (e.cases[j * N + i] !== 4) continue;
      const [a, b] = [i * C, j * C];
      const [moyen, clair, fonce] = p.roche;
      px(x, moyen, a, b, C, C);
      const dessus = j === 0 || e.cases[(j - 1) * N + i] !== 4;
      if (dessus) {
        px(x, ENCRE, a, b, C, 1);
        px(x, clair, a, b + 1, C, 3);
        for (let k = 0; k < C; k += 4) px(x, clair, a + k, b + 4, 2 + Math.floor(r() * 2), 1);
      }
      for (let k = 0; k < 3; k++) px(x, r() < 0.5 ? fonce : clair, a + 2 + r() * 11, b + 6 + r() * 8, 3, 1);
      for (const d of [-1, 1]) {
        const v = i + d;
        if (v >= 0 && v < N && e.cases[j * N + v] !== 4) px(x, ENCRE, d < 0 ? a : a + C - 1, b, 1, C);
      }
    }
  // Coraux, du haut vers le bas : ceux de devant passent sur les autres
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const f = e.cases[j * N + i];
      if (f > 0 && f < 4) corail(x, f, i * C, j * C, p.coraux[f - 1], r);
    }
  decors.set(e, cv);
  return cv;
}
