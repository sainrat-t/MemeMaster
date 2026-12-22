/**
 * Calque 3D transparent « Mon Villageois dans La Loge » (`alpha: true`).
 *
 * Superposé sur `/scenes/la-loge.jpg` (conteneur 9:16 synchronisé) :
 *  - Villageois 3D du joueur centré debout sur le tapis rond tressé
 *  - Orientable à 360° au glisser + micro-rotation douce au repos
 *  - Éclairage chaud venant du miroir à ampoules à gauche + `RoomEnvironment` PMREM + ombre de contact
 */

import * as THREE from 'three';
import { ACCESSOIRES, CHAPEAUX, TENUES } from './vestiaire.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createVillageois } from './Villageois3D.js';
import { getEspeceSpec, isEspeceLancement } from './especes.js';

function createContactShadowTexture() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(42, 26, 14, 0.48)');
  g.addColorStop(0.5, 'rgba(42, 26, 14, 0.20)');
  g.addColorStop(1.0, 'rgba(42, 26, 14, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class LogeVillagerOverlay3D {
  constructor(canvas, { avatar = null, reducedMotion = false, shiftLeft = false } = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(reducedMotion);
    this._disposed = false;
    this._avatarKey = '';
    this.villager = null;
    this._yaw = 0.14;
    this._drag = { active: false, lastX: 0 };
    this._camX = shiftLeft ? 0.38 : 0;
    this._targetCamX = shiftLeft ? 0.38 : 0;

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
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this._envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this._envRT.texture;
    this.scene.environmentIntensity = 0.36;
    pmrem.dispose();

    // Caméra synchronisée sur le tapis rond centré de la-loge.jpg
    this.camera = new THREE.PerspectiveCamera(32, 9 / 16, 0.1, 25);
    this.camera.position.set(0, 1.85, 5.45);
    this.camera.lookAt(0, 1.08, 0);

    // Lumières chaudes : miroir à ampoules à gauche + ambiance crème douce
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0xb88b5a, 1.2);
    this.scene.add(hemi);

    const mirrorKey = new THREE.DirectionalLight(0xffebbf, 1.25);
    mirrorKey.position.set(-3.2, 3.6, 3.8);
    this.scene.add(mirrorKey);

    const fillR = new THREE.DirectionalLight(0xffe6cc, 0.45);
    fillR.position.set(3.2, 2.2, 3.0);
    this.scene.add(fillR);

    this._shadowTex = createContactShadowTexture();
    this._shadowMat = new THREE.MeshBasicMaterial({
      map: this._shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.44), this._shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(0, 0.425, 0.2);
    this.scene.add(this.shadow);

    this.updateAvatar(avatar);

    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp = this._onUp.bind(this);
    canvas.addEventListener('pointerdown', this._onDown);
    canvas.addEventListener('pointermove', this._onMove);
    canvas.addEventListener('pointerup', this._onUp);
    canvas.addEventListener('pointercancel', this._onUp);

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
    v.group.position.set(0, 0.42, 0.2);
    v.group.rotation.y = this._yaw;
    v.group.scale.setScalar(0.68);
    v.play(objet ? 'tenir' : 'repos');
    this.scene.add(v.group);
    this.villager = v;
  }

  updateProps({ avatar, reducedMotion, shiftLeft }) {
    if (reducedMotion !== undefined) this.reducedMotion = Boolean(reducedMotion);
    if (shiftLeft !== undefined) {
      this._targetCamX = shiftLeft ? 0.38 : 0;
      if (this.reducedMotion) {
        this._camX = this._targetCamX;
        this.camera.position.x = this._camX;
        this.camera.lookAt(this._camX, 1.08, 0);
      }
    }
    if (avatar !== undefined) this.updateAvatar(avatar);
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
    const camDiff = this._targetCamX - this._camX;
    if (Math.abs(camDiff) > 0.001) {
      this._camX += this.reducedMotion ? camDiff : camDiff * Math.min(1, dt * 10);
      this.camera.position.x = this._camX;
      this.camera.lookAt(this._camX, 1.08, 0);
    }
    if (!this.reducedMotion && this.villager) {
      this.villager.update(dt);
      if (!this._drag.active) {
        this._yaw += dt * 0.18;
      }
      this.villager.group.rotation.y = this._yaw;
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
    this.shadow?.geometry?.dispose();
    this._shadowMat?.dispose();
    this._shadowTex?.dispose();
    this._envRT?.dispose();
    this.renderer.dispose();
  }
}
