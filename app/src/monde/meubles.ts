/** Meubles des intérieurs. Partagés par les lieux qu'on visite et par les décors des applis. */
import * as THREE from 'three';
import { BOIS, BOIS_CLAIR, ampoules, type Site } from './batiments';
import type { Obstacle } from './chemin';
import { courber } from './courbure';
import { forme, type Couleur, type Pose } from './lot';
import { Affiche } from './panneaux';
import { toile } from './piece';
import type { Siege } from './types';

export const CASSETTES = ['#e0544e', '#f2b53a', '#4aa79c', '#7f94ea', '#e58fb0', '#6fae52', '#8a6bc4', '#e88a4a', '#fff0d2'];

/** Même site, dans un repère tourné ou déplacé. `pose` reste dans le repère de la pièce. */
export function tourne(s: Site, p: Pose): Site {
  return { ...s, dur: s.dur.repere(p), fin: s.fin.repere(p), vitre: s.vitre.repere(p), ampoule: s.ampoule.repere(p) };
}

export function plante(s: Site, x: number, z: number, k = 1) {
  const p = tourne(s, { x, z, s: k });
  p.dur.ajoute(forme.cylindre(0.26, 0.19, 0.4, 16), ['#b8613f', '#d9825a'], { y: 0.2 });
  p.dur.ajoute(forme.cylindre(0.29, 0.29, 0.09, 16), '#e39a70', { y: 0.4 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const h = 0.6 + (i % 3) * 0.2;
    p.dur.ajoute(forme.sphere(0.16, 9), ['#3f8f4a', '#79c65c'], { x: Math.sin(a) * 0.23, y: h, z: Math.cos(a) * 0.23, sx: 0.55, sy: 1.7, sz: 0.3, ry: a, rx: 0.45 });
  }
}

export function tapisRond(s: Site, x: number, z: number, r: number, tons: string[]) {
  s.tapis({ x, z, r });
  tons.forEach((t, i) => s.fin.ajoute(forme.cylindre(1, 1, 0.02, 40), t, { x, y: 0.012 + i * 0.006, z, sx: r * (1 - i / tons.length), sz: r * (1 - i / tons.length) }));
}

/** Une rangée de tranches de cassettes, comme dans la vitrine du vidéoclub. */
export function rangee(s: Site, x0: number, x1: number, y: number, z: number, graine: number, pas = 0.17, tons: readonly string[] = CASSETTES) {
  const n = Math.floor((x1 - x0) / pas);
  for (let i = 0; i < n; i++) {
    const v = (i * 7 + graine * 5) % 11;
    if (v === 4) continue;
    const h = 0.36 - (v % 3) * 0.03;
    s.fin.ajoute(forme.boite(pas * 0.84, h, 0.2, 0.02, 1), tons[(i * 3 + graine * 4 + v) % tons.length], { x: x0 + (i + 0.5) * pas, y: y + h / 2, z, rz: v === 7 ? 0.14 : 0 });
    if (v % 2) s.fin.ajoute(forme.boite(pas * 0.6, 0.1, 0.02, 0.01, 1), '#fff6e2', { x: x0 + (i + 0.5) * pas, y: y + h * 0.6, z: z + 0.1, rz: v === 7 ? 0.14 : 0 });
  }
}

export function etagere(s: Site, x: number, l: number, h: number, etages: number, graine: number, ton: Couleur = BOIS_CLAIR) {
  s.dur.ajoute(forme.boite(l, h, 0.1, 0.04), '#6b4630', { x, y: h / 2, z: 0.12 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.boite(0.12, h + 0.08, 0.46, 0.04), ton, { x: x + c * (l / 2), y: h / 2, z: 0.3 });
  s.dur.ajoute(forme.boite(l + 0.24, 0.14, 0.52, 0.05), ton, { x, y: h + 0.06, z: 0.3 });
  const pas = (h - 0.2) / etages;
  for (let i = 0; i < etages; i++) {
    const y = 0.16 + i * pas;
    s.dur.ajoute(forme.boite(l, 0.08, 0.44, 0.03, 1), ton, { x, y, z: 0.3 });
    rangee(s, x - l / 2 + 0.12, x + l / 2 - 0.12, y + 0.04, 0.36, graine + i);
  }
}

/** Télé à tube : poser `neige` (ou une autre image) devant le cadre. */
export function tele(s: Site, y: number) {
  s.dur.ajoute(forme.boite(1.15, 0.92, 0.7, 0.16), ['#a9623b', '#cd8553'], { y: y + 0.46 });
  s.fin.ajoute(forme.boite(0.84, 0.68, 0.06, 0.14), '#33262a', { x: -0.1, y: y + 0.48, z: 0.34 });
  for (let i = 0; i < 2; i++) s.fin.ajoute(forme.cylindre(0.055, 0.055, 0.06, 12), '#fff0d2', { x: 0.45, y: y + 0.64 - i * 0.18, z: 0.36, rx: Math.PI / 2 });
  for (const c of [-1, 1]) {
    s.fin.ajoute(forme.cylindre(0.014, 0.014, 0.5, 6), '#8d8d96', { x: c * 0.16, y: y + 1.12, rz: -c * 0.55 });
    s.fin.ajoute(forme.sphere(0.035, 8), '#e0544e', { x: c * 0.29, y: y + 1.33 });
  }
}

export function fauteuil(s: Site, x: number, z: number, dir: number, places: number, ton: [string, string], obstacles: Obstacle[], sieges: Siege[]) {
  const l = places * 0.86;
  const f = tourne(s, { x, z, ry: dir });
  f.dur.ajoute(forme.boite(l, 0.24, 0.74, 0.1), ton, { y: 0.17, z: 0.04 });
  f.dur.ajoute(forme.boite(l + 0.24, 0.74, 0.26, 0.13), ton, { y: 0.44, z: -0.36 });
  for (const c of [-1, 1]) f.dur.ajoute(forme.boite(0.24, 0.42, 0.84, 0.12), ton, { x: c * (l / 2 + 0.06), y: 0.28 });
  for (let i = 0; i < places; i++) {
    const dx = (i - (places - 1) / 2) * 0.86;
    f.fin.ajoute(forme.boite(0.78, 0.1, 0.62, 0.05), ton[1], { x: dx, y: 0.3, z: 0.08 });
    sieges.push({ x: x + Math.cos(dir) * dx + Math.sin(dir) * 0.06, z: z - Math.sin(dir) * dx + Math.cos(dir) * 0.06, dir, y: 0.35 });
  }
  const cote = Math.abs(Math.sin(dir));
  const dx = (l / 2 + 0.14) * (1 - cote) + 0.46 * cote;
  const dz = (l / 2 + 0.14) * cote + 0.46 * (1 - cote);
  obstacles.push({ type: 'boite', x0: x - dx, x1: x + dx, z0: z - dz, z1: z + dz });
}

export function lampadaire(s: Site, x: number, z: number, ton = '#ffe2a0') {
  s.dur.ajoute(forme.cylindre(0.2, 0.24, 0.07, 18), BOIS, { x, y: 0.04, z });
  s.dur.ajoute(forme.cylindre(0.035, 0.035, 1.6, 8), BOIS, { x, y: 0.84, z });
  s.ampoule.ajoute(forme.cylindre(0.19, 0.34, 0.42, 18), [ton, '#fff6da'], { x, y: 1.72, z });
}

/** Fenêtre vue de l'intérieur : la vitre prend la couleur du ciel. */
export function fenetre(s: Site, x: number, y: number, l: number, h: number, rideau: [string, string]): THREE.MeshBasicMaterial {
  const vue = toile(128, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#8fd2f5');
    g.addColorStop(1, '#e8f8fd');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#ffffff';
    for (const [cx, cy, r] of [[34, 40, 12], [48, 36, 15], [62, 41, 11], [98, 62, 9], [108, 60, 11]]) {
      c.beginPath();
      c.arc(cx, cy, r, 0, 7);
      c.fill();
    }
    for (const [cx, cy, r, t] of [[20, 142, 46, '#7cc25a'], [96, 150, 58, '#93d268']] as const) {
      c.fillStyle = t;
      c.beginPath();
      c.arc(cx, cy, r, 0, 7);
      c.fill();
    }
  }, 1, 1);
  const mat = courber(new THREE.MeshBasicMaterial({ map: vue }));
  s.pose(new THREE.Mesh(new THREE.PlaneGeometry(l, h), mat), x, y, 0.09);
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.12, h + 0.24, 0.16, 0.04), '#fff6e2', { x: x + (c * (l + 0.1)) / 2, y, z: 0.1 });
    s.dur.ajoute(forme.boite(l + 0.24, 0.12, 0.16, 0.04), '#fff6e2', { x, y: y + (c * (h + 0.1)) / 2, z: 0.1 });
    for (let i = 0; i < 3; i++) s.dur.ajoute(forme.cylindre(0.09, 0.12, h + 0.42, 10), rideau, { x: x + c * (l / 2 + 0.06 + i * 0.15), y: y - 0.06, z: 0.24 + (i % 2) * 0.05 });
  }
  s.fin.ajoute(forme.boite(0.05, h, 0.05, 0.02, 1), '#fff6e2', { x, y, z: 0.12 });
  s.fin.ajoute(forme.boite(l, 0.05, 0.05, 0.02, 1), '#fff6e2', { x, y, z: 0.12 });
  s.dur.ajoute(forme.boite(l + 0.5, 0.1, 0.34, 0.04), BOIS_CLAIR, { x, y: y - h / 2 - 0.14, z: 0.2 });
  s.dur.ajoute(forme.cylindre(0.045, 0.045, l + 1.1, 10), '#d9a441', { x, y: y + h / 2 + 0.22, z: 0.28, rz: Math.PI / 2 });
  for (const c of [-1, 1]) s.dur.ajoute(forme.sphere(0.09, 10), '#f0c05c', { x: x + c * (l / 2 + 0.56), y: y + h / 2 + 0.22, z: 0.28 });
  return mat;
}

