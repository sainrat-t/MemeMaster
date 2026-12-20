/**
 * Rendus 3D offscreen (PNG transparents en cache mémoire) pour la Boutique (/shop) :
 *  - Le vrai modèle 3D existant `BoosterCase3D` (mallette 5 cassettes vinyle/jouet)
 *  - 4 modèles 3D de mobilier & garde-robe cinéma sculptés dans la même DA « Vinyle doux +
 *    contours brun cacao #543728 » que `Villageois3D.js` (via `villageMaterials.js` & `chapeaux.js`)
 *
 * Utilise un unique WebGLRenderer offscreen partagé (320×320) pour préserver les contextes WebGL mobiles.
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BoosterCase3D } from '../BoosterCase3D.js';
import { RoundedBoxGeometry } from '../cassetteToyBuilder.js';
import { buildChapeau } from './chapeaux.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

const RENDER_SIZE = 320;
const assetCache = new Map();

let sharedRenderer = null;
let sharedScene = null;
let sharedCamera = null;
let sharedEnvRT = null;
let webglBroken = false;

function ensureStage() {
  if (webglBroken || typeof document === 'undefined') return null;
  if (sharedRenderer && sharedScene && sharedCamera) {
    return { renderer: sharedRenderer, scene: sharedScene, camera: sharedCamera };
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = RENDER_SIZE;
    canvas.height = RENDER_SIZE;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(RENDER_SIZE, RENDER_SIZE, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    sharedEnvRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = sharedEnvRT.texture;
    scene.environmentIntensity = 0.32;
    pmrem.dispose();

    // Même studio d'éclairage chaud que portraitRenderer.js (DA Villageois 3D)
    const hemi = new THREE.HemisphereLight(0xfffef8, 0xc9b89e, 1.48);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff8eb, 1.35);
    key.position.set(-2.4, 4.0, 3.8);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xffeede, 0.58);
    fill.position.set(2.6, 2.0, 2.6);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfffdf5, 0.45);
    rim.position.set(0.4, 2.8, -3.0);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);

    sharedRenderer = renderer;
    sharedScene = scene;
    sharedCamera = camera;
    return { renderer, scene, camera };
  } catch {
    webglBroken = true;
    return null;
  }
}

function disposeObjectTree(obj) {
  if (!obj) return;
  obj.traverse((node) => {
    if (node.isMesh || node.isLineSegments || node.isSprite) {
      node.geometry?.dispose?.();
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (!m) continue;
        m.dispose?.();
      }
    }
  });
}

function renderFramedGroup(group, { azimuth = -0.52, elevation = 0.34, fillFactor = 0.78 } = {}) {
  const stage = ensureStage();
  if (!stage) return null;

  const { renderer, scene, camera } = stage;
  try {
    scene.add(group);
    group.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(group);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);
    const radius = Math.max(0.1, sphere.radius);

    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const dist = radius / (Math.sin(fovRad / 2) * fillFactor);

    const cosEl = Math.cos(elevation);
    camera.position.set(
      center.x + Math.sin(azimuth) * cosEl * dist,
      center.y + Math.sin(elevation) * dist,
      center.z + Math.cos(azimuth) * cosEl * dist,
    );
    camera.lookAt(center);
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  } catch {
    return null;
  } finally {
    scene.remove(group);
  }
}

/**
 * Rendu 3D du VRAI coffret 5 cassettes (`BoosterCase3D`) existant dans l'app.
 */
export function getBoosterPack3DUrl(variant = 'free') {
  const key = `pack:${variant}`;
  if (assetCache.has(key)) return assetCache.get(key);

  const booster = new BoosterCase3D({
    boosterType: 'global',
    isGodPack: false,
  });

  try {
    const view =
      variant === 'bobines'
        ? { azimuth: 0.44, elevation: 0.36, fillFactor: 0.84 }
        : { azimuth: -0.46, elevation: 0.34, fillFactor: 0.84 };
    const url = renderFramedGroup(booster.root, view);
    if (url) assetCache.set(key, url);
    return url;
  } finally {
    booster.dispose();
  }
}

