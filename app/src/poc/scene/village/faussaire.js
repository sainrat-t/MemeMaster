/**
 * Le canard faussaire : le méchant du jeu (01/01). Il imprime de faux timbres, avec un canard à la place du flamant.
 * Un colvert en long manteau prune, doublé de faux timbres, avec des gants moutarde et de fines moustaches sur le bec.
 * Il n'est encore nulle part au village : on le voit seulement dans /lab/villageois.
 * Espèce, tenue et timbres réservés, comme les autres PNJ.
 * Repères : le bas du crâne (tête), le bassin (torse), la paume (objets).
 */
import * as THREE from 'three';
import { anneau, boule, fondre, forme, fut, tige, tour } from './fonte.js';
import { bouton, colRond, face, fond, H, plein, trait, W, yc } from './tenuesCommunes.js';
import { createSculptMesh, createVillageMaterial } from './villageMaterials.js';

const PI = Math.PI;
const DEG = PI / 180;
const CX = W / 2;
const V = (p) => new THREE.Vector3(...p);
const tube = (pts, r, n = 32, ferme = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V), ferme), n, r, 8, ferme);
const etapes = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const lisse = THREE.MathUtils.smoothstep;

const PRUNE = '#62406B';
const PRUNE_FONCE = '#46294F';
const DOUBLURE = '#F3E3C3';
const MOUTARDE = '#DDA63F';
const LAITON = '#E2B04A';
const GANT = '#E3A93A';
const GANT_BORD = '#B9802A';
/** Les canards de ses faux timbres : jaunes, puis roses pour imiter le flamant. Les mêmes que dans `colis3d.ts`. */
export const TONS_CANARD = ['#FFD95C', '#FFB9C8'];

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

// ---------------------------------------------------------------- faux timbre
/** Un faux timbre, centré en 0 : le canard de `colis3d.ts`. `l` : sa largeur. */
function fauxTimbre(x, l, teinte, canard) {
  const k = l / 112;
  x.save();
  x.scale(k, k);
  x.fillStyle = '#FFFFFF';
  x.fillRect(-56, -70, 112, 140);
  // Dentelure : des encoches sur tout le bord
  x.fillStyle = '#B99A74';
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    x.beginPath();
    x.arc(s * 57, -64 + i * 16, 5, 0, 7);
    x.fill();
  }
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    x.beginPath();
    x.arc(-48 + i * 16, s * 71, 5, 0, 7);
    x.fill();
  }
  x.fillStyle = teinte;
  x.fillRect(-43, -57, 86, 114);
  x.fillStyle = canard;
  x.beginPath();
  x.ellipse(-4, 16, 32, 19, 0, 0, 7);
  x.arc(14, -14, 17, 0, 7);
  x.fill();
  x.beginPath();
  x.moveTo(-32, 14);
  x.lineTo(-42, -6);
  x.lineTo(-16, 4);
  x.fill();
  x.fillStyle = '#F08A2C';
  x.beginPath();
  x.ellipse(35, -10, 11, 6, 0.1, 0, 7);
  x.fill();
  x.fillStyle = '#2D242A';
  x.beginPath();
  x.arc(19, -19, 3.6, 0, 7);
  x.fill();
  x.restore();
}
const TEINTES_TIMBRE = ['#3A7C8C', '#B8475C', '#6454A8', '#3C8A5E'];

const texTimbre = (i) => peinte(`timbre|${i}`, 256, 320, (x) => {
  x.translate(128, 160);
  fauxTimbre(x, 256, TEINTES_TIMBRE[i], TONS_CANARD[i % 3 ? i % 2 : 0]);
});

/** La doublure du manteau : des faux timbres cousus en rangs, prêts à vendre. */
const texDoublure = () => peinte('doublure', 512, 1024, (x) => {
  x.fillStyle = DOUBLURE;
  x.fillRect(0, 0, 512, 1024);
  x.strokeStyle = 'rgba(150,110,70,.35)';
  x.lineWidth = 5;
  for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) {
    x.save();
    x.translate(150 + i * 218, 110 + j * 202);
    x.rotate([0.06, -0.05, 0.02, -0.08][(i + j * 2) % 4]);
    fauxTimbre(x, 148, TEINTES_TIMBRE[(i + j * 3) % 4], TONS_CANARD[(i + j) % 2]);
    x.restore();
  }
});

