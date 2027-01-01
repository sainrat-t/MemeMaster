/**
 * Décors des applis : les lieux du village, photographiés en 3D au moment où un écran en a besoin.
 * Chaque vue reprend le cadrage exact du calque 3D ou des cadres en % qui se posent dessus,
 * donc rien ne bouge par-dessus. L'image est gardée pour toute la session.
 */
import * as THREE from 'three';
import type { MomentDuJour } from '../domain/semaine';
import { createVillageois } from '../poc/scene/village/Villageois3D.js';
import { BOIS, BOIS_CLAIR, STAND, ampoules, auvent, site, topiaire } from './batiments';
import { courber, courberObjet, uniformsCourbure } from './courbure';
import { murRetape, plancher } from './cinemaDepart';
import { CINEMA } from './cinemas';
import { forme, type Couleur } from './lot';
import { LUMIERE } from './maisons';
import { armoire, etagere, fauteuil, fenetre, plante, rangee, tapisRond, tourne } from './meubles';
import { libererScene } from './nettoyage';
import { chargerPolice, enseigne } from './panneaux';
import { PEINTURE, VERT, pot } from './objetsCinema';
import { applique, boiseries, chantier, eclairer, finir, guirlande, papierPeint, parquet, parquetHongrie, piece, toile } from './piece';
import { creerVillage } from './village';
import { hauteurAssise, versVillageois } from './villageois';
import { libererRendu } from '../poc/scene/rendu3d.js';

export type VueId = 'loge' | 'comptoir' | 'echange' | 'contrat' | 'club' | 'mur' | 'portes' | 'hall' | 'ouverture' | 'gala' | 'rayons';

/** Boîte en % de l'image, comme les emplacements d'affiches des écrans. */
export interface Boite {
  left: string;
  top: string;
  width: string;
  height: string;
}

interface Prise {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  courbure?: number;
  centreZ?: number;
  fin?: () => void;
}

const RATIO = 9 / 16;
const L_IMAGE = 1080;

/**
 * Caméra d'un calque 3D, ramenée à l'échelle du monde : `sol` et `k` sont la hauteur du sol et la taille
 * du villageois dans le calque, `z` la place du villageois dans le décor.
 */
function camera(fov: number, pos: [number, number, number], vers: [number, number, number], o: { sol?: number; k?: number; z?: number } = {}) {
  const { sol = 0, k = 1, z = 0 } = o;
  const c = new THREE.PerspectiveCamera(fov, RATIO, 0.1, 120);
  c.position.set(pos[0] / k, (pos[1] - sol) / k, pos[2] / k + z);
  c.lookAt(vers[0] / k, (vers[1] - sol) / k, vers[2] / k + z);
  c.updateMatrixWorld();
  return c;
}

/** Rectangle du mur `z` qui tombe exactement sous une boîte de l'écran. */
function surMur(c: THREE.PerspectiveCamera, b: Boite, z: number) {
  const [l, t, w, h] = [b.left, b.top, b.width, b.height].map((v) => parseFloat(v) / 100);
  const p = (u: number, v: number) => {
    const d = new THREE.Vector3(u * 2 - 1, 1 - v * 2, 0.5).unproject(c).sub(c.position);
    return c.position.clone().addScaledVector(d, (z - c.position.z) / d.z);
  };
  const haut = p(l + w / 2, t);
  const bas = p(l + w / 2, t + h);
  const g = p(l, t + h / 2);
  const d = p(l + w, t + h / 2);
  return { x: haut.x, y: (haut.y + bas.y) / 2, l: d.x - g.x, h: haut.y - bas.y };
}

function boby(objet: string | null, anim: string, t = 0.6): THREE.Group {
  const v = createVillageois({ espece: 'boby', fourrure: 0, tenue: 'groom', chapeau: null, expression: 'joyeux', objet });
  courberObjet(v.group);
  v.play(anim);
  for (let i = 0; i < t * 20; i++) v.update(0.05);
  return v.group;
}

/** Halo de lumière au sol, sous le personnage ; avec `mur`, halo debout à cette hauteur. */
function halo(scene: THREE.Scene, z: number, r: number, ton: string, force: number, mur?: number) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, ton);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(r * 2, r * 2),
    courber(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: force, depthWrite: false, blending: THREE.AdditiveBlending })),
  );
  if (mur === undefined) m.rotation.x = -Math.PI / 2;
  m.position.set(0, mur ?? 0.06, z);
  scene.add(m);
}

// ---------------------------------------------------------------------------
/** Ma loge : le coin armoire de la maison du joueur, vide elle aussi. */
function loge(moment: MomentDuJour): Prise {
  const Z = 2.5;
  const cam = camera(32, [0, 1.85, 5.45], [0, 1.08, 0], { sol: 0.42, k: 0.68, z: Z - 0.29 });
  const { scene, hemi, soleil } = piece(5.4, 9, 7, {
    mur: papierPeint('#f6e6c4', '#f2ddb4', '#eac793', 5.4 / 2.1, 7 / 2.1),
    cote: papierPeint('#efdcb6', '#ead2a6', '#dfba86', 9 / 2.1, 7 / 2.1),
    sol: parquet(1.05, 1.75, ['#d09a66', '#c88f5b', '#d9a672', '#c48955']),
    fond: '#5a3f2f',
  });
  const a = LUMIERE[moment];
  hemi.color.set(a.hemi);
  hemi.intensity = a.k;
  soleil.color.set(a.soleil);
  soleil.intensity = a.ks;
  const ch = chantier();
  const s = site(ch, 0, 0);
  boiseries(s, 5.4, 9, 7, 3.75, ['#8a5a38', '#a9744a']);
  fenetre(s, -0.28, 2.42, 0.9, 1.0, ['#e0736a', '#f2958a']).color.set(a.ciel);
  armoire(tourne(s, { x: 1.32, z: 0.84, ry: -0.42, s: 0.84 }));
  finir(scene, ch);
  eclairer(soleil, new THREE.Vector3(0, 0, Z));
  return { scene, camera: cam };
}

