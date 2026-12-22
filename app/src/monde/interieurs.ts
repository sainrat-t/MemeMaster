/** Intérieur du cinéma : le hall et les 5 salles. Repère : mur du fond en z = 0, entrée au sud. */
import * as THREE from 'three';
import { BOIS, BOIS_CLAIR, ampoules, porte, site, topiaire, type Site } from './batiments';
import { Navigateur, type Obstacle, type Terrain } from './chemin';
import { courber } from './courbure';
import { forme } from './lot';
import { libererScene } from './nettoyage';
import { Affiche, EcranSalle, enseigne } from './panneaux';
import { applique, boiseries, chantier, eclairer, finir, guirlande, paillasson, papierPeint, parquet, piece, point, sortie } from './piece';
import { aLaffiche, type Lieu, type PointAction, type Siege } from './types';

type NumSalle = 1 | 2 | 3 | 4 | 5;

/** Une couleur par salle, la même sur la porte, les fauteuils et le rideau (teintes de la façade existante). */
const TEINTES: Record<NumSalle, [fonce: string, clair: string]> = {
  1: ['#a85f3b', '#d18a60'],
  2: ['#456d98', '#6d97c0'],
  3: ['#6b558c', '#9880ba'],
  4: ['#b95e70', '#e08f9d'],
  5: ['#bd8729', '#e8b95a'],
};