/** Écran animé : neige de télé cathodique, redessinée 14 fois par seconde. */
export function neige(l: number, h: number): { mesh: THREE.Mesh; maj: (t: number) => void } {
  const L = 64;
  const H = Math.max(1, Math.round((L * h) / l));
  const cv = document.createElement('canvas');
  cv.width = L;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(L, H);
  const px = img.data;
  const masque = new Float32Array(L * H);
  for (let y = 0; y < H; y++) {
    const ny = (y / (H - 1 || 1)) * 2 - 1;
    const ligne = y % 2 ? 0.87 : 1;
    for (let x = 0; x < L; x++) {
      const nx = (x / (L - 1 || 1)) * 2 - 1;
      const bord = Math.max(0.68, 1 - (nx * nx + ny * ny) * 0.18);
      masque[y * L + x] = ligne * bord;
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  let der = -1;
  const maj = (t: number) => {
    const k = Math.floor(t * 14);
    if (k === der) return;
    der = k;
    let graine = (Math.imul(k + 1, 2654435761) ^ 0x9e3779b9) >>> 0 || 1;
    const bande = (((t * 0.45) % 1) + 1) % 1 * H;
    for (let y = 0; y < H; y++) {
      let dy = Math.abs(y - bande);
      if (dy > H / 2) dy = H - dy;
      const balayage = dy < 3.5 ? (1 - dy / 3.5) * 34 : 0;
      const base = y * L;
      for (let x = 0; x < L; x++) {
        graine ^= graine << 13;
        graine ^= graine >>> 17;
        graine ^= graine << 5;
        const r = graine >>> 24;
        const lum = Math.max(18, Math.min(250, ((r - 128) * 1.38 + 132 + balayage) * masque[base + x]));
        const p = (base + x) * 4;
        px[p] = Math.min(255, lum * 0.94);
        px[p + 1] = Math.min(255, lum * 0.98);
        px[p + 2] = Math.min(255, lum * 1.04);
        px[p + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    tex.needsUpdate = true;
  };
  maj(0);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(l, h), courber(new THREE.MeshBasicMaterial({ map: tex })));
  return { mesh, maj };
}

/** Écran animé : amorce de film « 3, 2, 1 », redessinée une fois par seconde. */
export function amorce(l: number, h: number): { mesh: THREE.Mesh; maj: (t: number) => void } {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = Math.round((256 * h) / l);
  const c = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  let der = -1;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(l, h), courber(new THREE.MeshBasicMaterial({ map: tex })));
  return {
    mesh,
    maj: (t) => {
      const k = Math.floor(t * 4) % 12;
      if (k === der) return;
      der = k;
      const H = cv.height;
      const u = ((k % 4) + 1) / 4;
      c.fillStyle = '#f3e6c6';
      c.fillRect(0, 0, 256, H);
      c.fillStyle = 'rgba(120,90,60,.28)';
      c.beginPath();
      c.moveTo(128, H / 2);
      c.arc(128, H / 2, 260, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2);
      c.fill();
      c.strokeStyle = '#5b4030';
      c.lineWidth = 4;
      for (const r of [0.3, 0.37]) {
        c.beginPath();
        c.arc(128, H / 2, H * r, 0, 7);
        c.stroke();
      }
      c.fillStyle = '#4a3226';
      c.font = `600 ${H * 0.46}px "Fredoka", system-ui`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(3 - Math.floor(k / 4)), 128, H * 0.53);
      tex.needsUpdate = true;
    },
  };
}

export function cadreAffiche(s: Site, n: number, x: number, y: number, l: number, incline = 0): Affiche {
  const a = new Affiche(n, l, l * 1.5);
  const cadre = new THREE.Mesh(new THREE.PlaneGeometry(l + 0.14, l * 1.5 + 0.14), courber(new THREE.MeshLambertMaterial({ color: '#d9a441' })));
  s.pose(cadre, x, y, 0.07);
  s.pose(a.mesh, x, y, 0.09);
  cadre.rotation.z = a.mesh.rotation.z = incline;
  a.mesh.userData.cadre = cadre;
  return a;
}

/** Une cassette debout, jaquette vers +z, légèrement penchée. `y` : son pied. */
export function cassetteDebout(s: Site, x: number, y: number, z: number): Affiche {
  const l = 0.46;
  const h = l * 1.5;
  const a = new Affiche(0, l, h);
  const boitier = new THREE.Mesh(forme.boite(l + 0.1, h + 0.1, 0.12, 0.03), courber(new THREE.MeshLambertMaterial({ color: '#fff6e2' })));
  boitier.castShadow = true;
  const rx = -0.2;
  s.pose(boitier, x, y + h / 2 + 0.05, z, rx);
  s.pose(a.mesh, x, y + h / 2 + 0.05 + Math.sin(-rx) * 0.066, z + Math.cos(rx) * 0.066, rx);
  a.mesh.userData.cadre = boitier;
  return a;
}

/** L'armoire, portes ouvertes sur les tenues. Origine au sol, face vers +z. */
export function armoire(s: Site) {
  const L = 1.9;
  const H = 2.35;
  const ton: Couleur = ['#5f9d8c', '#7fbcaa'];
  s.dur.ajoute(forme.boite(L, H, 0.1, 0.04), '#5b3a28', { y: H / 2 + 0.1, z: -0.36 });
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.12, H, 0.76, 0.05), ton, { x: (c * L) / 2, y: H / 2 + 0.1 });
    s.dur.ajoute(forme.sphere(0.1, 10), BOIS, { x: c * (L / 2 - 0.04), y: 0.08, z: 0.28 });
    // Portes ouvertes en grand
    const p = tourne(s, { x: (c * L) / 2, z: 0.38, ry: c * 1.95 });
    p.dur.ajoute(forme.boite(0.92, H - 0.12, 0.08, 0.05), ton, { x: -c * 0.46, y: H / 2 + 0.1 });
    p.fin.ajoute(forme.boite(0.62, 0.8, 0.1, 0.05), '#94cdbc', { x: -c * 0.46, y: 0.72 });
    p.fin.ajoute(forme.boite(0.62, 0.86, 0.1, 0.05), '#94cdbc', { x: -c * 0.46, y: 1.72 });
    p.dur.ajoute(forme.sphere(0.06, 10), '#f0c05c', { x: -c * 0.82, y: 1.22, z: -c * 0.0 + 0.08 });
  }
  s.dur.ajoute(forme.boite(L + 0.1, 0.16, 0.82, 0.05), ton, { y: 0.2 });
  s.dur.ajoute(forme.boite(L + 0.26, 0.2, 0.94, 0.08), ton, { y: H + 0.14 });
  s.dur.ajoute(forme.arche(1.1, 0.06, 0.16, 0.26), ton, { y: H + 0.2, z: 0.3 });
  s.dur.ajoute(forme.sphere(0.1, 12), '#f0c05c', { y: H + 0.4, z: 0.4 });
  // Tringle et tenues du jeu : gilet, salopette, tablier rayé, manteau
  s.fin.ajoute(forme.cylindre(0.03, 0.03, L - 0.1, 8), '#d9a441', { y: 1.86, z: -0.04, rz: Math.PI / 2 });
  const habits: [string, string][] = [['#7a4a33', '#92593e'], ['#456d98', '#5f8cbc'], ['#d8584f', '#ee7b6c'], ['#b98a3a', '#e0b45c'], ['#6b558c', '#8a72b0']];
  habits.forEach(([a, b], i) => {
    const x = -0.68 + i * 0.34;
    s.fin.ajoute(forme.tore(0.05, 0.012, 10), '#d9a441', { x, y: 1.9, z: -0.02 });
    s.fin.ajoute(forme.boite(0.28, 0.72, 0.24, 0.1), [a, b], { x, y: 1.42, z: 0.0, rz: (i % 2 ? 1 : -1) * 0.03 });
    s.fin.ajoute(forme.sphere(0.1, 10), b, { x, y: 1.74, z: 0.0, sx: 1.5, sy: 0.7 });
    if (i === 2) for (const d of [-0.07, 0.03]) s.fin.ajoute(forme.boite(0.04, 0.66, 0.26, 0.01, 1), '#fff6e2', { x: x + d, y: 1.42 });
    if (i === 1) s.fin.ajoute(forme.boite(0.14, 0.12, 0.26, 0.02, 1), '#ffe08a', { x, y: 1.48 });
  });
  // Tiroirs du bas : béret, casquette, cartons à chapeau
  s.dur.ajoute(forme.boite(L - 0.14, 0.08, 0.66, 0.03, 1), ton, { y: 0.78 });
  s.fin.ajoute(forme.cylindre(0.24, 0.24, 0.32, 18), ['#e58fb0', '#f6b7cd'], { x: -0.5, y: 0.98 + -0.02, z: 0.04, sy: 0.5 });
  s.fin.ajoute(forme.sphere(0.2, 14), '#8f2f3c', { x: 0.02, y: 0.88, z: 0.1, sy: 0.45 });
  s.fin.ajoute(forme.sphere(0.2, 14), '#8a6a4c', { x: 0.52, y: 0.88, z: 0.08, sy: 0.5 });
  for (const c of [-1, 1]) {
    s.fin.ajoute(forme.boite(0.8, 0.36, 0.08, 0.04), '#94cdbc', { x: c * 0.44, y: 0.5, z: 0.34 });
    s.fin.ajoute(forme.sphere(0.045, 10), '#f0c05c', { x: c * 0.44, y: 0.5, z: 0.4 });
  }
  // Carton posé sur l'armoire
  s.dur.ajoute(forme.cylindre(0.28, 0.28, 0.3, 20), ['#f2b53a', '#ffd36b'], { x: -0.55, y: H + 0.4 });
  s.dur.ajoute(forme.cylindre(0.31, 0.31, 0.09, 20), '#e0544e', { x: -0.55, y: H + 0.57 });
}