/** Les lattes du fond du stand. */
const BOIS_STAND = ['#835a3d', '#7e563a', '#896042'];

/** Lattes de bois verticales, à peine contrastées. */
function lattes(rx: number, tons: string[]) {
  return toile(
    512,
    64,
    (c) => {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = tons[(i * 3) % tons.length];
        c.fillRect(i * 64, 0, 64, 64);
        c.fillStyle = 'rgba(50,26,12,.38)';
        c.fillRect(i * 64, 0, 3, 64);
      }
    },
    rx,
    1,
  );
}

/** Le contrat signé au stand de packs, vu du trottoir : mêmes tons que `comptoir`, plateau à 0,96 de haut. */
function contrat(): Prise {
  const cam = camera(34, [0, 1.5, 5.15], [0, 1.1, 0], { z: 2 });
  const Z = 2;
  const { scene, soleil } = piece(5, 9, 6, {
    mur: lattes(2, BOIS_STAND),
    cote: lattes(3.4, BOIS_STAND),
    sol: parquet(1.3, 2.2, ['#c48d5a', '#bb8350', '#cd9864', '#b87e4c']),
    fond: '#3a241c',
  });
  const ch = chantier();
  const s = tourne(site(ch, 0, 0), { z: Z });
  const zc = -0.35;
  // Façade en lattes et plateau
  s.dur.ajoute(forme.boite(2.7, 0.9, 0.16, 0.05), STAND.fond, { y: 0.45, z: zc - 0.1 });
  for (let i = -5; i <= 5; i++) s.fin.ajoute(forme.boite(0.235, 0.82, 0.05, 0.02), STAND.lattes[Math.abs(i % 2)], { x: i * 0.242, y: 0.46, z: zc - 0.02 });
  s.dur.ajoute(forme.boite(2.9, 0.1, 0.32, 0.045), STAND.plateau, { y: 0.91, z: zc - 0.14 });
  s.dur.ajoute(forme.boite(2.8, 0.12, 0.24, 0.05), BOIS, { y: 0.06, z: zc });
  // Cabine : fond et étagères de packs
  s.dur.ajoute(forme.boite(2.4, 2.4, 0.1, 0.04), ['#6b4630', '#835a3d'], { y: 1.5, z: -1.5 });
  for (let i = 0; i < 2; i++) {
    s.dur.ajoute(forme.boite(2.1, 0.06, 0.26, 0.02, 1), BOIS_CLAIR, { y: 1.42 + i * 0.44, z: -1.34 });
    rangee(s, -0.98, -0.36, 1.45 + i * 0.44, -1.32, 4 + i, 0.105, STAND.boites);
    rangee(s, 0.36, 0.98, 1.45 + i * 0.44, -1.32, 8 + i, 0.105, STAND.boites);
  }
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.12, 2.6, 0.9, 0.04), BOIS, { x: c * 1.2, y: 1.3, z: -1.0 });
    s.dur.ajoute(forme.cylindre(0.05, 0.05, 1.2, 18), STAND.montant, { x: c * 0.72, y: 1.53, z: zc - 0.12 });
    s.dur.ajoute(forme.cylindre(0.08, 0.09, 0.1, 16), STAND.laiton, { x: c * 0.72, y: 1.01, z: zc - 0.12 });
  }
  // Auvent et fronton, sans enseigne : l'en-tête de l'écran passe devant
  auvent(s, 0, 2.3, zc - 0.25, 2.7, 0.56, STAND.toile, 40);
  s.dur.ajoute(forme.boite(2.8, 0.5, 0.3, 0.1), STAND.plateau, { y: 2.5, z: zc - 0.2 });
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 17; i++) pts.push([(i - 8) * 0.15, 2.08, zc + 0.29]);
  ampoules(s, pts, 0.026);
  // Tapis
  s.fin.ajoute(forme.boite(1.7, 0.03, 7, 0.01, 1), STAND.toile[0], { y: 0.015, z: 3.3 });
  for (const c of [-1, 1]) s.fin.ajoute(forme.boite(0.06, 0.02, 7, 0.005, 1), STAND.toile[1], { x: c * 0.72, y: 0.035, z: 3.3 });
  finir(scene, ch);
  const b = boby('cassette', 'tenir', 0.4);
  b.position.set(0, 0.68, Z - 0.8);
  b.scale.setScalar(1.24);
  scene.add(b);
  eclairer(soleil, new THREE.Vector3(0, 0, 3));
  return { scene, camera: cam };
}

/** Le comptoir de /open, partagé avec `BobyComptoir` : hauteur du plateau, bord arrière, caméra. */
export const COMPTOIR = { haut: 0.9, dos: 1.58, fov: 34 };

