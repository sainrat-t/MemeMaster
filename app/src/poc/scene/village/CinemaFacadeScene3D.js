/**
 * Scène 3D toon « La place » plein écran pour l'Accueil (`HomePage.tsx`).
 *
 * 100 % pilotée par props (`programmationEnCours`, `momentDuJour`, `avatar`) — zéro fetch interne.
 * Tous les matériaux décor passent par `materialFactory.js` en mode toon 4 paliers `[150, 198, 232, 255]`.
 *
 * Éléments :
 *  - Place pavée chaleureuse entourée d'herbe, arbres ronds feuillus, buissons et panneau ardoise
 *  - Façade crème de cinéma de village, fronton cintré, toit tuiles terracotta, guichet bois latéral,
 *    double porte cintrée en noyer, fenêtres chaleureuses
 *  - Marquise lumineuse bordée d'ampoules laiton + 5 affiches réelles cliquables (raycast)
 *  - Boby en uniforme de groom devant le guichet + le villageois 3D du joueur sur le parvis
 *  - Lumière ciel + scène pilotée par `momentDuJour` (`jour` / `soir` / `nuit`)
 */

import * as THREE from 'three';
import { createStandardMaterial } from '../materialFactory.js';
import { createVillageois } from './Villageois3D.js';
import { getEspeceSpec, isEspeceLancement } from './especes.js';

const ROOM_ACCENT_HEX = ['#B8734B', '#466E9C', '#6B558F', '#C96B7C', '#D89B37'];

