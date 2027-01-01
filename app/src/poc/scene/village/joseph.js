/**
 * Joseph, le serpent : marin pêcheur, intello de la pêche et grand ami de Lazare (29/12).
 * Très gentil, il zozote (`i18n/repliquesPnj.ts`). Ni bras ni jambes : il est lové au sol et tient sa canne
 * du bout de la queue. Espèce, tenue et canne réservées, comme les autres PNJ.
 * Repères : le bas du crâne (tête), le bassin (torse), le sol (anneaux), le bout de la queue (canne).
 */
import * as THREE from 'three';
import { anneau, boule, fondre, forme, fut, tige, tour } from './fonte.js';
import { face, fond, H, plein, trait, W, yc } from './tenuesCommunes.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

const PI = Math.PI;
const DEG = PI / 180;
const CX = W / 2;
const V = (p) => new THREE.Vector3(...p);
const tube = (pts, r, n = 28) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V)), n, r, 8, false);
const etapes = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const couche = [PI / 2, 0, 0];

const ECRU = '#FFF6E2';
const MAILLE = '#E2D0AC';
const KAKI = '#C99F52';
const KAKI_FONCE = '#9C7434';
const ROUGE = '#D9483F';
const ECAILLE = '#8A4B2C';
const CORAIL = '#E2675A';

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

/** Selle de serpent : un losange arrondi, foncé, au cœur clair. */
function selle(x, cx, cy, rx, ry, fur) {
  for (const [k, ton] of [[1, fur.motif], [0.5, fur.coeur]]) {
    x.fillStyle = ton;
    x.beginPath();
    x.moveTo(cx - rx * k, cy);
    x.quadraticCurveTo(cx - rx * k * 0.35, cy - ry * k * 0.75, cx, cy - ry * k);
    x.quadraticCurveTo(cx + rx * k * 0.35, cy - ry * k * 0.75, cx + rx * k, cy);
    x.quadraticCurveTo(cx + rx * k * 0.35, cy + ry * k * 0.75, cx, cy + ry * k);
    x.quadraticCurveTo(cx - rx * k * 0.35, cy + ry * k * 0.75, cx - rx * k, cy);
    x.fill();
  }
}

// ---------------------------------------------------------------- tête
/** Le crâne : u = 0,5 devant. Des selles sur la nuque, la mâchoire claire. */
export const peauTeteSerpent = (fur) => peinte(`tete|${fur.principal}`, 1024, 512, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, fur.principal);
  g.addColorStop(0.76, fur.principal);
  g.addColorStop(0.84, fur.clair);
  x.fillStyle = g;
  x.fillRect(0, 0, 1024, 512);
  for (const u of [-1, 1]) {
    // La nuque est à cheval sur le raccord
    for (const [cy, r] of [[150, 1], [262, 1.1], [368, 0.9]]) selle(x, 512 + u * 512, cy, 104 * r, 46 * r, fur);
    selle(x, 512 + u * 300, 206, 52, 30, fur);
    selle(x, 512 + u * 318, 318, 58, 32, fur);
  }
});

/** Tête large aux joues, basse au front : un triangle très arrondi. Le crâne et le masque du visage passent par ici. */
export function sculpterTeteSerpent(geo) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const m = Math.exp(-(((p.getY(i) - 0.13) / 0.1) ** 2));
    p.setX(i, p.getX(i) * (1 + 0.11 * m));
    p.setZ(i, p.getZ(i) * (1 + 0.05 * m));
  }
}

/** Le museau : dessus vert, dessous crème, la limite suit la bouche. */
export const peauMuseauSerpent = (fur) => peinte(`museau|${fur.principal}`, 32, 256, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, fur.principal);
  g.addColorStop(0.55, fur.principal);
  g.addColorStop(0.62, fur.clair);
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 256);
});

