/** Collisions et recherche de chemin (A* sur grille, puis lissage en ligne de vue). */
export interface Point2 {
  x: number;
  z: number;
}

export type Obstacle =
  | { type: 'boite'; x0: number; x1: number; z0: number; z1: number }
  | { type: 'rond'; x: number; z: number; r: number };

export interface Terrain {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  obstacles: Obstacle[];
  /** Zones non praticables qui ne sont pas des objets : eau, falaise. */
  interdit?: (x: number, z: number) => boolean;
}

export const RAYON_JOUEUR = 0.3;
const PAS = 0.5;

export function bloque(t: Terrain, x: number, z: number, r = RAYON_JOUEUR): boolean {
  if (x < t.x0 + r || x > t.x1 - r || z < t.z0 + r || z > t.z1 - r) return true;
  for (const o of t.obstacles) {
    if (o.type === 'boite') {
      const dx = Math.max(o.x0 - x, 0, x - o.x1);
      const dz = Math.max(o.z0 - z, 0, z - o.z1);
      if (dx * dx + dz * dz < r * r) return true;
    } else {
      const d = o.r + r;
      if ((x - o.x) ** 2 + (z - o.z) ** 2 < d * d) return true;
    }
  }
  return t.interdit?.(x, z) ?? false;
}

export class Navigateur {
  private readonly nx: number;
  private readonly nz: number;
  private readonly libre: Uint8Array;

