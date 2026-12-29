/** Une image du mini-jeu : décor, ligne, poissons, ver, obscurité. Tout est aligné sur la grille de pixels. */
import type { Espece } from './poissons';
import { ETAGES, N, PAR_NIVEAU, ZONE_MAX, ZONE_MIN, niveauDe, type Partie, type Poisson } from './partie';
import { C, ENCRE, TAILLE, decorEtage, disque, spritePoisson, toile } from './sprites';

type Ctx = CanvasRenderingContext2D;
/** Le ver ceinture le poisson, puis le remonte. */
export const ETREINTE = 1.15;
export const FIN_PRISE = ETREINTE + 1.65;
/** La ligne cassée. */
export const FIN_CASSE = 2;

const ROSE = '#F58CA0';
const ROSE_CLAIR = '#FFC2CB';
const ROSE_FONCE = '#C95670';

const [ombre, o] = toile(TAILLE, TAILLE);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const rond = (v: number) => Math.round(v);
const lisse = (u: number) => u * u * (3 - 2 * u);
const bloc = (x: Ctx, c: string, a: number, b: number, l = 1, h = 1) => {
  x.fillStyle = c;
  x.fillRect(rond(a), rond(b), l, h);
};

/** Un grand crochet : l'anneau en haut, la courbe en bas, la pointe à gauche. */
function hamecon(x: Ctx, a: number, b: number): void {
  const metal: [number, number, number, number][] = [[3, -13, 3, 2], [4, -11, 2, 17], [2, 6, 3, 2], [-4, 8, 7, 2], [-6, 6, 3, 2], [-7, 2, 2, 5]];
  for (const [dx, dy, l, h] of metal) bloc(x, ENCRE, a + dx - 1, b + dy - 1, l + 2, h + 2);
  for (const [dx, dy, l, h] of metal) bloc(x, '#DCE4EE', a + dx, b + dy, l, h);
  bloc(x, '#8E9BB0', a + 5, b - 9, 1, 14);
}

/** L'hameçon, et le ver assis dedans : il se tient au crochet, il n'est pas percé. */
export function dessinerVer(x: Ctx, a: number, b: number, t: number, danse: number, vx = 0, peur = false): void {
  hamecon(x, a, b);
  // Le ver : des anneaux qui ondulent, assis sur la courbe
  const cadence = danse > 0.15 ? 8.5 : 13;
  const amp = 0.8 + Math.min(1, danse * 2) * 2.6;
  const corps: [number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const onde = Math.sin(t * cadence - i * 0.9) * amp * (0.25 + u * 0.75);
    corps.push([a - 1 + onde - vx * u * 4, b + 5 - i * 2.2 - (danse > 0.15 ? Math.abs(Math.sin(t * cadence * 0.5)) * 2 * u : 0)]);
  }
  // Le bout pend devant le crochet
  const pend = Math.sin(t * cadence + 1) * amp * 0.6;
  corps.unshift([a - 4 + pend, b + 12], [a - 3 + pend * 0.5, b + 9]);
  const [p, q] = corps[corps.length - 1];
  for (const [c, d] of corps) disque(x, ENCRE, c, d, 3.2);
  disque(x, ENCRE, p, q - 2, 5.2);
  corps.forEach(([c, d], i) => {
    disque(x, i % 3 === 1 ? ROSE_FONCE : ROSE, c, d, 2.3);
    bloc(x, ROSE_CLAIR, c - 1, d - 1, 1, 1);
  });
  disque(x, ROSE, p, q - 2, 4.2);
  bloc(x, ROSE_CLAIR, p - 2, q - 5, 3, 1);
  for (const d of [-3, 1]) {
    bloc(x, '#FFFFFF', p + d, q - 4, 3, 3);
    bloc(x, ENCRE, p + d + (vx < 0 ? 0 : 1), q - (peur ? 4 : 3), vx ? 1 : 2, 2);
  }
  if (peur) bloc(x, ENCRE, p, q, 1, 2);
  else bloc(x, ENCRE, p - 1, q + 1, 3, 1);
}