/** Elle plonge de 24°, comme la mallette de StudioScene (rotX = 0,42). */
export function cameraComptoir(): THREE.PerspectiveCamera {
  const y = COMPTOIR.haut + 2.2;
  const z = COMPTOIR.dos + 5.32;
  return camera(COMPTOIR.fov, [0, y, z], [0, y - z * Math.tan(0.42), 0]);
}

/**
 * Le stand où l'on ouvre un pack, en trois tons : bois, vert d'eau, crème. Le rouge et l'orange restent
 * à Boby et à la mallette. De haut en bas de l'image : l'auvent (0 à 19 %), la fenêtre de Boby, le
 * plateau (45 à 79 %) où la mallette reste posée, fermée ou ouverte, puis la façade, sous les boutons.
 */
function comptoir(): Prise {
  const { haut: H, dos } = COMPTOIR;
  const { scene, hemi, soleil } = piece(6, 9, 5, {
    mur: lattes(2.4, BOIS_STAND),
    cote: lattes(3.4, BOIS_STAND),
    sol: parquet(1.3, 2.2, ['#6b452d', '#654029', '#714a31']),
    fond: '#3a241c',
  });
  hemi.intensity = 1.9;
  soleil.intensity = 1.6;
  const ch = chantier();
  const s = site(ch, 0, 0);
  // Étagères de packs, de part et d'autre de Boby
  for (let i = 0; i < 3; i++) {
    const y = 0.56 + i * 0.5;
    s.dur.ajoute(forme.boite(3.6, 0.06, 0.34, 0.02, 1), BOIS_CLAIR, { y, z: 0.2 });
    rangee(s, -1.7, -0.36, y + 0.03, 0.22, 4 + i, 0.125, STAND.boites);
    rangee(s, 0.36, 1.7, y + 0.03, 0.22, 8 + i, 0.125, STAND.boites);
  }
  // Plateau et façade
  s.dur.ajoute(forme.boite(5.6, 0.12, 2.12, 0.05), STAND.plateau, { y: H - 0.06, z: dos + 1.06 });
  s.dur.ajoute(forme.boite(5.5, H - 0.1, 1.9, 0.03, 1), STAND.fond, { y: (H - 0.1) / 2, z: dos + 1.0 });
  for (let i = -7; i <= 7; i++) s.fin.ajoute(forme.boite(0.27, H - 0.12, 0.06, 0.02), STAND.lattes[Math.abs(i % 2)], { x: i * 0.28, y: (H - 0.12) / 2, z: dos + 1.97 });
  // Montants et auvent
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.cylindre(0.05, 0.05, 1.16, 18), STAND.montant, { x: c * 0.68, y: H + 0.58, z: dos + 0.12 });
    s.dur.ajoute(forme.cylindre(0.085, 0.095, 0.1, 16), STAND.laiton, { x: c * 0.68, y: H + 0.05, z: dos + 0.12 });
  }
  auvent(s, 0, 2.44, dos - 0.26, 2.32, 0.7, STAND.toile, 40);
  // Une ampoule par demi-rayure, sur l'arête de l'auvent
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 13; i++) pts.push([(i - 6) * (2.32 / 14), 2.15, dos + 0.4]);
  ampoules(s, pts, 0.026);
  finir(scene, ch);
  halo(scene, 0.44, 1.1, 'rgba(255,205,140,1)', 0.34, 1.35);
  eclairer(soleil, new THREE.Vector3(0, H, dos + 1));
  return { scene, camera: cameraComptoir() };
}

/**
 * Le comptoir des échanges d'Erickson, dans le vidéoclub. Même caméra que <EricksonComptoir>.
 * `ecart` et `z` : le centre des deux tapis où se posent les cassettes.
 */
export const ECHANGE = { haut: 0.9, dos: 1.58, fov: 37.5, ecart: 0.47, z: 2.3 };

export function cameraEchange(): THREE.PerspectiveCamera {
  return camera(ECHANGE.fov, [0, 2.95, 7.2], [0, 1.02, ECHANGE.dos]);
}

function echange(): Prise {
  const { haut: H, dos, ecart, z } = ECHANGE;
  const { scene, hemi, soleil } = piece(6, 9, 6, {
    mur: papierPeint('#d8d4f4', '#cfcaf0', '#b9b3e6', 3, 3),
    cote: papierPeint('#cbc6ec', '#c2bce7', '#aca5dc', 4.5, 3),
    sol: parquet(1.3, 2.2, ['#6b452d', '#654029', '#714a31']),
    fond: '#2c2a4c',
  });
  hemi.intensity = 2.1;
  soleil.intensity = 1.55;
  const ch = chantier();
  const s = site(ch, 0, 0);
  // Le mur de cassettes et son panneau
  for (let i = 0; i < 4; i++) {
    const y = 0.62 + i * 0.52;
    s.dur.ajoute(forme.boite(4, 0.06, 0.34, 0.02, 1), BOIS_CLAIR, { y, z: 0.2 });
    rangee(s, -1.9, 1.9, y + 0.03, 0.24, 4 + i * 3, 0.135);
  }
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.1, 2.7, 0.4, 0.03), BOIS_CLAIR, { x: c * 1.05, y: 1.35, z: 0.2 });
  s.dur.ajoute(forme.boite(1.46, 0.36, 0.14, 0.1), '#f0b63f', { y: 2.5, z: 0.5 });
  s.pose(enseigne('ÉCHANGES', 1.3, 0.28, { fond: null, encre: '#5a3114', taille: 0.78 }), 0, 2.5, 0.585);
  // Le comptoir du vidéoclub (mêmes tons que `creerVideoclub`)
  s.dur.ajoute(forme.boite(5.6, 0.12, 1.7, 0.05), '#fff0d2', { y: H - 0.06, z: dos + 0.85 });
  s.dur.ajoute(forme.boite(5.5, H - 0.1, 1.5, 0.03, 1), ['#5468bd', '#7f94ea'], { y: (H - 0.1) / 2, z: dos + 0.8 });
  for (let i = -5; i <= 5; i++) s.fin.ajoute(forme.cylindre(0.13, 0.13, 0.03, 44), i % 2 ? '#ffe08a' : '#fff6e2', { x: i * 0.36, y: H - 0.42, z: dos + 1.56, rx: Math.PI / 2 });
  // À gauche ta cassette, à droite celle de l'autre
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.62, 0.03, 0.5, 0.03), c < 0 ? '#5f9d93' : '#f0b63f', { x: c * ecart, y: H + 0.012, z });
    s.fin.ajoute(forme.boite(0.53, 0.01, 0.41, 0.02), c < 0 ? '#a9d3ca' : '#ffe08a', { x: c * ecart, y: H + 0.03, z });
  }
  s.dur.ajoute(forme.sphere(0.075, 14), '#f0c05c', { x: 0, y: H + 0.03, z: dos + 0.38, sy: 0.75 });
  s.fin.ajoute(forme.sphere(0.018, 8), '#cf9a3c', { x: 0, y: H + 0.1, z: dos + 0.38 });
  finir(scene, ch);
  eclairer(soleil, new THREE.Vector3(0, H, dos + 1));
  return { scene, camera: cameraEchange() };
}

