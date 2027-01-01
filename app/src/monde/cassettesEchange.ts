/** Cassettes des échanges : le même éclairage sur le comptoir d'Erickson et dans les vignettes du Rayon. */
import * as THREE from 'three';
import { userCardToPocTape } from '../api/cardMapper';
import type { UserCard } from '../api/types';
import { Cassette3D } from '../poc/scene/Cassette3D.js';
import { ensureCanvasFontsLoaded, prechargerAffiche } from '../poc/scene/CassetteTextures.js';
import { creerRenduPartage } from '../poc/scene/rendu3d.js';

export interface Cassette {
  root: THREE.Object3D;
  update(dt: number, t: number, inclineX?: number, inclineY?: number): void;
  dispose(): void;
}

export function eclairerCassettes(scene: THREE.Scene, rendu: THREE.WebGLRenderer): void {
  scene.add(new THREE.HemisphereLight(0xfffdf6, 0xd4b28a, 1.08));
  for (const [ton, force, x, y, z] of [
    [0xfff8ea, 1.42, 3.2, 8.2, 6.4],
    [0x9bc4ff, 1.0, -5.5, 2.8, 5.8],
    [0xffdfad, 0.62, 5.5, -2.5, 3.5],
  ]) {
    const l = new THREE.DirectionalLight(ton, force);
    l.position.set(x, y, z);
    scene.add(l);
  }
  // Reflets du boîtier : trois panneaux lumineux autour de la cassette
  const pmrem = new THREE.PMREMGenerator(rendu);
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x3a3a4a);
  const panneaux: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  for (const [l, h, ton, x, y, z] of [
    [14, 5, 0xdce6f7, 0, 10, 2],
    [4, 11, 0x8bb6ff, -10, 2.5, 4],
    [5, 10, 0xf2d4a6, 10, 2, 4],
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ color: ton, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
    panneaux.push(m);
  }
  scene.environment = pmrem.fromScene(env, 0.04).texture;
  for (const m of panneaux) {
    m.geometry.dispose();
    m.material.dispose();
  }
  pmrem.dispose();
}

/** Attend les polices et l'affiche : la jaquette est complète dès la première image. */
export async function fabriquerCassette(carte: UserCard): Promise<Cassette> {
  await Promise.all([ensureCanvasFontsLoaded(), prechargerAffiche(carte.short.poster_path)]);
  const c = new Cassette3D(userCardToPocTape(carte), { shelfMode: true }) as unknown as Cassette;
  c.update(0.05, 0, 0, 0.1);
  return c;
}

const L = 276;
const H = 392;
const studio = creerRenduPartage(() => {
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(L, H, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    eclairerCassettes(scene, renderer);
    const camera = new THREE.PerspectiveCamera(20, L / H, 0.1, 60);
    camera.position.set(0, 0.5, 11.4);
    camera.lookAt(0, 0, 0);
    return { renderer, scene, camera, modeles: new Map<string, Cassette>() };
  } catch {
    return null; // Sans WebGL, l'affiche du film suffit
  }
}, 12000);

const vignettes = new Map<string, Promise<string | null>>();
let file: Promise<unknown> = Promise.resolve();

/** Image de la cassette, de trois quarts. Une seule se fabrique à la fois, entre deux images de l'écran. `echelle` : 2 pour une grande cassette. */
export function vignetteCassette(carte: UserCard, echelle = 1): Promise<string | null> {
  const cle = `${carte.id}-${carte.current_rarity}-${echelle}`;
  let v = vignettes.get(cle);
  if (!v) {
    v = file.then(async () => {
      const cassette = await fabriquerCassette(carte);
      await new Promise((f) => requestAnimationFrame(f));
      const s = studio();
      if (!s) {
        cassette.dispose();
        return null;
      }
      cassette.root.rotation.y = 0.35;
      // Les programmes graphiques se compilent en arrière-plan : sans cela, chaque photo fige l'écran plus d'une demi-seconde
      await s.renderer.compileAsync(cassette.root, s.camera, s.scene);
      if (studio() !== s) {
        cassette.dispose();
        return null;
      }
      s.scene.add(cassette.root);
      s.renderer.setPixelRatio(echelle);
      s.renderer.render(s.scene, s.camera);
      const url = s.renderer.domElement.toDataURL('image/webp', 0.88);
      s.scene.remove(cassette.root);
      // Une cassette par boîtier reste en mémoire : tant qu'elle vit, ses programmes servent aux suivantes
      s.modeles.get(carte.holo_variant)?.dispose();
      s.modeles.set(carte.holo_variant, cassette);
      return url;
    }).catch(() => null);
    file = v;
    vignettes.set(cle, v);
  }
  return v;
}
