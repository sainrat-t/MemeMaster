/**
 * La carte du journal de voyage : une île par gagnant de l'année, posée à sa première victoire et qui ne bouge plus,
 * et la route du ferry d'une île à l'autre. Unité : la largeur de l'île de la semaine.
 * Tout se calcule depuis l'ordre des victoires : la carte est la même pour tout le monde, sans rien enregistrer.
 */
import type { AvatarConfig, SemainePiquant } from '../../api/types';

export type Point = [number, number];

export interface Ile {
  id: string;
  pseudo: string;
  avatar: AvatarConfig | null;
  x: number;
  y: number;
}

export interface Etape {
  /** Numéro de semaine du jeu. */
  numero: number;
  date: string;
  points: number;
  /** L'île visitée, dans `iles`. */
  q: number;
  /** La route pour y venir, et la longueur parcourue à chaque point. `null` : le ferry n'a pas bougé. */
  route: Point[] | null;
  longueurs: number[];
}

export interface Voyage {
  annee: string;
  iles: Ile[];
  etapes: Etape[];
}

const DX = 1.24;
const DY = 1.04;
const hasard = (g: number) => () => (g = (g * 16807) % 2147483647) / 2147483647;

/** Les îles, en spirale autour de la première : la place d'une île ne dépend que de celles d'avant. */
function placer(n: number): Point[] {
  const iles: Point[] = ([[0, 0], [0.72, 1.12]] as Point[]).slice(0, n);
  while (iles.length < n) {
    const r = hasard(4001 + iles.length * 7919);
    const [ax, ay] = iles[iles.length - 1];
    const angle = Math.atan2(ay / 1.48, ax / 0.65);
    let note = Infinity;
    let choix: Point = [ax + DX * 1.7, ay];
    for (let i = 0; i < 3000; i++) {
      const g = r() * 2 * Math.PI;
      const d = 1 + r() * 0.7;
      const x = ax + Math.cos(g) * d * DX;
      const y = ay + Math.sin(g) * d * DY;
      const bruit = r() * 0.1;
      if (iles.some(([a, b]) => Math.hypot((x - a) / DX, (y - b) / DY) < 1)) continue;
      const tour = (Math.atan2(y / 1.48, x / 0.65) - angle + 4 * Math.PI) % (2 * Math.PI);
      const n2 = Math.hypot(x / 0.65, y / 1.48) + 0.35 * d + (tour > Math.PI ? 1.6 : 0) + bruit;
      if (n2 < note) [note, choix] = [n2, [x, y]];
    }
    iles.push(choix);
  }
  return iles;
}

/** Cases de la mer : seize par unité de carte environ. */
const PAS = 1 / 15;
const RX = 0.46;
const RY = 0.42;
const PORT = -0.06;
const MARGE = RY * 0.3;
const VOISINS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];

/** File de priorité : la case la plus prometteuse d'abord. */
class Tas {
  private readonly t: [number, number][] = [];
  ajoute(p: number, c: number): void {
    const t = this.t;
    let i = t.push([p, c]) - 1;
    while (i && t[(i - 1) >> 1][0] > t[i][0]) {
      const j = (i - 1) >> 1;
      [t[i], t[j]] = [t[j], t[i]];
      i = j;
    }
  }
  retire(): number | undefined {
    const t = this.t;
    if (!t.length) return undefined;
    const [, c] = t[0];
    const fin = t.pop()!;
    if (t.length) {
      t[0] = fin;
      for (let i = 0; ; ) {
        let j = 2 * i + 1;
        if (j >= t.length) break;
        if (j + 1 < t.length && t[j + 1][0] < t[j][0]) j++;
        if (t[j][0] >= t[i][0]) break;
        [t[i], t[j]] = [t[j], t[i]];
        i = j;
      }
    }
    return c;
  }
}

