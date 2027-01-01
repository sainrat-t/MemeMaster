/**
 * Les formes de colis, sans DOM ni Three.js : un profil (un polygone, ou un rond) étiré le long d'un axe.
 * Chaque forme donne ses facettes : les côtés du profil d'abord, puis les deux bouts. C'est là que se collent
 * autocollants, timbres et défauts. `volume3d.ts` en fait la géométrie.
 */
export type FormeId =
  | 'boite' | 'large' | 'haute' | 'livre' | 'reglette'
  | 'triangle' | 'tube' | 'hexagone' | 'maison'
  | 'equerre' | 'pont';

export type V3 = readonly [number, number, number];
type V2 = readonly [number, number];
type Axe = 'x' | 'y' | 'z';

export interface Zone {
  x: number;
  y: number;
  l: number;
  h: number;
}

export interface Facette {
  /** Largeur et hauteur du dessin. Pour un bout, le rectangle qui entoure le profil. */
  l: number;
  h: number;
  /** Centre, droite, haut et normale, dans les axes du colis. */
  c: V3;
  u: V3;
  v: V3;
  n: V3;
  /** Où coller un dessin, depuis le centre (x à droite, y en haut). */
  zone: Zone;
  /** Contour d'un bout, dans le même repère. Les côtés sont des rectangles. */
  contour?: V2[];
  /** Au fond d'un creux : la ficelle n'y passe pas et le tampon non plus. */
  creux: boolean;
  /** Paroi d'un tube : rien de plat ne peut s'y accrocher. */
  courbe: boolean;
}

export interface Forme {
  id: FormeId;
  axe: Axe;
  /** Longueur le long de l'axe. */
  long: number;
  /** Sens antihoraire. Un rond n'a que son rayon. */
  profil: V2[];
  rayon?: number;
  facettes: Facette[];
}

const moins = (a: V3): V3 => [-a[0], -a[1], -a[2]];
export const scalaire = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Du plan du profil (x, y) et de son axe (a) vers les axes du colis. */
export function versColis(axe: Axe, x: number, y: number, a: number): [number, number, number] {
  if (axe === 'z') return [x, y, a];
  if (axe === 'y') return [x, a, -y];
  return [a, y, -x];
}

/** Côtés d'un rond : quatre quarts, pour quatre dessins qu'on ne voit jamais ensemble. */
export const QUARTS = 4;

/** Le dessin se lit droit : on tourne le repère pour que son haut pointe vers le haut du colis, ou vers le fond. */
function facette(l: number, h: number, c: V3, u: V3, v: V3, n: V3, zone: Zone, plus: Partial<Facette>): Facette {
  const note = (w: V3) => w[1] * 10 - w[2] * Math.sign(n[1] || 1);
  const poses = [
    { u, v, l, h, z: zone, k: (p: V2): V2 => p },
    { u: v, v: moins(u), l: h, h: l, z: { x: zone.y, y: -zone.x, l: zone.h, h: zone.l }, k: ([x, y]: V2): V2 => [y, -x] },
    { u: moins(u), v: moins(v), l, h, z: { ...zone, x: -zone.x, y: -zone.y }, k: ([x, y]: V2): V2 => [-x, -y] },
    { u: moins(v), v: u, l: h, h: l, z: { x: -zone.y, y: zone.x, l: zone.h, h: zone.l }, k: ([x, y]: V2): V2 => [-y, x] },
  ];
  const p = poses.reduce((a, b) => (note(b.v) > note(a.v) + 1e-6 ? b : a));
  return { l: p.l, h: p.h, c, u: p.u, v: p.v, n, zone: p.z, contour: plus.contour?.map(p.k), creux: !!plus.creux, courbe: !!plus.courbe };
}