/** Coiffeuse au miroir à ampoules. Origine au sol, au milieu du plateau. */
export function coiffeuse(co: Site) {
  co.dur.ajoute(forme.boite(1.5, 0.12, 0.72, 0.05), BOIS_CLAIR, { y: 0.82 });
  for (const c of [-1, 1]) {
    co.dur.ajoute(forme.boite(0.42, 0.72, 0.62, 0.06), BOIS_CLAIR, { x: c * 0.5, y: 0.42 });
    for (let i = 0; i < 2; i++) co.fin.ajoute(forme.sphere(0.04, 8), '#f0c05c', { x: c * 0.5, y: 0.3 + i * 0.3, z: 0.33 });
  }
  co.dur.ajoute(forme.arche(1.24, 0.78, 0.14, 0.4), BOIS, { y: 0.92, z: -0.26 });
  co.fin.ajoute(forme.arche(0.92, 0.62, 0.04, 0.32), ['#bfe3ea', '#e9f8fa'], { y: 1.02, z: -0.17 });
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    pts.push([Math.cos(a) * 0.54, 1.72 + Math.sin(a) * 0.33, -0.15]);
  }
  for (const c of [-1, 1]) for (const y of [1.18, 1.44]) pts.push([c * 0.54, y, -0.15]);
  ampoules(co, pts, 0.055);
  co.fin.ajoute(forme.cylindre(0.07, 0.07, 0.2, 12), '#e58fb0', { x: -0.46, y: 0.98, z: 0.1 });
  co.fin.ajoute(forme.boite(0.24, 0.05, 0.16, 0.02, 1), '#7f94ea', { x: 0.4, y: 0.91, z: 0.14, ry: 0.4 });
}

