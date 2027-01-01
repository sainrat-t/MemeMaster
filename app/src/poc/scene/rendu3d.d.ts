import type * as THREE from 'three';

export function libererRendu(renderer: THREE.WebGLRenderer): void;
export function creerRenduPartage<T extends { renderer: THREE.WebGLRenderer }>(creer: () => T | null, repos?: number): () => T | null;
