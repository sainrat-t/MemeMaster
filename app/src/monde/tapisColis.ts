/**
 * La machine à colis de la poste : ils tombent d'une trappe en haut de la pièce, descendent quatre tapis roulants
 * (gauche, droite, gauche, droite), puis disparaissent dans un trou du sol. Tout dépend du temps seul : rien à simuler.
 */
import * as THREE from 'three';
import { BOIS_CLAIR, type Site } from './batiments';
import { Lot, forme, materiauContour, materiauLot, type Couleur } from './lot';
import { tourne } from './meubles';
import { colis } from './salleAttente';

const ACIER: Couleur = ['#7f8896', '#b6bfcb'];
const CADRE: Couleur = ['#8c9726', '#b3bf33'];
const GOMME = '#4b5148';

/** Dessus de chaque tapis, du haut vers le bas ; `sens` : -1 vers la gauche. Il dépasse du côté où il reçoit. */
const TAPIS = [
  { y: 3.2, sens: -1 },
  { y: 2.45, sens: 1 },
  { y: 1.7, sens: -1 },
  { y: 0.95, sens: 1 },
] as const;
const DEMI = 1;
const DECALE = 0.24;
const LARGE = 0.66;
const EPAIS = 0.15;
const Z = 0.66;
/** Où un colis se pose sur son tapis, et où il en tombe, depuis le milieu de la machine. */
const POSE = 1.0;
const CHUTE = 0.98;
const TROU = { x: 1.0, r: 0.37 };
/** Bouche de la trappe, et hauteur d'où part le colis, encore caché dedans. */
const BOUCHE = 4.22;
const DEPART = 4.85;

const VITESSE = 0.52;
const G = 7;
const NB = 10;
const LATTES = 15;

const chute = (h: number) => Math.sqrt((2 * h) / G);
const T_ENTREE = chute(DEPART - TAPIS[0].y);
const T_ROULE = (POSE + CHUTE) / VITESSE;
const T_CHUTE = chute(TAPIS[0].y - TAPIS[1].y);
const T_FIN = chute(TAPIS[3].y + 0.7);
const TOUR = T_ENTREE + 4 * T_ROULE + 3 * T_CHUTE + T_FIN;

/** Où est un colis, `t` secondes après son départ. `rz` : il bascule en passant le bord. */
function trajet(t: number, o: { x: number; y: number; rz: number }): void {
  o.rz = 0;
  if (t < T_ENTREE) {
    o.x = POSE;
    o.y = DEPART - (G * t * t) / 2;
    return;
  }
  t -= T_ENTREE;
  for (let k = 0; k < 4; k++) {
    const { y, sens } = TAPIS[k];
    if (t < T_ROULE) {
      o.x = sens * (-POSE + VITESSE * t);
      // Un petit rebond en se posant
      const r = t / 0.26;
      o.y = y + (r < 1 ? Math.sin(r * Math.PI) * 0.05 * (1 - r) : 0);
      return;
    }
    t -= T_ROULE;
    const duree = k < 3 ? T_CHUTE : T_FIN;
    if (t < duree) {
      const u = t / duree;
      o.x = sens * (CHUTE + (POSE - CHUTE) * u);
      o.y = y - (G * t * t) / 2;
      o.rz = -sens * (k < 3 ? Math.sin(u * Math.PI) * 0.34 : u * 1.1);
      return;
    }
    t -= duree;
  }
}

/** Fait tourner une latte autour de son tapis : dessus, bout, dessous, bout. Rend sa position et son angle. */
function tour(u: number, o: { x: number; y: number; rz: number }): void {
  const r = EPAIS / 2;
  const droit = 2 * DEMI;
  const total = 2 * droit + 2 * Math.PI * r;
  let d = (((u % 1) + 1) % 1) * total;
  if (d < droit) return void Object.assign(o, { x: -DEMI + d, y: r, rz: 0 });
  d -= droit;
  if (d < Math.PI * r) {
    const a = d / r;
    return void Object.assign(o, { x: DEMI + Math.sin(a) * r, y: Math.cos(a) * r, rz: -a });
  }
  d -= Math.PI * r;
  if (d < droit) return void Object.assign(o, { x: DEMI - d, y: -r, rz: Math.PI });
  const a = (d - droit) / r;
  Object.assign(o, { x: -DEMI - Math.sin(a) * r, y: -Math.cos(a) * r, rz: Math.PI - a });
}

function instances(scene: THREE.Object3D, geo: THREE.BufferGeometry, n: number, contour: number): THREE.InstancedMesh[] {
  const l: THREE.InstancedMesh[] = [new THREE.InstancedMesh(geo, materiauLot(), n)];
  l[0].castShadow = l[0].receiveShadow = true;
  if (contour) {
    // Le contour suit les mêmes positions, sans les recalculer
    const c = new THREE.InstancedMesh(geo, materiauContour(contour), n);
    c.instanceMatrix = l[0].instanceMatrix;
    l.push(c);
  }
  l[0].instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (const m of l) {
    m.frustumCulled = false;
    scene.add(m);
  }
  return l;
}

