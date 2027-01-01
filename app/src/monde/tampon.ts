/**
 * Le tampon de la Poste, côté village : le joueur le montre quand Floyd le lui donne, puis le prend en main pour chaque tournée.
 * Même usage que `PecheMonde` : tant qu'il est actif, c'est lui qui dirige le joueur et la caméra.
 */
import * as THREE from 'three';
import { creerTampon } from '../components/poste/tampon3d';
import { sound } from '../poc/sound.js';
import { courberObjet } from './courbure';
import { TAILLE, tourner, type Villageois } from './villageois';

type Etat = 'repos' | 'recu' | 'sort' | 'tient' | 'range';
const DUREE: Partial<Record<Etat, number>> = { sort: 1.25, range: 0.3 };
/** Il s'abat dans la paume. */
const COUP = 0.72;
/** Taille du tampon, dans le repère du modèle : un vrai petit tampon, plus gros quand on le découvre. */
const EN_MAIN = 0.3;
const MONTRE = 0.42;
/** Où il le montre, dans le repère du modèle. */
const MAINS = new THREE.Vector3(0, 0.44, 0.44);
/** Hauteur du manche, que la main tient. */
const MANCHE = 0.44;

const lisse = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bondit = (u: number): number => (u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2);

export class TamponMonde {
  etat: Etat = 'repos';
  /** 0 : cadre du lieu ; 1 : gros plan sur le joueur. */
  zoom = 0;
  readonly recul = 1;
  private t = 0;
  private suite: (() => void) | null = null;
  private objet: THREE.Group | null = null;
  private caches: THREE.Object3D[] = [];
  private joueur!: Villageois;

  get active(): boolean {
    return this.etat !== 'repos';
  }

  private installer(joueur: Villageois, parent: THREE.Object3D, etat: Etat): void {
    this.finir();
    this.joueur = joueur;
    this.caches = joueur.rig.objetPivot!.children.filter((c) => c.visible);
    for (const c of this.caches) c.visible = false;
    if (!this.objet) {
      this.objet = creerTampon(0.012);
      courberObjet(this.objet);
    }
    this.objet.position.set(0, 0, 0);
    this.objet.rotation.set(0, 0, 0);
    this.objet.scale.setScalar(0.001);
    parent.add(this.objet);
    this.etat = etat;
    this.t = 0;
  }

  /** Floyd vient de le lui donner : il le tend vers nous. */
  recevoir(joueur: Villageois, scene: THREE.Scene): void {
    this.installer(joueur, scene, 'recu');
    joueur.rig.peche = {};
    joueur.play('peche');
  }

  /** Il le sort pour une tournée, et l'essaie dans sa paume. Rendu quand il est prêt ; il le garde en main. */
  async sortir(joueur: Villageois): Promise<void> {
    this.installer(joueur, joueur.rig.objetPivot!, 'sort');
    joueur.rig.tampon = {};
    joueur.play('tampon');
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
    this.objet?.removeFromParent();
    for (const c of this.caches) c.visible = true;
    this.caches = [];
    this.joueur.rig.peche = this.joueur.rig.tampon = null;
    this.joueur.play(this.joueur.repos);
    const f = this.suite;
    this.suite = null;
    f?.();
  }

  /** Une image. Rend la direction où le joueur regarde. */
  maj(dt: number, temps: number, dir: number, _camera: THREE.Camera, reduit: boolean): number {
    const avant = this.t;
    this.t += dt;
    const { t, etat } = this;
    const o = this.objet!;
    const u = Math.min(1, t / (DUREE[etat] ?? Infinity));
    const gros = etat === 'range' ? 0 : 1;
    this.zoom = reduit ? gros : this.zoom + (gros - this.zoom) * (1 - Math.exp(-dt * 7));

    const { peche, tampon } = this.joueur.rig;
    if (peche) {
      peche.montre = etat === 'range' ? 1 - u : lisse(0, 0.35, t);
      const k = etat === 'range' ? 1 - u : bondit(Math.min(1, t / 0.42));
      o.scale.setScalar(Math.max(0.001, k * MONTRE * TAILLE));
      o.position.copy(MAINS).multiplyScalar(TAILLE).add(this.joueur.group.position);
      o.position.y += Math.sin(temps * 3) * 0.014;
      // Basculé vers nous : on lit l'empreinte, puis le manche, en se balançant
      o.rotation.set(-0.98 + Math.sin(temps * 1.5) * 0.2, Math.sin(temps * 1.1) * 0.28, 0.06);
    } else if (tampon) {
      const k = etat === 'range' ? 1 - u : etat === 'sort' ? bondit(Math.min(1, t / 0.3)) : 1;
      o.scale.setScalar(Math.max(0.001, k * EN_MAIN));
      o.position.y = -MANCHE * o.scale.x;
      if (etat === 'sort') {
        tampon.leve = lisse(0.28, 0.6, t) * (1 - lisse(COUP - 0.08, COUP, t));
        tampon.frappe = lisse(COUP - 0.08, COUP, t);
        if (avant < COUP && t >= COUP) sound.posteTampon();
      } else {
        tampon.leve = 0;
        tampon.frappe = Math.max(0, (tampon.frappe ?? 0) - dt * 4);
      }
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
    this.objet?.traverse((q) => {
      const m = q as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) {
        (x as THREE.MeshLambertMaterial | undefined)?.map?.dispose();
        x?.dispose();
      }
    });
    this.objet = null;
  }
}
