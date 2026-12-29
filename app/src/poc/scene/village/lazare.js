/**
 * Lazare, le jaguar : le capitaine qui fera la traversée vers les autres îles (28/12).
 * Sale caractère, horreur de l'eau, passion pour la pêche. Espèce, tenue et longue-vue réservées, comme les autres PNJ.
 * Repères : le bas du crâne (tête), le bassin (torse), la paume (objets).
 */
import * as THREE from 'three';
import { anneau, boule, fondre, forme, fut, tige, tour } from './fonte.js';
import { colRond, face, fond, H, W, yc } from './tenuesCommunes.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

const PI = Math.PI;
const DEG = PI / 180;
const V = (p) => new THREE.Vector3(...p);
const tube = (pts, r, n = 28) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), n, r, 8, false);
const couche = [PI / 2, 0, 0];

const MARINE = '#3D5684';
const MARINE_FONCE = '#2B3E66';
const RAYURE = '#2F4A73';
const ECRU = '#FFF8EA';
const OR = '#F2BC3C';

const cache = new Map();
/** Texture peinte une seule fois. */
function peinte(cle, l, h, peindre) {
  if (cache.has(cle)) return cache.get(cle);
  const cv = document.createElement('canvas');
  cv.width = l;
  cv.height = h;
  peindre(cv.getContext('2d'));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(cle, t);
  return t;
}
/** Tirage fixe : le pelage est le même à chaque chargement. */
const hasard = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

// ---------------------------------------------------------------- pelage
/** Rosette de jaguar : un anneau de taches cassé, un cœur plus foncé, un point au milieu. */
function rosette(x, cx, cy, rx, ry, n, fur) {
  x.fillStyle = fur.coeur;
  x.beginPath();
  x.ellipse(cx, cy, rx * 0.68, ry * 0.68, 0, 0, 7);
  x.fill();
  x.fillStyle = fur.rayures;
  const k = 4 + Math.floor(hasard(n) * 2);
  const a0 = hasard(n + 3) * 6;
  for (let i = 0; i < k; i++) {
    const a = a0 + (i / k) * PI * 2;
    const d = 0.85 + hasard(n * 7 + i) * 0.22;
    x.save();
    x.translate(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d);
    x.scale(rx, ry);
    x.rotate(a);
    x.beginPath();
    x.ellipse(0, 0, 0.24, (1.95 / k) * 0.82, 0, 0, 7);
    x.fill();
    x.restore();
  }
  if (hasard(n + 9) > 0.35) {
    x.beginPath();
    x.ellipse(cx, cy, rx * 0.17, ry * 0.17, 0, 0, 7);
    x.fill();
  }
}

/** Le crâne : u = 0,5 devant, v suit les 14 segments du profil, de longueur presque égale. */
export const pelageTeteJaguar = (fur) => peinte(`tete|${fur.principal}`, 2048, 1024, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, fur.principal);
  g.addColorStop(0.72, fur.principal);
  g.addColorStop(0.9, fur.clair);
  x.fillStyle = g;
  x.fillRect(0, 0, 2048, 1024);
  // [segment du profil, rayon du crâne, taille, nombre]
  [[4.4, 0.232, 0.036, 13], [6.1, 0.25, 0.041, 13], [7.9, 0.24, 0.041, 13], [9.6, 0.212, 0.038, 12], [11.2, 0.165, 0.034, 10], [12.6, 0.1, 0.028, 6]].forEach(([s, r, t, n], k) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) / 2) / n) * 360 - 180 + (hasard(k * 17 + i) - 0.5) * 8;
      const d = Math.abs(a);
      // Le visage reste dégagé ; ses petites taches sont dans visages.js
      if (d < (s < 9 ? 60 : 34)) continue;
      const q = t * (0.86 + hasard(k * 5 + i) * 0.28) * (d < 88 ? 0.76 : 1);
      // Une rosette à cheval sur la nuque se peint des deux côtés du raccord
      for (const tourne of [-2048, 0, 2048]) rosette(x, (a / 360 + 0.5) * 2048 + tourne, (1 - (s + (hasard(i + k * 41) - 0.5) * 0.35) / 14) * 1024, (q / (2 * PI * r)) * 2048, (q / 0.7) * 1024, k * 31 + i, fur);
    }
  });
});

