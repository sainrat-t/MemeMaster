/**
 * Émile, le blaireau : le projectionniste de la cabine VHS du cinéma (clin d'œil à La Cité de la peur).
 * Il répare plus qu'il ne parade : salopette olive usée, chemise aux manches roulées, gros casque sur les oreilles,
 * gants blancs au bout des bras nus, chaussons, et une cassette mâchée dans la poche.
 * Ni bleu, ni casquette, ni boutons dorés : c'est Floyd et Lazare. Ni bobine 35 mm : tout est en VHS.
 * Espèce, tenue et télécommande réservées, comme les autres PNJ.
 * Repères : le bas du crâne (tête, casque compris), le bassin (torse), la paume (objets).
 */
import * as THREE from 'three';
import { creerCasque } from './casque.js';
import { anneau, boule, fondre, forme, fut, tour } from './fonte.js';
import { colRabattu, face, fond, H, plein, trait, W, yc } from './tenuesCommunes.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

const PI = Math.PI;
const DEG = PI / 180;
const CX = W / 2;
const V = (p) => new THREE.Vector3(...p);
const boite = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const tube = (pts, r, n = 28) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), n, r, 8, false);
const etapes = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const couche = [PI / 2, 0, 0];

const OLIVE = '#75803F';
const OLIVE_FONCE = '#525B2C';
const OLIVE_CLAIR = '#949E58';
const FIL = '#E3C980';
const CHEMISE = '#F1DDB4';
const BORDEAUX = '#A23645';
const CREME = '#FAF5E8';
const METAL = '#A4AEBC';
const PLASTIQUE = '#2C2830';
const BANDE = '#33201A';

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

const hasard = (n) => {
  const s = Math.sin(n * 143.7 + 7.9) * 43758.5453;
  return s - Math.floor(s);
};

// ---------------------------------------------------------------- pelage & tête
/**
 * Crâne du blaireau : u = 0,5 devant, u = 0 et 1 sur la nuque.
 * Pelage poivre-et-sel sur l'arrière, trois bandes nettes (crème centrale + deux charbon) qui courent
 * du front jusqu'à la nuque, et larges joues blanc crème sur les côtés.
 */
