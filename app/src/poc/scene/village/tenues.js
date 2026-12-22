/**
 * Tenues haute finition pour tous les villageois (coque sur le torse commun à +0,012 de rayon)
 * + tenue fixe Groom réservée exclusivement à Boby.
 *
 * Pièces 3D sculptées (col de chemise rabattu, revers en relief, poches à rabat,
 * poignets roulés, calot bombé sans arête vive) + textures peintes avec AO chaude
 * et contours bruns doux via villageMaterials.js.
 */

import * as THREE from 'three';
import { GABARIT } from './especes.js';
import { anneau, fondre, forme, tour } from './fonte.js';
import { ombrer, TENUES_COMMUNES } from './tenuesCommunes.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

/** @type {{ id: string, nom: string, pour: string, indice?: string, rarete?: string, reserveBoby?: boolean }[]} */
export const TENUES_CATALOG = [
  { id: 'aucune', nom: 'Sans tenue', indice: 'Au naturel', pour: 'tous' },
  { id: 'ouvreur', nom: 'Ouvreur·se', indice: 'Gilet velours', pour: 'joueur' },
  { id: 'projectionniste', nom: 'Projectionniste', indice: 'Cabine 35 mm', pour: 'joueur' },
  { id: 'confiseur', nom: 'Confiseur·se', indice: 'Tablier rayé', pour: 'joueur' },
  ...TENUES_COMMUNES.map(({ id, nom, indice }) => ({ id, nom, indice, pour: 'joueur', rarete: 'commun' })),
  { id: 'groom', nom: 'Groom', pour: 'boby', reserveBoby: true },
];

export const TENUES_JOUEUR = TENUES_CATALOG.filter((t) => t.pour !== 'boby');

const textureCache = new Map();

/**
 * Géométrie du torse en cloche douce et lisse (28 segments radiaux, 12 points verticaux),
 * profondeur Z ×0,85, UV centré plein face (+Z) à u = 0.5.
 */
export function createTorsoLatheGeometry(radialOffset = 0, radialSegments = 28, bodyScale = null) {
  const off = radialOffset;
  const sy = bodyScale?.y ?? 1.0;
  const sxz = bodyScale?.xz ?? 1.0;
  const pts = [
    new THREE.Vector2(0.0, (off === 0 ? 0.0 : 0.008) * sy),
    new THREE.Vector2((0.118 + off * 0.65) * sxz, (off === 0 ? 0.004 : 0.010) * sy),
    new THREE.Vector2((0.148 + off * 0.9) * sxz, 0.024 * sy),
    new THREE.Vector2((0.162 + off) * sxz, 0.062 * sy),
    new THREE.Vector2((0.163 + off) * sxz, 0.108 * sy),
    new THREE.Vector2((0.155 + off) * sxz, 0.158 * sy),
    new THREE.Vector2((0.142 + off) * sxz, 0.208 * sy),
    new THREE.Vector2((0.128 + off) * sxz, 0.250 * sy),
    new THREE.Vector2((0.118 + off) * sxz, 0.278 * sy),
    new THREE.Vector2((0.098 + off * 0.9) * sxz, 0.298 * sy),
    new THREE.Vector2((0.078 + off * 0.85) * sxz, 0.310 * sy),
    new THREE.Vector2(0.0, 0.310 * sy),
  ];
  // Profil lissé, sans changer le calage des tissus (v suit les points)
  const courbe = new THREE.SplineCurve(pts);
  const fin = Array.from({ length: 34 }, (_, i) => {
    const p = courbe.getPoint(i / 33);
    return new THREE.Vector2(Math.max(0, p.x), p.y);
  });
  const geo = new THREE.LatheGeometry(fin, Math.max(radialSegments, 36), -Math.PI, Math.PI * 2);
  geo.scale(1.0, 1.0, GABARIT.torseProfondeur);
  return geo;
}

