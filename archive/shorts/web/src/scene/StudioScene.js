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
import { BoosterCase3D } from './BoosterCase3D.js?v=10';
import { Cassette3D } from './Cassette3D.js?v=15';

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
    this.scene.environment = buildStudioEnvironment(this.renderer);

    // Camera
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    this.camera.position.set(0, 0.08, 7.2);

    // Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0xeef4ff, 0x1a1c24, 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(4.5, 6.0, 7.5);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8bb8ff, 1.35);
    rimLight.position.set(-5.5, 3.0, -5.0);
    this.scene.add(rimLight);

    const warmFill = new THREE.DirectionalLight(0xffdca8, 0.75);
    warmFill.position.set(4.0, -3.5, 3.0);
    this.scene.add(warmFill);

    this.raritySpot = new THREE.PointLight(0x9b5cff, 0, 12, 1.5);
    this.raritySpot.position.set(0, 0.5, 3.2);
    this.scene.add(this.raritySpot);

    // Active object wrapper (handles rotation, idle float & transitions)
    this.stageRoot = new THREE.Group();
    this.scene.add(this.stageRoot);

    this.booster = null;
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

    // Transition animation helpers
    this.swapProgress = 1;
    this.swapDir = 1;
    this.stageOffsetY = 0;
    this.targetStageOffsetY = 0;

    // Particles
    this.particles = null;
    this.particleVels = [];
    this.particleLife = 0;

    // Pointer tracking
    this.isDragging = false;
    this.pointerMoved = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.activePointerId = null;

    this._bindEvents();
    this.resize();

    this._clock = new THREE.Clock();
    this._elapsed = 0;
    this._raf = 0;
    this._animate = this._animate.bind(this);
    this._animate();
  }

  _bindEvents() {
    const el = this.canvas;

    el.addEventListener('pointerdown', (e) => {
      if (this.mode === 'opening' || this.mode === 'playing_locked') return;
      this.isDragging = true;
      this.activePointerId = e.pointerId;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.pointerMoved = 0;
      this.velX = 0;
      this.velY = 0;
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('grabbing');
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.isDragging || e.pointerId !== this.activePointerId) return;
      if (this.mode === 'opening' || this.mode === 'playing_locked') return;

      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.pointerMoved += Math.hypot(dx, dy);

      const sens = 0.0082;
      this.velY = dx * sens;
      this.velX = dy * sens;
      this.targetRotY += this.velY;
      this.targetRotX = THREE.MathUtils.clamp(
        this.targetRotX + this.velX,
        this.mode === 'booster' ? -0.45 : -1.15,
        this.mode === 'booster' ? 1.05 : 1.15,
      );
    });

    const endDrag = (e) => {
      if (!this.isDragging || e.pointerId !== this.activePointerId) return;
      this.isDragging = false;
      this.activePointerId = null;
      el.classList.remove('grabbing');

      // Short tap (not a drag) triggers contextual primary action (open booster / play tape)
      if (this.pointerMoved < 10 && this.onTapObject) {
        this.onTapObject(this.mode);
      }
    };

    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);

    // Subtle scroll-wheel zoom when inspecting the 3D cassette on desktop
    el.addEventListener(
      'wheel',
      (e) => {
        if (this.mode !== 'inspect') return;
        e.preventDefault();
        this.targetZoom = THREE.MathUtils.clamp(this.targetZoom - e.deltaY * 0.0008, 0.82, 1.32);
      },
      { passive: false },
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

    // Adapt camera distance so tall/narrow mobile & wide desktop both frame hero cleanly
    const aspect = w / h;
    if (this.mode === 'booster' || this.mode === 'opening') {
      this.baseCamZ = aspect < 0.85 ? 8.6 : 7.0;
    } else {
      this.baseCamZ = aspect < 0.88 ? 8.5 : 7.1;
    }
  }

  _clearStage() {
    if (this.booster) {
      this.stageRoot.remove(this.booster.root);
      this.booster.dispose();
      this.booster = null;
    }
    if (this.cassette) {
      this.stageRoot.remove(this.cassette.root);
      this.cassette.dispose();
      this.cassette = null;
    }
  }

  /** Show the interactive 3D 5-Cassette Booster Caddy on the Home stage */
  showBooster({ style = 'navy', isGodPack = false } = {}) {
    this._clearStage();
    this.mode = 'booster';
    this.booster = new BoosterCase3D({ style, isGodPack });
    this.stageRoot.add(this.booster.root);

    this.rotX = 0.42;
    this.rotY = -0.42;
    this.targetRotX = 0.42;
    this.targetRotY = -0.42;
    this.velX = 0;
    this.velY = 0;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = 0.2;
    this.raritySpot.intensity = isGodPack ? 1.8 : 0.4;
    this.raritySpot.color.set(isGodPack ? '#FFD43B' : '#4E8EFF');
    this.resize();
  }

  /** Play the full 3D Booster Clamshell Opening + 5 Mystery Tapes Cascade (ZERO rarity spoiler!) */
  async playBoosterUnboxing(tapes, { isGodPack = false, onTapePop = null, onLatch = null, onReveal = null } = {}) {
    if (!this.booster) return;
    this.mode = 'opening';
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;

    // Frame the booster at a dramatic 3/4 unboxing angle facing the viewer
    this.targetRotX = 0.34;
    this.targetRotY = -0.14;
    this.targetZoom = 1.06;
    this.targetStageOffsetY = -0.25;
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
      this.booster.popTapeSlot(i, 1.42 + (i === 2 ? 0.18 : 0), fanOffsets[i]);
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
  showCassette(tape, { direction = 0, rarityGlow = '#9B5CFF' } = {}) {
    this._clearStage();
    this.mode = 'inspect';
    this.cassette = new Cassette3D(tape);
    this.stageRoot.add(this.cassette.root);

    this.swapProgress = direction === 0 ? 1 : 0;
    this.swapDir = direction || 1;

    // Slight heroic 3/4 showcase tilt so the polycarbonate depth & bevels catch light immediately
    this.targetRotX = 0.08;
    this.targetRotY = -0.26;
    if (direction !== 0) {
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
    this.raritySpot.intensity = 1.1;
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
    if (this.cassette) {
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
    this.raritySpot.intensity = 1.15;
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
    this.targetRotX = 0.08;
    this.targetRotY = -0.24;
    this.targetStageOffsetY = 0.28;
  }

  /**
   * STEP 2 -> STEP 3 (VIDEO PLAYBACK):
   * From ANY arbitrary 3D rotation of the bare extracted cassette, lock 3D input and
   * smoothly flip/align its embedded 9:16 monitor back face dead-flat facing the viewer!
   */
  async alignBareCassetteForPlayback({ onFlip = null } = {}) {
    if (!this.cassette) return;
    this.mode = 'playing_locked';
    this.isDragging = false;
    this.velX = 0;
    this.velY = 0;

    this.rotY = normalizeAngle(this.rotY);
    this.rotX = normalizeAngle(this.rotX);

    // Choose shortest path to exact back-facing (±Math.PI) so front -> flips 180°, back -> straightens cleanly
    const targetBackY = this.rotY < 0 ? -Math.PI : Math.PI;
    this.targetRotX = 0;
    this.targetRotY = targetBackY;
    this.targetZoom = 1.04;
    this.targetStageOffsetY = 0;

    this.cassette.setSpinSpeed(6.5);
    onFlip?.();

    const wait = (ms) => new Promise((r) => setTimeout(r, this.reducedMotion ? 20 : ms));
    await wait(420);

    // Lock exact flat face-forward zero tilt
    this.rotX = 0;
    this.rotY = targetBackY;
    this.stageRoot.rotation.set(0, targetBackY, 0);
  }

  /**
   * STEP 3 -> STEP 2 (EJECT):
   * Mark bare cassette WATCHED (grey tab + tape wound to right reel),
   * flip it back to its handwritten front label, and re-enable 360° bare-cassette manipulation!
   */
  async returnFromPlaybackToBareCassette(markWatched = true, { onFlipBack = null } = {}) {
    if (!this.cassette) return;
    const wait = (ms) => new Promise((r) => setTimeout(r, this.reducedMotion ? 20 : ms));

    if (markWatched) {
      this.cassette.setWatched(true);
    }

    this.cassette.setSpinSpeed(0.35);
    this.rotY = normalizeAngle(this.rotY);
    this.targetRotX = 0.06;
    this.targetRotY = -0.22;
    this.targetZoom = 1.0;
    this.targetStageOffsetY = 0.28;
    onFlipBack?.();

    await wait(360);
    this.mode = 'inspect';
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
    if (!this.isDragging && (this.mode === 'booster' || this.mode === 'inspect')) {
      this.targetRotY += this.velY;
      this.targetRotX = THREE.MathUtils.clamp(
        this.targetRotX + this.velX,
        this.mode === 'booster' ? -0.45 : -1.15,
        this.mode === 'booster' ? 1.05 : 1.15,
      );
      this.velX *= Math.pow(0.06, dt);
      this.velY *= Math.pow(0.06, dt);
      if (Math.abs(this.velX) < 0.0001) this.velX = 0;
      if (Math.abs(this.velY) < 0.0001) this.velY = 0;
    }

    // Smooth rotational & positional damping
    const rotK = this.mode === 'playing_locked' ? Math.min(1, dt * 14) : Math.min(1, dt * 11);
    this.rotX += (this.targetRotX - this.rotX) * rotK;
    this.rotY += (this.targetRotY - this.rotY) * rotK;
    this.zoomScale += (this.targetZoom - this.zoomScale) * Math.min(1, dt * 9);
    this.stageOffsetY += (this.targetStageOffsetY - this.stageOffsetY) * Math.min(1, dt * 8);

    // Subtle studio levitation only when NOT locked for flat video playback
    const floatY =
      this.mode === 'playing_locked' || this.reducedMotion
        ? 0
        : Math.sin(this._elapsed * 1.9) * (this.mode === 'booster' ? 0.06 : 0.045);

    const idleYaw =
      this.mode === 'booster' && !this.isDragging && !this.reducedMotion
        ? Math.sin(this._elapsed * 0.7) * 0.07
        : 0;

    // Cassette swap slide-in easing
    let swapOffsetX = 0;
    if (this.swapProgress < 1) {
      this.swapProgress = Math.min(1, this.swapProgress + dt * 4.5);
      const ease = 1 - Math.pow(1 - this.swapProgress, 3);
      swapOffsetX = (1 - ease) * this.swapDir * 1.45;
    }

    this.stageRoot.position.set(swapOffsetX, this.stageOffsetY + floatY, 0);
    this.stageRoot.rotation.set(this.rotX, this.rotY + idleYaw, 0);
    this.stageRoot.scale.setScalar(this.zoomScale);

    // Smooth camera distance update
    if (this.baseCamZ) {
      this.camera.position.z += (this.baseCamZ - this.camera.position.z) * Math.min(1, dt * 6);
    }

    // Update active 3D entity
    if (this.booster) {
      this.booster.update(dt);
    }
    if (this.cassette) {
      this.cassette.update(dt, this._elapsed, this.rotX, this.rotY);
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
    window.removeEventListener('resize', this._onResize);
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    this._clearStage();
    this.renderer.dispose();
  }
}
