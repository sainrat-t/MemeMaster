/**
 * Les gens de métier du village (22/12) : le facteur, un flamant rose, et le gérant du vidéoclub, un hérisson.
 * Le capitaine, un jaguar, est dans lazare.js ; le pêcheur, un serpent, dans joseph.js.
 * Espèces, tenues et objets réservés : rien d'ici n'entre dans la garde-robe du joueur.
 * Repères : le bas du crâne (tête), le bassin (torse), la paume (objets).
 */
import * as THREE from 'three';
import { anneau, boule, fondre, forme, fut, mergeGeometries, tige, tour } from './fonte.js';
import { bouton, colRabattu, colRond, encolure, face, fond, H, plein, poche, trait, W, yc } from './tenuesCommunes.js';
import { CANNE_BAMBOU, TENUE_PECHEUR } from './joseph.js';
import { LONGUE_VUE, TENUE_CAPITAINE } from './lazare.js';
import { TELECOMMANDE_VHS, TENUE_CABINE_EMILE } from './emile.js';
import { FAUX_TIMBRES, TENUE_FAUSSAIRE } from './faussaire.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

const PI = Math.PI;
const DEG = PI / 180;
const CX = W / 2;
const V = (p) => new THREE.Vector3(...p);
const boite = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const tube = (pts, r, ferme = false, n = 28) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V), ferme), n, r, 8, ferme);
const couche = [PI / 2, 0, 0];

// ---------------------------------------------------------------- flamant rose
/** Un rayon par palier de u, adouci entre deux. */
const palier = (l, u) => {
  const i = Math.max(1, l.findIndex(([a]) => a >= u));
  const [a, ra] = l[i - 1];
  const [b, rb] = l[i];
  return ra + (rb - ra) * THREE.MathUtils.smoothstep(u, a, b);
};

/** Bec coudé : clair à la base, noir au bout, avec la ligne du sourire. */
export function creerBecFlamant(fur) {
  const g = new THREE.Group();
  g.name = 'bec_flamant';
  const courbe = new THREE.CatmullRomCurve3([[0, 0.004, -0.04], [0, 0.016, 0.04], [0, 0.002, 0.1], [0, -0.05, 0.138], [0, -0.112, 0.134]].map(V));
  const rayon = (u) => palier([[0, 0.062], [0.35, 0.053], [0.62, 0.046], [0.85, 0.028], [1, 0.003]], u);
  const geo = new THREE.TubeGeometry(courbe, 40, 1, 20, false);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i);
    courbe.getPointAt(u, c);
    v.fromBufferAttribute(p, i).sub(c).multiplyScalar(rayon(u));
    p.setXYZ(i, c.x + v.x, c.y + v.y * 0.86, c.z + v.z * 0.86);
  }
  geo.computeVertexNormals();
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 8;
  const x = cv.getContext('2d');
  for (const [ton, a, b] of [[fur.becClair, 0, 0.5], [fur.bec, 0.5, 0.6], [fur.becPointe, 0.6, 1]]) {
    x.fillStyle = ton;
    x.fillRect(a * 256, 0, (b - a) * 256, 8);
  }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  g.add(createSculptMesh(geo, createVillageMaterial({ map }), { outline: 0.0048 }));

  // Sourire, de chaque côté
  const lignes = [-1, 1].map((s) => {
    const pts = [0.2, 0.34, 0.48, 0.62, 0.74].map((u, i) => {
      courbe.getPointAt(u, c);
      return [s * rayon(u) * 0.985, c.y - [0.004, 0.018, 0.016, 0.01, 0.004][i], c.z - [0, 0, 0.004, 0.012, 0.012][i]];
    });
    return forme(tube(pts, 0.0036, false, 16), '#8E4650');
  });
  g.add(fondre(lignes, { contour: 0, ombre: false }));
  g.position.set(0, 0.168, 0.196);
  g.scale.setScalar(1.28);
  return g;
}

/** Trois plumes souples sur la nuque, sous la casquette. */
export function creerHouppeFlamant(fur) {
  return fondre([[0, 0.25, 0], [0.04, 0.2, 0.42], [-0.04, 0.2, -0.42]].map(([x, l, a]) =>
    forme(tour([[0, 0], [0.026, 0.01], [0.036, l * 0.5], [0, l]], 14, 4), fur.ailes, [x, 0.285, -0.185], [-1.95, 0, -a], [1, 1, 0.6])), { contour: 0.0042 });
}