type Point = [number, number];

/** Un petit poisson grossit un peu, sinon le ver le cache. */
const loupe = (q: Poisson): number => (q.espece.gabarit.l <= 22 ? 1.5 : 1);

/** Où pend l'hameçon quand le ver tient ce poisson. */
function crochetAuDessus(q: Poisson, [fx, fy]: Point, g: number): Point {
  return [fx + 9, fy - (spritePoisson(q.espece).h * g) / 2 - 16];
}

/**
 * Le ver ceinture le poisson : la queue nouée à l'hameçon, le corps en anneaux autour de sa prise, la tête au-dessus.
 * `tour` : 0 encore assis en `assise`, 1 enroulé. `serre` : la force de l'étreinte. `fier` : il a gagné, il remonte.
 */
function etreinte(x: Ctx, q: Poisson, t: number, [fx, fy]: Point, assise: Point, g: number, tour: number, serre: number, fier: boolean, penche = 0): void {
  const { l, h } = spritePoisson(q.espece);
  const but = crochetAuDessus(q, [fx, fy], g);
  const crochet: Point = [assise[0] + (but[0] - assise[0]) * tour, assise[1] + (but[1] - assise[1]) * tour];
  const demi = (h * g * (1 - serre * 0.2)) / 2 + 1.5;
  const petit = l * g < 34;
  const large = petit ? l * g * 0.24 : Math.min(20, l * g * 0.4);
  const gras = petit ? 2.2 : 2.7;
  const tours = petit ? 1 : 2;
  const corps: { a: number; b: number; devant: boolean }[] = [];
  for (let i = 0; i <= 5; i++) corps.push({ a: crochet[0] - 2 + (fx + large / 2 - crochet[0] + 2) * (i / 5), b: crochet[1] + 7 + (fy - demi - crochet[1] - 7) * (i / 5), devant: true });
  const n = tours * Math.max(14, Math.ceil(demi * 2.2));
  for (let i = 1; i <= n; i++) {
    const v = i / n;
    const w = v * tours * Math.PI * 2;
    corps.push({ a: fx + large * (0.5 - v), b: fy - Math.cos(w) * demi, devant: Math.sin(w) >= -0.01 });
  }
  const tete: Point = [fx - large / 2 - 5 + Math.sin(t * 7) * (fier ? 1.5 : 0.5), fy - demi - 7 - (fier ? Math.abs(Math.sin(t * 7)) * 2 : 0)];
  for (let i = 1; i <= 3; i++) corps.push({ a: fx - large / 2 + (tete[0] - fx + large / 2) * (i / 4), b: fy - demi + (tete[1] - fy + demi) * (i / 4), devant: true });
  // Pendant le bond, chaque anneau part de l'hameçon et rejoint sa place
  corps.forEach((c, i) => {
    const v = i / corps.length;
    c.a += (assise[0] - 1 - c.a) * (1 - tour);
    c.b += (assise[1] + 9 - v * 18 - c.b) * (1 - tour);
    if (tour < 0.6) c.devant = true;
  });
  const [p, r] = [tete[0] + (assise[0] - 1 - tete[0]) * (1 - tour), tete[1] + (assise[1] - 10 - tete[1]) * (1 - tour)];
  const anneaux = (devant: boolean) => {
    const vus = corps.filter((c) => c.devant === devant);
    for (const c of vus) disque(x, ENCRE, c.a, c.b, gras + 0.9);
    vus.forEach((c, i) => disque(x, i % 5 === 2 ? ROSE_FONCE : ROSE, c.a, c.b, gras));
    vus.forEach((c, i) => i % 5 === 0 && bloc(x, ROSE_CLAIR, c.a - 1, c.b - 1));
  };

  hamecon(x, ...crochet);
  anneaux(false);
  const { images, halo } = spritePoisson(q.espece);
  const img = (halo ?? images)[Math.floor(t * (fier ? 12 : 20)) % 2];
  x.save();
  x.translate(rond(fx), rond(fy));
  x.rotate(penche);
  x.scale(q.sens * g * (1 + serre * 0.1), g * (1 - serre * 0.16));
  x.drawImage(img, -rond(img.width / 2), -rond(img.height / 2));
  x.restore();
  anneaux(true);

  // La tête : yeux plissés et dents serrées dans l'effort, puis un grand sourire
  disque(x, ENCRE, p, r, 5.2);
  disque(x, ROSE, p, r, 4.2);
  bloc(x, ROSE_CLAIR, p - 2, r - 3, 3, 1);
  if (fier) {
    for (const d of [-3, 1]) {
      bloc(x, '#FFFFFF', p + d, r - 2, 3, 3);
      bloc(x, ENCRE, p + d + 1, r - 1, 2, 2);
    }
    bloc(x, ENCRE, p - 2, r + 2, 5, 1);
    bloc(x, ENCRE, p - 3, r + 1);
    bloc(x, ENCRE, p + 3, r + 1);
  } else {
    for (const [d, m] of [[-3, 1], [3, -1]]) {
      bloc(x, ENCRE, p + d, r - 2);
      bloc(x, ENCRE, p + d + m, r - 1);
      bloc(x, ENCRE, p + d, r);
    }
    bloc(x, ENCRE, p - 2, r + 1, 5, 3);
    bloc(x, '#FFFFFF', p - 1, r + 2, 1, 1);
    bloc(x, '#FFFFFF', p + 1, r + 2, 1, 1);
    // Des gouttes d'effort
    if (tour >= 1)
      for (const d of [-1, 1]) {
        const v = (t * 2.4 + (d + 1) / 4) % 1;
        bloc(x, ENCRE, p + d * (7 + v * 6) - 1, r - 5 - v * 6 - 1, 4, 4);
        bloc(x, '#BFF1FF', p + d * (7 + v * 6), r - 5 - v * 6, 2, 2);
      }
  }
}

