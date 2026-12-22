/**
 * Scène 3D miniature douce « La Place du Cinéma » pour l'Accueil (`HomePage.tsx`).
 *
 * 100 % pilotée par props (`programmationEnCours`, `momentDuJour`, `avatar`) — zéro fetch interne.
 * Esthétique maquette vinyle mat & bois peint :
 *  - Architecture biseautée douce (façade crépi crème, fronton cintré, tuiles rondes terracotta)
 *  - Marquise lumineuse aux coins arrondis + 5 affiches réelles 100 % visibles sur mobile portrait
 *  - Kiosque guichet sculpté à gauche, double porte cintrée vitrée, jardinières fleuries,
 *    réverbère de village, arbres feuillus arrondis, collines douces et ombres de contact au sol
 *  - Boby en groom devant le guichet + le villageois 3D du joueur sur le parvis pavé
 *  - Ambiance lumineuse douce pilotée par `momentDuJour` (`jour` / `soir` / `nuit`)
 */

import * as THREE from 'three';
import { ACCESSOIRES, CHAPEAUX, TENUES } from './vestiaire.js';
import { createVillageois } from './Villageois3D.js';
import { getEspeceSpec, isEspeceLancement } from './especes.js';
import { libererRendu } from '../rendu3d.js';

const ROOM_ACCENT_HEX = ['#C67D56', '#567EA8', '#7D679E', '#D17888', '#DCA242'];

function softMat(params = {}) {
  return new THREE.MeshStandardMaterial({
    roughness: 0.9,
    metalness: 0.0,
    ...params,
  });
}

function createRoundedBoxGeo(width, height, depth, radius = 0.08, segments = 4) {
  const r = Math.min(radius, width * 0.45, height * 0.45);
  const w = width / 2 - r;
  const h = height / 2 - r;
  const shape = new THREE.Shape();
  shape.moveTo(-w, -h - r);
  shape.lineTo(w, -h - r);
  shape.quadraticCurveTo(w + r, -h - r, w + r, -h);
  shape.lineTo(w + r, h);
  shape.quadraticCurveTo(w + r, h + r, w, h + r);
  shape.lineTo(-w, h + r);
  shape.quadraticCurveTo(-w - r, h + r, -w - r, h);
  shape.lineTo(-w - r, -h);
  shape.quadraticCurveTo(-w - r, -h - r, -w, -h - r);

  const bevel = Math.min(r * 0.55, depth * 0.28);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: segments,
    curveSegments: segments,
  });
  geo.center();
  return geo;
}

