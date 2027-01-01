/**
 * La pêche, côté village : le joueur sort sa canne, lance, puis montre ce qu'il a remonté.
 * Entre les deux, le mini-jeu (`components/peche`) couvre l'écran. Ici, rien que les gestes et la mise en scène.
 */
import * as THREE from 'three';
import type { Espece } from '../components/peche/poissons';
import { boule, fondre, forme, fut } from '../poc/scene/village/fonte.js';
import { BOUT_CANNE, CANNE_BAMBOU } from '../poc/scene/village/joseph.js';
import { sound } from '../poc/sound.js';
import { courber, courberObjet } from './courbure';
import { creerPoisson3d, longueur3d, type Poisson3d } from './poisson3d';
import { NIVEAU_EAU } from './terrain';
import { TAILLE, tourner, type Villageois } from './villageois';

type Etat = 'repos' | 'lance' | 'attend' | 'tire' | 'sort' | 'montre' | 'relache' | 'casse' | 'range';
const DUREE: Partial<Record<Etat, number>> = { lance: 2.1, tire: 0.75, sort: 0.8, relache: 0.8, casse: 1, range: 0.35 };
/** Le temps que le poisson sorte de l'eau et arrive dans ses bras. */
export const AVANT_PRISE = DUREE.tire! + DUREE.sort!;
/** Où finit le lancer, depuis le bord. */
const PORTEE = 1.75;
/** Où il tient sa prise, dans le repère du modèle. */
const MAINS = new THREE.Vector3(0, 0.475, 0.36);
const POINTS = 18;