function note(x: Ctx, a: number, b: number): void {
  for (const [c, d] of [[ENCRE, 1], ['#FFF3B0', 0]] as const) {
    bloc(x, c, a - d, b - d, 2 + d * 2, 2 + d * 2);
    bloc(x, c, a + 1 - d, b - 5 - d, 1 + d * 2, 6 + d);
    bloc(x, c, a + 2 - d, b - 5 - d, 2 + d * 2, 1 + d * 2);
  }
}

function poisson(x: Ctx, p: Poisson, t: number, cx: number, cy: number): void {
  const s = spritePoisson(p.espece);
  const vif = p.etat === 'chasse' ? 14 : p.etat === 'surpris' ? 0 : 5;
  const img = s.images[Math.floor(t * vif + p.phase) % 2];
  x.save();
  x.translate(rond(cx), rond(cy + (p.etat === 'surpris' ? -2 : Math.sin(t * 2 + p.phase) * 1.2)));
  if (p.sens < 0) x.scale(-1, 1);
  if (p.etat === 'souffle') x.globalAlpha = 0.72;
  x.drawImage(img, -rond(img.width / 2), -rond(img.height / 2));
  x.restore();
}

const ou = (p: Poisson): [number, number] => [(p.ox + (p.cx - p.ox) * p.u) * C + C / 2, (p.oy + (p.cy - p.oy) * p.u) * C + C / 2];

