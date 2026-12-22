/** Bêtes, pétales, fumée et projecteurs : ce qui bouge dans le village sans qu'on y touche. */
import * as THREE from 'three';
import type { MomentDuJour } from '../domain/semaine';
import { courber } from './courbure';
import { Lot, forme, hasard, materiauLot } from './lot';
import { NIVEAU_EAU, axeRiviere } from './terrain';

type V2 = readonly [number, number];

export interface Faune {
  groupe: THREE.Group;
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

export function creerFaune(o: { cheminees: [number, number, number][]; arbres: V2[]; fleurs: V2[]; toitCinema: [number, number, number] }): Faune {
  const groupe = new THREE.Group();
  const mat = materiauLot();
  const r = hasard(808);
  let moment: MomentDuJour = 'jour';

  // --- Une cane et ses canetons, entre les deux ponts
  const cane = canard(mat, 1, ['#d9b48a', '#fff6e4'], '#4f9c74');
  const canetons = [0, 1, 2].map(() => canard(mat, 0.55, ['#f2c64a', '#ffe58c'], '#ffe07a'));
  groupe.add(cane, ...canetons);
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
    groupe.add(m.g);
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

  // --- Papillons autour des fleurs
  const NP = 9;
  const aile = new THREE.CircleGeometry(0.1, 10);
  aile.scale(0.8, 1.15, 1);
  aile.translate(0.075, 0, 0);
  aile.rotateX(-Math.PI / 2);
  const matAile = courber(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
  const teintesAiles = ['#ffd257', '#ff9fc0', '#fffaf0', '#8fb4ff', '#ff9d4d'];
  const ailes = [-1, 1].map(() => instances(aile, matAile, NP, teintesAiles));
  groupe.add(...ailes);
  const papillons = Array.from({ length: NP }, (_, i) => {
    const f = o.fleurs[Math.floor(((i + 0.5) / NP) * o.fleurs.length)] ?? [0, 5];
    return { x: f[0], z: f[1], a: r() * 6, k: 0.7 + r() * 0.6 };
  });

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
  const crabe = bete(mat, (d, f) => {
    d.ajoute(forme.sphere(0.17, 14), ['#c9463c', '#f0705c'], { y: 0.12, sx: 1.25, sy: 0.66 });
    for (const c of [-1, 1]) {
      d.ajoute(forme.sphere(0.075, 10), '#f0705c', { x: c * 0.27, y: 0.16, z: 0.13, sz: 1.2 });
      for (let i = 0; i < 3; i++) f.ajoute(forme.cylindre(0.016, 0.012, 0.15, 5), '#c9463c', { x: c * 0.22, y: 0.05, z: -0.08 + i * 0.07, rz: c * 0.9 });
      f.ajoute(forme.cylindre(0.014, 0.014, 0.09, 6), '#f0705c', { x: c * 0.06, y: 0.26, z: 0.1 });
      f.ajoute(forme.sphere(0.03, 8), '#33241c', { x: c * 0.06, y: 0.31, z: 0.1 });
    }
  });
  groupe.add(crabe);
  let crabeX = 8.2;
  let crabeSens = 1;
  let crabeT = 2;

  // --- Fumée des cheminées
  const matFumee = courber(new THREE.MeshLambertMaterial({ color: '#fffaf2', transparent: true, opacity: 0.72, depthWrite: false }));
  const NF = 7;
  const fumee = instances(new THREE.SphereGeometry(0.2, 10, 8), matFumee, NF * o.cheminees.length);
  groupe.add(fumee);

  // --- Pétales des arbres roses, portés par le vent
  const NT = 54;
  const petale = new THREE.CircleGeometry(0.055, 6);
  petale.scale(0.75, 1.2, 1);
  const petales = instances(petale, courber(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), NT, ['#ffc4d8', '#ffdce8', '#ffb0cb']);
  groupe.add(petales);
  const graines = Array.from({ length: NT }, (_, i) => ({ a: o.arbres[i % o.arbres.length], p: r(), k: 0.75 + r() * 0.5, x: r() - 0.5, z: r() - 0.5 }));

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
    ambiance: (m) => {
      moment = m;
      for (const f of faisceaux) f.visible = m !== 'jour';
      matFaisceau.opacity = m === 'nuit' ? 0.15 : 0.07;
      for (const a of ailes) a.visible = m !== 'nuit';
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
        const x = p.x + Math.sin(a) * 1.0 + Math.sin(a * 2.3) * 0.3;
        const z = p.z + Math.cos(a * 0.8) * 0.8;
        const y = 0.62 + Math.sin(a * 3.1) * 0.22 + Math.sin(t * 7 * p.k) * 0.04;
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

      // Crabe : de côté, par à-coups
      crabeT -= dt;
      if (crabeT < 0) {
        crabeT = 1.5 + r() * 2.5;
        crabeSens = r() < 0.5 ? -1 : 1;
      }
      const court = crabeT > 1.2 || Math.hypot(crabeX - j.x, 16.4 - j.z) < 1.8;
      if (court) crabeX = Math.min(11.6, Math.max(6.6, crabeX + crabeSens * dt * 0.8));
      if (crabeX <= 6.6 || crabeX >= 11.6) crabeSens *= -1;
      crabe.position.set(crabeX, court ? Math.abs(Math.sin(t * 16)) * 0.03 : 0, 15.9);
      crabe.rotation.z = court ? Math.sin(t * 16) * 0.08 : 0;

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
        const y = Math.max(0.03, 2.1 * (1 - u * 1.25));
        const pose = y <= 0.03;
        petales.setMatrixAt(i, matrice(x, y, z, pose ? -Math.PI / 2 : t * 2.1 + i, i, pose ? 0 : t * 1.7 + i * 2, u > 0.95 ? (1 - u) * 20 : 1));
      });
      petales.instanceMatrix.needsUpdate = true;

      faisceaux.forEach((f, i) => {
        f.rotation.z = Math.sin(t * 0.42 + i * 2.2) * 0.42 + (i ? -0.12 : 0.12);
        f.rotation.x = Math.cos(t * 0.33 + i) * 0.16;
      });
    },
  };
}
