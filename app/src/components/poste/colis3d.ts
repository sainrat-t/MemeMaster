/**
 * Fabrique un colis 3D à inspecter sous toutes ses faces, dans la matière des figurines du village : volume arrondi
 * (`formes.ts`, `volume3d.ts`), contour brun, papier peint sur un canvas par facette, ruban et nœud en relief.
 * Les défauts se voient sur la face et en volume : rabats ouverts, carton déchiré, gouttes, passager clandestin.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { anneau, boule, fondre, forme, tige, tour } from '../../poc/scene/village/fonte.js';
import { createOutlineMaterial, createSculptMesh, createVillageMaterial } from '../../poc/scene/village/villageMaterials.js';
import { peindreIcone } from './icones';
import { FORMES, scalaire, type Facette, type Forme, type V3, type Zone } from './formes';
import type { Decale, Leurre, SpecColis } from './regles';
import { elargir, enveloppe, etirer } from './volume3d';

export interface Colis3D {
  groupe: THREE.Group;
  forme: Forme;
  textures: THREE.Texture[];
  /** Ce qui vit sur le colis : pince qui claque, mouette qui guette, gouttes qui coulent. */
  maj: (t: number) => void;
  /** Colle la marque « RENVOYÉ » à cet endroit, dans les axes du colis. */
  marquer: (repere: THREE.Matrix4, point: THREE.Vector3, largeur: number) => void;
  liberer: () => void;
}

/** Pixels de canvas par unité 3D : tous les dessins gardent la même échelle, quelle que soit la face. */
const U = 512;
const ARRONDI = 0.055;
const ENCRE = '#4a2f20';
const POLICE = 'Fredoka, Nunito, sans-serif';
/** Place du ruban, en part de la largeur et de la profondeur : décalé, il laisse les dessins au large. */
const RUBAN = 0.31;

type Ctx = CanvasRenderingContext2D;

const melange = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

/** Un pavé a deux rubans croisés, les autres formes un seul, autour de l'axe. */
const estPave = (f: Forme) => f.axe === 'x' && f.profil.length === 4;
/** Trop ouvert pour tenir : la ficelle a sauté. */
const sansRuban = (spec: SpecColis) => spec.defaut === 'ouvert' && spec.ampleur > 0.7;

/** Plans où passent les rubans : direction, et distance au centre. */
function plansRuban(f: Forme): [V3, number][] {
  const axe: V3 = f.axe === 'x' ? [1, 0, 0] : f.axe === 'y' ? [0, 1, 0] : [0, 0, 1];
  const tour: [V3, number] = [axe, -f.long * RUBAN];
  return estPave(f) ? [tour, [[0, 0, 1], -(f.profil[1][0] - f.profil[0][0]) * RUBAN]] : [tour];
}

/** Où les rubans croisent une facette : `x` pour une bande verticale, `y` pour une horizontale (canvas, origine au centre). */
function rubans(f: Facette, forme: Forme): { x?: number; y?: number } {
  const r: { x?: number; y?: number } = {};
  if (f.creux) return r;
  for (const [n, d] of plansRuban(forme)) {
    if (Math.abs(scalaire(f.n, n)) > 0.5) continue;
    const ecart = (d - scalaire(f.c, n)) * U;
    const [ku, kv] = [scalaire(f.u, n), scalaire(f.v, n)];
    if (Math.abs(ku) > 0.5) r.x = ecart / ku;
    else r.y = -ecart / kv;
  }
  return r;
}

/** La plus grande place sans ruban, en pixels du canvas (y vers le bas) : les dessins s'y posent. */
function zoneLibre(f: Facette, forme: Forme): Zone {
  const r = rubans(f, forme);
  const marge = 26;
  const { x, y, l, h } = f.zone;
  let [x0, x1, y0, y1] = [x - l / 2, x + l / 2, -y - h / 2, -y + h / 2].map((v) => v * U);
  if (r.x !== undefined) r.x < (x0 + x1) / 2 ? (x0 = Math.max(x0, r.x + marge)) : (x1 = Math.min(x1, r.x - marge));
  if (r.y !== undefined) r.y < (y0 + y1) / 2 ? (y0 = Math.max(y0, r.y + marge)) : (y1 = Math.min(y1, r.y - marge));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, l: x1 - x0, h: y1 - y0 };
}

/** Met un dessin de `l` × `h` dans la zone : à l'échelle voulue s'il y tient, décalé sans jamais en sortir. */
function placer(z: Zone, l: number, h: number, max: number, taille: number, [dx, dy]: Decale): { x: number; y: number; k: number } {
  const tient = Math.min((z.l * 0.9) / l, (z.h * 0.88) / h);
  const k = Math.min(tient, Math.max((0.25 * U) / l, Math.min(max, tient) * taille));
  return { k, x: z.x + (dx * Math.max(0, z.l * 0.92 - l * k)) / 2, y: z.y + (dy * Math.max(0, z.h * 0.92 - h * k)) / 2 };
}

