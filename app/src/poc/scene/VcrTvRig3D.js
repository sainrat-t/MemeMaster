/**
 * VcrTvRig3D — Procedural 3D Village Magnétoscope + Minimalist Cinema Projector + Cinema Screen
 *
 * Clean, sculptural toy-vinyl aesthetic aligned with the Village Cinema DA (b3.html & villageMaterials):
 *   - Compact, uncluttered magnétoscope (cream pearl body, slate lid, simple wooden trim)
 *   - Simplified iconic village cinema projector (clean rounded slate body, twin minimalist spinning
 *     film reels, simple lens barrel projecting a symmetrical warm golden volumetric beam)
 *   - Clean 16:9 village cinema screen with smooth scalloped terracotta valance & animated curtains
 *
 * Exposes exact world-space corner markers for the 16:9 cinema screen & magnétoscope button bay.
 */

import * as THREE from 'three';
import {
  RoundedBoxGeometry,
  TOY_OUTLINE_DEFAULT,
  createSmoothOutlineGeometry,
  createToyOutlineMaterial,
} from './cassetteToyBuilder.js';

export const VCR_FRONT_Z = 1.08;
export const TV_SCREEN_W = 3.24;
export const TV_SCREEN_H = 1.82; // 16:9 cinema screen
export const TV_SCREEN_CY = 1.48;
export const RIG_CENTER_Y = 0.34;
export const RIG_TOTAL_H = 4.74;
export const RIG_TOTAL_W = 3.74;

const OUTLINE_COLOR = TOY_OUTLINE_DEFAULT; // '#543728'

function createVcrLcdTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { canvas, tex };
}

function paintVcrLcd(canvas, tex, text = '--:--', active = false, accentColor = '#ffe9a8') {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#232c3d';
  ctx.fillRect(0, 0, 256, 80);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 42px "VT323", "Fredoka", monospace';
  if (active) {
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 8;
    ctx.fillStyle = accentColor;
  } else {
    ctx.fillStyle = '#60708a';
  }
  ctx.fillText(String(text || '--:--'), 128, 42, 232);
  ctx.restore();

  tex.needsUpdate = true;
}

function createDustSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 250, 224, 1.0)');
  g.addColorStop(0.45, 'rgba(255, 233, 168, 0.65)');
  g.addColorStop(1.0, 'rgba(255, 233, 168, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Symmetrical volumetric golden projector light fan shader (computed in local coordinates
 * to avoid trapezoid UV diagonal seams).
 */
