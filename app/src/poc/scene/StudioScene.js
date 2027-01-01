/**
 * StudioScene — Three.js WebGL Stage for MemeMasters 3D Booster & Cassette Inspection
 *
 * Manages:
 *  - ACESFilmic HDR renderer + procedural studio softbox PMREM environment map
 *    (gives realistic reflections on crystal polycarbonate jewel cases & gold/foil labels)
 *  - Interactive 360° drag/touch manipulation with momentum (booster & cassette modes)
 *  - Strict flat face-forward auto-alignment & lock when entering video playback mode
 *  - 3D rarity-colored particle burst system on booster unboxing
 */

import * as THREE from 'three';
import { createPhysicalMaterial, getMaterialMode } from './materialFactory.js';
import { getCassetteStyleConfig } from './cassetteStyle.js';
import { HOLO_META, RARITIES, RARITY_LIST, STICKER_CATALOG, THEMES } from '../catalog.js';
import { hasPreReleaseTag, hasSubBadgerPromo, resolveFilmGenres } from '../cinemaMeta.js';
import { BoosterCase3D } from './BoosterCase3D.js';
import { resolvePackSkin } from '../boosterSkin.js';
import { Cassette3D, createEmptyParadeCase } from './Cassette3D.js';
import { formatErasedDateLabel } from './CassetteTextures.js';
import {
  RIG_CENTER_Y,
  RIG_TOTAL_H,
  RIG_TOTAL_W,
  TV_SCREEN_W,
  VCR_FRONT_Z,
  VcrTvRig3D,
} from './VcrTvRig3D.js';
import { libererRendu } from './rendu3d.js';

/**
 * Soft-edged 3D volumetric stadium spotlight cone shader (zero hard polygon silhouettes).
 */