function getOuvreurTexture() {
  if (textureCache.has('ouvreur_hd')) return textureCache.get('ouvreur_hd');
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Tweed brun chaud avec AO douce sous le menton (haut) et sur l'ourlet (bas)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0.0, '#724E34'); // ombre douce sous la tête
  bg.addColorStop(0.18, '#8E6648');
  bg.addColorStop(0.78, '#80593D');
  bg.addColorStop(1.0, '#69462E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Tissage tweed chaleureux façon planches 1 & 2
  ctx.fillStyle = 'rgba(255, 245, 224, 0.08)';
  for (let x = 0; x < W; x += 20) ctx.fillRect(x, 0, 5, H);
  ctx.fillStyle = 'rgba(56, 34, 18, 0.08)';
  for (let y = 0; y < H; y += 20) ctx.fillRect(0, y, W, 5);
  ctx.fillStyle = 'rgba(255, 236, 200, 0.05)';
  for (let x = 10; x < W; x += 40) ctx.fillRect(x, 0, 2, H);

  const cx = W / 2;

  // Chemise crème #FFF6DF qui dépasse légèrement en bas + encoche tailleur en V
  ctx.fillStyle = '#FFF6DF';
  ctx.fillRect(0, H - 30, W, 30);
  ctx.beginPath();
  ctx.moveTo(cx - 56, H - 30);
  ctx.lineTo(cx, H - 72);
  ctx.lineTo(cx + 56, H - 30);
  ctx.closePath();
  ctx.fill();

  // Trait brun chaud d'ourlet du gilet
  ctx.strokeStyle = '#543728';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, H - 30);
  ctx.lineTo(cx - 56, H - 30);
  ctx.lineTo(cx, H - 72);
  ctx.lineTo(cx + 56, H - 30);
  ctx.lineTo(W, H - 30);
  ctx.stroke();

  // Plastron chemise crème en V au centre avant
  const shirtGrad = ctx.createLinearGradient(0, 0, 0, 260);
  shirtGrad.addColorStop(0, '#E8DAC0'); // AO douce sous le menton
  shirtGrad.addColorStop(0.28, '#FFF7E4');
  shirtGrad.addColorStop(1, '#F6EAD2');
  ctx.fillStyle = shirtGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 116, 0);
  ctx.lineTo(cx + 116, 0);
  ctx.lineTo(cx, 250);
  ctx.closePath();
  ctx.fill();

  // Revers illustrés du gilet avec ombre portée douce sur la chemise
  ctx.strokeStyle = 'rgba(72, 44, 24, 0.25)';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(cx - 110, 14);
  ctx.lineTo(cx, 254);
  ctx.lineTo(cx + 110, 14);
  ctx.stroke();

  ctx.strokeStyle = '#543728';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 116, 8);
  ctx.lineTo(cx, 250);
  ctx.lineTo(cx + 116, 8);
  ctx.stroke();

  // Surpiqûres fines le long du V et de la patte centrale
  ctx.strokeStyle = 'rgba(248, 232, 198, 0.45)';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(cx - 134, 18);
  ctx.lineTo(cx - 16, 264);
  ctx.moveTo(cx + 134, 18);
  ctx.lineTo(cx + 16, 264);
  ctx.stroke();
  ctx.setLineDash([]);

  // Patte centrale
  ctx.strokeStyle = '#543728';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, 250);
  ctx.lineTo(cx, H - 72);
  ctx.stroke();

  // Deux poches passepoilées peintes (renforcées par rabats 3D)
  for (const sx of [-1, 1]) {
    const px = sx < 0 ? cx - 196 : cx + 98;
    ctx.fillStyle = '#6B482E';
    ctx.beginPath();
    ctx.roundRect(px, 326, 98, 66, 12);
    ctx.fill();
    ctx.strokeStyle = '#543728';
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set('ouvreur_hd', tex);
  return tex;
}

