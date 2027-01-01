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
  return peluche(new THREE.MeshStandardMaterial(stdParams));
}

/** Duvet : les bords qui fuient le regard s'éclaircissent, comme une peluche à contre-jour. */
function peluche(mat) {
  mat.userData.cle = 'peluche';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{
        float bord = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        outgoingLight += (diffuseColor.rgb * 0.75 + 0.06) * smoothstep(0.35, 1.0, bord) * 0.34;
      }
      #include <opaque_fragment>`,
    );
  };
  return mat;
}

/** Contour de la couleur de la forme, assombrie vers le cacao. Une texture garde le cacao. */
function teinteContour(material) {
  const m = Array.isArray(material) ? material[0] : material;
  if (!m?.color || m.map || m.vertexColors) return OUTLINE_COLOR;
  // Un blanc ou un gris garde le cacao : sa teinte assombrie donnerait un trait gris
  const { s } = m.color.getHSL({ h: 0, s: 0, l: 0 });
  return new THREE.Color(OUTLINE_COLOR).lerp(m.color.clone().multiplyScalar(0.45), 0.55 * Math.min(1, s * 2));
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
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    depthWrite: true,
  });
}

/**
 * Contour plus épais et plus sombre, pour un personnage posé devant un décor foncé :
 * le brun cacao d'origine s'y perd. Les petits détails (boutons, nœud) gardent un trait fin.
 */
export function renforcerContour(objet, { epaisseur = 1.7, couleur = '#24140f' } = {}) {
  const c = new THREE.Color(couleur);
  objet.traverse((n) => {
    if (!n.userData?.isOutline) return;
    const u = n.material.uniforms;
    if (u.uThickness.value >= 0.0045) u.uThickness.value *= epaisseur;
    u.uColor.value.lerp(c, 0.85);
  });
}

/**
 * Crée un Mesh qui projette/reçoit des ombres douces et porte automatiquement
 * son contour brun chaud si `outlinesEnabled` est actif et `outline > 0`.
 */
export function createSculptMesh(geometry, material, { outline = 0.0068, outlineColor = teinteContour(material), castShadow = true, receiveShadow = true } = {}) {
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