/** Le salon du Ciné-Club, son tableau calé sous le classement affiché par l'écran. */
function club(): Prise {
  const Z = 2.5;
  const cam = camera(33, [0, 1.95, 5.65], [0, 1.18, 0], { sol: 0.26, k: 0.72, z: Z - 0.6 });
  const { scene, soleil } = piece(6, 9, 7, {
    mur: papierPeint('#3f7f7a', '#458782', '#5fa39b', 6 / 2.1, 7 / 2.1),
    cote: papierPeint('#38736e', '#3d7a75', '#54938c', 9 / 2.1, 7 / 2.1),
    sol: parquet(1.15, 1.75, ['#b87f50', '#af7647', '#c28a5a', '#aa7143']),
    fond: '#233f3d',
  });
  const ch = chantier();
  const s = site(ch, 0, 0);
  boiseries(s, 6, 9, 7, 4.1, ['#6b4229', '#8a5a38']);
  guirlande(s, 5.6, 3.85, 0.4);
  const b = surMur(cam, { left: '33.33%', top: '34%', width: '33.33%', height: '13.17%' }, 0.28);
  s.dur.ajoute(forme.boite(b.l + 0.28, b.h + 0.28, 0.16, 0.08), BOIS_CLAIR, { x: b.x, y: b.y, z: 0.14 });
  s.fin.ajoute(forme.boite(b.l + 0.06, b.h + 0.06, 0.1, 0.03), '#fff3d6', { x: b.x, y: b.y, z: 0.22 });
  s.dur.ajoute(forme.boite(1.2, 0.32, 0.18, 0.1), '#f0b63f', { x: b.x, y: b.y + b.h / 2 + 0.36, z: 0.16 });
  s.pose(enseigne('CINÉ-CLUB', 1.04, 0.24, { fond: null, encre: '#5a3114', taille: 0.82 }), b.x, b.y + b.h / 2 + 0.36, 0.265);
  for (const c of [-1, 1]) applique(s, c * 1.12, 2.35);
  const rien: never[] = [];
  fauteuil(s, -1.62, 1.35, 0.62, 1, ['#c98a2f', '#eab552'], [...rien], []);
  fauteuil(s, 1.62, 1.35, -0.62, 1, ['#a8424a', '#cf646a'], [...rien], []);
  tapisRond(s, 0, Z, 1.75, ['#a93b45', '#f3dcae', '#c25059', '#cf646a']);
  plante(s, -1.95, 2.9, 0.85);
  topiaire(tourne(s, { x: 1.95, z: 2.7, s: 0.8 }), 0, 0);
  finir(scene, ch);
  eclairer(soleil, new THREE.Vector3(0, 0, Z));
  return { scene, camera: cam };
}

/** Le mur « Prochainement » : cinq cadres, sous les affiches posées par l'écran. */
/** Le hall du cinéma de départ : plâtre, planches et peinture, sans tapis rouge. */
const DEPART = CINEMA === 'depart';

/** Murs et sol du hall. `k` : taille du hall dans la vue, pour que lames et passes de rouleau soient à l'échelle. */
function mursDuHall(k: number): Parameters<typeof piece>[3] {
  if (DEPART) {
    const [l, h, p] = [6 / k, 6 / k, 9 / k];
    return {
      mur: murRetape(l, h, { ton: PEINTURE, avance: 0.66, haut: 4.3, graine: 11 }),
      cote: murRetape(p, h, { ton: '#a03f45', avance: 0, haut: 3, graine: 5 }),
      sol: plancher(l, p, { graine: 8, taches: [[1.5, 3.2, 0.3, VERT], [-1.7, 4.4, 0.16, '#e8b95a']] }),
      fond: '#3a2a22',
    };
  }
  return {
    mur: papierPeint('#8c2f3a', '#96363f', '#a94a4c', 6 / 1.7, 6 / 1.7),
    cote: papierPeint('#7d2933', '#873039', '#97414a', 9 / 1.7, 6 / 1.7),
    sol: parquet(1.2, 1.8, ['#c48d5a', '#bb8350', '#cd9864', '#b87e4c']),
    fond: '#3a241c',
  };
}
const CADRES_DEPART: Couleur[] = ['#e4b65b', BOIS_CLAIR, '#8cc6b9', '#e4b65b', BOIS];

