/**
 * Générateur de géométries, matériaux et contours bruns doux pour les
 * propositions « style jouet » de la Cassette & de la Case (/lab).
 *
 * Conserve 100 % des zones utiles (affiche 2:3, fiche cinéma verso, tranche,
 * stickers safe zones, shaders holo, bobines et animations) tout en offrant
 * des volumes arrondis, tactiles et des contours bruns sans fissure aux coins.
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export { RoundedBoxGeometry };

export const TOY_OUTLINE_DEFAULT = '#543728';

/**
 * Shape rectangle arrondi centré en (0, 0).
 */
export function createRoundedRectShape(w, h, r) {
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(Math.max(0, r), hw * 0.92, hh * 0.92);
  const s = new THREE.Shape();
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

/**
 * Path trou intérieur arrondi (sens horaire) pour découper une fenêtre dans un cadre.
 */
function createRoundedRectHole(w, h, r) {
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(Math.max(0, r), hw * 0.92, hh * 0.92);
  const p = new THREE.Path();
  p.moveTo(-hw + rad, -hh);
  p.quadraticCurveTo(-hw, -hh, -hw, -hh + rad);
  p.lineTo(-hw, hh - rad);
  p.quadraticCurveTo(-hw, hh, -hw + rad, hh);
  p.lineTo(hw - rad, hh);
  p.quadraticCurveTo(hw, hh, hw, hh - rad);
  p.lineTo(hw, -hh + rad);
  p.quadraticCurveTo(hw, -hh, hw - rad, -hh);
  p.lineTo(-hw + rad, -hh);
  return p;
}

/**
 * Vitre / plan arrondi avec UV normalisés 0..1 pour les shaders holo et les panneaux transparents.
 */
export function createRoundedPaneGeometry(w, h, r, curveSegments = 12) {
  const shape = createRoundedRectShape(w, h, r);
  const geo = new THREE.ShapeGeometry(shape, curveSegments);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + w / 2) / w;
    uvs[i * 2 + 1] = (pos.getY(i) + h / 2) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Cadre périphérique monobloc biseauté et arrondi (zéro couture aux coins).
 */
export function createRoundedFrameGeometry(
  outerW,
  outerH,
  innerW,
  innerH,
  depth,
  outerR,
  innerR,
  bevel = 0.022,
) {
  const shape = createRoundedRectShape(outerW - bevel * 2, outerH - bevel * 2, Math.max(0.02, outerR - bevel));
  if (innerW > 0.05 && innerH > 0.05) {
    shape.holes.push(createRoundedRectHole(innerW + bevel * 2, innerH + bevel * 2, Math.max(0.015, innerR + bevel * 0.5)));
  }
  const extrudeDepth = Math.max(0.01, depth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: bevel > 0.001,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.translate(0, 0, -extrudeDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Clone léger d'une géométrie avec normales moyennées par position quantifiée.
 * Permet une extrusion BackSide 100 % continue sans aucune fissure aux arêtes.
 */
export function createSmoothOutlineGeometry(sourceGeo) {
  const geo = sourceGeo.clone();
  // Supprime les attributs inutiles pour l'enveloppe de contour
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  if (geo.attributes.tangent) geo.deleteAttribute('tangent');

  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  if (!pos || !nrm) {
    geo.computeVertexNormals();
  }
  const posAttr = geo.attributes.position;
  const nrmAttr = geo.attributes.normal;

  const accum = new Map();
  const keyOf = (i) =>
    `${Math.round(posAttr.getX(i) * 400)}_${Math.round(posAttr.getY(i) * 400)}_${Math.round(posAttr.getZ(i) * 400)}`;

  for (let i = 0; i < posAttr.count; i++) {
    const k = keyOf(i);
    let entry = accum.get(k);
    if (!entry) {
      entry = [0, 0, 0];
      accum.set(k, entry);
    }
    entry[0] += nrmAttr.getX(i);
    entry[1] += nrmAttr.getY(i);
    entry[2] += nrmAttr.getZ(i);
  }

  const smoothNormals = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const entry = accum.get(keyOf(i));
    const nx = entry[0];
    const ny = entry[1];
    const nz = entry[2];
    const len = Math.hypot(nx, ny, nz) || 1;
    smoothNormals[i * 3] = nx / len;
    smoothNormals[i * 3 + 1] = ny / len;
    smoothNormals[i * 3 + 2] = nz / len;
  }

  geo.setAttribute('normal', new THREE.BufferAttribute(smoothNormals, 3));
  return geo;
}

/**
 * Shader BackSide d'encrage brun chaud identique à l'esthétique des villageois 3D.
 */
export function createToyOutlineMaterial(thickness = 0.022, colorHex = TOY_OUTLINE_DEFAULT) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uThickness: { value: thickness },
    },
    vertexShader: /* glsl */ `
      uniform float uThickness;
      void main() {
        vec3 n = normalize(normal);
        vec3 displaced = position + n * uThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    depthWrite: true,
  });
}

/**
 * Résout les palettes de matériaux du boîtier ("La Case") selon le preset jouet et la rareté/finition de la case.
 */
export function resolveToyCasePalette(styleCfg, holo = 'none') {
  const isCoffret = styleCfg.id === 'toy_coffret';
  const isChubby = styleCfg.id === 'toy_chubby';

  // Base Standard ('none') par proposition
  let frameColor = isCoffret ? '#F5ECD8' : isChubby ? '#F8F1E3' : '#EFE7D8';
  let accentColor = isCoffret ? '#C88E55' : isChubby ? '#E8C58E' : '#D9B98A';
  let backShellColor = isCoffret ? '#EFE3CA' : '#F4EEE2';
  let paneColor = '#FFFDF7';
  let paneOpacity = isChubby ? 0.22 : isCoffret ? 0.14 : 0.16;
  let paneRoughness = isChubby ? 0.08 : 0.12;
  let paneMetalness = 0.03;
  let frameRoughness = isCoffret ? 0.80 : isChubby ? 0.26 : 0.44;
  let frameMetalness = 0.02;
  let frameClearcoat = isChubby ? 0.85 : isCoffret ? 0.06 : 0.35;
  let frameTransparent = !isCoffret;
  let frameOpacity = isCoffret ? 1.0 : isChubby ? 0.86 : 0.88;
  let frameEmissive = '#000000';
  let outlineColor = styleCfg.outlineColor || TOY_OUTLINE_DEFAULT;

  if (holo === 'foil') {
    frameColor = '#DDE5F0';
    accentColor = '#F4F8FF';
    backShellColor = '#D2DCE8';
    paneColor = '#F0F6FF';
    paneOpacity = 0.20;
    paneMetalness = 0.24;
    frameRoughness = isCoffret ? 0.24 : 0.16;
    frameMetalness = 0.76;
    frameClearcoat = 0.88;
    frameTransparent = false;
    frameOpacity = 1.0;
    outlineColor = '#465060';
  } else if (holo === 'prisma') {
    frameColor = '#F2E2FF';
    accentColor = '#F8C6E4';
    backShellColor = '#ECDCFA';
    paneColor = '#FAF0FF';
    paneOpacity = 0.21;
    paneMetalness = 0.14;
    frameRoughness = isChubby ? 0.16 : 0.28;
    frameMetalness = 0.30;
    frameClearcoat = 0.92;
    frameTransparent = !isCoffret;
    frameOpacity = isCoffret ? 1.0 : 0.92;
    outlineColor = '#5E406B';
  } else if (holo === 'gold') {
    frameColor = '#EFC754';
    accentColor = '#FFF0B2';
    backShellColor = '#E4B840';
    paneColor = '#FFF2C2';
    paneOpacity = 0.24;
    paneMetalness = 0.34;
    frameRoughness = isCoffret ? 0.22 : 0.18;
    frameMetalness = 0.84;
    frameClearcoat = 0.9;
    frameTransparent = false;
    frameOpacity = 1.0;
    outlineColor = '#664912';
  } else if (holo === 'glitch') {
    frameColor = '#1E2233';
    accentColor = '#00F5D4';
    backShellColor = '#181B28';
    paneColor = '#1C2236';
    paneOpacity = 0.28;
    paneMetalness = 0.42;
    frameRoughness = 0.22;
    frameMetalness = 0.68;
    frameClearcoat = 0.9;
    frameTransparent = false;
    frameOpacity = 1.0;
    frameEmissive = '#170A28';
    outlineColor = '#143C44';
  } else if (holo === 'halloween') {
    frameColor = '#3A1F4D';
    accentColor = '#FF8224';
    backShellColor = '#2E173D';
    paneColor = '#2A1638';
    paneOpacity = 0.32;
    paneRoughness = 0.14;
    frameRoughness = isCoffret ? 0.72 : 0.34;
    frameMetalness = 0.16;
    frameClearcoat = isChubby ? 0.7 : 0.25;
    frameTransparent = false;
    frameOpacity = 1.0;
    frameEmissive = '#1C0900';
    outlineColor = '#26102A';
  } else if (holo === 'winter') {
    frameColor = '#CBEFFF';
    accentColor = '#FFFFFF';
    backShellColor = '#BDE8FF';
    paneColor = '#E2F8FF';
    paneOpacity = 0.30;
    paneRoughness = 0.24;
    frameRoughness = isCoffret ? 0.62 : 0.28;
    frameMetalness = 0.12;
    frameClearcoat = 0.75;
    frameTransparent = !isCoffret;
    frameOpacity = isCoffret ? 1.0 : 0.9;
    outlineColor = '#355B73';
  } else if (holo === 'neon90s') {
    frameColor = '#24E6B4';
    accentColor = '#FFE14D';
    backShellColor = '#1ED9A8';
    paneColor = '#46FFD4';
    paneOpacity = 0.24;
    paneRoughness = 0.12;
    frameRoughness = isCoffret ? 0.56 : 0.22;
    frameMetalness = 0.10;
    frameClearcoat = isChubby ? 0.85 : 0.4;
    frameTransparent = !isCoffret;
    frameOpacity = isCoffret ? 1.0 : 0.92;
    outlineColor = '#124D43';
  }

  return {
    frameColor,
    accentColor,
    backShellColor,
    paneColor,
    paneOpacity,
    paneRoughness,
    paneMetalness,
    frameRoughness,
    frameMetalness,
    frameClearcoat,
    frameTransparent,
    frameOpacity,
    frameEmissive,
    outlineColor,
  };
}

/**
 * Paramètres matériaux de la coque interne de cassette pour les 7 raretés en style jouet.
 * - Common → Epic : vinyle mat doux (ou résine satinée sur Prop. C)
 * - Legendary     : or satiné jouet
 * - Mythic        : laque rubis-framboise joaillerie à iridescence rose-or (finition chase)
 * - Iconic        : porcelaine ivoire nacrée à iridescence opale & vernis céramique
 */
export function resolveToyShellMaterialParams(styleCfg, rarity) {
  const isLegendary = rarity.id === 'legendary';
  const isIconic = rarity.id === 'iconic';
  const isMythic = rarity.id === 'mythic';
  const isCommon = rarity.id === 'common';
  const isChubby = styleCfg.id === 'toy_chubby';

  // Gris galet légèrement réchauffé sur Common pour coller à l'ambiance village lumineuse
  const color = new THREE.Color(
    isCommon ? '#8E939E' : isMythic ? '#E31B50' : isIconic ? '#FFFDF7' : rarity.shellHex,
  );

  let roughness = styleCfg.shellRoughness;
  let metalness = 0.02;
  let clearcoat = styleCfg.shellClearcoat;
  let clearcoatRoughness = isChubby ? 0.14 : 0.35;
  let emissive = 0x000000;
  let emissiveIntensity = 1.0;
  let iridescence = 0.0;
  let iridescenceIOR = 1.3;
  let iridescenceThicknessRange = [100, 400];

  if (isLegendary) {
    roughness = isChubby ? 0.18 : 0.24;
    metalness = 0.80;
    clearcoat = isChubby ? 0.85 : 0.48;
    clearcoatRoughness = 0.12;
  } else if (isIconic) {
    // Porcelaine de Chine (Qinghua bleu & blanc craquelé) : glaçure vitrifiée ultra-brillante
    color.set('#FFFFFF');
    roughness = 0.06;
    metalness = 0.04;
    clearcoat = 1.0;
    clearcoatRoughness = 0.02;
    emissive = 0x0b1224;
    emissiveIntensity = 0.08;
    iridescence = 0.22;
    iridescenceIOR = 1.48;
    iridescenceThicknessRange = [180, 360];
  } else if (isMythic) {
    roughness = 0.15;
    metalness = 0.36;
    clearcoat = 1.0;
    clearcoatRoughness = 0.05;
    emissive = 0x450519;
    emissiveIntensity = 0.45;
    iridescence = 0.88;
    iridescenceIOR = 1.44;
    iridescenceThicknessRange = [180, 460];
  }

  return {
    color,
    emissive,
    emissiveIntensity,
    transparent: false,
    opacity: 1.0,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness,
    iridescence,
    iridescenceIOR,
    iridescenceThicknessRange,
  };
}

/**
 * Shader premium réactif à l'inclinaison (scintillement joaillerie + reflet nacré/rubis)
 * pour sublimer les coques Mythic et Iconic en style jouet sans jamais gêner l'affiche.
 */
export function createToyPremiumShellShader(variant = 'iconic') {
  const isMythic = variant === 'mythic';
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTilt: { value: new THREE.Vector2(0, 0) },
      uTime: { value: 0 },
      uIsMythic: { value: isMythic ? 1.0 : 0.0 },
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
      uniform float uIsMythic;

      vec3 opal(float t) {
        return 0.62 + 0.38 * cos(6.28318 * (t + vec3(0.0, 0.28, 0.58)));
      }

      float sparkleGrid(vec2 uv, float shift) {
        vec2 cell = floor(uv * vec2(26.0, 38.0));
        vec2 f = fract(uv * vec2(26.0, 38.0)) - 0.5;
        float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
        float gate = step(0.84, h);
        float tw = 0.5 + 0.5 * sin(uTime * 3.2 + h * 40.0 + shift * 8.0);
        float d = length(f);
        float star = smoothstep(0.28, 0.02, d) * pow(tw, 3.0) * gate;
        return star;
      }

      void main() {
        float diag = vUv.x * 0.8 + vUv.y * 0.58;
        float shift = uTilt.x * 0.72 - uTilt.y * 0.48 + uTime * 0.13;
        float wave1 = exp(-pow((fract(diag + shift) - 0.5) * 4.4, 2.0));
        float wave2 = exp(-pow((fract(diag * 1.8 - shift * 0.7 + 0.35) - 0.5) * 6.5, 2.0)) * 0.48;
        float rim = max(
          smoothstep(0.41, 0.5, abs(vUv.x - 0.5)),
          smoothstep(0.44, 0.5, abs(vUv.y - 0.5))
        );
        float spark = sparkleGrid(vUv, shift);

        vec3 col;
        float alpha;
        if (uIsMythic > 0.5) {
          vec3 roseGold = vec3(1.0, 0.68, 0.78);
          vec3 rubyPrism = mix(vec3(1.0, 0.25, 0.55), vec3(1.0, 0.84, 0.55), 0.5 + 0.5 * sin(diag * 7.0 + shift * 5.0));
          col = mix(rubyPrism, roseGold, 0.42 + rim * 0.45) + vec3(1.0, 0.92, 0.96) * spark * 0.85;
          alpha = clamp((wave1 * 0.30 + wave2 * 0.22) + rim * 0.32 + spark * 0.55, 0.0, 0.62);
        } else {
          // Glaçure céramique lumineuse très subtile (laisse respirer les motifs bleu de cobalt)
          vec3 glaze = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.96, 0.84), rim * 0.45);
          col = glaze + vec3(1.0, 0.98, 0.92) * spark * 0.65;
          alpha = clamp((wave1 * 0.14 + wave2 * 0.10) + rim * 0.16 + spark * 0.28, 0.0, 0.34);
        }
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Remappe les UV des 4 tranches étroites (gauche, droite, haut, bas) d'une RoundedBoxGeometry
 * afin que les motifs de porcelaine (liserés + rinceaux bleu cobalt) ne soient jamais étirés.
 */
export function remapPorcelainBoxUVs(geo) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return geo;
  const faceVerts = pos.count / 6;
  for (let i = 0; i < pos.count; i++) {
    const side = Math.floor(i / faceVerts);
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (side === 0 || side === 1) {
      // Tranches gauche / droite : prélève la frise verticale bleue de bordure (u dans [0.005..0.095])
      uv.setXY(i, 0.005 + u * 0.09, v);
    } else if (side === 2 || side === 3) {
      // Tranches haut / bas : prélève la frise horizontale bleue de bordure (v dans [0.005..0.085])
      uv.setXY(i, u, 0.005 + v * 0.08);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Génère une texture haute définition (1024×1536) + bumpMap (512×768) de
 * porcelaine de Chine Qinghua (bleu de cobalt & blanc craquelé glaçure Ge)
 * inspirée des vases impériaux :
 *  - Glaçure blanc-ivoire froid vitrifiée + réseau fin de craquelures organiques
 *  - Double filet bleu de cobalt + frise de pétales de lotus en bordure haute et basse
 *  - Rinceaux de feuillage et fleurs de pivoine/lotus peints au pinceau bleu cobalt
 */
let _cachedPorcelainTextures = null;

export function getChinesePorcelainTextures() {
  if (_cachedPorcelainTextures) return _cachedPorcelainTextures;

  const W = 1024;
  const H = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 768;
  const bctx = bumpCanvas.getContext('2d');

  // PRNG déterministe
  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Fond glaçure blanc porcelaine laiteux légèrement ombré sur les bords
  const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.46, W * 0.15, W * 0.5, H * 0.5, H * 0.65);
  bgGrad.addColorStop(0.0, '#FAFBFE');
  bgGrad.addColorStop(0.68, '#F1F3F8');
  bgGrad.addColorStop(1.0, '#E3E8F2');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  bctx.fillStyle = '#F2F2F2';
  bctx.fillRect(0, 0, 512, 768);

  // 2. Réseau organique de craquelures (glaçure Ge — très lisible comme sur le vase de référence)
  const cols = 22;
  const rows = 34;
  const cellW = W / cols;
  const cellH = H / rows;
  const pts = [];
  for (let r = 0; r <= rows; r++) {
    pts[r] = [];
    for (let c = 0; c <= cols; c++) {
      const jx = c === 0 || c === cols ? 0 : (rand() - 0.5) * cellW * 0.72;
      const jy = r === 0 || r === rows ? 0 : (rand() - 0.5) * cellH * 0.72;
      pts[r][c] = [c * cellW + jx, r * cellH + jy];
    }
  }

  const drawCrackleEdge = (p1, p2, strong) => {
    const mx = (p1[0] + p2[0]) * 0.5 + (rand() - 0.5) * 10;
    const my = (p1[1] + p2[1]) * 0.5 + (rand() - 0.5) * 10;
    ctx.strokeStyle = strong ? 'rgba(46, 56, 86, 0.52)' : 'rgba(68, 78, 108, 0.30)';
    ctx.lineWidth = strong ? 2.1 : 1.25;
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.quadraticCurveTo(mx, my, p2[0], p2[1]);
    ctx.stroke();

    bctx.strokeStyle = strong ? '#8E8E8E' : '#BEBEBE';
    bctx.lineWidth = strong ? 1.4 : 0.85;
    bctx.beginPath();
    bctx.moveTo(p1[0] * 0.5, p1[1] * 0.5);
    bctx.quadraticCurveTo(mx * 0.5, my * 0.5, p2[0] * 0.5, p2[1] * 0.5);
    bctx.stroke();
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p00 = pts[r][c];
      const p10 = pts[r][c + 1];
      const p01 = pts[r + 1][c];
      const p11 = pts[r + 1][c + 1];
      drawCrackleEdge(p00, p10, rand() > 0.36);
      drawCrackleEdge(p00, p01, rand() > 0.36);
      if (rand() > 0.44) {
        drawCrackleEdge(p00, p11, rand() > 0.65);
      } else if (rand() > 0.48) {
        drawCrackleEdge(p10, p01, false);
      }
    }
  }

  // Helpers peinture au pinceau bleu de cobalt impérial (Qinghua dense & profond)
  const COBALT_INK = '#0F2269';
  const COBALT_DARK = '#16308C';
  const COBALT_MID = '#2448BA';
  const COBALT_SOFT = 'rgba(34, 72, 186, 0.34)';

  const drawLeaf = (x, y, angle, len, wid, dark = false) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = dark ? COBALT_INK : COBALT_DARK;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.30, -wid, len * 0.78, -wid * 0.72, len, 0);
    ctx.bezierCurveTo(len * 0.78, wid * 0.72, len * 0.30, wid, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(246, 248, 253, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(len * 0.14, 0);
    ctx.lineTo(len * 0.72, 0);
    ctx.stroke();
    ctx.restore();
  };

  const drawTrefoil = (x, y, angle, scale = 1) => {
    drawLeaf(x, y, angle, 30 * scale, 9.0 * scale, true);
    drawLeaf(x, y, angle - 0.66, 22 * scale, 7.2 * scale, false);
    drawLeaf(x, y, angle + 0.66, 22 * scale, 7.2 * scale, false);
  };

  // Grande fleur de pivoine / lotus bleu cobalt (fidèle au médaillon du vase de référence)
  const drawPorcelainBlossom = (cx, cy, radius, petals = 13, rotOffset = 0) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotOffset);

    const wash = ctx.createRadialGradient(0, 0, radius * 0.08, 0, 0, radius * 1.05);
    wash.addColorStop(0.0, 'rgba(15, 34, 105, 0.92)');
    wash.addColorStop(0.50, 'rgba(32, 68, 186, 0.68)');
    wash.addColorStop(0.86, 'rgba(54, 96, 214, 0.42)');
    wash.addColorStop(1.0, 'rgba(54, 96, 214, 0.18)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2;
      const a1 = ((i + 0.5) / petals) * Math.PI * 2;
      const a2 = ((i + 1) / petals) * Math.PI * 2;
      const rOut = radius * (0.94 + Math.sin(i * 2.1) * 0.08);
      const rIn = radius * 0.72;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      ctx.quadraticCurveTo(Math.cos(a1) * (rOut * 1.14), Math.sin(a1) * (rOut * 1.14), Math.cos(a2) * rIn, Math.sin(a2) * rIn);
    }
    ctx.closePath();
    ctx.fill();

    for (let i = 0; i < petals; i++) {
      const a0 = (i / petals) * Math.PI * 2;
      const aMid = ((i + 0.5) / petals) * Math.PI * 2;
      const a1 = ((i + 1) / petals) * Math.PI * 2;
      const rOut = radius * (0.95 + Math.sin(i * 2.1) * 0.07);

      ctx.strokeStyle = COBALT_INK;
      ctx.lineWidth = Math.max(2.0, radius * 0.042);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * radius * 0.24, Math.sin(a0) * radius * 0.24);
      ctx.quadraticCurveTo(Math.cos(a0) * rOut * 0.86, Math.sin(a0) * rOut * 0.86, Math.cos(aMid) * rOut, Math.sin(aMid) * rOut);
      ctx.quadraticCurveTo(Math.cos(a1) * rOut * 0.86, Math.sin(a1) * rOut * 0.86, Math.cos(a1) * radius * 0.24, Math.sin(a1) * radius * 0.24);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(15, 34, 105, 0.72)';
      ctx.lineWidth = Math.max(1.1, radius * 0.02);
      for (const dAng of [-0.15, 0, 0.15]) {
        const av = aMid + dAng * ((Math.PI * 2) / petals);
        ctx.beginPath();
        ctx.moveTo(Math.cos(av) * radius * 0.20, Math.sin(av) * radius * 0.20);
        ctx.lineTo(Math.cos(av) * rOut * 0.86, Math.sin(av) * rOut * 0.86);
        ctx.stroke();
      }
    }

    ctx.fillStyle = COBALT_INK;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.23, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F6F8FC';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius * 0.14, Math.sin(a) * radius * 0.14, radius * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  // Rinceaux sinueux denses le long des bordures visibles devant ET dos
  const drawVineStripVertical = (xCenter, yStart, yEnd, amp, period, leafScale) => {
    ctx.save();
    ctx.strokeStyle = COBALT_DARK;
    ctx.lineWidth = 3.4 * leafScale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = yStart + (yEnd - yStart) * t;
      const x = xCenter + Math.sin(t * Math.PI * 2 * period) * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const motifCount = Math.round(period * 4.4);
    for (let i = 0; i <= motifCount; i++) {
      const t = i / motifCount;
      const y = yStart + (yEnd - yStart) * t;
      const s = Math.sin(t * Math.PI * 2 * period);
      const x = xCenter + s * amp;
      const side = s >= 0 ? 1 : -1;
      if (i % 4 === 2) {
        drawPorcelainBlossom(x - side * 3, y, 20 * leafScale, 10, i * 0.5);
      } else {
        drawTrefoil(x, y, side > 0 ? -0.45 : Math.PI + 0.45, 0.88 * leafScale);
        drawLeaf(x, y, side > 0 ? 1.1 : Math.PI - 1.1, 18 * leafScale, 6 * leafScale, true);
      }
    }
    ctx.restore();
  };

  const drawVineStripHorizontal = (yCenter, xStart, xEnd, amp, period, leafScale) => {
    ctx.save();
    ctx.strokeStyle = COBALT_DARK;
    ctx.lineWidth = 3.2 * leafScale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const steps = 90;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = xStart + (xEnd - xStart) * t;
      const y = yCenter + Math.sin(t * Math.PI * 2 * period) * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const motifCount = Math.round(period * 4.4);
    for (let i = 0; i <= motifCount; i++) {
      const t = i / motifCount;
      const x = xStart + (xEnd - xStart) * t;
      const s = Math.sin(t * Math.PI * 2 * period);
      const y = yCenter + s * amp;
      const side = s >= 0 ? 1 : -1;
      if (i % 4 === 2) {
        drawPorcelainBlossom(x, y - side * 3, 19 * leafScale, 10, i * 0.6);
      } else {
        drawTrefoil(x, y, side > 0 ? Math.PI * 0.34 : -Math.PI * 0.34, 0.84 * leafScale);
      }
    }
    ctx.restore();
  };

  // 3. Double filet bleu de cobalt impérial + rinceaux denses sur TOUT le pourtour visible autour de l'affiche avant!
  ctx.strokeStyle = COBALT_INK;
  ctx.lineWidth = 6;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.strokeStyle = COBALT_MID;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  // Rinceaux bien denses dans la bande visible (24..58px sur les côtés & haut, 1435..1520px en bas!)
  drawVineStripVertical(35, 58, H - 88, 10, 6.5, 1.0);
  drawVineStripVertical(W - 35, 58, H - 88, 10, 6.5, 1.0);
  drawVineStripHorizontal(33, 58, W - 58, 9, 4.5, 0.96);
  drawVineStripHorizontal(H - 44, 58, W - 265, 9, 3.6, 0.94);

  // 4. Frise traditionnelle de pétales de lotus (haut & bas, directement inspirée du vase)
  const drawLotusLappetBand = (yBase, dirY, count, bandH) => {
    const step = (W - 96) / count;
    for (let i = 0; i < count; i++) {
      const x0 = 48 + i * step;
      const xm = x0 + step * 0.5;
      const x1 = x0 + step;
      ctx.save();
      ctx.fillStyle = COBALT_SOFT;
      ctx.strokeStyle = COBALT_INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(x0 + 2, yBase);
      ctx.quadraticCurveTo(x0 + 5, yBase + dirY * bandH * 0.88, xm, yBase + dirY * bandH);
      ctx.quadraticCurveTo(x1 - 5, yBase + dirY * bandH * 0.88, x1 - 2, yBase);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = COBALT_DARK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x0 + 13, yBase);
      ctx.quadraticCurveTo(xm, yBase + dirY * bandH * 0.66, x1 - 13, yBase);
      ctx.stroke();
      ctx.restore();
    }
  };

  drawLotusLappetBand(56, 1, 12, 54);
  drawLotusLappetBand(H - 68, -1, 10, 66);

  // 5. Composition botanique riche sur TOUT le corps arrière (autour de l'étiquette et des bobines!)
  const drawFullVine = (points, blossomIndices = [], blossomR = 52) => {
    ctx.save();
    ctx.strokeStyle = COBALT_DARK;
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    points.forEach(([x, y], idx) => {
      if (idx === 0) ctx.moveTo(x, y);
      else {
        const [px, py] = points[idx - 1];
        ctx.quadraticCurveTo((px + x) * 0.5 + 18, (py + y) * 0.5 - 16, x, y);
      }
    });
    ctx.stroke();

    points.forEach(([x, y], idx) => {
      if (blossomIndices.includes(idx)) {
        drawPorcelainBlossom(x, y, blossomR, 13, idx * 0.7);
      } else if (idx > 0 && idx < points.length - 1) {
        const [nx, ny] = points[idx + 1];
        const ang = Math.atan2(ny - y, nx - x);
        drawTrefoil(x, y, ang + (idx % 2 === 0 ? 1.15 : -1.15), 1.2);
        drawTrefoil(x, y, ang - (idx % 2 === 0 ? 1.05 : -1.05), 0.9);
      }
    });
    ctx.restore();
  };

  // Guirlande médiane dense entre l'étiquette papier et la fenêtre des bobines
  drawFullVine(
    [
      [74, 868],
      [195, 834],
      [330, 876],
      [475, 838],
      [620, 872],
      [760, 836],
      [890, 868],
      [956, 842],
    ],
    [1, 3, 6],
    46,
  );

  // Flancs gauche & droit du dos (autour de l'étiquette et de la fenêtre des bobines)
  drawFullVine(
    [
      [76, 180],
      [102, 320],
      [74, 460],
      [104, 600],
      [76, 740],
      [106, 940],
      [78, 1080],
      [112, 1210],
      [88, 1350],
    ],
    [1, 3, 6],
    44,
  );
  drawFullVine(
    [
      [948, 180],
      [922, 320],
      [950, 460],
      [920, 600],
      [948, 740],
      [918, 940],
      [946, 1080],
      [912, 1210],
      [936, 1350],
    ],
    [1, 3, 6],
    44,
  );

  // Grandes pivoines / lotus Qinghua héroïques aux 4 coins et épaules
  drawPorcelainBlossom(124, 154, 62, 14, 0.2);
  drawPorcelainBlossom(W - 124, 154, 62, 14, 1.1);
  drawPorcelainBlossom(152, 1348, 66, 14, 0.6);
  drawPorcelainBlossom(W - 152, 1348, 66, 14, 1.9);
  drawPorcelainBlossom(512, 1348, 56, 13, 0.9);

  // Fleurs d'angle bien visibles sur le cadre avant autour de l'affiche
  drawPorcelainBlossom(42, 42, 26, 11, 0.4);
  drawPorcelainBlossom(W - 42, 42, 26, 11, 1.4);
  drawPorcelainBlossom(42, H - 42, 26, 11, 2.2);

  // Rinceaux complémentaires autour des nervures hautes & bas
  drawTrefoil(215, 134, 0.35, 1.15);
  drawTrefoil(W - 215, 134, Math.PI - 0.35, 1.15);
  drawTrefoil(350, 1356, -0.35, 1.15);
  drawTrefoil(W - 350, 1356, Math.PI + 0.35, 1.15);

  // Très doux lavis localisé sous le mot ICONIC (bas droit face avant) sans masquer les craquelures
  const legibilityWash = ctx.createLinearGradient(W - 275, H - 82, W - 235, H - 82);
  legibilityWash.addColorStop(0, 'rgba(246, 248, 252, 0.0)');
  legibilityWash.addColorStop(1, 'rgba(246, 248, 252, 0.56)');
  ctx.fillStyle = legibilityWash;
  ctx.fillRect(W - 275, H - 80, 252, 58);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;
  bumpMap.needsUpdate = true;

  _cachedPorcelainTextures = { map, bumpMap };
  return _cachedPorcelainTextures;
}
