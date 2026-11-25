/**
 * True-to-Reference 3D Collector Norelco Jewel Case ("La Case") + Extractable Mini-Cassette
 *
 * Design Architecture:
 *  - OUTER JEWEL CASE ("la case") = Explicit 3D finish/material (Standard, Foil, Prisma, Gold 24K,
 *    Glitch 1-of-1, Halloween, Winter, Neon 90s) + Collector/Seasonal Stickers + Back J-Card.
 *  - INNER MINI-CASSETTE = 7-Tier Rarity Shell Color (Common -> Iconic) + Handwritten Label
 *    + 3D Spinning Reels + Embedded 9:16 Camcorder Screen on its back face.
 */

import * as THREE from 'three';
import { RARITIES } from '../catalog.js?v=15';
import {
  createCaseStickerOverlayTexture,
  createFrontLabelTexture,
  createCassetteBackScreenTexture,
  createShellFooterTexture,
  createSpineTexture,
  createBackJCardTexture,
} from './CassetteTextures.js?v=15';

export const CASE_W = 2.28;
export const CASE_H = 3.46;
export const CASE_D = 0.46;
const WALL_T = 0.048;

const TAPE_W = 2.02;
const TAPE_H = 3.04;
const TAPE_D = 0.24;

function addEdgeLines(mesh, opacity = 0.45, color = 0xffffff) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, 28);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  mesh.add(line);
  return line;
}

const HOLO_SHADER_MODE = {
  foil: 1.0,
  prisma: 2.0,
  gold: 3.0,
  glitch: 4.0,
  halloween: 5.0,
  winter: 6.0,
  neon90s: 7.0,
};

/**
 * Dynamic holographic / chrome / 24K gold / glitch / seasonal reflection shader applied
 * directly to the OUTER JEWEL CASE LID & BACK PLATE so every finish is unmistakable without text stickers!
 */