/** Lit, tête contre le mur. Comme la coiffeuse, il attend la vente de meubles : posé nulle part pour l'instant. */
export function lit(l: Site) {
  l.dur.ajoute(forme.arche(1.75, 0.95, 0.2, 0.42), BOIS_CLAIR, { z: 0.3 });
  l.dur.ajoute(forme.boite(1.62, 0.34, 2.2, 0.08), BOIS_CLAIR, { y: 0.24, z: 1.42 });
  l.dur.ajoute(forme.boite(1.5, 0.26, 2.1, 0.12), '#fffaf0', { y: 0.46, z: 1.42 });
  l.dur.ajoute(forme.boite(1.02, 0.24, 0.46, 0.12), '#ffffff', { y: 0.66, z: 0.68, rx: -0.2 });
  l.dur.ajoute(forme.boite(1.64, 0.3, 1.5, 0.13), ['#4f8fb8', '#78b4d6'], { y: 0.52, z: 1.78 });
  l.dur.ajoute(forme.boite(1.66, 0.14, 0.3, 0.07), '#fff6e2', { y: 0.65, z: 1.1 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) l.fin.ajoute(forme.cylindre(0.13, 0.13, 0.02, 14), (i + j) % 2 ? '#ffe08a' : '#fffaf0', { x: (i - 1) * 0.46, y: 0.675, z: 1.48 + j * 0.38 });
}

/** Écran de l'ordinateur du bureau : trois icônes et une barre, à l'image de `OrdinateurRetro`. */
function bureauInformatique(): THREE.CanvasTexture {
  return toile(384, 288, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 288);
    g.addColorStop(0, '#8fd8c4');
    g.addColorStop(1, '#5fb7a4');
    c.fillStyle = g;
    c.fillRect(0, 0, 384, 288);
    ['#f7cd67', '#f8a6b2', '#b77dee'].forEach((t, i) => {
      c.fillStyle = t;
      c.beginPath();
      c.roundRect(24, 18 + i * 76, 54, 50, 15);
      c.fill();
      c.fillStyle = '#fffdf7';
      c.fillRect(26, 74 + i * 76, 50, 9);
    });
    // Une fenêtre ouverte, avec ses cinq affiches
    c.fillStyle = '#4c3c33';
    c.beginPath();
    c.roundRect(110, 32, 250, 188, 14);
    c.fill();
    c.fillStyle = '#fbf6ea';
    c.beginPath();
    c.roundRect(114, 36, 242, 180, 11);
    c.fill();
    c.fillStyle = '#2e6d68';
    c.beginPath();
    c.roundRect(114, 36, 242, 34, [11, 11, 0, 0]);
    c.fill();
    c.fillStyle = '#f2b53a';
    c.fillRect(328, 45, 17, 16);
    ['#d18a60', '#6d97c0', '#9880ba', '#e08f9d', '#e8b95a'].forEach((t, i) => {
      c.fillStyle = t;
      c.fillRect(128 + i * 44, 98, 36, 56);
      c.fillStyle = '#e3d7bb';
      c.fillRect(128 + i * 44, 164, 36, 8);
    });
    c.fillStyle = '#f1e8d2';
    c.fillRect(0, 252, 384, 36);
    c.fillStyle = '#f2b53a';
    c.beginPath();
    c.roundRect(8, 257, 84, 26, 8);
    c.fill();
  }, 1, 1);
}

