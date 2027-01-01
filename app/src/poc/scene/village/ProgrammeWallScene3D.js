/**
 * Scène 3D toon « Le Mur Prochainement » & « Les 5 Portes En Cours »
 * pour `ProchaineProgrammationPage.tsx` et `ProgrammationEnCoursPage.tsx`.
 *
 * 100 % pilotée par props (`mode`, `salles`, `reducedMotion`, `onSelectRoom`) — zéro fetch interne.
 * Tous les matériaux passent par `materialFactory.js` en mode toon 4 paliers.
 */

import * as THREE from 'three';
import { createStandardMaterial } from '../materialFactory.js';
import { libererRendu } from '../rendu3d.js';

const ROOM_ACCENT_HEX = ['#B8734B', '#466E9C', '#6B558F', '#C96B7C', '#D89B37'];

function toonMat(params) {
  return createStandardMaterial(params, { mode: 'toon' });
}

function createWoodPanelTexture() {
  const W = 256;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6E4429';
  ctx.fillRect(0, 0, W, H);

  const planks = 8;
  const pw = W / planks;
  const tones = ['#73482C', '#694025', '#784C2F', '#653D23'];
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(i * pw, 0, pw - 2, H);
    ctx.fillStyle = '#4B2D1B';
    ctx.fillRect((i + 1) * pw - 2, 0, 2, H);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNumberBadgeTexture(num, locked = false) {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  ctx.fillStyle = locked ? '#D89B37' : '#E4B65B';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#6E4429';
  ctx.lineWidth = 7;
  ctx.stroke();

  ctx.fillStyle = '#3C2618';
  ctx.font = '700 62px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), S / 2, S / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSlotFallbackTexture(roomNumber, title = null, mode = 'prochaine') {
  const W = 220;
  const H = 330;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (title) {
    ctx.fillStyle = ROOM_ACCENT_HEX[(roomNumber - 1) % ROOM_ACCENT_HEX.length];
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255, 250, 240, 0.2)';
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.4, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFDF8';
    ctx.font = '700 22px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shortTitle = title.length > 28 ? `${title.slice(0, 26)}…` : title;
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
      ctx.fillText(ln, W / 2, H * 0.42 + (idx - (Math.min(lines.length, 3) - 1) / 2) * 28);
    });
  } else {
    ctx.fillStyle = mode === 'en-cours' ? '#58351E' : '#5E3922';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#C99862';
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 12]);
    ctx.strokeRect(16, 16, W - 32, H - 32);
    ctx.setLineDash([]);

    ctx.fillStyle = '#E6C99E';
    ctx.font = '700 72px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mode === 'en-cours' ? '—' : '+', W / 2, H * 0.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildPottedPlant() {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.17, 0.34, 14),
    toonMat({ color: '#B55E3F' }),
  );
  pot.position.y = 0.17;
  g.add(pot);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.24, 0.07, 14),
    toonMat({ color: '#C96D4B' }),
  );
  rim.position.y = 0.34;
  g.add(rim);

  const leafMat1 = toonMat({ color: '#4B874E' });
  const leafMat2 = toonMat({ color: '#63A35D' });
  const leaves = [
    [0, 0.62, 0, 0.24, 0.12],
    [-0.18, 0.54, 0.08, 0.2, 0.45],
    [0.18, 0.58, 0.06, 0.22, -0.4],
    [0.04, 0.84, -0.04, 0.19, 0.1],
    [-0.12, 0.78, 0.06, 0.17, 0.35],
  ];
  leaves.forEach(([x, y, z, r, rot], i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), i % 2 === 0 ? leafMat1 : leafMat2);
    m.scale.set(0.95, 1.35, 0.45);
    m.position.set(x, y, z);
    m.rotation.z = rot;
    g.add(m);
  });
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

export class ProgrammeWallScene3D {
  constructor(canvas, { mode = 'prochaine', salles = [], reducedMotion = false, onSelectRoom = null } = {}) {
    this.canvas = canvas;
    this.mode = mode === 'en-cours' ? 'en-cours' : 'prochaine';
    this.reducedMotion = Boolean(reducedMotion);
    this._onSelectRoom = onSelectRoom;
    this._disposed = false;
    this._posterToken = 0;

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
    this.scene.background = new THREE.Color('#4B2D1B');

    this.camera = new THREE.PerspectiveCamera(36, 9 / 16, 0.1, 40);
    this._baseCamPos = new THREE.Vector3(0, 1.85, 6.9);
    this._lookTarget = new THREE.Vector3(0, 1.65, 0);

    // Éclairage chaleureux hall de cinéma
    const hemi = new THREE.HemisphereLight(0xfff1d4, 0x4e1820, 1.05);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe7bd, 1.15);
    key.position.set(0.4, 5.2, 4.5);
    this.scene.add(key);

