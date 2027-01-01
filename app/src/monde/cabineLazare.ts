/**
 * Dedans, à bord du « Chat Mouillé » : la cabine de Lazare, et de Joseph. Ils sont colocataires (manifeste §22.7).
 * De la poupe (à gauche) à la proue : toilettes, salle d'eau, vestiaire, couchette de Lazare, hamac de Joseph, aquarium,
 * cuisine, poste de barre ; devant, le coin télé et la table. Les objets sont dans `mobilierBateau.ts`.
 * Joseph y fait la sieste de temps en temps (`sieste.ts`) : il n'est alors pas au bord du quai.
 */
import * as THREE from 'three';
import { courber, courberObjet } from './courbure';
import { creerLunettesSerpent } from '../poc/scene/village/joseph.js';
import { BOIS, BOIS_CLAIR, site, type Site } from './batiments';
import type { Obstacle } from './chemin';
import { patchwork } from './etoffe';
import { planches } from './interieursPort';
import { Lot, forme, materiauLot, matrice, type Pose } from './lot';
import { lieu } from './maisons';
import { fauteuil, lampadaire, rangee, tapisRond, tele, tourne as repere } from './meubles';
import {
  AQUARIUM, CREME, LAITON, MARINE, ROUGE, affichesMer, aquarium, baignoire, barreRoue, bibliothequeCarpe, cartesRoulees, chaussures, chevet, coinLecture,
  corvees, couchette, cuisine, doucheParapluie, etagereCuisine, fauteuilCapitaine, filmTempete, hamac, hublot, lavabo, photoAmis, poisson, portemanteau,
  portraits, pupitre, ratelier, serviettes, siegeLove, tableCarre, tableCartes, toilettes, tricot, vueMer,
} from './mobilierBateau';
import { boiseries, chantier, paillasson, piece, toile } from './piece';
import { bouee } from './port';
import { lueurs } from './repaire';
import { TAILLE } from './villageois';
import type { Couchette, Lieu, Siege } from './types';

const L = 18.4;
const PROF = 6.7;
const H = 5.6;
/** Milieu de chaque coin, le long du mur du fond. */
const X = { wc: -8.4, bain: -6.6, lavabo: -5.18, manteaux: -3.45, lit: -0.95, hamac: 1.75, aquarium: 4.0, cuisine: 6.05, barre: 8.2 };
/** Cloisons des toilettes et de la salle d'eau. */
const CLOISONS = [-7.55, -4.7];
/** Le hamac : hauteur et profondeur des crochets, demi-longueur, et du crochet au fond de la toile. */
const HAMAC = { y: 2.3, z: 1.36, l: 1.2, creux: 1.42 };

/** Un repère posé dans la pièce. Les images et les vitres (`pose`) le suivent aussi. */
function tourne(s: Site, p: Pose): Site {
  const m = matrice(p);
  return {
    ...repere(s, p),
    pose: (o, x, y, z, rx = 0) => {
      const g = new THREE.Group();
      g.applyMatrix4(m);
      o.position.set(x, y, z);
      o.rotation.x = rx;
      g.add(o);
      s.pose(g, g.position.x, g.position.y, g.position.z, g.rotation.x);
    },
  };
}

/** Carrelage en damier de la salle d'eau. */
const carreaux = () => toile(256, 256, (c) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    c.fillStyle = (i + j) % 2 ? '#8fc4cc' : '#f4f1e4';
    c.fillRect(i * 64, j * 64, 64, 64);
  }
  c.fillStyle = 'rgba(70,95,105,.28)';
  for (let i = 0; i < 4; i++) {
    c.fillRect(i * 64, 0, 3, 256);
    c.fillRect(0, i * 64, 256, 3);
  }
}, 2.2, 1);