function createShadowBlobTexture() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 6, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(54, 34, 20, 0.36)');
  g.addColorStop(0.55, 'rgba(54, 34, 20, 0.16)');
  g.addColorStop(1.0, 'rgba(54, 34, 20, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createGlowSpriteTexture(hexColor = '#FFE9A8') {
  const S = 64;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, hexColor);
  g.addColorStop(0.38, 'rgba(255, 232, 165, 0.55)');
  g.addColorStop(1.0, 'rgba(255, 232, 165, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSkyTexture(moment) {
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (moment === 'nuit') {
    g.addColorStop(0.0, '#142038');
    g.addColorStop(0.5, '#213356');
    g.addColorStop(1.0, '#364A6E');
  } else if (moment === 'soir') {
    g.addColorStop(0.0, '#8A78B4');
    g.addColorStop(0.36, '#D6999E');
    g.addColorStop(0.68, '#F6C596');
    g.addColorStop(1.0, '#FDE8C8');
  } else {
    g.addColorStop(0.0, '#9AD0EE');
    g.addColorStop(0.48, '#C8E8F8');
    g.addColorStop(1.0, '#F7F6EC');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (moment === 'nuit') {
    const stars = [
      [54, 46, 2.3], [118, 86, 1.7], [174, 38, 2.1], [242, 72, 1.5],
      [304, 44, 2.0], [368, 62, 2.2], [428, 38, 1.6], [472, 80, 1.9],
      [88, 132, 1.5], [202, 120, 1.7], [330, 114, 1.5], [450, 126, 1.7],
      [148, 166, 1.3], [280, 152, 1.6], [396, 162, 1.4],
    ];
    ctx.fillStyle = '#FFF7DD';
    for (const [x, y, r] of stars) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFEAA8';
    ctx.beginPath();
    ctx.arc(412, 78, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1B2B4A';
    ctx.beginPath();
    ctx.arc(422, 72, 20, 0, Math.PI * 2);
    ctx.fill();
  } else if (moment === 'soir') {
    const sunGrad = ctx.createRadialGradient(110, 210, 10, 110, 210, 72);
    sunGrad.addColorStop(0.0, 'rgba(255, 246, 208, 0.92)');
    sunGrad.addColorStop(0.45, 'rgba(255, 220, 160, 0.45)');
    sunGrad.addColorStop(1.0, 'rgba(255, 220, 160, 0.0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(110, 210, 72, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStuccoTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FAF0DC';
  ctx.fillRect(0, 0, S, S);
  const flecks = ['#F3E4C8', '#FFF8EA', '#EFE0C1'];
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % S;
    const y = (i * 139) % S;
    const r = 2 + (i % 6);
    ctx.fillStyle = flecks[i % flecks.length];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCobbleTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#D2BE9E';
  ctx.fillRect(0, 0, S, S);

  const colors = ['#EDE0CA', '#E4D2B6', '#E8D9BF', '#DAC7A7', '#F0E4CF'];
  const rows = 8;
  const cols = 6;
  const rh = S / rows;
  const cw = S / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset + 3.5;
      const y = r * rh + 3.5;
      const w = cw - 7;
      const h = rh - 7;
      ctx.fillStyle = colors[(r * 7 + c * 3 + 12) % colors.length];
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGrassTexture() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8BC06A';
  ctx.fillRect(0, 0, S, S);
  const spots = [
    [28, 34, 18, '#7EB35E'],
    [94, 92, 20, '#7EB35E'],
    [90, 30, 14, '#9ACD79'],
    [32, 98, 15, '#9ACD79'],
  ];
  for (const [x, y, r, c] of spots) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPedimentSignTexture() {
  const W = 384;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#56341F';
  ctx.beginPath();
  ctx.roundRect(4, 4, W - 8, H - 8, 22);
  ctx.fill();

  ctx.strokeStyle = '#E8BE67';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(12, 12, W - 24, H - 24, 16);
  ctx.stroke();

  ctx.fillStyle = '#FCEAC0';
  ctx.font = '700 44px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CINÉMA', W / 2, H / 2 + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPosterFallbackTexture(roomNumber, title = null) {
  const W = 192;
  const H = 288;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (title) {
    ctx.fillStyle = ROOM_ACCENT_HEX[(roomNumber - 1) % ROOM_ACCENT_HEX.length];
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255, 250, 240, 0.2)';
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.38, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFDF8';
    ctx.font = '700 20px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shortTitle = title.length > 24 ? `${title.slice(0, 22)}…` : title;
    const words = shortTitle.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length <= 12) {
        cur = (cur + ' ' + w).trim();
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    lines.slice(0, 3).forEach((ln, idx) => {
      ctx.fillText(ln, W / 2, H * 0.36 + (idx - (Math.min(lines.length, 3) - 1) / 2) * 26);
    });
  } else {
    ctx.fillStyle = '#F7ECDA';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#C49566';
    ctx.lineWidth = 6;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(14, 14, W - 28, H - 64);
    ctx.setLineDash([]);
    ctx.fillStyle = '#9C6B3F';
    ctx.font = '700 56px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', W / 2, H * 0.42);
  }

  ctx.fillStyle = 'rgba(78, 47, 28, 0.9)';
  ctx.fillRect(0, H - 40, W, 40);
  ctx.fillStyle = '#FCEAC0';
  ctx.font = '700 20px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SALLE ${roomNumber}`, W / 2, H - 19);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildPlushTree(scale = 1.0, shadowMat = null) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.24, 0.95, 14),
    softMat({ color: '#8A5D3B' }),
  );
  trunk.position.y = 0.46;
  g.add(trunk);

  const foliageA = softMat({ color: '#5F9A58' });
  const foliageB = softMat({ color: '#74B268' });
  const foliageC = softMat({ color: '#50884B' });
  const puffs = [
    [0, 1.48, 0, 0.72, foliageA],
    [-0.44, 1.24, 0.16, 0.48, foliageB],
    [0.44, 1.28, 0.14, 0.5, foliageA],
    [0.06, 1.88, -0.05, 0.5, foliageB],
    [-0.22, 1.62, -0.24, 0.46, foliageC],
    [0.24, 1.6, 0.28, 0.4, foliageB],
  ];
  for (const [x, y, z, r, mat] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat);
    m.position.set(x, y, z);
    g.add(m);
  }

  if (shadowMat) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    g.add(sh);
  }

  g.scale.setScalar(scale);
  return g;
}

function buildFlowerBush(scale = 1.0, shadowMat = null) {
  const g = new THREE.Group();
  const m1 = softMat({ color: '#63A157' });
  const m2 = softMat({ color: '#7BB86B' });
  const puffs = [
    [0, 0.26, 0, 0.34, m1],
    [-0.24, 0.2, 0.09, 0.24, m2],
    [0.24, 0.21, 0.06, 0.25, m1],
    [0.04, 0.36, 0.12, 0.22, m2],
  ];
  for (const [x, y, z, r, mat] of puffs) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
    s.position.set(x, y, z);
    g.add(s);
  }

  // Petites fleurs pastel douces
  const flowerCols = ['#FFF6D8', '#F4A999', '#F8D479'];
  const flowerCoords = [
    [-0.2, 0.32, 0.26],
    [0.08, 0.44, 0.28],
    [0.26, 0.3, 0.22],
    [-0.06, 0.24, 0.32],
  ];
  flowerCoords.forEach(([fx, fy, fz], i) => {
    const f = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      softMat({ color: flowerCols[i % flowerCols.length] }),
    );
    f.position.set(fx, fy, fz);
    g.add(f);
  });

  if (shadowMat) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    g.add(sh);
  }

  g.scale.setScalar(scale);
  return g;
}

function buildPlanterPot() {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.15, 0.28, 14),
    softMat({ color: '#C97254' }),
  );
  pot.position.y = 0.14;
  g.add(pot);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.2, 0.032, 8, 18),
    softMat({ color: '#D88264' }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.27;
  g.add(rim);

  const bush = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 14, 12),
    softMat({ color: '#619C55' }),
  );
  bush.position.y = 0.42;
  g.add(bush);
  const top = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 12, 10),
    softMat({ color: '#78B468' }),
  );
  top.position.set(0.04, 0.56, 0.02);
  g.add(top);
  return g;
}

