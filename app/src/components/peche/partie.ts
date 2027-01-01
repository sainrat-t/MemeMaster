/**
 * Une descente du ver, sans dessin ni DOM : grille, coraux, poissons, zone d'attraction, ligne.
 *
 * Le joueur est l'appât. Un poisson qui le voit le poursuit, et le premier qui l'attrape est la prise : on esquive
 * donc les petits pour aller chercher les rares, un étage plus bas à chaque trou dans le fond.
 * Deux étages par rareté. Plus on descend, plus les poissons sont nombreux, vifs et rapides.
 * Immobile, le ver danse et sa zone d'attraction grandit. En mouvement, elle se resserre.
 */
import { ESPECES, RARETES, type Espece } from './poissons';

export const N = 20;
export const PAR_NIVEAU = 2;
export const ETAGES = RARETES.length * PAR_NIVEAU;
/** La rareté d'un étage. */
export const niveauDe = (n: number): number => Math.floor(n / PAR_NIVEAU);
export const BRINS = 3;
/** Cases par seconde. */
export const VITESSE_VER = 6.5;
export const ZONE_MIN = 2.4;
export const ZONE_MAX = 6.2;
/** Le temps qu'un poisson met à se décider : assez pour l'éviter, de moins en moins vers le fond. */
const surprise = (n: number): number => 0.42 - n * 0.01;
/** Plus vif à chaque étage, mais toujours un peu moins rapide que le ver. */
const allure = (e: Espece, n: number): number => Math.min(6.3, e.vitesse * (1 + n * 0.012));
const DESCENTE = 0.62;

export type Dir = 'haut' | 'bas' | 'gauche' | 'droite';
export const PAS: Record<Dir, [number, number]> = { haut: [0, -1], bas: [0, 1], gauche: [-1, 0], droite: [1, 0] };

export type EtatPoisson = 'nage' | 'surpris' | 'chasse' | 'souffle';
export interface Poisson {
  espece: Espece;
  /** Case quittée, case visée, et l'avancée entre les deux. */
  ox: number;
  oy: number;
  cx: number;
  cy: number;
  u: number;
  sens: 1 | -1;
  etat: EtatPoisson;
  t: number;
  /** Direction de sa promenade. */
  vx: number;
  phase: number;
}

export interface Etage {
  n: number;
  /** 0 : eau, 1 à 3 : corail (trois formes), 4 : fond rocheux. */
  cases: Uint8Array;
  /** Colonne d'arrivée du ver, tout en haut. */
  entree: number;
  poissons: Poisson[];
}

export type Evenement =
  | { genre: 'pas' }
  | { genre: 'corail'; brins: number }
  | { genre: 'repere' }
  | { genre: 'etage'; n: number; rare: Espece | null }
  | { genre: 'prise'; espece: Espece }
  | { genre: 'casse' };

