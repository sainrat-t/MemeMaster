/**
 * La scène 3D du tri : le comptoir, Floyd derrière, le colis au premier plan. Elle ne connaît pas les règles :
 * le jeu lui demande de poser, tamponner ou déposer un colis, et elle le prévient à l'instant du choc ou de l'arrivée.
 */
import * as THREE from 'three';
import { BOIS_CLAIR, site } from '../../monde/batiments';
import { uniformsCourbure } from '../../monde/courbure';
import { forme, materiauLot } from '../../monde/lot';
import { libererScene } from '../../monde/nettoyage';
import { chantier, finir, papierPeint, piece } from '../../monde/piece';
import { libererRendu } from '../../poc/scene/rendu3d.js';
import { createVillageois } from '../../poc/scene/village/Villageois3D.js';
import { creerEclairageStudio } from '../../poc/scene/village/eclairageStudio.js';
import { renforcerContour } from '../../poc/scene/village/villageMaterials.js';
import { Ambiance } from './ambiance';
import { Courrier } from './courrier';
import { etapesColis, type Colis3D } from './colis3d';
import { ARRIVEE, scalaire, type Forme } from './formes';
import type { SpecColis } from './regles';
import { creerTamponEnMain, type Bras } from './tampon3d';

export type Humeur = 'ok' | 'tampon' | 'erreur' | 'palier';

export interface ScenePoste {
  poser: (spec: SpecColis) => void;
  /** Fabrique le colis suivant d'avance : il apparaît sans à-coup. */
  preparer: (spec: SpecColis) => void;
  /** `choc` : le tampon touche le carton. `libre` : place au colis suivant. */
  tamponner: (force: number, choc: () => void, libre: () => void) => void;
  /** Le colis plonge dans le bac, sous le bouton. */
  deposer: (bac: DOMRect, arrivee: () => void) => void;
  humeur: (h: Humeur) => void;
  /** Le fond prend le ton de ce niveau (0 à 6), en douceur, et les casiers se remplissent. */
  ambiance: (niveau: number) => void;
  confettis: () => void;
  /** `false` : pas de colis à tourner pour l'instant. */
  tourner: (dx: number, dy: number) => boolean;
  lacher: () => void;
  apres: (secondes: number, faire: () => void) => void;
  liberer: () => void;
}

/** Centre du colis, et son rayon : le cadrage garde cette sphère entière, dans tous les sens. */
const CENTRE = new THREE.Vector3(0, 1.72, 2.95);
const RAYON = 0.76;
const COMPTOIR = 0.985;
/** Place prise à l'écran par les compteurs et par les boutons (`MiniJeuPoste.module.css`). */
const HAUT_PX = 120;
const BAS_PX = 205;
/** Rythme du tampon, en secondes : le colis se présente, le tampon s'abat, tout se fige, il remonte. */
const ARME = 0.11;
const FRAPPE = 0.06;
const ARRET = 0.065;
const REMONTE = 0.25;
const ENVOL = 0.42;
const PLONGEON = 0.24;

const borne = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const doux = (u: number) => 1 - (1 - u) ** 3;
const rebond = (u: number) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;