  constructor(private readonly t: Terrain) {
    this.nx = Math.floor((t.x1 - t.x0) / PAS) + 1;
    this.nz = Math.floor((t.z1 - t.z0) / PAS) + 1;
    this.libre = new Uint8Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++)
        this.libre[j * this.nx + i] = bloque(t, t.x0 + i * PAS, t.z0 + j * PAS) ? 0 : 1;
    this.fermerPoches();
  }

  /** Ne garde que la plus grande zone d'un seul tenant : aucun trajet ne vise une poche inaccessible. */
  private fermerPoches(): void {
    const { nx, nz, libre } = this;
    const zone = new Int32Array(nx * nz);
    const tailles = [0];
    for (let d = 0; d < zone.length; d++) {
      if (!libre[d] || zone[d]) continue;
      const id = tailles.length;
      const pile = [d];
      let n = 0;
      zone[d] = id;
      while (pile.length) {
        const k = pile.pop()!;
        const i = k % nx;
        n++;
        for (const v of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx])
          if (v >= 0 && v < zone.length && libre[v] && !zone[v]) {
            zone[v] = id;
            pile.push(v);
          }
      }
      tailles.push(n);
    }
    const garde = tailles.indexOf(Math.max(...tailles));
    for (let k = 0; k < zone.length; k++) if (zone[k] !== garde) libre[k] = 0;
  }

  private caseLibre(p: Point2): number {
    const ci = Math.round((p.x - this.t.x0) / PAS);
    const cj = Math.round((p.z - this.t.z0) / PAS);
    let meilleur = -1;
    let dMin = Infinity;
    for (let r = 0; r <= 14 && meilleur < 0; r++)
      for (let j = cj - r; j <= cj + r; j++)
        for (let i = ci - r; i <= ci + r; i++) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
          if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
          if (!this.libre[j * this.nx + i]) continue;
          const d = (i - ci) ** 2 + (j - cj) ** 2;
          if (d < dMin) {
            dMin = d;
            meilleur = j * this.nx + i;
          }
        }
    return meilleur;
  }

  /** Point praticable le plus proche : personne ne reste coincé dans un mur ou sur une berge. */
  degager(p: Point2): Point2 {
    if (!bloque(this.t, p.x, p.z)) return p;
    const k = this.caseLibre(p);
    return k < 0 ? p : { x: this.t.x0 + (k % this.nx) * PAS, z: this.t.z0 + Math.floor(k / this.nx) * PAS };
  }

  /** Point praticable juste devant un siège : on s'assoit et on se relève toujours par là. */
  devant(q: Point2 & { dir: number }): Point2 {
    for (let d = 0.4; d < 1.3; d += 0.05) {
      const p = { x: q.x + Math.sin(q.dir) * d, z: q.z + Math.cos(q.dir) * d };
      if (!bloque(this.t, p.x, p.z)) return p;
    }
    return this.degager(q);
  }

  private vue(a: Point2, b: Point2): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15);
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      if (bloque(this.t, a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u)) return false;
    }
    return true;
  }

  /** Étapes à suivre de `a` vers `b`, ou vers le point praticable le plus proche de `b`. */
  chemin(a: Point2, b: Point2): Point2[] {
    if (!bloque(this.t, b.x, b.z) && this.vue(a, b)) return [b];
    const dep = this.caseLibre(a);
    const arr = this.caseLibre(b);
    if (dep < 0 || arr < 0) return [];
    const { nx, nz, libre } = this;
    const g = new Float32Array(nx * nz).fill(Infinity);
    const vient = new Int32Array(nx * nz).fill(-1);
    const ferme = new Uint8Array(nx * nz);
    const ai = arr % nx;
    const aj = Math.floor(arr / nx);
    const h = (k: number) => Math.hypot((k % nx) - ai, Math.floor(k / nx) - aj);
    const tas: [number, number][] = [[h(dep), dep]];
    g[dep] = 0;
    while (tas.length) {
      // Tas binaire minimal
      const [, k] = tas[0];
      const fin = tas.pop()!;
      if (tas.length) {
        tas[0] = fin;
        for (let i = 0; ; ) {
          const l = 2 * i + 1;
          let m = i;
          if (l < tas.length && tas[l][0] < tas[m][0]) m = l;
          if (l + 1 < tas.length && tas[l + 1][0] < tas[m][0]) m = l + 1;
          if (m === i) break;
          [tas[i], tas[m]] = [tas[m], tas[i]];
          i = m;
        }
      }
      if (ferme[k]) continue;
      ferme[k] = 1;
      if (k === arr) break;
      const i = k % nx;
      const j = Math.floor(k / nx);
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = i + di;
          const nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue;
          const v = nj * nx + ni;
          if (!libre[v] || ferme[v]) continue;
          if (di && dj && (!libre[j * nx + ni] || !libre[nj * nx + i])) continue;
          const cout = g[k] + (di && dj ? Math.SQRT2 : 1);
          if (cout >= g[v]) continue;
          g[v] = cout;
          vient[v] = k;
          tas.push([cout + h(v), v]);
          for (let c = tas.length - 1; c > 0; ) {
            const p = (c - 1) >> 1;
            if (tas[p][0] <= tas[c][0]) break;
            [tas[p], tas[c]] = [tas[c], tas[p]];
            c = p;
          }
        }
    }
    if (arr !== dep && vient[arr] < 0) return [];
    const brut: Point2[] = [];
    for (let k = arr; k >= 0; k = vient[k])
      brut.push({ x: this.t.x0 + (k % nx) * PAS, z: this.t.z0 + Math.floor(k / nx) * PAS });
    brut.reverse();
    if (!bloque(this.t, b.x, b.z)) brut.push(b);
    const lisse: Point2[] = [];
    let cur = a;
    let i = 0;
    while (i < brut.length) {
      let loin = i;
      for (let j = brut.length - 1; j > i; j--)
        if (this.vue(cur, brut[j])) {
          loin = j;
          break;
        }
      cur = brut[loin];
      lisse.push(cur);
      i = loin + 1;
    }
    return this.arrondir(a, lisse);
  }

  /** Coupe les angles en courbe, là où la place le permet : on tourne sans à-coup. */
  private arrondir(depart: Point2, pts: Point2[]): Point2[] {
    const out: Point2[] = [];
    let avant = depart;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const suite = pts[i + 1];
      if (suite) {
        const la = Math.hypot(p.x - avant.x, p.z - avant.z);
        const lb = Math.hypot(suite.x - p.x, suite.z - p.z);
        const k = Math.min(0.9, la * 0.45, lb * 0.45);
        if (k > 0.15) {
          const e = { x: p.x + ((avant.x - p.x) / la) * k, z: p.z + ((avant.z - p.z) / la) * k };
          const f = { x: p.x + ((suite.x - p.x) / lb) * k, z: p.z + ((suite.z - p.z) / lb) * k };
          const arc = [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => ({
            x: (1 - u) ** 2 * e.x + 2 * u * (1 - u) * p.x + u * u * f.x,
            z: (1 - u) ** 2 * e.z + 2 * u * (1 - u) * p.z + u * u * f.z,
          }));
          if (arc.every((q) => !bloque(this.t, q.x, q.z))) {
            out.push(...arc);
            avant = f;
            continue;
          }
        }
      }
      out.push(p);
      avant = p;
    }
    return out;
  }
}