/** Deux narines, et la langue fourchue qui dépasse toujours un peu. Origine : le centre du museau. */
export function creerMufleSerpent(fur, [rx, ry, rz]) {
  const g = new THREE.Group();
  g.name = 'mufle_serpent';
  const sur = (x, y, d = 0) => [x, y, rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2)) + d];
  g.add(fondre([-1, 1].map((s) => forme(boule(0.0075, 10, 8), fur.narine, sur(s * 0.026, ry * 0.2, -0.001), [-0.2, 0, s * 0.5], [0.75, 1.15, 0.5])), { contour: 0, ombre: false }));
  const langue = new THREE.Group();
  langue.name = 'langue';
  langue.position.set(0, -ry * 0.4, rz * 0.8);
  langue.add(fondre([
    forme(tube([[0, 0, 0], [0, -0.003, 0.028], [0, -0.014, 0.05]], 0.0088, 14), fur.langue, [0, 0, 0], [0, 0, 0], [1.25, 0.6, 1]),
    ...[-1, 1].map((s) => forme(tube([[0, -0.0075, 0.047], [s * 0.009, -0.013, 0.064], [s * 0.021, -0.014, 0.078]], 0.0052, 12), fur.langue)),
    ...[-1, 1].map((s) => forme(boule(0.0052, 8, 6), fur.langue, [s * 0.021, -0.014, 0.078])),
  ], { contour: 0.0026, ombre: false }));
  g.add(langue);
  return { mufle: g, langue };
}

/** Lunettes rondes d'écaille. Il n'a pas d'oreilles : un cordon passe derrière la nuque. */
export function creerLunettesSerpent() {
  const m = fondre([
    ...[-1, 1].flatMap((s) => [
      forme(anneau(0.066, 0.0088, 10, 40), ECAILLE, [s * 0.089, 0, 0.012], [0, s * 0.3, 0]),
      // Reflet du verre
      ...[[-0.026, 0.03, 0.017], [-0.036, 0.013, 0.006]].map(([x, y, l]) =>
        forme(tige(0.0034, l, 4, 8), '#FFFFFF', [s * 0.089 + x, y, 0.018 - s * x * 0.3], [0, s * 0.3, -0.72])),
      forme(tube([[s * 0.151, 0.012, -0.012], [s * 0.212, 0.012, -0.06], [s * 0.262, 0.004, -0.15]], 0.0072), ECAILLE),
      forme(boule(0.0115, 10, 8), CORAIL, [s * 0.262, 0.004, -0.152]),
    ]),
    forme(tube([[-0.028, 0.012, 0.028], [0, 0.021, 0.034], [0.028, 0.012, 0.028]], 0.0085), ECAILLE),
    forme(tube([[-0.264, 0.004, -0.152], [-0.287, -0.034, -0.246], [-0.262, -0.07, -0.35], [-0.186, -0.1, -0.45], [0, -0.118, -0.508], [0.186, -0.1, -0.45], [0.262, -0.07, -0.35], [0.287, -0.034, -0.246], [0.264, 0.004, -0.152]], 0.0066, 60), CORAIL),
  ], { contour: 0.003 });
  m.position.set(0, 0.204, 0.246);
  m.name = 'lunettes_joseph';
  return m;
}

// ---------------------------------------------------------------- corps
/**
 * Un morceau de corps le long d'une courbe : dos à motifs, ventre crème.
 * `rayon(u)`, `debut` et `fin` : la part de la peau qu'il occupe ; `dos` : de quel côté est le dos.
 */