/** La machine, contre le mur du fond, centrée en `x`. Rend ce qui la fait avancer (`t` en secondes ; 0 : à l'arrêt, garnie). */
export function machineColis(s: Site, scene: THREE.Scene, x: number): (t: number) => void {
  const m = tourne(s, { x });
  const L = 2 * (DEMI + DECALE) + 0.42;
  // Le bâti : un fond, deux flancs, un socle percé
  m.dur.ajoute(forme.boite(L, 3.62, 0.1, 0.04), '#6b7420', { y: 1.81, z: 0.16 });
  for (const c of [-1, 1]) {
    m.dur.ajoute(forme.boite(0.1, 3.72, 0.2, 0.04), CADRE, { x: (c * L) / 2, y: 1.86, z: 0.24 });
    m.dur.ajoute(forme.boite(0.1, 3.72, 0.1, 0.04), CADRE, { x: (c * L) / 2, y: 1.86, z: Z + LARGE / 2 + 0.08 });
  }
  m.dur.ajoute(forme.boite(L + 0.1, 0.12, 0.2, 0.05), BOIS_CLAIR, { y: 3.68, z: 0.24 });

  TAPIS.forEach(({ y, sens }) => {
    const b = tourne(m, { x: -sens * DECALE, y: y - EPAIS / 2, z: Z });
    b.dur.ajoute(forme.boite(2 * DEMI, EPAIS - 0.02, LARGE, 0.02, 1), GOMME);
    for (const c of [-1, 1]) {
      b.dur.ajoute(forme.cylindre(EPAIS / 2 - 0.01, EPAIS / 2 - 0.01, LARGE, 16), GOMME, { x: c * DEMI, rx: Math.PI / 2 });
      b.fin.ajoute(forme.cylindre(0.035, 0.035, LARGE + 0.16, 10), ACIER, { x: c * DEMI, rx: Math.PI / 2 });
      // Longerons
      b.dur.ajoute(forme.boite(2 * DEMI + 0.12, 0.12, 0.05, 0.02, 1), c > 0 ? CADRE : BOIS_CLAIR, { z: c * (LARGE / 2 + 0.035), y: -0.015 });
    }
    // Le sens de la marche, sur le longeron de devant
    for (const d of [-0.62, 0, 0.62]) b.fin.ajoute(forme.cylindre(0.042, 0.042, 0.012, 3), '#fffbe9', { x: d, y: -0.015, z: LARGE / 2 + 0.066, rx: Math.PI / 2, ry: (sens * Math.PI) / 2 });
    // Le butoir du flanc qui reçoit : une joue matelassée
    b.dur.ajoute(forme.boite(0.07, 0.42, LARGE - 0.06, 0.03), ['#c23d38', '#e0544e'], { x: -sens * (DEMI + 0.2), y: 0.3 });
  });

  // La trappe : un conduit qui vient du plafond
  m.dur.ajoute(forme.boite(0.74, 6 - BOUCHE, 0.74, 0.05), CADRE, { x: POSE, y: (6 + BOUCHE) / 2, z: Z });
  m.dur.ajoute(forme.boite(0.88, 0.16, 0.88, 0.06), BOIS_CLAIR, { x: POSE, y: BOUCHE + 0.06, z: Z });
  m.dur.ajoute(forme.boite(0.84, 0.1, 0.84, 0.04), '#e4b65b', { x: POSE, y: 5.1, z: Z });
  m.fin.ajoute(forme.boite(0.66, 0.02, 0.66, 0.005, 1), '#2f3416', { x: POSE, y: BOUCHE - 0.03, z: Z });

  // Le trou : un cerclage de laiton autour du noir
  m.fin.ajoute(forme.cylindre(TROU.r, TROU.r, 0.02, 32), '#20210f', { x: TROU.x, y: 0.03, z: Z });
  m.dur.ajoute(forme.tore(TROU.r + 0.03, 0.05, 32), '#e4b65b', { x: TROU.x, y: 0.04, z: Z, rx: Math.PI / 2 });

  // Ce qui bouge : cinq sortes de colis, deux de chaque, et les lattes des tapis
  const sortes = ([[0.42, 0.3, 0.34, 1], [0.34, 0.4, 0.32, 3], [0.46, 0.22, 0.36, 5], [0.36, 0.28, 0.32, 7], [0.4, 0.34, 0.36, 9]] as const).map(([l, h, p, k]) => {
    const lot = new Lot();
    colis({ dur: lot, fin: lot, vitre: lot, ampoule: lot, pose() {}, tapis() {} }, { x: 0, y: 0, z: 0 }, l, h, p, k);
    return instances(scene, lot.geometrie(), NB / 5, 0.014)[0];
  });
  const lattes = instances(scene, new Lot().ajoute(forme.boite(0.035, 0.026, LARGE - 0.05, 0.01, 1), '#6d7569').geometrie(), LATTES * TAPIS.length, 0)[0];
  lattes.castShadow = false;

  const o = { x: 0, y: 0, rz: 0 };
  const objet = new THREE.Object3D();
  const placer = (im: THREE.InstancedMesh, i: number, dx: number, dy: number, ry: number) => {
    objet.position.set(x + dx + o.x, dy + o.y, Z);
    objet.rotation.set(0, ry, o.rz, 'ZYX');
    objet.updateMatrix();
    im.setMatrixAt(i, objet.matrix);
  };
  const perimetre = 4 * DEMI + Math.PI * EPAIS;
  return (t) => {
    for (let i = 0; i < NB; i++) {
      trajet((t + (i * TOUR) / NB) % TOUR, o);
      // Chacun un peu de travers, comme on pose un vrai colis
      placer(sortes[i % 5], Math.floor(i / 5), 0, 0, Math.sin(i * 2.7) * 0.22);
    }
    TAPIS.forEach(({ y, sens }, k) => {
      for (let i = 0; i < LATTES; i++) {
        tour(i / LATTES + (sens * VITESSE * t) / perimetre, o);
        placer(lattes, k * LATTES + i, -sens * DECALE, y - EPAIS / 2, 0);
      }
    });
    for (const im of [...sortes, lattes]) im.instanceMatrix.needsUpdate = true;
  };
}
