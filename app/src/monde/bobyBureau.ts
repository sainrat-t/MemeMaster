/**
 * Boby dans le bureau du cinéma : une occupation tirée au hasard à chaque visite, puis il en change.
 * Les poses sont dans `poc/scene/village/animations.js`, les emplacements dans `bazar.ts`.
 */
import * as THREE from 'three';
import { BOBY_SPEC, GABARIT } from '../poc/scene/village/especes.js';
import type { BobyReaction } from '../poc/scene/village/bobyReactions.js';
import { COINS } from './bazar';
import { bloque, type Point2 } from './chemin';
import { courber } from './courbure';
import { creerHumeurs, type Humeur } from './humeurs';
import { Lot, forme, materiauLot } from './lot';
import type { Lieu, Siege } from './types';
import { TAILLE, hauteurAssise, tourner, type Villageois } from './villageois';

export type Occupation = 'canape' | 'dort' | 'lit' | 'balaie' | 'fouille' | 'cartons' | 'fenetre' | 'musique' | 'arrose';
type Accessoire = 'balai' | 'casque' | 'scenario' | 'popcorn' | 'arrosoir';

interface Fiche {
  anim: string;
  expr: string;
  accessoire?: Accessoire;
  humeur?: Humeur;
  /** Il s'y installe : canapé, ou carton sous la fenêtre. */
  perche?: 'siege' | 'couche' | 'carton';
  ligne: string;
}

const FICHES: Record<Occupation, Fiche> = {
  canape: { anim: 'assis_grignote', expr: 'joyeux', accessoire: 'popcorn', humeur: 'popcorn', perche: 'siege', ligne: 'Je goûte le pop-corn de la semaine. Quelqu’un doit bien le faire.' },
  dort: { anim: 'allonge', expr: 'cligne', humeur: 'dodo', perche: 'couche', ligne: 'Zzz… encore une séance… Zzz…' },
  lit: { anim: 'assis_lit', expr: 'concentre', accessoire: 'scenario', humeur: 'film', perche: 'siege', ligne: 'Chut ! Je suis à la page du grand retournement.' },
  balaie: { anim: 'balayer', expr: 'neutre', accessoire: 'balai', ligne: 'Je balaie. Le pop-corn, lui, revient toujours.' },
  fouille: { anim: 'fouiller', expr: 'surpris', humeur: 'goutte', ligne: 'Le contrat est dans ce tiroir. Ou dans l’autre. Ou sous le pop-corn.' },
  cartons: { anim: 'porter', expr: 'concentre', humeur: 'goutte', ligne: 'Ce carton va là-bas. Demain, il reviendra ici.' },
  fenetre: { anim: 'contempler', expr: 'emerveille', humeur: 'coeur', perche: 'carton', ligne: 'D’ici, je vois tous ceux qui courent à la séance.' },
  musique: { anim: 'danser', expr: 'joyeux', accessoire: 'casque', humeur: 'note', ligne: 'Pardon ? J’écoute la bande originale !' },
  arrose: { anim: 'arroser', expr: 'joyeux', accessoire: 'arrosoir', humeur: 'fleur', ligne: 'Elle pousse mieux quand je lui raconte la fin des films.' },
};
export const OCCUPATIONS = Object.keys(FICHES) as Occupation[];

const HAUT_CANAPE = 0.62;
/** Le modèle de Boby : hauteur du bassin, d'où partent les accessoires tenus. */
const BASSIN = GABARIT.bassinY * BOBY_SPEC.corpsEchelle.y;

function assembler(f: (l: Lot) => void): THREE.Group {
  const l = new Lot();
  f(l);
  return l.mesh(materiauLot(), { contour: 0.009 });
}

