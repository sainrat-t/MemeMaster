/**
 * Boby, le directeur du cinéma : tout ce que les autres villageois n'ont pas.
 * Référence du 22/12 : tête large à touffes, oreilles crème, képi à visière, veste croisée bordeaux
 * à revers gansés d'or, pantalon sombre, pattes brunes. Mesures du modèle, dans le repère de chaque pivot.
 */
import * as THREE from 'three';
import { anneau, boule, fondre, forme, tour } from './fonte.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

const VESTE = '#872430';
const VESTE_OMBRE = '#6A1822';
const REVERS = '#982C39';
const OR = '#E9B64A';
const NOIR = '#2B2326';
const PANTALON = '#352A2C';
const PROFONDEUR = 0.85;

const cloche = (y, c, l) => Math.exp(-(((y - c) / l) ** 2));

/** Élargit les joues et le haut du crâne ; le masque du visage passe par la même déformation. */
export function sculpterTete(geo) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) * (1 + 0.085 * cloche(y, 0.125, 0.085) + 0.13 * cloche(y, 0.345, 0.1)));
  }
  return geo;
}

/** Oreille arrondie : fourrure crème, creux brun posé devant. */
export function creerOreille(fur, { rayon: r, hauteur: h }) {
  const profil = (k) => tour([[0, 0], [r * 0.9 * k, h * 0.06 * k], [r * k, h * 0.3 * k], [r * 0.84 * k, h * 0.6 * k], [r * 0.56 * k, h * 0.85 * k], [r * 0.26 * k, h * 0.97 * k], [0, h * k]], 40, 5);
  const m = fondre([
    forme(profil(1), fur.clair, [0, 0, 0], [0, 0, 0], [1, 1, 0.46]),
    forme(profil(0.68), '#4A2C22', [0, h * 0.1, r * 0.26], [-0.04, 0, 0], [1, 1, 0.4]),
    forme(profil(0.4), '#6B4534', [0, h * 0.13, r * 0.43], [-0.04, 0, 0], [1, 1, 0.3]),
  ], { contour: 0.0058 });
  m.position.y = -0.03;
  return m;
}

/** Touffes de joues : trois mèches couchées vers l'arrière, pointues de face comme de profil. */
export function creerTouffes(fur) {
  const l = [];
  for (const [ton, y, r, long, a, x] of [
    [fur.principal, 0.174, 0.04, 0.128, -1.54, 0.186],
    [fur.principal, 0.126, 0.046, 0.142, -1.76, 0.18],
    [fur.principal, 0.078, 0.044, 0.13, -2.04, 0.156],
  ]) {
    for (const s of [-1, 1]) {
      l.push(forme(
        tour([[0, 0], [r, 0.01], [r * 0.95, long * 0.4], [r * 0.52, long * 0.8], [0, long]], 14, 3),
        ton, [s * x, y, 0.045], [0, s * 0.62, s * a], [1, 1, 0.8],
      ));
    }
  }
  return fondre(l, { contour: 0.005 });
}

/** Képi droit : bandeau sombre, visière courte, galon doré. */
export function creerKepi() {
  const g = new THREE.Group();
  g.name = 'kepi_directeur';
  g.add(fondre([
    forme(tour([[0, 0], [0.094, 0], [0.097, 0.012], [0.099, 0.06], [0.104, 0.104], [0.101, 0.118], [0.088, 0.125], [0, 0.128]], 34, 3), VESTE),
    forme(tour([[0.09, -0.004], [0.0995, -0.002], [0.1005, 0.022], [0.09, 0.024]], 34, 2), NOIR),
    forme(anneau(0.1005, 0.0062, 8, 34), OR, [0, 0.032, 0], [Math.PI / 2, 0, 0]),
    forme(boule(0.082, 26, 12), NOIR, [0, 0.012, 0.062], [0.2, 0, 0], [1.04, 0.13, 1]),
  ], { contour: 0.0052 }));
  return g;
}

/** Nœud papillon : deux ailes pincées et un nœud. */
function creerNoeud() {
  const aile = () => tour([[0, 0], [0.007, 0.002], [0.012, 0.016], [0.023, 0.036], [0.021, 0.044], [0, 0.046]], 16, 3);
  return fondre([
    forme(aile(), NOIR, [0.004, 0, 0], [0, 0, -Math.PI / 2 + 0.1], [1, 1, 0.55]),
    forme(aile(), NOIR, [-0.004, 0, 0], [0, 0, Math.PI / 2 - 0.1], [1, 1, 0.55]),
    forme(boule(0.0125, 12, 8), '#3B3236', [0, 0, 0.004], [0, 0, 0], [0.95, 1.1, 0.8]),
  ], { contour: 0.0038 });
}