function buildCloud(scale = 1.0) {
  const g = new THREE.Group();
  const mat = softMat({ color: '#FFFDF7', roughness: 0.95 });
  const parts = [
    [0, 0, 0, 0.44],
    [-0.38, -0.07, 0, 0.32],
    [0.4, -0.05, 0, 0.34],
    [0.14, 0.19, 0, 0.3],
    [-0.14, 0.16, 0.04, 0.26],
  ];
  for (const [x, y, z, r] of parts) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
    m.scale.set(1.16, 0.82, 0.65);
    m.position.set(x, y, z);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

function disposeTree(obj) {
  if (!obj) return;
  obj.traverse((node) => {
    if (node.isMesh || node.isSprite) {
      if (node.geometry) node.geometry.dispose();
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (!m) continue;
        if (m.map && !m.userData?.keepMap) m.map.dispose?.();
        m.dispose?.();
      }
    }
  });
}

export class CinemaFacadeScene3D {
  constructor(
    canvas,
    {
      programmationEnCours = [],
      momentDuJour = 'jour',
      avatar = null,
      reducedMotion = false,
      onSelectRoom = null,
      onTapBoby = null,
    } = {},
  ) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(reducedMotion);
    this._moment = momentDuJour;
    this._disposed = false;
    this._posterLoadToken = 0;
    this._avatarKey = '';
    this._onSelectRoom = onSelectRoom;
    this._onTapBoby = onTapBoby;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#DCECF4', 18, 36);

    this.camera = new THREE.PerspectiveCamera(36, 9 / 16, 0.1, 60);
    this._baseCamPos = new THREE.Vector3(0, 2.55, 11.2);
    this._lookTarget = new THREE.Vector3(0, 1.85, 0);

