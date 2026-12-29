/**
 * Champ de vision : ne dessine que ce qui peut se voir, sans rien charger ni construire pendant la marche.
 *
 * Le tri de Three.js calcule à plat : il ferait disparaître du décor encore visible. Celui-ci tient compte
 * du sol courbé, de l'horizon qui cache ce qui est derrière, et de l'ombre portée d'un objet hors de l'image.
 * Tant que `regler` n'a pas été appelé, tout est dessiné (décors des applis, `vues.ts`).
 */
import * as THREE from 'three';
import { uniformsCourbure } from './courbure';

/** Déplacement de caméra (unités) et rotation (rad) qui déclenchent un nouveau tri des plantes. */
const PAS_TRI = 0.75;
const ANGLE_TRI = 0.015;
/** Avance prise sur le bord de l'image. Elle couvre `PAS_TRI` et `ANGLE_TRI` : rien n'apparaît à l'écran. */
const MARGE = 2.2;
/** Le sol descend sous le niveau du village (rivière, mer) : l'horizon y cache un peu moins. */
const CREUX = 1;

interface Boule {
  x: number;
  y: number;
  z: number;
  r: number;
}

interface Case extends Boule {
  debut: number;
  n: number;
}

/** Des plantes d'une même essence : un seul appel de dessin, dont on ne garde que les cases en vue. */
interface Massif {
  im: THREE.InstancedMesh;
  tout: Float32Array;
  cases: Case[];
  cle: string;
}

interface Suivi {
  objet: THREE.Object3D;
  centre: THREE.Vector3;
  dy: number;
  r: number;
}

export class Champ {
  private readonly massifs: Massif[] = [];
  private readonly suivis: Suivi[] = [];
  private readonly cadre = new THREE.Frustum();
  private readonly vp = new THREE.Matrix4();
  private readonly boule = new THREE.Sphere();
  private readonly camera = { p: new THREE.Vector3(Infinity, 0, 0), q: new THREE.Quaternion(), proj: new THREE.Matrix4(), z: 0 };
  /** Décalage de l'ombre au sol pour un objet d'une unité de haut. */
  private readonly ombre = new THREE.Vector2();
  private aTrier = true;
  /** Distance au nord du centre de courbure où le sol passe sous l'horizon. */
  private horizon = Infinity;

  /** `taille` : côté des cases, 0 pour trier plante par plante. */
  massif(im: THREE.InstancedMesh, taille = 0): void {
    im.geometry.computeBoundingSphere();
    const b = im.geometry.boundingSphere!;
    const m = new THREE.Matrix4();
    const c = new THREE.Vector3();
    const groupes = new Map<string, { i: number; b: Boule }[]>();
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, m);
      c.copy(b.center).applyMatrix4(m);
      const cle = taille ? `${Math.floor(c.x / taille)}|${Math.floor(c.z / taille)}` : String(i);
      const l = groupes.get(cle) ?? [];
      l.push({ i, b: { x: c.x, y: c.y, z: c.z, r: b.radius * m.getMaxScaleOnAxis() } });
      groupes.set(cle, l);
    }
    const source = im.instanceMatrix.array as Float32Array;
    const tout = new Float32Array(im.count * 16);
    const cases: Case[] = [];
    let n = 0;
    for (const l of groupes.values()) {
      const boite = new THREE.Box3();
      for (const p of l) boite.expandByPoint(c.set(p.b.x, p.b.y, p.b.z));
      boite.getCenter(c);
      const r = Math.max(...l.map((p) => Math.hypot(p.b.x - c.x, p.b.y - c.y, p.b.z - c.z) + p.b.r));
      cases.push({ x: c.x, y: c.y, z: c.z, r, debut: n, n: l.length });
      for (const p of l) tout.set(source.subarray(p.i * 16, p.i * 16 + 16), n++ * 16);
    }
    source.set(tout);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.massifs.push({ im, tout, cases, cle: '' });
  }

  /** Masque `objet` hors champ. `centre` est relu à chaque image : il peut bouger. */
  suivre(objet: THREE.Object3D, centre: THREE.Vector3, r: number, dy = 0): void {
    this.suivis.push({ objet, centre, r, dy });
  }

  /** Objet fixe déjà en place : sa boule se mesure toute seule. */
  suivreFixe(objet: THREE.Object3D): void {
    const b = new THREE.Box3().setFromObject(objet).getBoundingSphere(new THREE.Sphere());
    this.suivre(objet, b.center, b.radius);
  }

  /** Direction de la lumière, du sol vers l'astre. */
  soleil(d: THREE.Vector3): void {
    this.ombre.set(-d.x / d.y, -d.z / d.y);
    this.aTrier = true;
  }

  /** À appeler juste avant de dessiner, caméra et courbure en place. */
  regler(camera: THREE.PerspectiveCamera): void {
    const k = uniformsCourbure.uCourbure.value;
    const z = uniformsCourbure.uCentreZ.value;
    this.cadre.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const recul = camera.position.z - z;
    this.horizon = k > 0 ? -recul + Math.sqrt(recul * recul + Math.max(0, camera.position.y + CREUX) / k) : Infinity;
    for (const s of this.suivis) s.objet.visible = this.voit(s.centre.x, s.centre.y + s.dy, s.centre.z, s.r);

    const c = this.camera;
    const bouge = c.p.distanceTo(camera.position) > PAS_TRI || Math.abs(c.z - z) > PAS_TRI
      || c.q.angleTo(camera.quaternion) > ANGLE_TRI || !c.proj.equals(camera.projectionMatrix);
    if (!bouge && !this.aTrier) return;
    this.aTrier = false;
    c.p.copy(camera.position);
    c.q.copy(camera.quaternion);
    c.proj.copy(camera.projectionMatrix);
    c.z = z;
    for (const m of this.massifs) this.trier(m);
  }

  /** Cette boule, ou son ombre au sol, peut-elle être à l'image ? */
  voit(x: number, y: number, z: number, r: number): boolean {
    if (this.dansLImage(x, y, z, r)) return true;
    const haut = Math.max(0, y + r);
    const ox = this.ombre.x * haut;
    const oz = this.ombre.y * haut;
    return this.dansLImage(x + ox / 2, 0, z + oz / 2, r + Math.hypot(ox, oz) / 2);
  }

  private dansLImage(x: number, y: number, z: number, r: number): boolean {
    const k = uniformsCourbure.uCourbure.value;
    const dz = z - uniformsCourbure.uCentreZ.value;
    // Au-delà de l'horizon, le sol cache tout ce qui ne dépasse pas la ligne de vue
    const derriere = -dz - r - MARGE - this.horizon;
    if (derriere > 0 && y + r + CREUX < k * derriere * derriere) return false;
    // La courbure étire la boule d'autant plus qu'elle est loin
    this.boule.center.set(x, y - k * dz * dz, z);
    this.boule.radius = r + k * r * (2 * Math.abs(dz) + r) + MARGE;
    return this.cadre.intersectsSphere(this.boule);
  }

  private trier(m: Massif): void {
    const vues = m.cases.filter((c) => this.voit(c.x, c.y, c.z, c.r));
    const cle = vues.map((c) => c.debut).join();
    if (cle === m.cle) return;
    m.cle = cle;
    const a = m.im.instanceMatrix;
    let n = 0;
    for (const c of vues) {
      a.array.set(m.tout.subarray(c.debut * 16, (c.debut + c.n) * 16), n * 16);
      n += c.n;
    }
    m.im.count = n;
    m.im.visible = n > 0;
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * 16);
    a.needsUpdate = true;
  }
}
