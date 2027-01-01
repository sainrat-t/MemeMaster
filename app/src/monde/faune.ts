/** Bêtes, pétales, fumée et projecteurs : ce qui bouge dans le village sans qu'on y touche. */
import * as THREE from 'three';
import type { MomentDuJour } from '../domain/semaine';
import { courber } from './courbure';
import { Lot, forme, hasard, materiauLot } from './lot';
import { surPort } from './portPlan';
import { NIVEAU_EAU, axeRiviere, relief } from './terrain';

type V2 = readonly [number, number];
type V3 = readonly [number, number, number];

export interface Faune {
  groupe: THREE.Group;
  /** Chaque bête dans sa cage : le champ de vision masque la cage, la faune garde la main sur la bête. */
  betes: { cage: THREE.Group; ou: THREE.Vector3; r: number }[];
  ambiance: (m: MomentDuJour) => void;
  maj: (dt: number, t: number, joueur: THREE.Vector3) => void;
}

function bete(mat: THREE.Material, dessin: (dur: Lot, fin: Lot) => void, contour = 0.012): THREE.Group {
  const dur = new Lot();
  const fin = new Lot();
  dessin(dur, fin);
  const g = new THREE.Group();
  g.add(dur.mesh(mat, { contour }), fin.mesh(mat, { ombre: false }));
  return g;
}

function canard(mat: THREE.Material, k: number, corps: [string, string], tete: string): THREE.Group {
  const g = bete(mat, (d, f) => {
    d.ajoute(forme.sphere(0.24, 14), corps, { y: 0.1, sy: 0.72, sz: 1.3 });
    d.ajoute(forme.sphere(0.12, 10), corps[1], { y: 0.19, z: -0.3, sy: 0.6, rx: 0.5 });
    d.ajoute(forme.sphere(0.155, 14), tete, { y: 0.38, z: 0.22 });
    d.ajoute(forme.sphere(0.07, 10), '#f5a13c', { y: 0.35, z: 0.38, sy: 0.42, sx: 1.1 });
    for (const c of [-1, 1]) {
      d.ajoute(forme.sphere(0.15, 10), corps[0], { x: c * 0.2, y: 0.14, z: -0.04, sx: 0.4, sy: 0.66, sz: 1.2 });
      f.ajoute(forme.sphere(0.022, 8), '#33241c', { x: c * 0.085, y: 0.42, z: 0.34 });
    }
  });
  g.scale.setScalar(k);
  return g;
}

function moineau(mat: THREE.Material, ton: [string, string]): { g: THREE.Group; ailes: THREE.Group[] } {
  const g = bete(mat, (d, f) => {
    d.ajoute(forme.sphere(0.1, 12), ton, { y: 0.12, sz: 1.15 });
    d.ajoute(forme.sphere(0.075, 12), ton[0], { y: 0.225, z: 0.06 });
    d.ajoute(forme.boite(0.07, 0.02, 0.13, 0.01, 1), ton[0], { y: 0.13, z: -0.15, rx: 0.35 });
    f.ajoute(new THREE.ConeGeometry(0.022, 0.06, 6), '#f0a040', { y: 0.215, z: 0.15, rx: Math.PI / 2 });
    for (const c of [-1, 1]) {
      f.ajoute(forme.sphere(0.012, 6), '#2b1d17', { x: c * 0.045, y: 0.245, z: 0.115 });
      f.ajoute(forme.cylindre(0.008, 0.008, 0.06, 5), '#c98a4a', { x: c * 0.035, y: 0.03 });
    }
  }, 0.009);
  const ailes = [-1, 1].map((c) => {
    const a = bete(mat, (d) => d.ajoute(forme.sphere(0.09, 10), ton[0], { x: c * 0.07, sx: 1, sy: 0.22, sz: 0.8 }), 0.007);
    a.position.set(c * 0.075, 0.15, 0);
    g.add(a);
    return a;
  });
  return { g, ailes };
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
function matrice(x: number, y: number, z: number, rx: number, ry: number, rz: number, s: number): THREE.Matrix4 {
  return _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.setScalar(s));
}

function instances(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, teintes?: string[]): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  if (teintes) for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(teintes[i % teintes.length]));
  return m;
}