/** Tenus devant le torse, sauf le casque, posé sur la tête. Mesures du modèle, avant agrandissement. */
function creerAccessoires(v: Villageois): Record<Accessoire, THREE.Group> {
  const entre = (l: Lot, a: THREE.Vector3, b: THREE.Vector3, r: number, ton: string) => {
    const d = b.clone().sub(a);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    const m = a.clone().add(b).multiplyScalar(0.5);
    l.ajoute(forme.cylindre(r, r, d.length(), 8), ton, { x: m.x, y: m.y, z: m.z, rx: e.x, ry: e.y, rz: e.z });
  };
  const tenus: Record<Accessoire, THREE.Group> = {
    // Le manche passe à côté de la tête, pas au travers
    balai: assembler((l) => {
      const bas = new THREE.Vector3(0.1, 0.1 - BASSIN, 0.4);
      const haut = new THREE.Vector3(-0.42, 0.72 - BASSIN, -0.11);
      entre(l, bas, haut, 0.014, '#cb965d');
      l.ajoute(forme.boite(0.2, 0.04, 0.07, 0.015, 1), '#e0544e', { x: 0.11, y: 0.095 - BASSIN, z: 0.41 });
      l.ajoute(forme.boite(0.23, 0.085, 0.08, 0.02, 1), ['#d9a441', '#f4c766'], { x: 0.115, y: 0.045 - BASSIN, z: 0.42 });
    }),
    scenario: assembler((l) => {
      for (const c of [-1, 1]) {
        l.ajoute(forme.boite(0.13, 0.17, 0.014, 0.004, 1), '#e0544e', { x: c * 0.062, y: 0.14, z: 0.262, rx: -0.5, ry: -c * 0.3 });
        l.ajoute(forme.boite(0.115, 0.155, 0.012, 0.003, 1), '#fffdf4', { x: c * 0.06, y: 0.146, z: 0.25, rx: -0.5, ry: -c * 0.3 });
      }
    }),
    popcorn: assembler((l) => {
      l.ajoute(forme.cylindre(0.075, 0.055, 0.13, 14), '#fffdf4', { y: 0.075, z: 0.21 });
      l.ajoute(forme.cylindre(0.074, 0.069, 0.035, 14), '#e0544e', { y: 0.1, z: 0.21, s: 1.03 });
      l.ajoute(forme.cylindre(0.063, 0.058, 0.03, 14), '#e0544e', { y: 0.045, z: 0.21, s: 1.03 });
      for (let i = 0; i < 9; i++) l.ajoute(forme.sphere(0.024, 7), i % 3 ? '#fff6dc' : '#ffe08a', { x: Math.cos(i * 2.4) * 0.045, y: 0.15 + (i % 2) * 0.014, z: 0.21 + Math.sin(i * 2.4) * 0.045 });
    }),
    arrosoir: assembler((l) => {
      l.ajoute(forme.cylindre(0.07, 0.08, 0.12, 14), ['#4f7f94', '#7fb0c2'], { y: 0.09, z: 0.24 });
      entre(l, new THREE.Vector3(0, 0.06, 0.3), new THREE.Vector3(0, 0.15, 0.45), 0.014, '#7fb0c2');
      l.ajoute(forme.cylindre(0.034, 0.018, 0.03, 12), '#f0c05c', { y: 0.155, z: 0.46, rx: 1.03 });
      l.ajoute(forme.tore(0.055, 0.011, 16, Math.PI), '#4f7f94', { y: 0.15, z: 0.24, ry: Math.PI / 2 });
    }),
    // L'arceau passe derrière le képi
    casque: assembler((l) => {
      l.ajoute(forme.tore(0.285, 0.017, 26, Math.PI), '#3b2f33', { y: 0.22, z: -0.06 });
      for (const c of [-1, 1]) {
        l.ajoute(forme.cylindre(0.085, 0.085, 0.06, 18), ['#e0544e', '#fc736d'], { x: c * 0.285, y: 0.2, z: -0.03, rz: Math.PI / 2 });
        l.ajoute(forme.cylindre(0.045, 0.045, 0.02, 14), '#fff0d2', { x: c * 0.32, y: 0.2, z: -0.03, rz: Math.PI / 2 });
      }
    }),
  };
  for (const [k, g] of Object.entries(tenus)) {
    g.visible = false;
    (k === 'casque' ? v.rig.tete : v.rig.torse)!.add(g);
  }
  return tenus;
}