// ---------------------------------------------------------------- hérisson
const CRANE = [[0, 0.1], [0.038, 0.184], [0.07, 0.222], [0.112, 0.244], [0.156, 0.25], [0.204, 0.245], [0.254, 0.232], [0.304, 0.212], [0.352, 0.184], [0.394, 0.146], [0.426, 0.098], [0.45, 0]];
const rayonCrane = (y) => {
  const i = Math.max(1, CRANE.findIndex(([h]) => h >= y));
  const [[a, ra], [b, rb]] = [CRANE[i - 1], CRANE[i]];
  return ra + ((rb - ra) * (y - a)) / (b - a);
};
const hasard = (n) => {
  const s = Math.sin(n * 91.7 + 4.3) * 43758.5453;
  return s - Math.floor(s);
};
const HAUT = new THREE.Vector3(0, 1, 0);

/** Des piquants fondus en un seul mesh : sombres à la base, crème au bout. `l` : { p, d, r, h }. */
function piquants(l, fur, contour = 0.0046) {
  const tons = [fur.piquantBase, fur.principal, fur.piquantBout].map((t) => new THREE.Color(t));
  const c = new THREE.Color();
  const q = new THREE.Quaternion();
  const geos = l.map(({ p, d, r, h }) => {
    const g = tour([[r * 0.8, -0.02], [r, h * 0.12], [r * 0.74, h * 0.46], [r * 0.36, h * 0.8], [0, h]], 7, 2);
    const pos = g.attributes.position;
    const teinte = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getY(i) / h;
      c.copy(tons[0]).lerp(tons[1], THREE.MathUtils.smoothstep(u, 0, 0.4)).lerp(tons[2], THREE.MathUtils.smoothstep(u, 0.62, 0.86));
      c.toArray(teinte, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(teinte, 3));
    q.setFromUnitVectors(HAUT, V(d).normalize());
    return g.applyMatrix4(new THREE.Matrix4().compose(V(p), q, new THREE.Vector3(1, 1, 1)));
  });
  const geo = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  return createSculptMesh(geo, createVillageMaterial({ vertexColors: true }), { outline: contour });
}

/** Piquants de tête : ils cernent le visage, couvrent le crâne et la nuque, et finissent en épi. */
export function creerPiquantsTete(fur) {
  const l = [];
  // Demi-angle du visage, sans piquants
  const visage = (y) => 1.02 * Math.sqrt(Math.max(0, 1 - ((y - 0.15) / 0.2) ** 2));
  [[0.05, 0.034, 0.08], [0.115, 0.04, 0.105], [0.185, 0.043, 0.12], [0.25, 0.043, 0.125], [0.31, 0.042, 0.13], [0.362, 0.04, 0.13], [0.405, 0.037, 0.125]].forEach(([y, r, h], k) => {
    const v = visage(y);
    const R = rayonCrane(y);
    const arc = PI * 2 - v * 2;
    const n = Math.max(5, Math.round((arc * R) / (r * 1.5)));
    for (let i = 0; i <= n - (v ? 0 : 1); i++) {
      const a = v + ((i + (v ? 0 : (k % 2) / 2)) / n) * arc;
      const alea = hasard(k * 31 + i);
      const [s, c] = [Math.sin(a), Math.cos(a)];
      l.push({ p: [s * (R - 0.012), y, c * (R - 0.012) * 0.91], d: [s, (y - 0.12) * 3.6 + (alea - 0.5) * 0.25, c * 0.9 - 0.55], r, h: h * (0.88 + alea * 0.26) });
    }
  });
  // L'épi du sommet
  for (const [x, z, a, h] of [[0, 0.03, 0.05, 0.15], [0.05, -0.01, 0.45, 0.13], [-0.05, 0, -0.4, 0.135], [0.01, -0.06, 0.1, 0.13]]) {
    l.push({ p: [x, 0.425, z], d: [a, 1, -0.4 + z], r: 0.038, h });
  }
  return piquants(l, fur);
}