/** Les routes d'un rivage à l'autre : elles contournent les îles, et s'écartent des deux trajets d'avant. */
class Mer {
  private readonly x0: number;
  private readonly y0: number;
  private readonly nx: number;
  private readonly ny: number;
  /** Pour chaque case, les îles proches et la distance à leur bord. */
  private readonly pres: [number, number][][];

  constructor(private readonly iles: Point[]) {
    const xs = iles.map((p) => p[0]);
    const ys = iles.map((p) => p[1]);
    this.x0 = Math.min(...xs) - 1.5;
    this.y0 = Math.min(...ys) - 1.5;
    this.nx = Math.ceil((Math.max(...xs) + 1.5 - this.x0) / PAS);
    this.ny = Math.ceil((Math.max(...ys) + 1.5 - this.y0) / PAS);
    this.pres = Array.from({ length: this.nx * this.ny }, () => []);
    iles.forEach(([x, y], i) => {
      const [a, b] = this.case(x, y + PORT);
      const lx = Math.ceil((2 * RX) / PAS);
      const ly = Math.ceil((2 * RY) / PAS);
      for (let u = Math.max(0, a - lx); u <= Math.min(this.nx - 1, a + lx); u++)
        for (let v = Math.max(0, b - ly); v <= Math.min(this.ny - 1, b + ly); v++) this.pres[v * this.nx + u].push([i, this.ecart(i, ...this.lieu(u, v))]);
    });
  }

  private case(x: number, y: number): [number, number] {
    return [Math.round((x - this.x0) / PAS), Math.round((y - this.y0) / PAS)];
  }
  private lieu(i: number, j: number): Point {
    return [this.x0 + i * PAS, this.y0 + j * PAS];
  }
  /** Distance approchée au bord d'une île, négative dedans. */
  private ecart(i: number, x: number, y: number): number {
    const [a, b] = this.iles[i];
    return ((Math.hypot((x - a) / RX, (y - b - PORT) / RY) - 1) * (RX + RY)) / 2;
  }

  /** `connues` : les îles déjà sur la carte. `deja` : les cases des derniers trajets, à éviter. */
  chemin(a: number, b: number, connues: number, deja: Map<number, number>): Point[] {
    const { nx, ny } = this;
    const [ax, ay] = this.case(this.iles[a][0], this.iles[a][1] + PORT);
    const [bx, by] = this.case(this.iles[b][0], this.iles[b][1] + PORT);
    const depart = ay * nx + ax;
    const but = by * nx + bx;
    const prix = (c: number, i: number, j: number) => {
      if (i < 2 || j < 2 || i > nx - 3 || j > ny - 3) return 60;
      let p = 1 + (deja.get(c) ?? 0);
      for (const [ile, e] of this.pres[c]) {
        if (ile >= connues || ile === a || ile === b) continue;
        if (e < 0) p += 40;
        else if (e < MARGE) p += (1 - e / MARGE) * 2.4;
      }
      return p;
    };
    const dist = new Float64Array(nx * ny).fill(Infinity);
    const avant = new Int32Array(nx * ny).fill(-1);
    const vus = new Uint8Array(nx * ny);
    const tas = new Tas();
    dist[depart] = 0;
    tas.ajoute(0, depart);
    for (let c = tas.retire(); c !== undefined && c !== but; c = tas.retire()) {
      if (vus[c]) continue;
      vus[c] = 1;
      const i = c % nx;
      const j = (c - i) / nx;
      for (const [dx, dy] of VOISINS) {
        const u = i + dx;
        const v = j + dy;
        if (u < 0 || v < 0 || u >= nx || v >= ny) continue;
        const k = v * nx + u;
        if (vus[k]) continue;
        const n = dist[c] + Math.hypot(dx, dy) * prix(k, u, v);
        if (n < dist[k]) {
          dist[k] = n;
          avant[k] = c;
          tas.ajoute(n + Math.hypot(bx - u, by - v), k);
        }
      }
    }
    const p: Point[] = [];
    for (let c = but; c !== -1; c = avant[c]) p.push(this.lieu(c % nx, Math.floor(c / nx)));
    return this.lisser(p.reverse(), a, b, connues);
  }

