/**
 * Le poisson ramené, en 3D : une figurine dodue, à la peau peinte, aux couleurs du mini-jeu. Il regarde vers +X.
 * Ce fichier sait fabriquer un corps, un œil, une bouche, une nageoire ; `poissonsAllure.ts` décrit chaque espèce.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Espece, Gabarit } from '../components/peche/poissons';
import { boule, fondre, forme, tige } from '../poc/scene/village/fonte.js';
import { createSculptMesh, createVillageMaterial } from '../poc/scene/village/villageMaterials.js';
import { courberObjet } from './courbure';
import { allureDe } from './poissonsAllure';

export type Point = [number, number];
type Forme = ReturnType<typeof forme>;

export interface Allure {
  /** Demi-hauteur du corps, en part de la longueur totale, et épaisseur en part de la hauteur. */
  h: number;
  e: number;
  /** Profils du dos et du ventre, de la queue (0) au nez (1), en part de `h`. */
  haut: Point[];
  bas: Point[];
  /** Où le museau commence à s'arrondir : plus c'est petit, plus la tête est ronde. */
  museau: number;
  /** Part de la longueur prise par la queue. */
  queue: number;
  /** Section carrée : 1 est ronde, 0,5 est une boîte. */
  carre?: number;
  /** Courbe de l'échine, en part de `h`. */
  axe?: (u: number) => number;
  /** `v` : 0 sur le dos, 0,5 sur le flanc, 1 sous le ventre. `r` en part de `h`. */
  oeil: { u: number; v: number; r: number; paupiere?: number; blanc?: string; sourcil?: number };
  /** `bas` : hauteur de la bouche sous l'axe ; `recul` : jusqu'où elle remonte sur la joue ; `sourire` : de combien les coins montent. */
  bouche: { bas: number; recul: number; sourire: number; ouvre?: number; dents?: number; dentsBas?: number; levres?: string };
  joues?: number;
  /** Ondulation de nage : 1 pour un poisson, plus pour une anguille. */
  souplesse?: number;
  peindre: (p: Pinceau) => void;
  nageoires: (a: Atelier) => void;
}

const ENCRE = '#33261c';
const JOUE = '#FF8E86';
const PI = Math.PI;
const GAUCHE_DROITE = [-1, 1];
const borne = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const melange = (a: string, b: string, t: number): string => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

/** Longueur dans les bras d'un villageois, dans le repère du modèle. */
export const longueur3d = ({ gabarit: g, exceptionnel }: Espece): number => Math.min(1.12, 0.2 + g.l * 0.021) * (exceptionnel ? 1.2 : 1);

/** Une courbe douce qui passe par tous les points. */
function lisser(pts: Point[], u: number): number {
  let i = 1;
  while (i < pts.length - 1 && u > pts[i][0]) i++;
  const [a, b] = [pts[i - 1], pts[i]];
  const pente = (p: Point, q: Point) => (q[1] - p[1]) / (q[0] - p[0]);
  const ma = i > 1 ? pente(pts[i - 2], b) : pente(a, b);
  const mb = i < pts.length - 1 ? pente(a, pts[i + 1]) : pente(a, b);
  const d = b[0] - a[0];
  const t = borne((u - a[0]) / d);
  const [t2, t3] = [t * t, t * t * t];
  return a[1] * (2 * t3 - 3 * t2 + 1) + ma * d * (t3 - 2 * t2 + t) + b[1] * (3 * t2 - 2 * t3) + mb * d * (t3 - t2);
}

/** Les mesures d'un poisson, et le moyen de se poser sur sa peau. */
class Corps {
  readonly H: number;
  readonly lc: number;
  readonly x0: number;

  constructor(readonly L: number, readonly a: Allure) {
    this.H = L * a.h;
    this.lc = L * (1 - a.queue);
    this.x0 = -L / 2 + L * a.queue;
  }

  X(u: number): number {
    return this.x0 + u * this.lc;
  }

  axe(u: number): number {
    return (this.a.axe?.(u) ?? 0) * this.H;
  }

  /** Le bout du nez et l'attache de la queue sont arrondis. */
  private bout(u: number): number {
    const m = this.a.museau;
    const nez = u > m ? Math.sqrt(Math.max(0, 1 - ((u - m) / (1 - m)) ** 2)) : 1;
    return nez * (u < 0.03 ? Math.sqrt(Math.max(0, 1 - ((0.03 - u) / 0.03) ** 2)) : 1);
  }