function getProjectionnisteTexture() {
  if (textureCache.has('projectionniste_hd')) return textureCache.get('projectionniste_hd');
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Chemise crème #FFF5D8 en haut et sous les bras
  const shirtGrad = ctx.createLinearGradient(0, 0, 0, H * 0.56);
  shirtGrad.addColorStop(0.0, '#E8DAC0'); // AO douce sous le menton
  shirtGrad.addColorStop(0.25, '#FFF6DF');
  shirtGrad.addColorStop(1.0, '#F5E8CE');
  ctx.fillStyle = shirtGrad;
  ctx.fillRect(0, 0, W, H);

  // Patte boutonnée discrète sur la chemise
  const cx = W / 2;
  ctx.strokeStyle = 'rgba(130, 102, 72, 0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, H * 0.45);
  ctx.stroke();

  // Bas de la salopette en denim bleu #4675A8 (tout le tour du bas du torse)
  const yWaist = Math.round(H * 0.50);
  const denimGrad = ctx.createLinearGradient(0, yWaist, 0, H);
  denimGrad.addColorStop(0.0, '#4E7FB5');
  denimGrad.addColorStop(0.65, '#4675A8');
  denimGrad.addColorStop(1.0, '#365C87');
  ctx.fillStyle = denimGrad;
  ctx.fillRect(0, yWaist, W, H - yWaist);

  // Subtle grain denim vertical
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let x = 0; x < W; x += 14) ctx.fillRect(x, yWaist, 3, H - yWaist);

  // Bavette avant centrée sur +Z (cx = 512)
  const bibW = 246;
  const bibTop = Math.round(H * 0.20);
  ctx.fillStyle = '#4B7BB0';
  ctx.beginPath();
  ctx.roundRect(cx - bibW / 2, bibTop, bibW, yWaist - bibTop + 24, [16, 16, 0, 0]);
  ctx.fill();

  // Deux bretelles bleues partant de la bavette devant, passant sur les épaules et descendant dans le dos
  ctx.fillStyle = '#4675A8';
  // Devant (autour de cx ± 86)
  ctx.fillRect(cx - 114, 0, 44, bibTop + 26);
  ctx.fillRect(cx + 70, 0, 44, bibTop + 26);
  // Dos (u proche de 0 et 1 -> x = 0..120 et W-120..W)
  ctx.fillRect(64, 0, 44, yWaist + 14);
  ctx.fillRect(W - 108, 0, 44, yWaist + 14);
  // Panneau arrière haut de la salopette
  ctx.fillRect(0, Math.round(H * 0.34), 140, yWaist - Math.round(H * 0.34) + 12);
  ctx.fillRect(W - 140, Math.round(H * 0.34), 140, yWaist - Math.round(H * 0.34) + 12);

  // Contours illustrés brun doux et surpiqûres dorées/ocre façon denim
  ctx.strokeStyle = '#334C6B';
  ctx.lineWidth = 7;
  ctx.strokeRect(cx - bibW / 2, bibTop, bibW, yWaist - bibTop);
  ctx.beginPath();
  ctx.moveTo(0, yWaist);
  ctx.lineTo(W, yWaist);
  ctx.stroke();

  // Surpiqûres ocre pointillées sur la bavette, les bretelles et la taille
  ctx.strokeStyle = '#E8B858';
  ctx.lineWidth = 4;
  ctx.setLineDash([9, 8]);
  ctx.strokeRect(cx - bibW / 2 + 12, bibTop + 12, bibW - 24, yWaist - bibTop - 16);
  ctx.beginPath();
  ctx.moveTo(0, yWaist + 14);
  ctx.lineTo(W, yWaist + 14);
  ctx.moveTo(cx - 92, 0);
  ctx.lineTo(cx - 92, bibTop + 18);
  ctx.moveTo(cx + 92, 0);
  ctx.lineTo(cx + 92, bibTop + 18);
  ctx.stroke();
  ctx.setLineDash([]);

  // Grande poche centrale de bavette
  ctx.fillStyle = '#3E6A9B';
  ctx.beginPath();
  ctx.roundRect(cx - 72, bibTop + 48, 144, 86, [6, 6, 18, 18]);
  ctx.fill();
  ctx.strokeStyle = '#2B496B';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#E8B858';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(cx - 62, bibTop + 58, 124, 66);
  ctx.setLineDash([]);

  // Poches latérales arrondies sur les hanches
  ctx.strokeStyle = '#E8B858';
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 7]);
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + sx * 165, yWaist + 42, 58, sx < 0 ? -0.3 : Math.PI - 0.8, sx < 0 ? 1.1 : Math.PI + 0.3);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set('projectionniste_hd', tex);
  return tex;
}

function getConfiseurTexture() {
  if (textureCache.has('confiseur_hd')) return textureCache.get('confiseur_hd');
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Chemise crème #FFF5D8 de base sur tout le torse
  const shirtGrad = ctx.createLinearGradient(0, 0, 0, H);
  shirtGrad.addColorStop(0.0, '#E8DAC0');
  shirtGrad.addColorStop(0.22, '#FFF7E4');
  shirtGrad.addColorStop(1.0, '#F3E5C8');
  ctx.fillStyle = shirtGrad;
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;
  const yWaist = Math.round(H * 0.44);
  const bibTop = Math.round(H * 0.16);

  // Fonction utilitaire pour remplir une zone avec de belles rayures verticales rose #E8879B et blanc
  const fillPinkStripes = (clipFn) => {
    ctx.save();
    clipFn();
    ctx.clip();
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#E8879B';
    const stripeW = 24;
    for (let x = 0; x < W; x += stripeW * 2) {
      ctx.fillRect(x, 0, stripeW, H);
    }
    // Légère AO douce en bas du tablier
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0.0, 'rgba(90, 42, 54, 0.08)');
    shade.addColorStop(0.25, 'rgba(90, 42, 54, 0)');
    shade.addColorStop(0.85, 'rgba(90, 42, 54, 0)');
    shade.addColorStop(1.0, 'rgba(90, 42, 54, 0.14)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };

  // Jupe du tablier rayé (enveloppe largement l'avant et les côtés, laisse voir la chemise au dos)
  const apronHalfW = 355;
  fillPinkStripes(() => {
    ctx.beginPath();
    ctx.roundRect(cx - apronHalfW, yWaist, apronHalfW * 2, H - yWaist - 14, [8, 8, 22, 22]);
  });

  // Bavette avant du tablier rayé
  const bibW = 236;
  fillPinkStripes(() => {
    ctx.beginPath();
    ctx.roundRect(cx - bibW / 2, bibTop, bibW, yWaist - bibTop + 16, [18, 18, 0, 0]);
  });

  // Bretelles roses fines vers le cou/épaules
  ctx.fillStyle = '#E8879B';
  ctx.fillRect(cx - 102, 0, 26, bibTop + 18);
  ctx.fillRect(cx + 76, 0, 26, bibTop + 18);
  ctx.strokeStyle = '#8C4354';
  ctx.lineWidth = 4;
  ctx.strokeRect(cx - 102, 0, 26, bibTop + 18);
  ctx.strokeRect(cx + 76, 0, 26, bibTop + 18);

  // Ceinture / liens du tablier rose qui font tout le tour jusqu'au dos
  ctx.fillStyle = '#E8879B';
  ctx.fillRect(0, yWaist - 12, W, 24);
  ctx.strokeStyle = '#8C4354';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, yWaist - 12);
  ctx.lineTo(W, yWaist - 12);
  ctx.moveTo(0, yWaist + 12);
  ctx.lineTo(W, yWaist + 12);
  ctx.stroke();

  // Contours doux du tablier et petit ourlet festonné blanc crème en bas
  ctx.strokeStyle = '#8C4354';
  ctx.lineWidth = 6;
  ctx.strokeRect(cx - bibW / 2, bibTop, bibW, yWaist - bibTop - 12);
  ctx.beginPath();
  ctx.roundRect(cx - apronHalfW, yWaist + 12, apronHalfW * 2, H - yWaist - 26, [0, 0, 20, 20]);
  ctx.stroke();

  // Grande poche avant rayée + liseré rose franc en haut
  fillPinkStripes(() => {
    ctx.beginPath();
    ctx.roundRect(cx - 104, yWaist + 58, 208, 114, [8, 8, 24, 24]);
  });
  ctx.fillStyle = '#E8879B';
  ctx.fillRect(cx - 104, yWaist + 54, 208, 16);
  ctx.strokeStyle = '#8C4354';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(cx - 104, yWaist + 54, 208, 118, [8, 8, 24, 24]);
  ctx.stroke();

  // Petit badge confiserie crème sur le haut droit de la bavette
  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = '#8C4354';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(cx + 32, bibTop + 26, 62, 28, 7);
  ctx.fill();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set('confiseur_hd', tex);
  return tex;
}

