/**
 * Courbure du monde : l'horizon s'enroule autour de l'axe est-ouest, centré sur le joueur.
 *
 * Seule la position projetée est courbée (`gl_Position`). L'éclairage et les ombres restent calculés
 * à plat, donc les ombres portées tombent juste. Le picking inverse la courbure (voir `moteur.ts`).
 */
import * as THREE from 'three';

export const uniformsCourbure = {
  uCourbure: { value: 0 },
  uCentreZ: { value: 0 },
  uTemps: { value: 0 },
  /** Position du joueur à l'écran (px physiques) et sa profondeur : sert à découper ce qui le cache. */
  uJoueurEcran: { value: new THREE.Vector3(0, 0, 0) },
  uRayonTrou: { value: 0 },
};

const DECLARATION = /* glsl */ `
uniform float uCourbure;
uniform float uCentreZ;
uniform float uTemps;
varying vec3 vPosMonde;
varying float vProf;
`;

const DECLARATION_TROU = /* glsl */ `
uniform vec3 uJoueurEcran;
uniform float uRayonTrou;
varying vec3 vPosMonde;
varying float vProf;
void decouperAvec(float y0, float y1, float p0, float p1) {
  if (uRayonTrou <= 0.0) return;
  float h = smoothstep(y0, y1, vPosMonde.y);
  float p = smoothstep(uJoueurEcran.z - p0, uJoueurEcran.z - p1, vProf);
  float force = h * p;
  if (force <= 0.0) return;
  float d = distance(gl_FragCoord.xy, uJoueurEcran.xy) / uRayonTrou;
  float bord = 1.0 - smoothstep(0.72, 1.0, d);
  float masque = bord * force;
  if (masque <= 0.0) return;
  float trame = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy / 2.0), vec2(0.06711056, 0.00583715))));
  if (masque > trame) discard;
}
void decouper() {
  decouperAvec(0.58, 0.85, 0.45, 1.05);
}
`;

const PROJECTION = /* glsl */ `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
vec4 mondePos = modelMatrix * mvPosition;
vPosMonde = mondePos.xyz;
float mondeDz = mondePos.z - uCentreZ;
mondePos.y -= uCourbure * mondeDz * mondeDz;
mvPosition = viewMatrix * mondePos;
vProf = -mvPosition.z;
gl_Position = projectionMatrix * mvPosition;
`;

export { DECLARATION_TROU };

const CONTOUR_DROIT = 'gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);';
const CONTOUR_COURBE = /* glsl */ `
  vec4 mondePos = modelMatrix * vec4(displaced, 1.0);
  float mondeDz = mondePos.z - uCentreZ;
  mondePos.y -= uCourbure * mondeDz * mondeDz;
  gl_Position = projectionMatrix * viewMatrix * mondePos;
`;

export interface OptionsCourbure {
  /** Amplitude du balancement au vent (feuillages, fleurs). */
  vent?: number;
  /** Le matériau s'efface autour du joueur quand il passe devant lui. */
  trou?: boolean;
}

/** Ajoute la courbure à un matériau Three.js intégré (Lambert, Basic, Standard, Points). */
export function courber<T extends THREE.Material>(mat: T, { vent = 0, trou = false }: OptionsCourbure = {}): T {
  if (mat.userData.courbe) return mat;
  mat.userData.courbe = true;

  if (mat instanceof THREE.ShaderMaterial) {
    if (mat.vertexShader.includes(CONTOUR_DROIT)) {
      mat.vertexShader =
        DECLARATION + mat.vertexShader.replace(CONTOUR_DROIT, CONTOUR_COURBE);
      Object.assign(mat.uniforms, uniformsCourbure);
      mat.needsUpdate = true;
    }
    return mat;
  }

  const precedent = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    precedent?.call(mat, shader, renderer);
    Object.assign(shader.uniforms, uniformsCourbure);
    let vs = DECLARATION + shader.vertexShader;
    if (vent > 0) {
      vs = vs.replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
            vec3 ancre = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
          #else
            vec3 ancre = vec3(0.0);
          #endif
          float phase = uTemps * 1.5 + ancre.x * 0.55 + ancre.z * 0.35;
          float souffle = max(position.y, 0.0) * ${vent.toFixed(4)};
          transformed.x += sin(phase) * souffle;
          transformed.z += cos(phase * 0.8) * souffle * 0.5;
        }`,
      );
    }
    shader.vertexShader = vs.replace('#include <project_vertex>', PROJECTION);
    if (trou)
      shader.fragmentShader =
        DECLARATION_TROU + shader.fragmentShader.replace('void main() {', 'void main() {\n decouper();');
  };
  mat.customProgramCacheKey = () => `courbe-${vent}-${trou}-${mat.userData.cle ?? ''}`;
  return mat;
}

/** Courbe tous les matériaux d'un objet construit ailleurs (villageois). */
export function courberObjet(objet: THREE.Object3D): void {
  objet.traverse((enfant) => {
    const mesh = enfant as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) if (m) courber(m);
  });
}