function signe(x: Ctx, p: Poisson, t: number, cx: number, cy: number): void {
  const haut = rond(cy - spritePoisson(p.espece).h / 2 - 16 - (p.espece.exceptionnel ? 6 : 0));
  if (p.etat === 'surpris' || p.etat === 'chasse') {
    const a = rond(cx) - 1;
    const saut = p.etat === 'surpris' ? Math.floor(Math.abs(Math.sin(t * 16)) * 3) : 0;
    bloc(x, ENCRE, a - 1, haut - 1 - saut, 4, 11);
    bloc(x, p.etat === 'surpris' ? '#FFE56B' : '#FF5148', a, haut - saut, 2, 5);
    bloc(x, p.etat === 'surpris' ? '#FFE56B' : '#FF5148', a, haut + 7 - saut, 2, 2);
  } else if (p.etat === 'souffle') {
    for (let i = 0; i < 3; i++) if (t * 4 % 4 > i) {
      bloc(x, ENCRE, cx - 6 + i * 4, haut + 5, 4, 4);
      bloc(x, '#FFFFFF', cx - 5 + i * 4, haut + 6, 2, 2);
    }
  }
}

/** La ligne descend de la surface jusqu'à l'hameçon, avec un peu de mou. */
function ligne(x: Ctx, x0: number, y0: number, x1: number, y1: number, brins: number, t: number): void {
  const mou = Math.sin(t * 1.4) * 5 + (x0 - x1) * 0.25;
  const ton = brins >= 3 ? '#FFFFFF' : brins === 2 ? '#FFE08A' : Math.floor(t * 8) % 2 ? '#FF6A5A' : '#FFD0C8';
  const n = Math.max(2, Math.ceil(Math.abs(y1 - y0) / 2));
  x.fillStyle = ton;
  x.globalAlpha = 0.85;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = (1 - u) ** 2 * x0 + 2 * u * (1 - u) * (x0 + mou) + u * u * x1;
    x.fillRect(rond(a), rond(y0 + (y1 - y0) * u), 1, 2);
  }
  x.globalAlpha = 1;
}

/** Le halo autour du ver, dans le noir des grands fonds : bord tramé, pas de dégradé. */
function obscurite(x: Ctx, n: number, cx: number, cy: number, lampes: [number, number, number][]): void {
  // D'une rareté à l'autre, le second étage fait la transition
  const u = n / PAR_NIVEAU;
  const entre = (t: number[]) => t[Math.floor(u)] + ((t[Math.floor(u) + 1] ?? t[Math.floor(u)]) - t[Math.floor(u)]) * (u % 1);
  const force = entre([0, 0, 0, 0.42, 0.66, 0.84, 0.92]);
  if (!force) return;
  const rayon = entre([140, 140, 140, 122, 100, 84, 78]);
  o.globalCompositeOperation = 'source-over';
  o.clearRect(0, 0, TAILLE, TAILLE);
  o.fillStyle = '#060818';
  const sources: [number, number, number][] = [[cx, cy, rayon], ...lampes];
  for (let j = 0; j < TAILLE; j += 4)
    for (let i = 0; i < TAILLE; i += 4) {
      let clarte = 0;
      for (const [a, b, r] of sources) clarte = Math.max(clarte, Math.min(1, Math.max(0, (1 - Math.hypot(i + 2 - a, j + 2 - b) / r) * 3.2)));
      if (clarte <= BAYER[((j / 4) % 4) * 4 + ((i / 4) % 4)]) o.fillRect(i, j, 4, 4);
    }
  x.globalAlpha = force;
  x.drawImage(ombre, 0, 0);
  x.globalAlpha = 1;
}

function bulles(x: Ctx, t: number, dy = 0): void {
  for (let i = 0; i < 9; i++) {
    const v = 14 + (i % 4) * 7;
    const b = TAILLE - ((t * v + i * 61 + dy) % (TAILLE + 20));
    const a = ((i * 83) % TAILLE) + Math.sin(t * 1.6 + i) * 3;
    const r = i % 3 ? 1 : 2;
    x.globalAlpha = 0.5;
    disque(x, '#E8FBFF', a, b, r);
    x.globalAlpha = 1;
  }
}

