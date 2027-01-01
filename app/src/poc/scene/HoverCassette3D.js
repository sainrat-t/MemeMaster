/**
 * HoverCassette3D — Ultra-lightweight Single-Instance 3D Hover Preview Engine
 *
 * Performance Architecture (Lead Tech):
 *  - Strictly 1 WebGLRenderer + 1 active Cassette3D rendered ONLY while hovering a spine
 *    (0 GPU work and 0 draw calls at rest, even with 5,000+ tapes in the collection!).
 *  - Bounded LRU cache (max 6 Cassette3D instances) makes hovering back-and-forth across
 *    neighboring tapes instantaneous while guaranteeing a hard ~15 MB VRAM ceiling.
 *  - Starts from exact straight-on spine alignment (matching the 2D resting spine 1:1),
 *    then smoothly pulls out (+Z), lifts subtly (+Y), leans left (+rotZ), and opens in 3/4
 *    (rotY) to reveal the front label, collector stickers, spinning reels & case finish shader.
 */

import * as THREE from 'three';
import { RARITIES } from '../catalog.js';
import { Cassette3D, CASE_W, CASE_H } from './Cassette3D.js';
import { getCassetteStyle } from './cassetteStyle.js';
import { getMaterialMode } from './materialFactory.js';
import { libererRendu } from './rendu3d.js';

const MAX_CACHE = 6;
const CAM_FOV = 26;
const REST_ROT_Y = Math.PI / 2;   // Dead-on spine alignment matching 2D resting spine
const HOVER_ROT_Y = 0.82;         // Opens front label, stickers, reels & holo case into crisp 3/4 detail
const HOVER_ROT_Z = 0.125;        // Distinct lean to the left ("penche vers la gauche")
const HOVER_ROT_X = -0.05;        // Subtle upward specular catch
const HOVER_Z = 0.92;             // Steps smoothly out of the rack ("se recule un peu")
const HOVER_Y = 0.08;             // Gentle lift off the tray floor
const HOVER_SCALE = 1.04;

const HOLO_GLOW = {
  foil: '#DCEBFF',
  prisma: '#F0C8FF',
  gold: '#FFD95A',
  glitch: '#00F5D4',
  halloween: '#FF7B1C',
  winter: '#9CE8FF',
  neon90s: '#38FFD2',
};

function buildHoverEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c1126);

  const addPanel = (w, h, color, pos, lookAt = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  addPanel(14, 5, 0xdce6f7, [0, 10, 2]);
  addPanel(4, 11, 0x8bb6ff, [-10, 2.5, 4]);
  addPanel(5, 10, 0xf2d4a6, [10, 2.0, 4]);
  addPanel(18, 14, 0x16224a, [0, -8, 1]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export class HoverCassetteStage {
  constructor(canvas, { reducedMotion = false, onSettledHidden = null } = {}) {
    this.canvas = canvas;
    this.reducedMotion = Boolean(reducedMotion);
    this.onSettledHidden = onSettledHidden;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.envTexture = buildHoverEnvironment(this.renderer);
    this.scene.environment = this.envTexture;

    this.camera = new THREE.PerspectiveCamera(CAM_FOV, 1, 0.1, 60);
    this.camera.position.set(0, 0.24, 12.2);
    this.camera.lookAt(0, 0.02, 0);

    // Balanced studio lighting rig (crisp rims, zero paper glare washout)
    const isVillageToon = getMaterialMode() === 'toon';
    this.scene.add(new THREE.HemisphereLight(isVillageToon ? 0xfffdf6 : 0xe6f0ff, isVillageToon ? 0xd4b28a : 0x152044, isVillageToon ? 1.08 : 0.92));

    const keyLight = new THREE.DirectionalLight(isVillageToon ? 0xfff8ea : 0xffffff, isVillageToon ? 1.42 : 1.5);
    keyLight.position.set(3.2, 8.2, 6.4);
    this.scene.add(keyLight);

    const spineRim = new THREE.DirectionalLight(0x9bc4ff, 1.25);
    spineRim.position.set(-5.5, 2.8, 5.8);
    this.scene.add(spineRim);

    const warmFill = new THREE.DirectionalLight(0xffdfad, 0.62);
    warmFill.position.set(5.5, -2.5, 3.5);
    this.scene.add(warmFill);

    this.accentSpot = new THREE.PointLight(0xffffff, 0, 8, 1.6);
    this.accentSpot.position.set(0.3, 0.6, 3.8);
    this.scene.add(this.accentSpot);

    this.holder = new THREE.Group();
    this.scene.add(this.holder);

    // Bounded LRU cache: cardKey -> { cassette, tape }
    this.cache = new Map();
    this.activeKey = null;
    this.activeCassette = null;

    // Animation state
    this.mode = 'hidden'; // 'hidden' | 'entering' | 'leaving'
    this.startX = 0;
    this.targetHoverX = 0;
    this.curX = 0;
    this.curY = 0;
    this.curZ = 0;
    this.curRotX = 0;
    this.curRotY = REST_ROT_Y;
    this.curRotZ = 0;
    this.curScale = 1;

    this.cssW = 280;
    this.cssH = 260;
    this.spineHeightPx = 166;

    this._raf = 0;
    this._lastTime = 0;
    this._elapsed = 0;
    this._tick = this._tick.bind(this);
  }

  resize(cssW, cssH, spineHeightPx = 166) {
    this.cssW = Math.max(1, Math.round(cssW));
    this.cssH = Math.max(1, Math.round(cssH));
    this.spineHeightPx = Math.max(80, spineHeightPx);

    this.renderer.setSize(this.cssW, this.cssH, false);
    this.camera.aspect = this.cssW / this.cssH;
    this.camera.updateProjectionMatrix();

    // Match 3D cassette resting height (CASE_H = 3.46) 1:1 to the 2D spine pixel height
    const visH = CASE_H * (this.cssH / this.spineHeightPx);
    const distToSpine = (visH / 2) / Math.tan(THREE.MathUtils.degToRad(CAM_FOV / 2));
    this.camera.position.set(0, 0.24, distToSpine + CASE_W / 2);
    this.camera.lookAt(0, 0.02, 0);
  }

  _getVisibleWorldWidthAtSpine() {
    const visH = CASE_H * (this.cssH / this.spineHeightPx);
    return visH * this.camera.aspect;
  }

  _getOrCreateCassette(cacheKey, tape) {
    if (this.cache.has(cacheKey)) {
      const entry = this.cache.get(cacheKey);
      // Refresh LRU recency
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, entry);
      return entry.cassette;
    }

    const cassette = new Cassette3D(tape, { shelfMode: true });
    this.cache.set(cacheKey, { cassette, tape });

    // Evict oldest unused entry beyond hard cap
    if (this.cache.size > MAX_CACHE) {
      for (const [k, entry] of this.cache.entries()) {
        if (k !== this.activeKey) {
          entry.cassette.dispose();
          this.cache.delete(k);
          break;
        }
      }
    }
    return cassette;
  }

  /**
   * Show & animate the hovered cassette out of its exact 2D spine slot.
   * @param {string} cacheKey Unique cache key for the card
   * @param {object} tape POC tape object from userCardToPocTape()
   * @param {number} dxPx Horizontal pixel offset of the 2D spine center relative to the overlay canvas center
   */
  showTape(rawCacheKey, tape, dxPx = 0) {
    const cacheKey = `${rawCacheKey}|${getMaterialMode()}|${getCassetteStyle()}`;
    const visW = this._getVisibleWorldWidthAtSpine();
    const worldStartX = (dxPx / Math.max(1, this.cssW)) * visW;
    const isSameTape = this.activeKey === cacheKey && this.mode !== 'hidden';

    if (this.activeCassette && this.activeKey !== cacheKey) {
      this.holder.remove(this.activeCassette.root);
    }

    this.activeKey = cacheKey;
    const cassette = this._getOrCreateCassette(cacheKey, tape);
    if (this.activeCassette !== cassette) {
      this.activeCassette = cassette;
      this.holder.add(cassette.root);
    }
    this.activeCassette.setSpinSpeed(0.95);

    this.startX = worldStartX;
    // Center gently inside our generous overlay so leaning left + 3/4 opening never clips
    this.targetHoverX = THREE.MathUtils.clamp(worldStartX * 0.45, -0.55, 0.55);

    if (!isSameTape) {
      // Snap initial pose 1:1 to the 2D resting spine so the handoff is invisible
      this.curX = worldStartX;
      this.curY = 0;
      this.curZ = 0;
      this.curRotX = 0;
      this.curRotY = REST_ROT_Y;
      this.curRotZ = 0;
      this.curScale = 1.0;

      const rarity = RARITIES[tape.rarity] || RARITIES.common;
      const glowHex = HOLO_GLOW[tape.holo] || rarity.glowHex || '#FFFFFF';
      this.accentSpot.color.set(glowHex);
      this.accentSpot.intensity = 0;
    }

    this.mode = 'entering';
    this._syncTransform();
    this._startLoop();

    // Render frame 0 immediately so the first visible frame matches the 2D spine seamlessly
    this.renderer.render(this.scene, this.camera);
  }

  /** Smoothly return the 3D cassette back onto its resting spine, then invoke onSettledHidden */
  hide(immediate = false) {
    if (this.mode === 'hidden') return;
    if (immediate || this.reducedMotion) {
      this._finishHide();
      return;
    }
    this.mode = 'leaving';
    if (this.activeCassette) {
      this.activeCassette.setSpinSpeed(0);
    }
    this._startLoop();
  }

  _finishHide() {
    this.mode = 'hidden';
    this._stopLoop();
    this.renderer.clear();
    this.onSettledHidden?.();
  }

  _syncTransform() {
    this.holder.position.set(this.curX, this.curY, this.curZ);
    this.holder.rotation.set(this.curRotX, this.curRotY, this.curRotZ);
    this.holder.scale.setScalar(this.curScale);
  }

  _startLoop() {
    if (this._raf) return;
    this._lastTime = performance.now();
    this._raf = requestAnimationFrame(this._tick);
  }

  _stopLoop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
  }

  _tick(now) {
    this._raf = requestAnimationFrame(this._tick);
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;
    this._elapsed += dt;

    if (!this.activeCassette || this.mode === 'hidden') {
      this._stopLoop();
      return;
    }

    const entering = this.mode === 'entering';
    const speed = entering ? 12.5 : 16.0;
    const ease = this.reducedMotion ? 1 : 1 - Math.exp(-speed * dt);

    const tX = entering ? this.targetHoverX : this.startX;
    const tY = entering ? HOVER_Y : 0;
    const tZ = entering ? HOVER_Z : 0;
    const tRotX = entering ? HOVER_ROT_X : 0;
    const tRotY = entering ? HOVER_ROT_Y : REST_ROT_Y;
    const tRotZ = entering ? HOVER_ROT_Z : 0;
    const tScale = entering ? HOVER_SCALE : 1.0;

    this.curX += (tX - this.curX) * ease;
    this.curY += (tY - this.curY) * ease;
    this.curZ += (tZ - this.curZ) * ease;
    this.curRotX += (tRotX - this.curRotX) * ease;
    this.curRotY += (tRotY - this.curRotY) * ease;
    this.curRotZ += (tRotZ - this.curRotZ) * ease;
    this.curScale += (tScale - this.curScale) * ease;

    this._syncTransform();

    const tape = this.activeCassette.tape;
    const targetIntensity = entering
      ? (tape?.holo && tape.holo !== 'none' ? 3.2 : 1.8)
      : 0;
    this.accentSpot.intensity += (targetIntensity - this.accentSpot.intensity) * ease;
    this.accentSpot.position.x = this.curX + 0.35;

    const tiltY = (this.curRotY - REST_ROT_Y) * 1.4 + Math.sin(this._elapsed * 1.1) * 0.12;
    const tiltX = this.curRotX * 1.8 + this.curRotZ * 1.3;
    this.activeCassette.update(dt, this._elapsed, tiltX, tiltY);

    this.renderer.render(this.scene, this.camera);

    if (!entering) {
      const remaining =
        Math.abs(this.curRotY - REST_ROT_Y) +
        Math.abs(this.curZ) +
        Math.abs(this.curRotZ);
      if (remaining < 0.035) {
        this._finishHide();
      }
    }
  }

  dispose() {
    this._stopLoop();
    for (const entry of this.cache.values()) {
      entry.cassette.dispose();
    }
    this.cache.clear();
    this.activeCassette = null;
    this.envTexture?.dispose?.();
    libererRendu(this.renderer);
  }
}