/** Mâchoire large et front un peu plat : la carrure du jaguar. Le crâne et le masque du visage passent par ici. */
export function sculpterTeteJaguar(geo) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const m = Math.exp(-(((p.getY(i) - 0.115) / 0.085) ** 2));
    p.setX(i, p.getX(i) * (1 + 0.085 * m));
    p.setZ(i, p.getZ(i) * (1 + 0.02 * m));
  }
}

/** Oreilles rondes, noires au dos. Celle de droite a une entaille : une vieille histoire. */
export function creerOreilleJaguar(fur, r, entaille) {
  const geo = new THREE.SphereGeometry(r, 40, 24, -PI / 2, PI * 2);
  const p = geo.attributes.position;
  if (entaille) {
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i)) / DEG;
      const k = 1 - 0.3 * Math.max(0, 1 - Math.abs(a - 112) / 15);
      p.setXY(i, p.getX(i) * k, p.getY(i) * k);
    }
  }
  geo.scale(1.06, 0.98, 0.56);
  geo.computeVertexNormals();
  const map = peinte(`oreille|${fur.principal}`, 512, 256, (x) => {
    x.fillStyle = fur.rayures;
    x.fillRect(0, 0, 512, 256);
    x.fillStyle = fur.principal;
    x.fillRect(116, 0, 280, 256);
    x.fillStyle = fur.oreille;
    x.beginPath();
    x.ellipse(256, 140, 84, 76, 0, 0, 7);
    x.fill();
  });
  return createSculptMesh(geo, createVillageMaterial({ map }), { outline: 0.0055 });
}

/** Points de moustache et barbiche ; les crocs sont peints avec la bouche (visages.js). Origine : le centre du museau. */
export function creerMufleJaguar(fur, [rx, ry, rz]) {
  const sur = (x, y, d = 0) => [x, y, rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2)) + d];
  const points = [-1, 1].flatMap((s) => [[0.058, 0.012], [0.078, -0.002], [0.056, -0.012]].map(([x, y]) => forme(boule(0.0052, 8, 6), fur.rayures, sur(s * x, y, -0.001), [0, 0, 0], [1, 1, 0.6])));
  const g = new THREE.Group();
  g.name = 'mufle_jaguar';
  g.add(fondre(points, { contour: 0, ombre: false }));
  g.add(fondre([[0, 0.066, 0], [0.026, 0.05, 0.34], [-0.026, 0.05, -0.34]].map(([x, l, a]) =>
    forme(tour([[0, 0], [0.021, 0.008], [0.023, l * 0.45], [0, l]], 14, 3), fur.clair, [x, -ry * 0.8, rz * 0.3], [PI - 0.3, 0, a], [1, 1, 0.72])), { contour: 0.0038 }));
  return g;
}

/** Queue épaisse : des taches, puis des anneaux, puis le bout noir. Elle bat bas, sous le caban. */
export function creerQueueJaguar(fur, r) {
  const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0.05, -0.05, -0.11], [0.15, -0.1, -0.19], [0.27, -0.06, -0.19], [0.32, 0.06, -0.15], [0.29, 0.15, -0.13]].map(V));
  const map = peinte(`queue|${fur.principal}`, 1024, 128, (x) => {
    x.fillStyle = fur.principal;
    x.fillRect(0, 0, 1024, 128);
    x.fillStyle = fur.rayures;
    for (let i = 0; i < 27; i++) {
      x.beginPath();
      x.ellipse(24 + Math.floor(i / 3) * 62, ((i % 3) * 43 + Math.floor(i / 3) * 21 + 14) % 128, 17, 13, 0, 0, 7);
      x.fill();
    }
    for (const [a, l] of [[600, 34], [686, 40], [776, 46]]) x.fillRect(a, 0, l, 128);
    x.fillRect(872, 0, 152, 128);
  });
  const g = new THREE.Group();
  g.add(createSculptMesh(new THREE.TubeGeometry(c, 44, r, 16, false), createVillageMaterial({ map }), { outline: 0.0055 }));
  const bout = createSculptMesh(boule(r * 1.12, 16, 12), createVillageMaterial({ color: fur.rayures }), { outline: 0.005 });
  bout.position.copy(c.getPoint(1));
  g.add(bout);
  return g;
}

