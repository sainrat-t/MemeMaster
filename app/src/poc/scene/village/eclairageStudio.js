/**
 * Lumière de studio des personnages posés sur un décor.
 *
 * Remplace `RoomEnvironment` + PMREM : ses lampes très intenses, précalculées en demi-précision,
 * sont la cause probable des personnages tout noirs vus sur un Google Pixel 10. Les intensités
 * reproduisent ce qu'il donnait sur une matière mate, face par face.
 */
import * as THREE from 'three';

/** `force` : l'ancien `environmentIntensity`. */
export function creerEclairageStudio(scene, force) {
  const sol = new THREE.Color().setScalar(0.73);
  const ambiance = new THREE.HemisphereLight(0xffffff, sol, 1);
  const face = new THREE.DirectionalLight(0xffffff, 1);
  face.position.set(0, 3, 3);
  scene.add(ambiance, face);
  const regler = (f) => {
    ambiance.intensity = 2.6 * f;
    face.intensity = 3.4 * f;
  };
  regler(force);
  return { regler };
}