function ecureuil(mat: THREE.Material): { g: THREE.Group; queue: THREE.Group } {
  const g = bete(mat, (d, f) => {
    d.ajoute(forme.sphere(0.13, 12), ['#b65c32', '#df854e'], { y: 0.14, sx: 0.88, sy: 0.95, sz: 1.15 });
    d.ajoute(forme.sphere(0.1, 10), '#f6dfc3', { y: 0.13, z: 0.06, sx: 0.72, sy: 0.82, sz: 0.75 });
    d.ajoute(forme.sphere(0.095, 12), ['#be6438', '#e69058'], { y: 0.27, z: 0.09 });
    for (const c of [-1, 1]) {
      d.ajoute(forme.sphere(0.036, 8), '#c76c3d', { x: c * 0.062, y: 0.355, z: 0.075, sy: 1.25 });
      f.ajoute(forme.sphere(0.014, 6), '#2b1d17', { x: c * 0.055, y: 0.285, z: 0.165 });
    }
    f.ajoute(forme.sphere(0.015, 6), '#3d2820', { y: 0.26, z: 0.19 });
  }, 0.008);
  const queue = bete(mat, (d) => {
    d.ajoute(forme.sphere(0.095, 10), ['#b0552c', '#df844c'], { y: 0.08, z: -0.05, sy: 1.35, sz: 1.05 });
    d.ajoute(forme.sphere(0.11, 10), ['#c76b3d', '#f0a268'], { y: 0.22, z: -0.1, sy: 1.2, sz: 1.1 });
  }, 0.008);
  queue.position.set(0, 0.12, -0.11);
  g.add(queue);
  return { g, queue };
}

function lapereau(mat: THREE.Material): THREE.Group {
  return bete(mat, (d, f) => {
    d.ajoute(forme.sphere(0.15, 12), ['#8f6f54', '#c5a584'], { y: 0.13, sx: 0.9, sy: 0.86, sz: 1.2 });
    d.ajoute(forme.sphere(0.105, 12), ['#9e7d60', '#cfb08f'], { y: 0.24, z: 0.12 });
    d.ajoute(forme.sphere(0.055, 8), '#faf3e6', { y: 0.13, z: -0.18 });
    for (const c of [-1, 1]) {
      d.ajoute(forme.sphere(0.032, 8), ['#9b795c', '#d4b493'], { x: c * 0.045, y: 0.37, z: 0.1, sy: 2.3, sz: 0.72, rz: c * 0.12 });
      f.ajoute(forme.sphere(0.014, 6), '#2b1d17', { x: c * 0.06, y: 0.255, z: 0.2 });
    }
  }, 0.008);
}

function oiseauLoin(mat: THREE.Material): { g: THREE.Group; ailes: THREE.Group[] } {
  const g = bete(mat, (d) => {
    d.ajoute(forme.sphere(0.085, 8), ['#5c6878', '#d9dde2'], { sx: 0.75, sy: 0.68, sz: 1.65 });
  }, 0);
  const ailes = [-1, 1].map((c) => {
    const a = bete(mat, (d) => d.ajoute(forme.boite(0.32, 0.024, 0.12, 0.01, 1), '#5c6878', { x: c * 0.15 }), 0);
    a.position.set(c * 0.03, 0.02, 0.02);
    g.add(a);
    return a;
  });
  return { g, ailes };
}