export const pelageTeteBlaireau = (fur) => peinte(`tete_blaireau|${fur.principal}`, 2048, 1024, (x) => {
  // Fond gris blaireau légèrement ombré vers le bas
  const g = x.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, fur.principal);
  g.addColorStop(0.7, fur.principal);
  g.addColorStop(0.92, '#595C66');
  x.fillStyle = g;
  x.fillRect(0, 0, 2048, 1024);

  // Grains poivre-et-sel doux (fines touches de poils clairs et sombres)
  x.lineCap = 'round';
  for (let i = 0; i < 1600; i++) {
    const px = hasard(i * 3 + 1) * 2048;
    const py = hasard(i * 5 + 2) * 960;
    const len = 10 + hasard(i * 7 + 3) * 18;
    x.strokeStyle = i % 3 === 0 ? 'rgba(250,245,232,.24)' : 'rgba(38,40,48,.22)';
    x.lineWidth = 3.2;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + (hasard(i * 11) - 0.5) * 6, py + len);
    x.stroke();
  }

  // Larges joues blanc crème sur tout le devant et les côtés bas (jusqu'aux oreilles, zéro couture)
  x.fillStyle = fur.clair;
  x.beginPath();
  x.moveTo(490, 1024);
  x.bezierCurveTo(495, 760, 560, 540, 740, 440);
  x.quadraticCurveTo(1024, 340, 1308, 440);
  x.bezierCurveTo(1488, 540, 1553, 760, 1558, 1024);
  x.closePath();
  x.fill();

  // Les deux bandes charbon : encadrent pile les yeux (1024 ± 114) et se fondent au-dessus des joues crème
  x.fillStyle = fur.bande;
  for (const s of [-1, 1]) {
    x.beginPath();
    x.moveTo(1024 + s * 56, 0);
    x.bezierCurveTo(1024 + s * 62, 230, 1024 + s * 60, 490, 1024 + s * 54, 710);
    x.quadraticCurveTo(1024 + s * 116, 756, 1024 + s * 174, 680);
    x.bezierCurveTo(1024 + s * 224, 520, 1024 + s * 238, 250, 1024 + s * 212, 0);
    x.closePath();
    x.fill();

    // Prolongement sur la nuque (à cheval sur u = 0 / u = 1)
    const bord = s < 0 ? 0 : 2048;
    x.beginPath();
    x.moveTo(bord - s * 48, 0);
    x.bezierCurveTo(bord - s * 64, 240, bord - s * 76, 520, bord - s * 64, 860);
    x.lineTo(bord - s * 204, 820);
    x.bezierCurveTo(bord - s * 242, 520, bord - s * 234, 220, bord - s * 194, 0);
    x.closePath();
    x.fill();
  }

  // Bande blanche centrale : du front jusqu'au museau, puis sur la nuque
  x.fillStyle = fur.clair;
  x.beginPath();
  x.moveTo(1024 - 62, 0);
  x.bezierCurveTo(1024 - 66, 260, 1024 - 60, 520, 1024 - 48, 1024);
  x.lineTo(1024 + 48, 1024);
  x.bezierCurveTo(1024 + 60, 520, 1024 + 66, 260, 1024 + 62, 0);
  x.closePath();
  x.fill();

  // Bande blanche arrière sur le raccord de la nuque (u = 0 et u = 1)
  for (const bord of [0, 2048]) {
    x.beginPath();
    x.moveTo(bord - 56, 0);
    x.quadraticCurveTo(bord - 64, 340, bord - 34, 720);
    x.quadraticCurveTo(bord, 820, bord + 34, 720);
    x.quadraticCurveTo(bord + 64, 340, bord + 56, 0);
    x.closePath();
    x.fill();
  }
});

/** Joues généreuses et front un peu en dôme : l'allure débonnaire du blaireau. */
export function sculpterTeteBlaireau(geo) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const joue = Math.exp(-(((y - 0.125) / 0.088) ** 2));
    const front = Math.exp(-(((y - 0.34) / 0.095) ** 2));
    p.setX(i, p.getX(i) * (1 + 0.075 * joue - 0.04 * front));
    p.setZ(i, p.getZ(i) * (1 + 0.03 * joue));
  }
}

/** Petites oreilles rondes de blaireau : noires à la base, bordées de crème sur le haut (visibles de dos !). */
export function creerOreilleBlaireau(fur, r) {
  const geo = new THREE.SphereGeometry(r, 36, 22, -PI / 2, PI * 2);
  geo.scale(1.08, 0.94, 0.54);
  geo.computeVertexNormals();
  const map = peinte(`oreille_blaireau|${fur.bande}`, 512, 256, (x) => {
    // Base charbon devant comme derrière
    x.fillStyle = fur.bande;
    x.fillRect(0, 0, 512, 256);
    // Bord supérieur blanc crème, marque emblématique du blaireau
    const g = x.createLinearGradient(0, 0, 0, 108);
    g.addColorStop(0, fur.clair);
    g.addColorStop(0.7, fur.clair);
    g.addColorStop(1, 'rgba(250,245,232,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 512, 108);
    // Creux chaud à l'intérieur devant (u = 0,5)
    x.fillStyle = fur.oreille;
    x.beginPath();
    x.ellipse(256, 152, 74, 62, 0, 0, 7);
    x.fill();
  });
  return createSculptMesh(geo, createVillageMaterial({ map }), { outline: 0.0054 });
}

/** Points de moustache, petite barbiche crème sous le menton. Origine : le centre du museau. */
export function creerMufleBlaireau(fur, [rx, ry, rz]) {
  const sur = (x, y, d = 0) => [x, y, rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2)) + d];
  const pts = [-1, 1].flatMap((s) =>
    [[0.048, 0.006], [0.064, -0.006], [0.044, -0.015]].map(([x, y]) =>
      forme(boule(0.0044, 8, 6), fur.bande, sur(s * x, y, -0.001), [0, 0, 0], [1, 1, 0.6]),
    ),
  );
  const g = new THREE.Group();
  g.name = 'mufle_blaireau';
  g.add(fondre(pts, { contour: 0, ombre: false }));
  // Petite touffe de poils sous le menton
  g.add(fondre(
    [[0, 0.048, 0], [0.02, 0.036, 0.3], [-0.02, 0.036, -0.3]].map(([x, l, a]) =>
      forme(tour([[0, 0], [0.018, 0.007], [0.019, l * 0.48], [0, l]], 12, 3), fur.clair, [x, -ry * 0.84, rz * 0.24], [PI - 0.32, 0, a], [1, 1, 0.72]),
    ),
    { contour: 0.0034 },
  ));
  return g;
}

