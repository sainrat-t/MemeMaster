/** Le village : plan, bâtiments, plantations, lumières du jour, du soir et de la nuit. */
import * as THREE from 'three';
import type { MomentDuJour } from '../domain/semaine';
import { banc, cineclub, cloture, fontaine, guichet, maison, poste, reverbere, site, videoclub, type Chantier } from './batiments';
import { CINEMA, facadeCinema, type Cinema } from './cinemas';
import { creerManche, depotToit, MAT } from './depotToit';
import { Champ } from './champ';
import { Navigateur, type Obstacle, type Terrain } from './chemin';
import { COULEUR_BRUME, creerCiel } from './ciel';
import { courber } from './courbure';
import { Lot, hasard, materiauLot } from './lot';
import { RAYON, coquillages, planter, semer, type Coquillage, type Plant } from './nature';
import { creerFaune } from './faune';
import { libererScene } from './nettoyage';
import { installerPort } from './port';
import { JOSEPH, LAZARE, PONTON, QUAI } from './portPlan';
import { DEVANTURE, devantureClub } from './repaire';
import { surfaceVillage } from './surfaces';
import {
  HAUT_FALAISE, LIMITES, PONTS, axeRiviere, bordMer, construirePont, creerCascade, creerEau, creerFalaises, creerSol,
  dansCanalPlateau, dansLeau, hauteurPlateau, relief, sol, uniformsEau, type Tracés,
} from './terrain';
import type { Humeur } from './humeurs';
import type { Etape, Lieu, PointAction, Vie } from './types';

const P = {
  cinema: { x: 0, z: -6.4 },
  guichet: { x: 6.1, z: -5.0 },
  videoclub: { x: 12.4, z: -5.4 },
  cineclub: { x: -12.6, z: -5.0 },
  poste: { x: 11.4, z: 9.0 },
  maison: { x: -12.6, z: 8.2 },
};
/** Boby tient le trottoir devant le guichet. */
export const BOBY = { x: 4.35, z: -4.35 };
const FONTAINE = { x: 0, z: 0.4 };
/** Côté des quartiers de mobilier. Plus petits, ils multiplieraient les appels de dessin. */
const QUARTIER = 10;

const TRACES: Tracés = {
  places: [
    { x: 0, z: 0.2, rx: 4.5, rz: 4.3 },
    { x: 0, z: -4.6, rx: 2.3, rz: 2.2 },
  ],
  chemins: [
    { larg: 1.7, pts: [[3.5, -1.6], [7, -3.0], [10.5, -3.8], [14.2, -4.0]] },
    { larg: 1.5, pts: [[6.1, -4.4], [6.1, -2.7]] },
    { larg: 1.6, pts: [[-3.4, -1.4], [-6.5, -2.2], [-9.5, -2.6], [-12.6, -3.8]] },
    { larg: 1.6, pts: [[-12.4, -3.0], [-11.2, 1.5], [-10.4, 6], [-11.4, 9.6]] },
    { larg: 1.6, pts: [[-12.6, 9.6], [-9.5, 9.7], [-6.2, 9.4], [-2.4, 9.3], [0.8, 9]] },
    { larg: 1.7, pts: [[0, 3.6], [0.3, 6.5], [0.9, 9.4], [0.6, 12.6], [1.6, 16], [1.6, 16.6]] },
    { larg: 1.6, pts: [[0.8, 9.2], [4.4, 10.2], [8, 10.4], [11.4, 10.4]] },
  ],
};

const TRACES_SANS_GUICHET: Tracés = {
  places: TRACES.places,
  chemins: TRACES.chemins.filter((_, i) => i !== 1),
};

function distChemin(x: number, z: number, traces: Tracés = TRACES): number {
  let d = Infinity;
  for (const c of traces.chemins)
    for (let i = 1; i < c.pts.length; i++) {
      const [ax, az] = c.pts[i - 1];
      const [bx, bz] = c.pts[i];
      const L2 = (bx - ax) ** 2 + (bz - az) ** 2;
      const u = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2));
      d = Math.min(d, Math.hypot(x - ax - u * (bx - ax), z - az - u * (bz - az)) - c.larg / 2);
    }
  for (const p of traces.places) d = Math.min(d, (Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) - 1) * p.rx);
  return d;
}

const LAMPES: [number, number][] = [
  [-3.5, -4.1], [3.4, -4.1], [-3.9, 3.2], [3.9, 3.2], [9.2, -2.5], [-9.4, -3.9], [-9.4, 8.2], [8.2, 8.9], [2.3, 12.4],
];
const BANCS: [number, number][] = [[-2.9, 2.9], [2.9, 2.9], [3.6, 13.6]];