function creerCrabe(mat: THREE.Material): {
  g: THREE.Group;
  pinces: { bras: THREE.Group; mors: THREE.Group; c: number }[];
  pattes: [THREE.Group, THREE.Group];
} {
  // Carapace galbée, ventre crème, taches corail, petit sourire et grands yeux expressifs sur pédoncules
  const g = bete(mat, (d, f) => {
    d.ajoute(forme.sphere(0.175, 16), ['#c23b30', '#f46d58'], { y: 0.145, sx: 1.32, sy: 0.62, sz: 1.02 });
    d.ajoute(forme.sphere(0.15, 12), ['#edd1ad', '#fff1d9'], { y: 0.095, z: 0.025, sx: 1.18, sy: 0.42, sz: 0.88 });
    for (const c of [-1, 1]) {
      d.ajoute(forme.sphere(0.095, 12), ['#c84035', '#f26b56'], { x: c * 0.155, y: 0.145, z: 0.055, sx: 1.1, sy: 0.56, sz: 0.85 });
      d.ajoute(forme.sphere(0.055, 8), '#e05545', { x: c * 0.225, y: 0.148, z: -0.02, sx: 0.9, sy: 0.52, sz: 0.9 });
      // Pédoncules oculaires légèrement inclinés vers l'extérieur + grands yeux brillants
      d.ajoute(forme.sphere(0.036, 8), '#e85f4d', { x: c * 0.068, y: 0.222, z: 0.105, sy: 0.72 });
      d.ajoute(forme.cylindre(0.017, 0.022, 0.115, 8), ['#dc5040', '#f67862'], { x: c * 0.082, y: 0.278, z: 0.125, rz: -c * 0.24, rx: 0.2 });
      d.ajoute(forme.sphere(0.046, 12), '#fffaf2', { x: c * 0.096, y: 0.335, z: 0.14 });
      f.ajoute(forme.sphere(0.028, 10), '#2a1b16', { x: c * 0.098, y: 0.335, z: 0.169 });
      f.ajoute(forme.sphere(0.011, 6), '#ffffff', { x: c * 0.098 + 0.011, y: 0.348, z: 0.189 });
      // Joues et petites taches sur le dos
      f.ajoute(forme.sphere(0.026, 8), '#ff9a8a', { x: c * 0.105, y: 0.142, z: 0.158, sy: 0.65, sz: 0.4 });
      f.ajoute(forme.sphere(0.032, 8), '#ffa089', { x: c * 0.095, y: 0.226, z: -0.025, sx: 1.1, sy: 0.35, sz: 0.9 });
    }
    f.ajoute(forme.sphere(0.055, 10), '#ff917a', { y: 0.238, z: -0.05, sx: 1.3, sy: 0.32, sz: 0.9 });
    f.ajoute(forme.tore(0.032, 0.008, 10, Math.PI), '#4a241c', { y: 0.148, z: 0.175, rz: Math.PI });
  }, 0.01);

  // Bras articulés et vraies pinces en croissant bien lisibles, avec mors mobile qui claque
  const pinces = ([-1, 1] as const).map((c) => {
    const bras = bete(mat, (d) => {
      d.ajoute(forme.cylindre(0.026, 0.03, 0.12, 8), ['#c23c31', '#e85e4c'], { x: c * 0.048, y: 0.02, z: 0.032, rz: -c * 1.05, rx: 0.35 });
      d.ajoute(forme.sphere(0.038, 8), '#df5343', { x: c * 0.1, y: 0.048, z: 0.068 });
      d.ajoute(forme.cylindre(0.038, 0.028, 0.095, 8), ['#d64a3c', '#f26d58'], { x: c * 0.118, y: 0.088, z: 0.108, rx: 0.72, rz: c * 0.2 });
      // Paume charnue + grand doigt externe recourbé en croissant à pointe claire
      d.ajoute(forme.sphere(0.086, 12), ['#cf4236', '#f77862'], { x: c * 0.116, y: 0.132, z: 0.168, sx: 0.95, sy: 0.88, sz: 1.24, ry: -c * 0.35 });
      d.ajoute(forme.sphere(0.056, 10), ['#ee6a56', '#ffd2a6'], { x: c * 0.072, y: 0.168, z: 0.246, sx: 0.72, sy: 0.66, sz: 1.4, ry: -c * 0.75, rx: -0.25 });
    }, 0.009);
    bras.position.set(c * 0.168, 0.135, 0.095);

    const mors = bete(mat, (d) => {
      d.ajoute(forme.sphere(0.042, 10), ['#e35d4b', '#ffcca0'], { x: -c * 0.03, y: -0.014, z: 0.044, sx: 0.68, sy: 0.56, sz: 1.32, ry: -c * 0.42, rx: 0.14 });
    }, 0.008);
    mors.position.set(c * 0.094, 0.112, 0.205);
    bras.add(mors);
    g.add(bras);
    return { bras, mors, c };
  });

  // 6 pattes articulées en deux segments, regroupées en deux trépieds qui trottinent en alternance
  const trp = [0, 1].map((groupeIdx) =>
    bete(mat, (d) => {
      const zPattes = [0.065, -0.01, -0.085];
      const evase = [0.28, 0, -0.32];
      for (const c of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          if ((i + (c > 0 ? 1 : 0)) % 2 !== groupeIdx) continue;
          const l = d.repere({ x: c * 0.185, y: 0.105, z: zPattes[i], ry: -c * evase[i] });
          l.ajoute(forme.cylindre(0.023, 0.027, 0.125, 7), ['#b8352b', '#de5242'], { x: c * 0.052, y: 0.025, rz: -c * 1.15 });
          l.ajoute(forme.sphere(0.028, 7), '#e85f4d', { x: c * 0.105, y: 0.048 });
          l.ajoute(forme.cylindre(0.022, 0.011, 0.175, 7), ['#f0b384', '#c93f33'], { x: c * 0.134, y: -0.032, rz: c * 0.3 });
        }
      }
    }, 0.008),
  ) as [THREE.Group, THREE.Group];
  g.add(trp[0], trp[1]);
  g.scale.setScalar(1.12);

  return { g, pinces, pattes: trp };
}

