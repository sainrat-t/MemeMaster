/**
 * Le mouton : toison en bouclettes, cornes enroulées et sabots fendus.
 * Chaque morceau de toison est un seul mesh. Il se pose autour des tenues, jamais à leur place :
 * jupon de laine sous l'ourlet (il remplace tous les pantalons), épaules quand les bras sont nus, corps entier sans tenue.
 */
import * as THREE from 'three';
import { mergeGeometries } from './fonte.js';
import { createSculptMesh, createVillageMaterial, OUTLINE_COLOR } from './villageMaterials.js';

const PI = Math.PI;
const HAUT = new THREE.Vector3(0, 1, 0);

/** Rayon du crâne selon la hauteur, repère de la tête (le crâne est aplati à 0,91 en profondeur). */
const CRANE = [[0, 0.1], [0.038, 0.184], [0.07, 0.222], [0.112, 0.244], [0.156, 0.25], [0.204, 0.245], [0.254, 0.232], [0.304, 0.212], [0.352, 0.184], [0.394, 0.146], [0.426, 0.098], [0.45, 0]];
/** Rayon du buste, repère du torse (aplati à 0,85). */
const BUSTE = [[-0.1, 0.13], [0.0, 0.135], [0.024, 0.148], [0.062, 0.162], [0.108, 0.163], [0.158, 0.155], [0.208, 0.142], [0.25, 0.128], [0.278, 0.118], [0.31, 0.078]];

function rayon(profil, y) {
  const i = Math.max(1, profil.findIndex(([h]) => h >= y));
  const [a, ra] = profil[i - 1];
  const [b, rb] = profil[i] ?? profil[profil.length - 1];
  return ra + (rb - ra) * Math.min(1, Math.max(0, (y - a) / (b - a)));
}

/** Petit hasard stable : deux moutons ont la même toison. */
const hasard = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Un rang de bouclettes autour d'un axe vertical. `vide` : demi-angle laissé libre devant (+Z), pour le visage.
 * `serre` : part du diamètre entre deux bouclettes.
 */
function rang({ y, r, R, prof = 1, vide = 0, serre = 0.7, decale = 0, monte = 0, x = 0, z = 0 }) {
  const arc = PI * 2 - vide * 2;
  const n = Math.max(3, Math.round((arc * (R + r * 0.3)) / (r * 2 * serre)));
  return Array.from({ length: vide ? n + 1 : n }, (_, i) => {
    const a = vide + ((i + (vide ? 0 : decale)) / n) * arc;
    const h = hasard(i * 3.1 + y * 91);
    const t = r * (0.86 + h * 0.34);
    return { p: [x + Math.sin(a) * R, y + (hasard(i + y * 37) - 0.5) * r * 0.55, z + Math.cos(a) * R * prof], d: [Math.sin(a), monte, Math.cos(a)], r: t };
  });
}

/** Dômes tournés vers l'extérieur, plus sombres dans les creux. Leurs normales suivent un peu la masse : du coton, pas des billes. */
function toison(boucles, seg = 12) {
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  const d = new THREE.Vector3();
  const geos = boucles.map(({ p, d: dir, r }) => {
    const g = new THREE.SphereGeometry(1, seg, 5, 0, PI * 2, 0, 1.85);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const teinte = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      d.fromBufferAttribute(nor, i).lerp(HAUT, 0.3).normalize();
      nor.setXYZ(i, d.x, d.y, d.z);
      const u = THREE.MathUtils.smoothstep(pos.getY(i), -0.1, 0.8);
      teinte.set([0.83 + 0.17 * u, 0.76 + 0.24 * u, 0.68 + 0.32 * u], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(teinte, 3));
    d.set(...dir).normalize();
    g.applyMatrix4(m.compose(new THREE.Vector3(...p), q.setFromUnitVectors(HAUT, d), new THREE.Vector3(r, r * 0.9, r)));
    return g;
  });
  const geo = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  return geo;
}

/** Laine de tête : elle encadre le visage, couvre les côtés et l'arrière, et passe sous le menton. */
function boucletteTete() {
  const bas = [];
  const sommet = [];
  // Ouverture ovale du visage : demi-angle selon la hauteur
  const ouverture = (y) => 1.14 * Math.sqrt(Math.max(0, 1 - ((y - 0.172) / 0.172) ** 2));
  [[0.02, 0.048], [0.1, 0.074], [0.196, 0.082], [0.288, 0.078], [0.364, 0.07]].forEach(([y, r], i) => {
    const v = ouverture(y);
    bas.push(...rang({ y, r, R: rayon(CRANE, y) + 0.012, prof: 0.91, vide: v > 0.12 ? v + r * 0.5 : 0, decale: (i % 2) / 2, monte: (y - 0.16) * 2.4 }));
  });
  sommet.push(...rang({ y: 0.42, r: 0.07, R: 0.1, prof: 0.91, decale: 0.25, monte: 1.3 }));
  sommet.push({ p: [0, 0.45, 0.01], d: [0, 1, 0], r: 0.08 });
  return { bas, sommet };
}

const autourDuBuste = (y, r, decale, dehors = 0) => rang({ y, r, R: rayon(BUSTE, y) + dehors, prof: 0.87, decale, monte: (y - 0.1) * 1.6 });