function mur(cases: readonly Boite[]): Prise {
  const cam = camera(30, [0, 1.62, 8.2], [0, 1.28, 0]);
  const { scene, soleil } = piece(6, 9, 6, mursDuHall(0.62));
  const ch = chantier();
  const s = site(ch, 0, 0);
  const r = cases.map((c) => surMur(cam, c, 0.24));
  const x0 = Math.min(...r.map((q) => q.x - q.l / 2)) - 0.14;
  const x1 = Math.max(...r.map((q) => q.x + q.l / 2)) + 0.14;
  const y0 = Math.min(...r.map((q) => q.y - q.h / 2)) - 0.2;
  const y1 = Math.max(...r.map((q) => q.y + q.h / 2)) + 0.2;
  if (DEPART) {
    // Un panneau de planches, plus ou moins longues
    const n = 7;
    for (let i = 0; i < n; i++) s.dur.ajoute(forme.boite(x1 - x0 + [0.05, -0.02, 0.08, 0, 0.06, -0.03, 0.04][i], (y1 - y0) / n - 0.008, 0.14, 0.02, 1), i % 2 ? ['#8a5f3c', '#a3744c'] : ['#7b5233', '#946742'], { x: (x0 + x1) / 2 + (i % 3) * 0.01, y: y0 + ((y1 - y0) * (i + 0.5)) / n, z: 0.08 });
  } else s.dur.ajoute(forme.boite(x1 - x0, y1 - y0, 0.16, 0.08), ['#5a3522', '#744629'], { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: 0.08 });
  for (const [i, q] of r.entries()) {
    s.dur.ajoute(forme.boite(q.l + 0.1, q.h + 0.1, 0.1, 0.03), DEPART ? CADRES_DEPART[i] : ['#cf9a3c', '#f0c867'], { x: q.x, y: q.y, z: 0.17 });
    s.fin.ajoute(forme.boite(q.l, q.h, 0.04, 0.01, 1), '#fbf1da', { x: q.x, y: q.y, z: 0.22 });
  }
  const pts: [number, number, number][] = [];
  const nx = 15;
  for (let i = 0; i <= nx; i++) for (const y of [y0 + 0.055, y1 - 0.055]) pts.push([x0 + 0.06 + ((x1 - x0 - 0.12) * i) / nx, y, 0.17]);
  for (let i = 1; i < 11; i++) for (const x of [x0 + 0.055, x1 - 0.055]) pts.push([x, y0 + ((y1 - y0) * i) / 11, 0.17]);
  ampoules(s, DEPART ? pts.filter((_, i) => i % 11 !== 6) : pts, 0.026);
  // Bandeau, corniche et plinthe à l'échelle du mur
  const penche = DEPART ? -0.035 : 0;
  s.dur.ajoute(forme.boite(1.5, 0.28, 0.18, DEPART ? 0.03 : 0.09), DEPART ? ['#fbeccb', '#fff6e2'] : '#f0b63f', { y: y1 + 0.13, z: 0.14, rz: penche });
  const titre = enseigne('PROCHAINEMENT', 1.36, 0.22, { fond: null, encre: DEPART ? '#8c2f3a' : '#5a3114', taille: 0.8 });
  titre.rotation.z = penche;
  s.pose(titre, 0, y1 + 0.13, 0.245);
  s.dur.ajoute(forme.boite(6, 0.2, 0.2, 0.06), BOIS, { y: y1 + 0.62, z: 0.1 });
  s.dur.ajoute(forme.boite(6, 0.34, 0.1, 0.04), ['#6b4229', '#8a5a38'], { y: 0.17, z: 0.05 });
  s.dur.ajoute(forme.boite(6, 0.06, 0.14, 0.03), '#a9744a', { y: 0.36, z: 0.07 });
  if (DEPART) {
    pot(tourne(s, { x: -0.95, z: 0.5, s: 0.8 }), 0, 0, 0, PEINTURE, 2);
    pot(tourne(s, { x: 0.95, z: 0.5, s: 0.8 }), 0, 0, 0, '#e8b95a', 7);
  } else {
    s.fin.ajoute(forme.boite(1.7, 0.03, 9, 0.01, 1), '#b63c41', { y: 0.015, z: 4.6 });
    for (const c of [-1, 1]) s.fin.ajoute(forme.boite(0.05, 0.02, 9, 0.005, 1), '#f0c05c', { x: c * 0.75, y: 0.034, z: 4.6 });
    plante(s, -0.93, 0.5, 0.62);
    topiaire(tourne(s, { x: 0.95, z: 0.5, s: 0.56 }), 0, 0);
  }
  finir(scene, ch);
  eclairer(soleil, new THREE.Vector3(0, 0, 3));
  return { scene, camera: cam };
}

