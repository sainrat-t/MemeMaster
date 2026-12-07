/**
 * Fabrique centralisée de matériaux 3D (règle 10 B3).
 *
 * Par défaut en v0 (`mode = 'pbr'`), renvoie exactement les `MeshStandardMaterial`
 * et `MeshPhysicalMaterial` actuels sans aucune régression visuelle.
 * Permet d'activer une variante `MeshToonMaterial` à 4 paliers `[150, 198, 232, 255]`
 * par simple drapeau (`setMaterialMode('toon')`), prête pour la DA village B3.
 */

import * as THREE from 'three';

export const TOON_GRADIENT_STEPS = [150, 198, 232, 255];

let currentMode = 'pbr'; // 'pbr' | 'toon'
let cachedGradientMap = null;

export function getMaterialMode() {
  return currentMode;
}

export function setMaterialMode(mode) {
  currentMode = mode === 'toon' ? 'toon' : 'pbr';
  return currentMode;
}

export function getToonGradientMap() {
  if (cachedGradientMap) return cachedGradientMap;
  const data = new Uint8Array(TOON_GRADIENT_STEPS.length * 4);
  for (let i = 0; i < TOON_GRADIENT_STEPS.length; i++) {
    const v = TOON_GRADIENT_STEPS[i];
    data[i * 4 + 0] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, TOON_GRADIENT_STEPS.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedGradientMap = tex;
  return tex;
}

function pickToonParams(params = {}) {
  const out = {
    gradientMap: getToonGradientMap(),
  };
  const passthrough = [
    'color',
    'map',
    'alphaMap',
    'bumpMap',
    'bumpScale',
    'normalMap',
    'emissive',
    'emissiveMap',
    'emissiveIntensity',
    'transparent',
    'opacity',
    'alphaTest',
    'side',
    'depthWrite',
    'depthTest',
    'polygonOffset',
    'polygonOffsetFactor',
    'polygonOffsetUnits',
    'vertexColors',
    'fog',
  ];
  for (const key of passthrough) {
    if (params[key] !== undefined) {
      out[key] = params[key];
    }
  }
  return out;
}

/**
 * Crée un matériau de surface standard (PBR par défaut, Toon 4 paliers si drapeau actif).
 */
export function createStandardMaterial(params = {}, options = {}) {
  const mode = options.mode || currentMode;
  if (mode === 'toon' && !options.forcePbr) {
    return new THREE.MeshToonMaterial(pickToonParams(params));
  }
  return new THREE.MeshStandardMaterial(params);
}

/**
 * Crée un matériau physique (polycarbonate, métal, chrome, holo — PBR par défaut,
 * ou Toon 4 paliers si drapeau actif et non verrouillé en PBR pour la transparence optique).
 */
export function createPhysicalMaterial(params = {}, options = {}) {
  const mode = options.mode || currentMode;
  if (mode === 'toon' && !options.forcePbr) {
    const toonParams = pickToonParams(params);
    // Preserve clear plastic readability when switching polycarbonate shells to toon
    if (params.transmission && params.transmission > 0.2 && toonParams.opacity === undefined) {
      toonParams.transparent = true;
      toonParams.opacity = Math.max(0.24, 1 - params.transmission * 0.72);
    }
    return new THREE.MeshToonMaterial(toonParams);
  }
  return new THREE.MeshPhysicalMaterial(params);
}
