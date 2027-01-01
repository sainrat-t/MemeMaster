/**
 * Le dessin en pixels de chaque poisson, d'après sa figurine 3D (`monde/poissonsAllure.ts`) : même silhouette, même
 * regard, même bouche. Une fiche par espèce ; sans fiche, un poisson simple. Le poisson regarde à droite.
 * Repère : x = 0 à l'attache de la queue, L au bout du nez ; y = 0 sur l'échine, vers le bas.
 */
import type { Espece, Gabarit } from './poissons';

const ENCRE = '#1B1430';
const JOUE = '#FF8E86';
const BLANC = '#FFFFFF';
const PI = Math.PI;

type Point = [number, number];

/** Mélange de deux couleurs `#rrggbb`. */
export function mele(a: string, b: string, t: number): string {
  const c = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(c(a, i) + (c(b, i) - c(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
}
const fonce = (c: string, t = 0.28) => mele(c, ENCRE, t);
const clair = (c: string, t = 0.35) => mele(c, BLANC, t);

/** Ce que dessine une fiche. `p` : le crayon ; `bat` : 1, puis 0,7 à la seconde image, quand la queue bat. */
interface Fiche {
  /** Longueur du corps sans la queue, demi-hauteur, longueur de la queue. */
  L: number;
  H: number;
  queue: number;
  /** Profils du dos et du ventre, en part de H. */
  haut: Point[];
  bas?: Point[];
  axe?: (u: number, image: number) => number;
  /** Où passent les trois tons du corps ; `v` : -1 sur le dos, 1 sous le ventre. */
  tons?: [number, number];
  /** Un motif : rend une couleur, ou rien. */
  peau?: (u: number, v: number, x: number) => string | undefined | false;
  derriere?: (p: Crayon, bat: number) => void;
  devant?: (p: Crayon, bat: number) => void;
  oeil: Point;
  /** Côté de l'œil, en pixels. */
  gros?: number;
  regard?: 'dur' | 'endormi';
  blanc?: string;
}

const FUSEAU: Point[] = [[0, 0.24], [0.22, 0.6], [0.55, 0.98], [0.78, 1], [0.93, 0.78], [1, 0.42]];
const ROND: Point[] = [[0, 0.28], [0.16, 0.68], [0.45, 1], [0.76, 0.98], [0.93, 0.72], [1, 0.4]];
const REQUIN: Point[] = [[0, 0.22], [0.25, 0.62], [0.55, 1], [0.78, 0.92], [0.94, 0.6], [1, 0.26]];

const lire = (p: Point[], u: number): number => {
  let i = 1;
  while (i < p.length - 1 && u > p[i][0]) i++;
  const [[a, va], [b, vb]] = [p[i - 1], p[i]];
  return va + (vb - va) * Math.min(1, Math.max(0, (u - a) / (b - a)));
};

export class Crayon {
  readonly x: CanvasRenderingContext2D;
  constructor(readonly cv: HTMLCanvasElement, readonly x0: number, readonly y0: number) {
    this.x = cv.getContext('2d')!;
  }
  px(ton: string, a: number, b: number, l = 1, h = 1): void {
    this.x.fillStyle = ton;
    this.x.fillRect(Math.round(this.x0 + a), Math.round(this.y0 + b), l, h);
  }
  /** Une forme pleine, sans lissage. */
  poly(ton: string, pts: Point[]): void {
    const ys = pts.map((q) => q[1]);
    for (let j = Math.floor(Math.min(...ys)); j <= Math.ceil(Math.max(...ys)); j++) {
      const y = j + 0.5;
      const coupes: number[] = [];
      pts.forEach(([ax, ay], i) => {
        const [bx, by] = pts[(i + 1) % pts.length];
        if (ay <= y !== by <= y) coupes.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      });
      coupes.sort((a, b) => a - b);
      for (let i = 0; i + 1 < coupes.length; i += 2) {
        const [a, b] = [Math.round(coupes[i]), Math.round(coupes[i + 1])];
        if (b > a) this.px(ton, a, j, b - a);
      }
    }
  }
  trait(ton: string, ...pts: Point[]): void {
    for (let i = 1; i < pts.length; i++) {
      const [[a, b], [c, d]] = [pts[i - 1], pts[i]];
      const n = Math.max(1, Math.round(Math.max(Math.abs(c - a), Math.abs(d - b))));
      for (let k = 0; k <= n; k++) this.px(ton, a + ((c - a) * k) / n, b + ((d - b) * k) / n);
    }
  }
  /** Un éventail à rayons, au bord festonné. `dir` : 0 devant, π derrière, positif vers le bas. */
  eventail(ton: string, a: number, b: number, r: number, dir: number, ouvert: number, rayons = 3, lisere?: string): void {
    for (let j = -Math.ceil(r); j <= r; j++)
      for (let i = -Math.ceil(r); i <= r; i++) {
        const d = Math.hypot(i, j);
        const e = Math.atan2(Math.sin(Math.atan2(j, i) - dir), Math.cos(Math.atan2(j, i) - dir)) / (ouvert / 2);
        const k = ((e + 1) / 2) * rayons;
        const bord = r * (0.84 + 0.16 * Math.abs(Math.sin(k * PI)));
        if (d > bord || (d > 1 && Math.abs(e) > 1)) continue;
        const nervure = d > r * 0.3 && Math.abs(k - Math.round(k)) * ((ouvert * d) / rayons) < 0.5 && k > 0.4 && k < rayons - 0.4;
        this.px(lisere && d > bord - 1.2 ? lisere : nervure ? clair(ton, 0.3) : ton, a + i, b + j);
      }
  }
  /** Une queue en fourche. `long` derrière l'attache, `h1` en haut, `h2` en bas, `creux` : 0 plate, 1 en croissant. */
  fourche(ton: string, long: number, h1: number, h2: number, creux = 0.55, gras = 1.5): void {
    this.poly(ton, [[2, -gras], [-long * 0.55, -h1 * 0.62], [-long, -h1], [-long + 0.6, -h1 * 0.55], [-long * (1 - creux), 0], [-long + 0.6, h2 * 0.55], [-long, h2], [-long * 0.55, h2 * 0.62], [2, gras]]);
  }
  sourire(a: number, b: number, l = 3): void {
    this.px(ENCRE, a, b, l);
    this.px(ENCRE, a - 1, b - 1);
  }
  joue(a: number, b: number, l = 2, h = 1): void {
    this.px(JOUE, a, b, l, h);
  }
  /** Une gueule ouverte, dents en haut et en bas. */
  gueule(a: number, b: number, l: number, h: number, pas = 2): void {
    this.poly('#7A1F3A', [[a, b], [a + l, b - 1], [a + l, b + h - 1], [a + 2, b + h]]);
    for (let i = 1; i < l; i += pas) this.px(BLANC, a + i, b - 0.5, 1, h > 3 ? 2 : 1);
    if (h > 2) for (let i = 2; i < l; i += pas) this.px(BLANC, a + i, b + h - 1.5);
  }
}

/** Une crête : colonne par colonne, au-dessus du dos (`s` = 1) ou sous le ventre (`s` = -1). */
const crete = (p: Crayon, f: Fiche, ton: string, a: number, b: number, h: (t: number, i: number) => number, s = 1, image = 0, pointe?: string): void => {
  for (let i = Math.round(a); i < b; i++) {
    const u = i / (f.L - 1);
    const y = f.axe ? f.axe(u, image) : 0;
    const d = lire(s > 0 ? f.haut : (f.bas ?? f.haut), u) * f.H;
    const n = Math.round(h((i - a) / (b - a), i - Math.round(a)));
    if (n <= 0) continue;
    p.px(ton, i, s > 0 ? y - d - n : y + d, 1, n + 1);
    if (pointe) p.px(pointe, i, s > 0 ? y - d - n : y + d + n);
  }
};
const cloche = (t: number) => Math.sin(Math.min(1, Math.max(0, t)) * PI);
/** Des taches rondes, placées en part du corps. */
const taches = (ton: string, liste: [number, number, number][], L: number, H: number) => (u: number, v: number) =>
  liste.some(([a, b, r]) => Math.hypot((u - a) * L, (v - b) * H) < r) && ton;

const requin = (p: Crayon, g: Gabarit, L: number, H: number, bat: number, k = 1): void => {
  const n = g.nageoire;
  p.fourche(n, L * 0.3, H * 1.75 * k * bat, H * 1.05 * k * bat, 0.6, H * 0.22);
  // La grande dorsale, celle qu'on voit dépasser de l'eau
  p.poly(n, [[L * 0.36, -H * 0.7], [L * 0.4, -H * 1.5 * k], [L * 0.44, -H * 1.98 * k], [L * 0.52, -H * 1.86 * k], [L * 0.6, -H * 1.35 * k], [L * 0.68, -H * 0.7]]);
  p.poly(n, [[L * 0.08, -H * 0.3], [L * 0.09, -H * 0.85], [L * 0.2, -H * 0.4]]);
  p.poly(n, [[L * 0.12, H * 0.3], [L * 0.12, H * 0.8], [L * 0.24, H * 0.4]]);
};
const pectorale = (p: Crayon, ton: string, L: number, H: number, bat: number): void =>
  p.poly(ton, [[L * 0.64, H * 0.42], [L * 0.5, H * (1.75 * bat + 0.15)], [L * 0.41, H * (1.72 * bat + 0.15)], [L * 0.5, H * 0.46]]);
const ouies = (p: Crayon, ton: string, x: number, y: number, h: number, n: number): void => {
  for (let i = 0; i < n; i++) p.px(ton, x - i * 2, y, 1, h);
};

type Faire = (g: Gabarit) => Fiche;
const FICHES: Record<string, Faire> = {
  sardine: (g) => ({
    L: 15, H: 4.4, queue: 6, haut: FUSEAU, oeil: [10, -2], tons: [-0.25, 0.4],
    peau: (_u, v, x) => x > 0 && x < 9 && x % 3 === 1 && Math.abs(v + 0.1) < 0.16 && g.motif!.ton,
    derriere: (p, bat) => {
      p.fourche(g.nageoire, 6, 6 * bat, 6 * bat);
      p.poly(g.nageoire, [[4, -3], [5, -8], [7, -7], [9, -3]]);
    },
    devant: (p, bat) => {
      p.poly(fonce(g.nageoire, 0.1), [[8, 1], [4, 2 + 3 * bat], [7, 3 + 3 * bat], [9, 2]]);
      p.joue(9, 1);
      p.sourire(13, 1, 2);
    },
  }),
  gobie: (g) => ({
    // Une grosse tête, les yeux posés dessus
    L: 14, H: 5, queue: 5, haut: [[0, 0.3], [0.35, 0.6], [0.7, 0.98], [0.9, 0.86], [1, 0.5]], bas: [[0, 0.3], [0.35, 0.62], [0.7, 0.95], [0.92, 0.8], [1, 0.5]],
    oeil: [8, -7], gros: 4,
    peau: taches(fonce(g.motif!.ton, 0), [[0.12, -0.2, 1.1], [0.32, 0.1, 1.2], [0.5, -0.4, 1.2], [0.62, 0.3, 1]], 14, 5),
    derriere: (p, bat) => {
      p.eventail(g.nageoire, 1, 0, 6, PI, 1.7 * bat, 3);
      p.poly(g.nageoire, [[2, -2], [2, -5], [3, -6], [4, -5], [5, -7], [6, -6], [7, -3]]);
    },
    devant: (p, bat) => {
      p.eventail(fonce(g.nageoire, 0.16), 7, 2, 5.4, 2.1, 1.7 * bat, 3);
      p.joue(10, -1);
      p.px('#D9805F', 11, 1, 3);
      p.px(ENCRE, 11, 2, 3);
    },
  }),
  maquereau: (g) => ({
    L: 18, H: 5, queue: 7, haut: FUSEAU, oeil: [13, -3], tons: [-0.05, 0.45],
    peau: (_u, v, x) => x < 12 && v < -0.02 && (x + (v < -0.55 ? 1 : 0)) % 3 === 0 && g.motif!.ton,
    derriere: (p, bat) => {
      p.fourche(g.nageoire, 7, 7 * bat, 7 * bat, 0.7);
      for (const x of [1, 3, 5]) for (const s of [-1, 1]) p.px(g.nageoire, x, s * (2.6 + x * 0.42) - 0.5, 1, 2);
      p.poly(g.nageoire, [[8, -4], [9, -9], [11, -8], [13, -4]]);
    },
    devant: (p, bat) => {
      p.poly(fonce(g.nageoire, 0.12), [[10, 1], [6, 2 + 3 * bat], [8, 4 + 3 * bat], [11, 2]]);
      p.joue(12, 1);
      p.sourire(15, 1);
    },
  }),
  rouget: (g) => ({
    L: 17, H: 5.6, queue: 7, haut: FUSEAU, bas: FUSEAU.map(([u, v]) => [u, v * 0.84]), oeil: [12, -4], tons: [-0.2, 0.5],
    peau: (u, v) => u < 0.68 && v > 0 && v < 0.3 && g.motif!.ton,
    derriere: (p, bat) => {
      p.fourche(g.nageoire, 7, 7 * bat, 7 * bat, 0.55);
      p.poly(g.nageoire, [[8, -4], [8, -11], [10, -10], [11, -11], [13, -9], [13, -4]]);
      p.poly(g.nageoire, [[3, -2], [3, -7], [6, -5], [6, -3]]);
      p.poly(g.nageoire, [[3, 2], [3, 6], [6, 4], [6, 2]]);
      p.px(clair(g.nageoire, 0.4), 9, -9, 1, 5);
      p.px(clair(g.nageoire, 0.4), 11, -9, 1, 5);
    },
    devant: (p, bat) => {
      p.poly(fonce(g.nageoire, 0.12), [[10, 1], [6, 2 + 3 * bat], [8, 4 + 3 * bat], [11, 3]]);
      p.joue(11, 0);
      p.px(clair(g.flanc, 0.4), 14, 1, 3);
      p.px(ENCRE, 14, 2, 3);
      // Ses barbillons
      p.trait(g.motif!.ton, [14, 4], [13, 7], [11, 8]);
      p.trait(g.motif!.ton, [15, 4], [15, 7]);
    },
  }),
  daurade: (g) => ({
    L: 18, H: 7, queue: 7, haut: [[0, 0.2], [0.2, 0.55], [0.5, 0.98], [0.76, 1], [0.92, 0.72], [1, 0.3]], bas: [[0, 0.2], [0.2, 0.52], [0.5, 0.86], [0.78, 0.8], [1, 0.42]],
    oeil: [12, -4], tons: [-0.42, 0.3],
    peau: (u, v, x) => (Math.abs(u - 0.93) < 0.06 && v < -0.1 && g.motif!.ton) || (Math.hypot(x - 9, v * 7 + 3) < 1.6 && fonce(g.dos, 0.4)) || (u < 0.55 && Math.abs(v - 0.08) < 0.08 && mele(g.motif!.ton, g.flanc, 0.3)),
    derriere: (p, bat) => {
      p.fourche(g.nageoire, 7, 7 * bat, 7 * bat, 0.55);
      p.poly(g.nageoire, [[3, -3], [4, -8], [6, -8], [7, -10], [9, -9], [10, -10], [12, -9], [13, -6]]);
      p.poly(g.nageoire, [[3, 3], [3, 7], [7, 6], [7, 4]]);
    },
    devant: (p, bat) => {
      p.poly(fonce(g.nageoire, 0.1), [[10, 1], [6, 2 + 3 * bat], [8, 5 + 3 * bat], [11, 3]]);
      p.joue(11, 1);
      p.px('#D8B7B0', 15, 1, 3);
      p.px(ENCRE, 15, 2, 2);
    },
  }),
  clown: (g) => ({
    L: 16, H: 6.6, queue: 6, haut: ROND, oeil: [11, -3], tons: [-0.45, 0.55],
    peau: (_u, _v, x) => ([1, 6, 10].includes(x) || (x === 7 && BLANC) ? BLANC : [0, 2, 5, 8].includes(x) && ENCRE),
    derriere: (p, bat) => {
      p.eventail(g.nageoire, 1, 0, 6, PI, 1.7 * bat, 3, ENCRE);
      p.poly(g.nageoire, [[3, -4], [3, -9], [5, -10], [7, -8], [9, -8], [10, -10], [12, -9], [12, -5]]);
      p.poly(g.nageoire, [[3, 4], [2, 9], [5, 9], [7, 6]]);
    },
    devant: (p, bat) => {
      p.eventail(fonce(g.nageoire, 0.1), 9, 2, 4, 2.6, 1.8 * bat, 2, ENCRE);
      p.joue(12, 1);
      p.sourire(13, 2, 2);
    },
  }),
  coffre: (g) => ({
    // Une boîte à pois, deux cornes, une bouche en bisou
    L: 16, H: 7, queue: 5, haut: [[0, 0.4], [0.08, 0.84], [0.25, 1], [0.8, 0.98], [0.94, 0.8], [1, 0.5]], bas: [[0, 0.4], [0.08, 0.84], [0.25, 0.98], [0.8, 0.95], [0.94, 0.76], [1, 0.4]],
    oeil: [9, -5], gros: 4, tons: [-0.5, 0.5],
    peau: taches(g.motif!.ton, [[0.14, -0.2, 1.1], [0.32, -0.62, 1.2], [0.36, 0.1, 1.2], [0.2, 0.55, 1], [0.6, 0.62, 1], [0.5, -0.85, 1]], 16, 7),
    derriere: (p, bat) => {
      p.eventail(g.nageoire, 1, 0, 5, PI, 1.6 * bat, 2);
      p.eventail(g.nageoire, 3, -6, 4, -2.2, 1.2, 2);
      p.eventail(g.nageoire, 3, 6, 4, 2.2, 1.2, 2);
      p.trait('#FFF6C8', [12, -7], [13, -9]);
      p.trait('#FFF6C8', [14, -6], [16, -8]);
    },
    devant: (p, bat) => {
      p.eventail(fonce(g.nageoire, 0.08), 7, 1, 4, 2.6, 1.6 * bat, 2);
      p.joue(11, 1, 2, 2);
      p.px('#F0805A', 15, 0, 2, 3);
    },
  }),
  rascasse: (g) => ({
    // Bougonne, sous sa grande crête de piquants
    L: 17, H: 6.6, queue: 6, haut: [[0, 0.26], [0.25, 0.6], [0.58, 1], [0.8, 0.94], [0.94, 0.66], [1, 0.4]], bas: [[0, 0.26], [0.25, 0.6], [0.58, 0.92], [0.85, 0.94], [1, 0.62]],
    oeil: [11, -4], regard: 'dur', tons: [-0.2, 0.5],
    peau: (_u, v, x) => v < 0.5 && ([1, 5, 9].includes(x) || (v < 0 && [2, 6].includes(x))) && g.motif!.ton,
    derriere: (p, bat) => {
      p.eventail(g.nageoire, 1, 0, 7, PI, 1.6 * bat, 3);
      for (let i = 0; i < 5; i++) {
        const h = 5 + Math.round(cloche(0.2 + i * 0.16) * 3);
        const y = -4 - [0, 1.4, 2.4, 2.4, 1.8][i];
        p.poly(g.nageoire, [[3 + i * 2, y + 2], [2 + i * 2, y - h + 2], [4 + i * 2, y - h + 4], [5.6 + i * 2, y + 2]]);
        p.px(g.ventre, 2 + i * 2, y - h + 2);
      }
      p.poly(g.nageoire, [[3, 3], [2, 8], [5, 6], [6, 4]]);
    },
    devant: (p, bat) => {
      p.eventail(fonce(g.nageoire, 0.06), 9, 3, 6.4, 2.2, 1.9 * bat, 4);
      p.px(ENCRE, 13, 3, 3);
      p.px(ENCRE, 12, 4);
      p.px(clair(g.flanc, 0.3), 14, 0);
    },
  }),
  globe: (g) => ({
    // Gonflé à bloc
    L: 17, H: 8, queue: 4, haut: [[0, 0.36], [0.1, 0.68], [0.3, 0.96], [0.5, 1], [0.75, 0.9], [0.92, 0.6], [1, 0.3]], bas: [[0, 0.36], [0.1, 0.72], [0.3, 1], [0.5, 1.06], [0.75, 0.98], [0.92, 0.66], [1, 0.3]],
    oeil: [10, -5], gros: 4, tons: [-0.38, 0.06],
    peau: (u, v) => v < 0.05 && taches(g.motif!.ton, [[0.18, -0.25, 1.2], [0.36, -0.66, 1.3], [0.42, -0.12, 1.1]], 17, 8)(u, v),
    derriere: (p, bat) => {
      p.eventail(g.nageoire, 1, 0, 5, PI, 1.6 * bat, 2);
      p.eventail(g.nageoire, 2, -5, 4, -2.3, 1.3, 2);
      for (let i = 0; i < 13; i++) {
        const a = -2.45 + i * 0.47;
        if (Math.abs(a) < 0.4 || Math.abs(Math.abs(a) - PI) < 0.35) continue;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        p.trait(s < 0 ? clair(g.dos, 0.45) : '#F2E3BE', [8.5 + c * 7, s * 7.4], [8.5 + c * 10.6, s * 10.4]);
      }
    },
    devant: (p, bat) => {
      p.eventail(fonce(g.nageoire, 0.1), 8, 1, 4, 2.7, 1.7 * bat, 2);
      p.joue(12, 1, 3, 2);
      p.px('#E8806C', 16, -1, 2, 3);
      for (const [x, y] of [[4, 4], [8, 6], [12, 5]]) p.px(fonce(g.ventre, 0.2), x, y);
    },
  }),
  murene: (g) => {
    const f: Fiche = {
      L: 35, H: 3.4, queue: 1, haut: [[0, 0.34], [0.2, 0.75], [0.7, 0.96], [0.84, 1.3], [0.95, 1.15], [1, 0.6]], bas: [[0, 0.34], [0.2, 0.75], [0.7, 0.96], [0.86, 1.3], [0.96, 1.1], [1, 0.7]],
      axe: (u, i) => Math.round(Math.sin(u * PI * 2.4 + 0.4 + i * 1.5) * 2.7 * (1 - u * 0.75)),
      oeil: [29, -4], tons: [-0.3, 0.45],
      peau: (u, v, x) => u < 0.8 && ((x % 6 === 1 && Math.abs(v + 0.35) < 0.4) || (x % 6 === 4 && Math.abs(v - 0.2) < 0.3)) && g.motif!.ton,
    };
    f.derriere = (p, bat) => {
      const image = bat < 1 ? 1 : 0;
      crete(p, f, g.nageoire, 0, 29, (t, i) => 2 + cloche(t) + (i % 3 ? 0 : 1), 1, image);
      crete(p, f, g.nageoire, 0, 14, (t) => 2.4 - t * 2, -1, image);
    };
    f.devant = (p) => {
      p.gueule(30, 2, 5, 3);
      p.joue(28, 1);
    };
    return f;
  },
  espadon: (g) => ({
    L: 23, H: 5.4, queue: 8, haut: [[0, 0.2], [0.2, 0.5], [0.55, 1], [0.8, 0.94], [0.94, 0.6], [1, 0.3]], oeil: [16, -3], tons: [-0.1, 0.42],
    peau: (u, v) => u < 0.66 && Math.abs(v - 0.05) < 0.1 && BLANC,
    derriere: (p, bat) => {
      p.fourche(g.nageoire, 8, 11 * bat, 11 * bat, 0.78, 1.2);
      // La voile
      p.poly(g.nageoire, [[7, -4], [8, -8], [10, -11], [12, -14], [14, -13], [16, -8], [17, -4]]);
      for (const x of [10, 12, 14]) p.trait(clair(g.nageoire, 0.35), [x, -4], [x - 0.5, -10]);
      p.poly(g.nageoire, [[4, 2], [3, 6], [8, 3]]);
      // L'épée
      p.px(mele(g.dos, g.flanc, 0.5), 21, -1, 12, 1);
      p.px(mele(g.dos, g.flanc, 0.3), 21, 0, 8, 1);
    },
    devant: (p, bat) => {
      p.poly(fonce(g.nageoire, 0.05), [[14, 2], [10, 4 + 5 * bat], [12, 4 + 5 * bat], [15, 3]]);
      p.joue(15, 1);
      p.sourire(19, 1);
    },
  }),
  lune: (g) => ({
    // Un disque, deux grandes ailes, l'air à moitié endormi
    L: 21, H: 9.6, queue: 2, haut: [[0, 0.74], [0.2, 0.94], [0.45, 1], [0.7, 0.92], [0.88, 0.68], [1, 0.3]],
    oeil: [15, -4], regard: 'endormi', tons: [-0.45, 0.45],
    peau: taches(g.motif!.ton, [[0.18, -0.4, 1.4], [0.36, -0.66, 1.6], [0.4, -0.1, 1.2], [0.2, 0.4, 1.2], [0.5, 0.55, 1.5], [0.6, -0.72, 1.1]], 21, 9.6),
    derriere: (p, bat) => {
      for (let i = -3; i <= 3; i++) p.px(g.nageoire, -2, i * 2 - 0.5, 4, 2);
      for (let i = -3; i <= 3; i += 2) p.px(g.nageoire, -3, i * 2 - 0.5, 1, 2);
      for (const s of [-1, 1]) {
        p.poly(g.nageoire, [[3, s * 7], [1, s * (12 + 5 * bat)], [4, s * (13 + 5 * bat)], [9, s * 12], [10, s * 7]]);
        p.trait(clair(g.nageoire, 0.35), [5, s * 9], [3, s * (10 + 5 * bat)]);
      }
    },
    devant: (p, bat) => {
      p.eventail(fonce(g.nageoire, 0.05), 11, 1, 4, 2.9, 1.7 * bat, 2);
      p.joue(15, 1, 3, 2);
      p.px('#E8936C', 20, 0, 2, 3);
    },
  }),
  citron: (g) => ({
    L: 27, H: 5.6, queue: 8, haut: REQUIN, oeil: [21, -3], tons: [0, 0.45],
    peau: (u, v, x) => u < 0.72 && v < -0.2 && (x * 7 + Math.round(v * 5) * 3) % 11 === 0 && fonce(g.dos, 0.16),
    derriere: (p, bat) => requin(p, g, 27, 5.6, bat),
    devant: (p, bat) => {
      pectorale(p, fonce(g.nageoire, 0.06), 27, 5.6, bat);
      ouies(p, fonce(g.dos, 0.35), 18, -1, 3, 3);
      p.px(ENCRE, 20, 2, 5);
      for (const x of [21, 23]) p.px(BLANC, x, 3);
      p.px(ENCRE, 19, 1);
    },
  }),
  regalec: (g) => {
    // Un long ruban d'argent, une crinière rouge
    const f: Fiche = {
      L: 46, H: 3.1, queue: 1, haut: [[0, 0.3], [0.3, 0.8], [0.8, 1], [0.92, 1.35], [0.98, 1.05], [1, 0.6]],
      axe: (u, i) => Math.round(Math.sin(u * PI * 2.8 - 0.3 + i * 1.4) * 3.4 * (1 - u * 0.72)),
      oeil: [41, -3], tons: [-0.35, 0.5],
      peau: (u, v, x) => u < 0.86 && x % 4 === 2 && v > -0.5 && v < 0.4 && g.motif!.ton,
    };
    f.derriere = (p, bat) => {
      const image = bat < 1 ? 1 : 0;
      crete(p, f, g.nageoire, 0, 42, (_t, i) => (i % 2 ? 3 : 2), 1, image);
      p.trait(g.nageoire, [42, -4], [41, -9], [36, -12]);
      p.trait(g.nageoire, [43, -4], [43, -10], [39, -14]);
      p.trait(g.nageoire, [45, -3], [46, -9], [43, -13]);
      for (const [x, y] of [[35, -12], [38, -14], [42, -14]]) p.px(clair(g.nageoire), x, y, 2, 2);
      p.trait(g.nageoire, [39, 3], [38, 7], [33, 10]);
      p.px(clair(g.nageoire), 32, 9, 2, 2);
    };
    f.devant = (p) => {
      p.joue(39, 1);
      p.sourire(44, 2, 2);
    };
    return f;
  },
  baudroie: (g) => ({
    // Une gueule immense, des dents qui dépassent, sa petite lampe
    L: 21, H: 8.8, queue: 5, haut: [[0, 0.3], [0.14, 0.56], [0.42, 0.94], [0.68, 1], [0.88, 0.8], [1, 0.46]], bas: [[0, 0.3], [0.14, 0.6], [0.42, 1.02], [0.7, 1.12], [0.9, 0.9], [1, 0.6]],
    oeil: [13, -6], gros: 4, blanc: '#FFF3A8', tons: [-0.1, 0.6],
    peau: taches(clair(g.flanc, 0.3), [[0.16, -0.1, 1], [0.32, -0.5, 1.1], [0.34, 0.3, 1], [0.5, 0.7, 1.1]], 21, 8.8),
    derriere: (p, bat) => {
      p.eventail(clair(g.nageoire, 0.22), 1, 0, 6, PI, 1.7 * bat, 3);
      p.poly(clair(g.nageoire, 0.22), [[3, -4], [3, -9], [5, -8], [6, -11], [8, -9], [9, -11], [11, -8]]);
    },
    devant: (p, bat) => {
      p.gueule(12, 1, 10, 5);
      p.eventail(clair(g.nageoire, 0.22), 7, 3, 4.4, 2.6, 1.8 * bat, 3);
    },
  }),
  coelacanthe: (g) => ({
    // Nageoires charnues, trois lobes à la queue
    L: 24, H: 7, queue: 7, haut: [[0, 0.5], [0.24, 0.76], [0.55, 1], [0.8, 0.95], [0.94, 0.66], [1, 0.36]], oeil: [18, -4], tons: [-0.25, 0.5], blanc: '#FFF6D8',
    peau: taches(g.motif!.ton, [[0.08, -0.25, 1.3], [0.24, 0.12, 1.3], [0.3, -0.6, 1.3], [0.44, -0.12, 1.5], [0.56, -0.68, 1.3], [0.6, 0.2, 1.2], [0.42, 0.55, 1.1]], 24, 7),
    derriere: (p, bat) => {
      p.eventail(clair(g.nageoire, 0.1), 1, -2, 8, -2.45, 1.1 * bat, 3);
      p.eventail(clair(g.nageoire, 0.1), 1, 2, 8, 2.45, 1.1 * bat, 3);
      p.eventail(mele(g.nageoire, g.flanc, 0.5), 1, 0, 8, PI, 0.7, 1);
      p.poly(clair(g.nageoire, 0.1), [[12, -6], [12, -13], [14, -12], [15, -14], [17, -12], [17, -6]]);
      for (const [x, y, dir] of [[6, -6, -2.2], [5, 6, 2.2], [11, 7, 2.1]]) {
        p.px(g.dos, x - 2, y - 1, 4, 3);
        p.eventail(clair(g.nageoire, 0.1), x + Math.cos(dir) * 2, y + Math.sin(dir) * 2, 4.4, dir, 1.7, 2);
      }
    },
    devant: (p, bat) => {
      p.eventail(clair(g.nageoire, 0.1), 14, 3, 6, 2.3, 1.5 * bat, 3);
      p.px(g.dos, 13, 2, 3, 2);
      p.joue(17, 1);
      p.sourire(20, 2, 4);
    },
  }),
  thon_or: (g) => ({
    L: 30, H: 8.4, queue: 9, haut: [[0, 0.14], [0.14, 0.38], [0.5, 1], [0.76, 0.98], [0.93, 0.64], [1, 0.32]], oeil: [22, -5], gros: 4, regard: 'dur', tons: [-0.35, 0.4],
    peau: (u, v, x) => (u < 0.7 && Math.abs(v - 0.02) < 0.1 && g.motif!.ton) || (u > 0.25 && u < 0.72 && v < -0.62 && v > -0.82 && '#FFF3B0') || (u < 0.66 && v > -0.4 && v < 0.4 && (x + Math.round(v * 8.4) * 2) % 5 === 0 && '#FFE68A'),
    derriere: (p, bat) => {
      p.fourche('#C9761C', 9, 14 * bat, 14 * bat, 0.82, 1.4);
      for (const x of [2, 5, 8]) for (const s of [-1, 1]) p.poly('#FFE27A', [[x - 1, s * (2 + x * 0.55)], [x - 1.5, s * (5 + x * 0.55)], [x + 2, s * (3 + x * 0.6)]]);
      p.poly('#FFC73A', [[11, -6], [6, -15], [9, -14], [15, -7]]);
      p.poly('#FFC73A', [[11, 6], [6, 15], [9, 14], [15, 7]]);
      p.poly('#C9761C', [[16, -7], [16, -13], [18, -12], [20, -14], [21, -12], [22, -7]]);
    },
    devant: (p, bat) => {
      p.poly('#C9761C', [[20, 1], [10, 2 + 4 * bat], [13, 4 + 4 * bat], [21, 3]]);
      p.joue(21, 1, 3, 2);
      p.sourire(25, 2, 5);
    },
  }),
  fantome: (g) => ({
    // Un drap qui nage : la queue s'effiloche
    L: 32, H: 7.2, queue: 11, haut: REQUIN, oeil: [24, -4], gros: 4, tons: [-0.2, 0.35],
    peau: (u, v) => (u < 0.62 && Math.abs(v - 0.05) < 0.09 && g.motif!.ton) || (v < -0.3 && taches(BLANC, [[0.2, -0.45, 1.2], [0.38, -0.6, 1.3], [0.54, -0.5, 1.2]], 32, 7.2)(u, v)),
    derriere: (p, bat) => {
      const [a, b] = [g.nageoire, g.dos];
      p.poly(a, [[3, -2], [-3, -7], [-6, -12 * bat], [-11, -13 * bat], [-8, -8], [-6, -3], [1, 1]]);
      p.poly(a, [[3, 2], [-3, 6], [-5, 10 * bat], [-10, 12 * bat], [-8, 7], [-6, 3], [1, -1]]);
      p.poly(b, [[2, -2], [-5, -4], [-11, -4 * bat], [-7, 0], [-11, 4 * bat], [-5, 3], [2, 2]]);
      p.poly(a, [[11, -5], [10, -11], [12, -15], [16, -14], [20, -9], [22, -5]]);
      p.poly(a, [[2, -2], [1, -6], [6, -3]]);
    },
    devant: (p, bat) => {
      p.poly(g.nageoire, [[21, 3], [16, 5 + 8 * bat], [15, 4 + 6 * bat], [13, 5 + 7 * bat], [16, 3]]);
      ouies(p, g.nageoire, 21, -1, 3, 2);
      p.joue(23, 1, 3, 2);
      p.sourire(27, 2, 4);
    },
  }),
  megalodon: (g) => ({
    // Le roi du fond : un sourire plein de dents et une cicatrice
    L: 44, H: 10.6, queue: 13, haut: [[0, 0.2], [0.24, 0.56], [0.55, 1], [0.8, 0.96], [0.94, 0.68], [1, 0.4]], bas: [[0, 0.2], [0.24, 0.54], [0.55, 0.98], [0.8, 1], [0.94, 0.78], [1, 0.5]],
    oeil: [34, -6], gros: 4, regard: 'dur', tons: [-0.12, 0.36],
    peau: (_u, v, x) => v < 0.12 - (x % 7) * 0.02 && [6, 7, 13, 14, 20, 21].includes(x + (v < -0.4 ? 1 : 0)) && g.motif!.ton,
    derriere: (p, bat) => requin(p, { ...g, nageoire: g.dos }, 44, 10.6, bat, 0.92),
    devant: (p, bat) => {
      pectorale(p, fonce(g.dos, 0.1), 44, 10.6, bat * 0.9);
      ouies(p, fonce(g.dos, 0.35), 29, -2, 5, 3);
      p.gueule(30, 2, 14, 6);
      p.trait('#F6D9CF', [32, -10], [30, -6]);
      p.px('#F6D9CF', 30, -9, 3);
      p.px('#F6D9CF', 29, -7, 3);
    },
  }),
};

/** Une espèce sans fiche : un poisson simple, aux couleurs de son gabarit. */
const simple: Faire = (g) => {
  const [L, H] = [Math.round(g.l * 0.78), g.h / 2];
  return {
    L, H, queue: Math.round(g.l * 0.3), haut: g.corps === 'rond' || g.corps === 'boite' ? ROND : FUSEAU, oeil: [L - 5, -Math.round(H * 0.6)],
    derriere: (p, bat) => {
      p.fourche(g.nageoire, g.l * 0.3, H * 1.3 * bat, H * 1.3 * bat);
      p.poly(g.nageoire, [[L * 0.3, -H * 0.6], [L * 0.35, -H * 1.7], [L * 0.62, -H * 0.8]]);
    },
    devant: (p) => p.sourire(L - 2, H * 0.3, 2),
  };
};

export interface DessinPoisson {
  image: HTMLCanvasElement;
  /** Coin haut gauche de l'œil dans l'image. */
  oeil: Point;
  /** Le corps sans ses nageoires : ce que le ver ceinture. */
  l: number;
  h: number;
}

/** Le poisson à plat, sans contour. L'échine passe au milieu de l'image. */
export function peindrePoisson({ id, gabarit: g }: Espece, image: number): DessinPoisson {
  const f = (FICHES[id] ?? simple)(g);
  const [mx, my] = [16, 12];
  const cv = document.createElement('canvas');
  cv.width = f.queue + f.L + mx * 2;
  cv.height = Math.ceil(f.H + my) * 2;
  const p = new Crayon(cv, mx + f.queue, cv.height / 2);
  const bat = image ? 0.7 : 1;
  f.derriere?.(p, bat);
  const [t1, t2] = f.tons ?? [-0.3, 0.42];
  const bas = f.bas ?? f.haut;
  for (let i = 0; i < f.L; i++) {
    const u = i / (f.L - 1);
    const y = f.axe?.(u, image) ?? 0;
    const [h, b] = [lire(f.haut, u) * f.H, lire(bas, u) * f.H];
    for (let j = Math.round(-h); j < Math.round(b); j++) {
      const v = (j + 0.5) / (j < 0 ? h : b);
      p.px(f.peau?.(u, v, i) || (v < t1 ? g.dos : v < t2 ? g.flanc : g.ventre), i, y + j);
    }
  }
  f.devant?.(p, bat);
  const n = f.gros ?? 3;
  const [a, b] = f.oeil;
  p.px(f.blanc ?? BLANC, a, b, n, n);
  p.px(ENCRE, a + 1, b + 1, n - 1, n - 1);
  p.px(BLANC, a + 1, b + 1);
  if (f.regard === 'endormi') p.px(fonce(g.flanc, 0.15), a, b, n, Math.ceil(n / 2) - 0);
  if (f.regard === 'dur') {
    p.px(ENCRE, a - 1, b - 1, 2);
    p.px(ENCRE, a + 1, b, n);
  }
  return { image: cv, oeil: [p.x0 + a, p.y0 + b], l: f.queue + f.L, h: Math.round(f.H * 2) };
}