const cameraPortes = () => camera(34, [0, 3.0, 9], [0, 3.0 - 9 * Math.tan((15.4 * Math.PI) / 180), 0]);
/** Le même hall, un peu plus large : la séance du Tape Report y fait attendre le joueur, les cinq portes entières à l'écran. */
export const cameraHall = () => camera(42, [0, 3.0, 9], [0, 3.0 - 9 * Math.tan((15.4 * Math.PI) / 180), 0]);
/** Milieu de la porte d'une salle, en unités du décor. */
export const xPorte = (n: number): number => surMur(cameraPortes(), CASES_PORTES[n - 1], 0.24).x;

const dansLeHall = (x0: number, y0: number, x1: number, y1: number, z: number): Boite => {
  const c = cameraHall();
  const [a, b] = [new THREE.Vector3(x0, y0, z), new THREE.Vector3(x1, y1, z)].map((v) => v.project(c));
  const pc = (v: number) => `${(v * 100).toFixed(2)}%`;
  return { left: pc((a.x + 1) / 2), top: pc((1 - a.y) / 2), width: pc((b.x - a.x) / 2), height: pc((a.y - b.y) / 2) };
};
/** L'affiche et le battant d'une porte, vus du hall. */
export function boitesHall(n: number): { affiche: Boite; porte: Boite } {
  const r = CASES_PORTES.map((b) => surMur(cameraPortes(), b, 0.24));
  const { x, y, l, h } = r[n - 1];
  const haut = Math.max(...r.map((q) => q.y + q.h / 2)) + 0.16;
  return { affiche: dansLeHall(x - l / 2, y + h / 2, x + l / 2, y - h / 2, 0.24), porte: dansLeHall(x - 0.23, haut, x + 0.23, 0.02, 0.16) };
}

/** Les cinq portes des salles, sous les affiches de la semaine en cours. */
function portes(cases: readonly Boite[]): Prise {
  const cam = cameraPortes();
  const { scene, soleil } = piece(6, 9, 6, mursDuHall(0.43));
  const ch = chantier();
  const s = site(ch, 0, 0);
  const tons: [string, string][] = [['#a85f3b', '#d18a60'], ['#456d98', '#6d97c0'], ['#6b558c', '#9880ba'], ['#b95e70', '#e08f9d'], ['#bd8729', '#e8b95a']];
  const r = cases.map((c) => surMur(cam, c, 0.24));
  const haut = Math.max(...r.map((q) => q.y + q.h / 2)) + 0.16;
  r.forEach((q, i) => {
    const l = 0.46;
    s.dur.ajoute(forme.boite(l + 0.09, haut + 0.06, 0.14, 0.04), DEPART && i % 2 ? BOIS_CLAIR : BOIS, { x: q.x, y: haut / 2 + 0.03, z: 0.05 });
    s.dur.ajoute(forme.boite(l, haut, 0.14, 0.04), tons[i], { x: q.x, y: haut / 2, z: 0.09 });
    s.dur.ajoute(forme.boite(q.l + 0.07, q.h + 0.07, 0.06, 0.02), DEPART ? CADRES_DEPART[i] : ['#cf9a3c', '#f0c867'], { x: q.x, y: q.y, z: 0.19 });
    s.fin.ajoute(forme.boite(q.l, q.h, 0.03, 0.01, 1), '#fbf1da', { x: q.x, y: q.y, z: 0.225 });
    const bas = q.y - q.h / 2 - 0.12;
    s.fin.ajoute(forme.boite(l - 0.14, bas - 0.12, 0.04, 0.03), tons[i][1], { x: q.x, y: bas / 2 + 0.03, z: 0.165 });
    s.dur.ajoute(forme.sphere(0.03, 10), '#f5d180', { x: q.x + l / 2 - 0.06, y: bas + 0.04, z: 0.2 });
    // Dans le cinéma de départ, des ampoules nues au bout d'un fil, une porte sur deux
    if (DEPART) {
      if (i % 2) return;
      s.fin.ajoute(forme.cylindre(0.008, 0.008, 3, 6), '#3f2a1e', { x: q.x, y: haut + 2.05, z: 0.4 });
      s.ampoule.ajoute(forme.sphere(0.055, 12), ['#fff6da', '#ffdf86'], { x: q.x, y: haut + 0.52, z: 0.4 });
      return;
    }
    s.fin.ajoute(forme.cylindre(0.05, 0.05, 0.04, 14), '#d9a441', { x: q.x, y: haut + 0.42, z: 0.06, rx: Math.PI / 2 });
    s.ampoule.ajoute(forme.cylindre(0.05, 0.085, 0.13, 12), ['#ffd98a', '#fff6da'], { x: q.x, y: haut + 0.5, z: 0.13 });
  });
  s.dur.ajoute(forme.boite(6, 0.14, 0.2, 0.05), BOIS, { y: haut + 0.14, z: 0.08 });
  s.dur.ajoute(forme.boite(6, 0.22, 0.24, 0.07), BOIS, { y: haut + 1.0, z: 0.1 });
  if (!DEPART) {
    for (const c of [-1, 1]) s.dur.ajoute(forme.boite(1.2, haut, 0.1, 0.03), ['#6b4229', '#8a5a38'], { x: c * 2.1, y: haut / 2, z: 0.04 });
    guirlande(s, 4.4, haut + 1.5, 0.3);
    s.fin.ajoute(forme.boite(6, 0.03, 9, 0.01, 1), '#a9343b', { y: 0.015, z: 4.6 });
    s.fin.ajoute(forme.boite(6, 0.02, 0.05, 0.005, 1), '#f0c05c', { y: 0.034, z: 0.42 });
  }
  if (!DEPART) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) s.fin.ajoute(forme.cylindre(0.09, 0.09, 0.01, 4), '#bb454a', { x: (i - 2) * 0.62 + (j % 2) * 0.31, y: 0.033, z: 1.0 + j * 0.8 });
  finir(scene, ch);
  halo(scene, 2.2, 2.4, 'rgba(255,214,150,1)', 0.16);
  eclairer(soleil, new THREE.Vector3(0, 0, 3));
  return { scene, camera: cam };
}