/** Place du défaut, en pixels du canvas. Grand, il prend toute la face ; petit, il se cache dans un coin. */
function cadreDefaut(spec: SpecColis, f: Facette, forme: Forme): Zone {
  if (spec.ampleur > 0.95 && !f.contour) return { x: 0, y: 0, l: f.l * U, h: f.h * U };
  const z = zoneLibre(f, forme);
  const k = Math.min(1, Math.max(spec.ampleur, (0.2 * U) / Math.min(z.l, z.h)));
  const [l, h] = [Math.min(z.l * k, z.h * k * 1.5), Math.min(z.h * k, z.l * k * 1.5)];
  const [dx, dy] = spec.decaleDefaut;
  return { l, h, x: z.x + (dx * (z.l - l)) / 2, y: z.y + (dy * (z.h - h)) / 2 };
}

function etoile(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const k = i % 2 ? r * 0.48 : r;
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  ctx.closePath();
  ctx.fill();
}

function peindrePapier(ctx: Ctx, spec: SpecColis, l: number, h: number) {
  ctx.fillStyle = spec.papier;
  ctx.fillRect(-l / 2, -h / 2, l, h);
  ctx.fillStyle = spec.teinteMotif;
  const n = 58;
  if (spec.motif === 'rayures') {
    ctx.save();
    ctx.rotate(-Math.PI / 4);
    for (let i = -16; i < 16; i++) ctx.fillRect(i * n, -900, n * 0.42, 1800);
    ctx.restore();
  } else if (spec.motif === 'vichy') {
    ctx.globalAlpha = 0.5;
    for (let i = -10; i < 10; i++) {
      ctx.fillRect(i * n, -h, n / 2, h * 2);
      ctx.fillRect(-l, i * n, l * 2, n / 2);
    }
    ctx.globalAlpha = 1;
  } else {
    for (let j = -6; j <= 6; j++) {
      for (let i = -7; i <= 7; i++) {
        const x = (i + (j % 2 ? 0.5 : 0)) * n * 1.25;
        const y = j * n * 0.95;
        if (spec.motif === 'etoiles') etoile(ctx, x, y, 17);
        else {
          ctx.beginPath();
          ctx.arc(x, y, 11, 0, 7);
          ctx.fill();
        }
      }
    }
  }
}

function peindreCarton(ctx: Ctx, spec: SpecColis, f: Facette, forme: Forme, rang: number, l: number, h: number) {
  const d = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  d.addColorStop(0, melange(spec.papier, '#fff0cf', 0.2));
  d.addColorStop(1, melange(spec.papier, '#8c5a2c', 0.14));
  ctx.fillStyle = d;
  ctx.fillRect(-l / 2, -h / 2, l, h);
  // Fibres du carton
  for (let i = 0; i < 70; i++) {
    const a = (i * 0.618) % 1;
    const b = (i * 0.379 + 0.2) % 1;
    ctx.fillStyle = i % 3 ? 'rgba(116,70,28,.12)' : 'rgba(255,240,208,.24)';
    ctx.fillRect(-l / 2 + a * l, -h / 2 + b * h, 16 + ((i * 13) % 34), 2.5);
  }
  // Ruban adhésif : il ferme le dessus et le dessous, et déborde sur les côtés
  const scotch = (x: number, y: number, w: number, k: number) => {
    ctx.fillStyle = 'rgba(255,236,190,.62)';
    ctx.fillRect(x, y, w, k);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(x, y + k * 0.14, w, k * 0.12);
  };
  if (forme.rayon && f.contour) {
    // Le bouchon du tube
    for (const [r, ton] of [[0.8, '#fff3d8'], [0.62, '#ead3a6']] as const) {
      ctx.fillStyle = ton;
      ctx.beginPath();
      ctx.arc(0, 0, (r * l) / 2, 0, 7);
      ctx.fill();
    }
  } else if (Math.abs(f.n[1]) > 0.9 && !f.courbe) {
    ctx.strokeStyle = 'rgba(92,54,24,.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-l / 2, 0);
    ctx.lineTo(l / 2, 0);
    ctx.stroke();
    const e = Math.min(30, h * 0.12);
    scotch(-l / 2, -e, l, e * 2);
  } else if (estPave(forme) && f.contour) {
    const e = Math.min(66, h * 0.2);
    for (const s of [-1, 1]) {
      ctx.fillStyle = 'rgba(255,236,190,.62)';
      ctx.fillRect(-30, s < 0 ? -h / 2 : h / 2 - e, 60, e);
    }
  }
  // Repères imprimés « haut », en bas de la grande face
  if (Math.abs(f.n[1]) < 0.1 && !f.courbe && !f.contour && !f.creux && l > 0.55 * U && h > 0.5 * U) {
    ctx.strokeStyle = 'rgba(92,54,24,.42)';
    ctx.lineWidth = 7;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const i of [0, 1]) {
      const x = (rang % 2 ? 1 : -1) * (l / 2 - 38 - i * 34);
      const y = h / 2 - 36;
      ctx.beginPath();
      ctx.moveTo(x, y + 14);
      ctx.lineTo(x, y - 16);
      ctx.moveTo(x - 11, y - 5);
      ctx.lineTo(x, y - 17);
      ctx.lineTo(x + 11, y - 5);
      ctx.stroke();
    }
  }
}

