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
 */
export function resolveToyShellMaterialParams(styleCfg, rarity) {
  const isLegendary = rarity.id === 'legendary';
  const isIconic = rarity.id === 'iconic';
  const isMythic = rarity.id === 'mythic';
  const isCommon = rarity.id === 'common';
  const isChubby = styleCfg.id === 'toy_chubby';

  // Gris galet légèrement réchauffé sur Common pour coller à l'ambiance village lumineuse
  const color = new THREE.Color(isCommon ? '#8E939E' : rarity.shellHex);

  let roughness = styleCfg.shellRoughness;
  let metalness = 0.02;
  let clearcoat = styleCfg.shellClearcoat;
  let clearcoatRoughness = isChubby ? 0.14 : 0.35;
  let emissive = 0x000000;

  if (isLegendary) {
    roughness = isChubby ? 0.18 : 0.26;
    metalness = 0.78;
    clearcoat = isChubby ? 0.85 : 0.42;
    clearcoatRoughness = 0.14;
  } else if (isIconic) {
    roughness = isChubby ? 0.14 : 0.22;
    metalness = 0.16;
    clearcoat = 0.88;
    clearcoatRoughness = 0.08;
    emissive = 0x261e10;
  } else if (isMythic) {
    roughness = isChubby ? 0.28 : 0.62;
    metalness = 0.06;
    clearcoat = isChubby ? 0.78 : 0.22;
    emissive = 0x22040c;
  }

  return {
    color,
    emissive,
    transparent: false,
    opacity: 1.0,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness,
  };
}