/** Tirage reproductible. */
export function tirage(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const idx = (x: number, y: number) => y * N + x;
const dedans = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N;

/** Toutes les cases d'eau qu'on peut rejoindre depuis celle-ci. */
export function atteignables(cases: Uint8Array, x: number, y: number): Uint8Array {
  const vu = new Uint8Array(N * N);
  const file = [[x, y]];
  vu[idx(x, y)] = 1;
  while (file.length) {
    const [a, b] = file.pop()!;
    for (const [dx, dy] of Object.values(PAS)) {
      const [p, q] = [a + dx, b + dy];
      if (!dedans(p, q) || vu[idx(p, q)] || cases[idx(p, q)]) continue;
      vu[idx(p, q)] = 1;
      file.push([p, q]);
    }
  }
  return vu;
}

/** Un exceptionnel est long : il reste à deux cases des bords, pour qu'on le voie en entier. */
const auLarge = (x: number): boolean => x >= 2 && x <= N - 3;

/** `rare` : le poisson exceptionnel de cet étage, s'il est là cette fois. */
export function creerEtage(n: number, entree: number, r: () => number, rare?: Espece): Etage {
  const fond = n < ETAGES - 1;
  let cases = new Uint8Array(N * N);
  for (let essai = 0; essai < 40; essai++) {
    cases = new Uint8Array(N * N);
    // Le fond : deux rangées de roche, percées d'un ou deux trous
    for (let x = 0; x < N; x++) {
      cases[idx(x, N - 1)] = 4;
      if (r() < 0.55) cases[idx(x, N - 2)] = 4;
    }
    const trous: number[] = [];
    if (fond) {
      // Le premier trou est loin de l'arrivée : il faut traverser l'étage
      trous.push(entree < N / 2 ? 11 + Math.floor(r() * 6) : 2 + Math.floor(r() * 6));
      if (n < 4) trous.push(2 + Math.floor(r() * (N - 5)));
      for (const t of trous) for (let d = 0; d < 3; d++) for (const y of [N - 1, N - 2, N - 3]) cases[idx(t + d, y)] = 0;
    }
    // Des massifs de corail, plus nombreux à chaque étage
    const massifs = 7 + Math.round(n * 1.1);
    for (let i = 0; i < massifs; i++) {
      const forme = 1 + Math.floor(r() * 3);
      let x = Math.floor(r() * N);
      let y = 4 + Math.floor(r() * (N - 7));
      const taille = 2 + Math.floor(r() * (2.4 + n * 0.23));
      for (let k = 0; k < taille; k++) {
        const pres = trous.some((t) => x >= t - 1 && x <= t + 3 && y >= N - 5);
        if (dedans(x, y) && y > 2 && y < N - 2 && !pres && !cases[idx(x, y)]) cases[idx(x, y)] = forme;
        if (r() < 0.6) x += r() < 0.5 ? -1 : 1;
        else y += r() < 0.5 ? -1 : 1;
      }
    }
    const ok = atteignables(cases, entree, 0);
    if (!fond || trous.every((t) => ok[idx(t + 1, N - 1)])) break;
  }
  const libre = atteignables(cases, entree, 0);

  const niveau = niveauDe(n);
  const second = n % PAR_NIVEAU > 0;
  const de = (k: number) => ESPECES.filter((e) => e.niveau === k && !e.exceptionnel);
  const [ici, dessus, dessous] = [de(niveau), de(niveau - 1), de(niveau + 1)];
  const un = (l: Espece[]) => l[Math.floor(r() * l.length)];
  // Au premier étage d'une rareté, la moitié vient encore de celle du dessus ; au second, presque plus personne.
  // Tout au fond, un seul poisson iconique parmi les mythiques.
  const especes: Espece[] = [];
  const nb = 6 + Math.ceil(n / 3);
  const venus = niveau === RARETES.length - 1 ? 1 : second ? 0.2 : 0.5;
  for (let i = 0; i < nb; i++) especes.push(dessus.length && r() < venus ? un(dessus) : un(ici));
  // Parfois un égaré, plus rare
  if (second && dessous.length && r() < 0.16) especes[0] = un(dessous);
  if (!especes.some((e) => e.niveau === niveau)) especes[1] = un(ici);
  // Placé en premier : il aura toujours sa place, loin de l'arrivée
  if (rare) especes.unshift(rare);

  const poissons: Poisson[] = [];
  for (const espece of especes) {
    for (let k = 0; k < 60; k++) {
      const x = Math.floor(r() * N);
      const y = 4 + Math.floor(r() * (N - 7));
      if (!libre[idx(x, y)] || (espece.exceptionnel && !auLarge(x)) || Math.hypot(x - entree, y) < (espece.exceptionnel ? 11 : 6) || poissons.some((p) => Math.hypot(p.cx - x, p.cy - y) < 2.5)) continue;
      const sens = r() < 0.5 ? 1 : -1;
      poissons.push({ espece, ox: x, oy: y, cx: x, cy: y, u: 1, sens, etat: 'nage', t: r() * 2, vx: sens, phase: r() * 6 });
      break;
    }
  }
  return { n, cases, entree, poissons };
}

export class Partie {
  etage: Etage;
  /** Les poissons exceptionnels de cette partie, par étage. */
  readonly rares = new Map<number, Espece>();
  /** L'étage qu'on quitte, pendant la descente. */
  precedent: Etage | null = null;
  /** 0 à 1 pendant qu'on passe d'un étage au suivant. */
  descente = 1;
  brins = BRINS;
  /** Case quittée, case visée, avancée. */
  ox: number;
  oy = 0;
  cx: number;
  cy = 0;
  u = 1;
  zone = ZONE_MIN;
  /** Depuis combien de temps il danse sur place. */
  danse = 0;
  /** Après un corail : le ver est intouchable un instant, et la commande attend un nouveau geste. */
  repit = 0;
  temps = 0;
  /** Profondeur la plus grande atteinte, en mètres. */
  profondeur = 0;
  fini: 'prise' | 'casse' | null = null;
  prise: Poisson | null = null;
  private dir: Dir | null = null;
  private bloquee = false;
  private readonly r: () => number;
  private readonly evts: Evenement[] = [];

  /** `rares` : les poissons exceptionnels présents, tirés au sort par le serveur. `depart` : l'étage d'arrivée, pour les essais. */
  constructor(graine: number, rares: readonly string[] = [], depart = 0) {
    this.r = tirage(graine);
    const x = 5 + Math.floor(this.r() * 10);
    this.ox = this.cx = x;
    // À quel étage de sa rareté se tient chacun ; l'iconique est toujours au dernier
    for (const e of ESPECES) {
      const second = this.r() < 0.5;
      if (rares.includes(e.id)) this.rares.set(e.niveau * PAR_NIVEAU + (second || e.niveau === RARETES.length - 1 ? 1 : 0), e);
    }
    this.etage = creerEtage(depart, x, this.r, this.rares.get(depart));
  }

  get x(): number {
    return this.ox + (this.cx - this.ox) * this.u;
  }

  get y(): number {
    return this.oy + (this.cy - this.oy) * this.u;
  }

  get immobile(): boolean {
    return this.u >= 1;
  }

  diriger(d: Dir | null): void {
    if (d !== this.dir) this.bloquee = false;
    this.dir = d;
  }

  /** Avance de `dt` secondes et rend ce qui s'est passé. */
  avancer(dt: number): Evenement[] {
    this.evts.length = 0;
    if (this.fini) return this.evts;
    this.temps += dt;
    if (this.descente < 1) {
      this.descente = Math.min(1, this.descente + dt / DESCENTE);
      if (this.descente >= 1) this.precedent = null;
      return this.evts;
    }
    this.repit = Math.max(0, this.repit - dt);
    this.bougerVer(dt);
    if (this.fini || this.descente < 1) return this.evts;
    // Il danse dès qu'il s'arrête
    this.danse = this.immobile ? this.danse + dt : 0;
    const vise = this.danse > 0.18 ? ZONE_MAX : ZONE_MIN;
    this.zone += (vise - this.zone) * (1 - Math.exp(-dt * (vise > this.zone ? 1.1 : 6)));
    for (const p of this.etage.poissons) {
      this.bougerPoisson(p, dt);
      if (this.fini) break;
    }
    return this.evts;
  }

  private bougerVer(dt: number): void {
    this.u = Math.min(1, this.u + dt * VITESSE_VER);
    if (this.u < 1) return;
    if (this.cy === N - 1) return this.descendre();
    if (!this.dir || this.bloquee) return;
    const [dx, dy] = PAS[this.dir];
    const [x, y] = [this.cx + dx, this.cy + dy];
    if (!dedans(x, y)) return;
    if (this.etage.cases[idx(x, y)]) {
      this.bloquee = true;
      // La roche du fond arrête, seul le corail coupe
      if (this.etage.cases[idx(x, y)] === 4 || this.repit > 0) return;
      this.brins--;
      this.repit = 0.9;
      this.evts.push({ genre: 'corail', brins: this.brins });
      if (this.brins <= 0) {
        this.fini = 'casse';
        this.evts.push({ genre: 'casse' });
      }
      return;
    }
    this.ox = this.cx;
    this.oy = this.cy;
    this.cx = x;
    this.cy = y;
    this.u = 0;
    this.profondeur = Math.max(this.profondeur, this.etage.n * N + y);
    this.evts.push({ genre: 'pas' });
  }

  private descendre(): void {
    this.precedent = this.etage;
    const n = this.etage.n + 1;
    this.etage = creerEtage(n, this.cx, this.r, this.rares.get(n));
    this.ox = this.cx;
    this.oy = this.cy = 0;
    this.descente = 0;
    this.zone = ZONE_MIN;
    this.danse = 0;
    this.profondeur = Math.max(this.profondeur, this.etage.n * N);
    this.evts.push({ genre: 'etage', n: this.etage.n, rare: this.rares.get(this.etage.n) ?? null });
  }

  private bougerPoisson(p: Poisson, dt: number): void {
    const x = p.ox + (p.cx - p.ox) * p.u;
    const y = p.oy + (p.cy - p.oy) * p.u;
    const d = Math.hypot(this.x - x, this.y - y);
    p.t -= dt;
    if (p.etat === 'nage' && d < this.zone) {
      p.etat = 'surpris';
      p.t = surprise(this.etage.n);
      p.sens = this.x >= x ? 1 : -1;
      this.evts.push({ genre: 'repere' });
    } else if (p.etat === 'surpris' && p.t <= 0) {
      p.etat = 'chasse';
      p.t = p.espece.souffle;
    } else if (p.etat === 'chasse' && (p.t <= 0 || d > 8)) {
      p.etat = 'souffle';
      p.t = 2.2;
    } else if (p.etat === 'souffle' && p.t <= 0) p.etat = 'nage';

    if (p.etat === 'chasse' && d < (p.espece.exceptionnel ? 1.1 : 0.75) && this.repit <= 0) {
      this.fini = 'prise';
      this.prise = p;
      this.evts.push({ genre: 'prise', espece: p.espece });
      return;
    }
    if (p.etat === 'surpris') return;
    const v = p.etat === 'chasse' ? allure(p.espece, this.etage.n) : p.etat === 'souffle' ? 0.7 : 1.5;
    p.u = Math.min(1, p.u + dt * v);
    if (p.u < 1) return;
    const but = p.etat === 'chasse' ? this.versVer(p) : this.promenade(p);
    p.ox = p.cx;
    p.oy = p.cy;
    if (!but) return;
    if (but[0]) p.sens = but[0] > 0 ? 1 : -1;
    p.cx += but[0];
    p.cy += but[1];
    p.u = 0;
  }

  private libre(p: Poisson, dx: number, dy: number): boolean {
    const [x, y] = [p.cx + dx, p.cy + dy];
    // Sorti au bord pendant une chasse, il ne peut que revenir au large
    if (p.espece.exceptionnel && p.etat !== 'chasse' && !auLarge(x) && Math.abs(x - N / 2) >= Math.abs(p.cx - N / 2)) return false;
    // La première rangée n'est accessible qu'en chasse : le ver n'y est pas à l'abri
    return dedans(x, y) && (y > 0 || p.etat === 'chasse') && !this.etage.cases[idx(x, y)] && !this.etage.poissons.some((o) => o !== p && o.cx === x && o.cy === y);
  }

  /** Droit sur le ver. Un corail le gêne : on peut s'abriter derrière. */
  private versVer(p: Poisson): [number, number] | null {
    const dx = Math.sign(this.cx - p.cx);
    const dy = Math.sign(this.cy - p.cy);
    const h: [number, number] = [dx, 0];
    const v: [number, number] = [0, dy];
    const choix = Math.abs(this.cx - p.cx) >= Math.abs(this.cy - p.cy) ? [h, v] : [v, h];
    return choix.find(([a, b]) => (a || b) && this.libre(p, a, b)) ?? null;
  }

  private promenade(p: Poisson): [number, number] | null {
    if (this.r() < 0.14) {
      const dy = this.r() < 0.5 ? -1 : 1;
      if (p.cy + dy > 2 && this.libre(p, 0, dy)) return [0, dy];
    }
    if (this.r() < 0.05) p.vx = -p.vx;
    if (this.libre(p, p.vx, 0)) return [p.vx, 0];
    p.vx = -p.vx;
    return this.libre(p, p.vx, 0) ? [p.vx, 0] : null;
  }
}