function getGroomTexture() {
  if (textureCache.has('groom_hd')) return textureCache.get('groom_hd');
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Velours rouge profond avec AO douce en haut et en bas
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0.0, '#78161A');
  bg.addColorStop(0.18, '#A1242A');
  bg.addColorStop(0.78, '#8E1D22');
  bg.addColorStop(1.0, '#6F1418');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;

  // Chemise blanche/crème au col
  ctx.fillStyle = '#FFF9EC';
  ctx.beginPath();
  ctx.moveTo(cx - 94, 0);
  ctx.lineTo(cx + 94, 0);
  ctx.lineTo(cx, 152);
  ctx.closePath();
  ctx.fill();

  // Revers bordeaux profond avec bordure or et trait illustré brun
  ctx.fillStyle = '#6B1317';
  ctx.strokeStyle = '#4A1814';
  ctx.lineWidth = 8;

  ctx.beginPath();
  ctx.moveTo(cx - 94, 0);
  ctx.lineTo(cx - 148, 26);
  ctx.lineTo(cx - 112, 124);
  ctx.lineTo(cx, 160);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + 94, 0);
  ctx.lineTo(cx + 148, 26);
  ctx.lineTo(cx + 112, 124);
  ctx.lineTo(cx, 160);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Liseré or le long du V
  ctx.strokeStyle = '#E8B842';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 94, 4);
  ctx.lineTo(cx, 154);
  ctx.lineTo(cx + 94, 4);
  ctx.stroke();

  // Bande or en bas de la veste
  ctx.fillStyle = '#E8B842';
  ctx.fillRect(0, H - 34, W, 16);
  ctx.strokeStyle = '#543728';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, H - 34);
  ctx.lineTo(W, H - 34);
  ctx.moveTo(0, H - 18);
  ctx.lineTo(W, H - 18);
  ctx.stroke();

  // Brandebourgs dorés horizontaux
  ctx.strokeStyle = '#E8B842';
  ctx.lineWidth = 7;
  for (const by of [200, 286, 372]) {
    ctx.beginPath();
    ctx.moveTo(cx - 72, by);
    ctx.lineTo(cx + 72, by);
    ctx.stroke();
  }

  // Couture centrale
  ctx.strokeStyle = '#561013';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, 156);
  ctx.lineTo(cx, H - 34);
  ctx.stroke();

  // Poches latérales bordées d'or
  for (const sx of [-1, 1]) {
    const px = sx < 0 ? cx - 200 : cx + 104;
    ctx.fillStyle = '#6E1317';
    ctx.beginPath();
    ctx.roundRect(px, 358, 96, 28, 6);
    ctx.fill();
    ctx.fillStyle = '#E8B842';
    ctx.fillRect(px, 354, 96, 8);
    ctx.strokeStyle = '#4A1814';
    ctx.lineWidth = 5;
    ctx.strokeRect(px, 354, 96, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set('groom_hd', tex);
  return tex;
}

function getDirecteurBadgeTexture() {
  if (textureCache.has('badge_directeur_hd')) return textureCache.get('badge_directeur_hd');
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#F2C554';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#6B4214';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 86);

  ctx.fillStyle = '#3E1F0C';
  ctx.font = 'bold 34px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DIRECTEUR', 128, 51);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set('badge_directeur_hd', tex);
  return tex;
}