/* ============================================================================
   MOBILIER & OBJETS 3D — MÊME DA « VINYLE MAT + CONTOUR BRUN #543728 »
   ============================================================================ */

/** 1. Fauteuil de Cinéma Velours (velours bordeaux + accoudoirs noyer + clous laiton) */
function buildVelvetArmchair3D() {
  const g = new THREE.Group();
  const velvetMat = createVillageMaterial({ color: '#962F3B' });
  const velvetDeepMat = createVillageMaterial({ color: '#74222C' });
  const woodMat = createVillageMaterial({ color: '#6E4429' });
  const brassMat = createVillageMaterial({ color: '#E4B65B', roughness: 0.42, metalness: 0.35 });

  // 4 pieds fuselés en noyer + embouts laiton
  const legPositions = [
    [-0.24, -0.18],
    [0.24, -0.18],
    [-0.24, 0.16],
    [0.24, 0.16],
  ];
  for (const [lx, lz] of legPositions) {
    const leg = createSculptMesh(new THREE.CylinderGeometry(0.036, 0.026, 0.18, 12), woodMat, {
      outline: 0.0055,
    });
    leg.position.set(lx, 0.09, lz);
    g.add(leg);

    const cap = createSculptMesh(new THREE.CylinderGeometry(0.028, 0.027, 0.035, 12), brassMat, {
      outline: 0.003,
    });
    cap.position.set(lx, 0.018, lz);
    g.add(cap);
  }

  // Cadre bois inférieur
  const baseFrame = createSculptMesh(new RoundedBoxGeometry(0.60, 0.09, 0.48, 3, 0.024), woodMat, {
    outline: 0.006,
  });
  baseFrame.position.set(0, 0.20, 0);
  g.add(baseFrame);

  // Coussin d'assise rebondi en velours
  const seat = createSculptMesh(new RoundedBoxGeometry(0.54, 0.15, 0.46, 4, 0.055), velvetMat, {
    outline: 0.0065,
  });
  seat.position.set(0, 0.30, 0.02);
  g.add(seat);

  // Dossier arrondi haut en velours
  const back = createSculptMesh(new RoundedBoxGeometry(0.56, 0.50, 0.16, 4, 0.06), velvetMat, {
    outline: 0.0068,
  });
  back.position.set(0, 0.58, -0.17);
  back.rotation.x = -0.10;
  g.add(back);

  // Bourrelet supérieur du dossier
  const crest = createSculptMesh(new THREE.CapsuleGeometry(0.082, 0.42, 8, 14), velvetDeepMat, {
    outline: 0.006,
  });
  crest.rotation.z = Math.PI / 2;
  crest.position.set(0, 0.82, -0.20);
  g.add(crest);

  // 2 boutons capitonnés laiton sur le dossier
  for (const bx of [-0.11, 0.11]) {
    const btn = createSculptMesh(new THREE.SphereGeometry(0.026, 12, 10), brassMat, {
      outline: 0.003,
    });
    btn.position.set(bx, 0.60, -0.09);
    g.add(btn);
  }

  // Accoudoirs galbés velours + traverse bois
  for (const side of [-1, 1]) {
    const arm = createSculptMesh(new RoundedBoxGeometry(0.11, 0.24, 0.48, 3, 0.042), velvetDeepMat, {
      outline: 0.006,
    });
    arm.position.set(side * 0.31, 0.39, 0.01);
    g.add(arm);

    const armCap = createSculptMesh(new RoundedBoxGeometry(0.12, 0.045, 0.50, 3, 0.018), woodMat, {
      outline: 0.0045,
    });
    armCap.position.set(side * 0.31, 0.52, 0.01);
    g.add(armCap);
  }

  return g;
}

