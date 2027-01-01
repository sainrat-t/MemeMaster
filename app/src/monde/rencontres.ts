/**
 * Boby croisé par hasard : il vit sa vie, et raconte une chose utile la première fois qu'on tombe sur lui.
 * Ici, ce qu'il fait ; ce qu'il dit est dans `i18n/repliquesRencontres.ts`, une pose par phrase.
 * C'est le Boby du guichet et du bureau : il n'est jamais à deux endroits.
 */
import * as THREE from 'three';
import type { Point2 } from './chemin';
import { Lot, forme, materiauLot } from './lot';
import { CASSETTES } from './meubles';
import { BATEAU, PONTON } from './portPlan';
import type { Lieu } from './types';
import { TAILLE, tourner, type Villageois } from './villageois';

export type RencontreId = 'videoclub' | 'cineclub' | 'maison' | 'poste' | 'port';
export const RENCONTRES: readonly RencontreId[] = ['videoclub', 'cineclub', 'maison', 'poste', 'port'];

interface PoseDite {
  anim: string;
  expr: string;
  /** Ce qu'il montre d'abord ; sinon, il regarde le joueur. */
  vers?: Point2;
}

const POSES: Record<RencontreId, PoseDite[]> = {
  videoclub: [
    { anim: 'saluer', expr: 'surpris' },
    { anim: 'contempler', expr: 'fier', vers: { x: -2.6, z: 0 } },
    // Il fait signe à Erickson
    { anim: 'saluer', expr: 'joyeux', vers: { x: 4.46, z: 1.45 } },
  ],
  cineclub: [
    { anim: 'saluer', expr: 'surpris' },
    { anim: 'applaudir', expr: 'fier' },
    { anim: 'repos', expr: 'joyeux' },
  ],
  maison: [
    // Il fait le tour de la pièce des yeux
    { anim: 'repos', expr: 'surpris', vers: { x: -3.2, z: 0 } },
    { anim: 'saluer', expr: 'fier', vers: { x: 3.22, z: 0.98 } },
  ],
  // Les bras chargés : il ne peut rien montrer
  poste: [
    { anim: 'porter', expr: 'fier' },
    { anim: 'porter', expr: 'fatigue' },
  ],
  port: [
    // Le large est au sud, du côté de la caméra
    { anim: 'applaudir', expr: 'emerveille', vers: { x: PONTON.x, z: 90 } },
    { anim: 'saluer', expr: 'joyeux', vers: { x: BATEAU.x, z: BATEAU.z } },
  ],
};
/** Durée d'un geste, avant qu'il se retourne vers le joueur. */
const GESTE = 1.9;
/** Devant les rayons, entre les places où s'arrêtent les passants. */
const RAYON = { x: -1.25, z: 1.2 };
/** Le temps d'entrer et de le voir fouiller. */
const DECOUVERTE = 2.3;
const ELAN = 0.24;
const TROT = 2.7;
const VOL = 1.5;
/** Où il se plante, au milieu de la pièce vide. */
const SALON = { x: -1.05, z: 4.2 };
/** Le temps que le joueur soit entré. */
const RETARD = 0.9;
/** Au bord du ponton, face au large. */
export const VIGIE = { x: PONTON.x - 0.62, z: 27.2 };
/** À quelle distance du joueur il prend la parole. */
const PORTEE: Partial<Record<RencontreId, number>> = { port: 3.4, poste: 6 };
const LETTRES = 6;

type Etat = 'fouille' | 'jaillit' | 'arrive' | 'guette' | 'parle' | 'rappelle' | 'rentre';