/**
 * Le cinéma du village, avec Boby sur le parvis. Le bas de l'image passe sous la carte de texte.
 * `gala` : celui que Boby raconte au nouveau joueur, avant qu'il pousse la porte du vrai.
 */
function facade(gala: boolean): Prise {
  const v = creerVillage('Boby', { avecFontaine: false, cinema: gala ? 'grand' : undefined });
  const cam = camera(44, [0, 5.4, 9.8], [0, 0.75, -4.4]);
  const z = -2.4;
  v.affiches([], []);
  v.ambiance(gala ? 'soir' : 'jour');
  uniformsCourbure.uTemps.value = 21;
  v.maj(0.016, 21, new THREE.Vector3(0, 0, z), 9);
  if (gala) {
    const ch = chantier();
    const s = site(ch, 0, 0);
    // Par tronçons, pour épouser le sol courbé
    for (let i = 0; i < 16; i++) {
      const z0 = -5.2 + i * 0.8;
      s.fin.ajoute(forme.boite(2.0, 0.08, 0.82, 0.01, 1), '#b63c41', { y: 0.06, z: z0 });
      for (const c of [-1, 1]) s.fin.ajoute(forme.boite(0.09, 0.02, 0.82, 0.005, 1), '#f0c05c', { x: c * 0.86, y: 0.105, z: z0 });
    }
    for (const c of [-1, 1]) {
      for (const zz of [-4.4, -2.6, -0.8]) {
        s.dur.ajoute(forme.cylindre(0.05, 0.05, 0.9, 10), '#e4b65b', { x: c * 1.35, y: 0.46, z: zz });
        s.dur.ajoute(forme.cylindre(0.17, 0.2, 0.08, 16), '#c99a3e', { x: c * 1.35, y: 0.04, z: zz });
        s.dur.ajoute(forme.sphere(0.09, 12), '#f5d180', { x: c * 1.35, y: 0.95, z: zz });
      }
    }
    // Les bobines d'or
    for (const [x, zz, k] of [[0.95, -1.9, 1], [-0.98, -2.0, 0.82]] as const) {
      const t = tourne(s, { x, z: zz, s: k, y: 0.1 });
      t.dur.ajoute(forme.cylindre(0.2, 0.24, 0.16, 18), BOIS, { y: 0.08 });
      t.dur.ajoute(forme.cylindre(0.3, 0.3, 0.12, 26), ['#e0a83a', '#ffdf86'], { y: 0.46, rx: Math.PI / 2 });
      for (let i = 0; i < 5; i++) t.fin.ajoute(forme.cylindre(0.075, 0.075, 0.13, 14), '#9a6a1f', { x: Math.cos(i * 1.257) * 0.17, y: 0.46 + Math.sin(i * 1.257) * 0.17, z: 0.005, rx: Math.PI / 2 });
    }
    finir(v.scene, ch);
  }
  const b = boby(gala ? null : 'ticket', gala ? 'applaudir' : 'saluer', 0.45);
  b.position.set(0, gala ? 0.1 : 0, z);
  b.scale.setScalar(1.7);
  v.scene.add(b);
  return { scene: v.scene, camera: cam, courbure: v.courbure, centreZ: z, fin: v.detruire };
}

// ---------------------------------------------------------------------------
/** Une salle vue du dernier rang : la caméra des cinq salles du Tape Report (`seance.ts`). */
export const cameraSeance = () => camera(58, [0, 4.35, 13.6], [0, 0.75, 1.2]);
const TOILE = { l: 5.56, h: 3.24, y: 2.99, z: 0.24 };

/** L'écran de cinéma dans l'image : le Tape Report y pose sa projection. */
export function boiteSeance(): Boite {
  const c = cameraSeance();
  const [a, b] = [-1, 1].map((k) => new THREE.Vector3((k * TOILE.l) / 2, TOILE.y - (k * TOILE.h) / 2, TOILE.z).project(c));
  const pc = (v: number) => `${(v * 100).toFixed(2)}%`;
  // La caméra plonge : le haut et le bas de l'écran n'ont pas la même largeur, on garde la moyenne, centrée
  const l = (b.x - a.x) / 2;
  return { left: pc((1 - l) / 2), top: pc((1 - a.y) / 2), width: pc(l), height: pc((a.y - b.y) / 2) };
}

// ---------------------------------------------------------------------------
/** Les étagères « Mes cassettes » du vidéoclub, vues de près. La fiche d'une cassette les floute et les assombrit. */
function rayons(): Prise {
  const { scene, hemi, soleil } = piece(8, 9, 6, {
    mur: papierPeint('#d8d4f4', '#cfcaf0', '#b9b3e6', 3, 3),
    cote: papierPeint('#cbc6ec', '#c2bce7', '#aca5dc', 4.5, 3),
    sol: parquet(1.3, 2.2, ['#6b452d', '#654029', '#714a31']),
    fond: '#2c2a4c',
  });
  hemi.intensity = 2;
  soleil.intensity = 1.5;
  const ch = chantier();
  const s = site(ch, 0, 0);
  for (let i = 0; i < 3; i++) etagere(s, (i - 1) * 2.35, 2.2, 2.72, 5, i * 3);
  finir(scene, ch);
  eclairer(soleil, new THREE.Vector3(0, 1.4, 0));
  return { scene, camera: camera(40, [0.35, 1.5, 4.4], [0.1, 1.36, 0]) };
}