/** Arêtes éclaircies et ombre du ruban : le colis prend du volume même à plat. */
function finirFace(ctx: Ctx, spec: SpecColis, f: Facette, forme: Forme, l: number, h: number) {
  const r = sansRuban(spec) ? {} : rubans(f, forme);
  const e = (spec.cadeau ? 0.09 : 0.03) * U;
  ctx.fillStyle = 'rgba(70,36,14,.2)';
  if (r.x !== undefined) ctx.fillRect(r.x - e / 2 - 5, -h / 2, e + 13, h);
  if (r.y !== undefined) ctx.fillRect(-l / 2, r.y - e / 2 - 3, l, e + 13);
  if (f.creux) {
    // Le jour entre mal dans un creux
    ctx.fillStyle = 'rgba(66,34,14,.2)';
    ctx.fillRect(-l / 2, -h / 2, l, h);
  }
  ctx.strokeStyle = 'rgba(255,246,222,.34)';
  ctx.lineWidth = 30;
  ctx.beginPath();
  if (f.contour) {
    f.contour.forEach(([x, y]) => ctx.lineTo(x * U, -y * U));
    ctx.closePath();
  } else if (f.courbe) {
    for (const s of [-1, 1]) {
      ctx.moveTo(l > h ? (s * l) / 2 : -l / 2, l > h ? -h / 2 : (s * h) / 2);
      ctx.lineTo(l > h ? (s * l) / 2 : l / 2, l > h ? h / 2 : (s * h) / 2);
    }
  } else ctx.rect(-l / 2, -h / 2, l, h);
  ctx.stroke();
}

/** Bord dentelé d'un timbre. */
function dentele(ctx: Ctx, l: number, h: number) {
  const pas = 13;
  const [nx, ny] = [Math.round(l / pas), Math.round(h / pas)];
  ctx.beginPath();
  ctx.rect(-l / 2, -h / 2, l, h);
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) {
    ctx.moveTo(-l / 2 + (i * l) / nx + 4.4, (s * h) / 2);
    ctx.arc(-l / 2 + (i * l) / nx, (s * h) / 2, 4.4, 0, Math.PI * 2);
  }
  for (let i = 0; i <= ny; i++) for (const s of [-1, 1]) {
    ctx.moveTo((s * l) / 2 + 4.4, -h / 2 + (i * h) / ny);
    ctx.arc((s * l) / 2, -h / 2 + (i * h) / ny, 4.4, 0, Math.PI * 2);
  }
}

/** Le flamant de Floyd, sur une patte : la marque d'un vrai timbre. */
function flamant(ctx: Ctx) {
  ctx.strokeStyle = '#ffb9c8';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(14, 4);
  ctx.bezierCurveTo(40, -12, -2, -24, 12, -40);
  ctx.stroke();
  ctx.fillStyle = '#ffb9c8';
  ctx.beginPath();
  ctx.ellipse(-4, 10, 24, 15, -0.18, 0, 7);
  ctx.arc(9, -41, 9, 0, 7);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-2, 22);
  ctx.lineTo(-2, 50);
  ctx.moveTo(4, 22);
  ctx.lineTo(14, 32);
  ctx.lineTo(0, 36);
  ctx.stroke();
  ctx.fillStyle = '#2d242a';
  ctx.beginPath();
  ctx.moveTo(16, -46);
  ctx.quadraticCurveTo(30, -42, 24, -30);
  ctx.quadraticCurveTo(20, -36, 14, -36);
  ctx.fill();
}

/** Le faussaire n'a dessiné qu'un canard : cou court, bec plat, posé sur l'eau. */
function canard(ctx: Ctx, ton: string) {
  ctx.fillStyle = ton;
  ctx.beginPath();
  ctx.ellipse(-4, 16, 32, 19, 0, 0, 7);
  ctx.arc(14, -14, 17, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-32, 14);
  ctx.lineTo(-42, -6);
  ctx.lineTo(-16, 4);
  ctx.fill();
  ctx.fillStyle = '#f08a2c';
  ctx.beginPath();
  ctx.ellipse(35, -10, 10, 5.5, 0.1, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#2d242a';
  ctx.beginPath();
  ctx.arc(19, -19, 3.4, 0, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-40, 38);
  ctx.bezierCurveTo(-24, 30, -14, 46, 0, 38);
  ctx.bezierCurveTo(14, 30, 26, 46, 40, 38);
  ctx.stroke();
}

/**
 * L'étiquette d'adresse et son timbre. Sans timbre, plus on avance, moins l'oubli se voit : d'abord la case vide,
 * puis une étiquette nue, puis rien du tout. Faux : c'est un canard, jaune au début,
 * puis rose comme le flamant à partir du niveau 6 (`niveau` part de 0) : le faussaire progresse. Mêmes tons que sur son manteau (`faussaire.js`).
 */
function peindreTimbre(ctx: Ctx, spec: SpecColis, z: Zone) {
  const manque = spec.defaut === 'sans_timbre';
  if (manque && spec.niveau > 2 && spec.decaleTimbre[0] > -0.2) return;
  const { x, y, k } = placer(z, 290, 176, 1.25, spec.taillePapier, spec.decaleTimbre);
  ctx.save();
  ctx.translate(x, y);
  if (spec.niveau > 1) ctx.rotate(spec.decaleTimbre[1] * 0.12);
  ctx.scale(k, k);
  // Étiquette d'adresse
  ctx.fillStyle = 'rgba(60,32,14,.2)';
  ctx.beginPath();
  ctx.roundRect(-141, -82, 290, 174, 16);
  ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-145, -88, 290, 176, 16);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(74,47,32,.42)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  [-34, -4, 26, 54].forEach((ligne, i) => {
    ctx.beginPath();
    ctx.moveTo(-122, ligne);
    ctx.lineTo(-122 + [104, 118, 88, 62][i], ligne);
    ctx.stroke();
  });

  ctx.translate(74, 0);
  if (manque) {
    if (spec.niveau < 2) {
      ctx.strokeStyle = 'rgba(74,47,32,.3)';
      ctx.lineWidth = 4;
      ctx.strokeRect(-48, -62, 96, 124);
    }
    ctx.restore();
    return;
  }
  ctx.rotate(0.05);
  ctx.save();
  ctx.translate(4, 6);
  ctx.fillStyle = 'rgba(60,32,14,.25)';
  dentele(ctx, 112, 140);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  dentele(ctx, 112, 140);
  ctx.fill();
  ctx.fillStyle = spec.teinteTimbre;
  ctx.fillRect(-44, -58, 88, 116);
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.beginPath();
  ctx.arc(0, -6, 36, 0, 7);
  ctx.fill();
  if (spec.defaut === 'faux_timbre') canard(ctx, spec.niveau > 4 ? '#ffb9c8' : '#ffd95c');
  else flamant(ctx);
  // Cachet
  ctx.strokeStyle = 'rgba(42,34,46,.5)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-92, 22 + i * 12);
    ctx.bezierCurveTo(-70, 10 + i * 12, -52, 34 + i * 12, -14, 20 + i * 12);
    ctx.stroke();
  }
  ctx.restore();
}