/** 2. Machine à Pop-Corn Vintage (chariot terracotta/noyer + vitrine remplie de grains 3D + toit chapiteau) */
function buildPopcornMachine3D() {
  const g = new THREE.Group();
  const terraMat = createVillageMaterial({ color: '#D86F54' });
  const velvetMat = createVillageMaterial({ color: '#8A2B36' });
  const creamMat = createVillageMaterial({ color: '#FAF4E6' });
  const brassMat = createVillageMaterial({ color: '#E4B65B', roughness: 0.38, metalness: 0.4 });
  const woodMat = createVillageMaterial({ color: '#6E4429' });
  const puffMatA = createVillageMaterial({ color: '#FEF4D6' });
  const puffMatB = createVillageMaterial({ color: '#F5D47C' });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdff2fa,
    roughness: 0.15,
    metalness: 0.05,
    transparent: true,
    opacity: 0.32,
  });

  // Caisson chariot inférieur
  const cart = createSculptMesh(new RoundedBoxGeometry(0.56, 0.38, 0.44, 3, 0.032), velvetMat, {
    outline: 0.0068,
  });
  cart.position.set(0, 0.28, 0);
  g.add(cart);

  // Panneau crème décoratif en façade
  const panel = createSculptMesh(new RoundedBoxGeometry(0.42, 0.24, 0.04, 2, 0.014), creamMat, {
    outline: 0.004,
  });
  panel.position.set(0, 0.28, 0.215);
  g.add(panel);

  // 2 roues vintage sur les côtés
  for (const side of [-1, 1]) {
    const wheel = createSculptMesh(new THREE.TorusGeometry(0.115, 0.022, 10, 22), brassMat, {
      outline: 0.0045,
    });
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(side * 0.30, 0.14, 0.04);
    g.add(wheel);

    const hub = createSculptMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 12), woodMat, {
      outline: 0.0035,
    });
    hub.rotation.z = Math.PI / 2;
    hub.position.set(side * 0.30, 0.14, 0.04);
    g.add(hub);
  }

  // Poignée de poussée sur le côté droit
  const handle = createSculptMesh(new THREE.CapsuleGeometry(0.018, 0.24, 6, 10), woodMat, {
    outline: 0.004,
  });
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0.34, 0.42, 0);
  g.add(handle);

  // 4 colonnes laiton de la vitrine
  const cols = [
    [-0.22, -0.17],
    [0.22, -0.17],
    [-0.22, 0.17],
    [0.22, 0.17],
  ];
  for (const [cx, cz] of cols) {
    const post = createSculptMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), brassMat, {
      outline: 0.004,
    });
    post.position.set(cx, 0.68, cz);
    g.add(post);
  }

  // Vitrine translucide
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.32), glassMat);
  glass.position.set(0, 0.67, 0);
  g.add(glass);

  // Tas généreux de grains de pop-corn 3D dorés à l'intérieur
  const puffCoords = [
    [-0.12, 0.53, 0.08, 0.055],
    [0.0, 0.54, 0.09, 0.062],
    [0.12, 0.53, 0.07, 0.056],
    [-0.10, 0.53, -0.06, 0.058],
    [0.04, 0.54, -0.07, 0.060],
    [0.13, 0.52, -0.05, 0.052],
    [-0.07, 0.61, 0.03, 0.058],
    [0.06, 0.62, 0.02, 0.060],
    [-0.01, 0.65, -0.02, 0.062],
    [0.10, 0.59, -0.02, 0.050],
    [-0.13, 0.59, -0.01, 0.048],
    [0.0, 0.69, 0.03, 0.052],
  ];
  puffCoords.forEach(([px, py, pz, pr], idx) => {
    const puff = createSculptMesh(
      new THREE.SphereGeometry(pr, 10, 8),
      idx % 2 === 0 ? puffMatA : puffMatB,
      { outline: 0.0038 },
    );
    puff.position.set(px, py, pz);
    g.add(puff);
  });

  // Toit chapiteau terracotta arrondi + boule laiton au sommet
  const roof = createSculptMesh(new RoundedBoxGeometry(0.60, 0.14, 0.48, 4, 0.052), terraMat, {
    outline: 0.0065,
  });
  roof.position.set(0, 0.94, 0);
  g.add(roof);

  const crownBand = createSculptMesh(new RoundedBoxGeometry(0.62, 0.045, 0.50, 2, 0.015), brassMat, {
    outline: 0.004,
  });
  crownBand.position.set(0, 0.87, 0);
  g.add(crownBand);

  const finial = createSculptMesh(new THREE.SphereGeometry(0.055, 14, 12), brassMat, {
    outline: 0.0045,
  });
  finial.position.set(0, 1.04, 0);
  g.add(finial);

  return g;
}