// ---------------------------------------------------------------- tête
/** Vert bouteille de colvert, un peu plus clair sur le front ; blanc sous le menton, là où commence le collier. */
export const plumageTeteCanard = (fur) => peinte(`tete|${fur.principal}`, 64, 512, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, fur.reflet);
  g.addColorStop(0.5, fur.principal);
  g.addColorStop(0.9, fur.principal);
  g.addColorStop(1, fur.sombre);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 512);
});

/** Gant de cuir moutarde, assorti au gilet : une moufle, un rebord roulé, un bouton. Origine : la main. */
export function creerGantFaussaire() {
  return fondre([
    forme(boule(1, 22, 16), GANT, [0, -0.01, 0], [0, 0, 0], [0.047, 0.056, 0.037]),
    forme(tour([[0.036, 0], [0.043, 0.008], [0.053, 0.034], [0.05, 0.039], [0.034, 0.034]], 22, 3), GANT, [0, 0.022, 0], [0, 0, 0], [1, 1, 0.94]),
    forme(anneau(0.0515, 0.0068, 8, 26), GANT_BORD, [0, 0.058, 0], [PI / 2, 0, 0], [1, 0.94, 1]),
    forme(anneau(0.0395, 0.0042, 6, 24), GANT_BORD, [0, 0.0245, 0], [PI / 2, 0, 0], [1, 0.92, 1]),
    ...[-1, 1].map((s) => forme(boule(0.0075, 10, 8), '#5A3A1E', [0, 0.041, s * 0.0465], [0, 0, 0], [1, 1, 0.6])),
  ], { contour: 0.0048 });
}

/** Large bec plat, relevé au bout, et ses moustaches de vilain. */
export function creerBecCanard(fur) {
  const g = new THREE.Group();
  g.name = 'bec_canard';
  const L = 0.2;
  // [avancée, demi-largeur, demi-hauteur, hauteur du milieu]
  const coupes = [[-0.05, 0.072, 0.056, 0.002], [0, 0.07, 0.05, 0.002], [0.28, 0.068, 0.037, -0.007], [0.58, 0.082, 0.027, -0.012], [0.82, 0.087, 0.021, -0.004], [0.95, 0.066, 0.017, 0.004], [1, 0.03, 0.01, 0.007]];
  const courbes = [1, 2, 3].map((k) => new THREE.CatmullRomCurve3(coupes.map((c) => new THREE.Vector3(c[0], c[k], 0)), false, 'centripetal'));
  const en = (u) => courbes.map((c) => c.getPoint(u));
  const nu = 36;
  const nv = 28;
  const [pos, idx] = [[], []];
  for (let i = 0; i <= nu; i++) {
    const [l, h, y] = en(i / nu);
    for (let j = 0; j <= nv; j++) {
      const a = (j / nv) * PI * 2;
      // Dessous plat, dessus bombé
      const s = Math.sin(a);
      pos.push(Math.cos(a) * l.y, y.y + s * h.y * (s > 0 ? 1 : 0.42), l.x * L);
      if (i < nu && j < nv) {
        const k = i * (nv + 1) + j;
        idx.push(k, k + 1, k + nv + 2, k, k + nv + 2, k + nv + 1);
      }
    }
  }
  // Le bout, fermé
  const bout = pos.length / 3;
  pos.push(0, 0.007, L * 1.02);
  for (let j = 0; j < nv; j++) idx.push(nu * (nv + 1) + j, nu * (nv + 1) + j + 1, bout);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(createSculptMesh(geo, createVillageMaterial({ color: fur.bec }), { outline: 0.0048 }));

  // Bec du bas, en retrait
  const bas = boule(1, 22, 12);
  bas.scale(0.07, 0.02, 0.092);
  const mBas = createSculptMesh(bas, createVillageMaterial({ color: fur.becSombre }), { outline: 0.0042 });
  mBas.position.set(0, -0.024, 0.074);
  mBas.rotation.x = 0.06;
  g.add(mBas);

  // Ses deux fines moustaches, plantées au milieu du bec, pointes relevées
  const moustache = (s) => {
    const c = new THREE.CatmullRomCurve3([[s * 0.005, 0.029, 0.118], [s * 0.034, 0.03, 0.124], [s * 0.07, 0.017, 0.118], [s * 0.1, 0.022, 0.104], [s * 0.116, 0.046, 0.094], [s * 0.108, 0.064, 0.09]].map(V));
    const geo = new THREE.TubeGeometry(c, 36, 1, 8, false);
    const p = geo.attributes.position;
    const u = geo.attributes.uv;
    const o = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const t = u.getX(i);
      c.getPointAt(t, o);
      const r = 0.0098 * (1 - t) ** 0.6 * Math.min(1, 0.55 + t * 4) + 0.0016;
      p.setXYZ(i, o.x + (p.getX(i) - o.x) * r, o.y + (p.getY(i) - o.y) * r, o.z + (p.getZ(i) - o.z) * r);
    }
    geo.computeVertexNormals();
    return forme(geo, '#2A1E26');
  };
  g.add(fondre([-1, 1].map(moustache), { contour: 0, ombre: false }));
  g.add(fondre([-1, 1].map((s) => forme(boule(1, 10, 8), '#9A5E1E', [s * 0.03, 0.0385, 0.046], [0.35, s * 0.25, 0], [0.0065, 0.005, 0.013])), { contour: 0, ombre: false }));
  g.position.set(0, 0.122, 0.2);
  g.rotation.x = 0.05;
  return g;
}

