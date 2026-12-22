/**
 * Scène 3D toon « La Loge 3D » plein écran pour l'onglet MOI (`ProfilePage.tsx`).
 *
 * Diorama coulisses chaleureux :
 *  - Murs crème chaud, parquet miel, tapis rond tressé
 *  - Coiffeuse bois avec miroir entouré de 11 ampoules chaudes à gauche + malle vintage
 *  - Portant en bois à droite avec tenues de cinéma suspendues
 *  - Villageois 3D du joueur au centre, orientable à 360° au doigt
 */

import * as THREE from 'three';
import { ACCESSOIRES, CHAPEAUX, TENUES } from './vestiaire.js';
import { createStandardMaterial } from '../materialFactory.js';
import { createVillageois } from './Villageois3D.js';
import { getEspeceSpec, isEspeceLancement } from './especes.js';
import { libererRendu } from '../rendu3d.js';

function toonMat(params) {
  return createStandardMaterial(params, { mode: 'toon' });
}

function createFloorPlanksTexture() {
  const W = 256;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#B87E48';
  ctx.fillRect(0, 0, W, H);
  const rows = 6;
  const rh = H / rows;
  const shades = ['#C28952', '#B57B45', '#C8925A', '#AC733F'];
  for (let i = 0; i < rows; i++) {
    ctx.fillStyle = shades[i % shades.length];
    ctx.fillRect(0, i * rh, W, rh - 2);
    ctx.fillStyle = '#85542B';
    ctx.fillRect(0, (i + 1) * rh - 2, W, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBraidedRugTexture() {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#C9A574';
  ctx.fillRect(0, 0, S, S);
  const rings = ['#D9BC90', '#BE9764', '#D1B182', '#B58D59', '#E2C89E'];
  for (let r = 122; r >= 12; r -= 12) {
    ctx.strokeStyle = rings[(r / 12) % rings.length | 0];
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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

export class LogeScene3D {
  constructor(canvas, { avatar = null, reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(reducedMotion);
    this._disposed = false;
    this._avatarKey = '';
    this.villager = null;
    this._yaw = 0.16;
    this._drag = { active: false, lastX: 0 };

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
    this.scene.background = new THREE.Color('#E8D5B7');

    this.camera = new THREE.PerspectiveCamera(34, 9 / 16, 0.1, 30);
    this._baseCamPos = new THREE.Vector3(0, 1.05, 3.65);
    this._lookTarget = new THREE.Vector3(0, 0.62, 0);

    // Éclairage chaleureux de loge d'artiste
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0xb88652, 1.25);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 1.22);
    key.position.set(-2.2, 4.2, 3.8);
    this.scene.add(key);

    const mirrorGlow = new THREE.PointLight(0xffe19c, 1.0, 5.5, 1.5);
    mirrorGlow.position.set(-1.05, 1.25, -0.5);
    this.scene.add(mirrorGlow);

    this.bulbMats = [];
    this._buildRoom();
    this.updateAvatar(avatar);

    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp = this._onUp.bind(this);
    canvas.addEventListener('pointerdown', this._onDown);
    canvas.addEventListener('pointermove', this._onMove);
    canvas.addEventListener('pointerup', this._onUp);
    canvas.addEventListener('pointercancel', this._onUp);

    this._elapsed = 0;
    this._clock = new THREE.Clock();
    this._raf = 0;
    this._animate = this._animate.bind(this);
    this.resize();
    this._animate();
  }

  _onDown(e) {
    this._drag.active = true;
    this._drag.lastX = e.clientX;
    this.canvas.setPointerCapture?.(e.pointerId);
  }

  _onMove(e) {
    if (!this._drag.active) return;
    const dx = e.clientX - this._drag.lastX;
    this._drag.lastX = e.clientX;
    this._yaw += dx * 0.012;
  }

  _onUp(e) {
    this._drag.active = false;
    if (this.canvas.hasPointerCapture?.(e.pointerId)) {
      this.canvas.releasePointerCapture(e.pointerId);
    }
  }

  _buildRoom() {
    // Sol parquet miel
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      toonMat({ map: createFloorPlanksTexture() }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // Murs crème chaud (fond + côtés doux)
    const wallMat = toonMat({ color: '#EBD9BC' });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), wallMat);
    backWall.position.set(0, 2.5, -1.35);
    this.scene.add(backWall);

    const sideWallL = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), toonMat({ color: '#DFC9A4' }));
    sideWallL.rotation.y = Math.PI / 2;
    sideWallL.position.set(-2.3, 2.5, 1.0);
    this.scene.add(sideWallL);

    const sideWallR = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), toonMat({ color: '#DFC9A4' }));
    sideWallR.rotation.y = -Math.PI / 2;
    sideWallR.position.set(2.3, 2.5, 1.0);
    this.scene.add(sideWallR);

    // Plinthe bois
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(6, 0.16, 0.08),
      toonMat({ color: '#85542B' }),
    );
    base.position.set(0, 0.08, -1.32);
    this.scene.add(base);

    // Tapis rond tressé au centre
    const rug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.7, 0.025, 32),
      toonMat({ map: createBraidedRugTexture() }),
    );
    rug.position.set(0, 0.012, 0.05);
    this.scene.add(rug);

    // Coiffeuse + miroir à ampoules à gauche
    const vanity = new THREE.Group();
    const wood = toonMat({ color: '#8C5B34' });
    const darkWood = toonMat({ color: '#6E4429' });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.56), wood);
    tableTop.position.set(0, 0.66, 0);
    vanity.add(tableTop);

    const drawer = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.2, 0.48), darkWood);
    drawer.position.set(0, 0.52, 0);
    vanity.add(drawer);

    for (const lx of [-0.48, 0.48]) {
      for (const lz of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.62, 8), darkWood);
        leg.position.set(lx, 0.31, lz);
        vanity.add(leg);
      }
    }

    // Cadre miroir + glace lumineuse
    const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.02, 0.07), wood);
    mirrorFrame.position.set(0, 1.24, -0.2);
    vanity.add(mirrorFrame);

    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.86),
      new THREE.MeshBasicMaterial({ color: 0xf7ecd6 }),
    );
    mirrorGlass.position.set(0, 1.24, -0.16);
    vanity.add(mirrorGlass);

    // 11 ampoules lumineuses autour du miroir
    const bulbGeo = new THREE.SphereGeometry(0.042, 10, 8);
    const bulbCoords = [
      [-0.4, 1.68], [-0.2, 1.68], [0, 1.68], [0.2, 1.68], [0.4, 1.68],
      [-0.4, 1.44], [-0.4, 1.18], [-0.4, 0.92],
      [0.4, 1.44], [0.4, 1.18], [0.4, 0.92],
    ];
    for (const [bx, by] of bulbCoords) {
      const bMat = new THREE.MeshBasicMaterial({ color: 0xfff4cf });
      this.bulbMats.push(bMat);
      const bulb = new THREE.Mesh(bulbGeo, bMat);
      bulb.position.set(bx, by, -0.14);
      vanity.add(bulb);
    }

    vanity.position.set(-1.12, 0, -0.82);
    vanity.rotation.y = 0.28;
    this.scene.add(vanity);

    // Malle de voyage vintage au sol à gauche
    const trunk = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.34, 0.38),
      toonMat({ color: '#7D4E34' }),
    );
    trunk.position.set(-1.25, 0.17, -0.05);
    trunk.rotation.y = 0.42;
    this.scene.add(trunk);
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.06, 0.4),
      toonMat({ color: '#E4B65B' }),
    );
    strap.position.set(-1.25, 0.24, -0.05);
    strap.rotation.y = 0.42;
    this.scene.add(strap);

    // Portant de costumes en bois à droite
    const rack = new THREE.Group();
    const poleGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.38, 8);
    const poleL = new THREE.Mesh(poleGeo, darkWood);
    poleL.position.set(-0.48, 0.69, 0);
    rack.add(poleL);
    const poleR = new THREE.Mesh(poleGeo, darkWood);
    poleR.position.set(0.48, 0.69, 0);
    rack.add(poleR);
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.06, 8), darkWood);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, 1.34, 0);
    rack.add(topBar);
    const baseShelf = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.06, 0.38), wood);
    baseShelf.position.set(0, 0.08, 0);
    rack.add(baseShelf);

    // 3 tenues miniatures suspendues sur le portant
    const garmentColors = ['#7D5336', '#466E9C', '#E49BA8'];
    garmentColors.forEach((col, i) => {
      const gMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.56, 0.12),
        toonMat({ color: col }),
      );
      gMesh.position.set(-0.28 + i * 0.28, 0.96, 0);
      rack.add(gMesh);
    });

    rack.position.set(1.16, 0, -0.78);
    rack.rotation.y = -0.32;
    this.scene.add(rack);
  }

  updateAvatar(avatar) {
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

    if (this.villager) {
      this.scene.remove(this.villager.group);
      this.villager.dispose();
      this.villager = null;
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
    v.group.position.set(0, 0.02, 0.08);
    v.group.rotation.y = this._yaw;
    v.play(objet ? 'tenir' : 'repos');
    this.scene.add(v.group);
    this.villager = v;
  }

  updateProps({ avatar, reducedMotion }) {
    if (reducedMotion !== undefined) this.reducedMotion = Boolean(reducedMotion);
    if (avatar !== undefined) this.updateAvatar(avatar);
  }

  resize() {
    if (this._disposed || !this.canvas) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent ? parent.clientWidth : this.canvas.clientWidth || 360);
    const h = Math.max(1, parent ? parent.clientHeight : this.canvas.clientHeight || 640);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;

    if (aspect < 0.72) {
      this.camera.fov = 38;
      this._baseCamPos.set(0, 1.02, 3.85);
      this._lookTarget.set(0, 0.56, 0);
    } else {
      this.camera.fov = 34;
      this._baseCamPos.set(0, 0.98, 3.25);
      this._lookTarget.set(0, 0.56, 0);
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
      if (this.villager) {
        this.villager.update(dt);
        if (!this._drag.active) {
          this._yaw += dt * 0.18;
        }
        this.villager.group.rotation.y = this._yaw;
      }
      this.bulbMats.forEach((mat, i) => {
        const w = 0.94 + 0.06 * Math.sin(this._elapsed * 2.6 + i * 0.7);
        mat.color.setRGB(1.0 * w, 0.94 * w, 0.78 * w);
      });
    } else if (this.villager) {
      this.villager.group.rotation.y = this._yaw;
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    cancelAnimationFrame(this._raf);
    this.canvas?.removeEventListener('pointerdown', this._onDown);
    this.canvas?.removeEventListener('pointermove', this._onMove);
    this.canvas?.removeEventListener('pointerup', this._onUp);
    this.canvas?.removeEventListener('pointercancel', this._onUp);
    if (this.villager) {
      this.scene.remove(this.villager.group);
      this.villager.dispose();
      this.villager = null;
    }
    disposeTree(this.scene);
    libererRendu(this.renderer);
  }
}