    // Éclairage doux type maquette miniature
    this.hemiLight = new THREE.HemisphereLight(0xfffbf2, 0x99b47a, 1.28);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d8, 1.05);
    this.keyLight.position.set(-4.5, 8.2, 7.2);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xffe6cc, 0.42);
    this.fillLight.position.set(5.0, 4.2, 4.5);
    this.scene.add(this.fillLight);

    this.marqueeLight = new THREE.PointLight(0xffe4a0, 0.65, 10.5, 1.5);
    this.marqueeLight.position.set(0, 2.25, 2.15);
    this.scene.add(this.marqueeLight);

    this.lampLight = new THREE.PointLight(0xffe29a, 0.45, 5.5, 1.6);
    this.lampLight.position.set(2.05, 1.95, 1.85);
    this.scene.add(this.lampLight);

    this._skyTex = null;
    this._shadowTex = createShadowBlobTexture();
    this._shadowMat = new THREE.MeshBasicMaterial({
      map: this._shadowTex,
      transparent: true,
      depthWrite: false,
    });
    this._shadowMat.userData.keepMap = true;
    this._glowTex = createGlowSpriteTexture('#FFE8A6');

    this.clouds = [];
    this.bulbMats = [];
    this.bulbHalos = [];
    this.windowMats = [];
    this.posterMeshes = [];
    this.posterMats = [];
    this._doorSpillMat = null;
    this._lampGlassMat = null;
    this._lampHalo = null;

    this._buildEnvironment();
    this._buildCinemaFacade();

    // Boby devant son guichet (à gauche, bien cadré dans le viewport mobile)
    this.boby = createVillageois({
      espece: 'boby',
      fourrure: 0,
      tenue: 'groom',
      chapeau: null,
      expression: 'joyeux',
      objet: 'ticket',
    });
    this.boby.group.position.set(-0.92, 0.02, 2.18);
    this.boby.group.rotation.y = 0.28;
    this.boby.play('saluer');
    this.scene.add(this.boby.group);

    const bobyShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), this._shadowMat);
    bobyShadow.rotation.x = -Math.PI / 2;
    bobyShadow.position.set(-0.92, 0.03, 2.18);
    this.scene.add(bobyShadow);

    this.playerVillager = null;
    this.playerShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), this._shadowMat);
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.playerShadow.position.set(0.86, 0.03, 2.26);
    this.scene.add(this.playerShadow);

    this._textureLoader = new THREE.TextureLoader();
    this._textureLoader.setCrossOrigin('anonymous');

    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._pointerDownPos = null;
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointerup', this._onPointerUp);

    this.applyMoment(momentDuJour);
    this.updatePosters(programmationEnCours);
    this.updatePlayerAvatar(avatar);

    this._elapsed = 0;
    this._clock = new THREE.Clock();
    this._raf = 0;
    this._animate = this._animate.bind(this);
    this.resize();
    this._animate();
  }

  _onPointerDown(e) {
    this._pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  _onPointerUp(e) {
    if (!this._pointerDownPos || this._disposed) return;
    const dx = e.clientX - this._pointerDownPos.x;
    const dy = e.clientY - this._pointerDownPos.y;
    this._pointerDownPos = null;
    if (Math.hypot(dx, dy) > 12) return;

    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this._pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._pointer, this.camera);

    const posterHits = this._raycaster.intersectObjects(this.posterMeshes, false);
    if (posterHits.length > 0) {
      const room = posterHits[0].object.userData?.roomNumber;
      if (room && this._onSelectRoom) {
        this._onSelectRoom(room);
        return;
      }
    }

    if (this.boby) {
      const bobyHits = this._raycaster.intersectObject(this.boby.group, true);
      if (bobyHits.length > 0) {
        this.boby.play('saluer');
        this._onTapBoby?.();
      }
    }
  }

  _buildEnvironment() {
    // Pelouse douce
    const grassMat = softMat({ map: createGrassTexture(), roughness: 0.95 });
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(22, 48), grassMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = -0.02;
    this.scene.add(lawn);

    // Collines douces à l'arrière-plan pour un horizon organique
    const hillMat1 = softMat({ color: '#82B664', roughness: 0.96 });
    const hillMat2 = softMat({ color: '#74A95A', roughness: 0.96 });
    const hills = [
      [-4.8, -0.6, -6.5, 4.6, 1.7, 3.2, hillMat1],
      [4.5, -0.5, -6.8, 5.0, 1.9, 3.4, hillMat2],
      [0.2, -0.9, -8.5, 6.2, 2.1, 3.8, hillMat1],
    ];
    for (const [hx, hy, hz, sx, sy, sz, mat] of hills) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat);
      h.scale.set(sx, sy, sz);
      h.position.set(hx, hy, hz);
      this.scene.add(h);
    }

    // Parvis pavé rond & bordure pierre douce
    const cobbleMat = softMat({ map: createCobbleTexture(), roughness: 0.92 });
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.35, 4.45, 0.05, 44), cobbleMat);
    plaza.position.set(0, -0.005, 1.85);
    this.scene.add(plaza);

    const curb = new THREE.Mesh(
      new THREE.TorusGeometry(4.38, 0.085, 10, 56),
      softMat({ color: '#EAE0CC' }),
    );
    curb.rotation.x = Math.PI / 2;
    curb.position.set(0, 0.02, 1.85);
    this.scene.add(curb);

    // Ombre douce sous le cinéma
    const buildingShadow = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 3.4), this._shadowMat);
    buildingShadow.rotation.x = -Math.PI / 2;
    buildingShadow.position.set(0, 0.022, -0.2);
    this.scene.add(buildingShadow);

    // Halos lumineux de porte le soir et la nuit
    this._doorSpillMat = new THREE.MeshBasicMaterial({
      color: 0xffdf94,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.3), this._doorSpillMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(0, 0.032, 1.75);
    this.scene.add(spill);

    // Arbres ronds feuillus & massifs fleuris
    const treeL = buildPlushTree(1.22, this._shadowMat);
    treeL.position.set(-2.95, 0, -0.35);
    this.scene.add(treeL);

    const treeR = buildPlushTree(1.18, this._shadowMat);
    treeR.position.set(3.0, 0, -0.25);
    this.scene.add(treeR);

    const backTreeL = buildPlushTree(1.05);
    backTreeL.position.set(-3.45, 0, -2.9);
    this.scene.add(backTreeL);

    const backTreeR = buildPlushTree(1.08);
    backTreeR.position.set(3.55, 0, -2.7);
    this.scene.add(backTreeR);

    const bushL = buildFlowerBush(0.95, this._shadowMat);
    bushL.position.set(-2.22, 0, 1.65);
    this.scene.add(bushL);

    const bushR = buildFlowerBush(0.96, this._shadowMat);
    bushR.position.set(2.26, 0, 1.15);
    this.scene.add(bushR);

    // Réverbère de village chaleureux à droite
    const lamp = new THREE.Group();
    const iron = softMat({ color: '#4A433D', roughness: 0.65 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.065, 1.85, 12), iron);
    pole.position.y = 0.92;
    lamp.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.16, 12), iron);
    base.position.y = 0.08;
    lamp.add(base);
    this._lampGlassMat = new THREE.MeshBasicMaterial({ color: 0xfff0be });
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.24, 8), this._lampGlassMat);
    lantern.position.y = 1.94;
    lamp.add(lantern);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.13, 8), iron);
    cap.position.y = 2.11;
    lamp.add(cap);
    this._lampHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this._glowTex,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    );
    this._lampHalo.scale.set(0.9, 0.9, 1);
    this._lampHalo.position.y = 1.94;
    lamp.add(this._lampHalo);
    lamp.position.set(2.02, 0, 1.75);
    this.scene.add(lamp);

    // Petit chevalet en bois à droite
    const easel = new THREE.Group();
    const board = new THREE.Mesh(createRoundedBoxGeo(0.42, 0.56, 0.06, 0.04), softMat({ color: '#7D5031' }));
    board.position.set(0, 0.34, 0);
    board.rotation.x = -0.14;
    easel.add(board);
    const slate = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.42), softMat({ color: '#3B484A' }));
    slate.position.set(0, 0.35, 0.036);
    slate.rotation.x = -0.14;
    easel.add(slate);
    easel.position.set(1.66, 0, 1.48);
    easel.rotation.y = -0.35;
    this.scene.add(easel);

    // Nuages moelleux (visibles de jour)
    const cloud1 = buildCloud(1.05);
    cloud1.position.set(-1.65, 5.1, -3.5);
    this.scene.add(cloud1);
    const cloud2 = buildCloud(0.84);
    cloud2.position.set(1.85, 5.45, -3.8);
    this.scene.add(cloud2);
    const cloud3 = buildCloud(0.68);
    cloud3.position.set(-0.05, 5.85, -4.2);
    this.scene.add(cloud3);
    this.clouds.push(cloud1, cloud2, cloud3);
  }

  _buildCinemaFacade() {
    const facadeGroup = new THREE.Group();
    const stuccoTex = createStuccoTexture();

    // Corps principal biseauté aux coins doux
    const body = new THREE.Mesh(
      createRoundedBoxGeo(3.96, 3.04, 2.15, 0.14, 5),
      softMat({ map: stuccoTex, roughness: 0.92 }),
    );
    body.position.set(0, 1.54, -0.35);
    facadeGroup.add(body);

    // Soubassement pierre douce arrondie
    const plinth = new THREE.Mesh(
      createRoundedBoxGeo(4.08, 0.48, 2.24, 0.08, 4),
      softMat({ color: '#E4D1B0' }),
    );
    plinth.position.set(0, 0.24, -0.35);
    facadeGroup.add(plinth);

    // Toit terracotta doux + rangée de tuiles rondes sculptées en bordure
    const roof = new THREE.Mesh(
      createRoundedBoxGeo(4.32, 0.36, 2.48, 0.12, 4),
      softMat({ color: '#D8785A', roughness: 0.88 }),
    );
    roof.position.set(0, 3.16, -0.28);
    facadeGroup.add(roof);

    const tileGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.42, 10);
    tileGeo.rotateX(Math.PI / 2);
    const tileMatA = softMat({ color: '#DF8365' });
    const tileMatB = softMat({ color: '#CC6B4E' });
    for (let i = 0; i < 17; i++) {
      const tx = -1.96 + (i / 16) * 3.92;
      const tile = new THREE.Mesh(tileGeo, i % 2 === 0 ? tileMatA : tileMatB);
      tile.position.set(tx, 3.04, 0.84);
      tile.rotation.x = 0.22;
      facadeGroup.add(tile);
    }

    // Fronton cintré bien au-dessus du toit (zéro chevauchement avec les tuiles !)
    const pedimentBase = new THREE.Mesh(
      createRoundedBoxGeo(2.08, 0.56, 0.44, 0.1, 4),
      softMat({ map: stuccoTex }),
    );
    pedimentBase.position.set(0, 3.62, 0.48);
    facadeGroup.add(pedimentBase);

    const pedimentArch = new THREE.Mesh(
      new THREE.CylinderGeometry(1.04, 1.04, 0.44, 28, 1, false, 0, Math.PI),
      softMat({ map: stuccoTex }),
    );
    pedimentArch.rotation.z = Math.PI / 2;
    pedimentArch.rotation.y = Math.PI / 2;
    pedimentArch.position.set(0, 3.74, 0.48);
    facadeGroup.add(pedimentArch);

    const pedimentTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.04, 0.085, 12, 32, Math.PI),
      softMat({ color: '#D8785A' }),
    );
    pedimentTrim.position.set(0, 3.74, 0.7);
    facadeGroup.add(pedimentTrim);

    // Enseigne CINÉMA parfaitement dégagée dans le fronton
    const signPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 0.5),
      new THREE.MeshBasicMaterial({ map: createPedimentSignTexture(), transparent: true }),
    );
    signPlane.position.set(0, 3.84, 0.74);
    facadeGroup.add(signPlane);

    // Marquise lumineuse aux coins arrondis portant les 5 affiches (largeur compacte 3.24 pour zéro rognage mobile)
    const marqueeBox = new THREE.Mesh(
      createRoundedBoxGeo(3.32, 1.12, 0.48, 0.09, 4),
      softMat({ color: '#633B22' }),
    );
    marqueeBox.position.set(0, 2.24, 0.9);
    facadeGroup.add(marqueeBox);

    // Petit auvent tuiles doux sur la marquise
    const awning = new THREE.Mesh(
      createRoundedBoxGeo(3.52, 0.18, 0.68, 0.07, 4),
      softMat({ color: '#D8785A' }),
    );
    awning.rotation.x = 0.2;
    awning.position.set(0, 2.84, 0.94);
    facadeGroup.add(awning);

    // Ampoules chaudes + halos doux autour de la marquise
    const bulbGeo = new THREE.SphereGeometry(0.048, 10, 8);
    for (let i = 0; i < 11; i++) {
      const x = -1.52 + (i / 10) * 3.04;
      for (const y of [2.72, 1.76]) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xfff2c6 });
        this.bulbMats.push(mat);
        const bulb = new THREE.Mesh(bulbGeo, mat);
        bulb.position.set(x, y, 1.15);
        facadeGroup.add(bulb);

        if (i % 2 === 0) {
          const halo = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: this._glowTex,
              transparent: true,
              opacity: 0.28,
              depthWrite: false,
            }),
          );
          halo.scale.set(0.32, 0.32, 1);
          halo.position.set(x, y, 1.17);
          this.bulbHalos.push(halo);
          facadeGroup.add(halo);
        }
      }
    }

    // 5 cadres d'affiches cliquables, espacés proprement dans la marquise
    const frameMat = softMat({ color: '#E6BC63', roughness: 0.55 });
    const posterXs = [-1.2, -0.6, 0, 0.6, 1.2];
    for (let i = 0; i < 5; i++) {
      const x = posterXs[i];
      const frame = new THREE.Mesh(createRoundedBoxGeo(0.55, 0.82, 0.06, 0.03, 3), frameMat);
      frame.position.set(x, 2.24, 1.14);
      facadeGroup.add(frame);

      const fallbackTex = createPosterFallbackTexture(i + 1, null);
      const pMat = softMat({
        map: fallbackTex,
        roughness: 0.72,
        emissive: new THREE.Color('#000000'),
        emissiveIntensity: 0.0,
      });
      this.posterMats.push(pMat);
      const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.73), pMat);
      pMesh.position.set(x, 2.24, 1.18);
      pMesh.userData.roomNumber = i + 1;
      this.posterMeshes.push(pMesh);
      facadeGroup.add(pMesh);
    }

    // Double porte cintrée en noyer + carreaux lumineux + marche pierre
    const step = new THREE.Mesh(
      createRoundedBoxGeo(1.36, 0.1, 0.44, 0.04, 3),
      softMat({ color: '#E8DAC2' }),
    );
    step.position.set(0, 0.05, 0.88);
    facadeGroup.add(step);

    const doorFrame = new THREE.Mesh(
      createRoundedBoxGeo(1.14, 1.1, 0.14, 0.06, 3),
      softMat({ color: '#583620' }),
    );
    doorFrame.position.set(0, 0.58, 0.72);
    facadeGroup.add(doorFrame);

    const doorMat = softMat({ color: '#845435' });
    const doorRect = new THREE.Mesh(createRoundedBoxGeo(0.96, 0.94, 0.14, 0.04, 3), doorMat);
    doorRect.position.set(0, 0.5, 0.74);
    facadeGroup.add(doorRect);

    const doorArch = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.14, 24), doorMat);
    doorArch.rotation.x = Math.PI / 2;
    doorArch.position.set(0, 0.96, 0.74);
    facadeGroup.add(doorArch);

    // 2 carreaux chauds dans la double porte
    for (const dx of [-0.21, 0.21]) {
      const glassMat = new THREE.MeshBasicMaterial({ color: 0xfbe7b5 });
      this.windowMats.push(glassMat);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.42), glassMat);
      glass.position.set(dx, 0.84, 0.82);
      facadeGroup.add(glass);
    }

    for (const hx of [-0.08, 0.08]) {
      const handle = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 10, 8),
        softMat({ color: '#E8BE67', roughness: 0.45 }),
      );
      handle.position.set(hx, 0.56, 0.84);
      facadeGroup.add(handle);
    }

    // 2 jardinières topiaires en pot terracotta encadrant la porte
    const potL = buildPlanterPot();
    potL.position.set(-0.76, 0.02, 0.96);
    facadeGroup.add(potL);
    const potR = buildPlanterPot();
    potR.position.set(0.76, 0.02, 0.96);
    facadeGroup.add(potR);

    // 2 fenêtres cintrées chaleureuses à gauche et droite
    const rimMat = softMat({ color: '#94623C' });
    for (const wx of [-1.32, 1.32]) {
      const rim = new THREE.Mesh(createRoundedBoxGeo(0.68, 0.76, 0.1, 0.05, 3), rimMat);
      rim.position.set(wx, 0.86, 0.72);
      facadeGroup.add(rim);

      const winMat = new THREE.MeshBasicMaterial({ color: 0xfce9bc });
      this.windowMats.push(winMat);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.62), winMat);
      pane.position.set(wx, 0.86, 0.78);
      facadeGroup.add(pane);
    }

    // Kiosque Guichet en bois sculpté à gauche (recentré pour rester 100 % dans le cadre mobile !)
    const boothGroup = new THREE.Group();
    const boothBase = new THREE.Mesh(
      createRoundedBoxGeo(0.78, 0.72, 0.58, 0.06, 3),
      softMat({ color: '#A36F46' }),
    );
    boothBase.position.set(0, 0.36, 0);
    boothGroup.add(boothBase);

    const boothTop = new THREE.Mesh(
      createRoundedBoxGeo(0.88, 0.08, 0.68, 0.03, 3),
      softMat({ color: '#75492B' }),
    );
    boothTop.position.set(0, 0.74, 0);
    boothGroup.add(boothTop);

    const boothRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 0.4, 4),
      softMat({ color: '#D8785A' }),
    );
    boothRoof.rotation.y = Math.PI / 4;
    boothRoof.position.set(0, 1.48, 0);
    boothGroup.add(boothRoof);

    const postGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.58, 10);
    const postMat = softMat({ color: '#75492B' });
    for (const px of [-0.32, 0.32]) {
      for (const pz of [-0.22, 0.22]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(px, 1.04, pz);
        boothGroup.add(post);
      }
    }

    boothGroup.position.set(-1.56, 0, 1.44);
    boothGroup.rotation.y = 0.28;
    facadeGroup.add(boothGroup);

    this.scene.add(facadeGroup);
  }

  applyMoment(moment = 'jour') {
    const clean = moment === 'nuit' || moment === 'soir' ? moment : 'jour';
    this._moment = clean;

    if (this._skyTex) this._skyTex.dispose();
    this._skyTex = createSkyTexture(clean);
    this.scene.background = this._skyTex;

    const showClouds = clean === 'jour';
    for (const c of this.clouds) c.visible = showClouds;

    if (clean === 'nuit') {
      this.scene.fog.color.set('#283A5C');
      this.hemiLight.color.setHex(0x88a4d6);
      this.hemiLight.groundColor.setHex(0x362820);
      this.hemiLight.intensity = 0.85;
      this.keyLight.color.setHex(0xa8c2eb);
      this.keyLight.intensity = 0.62;
      this.keyLight.position.set(3.5, 7.2, 5.8);
      this.marqueeLight.intensity = 2.0;
      this.lampLight.intensity = 1.45;

      for (const m of this.windowMats) m.color.setHex(0xffdf8d);
      for (const m of this.bulbMats) m.color.setHex(0xfff6d8);
      for (const h of this.bulbHalos) h.material.opacity = 0.65;
      if (this._lampHalo) this._lampHalo.material.opacity = 0.72;
      for (const m of this.posterMats) {
        m.emissive.setHex(0xffe9a8);
        m.emissiveIntensity = 0.28;
      }
      if (this._doorSpillMat) this._doorSpillMat.opacity = 0.34;
    } else if (clean === 'soir') {
      this.scene.fog.color.set('#EBC3A4');
      this.hemiLight.color.setHex(0xffe5c8);
      this.hemiLight.groundColor.setHex(0x8c6d5a);
      this.hemiLight.intensity = 1.15;
      this.keyLight.color.setHex(0xffc78e);
      this.keyLight.intensity = 1.02;
      this.keyLight.position.set(-5.2, 4.8, 6.0);
      this.marqueeLight.intensity = 1.2;
      this.lampLight.intensity = 0.9;

      for (const m of this.windowMats) m.color.setHex(0xffebb5);
      for (const m of this.bulbMats) m.color.setHex(0xfff1c4);
      for (const h of this.bulbHalos) h.material.opacity = 0.44;
      if (this._lampHalo) this._lampHalo.material.opacity = 0.5;
      for (const m of this.posterMats) {
        m.emissive.setHex(0xffe9a8);
        m.emissiveIntensity = 0.14;
      }
      if (this._doorSpillMat) this._doorSpillMat.opacity = 0.16;
    } else {
      this.scene.fog.color.set('#E6F2F4');
      this.hemiLight.color.setHex(0xfffcf5);
      this.hemiLight.groundColor.setHex(0x9BB87A);
      this.hemiLight.intensity = 1.28;
      this.keyLight.color.setHex(0xfff4e0);
      this.keyLight.intensity = 1.05;
      this.keyLight.position.set(-4.5, 8.2, 7.2);
      this.marqueeLight.intensity = 0.5;
      this.lampLight.intensity = 0.25;

      for (const m of this.windowMats) m.color.setHex(0xf9edd1);
      for (const m of this.bulbMats) m.color.setHex(0xfff5d6);
      for (const h of this.bulbHalos) h.material.opacity = 0.22;
      if (this._lampHalo) this._lampHalo.material.opacity = 0.22;
      for (const m of this.posterMats) {
        m.emissive.setHex(0xffe9a8);
        m.emissiveIntensity = 0.04;
      }
      if (this._doorSpillMat) this._doorSpillMat.opacity = 0.0;
    }
  }

  updatePosters(programmationEnCours = []) {
    const token = ++this._posterLoadToken;
    const byRoom = new Map();
    if (Array.isArray(programmationEnCours)) {
      for (const item of programmationEnCours) {
        if (item && typeof item.salle === 'number') {
          byRoom.set(item.salle, item);
        }
      }
    }

    for (let i = 0; i < 5; i++) {
      const roomNum = i + 1;
      const mat = this.posterMats[i];
      if (!mat) continue;
      const entry = byRoom.get(roomNum) || null;
      const title = entry?.title || null;
      const posterUrl = entry?.posterUrl || null;

      const prevMap = mat.map;
      mat.map = createPosterFallbackTexture(roomNum, title);
      mat.needsUpdate = true;
      if (prevMap) prevMap.dispose();

      if (posterUrl) {
        this._textureLoader.load(
          posterUrl,
          (loadedTex) => {
            if (this._disposed || token !== this._posterLoadToken) {
              loadedTex.dispose();
              return;
            }
            loadedTex.colorSpace = THREE.SRGBColorSpace;
            const old = mat.map;
            mat.map = loadedTex;
            mat.needsUpdate = true;
            if (old) old.dispose();
          },
          undefined,
          () => {},
        );
      }
    }
  }

  updatePlayerAvatar(avatar) {
    const valid =
      avatar &&
      typeof avatar === 'object' &&
      typeof avatar.espece === 'string' &&
      isEspeceLancement(avatar.espece);

    const cfg = valid
      ? avatar
      : { espece: 'lapin', fourrure: 0, tenue: 'ouvreur', chapeau: null, accessoire: null };

    const key = `${cfg.espece}|${cfg.fourrure ?? 0}|${cfg.tenue || 'ouvreur'}|${cfg.chapeau || ''}|${cfg.accessoire || ''}`;
    if (key === this._avatarKey) return;
    this._avatarKey = key;

    if (this.playerVillager) {
      this.scene.remove(this.playerVillager.group);
      this.playerVillager.dispose();
      this.playerVillager = null;
    }

    const spec = getEspeceSpec(cfg.espece);
    const maxFur = Math.max(0, (spec.fourrures?.length || 1) - 1);
    const fourrure =
      typeof cfg.fourrure === 'number'
        ? Math.max(0, Math.min(maxFur, Math.round(cfg.fourrure)))
        : 0;
    const allowedTenues = new Set(TENUES);
    const tenue = allowedTenues.has(cfg.tenue) ? cfg.tenue : 'ouvreur';
    const allowedHats = new Set(CHAPEAUX);
    const chapeau = allowedHats.has(cfg.chapeau) ? cfg.chapeau : null;
    const allowedAcc = new Set(ACCESSOIRES);
    const objet = allowedAcc.has(cfg.accessoire) ? cfg.accessoire : null;

    const v = createVillageois({
      espece: cfg.espece,
      fourrure,
      tenue,
      chapeau,
      expression: 'joyeux',
      objet,
    });
    v.group.position.set(0.86, 0.02, 2.26);
    v.group.rotation.y = -0.26;
    v.play(objet ? 'tenir' : 'repos');
    this.scene.add(v.group);
    this.playerVillager = v;
  }

  updateProps({ programmationEnCours, momentDuJour, avatar, reducedMotion, onSelectRoom, onTapBoby }) {
    if (reducedMotion !== undefined) this.reducedMotion = Boolean(reducedMotion);
    if (onSelectRoom !== undefined) this._onSelectRoom = onSelectRoom;
    if (onTapBoby !== undefined) this._onTapBoby = onTapBoby;
    if (momentDuJour && momentDuJour !== this._moment) this.applyMoment(momentDuJour);
    if (programmationEnCours !== undefined) this.updatePosters(programmationEnCours);
    if (avatar !== undefined) this.updatePlayerAvatar(avatar);
  }

  resize() {
    if (this._disposed || !this.canvas) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent ? parent.clientWidth : this.canvas.clientWidth || 360);
    const h = Math.max(1, parent ? parent.clientHeight : this.canvas.clientHeight || 640);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;

    // Cadrage portrait mobile généreux : les 5 affiches, le guichet, Boby et le réverbère rentrent sans rognage !
    if (aspect < 0.62) {
      this.camera.fov = 38;
      this._baseCamPos.set(0, 2.6, 11.4);
      this._lookTarget.set(0, 1.92, 0);
    } else if (aspect < 0.85) {
      this.camera.fov = 37;
      this._baseCamPos.set(0, 2.45, 9.8);
      this._lookTarget.set(0, 1.82, 0);
    } else if (aspect < 1.15) {
      this.camera.fov = 36;
      this._baseCamPos.set(0, 2.3, 8.6);
      this._lookTarget.set(0, 1.72, 0);
    } else {
      this.camera.fov = 34;
      this._baseCamPos.set(0, 2.2, 7.6);
      this._lookTarget.set(0, 1.65, 0);
    }
    this.camera.position.copy(this._baseCamPos);
    this.camera.lookAt(this._lookTarget);
    this.camera.updateProjectionMatrix();
  }

  _animate() {
    if (this._disposed) return;
    this._raf = requestAnimationFrame(this._animate);
    const dt = Math.min(this._clock.getDelta(), 0.1);

    if (!this.reducedMotion) {
      this._elapsed += dt;
      this.boby?.update(dt);
      this.playerVillager?.update(dt);

      if (this._moment === 'jour') {
        this.clouds.forEach((c, idx) => {
          c.position.x += dt * (idx === 0 ? 0.055 : idx === 1 ? 0.04 : 0.03);
          if (c.position.x > 4.6) c.position.x = -4.6;
        });
      }

      this.bulbMats.forEach((mat, i) => {
        const amp = this._moment === 'jour' ? 0.06 : 0.18;
        const wave = 1 - amp + amp * Math.sin(this._elapsed * 2.6 + i * 0.6);
        mat.color.setRGB(1.0 * wave, 0.93 * wave, 0.74 * wave);
      });

      this.camera.position.x = this._baseCamPos.x + Math.sin(this._elapsed * 0.28) * 0.1;
      this.camera.position.y = this._baseCamPos.y + Math.sin(this._elapsed * 0.4) * 0.035;
      this.camera.lookAt(this._lookTarget);
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    cancelAnimationFrame(this._raf);
    this.canvas?.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas?.removeEventListener('pointerup', this._onPointerUp);
    if (this.boby) {
      this.scene.remove(this.boby.group);
      this.boby.dispose();
      this.boby = null;
    }
    if (this.playerVillager) {
      this.scene.remove(this.playerVillager.group);
      this.playerVillager.dispose();
      this.playerVillager = null;
    }
    if (this._skyTex) {
      this._skyTex.dispose();
      this._skyTex = null;
    }
    if (this._shadowTex) {
      this._shadowTex.dispose();
      this._shadowTex = null;
    }
    if (this._glowTex) {
      this._glowTex.dispose();
      this._glowTex = null;
    }
    disposeTree(this.scene);
    libererRendu(this.renderer);
  }
}