/** Un autocollant : celui qui dit à qui est le colis, ou un leurre, barré ou « fragile ». */
function peindreAutocollant(ctx: Ctx, spec: SpecColis, z: Zone, decale: Decale, leurre?: Leurre) {
  // Penché, il lui faut un peu plus de place pour ne pas mordre sur l'arête
  const penche = spec.niveau < 2 ? -0.05 : decale[0] * 0.5;
  const large = 1 + Math.abs(penche) * 0.6;
  const { x, y, k } = placer(z, 236 * large, 208 * large, 1.35, spec.taillePapier, decale);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(penche);
  ctx.scale(k, k);
  ctx.fillStyle = 'rgba(54,30,14,.24)';
  ctx.beginPath();
  ctx.roundRect(-112, -94, 236, 208, 40);
  ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.strokeStyle = ENCRE;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(-118, -104, 236, 208, 40);
  ctx.fill();
  ctx.stroke();
  if (!leurre) peindreIcone(ctx, spec.indice.id);
  else if (leurre.indice) {
    peindreIcone(ctx, leurre.indice.id);
    // Rayé au gros feutre, cerné de blanc pour ressortir sur un dessin sombre
    ctx.lineCap = 'round';
    for (const [ton, w] of [['#fffaf0', 31], ['#2b2430', 17]] as const) {
      ctx.strokeStyle = ton;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(-88, -74);
      ctx.lineTo(86, 76);
      ctx.moveTo(88, -72);
      ctx.lineTo(-86, 74);
      ctx.stroke();
    }
  } else {
    // Le verre fêlé des colis fragiles
    ctx.strokeStyle = ctx.fillStyle = '#5a4a40';
    ctx.lineWidth = 10;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-40, -76);
    ctx.lineTo(40, -76);
    ctx.quadraticCurveTo(40, -8, 0, -2);
    ctx.quadraticCurveTo(-40, -8, -40, -76);
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 36);
    ctx.moveTo(-26, 38);
    ctx.lineTo(26, 38);
    ctx.moveTo(8, -74);
    ctx.lineTo(-6, -52);
    ctx.lineTo(12, -40);
    ctx.lineTo(0, -22);
    ctx.stroke();
    ctx.font = `700 42px ${POLICE}`;
    ctx.textAlign = 'center';
    ctx.fillText('FRAGILE', 0, 84);
  }
  ctx.restore();
}

/** Bord irrégulier, toujours le même pour une graine donnée. */
function dechirure(ctx: Ctx, rx: number, ry: number, graine: number, dents = 17) {
  ctx.beginPath();
  for (let i = 0; i < dents; i++) {
    const a = (i / dents) * Math.PI * 2;
    const b = 0.84 + 0.2 * Math.abs(Math.sin(i * 12.9 + graine * 4.1)) - (i % 2 ? 0.13 : 0);
    ctx.lineTo(Math.cos(a) * rx * b, Math.sin(a) * ry * b);
  }
  ctx.closePath();
}

