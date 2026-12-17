/**
 * Calque 3D transparent « Les Villageois sur La Place » (`alpha: true`).
 *
 * Se superpose pixel-pour-pixel sur le décor pré-rendu 9:16 (`la-place-jour/soir/nuit.jpg`) :
 *  - Caméra frontale plongeante ~12° assortie à la perspective du parvis pavé
 *  - Éclairage 3 points + `RoomEnvironment` PMREM calibré sur `momentDuJour` (`jour` / `soir` / `nuit`)
 *  - Ombres de contact radiales douces sous les pieds de Boby et du villageois du joueur
 *  - Raycast clic sur Boby (salut + callback) et sur le villageois du joueur
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createVillageois } from './Villageois3D.js';
import { createBobyBehavior } from './bobyReactions.js';
import { getEspeceSpec, isEspeceLancement } from './especes.js';

function createContactShadowTexture() {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(38, 22, 12, 0.52)');
  g.addColorStop(0.48, 'rgba(38, 22, 12, 0.24)');
  g.addColorStop(1.0, 'rgba(38, 22, 12, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class PlaceVillagersOverlay3D {
  constructor(
    canvas,
    {
      momentDuJour = 'jour',
      avatar = null,
      reducedMotion = false,
      onTapBoby = null,
      soloBoby = false,
    } = {},
  ) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(reducedMotion);
    this._moment = momentDuJour;
    this._onTapBoby = onTapBoby;
    this._soloBoby = Boolean(soloBoby);
    this._disposed = false;
    this._avatarKey = '';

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
    this.renderer.toneMappingExposure = 1.04;

    this.scene = new THREE.Scene();

    // Environnement doux PMREM pour un rendu mat velouté qui se fond dans le décor
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this._envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this._envRT.texture;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();

    // Caméra synchronisée sur le ratio 9:16 exact du fond (plongée douce ~12° sur le parvis)
    this.camera = new THREE.PerspectiveCamera(32, 9 / 16, 0.1, 30);
    this.camera.position.set(0, 2.15, 6.8);
    this.camera.lookAt(0, 1.12, 0);

    // Lumières calibrées par momentDuJour
    this.hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xb89f7e, 1.15);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff3dc, 1.2);
    this.keyLight.position.set(-2.6, 5.2, 4.4);
    this.scene.add(this.keyLight);

    // Lumière chaude venant de la marquise & des portes derrière les personnages (soir/nuit)
    this.cinemaBackLight = new THREE.PointLight(0xffe19c, 0.4, 8.0, 1.4);
    this.cinemaBackLight.position.set(0, 1.8, -1.6);
    this.scene.add(this.cinemaBackLight);

    this._shadowTex = createContactShadowTexture();
    this._shadowMat = new THREE.MeshBasicMaterial({
      map: this._shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });

    // Boby (panda roux en groom) — centré et mis en avant si soloBoby (prologue / welcome)
    this.boby = createVillageois({
      espece: 'boby',
      fourrure: 0,
      tenue: 'groom',
      chapeau: null,
      expression: 'joyeux',
      objet: 'ticket',
    });
    if (this._soloBoby) {
      this.boby.group.position.set(0, 0.34, 0.56);
      this.boby.group.rotation.y = 0.08;
      this.boby.group.scale.setScalar(0.72);
    } else {
      this.boby.group.position.set(-0.46, 0, 0.72);
      this.boby.group.rotation.y = 0.28;
      this.boby.group.scale.setScalar(0.58);
    }
    this.boby.play('saluer');
    this.scene.add(this.boby.group);
    this._bobyBehavior = createBobyBehavior(this.boby, {
      idleAnim: 'tenir',
      greetDuration: this.reducedMotion ? 0 : 2.2,
    });

    this.bobyShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(this._soloBoby ? 0.68 : 0.58, this._soloBoby ? 0.42 : 0.38),
      this._shadowMat,
    );
    this.bobyShadow.rotation.x = -Math.PI / 2;
    this.bobyShadow.position.set(
      this._soloBoby ? 0 : -0.46,
      this._soloBoby ? 0.345 : 0.005,
      this._soloBoby ? 0.56 : 0.72,
    );
    this.scene.add(this.bobyShadow);

    // Personnage du joueur à droite du parvis pavé (masqué si soloBoby)
    this.playerVillager = null;
    this.playerShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.38), this._shadowMat);
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.playerShadow.position.set(0.45, 0.005, 0.85);
    this.playerShadow.visible = !this._soloBoby;
    this.scene.add(this.playerShadow);

    // Raycast léger (personnages + sol pavé pour déplacer le joueur sur le quart bas)
    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._groundHit = new THREE.Vector3();
    this._walkTarget = null;
    this._playerTargetRotY = -0.26;
    this._playerReactTimer = 0;

    this._tapRing = null;
    this._tapRingLife = 0;
    if (!this._soloBoby) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffe3a8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this._tapRing = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.145, 24), ringMat);
      this._tapRing.rotation.x = -Math.PI / 2;
      this._tapRing.position.y = 0.012;
      this._tapRing.visible = false;
      this.scene.add(this._tapRing);
    }

    this._downPos = null;
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointerup', this._onPointerUp);

    this.applyMoment(momentDuJour);
    this.updatePlayerAvatar(avatar);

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
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    this._pointer.x = normX * 2 - 1;
    this._pointer.y = -(normY * 2 - 1);
    this._raycaster.setFromCamera(this._pointer, this.camera);

    if (this.boby && this._raycaster.intersectObject(this.boby.group, true).length > 0) {
      const reaction = this._bobyBehavior.triggerNextReaction();
      this._onTapBoby?.(reaction);
      return;
    }

    if (
      this.playerVillager &&
      this._raycaster.intersectObject(this.playerVillager.group, true).length > 0
    ) {
      this._walkTarget = null;
      this.playerVillager.play('saluer');
      this._playerReactTimer = 1.6;
      return;
    }

    // Déplacement au tap sur les pavés du quart bas de la place
    if (!this._soloBoby && this.playerVillager && normY >= 0.62) {
      if (this._raycaster.ray.intersectPlane(this._groundPlane, this._groundHit)) {
        let tx = THREE.MathUtils.clamp(this._groundHit.x, -1.05, 1.05);
        let tz = THREE.MathUtils.clamp(this._groundHit.z, 0.18, 1.85);

        // Évite de marcher dans Boby (-0.46, 0.72)
        const bx = -0.46;
        const bz = 0.72;
        const dxB = tx - bx;
        const dzB = tz - bz;
        const distB = Math.hypot(dxB, dzB);
        if (distB < 0.5) {
          const nx = distB > 0.001 ? dxB / distB : 1;
          const nz = distB > 0.001 ? dzB / distB : 0.4;
          tx = THREE.MathUtils.clamp(bx + nx * 0.52, -1.05, 1.05);
          tz = THREE.MathUtils.clamp(bz + nz * 0.52, 0.18, 1.85);
        }

        if (this._tapRing) {
          this._tapRing.position.set(tx, 0.012, tz);
          this._tapRing.scale.setScalar(0.8);
          this._tapRing.visible = true;
          this._tapRing.material.opacity = 0.85;
          this._tapRingLife = 0.55;
        }

        if (this.reducedMotion) {
          this.playerVillager.group.position.set(tx, 0, tz);
          this.playerShadow.position.set(tx, 0.005, tz);
          this._walkTarget = null;
        } else {
          this._walkTarget = { x: tx, z: tz };
          this._playerReactTimer = 0;
          this.playerVillager.play('marche');
        }
      }
    }
  }

  applyMoment(moment = 'jour') {
    const clean = moment === 'nuit' || moment === 'soir' ? moment : 'jour';
    this._moment = clean;

    if (clean === 'nuit') {
      this.scene.environmentIntensity = 0.22;
      this.hemiLight.color.setHex(0x88a4db);
      this.hemiLight.groundColor.setHex(0x4a3420);
      this.hemiLight.intensity = 0.78;
      this.keyLight.color.setHex(0xffdda0);
      this.keyLight.intensity = 0.72;
      this.keyLight.position.set(0.4, 3.6, 2.8);
      this.cinemaBackLight.intensity = 2.4;
      this._shadowMat.opacity = 0.75;
    } else if (clean === 'soir') {
      this.scene.environmentIntensity = 0.32;
      this.hemiLight.color.setHex(0xffdfc2);
      this.hemiLight.groundColor.setHex(0x8c6848);
      this.hemiLight.intensity = 1.05;
      this.keyLight.color.setHex(0xffc98e);
      this.keyLight.intensity = 1.12;
      this.keyLight.position.set(-3.2, 3.8, 4.2);
      this.cinemaBackLight.intensity = 1.35;
      this._shadowMat.opacity = 0.85;
    } else {
      this.scene.environmentIntensity = 0.38;
      this.hemiLight.color.setHex(0xfffdf5);
      this.hemiLight.groundColor.setHex(0xbba282);
      this.hemiLight.intensity = 1.22;
      this.keyLight.color.setHex(0xfff6e5);
      this.keyLight.intensity = 1.18;
      this.keyLight.position.set(-2.6, 5.2, 4.4);
      this.cinemaBackLight.intensity = 0.3;
      this._shadowMat.opacity = 0.92;
    }
  }

  updatePlayerAvatar(avatar) {
    if (this._soloBoby) {
      if (this.playerVillager) {
        this.scene.remove(this.playerVillager.group);
        this.playerVillager.dispose();
        this.playerVillager = null;
      }
      if (this.playerShadow) this.playerShadow.visible = false;
      return;
    }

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

    const prevPos = this.playerVillager ? this.playerVillager.group.position.clone() : new THREE.Vector3(0.45, 0, 0.85);
    const prevRotY = this.playerVillager ? this.playerVillager.group.rotation.y : -0.26;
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
    v.group.position.set(prevPos.x, 0, prevPos.z);
    v.group.rotation.y = prevRotY;
    v.group.scale.setScalar(0.60);
    v.play(objet ? 'tenir' : 'repos');
    this.scene.add(v.group);
    this.playerVillager = v;
    this._playerIdleAnim = objet ? 'tenir' : 'repos';
  }

  updateProps({ momentDuJour, avatar, reducedMotion, onTapBoby }) {
    if (reducedMotion !== undefined) this.reducedMotion = Boolean(reducedMotion);
    if (onTapBoby !== undefined) this._onTapBoby = onTapBoby;
    if (momentDuJour && momentDuJour !== this._moment) this.applyMoment(momentDuJour);
    if (avatar !== undefined) this.updatePlayerAvatar(avatar);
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
      this._bobyBehavior?.update(dt);
      if (this.playerVillager) {
        if (this._walkTarget) {
          const pos = this.playerVillager.group.position;
          const dx = this._walkTarget.x - pos.x;
          const dz = this._walkTarget.z - pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.04) {
            pos.x = this._walkTarget.x;
            pos.z = this._walkTarget.z;
            this.playerShadow.position.set(pos.x, 0.005, pos.z);
            this._walkTarget = null;
            this.playerVillager.play(this._playerIdleAnim || 'repos');
          } else {
            const step = Math.min(dist, dt * 1.18);
            pos.x += (dx / dist) * step;
            pos.z += (dz / dist) * step;
            this.playerShadow.position.set(pos.x, 0.005, pos.z);
            const desiredRot = Math.atan2(dx, dz);
            const diff = Math.atan2(
              Math.sin(desiredRot - this.playerVillager.group.rotation.y),
              Math.cos(desiredRot - this.playerVillager.group.rotation.y),
            );
            this.playerVillager.group.rotation.y += diff * Math.min(1, dt * 10);
          }
        } else {
          const restRot = this._playerTargetRotY;
          const diff = Math.atan2(
            Math.sin(restRot - this.playerVillager.group.rotation.y),
            Math.cos(restRot - this.playerVillager.group.rotation.y),
          );
          if (Math.abs(diff) > 0.01) {
            this.playerVillager.group.rotation.y += diff * Math.min(1, dt * 6);
          }
          if (this._playerReactTimer > 0) {
            this._playerReactTimer -= dt;
            if (this._playerReactTimer <= 0) {
              this.playerVillager.play(this._playerIdleAnim || 'repos');
            }
          }
        }
      }
      if (this._tapRing && this._tapRingLife > 0) {
        this._tapRingLife -= dt;
        const u = Math.max(0, 1 - this._tapRingLife / 0.55);
        this._tapRing.scale.setScalar(0.8 + u * 0.9);
        this._tapRing.material.opacity = (1 - u) * 0.85;
        if (this._tapRingLife <= 0) {
          this._tapRing.visible = false;
        }
      }
      this.boby?.update(dt);
      this.playerVillager?.update(dt);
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
    this.bobyShadow?.geometry?.dispose();
    this.playerShadow?.geometry?.dispose();
    if (this._tapRing) {
      this.scene.remove(this._tapRing);
      this._tapRing.geometry?.dispose();
      this._tapRing.material?.dispose();
      this._tapRing = null;
    }
    this._shadowMat?.dispose();
    this._shadowTex?.dispose();
    this._envRT?.dispose();
    this.renderer.dispose();
  }
}