  haut(u: number): number {
    return this.H * lisser(this.a.haut, u) * this.bout(u);
  }

  bas(u: number): number {
    return this.H * lisser(this.a.bas, u) * this.bout(u);
  }

  /** Un point de la peau : `ang` de 0 (dos) à π (ventre), `cote` ±1. */
  peau(u: number, ang: number, cote: number): THREE.Vector3 {
    const [c, s] = [Math.cos(ang), Math.sin(ang)];
    const k = this.a.carre ?? 1;
    const y = Math.sign(c) * Math.abs(c) ** k * (c > 0 ? this.haut(u) : this.bas(u));
    const z = Math.abs(s) ** k * ((this.haut(u) + this.bas(u)) / 2) * this.a.e;
    return new THREE.Vector3(this.X(u), this.axe(u) + y, z * cote);
  }

  normale(u: number, ang: number, cote: number): THREE.Vector3 {
    const d = 0.004;
    const du = this.peau(Math.min(0.999, u + d), ang, cote).sub(this.peau(u - d, ang, cote));
    const da = this.peau(u, ang + d, cote).sub(this.peau(u, ang - d, cote));
    return du.cross(da).normalize().multiplyScalar(-cote);
  }
}

// ---------------------------------------------------------------- la peau
const LARGE = 1024;
const HAUTE = 512;

/** Peint un flanc, reporté sur l'autre. `u` : de la queue au nez ; `v` : du dos au ventre. */
export class Pinceau {
  constructor(private readonly x: CanvasRenderingContext2D, readonly g: Gabarit, private readonly corps: Corps) {}

  /** Dos, flanc, ventre, fondus l'un dans l'autre. */
  fond(dos = 0.34, ventre = 0.66, flou = 0.07, tons = [this.g.dos, this.g.flanc, this.g.ventre]): void {
    const d = this.x.createLinearGradient(0, 0, 0, HAUTE);
    d.addColorStop(0, melange(tons[0], '#1c1830', 0.12));
    d.addColorStop(dos - flou, tons[0]);
    d.addColorStop(dos + flou, tons[1]);
    d.addColorStop(ventre - flou, tons[1]);
    d.addColorStop(ventre + flou, tons[2]);
    this.x.fillStyle = d;
    this.x.fillRect(0, 0, LARGE, HAUTE);
  }

  /** Un rond, rond aussi une fois posé sur le corps. `r` en part de la demi-hauteur. */
  rond(u: number, v: number, r: number, ton: string, alpha = 1, etire = 1): void {
    const { x, corps } = this;
    const h = ((corps.haut(u) + corps.bas(u)) / 2) * (1 + corps.a.e) * 0.5;
    x.globalAlpha = alpha;
    x.fillStyle = ton;
    x.beginPath();
    x.ellipse(u * LARGE, v * HAUTE, ((r * corps.H) / corps.lc) * LARGE * etire, Math.min(HAUTE, ((r * corps.H) / (PI * Math.max(h, 0.01))) * HAUTE), 0, 0, PI * 2);
    x.fill();
    x.globalAlpha = 1;
  }

  /** Une bande qui fait le tour, de `v0` à `v1`, bombée de `courbe` vers le nez, effilée vers le bas si `pointe`. */
  bande(u: number, large: number, ton: string, { courbe = 0.03, v0 = 0, v1 = 1, pointe = 0, vague = 0 } = {}): void {
    const { x } = this;
    const bord = (s: number, i: number) => {
      const t = i / 24;
      const v = v0 + (v1 - v0) * t;
      x.lineTo((u + Math.sin(v * PI) * courbe + Math.sin(t * PI * 3) * vague + s * large * 0.5 * (1 - pointe * t)) * LARGE, v * HAUTE);
    };
    x.fillStyle = ton;
    x.beginPath();
    for (let i = 0; i <= 24; i++) bord(1, i);
    for (let i = 24; i >= 0; i--) bord(-1, i);
    x.fill();
  }