/** 3. Chapeaux & Tenues du Staff (réutilise le VRAI béret bordeaux 3D de `chapeaux.js` sur porte-chapeau en noyer) */
function buildStaffHatStand3D() {
  const g = new THREE.Group();
  const woodMat = createVillageMaterial({ color: '#7D5336' });
  const woodDarkMat = createVillageMaterial({ color: '#5A361A' });
  const brassMat = createVillageMaterial({ color: '#E4B65B', roughness: 0.4, metalness: 0.38 });
  const bowtieMat = createVillageMaterial({ color: '#2B2523' });

  // Pied tourné façon porte-chapeau de loge
  const standPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.165, 0.028),
    new THREE.Vector2(0.12, 0.055),
    new THREE.Vector2(0.042, 0.09),
    new THREE.Vector2(0.032, 0.24),
    new THREE.Vector2(0.046, 0.27),
    new THREE.Vector2(0.034, 0.30),
    new THREE.Vector2(0.095, 0.34),
    new THREE.Vector2(0.105, 0.39),
    new THREE.Vector2(0.0, 0.42),
  ];
  const standGeo = new THREE.LatheGeometry(standPts, 24);
  const stand = createSculptMesh(standGeo, woodMat, { outline: 0.0055 });
  g.add(stand);

  // Anneau laiton + nœud papillon de groom noué sur le pied
  const collar = createSculptMesh(new THREE.TorusGeometry(0.044, 0.011, 8, 18), brassMat, {
    outline: 0.003,
  });
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.26, 0);
  g.add(collar);

  for (const side of [-1, 1]) {
    const wing = createSculptMesh(new THREE.ConeGeometry(0.048, 0.085, 6), bowtieMat, {
      outline: 0.0038,
    });
    wing.rotation.z = side * (Math.PI / 2);
    wing.position.set(side * 0.048, 0.255, 0.045);
    g.add(wing);
  }
  const knot = createSculptMesh(new THREE.SphereGeometry(0.022, 10, 8), woodDarkMat, {
    outline: 0.003,
  });
  knot.position.set(0, 0.255, 0.05);
  g.add(knot);

  // Vrai béret 3D du staff (issu de chapeaux.js) posé sur le socle !
  const beret = buildChapeau('beret');
  if (beret) {
    beret.scale.setScalar(1.38);
    beret.position.set(0, 0.42, 0);
    g.add(beret);
  }

  return g;
}