/** `fin` : secondes depuis la fin de la partie. `reduit` : mouvement réduit. */
export function dessiner(x: Ctx, p: Partie, t: number, fin: number, secousse: number, reduit: boolean): void {
  x.imageSmoothingEnabled = false;
  x.setTransform(1, 0, 0, 1, 0, 0);
  const s = reduit ? 0 : secousse;
  x.translate(rond(Math.sin(t * 90) * s * 4), rond(Math.cos(t * 70) * s * 3));

  const [vx, vy] = [p.x * C + C / 2, p.y * C + C / 2];

  if (p.fini === 'prise' && fin > ETREINTE) return remontee(x, p, t, fin - ETREINTE);

  // Gros plan sur l'étreinte
  if (p.fini === 'prise' && !reduit) {
    const z = 1 + lisse(Math.min(1, Math.max(0, fin - 0.22) / 0.16));
    const cadre = (v: number) => rond(Math.min(TAILLE * (z - 1), Math.max(0, v * z - TAILLE / 2)));
    x.translate(-cadre(vx), -cadre(vy));
    x.scale(z, z);
  }

  // Passage à l'étage suivant : les deux écrans défilent d'un bloc
  const u = p.descente;
  const k = u < 1 ? u * u * (3 - 2 * u) : 1;
  const dy = rond((1 - k) * TAILLE);
  if (p.precedent) x.drawImage(decorEtage(p.precedent), 0, dy - TAILLE);
  x.drawImage(decorEtage(p.etage), 0, dy);
  bulles(x, t);

  const e = p.etage;
  const entree = e.entree * C + C / 2;
  const py = p.precedent ? dy + 8 - (1 - k) * 4 : vy;
  // Il bondit de l'hameçon, puis tout remonte au-dessus du poisson
  const tour = lisse(Math.min(1, fin / 0.3));
  // Pris tout en haut de l'écran, il descend un peu pour qu'on voie la tête du ver
  const pris: Point = p.prise ? [vx - p.prise.sens * 4, vy + (Math.max(vy, 44) - vy) * tour] : [vx, vy];
  let accroche: Point = [vx, py];
  if (p.fini === 'prise' && p.prise) {
    const but = crochetAuDessus(p.prise, pris, loupe(p.prise));
    accroche = [vx + (but[0] - vx) * tour, vy + (but[1] - vy) * tour];
  }
  if (p.fini !== 'casse') ligne(x, entree, -2, accroche[0] + 4, accroche[1] - 14, p.brins, t);

  if (e.n < ETAGES - 1 && !p.precedent) trous(x, p, t);

  const lampes: [number, number, number][] = [];
  for (const q of e.poissons) {
    if (p.fini === 'prise' && q === p.prise) continue;
    const [a, b] = ou(q);
    if (q.espece.exceptionnel) {
      lampes.push([a, b + dy, 52]);
      continue;
    }
    poisson(x, q, t, a, b + dy);
    if (q.espece.gabarit.extra === 'lanterne') lampes.push([a + q.sens * 14, b - 9 + dy, 24]);
  }

  // Zone d'attraction : un cercle de points qui tourne
  if (!p.fini && !p.precedent) {
    const r = p.zone * C;
    const n = Math.round(r * 0.42);
    const attire = (p.zone - ZONE_MIN) / (ZONE_MAX - ZONE_MIN);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (reduit ? 0 : t * 0.5);
      const [q, w] = [vx + Math.cos(a) * r, vy + Math.sin(a) * r];
      bloc(x, ENCRE, q, w + 1, 2, 2);
      bloc(x, attire > 0.25 ? '#FFE56B' : '#FFFFFF', q, w, 2, 2);
    }
  }

  obscurite(x, e.n, vx, p.precedent ? py : vy, lampes);
  // Dans le noir, seuls les yeux se voient
  if (niveauDe(e.n) >= 4)
    for (const q of e.poissons) {
      if (q === p.prise || q.espece.exceptionnel) continue;
      const [a, b] = ou(q);
      const sp = spritePoisson(q.espece);
      if (Math.floor(t * 0.7 + q.phase) % 5) bloc(x, q.etat === 'chasse' ? '#FF6A5A' : '#FFF6C0', a + q.sens * (sp.oeil[0] + 2 - sp.images[0].width / 2) - 1, b + dy + sp.oeil[1] + 1 - sp.images[0].height / 2, 2, 2);
    }
  // Un exceptionnel passe par-dessus le noir : on ne voit que lui
  for (const q of e.poissons) if (q.espece.exceptionnel && q !== p.prise) {
    const [a, b] = ou(q);
    unique(x, q, t, a, b + dy, reduit);
  }
  for (const q of e.poissons) if (!p.fini) {
    const [a, b] = ou(q);
    signe(x, q, t, a, b + dy);
  }

  if (p.fini === 'casse') {
    // La ligne claque ; le ver, sain et sauf, s'en va à la nage
    const f = Math.max(0, fin - 0.35);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28;
      if (fin < 0.4) bloc(x, '#FFFFFF', vx + Math.cos(a) * fin * 70, vy - 12 + Math.sin(a) * fin * 70, 2, 2);
    }
    dessinerVer(x, vx + Math.sin(f * 5) * 6 + f * 26, vy - f * f * 42, t, 1);
    return;
  }
  if (p.fini === 'prise' && p.prise) {
    // Trois étreintes de plus en plus fortes : le poisson n'en revient pas
    const effort = Math.max(0, fin - 0.3);
    const serre = effort ? Math.abs(Math.sin((effort / 0.3) * Math.PI)) * (0.7 + effort * 0.4) : 0;
    const tremble = reduit || !effort ? 0 : Math.sin(t * 55);
    etreinte(x, p.prise, t, [pris[0] + tremble, pris[1]], [vx, vy], loupe(p.prise), tour, serre, false);
    const onde = fin < 0.4 ? fin : -1;
    if (onde >= 0)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.28 + 0.3;
        const r = 16 + onde * 70;
        bloc(x, i % 2 ? '#FFE56B' : '#FFFFFF', vx + Math.cos(a) * r, vy + Math.sin(a) * r, 3, 3);
      }
    return;
  }
  if (p.repit > 0 && Math.floor(t * 16) % 2 && p.repit < 0.85) return;
  const chasse = e.poissons.some((q) => q.etat === 'chasse');
  dessinerVer(x, vx, p.precedent ? py : vy, t, reduit ? 0 : p.danse, p.cx - p.ox, chasse);
  if (p.danse > 0.4 && !reduit)
    for (const d of [0, 1]) {
      const v = (t * 0.8 + d * 0.5) % 1;
      if (v < 0.85) note(x, vx + (d ? 13 : -17) + Math.sin(v * 7) * 2, vy - 8 - v * 16);
    }
}