  /** Une ligne le long du corps. */
  ligne(v: number, large: number, ton: string, u0 = 0, u1 = 0.76, arc = 0): void {
    const { x } = this;
    x.fillStyle = ton;
    x.beginPath();
    const pt = (s: number, i: number) => {
      const t = i / 30;
      x.lineTo((u0 + (u1 - u0) * t) * LARGE, (v - Math.sin(t * PI) * arc + s * large * 0.5 * Math.sin(PI * (0.12 + t * 0.88)) ** 0.5) * HAUTE);
    };
    for (let i = 0; i <= 30; i++) pt(1, i);
    for (let i = 30; i >= 0; i--) pt(-1, i);
    x.fill();
  }

  /** Des écailles à peine marquées. */
  ecailles(ton: string, alpha = 0.22, u0 = 0.06, u1 = 0.66, v1 = 0.72, pas = 30): void {
    const { x } = this;
    x.strokeStyle = ton;
    x.lineWidth = 3.2;
    for (let j = 0; j * pas < v1 * HAUTE; j++)
      for (let i = 0; i * pas * 1.15 < (u1 - u0) * LARGE; i++) {
        const [cx, cy] = [(u0 * LARGE) + (i + (j % 2) * 0.5) * pas * 1.15, j * pas * 0.92 + 14];
        x.globalAlpha = alpha * borne((u1 * LARGE - cx) / 120) * borne((v1 * HAUTE - cy) / 80);
        x.beginPath();
        x.arc(cx, cy, pas * 0.52, PI * 0.55, PI * 1.45);
        x.stroke();
      }
    x.globalAlpha = 1;
  }

  /** L'ouïe : un pli derrière la joue. Plusieurs fentes pour un requin. */
  ouie(u: number, ton: string, fentes = 1): void {
    const { x } = this;
    x.strokeStyle = ton;
    x.lineCap = 'round';
    x.lineWidth = fentes > 1 ? 8 : 9;
    for (let i = 0; i < fentes; i++) {
      const a = (u - i * 0.035) * LARGE;
      const [h, b] = fentes > 1 ? [0.42, 0.6] : [0.3, 0.72];
      x.beginPath();
      x.moveTo(a, h * HAUTE);
      x.quadraticCurveTo(a - (fentes > 1 ? 14 : 44), ((h + b) / 2) * HAUTE, a + (fentes > 1 ? 0 : 6), b * HAUTE);
      x.stroke();
    }
  }
}