function peindreDefaut(ctx: Ctx, spec: SpecColis, { x: cx, y: cy, l, h }: Zone) {
  const m = Math.min(l, h);
  /** Un petit défaut garde un trait fin. */
  const trait = Math.min(1, m / 300);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  if (spec.defaut === 'dechire') {
    ctx.fillStyle = '#fbead0';
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = 6 * trait;
    dechirure(ctx, l * 0.4, h * 0.41, spec.index);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b2216';
    dechirure(ctx, l * 0.32, h * 0.32, spec.index + 3);
    ctx.fill();
    // Papier de soie froissé
    ctx.save();
    dechirure(ctx, l * 0.32, h * 0.32, spec.index + 3);
    ctx.clip();
    for (const [x, y, r, t] of [[-0.18, 0.2, 0.2, '#f7c9d2'], [0.14, 0.24, 0.22, '#fff1d8'], [-0.02, 0.3, 0.17, '#f3aebb']] as const) {
      ctx.fillStyle = t;
      ctx.save();
      ctx.translate(x * l, y * h);
      dechirure(ctx, r * m, r * m, x * 40, 9);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = 6 * trait;
    ctx.beginPath();
    ctx.moveTo(-l * 0.36, -h * 0.2);
    ctx.lineTo(-l * 0.42, -h * 0.32);
    ctx.lineTo(-l * 0.46, -h * 0.34);
    ctx.moveTo(l * 0.36, h * 0.16);
    ctx.lineTo(l * 0.41, h * 0.3);
    ctx.lineTo(l * 0.46, h * 0.34);
    ctx.stroke();
  } else if (spec.defaut === 'trempe') {
    // Une petite tache est aussi plus pâle
    ctx.globalAlpha = Math.min(1, 0.4 + spec.ampleur * 0.6);
    // Auréoles : le papier fonce, bordé d'un liseré plus sombre
    const tache = (k: number, ton: string) => {
      ctx.fillStyle = ton;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        const o = 1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5);
        ctx.lineTo(Math.cos(a) * l * 0.43 * k * o, Math.sin(a) * h * 0.42 * k * o);
      }
      ctx.fill();
    };
    tache(1, 'rgba(24,66,104,.55)');
    tache(0.94, 'rgba(94,162,206,.5)');
    tache(0.62, 'rgba(28,84,130,.4)');
    ctx.strokeStyle = 'rgba(30,84,128,.6)';
    ctx.lineCap = 'round';
    for (const [x, y0, y1, w] of [[-0.24, 0.2, 0.47, 20], [0.05, 0.26, 0.44, 15], [0.27, 0.12, 0.47, 22]]) {
      ctx.lineWidth = w * trait;
      ctx.beginPath();
      ctx.moveTo(x * l, y0 * h);
      ctx.lineTo(x * l, y1 * h);
      ctx.stroke();
    }
  } else if (spec.defaut === 'ouvert') {
    ctx.fillStyle = '#3b2216';
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = 8 * trait;
    ctx.beginPath();
    ctx.roundRect(-l * 0.43, -h * 0.42, l * 0.86, h * 0.84, 12 * trait);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-l * 0.43, -h * 0.42, l * 0.86, h * 0.84, 12 * trait);
    ctx.clip();
    // Frisure de calage au fond
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    for (let i = 0; i < 46; i++) {
      const x = (((i * 0.7548776) % 1) - 0.5) * l * 0.86;
      const y = (((i * 0.5698402) % 1) - 0.5) * h * 0.84;
      ctx.strokeStyle = ['#ffe2a0', '#f3c368', '#fff3cf'][i % 3];
      ctx.beginPath();
      ctx.arc(x, y, 18, i, i + 2.4);
      ctx.stroke();
    }
  } else if (spec.defaut === 'clandestin') {
    ctx.fillStyle = '#fbead0';
    ctx.strokeStyle = ENCRE;
    ctx.lineWidth = 6 * trait;
    dechirure(ctx, m * 0.37, m * 0.37, spec.index);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b1710';
    dechirure(ctx, m * 0.31, m * 0.31, spec.index + 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Oriente un objet construit face à +Z pour le coller sur une facette, à cet endroit du canvas. */
function poserSurFace(o: THREE.Object3D, f: Facette, { x, y }: Zone) {
  const [u, v, n] = [f.u, f.v, f.n].map((a) => new THREE.Vector3(...a));
  o.position.set(...(f.c as [number, number, number])).addScaledVector(u, x / U).addScaledVector(v, -y / U);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, n));
}