const PLANTS: Plant[] = [
  // Autour de la place
  { t: 'fleuri', x: 5.7, z: 2.2, s: 1.02 }, { t: 'chene', x: -4.95, z: -8.6, s: 0.9 }, { t: 'chene', x: 8.4, z: -7.6 },
  { t: 'clair', x: 5.3, z: 6.4 }, { t: 'fleuri', x: -3.6, z: 6.6, s: 0.95 }, { t: 'chene', x: 16.6, z: -2.0, s: 1.05 },
  { t: 'clair', x: 8.0, z: 1.8, s: 0.92 }, { t: 'sapin', x: 16.4, z: -8.2, s: 1.1 }, { t: 'sapin', x: 9.0, z: -10.4 },
  { t: 'sapin', x: 6.2, z: -9.8, s: 1.15 }, { t: 'sapin', x: 12.6, z: -11.4, s: 1.05 },
  // Rive ouest
  { t: 'chene', x: -16.6, z: -2.2 }, { t: 'fleuri', x: -8.9, z: 1.9, s: 0.92 }, { t: 'clair', x: -16.2, z: 3.4, s: 1.05 },
  { t: 'sapin', x: -16.8, z: -8.0, s: 1.1 }, { t: 'sapin', x: -9.2, z: -10.6 }, { t: 'sapin', x: -13.4, z: -11.2, s: 1.12 },
  { t: 'chene', x: -16.6, z: 12.2, s: 0.95 }, { t: 'fleuri', x: -8.6, z: 12.6 }, { t: 'clair', x: -13.6, z: 1.2, s: 0.9 },
  // Est et sud
  { t: 'chene', x: 16.4, z: 3.4 }, { t: 'fleuri', x: 15.8, z: 11.0, s: 0.95 }, { t: 'clair', x: 12.4, z: 2.6, s: 0.95 },
  { t: 'chene', x: -2.8, z: 12.2, s: 0.95 }, { t: 'fleuri', x: 7.2, z: 13.0, s: 0.9 },
  { t: 'palmier', x: -10.6, z: 16.4 }, { t: 'palmier', x: 5.4, z: 16.5, s: 1.08 }, { t: 'palmier', x: 13.6, z: 16.1 }, { t: 'palmier', x: -1.6, z: 16.8, s: 0.95 },
  // Buissons
  { t: 'hortensia', x: -4.7, z: 1.9 }, { t: 'hortensia', x: 4.75, z: 0.6 }, { t: 'azalee', x: 4.6, z: -1.0, s: 0.95 },
  { t: 'azalee', x: -15.4, z: -4.6 }, { t: 'azalee', x: -9.8, z: -4.9 }, { t: 'hortensia', x: 9.2, z: -5.0 }, { t: 'hortensia', x: 15.7, z: -5.0 },
  { t: 'azalee', x: 8.55, z: 7.55 }, { t: 'hortensia', x: 14.1, z: 9.4 }, { t: 'hortensia', x: -15.4, z: 8.6 }, { t: 'azalee', x: 2.4, z: 7.0 },
  { t: 'buisson', x: -1.4, z: 7.6 }, { t: 'buisson', x: 7.6, z: 5.0 }, { t: 'buisson', x: -10.4, z: 14.2 }, { t: 'buisson', x: 3.4, z: 11.4 },
  { t: 'rocher', x: -4.6, z: 14.6 }, { t: 'rocher', x: 9.4, z: 16.9, s: 1.15 }, { t: 'rocher', x: 15.9, z: 6.6 }, { t: 'rocher', x: -8.6, z: -7.4, s: 0.85 },
];

