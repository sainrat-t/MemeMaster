/**
 * Le cinéma de départ : celui que Boby vient de retaper lui-même. « Flambant neuf », dit-il.
 * Hall plus petit, au sol qui penche, mur peint jusqu'où il arrive ; salles aux fauteuils dépareillés.
 * Mêmes points d'action et mêmes places de portes que le grand cinéma (`interieurs.ts`) : il ne change que le décor.
 */
import * as THREE from 'three';
import { BOIS, BOIS_CLAIR, ampoules, porte, site, type Site } from './batiments';
import { Navigateur, type Obstacle, type Terrain } from './chemin';
import { courber } from './courbure';
import { TEINTES, halo, type NumSalle } from './interieurs';
import { forme, hasard, type Couleur } from './lot';
import { tourne } from './meubles';
import { libererScene } from './nettoyage';
import { METAL, OBJETS_DEPART, PEINTURE, VERT, poserObjets, type ObjetPose } from './objetsCinema';
import { Affiche, EcranSalle, enseigne } from './panneaux';
import { chantier, eclairer, finir, paillasson, piece, point, sortie, toile } from './piece';
import { surfacePiece } from './surfaces';
import { aLaffiche, type Lieu, type PointAction, type Siege } from './types';

const PLATRE = '#e6d3b1';

// ------------------------------------------------------------------ murs et sols
interface Peinture {
  ton: string;
  /** Jusqu'où il a peint, en part de la largeur. */
  avance: number;
  /** Jusqu'où il arrive, en unités : il est petit. */
  haut: number;
  graine: number;
}

/** Un mur de plâtre, peint au rouleau par quelqu'un qui n'arrive pas en haut. Une seule toile, sans répétition. */
export function murRetape(l: number, h: number, { ton, avance, haut, graine }: Peinture) {
  const k = 110;
  const W = Math.round(l * k);
  const H = Math.round(h * k);
  return toile(W, H, (c) => {
    const r = hasard(graine);
    const y = (u: number) => H - u * k;
    c.fillStyle = PLATRE;
    c.fillRect(0, 0, W, H);
    // Reprises d'enduit, plus claires
    for (let i = 0; i < l * 1.6; i++) {
      c.fillStyle = i % 3 ? 'rgba(255,246,222,.5)' : 'rgba(176,142,100,.2)';
      c.beginPath();
      c.ellipse(r() * W, r() * H, (0.25 + r() * 0.6) * k, (0.14 + r() * 0.3) * k, r() * 3, 0, 7);
      c.fill();
    }
    // Le plâtre est tombé : on voit les briques
    for (let i = 0; i < 2; i++) {
      const bx = W * (avance + (1 - avance) * (0.3 + i * 0.45));
      const by = y(haut + 0.5 - i * 1.9);
      c.save();
      c.beginPath();
      for (let a = 0; a < 11; a++) {
        const q = (a / 11) * Math.PI * 2;
        const d = (0.75 + r() * 0.35) * k;
        c.lineTo(bx + Math.cos(q) * d * 0.85, by + Math.sin(q) * d * 0.6);
      }
      c.closePath();
      c.fillStyle = '#cdb48c';
      c.fill();
      c.clip();
      for (let j = -5; j < 5; j++)
        for (let n = -4; n < 4; n++) {
          c.fillStyle = ['#c9805c', '#bd7350', '#d28f6a'][(n * n + j * j) % 3];
          c.fillRect(bx + (n + (j % 2 ? 0.5 : 0)) * 0.36 * k, by + j * 0.17 * k, 0.33 * k, 0.14 * k);
        }
      c.restore();
    }
    // Passes de rouleau : chaque bande s'arrête où elle peut, et la dernière pâlit
    const bande = 0.5 * k;
    const n = Math.round((avance * W) / bande);
    for (let i = 0; i < n; i++) {
      const sommet = y(haut + (r() - 0.5) * 0.75);
      c.globalAlpha = i > n - 3 ? 0.82 : 1;
      c.fillStyle = ton;
      c.beginPath();
      c.roundRect(i * bande - 3, sommet, bande + 8, H - sommet + 20, [14, 14, 0, 0]);
      c.fill();
      c.globalAlpha = 1;
      c.fillStyle = i % 2 ? 'rgba(255,225,200,.09)' : 'rgba(70,10,20,.07)';
      c.fillRect(i * bande, sommet + 12, bande, H);
    }
    // Coulures au bord de la dernière bande
    c.fillStyle = ton;
    for (let i = 0; i < 5; i++) {
      const x = n * bande + 4 + r() * 0.16 * k;
      const y0 = y(haut - 0.4 - r() * 1.6);
      c.beginPath();
      c.roundRect(x, y0, 7, (0.3 + r() * 0.7) * k, 4);
      c.fill();
    }
    // Un essai de couleur, puis un autre : il a hésité
    ['#4fa396', '#e8b95a', ton].forEach((t, i) => {
      c.fillStyle = t;
      c.beginPath();
      c.roundRect(n * bande + (0.75 + i * 0.5) * k, y(1.75 + (i % 2) * 0.06), 0.36 * k, 0.3 * k, 8);
      c.fill();
    });
  }, 1, 1);
}

