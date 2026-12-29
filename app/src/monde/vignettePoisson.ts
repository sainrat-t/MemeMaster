/** Les poissons du carnet de pêche : la figurine 3D du village, photographiée une fois par session. */
import * as THREE from 'three';
import type { Espece } from '../components/peche/poissons';
import { creerRenduPartage } from '../poc/scene/rendu3d.js';
import { creerEclairageStudio } from '../poc/scene/village/eclairageStudio.js';
import { uniformsCourbure } from './courbure';
import { creerPoisson3d } from './poisson3d';

const L = 270;
const H = 180;
const studio = creerRenduPartage(() => {
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(2);
    renderer.setSize(L, H, false);
    const scene = new THREE.Scene();
    creerEclairageStudio(scene, 0.74);
    return { renderer, scene, camera: new THREE.PerspectiveCamera(20, L / H, 0.1, 40) };
  } catch {
    return null; // Sans WebGL, le nom et la taille suffisent
  }
}, 6000);

const vignettes = new Map<string, Promise<string | null>>();
let file: Promise<unknown> = Promise.resolve();

/** Une seule se fabrique à la fois, entre deux images de l'écran. */
export function vignettePoisson(espece: Espece): Promise<string | null> {
  let v = vignettes.get(espece.id);
  if (!v) {
    v = file.then(async () => {
      await new Promise((f) => requestAnimationFrame(f));
      const s = studio();
      if (!s) return null;
      // Sans ses étoiles : sur une image fixe, elles font des taches
      const p = creerPoisson3d({ ...espece, exceptionnel: false });
      // La courbure du village garde la place du joueur : sans la remettre à plat, le poisson sort du cadre
      const u = uniformsCourbure;
      const avant = [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value];
      try {
        p.nager(1.1, 0);
        p.objet.rotation.y = -0.42;
        s.scene.add(p.objet);
        const boite = new THREE.Box3().setFromObject(p.objet);
        const [c, t] = [boite.getCenter(new THREE.Vector3()), boite.getSize(new THREE.Vector3())];
        const recul = Math.max(t.y / 0.92, t.x / 0.95 / s.camera.aspect) / 2 / Math.tan(Math.PI / 18) + t.z / 2;
        s.camera.position.set(c.x, c.y, c.z + recul);
        s.camera.lookAt(c);
        u.uCourbure.value = u.uCentreZ.value = u.uRayonTrou.value = 0;
        s.renderer.render(s.scene, s.camera);
        return s.renderer.getContext().isContextLost() ? null : s.renderer.domElement.toDataURL('image/webp', 0.9);
      } finally {
        [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value] = avant;
        s.scene.remove(p.objet);
        p.liberer();
      }
    }).catch(() => null).then((url) => {
      // Une photo ratée se retente à la prochaine ouverture
      if (!url) vignettes.delete(espece.id);
      return url;
    });
    file = v;
    vignettes.set(espece.id, v);
  }
  return v;
}