/** Ruban ou ficelle, tendu autour du colis, et son nœud. */
function nouer(spec: SpecColis, f: Forme): THREE.Object3D {
  const large = spec.cadeau ? 0.09 : 0.026;
  const e = spec.cadeau ? 0.018 : 0.026;
  const o = new THREE.Group();
  const autour = -f.long * RUBAN;
  const profil = f.rayon ? f.profil : elargir(enveloppe(f.profil), e / 2);
  // Au-dessus d'un creux, la ficelle est tendue dans le vide : des segments, et non une tranche pleine
  const bandes = f.facettes.some((x) => x.creux)
    ? profil.map(([x0, y0], i) => {
        const [x1, y1] = profil[(i + 1) % profil.length];
        const g = new RoundedBoxGeometry(Math.hypot(x1 - x0, y1 - y0) + e * 0.6, e, large, 2, e / 2.05);
        return forme(g, spec.ruban, [(x0 + x1) / 2, (y0 + y1) / 2, autour], [0, 0, Math.atan2(y1 - y0, x1 - x0)]);
      })
    : [forme(etirer(f.axe, large, profil, ARRONDI, Math.min(ARRONDI, large / 2.05), f.rayon && f.rayon + e / 2, undefined, autour), spec.ruban)];
  // Le nœud : au croisement sur un pavé, sinon sur la face du dessus, ou de devant
  const dessus = f.rayon
    ? { c: [0, f.rayon, 0] as V3, n: [0, 1, 0] as V3, l: 0 }
    : f.facettes.filter((x) => !x.contour && !x.creux).reduce((a, b) => (b.n[1] + b.n[2] * 0.4 > a.n[1] + a.n[2] * 0.4 + 1e-6 ? b : a));
  const axe = new THREE.Vector3(...plansRuban(f)[0][0]);
  const n = new THREE.Vector3(...dessus.n);
  const long = axe.clone().cross(n);
  const centre = new THREE.Vector3(...dessus.c).addScaledVector(n, e / 2).addScaledVector(axe, autour);
  if (estPave(f)) {
    const p = f.profil[1][0] - f.profil[0][0];
    const h = f.profil[2][1] - f.profil[1][1];
    bandes.push(forme(new RoundedBoxGeometry(f.long + e, h + e, large, 3, Math.min(ARRONDI, large / 2.05)), spec.ruban, [0, 0, -p * RUBAN]));
    centre.z = -p * RUBAN;
  } else if (!f.rayon) centre.addScaledVector(long, -0.24 * f.facettes[f.facettes.indexOf(dessus as Facette)].l * Math.sign(long.z || long.y || 1));
  o.add(fondre(bandes, { contour: 0.0052 }));

  const fonce = melange(spec.ruban, '#5a2a1c', 0.22);
  const k = spec.cadeau ? 1 : 0.62;
  const r = (spec.cadeau ? 0.024 : 0.016) / k;
  const noeud = fondre(
    [
      // Deux boucles, deux pans, un cœur
      ...[-1, 1].flatMap((s) => [
        forme(anneau(0.066, r, 8, 20), spec.ruban, [s * 0.082 * k, 0.038 * k, 0.01], [-0.95, s * 0.5, s * 0.3], [1.15 * k, 0.8 * k, spec.cadeau ? 1.9 : k]),
        forme(tige(r * 0.9, 0.12, 4, 8), fonce, [s * 0.075 * k, 0.012, 0.085 * k], [Math.PI / 2, 0, -s * 0.62], [k * (spec.cadeau ? 1.5 : 1), k, k * 0.6]),
      ]),
      forme(boule(0.036, 12, 8), fonce, [0, 0.026 * k, 0.01], [0, 0, 0], [k * 1.1, k * 0.85, k]),
    ],
    { contour: 0.0052 },
  );
  noeud.position.copy(centre);
  noeud.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(axe, n, long));
  o.add(noeud);
  return o;
}

/** Le crabe : deux yeux sur tige et deux pinces qui claquent. */
function crabe(): { objet: THREE.Object3D; maj: (t: number) => void } {
  const objet = new THREE.Group();
  const [rouge, clair] = ['#e2503f', '#f58a72'];
  objet.add(
    fondre([
      forme(boule(0.13, 18, 12), rouge, [0, -0.02, 0.02], [0, 0, 0], [1.2, 0.82, 0.8]),
      forme(boule(0.07, 12, 8), clair, [0, -0.045, 0.1], [0, 0, 0], [1.25, 0.6, 0.4]),
      ...[-1, 1].flatMap((s) => [
        forme(tige(0.014, 0.07), rouge, [s * 0.052, 0.1, 0.06], [0.25, 0, -s * 0.15]),
        forme(boule(0.04, 12, 10), '#fffaf0', [s * 0.06, 0.155, 0.075]),
        forme(boule(0.02, 10, 8), '#2b1d1a', [s * 0.056, 0.155, 0.107]),
      ]),
    ], { contour: 0.007 }),
  );
  const pinces = [-1, 1].map((s) => {
    const bras = new THREE.Group();
    bras.position.set(s * 0.16, -0.01, 0.06);
    const mors = [-1, 1].map((m) => {
      const o = fondre([forme(boule(0.062, 12, 10), rouge, [0, m * 0.03, 0.06], [m * 0.35, 0, 0], [0.75, 0.55, 1.35])], { contour: 0.006 });
      bras.add(o);
      return o;
    });
    bras.add(fondre([forme(tige(0.026, 0.07), rouge, [-s * 0.04, -0.01, -0.02], [Math.PI / 2, 0, s * 0.6])], { contour: 0.006 }));
    objet.add(bras);
    return { bras, mors, s };
  });
  return {
    objet,
    maj: (t) => {
      objet.position.z += 0.03 + Math.sin(t * 5) * 0.02;
      objet.rotateZ(Math.sin(t * 3.4) * 0.12);
      for (const { bras, mors, s } of pinces) {
        const clac = Math.max(0, Math.sin(t * 9 + s)) * 0.5;
        mors[0].rotation.x = clac;
        mors[1].rotation.x = -clac;
        bras.rotation.set(-0.2, s * 0.35, s * (0.25 + Math.sin(t * 4.5 + s) * 0.2));
      }
    },
  };
}