/** Forêt variée et sous-bois posés sur la falaise, hors d'atteinte. */
function foret(): { plants: Plant[]; arbresFleuris: [number, number, number][] } {
  const r = hasard(77);
  const out: Plant[] = [];
  const arbresFleuris: [number, number, number][] = [];
  const poserArbre = (t: Plant['t'], x: number, z: number, s: number) => {
    const y = hauteurPlateau(z) - 0.04;
    out.push({ t, x, z, y, s });
    if (t === 'fleuri') arbresFleuris.push([x, y, z]);
  };

  // Bosquets composés sur toute la crête nord : 7 essences variées (bouleau, érable, cyprès, sapin, chêne, clair, fleuri)
  const palette: Plant['t'][] = ['chene', 'bouleau', 'sapin', 'erable', 'clair', 'cypres', 'bouleau', 'chene', 'sapin', 'erable', 'clair'];
  for (let i = 0; i < 66; i++) {
    const x = -23.5 + (i / 65) * 47 + (r() - 0.5) * 0.85;
    const rang = i % 3;
    const z = -15.45 - rang * 2.15 - r() * 0.85;
    if (dansCanalPlateau(x, z, rang === 0 ? 0.55 : 0.4)) continue;
    let t = palette[(i * 3 + Math.floor(r() * 3)) % palette.length];
    // Quelques cerisiers fleuris disséminés avec parcimonie pour animer la crête
    if (i % 13 === 4 || i % 19 === 11) t = 'fleuri';
    // Cyprès élancés un peu en retrait pour varier la silhouette sans masquer la lisière
    if (t === 'cypres' && rang === 0) t = i % 2 ? 'bouleau' : 'erable';
    const s = (rang === 0 ? 0.82 : 0.94) + r() * 0.34;
    poserArbre(t, x, z, s);
  }

  // Touches choisies autour de la cascade et au-dessus des bâtiments clés pour équilibrer la composition
  const xc = axeRiviere(-13.6);
  const touches: [Plant['t'], number, number, number][] = [
    ['bouleau', xc - 2.65, -15.8, 0.96],
    ['erable', xc - 4.2, -16.7, 1.05],
    ['sapin', xc - 2.25, -19.2, 1.12],
    ['cypres', xc - 3.6, -20.6, 1.15],
    ['fleuri', xc + 2.85, -16.1, 0.98],
    ['bouleau', xc + 4.3, -17.4, 1.04],
    ['sapin', xc - 1.9, -22.2, 1.16],
    ['clair', xc + 2.45, -22.0, 1.12],
    ['cypres', -1.8, -17.8, 1.2],
    ['erable', 5.2, -16.1, 1.02],
    ['bouleau', 7.9, -15.9, 0.95],
    ['fleuri', 10.6, -16.6, 1.02],
    ['cypres', 14.4, -17.6, 1.16],
  ];
  for (const [t, x, z, s] of touches) {
    if (!dansCanalPlateau(x, z, 0.3)) poserArbre(t, x, z, s);
  }

  // Sous-bois en lisière : buissons fleuris, rochers bas et souches à champignons
  const arbustes: Plant['t'][] = ['buisson', 'azalee', 'buisson', 'hortensia'];
  for (let i = 0; i < 24; i++) {
    const x = -21 + (i / 23) * 42 + (r() - 0.5) * 1.1;
    const z = -15.05 - r() * 2.4;
    if (dansCanalPlateau(x, z, 0.45)) continue;
    out.push({ t: arbustes[i % arbustes.length], x, z, y: hauteurPlateau(z) - 0.03, s: 0.72 + r() * 0.34 });
  }
  for (const [x, z, s] of [
    [-14.8, -15.3, 0.75], [-10.2, -15.5, 0.7], [-3.8, -15.4, 0.68], [4.6, -15.3, 0.78], [9.4, -15.6, 0.72], [15.2, -15.4, 0.8],
  ] as const) {
    out.push({ t: 'rocher', x, z, y: hauteurPlateau(z) - 0.06, s });
  }
  for (const [x, z, s] of [
    [-11.9, -15.6, 0.95], [-4.5, -15.8, 0.9], [6.4, -15.5, 0.95], [12.1, -15.7, 0.9],
  ] as const) {
    out.push({ t: 'souche', x, z, y: hauteurPlateau(z) - 0.03, s });
  }

  // Falaises est et ouest
  const bord: Plant['t'][] = ['sapin', 'chene', 'bouleau', 'erable', 'clair', 'cypres'];
  for (const c of [-1, 1])
    for (let i = 0; i < 16; i++)
      out.push({ t: bord[Math.floor(r() * bord.length)], x: c * (21 + r() * 1.6), z: -11 + i * 2.1 + r(), y: HAUT_FALAISE, s: 0.88 + r() * 0.32 });

  return { plants: out, arbresFleuris };
}

const AMBIANCE: Record<
  MomentDuJour,
  { ciel: string; sol: string; hemi: number; astre: string; force: number; pos: [number, number, number]; vitre: string; panneau: string; halo: number; eau: [string, string, string] }
> = {
  jour: { ciel: '#f2f8ff', sol: '#e9dfc4', hemi: 2.35, astre: '#fff2d8', force: 2.15, pos: [-7, 13, 8], vitre: '#ffffff', panneau: '#fbf5ea', halo: 0, eau: ['#84e0da', '#3aaccb', '#f6fffc'] },
  soir: { ciel: '#ffd9c4', sol: '#c79f86', hemi: 1.75, astre: '#ffa560', force: 2.3, pos: [-11, 8, 7], vitre: '#ffdf9a', panneau: '#ffe9cf', halo: 0.55, eau: ['#f0b59f', '#7b7fc0', '#fff0dd'] },
  nuit: { ciel: '#7d95dc', sol: '#4a5688', hemi: 1.95, astre: '#a9bfff', force: 1.1, pos: [6, 13, 8], vitre: '#ffd67c', panneau: '#fff0d0', halo: 1, eau: ['#3f6fae', '#20407f', '#a9c8ee'] },
};

