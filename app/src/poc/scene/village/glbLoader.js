/**
 * Chargeur hybride `.glb` / `.gltf` pour `/lab/villageois` (piste 3).
 *
 * Permet d'importer un modèle 3D externe (Tripo, Meshy, Rodin, Blender…) directement
 * dans le labo, de le normaliser automatiquement au gabarit exact 1,00 H (pieds à y = 0,
 * regard vers +Z), d'activer ses ombres et animations embarquées, et de le comparer
 * côte à côte avec les villageois procéduraux sur la règle de 1 H.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createOutlineMaterial, getOutlinesEnabled } from './villageMaterials.js';

const loader = new GLTFLoader();

export async function loadNormalizedGlb(url, { name = 'Modèle GLB', targetHeight = 1.0, applyOutline = false } = {}) {
  const gltf = await new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });

  const wrapper = new THREE.Group();
  wrapper.name = `glb_${name}`;

  const model = gltf.scene;
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const rawHeight = Math.max(0.001, size.y);
  const scale = targetHeight / rawHeight;
  model.scale.setScalar(scale);

  // Recentre X/Z à 0 et pose les pieds exactement sur y = 0
  model.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale,
  );

  let triangles = 0;
  model.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const geo = obj.geometry;
    if (geo.index) triangles += geo.index.count / 3;
    else if (geo.attributes?.position) triangles += geo.attributes.position.count / 3;

    // Adoucit la rugosité pour coller au rendu figurine vinyle mat
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && 'roughness' in m && typeof m.roughness === 'number') {
        m.roughness = Math.max(m.roughness, 0.78);
      }
      if (m && 'metalness' in m && typeof m.metalness === 'number') {
        m.metalness = Math.min(m.metalness, 0.12);
      }
    }

    if (applyOutline && getOutlinesEnabled()) {
      const out = new THREE.Mesh(geo, createOutlineMaterial(0.006 / scale));
      out.userData.isOutline = true;
      obj.add(out);
    }
  });

  wrapper.add(model);

  let mixer = null;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(model);
    const action = mixer.clipAction(gltf.animations[0]);
    action.play();
  }

  return {
    group: wrapper,
    name,
    triangles: Math.round(triangles),
    hasAnimations: Boolean(mixer),
    update(dt) {
      if (mixer) mixer.update(Math.min(dt, 0.1));
    },
    setHeightScale(factor) {
      wrapper.scale.setScalar(factor);
    },
    dispose() {
      if (mixer) mixer.stopAllAction();
      wrapper.traverse((obj) => {
        if (obj.isMesh) {
          if (obj.geometry) obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m && m.dispose && m.dispose());
        }
      });
    },
  };
}