/** Rend ce qui suit le niveau : les matériaux du fond (`ambiance.ts`) et le contenu des casiers (`courrier.ts`). */
function construireDecor(scene: THREE.Scene, niveau: number) {
  const { scene: salle, hemi, soleil } = piece(7.6, 8.2, 6.4, {
    mur: papierPeint('#f7f0cf', '#f1e8bd', '#dcd28e', 3.2, 2.2),
    cote: papierPeint('#efe7c0', '#e8deae', '#d2c780', 3.4, 2.2),
    sol: papierPeint('#dfe5b4', '#fbf6e0', '#d0d79f', 4, 4),
    fond: '#4d5220',
  });
  hemi.intensity = 1.35;
  soleil.intensity = 0.9;
  soleil.castShadow = false;
  const fonds: THREE.MeshLambertMaterial[] = [];
  while (salle.children.length) {
    const o = salle.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
    // Les murs, pas le sol
    if (o.isMesh && !o.rotation.x) fonds.push(o.material);
    scene.add(o);
  }

  // Casiers à courrier derrière Floyd
  const casiers = chantier();
  const cs = site(casiers, 0, 0);
  const [cols, rangs, pas, haut] = [10, 6, 0.56, 0.5];
  const large = cols * pas;
  cs.dur.ajoute(forme.boite(large, rangs * haut, 0.1, 0.04), '#8a5c3e', { y: 1.05 + (rangs * haut) / 2, z: 0.12 });
  for (let i = 0; i <= cols; i++) cs.dur.ajoute(forme.boite(0.07, rangs * haut, 0.34, 0.02, 1), BOIS_CLAIR, { x: -large / 2 + i * pas, y: 1.05 + (rangs * haut) / 2, z: 0.28 });
  for (let j = 0; j <= rangs; j++) cs.dur.ajoute(forme.boite(large + 0.07, 0.07, 0.36, 0.02, 1), BOIS_CLAIR, { y: 1.05 + j * haut, z: 0.28 });
  const bois = materiauLot();
  const courrier = new Courrier({ cols, rangs, pas, haut, bas: 1.085 }, niveau);
  scene.add(casiers.dur.mesh(bois, { contour: 0.018 }), courrier.mesh);
  fonds.push(bois, courrier.mesh.material);

  const ch = chantier();
  const st = site(ch, 0, 0);
  // Le comptoir vert olive de la Poste, et ce qui y traîne
  const zc = 2.65;
  st.dur.ajoute(forme.boite(6, 0.88, 1.9, 0.08), ['#8c9726', '#b3bf33'], { y: 0.44, z: zc });
  st.dur.ajoute(forme.boite(6.2, 0.12, 2.06, 0.05), BOIS_CLAIR, { y: 0.92, z: zc });
  // Le pupitre du guichet : il cache les pattes de Floyd, monté sur son marchepied
  st.dur.ajoute(forme.boite(3.1, 0.72, 0.16, 0.06), ['#8c9726', '#b3bf33'], { y: 1.3, z: 1.72 });
  st.dur.ajoute(forme.boite(3.26, 0.09, 0.3, 0.04), BOIS_CLAIR, { y: 1.68, z: 1.74 });
  for (const x of [-1.05, 0, 1.05]) st.fin.ajoute(forme.boite(0.84, 0.44, 0.03, 0.05), '#c3cd55', { x, y: 1.32, z: 1.81 });
  st.dur.ajoute(forme.boite(0.46, 0.32, 0.4, 0.09), ['#d2433f', '#ea6a62'], { x: -1.62, y: 1.13, z: 2.3 });
  st.dur.ajoute(forme.cylindre(0.29, 0.25, 0.05, 20), '#e6e2d6', { x: -1.62, y: 1.35, z: 2.3 });
  st.fin.ajoute(forme.cylindre(0.12, 0.12, 0.03, 18), '#fffaf0', { x: -1.62, y: 1.13, z: 2.51, rx: Math.PI / 2 });
  st.dur.ajoute(forme.sphere(0.11, 16), '#f0c05c', { x: 0.86, y: 1.75, z: 1.76, sy: 0.75 });
  st.fin.ajoute(forme.sphere(0.027, 8), '#cf9a3c', { x: 0.86, y: 1.84, z: 1.76 });
  finir(scene, ch);
  return { fonds, courrier };
}

/** Ombre douce du colis sur le comptoir. */
function creerOmbre(): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const d = c.createRadialGradient(64, 64, 6, 64, 64, 62);
  d.addColorStop(0, 'rgba(66,34,14,.62)');
  d.addColorStop(0.6, 'rgba(66,34,14,.26)');
  d.addColorStop(1, 'rgba(66,34,14,0)');
  c.fillStyle = d;
  c.fillRect(0, 0, 128, 128);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.15), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  o.material.opacity = 0;
  o.rotation.x = -Math.PI / 2;
  o.position.set(CENTRE.x, COMPTOIR + 0.004, CENTRE.z - 0.05);
  return o;
}

