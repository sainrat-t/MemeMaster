import type * as THREE from 'three';

export type MaterialRenderMode = 'pbr' | 'toon';

export const TOON_GRADIENT_STEPS: readonly number[];
export function getMaterialMode(): MaterialRenderMode;
export function setMaterialMode(mode: MaterialRenderMode): MaterialRenderMode;
export function getToonGradientMap(): THREE.DataTexture;
export function createStandardMaterial(
  params?: THREE.MeshStandardMaterialParameters,
  options?: { mode?: MaterialRenderMode; forcePbr?: boolean },
): THREE.MeshStandardMaterial | THREE.MeshToonMaterial;
export function createPhysicalMaterial(
  params?: THREE.MeshPhysicalMaterialParameters,
  options?: { mode?: MaterialRenderMode; forcePbr?: boolean },
): THREE.MeshPhysicalMaterial | THREE.MeshToonMaterial;