function peindrePeau(g: Gabarit, corps: Corps): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = LARGE;
  cv.height = HAUTE;
  const p = new Pinceau(cv.getContext('2d')!, g, corps);
  corps.a.peindre(p);
  if (corps.a.joues !== 0) {
    const { u, v, r } = corps.a.oeil;
    for (const [k, alpha] of [[1, 0.35], [0.72, 0.5]]) p.rond(u - 0.035, v + (r * 1.15) / PI + 0.075, r * 0.72 * k * (corps.a.joues ?? 1), JOUE, alpha, 1.25);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function creerPeau(corps: Corps): THREE.BufferGeometry {
  const [nu, nv] = [60, 36];
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nu; i++) {
    // Serré vers les deux bouts, là où ça tourne le plus
    const u = (1 - Math.cos((i / nu) * PI)) / 2;
    for (let j = 0; j <= nv; j++) {
      const a = (j / nv) * PI * 2;
      const cote = a <= PI ? 1 : -1;
      const ang = a <= PI ? a : 2 * PI - a;
      const p = corps.peau(u, ang, cote);
      pos.push(p.x, p.y, p.z);
      uv.push(u, 1 - ang / PI);
      if (i < nu && j < nv) {
        const q = i * (nv + 1) + j;
        idx.push(q, q + 1, q + nv + 1, q + 1, q + nv + 2, q + nv + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Pas de couture le long du dos ni aux deux pointes
  const n = geo.attributes.normal;
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i <= nu; i++) {
    const [q, r] = [i * (nv + 1), i * (nv + 1) + nv];
    if (i === 0 || i === nu) for (let j = q; j <= r; j++) n.setXYZ(j, i ? 1 : -1, 0, 0);
    else {
      a.fromBufferAttribute(n, q).add(b.fromBufferAttribute(n, r)).normalize();
      n.setXYZ(q, a.x, a.y, a.z);
      n.setXYZ(r, a.x, a.y, a.z);
    }
  }
  return geo;
}

// ---------------------------------------------------------------- nageoires, visage, attributs
interface Eventail {
  /** Attache, direction (rad), ouverture (rad), longueur (en part de la demi-hauteur). */
  p: Point;
  dir: number;
  ouvert: number;
  r: number;
  n?: number;
  ton?: string;
  /** Longueur de chaque rayon, de 0 (un bord) à 1 (l'autre). */
  forme?: (t: number) => number;
  lisere?: string;
}

/** Fabrique les pièces posées sur le corps. Longueurs en part de la demi-hauteur `H`, sauf mention. */
export class Atelier {
  readonly formes: Forme[] = [];
  /** Les nageoires de côté battent à part. */
  /** Une lueur douce autour d'un point. */
  halo: { p: [number, number, number]; r: number; ton: string } | null = null;
  readonly laterales: { cote: number; p: THREE.Vector3; angle: number; formes: Forme[] }[] = [];
  readonly H: number;
  readonly X: (u: number) => number;

  constructor(readonly g: Gabarit, readonly corps: Corps) {
    this.H = corps.H;
    this.X = (u) => corps.X(u);
  }

  /** Le dos (`s` = 1) ou le ventre (-1), un peu à l'intérieur pour que la nageoire s'y plante. */
  bord(u: number, s = 1, k = 1): number {
    return this.corps.axe(u) + (s > 0 ? this.corps.haut(u) : -this.corps.bas(u)) * k;
  }

  /** Une plaque dodue, dans le plan du poisson. */
  plaque(s: THREE.Shape, ton = this.g.nageoire, e = 0.012, cible = this.formes, z = 0): void {
    const b = Math.min(0.011, this.H * 0.09);
    const brute = new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: true, bevelSize: b * 0.9, bevelThickness: b, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -e / 2 + z);
    // Bords soudés : sans ça, le contour se déchire à chaque arête
    brute.deleteAttribute('normal');
    brute.deleteAttribute('uv');
    const g = mergeVertices(brute, 1e-5);
    brute.dispose();
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    cible.push(forme(g, ton));
  }

  /** Un rayon de nageoire : il affleure des deux côtés. */
  rayon(a: Point, b: Point, ton = melange(this.g.nageoire, '#FFFFFF', 0.32), cible = this.formes): void {
    const r = borne(this.H * 0.045, 0.0042, 0.009);
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy);
    if (l < 0.012) return;
    cible.push(forme(tige(r, l, 3, 6), ton, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], [0, 0, Math.atan2(-dx, dy)], [1, 1, 0.0205 / r]));
  }

  eventail({ p, dir, ouvert, r, n = 5, ton = this.g.nageoire, forme: f = () => 1, lisere }: Eventail, cible = this.formes): void {
    const R = r * this.H;
    const au = (t: number, k: number): Point => {
      const a = dir + (t - 0.5) * ouvert;
      return [p[0] + Math.cos(a) * R * k, p[1] + Math.sin(a) * R * k];
    };
    const dessin = (k: number) => {
      const s = new THREE.Shape();
      s.moveTo(...au(0, -0.12));
      s.lineTo(...au(0, f(0) * k * 0.92));
      for (let i = 0; i < n; i++) {
        const [a, b] = [i / n, (i + 1) / n];
        s.quadraticCurveTo(...au((a + b) / 2, ((f(a) + f(b)) / 2) * k * 1.16), ...au(b, f(b) * k * 0.92));
      }
      s.lineTo(...au(1, -0.12));
      return s;
    };
    if (lisere) this.plaque(dessin(1.12), lisere, 0.004, cible);
    this.plaque(dessin(1), ton, 0.012, cible);
    for (let i = 1; i < n; i++) this.rayon(au(i / n, 0.3), au(i / n, f(i / n) * 0.8), melange(ton, '#FFFFFF', 0.32), cible);
  }

  /** Une queue en croissant. `haut` et `bas` : hauteur de chaque pointe ; `creux` : où s'arrête l'échancrure (0 à la pointe, 1 au corps). */
  fourche(haut: number, bas: number, creux = 0.5, ton = this.g.nageoire): void {
    const { H } = this;
    const L = this.corps.L;
    const lq = L * this.corps.a.queue;
    const xq = this.X(0) + 0.02;
    const y = this.corps.axe(0);
    const h = this.corps.haut(0.04) * 0.8;
    const xc = -L / 2 + lq * creux;
    const s = new THREE.Shape();
    s.moveTo(xq, y + h);
    s.quadraticCurveTo(xq - lq * 0.55, y + haut * H * 0.45, -L / 2 + lq * 0.05, y + haut * H);
    s.quadraticCurveTo(-L / 2 - lq * 0.04, y + haut * H * 0.98, -L / 2 + lq * 0.03, y + haut * H * 0.82);
    s.quadraticCurveTo(xc - lq * 0.02, y + haut * H * 0.35, xc, y);
    s.quadraticCurveTo(xc - lq * 0.02, y - bas * H * 0.35, -L / 2 + lq * 0.03, y - bas * H * 0.82);
    s.quadraticCurveTo(-L / 2 - lq * 0.04, y - bas * H * 0.98, -L / 2 + lq * 0.05, y - bas * H);
    s.quadraticCurveTo(xq - lq * 0.55, y - bas * H * 0.45, xq, y - h);
    this.plaque(s, ton);
    // Les rayons s'arrêtent juste avant l'échancrure
    for (const dy of [haut, -bas])
      for (const t of [0.35, 0.68]) {
        const k = 0.82 * t * t + 0.7 * t * (1 - t);
        const x = creux * (1 - t) ** 2 + 2 * (creux - 0.02) * t * (1 - t) + 0.03 * t * t;
        this.rayon([xq - lq * (0.16 + 0.1 * t), y + Math.sign(dy) * h * t * 0.9], [-L / 2 + lq * (x + 0.11), y + dy * H * (k + 0.03)], melange(ton, '#FFFFFF', 0.32));
      }
  }

  /** Un aileron arrondi, couché vers l'arrière. `u0` à l'arrière, `u1` à l'avant. */
  aileron(u0: number, u1: number, h: number, { s = 1, couche = 0.25, ton = this.g.nageoire, rayons = 0 } = {}): void {
    const { H, X } = this;
    const [a, b] = [X(u0), X(u1)];
    const w = b - a;
    const y = (u: number) => this.bord(u, s, 0.78);
    const top = this.bord((u0 + u1) / 2, s) + s * h * H;
    const pointe = a - w * couche;
    const f = new THREE.Shape();
    f.moveTo(b, y(u1));
    f.quadraticCurveTo(b - w * 0.35, top - s * h * H * 0.12, pointe + w * 0.1, top);
    f.quadraticCurveTo(pointe - w * 0.03, top, pointe + w * 0.01, top - s * h * H * 0.12);
    f.quadraticCurveTo(a + w * 0.16, y(u0) + s * h * H * 0.42, a, y(u0));
    this.plaque(f, ton);
    for (let i = 1; i <= rayons; i++) {
      const t = i / (rayons + 1);
      this.rayon([a + w * (0.2 + t * 0.6), this.bord(u0 + (u1 - u0) * t, s)], [pointe + w * (0.24 + t * 0.42), top - s * h * H * (0.24 + t * 0.12)], melange(ton, '#FFFFFF', 0.32));
    }
  }

  /** Une crête à rayons, festonnée. `h(t)` : sa hauteur, de l'arrière à l'avant. */
  crete(u0: number, u1: number, h: (t: number) => number, n = 6, { s = 1, ton = this.g.nageoire, creux = 0.72, lisere = '', penche = 0.05 } = {}): void {
    const { H, X } = this;
    const U = (t: number) => u0 + (u1 - u0) * t;
    const haut = (t: number, k: number): Point => [X(U(t)) - penche * h(t) * this.corps.lc * 0.6, this.bord(U(t), s) + s * h(t) * H * k];
    const dessin = (plus: number) => {
      const f = new THREE.Shape();
      f.moveTo(X(u0), this.bord(u0, s, 0.7));
      f.lineTo(...haut(0, 1 + plus));
      for (let i = 0; i < n; i++) f.quadraticCurveTo(...haut((i + 0.5) / n, creux + plus), ...haut((i + 1) / n, 1 + plus));
      f.lineTo(X(u1), this.bord(u1, s, 0.7));
      for (let i = 9; i > 0; i--) f.lineTo(X(U(i / 10)), this.bord(U(i / 10), s, 0.7));
      return f;
    };
    if (lisere) this.plaque(dessin(0.16), lisere, 0.004);
    this.plaque(dessin(0), ton);
    for (let i = 1; i < n; i++) if (h(i / n) > 0.15) this.rayon([X(U(i / n)), this.bord(U(i / n), s)], haut(i / n, 0.86), melange(ton, '#FFFFFF', 0.32));
  }

  /** Une nageoire de chaque côté, en éventail, qui bat. */
  pectorales(u: number, v: number, r: number, { dir = -2.55, ouvert = 1, n = 4, ton = this.g.nageoire, ecart = 0.55, lisere = undefined as string | undefined, forme: f = undefined as Eventail['forme'] } = {}): void {
    for (const cote of GAUCHE_DROITE) {
      const formes: Forme[] = [];
      this.eventail({ p: [0, 0], dir, ouvert, r, n, ton, lisere, forme: f }, formes);
      this.laterales.push({ cote, p: this.corps.peau(u, v * PI, cote).multiply(new THREE.Vector3(1, 1, 0.94)), angle: ecart, formes });
    }
  }

  /** Une boule posée sur la peau, enfoncée de moitié. */
  bosse(u: number, v: number, r: number, ton: string, plat = 1): void {
    for (const cote of GAUCHE_DROITE) {
      const p = this.corps.peau(u, v * PI, cote);
      this.formes.push(forme(boule(r * this.H, 12, 10), ton, p.toArray(), this.tourner(u, v, cote), [1, 1, plat]));
    }
  }

  /** Un piquant planté dans la peau. */
  piquant(u: number, v: number, l: number, r: number, ton: string, cote = 1): void {
    const n = this.corps.normale(u, v * PI, cote);
    const p = this.corps.peau(u, v * PI, cote).addScaledVector(n, l * this.H * 0.4);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
    this.formes.push(forme(new THREE.ConeGeometry(r * this.H, l * this.H, 8), ton, p.toArray(), [e.x, e.y, e.z]));
  }

  /** Un fil qui passe par des points, avec une boule au bout. */
  fil(pts: [number, number, number][], r: number, ton: string, bout = 0, tonBout = ton): void {
    this.formes.push(forme(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 18, r, 6), ton));
    this.formes.push(forme(boule(Math.max(bout, r), 14, 10), tonBout, pts[pts.length - 1]));
  }

  /** La rotation qui met +Z face à la peau. */
  private tourner(u: number, v: number, cote: number): number[] {
    const n = this.corps.normale(u, v * PI, cote);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n));
    return [e.x, e.y, e.z];
  }

  yeux(): void {
    const { u, v, r: k, paupiere = 0, blanc = '#FFFFFF', sourcil } = this.corps.a.oeil;
    const r = k * this.H;
    for (const cote of GAUCHE_DROITE) {
      const p = this.corps.peau(u, v * PI, cote);
      const n = this.corps.normale(u, v * PI, cote);
      // Un regard de côté, un peu vers l'avant
      const face = n.lerp(new THREE.Vector3(0.12, 0, cote), 0.55).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), face);
      const e = new THREE.Euler().setFromQuaternion(q);
      const rot = [e.x, e.y, e.z];
      // De ce côté-ci, l'avant est à droite ; de l'autre, à gauche
      const en = (x: number, y: number, z: number) => p.clone().add(new THREE.Vector3(x * r * cote, y * r, z * r).applyQuaternion(q)).toArray();
      const o = this.formes;
      o.push(forme(boule(r, 24, 18), blanc, en(0, 0, -0.12), rot, [1, 1, 0.6]));
      o.push(forme(boule(r * 0.74, 22, 16), ENCRE, en(0.1, -0.02, 0.17), rot, [0.94, 1.04, 0.55]));
      o.push(forme(boule(r * 0.24, 12, 10), '#FFFFFF', en(0.3, 0.3, 0.49), rot, [1, 1, 0.5]));
      o.push(forme(boule(r * 0.11, 10, 8), '#FFFFFF', en(-0.08, -0.32, 0.5), rot, [1, 1, 0.5]));
      if (paupiere) {
        const cap = new THREE.SphereGeometry(r * 1.1, 24, 12, 0, PI * 2, 0, PI * 0.5 * (0.35 + paupiere)).rotateX(0.35);
        o.push(forme(cap, melange(this.g.dos, '#1c1830', 0.08), en(0, 0, -0.1), rot, [1, 1, 0.72]));
      }
      if (sourcil !== undefined) o.push(forme(tige(r * 0.15, r * 1.15, 4, 8), melange(this.g.dos, '#1c1830', 0.55), en(0.05, 1.12, 0.3), [e.x, e.y, e.z + PI / 2 - sourcil * cote], 1));
    }
  }

  /** La bouche fait le tour du museau, d'une joue à l'autre. */
  bouche(): void {
    const { bas, recul, sourire, ouvre = 0, dents = 0, dentsBas = 0, levres } = this.corps.a.bouche;
    const { corps, H, formes } = this;
    // Où le menton passe à cette hauteur
    const avant = (m: number) => {
      let [a, b] = [corps.a.museau, 1];
      for (let i = 0; i < 24; i++) {
        const c = (a + b) / 2;
        if (corps.bas(c) > m) a = c;
        else b = c;
      }
      return a;
    };
    const uCoin = avant(bas * H) - recul * 1.25;
    const yCoin = -(bas - sourire) * H;
    const point = (t: number, m: number, sorti: number) => {
      const k = t * t;
      const uf = avant(m * H);
      const u = uf - (uf - uCoin) * k;
      // Les coins se relèvent d'un coup : une ligne droite ne sourit pas
      const y = -m * H + (yCoin + m * H) * (ouvre ? k : Math.abs(t) ** 3.6);
      const h = y < 0 ? corps.bas(u) : corps.haut(u);
      const ang = Math.acos(borne(y / Math.max(1e-4, h), -1, 1));
      const cote = t < 0 ? -1 : 1;
      const p = corps.peau(u, ang, cote);
      const n = Math.abs(t) < 0.06 ? new THREE.Vector3(1, 0, 0) : corps.normale(u, ang, cote);
      return p.addScaledVector(n, sorti);
    };
    const N = 28;
    const bord = (m: number, sorti: number) => Array.from({ length: N + 1 }, (_, i) => point((i / N) * 2 - 1, m, sorti));
    const trait = (pts: THREE.Vector3[], r: number, ton: string) => {
      formes.push(forme(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 8), ton));
      for (const p of [pts[0], pts[N]]) formes.push(forme(boule(r, 8, 6), ton, p.toArray()));
    };
    const r = levres ? H * 0.085 : Math.max(0.0046, H * 0.03);
    if (ouvre) {
      // Le fond de la gueule, puis la langue
      const M = 6;
      for (const [m0, m1, large, sorti, ton] of [[bas, bas + ouvre, 1, 0.0015, '#6E2438'], [bas + ouvre * 0.5, bas + ouvre, 0.62, 0.0035, '#F0808C']] as const) {
        const pos: number[] = [];
        const idx: number[] = [];
        for (let j = 0; j <= M; j++)
          for (let i = 0; i <= N; i++) {
            const t = ((i / N) * 2 - 1) * large;
            // La langue est ronde : plus basse sur les côtés
            const m = m0 + (m1 - m0) * (large < 1 ? 1 - (1 - j / M) * (1 - (t / large) ** 2) : j / M);
            const p = point(t, m, sorti);
            pos.push(p.x, p.y, p.z);
            const q = j * (N + 1) + i;
            if (j < M && i < N) idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1);
          }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
        formes.push(forme(g, ton));
      }
      trait(bord(bas + ouvre, 0.001), r, levres ?? ENCRE);
    }
    trait(bord(bas, 0.001), r, levres ?? ENCRE);
    const rangee = (n: number, m: number, sens: number, l: number) => {
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n) * 1.7 - 0.85;
        const p = point(t, m, 0.003);
        formes.push(forme(new THREE.ConeGeometry(l * 0.42, l, 8), '#FFFDF4', [p.x, p.y + sens * l * 0.44, p.z], [sens > 0 ? 0 : PI, 0, 0]));
      }
    };
    if (dents) rangee(dents, bas, -1, H * (ouvre ? Math.min(0.16, ouvre * 0.6) : 0.12));
    if (dentsBas) rangee(dentsBas, bas + ouvre, 1, H * 0.2);
  }
}

