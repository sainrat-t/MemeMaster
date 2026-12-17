/**
 * Calque 3D transparent « Les Villageois dans Le Hall » (`alpha: true`).
 *
 * Superposé sur `/scenes/le-hall.jpg` (conteneur 9:16 synchronisé) :
 *  - Jusqu'à 3 villageois 3D debout sur le tapis ovale tressé
 *  - Ombres de contact douces + éclairage chaleureux d'appliques + `RoomEnvironment` PMREM
 *  - Projection 3D→2D des étiquettes de pseudo flottantes au-dessus des têtes
 *  - Raycast clic sur chaque villageois
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createVillageois } from './Villageois3D.js';
import { createBobyBehavior } from './bobyReactions.js';
import { getEspeceSpec, isEspeceLancement } from './especes.js';

const FALLBACK_SPECIES = [
  'lapin',
  'chat',
  'ours',
  'renard',
  'chien',
  'oiseau',
  'heron',
  'mouton',
  'souris',
  'crocodile',
];

function createContactShadowTexture() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(38, 22, 12, 0.5)');
  g.addColorStop(0.5, 'rgba(38, 22, 12, 0.22)');
  g.addColorStop(1.0, 'rgba(38, 22, 12, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class HallVillagersOverlay3D {
  constructor(
    canvas,
    {
      members = [],
      reducedMotion = false,
      onSelectMember = null,
      onLabelsUpdate = null,
    } = {},
  ) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(reducedMotion);
    this._onSelectMember = onSelectMember;
    this._onLabelsUpdate = onLabelsUpdate;
    this._disposed = false;
    this._membersKey = '';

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
    this.scene.environmentIntensity = 0.34;
    pmrem.dispose();

    // Caméra synchronisée sur le tapis ovale de le-hall.jpg (proportions fidèles à la planche Hall)
    this.camera = new THREE.PerspectiveCamera(33, 9 / 16, 0.1, 30);
    this.camera.position.set(0, 1.95, 5.65);
    this.camera.lookAt(0, 1.18, 0);

    // Lumières chaudes d'appliques de foyer cinéma
    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x6b3a24, 1.15);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe7bd, 1.15);
    key.position.set(1.2, 4.4, 4.2);
    this.scene.add(key);

    const sconceL = new THREE.PointLight(0xffdd94, 0.9, 6.5, 1.5);
    sconceL.position.set(-1.6, 2.0, -0.5);
    this.scene.add(sconceL);

    const sconceR = new THREE.PointLight(0xffdd94, 0.9, 6.5, 1.5);
    sconceR.position.set(1.6, 2.0, -0.5);
    this.scene.add(sconceR);

    this._shadowTex = createContactShadowTexture();
    this._shadowMat = new THREE.MeshBasicMaterial({
      map: this._shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    });

    this.villagerEntries = [];
    this._projVec = new THREE.Vector3();

    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._downPos = null;
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointerup', this._onPointerUp);

    this.updateMembers(members);

    this._clock = new THREE.Clock();
    this._raf = 0;
    this._animate = this._animate.bind(this);
    this.resize();
    this._animate();
  }

  _onPointerDown(e) {
    this._downPos = { x: e.clientX, y: e.clientY };
  }

  _onPointerUp(e) {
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

    for (const entry of this.villagerEntries) {
      if (this._raycaster.intersectObject(entry.instance.group, true).length > 0) {
        if (entry.bobyBehavior) {
          entry.bobyBehavior.triggerNextReaction();
        } else {
          entry.instance.play('saluer');
          entry.reactTimer = 1.8;
        }
        if (this._onSelectMember) {
          this._onSelectMember(entry.playerId, entry.label);
        }
        return;
      }
    }
  }

  updateMembers(members = []) {
    const list = Array.isArray(members) && members.length > 0 ? members.slice(0, 3) : [];
    const key = list
      .map((m) => `${m.playerId}|${m.label}|${JSON.stringify(m.avatar || null)}`)
      .join('||');
    if (key === this._membersKey) return;
    this._membersKey = key;

    for (const entry of this.villagerEntries) {
      this.scene.remove(entry.instance.group);
      entry.instance.dispose();
      this.scene.remove(entry.shadow);
      entry.shadow.geometry.dispose();
    }
    this.villagerEntries = [];

    const effective =
      list.length > 0
        ? list
        : [{ playerId: null, label: 'Boby', isBoby: true, avatar: null }];

    const layouts = {
      1: [[0, 0.45, 0]],
      2: [
        [-0.54, 0.45, 0.22],
        [0.54, 0.45, -0.22],
      ],
      3: [
        [-0.68, 0.38, 0.28],
        [0, 0.56, 0],
        [0.68, 0.38, -0.28],
      ],
    };
    const posArr = layouts[Math.min(3, effective.length)] || layouts[1];

    effective.forEach((m, idx) => {
      const [px, pz, ry] = posArr[idx];
      let inst;
      let bobyBehavior = null;
      let idleAnim = 'repos';
      if (m.isBoby) {
        inst = createVillageois({
          espece: 'boby',
          fourrure: 0,
          tenue: 'groom',
          chapeau: null,
          expression: 'joyeux',
          objet: 'ticket',
        });
        idleAnim = 'tenir';
        bobyBehavior = createBobyBehavior(inst, {
          idleAnim: 'tenir',
          greetDuration: this.reducedMotion ? 0 : 2.2,
        });
      } else {
        const av = m.avatar && typeof m.avatar === 'object' ? m.avatar : null;
        const espece =
          av && isEspeceLancement(av.espece)
            ? av.espece
            : FALLBACK_SPECIES[idx % FALLBACK_SPECIES.length];
        const spec = getEspeceSpec(espece);
        const maxFur = Math.max(0, (spec.fourrures?.length || 1) - 1);
        const fourrure =
          av && typeof av.fourrure === 'number'
            ? Math.max(0, Math.min(maxFur, Math.round(av.fourrure)))
            : 0;
        const allowedTenues = new Set(['aucune', 'ouvreur', 'projectionniste', 'confiseur']);
        const tenue =
          av && allowedTenues.has(av.tenue)
            ? av.tenue
            : ['ouvreur', 'projectionniste', 'confiseur'][idx % 3];
        const allowedHats = new Set(['casquette', 'beret']);
        const chapeau = av && allowedHats.has(av.chapeau) ? av.chapeau : null;
        const allowedAcc = new Set(['popcorn', 'ticket', 'cassette']);
        const objet = av && allowedAcc.has(av.accessoire) ? av.accessoire : null;

        inst = createVillageois({
          espece,
          fourrure,
          tenue,
          chapeau,
          expression: 'joyeux',
          objet,
        });
        idleAnim = objet ? 'tenir' : 'repos';
        inst.play(idleAnim);
      }

      const scale = effective.length === 3 ? 0.68 : 0.78;
      inst.group.position.set(px, 0.26, pz);
      inst.group.rotation.y = ry;
      inst.group.scale.setScalar(scale);
      this.scene.add(inst.group);

      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.44), this._shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(px, 0.265, pz);
      this.scene.add(shadow);

      this.villagerEntries.push({
        playerId: m.playerId ?? null,
        label: m.label || '',
        instance: inst,
        bobyBehavior,
        idleAnim,
        reactTimer: 0,
        shadow,
        anchor: new THREE.Vector3(px, 0.26 + 1.24 * scale + 0.04, pz),
      });
    });

    this._emitLabelPositions();
  }

  _emitLabelPositions() {
    if (!this._onLabelsUpdate || !this.canvas) return;
    const w = this.canvas.clientWidth || 360;
    const h = this.canvas.clientHeight || 640;
    const projected = this.villagerEntries.map((entry) => {
      this._projVec.copy(entry.anchor).project(this.camera);
      return {
        playerId: entry.playerId,
        label: entry.label,
        x: (this._projVec.x * 0.5 + 0.5) * w,
        y: (-this._projVec.y * 0.5 + 0.5) * h,
      };
    });
    this._onLabelsUpdate(projected);
  }

  updateProps({ members, reducedMotion, onSelectMember, onLabelsUpdate }) {
    if (reducedMotion !== undefined) this.reducedMotion = Boolean(reducedMotion);
    if (onSelectMember !== undefined) this._onSelectMember = onSelectMember;
    if (onLabelsUpdate !== undefined) this._onLabelsUpdate = onLabelsUpdate;
    if (members !== undefined) this.updateMembers(members);
  }

  resize() {
    if (this._disposed || !this.canvas) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent ? parent.clientWidth : this.canvas.clientWidth || 360);
    const h = Math.max(1, parent ? parent.clientHeight : this.canvas.clientHeight || 640);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this._emitLabelPositions();
  }

  _animate() {
    if (this._disposed) return;
    this._raf = requestAnimationFrame(this._animate);
    const dt = Math.min(this._clock.getDelta(), 0.1);
    if (!this.reducedMotion) {
      for (const entry of this.villagerEntries) {
        entry.bobyBehavior?.update(dt);
        if (entry.reactTimer > 0) {
          entry.reactTimer -= dt;
          if (entry.reactTimer <= 0) {
            entry.instance.play(entry.idleAnim || 'repos');
          }
        }
        entry.instance.update(dt);
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    cancelAnimationFrame(this._raf);
    this.canvas?.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas?.removeEventListener('pointerup', this._onPointerUp);
    for (const entry of this.villagerEntries) {
      this.scene.remove(entry.instance.group);
      entry.instance.dispose();
      this.scene.remove(entry.shadow);
      entry.shadow.geometry.dispose();
    }
    this.villagerEntries = [];
    this._shadowMat?.dispose();
    this._shadowTex?.dispose();
    this._envRT?.dispose();
    this.renderer.dispose();
  }
}