/** Des rayons en pixels, qui tournent derrière un poisson. */
function rayons(x: Ctx, ton: string, a: number, b: number, r0: number, r1: number, n: number, angle: number): void {
  for (let i = 0; i < n; i++) {
    const w = angle + (i / n) * Math.PI * 2;
    for (let r = r0; r < r1 * (i % 2 ? 0.72 : 1); r += 3) {
      const g = r < r1 * 0.6 ? 3 : 2;
      bloc(x, ton, a + Math.cos(w) * r, b + Math.sin(w) * r * 0.8, g, g);
    }
  }
}

/** Un poisson exceptionnel : un halo qui bat, des rayons, et un sillage à lui. */
function unique(x: Ctx, p: Poisson, t: number, cx: number, cy: number, reduit: boolean): void {
  const s = spritePoisson(p.espece);
  const [ton, l] = [p.espece.aura!, s.l];
  const bat = reduit ? 0.5 : 0.5 + Math.sin(t * 5) * 0.5;
  x.globalAlpha = 0.35 + bat * 0.3;
  rayons(x, ton, cx, cy, l * 0.55, l * 0.8 + bat * 9, 12, reduit ? 0 : t * 0.6);
  x.globalAlpha = 1;
  const i = Math.floor(t * (p.etat === 'chasse' ? 14 : p.etat === 'surpris' ? 0 : 5) + p.phase) % 2;
  const flotte = p.etat === 'surpris' ? -2 : Math.sin(t * 2 + p.phase) * 1.2;
  const pose = (img: HTMLCanvasElement, dx: number, alpha: number) => {
    x.save();
    x.translate(rond(cx - p.sens * dx), rond(cy + flotte));
    if (p.sens < 0) x.scale(-1, 1);
    x.globalAlpha = alpha;
    x.drawImage(img, -rond(img.width / 2), -rond(img.height / 2));
    x.restore();
  };
  // Le fantôme laisse des images de lui derrière lui, et s'efface par moments
  const spectre = p.espece.id === 'fantome';
  if (spectre) for (const k of [3, 2, 1]) pose(s.images[(i + k) % 2], k * 9 + bat * 3, 0.34 - k * 0.08);
  pose(bat > 0.4 ? s.halo![i] : s.images[i], 0, spectre ? 0.72 + bat * 0.28 : 1);
  // Le sillage : pièces du thon, feux follets du fantôme, braises du mégalodon
  for (let k = 0; k < 8; k++) {
    const v = (t * 0.7 + k / 8) % 1;
    const g = Math.round(Math.sin(v * Math.PI) * 3);
    const a = cx - p.sens * (l * 0.1 + v * l * 0.9) + Math.sin(k * 5.1) * 6;
    const b = cy + Math.sin(k * 2.4) * s.h * 0.75 + (spectre || p.espece.id === 'megalodon' ? -v * 14 : v * 10);
    if (p.espece.id === 'thon_or') {
      bloc(x, ENCRE, a - 2, b - 3, 5, 6);
      const mince = Math.floor(t * 6 + k) % 3 === 0;
      bloc(x, ton, a - (mince ? 0 : 1), b - 2, mince ? 1 : 3, 4);
      bloc(x, '#FFFFFF', a, b - 2, 1, 2);
    } else {
      bloc(x, ton, a - g, b, g * 2 + 1, 1);
      bloc(x, ton, a, b - g, 1, g * 2 + 1);
      if (g > 1) bloc(x, '#FFFFFF', a, b);
    }
  }
}

