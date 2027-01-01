/**
 * La première visite du cinéma, guidée par Boby (manifeste §16) : il marche devant, le joueur le suit.
 * Ici, où il se tient et ce qu'il fait ; ce qu'il dit est dans `i18n/repliquesAccueil.ts`, une pose par phrase.
 * Tant qu'elle dure, un seul endroit répond à la fois, et seulement quand il a fini de parler.
 */
import * as THREE from 'three';
import { BOBY_SPEC } from '../poc/scene/village/especes.js';
import { creerPeintureDos } from '../poc/scene/village/boby.js';
import { mallette, site } from './batiments';
import { CAISSE, DECALAGE } from './bazar';
import type { Point2 } from './chemin';
import { courberObjet } from './courbure';
import { Lot, forme, materiauLot } from './lot';
import { chantier, finir } from './piece';
import type { ActionId, Lieu, LieuId, PointAction } from './types';
import { TAILLE, tourner, type Villageois } from './villageois';

export type EtapeAccueil = 'boite' | 'programme' | 'collection' | 'telephone';
export type SceneAccueil = 'hall' | 'salle' | 'cinq' | 'chemin' | 'bureau' | 'collection' | 'telephone';

/** Où se joue chaque étape ; le premier lieu est celui où l'on reprend si le joueur est ailleurs. */
const OU: Record<EtapeAccueil, [LieuId, SceneAccueil][]> = {
  boite: [['hall', 'hall'], ['salle-1', 'salle']],
  programme: [['salle-1', 'cinq'], ['hall', 'chemin'], ['bureau', 'bureau']],
  collection: [['bureau', 'collection']],
  telephone: [['bureau', 'telephone']],
};
export const lieuAccueil = (e: EtapeAccueil, l?: LieuId): LieuId => (OU[e].find((o) => o[0] === l) ?? OU[e][0])[0];

/** Les scènes d'une étape, dans l'ordre. */
export const scenesAccueil = (e: EtapeAccueil): SceneAccueil[] => OU[e].map((o) => o[1]);

interface PoseGuide {
  anim: string;
  expr: string;
  /** Ce qu'il montre d'abord, puis ce qu'il montre ensuite ; sinon, il regarde le joueur. */
  vers?: Point2;
  puis?: Point2;
  /** Le joueur va s'asseoir. */
  assied?: boolean;
}
interface Fiche {
  place: Point2;
  poses: PoseGuide[];
  /** Le seul endroit qui répond une fois qu'il a parlé. */
  ouvre?: ActionId;
  /** Où il va attendre le joueur ; `porte` : il finit par la pousser. */
  va?: Point2;
  porte?: Point2;
}

const CASSE = { x: -3.41, z: 5.1 };
/** La bonne place, celle où il installe le joueur. */
export const BONNE_PLACE = { x: -1.45, z: 5.1 };
const BOITE = { x: -0.95, y: 0.34, z: 0.66 };
const CARTON = { x: CAISSE.x + DECALAGE, z: CAISSE.z };
const ECRAN = { x: -1.65, z: 1 };
const BUREAU = { x: 0.75, z: 3.5 };