function getCalotTexture() {
  if (textureCache.has('calot_groom_hd')) return textureCache.get('calot_groom_hd');
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Velours rouge riche (haut + côtés du Lathe calot)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0.0, '#A5262B');
  bg.addColorStop(0.55, '#8F1E23');
  bg.addColorStop(1.0, '#721418');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Bande or en bas du calot + fin galon supérieur
  ctx.fillStyle = '#E8B842';
  ctx.fillRect(0, H - 62, W, 38);
  ctx.fillStyle = '#543728';
  ctx.fillRect(0, H - 64, W, 4);
  ctx.fillRect(0, H - 24, W, 4);

  // Galon or autour du rebord supérieur
  ctx.fillStyle = '#E8B842';
  ctx.fillRect(0, 62, W, 12);

  // Petit projecteur brodé or au centre avant (u = 0.5 -> x = 256)
  const cx = W / 2;
  const cy = 136;
  ctx.fillStyle = '#F4C95A';
  ctx.fillRect(cx - 24, cy - 11, 34, 24);
  ctx.beginPath();
  ctx.arc(cx - 15, cy - 20, 12, 0, Math.PI * 2);
  ctx.arc(cx + 5, cy - 20, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8F1E23';
  ctx.beginPath();
  ctx.arc(cx - 15, cy - 20, 4.5, 0, Math.PI * 2);
  ctx.arc(cx + 5, cy - 20, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F4C95A';
  ctx.beginPath();
  ctx.moveTo(cx + 10, cy - 6);
  ctx.lineTo(cx + 28, cy - 14);
  ctx.lineTo(cx + 28, cy + 16);
  ctx.lineTo(cx + 10, cy + 8);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  textureCache.set('calot_groom_hd', tex);
  return tex;
}

/**
 * Col de chemise 3D rabattu autour du cou (donne un vrai relief textile comme sur les planches).
 */
function buildShirtCollar3D(colorHex = '#FFF7E4', bodyScale = null) {
  const sy = bodyScale?.y ?? 1.0;
  const sxz = bodyScale?.xz ?? 1.0;
  const group = new THREE.Group();
  const mat = createVillageMaterial({ color: colorHex });

  // Anneau de col doux
  const ringGeo = new THREE.TorusGeometry(0.088 * sxz, 0.014, 10, 24);
  ringGeo.scale(1.0, 0.88, 0.85);
  const ring = createSculptMesh(ringGeo, mat, { outline: 0.0042 });
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.295 * sy, 0.005);
  group.add(ring);

  // Deux pointes de col rabattues devant (+Z), bien plaquées sur le plastron
  const tipGeo = new THREE.ConeGeometry(0.020 * sxz, 0.036 * Math.max(0.75, sy), 10);
  tipGeo.scale(1.12, 1.0, 0.32);
  for (const sx of [-1, 1]) {
    const tip = createSculptMesh(tipGeo, mat, { outline: 0.0032 });
    tip.position.set(sx * 0.032 * sxz, 0.274 * sy, 0.094 * sxz);
    tip.rotation.z = sx * 2.55;
    tip.rotation.x = -0.34;
    tip.rotation.y = sx * 0.24;
    group.add(tip);
  }
  return group;
}

function buildBowTie(colorHex) {
  const group = new THREE.Group();
  const mat = createVillageMaterial({ color: colorHex });
  const wingGeo = new THREE.SphereGeometry(0.022, 12, 10);
  wingGeo.scale(1.15, 0.82, 0.52);

  const leftWing = createSculptMesh(wingGeo, mat, { outline: 0.004 });
  leftWing.position.x = -0.020;
  leftWing.rotation.z = 0.16;

  const rightWing = createSculptMesh(wingGeo, mat, { outline: 0.004 });
  rightWing.position.x = 0.020;
  rightWing.rotation.z = -0.16;

  const knot = createSculptMesh(new THREE.SphereGeometry(0.013, 10, 8), mat, { outline: 0.0038 });
  knot.scale.set(0.95, 1.0, 0.72);

  group.add(leftWing, rightWing, knot);
  return group;
}