interface Sol {
  graine: number;
  /** Taches de peinture : centre, rayon, couleur. */
  taches: [x: number, z: number, r: number, ton: string][];
  /** Traces de pas dans la peinture, de point en point. */
  pas?: { ton: string; par: [number, number][] };
}

/** Des lames de récupération : aucune n'a la teinte de sa voisine. Repère de la pièce, mur du fond en haut. */
export function plancher(l: number, p: number, { graine, taches, pas }: Sol) {
  const k = 100;
  const W = Math.round(l * k);
  const H = Math.round(p * k);
  return toile(W, H, (c) => {
    const r = hasard(graine);
    const tons = ['#b98a5c', '#ad7d50', '#c39767', '#a87a52', '#bf9062', '#9c7048', '#d8b283'];
    const lame = 0.4 * k;
    for (let j = 0; j * lame < H; j++)
      for (let x = -r() * 250; x < W; ) {
        const lg = (1.5 + r() * 2.2) * k;
        c.fillStyle = tons[Math.floor(r() ** 1.4 * tons.length)];
        c.fillRect(x, j * lame, lg, lame);
        c.fillStyle = 'rgba(70,38,18,.42)';
        c.fillRect(x, j * lame, 4, lame);
        c.fillRect(x, j * lame, lg, 3 + (r() > 0.75 ? 3 : 0));
        for (const d of [12, lg - 12]) for (const e of [0.25, 0.75]) c.fillRect(x + d, j * lame + lame * e, 4, 4);
        x += lg;
      }
    const X = (x: number) => (x + l / 2) * k;
    for (const [x, z, rayon, ton] of taches) {
      c.fillStyle = ton;
      c.beginPath();
      for (let a = 0; a <= 40; a++) {
        const q = (a / 40) * Math.PI * 2;
        const d = rayon * k * (1 + 0.16 * Math.sin(q * 3 + x) + 0.1 * Math.sin(q * 5 + z * 2));
        c.lineTo(X(x) + Math.cos(q) * d, z * k + Math.sin(q) * d * 0.8);
      }
      c.fill();
      for (let i = 0; i < 6; i++) {
        const q = r() * 7;
        const d = rayon * k * (1.25 + r() * 0.8);
        c.beginPath();
        c.arc(X(x) + Math.cos(q) * d, z * k + Math.sin(q) * d * 0.8, 3 + r() * 7, 0, 7);
        c.fill();
      }
    }
    if (pas) {
      c.fillStyle = pas.ton;
      let n = 0;
      let total = 0;
      const long = pas.par.slice(1).reduce((t, b, i) => t + Math.hypot(b[0] - pas.par[i][0], b[1] - pas.par[i][1]), 0);
      for (let i = 1; i < pas.par.length; i++) {
        const [ax, az] = pas.par[i - 1];
        const [bx, bz] = pas.par[i];
        const d = Math.hypot(bx - ax, bz - az);
        const cap = Math.atan2(bz - az, bx - ax);
        for (let q = 0; q < d; q += 0.3, n++) {
          const cote = n % 2 ? 0.1 : -0.1;
          // La peinture s'use à chaque pas
          c.globalAlpha = 0.95 - (0.7 * (total + q)) / long;
          c.beginPath();
          c.ellipse(X(ax + Math.cos(cap) * q - Math.sin(cap) * cote), (az + Math.sin(cap) * q + Math.cos(cap) * cote) * k, 11, 7, cap, 0, 7);
          c.fill();
        }
        total += d;
      }
      c.globalAlpha = 1;
    }
  }, 1, 1);
}