export class BobyVadrouille {
  private lieu: Lieu | null = null;
  private qui: RencontreId = 'videoclub';
  private etat: Etat = 'fouille';
  /** Temps avant qu'il prenne la parole ; `null` : il ne dira rien de lui-même. */
  private attente: number | null = null;
  private geste = 0;
  private pose: PoseDite | null = null;
  private t = 0;
  private dir = 0;
  private porte: Point2 = { x: 0, z: 0 };
  private pas: Point2[] = [];
  private chez: Point2 = { x: 0, z: 0 };
  private choc: (() => void) | null = null;
  private finie = false;
  /** Une de ses phrases est à l'écran. */
  private parle = false;
  /** La dernière phrase commencée : coupé, il la reprend là. */
  private rang = 0;
  private horloge = 0;
  private readonly tas: THREE.Group;
  private readonly volantes: THREE.Group[];
  /** La pile de courrier qu'il porte, et les lettres qui en tombent. */
  private readonly pile: THREE.Group;
  private readonly lettres: { m: THREE.Group; t: number; de: THREE.Vector3; a: THREE.Vector3; ry: number }[];
  private semis = 0;

  /** `parler` : il est prêt à raconter, à partir de la phrase `rang` ; `rappel` : seulement la dernière. */
  constructor(private readonly v: Villageois, private readonly parler: (id: RencontreId, rappel: boolean, rang: number) => void) {
    const boite = (l: Lot, ton: string, p: Parameters<Lot['ajoute']>[2]) => {
      const r = l.repere(p ?? {});
      r.ajoute(forme.boite(0.36, 0.07, 0.24, 0.02, 1), ton);
      r.ajoute(forme.boite(0.24, 0.012, 0.13, 0.004, 1), '#fff6e2', { y: 0.036 });
    };
    const tas = new Lot();
    // Celles qu'il a déjà écartées
    ([[-0.85, 0.75, 0.3], [-0.35, 1.15, 1.2], [0.15, 0.85, -0.5], [0.62, 1.2, 0.8], [0.95, 0.7, 2.1], [-0.6, 1.5, -0.9], [0.3, 1.55, 0.2]] as const).forEach(([x, z, ry], i) =>
      boite(tas, CASSETTES[(i * 2 + 1) % CASSETTES.length], { x, y: 0.045, z, ry }),
    );
    boite(tas, CASSETTES[3], { x: 0.2, y: 0.115, z: 0.88, ry: 0.6, rz: 0.12 });
    this.tas = tas.mesh(materiauLot(), { contour: 0.012 });
    this.volantes = [0, 1].map((i) => {
      const l = new Lot();
      boite(l, CASSETTES[i * 3], {});
      return l.mesh(materiauLot(), { contour: 0.012 });
    });
    const lettre = (l: Lot, i: number, p: Parameters<Lot['ajoute']>[2]) => {
      const r = l.repere(p ?? {});
      // Une sur quatre est une facture : papier brun et bande rouge
      const facture = i % 4 === 2;
      r.ajoute(forme.boite(0.44, 0.035, 0.3, 0.01, 1), facture ? '#d9b98a' : ['#fffdf4', '#f7e6ea', '#e6eef8'][i % 3]);
      if (facture) r.ajoute(forme.boite(0.44, 0.006, 0.06, 0.002, 1), '#c9473f', { y: 0.019, z: 0.09 });
      else r.ajoute(forme.cylindre(0.032, 0.032, 0.012, 12), '#e0736a', { y: 0.02, z: 0.02 });
    };
    const pile = new Lot();
    for (let i = 0; i < 13; i++) lettre(pile, i, { x: Math.sin(i * 1.9) * 0.035, y: 0.02 + i * 0.037, z: Math.cos(i * 2.7) * 0.03, ry: Math.sin(i * 2.3) * 0.28 });
    this.pile = pile.mesh(materiauLot(), { contour: 0.012 });
    this.lettres = Array.from({ length: LETTRES }, (_, i) => {
      const l = new Lot();
      lettre(l, i * 3 + 1, {});
      return { m: l.mesh(materiauLot(), { contour: 0.01 }), t: 0, de: new THREE.Vector3(), a: new THREE.Vector3(), ry: 0 };
    });
  }

