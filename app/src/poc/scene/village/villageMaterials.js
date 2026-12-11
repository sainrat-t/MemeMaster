/**
 * Système de matériaux et contours illustrés pour les villageois 3D.
 *
 * Propose 2 modes sélectionnables dans le labo :
 * - 'vinyle' (défaut) : figurine vinyle mat à ombrage diffus très doux (fidèle aux planches de référence)
 * - 'toon'            : rendu toon 4 paliers via materialFactory.js
 *
 * + Contour brun chaud doux (extrusion uniforme le long des normales en BackSide, jamais noir dur),
 *   activable/désactivable à chaud dans le labo.
 */

import * as THREE from 'three';
import { createStandardMaterial } from '../materialFactory.js';

let renderStyle = 'vinyle'; // 'vinyle' | 'toon'
let outlinesEnabled = true;

export const OUTLINE_COLOR = '#543728'; // Brun cacao chaud (comme les planches de référence)

export function getVillageRenderStyle() {
  return renderStyle;
}

export function setVillageRenderStyle(style) {
  renderStyle = style === 'toon' ? 'toon' : 'vinyle';
  return renderStyle;
}

export function getOutlinesEnabled() {
  return outlinesEnabled;
}

export function setOutlinesEnabled(enabled) {
  outlinesEnabled = Boolean(enabled);
  return outlinesEnabled;
}

/**
 * Crée un matériau figurine :
 * - En mode 'vinyle' : MeshStandardMaterial très mat et velouté (roughness 0.88, metalness 0.0)
 *   qui reçoit de vraies ombres portées douces sans reflets plastique.
 * - En mode 'toon' : passe par materialFactory.js en mode 'toon' 4 paliers.
 */
export function createVillageMaterial(params = {}) {
  if (renderStyle === 'toon') {
    return createStandardMaterial(params, { mode: 'toon' });
  }
  const stdParams = {
    roughness: 0.88,
    metalness: 0.0,
    ...params,
  };
  return new THREE.MeshStandardMaterial(stdParams);
}

/**
 * Crée un matériau de contour uniforme par extrusion douce le long des normales (BackSide).
 * Produit un trait illustré brun chaud régulier autour de chaque silhouette courbe.
 */
export function createOutlineMaterial(thickness = 0.0072, colorHex = OUTLINE_COLOR) {
  const color = new THREE.Color(colorHex);
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: color },
      uThickness: { value: thickness },
    },
    vertexShader: `
      uniform float uThickness;
      void main() {
        vec3 n = normalize(normal);
        vec3 displaced = position + n * uThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: true,
  });
}

/**
 * Crée un Mesh qui projette/reçoit des ombres douces et porte automatiquement
 * son contour brun chaud si `outlinesEnabled` est actif et `outline > 0`.
 */
export function createSculptMesh(geometry, material, { outline = 0.0068, outlineColor = OUTLINE_COLOR, castShadow = true, receiveShadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;

  if (outlinesEnabled && outline > 0) {
    const outMesh = new THREE.Mesh(geometry, createOutlineMaterial(outline, outlineColor));
    outMesh.name = '__outline';
    outMesh.userData.isOutline = true;
    outMesh.castShadow = false;
    outMesh.receiveShadow = false;
    mesh.add(outMesh);
  }
  return mesh;
}
