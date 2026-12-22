import * as THREE from 'three';

/** Libère géométries, matériaux et textures d'une scène. */
export function libererScene(scene: THREE.Scene): void {
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose?.();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      (mat as THREE.MeshBasicMaterial).map?.dispose();
      for (const t of (mat.userData.textures as THREE.Texture[] | undefined) ?? []) t.dispose();
      mat.dispose();
    }
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (o instanceof THREE.DirectionalLight) o.shadow.map?.dispose();
  });
  scene.clear();
}
