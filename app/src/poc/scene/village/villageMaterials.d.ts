import type * as THREE from 'three';

export type VillageRenderStyle = 'vinyle' | 'toon';

export const OUTLINE_COLOR: string;
export function getVillageRenderStyle(): VillageRenderStyle;
export function setVillageRenderStyle(style: VillageRenderStyle): VillageRenderStyle;
export function getOutlinesEnabled(): boolean;
export function setOutlinesEnabled(enabled: boolean): boolean;
export function createVillageMaterial(params?: Record<string, unknown>): THREE.Material;
export function createOutlineMaterial(thickness?: number, colorHex?: string): THREE.ShaderMaterial;
export function createSculptMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  options?: { outline?: number; outlineColor?: string; castShadow?: boolean; receiveShadow?: boolean },
): THREE.Mesh;
export function renforcerContour(objet: THREE.Object3D, options?: { epaisseur?: number; couleur?: string }): void;