export class BobyBureau {
  private readonly tenus: Record<Accessoire, THREE.Group>;
  private readonly humeurs = creerHumeurs();
  /** Repère de sa tête : les bulles d'humeur le suivent, même couché. */
  private readonly repere = new THREE.Object3D();
  private readonly tete = new THREE.Vector3();
  private readonly caisse: THREE.Group;
  private readonly feuilles: THREE.Mesh[];
  private lieu: Lieu | null = null;
  private quoi: Occupation = 'canape';
  private dernieres: Occupation[] = [];
  private etat: 'va' | 'fait' = 'fait';
  private bond: { de: THREE.Vector3; a: THREE.Vector3; t: number; entre: boolean } | null = null;
  private pas: Point2[] = [];
  private siege: Siege | null = null;
  private dir = 0;
  private vit = 0;
  /** Temps restant avant de changer d'occupation. */
  private t = 0;
  private tHumeur = 0;
  /** On lui parle : il s'arrête et regarde le joueur. */
  private ecoute = 0;
  /** Depuis quand le joueur lui barre la route. */
  private patience = 0;
  private pause = 0;
  private etape = 0;
  private porte = false;
  private horloge = 0;

  constructor(private readonly v: Villageois) {
    this.tenus = creerAccessoires(v);
    this.caisse = new Lot()
      .ajoute(forme.boite(0.62, 0.42, 0.48, 0.03, 1), ['#b98550', '#d6a670'], { y: 0.21 })
      .ajoute(forme.boite(0.11, 0.012, 0.485, 0.004, 1), '#f0dcae', { y: 0.422 })
      .ajoute(forme.boite(0.11, 0.18, 0.012, 0.004, 1), '#f0dcae', { y: 0.33, z: 0.241 })
      .mesh(materiauLot(), { contour: 0.014 });
    const papier = courber(new THREE.MeshLambertMaterial({ color: '#fffdf4', side: THREE.DoubleSide }));
    this.feuilles = [0, 1, 2].map(() => new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), papier));
  }

  /** Il est déjà à son affaire quand on arrive. */
  entrer(lieu: Lieu, joueur: THREE.Vector3): void {
    this.lieu = lieu;
    this.v.rig.objetPivot!.visible = false;
    lieu.scene.add(this.v.group, this.humeurs.groupe, this.caisse, ...this.feuilles);
    this.poserCaisse();
    this.faire(this.tirer(joueur), joueur);
  }

  /** Il redevient le groom de la Place. */
  quitter(): void {
    if (!this.lieu) return;
    this.lieu.scene.remove(this.v.group, this.humeurs.groupe, this.caisse, ...this.feuilles);
    this.lieu = null;
    this.montrer(null);
    this.v.rig.objetPivot!.visible = true;
    this.v.group.rotation.set(0, 0, 0);
    this.v.setExpression('joyeux');
    this.v.play(this.v.repos);
  }

  /** S'y met tout de suite, sans trajet. */
  faire(q: Occupation, joueur: THREE.Vector3): void {
    this.choisir(q, joueur);
    this.pas = [];
    this.bond = null;
    this.couche = 0;
    const a = this.arrivee();
    this.dir = a.dir;
    this.v.group.position.set(a.x, 0, a.z);
    this.commencer();
    if (this.bond) this.finirBond();
    this.tourner();
    // Passe le fondu : la première image est déjà la bonne pose
    for (let i = 0; i < 4; i++) this.v.update(0.08);
  }

  private tirer(joueur: THREE.Vector3): Occupation {
    const s = this.lieu!.sieges;
    const canapePris = s.some((q) => Math.hypot(q.x - joueur.x, q.z - joueur.z) < 0.7);
    const l = OCCUPATIONS.filter((o) => !this.dernieres.includes(o) && !(canapePris && /siege|couche/.test(FICHES[o].perche ?? '')));
    return l[Math.floor(Math.random() * l.length)];
  }

  private choisir(q: Occupation, joueur: THREE.Vector3): void {
    this.quoi = q;
    this.porte = false;
    this.etape = 0;
    this.dernieres = [...this.dernieres, q].slice(-4);
    const loin = (o: Siege) => Math.hypot(o.x - joueur.x, o.z - joueur.z);
    this.siege = /siege|couche/.test(FICHES[q].perche ?? '') ? [...this.lieu!.sieges].sort((a, b) => loin(b) - loin(a))[0] : null;
    this.montrer(null);
  }

  /** Où il se tient avant de commencer. */
  private arrivee(): Point2 & { dir: number } {
    if (this.siege) return { ...this.lieu!.nav.devant(this.siege), dir: this.siege.dir };
    const c = COINS[this.quoi as Exclude<Occupation, 'canape' | 'dort' | 'lit'>];
    return { ...this.lieu!.nav.degager(c), dir: c.dir };
  }

  private montrer(a: Accessoire | null | undefined): void {
    for (const [k, g] of Object.entries(this.tenus)) g.visible = k === a;
  }

  private commencer(): void {
    const f = FICHES[this.quoi];
    this.etat = 'fait';
    this.t = 16 + Math.random() * 12;
    this.tHumeur = 1.2 + Math.random() * 1.5;
    this.pause = 0.6;
    this.etape = 0;
    this.montrer(f.accessoire);
    this.v.setExpression(f.expr);
    this.v.play(this.quoi === 'cartons' ? 'repos' : f.anim);
    if (f.perche === 'siege') this.bondir(this.siege!.x, hauteurAssise(this.siege!.y), this.siege!.z, true);
    else if (f.perche === 'couche') {
      const s = this.lieu!.sieges;
      this.bondir((s[0].x + s[s.length - 1].x) / 2, HAUT_CANAPE, (s[0].z + s[s.length - 1].z) / 2 + 0.52, true);
    } else if (f.perche === 'carton') this.bondir(COINS.perchoir.x, COINS.perchoir.y, COINS.perchoir.z, true);
  }

  private bondir(x: number, y: number, z: number, entre: boolean): void {
    this.bond = { de: this.v.group.position.clone(), a: new THREE.Vector3(x, y, z), t: 0, entre };
  }

  private finirBond(): void {
    this.v.group.position.copy(this.bond!.a);
    this.couche = this.bond!.entre && FICHES[this.quoi].perche === 'couche' ? 1 : 0;
    this.bond = null;
  }

  /** 0 : debout ; 1 : couché sur le dos, tête au nord, un peu tourné vers la pièce. */
  private couche = 0;
  private tourner(): void {
    this.v.group.rotation.set((-Math.PI / 2) * this.couche, this.dir + (0.5 - this.dir) * this.couche, 0);
  }

  private partir(joueur: THREE.Vector3): void {
    this.choisir(this.tirer(joueur), joueur);
    this.v.setExpression('joyeux');
    this.v.play('repos');
    this.etat = 'va';
    const p = this.v.group.position;
    this.pas = this.lieu!.nav.chemin({ x: p.x, z: p.z }, this.arrivee());
  }

  /** Ce siège est-il pris ? Couché, il occupe tout le canapé. */
  occupe(q: Point2): boolean {
    if (!this.lieu || this.etat !== 'fait' || !this.siege) return false;
    return FICHES[this.quoi].perche === 'couche' || Math.hypot(this.siege.x - q.x, this.siege.z - q.z) < 0.4;
  }

  /** Centre du corps, pour savoir si on le touche. */
  get centre(): { x: number; z: number } {
    const p = this.v.group.position;
    return { x: p.x, z: p.z - this.couche * 0.52 };
  }

  /** Où flotte sa bulle. */
  get ancre(): [number, number, number] {
    return [this.tete.x, this.tete.y + (this.couche > 0.5 ? 0.42 : 0.62) * TAILLE, this.tete.z];
  }

  toucher(): BobyReaction {
    const f = FICHES[this.quoi];
    this.ecoute = 5;
    this.t = Math.max(this.t, 6);
    return { expr: f.expr, anim: f.anim, duration: 5, line: this.etat === 'va' ? 'Oui, patron ? Je range, je range !' : f.ligne };
  }

  maj(dt: number, joueur: THREE.Vector3, reduit: boolean): void {
    if (!this.lieu) return;
    const g = this.v.group;
    if (reduit) {
      this.v.update(0.0001);
      this.reperer();
      return;
    }
    this.horloge += dt;
    this.ecoute -= dt;
    const avant = this.dir;
    let vitesse = 0;

    if (this.bond) {
      const b = this.bond;
      b.t = Math.min(1, b.t + dt / 0.42);
      const u = b.t * b.t * (3 - 2 * b.t);
      g.position.lerpVectors(b.de, b.a, u);
      g.position.y += Math.sin(b.t * Math.PI) * 0.24;
      if (FICHES[this.quoi].perche === 'couche') this.couche = b.entre ? u : 1 - u;
      if (this.siege) this.dir = tourner(this.dir, this.siege.dir, dt * 12);
      if (b.t >= 1) {
        const sort = !b.entre;
        this.finirBond();
        if (sort) this.partir(joueur);
      }
    } else if (this.etat === 'va') {
      if (this.ecoute > 0) this.regarder(joueur, dt);
      else if (this.pas.length) vitesse = this.marcher(dt, 1.7, joueur);
      else if (this.siege && Math.hypot(joueur.x - this.siege.x, joueur.z - this.siege.z) < 0.7) this.partir(joueur);
      else this.commencer();
    } else {
      this.t -= dt;
      vitesse = this.occuper(dt, joueur);
      if (this.t <= 0 && !this.porte) this.finir(joueur);
    }

    this.tourner();
    const virage = Math.atan2(Math.sin(this.dir - avant), Math.cos(this.dir - avant)) / Math.max(dt, 1e-3);
    this.v.update(dt, { vitesse, virage: vitesse ? virage : 0 });
    this.reperer();
    this.majObjets(dt);
    this.humeurs.maj(dt, this.lieu.courbure);
  }

  private finir(joueur: THREE.Vector3): void {
    if (this.bond) return;
    this.montrer(null);
    if (!FICHES[this.quoi].perche) {
      this.partir(joueur);
      return;
    }
    const a = this.arrivee();
    this.v.play('repos');
    this.bondir(a.x, 0, a.z, false);
  }

  private regarder(j: THREE.Vector3, dt: number): void {
    const p = this.v.group.position;
    this.dir = tourner(this.dir, Math.atan2(j.x - p.x, j.z - p.z), dt * 7);
    this.vit = 0;
  }

  /** Une image de son occupation. Renvoie sa vitesse. */
  private occuper(dt: number, joueur: THREE.Vector3): number {
    const f = FICHES[this.quoi];
    this.tHumeur -= dt;
    if (f.humeur && this.tHumeur <= 0) {
      this.tHumeur = 3.5 + Math.random() * 3.5;
      this.humeurs.montrer(f.humeur, this.repere);
    }
    if (this.quoi === 'balaie') return this.balayer(dt, joueur);
    if (this.quoi === 'cartons') return this.demenager(dt, joueur);
    if (!f.perche) this.dir = tourner(this.dir, COINS[this.quoi as 'fouille'].dir, dt * 6);
    else if (f.perche === 'carton') this.dir = tourner(this.dir, Math.PI, dt * 8);
    return 0;
  }

  private balayer(dt: number, joueur: THREE.Vector3): number {
    if (this.ecoute > 0) {
      this.regarder(joueur, dt);
      return 0;
    }
    if (this.pas.length) return this.marcher(dt, 0.6, joueur);
    this.pause -= dt;
    if (this.pause > 0) return 0;
    this.pause = 1.6 + Math.random() * 1.6;
    this.etape = (this.etape + 1) % COINS.ronde.length;
    const p = this.v.group.position;
    this.pas = this.lieu!.nav.chemin({ x: p.x, z: p.z }, COINS.ronde[this.etape]);
    return 0;
  }

  /** Aller-retour : il prend le carton, le pose plus loin, souffle, puis le rapporte. */
  private demenager(dt: number, joueur: THREE.Vector3): number {
    if (this.ecoute > 0 && !this.porte) {
      this.regarder(joueur, dt);
      return 0;
    }
    if (this.pas.length) return this.marcher(dt, this.porte ? 1.05 : 1.5, joueur);
    const ici = this.etape % 2 ? COINS.la : COINS.cartons;
    this.dir = tourner(this.dir, ici.dir, dt * 8);
    this.pause -= dt;
    if (this.pause > 0) return 0;
    if (this.porte) {
      this.porte = false;
      this.v.play('repos');
      // Rapporté à sa place : il peut passer à autre chose
      this.pause = 1.8;
      return 0;
    }
    if (this.t <= 0 && this.etape % 2 === 0) return 0;
    this.porte = true;
    this.v.play('porter');
    this.etape += 1;
    const p = this.v.group.position;
    this.pas = this.lieu!.nav.chemin({ x: p.x, z: p.z }, this.etape % 2 ? COINS.la : COINS.cartons);
    this.pause = 0.35;
    // Loin de sa place, le carton doit revenir avant toute autre occupation
    if (this.etape % 2) this.t = Math.max(this.t, 14);
    return 0;
  }

  private marcher(dt: number, allure: number, joueur: THREE.Vector3): number {
    const p = this.v.group.position;
    const e = this.pas[0];
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const n = Math.hypot(dx, dz);
    // Il laisse passer le joueur ; si le joueur ne bouge pas, il le contourne
    const jx = joueur.x - p.x;
    const jz = joueur.z - p.z;
    const gene = Math.hypot(jx, jz) < 0.9 && jx * dx + jz * dz > 0;
    this.patience = gene ? this.patience + dt : Math.max(0, this.patience - dt * 0.5);
    this.vit += ((gene && this.patience < 0.9 ? 0 : allure) - this.vit) * (1 - Math.exp(-dt * 8));
    const pas = Math.min(this.vit * dt, n);
    if (n > 1e-3) {
      this.dir = tourner(this.dir, Math.atan2(dx, dz), 1 - Math.exp(-dt * 8));
      p.x += (dx / n) * pas;
      p.z += (dz / n) * pas;
    }
    const ex = p.x - joueur.x;
    const ez = p.z - joueur.z;
    const d = Math.hypot(ex, ez);
    if (d < 0.62) {
      // Repoussé sur un cercle autour du joueur, un peu de côté : il en fait le tour
      const a = Math.atan2(ex, ez) + dt * 2.2;
      const x = joueur.x + Math.sin(a) * 0.62;
      const z = joueur.z + Math.cos(a) * 0.62;
      if (!bloque(this.lieu!.terrain, x, z, 0.2)) {
        p.x = x;
        p.z = z;
      }
    }
    if (n - pas < 0.05 || (d < 0.7 && n < 0.7)) this.pas.shift();
    return this.vit < 0.15 ? 0 : this.vit;
  }

  private poserCaisse(): void {
    this.porte = false;
    this.etape = 0;
    this.caisse.position.set(COINS.cartons.caisse.x, 0, COINS.cartons.caisse.z);
    this.caisse.rotation.y = 0.2;
  }

  private majObjets(dt: number): void {
    const p = this.v.group.position;
    const u = 1 - Math.exp(-dt * 11);
    const c = this.caisse;
    if (this.porte) {
      const but = new THREE.Vector3(p.x + Math.sin(this.dir) * 0.58, 0.2 + Math.abs(Math.sin(this.horloge * 7)) * 0.02, p.z + Math.cos(this.dir) * 0.58);
      c.position.lerp(but, u);
      c.rotation.y = tourner(c.rotation.y, this.dir, u);
    } else {
      const r = this.quoi === 'cartons' && this.etape % 2 ? COINS.la.caisse : COINS.cartons.caisse;
      c.position.lerp(new THREE.Vector3(r.x, 0, r.z), u);
    }
    // Les papiers volent hors du tiroir
    this.feuilles.forEach((f, i) => {
      f.visible = this.quoi === 'fouille' && this.etat === 'fait';
      if (!f.visible) return;
      const k = (this.horloge / 3.9 + i / 3) % 1;
      const v = Math.min(1, k * 2.4);
      f.position.set(COINS.fouille.x + (i - 1) * 0.55 * v, 1.65 + Math.sin(v * Math.PI) * 0.75 - v * v * 1.6, 1.2 + v * (1.0 + i * 0.12));
      f.rotation.set(-Math.PI / 2 + Math.sin(v * 9 + i) * 0.7 * (1 - v), 0, i * 1.3 + v * 2);
      f.scale.setScalar(Math.min(1, k * 12, (1 - k) * 8));
    });
  }

  private reperer(): void {
    this.v.group.updateMatrixWorld(true);
    this.v.rig.tete!.getWorldPosition(this.tete);
    this.repere.position.set(this.tete.x, this.tete.y - (this.couche > 0.5 ? 0.95 : 0.72) * TAILLE, this.tete.z);
  }

  detruire(): void {
    this.quitter();
    this.humeurs.detruire();
  }
}