// ------------------------------------------------------------------ détails du bâtiment
/** Ampoule nue au bout de son fil. */
function ampouleNue(s: Site, x: number, y: number, z: number) {
  s.fin.ajoute(forme.cylindre(0.014, 0.014, 7.6 - y, 6), '#3f2a1e', { x, y: (7.6 + y) / 2, z });
  s.dur.ajoute(forme.cylindre(0.05, 0.06, 0.12, 12), '#3f2a1e', { x, y: y + 0.02, z });
  s.ampoule.ajoute(forme.sphere(0.12, 14), ['#fff6da', '#ffdf86'], { x, y: y - 0.12, z });
}

/** Une lame du plancher qui s'est relevée. */
const lameRelevee = (s: Site, x: number, y: number, z: number, l: number, rz: number, ton: Couleur) =>
  s.dur.ajoute(forme.boite(l, 0.05, 0.36, 0.012, 1), ton, { x, y: y + (Math.abs(rz) * l) / 2, z, rz });

// ------------------------------------------------------------------ le hall
/** Le sol descend de gauche à droite. */
const PENTE = 0.02;
const solHall = (x: number) => -x * PENTE;

/** `objets` : ce que le joueur a posé dans son hall. Au départ, ce que Boby a laissé. */
export function creerHallDepart(objets: readonly ObjetPose[] = OBJETS_DEPART): Lieu {
  const L = 15;
  const PROF = 7.9;
  const H = 7.6;
  const xm = -5.35;
  const { scene, soleil, sol } = piece(L, PROF, H, {
    mur: murRetape(L, H, { ton: PEINTURE, avance: 0.62, haut: 4.5, graine: 11 }),
    cote: murRetape(PROF, H, { ton: '#a03f45', avance: 0, haut: 3, graine: 5 }),
    sol: plancher(L, PROF, {
      graine: 8,
      taches: [[1.9, 3.7, 0.42, VERT], [5.0, 3.9, 0.2, '#e8b95a'], [-3.9, 5.3, 0.16, '#e8b95a']],
      pas: { ton: VERT, par: [[1.7, 3.6], [0.3, 2.5], [-1.9, 2.9], [-4.0, 2.2], [xm, 0.9]] },
    }),
    fond: '#3a2a22',
  });
  // y = -sin(a) · x : le sol penche, les murs non
  sol.rotation.y = Math.asin(PENTE);
  const ch = chantier();
  const s = site(ch, 0, 0);

  // Boiseries : il en a posé à gauche, le reste attend contre le mur
  const TON: [string, string] = ['#7b4d2f', '#94613a'];
  for (const [x0, x1] of [[-7.5, -6.3], [-4.4, -3.55]]) {
    s.dur.ajoute(forme.boite(x1 - x0, 1.0, 0.12, 0.03, 1), TON, { x: (x0 + x1) / 2, y: 0.56, z: 0.05 });
    s.dur.ajoute(forme.boite(x1 - x0, 0.12, 0.2, 0.04), TON[1], { x: (x0 + x1) / 2, y: 1.1, z: 0.08, rz: x0 < -5 ? 0 : -0.035 });
  }
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.2, 0.18, PROF, 0.04), TON, { x: c * (L / 2 - 0.03), y: 0.06 + solHall((c * L) / 2), z: PROF / 2 });
    s.dur.ajoute(forme.boite(0.36, H, 0.36, 0.09), TON, { x: c * (L / 2 - 0.08), y: H / 2, z: 0.1 });
  }
  s.dur.ajoute(forme.boite(L + 0.3, 0.5, 0.3, 0.08), TON, { y: -0.27, z: PROF + 0.12, rz: -PENTE });
  // Le mur descend plus bas que le sol qui penche
  s.dur.ajoute(forme.boite(L, 0.5, 0.08, 0.02, 1), TON, { y: -0.2, z: 0.0 });
  // Une poutre apparente
  s.dur.ajoute(forme.boite(L, 0.34, 0.3, 0.06), TON, { y: 5.25, z: 0.14, rz: -0.006 });
  // Les bureaux : une porte de récupération et une planche peinte à la main
  const bu: Site = { ...s, dur: s.dur.repere({ x: xm }), fin: s.fin.repere({ x: xm }), vitre: s.vitre.repere({ x: xm }) };
  porte(bu, 0.04, 1.4, 2.2, { ton: ['#2f6f68', '#4fa396'], cadre: BOIS_CLAIR });
  s.dur.ajoute(forme.boite(2.1, 0.5, 0.08, 0.02, 1), ['#c99a66', '#dcb483'], { x: xm, y: 3.12, z: 0.2, rz: -0.07 });
  const nom = enseigne('BUREAUX', 1.9, 0.42, { fond: null, encre: '#8c2f3a', taille: 0.8 });
  nom.rotation.z = -0.07;
  s.pose(nom, xm, 3.12, 0.25);
  for (const c of [-1, 1]) s.fin.ajoute(forme.sphere(0.035, 8), '#8f98a8', { x: xm + c * 0.94, y: 3.12 - c * 0.066, z: 0.25 });

  // Les 5 portes, aux mêmes places que dans le grand cinéma
  const enSalle: Affiche[] = [];
  const points: PointAction[] = [point('bureaux', xm, 1.4, 1.2, 3.6, 1.15)];
  const cadres: Couleur[] = ['#e4b65b', BOIS_CLAIR, '#8cc6b9', '#e4b65b', BOIS];
  const travers = [0.03, -0.05, 0.015, 0.065, -0.03];
  for (let n = 1 as NumSalle; n <= 5; n = (n + 1) as NumSalle) {
    const x = -2.75 + (n - 1) * 1.78;
    const d: Site = { ...s, dur: s.dur.repere({ x }), fin: s.fin.repere({ x }), vitre: s.vitre.repere({ x }) };
    porte(d, 0.04, 1.06, 1.95, { ton: TEINTES[n], cadre: n % 2 ? BOIS : BOIS_CLAIR, hublot: true });
    const rz = travers[n - 1];
    s.dur.ajoute(forme.boite(0.94, 1.34, 0.08, 0.03), cadres[n - 1], { x, y: 3.36, z: 0.1, rz });
    const a = new Affiche(n, 0.82, 1.2);
    a.mesh.rotation.z = rz;
    s.pose(a.mesh, x, 3.36, 0.15);
    enSalle.push(a);
    // Le numéro, peint sur un couvercle de pot
    s.dur.ajoute(forme.cylindre(0.22, 0.22, 0.05, 24), METAL, { x, y: 2.47, z: 0.24, rx: Math.PI / 2 });
    s.fin.ajoute(forme.cylindre(0.18, 0.18, 0.02, 24), '#fff6e2', { x, y: 2.47, z: 0.265, rx: Math.PI / 2 });
    const num = enseigne(String(n), 0.3, 0.3, { fond: null, encre: TEINTES[n][0], taille: 0.95 });
    num.rotation.z = -rz * 3;
    s.pose(num, x, 2.47, 0.285);
    points.push(point(`porte-${n}`, x, 1.35, 0.62, 2.66, 0.86));
    const pa = point(`affiche-${n}`, x, 1.35, 0.62, 4.1, 0);
    pa.boite.min.y = 2.66;
    points.push(pa);
  }

  // Éclairage : des ampoules nues, et un bout de guirlande qui a lâché d'un côté
  for (const [x, y] of [[-4.1, 4.5], [0.7, 4.75], [5.4, 4.4]]) ampouleNue(s, x, y, 1.5);
  const fil: [number, number, number][] = [];
  for (let i = 0; i < 11; i++) {
    const u = i / 10;
    const q: [number, number, number] = [3.4 + u * 3.6, 5.0 - u * u * 2.3 + 0.35 * u * (1 - u), 0.36];
    const a = fil[i - 1];
    fil.push(q);
    if (a) s.fin.ajoute(forme.cylindre(0.02, 0.02, 1, 6), '#3f2a1e', { x: (a[0] + q[0]) / 2, y: (a[1] + q[1]) / 2 + 0.08, z: q[2], rz: Math.atan2(q[1] - a[1], q[0] - a[0]) + Math.PI / 2, sy: Math.hypot(q[0] - a[0], q[1] - a[1]) + 0.02 });
  }
  ampoules(s, fil.filter((_, i) => i !== 4 && i !== 7), 0.075);

  // Ce qui est posé là appartient au joueur : rien de tout ça n'est du bâtiment
  const { obstacles, maj: majObjets } = poserObjets(s, objets, solHall);
  // Les lames qui se relèvent
  lameRelevee(s, -3.35, solHall(-3.35), 4.2, 1.5, 0.07, '#d8b283');
  lameRelevee(s, 3.5, solHall(3.5), 5.8, 1.2, -0.1, '#9c7048');

  const tapisSortie = tourne(s, { y: 0, rz: -PENTE });
  paillasson({ ...tapisSortie, tapis: s.tapis }, PROF - 0.75);

  finir(scene, ch);
  const terrain: Terrain = { x0: -L / 2 + 0.1, x1: L / 2 - 0.1, z0: 0.35, z1: PROF, obstacles };
  points.push(sortie(PROF - 0.75));
  return {
    id: 'hall',
    scene,
    terrain,
    nav: new Navigateur(terrain),
    points,
    sieges: [],
    sol: solHall,
    surface: surfacePiece('bois', ch.tapis),
    courbure: 0,
    cadre: { largeur: 5.9, plongee: 0.5, dy: 1.5, dz: -0.5, xMax: 4.7, zMin: 3.3, zMax: 3.8 },
    depart: { x: 0, z: PROF - 1.9, dir: Math.PI },
    vie: {
      amis: false,
      passants: 1,
      etapes: [
        ...[-1, 0.8, 4.2].map((x) => ({ genre: 'regard' as const, x, z: 1.7, dir: Math.PI, humeur: 'film' as const })),
        { genre: 'regard', x: -3.6, z: 5.9, dir: -1.2 },
        { genre: 'regard', x: 3.6, z: 3.0, dir: 2.2 },
      ],
    },
    ambiance: () => {},
    maj: (_dt, t, j) => {
      eclairer(soleil, j);
      majObjets(t);
    },
    affiches: (enCours, prochaines, secret = false) => {
      const passe = aLaffiche(enCours, prochaines);
      enSalle.forEach((a, i) => a.montrer(passe[i]?.titre ?? null, passe[i]?.url ?? null, secret));
    },
    detruire: () => {
      enSalle.forEach((a) => a.detruire());
      libererScene(scene);
    },
  };
}