const L = 2048;
const H = 512;
let tissu = null;

/** Drap de la veste : l'avant est au milieu de l'image, le bas de la veste en bas. */
function drapVeste() {
  if (tissu) return tissu;
  const cv = document.createElement('canvas');
  cv.width = L;
  cv.height = H;
  const c = cv.getContext('2d');
  const fond = c.createLinearGradient(0, 0, 0, H);
  fond.addColorStop(0, VESTE);
  fond.addColorStop(0.6, VESTE);
  fond.addColorStop(1, VESTE_OMBRE);
  c.fillStyle = fond;
  c.fillRect(0, 0, L, H);
  c.lineJoin = c.lineCap = 'round';
  const trace = (pts, ferme) => {
    c.beginPath();
    pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](L / 2 + x, y));
    if (ferme) c.closePath();
  };
  // Croisure : le pan de droite passe sur l'autre
  c.strokeStyle = '#5E131B';
  c.lineWidth = 7;
  trace([[4, 236], [-14, 340], [-6, H]]);
  c.stroke();
  // Chemise
  c.fillStyle = '#FFF6E2';
  trace([[-128, -4], [128, -4], [4, 236]], true);
  c.fill();
  c.strokeStyle = 'rgba(120,80,50,.28)';
  c.lineWidth = 5;
  trace([[0, 60], [2, 226]]);
  c.stroke();
  // Revers à cran, gansés d'or
  for (const s of [-1, 1]) {
    c.fillStyle = REVERS;
    trace([[s * 112, -4], [s * 214, -4], [s * 236, 74], [s * 178, 92], [s * 206, 132], [4, 244]], true);
    c.fill();
    c.strokeStyle = '#5E131B';
    c.lineWidth = 15;
    trace([[s * 214, -4], [s * 236, 74], [s * 178, 92], [s * 206, 132], [4, 244]]);
    c.stroke();
    c.strokeStyle = OR;
    c.lineWidth = 9;
    c.stroke();
    // Poche à rabat
    c.fillStyle = VESTE_OMBRE;
    c.strokeStyle = '#5E131B';
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect(L / 2 + s * 300 - 74, 338, 148, 40, 12);
    c.fill();
    c.stroke();
  }
  tissu = new THREE.CanvasTexture(cv);
  tissu.colorSpace = THREE.SRGBColorSpace;
  tissu.anisotropy = 8;
  return tissu;
}

let plaque = null;
function texturePlaque() {
  if (plaque) return plaque;
  const cv = document.createElement('canvas');
  cv.width = 320;
  cv.height = 112;
  const c = cv.getContext('2d');
  c.fillStyle = '#F2C767';
  c.fillRect(0, 0, 320, 112);
  c.strokeStyle = '#8A5A1E';
  c.lineWidth = 9;
  c.strokeRect(5, 5, 310, 102);
  c.fillStyle = '#3E2413';
  c.font = '700 60px Fredoka, Nunito, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('Directeur', 160, 60, 282);
  plaque = new THREE.CanvasTexture(cv);
  plaque.colorSpace = THREE.SRGBColorSpace;
  plaque.anisotropy = 8;
  return plaque;
}

/** Profil de la veste [rayon, hauteur], du bas évasé aux épaules (avant échelle du corps). */
const PROFIL = [[0.15, 0.05], [0.184, 0.044], [0.186, 0.058], [0.181, 0.11], [0.171, 0.165], [0.157, 0.215], [0.141, 0.255], [0.12, 0.286], [0.09, 0.306], [0, 0.314]];

function rayonVeste(y) {
  for (let i = 2; i < PROFIL.length - 1; i++) {
    const [r0, y0] = PROFIL[i];
    const [r1, y1] = PROFIL[i + 1];
    if (y <= y1) return r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0));
  }
  return 0;
}

function creerManche(sx, sy) {
  const m = fondre([
    forme(tour([[0.03, -0.128], [0.053, -0.134], [0.057, -0.12], [0.053, -0.062], [0.049, -0.014], [0.032, 0.014], [0, 0.02]], 20, 3), VESTE),
    forme(anneau(0.0555, 0.0046, 8, 22), OR, [0, -0.102, 0], [Math.PI / 2, 0, 0]),
  ], { contour: 0.005 });
  m.scale.set(sx, sy, sx);
  return m;
}