// ---------------------------------------------------------------------------
export function creerHall(): Lieu {
  const L = 22;
  const PROF = 9.4;
  const H = 7.6;
  const { scene, soleil } = piece(L, PROF, H, {
    mur: papierPeint('#8c2f3a', '#96363f', '#a94a4c', L / 2.6, H / 2.6),
    cote: papierPeint('#7d2933', '#873039', '#97414a', PROF / 2.6, H / 2.6),
    sol: parquet(L / 5, PROF / 5, ['#c48d5a', '#bb8350', '#cd9864', '#b87e4c']),
    fond: '#3a241c',
  });
  const ch = chantier();
  const s = site(ch, 0, 0);
  boiseries(s, L, PROF, H, 5.0, ['#6b4229', '#8a5a38']);
  guirlande(s, L - 0.6, 6.3, 0.5);

  // Tapis
  s.fin.ajoute(forme.boite(2.0, 0.03, PROF - 1.2, 0.01, 1), '#b63c41', { y: 0.015, z: PROF / 2 + 0.5 });
  s.fin.ajoute(forme.boite(18.6, 0.03, 1.5, 0.01, 1), '#b63c41', { y: 0.013, z: 1.65 });
  for (const c of [-1, 1]) {
    s.fin.ajoute(forme.boite(0.08, 0.02, PROF - 3.6, 0.005, 1), '#f0c05c', { x: c * 0.84, y: 0.035, z: 5.5 });
    s.fin.ajoute(forme.boite(18.4, 0.02, 0.07, 0.005, 1), '#f0c05c', { y: 0.032, z: 1.65 + c * 0.62 });
  }
  paillasson(s, PROF - 0.75);

  // Le mur « Prochainement »
  const affiches: Affiche[] = [];
  const xm = -7.35;
  s.dur.ajoute(forme.boite(6.1, 2.5, 0.2, 0.1), ['#5a3522', '#744629'], { x: xm, y: 2.42, z: 0.14 });
  s.dur.ajoute(forme.boite(3.5, 0.56, 0.24, 0.12), '#f0b63f', { x: xm, y: 3.86, z: 0.2 });
  s.pose(enseigne('PROCHAINEMENT', 3.2, 0.46, { fond: null, encre: '#5a3114', taille: 0.74 }), xm, 3.86, 0.33);
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 17; i++) for (const y of [1.3, 3.54]) pts.push([xm - 2.9 + (5.8 * i) / 16, y, 0.26]);
  for (let i = 1; i < 6; i++) for (const c of [-1, 1]) pts.push([xm + c * 2.9, 1.3 + (2.24 * i) / 6, 0.26]);
  ampoules(s, pts, 0.055);
  for (let i = 0; i < 5; i++) {
    const x = xm + (i - 2) * 1.12;
    s.dur.ajoute(forme.boite(1.02, 1.5, 0.08, 0.04), '#e4b65b', { x, y: 2.42, z: 0.26 });
    const a = new Affiche(i + 1, 0.9, 1.35);
    s.pose(a.mesh, x, 2.42, 0.31);
    affiches.push(a);
  }

  // Les 5 portes des salles, chacune sous l'affiche du film qui passe
  const enSalle: Affiche[] = [];
  const points: PointAction[] = [point('mur', xm, 1.45, 3.0, 4.2, 2.2)];
  const xPorte = (n: number) => -2.75 + (n - 1) * 1.78;
  for (let n = 1 as NumSalle; n <= 5; n = (n + 1) as NumSalle) {
    const x = xPorte(n);
    const d: Site = { ...s, dur: s.dur.repere({ x }), fin: s.fin.repere({ x }), vitre: s.vitre.repere({ x }) };
    porte(d, 0.04, 1.06, 1.95, { ton: TEINTES[n], cadre: BOIS, hublot: true });
    s.dur.ajoute(forme.boite(0.94, 1.34, 0.1, 0.05), '#e4b65b', { x, y: 3.36, z: 0.1 });
    const a = new Affiche(n, 0.82, 1.2);
    s.pose(a.mesh, x, 3.36, 0.16);
    enSalle.push(a);
    s.dur.ajoute(forme.cylindre(0.24, 0.24, 0.08, 24), '#fff6e2', { x, y: 2.47, z: 0.24, rx: Math.PI / 2 });
    s.pose(enseigne(String(n), 0.34, 0.34, { fond: null, encre: TEINTES[n][0], taille: 0.95 }), x, 2.47, 0.29);
    points.push(point(`porte-${n}`, x, 1.35, 0.62, 4.1, 0.86));
  }

  // La grande salle
  const xg = 6.75;
  s.dur.ajoute(forme.boite(2.5, 0.5, 0.22, 0.12), '#f0b63f', { x: xg, y: 3.36, z: 0.2 });
  s.pose(enseigne('GRANDE SALLE', 2.2, 0.4, { fond: null, encre: '#5a3114', taille: 0.76 }), xg, 3.36, 0.325);
  const g: Site = { ...s, dur: s.dur.repere({ x: xg }), fin: s.fin.repere({ x: xg }), vitre: s.vitre.repere({ x: xg }) };
  porte(g, 0.04, 1.7, 2.35, { ton: ['#7c2029', '#a2333a'], cadre: BOIS_CLAIR, double: true, hublot: true });
  points.push(point('grande-salle', xg, 1.45, 1.2, 3.8, 1.05));

  // Le tableau du Box Office
  const xb = 9.35;
  s.dur.ajoute(forme.boite(2.1, 2.3, 0.14, 0.08), BOIS_CLAIR, { x: xb, y: 2.4, z: 0.1 });
  s.fin.ajoute(forme.boite(1.86, 2.06, 0.06, 0.04), '#3c2f52', { x: xb, y: 2.4, z: 0.17 });
  s.pose(enseigne('BOX OFFICE', 1.66, 0.34, { fond: '#b77dee', encre: '#ffffff', rayon: 0.35, taille: 0.74 }), xb, 3.16, 0.215);
  const barres: [number, string][] = [[0.62, '#c9ced8'], [0.92, '#f5c558'], [0.42, '#d99a66']];
  barres.forEach(([h, c], i) => s.fin.ajoute(forme.boite(0.4, h, 0.08, 0.05), c, { x: xb + (i - 1) * 0.48, y: 1.5 + h / 2, z: 0.22 }));
  s.fin.ajoute(forme.sphere(0.16, 12), '#f5c558', { x: xb, y: 2.62, z: 0.24, sz: 0.5 });
  points.push(point('boxoffice', xb, 1.4, 1.1, 3.7, 1.0));

  for (const x of [-10.65, -3.98, 5.32, 8.12]) applique(s, x, 2.7);

  // Confiserie, côté ouest
  const obstacles: Obstacle[] = [];
  const k = { x: -8.6, z: 5.9 };
  s.dur.ajoute(forme.boite(3.4, 0.94, 0.9, 0.12), ['#8a3a3f', '#b0484c'], { x: k.x, y: 0.47, z: k.z });
  s.dur.ajoute(forme.boite(3.6, 0.12, 1.08, 0.05), '#fff0d2', { x: k.x, y: 1.0, z: k.z });
  for (let i = 0; i < 6; i++) s.fin.ajoute(forme.boite(0.26, 0.7, 0.04, 0.03), i % 2 ? '#f6d9b8' : '#fff6e2', { x: k.x - 1.4 + i * 0.56, y: 0.47, z: k.z + 0.46 });
  s.dur.ajoute(forme.boite(0.84, 0.18, 0.62, 0.06), '#d2433f', { x: k.x - 0.95, y: 1.15, z: k.z });
  s.vitre.ajoute(forme.boite(0.74, 0.56, 0.52, 0.05), '#fff7e0', { x: k.x - 0.95, y: 1.5, z: k.z });
  s.dur.ajoute(forme.boite(0.9, 0.2, 0.66, 0.08), '#d2433f', { x: k.x - 0.95, y: 1.86, z: k.z });
  for (let i = 0; i < 16; i++) s.fin.ajoute(forme.sphere(0.075, 7), i % 3 ? '#fff3c4' : '#ffe08a', { x: k.x - 1.22 + (i % 6) * 0.11, y: 1.27 + Math.floor(i / 6) * 0.08, z: k.z + 0.27 });
  for (let i = 0; i < 3; i++) {
    s.dur.ajoute(forme.cylindre(0.13, 0.09, 0.28, 14), ['#e0544e', '#fff6e2'], { x: k.x + 0.1 + i * 0.36, y: 1.2, z: k.z });
    for (let j = 0; j < 4; j++) s.fin.ajoute(forme.sphere(0.06, 7), '#fff0b8', { x: k.x + 0.05 + i * 0.36 + (j % 2) * 0.09, y: 1.36, z: k.z - 0.04 + Math.floor(j / 2) * 0.09 });
  }
  obstacles.push({ type: 'boite', x0: k.x - 1.8, x1: k.x + 1.8, z0: k.z - 0.55, z1: k.z + 0.55 });

  // Banquette et plantes
  const sieges: Siege[] = [];
  const b = { x: 7.6, z: 5.8 };
  s.dur.ajoute(forme.boite(3.0, 0.3, 0.8, 0.13), ['#2f6f68', '#459488'], { x: b.x, y: 0.2, z: b.z });
  s.dur.ajoute(forme.boite(3.1, 0.62, 0.26, 0.12), ['#2f6f68', '#4fa396'], { x: b.x, y: 0.46, z: b.z - 0.42 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.26, 0.46, 0.84, 0.12), '#459488', { x: b.x + c * 1.5, y: 0.32, z: b.z });
  for (const d of [-0.9, 0, 0.9]) sieges.push({ x: b.x + d, z: b.z + 0.04, dir: 0 });
  obstacles.push({ type: 'boite', x0: b.x - 1.6, x1: b.x + 1.6, z0: b.z - 0.55, z1: b.z + 0.4 });
  for (const [x, z] of [[-10.2, 0.8], [10.35, 7.6], [-10.2, 7.7], [10.3, 5.0]] as const) {
    const t = site(ch, x, z);
    topiaire(t, 0, 0);
    obstacles.push({ type: 'rond', x, z, r: 0.3 });
  }
  // Poteaux à cordon de part et d'autre de l'allée
  for (const c of [-1, 1]) {
    for (const z of [4.0, 5.7]) {
      s.dur.ajoute(forme.cylindre(0.045, 0.045, 0.8, 10), '#e4b65b', { x: c * 1.35, y: 0.42, z });
      s.dur.ajoute(forme.cylindre(0.15, 0.18, 0.07, 16), '#c99a3e', { x: c * 1.35, y: 0.04, z });
      s.dur.ajoute(forme.sphere(0.08, 12), '#f5d180', { x: c * 1.35, y: 0.86, z });
    }
    s.dur.ajoute(forme.tore(0.86, 0.045, 18, Math.PI * 0.72), '#c3423f', { x: c * 1.35, y: 1.12, z: 4.85, ry: Math.PI / 2, rz: 0, rx: 0, sy: -0.62 });
    obstacles.push({ type: 'boite', x0: c * 1.35 - 0.1, x1: c * 1.35 + 0.1, z0: 3.9, z1: 5.8 });
  }

  finir(scene, ch);
  const terrain: Terrain = { x0: -L / 2 + 0.1, x1: L / 2 - 0.1, z0: 0.35, z1: PROF, obstacles };
  points.push(sortie(PROF - 0.75));
  return {
    id: 'hall',
    scene,
    terrain,
    nav: new Navigateur(terrain),
    points,
    sieges,
    sol: () => 0,
    courbure: 0,
    cadre: { largeur: 5.9, plongee: 0.5, dy: 1.5, dz: -0.5, xMax: 8.2, zMin: 3.3, zMax: 5.2 },
    depart: { x: 0, z: PROF - 1.9, dir: Math.PI },
    vie: {
      amis: false,
      passants: 3,
      etapes: [
        ...sieges.map((q) => ({ genre: 'siege' as const, ...q })),
        ...[-8.6, -6.1, -1, 4.4, 9.3].map((x) => ({ genre: 'regard' as const, x, z: 1.7, dir: Math.PI, humeur: 'film' as const })),
        { genre: 'regard', x: -8.4, z: 7.0, dir: Math.PI, humeur: 'popcorn' },
        { genre: 'regard', x: 4.6, z: 4.4, dir: 0.4 },
      ],
    },
    ambiance: () => {},
    maj: (_dt, _t, j) => eclairer(soleil, j),
    affiches: (enCours, prochaines) => {
      const passe = enCours.some((f) => f.titre) ? enCours : prochaines;
      affiches.forEach((a, i) => a.montrer(prochaines[i]?.titre ?? null, prochaines[i]?.url ?? null));
      enSalle.forEach((a, i) => a.montrer(passe[i]?.titre ?? null, passe[i]?.url ?? null));
    },
    detruire: () => {
      [...affiches, ...enSalle].forEach((a) => a.detruire());
      libererScene(scene);
    },
  };
}