  get actif(): boolean {
    return this.lieu !== null;
  }

  /** Il sort en trombe : le joueur ne se dirige plus. */
  get presse(): boolean {
    return this.lieu !== null && this.etat === 'jaillit';
  }

  /** Lequel des lieux il occupe, ou `null`. */
  get rencontre(): RencontreId | null {
    return this.lieu && this.qui;
  }

  /** Il a déjà tout raconté. */
  get aFini(): boolean {
    return this.finie;
  }

  /** Il attend, sans parler ni marcher : on peut le déplacer quand on ne le voit pas. */
  get disponible(): boolean {
    return !this.parle && (this.etat === 'guette' || this.etat === 'parle');
  }

  get centre(): Point2 {
    return this.v.group.position;
  }

  get ancre(): [number, number, number] {
    const p = this.v.group.position;
    return [p.x, p.y + 1.12 * TAILLE, p.z];
  }

  /** Au vidéoclub, il est déjà en train de tout sortir quand on arrive. */
  fouiller(lieu: Lieu): void {
    this.prendre(lieu, 'videoclub');
    lieu.scene.add(this.v.group, this.tas, ...this.volantes);
    this.tas.position.set(RAYON.x, lieu.sol(RAYON.x, RAYON.z), RAYON.z);
    this.v.group.position.set(RAYON.x, lieu.sol(RAYON.x, RAYON.z), RAYON.z);
    this.reprendreFouille();
    this.v.group.rotation.y = this.dir = Math.PI;
    for (let i = 0; i < 4; i++) this.v.update(0.08);
    this.attente = DECOUVERTE;
  }

  /** Il sort du Ciné-Club sans regarder. `porte` : le pied de la porte ; `choc` : il percute le joueur. */
  jaillir(lieu: Lieu, porte: Point2, chez: Point2, reduit: boolean, choc: () => void): void {
    this.prendre(lieu, 'cineclub');
    this.porte = porte;
    this.chez = chez;
    this.choc = reduit ? null : choc;
    this.etat = reduit ? 'parle' : 'jaillit';
    this.t = 0;
    this.dir = 0;
    this.v.group.position.set(porte.x, 0, porte.z + (reduit ? 0.55 : -0.3));
    this.v.group.rotation.y = 0;
    this.v.setExpression('joyeux');
    this.v.play('repos');
    if (reduit) this.attente = 0.3;
  }

  /** À la maison, il entre derrière le joueur, sans y être invité. */
  suivreDedans(lieu: Lieu, porte: Point2, reduit: boolean): void {
    this.prendre(lieu, 'maison');
    lieu.scene.add(this.v.group);
    this.chez = porte;
    this.etat = 'arrive';
    this.t = reduit ? 0 : RETARD;
    this.v.group.visible = reduit;
    const d = reduit ? SALON : porte;
    this.v.group.position.set(d.x, lieu.sol(d.x, d.z), d.z);
    this.v.group.rotation.y = this.dir = Math.PI;
    this.v.setExpression('joyeux');
    this.v.play('repos');
    this.pas = reduit ? [] : lieu.nav.chemin(porte, lieu.nav.degager(SALON));
  }

  /** Il sort de la poste avec trois mois de courrier. `porte` : le pied de la porte. */
  sortirCharge(lieu: Lieu, porte: Point2, chez: Point2, reduit: boolean): void {
    this.prendre(lieu, 'poste');
    this.chez = chez;
    this.etat = 'arrive';
    this.t = 0;
    const seuil = { x: porte.x, z: porte.z + 0.95 };
    this.v.group.position.set(porte.x, 0, reduit ? seuil.z : porte.z - 0.3);
    this.v.group.rotation.y = this.dir = 0;
    this.v.setExpression('concentre');
    this.v.play('porter');
    this.pas = reduit ? [] : [seuil];
    lieu.scene.add(this.pile, ...this.lettres.map((l) => l.m));
    this.lettres.forEach((l) => (l.m.visible = false));
    this.porterPile(1);
  }