function createCaseHoloShader(holo) {
  const mode = HOLO_SHADER_MODE[holo] || 1.0;

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTilt: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
      uMode: { value: mode },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec2 uTilt;
      uniform float uTime;
      uniform float uMode;

      vec3 rainbow(float t) {
        return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
      }

      float hash(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      void main() {
        float diag = vUv.x * 0.8 + vUv.y * 0.55;
        float shift = uTilt.x * 0.72 - uTilt.y * 0.48 + sin(uTime * 0.85) * 0.05;

        float sweep1 = exp(-pow((fract(diag + shift) - 0.5) * 5.2, 2.0));
        float sweep2 = exp(-pow((fract(diag * 1.75 - shift * 0.9 + 0.32) - 0.5) * 7.2, 2.0)) * 0.52;
        float spark = pow(max(0.0, sin(vUv.x * 55.0 + shift * 8.0) * sin(vUv.y * 85.0 - shift * 6.0)), 6.0) * 0.35;
        float energy = clamp(sweep1 + sweep2 + spark, 0.0, 1.0);

        float edge = max(
          smoothstep(0.42, 0.5, abs(vUv.x - 0.5)),
          smoothstep(0.44, 0.5, abs(vUv.y - 0.5))
        );

        vec3 col = vec3(1.0);
        float alpha = 0.0;

        if (uMode > 6.5) {
          // 7: NEON 90s — Electric cyan/lime edge refraction
          vec3 c1 = vec3(0.12, 1.0, 0.72);
          vec3 c2 = vec3(0.0, 0.85, 1.0);
          col = mix(c1, c2, 0.5 + 0.5 * sin(diag * 6.0 + shift * 4.0));
          alpha = energy * 0.32 + edge * 0.36;
        } else if (uMode > 5.5) {
          // 6: WINTER — Crystalline frost sparkles & icy sheen
          float iceSpark = pow(max(0.0, sin(vUv.x * 92.0 + shift * 10.0) * cos(vUv.y * 120.0 - shift * 8.0)), 8.0);
          col = mix(vec3(0.72, 0.94, 1.0), vec3(1.0, 1.0, 1.0), iceSpark);
          alpha = energy * 0.32 + iceSpark * 0.42 + edge * 0.3;
        } else if (uMode > 4.5) {
          // 5: HALLOWEEN — Eerie violet & pumpkin-orange edge mist
          float pulse = 0.5 + 0.5 * sin(uTime * 2.0 + vUv.y * 5.0);
          vec3 spooky = mix(vec3(0.58, 0.14, 1.0), vec3(1.0, 0.42, 0.05), pulse * 0.65);
          col = spooky;
          alpha = energy * 0.28 + edge * 0.44;
        } else if (uMode > 3.5) {
          // 4: GLITCH 1-OF-1 — Animated RGB scanlines, chromatic slice & neon cyber gleam
          float row = floor(vUv.y * 28.0);
          float tick = floor(uTime * 6.5);
          float glitchBand = step(0.84, hash(row + tick * 13.7));
          float scan = 0.5 + 0.5 * sin(vUv.y * 160.0 + uTime * 8.0);
          float rShift = exp(-pow((fract(diag + shift + 0.045) - 0.5) * 5.0, 2.0));
          float gShift = exp(-pow((fract(diag + shift) - 0.5) * 5.0, 2.0));
          float bShift = exp(-pow((fract(diag + shift - 0.045) - 0.5) * 5.0, 2.0));
          vec3 chroma = vec3(rShift * 1.15, gShift * 0.95, bShift * 1.25);
          vec3 cyber = mix(vec3(0.0, 0.98, 0.86), vec3(1.0, 0.08, 0.56), hash(row + tick * 3.1));
          col = mix(chroma, cyber, 0.48 + glitchBand * 0.52);
          alpha = clamp(energy * 0.42 + glitchBand * 0.36 + scan * 0.07 + edge * 0.32, 0.0, 0.72);
        } else if (uMode > 2.5) {
          // 3: 24K GOLD — Liquid gold + warm prismatic gleam
          vec3 gold = vec3(1.0, 0.86, 0.40);
          vec3 prism = rainbow(diag * 1.2 + shift * 1.4);
          col = mix(gold, prism, 0.25);
          alpha = clamp(energy * 0.48 + edge * 0.22, 0.0, 0.66);
        } else if (uMode > 1.5) {
          // 2: PRISMA — Full holographic rainbow spectrum
          col = rainbow(diag * 1.55 + shift * 1.45);
          alpha = clamp(energy * 0.52 + edge * 0.2, 0.0, 0.68);
        } else {
          // 1: FOIL — Crisp silver chrome metallic sweep
          col = vec3(0.92, 0.96, 1.0);
          alpha = clamp(energy * 0.42 + edge * 0.18, 0.0, 0.58);
        }

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Subtle animated pearlescent mother-of-pearl + 24K gold gleam applied directly
 * to the Iconic ceramic white cassette shell so it feels unmistakable even in a Standard case.
 */
function createIconicPearlShader() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTilt: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec2 uTilt;
      uniform float uTime;

      vec3 pearl(float t) {
        return 0.65 + 0.35 * cos(6.28318 * (t + vec3(0.0, 0.28, 0.58)));
      }

      void main() {
        float diag = vUv.x * 0.75 + vUv.y * 0.6;
        float shift = uTilt.x * 0.65 - uTilt.y * 0.45 + uTime * 0.14;
        float wave = exp(-pow((fract(diag + shift) - 0.5) * 4.2, 2.0));
        float rim = max(
          smoothstep(0.42, 0.5, abs(vUv.x - 0.5)),
          smoothstep(0.45, 0.5, abs(vUv.y - 0.5))
        );
        vec3 gold = vec3(1.0, 0.88, 0.48);
        vec3 irid = pearl(diag * 1.4 + shift * 1.1);
        vec3 col = mix(irid, gold, 0.45 + rim * 0.4);
        float alpha = clamp(wave * 0.24 + rim * 0.34, 0.0, 0.48);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export class Cassette3D {
  constructor(tape, { compact = false } = {}) {
    this.tape = tape;
    this.compact = compact;
    this.root = new THREE.Group();
    this.disposables = [];

    // Articulation state
    this.lidAngle = 0;
    this.targetLidAngle = 0;
    this.extractProgress = 0;
    this.targetExtractProgress = 0;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;
    this.caseRetreat = 0;
    this.targetCaseRetreat = 0;

    this.spinSpeed = 0.35;
    this.holoMaterials = [];
    this.caseHousingGroup = null;
    this.lidPivot = null;
    this.tapeGroup = null;
    this.leftReelGroup = null;
    this.rightReelGroup = null;
    this.leftTapePack = null;
    this.rightTapePack = null;
    this.writeTabMesh = null;

    this._build();
  }

  _track(item) {
    this.disposables.push(item);
    return item;
  }

  _build() {
    const rarity = RARITIES[this.tape.rarity] || RARITIES.common;
    const holo = this.tape.holo || 'none';
    const isLost = Boolean(this.tape.lost);

    // Explicit Case Finish flags (material & shader speak for themselves!)
    const isGoldCase = holo === 'gold';
    const isPrismaCase = holo === 'prisma';
    const isFoilCase = holo === 'foil';
    const isGlitchCase = holo === 'glitch';
    const isHalloweenCase = holo === 'halloween';
    const isWinterCase = holo === 'winter';
    const isNeonCase = holo === 'neon90s';
    const hasCaseHolo = holo !== 'none';

    const hasStickers =
      (Array.isArray(this.tape.stickers) && this.tape.stickers.length > 0) ||
      Boolean(this.tape.serial) ||
      Boolean(this.tape.earlyFrom) ||
      isLost;

    // -------------------------------------------------------------------------
    // 1. OUTER JEWEL CASE MATERIALS ("LA CASE")
    // -------------------------------------------------------------------------
    let casePaneColorHex = '#F4F8FF';
    let casePaneOpacity = 0.19;
    let casePaneRoughness = 0.06;
    let casePaneMetalness = 0.06;
    let edgeColorHex = 0xffffff;

    if (isGoldCase) {
      casePaneColorHex = '#FFF1BE';
      casePaneOpacity = 0.24;
      casePaneMetalness = 0.38;
      edgeColorHex = 0xffe88c;
    } else if (isGlitchCase) {
      casePaneColorHex = '#191D2B';
      casePaneOpacity = 0.3;
      casePaneMetalness = 0.48;
      edgeColorHex = 0x00f5d4;
    } else if (isHalloweenCase) {
      casePaneColorHex = '#241430';
      casePaneOpacity = 0.36;
      casePaneRoughness = 0.12;
      edgeColorHex = 0xff7b1c;
    } else if (isWinterCase) {
      casePaneColorHex = '#DDF7FF';
      casePaneOpacity = 0.34;
      casePaneRoughness = 0.24;
      edgeColorHex = 0x9ce8ff;
    } else if (isNeonCase) {
      casePaneColorHex = '#38FFD2';
      casePaneOpacity = 0.26;
      casePaneRoughness = 0.08;
      edgeColorHex = 0x52ff9a;
    } else if (isPrismaCase) {
      edgeColorHex = 0xf4d8ff;
    } else if (isFoilCase) {
      casePaneMetalness = 0.24;
      edgeColorHex = 0xeef5ff;
    }

    if (isLost) {
      casePaneColorHex = '#B5BAC4';
      casePaneOpacity = Math.max(casePaneOpacity, 0.34);
      casePaneRoughness = 0.38;
    }

    const casePaneMat = this._track(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(casePaneColorHex),
        transparent: true,
        opacity: casePaneOpacity,
        roughness: casePaneRoughness,
        metalness: casePaneMetalness,
        clearcoat: isLost ? 0.25 : 1.0,
        clearcoatRoughness: isLost ? 0.45 : isWinterCase ? 0.28 : 0.04,
        reflectivity: 1.0,
        ior: 1.49,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    let caseRimMat;
    if (isGoldCase) {
      caseRimMat = new THREE.MeshPhysicalMaterial({
        color: 0xe8c254,
        roughness: 0.15,
        metalness: 0.94,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
    } else if (isGlitchCase) {
      caseRimMat = new THREE.MeshPhysicalMaterial({
        color: 0x1a1e2c,
        emissive: 0x160926,
        roughness: 0.18,
        metalness: 0.88,
        clearcoat: 1.0,
      });
    } else if (isHalloweenCase) {
      caseRimMat = new THREE.MeshPhysicalMaterial({
        color: 0x22122e,
        emissive: 0x240b00,
        roughness: 0.25,
        metalness: 0.42,
        clearcoat: 0.85,
      });
    } else if (isWinterCase) {
      caseRimMat = new THREE.MeshPhysicalMaterial({
        color: 0xd0f3ff,
        transparent: true,
        opacity: 0.72,
        roughness: 0.26,
        metalness: 0.18,
        clearcoat: 0.9,
        depthWrite: false,
      });
    } else if (isNeonCase) {
      caseRimMat = new THREE.MeshPhysicalMaterial({
        color: 0x18f0b8,
        transparent: true,
        opacity: 0.66,
        roughness: 0.12,
        metalness: 0.14,
        clearcoat: 1.0,
        depthWrite: false,
      });
    } else if (isFoilCase) {
      caseRimMat = new THREE.MeshPhysicalMaterial({
        color: 0xdce4ee,
        transparent: true,
        opacity: 0.72,
        roughness: 0.1,
        metalness: 0.82,
        clearcoat: 1.0,
        depthWrite: false,
      });
    } else {
      caseRimMat = new THREE.MeshPhysicalMaterial({
        color: isPrismaCase ? 0xf2e6ff : 0xeaf2ff,
        transparent: true,
        opacity: isPrismaCase ? 0.54 : 0.38,
        roughness: isLost ? 0.34 : 0.08,
        metalness: isPrismaCase ? 0.36 : 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        depthWrite: false,
      });
    }
    this._track(caseRimMat);

    const caseHousingGroup = new THREE.Group();
    this.caseHousingGroup = caseHousingGroup;
    this.root.add(caseHousingGroup);

    // -------------------------------------------------------------------------
    // OUTER NORELCO JEWEL CASE — BACK TRAY
    // -------------------------------------------------------------------------
    const trayGroup = new THREE.Group();
    caseHousingGroup.add(trayGroup);

    const backPlateGeo = this._track(new THREE.BoxGeometry(CASE_W, CASE_H, WALL_T));
    const backPlate = new THREE.Mesh(backPlateGeo, casePaneMat);
    backPlate.position.z = -CASE_D / 2 + WALL_T / 2;
    addEdgeLines(backPlate, hasCaseHolo ? 0.68 : 0.44, edgeColorHex);
    trayGroup.add(backPlate);

    const sideWallGeo = this._track(new THREE.BoxGeometry(WALL_T, CASE_H, CASE_D - WALL_T));
    const leftWall = new THREE.Mesh(sideWallGeo, caseRimMat);
    leftWall.position.set(-CASE_W / 2 + WALL_T / 2, 0, -WALL_T * 0.5);
    addEdgeLines(leftWall, hasCaseHolo ? 0.75 : 0.5, edgeColorHex);
    trayGroup.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo, caseRimMat);
    rightWall.position.set(CASE_W / 2 - WALL_T / 2, 0, -WALL_T * 0.5);
    addEdgeLines(rightWall, hasCaseHolo ? 0.75 : 0.5, edgeColorHex);
    trayGroup.add(rightWall);

    const bottomWallGeo = this._track(new THREE.BoxGeometry(CASE_W - WALL_T * 2, WALL_T, CASE_D));
    const bottomWall = new THREE.Mesh(bottomWallGeo, caseRimMat);
    bottomWall.position.set(0, -CASE_H / 2 + WALL_T / 2, 0);
    addEdgeLines(bottomWall, hasCaseHolo ? 0.78 : 0.52, edgeColorHex);
    trayGroup.add(bottomWall);

    const topWallGeo = this._track(new THREE.BoxGeometry(CASE_W - WALL_T * 2, WALL_T, CASE_D * 0.58));
    const topWall = new THREE.Mesh(topWallGeo, caseRimMat);
    topWall.position.set(0, CASE_H / 2 - WALL_T / 2, -CASE_D * 0.21);
    addEdgeLines(topWall, 0.52, edgeColorHex);
    trayGroup.add(topWall);

    const pocketRibGeo = this._track(new THREE.BoxGeometry(CASE_W - WALL_T * 2.2, 0.04, 0.14));
    const pocketRib = new THREE.Mesh(pocketRibGeo, caseRimMat);
    pocketRib.position.set(0, -CASE_H / 2 + 0.52, -CASE_D / 2 + 0.11);
    addEdgeLines(pocketRib, 0.4, edgeColorHex);
    trayGroup.add(pocketRib);

    const notchGeo = this._track(new THREE.BoxGeometry(0.032, 0.16, 0.12));
    [-0.78, 0.78].forEach((nx) => {
      const notch = new THREE.Mesh(notchGeo, caseRimMat);
      notch.position.set(nx, -CASE_H / 2 + 0.12, -CASE_D / 2 + 0.1);
      trayGroup.add(notch);
    });

    const hubPostGeo = this._track(new THREE.CylinderGeometry(0.14, 0.15, 0.16, 20, 1, true));
    hubPostGeo.rotateX(Math.PI / 2);
    [-0.44, 0.44].forEach((hx) => {
      const post = new THREE.Mesh(hubPostGeo, caseRimMat);
      post.position.set(hx, -0.66, -CASE_D / 2 + 0.12);
      addEdgeLines(post, 0.4, edgeColorHex);
      trayGroup.add(post);
    });

    const pinY = CASE_H / 2 - 0.18;
    const pinZ = 0.04;
    const pinGeo = this._track(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 16));
    pinGeo.rotateZ(Math.PI / 2);
    [-1, 1].forEach((dir) => {
      const pin = new THREE.Mesh(pinGeo, caseRimMat);
      pin.position.set(dir * (CASE_W / 2 + 0.028), pinY, pinZ);
      addEdgeLines(pin, 0.65, edgeColorHex);
      trayGroup.add(pin);
    });

    // Back J-Card archival sticker (NO barcode, handwritten provenance box!)
    if (!this.compact) {
      if (hasCaseHolo) {
        const backHoloMat = this._track(createCaseHoloShader(holo));
        this.holoMaterials.push(backHoloMat);
        const backHoloGeo = this._track(new THREE.PlaneGeometry(CASE_W - 0.06, CASE_H - 0.06));
        const backHolo = new THREE.Mesh(backHoloGeo, backHoloMat);
        backHolo.rotation.y = Math.PI;
        backHolo.position.z = -CASE_D / 2 - 0.002;
        trayGroup.add(backHolo);
      }

      const backTex = this._track(createBackJCardTexture(this.tape));
      const backCardGeo = this._track(new THREE.PlaneGeometry(CASE_W - 0.08, CASE_H - 0.08));
      const backCardMat = this._track(
        new THREE.MeshStandardMaterial({
          map: backTex,
          alphaTest: 0.5,
          roughness: 0.94,
          metalness: 0.0,
          envMapIntensity: 0.35,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      const backCard = new THREE.Mesh(backCardGeo, backCardMat);
      backCard.rotation.y = Math.PI;
      backCard.position.z = -CASE_D / 2 - 0.007;
      trayGroup.add(backCard);

      const spineTex = this._track(createSpineTexture(this.tape));
      // Pasted ON THE OUTSIDE of the case's left spine (below the hinge ear) so it stays 100% visible on EVERY case finish (including opaque Gold / Glitch / Halloween)!
      const spineGeo = this._track(new THREE.PlaneGeometry(CASE_D - 0.14, CASE_H - 0.54));
      const spineMat = this._track(
        new THREE.MeshStandardMaterial({
          map: spineTex,
          alphaTest: 0.5,
          roughness: 0.86,
          metalness: 0.0,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      const spine = new THREE.Mesh(spineGeo, spineMat);
      spine.rotation.y = -Math.PI / 2;
      spine.position.set(-CASE_W / 2 - 0.006, -0.16, -0.04);
      trayGroup.add(spine);
    }

    // -------------------------------------------------------------------------
    // 2. HINGED JEWEL CASE FRONT LID (EXPLICIT FINISH SHADER + RANDOM STICKERS!)
    // -------------------------------------------------------------------------
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, pinY, pinZ);
    this.lidPivot = lidPivot;
    caseHousingGroup.add(lidPivot);

    const lidCenterY = -pinY;
    const lidFrontZ = CASE_D / 2 - pinZ;

    const lidFaceGeo = this._track(new THREE.BoxGeometry(CASE_W, CASE_H, WALL_T * 0.85));
    const lidFace = new THREE.Mesh(lidFaceGeo, casePaneMat);
    lidFace.position.set(0, lidCenterY, lidFrontZ);
    addEdgeLines(lidFace, hasCaseHolo ? 0.82 : 0.54, edgeColorHex);
    lidPivot.add(lidFace);

    const lidCreaseGeo = this._track(new THREE.BoxGeometry(CASE_W - 0.14, 0.032, 0.04));
    const lidCrease = new THREE.Mesh(lidCreaseGeo, caseRimMat);
    lidCrease.position.set(0, lidCenterY + CASE_H / 2 - 0.32, lidFrontZ - 0.015);
    lidPivot.add(lidCrease);

    const lidLipDepth = 0.17;
    const lidTopLip = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(CASE_W, WALL_T, lidLipDepth)),
      caseRimMat,
    );
    lidTopLip.position.set(0, lidCenterY + CASE_H / 2 - WALL_T / 2, lidFrontZ - lidLipDepth / 2);
    addEdgeLines(lidTopLip, 0.62, edgeColorHex);
    lidPivot.add(lidTopLip);

    const lidBottomLip = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(CASE_W, WALL_T * 1.1, lidLipDepth * 0.65)),
      caseRimMat,
    );
    lidBottomLip.position.set(0, lidCenterY - CASE_H / 2 + WALL_T / 2, lidFrontZ - lidLipDepth * 0.32);
    addEdgeLines(lidBottomLip, 0.58, edgeColorHex);
    lidPivot.add(lidBottomLip);

    const lidSideLipGeo = this._track(new THREE.BoxGeometry(WALL_T, CASE_H * 0.96, lidLipDepth));
    [-1, 1].forEach((dir) => {
      const lip = new THREE.Mesh(lidSideLipGeo, caseRimMat);
      lip.position.set(dir * (CASE_W / 2 - WALL_T / 2), lidCenterY, lidFrontZ - lidLipDepth / 2);
      addEdgeLines(lip, 0.58, edgeColorHex);
      lidPivot.add(lip);
    });

    const earGeo = this._track(new THREE.BoxGeometry(WALL_T * 1.15, 0.38, 0.29));
    [-1, 1].forEach((dir) => {
      const ear = new THREE.Mesh(earGeo, caseRimMat);
      ear.position.set(dir * (CASE_W / 2 + WALL_T * 0.3), 0.02, 0.07);
      addEdgeLines(ear, 0.7, edgeColorHex);
      lidPivot.add(ear);
    });

    // Dynamic Case Finish Shader (Foil / Prisma / Gold / Glitch / Event cases)
    if (hasCaseHolo && !this.compact) {
      const lidHoloMat = this._track(createCaseHoloShader(holo));
      this.holoMaterials.push(lidHoloMat);
      const lidHoloPlane = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(CASE_W - 0.06, CASE_H - 0.06)),
        lidHoloMat,
      );
      lidHoloPlane.position.set(0, lidCenterY, lidFrontZ + WALL_T * 0.45);
      lidPivot.add(lidHoloPlane);
    }

    // Collector / Seasonal / Mechanical Stickers pasted directly ON the outer lid
    if (hasStickers && !this.compact) {
      const stickerTex = this._track(createCaseStickerOverlayTexture(this.tape));
      const stickerMat = this._track(
        new THREE.MeshStandardMaterial({
          map: stickerTex,
          transparent: true,
          roughness: 0.36,
          metalness: 0.14,
          depthWrite: false,
        }),
      );
      const stickerPlane = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(CASE_W - 0.04, CASE_H - 0.04)),
        stickerMat,
      );
      stickerPlane.position.set(0, lidCenterY, lidFrontZ + WALL_T * 0.52);
      lidPivot.add(stickerPlane);
    }

    // -------------------------------------------------------------------------
    // 3. EXTRACTABLE INNER MINI-CASSETTE (7-TIER RARITY SHELL COLOR!)
    // -------------------------------------------------------------------------
    const tapeGroup = new THREE.Group();
    tapeGroup.position.set(0, -0.02, -0.015);
    this.tapeGroup = tapeGroup;
    this.root.add(tapeGroup);

    const isLegendaryTape = rarity.id === 'legendary';
    const isIconicTape = rarity.id === 'iconic';
    const isMythicTape = rarity.id === 'mythic';

    const shellColor = new THREE.Color(isLost ? '#5E6068' : rarity.shellHex);
    const cassetteBodyMat = this._track(
      new THREE.MeshPhysicalMaterial({
        color: shellColor,
        emissive: isIconicTape && !isLost ? 0x2c2416 : isMythicTape && !isLost ? 0x26040d : 0x000000,
        transparent: !isLost && Boolean(rarity.transparent),
        opacity: isLost ? 1.0 : (rarity.opacity ?? 0.92),
        roughness: isIconicTape ? 0.1 : isLegendaryTape ? 0.2 : 0.24,
        metalness: isLegendaryTape ? 0.86 : isIconicTape ? 0.22 : 0.08,
        clearcoat: isIconicTape ? 1.0 : 0.72,
        clearcoatRoughness: isIconicTape ? 0.04 : 0.2,
      }),
    );

    const shellMesh = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(TAPE_W, TAPE_H, TAPE_D)),
      cassetteBodyMat,
    );
    addEdgeLines(
      shellMesh,
      isIconicTape ? 0.85 : isLegendaryTape ? 0.42 : 0.26,
      isIconicTape ? 0xf2c94c : isLegendaryTape ? 0xfff3c4 : 0xffffff,
    );
    tapeGroup.add(shellMesh);

    // Subtle animated pearlescent-gold sheen on Iconic ceramic shell
    if (isIconicTape && !isLost && !this.compact) {
      const pearlMat = this._track(createIconicPearlShader());
      this.holoMaterials.push(pearlMat);
      const pearlPlane = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(TAPE_W - 0.02, TAPE_H - 0.02)),
        pearlMat,
      );
      pearlPlane.position.z = TAPE_D / 2 + 0.002;
      tapeGroup.add(pearlPlane);
    }

    // Subtle dark inner chassis core so translucent colored plastics show rich depth
    const coreMesh = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(TAPE_W - 0.22, TAPE_H - 0.36, TAPE_D * 0.44)),
      this._track(new THREE.MeshStandardMaterial({ color: 0x121318, roughness: 0.85 })),
    );
    coreMesh.position.z = -0.01;
    tapeGroup.add(coreMesh);

    // Top horizontal molded grip ribs
    const ribGeo = this._track(new THREE.BoxGeometry(TAPE_W * 0.68, 0.032, 0.02));
    const ribMat = this._track(
      new THREE.MeshStandardMaterial({
        color: isIconicTape ? 0xd4ae48 : 0x101216,
        roughness: isIconicTape ? 0.25 : 0.6,
        metalness: isIconicTape ? 0.85 : 0.05,
      }),
    );
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(0, TAPE_H / 2 - 0.11 - i * 0.06, TAPE_D / 2 + 0.004);
      tapeGroup.add(rib);
    }

    // 4 metallic corner screws (24K gold screws on Iconic!)
    const screwGeo = this._track(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 12));
    screwGeo.rotateX(Math.PI / 2);
    const screwMat = this._track(
      new THREE.MeshStandardMaterial({
        color: isIconicTape ? 0xf2c94c : 0xc8ccd4,
        roughness: 0.22,
        metalness: 0.92,
      }),
    );
    [
      [-TAPE_W / 2 + 0.12, TAPE_H / 2 - 0.12],
      [TAPE_W / 2 - 0.12, TAPE_H / 2 - 0.12],
      [-TAPE_W / 2 + 0.12, -TAPE_H / 2 + 0.14],
      [TAPE_W / 2 - 0.12, -TAPE_H / 2 + 0.14],
    ].forEach(([sx, sy]) => {
      const screw = new THREE.Mesh(screwGeo, screwMat);
      screw.position.set(sx, sy, TAPE_D / 2 + 0.004);
      tapeGroup.add(screw);
    });

    // Front archival paper label
    const labelW = TAPE_W - 0.24;
    const labelH = 1.3;
    const labelTex = this._track(createFrontLabelTexture(this.tape));
    const labelMesh = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(labelW, labelH)),
      this._track(new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.82, metalness: 0.02 })),
    );
    labelMesh.position.set(0, 0.44, TAPE_D / 2 + 0.008);
    tapeGroup.add(labelMesh);

    // Recessed Dark Tape Window + Two Real 3D Spinning Reels
    const winW = 1.46;
    const winH = 0.68;
    const winY = -0.66;
    const winFrame = new THREE.Mesh(
      this._track(new THREE.BoxGeometry(winW, winH, 0.04)),
      this._track(new THREE.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.4 })),
    );
    winFrame.position.set(0, winY, TAPE_D / 2 - 0.006);
    tapeGroup.add(winFrame);

    const buildReel = (xPos, initialRadius) => {
      const reelGroup = new THREE.Group();
      reelGroup.position.set(xPos, winY, TAPE_D / 2 + 0.01);

      const packGeo = this._track(new THREE.CylinderGeometry(1, 1, 0.022, 28));
      packGeo.rotateX(Math.PI / 2);
      const pack = new THREE.Mesh(
        packGeo,
        this._track(new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.65, metalness: 0.12 })),
      );
      pack.scale.set(initialRadius, initialRadius, 1);
      pack.visible = !isLost;
      reelGroup.add(pack);

      const hubGeo = this._track(new THREE.CylinderGeometry(0.115, 0.115, 0.032, 20));
      hubGeo.rotateX(Math.PI / 2);
      reelGroup.add(
        new THREE.Mesh(
          hubGeo,
          this._track(
            new THREE.MeshStandardMaterial({
              color: isIconicTape ? 0xf4d57b : 0xe8e6e1,
              roughness: isIconicTape ? 0.25 : 0.45,
              metalness: isIconicTape ? 0.82 : 0.05,
            }),
          ),
        ),
      );

      const holeGeo = this._track(new THREE.CylinderGeometry(0.048, 0.048, 0.038, 16));
      holeGeo.rotateX(Math.PI / 2);
      const holeMat = this._track(new THREE.MeshBasicMaterial({ color: 0x121316 }));
      reelGroup.add(new THREE.Mesh(holeGeo, holeMat));

      const toothGeo = this._track(new THREE.BoxGeometry(0.022, 0.18, 0.036));
      for (let t = 0; t < 2; t++) {
        const tooth = new THREE.Mesh(toothGeo, holeMat);
        tooth.rotation.z = (t * Math.PI) / 2;
        reelGroup.add(tooth);
      }

      tapeGroup.add(reelGroup);
      return { reelGroup, pack };
    };

    const watched = Boolean(this.tape.watched);
    const left = buildReel(-0.44, watched ? 0.17 : 0.285);
    const right = buildReel(0.44, watched ? 0.285 : 0.17);
    this.leftReelGroup = left.reelGroup;
    this.rightReelGroup = right.reelGroup;
    this.leftTapePack = left.pack;
    this.rightTapePack = right.pack;

    // Bottom cassette model stamp & physical write-protect tab (Red = NEW, Grey = WATCHED)
    if (!this.compact) {
      const footerTex = this._track(createShellFooterTexture(this.tape));
      const footerMesh = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(TAPE_W - 0.04, 0.34)),
        this._track(new THREE.MeshBasicMaterial({ map: footerTex, transparent: true })),
      );
      footerMesh.position.set(0, -TAPE_H / 2 + 0.22, TAPE_D / 2 + 0.008);
      tapeGroup.add(footerMesh);
    }

    const tabMat = this._track(
      new THREE.MeshStandardMaterial({
        color: this.tape.isNew && !watched ? 0xff453a : 0x6e6b65,
        emissive: this.tape.isNew && !watched ? 0x55110d : 0x000000,
        roughness: 0.35,
      }),
    );
    this.writeTabMesh = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.24, 0.12, 0.032)), tabMat);
    this.writeTabMesh.position.set(TAPE_W / 2 - 0.26, -TAPE_H / 2 + 0.22, TAPE_D / 2 + 0.012);
    tapeGroup.add(this.writeTabMesh);

    // BACK FACE OF INNER MINI-CASSETTE: EMBEDDED 9:16 CAMCORDER LCD VIDEO SCREEN!
    if (!this.compact) {
      const screenBackTex = this._track(createCassetteBackScreenTexture(this.tape));
      const screenBackMesh = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(TAPE_W - 0.04, TAPE_H - 0.04)),
        this._track(
          new THREE.MeshPhysicalMaterial({
            map: screenBackTex,
            roughness: 0.14,
            metalness: 0.12,
            clearcoat: 0.9,
            clearcoatRoughness: 0.08,
          }),
        ),
      );
      screenBackMesh.rotation.y = Math.PI;
      screenBackMesh.position.z = -TAPE_D / 2 - 0.006;
      tapeGroup.add(screenBackMesh);
    }
  }

  setLidTarget(rad) {
    this.targetLidAngle = rad;
  }

  setLidImmediate(rad) {
    this.lidAngle = rad;
    this.targetLidAngle = rad;
    if (this.lidPivot) this.lidPivot.rotation.x = rad;
  }

  setExtractTarget(val) {
    this.targetExtractProgress = THREE.MathUtils.clamp(val, 0, 1);
  }

  setExtractImmediate(val) {
    const v = THREE.MathUtils.clamp(val, 0, 1);
    this.extractProgress = v;
    this.targetExtractProgress = v;
  }

  setFlipTarget(rad) {
    this.targetFlipAngle = rad;
  }

  setCaseRetreatTarget(val) {
    this.targetCaseRetreat = THREE.MathUtils.clamp(val, 0, 1);
  }

  setCaseRetreatImmediate(val) {
    const v = THREE.MathUtils.clamp(val, 0, 1);
    this.caseRetreat = v;
    this.targetCaseRetreat = v;
  }

  setWatched(isWatched) {
    this.tape.watched = Boolean(isWatched);
    if (this.writeTabMesh) {
      const mat = this.writeTabMesh.material;
      if (isWatched || !this.tape.isNew) {
        mat.color.setHex(0x6e6b65);
        mat.emissive.setHex(0x000000);
      } else {
        mat.color.setHex(0xff453a);
        mat.emissive.setHex(0x55110d);
      }
    }
    this._targetLeftR = isWatched ? 0.17 : 0.285;
    this._targetRightR = isWatched ? 0.285 : 0.17;
  }

  setSpinSpeed(speed) {
    this.spinSpeed = speed;
  }

  update(dt, elapsed, tiltX = 0, tiltY = 0) {
    if (this.lidPivot) {
      const diff = this.targetLidAngle - this.lidAngle;
      if (Math.abs(diff) > 0.0008) this.lidAngle += diff * Math.min(1, dt * 10.5);
      else this.lidAngle = this.targetLidAngle;
      this.lidPivot.rotation.x = this.lidAngle;
    }

    const kSlide = Math.min(1, dt * 9.5);
    this.extractProgress += (this.targetExtractProgress - this.extractProgress) * kSlide;
    this.flipAngle += (this.targetFlipAngle - this.flipAngle) * Math.min(1, dt * 8.5);
    this.caseRetreat += (this.targetCaseRetreat - this.caseRetreat) * Math.min(1, dt * 7.5);

    if (this.tapeGroup) {
      const pullOutArc = Math.sin(this.extractProgress * Math.PI) * 0.72;
      this.tapeGroup.position.z = -0.015 * (1 - this.extractProgress) + pullOutArc;
      this.tapeGroup.position.y = -0.02 * (1 - this.extractProgress);
      this.tapeGroup.rotation.y = this.flipAngle;
      const s = 1 + this.extractProgress * 0.14;
      this.tapeGroup.scale.setScalar(s);
    }

    if (this.caseHousingGroup) {
      this.caseHousingGroup.position.z = -this.caseRetreat * 2.1;
      this.caseHousingGroup.position.y = -this.caseRetreat * 2.85;
      this.caseHousingGroup.rotation.x = this.caseRetreat * 0.28;
      const cs = Math.max(0.62, 1 - this.caseRetreat * 0.34);
      this.caseHousingGroup.scale.setScalar(cs);
      this.caseHousingGroup.visible = this.caseRetreat < 0.96;
    }

    if (this.leftReelGroup && this.rightReelGroup && this.spinSpeed !== 0 && !this.tape.lost) {
      this.leftReelGroup.rotation.z -= dt * this.spinSpeed;
      this.rightReelGroup.rotation.z -= dt * this.spinSpeed * 1.15;
    }

    if (this._targetLeftR && this.leftTapePack && this.rightTapePack) {
      const l = THREE.MathUtils.lerp(this.leftTapePack.scale.x, this._targetLeftR, Math.min(1, dt * 4));
      const r = THREE.MathUtils.lerp(this.rightTapePack.scale.x, this._targetRightR, Math.min(1, dt * 4));
      this.leftTapePack.scale.set(l, l, 1);
      this.rightTapePack.scale.set(r, r, 1);
    }

    for (const mat of this.holoMaterials) {
      mat.uniforms.uTilt.value.set(tiltY, tiltX);
      mat.uniforms.uTime.value = elapsed;
    }
  }

  dispose() {
    this.disposables.forEach((d) => {
      if (d && typeof d.dispose === 'function') d.dispose();
    });
    this.disposables = [];
  }
}