/** La mouette : elle passe la tête et regarde de tous côtés. */
function mouette(): { objet: THREE.Object3D; maj: (t: number) => void } {
  const objet = new THREE.Group();
  const tete = new THREE.Group();
  const bec = (dy: number, k: number, ton: string) =>
    forme(tour([[0.034, 0], [0.03, 0.05], [0.018, 0.11], [0, 0.145]], 12, 3), ton, [0, 0.02 + dy, 0.09], [Math.PI / 2, 0, 0], [1, 1, k]);
  tete.add(
    fondre([
      forme(boule(0.11, 18, 14), '#fffaf0', [0, 0.03, 0.02], [0, 0, 0], [1, 1, 0.98]),
      forme(boule(0.1, 16, 12), '#fffaf0', [0, -0.05, -0.05], [0, 0, 0], [1.05, 0.9, 1.1]),
      bec(0.006, 0.75, '#f6a72f'),
      bec(-0.018, 0.5, '#de8420'),
      ...[-1, 1].flatMap((s) => [
        forme(boule(0.026, 12, 10), '#2b1d1a', [s * 0.058, 0.062, 0.1], [0, 0, 0], [0.9, 1.15, 0.6]),
        forme(boule(0.008, 8, 6), '#ffffff', [s * 0.054, 0.072, 0.115]),
      ]),
      ...[-0.3, 0, 0.3].map((a) => forme(tige(0.011, 0.045), '#dcd6cc', [Math.sin(a) * 0.05, 0.145, 0.01], [-0.3, 0, -a])),
    ], { contour: 0.007 }),
  );
  objet.add(tete);
  return {
    objet,
    maj: (t) => {
      tete.position.z = 0.05 + Math.sin(t * 5) * 0.02;
      tete.rotation.y = Math.sin(t * 2.6) * 0.5;
      tete.rotation.z = Math.sin(t * 4.1) * 0.12;
    },
  };
}