/** L'entrée d'un poisson unique : tout s'arrête, il traverse l'écran en grand. `v` : de 0 à 1. */
export function presenter(x: Ctx, e: Espece, v: number, t: number, reduit: boolean): void {
  const s = spritePoisson(e);
  const ouvre = lisse(Math.min(1, v / 0.1, (1 - v) / 0.08));
  const [cy, demi] = [132, rond(66 * ouvre)];
  x.save();
  x.globalAlpha = 0.72 * ouvre;
  bloc(x, '#060818', 0, 0, TAILLE, TAILLE);
  x.globalAlpha = 1;
  bloc(x, e.aura!, 0, cy - demi - 4, TAILLE, demi * 2 + 8);
  bloc(x, ENCRE, 0, cy - demi, TAILLE, demi * 2);
  x.beginPath();
  x.rect(0, cy - demi, TAILLE, demi * 2);
  x.clip();
  x.globalAlpha = 0.5;
  if (!reduit) for (let i = 0; i < 14; i++) bloc(x, e.aura!, TAILLE - ((t * (420 + (i % 4) * 130) + i * 67) % (TAILLE + 90)), cy - 60 + ((i * 37) % 120), 40 + (i % 3) * 22, 2);
  x.globalAlpha = 0.8;
  rayons(x, e.aura!, TAILLE / 2, cy, 40, 150, 16, reduit ? 0 : t * 0.5);
  x.globalAlpha = 1;
  // Il déboule, ralentit au milieu, puis file
  const w = v * 2 - 1;
  const cx = TAILLE / 2 + (reduit ? 0 : (w * 0.09 + w ** 5) * TAILLE);
  const img = s.halo![Math.floor(t * 8) % 2];
  const g = Math.min(4, 210 / s.l, 60 / s.h);
  x.translate(rond(cx), cy);
  x.scale(g, g);
  x.drawImage(img, -rond(img.width / 2), -rond(img.height / 2));
  x.restore();
}