/** Vitre de meuble : presque invisible, avec deux reflets en biais. */
export function verre(l: number, h: number): THREE.Mesh {
  const map = toile(128, Math.round((128 * h) / l), (c) => {
    c.fillStyle = 'rgba(214,240,244,.2)';
    c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    c.fillStyle = 'rgba(255,255,255,.42)';
    for (const [y, e] of [[150, 42], [214, 16]]) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(128, y - 110);
      c.lineTo(128, y - 110 + e);
      c.lineTo(0, y + e);
      c.fill();
    }
  }, 1, 1);
  return new THREE.Mesh(new THREE.PlaneGeometry(l, h), courber(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })));
}

/** Vieil ordinateur crème à tube : boîtier couché, moniteur, clavier et souris. `y` : dessus du bureau. */
export function ordinateur(s: Site, x: number, y: number, z: number) {
  const o = tourne(s, { x, y, z });
  const creme: Couleur = ['#d9cba8', '#f3e8cd'];
  o.dur.ajoute(forme.boite(1.5, 0.26, 0.92, 0.07), creme, { y: 0.13 });
  for (let i = 0; i < 2; i++) o.fin.ajoute(forme.boite(0.42, 0.045, 0.03, 0.01, 1), '#6a5848', { x: 0.42, y: 0.18 - i * 0.09, z: 0.46 });
  o.fin.ajoute(forme.cylindre(0.045, 0.045, 0.04, 14), '#59c9c0', { x: -0.6, y: 0.13, z: 0.46, rx: Math.PI / 2 });
  o.dur.ajoute(forme.boite(0.7, 0.1, 0.6, 0.04), '#cbbb95', { y: 0.31 });
  o.dur.ajoute(forme.boite(1.42, 1.16, 0.62, 0.17), creme, { y: 0.92, z: 0.1 });
  o.dur.ajoute(forme.boite(1.02, 0.86, 0.5, 0.2), '#cbbb95', { y: 0.92, z: -0.32 });
  o.fin.ajoute(forme.boite(1.18, 0.88, 0.05, 0.12), '#4c3c33', { y: 0.97, z: 0.4 });
  o.fin.ajoute(forme.sphere(0.035, 8), '#8ac68a', { x: 0.55, y: 0.44, z: 0.41 });
  s.pose(new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.78), courber(new THREE.MeshBasicMaterial({ map: bureauInformatique() }))), x, y + 0.97, z + 0.432);
  // Clavier et souris
  o.dur.ajoute(forme.boite(1.06, 0.08, 0.36, 0.03), creme, { y: 0.05, z: 0.78 });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) o.fin.ajoute(forme.boite(0.085, 0.04, 0.075, 0.015, 1), (r * 9 + i) % 8 === 5 ? '#fc736d' : '#fffdf7', { x: -0.42 + i * 0.105, y: 0.1, z: 0.68 + r * 0.095 });
  o.dur.ajoute(forme.sphere(0.12, 12), '#f3e8cd', { x: 0.82, y: 0.05, z: 0.76, sx: 0.8, sy: 0.6, sz: 1.15 });
}