/** Chaussure bateau : cuir cognac, lacet écru qui fait le tour, semelle blanche. Origine au centre du pied. */
export function creerChaussureBateau({ y = 1, xz = 1 } = {}) {
  const CUIR = '#9A5B33';
  // Le dessous est aplati : le cuir ne traverse pas la semelle
  const empeigne = boule(1, 24, 14);
  const p = empeigne.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-0.42, p.getY(i)));
  empeigne.computeVertexNormals();
  const m = fondre([
    forme(empeigne, CUIR, [0, 0.007, 0.002], [0, 0, 0], [0.055, 0.034, 0.07]),
    // Le plateau, cousu
    forme(boule(1, 18, 10), '#C2824F', [0, 0.021, 0.034], [0.42, 0, 0], [0.036, 0.0185, 0.031]),
    forme(anneau(0.035, 0.003, 6, 26), ECRU, [0, 0.0255, 0.034], [PI / 2 + 0.42, 0, 0], [1, 0.9, 1]),
    // L'ouverture et son lacet
    forme(anneau(0.045, 0.0085, 8, 26), '#7C4525', [0, 0.029, -0.014], couche),
    forme(anneau(0.0505, 0.0036, 6, 28), ECRU, [0, 0.0195, -0.012], couche, [1.02, 1.1, 1]),
    ...[-1, 1].map((s) => forme(anneau(0.0085, 0.0027, 6, 14), ECRU, [s * 0.0125, 0.0395, 0.038], [PI / 2 + 0.6, 0, s * 0.35], [1.25, 0.8, 1])),
    forme(boule(0.0046, 8, 6), ECRU, [0, 0.0405, 0.037]),
    forme(fut(1, 1, 0.0135, 28), '#FFFDF6', [0, -0.0055, 0.002], [0, 0, 0], [0.0585, 1, 0.0745]),
  ], { contour: 0.0048 });
  m.scale.set(xz, Math.max(0.75, y), xz);
  return m;
}

