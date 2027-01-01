/**
 * Dedans, au port : la cabane (caisses trouées, vides, et une flaque) et le rez-de-chaussée du phare.
 * Les deux sont vides pour le moment. L'escalier du phare est barré : on ne monte pas encore.
 */
import * as THREE from 'three';
import { BOIS, BOIS_CLAIR, site, type Site } from './batiments';
import type { Obstacle } from './chemin';
import { courber } from './courbure';
import { forme, hasard, type Couleur, type Lot, type Pose } from './lot';
import { lieu } from './maisons';
import { tourne } from './meubles';
import { chantier, paillasson, piece, toile } from './piece';
import type { Lieu } from './types';

const LAITON = '#e8b84e';
const MARINE: Couleur = ['#2f4778', '#3f5c96'];
const CORDE = '#dcc190';

/** Planches verticales usées. */
export function planches(rx: number, ry: number, tons: string[], graine: number) {
  return toile(512, 512, (c) => {
    const r = hasard(graine);
    for (let i = 0; i < 8; i++) {
      const x = i * 64;
      c.fillStyle = tons[Math.floor(r() * tons.length)];
      c.fillRect(x, 0, 64, 512);
      c.fillStyle = 'rgba(30,20,14,.1)';
      for (let k = 0; k < 4; k++) c.fillRect(x + 8 + r() * 46, r() * 380, 2.5, 60 + r() * 130);
      c.fillStyle = 'rgba(30,20,14,.42)';
      c.fillRect(x, 0, 4, 512);
      const y = r() * 512;
      c.fillRect(x, y, 64, 3);
      c.fillStyle = 'rgba(30,20,14,.5)';
      for (const dx of [16, 48]) for (const dy of [-10, 13]) {
        c.beginPath();
        c.arc(x + dx, y + dy, 2.6, 0, 7);
        c.fill();
      }
    }
  }, rx, ry);
}

/** Hublot en laiton, posé contre un mur. Rend sa vitre, teintée par le moment du jour. */
function hublot(s: Site, scene: THREE.Scene, p: { x: number; y: number; z: number; ry?: number }, r: number): THREE.MeshBasicMaterial {
  const mat = courber(new THREE.MeshBasicMaterial({
    map: toile(128, 128, (c) => {
      c.fillStyle = '#a9def5';
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = '#fff';
      for (const [x, y, k] of [[38, 44, 10], [50, 39, 13], [63, 44, 10]]) {
        c.beginPath();
        c.arc(x, y, k, 0, 7);
        c.fill();
      }
      c.fillStyle = '#4fb0cf';
      c.fillRect(0, 76, 128, 52);
      c.fillStyle = 'rgba(255,255,255,.6)';
      for (const [x, y] of [[24, 90], [70, 98], [46, 112]]) c.fillRect(x, y, 26, 3);
    }, 1, 1),
  }));
  const v = new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat);
  const ry = p.ry ?? 0;
  v.position.set(p.x + Math.sin(ry) * 0.05, p.y, p.z + Math.cos(ry) * 0.05);
  v.rotation.y = ry;
  v.frustumCulled = false;
  scene.add(v);
  const h = tourne(s, p);
  h.dur.ajoute(forme.tore(r, r * 0.17, 30), LAITON, { z: 0.06 });
  for (const rz of [0, Math.PI / 2]) h.fin.ajoute(forme.boite(r * 2, 0.045, 0.04, 0.012, 1), LAITON, { z: 0.07, rz });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.39;
    h.fin.ajoute(forme.sphere(0.03, 8), '#fff0c4', { x: Math.cos(a) * r, y: Math.sin(a) * r, z: 0.06 + r * 0.16 });
  }
  return mat;
}