function buildSleeveMesh(colorHex, cuffColor = null, bodyScale = null) {
  const sy = bodyScale?.y ?? 1.0;
  const sxz = bodyScale?.xz ?? 1.0;
  const armLenFactor = Math.max(0.68, sy * 1.12);
  const sleeveGroup = new THREE.Group();
  const mat = createVillageMaterial({ color: colorHex });

  // Manche fuselée lisse en Lathe — points du BAS vers le HAUT pour normales sortantes !
  const pts = [
    new THREE.Vector2(0.0, -0.132 * armLenFactor),
    new THREE.Vector2(0.046 * sxz, -0.132 * armLenFactor),
    new THREE.Vector2(0.050 * sxz, -0.118 * armLenFactor),
    new THREE.Vector2(0.047 * sxz, -0.064 * armLenFactor),
    new THREE.Vector2(0.044 * sxz, -0.014 * armLenFactor),
    new THREE.Vector2(0.030 * sxz, 0.010 * armLenFactor),
    new THREE.Vector2(0.0, 0.015 * armLenFactor),
  ];
  const sleeveGeo = new THREE.LatheGeometry(pts, 18);
  const sleeve = createSculptMesh(sleeveGeo, mat, { outline: 0.0055 });
  sleeveGroup.add(sleeve);

  if (cuffColor) {
    const cuffMat = createVillageMaterial({ color: cuffColor });
    const cuffGeo = new THREE.TorusGeometry(0.047 * sxz, 0.008, 8, 18);
    const cuff = createSculptMesh(cuffGeo, cuffMat, { outline: 0.0036 });
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.124 * armLenFactor;
    sleeveGroup.add(cuff);
  }
  return sleeveGroup;
}

/**
 * Calot rouge de groom sculpté en une seule Lathe douce à bords arrondis (contour parfait).
 */
function buildGroomCalot() {
  const group = new THREE.Group();
  group.name = 'calot_groom';
  const calotMat = createVillageMaterial({ map: getCalotTexture() });

  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.086, 0.004),
    new THREE.Vector2(0.089, 0.014),
    new THREE.Vector2(0.087, 0.042),
    new THREE.Vector2(0.084, 0.068),
    new THREE.Vector2(0.072, 0.082),
    new THREE.Vector2(0.042, 0.089),
    new THREE.Vector2(0.0, 0.091),
  ];
  // phiStart = -Math.PI -> u = 0.5 plein face (+Z)
  const calotGeo = new THREE.LatheGeometry(pts, 24, -Math.PI, Math.PI * 2);
  const calot = createSculptMesh(calotGeo, calotMat, { outline: 0.0052 });
  group.add(calot);
  const or = fondre([
    forme(anneau(0.088, 0.006, 8, 30), '#EBB942', [0, 0.012, 0], [Math.PI / 2, 0, 0]),
    forme(new THREE.SphereGeometry(0.014, 12, 8), '#EBB942', [0, 0.094, 0], [0, 0, 0], [1, 0.6, 1]),
  ], { contour: 0.003 });
  group.add(or);

  return group;
}

/** Bas des tenues d'origine. */
const BAS = {
  ouvreur: { c: '#5B4334', l: 0.88 },
  projectionniste: { c: '#456FA0', l: 0.82, revers: '#8FB0D3' },
  confiseur: { c: '#FFF3DF', l: 0.62 },
  groom: { c: '#7C1A20', l: 0.78, bande: '#EBB942', revers: '#EBB942' },
};

/** Jambe de pantalon ou de short, posée sur la jambe. `l` : part de la jambe couverte. */
export function buildBas(tenueId, bodyScale = null) {
  const bas = TENUES_COMMUNES.find((t) => t.id === tenueId)?.bas ?? BAS[tenueId];
  if (!bas) return null;
  const sy = bodyScale?.y ?? 1;
  const sxz = bodyScale?.xz ?? 1;
  const y = -GABARIT.jambeHauteur * bas.l * 0.92;
  const f = [
    forme(tour([[0.03, y + 0.006], [0.0545, y], [0.057, y + 0.012], [0.058, y * 0.5], [0.0635, -0.012], [0.05, 0.004], [0, 0.006]], 20, 3), bas.c),
    forme(anneau(0.0545, 0.0065, 6, 20), bas.revers ?? new THREE.Color(bas.c).multiplyScalar(0.8), [0, y + 0.008, 0], [Math.PI / 2, 0, 0]),
  ];
  if (bas.bande) for (const s of [-1, 1]) f.push(forme(new THREE.BoxGeometry(0.008, -y * 0.86, 0.02), bas.bande, [s * 0.0575, y * 0.52, 0]));
  const m = fondre(f, { contour: 0.0048 });
  m.scale.set(sxz, sy, sxz);
  return m;
}

function mancheCommune({ c, poignet, rayures, l = 1 }, bodyScale) {
  const sy = bodyScale?.y ?? 1;
  const sxz = bodyScale?.xz ?? 1;
  const y = -0.134 * l;
  const f = [forme(tour([[0.03, y + 0.004], [0.0485, y], [0.051, y + 0.014], [0.048, y * 0.45], [0.045, -0.012], [0.03, 0.012], [0, 0.017]], 18, 3), c)];
  if (poignet) f.push(forme(anneau(0.047, 0.0085, 8, 18), poignet, [0, y + 0.008, 0], [Math.PI / 2, 0, 0]));
  if (rayures) for (const h of [-0.108, -0.078, -0.048]) f.push(forme(anneau(0.0462, 0.0045, 6, 18), rayures, [0, h, 0], [Math.PI / 2, 0, 0], [1, 1, 1.7]));
  const m = fondre(f, { contour: 0.0048 });
  m.scale.set(sxz, Math.max(0.68, sy * 1.12), sxz);
  return m;
}

