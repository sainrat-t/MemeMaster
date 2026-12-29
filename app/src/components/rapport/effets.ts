/** Tickets, étincelles, pop-corn et flammes du Tape Report : un seul canvas 2D, arrêté quand il est vide. */

type Forme = 'ticket' | 'etincelle' | 'popcorn' | 'braise';

interface Grain {
  forme: Forme;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  taille: number;
  age: number;
  vie: number;
  ton: string;
  /** Vol vers un compteur : départ, arrivée, hauteur de l'arc. */
  vol?: { x0: number; y0: number; x1: number; y1: number; arc: number };
}

const alea = (a: number, b: number) => a + Math.random() * (b - a);
const MAX = 420;

export class Effets {
  private grains: Grain[] = [];
  private feux: { zone: () => DOMRect | null; force: number }[] = [];
  private raf = 0;
  private avant = 0;
  private readonly c: CanvasRenderingContext2D;
  private readonly tons: Record<string, string>;
  private readonly taille: ResizeObserver;

  constructor(private readonly toile: HTMLCanvasElement) {
    this.c = toile.getContext('2d')!;
    const css = getComputedStyle(toile);
    const lire = (n: string) => css.getPropertyValue(n).trim();
    this.tons = {
      jetons: lire('--icon-teal'), papier: lire('--icon-cream'), multi: lire('--icon-coral'), or: lire('--icon-yellow'),
      f1: lire('--flame-1'), f2: lire('--flame-2'), f3: lire('--flame-3'),
    };
    this.taille = new ResizeObserver(() => this.ajuster());
    this.taille.observe(toile);
    this.ajuster();
  }

  private ajuster(): void {
    const d = Math.min(2, window.devicePixelRatio || 1);
    this.toile.width = this.toile.clientWidth * d;
    this.toile.height = this.toile.clientHeight * d;
    this.c.setTransform(d, 0, 0, d, 0, 0);
  }

  private local(r: DOMRect): { x: number; y: number } {
    const t = this.toile.getBoundingClientRect();
    return { x: r.left - t.left + r.width / 2, y: r.top - t.top + r.height / 2 };
  }

  private ajouter(g: Partial<Grain> & Pick<Grain, 'forme' | 'x' | 'y' | 'ton'>): void {
    if (this.grains.length >= MAX) return;
    this.grains.push({ vx: 0, vy: 0, rot: alea(0, 6.3), vr: alea(-7, 7), taille: 8, age: 0, vie: 0.8, ...g });
    if (!this.raf) {
      this.avant = performance.now();
      this.raf = requestAnimationFrame(this.pas);
    }
  }

  /** Gerbe à l'endroit d'un gain. */
  eclat(de: DOMRect, genre: 'jetons' | 'multi' | 'or', n = 12): void {
    const { x, y } = this.local(de);
    for (let i = 0; i < n; i++) {
      const a = alea(0, Math.PI * 2);
      const v = alea(90, 300);
      this.ajouter({
        forme: genre === 'jetons' ? 'ticket' : 'etincelle', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 110,
        ton: this.tons[i % 3 ? genre : 'papier'], taille: alea(5, 9), vie: alea(0.45, 0.8),
      });
    }
  }

  /** Les tickets, ou les étincelles, filent de la cassette au compteur. */
  voler(de: DOMRect, vers: DOMRect, genre: 'jetons' | 'multi', n = 5): void {
    const a = this.local(de);
    const b = this.local(vers);
    for (let i = 0; i < n; i++) {
      this.ajouter({
        forme: genre === 'jetons' ? 'ticket' : 'etincelle', x: a.x, y: a.y, ton: this.tons[i % 2 ? 'papier' : genre], taille: alea(7, 11),
        age: -i * 0.035, vie: 0.34, vol: { x0: a.x + alea(-12, 12), y0: a.y, x1: b.x + alea(-24, 24), y1: b.y, arc: alea(20, 80) * (i % 2 ? 1 : -1) },
      });
    }
  }

  /** Le public lance son pop-corn. */
  popcorn(n = 70): void {
    const { clientWidth: l, clientHeight: h } = this.toile;
    for (let i = 0; i < n; i++) {
      this.ajouter({
        forme: 'popcorn', x: alea(0, l), y: h + 14, vx: alea(-90, 90), vy: -alea(h * 0.75, h * 1.45), age: -alea(0, 0.5),
        ton: this.tons[i % 4 ? 'papier' : 'or'], taille: alea(6, 11), vie: 2.8,
      });
    }
  }

  /** La pellicule brûle au-dessus de ces blocs ; force de 0 à 1. */
  feu(feux: { zone: () => DOMRect | null; force: number }[]): void {
    this.feux = feux;
    if (feux.length && !this.raf) {
      this.avant = performance.now();
      this.raf = requestAnimationFrame(this.pas);
    }
  }

