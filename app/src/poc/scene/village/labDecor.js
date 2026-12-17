/**
 * Décors 3D toon pour la page de labo `/lab/villageois` :
 * - Pelouse palette village (b3.html) + règle graduée 1,00 H / 0,55 H / 1,35 H
 * - Plaques de noms au sol sous chaque villageois
 * - Fauteuils de cinéma terracotta (assise 0,30 H, dossier 0,70 H) et salle prune pour « Salle de dos »
 */

import * as THREE from 'three';
import { createStandardMaterial } from '../materialFactory.js';

function toonMat(params) {
  return createStandardMaterial(params, { mode: 'toon' });
}

let cachedGrassTex = null;

function getGrassTexture() {
  if (cachedGrassTex) return cachedGrassTex;
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  // Palette pelouse b3.html (#7BC952 / #68B643 / #8AD662)
  ctx.fillStyle = '#7BC952';
  ctx.fillRect(0, 0, S, S);

  const drawTuft = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.85, y + r * 0.65);
    ctx.lineTo(x - r * 0.85, y + r * 0.65);
    ctx.closePath();
    ctx.fill();
  };

  drawTuft(32, 34, 15, '#68B643');
  drawTuft(96, 98, 15, '#68B643');
  drawTuft(96, 34, 11, '#8AD662');
  drawTuft(32, 98, 11, '#8AD662');

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedGrassTex = tex;
  return tex;
}

/**
 * Pelouse verte douce façon village (b3.html) recevant les ombres portées douces.
 */
export function buildGrassGround(radius = 8) {
  const geo = new THREE.CircleGeometry(radius, 48);
  const mat = new THREE.MeshStandardMaterial({
    map: getGrassTexture(),
    roughness: 0.96,
    metalness: 0.0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.002;
  mesh.receiveShadow = true;
  mesh.name = 'pelouse';
  return mesh;
}

/**
 * Disque d'ombre douce posé au sol sous un villageois.
 */
export function buildContactShadow(radius = 0.23) {
  const geo = new THREE.CircleGeometry(radius, 20);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x2b3d59,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.002;
  return mesh;
}

/**
 * Panneau de règle de gabarit derrière le line-up :
 * traits nets à 0,00 H, 0,55 H (bas du crâne), 1,00 H (sommet du crâne) et 1,35 H (max oreilles).
 */
export function buildHeightRuler(width = 3.2) {
  const height = 1.5;
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Fond parchemin crème semi-transparent
  ctx.fillStyle = 'rgba(250, 248, 242, 0.88)';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#BFB6A3';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  const yFromH = (hVal) => H - (hVal / height) * H;

  // Grille fine tous les 0,10 H
  ctx.strokeStyle = 'rgba(43, 61, 89, 0.10)';
  ctx.lineWidth = 2;
  for (let h = 0.1; h <= 1.4; h += 0.1) {
    const y = yFromH(h);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Bandes clés du gabarit
  const markers = [
    { h: 1.35, label: '1,35 H · Max oreilles', color: '#8A9BB0', dash: [10, 10], width: 3 },
    { h: 1.0, label: '1,00 H · Sommet crâne joueur', color: '#2F6C47', dash: [], width: 6 },
    { h: 7 / 9, label: '7/9 H · Crâne Boby', color: '#8C1C1C', dash: [8, 8], width: 4 },
    { h: 0.55, label: '0,55 H · Bas crâne joueur', color: '#D86F54', dash: [14, 8], width: 5 },
    { h: 0.25, label: '0,25 H · Bassin', color: 'rgba(43, 61, 89, 0.35)', dash: [6, 8], width: 2 },
  ];

  ctx.font = '700 22px Fredoka, Nunito, sans-serif';
  ctx.textBaseline = 'bottom';

  for (const m of markers) {
    const y = yFromH(m.h);
    ctx.save();
    ctx.strokeStyle = m.color;
    ctx.lineWidth = m.width;
    ctx.setLineDash(m.dash);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = m.color;
    ctx.textAlign = 'left';
    ctx.fillText(m.label, 18, y - 6);
    ctx.textAlign = 'right';
    ctx.fillText(`${m.h.toFixed(2).replace('.', ',')} H`, W - 18, y - 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  mesh.position.set(0, height * 0.5, -0.42);
  mesh.name = 'regle_gabarit';
  return mesh;
}

/**
 * Étiquette lisible posée au sol devant/sous les pieds d'un villageois.
 */
export function buildFloorLabel(title, subtitle = '') {
  const W = 256;
  const H = 96;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Pilule crème b3.html
  ctx.fillStyle = '#FAF8F2';
  ctx.strokeStyle = '#2B3D59';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(8, 8, W - 16, H - 16, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2B3D59';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 32px Fredoka, Nunito, sans-serif';
  ctx.fillText(title, W / 2, subtitle ? 37 : 48);

  if (subtitle) {
    ctx.fillStyle = '#55657D';
    ctx.font = '600 18px Nunito, sans-serif';
    ctx.fillText(subtitle, W / 2, 66);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.17),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2 + 0.35;
  mesh.position.set(0, 0.03, 0.29);
  return mesh;
}

/**
 * Fauteuil de cinéma toon terracotta (assise 0,30 H, dossier 0,70 H, conforme gabarit §8).
 * Le spectateur assis regarde vers -Z (vers l'écran) ; la caméra regarde depuis +Z (vue de dos).
 */
export function buildCinemaArmchair() {
  const group = new THREE.Group();
  const seatMat = toonMat({ color: '#D86F54' });
  const sideMat = toonMat({ color: '#A84932' });
  const baseMat = toonMat({ color: '#2B2340' });

  // Socle
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.36), baseMat);
  base.position.set(0, 0.12, 0);
  group.add(base);

  // Coussin d'assise à y = 0.30 H
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.42), seatMat);
  cushion.position.set(0, 0.26, -0.02);
  group.add(cushion);

  // Dossier arrondi jusqu'à 0.70 H (côté +Z pour le spectateur qui regarde -Z)
  const backMain = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.10), seatMat);
  backMain.position.set(0, 0.48, 0.16);
  group.add(backMain);

  const backTop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.48, 12), seatMat);
  backTop.rotation.z = Math.PI / 2;
  backTop.position.set(0, 0.70, 0.16);
  group.add(backTop);

  // Accoudoirs
  const armGeo = new THREE.BoxGeometry(0.08, 0.18, 0.40);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, sideMat);
    arm.position.set(sx * 0.26, 0.35, 0.0);
    group.add(arm);
  }

  return group;
}