  /** Sur le ponton, il rêve à son empire. */
  guetter(lieu: Lieu): void {
    this.prendre(lieu, 'port');
    this.etat = 'guette';
    this.v.group.position.set(VIGIE.x, lieu.sol(VIGIE.x, VIGIE.z), VIGIE.z);
    this.v.group.rotation.y = this.dir = 0;
    this.v.setExpression('emerveille');
    this.v.play('repos');
    this.attente = 0.1;
  }

  private prendre(lieu: Lieu, qui: RencontreId): void {
    this.lieu = lieu;
    this.qui = qui;
    this.finie = false;
    this.parle = false;
    this.rang = 0;
    this.attente = null;
    this.pose = null;
    this.pas = [];
    this.v.rig.objetPivot!.visible = false;
  }

  /** Il redevient le groom de la Place. Les lettres tombées restent par terre tant qu'on ne change pas de lieu. */
  quitter(ramasse = true): void {
    if (ramasse) for (const l of this.lettres) l.m.removeFromParent();
    if (!this.lieu) return;
    this.lieu.scene.remove(this.tas, ...this.volantes, this.pile);
    this.lieu = null;
    this.v.rig.objetPivot!.visible = true;
    this.v.setExpression('joyeux');
    this.v.play(this.v.repos);
  }

  /** Coupé au milieu de l'histoire (téléphone, autre écran, quelqu'un d'autre qui parle) : il la reprend. */
  reprendre(): void {
    if (!this.lieu || !this.parle) return;
    this.parle = false;
    if (this.finie) this.finir();
    else this.attente = 1;
  }

  /** Le geste qui va avec sa phrase numéro `i`. */
  jouer(i: number): void {
    if (!this.lieu) return;
    this.etat = this.finie ? 'rappelle' : 'parle';
    this.parle = true;
    this.rang = i;
    this.attente = null;
    this.pose = POSES[this.qui][i] ?? null;
    this.geste = GESTE;
    this.v.setExpression(this.pose?.expr ?? 'joyeux');
    this.v.play(this.pose?.anim ?? this.debout);
    if (this.qui === 'poste') this.semer(1.6);
  }

  /** Comment il se tient entre deux gestes. */
  private get debout(): string {
    return this.qui === 'poste' ? 'porter' : 'repos';
  }

  /** Il a fini de parler : il retourne à ce qu'il faisait. */
  finir(): void {
    if (!this.lieu) return;
    this.finie = true;
    this.parle = false;
    this.pose = null;
    if (this.qui === 'videoclub') return this.reprendreFouille();
    if (this.qui === 'port') {
      this.etat = 'guette';
      this.v.setExpression('emerveille');
      this.v.play('repos');
      return;
    }
    this.etat = 'rentre';
    this.v.setExpression(this.qui === 'poste' ? 'concentre' : 'joyeux');
    this.v.play(this.debout);
    const p = this.v.group.position;
    this.pas = [...this.lieu.nav.chemin({ x: p.x, z: p.z }, this.lieu.nav.degager(this.chez)), this.chez];
  }

  private reprendreFouille(): void {
    this.etat = 'fouille';
    this.v.setExpression('concentre');
    this.v.play('fouiller');
  }

  toucher(): void {
    if (this.etat === 'jaillit' || this.etat === 'arrive' || this.etat === 'rentre' || this.parle) return;
    this.attente = null;
    this.parler(this.qui, this.finie, this.finie ? 0 : this.rang);
  }