const FICHES: Record<SceneAccueil, Fiche> = {
  hall: {
    place: { x: -0.95, z: 4.1 },
    poses: [
      { anim: 'applaudir', expr: 'fier' },
      // La flaque de peinture, au pied de son pot
      { anim: 'repos', expr: 'joyeux', vers: { x: 1.9, z: 3.7 } },
      { anim: 'saluer', expr: 'joyeux', vers: { x: -2.75, z: 0 } },
    ],
    ouvre: 'porte-1',
    // À droite de la porte : plus à gauche, on ne le verrait pas depuis l'entrée
    va: { x: -1.85, z: 1.65 },
  },
  salle: {
    place: { x: 0.62, z: 3.5 },
    poses: [
      { anim: 'saluer', expr: 'surpris', vers: CASSE, puis: { x: 3.41, z: 5.1 } },
      { anim: 'contempler', expr: 'fier', assied: true },
      { anim: 'contempler', expr: 'joyeux', vers: { x: 0.3, z: 0 } },
      { anim: 'repos', expr: 'fatigue' },
      { anim: 'saluer', expr: 'joyeux', vers: BOITE },
    ],
    ouvre: 'boite',
  },
  cinq: {
    place: { x: 0.62, z: 3.5 },
    poses: [
      { anim: 'applaudir', expr: 'emerveille' },
      { anim: 'saluer', expr: 'joyeux' },
    ],
    ouvre: 'sortie',
    va: { x: 1.0, z: 9.7 },
  },
  chemin: { place: { x: -3.9, z: 2.3 }, poses: [], ouvre: 'bureaux', va: { x: -5.35, z: 1.3 }, porte: { x: -5.35, z: 0.1 } },
  bureau: {
    place: BUREAU,
    poses: [
      { anim: 'saluer', expr: 'surpris' },
      { anim: 'contempler', expr: 'fier', vers: ECRAN },
      { anim: 'repos', expr: 'joyeux' },
    ],
    ouvre: 'ordinateur',
  },
  collection: {
    place: BUREAU,
    poses: [
      { anim: 'applaudir', expr: 'emerveille' },
      { anim: 'repos', expr: 'joyeux' },
      { anim: 'contempler', expr: 'fier', vers: CARTON },
    ],
    ouvre: 'carton',
  },
  telephone: {
    place: BUREAU,
    poses: [
      { anim: 'repos', expr: 'fier' },
      { anim: 'repos', expr: 'fatigue' },
      { anim: 'saluer', expr: 'joyeux' },
    ],
  },
};
/** Il s'est pris dans la bande avant que le joueur entre, et il y reste. */
const EMMELE: readonly SceneAccueil[] = ['bureau', 'collection', 'telephone'];

const GESTE = 2.1;
/** Arrivé le premier, il fait signe de temps en temps. */
const SIGNE = 4.5;
const TROT = 2.3;
/** Le temps que le volet s'ouvre et qu'on découvre la pièce. */
const DECOUVERTE = 1.1;