const CORPS = () => [
  ...autourDuBuste(-0.018, 0.062, 0), ...autourDuBuste(0.07, 0.07, 0.5), ...autourDuBuste(0.158, 0.066, 0), ...autourDuBuste(0.238, 0.058, 0.5),
];
/** Sous l'ourlet d'un haut. */
const JUPON = () => [...autourDuBuste(-0.044, 0.052, 0.5, 0.002), ...autourDuBuste(0.002, 0.062, 0, 0.01)];
/** Sous une robe ou un manteau évasé : rien ne dépasse sur les côtés. */
const VOLANT = () => autourDuBuste(-0.048, 0.05, 0, 0.004);
const EPAULE = () => [
  { p: [0, 0.004, 0], d: [0, 1, 0], r: 0.044 },
  ...rang({ y: -0.026, r: 0.034, R: 0.03, monte: 0.2 }), ...rang({ y: -0.07, r: 0.033, R: 0.029, decale: 0.5, monte: -0.3 }),
];
const POMPON = () => [
  { p: [0, 0.012, -0.075], d: [0, 0.2, -1], r: 0.04 },
  ...Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * PI * 2;
    return { p: [Math.cos(a) * 0.034, 0.01 + Math.sin(a) * 0.034, -0.05], d: [Math.cos(a), Math.sin(a), -0.5], r: 0.034 };
  }),
];

const EVASEES = ['cire', 'robe', 'trench'];
/** Hauts sans manches de laine : ailleurs, la manche de la tenue couvre l'épaule. */
const BRAS_NUS = ['aucune', 'ouvreur'];
/** Ces chapeaux ne couvrent pas le crâne : ils se posent sur les bouclettes. */
const POSES = { fleurs: 0.462, noeud: 0.478, fete: 0.5 };
/** Bords larges ou tombants : relevés, sinon la frange les traverse. */
const BORDS = { bob: 0.496, suroit: 0.486, paille: 0.472, melon: 0.472, feutre: 0.48 };

/** Le gilet d'ouvreur se porte sans chemise : les épaules sont en laine. */
export const sansManches = (tenue) => tenue === 'ouvreur';

export function creerToison(fur, { tete, torse, brasG, brasD, queue }) {
  const mat = createVillageMaterial({ color: fur.principal, vertexColors: true });
  const trait = (f) => new THREE.Color(OUTLINE_COLOR).lerp(new THREE.Color(f.principal).multiplyScalar(0.6), 0.3);
  const meshes = [];
  const pose = (parent, boucles, contour = 0.0046, seg) => {
    const m = createSculptMesh(toison(boucles, seg), mat, { outline: contour, outlineColor: trait(fur) });
    parent.add(m);
    meshes.push(m);
    return m;
  };
  const t = boucletteTete();
  pose(tete, t.bas).name = 'laine_tete';
  const sommet = pose(tete, t.sommet);
  sommet.name = 'laine_sommet';
  const corps = pose(torse, CORPS());
  const jupon = pose(torse, JUPON());
  const volant = pose(torse, VOLANT());
  const epaules = [brasG, brasD].map((b) => pose(b, EPAULE(), 0.0042, 9));
  if (queue) pose(queue, POMPON(), 0.0042, 9);

  return {
    couleur(f) {
      mat.color.set(f.principal);
      for (const m of meshes) for (const c of m.children) c.material.uniforms?.uColor.value.copy(trait(f));
    },
    tenue(id) {
      const nu = !id || id === 'aucune';
      corps.visible = nu;
      volant.visible = EVASEES.includes(id);
      jupon.visible = !nu && !volant.visible;
      for (const e of epaules) e.visible = nu || BRAS_NUS.includes(id);
    },
    /** Hauteur où poser ce chapeau. */
    chapeau(id, defaut) {
      sommet.visible = !id || id in POSES;
      return POSES[id] ?? BORDS[id] ?? defaut;
    },
  };
}

/** Corne de bélier : part du front, passe derrière, revient dessous et se termine vers l'avant. */
export function creerCorne(cote) {
  const pts = Array.from({ length: 30 }, (_, i) => {
    const t = i / 29;
    const a = (62 + t * 400) * (PI / 180);
    const R = 0.118 - 0.082 * Math.pow(t, 0.85);
    return new THREE.Vector3(cote * (0.075 * t * t), Math.sin(a) * R, Math.cos(a) * R);
  });
  const courbe = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(courbe, 48, 0.06, 12, false);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    courbe.getPointAt(Math.min(1, Math.max(0, u)), c);
    // Bourrelets doux, les deux bouts s'arrondissent
    const k = (1 - 0.72 * u) * (1 + 0.035 * Math.sin(u * 62)) * Math.sqrt(Math.max(0.0004, 1 - Math.pow(u, 14))) * Math.sqrt(Math.max(0.0004, 1 - Math.pow(1 - u, 22)));
    v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(k).add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Sabot fendu : deux onglons côte à côte. Pied à plat, ou bout de bras. */
export function creerSabot(main = false) {
  const geos = [-1, 1].map((s) => {
    const g = new THREE.SphereGeometry(1, 14, 10);
    if (main) {
      g.scale(0.025, 0.036, 0.037);
      g.rotateZ(s * 0.12);
      g.translate(s * 0.0185, 0, 0);
    } else {
      g.scale(0.03, 0.042, 0.054);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-0.016, p.getY(i)));
      g.computeVertexNormals();
      g.rotateY(s * 0.1);
      g.translate(s * 0.0235, 0, 0);
    }
    return g;
  });
  const geo = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  return geo;
}