  /** `muet` : un écran est posé devant, ou on ne le voit pas ; il attend pour parler. Rend `true` quand il est parti. */
  maj(dt: number, joueur: THREE.Vector3, reduit: boolean, muet: boolean): boolean {
    if (!this.lieu) return false;
    const g = this.v.group;
    const p = g.position;
    const avant = this.dir;
    let vitesse = 0;
    this.horloge += dt;
    // Sur le ponton, il attend qu'on soit à sa hauteur : avant, sa bulle cacherait le joueur
    const aPortee = Math.hypot(joueur.x - p.x, joueur.z - p.z) < (PORTEE[this.qui] ?? Infinity) && (this.qui !== 'port' || joueur.z > p.z - 0.4);
    if (this.attente !== null && !muet && aPortee && (this.attente -= dt) <= 0) {
      this.attente = null;
      this.parler(this.qui, false, this.rang);
    }
    const versJoueur = Math.atan2(joueur.x - p.x, joueur.z - p.z);

    if (this.etat === 'jaillit') {
      this.t += dt;
      const u = Math.min(1, this.t / ELAN);
      if (u < 1) {
        p.z = this.porte.z - 0.3 + u * 1.05;
        vitesse = 1.05 / ELAN;
      } else {
        this.choc?.();
        this.choc = null;
        // Il rebondit d'un petit pas
        const r = Math.min(1, (this.t - ELAN) / 0.3);
        p.z = this.porte.z + 0.75 - 0.22 * r;
        p.y = Math.sin(r * Math.PI) * 0.16;
        this.v.setExpression('surpris');
        if (this.t > ELAN + 0.55) {
          p.y = 0;
          this.etat = 'parle';
          this.attente = 0.15;
        }
      }
    } else if (this.etat === 'arrive') {
      if (this.t > 0) this.t -= dt;
      else {
        g.visible = true;
        if (this.pas.length) vitesse = this.trotter(dt, joueur, false, this.qui === 'poste' ? 1.25 : 1.7);
        if (!this.pas.length) {
          this.etat = 'parle';
          this.attente = 0.5;
        }
      }
    } else if (this.etat === 'guette') {
      this.dir = tourner(this.dir, Math.sin(this.horloge * 0.5) * 0.35, dt * 2.5);
    } else if (this.etat === 'fouille') {
      this.dir = tourner(this.dir, Math.PI, dt * 7);
    } else if (this.etat === 'rentre') {
      vitesse = this.trotter(dt, joueur, reduit, this.qui === 'poste' ? 2 : TROT);
      if (!this.pas.length) {
        this.quitter(false);
        return true;
      }
    } else {
      this.geste -= dt;
      if (this.pose && this.geste <= 0) {
        this.v.play(this.debout);
        this.pose = null;
      }
      this.dir = tourner(this.dir, this.pose?.vers ? Math.atan2(this.pose.vers.x - p.x, this.pose.vers.z - p.z) : versJoueur, dt * 7);
    }

    g.rotation.y = this.dir;
    const virage = Math.atan2(Math.sin(this.dir - avant), Math.cos(this.dir - avant)) / Math.max(dt, 1e-3);
    this.v.update(reduit && !vitesse ? 0.0001 : dt, { vitesse, virage: vitesse ? virage : 0 });
    this.jeter(reduit);
    if (this.qui === 'poste') {
      this.porterPile(1 - Math.exp(-dt * 14));
      this.tomber(dt, reduit);
    }
    return false;
  }

  /** La pile dans ses bras : elle suit avec un temps de retard, et penche. */
  private porterPile(u: number): void {
    const p = this.v.group.position;
    const c = this.pile;
    c.position.lerp(new THREE.Vector3(p.x + Math.sin(this.dir) * 0.52, p.y + 0.5 + Math.abs(Math.sin(this.horloge * 6)) * 0.02, p.z + Math.cos(this.dir) * 0.52), u);
    c.rotation.y = u === 1 ? this.dir : tourner(c.rotation.y, this.dir, u);
    c.rotation.z = Math.sin(this.horloge * 2.6) * 0.07;
  }

  /** La prochaine lettre tombe dans `s` secondes. */
  private semer(s: number): void {
    this.semis = s;
  }