function createVolumetricBeamShader(colorHex = '#FFD43B') {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;

      void main() {
        if (uIntensity <= 0.002) discard;
        // Soft grazing falloff so cylinder edges vanish naturally into air
        float facing = abs(dot(normalize(vViewNormal), normalize(vViewDir)));
        float radialSoft = pow(facing, 1.85);
        // Smooth attenuation from apex (vUv.y = 1) down to wide floor scatter (vUv.y = 0)
        float axialFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.88, vUv.y) * pow(vUv.y, 0.62);
        float dust = 0.86 + 0.14 * sin(vUv.y * 26.0 - uTime * 2.2 + vUv.x * 6.28318);
        float alpha = radialSoft * axialFade * dust * uIntensity;
        gl_FragColor = vec4(uColor * (1.1 + radialSoft * 0.45), clamp(alpha, 0.0, 0.65));
      }
    `,
  });
}

/**
 * High-DPI camcorder lens-aperture & SMPTE timecode arena pedestal ring texture for 3D Walkouts.
 */
function createWalkoutPedestalTexture(primaryHex = '#FFD43B', secondaryHex = '#FFFFFF') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256;
  const cy = 256;

  // Soft radial floor aura
  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 248);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(0.42, `${primaryHex}33`);
  grad.addColorStop(0.78, `${primaryHex}18`);
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Outer & inner precision aperture rings
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = secondaryHex;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 168, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.45;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 72 precision camera focal-ring ticks around perimeter
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const isCardinal = i % 18 === 0;
    const r0 = isCardinal ? 192 : isMajor ? 202 : 210;
    const r1 = 221;
    ctx.globalAlpha = isCardinal ? 0.95 : isMajor ? 0.75 : 0.36;
    ctx.strokeStyle = isCardinal ? secondaryHex : primaryHex;
    ctx.lineWidth = isCardinal ? 3.5 : isMajor ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function normalizeAngle(a) {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/**
 * Generates a lightweight procedural studio softbox environment texture
 * so MeshPhysicalMaterial polycarbonate & gold look genuinely reflective.
 */
function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x111318);

  const addPanel = (w, h, color, pos, lookAt = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  // Overhead studio softbox
  addPanel(14, 8, 0xffffff, [0, 9, 2]);
  // Cool rim strip on the left
  addPanel(5, 12, 0x9ec4ff, [-9, 2, 4]);
  // Warm accent strip on the right
  addPanel(5, 12, 0xffe4b8, [9, 1, 4]);
  // Back edge kicker for polycarbonate rim clarity
  addPanel(12, 5, 0xd8e8ff, [0, 4, -9]);
  // Subtle floor bounce
  addPanel(16, 16, 0x262934, [0, -8, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

/**
 * Generates a bright, warm sunlit village studio environment texture
 * so matte toy vinyl reads soft and creamy while gold/foil/prisma still sparkle cleanly.
 */
function buildVillageEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xf7efe0);

  const addPanel = (w, h, color, pos, lookAt = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  addPanel(16, 10, 0xfffef8, [0, 9, 2]);
  addPanel(8, 12, 0xe8f4ff, [-9, 3, 4]);
  addPanel(8, 12, 0xffe9c7, [9, 2, 4]);
  addPanel(14, 6, 0xfff6e2, [0, 4, -9]);
  addPanel(18, 18, 0xd8be9a, [0, -8, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

function createSoftShadowDiscTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
  g.addColorStop(0.0, 'rgba(84, 55, 40, 0.24)');
  g.addColorStop(0.55, 'rgba(84, 55, 40, 0.10)');
  g.addColorStop(1.0, 'rgba(84, 55, 40, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class StudioScene {
  constructor(canvas, { onTapObject = null } = {}) {
    this.canvas = canvas;
    this.onTapObject = onTapObject;

    this.mode = 'booster'; // 'booster' | 'opening' | 'inspect' | 'playing_locked'
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Scene & Environment
    this.scene = new THREE.Scene();
    this._darkEnvTex = buildStudioEnvironment(this.renderer);
    this._villageEnvTex = null;
    this._stageAmbience = 'dark';
    this.scene.environment = this._darkEnvTex;

    // Soft grounded shadow disc shown under the cassette in Village ambience
    this._villageShadowDisc = null;
    // Optional 3D Boby companion (for /lab DA comparison)
    this._bobyEnabled = false;
    this._bobyGroup = null;
    this._bobyChar = null;
    this._bobyUpdateAnim = null;
    this._bobyLoadToken = 0;

    // Camera
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    this.camera.position.set(0, 0.08, 7.2);

    // Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0xeef4ff, 0x1a1c24, 0.9);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(4.5, 6.0, 7.5);
    this.keyLight = keyLight;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8bb8ff, 1.35);
    rimLight.position.set(-5.5, 3.0, -5.0);
    this.rimLight = rimLight;
    this.scene.add(rimLight);

    const warmFill = new THREE.DirectionalLight(0xffdca8, 0.75);
    warmFill.position.set(4.0, -3.5, 3.0);
    this.warmFill = warmFill;
    this.scene.add(warmFill);

    this.raritySpot = new THREE.PointLight(0x9b5cff, 0, 12, 1.5);
    this.raritySpot.position.set(0, 0.5, 3.2);
    this.scene.add(this.raritySpot);

    // Active object wrapper (handles rotation, idle float & transitions)
    this.stageRoot = new THREE.Group();
    this.scene.add(this.stageRoot);

    this.booster = null;
    this._boosterOpened = false;
    this.cassette = null;

    // Interactive rotation & physics state
    this.rotX = 0.28;
    this.rotY = -0.34;
    this.targetRotX = 0.28;
    this.targetRotY = -0.34;
    this.velX = 0;
    this.velY = 0;
    this.zoomScale = 1.0;
    this.targetZoom = 1.0;

    // Fiche cassette : la cassette se retourne au doigt et la page suit son angle (voir `suivreRetournement`)
    this._retour = null;

    // Transition animation helpers
    this.swapProgress = 1;
    this.swapDir = 1;
    this.stageOffsetY = 0;
    this.targetStageOffsetY = 0;

    // Particles
    this.particles = null;
    this.particleVels = [];
    this.particleLife = 0;

    // 3D Reel-Shard ("bouts de bobine") harvest system
    this.reelShardGroup = new THREE.Group();
    this.scene.add(this.reelShardGroup);
    this.reelShards = [];
    this._shardDisposables = [];
    this._recycleAnim = null;
    this._revealAnim = null;
    this._revealHoldCancel = null;
    this._revealToken = 0;
    this._slapAnim = null;
    this._tapeReportAnim = null;
    this._godRevealAnim = null;
    this._godShakeX = 0;
    this._godShakeY = 0;

    // Tutorial Pause B: 3D empty-case parade group
    this.paradeGroup = new THREE.Group();
    this.scene.add(this.paradeGroup);
    this._paradeCases = [];
    this._paradeState = null;

    // 3D FUT Walkout Stage Rig (volumetric stadium beams, aperture pedestal, God Pack monoliths & embers)
    this.walkoutGroup = new THREE.Group();
    this.scene.add(this.walkoutGroup);
    this._walkoutAnim = null;
    this._walkoutRig = null;
    this._walkoutDisposables = [];

    // 3D VCR + 4:3 CRT TV Rig (Piste D trailer playback)
    this.vcrRig = new VcrTvRig3D();
    this.scene.add(this.vcrRig.root);
    this._vcrAnim = null;
    this._vcrActive = false;

    // Pointer tracking
    this.isDragging = false;
    this.pointerMoved = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.activePointerId = null;

    this._bindEvents();
    // Active automatiquement l'ambiance lumineuse village quand le mode toon/jouet est actif
    if (getMaterialMode() === 'toon' || getCassetteStyleConfig().isToy) {
      this.setStageAmbience('village');
    }
    this.resize();

    this._clock = new THREE.Clock();
    this._elapsed = 0;
    this._raf = 0;
    this._animate = this._animate.bind(this);
    this._animate();
  }

  _bindEvents() {
    const el = this.canvas;
    // Une scène fermée rend son canvas sans y laisser d'écouteurs
    this._ecoutes = new AbortController();
    const { signal } = this._ecoutes;

    el.addEventListener('pointerdown', (e) => {
      if (this.mode === 'opening' || this.mode === 'playing_locked' || this.mode === 'vcr_playback' || this.mode === 'recycling') return;
      this.isDragging = true;
      this.activePointerId = e.pointerId;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.pointerMoved = 0;
      this.velX = 0;
      this.velY = 0;
      if (this._retour) this._retour.t = e.timeStamp;
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('grabbing');
    }, { signal });

    el.addEventListener('pointermove', (e) => {
      if (!this.isDragging || e.pointerId !== this.activePointerId) return;
      if (
        this.mode === 'opening' ||
        this.mode === 'playing_locked' ||
        this.mode === 'vcr_playback' ||
        this.mode === 'recycling' ||
        this.mode === 'revealing' ||
        this.mode === 'walkout'
      ) {
        return;
      }

      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.pointerMoved += Math.hypot(dx, dy);

      const sens = 0.0082;
      if (this._retour) {
        this._glisser(dx, dy, e.timeStamp);
        return;
      }
      this.velY = dx * sens;
      this.velX = dy * sens;
      this.targetRotY += this.velY;
      const minX = this.mode === 'booster' ? -0.45 : this.mode === 'booster_inspect' ? -0.85 : -1.15;
      const maxX = this.mode === 'booster' ? 1.05 : this.mode === 'booster_inspect' ? 1.25 : 1.15;
      this.targetRotX = THREE.MathUtils.clamp(this.targetRotX + this.velX, minX, maxX);
    }, { signal });

    const endDrag = (e) => {
      if (!this.isDragging || e.pointerId !== this.activePointerId) return;
      this.isDragging = false;
      this.activePointerId = null;
      el.classList.remove('grabbing');
      if (this._retour && this.mode === 'inspect') {
        if (this.pointerMoved >= 10 || e.type === 'pointercancel') {
          this._poserFace(e.timeStamp);
          return;
        }
      }
      // Le navigateur reprend la main pour défiler la page : ce n'est pas un toucher
      if (this._retour && e.type === 'pointercancel') return;

      // Short tap (not a drag) triggers contextual primary action (open booster / play tape)
      // Un pack ouvert est consommé : sur le comptoir, seul un toucher sur la mallette compte
      if (this.mode === 'booster' && this._mallettePosee && !this._toucheMallette(e.clientX, e.clientY)) {
        if (this.pointerMoved < 10) this.onTapObject?.('a_cote');
        return;
      }
      if (this.pointerMoved < 10 && this.onTapObject) {
        this.onTapObject(this.mode);
      }
    };

    el.addEventListener('pointerup', endDrag, { signal });
    el.addEventListener('pointercancel', endDrag, { signal });

    // Subtle scroll-wheel zoom when inspecting the 3D cassette or God Pack caddy on desktop
    el.addEventListener(
      'wheel',
      (e) => {
        if (this._retour || (this.mode !== 'inspect' && this.mode !== 'booster_inspect')) return;
        e.preventDefault();
        const maxZoom = this.mode === 'booster_inspect' ? 1.42 : 1.32;
        this.targetZoom = THREE.MathUtils.clamp(this.targetZoom - e.deltaY * 0.0008, 0.82, maxZoom);
      },
      { passive: false, signal },
    );

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    // Observe the stage container directly so ANY layout height change (showing/hiding
    // recapDeck, tape tray, recycle bar, etc.) immediately updates WebGL aspect ratio
    // and never squashes or stretches the 3D canvas!
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.canvas.parentElement);
    }
  }

  _computeFitCamZ(halfW, halfH, depthFront, margin = 1.12) {
    const aspect = Math.max(0.35, this.camera.aspect || 1);
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const tanHalfH = tanHalfV * aspect;
    const zForHeight = (halfH * margin) / tanHalfV + depthFront;
    const zForWidth = (halfW * margin) / tanHalfH + depthFront;
    return Math.max(zForHeight, zForWidth);
  }

  _updateCameraFit() {
    if (this.mode === 'opening' || (this.mode === 'booster' && this._boosterOpened)) {
      // Opened clamshell lid + 5 fanned mystery cassettes: fit full height AND left-to-right spread on every aspect ratio
      this.baseCamZ = this._computeFitCamZ(2.32, 1.98, 1.38, 1.16);
    } else if (this.mode === 'booster_inspect') {
      // Closer hero framing for detailed 360° God Pack inspection
      this.baseCamZ = this._computeFitCamZ(1.86, 1.42, 1.28, 1.08);
    } else if (this.mode === 'booster') {
      // Closed 3/4 booster caddy
      this.baseCamZ = this._computeFitCamZ(1.96, 1.48, 1.32, 1.12);
    } else if (this.mode === 'walkout') {
      // Heroic full-bleed cinema framing for 3D FUT Walkout
      this.baseCamZ = this._computeFitCamZ(1.56, 2.08, 0.86, 1.14);
    } else if (this.mode === 'vcr_playback') {
      // Exact 16:9 Village Cinema Screen + Projector + Magnétoscope framing
      const aspect = Math.max(0.35, this.camera.aspect || 1);
      const tanHalfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
      const tanHalfH = tanHalfV * aspect;
      const screenFillRatio = 296 / 359;
      const zForScreen = (TV_SCREEN_W / (2 * screenFillRatio)) / tanHalfH + VCR_FRONT_Z;
      const zForRigWidth = (RIG_TOTAL_W * 1.055 * 0.5) / tanHalfH + VCR_FRONT_Z;
      const zForHeight = (RIG_TOTAL_H * 1.075 * 0.5) / tanHalfV + VCR_FRONT_Z;
      this.baseCamZ = Math.max(zForScreen, zForRigWidth, zForHeight);
    } else if (this.mode === 'revealing') {
      // Keep the heroic close framing during 3-stage reveal AND Tutorial Pause B Case Parade
      // (parade cases orbit close around the cassette, naturally sweeping past screen edges)
      this.baseCamZ = this._computeFitCamZ(1.52, 2.04, 0.85, 1.12);
    } else {
      // 360° cassette & case inspection
      if (this._bobyEnabled && this._bobyGroup?.visible) {
        this.baseCamZ = this._computeFitCamZ(2.65, 2.02, 0.85, 1.12);
      } else {
        this.baseCamZ = this._computeFitCamZ(1.48, 1.94, 0.78, 1.12);
      }
    }
  }

  /**
   * Switches studio lighting & reflections between 'dark' (default app studio)
   * and 'village' (warm sunlit tabletop lighting matching Boby & the 3D villagers).
   */
  setStageAmbience(ambience = 'dark') {
    const next = ambience === 'village' ? 'village' : 'dark';
    this._stageAmbience = next;

    if (next === 'village') {
      if (!this._villageEnvTex) {
        this._villageEnvTex = buildVillageEnvironment(this.renderer);
      }
      this.scene.environment = this._villageEnvTex;
      this.renderer.toneMappingExposure = 0.96;
      this.hemiLight.color.setHex(0xfffdf6);
      this.hemiLight.groundColor.setHex(0xd4b28a);
      this.hemiLight.intensity = 1.05;
      this.keyLight.color.setHex(0xfff7e6);
      this.keyLight.intensity = 1.38;
      this.keyLight.position.set(4.2, 6.4, 7.8);
      this.rimLight.color.setHex(0xffe6c4);
      this.rimLight.intensity = 0.58;
      this.warmFill.color.setHex(0xdcf0e8);
      this.warmFill.intensity = 0.36;
      this.raritySpot.intensity = Math.min(this.raritySpot.intensity, 0.16);

      if (!this._villageShadowDisc) {
        const tex = createSoftShadowDiscTexture();
        const geo = new THREE.PlaneGeometry(3.2, 1.45);
        const mat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
        });
        const disc = new THREE.Mesh(geo, mat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(0, -1.78, 0);
        this.scene.add(disc);
        this._villageShadowDisc = disc;
      }
      this._villageShadowDisc.visible = this.mode === 'inspect';
    } else {
      this.scene.environment = this._darkEnvTex;
      this.renderer.toneMappingExposure = 1.18;
      this.hemiLight.color.setHex(0xeef4ff);
      this.hemiLight.groundColor.setHex(0x1a1c24);
      this.hemiLight.intensity = 0.9;
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 2.1;
      this.keyLight.position.set(4.5, 6.0, 7.5);
      this.rimLight.color.setHex(0x8bb8ff);
      this.rimLight.intensity = 1.35;
      this.warmFill.color.setHex(0xffdca8);
      this.warmFill.intensity = 0.75;
      if (this._villageShadowDisc) {
        this._villageShadowDisc.visible = false;
      }
    }
  }

  /**
   * Shows or hides 3D Boby standing next to the cassette in /lab for instant DA & scale comparison.
   */
  async setBobyCompanion(enabled) {
    this._bobyEnabled = Boolean(enabled);
    const token = ++this._bobyLoadToken;

    if (!this._bobyEnabled) {
      if (this._bobyGroup) {
        this._bobyGroup.visible = false;
      }
      this._updateCameraFit();
      return;
    }

    if (!this._bobyGroup) {
      try {
        const [{ createVillageois }, { updateAnimation }] = await Promise.all([
          import('./village/Villageois3D.js'),
          import('./village/animations.js'),
        ]);
        if (token !== this._bobyLoadToken || !this._bobyEnabled) return;

        this._bobyUpdateAnim = updateAnimation;
        const boby = createVillageois({
          espece: 'boby',
          tenue: 'groom',
          expression: 'joyeux',
          chapeau: 'aucun',
          objet: 'aucun',
        });
        boby.group.scale.setScalar(2.25);

        // Little sunlit meadow/wood coaster pedestal under Boby
        const pedGeo = new THREE.CylinderGeometry(0.76, 0.84, 0.14, 28);
        const pedMat = new THREE.MeshStandardMaterial({
          color: 0x7bc952,
          roughness: 0.88,
          metalness: 0.0,
        });
        const ped = new THREE.Mesh(pedGeo, pedMat);
        ped.position.y = -0.07;

        const rimGeo = new THREE.CylinderGeometry(0.84, 0.88, 0.11, 28);
        const rimMat = new THREE.MeshStandardMaterial({
          color: 0xc8925a,
          roughness: 0.85,
          metalness: 0.0,
        });
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.position.y = -0.14;

        const grp = new THREE.Group();
        grp.add(ped, rim, boby.group);
        grp.position.set(1.78, -1.56, -0.22);
        grp.rotation.y = -0.34;
        this.scene.add(grp);

        this._bobyChar = boby;
        this._bobyGroup = grp;
      } catch (err) {
        console.warn('[StudioScene] Unable to load Boby companion:', err);
        return;
      }
    }

    if (this._bobyGroup) {
      this._bobyGroup.visible = this.mode === 'inspect';
    }
    this._updateCameraFit();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(1, Math.round(this.canvas.clientWidth || parent.clientWidth));
    const h = Math.max(1, Math.round(this.canvas.clientHeight || parent.clientHeight));
    this._lastW = w;
    this._lastH = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this._updateCameraFit();
  }

  _cancelRecycleAnim() {
    if (this._recycleAnim) {
      const done = this._recycleAnim.resolve;
      this._recycleAnim = null;
      done?.();
    }
  }

  _cancelRevealAnim(snapToEnd = false) {
    if (this._revealHoldCancel) {
      const cancelHold = this._revealHoldCancel;
      this._revealHoldCancel = null;
      cancelHold(snapToEnd ? 'skipped' : 'cancelled');
    }
    if (this._revealAnim) {
      const done = this._revealAnim.resolve;
      this._revealAnim = null;
      if (snapToEnd) {
        this.cassette?.finishRevealPose();
      }
      this.cassette?.setSpinSpeed(0.35);
      done?.({ cancelled: !snapToEnd, skipped: snapToEnd });
    }
  }

  _cancelSlapAnim() {
    if (this._slapAnim) {
      const done = this._slapAnim.resolve;
      this._slapAnim = null;
      this.cassette?.finishStickerSlap();
      done?.();
    }
  }

  /**
   * Immediately completes any running 3-stage reveal (Cassette -> Case -> Stickers),
   * snapping cleanly to the closed case with all stickers visible and unlocking 360° inspect.
   */
  skipActiveReveal() {
    if (!this._revealAnim && !this._slapAnim && !this._revealHoldCancel && !this._paradeState) return false;
    this._clearCaseParade();
    this._cancelRevealAnim(true);
    this._cancelSlapAnim();
    this.cassette?.setGhostStickerSlotsVisible(false);
    this.cassette?.finishRevealPose();
    this.cassette?.finishStickerSlap();
    this.cassette?.setSpinSpeed(0.35);
    this.mode = 'inspect';
    this._updateCameraFit();
    this.targetRotX = 0.08;
    this.targetRotY = -0.24;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = 0.06;
    this.raritySpot.intensity = 1.15;
    return true;
  }

  _clearReelShards() {
    for (const s of this.reelShards) {
      this.reelShardGroup.remove(s.mesh);
    }
    this.reelShards = [];
    for (const d of this._shardDisposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this._shardDisposables = [];
  }

  _clearCaseParade() {
    if (this._paradeState?.exitResolve) {
      const done = this._paradeState.exitResolve;
      this._paradeState.exitResolve = null;
      done();
    }
    for (const c of this._paradeCases) {
      this.paradeGroup.remove(c.root);
      c.dispose();
    }
    this._paradeCases = [];
    this._paradeState = null;
  }

  _startCaseParade(staticRow = false) {
    this._clearCaseParade();
    const variants = ['none', 'foil', 'prisma', 'gold', 'glitch'];
    for (const v of variants) {
      const item = createEmptyParadeCase(v);
      item.root.scale.setScalar(0.01);
      this.paradeGroup.add(item.root);
      this._paradeCases.push(item);
    }
    this._paradeState = {
      mode: staticRow ? 'row' : 'orbit',
      angle: 0,
      speed: staticRow ? 0 : 0.72,
      enterProgress: 0,
      exitProgress: 0,
      exiting: false,
      exitResolve: null,
    };
    this._updateCameraFit();
  }

  _exitCaseParade() {
    if (!this._paradeState || this._paradeCases.length === 0) {
      this._clearCaseParade();
      return Promise.resolve();
    }
    if (this.reducedMotion) {
      this._clearCaseParade();
      this._updateCameraFit();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this._paradeState.exiting = true;
      this._paradeState.exitProgress = 0;
      this._paradeState.exitResolve = resolve;
    });
  }

  _updateCaseParade(dt) {
    const st = this._paradeState;
    if (!st || this._paradeCases.length === 0) return;

    const count = this._paradeCases.length;
    if (st.exiting) {
      st.exitProgress = Math.min(1, st.exitProgress + dt / 0.44);
      st.speed *= Math.pow(0.08, dt);
    } else {
      st.enterProgress = Math.min(1, st.enterProgress + (this.reducedMotion ? 1 : dt / 0.42));
    }

    if (st.mode === 'orbit') {
      st.angle += dt * st.speed;
    }

    const enterEase = 1 - Math.pow(1 - st.enterProgress, 3);
    const exitEase = st.exiting ? st.exitProgress * st.exitProgress : 0;
    const baseScale = st.mode === 'row' ? 0.36 : 0.5;
    const itemScale = Math.max(0.001, baseScale * enterEase * (1 - exitEase));

    this._paradeCases.forEach((item, i) => {
      if (st.mode === 'row') {
        // Static 5-case horizontal row for reduced motion / fast mode
        const spread = 1.04;
        const x = (i - 2) * spread * (1 + exitEase * 0.9);
        const y = -1.18 - exitEase * 0.8;
        const z = 0.35 - Math.abs(i - 2) * 0.08;
        item.root.position.set(x, y, z);
        item.root.rotation.set(0.04, (2 - i) * 0.14, 0);
        item.root.scale.setScalar(itemScale);
      } else {
        // Close tilted 3D orbit: cases sweep IN FRONT of the cassette at the bottom (z > 0)
        // and BEHIND the cassette at the top (z < 0), naturally extending near/past screen edges
        const a = st.angle + (i / count) * Math.PI * 2 - Math.PI * 0.5;
        const radialBoost = 1 + exitEase * 1.45;
        const rx = 2.02 * enterEase * radialBoost;
        const ry = 0.98 * enterEase * radialBoost;
        const rz = 1.26 * enterEase;
        const x = Math.cos(a) * rx;
        const y = Math.sin(a) * ry + 0.18;
        const z = -Math.sin(a) * rz;
        // Front-bottom cases appear larger and closer; rear-top cases recede behind the cassette
        const depthScale = 0.82 + ((z + rz) / Math.max(0.01, rz * 2)) * 0.32;
        item.root.position.set(x, y, z);
        item.root.rotation.set(0.08, -Math.cos(a) * 0.36, Math.cos(a) * -0.05);
        item.root.scale.setScalar(itemScale * depthScale);
      }

      for (const mat of item.holoMaterials) {
        mat.uniforms.uTilt.value.set(item.root.rotation.y + Math.sin(this._elapsed * 1.4 + i) * 0.35, item.root.rotation.x);
        mat.uniforms.uTime.value = this._elapsed;
      }
    });

    if (st.exiting && st.exitProgress >= 1) {
      const done = st.exitResolve;
      this._clearCaseParade();
      this._updateCameraFit();
      done?.();
    }
  }

  _cancelTapeReportAnim(snapToEnd = false) {
    if (!this._tapeReportAnim) {
      return;
    }
    const anim = this._tapeReportAnim;
    this._tapeReportAnim = null;

    if (this.cassette) {
      this.cassette.clearReRecordWipe();
      this.cassette.clearEraserProp();
      this.cassette.clearMechanicalStampSlap();
      if (snapToEnd) {
        if (anim.type === 'rerecord') {
          this.cassette.tape = {
            ...this.cassette.tape,
            rarity: anim.toRarity,
            earlyFrom: anim.stampFrom,
          };
          this.cassette.applyShellRarity(anim.toRarity);
          this.cassette.refreshCaseStickerOverlay({ skipUpgraded: false, skipErased: false });
          this.cassette.setSpinSpeed(0.35);
          this.raritySpot.color.set(anim.toMeta.glowHex);
          this.raritySpot.intensity = 1.2;
          anim.callbacks.onStageChange?.({
            stage: 'done',
            banner: `${anim.fromMeta.name} → ${anim.toMeta.name}`,
          });
        } else if (anim.type === 'erased') {
          this.cassette.tape = {
            ...this.cassette.tape,
            lost: true,
            title: '',
            shortTitle: '',
            creator: '',
            duration: '',
            erasedDate: anim.erasedDate,
            copiesLeft: anim.copiesLeft,
          };
          this.cassette.setTapeDemagnetized(1);
          this.cassette.setLabelEraseCover(1);
          this.cassette.setLidImmediate(0);
          this.cassette.setExtractImmediate(0);
          this.cassette.setCaseRetreatImmediate(0);
          this.cassette.setFlipTarget(0);
          this.cassette.flipAngle = 0;
          this.cassette.setSpinSpeed(0);
          this.cassette.refreshCaseStickerOverlay({ skipUpgraded: false, skipErased: false });
          this.raritySpot.color.set('#D62828');
          this.raritySpot.intensity = 0.85;
          anim.callbacks.onStageChange?.({
            stage: 'done',
            banner: anim.finalBanner,
          });
        }
        this.targetRotX = 0.08;
        this.targetRotY = -0.22;
        this.targetZoom = 1.0;
        this.targetStageOffsetY = 0.24;
        this.mode = 'inspect';
      }
    }
    anim.resolve?.({ skipped: snapToEnd, cancelled: !snapToEnd });
  }

  skipActiveTapeReport() {
    if (!this._tapeReportAnim) return false;
    this._cancelTapeReportAnim(true);
    return true;
  }

  _clearStage() {
    this._revealToken += 1;
    this._cancelVcrAnim();
    this._cancelWalkoutAnim(false);
    this._cancelGodRevealAnim();
    this._cancelRecycleAnim();
    this._cancelRevealAnim(false);
    this._cancelSlapAnim();
    this._cancelTapeReportAnim(false);
    this._clearCaseParade();
    this._clearReelShards();
    if (this.booster) {
      this.stageRoot.remove(this.booster.root);
      this.booster.dispose();
      this.booster = null;
    }
    this._boosterOpened = false;
    if (this.cassette) {
      this._cancelRevealAnim(false);
      this._cancelSlapAnim();
      this._cancelTapeReportAnim(false);
      this.stageRoot.remove(this.cassette.root);
      this.cassette.dispose();
      this.cassette = null;
    }
  }

  /** Ombre au pied de la mallette : elle tourne et se déplace avec elle. */
  _poserOmbreMallette() {
    if (!this._mallettePosee || !this.booster) return;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    // Emprise de la mallette (2,95 × 2,26) dans un plan de 5 × 4,4, floutée
    // (l'ombre d'un rectangle hors cadre : Safari ne connaît pas ctx.filter)
    ctx.shadowColor = 'rgba(28, 14, 6, 0.78)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetX = 1000;
    ctx.fillRect(48 - 1000, 58, 160, 140);
    const map = this.booster._track(new THREE.CanvasTexture(c));
    const mat = this.booster._track(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    const ombre = new THREE.Mesh(this.booster._track(new THREE.PlaneGeometry(5, 4.4)), mat);
    ombre.rotation.x = -Math.PI / 2;
    ombre.position.y = -0.98;
    ombre.renderOrder = -1;
    this.booster.root.add(ombre);
  }

  /** Vrai si le point de l'écran tombe sur la mallette. */
  _toucheMallette(clientX, clientY) {
    if (!this.booster) return false;
    const r = this.canvas.getBoundingClientRect();
    const p = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2);
    const rayon = new THREE.Raycaster();
    rayon.setFromCamera(p, this.camera);
    const boite = new THREE.Vector3(2.95, 1.92, 2.26).multiplyScalar(0.54);
    // Dans le repère de la mallette : un simple test contre son volume
    rayon.ray.applyMatrix4(this.booster.root.matrixWorld.clone().invert());
    return rayon.ray.intersectsBox(new THREE.Box3(boite.clone().negate(), boite.clone().setY(boite.y + 0.36)));
  }

  /**
   * Show the interactive 3D 5-Cassette Booster Caddy on the Home stage.
   * `posee` : la mallette repose sur un comptoir (ombre au pied, pas de lévitation).
   */
  showBooster({ boosterType = 'global', isGodPack = false, themeCount, posee = this._mallettePosee ?? false } = {}) {
    this._clearStage();
    this._mallettePosee = posee;
    this.mode = 'booster';
    const skin = resolvePackSkin(boosterType, isGodPack, themeCount);
    this.booster = new BoosterCase3D({ skin });
    this.stageRoot.add(this.booster.root);
    this._poserOmbreMallette();

    this.rotX = 0.42;
    this.rotY = -0.42;
    this.targetRotX = 0.42;
    this.targetRotY = -0.42;
    this.velX = 0;
    this.velY = 0;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = 0.2;
    this.raritySpot.intensity = isGodPack ? 1.8 : 0.4;
    this.raritySpot.color.set(skin.glow);
    if (posee && !isGodPack) {
      // Lumière chaude de la lampe du comptoir, à la place du reflet bleu du studio
      this.raritySpot.color.set('#FFE6BC');
      this.raritySpot.intensity = 5;
      // Plus bas sur le plateau : Boby se tient derrière
      this.targetStageOffsetY = -0.5;
      this.stageOffsetY = -0.5;
    }
    this.resize();
  }

  _cancelGodRevealAnim() {
    this._godShakeX = 0;
    this._godShakeY = 0;
    if (this._godRevealAnim) {
      const resolve = this._godRevealAnim.resolve;
      this._godRevealAnim = null;
      resolve?.();
    }
  }

  /**
   * Dramatic God Pack transmutation & 360° hero showcase BEFORE the lid opens.
   * After the showcase finishes, leaves the closed golden caddy in interactive
   * `booster_inspect` mode (full 360° drag + zoom) so the player can admire
   * every metallic detail before pressing OPEN GOD PACK.
   */
  playGodPackReveal({ boosterType = 'global', themeCount, onCharge = null, onTransform = null } = {}) {
    this._cancelGodRevealAnim();
    if (!this.booster || this._boosterOpened) {
      this.showBooster({ boosterType, isGodPack: false, themeCount });
    }
    this.mode = 'opening';
    this._boosterOpened = false;
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;
    this.rotY = normalizeAngle(this.rotY);
    this.rotX = normalizeAngle(this.rotX);

    const reduced = Boolean(this.reducedMotion);
    const chargeDur = reduced ? 0.2 : 0.58;
    const showcaseDur = reduced ? 0.35 : 1.85;

    onCharge?.();
    this.raritySpot.color.set('#FFD43B');

    return new Promise((resolve) => {
      this._godRevealAnim = {
        elapsed: 0,
        chargeDur,
        showcaseDur,
        transformed: false,
        reduced,
        boosterType,
        themeCount,
        startRotX: this.rotX,
        startRotY: this.rotY,
        onTransform,
        resolve,
      };
    });
  }

  _stepGodRevealAnim(dt) {
    const anim = this._godRevealAnim;
    if (!anim) return;
    anim.elapsed += dt;

    // Phase 1: Charge-up tremor & golden light buildup on the standard caddy
    if (anim.elapsed < anim.chargeDur) {
      const p = anim.elapsed / anim.chargeDur;
      const easeIn = p * p;
      this.targetStageOffsetY = 0.2 + easeIn * 0.14;
      this.targetZoom = 1.0 + easeIn * 0.08;
      this.raritySpot.intensity = 0.4 + easeIn * 3.2;
      if (!anim.reduced) {
        this.targetRotY = anim.startRotY - easeIn * 0.34;
        this.targetRotX = anim.startRotX - easeIn * 0.08;
        const amp = 0.008 + easeIn * 0.042;
        this._godShakeX = (Math.random() - 0.5) * amp * 2;
        this._godShakeY = (Math.random() - 0.5) * amp * 1.4;
      }
      return;
    }

    // Impact: Transmute the closed caddy in place into the 24K Gold God Pack!
    if (!anim.transformed) {
      anim.transformed = true;
      this._godShakeX = 0;
      this._godShakeY = 0;

      if (this.booster) {
        this.stageRoot.remove(this.booster.root);
        this.booster.dispose();
        this.booster = null;
      }
      const goldSkin = resolvePackSkin(anim.boosterType, true, anim.themeCount);
      this.booster = new BoosterCase3D({ skin: goldSkin });
      this.booster.prepareMysteryUnboxing({ isGodPack: true });
      this.booster._targetGlow = 2.4;
      this.stageRoot.add(this.booster.root);
      this._poserOmbreMallette();

      this.raritySpot.color.set('#FFD43B');
      this.raritySpot.intensity = anim.reduced ? 2.6 : 4.8;
      this.zoomScale = anim.reduced ? 1.12 : 1.24;
      this.targetZoom = 1.12;
      this.targetStageOffsetY = 0.16;

      this._spawnParticles('#FFD43B', anim.reduced ? 45 : 165);
      anim.onTransform?.();
      anim.spinStartY = this.rotY;
    }

    // Phase 2: Smooth 360° hero showcase orbit revealing every side & metallic groove
    const t2 = Math.min(1, (anim.elapsed - anim.chargeDur) / anim.showcaseDur);
    // Smooth cubic ease-in-out
    const ease = t2 < 0.5 ? 4 * t2 * t2 * t2 : 1 - Math.pow(-2 * t2 + 2, 3) / 2;

    if (anim.reduced) {
      this.targetRotX = 0.36;
      this.targetRotY = -0.38;
      this.raritySpot.intensity = THREE.MathUtils.lerp(2.6, 2.2, ease);
    } else {
      // Full 360° sweep settling gracefully at heroic 3/4 (-0.38 rad)
      const endY = -0.38 + Math.PI * 2;
      const startY = anim.spinStartY ?? -0.38;
      this.targetRotY = THREE.MathUtils.lerp(startY, endY, ease);
      // Gentle cinematic tilt wave: dips slightly to show front plate & latch, then rises to show top lid & peek window
      this.targetRotX = 0.36 - Math.sin(t2 * Math.PI * 2) * 0.22;
      this.raritySpot.intensity = THREE.MathUtils.lerp(4.8, 2.3, Math.min(1, t2 * 1.4));
    }

    if (t2 >= 1) {
      this.rotY = normalizeAngle(this.rotY);
      this.targetRotY = -0.38;
      this.targetRotX = 0.36;
      this.targetZoom = 1.12;
      this.targetStageOffsetY = 0.16;
      this.velX = 0;
      this.velY = 0;
      this.mode = 'booster_inspect';
      this._updateCameraFit();
      const done = anim.resolve;
      this._godRevealAnim = null;
      done?.();
    }
  }

  /** Set target zoom for detailed booster inspection (e.g. mobile CLOSE-UP toggle) */
  setBoosterZoom(zoom = 1.12) {
    if (this.mode !== 'booster' && this.mode !== 'booster_inspect') return;
    this.targetZoom = THREE.MathUtils.clamp(zoom, 0.85, 1.42);
  }

  /** Trigger a silky 360° turntable spin while inspecting the closed God Pack caddy */
  spinBoosterShowcase() {
    if (this.mode !== 'booster' && this.mode !== 'booster_inspect') return;
    this.velX = 0;
    this.velY = 0;
    this.targetRotY += Math.PI * 2;
  }

  /** Return the closed booster caddy smoothly to its heroic 3/4 pose */
  resetBoosterPose() {
    if (this.mode !== 'booster' && this.mode !== 'booster_inspect') return;
    this.velX = 0;
    this.velY = 0;
    this.rotY = normalizeAngle(this.rotY);
    this.targetRotX = 0.36;
    this.targetRotY = -0.38;
    this.targetZoom = 1.12;
  }

  /** Play the full 3D Booster Clamshell Opening + 5 Mystery Tapes Cascade (ZERO rarity spoiler!) */
  async playBoosterUnboxing(tapes, { isGodPack = false, onTapePop = null, onLatch = null, onReveal = null } = {}) {
    this._cancelGodRevealAnim();
    if (!this.booster) return;
    this.mode = 'opening';
    this._boosterOpened = true;
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;
    this.rotY = normalizeAngle(this.rotY);
    this.rotX = normalizeAngle(this.rotX);

    // Frame the opened booster & 5 fanned cassettes dead-center inside the viewport on every screen size
    this.targetRotX = 0.3;
    this.targetRotY = -0.14;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = -0.48;
    this._updateCameraFit();
    this.booster.prepareMysteryUnboxing({ isGodPack });

    const wait = (ms) => new Promise((r) => setTimeout(r, this.reducedMotion ? Math.min(ms, 40) : ms));

    // Step 1: Front latch pops open
    await wait(140);
    this.booster.popLatch();
    onLatch?.();

    // Step 2: Clamshell lid swings back + neutral suspense glow (or Gold only when God Pack is armed)
    await wait(190);
    const openGlow = isGodPack ? '#FFD43B' : '#FFF1CC';
    this.booster.openLid(isGodPack ? 7.0 : 4.2);
    this.raritySpot.color.set(openGlow);
    this.raritySpot.intensity = isGodPack ? 3.8 : 2.0;
    this._spawnParticles(openGlow, isGodPack ? 130 : 65);
    onReveal?.();

    // Step 3: All 5 sealed mystery cassettes pop upward out of the caddy slots in staggered cascade!
    await wait(240);
    const fanOffsets = [-2.0, -1.0, 0, 1.0, 2.0];
    for (let i = 0; i < 5; i++) {
      this.booster.popTapeSlot(i, 1.28 + (i === 2 ? 0.16 : 0), fanOffsets[i]);
      onTapePop?.(i);
      await wait(105);
    }

    await wait(440);
  }

  /** Trigger a celebratory rarity-colored 3D sparkle burst when a Rare+ case is revealed! */
  triggerRarityBurst(glowHex, rank = 2) {
    this.raritySpot.color.set(glowHex);
    this.raritySpot.intensity = rank >= 5 ? 3.6 : (rank >= 4 ? 2.6 : 1.7);
    if (rank >= 2) {
      this._spawnParticles(glowHex, rank >= 5 ? 140 : (rank >= 4 ? 95 : 55));
    }
  }

  /** Show a single manipulable 3D Cassette Jewel Case in Inspect Mode */
  showCassette(tape, { direction = 0, rarityGlow = '#9B5CFF', deferStickers = false, hideCase = false } = {}) {
    this._clearStage();
    this.mode = hideCase ? 'revealing' : 'inspect';
    this.cassette = new Cassette3D(tape, { deferStickers, hideCase });
    this.stageRoot.add(this.cassette.root);

    this.swapProgress = direction === 0 || hideCase ? 1 : 0;
    this.swapDir = direction || 1;

    // Slight heroic 3/4 showcase tilt so the polycarbonate depth & bevels catch light immediately
    this.targetRotX = 0.08;
    this.targetRotY = -0.26;
    if (direction !== 0 && !hideCase) {
      this.rotY = -0.26 + direction * 0.85;
      this.rotX = 0.08;
    } else {
      this.rotX = 0.08;
      this.rotY = -0.26;
    }
    this.velX = 0;
    this.velY = 0;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = 0.28;

    this.raritySpot.color.set(rarityGlow);
    this.raritySpot.intensity = this._stageAmbience === 'village' ? 0.22 : 1.1;
    this.resize();
  }

  /**
   * Rebuilds the active 3D cassette IN PLACE while preserving the user's current
   * 3D camera rotation, zoom, lid angle, and extraction state (ideal for live Cassette Lab editing!).
   */
  updateCassetteInPlace(tape, { rarityGlow = '#9B5CFF' } = {}) {
    const prevLid = this.cassette ? this.cassette.targetLidAngle : 0;
    const prevExtract = this.cassette ? this.cassette.targetExtractProgress : 0;
    const prevRetreat = this.cassette ? this.cassette.targetCaseRetreat : 0;

    if (this.booster) {
      this.stageRoot.remove(this.booster.root);
      this.booster.dispose();
      this.booster = null;
    }
    this._boosterOpened = false;
    if (this.cassette) {
      this._cancelRevealAnim(false);
      this._cancelSlapAnim();
      this._cancelTapeReportAnim(false);
      this.stageRoot.remove(this.cassette.root);
      this.cassette.dispose();
      this.cassette = null;
    }

    this.mode = 'inspect';
    this.cassette = new Cassette3D(tape);
    this.cassette.setLidImmediate(prevLid);
    this.cassette.setExtractImmediate(prevExtract);
    this.cassette.setCaseRetreatImmediate(prevRetreat);
    this.stageRoot.add(this.cassette.root);

    this.swapProgress = 1;
    this.raritySpot.color.set(rarityGlow);
    this.raritySpot.intensity = this._stageAmbience === 'village' ? 0.22 : 1.15;
    this.resize();
  }

  /** Quick inspect actions for the 3D cassette */
  resetCassettePose() {
    if (this.mode !== 'inspect') return;
    this.velX = 0;
    this.velY = 0;
    this.rotY = normalizeAngle(this.rotY);
    this.targetRotX = 0.06;
    this.targetRotY = -0.22;
    this.targetZoom = 1.0;
  }

  flipCassetteBack() {
    if (this.mode !== 'inspect') return;
    this.velX = 0;
    this.velY = 0;
    const normY = normalizeAngle(this.targetRotY);
    this.rotY = normalizeAngle(this.rotY);
    // Toggle between front (~0) and back (~PI)
    const viewingBack = Math.abs(normY) > Math.PI * 0.5;
    this.targetRotY = viewingBack ? -0.18 : Math.PI - 0.12;
    this.targetRotX = 0.04;
  }

  /**
   * Branche la cassette sur une page qui se retourne avec elle. À chaque image, `surTour` reçoit `tour` :
   * 0 côté jeu, 1 côté film, et tout ce qu'il y a entre les deux pendant le geste.
   * `haut` et `taille` cadrent la cassette de chaque côté : part du canvas dont elle remonte, et son échelle.
   */
  suivreRetournement({ surTour, recto, verso }) {
    this._retour = { surTour, recto, verso, tour: 0, envoye: -1, cadre: 1, vit: 0, vitDoigt: 0, t: 0 };
    this.canvas.style.touchAction = 'pan-y';
  }

  /** Angle de repos de la face `n` (paire : devant, impaire : dos). */
  _reposFace(n) {
    return n * Math.PI + (n % 2 ? -0.1 : -0.22);
  }

  /** Un doigt qui traverse l'écran fait un peu plus d'un demi-tour ; la bascule verticale reste légère. */
  _glisser(dx, dy, t) {
    const pas = (dx / Math.max(1, this.canvas.clientWidth)) * Math.PI * 1.25;
    const dt = Math.max(0.004, (t - this._retour.t) / 1000);
    this._retour.t = t;
    this._retour.vitDoigt = THREE.MathUtils.lerp(this._retour.vitDoigt, pas / dt, 0.4);
    this.targetRotY += pas;
    this.targetRotX = THREE.MathUtils.clamp(this.targetRotX + dy * 0.003, -0.3, 0.4);
  }

  /** Au lâcher : la face la plus proche, ou la suivante si le geste était lancé. */
  _poserFace(t) {
    const lancer = t - this._retour.t < 80 ? THREE.MathUtils.clamp(this._retour.vitDoigt * 0.16, -1.5, 1.5) : 0;
    this._retour.vit = this.reducedMotion ? 0 : THREE.MathUtils.clamp(this._retour.vitDoigt, -9, 9);
    this._retour.vitDoigt = 0;
    this.targetRotY = this._reposFace(Math.round((this.targetRotY + lancer) / Math.PI));
    this.targetRotX = 0.05;
  }

  /** Retourne la cassette, toujours dans le même sens. */
  retourner() {
    if (!this._retour || this.mode !== 'inspect') return;
    this.targetRotY = this._reposFace(Math.round(this.targetRotY / Math.PI) + 1);
    this.targetRotX = 0.05;
  }

  /** Ressort de la rotation, puis `tour` et cadrage de la cassette sur la part visible du décor. */
  _stepRetournement(dt) {
    const r = this._retour;
    const libre = this.mode === 'inspect';
    if (libre) this.targetStageOffsetY = 0.06;
    if (libre && !this.isDragging && !this.reducedMotion) {
      // Deux demi-pas : le ressort reste stable quand le téléphone saute des images
      for (let i = 0; i < 2; i++) {
        r.vit += ((this.targetRotY - this.rotY) * 62 - r.vit * 13.5) * (dt / 2);
        this.rotY += r.vit * (dt / 2);
      }
    } else {
      this.rotY += (this.targetRotY - this.rotY) * Math.min(1, dt * (this.reducedMotion ? 60 : libre ? 26 : 11));
      r.vit = 0;
    }
    // Hors du geste (ouverture, bande-annonce), le retour à la face avant se fait en douceur
    r.tour = libre ? THREE.MathUtils.smoothstep((1 - Math.cos(this.rotY)) / 2, 0.06, 0.94) : Math.max(0, r.tour - dt * 4);
    r.cadre += ((this.mode === 'vcr_playback' ? 0 : 1) - r.cadre) * Math.min(1, dt * 10);
    if (Math.abs(r.tour - r.envoye) > 0.0005 || (r.tour !== r.envoye && (r.tour === 0 || r.tour === 1))) {
      r.envoye = r.tour;
      r.surTour(r.tour);
    }
    const w = this._lastW;
    const h = this._lastH;
    const haut = THREE.MathUtils.lerp(r.recto.haut, r.verso.haut, r.tour) * r.cadre;
    this.camera.setViewOffset(w, h, 0, haut * h, w, h);
    return THREE.MathUtils.lerp(1, THREE.MathUtils.lerp(r.recto.taille, r.verso.taille, r.tour), r.cadre);
  }

  toggleLidPeek() {
    if (this.mode !== 'inspect' || !this.cassette) return false;
    const isPeeking = this.cassette.targetLidAngle < -0.1;
    this.cassette.setLidTarget(isPeeking ? 0 : -Math.PI * 0.42);
    return !isPeeking;
  }

  /**
   * STEP 1 -> STEP 2: Open the Norelco jewel-case lid, slide the mini-cassette OUT,
   * move the empty collector case aside, and unlock full 360° inspection of the bare cassette!
   */
  async extractCassetteFromCase({ onLidOpen = null, onSlideOut = null } = {}) {
    if (!this.cassette) return;
    this._cancelRevealAnim(true);
    this._cancelSlapAnim();
    this.mode = 'opening'; // briefly lock drag during extraction choreography
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;

    this.rotY = normalizeAngle(this.rotY);
    this.rotX = normalizeAngle(this.rotX);
    this.targetRotX = 0.04;
    this.targetRotY = 0;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = 0.24;

    const wait = (ms) => new Promise((r) => setTimeout(r, this.reducedMotion ? 20 : ms));

    // 1. Align front & swing jewel-case lid wide open
    await wait(190);
    this.cassette.setLidTarget(-Math.PI * 0.7);
    onLidOpen?.();

    // 2. Slide bare mini-cassette forward out of the case while empty case glides aside
    await wait(240);
    this.cassette.setExtractTarget(1);
    this.cassette.setCaseRetreatTarget(1);
    onSlideOut?.();
    await wait(340);

    // 3. Unlock full 360° 3D manipulation of the bare cassette (heroic slight 3/4 angle)
    this.mode = 'inspect';
    this.targetRotX = 0.06;
    this.targetRotY = -0.22;
    this.targetStageOffsetY = 0.28;
  }

  /**
   * STEP 2 -> STEP 1: Slide the bare mini-cassette back INTO its collector jewel case,
   * snap the hinged lid shut, and return to full 360° case inspection!
   */
  async putCassetteInCase({ onSlideIn = null, onLidClose = null } = {}) {
    if (!this.cassette) return;
    this.mode = 'opening';
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;

    this.rotY = normalizeAngle(this.rotY);
    this.rotX = normalizeAngle(this.rotX);
    this.targetRotX = 0.04;
    this.targetRotY = 0;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = 0.24;

    const wait = (ms) => new Promise((r) => setTimeout(r, this.reducedMotion ? 20 : ms));

    await wait(180);
    this.cassette.setCaseRetreatTarget(0);
    this.cassette.setExtractTarget(0);
    onSlideIn?.();
    await wait(310);

    this.cassette.setLidTarget(0);
    onLidClose?.();
    await wait(230);

    this.mode = 'inspect';
    this._updateCameraFit();
    this.targetRotX = 0.08;
    this.targetRotY = -0.24;
    this.targetStageOffsetY = 0.28;
  }

  _cancelVcrAnim() {
    if (this._vcrAnim) {
      const done = this._vcrAnim.resolve;
      this._vcrAnim = null;
      done?.();
    }
    this._vcrActive = false;
    this.vcrRig?.setVisible(false);
    this.vcrRig?.setVcrOffset(-3.6);
    this.vcrRig?.setTvOffset(5.8);
    this.vcrRig?.setProjectorRise(0);
    this.vcrRig?.setCurtainOpen(0);
    this.vcrRig?.setBeamIntensity(0);
    this.vcrRig?.setFlapOpen(0);
    this.vcrRig?.setVcrPower(false);
    this.vcrRig?.setProjectorPower(false);
    this.vcrRig?.setLcd('--:--', false);
    this.cassette?.setVcrPose(null);
  }

  /** Updates the 3D magnétoscope counter display (`--:--`, `▶ 0:00`, `EJECT`). */
  setVcrLcd(text, active = false, accentColor = '#ffe9a8') {
    this.vcrRig?.setLcd(text, active, accentColor);
  }

  /** Projects the 3D 16:9 village cinema screen and magnétoscope button bay into exact CSS pixel rectangles. */
  getVcrViewportRects() {
    if (!this.vcrRig || !this.canvas) return null;
    const w = this.canvas.clientWidth || this._lastW;
    const h = this.canvas.clientHeight || this._lastH;
    if (!w || !h) return null;
    this.camera.updateMatrixWorld(true);
    return this.vcrRig.getProjectedRects(this.camera, w, h);
  }

  /**
   * Village Cinema Projection Sequence (0 -> 2 040 ms):
   *  - 0 -> 380 ms    : Extract cassette from case (if inside) + Village Magnétoscope rises from bottom
   *  - 380 -> 830 ms  : Bare cassette tilts flat (poster up) in front of slot; hinged walnut flap opens
   *  - 830 -> 1130 ms : Cassette glides inside magnétoscope slot; flap snaps shut; counter -> ▶ 0:00
   *  - 1130 -> 1660ms : Village Cinema Screen & terracotta proscenium descends from top (curtains closed)
   *                     while the 3D Village Cinema Projector pops up onto the deck with a springy bounce
   *  - 1660 -> 2040ms : Projector lamp ignites, volumetric golden beam + dust motes bloom onto the screen,
   *                     twin film reels spin up, marquee bulbs light up & terracotta curtains part open -> video starts!
   *  - Reduced motion : No slide/bounce; cassette inside, projector lit & curtains open immediately.
   */
  playVcrInsertionSequence({
    extractFromCase = false,
    onLidOpen = null,
    onSlideOut = null,
    onFlapOpen = null,
    onInsert = null,
    onTvBounce = null,
    onCrtPowerOn = null,
    onProjectorPowerOn = null,
    onVideoStart = null,
  } = {}) {
    if (!this.cassette || !this.vcrRig) return Promise.resolve();
    this._cancelRevealAnim(true);
    this._cancelSlapAnim();
    this._cancelVcrAnim();

    this.mode = 'vcr_playback';
    this._vcrActive = true;
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;

    this.rotY = normalizeAngle(this.rotY);
    this.rotX = normalizeAngle(this.rotX);
    this.targetRotX = 0;
    this.targetRotY = 0;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = 0;
    this.cassette.setPlaybackRollImmediate(0);
    this.cassette.setFlipTarget(0);
    this._updateCameraFit();

    const shouldExtract = Boolean(extractFromCase || this.cassette.extractProgress < 0.5);
    const firePowerOn = onProjectorPowerOn || onCrtPowerOn;

    this.vcrRig.setVisible(true);
    this.vcrRig.setVcrPower(true);
    this.vcrRig.setProjectorPower(false);
    this.vcrRig.setProjectorRise(0);
    this.vcrRig.setCurtainOpen(0);
    this.vcrRig.setBeamIntensity(0);
    this.vcrRig.setFlapOpen(0);
    this.vcrRig.setLcd('--:--', false);

    if (this.reducedMotion) {
      // Reduced motion: cassette already inside magnétoscope, projector lit & curtains open immediately
      this.rotX = 0;
      this.rotY = 0;
      this.stageOffsetY = 0;
      this.zoomScale = 1.0;
      this.camera.position.set(0, RIG_CENTER_Y, this.baseCamZ);
      this.camera.lookAt(0, RIG_CENTER_Y, 0);
      this.cassette.setLidImmediate(-Math.PI * 0.7);
      this.cassette.setExtractImmediate(1);
      this.cassette.setCaseRetreatImmediate(1);
      this.cassette.setVcrPose({ x: 0, y: -1.07, z: VCR_FRONT_Z - 1.1, rotX: -Math.PI * 0.49, scale: 0.92, visible: false });
      this.vcrRig.setVcrOffset(0);
      this.vcrRig.setTvOffset(0);
      this.vcrRig.setProjectorRise(1);
      this.vcrRig.setProjectorPower(true);
      this.vcrRig.setBeamIntensity(1);
      this.vcrRig.setCurtainOpen(1);
      this.vcrRig.setLcd('▶ 0:00', true);
      firePowerOn?.();
      onVideoStart?.();
      return Promise.resolve();
    }

    this.vcrRig.setVcrOffset(-3.6);
    this.vcrRig.setTvOffset(5.8);

    return new Promise((resolve) => {
      this._vcrAnim = {
        dir: 'insert',
        elapsed: 0,
        shouldExtract,
        flags: {
          lidOpened: false,
          slidOut: false,
          flapOpened: false,
          inserted: false,
          tvDropped: false,
          crtOn: false,
        },
        callbacks: { onLidOpen, onSlideOut, onFlapOpen, onInsert, onTvBounce, onCrtPowerOn: firePowerOn, onVideoStart },
        resolve,
      };
    });
  }

  /** Legacy alias kept for compatibility — delegates to 3D VCR insertion choreography. */
  async alignBareCassetteForPlayback({ onFlip = null } = {}) {
    await this.playVcrInsertionSequence({
      extractFromCase: this.cassette ? this.cassette.extractProgress < 0.5 : false,
      onFlapOpen: onFlip,
    });
  }

  /**
   * Village Cinema Eject Sequence:
   *  - 0 -> 280 ms     : Projector lamp turns off, beam fades out, terracotta curtains draw shut; LCD -> EJECT
   *  - 280 -> 680 ms   : Cinema screen rises out of frame & projector retracts into deck
   *  - 680 -> 1000 ms  : Slot flap opens, cassette slides back out
   *  - 1000 -> 1440 ms : Flap closes, cassette pitches back upright (poster facing viewer)
   *  - 1440 -> 1820 ms : Magnétoscope counter -> --:--, deck descends out of frame -> 360° bare cassette inspect
   */
  playVcrEjectSequence({
    markWatched = true,
    onTvUp = null,
    onEjectSlide = null,
    onUpright = null,
    onVcrDown = null,
  } = {}) {
    if (!this.cassette || !this.vcrRig) {
      this.mode = 'inspect';
      return Promise.resolve();
    }
    if (markWatched) {
      this.cassette.setWatched(true);
    }

    if (this._vcrAnim) {
      const prev = this._vcrAnim.resolve;
      this._vcrAnim = null;
      prev?.();
    }

    this.vcrRig.setProjectorPower(false);
    this.vcrRig.setLcd('EJECT', true, '#ffd43b');

    if (this.reducedMotion || !this._vcrActive) {
      this._cancelVcrAnim();
      this.cassette.setPlaybackRollImmediate(0);
      this.cassette.setExtractImmediate(1);
      this.cassette.setCaseRetreatImmediate(1);
      this.cassette.setSpinSpeed(0.35);
      this.targetRotX = 0.06;
      this.targetRotY = -0.22;
      this.targetZoom = 1.0;
      this.targetStageOffsetY = 0.28;
      this.mode = 'inspect';
      this._updateCameraFit();
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      this._vcrAnim = {
        dir: 'eject',
        elapsed: 0,
        flags: {
          tvUp: false,
          ejectSlide: false,
          upright: false,
          vcrDown: false,
        },
        callbacks: { onTvUp, onEjectSlide, onUpright, onVcrDown },
        resolve,
      };
    });
  }

  /**
   * STEP 3 -> STEP 2 (EJECT): returns from Village Cinema playback to bare cassette inspection.
   */
  async returnFromPlaybackToBareCassette(markWatched = true, { onFlipBack = null } = {}) {
    await this.playVcrEjectSequence({
      markWatched,
      onUpright: onFlipBack,
    });
  }

  _stepVcrAnim(dt) {
    const anim = this._vcrAnim;
    if (!anim || !this.cassette || !this.vcrRig) return;

    anim.elapsed += dt;
    const t = anim.elapsed; // seconds
    const easeOutCubic = (x) => 1 - Math.pow(1 - THREE.MathUtils.clamp(x, 0, 1), 3);
    const easeInOutCubic = (x) => {
      const c = THREE.MathUtils.clamp(x, 0, 1);
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    };
    const easeInCubic = (x) => {
      const c = THREE.MathUtils.clamp(x, 0, 1);
      return c * c * c;
    };
    // Overshoot bounce curve matching a playful village toy settle
    const easeOutBack = (x) => {
      const c = THREE.MathUtils.clamp(x, 0, 1);
      const c1 = 1.75;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
    };

    const slotY = -1.07;
    const mouthZ = VCR_FRONT_Z + 1.56;
    const insideZ = VCR_FRONT_Z - 1.1;

    if (anim.dir === 'insert') {
      const { flags, callbacks } = anim;

      // 0.00 -> 0.38s: Extract from case (if inside) + 3D Village Magnétoscope rises from bottom
      if (t < 0.38) {
        const u = easeOutCubic(t / 0.38);
        this.vcrRig.setVcrOffset(THREE.MathUtils.lerp(-3.6, 0, u));
        this.vcrRig.setTvOffset(5.8);
        this.vcrRig.setProjectorRise(0);
        this.vcrRig.setCurtainOpen(0);
        this.vcrRig.setBeamIntensity(0);
        if (anim.shouldExtract) {
          if (!flags.lidOpened) {
            flags.lidOpened = true;
            this.cassette.setLidTarget(-Math.PI * 0.72);
            callbacks.onLidOpen?.();
          }
          if (!flags.slidOut && t >= 0.12) {
            flags.slidOut = true;
            this.cassette.setExtractTarget(1);
            this.cassette.setCaseRetreatTarget(1);
            callbacks.onSlideOut?.();
          }
        }
        return;
      }

      // Lock magnétoscope at rest once risen; ensure empty case is out of the way
      this.vcrRig.setVcrOffset(0);
      this.cassette.setExtractImmediate(1);
      this.cassette.setCaseRetreatImmediate(1);

      // 0.38 -> 0.83s (450ms): Bare cassette pitches flat (poster up) in front of slot; flap opens
      if (t < 0.83) {
        if (!flags.flapOpened) {
          flags.flapOpened = true;
          callbacks.onFlapOpen?.();
        }
        const u = easeInOutCubic((t - 0.38) / 0.45);
        this.vcrRig.setFlapOpen(easeOutCubic((t - 0.42) / 0.22));
        this.cassette.setVcrPose({
          x: 0,
          y: THREE.MathUtils.lerp(0.12, slotY, u),
          z: THREE.MathUtils.lerp(0.05, mouthZ, u),
          rotX: THREE.MathUtils.lerp(0, -Math.PI * 0.49, u),
          rotY: 0,
          rotZ: 0,
          scale: THREE.MathUtils.lerp(1.14, 0.93, u),
          visible: true,
        });
        return;
      }

      // 0.83 -> 1.13s (300ms): Cassette slides straight into magnétoscope slot; flap closes; counter -> ▶ 0:00
      if (t < 1.13) {
        if (!flags.inserted) {
          flags.inserted = true;
          callbacks.onInsert?.();
        }
        const u = easeInCubic((t - 0.83) / 0.3);
        const curZ = THREE.MathUtils.lerp(mouthZ, insideZ, u);
        this.cassette.setVcrPose({
          x: 0,
          y: slotY,
          z: curZ,
          rotX: -Math.PI * 0.49,
          rotY: 0,
          rotZ: 0,
          scale: 0.93,
          visible: curZ > VCR_FRONT_Z - 0.65,
        });
        // Close flap over final 90ms after cassette clears mouth
        const flapClose = THREE.MathUtils.clamp((t - 1.02) / 0.1, 0, 1);
        this.vcrRig.setFlapOpen(1 - flapClose);
        if (t >= 1.05) {
          this.vcrRig.setLcd('▶ 0:00', true);
        }
        return;
      }

      // Cassette hidden inside deck, flap closed, counter playing
      this.cassette.setVcrPose({
        x: 0,
        y: slotY,
        z: insideZ,
        rotX: -Math.PI * 0.49,
        scale: 0.93,
        visible: false,
      });
      this.vcrRig.setFlapOpen(0);
      this.vcrRig.setLcd('▶ 0:00', true);

      // 1.13 -> 1.66s (530ms): Cinema screen descends from top (curtains closed) + Village Projector pops up on deck
      if (t < 1.66) {
        if (!flags.tvDropped) {
          flags.tvDropped = true;
          callbacks.onTvBounce?.();
        }
        const screenU = easeOutBack((t - 1.13) / 0.53);
        this.vcrRig.setTvOffset(THREE.MathUtils.lerp(5.8, 0, screenU));
        const projU = easeOutBack((t - 1.18) / 0.44);
        this.vcrRig.setProjectorRise(projU);
        this.vcrRig.setCurtainOpen(0);
        this.vcrRig.setBeamIntensity(0);
        return;
      }

      this.vcrRig.setTvOffset(0);
      this.vcrRig.setProjectorRise(1);

      // 1.66 -> 2.04s (380ms): Projector lamp ignites, golden volumetric beam blooms & terracotta curtains part open!
      if (!flags.crtOn) {
        flags.crtOn = true;
        this.vcrRig.setProjectorPower(true);
        callbacks.onCrtPowerOn?.();
      }
      const openU = THREE.MathUtils.clamp((t - 1.66) / 0.38, 0, 1);
      this.vcrRig.setBeamIntensity(easeOutCubic(Math.min(1, openU * 1.45)));
      this.vcrRig.setCurtainOpen(easeInOutCubic(openU));

      if (t >= 2.04) {
        this.vcrRig.setBeamIntensity(1);
        this.vcrRig.setCurtainOpen(1);
        const done = anim.resolve;
        this._vcrAnim = null;
        callbacks.onVideoStart?.();
        done?.();
      }
      return;
    }

    // --- REVERSE EJECT SEQUENCE ---
    if (anim.dir === 'eject') {
      const { flags, callbacks } = anim;

      // 0.00 -> 0.28s: Projector beam fades off, terracotta curtains draw shut
      if (t < 0.28) {
        const u = easeInOutCubic(t / 0.28);
        this.vcrRig.setBeamIntensity(1 - easeOutCubic(Math.min(1, (t / 0.18))));
        this.vcrRig.setCurtainOpen(1 - u);
        return;
      }
      this.vcrRig.setBeamIntensity(0);
      this.vcrRig.setCurtainOpen(0);

      // 0.28 -> 0.68s: Cinema screen rises back up out of frame & projector retracts smoothly
      if (t < 0.68) {
        if (!flags.tvUp) {
          flags.tvUp = true;
          callbacks.onTvUp?.();
        }
        const u = easeInCubic((t - 0.28) / 0.40);
        this.vcrRig.setTvOffset(THREE.MathUtils.lerp(0, 5.8, u));
        this.vcrRig.setProjectorRise(1 - easeInCubic(Math.min(1, (t - 0.28) / 0.32)));
        return;
      }
      this.vcrRig.setTvOffset(5.8);
      this.vcrRig.setProjectorRise(0);

      // 0.68 -> 1.00s (320ms): Flap opens, cassette slides back out of slot
      if (t < 1.00) {
        if (!flags.ejectSlide) {
          flags.ejectSlide = true;
          callbacks.onEjectSlide?.();
        }
        const u = easeOutCubic((t - 0.68) / 0.32);
        this.vcrRig.setFlapOpen(easeOutCubic((t - 0.68) / 0.14));
        const curZ = THREE.MathUtils.lerp(insideZ, mouthZ, u);
        this.cassette.setVcrPose({
          x: 0,
          y: slotY,
          z: curZ,
          rotX: -Math.PI * 0.49,
          rotY: 0,
          rotZ: 0,
          scale: 0.93,
          visible: curZ > VCR_FRONT_Z - 0.65,
        });
        return;
      }

      // 1.00 -> 1.44s (440ms): Flap closes, cassette pitches back upright (poster facing viewer)
      if (t < 1.44) {
        if (!flags.upright) {
          flags.upright = true;
          callbacks.onUpright?.();
        }
        const u = easeInOutCubic((t - 1.00) / 0.44);
        this.vcrRig.setFlapOpen(1 - THREE.MathUtils.clamp((t - 1.00) / 0.16, 0, 1));
        this.cassette.setVcrPose({
          x: 0,
          y: THREE.MathUtils.lerp(slotY, 0, u),
          z: THREE.MathUtils.lerp(mouthZ, 0, u),
          rotX: THREE.MathUtils.lerp(-Math.PI * 0.49, 0, u),
          rotY: 0,
          rotZ: 0,
          scale: THREE.MathUtils.lerp(0.93, 1.14, u),
          visible: true,
        });
        return;
      }

      this.vcrRig.setFlapOpen(0);
      this.cassette.setVcrPose(null);

      // 1.44 -> 1.82s (380ms): Counter resets to --:--, pilot LED off, magnétoscope descends out of frame
      if (t < 1.82) {
        if (!flags.vcrDown) {
          flags.vcrDown = true;
          this.vcrRig.setVcrPower(false);
          this.vcrRig.setLcd('--:--', false);
          this.targetRotX = 0.06;
          this.targetRotY = -0.22;
          this.targetZoom = 1.0;
          this.targetStageOffsetY = 0.28;
          callbacks.onVcrDown?.();
        }
        const u = easeInCubic((t - 1.44) / 0.38);
        this.vcrRig.setVcrOffset(THREE.MathUtils.lerp(0, -3.6, u));
        return;
      }

      // Sequence complete — hand back to bare cassette 360° inspection
      const done = anim.resolve;
      this._vcrAnim = null;
      this._vcrActive = false;
      this.vcrRig.setVisible(false);
      this.vcrRig.setVcrOffset(-3.6);
      this.vcrRig.setProjectorRise(0);
      this.vcrRig.setCurtainOpen(0);
      this.vcrRig.setBeamIntensity(0);
      this.cassette.setVcrPose(null);
      this.cassette.setPlaybackRollImmediate(0);
      this.cassette.setSpinSpeed(0.35);
      this.mode = 'inspect';
      this._updateCameraFit();
      done?.();
    }
  }

  /**
   * Builds a procedural 3D annular sector chunk resembling a broken cassette reel hub ("bout de bobine").
   */
  _createSpoolArcGeometry(arcAngle = Math.PI * 0.62) {
    const outerR = 0.145;
    const innerR = 0.068;
    const halfA = arcAngle * 0.5;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outerR, -halfA, halfA, false);
    shape.lineTo(Math.cos(halfA) * innerR, Math.sin(halfA) * innerR);
    // Subtle inner gear-tooth notch at midpoint for unmistakable cassette-reel silhouette
    shape.absarc(0, 0, innerR, halfA, 0.14, true);
    shape.lineTo(Math.cos(0.08) * (innerR - 0.026), Math.sin(0.08) * (innerR - 0.026));
    shape.lineTo(Math.cos(-0.08) * (innerR - 0.026), Math.sin(-0.08) * (innerR - 0.026));
    shape.absarc(0, 0, innerR, -0.14, -halfA, true);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geo.center();
    return geo;
  }

  /**
   * Builds a curled S-wave 3D strip of magnetic tape ribbon ("bout de bande magnétique").
   */
  _createRibbonStripGeometry() {
    const geo = new THREE.PlaneGeometry(0.36, 0.066, 9, 1);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = Math.sin(x * 11.5) * 0.052;
      const yBend = y + Math.cos(x * 7.5) * 0.016;
      pos.setXYZ(i, x, yBend, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Spawns 3D broken cassette reel arcs & curled glowing magnetic tape strips at the torn reels' world positions,
   * which hang briefly in studio light before magnetically sweeping up into the player's Shards counter!
   */
  _spawnReelShards({
    leftPos,
    rightPos,
    midPos,
    glowHex = '#FFD43B',
    count = 18,
    isGold = false,
    reduced = false,
    onShardAbsorb = null,
  }) {
    this._clearReelShards();

    const arcGeo = this._createSpoolArcGeometry(Math.PI * 0.64);
    const arcGeoSmall = this._createSpoolArcGeometry(Math.PI * 0.44);
    const stripGeo = this._createRibbonStripGeometry();
    this._shardDisposables.push(arcGeo, arcGeoSmall, stripGeo);

    const glowCol = new THREE.Color(glowHex);
    const hubMat = createPhysicalMaterial({
      color: isGold ? 0xf5d77a : 0xf2efe6,
      emissive: glowCol,
      emissiveIntensity: 0.36,
      roughness: 0.2,
      metalness: isGold ? 0.85 : 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const ribbonMat = createPhysicalMaterial({
      color: 0x352218,
      emissive: glowCol,
      emissiveIntensity: 0.52,
      roughness: 0.16,
      metalness: 0.86,
      clearcoat: 0.95,
      side: THREE.DoubleSide,
    });
    this._shardDisposables.push(hubMat, ribbonMat);

    // Harvest target toward upper-center/top-right HUD Shards readout
    const harvestTarget = new THREE.Vector3(0.85, 2.38, 1.35);

    for (let i = 0; i < count; i++) {
      const isHubArc = i % 2 === 0;
      const geo = isHubArc ? (i % 4 === 0 ? arcGeo : arcGeoSmall) : stripGeo;
      const mat = isHubArc ? hubMat : ribbonMat;
      const mesh = new THREE.Mesh(geo, mat);

      // Anchor spawn right on the ripped left reel, right reel, or ribbon center
      const origin = i % 3 === 0 ? leftPos : i % 3 === 1 ? rightPos : midPos;
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.24,
        origin.y + (Math.random() - 0.5) * 0.24,
        origin.z + (Math.random() - 0.5) * 0.18,
      );
      mesh.rotation.set(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
      );

      const baseScale = isHubArc ? 0.85 + Math.random() * 0.45 : 0.78 + Math.random() * 0.52;
      mesh.scale.setScalar(baseScale);

      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
      const spread = (reduced ? 0.8 : 2.1) + Math.random() * (reduced ? 0.5 : 1.7);
      const vx = Math.cos(angle) * spread;
      const vy = 0.55 + Math.sin(angle) * spread * 0.65 + Math.random() * 0.9;
      const vz = (Math.random() - 0.25) * (reduced ? 0.6 : 1.4);

      this.reelShardGroup.add(mesh);
      this.reelShards.push({
        mesh,
        vel: new THREE.Vector3(vx, vy, vz),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 16,
        ),
        age: 0,
        hangTime: reduced ? 0.08 + Math.random() * 0.04 : 0.34 + (i / count) * 0.16,
        harvestDuration: reduced ? 0.26 : 0.46 + Math.random() * 0.14,
        harvestStart: null,
        harvestCtrl: null,
        harvestTarget,
        baseScale,
        absorbed: false,
        onShardAbsorb,
      });
    }
  }

  /**
   * Plays the full 3D Cassette Recycling choreography:
   *  1. Opens case & ejects bare cassette (if still in case)
   *  2. High-torque motor strain + unscrewing corner screws
   *  3. Violently rips BOTH 3D reels & whipping magnetic ribbon out while the gutted shell drops away
   *  4. Shatters the ripped reels & ribbon into 3D "bouts de bobine" (spool arcs + curled tape strips)
   *  5. Magnetically sweeps & harvests all 3D spool shards upward into the player's Shards balance!
   */
  playRecycleAnimation({
    rarityGlow = '#FFD43B',
    rarityRank = 2,
    shardsAwarded = 10,
    onLidOpen = null,
    onSlideOut = null,
    onStrain = null,
    onReelRip = null,
    onShatter = null,
    onHarvest = null,
  } = {}) {
    if (!this.cassette) return Promise.resolve();

    this._cancelRecycleAnim();
    this._cancelRevealAnim(true);
    this._clearReelShards();

    this.mode = 'recycling';
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;

    this.rotY = normalizeAngle(this.rotY);
    this.rotX = normalizeAngle(this.rotX);
    // Mechanical face (screws, window, reels) is on the back in Piste D:
    // keep front while extracting from case, then flip to back (Math.PI - 0.14) before screws pop!
    const needsExtract = this.cassette.extractProgress < 0.5;
    const isShowingBack = Math.abs(Math.abs(this.rotY) - Math.PI) < 0.55;
    const targetBackY = this.rotY < 0 ? -Math.PI + 0.14 : Math.PI - 0.14;
    this.targetRotX = 0.08;
    this.targetRotY = needsExtract ? -0.14 : targetBackY;
    this.targetZoom = 1.05;
    this.targetStageOffsetY = 0.16;
    const isGold = rarityRank >= 4;
    // Scale 3D spool-shard density with value/rarity for extra tactile juice
    const shardCount = THREE.MathUtils.clamp(
      14 + Math.round(rarityRank * 2.2 + Math.min(8, Math.log10(Math.max(10, shardsAwarded)) * 2.5)),
      14,
      30,
    );

    const flipDur = this.reducedMotion ? 0.05 : needsExtract ? 0.32 : isShowingBack ? 0 : 0.34;

    return new Promise((resolve) => {
      this._recycleAnim = {
        elapsed: 0,
        reduced: this.reducedMotion,
        needsExtract,
        targetBackY,
        extractDur: this.reducedMotion ? 0.08 : needsExtract ? 0.42 : 0,
        flipDur,
        strainDur: this.reducedMotion ? 0.06 : 0.38,
        ripDur: this.reducedMotion ? 0.1 : 0.62,
        harvestDur: this.reducedMotion ? 0.34 : 1.02,
        rarityGlow,
        rarityRank,
        isGold,
        shardCount,
        flags: {
          lidOpened: false,
          slidOut: false,
          flippedToBack: false,
          strained: false,
          ripped: false,
          shattered: false,
          harvested: false,
        },
        callbacks: { onLidOpen, onSlideOut, onStrain, onReelRip, onShatter, onHarvest },
        resolve,
      };
    });
  }

  _stepRecycleAnim(dt) {
    const anim = this._recycleAnim;
    if (!anim) return;

    anim.elapsed += dt;
    const t = anim.elapsed;
    const { extractDur, flipDur, strainDur, ripDur, harvestDur, flags, callbacks } = anim;

    const tFlipStart = extractDur;
    const tStrainStart = tFlipStart + flipDur;
    const tRipStart = tStrainStart + strainDur;
    const tShatterStart = tRipStart + ripDur;
    const tEnd = tShatterStart + harvestDur;

    // Phase 1: Open jewel case & extract bare cassette if still inside case
    if (anim.needsExtract && t < tFlipStart) {
      if (!flags.lidOpened) {
        flags.lidOpened = true;
        this.cassette?.setLidTarget(-Math.PI * 0.78);
        callbacks.onLidOpen?.();
      }
      if (!flags.slidOut && t >= extractDur * 0.34) {
        flags.slidOut = true;
        this.cassette?.setExtractTarget(1);
        this.cassette?.setCaseRetreatTarget(1);
        callbacks.onSlideOut?.();
      }
      return;
    }

    // Phase 1b (Piste D): Flip bare cassette 180° so mechanical back face (screws + reels) faces camera
    if (t < tStrainStart) {
      if (!flags.flippedToBack) {
        flags.flippedToBack = true;
        this.cassette?.setExtractTarget(1);
        this.cassette?.setCaseRetreatTarget(1);
        this.targetRotY = anim.targetBackY;
      }
      return;
    }

    // Phase 2: Over-torque motor strain & tension shudder
    if (t < tRipStart) {
      if (!flags.strained) {
        flags.strained = true;
        this.cassette?.setExtractTarget(1);
        this.cassette?.setCaseRetreatTarget(1);
        this.raritySpot.color.set(anim.rarityGlow);
        callbacks.onStrain?.();
      }
      const p = strainDur > 0 ? THREE.MathUtils.clamp((t - tStrainStart) / strainDur, 0, 1) : 1;
      this.cassette?.setRecycleState('strain', p);
      this.targetZoom = 1.05 + p * 0.08;
      this.raritySpot.intensity = 1.2 + p * 2.4;
      return;
    }

    // Phase 3: THE RIP — both 3D reels & whipping magnetic tape yanked out; gutted shell drops away
    if (t < tShatterStart) {
      if (!flags.ripped) {
        flags.ripped = true;
        this.targetZoom = 0.99;
        this.rotX += anim.reduced ? 0 : 0.09; // tactile camera recoil punch
        callbacks.onReelRip?.();
      }
      const p = ripDur > 0 ? THREE.MathUtils.clamp((t - tRipStart) / ripDur, 0, 1) : 1;
      this.cassette?.setRecycleState('rip', p);
      this.raritySpot.intensity = 3.2 - p * 0.9;
      return;
    }

    // Phase 4: Shatter ripped reels & ribbon into 3D "bouts de bobine" + magnetic harvest sweep
    if (!flags.shattered) {
      flags.shattered = true;
      const worldPts = this.cassette
        ? this.cassette.getReelWorldPositions()
        : {
            left: new THREE.Vector3(-0.6, 0.25, 1.4),
            right: new THREE.Vector3(0.6, 0.3, 1.4),
            mid: new THREE.Vector3(0, 0.05, 1.5),
          };
      this.cassette?.setRecycleState('shatter', 1);
      this._spawnReelShards({
        leftPos: worldPts.left,
        rightPos: worldPts.right,
        midPos: worldPts.mid,
        glowHex: anim.rarityGlow,
        count: anim.shardCount,
        isGold: anim.isGold,
        reduced: anim.reduced,
      });
      this._spawnParticles(anim.rarityGlow, anim.reduced ? 25 : 65);
      this.raritySpot.color.set(anim.rarityGlow);
      this.raritySpot.intensity = 4.2;
      callbacks.onShatter?.();
    }

    const pHarvest = harvestDur > 0 ? THREE.MathUtils.clamp((t - tShatterStart) / harvestDur, 0, 1) : 1;
    this.raritySpot.intensity = Math.max(0.5, 4.2 * (1 - pHarvest * 0.85));

    if (!flags.harvested && pHarvest >= (anim.reduced ? 0.25 : 0.36)) {
      flags.harvested = true;
      callbacks.onHarvest?.();
    }

    if (t >= tEnd) {
      const done = anim.resolve;
      this._recycleAnim = null;
      this._clearReelShards();
      if (this.cassette) {
        this.stageRoot.remove(this.cassette.root);
        this.cassette.dispose();
        this.cassette = null;
      }
      this.mode = 'inspect';
      this.targetZoom = 1.0;
      this.raritySpot.intensity = 0.6;
      done?.();
    }
  }

  _updateReelShards(dt) {
    if (this.reelShards.length === 0) return;

    for (const s of this.reelShards) {
      if (s.absorbed) continue;
      s.age += dt;

      if (s.age < s.hangTime) {
        // Burst outward & hang briefly in studio light so broken reel chunks & ribbons read clearly
        s.mesh.position.addScaledVector(s.vel, dt);
        const drag = Math.pow(0.05, dt);
        s.vel.multiplyScalar(drag);
        s.vel.y += 0.35 * dt;
        s.mesh.rotation.x += s.rotVel.x * dt;
        s.mesh.rotation.y += s.rotVel.y * dt;
        s.mesh.rotation.z += s.rotVel.z * dt;
      } else {
        // Magnetic harvest vortex sweep toward top-right HUD Shards readout
        if (!s.harvestStart) {
          s.harvestStart = s.mesh.position.clone();
          s.harvestCtrl = s.harvestStart.clone().lerp(s.harvestTarget, 0.45);
          s.harvestCtrl.x += (s.harvestStart.x >= 0 ? 1 : -1) * (0.65 + Math.random() * 0.55);
          s.harvestCtrl.y += 0.35 + Math.random() * 0.4;
          s.harvestCtrl.z += 0.45;
        }
        const rawU = THREE.MathUtils.clamp((s.age - s.hangTime) / s.harvestDuration, 0, 1);
        const u = rawU * rawU; // accelerating magnetic pull
        const inv = 1 - u;

        s.mesh.position.set(
          inv * inv * s.harvestStart.x + 2 * inv * u * s.harvestCtrl.x + u * u * s.harvestTarget.x,
          inv * inv * s.harvestStart.y + 2 * inv * u * s.harvestCtrl.y + u * u * s.harvestTarget.y,
          inv * inv * s.harvestStart.z + 2 * inv * u * s.harvestCtrl.z + u * u * s.harvestTarget.z,
        );
        s.mesh.rotation.x += s.rotVel.x * 2.2 * dt;
        s.mesh.rotation.y += s.rotVel.y * 2.2 * dt;
        s.mesh.rotation.z += s.rotVel.z * 2.2 * dt;

        const sc = Math.max(0.01, s.baseScale * (1 - rawU * rawU * 0.92));
        s.mesh.scale.setScalar(sc);

        if (rawU >= 1) {
          s.absorbed = true;
          s.mesh.visible = false;
          s.onShardAbsorb?.();
        }
      }
    }
  }

  /**
   * Plays the 3-Stage Escalating Pack-Opening Reveal Choreography:
   *  - STAGE 1 (CASSETTE): Bare mini-cassette enters & celebrates according to its 7-tier shell rarity
   *    (Common -> Iconic) while the collector jewel case is completely hidden.
   *  - STAGE 2 (CASE): The collector jewel case materializes from behind with its hinged lid wide open,
   *    cradles the cassette, and SNAPS SHUT over it with choreography, recoil, shockwaves & sparks scaled
   *    to the case finish rarity (Standard -> Foil -> Prisma/Event -> Gold 24K -> Glitch 1-of-1).
   *  - STAGE 3 (STICKERS): If decorative stickers rolled on this tape, each sticker peels in and slaps onto
   *    the freshly closed lid in ascending rarity order (Common -> Mythic).
   */
  async playThreeStageReveal({
    fastMode = false,
    finalHold = true,
    startAtCase = false,
    guided = null,
    onCassetteStage = null,
    onCaseApproach = null,
    onCaseClose = null,
    onStickerStage = null,
    onStickerEnter = null,
    onStickerSlap = null,
  } = {}) {
    if (!this.cassette) return;
    const token = ++this._revealToken;
    this._cancelWalkoutAnim(false);
    this._cancelRevealAnim(false);
    this._cancelSlapAnim();
    this._clearCaseParade();
    this.cassette.clearWalkoutVeil();
    this.cassette.setGhostStickerSlotsVisible(false);

    const tape = this.cassette.tape || {};
    const rMeta = RARITIES[tape.rarity] || RARITIES.common;
    const cMeta = HOLO_META[tape.holo || 'none'] || HOLO_META.none;
    const cassetteRank = THREE.MathUtils.clamp(rMeta.rank ?? 0, 0, 6);
    const caseRank = THREE.MathUtils.clamp(cMeta.rank ?? 0, 0, 5);
    const holoId = cMeta.id || 'none';

    const rawStickers = Array.isArray(tape.stickers) ? tape.stickers : [];
    const validStickers = rawStickers.filter((item) => {
      const id = typeof item === 'string' ? item : item?.id;
      return Boolean(STICKER_CATALOG[id]);
    });
    const hasSerial = Boolean(tape.serial);
    const hasPreRelease = hasPreReleaseTag(tape);
    const hasSubBadger = hasSubBadgerPromo(tape);
    const decorativeCount = validStickers.length;
    const stickerCount = decorativeCount + (hasSerial ? 1 : 0) + (hasPreRelease ? 1 : 0) + (hasSubBadger ? 1 : 0);
    const decorativeMaxRank = validStickers.reduce((best, item) => {
      const id = typeof item === 'string' ? item : item?.id;
      const def = STICKER_CATALOG[id];
      const sr = RARITIES[def?.rarity]?.rank ?? 0;
      return Math.max(best, sr);
    }, 0);
    const stickerMaxRank = Math.max(
      decorativeMaxRank,
      hasSerial ? 5 : 0,
      hasSubBadger ? 2 : 0,
    );

    // Lock orbit drag while keeping short taps responsive to skip
    this.mode = 'revealing';
    this._updateCameraFit();
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;
    this.rotX = startAtCase ? 0.06 : 0.08;
    this.rotY = startAtCase ? -0.2 : -0.22;
    this.targetRotX = 0.08;
    this.targetRotY = -0.22;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = 0.04;
    this.swapProgress = 1;

    const quick = this.reducedMotion || fastMode;
    const heroScale = quick ? 1.04 : 1.08 + Math.min(3, Math.max(0, cassetteRank - 3)) * 0.025;

    // Immediately hide the case so Stage 1 displays ONLY the bare cassette (or preserve hero pose when handing off from Walkout!)
    this.cassette.setRevealPose({
      tapePos: startAtCase ? [0, 0, 0.16] : [0, -1.2, -0.75],
      tapeRot: startAtCase ? [0, 0, 0] : [0.16, 0.7, 0],
      tapeScale: startAtCase ? heroScale : 0.76,
      tapeVisible: true,
      casePos: [0, 0.55, -2.5],
      caseRot: [0, 0, 0],
      caseScale: 0.85,
      caseVisible: false,
      lidAngle: -Math.PI * 0.8,
    });
    const cassetteDurs = [0.56, 0.68, 0.82, 0.96, 1.14, 1.28, 1.44];
    const caseApproachDurs = [0.28, 0.36, 0.46, 0.54, 0.72, 0.84];
    const caseCloseDurs = [0.16, 0.18, 0.21, 0.24, 0.34, 0.38];
    const caseImpactDurs = [0.22, 0.28, 0.34, 0.40, 0.62, 0.72];

    const cassetteDur = quick ? 0.22 : cassetteDurs[cassetteRank];
    const tapeEnterDur = cassetteDur * 0.52;
    const caseApproachDur = quick ? 0.15 : caseApproachDurs[caseRank];
    const caseCloseDur = quick ? 0.11 : caseCloseDurs[caseRank];
    const caseImpactDur = quick ? 0.12 : caseImpactDurs[caseRank];

    const cassetteInfo = {
      rarity: rMeta.id,
      name: rMeta.name,
      rank: cassetteRank,
      glowHex: rMeta.glowHex,
    };
    const caseInfo = {
      holo: holoId,
      label: cMeta.label,
      caseLabel: cMeta.caseLabel,
      rank: caseRank,
      glowHex: cMeta.glowHex,
    };

    const runStageAnim = (phaseMode, initialElapsed = 0) =>
      new Promise((resolve) => {
        this._revealAnim = {
          elapsed: initialElapsed,
          phaseMode,
          quick,
          reduced: this.reducedMotion,
          cassetteInfo,
          caseInfo,
          cassetteDur,
          tapeEnterDur,
          caseApproachDur,
          caseCloseDur,
          caseImpactDur,
          flags: {
            cassetteStarted: phaseMode === 'case_only',
            cassetteBursted: phaseMode === 'case_only',
            caseApproached: false,
            caseClosed: false,
          },
          callbacks: { onCassetteStage, onCaseApproach, onCaseClose },
          resolve,
        };
      });

    const abortGuided = () => {
      this._clearCaseParade();
      this.cassette?.setGhostStickerSlotsVisible(false);
      this.cassette?.finishRevealPose();
      this.cassette?.finishStickerSlap();
      this.cassette?.setSpinSpeed(0.35);
      this.mode = 'inspect';
      this._updateCameraFit();
      this.targetRotX = 0.08;
      this.targetRotY = -0.24;
      this.targetZoom = 1.0;
      this.targetStageOffsetY = 0.06;
    };

    const waitGuidedStop = async (stopId) => {
      if (!guided?.waitForAdvance) return 'advance';
      guided.onStopEnter?.(stopId);
      const outcome = await guided.waitForAdvance(stopId);
      if (this._revealToken !== token) return 'cancelled';
      if (outcome === 'skip') {
        abortGuided();
        return 'skip';
      }
      return 'advance';
    };

    if (guided) {
      // --- GUIDED REVEAL (Tutorial Pack #1, Tape 1: Stops A -> B -> C -> D -> E) ---
      // 1. Bare cassette enters, case hidden
      const s1 = await runStageAnim('cassette_only', 0);
      if (this._revealToken !== token || s1?.cancelled) return;
      if (s1?.skipped) {
        abortGuided();
        return;
      }

      // STOP A: bare cassette posed, case still hidden
      this.targetStageOffsetY = 0.34;
      this.targetZoom = 0.94;
      if ((await waitGuidedStop('A')) !== 'advance') return;

      // STOP B: 3D Case Parade (5 empty cases orbiting close: in front at bottom, behind at top)
      const staticParade = Boolean(this.reducedMotion || fastMode || guided.staticMode);
      this.cassette?.setRevealPose({
        tapePos: [0, staticParade ? 0.54 : 0.24, 0],
        tapeRot: [0.06, -0.18, 0],
        tapeScale: staticParade ? 0.78 : 0.84,
        tapeVisible: true,
        caseVisible: false,
        lidAngle: -Math.PI * 0.8,
      });
      this.targetStageOffsetY = staticParade ? 0.14 : 0.12;
      this.targetZoom = 1.02;
      this._startCaseParade(staticParade);
      if ((await waitGuidedStop('B')) !== 'advance') return;

      // Parade decelerates & exits before the real Standard case arrives
      await this._exitCaseParade();
      if (this._revealToken !== token) return;

      // 2. Real case approaches & snaps shut (caseApproach + caseClose)
      this.targetStageOffsetY = 0.28;
      this.targetZoom = 0.96;
      const s2 = await runStageAnim('case_only', cassetteDur);
      if (this._revealToken !== token || s2?.cancelled) return;
      if (s2?.skipped) {
        abortGuided();
        return;
      }
      this.cassette?.finishRevealPose();

      // STOP C: real Standard case closed
      if ((await waitGuidedStop('C')) !== 'advance') return;

      // 3. Stickers slap onto the freshly closed case
      onStickerStage?.({
        count: stickerCount,
        decorativeCount,
        maxRank: stickerMaxRank,
        hasSerial,
        serial: hasSerial ? tape.serial : null,
      });

      if (stickerCount > 0) {
        this.mode = 'revealing';
        const prevReduced = this.reducedMotion;
        if (fastMode) this.reducedMotion = true;
        try {
          await this.playStickerSlapAnimation({
            onStickerEnter,
            onStickerSlap,
          });
        } finally {
          this.reducedMotion = prevReduced;
        }
        if (this._revealToken !== token) return;
      } else {
        this.cassette?.finishStickerSlap();
      }

      // STOP D: First Tape slapped + 2 dashed empty sticker slots on free lid safe zones
      this.cassette?.setGhostStickerSlotsVisible(true);
      this.targetStageOffsetY = 0.3;
      this.targetZoom = 0.96;
      if ((await waitGuidedStop('D')) !== 'advance') return;

      // Hide ghost slots after Pause D, pull case back & up so the Pause E sticker frieze never obscures it
      this.cassette?.setGhostStickerSlotsVisible(false);
      this.targetStageOffsetY = 0.82;
      this.targetZoom = 0.72;
      this.targetRotX = 0.06;
      this.targetRotY = -0.18;

      // STOP E: Sticker frieze underneath the pulled-back case
      if ((await waitGuidedStop('E')) !== 'advance') return;

      // Settle smoothly into normal inspection so the player can OPEN CASE -> PLAY SHORT -> EJECT
      if (this._revealToken === token) {
        this.mode = 'inspect';
        this._updateCameraFit();
        this.targetRotX = 0.08;
        this.targetRotY = -0.24;
        this.targetZoom = 1.0;
        this.targetStageOffsetY = 0.06;
      }
      return;
    }

    const stage12Result = await runStageAnim(
      startAtCase ? 'case_only' : 'full',
      startAtCase ? cassetteDur : 0,
    );

    // If cancelled (e.g. switched to another tape) or skipped, stop cleanly
    if (this._revealToken !== token || stage12Result?.cancelled) return;
    if (stage12Result?.skipped) {
      this.cassette?.finishRevealPose();
      this.cassette?.finishStickerSlap();
      this.mode = 'inspect';
      return;
    }

    if (!this.cassette) {
      this.mode = 'inspect';
      return;
    }

    // Hand off seamlessly to closed-case pose for Stage 3 (Stickers + Limited Edition Serial)
    this.cassette.finishRevealPose();
    onStickerStage?.({
      count: stickerCount,
      decorativeCount,
      maxRank: stickerMaxRank,
      hasSerial,
      serial: hasSerial ? tape.serial : null,
    });

    if (stickerCount > 0) {
      this.mode = 'revealing';
      const prevReduced = this.reducedMotion;
      if (fastMode) this.reducedMotion = true;
      try {
        await this.playStickerSlapAnimation({
          onStickerEnter,
          onStickerSlap,
        });
      } finally {
        this.reducedMotion = prevReduced;
      }
      if (this._revealToken !== token) return;
    } else {
      this.cassette.finishStickerSlap();
    }

    // Hold the final beat (Case finish when 0 stickers, or last Sticker) for ~2s so the player
    // can savor the result & read the bottom callout before inspection controls appear (tap skips instantly!).
    if (finalHold && this._revealToken === token && this.mode === 'revealing') {
      const holdMs = quick
        ? 350
        : stickerCount > 0
          ? 1800 + stickerMaxRank * 140
          : 1850 + caseRank * 140;
      await new Promise((resolve) => {
        const timerId = window.setTimeout(() => {
          if (this._revealHoldCancel === cancel) {
            this._revealHoldCancel = null;
          }
          resolve('done');
        }, holdMs);
        const cancel = (reason) => {
          window.clearTimeout(timerId);
          resolve(reason);
        };
        this._revealHoldCancel = cancel;
      });
    }

    if (this._revealToken === token && this.mode === 'revealing') {
      this.mode = 'inspect';
      this._updateCameraFit();
      this.targetRotX = 0.08;
      this.targetRotY = -0.24;
      this.targetZoom = 1.0;
      this.targetStageOffsetY = 0.06;
    }
  }

  _stepRevealAnim(dt) {
    const anim = this._revealAnim;
    if (!anim || !this.cassette) return;

    anim.elapsed += dt;
    const t = anim.elapsed;
    const {
      quick,
      reduced,
      cassetteInfo,
      caseInfo,
      cassetteDur,
      tapeEnterDur,
      caseApproachDur,
      caseCloseDur,
      caseImpactDur,
      flags,
      callbacks,
    } = anim;

    const rk = cassetteInfo.rank;
    const crk = caseInfo.rank;
    const holoId = caseInfo.holo;

    const tCaseStart = cassetteDur;
    const tLidStart = tCaseStart + caseApproachDur;
    const tLidImpact = tLidStart + caseCloseDur;
    const tEnd = tLidImpact + caseImpactDur;

    // -------------------------------------------------------------------------
    // STAGE 1: BARE CASSETTE REVEAL (Case completely invisible!)
    // -------------------------------------------------------------------------
    if (t < tCaseStart) {
      if (!flags.cassetteStarted) {
        flags.cassetteStarted = true;
        this.raritySpot.color.set(cassetteInfo.glowHex);
        this.raritySpot.intensity = 1.0 + rk * 0.35;
        this.cassette.setSpinSpeed(quick ? 1.2 : 1.6 + rk * 2.5);
        callbacks.onCassetteStage?.(cassetteInfo);
      }

      const heroScale = quick ? 1.04 : 1.08 + Math.min(3, Math.max(0, rk - 3)) * 0.025;
      const heroZ = 0.16;

      if (t < tapeEnterDur) {
        const u = THREE.MathUtils.clamp(t / Math.max(0.01, tapeEnterDur), 0, 1);
        const ease = 1 - Math.pow(1 - u, 3);
        const bounce = Math.sin(u * Math.PI) * (quick ? 0.02 : 0.045 + rk * 0.012);

        const startY = reduced ? -0.35 : -1.1 - rk * 0.14;
        const startZ = reduced ? -0.25 : -0.75 - rk * 0.12;
        const startSpinY = reduced
          ? 0.25
          : rk === 0
            ? 0.52
            : rk === 1
              ? 0.95
              : rk === 2
                ? Math.PI
                : rk === 5
                  ? Math.PI * 3
                  : Math.PI * 2;
        const tiltX = reduced ? 0 : Math.sin(u * Math.PI) * (rk >= 3 ? -0.26 : 0.16);
        const tiltZ = reduced ? 0 : (1 - ease) * (rk % 2 === 0 ? -0.14 : 0.14);

        this.cassette.setRevealPose({
          tapePos: [
            0,
            THREE.MathUtils.lerp(startY, 0, ease) + bounce * 0.45,
            THREE.MathUtils.lerp(startZ, heroZ, ease),
          ],
          tapeRot: [tiltX, startSpinY * (1 - ease), tiltZ],
          tapeScale: THREE.MathUtils.lerp(reduced ? 0.92 : 0.72, heroScale, ease) + bounce * 0.5,
          tapeVisible: true,
          caseVisible: false,
          lidAngle: -Math.PI * 0.8,
        });

        const burstThreshold = rk >= 2 ? 0.58 : 0.36;
        if (!flags.cassetteBursted && u >= burstThreshold) {
          flags.cassetteBursted = true;
          this.raritySpot.color.set(cassetteInfo.glowHex);
          this.raritySpot.intensity = 1.25 + rk * 0.55;
          if (!reduced && rk >= 1) {
            this.cassette.spawnStageHalo(cassetteInfo.glowHex, {
              ringCount: rk >= 5 ? 3 : rk >= 3 ? 2 : 1,
              maxRadius: 2.0 + rk * 0.3,
              rainbow: rk >= 6,
              zOffset: -0.2,
              colors: rk === 6 ? ['#FFF8DF', '#FFD43B', '#FFFFFF'] : rk === 5 ? ['#FF2E5B', '#FFD43B', '#FF6B9D'] : null,
            });
            const sparkCounts = [0, 24, 52, 84, 125, 160, 195];
            this._spawnParticles(cassetteInfo.glowHex, sparkCounts[rk]);
          }
          if (!reduced && rk >= 4) {
            this.rotX += 0.04 + (rk - 4) * 0.025;
            this.zoomScale = Math.min(1.12, this.zoomScale + 0.03 + (rk - 4) * 0.015);
          }
        }
      } else {
        // Showcase hold: bare cassette gleams in studio light so player reads shell rarity cleanly
        const uHold = THREE.MathUtils.clamp((t - tapeEnterDur) / Math.max(0.01, cassetteDur - tapeEnterDur), 0, 1);
        const swayAmp = reduced ? 0 : 0.08 + rk * 0.038;
        const rockY = Math.sin(uHold * Math.PI * 2) * swayAmp;
        const rockX = Math.sin(uHold * Math.PI) * (reduced ? 0 : -0.05 - rk * 0.012);
        const bobY = Math.sin(uHold * Math.PI) * (reduced ? 0 : 0.05 + rk * 0.012);

        this.cassette.setSpinSpeed(THREE.MathUtils.lerp(quick ? 1.0 : 1.6 + rk * 2.4, 0.45, uHold));
        this.cassette.setRevealPose({
          tapePos: [0, bobY, heroZ],
          tapeRot: [rockX, rockY, 0],
          tapeScale: heroScale,
          tapeVisible: true,
          caseVisible: false,
          lidAngle: -Math.PI * 0.8,
        });
        this.targetRotX = 0.06;
        this.targetRotY = -0.2 + Math.sin(uHold * Math.PI) * (reduced ? 0 : 0.14 + rk * 0.03);
        this.raritySpot.intensity = THREE.MathUtils.lerp(1.25 + rk * 0.55, 1.15 + rk * 0.2, uHold);
      }
      return;
    }

    if (anim.phaseMode === 'cassette_only') {
      const done = anim.resolve;
      this._revealAnim = null;
      done?.({ cancelled: false, skipped: false });
      return;
    }

    // -------------------------------------------------------------------------
    // STAGE 2a: COLLECTOR JEWEL CASE ARRIVES BEHIND CASSETTE (LID WIDE OPEN)
    // -------------------------------------------------------------------------
    if (t < tLidStart) {
      if (!flags.caseApproached) {
        flags.caseApproached = true;
        this.cassette.setSpinSpeed(0.35);
        this.raritySpot.color.set(caseInfo.glowHex);
        this.raritySpot.intensity = 1.3 + crk * 0.35;
        callbacks.onCaseApproach?.(caseInfo);
      }

      const u = THREE.MathUtils.clamp((t - tCaseStart) / Math.max(0.01, caseApproachDur), 0, 1);
      const ease = 1 - Math.pow(1 - u, 3);
      const heroScale = quick ? 1.04 : 1.08 + Math.min(3, Math.max(0, rk - 3)) * 0.025;

      // Bare cassette eases snugly back into tray pocket
      const tapeY = THREE.MathUtils.lerp(0, -0.02, ease);
      const tapeZ = THREE.MathUtils.lerp(0.16, -0.015, ease);
      const tapeScale = THREE.MathUtils.lerp(heroScale, 1.0, ease);

      // Open jewel case glides forward from behind/above to cradle the cassette
      let caseX = 0;
      let caseY = THREE.MathUtils.lerp(reduced ? 0.18 : 0.52 + crk * 0.08, 0, ease);
      let caseZ = THREE.MathUtils.lerp(reduced ? -0.9 : -2.35 - crk * 0.18, 0, ease);
      let caseRotX = THREE.MathUtils.lerp(reduced ? 0 : -0.24 - crk * 0.04, 0, ease);
      let caseRotY = THREE.MathUtils.lerp(reduced ? 0 : (crk >= 2 ? 0.42 : 0.14), 0, ease);
      let caseRotZ = 0;
      const caseScale = THREE.MathUtils.lerp(reduced ? 0.92 : 0.84, 1.0, ease);

      // Glitch 1-of-1 case: crisp cyber phase-shift micro-jitters on arrival!
      if (!reduced && holoId === 'glitch' && u < 0.88) {
        const tick = Math.floor(t * 28);
        const jitterAmp = (1 - u) * 0.18;
        caseX += ((tick * 37) % 3 - 1) * jitterAmp;
        caseY += ((tick * 19) % 3 - 1) * jitterAmp * 0.45;
        caseRotZ = ((tick * 23) % 3 - 1) * jitterAmp * 0.45;
      }

      // Sweep camera slightly on Rare+ finishes so the open case reflects studio softboxes
      if (!reduced && crk >= 2) {
        this.targetRotY = -0.22 + Math.sin(u * Math.PI) * (0.28 + crk * 0.04);
        this.targetRotX = 0.08 + Math.sin(u * Math.PI) * 0.08;
      } else {
        this.targetRotX = 0.08;
        this.targetRotY = -0.18;
      }

      this.cassette.setRevealPose({
        tapePos: [0, tapeY, tapeZ],
        tapeRot: [0, 0, 0],
        tapeScale,
        tapeVisible: true,
        casePos: [caseX, caseY, caseZ],
        caseRot: [caseRotX, caseRotY, caseRotZ],
        caseScale,
        caseVisible: true,
        lidAngle: -Math.PI * 0.8,
      });
      return;
    }

    // -------------------------------------------------------------------------
    // STAGE 2b: HINGED LID ACCELERATES & SLAMS SHUT OVER THE CASSETTE!
    // -------------------------------------------------------------------------
    if (t < tLidImpact) {
      const u = THREE.MathUtils.clamp((t - tLidStart) / Math.max(0.01, caseCloseDur), 0, 1);
      // Gold 24K & Glitch get a dramatic anticipation hover beat before slamming shut!
      let slamCurve;
      if (!quick && crk >= 4) {
        slamCurve = u < 0.30 ? (u / 0.30) * 0.05 : 0.05 + Math.pow((u - 0.30) / 0.70, 2.7) * 0.95;
        this.raritySpot.intensity = THREE.MathUtils.lerp(1.3 + crk * 0.35, 2.4 + crk * 0.55, u);
      } else {
        slamCurve = Math.pow(u, 2.2);
      }

      const lidAngle = THREE.MathUtils.lerp(-Math.PI * 0.8, 0, slamCurve);
      this.targetRotX = 0.08;
      this.targetRotY = -0.18;
      this.targetZoom = 1.0 + slamCurve * (crk >= 5 ? 0.085 : crk >= 4 ? 0.068 : 0.018);

      this.cassette.setRevealPose({
        tapePos: [0, -0.02, -0.015],
        tapeRot: [0, 0, 0],
        tapeScale: 1.0,
        tapeVisible: true,
        casePos: [0, 0, 0],
        caseRot: [0, 0, 0],
        caseScale: 1.0,
        caseVisible: true,
        lidAngle,
      });
      return;
    }

    // -------------------------------------------------------------------------
    // STAGE 2c: CASE SNAP-SHUT IMPACT! (Recoil, Shockwaves, Sparks & Settle)
    // -------------------------------------------------------------------------
    if (!flags.caseClosed) {
      flags.caseClosed = true;

      if (!reduced) {
        // Physical impact recoil scaled to case rarity (Standard = crisp click, Gold/Glitch = heavy vault slam!)
        const heavyBoost = crk >= 4 ? 1.32 : 1.0;
        this.rotX += (0.045 + crk * 0.036) * heavyBoost;
        this.rotY -= (0.025 + crk * 0.02) * heavyBoost;
        this.zoomScale = Math.max(0.87, this.zoomScale - (0.016 + crk * 0.016) * heavyBoost);
      }

      this.raritySpot.color.set(caseInfo.glowHex);
      this.raritySpot.intensity = crk >= 5 ? 6.4 : crk >= 4 ? 5.4 : 1.5 + crk * 0.68;

      if (!reduced) {
        const isRainbowCase = holoId === 'prisma' || holoId === 'glitch';
        const haloColors =
          holoId === 'glitch'
            ? ['#00F5D4', '#FF006E', '#FFFFFF', '#FFD43B']
            : holoId === 'halloween'
              ? ['#FF7B1C', '#9352FF', '#FFD43B']
              : holoId === 'winter'
                ? ['#9CE8FF', '#FFFFFF', '#5CC8FF']
                : holoId === 'gold'
                  ? ['#FFD43B', '#FFF5C0', '#E8A820']
                  : null;

        this.cassette.spawnStageHalo(caseInfo.glowHex, {
          ringCount: crk >= 5 ? 4 : crk >= 4 ? 3 : crk >= 2 ? 2 : 1,
          maxRadius: 1.85 + crk * 0.44,
          rainbow: isRainbowCase && !haloColors,
          zOffset: 0.28,
          colors: haloColors,
        });

        if (crk >= 1) {
          this.cassette.spawnLidShockwave(0, this.cassette._lidCenterY, caseInfo.glowHex, {
            ringCount: crk >= 5 ? 4 : crk >= 4 ? 3 : crk >= 3 ? 2 : 1,
            maxRadius: 0.9 + crk * 0.34,
            rainbow: isRainbowCase,
          });
        }

        const caseSparks = [16, 44, 80, 120, 210, 260];
        this._spawnParticles(caseInfo.glowHex, caseSparks[crk]);
      }

      callbacks.onCaseClose?.(caseInfo);
    }

    const uSettle = THREE.MathUtils.clamp((t - tLidImpact) / Math.max(0.01, caseImpactDur), 0, 1);
    const bounceScale = reduced ? 1 : 1 + Math.sin(Math.min(1, uSettle * 2.6) * Math.PI) * (0.018 + crk * 0.011);
    this.targetZoom = 1.0;
    this.targetRotX = 0.08;
    this.targetRotY = -0.22;
    const peakSpot = crk >= 5 ? 6.4 : crk >= 4 ? 5.4 : 1.5 + crk * 0.68;
    this.raritySpot.intensity = THREE.MathUtils.lerp(peakSpot, 1.15 + crk * 0.16, uSettle);

    this.cassette.setRevealPose({
      tapePos: [0, -0.02, -0.015],
      tapeRot: [0, 0, 0],
      tapeScale: 1.0,
      tapeVisible: true,
      casePos: [0, 0, 0],
      caseRot: [0, 0, 0],
      caseScale: bounceScale,
      caseVisible: true,
      lidAngle: 0,
    });

    if (t >= tEnd) {
      const done = anim.resolve;
      this._revealAnim = null;
      done?.({ cancelled: false, skipped: false });
    }
  }

  /**
   * Plays the 3D Sticker Slap-On Drop Animation:
   * Each decorative sticker on the case flies in (Common -> Mythic ascending order),
   * bends like real peeled vinyl, pauses/spins in foreground for Rare/Epic/Legendary/Mythic,
   * and SLAPS onto the jewel-case lid with rarity-scaled recoil, lid shockwave rings, and sparks!
   */
  playStickerSlapAnimation({
    onStickerEnter = null,
    onStickerSlap = null,
  } = {}) {
    if (!this.cassette) return Promise.resolve();
    this._cancelSlapAnim();

    const items = this.cassette.prepareStickerSlap();
    if (items.length === 0) {
      this.cassette.finishStickerSlap();
      return Promise.resolve();
    }

    // Frame the closed jewel case cleanly facing the viewer
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;
    this.rotY = normalizeAngle(this.rotY);
    this.rotX = normalizeAngle(this.rotX);
    this.targetRotX = 0.06;
    this.targetRotY = -0.14;
    this.targetZoom = 1.04;
    if (this.mode !== 'revealing') {
      this.targetStageOffsetY = 0.24;
    }
    this.cassette.setLidTarget(0);
    this.cassette.setExtractTarget(0);
    this.cassette.setCaseRetreatTarget(0);

    const reduced = this.reducedMotion;

    // Build per-sticker rarity-scaled schedule (Common -> Mythic)
    let cursor = reduced ? 0.04 : 0.16;
    const tracks = items.map((item, idx) => {
      const rank = item.rank ?? 0;
      const approachDur = reduced ? 0.08 : 0.22 + rank * 0.024;
      const hoverDur = reduced ? 0.02 : rank <= 0 ? 0.0 : rank === 1 ? 0.05 : rank === 2 ? 0.16 : rank === 3 ? 0.34 : rank === 4 ? 0.50 : 0.66;
      const slamDur = reduced ? 0.08 : 0.13 + rank * 0.008;
      const settleDur = reduced ? 0.10 : 0.18 + rank * (rank >= 4 ? 0.055 : 0.028);
      const start = cursor;
      const tHover = start + approachDur;
      const tSlam = tHover + hoverDur;
      const tImpact = tSlam + slamDur;
      const tDone = tImpact + settleDur;
      // Overlap slightly for crisp rhythm when multiple stickers drop
      cursor = tImpact + (reduced ? 0.06 : 0.22);

      const side = idx % 2 === 0 ? -1 : 1;
      const hoverZ = item.targetZ + (rank >= 5 ? 2.05 : rank >= 4 ? 1.88 : rank >= 3 ? 1.72 : rank >= 2 ? 1.56 : 1.38);
      return {
        idx,
        item,
        rank,
        side,
        start,
        tHover,
        tSlam,
        tImpact,
        tDone,
        hoverZ,
        entered: false,
        slapped: false,
      };
    });

    const totalEnd = tracks[tracks.length - 1].tDone + (reduced ? 0.06 : 0.18);

    return new Promise((resolve) => {
      this._slapAnim = {
        elapsed: 0,
        reduced,
        tracks,
        totalEnd,
        callbacks: { onStickerEnter, onStickerSlap },
        resolve,
      };
    });
  }

  _stepSlapAnim(dt) {
    const anim = this._slapAnim;
    if (!anim || !this.cassette) return;

    anim.elapsed += dt;
    const t = anim.elapsed;

    for (const tr of anim.tracks) {
      const { idx, item, rank, side, start, tHover, tSlam, tImpact, tDone, hoverZ } = tr;
      if (t < start) continue;

      if (!tr.entered) {
        tr.entered = true;
        anim.callbacks.onStickerEnter?.(item);
      }

      if (anim.reduced) {
        const u = THREE.MathUtils.clamp((t - start) / Math.max(0.01, tImpact - start), 0, 1);
        const ease = 1 - Math.pow(1 - u, 3);
        this.cassette.updateSlapItem(idx, {
          x: item.targetX,
          y: item.targetY,
          z: item.targetZ + (1 - ease) * 0.45,
          rotZ: item.targetRotZ,
          scale: 1 + (1 - ease) * 0.18,
          bend: 0,
          opacity: ease,
          flash: u >= 1 ? Math.max(0, 1 - (t - tImpact) / 0.14) * 0.4 : 0,
          visible: true,
        });
        if (!tr.slapped && t >= tImpact) {
          tr.slapped = true;
          this.raritySpot.color.set(item.glowHex);
          this.raritySpot.intensity = 1.4 + rank * 0.35;
          anim.callbacks.onStickerSlap?.(item);
        }
        continue;
      }

      // Compute foreground showcase anchor (Rare+ centers briefly so player admires the sticker!)
      const centerMix = rank >= 3 ? 0.85 : rank >= 2 ? 0.48 : 0.16;
      const hoverX = THREE.MathUtils.lerp(item.targetX + side * 0.25, 0, centerMix);
      const hoverY = THREE.MathUtils.lerp(item.targetY + 0.12, this.cassette._lidCenterY + 0.18, centerMix);
      const hoverScale = rank >= 5 ? 1.56 : rank >= 4 ? 1.44 : rank >= 3 ? 1.30 : rank >= 2 ? 1.18 : 1.14;

      if (t < tHover) {
        // Phase 1: Swoop in from off-front-side toward showcase/ready pose
        const u = THREE.MathUtils.clamp((t - start) / Math.max(0.01, tHover - start), 0, 1);
        const ease = 1 - Math.pow(1 - u, 3);
        const startX = hoverX + side * 1.35;
        const startY = hoverY + 0.85;
        const startZ = hoverZ + 1.1;

        this.cassette.updateSlapItem(idx, {
          x: THREE.MathUtils.lerp(startX, hoverX, ease),
          y: THREE.MathUtils.lerp(startY, hoverY, ease),
          z: THREE.MathUtils.lerp(startZ, hoverZ, ease),
          rotX: (1 - ease) * 0.45,
          rotY: (1 - ease) * side * 0.72,
          rotZ: THREE.MathUtils.lerp(item.targetRotZ - side * 0.55, item.targetRotZ + side * 0.12, ease),
          scale: THREE.MathUtils.lerp(hoverScale * 1.22, hoverScale, ease),
          bend: 0.72 * (1 - ease * 0.25),
          opacity: THREE.MathUtils.clamp(u * 2.5, 0, 1),
          flash: rank >= 4 ? 0.45 * ease : 0,
          visible: true,
        });
      } else if (t < tSlam) {
        // Phase 2: Foreground showcase hover & glint spin (Rare / Epic / Legendary / Mythic!)
        const u = THREE.MathUtils.clamp((t - tHover) / Math.max(0.01, tSlam - tHover), 0, 1);
        const spinY = rank >= 5 ? u * Math.PI * 4 : rank >= 4 ? u * Math.PI * 2 : Math.sin(u * Math.PI) * side * 0.42;
        const bobY = Math.sin(u * Math.PI * 2) * (rank >= 4 ? 0.065 : 0.05);
        const glowPulse = rank >= 5 ? 0.98 : rank >= 4 ? 0.82 : rank >= 3 ? 0.52 : 0.22;

        this.cassette.updateSlapItem(idx, {
          x: hoverX,
          y: hoverY + bobY,
          z: hoverZ + Math.sin(u * Math.PI) * (rank >= 4 ? 0.20 : 0.14),
          rotX: Math.sin(u * Math.PI) * -0.14,
          rotY: spinY,
          rotZ: item.targetRotZ + side * 0.12 * (1 - u),
          scale: hoverScale * (1 + Math.sin(u * Math.PI) * (rank >= 4 ? 0.11 : 0.08)),
          bend: 0.52,
          opacity: 1,
          flash: glowPulse * (0.65 + 0.35 * Math.sin(u * Math.PI * 4)),
          visible: true,
        });

        if (rank >= 3) {
          this.raritySpot.color.set(item.glowHex);
          this.raritySpot.intensity = 1.9 + rank * 0.6;
          this.targetZoom = rank >= 5 ? 1.11 : rank >= 4 ? 1.09 : 1.06;
        }
      } else if (t < tImpact) {
        // Phase 3: Accelerating SLAM onto the jewel-case lid with vinyl-peel snap!
        const u = THREE.MathUtils.clamp((t - tSlam) / Math.max(0.01, tImpact - tSlam), 0, 1);
        const accel = u * u * u;
        this.cassette.updateSlapItem(idx, {
          x: THREE.MathUtils.lerp(hoverX, item.targetX, accel),
          y: THREE.MathUtils.lerp(hoverY, item.targetY, accel),
          z: THREE.MathUtils.lerp(hoverZ, item.targetZ, accel),
          rotX: (1 - accel) * 0.18,
          rotY: (1 - accel) * side * 0.24,
          rotZ: item.targetRotZ,
          scale: THREE.MathUtils.lerp(hoverScale, 1.0, accel),
          bend: 0.68 * (1 - accel * 0.55),
          opacity: 1,
          flash: rank >= 2 ? 0.4 + accel * 0.7 : accel * 0.35,
          visible: true,
        });
      } else {
        // Phase 4: IMPACT! Vinyl flattens with crisp bounce + case recoil + shockwaves + sparks!
        if (!tr.slapped) {
          tr.slapped = true;

          // Rarity-scaled physical recoil on the 3D jewel case!
          const rareMult = rank >= 4 ? 1.32 : rank >= 3 ? 1.15 : 1.0;
          const recoilX = (0.045 + rank * 0.044) * rareMult;
          const recoilY = (item.targetX >= 0 ? 1 : -1) * (0.04 + rank * 0.026) * rareMult;
          this.rotX += recoilX;
          this.rotY += recoilY;
          this.zoomScale = Math.max(0.87, this.zoomScale - (0.015 + rank * 0.015) * rareMult);
          this.targetZoom = 1.04;

          // Studio light impact flare
          this.raritySpot.color.set(item.glowHex);
          this.raritySpot.intensity = rank >= 5 ? 6.2 : rank >= 4 ? 5.2 : 1.5 + rank * 0.78;

          // Stage halo behind the case for Epic / Legendary / Mythic stickers!
          if (rank >= 3) {
            const haloColors =
              rank >= 5
                ? ['#00F5D4', '#FFD43B', '#FF006E']
                : rank >= 4
                  ? ['#FFD43B', '#FFF5C0', '#E8A820']
                  : [item.glowHex, '#FFFFFF'];
            this.cassette.spawnStageHalo(item.glowHex, {
              ringCount: rank >= 5 ? 3 : rank >= 4 ? 2 : 1,
              maxRadius: 1.6 + rank * 0.36,
              rainbow: rank >= 5,
              zOffset: 0.24,
              colors: haloColors,
            });
          }

          // Lid shockwave rings (Uncommon -> Mythic quadruple rainbow!)
          if (rank >= 1) {
            this.cassette.spawnLidShockwave(item.targetX, item.targetY, item.glowHex, {
              ringCount: rank >= 5 ? 4 : rank >= 4 ? 3 : rank >= 3 ? 2 : 1,
              maxRadius: 0.52 + rank * 0.26,
              rainbow: rank >= 5,
            });
          }

          // Impact sparkle burst directly from the landed sticker's world coordinates!
          const worldOrigin = this.cassette.getSlapItemWorldPosition(idx);
          const sparkCount = [14, 28, 56, 110, 175, 230][Math.min(5, rank)];
          this._spawnParticlesAt(worldOrigin, item.glowHex, sparkCount);

          anim.callbacks.onStickerSlap?.(item);
        }

        // Fast vinyl peel-press flatten & subtle press bounce (0.18s..0.32s)
        const u = THREE.MathUtils.clamp((t - tImpact) / Math.max(0.01, tDone - tImpact), 0, 1);
        const peelOut = Math.max(0, 1 - u * 3.2);
        const pressBounce = 1 - Math.sin(Math.min(1, u * 2.4) * Math.PI) * 0.065;
        const flashDecay = Math.max(0, 1 - u * 2.2) * (0.45 + rank * 0.22);

        this.cassette.updateSlapItem(idx, {
          x: item.targetX,
          y: item.targetY,
          z: item.targetZ,
          rotX: 0,
          rotY: 0,
          rotZ: item.targetRotZ,
          scale: pressBounce,
          bend: peelOut * 0.34,
          opacity: 1,
          flash: flashDecay,
          visible: true,
        });
      }
    }

    if (t >= anim.totalEnd) {
      const done = anim.resolve;
      this._slapAnim = null;
      this.cassette?.finishStickerSlap();
      this.targetZoom = 1.0;
      this.raritySpot.intensity = 1.15;
      done?.();
    }
  }

  // ===========================================================================
  // TAPE REPORT 3D ANIMATIONS: RE-RECORD (UPGRADE) & ERASED (LOST MEDIA) (§19.6)
  // ===========================================================================

  /**
   * Plays the RE-RECORD rarity upgrade animation (~3s, +1s per extra level gained):
   *  1. Cassette in its case at its previous rarity color (REC click)
   *  2. VHS tracking scanlines + left-to-right recording-head color fill per level gained + reel spin + reveal FX
   *  3. UPGRADED — was X mechanical stamp slaps onto the outer jewel case (with sticker-slap gesture)
   *  4. Settles in inspect pose holding final banner `{OLD} → {NEW}`.
   * Short version (fastMode / reducedMotion): smooth cross-fade to new rarity + stamp fade without gesture.
   */
  playReRecordAnimation({
    tape,
    fromRarity,
    toRarity,
    earlyFrom = null,
    fastMode = false,
    reducedMotion = false,
    onStageChange = null,
    onRecClick = null,
    onPassStart = null,
    onPassReveal = null,
    onStampSlap = null,
  } = {}) {
    const orderedIds = RARITY_LIST.map((r) => r.id);
    const fromId = RARITIES[fromRarity] ? fromRarity : 'common';
    const toId = RARITIES[toRarity] ? toRarity : 'rare';
    const fromIdx = Math.max(0, orderedIds.indexOf(fromId));
    const toIdx = Math.max(fromIdx + 1, orderedIds.indexOf(toId));
    const resolvedToId = orderedIds[Math.min(orderedIds.length - 1, toIdx)];
    const fromMeta = RARITIES[fromId] || RARITIES.common;
    const toMeta = RARITIES[resolvedToId] || RARITIES.rare;
    const stampFrom = earlyFrom || tape?.earlyFrom || fromMeta.code;

    // Build step-by-step rarity passes (e.g. common->uncommon, uncommon->rare)
    const passes = [];
    for (let i = fromIdx; i < Math.min(orderedIds.length - 1, toIdx); i++) {
      passes.push({
        fromId: orderedIds[i],
        toId: orderedIds[i + 1],
        fromMeta: RARITIES[orderedIds[i]],
        toMeta: RARITIES[orderedIds[i + 1]],
        started: false,
        revealed: false,
      });
    }
    if (passes.length === 0) {
      passes.push({
        fromId,
        toId: resolvedToId,
        fromMeta,
        toMeta,
        started: false,
        revealed: false,
      });
    }

    const shortMode = Boolean(fastMode || reducedMotion || this.reducedMotion);
    const baseTape = {
      ...(tape || {}),
      rarity: fromId,
      lost: false,
      earlyFrom: stampFrom,
    };

    // Mount fresh closed cassette at starting rarity, hiding the UPGRADED stamp until Step 3
    this._clearStage();
    this.mode = 'tape_report';
    this.cassette = new Cassette3D(baseTape, { skipUpgraded: true });
    this.stageRoot.add(this.cassette.root);

    this.swapProgress = 1;
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;
    this.rotX = 0.08;
    this.rotY = -0.22;
    this.targetRotX = 0.08;
    this.targetRotY = -0.22;
    this.zoomScale = 1.0;
    this.targetZoom = 1.02;
    this.stageOffsetY = 0.24;
    this.targetStageOffsetY = 0.24;
    this.raritySpot.color.set(fromMeta.glowHex);
    this.raritySpot.intensity = 1.15;
    this.resize();

    const step1Dur = shortMode ? 0.0 : 0.65;
    const passDur = shortMode ? 0.36 : passes.length === 1 ? 1.35 : 1.0;
    const totalPassesDur = shortMode ? 0.36 : passes.length * passDur;
    const stampDur = shortMode ? 0.22 : 0.96;

    return new Promise((resolve) => {
      this._tapeReportAnim = {
        type: 'rerecord',
        elapsed: 0,
        shortMode,
        fromRarity: fromId,
        toRarity: resolvedToId,
        fromMeta,
        toMeta,
        stampFrom,
        passes,
        step1Dur,
        passDur,
        tPassesStart: step1Dur,
        tStampStart: step1Dur + totalPassesDur,
        tEnd: step1Dur + totalPassesDur + stampDur,
        flags: {
          step1Fired: false,
          shortFadeInit: false,
          stampInit: false,
          stampSlapped: false,
        },
        callbacks: { onStageChange, onRecClick, onPassStart, onPassReveal, onStampSlap },
        resolve,
      };
    });
  }

  /**
   * Plays the ERASED Lost Media animation (~4.7s):
   *  1. Cassette starts front-facing, ejects & flips to its back face: the embedded 9:16 screen turns
   *     to static snow -> blue NO SIGNAL (`SIGNAL LOST`)
   *  2. Cassette flips back to front: reels screech stop, tape demagnetizes brown -> grey, 3D rubber
   *     eraser wipes title to blank lines, then cassette re-seats into the closing case (`ERASING…`)
   *  3. Diagonal red dated ERASED stamp slams onto the closed case (`+ STAMP · ERASED`)
   *  4. Holds final banner `ERASED · {N} COPIES LEFT` in inspect pose.
   * Short version (fastMode / reducedMotion): smooth cross-fade to erased state + stamp fade without gesture.
   */
  playErasedAnimation({
    tape,
    erasedDate = '',
    copiesLeft = null,
    archiveMode = false,
    fastMode = false,
    reducedMotion = false,
    onStageChange = null,
    onSignalLost = null,
    onScreechStop = null,
    onEraserRub = null,
    onStampSlap = null,
  } = {}) {
    const shortMode = Boolean(fastMode || reducedMotion || this.reducedMotion);
    const resolvedDate = formatErasedDateLabel(erasedDate || tape?.erasedDate, tape?.erasedAt) || (archiveMode ? 'DERNIÈRE SÉANCE' : 'ERASED');
    const finalBanner = archiveMode
      ? `DERNIÈRE SÉANCE · ${resolvedDate}`
      : copiesLeft !== null && copiesLeft !== undefined
        ? `ERASED · ${copiesLeft} COPIES LEFT`
        : 'ERASED';
    const rarityMeta = RARITIES[tape?.rarity] || RARITIES.rare;

    // Start from vibrant full-color pre-erased appearance (no ERASED stamp, no ARCHIVED B&W yet)
    const preTape = {
      ...(tape || {}),
      lost: false,
      filmStatus: 'IN_THEATERS',
      erasedDate: resolvedDate,
      copiesLeft,
    };

    this._clearStage();
    this.mode = 'tape_report';
    this.cassette = new Cassette3D(preTape, { skipErased: true });
    this.cassette.setPosterMonochrome(0);
    this.stageRoot.add(this.cassette.root);

    this.swapProgress = 1;
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;
    this.rotX = 0.06;
    this.rotY = -0.18;
    this.targetRotX = 0.06;
    this.targetRotY = -0.18;
    this.zoomScale = 1.0;
    this.targetZoom = 1.0;
    this.stageOffsetY = 0.22;
    this.targetStageOffsetY = 0.22;
    this.raritySpot.color.set(rarityMeta.glowHex);
    this.raritySpot.intensity = 1.1;
    this.resize();

    return new Promise((resolve) => {
      this._tapeReportAnim = {
        type: 'erased',
        archiveMode: Boolean(archiveMode),
        elapsed: 0,
        shortMode,
        erasedDate: resolvedDate,
        copiesLeft,
        finalBanner,
        rarityMeta,
        tSignalEnd: shortMode ? 0.0 : archiveMode ? 1.15 : 1.95,
        tEraseEnd: shortMode ? 0.36 : archiveMode ? 2.45 : 3.75,
        tEnd: shortMode ? 0.58 : archiveMode ? 3.55 : 4.75,
        flags: {
          signalStarted: false,
          flipToBackStarted: false,
          signalSoundFired: false,
          eraseStarted: false,
          eraserSoundFired: false,
          reseatStarted: false,
          stampInit: false,
          stampSlapped: false,
        },
        callbacks: {
          onStageChange,
          onSignalLost,
          onScreechStop,
          onEraserRub,
          onStampSlap,
        },
        resolve,
      };
    });
  }

  _stepTapeReportAnim(dt) {
    const anim = this._tapeReportAnim;
    if (!anim || !this.cassette) return;

    anim.elapsed += dt;
    const t = anim.elapsed;

    if (anim.type === 'rerecord') {
      this._stepReRecordAnim(anim, t);
    } else if (anim.type === 'erased') {
      this._stepErasedAnim(anim, t);
    }
  }

  _stepReRecordAnim(anim, t) {
    const { flags, callbacks, fromMeta, toMeta, passes } = anim;

    // Short / Reduced-motion version (§19.6): smooth cross-fade + stamp fade without gesture
    if (anim.shortMode) {
      if (!flags.shortFadeInit) {
        flags.shortFadeInit = true;
        this.cassette.prepareMechanicalStampSlap('upgraded', { earlyFrom: anim.stampFrom });
        callbacks.onStageChange?.({ stage: 'rerecord', banner: `${fromMeta.name} → ${toMeta.name}` });
      }
      if (t < anim.tStampStart) {
        const u = THREE.MathUtils.clamp(t / Math.max(0.01, anim.tStampStart), 0, 1);
        const cFrom = new THREE.Color(fromMeta.shellHex);
        const cTo = new THREE.Color(toMeta.shellHex);
        if (this.cassette.cassetteBodyMat) {
          this.cassette.cassetteBodyMat.color.copy(cFrom).lerp(cTo, u);
        }
        this.raritySpot.color.copy(new THREE.Color(fromMeta.glowHex)).lerp(new THREE.Color(toMeta.glowHex), u);
        return;
      }

      if (!flags.stampSlapped) {
        flags.stampSlapped = true;
        this.cassette.tape = { ...this.cassette.tape, rarity: anim.toRarity, earlyFrom: anim.stampFrom };
        this.cassette.applyShellRarity(anim.toRarity);
        callbacks.onPassReveal?.({
          rarity: anim.toRarity,
          name: toMeta.name,
          rank: toMeta.rank,
          glowHex: toMeta.glowHex,
          passIndex: passes.length - 1,
          totalPasses: passes.length,
        });
      }

      const uStamp = THREE.MathUtils.clamp((t - anim.tStampStart) / Math.max(0.01, anim.tEnd - anim.tStampStart), 0, 1);
      const item = this.cassette._mechSlapItem;
      if (item) {
        this.cassette.updateMechanicalStampSlap({
          x: item.targetX,
          y: item.targetY,
          z: item.targetZ,
          rotZ: item.targetRotZ,
          scale: 1,
          bend: 0,
          opacity: uStamp,
          flash: 0,
          visible: true,
        });
      }
      if (t >= anim.tEnd) {
        this._finishReRecordAnim(anim);
      }
      return;
    }

    // --- FULL VERSION ---
    // Step 1: Old rarity hold inside case
    if (t < anim.tPassesStart) {
      if (!flags.step1Fired) {
        flags.step1Fired = true;
        this.cassette.setSpinSpeed(0.4);
        callbacks.onRecClick?.();
        callbacks.onStageChange?.({ stage: 'old', banner: fromMeta.name });
      }
      const u = THREE.MathUtils.clamp(t / Math.max(0.01, anim.tPassesStart), 0, 1);
      this.targetRotY = -0.22 + Math.sin(u * Math.PI) * 0.08;
      this.targetRotX = 0.08;
      return;
    }

    // Step 2: One recording-head color pass per rarity level gained
    if (t < anim.tStampStart) {
      const localT = t - anim.tPassesStart;
      const passIdx = Math.min(passes.length - 1, Math.floor(localT / anim.passDur));
      const pass = passes[passIdx];
      const uPass = THREE.MathUtils.clamp((localT - passIdx * anim.passDur) / anim.passDur, 0, 1);

      if (!pass.started) {
        pass.started = true;
        this.cassette.enableReRecordWipe(pass.fromId, pass.toId);
        this.cassette.setSpinSpeed(12 + (pass.toMeta.rank ?? 1) * 3.2);
        callbacks.onPassStart?.({
          passIndex: passIdx,
          totalPasses: passes.length,
          fromRarity: pass.fromId,
          toRarity: pass.toId,
        });
        callbacks.onStageChange?.({
          stage: 'rerecord',
          banner: `${fromMeta.name} → ${toMeta.name}`,
          passIndex: passIdx,
          totalPasses: passes.length,
          passRarity: pass.toId,
        });
      }

      if (uPass < 0.8) {
        const wipeU = uPass / 0.8;
        const easeWipe = wipeU < 0.5 ? 2 * wipeU * wipeU : 1 - Math.pow(-2 * wipeU + 2, 2) / 2;
        this.cassette.setReRecordWipeState({
          wipe: easeWipe,
          tracking: 1.0 - wipeU * 0.25,
          opacity: 1.0,
        });
        this.raritySpot.color
          .copy(new THREE.Color(pass.fromMeta.glowHex))
          .lerp(new THREE.Color(pass.toMeta.glowHex), easeWipe);
        this.raritySpot.intensity = 1.3 + easeWipe * (0.6 + pass.toMeta.rank * 0.25);
        this.targetRotY = -0.24 + Math.sin(wipeU * Math.PI) * 0.22;
        this.targetRotX = 0.06 - Math.sin(wipeU * Math.PI) * 0.04;
      } else {
        if (!pass.revealed) {
          pass.revealed = true;
          this.cassette.clearReRecordWipe();
          this.cassette.applyShellRarity(pass.toId);
          this.cassette.setSpinSpeed(1.8 + pass.toMeta.rank * 0.5);

          const rk = pass.toMeta.rank ?? 1;
          this.raritySpot.color.set(pass.toMeta.glowHex);
          this.raritySpot.intensity = 1.55 + rk * 0.45;
          this.cassette.spawnStageHalo(pass.toMeta.glowHex, {
            ringCount: rk >= 5 ? 3 : rk >= 3 ? 2 : 1,
            maxRadius: 2.05 + rk * 0.28,
            rainbow: rk >= 6,
            zOffset: 0.24,
          });
          this._spawnParticles(pass.toMeta.glowHex, Math.min(165, 28 + rk * 24));
          this.rotX += 0.03 + rk * 0.01;

          callbacks.onPassReveal?.({
            rarity: pass.toId,
            name: pass.toMeta.name,
            rank: rk,
            glowHex: pass.toMeta.glowHex,
            passIndex: passIdx,
            totalPasses: passes.length,
          });
        }
        const settleU = (uPass - 0.8) / 0.2;
        this.cassette.setSpinSpeed(THREE.MathUtils.lerp(1.8 + pass.toMeta.rank * 0.5, 0.45, settleU));
      }
      return;
    }

    // Step 3: Mechanical UPGRADED — was X stamp slaps onto outer jewel case
    if (!flags.stampInit) {
      flags.stampInit = true;
      // Ensure last pass completed even on large frame delta
      for (const p of passes) {
        if (!p.revealed) {
          p.revealed = true;
          this.cassette.clearReRecordWipe();
          this.cassette.applyShellRarity(p.toId);
        }
      }
      this.cassette.tape = { ...this.cassette.tape, rarity: anim.toRarity, earlyFrom: anim.stampFrom };
      this.cassette.prepareMechanicalStampSlap('upgraded', { earlyFrom: anim.stampFrom });
      this.targetRotX = 0.06;
      this.targetRotY = -0.14;
      this.targetZoom = 1.05;
      callbacks.onStageChange?.({ stage: 'stamp', banner: '+ STAMP · UPGRADED' });
    }

    const stampDur = Math.max(0.01, anim.tEnd - anim.tStampStart);
    const uStamp = THREE.MathUtils.clamp((t - anim.tStampStart) / stampDur, 0, 1);
    const item = this.cassette._mechSlapItem;
    if (item) {
      if (uStamp < 0.38) {
        // Swoop in from foreground right with vinyl curl
        const u = uStamp / 0.38;
        const ease = 1 - Math.pow(1 - u, 3);
        this.cassette.updateMechanicalStampSlap({
          x: THREE.MathUtils.lerp(item.targetX + 1.15, item.targetX + 0.16, ease),
          y: THREE.MathUtils.lerp(item.targetY + 0.72, item.targetY + 0.12, ease),
          z: THREE.MathUtils.lerp(item.targetZ + 2.1, item.targetZ + 1.35, ease),
          rotX: (1 - ease) * 0.36,
          rotY: (1 - ease) * 0.55,
          rotZ: THREE.MathUtils.lerp(item.targetRotZ - 0.38, item.targetRotZ + 0.08, ease),
          scale: THREE.MathUtils.lerp(1.38, 1.16, ease),
          bend: 0.62 * (1 - ease * 0.2),
          opacity: Math.min(1, u * 2.5),
          flash: 0.18,
          visible: true,
        });
      } else if (uStamp < 0.58) {
        // Accelerating slap onto the case glass
        const u = (uStamp - 0.38) / 0.2;
        const accel = u * u * u;
        this.cassette.updateMechanicalStampSlap({
          x: THREE.MathUtils.lerp(item.targetX + 0.16, item.targetX, accel),
          y: THREE.MathUtils.lerp(item.targetY + 0.12, item.targetY, accel),
          z: THREE.MathUtils.lerp(item.targetZ + 1.35, item.targetZ, accel),
          rotX: (1 - accel) * 0.14,
          rotY: (1 - accel) * 0.2,
          rotZ: item.targetRotZ,
          scale: THREE.MathUtils.lerp(1.16, 1.0, accel),
          bend: 0.55 * (1 - accel * 0.6),
          opacity: 1,
          flash: 0.22 + accel * 0.45,
          visible: true,
        });
      } else {
        if (!flags.stampSlapped) {
          flags.stampSlapped = true;
          this.rotX += 0.085;
          this.rotY += 0.065;
          this.zoomScale = Math.max(0.92, this.zoomScale - 0.025);
          this.raritySpot.color.set('#2F8F4E');
          this.raritySpot.intensity = 2.0;
          this.cassette.spawnLidShockwave(item.targetX, item.targetY, '#2F8F4E', {
            ringCount: 2,
            maxRadius: 0.72,
          });
          const worldOrigin = this.cassette.getMechanicalStampWorldPosition();
          this._spawnParticlesAt(worldOrigin, '#3FE08C', 44);
          callbacks.onStampSlap?.('upgraded');
        }
        const uSettle = (uStamp - 0.58) / 0.42;
        const pressBounce = 1 - Math.sin(Math.min(1, uSettle * 2.4) * Math.PI) * 0.06;
        this.cassette.updateMechanicalStampSlap({
          x: item.targetX,
          y: item.targetY,
          z: item.targetZ,
          rotZ: item.targetRotZ,
          scale: pressBounce,
          bend: Math.max(0, 1 - uSettle * 3.5) * 0.28,
          opacity: 1,
          flash: Math.max(0, 1 - uSettle * 2.4) * 0.45,
          visible: true,
        });
      }
    }

    if (t >= anim.tEnd) {
      this._finishReRecordAnim(anim);
    }
  }

  _finishReRecordAnim(anim) {
    const done = anim.resolve;
    this._tapeReportAnim = null;
    if (this.cassette) {
      this.cassette.clearReRecordWipe();
      this.cassette.clearMechanicalStampSlap();
      this.cassette.tape = {
        ...this.cassette.tape,
        rarity: anim.toRarity,
        earlyFrom: anim.stampFrom,
      };
      this.cassette.refreshCaseStickerOverlay({ skipUpgraded: false, skipErased: false });
      this.cassette.setSpinSpeed(0.35);
    }
    this.targetRotX = 0.08;
    this.targetRotY = -0.22;
    this.targetZoom = 1.0;
    this.raritySpot.color.set(anim.toMeta.glowHex);
    this.raritySpot.intensity = 1.2;
    this.mode = 'inspect';
    anim.callbacks.onStageChange?.({
      stage: 'done',
      banner: `${anim.fromMeta.name} → ${anim.toMeta.name}`,
    });
    done?.({ skipped: false, cancelled: false });
  }

  _stepErasedAnim(anim, t) {
    const { flags, callbacks } = anim;

    // Short / Reduced-motion version (§19.6): smooth cross-fade to erased state + stamp fade without gesture
    if (anim.shortMode) {
      if (!flags.eraseStarted) {
        flags.eraseStarted = true;
        this.cassette.setSpinSpeed(0);
        this.cassette.prepareMechanicalStampSlap('erased', { erasedDate: anim.erasedDate });
        callbacks.onStageChange?.({
          stage: 'erasing',
          banner: anim.archiveMode ? 'ARCHIVAGE · SAVE' : 'ERASING…',
        });
      }
      if (t < anim.tEraseEnd) {
        const u = THREE.MathUtils.clamp(t / Math.max(0.01, anim.tEraseEnd), 0, 1);
        this.cassette.setTapeDemagnetized(u);
        if (anim.archiveMode) {
          this.cassette.setPosterMonochrome(u);
        } else {
          this.cassette.setLabelEraseCover(u);
        }
        return;
      }
      if (!flags.stampSlapped) {
        flags.stampSlapped = true;
        this.cassette.setTapeDemagnetized(1);
        if (anim.archiveMode) {
          this.cassette.setPosterMonochrome(1);
        } else {
          this.cassette.setLabelEraseCover(1);
        }
        callbacks.onStampSlap?.('erased');
      }
      const uStamp = THREE.MathUtils.clamp((t - anim.tEraseEnd) / Math.max(0.01, anim.tEnd - anim.tEraseEnd), 0, 1);
      const item = this.cassette._mechSlapItem;
      if (item) {
        this.cassette.updateMechanicalStampSlap({
          x: item.targetX,
          y: item.targetY,
          z: item.targetZ,
          rotZ: item.targetRotZ,
          scale: 1,
          bend: 0,
          opacity: uStamp,
          flash: 0,
          visible: true,
        });
      }
      if (t >= anim.tEnd) {
        this._finishErasedAnim(anim);
      }
      return;
    }

    // --- FULL VERSION (~5.8s) ---
    // Step 1 (0.00 -> 1.95s): SIGNAL LOST — cassette starts front, flips to its embedded 9:16 back screen (snow -> blue NO SIGNAL)
    if (t < anim.tSignalEnd) {
      if (!flags.signalStarted) {
        flags.signalStarted = true;
        this.cassette.setSpinSpeed(1.0);
        callbacks.onStageChange?.({
          stage: 'signal_lost',
          banner: anim.archiveMode ? 'FIN D’EXPLOITATION' : 'SIGNAL LOST',
        });
      }

      // Cinéma `archiveMode`: rembobinage Collector face caméra (pas de retournement « Signal Lost » confus)
      if (anim.archiveMode) {
        if (!flags.flipToBackStarted && t >= 0.16) {
          flags.flipToBackStarted = true;
          this.cassette.setSpinSpeed(-11);
          this.targetRotX = 0.08;
          this.targetRotY = -0.26;
          this.targetZoom = 1.08;
          this.targetStageOffsetY = 0.18;
          this.raritySpot.color.set('#E4B65B');
          this.raritySpot.intensity = 1.35;
        }
        return;
      }

      // Brief front-facing establishing beat (0.00 -> 0.24s), then eject & flip 180° to show the back screen
      if (!flags.flipToBackStarted && t >= 0.24) {
        flags.flipToBackStarted = true;
        this.cassette.setLidTarget(-Math.PI * 0.65);
        this.cassette.setCaseRetreatTarget(1);
        this.cassette.setExtractTarget(0.92);
        this.cassette.setFlipTarget(Math.PI);
        this.targetRotX = 0.02;
        this.targetRotY = 0.06;
        this.targetZoom = 1.08;
        this.targetStageOffsetY = 0.14;
      }

      if (t >= 0.36) {
        if (!flags.signalSoundFired) {
          flags.signalSoundFired = true;
          callbacks.onSignalLost?.();
        }
        const blueWipe = t < 0.96 ? 0 : Math.min(1, (t - 0.96) / 0.28);
        if (blueWipe > 0.2) {
          this.raritySpot.color.set('#2447D8');
          this.raritySpot.intensity = 1.15;
        }
      }
      return;
    }

    // Step 2 (1.95 -> 3.55s): ERASING / COLLECTOR VAULT
    if (t < anim.tEraseEnd) {
      if (!flags.eraseStarted) {
        flags.eraseStarted = true;
        if (anim.archiveMode) {
          this.cassette.setFlipTarget(0);
          this.cassette.setSpinSpeed(-4);
          this.targetStageOffsetY = 0.2;
          this.targetZoom = 1.06;
          this.targetRotX = 0.06;
          this.targetRotY = 0.14;
          this.raritySpot.color.set('#D89B37');
          this.raritySpot.intensity = 1.3;
          callbacks.onStageChange?.({
            stage: 'erasing',
            banner: 'PASSAGE EN ARCHIVE · NOIR & BLANC',
          });
        } else {
          this.cassette.setFlipTarget(Math.PI);
          this.cassette.setSpinSpeed(0);
          this.cassette.enableEraserProp();
          this.targetStageOffsetY = 0.18;
          this.targetZoom = 1.08;
          this.targetRotX = 0.04;
          this.targetRotY = -0.12;
          this.raritySpot.color.set(anim.rarityMeta.glowHex);
          this.raritySpot.intensity = 1.05;
          // Tiny brake shudder on screech stop
          this.rotY += 0.055;
          callbacks.onScreechStop?.();
          callbacks.onStageChange?.({
            stage: 'erasing',
            banner: 'ERASING…',
          });
        }
      }

      const dur = anim.tEraseEnd - anim.tSignalEnd;
      const u = THREE.MathUtils.clamp((t - anim.tSignalEnd) / dur, 0, 1);
      if (!anim.archiveMode && !flags.eraserSoundFired && u >= 0.18) {
        flags.eraserSoundFired = true;
        callbacks.onEraserRub?.();
      }
      const cover = THREE.MathUtils.clamp((u - 0.16) / 0.62, 0, 1);
      this.cassette.setTapeDemagnetized(THREE.MathUtils.clamp((u - 0.08) / 0.52, 0, 1));
      if (anim.archiveMode) {
        const mono = THREE.MathUtils.clamp((u - 0.04) / 0.72, 0, 1);
        this.cassette.setPosterMonochrome(mono);
        this.raritySpot.color.set(mono > 0.55 ? '#D6DCE8' : '#E4B65B');
      } else {
        this.cassette.setLabelEraseCover(cover);
        this.cassette.setEraserState({ cover, time: t, visible: u >= 0.14 && u < 0.8 });
      }

      // Smoothly re-seat the bare cassette back into the closing jewel case before the stamp hits
      if (u >= 0.8 && !flags.reseatStarted) {
        flags.reseatStarted = true;
        this.cassette.clearEraserProp();
        this.cassette.setTapeDemagnetized(1);
        if (anim.archiveMode) {
          this.cassette.setPosterMonochrome(1);
        } else {
          this.cassette.setLabelEraseCover(1);
        }
        this.cassette.setExtractTarget(0);
        this.cassette.setCaseRetreatTarget(0);
        this.cassette.setLidTarget(0);
        this.targetRotX = 0.06;
        this.targetRotY = -0.16;
        this.targetZoom = 1.03;
        this.targetStageOffsetY = 0.22;
      }
      return;
    }

    // Step 3 (3.75 -> 4.75s): + STAMP · ERASED — red diagonal dated ERASED stamp slams onto closed case
    if (!flags.stampInit) {
      flags.stampInit = true;
      this.cassette.clearEraserProp();
      this.cassette.setTapeDemagnetized(1);
      if (anim.archiveMode) {
        this.cassette.setPosterMonochrome(1);
      } else {
        this.cassette.setLabelEraseCover(1);
      }
      this.cassette.setFlipTarget(0);
      this.cassette.setExtractImmediate(0);
      this.cassette.setCaseRetreatImmediate(0);
      this.cassette.setLidImmediate(0);
      this.cassette.prepareMechanicalStampSlap('erased', { erasedDate: anim.erasedDate });
      this.targetRotX = 0.06;
      this.targetRotY = -0.16;
      this.targetZoom = 1.04;
      this.targetStageOffsetY = 0.24;
      callbacks.onStageChange?.({
        stage: 'stamp',
        banner: anim.archiveMode ? '+ STICKER · DERNIÈRE SÉANCE' : '+ STAMP · ERASED',
      });
    }

    const stampDur = Math.max(0.01, anim.tEnd - anim.tEraseEnd);
    const uStamp = THREE.MathUtils.clamp((t - anim.tEraseEnd) / stampDur, 0, 1);
    const item = this.cassette._mechSlapItem;
    if (item) {
      if (uStamp < 0.34) {
        const u = uStamp / 0.34;
        const ease = 1 - Math.pow(1 - u, 3);
        this.cassette.updateMechanicalStampSlap({
          x: item.targetX,
          y: item.targetY + (1 - ease) * 0.45,
          z: THREE.MathUtils.lerp(item.targetZ + 2.4, item.targetZ + 1.3, ease),
          rotX: (1 - ease) * -0.18,
          rotY: 0,
          rotZ: item.targetRotZ + (1 - ease) * 0.14,
          scale: THREE.MathUtils.lerp(1.42, 1.18, ease),
          bend: 0,
          opacity: Math.min(1, u * 3),
          flash: 0.15,
          visible: true,
        });
      } else if (uStamp < 0.54) {
        // Hard perpendicular rubber-stamp slam!
        const u = (uStamp - 0.34) / 0.2;
        const accel = u * u * u;
        this.cassette.updateMechanicalStampSlap({
          x: item.targetX,
          y: item.targetY,
          z: THREE.MathUtils.lerp(item.targetZ + 1.3, item.targetZ, accel),
          rotX: 0,
          rotY: 0,
          rotZ: item.targetRotZ,
          scale: THREE.MathUtils.lerp(1.18, 1.0, accel),
          bend: 0,
          opacity: 1,
          flash: 0.2 + accel * 0.65,
          visible: true,
        });
      } else {
        if (!flags.stampSlapped) {
          flags.stampSlapped = true;
          this.rotX += 0.11;
          this.rotY -= 0.04;
          this.zoomScale = Math.max(0.9, this.zoomScale - 0.035);
          this.raritySpot.color.set('#D62828');
          this.raritySpot.intensity = 2.2;
          this.cassette.spawnLidShockwave(item.targetX, item.targetY, '#D62828', {
            ringCount: 2,
            maxRadius: 0.92,
          });
          const worldOrigin = this.cassette.getMechanicalStampWorldPosition();
          this._spawnParticlesAt(worldOrigin, '#FF5A52', 42);
          callbacks.onStampSlap?.('erased');
        }
        const uSettle = (uStamp - 0.54) / 0.46;
        const pressBounce = 1 - Math.sin(Math.min(1, uSettle * 2.5) * Math.PI) * 0.07;
        this.cassette.updateMechanicalStampSlap({
          x: item.targetX,
          y: item.targetY,
          z: item.targetZ,
          rotZ: item.targetRotZ,
          scale: pressBounce,
          bend: 0,
          opacity: 1,
          flash: Math.max(0, 1 - uSettle * 2.6) * 0.5,
          visible: true,
        });
      }
    }

    if (t >= anim.tEnd) {
      this._finishErasedAnim(anim);
    }
  }

  _finishErasedAnim(anim) {
    const done = anim.resolve;
    this._tapeReportAnim = null;
    if (this.cassette) {
      this.cassette.clearEraserProp();
      this.cassette.clearMechanicalStampSlap();
      this.cassette.tape = anim.archiveMode
        ? {
            ...this.cassette.tape,
            lost: true,
            filmStatus: 'ARCHIVED',
            erasedDate: anim.erasedDate,
            lastShowingDate: anim.erasedDate,
          }
        : {
            ...this.cassette.tape,
            lost: true,
            title: '',
            shortTitle: '',
            creator: '',
            duration: '',
            erasedDate: anim.erasedDate,
            copiesLeft: anim.copiesLeft,
          };
      this.cassette.setTapeDemagnetized(1);
      if (anim.archiveMode) {
        this.cassette.setPosterMonochrome(1);
      } else {
        this.cassette.setLabelEraseCover(1);
      }
      this.cassette.setSpinSpeed(0);
      this.cassette.refreshCaseStickerOverlay({ skipUpgraded: false, skipErased: false });
    }
    this.targetRotX = 0.08;
    this.targetRotY = -0.22;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = 0.24;
    this.raritySpot.color.set(anim.archiveMode ? '#E4B65B' : '#D62828');
    this.raritySpot.intensity = anim.archiveMode ? 1.1 : 0.9;
    this.mode = 'inspect';
    anim.callbacks.onStageChange?.({ stage: 'done', banner: anim.finalBanner });
    done?.({ skipped: false, cancelled: false });
  }

  // ===========================================================================
  // FUT-INSPIRED 3D PROGRESSIVE WALKOUT CINEMATIC (LEGENDARY / MYTHIC / ICONIC)
  // ===========================================================================

  _restoreStudioEnvironment() {
    if (this.hemiLight) this.hemiLight.intensity = 0.9;
    if (this.keyLight) this.keyLight.intensity = 2.1;
    if (this.rimLight) {
      this.rimLight.intensity = 1.35;
      this.rimLight.color.setHex(0x8bb8ff);
    }
    if (this.warmFill) this.warmFill.intensity = 0.75;
    this.raritySpot.position.set(0, 0.5, 3.2);
    this.renderer.toneMappingExposure = 1.18;

    if (Math.abs(this.camera.fov - 34) > 0.01) {
      this.camera.fov = 34;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(0, 0.08, this.baseCamZ || 7.2);
    this.camera.rotation.set(0, 0, 0);
  }

  _clearWalkoutRig() {
    while (this.walkoutGroup.children.length > 0) {
      this.walkoutGroup.remove(this.walkoutGroup.children[0]);
    }
    for (const d of this._walkoutDisposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this._walkoutDisposables = [];
    this._walkoutRig = null;
  }

  _cancelWalkoutAnim(snapToHeroPose = false) {
    if (!this._walkoutAnim && !this._walkoutRig) return;
    const anim = this._walkoutAnim;
    this._walkoutAnim = null;
    this._clearWalkoutRig();
    this._restoreStudioEnvironment();

    if (this.cassette) {
      this.cassette.clearWalkoutVeil();
      if (snapToHeroPose) {
        const rMeta = RARITIES[this.cassette.tape?.rarity] || RARITIES.legendary;
        const rk = THREE.MathUtils.clamp(rMeta.rank ?? 4, 0, 6);
        const heroScale = this.reducedMotion ? 1.04 : 1.08 + Math.min(3, Math.max(0, rk - 3)) * 0.025;
        this.cassette.setSpinSpeed(0.45);
        this.cassette.setRevealPose({
          tapePos: [0, 0, 0.16],
          tapeRot: [0, 0, 0],
          tapeScale: heroScale,
          tapeVisible: true,
          caseVisible: false,
          lidAngle: -Math.PI * 0.8,
        });
        this.rotX = 0.06;
        this.rotY = -0.2;
        this.targetRotX = 0.06;
        this.targetRotY = -0.2;
        this.zoomScale = 1.0;
        this.targetZoom = 1.0;
        this.stageOffsetY = 0.04;
        this.targetStageOffsetY = 0.04;
        this.raritySpot.color.set(rMeta.glowHex);
        this.raritySpot.intensity = 1.6;
      }
    }

    anim?.resolve?.({ skipped: snapToHeroPose, cancelled: !snapToHeroPose });
  }

  /**
   * Immediately completes an active 3D Walkout, unveiling the bare 3D cassette in its Stage 1 hero pose
   * so Stage 2 (Collector Case) & Stage 3 (Stickers) can seal it seamlessly.
   */
  skipWalkoutReveal() {
    if (!this._walkoutAnim) return false;
    this._cancelWalkoutAnim(true);
    return true;
  }

  _aimBeam(beam, tx, ty, tz) {
    const bx = beam.position.x;
    const by = beam.position.y;
    const bz = beam.position.z;
    const dy = Math.max(0.4, by - ty);
    beam.rotation.set(-Math.atan2(tz - bz, dy), 0, Math.atan2(tx - bx, dy));
  }

  _setupWalkoutRig({ rank, glowHex, themeHex, isGodPack, reduced }) {
    this._clearWalkoutRig();
    const track = (d) => {
      this._walkoutDisposables.push(d);
      return d;
    };

    const isIconic = rank >= 6;
    const isMythic = rank === 5;
    const secondaryHex = isIconic ? '#FFD43B' : isMythic ? '#00F5D4' : '#FFF1B8';

    // 1. Sleek 3D Camcorder-Aperture Arena Pedestal at y = -1.62 (cleanly above bottom clue strip)
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -1.62, -0.1);
    this.walkoutGroup.add(pedestalGroup);

    const baseGeo = track(new THREE.CylinderGeometry(1.78, 1.98, 0.11, 48));
    const baseMat = track(
      createPhysicalMaterial({
        color: 0x0a0b10,
        roughness: 0.14,
        metalness: 0.82,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      }),
    );
    const baseDisc = new THREE.Mesh(baseGeo, baseMat);
    baseDisc.position.y = -0.06;
    pedestalGroup.add(baseDisc);

    const reticleTex = track(createWalkoutPedestalTexture(glowHex, secondaryHex));
    const reticleGeo = track(new THREE.PlaneGeometry(4.25, 4.25));
    const reticleMat = track(
      new THREE.MeshBasicMaterial({
        map: reticleTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const reticlePlane = new THREE.Mesh(reticleGeo, reticleMat);
    reticlePlane.rotation.x = -Math.PI * 0.5;
    reticlePlane.position.y = 0.005;
    pedestalGroup.add(reticlePlane);

    // Rising cylindrical energy aura skirt above pedestal
    const skirtGeo = track(new THREE.CylinderGeometry(1.42, 1.42, 0.85, 48, 1, true));
    const skirtMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(glowHex),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    skirtMesh.position.y = 0.42;
    pedestalGroup.add(skirtMesh);

    // 2. Volumetric 3D Stadium Spotlight Cones
    const beamPalette = isIconic
      ? ['#FFFDF7', '#FFD43B', '#FFF8DF', '#FFE07D', '#FFFFFF', '#FFD43B', '#FFFDF7', '#FFE89E']
      : isMythic
        ? ['#FF2E5B', '#00F5D4', '#FFD43B', '#FF6B9D', '#9352FF', '#FF2E5B']
        : ['#FFD43B', '#FFA94D', '#FFF1B8', '#FFD43B'];

    const beamCount = reduced ? 4 : beamPalette.length;
    const beamGeo = track(new THREE.CylinderGeometry(0.13, 1.45, 7.6, 26, 1, true));
    beamGeo.translate(0, -3.8, 0); // Pivot right at the overhead spotlight emitter

    const beams = [];
    for (let i = 0; i < beamCount; i++) {
      const frac = beamCount > 1 ? i / (beamCount - 1) - 0.5 : 0;
      const side = i % 2 === 0 ? -1 : 1;
      const bx = frac * 5.2 + side * 0.25;
      const by = 4.35 + Math.abs(frac) * 0.55;
      const bz = -1.35 - (i % 3) * 0.45;
      const mat = track(createVolumetricBeamShader(beamPalette[i % beamPalette.length]));
      const mesh = new THREE.Mesh(beamGeo, mat);
      mesh.position.set(bx, by, bz);
      this._aimBeam(mesh, frac * 0.8, -0.6, 0);
      this.walkoutGroup.add(mesh);
      beams.push({ mesh, mat, baseX: bx, frac, phase: i * 1.15 });
    }

    // 3. God Pack 5x 24K Gold Phantom Monolith Pillars in Arena Semicircle (Manifeste §6.2)
    const monoliths = [];
    if (isGodPack) {
      const monoGeo = track(new THREE.BoxGeometry(1.18, 1.92, 0.14));
      const monoEdges = track(new THREE.EdgesGeometry(monoGeo));
      const monoMat = track(
        createPhysicalMaterial({
          color: 0x261b05,
          emissive: 0x4d3508,
          roughness: 0.18,
          metalness: 0.92,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0,
        }),
      );
      const edgeMat = track(
        new THREE.LineBasicMaterial({
          color: 0xffd43b,
          transparent: true,
          opacity: 0,
        }),
      );

      for (let i = 0; i < 5; i++) {
        const a = ((i - 2) / 2.3) * 0.92;
        const mx = Math.sin(a) * 3.05;
        const mz = -2.35 - Math.cos(a) * 0.65;
        const my = 0.25 + (2 - Math.abs(i - 2)) * 0.18;
        const m = new THREE.Mesh(monoGeo, monoMat);
        m.add(new THREE.LineSegments(monoEdges, edgeMat));
        m.position.set(mx, my - 1.2, mz);
        m.rotation.y = -a * 0.75;
        this.walkoutGroup.add(m);
        monoliths.push({ mesh: m, baseY: my, idx: i, monoMat, edgeMat });
      }
    }

    // 4. Continuous 3D Floating Arena Embers
    const emberCount = reduced ? 28 : isIconic ? 150 : isMythic ? 125 : 95;
    const emberPositions = new Float32Array(emberCount * 3);
    const emberSeeds = [];
    for (let i = 0; i < emberCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.45 + Math.random() * 2.5;
      const y = -1.9 + Math.random() * 4.2;
      emberPositions[i * 3] = Math.cos(angle) * radius;
      emberPositions[i * 3 + 1] = y;
      emberPositions[i * 3 + 2] = Math.sin(angle) * radius * 0.75 - 0.2;
      emberSeeds.push({
        angle,
        radius,
        speedY: 0.45 + Math.random() * 0.95,
        swirl: (Math.random() - 0.5) * 1.1,
      });
    }
    const emberGeo = track(new THREE.BufferGeometry());
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
    const emberMat = track(
      new THREE.PointsMaterial({
        color: new THREE.Color(isMythic ? '#FF6B9D' : glowHex),
        size: isIconic ? 0.095 : 0.082,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const emberPoints = new THREE.Points(emberGeo, emberMat);
    this.walkoutGroup.add(emberPoints);

    this._walkoutRig = {
      pedestalGroup,
      reticlePlane,
      reticleMat,
      skirtMesh,
      skirtMat,
      beams,
      monoliths,
      emberPoints,
      emberGeo,
      emberMat,
      emberSeeds,
      themeHex,
      glowHex,
    };
  }

  /**
   * Plays the FUT-inspired 5-Beat 3D Progressive Cassette Walkout:
   *  - Beat 0 (`blackout`): Power-cut blackout + mystery dark monolith rising on 3D aperture pedestal
   *  - Beat 1 (`tier`): Stadium spotlight cones ignite + backlit 3D rarity shell & bottom stamp unveiled
   *  - Beat 2 (`archetype`): Macro upper camera glide + laser wipe unveils the Theme/Archetype header band
   *  - Beat 3 (`creator`): Macro lower camera sweep + high-RPM reels + laser wipe unveils `@Creator`
   *  - Beat 4 (`reveal`): Bullet-time suspension -> Climax explosion unveils handwritten Short Title in hero pose!
   */
  playWalkoutReveal(
    tape,
    {
      totalMs = 3800,
      isGodPack = false,
      deferStickers = false,
      onPhaseChange = null,
    } = {},
  ) {
    this._clearStage();
    this.mode = 'walkout';
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;

    const rMeta = RARITIES[tape?.rarity] || RARITIES.legendary;
    const rank = THREE.MathUtils.clamp(rMeta.rank ?? 4, 4, 6);
    const genres = resolveFilmGenres({ genres: tape?.genres, theme: tape?.theme });
    const primaryGenre = genres[0] || null;
    const theme = THEMES[tape?.theme] || (primaryGenre ? { color: primaryGenre.bg } : THEMES.humor);
    const glowHex = rMeta.glowHex || '#FFD43B';
    const themeHex = theme.color || '#C98F00';
    const reduced = Boolean(this.reducedMotion);

    this.cassette = new Cassette3D(tape, { deferStickers, hideCase: true });
    this.cassette.enableWalkoutVeil({
      accentHex: glowHex,
      themeHex,
      isMythic: rank === 5,
    });
    this.stageRoot.add(this.cassette.root);

    this.swapProgress = 1;
    this.rotX = 0;
    this.rotY = 0;
    this.targetRotX = 0;
    this.targetRotY = 0;
    this.zoomScale = 1.0;
    this.targetZoom = 1.0;
    this.stageOffsetY = 0;
    this.targetStageOffsetY = 0;
    this.resize();

    this._setupWalkoutRig({ rank, glowHex, themeHex, isGodPack, reduced });

    // Start in atmospheric blackout suspense
    if (this.hemiLight) this.hemiLight.intensity = 0.05;
    if (this.keyLight) this.keyLight.intensity = 0.03;
    if (this.rimLight) {
      this.rimLight.intensity = 0.22;
      this.rimLight.color.set(glowHex);
    }
    if (this.warmFill) this.warmFill.intensity = 0.02;
    this.raritySpot.color.set(glowHex);
    this.raritySpot.intensity = 0.0;
    this.renderer.toneMappingExposure = 0.96;

    this.cassette.setSpinSpeed(0.4);
    this.cassette.setRevealPose({
      tapePos: [0, reduced ? -0.2 : -1.25, -0.2],
      tapeRot: [0.08, reduced ? -0.25 : Math.PI * 0.92, 0],
      tapeScale: reduced ? 1.0 : 0.86,
      tapeVisible: true,
      caseVisible: false,
      lidAngle: -Math.PI * 0.8,
    });

    const totalSec = Math.max(1.8, totalMs / 1000);
    onPhaseChange?.('blackout', { rank, rarity: rMeta.id, glowHex, themeHex });

    return new Promise((resolve) => {
      this._walkoutAnim = {
        elapsed: 0,
        totalSec,
        rank,
        rarityId: rMeta.id,
        glowHex,
        themeHex,
        isGodPack,
        reduced,
        phase: 'blackout',
        flags: {
          tierFired: false,
          archetypeFired: false,
          creatorFired: false,
          riserFired: false,
          revealFired: false,
        },
        onPhaseChange,
        resolve,
      };
    });
  }

  _stepWalkoutAnim(dt) {
    const anim = this._walkoutAnim;
    const rig = this._walkoutRig;
    if (!anim || !rig || !this.cassette) return;

    anim.elapsed += dt;
    const t = anim.elapsed;
    const T = anim.totalSec;
    const u = THREE.MathUtils.clamp(t / T, 0, 1);
    const { rank, glowHex, themeHex, isGodPack, reduced, flags, onPhaseChange } = anim;
    const baseZ = this.baseCamZ || 7.2;

    // Beat boundaries normalized across 3.8s..15s (snappy FUT clue cadence + generous 38% climax showcase!)
    const uTier = 0.1;
    const uArch = 0.27;
    const uCreator = 0.44;
    const uReveal = 0.62;

    // Animate 3D arena pedestal & embers
    rig.reticlePlane.rotation.z = this._elapsed * 0.24;
    const arenaAwake = THREE.MathUtils.smoothstep(u, uTier - 0.02, uTier + 0.08);
    const arenaFadeOut = 1 - THREE.MathUtils.smoothstep(u, 0.91, 1.0);
    rig.reticleMat.opacity = (0.14 + arenaAwake * 0.76) * arenaFadeOut;
    rig.skirtMat.opacity = arenaAwake * (0.1 + 0.06 * Math.sin(this._elapsed * 3.4)) * arenaFadeOut;
    rig.emberMat.opacity = arenaAwake * 0.78 * arenaFadeOut;

    if (!reduced) {
      const posAttr = rig.emberGeo.getAttribute('position');
      const chargeBoost = u >= uCreator && u < uReveal ? 2.4 : 1.0;
      for (let i = 0; i < rig.emberSeeds.length; i++) {
        const s = rig.emberSeeds[i];
        s.angle += s.swirl * dt * chargeBoost;
        let py = posAttr.getY(i) + s.speedY * dt * chargeBoost;
        if (py > 2.4) py = -1.88;
        posAttr.setXYZ(
          i,
          Math.cos(s.angle) * s.radius,
          py,
          Math.sin(s.angle) * s.radius * 0.75 - 0.2,
        );
      }
      posAttr.needsUpdate = true;
    }

    // God Pack background monoliths rise & hover
    if (rig.monoliths.length > 0) {
      const mEase = THREE.MathUtils.smoothstep(u, uTier, uTier + 0.16);
      for (const m of rig.monoliths) {
        const bob = reduced ? 0 : Math.sin(this._elapsed * 1.8 + m.idx * 0.9) * 0.09;
        m.mesh.position.y = THREE.MathUtils.lerp(m.baseY - 1.4, m.baseY, mEase) + bob;
        m.monoMat.opacity = mEase * 0.78 * arenaFadeOut;
        m.edgeMat.opacity = mEase * 0.85 * arenaFadeOut;
      }
    }

    const heroScale = reduced ? 1.04 : 1.08 + Math.min(3, Math.max(0, rank - 3)) * 0.025;
    const liftY = 0.22; // Keep full cassette & bottom rarity stamp cleanly above the bottom HUD deck
    let camX = 0;
    let camY = 0.08;
    let camZ = baseZ;
    let lookX = 0;
    let lookY = 0.08;
    let lookZ = 0;
    let fov = 34;

    // -------------------------------------------------------------------------
    // BEAT 0: BLACKOUT SUSPENSE (0 -> uTier)
    // -------------------------------------------------------------------------
    if (u < uTier) {
      const p = u / uTier;
      const ease = 1 - Math.pow(1 - p, 3);
      this.cassette.setWalkoutVeilState({
        shellReveal: 0,
        footerReveal: 0,
        bandReveal: 0,
        creatorReveal: 0,
        charge: 0,
        titleReveal: 0,
      });
      this.cassette.setRevealPose({
        tapePos: [0, reduced ? liftY : THREE.MathUtils.lerp(-0.95, -0.12 + liftY, ease), -0.15],
        tapeRot: [0.06, reduced ? -0.24 : THREE.MathUtils.lerp(Math.PI * 0.95, Math.PI * 0.78, ease), 0],
        tapeScale: reduced ? 1.0 : THREE.MathUtils.lerp(0.86, 0.96, ease),
        tapeVisible: true,
        caseVisible: false,
        lidAngle: -Math.PI * 0.8,
      });

      for (const b of rig.beams) b.mat.uniforms.uIntensity.value = 0;
      if (!reduced) {
        camX = 0;
        camY = -0.22;
        camZ = baseZ * 0.96;
        lookY = 0.06;
      }
    }
    // -------------------------------------------------------------------------
    // BEAT 1: TIER SILHOUETTE & STADIUM BEAMS IGNITE (uTier -> uArch)
    // -------------------------------------------------------------------------
    else if (u < uArch) {
      if (!flags.tierFired) {
        flags.tierFired = true;
        anim.phase = 'tier';
        this.cassette.setSpinSpeed(1.75);
        this.raritySpot.color.set(glowHex);
        this.raritySpot.position.set(-1.4, 1.1, 2.2);
        if (!reduced) {
          this.cassette.spawnStageHalo(glowHex, {
            ringCount: rank >= 5 ? 2 : 1,
            maxRadius: 2.3,
            rainbow: rank === 5,
            zOffset: -0.22,
          });
        }
        onPhaseChange?.('tier', { rank, rarity: anim.rarityId, glowHex });
      }

      const p = (u - uTier) / (uArch - uTier);
      const ease = 1 - Math.pow(1 - p, 3);
      const flare = Math.sin(Math.min(1, p * 2.2) * Math.PI);

      if (this.hemiLight) this.hemiLight.intensity = 0.14 + ease * 0.22;
      if (this.keyLight) this.keyLight.intensity = 0.22 + ease * 0.45;
      if (this.rimLight) {
        this.rimLight.color.set(glowHex);
        this.rimLight.intensity = 2.4 + flare * 1.4;
      }
      this.raritySpot.intensity = 2.2 + flare * 1.6;
      this.renderer.toneMappingExposure = 1.12 + flare * 0.16;

      this.cassette.setWalkoutVeilState({
        shellReveal: THREE.MathUtils.smoothstep(p, 0.0, 0.55),
        footerReveal: THREE.MathUtils.smoothstep(p, 0.18, 0.72),
        bandReveal: 0,
        creatorReveal: 0,
        charge: 0,
        titleReveal: 0,
      });

      this.cassette.setRevealPose({
        tapePos: [0, reduced ? liftY : THREE.MathUtils.lerp(-0.12 + liftY, liftY, ease), 0.05],
        tapeRot: [
          reduced ? 0.05 : Math.sin(p * Math.PI) * -0.08,
          reduced ? -0.22 : THREE.MathUtils.lerp(Math.PI * 0.78, -0.34, ease),
          reduced ? 0 : (1 - ease) * 0.06,
        ],
        tapeScale: reduced ? 1.02 : THREE.MathUtils.lerp(0.96, 1.02, ease),
        tapeVisible: true,
        caseVisible: false,
        lidAngle: -Math.PI * 0.8,
      });

      for (const b of rig.beams) {
        b.mat.uniforms.uTime.value = this._elapsed;
        b.mat.uniforms.uIntensity.value = (reduced ? 0.16 : 0.34) * THREE.MathUtils.smoothstep(p, 0, 0.35);
        if (!reduced) {
          const sweepX = Math.sin(this._elapsed * 1.3 + b.phase) * 1.15;
          this._aimBeam(b.mesh, sweepX, -0.1, 0);
        }
      }

      if (!reduced) {
        camX = THREE.MathUtils.lerp(0.3, 0.12, ease);
        camY = THREE.MathUtils.lerp(-0.26, 0.02, ease);
        camZ = baseZ * THREE.MathUtils.lerp(0.94, 0.88, ease);
        lookY = 0.08;
      }
    }
    // -------------------------------------------------------------------------
    // BEAT 2: ARCHETYPE HEADER LASER WIPE — "FUT NATION" (uArch -> uCreator)
    // -------------------------------------------------------------------------
    else if (u < uCreator) {
      if (!flags.archetypeFired) {
        flags.archetypeFired = true;
        anim.phase = 'archetype';
        this.cassette.setSpinSpeed(2.4);
        this.raritySpot.color.set(themeHex);
        this.raritySpot.position.set(0.6, 1.4, 2.8);
        if (!reduced) {
          this._spawnParticlesAt(new THREE.Vector3(0, 1.05 + liftY, 0.25), themeHex, 42);
        }
        onPhaseChange?.('archetype', { rank, themeHex });
      }

      const p = (u - uArch) / (uCreator - uArch);
      const ease = 1 - Math.pow(1 - p, 3);
      const wipe = THREE.MathUtils.smoothstep(p, 0.05, 0.72);

      if (this.hemiLight) this.hemiLight.intensity = 0.42;
      if (this.keyLight) this.keyLight.intensity = 0.95;
      if (this.rimLight) this.rimLight.intensity = 1.9;
      this.raritySpot.intensity = 2.4;

      this.cassette.setWalkoutVeilState({
        shellReveal: 1,
        footerReveal: 1,
        bandReveal: wipe,
        creatorReveal: 0,
        charge: 0,
        titleReveal: 0,
      });

      this.cassette.setRevealPose({
        tapePos: [0, liftY, 0.1],
        tapeRot: [
          reduced ? 0.05 : 0.08,
          reduced ? -0.2 : THREE.MathUtils.lerp(-0.16, 0.12, ease),
          reduced ? 0 : -0.02,
        ],
        tapeScale: 1.02,
        tapeVisible: true,
        caseVisible: false,
        lidAngle: -Math.PI * 0.8,
      });

      for (const b of rig.beams) {
        b.mat.uniforms.uTime.value = this._elapsed;
        b.mat.uniforms.uIntensity.value = reduced ? 0.18 : 0.36;
        if (!reduced) {
          this._aimBeam(b.mesh, THREE.MathUtils.lerp(-0.7, 0.7, wipe) + b.frac * 0.5, 0.95, 0.1);
        }
      }

      if (!reduced) {
        // Framed upper-bevel camera glide (keeps full cassette cleanly above bottom clue cards)
        camX = THREE.MathUtils.lerp(-0.42, 0.24, ease);
        camY = THREE.MathUtils.lerp(0.46, 0.34, ease);
        camZ = baseZ * 0.78;
        lookX = THREE.MathUtils.lerp(-0.06, 0.04, ease);
        lookY = 0.36;
        lookZ = 0.1;
      }
    }
    // -------------------------------------------------------------------------
    // BEAT 3: CREATOR & HIGH-RPM REELS + BULLET-TIME CHARGE (uCreator -> uReveal)
    // -------------------------------------------------------------------------
    else if (u < uReveal) {
      if (!flags.creatorFired) {
        flags.creatorFired = true;
        anim.phase = 'creator';
        this.raritySpot.color.set(glowHex);
        this.raritySpot.position.set(-0.6, -0.8, 2.8);
        if (!reduced) {
          this._spawnParticlesAt(new THREE.Vector3(0, -0.15, 0.25), glowHex, 48);
        }
        const riserSec = (uReveal - uCreator) * T;
        onPhaseChange?.('creator', { rank, glowHex, riserSec });
      }

      const p = (u - uCreator) / (uReveal - uCreator);
      const wipe = THREE.MathUtils.smoothstep(p, 0.04, 0.62);
      const charge = THREE.MathUtils.smoothstep(p, 0.45, 1.0);

      // Accelerate reels into overdrive, then enter dramatic slow-mo suspension right before drop!
      const suspend = rank >= 5 ? THREE.MathUtils.smoothstep(p, 0.76, 0.99) : 0;
      this.cassette.setSpinSpeed(reduced ? 1.2 : THREE.MathUtils.lerp(3.2 + charge * 7.5, 0.35, suspend));

      if (this.hemiLight) this.hemiLight.intensity = 0.45 + charge * 0.25;
      if (this.keyLight) this.keyLight.intensity = 1.05 + charge * 0.4;
      this.raritySpot.intensity = 2.4 + charge * 2.2;
      this.renderer.toneMappingExposure = 1.16 + charge * 0.14;

      this.cassette.setWalkoutVeilState({
        shellReveal: 1,
        footerReveal: 1,
        bandReveal: 1,
        creatorReveal: wipe,
        charge,
        titleReveal: 0,
      });

      const floatLift = reduced ? 0 : charge * 0.08;
      this.cassette.setRevealPose({
        tapePos: [0, liftY + floatLift, 0.12 + charge * 0.04],
        tapeRot: [
          reduced ? 0.05 : THREE.MathUtils.lerp(-0.06, -0.02, p),
          reduced ? -0.2 : THREE.MathUtils.lerp(0.2, -0.05, 1 - Math.pow(1 - p, 2)),
          0,
        ],
        tapeScale: THREE.MathUtils.lerp(1.02, heroScale * 0.98, charge),
        tapeVisible: true,
        caseVisible: false,
        lidAngle: -Math.PI * 0.8,
      });

      for (const b of rig.beams) {
        b.mat.uniforms.uTime.value = this._elapsed;
        b.mat.uniforms.uIntensity.value = reduced ? 0.2 : 0.38 + charge * 0.22;
        if (!reduced) {
          // Converge all stadium beams tightly onto the cassette heart during pre-drop charge!
          const spread = (1 - charge * 0.85) * 0.9;
          this._aimBeam(b.mesh, b.frac * spread, 0.28, 0.12);
        }
      }

      if (!reduced) {
        const pullBack = THREE.MathUtils.smoothstep(p, 0.5, 1.0);
        camX = THREE.MathUtils.lerp(0.42, 0, pullBack);
        camY = THREE.MathUtils.lerp(-0.22, 0.12, pullBack);
        camZ = baseZ * THREE.MathUtils.lerp(0.76, 0.92, pullBack);
        lookX = THREE.MathUtils.lerp(0.05, 0, pullBack);
        lookY = THREE.MathUtils.lerp(-0.04, 0.18, pullBack);
        lookZ = 0.1;
        fov = THREE.MathUtils.lerp(34, 31.5, charge);
      }
    }
    // -------------------------------------------------------------------------
    // BEAT 4: GRAND WALKOUT CLIMAX & FULL 3D HERO UNVEIL (uReveal -> 1.0)
    // -------------------------------------------------------------------------
    else {
      if (!flags.revealFired) {
        flags.revealFired = true;
        anim.phase = 'reveal';
        this.raritySpot.color.set(glowHex);
        this.raritySpot.position.set(0, 0.5, 3.2);

        if (!reduced) {
          const haloColors =
            rank === 6
              ? ['#FFF8DF', '#FFD43B', '#FFFFFF']
              : rank === 5
                ? ['#FF2E5B', '#00F5D4', '#FFD43B']
                : ['#FFD43B', '#FFF1B8', '#FFA94D'];
          this.cassette.spawnStageHalo(glowHex, {
            ringCount: 3,
            maxRadius: 2.9 + (rank - 4) * 0.35,
            rainbow: rank === 5,
            zOffset: -0.18,
            colors: haloColors,
          });
          const sparkCount = rank === 6 ? 230 : rank === 5 ? 195 : 155;
          this._spawnParticles(glowHex, sparkCount);
        }

        onPhaseChange?.('reveal', { rank, rarity: anim.rarityId, glowHex });
      }

      const p = (u - uReveal) / (1 - uReveal);
      const easeOut = 1 - Math.pow(1 - p, 3);
      const settle = THREE.MathUtils.smoothstep(p, 0.72, 1.0);
      const titleUnveil = THREE.MathUtils.smoothstep(p, 0.0, 0.32);
      const bloom = Math.max(0, 1 - p * 2.6);

      if (this.hemiLight) this.hemiLight.intensity = THREE.MathUtils.lerp(1.15, 0.9, settle);
      if (this.keyLight) this.keyLight.intensity = THREE.MathUtils.lerp(2.7, 2.1, settle);
      if (this.rimLight) {
        this.rimLight.color.lerp(new THREE.Color(0x8bb8ff), settle);
        this.rimLight.intensity = THREE.MathUtils.lerp(2.4, 1.35, settle);
      }
      if (this.warmFill) this.warmFill.intensity = THREE.MathUtils.lerp(0.95, 0.75, settle);
      this.raritySpot.intensity = THREE.MathUtils.lerp(4.4, 1.65, easeOut);
      this.renderer.toneMappingExposure = 1.18 + bloom * (rank === 6 ? 0.34 : 0.2);

      this.cassette.setSpinSpeed(THREE.MathUtils.lerp(reduced ? 0.8 : 4.2, 0.45, easeOut));
      this.cassette.setWalkoutVeilState({
        shellReveal: 1,
        footerReveal: 1,
        bandReveal: 1,
        creatorReveal: 1,
        charge: 1 - titleUnveil,
        titleReveal: titleUnveil,
      });

      // Keep cassette framed nicely above the climax plaque, then ease smoothly to y=0 right at handoff
      const sway = reduced ? 0 : Math.sin(p * Math.PI) * (1 - settle);
      const posY = THREE.MathUtils.lerp(liftY + 0.04, 0, settle);
      this.rotX = THREE.MathUtils.lerp(0.02, 0.06, settle);
      this.rotY = THREE.MathUtils.lerp(0, -0.2, easeOut);
      this.targetRotX = this.rotX;
      this.targetRotY = this.rotY;
      this.stageOffsetY = THREE.MathUtils.lerp(0.08, 0.04, settle);
      this.targetStageOffsetY = 0.04;

      this.cassette.setRevealPose({
        tapePos: [0, posY + sway * 0.05, THREE.MathUtils.lerp(0.22, 0.16, easeOut)],
        tapeRot: [sway * -0.04, sway * 0.12, 0],
        tapeScale: heroScale * 0.98 + settle * heroScale * 0.02 + bloom * (reduced ? 0 : 0.035),
        tapeVisible: true,
        caseVisible: false,
        lidAngle: -Math.PI * 0.8,
      });

      for (const b of rig.beams) {
        b.mat.uniforms.uTime.value = this._elapsed;
        b.mat.uniforms.uIntensity.value = (reduced ? 0.22 : 0.48) * arenaFadeOut;
        if (!reduced) {
          // Crown fan-out behind the revealed cassette
          const crownX = b.frac * (2.6 + easeOut * 1.1);
          this._aimBeam(b.mesh, crownX, 0.25, -0.2);
        }
      }

      if (!reduced) {
        camX = 0;
        camY = THREE.MathUtils.lerp(0.14, 0.08, settle);
        camZ = baseZ * THREE.MathUtils.lerp(0.96, 1.0, easeOut);
        lookX = 0;
        lookY = THREE.MathUtils.lerp(0.16, 0.08, settle);
        lookZ = 0;
        fov = 34 + bloom * 2.4;
      }
    }

    // Apply Walkout camera transform & FOV
    if (Math.abs(this.camera.fov - fov) > 0.02) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(lookX, lookY, lookZ);

    if (u >= 1) {
      const done = anim.resolve;
      this._walkoutAnim = null;
      this._clearWalkoutRig();
      this._restoreStudioEnvironment();
      this.cassette.clearWalkoutVeil();
      this.mode = 'revealing';
      done?.({ skipped: false, cancelled: false });
    }
  }

  _spawnParticlesAt(origin, hexColor, count = 60) {
    if (this.particles) {
      this.scene.remove(this.particles);
      this.particles.geometry.dispose();
      this.particles.material.dispose();
      this.particles = null;
    }

    const positions = new Float32Array(count * 3);
    this.particleVels = [];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x + (Math.random() - 0.5) * 0.24;
      positions[i * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.24;
      positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.1;

      const angle = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 4.2;
      this.particleVels.push({
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd + 1.1,
        vz: 0.8 + Math.random() * 2.4,
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(hexColor),
      size: 0.11,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.particles = new THREE.Points(geo, mat);
    this.particleLife = 1.15;
    this.scene.add(this.particles);
  }

  _spawnParticles(hexColor, count = 90) {
    if (this.particles) {
      this.scene.remove(this.particles);
      this.particles.geometry.dispose();
      this.particles.material.dispose();
      this.particles = null;
    }

    const positions = new Float32Array(count * 3);
    this.particleVels = [];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 2.2;
      positions[i * 3 + 1] = -0.1 + Math.random() * 0.4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 1.4;

      const angle = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 4.4;
      this.particleVels.push({
        vx: Math.cos(angle) * spd * 0.85,
        vy: 2.2 + Math.random() * 4.6,
        vz: Math.sin(angle) * spd * 0.75,
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(hexColor),
      size: 0.12,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.particles = new THREE.Points(geo, mat);
    this.particleLife = 1.7;
    this.scene.add(this.particles);
  }

  _animate() {
    this._raf = requestAnimationFrame(this._animate);
    const dt = Math.min(this._clock.getDelta(), 0.05);
    this._elapsed += dt;

    // Frame-accurate layout sync: guarantees WebGL buffer aspect ALWAYS matches CSS box (never squashed!)
    const cw = Math.round(this.canvas.clientWidth);
    const ch = Math.round(this.canvas.clientHeight);
    if (cw > 0 && ch > 0 && (cw !== this._lastW || ch !== this._lastH)) {
      this.resize();
    }

    // Inertia when not dragging in interactive modes
    if (!this.isDragging && (this.mode === 'booster' || this.mode === 'booster_inspect' || this.mode === 'inspect')) {
      this.targetRotY += this.velY;
      const minX = this.mode === 'booster' ? -0.45 : this.mode === 'booster_inspect' ? -0.85 : -1.15;
      const maxX = this.mode === 'booster' ? 1.05 : this.mode === 'booster_inspect' ? 1.25 : 1.15;
      this.targetRotX = THREE.MathUtils.clamp(this.targetRotX + this.velX, minX, maxX);
      this.velX *= Math.pow(0.06, dt);
      this.velY *= Math.pow(0.06, dt);
      if (Math.abs(this.velX) < 0.0001) this.velX = 0;
      if (Math.abs(this.velY) < 0.0001) this.velY = 0;
    }

    // Smooth rotational & positional damping
    const rotK = this.mode === 'playing_locked' || this.mode === 'vcr_playback' ? Math.min(1, dt * 14) : Math.min(1, dt * 11);
    this.rotX += (this.targetRotX - this.rotX) * rotK;
    const cadrage = this._retour ? this._stepRetournement(dt) : 1;
    if (!this._retour) this.rotY += (this.targetRotY - this.rotY) * rotK;
    this.zoomScale += (this.targetZoom - this.zoomScale) * Math.min(1, dt * 9);
    this.stageOffsetY += (this.targetStageOffsetY - this.stageOffsetY) * Math.min(1, dt * 8);

    // Subtle studio levitation only when NOT locked for flat video playback or recycling
    const floatY =
      this.mode === 'playing_locked' || this.mode === 'vcr_playback' || this.mode === 'recycling' || this.reducedMotion || (this.booster && this._mallettePosee)
        ? 0
        : Math.sin(this._elapsed * 1.9) * (this.mode === 'booster' || this.mode === 'booster_inspect' ? 0.06 : 0.045);

    const idleYaw =
      (this.mode === 'booster' || this.mode === 'booster_inspect') && !this.isDragging && !this.reducedMotion
        ? Math.sin(this._elapsed * 0.7) * 0.07
        : 0;

    // Gentle living gold inner glow while admiring a closed God Pack caddy
    if (this.mode === 'booster_inspect' && this.booster && this.booster.isGodPack && !this._boosterOpened) {
      this.booster._targetGlow = 2.0 + Math.sin(this._elapsed * 2.6) * 0.65;
    }

    // Cassette swap slide-in easing
    let swapOffsetX = 0;
    if (this.swapProgress < 1) {
      this.swapProgress = Math.min(1, this.swapProgress + dt * 4.5);
      const ease = 1 - Math.pow(1 - this.swapProgress, 3);
      swapOffsetX = (1 - ease) * this.swapDir * 1.45;
    }

    const bobyActive = Boolean(this._bobyEnabled && this._bobyGroup && this.mode === 'inspect');
    if (this._bobyGroup) {
      this._bobyGroup.visible = bobyActive;
      if (bobyActive && this._bobyChar && this._bobyUpdateAnim) {
        this._bobyUpdateAnim(this._bobyChar, 'repos', this._elapsed);
      }
    }
    if (this._villageShadowDisc) {
      this._villageShadowDisc.visible = this._stageAmbience === 'village' && this.mode === 'inspect';
      this._villageShadowDisc.position.x = bobyActive ? -0.68 : 0;
    }

    const bobyShiftX = bobyActive ? -0.68 : 0;
    this.stageRoot.position.set(bobyShiftX + swapOffsetX + this._godShakeX, this.stageOffsetY + floatY + this._godShakeY, 0);
    this.stageRoot.rotation.set(this.rotX, this.rotY + idleYaw, 0);
    this.stageRoot.scale.setScalar(this.zoomScale * cadrage);

    // Smooth camera distance & vertical framing update (disabled while Walkout owns 3D camera cuts & dollies)
    if (this.baseCamZ && !this._walkoutAnim) {
      const camK = this.mode === 'vcr_playback' ? Math.min(1, dt * 10) : Math.min(1, dt * 6);
      this.camera.position.z += (this.baseCamZ - this.camera.position.z) * camK;
      const targetCamY = this.mode === 'vcr_playback' ? RIG_CENTER_Y : 0.08;
      this.camera.position.y += (targetCamY - this.camera.position.y) * camK;
      this.camera.lookAt(0, this.camera.position.y, 0);
    }

    // Step active Walkout / God Pack / VCR / recycle / 3-stage reveal / sticker slap choreographies (frame-accurate 60/120fps)
    if (this._vcrAnim) {
      this._stepVcrAnim(dt);
    }
    if (this._walkoutAnim) {
      this._stepWalkoutAnim(dt);
    }
    if (this._godRevealAnim) {
      this._stepGodRevealAnim(dt);
    }
    if (this._recycleAnim) {
      this._stepRecycleAnim(dt);
    }
    if (this._revealAnim) {
      this._stepRevealAnim(dt);
    }
    if (this._slapAnim) {
      this._stepSlapAnim(dt);
    }
    if (this._tapeReportAnim) {
      this._stepTapeReportAnim(dt);
    }

    // Update active 3D entity
    if (this.vcrRig && this.vcrRig.root.visible) {
      this.vcrRig.update(dt, this._elapsed, this.reducedMotion);
    }
    if (this.booster) {
      this.booster.update(dt);
    }
    if (this.cassette) {
      const extraX = this._walkoutAnim && this.cassette.tapeGroup ? this.cassette.tapeGroup.rotation.x : 0;
      const extraY = this._walkoutAnim && this.cassette.tapeGroup ? this.cassette.tapeGroup.rotation.y : 0;
      this.cassette.update(dt, this._elapsed, this.rotX + extraX, this.rotY + extraY);
    }

    // Update 3D "bouts de bobine" spool & ribbon shards
    if (this.reelShards.length > 0) {
      this._updateReelShards(dt);
    }

    // Update Tutorial Pause B empty-case parade
    if (this._paradeState) {
      this._updateCaseParade(dt);
    }

    // Update 3D particles
    if (this.particles && this.particleLife > 0) {
      this.particleLife -= dt;
      const posAttr = this.particles.geometry.getAttribute('position');
      for (let i = 0; i < this.particleVels.length; i++) {
        const v = this.particleVels[i];
        v.vy -= 5.8 * dt;
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + v.vx * dt,
          posAttr.getY(i) + v.vy * dt,
          posAttr.getZ(i) + v.vz * dt,
        );
      }
      posAttr.needsUpdate = true;
      this.particles.material.opacity = Math.max(0, Math.min(1, this.particleLife / 1.1));
      if (this.particleLife <= 0) {
        this.scene.remove(this.particles);
        this.particles.geometry.dispose();
        this.particles.material.dispose();
        this.particles = null;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this._ecoutes.abort();
    window.removeEventListener('resize', this._onResize);
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    this._clearStage();
    if (this._bobyChar) {
      this._bobyChar.dispose?.();
      this._bobyChar = null;
    }
    if (this._bobyGroup) {
      this.scene.remove(this._bobyGroup);
      this._bobyGroup = null;
    }
    if (this._villageShadowDisc) {
      this.scene.remove(this._villageShadowDisc);
      this._villageShadowDisc.geometry.dispose();
      this._villageShadowDisc.material.map?.dispose();
      this._villageShadowDisc.material.dispose();
      this._villageShadowDisc = null;
    }
    if (this._darkEnvTex) {
      this._darkEnvTex.dispose();
      this._darkEnvTex = null;
    }
    if (this._villageEnvTex) {
      this._villageEnvTex.dispose();
      this._villageEnvTex = null;
    }
    if (this.vcrRig) {
      this.scene.remove(this.vcrRig.root);
      this.vcrRig.dispose();
      this.vcrRig = null;
    }
    libererRendu(this.renderer);
  }
}