/** 4. Projecteur Cinéma 35mm Vintage (trépied noyer + boîtier ardoise + 2 bobines laiton + objectif lumineux) */
function buildCinemaProjector3D() {
  const g = new THREE.Group();
  const woodMat = createVillageMaterial({ color: '#6E4429' });
  const bodyMat = createVillageMaterial({ color: '#3F4A5C' });
  const bodyDeepMat = createVillageMaterial({ color: '#2B3440' });
  const brassMat = createVillageMaterial({ color: '#E4B65B', roughness: 0.36, metalness: 0.42 });
  const lensGlowMat = createVillageMaterial({
    color: '#FFF2C2',
    emissive: '#E8A825',
    emissiveIntensity: 0.35,
  });

  // 3 pieds de trépied en noyer
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.3;
    const leg = createSculptMesh(new THREE.CylinderGeometry(0.022, 0.016, 0.42, 10), woodMat, {
      outline: 0.0045,
    });
    leg.position.set(Math.sin(angle) * 0.11, 0.19, Math.cos(angle) * 0.11);
    leg.rotation.z = -Math.sin(angle) * 0.28;
    leg.rotation.x = Math.cos(angle) * 0.28;
    g.add(leg);
  }

  // Plateau du trépied
  const head = createSculptMesh(new THREE.CylinderGeometry(0.09, 0.075, 0.05, 16), brassMat, {
    outline: 0.004,
  });
  head.position.set(0, 0.38, 0);
  g.add(head);

  // Corps du projecteur
  const body = createSculptMesh(new RoundedBoxGeometry(0.42, 0.24, 0.24, 4, 0.045), bodyMat, {
    outline: 0.0065,
  });
  body.position.set(-0.02, 0.52, 0);
  g.add(body);

  // Flasque latérale décorative
  const sidePlate = createSculptMesh(new RoundedBoxGeometry(0.30, 0.16, 0.03, 2, 0.016), bodyDeepMat, {
    outline: 0.0038,
  });
  sidePlate.position.set(-0.02, 0.52, 0.125);
  g.add(sidePlate);

  // Objectif avant + lentille lumineuse
  const barrel = createSculptMesh(new THREE.CylinderGeometry(0.068, 0.052, 0.16, 16), bodyDeepMat, {
    outline: 0.005,
  });
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0.24, 0.53, 0);
  g.add(barrel);

  const lensRing = createSculptMesh(new THREE.TorusGeometry(0.066, 0.012, 8, 18), brassMat, {
    outline: 0.003,
  });
  lensRing.rotation.y = Math.PI / 2;
  lensRing.position.set(0.32, 0.53, 0);
  g.add(lensRing);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.058, 18), lensGlowMat);
  lens.rotation.y = Math.PI / 2;
  lens.position.set(0.322, 0.53, 0);
  g.add(lens);

  // 2 grandes bobines 35mm en laiton posées sur le dessus
  for (const [rx, ry, rr] of [
    [-0.14, 0.77, 0.145],
    [0.10, 0.75, 0.125],
  ]) {
    const reel = createSculptMesh(new THREE.CylinderGeometry(rr, rr, 0.045, 22), brassMat, {
      outline: 0.005,
    });
    reel.rotation.x = Math.PI / 2;
    reel.position.set(rx, ry, 0);
    g.add(reel);

    const core = createSculptMesh(
      new THREE.CylinderGeometry(rr * 0.42, rr * 0.42, 0.054, 16),
      bodyDeepMat,
      { outline: 0.003 },
    );
    core.rotation.x = Math.PI / 2;
    core.position.set(rx, ry, 0);
    g.add(core);
  }

  return g;
}

/**
 * Retourne un data URL PNG d'un modèle 3D de mobilier / garde-robe cinéma dans la DA des villageois.
 */
export function getShopFurniture3DUrl(code) {
  const key = `furniture:${code}`;
  if (assetCache.has(key)) return assetCache.get(key);

  let group = null;
  let view = { azimuth: 0.46, elevation: 0.30, fillFactor: 0.80 };

  if (code === 'chair') {
    group = buildVelvetArmchair3D();
    view = { azimuth: 0.50, elevation: 0.28, fillFactor: 0.82 };
  } else if (code === 'popcorn') {
    group = buildPopcornMachine3D();
    view = { azimuth: 0.44, elevation: 0.26, fillFactor: 0.82 };
  } else if (code === 'hat') {
    group = buildStaffHatStand3D();
    view = { azimuth: 0.38, elevation: 0.26, fillFactor: 0.82 };
  } else if (code === 'projector') {
    group = buildCinemaProjector3D();
    view = { azimuth: 0.48, elevation: 0.28, fillFactor: 0.82 };
  } else {
    return null;
  }

  try {
    const url = renderFramedGroup(group, view);
    if (url) assetCache.set(key, url);
    return url;
  } finally {
    disposeObjectTree(group);
  }
}