// ---------------------------------------------------------------------------
export function creerSalle(n: NumSalle): Lieu {
  const L = 9.4;
  const PROF = 11;
  const H = 8;
  const [fonce, clair] = TEINTES[n];
  const nuance = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
  const { scene, soleil, hemi } = piece(L, PROF, H, {
    mur: papierPeint(nuance(fonce, 0.42), nuance(fonce, 0.47), nuance(fonce, 0.6), L / 2.6, H / 2.6),
    cote: papierPeint(nuance(fonce, 0.36), nuance(fonce, 0.41), nuance(fonce, 0.52), PROF / 2.6, H / 2.6),
    sol: parquet(L / 5, PROF / 5, ['#8d6242', '#855b3c', '#95694a', '#80563a']),
    fond: '#1f1520',
  });
  hemi.intensity = 1.7;
  soleil.intensity = 1.25;
  const ch = chantier();
  const s = site(ch, 0, 0);
  boiseries(s, L, PROF, H, 5.7, ['#4d2f20', '#684330']);
  guirlande(s, L - 0.6, 6.9, 0.6);

  // Scène, écran, rideaux
  s.dur.ajoute(forme.boite(7.6, 0.34, 1.2, 0.08), BOIS_CLAIR, { y: 0.17, z: 0.6 });
  s.dur.ajoute(forme.boite(6.5, 3.5, 0.14, 0.08), '#2a1c1a', { y: 3.05, z: 0.14 });
  const ecran = new EcranSalle(n, 6.1, 3.12);
  s.pose(ecran.mesh, 0, 3.05, 0.23);
  // Efface les pixels au lieu de les peindre : la vidéo est derrière
  const trou = new THREE.Mesh(ecran.mesh.geometry, courber(new THREE.MeshBasicMaterial({ color: '#000000', opacity: 0, blending: THREE.NoBlending })));
  trou.frustumCulled = false;
  trou.visible = false;
  s.pose(trou, 0, 3.05, 0.24);
  for (const c of [-1, 1])
    for (let i = 0; i < 5; i++)
      s.dur.ajoute(forme.cylindre(0.2, 0.25, 4.6, 12), i % 2 ? [fonce, clair] : [nuance(fonce, 0.82), fonce], { x: c * (3.12 + i * 0.3), y: 2.6, z: 0.42 + (i % 2) * 0.08 });
  for (let i = 0; i < 13; i++)
    s.dur.ajoute(forme.sphere(0.42, 14), i % 2 ? clair : fonce, { x: -4.2 + i * 0.7, y: 5.02, z: 0.5, sy: 0.95, sz: 0.5 });
  s.dur.ajoute(forme.boite(L - 0.4, 0.34, 0.5, 0.1), '#e4b65b', { y: 5.32, z: 0.42 });
  const rampe: [number, number, number][] = [];
  for (let i = 0; i < 15; i++) rampe.push([-3.5 + i * 0.5, 0.4, 1.12]);
  ampoules(s, rampe, 0.06);

  // Allée et fauteuils
  s.fin.ajoute(forme.boite(1.5, 0.03, PROF - 1.6, 0.01, 1), fonce, { y: 0.015, z: PROF / 2 + 0.7 });
  const obstacles: Obstacle[] = [{ type: 'boite', x0: -4.7, x1: 4.7, z0: 0, z1: 1.25 }];
  const sieges: Siege[] = [];
  for (let r = 0; r < 4; r++) {
    // Rangs calés sur la grille des chemins : on circule entre eux pour s'asseoir par devant
    const z = 3.6 + r * 1.5;
    for (const c of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = c * (1.45 + i * 0.98);
        s.dur.ajoute(forme.boite(0.78, 0.2, 0.62, 0.09), [fonce, clair], { x, y: 0.22, z });
        s.dur.ajoute(forme.boite(0.8, 0.74, 0.2, 0.1), [fonce, clair], { x, y: 0.56, z: z + 0.36, rx: 0.12 });
        s.fin.ajoute(forme.boite(0.6, 0.12, 0.5, 0.04), '#3a2620', { x, y: 0.07, z });
        sieges.push({ x, z: z + 0.02, dir: Math.PI });
      }
      for (let i = 0; i < 4; i++) s.dur.ajoute(forme.boite(0.12, 0.44, 0.6, 0.05), '#5a3a2a', { x: c * (0.96 + i * 0.98), y: 0.26, z: z + 0.04 });
      const a = c * 0.9;
      const b = c * 3.98;
      obstacles.push({ type: 'boite', x0: Math.min(a, b), x1: Math.max(a, b), z0: z - 0.26, z1: z + 0.48 });
    }
  }
  paillasson(s, PROF - 0.65);

  // Faisceau du projecteur
  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.Float32BufferAttribute([0, 5.4, 9.5, -3.05, 4.6, 0.3, 3.05, 4.6, 0.3, 0, 5.4, 9.5, 3.05, 1.5, 0.3, -3.05, 1.5, 0.3], 3));
  const faisceau = new THREE.Mesh(f, courber(new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })));
  faisceau.frustumCulled = false;
  scene.add(faisceau);

  finir(scene, ch);
  const terrain: Terrain = { x0: -L / 2 + 0.1, x1: L / 2 - 0.1, z0: 0, z1: PROF, obstacles };
  let film = false;
  return {
    id: `salle-${n}`,
    scene,
    terrain,
    nav: new Navigateur(terrain),
    points: [
      { ...point(`ecran-${n}`, 0, 2.15, 3.3, 5, 1.15), boite: new THREE.Box3(new THREE.Vector3(-3.3, 0, -0.5), new THREE.Vector3(3.3, 5, 1.2)) },
      sortie(PROF - 0.65),
    ],
    sieges,
    projection: { trou, l: 6.1, h: 3.12 },
    sol: () => 0,
    courbure: 0,
    cadre: { largeur: 6.6, plongee: 0.48, dy: 1.7, dz: -0.8, xMax: 1.3, zMin: 4.4, zMax: 6.2 },
    depart: { x: 0, z: PROF - 1.8, dir: Math.PI },
    vie: { amis: false, passants: 2, etapes: sieges.map((q) => ({ genre: 'siege' as const, ...q })) },
    ambiance: () => {},
    maj: (_dt, t, j) => {
      eclairer(soleil, j);
      faisceau.visible = film;
      (faisceau.material as THREE.MeshBasicMaterial).opacity = 0.045 + Math.sin(t * 9) * 0.006;
    },
    affiches: (enCours, prochaines) => {
      const x = aLaffiche(enCours, prochaines)[n - 1];
      film = Boolean(x?.titre);
      ecran.montrer(x?.titre ?? null, x?.url ?? null);
    },
    detruire: () => libererScene(scene),
  };
}
