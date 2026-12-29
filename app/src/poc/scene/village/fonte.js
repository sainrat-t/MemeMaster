/**
 * Fond plusieurs formes colorées en un seul mesh (couleurs aux sommets) : une pièce de vestiaire
 * coûte un dessin et un contour, quel que soit son nombre de détails.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const C = new THREE.Color();

/**
 * Une forme : géométrie, couleur, position, rotation (rad), échelle (nombre ou triplet).
 * @param {THREE.BufferGeometry} g
 * @param {string} c
 * @param {number[]} [p]
 * @param {number[]} [r]
 * @param {number | number[]} [s]
 */
export const forme = (g, c, p = [0, 0, 0], r = [0, 0, 0], s = 1) => ({ g, c, p, r, s });

export function fondre(formes, { contour = 0.0042, ombre = true } = {}) {
  const geos = formes.map(({ g, c, p, r, s }) => {
    const geo = g.index ? g.toNonIndexed() : g.clone();
    S.set(...(Array.isArray(s) ? s : [s, s, s]));
    geo.applyMatrix4(M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), S));
    const n = geo.attributes.position.count;
    const col = new Float32Array(n * 3);
    C.set(c);
    for (let i = 0; i < n; i++) C.toArray(col, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  });
  const geo = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  formes.forEach((f) => f.g.dispose());
  return createSculptMesh(geo, createVillageMaterial({ vertexColors: true }), { outline: contour, castShadow: ombre });
}

/** Profil tourné et lissé, du bas vers le haut : [[rayon, hauteur], …]. */
export function tour(pts, seg = 28, pas = 4) {
  const c = new THREE.CatmullRomCurve3(pts.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  const n = (pts.length - 1) * pas;
  const l = [];
  for (let i = 0; i <= n; i++) {
    const v = c.getPoint(i / n);
    l.push(new THREE.Vector2(Math.max(0, v.x), v.y));
  }
  return new THREE.LatheGeometry(l, seg, -Math.PI, Math.PI * 2);
}

export const boule = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export const anneau = (r, t, a = 8, b = 28) => new THREE.TorusGeometry(r, t, a, b);
export const tige = (r, l, a = 4, b = 10) => new THREE.CapsuleGeometry(r, l, a, b);
export const fut = (r1, r2, h, a = 18) => new THREE.CylinderGeometry(r1, r2, h, a);
export { mergeGeometries };
