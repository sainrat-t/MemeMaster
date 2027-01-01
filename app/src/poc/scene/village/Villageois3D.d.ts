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
  rig: Record<string, THREE.Object3D | null> & { telPose?: { u: number; assis: boolean } | null; peche?: { arme?: number; tend?: number; tire?: number; montre?: number } | null; tampon?: { leve?: number; frappe?: number } | null; casque?: { leve?: number; pose?: number } | null; cabine?: { cote?: 1 | -1; leve?: number; frappe?: number; temps?: number; sens?: number; joie?: number; peine?: number } | null };
  espece: string;
  getState(): VillageoisState;
  setExpression(expr: string): void;
  setTenue(tenue: string): void;
  setChapeau(chapeau: string | null): void;
  setFourrure(index: number): void;
  setObjet(objet: string | null): void;
  play(animName: string): void;
  /** `vitesse` (unités/s) : trottine par-dessus l'animation en cours. `virage` (rad/s) : penche dans la courbe. */
  update(dt: number, allure?: { vitesse?: number; virage?: number }): void;
  /** Pattes posées en marchant, depuis le début : augmente d'un à chaque pas. */
  readonly pas: number;
  getTriangleCount(): number;
  dispose(): void;
}

export function createVillageois(options?: VillageoisOptions): VillageoisInstance;
export function countTriangles(object3D: THREE.Object3D): number;