/** Loupe d'horloger portée en monocle, sur l'œil gauche, et sa cordelette. */
export function creerLoupeFaussaire() {
  const R = 0.064;
  const m = fondre([
    forme(anneau(R, 0.0125, 10, 36), LAITON, [0, 0, 0]),
    forme(anneau(R + 0.001, 0.006, 8, 36), '#8E6420', [0, 0, 0.0125]),
    forme(anneau(0.011, 0.0042, 6, 14), LAITON, [R + 0.016, -0.018, 0]),
    forme(tube([[R + 0.022, -0.026, 0], [R + 0.05, -0.1, -0.035], [R + 0.03, -0.19, -0.05], [R - 0.01, -0.25, -0.04]], 0.0045, 26), '#3A2530'),
  ], { contour: 0.0034 });
  m.position.set(0.0955, 0.205, 0.219);
  m.rotation.set(-0.1, 0.44, 0);
  m.name = 'loupe_faussaire';
  return m;
}

/** Croupion blanc et deux plumes noires qui frisent : la queue du colvert. */
export function creerQueueCanard(fur) {
  const g = new THREE.Group();
  const frise = (s) => tube([[s * 0.014, 0, 0], [s * 0.022, 0.05, -0.05], [s * 0.028, 0.105, -0.058], [s * 0.032, 0.128, -0.022], [s * 0.032, 0.104, 0.002], [s * 0.03, 0.084, -0.016]], 0.0125, 26);
  g.add(fondre([
    ...[-1, 0, 1].map((s) => forme(tour([[0, -0.02], [0.034, 0], [0.036, 0.07], [0.02, 0.118], [0, 0.13]], 14, 3), s ? '#E9E1D0' : fur.clair, [s * 0.032, -0.012, 0.014], [-0.82, 0, s * -0.5], [1, 1, 0.5])),
    ...[-1, 1].flatMap((s) => [forme(frise(s), '#2B2A33'), forme(boule(0.0125, 10, 8), '#2B2A33', [s * 0.03, 0.084, -0.016])]),
  ], { contour: 0.0046 }));
  return g;
}