/** Bande de cassette : un ruban plat, vu des deux côtés, le long d'une courbe fermée ou non. */
function ruban(pts: [number, number, number][], l: number, ferme = false): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), ferme);
  const n = pts.length * 5;
  const pos: number[] = [];
  const idx: number[] = [];
  const haut = new THREE.Vector3(0, 1, 0);
  for (const cote of [0, 1])
    for (let i = 0; i <= n; i++) {
      const p = c.getPoint(i / n);
      const t = c.getTangent(i / n);
      // Il vrille un peu, comme une vraie bande
      const a = Math.sin(i * 0.37) * 0.7;
      const large = haut.clone().addScaledVector(t, -haut.dot(t));
      if (large.lengthSq() < 1e-4) large.set(1, 0, 0);
      large.normalize().applyAxisAngle(t, a).multiplyScalar(l / 2);
      const nor = new THREE.Vector3().crossVectors(large, t).normalize().multiplyScalar(cote ? 0.003 : -0.003);
      for (const k of [-1, 1]) pos.push(p.x + large.x * k + nor.x, p.y + large.y * k + nor.y, p.z + large.z * k + nor.z);
      if (i < n) {
        const q = (cote * (n + 1) + i) * 2;
        if (cote) idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
        else idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const BANDE = ['#2c2226', '#6b5660'] as [string, string];
/** La bande autour de lui : elle bouge avec lui. */
function creerEmmele(): THREE.Group {
  const l = new Lot();
  const tours = (n: number, y0: number, y1: number, r: number, graine: number) => {
    const pts: [number, number, number][] = [];
    const m = n * 9;
    for (let i = 0; i <= m; i++) {
      const u = i / m;
      const a = u * n * Math.PI * 2 + graine;
      const k = r * (1 + 0.08 * Math.sin(i * 1.7 + graine));
      pts.push([Math.sin(a) * k, y0 + (y1 - y0) * u + 0.022 * Math.sin(i * 1.1 + graine * 3), Math.cos(a) * k * 0.94]);
    }
    return ruban(pts, 0.045);
  };
  l.ajoute(tours(4, 0.16, 0.44, 0.235, 0.4), BANDE);
  l.ajoute(tours(3, 0.42, 0.2, 0.25, 2.2), BANDE);
  // Une boucle en travers de la tête, par-dessus une oreille
  const tete: [number, number, number][] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const q = new THREE.Vector3(Math.cos(a) * 0.3, Math.sin(a) * 0.05, Math.sin(a) * 0.285).applyEuler(new THREE.Euler(0.16, 0, 0.5));
    tete.push([q.x, 0.63 + q.y, q.z]);
  }
  l.ajoute(ruban(tete, 0.045, true), BANDE);
  return l.mesh(materiauLot(), { contour: 0.008 });
}

/** Le reste traîne par terre, de ses pieds jusqu'à la cassette vidée : posé dans la pièce, il ne tourne pas avec lui. */
function creerBandeAuSol(): THREE.Group {
  const l = new Lot();
  const sol: [number, number, number][] = [[0.02, 0.03, 0.06], [0.14, 0.04, 0.12]];
  for (let i = 0; i < 16; i++) {
    const u = i / 15;
    sol.push([0.26 + u * 0.72 + 0.1 * Math.sin(i * 1.5), 0.045 + 0.02 * (i % 2), 0.16 + 0.26 * u + 0.17 * Math.sin(i * 0.95)]);
  }
  l.ajoute(ruban(sol, 0.045), BANDE);
  const k = l.repere({ x: 1.06, y: 0.03, z: 0.4, ry: 0.7 });
  k.ajoute(forme.boite(0.3, 0.055, 0.19, 0.015, 1), '#3c4a63');
  k.ajoute(forme.boite(0.2, 0.01, 0.1, 0.003, 1), '#fff6e2', { y: 0.03 });
  return l.mesh(materiauLot(), { contour: 0.008 });
}

type Etat = 'parle' | 'marche' | 'attend' | 'parti';

export class BobyAccueil {
  private lieu: Lieu | null = null;
  private scene: SceneAccueil = 'hall';
  private etat: Etat = 'parle';
  private attente: number | null = null;
  private pose: PoseGuide | null = null;
  private geste = 0;
  private dir = 0;
  private pas: Point2[] = [];
  private finie = false;
  /** Une de ses phrases est à l'écran. */
  private parle = false;
  private rang = 0;
  private horloge = 0;
  private readonly faites = new Set<SceneAccueil>();
  private point: PointAction | null = null;
  private emmele: THREE.Group | null = null;
  private auSol: THREE.Group | null = null;
  private boite: THREE.Group | null = null;
  private peinture: THREE.Object3D | null = null;

  /** `parler` : il est prêt, à partir de la phrase `rang` ; `rappel` : on l'a touché après coup. `installer` : le joueur va s'asseoir. */
  constructor(
    private readonly v: Villageois,
    private readonly parler: (s: SceneAccueil, rappel: boolean, rang: number) => void,
    private readonly installer: () => void,
  ) {}

  get actif(): boolean {
    return this.lieu !== null;
  }

  /** Est-il là ? Il a pu passer la porte devant. */
  get present(): boolean {
    return this.lieu !== null && this.etat !== 'parti';
  }

  get centre(): Point2 {
    return this.v.group.position;
  }

  get ancre(): [number, number, number] {
    const p = this.v.group.position;
    return [p.x, p.y + 1.12 * TAILLE, p.z];
  }

  permet(id: ActionId): boolean {
    return this.finie && FICHES[this.scene].ouvre === id;
  }

  entrer(lieu: Lieu, etape: EtapeAccueil, reduit: boolean): void {
    const scene = OU[etape].find((o) => o[0] === lieu.id)?.[1];
    if (!scene) return;
    this.lieu = lieu;
    this.scene = scene;
    const f = FICHES[scene];
    this.parle = false;
    this.rang = 0;
    this.pose = null;
    this.pas = [];
    this.finie = this.faites.has(scene) || !f.poses.length;
    this.etat = this.finie ? 'attend' : 'parle';
    this.attente = this.finie ? null : DECOUVERTE;
    const d = lieu.nav.degager(this.finie && f.va && f.poses.length ? f.va : f.place);
    const g = this.v.group;
    g.visible = true;
    g.position.set(d.x, lieu.sol(d.x, d.z), d.z);
    g.rotation.y = this.dir = 0;
    lieu.scene.add(g);
    this.v.rig.objetPivot!.visible = false;
    this.v.setExpression('joyeux');
    this.v.play('repos');
    // Il s'est adossé au mur qu'il venait de peindre
    if (!this.peinture) {
      this.peinture = creerPeintureDos(BOBY_SPEC.corpsEchelle, '#4fa396');
      courberObjet(this.peinture);
    }
    this.v.rig.torse!.add(this.peinture!);
    if (EMMELE.includes(scene)) {
      this.emmele ??= creerEmmele();
      g.add(this.emmele);
      this.auSol ??= creerBandeAuSol();
      this.auSol.position.copy(g.position);
      this.auSol.scale.copy(g.scale);
      lieu.scene.add(this.auSol);
    }
    if (scene === 'salle') this.poserBoite(lieu);
    if (this.finie && !f.poses.length && f.va) this.marcher(f.va, reduit);
  }

  private ajouterPoint(lieu: Lieu, p: PointAction): void {
    this.point = p;
    lieu.points.push(p);
  }

  /** La même mallette qu'au guichet et sur `/open`, au bord de la scène. */
  private poserBoite(lieu: Lieu): void {
    if (!this.boite) {
      const ch = chantier();
      mallette(site(ch, 0, 0), 0, 0, 0, 0.95, 0.3);
      this.boite = new THREE.Group();
      finir(this.boite, ch);
    }
    this.boite.position.set(BOITE.x, BOITE.y, BOITE.z);
    lieu.scene.add(this.boite);
    this.ajouterPoint(lieu, {
      id: 'boite', x: BOITE.x + 0.15, z: 1.95, r: 1.2, ancre: [BOITE.x, 1.5, BOITE.z],
      boite: new THREE.Box3(new THREE.Vector3(BOITE.x - 0.75, 0, -0.2), new THREE.Vector3(BOITE.x + 0.75, 1.35, 1.3)), regard: Math.PI,
    });
  }

  quitter(): void {
    if (!this.lieu) return;
    if (this.point) this.lieu.points.splice(this.lieu.points.indexOf(this.point), 1);
    this.point = null;
    this.boite?.removeFromParent();
    this.emmele?.removeFromParent();
    this.auSol?.removeFromParent();
    this.peinture?.removeFromParent();
    this.v.group.removeFromParent();
    this.lieu = null;
    this.v.rig.objetPivot!.visible = true;
    this.v.setExpression('joyeux');
    this.v.play(this.v.repos);
  }

  /** Coupé au milieu d'une phrase : il la reprend. */
  reprendre(): void {
    if (!this.lieu || !this.parle) return;
    this.parle = false;
    if (!this.finie) this.attente = 1;
  }

  /** Le geste qui va avec sa phrase numéro `i` ; `rappel` : il montre seulement le chemin. */
  jouer(i: number, rappel = false): void {
    if (!this.lieu) return;
    this.parle = true;
    this.attente = null;
    if (!rappel) this.rang = i;
    const { poses } = FICHES[this.scene];
    this.pose = rappel ? { ...(poses[poses.length - 1] ?? { anim: 'saluer', expr: 'joyeux' }), assied: false } : (poses[i] ?? null);
    this.geste = GESTE;
    this.v.setExpression(this.pose?.expr ?? 'joyeux');
    this.v.play(this.pose?.anim ?? 'repos');
    if (this.pose?.assied) this.installer();
  }

  /** Il se tait le temps d'un film, puis reprendra à la phrase `rang`. */
  patienter(rang: number): void {
    this.parle = false;
    this.rang = rang;
    this.attente = 0.8;
  }

  /** Il a tout dit : il part devant, et l'endroit suivant répond. */
  finir(reduit: boolean): void {
    if (!this.lieu) return;
    const premiere = !this.finie;
    this.parle = false;
    this.finie = true;
    this.pose = null;
    this.faites.add(this.scene);
    this.v.play('repos');
    this.v.setExpression('joyeux');
    const { va } = FICHES[this.scene];
    if (premiere && va) this.marcher(va, reduit);
    else this.etat = 'attend';
  }

  private marcher(a: Point2, reduit: boolean): void {
    const p = this.v.group.position;
    const but = this.lieu!.nav.degager(a);
    if (reduit) {
      p.set(but.x, this.lieu!.sol(but.x, but.z), but.z);
      this.etat = 'attend';
      return;
    }
    this.etat = 'marche';
    this.pas = this.lieu!.nav.chemin({ x: p.x, z: p.z }, but);
    const { porte } = FICHES[this.scene];
    if (porte) this.pas.push(porte);
  }

  toucher(): void {
    if (this.parle || this.etat === 'marche' || this.etat === 'parti') return;
    this.attente = null;
    this.parler(this.scene, this.finie, this.finie ? 0 : this.rang);
  }

  /** `muet` : un écran est posé devant, ou on ne le voit pas ; il attend pour parler. */
  maj(dt: number, joueur: THREE.Vector3, reduit: boolean, muet: boolean): void {
    if (!this.lieu || this.etat === 'parti') return;
    const g = this.v.group;
    const p = g.position;
    const avant = this.dir;
    let vitesse = 0;
    this.horloge += dt;
    if (this.attente !== null && !muet && (this.attente -= dt) <= 0) {
      this.attente = null;
      this.parler(this.scene, false, this.rang);
    }
    if (this.etat === 'marche') {
      vitesse = this.avancer(dt);
      if (!this.pas.length) {
        vitesse = 0;
        if (FICHES[this.scene].porte) {
          this.etat = 'parti';
          g.visible = false;
          return;
        }
        this.etat = 'attend';
      }
    } else {
      this.geste -= dt;
      if (this.pose && this.geste <= 0) {
        this.v.play('repos');
        this.pose = null;
      } else if (this.etat === 'attend' && FICHES[this.scene].va && !this.parle && !reduit && this.geste < -SIGNE) {
        this.pose = { anim: 'saluer', expr: 'joyeux' };
        this.geste = GESTE;
        this.v.play('saluer');
      }
      const q = (this.geste < GESTE * 0.45 && this.pose?.puis) || this.pose?.vers || joueur;
      this.dir = tourner(this.dir, Math.atan2(q.x - p.x, q.z - p.z), dt * 7);
    }
    g.rotation.y = this.dir;
    const virage = Math.atan2(Math.sin(this.dir - avant), Math.cos(this.dir - avant)) / Math.max(dt, 1e-3);
    this.v.update(reduit && !vitesse ? 0.0001 : dt, { vitesse, virage: vitesse ? virage : 0 });
    if (reduit) return;
    // La bande glisse, il se débat un peu
    if (this.emmele) this.emmele.rotation.z = Math.sin(this.horloge * 3.1) * 0.02;
    // La mallette tressaute de temps en temps, pour qu'on la remarque
    if (this.boite) {
      const u = (this.horloge % 2.6) / 0.5;
      const saut = this.finie && u < 1 ? Math.sin(u * Math.PI) : 0;
      this.boite.position.y = BOITE.y + saut * 0.12;
      this.boite.rotation.z = saut * 0.07;
    }
  }

  private avancer(dt: number): number {
    const p = this.v.group.position;
    let reste = TROT * dt;
    while (this.pas.length && reste > 0) {
      const e = this.pas[0];
      const [dx, dz] = [e.x - p.x, e.z - p.z];
      const n = Math.hypot(dx, dz);
      if (n > 1e-3) this.dir = tourner(this.dir, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9));
      if (n > reste) {
        p.x += (dx / n) * reste;
        p.z += (dz / n) * reste;
        break;
      }
      p.x = e.x;
      p.z = e.z;
      reste -= n;
      this.pas.shift();
    }
    p.y = this.lieu!.sol(p.x, p.z);
    return TROT;
  }

  detruire(): void {
    this.quitter();
    for (const g of [this.boite, this.emmele, this.auSol, this.peinture])
      g?.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
  }
}