    // 3 spots laiton au plafond
    for (const sx of [-1.25, 0, 1.25]) {
      const pt = new THREE.PointLight(0xffdf99, 0.85, 6.5, 1.6);
      pt.position.set(sx, 3.35, 1.1);
      this.scene.add(pt);
    }

    this.posterMeshes = [];
    this.posterMats = [];
    this._textureLoader = new THREE.TextureLoader();
    this._textureLoader.setCrossOrigin('anonymous');

    this._buildRoom();
    if (this.mode === 'en-cours') {
      this._buildFiveDoors();
    } else {
      this._buildPosterWall();
    }

    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._pointerDownPos = null;
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointerup', this._onPointerUp);

    this.updateSalles(salles);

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

    const hits = this._raycaster.intersectObjects(this.posterMeshes, false);
    if (hits.length > 0) {
      const room = hits[0].object.userData?.roomNumber;
      if (room && this._onSelectRoom) {
        this._onSelectRoom(room);
      }
    }
  }

  _buildRoom() {
    // Mur lambrissé en bois de noyer
    const wallTex = createWoodPanelTexture();
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(9.0, 6.4),
      toonMat({ map: wallTex }),
    );
    backWall.position.set(0, 2.4, -0.15);
    this.scene.add(backWall);

    // Corniche supérieure + plinthe bois foncé
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 0.24, 0.35),
      toonMat({ color: '#4B2D1B' }),
    );
    crown.position.set(0, 3.65, 0.02);
    this.scene.add(crown);

    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 0.28, 0.18),
      toonMat({ color: '#4B2D1B' }),
    );
    baseboard.position.set(0, 0.14, -0.05);
    this.scene.add(baseboard);

    // Tapis de cinéma velours bordeaux au sol
    const carpet = new THREE.Mesh(
      new THREE.PlaneGeometry(9.0, 5.2),
      toonMat({ color: '#74222C' }),
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0, 2.4);
    this.scene.add(carpet);

    // Bordure dorée du tapis
    const border = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 0.08),
      toonMat({ color: '#C8923E' }),
    );
    border.rotation.x = -Math.PI / 2;
    border.position.set(0, 0.01, 0.38);
    this.scene.add(border);

    // 3 spots laiton suspendus en haut du mur
    const brassMat = toonMat({ color: '#E4B65B' });
    const stemMat = toonMat({ color: '#9E7128' });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    for (const sx of [-1.25, 0, 1.25]) {
      const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 10), stemMat);
      mount.position.set(sx, 3.45, 0.24);
      this.scene.add(mount);

      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 14), brassMat);
      shade.position.set(sx, 3.24, 0.24);
      this.scene.add(shade);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), glowMat);
      bulb.position.set(sx, 3.13, 0.24);
      this.scene.add(bulb);
    }

    // Plante verte en pot terracotta à gauche
    const plant = buildPottedPlant();
    plant.position.set(-1.62, 0, 0.45);
    this.scene.add(plant);
  }

  _buildPosterWall() {
    // Disposition exacte Planche 1 #2 : 3 cadres en haut (1, 2, 3) + 2 cadres en bas (4, 5)
    const positions = [
      [-1.16, 2.38],
      [0.0, 2.38],
      [1.16, 2.38],
      [-0.62, 0.96],
      [0.62, 0.96],
    ];

    const frameOuterMat = toonMat({ color: '#96643E' });
    const frameInnerMat = toonMat({ color: '#4B2D1B' });

    for (let i = 0; i < 5; i++) {
      const [px, py] = positions[i];
      const roomNum = i + 1;

      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.32, 0.1), frameOuterMat);
      outer.position.set(px, py, -0.05);
      this.scene.add(outer);

      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.2, 0.12), frameInnerMat);
      inner.position.set(px, py, -0.04);
      this.scene.add(inner);

      const pMat = toonMat({
        map: createSlotFallbackTexture(roomNum, null, 'prochaine'),
        emissive: new THREE.Color('#FFE8B0'),
        emissiveIntensity: 0.06,
      });
      this.posterMats.push(pMat);

      const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.12), pMat);
      pMesh.position.set(px, py, 0.03);
      pMesh.userData.roomNumber = roomNum;
      this.posterMeshes.push(pMesh);
      this.scene.add(pMesh);

      // Médaillon laiton numéroté en bas du cadre
      const badgeTex = createNumberBadgeTexture(roomNum, false);
      const badge = new THREE.Mesh(
        new THREE.CircleGeometry(0.15, 20),
        new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true }),
      );
      badge.position.set(px, py - 0.65, 0.06);
      this.scene.add(badge);
    }
  }

  _buildFiveDoors() {
    // 5 portes de salle en bois alignées sur le mur avec cadenas laiton (vue En cours)
    const xs = [-1.44, -0.72, 0, 0.72, 1.44];
    const doorWood = toonMat({ color: '#8A5936' });
    const doorTrim = toonMat({ color: '#4B2D1B' });
    const brass = toonMat({ color: '#E4B65B' });

    for (let i = 0; i < 5; i++) {
      const px = xs[i];
      const roomNum = i + 1;

      // Encadrement porte
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.62, 0.1), doorTrim);
      jamb.position.set(px, 1.68, -0.06);
      this.scene.add(jamb);

      // Vantail bois
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.54, 0.12), doorWood);
      leaf.position.set(px, 1.68, -0.04);
      this.scene.add(leaf);

      // Affiche dans la porte
      const pMat = toonMat({
        map: createSlotFallbackTexture(roomNum, null, 'en-cours'),
        emissive: new THREE.Color('#FFE8B0'),
        emissiveIntensity: 0.08,
      });
      this.posterMats.push(pMat);
      const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.72), pMat);
      pMesh.position.set(px, 1.94, 0.03);
      pMesh.userData.roomNumber = roomNum;
      this.posterMeshes.push(pMesh);
      this.scene.add(pMesh);

      // Médaillon numéro au-dessus de la porte
      const badgeTex = createNumberBadgeTexture(roomNum, true);
      const badge = new THREE.Mesh(
        new THREE.CircleGeometry(0.14, 20),
        new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true }),
      );
      badge.position.set(px, 2.66, 0.06);
      this.scene.add(badge);

      // Petit cadenas laiton au bas de la porte
      const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), brass);
      lockBody.position.set(px, 1.18, 0.06);
      this.scene.add(lockBody);
      const lockLoop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 8, 14, Math.PI), brass);
      lockLoop.position.set(px, 1.25, 0.06);
      this.scene.add(lockLoop);
    }
  }

  updateSalles(salles = []) {
    const token = ++this._posterToken;
    const byRoom = new Map();
    for (const s of salles || []) {
      if (s && typeof s.salle === 'number') byRoom.set(s.salle, s);
    }

    for (let i = 0; i < 5; i++) {
      const roomNum = i + 1;
      const mat = this.posterMats[i];
      if (!mat) continue;
      const entry = byRoom.get(roomNum);
      const title = entry?.title || null;
      const posterUrl = entry?.posterUrl || null;

      const prev = mat.map;
      mat.map = createSlotFallbackTexture(roomNum, title, this.mode);
      mat.needsUpdate = true;
      if (prev) prev.dispose();

      if (posterUrl) {
        this._textureLoader.load(
          posterUrl,
          (tex) => {
            if (this._disposed || token !== this._posterToken) {
              tex.dispose();
              return;
            }
            tex.colorSpace = THREE.SRGBColorSpace;
            const old = mat.map;
            mat.map = tex;
            mat.needsUpdate = true;
            if (old) old.dispose();
          },
          undefined,
          () => {},
        );
      }
    }
  }

  updateProps({ salles, reducedMotion, onSelectRoom }) {
    if (reducedMotion !== undefined) this.reducedMotion = Boolean(reducedMotion);
    if (onSelectRoom !== undefined) this._onSelectRoom = onSelectRoom;
    if (salles !== undefined) this.updateSalles(salles);
  }

  resize() {
    if (this._disposed || !this.canvas) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent ? parent.clientWidth : this.canvas.clientWidth || 360);
    const h = Math.max(1, parent ? parent.clientHeight : this.canvas.clientHeight || 640);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;

    if (this.mode === 'en-cours') {
      this.camera.fov = aspect < 0.6 ? 44 : aspect < 0.78 ? 40 : 35;
      this._baseCamPos.set(0, 1.48, aspect < 0.6 ? 8.3 : aspect < 0.78 ? 7.3 : 6.0);
      this._lookTarget.set(0, 1.38, 0);
    } else {
      this.camera.fov = aspect < 0.6 ? 44 : aspect < 0.78 ? 40 : 35;
      this._baseCamPos.set(0, 1.72, aspect < 0.6 ? 7.9 : aspect < 0.78 ? 7.0 : 5.8);
      this._lookTarget.set(0, 1.62, 0);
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
      this.camera.position.x = this._baseCamPos.x + Math.sin(this._elapsed * 0.35) * 0.06;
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
    disposeTree(this.scene);
    libererRendu(this.renderer);
  }
}