function boyau(pts, rayon, { n = 60, c = 18, debut = 0, fin = 1, dos = [0, 1, 0] }) {
  const courbe = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal');
  const [pos, nor, uv, idx] = [[], [], [], []];
  const haut = V(dos);
  const [p, t, cote, axe, r] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3());
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    courbe.getPointAt(u, p);
    courbe.getTangentAt(u, t);
    cote.crossVectors(haut, t).normalize();
    axe.crossVectors(t, cote);
    const k = rayon(u);
    for (let j = 0; j <= c; j++) {
      const a = (j / c) * PI * 2 - PI / 2;
      r.copy(cote).multiplyScalar(Math.cos(a)).addScaledVector(axe, Math.sin(a));
      pos.push(p.x + r.x * k, p.y + r.y * k, p.z + r.z * k);
      nor.push(r.x, r.y, r.z);
      uv.push(debut + (fin - debut) * u, j / c);
      if (i < n && j < c) {
        const q = i * (c + 1) + j;
        idx.push(q, q + 1, q + c + 1, q + 1, q + c + 2, q + c + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** La peau déroulée : v = 0,5 sur le dos, 0 et 1 sous le ventre. */
const peau = (fur) => peinte(`peau|${fur.principal}`, 2048, 256, (x) => {
  x.fillStyle = fur.principal;
  x.fillRect(0, 0, 2048, 256);
  x.fillStyle = fur.clair;
  x.fillRect(0, 0, 2048, 30);
  x.fillRect(0, 226, 2048, 30);
  for (let i = 0; i < 19; i++) {
    const cx = 60 + i * 107;
    selle(x, cx, 128, 40, 44, fur);
    x.fillStyle = fur.motif;
    for (const y of [54, 202]) {
      x.beginPath();
      x.ellipse(cx + 53, y, 13, 9, 0, 0, 7);
      x.fill();
    }
  }
});

/** Où la queue quitte le sol. */
const RACINE = [-0.352, 0.092, 0.092];
/** Où passe la canne, par rapport à la racine. */
const PRISE = [0.012, 0.19, 0.004];

/**
 * Le corps lové et la queue. `anneaux` se pose au sol ; `queue` pivote à sa racine ; la canne va dans `prise`.
 * `animer` passe après l'animation commune : il ondule, darde la langue et salue de la queue.
 */
export function creerCorpsSerpent(fur) {
  const mat = createVillageMaterial({ map: peau(fur) });
  const TOURS = 2.05;
  const fin = 250;
  const spire = etapes(40, (u) => {
    const a = (fin - (1 - u) * TOURS * 360) * DEG;
    // Le départ se cache au milieu, sous le gilet
    const r = 0.018 + 0.074 * THREE.MathUtils.smoothstep(u, 0, 0.17) + 0.086 * THREE.MathUtils.smoothstep(u, 0, 0.62);
    return [Math.sin(a) * r, Math.max(0, 0.232 - u * TOURS * 0.128) + 0.076 * THREE.MathUtils.smoothstep(u, 0.35, 0.9), Math.cos(a) * r];
  });
  const sortie = [[-0.232, 0.066, -0.012], [-0.298, 0.056, 0.04], [-0.336, 0.062, 0.075], RACINE];
  const anneaux = createSculptMesh(
    boyau([...spire, ...sortie], (u) => (0.082 - 0.03 * THREE.MathUtils.smoothstep(u, 0.55, 1)) * Math.sqrt(Math.min(1, u / 0.05)), { n: 150, c: 20, debut: 0, fin: 0.82 }),
    mat, { outline: 0.0058 },
  );
  anneaux.name = 'anneaux';
  // Comble le milieu des anneaux, sous le gilet
  const coeur = createSculptMesh(boule(0.128, 20, 14), createVillageMaterial({ color: fur.principal }), { outline: 0, castShadow: false });
  coeur.position.set(0, 0.2, 0);
  anneaux.add(coeur);

  const queue = new THREE.Group();
  queue.name = 'queue_serpent';
  queue.position.set(...RACINE);
  const [px, py, pz] = PRISE;
  // Elle monte, s'enroule une fois et demie autour de la canne, et le bout rebique
  const enroule = etapes(18, (u) => {
    const a = (-150 + u * 560) * DEG;
    const r = 0.04 - 0.006 * u;
    return [px + Math.sin(a) * r, py - 0.055 + u * 0.115, pz + Math.cos(a) * r];
  });
  queue.add(createSculptMesh(
    boyau([[0, -0.018, -0.004], [-0.014, 0.03, 0.012], [-0.03, 0.085, -0.008], ...enroule, [px + 0.075, py + 0.085, pz + 0.045], [px + 0.1, py + 0.12, pz + 0.05]],
      (u) => 0.05 * (1 - 0.62 * u ** 0.75) * Math.sqrt(Math.max(0.0001, 1 - Math.max(0, (u - 0.9) / 0.1) ** 2)),
      { n: 90, c: 14, debut: 0.82, fin: 1, dos: [-0.55, 0.12, 0.8] }),
    mat, { outline: 0.0046 },
  ));
  const genou = createSculptMesh(boule(0.0515, 18, 14), createVillageMaterial({ color: fur.principal }), { outline: 0.0046 });
  queue.add(genou);
  const prise = new THREE.Group();
  prise.position.set(...PRISE);
  queue.add(prise);

  let avant = 0;
  let salut = 0;
  let sommeil = 0;
  return {
    anneaux, queue, prise,
    animer({ bassin, torse, tete, objetPivot }, langue, anim, t) {
      const dt = Math.min(0.1, Math.max(0, t - avant));
      avant = t;
      salut += ((anim === 'saluer' ? 1 : 0) - salut) * (dt ? 1 - Math.exp(-dt * 9) : 1);
      // La sieste (`dort`) : il s'affaisse sur ses anneaux, respire lentement, et la langue pend
      sommeil += ((anim === 'dort' ? 1 : 0) - sommeil) * (dt ? 1 - Math.exp(-dt * 5) : 1);
      const souffle = Math.sin(t * 1.5) * sommeil;
      // Il ondule : le buste part d'un côté, la tête se rattrape de l'autre
      const s = Math.sin(t * 1.15) * (1 - 0.92 * sommeil);
      const v = Math.sin(t * 5.2) * salut;
      torse.rotation.z += (s * 2.6 + v * 7) * DEG;
      torse.rotation.x += Math.sin(t * 0.8) * 1.4 * DEG;
      tete.position.x += -(s * 0.006 + v * 0.016);
      tete.rotation.z += -(s * 3.4 + v * 11) * DEG;
      torse.rotation.z += 15 * sommeil * DEG;
      torse.rotation.x += (13 + souffle * 2) * sommeil * DEG;
      tete.rotation.z += 17 * sommeil * DEG;
      tete.rotation.x += (13 - souffle * 2.5) * sommeil * DEG;
      if (anim === 'marche' || anim === 'danser') bassin.rotation.z *= 0.5;
      // La canne se lève pour dire bonjour
      queue.rotation.set((Math.sin(t * 0.9) * 1.6 - salut * 5) * DEG, 0, (Math.sin(t * 1.15 - 0.7) * 2 + salut * (9 + Math.sin(t * 6.4) * 9)) * DEG);
      objetPivot.rotation.set(7 * DEG, 0, 7 * DEG);
      // Deux petits coups de langue, toutes les quatre secondes environ ; elle s'agite quand il salue
      const c = (t * 0.27) % 1;
      const coup = c < 0.14 && anim !== 'dort' ? Math.abs(Math.sin((c / 0.14) * PI * 2)) : 0;
      langue.scale.set(1, 1, 0.52 + 0.62 * Math.max(coup, salut * 0.6 * Math.abs(Math.sin(t * 5))));
      langue.rotation.x = Math.sin(t * 22) * 0.16 * coup;
    },
  };
}

// ---------------------------------------------------------------- tenue
/** Grosses côtes tricotées, dans le sens de la hauteur. */
const cotes = () => {
  const t = peinte('cotes', 32, 8, (x) => {
    const g = x.createLinearGradient(0, 0, 32, 0);
    for (const [u, c] of [[0, '#B4B4B4'], [0.25, '#FFFFFF'], [0.72, '#FFFFFF'], [1, '#B4B4B4']]) g.addColorStop(u, c);
    x.fillStyle = g;
    x.fillRect(0, 0, 32, 8);
  });
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(44, 1);
  return t;
};

/** Bonnet de marin roulotté, une mouche de pêche piquée dessus. */
const bonnet = () => {
  const g = new THREE.Group();
  const laine = fondre([
    forme(tour([[0.19, -0.09], [0.203, -0.05], [0.196, 0.008], [0.168, 0.066], [0.105, 0.108], [0, 0.122]], 44, 4), ROUGE),
    forme(anneau(0.197, 0.0285, 12, 48), '#C23A33', [0, -0.078, 0], couche, [1, 1, 1.25]),
  ], { contour: 0.0052 });
  laine.material.map = cotes();
  g.add(laine);
  g.add(fondre([
    forme(tour([[0, 0], [0.0125, 0.012], [0.0145, 0.036], [0, 0.066]], 12, 3), '#6FB7D6', [-0.104, -0.075, 0.194], [0.2, -0.5, 0.5], [1, 1, 0.45]),
    forme(tour([[0, 0], [0.01, 0.01], [0.0115, 0.028], [0, 0.05]], 12, 3), '#F2BC3C', [-0.1, -0.077, 0.199], [0.2, -0.5, -0.15], [1, 1, 0.45]),
    forme(boule(0.0115, 10, 8), '#4A332A', [-0.102, -0.076, 0.2]),
    forme(new THREE.TorusGeometry(0.0125, 0.003, 6, 16, PI * 1.25), '#AEB8C4', [-0.094, -0.089, 0.203], [0, -0.45, 2.6]),
  ], { contour: 0.0028 }));
  return g;
};

/** Poche à soufflet du gilet, avec son rabat. */
const pocheGilet = (h, a, l = 0.066) => {
  const r = [0, a * DEG, 0];
  return [
    forme(new THREE.CapsuleGeometry(0.016, l - 0.032, 6, 14), KAKI, face(h, a, 0.004), [0, a * DEG, PI / 2], [1.5, 1, 0.72]),
    forme(tige(0.0085, l - 0.014), KAKI_FONCE, face(h + 0.02, a, 0.013), [0, a * DEG, PI / 2], [1, 1, 0.62]),
    forme(boule(0.0055, 8, 6), ECRU, face(h + 0.0165, a, 0.02), r, [1, 1, 0.5]),
  ];
};

export const TENUE_PECHEUR = {
  id: 'pecheur', nom: 'Pêcheur',
  /** Un pull irlandais, sous un gilet à poches sans emmanchures : c'est du sur-mesure. */
  peindre(x) {
    fond(x, ECRU);
    // Torsades
    for (const [cx, l] of [[CX, 17], [CX - 64, 9], [CX + 64, 9]]) {
      for (const s of [-1, 1]) {
        trait(x, MAILLE, l > 10 ? 9 : 5, etapes(60, (u) => [cx + s * Math.sin(u * PI * 9) * l, u * H]));
      }
    }
    for (const d of [-32, 32]) trait(x, MAILLE, 4, [[CX + d, 0], [CX + d, H]]);
    const bord = (s) => [[CX + s * 74, 0], [CX + s * 92, yc(0.24)], [CX + s * 104, yc(0.14)], [CX + s * 112, yc(0.03)]];
    for (const s of [-1, 1]) {
      plein(x, KAKI, [...bord(s), [CX + s * (W / 2), yc(0.03)], [CX + s * (W / 2), 0]]);
      trait(x, KAKI_FONCE, 13, bord(s));
      // Empiècement d'épaule
      trait(x, KAKI_FONCE, 5, [[CX + s * 92, yc(0.232)], [CX + s * (W / 2), yc(0.232)]]);
    }
    for (const s of [-1, 1]) trait(x, KAKI_FONCE, 13, [[CX + s * 112, yc(0.034)], [CX + s * (W / 2), yc(0.034)]]);
    // Grande poche de dos, à cheval sur le raccord
    for (const s of [-1, 1]) {
      const b = CX + s * (W / 2);
      trait(x, KAKI_FONCE, 6, [[b, yc(0.176)], [b - s * 122, yc(0.176)], [b - s * 122, yc(0.066)], [b, yc(0.066)]]);
      trait(x, KAKI_FONCE, 11, [[b, yc(0.152)], [b - s * 122, yc(0.152)]]);
    }
    // Côtes du bas du pull
    x.fillStyle = MAILLE;
    for (let i = 0; i < 64; i++) x.fillRect(i * 16, yc(0.026), 6, H);
  },
  relief: () => [
    // Col roulé
    forme(anneau(0.083, 0.026, 12, 36), ECRU, [0, 0.302, -0.006], couche, [1.04, 1.04, 1.05]),
    forme(anneau(0.08, 0.021, 12, 36), ECRU, [0, 0.334, -0.006], couche, [1.06, 1.08, 1.05]),
    ...pocheGilet(0.088, 52), ...pocheGilet(0.088, -52),
    ...pocheGilet(0.182, 50, 0.056),
    // Son carnet de relevés et un crayon, dans la poche du haut
    forme(new THREE.BoxGeometry(0.052, 0.062, 0.013), '#3F6E8C', face(0.196, -47, 0.009), [-0.14, -47 * DEG, 0.07]),
    forme(new THREE.BoxGeometry(0.046, 0.058, 0.009), '#FFFDF4', face(0.2, -47, 0.009), [-0.14, -47 * DEG, 0.07]),
    ...pocheGilet(0.166, -50, 0.062),
    forme(tige(0.0052, 0.05), '#F2BC3C', face(0.212, -66, 0.006), [-0.12, -66 * DEG, -0.12]),
    // Un leurre pend à la poche d'en face
    forme(tige(0.0022, 0.016), '#AEB8C4', face(0.148, 50, 0.019), [0, 0, 0]),
    forme(boule(0.0115, 12, 10), ROUGE, face(0.131, 50, 0.02), [0, 50 * DEG, 0], [0.9, 1.15, 0.8]),
    forme(boule(0.0112, 12, 10), '#FFFDF6', face(0.119, 50, 0.02), [0, 50 * DEG, 0], [0.8, 1.2, 0.75]),
  ],
  coiffe: bonnet,
};

const brin = [[0, -0.17, 0], [0, 0.12, 0], [-0.004, 0.42, 0.012], [-0.012, 0.66, 0.062], [-0.02, 0.83, 0.17]];
/** Le bout de la canne, d'où part la ligne. */
export const BOUT_CANNE = brin.at(-1);

/** Canne en bambou, sans moulinet. Le bouchon pend au bout. Origine : là où la queue la serre. */
export const CANNE_BAMBOU = {
  /** `nue` : sans ligne ni bouchon. Le joueur a la même, sa ligne est vivante (`monde/peche.ts`). */
  formes: (nue = false) => {
    const c = new THREE.CatmullRomCurve3(brin.map(V));
    const noeuds = [0.1, 0.33, 0.47, 0.6, 0.72, 0.83, 0.92];
    const bouts = [0, ...noeuds, 1];
    const r = (u) => 0.0125 - 0.0075 * u;
    return [
      ...bouts.slice(1).map((b, i) => forme(tube(etapes(6, (u) => c.getPoint(bouts[i] + (b - bouts[i]) * u).toArray()), r((bouts[i] + b) / 2), 10), i % 2 ? '#D8B453' : '#CDA544')),
      ...noeuds.map((u) => forme(boule(r(u) * 1.28, 10, 8), '#A67C2B', c.getPoint(u).toArray(), [0, 0, 0], [1, 0.62, 1])),
      forme(boule(0.0135, 12, 8), '#A67C2B', brin[0]),
      // Ligature de fil rouge, sous la prise
      ...[-0.115, -0.103, -0.091].map((y) => forme(anneau(0.0128, 0.0042, 6, 16), CORAIL, [0, y, 0], couche)),
      // Ligne et bouchon
      ...(nue ? [] : [
      forme(tube([brin.at(-1), [-0.021, 0.66, 0.177], [-0.021, 0.5, 0.177]], 0.0017, 12), '#F7F1E2'),
      forme(boule(0.0205, 16, 12), '#33908C', [-0.021, 0.49, 0.177]),
      forme(boule(0.0207, 16, 8), '#FFFDF6', [-0.021, 0.484, 0.177], [0, 0, 0], [0.99, 0.72, 0.99]),
      forme(fut(0.0035, 0.0035, 0.045, 8), '#FFFDF6', [-0.021, 0.47, 0.177]),
      ]),
    ];
  },
  pose: [0, 0, 0],
};