  /** Des lettres glissent du haut de la pile et restent par terre. */
  private tomber(dt: number, reduit: boolean): void {
    if (reduit) return;
    if (this.semis > 0 && (this.semis -= dt) <= 0) {
      const l = this.lettres.reduce((a, b) => (b.m.visible && !a.m.visible ? a : !b.m.visible && a.m.visible ? b : b.t > a.t ? b : a));
      const cote = this.dir + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.5);
      const c = this.pile.position;
      l.de.set(c.x, c.y + 0.5, c.z);
      l.a.set(c.x + Math.sin(cote) * 0.5, 0, c.z + Math.cos(cote) * 0.5);
      l.a.y = this.lieu!.sol(l.a.x, l.a.z) + 0.03;
      l.t = 0;
      l.ry = Math.random() * 6;
      l.m.visible = true;
      // En marchant, il en sème tout le long
      if (this.etat === 'rentre') this.semis = 0.9;
    }
    if (this.etat === 'rentre' && this.semis <= 0) this.semis = 0.5;
    for (const l of this.lettres) {
      if (!l.m.visible) continue;
      l.t += dt;
      const u = Math.min(1, l.t / 1.1);
      l.m.position.lerpVectors(l.de, l.a, u);
      // Elle plane de gauche à droite avant de se poser
      l.m.position.x += Math.sin(u * Math.PI * 3) * 0.16 * (1 - u);
      l.m.rotation.set(Math.sin(u * 9) * 0.5 * (1 - u), l.ry + u, Math.cos(u * 7) * 0.4 * (1 - u));
    }
  }

  private trotter(dt: number, joueur: THREE.Vector3, reduit: boolean, allure: number): number {
    const p = this.v.group.position;
    if (reduit) {
      this.pas = [];
      return 0;
    }
    const e = this.pas[0];
    const [dx, dz] = [e.x - p.x, e.z - p.z];
    const n = Math.hypot(dx, dz);
    const pas = Math.min(allure * dt, n);
    if (n > 1e-3) {
      this.dir = tourner(this.dir, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9));
      p.x += (dx / n) * pas;
      p.z += (dz / n) * pas;
    }
    // Il contourne le joueur au lieu de lui rentrer dedans une deuxième fois
    const [ex, ez] = [p.x - joueur.x, p.z - joueur.z];
    if (Math.hypot(ex, ez) < 0.7) {
      const a = Math.atan2(ex, ez) + dt * 2.6;
      p.x = joueur.x + Math.sin(a) * 0.7;
      p.z = joueur.z + Math.cos(a) * 0.7;
    }
    p.y = this.lieu!.sol(p.x, p.z);
    if (n - pas < 0.05 || (n < 0.7 && Math.hypot(e.x - joueur.x, e.z - joueur.z) < 0.7)) this.pas.shift();
    return allure;
  }

  /** Les cassettes qui ne sont pas la bonne passent par-dessus son épaule. */
  private jeter(reduit: boolean): void {
    this.volantes.forEach((c, i) => {
      const k = (this.horloge / VOL + i / 2) % 1;
      c.visible = this.qui === 'videoclub' && this.etat === 'fouille' && !reduit && k < 0.72;
      if (!c.visible) return;
      const u = k / 0.72;
      const cote = i ? 0.55 : -0.5;
      c.position.set(RAYON.x + cote * (0.5 + u * 0.7), 1.25 + Math.sin(u * Math.PI) * 0.85 - u * 1.2, RAYON.z - 0.25 + u * 1.55);
      c.rotation.set(u * 7, i * 2 + u * 2, u * 3);
      c.scale.setScalar(Math.min(1, k * 10));
    });
  }

  detruire(): void {
    this.quitter();
    for (const g of [this.tas, ...this.volantes, this.pile, ...this.lettres.map((l) => l.m)])
      g.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
  }
}