function creer(id: FormeId, axe: Axe, long: number, profil: V2[], zoneBout: Zone, creux: number[] = [], rayon?: number): Forme {
  const facettes: Facette[] = [];
  const dir = (x: number, y: number, a = 0) => versColis(axe, x, y, a) as V3;
  if (rayon) {
    const l = (Math.PI * 2 * rayon) / QUARTS;
    for (let i = 0; i < QUARTS; i++) {
      const a = (i * Math.PI * 2) / QUARTS;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      facettes.push(facette(l, long, dir(x * rayon, y * rayon), dir(-y, x), dir(0, 0, 1), dir(x, y), { x: 0, y: 0, l: l * 0.94, h: long - 0.16 }, { courbe: true }));
    }
  } else {
    profil.forEach(([x0, y0], i) => {
      const [x1, y1] = profil[(i + 1) % profil.length];
      const l = Math.hypot(x1 - x0, y1 - y0);
      const [tx, ty] = [(x1 - x0) / l, (y1 - y0) / l];
      facettes.push(facette(l, long, dir((x0 + x1) / 2, (y0 + y1) / 2), dir(tx, ty), dir(0, 0, 1), dir(ty, -tx), { x: 0, y: 0, l, h: long }, { creux: creux.includes(i) }));
    });
  }
  const pts = rayon ? Array.from({ length: 40 }, (_, i): V2 => [Math.cos((i * Math.PI) / 20) * rayon, Math.sin((i * Math.PI) / 20) * rayon]) : profil;
  const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const z = { ...zoneBout, x: zoneBout.x - cx, y: zoneBout.y - cy };
  facettes.push(
    facette(x1 - x0, y1 - y0, dir(cx, cy, long / 2), dir(1, 0), dir(0, 1), dir(0, 0, 1), z, { contour: pts.map(([x, y]) => [x - cx, y - cy]) }),
    facette(x1 - x0, y1 - y0, dir(cx, cy, -long / 2), dir(-1, 0), dir(0, 1), dir(0, 0, -1), { ...z, x: -z.x }, { contour: pts.map(([x, y]) => [cx - x, y - cy]) }),
  );
  return { id, axe, long, profil: pts, rayon, facettes };
}

const rect = (l: number, h: number): V2[] => [[-l / 2, -h / 2], [l / 2, -h / 2], [l / 2, h / 2], [-l / 2, h / 2]];
/** Couché, ficelle autour du ventre. */
const pave = (id: FormeId, l: number, h: number, p: number) => creer(id, 'x', l, rect(p, h), { x: 0, y: 0, l: p, h });
const regulier = (n: number, r: number, a0: number): V2[] => Array.from({ length: n }, (_, i) => [Math.cos(a0 + (i * Math.PI * 2) / n) * r, Math.sin(a0 + (i * Math.PI * 2) / n) * r]);

/** Toutes tiennent dans une sphère de rayon 0,73 : le cadrage les montre entières, dans tous les sens. */
export const FORMES: Record<FormeId, Forme> = {
  boite: pave('boite', 0.92, 0.72, 0.84),
  large: pave('large', 1.06, 0.6, 0.78),
  haute: pave('haute', 0.76, 0.92, 0.74),
  livre: pave('livre', 1.12, 0.32, 0.84),
  reglette: pave('reglette', 1.28, 0.44, 0.44),
  triangle: creer('triangle', 'x', 1.02, regulier(3, 0.5, Math.PI / 2), { x: 0, y: -0.07, l: 0.4, h: 0.34 }),
  tube: creer('tube', 'x', 1.28, [], { x: 0, y: 0, l: 0.44, h: 0.44 }, [], 0.33),
  hexagone: creer('hexagone', 'y', 0.82, regulier(6, 0.58, 0), { x: 0, y: 0, l: 0.72, h: 0.66 }),
  maison: creer('maison', 'z', 0.8, [[-0.4, -0.43], [0.4, -0.43], [0.4, 0.07], [0, 0.43], [-0.4, 0.07]], { x: 0, y: -0.12, l: 0.7, h: 0.5 }),
  equerre: creer('equerre', 'z', 0.7, [[-0.45, -0.45], [0.45, -0.45], [0.45, 0], [0, 0], [0, 0.45], [-0.45, 0.45]], { x: 0, y: -0.225, l: 0.82, h: 0.38 }, [2, 3]),
  pont: creer('pont', 'z', 0.7, [[-0.48, -0.4], [0.48, -0.4], [0.48, 0.4], [0.18, 0.4], [0.18, -0.02], [-0.18, -0.02], [-0.18, 0.4], [-0.48, 0.4]], { x: 0, y: -0.21, l: 0.88, h: 0.34 }, [3, 4, 5]),
};

/** Le colis arrive de trois quarts (`scenePoste.ts`) : voici d'où on le regarde, dans ses propres axes. */
export const ARRIVEE = [0.3, -0.5] as const;
const REGARD: V3 = [0.42, 0.48, 0.77];
export const visible = (f: Facette) => scalaire(f.n, REGARD) > 0.3 && !f.creux;
