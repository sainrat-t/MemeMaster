/**
 * Calque 3D transparent « Boby derrière le Guichet + Coffret 5 Cassettes » (`alpha: true`).
 *
 * Superposé sur `/scenes/le-guichet.jpg` (conteneur 9:16 synchronisé) :
 *  - Boby (panda roux en groom) debout dans la fenêtre du guichet, masqué proprement sous
 *    le rebord du comptoir en noyer par un plan d'occlusion profondeur-seule (`colorWrite: false`)
 *  - La vraie mallette 3D `BoosterCase3D` (5 cassettes scellées, loquet, poignée, fenêtre)
 *    posée au premier plan avec ombre de contact douce + halo doré + interaction glisser & clic
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createVillageois } from './Villageois3D.js';
import { createBobyBehavior } from './bobyReactions.js';
import { BoosterCase3D } from '../BoosterCase3D.js';

function createContactShadowTexture() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 6, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(32, 16, 8, 0.6)');
  g.addColorStop(0.55, 'rgba(32, 16, 8, 0.25)');
  g.addColorStop(1.0, 'rgba(32, 16, 8, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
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
  g.addColorStop(0.0, 'rgba(255, 246, 200, 0.92)');
  g.addColorStop(0.38, 'rgba(255, 224, 130, 0.5)');
  g.addColorStop(1.0, 'rgba(255, 210, 100, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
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

export class TicketBoothOverlay3D {
  constructor(
    canvas,
    { boosterType = 'global', reducedMotion = false, onTapPack = null, hasPack = true } = {},
  ) {
    this.canvas = canvas;
    this.boosterType = boosterType || 'global';
    this.reducedMotion = Boolean(reducedMotion);
    this._onTapPack = onTapPack;
    this.hasPack = Boolean(hasPack);
    this._disposed = false;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this._envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this._envRT.texture;
    this.scene.environmentIntensity = 0.34;
    pmrem.dispose();

    // Caméra alignée sur le-guichet.jpg (proportions exactes Planche #6 :
    // fenêtre Boby ~26–53%, boiserie comptoir ~54–78%, coffret lumineux ~56–84%)
    this.camera = new THREE.PerspectiveCamera(34, 9 / 16, 0.1, 30);
    this.camera.position.set(0, 1.5, 5.15);
    this.camera.lookAt(0, 1.1, 0);

    // Lumières chaudes des lanternes & du spot comptoir
    const hemi = new THREE.HemisphereLight(0xfff2d6, 0x5c341d, 1.15);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe6bc, 1.22);
    key.position.set(0.8, 4.2, 4.4);
    this.scene.add(key);

    const lanternL = new THREE.PointLight(0xffdd90, 1.1, 5.5, 1.5);
    lanternL.position.set(-1.3, 1.9, 0.4);
    this.scene.add(lanternL);

    const lanternR = new THREE.PointLight(0xffdd90, 1.1, 5.5, 1.5);
    lanternR.position.set(1.3, 1.9, 0.4);
    this.scene.add(lanternR);

    this._shadowTex = createContactShadowTexture();
    this._glowTex = createGlowTexture();

    // 1. Plan d'occlusion invisible calé pile sur le rebord en noyer (~53.5% de la hauteur)
    const occluderMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
    });
    const occluder = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 2.2), occluderMat);
    occluder.position.set(0, -0.14, -0.35);
    occluder.renderOrder = 0;
    this.scene.add(occluder);

    // 2. Boby (panda roux en groom) grand & proche dans la fenêtre du guichet (fidèle Planche #6)
    this.boby = createVillageois({
      espece: 'boby',
      fourrure: 0,
      tenue: 'groom',
      chapeau: null,
      expression: 'joyeux',
      objet: null,
    });
    this.boby.group.position.set(0, 0.76, -0.64);
    this.boby.group.scale.setScalar(1.02);
    this.boby.play('saluer');
    this.boby.group.traverse((n) => {
      if (n.isMesh) n.renderOrder = 1;
    });
    this.scene.add(this.boby.group);
    this._bobyBehavior = createBobyBehavior(this.boby, {
      idleAnim: 'repos',
      greetDuration: this.reducedMotion ? 0 : 2.2,
    });

    // 3. Vraie mallette 3D BoosterCase3D posée devant le comptoir (3/4 interactif)
    this._packYaw = -0.38;
    this.booster = null;
    this.packGroup = null;
    this.packHalo = null;
    this.packShadow = null;
    this._buildPackOnCounter();
    this._applyPackVisibility();

    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._downPos = null;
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

  _buildPackOnCounter() {
    const g = new THREE.Group();

    this.booster = new BoosterCase3D({ boosterType: this.boosterType });
    this.booster.root.scale.setScalar(0.215);
    g.add(this.booster.root);

    this.packHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this._glowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    this.packHalo.scale.set(1.25, 0.96, 1);
    this.packHalo.position.set(0, -0.02, -0.18);
    this.packHalo.renderOrder = 1;
    g.add(this.packHalo);

    g.position.set(0, 0.54, 0.84);
    g.rotation.y = this._packYaw;
    g.rotation.x = 0.34;
    this.booster.root.traverse((n) => {
      if (n.isMesh || n.isLineSegments) n.renderOrder = 2;
    });
    this.scene.add(g);
    this.packGroup = g;

    // Ombre de contact douce sous la mallette sur le parquet bois
    const shMat = new THREE.MeshBasicMaterial({
      map: this._shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.7), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0, 0.28, 0.84);
    sh.renderOrder = 1;
    this.scene.add(sh);
    this.packShadow = sh;
  }

  _applyPackVisibility() {
    if (this.packGroup) this.packGroup.visible = this.hasPack;
    if (this.packShadow) this.packShadow.visible = this.hasPack;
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

    if (
      this.hasPack &&
      this.packGroup &&
      this.packGroup.visible &&
      this._raycaster.intersectObject(this.packGroup, true).length > 0
    ) {
      this._onTapPack?.();
      return;
    }
    if (this.boby && this._raycaster.intersectObject(this.boby.group, true).length > 0) {
      this._bobyBehavior?.triggerNextReaction();
    }
  }

  updateProps({ reducedMotion, onTapPack, hasPack }) {
    if (reducedMotion !== undefined) this.reducedMotion = Boolean(reducedMotion);
    if (onTapPack !== undefined) this._onTapPack = onTapPack;
    if (hasPack !== undefined) {
      this.hasPack = Boolean(hasPack);
      this._applyPackVisibility();
    }
  }

  resize() {
    if (this._disposed || !this.canvas) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent ? parent.clientWidth : this.canvas.clientWidth || 360);
    const h = Math.max(1, parent ? parent.clientHeight : this.canvas.clientHeight || 640);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _animate() {
    if (this._disposed) return;
    this._raf = requestAnimationFrame(this._animate);
    const dt = Math.min(this._clock.getDelta(), 0.1);
    if (!this.reducedMotion) {
      this._elapsed += dt;
      this._bobyBehavior?.update(dt);
      this.boby?.update(dt);
      this.booster?.update(dt);
      if (this.packGroup) {
        this.packGroup.position.y = 0.54 + Math.sin(this._elapsed * 2.1) * 0.014;
        this.packGroup.rotation.y = this._packYaw + Math.sin(this._elapsed * 0.9) * 0.06;
      }
      if (this.packHalo) {
        this.packHalo.material.opacity = 0.56 + 0.18 * Math.sin(this._elapsed * 2.8);
      }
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
    if (this.booster) {
      this.booster.dispose();
      this.booster = null;
    }
    this._shadowTex?.dispose();
    this._glowTex?.dispose();
    this._envRT?.dispose();
    disposeTree(this.scene);
    this.renderer.dispose();
  }
}