function texHalo(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,214,128,.85)');
  g.addColorStop(0.4, 'rgba(255,190,96,.34)');
  g.addColorStop(1, 'rgba(255,170,70,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}

/** `avecFontaine: false` dégage la place (tutoriel) ; `avecGuichet: false` retire le kiosque à packs (visite d'une autre île). */
export function creerVillage(
  pseudo: string,
  { avecFontaine = true, avecGuichet = true, cinema = CINEMA }: { avecFontaine?: boolean; avecGuichet?: boolean; cinema?: Cinema } = {},
): Lieu & { soleil: THREE.DirectionalLight } {
  const traces = avecGuichet ? TRACES : TRACES_SANS_GUICHET;
  const scene = new THREE.Scene();
  const ciel = creerCiel();
  scene.add(ciel.mesh);
  scene.fog = new THREE.Fog('#c9edf6', 30, 60);

  const hemi = new THREE.HemisphereLight();
  const soleil = new THREE.DirectionalLight();
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -11, right: 11, top: 15, bottom: -11, near: 1, far: 46 });
  soleil.shadow.bias = -0.0006;
  soleil.shadow.normalBias = 0.035;
  soleil.shadow.radius = 3.5;
  scene.add(hemi, soleil, soleil.target);

  scene.add(creerSol(traces), creerEau(), creerFalaises(), creerCascade());

  const champ = new Champ();

  // Un chantier par bâtiment : ceux qui sont hors champ ne sont pas dessinés
  const mur = materiauLot();
  const vitreMat = courber(new THREE.MeshBasicMaterial({ vertexColors: true }), { trou: true });
  const ampouleMat = courber(new THREE.MeshBasicMaterial({ vertexColors: true }), { trou: true });
  const zones: { g: THREE.Group; x: number; z: number; demi: number; prof: number }[] = [];
  const libres: THREE.Group[] = [];
  const monter = <T,>(f: (ch: Chantier) => T): { g: THREE.Group; res: T } => {
    const ch: Chantier = { dur: new Lot(), fin: new Lot(), vitre: new Lot(), ampoule: new Lot(), libre: new THREE.Group(), tapis: [] };
    const res = f(ch);
    const g = new THREE.Group();
    if (!ch.dur.vide) g.add(ch.dur.mesh(mur, { contour: 0.022 }));
    if (!ch.fin.vide) g.add(ch.fin.mesh(mur, { ombre: false }));
    if (!ch.vitre.vide) g.add(ch.vitre.mesh(vitreMat, { ombre: false, recoit: false }));
    if (!ch.ampoule.vide) g.add(ch.ampoule.mesh(ampouleMat, { ombre: false, recoit: false }));
    g.add(ch.libre);
    libres.push(ch.libre);
    scene.add(g);
    return { g, res };
  };
  const batir = <T,>(x: number, z: number, demi: number, prof: number, f: (ch: Chantier) => T): T => {
    const { g, res } = monter(f);
    zones.push({ g, x, z, demi, prof });
    return res;
  };
  const { affiches, obstacles: parvis, toit } = batir(P.cinema.x, P.cinema.z, 4.4, 5, (ch) => facadeCinema(ch, P.cinema.x, P.cinema.z, cinema));
  if (avecGuichet) batir(P.guichet.x, P.guichet.z, 1.4, 2, (ch) => guichet(ch, P.guichet.x, P.guichet.z));
  batir(P.videoclub.x, P.videoclub.z, 3.1, 4, (ch) => videoclub(ch, P.videoclub.x, P.videoclub.z));
  const afficheClub = batir(P.cineclub.x, P.cineclub.z, 3, 4, (ch) => {
    cineclub(ch, P.cineclub.x, P.cineclub.z);
    return devantureClub(site(ch, P.cineclub.x, P.cineclub.z));
  });
  batir(P.poste.x, P.poste.z, 3, 3.6, (ch) => {
    poste(ch, P.poste.x, P.poste.z);
    depotToit(site(ch, P.poste.x, P.poste.z));
  });
  const manche = creerManche();
  manche.groupe.position.set(P.poste.x + MAT.x, MAT.y, P.poste.z + MAT.z);
  scene.add(manche.groupe);
  champ.suivre(manche.groupe, manche.groupe.position, 1.5);
  const { renommer: renommerMaison } = batir(P.maison.x, P.maison.z, 3, 4, (ch) => maison(ch, P.maison.x, P.maison.z, pseudo));

  // Le mobilier, regroupé par quartier : un quartier hors champ n'est pas dessiné
  const quartiers = new Map<string, ((ch: Chantier) => void)[]>();
  const meubler = (x: number, z: number, f: (ch: Chantier) => void) => {
    const cle = `${Math.round(x / QUARTIER)}|${Math.round(z / QUARTIER)}`;
    quartiers.set(cle, [...(quartiers.get(cle) ?? []), f]);
  };
  if (avecFontaine) meubler(FONTAINE.x, FONTAINE.z, (ch) => fontaine(ch, FONTAINE.x, FONTAINE.z));
  for (const p of PONTS) meubler(p.x, p.z, (ch) => construirePont(ch.dur, p));
  for (const [x, z] of LAMPES) meubler(x, z, (ch) => reverbere(ch, x, z));
  for (const [x, z] of BANCS) meubler(x, z, (ch) => banc(ch, x, z));
  meubler(-15.6, 10.2, (ch) => cloture(ch, -17.2, -14.0, 10.2));
  meubler(15.5, 11.9, (ch) => cloture(ch, 13.8, 17.2, 11.9));
  // Halos au sol, remplis plus bas
  const lueurs: [number, number, number, number, number][] = [];
  const port = installerPort({
    scene, champ, meubler,
    monter: (f) => monter(f).g,
    halo: (x, z, l, p = l, y = 0.05) => lueurs.push([x, z, l, p, y]),
  });
  for (const l of quartiers.values()) champ.suivreFixe(monter((ch) => l.forEach((f) => f(ch))).g);
  port.ondes();

  // Filets d'eau de la fontaine
  const jets = new THREE.Group();
  const jetMat = courber(new THREE.MeshBasicMaterial({ color: '#d9f8f6', transparent: true, opacity: 0.85 }), { trou: true });
  const jetGeo = new THREE.TorusGeometry(0.5, 0.035, 6, 12, Math.PI / 2);
  jetGeo.scale(0.62, 1.75, 1);
  for (let i = 0; i < 9; i++) {
    const j = new THREE.Mesh(jetGeo, jetMat);
    const a = (i / 9) * Math.PI * 2;
    j.position.set(Math.cos(a) * 0.68, 0.46, Math.sin(a) * 0.68);
    j.rotation.y = -a;
    j.frustumCulled = false;
    jets.add(j);
  }
  jets.position.set(FONTAINE.x, 0, FONTAINE.z);
  scene.add(jets);
  if (avecFontaine) champ.suivre(jets, jets.position, 1.6, 0.8);
  else jets.visible = false;

  // Halos au pied des réverbères et devant les façades éclairées
  const haloMat = courber(new THREE.MeshBasicMaterial({ map: texHalo(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const halos = new THREE.Group();
  const halo = (x: number, z: number, l: number, p = l, y = 0.05) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, p, 4, 8), haloMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.frustumCulled = false;
    m.renderOrder = 2;
    halos.add(m);
    champ.suivre(m, m.position, Math.hypot(l, p) / 2);
  };
  for (const [x, z] of LAMPES) halo(x, z, 4.6);
  halo(P.cinema.x, P.cinema.z + 1.4, 11, 6.5);
  for (const b of [P.videoclub, P.cineclub, P.poste, P.maison, ...(avecGuichet ? [P.guichet] : [])]) halo(b.x, b.z + 0.8, 5.6, 3.6);
  // Le plateau du stand de packs, éclairé sous l'auvent
  if (avecGuichet) halo(P.guichet.x, P.guichet.z - 0.62, 2.3, 1.6, 1.2);
  for (const l of lueurs) halo(...l);
  scene.add(halos);

  const bois = foret();
  scene.add(planter(PLANTS, champ), planter(bois.plants, champ, false));

  // Fleurs en massifs, brins d'herbe, tous hors des chemins et de l'eau
  const r = hasard(2026);
  const batimentsPresents = Object.entries(P).filter(([k]) => avecGuichet || k !== 'guichet').map(([, b]) => b);
  const libre = (x: number, z: number, m: number) =>
    distChemin(x, z, traces) > m && !dansLeau(x, z) && z < 14.4 && z > -12.6 && Math.abs(x) < 18 &&
    batimentsPresents.every((b) => !(Math.abs(x - b.x) < 3.4 && z < b.z + 0.35 && z > b.z - 4.4)) &&
    !(Math.abs(x) < 4.6 && z < -5.6 && z > -11.4);
  const fleurs: { x: number; y?: number; z: number; c: string }[] = [];
  const teintes = ['#ff8a80', '#fff7ea', '#ffd257', '#c9a4f2', '#ff9fc0', '#ff9d4d'];
  for (let i = 0; i < 420 && fleurs.length < 250; i++) {
    const cx = -17 + r() * 34;
    const cz = -12 + r() * 26;
    if (!libre(cx, cz, 0.35) || distChemin(cx, cz, traces) > 3) continue;
    const c = teintes[Math.floor(r() * teintes.length)];
    const n = 3 + Math.floor(r() * 5);
    for (let k = 0; k < n; k++) {
      const x = cx + (r() - 0.5) * 1.3;
      const z = cz + (r() - 0.5) * 0.9;
      if (libre(x, z, 0.22)) fleurs.push({ x, z, c });
    }
  }
  const fleursVillage = fleurs.map((f) => [f.x, f.z] as const);

  // Petits massifs de fleurs sauvages et brins d'herbe sur la lisière de la falaise nord
  const fleursFalaise: [number, number, number][] = [];
  for (let i = 0; i < 26 && fleursFalaise.length < 72; i++) {
    const cx = -19 + r() * 38;
    const cz = -15.05 - r() * 3.0;
    if (dansCanalPlateau(cx, cz, 0.4)) continue;
    const c = teintes[Math.floor(r() * teintes.length)];
    const n = 2 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const x = cx + (r() - 0.5) * 1.2;
      const z = Math.min(-14.9, cz + (r() - 0.5) * 0.8);
      if (dansCanalPlateau(x, z, 0.3)) continue;
      const y = hauteurPlateau(z) - 0.02;
      fleurs.push({ x, y, z, c });
      fleursFalaise.push([x, y, z]);
    }
  }

  const brins: { x: number; y?: number; z: number }[] = [];
  for (let i = 0; i < 1100; i++) {
    const x = -18 + r() * 36;
    const z = -12.6 + r() * 27;
    if (libre(x, z, 0.12)) brins.push({ x, z });
  }
  for (let i = 0; i < 240; i++) {
    const x = -21 + r() * 42;
    const z = -14.85 - r() * 3.8;
    if (!dansCanalPlateau(x, z, 0.25)) brins.push({ x, y: hauteurPlateau(z) - 0.02, z });
  }
  scene.add(semer(fleurs, brins, champ));

  // Coquillages et quelques étoiles de mer éparpillés sur le sable de la plage
  const rc = hasard(904);
  const tonsCoq: Record<Coquillage['t'], [string, string][]> = {
    coquille: [['#e08da6', '#ffdbe7'], ['#e68b70', '#ffd4be'], ['#d9ba8a', '#fff4dc'], ['#b198dc', '#eadeff']],
    conque: [['#d6885e', '#ffd0a8'], ['#d47d8c', '#ffc8d1'], ['#d2bb98', '#fff4e0']],
    palourde: [['#88c2ba', '#d8f7f2'], ['#b09cd6', '#ede3ff'], ['#dfad9a', '#fff0e6']],
    etoile: [['#df6850', '#ff9d7e'], ['#e29d4b', '#ffd580']],
  };
  const typesCoq: Coquillage['t'][] = ['coquille', 'conque', 'palourde', 'coquille', 'palourde', 'conque'];
  const plageLibre = (x: number, z: number) => {
    const bm = bordMer(x);
    if (z < bm - 3.55 || z > bm - 0.55 || dansLeau(x, z) || distChemin(x, z, traces) < 0.35) return false;
    return PLANTS.every((p) => Math.hypot(x - p.x, z - p.z) > RAYON[p.t] * (p.s ?? 1) + 0.5);
  };
  const listeCoq: Coquillage[] = [];
  for (let i = 0; i < 120 && listeCoq.length < 14; i++) {
    const x = -17.2 + rc() * 34.4;
    const bm = bordMer(x);
    const z = bm - 3.45 + rc() * 2.8;
    if (!plageLibre(x, z) || listeCoq.some((q) => Math.hypot(q.x - x, q.z - z) < 1.4)) continue;
    const t: Coquillage['t'] = listeCoq.length % 7 === 3 && z > bm - 1.9 ? 'etoile' : typesCoq[Math.floor(rc() * typesCoq.length)];
    const pal = tonsCoq[t];
    listeCoq.push({
      t,
      x,
      y: relief(x, z),
      z,
      ry: rc() * Math.PI * 2,
      s: 0.88 + rc() * 0.34,
      tons: pal[Math.floor(rc() * pal.length)],
    });
  }
  // Quelques coquillages choisis près de la plage centrale/est pour un joli premier regard
  for (const [t, x, dz, s, palIdx] of [
    ['coquille', 7.3, 2.2, 1.12, 0],
    ['etoile', 6.3, 1.15, 1.05, 0],
    ['conque', 2.6, 1.65, 1.08, 0],
  ] as const) {
    const z = bordMer(x) - dz;
    if (plageLibre(x, z) && !listeCoq.some((q) => Math.hypot(q.x - x, q.z - z) < 1.1)) {
      listeCoq.push({ t, x, y: relief(x, z), z, ry: rc() * Math.PI * 2, s, tons: tonsCoq[t][palIdx] });
    }
  }
  // Rien ne dépasse des planches du ponton
  scene.add(coquillages(listeCoq.filter((q) => !(Math.abs(q.x - PONTON.x) < PONTON.demi + 0.25 && q.z > PONTON.z0 - 0.4))));

  const faune = creerFaune({
    cheminees: [[P.maison.x + 1.25, 5.2, P.maison.z - 2.3]],
    arbres: PLANTS.filter((p) => p.t === 'fleuri').map((p) => [p.x, p.z] as const),
    fleurs: fleursVillage,
    toitCinema: [P.cinema.x, toit, P.cinema.z - 2.2],
    falaise: {
      arbresFleuris: bois.arbresFleuris,
      fleurs: fleursFalaise,
      hauteur: hauteurPlateau,
    },
  });
  scene.add(faune.groupe);
  for (const b of faune.betes) champ.suivre(b.cage, b.ou, b.r);

  // Lucioles le soir et la nuit (dont quelques-unes discrètes sur la crête de la falaise)
  const nb = 32;
  const vol = new Float32Array(nb * 3);
  const volGeo = new THREE.BufferGeometry();
  volGeo.setAttribute('position', new THREE.BufferAttribute(vol, 3));
  const volMat = courber(new THREE.PointsMaterial({ size: 0.15, color: '#fff6c9', transparent: true, map: texHalo(), depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const lucioles = new THREE.Points(volGeo, volMat);
  lucioles.frustumCulled = false;
  scene.add(lucioles);

  // Collisions
  const boite = (x: number, z: number, l: number, prof: number): Obstacle => ({ type: 'boite', x0: x - l / 2, x1: x + l / 2, z0: z - prof, z1: z });
  const obstacles: Obstacle[] = [
    { type: 'boite', x0: -4.3, x1: 4.3, z0: -13.4, z1: P.cinema.z + 0.12 },
    // `P.cinema.x` vaut 0 : seule la profondeur se décale
    ...parvis.map((o): Obstacle => (o.type === 'rond' ? { ...o, z: o.z + P.cinema.z } : { ...o, z0: o.z0 + P.cinema.z, z1: o.z1 + P.cinema.z })),
    ...(avecGuichet ? [boite(P.guichet.x, P.guichet.z + 0.15, 2.5, 1.9), { type: 'rond' as const, x: BOBY.x, z: BOBY.z, r: 0.32 }] : []),
    boite(P.videoclub.x, P.videoclub.z + 0.1, 5.8, 4.1),
    boite(P.cineclub.x, P.cineclub.z + 0.1, 4.8, 4.1),
    ...DEVANTURE.map((d): Obstacle => ({ type: 'rond', x: P.cineclub.x + d.x, z: P.cineclub.z + d.z, r: d.r })),
    boite(P.poste.x, P.poste.z + 0.1, 4.4, 3.6),
    { type: 'rond', x: P.poste.x - 2.6, z: P.poste.z + 0.55, r: 0.3 },
    boite(P.maison.x, P.maison.z + 0.1, 4.6, 3.9),
    { type: 'rond', x: P.maison.x + 1.55, z: P.maison.z + 1.25, r: 0.22 },
    { type: 'rond', x: FONTAINE.x, z: FONTAINE.z, r: 1.6 },
    { type: 'boite', x0: -17.3, x1: -13.9, z0: 10.1, z1: 10.3 }, { type: 'boite', x0: 13.7, x1: 17.3, z0: 11.8, z1: 12.0 },
    ...LAMPES.map(([x, z]): Obstacle => ({ type: 'rond', x, z, r: 0.17 })),
    ...BANCS.map(([x, z]): Obstacle => ({ type: 'boite', x0: x - 0.8, x1: x + 0.8, z0: z - 0.35, z1: z + 0.22 })),
    ...port.obstacles,
    ...PLANTS.map((p): Obstacle => ({ type: 'rond', x: p.x, z: p.z, r: RAYON[p.t] * (p.s ?? 1) })),
  ];
  const coin = (x: number, z: number) => Math.abs(x) > 13.4 && z < -8.4 && Math.hypot(Math.abs(x) - 13.4, z + 8.4) > 4.6;
  const terrain: Terrain = { ...LIMITES, z1: QUAI.z1 + 0.4, obstacles, interdit: (x, z) => dansLeau(x, z) || coin(x, z) };

  const point = (id: PointAction['id'], x: number, z: number, dz: number, yBulle: number, demi: number, haut: number, prof: number, r2 = 1.25): PointAction => ({
    id, x, z: z + dz, r: r2, ancre: [x, yBulle, z + dz],
    boite: new THREE.Box3(new THREE.Vector3(x - demi, 0, z - prof), new THREE.Vector3(x + demi, haut, z + 0.5)),
    regard: Math.PI,
  });
  const vc = point('videoclub', P.videoclub.x + 1.55, P.videoclub.z, 1.15, 1.62, 1.2, 5.6, 3.6);
  vc.boite.min.x = P.videoclub.x - 2.8;
  const points: PointAction[] = [
    point('cinema', 0, P.cinema.z, 0.95, 1.62, 4.2, 6.8, 4, 0.95),
    ...(avecGuichet ? [point('guichet', P.guichet.x, P.guichet.z, 1.0, 1.62, 1.2, 4, 1.8)] : []),
    vc,
    point('cineclub', P.cineclub.x, P.cineclub.z, 1.15, 1.62, 2.3, 4.9, 3.8),
    point('poste', P.poste.x, P.poste.z, 1.15, 1.62, 2.6, 4.2, 3.2),
    point('maison', P.maison.x, P.maison.z, 1.15, 1.62, 2.2, 4.6, 3.6),
    ...port.points,
  ];

  const regard = (x: number, z: number, dir: number, humeur?: Humeur): Etape => ({ genre: 'regard', x, z, dir, humeur });
  const etapes: Etape[] = [
    ...BANCS.flatMap(([x, z]) => [-0.4, 0.4].map((d): Etape => ({ genre: 'siege', x: x + d, z: z - 0.02, dir: 0 }))),
    ...points.map((p): Etape => ({ genre: 'porte', x: p.x, z: p.z, dir: Math.PI })).filter((p) => p.x !== P.guichet.x && p.z < PONTON.z0),
    // La file du guichet (chez soi uniquement)
    ...(avecGuichet ? [regard(P.guichet.x + 0.5, P.guichet.z + 1.1, Math.PI, 'popcorn'), regard(P.guichet.x - 0.2, P.guichet.z + 2.0, Math.PI, 'film')] : []),
    // Autour de la fontaine
    regard(0, 2.6, Math.PI, 'goutte'), regard(-2.2, 0.4, Math.PI / 2, 'goutte'), regard(2.2, 0.6, -Math.PI / 2, 'rire'), regard(1.6, -1.4, -0.8, 'note'),
    // Sur les ponts, on regarde couler l'eau
    ...PONTS.flatMap((p) => [regard(p.x - 0.4, p.z + 0.3, 0, 'goutte'), regard(p.x + 0.5, p.z - 0.3, Math.PI, 'note')]),
    // Devant les affiches, la mer, les fleurs
    regard(-2.6, -5.4, Math.PI, 'film'), regard(2.1, -5.0, Math.PI, 'film'), regard(3.4, 16.9, 0, 'coeur'), regard(8.0, 15.6, 0, 'rire'),
    regard(-5.0, 11.6, -Math.PI / 2, 'fleur'), regard(6.4, 3.4, 2.6, 'fleur'), regard(-13.4, 3.0, 1.2, 'fleur'), regard(13.6, 5.2, 0.4, 'fleur'),
    ...port.etapes,
  ];

  let nuit = 0;
  const ampTon = new THREE.Color();
  const vie: Vie = { etapes, amis: true, passants: 4, tournee: true, capitaine: { ...LAZARE, dir: 0 }, pecheur: JOSEPH };
  return {
    id: 'village',
    scene,
    soleil,
    terrain,
    nav: new Navigateur(terrain),
    points,
    sol,
    surface: surfaceVillage(traces),
    courbure: 0.0105,
    champ,
    cadre: { largeur: 6.6, plongee: 0.56, dy: 0.9, dz: -1.5, xMax: 14.5, zMin: -5.6, zMax: 30.6 },
    depart: { x: 0, z: 3.35, dir: Math.PI },
    sieges: [...BANCS.flatMap(([x, z]) => [-0.4, 0.4].map((d) => ({ x: x + d, z: z - 0.02, dir: 0 }))), ...port.sieges],
    vie,
    josephAbsent: (absent) => {
      vie.pecheur = absent ? undefined : JOSEPH;
      port.josephAbsent(absent);
    },
    ambiance: (m) => {
      const a = AMBIANCE[m];
      ciel.ambiance(m);
      (scene.fog as THREE.Fog).color.set(COULEUR_BRUME[m]);
      hemi.color.set(a.ciel);
      hemi.groundColor.set(a.sol);
      hemi.intensity = a.hemi;
      soleil.color.set(a.astre);
      soleil.intensity = a.force;
      soleil.userData.decal = new THREE.Vector3(...a.pos);
      champ.soleil(soleil.userData.decal);
      afficheClub();
      vitreMat.color.set(a.vitre);
      ampTon.set(m === 'jour' ? '#f4e6c4' : '#ffffff');
      ampouleMat.color.copy(ampTon);
      for (const l of libres)
        l.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
          m?.color?.set(m === undefined ? '#fff' : a.panneau);
        });
      haloMat.opacity = a.halo;
      halos.visible = a.halo > 0;
      uniformsEau.uClair.value.set(a.eau[0]);
      uniformsEau.uFonce.value.set(a.eau[1]);
      uniformsEau.uEcume.value.set(a.eau[2]);
      nuit = m === 'nuit' ? 1 : 0;
      volMat.size = nuit ? 0.22 : 0.1;
      volMat.color.set(nuit ? '#e8ff9a' : '#ffffff');
      volMat.opacity = m === 'soir' ? 0.4 : 0.9;
      lucioles.visible = m !== 'jour';
      faune.ambiance(m);
      port.ambiance(m);
    },
    degager: port.degager,
    maj: (dt, t, j, demi) => {
      faune.maj(dt, t, j);
      port.maj(dt, t, j);
      if (manche.groupe.visible) manche.maj(t);
      for (const b of zones) {
        const fond = Math.max(0, j.z - b.z + 2) * 0.42;
        b.g.visible = Math.abs(b.x - j.x) < b.demi + demi * 1.15 + fond * (demi / 3.3) && b.z - b.prof < j.z + 9;
      }
      soleil.target.position.set(j.x, 0, j.z - 2);
      soleil.position.copy(soleil.target.position).add(soleil.userData.decal as THREE.Vector3);
      const u = (ciel.mesh.material as THREE.ShaderMaterial).userData.u;
      u.uDecal.value = j.x * 0.006;
      jets.rotation.y = t * 0.25;
      jets.scale.y = 1 + Math.sin(t * 6) * 0.03;
      for (let i = 0; i < nb; i++) {
        if (i >= 26) {
          const k = i - 26;
          const bx = -14.5 + k * 5.6;
          const bz = -15.6 - (k % 2) * 1.5;
          vol[i * 3] = bx + Math.sin(t * 0.42 + i * 1.7) * 1.1;
          vol[i * 3 + 1] = hauteurPlateau(bz) + 0.65 + Math.sin(t * 1.1 + i) * 0.28 + (k % 2) * 0.25;
          vol[i * 3 + 2] = bz + Math.cos(t * 0.36 + i * 2.1) * 0.8;
        } else {
          const bx = ((i * 7.7) % 34) - 17;
          const bz = ((i * 5.3) % 25) - 11;
          vol[i * 3] = bx + Math.sin(t * 0.5 + i * 1.7) * 1.3;
          vol[i * 3 + 1] = 0.7 + Math.sin(t * 1.3 + i) * 0.3 + (i % 3) * 0.25;
          vol[i * 3 + 2] = bz + Math.cos(t * 0.43 + i * 2.1) * 1.1;
        }
      }
      volGeo.attributes.position.needsUpdate = true;
    },
    affiches: (enCours, prochaines, secret = false) => {
      const src = enCours.some((f) => f.titre) ? enCours : prochaines;
      return Promise.all(affiches.map((a, i) => a.montrer(src[i]?.titre ?? null, src[i]?.url ?? null, secret)));
    },
    renommer: renommerMaison,
    detruire: () => {
      affiches.forEach((a) => a.detruire());
      libererScene(scene);
    },
  };
}