/** Grosses lunettes carrées, recollées au milieu. Posées à hauteur des yeux. */
export function creerLunettesGeek() {
  const NOIR = '#2A2530';
  const verre = (s) => Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * PI * 2;
    const k = (Math.abs(Math.cos(a)) ** 3.4 + Math.abs(Math.sin(a)) ** 3.4) ** (-1 / 3.4);
    return [s * 0.087 + Math.cos(a) * k * 0.063, Math.sin(a) * k * 0.058, 0];
  });
  const m = fondre([
    ...[-1, 1].flatMap((s) => {
      const g = tube(verre(s), 0.0095, true, 48);
      g.translate(-s * 0.087, 0, 0);
      return [
        forme(g, NOIR, [s * 0.087, 0, 0.004], [0, s * 0.3, 0]),
        forme(tube([[s * 0.145, 0.026, -0.016], [s * 0.205, 0.028, -0.07], [s * 0.25, 0.02, -0.18]], 0.008), NOIR),
      ];
    }),
    forme(tube([[-0.03, 0.012, 0.02], [0, 0.017, 0.026], [0.03, 0.012, 0.02]], 0.0095), NOIR),
    // Le sparadrap
    forme(tige(0.0145, 0.016, 5, 12), '#FFFBF0', [0, 0.016, 0.026], [0, 0, PI / 2]),
  ], { contour: 0.003 });
  m.position.set(0, 0.2, 0.24);
  m.name = 'lunettes_geek';
  return m;
}

/** Basket montante : semelle blanche et bout rond. Origine au centre du pied. */
export function creerBasket({ y = 1, xz = 1 } = {}) {
  const sy = Math.max(0.75, y);
  const m = fondre([
    forme(boule(1, 20, 12), '#D9483F', [0, 0.006, 0], [0, 0, 0], [0.052, 0.036, 0.064]),
    forme(tour([[0.046, 0], [0.048, 0.012], [0.05, 0.05], [0.044, 0.056]], 20, 2), '#D9483F', [0, 0.004, -0.014]),
    forme(boule(1, 16, 10), '#FFF8EA', [0, 0, 0.034], [0, 0, 0], [0.042, 0.024, 0.036]),
    forme(fut(1, 1, 0.018, 24), '#FFF8EA', [0, -0.012, 0.001], [0, 0, 0], [0.055, 1, 0.068]),
    ...[0.018, 0.033].map((h, i) => forme(tige(0.0045, 0.03), '#FFF8EA', [0, h + 0.012, 0.042 - i * 0.014], [0, 0, PI / 2])),
  ], { contour: 0.0048 });
  m.scale.set(xz, sy, xz);
  return m;
}

// ---------------------------------------------------------------- tenues
const MARINE = '#2F4778';
const MARINE_FONCE = '#223559';
const JAUNE = '#F6C23C';
const CUIR = '#A9683A';
const TARTAN = '#2F8C82';

/** Insigne rond : une enveloppe sur fond jaune. */
const insigne = (x, cx, cy, r) => {
  x.fillStyle = JAUNE;
  x.beginPath();
  x.arc(cx, cy, r, 0, 7);
  x.fill();
  const [l, h] = [r * 0.62, r * 0.42];
  x.fillStyle = '#FFFBEF';
  x.fillRect(cx - l, cy - h, l * 2, h * 2);
  trait(x, MARINE_FONCE, 4, [[cx - l, cy - h], [cx + l, cy - h], [cx + l, cy + h], [cx - l, cy + h], [cx - l, cy - h], [cx, cy + h * 0.25], [cx + l, cy - h]]);
};

/** Cassette souriante en gros pixels, sur le tee-shirt. */
const CASSETTE = [
  '.JJJJJJJJJJJ.', 'JJJJJJJJJJJJJ', 'JBBBBBBBBBBBJ', 'JBNNBBBBBNNBJ', 'JBNNBBBBBNNBJ', 'JBBBNBBBNBBBJ', 'JBBBBNNNBBBBJ', 'JJJJJJJJJJJJJ', '.JJRRRRRRRJJ.',
];
const PIXEL = { J: '#FFC94A', B: '#FFF8EA', N: '#2B2E4A', R: '#E8685C' };

const casquette = () => fondre([
  forme(tour([[0, 0], [0.1, -0.006], [0.128, 0.0], [0.13, 0.036], [0.142, 0.058], [0.166, 0.082], [0.16, 0.098], [0.11, 0.11], [0, 0.112]], 36, 3), MARINE, [0, -0.014, 0], [-0.05, 0, 0]),
  forme(anneau(0.1315, 0.0105, 8, 36), JAUNE, [0, 0.002, 0], [PI / 2 - 0.05, 0, 0], [1, 1, 1.3]),
  forme(boule(0.11, 28, 12), '#1E2130', [0, -0.012, 0.086], [0.22, 0, 0], [1.02, 0.12, 0.92]),
  // Écusson : une enveloppe
  forme(boite(0.062, 0.042, 0.01), '#FFFBEF', [0, 0.053, 0.142], [0.3, 0, 0]),
  ...[-1, 1].map((s) => forme(tige(0.0034, 0.028), '#D9483F', [s * 0.0145, 0.059, 0.15], [0.3, 0, s * 1.0])),
], { contour: 0.005 });

