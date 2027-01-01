/**
 * Scène 3D miniature douce « Le Guichet de Boby » pour l'écran prêt de `/open`.
 *
 * Fidèle à la planche conceptuelle :
 *  - Guichet en bois de noyer sculpté avec colonnes laiton, rideaux velours bordeaux et
 *    2 lanternes dorées chaudes de chaque côté
 *  - Boby (panda roux en uniforme de groom) souriant et saluant derrière le comptoir
 *  - Coffret lumineux de 5 cassettes VHS posé sur le comptoir en bois au premier plan
 *    (cliquable pour déclencher l'ouverture, légèrement animé et réactif au glisser)
 */

import * as THREE from 'three';
import { createVillageois } from './Villageois3D.js';
import { libererRendu } from '../rendu3d.js';

function softMat(params = {}) {
  return new THREE.MeshStandardMaterial({
    roughness: 0.88,
    metalness: 0.0,
    ...params,
  });
}

function createWoodGrainTexture(baseHex = '#6E4429', plankHex = '#7B4E30', seamHex = '#462816') {
  const W = 256;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);
  const planks = 6;
  const pw = W / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = i % 2 === 0 ? plankHex : baseHex;
    ctx.fillRect(i * pw, 0, pw - 2, H);
    ctx.fillStyle = seamHex;
    ctx.fillRect((i + 1) * pw - 2, 0, 2, H);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGlowTexture() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(255, 246, 200, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 224, 130, 0.55)');
  g.addColorStop(1.0, 'rgba(255, 210, 100, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPackStripeTexture() {
  const W = 256;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#F3DFBE';
  ctx.fillRect(0, 0, W, H);
  // Bande rétro cinéma arrondie sur les côtés du coffret
  ctx.fillStyle = '#C9724B';
  ctx.fillRect(0, 74, W, 16);
  ctx.fillStyle = '#DCA242';
  ctx.fillRect(0, 90, W, 14);
  ctx.fillStyle = '#8A4F2C';
  ctx.fillRect(0, 104, W, 24);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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

export class TicketBoothScene3D {
  constructor(canvas, { reducedMotion = false, onTapPack = null } = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(reducedMotion);
    this._onTapPack = onTapPack;
    this._disposed = false;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#472A18');

    this.camera = new THREE.PerspectiveCamera(36, 9 / 16, 0.1, 30);
    this._baseCamPos = new THREE.Vector3(0, 1.55, 4.65);
    this._lookTarget = new THREE.Vector3(0, 0.92, 0.25);

    // Lumières chaudes de guichet de cinéma
    const hemi = new THREE.HemisphereLight(0xfff4dd, 0x4b2a17, 1.15);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe9c2, 1.15);
    key.position.set(1.2, 4.2, 4.5);
    this.scene.add(key);

    const lanternL = new THREE.PointLight(0xffdd8f, 1.2, 5.5, 1.5);
    lanternL.position.set(-1.35, 1.85, 0.55);
    this.scene.add(lanternL);

    const lanternR = new THREE.PointLight(0xffdd8f, 1.2, 5.5, 1.5);
    lanternR.position.set(1.35, 1.85, 0.55);
    this.scene.add(lanternR);

    this.packGlowLight = new THREE.PointLight(0xffe799, 1.35, 3.2, 1.6);
    this.packGlowLight.position.set(0, 0.72, 1.48);
    this.scene.add(this.packGlowLight);

    this._glowTex = createGlowTexture();
    this.lanternMats = [];
    this.packGroup = null;
    this.packHalo = null;

    this._buildBooth();
    this._buildPackOnCounter();

    // Boby (panda roux en groom) souriant derrière le comptoir du guichet !
    this.boby = createVillageois({
      espece: 'boby',
      fourrure: 0,
      tenue: 'groom',
      chapeau: null,
      expression: 'joyeux',
      objet: null,
    });
    this.boby.group.position.set(0, 0.62, -0.35);
    this.boby.group.scale.setScalar(1.22);
    this.boby.play('saluer');
    this.scene.add(this.boby.group);

    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._downPos = null;
    this._packYaw = -0.22;
    this._drag = { active: false, lastX: 0 };

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointermove', this._onPointerMove);
    canvas.addEventListener('pointerup', this._onPointerUp);
    canvas.addEventListener('pointercancel', this._onPointerUp);

    this._elapsed = 0;
    this._clock = new THREE.Clock();
    this._raf = 0;
    this._animate = this._animate.bind(this);
    this.resize();
    this._animate();
  }

  _onPointerDown(e) {
    this._downPos = { x: e.clientX, y: e.clientY };
    this._drag.active = true;
    this._drag.lastX = e.clientX;
  }

  _onPointerMove(e) {
    if (!this._drag.active) return;
    const dx = e.clientX - this._drag.lastX;
    this._drag.lastX = e.clientX;
    this._packYaw += dx * 0.01;
  }

  _onPointerUp(e) {
    this._drag.active = false;
    if (!this._downPos || this._disposed) return;
    const dx = e.clientX - this._downPos.x;
    const dy = e.clientY - this._downPos.y;
    this._downPos = null;
    if (Math.hypot(dx, dy) > 12) return;

    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this._pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._pointer, this.camera);

    if (this.packGroup) {
      const hits = this._raycaster.intersectObject(this.packGroup, true);
      if (hits.length > 0) {
        this._onTapPack?.();
        return;
      }
    }
    if (this.boby) {
      const bHits = this._raycaster.intersectObject(this.boby.group, true);
      if (bHits.length > 0) {
        this.boby.play('saluer');
      }
    }
  }

  _buildBooth() {
    const woodWallTex = createWoodGrainTexture('#6D4328', '#794B2E', '#482A18');
    const woodCounterTex = createWoodGrainTexture('#8E5D38', '#9B6841', '#694124');
    const woodWallMat = softMat({ map: woodWallTex });
    const darkWoodMat = softMat({ color: '#4B2D1B' });
    const trimWoodMat = softMat({ color: '#8C5B34' });
    const brassMat = softMat({ color: '#E4B65B', roughness: 0.42, metalness: 0.25 });
    const velvetMat = softMat({ color: '#78222C', roughness: 0.92 });

    // Fond intérieur chaleureux derrière Boby
    const innerBack = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 4.2),
      softMat({ color: '#5A341E' }),
    );
    innerBack.position.set(0, 2.0, -1.25);
    this.scene.add(innerBack);

    // Façade de guichet en bois de noyer encadrant la fenêtre de Boby
    const topFascia = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.35, 0.28), woodWallMat);
    topFascia.position.set(0, 2.86, 0.15);
    this.scene.add(topFascia);

    const topMolding = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.14, 0.36), darkWoodMat);
    topMolding.position.set(0, 2.22, 0.2);
    this.scene.add(topMolding);

    for (const sx of [-1.72, 1.72]) {
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.28), woodWallMat);
      sidePanel.position.set(sx, 1.15, 0.15);
      this.scene.add(sidePanel);
    }

    // 2 rideaux velours bordeaux dans la fenêtre du guichet
    for (const cx of [-0.82, 0.82]) {
      const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.25, 14), velvetMat);
      curtain.scale.set(1.0, 1.0, 0.55);
      curtain.position.set(cx, 1.66, 0.02);
      this.scene.add(curtain);
    }

    // Barreaux/colonnettes laiton finement placés de chaque côté de la fenêtre
    for (const bx of [-0.94, 0.94]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.18, 12), brassMat);
      bar.position.set(bx, 1.62, 0.24);
      this.scene.add(bar);
    }

    // 2 lanternes laiton chaudes à gauche et à droite du guichet (cadrées en portrait mobile)
    for (const lx of [-0.98, 0.98]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.18), brassMat);
      bracket.position.set(lx, 1.88, 0.32);
      this.scene.add(bracket);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 8), brassMat);
      cap.position.set(lx, 1.98, 0.4);
      this.scene.add(cap);

      const glassMat = new THREE.MeshBasicMaterial({ color: 0xfff3c2 });
      this.lanternMats.push(glassMat);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.24, 8), glassMat);
      glass.position.set(lx, 1.81, 0.4);
      this.scene.add(glass);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this._glowTex,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        }),
      );
      halo.scale.set(0.72, 0.72, 1);
      halo.position.set(lx, 1.81, 0.42);
      this.scene.add(halo);
    }

    // Rebord de comptoir guichet sous Boby
    const sill = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.65), trimWoodMat);
    sill.position.set(0, 1.04, 0.34);
    this.scene.add(sill);

    // Soubassement boisé sous la fenêtre
    const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.05, 0.28), woodWallMat);
    lowerWall.position.set(0, 0.48, 0.2);
    this.scene.add(lowerWall);

    // Grand comptoir bois au premier plan (où repose le pack lumineux de 5 cassettes)
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.18, 2.3),
      softMat({ map: woodCounterTex, roughness: 0.82 }),
    );
    counter.position.set(0, 0.08, 1.48);
    this.scene.add(counter);
  }

  _buildPackOnCounter() {
    const g = new THREE.Group();
    const boxTex = createPackStripeTexture();
    const boxMat = softMat({ map: boxTex, roughness: 0.78 });
    const boxInnerMat = softMat({ color: '#6E4429', roughness: 0.9 });

    // Base du coffret ouvert posé sur le comptoir
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.46, 0.72), boxMat);
    base.position.set(0, 0.23, 0);
    g.add(base);

    // Couvercle entrouvert derrière les cassettes
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.74), boxMat);
    lid.position.set(0, 0.72, -0.44);
    lid.rotation.x = -1.08;
    g.add(lid);

    // 5 cassettes VHS en éventail à l'intérieur du coffret lumineux
    const tapeColors = ['#3B3F4A', '#2B3A5C', '#38424D', '#4A3142', '#353C46'];
    const spineAccents = ['#E4B65B', '#D86F54', '#5CA86F', '#7294D4', '#E8A825'];
    for (let i = 0; i < 5; i++) {
      const tGroup = new THREE.Group();
      const shell = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.64, 0.48),
        softMat({ color: tapeColors[i], roughness: 0.65 }),
      );
      tGroup.add(shell);

      const label = new THREE.Mesh(
        new THREE.BoxGeometry(0.145, 0.44, 0.12),
        softMat({ color: spineAccents[i], roughness: 0.6 }),
      );
      label.position.set(0, 0.04, 0.2);
      tGroup.add(label);

      const reelWin = new THREE.Mesh(
        new THREE.BoxGeometry(0.146, 0.14, 0.24),
        boxInnerMat,
      );
      reelWin.position.set(0, -0.02, -0.04);
      tGroup.add(reelWin);

      const offset = (i - 2) * 0.165;
      tGroup.position.set(offset, 0.44 + (2 - Math.abs(i - 2)) * 0.03, (i - 2) * 0.025);
      tGroup.rotation.z = -(i - 2) * 0.11;
      tGroup.rotation.y = (i - 2) * 0.06;
      g.add(tGroup);
    }

    // Halo doré émanant du coffret de 5 cassettes
    this.packHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this._glowTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.packHalo.scale.set(1.55, 1.35, 1);
    this.packHalo.position.set(0, 0.52, 0.28);
    g.add(this.packHalo);

    g.position.set(0, 0.17, 1.48);
    g.rotation.y = this._packYaw;
    this.scene.add(g);
    this.packGroup = g;
  }

  updateProps({ reducedMotion, onTapPack }) {
    if (reducedMotion !== undefined) this.reducedMotion = Boolean(reducedMotion);
    if (onTapPack !== undefined) this._onTapPack = onTapPack;
  }

  resize() {
    if (this._disposed || !this.canvas) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent ? parent.clientWidth : this.canvas.clientWidth || 360);
    const h = Math.max(1, parent ? parent.clientHeight : this.canvas.clientHeight || 520);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;

    if (aspect < 0.72) {
      this.camera.fov = 40;
      this._baseCamPos.set(0, 1.56, 5.15);
      this._lookTarget.set(0, 1.02, 0.25);
    } else {
      this.camera.fov = 35;
      this._baseCamPos.set(0, 1.48, 4.15);
      this._lookTarget.set(0, 1.02, 0.25);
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

      if (this.packGroup) {
        this.packGroup.position.y = 0.17 + Math.sin(this._elapsed * 2.2) * 0.025;
        this.packGroup.rotation.y = this._packYaw + Math.sin(this._elapsed * 0.9) * 0.06;
      }
      if (this.packHalo) {
        const pulse = 0.72 + 0.22 * Math.sin(this._elapsed * 2.8);
        this.packHalo.material.opacity = pulse;
      }
      this.lanternMats.forEach((m, i) => {
        const w = 0.93 + 0.07 * Math.sin(this._elapsed * 2.5 + i);
        m.color.setRGB(1.0 * w, 0.94 * w, 0.75 * w);
      });
    } else if (this.packGroup) {
      this.packGroup.rotation.y = this._packYaw;
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    cancelAnimationFrame(this._raf);
    this.canvas?.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas?.removeEventListener('pointermove', this._onPointerMove);
    this.canvas?.removeEventListener('pointerup', this._onPointerUp);
    this.canvas?.removeEventListener('pointercancel', this._onPointerUp);
    if (this.boby) {
      this.scene.remove(this.boby.group);
      this.boby.dispose();
      this.boby = null;
    }
    if (this._glowTex) {
      this._glowTex.dispose();
      this._glowTex = null;
    }
    disposeTree(this.scene);
    libererRendu(this.renderer);
  }
}