// ------------------------------------------------------------------ cabane
/** Caisse à claire-voie, vide et ouverte sur le dessus. Des lattes sont cassées : on voit au travers. */
function caisseTrouee(l: Lot, p: Pose, c: number, graine: number) {
  const b = l.repere(p);
  const r = hasard(graine);
  const d = c / 2;
  b.ajoute(forme.boite(c, 0.05, c, 0.015, 1), '#7d5534', { y: 0.03 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.ajoute(forme.boite(0.08, c, 0.08, 0.02, 1), BOIS, { x: x * (d - 0.05), y: d, z: z * (d - 0.05) });
  const n = 3;
  const h = c / n - 0.05;
  for (let f = 0; f < 4; f++) {
    const face = b.repere({ ry: (f * Math.PI) / 2 });
    // Le devant est toujours percé ; ailleurs, au hasard
    const trou = f === 0 ? 1 : r() < 0.5 ? Math.floor(r() * n) : -1;
    for (let i = 0; i < n; i++) {
      const y = (i + 0.5) * (c / n);
      const ton = ['#b98350', '#c8935e', '#ad7846'][Math.floor(r() * 3)];
      if (i !== trou) {
        face.ajoute(forme.boite(c, h, 0.045, 0.012, 1), ton, { y, z: d, rz: (r() - 0.5) * 0.04 });
        continue;
      }
      // Il reste deux bouts de latte, en pointe
      for (const s of [-1, 1]) {
        const long = c * (0.16 + r() * 0.14);
        face.ajoute(forme.boite(long, h, 0.045, 0.012, 1), ton, { x: s * (d - long / 2), y, z: d, rz: s * 0.05 });
        face.ajoute(forme.pignon(h * 0.8, 0.13, 0.04), ton, { x: s * (d - long + 0.01), y: y + s * 0.01, z: d, rz: (s * Math.PI) / 2 });
      }
    }
  }
}

export function creerCabane(): Lieu {
  const L = 7;
  const PROF = 6.6;
  const H = 5.6;
  const tons = ['#54709f', '#4d6894', '#5d79a8', '#486289'];
  const p = piece(L, PROF, H, {
    mur: planches(L / 3.4, H / 3.4, tons, 4),
    cote: planches(PROF / 3.4, H / 3.4, tons.map((t) => `#${new THREE.Color(t).multiplyScalar(0.86).getHexString()}`), 9),
    sol: (() => {
      const t = planches(PROF / 3.4, L / 3.4, ['#a87a52', '#9b6f49', '#b2845b', '#94683f'], 21);
      t.rotation = Math.PI / 2;
      return t;
    })(),
    fond: '#26324a',
  });
  const ch = chantier();
  const s = site(ch, 0, 0);
  // Charpente apparente
  s.dur.ajoute(forme.boite(L, 0.22, 0.14, 0.04, 1), BOIS, { y: 0.11, z: 0.07 });
  s.dur.ajoute(forme.boite(L, 0.26, 0.26, 0.05, 1), BOIS, { y: 4.4, z: 0.12 });
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.3, H, 0.3, 0.05, 1), BOIS, { x: c * (L / 2 - 0.1), y: H / 2, z: 0.12 });
    s.dur.ajoute(forme.boite(0.14, 0.22, PROF, 0.04, 1), BOIS, { x: c * (L / 2 - 0.05), y: 0.11, z: PROF / 2 });
    s.dur.ajoute(forme.boite(0.26, 0.26, PROF, 0.05, 1), BOIS, { x: c * (L / 2 - 0.08), y: 4.4, z: PROF / 2 });
    s.dur.ajoute(forme.boite(0.16, 1.5, 0.16, 0.04, 1), BOIS, { x: c * (L / 2 - 0.62), y: 3.92, z: 0.14, rz: c * -0.78 });
  }
  s.dur.ajoute(forme.boite(L + 0.3, 0.5, 0.3, 0.08), BOIS, { y: -0.26, z: PROF + 0.12 });
  const vitre = hublot(s, p.scene, { x: 1.25, y: 2.6, z: 0 }, 0.6);

  const obstacles: Obstacle[] = [];
  const poser = (x: number, z: number, c: number, ry: number, graine: number, y = 0) => {
    caisseTrouee(s.dur, { x, y, z, ry }, c, graine);
    if (!y) obstacles.push({ type: 'rond', x, z, r: c * 0.62 });
  };
  poser(-2.6, 1.0, 1.05, 0.12, 3);
  poser(-1.35, 0.85, 0.8, -0.18, 8);
  poser(2.75, 2.2, 0.9, -0.42, 14);
  // Celle-ci est tombée, l'ouverture vers nous
  caisseTrouee(s.dur, { x: -2.62, y: 0.4, z: 2.75, rx: Math.PI / 2, ry: 0.35 }, 0.78, 31);
  obstacles.push({ type: 'rond', x: -2.62, z: 3.1, r: 0.62 });

  // La flaque, sous une fuite du toit
  const F = { x: 0.75, z: 3.0 };
  const flaque = (k: number, ton: string, opacite: number, y: number) => {
    const n = 40;
    const forme2 = new THREE.Shape(Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const r = k * (1 + Math.sin(a * 2 + 0.6) * 0.13 + Math.sin(a * 3 + 2) * 0.1 + Math.sin(a * 5) * 0.04);
      return new THREE.Vector2(Math.cos(a) * r * 1.3, Math.sin(a) * r * 0.85);
    }));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(forme2, 1), courber(new THREE.MeshLambertMaterial({ color: ton, transparent: true, opacity: opacite, depthWrite: false })));
    m.rotation.x = -Math.PI / 2;
    m.position.set(F.x, y, F.z);
    m.receiveShadow = true;
    m.frustumCulled = false;
    p.scene.add(m);
    return m;
  };
  flaque(1.0, '#4a3322', 0.4, 0.008).renderOrder = 1;
  flaque(0.88, '#8fd3e6', 0.82, 0.012).renderOrder = 2;
  const blanc = () => courber(new THREE.MeshBasicMaterial({ color: '#f4fffd', transparent: true, depthWrite: false }));
  const reflet = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20).scale(2.1, 0.55, 1), blanc());
  reflet.material.opacity = 0.7;
  reflet.rotation.set(-Math.PI / 2, 0, 0.35);
  reflet.position.set(F.x - 0.5, 0.016, F.z - 0.28);
  reflet.renderOrder = 3;
  const ondes = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.84, 1, 36), blanc());
    m.rotation.x = -Math.PI / 2;
    m.position.set(F.x + 0.15, 0.018, F.z);
    m.renderOrder = 3;
    m.visible = false;
    return m;
  });
  const goutte = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8).scale(1, 1.6, 1), courber(new THREE.MeshBasicMaterial({ color: '#bfeaf5' })));
  goutte.visible = false;
  p.scene.add(reflet, goutte, ...ondes);

  paillasson(s, PROF - 0.75);
  return lieu({
    id: 'cabane', p, ch, L, PROF, obstacles, sieges: [], points: [], vitres: [vitre], largeur: 5.8, tamis: 0.92,
    maj: (t) => {
      // Une goutte toutes les 2,4 s : 0,7 s de chute, puis deux ronds dans l'eau
      const u = t % 2.4;
      goutte.visible = t > 0 && u < 0.7;
      goutte.position.set(F.x + 0.15, 5.2 * (1 - (u / 0.7) ** 2), F.z);
      ondes.forEach((o, i) => {
        const v = (u - 0.7 - i * 0.22) / 0.9;
        o.visible = t > 0 && v > 0 && v < 1;
        o.scale.setScalar(0.06 + Math.max(0, v) * 0.5);
        o.material.opacity = 0.8 * (1 - Math.min(1, Math.max(0, v)));
      });
    },
  });
}

