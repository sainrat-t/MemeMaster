/**
 * Générateur offscreen léger de portraits PNG (cache mémoire) à partir de `Villageois3D.js`.
 *
 * Utilise un unique WebGLRenderer offscreen partagé (192×192) pour éviter toute multiplication
 * de contextes WebGL sur mobile, avec mise en cache instantanée par clé :
 *  - Portraits de Boby (expressions : accueil, fier, calcul, surpris…) pour `Replique.tsx`
 *  - Portraits tête de villageois joueur (7 espèces gratuites + fourrure + tenue + chapeau) pour `Avatar.tsx`
 */

import * as THREE from 'three';
import { CHAPEAUX, TENUES } from './vestiaire.js';
import { createVillageois } from './Villageois3D.js';
import { getEspeceSpec, isEspeceLancement } from './especes.js';
import { creerRenduPartage } from '../rendu3d.js';

const PORTRAIT_SIZE = 192;
const portraitCache = new Map();

let webglBroken = false;

const BOBY_EXPRESSION_MAP = {
  accueil: 'joyeux',
  fier: 'fier',
  calcul: 'calcul',
  surpris: 'surpris',
  emerveille: 'emerveille',
  fatigue: 'fatigue',
  neutre: 'neutre',
  joyeux: 'joyeux',
};

const ensureSharedStage = creerRenduPartage(() => {
  if (webglBroken || typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = PORTRAIT_SIZE;
    canvas.height = PORTRAIT_SIZE;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(PORTRAIT_SIZE, PORTRAIT_SIZE, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();

    const hemi = new THREE.HemisphereLight(0xfffef8, 0xc9b89e, 1.48);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff8eb, 1.32);
    key.position.set(-2.2, 3.8, 3.6);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xffeede, 0.56);
    fill.position.set(2.4, 1.8, 2.5);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xfffdf5, 0.42);
    rim.position.set(0.3, 2.8, -2.8);
    scene.add(rim);

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);

    return { renderer, scene, camera };
  } catch {
    webglBroken = true;
    return null;
  }
});

function renderPortraitDataUrl(config, { isBoby = false, casquette = false } = {}) {
  const stage = ensureSharedStage();
  if (!stage) return null;

  const { renderer, scene, camera } = stage;
  let villager = null;
  try {
    villager = createVillageois(config);
    scene.add(villager.group);

    const spec = getEspeceSpec(config.espece);
    const bodyScaleY = spec.corpsEchelle?.y ?? 1.0;
    const headBaseY = 0.55 * bodyScaleY;
    const headCenterY = headBaseY + 0.22;
    const isRabbit = config.espece === 'lapin';
    const hasHat = Boolean(config.chapeau) || isBoby || casquette;

    // Cornes et toison : le cadre recule
    const isSheep = config.espece === 'mouton';
    const targetY = headCenterY + (isRabbit ? 0.065 : hasHat ? (isSheep ? 0.065 : 0.03) : 0.01);
    const camZ = isSheep ? (hasHat ? 1.86 : 1.7) : isRabbit ? 1.56 : isBoby ? 1.38 : 1.42;
    const camX = isBoby ? 0.18 : 0.16;
    const camY = targetY + 0.08;

    villager.group.rotation.y = isBoby ? -0.12 : -0.08;
    camera.position.set(camX, camY, camZ);
    camera.lookAt(0, targetY, 0);

    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  } catch {
    return null;
  } finally {
    if (villager) {
      scene.remove(villager.group);
      villager.dispose();
    }
  }
}

/** Lazare, le capitaine : son portrait d'expéditeur au Courrier. */
export function getLazarePortraitUrl() {
  if (portraitCache.has('lazare')) return portraitCache.get('lazare');
  const url = renderPortraitDataUrl({ espece: 'jaguar', fourrure: 0, tenue: 'capitaine', chapeau: null, expression: 'neutre', objet: null }, { casquette: true });
  if (url) portraitCache.set('lazare', url);
  return url;
}

/**
 * Retourne un data URL PNG du portrait 3D de Boby (groom panda roux) pour l'expression demandée.
 */
export function getBobyPortraitUrl(expression = 'accueil') {
  const normalized = BOBY_EXPRESSION_MAP[expression] || 'joyeux';
  const key = `boby:${normalized}`;
  if (portraitCache.has(key)) return portraitCache.get(key);

  const url = renderPortraitDataUrl(
    {
      espece: 'boby',
      fourrure: 0,
      tenue: 'groom',
      chapeau: null,
      expression: normalized,
      objet: null,
    },
    { isBoby: true },
  );
  if (url) portraitCache.set(key, url);
  return url;
}

/**
 * Retourne un data URL PNG du portrait 3D de la tête du villageois d'un joueur.
 * Bloque strictement toute espèce hors des 7 espèces gratuites et la tenue de groom.
 */
export function getVillagerPortraitUrl(avatar) {
  if (!avatar || typeof avatar !== 'object') return null;
  const espece = typeof avatar.espece === 'string' ? avatar.espece : '';
  if (!isEspeceLancement(espece)) return null;

  const spec = getEspeceSpec(espece);
  const maxFur = Math.max(0, (spec.fourrures?.length || 1) - 1);
  const fourrure =
    typeof avatar.fourrure === 'number' && Number.isFinite(avatar.fourrure)
      ? Math.max(0, Math.min(maxFur, Math.round(avatar.fourrure)))
      : 0;

  const allowedTenues = new Set(TENUES);
  const tenue =
    typeof avatar.tenue === 'string' && allowedTenues.has(avatar.tenue)
      ? avatar.tenue
      : 'ouvreur';

  const allowedHats = new Set(CHAPEAUX);
  const chapeau =
    typeof avatar.chapeau === 'string' && allowedHats.has(avatar.chapeau)
      ? avatar.chapeau
      : null;

  const key = `player:${espece}:${fourrure}:${tenue}:${chapeau || 'none'}`;
  if (portraitCache.has(key)) return portraitCache.get(key);

  const url = renderPortraitDataUrl(
    {
      espece,
      fourrure,
      tenue,
      chapeau,
      expression: 'joyeux',
      objet: null,
    },
    { isBoby: false },
  );
  if (url) portraitCache.set(key, url);
  return url;
}