/** Queue courte et touffue de blaireau : poivre-et-sel à la racine, bout blanc crème. */
export function creerQueueBlaireau(fur) {
  const c = new THREE.CatmullRomCurve3([
    [0, 0.01, 0],
    [0, -0.01, -0.06],
    [0.01, -0.02, -0.135],
    [0.015, 0.005, -0.19],
  ].map(V));
  const geo = new THREE.TubeGeometry(c, 26, 0.056, 16, false);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const ctr = new THREE.Vector3();
  const vec = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const u = Math.min(1, Math.max(0, uv.getX(i)));
    c.getPointAt(u, ctr);
    vec.fromBufferAttribute(pos, i).sub(ctr);
    const k = 0.62 + Math.sin(Math.pow(u, 0.75) * PI * 0.94) * 0.56;
    // Légèrement aplatie verticalement comme une queue de blaireau
    pos.setXYZ(i, ctr.x + vec.x * k * 1.08, ctr.y + vec.y * k * 0.78, ctr.z + vec.z * k);
  }
  geo.computeVertexNormals();
  const map = peinte(`queue_blaireau|${fur.principal}`, 256, 64, (x) => {
    const gr = x.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, fur.bande);
    gr.addColorStop(0.28, fur.principal);
    gr.addColorStop(0.66, fur.principal);
    gr.addColorStop(0.84, fur.clair);
    gr.addColorStop(1, fur.clair);
    x.fillStyle = gr;
    x.fillRect(0, 0, 256, 64);
  });
  const g = new THREE.Group();
  g.add(createSculptMesh(geo, createVillageMaterial({ map }), { outline: 0.0052 }));
  const bout = createSculptMesh(boule(0.038, 14, 10), createVillageMaterial({ color: fur.clair }), { outline: 0.0046 });
  bout.scale.set(1.05, 0.78, 1);
  bout.position.copy(c.getPoint(1));
  g.add(bout);
  return g;
}

/** Chaussons de feutre à carreaux, col de mouton : il est chez lui. */
export function creerChaussureEmile({ y = 1, xz = 1 } = {}) {
  const empeigne = boule(1, 24, 14);
  const p = empeigne.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-0.42, p.getY(i)));
  empeigne.computeVertexNormals();
  const m = fondre([
    forme(empeigne, BORDEAUX, [0, 0.008, 0.004], [0, 0, 0], [0.059, 0.038, 0.076]),
    // Deux bandes croisées, pour les carreaux
    ...[-0.02, 0.02].map((x) => forme(boule(1, 18, 10), '#D9A95A', [x, 0.0095, 0.004], [0, 0, 0], [0.0055, 0.0375, 0.0735])),
    forme(boule(1, 18, 10), '#D9A95A', [0, 0.0095, 0.042], [0, 0, 0], [0.0508, 0.032, 0.0055]),
    forme(anneau(0.043, 0.0145, 10, 24), CREME, [0, 0.034, -0.014], couche),
    forme(fut(1, 1, 0.014, 28), '#C8A574', [0, -0.007, 0.003], [0, 0, 0], [0.062, 1, 0.078]),
  ], { contour: 0.0048 });
  m.scale.set(xz, Math.max(0.75, y), xz);
  return m;
}