export const TENUES_PNJ = [
  {
    id: 'facteur', nom: 'Facteur',
    manche: { c: MARINE, poignet: JAUNE }, bas: { c: MARINE_FONCE, l: 0.42, revers: JAUNE },
    peindre(x) {
      fond(x, MARINE);
      encolure(x, '#FFF8EA', MARINE_FONCE, 84, 0.226);
      trait(x, MARINE_FONCE, 7, [[CX, yc(0.226)], [CX, H]]);
      trait(x, JAUNE, 9, [[0, yc(0.036)], [W, yc(0.036)]]);
      insigne(x, CX - 118, yc(0.2), 30);
    },
    relief: () => {
      const sac = [
        // Sacoche de cuir sur la hanche, trois lettres qui dépassent
        forme(boite(0.05, 0.1, 0.15), CUIR, [0.186, 0.052, 0.052], [0, -0.42, 0]),
        forme(boite(0.058, 0.056, 0.158), '#8A5029', [0.189, 0.082, 0.054], [0, -0.42, 0]),
        forme(boule(0.011, 10, 8), JAUNE, [0.218, 0.056, 0.068]),
        ...[['#FFFBEF', -0.03, 0.13, 0.12], ['#F6B7CD', 0.012, 0.138, -0.1], ['#BFE3EA', 0.046, 0.128, 0.06]].map(([c, d, y, a]) =>
          forme(boite(0.008, 0.06, 0.066), c, [0.184 - d * 0.4, y, 0.05 + d], [a, -0.42, 0])),
      ];
      const lan = [face(0.262, -42, 0.006), face(0.215, -14, 0.008), face(0.165, 16, 0.009), face(0.12, 46, 0.012), face(0.1, 78, 0.012), face(0.118, 118, 0.01), face(0.165, 160, 0.008), face(0.22, 200, 0.008), face(0.268, 232, 0.006), [-0.102, 0.306, -0.008]];
      return [
        ...colRabattu('#FFF8EA'),
        // Cravate jaune
        forme(boule(0.014, 10, 8), JAUNE, [0, 0.276, 0.114], [0, 0, 0], [1, 0.9, 0.7]),
        forme(tour([[0, 0], [0.01, 0.006], [0.017, 0.022], [0.008, 0.062], [0, 0.064]], 12, 3), JAUNE, [0, 0.208, 0.138], [-0.28, 0, 0], [1, 1, 0.4]),
        ...[0.18, 0.13, 0.08].map((h) => bouton(JAUNE, h, 0, 0.0105)),
        poche(MARINE_FONCE, 0.1, -40, 0.034),
        forme(tube(lan, 0.0095, true, 64), '#8A5029'),
        ...sac,
      ];
    },
    coiffe: casquette,
  },
  {
    id: 'gerant', nom: 'Gérant du vidéoclub',
    manche: { c: TARTAN, poignet: '#FFF8EA', l: 0.78 }, bas: { c: '#4A6796', l: 0.84, revers: '#A9BEDC' },
    peindre(x) {
      // Chemise à carreaux ouverte…
      fond(x, TARTAN);
      x.fillStyle = 'rgba(20,54,66,.42)';
      for (let i = 0; i < 12; i++) x.fillRect((i / 12) * W + 12, 0, 40, H);
      for (let i = 0; i < 6; i++) x.fillRect(0, i * 86 + 20, W, 38);
      x.fillStyle = 'rgba(255,214,110,.75)';
      for (let i = 0; i < 12; i++) x.fillRect((i / 12) * W + 66, 0, 6, H);
      for (let i = 0; i < 6; i++) x.fillRect(0, i * 86 + 78, W, 6);
      // … sur un tee-shirt marine
      const pan = (s) => [[CX + s * 70, 0], [CX + s * 112, yc(0.23)], [CX + s * 128, yc(0.12)], [CX + s * 142, H]];
      plein(x, '#343A66', [...pan(-1), ...pan(1).reverse()]);
      for (const s of [-1, 1]) trait(x, '#1E5F5B', 11, pan(s));
      const k = 13;
      CASSETTE.forEach((ligne, j) => [...ligne].forEach((t, i) => {
        if (!PIXEL[t]) return;
        x.fillStyle = PIXEL[t];
        x.fillRect(CX - (13 * k) / 2 + i * k, yc(0.208) + j * k * 1.12, k + 0.5, k * 1.12 + 0.5);
      }));
      // Badge
      const [bx, by] = [CX + 168, yc(0.185)];
      x.fillStyle = '#7A4E1E';
      x.beginPath();
      x.roundRect(bx - 54, by - 21, 108, 42, 9);
      x.fill();
      x.fillStyle = JAUNE;
      x.beginPath();
      x.roundRect(bx - 49, by - 16, 98, 32, 6);
      x.fill();
      x.fillStyle = '#3E2413';
      x.font = '700 25px Fredoka, Nunito, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('GÉRANT', bx, by + 1, 88);
    },
    relief: () => [
      colRond('#343A66', 0.088, 0.012),
      // Col de chemise rabattu, ouvert
      ...[-1, 1].map((s) => forme(boule(0.05, 16, 10), '#26766E', [s * 0.074, 0.282, 0.062], [0.5, s * 0.75, s * -0.55], [1.05, 0.24, 0.8])),
      forme(anneau(0.094, 0.015), '#26766E', [0, 0.292, -0.012], couche, [1, 0.82, 1.2]),
      // Un stylo dans la poche
      poche('#1E5F5B', 0.182, -48, 0.034),
      forme(tige(0.0065, 0.036), '#E4564B', face(0.198, -44, 0.004), [-0.12, -44 * DEG, 0]),
      forme(tige(0.0065, 0.03), JAUNE, face(0.196, -54, 0.004), [-0.12, -54 * DEG, 0.1]),
    ],
    /** Les piquants du dos traversent la chemise. */
    dos: (fur) => piquants([[0.225, [158, 180, 202]], [0.165, [146, 169, 191, 214]], [0.105, [158, 180, 202]]].flatMap(([h, angles]) =>
      angles.map((a) => ({ p: face(h, a, -0.014), d: [Math.sin(a * DEG), 0.1, Math.cos(a * DEG)], r: 0.027, h: 0.078 }))), fur, 0.004),
  },
  TENUE_CAPITAINE,
  TENUE_PECHEUR,
  TENUE_CABINE_EMILE,
  TENUE_FAUSSAIRE,
];