/** La marque d'encre laissée par le tampon. Partagée par toutes les tournées. */
let marque: THREE.CanvasTexture | null = null;
function textureMarque(): THREE.CanvasTexture {
  if (marque) return marque;
  const cv = document.createElement('canvas');
  cv.width = 640;
  cv.height = 288;
  const c = cv.getContext('2d')!;
  c.translate(320, 144);
  c.strokeStyle = c.fillStyle = '#d0231d';
  c.lineWidth = 18;
  c.beginPath();
  c.roundRect(-300, -124, 600, 248, 40);
  // Un voile clair sous l'encre : le mot se lit même sur un dessin sombre
  c.save();
  c.fillStyle = 'rgba(255,244,234,.8)';
  c.fill();
  c.restore();
  c.stroke();
  c.lineWidth = 6;
  c.beginPath();
  c.roundRect(-276, -100, 552, 200, 24);
  c.stroke();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 124px ${POLICE}`;
  c.fillText('RENVOYÉ', 0, 10, 520);
  // Encre qui n'a pas pris partout
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) {
    const x = (((i * 0.5698402) % 1) - 0.5) * 640;
    const y = (((i * 0.7548776 + 0.13) % 1) - 0.5) * 288;
    c.globalAlpha = 0.35 + (i % 5) * 0.13;
    c.beginPath();
    c.arc(x, y, 1.2 + (i % 7) * 0.55, 0, 7);
    c.fill();
  }
  marque = new THREE.CanvasTexture(cv);
  marque.colorSpace = THREE.SRGBColorSpace;
  marque.anisotropy = 4;
  return marque;
}

export function fabriquerColis3D(spec: SpecColis): Colis3D {
  const f = etapesColis(spec);
  let e = f.next();
  while (!e.done) e = f.next();
  return e.value;
}

/** Le même, par petites étapes : une par image, le colis suivant se prépare sans ralentir celui qu'on tourne. */
export function* etapesColis(spec: SpecColis): Generator<THREE.Texture | null, Colis3D, void> {
  const groupe = new THREE.Group();
  const volume = FORMES[spec.forme];
  const textures: THREE.Texture[] = [];

  const mats: THREE.Material[] = [];
  for (const [i, f] of volume.facettes.entries()) {
    const [fl, fh] = [f.l, f.h].map((v) => Math.round(v * U));
    const cv = document.createElement('canvas');
    cv.width = fl;
    cv.height = fh;
    // Peint par le processeur : la carte graphique n'a pas à rendre l'image avant de la recevoir
    const ctx = cv.getContext('2d', { willReadFrequently: true })!;
    ctx.translate(fl / 2, fh / 2);
    if (spec.cadeau) peindrePapier(ctx, spec, fl, fh);
    else peindreCarton(ctx, spec, f, volume, i, fl, fh);
    finirFace(ctx, spec, f, volume, fl, fh);
    const z = zoneLibre(f, volume);
    if (i === spec.faceIndice) peindreAutocollant(ctx, spec, z, spec.decaleIndice);
    else if (i === spec.faceTimbre) peindreTimbre(ctx, spec, z);
    else if (i === spec.faceDefaut) peindreDefaut(ctx, spec, cadreDefaut(spec, f, volume));
    for (const l of spec.leurres) if (l.facette === i) peindreAutocollant(ctx, spec, z, l.decale, l);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    textures.push(tex);
    mats.push(createVillageMaterial({ map: tex }));
    yield tex;
  }
  const geo = etirer(volume.axe, volume.long, volume.profil, ARRONDI, ARRONDI, volume.rayon, volume.facettes);
  groupe.add(new THREE.Mesh(geo, mats), new THREE.Mesh(geo, createOutlineMaterial(0.0115)));

  if (!sansRuban(spec)) groupe.add(nouer(spec, volume));
  yield null;

  let vie: ((t: number) => void) | null = null;
  if (spec.faceDefaut !== null && spec.faceDefaut !== spec.faceTimbre) {
    const socle = new THREE.Group();
    const cadre = cadreDefaut(spec, volume.facettes[spec.faceDefaut], volume);
    poserSurFace(socle, volume.facettes[spec.faceDefaut], cadre);
    groupe.add(socle);
    const [fl, fh] = [cadre.l / U, cadre.h / U];
    const m = Math.min(fl, fh);
    const envers = melange(spec.papier, '#fff0d4', 0.5);

    if (spec.defaut === 'ouvert') {
      // Deux rabats qui bâillent : grands ouverts au début, à peine soulevés ensuite
      const angle = 0.3 + 1.65 * Math.min(1, Math.max(0, (spec.ampleur - 0.34) / 0.5));
      const rabats = [-1, 1].map((s) => {
        const charniere = new THREE.Group();
        charniere.position.set(s * fl * 0.44, 0, 0.004);
        const large = fl * 0.42;
        const r = createSculptMesh(new RoundedBoxGeometry(large, fh * 0.86, 0.02, 2, 0.009), createVillageMaterial({ color: envers }), { outline: 0.007 });
        r.position.x = (-s * large) / 2;
        charniere.add(r);
        socle.add(charniere);
        return { charniere, s };
      });
      vie = (t) => rabats.forEach(({ charniere, s }) => {
        charniere.rotation.y = s * (angle + Math.sin(t * 3 + s) * 0.07);
      });
    } else if (spec.defaut === 'dechire') {
      // Lambeaux de carton qui rebiquent autour du trou
      const lambeau = new THREE.Shape();
      lambeau.moveTo(-0.075, 0);
      lambeau.quadraticCurveTo(-0.05, 0.1, 0.015, 0.17);
      lambeau.quadraticCurveTo(0.05, 0.08, 0.08, 0);
      lambeau.closePath();
      const n = 6;
      socle.add(
        fondre(
          Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2 + 0.4;
            const g = new THREE.ExtrudeGeometry(lambeau, { depth: 0.012, bevelEnabled: false });
            g.rotateX(0.95 + (i % 3) * 0.16);
            return forme(g, i % 2 ? envers : melange(envers, spec.papier, 0.4), [Math.cos(a) * fl * 0.35, Math.sin(a) * fh * 0.35, 0], [0, 0, a - Math.PI / 2], (0.8 + (i % 2) * 0.35) * Math.min(1, m / 0.7));
          }),
          { contour: 0.006 },
        ),
      );
    } else if (spec.defaut === 'trempe') {
      const eau = new THREE.MeshStandardMaterial({ color: '#5cc4ee', roughness: 0.12, metalness: 0.05, emissive: '#1d6d9a', emissiveIntensity: 0.25 });
      const gouttes = [[-0.27, 0.22, 1.2], [0.24, 0.27, 0.95], [0.02, 0.05, 1.35], [-0.16, -0.14, 0.85], [0.3, -0.06, 1.1], [-0.33, -0.02, 0.75]].slice(0, Math.round(1 + spec.ampleur * 5)).map(([x, y, s], i) => {
        const g = createSculptMesh(tour([[0.004, 0.075], [0.022, 0.03], [0.034, -0.005], [0.024, -0.03], [0, -0.038]].reverse(), 14, 3), eau, { outline: 0.005, outlineColor: '#1b5b80' });
        g.scale.set(s, s, s * 0.6).multiplyScalar(Math.min(1, 0.35 + m));
        socle.add(g);
        return { g, x: x * fl, y: y * fh, v: 0.035 + (i % 3) * 0.02, i };
      });
      vie = (t) => gouttes.forEach(({ g, x, y, v, i }) => {
        const bas = -fh * 0.42;
        const course = y - bas;
        g.position.set(x, y - ((t * v + i * 0.07) % course), 0.012);
      });
    } else if (spec.defaut === 'clandestin') {
      const intrus = spec.clandestin === 'crabe' ? crabe() : mouette();
      const echelle = Math.min(1.25, m / 0.52);
      intrus.objet.scale.setScalar(echelle);
      socle.add(intrus.objet);
      vie = (t) => {
        intrus.objet.position.set(0, 0, 0);
        intrus.objet.rotation.set(0, 0, 0);
        intrus.maj(t);
        // Aux niveaux difficiles, il se cache au fond et ne sort qu'un instant
        if (spec.ampleur < 0.7) intrus.objet.position.z -= 0.34 * echelle * (1 - Math.min(1, Math.max(0, Math.sin(t * 1.9 + spec.index) * 3 - 0.6)));
      };
    }
  }

  return {
    groupe,
    forme: volume,
    textures,
    maj: (t) => vie?.(t),
    marquer: (repere, point, largeur) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(largeur, largeur * 0.45),
        new THREE.MeshBasicMaterial({ map: textureMarque(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
      );
      m.quaternion.setFromRotationMatrix(repere);
      m.position.set(0, 0, 0.05).applyQuaternion(m.quaternion).add(point);
      m.rotateZ(0.16);
      m.name = 'marque';
      groupe.add(m);
    },
    liberer: () => {
      groupe.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
      });
      textures.forEach((t) => t.dispose());
    },
  };
}
