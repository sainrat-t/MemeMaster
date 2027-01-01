/**
 * Objets tenus dans la main droite des villageois (§7, §8, gabarit §8) :
 *   - 'popcorn'  : pot rayé rouge et crème rempli de pop-corn doré
 *   - 'ticket'   : billet de cinéma doré « CINÉMA · PLACE »
 *   - 'cassette' : mini cassette VHS à l'échelle 0,25 H
 *
 * Sculptés dans le même style « Vinyle doux + contours bruns » via villageMaterials.js.
 */

import * as THREE from 'three';
import { objetCommun, OBJETS_COMMUNS } from './objetsCommuns.js';
import { objetPnj } from './pnj.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

export const OBJETS_CATALOG = [
  { id: null, nom: 'Aucun', indice: 'Mains libres' },
  { id: 'popcorn', nom: 'Pop-corn', indice: 'Pot sucré' },
  { id: 'ticket', nom: 'Ticket', indice: 'Place dorée' },
  { id: 'cassette', nom: 'Cassette VHS', indice: 'Mini VHS' },
  ...OBJETS_COMMUNS.map(({ id, nom, indice }) => ({ id, nom, indice, rarete: 'commun' })),
];

const propTexCache = new Map();

function getPopcornCupTexture() {
  if (propTexCache.has('popcorn_cup')) return propTexCache.get('popcorn_cup');
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Rayures verticales rouge terracotta #D86F54 / crème #FFFDF6 (palette b3.html)
  const stripeW = 32;
  for (let x = 0; x < W; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? '#D86F54' : '#FFFDF6';
    ctx.fillRect(x, 0, stripeW, H);
  }
  // Bande crème supérieure et petit médaillon central
  ctx.fillStyle = '#E8A825';
  ctx.fillRect(0, 0, W, 18);

  const cx = W / 2;
  ctx.fillStyle = '#FFFDF6';
  ctx.strokeStyle = '#543728';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(cx - 56, 86, 112, 76, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#D86F54';
  ctx.font = 'bold 26px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POP', cx, 125);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  propTexCache.set('popcorn_cup', tex);
  return tex;
}