/** Seules ces espèces portent leur tenue. */
export const TENUES_RESERVEES = ['groom', ...TENUES_PNJ.map((t) => t.id)];

// ---------------------------------------------------------------- objets
const OBJETS_PNJ = {
  longue_vue: LONGUE_VUE,
  canne_bambou: CANNE_BAMBOU,
  telecommande_vhs: TELECOMMANDE_VHS,
  faux_timbres: FAUX_TIMBRES,
  lettre: {
    formes: () => [
      forme(boite(0.15, 0.1, 0.012), '#FFFBEF', [0, 0.05, 0]),
      ...[-1, 1].map((s) => forme(tige(0.0036, 0.076), '#D8C49A', [s * 0.036, 0.074, 0.0065], [0, 0, s * 1.02])),
      forme(boule(0.016, 14, 8), '#D9483F', [0, 0.05, 0.007], [0, 0, 0], [1, 1, 0.45]),
    ],
    pose: [0, -0.02, 0.035],
  },
  vhs: {
    formes: () => [
      forme(boite(0.17, 0.1, 0.03), '#34313B', [0, 0.05, 0]),
      forme(boite(0.13, 0.05, 0.032), '#FFF8EA', [0, 0.06, 0]),
      forme(boite(0.13, 0.013, 0.0325), '#E8685C', [0, 0.079, 0]),
      ...[-1, 1].map((s) => forme(fut(0.0155, 0.0155, 0.034, 18), '#34313B', [s * 0.034, 0.055, 0], couche)),
      ...[-1, 1].map((s) => forme(fut(0.007, 0.007, 0.036, 6), '#FFF8EA', [s * 0.034, 0.055, 0], couche)),
    ],
    pose: [0, -0.02, 0.035],
  },
};

export function objetPnj(id) {
  const o = OBJETS_PNJ[id];
  if (!o) return null;
  const m = o.creer?.() ?? fondre(o.formes(), { contour: 0.004 });
  m.position.set(...o.pose);
  if (o.tourne) m.rotation.set(...o.tourne);
  m.name = `objet_${id}`;
  return m;
}