export function creerCabineLazare(): Lieu {
  const creme = ['#f1e4c8', '#ecdec0', '#f5ead2', '#e8d9b9'];
  const pont = planches(PROF / 3, L / 3, ['#b9804f', '#c58d59', '#b07848', '#bf8752'], 21);
  pont.rotation = Math.PI / 2;
  const p = piece(L, PROF, H, {
    mur: planches(L / 3.6, H / 3.6, creme, 4),
    cote: planches(PROF / 3.6, H / 3.6, creme.map((t) => `#${new THREE.Color(t).multiplyScalar(0.88).getHexString()}`), 9),
    sol: pont,
    fond: '#1d2946',
  });
  const ch = chantier();
  const s = site(ch, 0, 0);
  const obstacles: Obstacle[] = [];
  const sieges: Siege[] = [];
  const mur = (x: number, demi: number, z1: number) => obstacles.push({ type: 'boite', x0: x - demi, x1: x + demi, z0: 0, z1 });

  // --- La coque : soubassement marine, membrures, barrots
  boiseries(s, L, PROF, H, 4.75, MARINE);
  for (const x of [-4.7, -2.28, 3.1, 4.9, 7.3]) {
    s.dur.ajoute(forme.boite(0.2, H, 0.24, 0.05, 1), BOIS, { x, y: H / 2, z: 0.1 });
    s.dur.ajoute(forme.boite(0.16, 1.3, 0.16, 0.04, 1), BOIS, { x, y: 4.12, z: 0.44, rx: 0.82 });
  }
  const mer = vueMer();

  // --- Toilettes et salle d'eau
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(L / 2 + CLOISONS[1], 2).rotateX(-Math.PI / 2), courber(new THREE.MeshLambertMaterial({ map: carreaux() })));
  sol.frustumCulled = false;
  sol.receiveShadow = true;
  s.pose(sol, (-L / 2 + CLOISONS[1]) / 2, 0.012, 1);
  s.dur.ajoute(forme.boite(L / 2 + CLOISONS[1], 0.05, 0.09, 0.02, 1), LAITON, { x: (-L / 2 + CLOISONS[1]) / 2, y: 0.02, z: 2.02 });
  CLOISONS.forEach((x, i) => {
    const [h, z1] = i ? [1.5, 1.5] : [2.5, 1.9];
    s.dur.ajoute(forme.boite(0.1, h, z1, 0.03, 1), ['#e9dcc2', '#fffaf0'], { x, y: h / 2, z: z1 / 2 });
    s.dur.ajoute(forme.boite(0.16, 0.1, z1 + 0.06, 0.03, 1), MARINE, { x, y: h, z: z1 / 2 });
    s.dur.ajoute(forme.boite(0.14, 0.95, z1 + 0.02, 0.03, 1), MARINE, { x, y: 0.48, z: z1 / 2 });
    s.dur.ajoute(forme.boite(0.16, h + 0.12, 0.16, 0.04, 1), BOIS, { x, y: h / 2, z: z1 });
    s.dur.ajoute(forme.sphere(0.1, 12), LAITON, { x, y: h + 0.12, z: z1 });
    obstacles.push({ type: 'boite', x0: x - 0.06, x1: x + 0.06, z0: 0, z1: z1 + 0.06 });
  });
  toilettes(tourne(s, { x: X.wc }));
  coinLecture(tourne(s, { x: -7.86, z: 0.5, ry: 0.2 }));
  hublot(s, mer.mat, { x: -L / 2, y: 2.25, z: 1.05, ry: Math.PI / 2 }, 0.3);
  mur(X.wc, 0.38, 1.0);
  // Le papier, sur un cordage
  s.dur.ajoute(forme.cylindre(0.085, 0.085, 0.16, 16), '#fffdf6', { x: -7.72, y: 1.02, z: 0.95, rx: Math.PI / 2 });
  s.dur.ajoute(forme.boite(0.02, 0.24, 0.15, 0.006, 1), '#fffdf6', { x: -7.8, y: 0.92, z: 0.95 });
  // La porte, grande ouverte contre le mur : une goutte y est découpée
  const porte = tourne(s, { x: -L / 2 + 0.12, z: 1.94, ry: 0.2 });
  porte.dur.ajoute(forme.boite(0.07, 2.2, 0.9, 0.03, 1), MARINE, { y: 1.14, z: 0.45 });
  porte.fin.ajoute(forme.boite(0.02, 0.7, 0.62, 0.02, 1), MARINE[1], { x: 0.035, y: 0.58, z: 0.45 });
  porte.ampoule.ajoute(forme.sphere(0.11, 14), '#bfe3ea', { x: 0.035, y: 1.66, z: 0.45, sx: 0.12 });
  porte.ampoule.ajoute(new THREE.ConeGeometry(0.1, 0.2, 14), '#bfe3ea', { x: 0.035, y: 1.8, z: 0.45, sx: 0.12 });
  porte.dur.ajoute(forme.sphere(0.05, 10), LAITON, { x: 0.07, y: 1.1, z: 0.8 });
  obstacles.push({ type: 'boite', x0: -L / 2, x1: -L / 2 + 0.3, z0: 1.9, z1: 2.9 });

  baignoire(tourne(s, { x: X.bain, z: 0.72 }));
  doucheParapluie(tourne(s, { x: -6.94 }));
  mur(X.bain, 0.86, 1.2);
  serviettes(tourne(s, { x: -6.12, y: 1.85, z: 0.14 }));
  lavabo(tourne(s, { x: X.lavabo }));
  mur(X.lavabo, 0.38, 0.6);
  hublot(s, mer.mat, { x: X.lavabo, y: 2.95, z: 0 }, 0.36);
  // Le tapis de bain, en corde
  s.tapis({ x: -6.5, z: 1.72, l: 1, p: 0.5 });
  s.dur.ajoute(forme.boite(1.0, 0.035, 0.5, 0.016, 1), ['#c9ae7c', '#e6d2a4'], { x: -6.5, y: 0.03, z: 1.72 });
  for (const c of [-1, 1]) s.fin.ajoute(forme.boite(0.05, 0.01, 0.44, 0.004, 1), MARINE[1], { x: -6.5 + c * 0.4, y: 0.05, z: 1.72 });

  // --- Le vestiaire
  portemanteau(tourne(s, { x: X.manteaux, y: 2.6 }));
  mur(X.manteaux, 1.1, 0.5);
  bouee(s.dur, { x: X.manteaux, y: 3.65, z: 0.1 }, 0.42);

  // --- Chez Lazare
  couchette(tourne(s, { x: X.lit }));
  mur(X.lit, 1.24, 1.44);
  hublot(s, mer.mat, { x: X.lit, y: 3.0, z: 0 }, 0.44);
  chaussures(tourne(s, { x: -1.7, z: 1.72, ry: 0.06 }));
  obstacles.push({ type: 'rond', x: -1.7, z: 1.7, r: 0.12 });
  // Il tricote en cachette : le fil rouge va jusque chez Joseph
  tricot(tourne(s, { x: 0.0, z: 1.74 }), [
    [0.5, 0.02, 0.28], [0.62, 0.014, 0.44], [0.86, 0.014, 0.4], [0.94, 0.014, 0.2], [1.12, 0.04, 0.12], [1.34, 0.04, 0.24], [1.5, 0.04, 0.08], [1.72, 0.04, -0.02],
  ]);
  obstacles.push({ type: 'rond', x: 0, z: 1.74, r: 0.2 });

  // --- Chez Joseph
  tapisRond(s, X.hamac, 1.75, 1.15, [ROUGE[0], CREME, ROUGE[1], '#c99f52']);
  bibliothequeCarpe(tourne(s, { x: X.hamac }));
  ratelier(tourne(s, { x: X.hamac, y: 1.86 }));
  hublot(s, mer.mat, { x: X.hamac, y: 2.86, z: 0 }, 0.4);
  portraits(tourne(s, { x: X.hamac, y: 3.98, z: 0.03 }), 2.1);
  for (const c of [-1, 1]) {
    const x = X.hamac + c * (HAMAC.l + 0.07);
    s.dur.ajoute(forme.cylindre(0.065, 0.075, H, 14), BOIS_CLAIR, { x, y: H / 2, z: HAMAC.z });
    s.dur.ajoute(forme.cylindre(0.12, 0.14, 0.12, 16), LAITON, { x, y: 0.06, z: HAMAC.z });
    for (let i = 0; i < 4; i++) s.dur.ajoute(forme.tore(0.078, 0.018, 16), '#dcc190', { x, y: HAMAC.y - 0.06 + i * 0.035, z: HAMAC.z, rx: Math.PI / 2 });
  }
  mur(X.hamac, 1.36, 1.5);
  obstacles.push({ type: 'boite', x0: X.hamac - 0.7, x1: X.hamac + 0.7, z0: 0, z1: 1.9 });
  chevet(tourne(s, { x: 3.14, z: 1.72 }));
  obstacles.push({ type: 'boite', x0: 2.84, x1: 3.44, z0: 1.0, z1: 1.98 });
  // Ses lunettes, qu'il ôte pour dormir
  const verres = new THREE.Group();
  const monture = creerLunettesSerpent();
  monture.position.set(0, 0, 0.18);
  verres.add(monture);
  courberObjet(verres);
  verres.scale.setScalar(TAILLE * 0.9);
  verres.rotation.y = 0.35;
  s.pose(verres, 3.2, 0.56, 1.76, 0.1);
  verres.visible = false;

  // Le hamac et celui qui y dort se balancent ensemble
  const toileHamac = { dur: new Lot(), fin: new Lot() };
  hamac(toileHamac, HAMAC.l, HAMAC.creux);
  const bercer = new THREE.Group();
  bercer.add(toileHamac.dur.mesh(materiauLot(), { contour: 0.014 }), toileHamac.fin.mesh(materiauLot(), { ombre: false }));
  s.pose(bercer, X.hamac, HAMAC.y, HAMAC.z);
  const couche: Couchette = { x: X.hamac, y: HAMAC.y - HAMAC.creux, z: HAMAC.z, dir: 0.16, rx: 0, occupee: false };

  // --- L'aquarium, la fierté de la maison
  aquarium(tourne(s, { x: X.aquarium }));
  mur(X.aquarium, 0.78, 0.8);
  const nageurs = [['#f08a3c', '#fff6e2'], ['#f2c14b', '#e2675a'], ['#8a6bc4', '#f2c14b']].map(([ton, raie], i) => {
    const l = new Lot();
    poisson(l, ton, raie);
    const g = l.mesh(materiauLot(), { contour: 0.008, ombre: false });
    g.scale.setScalar([1.25, 1.1, 0.8][i]);
    s.pose(g, X.aquarium, 1.2, AQUARIUM.z);
    return g;
  });
  photoAmis(s, { x: X.aquarium, y: 2.5, z: 0.05 });

  // --- La cuisine
  cuisine(tourne(s, { x: X.cuisine }));
  mur(X.cuisine, 1.16, 0.76);
  etagereCuisine(tourne(s, { x: 5.8, y: 1.86 }));
  hublot(s, mer.mat, { x: 5.8, y: 2.95, z: 0 }, 0.36);
  corvees(s, { x: 6.85, y: 2.2, z: 0.05, rz: -0.02 });
  // Casseroles pendues à une barre : elles se balancent
  s.dur.ajoute(forme.cylindre(0.022, 0.022, 2.1, 8), LAITON, { x: X.cuisine, y: 3.62, z: 0.62, rz: Math.PI / 2 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.cylindre(0.018, 0.018, 1.2, 8), LAITON, { x: X.cuisine + c * 0.95, y: 4.2, z: 0.62 });
  const casseroles = ([[-0.72, 0.17, '#c9744a'], [-0.24, 0.21, '#8a93a6'], [0.28, 0.14, '#c9744a'], [0.72, 0.18, MARINE[1]]] as const).map(([x, r, ton]) => {
    const l = new Lot();
    l.ajoute(forme.tore(0.03, 0.008, 12), LAITON, { y: -0.03 });
    l.ajoute(forme.boite(0.04, 0.34, 0.025, 0.01, 1), '#3b2f33', { y: -0.22 });
    l.ajoute(forme.cylindre(r, r * 0.9, 0.09, 24), ton, { y: -0.38 - r, rx: Math.PI / 2 });
    l.ajoute(forme.cylindre(r * 0.84, r * 0.84, 0.01, 24), '#e6cfc0', { y: -0.38 - r, z: 0.045, rx: Math.PI / 2 });
    const g = l.mesh(materiauLot(), { contour: 0.012 });
    s.pose(g, X.cuisine + x, 3.62, 0.62);
    return g;
  });

  // --- Le poste de barre, face à une grande vitre
  const V = { x: X.barre, y: 2.42, l: 1.5, h: 1.05 };
  const baie = new THREE.Mesh(new THREE.PlaneGeometry(V.l, V.h).translate(0, 0, 0.04), mer.mat);
  baie.frustumCulled = false;
  s.pose(baie, V.x, V.y, 0);
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.12, V.h + 0.24, 0.16, 0.04, 1), BOIS, { x: V.x + c * (V.l / 2 + 0.04), y: V.y, z: 0.07 });
    s.dur.ajoute(forme.boite(V.l + 0.2, 0.12, 0.16, 0.04, 1), BOIS, { x: V.x, y: V.y + c * (V.h / 2 + 0.04), z: 0.07 });
  }
  s.dur.ajoute(forme.boite(0.07, V.h, 0.08, 0.02, 1), BOIS, { x: V.x, y: V.y, z: 0.07 });
  pupitre(tourne(s, { x: X.barre }));
  barreRoue(tourne(s, { x: X.barre, z: 0.92, s: 1.05 }));
  mur(X.barre, 0.95, 1.35);

  // --- La table à cartes et ses rouleaux, contre la proue
  tableCartes(tourne(s, { x: L / 2, z: 3.7, ry: -Math.PI / 2 }));
  obstacles.push({ type: 'boite', x0: L / 2 - 0.95, x1: L / 2, z0: 2.85, z1: 4.55 });
  cartesRoulees(tourne(s, { x: 8.75, z: 5.3 }));
  obstacles.push({ type: 'rond', x: 8.75, z: 5.3, r: 0.26 });

  // --- La table
  const T = { x: 5.3, z: 3.75 };
  tableCarre(tourne(s, { x: T.x, z: T.z }));
  obstacles.push({ type: 'boite', x0: T.x - 0.78, x1: T.x + 0.78, z0: T.z - 0.5, z1: T.z + 0.5 });
  const places = [
    { x: T.x - 1.16, z: T.z, dir: Math.PI / 2, y: 0.38 },
    { x: T.x + 1.16, z: T.z, dir: -Math.PI / 2, y: 0.38 },
  ];
  fauteuilCapitaine(tourne(s, { x: places[0].x, z: T.z, ry: places[0].dir }));
  siegeLove(tourne(s, { x: places[1].x, z: T.z }));
  for (const q of places) {
    sieges.push(q);
    obstacles.push({ type: 'rond', x: q.x, z: q.z, r: 0.3 });
  }
  // La lampe du carré se balance avec la houle
  const lotLampe = new Lot();
  const lotVerre = new Lot();
  lotLampe.ajoute(forme.cylindre(0.012, 0.012, 2.6, 6), LAITON, { y: -1.3 });
  lotLampe.ajoute(forme.cylindre(0.07, 0.36, 0.2, 24), MARINE, { y: -2.68 });
  lotLampe.ajoute(forme.tore(0.36, 0.022, 28), LAITON, { y: -2.78, rx: Math.PI / 2 });
  lotVerre.ajoute(forme.sphere(0.14, 16), ['#ffdf98', '#fff6da'], { y: -2.8 });
  const lampe = new THREE.Group();
  lampe.add(lotLampe.mesh(materiauLot(), { contour: 0.014 }), lotVerre.mesh(courber(new THREE.MeshBasicMaterial({ vertexColors: true })), { ombre: false, recoit: false }));
  s.pose(lampe, T.x, 4.9, T.z);

  // --- Le coin télé : que des films de mer
  const tv = { x: -8.3, z: 4.4, ry: 1.02 };
  const meuble = tourne(s, tv);
  meuble.dur.ajoute(forme.boite(1.5, 0.52, 0.6, 0.05), BOIS, { y: 0.28 });
  meuble.fin.ajoute(forme.boite(1.34, 0.38, 0.1, 0.02, 1), '#3a2a22', { y: 0.29, z: 0.27 });
  rangee(meuble, -0.62, 0.62, 0.1, 0.24, 7, 0.17, ['#2f6f9a', '#4f8fb8', '#2f4778', '#6fb7d6', '#3f9abd']);
  tele(meuble, 0.55);
  const film = filmTempete(0.76, 0.6);
  film.mesh.frustumCulled = false;
  const poste = new THREE.Group();
  film.mesh.position.set(-0.1, 1.03, 0.376);
  poste.add(film.mesh);
  poste.rotation.y = tv.ry;
  s.pose(poste, tv.x, 0, tv.z);
  obstacles.push({ type: 'rond', x: tv.x, z: tv.z, r: 0.72 });
  tapisRond(s, -6.75, 4.7, 1.2, ['#26365c', CREME, '#3f5c96', '#8fc4cc']);
  const c = { x: -5.75, z: 4.8, dir: -Math.PI / 2 };
  fauteuil(s, c.x, c.z, c.dir, 2, ['#2b3f6c', '#4a669f'], obstacles, sieges);
  patchwork(tourne(s, { x: c.x, z: c.z - 0.43, ry: c.dir }), ['#f3dcae', '#4aa79c', '#d9483f', '#4f8fb8', '#f2c14b', '#fff6e2'], CREME);
  lampadaire(s, -8.5, 5.95);
  obstacles.push({ type: 'rond', x: -8.5, z: 5.95, r: 0.25 });

  // --- Au milieu, un long tapis de pont, et des bouées : il y en a six ici, et Lazare trouve qu'il en manque
  const R = { x: -0.35, z: 3.55, l: 6.1, p: 1.35 };
  s.tapis(R);
  s.dur.ajoute(forme.boite(R.l, 0.03, R.p, 0.014, 1), CREME, { x: R.x, y: 0.016, z: R.z });
  for (const d of [-1, 1]) for (const [e, h, ton] of [[0.5, 0.2, MARINE[0]], [0.28, 0.06, ROUGE[1]]] as const)
    s.fin.ajoute(forme.boite(R.l - 0.06, 0.01, h, 0.004, 1), ton, { x: R.x, y: 0.034, z: R.z + d * e });
  for (const d of [-1, 1]) for (let i = 0; i < 12; i++) s.fin.ajoute(forme.cylindre(0.014, 0.01, 0.15, 5), '#dcc190', { x: R.x + d * (R.l / 2 + 0.06), y: 0.018, z: R.z - 0.6 + i * 0.109, rz: Math.PI / 2, ry: Math.sin(i * 4) * 0.25 });
  for (let i = 0; i < 4; i++) bouee(s.dur, { x: -4.62 + Math.sin(i * 2) * 0.03, y: 0.1 + i * 0.165, z: 5.25 + Math.cos(i * 3) * 0.03, rx: Math.PI / 2, rz: i * 0.5 }, 0.34);
  bouee(s.dur, { x: -4.1, y: 0.4, z: 5.2, ry: Math.PI / 2 - 0.25, rz: 0.3, rx: 0 }, 0.32);
  obstacles.push({ type: 'boite', x0: -5.05, x1: -3.95, z0: 4.85, z1: 5.65 });
  // La pantoufle de Joseph. Il n'en faut qu'une
  const pan = tourne(s, { x: 1.2, y: 0.04, z: 2.2, ry: 0.5 });
  pan.dur.ajoute(forme.sphere(0.13, 16), ROUGE, { y: 0.07, z: 0.06, sx: 0.8, sy: 0.72, sz: 1.3 });
  pan.dur.ajoute(forme.tore(0.088, 0.034, 20), CREME, { y: 0.1, z: -0.07, rx: Math.PI / 2 - 0.25 });
  pan.fin.ajoute(forme.cylindre(0.08, 0.08, 0.01, 18), '#7a2420', { y: 0.105, z: -0.07, rx: -0.25 });
  pan.dur.ajoute(forme.sphere(0.036, 10), CREME, { y: 0.165, z: 0.13 });

  // --- Aux murs, rien que la mer
  affichesMer(s, [
    { n: 0, l: 0.86, x: -L / 2 + 0.05, y: 2.75, z: 4.0, ry: Math.PI / 2 },
    { n: 3, l: 0.86, x: -L / 2 + 0.05, y: 2.75, z: 5.2, ry: Math.PI / 2 },
    { n: 1, l: 0.86, x: L / 2 - 0.05, y: 2.75, z: 4.3, ry: -Math.PI / 2 },
    { n: 2, l: 0.86, x: L / 2 - 0.05, y: 2.75, z: 3.1, ry: -Math.PI / 2 },
  ]);
  paillasson(s, PROF - 0.75);

  const plat = -Math.PI / 2;
  const halo = lueurs(s, [
    { x: T.x, y: 0.66, z: T.z, rx: plat, r: 0.9, ton: '#c98a4a' },
    { x: T.x, y: 0.05, z: T.z, rx: plat, r: 2.1, ton: '#c98a4a' },
    { x: X.aquarium, y: 1.4, z: 0.15, r: 1.35, ton: '#3f9fae' },
    { x: X.aquarium, y: 0.05, z: 1.5, rx: plat, r: 1.3, ton: '#2f8796' },
    { x: 3.05, y: 0.7, z: 1.2, r: 0.7, ton: '#c98a4a' },
    { x: -8.4, y: 2.2, z: 5.5, r: 1.2, ry: Math.PI / 2, ton: '#c98a4a' },
  ], 0.42);

  /** Les lampes se voient mieux le soir. */
  let eclat = 0.42;
  const base = lieu({
    id: 'bateau', p, ch, L, PROF, obstacles, sieges, vitres: [mer.mat], largeur: 6.4, points: [], tamis: 0.9,
    maj: (t) => {
      // Tout ce qui pend suit la même houle
      const h = Math.sin(t * 0.9);
      mer.maj(t);
      lampe.rotation.set(Math.sin(t * 0.72 + 1) * 0.03, 0, h * 0.055);
      casseroles.forEach((g, i) => { g.rotation.z = Math.sin(t * 0.9 - 0.3 - i * 0.14) * 0.075; });
      // On le berce plus doucement quand il dort dedans
      const a = Math.sin(t * 0.8 + 0.6) * (couche.occupee ? 0.045 : 0.028);
      bercer.rotation.x = a;
      couche.rx = a;
      couche.y = HAMAC.y - Math.cos(a) * (HAMAC.creux - 0.03);
      couche.z = HAMAC.z - Math.sin(a) * (HAMAC.creux - 0.03);
      verres.visible = couche.occupee;
      nageurs.forEach((g, i) => {
        const v = t * (0.5 + i * 0.13) + i * 2.1;
        g.position.set(X.aquarium + Math.sin(v) * (0.42 - i * 0.05), AQUARIUM.y + 0.34 + i * 0.16 + Math.sin(v * 1.7) * 0.05, AQUARIUM.z + 0.14 - i * 0.07);
        // Il fait demi-tour au bout, au lieu de se retourner d'un coup
        g.rotation.y = Math.PI / 2 - Math.PI / 2 * Math.tanh(Math.cos(v) * 6);
        g.rotation.z = Math.sin(t * 5 + i) * 0.04;
      });
      film.maj(t);
      halo.opacity = eclat + Math.sin(t * 1.3) * 0.015;
    },
  });
  return {
    ...base,
    ambiance: (m) => {
      base.ambiance(m);
      eclat = m === 'jour' ? 0.42 : m === 'soir' ? 0.55 : 0.72;
    },
    surface: (x, z) => (x < CLOISONS[1] && z < 2 && base.surface(x, z) === 'bois' ? 'pierre' : base.surface(x, z)),
    vie: { etapes: [], amis: false, passants: 0, couchette: couche },
  };
}