// ------------------------------------------------------------------ les salles
/** Une place de la salle : un fauteuil de la salle, un autre venu d'ailleurs, rafistolé, cassé, une chaise, une caisse, ou un trou. */
type Place = 'bon' | 'autre' | 'scotch' | 'casse' | 'chaise' | 'caisse' | 'trou';
const RANGS: Record<string, Place> = { o: 'bon', a: 'autre', s: 'scotch', x: 'casse', c: 'chaise', k: 'caisse', '.': 'trou' };
/** Quatre rangs par salle, du premier au dernier ; trois places de chaque côté de l'allée. Une quinzaine de sièges. */
const PLANS: Record<NumSalle, string[]> = {
  1: ['o.a so.', 'x.o a.c', 'os. .oo', 'k.o .as'],
  2: ['.oa o.s', 'oo. x.a', 'c.s oo.', '.ao .ok'],
  3: ['so. .ao', '.ax oo.', 'o.o c.s', 'ak. o.o'],
  4: ['a.o .so', 'oc. o.a', '.os ax.', 'oo. .ko'],
  5: ['.so oa.', 'a.o .oc', 'ox. s.o', '.ko oa.'],
};

function siegeDe(s: Site, genre: Place, x: number, z: number, n: NumSalle, r: () => number) {
  const ry = (r() - 0.5) * 0.12;
  const f = tourne(s, { x, z, ry });
  if (genre === 'trou') {
    // Les quatre boulons, et le bois resté clair dessous
    f.fin.ajoute(forme.boite(0.66, 0.012, 0.56, 0.004, 1), '#b98a62', { y: 0.007 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.fin.ajoute(forme.cylindre(0.028, 0.034, 0.04, 8), '#8f98a8', { x: a * 0.25, y: 0.03, z: b * 0.2 });
    return;
  }
  if (genre === 'chaise') {
    f.dur.ajoute(forme.boite(0.56, 0.07, 0.52, 0.025), BOIS_CLAIR, { y: 0.3 });
    for (const a of [-1, 1]) {
      f.dur.ajoute(forme.boite(0.06, 0.3, 0.06, 0.015, 1), BOIS, { x: a * 0.23, y: 0.14, z: -0.2 });
      f.dur.ajoute(forme.boite(0.06, 0.96, 0.06, 0.015, 1), BOIS, { x: a * 0.23, y: 0.48, z: 0.24, rx: 0.06 });
    }
    for (const y of [0.62, 0.84]) f.dur.ajoute(forme.boite(0.46, 0.11, 0.04, 0.015, 1), BOIS_CLAIR, { y, z: 0.26 });
    return;
  }
  if (genre === 'caisse') {
    f.dur.ajoute(forme.boite(0.66, 0.3, 0.52, 0.02, 1), ['#b98550', '#d6a670'], { y: 0.16 });
    for (const y of [0.09, 0.23]) f.fin.ajoute(forme.boite(0.67, 0.015, 0.53, 0.004, 1), '#7b4d2f', { y });
    return;
  }
  const autre = TEINTES[(((n + 1 + Math.floor(r() * 3)) % 5) + 1) as NumSalle];
  const ton = genre === 'autre' ? autre : TEINTES[n];
  const bascule = genre === 'casse' ? 0.62 : 0.12;
  f.dur.ajoute(forme.boite(0.78, 0.2, 0.62, 0.09), ton, { y: genre === 'casse' ? 0.17 : 0.22, rz: genre === 'casse' ? 0.16 : 0 });
  f.dur.ajoute(forme.boite(0.8, 0.74, 0.2, 0.1), ton, { y: genre === 'casse' ? 0.44 : 0.56, z: genre === 'casse' ? 0.5 : 0.36, rx: bascule });
  f.fin.ajoute(forme.boite(0.6, 0.12, 0.5, 0.04), '#3a2620', { y: 0.07 });
  for (const a of [-1, 1]) f.dur.ajoute(forme.boite(0.11, 0.44, 0.58, 0.05), '#5a3a2a', { x: a * 0.45, y: 0.26, z: 0.04 });
  if (genre === 'scotch')
    for (const a of [-1, 1]) f.fin.ajoute(forme.boite(0.46, 0.075, 0.012, 0.004, 1), '#d9dde4', { y: 0.62, z: 0.474, rx: 0.12, rz: a * 0.7 });
  if (genre === 'casse') {
    // Un ressort sort de l'assise
    for (let i = 0; i < 4; i++) f.fin.ajoute(forme.tore(0.055, 0.011, 14), '#c3cad6', { x: 0.12, y: 0.3 + i * 0.045, z: -0.02, rx: Math.PI / 2 + 0.2 });
  }
  if (r() > 0.55) f.fin.ajoute(forme.cylindre(0.09 + r() * 0.05, 0.1, 0.012, 14), '#6a4632', { x: (r() - 0.5) * 0.3, y: 0.323, z: -0.05 + r() * 0.1, sx: 1.4 });
}

export function creerSalleDepart(n: NumSalle): Lieu {
  const L = 9.4;
  const PROF = 11;
  const H = 8;
  const [fonce, clair] = TEINTES[n];
  const nuance = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
  const { scene, soleil, hemi } = piece(L, PROF, H, {
    mur: murRetape(L, H, { ton: nuance(fonce, 0.62), avance: 1, haut: 5.2, graine: 20 + n }),
    cote: murRetape(PROF, H, { ton: nuance(fonce, 0.55), avance: 0.55, haut: 3.4, graine: 30 + n }),
    sol: plancher(L, PROF, { graine: 40 + n, taches: [[-0.5, 2.3, 0.2, '#d9c39a'], [0.55, 6.6, 0.15, '#d9c39a'], [3.9, 9.4, 0.3, VERT]] }),
    fond: '#1f1520',
  });
  // Plus sombre que le hall : le plâtre clair ne doit pas voler la vedette à l'écran
  hemi.intensity = 1.35;
  soleil.intensity = 1.05;
  const ch = chantier();
  const s = site(ch, 0, 0);
  const r = hasard(60 + n);
  const TON: [string, string] = ['#4d2f20', '#684330'];
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.2, 0.2, PROF, 0.04), TON, { x: c * (L / 2 - 0.03), y: 0.1, z: PROF / 2 });
    s.dur.ajoute(forme.boite(0.36, H, 0.36, 0.09), TON, { x: c * (L / 2 - 0.08), y: H / 2, z: 0.1 });
  }
  s.dur.ajoute(forme.boite(L + 0.3, 0.5, 0.3, 0.08), TON, { y: -0.26, z: PROF + 0.12 });

  // Scène en planches, écran tendu sur un cadre de bois
  for (let i = 0; i < 8; i++) s.dur.ajoute(forme.boite(0.93, 0.34, 1.2, 0.02, 1), i % 3 ? BOIS_CLAIR : ['#a87a52', '#c39767'], { x: -3.33 + i * 0.95, y: 0.17 + (i % 4 === 2 ? 0.03 : 0), z: 0.6 });
  s.dur.ajoute(forme.boite(6.5, 3.5, 0.14, 0.03, 1), ['#a87a52', '#c39767'], { y: 3.05, z: 0.14 });
  const ecran = new EcranSalle(n, 6.1, 3.12);
  s.pose(ecran.mesh, 0, 3.05, 0.23);
  // Efface les pixels au lieu de les peindre : la vidéo est derrière
  const trou = new THREE.Mesh(ecran.mesh.geometry, courber(new THREE.MeshBasicMaterial({ color: '#000000', opacity: 0, blending: THREE.NoBlending })));
  trou.frustumCulled = false;
  trou.visible = false;
  s.pose(trou, 0, 3.05, 0.24);
  // Du ruban adhésif aux coins de la toile, hors de l'image
  for (const a of [-1, 1]) for (const b of [-1, 1]) s.fin.ajoute(forme.boite(0.5, 0.12, 0.02, 0.004, 1), '#d9dde4', { x: a * 3.1, y: 3.05 + b * 1.62, z: 0.25, rz: a * b * 0.8 });

  // Rideaux : complet d'un côté, trop court de l'autre, sur une tringle qui plie
  const plis = (c: number, nb: number, h: number) => {
    for (let i = 0; i < nb; i++)
      s.dur.ajoute(forme.cylindre(0.2, 0.25, h - (c > 0 ? i * 0.12 : 0), 12), i % 2 ? [fonce, clair] : [nuance(fonce, 0.82), fonce], { x: c * (3.42 + i * 0.3), y: 5.0 - (h - (c > 0 ? i * 0.12 : 0)) / 2, z: 0.42 + (i % 2) * 0.08 });
  };
  plis(-1, 4, 4.7);
  plis(1, 4, 3.3);
  s.dur.ajoute(forme.cylindre(0.06, 0.06, 9.0, 12), BOIS_CLAIR, { y: 5.08, z: 0.5, rz: Math.PI / 2 - 0.012 });
  const rampe: [number, number, number][] = [];
  for (let i = 0; i < 15; i++) if (i % 4 !== 2) rampe.push([-3.5 + i * 0.5, 0.42, 1.12]);
  ampoules(s, rampe, 0.06);

  // Fauteuils
  const obstacles: Obstacle[] = [{ type: 'boite', x0: -4.7, x1: 4.7, z0: 0, z1: 1.25 }];
  const sieges: Siege[] = [];
  PLANS[n].forEach((rang, j) => {
    const z = 3.6 + j * 1.5;
    [...rang.replace(' ', '')].forEach((lettre, i) => {
      const x = i < 3 ? -3.41 + i * 0.98 : 1.45 + (i - 3) * 0.98;
      const genre = RANGS[lettre];
      siegeDe(s, genre, x, z, n, r);
      if (genre === 'trou') return;
      obstacles.push({ type: 'boite', x0: x - 0.5, x1: x + 0.5, z0: z - 0.26, z1: z + 0.48 });
      if (genre !== 'casse') sieges.push({ x, z: z + 0.02, dir: Math.PI, y: genre === 'chaise' ? 0.335 : 0.32 });
    });
  });
  paillasson(s, PROF - 0.65);

  // La lumière de l'écran retombe sur la scène et l'allée
  const lueur = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 5.6),
    courber(new THREE.MeshBasicMaterial({ map: halo(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })),
  );
  lueur.frustumCulled = false;
  s.pose(lueur, 0, 0.06, 4.0, -Math.PI / 2);

  finir(scene, ch);
  const terrain: Terrain = { x0: -L / 2 + 0.1, x1: L / 2 - 0.1, z0: 0, z1: PROF, obstacles };
  let film = false;
  return {
    id: `salle-${n}`,
    scene,
    terrain,
    nav: new Navigateur(terrain),
    points: [
      { ...point(`ecran-${n}`, 0, 2.15, 3.3, 5, 1.15), boite: new THREE.Box3(new THREE.Vector3(-3.3, 0, -0.5), new THREE.Vector3(3.3, 5, 1.2)) },
      sortie(PROF - 0.65),
    ],
    sieges,
    projection: { trou, l: 6.1, h: 3.12 },
    sol: () => 0,
    surface: surfacePiece('bois', ch.tapis),
    courbure: 0,
    cadre: { largeur: 6.6, plongee: 0.48, dy: 1.7, dz: -0.8, xMax: 1.3, zMin: 4.4, zMax: 6.2 },
    depart: { x: 0, z: PROF - 1.8, dir: Math.PI },
    vie: { amis: false, passants: 1, etapes: sieges.map((q) => ({ genre: 'siege' as const, ...q })) },
    ambiance: () => {},
    maj: (_dt, t, j) => {
      eclairer(soleil, j);
      lueur.visible = film;
      lueur.material.opacity = 0.5 + Math.sin(t * 1.7) * 0.05 + Math.sin(t * 4.3) * 0.03;
    },
    affiches: (enCours, prochaines, secret = false) => {
      const x = aLaffiche(enCours, prochaines)[n - 1];
      film = Boolean(x?.titre);
      ecran.montrer(x?.titre ?? null, x?.url ?? null, secret);
    },
    detruire: () => libererScene(scene),
  };
}