/** Encre, poussière et confettis : un seul appel de dessin. */
class Eclats {
  private static readonly N = 90;
  readonly mesh: THREE.InstancedMesh;
  private readonly l = Array.from({ length: Eclats.N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), vie: 0, duree: 1, t: 0, g: 0, f: 1 }));
  private i = 0;
  private readonly m = new THREE.Matrix4();
  private readonly s = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly c = new THREE.Color();

  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial(), Eclats.N);
    this.mesh.frustumCulled = false;
    this.m.makeScale(0, 0, 0);
    for (let i = 0; i < Eclats.N; i++) {
      this.mesh.setMatrixAt(i, this.m);
      this.mesh.setColorAt(i, this.c.set('#ffffff'));
    }
  }

  jeter(n: number, tons: string[], o: { de: THREE.Vector3; axe: THREE.Vector3; ouvert: number; vitesse: number; taille: number; g: number; duree: number; frein?: number }) {
    for (let k = 0; k < n; k++) {
      const e = this.l[this.i];
      const a = Math.random() * Math.PI * 2;
      e.p.copy(o.de);
      e.v.set(Math.cos(a), Math.sin(a), (Math.random() - 0.5) * 0.6).multiplyScalar(o.ouvert).add(o.axe).normalize().multiplyScalar(o.vitesse * (0.45 + Math.random() * 0.75));
      e.p.addScaledVector(e.v, 0.05);
      e.vie = e.duree = o.duree * (0.6 + Math.random() * 0.6);
      e.t = o.taille * (0.5 + Math.random());
      e.g = o.g;
      e.f = o.frein ?? 1;
      this.mesh.setColorAt(this.i, this.c.set(tons[k % tons.length]));
      this.i = (this.i + 1) % Eclats.N;
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }

  maj(dt: number) {
    this.l.forEach((e, i) => {
      if (e.vie <= 0) return;
      e.vie -= dt;
      e.v.y -= e.g * dt;
      e.v.multiplyScalar(Math.exp(-e.f * dt));
      e.p.addScaledVector(e.v, dt);
      const k = e.vie > 0 ? e.t * Math.min(1, (e.vie / e.duree) * 2.2) : 0;
      this.mesh.setMatrixAt(i, this.m.compose(e.p, this.q, this.s.setScalar(k)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** La face la plus tournée vers `n` : son repère (z vers l'extérieur, y au plus près du haut) et où la tamponner. */
function faceVers(q: THREE.Quaternion, n: THREE.Vector3, forme: Forme): { repere: THREE.Matrix4; point: THREE.Vector3; axe: 0 | 1 | 2; largeur: number } {
  const inverse = q.clone().invert();
  const vers = n.clone().applyQuaternion(inverse).toArray();
  const haut = new THREE.Vector3(0, 1, 0).applyQuaternion(inverse);
  const f = forme.facettes.filter((x) => !x.creux).reduce((a, b) => (scalaire(b.n, vers) > scalaire(a.n, vers) ? b : a));
  const [u, v, z] = [f.u, f.v, f.n].map((a) => new THREE.Vector3(...a));
  const y = [v, u, v.clone().negate(), u.clone().negate()].reduce((a, b) => (b.dot(haut) > a.dot(haut) ? b : a));
  const couche = Math.abs(y.dot(u)) > 0.5;
  const a = f.n.map(Math.abs);
  return {
    repere: new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z),
    point: new THREE.Vector3(...f.c).addScaledVector(u, f.zone.x).addScaledVector(v, f.zone.y),
    axe: a.indexOf(Math.max(...a)) as 0 | 1 | 2,
    // Le mot peut déborder un peu en hauteur, jamais en largeur
    largeur: Math.max(0.36, Math.min((couche ? f.zone.h : f.zone.l) * 0.88, (couche ? f.zone.l : f.zone.h) * 1.9)),
  };
}

export function creerScenePoste(canvas: HTMLCanvasElement, bras: Bras, niveau: number, reduit: () => boolean, tic: (dt: number) => void): ScenePoste {
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  rendu.toneMapping = THREE.ACESFilmicToneMapping;
  rendu.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  creerEclairageStudio(scene, 0.24);
  const { fonds, courrier } = construireDecor(scene, niveau);
  const ambiance = new Ambiance(scene, fonds, niveau);
  // De face, pour lire l'étiquette ; d'en dessous, pour le colis qu'on retourne
  for (const [ton, force, x, y, z] of [['#fff6e6', 1.15, 0.8, 1.4, 6], ['#eaf3ff', 0.4, -1.5, -2.4, 4.5]] as const) {
    const lampe = new THREE.DirectionalLight(ton, force);
    lampe.position.set(x, y, z);
    scene.add(lampe);
  }

  const floyd = createVillageois({ espece: 'flamant', fourrure: 0, tenue: 'facteur', chapeau: null, expression: 'joyeux', objet: null });
  renforcerContour(floyd.group);
  floyd.group.scale.setScalar(1.75);
  floyd.group.position.set(0, 1.12, 1.12);
  scene.add(floyd.group);
  floyd.play('repos');
  floyd.update(0.2);
  let pose = 0;

  const ombre = creerOmbre();
  const eclats = new Eclats();
  const onde = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.5, 48), new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  onde.visible = false;
  let ondeT = 1;
  const pivot = new THREE.Group();
  pivot.position.copy(CENTRE);
  const tampon = creerTamponEnMain(bras);
  tampon.visible = false;
  scene.add(ombre, eclats.mesh, onde, pivot, tampon);

  const cam = new THREE.PerspectiveCamera(30, 9 / 16, 0.1, 40);
  const oeil = new THREE.Vector3();
  const vise = new THREE.Vector3();

  let [l, h] = [0, 0];
  const cadrer = () => {
    if (canvas.clientWidth === l && canvas.clientHeight === h) return;
    l = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!l || !h) return;
    rendu.setSize(l, h, false);
    cam.aspect = l / h;
    // Le colis, dans tous les sens, tient dans 80 % de la largeur, entre les compteurs et les boutons
    const t = Math.tan((cam.fov * Math.PI) / 360);
    const diametre = Math.min(l * 0.8, h * 0.37, (h - HAUT_PX - BAS_PX) * 0.62);
    const d = (RAYON * h) / (t * diametre);
    const centre = Math.min(h * 0.585, h - BAS_PX - diametre / 2);
    // Vue un peu plongeante : Floyd reste visible au-dessus du colis
    oeil.set(0, CENTRE.y + d * 0.2, CENTRE.z + d * 0.98);
    vise.set(0, CENTRE.y + d * t * (centre / h - 0.5) * 2, CENTRE.z);
    cam.position.copy(oeil);
    cam.lookAt(vise);
    cam.updateProjectionMatrix();
  };

  let actif: Colis3D | null = null;
  /** Le colis suivant, fabriqué une étape par image. */
  let prochain: { spec: SpecColis; etapes: ReturnType<typeof etapesColis>; colis: Colis3D | null } | null = null;
  let entree = 1;
  const vitesse = new THREE.Vector2();
  let dernierGeste = 0;
  let tenu = false;
  let choc = 0;
  let gel = 0;

  const file: { t: number; faire: () => void }[] = [];
  const apres = (t: number, faire: () => void) => void file.push({ t, faire });

  type Vol = { colis: Colis3D; t: number; duree: number; de: THREE.Vector3; vers: THREE.Vector3; arc: number; fin: number; tour: THREE.Vector3; arrivee?: () => void };
  const vols: Vol[] = [];

  type Coup = { t: number; q0: THREE.Quaternion; q1: THREE.Quaternion; n: THREE.Vector3; repere: THREE.Matrix4; point: THREE.Vector3; axe: number; largeur: number; force: number; touche: boolean; choc: () => void; libre: () => void };
  let coup: Coup | null = null;
  const sortieT = { t: 1, n: new THREE.Vector3(), contact: new THREE.Vector3() };

  const [AXE_X, AXE_Y] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)];
  const qa = new THREE.Quaternion();
  const va = new THREE.Vector3();

  const avancer = (p: NonNullable<typeof prochain>) => {
    const e = p.etapes.next();
    if (e.done) p.colis = e.value;
    else if (e.value) rendu.initTexture(e.value);
  };
  const jeterProchain = () => {
    if (!prochain) return;
    while (!prochain.colis) avancer(prochain);
    prochain.colis.liberer();
    prochain = null;
  };

  const detacher = (): Colis3D | null => {
    const c = actif;
    if (!c) return null;
    actif = null;
    c.groupe.position.copy(pivot.position);
    c.groupe.quaternion.copy(pivot.quaternion);
    scene.add(c.groupe);
    return c;
  };

  /** Pose du tampon : `u` = 1 levé, 0 au contact ; `loin` le sort de l'écran. */
  const poserTampon = (contact: THREE.Vector3, n: THREE.Vector3, u: number, loin: number) => {
    tampon.position.copy(contact).addScaledVector(n, u * 0.75 + loin * 0.5);
    tampon.position.x += u * 0.32 + loin * 2.2;
    tampon.position.y += u * 0.3 + loin * 1.9;
    // À plat sur le carton au contact, basculé en arrière quand il est levé
    va.set(1, 0, 0).applyAxisAngle(n, 0.16);
    const z = va.clone().cross(n);
    tampon.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(va, n, z));
    tampon.rotateZ(-(u * 0.5 + loin * 0.4));
    tampon.rotateX(u * 0.25);
  };

  const frapper = (c: Coup, dt: number) => {
    c.t += dt;
    const contact = c.point.clone().applyQuaternion(c.q1).add(pivot.position).addScaledVector(c.n, 0.02);
    if (c.t < ARME + FRAPPE) {
      pivot.quaternion.slerpQuaternions(c.q0, c.q1, doux(borne(c.t / ARME)));
      const arrive = doux(borne(c.t / ARME));
      const abat = borne((c.t - ARME) / FRAPPE) ** 2;
      tampon.visible = true;
      poserTampon(contact, c.n, 1 - abat, 1 - arrive);
      return;
    }
    if (!c.touche) {
      c.touche = true;
      pivot.quaternion.copy(c.q1);
      poserTampon(contact, c.n, 0, 0);
      actif?.marquer(c.repere, c.point, c.largeur);
      choc = c.force;
      gel = reduit() ? 0 : ARRET;
      eclats.jeter(Math.round(16 * c.force), ['#d0231d', '#e8483f', '#a81712'], { de: contact, axe: c.n, ouvert: 1.5, vitesse: 3.4, taille: 0.034, g: 9, duree: 0.5 });
      eclats.jeter(7, ['#fff4d8', '#f1dcb0'], { de: contact, axe: c.n.clone().multiplyScalar(0.2), ouvert: 1.6, vitesse: 2.6, taille: 0.058, g: -0.6, duree: 0.42, frein: 6 });
      onde.position.copy(contact);
      onde.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), c.n);
      ondeT = 0;
      c.choc();
      return;
    }
    // Écrasé, puis il reprend sa forme en rebondissant
    const u = (c.t - ARME - FRAPPE) / REMONTE;
    const k = Math.cos(Math.min(1, u) * Math.PI * 1.5) * Math.exp(-u * 2.4) * 0.24 * c.force;
    pivot.scale.setScalar(1 + k * 0.42).setComponent(c.axe, 1 - k);
    pivot.position.copy(CENTRE).addScaledVector(c.n, -k * 0.5);
    pivot.position.y -= k * 0.4;
    poserTampon(contact, c.n, doux(borne(u * 1.1)), borne(u - 0.35) ** 2 * 2.4);
    if (u < 1) return;
    coup = null;
    // Le tampon finit de sortir pendant que le colis s'envole, retour à l'envoyeur
    sortieT.t = 0;
    sortieT.n.copy(c.n);
    sortieT.contact.copy(contact);
    pivot.scale.setScalar(1);
    const colis = detacher();
    if (colis) {
      const s = Math.random() < 0.5 ? -1 : 1;
      vols.push({
        colis, t: 0, duree: ENVOL, de: pivot.position.clone(),
        vers: new THREE.Vector3(s * 1.7, CENTRE.y + 2.7, CENTRE.z - 1.5), arc: 0.5, fin: 0.42,
        tour: new THREE.Vector3(-9, s * 3, -s * 9),
      });
      eclats.jeter(8, ['#fff4d8', '#f1dcb0'], { de: pivot.position.clone().setY(COMPTOIR + 0.1), axe: AXE_Y, ouvert: 2, vitesse: 1.6, taille: 0.08, g: -0.5, duree: 0.45, frein: 5 });
    }
    c.libre();
  };

  let raf = 0;
  let avant = performance.now();
  let t = 0;

  const boucle = (maintenant: number) => {
    raf = requestAnimationFrame(boucle);
    // Le chrono suit la vraie durée, même quand le téléphone peine : seules les animations sont bridées
    const ecoule = Math.min(0.5, (maintenant - avant) / 1000);
    const reel = Math.min(0.05, ecoule);
    avant = maintenant;
    cadrer();
    tic(ecoule);
    if (!l || !h) return;
    // Au choc, l'image se fige un instant : c'est ce qui donne son poids au tampon
    gel = Math.max(0, gel - reel);
    const dt = gel > 0 ? 0 : reel;
    t += dt;

    for (let i = file.length - 1; i >= 0; i--) {
      file[i].t -= reel;
      if (file[i].t <= 0) file.splice(i, 1)[0].faire();
    }

    if (coup) frapper(coup, dt);
    else {
      if (entree < 1) {
        entree = Math.min(1, entree + dt / 0.26);
        pivot.position.set(CENTRE.x, CENTRE.y + (1 - rebond(entree)) * 1.5, CENTRE.z);
        pivot.scale.setScalar(0.7 + 0.3 * doux(entree));
      } else {
        pivot.position.set(CENTRE.x, CENTRE.y + (reduit() ? 0 : Math.sin(t * 2.4) * 0.02), CENTRE.z);
        pivot.scale.setScalar(1);
      }
      if (!tenu && vitesse.lengthSq() > 0.001) {
        pivot.quaternion.premultiply(qa.setFromAxisAngle(AXE_Y, vitesse.x * dt));
        pivot.quaternion.premultiply(qa.setFromAxisAngle(AXE_X, vitesse.y * dt));
        vitesse.multiplyScalar(Math.exp(-dt * 5));
      }
    }
    if (!coup && sortieT.t < 1) {
      sortieT.t = Math.min(1, sortieT.t + dt / 0.16);
      poserTampon(sortieT.contact, sortieT.n, 1, 1.01 + sortieT.t * 0.8);
      tampon.visible = sortieT.t < 1;
    }
    ambiance.maj(dt, reduit() ? 0 : t);
    courrier.maj(dt);
    actif?.maj(t);
    if (prochain && !prochain.colis && !coup) avancer(prochain);

    ombre.material.opacity = actif ? 0.9 * borne(1.4 - (pivot.position.y - CENTRE.y)) * doux(entree) : Math.max(0, ombre.material.opacity - dt * 6);

    for (let i = vols.length - 1; i >= 0; i--) {
      const v = vols[i];
      v.t += dt / v.duree;
      const u = Math.min(1, v.t);
      const g = v.colis.groupe;
      const e = v.arrivee ? u * u * (1.6 - 0.6 * u) : u;
      g.position.lerpVectors(v.de, v.vers, e);
      g.position.y += Math.sin(u * Math.PI) * v.arc;
      g.quaternion.premultiply(qa.setFromEuler(new THREE.Euler(v.tour.x * dt, v.tour.y * dt, v.tour.z * dt)));
      g.scale.setScalar(1 + (v.fin - 1) * e);
      if (u < 1) continue;
      vols.splice(i, 1);
      scene.remove(g);
      v.colis.liberer();
      v.arrivee?.();
    }

    eclats.maj(dt);
    ondeT = Math.min(1, ondeT + dt / 0.3);
    onde.visible = ondeT < 1;
    onde.scale.setScalar(0.8 + doux(ondeT) * 1.7);
    onde.material.opacity = (1 - ondeT) * 0.85;

    if (pose > 0) {
      pose -= dt;
      if (pose <= 0) {
        floyd.setExpression('joyeux');
        floyd.play('repos');
      }
    }
    if (!reduit()) floyd.update(dt);

    // La caméra encaisse le coup
    choc *= Math.exp(-reel * 9);
    const s = reduit() ? 0 : choc * 0.075;
    cam.position.set(oeil.x + Math.sin(maintenant * 0.083) * s, oeil.y + Math.sin(maintenant * 0.107 + 1) * s, oeil.z - s * 2.2);

    // Le village garde sa courbure et le trou autour du joueur : ici, tout est à plat
    const u = uniformsCourbure;
    const [courbure, trou] = [u.uCourbure.value, u.uRayonTrou.value];
    u.uCourbure.value = u.uRayonTrou.value = 0;
    rendu.render(scene, cam);
    u.uCourbure.value = courbure;
    u.uRayonTrou.value = trou;
  };
  raf = requestAnimationFrame(boucle);

  return {
    poser: (spec) => {
      if (actif) {
        pivot.remove(actif.groupe);
        actif.liberer();
      }
      if (prochain?.spec !== spec) {
        jeterProchain();
        prochain = { spec, etapes: etapesColis(spec), colis: null };
      }
      while (!prochain.colis) avancer(prochain);
      actif = prochain.colis;
      prochain = null;
      pivot.add(actif.groupe);
      // De trois quarts : le devant, le côté droit et le dessus se voient d'emblée
      pivot.quaternion.setFromEuler(new THREE.Euler(ARRIVEE[0], ARRIVEE[1], 0));
      vitesse.set(0, 0);
      entree = reduit() ? 1 : 0;
    },
    preparer: (spec) => {
      jeterProchain();
      prochain = { spec, etapes: etapesColis(spec), colis: null };
    },
    tamponner: (force, auChoc, libre) => {
      if (!actif) return;
      const n = new THREE.Vector3(0, 0.42, 1).normalize();
      const face = faceVers(pivot.quaternion, new THREE.Vector3(0, 0.2, 1), actif.forme);
      const cible = new THREE.Matrix4().makeBasis(AXE_X, n.clone().cross(AXE_X), n);
      const q1 = new THREE.Quaternion().setFromRotationMatrix(cible.multiply(face.repere.clone().transpose()));
      entree = 1;
      pivot.position.copy(CENTRE);
      pivot.scale.setScalar(1);
      sortieT.t = 1;
      coup = {
        t: 0, q0: pivot.quaternion.clone(), q1, n, repere: face.repere, point: face.point, axe: face.axe,
        largeur: face.largeur, force, touche: false, choc: auChoc, libre,
      };
    },
    deposer: (bac, arrivee) => {
      const colis = detacher();
      if (!colis) return;
      const b = canvas.getBoundingClientRect();
      va.set(((bac.left + bac.width / 2 - b.left) / b.width) * 2 - 1, 1 - ((bac.top + bac.height / 2 - b.top) / b.height) * 2, 0.5).unproject(cam);
      const vers = cam.position.clone().addScaledVector(va.sub(cam.position).normalize(), cam.position.distanceTo(CENTRE) * 0.92);
      vols.push({ colis, t: 0, duree: PLONGEON, de: pivot.position.clone(), vers, arc: 0.42, fin: 0.34, tour: new THREE.Vector3(5, 3, -Math.sign(vers.x) * 4), arrivee });
    },
    ambiance: (n) => {
      ambiance.passer(n);
      courrier.passer(n, reduit());
    },
    humeur: (quoi) => {
      const [duree, visage, geste] = {
        ok: [0.9, 'joyeux', 'saluer'],
        tampon: [0.8, 'surpris', 'repos'],
        erreur: [1.4, 'triste', 'repos'],
        palier: [1.6, 'emerveille', 'applaudir'],
      }[quoi] as [number, string, string];
      pose = duree;
      floyd.setExpression(visage);
      floyd.play(geste);
    },
    confettis: () => {
      if (reduit()) return;
      for (const x of [-0.55, 0.55])
        eclats.jeter(18, ['#f6c23c', '#e9705f', '#5fb3a3', '#7f93de', '#fffaf0'], { de: new THREE.Vector3(x, 2.1, 1.9), axe: AXE_Y.clone().multiplyScalar(1.5), ouvert: 0.8, vitesse: 3.6, taille: 0.05, g: 6, duree: 1, frein: 1.4 });
    },
    tourner: (dx, dy) => {
      if (coup || !actif || entree < 0.4) return false;
      const k = 3.2 / Math.max(260, Math.min(l, h * 0.46));
      pivot.quaternion.premultiply(qa.setFromAxisAngle(AXE_Y, dx * k));
      pivot.quaternion.premultiply(qa.setFromAxisAngle(AXE_X, dy * k));
      const maintenant = performance.now();
      const ecart = borne((maintenant - dernierGeste) / 1000, 0.008, 0.05);
      dernierGeste = maintenant;
      tenu = true;
      vitesse.lerp(new THREE.Vector2((dx * k) / ecart, (dy * k) / ecart), 0.5);
      return true;
    },
    lacher: () => {
      tenu = false;
      // Un doigt arrêté avant de se lever ne lance pas le colis
      if (performance.now() - dernierGeste > 70) vitesse.set(0, 0);
      vitesse.clampLength(0, 11);
    },
    apres,
    liberer: () => {
      cancelAnimationFrame(raf);
      file.length = 0;
      jeterProchain();
      for (const c of [actif, ...vols.map((v) => v.colis)]) {
        c?.groupe.removeFromParent();
        c?.liberer();
      }
      floyd.group.removeFromParent();
      floyd.dispose();
      libererScene(scene);
      libererRendu(rendu);
    },
  };
}