function createProjectorBeamMaterial(bottomW, topW, height) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColorCore: { value: new THREE.Color('#fff6d8') },
      uColorEdge: { value: new THREE.Color('#f7c96d') },
      uBottomHalfW: { value: bottomW * 0.5 },
      uTopHalfW: { value: topW * 0.5 },
      uHeight: { value: height },
      uIntensity: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vLocalPos;
      uniform vec3 uColorCore;
      uniform vec3 uColorEdge;
      uniform float uBottomHalfW;
      uniform float uTopHalfW;
      uniform float uHeight;
      uniform float uIntensity;
      uniform float uTime;

      void main() {
        if (uIntensity <= 0.002) discard;

        float fracY = clamp(vLocalPos.y / max(0.001, uHeight), 0.0, 1.0);
        float halfW = mix(uBottomHalfW, uTopHalfW, fracY);
        float distFromCenter = abs(vLocalPos.x) / max(0.001, halfW);

        float horizSoft = pow(clamp(1.0 - distFromCenter, 0.0, 1.0), 1.45);
        float startFade = smoothstep(0.0, 0.05, fracY);
        float endFade = smoothstep(1.0, 0.56, fracY);
        float density = mix(0.86, 0.30, fracY);

        float flicker = 0.95 + 0.05 * sin(uTime * 18.0) * cos(uTime * 6.7);
        vec3 col = mix(uColorEdge, uColorCore, horizSoft * (1.0 - fracY * 0.35));
        float alpha = horizSoft * startFade * endFade * density * flicker * uIntensity * 0.54;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.64));
      }
    `,
  });
}

function createProjectorBeamGeometry(bottomW, topW, height, zShift) {
  const positions = [];
  const indices = [];

  const addFanPlane = (zOffset, widthScale) => {
    const baseIdx = positions.length / 3;
    const bw = bottomW * widthScale * 0.5;
    const tw = topW * widthScale * 0.5;
    positions.push(
      -bw, 0, zOffset,
      bw, 0, zOffset,
      tw, height, zShift + zOffset,
      -tw, height, zShift + zOffset,
    );
    indices.push(
      baseIdx, baseIdx + 1, baseIdx + 2,
      baseIdx, baseIdx + 2, baseIdx + 3,
    );
  };

  addFanPlane(0.0, 1.0);
  addFanPlane(0.05, 0.88);
  addFanPlane(-0.05, 0.92);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class VcrTvRig3D {
  constructor() {
    this.root = new THREE.Group();
    this.root.visible = false;
    this._disposables = [];

    this.vcrGroup = new THREE.Group();
    this.projectorGroup = new THREE.Group();
    this.tvGroup = new THREE.Group();
    this.screenGroup = this.tvGroup;

    this.root.add(this.vcrGroup);
    this.root.add(this.projectorGroup);
    this.root.add(this.tvGroup);

    this.flapPivot = null;
    this.vcrLedMat = null;
    this.tvLedMat = null;
    this._lcdCanvas = null;
    this._lcdTex = null;
    this._lastLcdKey = '';

    // Minimalist projector refs
    this._projectorBody = null;
    this._reelLeft = null;
    this._reelRight = null;
    this._lensGlassMat = null;
    this._beamMat = null;
    this._beamMesh = null;
    this._lensFlareMat = null;
    this._lensFlareMesh = null;
    this._dustPoints = null;
    this._dustMat = null;
    this._dustSeeds = [];
    this._projectorLight = null;

    // Cinema screen refs
    this._screenCanvasMat = null;
    this._leftCurtainPivot = null;
    this._rightCurtainPivot = null;

    // State
    this._vcrY = -3.6;
    this._tvY = 5.8;
    this._projectorRise = 0;
    this._projectorOn = false;
    this._reelSpeed = 0;
    this._beamIntensity = 0;
    this._curtainOpen = 0;
    this._flapOpen = 0;

    this._outlineMatThin = this._track(createToyOutlineMaterial(0.016, OUTLINE_COLOR));
    this._outlineMatMed = this._track(createToyOutlineMaterial(0.022, OUTLINE_COLOR));

    this._buildVcr();
    this._buildProjector();
    this._buildCinemaScreen();

    this.setVcrOffset(-3.6);
    this.setTvOffset(5.8);
    this.setProjectorRise(0);
    this.setCurtainOpen(0);
    this.setBeamIntensity(0);
    this.setFlapOpen(0);
    this.setVcrPower(false);
    this.setTvPower(false);
    this.setLcd('--:--', false);
  }

  _track(res) {
    this._disposables.push(res);
    return res;
  }

  _vinylMat(color, opts = {}) {
    return this._track(
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.85,
        metalness: 0.0,
        ...opts,
      }),
    );
  }

  _addOutlinedMesh(parent, geo, mat, { outline = 'med', pos = [0, 0, 0], rot = [0, 0, 0] } = {}) {
    this._track(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);

    if (outline) {
      const outGeo = this._track(createSmoothOutlineGeometry(geo));
      const outMat = outline === 'thin' ? this._outlineMatThin : this._outlineMatMed;
      mesh.add(new THREE.Mesh(outGeo, outMat));
    }

    parent.add(mesh);
    return mesh;
  }

  /**
   * 1. Compact, clean Village Magnétoscope
   * Two cohesive tones (warm pearl cream body + soft slate top lid) with understated slot & clean pill-button bay.
   */
  _buildVcr() {
    const vcrW = 3.54;
    const vcrH = 1.06;
    const vcrD = 2.16;
    const vcrCy = -1.39; // top at -0.86, bottom at -1.92
    const vcrCz = VCR_FRONT_Z - vcrD / 2;

    const creamMat = this._vinylMat(0xfaf8f2, { roughness: 0.84 });
    const slateTopMat = this._vinylMat(0x4e5a6d, { roughness: 0.80 });
    const woodFootMat = this._vinylMat(0x7d5336, { roughness: 0.86 });
    const flapMat = this._vinylMat(0x3f4a5c, { roughness: 0.82 });
    const cavityMat = this._track(new THREE.MeshBasicMaterial({ color: 0x1b1626 }));

    // Main rounded pearl-cream body (recessed slightly behind front cheeks so slot is truly recessed)
    this._addOutlinedMesh(
      this.vcrGroup,
      new RoundedBoxGeometry(vcrW, vcrH - 0.14, vcrD - 0.14, 4, 0.08),
      creamMat,
      { outline: 'med', pos: [0, vcrCy - 0.07, vcrCz - 0.07] },
    );

    // Rounded slate top lid (matches projector palette cleanly)
    this._addOutlinedMesh(
      this.vcrGroup,
      new RoundedBoxGeometry(vcrW + 0.02, 0.15, vcrD, 4, 0.055),
      slateTopMat,
      { outline: 'med', pos: [0, vcrCy + vcrH / 2 - 0.075, vcrCz] },
    );

    // Cassette slot geometry (centered at y = -1.07, w = 2.16, h = 0.27)
    const slotW = 2.16;
    const slotH = 0.27;
    const slotY = -1.07;
    const sideW = (vcrW - slotW) / 2; // 0.69

    // Left & right cream faceplate cheeks around the slot
    this._addOutlinedMesh(
      this.vcrGroup,
      new RoundedBoxGeometry(sideW, slotH + 0.08, 0.16, 3, 0.035),
      creamMat,
      { outline: 'thin', pos: [-(slotW / 2 + sideW / 2), slotY, VCR_FRONT_Z - 0.07] },
    );
    this._addOutlinedMesh(
      this.vcrGroup,
      new RoundedBoxGeometry(sideW, slotH + 0.08, 0.16, 3, 0.035),
      creamMat,
      { outline: 'thin', pos: [slotW / 2 + sideW / 2, slotY, VCR_FRONT_Z - 0.07] },
    );

    // Lower cream faceplate housing the 3 pill controls cleanly (no heavy dark box cutout)
    const lowerFaceH = 0.68;
    this._addOutlinedMesh(
      this.vcrGroup,
      new RoundedBoxGeometry(vcrW, lowerFaceH, 0.16, 4, 0.055),
      creamMat,
      { outline: 'thin', pos: [0, -1.58, VCR_FRONT_Z - 0.07] },
    );

    // Deep slot cavity
    const slotCavity = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(slotW, slotH, 0.16)),
      cavityMat,
    );
    slotCavity.position.set(0, slotY, VCR_FRONT_Z - 0.08);
    this.vcrGroup.add(slotCavity);

    // Clean hinged slate flap inside slot
    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, slotY + slotH / 2 - 0.01, VCR_FRONT_Z - 0.015);
    const flapMesh = new THREE.Mesh(
      this._track(new RoundedBoxGeometry(slotW - 0.04, slotH - 0.03, 0.028, 2, 0.01)),
      flapMat,
    );
    flapMesh.position.set(0, -(slotH - 0.03) / 2, 0);
    flapPivot.add(flapMesh);
    this.flapPivot = flapPivot;
    this.vcrGroup.add(flapPivot);

    // Simple village green pilot dot on left cheek
    this.vcrLedMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0x9aa3b2,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.32,
      }),
    );
    const vcrLed = new THREE.Mesh(
      this._track(new THREE.SphereGeometry(0.045, 14, 12)),
      this.vcrLedMat,
    );
    vcrLed.scale.set(1, 1, 0.55);
    vcrLed.position.set(-1.44, slotY, VCR_FRONT_Z + 0.012);
    this.vcrGroup.add(vcrLed);

    // Clean compact counter display on right cheek
    const { canvas, tex } = createVcrLcdTexture();
    this._lcdCanvas = canvas;
    this._lcdTex = this._track(tex);
    const lcdMesh = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(0.52, 0.19)),
      this._track(new THREE.MeshBasicMaterial({ map: this._lcdTex })),
    );
    lcdMesh.position.set(1.42, slotY, VCR_FRONT_Z + 0.012);
    this.vcrGroup.add(lcdMesh);

    // Simple low wooden feet
    const footGeo = this._track(new THREE.CylinderGeometry(0.13, 0.15, 0.07, 14));
    [
      [-1.34, -1.95, VCR_FRONT_Z - 0.34],
      [1.34, -1.95, VCR_FRONT_Z - 0.34],
      [-1.34, -1.95, VCR_FRONT_Z - 1.80],
      [1.34, -1.95, VCR_FRONT_Z - 1.80],
    ].forEach(([fx, fy, fz]) => {
      const f = new THREE.Mesh(footGeo, woodFootMat);
      f.position.set(fx, fy, fz);
      this.vcrGroup.add(f);
    });
  }

  /**
   * 2. Minimalist Iconic Village Cinema Projector (directly inspired by b3.html!)
   * Just 4 clean shapes: simple stand, smooth rounded slate body, twin clean spinning reels,
   * and a single clean upward lens shooting the symmetrical golden light cone.
   */
  _buildProjector() {
    const projZ = VCR_FRONT_Z - 0.52;

    const slateBodyMat = this._vinylMat(0x5a6475, { roughness: 0.80 });
    const slateDarkMat = this._vinylMat(0x3f4a5c, { roughness: 0.82 });
    const slateDeepMat = this._vinylMat(0x2b3d59, { roughness: 0.78 });
    const reelAccentMat = this._vinylMat(0xe9e3da, { roughness: 0.84 });

    this._projectorBody = new THREE.Group();
    this._projectorBody.position.set(0, -0.86, projZ);
    this.projectorGroup.add(this._projectorBody);

    const chassis = new THREE.Group();
    chassis.scale.setScalar(0.84);
    this._projectorBody.add(chassis);

    // 1. Simple clean foot & neck (2 primitives)
    this._addOutlinedMesh(
      chassis,
      new THREE.CylinderGeometry(0.24, 0.30, 0.06, 20),
      slateDarkMat,
      { outline: 'thin', pos: [0, 0.03, 0] },
    );
    this._addOutlinedMesh(
      chassis,
      new THREE.CylinderGeometry(0.10, 0.11, 0.14, 16),
      slateDarkMat,
      { outline: 'thin', pos: [0, 0.12, 0] },
    );

    // 2. Smooth, uncluttered rounded slate projector body (1 primitive!)
    this._addOutlinedMesh(
      chassis,
      new RoundedBoxGeometry(0.84, 0.40, 0.44, 4, 0.11),
      slateBodyMat,
      { outline: 'med', pos: [0, 0.36, 0] },
    );

    // 3. Two clean, graphic village film reels (like b3.html: dark disc + 3 simple cream dots)
    const buildSimpleReel = (radius = 0.22) => {
      const reel = new THREE.Group();

      const discGeo = new THREE.CylinderGeometry(radius, radius, 0.068, 26);
      discGeo.rotateX(Math.PI / 2);
      this._addOutlinedMesh(reel, discGeo, slateDarkMat, { outline: 'thin' });

      // 3 simple cream dots (directly matching the clean b3.html projector silhouette)
      const dotGeo = this._track(new THREE.CylinderGeometry(radius * 0.19, radius * 0.19, 0.076, 14));
      dotGeo.rotateX(Math.PI / 2);
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3 + Math.PI / 2;
        const dot = new THREE.Mesh(dotGeo, reelAccentMat);
        dot.position.set(Math.cos(ang) * radius * 0.48, Math.sin(ang) * radius * 0.48, 0);
        reel.add(dot);
      }

      // Small clean center axle dot
      const hubGeo = this._track(new THREE.CylinderGeometry(radius * 0.14, radius * 0.14, 0.082, 14));
      hubGeo.rotateX(Math.PI / 2);
      reel.add(new THREE.Mesh(hubGeo, slateBodyMat));

      return reel;
    };

    this._reelLeft = buildSimpleReel(0.225);
    this._reelLeft.position.set(-0.27, 0.70, -0.02);
    chassis.add(this._reelLeft);

    this._reelRight = buildSimpleReel(0.21);
    this._reelRight.position.set(0.27, 0.69, -0.02);
    chassis.add(this._reelRight);

    // 4. Single clean upward-angled lens barrel + glowing glass
    const lensGroup = new THREE.Group();
    lensGroup.position.set(0, 0.48, 0.18);
    lensGroup.rotation.x = 0.24;
    chassis.add(lensGroup);

    this._addOutlinedMesh(
      lensGroup,
      new THREE.CylinderGeometry(0.14, 0.115, 0.20, 20),
      slateDeepMat,
      { outline: 'thin', pos: [0, 0.08, 0] },
    );

    this._lensGlassMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0x3b485c,
        emissive: 0xfff2c2,
        emissiveIntensity: 0.0,
        roughness: 0.18,
      }),
    );
    const lensGlass = new THREE.Mesh(
      this._track(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 18)),
      this._lensGlassMat,
    );
    lensGlass.position.set(0, 0.175, 0);
    lensGroup.add(lensGlass);

    // Warm lamp PointLight
    this._projectorLight = new THREE.PointLight(0xffe4a0, 0, 5.2, 1.5);
    this._projectorLight.position.set(0, 0.78, 0.34);
    this._projectorBody.add(this._projectorLight);

    // Soft glowing lens flare right at lens aperture
    const dustTex = this._track(createDustSpriteTexture());
    this._lensFlareMat = this._track(
      new THREE.MeshBasicMaterial({
        map: dustTex,
        color: 0xfff8dc,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this._lensFlareMesh = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(0.46, 0.46)),
      this._lensFlareMat,
    );
    this._lensFlareMesh.position.set(0, 0.56, 0.24);
    this._lensFlareMesh.renderOrder = 8;
    this._lensFlareMesh.visible = false;
    this._projectorBody.add(this._lensFlareMesh);

    // Symmetrical 3D Volumetric Golden Projector Light Cone
    const beamBottomW = 0.22;
    const beamTopW = TV_SCREEN_W * 1.0;
    const beamHeight = 1.06;
    this._beamMat = this._track(createProjectorBeamMaterial(beamBottomW, beamTopW, beamHeight));
    const beamGeo = this._track(
      createProjectorBeamGeometry(beamBottomW, beamTopW, beamHeight, 0.28),
    );
    this._beamMesh = new THREE.Mesh(beamGeo, this._beamMat);
    this._beamMesh.position.set(0, 0.54, 0.22);
    this._beamMesh.renderOrder = 6;
    this._beamMesh.visible = false;
    this._projectorBody.add(this._beamMesh);

    // Delicate floating golden dust motes inside the cone (b3.html detail)
    const dustCount = 24;
    const dustPos = new Float32Array(dustCount * 3);
    this._dustSeeds = [];
    for (let i = 0; i < dustCount; i++) {
      const fracY = (i + 0.5) / dustCount;
      const spreadX = THREE.MathUtils.lerp(0.14, TV_SCREEN_W * 0.42, fracY);
      const laneX = (((i * 73) % 100) / 100 - 0.5) * 2 * spreadX;
      const zOff = 0.24 + fracY * 0.24 + (((i * 37) % 100) / 100 - 0.5) * 0.12;
      this._dustSeeds.push({
        baseX: laneX,
        baseY: 0.62 + fracY * 0.72,
        baseZ: zOff,
        speed: 0.45 + ((i * 29) % 100) * 0.008,
        phase: i * 1.37,
        ampX: 0.045 + ((i * 19) % 10) * 0.006,
      });
      dustPos[i * 3] = laneX;
      dustPos[i * 3 + 1] = 0.62 + fracY * 0.72;
      dustPos[i * 3 + 2] = zOff;
    }
    const dustGeo = this._track(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this._dustMat = this._track(
      new THREE.PointsMaterial({
        map: dustTex,
        color: 0xfff6d8,
        size: 0.095,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this._dustPoints = new THREE.Points(dustGeo, this._dustMat);
    this._dustPoints.renderOrder = 7;
    this._dustPoints.visible = false;
    this._projectorBody.add(this._dustPoints);
  }

  /**
   * 3. Clean Village Cinema Screen & Animated Terracotta Velvet Curtains (b3.html Salle 3)
   * Pure silhouette: plum frame, smooth scalloped terracotta valance, 3-pleat curtains, simple wood ledge.
   */
  _buildCinemaScreen() {
    const frameW = 3.66;
    const frameH = 2.06;
    const frameD = 0.50;
    const screenCy = TV_SCREEN_CY;
    const frameCz = VCR_FRONT_Z - frameD / 2;

    const plumHousingMat = this._vinylMat(0x2b2340, { roughness: 0.86 });
    const curtainLightMat = this._vinylMat(0xd86f54, { roughness: 0.86 });
    const curtainDarkMat = this._vinylMat(0xb85a43, { roughness: 0.88 });
    const valanceMat = this._vinylMat(0xc4583f, { roughness: 0.85 });
    const woodApronMat = this._vinylMat(0x7d5336, { roughness: 0.85 });

    // Clean deep-plum cinema proscenium frame
    this._addOutlinedMesh(
      this.tvGroup,
      new RoundedBoxGeometry(frameW, frameH, frameD, 4, 0.08),
      plumHousingMat,
      { outline: 'med', pos: [0, screenCy, frameCz] },
    );

    // 16:9 Cinema Canvas Plane
    this._screenCanvasMat = this._track(
      new THREE.MeshStandardMaterial({
        color: 0x262033,
        emissive: 0xffe9b5,
        emissiveIntensity: 0.0,
        roughness: 0.92,
      }),
    );
    const canvasPlane = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(TV_SCREEN_W, TV_SCREEN_H)),
      this._screenCanvasMat,
    );
    canvasPlane.position.set(0, screenCy, VCR_FRONT_Z + 0.014);
    this.tvGroup.add(canvasPlane);

    // Animated soft pleated terracotta curtains (3 clean pleats per wing, zero rigid brass bars)
    const curtainH = TV_SCREEN_H + 0.14;
    const closedW = 1.84;
    const pleatCount = 3;
    const pleatW = closedW / pleatCount;

    const buildCurtainWing = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 1.84, screenCy, VCR_FRONT_Z + 0.055);

      const dir = -side;
      const pleatGeo = this._track(new THREE.CylinderGeometry(pleatW * 0.56, pleatW * 0.54, curtainH, 12));

      for (let i = 0; i < pleatCount; i++) {
        const cx = dir * (pleatW * (i + 0.5));
        const mat = i % 2 === 0 ? curtainLightMat : curtainDarkMat;
        const pleat = new THREE.Mesh(pleatGeo, mat);
        pleat.scale.set(1.0, 1.0, 0.28);
        pleat.position.set(cx, 0, i % 2 === 0 ? 0.01 : -0.008);
        pivot.add(pleat);
      }

      return pivot;
    };

    this._leftCurtainPivot = buildCurtainWing(-1);
    this._rightCurtainPivot = buildCurtainWing(1);
    this.tvGroup.add(this._leftCurtainPivot);
    this.tvGroup.add(this._rightCurtainPivot);

    // Clean scalloped terracotta top valance (like b3.html, no cluttered bulbs or finials)
    const valanceY = screenCy + TV_SCREEN_H / 2 + 0.15;
    const valanceW = RIG_TOTAL_W;

    this._addOutlinedMesh(
      this.tvGroup,
      new RoundedBoxGeometry(valanceW, 0.18, 0.20, 3, 0.055),
      valanceMat,
      { outline: 'med', pos: [0, valanceY + 0.02, VCR_FRONT_Z + 0.05] },
    );

    const scallopCount = 8;
    const scallopStep = (valanceW - 0.28) / (scallopCount - 1);
    const scallopGeo = this._track(new THREE.SphereGeometry(0.22, 14, 10));
    for (let i = 0; i < scallopCount; i++) {
      const sx = -(valanceW - 0.28) / 2 + i * scallopStep;
      const sc = new THREE.Mesh(scallopGeo, valanceMat);
      sc.scale.set(1.12, 0.56, 0.45);
      sc.position.set(sx, valanceY - 0.075, VCR_FRONT_Z + 0.075);
      this.tvGroup.add(sc);
    }

    // Simple warm walnut stage ledge beneath screen
    const apronY = screenCy - TV_SCREEN_H / 2 - 0.07;
    this._addOutlinedMesh(
      this.tvGroup,
      new RoundedBoxGeometry(RIG_TOTAL_W, 0.11, 0.40, 3, 0.038),
      woodApronMat,
      { outline: 'med', pos: [0, apronY, VCR_FRONT_Z - 0.04] },
    );
  }

  setVisible(visible) {
    this.root.visible = Boolean(visible);
  }

  setVcrOffset(yOffset) {
    this._vcrY = yOffset;
    this.vcrGroup.position.y = yOffset;
    this.projectorGroup.position.y = yOffset;
  }

  setTvOffset(yOffset) {
    this._tvY = yOffset;
    this.tvGroup.position.y = yOffset;
  }

  setProjectorRise(progress) {
    this._projectorRise = progress;
    if (!this._projectorBody) return;
    const p = Math.max(0, progress);
    this.projectorGroup.visible = p > 0.015;
    const s = THREE.MathUtils.clamp(p, 0.001, 1.12);
    this._projectorBody.scale.set(
      THREE.MathUtils.lerp(0.65, 1.0, Math.min(1, p)),
      s,
      THREE.MathUtils.lerp(0.65, 1.0, Math.min(1, p)),
    );
    this._projectorBody.position.y = THREE.MathUtils.lerp(-1.22, -0.86, p);
  }

  setCurtainOpen(progress) {
    this._curtainOpen = THREE.MathUtils.clamp(progress, 0, 1);
    const wingScaleX = THREE.MathUtils.lerp(1.0, 0.12, this._curtainOpen);
    const wingScaleZ = THREE.MathUtils.lerp(1.0, 1.4, this._curtainOpen);
    if (this._leftCurtainPivot) {
      this._leftCurtainPivot.scale.set(wingScaleX, 1, wingScaleZ);
    }
    if (this._rightCurtainPivot) {
      this._rightCurtainPivot.scale.set(wingScaleX, 1, wingScaleZ);
    }
  }

  setBeamIntensity(intensity) {
    this._beamIntensity = THREE.MathUtils.clamp(intensity, 0, 1);
    const on = this._beamIntensity > 0.01;

    if (this._beamMesh && this._beamMat) {
      this._beamMesh.visible = on;
      this._beamMat.uniforms.uIntensity.value = this._beamIntensity;
    }
    if (this._lensFlareMesh && this._lensFlareMat) {
      this._lensFlareMesh.visible = on;
      this._lensFlareMat.opacity = this._beamIntensity * 0.85;
    }
    if (this._dustPoints && this._dustMat) {
      this._dustPoints.visible = on;
      this._dustMat.opacity = this._beamIntensity * 0.82;
    }
    if (this._lensGlassMat) {
      this._lensGlassMat.color.setHex(on ? 0xfff8de : 0x3b485c);
      this._lensGlassMat.emissiveIntensity = this._beamIntensity * 2.4;
    }
    if (this._projectorLight) {
      this._projectorLight.intensity = this._beamIntensity * 2.0;
    }
    if (this._screenCanvasMat) {
      this._screenCanvasMat.emissiveIntensity = this._beamIntensity * 0.42;
    }
  }

  setFlapOpen(progress) {
    this._flapOpen = THREE.MathUtils.clamp(progress, 0, 1);
    if (this.flapPivot) {
      this.flapPivot.rotation.x = this._flapOpen * Math.PI * 0.48;
    }
  }

  setVcrPower(on) {
    if (!this.vcrLedMat) return;
    if (on) {
      this.vcrLedMat.color.setHex(0x7bc952);
      this.vcrLedMat.emissive.setHex(0x7bc952);
      this.vcrLedMat.emissiveIntensity = 1.5;
    } else {
      this.vcrLedMat.color.setHex(0x9aa3b2);
      this.vcrLedMat.emissive.setHex(0x000000);
      this.vcrLedMat.emissiveIntensity = 0;
    }
  }

  setProjectorPower(on) {
    this._projectorOn = Boolean(on);
  }

  setTvPower(on) {
    this.setProjectorPower(on);
  }

  setLcd(text = '--:--', active = false, accentColor = '#ffe9a8') {
    const key = `${text}|${active}|${accentColor}`;
    if (key === this._lastLcdKey) return;
    this._lastLcdKey = key;
    if (this._lcdCanvas && this._lcdTex) {
      paintVcrLcd(this._lcdCanvas, this._lcdTex, text, active, accentColor);
    }
  }

  update(dt, elapsed = 0) {
    if (!this.root.visible) return;

    const targetSpeed = this._projectorOn ? 2.75 : 0;
    const accel = this._projectorOn ? 4.5 : 6.0;
    this._reelSpeed += (targetSpeed - this._reelSpeed) * Math.min(1, dt * accel);

    if (this._reelSpeed > 0.005) {
      if (this._reelLeft) this._reelLeft.rotation.z -= dt * this._reelSpeed;
      if (this._reelRight) this._reelRight.rotation.z -= dt * this._reelSpeed * 1.1;
    }

    if (this._beamMat && this._beamIntensity > 0.01) {
      this._beamMat.uniforms.uTime.value = elapsed;
    }

    if (this._dustPoints && this._dustPoints.visible && this._dustSeeds.length > 0) {
      const posAttr = this._dustPoints.geometry.attributes.position;
      for (let i = 0; i < this._dustSeeds.length; i++) {
        const s = this._dustSeeds[i];
        const driftX = Math.sin(elapsed * s.speed + s.phase) * s.ampX;
        const driftY = Math.cos(elapsed * s.speed * 0.75 + s.phase * 1.3) * 0.04;
        posAttr.setXYZ(i, s.baseX + driftX, s.baseY + driftY, s.baseZ);
      }
      posAttr.needsUpdate = true;
    }
  }

  /**
   * Projects the 3D 16:9 village cinema screen rectangle and the compact magnétoscope pill-key bay
   * into exact CSS pixel coordinates relative to the WebGL canvas.
   */
  getProjectedRects(camera, canvasW, canvasH) {
    if (!camera || !canvasW || !canvasH) return null;
    this.root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);

    const proj = (localX, localY, localZ, group) => {
      const v = new THREE.Vector3(localX, localY, localZ).applyMatrix4(group.matrixWorld);
      v.project(camera);
      return {
        x: (v.x * 0.5 + 0.5) * canvasW,
        y: (-v.y * 0.5 + 0.5) * canvasH,
      };
    };

    const sZ = VCR_FRONT_Z + 0.022;
    const sTL = proj(-TV_SCREEN_W / 2, TV_SCREEN_CY + TV_SCREEN_H / 2, sZ, this.tvGroup);
    const sBR = proj(TV_SCREEN_W / 2, TV_SCREEN_CY - TV_SCREEN_H / 2, sZ, this.tvGroup);

    // Sleeker, well-proportioned pill button row centered inside the lower cream facade (-1.34 -> -1.80)
    const kZ = VCR_FRONT_Z + 0.018;
    const kTL = proj(-1.58, -1.35, kZ, this.vcrGroup);
    const kBR = proj(1.58, -1.80, kZ, this.vcrGroup);

    return {
      screen: {
        left: sTL.x,
        top: sTL.y,
        width: Math.max(0, sBR.x - sTL.x),
        height: Math.max(0, sBR.y - sTL.y),
      },
      keys: {
        left: kTL.x,
        top: kTL.y,
        width: Math.max(0, kBR.x - kTL.x),
        height: Math.max(0, kBR.y - kTL.y),
      },
    };
  }

  dispose() {
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this._disposables = [];
  }
}