// ------------------------------------------------------------------ phare
/** Paroi ronde vue du dedans. */
function paroi(r: number, h: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, h, 72, 1, true);
  const I = g.getIndex()!;
  for (let i = 0; i < I.count; i += 3) {
    const a = I.getX(i);
    I.setX(i, I.getX(i + 1));
    I.setX(i + 1, a);
  }
  const N = g.getAttribute('normal');
  for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
  return g;
}

/** Secteur de marche, dans le plan du sol, de l'angle 0 à `a`. */
function marche(r0: number, r1: number, a: number, h: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, a, false);
  s.absarc(0, 0, r0, a, 0, true);
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2);
}

export function creerPhare(): Lieu {
  const R = 3.75;
  const PROF = R * 2;
  /** Assez haut pour que l'escalier sorte de l'écran, même sur un téléphone. */
  const H = 8.6;
  const vide = toile(4, 4, (c) => c.fillRect(0, 0, 4, 4), 1, 1);
  const p = piece(PROF, PROF, H, { mur: vide, cote: vide, sol: vide, fond: '#1d2946' });
  // Une pièce ronde : on garde les lumières, pas les murs droits
  for (const m of p.scene.children.filter((o) => (o as THREE.Mesh).isMesh) as THREE.Mesh[]) {
    p.scene.remove(m);
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  }
  vide.dispose();
  const ajouter = (g: THREE.BufferGeometry, map: THREE.Texture, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(g, courber(new THREE.MeshLambertMaterial({ map })));
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.frustumCulled = false;
    p.scene.add(m);
  };
  // Mur de pierre blanchi à la chaux
  ajouter(paroi(R, H), toile(512, 512, (c) => {
    const r = hasard(17);
    c.fillStyle = '#d9cfbb';
    c.fillRect(0, 0, 512, 512);
    const tons = ['#f4ecdb', '#efe5d1', '#f8f1e3', '#eadfc9'];
    for (let j = 0; j < 8; j++)
      for (let i = -1; i < 4; i++) {
        c.fillStyle = tons[Math.floor(((i + 4) % 4) * 1.7 + j * 2.3) % 4];
        c.beginPath();
        c.roundRect(i * 128 + (j % 2) * 64 + 3, j * 64 + 3, 122, 58, 9);
        c.fill();
      }
    c.fillStyle = 'rgba(120,95,65,.1)';
    for (let i = 0; i < 26; i++) c.fillRect(r() * 480, r() * 500, 14 + r() * 24, 3);
  }, 6, H / 3.66), 0, H / 2, R);
  // Dalles en cercles
  ajouter(new THREE.CircleGeometry(R, 72).rotateX(-Math.PI / 2), toile(1024, 1024, (c) => {
    const r = hasard(6);
    const tons = ['#b9b1a4', '#c4bcae', '#aea698', '#cbc3b5'];
    c.fillStyle = '#857b6e';
    c.fillRect(0, 0, 1024, 1024);
    c.translate(512, 512);
    const anneaux = 6;
    for (let k = 0; k < anneaux; k++) {
      const r0 = (k * 512) / anneaux;
      const r1 = ((k + 1) * 512) / anneaux;
      const n = k ? 5 + k * 5 : 1;
      for (let i = 0; i < n; i++) {
        const e = 3.5 / r1;
        const a = ((i + (k % 2) * 0.5) / n) * Math.PI * 2;
        const b = a + (Math.PI * 2) / n;
        c.fillStyle = tons[Math.floor(r() * 4)];
        c.beginPath();
        c.arc(0, 0, r1 - 4, k ? a + e : 0, k ? b - e : 7);
        if (k) c.arc(0, 0, r0 + 4, b - e * 1.3, a + e * 1.3, true);
        c.fill();
      }
    }
  }, 1, 1), 0, 0, R);

  const ch = chantier();
  const s = site(ch, 0, 0);
  s.dur.ajoute(forme.cylindre(R + 0.16, R + 0.16, 0.5, 60), ['#8f8576', '#b9ae9b'], { y: -0.27, z: R });
  // Soubassement marine et moulures, sur le demi-cercle du fond
  s.fin.ajoute(paroi(R - 0.03, 1), MARINE, { y: 0.5, z: R });
  s.fin.ajoute(forme.tore(R - 0.05, 0.06, 60, Math.PI), '#fff6e2', { y: 1.02, z: R, rx: -Math.PI / 2 });
  s.fin.ajoute(forme.tore(R - 0.06, 0.09, 60, Math.PI), MARINE, { y: 0.08, z: R, rx: -Math.PI / 2 });
  s.fin.ajoute(forme.tore(R - 0.1, 0.17, 60, Math.PI), BOIS, { y: 5.0, z: R, rx: -Math.PI / 2 });
  // Bouts des trois arrondis, fermés
  for (const c of [-1, 1]) {
    s.fin.ajoute(forme.sphere(0.06, 10), '#fff6e2', { x: c * (R - 0.05), y: 1.02, z: R });
    s.fin.ajoute(forme.sphere(0.09, 10), MARINE, { x: c * (R - 0.06), y: 0.08, z: R });
    s.fin.ajoute(forme.sphere(0.17, 14), BOIS, { x: c * (R - 0.1), y: 5.0, z: R });
  }
  /** Contre la paroi, à `a` radians du fond (positif : à droite). */
  const auMur = (a: number, y: number, e = 0.02) => ({ x: Math.sin(a) * (R - e), y, z: R - Math.cos(a) * (R - e), ry: -a });
  const vitre = hublot(s, p.scene, { ...auMur(-0.72, 2.55, 0.08) }, 0.5);

  // Escalier en colimaçon : première marche face à l'entrée, il tourne vers la droite
  const E = { x: 0.85, z: 2.35 };
  const r1 = 1.38;
  const pas = 0.4;
  const h = 0.29;
  const n = Math.floor(H / h);
  const e = s.dur.repere({ x: E.x, z: E.z });
  const f = s.fin.repere({ x: E.x, z: E.z });
  e.ajoute(forme.cylindre(0.15, 0.15, H, 18), MARINE, { y: H / 2 });
  e.ajoute(forme.cylindre(0.26, 0.3, 0.14, 18), MARINE, { y: 0.07 });
  const bois = marche(0.1, r1, pas + 0.05, 0.08);
  const nez = marche(0.12, r1 - 0.03, 0.05, h - 0.08);
  const a0 = -Math.PI / 2 - pas / 2;
  const main = (i: number) => {
    const a = a0 + i * pas;
    return new THREE.Vector3(Math.cos(a) * (r1 - 0.06), (i + 0.5) * h + 0.86, -Math.sin(a) * (r1 - 0.06));
  };
  const Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = a0 + i * pas;
    e.ajoute(bois, i % 2 ? '#c58d59' : '#b98050', { y: (i + 1) * h - 0.08, ry: a });
    f.ajoute(nez, MARINE, { y: i * h, ry: a });
    // Garde-corps, à partir de la deuxième marche
    if (i < 1) continue;
    const q = main(i + 0.5);
    f.ajoute(forme.cylindre(0.022, 0.022, 0.86, 6), '#2f4778', { x: q.x, y: (i + 1) * h + 0.43, z: q.z });
    if (i === n - 1) continue;
    const b = main(i + 1.5);
    const d = b.clone().sub(q);
    const long = d.length();
    const rot = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.divideScalar(long)));
    e.ajoute(forme.cylindre(0.045, 0.045, 1, 8), LAITON, { x: (q.x + b.x) / 2, y: (q.y + b.y) / 2 + 0.14, z: (q.z + b.z) / 2, rx: rot.x, ry: rot.y, rz: rot.z, sy: long + 0.03 });
  }

  // Sens interdit devant la première marche, entre deux poteaux
  const Z = E.z + r1 + 0.32;
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.cylindre(0.05, 0.06, 0.95, 10), BOIS_CLAIR, { x: E.x + c * 0.66, y: 0.48, z: Z });
    s.dur.ajoute(forme.cylindre(0.17, 0.2, 0.09, 16), MARINE, { x: E.x + c * 0.66, y: 0.045, z: Z });
    s.dur.ajoute(forme.sphere(0.085, 10), LAITON, { x: E.x + c * 0.66, y: 0.99, z: Z });
  }
  for (const y of [0.42, 0.78]) s.dur.ajoute(forme.boite(1.3, 0.1, 0.05, 0.02, 1), y > 0.5 ? '#fffaf0' : '#e2675a', { x: E.x, y, z: Z });
  const pan = s.dur.repere({ x: E.x, y: 0.78, z: Z + 0.06 });
  pan.ajoute(forme.cylindre(0.38, 0.38, 0.05, 32), '#fffaf0', { rx: Math.PI / 2 });
  s.fin.ajoute(forme.cylindre(0.335, 0.335, 0.02, 32), '#d9483f', { x: E.x, y: 0.78, z: Z + 0.095, rx: Math.PI / 2 });
  s.fin.ajoute(forme.boite(0.44, 0.12, 0.02, 0.01, 1), '#fffaf0', { x: E.x, y: 0.78, z: Z + 0.11 });

  // Une lanterne et un cordage au mur
  const la = tourne(s, auMur(-0.28, 2.5));
  la.dur.ajoute(forme.boite(0.06, 0.06, 0.3, 0.02, 1), '#2f4778', { y: 0.32, z: 0.14 });
  la.dur.ajoute(forme.cylindre(0.04, 0.17, 0.12, 12), MARINE, { y: 0.2, z: 0.27 });
  la.ampoule.ajoute(forme.cylindre(0.12, 0.1, 0.26, 12), ['#ffe2a0', '#fff6da'], { z: 0.27 });
  la.dur.ajoute(forme.cylindre(0.13, 0.13, 0.05, 12), MARINE, { y: -0.15, z: 0.27 });
  const co = tourne(s, auMur(-1.2, 1.95));
  co.dur.ajoute(forme.cylindre(0.035, 0.035, 0.16, 8), LAITON, { y: 0.3, z: 0.07, rx: Math.PI / 2 });
  for (const [k, z] of [[0.3, 0.06], [0.26, 0.1], [0.33, 0.12]]) co.dur.ajoute(forme.tore(k, 0.035, 26), CORDE, { y: 0.02 - (k - 0.3), z, sy: 1.12 });

  paillasson(s, PROF - 0.75);
  return lieu({
    id: 'phare', surface: 'pierre', p, ch, L: PROF, PROF, sieges: [], points: [], vitres: [vitre], largeur: 6,
    obstacles: [
      { type: 'rond', x: E.x, z: E.z, r: r1 + 0.05 },
      { type: 'boite', x0: E.x - 0.8, x1: E.x + 0.8, z0: E.z, z1: Z + 0.12 },
    ],
    interdit: (x, z) => Math.hypot(x, z - R) > R - 0.42,
  });
}