// ---------------------------------------------------------------- manteau
const BAS = -0.118;
const HAUT = 0.29;
/** Où le pan ouvert tient au manteau, et où s'arrête le pan fermé (degrés depuis le devant). */
const CHARNIERE = 58;
const BORD = -16;

/** Surface du manteau : posée sur le gilet, évasée sous la taille. */
const sur = (h, a, d = 0) => {
  const r = (h >= 0.07 ? face(h, 90)[0] + 0.016 : face(0.07, 90)[0] + 0.016 + ((0.07 - h) / 0.19) ** 1.15 * 0.052) + d;
  return [Math.sin(a * DEG) * r, h, Math.cos(a * DEG) * r * 0.87];
};

/** Feuille tendue entre u et v. `envers` : elle se voit de l'autre côté. */
function feuille(f, nu, nv, envers = false) {
  const [pos, uv, idx] = [[], [], []];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    pos.push(...f(i / nu, j / nv));
    uv.push(i / nu, j / nv);
    if (i < nu && j < nv) {
      const k = j * (nu + 1) + i;
      if (envers) idx.push(k, k + nu + 2, k + 1, k, k + nu + 1, k + nu + 2);
      else idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Le pan qu'il écarte : tenu à la charnière, il s'ouvre vers le dehors et montre sa doublure. */
const pan = (u, v, d = 0) => {
  const h = BAS + 0.006 + (0.236 - BAS) * v;
  const [x, , z] = sur(h, CHARNIERE);
  const l = 0.035 + 0.15 * (1 - lisse(v, 0.3, 1)) + 0.012 * Math.sin(v * 9);
  const q = u * l;
  return [x + q * 0.95 + d * 0.3, h - u * 0.008, z + q * (0.5 - 0.42 * u) + 0.012 * Math.sin(u * PI) + d];
};

/** Col relevé, ouvert devant : il monte jusqu'aux joues. */
const col = (u, v, d = 0) => {
  const a = 42 + u * 276;
  const r = 0.112 + v * 0.045 + 0.012 * v * v + d;
  const bas = 1 - Math.abs(u - 0.5) * 2;
  return [Math.sin(a * DEG) * r, 0.266 + v * (0.088 + 0.03 * lisse(bas, 0, 0.5)), Math.cos(a * DEG) * r * 0.95 - 0.006];
};

function manteau() {
  const g = new THREE.Group();
  g.name = 'manteau_faussaire';
  const A1 = 360 + BORD;
  const corps = (d) => (u, v) => sur(BAS + (HAUT - BAS) * v, CHARNIERE + (A1 - CHARNIERE) * u, d);
  const bordPan = etapes(20, (v) => pan(1, v, -0.003));
  const rangCol = etapes(28, (u) => col(u, 1));
  g.add(fondre([
    forme(feuille(corps(0), 56, 26), PRUNE),
    forme(feuille((u, v) => pan(u, v, -0.006), 12, 26, true), PRUNE),
    // Ourlets : l'épaisseur du drap
    forme(tube(etapes(30, (u) => sur(BAS, CHARNIERE + (A1 - CHARNIERE) * u, -0.003)), 0.0085, 80), PRUNE),
    forme(tube(etapes(16, (v) => sur(BAS + (HAUT - 0.03 - BAS) * v, BORD, -0.002)), 0.0085, 40), PRUNE),
    forme(tube(bordPan, 0.008, 44), PRUNE_FONCE),
    forme(tube(etapes(10, (u) => pan(u, 0, -0.003)), 0.008, 24), PRUNE_FONCE),
    ...[sur(BAS, BORD, -0.003), pan(1, 0, -0.003), pan(1, 1, -0.003)].map((p) => forme(boule(0.0085, 10, 8), PRUNE_FONCE, p)),
    // Le bavolet du dos
    forme(feuille((u, v) => sur(0.186 + 0.018 * Math.cos((u - 0.5) * PI) * (1 - v) * -1 + 0.094 * v, 118 + 124 * u, 0.008), 24, 8), PRUNE_FONCE),
  ], { contour: 0.0052 }));
  // L'intérieur, dans l'ombre
  g.add(fondre([forme(feuille(corps(-0.008), 40, 12, true), PRUNE_FONCE)], { contour: 0, ombre: false }));
  // La doublure et ses timbres
  const doublure = createSculptMesh(feuille((u, v) => pan(0.02 + u * 0.95, 0.015 + v * 0.97, 0.003), 12, 26), createVillageMaterial({ map: texDoublure(), side: THREE.DoubleSide }), { outline: 0, castShadow: false });
  doublure.name = 'doublure_timbres';
  g.add(doublure);

  g.add(fondre([
    // Col relevé, ses deux faces et son ourlet
    forme(feuille((u, v) => col(u, v, 0.004), 40, 8), PRUNE_FONCE),
    forme(feuille((u, v) => col(u, v, -0.006), 40, 8, true), '#563660'),
    forme(tube(rangCol, 0.0092, 64), PRUNE_FONCE),
    ...[0, 1].map((u) => forme(tube(etapes(6, (v) => col(u, v)), 0.0092, 14), PRUNE_FONCE)),
    ...[rangCol[0], rangCol.at(-1)].map((p) => forme(boule(0.0092, 10, 8), PRUNE_FONCE, p)),
    // Revers du côté fermé
    forme(feuille((u, v) => {
      const h = 0.1 + 0.165 * v;
      return sur(h, BORD - 2 - u * 34 * v ** 0.8, 0.006 + 0.008 * Math.sin(PI * u));
    }, 10, 14, true), PRUNE_FONCE),
    // Ceinture nouée, un bout qui pend
    forme(tube(etapes(28, (u) => sur(0.062, CHARNIERE + 4 + (A1 - CHARNIERE - 6) * u, 0.005)), 0.0145, 80), PRUNE_FONCE),
    forme(boule(0.0215, 14, 10), PRUNE_FONCE, sur(0.062, BORD - 3, 0.012), [0, 0, 0], [1, 0.9, 0.8]),
    forme(tige(0.0125, 0.06), PRUNE_FONCE, sur(0.014, BORD - 1, 0.016), [-0.12, 0, 0.12], [1, 1, 0.55]),
    forme(tige(0.0125, 0.042), PRUNE_FONCE, sur(0.02, BORD - 11, 0.017), [-0.12, 0, -0.3], [1, 1, 0.55]),
    // Poche
    forme(tige(0.0105, 0.05), PRUNE_FONCE, sur(-0.006, -62, 0.002), [0, -62 * DEG, PI / 2 - 0.3], [1, 1, 0.6]),
  ], { contour: 0.0042 }));
  g.add(fondre([[0.128, -28], [0.128, -52], [0.1, -28], [0.1, -52]].slice(0, 2).map(([h, a]) => forme(boule(0.0125, 14, 10), LAITON, sur(h, a, 0.003), [0, a * DEG, 0], [1, 1, 0.5])), { contour: 0.003 }));
  return g;
}

/** Feutre à large bord, incliné sur l'œil, un faux timbre glissé dans le ruban. */
function feutre() {
  const g = new THREE.Group();
  const bord = tour([[0.12, 0.006], [0.17, 0.0], [0.222, -0.004], [0.252, 0.008], [0.256, 0.016], [0.25, 0.021], [0.22, 0.01], [0.17, 0.014], [0.12, 0.02]], 48, 3);
  const p = bord.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const r = Math.hypot(x, z);
    const k = Math.max(0, r - 0.15) / 0.1;
    // Plongeant devant, relevé derrière et sur les côtés
    p.setY(i, p.getY(i) + k * k * (-0.05 * Math.max(0, z / r) + 0.034 * Math.max(0, -z / r) + 0.022 * (x / r) ** 2));
  }
  bord.computeVertexNormals();
  const calotte = tour([[0.158, 0], [0.16, 0.03], [0.154, 0.085], [0.14, 0.128], [0.112, 0.15], [0.06, 0.152], [0, 0.146]], 44, 5);
  const c = calotte.attributes.position;
  for (let i = 0; i < c.count; i++) {
    const [x, y, z] = [c.getX(i), c.getY(i), c.getZ(i)];
    const t = lisse(y, 0.06, 0.15);
    // La gouttière du dessus et les deux pincées de devant
    const creux = 0.036 * t * Math.exp(-((x / 0.05) ** 2)) * (0.6 + 0.4 * lisse(z, -0.1, 0.1));
    const pince = 1 - 0.3 * t * Math.exp(-(((z - 0.1) / 0.05) ** 2));
    c.setXYZ(i, x * pince, y - creux, z * 1.06);
  }
  calotte.computeVertexNormals();
  g.add(fondre([forme(bord, PRUNE), forme(calotte, PRUNE)], { contour: 0.0055 }));
  g.add(fondre([forme(tour([[0.158, 0.012], [0.1655, 0.014], [0.1665, 0.03], [0.1625, 0.05], [0.154, 0.052]], 44, 3), '#2F2236', [0, 0, 0], [0, 0, 0], [1, 1, 1.06])], { contour: 0.003 }));
  const t = createSculptMesh(new THREE.BoxGeometry(0.06, 0.075, 0.004), createVillageMaterial({ map: texTimbre(0) }), { outline: 0.003 });
  t.position.set(-0.112, 0.062, 0.137);
  t.rotation.set(-0.1, -0.68, 0.24, 'YXZ');
  g.add(t);
  g.rotation.set(0.05, 0, 0.13);
  return g;
}

export const TENUE_FAUSSAIRE = {
  id: 'faussaire', nom: 'Faussaire',
  manche: { c: PRUNE, poignet: PRUNE_FONCE, l: 1.06 }, bas: null,
  peindre(x) {
    fond(x, MOUTARDE);
    x.fillStyle = 'rgba(122,72,24,.34)';
    for (let i = 0; i < 40; i++) x.fillRect((i / 40) * W, 0, 7, H);
    // Chemise crème dans l'ouverture du gilet
    plein(x, '#FFF6E2', [[CX - 120, 0], [CX + 120, 0], [CX + 8, yc(0.15)], [CX - 8, yc(0.15)]]);
    for (const s of [-1, 1]) trait(x, '#9A6A22', 9, [[CX + s * 120, 0], [CX + s * 5, yc(0.15)]]);
    trait(x, '#9A6A22', 6, [[CX, yc(0.15)], [CX, H]]);
  },
  relief: () => [
    // Le collier blanc du colvert
    colRond('#FFFDF4', 0.082, 0.021),
    // Cravate fine, trop sérieuse pour lui
    forme(boule(0.0155, 12, 8), '#2F2236', [0, 0.268, 0.117], [0, 0, 0], [1, 0.9, 0.7]),
    forme(tour([[0, 0], [0.012, 0.008], [0.019, 0.028], [0.009, 0.1], [0, 0.102]], 12, 3), '#2F2236', [0, 0.163, 0.147], [-0.26, 0, 0], [1, 1, 0.4]),
    ...[0.125, 0.085, 0.045].map((h) => bouton('#7A4A1E', h, 3, 0.0105)),
  ],
  dessus: manteau,
  coiffe: feutre,
};

/** Trois faux timbres en éventail, tendus comme des cartes : « Psst. » */
export const FAUX_TIMBRES = {
  creer() {
    const g = new THREE.Group();
    [[-0.052, 0.052, 0.42, 1], [0, 0.07, 0, 2], [0.052, 0.052, -0.42, 3]].forEach(([x, y, a, i], k) => {
      const m = createSculptMesh(new THREE.BoxGeometry(0.096, 0.12, 0.005), createVillageMaterial({ map: texTimbre(i) }), { outline: 0.0036 });
      m.position.set(x, y, k * 0.007);
      m.rotation.z = a;
      g.add(m);
    });
    return g;
  },
  pose: [0, 0.01, 0.045],
};