// ---------------------------------------------------------------- salopette & casque
/** Un panneau de toile posé sur le torse, entre deux angles et deux hauteurs, bombé de `ep(u, v)`. */
function panneau(a0, a1, h0, h1, ep, nu = 12, nv = 8) {
  const [pos, idx] = [[], []];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      pos.push(...face(h0 + ((h1 - h0) * j) / nv, a0 + ((a1 - a0) * i) / nu, ep(i / nu, j / nv)));
      if (i < nu && j < nv) {
        const k = j * (nu + 1) + i;
        idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // `fondre` réunit des formes qui ont toutes des uv
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Un ruban plat qui suit `pts` et vrille de `tours` demi-tours : la bande d'une cassette. */
function ruban(pts, tours, large = 0.0085, n = 44) {
  const c = new THREE.CatmullRomCurve3(pts.map(V));
  const [pos, idx] = [[], []];
  const [t, l, e] = [V([0, 0, 0]), V([0, 0, 0]), V([0, 0, 0])];
  for (let i = 0; i <= n; i++) {
    const p = c.getPoint(i / n);
    c.getTangent(i / n, t);
    l.crossVectors(t, V([0, 0, 1])).normalize().applyAxisAngle(t, tours * PI * (i / n));
    e.crossVectors(t, l).normalize();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(...p.clone().addScaledVector(l, a * large).addScaledVector(e, b * 0.0016).toArray());
    if (i < n) for (let k = 0; k < 4; k++) {
      const [q, r] = [i * 4 + k, i * 4 + ((k + 1) % 4)];
      idx.push(q, r, r + 4, q, r + 4, q + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** La cassette que la machine 4 vient de mâcher : elle dépasse de la poche, sa bande pend. */
function cassetteMachee() {
  const [x, y, z] = [-0.008, 0.142, 0.172];
  const r = [-0.16, 0.04, -0.14];
  return [
    forme(boite(0.124, 0.078, 0.024), PLASTIQUE, [x, y, z], r),
    forme(boite(0.096, 0.036, 0.026), CREME, [x + 0.002, y + 0.012, z - 0.001], r),
    ...[-1, 1].map((s) => forme(fut(0.0115, 0.0115, 0.028, 16), PLASTIQUE, [x + s * 0.024, y + 0.012 - s * 0.0034, z], [PI / 2 - 0.16, 0, -0.14])),
    // Sort du haut, fait une boucle molle, puis pend devant la jambe
    forme(ruban([[0.034, 0.166, 0.166], [0.062, 0.192, 0.176], [0.094, 0.176, 0.186], [0.092, 0.128, 0.2], [0.07, 0.084, 0.21], [0.088, 0.036, 0.206], [0.076, -0.014, 0.194], [0.092, -0.058, 0.18]], 1.6), BANDE),
  ];
}

export const TENUE_CABINE_EMILE = {
  id: 'cabine_emile',
  nom: 'Projectionniste de cabine',
  // Manches roulées au coude : l'avant-bras sombre détache les gants blancs
  manche: { c: CHEMISE, poignet: '#D9BE8C', l: 0.56 },
  bas: { c: OLIVE, l: 0.84, revers: OLIVE_CLAIR },
  peindre(x) {
    // Chemise à fines rayures
    fond(x, CHEMISE);
    x.fillStyle = 'rgba(162,54,69,.2)';
    for (let i = 0; i < W; i += 32) x.fillRect(i, 0, 6, H);
    // Bas de la salopette, tout autour
    x.fillStyle = OLIVE;
    x.fillRect(0, yc(0.142), W, H);
    // Bavette, dos, bretelles croisées derrière
    plein(x, OLIVE, [[CX - 138, yc(0.236)], [CX + 138, yc(0.236)], [CX + 176, H], [CX - 176, H]]);
    for (const b of [0, W]) {
      plein(x, OLIVE, [[b - 118, yc(0.192)], [b + 118, yc(0.192)], [b + 200, yc(0.13)], [b - 200, yc(0.13)]]);
      for (const s of [-1, 1]) trait(x, OLIVE_FONCE, 44, [[b + s * 74, yc(0.186)], [b + s * 168, 0]]);
      trait(x, FIL, 4, [[b - 108, yc(0.184)], [b + 108, yc(0.184)]]);
    }
    for (const s of [-1, 1]) trait(x, OLIVE_FONCE, 44, [[CX + s * 104, yc(0.236)], [CX + s * 132, 0]]);
    // Coutures
    trait(x, OLIVE_FONCE, 7, [[CX - 176, yc(0.142)], [CX - 138, yc(0.236)], [CX + 138, yc(0.236)], [CX + 176, yc(0.142)]]);
    trait(x, OLIVE_FONCE, 7, [[CX + 176, yc(0.142)], [W, yc(0.142)]]);
    trait(x, OLIVE_FONCE, 7, [[0, yc(0.142)], [CX - 176, yc(0.142)]]);
    x.setLineDash([12, 12]);
    trait(x, FIL, 4, [[CX - 122, yc(0.227)], [CX + 122, yc(0.227)]]);
    x.setLineDash([]);
    // Usée aux hanches, et une pièce cousue
    x.fillStyle = 'rgba(255,240,196,.13)';
    for (const [px, h, rx] of [[CX - 210, 0.07, 60], [CX + 230, 0.09, 52]]) {
      x.beginPath();
      x.ellipse(px, yc(h), rx, 30, 0, 0, 7);
      x.fill();
    }
    x.fillStyle = OLIVE_CLAIR;
    x.fillRect(CX - 268, yc(0.1), 74, 62);
    x.setLineDash([9, 8]);
    x.strokeStyle = FIL;
    x.lineWidth = 4;
    x.strokeRect(CX - 262, yc(0.1) + 6, 62, 50);
    x.setLineDash([]);
  },
  relief: () => {
    // La grande poche du ventre, ouverte en haut : elle bâille sur la cassette
    const bombe = (u, v) => 0.004 + 0.03 * Math.sin(PI * Math.min(1, Math.max(0, u))) ** 0.7 * (0.35 + 0.65 * v);
    const bord = (v) => etapes(16, (u) => face(0.03 + 0.09 * v, -36 + 72 * u, bombe(u, v)));
    return [
      ...colRabattu(CHEMISE),
      forme(panneau(-36, 36, 0.03, 0.12, bombe), OLIVE_CLAIR),
      forme(tube(bord(1), 0.0068, 30), OLIVE_FONCE),
      forme(tube(bord(0), 0.0046, 30), OLIVE_FONCE),
      ...[-1, 1].map((s) => forme(tube(etapes(8, (v) => face(0.03 + 0.09 * v, s * 36, 0.004)), 0.0046, 14), OLIVE_FONCE)),
      ...cassetteMachee(),
      // Boucles des bretelles
      ...[-1, 1].map((s) => forme(boite(0.036, 0.026, 0.01), METAL, face(0.232, s * 38, 0.004), [-0.3, s * 38 * DEG, 0])),
    ];
  },
  coiffe: () => creerCasque(),
};

/** Télécommande de cabine, claire et trapue, à trois gros boutons : de loin, elle ne passe pas pour un téléphone. */
export const TELECOMMANDE_VHS = {
  formes: () => [
    forme(boite(0.092, 0.156, 0.03), '#E9D9B2', [0, 0.052, 0]),
    forme(boite(0.074, 0.022, 0.012), PLASTIQUE, [0, 0.112, 0.012]),
    forme(boule(0.01, 12, 8), '#E84A43', [0, 0.133, 0]),
    // PLAY, STOP, TRACKING
    ...[['#4EB572', 0.081], ['#E2534B', 0.046], ['#F2B53A', 0.011]].map(([c, y]) => forme(boite(0.06, 0.024, 0.022), c, [0, y, 0.013])),
  ],
  pose: [0, -0.02, 0.04],
  tourne: [0.35, -0.18, 0.12],
};