// ---------------------------------------------------------------- le poisson
export interface Poisson3d {
  objet: THREE.Group;
  /** De combien le tenir plus bas, pour qu'un gros poisson ne cache pas le visage. */
  baisser: number;
  /** Il ondule et bat des nageoires. `force` : 0 calme, 1 il se débat. */
  nager(t: number, force: number): void;
  liberer(): void;
}

/** Une étoile à quatre branches, pour les poissons exceptionnels. */
function etoile(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 0.28 : 1;
    s[i ? 'lineTo' : 'moveTo'](Math.cos((i * PI) / 4) * r, Math.sin((i * PI) / 4) * r);
  }
  return new THREE.ShapeGeometry(s);
}

export function creerPoisson3d(espece: Espece): Poisson3d {
  const g = espece.gabarit;
  const corps = new Corps(longueur3d(espece), allureDe(espece));
  const { L, H } = corps;
  const objet = new THREE.Group();
  objet.name = 'poisson';

  const map = peindrePeau(g, corps);
  const peau = createSculptMesh(creerPeau(corps), createVillageMaterial({ map, roughness: 0.5 }), { outline: 0.0055 });
  const atelier = new Atelier(g, corps);
  corps.a.nageoires(atelier);
  atelier.yeux();
  atelier.bouche();
  const pieces = fondre(atelier.formes, { contour: 0.004 });
  objet.add(peau, pieces);
  const ailes = atelier.laterales.map(({ cote, p, angle, formes }) => {
    const m = fondre(formes, { contour: 0.004 });
    m.position.copy(p);
    m.rotation.y = cote * angle;
    objet.add(m);
    return { m, cote, angle };
  });
  if (atelier.halo) {
    const { p, r, ton } = atelier.halo;
    for (const k of [1, 1.6]) {
      const m = new THREE.Mesh(boule(r * k, 18, 14), new THREE.MeshBasicMaterial({ color: ton, transparent: true, opacity: 0.2, depthWrite: false, fog: false }));
      m.position.set(...p);
      objet.add(m);
    }
  }
  const eclats: THREE.Mesh[] = [];
  if (espece.exceptionnel) {
    const [geo, mat] = [etoile(), new THREE.MeshBasicMaterial({ color: '#FFF3B0', side: THREE.DoubleSide, fog: false })];
    for (let i = 0; i < 6; i++) eclats.push(new THREE.Mesh(geo, mat));
    objet.add(...eclats);
  }
  courberObjet(objet);

  // L'ondulation : rien à la tête, tout à la queue. Le contour partage la géométrie.
  const souples = [peau, pieces].map((m) => {
    const a = m.geometry.attributes.position as THREE.BufferAttribute;
    a.setUsage(THREE.DynamicDrawUsage);
    const base = Float32Array.from(a.array);
    // Seul ce qui bouge est recalculé : la tête reste fixe
    const [quoi, loin]: number[][] = [[], []];
    for (let i = 0; i < base.length; i += 3) {
      const q = borne(0.62 - base[i] / L, 0, 1.3);
      if (q > 0.12) {
        quoi.push(i + 2);
        loin.push(q);
      }
    }
    return { a, base, quoi, loin };
  });
  const souplesse = corps.a.souplesse ?? 1;
  const nager = (t: number, force: number) => {
    const vite = t * (3.2 + force * 0.4);
    const ample = L * (0.045 + force * 0.05) * souplesse;
    for (const { a, base, quoi, loin } of souples) {
      const to = a.array as Float32Array;
      for (let i = 0; i < quoi.length; i++) {
        const q = loin[i];
        to[quoi[i]] = base[quoi[i]] + Math.sin(vite - q * 3.4 * souplesse) * ample * q * q;
      }
      a.needsUpdate = true;
    }
    for (const { m, cote, angle } of ailes) m.rotation.y = cote * (angle + Math.sin(t * (3.6 + force * 14)) * (0.16 + force * 0.2));
    eclats.forEach((m, i) => {
      const v = (t * 0.55 + i / 6) % 1;
      const a = i * 2.4 + Math.floor(t * 0.55 + i / 6) * 1.3;
      m.position.set(Math.cos(a) * L * 0.52, Math.sin(a) * (H + 0.07), H * corps.a.e + 0.03);
      m.rotation.z = v * 0.8;
      m.scale.setScalar(Math.max(0.001, Math.sin(v * PI) * 0.045));
    });
  };
  nager(0, 0);
  const liberer = () => {
    objet.removeFromParent();
    map.dispose();
    objet.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) x?.dispose();
    });
  };
  return { objet, baisser: Math.max(0, H - 0.16) * 0.9, nager, liberer };
}
