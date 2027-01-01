/**
 * La scène d'« En cabine ! » : la machine choisie, Émile à gauche, le joueur à droite, chacun sa touche, et la salle derrière le hublot.
 * Elle ne connaît pas les règles. Le jeu lui donne l'instant de la partition à chaque image ; elle en tire les gestes d'Émile, le balancement et le film.
 */
import * as THREE from 'three';
import { BOIS_CLAIR, site } from '../../monde/batiments';
import { BERCEAU, HISTOIRES, MOYEUX, PIVOT, ZM, magnetoscope, moyeu, public_, tube, vueSalle, xDe } from '../../monde/cabineProjection';
import { uniformsCourbure } from '../../monde/courbure';
import { TEINTES } from '../../monde/interieurs';
import { forme, materiauLot, matrice } from '../../monde/lot';
import { tourne } from '../../monde/meubles';
import { libererScene } from '../../monde/nettoyage';
import { boiseries, chantier, finir, parquet, piece } from '../../monde/piece';
import { lueurs } from '../../monde/repaire';
import { versPnj, versVillageois, type Villageois } from '../../monde/villageois';
import { libererRendu } from '../../poc/scene/rendu3d.js';
import { mettreCasque } from '../../poc/scene/village/casque.js';
import { Film, PLAN_FIN } from './film';
import { FONDS } from './fonds';
import type { Machine } from './machines';
import { PAS_PAR_MESURE, type Jugement, type Mesure } from './regles';

export interface SceneCabine {
  /** L'instant entendu, dans la partition. `null` : l'orchestre attend. */
  jouer: (m: Mesure | null, t: number) => void;
  /** Le joueur appuie ; `tient` : il garde appuyé. */
  appuyer: (tient: boolean) => void;
  relacher: () => void;
  noter: (j: Jugement) => void;
  /** Un échange sans faute : la salle applaudit. */
  gagner: () => void;
  finir: (gagnee: boolean) => void;
  liberer: () => void;
}

/** Place prise à l'écran par les compteurs, et par la bande et la touche (`MiniJeuCabine.module.css`). */
const HAUT_PX = 112;
const BAS_PX = 262;
/** Ce qui doit rester visible : demi-largeur, bas et haut. */
const CADRE = { demi: 2.46, bas: -0.12, haut: 4.86 };
const HUBLOT = { y: 3.55, l: 3.0, h: 1.8 };
const TAILLE_PERSO = 2;
/** Les touches, sur deux tablettes de part et d'autre du meuble : là où la main tombe. */
const TOUCHE = { x: 1.06, y: 0.63, z: 0.5 };
const X_PERSO = 1.7;
const Z_PERSO = ZM + 0.32;
/** Hauteur d'épaule attendue. Un personnage plus petit monte sur une cale. */
const EPAULE = 0.89;
/** Durée du geste d'Émile avant un coup : on le voit venir. */
const ELAN = 0.2;

const borne = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Teinte de la lumière à chaque niveau : elle se réchauffe, tombe au faux contact, puis éclate. */
const TONS = ['#ffffff', '#fff6ea', '#fff2dc', '#ffeccb', '#ffe3bd', '#bfc6e6', '#fff0c8'];
const FAUX_CONTACT = 5;