  private readonly pas = (t: number): void => {
    const dt = Math.min(0.04, (t - this.avant) / 1000);
    this.avant = t;
    this.c.clearRect(0, 0, this.toile.clientWidth, this.toile.clientHeight);
    this.attiser(t / 1000, dt);
    this.grains = this.grains.filter((g) => this.vivre(g, dt));
    this.raf = this.grains.length || this.feux.length ? requestAnimationFrame(this.pas) : 0;
  };

  /** Des langues de feu dessinées en trois couches, comme le reste du village, et quelques braises. */
  private attiser(t: number, dt: number): void {
    const { c } = this;
    const cadre = this.toile.getBoundingClientRect();
    for (const f of this.feux) {
      const z = f.zone();
      if (!z || !z.width) continue;
      const [x0, larg, pied] = [z.left - cadre.left + 13, z.width - 26, z.top - cadre.top + 3];
      for (const [k, ton] of [this.tons.f1, this.tons.f2, this.tons.f3].entries()) {
        const n = Math.max(3, Math.round(larg / (30 + k * 3)));
        const pas = larg / n;
        c.fillStyle = ton;
        c.beginPath();
        c.moveTo(x0, pied);
        for (let i = 0; i < n; i++) {
          const g = x0 + i * pas;
          const bord = 0.55 + 0.45 * Math.sin(((i + 0.5) / n) * Math.PI);
          const vif = 0.62 + 0.24 * Math.sin(t * 8.3 + i * 1.9 + k * 2.1) + 0.14 * Math.sin(t * 13.7 + i * 3.7 + k);
          const h = (34 + f.force * 58) * (1 - k * 0.29) * bord * vif;
          const pointe = g + pas / 2 + Math.sin(t * 5.1 + i * 2.3 + k) * pas * 0.32;
          c.bezierCurveTo(g - pas * 0.06, pied - h * 0.5, pointe - pas * 0.12, pied - h * 0.55, pointe, pied - h);
          c.bezierCurveTo(pointe + pas * 0.04, pied - h * 0.6, g + pas * 1.08, pied - h * 0.45, g + pas, pied - 2);
        }
        c.lineTo(x0 + larg, pied);
        c.closePath();
        c.fill();
      }
      if (Math.random() < dt * (5 + f.force * 14)) {
        this.ajouter({
          forme: 'braise', x: x0 + alea(0, larg), y: pied - 18, vx: alea(-26, 26), vy: -alea(90, 190),
          ton: this.tons[Math.random() < 0.5 ? 'f2' : 'f3'], taille: alea(2, 4.5), vie: alea(0.6, 1.1),
        });
      }
    }
  }

  private vivre(g: Grain, dt: number): boolean {
    g.age += dt;
    if (g.age < 0) return true;
    const u = g.age / g.vie;
    if (u >= 1) return false;
    if (g.vol) {
      const e = u * u;
      g.x = g.vol.x0 + (g.vol.x1 - g.vol.x0) * e + Math.sin(u * Math.PI) * g.vol.arc;
      g.y = g.vol.y0 + (g.vol.y1 - g.vol.y0) * e;
    } else {
      if (g.forme !== 'braise') g.vy += (g.forme === 'popcorn' ? 1050 : 620) * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
    }
    g.rot += g.vr * dt;
    this.peindre(g, u);
    return true;
  }

  private peindre(g: Grain, u: number): void {
    const { c } = this;
    const k = g.taille;
    c.save();
    c.translate(g.x, g.y);
    c.rotate(g.rot);
    c.globalAlpha = u > 0.7 && !g.vol ? (1 - u) / 0.3 : 1;
    c.fillStyle = g.ton;
    c.beginPath();
    if (g.forme === 'braise') c.arc(0, 0, k * (1 - u * 0.6), 0, 7);
    else if (g.forme === 'ticket') c.roundRect(-k * 0.8, -k * 0.5, k * 1.6, k, 2);
    else if (g.forme === 'popcorn') for (const [x, y] of [[-0.45, 0], [0.45, 0.1], [0, -0.5], [0.05, 0.45]]) {
      c.moveTo(x * k + k * 0.55, y * k);
      c.arc(x * k, y * k, k * 0.55, 0, 7);
    } else {
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? k * 0.32 : k * (1 - u * 0.5);
        c.lineTo(Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r);
      }
    }
    c.fill();
    c.restore();
  }

  detruire(): void {
    cancelAnimationFrame(this.raf);
    this.taille.disconnect();
    this.grains = [];
    this.feux = [];
  }
}