/**
 * Décor minimal de la grande salle de cinéma vue de dos (palette salle 3 de b3.html).
 */
export function buildCinemaRoomBackdrop() {
  const group = new THREE.Group();
  group.name = 'salle_cinema_decor';

  // Sol sombre prune
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    toonMat({ color: '#3A2E4F' }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.002;
  group.add(floor);

  // Mur du fond
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 6),
    toonMat({ color: '#4E3B6B' }),
  );
  wall.position.set(0, 2.8, -4.4);
  group.add(wall);

  // Cadre & écran lumineux au loin
  const frame = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.7),
    new THREE.MeshBasicMaterial({ color: '#2B2340' }),
  );
  frame.position.set(0, 2.05, -4.35);
  group.add(frame);

  // Image douce sur l'écran (coucher de soleil chaud façon b3.html)
  const sc = document.createElement('canvas');
  sc.width = 512;
  sc.height = 256;
  const ctx = sc.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#F7B98B');
  g.addColorStop(1, '#FBD3A4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#FFE9A8';
  ctx.beginPath();
  ctx.arc(360, 110, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9B7BC4';
  ctx.fillRect(40, 180, 44, 76);
  ctx.fillRect(92, 150, 54, 106);
  ctx.fillRect(280, 165, 48, 91);
  ctx.fillRect(340, 138, 60, 118);
  ctx.fillRect(410, 174, 52, 82);

  const screenTex = new THREE.CanvasTexture(sc);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 2.35),
    new THREE.MeshBasicMaterial({ map: screenTex }),
  );
  screen.position.set(0, 2.05, -4.32);
  group.add(screen);

  // Rideaux terracotta de chaque côté de l'écran
  const curtainMat = toonMat({ color: '#D86F54' });
  const curtainGeo = new THREE.BoxGeometry(0.9, 3.6, 0.25);
  for (const sx of [-1, 1]) {
    const c = new THREE.Mesh(curtainGeo, curtainMat);
    c.position.set(sx * 3.15, 2.0, -4.2);
    group.add(c);
  }

  return group;
}
