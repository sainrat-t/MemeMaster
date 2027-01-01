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
import { createPhysicalMaterial, createStandardMaterial } from './materialFactory.js';
import { getCassetteStyleConfig, getToyOutlinesEnabled } from './cassetteStyle.js';
import {
  RoundedBoxGeometry,
  createRoundedFrameGeometry,
  createRoundedPaneGeometry,
  createSmoothOutlineGeometry,
  createToyOutlineMaterial,
  createToyPremiumShellShader,
  getChinesePorcelainTextures,
  remapPorcelainBoxUVs,
  resolveToyCasePalette,
  resolveToyShellMaterialParams,
} from './cassetteToyBuilder.js';
import { RARITIES, STICKER_CATALOG, THEMES } from '../catalog.js';
import { hasPreReleaseTag, hasSubBadgerPromo } from '../cinemaMeta.js';
import {
  ANIMATED_STICKER_IDS,
  BESPOKE_3D_STICKER_IDS,
  computeAnimatedStickerState,
  createCaseStickerOverlayTexture,
  createCaseStickerFxMaskTexture,
  createGhostSlotsOverlayTexture,
  createLlamaVelvet3DAssets,
  createPreReleaseStickerTexture,
  createSubBadgerPromoStickerTexture,
  createSerialStampStickerTexture,
  createSingleStickerTexture,
  redrawSingleStickerTexture,
  DEFAULT_STICKER_RENDER_SCALE,
  resolvePreReleaseTagTransform,
  resolveStickerTransform,
  createFrontPosterTexture,
  createFrontPosterFooterTexture,
  createFrontLabelTexture,
  redrawFrontLabelTexture,
  createShellFooterTexture,
  createSpineTexture,
  createBackJCardTexture,
  createUpgradedStampTexture,
  createErasedStampTexture,
  UPGRADED_STAMP_POS,
  ERASED_STAMP_POS,
} from './CassetteTextures.js';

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
function createCaseHoloShader(holo, intensity = 1.0) {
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
      uIntensity: { value: intensity },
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
      uniform float uIntensity;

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

        gl_FragColor = vec4(col, alpha * uIntensity);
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

/**
 * Tilt-reactive 3D shader layered strictly over FX stickers (gloss, reflective, mirror lenses,
 * holographic iridescence, phosphorescent pulse & Mythic glitter) via an RGB mask texture.
 */
function createStickerFxShader(fxMaskTex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMask: { value: fxMaskTex },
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
      uniform sampler2D uMask;
      uniform vec2 uTilt;
      uniform float uTime;

      vec3 rainbow(float t) {
        return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
      }

      void main() {
        vec3 m = texture2D(uMask, vUv).rgb;
        float glossMask = m.r;
        float holoMask = m.g;
        float glowMask = m.b;
        if (glossMask + holoMask + glowMask < 0.02) discard;

        float diag = vUv.x * 1.1 + vUv.y * 0.65;
        float shift = uTilt.x * 1.15 - uTilt.y * 0.72 + uTime * 0.16;

        // 1. Crisp metallic / gloss specular sweep
        float sweep = exp(-pow((fract(diag * 1.35 + shift) - 0.5) * 6.5, 2.0));
        vec3 glossCol = vec3(1.0, 0.98, 0.92) * sweep * glossMask * 0.46;

        // 2. Rainbow prismatic / mirror iridescence
        vec3 prism = rainbow(diag * 2.4 + shift * 1.9);
        float holoWave = 0.35 + 0.65 * exp(-pow((fract(diag * 1.6 - shift * 0.85) - 0.5) * 4.5, 2.0));
        vec3 holoCol = prism * holoWave * holoMask * 0.44;

        // 3. Phosphorescent / LCD smooth glow pulse + glitter sparks ONLY on holo-glitter stickers
        float pulse = 0.5 + 0.5 * sin(uTime * 2.4);
        float glitterMask = smoothstep(0.45, 0.8, holoMask);
        float spark = pow(max(0.0, sin(vUv.x * 135.0 + uTime * 2.8) * cos(vUv.y * 175.0 - uTime * 2.1)), 10.0) * glitterMask;
        vec3 glowCol = mix(vec3(0.55, 1.0, 0.45), vec3(1.0, 0.96, 1.0), holoMask) * (pulse * 0.24 + spark * 0.85) * glowMask;

        vec3 col = glossCol + holoCol + glowCol;
        float alpha = clamp(length(col) * 0.88, 0.0, 0.82);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Displaces a subdivided PlaneGeometry along +Z using a normalized Float32 heightfield (0..1)
 * so domed/embossed 3D stickers (wax seal, puffy resin heart) physically protrude off the lid.
 */
function displacePlaneGeometryFromHeight(geo, heightData, width, height, maxZ) {
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    const px = Math.max(0, Math.min(width - 1, Math.round(u * (width - 1))));
    const py = Math.max(0, Math.min(height - 1, Math.round((1 - v) * (height - 1))));
    const h = heightData[py * width + px] || 0;
    posAttr.setZ(i, h * maxZ);
  }
  posAttr.needsUpdate = true;
}

/**
 * Bespoke 3D Sticker #1 (`first_pressing` — Sillons irisés):
 * Full-sticker 24K gold vinyl shader with vivid, non-washed-out rotating rainbow diffraction
 * bow-tie cones & razor specular light blades strictly inside the concentric grooves.
 */
function createVinylGroovesShader(mapTex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: mapTex },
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
      uniform sampler2D uMap;
      uniform vec2 uTilt;
      uniform float uTime;

      vec3 spectrum(float t) {
        vec3 s = 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
        // High-saturation linear spectral diffraction colors (deep cyan, magenta, violet, emerald, gold)
        return pow(clamp(s, 0.0, 1.0), vec3(1.85));
      }

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.01) discard;

        // Exact logical pixel coordinates centered on the 320x240 vinyl disc
        vec2 p = vec2((vUv.x - 0.5) * 320.0, (vUv.y - 0.5) * 240.0);
        float r = length(p);
        float a = atan(p.y, p.x);

        // Strictly inside the concentric vinyl grooves (r = 34..72), untouched center label & rim
        float grooveMask = smoothstep(33.2, 35.0, r) * (1.0 - smoothstep(71.2, 73.2, r));
        float rimRing = exp(-pow((r - 33.2) / 1.4, 2.0));

        // Continuous rotation angle driven smoothly by 3D tilt (yaw + pitch) + gentle idle sweep
        float rot = uTilt.x * 2.25 - uTilt.y * 1.15 + sin(uTime * 0.9) * 0.28;
        float da = a - rot;

        // 180-degree symmetric opposing diffraction cones (seamless across atan +/-PI!)
        float cosA = abs(cos(da));
        float sin2A = sin(2.0 * da);
        float wideCone = pow(cosA, 2.0);
        float sharpCone = pow(cosA, 46.0);
        float sideCone = pow(abs(cos(da + 0.62)), 4.5) * 0.42;

        // Crisp concentric vinyl micro-grooves modulation
        float tracks = 0.68 + 0.32 * sin(r * 3.3);
        float microTrack = 0.8 + 0.2 * sin(r * 8.4 + sin2A * 4.0);

        // Full optical rainbow spectrum fanning across the bright belly of each bow-tie cone
        vec3 rain1 = spectrum(sin2A * 1.15 + (r - 34.0) * 0.016 + uTilt.x * 0.25 + 0.42);
        vec3 rain2 = spectrum(sin(2.0 * (da + 0.62)) * 1.05 + (r - 34.0) * 0.02 + 0.12);

        // Slightly deeper brushed gold contrast off-axis so the rotating rainbow cones gleam vividly
        vec3 baseGold = tex.rgb * mix(1.0, 0.66 + 0.28 * wideCone, grooveMask);

        // Direct thin-film / diffraction rainbow reflection (preserves saturated cyan, blue, violet & magenta!)
        vec3 grooveRainbow = mix(baseGold * (0.45 + 0.95 * rain1), rain1 * 0.95, 0.68) * tracks;
        vec3 col = mix(baseGold, grooveRainbow, clamp(wideCone * 0.95, 0.0, 0.92) * grooveMask);

        vec3 sideRainbow = mix(col * 0.65, rain2 * 0.85, 0.65) * tracks;
        col = mix(col, sideRainbow, sideCone * grooveMask * 0.72);

        // Razor-thin specular light-blade down the center axis of both cones (never washes out rainbow flanks!)
        col += vec3(1.05, 0.98, 0.82) * sharpCone * grooveMask * microTrack * 0.58;
        col += vec3(1.0, 0.88, 0.52) * rimRing * pow(cosA, 4.0) * 0.32;

        gl_FragColor = vec4(col, tex.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Bespoke 3D Sticker (`llama` — Lama copieur, flocage velours sur deux silhouettes):
 *  - R channel = front black velvet llama silhouette (#0D0E11)
 *  - B channel = back grey carbon-copy velvet llama silhouette (#4A4D57)
 *  - G channel = unused (0)
 *  - White die-cut border (R=0, B=0) stays untouched crisp white vinyl!
 */
function createVelvetFlockShader(mapTex, maskTex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: mapTex },
      uMask: { value: maskTex },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vNormal;
      uniform sampler2D uMap;
      uniform sampler2D uMask;
      uniform vec2 uTilt;
      uniform float uTime;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float velvetFlockGrain(vec2 p) {
        float n1 = hash21(floor(p));
        float n2 = hash21(floor(p * 0.5) + 19.7);
        return n1 * 0.62 + n2 * 0.38;
      }

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.01) discard;

        vec3 m = texture2D(uMask, vUv).rgb;
        float blackVelvet = m.r;
        float greyVelvet = m.b;

        vec3 V = normalize(vViewPos);
        vec3 N = normalize(vNormal);
        vec3 col = tex.rgb;

        float anyVelvet = max(blackVelvet, greyVelvet);
        if (anyVelvet > 0.01) {
          // Soft velvety nap highlight gliding smoothly with 3D tilt across both silhouettes
          vec2 sheenPos = vec2(
            0.48 + clamp(uTilt.x * 0.58 + sin(uTime * 0.72) * 0.05, -0.45, 0.45),
            0.52 + clamp(-uTilt.y * 0.48, -0.40, 0.40)
          );
          vec2 d = (vUv - sheenPos) * vec2(1.65, 1.85);
          float softSheen = exp(-dot(d, d) * 4.4);

          float ndotv = max(dot(N, V), 0.0);
          float grazing = pow(1.0 - ndotv, 2.2);

          // Tactile electrostatic velvet flock micro-fibers (visible fine suede grain)
          float grain = velvetFlockGrain(vUv * vec2(520.0, 390.0));
          float fiberMod = 0.54 + 0.92 * grain;
          float sheenAmount = softSheen * 1.0 + grazing * 0.44 + 0.08;

          // 1. Back grey carbon-copy velvet llama (#4A4D57 calibrated linear base)
          if (greyVelvet > 0.01) {
            vec3 greyBase = vec3(0.068, 0.072, 0.092);
            vec3 greyNap = vec3(0.095, 0.100, 0.125);
            vec3 gCol = greyBase + greyNap * sheenAmount * fiberMod;
            col = mix(col, gCol, greyVelvet);
          }

          // 2. Front jet-black velvet llama (#0D0E11 calibrated obsidian base)
          if (blackVelvet > 0.01) {
            vec3 deepObsidian = vec3(0.0028, 0.0030, 0.0042);
            vec3 blackNap = vec3(0.068, 0.068, 0.084);
            vec3 bCol = deepObsidian + blackNap * sheenAmount * fiberMod;
            col = mix(col, bCol, blackVelvet);
          }
        }

        gl_FragColor = vec4(col, tex.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Bespoke 3D Sticker #3 (`founders_seal` — Cire à cacheter):
 * Real 3D displaced & normal-mapped glossy crimson sealing wax with deeply pressed embossed
 * relief (FOUNDERS / F / laurel wreath / bolt), ruby subsurface scattering & wet lacquer clearcoat.
 */
function createWaxSealShader(mapTex, normalTex, maskTex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: mapTex },
      uNormalMap: { value: normalTex },
      uMask: { value: maskTex },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vTangent;
      varying vec3 vBitangent;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        mat3 mvMat3 = mat3(modelViewMatrix);
        vTangent = normalize(mvMat3 * vec3(1.0, 0.0, 0.0));
        vBitangent = normalize(mvMat3 * vec3(0.0, 1.0, 0.0));
        vNormal = normalize(mvMat3 * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vTangent;
      varying vec3 vBitangent;
      varying vec3 vNormal;
      uniform sampler2D uMap;
      uniform sampler2D uNormalMap;
      uniform sampler2D uMask;
      uniform vec2 uTilt;
      uniform float uTime;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.01) discard;

        vec3 m = texture2D(uMask, vUv).rgb;
        float waxMask = m.r;
        float goldTrim = m.g;
        float reliefElev = m.b;

        vec3 V = normalize(vViewPos);
        vec3 nLocal = normalize(texture2D(uNormalMap, vUv).rgb * 2.0 - 1.0);
        vec3 N = normalize(vTangent * nLocal.x + vBitangent * nLocal.y + vNormal * nLocal.z);

        // Studio lights in view space reacting naturally to 3D case rotation + subtle tilt motion
        vec3 L1 = normalize(vec3(
          -0.44 + clamp(uTilt.x * 0.42, -0.5, 0.5),
          0.58 + clamp(-uTilt.y * 0.36, -0.45, 0.45),
          0.74
        ));
        vec3 L2 = normalize(vec3(0.64, -0.28, 0.62));
        vec3 H1 = normalize(L1 + V);
        vec3 H2 = normalize(L2 + V);

        vec3 col = tex.rgb;

        if (waxMask > 0.01) {
          // Sculpted embossed relief diffuse + warm translucent ruby wax SSS
          float ndl1 = dot(N, L1);
          float diff = clamp(ndl1 * 0.88 + 0.32, 0.14, 1.24);
          float sss = pow(clamp(1.0 - abs(ndl1), 0.0, 1.0), 2.4) * 0.24;
          float cavity = mix(0.80, 1.10, reliefElev);

          vec3 waxCol = tex.rgb * diff * cavity + vec3(0.42, 0.025, 0.035) * sss;

          // Dual-lobe glossy sealing-wax lacquer clearcoat specular
          float nh1 = max(dot(N, H1), 0.0);
          float specCrisp = pow(nh1, 105.0) * 1.65;
          float specBroad = pow(nh1, 20.0) * 0.36;
          float specFill = pow(max(dot(N, H2), 0.0), 46.0) * 0.44;
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2) * 0.34;

          waxCol += vec3(1.0, 0.93, 0.91) * specCrisp
                  + vec3(1.0, 0.64, 0.62) * specBroad
                  + vec3(0.92, 0.96, 1.0) * (specFill + fresnel * 0.55);

          col = mix(col, waxCol, waxMask);
        }

        // Subtle metallic gold gleam on the swallowtail ribbon edges
        if (goldTrim > 0.01) {
          float sweep = exp(-pow((fract(vUv.x * 1.5 + vUv.y * 0.9 + uTilt.x * 0.75 + uTime * 0.12) - 0.5) * 7.0, 2.0));
          col += vec3(1.0, 0.90, 0.55) * sweep * goldTrim * 0.58;
        }

        gl_FragColor = vec4(col, tex.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Bespoke 3D Sticker #4 (`pixel_heart` — Bombé / Résine bombée, reflet en relief):
 * Real 3D displaced clear-epoxy puffy resin dome matching the exact pixel-heart silhouette,
 * featuring curved studio softbox reflections, clear-resin lens parallax, Fresnel rim & caustics.
 */
function createPuffyResinShader(mapTex, normalTex, maskTex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: mapTex },
      uNormalMap: { value: normalTex },
      uMask: { value: maskTex },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vTangent;
      varying vec3 vBitangent;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        mat3 mvMat3 = mat3(modelViewMatrix);
        vTangent = normalize(mvMat3 * vec3(1.0, 0.0, 0.0));
        vBitangent = normalize(mvMat3 * vec3(0.0, 1.0, 0.0));
        vNormal = normalize(mvMat3 * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vTangent;
      varying vec3 vBitangent;
      varying vec3 vNormal;
      uniform sampler2D uMap;
      uniform sampler2D uNormalMap;
      uniform sampler2D uMask;
      uniform vec2 uTilt;
      uniform float uTime;

      void main() {
        vec4 baseTex = texture2D(uMap, vUv);
        if (baseTex.a < 0.01) discard;

        vec3 m = texture2D(uMask, vUv).rgb;
        float heartCore = m.g;
        float domeH = m.b;

        vec3 V = normalize(vViewPos);
        vec3 nLocal = normalize(texture2D(uNormalMap, vUv).rgb * 2.0 - 1.0);
        vec3 N = normalize(vTangent * nLocal.x + vBitangent * nLocal.y + vNormal * nLocal.z);

        // Local-space view direction for subtle clear-epoxy lens refraction parallax
        vec3 vLocal = normalize(vec3(dot(V, vTangent), dot(V, vBitangent), max(dot(V, vNormal), 0.15)));
        vec2 refractUv = vUv - vLocal.xy * domeH * 0.022;
        vec4 refractedTex = texture2D(uMap, refractUv);
        vec3 artCol = mix(baseTex.rgb, refractedTex.rgb, refractedTex.a * heartCore * 0.85);

        // Dual studio softbox lights curving naturally over the puffy 3D resin dome
        vec3 L1 = normalize(vec3(
          -0.46 + clamp(uTilt.x * 0.42, -0.5, 0.5),
          0.56 + clamp(-uTilt.y * 0.38, -0.45, 0.45),
          0.74
        ));
        vec3 L2 = normalize(vec3(0.62, -0.46, 0.62));
        vec3 H1 = normalize(L1 + V);
        vec3 H2 = normalize(L2 + V);

        // Rich 3D puffy dome volume shading (vivid candy heart belly, deep sculpted lower-right meniscus)
        float ndl1 = dot(N, L1);
        float edgeDepth = mix(0.56, 1.04, smoothstep(0.0, 0.55, domeH));
        float domeShade = mix(0.46, 1.06, clamp(ndl1 * 0.68 + 0.42, 0.0, 1.0)) * edgeDepth;

        // Crisp, compact curved liquid-epoxy window reflection (zero milky washout across the red heart!)
        float nh1 = max(dot(N, H1), 0.0);
        float windowHighlight = smoothstep(0.962, 0.988, nh1) * 1.15;
        float glossyPeak = pow(nh1, 150.0) * 1.35;
        float rimBounce = pow(max(dot(N, H2), 0.0), 42.0) * 0.34;

        // Steep curved meniscus Fresnel glass rim + warm ruby internal caustic glow
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 caustic = vec3(0.95, 0.12, 0.32) * fresnel * heartCore * clamp(-nLocal.y * 0.85 + 0.3, 0.0, 1.0) * 0.55;

        vec3 col = artCol * domeShade
                 + caustic
                 + vec3(1.0, 0.99, 1.0) * (windowHighlight + glossyPeak)
                 + vec3(0.88, 0.95, 1.0) * (rimBounce + fresnel * 0.36);

        gl_FragColor = vec4(col, baseTex.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Progressive FUT-inspired 3D Walkout Shroud Shader layered over the bare cassette's front paper label.
 * Unveils the cassette label in 3 distinct physical zones with glowing laser burn-edges:
 *  - Zone 1 (`vUv.y >= 0.848`): Top Archetype / Theme Header Band (`uBandReveal`: 0 -> 1)
 *  - Zone 2 (`vUv.y <= 0.185`): Bottom `@Creator` & Duration Row (`uCreatorReveal`: 0 -> 1)
 *  - Zone 3 (`0.185 < vUv.y < 0.848`): Central Handwritten Short Title (`uTitleReveal`: 0 -> 1, preceded by `uCharge` cracks)
 */
function createWalkoutLabelVeilShader({
  accentHex = '#FFD43B',
  themeHex = '#C98F00',
  isMythic = false,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: {
      uTime: { value: 0 },
      uTilt: { value: new THREE.Vector2(0, 0) },
      uBandReveal: { value: 0 },
      uCreatorReveal: { value: 0 },
      uCharge: { value: 0 },
      uTitleReveal: { value: 0 },
      uAccentColor: { value: new THREE.Color(accentHex) },
      uThemeColor: { value: new THREE.Color(themeHex) },
      uRainbow: { value: isMythic ? 1.0 : 0.0 },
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
      uniform float uTime;
      uniform vec2 uTilt;
      uniform float uBandReveal;
      uniform float uCreatorReveal;
      uniform float uCharge;
      uniform float uTitleReveal;
      uniform vec3 uAccentColor;
      uniform vec3 uThemeColor;
      uniform float uRainbow;

      vec3 prismCol(float t) {
        return 0.52 + 0.48 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
      }

      void main() {
        float y = vUv.y;
        float x = vUv.x;

        bool isTopBand = y >= 0.848;
        bool isBotRow = y <= 0.185;

        // Compute zone-specific reveal front (0 = sealed behind shroud, 1 = unveiled)
        float alpha = 1.0;
        vec3 burnGlow = vec3(0.0);

        if (isTopBand) {
          // Horizontal laser wipe left -> right across the Theme Header Band
          float edgeDist = x - (uBandReveal * 1.16 - 0.08);
          alpha = smoothstep(-0.045, 0.035, edgeDist);
          float seam = exp(-pow(edgeDist / 0.042, 2.0)) * step(0.002, uBandReveal) * step(uBandReveal, 0.998);
          burnGlow += mix(uThemeColor, vec3(1.0, 0.98, 0.9), 0.55) * seam * 2.6;
        } else if (isBotRow) {
          // Horizontal laser wipe left -> right across the @Creator & Duration row
          float edgeDist = x - (uCreatorReveal * 1.16 - 0.08);
          alpha = smoothstep(-0.045, 0.035, edgeDist);
          float seam = exp(-pow(edgeDist / 0.042, 2.0)) * step(0.002, uCreatorReveal) * step(uCreatorReveal, 0.998);
          vec3 cCol = uRainbow > 0.5 ? prismCol(x * 1.2 + uTime * 0.6) : uAccentColor;
          burnGlow += mix(cCol, vec3(1.0, 0.98, 0.92), 0.52) * seam * 2.6;
        } else {
          // Central handwritten title vault: radial-elliptical shockwave split from center outward
          vec2 d = (vUv - vec2(0.5, 0.515)) * vec2(1.08, 1.55);
          float rad = length(d);
          float front = uTitleReveal * 1.08;
          float edgeDist = rad - front;
          alpha = smoothstep(-0.06, 0.05, edgeDist);
          float seam = exp(-pow(edgeDist / 0.055, 2.0)) * step(0.002, uTitleReveal) * step(uTitleReveal, 0.998);
          vec3 tCol = uRainbow > 0.5 ? prismCol(rad * 1.8 - uTime * 0.8) : uAccentColor;
          burnGlow += mix(tCol, vec3(1.0, 0.99, 0.94), 0.62) * seam * 3.1;
        }

        if (alpha < 0.004 && length(burnGlow) < 0.01) discard;

        // Brushed obsidian-titanium metallic mystery plate
        float diag = x * 0.85 + y * 0.55;
        float sweep = exp(-pow((fract(diag + uTilt.x * 0.7 - uTilt.y * 0.45 + uTime * 0.16) - 0.5) * 5.2, 2.0));
        float scan = 0.5 + 0.5 * sin(y * 190.0 - uTime * 5.5);
        float micro = 0.5 + 0.5 * sin(x * 260.0 + y * 24.0);

        vec3 baseDark = mix(vec3(0.032, 0.035, 0.046), vec3(0.085, 0.092, 0.12), sweep * 0.75 + micro * 0.14);
        vec3 tintCol = uRainbow > 0.5 ? prismCol(diag * 1.3 + uTime * 0.25) : uAccentColor;

        // Precision camcorder reticle & zone divider hairlines on the sealed plate
        float border = max(
          smoothstep(0.465, 0.495, abs(x - 0.5)),
          smoothstep(0.455, 0.492, abs(y - 0.5))
        );
        float zoneLineTop = exp(-pow((y - 0.848) / 0.006, 2.0)) * (0.28 + 0.55 * step(0.01, uBandReveal));
        float zoneLineBot = exp(-pow((y - 0.185) / 0.006, 2.0)) * (0.28 + 0.55 * step(0.01, uCreatorReveal));

        // Center pulsing reticle ring + pre-climax energy charge
        vec2 cUv = (vUv - vec2(0.5, 0.515)) * vec2(1.48, 1.0);
        float cR = length(cUv);
        float reticleRing = exp(-pow((cR - 0.155) / 0.008, 2.0)) * (0.32 + 0.48 * uCharge);
        float crossH = exp(-pow(cUv.y / 0.004, 2.0)) * step(0.07, abs(cUv.x)) * step(abs(cUv.x), 0.22) * 0.28;
        float chargeGlow = exp(-pow(cR / (0.26 + uCharge * 0.18), 2.0)) * uCharge * 0.85;
        float centerSeam = exp(-pow(cUv.y / (0.006 + uCharge * 0.012), 2.0)) * smoothstep(0.42, 0.0, abs(cUv.x)) * uCharge * 1.35;

        vec3 plateCol = baseDark
          + tintCol * (sweep * 0.26 + scan * 0.025 + border * 0.42 + reticleRing + crossH)
          + uThemeColor * zoneLineTop
          + tintCol * zoneLineBot
          + mix(tintCol, vec3(1.0, 0.98, 0.9), 0.45) * (chargeGlow + centerSeam);

        vec3 outCol = plateCol * alpha + burnGlow;
        float outAlpha = clamp(max(alpha, length(burnGlow) * 0.65), 0.0, 1.0);

        gl_FragColor = vec4(outCol, outAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Sleek dark camcorder viewfinder veil covering the back 9:16 screen & bottom title strip
 * during Walkout silhouette spins so back-facing camera angles never spoil the Short title early.
 */
function createWalkoutBackVeilShader(accentHex = '#FFD43B') {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uAccentColor: { value: new THREE.Color(accentHex) },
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
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uAccentColor;

      void main() {
        if (uOpacity <= 0.005) discard;
        // Cover strictly the screen + bottom paper strip area (leaving the outer shell border gleaming!)
        float inX = smoothstep(0.04, 0.055, vUv.x) * smoothstep(0.96, 0.945, vUv.x);
        float inY = smoothstep(0.025, 0.04, vUv.y) * smoothstep(0.97, 0.955, vUv.y);
        float mask = inX * inY;
        if (mask < 0.01) discard;

        float scan = 0.5 + 0.5 * sin(vUv.y * 220.0 + uTime * 6.0);
        float pulseLine = exp(-pow((vUv.y - fract(uTime * 0.38)) / 0.025, 2.0));
        vec3 col = vec3(0.024, 0.026, 0.034) + uAccentColor * (scan * 0.03 + pulseLine * 0.24);
        gl_FragColor = vec4(col, mask * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Recording-head horizontal color wipe + VHS tracking scanlines shader
 * used during RE-RECORD (Tape Report rarity upgrade animation, §19.6).
 */
function createReRecordWipeShader(oldHex, newHex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uOldColor: { value: new THREE.Color(oldHex) },
      uNewColor: { value: new THREE.Color(newHex) },
      uWipe: { value: 0.0 },
      uTracking: { value: 1.0 },
      uTime: { value: 0.0 },
      uOpacity: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uOldColor;
      uniform vec3 uNewColor;
      uniform float uWipe;
      uniform float uTracking;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Left-to-right recording head color fill (covers shell smoothly behind head)
        float behindHead = 1.0 - smoothstep(uWipe - 0.025, uWipe + 0.012, vUv.x);

        // Luminous vertical recording-head laser seam
        float dist = abs(vUv.x - uWipe);
        float headCore = exp(-pow(dist / 0.012, 2.0));
        float headHalo = exp(-pow(dist / 0.065, 2.0)) * 0.42;
        float headActive = smoothstep(0.0, 0.06, uWipe) * (1.0 - smoothstep(0.94, 1.0, uWipe));

        // VHS horizontal tracking lines with subtle cyan/pink chroma fringe
        float bar1 = exp(-pow(fract(vUv.y - uTime * 1.15) - 0.16, 2.0) / 0.00055);
        float bar2 = exp(-pow(fract(vUv.y + uTime * 0.85) - 0.54, 2.0) / 0.00045);
        float bar3 = exp(-pow(fract(vUv.y - uTime * 1.65) - 0.82, 2.0) / 0.0007);
        float trackingMask = clamp(bar1 + bar2 * 0.8 + bar3 * 0.9, 0.0, 1.0) * uTracking;
        float cyanFringe = exp(-pow(fract(vUv.y - uTime * 1.15 + 0.014) - 0.16, 2.0) / 0.0003) * uTracking;
        float pinkFringe = exp(-pow(fract(vUv.y - uTime * 1.65 - 0.014) - 0.82, 2.0) / 0.0003) * uTracking;

        vec3 col = mix(uOldColor, uNewColor, behindHead);
        col = mix(col, vec3(1.0), (headCore * 0.92 + headHalo) * headActive);
        col += vec3(1.0) * trackingMask * 0.65;
        col += vec3(0.55, 0.85, 1.0) * cyanFringe * 0.55;
        col += vec3(1.0, 0.58, 0.74) * pinkFringe * 0.52;

        float alpha = max(behindHead * 0.92, max((headCore + headHalo) * headActive, trackingMask * 0.72 + (cyanFringe + pinkFringe) * 0.5));
        gl_FragColor = vec4(col, clamp(alpha * uOpacity, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export class Cassette3D {
  constructor(tape, { compact = false, shelfMode = false, deferStickers = false, hideCase = false, skipUpgraded = false, skipErased = false } = {}) {
    this.tape = tape;
    this.compact = compact;
    this.shelfMode = shelfMode;
    this.deferStickers = deferStickers;
    this._skipUpgraded = Boolean(skipUpgraded);
    this._skipErased = Boolean(skipErased);
    this._revealMode = Boolean(hideCase);
    this.root = new THREE.Group();
    this.disposables = [];

    // Articulation state
    this.lidAngle = 0;
    this.targetLidAngle = 0;
    this.extractProgress = 0;
    this.targetExtractProgress = 0;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;
    this.playbackRoll = 0;
    this.targetPlaybackRoll = 0;
    this.caseRetreat = 0;
    this.targetCaseRetreat = 0;

    this.spinSpeed = 0.35;
    this.holoMaterials = [];
    this.caseHousingGroup = null;
    this.lidPivot = null;
    this._lidCenterY = 0;
    this._lidFrontZ = 0;
    this.stickerPlane = null;
    this.stickerFxPlane = null;
    this.mechStickerPlane = null;
    this.ghostSlotsPlane = null;
    this.animatedStickers = [];
    this.specialFxPlanes = [];
    this._reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    this.slapGroup = null;
    this._slapItems = [];
    this._slapRings = [];
    this._slapDisposables = [];
    this.stageFxGroup = new THREE.Group();
    this.root.add(this.stageFxGroup);
    this._stageRings = [];
    this.tapeGroup = null;
    this.shellSubGroup = null;
    this.leftReelGroup = null;
    this.rightReelGroup = null;
    this.leftTapePack = null;
    this.rightTapePack = null;
    this.writeTabMesh = null;
    this.screwMeshes = [];
    this.ribbonMainMesh = null;
    this.ribbonTailMesh = null;
    this.cassetteBodyMat = null;
    this._baseShellColor = null;
    this._baseShellEmissive = null;
    this.shellEdgeLine = null;
    this.shellOutlineMesh = null;
    this._baseEdgeColor = null;
    this._styleCfg = getCassetteStyleConfig();
    this._caseW = this._styleCfg.caseW;
    this._caseH = this._styleCfg.caseH;
    this._caseD = this._styleCfg.caseD;
    this._tapeW = this._styleCfg.tapeW;
    this._tapeH = this._styleCfg.tapeH;
    this._tapeD = this._styleCfg.tapeD;
    this.pearlPlanes = [];
    this.posterMesh = null;
    this.posterTex = null;
    this.frontFooterMesh = null;
    this.labelMesh = null;
    this.labelTex = null;
    this._lastEraseCover = -1;
    this._lastMonoProgress = -1;
    this.footerMesh = null;
    this._vcrPose = null;
    this.spineMesh = null;
    this.backJCardMesh = null;
    this._reRecordWipeMesh = null;
    this._reRecordDisposables = [];
    this._eraserGroup = null;
    this._eraserDisposables = [];
    this._mechSlapItem = null;
    this._mechSlapDisposables = [];
    this.walkoutLabelVeilMesh = null;
    this.walkoutBackVeilMesh = null;
    this._walkoutDisposables = [];

    // Recycle tear state ('idle' | 'strain' | 'rip' | 'shatter')
    this.recyclePhase = 'idle';
    this.recycleProgress = 0;
    this._recycleBaseLeftR = 0.285;
    this._recycleBaseRightR = 0.17;

    this._build();

    if (hideCase && this.caseHousingGroup) {
      this.caseHousingGroup.visible = false;
    }
  }

  _track(item) {
    this.disposables.push(item);
    return item;
  }

  _addToyOutline(mesh, thickness, colorHex) {
    if (!getToyOutlinesEnabled() || thickness <= 0 || !mesh?.geometry) return null;
    const smoothGeo = this._track(createSmoothOutlineGeometry(mesh.geometry));
    const outlineMat = this._track(createToyOutlineMaterial(thickness, colorHex));
    const outlineMesh = new THREE.Mesh(smoothGeo, outlineMat);
    outlineMesh.name = '__toy_outline';
    outlineMesh.renderOrder = 0;
    mesh.add(outlineMesh);
    return outlineMesh;
  }

  _build() {
    const rarity = RARITIES[this.tape.rarity] || RARITIES.common;
    const holo = this.tape.holo || 'none';
    const isLost = Boolean(this.tape.lost);
    const styleCfg = this._styleCfg || getCassetteStyleConfig();
    const isToy = Boolean(styleCfg.isToy);
    const cW = isToy ? styleCfg.caseW : CASE_W;
    const cH = isToy ? styleCfg.caseH : CASE_H;
    const cD = isToy ? styleCfg.caseD : CASE_D;
    const tW = isToy ? styleCfg.tapeW : TAPE_W;
    const tH = isToy ? styleCfg.tapeH : TAPE_H;
    const tD = isToy ? styleCfg.tapeD : TAPE_D;
    this._caseW = cW;
    this._caseH = cH;
    this._caseD = cD;
    this._tapeW = tW;
    this._tapeH = tH;
    this._tapeD = tD;

    // Explicit Case Finish flags (material & shader speak for themselves!)
    const isGoldCase = holo === 'gold';
    const isPrismaCase = holo === 'prisma';
    const isFoilCase = holo === 'foil';
    const isGlitchCase = holo === 'glitch';
    const isHalloweenCase = holo === 'halloween';
    const isWinterCase = holo === 'winter';
    const isNeonCase = holo === 'neon90s';
    const hasCaseHolo = holo !== 'none';

    const statusUpper = String(this.tape.filmStatus || this.tape.status || '').toUpperCase();
    const hasStatusMark = statusUpper === 'ARCHIVED' || hasPreReleaseTag(this.tape) || hasSubBadgerPromo(this.tape);

    const hasStickers =
      (Array.isArray(this.tape.stickers) && this.tape.stickers.length > 0) ||
      Boolean(this.tape.serial) ||
      Boolean(this.tape.earlyFrom) ||
      isLost ||
      hasStatusMark;

    // -------------------------------------------------------------------------
    // 1. OUTER JEWEL CASE MATERIALS ("LA CASE")
    // -------------------------------------------------------------------------
    const toyPal = isToy ? resolveToyCasePalette(styleCfg, holo) : null;
    const toyOutlineT = isToy ? styleCfg.outlineThickness : 0;

    let casePaneColorHex = isToy ? toyPal.paneColor : '#F4F8FF';
    let casePaneOpacity = isToy ? toyPal.paneOpacity : 0.19;
    let casePaneRoughness = isToy ? toyPal.paneRoughness : 0.06;
    let casePaneMetalness = isToy ? toyPal.paneMetalness : 0.06;
    let edgeColorHex = 0xffffff;

    if (!isToy) {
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
    }

    // Lost Media KEEPS its case finish & stickers intact (§19.3) — only the red ERASED stamp marks it.
    const casePaneMat = this._track(
      createPhysicalMaterial({
        color: new THREE.Color(casePaneColorHex),
        transparent: true,
        opacity: casePaneOpacity,
        roughness: casePaneRoughness,
        metalness: casePaneMetalness,
        clearcoat: isToy ? 0.85 : 1.0,
        clearcoatRoughness: isWinterCase ? 0.28 : isToy ? 0.12 : 0.04,
        reflectivity: 1.0,
        ior: 1.49,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    let caseRimMat;
    let toyAccentMat = null;
    let toyBackShellMat = null;
    if (isToy) {
      caseRimMat = createPhysicalMaterial({
        color: new THREE.Color(toyPal.frameColor),
        emissive: new THREE.Color(toyPal.frameEmissive),
        transparent: toyPal.frameTransparent,
        opacity: toyPal.frameOpacity,
        roughness: toyPal.frameRoughness,
        metalness: toyPal.frameMetalness,
        clearcoat: toyPal.frameClearcoat,
        clearcoatRoughness: styleCfg.id === 'toy_chubby' ? 0.12 : 0.26,
        depthWrite: true,
      });
      toyAccentMat = this._track(
        createPhysicalMaterial({
          color: new THREE.Color(toyPal.accentColor),
          roughness: isGoldCase || isFoilCase ? 0.22 : styleCfg.id === 'toy_chubby' ? 0.28 : 0.72,
          metalness: isGoldCase ? 0.84 : isFoilCase ? 0.72 : 0.06,
          clearcoat: styleCfg.id === 'toy_chubby' ? 0.75 : 0.14,
        }),
      );
      toyBackShellMat = this._track(
        createPhysicalMaterial({
          color: new THREE.Color(toyPal.backShellColor),
          emissive: new THREE.Color(toyPal.frameEmissive),
          roughness: toyPal.frameRoughness,
          metalness: toyPal.frameMetalness,
          clearcoat: toyPal.frameClearcoat * 0.7,
        }),
      );
    } else if (isGoldCase) {
      caseRimMat = createPhysicalMaterial({
        color: 0xe8c254,
        roughness: 0.15,
        metalness: 0.94,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
    } else if (isGlitchCase) {
      caseRimMat = createPhysicalMaterial({
        color: 0x1a1e2c,
        emissive: 0x160926,
        roughness: 0.18,
        metalness: 0.88,
        clearcoat: 1.0,
      });
    } else if (isHalloweenCase) {
      caseRimMat = createPhysicalMaterial({
        color: 0x22122e,
        emissive: 0x240b00,
        roughness: 0.25,
        metalness: 0.42,
        clearcoat: 0.85,
      });
    } else if (isWinterCase) {
      caseRimMat = createPhysicalMaterial({
        color: 0xd0f3ff,
        transparent: true,
        opacity: 0.72,
        roughness: 0.26,
        metalness: 0.18,
        clearcoat: 0.9,
        depthWrite: false,
      });
    } else if (isNeonCase) {
      caseRimMat = createPhysicalMaterial({
        color: 0x18f0b8,
        transparent: true,
        opacity: 0.66,
        roughness: 0.12,
        metalness: 0.14,
        clearcoat: 1.0,
        depthWrite: false,
      });
    } else if (isFoilCase) {
      caseRimMat = createPhysicalMaterial({
        color: 0xdce4ee,
        transparent: true,
        opacity: 0.72,
        roughness: 0.1,
        metalness: 0.82,
        clearcoat: 1.0,
        depthWrite: false,
      });
    } else {
      caseRimMat = createPhysicalMaterial({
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
    // OUTER JEWEL CASE — BACK TRAY
    // -------------------------------------------------------------------------
    const trayGroup = new THREE.Group();
    caseHousingGroup.add(trayGroup);

    const pinY = isToy ? cH / 2 - (styleCfg.caseRadius < 0.06 ? 0.20 : 0.25) : CASE_H / 2 - 0.18;
    const pinZ = 0.04;

    if (isToy) {
      const frameT = styleCfg.frameThickness;
      const outerR = styleCfg.caseRadius;
      const innerR = Math.max(0.016, outerR - Math.min(0.045, outerR * 0.45));
      const winW = cW - frameT * 2;
      const winH = cH - frameT * 2;
      const trayDepth = cD * 0.60;
      const bevel = styleCfg.bevel ?? (styleCfg.id === 'toy_chubby' ? 0.036 : 0.024);

      // Continuous rounded tray rim frame (zero seam at corners!)
      const trayFrameGeo = this._track(
        createRoundedFrameGeometry(cW, cH, winW, winH, trayDepth, outerR, innerR, bevel),
      );
      const trayFrame = new THREE.Mesh(trayFrameGeo, caseRimMat);
      trayFrame.position.z = -cD / 2 + trayDepth / 2;
      this._addToyOutline(trayFrame, toyOutlineT, toyPal.outlineColor);
      trayGroup.add(trayFrame);

      if (styleCfg.solidCaseFrame) {
        // Prop. B (Écrin Cosy): solid matte rounded back shell framing the J-card
        const solidBackGeo = this._track(
          new RoundedBoxGeometry(cW - 0.03, cH - 0.03, 0.068, 4, outerR * 0.88),
        );
        const solidBack = new THREE.Mesh(solidBackGeo, toyBackShellMat);
        solidBack.position.z = -cD / 2 + 0.036;
        trayGroup.add(solidBack);
      } else {
        // Prop. A & C: rounded clear crystal rear window pane
        const backPaneGeo = this._track(
          createRoundedPaneGeometry(winW + 0.06, winH + 0.06, innerR),
        );
        const backPane = new THREE.Mesh(backPaneGeo, casePaneMat);
        backPane.position.z = -cD / 2 + 0.022;
        trayGroup.add(backPane);
      }

      // Rounded interior cassette cradle ledge & twin spindle posts
      const ribGeo = this._track(new RoundedBoxGeometry(winW - 0.14, 0.055, 0.12, 3, 0.022));
      const pocketRib = new THREE.Mesh(ribGeo, toyAccentMat);
      pocketRib.position.set(0, -cH / 2 + 0.48, -cD / 2 + 0.11);
      trayGroup.add(pocketRib);

      const hubPostGeo = this._track(new THREE.CylinderGeometry(0.135, 0.145, 0.14, 18));
      hubPostGeo.rotateX(Math.PI / 2);
      [-0.44, 0.44].forEach((hx) => {
        const post = new THREE.Mesh(hubPostGeo, caseRimMat);
        post.position.set(hx, -0.66, -cD / 2 + 0.11);
        trayGroup.add(post);
      });

      // Toy hinge buttons on left & right
      const pinR = styleCfg.hingeRadius ?? 0.085;
      const pinGeo = this._track(new THREE.CylinderGeometry(pinR, pinR, 0.10, 18));
      pinGeo.rotateZ(Math.PI / 2);
      [-1, 1].forEach((dir) => {
        const pin = new THREE.Mesh(pinGeo, toyAccentMat);
        pin.position.set(dir * (cW / 2 + 0.028), pinY, pinZ);
        this._addToyOutline(pin, toyOutlineT * 0.8, toyPal.outlineColor);
        trayGroup.add(pin);
      });
    } else {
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

      const pinGeo = this._track(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 16));
      pinGeo.rotateZ(Math.PI / 2);
      [-1, 1].forEach((dir) => {
        const pin = new THREE.Mesh(pinGeo, caseRimMat);
        pin.position.set(dir * (CASE_W / 2 + 0.028), pinY, pinZ);
        addEdgeLines(pin, 0.65, edgeColorHex);
        trayGroup.add(pin);
      });
    }

    // Back J-Card archival sticker (NO barcode, handwritten provenance box!)
    // Skipped in shelfMode since the rear face is tucked inside the caddy shelf
    if (!this.compact && !this.shelfMode) {
      if (hasCaseHolo) {
        const backHoloMat = this._track(createCaseHoloShader(holo));
        this.holoMaterials.push(backHoloMat);
        const backHoloGeo = this._track(
          isToy
            ? createRoundedPaneGeometry(
                cW - 0.10,
                cH - 0.10,
                Math.max(0.016, styleCfg.caseRadius - Math.min(0.04, styleCfg.caseRadius * 0.45)),
              )
            : new THREE.PlaneGeometry(CASE_W - 0.06, CASE_H - 0.06),
        );
        const backHolo = new THREE.Mesh(backHoloGeo, backHoloMat);
        backHolo.rotation.y = Math.PI;
        backHolo.position.z = -cD / 2 - (isToy ? 0.005 : 0.002);
        trayGroup.add(backHolo);
      }

      const backTex = this._track(createBackJCardTexture(this.tape));
      const backCardGeo = this._track(new THREE.PlaneGeometry(CASE_W - 0.08, CASE_H - 0.08));
      const backCardMat = this._track(
        createStandardMaterial({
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
      backCard.position.z = -cD / 2 - (isToy ? 0.011 : 0.007);
      this.backJCardMesh = backCard;
      trayGroup.add(backCard);
    }

    if (!this.compact) {
      const spineTex = this._track(createSpineTexture(this.tape));
      // Pasted ON THE OUTSIDE of the case's left spine (below the hinge ear) so it stays 100% visible on EVERY case finish!
      const spineW = isToy ? Math.min(0.36, cD - 0.16) : CASE_D - 0.14;
      const spineH = isToy ? cH - 0.72 : CASE_H - 0.54;
      const spineGeo = this._track(new THREE.PlaneGeometry(spineW, spineH));
      const spineMat = this._track(
        createStandardMaterial({
          map: spineTex,
          alphaTest: 0.5,
          roughness: isGoldCase || isFoilCase ? 0.32 : 0.78,
          metalness: isGoldCase ? 0.52 : isFoilCase ? 0.42 : 0.04,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      const spine = new THREE.Mesh(spineGeo, spineMat);
      spine.rotation.y = -Math.PI / 2;
      spine.position.set(-cW / 2 - (isToy ? 0.009 : 0.006), -0.16, -0.04);
      this.spineMesh = spine;
      trayGroup.add(spine);

      // Animated holographic / chrome / 24K gold / glitch reflection sweep directly on the SPINE
      if (hasCaseHolo) {
        const spineHoloMat = this._track(createCaseHoloShader(holo));
        this.holoMaterials.push(spineHoloMat);
        const spineHoloGeo = this._track(new THREE.PlaneGeometry(spineW + 0.04, spineH + 0.08));
        const spineHolo = new THREE.Mesh(spineHoloGeo, spineHoloMat);
        spineHolo.rotation.y = -Math.PI / 2;
        spineHolo.position.set(-cW / 2 - (isToy ? 0.014 : 0.012), -0.16, -0.04);
        trayGroup.add(spineHolo);
      }
    }

    // -------------------------------------------------------------------------
    // 2. HINGED JEWEL CASE FRONT LID (EXPLICIT FINISH SHADER + RANDOM STICKERS!)
    // -------------------------------------------------------------------------
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, pinY, pinZ);
    this.lidPivot = lidPivot;
    caseHousingGroup.add(lidPivot);

    const lidCenterY = -pinY;
    const lidFrontZ = cD / 2 - pinZ;
    this._lidCenterY = lidCenterY;
    this._lidFrontZ = lidFrontZ;

    this.slapGroup = new THREE.Group();
    lidPivot.add(this.slapGroup);

    if (isToy) {
      const frameT = styleCfg.frameThickness;
      const outerR = styleCfg.caseRadius;
      const innerR = Math.max(0.016, outerR - Math.min(0.045, outerR * 0.45));
      const winW = cW - frameT * 2;
      const winH = cH - frameT * 2;
      const lidRimDepth = cD * 0.42;
      const bevel = styleCfg.bevel ?? (styleCfg.id === 'toy_chubby' ? 0.036 : 0.024);

      // Front rounded perimeter frame (solid/satin molding with warm-brown outline!)
      const lidFrameGeo = this._track(
        createRoundedFrameGeometry(cW, cH, winW, winH, lidRimDepth, outerR, innerR, bevel),
      );
      const lidFrame = new THREE.Mesh(lidFrameGeo, caseRimMat);
      lidFrame.position.set(0, lidCenterY, lidFrontZ - lidRimDepth / 2);
      this._addToyOutline(lidFrame, toyOutlineT, toyPal.outlineColor);
      lidPivot.add(lidFrame);

      // Prop. B (Écrin Cosy): inner two-tone wood/gold/accent picture-frame bezel around the crystal window!
      if (styleCfg.solidCaseFrame) {
        const trimGeo = this._track(
          createRoundedFrameGeometry(
            winW + 0.09,
            winH + 0.09,
            winW - 0.015,
            winH - 0.015,
            0.052,
            innerR + 0.03,
            Math.max(0.03, innerR - 0.01),
            0.014,
          ),
        );
        const trimMesh = new THREE.Mesh(trimGeo, toyAccentMat);
        trimMesh.position.set(0, lidCenterY, lidFrontZ - 0.012);
        lidPivot.add(trimMesh);
      }

      // Clear rounded viewing glass seated cleanly inside the front frame
      const lidPaneGeo = this._track(
        createRoundedPaneGeometry(winW + 0.06, winH + 0.06, innerR),
      );
      const lidPane = new THREE.Mesh(lidPaneGeo, casePaneMat);
      lidPane.position.set(0, lidCenterY, lidFrontZ - 0.008);
      lidPivot.add(lidPane);

      // Cute rounded bottom thumb-latch / clasp on Prop. B & Prop. C
      if (styleCfg.cozyLatch) {
        const latchW = styleCfg.id === 'toy_chubby' ? 0.54 : 0.48;
        const latchH = styleCfg.id === 'toy_chubby' ? 0.13 : 0.11;
        const latchGeo = this._track(new RoundedBoxGeometry(latchW, latchH, 0.13, 4, 0.048));
        const latch = new THREE.Mesh(latchGeo, toyAccentMat);
        latch.position.set(0, lidCenterY - cH / 2 + 0.025, lidFrontZ - 0.05);
        this._addToyOutline(latch, toyOutlineT * 0.8, toyPal.outlineColor);
        lidPivot.add(latch);
      }

      // Toy hinge ears wrapping the twin pins
      const earR = styleCfg.earRadius ?? 0.035;
      const earW = styleCfg.caseRadius < 0.06 ? 0.072 : 0.09;
      const earH = styleCfg.caseRadius < 0.06 ? 0.36 : 0.34;
      const earGeo = this._track(new RoundedBoxGeometry(earW, earH, 0.28, 3, earR));
      [-1, 1].forEach((dir) => {
        const ear = new THREE.Mesh(earGeo, caseRimMat);
        ear.position.set(dir * (cW / 2 + 0.016), 0.01, 0.06);
        this._addToyOutline(ear, toyOutlineT * 0.72, toyPal.outlineColor);
        lidPivot.add(ear);
      });
    } else {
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
    }

    // Dynamic Case Finish Shader (Foil / Prisma / Gold / Glitch / Event cases)
    if (hasCaseHolo && !this.compact) {
      const lidHoloMat = this._track(createCaseHoloShader(holo, isToy ? 0.56 : 1.0));
      this.holoMaterials.push(lidHoloMat);
      const lidHoloGeo = this._track(
        isToy
          ? createRoundedPaneGeometry(
              cW - styleCfg.frameThickness * 1.5,
              cH - styleCfg.frameThickness * 1.5,
              Math.max(0.016, styleCfg.caseRadius - Math.min(0.04, styleCfg.caseRadius * 0.45)),
            )
          : new THREE.PlaneGeometry(CASE_W - 0.06, CASE_H - 0.06),
      );
      const lidHoloPlane = new THREE.Mesh(lidHoloGeo, lidHoloMat);
      lidHoloPlane.position.set(0, lidCenterY, lidFrontZ + (isToy ? 0.008 : WALL_T * 0.45));
      lidHoloPlane.renderOrder = 2;
      lidPivot.add(lidHoloPlane);
    }

    // Collector / Seasonal / Mechanical Stickers pasted directly ON the outer lid
    if (hasStickers && !this.compact) {
      const stickerTex = this._track(
        createCaseStickerOverlayTexture(this.tape, {
          skipAnimated: true,
          skipBespoke3D: true,
          skipUpgraded: this._skipUpgraded,
          skipErased: this._skipErased,
        }),
      );
      const stickerMat = this._track(
        createStandardMaterial({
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
      stickerPlane.renderOrder = 11;
      stickerPlane.visible = !this.deferStickers;
      this.stickerPlane = stickerPlane;
      lidPivot.add(stickerPlane);

      // Live animated stickers (rec blinking LED, loading LCD bar, 404 RGB glitch, seen_it lenticular blink)
      const rawStickers = Array.isArray(this.tape.stickers) ? this.tape.stickers : [];
      const globalScale = Number.isFinite(this.tape.stickerScaleMult)
        ? this.tape.stickerScaleMult
        : DEFAULT_STICKER_RENDER_SCALE;
      const lidW = CASE_W - 0.04;
      const lidH = CASE_H - 0.04;
      let animIdx = 0;

      for (const item of rawStickers) {
        const id = typeof item === 'string' ? item : item.id;
        if (!ANIMATED_STICKER_IDS.has(id) || !STICKER_CATALOG[id]) continue;

        const tf = resolveStickerTransform(item, globalScale);
        const w = (320 / 768) * lidW * tf.scale;
        const h = (240 / 1152) * lidH * tf.scale;
        const targetX = (tf.x / 768 - 0.5) * lidW;
        const targetY = lidCenterY + (0.5 - tf.y / 1152) * lidH;
        const initialState = computeAnimatedStickerState(id, 0, 0, this._reducedMotion);
        const meta = {
          pulledAt: this.tape?.pulledAt,
          name: typeof item === 'object' ? (item.name || item.paramValue || item.param_value || null) : null,
        };

        const animTex = this._track(createSingleStickerTexture(id, initialState, meta));
        const animMat = this._track(
          createStandardMaterial({
            map: animTex,
            transparent: true,
            roughness: 0.32,
            metalness: 0.12,
            depthWrite: false,
          }),
        );
        const animGeo = this._track(new THREE.PlaneGeometry(w, h));
        const animMesh = new THREE.Mesh(animGeo, animMat);
        animMesh.position.set(targetX, targetY, lidFrontZ + WALL_T * 0.53 + animIdx * 0.002);
        animMesh.rotation.z = -tf.rot;
        animMesh.renderOrder = 12;
        animMesh.visible = !this.deferStickers;
        lidPivot.add(animMesh);

        this.animatedStickers.push({
          id,
          meta,
          mesh: animMesh,
          tex: animTex,
          lastState: initialState,
        });
        animIdx++;
      }

      // Tilt-reactive 3D FX overlay strictly masked onto gloss / holo / phospho / glitter stickers
      const stickerFxMask = createCaseStickerFxMaskTexture(this.tape);
      if (stickerFxMask) {
        this._track(stickerFxMask);
        const stickerFxMat = this._track(createStickerFxShader(stickerFxMask));
        this.holoMaterials.push(stickerFxMat);
        const stickerFxPlane = new THREE.Mesh(
          this._track(new THREE.PlaneGeometry(CASE_W - 0.04, CASE_H - 0.04)),
          stickerFxMat,
        );
        stickerFxPlane.position.set(0, lidCenterY, lidFrontZ + WALL_T * 0.56);
        stickerFxPlane.renderOrder = 13;
        stickerFxPlane.visible = !this.deferStickers;
        this.stickerFxPlane = stickerFxPlane;
        lidPivot.add(stickerFxPlane);
      }

      // Dedicated 3D material stickers:
      //  - `llama` (Lama copieur): dual-silhouette velvet flock (back grey carbon copy + front jet black)
      let bespokeIdx = 0;
      for (const item of rawStickers) {
        const id = typeof item === 'string' ? item : item.id;
        if (!BESPOKE_3D_STICKER_IDS.has(id) || !STICKER_CATALOG[id]) continue;

        const tf = resolveStickerTransform(item, globalScale);
        const w = (320 / 768) * lidW * tf.scale;
        const h = (240 / 1152) * lidH * tf.scale;
        const targetX = (tf.x / 768 - 0.5) * lidW;
        const targetY = lidCenterY + (0.5 - tf.y / 1152) * lidH;
        const rotZ = -tf.rot;

        let fxGeo = null;
        let fxMat = null;

        if (id === 'llama') {
          const assets = createLlamaVelvet3DAssets();
          this._track(assets.map);
          this._track(assets.maskMap);
          fxGeo = this._track(new THREE.PlaneGeometry(w, h));
          fxMat = this._track(createVelvetFlockShader(assets.map, assets.maskMap));
        }

        if (fxGeo && fxMat) {
          this.holoMaterials.push(fxMat);
          const fxMesh = new THREE.Mesh(fxGeo, fxMat);
          fxMesh.position.set(targetX, targetY, lidFrontZ + WALL_T * 0.535 + bespokeIdx * 0.004);
          fxMesh.rotation.z = rotZ;
          fxMesh.renderOrder = 12;
          fxMesh.visible = !this.deferStickers;
          lidPivot.add(fxMesh);
          this.specialFxPlanes.push(fxMesh);
          bespokeIdx++;
        }
      }

      // Mechanical-only overlay (early pull / erased; serial & pre-release slap in Stage 3!) shown while stickers animate in
      if (this.deferStickers && (Boolean(this.tape.earlyFrom) || isLost)) {
        const mechTex = this._track(
          createCaseStickerOverlayTexture(this.tape, {
            skipDecorative: true,
            skipSerial: true,
            skipPreRelease: true,
            skipSubBadger: true,
          }),
        );
        const mechMat = this._track(
          createStandardMaterial({
            map: mechTex,
            transparent: true,
            roughness: 0.36,
            metalness: 0.14,
            depthWrite: false,
          }),
        );
        const mechPlane = new THREE.Mesh(
          this._track(new THREE.PlaneGeometry(CASE_W - 0.04, CASE_H - 0.04)),
          mechMat,
        );
        mechPlane.position.set(0, lidCenterY, lidFrontZ + WALL_T * 0.51);
        mechPlane.renderOrder = 10;
        this.mechStickerPlane = mechPlane;
        lidPivot.add(mechPlane);
      }
    }

    // -------------------------------------------------------------------------
    // 3. EXTRACTABLE INNER MINI-CASSETTE (7-TIER RARITY SHELL COLOR!)
    // -------------------------------------------------------------------------
    const tapeGroup = new THREE.Group();
    tapeGroup.position.set(0, -0.02, -0.015);
    this.tapeGroup = tapeGroup;
    this.root.add(tapeGroup);

    // Separate shell sub-group so during recycling the gutted shell can recoil & drop
    // while the torn-out 3D reels & unspooling magnetic ribbon remain front-and-center!
    const shellSubGroup = new THREE.Group();
    this.shellSubGroup = shellSubGroup;
    tapeGroup.add(shellSubGroup);

    const isLegendaryTape = rarity.id === 'legendary';
    const isIconicTape = rarity.id === 'iconic';
    const isMythicTape = rarity.id === 'mythic';

    // Lost Media KEEPS its fixed rarity shell color (§19.3)
    const isToyPorcelainIconic = isToy && isIconicTape;
    const toyShellParams = isToy ? resolveToyShellMaterialParams(styleCfg, rarity) : null;
    if (isToyPorcelainIconic && toyShellParams) {
      const porcelainTex = getChinesePorcelainTextures();
      toyShellParams.map = porcelainTex.map;
      toyShellParams.bumpMap = porcelainTex.bumpMap;
      toyShellParams.bumpScale = 0.008;
    }
    const shellColor = isToy ? toyShellParams.color : new THREE.Color(rarity.shellHex);
    const cassetteBodyMat = this._track(
      createPhysicalMaterial(
        isToy
          ? toyShellParams
          : {
              color: shellColor,
              emissive: isIconicTape ? 0x2c2416 : isMythicTape ? 0x26040d : 0x000000,
              transparent: Boolean(rarity.transparent),
              opacity: rarity.opacity ?? 0.92,
              roughness: isIconicTape ? 0.1 : isLegendaryTape ? 0.2 : 0.24,
              metalness: isLegendaryTape ? 0.86 : isIconicTape ? 0.22 : 0.08,
              clearcoat: isIconicTape ? 1.0 : 0.72,
              clearcoatRoughness: isIconicTape ? 0.04 : 0.2,
            },
      ),
    );

    const shellGeo = this._track(
      isToy
        ? new RoundedBoxGeometry(tW, tH, tD, styleCfg.tapeRadius < 0.05 ? 3 : 5, styleCfg.tapeRadius)
        : new THREE.BoxGeometry(TAPE_W, TAPE_H, TAPE_D),
    );
    if (isToyPorcelainIconic) {
      remapPorcelainBoxUVs(shellGeo);
    }
    const shellMesh = new THREE.Mesh(shellGeo, cassetteBodyMat);
    this.cassetteBodyMat = cassetteBodyMat;
    this._baseShellColor = shellColor.clone();
    this._baseShellEmissive = cassetteBodyMat.emissive.clone();
    if (isToy) {
      this.shellEdgeLine = null;
      this.shellOutlineMesh = this._addToyOutline(
        shellMesh,
        toyOutlineT * 0.95,
        isIconicTape
          ? '#1E3470'
          : isMythicTape
            ? '#5E162B'
            : isLegendaryTape
              ? '#6D4F14'
              : styleCfg.outlineColor,
      );
    } else {
      const shellEdgeLine = addEdgeLines(
        shellMesh,
        isIconicTape ? 0.85 : isLegendaryTape ? 0.42 : 0.26,
        isIconicTape ? 0xf2c94c : isLegendaryTape ? 0xfff3c4 : 0xffffff,
      );
      this.shellEdgeLine = shellEdgeLine;
      this._baseEdgeColor = shellEdgeLine.material.color.clone();
      this._baseEdgeOpacity = shellEdgeLine.material.opacity;
    }
    shellSubGroup.add(shellMesh);

    // Premium animated sheen & metallic jewelry inlays for Iconic (Chinese Porcelain + Gilt Trim) & Mythic (Ruby Lacquer + Rose-Gold)
    const isToyPremiumTape = isToy && (isIconicTape || isMythicTape);
    let toyPremiumMetalMat = null;
    let toyPorcelainCobaltMat = null;
    if (isToyPremiumTape) {
      toyPremiumMetalMat = this._track(
        createPhysicalMaterial(
          isIconicTape
            ? {
                color: 0xeed076,
                emissive: 0x2c1f05,
                emissiveIntensity: 0.18,
                roughness: 0.16,
                metalness: 0.92,
                clearcoat: 1.0,
                clearcoatRoughness: 0.05,
              }
            : {
                color: 0xf8b4c8,
                emissive: 0x3b081a,
                emissiveIntensity: 0.22,
                roughness: 0.16,
                metalness: 0.88,
                clearcoat: 1.0,
                clearcoatRoughness: 0.06,
              },
        ),
      );
      if (isIconicTape) {
        toyPorcelainCobaltMat = this._track(
          createPhysicalMaterial({
            color: 0x1b3b99,
            roughness: 0.12,
            metalness: 0.06,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
          }),
        );
      }
    }

    if ((isIconicTape || isToyPremiumTape) && !this.compact) {
      // Sur la Porcelaine de Chine (Iconic en style jouet), on laisse le vrai vernis PBR (clearcoat 1.0)
      // refléter la lumière sans voile additif blanc qui délaverait le bleu de cobalt !
      if (!isToyPorcelainIconic) {
        const pearlMat = this._track(
          isToyPremiumTape
            ? createToyPremiumShellShader('mythic')
            : createIconicPearlShader(),
        );
        this.holoMaterials.push(pearlMat);
        const pearlPlane = new THREE.Mesh(
          this._track(
            isToy
              ? createRoundedPaneGeometry(
                  tW - 0.05,
                  tH - 0.05,
                  Math.max(0.018, styleCfg.tapeRadius - 0.015),
                )
              : new THREE.PlaneGeometry(TAPE_W - 0.02, TAPE_H - 0.02),
          ),
          pearlMat,
        );
        pearlPlane.position.z = tD / 2 + 0.003;
        shellSubGroup.add(pearlPlane);

        const pearlSpinePlane = new THREE.Mesh(
          this._track(new THREE.PlaneGeometry(tD - 0.05, tH - 0.16)),
          pearlMat,
        );
        pearlSpinePlane.rotation.y = -Math.PI / 2;
        pearlSpinePlane.position.x = -tW / 2 - 0.003;
        shellSubGroup.add(pearlSpinePlane);
        this.pearlPlanes.push(pearlPlane, pearlSpinePlane);

        if (isToyPremiumTape) {
          const pearlRightSpine = new THREE.Mesh(
            this._track(new THREE.PlaneGeometry(tD - 0.05, tH - 0.16)),
            pearlMat,
          );
          pearlRightSpine.rotation.y = Math.PI / 2;
          pearlRightSpine.position.x = tW / 2 + 0.003;
          shellSubGroup.add(pearlRightSpine);

          const pearlBackPlane = new THREE.Mesh(
            this._track(
              createRoundedPaneGeometry(
                tW - 0.05,
                tH - 0.05,
                Math.max(0.018, styleCfg.tapeRadius - 0.015),
              ),
            ),
            pearlMat,
          );
          pearlBackPlane.rotation.y = Math.PI;
          pearlBackPlane.position.z = -tD / 2 - 0.003;
          shellSubGroup.add(pearlBackPlane);
          this.pearlPlanes.push(pearlRightSpine, pearlBackPlane);
        }
      }

      if (isToyPremiumTape) {
        // 3D metallic jewel bezel inlaid around the 2:3 movie poster (ultra-fine gilt hairline on Porcelain so cobalt vines shine!)
        const bezelPad = isToyPorcelainIconic ? 0.032 : 0.07;
        const posterTrimGeo = this._track(
          createRoundedFrameGeometry(
            1.86 + bezelPad,
            2.79 + bezelPad,
            1.855,
            2.785,
            isToyPorcelainIconic ? 0.016 : 0.024,
            0.026,
            0.012,
            isToyPorcelainIconic ? 0.004 : 0.007,
          ),
        );
        const posterTrimMesh = new THREE.Mesh(posterTrimGeo, toyPremiumMetalMat);
        posterTrimMesh.position.set(0, 0.045, tD / 2 + 0.003);
        shellSubGroup.add(posterTrimMesh);
      }
    }

    // Subtle dark inner chassis core so translucent colored plastics show rich depth (retro mode)
    if (!isToy) {
      const coreMesh = new THREE.Mesh(
        this._track(new THREE.BoxGeometry(TAPE_W - 0.22, TAPE_H - 0.36, TAPE_D * 0.44)),
        this._track(createStandardMaterial({ color: 0x121318, roughness: 0.85 })),
      );
      coreMesh.position.z = -0.01;
      shellSubGroup.add(coreMesh);
    }

    // -------------------------------------------------------------------------
    // 3a. FRONT FACE OF INNER MINI-CASSETTE (Piste D): FULL 2:3 MOVIE POSTER + COMPACT FOOTER
    //     Shell color forms the frame around the 186×279 u poster.
    // -------------------------------------------------------------------------
    const posterTex = this._track(createFrontPosterTexture(this.tape));
    this.posterTex = posterTex;
    const posterMesh = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(1.86, 2.79)),
      this._track(
        createPhysicalMaterial(
          isToy
            ? {
                map: posterTex,
                transparent: true,
                roughness: styleCfg.id === 'toy_chubby' ? 0.20 : 0.46,
                metalness: 0.02,
                clearcoat: styleCfg.id === 'toy_chubby' ? 0.65 : 0.16,
                clearcoatRoughness: 0.18,
                envMapIntensity: 0.85,
              }
            : {
                map: posterTex,
                transparent: true,
                roughness: 0.14,
                metalness: 0.04,
                clearcoat: 1.0,
                clearcoatRoughness: 0.06,
                envMapIntensity: 1.35,
              },
        ),
      ),
    );
    posterMesh.position.set(0, 0.045, tD / 2 + 0.008);
    this.posterMesh = posterMesh;
    shellSubGroup.add(posterMesh);

    if (!this.compact) {
      const frontFooterTex = this._track(createFrontPosterFooterTexture(this.tape));
      const frontFooterMesh = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(TAPE_W - 0.04, 0.15)),
        this._track(new THREE.MeshBasicMaterial({ map: frontFooterTex, transparent: true })),
      );
      frontFooterMesh.position.set(0, -1.435, tD / 2 + 0.009);
      this.frontFooterMesh = frontFooterMesh;
      shellSubGroup.add(frontFooterMesh);
    }

    // -------------------------------------------------------------------------
    // 3b. BACK FACE OF INNER MINI-CASSETTE (Piste D): MECHANICAL HARDWARE
    // -------------------------------------------------------------------------
    const backMechGroup = new THREE.Group();
    backMechGroup.rotation.y = Math.PI;
    shellSubGroup.add(backMechGroup);

    // Independent mechanical parts (screws, reels, ribbons) rotated π around Y for recycle ejection
    const backPartsGroup = new THREE.Group();
    backPartsGroup.rotation.y = Math.PI;
    tapeGroup.add(backPartsGroup);

    // Top horizontal molded grip ribs (back face)
    const isCrispToy = isToy && styleCfg.caseRadius < 0.06;
    const ribGeo = this._track(
      isToy
        ? new RoundedBoxGeometry(tW * (isCrispToy ? 0.66 : 0.62), isCrispToy ? 0.036 : 0.042, 0.028, 3, isCrispToy ? 0.008 : 0.014)
        : new THREE.BoxGeometry(TAPE_W * 0.68, 0.032, 0.02),
    );
    const ribMat = toyPorcelainCobaltMat
      ? toyPorcelainCobaltMat
      : toyPremiumMetalMat
        ? toyPremiumMetalMat
        : this._track(
            createStandardMaterial({
              color: isIconicTape ? 0xd4ae48 : isToy ? 0x3b2c25 : 0x101216,
              roughness: isIconicTape ? 0.25 : isToy ? 0.78 : 0.6,
              metalness: isIconicTape ? 0.85 : 0.04,
            }),
          );
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(0, tH / 2 - 0.13 - i * 0.062, tD / 2 + 0.004);
      backMechGroup.add(rib);
    }

    // 4 metallic corner screws (24K gold screws on Iconic, rose-gold on Mythic, warm brass/button domes in toy styles!)
    const screwGeo = this._track(
      isToy
        ? new THREE.CylinderGeometry(0.046, 0.048, 0.026, 16)
        : new THREE.CylinderGeometry(0.036, 0.036, 0.02, 12),
    );
    screwGeo.rotateX(Math.PI / 2);
    const screwMat = toyPremiumMetalMat
      ? toyPremiumMetalMat
      : this._track(
          createStandardMaterial({
            color: isIconicTape ? 0xf2c94c : isToy ? 0xe6cfa2 : 0xc8ccd4,
            roughness: isToy ? 0.42 : 0.22,
            metalness: isToy ? 0.45 : 0.92,
          }),
        );
    [
      [-tW / 2 + 0.15, tH / 2 - 0.15, -1, 1],
      [tW / 2 - 0.15, tH / 2 - 0.15, 1, 1],
      [-tW / 2 + 0.15, -tH / 2 + 0.16, -1, -1],
      [tW / 2 - 0.15, -tH / 2 + 0.16, 1, -1],
    ].forEach(([sx, sy, dx, dy]) => {
      const screw = new THREE.Mesh(screwGeo, screwMat);
      screw.position.set(sx, sy, tD / 2 + 0.004);
      screw.userData.basePos = new THREE.Vector3(sx, sy, tD / 2 + 0.004);
      screw.userData.ejectDir = new THREE.Vector3(dx * 0.95, dy * 0.72, 1.35);
      this.screwMeshes.push(screw);
      backPartsGroup.add(screw);
    });

    // Archival paper label (on back mechanical face)
    const labelW = TAPE_W - 0.24;
    const labelH = 1.3;
    const labelTex = this._track(createFrontLabelTexture(this.tape));
    this.labelTex = labelTex;
    const labelMesh = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(labelW, labelH)),
      this._track(createStandardMaterial({ map: labelTex, roughness: 0.84, metalness: 0.02 })),
    );
    labelMesh.position.set(0, 0.44, tD / 2 + 0.009);
    this.labelMesh = labelMesh;
    backMechGroup.add(labelMesh);

    // Recessed Dark Tape Window + Empty Interior Spindle Sockets (revealed when reels are ripped!)
    const winW = 1.46;
    const winH = 0.68;
    const winY = -0.66;
    const winFrame = new THREE.Mesh(
      this._track(
        isToy
          ? new RoundedBoxGeometry(winW + 0.05, winH + 0.05, 0.048, 3, styleCfg.windowRadius ?? 0.09)
          : new THREE.BoxGeometry(winW, winH, 0.04),
      ),
      this._track(
        createStandardMaterial({
          color:
            isToyPremiumTape && isIconicTape
              ? 0x122354
              : isToyPremiumTape && isMythicTape
                ? 0x2b0714
                : isToy
                  ? 0x261d19
                  : 0x0a0a0d,
          roughness: isToyPremiumTape && isIconicTape ? 0.28 : isToy ? 0.78 : 0.4,
        }),
      ),
    );
    winFrame.position.set(0, winY, tD / 2 - 0.006);
    backMechGroup.add(winFrame);

    // Metallic jewel bezel framing the rear tape window on Toy Mythic (rose-gold) & Iconic (24K gold)
    if (isToyPremiumTape && toyPremiumMetalMat) {
      const winBezelGeo = this._track(
        createRoundedFrameGeometry(
          winW + 0.13,
          winH + 0.13,
          winW + 0.035,
          winH + 0.035,
          0.032,
          (styleCfg.windowRadius ?? 0.05) + 0.02,
          Math.max(0.015, styleCfg.windowRadius ?? 0.03),
          0.008,
        ),
      );
      const winBezel = new THREE.Mesh(winBezelGeo, toyPremiumMetalMat);
      winBezel.position.set(0, winY, tD / 2 + 0.004);
      backMechGroup.add(winBezel);
    }

    const socketGeo = this._track(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 20));
    socketGeo.rotateX(Math.PI / 2);
    const socketMat = this._track(new THREE.MeshBasicMaterial({ color: isToy ? 0x17110e : 0x040406 }));
    const spindlePinGeo = this._track(new THREE.CylinderGeometry(0.032, 0.036, 0.04, 12));
    spindlePinGeo.rotateX(Math.PI / 2);
    const spindlePinMat = this._track(
      createStandardMaterial({ color: 0x7b808c, roughness: 0.3, metalness: 0.88 }),
    );
    [-0.44, 0.44].forEach((sx) => {
      const sock = new THREE.Mesh(socketGeo, socketMat);
      sock.position.set(sx, winY, tD / 2 + 0.01);
      backMechGroup.add(sock);
      const pin = new THREE.Mesh(spindlePinGeo, spindlePinMat);
      pin.position.set(sx, winY, tD / 2 + 0.007);
      backMechGroup.add(pin);
    });

    const buildReel = (xPos, initialRadius) => {
      const reelGroup = new THREE.Group();
      reelGroup.position.set(xPos, winY, tD / 2 + 0.012);
      reelGroup.userData.basePos = new THREE.Vector3(xPos, winY, tD / 2 + 0.012);

      const packGeo = this._track(new THREE.CylinderGeometry(1, 1, isToy ? 0.034 : 0.022, 28));
      packGeo.rotateX(Math.PI / 2);
      // Brown magnetic oxide normally; demagnetized grey (#7C7873) when erased (§19.6)
      const pack = new THREE.Mesh(
        packGeo,
        this._track(
          createStandardMaterial({
            color: isLost ? 0x7c7873 : isToy ? 0x4b3326 : 0x3b2a20,
            roughness: isLost ? 0.78 : isToy ? 0.82 : 0.65,
            metalness: isLost ? 0.04 : isToy ? 0.04 : 0.12,
          }),
        ),
      );
      pack.scale.set(initialRadius, initialRadius, 1);
      pack.visible = true;
      reelGroup.add(pack);

      const hubRadius = isToy ? 0.128 : 0.115;
      const hubGeo = this._track(new THREE.CylinderGeometry(hubRadius, hubRadius, isToy ? 0.044 : 0.032, 22));
      hubGeo.rotateX(Math.PI / 2);
      const hubMesh = new THREE.Mesh(
        hubGeo,
        toyPremiumMetalMat
          ? toyPremiumMetalMat
          : this._track(
              createStandardMaterial({
                color: isIconicTape ? 0xf4d57b : isToy ? 0xfaf2e2 : 0xe8e6e1,
                roughness: isIconicTape ? 0.25 : isToy ? 0.72 : 0.45,
                metalness: isIconicTape ? 0.82 : 0.04,
              }),
            ),
      );
      reelGroup.add(hubMesh);

      const holeGeo = this._track(new THREE.CylinderGeometry(0.05, 0.05, isToy ? 0.05 : 0.038, 16));
      holeGeo.rotateX(Math.PI / 2);
      const holeMat = this._track(
        new THREE.MeshBasicMaterial({
          color: isToyPorcelainIconic ? 0x15296b : isToy ? 0x3c271d : 0x121316,
        }),
      );
      reelGroup.add(new THREE.Mesh(holeGeo, holeMat));

      const toothGeo = this._track(new THREE.BoxGeometry(isToy ? 0.028 : 0.022, 0.18, isToy ? 0.048 : 0.036));
      for (let t = 0; t < 2; t++) {
        const tooth = new THREE.Mesh(toothGeo, holeMat);
        tooth.rotation.z = (t * Math.PI) / 2;
        reelGroup.add(tooth);
      }

      backPartsGroup.add(reelGroup);
      return { reelGroup, pack };
    };

    // Symmetric fixed reels (no vu / pas vu distinction per Cassette-Affiche brief)
    const initLeftR = 0.23;
    const initRightR = 0.23;
    this._recycleBaseLeftR = initLeftR;
    this._recycleBaseRightR = initRightR;
    const left = buildReel(-0.44, initLeftR);
    const right = buildReel(0.44, initRightR);
    this.leftReelGroup = left.reelGroup;
    this.rightReelGroup = right.reelGroup;
    this.leftTapePack = left.pack;
    this.rightTapePack = right.pack;

    // Dynamic 3D magnetic tape ribbon meshes (visible during recycling reel tear!)
    if (!this.compact && !this.shelfMode) {
      const createRibbon = (segments, emissiveHex) => {
        const vertCount = (segments + 1) * 2;
        const positions = new Float32Array(vertCount * 3);
        const indices = [];
        for (let i = 0; i < segments; i++) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, b, c, b, d, c);
        }
        const geo = this._track(new THREE.BufferGeometry());
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setIndex(indices);
        const mat = this._track(
          createPhysicalMaterial({
            color: isLost ? 0x5c6270 : 0x2e1f18,
            emissive: new THREE.Color(emissiveHex),
            emissiveIntensity: 0.34,
            roughness: 0.16,
            metalness: 0.82,
            clearcoat: 0.9,
            side: THREE.DoubleSide,
          }),
        );
        const mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        mesh.frustumCulled = false;
        mesh.userData.segments = segments;
        backPartsGroup.add(mesh);
        return mesh;
      };
      this.ribbonMainMesh = createRibbon(28, rarity.glowHex || '#FFD43B');
      this.ribbonTailMesh = createRibbon(18, rarity.glowHex || '#FFD43B');
    }

    // Bottom cassette rarity footer on back mechanical face
    if (!this.compact) {
      const footerTex = this._track(createShellFooterTexture(this.tape));
      const footerMesh = new THREE.Mesh(
        this._track(new THREE.PlaneGeometry(TAPE_W - 0.04, 0.34)),
        this._track(new THREE.MeshBasicMaterial({ map: footerTex, transparent: true })),
      );
      footerMesh.position.set(0, -tH / 2 + 0.24, tD / 2 + 0.009);
      this.footerMesh = footerMesh;
      backMechGroup.add(footerMesh);
    }

    // Write-protect tab stays neutral grey (or glossy cobalt ceramic on Toy Iconic / rose-gold on Mythic)
    const tabMat = toyPorcelainCobaltMat
      ? toyPorcelainCobaltMat
      : toyPremiumMetalMat
        ? toyPremiumMetalMat
        : this._track(
            createStandardMaterial({
              color: isToy ? 0x857c74 : 0x6e6b65,
              emissive: 0x000000,
              roughness: isToy ? 0.72 : 0.35,
            }),
          );
    this.writeTabMesh = new THREE.Mesh(
      this._track(
        isToy
          ? new RoundedBoxGeometry(0.25, 0.13, 0.038, 3, isCrispToy ? 0.01 : 0.02)
          : new THREE.BoxGeometry(0.24, 0.12, 0.032),
      ),
      tabMat,
    );
    this.writeTabMesh.position.set(tW / 2 - 0.28, -tH / 2 + 0.24, tD / 2 + 0.012);
    backMechGroup.add(this.writeTabMesh);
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

  setPlaybackRollTarget(rad) {
    this.targetPlaybackRoll = rad;
  }

  setPlaybackRollImmediate(rad) {
    this.playbackRoll = rad;
    this.targetPlaybackRoll = rad;
    if (this.tapeGroup) this.tapeGroup.rotation.z = rad;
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
    // Keep internal flag for backwards compatibility, without altering tab color or reel radii
    this.tape.watched = Boolean(isWatched);
  }

  setSpinSpeed(speed) {
    this.spinSpeed = speed;
  }

  /**
   * Overrides the bare cassette transform during 3D VCR loading/eject choreography.
   * Pass null to release control back to standard inspection / extraction state.
   */
  setVcrPose(pose = null) {
    this._vcrPose = pose;
    if (!pose && this.tapeGroup) {
      this.tapeGroup.visible = true;
    }
  }

  /**
   * Drives physical reel-tear & shell-discard recycling choreography.
   * @param {'idle' | 'strain' | 'rip' | 'shatter'} phase
   * @param {number} progress Normalized 0..1 progress within the current phase
   */
  setRecycleState(phase, progress = 0) {
    this.recyclePhase = phase;
    this.recycleProgress = THREE.MathUtils.clamp(progress, 0, 1);

    if (phase === 'idle') {
      if (this.shellSubGroup) {
        this.shellSubGroup.position.set(0, 0, 0);
        this.shellSubGroup.rotation.set(0, 0, 0);
        this.shellSubGroup.scale.setScalar(1);
        this.shellSubGroup.visible = true;
      }
      if (this.leftReelGroup && this.leftReelGroup.userData.basePos) {
        this.leftReelGroup.position.copy(this.leftReelGroup.userData.basePos);
        this.leftReelGroup.rotation.set(0, 0, this.leftReelGroup.rotation.z);
        this.leftReelGroup.scale.setScalar(1);
        this.leftReelGroup.visible = true;
      }
      if (this.rightReelGroup && this.rightReelGroup.userData.basePos) {
        this.rightReelGroup.position.copy(this.rightReelGroup.userData.basePos);
        this.rightReelGroup.rotation.set(0, 0, this.rightReelGroup.rotation.z);
        this.rightReelGroup.scale.setScalar(1);
        this.rightReelGroup.visible = true;
      }
      for (const screw of this.screwMeshes) {
        if (screw.userData.basePos) screw.position.copy(screw.userData.basePos);
        screw.rotation.set(0, 0, 0);
        screw.visible = true;
      }
      if (this.ribbonMainMesh) this.ribbonMainMesh.visible = false;
      if (this.ribbonTailMesh) this.ribbonTailMesh.visible = false;
    }
  }

  /**
   * Returns current world-space positions of the left reel, right reel, and ribbon center
   * so StudioScene can shatter them into 3D spool & ribbon shards ("bouts de bobine") seamlessly.
   */
  getReelWorldPositions() {
    this.root.updateMatrixWorld(true);
    const left = new THREE.Vector3();
    const right = new THREE.Vector3();
    if (this.leftReelGroup) this.leftReelGroup.getWorldPosition(left);
    if (this.rightReelGroup) this.rightReelGroup.getWorldPosition(right);
    const mid = left.clone().lerp(right, 0.5);
    mid.y -= 0.22;
    mid.z += 0.14;
    return { left, right, mid };
  }

  _updateRibbonGeometry(mesh, pStart, pMid, pEnd, elapsed, halfWidth = 0.036, flutterAmp = 0.14) {
    if (!mesh) return;
    const segs = mesh.userData.segments || 20;
    const posAttr = mesh.geometry.getAttribute('position');
    const pt = new THREE.Vector3();
    const nextPt = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const refUp = new THREE.Vector3(0, 0, 1);

    const sample = (u, out) => {
      const inv = 1 - u;
      out.set(
        inv * inv * pStart.x + 2 * inv * u * pMid.x + u * u * pEnd.x,
        inv * inv * pStart.y + 2 * inv * u * pMid.y + u * u * pEnd.y,
        inv * inv * pStart.z + 2 * inv * u * pMid.z + u * u * pEnd.z,
      );
      const env = Math.sin(u * Math.PI);
      const wave1 = Math.sin(u * 13.0 - elapsed * 24.0) * flutterAmp * env;
      const wave2 = Math.cos(u * 9.5 - elapsed * 19.0) * (flutterAmp * 0.7) * env;
      out.x += wave2 * 0.45;
      out.y += wave1 * 0.72;
      out.z += wave2 * 0.85;
    };

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      sample(u, pt);
      sample(Math.min(1, u + 0.02), nextPt);
      tangent.subVectors(nextPt, pt);
      if (tangent.lengthSq() < 1e-6) tangent.set(1, 0, 0);
      else tangent.normalize();

      side.crossVectors(tangent, refUp);
      if (side.lengthSq() < 1e-4) side.set(0, 1, 0);
      else side.normalize();

      // Twist the magnetic ribbon along its length so specular highlights shimmer
      const twist = u * 5.2 + elapsed * 7.5;
      const c = Math.cos(twist);
      const s = Math.sin(twist);
      const bx = side.x * c + refUp.x * s;
      const by = side.y * c + refUp.y * s;
      const bz = side.z * c + refUp.z * s;

      posAttr.setXYZ(i * 2, pt.x - bx * halfWidth, pt.y - by * halfWidth, pt.z - bz * halfWidth);
      posAttr.setXYZ(i * 2 + 1, pt.x + bx * halfWidth, pt.y + by * halfWidth, pt.z + bz * halfWidth);
    }

    posAttr.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  update(dt, elapsed, tiltX = 0, tiltY = 0) {
    if (!this._revealMode) {
      if (this.lidPivot) {
        const diff = this.targetLidAngle - this.lidAngle;
        if (Math.abs(diff) > 0.0008) this.lidAngle += diff * Math.min(1, dt * 10.5);
        else this.lidAngle = this.targetLidAngle;
        this.lidPivot.rotation.x = this.lidAngle;
      }

      const kSlide = Math.min(1, dt * 9.5);
      this.extractProgress += (this.targetExtractProgress - this.extractProgress) * kSlide;
      this.flipAngle += (this.targetFlipAngle - this.flipAngle) * Math.min(1, dt * 8.5);
      this.playbackRoll += (this.targetPlaybackRoll - this.playbackRoll) * Math.min(1, dt * 11.5);
      this.caseRetreat += (this.targetCaseRetreat - this.caseRetreat) * Math.min(1, dt * 7.5);

      if (this.tapeGroup) {
        if (this._vcrPose) {
          const vp = this._vcrPose;
          this.tapeGroup.position.set(vp.x ?? 0, vp.y ?? 0, vp.z ?? 0);
          this.tapeGroup.rotation.set(vp.rotX ?? 0, vp.rotY ?? 0, vp.rotZ ?? 0);
          this.tapeGroup.scale.setScalar(vp.scale ?? 1);
          this.tapeGroup.visible = vp.visible !== false;
        } else {
          const pullOutArc = Math.sin(this.extractProgress * Math.PI) * 0.72;
          let gx = 0;
          let gy = -0.02 * (1 - this.extractProgress);
          let gz = -0.015 * (1 - this.extractProgress) + pullOutArc;
          let gRotZ = this.playbackRoll;

          if (this.recyclePhase === 'strain') {
            const p = this.recycleProgress;
            const amp = p * p * 0.055;
            gx += Math.sin(elapsed * 78) * amp;
            gy += Math.cos(elapsed * 92) * amp * 0.75;
            // Mechanical face is on back (-Z), which faces camera when flipped π; recoil away (+Z local)
            gz += p * 0.09;
            gRotZ += Math.sin(elapsed * 64) * p * 0.055;
          }

          this.tapeGroup.position.set(gx, gy, gz);
          this.tapeGroup.rotation.set(0, this.flipAngle, gRotZ);
          const s = 1 + this.extractProgress * 0.14;
          this.tapeGroup.scale.setScalar(s);
          this.tapeGroup.visible = true;
        }
      }

      if (this.caseHousingGroup) {
        this.caseHousingGroup.position.set(0, -this.caseRetreat * 2.85, -this.caseRetreat * 2.1);
        this.caseHousingGroup.rotation.set(this.caseRetreat * 0.28, 0, 0);
        const cs = Math.max(0.62, 1 - this.caseRetreat * 0.34);
        this.caseHousingGroup.scale.setScalar(cs);
        this.caseHousingGroup.visible = this.caseRetreat < 0.96;
      }
    }

    // Recycle physical deformation (over-torque -> screw pop + reel rip + shell discard -> shatter)
    if (this.recyclePhase !== 'idle') {
      const p = this.recycleProgress;

      if (this.recyclePhase === 'strain') {
        // Screws unscrew and jut outward under pressure
        for (const screw of this.screwMeshes) {
          const base = screw.userData.basePos;
          if (!base) continue;
          screw.position.set(base.x, base.y, base.z + p * 0.09);
          screw.rotation.z += dt * (8 + p * 26);
          screw.visible = true;
        }
        // Reels strain forward out of the window while over-spinning
        const strainZ = p * p * 0.095;
        if (this.leftReelGroup && this.leftReelGroup.userData.basePos) {
          const lb = this.leftReelGroup.userData.basePos;
          this.leftReelGroup.position.set(lb.x, lb.y, lb.z + strainZ);
          this.leftReelGroup.rotation.z -= dt * (6 + p * 34);
        }
        if (this.rightReelGroup && this.rightReelGroup.userData.basePos) {
          const rb = this.rightReelGroup.userData.basePos;
          this.rightReelGroup.position.set(rb.x, rb.y, rb.z + strainZ);
          this.rightReelGroup.rotation.z -= dt * (6 + p * 38);
        }
      } else if (this.recyclePhase === 'rip') {
        // Snappy cubic ease-out for violent reel yank
        const easeOut = 1 - Math.pow(1 - p, 3);
        const overshoot = easeOut + Math.sin(p * Math.PI) * 0.08;

        // 1. Corner screws shoot off radially
        for (const screw of this.screwMeshes) {
          const base = screw.userData.basePos;
          const dir = screw.userData.ejectDir;
          if (!base || !dir) continue;
          screw.position.set(
            base.x + dir.x * easeOut * 1.4,
            base.y + dir.y * easeOut * 1.2 - p * p * 0.6,
            base.z + 0.09 + dir.z * easeOut * 1.1,
          );
          screw.rotation.x += dt * 16;
          screw.rotation.y += dt * 12;
          screw.visible = p < 0.72;
        }

        // 2. Both 3D reels get RIPPED forward & upward out of the gutted cassette window!
        if (this.leftReelGroup && this.leftReelGroup.userData.basePos) {
          const lb = this.leftReelGroup.userData.basePos;
          this.leftReelGroup.position.set(
            lb.x - 0.24 * overshoot,
            lb.y + 0.94 * overshoot,
            lb.z + 1.38 * overshoot,
          );
          this.leftReelGroup.rotation.x = 0.48 * easeOut;
          this.leftReelGroup.rotation.y = 0.52 * easeOut;
          this.leftReelGroup.rotation.z -= dt * (28 - p * 8);
          const reelScale = 1 + easeOut * 0.24;
          this.leftReelGroup.scale.setScalar(reelScale);
        }

        if (this.rightReelGroup && this.rightReelGroup.userData.basePos) {
          const rb = this.rightReelGroup.userData.basePos;
          this.rightReelGroup.position.set(
            rb.x + 0.26 * overshoot,
            rb.y + 1.04 * overshoot,
            rb.z + 1.46 * overshoot,
          );
          this.rightReelGroup.rotation.x = -0.36 * easeOut;
          this.rightReelGroup.rotation.y = -0.48 * easeOut;
          this.rightReelGroup.rotation.z += dt * (30 - p * 8);
          const reelScale = 1 + easeOut * 0.24;
          this.rightReelGroup.scale.setScalar(reelScale);
        }

        // Unspool tape pack radius slightly as ribbon pours out
        if (this.leftTapePack && this.rightTapePack && !this.tape.lost) {
          const lr = THREE.MathUtils.lerp(this._recycleBaseLeftR, 0.145, easeOut);
          const rr = THREE.MathUtils.lerp(this._recycleBaseRightR, 0.145, easeOut);
          this.leftTapePack.scale.set(lr, lr, 1);
          this.rightTapePack.scale.set(rr, rr, 1);
        }

        // 3. Gutted cassette shell recoils backward (away from camera on flipped back face) & drops downward!
        if (this.shellSubGroup) {
          const dropT = Math.max(0, (p - 0.08) / 0.92);
          const dropEase = dropT * dropT;
          this.shellSubGroup.position.set(
            0,
            -dropEase * 2.65,
            0.38 * easeOut + dropEase * 1.45,
          );
          this.shellSubGroup.rotation.set(
            0.24 * easeOut + dropEase * 0.72,
            0.16 * dropEase,
            -0.22 * dropEase,
          );
          const shScale = Math.max(0.55, 1 - dropEase * 0.36);
          this.shellSubGroup.scale.setScalar(shScale);
          this.shellSubGroup.visible = dropT < 0.96;
        }

        // 4. Dynamic 3D magnetic ribbon whips between the two ripped reels & the gutted window!
        if (this.ribbonMainMesh && this.leftReelGroup && this.rightReelGroup) {
          this.ribbonMainMesh.visible = true;
          const pL = this.leftReelGroup.position;
          const pR = this.rightReelGroup.position;
          const pMid = new THREE.Vector3(
            (pL.x + pR.x) * 0.5 + Math.sin(elapsed * 18) * 0.12,
            Math.min(pL.y, pR.y) - 0.56 - easeOut * 0.18,
            Math.max(pL.z, pR.z) * 0.62 + 0.22,
          );
          this._updateRibbonGeometry(this.ribbonMainMesh, pL, pMid, pR, elapsed, 0.038, 0.14 * (0.4 + p));
        }

        if (this.ribbonTailMesh && this.shellSubGroup && this.leftReelGroup) {
          this.ribbonTailMesh.visible = p < 0.88;
          const winOrigin = new THREE.Vector3(
            0,
            -0.66 + this.shellSubGroup.position.y,
            TAPE_D / 2 + 0.02 - this.shellSubGroup.position.z,
          );
          const pEnd = this.leftReelGroup.position.clone().lerp(this.rightReelGroup.position, 0.42);
          const pMid = winOrigin.clone().lerp(pEnd, 0.5);
          pMid.z += 0.35;
          pMid.x += Math.cos(elapsed * 22) * 0.18;
          this._updateRibbonGeometry(this.ribbonTailMesh, winOrigin, pMid, pEnd, elapsed + 1.4, 0.028, 0.18);
        }
      } else if (this.recyclePhase === 'shatter') {
        // Reels & ribbons have shattered into StudioScene's 3D spool shards ("bouts de bobine")
        if (this.leftReelGroup) this.leftReelGroup.visible = false;
        if (this.rightReelGroup) this.rightReelGroup.visible = false;
        if (this.ribbonMainMesh) this.ribbonMainMesh.visible = false;
        if (this.ribbonTailMesh) this.ribbonTailMesh.visible = false;
        for (const screw of this.screwMeshes) screw.visible = false;
        if (this.shellSubGroup) this.shellSubGroup.visible = false;
      }
    } else {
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
    }

    for (const mat of this.holoMaterials) {
      mat.uniforms.uTilt.value.set(tiltY, tiltX);
      mat.uniforms.uTime.value = elapsed;
    }

    if (this.walkoutLabelVeilMesh?.visible) {
      const u = this.walkoutLabelVeilMesh.material.uniforms;
      u.uTilt.value.set(tiltY, tiltX);
      u.uTime.value = elapsed;
    }
    if (this.walkoutBackVeilMesh?.visible) {
      this.walkoutBackVeilMesh.material.uniforms.uTime.value = elapsed;
    }
    if (this._reRecordWipeMesh?.visible) {
      this._reRecordWipeMesh.material.uniforms.uTime.value = elapsed;
    }

    if (this.animatedStickers.length > 0) {
      for (const entry of this.animatedStickers) {
        if (!entry.mesh.visible) continue;
        const nextState = computeAnimatedStickerState(entry.id, elapsed, tiltY, this._reducedMotion);
        if (nextState !== entry.lastState) {
          entry.lastState = nextState;
          redrawSingleStickerTexture(entry.tex, entry.id, nextState, entry.meta);
        }
      }
    }

    if (this._slapItems.length > 0) {
      for (const item of this._slapItems) {
        if (!item.isAnimated || !item.mesh.visible) continue;
        const effectiveYaw = tiltY + item.mesh.rotation.y;
        const nextState = computeAnimatedStickerState(item.id, elapsed, effectiveYaw, this._reducedMotion);
        if (nextState !== item.lastState) {
          item.lastState = nextState;
          redrawSingleStickerTexture(item.tex, item.id, nextState, item.meta);
        }
      }
    }

    if (this._slapRings.length > 0) {
      this._updateSlapRings(dt);
    }
    if (this._stageRings.length > 0) {
      this._updateStageRings(dt);
    }
  }

  /**
   * Direct pose control for the 3-stage pack-opening reveal:
   *  - Stage 1: bare cassette hero animation (caseHousingGroup completely hidden)
   *  - Stage 2: open collector case arrives from behind & snaps its hinged lid shut over the cassette
   */
  setRevealPose({
    tapePos = null,
    tapeRot = null,
    tapeScale = 1,
    tapeVisible = true,
    casePos = null,
    caseRot = null,
    caseScale = 1,
    caseVisible = false,
    lidAngle = 0,
  } = {}) {
    this._revealMode = true;
    if (this.tapeGroup) {
      this.tapeGroup.visible = tapeVisible;
      if (tapePos) this.tapeGroup.position.set(tapePos[0], tapePos[1], tapePos[2]);
      if (tapeRot) this.tapeGroup.rotation.set(tapeRot[0], tapeRot[1], tapeRot[2]);
      this.tapeGroup.scale.setScalar(tapeScale);
    }
    if (this.caseHousingGroup) {
      this.caseHousingGroup.visible = caseVisible;
      if (casePos) this.caseHousingGroup.position.set(casePos[0], casePos[1], casePos[2]);
      if (caseRot) this.caseHousingGroup.rotation.set(caseRot[0], caseRot[1], caseRot[2]);
      this.caseHousingGroup.scale.setScalar(caseScale);
    }
    if (this.lidPivot) {
      this.lidAngle = lidAngle;
      this.targetLidAngle = lidAngle;
      this.lidPivot.rotation.x = lidAngle;
    }
  }

  /**
   * Attaches the progressive 3D Walkout Shroud over the bare cassette's front label & rear screen
   * and dims the shell into mystery silhouette until Beat 1 ignites its rarity material.
   */
  enableWalkoutVeil({ accentHex = '#FFD43B', themeHex = null, isMythic = false } = {}) {
    this.clearWalkoutVeil();
    if (!this.shellSubGroup) return;

    const theme = THEMES[this.tape?.theme] || THEMES.humor;
    const resolvedThemeHex = themeHex || theme.color || '#C98F00';

    const veilGeo = new THREE.PlaneGeometry(1.88, 2.81);
    const veilMat = createWalkoutLabelVeilShader({
      accentHex,
      themeHex: resolvedThemeHex,
      isMythic,
    });
    const veilMesh = new THREE.Mesh(veilGeo, veilMat);
    veilMesh.position.set(0, 0.045, (this._tapeD || TAPE_D) / 2 + 0.012);
    veilMesh.renderOrder = 9;
    this.shellSubGroup.add(veilMesh);
    this.walkoutLabelVeilMesh = veilMesh;
    this._walkoutDisposables.push(veilGeo, veilMat);

    if (!this.compact && !this.shelfMode) {
      const backGeo = new THREE.PlaneGeometry((this._tapeW || TAPE_W) - 0.04, (this._tapeH || TAPE_H) - 0.04);
      const backMat = createWalkoutBackVeilShader(accentHex);
      const backMesh = new THREE.Mesh(backGeo, backMat);
      backMesh.rotation.y = Math.PI;
      backMesh.position.z = -(this._tapeD || TAPE_D) / 2 - 0.022;
      backMesh.renderOrder = 9;
      this.shellSubGroup.add(backMesh);
      this.walkoutBackVeilMesh = backMesh;
      this._walkoutDisposables.push(backGeo, backMat);
    }

    this.setWalkoutVeilState({
      shellReveal: 0,
      footerReveal: 0,
      bandReveal: 0,
      creatorReveal: 0,
      charge: 0,
      titleReveal: 0,
    });
  }

  /**
   * Updates progressive 3D Walkout unveiling parameters (each normalized 0..1).
   */
  setWalkoutVeilState({
    shellReveal = 1,
    footerReveal = 1,
    bandReveal = 0,
    creatorReveal = 0,
    charge = 0,
    titleReveal = 0,
  } = {}) {
    const sr = THREE.MathUtils.clamp(shellReveal, 0, 1);
    const fr = THREE.MathUtils.clamp(footerReveal, 0, 1);
    const br = THREE.MathUtils.clamp(bandReveal, 0, 1);
    const cr = THREE.MathUtils.clamp(creatorReveal, 0, 1);
    const ch = THREE.MathUtils.clamp(charge, 0, 1);
    const tr = THREE.MathUtils.clamp(titleReveal, 0, 1);

    if (this.cassetteBodyMat && this._baseShellColor && this._baseShellEmissive) {
      const darkObsidian = new THREE.Color(0x090a0e);
      this.cassetteBodyMat.color.copy(darkObsidian).lerp(this._baseShellColor, sr);
      this.cassetteBodyMat.emissive.copy(this._baseShellEmissive).multiplyScalar(sr);
    }

    if (this.shellEdgeLine && this._baseEdgeColor) {
      const dimEdge = new THREE.Color(0x282b36);
      this.shellEdgeLine.material.color.copy(dimEdge).lerp(this._baseEdgeColor, sr);
      this.shellEdgeLine.material.opacity = THREE.MathUtils.lerp(0.22, this._baseEdgeOpacity ?? 0.45, sr);
    }

    for (const p of this.pearlPlanes) {
      p.visible = sr > 0.05;
    }

    if (this.footerMesh?.material) {
      this.footerMesh.visible = fr > 0.01;
      this.footerMesh.material.opacity = fr;
    }
    if (this.frontFooterMesh?.material) {
      this.frontFooterMesh.visible = fr > 0.01;
      this.frontFooterMesh.material.opacity = fr;
    }

    if (this.walkoutLabelVeilMesh) {
      const u = this.walkoutLabelVeilMesh.material.uniforms;
      u.uBandReveal.value = br;
      u.uCreatorReveal.value = cr;
      u.uCharge.value = ch;
      u.uTitleReveal.value = tr;
      this.walkoutLabelVeilMesh.visible = tr < 0.998;
    }

    if (this.walkoutBackVeilMesh) {
      const backOp = 1 - THREE.MathUtils.smoothstep(tr, 0.25, 0.95);
      this.walkoutBackVeilMesh.material.uniforms.uOpacity.value = backOp;
      this.walkoutBackVeilMesh.visible = backOp > 0.01;
    }
  }

  /**
   * Removes temporary Walkout shroud meshes and restores exact baseline cassette materials.
   */
  clearWalkoutVeil() {
    if (this.walkoutLabelVeilMesh) {
      this.shellSubGroup?.remove(this.walkoutLabelVeilMesh);
      this.walkoutLabelVeilMesh = null;
    }
    if (this.walkoutBackVeilMesh) {
      this.shellSubGroup?.remove(this.walkoutBackVeilMesh);
      this.walkoutBackVeilMesh = null;
    }
    for (const d of this._walkoutDisposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this._walkoutDisposables = [];

    if (this.cassetteBodyMat && this._baseShellColor && this._baseShellEmissive) {
      this.cassetteBodyMat.color.copy(this._baseShellColor);
      this.cassetteBodyMat.emissive.copy(this._baseShellEmissive);
    }
    if (this.shellEdgeLine && this._baseEdgeColor) {
      this.shellEdgeLine.material.color.copy(this._baseEdgeColor);
      this.shellEdgeLine.material.opacity = this._baseEdgeOpacity ?? 0.45;
    }
    for (const p of this.pearlPlanes) {
      p.visible = true;
    }
    if (this.footerMesh?.material) {
      this.footerMesh.visible = true;
      this.footerMesh.material.opacity = 1;
    }
    if (this.frontFooterMesh?.material) {
      this.frontFooterMesh.visible = true;
      this.frontFooterMesh.material.opacity = 1;
    }
  }

  /**
   * Releases reveal pose override and settles cleanly into standard closed-case inspection pose.
   */
  finishRevealPose() {
    this.clearWalkoutVeil();
    this._revealMode = false;
    this.lidAngle = 0;
    this.targetLidAngle = 0;
    this.extractProgress = 0;
    this.targetExtractProgress = 0;
    this.flipAngle = 0;
    this.targetFlipAngle = 0;
    this.playbackRoll = 0;
    this.targetPlaybackRoll = 0;
    this.caseRetreat = 0;
    this.targetCaseRetreat = 0;

    if (this.tapeGroup) {
      this.tapeGroup.visible = true;
      this.tapeGroup.position.set(0, -0.02, -0.015);
      this.tapeGroup.rotation.set(0, 0, 0);
      this.tapeGroup.scale.setScalar(1);
    }
    if (this.caseHousingGroup) {
      this.caseHousingGroup.visible = true;
      this.caseHousingGroup.position.set(0, 0, 0);
      this.caseHousingGroup.rotation.set(0, 0, 0);
      this.caseHousingGroup.scale.setScalar(1);
    }
    if (this.lidPivot) {
      this.lidPivot.rotation.x = 0;
    }
  }

  /**
   * Spawns 1..3 expanding 3D glowing aura rings around the cassette or closed case
   * for Stage 1 (Cassette Rarity) and Stage 2 (Case Finish Snap-Close) impacts!
   */
  spawnStageHalo(
    colorHex = '#FFD43B',
    { ringCount = 1, maxRadius = 2.6, rainbow = false, zOffset = -0.28, colors = null } = {},
  ) {
    if (!this.stageFxGroup) return;
    const palette = Array.isArray(colors) && colors.length > 0
      ? colors
      : rainbow
        ? ['#00F5D4', '#FFD43B', '#FF006E']
        : [colorHex, '#FFFFFF', colorHex];

    for (let i = 0; i < ringCount; i++) {
      const ringGeo = new THREE.RingGeometry(0.46, 0.56, 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(palette[i % palette.length]),
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 0, zOffset + i * 0.025);
      ring.scale.setScalar(0.45);
      ring.renderOrder = 16;
      ring.visible = false;
      this.stageFxGroup.add(ring);

      this._stageRings.push({
        mesh: ring,
        geo: ringGeo,
        mat: ringMat,
        age: -i * 0.085,
        duration: 0.52 + i * 0.11,
        maxScale: (maxRadius / 0.56) * (1 + i * 0.16),
      });
    }
  }

  _updateStageRings(dt) {
    for (let i = this._stageRings.length - 1; i >= 0; i--) {
      const r = this._stageRings[i];
      r.age += dt;
      if (r.age < 0) continue;
      r.mesh.visible = true;
      const u = THREE.MathUtils.clamp(r.age / r.duration, 0, 1);
      const ease = 1 - Math.pow(1 - u, 3);
      r.mesh.scale.setScalar(0.45 + ease * r.maxScale);
      r.mat.opacity = Math.max(0, (1 - u) * (1 - u) * 0.88);
      if (u >= 1) {
        this.stageFxGroup?.remove(r.mesh);
        r.geo.dispose();
        r.mat.dispose();
        this._stageRings.splice(i, 1);
      }
    }
  }

  _clearStageRings() {
    for (const r of this._stageRings) {
      this.stageFxGroup?.remove(r.mesh);
      r.geo.dispose();
      r.mat.dispose();
    }
    this._stageRings = [];
  }

  /**
   * Prepares individual 3D peel-bendable sticker meshes for the drop slap-on animation.
   * Sorted ascending by sticker rarity (Common -> Mythic) for escalating suspense!
   */
  prepareStickerSlap() {
    this._clearSlapMeshes();
    const rawStickers = Array.isArray(this.tape.stickers) ? this.tape.stickers : [];
    const valid = rawStickers.filter((item) => {
      const id = typeof item === 'string' ? item : item.id;
      return Boolean(STICKER_CATALOG[id]);
    });
    const hasSerial = Boolean(this.tape.serial);
    const hasPreRelease = hasPreReleaseTag(this.tape);
    const hasSubBadger = hasSubBadgerPromo(this.tape);
    if ((valid.length === 0 && !hasSerial && !hasPreRelease && !hasSubBadger) || !this.slapGroup) return [];

    // Hide static unified & live animated sticker layers while individual 3D stickers slap onto the case
    if (this.stickerPlane) this.stickerPlane.visible = false;
    if (this.stickerFxPlane) this.stickerFxPlane.visible = false;
    for (const entry of this.animatedStickers) entry.mesh.visible = false;
    for (const fxMesh of this.specialFxPlanes) fxMesh.visible = false;
    if (this.mechStickerPlane) this.mechStickerPlane.visible = true;

    const globalScale = Number.isFinite(this.tape.stickerScaleMult)
      ? this.tape.stickerScaleMult
      : DEFAULT_STICKER_RENDER_SCALE;
    const lidW = CASE_W - 0.04;
    const lidH = CASE_H - 0.04;
    const baseZ = this._lidFrontZ + WALL_T * 0.55;

    const entries = valid
      .map((item) => {
        const id = typeof item === 'string' ? item : item.id;
        const def = STICKER_CATALOG[id];
        const rMeta = RARITIES[def?.rarity] || RARITIES.common;
        const tf = resolveStickerTransform(item, globalScale);
        return { item, id, def, rMeta, tf, isSerial: false, isPreRelease: false, isSubBadger: false };
      })
      .sort((a, b) => (a.rMeta.rank ?? 0) - (b.rMeta.rank ?? 0));

    // Prepend permanent orange pre-release tag as a low-rarity (Common, rank 0) slap animation
    if (hasPreRelease) {
      entries.unshift({
        item: null,
        id: '__pre_release__',
        def: { name: 'Avant sortie' },
        rMeta: { id: 'common', rank: 0, glowHex: '#FF8C1A' },
        tf: resolvePreReleaseTagTransform(this.tape),
        isSerial: false,
        isPreRelease: true,
        isSubBadger: false,
      });
    }

    // Émile's promotional SubBadger™ sticker (crafted cassettes, M§13.4)
    if (hasSubBadger) {
      entries.push({
        item: null,
        id: '__sub_badger__',
        def: { name: 'SubBadger™' },
        rMeta: { id: 'rare', rank: 2, glowHex: '#ff9b3d' },
        tf: { x: 574, y: 178, rot: -0.11, scale: 1 },
        isSerial: false,
        isPreRelease: false,
        isSubBadger: true,
      });
    }

    // Append Limited Edition Serial Stamp as the grand finale (higher priority than regular stickers!)
    if (hasSerial) {
      entries.push({
        item: null,
        id: '__serial__',
        def: { name: `No. ${this.tape.serial}` },
        rMeta: { id: 'legendary', rank: 5, glowHex: '#FFD43B' },
        tf: { x: 580, y: 1006, rot: -0.1, scale: 1 },
        isSerial: true,
        isPreRelease: false,
        isSubBadger: false,
      });
    }

    return entries.map((entry, idx) => {
      const { id, def, rMeta, tf, isSerial, isPreRelease, isSubBadger } = entry;
      const w = (320 / 768) * lidW * tf.scale;
      const h = (240 / 1152) * lidH * tf.scale;
      const targetX = (tf.x / 768 - 0.5) * lidW;
      const targetY = this._lidCenterY + (0.5 - tf.y / 1152) * lidH;
      const targetZ = baseZ + idx * 0.004;
      const targetRotZ = -tf.rot;

      const geo = new THREE.PlaneGeometry(w, h, 8, 2);
      const basePositions = new Float32Array(geo.attributes.position.array);
      const isAnimated = !isSerial && !isPreRelease && !isSubBadger && ANIMATED_STICKER_IDS.has(id);
      const initialState = isAnimated ? computeAnimatedStickerState(id, 0, 0, this._reducedMotion) : null;
      const meta = {
        pulledAt: this.tape?.pulledAt,
        name:
          entry.item && typeof entry.item === 'object'
            ? entry.item.name || entry.item.paramValue || entry.item.param_value || null
            : null,
      };
      const tex = isSerial
        ? createSerialStampStickerTexture(this.tape.serial, this.tape.holo || 'none')
        : isPreRelease
          ? createPreReleaseStickerTexture(this.tape)
          : isSubBadger
            ? createSubBadgerPromoStickerTexture()
            : createSingleStickerTexture(id, initialState, meta);
      const mat = createStandardMaterial({
        map: tex,
        transparent: true,
        opacity: 1,
        roughness: rMeta.rank >= 2 ? 0.2 : 0.42,
        metalness: rMeta.rank >= 4 ? 0.45 : rMeta.rank >= 2 ? 0.2 : 0.04,
        emissive: new THREE.Color(rMeta.glowHex),
        emissiveIntensity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 14;
      mesh.position.set(targetX, targetY, targetZ);
      mesh.rotation.z = targetRotZ;
      this.slapGroup.add(mesh);

      this._slapDisposables.push(geo, tex, mat);
      const slapItem = {
        id,
        name: def.name,
        meta,
        paramName: meta.name,
        family: def.family || null,
        rule: def.rule || null,
        rarity: rMeta.id,
        rank: rMeta.rank ?? 0,
        glowHex: rMeta.glowHex,
        isSerial,
        isPreRelease,
        isSubBadger,
        serial: isSerial ? this.tape.serial : null,
        isAnimated,
        tex,
        lastState: initialState,
        mesh,
        geo,
        mat,
        basePositions,
        width: w,
        targetX,
        targetY,
        targetZ,
        targetRotZ,
      };
      this._slapItems.push(slapItem);
      return slapItem;
    });
  }

  /**
   * Updates one flying 3D sticker's pose, real-time vinyl-peel curl, and landing impact flash.
   */
  updateSlapItem(index, { x, y, z, rotX = 0, rotY = 0, rotZ = 0, scale = 1, bend = 0, opacity = 1, flash = 0, visible = true }) {
    const item = this._slapItems[index];
    if (!item) return;
    item.mesh.visible = visible;
    if (!visible) return;

    item.mesh.position.set(x, y, z);
    item.mesh.rotation.set(rotX, rotY, rotZ);
    item.mesh.scale.setScalar(scale);
    item.mat.opacity = opacity;
    item.mat.emissiveIntensity = flash;

    // Deform right edge upward along Z like a real peeled vinyl sticker slapping flat!
    const posAttr = item.geo.attributes.position;
    const base = item.basePositions;
    const halfW = item.width * 0.5 || 0.5;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const u = THREE.MathUtils.clamp((bx / halfW + 1) * 0.5, 0, 1);
      const curl = bend > 0.001 ? Math.pow(Math.max(0, u - 0.12), 1.85) * bend * item.width * 0.42 : 0;
      posAttr.setXYZ(i, bx, by, curl);
    }
    posAttr.needsUpdate = true;
  }

  /**
   * Returns world-space coordinates of a slap target on the jewel case lid (for spawning impact sparks).
   */
  getSlapItemWorldPosition(index) {
    const item = this._slapItems[index];
    if (!item || !this.lidPivot) return new THREE.Vector3(0, 0, 0.3);
    this.root.updateMatrixWorld(true);
    const pt = new THREE.Vector3(item.targetX, item.targetY, item.targetZ + 0.05);
    return this.lidPivot.localToWorld(pt);
  }

  /**
   * Spawns 1..3 expanding 3D glowing impact shockwave rings right on the jewel case lid glass.
   */
  spawnLidShockwave(localX, localY, colorHex = '#FFD43B', { ringCount = 1, maxRadius = 0.72, rainbow = false } = {}) {
    if (!this.slapGroup) return;
    const palette = rainbow ? ['#FF4D79', '#FFD43B', '#00F5D4'] : [colorHex, '#FFFFFF', colorHex];

    for (let i = 0; i < ringCount; i++) {
      const ringGeo = new THREE.RingGeometry(0.14, 0.21, 36);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(palette[i % palette.length]),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(localX, localY, this._lidFrontZ + WALL_T * 0.62 + i * 0.006);
      ring.scale.setScalar(0.35);
      ring.renderOrder = 15;
      ring.visible = false;
      this.slapGroup.add(ring);

      this._slapRings.push({
        mesh: ring,
        geo: ringGeo,
        mat: ringMat,
        age: -i * 0.09,
        duration: 0.44 + i * 0.1,
        maxScale: (maxRadius / 0.21) * (1 + i * 0.22),
      });
    }
  }

  _updateSlapRings(dt) {
    for (let i = this._slapRings.length - 1; i >= 0; i--) {
      const r = this._slapRings[i];
      r.age += dt;
      if (r.age < 0) continue;
      r.mesh.visible = true;
      const u = THREE.MathUtils.clamp(r.age / r.duration, 0, 1);
      const ease = 1 - Math.pow(1 - u, 3);
      r.mesh.scale.setScalar(0.35 + ease * r.maxScale);
      r.mat.opacity = Math.max(0, (1 - u) * (1 - u) * 0.92);
      if (u >= 1) {
        this.slapGroup?.remove(r.mesh);
        r.geo.dispose();
        r.mat.dispose();
        this._slapRings.splice(i, 1);
      }
    }
  }

  /**
   * Shows or hides 2 dashed empty sticker slots on free safe zones of the case lid
   * (exclusively during Tutorial Pause D).
   */
  setGhostStickerSlotsVisible(visible) {
    if (!this.lidPivot) return;
    if (visible && !this.ghostSlotsPlane) {
      const tex = this._track(createGhostSlotsOverlayTexture(this.tape));
      const mat = this._track(
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
        }),
      );
      const geo = this._track(new THREE.PlaneGeometry(CASE_W - 0.04, CASE_H - 0.04));
      const plane = new THREE.Mesh(geo, mat);
      plane.position.set(0, this._lidCenterY, this._lidFrontZ + WALL_T * 0.58);
      plane.renderOrder = 14;
      this.lidPivot.add(plane);
      this.ghostSlotsPlane = plane;
    }
    if (this.ghostSlotsPlane) {
      this.ghostSlotsPlane.visible = Boolean(visible);
    }
  }

  /**
   * Hands off seamlessly from flying 3D slap meshes to the unified lid sticker + tilt FX shader planes.
   */
  finishStickerSlap() {
    if (this.stickerPlane) this.stickerPlane.visible = true;
    if (this.stickerFxPlane) this.stickerFxPlane.visible = true;
    for (const entry of this.animatedStickers) entry.mesh.visible = true;
    for (const fxMesh of this.specialFxPlanes) fxMesh.visible = true;
    if (this.mechStickerPlane) this.mechStickerPlane.visible = false;
    this._clearSlapMeshes(false);
  }

  _clearSlapMeshes(clearRings = true) {
    for (const item of this._slapItems) {
      this.slapGroup?.remove(item.mesh);
    }
    this._slapItems = [];
    for (const d of this._slapDisposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this._slapDisposables = [];

    if (clearRings) {
      for (const r of this._slapRings) {
        this.slapGroup?.remove(r.mesh);
        r.geo.dispose();
        r.mat.dispose();
      }
      this._slapRings = [];
    }
  }

  // ===========================================================================
  // TAPE REPORT 3D PRIMITIVES: RE-RECORD WIPE, ERASED RUBBER/DEMAG/SLIDER & STAMPS
  // ===========================================================================

  /**
   * Smoothly demagnetizes the tape packs inside the cassette window from brown oxide (#3B2A20)
   * to erased grey (#7C7873) during ERASED Step 2 (§19.6).
   */
  setTapeDemagnetized(progress = 1) {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    const brown = new THREE.Color(0x3b2a20);
    const grey = new THREE.Color(0x7c7873);
    const col = brown.lerp(grey, t);
    for (const pack of [this.leftTapePack, this.rightTapePack]) {
      if (!pack?.material) continue;
      pack.visible = true;
      pack.material.color.copy(col);
      pack.material.roughness = THREE.MathUtils.lerp(0.65, 0.78, t);
      pack.material.metalness = THREE.MathUtils.lerp(0.12, 0.04, t);
    }
  }

  /**
   * Progressively wipes handwritten text off the front paper label while preserving ruled lines.
   */
  setLabelEraseCover(cover = 0) {
    const clamped = THREE.MathUtils.clamp(cover, 0, 1);
    if (Math.abs(clamped - this._lastEraseCover) < 0.015 && clamped !== 0 && clamped !== 1) return;
    this._lastEraseCover = clamped;
    if (this.labelTex) {
      redrawFrontLabelTexture(this.labelTex, this.tape, clamped);
    }
  }

  /**
   * Balaye progressivement l'affiche du film de la couleur vers le Noir & Blanc
   * lors d'une « Dernière Séance » (passage en archive Collector).
   */
  setPosterMonochrome(progress = 1) {
    const clamped = THREE.MathUtils.clamp(progress, 0, 1);
    if (Math.abs(clamped - this._lastMonoProgress) < 0.02 && clamped !== 0 && clamped !== 1) return;
    this._lastMonoProgress = clamped;
    this.posterTex?.userData?.setMonochromeProgress?.(clamped);
  }

  /**
   * Updates the cassette shell material, edges, footers, spine, and J-card
   * in-place to a new rarity tier during RE-RECORD passes.
   */
  applyShellRarity(rarityId) {
    const rarity = RARITIES[rarityId] || RARITIES.common;
    this.tape = { ...this.tape, rarity: rarity.id };
    const isLegendary = rarity.id === 'legendary';
    const isIconic = rarity.id === 'iconic';
    const isMythic = rarity.id === 'mythic';

    if (this.cassetteBodyMat) {
      const styleCfg = this._styleCfg || getCassetteStyleConfig();
      if (styleCfg.isToy) {
        const toyParams = resolveToyShellMaterialParams(styleCfg, rarity);
        this.cassetteBodyMat.color.copy(toyParams.color);
        this.cassetteBodyMat.emissive.setHex(toyParams.emissive);
        this.cassetteBodyMat.emissiveIntensity = toyParams.emissiveIntensity ?? 1.0;
        this.cassetteBodyMat.transparent = false;
        this.cassetteBodyMat.opacity = 1.0;
        this.cassetteBodyMat.roughness = toyParams.roughness;
        this.cassetteBodyMat.metalness = toyParams.metalness;
        // Un matériau toon n'a pas de vernis : lui en donner un empêche son shader de compiler
        if ('clearcoat' in this.cassetteBodyMat) {
          this.cassetteBodyMat.clearcoat = toyParams.clearcoat;
          this.cassetteBodyMat.clearcoatRoughness = toyParams.clearcoatRoughness;
        }
        if ('iridescence' in this.cassetteBodyMat) {
          this.cassetteBodyMat.iridescence = toyParams.iridescence ?? 0;
          this.cassetteBodyMat.iridescenceIOR = toyParams.iridescenceIOR ?? 1.3;
          this.cassetteBodyMat.iridescenceThicknessRange = toyParams.iridescenceThicknessRange ?? [100, 400];
        }
        if (isIconic) {
          const porcelainTex = getChinesePorcelainTextures();
          this.cassetteBodyMat.map = porcelainTex.map;
          this.cassetteBodyMat.bumpMap = porcelainTex.bumpMap;
          this.cassetteBodyMat.bumpScale = 0.008;
        } else {
          this.cassetteBodyMat.map = null;
          this.cassetteBodyMat.bumpMap = null;
        }
        this.cassetteBodyMat.needsUpdate = true;
        this._baseShellColor = toyParams.color.clone();
        this._baseShellEmissive = this.cassetteBodyMat.emissive.clone();
      } else {
        const nextCol = new THREE.Color(rarity.shellHex);
        this.cassetteBodyMat.color.copy(nextCol);
        this.cassetteBodyMat.emissive.setHex(isIconic ? 0x2c2416 : isMythic ? 0x26040d : 0x000000);
        this.cassetteBodyMat.transparent = Boolean(rarity.transparent);
        this.cassetteBodyMat.opacity = rarity.opacity ?? 0.92;
        this.cassetteBodyMat.roughness = isIconic ? 0.1 : isLegendary ? 0.2 : 0.24;
        this.cassetteBodyMat.metalness = isLegendary ? 0.86 : isIconic ? 0.22 : 0.08;
        if ('clearcoat' in this.cassetteBodyMat) {
          this.cassetteBodyMat.clearcoat = isIconic ? 1.0 : 0.72;
          this.cassetteBodyMat.clearcoatRoughness = isIconic ? 0.04 : 0.2;
        }
        this.cassetteBodyMat.needsUpdate = true;
        this._baseShellColor = nextCol.clone();
        this._baseShellEmissive = this.cassetteBodyMat.emissive.clone();
      }
    }

    if (this.shellEdgeLine?.material) {
      this.shellEdgeLine.material.color.setHex(isIconic ? 0xf2c94c : isLegendary ? 0xfff3c4 : 0xffffff);
      this.shellEdgeLine.material.opacity = isIconic ? 0.85 : isLegendary ? 0.42 : 0.26;
      this._baseEdgeColor = this.shellEdgeLine.material.color.clone();
      this._baseEdgeOpacity = this.shellEdgeLine.material.opacity;
    }

    if (this.frontFooterMesh?.material) {
      const nextFrontFooter = this._track(createFrontPosterFooterTexture(this.tape));
      this.frontFooterMesh.material.map = nextFrontFooter;
      this.frontFooterMesh.material.needsUpdate = true;
    }
    if (this.footerMesh?.material) {
      const nextFooter = this._track(createShellFooterTexture(this.tape));
      this.footerMesh.material.map = nextFooter;
      this.footerMesh.material.needsUpdate = true;
    }
    if (this.spineMesh?.material) {
      const nextSpine = this._track(createSpineTexture(this.tape));
      this.spineMesh.material.map = nextSpine;
      this.spineMesh.material.needsUpdate = true;
    }
    if (this.backJCardMesh?.material) {
      const nextJCard = this._track(createBackJCardTexture(this.tape));
      this.backJCardMesh.material.map = nextJCard;
      this.backJCardMesh.material.needsUpdate = true;
    }
  }

  /**
   * Refreshes the permanent case sticker overlay (e.g. revealing UPGRADED or ERASED after slap)
   * and updates the J-card, spine, and back screen for permanent erased state.
   */
  refreshCaseStickerOverlay({ skipUpgraded = false, skipErased = false } = {}) {
    this._skipUpgraded = Boolean(skipUpgraded);
    this._skipErased = Boolean(skipErased);
    if (this.compact || !this.lidPivot) return;

    const stickerTex = this._track(
      createCaseStickerOverlayTexture(this.tape, {
        skipAnimated: true,
        skipBespoke3D: true,
        skipUpgraded: this._skipUpgraded,
        skipErased: this._skipErased,
      }),
    );

    if (!this.stickerPlane) {
      const stickerMat = this._track(
        createStandardMaterial({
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
      stickerPlane.position.set(0, this._lidCenterY, this._lidFrontZ + WALL_T * 0.52);
      stickerPlane.renderOrder = 11;
      this.stickerPlane = stickerPlane;
      this.lidPivot.add(stickerPlane);
    } else {
      this.stickerPlane.material.map = stickerTex;
      this.stickerPlane.material.needsUpdate = true;
      this.stickerPlane.visible = true;
    }

    if (this.backJCardMesh?.material) {
      const nextJCard = this._track(createBackJCardTexture(this.tape));
      this.backJCardMesh.material.map = nextJCard;
      this.backJCardMesh.material.needsUpdate = true;
    }
    if (this.spineMesh?.material) {
      const nextSpine = this._track(createSpineTexture(this.tape));
      this.spineMesh.material.map = nextSpine;
      this.spineMesh.material.needsUpdate = true;
    }
  }

  /**
   * Attaches the recording-head wipe + tracking-lines overlay on the cassette shell for RE-RECORD.
   */
  enableReRecordWipe(fromRarityId, toRarityId) {
    this.clearReRecordWipe();
    if (!this.shellSubGroup) return;
    const fromMeta = RARITIES[fromRarityId] || RARITIES.common;
    const toMeta = RARITIES[toRarityId] || RARITIES.rare;
    const geo = new THREE.PlaneGeometry((this._tapeW || TAPE_W) + 0.015, (this._tapeH || TAPE_H) + 0.015);
    const mat = createReRecordWipeShader(fromMeta.shellHex, toMeta.shellHex);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, (this._tapeD || TAPE_D) / 2 + 0.006);
    mesh.renderOrder = 6;
    this.shellSubGroup.add(mesh);
    this._reRecordWipeMesh = mesh;
    this._reRecordDisposables.push(geo, mat);
  }

  setReRecordWipeState({ wipe = 0, tracking = 1, opacity = 1, fromHex = null, toHex = null } = {}) {
    if (!this._reRecordWipeMesh) return;
    const u = this._reRecordWipeMesh.material.uniforms;
    u.uWipe.value = THREE.MathUtils.clamp(wipe, 0, 1);
    u.uTracking.value = THREE.MathUtils.clamp(tracking, 0, 1);
    u.uOpacity.value = THREE.MathUtils.clamp(opacity, 0, 1);
    if (fromHex) u.uOldColor.value.set(fromHex);
    if (toHex) u.uNewColor.value.set(toHex);
  }

  clearReRecordWipe() {
    if (this._reRecordWipeMesh) {
      this.shellSubGroup?.remove(this._reRecordWipeMesh);
      this._reRecordWipeMesh = null;
    }
    for (const d of this._reRecordDisposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this._reRecordDisposables = [];
  }

  /**
   * Attaches the stylized 3D pink/blue rubber eraser prop that rubs the handwritten title off the label.
   */
  enableEraserProp() {
    this.clearEraserProp();
    if (!this.shellSubGroup) return;
    const group = new THREE.Group();
    const pinkGeo = new THREE.BoxGeometry(0.32, 0.22, 0.14);
    const pinkMat = createStandardMaterial({ color: 0xf2a5b5, roughness: 0.72, metalness: 0.02 });
    const pinkMesh = new THREE.Mesh(pinkGeo, pinkMat);
    pinkMesh.position.x = -0.16;

    const blueGeo = new THREE.BoxGeometry(0.38, 0.23, 0.15);
    const blueMat = createStandardMaterial({ color: 0x2c5bc9, roughness: 0.55, metalness: 0.06 });
    const blueMesh = new THREE.Mesh(blueGeo, blueMat);
    blueMesh.position.x = 0.18;

    group.add(pinkMesh, blueMesh);
    group.rotation.set(0.18, -0.12, -0.38);
    group.position.set(-0.78, 0.44, (this._tapeD || TAPE_D) / 2 + 0.15);
    group.renderOrder = 15;
    this.shellSubGroup.add(group);
    this._eraserGroup = group;
    this._eraserDisposables.push(pinkGeo, pinkMat, blueGeo, blueMat);
  }

  setEraserState({ cover = 0, time = 0, visible = true } = {}) {
    if (!this._eraserGroup) return;
    this._eraserGroup.visible = Boolean(visible);
    if (!visible) return;
    const c = THREE.MathUtils.clamp(cover, 0, 1);
    // Sweep left-to-right across the label while scrubbing diagonally up and down
    const x = THREE.MathUtils.lerp(-0.72, 0.88, c);
    const scrubY = Math.sin(time * 24) * 0.28;
    const pressZ = (this._tapeD || TAPE_D) / 2 + 0.11 + Math.abs(Math.cos(time * 24)) * 0.03;
    this._eraserGroup.position.set(x, 0.42 + scrubY, pressZ);
    this._eraserGroup.rotation.z = -0.38 + Math.sin(time * 24) * 0.16;
  }

  clearEraserProp() {
    if (this._eraserGroup) {
      this.shellSubGroup?.remove(this._eraserGroup);
      this._eraserGroup = null;
    }
    for (const d of this._eraserDisposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this._eraserDisposables = [];
  }

  /**
   * Prepares a single 3D flying mechanical stamp mesh ('upgraded' | 'erased') for the case lid slap.
   */
  prepareMechanicalStampSlap(kind = 'upgraded', { earlyFrom = 'C', erasedDate = '' } = {}) {
    this.clearMechanicalStampSlap();
    if (!this.slapGroup) return null;

    const isErased = kind === 'erased';
    const lidW = CASE_W - 0.04;
    const lidH = CASE_H - 0.04;
    const pos = isErased ? ERASED_STAMP_POS : UPGRADED_STAMP_POS;
    const w = ((isErased ? 560 : 360) / 768) * lidW;
    const h = ((isErased ? 240 : 180) / 1152) * lidH;
    const targetX = (pos.x / 768 - 0.5) * lidW;
    const targetY = this._lidCenterY + (0.5 - pos.y / 1152) * lidH;
    const targetZ = this._lidFrontZ + WALL_T * 0.58;
    const targetRotZ = -pos.rot;

    const geo = new THREE.PlaneGeometry(w, h, 8, 2);
    const basePositions = new Float32Array(geo.attributes.position.array);
    const tex = isErased ? createErasedStampTexture(erasedDate) : createUpgradedStampTexture(earlyFrom);
    const mat = createStandardMaterial({
      map: tex,
      transparent: true,
      opacity: 1,
      roughness: 0.42,
      metalness: 0.06,
      emissive: new THREE.Color(isErased ? '#5B2D8E' : '#2F8F4E'),
      emissiveIntensity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.renderOrder = 16;
    mesh.position.set(targetX, targetY, targetZ);
    mesh.rotation.z = targetRotZ;
    this.slapGroup.add(mesh);

    this._mechSlapDisposables.push(geo, tex, mat);
    this._mechSlapItem = {
      kind,
      mesh,
      geo,
      mat,
      basePositions,
      width: w,
      targetX,
      targetY,
      targetZ,
      targetRotZ,
      glowHex: isErased ? '#5B2D8E' : '#2F8F4E',
    };
    return this._mechSlapItem;
  }

  updateMechanicalStampSlap({ x, y, z, rotX = 0, rotY = 0, rotZ = 0, scale = 1, bend = 0, opacity = 1, flash = 0, visible = true }) {
    const item = this._mechSlapItem;
    if (!item) return;
    item.mesh.visible = visible;
    if (!visible) return;
    item.mesh.position.set(x, y, z);
    item.mesh.rotation.set(rotX, rotY, rotZ);
    item.mesh.scale.setScalar(scale);
    item.mat.opacity = opacity;
    item.mat.emissiveIntensity = flash;

    const posAttr = item.geo.attributes.position;
    const base = item.basePositions;
    const halfW = item.width * 0.5 || 0.5;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const u = THREE.MathUtils.clamp((bx / halfW + 1) * 0.5, 0, 1);
      const curl = bend > 0.001 ? Math.pow(Math.max(0, u - 0.12), 1.85) * bend * item.width * 0.36 : 0;
      posAttr.setXYZ(i, bx, by, curl);
    }
    posAttr.needsUpdate = true;
  }

  getMechanicalStampWorldPosition() {
    const item = this._mechSlapItem;
    if (!item || !this.lidPivot) return new THREE.Vector3(0, 0, 0.3);
    this.root.updateMatrixWorld(true);
    const pt = new THREE.Vector3(item.targetX, item.targetY, item.targetZ + 0.05);
    return this.lidPivot.localToWorld(pt);
  }

  clearMechanicalStampSlap() {
    if (this._mechSlapItem) {
      this.slapGroup?.remove(this._mechSlapItem.mesh);
      this._mechSlapItem = null;
    }
    for (const d of this._mechSlapDisposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this._mechSlapDisposables = [];
  }

  dispose() {
    this.clearWalkoutVeil();
    this.clearReRecordWipe();
    this.clearEraserProp();
    this.clearMechanicalStampSlap();
    this._clearSlapMeshes(true);
    this._clearStageRings();
    this.disposables.forEach((d) => {
      if (d && typeof d.dispose === 'function') d.dispose();
    });
    this.disposables = [];
  }
}

/**
 * Builds a lightweight empty Norelco jewel case for the Tutorial Pause B Case Parade:
 *  - 'none'   -> Standard clear crystal case
 *  - 'foil'   -> Silver Chrome Foil
 *  - 'prisma' -> Prismatic Holo
 *  - 'gold'   -> 24K Gold Metal
 *  - 'glitch' -> Dark silhouette marked "?" (never reveals the real Glitch finish!)
 */
export function createEmptyParadeCase(variant = 'none') {
  const root = new THREE.Group();
  const disposables = [];
  const holoMaterials = [];
  const track = (d) => {
    disposables.push(d);
    return d;
  };

  const isGlitchSilhouette = variant === 'glitch';
  const isGold = variant === 'gold';
  const isFoil = variant === 'foil';
  const isPrisma = variant === 'prisma';
  const hasHolo = isFoil || isPrisma || isGold;

  if (isGlitchSilhouette) {
    // Dark silhouette with chromatic red/cyan offset wireframes + glowing LCD "?"
    const bodyGeo = track(new THREE.BoxGeometry(CASE_W, CASE_H, CASE_D));
    const bodyMat = track(
      createStandardMaterial({
        color: 0x0e0f12,
        roughness: 0.72,
        metalness: 0.2,
      }),
    );
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    addEdgeLines(body, 0.75, 0x3a3d45);
    root.add(body);

    const wireGeo = track(new THREE.EdgesGeometry(bodyGeo, 28));
    const redWire = new THREE.LineSegments(
      wireGeo,
      track(new THREE.LineBasicMaterial({ color: 0xff2e5b, transparent: true, opacity: 0.85 })),
    );
    redWire.position.set(-0.075, 0.015, 0.01);
    root.add(redWire);

    const cyanWire = new THREE.LineSegments(
      wireGeo,
      track(new THREE.LineBasicMaterial({ color: 0x2ea8ff, transparent: true, opacity: 0.85 })),
    );
    cyanWire.position.set(0.075, -0.015, 0.01);
    root.add(cyanWire);

    // Front dark glitch bars + green LCD "?"
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0E0F12';
    ctx.fillRect(0, 0, 256, 384);
    ctx.fillStyle = '#24262E';
    ctx.fillRect(0, 118, 256, 20);
    ctx.fillRect(36, 224, 188, 12);
    ctx.fillStyle = '#A8F07A';
    ctx.font = '400 164px "VT323", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 128, 198);

    const qTex = track(new THREE.CanvasTexture(c));
    qTex.colorSpace = THREE.SRGBColorSpace;
    const qPlane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(CASE_W - 0.08, CASE_H - 0.08)),
      track(new THREE.MeshBasicMaterial({ map: qTex, side: THREE.DoubleSide })),
    );
    qPlane.position.z = CASE_D / 2 + 0.008;
    root.add(qPlane);
  } else {
    const paneHex = isGold ? '#FFF1BE' : isPrisma ? '#F4E8FF' : '#F4F8FF';
    const edgeHex = isGold ? 0xffe88c : isPrisma ? 0xf4d8ff : isFoil ? 0xeef5ff : 0xdce6f2;
    const paneMat = track(
      createPhysicalMaterial({
        color: new THREE.Color(paneHex),
        transparent: true,
        opacity: isGold ? 0.34 : isFoil ? 0.3 : isPrisma ? 0.28 : 0.2,
        roughness: 0.06,
        metalness: isGold ? 0.48 : isFoil ? 0.32 : 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const rimMat = track(
      isGold
        ? createPhysicalMaterial({
            color: 0xe8c254,
            roughness: 0.14,
            metalness: 0.94,
            clearcoat: 1.0,
          })
        : isFoil
          ? createPhysicalMaterial({
              color: 0xdce4ee,
              transparent: true,
              opacity: 0.82,
              roughness: 0.1,
              metalness: 0.85,
              clearcoat: 1.0,
              depthWrite: false,
            })
          : createPhysicalMaterial({
              color: isPrisma ? 0xf2e6ff : 0xeaf2ff,
              transparent: true,
              opacity: isPrisma ? 0.6 : 0.48,
              roughness: 0.08,
              metalness: isPrisma ? 0.42 : 0.12,
              clearcoat: 1.0,
              depthWrite: false,
            }),
    );

    const shellGeo = track(new THREE.BoxGeometry(CASE_W, CASE_H, CASE_D));
    const shell = new THREE.Mesh(shellGeo, paneMat);
    addEdgeLines(shell, hasHolo ? 0.9 : 0.7, edgeHex);
    root.add(shell);

    // Side rails & bottom lip to read instantly as an empty jewel case
    const sideGeo = track(new THREE.BoxGeometry(WALL_T * 1.4, CASE_H, CASE_D));
    [-1, 1].forEach((dir) => {
      const side = new THREE.Mesh(sideGeo, rimMat);
      side.position.x = dir * (CASE_W / 2 - WALL_T * 0.7);
      root.add(side);
    });
    const tbGeo = track(new THREE.BoxGeometry(CASE_W, WALL_T * 1.4, CASE_D));
    [-1, 1].forEach((dir) => {
      const bar = new THREE.Mesh(tbGeo, rimMat);
      bar.position.y = dir * (CASE_H / 2 - WALL_T * 0.7);
      root.add(bar);
    });

    if (hasHolo) {
      const holoMat = track(createCaseHoloShader(variant));
      holoMaterials.push(holoMat);
      const planeGeo = track(new THREE.PlaneGeometry(CASE_W - 0.06, CASE_H - 0.06));
      const frontHolo = new THREE.Mesh(planeGeo, holoMat);
      frontHolo.position.z = CASE_D / 2 + 0.006;
      frontHolo.renderOrder = 3;
      root.add(frontHolo);
      const backHolo = new THREE.Mesh(planeGeo, holoMat);
      backHolo.rotation.y = Math.PI;
      backHolo.position.z = -CASE_D / 2 - 0.006;
      backHolo.renderOrder = 3;
      root.add(backHolo);
    }
  }

  // Crisp bottom label plaque below each empty parade case ("STANDARD", "FOIL", "PRISMA", "GOLD", "???")
  const labelText =
    variant === 'none'
      ? 'STANDARD'
      : variant === 'foil'
        ? 'FOIL'
        : variant === 'prisma'
          ? 'PRISMA'
          : variant === 'gold'
            ? 'GOLD'
            : '???';
  const lc = document.createElement('canvas');
  lc.width = 256;
  lc.height = 64;
  const lctx = lc.getContext('2d');
  lctx.clearRect(0, 0, 256, 64);
  lctx.fillStyle = isGold ? '#FFD43B' : isGlitchSilhouette ? '#A8F07A' : '#DCE6F2';
  lctx.font = '700 28px "DM Sans", sans-serif';
  lctx.textAlign = 'center';
  lctx.textBaseline = 'middle';
  lctx.fillText(labelText, 128, 32);
  const labelTex = track(new THREE.CanvasTexture(lc));
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.15, 0.54)),
    track(new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false })),
  );
  labelMesh.position.set(0, -CASE_H / 2 - 0.42, 0.05);
  labelMesh.renderOrder = 12;
  root.add(labelMesh);

  return {
    variant,
    label: labelText,
    root,
    holoMaterials,
    dispose() {
      disposables.forEach((d) => {
        if (d && typeof d.dispose === 'function') d.dispose();
      });
      disposables.length = 0;
    },
  };
}
