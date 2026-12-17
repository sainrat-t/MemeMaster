import type * as THREE from 'three';

export interface VillageoisOptions {
  espece?: string;
  fourrure?: number;
  tenue?: string;
  chapeau?: string | null;
  expression?: string;
  objet?: string | null;
}

export interface VillageoisState {
  espece: string;
  fourrure: number;
  tenue: string;
  chapeau: string | null;
  expression: string;
  animation: string;
  objet: string | null;
}

export interface VillageoisInstance {
  group: THREE.Group;
  rig: Record<string, THREE.Object3D | null>;
  espece: string;
  getState(): VillageoisState;
  setExpression(expr: string): void;
  setTenue(tenue: string): void;
  setChapeau(chapeau: string | null): void;
  setFourrure(index: number): void;
  setObjet(objet: string | null): void;
  play(animName: string): void;
  update(dt: number): void;
  getTriangleCount(): number;
  dispose(): void;
}

export function createVillageois(options?: VillageoisOptions): VillageoisInstance;
export function countTriangles(object3D: THREE.Object3D): number;