  private lisser(p: Point[], a: number, b: number, connues: number): Point[] {
    for (let n = 0; n < 60; n++) {
      const q = p.map((c, i): Point => (i && i < p.length - 1 ? [(p[i - 1][0] + 2 * c[0] + p[i + 1][0]) / 4, (p[i - 1][1] + 2 * c[1] + p[i + 1][1]) / 4] : c));
      for (let i = 1; i < q.length - 1; i++)
        for (let r = 0; r < connues; r++) {
          if (r === a || r === b) continue;
          const [x, y] = this.iles[r];
          const d = Math.hypot((q[i][0] - x) / RX, (q[i][1] - y - PORT) / RY);
          if (d <= 0 || d >= 1.1) continue;
          const k = 1 + (1.1 / d - 1) * 0.5;
          q[i] = [x + (q[i][0] - x) * k, y + PORT + (q[i][1] - y - PORT) * k];
        }
      p = q;
    }
    // D'un rivage à l'autre
    const bord = -0.035;
    let i = p.length - 1;
    while (i > 0 && this.ecart(a, ...p[i]) >= bord) i--;
    const j = p.findIndex((c, k) => k > i && this.ecart(b, ...c) < bord);
    return p.slice(i, j < 0 ? undefined : j + 1);
  }

  marquer(p: Point[], deja: Map<number, number>): void {
    for (const c of p) {
      const [i, j] = this.case(...c);
      for (let u = -3; u <= 3; u++)
        for (let v = -3; v <= 3; v++) {
          if (u * u + v * v > 9) continue;
          const k = (j + v) * this.nx + i + u;
          deja.set(k, Math.max(deja.get(k) ?? 0, 2.5 * (1 - Math.hypot(u, v) / 4)));
        }
    }
  }
}

/** Le voyage de l'année de la dernière semaine : la carte repart de zéro au Nouvel An. */
export function voyage(semaines: readonly SemainePiquant[]): Voyage {
  const annee = semaines[semaines.length - 1]?.date.slice(0, 4) ?? '';
  const jouees = semaines.filter((s) => s.winner && s.date.startsWith(annee));
  const ordre = [...new Set(jouees.map((s) => s.winner!.user_id))];
  const places = placer(ordre.length);
  const iles = ordre.map((id, i): Ile => {
    const w = jouees.find((s) => s.winner!.user_id === id)!.winner!;
    return { id, pseudo: w.handle.replace(/^@/, ''), avatar: w.avatar ?? null, x: places[i][0], y: places[i][1] };
  });
  const mer = places.length > 1 ? new Mer(places) : null;
  const trajets: Point[][] = [];
  let connues = 0;
  const etapes = jouees.map((s, k): Etape => {
    const q = ordre.indexOf(s.winner!.user_id);
    connues = Math.max(connues, q + 1);
    const avant = k ? ordre.indexOf(jouees[k - 1].winner!.user_id) : q;
    let route: Point[] | null = null;
    const longueurs: number[] = [];
    if (mer && avant !== q) {
      const deja = new Map<number, number>();
      for (const t of trajets.slice(-2)) mer.marquer(t, deja);
      // La route reste visible deux semaines de plus : elle évite aussi les îles qui arrivent
      const bientot = jouees.slice(0, k + 3).reduce((m, x) => Math.max(m, ordre.indexOf(x.winner!.user_id) + 1), connues);
      const p = mer.chemin(avant, q, bientot, deja);
      trajets.push(p);
      route = p.filter((_, i) => i % 3 === 0 || i === p.length - 1);
      route.forEach((c, i) => longueurs.push(i ? longueurs[i - 1] + Math.hypot(c[0] - route![i - 1][0], c[1] - route![i - 1][1]) : 0));
    }
    return { numero: Number(s.week_key.split('W')[1]), date: s.date, points: s.score ?? 0, q, route, longueurs };
  });
  return { annee, iles, etapes };
}
