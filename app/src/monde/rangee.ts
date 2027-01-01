/**
 * Le joueur et ses deux voisins, vus de dos et en 3D : debout devant les cinq portes, puis dans leur rangée.
 * Le canvas couvre le cadre entier (475 × 844), avec la caméra du hall puis celle de la rangée.
 */
import * as THREE from 'three';
import { libererRendu } from '../poc/scene/rendu3d.js';
import { uniformsCourbure } from './courbure';
import { hauteurAssise, versVillageois, type Villageois } from './villageois';
import { cameraHall, xPorte } from './vues';
import type { AvatarBrut } from './foule';

const [L, H] = [475, 844];
/** Pixels de l'écran par unité, dans la rangée. */
const PPU = 104.5;
/** Dans la rangée : x de chacun à l'écran, comme les dossiers de `Spectacle`. */
const X_RANGEE = [-129, 0, 129];
const X_HALL = [-0.74, 0, 0.74];
const Z_HALL = [2.7, 2.9, 2.7];
const [Z_PORTE, DEPARTS] = [0.45, [0.14, 0, 0.26]];

/** Aux pieds de chacun, devant les portes, en pixels du cadre. */
export function piedsHall(): { x: number; y: number }[] {
  const c = cameraHall();
  return X_HALL.map((x, i) => {
    const v = new THREE.Vector3(x, 0, Z_HALL[i] + 0.2).project(c);
    return { x: ((v.x + 1) / 2) * L, y: ((1 - v.y) / 2) * H };
  });
}

export type PoseRangee = 'assis' | 'saluer' | 'danser';

export interface Tenue {
  pose: PoseRangee;
  /** Décalage à l'écran, en pixels du cadre (négatif : vers le haut). */
  y: number;
  /** Penchement en degrés. */
  r: number;
  /** Tassement. */
  sy: number;
}

export class RangeeVivante {
  private readonly rendu: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly hall = cameraHall();
  private readonly siege: THREE.PerspectiveCamera;
  private readonly gens: { socle: THREE.Group; v: Villageois; pose: string }[];

  constructor(private readonly toile: HTMLCanvasElement, avatars: readonly AvatarBrut[]) {
    this.rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, alpha: true });
    this.rendu.setClearColor(0, 0);
    this.tailler();
    const d = 14;
    const pente = (8.4 * Math.PI) / 180;
    this.siege = new THREE.PerspectiveCamera((2 * Math.atan(H / PPU / 2 / d) * 180) / Math.PI, L / H, 0.1, 40);
    this.siege.position.set(0, 0.92 + d * Math.sin(pente), d * Math.cos(pente));
    this.siege.lookAt(0, 0.92, 0);
    // Le point visé tombe à 771 px du haut, là où sont les fauteuils
    this.siege.setViewOffset(L, H, 0, H / 2 - 771, L, H);
    const soleil = new THREE.DirectionalLight(0xffe2b8, 1.1);
    soleil.position.set(-2, 4, 3);
    this.scene.add(new THREE.HemisphereLight(0xfff2e0, 0x6a3a3a, 1.9), soleil);
    this.gens = avatars.map((a) => {
      const socle = new THREE.Group();
      const v = versVillageois(a);
      v.group.rotation.y = Math.PI;
      socle.add(v.group);
      this.scene.add(socle);
      return { socle, v, pose: '' };
    });
  }

  /** Assez de pixels pour l'écran, sans dépasser deux par unité du cadre. */
  tailler(): void {
    const k = Math.min(2, Math.max(1, (this.toile.getBoundingClientRect().width / L) * window.devicePixelRatio || 1));
    this.rendu.setPixelRatio(1);
    this.rendu.setSize(Math.round(L * k), Math.round(H * k), false);
  }

  private jouer(g: RangeeVivante['gens'][number], pose: string): void {
    if (g.pose === pose) return;
    g.pose = pose;
    g.v.play(pose);
  }

  /** Devant les portes : `marche` va de 0 à 1 jusqu'à la porte de la salle `n`. */
  devantLesPortes(dt: number, marche: number, n: number): void {
    this.gens.forEach((g, i) => {
      const u = Math.max(0, Math.min(1, (marche - DEPARTS[i]) / (1 - 0.26)));
      const [dx, dz] = [xPorte(n) - X_HALL[i], Z_PORTE - Z_HALL[i]];
      g.socle.scale.set(1, 1, 1);
      g.socle.rotation.z = 0;
      g.socle.position.set(X_HALL[i] + dx * u, 0, Z_HALL[i] + dz * u);
      g.socle.visible = u < 1;
      const va = u > 0 && u < 1;
      g.v.group.rotation.y = va ? Math.atan2(dx, dz) : Math.PI;
      g.v.group.position.y = 0;
      this.jouer(g, va ? 'marche' : g.v.repos);
      g.v.update(dt, { vitesse: va ? 2.6 : 0 });
    });
    this.rendre(this.hall);
  }

  dansLaRangee(dt: number, tenues: readonly Tenue[]): void {
    this.gens.forEach((g, i) => {
      const { pose, y, r, sy } = tenues[i];
      g.socle.visible = true;
      g.socle.position.set(X_RANGEE[i] / PPU, -y / PPU, 0);
      g.socle.rotation.z = (-r * Math.PI) / 180;
      g.socle.scale.set(1, sy, 1);
      g.v.group.rotation.y = Math.PI;
      g.v.group.position.y = pose === 'assis' ? hauteurAssise(0.32) : 0;
      this.jouer(g, pose);
      g.v.update(dt);
    });
    this.rendre(this.siege);
  }

  private rendre(cam: THREE.Camera): void {
    const u = uniformsCourbure;
    const avant = [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value];
    u.uCourbure.value = u.uCentreZ.value = u.uRayonTrou.value = 0;
    this.rendu.render(this.scene, cam);
    [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value] = avant;
  }

  detruire(): void {
    for (const g of this.gens) g.v.dispose();
    this.scene.clear();
    libererRendu(this.rendu);
  }
}