const lisse = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Le bouchon de Joseph, l'hameçon dessous et le ver assis dessus. */
function montage(): THREE.Group {
  const g = new THREE.Group();
  const crochet = new THREE.TorusGeometry(0.036, 0.006, 6, 18, Math.PI * 1.2);
  const ver = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([[-0.04, -0.36, 0], [-0.01, -0.325, 0.012], [0.004, -0.29, 0.012], [-0.012, -0.25, 0.012], [0.006, -0.215, 0.012]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 20, 0.0175, 8);
  g.add(fondre([
    forme(boule(0.05, 18, 14), '#33908C'),
    forme(boule(0.0505, 18, 10), '#FFFDF6', [0, -0.014, 0], [0, 0, 0], [0.99, 0.74, 0.99]),
    forme(fut(0.008, 0.008, 0.11, 8), '#FFFDF6', [0, 0.02, 0]),
    forme(fut(0.003, 0.003, 0.16, 5), '#F7F1E2', [0, -0.13, 0]),
    forme(fut(0.006, 0.006, 0.13, 6), '#C9D2DC', [0.036, -0.27, 0]),
    forme(crochet, '#C9D2DC', [0, -0.335, 0], [0, 0, Math.PI * 0.94]),
    forme(ver, '#F58CA0'),
    forme(boule(0.022, 12, 10), '#F58CA0', [0.006, -0.21, 0.012]),
    ...[-1, 1].map((s) => forme(boule(0.005, 8, 6), '#33261c', [0.006 + s * 0.008, -0.206, 0.032])),
  ], { contour: 0.0045 }));
  courberObjet(g);
  return g;
}

export class PecheMonde {
  etat: Etat = 'repos';
  /** 0 : cadre du village ; 1 : gros plan sur le joueur et sa prise. */
  zoom = 0;
  /** La caméra recule pour qu'un très long poisson tienne à l'écran. */
  recul = 1;
  private t = 0;
  private dir = 0;
  private suite: (() => void) | null = null;
  private readonly canne = new THREE.Group();
  private readonly bouchon = montage();
  private readonly fil: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly rond: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly eau = new THREE.Vector3();
  private readonly bout = new THREE.Vector3();
  private readonly mains = new THREE.Vector3();
  private caches: THREE.Object3D[] = [];
  private prise: THREE.Object3D | null = null;
  private poisson: Poisson3d | null = null;
  private vieRond = 9;
  private joueur!: Villageois;
  private scene!: THREE.Scene;

  constructor() {
    const c = fondre(CANNE_BAMBOU.formes(true), { contour: 0.004 });
    this.canne.add(c);
    courberObjet(this.canne);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 6), 3));
    geo.setIndex(Array.from({ length: POINTS - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
    this.fil = new THREE.Mesh(geo, courber(new THREE.MeshBasicMaterial({ color: '#fffaf0', side: THREE.DoubleSide, fog: false })));
    this.rond = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 36).rotateX(-Math.PI / 2), courber(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, fog: false })));
    for (const m of [this.fil, this.rond]) m.frustumCulled = false;
  }

  get active(): boolean {
    return this.etat !== 'repos';
  }

  private passer(etat: Etat): Promise<void> {
    this.etat = etat;
    this.t = 0;
    return new Promise((f) => (this.suite = f));
  }

  private installer(joueur: Villageois, scene: THREE.Scene): void {
    this.joueur = joueur;
    this.scene = scene;
    const pivot = joueur.rig.objetPivot!;
    this.caches = pivot.children.filter((c) => c.visible);
    for (const c of this.caches) c.visible = false;
    joueur.rig.peche = {};
    joueur.play('peche');
    scene.add(this.bouchon, this.fil, this.rond);
    this.bouchon.visible = this.fil.visible = this.rond.visible = false;
  }

  /** Sort la canne et lance. Rendu quand le ver est sous l'eau. */
  lancer(joueur: Villageois, scene: THREE.Scene, bord: { dir: number; x: number; z: number }): Promise<void> {
    this.installer(joueur, scene);
    joueur.rig.objetPivot!.add(this.canne);
    this.dir = bord.dir;
    this.eau.set(bord.x + Math.sin(bord.dir) * PORTEE, NIVEAU_EAU + 0.03, bord.z + Math.cos(bord.dir) * PORTEE);
    return this.passer('lance');
  }

  /** Ça tire : le ver remonte le poisson jusque dans ses bras. Sans poisson, la ligne est revenue vide. */
  async remonter(espece: Espece | null): Promise<void> {
    if (!this.active) return;
    if (!espece) {
      await this.passer('casse');
      this.finir();
      return;
    }
    this.poisson = creerPoisson3d(espece);
    this.recul = Math.max(1, longueur3d(espece) / 1.05);
    this.prise = this.poisson.objet;
    this.prise.visible = false;
    this.scene.add(this.prise);
    // `finir` a pu tout arrêter entre deux gestes : on n'enchaîne pas
    await this.passer('tire');
    if (!this.active) return;
    this.plouf(1);
    await this.passer('sort');
    if (!this.active) return;
    this.etat = 'montre';
    this.t = 0;
  }

  /** Joseph vient de lui donner la canne : il la montre. */
  recevoir(joueur: Villageois, scene: THREE.Scene): void {
    this.installer(joueur, scene);
    this.recul = 1;
    this.canne.rotation.set(0, 0, 0);
    scene.add(this.canne);
    this.prise = this.canne;
    this.etat = 'montre';
    this.t = 0;
  }

  /** Il remet le poisson à l'eau, ou range la canne reçue. */
  async ranger(): Promise<void> {
    if (!this.active) return;
    if (this.poisson) {
      await this.passer('relache');
      if (!this.active) return;
      this.plouf(1);
    }
    await this.passer('range');
    this.finir();
  }

  /** Remet tout en place, sans attendre. */
  finir(): void {
    if (!this.active) return;
    this.etat = 'repos';
    this.zoom = 0;
    const f = this.suite;
    this.suite = null;
    this.canne.removeFromParent();
    this.canne.position.set(0, 0, 0);
    this.canne.rotation.set(0, 0, 0);
    this.canne.scale.setScalar(1);
    this.scene.remove(this.bouchon, this.fil, this.rond);
    this.jeter();
    this.prise = null;
    for (const c of this.caches) c.visible = true;
    this.caches = [];
    this.joueur.rig.peche = null;
    this.joueur.play(this.joueur.repos);
    f?.();
  }

  private jeter(): void {
    this.poisson?.liberer();
    this.poisson = null;
  }

  private plouf(gros = 0): void {
    sound.pechePlouf(gros);
    this.vieRond = 0;
    this.rond.scale.setScalar(0.1);
    this.rond.userData.gros = gros;
    this.rond.position.set(this.eau.x, NIVEAU_EAU + 0.03, this.eau.z);
  }

  /** Une image. Rend la direction où le joueur regarde. */
  maj(dt: number, temps: number, dir: number, camera: THREE.Camera, reduit: boolean): number {
    const avant = this.t;
    this.t += dt;
    const { t, etat } = this;
    const duree = DUREE[etat] ?? Infinity;
    const u = Math.min(1, t / duree);
    const pose = this.joueur.rig.peche!;
    const p = this.joueur.group.position;
    let vers = this.dir;

    if (etat === 'lance') {
      this.canne.scale.setScalar(Math.max(0.001, lisse(0, 0.3, t)));
      pose.arme = lisse(0.3, 0.72, t) * (1 - lisse(0.86, 1.02, t));
      pose.tend = lisse(0.86, 1.06, t);
      if (avant < 0.86 && t >= 0.86) sound.pecheLancer();
      if (avant < 1.5 && t >= 1.5) this.plouf();
    } else if (etat === 'attend') {
      pose.tend = 1;
    } else if (etat === 'tire') {
      pose.tend = 1;
      pose.tire = lisse(0, 0.25, t);
    } else if (etat === 'sort') {
      pose.tire = 1 - lisse(0, 0.5, u);
      pose.tend = 1 - lisse(0.2, 0.7, u);
      pose.montre = lisse(0.2, 0.75, u);
      vers = u > 0.15 ? 0 : this.dir;
    } else if (etat === 'montre') {
      pose.tend = pose.tire = 0;
      pose.montre = lisse(0, this.poisson ? 0.01 : 0.35, t);
      vers = 0;
    } else if (etat === 'relache') {
      pose.montre = 1 - lisse(0.3, 0.9, u);
      vers = this.dir;
    } else if (etat === 'casse') {
      pose.tend = 1 - lisse(0.45, 1, u);
      pose.tire = lisse(0, 0.12, u) * (1 - lisse(0.12, 0.4, u));
    } else if (etat === 'range') pose.montre = (pose.montre ?? 0) * (1 - u);

    // On se rapproche un peu pour le lancer, tout près pour la prise
    const gros = etat === 'montre' ? 1 : etat === 'sort' ? 0.3 + 0.7 * lisse(0.25, 1, u) : etat === 'relache' ? 1 - lisse(0, 0.85, u) : etat === 'range' ? 0 : 0.3;
    this.zoom = reduit ? Math.round(gros) : this.zoom + (gros - this.zoom) * (1 - Math.exp(-dt * (etat === 'lance' ? 4 : 7)));

    // La canne disparaît quand il a les mains prises, et se range à la fin
    if (this.canne.parent === this.joueur.rig.objetPivot && etat !== 'lance') {
      const k = etat === 'casse' ? 1 - lisse(0.8, 1, u) : etat === 'relache' || etat === 'range' ? 0 : 1 - (pose.montre ?? 0) * 1.2;
      this.canne.scale.setScalar(Math.max(0.001, k));
    }

    this.majLigne(etat, t, u, temps, camera);
    this.majPrise(etat, t, u, temps, p);
    this.majRond(dt);

    if (t >= duree) {
      if (etat === 'lance') this.etat = 'attend';
      const f = this.suite;
      this.suite = null;
      f?.();
    }
    return tourner(dir, vers, 1 - Math.exp(-dt * 10));
  }

  private majLigne(etat: Etat, t: number, u: number, temps: number, camera: THREE.Camera): void {
    const tenue = this.canne.parent === this.joueur.rig.objetPivot;
    const visible = tenue && ((etat === 'lance' && t > 0.25) || etat === 'attend' || etat === 'tire' || (etat === 'sort' && u < 0.45) || (etat === 'casse' && u < 0.22));
    this.fil.visible = visible;
    this.bouchon.visible = visible;
    if (!visible) return;
    this.canne.updateWorldMatrix(true, false);
    this.canne.localToWorld(this.bout.set(...(BOUT_CANNE as [number, number, number])));
    const b = this.bouchon.position;
    let mou = 0.14;
    if (etat === 'lance' && t < 0.98) {
      // Il pend au bout, un peu en retard sur la canne
      const cible = new THREE.Vector3(this.bout.x, this.bout.y - 0.42, this.bout.z);
      if (t < 0.3) b.copy(cible);
      b.lerp(cible, 0.35);
      mou = 0.02;
    } else if (etat === 'lance' && t < 1.5) {
      const v = (t - 0.98) / 0.52;
      if (!this.bouchon.userData.de) this.bouchon.userData.de = b.clone();
      b.lerpVectors(this.bouchon.userData.de as THREE.Vector3, this.eau, v);
      b.y += Math.sin(v * Math.PI) * 0.75;
      mou = -0.25 * (1 - v);
    } else {
      this.bouchon.userData.de = null;
      b.copy(this.eau);
      b.y += Math.sin(temps * 2.1) * 0.02 - (etat === 'lance' ? Math.sin(Math.min(1, (t - 1.5) / 0.35) * Math.PI) * 0.12 : 0);
      if (etat === 'tire') {
        b.y -= 0.1 + Math.abs(Math.sin(t * 24)) * 0.07;
        b.x += Math.sin(t * 19) * 0.06;
        mou = 0.01;
      }
    }
    this.bouchon.scale.setScalar(TAILLE);
    this.bouchon.rotation.z = Math.sin(temps * 1.7) * 0.12;

    // Le fil : un ruban qui fait face à la caméra
    const pos = this.fil.geometry.attributes.position as THREE.BufferAttribute;
    const cam = new THREE.Vector3();
    const large = new THREE.Vector3();
    const sens = new THREE.Vector3().subVectors(b, this.bout);
    const q = new THREE.Vector3();
    for (let i = 0; i < POINTS; i++) {
      const v = i / (POINTS - 1);
      q.lerpVectors(this.bout, b, v);
      q.y += 0.05 * v - Math.sin(v * Math.PI) * mou;
      large.crossVectors(sens, cam.subVectors(camera.position, q)).normalize().multiplyScalar(0.0085);
      pos.setXYZ(i * 2, q.x + large.x, q.y + large.y, q.z + large.z);
      pos.setXYZ(i * 2 + 1, q.x - large.x, q.y - large.y, q.z - large.z);
    }
    pos.needsUpdate = true;
  }

  private majPrise(etat: Etat, t: number, u: number, temps: number, p: THREE.Vector3): void {
    const o = this.prise;
    if (!o) return;
    const g = this.joueur.group;
    g.updateWorldMatrix(true, false);
    // Toujours face à la caméra, même pendant qu'il se tourne
    this.mains.copy(MAINS).multiplyScalar(TAILLE).add(p);
    if (o === this.canne) {
      const k = Math.max(0.001, lisse(0, 0.3, t) * (etat === 'range' ? 1 - u : 1));
      o.visible = true;
      o.scale.setScalar(k * TAILLE);
      o.position.copy(this.mains).add(new THREE.Vector3(-0.36 * TAILLE, 0.05 + Math.sin(temps * 4) * 0.012, 0.03));
      o.rotation.set(0, 0, -Math.PI / 2 + 0.12);
      return;
    }
    o.visible = etat !== 'tire' && etat !== 'range';
    o.scale.setScalar(TAILLE);
    this.mains.y -= (this.poisson?.baisser ?? 0) * TAILLE;
    if (etat === 'sort' || etat === 'relache') {
      const v = etat === 'sort' ? u : 1 - u;
      o.position.lerpVectors(this.eau, this.mains, v);
      o.position.y += Math.sin(v * Math.PI) * 1.15;
      o.rotation.set(0, -0.42 * v, etat === 'sort' ? (1 - u) * 5 : -u * 4);
      this.poisson?.nager(temps, 1);
    } else {
      o.position.copy(this.mains);
      // Il gigote de temps en temps
      const gigote = Math.max(0, Math.sin(temps * 1.3) - 0.55) * 2;
      this.poisson?.nager(temps, gigote);
      // Un peu de trois quarts : on voit son sourire
      o.rotation.set(0, -0.42 + Math.sin(temps * 26) * 0.05 * gigote, 0.05 + Math.sin(temps * 22) * 0.04 * gigote);
    }
  }

  private majRond(dt: number): void {
    this.vieRond += dt;
    const u = this.vieRond / 0.9;
    this.rond.visible = u < 1;
    if (u >= 1) return;
    this.rond.scale.setScalar(0.15 + u * (0.55 + (this.rond.userData.gros as number) * 0.6));
    this.rond.material.opacity = (1 - u) * 0.85;
  }

  detruire(): void {
    this.finir();
    for (const o of [this.canne, this.bouchon, this.fil, this.rond])
      o.traverse((q) => {
        const m = q as THREE.Mesh;
        m.geometry?.dispose();
        for (const x of [m.material].flat()) x?.dispose();
      });
  }
}
