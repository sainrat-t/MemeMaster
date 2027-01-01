/**
 * Le casque de cabine : celui d'Émile, et le même qu'il donne au joueur. `mettreCasque` l'ajuste à n'importe quel villageois,
 * au village comme dans « En cabine ! » ; le chapeau disparaît le temps de la séance.
 */
import * as THREE from 'three';
import { anneau, fondre, forme, fut, tour } from './fonte.js';

const PI = Math.PI;
const BORDEAUX = '#A23645';
const BORDEAUX_FONCE = '#6E1E2A';
const CREME = '#FAF5E8';
const METAL = '#A4AEBC';
const CUIR_FONCE = '#352219';

const tube = (pts, r, n) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 10, false);

/**
 * Repère de la tête : `x` et `y` des écouteurs, `z` de l'arceau, `haut` son sommet. L'arceau passe devant les oreilles.
 * Les mesures par défaut sont celles d'Émile.
 */
export function creerCasque({ x = 0.258, y = 0.19, z = 0.058, haut = 0.486, contour = 0.0056 } = {}) {
  const l = x / 0.258;
  // L'arceau garde sa courbe : seules sa largeur et sa hauteur suivent la tête
  const p2 = (px, u) => [px * l, y + 0.045 + (haut - y - 0.045) * u, z];
  const demi = [[0.268, 0], [0.252, 0.358], [0.2, 0.689], [0.108, 0.92]];
  const arc = [...demi.map(([px, u]) => p2(-px, u)), p2(0, 1), ...demi.map(([px, u]) => p2(px, u)).reverse()];
  const haute = [[-0.172, 0.785], [-0.092, 0.948], [0, 1.008], [0.092, 0.948], [0.172, 0.785]].map(([px, u]) => p2(px, u));
  return fondre([
    forme(tube(arc, 0.0125, 48), METAL),
    forme(tube(haute, 0.027, 30), BORDEAUX),
    ...[-1, 1].flatMap((s) => {
      const r = [0, 0, (s * PI) / 2];
      const p = (d) => [s * (x + d), y, z - 0.012];
      return [
        // Coussinet, coque, pastille crème
        forme(anneau(0.05, 0.026, 12, 28), CUIR_FONCE, p(0), [0, PI / 2, 0]),
        forme(tour([[0, 0], [0.066, 0], [0.074, 0.01], [0.072, 0.032], [0.05, 0.046], [0, 0.049]], 28, 3), BORDEAUX, p(0.012), [0, 0, -r[2]]),
        forme(fut(0.034, 0.038, 0.008, 24), CREME, p(0.062), r),
        forme(fut(0.013, 0.013, 0.012, 16), BORDEAUX_FONCE, p(0.064), r),
      ];
    }),
  ], { contour });
}

/** Ce qui change d'une tête à l'autre : oreilles tombantes, laine, cornes, houppe. */
const TAILLES = {
  lapin: { x: 0.252 },
  chat: { x: 0.266 },
  chien: { x: 0.286, z: 0.05 },
  mouton: { x: 0.31, haut: 0.56 },
};

/** Pose le casque sur sa tête et cache son chapeau. Rend le casque et de quoi l'enlever. */
export function mettreCasque(v) {
  const { tete, chapeauPivot } = v.rig;
  const casque = creerCasque(TAILLES[v.espece]);
  tete.add(casque);
  const chapeaux = chapeauPivot.children.filter((c) => c.visible);
  for (const c of chapeaux) c.visible = false;
  // Sous un chapeau, le mouton n'a plus ses bouclettes du dessus
  const laine = tete.getObjectByName('laine_sommet');
  const rase = laine && !laine.visible;
  if (rase) laine.visible = true;
  return {
    casque,
    retirer() {
      casque.removeFromParent();
      liberer(casque);
      for (const c of chapeaux) c.visible = true;
      if (rase) laine.visible = false;
    },
  };
}

export function liberer(objet) {
  objet.traverse((q) => {
    q.geometry?.dispose();
    for (const m of [q.material].flat()) m?.dispose();
  });
}