/** Confettis et bouts de bande : un seul appel de dessin. */
class Eclats {
  private static readonly N = 90;
  readonly mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.6, 0.12), new THREE.MeshBasicMaterial(), Eclats.N);
  private readonly l = Array.from({ length: Eclats.N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), vie: 0, t: 0 }));
  private i = 0;
  private vifs = true;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();

  constructor() {
    this.mesh.frustumCulled = false;
    for (let i = 0; i < Eclats.N; i++) this.mesh.setColorAt(i, this.c.set('#ffffff'));
  }

  jeter(n: number, tons: string[], x: number, y: number, z: number, force: number, taille: number) {
    this.vifs = true;
    for (let k = 0; k < n; k++) {
      const e = this.l[this.i];
      const a = Math.random() * Math.PI * 2;
      e.p.set(x, y, z);
      e.v.set(Math.cos(a) * force * (0.3 + Math.random() * 0.7), force * (0.7 + Math.random()), Math.sin(a) * force * 0.4 + 0.4);
      e.r.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
      e.vie = 0.7 + Math.random() * 0.6;
      e.t = taille * (0.6 + Math.random() * 0.8);
      this.mesh.setColorAt(this.i, this.c.set(tons[k % tons.length]));
      this.i = (this.i + 1) % Eclats.N;
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }

  maj(dt: number) {
    if (!this.vifs) return;
    this.vifs = false;
    this.l.forEach((e, i) => {
      e.vie -= dt;
      if (e.vie > 0) {
        this.vifs = true;
        e.v.y -= 6.5 * dt;
        e.v.multiplyScalar(Math.exp(-dt * 1.4));
        e.p.addScaledVector(e.v, dt);
      }
      const k = e.vie > 0 ? e.t * Math.min(1, e.vie * 4) : 0;
      this.mesh.setMatrixAt(i, this.m.compose(e.p, this.q.setFromEuler(this.e.set(e.r.x * e.vie, e.r.y * e.vie, e.r.z)), this.s.setScalar(k)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Une grosse touche ronde, sur ressort. */
function touche(ton: string): THREE.Object3D {
  const ch = chantier();
  ch.dur.ajoute(forme.cylindre(0.2, 0.22, 0.13, 26), ton, { y: 0.065 });
  ch.dur.ajoute(forme.sphere(0.2, 22), ton, { y: 0.12, sy: 0.42 });
  ch.dur.ajoute(forme.sphere(0.05, 10), '#ffffff', { x: -0.07, y: 0.19, z: 0.06, sy: 0.3 });
  return ch.dur.mesh(materiauLot(), { contour: 0.016 });
}

/** Celui qui joue : son bras, sa touche, son humeur. */
class Joueur {
  leve = 0;
  frappe = 0;
  tient = false;
  private joie = 0;
  private peine = 0;
  private humeur = 0;

  constructor(readonly v: Villageois, readonly touche: THREE.Object3D, readonly cote: 1 | -1) {
    v.rig.cabine = { cote };
    v.play('cabine');
  }

  taper() {
    this.frappe = 1;
    this.leve = 0;
  }

  /** `s` : combien de temps ça dure. */
  sentir(joie: boolean, s: number) {
    if (this.humeur > 5) return;
    const expr = joie ? 'joyeux' : 'surpris';
    if (this.v.getState().expression !== expr) this.v.setExpression(expr);
    this.joie = joie && s > 0.6 ? 1 : 0;
    this.peine = joie ? 0 : 1;
    this.humeur = s;
  }

  maj(dt: number, phase: number, sens: number, reduit: boolean) {
    if (!this.tient) this.frappe = Math.max(0, this.frappe - dt * 7);
    if (this.humeur > 0) {
      this.humeur -= dt;
      if (this.humeur <= 0) {
        this.joie = this.peine = 0;
        this.v.setExpression('neutre');
      }
    }
    const c = this.v.rig.cabine!;
    const k = 1 - Math.exp(-dt * 14);
    c.leve = this.leve;
    c.frappe = this.frappe;
    c.temps = reduit ? 1 : phase;
    c.sens = sens;
    c.joie = (c.joie ?? 0) + ((reduit ? 0 : this.joie) - (c.joie ?? 0)) * k;
    c.peine = (c.peine ?? 0) + (this.peine - (c.peine ?? 0)) * k;
    this.touche.position.y = TOUCHE.y - 0.08 * Math.min(1, this.frappe * 1.6);
    this.v.update(dt);
  }
}

export function creerSceneCabine(canvas: HTMLCanvasElement, o: { machine: Machine; avatar: Record<string, unknown> | null; reduit: () => boolean; tic: (dt: number) => void }): SceneCabine {
  const n = o.machine;
  const fond = FONDS[n];
  const [fonce, clair] = TEINTES[n];
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = THREE.PCFSoftShadowMap;

  const [L, PROF, H] = [13, 13, 7.2];
  const { scene, hemi, soleil } = piece(L, PROF, H, { mur: fond.mur(), cote: fond.mur(), sol: parquet(L / 4.6, PROF / 4.6, fond.sol), fond: '#1a2029' });
  const lumiere = new THREE.Color(fond.lumiere);
  const forceH = 2.35 * fond.force;
  soleil.intensity = 1.5 * fond.force;
  soleil.position.set(-2.4, 7.5, 8.5);
  soleil.target.position.set(0, 1.2, 1.5);
  soleil.shadow.mapSize.set(1024, 1024);
  Object.assign(soleil.shadow.camera, { left: -4.6, right: 4.6, top: 5.4, bottom: -3.6, near: 1, far: 20 });

  // --- Le décor fixe
  const ch = chantier();
  const s = site(ch, 0, 0);
  boiseries(s, L, PROF, H, 6.95, fond.boiserie);
  fond.meubler(s);
  const { y, l, h } = HUBLOT;
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.2, h + 0.4, 0.3, 0.06), [fonce, clair], { x: c * (l / 2 + 0.08), y, z: 0.13 });
    s.dur.ajoute(forme.boite(l + 0.36, 0.2, 0.3, 0.06), c > 0 ? clair : fonce, { y: y + c * (h / 2 + 0.08), z: 0.13 });
    for (const d of [-1, 1]) s.fin.ajoute(forme.sphere(0.05, 10), '#d9a441', { x: c * (l / 2 + 0.08), y: y + d * (h / 2 + 0.08), z: 0.29 });
  }
  const halo = lueurs(s, [{ x: -2.9, y: 3.9, z: 0.03, r: 2.2, ton: fond.halo }, { x: 2.9, y: 3.9, z: 0.03, r: 2.2, ton: fond.halo }], 0.3);
  finir(scene, ch);

  // La salle, le film, le public
  const salle = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ map: vueSalle(), color: new THREE.Color(clair).lerp(new THREE.Color('#ffffff'), 0.25) }));
  salle.position.set(0, y, 0.03);
  const film = new Film(l * 0.76, l * 0.76 * 0.575);
  film.mesh.position.set(0, y + 0.13, 0.05);
  const publics = [0, 1].map((i) => {
    const g = new THREE.PlaneGeometry(l, h);
    const uv = g.getAttribute('uv');
    for (let k = 0; k < 4; k++) uv.setX(k, uv.getX(k) * 0.375 + 0.12 + n * 0.17 + i * 0.31);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: public_(), transparent: true, depthWrite: false, color: i ? '#ffffff' : '#5a4a58' }));
    m.position.set(0, y - 0.34 + (1 - i) * 0.12, 0.06 + i * 0.01);
    return m;
  });
  // Les têtes ne descendent pas sous le cadre : on coupe l'image au bord du hublot
  rendu.localClippingEnabled = true;
  const bord = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -(y - h / 2)), new THREE.Plane(new THREE.Vector3(1, 0, 0), l / 2), new THREE.Plane(new THREE.Vector3(-1, 0, 0), l / 2)];
  for (const m of publics) m.material.clippingPlanes = bord;
  scene.add(salle, film.mesh, ...publics);

  // --- La machine : un seul groupe, qui s'écrase à chaque coup
  const cm = chantier();
  const m0 = site(cm, -xDe(n), 0);
  magnetoscope(m0, n, true);
  // Le carton de la Nouvelle se range contre le mur, hors des pattes du joueur
  HISTOIRES[n](tourne(m0, { x: xDe(n), z: ZM }), n === 5 ? tourne(m0, { x: 0.62, z: -1.3 }) : n === 4 ? site(chantier(), 0, 0) : m0, []);
  // Le fil de la baladeuse part ici du cadre du hublot, sinon il barre l'écran
  if (n === 4) s.dur.ajoute(tube([[1.56, 2.62, 0.3], [1.5, 2.3, 0.9], [1.1, 2.35, ZM - 0.4], [0.8, 2.54, ZM - 0.2]], 0.018, 16), '#e88a4a');
  const p = site(cm, 0, ZM);
  for (const c of [-1, 1]) {
    p.dur.ajoute(forme.boite(0.62, 0.08, 0.6, 0.035), BOIS_CLAIR, { x: c * 1.06, y: TOUCHE.y - 0.06, z: TOUCHE.z - 0.04 });
    p.dur.ajoute(forme.boite(0.08, 0.36, 0.4, 0.03), [fonce, clair], { x: c * 0.88, y: 0.4, z: TOUCHE.z - 0.1 });
    p.dur.ajoute(forme.cylindre(0.25, 0.27, 0.05, 28), '#33292f', { x: c * TOUCHE.x, y: TOUCHE.y - 0.01, z: TOUCHE.z });
  }
  const machine = new THREE.Group();
  finir(machine, cm);
  const geoMoyeu = moyeu();
  const moyeux = MOYEUX.map((x) => {
    const m = new THREE.Mesh(geoMoyeu, materiauLot());
    m.applyMatrix4(matrice({ z: ZM }).multiply(matrice(BERCEAU)).multiply(matrice({ x, y: 0.3, z: 0.115 })));
    machine.add(m);
    return m;
  });
  const touches = [touche(clair), touche('#e2534b')];
  touches.forEach((t, i) => {
    t.position.set((i ? 1 : -1) * TOUCHE.x, TOUCHE.y, ZM + TOUCHE.z);
    machine.add(t);
  });
  scene.add(machine);

  // Le faisceau, de l'objectif au hublot
  const cone = new THREE.BufferGeometry();
  {
    const [bx, bh] = [film.mesh.geometry.parameters.width / 2, film.mesh.geometry.parameters.height / 2];
    const bout = [0, PIVOT.y + 0.16, PIVOT.z - 0.55];
    const coins = [[-bx, y + 0.13 - bh, 0.1], [bx, y + 0.13 - bh, 0.1], [bx, y + 0.13 + bh, 0.1], [-bx, y + 0.13 + bh, 0.1]];
    const pos: number[] = [];
    const col: number[] = [];
    coins.forEach((a, i) => {
      pos.push(...bout, ...a, ...coins[(i + 1) % 4]);
      col.push(0.9, 0.84, 0.66, 0.012, 0.011, 0.009, 0.012, 0.011, 0.009);
    });
    cone.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    cone.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  const faisceau = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  scene.add(faisceau);

  // --- Émile et le joueur, chacun de son côté
  const placer = (v: Villageois, c: 1 | -1) => {
    v.group.scale.setScalar(TAILLE_PERSO);
    v.group.updateMatrixWorld(true);
    const cale = Math.max(0, EPAULE - v.rig.brasG!.getWorldPosition(new THREE.Vector3()).y);
    v.group.position.set(c * X_PERSO, cale, Z_PERSO);
    v.group.rotation.y = -c * 0.12;
    if (cale > 0.03) {
      const bois = chantier();
      bois.dur.ajoute(forme.boite(0.86, cale, 0.62, 0.03), BOIS_CLAIR, { x: c * X_PERSO, y: cale / 2, z: Z_PERSO });
      finir(scene, bois);
    }
    v.setExpression('neutre');
    scene.add(v.group);
    return v;
  };
  const vEmile = placer(versPnj('projectionniste'), -1);
  vEmile.setObjet(null);
  const vJoueur = placer(versVillageois(o.avatar), 1);
  vJoueur.setObjet(null);
  const casque = mettreCasque(vJoueur);
  const emile = new Joueur(vEmile, touches[0], 1);
  const joueur = new Joueur(vJoueur, touches[1], -1);
  // À qui le tour : un rond de lumière sous ses pattes
  const chl = chantier();
  const ronds = [-1, 1].map((c) => lueurs(site(chl, 0, 0), [{ x: c * X_PERSO, y: 0.02, z: ZM + 0.6, rx: -Math.PI / 2, r: 1.15, ton: '#ffd98a' }], 0));
  scene.add(chl.libre);

  const eclats = new Eclats();
  scene.add(eclats.mesh);

  const cam = new THREE.PerspectiveCamera(28, 9 / 16, 0.5, 60);
  const oeil = new THREE.Vector3();
  let [lg, ht] = [0, 0];
  const cadrer = () => {
    if (canvas.clientWidth === lg && canvas.clientHeight === ht) return;
    lg = canvas.clientWidth;
    ht = canvas.clientHeight;
    if (!lg || !ht) return;
    rendu.setSize(lg, ht, false);
    cam.aspect = lg / ht;
    const tan = Math.tan((cam.fov * Math.PI) / 360);
    const place = Math.max(160, ht - HAUT_PX - BAS_PX);
    const milieu = (CADRE.bas + CADRE.haut) / 2;
    // La plus petite échelle des deux, au plan des personnages : tout tient entre les compteurs et la bande
    const unite = Math.min(lg / 2 / CADRE.demi, place / (CADRE.haut - CADRE.bas));
    const d = ht / (2 * tan * unite);
    oeil.set(0, milieu + d * 0.075, ZM + 0.4 + d);
    cam.position.copy(oeil);
    cam.lookAt(0, milieu, ZM + 0.4);
    // Le décor se centre dans la place libre, sans déformer
    cam.setViewOffset(lg, ht, 0, ht / 2 - (HAUT_PX + place / 2), lg, ht);
    cam.updateProjectionMatrix();
  };

  let mesure: Mesure | null = null;
  let niveau = 0;
  let temps = 0;
  let battement = 0;
  let phase = 1;
  let coupsVus = -1;
  let ecrase = 0;
  let choc = 0;
  let tour = 0;
  let lever = 0;
  let foule = 0;
  let boude = 0;
  let fini: 'gagnee' | 'perdue' | null = null;
  let t = 0;
  const ton = new THREE.Color();
  const but = new THREE.Color();

  /** Émile suit la partition : il arme son bras avant le coup, puis frappe pile dessus. */
  const jouerEmile = () => {
    if (!mesure || fini) return;
    const m = mesure;
    emile.leve = Math.max(0, emile.leve - 0.2);
    if (m.genre !== 'appel') {
      emile.tient = false;
      coupsVus = -1;
      return;
    }
    const pas = (temps - m.debut) / m.croche;
    let tenu = false;
    m.coups.forEach((c, i) => {
      const avant = (c.pas - pas) * m.croche;
      if (avant > 0 && avant < ELAN) emile.leve = Math.max(emile.leve, Math.sin((1 - avant / ELAN) * Math.PI * 0.62));
      if (avant <= 0 && i > coupsVus) {
        coupsVus = i;
        emile.taper();
        ecrase = 1;
      }
      if (c.fin !== undefined && pas >= c.pas && pas < c.fin) tenu = true;
    });
    emile.tient = tenu;
  };

  let raf = 0;
  let avant = performance.now();
  const boucle = (maintenant: number) => {
    raf = requestAnimationFrame(boucle);
    const reel = Math.min(0.5, Math.max(0, (maintenant - avant) / 1000));
    const dt = Math.min(0.05, reel);
    avant = maintenant;
    t += dt;
    cadrer();
    o.tic(reel);
    if (!lg || !ht) return;
    const reduit = o.reduit();

    if (mesure) {
      const b = (temps - mesure.debut) / (mesure.croche * 2);
      phase = ((b % 1) + 1) % 1;
      battement = Math.floor(b + 400);
    } else phase = Math.min(1, phase + dt);
    jouerEmile();
    const sens = battement % 2 ? 1 : -1;
    emile.maj(dt, phase, sens, reduit);
    joueur.maj(dt, phase, sens, reduit);

    // La machine s'écrase sous les coups, et respire en mesure
    ecrase = Math.max(0, ecrase - dt * 6);
    const k = reduit ? 0 : ecrase * 0.03 + Math.exp(-phase * 6) * 0.007;
    const tremble = fini === 'perdue' && !reduit ? Math.sin(t * 47) * 0.012 * Math.max(0, 1 - lever) : 0;
    machine.scale.set(1 + k * 0.5, 1 - k, 1);
    machine.rotation.z = tremble;
    machine.position.x = tremble * 1.5;
    if (fini === 'perdue') lever += dt * 0.7;
    // La bande avance à chaque temps, plus vite quand on tient la touche
    if (mesure && fini !== 'perdue') tour += dt * (emile.tient || joueur.tient ? 9 : 2.6);
    moyeux.forEach((m, i) => (m.rotation.z = -tour * (i ? 1 : 1.35)));

    if (mesure) niveau = mesure.niveau;
    film.passer(mesure?.genre === 'final' || fini === 'gagnee' ? PLAN_FIN : niveau);
    film.maj(dt, t, battement, mesure ? 0 : 0.35, reduit);

    // Le public bat la mesure ; il saute de joie ou s'enfonce
    foule = Math.max(0, foule - dt * 0.8);
    boude = Math.max(0, boude - dt * 0.9);
    publics.forEach((m, i) => {
      const saut = Math.abs(Math.sin(t * 9 + i * 1.7)) * 0.1 * Math.min(1, foule * 2);
      m.position.y = y - 0.34 + (1 - i) * 0.12 + (reduit ? 0 : Math.exp(-(((phase + i * 0.5) % 1) * 5)) * 0.03 + saut) - boude * 0.07;
      m.position.x = reduit ? 0 : Math.sin(t * 17 + i * 2) * 0.03 * boude;
    });

    // La lumière du niveau. Au faux contact, elle saute, lentement : jamais plus de deux fois par seconde
    but.set(TONS[niveau]).multiply(lumiere);
    ton.lerp(but, 1 - Math.exp(-dt * 3));
    if (t < 0.1) ton.copy(but);
    hemi.color.copy(ton);
    const panne = niveau === FAUX_CONTACT && !fini && !reduit ? (Math.sin(t * 5.1) + Math.sin(t * 2.3) > 1.15 ? 0.5 : 0.8) : 1;
    hemi.intensity += (forceH * panne - hemi.intensity) * (1 - Math.exp(-dt * 16));
    halo.opacity = 0.3 * panne + (reduit ? 0 : Math.exp(-phase * 4) * 0.06);
    faisceau.material.opacity = (fini === 'perdue' ? 0.1 : 0.36) + Math.sin(t * 21) * 0.015;
    const aEmile = mesure?.genre === 'appel' && !fini;
    const aJoueur = mesure?.genre === 'reponse' && !fini;
    [aEmile, aJoueur].forEach((actif, i) => {
      ronds[i].opacity += ((actif ? 0.8 : 0) - ronds[i].opacity) * (1 - Math.exp(-dt * 12));
    });

    eclats.maj(dt);
    choc *= Math.exp(-dt * 8);
    const c = reduit ? 0 : choc * 0.05;
    cam.position.set(oeil.x + Math.sin(maintenant * 0.09) * c, oeil.y + Math.sin(maintenant * 0.11 + 1) * c, oeil.z);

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
    jouer: (m, quand) => {
      mesure = m;
      temps = quand;
    },
    appuyer: (tient) => {
      joueur.taper();
      joueur.tient = tient;
      ecrase = 1;
    },
    relacher: () => {
      joueur.tient = false;
    },
    noter: (j) => {
      if (j === 'miss') {
        joueur.tient = false;
        film.rater();
        choc = 1;
        boude = 1;
        joueur.sentir(false, 0.7);
        emile.sentir(false, 0.5);
        eclats.jeter(10, ['#3a2622', '#6b4636'], 0, 1.75, ZM + 0.4, 1.7, 0.09);
        return;
      }
      film.juste(j);
      if (j === 'perfect') eclats.jeter(5, ['#ffe27a', '#fff6e2', clair], TOUCHE.x, 0.85, ZM + TOUCHE.z + 0.1, 1.5, 0.06);
    },
    gagner: () => {
      foule = 0.9;
      if (!fini) emile.sentir(true, 0.55);
    },
    finir: (gagnee) => {
      fini = gagnee ? 'gagnee' : 'perdue';
      emile.leve = 0;
      emile.tient = joueur.tient = false;
      if (gagnee) {
        foule = 4;
        emile.sentir(true, 9);
        joueur.sentir(true, 9);
        for (const x of [-1.6, 0, 1.6]) eclats.jeter(26, ['#e2534b', '#f2b53a', '#4fa396', '#7f94ea', '#fff6e2'], x, 2.4, ZM + 0.5, 3.4, 0.1);
        return;
      }
      film.rater(1);
      film.bloque = true;
      boude = 3;
      choc = 1.6;
      emile.sentir(false, 9);
      joueur.sentir(false, 9);
      eclats.jeter(46, ['#3a2622', '#6b4636', '#241a1e'], 0, 1.75, ZM + 0.4, 3, 0.13);
    },
    liberer: () => {
      cancelAnimationFrame(raf);
      casque.retirer();
      vEmile.dispose();
      vJoueur.dispose();
      libererScene(scene);
      libererRendu(rendu);
    },
  };
}
