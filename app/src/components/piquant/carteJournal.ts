/**
 * Le dessin de la carte. Tout l'écran se déduit de `t` (l'étape, à virgule) : avancer ou rembobiner, c'est seulement changer `t`.
 * La planche des îles (14 modèles) est rendue avec le moteur du village par `design/blog-erickson/journal-3d.js`.
 */
import { photoJournal } from '../../monde/reportage';
import { jour } from './histoire';
import type { Etape, Point, Voyage } from './voyage';

export type Mode = '' | 'retour' | 'lire' | 'va';

interface Options {
  /** Le cadre du blog : les trois dernières semaines, une photo chacune, sans commande. */
  apercu: boolean;
  /** L'île du joueur porte « Ton île » ; `null` dans l'aperçu, où le pseudo suffit. */
  moi: string | null;
  /** Hauteurs couvertes par l'en-tête et la fiche du bas. */
  haut?: () => number;
  bas?: () => number;
  onEtape?: (etape: number) => void;
  onTemps?: (t: number) => void;
  onMode?: (m: Mode) => void;
  onIle?: (i: number | null) => void;
}

const NUIT = '#1f2a4d';
const OR = '#ffcf3f';
const ROUGE = '#c8322a';
const MER = '#56c5d0';
const PLANCHE = '/piquant/iles.webp';
/** Sous l'image de la photo : l'étiquette du pseudo, puis la date. */
const BAS = 37;
const CASE = { l: 600, h: 520, u: 350, n: 14 };

