/**
 * Le casque d'Émile, côté village : le joueur le montre quand il le reçoit, puis le met avant chaque séance.
 * Même usage que `TamponMonde` : tant qu'il est actif, c'est lui qui dirige le joueur et la caméra.
 */
import * as THREE from 'three';
import { creerCasque, liberer, mettreCasque } from '../poc/scene/village/casque.js';
import { sound } from '../poc/sound.js';
import { courberObjet } from './courbure';
import { TAILLE, tourner, type Villageois } from './villageois';

type Etat = 'repos' | 'recu' | 'sort' | 'tient' | 'range';
const DUREE: Partial<Record<Etat, number>> = { sort: 1.15, range: 0.3 };
const MONTRE = 0.72;
/** Où il montre le casque, dans le repère du modèle. */
const MAINS = new THREE.Vector3(0, 0.2, 0.42);
/** D'où le casque descend sur sa tête. */
const AU_DESSUS = 0.3;

const lisse = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bondit = (u: number): number => (u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2);

export class CasqueMonde {
  etat: Etat = 'repos';
  /** 0 : cadre du lieu ; 1 : gros plan sur le joueur. */
  zoom = 0;
  readonly recul = 1;
  private t = 0;
  private suite: (() => void) | null = null;
  private montre: THREE.Object3D | null = null;
  private mis: ReturnType<typeof mettreCasque> | null = null;
  private caches: THREE.Object3D[] = [];
  private joueur!: Villageois;

  get active(): boolean {
    return this.etat !== 'repos';
  }

  private installer(joueur: Villageois, etat: Etat): void {
    this.finir();
    this.joueur = joueur;
    this.caches = joueur.rig.objetPivot!.children.filter((c) => c.visible);
    for (const c of this.caches) c.visible = false;
    this.etat = etat;
    this.t = 0;
  }

  /** Émile vient de le lui donner : il le tend vers nous. */
  recevoir(joueur: Villageois, scene: THREE.Scene): void {
    this.installer(joueur, 'recu');
    this.montre = creerCasque({ contour: 0.005 });
    courberObjet(this.montre);
    this.montre.scale.setScalar(0.001);
    scene.add(this.montre);
    joueur.rig.peche = {};
    joueur.play('peche');
  }

  /** Il le met à deux mains. Rendu quand il est prêt ; il le garde. */
  async sortir(joueur: Villageois): Promise<void> {
    this.installer(joueur, 'sort');
    this.mis = mettreCasque(joueur);
    courberObjet(this.mis.casque);
    this.mis.casque.scale.setScalar(0.001);
    joueur.rig.casque = {};
    joueur.play('casque');
    sound.cabineCasque();
    await new Promise<void>((f) => (this.suite = f));
  }

  async ranger(): Promise<void> {
    if (!this.active) return;
    this.suite?.();
    this.etat = 'range';
    this.t = 0;
    await new Promise<void>((f) => (this.suite = f));
    this.finir();
  }

  /** Remet tout en place, sans attendre. */
  finir(): void {
    if (!this.active) return;
    this.etat = 'repos';
    this.zoom = 0;
    if (this.montre) {
      this.montre.removeFromParent();
      liberer(this.montre);
      this.montre = null;
    }
    this.mis?.retirer();
    this.mis = null;
    for (const c of this.caches) c.visible = true;
    this.caches = [];
    this.joueur.rig.peche = this.joueur.rig.casque = null;
    this.joueur.play(this.joueur.repos);
    const f = this.suite;
    this.suite = null;
    f?.();
  }

  /** Une image. Rend la direction où le joueur regarde. */
  maj(dt: number, temps: number, dir: number, _camera: THREE.Camera, reduit: boolean): number {
    this.t += dt;
    const { t, etat } = this;
    const u = Math.min(1, t / (DUREE[etat] ?? Infinity));
    const gros = etat === 'range' ? 0 : 1;
    this.zoom = reduit ? gros : this.zoom + (gros - this.zoom) * (1 - Math.exp(-dt * 7));

    const { peche, casque } = this.joueur.rig;
    if (peche && this.montre) {
      const o = this.montre;
      peche.montre = etat === 'range' ? 1 - u : lisse(0, 0.35, t);
      o.scale.setScalar(Math.max(0.001, (etat === 'range' ? 1 - u : bondit(Math.min(1, t / 0.42))) * MONTRE * TAILLE));
      o.position.copy(MAINS).multiplyScalar(TAILLE).add(this.joueur.group.position);
      o.position.y += Math.sin(temps * 3) * 0.014;
      o.rotation.set(0, Math.sin(temps * 1.1) * 0.34, Math.sin(temps * 1.6) * 0.05);
    } else if (casque && this.mis) {
      // Les coussinets se posent à 0,56 s, avec le bruit sourd (`sound.cabineCasque`)
      const o = this.mis.casque;
      const descend = etat === 'sort' ? lisse(0.24, 0.56, t) : 1;
      o.scale.setScalar(Math.max(0.001, etat === 'range' ? 1 - u : etat === 'sort' ? bondit(Math.min(1, t / 0.2)) : 1));
      o.position.y = AU_DESSUS * (1 - descend);
      casque.leve = etat === 'sort' ? lisse(0, 0.16, t) * (1 - descend) : 0;
      casque.pose = etat === 'sort' ? lisse(0.3, 0.56, t) * (1 - lisse(0.86, 1.15, t)) : 0;
    }

    if (u >= 1 && (etat === 'sort' || etat === 'range')) {
      if (etat === 'sort') this.etat = 'tient';
      const f = this.suite;
      this.suite = null;
      f?.();
    }
    return tourner(dir, 0, 1 - Math.exp(-dt * 10));
  }

  detruire(): void {
    this.finir();
  }
}
