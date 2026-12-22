/**
 * Générateur offscreen léger de miniatures 3D PNG (cache mémoire) pour la Garde-robe.
 *
 * Réutilise les vrais builders 3D du jeu (`buildTenuePieces`, `buildChapeau`, `buildObjetTenu`)
 * dans un unique WebGLRenderer offscreen partagé (128×128 transparent) afin de ne pas
 * multiplier les contextes WebGL sur mobile.
 */

import * as THREE from 'three';
import { buildChapeau } from './chapeaux.js';
import { buildObjetTenu } from './objets.js';
import { buildTenuePieces, createTorsoLatheGeometry } from './tenues.js';
import { createVillageMaterial } from './villageMaterials.js';

const THUMB_SIZE = 128;
const thumbCache = new Map();

let sharedRenderer = null;
let sharedScene = null;
let sharedCamera = null;
let webglBroken = false;

function ensureSharedStage() {
  if (webglBroken || typeof document === 'undefined') return null;
  if (sharedRenderer && sharedScene && sharedCamera) {
    return { renderer: sharedRenderer, scene: sharedScene, camera: sharedCamera };
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = THUMB_SIZE;
    canvas.height = THUMB_SIZE;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(THUMB_SIZE, THUMB_SIZE, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();

    const hemi = new THREE.HemisphereLight(0xfffef8, 0xc9b498, 1.55);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff7e6, 1.38);
    key.position.set(-2.0, 3.4, 3.8);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xffeede, 0.62);
    fill.position.set(2.5, 1.6, 2.6);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfffdf5, 0.48);
    rim.position.set(0.2, 2.4, -2.8);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(28, 1, 0.02, 20);

    sharedRenderer = renderer;
    sharedScene = scene;
    sharedCamera = camera;
    return { renderer, scene, camera };
  } catch {
    webglBroken = true;
    return null;
  }
}

function disposeObjectTree(root) {
  if (!root) return;
  const seenGeo = new Set();
  const seenMat = new Set();
  root.traverse((obj) => {
    if (obj.geometry && !seenGeo.has(obj.geometry)) {
      seenGeo.add(obj.geometry);
      obj.geometry.dispose?.();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !seenMat.has(m)) {
          seenMat.add(m);
          m.dispose?.();
        }
      }
    }
  });
}

function buildOutfitPreviewMesh(tenueId) {
  const pieces = buildTenuePieces(tenueId, { y: 1.0, xz: 1.0 });
  if (!pieces.torsoGroup) return null;

  const group = new THREE.Group();

  // Petit buste crème doux sous le col pour un rendu mannequin propre
  const bustGeo = createTorsoLatheGeometry(-0.002, 24, { y: 1.0, xz: 1.0 });
  const bustMat = createVillageMaterial({ color: '#F3E8D3' });
  const bust = new THREE.Mesh(bustGeo, bustMat);
  group.add(bust);
  group.add(pieces.torsoGroup);

  if (pieces.sleeveL) {
    pieces.sleeveL.position.set(-0.145, 0.245, 0.01);
    pieces.sleeveL.rotation.z = 0.42;
    group.add(pieces.sleeveL);
  }
  if (pieces.sleeveR) {
    pieces.sleeveR.position.set(0.145, 0.245, 0.01);
    pieces.sleeveR.rotation.z = -0.42;
    group.add(pieces.sleeveR);
  }

  return group;
}

function resolveAngleAndPadding(category, itemId) {
  if (category === 'tenue') {
    return { rotY: -0.26, rotX: 0.14, rotZ: 0, pad: 1.24 };
  }
  if (category === 'chapeau') {
    if (itemId === 'casquette') {
      return { rotY: -0.52, rotX: 0.22, rotZ: 0.04, pad: 1.26 };
    }
    return { rotY: -0.34, rotX: 0.28, rotZ: 0.06, pad: 1.26 };
  }
  if (category === 'accessoire') {
    if (itemId === 'ticket') {
      return { rotY: -0.28, rotX: 0.12, rotZ: -0.14, pad: 1.26 };
    }
    if (itemId === 'cassette') {
      return { rotY: -0.36, rotX: 0.16, rotZ: -0.06, pad: 1.28 };
    }
    return { rotY: -0.32, rotX: 0.22, rotZ: -0.04, pad: 1.26 };
  }
  return { rotY: -0.3, rotX: 0.18, rotZ: 0, pad: 1.26 };
}

/**
 * Retourne une URL PNG (data URL) du vrai modèle 3D miniature, ou `null` pour l'option vide.
 * @param {'tenue' | 'chapeau' | 'accessoire'} category
 * @param {string | null | undefined} itemId
 */
export function getWardrobeThumbUrl(category, itemId) {
  if (!itemId || itemId === 'aucune') return null;

  const key = `${category}:${itemId}`;
  if (thumbCache.has(key)) {
    return thumbCache.get(key);
  }

  const stage = ensureSharedStage();
  if (!stage) return null;

  const { renderer, scene, camera } = stage;
  let itemObj = null;
  let pivot = null;

  try {
    if (category === 'tenue') {
      itemObj = buildOutfitPreviewMesh(itemId);
    } else if (category === 'chapeau') {
      itemObj = buildChapeau(itemId);
    } else if (category === 'accessoire') {
      itemObj = buildObjetTenu(itemId);
    }

    if (!itemObj) {
      thumbCache.set(key, null);
      return null;
    }

    // Normalisation & centrage automatique par Box3
    const box = new THREE.Box3().setFromObject(itemObj);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    itemObj.position.sub(center);

    pivot = new THREE.Group();
    pivot.add(itemObj);

    const { rotY, rotX, rotZ, pad } = resolveAngleAndPadding(category, itemId);
    pivot.rotation.set(rotX, rotY, rotZ);
    scene.add(pivot);

    // Recalcul de la boîte après rotation pour cadrer au plus juste sans rien couper
    pivot.updateMatrixWorld(true);
    const rotBox = new THREE.Box3().setFromObject(pivot);
    const rotCenter = new THREE.Vector3();
    const rotSize = new THREE.Vector3();
    rotBox.getCenter(rotCenter);
    rotBox.getSize(rotSize);

    const maxSpan = Math.max(rotSize.x, rotSize.y, 0.05);
    const halfFovRad = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const dist = (maxSpan * pad) / (2 * Math.tan(halfFovRad)) + rotSize.z * 0.55;

    camera.position.set(rotCenter.x, rotCenter.y + rotSize.y * 0.04, rotCenter.z + dist);
    camera.lookAt(rotCenter);
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    thumbCache.set(key, dataUrl);
    return dataUrl;
  } catch {
    thumbCache.set(key, null);
    return null;
  } finally {
    if (pivot) {
      scene.remove(pivot);
      disposeObjectTree(pivot);
    }
  }
}