/** Flèches au-dessus des trous : le passage vers l'étage du dessous. */
function trous(x: Ctx, p: Partie, t: number): void {
  const { cases } = p.etage;
  const saut = Math.floor(t * 3) % 3;
  for (let i = 1; i < N - 1; i++) {
    const vide = (k: number) => cases[(N - 1) * N + k] === 0;
    // Le milieu d'un trou de trois cases
    if (!vide(i - 1) || !vide(i) || !vide(i + 1) || (i > 1 && vide(i - 2) && (i - 2) % 3 === 0)) continue;
    const a = i * C + 8;
    const b = (N - 1) * C - 1 + saut;
    for (const [c, d] of [[ENCRE, 1], ['#FFFFFF', 0]] as const) for (let j = 0; j < 5; j++) bloc(x, c, a - 5 + j - d, b + j - d, 10 - j * 2 + d * 2, 1 + d * 2);
  }
}

/** Le ver remonte sa prise d'une traite, tous les étages. */
function remontee(x: Ctx, p: Partie, t: number, f: number): void {
  const total = FIN_PRISE - ETREINTE;
  const u = Math.min(1, f / total);
  const parcours = (p.etage.n + 1) * TAILLE;
  const y = parcours * u * u;
  const n = Math.max(0, p.etage.n - Math.floor(y / TAILLE));
  const reste = y % TAILLE;
  // Le fond file vers le bas ; un étage traversé n'est plus qu'une couleur
  const fond = (k: number, b: number) => {
    x.drawImage(decorEtage(k === p.etage.n ? p.etage : vide(k)), 0, b);
  };
  fond(n, reste);
  if (n > 0) fond(n - 1, reste - TAILLE);
  else if (y > p.etage.n * TAILLE) {
    // Il crève la surface
    const h = y - p.etage.n * TAILLE;
    bloc(x, '#D6F3FF', 0, 0, TAILLE, rond(h));
    for (let i = 0; i < TAILLE; i += 8) bloc(x, '#FFFFFF', i, h - 2 + Math.sin(i * 0.09 + t * 6) * 2, 8, 4);
  }
  for (let i = 0; i < 16; i++) {
    x.globalAlpha = 0.55;
    bloc(x, '#FFFFFF', (i * 47) % TAILLE, ((i * 97 + f * 900) % (TAILLE + 60)) - 50, 1, 22 + (i % 3) * 12);
  }
  x.globalAlpha = 1;
  const cx = TAILLE / 2 + Math.sin(t * 9) * 4;
  const cy = TAILLE * 0.62 - u * u * TAILLE * 0.2;
  const q = p.prise!;
  const g = loupe(q);
  const but = crochetAuDessus(q, [0, 0], g);
  ligne(x, TAILLE / 2, -2, cx + (but[0] + 4) * 2, cy + (but[1] - 13) * 2, 3, t);
  x.save();
  x.translate(rond(cx), rond(cy));
  x.scale(2, 2);
  etreinte(x, q, t, [0, 0], but, g, 1, 0.25, true, Math.sin(t * 18) * 0.09);
  x.restore();
}

const vides = new Map<number, { n: number; cases: Uint8Array; entree: number; poissons: Poisson[] }>();
function vide(n: number) {
  if (!vides.has(n)) vides.set(n, { n, cases: new Uint8Array(N * N), entree: 10, poissons: [] });
  return vides.get(n)!;
}