// ---------------------------------------------------------------- caban
/** Laine foulée : la même trame claire multiplie la couleur du caban et des manches. */
const laine = () => {
  const t = peinte('laine', 256, 256, (x) => {
    x.fillStyle = '#D2D2D2';
    x.fillRect(0, 0, 256, 256);
    x.lineCap = 'round';
    for (let i = 0; i < 1500; i++) {
      const [a, b, c] = [hasard(i) * 256, hasard(i + 5000) * 256, hasard(i + 9000) * 6.3];
      x.strokeStyle = i % 2 ? 'rgba(255,255,255,.5)' : 'rgba(120,120,132,.42)';
      x.lineWidth = 2.4;
      for (const dx of [0, 256]) for (const dy of [0, 256]) {
        x.beginPath();
        x.arc(a - dx + 4, b - dy + 4, 4.5, c, c + 2.4);
        x.stroke();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
export const enLaine = (m) => {
  m.material.map = laine();
  return m;
};

/** Rayon du caban : posé sur la marinière, évasé sous la taille. */
const rayonCaban = (h) => {
  if (h >= 0.062) return Math.hypot(face(h, 90)[0]) + 0.014;
  const u = (0.062 - h) / 0.115;
  return face(0.062, 90)[0] + 0.014 + u * 0.03;
};
/** Demi-ouverture, en degrés : large au col, elle laisse voir la marinière jusqu'en bas. */
const ouverture = (h) => 23 + 19 * THREE.MathUtils.smoothstep(h, 0.1, 0.3) + 3 * THREE.MathUtils.smoothstep(-h, -0.06, 0.05);
const surCaban = (h, a, d = 0) => {
  const r = rayonCaban(h) + d;
  return [Math.sin(a * DEG) * r, h, Math.cos(a * DEG) * r * 0.85];
};
/** Pan de tissu courbe entre deux angles. `ep(u, v)` : épaisseur au-dessus du caban. */
function pan(a0, a1, h0, h1, ep = () => 0, nu = 10, nv = 18, envers = false) {
  const [pos, uv, idx] = [[], [], []];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    const h = h0 + (h1 - h0) * v;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const a = a0(h) + (a1(h) - a0(h)) * u;
      pos.push(...surCaban(h, a, ep(u, v)));
      uv.push(a / 60, h * 6);
      if (i < nu && j < nv) {
        const k = j * (nu + 1) + i;
        if (envers) idx.push(k, k + nu + 2, k + 1, k, k + nu + 1, k + nu + 2);
        else idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const BAS = -0.05;
const HAUT_CABAN = 0.292;
const etapes = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

function caban() {
  const bombe = (e) => (u, v) => e * Math.min(1, Math.sin(PI * u) * 2.2) * Math.min(1, Math.sin(PI * v) * 3) + 0.001;
  const revers = (h) => 37 * Math.pow(Math.max(0, (h - 0.098) / 0.158), 0.85);
  const g = new THREE.Group();
  g.name = 'caban';
  const col = etapes(18, (u) => {
    const a = 40 + u * 280;
    return surCaban(0.27 + 0.02 * Math.sin(PI * u), a, 0.004);
  });
  g.add(enLaine(fondre([
    forme(pan(ouverture, (h) => 360 - ouverture(h), BAS, HAUT_CABAN, () => 0, 56, 22), MARINE),
    // Ourlets : ils donnent l'épaisseur du drap
    ...[-1, 1].map((s) => forme(tube(etapes(14, (u) => {
      const h = BAS + (HAUT_CABAN - BAS) * u;
      return surCaban(h, s * ouverture(h), -0.004);
    }), 0.0085, 40), MARINE)),
    forme(tube(etapes(30, (u) => surCaban(BAS, ouverture(BAS) + u * (360 - 2 * ouverture(BAS)), -0.004)), 0.0085, 72), MARINE),
    ...[-1, 1].map((s) => forme(boule(0.0085, 10, 8), MARINE, surCaban(BAS, s * ouverture(BAS), -0.004))),
    // Martingale dans le dos
    forme(tube(etapes(8, (u) => surCaban(0.085, 146 + u * 68, 0.003)), 0.0135, 24), MARINE_FONCE),
  ], { contour: 0.0052 })));
  g.add(fondre([forme(pan(ouverture, (h) => 360 - ouverture(h), BAS, HAUT_CABAN, () => -0.007, 36, 8, true), '#22304F')], { contour: 0, ombre: false }));
  g.add(enLaine(fondre([
    // Revers larges
    forme(pan(ouverture, (h) => ouverture(h) + revers(h), 0.1, 0.256, bombe(0.012), 10, 16), MARINE_FONCE),
    forme(pan((h) => -ouverture(h) - revers(h), (h) => -ouverture(h), 0.1, 0.256, bombe(0.012), 10, 16), MARINE_FONCE),
    // Col relevé contre le vent
    forme(tube(col, 0.023, 48), MARINE_FONCE),
    ...[col[0], col.at(-1)].map((p) => forme(boule(0.023, 14, 10), MARINE_FONCE, p)),
    // Poches passepoilées
    ...[-1, 1].map((s) => forme(tige(0.0105, 0.05), MARINE_FONCE, surCaban(0.036, s * 58, 0.001), [0, s * 58 * DEG, s * 0.42], [1, 1, 0.6])),
  ], { contour: 0.0042 })));
  // Deux rangées de boutons dorés, et ceux de la martingale
  const bouton = (h, a, d = 0) => [
    forme(boule(0.0125, 14, 10), OR, surCaban(h, a, 0.002 + d), [0, a * DEG, 0], [1, 1, 0.5]),
    forme(boule(0.0055, 8, 6), '#C98F1F', surCaban(h, a, 0.0075 + d), [0, a * DEG, 0], [1, 1, 0.45]),
  ];
  g.add(fondre([
    ...[-1, 1].flatMap((s) => [0.088, 0.044, 0].flatMap((h) => bouton(h, s * (ouverture(h) + 12)))),
    ...bouton(0.085, 152, 0.015), ...bouton(0.085, 208, 0.015),
  ], { contour: 0.003 }));
  return g;
}

/** Ancre dorée, de face. Origine au milieu de la verge. */
const ancre = (p, rx, k = 1) => {
  const f = (g, x, y, r = [0, 0, 0]) => forme(g, OR, [p[0] + x * k, p[1] + y * k * Math.cos(rx), p[2] + y * k * Math.sin(rx)], [rx + r[0], r[1], r[2]], k);
  return [
    f(tige(0.0042, 0.034), 0, 0),
    f(anneau(0.0075, 0.0032, 6, 16), 0, 0.027),
    f(tige(0.0036, 0.02), 0, 0.013, [0, 0, PI / 2]),
    f(new THREE.TorusGeometry(0.0195, 0.0042, 6, 20, PI), 0, -0.001, [0, 0, PI]),
    ...[-1, 1].map((s) => f(new THREE.ConeGeometry(0.008, 0.013, 8), s * 0.0195, 0.003)),
  ];
};

/** Casquette de capitaine : coiffe blanche, bandeau marine, galon et ancre dorés. */
const casquette = () => fondre([
  forme(tour([[0, 0.02], [0.13, 0.022], [0.152, 0.03], [0.186, 0.056], [0.2, 0.078], [0.19, 0.094], [0.13, 0.108], [0, 0.112]], 40, 4), '#FFFDF6', [0, 0.004, 0.004], [-0.14, 0, 0]),
  forme(tour([[0, -0.034], [0.148, -0.034], [0.153, -0.026], [0.153, 0.03], [0.146, 0.038], [0, 0.038]], 40, 3), '#26365C'),
  // Écusson derrière l'ancre
  forme(boule(1, 22, 14), '#26365C', [0, 0.012, 0.1475], [0, 0, 0], [0.037, 0.034, 0.014]),
  ...ancre([0, 0.0085, 0.1635], 0, 0.86),
  // Galon torsadé au-dessus de la visière
  ...etapes(18, (u) => {
    const a = (-78 + u * 156) * DEG;
    return forme(boule(0.0088, 8, 6), OR, [Math.sin(a) * 0.1545, -0.017, Math.cos(a) * 0.1545], [0, a, 0.5], [1.15, 0.72, 0.7]);
  }),
  ...[-1, 1].map((s) => forme(boule(0.0125, 12, 8), OR, [s * 0.154, -0.015, 0.024])),
  forme(boule(0.118, 30, 14), '#1B1E2B', [0, -0.03, 0.088], [0.26, 0, 0], [1.04, 0.115, 0.92]),
], { contour: 0.005 });

export const TENUE_CAPITAINE = {
  id: 'capitaine', nom: 'Capitaine',
  manche: { c: MARINE, poignet: MARINE_FONCE, l: 1.13, laine: true },
  bas: { c: '#EFE4CC', l: 0.84, revers: '#DCCDAE' },
  peindre(x) {
    fond(x, ECRU);
    x.fillStyle = RAYURE;
    for (let h = 0.018; h < 0.27; h += 0.033) x.fillRect(0, yc(h + 0.0135), W, yc(h) - yc(h + 0.0135));
    x.fillStyle = ECRU;
    x.fillRect(0, 0, W, H * 0.12);
  },
  relief: () => [colRond(RAYURE, 0.09, 0.0105)],
  dessus: caban,
  coiffe: casquette,
};

/** Longue-vue de marin, trois tubes de laiton qui coulissent, gainée de cuir. L'oculaire est en bas, la grande lentille en haut. */
export const LONGUE_VUE = {
  formes: () => [
    // Oculaire et petit tube
    forme(tour([[0, -0.118], [0.021, -0.116], [0.0245, -0.104], [0.021, -0.09], [0.0165, -0.084], [0, -0.084]], 24, 3), '#4A332A'),
    forme(fut(0.0165, 0.0165, 0.07, 22), '#F7D98A', [0, -0.055, 0]),
    // Tube du milieu, dans la paume
    forme(fut(0.0235, 0.0235, 0.022, 24), '#C98F1F', [0, -0.022, 0]),
    forme(fut(0.0215, 0.0215, 0.08, 24), OR, [0, 0.02, 0]),
    // Grand tube gainé de cuir, ses bagues et sa couture
    forme(fut(0.0315, 0.0315, 0.024, 26), '#C98F1F', [0, 0.066, 0]),
    forme(fut(0.033, 0.0285, 0.125, 26), '#8A4B2C', [0, 0.138, 0]),
    ...[0.092, 0.184].map((y) => forme(anneau(0.029 + (y - 0.076) * 0.036, 0.0024, 6, 28), '#E9C79A', [0, y, 0], couche)),
    forme(tour([[0, 0.198], [0.034, 0.198], [0.0405, 0.206], [0.0405, 0.236], [0.0365, 0.242], [0.0315, 0.236], [0, 0.234]], 28, 3), OR),
    // La lentille et son reflet
    forme(boule(0.0315, 22, 12), '#9ED8EA', [0, 0.234, 0], [0, 0, 0], [1, 0.26, 1]),
    forme(boule(0.0085, 10, 8), '#FFFDF6', [-0.01, 0.2405, 0.008], [0, 0, 0], [1.3, 0.3, 0.8]),
  ].map((f) => ({ ...f, p: f.p.map((v) => v * 1.25), s: Array.isArray(f.s) ? f.s.map((v) => v * 1.25) : f.s * 1.25 })),
  pose: [0, -0.02, 0.035],
  tourne: [0.3, 0, 0.42],
};
