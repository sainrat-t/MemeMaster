/**
 * Chapeaux partagés pour tous les villageois.
 * Un seul modèle sculpté centré sur la sphère de la tête ; chaque espèce fournit son réglage
 * (offset, échelle, inclinaison) dans especes.js. Les oreilles restent toujours visibles.
 *
 * Étape 1 : casquette plate brune #7D5336 sculptée façon gavroche/tweed à panneaux rebondis
 * avec visière courbe et contour brun doux.
 */

import * as THREE from 'three';
import { CHAPEAUX_COMMUNS, chapeauCommun } from './chapeauxCommuns.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

export const CHAPEAUX_CATALOG = [
  { id: null, nom: 'Aucun', indice: 'Tête nue' },
  { id: 'casquette', nom: 'Casquette plate', indice: 'Tweed brun' },
  { id: 'beret', nom: 'Béret bordeaux', indice: 'Velours bordeaux' },
  ...CHAPEAUX_COMMUNS.map(({ id, nom, indice }) => ({ id, nom, indice, rarete: 'commun' })),
];

let cachedTweedTex = null;
let cachedBeretTex = null;

function getCapTweedTexture() {
  if (cachedTweedTex) return cachedTweedTex;
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Dégradé brun tweed doux (haut lumineux, base légèrement ombrée)
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, '#9B7556');
  g.addColorStop(0.6, '#876042');
  g.addColorStop(1.0, '#6F4C32');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Tissage tweed chaleureux
  ctx.fillStyle = 'rgba(255, 245, 224, 0.08)';
  for (let x = 0; x < W; x += 20) ctx.fillRect(x, 0, 5, H);
  for (let y = 0; y < H; y += 20) ctx.fillRect(0, y, W, 5);

  // 8 coutures radiales de panneaux façon casquette des planches 1 & 2
  ctx.strokeStyle = '#543728';
  ctx.lineWidth = 6;
  for (let i = 0; i < 8; i++) {
    const x = (i / 8) * W;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedTweedTex = tex;
  return tex;
}

/**
 * Construit une casquette plate brune #7D5336 sculptée (couronne lisse rebondie + visière courbe + bouton).
 */
function buildCasquettePlate() {
  const group = new THREE.Group();
  group.name = 'chapeau_casquette';

  const tweedMat = createVillageMaterial({ map: getCapTweedTexture() });
  const brimMat = createVillageMaterial({ color: '#6E4B32' });

  // Couronne sculptée en Lathe rebondie avec un léger bourrelet souple (façon béret/casquette des planches)
  const pts = [
    new THREE.Vector2(0.0, -0.020),
    new THREE.Vector2(0.145, -0.020),
    new THREE.Vector2(0.162, -0.004),
    new THREE.Vector2(0.168, 0.020),
    new THREE.Vector2(0.150, 0.048),
    new THREE.Vector2(0.102, 0.070),
    new THREE.Vector2(0.042, 0.080),
    new THREE.Vector2(0.0, 0.082),
  ];
  const crownGeo = new THREE.LatheGeometry(pts, 28, -Math.PI, Math.PI * 2);
  crownGeo.scale(1.04, 1.0, 1.14);
  const crown = createSculptMesh(crownGeo, tweedMat, { outline: 0.0058 });
  crown.position.set(0, -0.004, 0.016);
  group.add(crown);

  // Visière arrondie et douce vers l'avant (+Z), projetant une ombre légère sur le front
  const brimGeo = new THREE.SphereGeometry(0.128, 20, 10);
  brimGeo.scale(1.12, 0.14, 1.12);
  const brim = createSculptMesh(brimGeo, brimMat, { outline: 0.0045 });
  brim.position.set(0, -0.012, 0.110);
  brim.rotation.x = 0.20;
  group.add(brim);

  // Bouton sommital doux
  const topBtn = createSculptMesh(new THREE.SphereGeometry(0.018, 12, 8), brimMat, { outline: 0.0038 });
  topBtn.scale.set(1, 0.55, 1);
  topBtn.position.set(0, 0.080, 0.016);
  group.add(topBtn);

  return group;
}

function getBeretFeltTexture() {
  if (cachedBeretTex) return cachedBeretTex;
  const W = 256;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Feutre bordeaux velouté #8C1C1C avec léger éclairci sur le dôme
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, '#A5272B');
  g.addColorStop(0.55, '#8C1C1C');
  g.addColorStop(1.0, '#6B1215');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Petit liseré sombre discret en bordure inférieure
  ctx.fillStyle = '#570F12';
  ctx.fillRect(0, H - 22, W, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedBeretTex = tex;
  return tex;
}

/**
 * Construit un béret bordeaux #8C1C1C souple et dodu avec petit cabillou au sommet (planche 1 Mouton / planche 2 Chat).
 */
function buildBeretBordeaux() {
  const group = new THREE.Group();
  group.name = 'chapeau_beret';

  const feltMat = createVillageMaterial({ map: getBeretFeltTexture() });
  const stemMat = createVillageMaterial({ color: '#6E1417' });

  // Profil dodu évasé du béret (du bas vers le haut pour normales sortantes !)
  const pts = [
    new THREE.Vector2(0.0, -0.016),
    new THREE.Vector2(0.132, -0.016), // bandeau serré sur le crâne
    new THREE.Vector2(0.156, 0.002),
    new THREE.Vector2(0.184, 0.028), // large rebord souple du béret
    new THREE.Vector2(0.172, 0.056),
    new THREE.Vector2(0.122, 0.076),
    new THREE.Vector2(0.052, 0.086),
    new THREE.Vector2(0.0, 0.088),
  ];
  const beretGeo = new THREE.LatheGeometry(pts, 28, -Math.PI, Math.PI * 2);
  beretGeo.scale(1.04, 1.0, 1.06);
  const crown = createSculptMesh(beretGeo, feltMat, { outline: 0.0056 });
  // Légère inclinaison espiègle sur le côté
  crown.rotation.z = -0.14;
  crown.rotation.x = -0.06;
  crown.position.set(0.008, 0.0, 0.004);
  group.add(crown);

  // Petit cabillou au sommet du béret
  const stemGeo = new THREE.CapsuleGeometry(0.009, 0.020, 4, 8);
  const stem = createSculptMesh(stemGeo, stemMat, { outline: 0.0036 });
  stem.position.set(0.020, 0.092, -0.002);
  stem.rotation.z = -0.28;
  group.add(stem);

  return group;
}

export function buildChapeau(chapeauId) {
  if (!chapeauId) return null;
  if (chapeauId === 'casquette') {
    return buildCasquettePlate();
  }
  if (chapeauId === 'beret') {
    return buildBeretBordeaux();
  }
  return chapeauCommun(chapeauId);
}