function toonMat(params) {
  return createStandardMaterial(params, { mode: 'toon' });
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
    g.addColorStop(0.0, '#101A30');
    g.addColorStop(0.55, '#1B2B4B');
    g.addColorStop(1.0, '#2B3E5E');
  } else if (moment === 'soir') {
    g.addColorStop(0.0, '#7E65A8');
    g.addColorStop(0.52, '#EA9D72');
    g.addColorStop(1.0, '#FBE0B4');
  } else {
    g.addColorStop(0.0, '#8AC7EC');
    g.addColorStop(0.52, '#BBE1F6');
    g.addColorStop(1.0, '#EDF7FC');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (moment === 'nuit') {
    const stars = [
      [54, 44, 2.4], [112, 82, 1.8], [168, 36, 2.2], [234, 68, 1.6],
      [296, 42, 2.0], [358, 60, 2.3], [420, 34, 1.7], [468, 76, 2.0],
      [84, 128, 1.5], [198, 118, 1.7], [326, 110, 1.5], [446, 124, 1.8],
      [142, 162, 1.4], [278, 148, 1.6], [392, 158, 1.4],
    ];
    ctx.fillStyle = '#FFF6D8';
    for (const [x, y, r] of stars) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFE9A8';
    ctx.beginPath();
    ctx.arc(416, 74, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14213B';
    ctx.beginPath();
    ctx.arc(425, 68, 19, 0, Math.PI * 2);
    ctx.fill();
  } else if (moment === 'soir') {
    ctx.fillStyle = 'rgba(255, 236, 178, 0.85)';
    ctx.beginPath();
    ctx.arc(104, 188, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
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
  ctx.fillStyle = '#C9B393';
  ctx.fillRect(0, 0, S, S);

  const colors = ['#E4D4BA', '#D9C5A5', '#DECBA9', '#CEB997', '#E7DAC3'];
  const rows = 8;
  const cols = 6;
  const rh = S / rows;
  const cw = S / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset + 3;
      const y = r * rh + 3;
      const w = cw - 6;
      const h = rh - 6;
      ctx.fillStyle = colors[(r * 7 + c * 3 + 10) % colors.length];
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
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
  ctx.fillStyle = '#7FB65A';
  ctx.fillRect(0, 0, S, S);
  const drawTuft = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawTuft(28, 36, 12, '#70A64D');
  drawTuft(96, 94, 14, '#70A64D');
  drawTuft(92, 32, 9, '#91C76B');
  drawTuft(34, 96, 10, '#91C76B');
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRoofTilesTexture() {
  const W = 256;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#D47152';
  ctx.fillRect(0, 0, W, H);
  for (let r = 0; r < 4; r++) {
    const y = r * 32;
    ctx.fillStyle = r % 2 === 0 ? '#DF7E5E' : '#C96346';
    ctx.fillRect(0, y, W, 16);
    ctx.strokeStyle = 'rgba(75, 36, 22, 0.25)';
    ctx.lineWidth = 3;
    for (let c = 0; c < 8; c++) {
      ctx.beginPath();
      ctx.arc(c * 32 + 16 + (r % 2) * 16, y + 24, 16, 0, Math.PI);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSignTexture(text, bgHex = '#4B2D1B', fgHex = '#F9E3A8') {
  const W = 256;
  const H = 64;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#E4B65B';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.fillStyle = fgHex;
  ctx.font = '700 28px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H / 2 + 2);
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
    ctx.fillStyle = 'rgba(255, 250, 240, 0.22)';
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.38, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFDF8';
    ctx.font = '700 20px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shortTitle = title.length > 26 ? `${title.slice(0, 24)}…` : title;
    const words = shortTitle.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length <= 13) {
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
    ctx.fillStyle = '#F6EAD4';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#B58152';
    ctx.lineWidth = 6;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(14, 14, W - 28, H - 64);
    ctx.setLineDash([]);
    ctx.fillStyle = '#8C5B34';
    ctx.font = '700 62px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', W / 2, H * 0.42);
  }

  ctx.fillStyle = 'rgba(75, 45, 27, 0.88)';
  ctx.fillRect(0, H - 42, W, 42);
  ctx.fillStyle = '#F9E3A8';
  ctx.font = '700 22px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SALLE ${roomNumber}`, W / 2, H - 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildRoundTree(scale = 1.0) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.2, 0.85, 10),
    toonMat({ color: '#7D5336' }),
  );
  trunk.position.y = 0.42;
  g.add(trunk);

  const leafMain = toonMat({ color: '#4E8C4A' });
  const leafLight = toonMat({ color: '#6AA85B' });
  const blobs = [
    [0, 1.38, 0, 0.68, leafMain],
    [-0.38, 1.15, 0.14, 0.46, leafLight],
    [0.36, 1.18, 0.12, 0.48, leafMain],
    [0.05, 1.72, -0.06, 0.44, leafLight],
  ];
  for (const [x, y, z, r, mat] of blobs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
    m.position.set(x, y, z);
    g.add(m);
  }

  g.scale.setScalar(scale);
  return g;
}

function buildBush(scale = 1.0) {
  const g = new THREE.Group();
  const mat1 = toonMat({ color: '#589748' });
  const mat2 = toonMat({ color: '#74B55B' });
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mat1);
  s1.position.set(0, 0.24, 0);
  g.add(s1);
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mat2);
  s2.position.set(-0.22, 0.19, 0.08);
  g.add(s2);
  const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mat1);
  s3.position.set(0.22, 0.19, 0.05);
  g.add(s3);
  g.scale.setScalar(scale);
  return g;
}

function buildCloud(scale = 1.0) {
  const g = new THREE.Group();
  const mat = toonMat({ color: '#FFFDF8' });
  const parts = [
    [0, 0, 0, 0.42],
    [-0.38, -0.06, 0, 0.3],
    [0.4, -0.05, 0, 0.32],
    [0.14, 0.18, 0, 0.28],
  ];
  for (const [x, y, z, r] of parts) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    m.scale.set(1.18, 0.82, 0.6);
    m.position.set(x, y, z);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

function disposeTree(obj) {
  if (!obj) return;
  obj.traverse((node) => {
    if (node.isMesh) {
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
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 9 / 16, 0.1, 60);
    this._baseCamPos = new THREE.Vector3(0, 2.25, 8.6);
    this._lookTarget = new THREE.Vector3(0, 1.55, 0);

    // Lumières pilotées par momentDuJour
    this.hemiLight = new THREE.HemisphereLight(0xfffaf0, 0x86a65c, 1.12);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff3dd, 1.32);
    this.keyLight.position.set(-4.2, 7.6, 6.2);
    this.scene.add(this.keyLight);

    this.marqueeLight = new THREE.PointLight(0xffe7a0, 0.45, 10.0, 1.4);
    this.marqueeLight.position.set(0, 2.25, 2.05);
    this.scene.add(this.marqueeLight);

    this._skyTex = null;
    this.clouds = [];
    this.bulbMats = [];
    this.windowMats = [];
    this.posterMeshes = [];
    this.posterMats = [];
    this._doorSpillMat = null;

    this._buildEnvironment();
    this._buildCinemaFacade();

    // Boby en uniforme de groom devant le guichet (réservé Boby)
    this.boby = createVillageois({
      espece: 'boby',
      fourrure: 0,
      tenue: 'groom',
      chapeau: null,
      expression: 'joyeux',
      objet: 'ticket',
    });
    this.boby.group.position.set(-1.12, 0, 2.15);
    this.boby.group.rotation.y = 0.28;
    this.boby.play('saluer');
    this.scene.add(this.boby.group);

    this.playerVillager = null;

    this._textureLoader = new THREE.TextureLoader();
    this._textureLoader.setCrossOrigin('anonymous');

    // Raycaster interactif (cliquer une affiche ou Boby)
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
    // Pelouse village autour
    const grassMat = toonMat({ map: createGrassTexture() });
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(16, 40), grassMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = -0.02;
    this.scene.add(lawn);

    // Parvis pavé chaud devant le cinéma
    const cobbleMat = toonMat({ map: createCobbleTexture() });
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.3, 0.05, 36), cobbleMat);
    plaza.position.set(0, -0.005, 1.95);
    this.scene.add(plaza);

    // Bordure pierre douce du parvis
    const curb = new THREE.Mesh(
      new THREE.TorusGeometry(4.22, 0.08, 8, 48),
      toonMat({ color: '#E5D3B3' }),
    );
    curb.rotation.x = Math.PI / 2;
    curb.position.set(0, 0.02, 1.95);
    this.scene.add(curb);

    // Halos lumineux de porte la nuit sur les pavés
    this._doorSpillMat = new THREE.MeshBasicMaterial({
      color: 0xffd77a,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.2), this._doorSpillMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(0, 0.03, 1.85);
    this.scene.add(spill);

    // Arbres ronds feuillus & buissons encadrant la place
    const leftTree = buildRoundTree(1.25);
    leftTree.position.set(-2.95, 0, -0.25);
    this.scene.add(leftTree);

    const rightTree = buildRoundTree(1.22);
    rightTree.position.set(3.0, 0, -0.15);
    this.scene.add(rightTree);

    const backTreeL = buildRoundTree(1.0);
    backTreeL.position.set(-3.4, 0, -2.4);
    this.scene.add(backTreeL);

    const backTreeR = buildRoundTree(1.05);
    backTreeR.position.set(3.45, 0, -2.2);
    this.scene.add(backTreeR);

    const bushL = buildBush(0.95);
    bushL.position.set(-2.22, 0, 1.25);
    this.scene.add(bushL);

    const bushR = buildBush(0.98);
    bushR.position.set(2.2, 0, 1.2);
    this.scene.add(bushR);

    // Chevalet ardoise sur le trottoir à droite
    const easel = new THREE.Group();
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.56, 0.06),
      toonMat({ color: '#4B2D1B' }),
    );
    board.position.set(0, 0.34, 0);
    board.rotation.x = -0.14;
    easel.add(board);
    const slate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.44),
      toonMat({ color: '#2B3A3D' }),
    );
    slate.position.set(0, 0.35, 0.035);
    slate.rotation.x = -0.14;
    easel.add(slate);
    easel.position.set(1.78, 0, 1.52);
    easel.rotation.y = -0.35;
    this.scene.add(easel);

    // Nuages ronds (visibles de jour)
    const cloud1 = buildCloud(1.0);
    cloud1.position.set(-1.65, 4.75, -3.2);
    this.scene.add(cloud1);
    const cloud2 = buildCloud(0.8);
    cloud2.position.set(1.75, 5.15, -3.6);
    this.scene.add(cloud2);
    const cloud3 = buildCloud(0.65);
    cloud3.position.set(-0.15, 5.55, -4.0);
    this.scene.add(cloud3);
    this.clouds.push(cloud1, cloud2, cloud3);
  }

  _buildCinemaFacade() {
    const facadeGroup = new THREE.Group();

    // Corps principal du cinéma (enduit crème chaud + soubassement pierre)
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(4.1, 3.15, 2.2),
      toonMat({ color: '#F6EBD4' }),
    );
    body.position.set(0, 1.57, -0.35);
    facadeGroup.add(body);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.46, 2.28),
      toonMat({ color: '#DFC9A3' }),
    );
    plinth.position.set(0, 0.23, -0.35);
    facadeGroup.add(plinth);

    // Fronton cintré au sommet du bâtiment (silhouette chaleureuse Planche 1)
    const pedimentBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.65, 0.42),
      toonMat({ color: '#F6EBD4' }),
    );
    pedimentBox.position.set(0, 3.42, 0.56);
    facadeGroup.add(pedimentBox);

    const pedimentArch = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 1.08, 0.42, 24, 1, false, 0, Math.PI),
      toonMat({ color: '#F6EBD4' }),
    );
    pedimentArch.rotation.z = Math.PI / 2;
    pedimentArch.rotation.y = Math.PI / 2;
    pedimentArch.position.set(0, 3.45, 0.56);
    facadeGroup.add(pedimentArch);

    const pedimentTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.08, 0.08, 10, 28, Math.PI),
      toonMat({ color: '#D47152' }),
    );
    pedimentTrim.position.set(0, 3.45, 0.77);
    facadeGroup.add(pedimentTrim);

    // Enseigne "CINÉMA" sur le fronton
    const topSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.54, 0.36, 0.12),
      [
        toonMat({ color: '#4B2D1B' }),
        toonMat({ color: '#4B2D1B' }),
        toonMat({ color: '#4B2D1B' }),
        toonMat({ color: '#4B2D1B' }),
        toonMat({ map: createSignTexture('CINÉMA', '#4B2D1B', '#F9E3A8') }),
        toonMat({ color: '#4B2D1B' }),
      ],
    );
    topSign.position.set(0, 3.54, 0.80);
    facadeGroup.add(topSign);

    // Toit tuiles terracotta en pente douce
    const roofTex = createRoofTilesTexture();
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(4.46, 0.44, 2.52),
      toonMat({ map: roofTex }),
    );
    roof.position.set(0, 3.24, -0.28);
    facadeGroup.add(roof);

    const cornice = new THREE.Mesh(
      new THREE.BoxGeometry(4.56, 0.18, 2.6),
      toonMat({ color: '#B85A3F' }),
    );
    cornice.position.set(0, 3.0, -0.26);
    facadeGroup.add(cornice);

    // Auvent / Marquise lumineuse qui porte les 5 affiches réelles
    const marqueeBox = new THREE.Mesh(
      new THREE.BoxGeometry(3.62, 1.18, 0.52),
      toonMat({ color: '#5A341E' }),
    );
    marqueeBox.position.set(0, 2.24, 0.92);
    facadeGroup.add(marqueeBox);

    // Petit toit tuiles au-dessus de la marquise
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(3.86, 0.24, 0.74),
      toonMat({ color: '#D47152' }),
    );
    awning.rotation.x = 0.22;
    awning.position.set(0, 2.86, 0.96);
    facadeGroup.add(awning);

    // Guirlande d'ampoules dorées autour de la marquise
    const bulbGeo = new THREE.SphereGeometry(0.052, 10, 8);
    for (let i = 0; i < 11; i++) {
      const x = -1.68 + (i / 10) * 3.36;
      for (const y of [2.76, 1.72]) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xfff2c6 });
        this.bulbMats.push(mat);
        const bulb = new THREE.Mesh(bulbGeo, mat);
        bulb.position.set(x, y, 1.2);
        facadeGroup.add(bulb);
      }
    }

    // 5 cadres d'affiches de la programmation en cours (cliquables !)
    const frameMat = toonMat({ color: '#E4B65B' });
    const posterXs = [-1.32, -0.66, 0, 0.66, 1.32];
    for (let i = 0; i < 5; i++) {
      const x = posterXs[i];
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.88, 0.06), frameMat);
      frame.position.set(x, 2.24, 1.18);
      facadeGroup.add(frame);

      const fallbackTex = createPosterFallbackTexture(i + 1, null);
      const pMat = toonMat({
        map: fallbackTex,
        emissive: new THREE.Color('#000000'),
        emissiveIntensity: 0.0,
      });
      this.posterMats.push(pMat);
      const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.8), pMat);
      pMesh.position.set(x, 2.24, 1.22);
      pMesh.userData.roomNumber = i + 1;
      this.posterMeshes.push(pMesh);
      facadeGroup.add(pMesh);
    }

    // Double porte cintrée en noyer + poignées laiton
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(1.16, 1.12, 0.14),
      toonMat({ color: '#4B2D1B' }),
    );
    doorFrame.position.set(0, 0.56, 0.74);
    facadeGroup.add(doorFrame);

    const doorMat = toonMat({ color: '#7D4F30' });
    const doorRect = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.96, 0.16), doorMat);
    doorRect.position.set(0, 0.48, 0.75);
    facadeGroup.add(doorRect);

    const doorArch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.49, 0.49, 0.16, 20),
      doorMat,
    );
    doorArch.rotation.x = Math.PI / 2;
    doorArch.position.set(0, 0.96, 0.75);
    facadeGroup.add(doorArch);

    for (const hx of [-0.1, 0.1]) {
      const handle = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 10, 8),
        toonMat({ color: '#E4B65B' }),
      );
      handle.position.set(hx, 0.62, 0.85);
      facadeGroup.add(handle);
    }

    // 2 grandes fenêtres bois chaleureuses de chaque côté de la porte
    const rimMat = toonMat({ color: '#8C5B34' });
    for (const wx of [-1.28, 1.28]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.76, 0.1), rimMat);
      rim.position.set(wx, 0.82, 0.74);
      facadeGroup.add(rim);

      const winMat = new THREE.MeshBasicMaterial({ color: 0xfbe5b0 });
      this.windowMats.push(winMat);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.62), winMat);
      pane.position.set(wx, 0.82, 0.80);
      facadeGroup.add(pane);
    }

    // Kiosque Guichet en bois sculpté à gauche (où Boby accueille les joueurs)
    const boothGroup = new THREE.Group();
    const boothBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.74, 0.62),
      toonMat({ color: '#96643E' }),
    );
    boothBase.position.set(0, 0.37, 0);
    boothGroup.add(boothBase);

    const boothTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.08, 0.72),
      toonMat({ color: '#6E4429' }),
    );
    boothTop.position.set(0, 0.76, 0);
    boothGroup.add(boothTop);

    const boothRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.68, 0.42, 4),
      toonMat({ color: '#B58152' }),
    );
    boothRoof.rotation.y = Math.PI / 4;
    boothRoof.position.set(0, 1.56, 0);
    boothGroup.add(boothRoof);

    // 4 colonnettes du guichet
    const postGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8);
    const postMat = toonMat({ color: '#6E4429' });
    for (const px of [-0.36, 0.36]) {
      for (const pz of [-0.24, 0.24]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(px, 1.07, pz);
        boothGroup.add(post);
      }
    }

    boothGroup.position.set(-1.76, 0, 1.38);
    boothGroup.rotation.y = 0.26;
    facadeGroup.add(boothGroup);

    this.scene.add(facadeGroup);
  }

  applyMoment(moment = 'jour') {
    const clean = moment === 'nuit' || moment === 'soir' ? moment : 'jour';
    this._moment = clean;

    if (this._skyTex) {
      this._skyTex.dispose();
    }
    this._skyTex = createSkyTexture(clean);
    this.scene.background = this._skyTex;

    const showClouds = clean === 'jour';
    for (const c of this.clouds) {
      c.visible = showClouds;
    }

    if (clean === 'nuit') {
      this.hemiLight.color.setHex(0x6b84b8);
      this.hemiLight.groundColor.setHex(0x281e18);
      this.hemiLight.intensity = 0.68;
      this.keyLight.color.setHex(0x95b3e3);
      this.keyLight.intensity = 0.65;
      this.keyLight.position.set(3.5, 6.8, 5.2);
      this.marqueeLight.intensity = 1.85;

      for (const m of this.windowMats) m.color.setHex(0xffd77a);
      for (const m of this.bulbMats) m.color.setHex(0xfff6d8);
      for (const m of this.posterMats) {
        m.emissive.setHex(0xffe9a8);
        m.emissiveIntensity = 0.32;
      }
      if (this._doorSpillMat) this._doorSpillMat.opacity = 0.38;
    } else if (clean === 'soir') {
      this.hemiLight.color.setHex(0xffd6ac);
      this.hemiLight.groundColor.setHex(0x6f5547);
      this.hemiLight.intensity = 0.96;
      this.keyLight.color.setHex(0xffbe80);
      this.keyLight.intensity = 1.18;
      this.keyLight.position.set(-5.2, 4.2, 5.2);
      this.marqueeLight.intensity = 1.15;

      for (const m of this.windowMats) m.color.setHex(0xffe9a8);
      for (const m of this.bulbMats) m.color.setHex(0xffe9a8);
      for (const m of this.posterMats) {
        m.emissive.setHex(0xffe9a8);
        m.emissiveIntensity = 0.16;
      }
      if (this._doorSpillMat) this._doorSpillMat.opacity = 0.16;
    } else {
      this.hemiLight.color.setHex(0xfffaf0);
      this.hemiLight.groundColor.setHex(0x88a85e);
      this.hemiLight.intensity = 1.12;
      this.keyLight.color.setHex(0xfff4e0);
      this.keyLight.intensity = 1.3;
      this.keyLight.position.set(-4.2, 7.6, 6.2);
      this.marqueeLight.intensity = 0.45;

      for (const m of this.windowMats) m.color.setHex(0xf6e6c4);
      for (const m of this.bulbMats) m.color.setHex(0xfff4d2);
      for (const m of this.posterMats) {
        m.emissive.setHex(0xffe9a8);
        m.emissiveIntensity = 0.05;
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

    // Si aucun villageois n'est encore configuré, on place un Lapin ouvreur chaleureux sur la place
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
    const allowedTenues = new Set(['aucune', 'ouvreur', 'projectionniste', 'confiseur']);
    const tenue = allowedTenues.has(cfg.tenue) ? cfg.tenue : 'ouvreur';
    const allowedHats = new Set(['casquette', 'beret']);
    const chapeau = allowedHats.has(cfg.chapeau) ? cfg.chapeau : null;
    const allowedAcc = new Set(['popcorn', 'ticket', 'cassette']);
    const objet = allowedAcc.has(cfg.accessoire) ? cfg.accessoire : null;

    const v = createVillageois({
      espece: cfg.espece,
      fourrure,
      tenue,
      chapeau,
      expression: 'joyeux',
      objet,
    });
    v.group.position.set(0.95, 0, 2.25);
    v.group.rotation.y = -0.26;
    v.play(objet ? 'tenir' : 'repos');
    this.scene.add(v.group);
    this.playerVillager = v;
  }

  updateProps({ programmationEnCours, momentDuJour, avatar, reducedMotion, onSelectRoom, onTapBoby }) {
    if (reducedMotion !== undefined) {
      this.reducedMotion = Boolean(reducedMotion);
    }
    if (onSelectRoom !== undefined) {
      this._onSelectRoom = onSelectRoom;
    }
    if (onTapBoby !== undefined) {
      this._onTapBoby = onTapBoby;
    }
    if (momentDuJour && momentDuJour !== this._moment) {
      this.applyMoment(momentDuJour);
    }
    if (programmationEnCours !== undefined) {
      this.updatePosters(programmationEnCours);
    }
    if (avatar !== undefined) {
      this.updatePlayerAvatar(avatar);
    }
  }

  resize() {
    if (this._disposed || !this.canvas) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent ? parent.clientWidth : this.canvas.clientWidth || 360);
    const h = Math.max(1, parent ? parent.clientHeight : this.canvas.clientHeight || 640);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;

    // Cadrage portrait plein écran vs paysage : garde toujours la marquise + Boby + villageois lisibles
    if (aspect < 0.78) {
      this.camera.fov = 40;
      this._baseCamPos.set(0, 2.35, 9.5);
      this._lookTarget.set(0, 1.85, 0);
    } else if (aspect < 1.15) {
      this.camera.fov = 38;
      this._baseCamPos.set(0, 2.2, 8.2);
      this._lookTarget.set(0, 1.65, 0);
    } else {
      this.camera.fov = 34;
      this._baseCamPos.set(0, 2.1, 7.2);
      this._lookTarget.set(0, 1.5, 0);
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
          c.position.x += dt * (idx === 0 ? 0.065 : idx === 1 ? 0.048 : 0.036);
          if (c.position.x > 4.2) c.position.x = -4.2;
        });
      }

      // Scintillement doux des ampoules de la marquise
      this.bulbMats.forEach((mat, i) => {
        const amp = this._moment === 'jour' ? 0.08 : 0.25;
        const wave = 1 - amp + amp * Math.sin(this._elapsed * 3.0 + i * 0.65);
        mat.color.setRGB(1.0 * wave, 0.92 * wave, 0.7 * wave);
      });

      this.camera.position.x = this._baseCamPos.x + Math.sin(this._elapsed * 0.32) * 0.12;
      this.camera.position.y = this._baseCamPos.y + Math.sin(this._elapsed * 0.45) * 0.04;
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
    disposeTree(this.scene);
    this.renderer.dispose();
  }
}