function tissu(t) {
  if (textureCache.has(t.id)) return textureCache.get(t.id);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const x = canvas.getContext('2d');
  t.peindre(x);
  ombrer(x);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set(t.id, tex);
  return tex;
}

function tenueCommune(t, bodyScale) {
  const torsoGroup = new THREE.Group();
  torsoGroup.name = `tenue_${t.id}`;
  const coque = createTorsoLatheGeometry(GABARIT.coqueTenueDelta, 28, bodyScale);
  torsoGroup.add(createSculptMesh(coque, createVillageMaterial({ map: tissu(t) }), { outline: 0.0062 }));
  const relief = fondre(t.relief(), { contour: 0.0038 });
  relief.scale.set(bodyScale?.xz ?? 1, bodyScale?.y ?? 1, bodyScale?.xz ?? 1);
  torsoGroup.add(relief);
  return { torsoGroup, sleeveL: mancheCommune(t.manche, bodyScale), sleeveR: mancheCommune(t.manche, bodyScale), calot: null };
}

export function buildTenuePieces(tenueId, bodyScale = null) {
  if (!tenueId || tenueId === 'aucune') {
    return { torsoGroup: null, sleeveL: null, sleeveR: null, calot: null };
  }
  const commune = TENUES_COMMUNES.find((t) => t.id === tenueId);
  if (commune) return tenueCommune(commune, bodyScale);

  const sy = bodyScale?.y ?? 1.0;
  const sxz = bodyScale?.xz ?? 1.0;
  const shellGeo = createTorsoLatheGeometry(GABARIT.coqueTenueDelta, 28, bodyScale);

  if (tenueId === 'ouvreur') {
    const torsoGroup = new THREE.Group();
    torsoGroup.name = 'tenue_ouvreur';

    const shellMat = createVillageMaterial({ map: getOuvreurTexture() });
    const shell = createSculptMesh(shellGeo, shellMat, { outline: 0.0068 });
    torsoGroup.add(shell);

    torsoGroup.add(buildShirtCollar3D('#FFF7E4', bodyScale));

    const bow = buildBowTie('#4D3222');
    bow.position.set(0, 0.278 * sy, 0.118 * sxz);
    torsoGroup.add(bow);

    const btnMat = createVillageMaterial({ color: '#4E311E' });
    const btnGeo = new THREE.SphereGeometry(0.010, 10, 8);
    btnGeo.scale(1, 1, 0.45);
    for (const [by, bz] of [
      [0.145, 0.141],
      [0.105, 0.147],
      [0.068, 0.149],
    ]) {
      const btn = createSculptMesh(btnGeo, btnMat, { outline: 0.0025 });
      btn.position.set(0, by * sy, bz * sxz);
      torsoGroup.add(btn);
    }

    const pocketMat = createVillageMaterial({ color: '#916848' });
    const flapGeo = new THREE.CapsuleGeometry(0.008, 0.036 * sxz, 4, 8);
    flapGeo.rotateZ(Math.PI / 2);
    flapGeo.scale(1, 0.72, 0.55);
    for (const sx of [-1, 1]) {
      const flap = createSculptMesh(flapGeo, pocketMat, { outline: 0.003 });
      flap.position.set(sx * 0.088 * sxz, 0.112 * sy, 0.122 * sxz);
      flap.rotation.y = sx * 0.58;
      torsoGroup.add(flap);
    }

    return {
      torsoGroup,
      sleeveL: buildSleeveMesh('#FFF6DF', '#E8D6B4', bodyScale),
      sleeveR: buildSleeveMesh('#FFF6DF', '#E8D6B4', bodyScale),
      calot: null,
    };
  }

  if (tenueId === 'projectionniste') {
    const torsoGroup = new THREE.Group();
    torsoGroup.name = 'tenue_projectionniste';

    const shellMat = createVillageMaterial({ map: getProjectionnisteTexture() });
    const shell = createSculptMesh(shellGeo, shellMat, { outline: 0.0068 });
    torsoGroup.add(shell);

    // Col de chemise crème 3D
    torsoGroup.add(buildShirtCollar3D('#FFF7E4', bodyScale));

    // 2 boutons dorés 3D (#E8A825) en haut de la bavette de la salopette (§3)
    const goldBtnMat = createVillageMaterial({ color: '#E8A825', roughness: 0.45, metalness: 0.22 });
    const btnGeo = new THREE.SphereGeometry(0.013, 12, 8);
    btnGeo.scale(1, 1, 0.48);
    for (const sx of [-1, 1]) {
      const btn = createSculptMesh(btnGeo, goldBtnMat, { outline: 0.0028 });
      btn.position.set(sx * 0.068 * sxz, 0.224 * sy, 0.120 * sxz);
      btn.rotation.y = sx * 0.42;
      torsoGroup.add(btn);
    }

    // Petite poche bavette 3D discrète
    const pocketMat = createVillageMaterial({ color: '#3E6A9B' });
    const pocketGeo = new THREE.BoxGeometry(0.072 * sxz, 0.044 * sy, 0.010);
    const pocket = createSculptMesh(pocketGeo, pocketMat, { outline: 0.0026 });
    pocket.position.set(0, 0.184 * sy, 0.132 * sxz);
    torsoGroup.add(pocket);

    return {
      torsoGroup,
      sleeveL: buildSleeveMesh('#FFF6DF', '#E8D6B4', bodyScale),
      sleeveR: buildSleeveMesh('#FFF6DF', '#E8D6B4', bodyScale),
      calot: null,
    };
  }

  if (tenueId === 'confiseur') {
    const torsoGroup = new THREE.Group();
    torsoGroup.name = 'tenue_confiseur';

    const shellMat = createVillageMaterial({ map: getConfiseurTexture() });
    const shell = createSculptMesh(shellGeo, shellMat, { outline: 0.0068 });
    torsoGroup.add(shell);

    // Col de chemise crème 3D
    torsoGroup.add(buildShirtCollar3D('#FFF7E4', bodyScale));

    // Petit nœud de tablier rose dans le dos (au-dessus de la queue)
    const bowBack = buildBowTie('#E8879B');
    bowBack.scale.setScalar(1.15);
    bowBack.position.set(0, 0.165 * sy, -0.145 * sxz);
    bowBack.rotation.y = Math.PI;
    torsoGroup.add(bowBack);

    return {
      torsoGroup,
      sleeveL: buildSleeveMesh('#FFF6DF', '#F4C6D0', bodyScale),
      sleeveR: buildSleeveMesh('#FFF6DF', '#F4C6D0', bodyScale),
      calot: null,
    };
  }

  if (tenueId === 'groom') {
    const torsoGroup = new THREE.Group();
    torsoGroup.name = 'tenue_groom';

    const shellMat = createVillageMaterial({ map: getGroomTexture() });
    const shell = createSculptMesh(shellGeo, shellMat, { outline: 0.0068 });
    torsoGroup.add(shell);

    torsoGroup.add(buildShirtCollar3D('#FFF9EC', bodyScale));

    const bow = buildBowTie('#231F20');
    bow.scale.setScalar(Math.max(0.84, sxz));
    bow.position.set(0, 0.276 * sy, 0.118 * sxz);
    torsoGroup.add(bow);

    // Double rangée de 6 boutons or 3D (restent parfaitement ronds sur le buste 7/9e de Boby !)
    const goldMat = createVillageMaterial({ color: '#EBB942', roughness: 0.45, metalness: 0.25 });
    const btnGeo = new THREE.SphereGeometry(0.0095, 10, 8);
    btnGeo.scale(1, 1, 0.48);
    const btnRows = [
      { y: 0.194, z: 0.132 },
      { y: 0.142, z: 0.141 },
      { y: 0.090, z: 0.148 },
    ];
    for (const row of btnRows) {
      for (const sx of [-1, 1]) {
        const btn = createSculptMesh(btnGeo, goldMat, { outline: 0.0024 });
        btn.position.set(sx * 0.036 * sxz, row.y * sy, row.z * sxz);
        torsoGroup.add(btn);
      }
    }

    // Épaulettes or 3D sculptées
    const epGeo = new THREE.CapsuleGeometry(0.013, 0.044 * sxz, 6, 10);
    for (const sx of [-1, 1]) {
      const ep = createSculptMesh(epGeo, goldMat, { outline: 0.0034 });
      ep.position.set(sx * 0.122 * sxz, 0.268 * sy, 0.0);
      ep.rotation.z = sx * -1.16;
      ep.scale.set(1, 1, 0.68);
      torsoGroup.add(ep);
    }

    // Badge « Directeur » or net et non déformé sur la poitrine gauche (+X)
    const badgeGeo = new THREE.BoxGeometry(0.056, 0.021, 0.007);
    const badgeFrontMat = createVillageMaterial({ map: getDirecteurBadgeTexture(), roughness: 0.55 });
    const badge = new THREE.Mesh(badgeGeo, [
      goldMat,
      goldMat,
      goldMat,
      goldMat,
      badgeFrontMat,
      goldMat,
    ]);
    badge.castShadow = true;
    badge.position.set(0.062 * sxz, 0.222 * sy, 0.119 * sxz);
    badge.rotation.y = 0.44;
    badge.rotation.x = -0.18;
    torsoGroup.add(badge);

    return {
      torsoGroup,
      sleeveL: buildSleeveMesh('#921E23', '#EBB942', bodyScale),
      sleeveR: buildSleeveMesh('#921E23', '#EBB942', bodyScale),
      calot: buildGroomCalot(),
    };
  }

  return { torsoGroup: null, sleeveL: null, sleeveR: null, calot: null };
}