function getTicketTexture() {
  if (propTexCache.has('ticket_cinema')) return propTexCache.get('ticket_cinema');
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Billet doré vintage
  ctx.fillStyle = '#F7DC94';
  ctx.fillRect(0, 0, W, H);

  // Double cadre interne brun chaud
  ctx.strokeStyle = '#7A4E28';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, W - 36, H - 36);
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, W - 64, H - 64);

  // Pointillés de détachement à gauche
  ctx.strokeStyle = '#9C6834';
  ctx.lineWidth = 5;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(118, 22);
  ctx.lineTo(118, H - 22);
  ctx.stroke();
  ctx.setLineDash([]);

  // Étoile & mention CINÉMA
  ctx.fillStyle = '#5A361A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px Fredoka, Nunito, sans-serif';
  ctx.fillText('CINÉMA', 298, 102);
  ctx.fillStyle = '#B85A34';
  ctx.font = 'bold 26px Fredoka, Nunito, sans-serif';
  ctx.fillText('★  PLACE N° 042  ★', 298, 160);

  // Souche gauche
  ctx.save();
  ctx.translate(68, H / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#7A4E28';
  ctx.font = 'bold 26px Fredoka, Nunito, sans-serif';
  ctx.fillText('SALLE 1', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  propTexCache.set('ticket_cinema', tex);
  return tex;
}

function getCassetteLabelTexture() {
  if (propTexCache.has('vhs_mini')) return propTexCache.get('vhs_mini');
  const W = 512;
  const H = 320;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Coque VHS gris ardoise foncé
  ctx.fillStyle = '#2B303A';
  ctx.fillRect(0, 0, W, H);

  // Fenêtre centrale avec 2 bobines blanches
  ctx.fillStyle = '#181C24';
  ctx.beginPath();
  ctx.roundRect(68, 128, 376, 108, 16);
  ctx.fill();

  for (const rx of [146, 366]) {
    ctx.fillStyle = '#E8EEF5';
    ctx.beginPath();
    ctx.arc(rx, 182, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2B303A';
    ctx.beginPath();
    ctx.arc(rx, 182, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grande étiquette crème + bande terracotta FilmIsland en haut
  ctx.fillStyle = '#FAF5E6';
  ctx.beginPath();
  ctx.roundRect(54, 24, 404, 86, 10);
  ctx.fill();
  ctx.fillStyle = '#D86F54';
  ctx.fillRect(54, 24, 404, 24);
  ctx.fillStyle = '#E8A825';
  ctx.fillRect(54, 48, 404, 8);

  ctx.fillStyle = '#2B3D59';
  ctx.font = 'bold 30px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FILMISLAND · VHS', W / 2, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  propTexCache.set('vhs_mini', tex);
  return tex;
}

function buildPopcorn() {
  const group = new THREE.Group();
  group.name = 'objet_popcorn';

  // Gobelet légèrement évasé (Lathe du bas vers le haut pour normales sortantes !)
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.046, 0.0),
    new THREE.Vector2(0.062, 0.142),
    new THREE.Vector2(0.056, 0.146),
    new THREE.Vector2(0.0, 0.140),
  ];
  const cupGeo = new THREE.LatheGeometry(pts, 20, -Math.PI, Math.PI * 2);
  const cupMat = createVillageMaterial({ map: getPopcornCupTexture() });
  const cup = createSculptMesh(cupGeo, cupMat, { outline: 0.0046 });
  group.add(cup);

  // Grappe dodue de grains de pop-corn débordant du haut
  const kernelMat1 = createVillageMaterial({ color: '#FEF4D6' });
  const kernelMat2 = createVillageMaterial({ color: '#F6DC8C' });
  const kGeo = new THREE.SphereGeometry(0.024, 10, 8);
  const puffs = [
    [0.0, 0.162, 0.0, 1.15, 0],
    [-0.032, 0.152, 0.022, 0.96, 1],
    [0.034, 0.154, 0.020, 0.98, 0],
    [-0.028, 0.150, -0.026, 0.92, 0],
    [0.030, 0.148, -0.024, 0.95, 1],
    [0.0, 0.154, 0.036, 0.92, 1],
    [0.0, 0.150, -0.034, 0.90, 0],
    [-0.015, 0.174, 0.010, 0.86, 1],
    [0.018, 0.172, -0.008, 0.84, 0],
  ];
  for (const [x, y, z, sc, mIdx] of puffs) {
    const k = createSculptMesh(kGeo, mIdx === 0 ? kernelMat1 : kernelMat2, { outline: 0.0036 });
    k.position.set(x, y, z);
    k.scale.setScalar(sc);
    group.add(k);
  }

  // Centre vertical sur la main droite
  group.position.set(0, -0.04, 0.03);
  return group;
}

function buildTicket() {
  const group = new THREE.Group();
  group.name = 'objet_ticket';

  const edgeMat = createVillageMaterial({ color: '#E3BF6B' });
  const faceMat = createVillageMaterial({ map: getTicketTexture() });
  const ticketGeo = new THREE.BoxGeometry(0.145, 0.082, 0.009);
  const ticket = createSculptMesh(
    ticketGeo,
    [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, faceMat],
    { outline: 0.0034 },
  );
  // Tenu bien visible en biais vers le spectateur (comme sur les planches 1 & 2)
  ticket.position.set(-0.02, 0.025, 0.022);
  ticket.rotation.z = 0.24;
  ticket.rotation.y = 0.18;
  group.add(ticket);

  return group;
}

function buildCassette() {
  const group = new THREE.Group();
  group.name = 'objet_cassette';

  // Échelle exacte du gabarit §8 : 0,25 H de long !
  const bodyMat = createVillageMaterial({ color: '#2B303A' });
  const frontMat = createVillageMaterial({ map: getCassetteLabelTexture() });
  const vhsGeo = new THREE.BoxGeometry(0.245, 0.148, 0.034);
  const vhs = createSculptMesh(
    vhsGeo,
    [bodyMat, bodyMat, bodyMat, bodyMat, frontMat, bodyMat],
    { outline: 0.0042 },
  );
  vhs.position.set(-0.045, 0.035, 0.032);
  vhs.rotation.z = 0.16;
  vhs.rotation.y = 0.24;
  group.add(vhs);

  return group;
}

function getTelephoneScreenTexture() {
  if (propTexCache.has('telephone_ecran')) return propTexCache.get('telephone_ecran');
  const W = 128;
  const H = 224;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Fond lagon Île C avec silhouette douce du village
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1f7a87');
  g.addColorStop(0.68, '#46b5b8');
  g.addColorStop(1, '#266875');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Silhouette collines + cinéma en bas
  ctx.fillStyle = 'rgba(20, 62, 72, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.72);
  ctx.quadraticCurveTo(W * 0.5, H * 0.62, W, H * 0.7);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  // Îlot en haut + horloge blanche
  ctx.fillStyle = '#2c1e18';
  ctx.beginPath();
  ctx.roundRect(W * 0.34, 8, W * 0.32, 9, 5);
  ctx.fill();

  ctx.fillStyle = '#fff9ee';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('14:20', W * 0.5, 48);

  // Grille d'icônes d'applis colorées (2 rangées de 3 + dock)
  const couleurs = ['#e8655c', '#f2b749', '#5cb870', '#5b9ae6', '#a47be6', '#f288a8'];
  for (let i = 0; i < 6; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    ctx.fillStyle = couleurs[i];
    ctx.beginPath();
    ctx.roundRect(14 + col * 36, 72 + row * 38, 28, 28, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(28 + col * 36, 86 + row * 38, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dock + barre d'accueil
  ctx.fillStyle = 'rgba(255, 250, 240, 0.25)';
  ctx.beginPath();
  ctx.roundRect(12, 168, W - 24, 34, 12);
  ctx.fill();
  ctx.fillStyle = '#fff9ee';
  ctx.beginPath();
  ctx.roundRect(W * 0.32, H - 12, W * 0.36, 4, 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  propTexCache.set('telephone_ecran', tex);
  return tex;
}

/**
 * Construit le téléphone portable 3D du joueur (hors vestiaire : utilisé pour l'animation d'ouverture).
 * @returns {THREE.Group}
 */
export function buildTelephone() {
  const group = new THREE.Group();
  group.name = 'objet_telephone';

  const coqueMat = createVillageMaterial({ color: '#45b5b8' });
  const trancheMat = createVillageMaterial({ color: '#3b2a22' });
  const ecranMat = new THREE.MeshBasicMaterial({ map: getTelephoneScreenTexture() });
  const lentilleMat = createVillageMaterial({ color: '#2b201b' });
  const refletMat = new THREE.MeshBasicMaterial({ color: '#dff8f9' });

  // Boîtier fin et arrondi : écran tourné vers -Z (vers le visage du personnage), coque lagon vers +Z
  const corpsGeo = new THREE.BoxGeometry(0.088, 0.148, 0.017);
  const corps = createSculptMesh(
    corpsGeo,
    [trancheMat, trancheMat, trancheMat, trancheMat, coqueMat, trancheMat],
    { outline: 0.0036 },
  );
  group.add(corps);

  // Écran lumineux légèrement encastré sur la face tournée vers le joueur
  const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.132), ecranMat);
  ecran.position.set(0, 0, -0.0092);
  ecran.rotation.y = Math.PI;
  group.add(ecran);

  // Petit module photo rond à l'arrière (coque lagon visible de 3/4)
  const cam = createSculptMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 12), lentilleMat, { outline: 0 });
  cam.rotation.x = Math.PI / 2;
  cam.position.set(-0.02, 0.044, 0.009);
  const glint = new THREE.Mesh(new THREE.CircleGeometry(0.005, 8), refletMat);
  glint.position.set(-0.016, 0.047, 0.0125);
  group.add(cam, glint);

  // Calé dans la paume : le bas du boîtier repose dans la main, le haut avec la caméra dépasse proprement
  group.position.set(0, 0.026, -0.022);
  return group;
}

/**
 * Construit le groupe 3D d'un objet tenu (`'popcorn' | 'ticket' | 'cassette'`) ou null.
 */
export function buildObjetTenu(objetId, yeux) {
  if (!objetId) return null;
  if (objetId === 'popcorn') return buildPopcorn();
  if (objetId === 'ticket') return buildTicket();
  if (objetId === 'cassette') return buildCassette();
  if (objetId === 'telephone') return buildTelephone();
  return objetCommun(objetId, yeux) ?? objetPnj(objetId);
}
