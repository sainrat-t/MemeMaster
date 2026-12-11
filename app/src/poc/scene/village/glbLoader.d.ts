import type * as THREE from 'three';

export interface NormalizedGlbHandle {
  group: THREE.Group;
  name: string;
  triangles: number;
  hasAnimations: boolean;
  update(dt: number): void;
  setHeightScale(factor: number): void;
  dispose(): void;
}

export function loadNormalizedGlb(
  url: string,
  options?: { name?: string; targetHeight?: number; applyOutline?: boolean },
): Promise<NormalizedGlbHandle>;