/** Tenue du directeur, au format de `buildTenuePieces`. */
export function creerTenueDirecteur(bodyScale) {
  const sy = bodyScale?.y ?? 1;
  const sx = bodyScale?.xz ?? 1;
  const g = new THREE.Group();
  g.name = 'tenue_groom';

  // Haut du pantalon, visible dans l'échancrure de la veste
  const bassin = fondre([forme(tour([[0, 0], [0.12, 0.002], [0.158, 0.022], [0.168, 0.07], [0.15, 0.13], [0, 0.14]], 30, 3), PANTALON, [0, 0, 0], [0, 0, 0], [sx, sy, sx * PROFONDEUR])], { contour: 0.005 });
  g.add(bassin);

  const veste = tour(PROFIL, 48, 5);
  const p = veste.attributes.position;
  const uv = veste.attributes.uv;
  const [bas, haut] = [0.044, 0.314];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    uv.setY(i, (y - bas) / (haut - bas));
    // Échancrure en V renversé, devant
    const v = z > 0 ? Math.max(0, 1 - Math.abs(x) / 0.075) : 0;
    p.setXYZ(i, x * sx, (y + v * 0.036 * Math.max(0, 1 - (y - bas) / 0.07)) * sy, z * sx * PROFONDEUR);
  }
  veste.computeVertexNormals();
  g.add(createSculptMesh(veste, createVillageMaterial({ map: drapVeste() }), { outline: 0.0066 }));

  // Un point de la veste, à l'angle a du plein face
  const sur = (a, y, d = 0) => {
    const r = rayonVeste(y) * sx + d;
    return [Math.sin(a) * r, y * sy, Math.cos(a) * r * PROFONDEUR];
  };
  const boutons = [];
  for (const y of [0.158, 0.106]) {
    for (const s of [-1, 1]) boutons.push(forme(boule(0.0125, 14, 10), OR, sur(s * 0.27, y, 0.001), [0, s * 0.27, 0], [1, 1, 0.5]));
  }
  g.add(fondre(boutons, { contour: 0.0028 }));

  const noeud = creerNoeud();
  noeud.position.set(0, 0.268 * sy, 0.128 * sx);
  noeud.rotation.x = -0.12;
  g.add(noeud);

  const or = createVillageMaterial({ color: OR, roughness: 0.55 });
  const badge = createSculptMesh(new THREE.BoxGeometry(0.07, 0.0245, 0.007), or, { outline: 0.0026 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.069, 0.0236), createVillageMaterial({ map: texturePlaque(), roughness: 0.6 }));
  face.position.z = 0.0042;
  badge.add(face);
  badge.position.set(...sur(0.72, 0.2, 0.004));
  badge.rotation.set(-0.2, 0.68, 0.06);
  g.add(badge);

  const manche = Math.max(0.68, sy * 1.12);
  return { torsoGroup: g, sleeveL: creerManche(sx, manche), sleeveR: creerManche(sx, manche), calot: creerKepi() };
}

/** Il s'est adossé à un mur fraîchement peint : la tache épouse le dos de la veste. Dans le repère de la veste. */
export function creerPeintureDos(bodyScale, ton) {
  const sy = bodyScale?.y ?? 1;
  const sx = bodyScale?.xz ?? 1;
  const pos = [];
  const idx = [];
  // Centre (angle depuis le milieu du dos, hauteur), demi-largeurs : une grande tache et ses éclaboussures
  for (const [a0, y0, la, ly] of [[-0.12, 0.185, 0.78, 0.082], [0.86, 0.13, 0.2, 0.03], [0.62, 0.262, 0.16, 0.02], [-1.06, 0.118, 0.13, 0.024]]) {
    const N = 40;
    const R = 7;
    const base = pos.length / 3;
    for (let r = 0; r <= R; r++)
      for (let i = 0; i < N; i++) {
        const t = (i / N) * Math.PI * 2;
        const bord = 1 + 0.13 * Math.sin(t * 3 + a0 * 9) + 0.08 * Math.sin(t * 7 + y0 * 40);
        const k = (r / R) * bord;
        const a = Math.PI + a0 + Math.cos(t) * la * k;
        const y = Math.min(0.285, Math.max(0.062, y0 + Math.sin(t) * ly * k));
        const d = rayonVeste(y) * sx + 0.0045 - 0.003 * (r / R) ** 4;
        pos.push(Math.sin(a) * d, y * sy, Math.cos(a) * d * PROFONDEUR);
        if (r < R) {
          const [p, q] = [base + r * N + i, base + r * N + ((i + 1) % N)];
          idx.push(p, p + N, q, q, p + N, q + N);
        }
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = createVillageMaterial({ color: ton, roughness: 0.45 });
  m.side = THREE.DoubleSide;
  return new THREE.Mesh(g, m);
}

/** Bas du directeur, pour `buildBas`. */
export const PANTALON_DIRECTEUR = { c: PANTALON, l: 0.9, revers: '#282022', large: 1.1 };