const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const phase = (f: number, a: number, b: number) => {
  const x = borne((f - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, x: number) => a + (b - a) * x;
const alea = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

interface Taille {
  k: number;
  vif: HTMLCanvasElement;
  pale: HTMLCanvasElement;
}
let planche: Promise<Taille[]> | null = null;
/** Les îles en couleurs, et pâlies pour le passé. Trois tailles, pour rester nettes quand la carte s'éloigne. */
function chargerPlanche(): Promise<Taille[]> {
  planche ??= new Promise<HTMLImageElement>((ok, non) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = non;
    i.src = PLANCHE;
  }).then((img) =>
    [1, 0.5, 0.25].map((k) => {
      const faire = (pale: boolean) => {
        const c = document.createElement('canvas');
        c.width = img.width * k;
        c.height = img.height * k;
        const x = c.getContext('2d')!;
        x.imageSmoothingQuality = 'high';
        x.drawImage(img, 0, 0, c.width, c.height);
        if (pale) {
          x.globalCompositeOperation = 'source-atop';
          x.globalAlpha = 0.5;
          x.fillStyle = '#7dd0d6';
          x.fillRect(0, 0, c.width, c.height);
        }
        return c;
      };
      return { k, vif: faire(false), pale: faire(true) };
    }),
  );
  planche.catch(() => (planche = null));
  return planche;
}

interface PosePhoto {
  dx: number;
  dy: number;
  px: number;
  n: number;
}
/** L'écran à la fin d'une étape : cadrage, victoires de chaque île, place des photos. */
interface Etat {
  s: number;
  cx: number;
  cy: number;
  gagne: number[];
  date: string[];
  recentes: number[];
  /** Par île sur la carte ; par étape dans l'aperçu, où une île qui regagne porte plusieurs photos. */
  photos: Record<number, PosePhoto>;
  routes: number[];
  quai: number;
}
type Rect = [number, number, number, number];
const commun = (a: Rect, b: Rect) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

export class CarteJournal {
  private readonly g: CanvasRenderingContext2D;
  private readonly N: number;
  private readonly calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private tailles: Taille[] | null = null;
  private readonly cliches: Record<string, HTMLCanvasElement | null> = {};
  private noms: [string, number][] = [];
  private etats: Etat[] = [];
  private zones: [number, number, number, number, number][] = [];
  private W = 0;
  private H = 0;
  private dpr = 1;
  private haut = 0;
  private bas = 0;
  private t: number;
  private but: number;
  private mode: Mode = '';
  private choisie: number | null = null;
  private vitesse = 0;
  private avantT = 0;
  private image = 0;
  private etape = -1;
  private readonly taille: ResizeObserver;
  private fini = false;

  constructor(private readonly cv: HTMLCanvasElement, private readonly v: Voyage, private readonly o: Options) {
    this.g = cv.getContext('2d')!;
    this.N = v.etapes.length;
    this.t = this.but = this.N;
    this.taille = new ResizeObserver(() => this.mesurer());
    this.taille.observe(cv);
    if (!o.apercu) cv.addEventListener('click', this.toucher);
    void Promise.all([chargerPlanche(), document.fonts.load('700 14px Rubik').catch(() => [])]).then(([p]) => {
      this.tailles = p;
      // Les étiquettes se mesurent avec la vraie police
      this.noms = [];
      if (this.W) this.composer();
      this.demander();
    }, () => undefined);
  }

  detruire(): void {
    this.fini = true;
    cancelAnimationFrame(this.image);
    this.taille.disconnect();
    this.cv.removeEventListener('click', this.toucher);
  }

  // ---- Le temps
  aller(n: number): void {
    this.but = borne(Math.round(n), 1, this.N);
    if (this.calme) this.t = this.but;
    this.changer('va');
  }
  /** Une étape plus loin (`1`) ou en arrière (`-1`), même pendant un trajet. */
  pas(d: 1 | -1): void {
    this.aller((this.mode === 'va' ? this.but : d < 0 ? Math.ceil(this.t) : Math.floor(this.t)) + d);
  }
  defiler(m: 'retour' | 'lire'): void {
    if (this.mode === m) this.aller(m === 'retour' ? Math.floor(this.t) : Math.ceil(this.t));
    else this.changer(m);
  }
  glisser(t: number): void {
    this.t = borne(t, 1, this.N);
    this.vitesse = 0;
    this.changer('');
  }
  fermer(): void {
    this.choisie = null;
    this.o.onIle?.(null);
    this.demander();
  }
  mesurer(): void {
    const b = this.cv.getBoundingClientRect();
    if (!b.width || !b.height) return;
    this.W = b.width;
    this.H = b.height;
    this.dpr = Math.min(3, devicePixelRatio || 1);
    this.cv.width = Math.round(this.W * this.dpr);
    this.cv.height = Math.round(this.H * this.dpr);
    this.haut = this.o.haut?.() ?? 0;
    this.bas = this.o.bas?.() ?? 0;
    this.composer();
    this.dessiner();
  }

  private changer(m: Mode): void {
    if (m !== this.mode) {
      this.mode = m;
      this.o.onMode?.(m);
    }
    this.demander();
  }
  private demander(): void {
    if (this.image || this.fini) return;
    this.avantT = performance.now();
    this.image = requestAnimationFrame(this.avancer);
  }
  private readonly avancer = (maintenant: number) => {
    this.image = 0;
    const dt = Math.min(0.25, (maintenant - this.avantT) / 1000 || 0.016);
    this.avantT = maintenant;
    const av = this.t;
    if (this.mode === 'retour') this.t = Math.max(1, av - dt * 7);
    else if (this.mode === 'lire') this.t = Math.min(this.N, av + dt * 0.95);
    else if (this.mode === 'va') {
      const d = this.but - av;
      const v = Math.max(0.85, Math.abs(d) > 1.01 ? Math.abs(d) * 1.6 : 0);
      this.t = Math.abs(d) <= v * dt ? this.but : av + Math.sign(d) * v * dt;
    }
    this.vitesse = (this.t - av) / dt;
    if ((this.mode === 'retour' && this.t <= 1) || (this.mode === 'lire' && this.t >= this.N) || (this.mode === 'va' && this.t === this.but)) {
      this.vitesse = 0;
      this.mode = '';
      this.o.onMode?.('');
    }
    this.dessiner();
    if (this.mode && !this.image) this.image = requestAnimationFrame(this.avancer);
  };

  private readonly toucher = (e: MouseEvent) => {
    const b = this.cv.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    const z = this.zones.map(([i, a, o, r]) => [i, Math.hypot(x - a, y - o) / r]).filter((q) => q[1] < 1.15).sort((a, c) => a[1] - c[1])[0];
    if (!z) {
      if (this.choisie !== null) this.fermer();
      return;
    }
    this.choisie = z[0];
    this.t = Math.round(this.t);
    this.vitesse = 0;
    this.changer('');
    this.o.onIle?.(z[0]);
  };

  // ---- La mise en page de chaque étape
  private composer(): void {
    const { v, W, H, haut, bas } = this;
    const { apercu } = this.o;
    this.etats = [];
    const gagne: number[][] = v.iles.map(() => []);
    for (let k = 0; k < this.N; k++) {
      gagne[v.etapes[k].q].push(k);
      const vues = v.iles.map((_, i) => i).filter((i) => gagne[i].length);
      const recentes: number[] = [];
      const semaines = [k, k - 1, k - 2].filter((j) => j >= 0);
      for (let j = k; j >= (apercu ? Math.max(0, k - 2) : 0) && recentes.length < 4; j--) if (!recentes.includes(v.etapes[j].q)) recentes.push(v.etapes[j].q);
      const large = apercu ? recentes : vues;
      const xs = large.map((i) => v.iles[i].x);
      const ys = large.map((i) => v.iles[i].y);
      const [x0, x1, y0, y1] = [Math.min(...xs) - 0.62, Math.max(...xs) + 0.62, Math.min(...ys) - 0.66, Math.max(...ys) + 0.5];
      const ph = H - haut - bas;
      const s = Math.min((W - 12) / (x1 - x0), (ph - 16) / (y1 - y0), 158);
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const ec = ([x, y]: Point): Point => [W / 2 + (x - cx) * s, haut + ph / 2 + (y - cy) * s];
      const lieu = (i: number) => ec([v.iles[i].x, v.iles[i].y]);
      const e: Etat = {
        s, cx, cy, recentes, photos: {}, routes: [], quai: 0,
        gagne: gagne.map((l) => l.length),
        date: gagne.map((l) => (l.length ? v.etapes[l[l.length - 1]].date : '')),
      };
      for (let j = k; j > Math.max(0, k - (apercu ? 2 : 3)); j--) if (v.etapes[j].route) e.routes.push(j);
      for (let j = k; j > 0 && !e.quai; j--) if (v.etapes[j].route) e.quai = j;
      this.etats.push(e);
      if (apercu && k < this.N - 1) continue;

      // Chaque photo cherche la place qui cache le moins : îles, trajets, autres photos
      const cadre = [10, haut + 14, W - 14, H - bas - 6];
      const prises: Rect[] = [];
      const moi = v.iles.findIndex((i) => i.id === this.o.moi);
      if (moi >= 0 && gagne[moi].length) {
        const [x, y] = lieu(moi);
        prises.push([x - 34, y + 0.3 * s - 4, x + 34, y + 0.3 * s + 40]);
      }
      const traces = e.routes.map((j) => v.etapes[j].route!.map(ec));
      const fin = v.etapes[e.quai].route;
      const port = fin ? ec(fin[fin.length - 1]) : null;
      (apercu ? semaines : recentes).forEach((cle, n) => {
        const i = apercu ? v.etapes[cle].q : cle;
        const c = lieu(i);
        const px = Math.round(n ? borne(0.56 * s, 56, 92) : borne(0.8 * s, 88, 124));
        const l = Math.max(px + 10, this.nom(i)[1]);
        const h = px + BAS;
        const av = k ? this.etats[k - 1].photos[i] : undefined;
        let mieux: { note: number; X: number; Y: number; b: Rect } | null = null;
        for (let a = 0; a < 28; a++)
          for (const d of [1, 1.25]) {
            const q = (a / 28) * 2 * Math.PI;
            const X = borne(c[0] + Math.cos(q) * (0.3 * s + l / 2) * d, cadre[0] + l / 2, cadre[2] - l / 2);
            const Y = borne(c[1] - 0.12 * s + Math.sin(q) * (0.3 * s + h / 2) * d, cadre[1] + h / 2, cadre[3] - h / 2);
            const b: Rect = [X - l / 2, Y - h / 2, X + l / 2, Y + h / 2];
            let note = (d - 1) * l * h * 0.5;
            for (const j of vues) {
              const p = lieu(j);
              const r = recentes.indexOf(j);
              const z = (r === 0 ? 1 : r > 0 ? 0.84 : 0.66) * s;
              note += commun(b, [p[0] - 0.36 * z, p[1] - 0.52 * z, p[0] + 0.36 * z, p[1] + 0.22 * z]) * (j === i ? 3.5 : r >= 0 ? 4 : 1.1);
            }
            for (const p of prises) note += 9 * commun(b, p);
            traces.forEach((r, j) => {
              note += (l * h * [2.2, 1.3, 0.7][j] * r.filter((p) => p[0] > b[0] - 3 && p[0] < b[2] + 3 && p[1] > b[1] - 3 && p[1] < b[3] + 3).length) / r.length;
            });
            if (port && port[0] > b[0] - 24 && port[0] < b[2] + 24 && port[1] > b[1] - 12 && port[1] < b[3] + 26) note += l * h * 0.8;
            if (av) note += Math.hypot(X - c[0] - av.dx, Y - c[1] - av.dy) * l * 0.12;
            if (!mieux || note < mieux.note) mieux = { note, X, Y, b };
          }
        prises.push(mieux!.b);
        e.photos[cle] = { dx: mieux!.X - c[0], dy: mieux!.Y - c[1], px, n };
      });
    }
  }

  // ---- Dessin
  private rond(x: number, y: number, l: number, h: number, r: number): void {
    this.g.beginPath();
    // `roundRect` manque aux téléphones de 2022 : des coins droits suffisent
    if (this.g.roundRect) this.g.roundRect(x, y, l, h, r);
    else this.g.rect(x, y, l, h);
  }
  private texte(s: string, x: number, y: number, taille: number, ton: string): void {
    const { g } = this;
    g.fillStyle = ton;
    g.font = `700 ${taille}px Rubik, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s, x, y);
  }
  private pastille(x: number, y: number, n: number): void {
    this.g.fillStyle = ROUGE;
    this.g.beginPath();
    this.g.arc(x, y, 10, 0, 7);
    this.g.fill();
    this.texte(String(n), x, y + 1, 14, '#fff');
  }

  private vagues(s: number, cx: number, cy: number, mil: number): void {
    const { g, W, H } = this;
    const n = Math.log2(s / 30);
    const base = Math.floor(n);
    for (const [niv, al] of [[base, 1 - (n - base)], [base + 1, n - base]]) {
      const p = 44 / (30 * 2 ** niv);
      g.globalAlpha = al * 0.75;
      g.fillStyle = '#a5e3e4';
      for (let i = Math.floor((cx - W / 2 / s) / p); i <= (cx + W / 2 / s) / p; i++)
        for (let j = Math.floor((cy - mil / s) / p); j <= (cy + (H - mil) / s) / p; j++) {
          const r = alea(i + niv * 37, j);
          if (r >= 0.5) g.fillRect(W / 2 + (i + alea(j, i)) * p * s - cx * s, mil + (j + alea(i, j + 9)) * p * s - cy * s, 5 + r * 5, 1.5);
        }
    }
    g.globalAlpha = 1;
  }

  private ile(i: number, x: number, y: number, z: number, pale: number): void {
    if (z < 2 || !this.tailles) return;
    const v = z / CASE.u;
    const besoin = CASE.l * v * this.dpr;
    const T = [...this.tailles].reverse().find((q) => q.k * CASE.l >= besoin) ?? this.tailles[0];
    const c = i % CASE.n;
    const dessine = (img: HTMLCanvasElement) =>
      this.g.drawImage(img, (c % 4) * CASE.l * T.k, Math.floor(c / 4) * CASE.h * T.k, CASE.l * T.k, CASE.h * T.k, x - (CASE.l * v) / 2, y - (CASE.h * v) / 2, CASE.l * v, CASE.h * v);
    if (pale < 1) dessine(T.vif);
    if (pale > 0) {
      this.g.globalAlpha = pale;
      dessine(T.pale);
      this.g.globalAlpha = 1;
    }
  }

  /** Le pseudo du gagnant et la largeur de son étiquette. Un pseudo très long est coupé. */
  private nom(i: number): [string, number] {
    if (!this.noms[i]) {
      const { g } = this;
      g.font = '700 13px Rubik, sans-serif';
      const entier = `@${this.v.iles[i].pseudo}`;
      let s = entier;
      for (let n = entier.length - 1; g.measureText(s).width > 130; n--) s = `${entier.slice(0, n)}…`;
      this.noms[i] = [s, Math.ceil(g.measureText(s).width) + 12];
    }
    return this.noms[i];
  }

  /** La photo de l'île, demandée la première fois qu'on la voit. `fois` : une autre pose, quand la même île en porte plusieurs. */
  private cliche(i: number, fois: number): HTMLCanvasElement | null {
    const cle = `${i}-${fois}`;
    if (this.cliches[cle] === undefined) {
      this.cliches[cle] = null;
      const { id, avatar } = this.v.iles[i];
      photoJournal(id, avatar, i, fois).then((c) => {
        this.cliches[cle] = c;
        this.demander();
      }, () => undefined);
    }
    return this.cliches[cle];
  }

  private photo(i: number, x: number, y: number, px: number, k: number, date: string, une: number, pile: number, eclair: number, fois = 0): void {
    const { g, dpr } = this;
    const l = px + 10;
    const h = px + BAS;
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    g.rotate(((alea(i + fois * 7, 3) - 0.5) * 9 * Math.PI) / 180);
    g.shadowColor = 'rgba(20,40,70,.45)';
    g.shadowBlur = 7 * dpr;
    g.shadowOffsetY = 2 * dpr;
    for (let q = Math.min(pile, 3) - 1; q > 0; q--) {
      g.save();
      g.rotate(q % 2 ? 0.11 : -0.1);
      g.fillStyle = '#f0e6d0';
      this.rond(-l / 2, -h / 2, l, h, 2);
      g.fill();
      g.restore();
    }
    if (une > 0) {
      const b = 3.5 * une;
      g.fillStyle = OR;
      this.rond(-l / 2 - b, -h / 2 - b, l + 2 * b, h + 2 * b, 4);
      g.fill();
      g.shadowColor = 'transparent';
    }
    g.fillStyle = '#fffdf6';
    this.rond(-l / 2, -h / 2, l, h, 2);
    g.fill();
    g.shadowColor = 'transparent';
    const c = this.cliche(i, fois);
    if (c) g.drawImage(c, -px / 2, -h / 2 + 5, px, px);
    else {
      g.fillStyle = '#cfe6d6';
      g.fillRect(-px / 2, -h / 2 + 5, px, px);
    }
    if (eclair > 0) {
      g.globalAlpha = eclair;
      g.fillStyle = '#fff';
      g.fillRect(-px / 2, -h / 2 + 5, px, px);
      g.globalAlpha = 1;
    }
    const [nom, large] = this.nom(i);
    g.fillStyle = OR;
    this.rond(-large / 2, -h / 2 + px - 6, large, 20, 3);
    g.fill();
    this.texte(nom, 0, -h / 2 + px + 5, 13, NUIT);
    this.texte(jour(date, true), 0, h / 2 - 11, px < 64 ? 13 : 15, NUIT);
    if (pile > 1) this.pastille(l / 2 - 1, -h / 2 + 1, pile);
    g.restore();
  }

  private ferry(x: number, y: number, k: number, vers: number): void {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.scale(k * vers, k);
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.strokeStyle = NUIT;
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.beginPath();
    g.ellipse(0, 7, 21, 5, 0, 0, 7);
    g.fill();
    for (const [d, c] of [['M-9-10H8v9H-9z', '#fff'], ['M-2-18h6v8h-6z', OR], ['M-18-2h36l-7 10h-23z', ROUGE]]) {
      const p = new Path2D(d);
      g.fillStyle = c;
      g.fill(p);
      g.stroke(p);
    }
    g.stroke(new Path2D('M-5-7h3M2-7h3'));
    g.restore();
  }

  /** La route jusqu'à la distance `d`, en courbes douces. */
  private tracer(r: Etape, d: number, X: (x: number) => number, Y: (y: number) => number): void {
    const { g } = this;
    const p = r.route!.map(([x, y]): Point => [X(x), Y(y)]);
    const l = r.longueurs;
    g.beginPath();
    g.moveTo(...p[0]);
    for (let i = 1; i < p.length; i++) {
      if (l[i] > d) {
        const x = (d - l[i - 1]) / (l[i] - l[i - 1]);
        g.lineTo(mix(p[i - 1][0], p[i][0], x), mix(p[i - 1][1], p[i][1], x));
        return;
      }
      const n = p[i + 1];
      if (n && l[i + 1] <= d) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + n[0]) / 2, (p[i][1] + n[1]) / 2);
      else g.lineTo(...p[i]);
    }
  }
  /** Où est le ferry à la distance `d`, et son sens. */
  private surRoute(r: Etape, d: number): [number, number, number] {
    const p = r.route!;
    const l = r.longueurs;
    let i = 1;
    while (i < p.length - 1 && l[i] < d) i++;
    const x = borne((d - l[i - 1]) / (l[i] - l[i - 1] || 1), 0, 1);
    return [mix(p[i - 1][0], p[i][0], x), mix(p[i - 1][1], p[i][1], x), p[i][0] >= p[i - 1][0] ? 1 : -1];
  }
  private aQuai(j: number): [number, number, number] {
    const r = this.v.etapes[j];
    if (!r.route) return [this.v.iles[this.v.etapes[0].q].x + 0.1, this.v.iles[this.v.etapes[0].q].y + 0.5, 1];
    return this.surRoute(r, r.longueurs[r.longueurs.length - 1] - 0.1);
  }

  private dessiner(): void {
    const { g, v, W, H, haut, bas, N, t, dpr, etats } = this;
    if (!etats.length) return;
    // `f` : où l'on en est du trajet de l'étape `k` vers la suivante
    const k = borne(Math.floor(t - 1 + 1e-6), 0, N - 1);
    const f = k === N - 1 ? 0 : borne(t - 1 - k, 0, 1);
    const A = etats[k];
    const B = etats[Math.min(k + 1, N - 1)];
    const S = v.etapes;
    const suivante = S[k + 1];
    const c = phase(f, 0, 0.75);
    const s = Math.exp(mix(Math.log(A.s), Math.log(B.s), c));
    const cx = mix(A.cx, B.cx, c);
    const cy = mix(A.cy, B.cy, c);
    const mil = haut + (H - haut - bas) / 2;
    const X = (x: number) => W / 2 + (x - cx) * s;
    const Y = (y: number) => mil + (y - cy) * s;
    const tard = phase(f, 0.1, 0.85);
    const arrive = f >= 0.8;
    const E = arrive ? B : A;
    const e = borne((s / 75) ** 0.5, 0.9, 1.5);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = MER;
    g.fillRect(0, 0, W, H);
    this.vagues(s, cx, cy, mil);

    // Les îles, du fond vers l'avant
    this.zones = [];
    const rang = (q: Etat, i: number): [number, number] | null => {
      const r = q.recentes.indexOf(i);
      return !q.gagne[i] ? null : r === 0 ? [1, 0] : r > 0 ? [0.84, 0] : [0.66, 1];
    };
    for (const i of v.iles.map((_, n) => n).sort((a, b) => v.iles[a].y - v.iles[b].y)) {
      const b = rang(B, i);
      if (!b) continue;
      const a = rang(A, i);
      let z: number;
      let p: number;
      if (a) {
        z = mix(a[0], b[0], tard);
        p = mix(a[1], b[1], tard);
      } else {
        if (!f) continue;
        const o = phase(f, 0, 0.3);
        z = o * (1 + 0.18 * Math.sin(o * Math.PI));
        p = 0;
      }
      if (i === this.choisie) {
        z = Math.max(z, 1);
        p = 0;
      }
      const x = X(v.iles[i].x);
      const y = Y(v.iles[i].y);
      this.ile(i, x, y, z * s, p);
      this.zones.push([i, x, y, Math.max(22, 0.42 * z * s), z * s]);
    }

    // Les trois derniers trajets : le plus récent est le plus marqué
    const poids = (q: Etat, j: number) => [1, 0.62, 0.34][q.routes.indexOf(j)] ?? 0;
    const traj = suivante?.route && f ? phase(f, 0.08, 0.8) : 0;
    g.lineCap = 'round';
    for (const j of [...new Set([...A.routes, ...(f ? B.routes : [])])].sort((a, b) => a - b)) {
      const neuf = j === k + 1;
      const al = neuf ? 1 : mix(poids(A, j), poids(B, j), f ? tard : 0);
      if (al < 0.02 || (neuf && !traj)) continue;
      const l = S[j].longueurs;
      g.globalAlpha = al;
      this.tracer(S[j], l[l.length - 1] * (neuf ? traj : 1), X, Y);
      g.strokeStyle = NUIT;
      g.lineWidth = 5.2 * e;
      g.setLineDash([]);
      g.stroke();
      g.strokeStyle = '#fff';
      g.lineWidth = 2.5 * e;
      g.setLineDash([7 * e, 6 * e]);
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
    }
    let F = this.aQuai(A.quai);
    if (suivante?.route && f > 0.04) {
      const l = suivante.longueurs;
      const n = this.surRoute(suivante, mix(0, l[l.length - 1] - 0.1, traj));
      const x = Math.min(1, traj / 0.12);
      F = [mix(F[0], n[0], x), mix(F[1], n[1], x), n[2]];
    }

    // Les photos se prennent une par une : la plus récente, la plus grande, passe d'abord
    this.cliche(S[k].q, 0);
    // L'aperçu : une photo par semaine, la plus récente au-dessus
    if (this.o.apercu)
      for (const j of [k - 2, k - 1, k]) {
        const p = A.photos[j];
        if (!p) continue;
        const i = S[j].q;
        const fois = S.slice(j + 1, k + 1).filter((q) => q.q === i).length;
        this.photo(i, X(v.iles[i].x) + p.dx, Y(v.iles[i].y) + p.dy, p.px, 1, S[j].date, p.n ? 0 : 1, 1, 0, fois);
      }

    // Les dernières photos ; la nouvelle tombe quand le ferry est arrivé
    const la = S[Math.min(k + 1, N - 1)].q;
    const ids = this.o.apercu ? [] : [...new Set([...[...A.recentes].reverse(), ...(f ? [la] : [])])].sort((a, b) => Number(a === la && f > 0) - Number(b === la && f > 0));
    for (const [i, x, y, , z] of this.zones) if (!this.o.apercu && E.gagne[i] > 1 && !ids.includes(i)) this.pastille(x + z * 0.36, y - z * 0.44, E.gagne[i]);
    for (const i of ids) {
      const a = A.photos[i];
      const b = f ? B.photos[i] : a;
      const x = X(v.iles[i].x);
      const y = Y(v.iles[i].y);
      if (a && b) {
        const q = phase(f, 0.05, 0.8);
        const pop = i === la && f ? Math.sin(phase(f, 0.8, 1) * Math.PI) * 0.12 : 0;
        const une = mix(a.n ? 0 : 1, b.n ? 0 : 1, f ? phase(f, 0.7, 0.95) : 0);
        this.photo(i, x + mix(a.dx, b.dx, q), y + mix(a.dy, b.dy, q), Math.round(mix(a.px, b.px, q)), 1 + pop, E.date[i], une, E.gagne[i], i === la && arrive && f ? 1 - phase(f, 0.8, 0.98) : 0);
      } else if (a) {
        const q = phase(f, 0, 0.4);
        if (q < 1) this.photo(i, x + a.dx * (1 - q), y + a.dy * (1 - q), a.px, 1 - q, A.date[i], 0, A.gagne[i], 0);
      } else if (b && arrive) {
        const q = phase(f, 0.8, 1);
        this.photo(i, x + b.dx, y + b.dy, b.px, 0.5 + 0.5 * q + 0.12 * Math.sin(q * Math.PI), B.date[i], 1, B.gagne[i], 1 - q);
      }
    }
    this.ferry(X(F[0]), Y(F[1]), 0.95 * e, F[2]);

    const moi = v.iles.findIndex((i) => i.id === this.o.moi);
    if (moi >= 0 && (A.gagne[moi] || (B.gagne[moi] && f > 0.3))) {
      const x = X(v.iles[moi].x);
      let y = Y(v.iles[moi].y) + 0.3 * s + 9;
      // Le ferry amarré juste là : l'étiquette passe dessous
      if (Math.abs(X(F[0]) - x) < 54 && Math.abs(Y(F[1]) - y) < 26) y = Y(F[1]) + 26;
      g.fillStyle = NUIT;
      this.rond(x - 32, y - 11, 64, 22, 11);
      g.fill();
      this.texte('Ton île', x, y + 1, 14, '#fff');
    }

    // Rembobinage : le défaut d'image d'une vieille cassette
    if (this.vitesse < -3 && !this.calme) {
      const q = performance.now() / 420;
      g.fillStyle = 'rgba(255,255,255,.28)';
      for (const o of [0, 0.43, 0.7]) {
        const y = haut + ((((o - q) % 1) + 1) % 1) * (H - haut - bas);
        g.fillRect(0, y, W, 9);
        for (let n = 0; n < 16; n++) g.fillRect(alea(n, Math.floor(q * 30)) * W, y + alea(Math.floor(q * 30), n) * 13, 30, 2);
      }
    }
    const w = arrive ? Math.min(k + 1, N - 1) : k;
    if (w !== this.etape) {
      this.etape = w;
      this.o.onEtape?.(w);
    }
    this.o.onTemps?.(t);
  }
}