// ---------------------------------------------------------------------------
/** Emplacements des affiches, dans l'ordre des salles. Les écrans posent leurs affiches aux mêmes endroits. */
export const CASES_MUR: readonly (Boite & { salle: number })[] = [
  { salle: 1, left: '12.04%', top: '31.70%', width: '18.25%', height: '16.15%' },
  { salle: 2, left: '40.34%', top: '31.47%', width: '18.65%', height: '16.37%' },
  { salle: 3, left: '68.92%', top: '31.40%', width: '18.78%', height: '16.44%' },
  { salle: 4, left: '26.46%', top: '52.90%', width: '17.99%', height: '16.07%' },
  { salle: 5, left: '54.63%', top: '52.75%', width: '18.39%', height: '16.29%' },
];
export const CASES_PORTES: readonly (Boite & { salle: number })[] = [
  { salle: 1, left: '8.33%', top: '30.95%', width: '10.71%', height: '11.61%' },
  { salle: 2, left: '26.46%', top: '30.95%', width: '10.85%', height: '11.61%' },
  { salle: 3, left: '44.58%', top: '30.95%', width: '10.98%', height: '11.76%' },
  { salle: 4, left: '62.70%', top: '30.95%', width: '10.85%', height: '11.68%' },
  { salle: 5, left: '80.95%', top: '30.95%', width: '10.71%', height: '11.61%' },
];

function dresser(vue: VueId, moment: MomentDuJour): Prise {
  switch (vue) {
    case 'loge':
      return loge(moment);
    case 'comptoir':
      return comptoir();
    case 'echange':
      return echange();
    case 'contrat':
      return contrat();
    case 'club':
      return club();
    case 'mur':
      return mur(CASES_MUR);
    case 'portes':
      return portes(CASES_PORTES);
    case 'hall':
      return { ...portes(CASES_PORTES), camera: cameraHall() };
    case 'ouverture':
      return facade(false);
    case 'gala':
      return facade(true);
    case 'rayons':
      return rayons();
  }
}

const pretes = new Map<string, string>();
const enCours = new Map<string, Promise<string>>();
let rendu: THREE.WebGLRenderer | null = null;
let repos = 0;

/** Seule la loge a une fenêtre : ailleurs, l'heure ne change rien. */
const cle = (vue: VueId, moment: MomentDuJour) => (vue === 'loge' ? `${vue}-${moment}` : vue);

async function photographier(vue: VueId, moment: MomentDuJour): Promise<string> {
  await chargerPolice();
  window.clearTimeout(repos);
  if (!rendu) {
    rendu = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    rendu.setPixelRatio(1);
    rendu.setSize(L_IMAGE, Math.round(L_IMAGE / RATIO), false);
    rendu.shadowMap.enabled = true;
    rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  // Le village peut tourner au même moment : on lui rend ses réglages après la photo
  const u = uniformsCourbure;
  const avant = [u.uCourbure.value, u.uCentreZ.value, u.uTemps.value, u.uRayonTrou.value];
  const p = dresser(vue, moment);
  try {
    u.uCourbure.value = p.courbure ?? 0;
    u.uCentreZ.value = p.centreZ ?? 0;
    u.uRayonTrou.value = 0;
    rendu.render(p.scene, p.camera);
  } finally {
    [u.uCourbure.value, u.uCentreZ.value, u.uTemps.value, u.uRayonTrou.value] = avant;
    if (p.fin) p.fin();
    else libererScene(p.scene);
  }
  const image = await new Promise<Blob | null>((f) => rendu!.domElement.toBlob(f, 'image/jpeg', 0.92));
  // Contexte rendu après usage : un téléphone n'en accepte que quelques-uns à la fois
  repos = window.setTimeout(() => {
    if (rendu) libererRendu(rendu);
    rendu = null;
  }, 3000);
  if (!image) throw new Error(`Décor « ${vue} » illisible`);
  return URL.createObjectURL(image);
}

let file: Promise<unknown> = Promise.resolve();

export function vuePrete(vue: VueId, moment: MomentDuJour = 'jour'): string | null {
  return pretes.get(cle(vue, moment)) ?? null;
}

/** Image du décor, faite une seule fois. Les demandes passent l'une après l'autre. */
export function obtenirVue(vue: VueId, moment: MomentDuJour = 'jour'): Promise<string> {
  const k = cle(vue, moment);
  let p = enCours.get(k);
  if (!p) {
    p = file.then(() => photographier(vue, moment)).then((url) => {
      pretes.set(k, url);
      return url;
    });
    file = p.catch(() => undefined);
    enCours.set(k, p);
    p.catch(() => enCours.delete(k));
  }
  return p;
}

const VUES_DE_ROUTE: Record<string, VueId> = { '/programme': 'mur', '/shop': 'comptoir', '/open': 'comptoir', '/swap': 'echange' };

/** Fabrique le décor d'une appli pendant son animation de lancement. La loge dépend de l'heure : elle se fait à l'arrivée. */
export function preparerRoute(route: string): void {
  const v = VUES_DE_ROUTE[route];
  if (v) obtenirVue(v).catch(() => undefined);
}