export function creerFaune(o: {
  cheminees: [number, number, number][];
  arbres: V2[];
  fleurs: V2[];
  toitCinema: [number, number, number];
  falaise?: {
    arbresFleuris: V3[];
    fleurs: V3[];
    hauteur: (z: number) => number;
  };
}): Faune {
  const groupe = new THREE.Group();
  const mat = materiauLot();
  const r = hasard(808);
  let moment: MomentDuJour = 'jour';
  const betes: Faune['betes'] = [];
  const lacher = (g: THREE.Group, rayon: number) => {
    const cage = new THREE.Group();
    cage.add(g);
    groupe.add(cage);
    betes.push({ cage, ou: g.position, r: rayon });
  };

  // --- Une cane et ses canetons, entre les deux ponts
  const cane = canard(mat, 1, ['#d9b48a', '#fff6e4'], '#4f9c74');
  const canetons = [0, 1, 2].map(() => canard(mat, 0.55, ['#f2c64a', '#ffe58c'], '#ffe07a'));
  for (const c of [cane, ...canetons]) lacher(c, 0.7);
  const Z0 = -0.6;
  const Z1 = 7.6;
  const nage = (s: number): [number, number, number] => {
    // Aller-retour doux, chacun sur sa rive
    const u = ((s % 2) + 2) % 2;
    const v = u < 1 ? u : 2 - u;
    const k = v * v * (3 - 2 * v);
    const z = Z0 + (Z1 - Z0) * k;
    return [axeRiviere(z) + Math.sin(u * Math.PI) * 0.45, z, u];
  };

  // --- Des moineaux qui picorent, et s'envolent à l'approche
  const PERCHOIRS: V2[] = [[2.6, -1.7], [-2.5, 5.0], [8.0, -1.2], [-11.0, 3.4], [6.4, 8.4], [1.6, 11.2]];
  const tons: [string, string][] = [['#8a6246', '#f0dcc0'], ['#5f86b8', '#eaf2fb'], ['#b5674a', '#ffe6cf']];
  const moineaux = Array.from({ length: 5 }, (_, i) => {
    const m = moineau(mat, tons[i % 3]);
    lacher(m.g, 0.4);
    return { ...m, x: 0, z: 0, dir: r() * 6, saut: r() * 2, vol: -1, cap: 0, i };
  });
  let perchoir = 0;
  let absence = 0;
  const poserMoineaux = () => {
    const [x, z] = PERCHOIRS[perchoir];
    for (const m of moineaux) {
      m.x = x + (r() - 0.5) * 1.5;
      m.z = z + (r() - 0.5) * 1.1;
      m.vol = -1;
      m.dir = r() * 6.28;
    }
  };
  poserMoineaux();

  // --- Papillons autour des fleurs (village + quelques-uns très calmes sur la falaise)
  const fleursFalaise = o.falaise?.fleurs ?? [];
  const NFalPap = fleursFalaise.length ? 4 : 0;
  const NP = 9 + NFalPap;
  const aile = new THREE.CircleGeometry(0.1, 10);
  aile.scale(0.8, 1.15, 1);
  aile.translate(0.075, 0, 0);
  aile.rotateX(-Math.PI / 2);
  const matAile = courber(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
  const teintesAiles = ['#ffd257', '#ff9fc0', '#fffaf0', '#8fb4ff', '#ff9d4d'];
  const ailes = [-1, 1].map(() => instances(aile, matAile, NP, teintesAiles));
  groupe.add(...ailes);
  const papillons = [
    ...Array.from({ length: 9 }, (_, i) => {
      const f = o.fleurs[Math.floor(((i + 0.5) / 9) * o.fleurs.length)] ?? [0, 5];
      return { x: f[0], y: 0, z: f[1], a: r() * 6, k: 0.7 + r() * 0.6, amp: 1 };
    }),
    ...Array.from({ length: NFalPap }, (_, i) => {
      const f = fleursFalaise[Math.floor(((i + 0.5) / NFalPap) * fleursFalaise.length)];
      return { x: f[0], y: f[1], z: f[2], a: r() * 6, k: 0.45 + r() * 0.3, amp: 0.7 };
    }),
  ];

  // --- Ombres de poissons, et de temps en temps un saut
  const matOmbre = courber(new THREE.MeshBasicMaterial({ color: '#1f5d78', transparent: true, opacity: 0.4, depthWrite: false }));
  const corps = new THREE.CircleGeometry(0.17, 12);
  corps.scale(0.55, 1.35, 1);
  corps.rotateX(-Math.PI / 2);
  const poissons = instances(corps, matOmbre, 5);
  groupe.add(poissons);
  const sauteur = bete(mat, (d) => {
    d.ajoute(forme.sphere(0.13, 12), ['#e88a4a', '#ffd0a0'], { sx: 0.6, sz: 1.5 });
    d.ajoute(forme.sphere(0.09, 8), '#e88a4a', { z: -0.24, sx: 0.25, sy: 1.1, sz: 0.7 });
  });
  sauteur.visible = false;
  const matRond = courber(new THREE.MeshBasicMaterial({ color: '#f6fffc', transparent: true, depthWrite: false }));
  const rond = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 28), matRond);
  rond.rotation.x = -Math.PI / 2;
  rond.visible = false;
  rond.frustumCulled = false;
  groupe.add(sauteur, rond);
  let saut = 4;
  let sautZ = 4;

  // --- Un crabe sur la plage
  const crabe = creerCrabe(mat);
  lacher(crabe.g, 0.6);
  let crabeX = 8.2;
  let crabeSens = 1;
  let crabeT = 2;
  let crabeK = 1;

  // --- Fumée des cheminées
  const matFumee = courber(new THREE.MeshLambertMaterial({ color: '#fffaf2', transparent: true, opacity: 0.72, depthWrite: false }));
  const NF = 7;
  const fumee = instances(new THREE.SphereGeometry(0.2, 10, 8), matFumee, NF * o.cheminees.length);
  groupe.add(fumee);

  // --- Pétales des arbres roses (village + quelques pétales qui glissent du haut de la falaise)
  const arbresFalaise = o.falaise?.arbresFleuris ?? [];
  const NTFal = arbresFalaise.length ? 16 : 0;
  const NT = 54 + NTFal;
  const petale = new THREE.CircleGeometry(0.055, 6);
  petale.scale(0.75, 1.2, 1);
  const petales = instances(petale, courber(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), NT, ['#ffc4d8', '#ffdce8', '#ffb0cb']);
  groupe.add(petales);
  const graines = [
    ...Array.from({ length: 54 }, (_, i) => ({ a: o.arbres[i % o.arbres.length], y0: 0, p: r(), k: 0.75 + r() * 0.5, x: r() - 0.5, z: r() - 0.5 })),
    ...Array.from({ length: NTFal }, (_, i) => {
      const ar = arbresFalaise[i % arbresFalaise.length];
      return { a: [ar[0], ar[2]] as V2, y0: ar[1], p: r(), k: 0.55 + r() * 0.35, x: r() - 0.5, z: r() - 0.5 };
    }),
  ];

  // --- Vie calme sur la falaise nord : 3 oiseaux qui planent au loin + 1 écureuil et 1 lapereau discrets
  const oiseaux = o.falaise
    ? Array.from({ length: 3 }, (_, i) => {
        const oi = oiseauLoin(mat);
        lacher(oi.g, 0.5);
        return { ...oi, cx: -6 + i * 7, cz: -17.5 - i * 1.4, rx: 6.5 + i * 1.4, rz: 2.2 + i * 0.5, y: 6.1 + i * 0.65, vit: 0.14 + i * 0.025, ph: i * 2.15 };
      })
    : [];

  const ec = o.falaise ? ecureuil(mat) : null;
  const lap = o.falaise ? lapereau(mat) : null;
  if (ec) lacher(ec.g, 0.6);
  if (lap) lacher(lap, 0.6);
  const etatsFalaise = {
    ec: { x: -11.4, z: -15.5, dir: 0.7, pause: 3.2, sauts: 0, cap: 0.7 },
    lap: { x: 6.1, z: -15.4, dir: -0.5, pause: 4.5, sauts: 0, cap: -0.5 },
  };

  // --- Projecteurs de gala au-dessus du cinéma, à la nuit tombée
  const matFaisceau = new THREE.MeshBasicMaterial({ color: '#fff1c4', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  courber(matFaisceau);
  const cone = new THREE.CylinderGeometry(1.5, 0.12, 13, 20, 6, true);
  cone.translate(0, 6.5, 0);
  const faisceaux = [-1, 1].map((c) => {
    const m = new THREE.Mesh(cone, matFaisceau);
    m.position.set(o.toitCinema[0] + c * 2.7, o.toitCinema[1], o.toitCinema[2]);
    m.frustumCulled = false;
    m.renderOrder = 4;
    groupe.add(m);
    return m;
  });

  return {
    groupe,
    betes,
    ambiance: (m) => {
      moment = m;
      for (const f of faisceaux) f.visible = m !== 'jour';
      matFaisceau.opacity = m === 'nuit' ? 0.15 : 0.07;
      for (const a of ailes) a.visible = m !== 'nuit';
      for (const oi of oiseaux) oi.g.visible = m !== 'nuit';
      if (ec) ec.g.visible = m !== 'nuit';
      if (lap) lap.visible = m !== 'nuit';
      matFumee.color.set(m === 'nuit' ? '#a9b4dc' : m === 'soir' ? '#ffe0cc' : '#fffaf2');
      matOmbre.opacity = m === 'nuit' ? 0.25 : 0.4;
    },
    maj: (dt, t, j) => {
      // Canards : les petits suivent avec un temps de retard
      [cane, ...canetons].forEach((c, i) => {
        const s = t * 0.034 - i * 0.034;
        const [x, z] = nage(s);
        const [x2, z2] = nage(s + 0.004);
        c.position.set(x + (i ? Math.sin(i * 2.4) * 0.12 : 0), NIVEAU_EAU + Math.sin(t * 2.2 + i) * 0.014, z);
        c.rotation.y = Math.atan2(x2 - x, z2 - z);
        c.rotation.z = Math.sin(t * 3.4 + i * 1.3) * 0.045;
      });

      // Moineaux
      if (absence > 0) {
        absence -= dt;
        if (absence <= 0) {
          perchoir = (perchoir + 1 + Math.floor(r() * (PERCHOIRS.length - 1))) % PERCHOIRS.length;
          const [px, pz] = PERCHOIRS[perchoir];
          if (Math.hypot(px - j.x, pz - j.z) < 5) absence = 2;
          else poserMoineaux();
        }
      } else if (moineaux[0].vol < 0 && moineaux.some((m) => Math.hypot(m.x - j.x, m.z - j.z) < 1.9)) {
        for (const m of moineaux) {
          m.vol = -m.i * 0.05;
          m.cap = Math.atan2(m.x - j.x, m.z - j.z) + (r() - 0.5) * 0.9;
        }
        moineaux[0].vol = 0;
      }
      let partis = true;
      for (const m of moineaux) {
        const enVol = absence <= 0 && (m.vol >= 0 || moineaux[0].vol >= 0);
        if (enVol) {
          m.vol += dt;
          const u = Math.max(0, m.vol);
          m.g.position.set(m.x + Math.sin(m.cap) * u * 3.4, u * 1.5 + u * u * 1.4, m.z + Math.cos(m.cap) * u * 3.4);
          m.g.rotation.set(-0.35, m.cap, 0);
          const b = Math.sin(t * 42 + m.i) * 1.05;
          m.ailes.forEach((a, k) => (a.rotation.z = (k ? 1 : -1) * b));
          if (u < 2.4) partis = false;
        } else {
          partis = false;
          m.saut -= dt;
          if (m.saut < 0) {
            m.saut = 0.7 + r() * 2.6;
            m.dir += (r() - 0.5) * 2.2;
          }
          // Un petit bond, puis il picore
          const b = m.saut > 0.5 ? 0 : Math.max(0, Math.sin(m.saut * Math.PI * 4));
          m.g.position.set(m.x, b * 0.09, m.z);
          if (b > 0) {
            m.x += Math.sin(m.dir) * dt * 0.35;
            m.z += Math.cos(m.dir) * dt * 0.35;
          }
          m.g.rotation.set(m.saut > 0.9 ? Math.max(0, Math.sin(t * 9 + m.i * 2)) * 0.6 : 0, m.dir, 0);
          m.ailes.forEach((a) => (a.rotation.z = 0));
        }
        m.g.visible = absence <= 0 && moment !== 'nuit';
      }
      if (partis && absence <= 0) {
        absence = 9 + r() * 6;
        for (const m of moineaux) m.vol = -1;
      }

      // Papillons
      papillons.forEach((p, i) => {
        const a = t * 0.5 * p.k + p.a;
        const x = p.x + (Math.sin(a) * 1.0 + Math.sin(a * 2.3) * 0.3) * p.amp;
        const z = p.z + Math.cos(a * 0.8) * 0.8 * p.amp;
        const y = p.y + 0.62 + Math.sin(a * 3.1) * 0.22 + Math.sin(t * 7 * p.k) * 0.04;
        const cap = Math.atan2(Math.cos(a), -Math.sin(a * 0.8));
        const bat = Math.sin(t * 15 * p.k + i) * 0.95 + 0.25;
        ailes[0].setMatrixAt(i, matrice(x, y, z, 0, cap + Math.PI, -bat, 1));
        ailes[1].setMatrixAt(i, matrice(x, y, z, 0, cap, bat, 1));
      });
      for (const a of ailes) a.instanceMatrix.needsUpdate = true;

      // Poissons
      for (let i = 0; i < 5; i++) {
        const z = ((i * 5.1 + t * (0.32 + i * 0.05)) % 25) - 11;
        const z2 = z + 0.1;
        const x = axeRiviere(z) + Math.sin(t * 0.7 + i * 2) * 0.4;
        matrice(x, NIVEAU_EAU + 0.012, z, 0, Math.atan2(axeRiviere(z2) - axeRiviere(z), 0.1) + Math.sin(t * 5 + i) * 0.16, 0, 0.75 + (i % 3) * 0.25);
        poissons.setMatrixAt(i, _m);
      }
      poissons.instanceMatrix.needsUpdate = true;
      saut -= dt;
      if (saut < -0.75) {
        saut = 5 + r() * 7;
        sautZ = Math.min(12, Math.max(-1, j.z + (r() - 0.6) * 6));
      }
      const enLair = saut < 0;
      sauteur.visible = enLair;
      if (enLair) {
        const u = -saut / 0.75;
        sauteur.position.set(axeRiviere(sautZ) + 0.2, NIVEAU_EAU - 0.1 + Math.sin(u * Math.PI) * 0.85, sautZ + (u - 0.5) * 0.9);
        sauteur.rotation.x = -1.1 + u * 2.2;
      }
      rond.visible = enLair;
      if (enLair) {
        const onde = -saut;
        rond.position.set(axeRiviere(sautZ) + 0.2, NIVEAU_EAU + 0.02, sautZ - 0.45);
        rond.scale.setScalar(0.6 + onde * 3);
        matRond.opacity = Math.max(0, 0.8 - onde);
      }

      // Crabe : trottine de côté par à-coups, lève et fait claquer ses pinces quand on s'approche
      crabeT -= dt;
      if (crabeT < 0) {
        crabeT = 1.6 + r() * 2.6;
        crabeSens = r() < 0.5 ? -1 : 1;
      }
      const distJoueur = Math.hypot(crabeX - j.x, 15.9 - j.z);
      const effraye = distJoueur < 2.2;
      if (effraye && Math.abs(crabeX - j.x) > 0.15) crabeSens = crabeX >= j.x ? 1 : -1;
      const court = crabeT > 1.35 || effraye;
      if (court) crabeX = Math.min(11.6, Math.max(6.6, crabeX + crabeSens * dt * (effraye ? 1.15 : 0.82)));
      if (crabeX <= 6.6 || crabeX >= 11.6) crabeSens *= -1;
      const solCrabe = relief(crabeX, 15.9);
      const pas = t * (effraye ? 24 : 18);
      crabe.g.position.set(crabeX, solCrabe + (court ? Math.abs(Math.sin(pas)) * 0.025 : 0), 15.9);
      crabe.g.rotation.z = court ? Math.sin(pas) * 0.075 : 0;
      // Il disparaît en un quart de seconde quand le joueur est au port (ponton, quai, bateau), et revient ensuite
      crabeK = Math.min(1, Math.max(0, crabeK + (surPort(j.x, j.z) ? -dt : dt) * 4));
      crabe.g.visible = crabeK > 0;
      crabe.g.scale.setScalar(Math.max(0.001, crabeK));
      // Alternance des deux trépieds de pattes
      crabe.pattes.forEach((p, idx) => {
        const ph = pas + idx * Math.PI;
        p.position.y = court ? Math.max(0, Math.sin(ph)) * 0.032 : 0;
        p.rotation.z = court ? Math.sin(ph) * 0.09 : 0;
      });
      // Pinces levées en courant ou à l'approche, petit claquement tranquille à l'arrêt
      const clac = effraye
        ? Math.max(0, Math.sin(t * 14)) * 0.48
        : !court && t % 4.2 < 0.65
          ? Math.max(0, Math.sin((t % 4.2) * Math.PI * 3.1)) * 0.38
          : 0.08;
      for (const p of crabe.pinces) {
        const leve = effraye ? 0.42 : court ? 0.2 : 0.04 * Math.sin(t * 2.2 + p.c);
        p.bras.rotation.x = -leve - (court ? Math.sin(pas + p.c) * 0.1 : 0);
        p.bras.rotation.z = p.c * (effraye ? 0.22 : 0.06);
        p.mors.rotation.y = p.c * clac;
      }

      // Fumée
      o.cheminees.forEach(([x, y, z], c) => {
        for (let i = 0; i < NF; i++) {
          const u = (t * 0.16 + i / NF + c * 0.37) % 1;
          fumee.setMatrixAt(c * NF + i, matrice(x + Math.sin(u * 5 + c) * 0.16 + u * u * 0.9, y + u * 1.9, z, 0, 0, 0, Math.sin(Math.min(1, u * 1.15) * Math.PI) * (0.6 + u)));
        }
      });
      fumee.instanceMatrix.needsUpdate = true;

      // Pétales
      graines.forEach((g, i) => {
        const u = (t * 0.075 * g.k + g.p) % 1;
        const x = g.a[0] + g.x * 1.7 + u * 2.6 + Math.sin(u * 11 + i) * 0.22;
        const z = g.a[1] + g.z * 1.4 + 0.5 + u * 0.8;
        // Il se pose, reste un instant, puis disparaît
        const y = Math.max(g.y0 + 0.03, g.y0 + 2.1 * (1 - u * 1.25));
        const pose = y <= g.y0 + 0.03;
        petales.setMatrixAt(i, matrice(x, y, z, pose ? -Math.PI / 2 : t * 2.1 + i, i, pose ? 0 : t * 1.7 + i * 2, u > 0.95 ? (1 - u) * 20 : 1));
      });
      petales.instanceMatrix.needsUpdate = true;

      // Oiseaux planant calmement au-dessus de la forêt nord
      if (moment !== 'nuit') {
        for (const oi of oiseaux) {
          const a = t * oi.vit + oi.ph;
          const x = oi.cx + Math.sin(a) * oi.rx;
          const z = oi.cz + Math.sin(a * 2) * oi.rz * 0.5;
          const vx = Math.cos(a) * oi.rx * oi.vit;
          const vz = Math.cos(a * 2) * oi.rz * oi.vit;
          const y = oi.y + Math.sin(a * 1.5) * 0.35;
          oi.g.position.set(x, y, z);
          oi.g.rotation.set(0, Math.atan2(vx, vz), -Math.sin(a) * 0.22);
          // Quelques battements doux suivis d'une glissade
          const cycle = (t * 0.45 + oi.ph) % 4;
          const bat = cycle < 1.1 ? Math.sin(cycle * Math.PI * 4) * 0.55 : Math.sin(t * 1.2 + oi.ph) * 0.08 + 0.12;
          oi.ailes[0].rotation.z = -bat;
          oi.ailes[1].rotation.z = bat;
        }
      }

      // Écureuil & lapereau sur la lisière de la falaise : très calmes, longues pauses puis 2 petits bonds
      if (o.falaise && moment !== 'nuit') {
        const animer = (
          st: typeof etatsFalaise.ec,
          xMin: number,
          xMax: number,
          zMin: number,
          zMax: number,
          mesh: THREE.Group,
          queue?: THREE.Group,
        ) => {
          if (st.sauts > 0) {
            st.sauts = Math.max(0, st.sauts - dt);
            const phase = (st.sauts * 2.8) % 1;
            const bond = Math.sin(phase * Math.PI);
            st.x = Math.min(xMax, Math.max(xMin, st.x + Math.sin(st.cap) * dt * 0.55));
            st.z = Math.min(zMax, Math.max(zMin, st.z + Math.cos(st.cap) * dt * 0.55));
            st.dir += (st.cap - st.dir) * Math.min(1, dt * 6);
            mesh.position.set(st.x, o.falaise!.hauteur(st.z) + bond * 0.16, st.z);
            mesh.rotation.set(-bond * 0.22, st.dir, 0);
          } else {
            st.pause -= dt;
            if (st.pause <= 0) {
              st.sauts = 0.72 + r() * 0.36;
              st.pause = 4.5 + r() * 5.0;
              // Reste dans sa petite clairière
              const cx = (xMin + xMax) / 2;
              const cz = (zMin + zMax) / 2;
              st.cap = Math.atan2(cx - st.x + (r() - 0.5) * 2.4, cz - st.z + (r() - 0.5) * 1.1);
            }
            mesh.position.set(st.x, o.falaise!.hauteur(st.z), st.z);
            mesh.rotation.set(0, st.dir + Math.sin(t * 0.9 + xMin) * 0.12, 0);
          }
          if (queue) queue.rotation.x = Math.sin(t * 2.6) * 0.14;
        };
        if (ec) animer(etatsFalaise.ec, -12.6, -9.6, -16.4, -15.2, ec.g, ec.queue);
        if (lap) animer(etatsFalaise.lap, 4.6, 8.6, -16.4, -15.2, lap);
      }

      faisceaux.forEach((f, i) => {
        f.rotation.z = Math.sin(t * 0.42 + i * 2.2) * 0.42 + (i ? -0.12 : 0.12);
        f.rotation.x = Math.cos(t * 0.33 + i) * 0.16;
      });
    },
  };
}
