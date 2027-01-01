/** Intérieurs du village : la maison du joueur, le vidéoclub, le Ciné-Club, la poste et le bureau du cinéma. */
import * as THREE from 'three';
import type { MomentDuJour } from '../domain/semaine';
import { CAISSE, DECALAGE, bazarBureau } from './bazar';
import { BOIS, BOIS_CLAIR, ampoules, site, topiaire, type Chantier } from './batiments';
import { Navigateur, type Obstacle, type Terrain } from './chemin';
import { escalierCabine, hauteurEscalier, surEscalier } from './escalierCabine';
import { forme, hasard } from './lot';
import { CASSETTES, amorce, armoire, cadreAffiche, cassetteDebout, coiffeuse, etagere, fauteuil, fenetre, lampadaire, lit, ordinateur, plante, rangee, tapisRond, tele, tourne, verre } from './meubles';
import { libererScene } from './nettoyage';
import { enseigne, TableauPostIts, type Affiche } from './panneaux';
import { applique, boiseries, chantier, eclairer, finir, guirlande, paillasson, papierPeint, parquet, parquetHongrie, piece, point, sortie, toile } from './piece';
import { bibliotheque, boitesFilm, buffet, camera, chaiseRealisateur, coussin, frisePellicule, galerie, gueridon, lueurs, neon, plaid, poele, pouf, projecteurStudio, rideauxEcran, table, tapisPellicule } from './repaire';
import { television } from './interview';
import { coinReporter } from './reporter';
import { chaisesAttente, ilotColis, serpentin} from './salleAttente';
import { machineColis } from './tapisColis';
import { surfacePiece, type Surface } from './surfaces';
import type { Etape, Lieu, PointAction, Siege, Vie } from './types';

export const LUMIERE: Record<MomentDuJour, { ciel: string; hemi: string; k: number; soleil: string; ks: number }> = {
  jour: { ciel: '#ffffff', hemi: '#fff6e8', k: 2.45, soleil: '#fff0cf', ks: 1.8 },
  soir: { ciel: '#ffb27c', hemi: '#ffe2c4', k: 2.15, soleil: '#ffc58c', ks: 1.8 },
  nuit: { ciel: '#4a5fa8', hemi: '#e9d8d6', k: 1.7, soleil: '#ffd59a', ks: 1.35 },
};

type Piece = ReturnType<typeof piece>;

/** Un film par emplacement ; pas de film, rien à cet endroit. */
function accrocher(places: Affiche[] | undefined, films: { titre: string | null; url: string | null }[]) {
  places?.forEach((a, i) => {
    const cadre = a.mesh.userData.cadre as THREE.Object3D | undefined;
    a.mesh.visible = Boolean(films[i]);
    if (cadre) cadre.visible = a.mesh.visible;
    a.montrer(films[i]?.titre ?? null, films[i]?.url ?? null);
  });
}

/** Ce que ces lieux ont en commun une fois meublés. */
export function lieu(o: {
  id: Lieu['id']; p: Piece; ch: Chantier; L: number; PROF: number; obstacles: Obstacle[]; points: PointAction[]; sieges: Siege[];
  vitres: THREE.MeshBasicMaterial[]; largeur: number; etapes?: Etape[]; amis?: boolean; passants?: number; tenancier?: Vie['tenancier'];
  /** Matière du sol, hors des tapis. Du bois si rien n'est dit. */
  surface?: Surface;
  /** Lumière d'ambiance baissée (1 : normale), pour laisser vivre les lampes. */
  tamis?: number;
  /** Hors d'une pièce ronde, par exemple. */
  interdit?: Terrain['interdit'];
  television?: ReturnType<typeof television>;
  maj?: (t: number) => void; affiches?: Affiche[]; offres?: Affiche[]; tableau?: TableauPostIts;
}): Lieu {
  finir(o.p.scene, o.ch);
  const terrain: Terrain = { x0: -o.L / 2 + 0.1, x1: o.L / 2 - 0.1, z0: 0.35, z1: o.PROF, obstacles: o.obstacles, interdit: o.interdit };
  const { hemi, soleil, scene } = o.p;
  return {
    id: o.id,
    scene,
    terrain,
    nav: new Navigateur(terrain),
    points: [...o.points, sortie(o.PROF - 0.75)],
    sieges: o.sieges,
    sol: () => 0,
    surface: surfacePiece(o.surface ?? 'bois', o.ch.tapis),
    courbure: 0,
    cadre: { largeur: o.largeur, plongee: 0.5, dy: 1.5, dz: -0.5, xMax: Math.max(0, (o.L - o.largeur) / 2 + 0.25), zMin: 3.3, zMax: Math.max(3.4, o.PROF - 3.6) },
    depart: { x: 0, z: o.PROF - 1.75, dir: Math.PI },
    vie: o.amis || o.passants || o.tenancier ? { etapes: o.etapes ?? [], amis: Boolean(o.amis), passants: o.passants ?? 0, tenancier: o.tenancier } : undefined,
    ambiance: (m) => {
      const a = LUMIERE[m];
      hemi.color.set(a.hemi);
      hemi.intensity = a.k * (o.tamis ?? 1);
      soleil.color.set(a.soleil);
      soleil.intensity = a.ks * (o.tamis ?? 1);
      for (const v of o.vitres) v.color.set(a.ciel);
    },
    maj: (_dt, t, j) => {
      eclairer(soleil, j);
      o.maj?.(t);
    },
    affiches: (enCours, prochaines) => {
      // Les films de la semaine décorent le mur ; pas de film, pas de cadre
      accrocher(o.affiches, (enCours.some((f) => f.titre) ? enCours : prochaines).filter((f) => f.titre));
    },
    offres: (cassettes) => accrocher(o.offres, cassettes),
    postIts: (notes) => o.tableau?.montrer(notes),
    interview: (g) => o.television?.recevoir(g),
    detruire: () => {
      o.television?.detruire();
      o.tableau?.detruire();
      for (const a of [...(o.affiches ?? []), ...(o.offres ?? [])]) a.detruire();
      libererScene(scene);
    },
  };
}

// ---------------------------------------------------------------------------
/** Vide au départ : le joueur la meuble avec ses Bobines (`decor`). Seule l'armoire est là d'office. */
export function creerMaison(decor: readonly string[] = []): Lieu {
  const L = 8.8;
  const PROF = 7.8;
  const p = piece(L, PROF, 6, {
    mur: papierPeint('#f6e6c4', '#f2ddb4', '#eac793', L / 2.4, 6 / 2.4),
    cote: papierPeint('#efdcb6', '#ead2a6', '#dfba86', PROF / 2.4, 6 / 2.4),
    sol: parquet(L / 5, PROF / 5, ['#d09a66', '#c88f5b', '#d9a672', '#c48955']),
    fond: '#5a3f2f',
  });
  const ch = chantier();
  const s = site(ch, 0, 0);
  boiseries(s, L, PROF, 6, 4.5, ['#8a5a38', '#a9744a']);
  const obstacles: Obstacle[] = [];
  const sieges: Siege[] = [];
  const v1 = fenetre(s, -1.6, 2.72, 1.2, 1.2, ['#e0736a', '#f2958a']);

  // L'armoire, dans le coin
  const xa = 3.22;
  const za = 0.98;
  armoire(tourne(s, { x: xa, z: za, ry: -0.5 }));
  obstacles.push({ type: 'rond', x: xa, z: za, r: 0.72 }, { type: 'rond', x: xa + 0.75, z: za + 0.5, r: 0.5 }, { type: 'rond', x: xa - 0.75, z: za - 0.35, r: 0.55 });

  // Meubles débloqués / posés par le propriétaire
  if (decor.includes('lit')) {
    lit(tourne(s, { x: -3.05, z: 0.25 }));
    obstacles.push({ type: 'boite', x0: -4.0, x1: -2.1, z0: 0, z1: 2.85 });
  }
  if (decor.includes('coiffeuse')) {
    coiffeuse(tourne(s, { x: 0.2, z: 0.65 }));
    obstacles.push({ type: 'boite', x0: -0.65, x1: 1.05, z0: 0, z1: 1.15 });
  }
  if (decor.includes('canape')) {
    tapisRond(s, -0.4, 4.45, 1.55, ['#2f6f68', '#f3dcae', '#4fa396', '#6fb8aa']);
    fauteuil(s, -2.55, 4.45, Math.PI / 2, 2, ['#c98a2f', '#eab552'], obstacles, sieges);
    lampadaire(s, -3.55, 3.1);
    plante(s, 3.5, 5.65, 1.1);
    obstacles.push({ type: 'rond', x: -3.55, z: 3.1, r: 0.25 }, { type: 'rond', x: 3.5, z: 5.65, r: 0.3 });
  }

  paillasson(s, PROF - 0.75);

  const pa = point('armoire', 2.05, 2.75, 0, 0, 1.0);
  pa.boite = new THREE.Box3(new THREE.Vector3(2.1, 0, -0.2), new THREE.Vector3(4.4, 3.2, 1.9));
  pa.regard = Math.atan2(xa - 2.05, za - 2.75);
  return lieu({
    id: 'maison', p, ch, L, PROF, obstacles, sieges, vitres: [v1], largeur: 6.3,
    points: [pa],
  });
}

// ---------------------------------------------------------------------------
export function creerVideoclub(): Lieu {
  const L = 12.6;
  const PROF = 8.6;
  const moquette = toile(512, 512, (c) => {
    c.fillStyle = '#4a4f96';
    c.fillRect(0, 0, 512, 512);
    const tons = ['#6a72c4', '#f2b53a', '#e58fb0', '#57b7ab'];
    const al = hasard(12);
    for (let i = 0; i < 49; i++) {
      // Grille décalée au hasard : ni paquets, ni alignements
      const x = ((i % 7) + 0.2 + al() * 0.6) * 73;
      const y = (Math.floor(i / 7) + 0.2 + al() * 0.6) * 73;
      c.save();
      c.translate(x, y);
      c.rotate(i * 1.3);
      c.fillStyle = c.strokeStyle = tons[i % 4];
      c.lineWidth = 7;
      c.lineCap = 'round';
      if (i % 3 === 0) c.fillRect(-9, -9, 18, 18);
      else if (i % 3 === 1) {
        c.beginPath();
        c.arc(0, 0, 10, 0, 7);
        c.fill();
      } else {
        c.beginPath();
        c.moveTo(-18, 6);
        c.lineTo(-6, -6);
        c.lineTo(6, 6);
        c.lineTo(18, -6);
        c.stroke();
      }
      c.restore();
    }
  }, L / 4.5, PROF / 4.5);
  const p = piece(L, PROF, 6.4, {
    mur: papierPeint('#d8d4f4', '#cfcaf0', '#b9b3e6', L / 2.6, 6.4 / 2.6),
    cote: papierPeint('#cbc6ec', '#c2bce7', '#aca5dc', PROF / 2.6, 6.4 / 2.6),
    sol: moquette,
    fond: '#2c2a4c',
  });
  const ch = chantier();
  const s = site(ch, 0, 0);
  boiseries(s, L, PROF, 6.4, 4.8, ['#5468bd', '#6c80d8']);
  guirlande(s, L - 0.6, 4.5, 0.42);
  const obstacles: Obstacle[] = [];
  const sieges: Siege[] = [];

  // Le mur de cassettes
  for (let i = 0; i < 3; i++) etagere(s, -4.75 + i * 2.35, 2.2, 2.72, 5, i * 3);
  obstacles.push({ type: 'boite', x0: -6.0, x1: 1.2, z0: 0, z1: 0.6 });
  s.dur.ajoute(forme.boite(3.4, 0.58, 0.2, 0.12), '#f0b63f', { x: -2.4, y: 3.5, z: 0.2 });
  s.pose(enseigne('MES CASSETTES', 3.1, 0.46, { fond: null, encre: '#5a3114', taille: 0.76 }), -2.4, 3.5, 0.315);

  // Le comptoir des échanges
  const k = { x: 4.1, z: 2.15 };
  s.dur.ajoute(forme.boite(3.3, 0.86, 0.8, 0.1), ['#5468bd', '#7f94ea'], { x: k.x, y: 0.43, z: k.z });
  s.dur.ajoute(forme.boite(3.5, 0.12, 0.96, 0.05), '#fff0d2', { x: k.x, y: 0.9, z: k.z });
  for (let i = 0; i < 7; i++) s.fin.ajoute(forme.cylindre(0.14, 0.14, 0.03, 16), i % 2 ? '#ffe08a' : '#fff6e2', { x: k.x - 1.35 + i * 0.45, y: 0.45, z: k.z + 0.41, rx: Math.PI / 2 });
  // Caisse, piles de cassettes, sonnette
  s.dur.ajoute(forme.boite(0.64, 0.34, 0.52, 0.08), ['#d2433f', '#ea6a62'], { x: k.x + 1.1, y: 1.13, z: k.z });
  s.dur.ajoute(forme.boite(0.5, 0.24, 0.16, 0.06), '#ea6a62', { x: k.x + 1.1, y: 1.38, z: k.z - 0.12, rx: -0.3 });
  for (let i = 0; i < 4; i++) s.dur.ajoute(forme.boite(0.46, 0.09, 0.3, 0.03, 1), CASSETTES[i * 2], { x: k.x - 1.15, y: 1.0 + i * 0.095, z: k.z, ry: (i % 2) * 0.2 - 0.1 });
  s.dur.ajoute(forme.sphere(0.1, 14), '#f0c05c', { x: k.x - 0.5, y: 0.97, z: k.z + 0.2, sy: 0.75 });
  obstacles.push({ type: 'boite', x0: 2.35, x1: L / 2, z0: 0, z1: 2.6 });
  s.dur.ajoute(forme.boite(2.5, 0.58, 0.2, 0.12), '#f0b63f', { x: k.x, y: 3.5, z: 0.2 });
  s.pose(enseigne('ÉCHANGES', 2.2, 0.46, { fond: null, encre: '#5a3114', taille: 0.76 }), k.x, 3.5, 0.315);
  etagere(s, k.x, 2.6, 1.2, 2, 11);
  const affiches = [0, 1, 2].map((i) => cadreAffiche(s, i + 1, k.x - 0.88 + i * 0.88, 2.42, 0.62));

  // Le Rayon des échanges, face au comptoir : les cassettes que les autres proposent
  const e = { x: 4.45, z: 5.15 };
  const g = tourne(s, e);
  g.dur.ajoute(forme.boite(2.8, 0.9, 0.5, 0.08), BOIS_CLAIR, { y: 0.45 });
  g.dur.ajoute(forme.boite(2.96, 0.1, 0.7, 0.04), BOIS, { y: 0.94 });
  for (let i = 0; i < 2; i++) {
    g.dur.ajoute(forme.boite(2.7, 0.06, 0.24, 0.02, 1), BOIS, { y: 0.1 + i * 0.42, z: 0.34 });
    rangee(g, -1.32, 1.32, 0.13 + i * 0.42, 0.34, 20 + i);
  }
  const offres = [0, -0.85, 0.85].map((dx) => cassetteDebout(s, e.x + dx, 0.99, e.z + 0.02));
  obstacles.push({ type: 'boite', x0: e.x - 1.5, x1: e.x + 1.5, z0: e.z - 0.4, z1: e.z + 0.5 });

  // La télé, et le canapé pour la regarder
  const tv = tourne(s, { x: 1.76, z: 0.52 });
  tv.dur.ajoute(forme.boite(1.0, 0.6, 0.66, 0.07), BOIS, { y: 0.32 });
  tele(tourne(tv, { s: 0.86 }), 0.74);
  const ecranTv = television(0.67, 0.53);
  s.pose(ecranTv.ecran, 1.675, 1.05, 0.865);
  obstacles.push({ type: 'boite', x0: 1.2, x1: 2.35, z0: 0, z1: 0.95 });

  const blog = coinReporter(s, -4.85, 3.5, obstacles, sieges);
  fauteuil(s, 1.2, 3.35, Math.PI, 2, ['#b95e70', '#e08f9d'], obstacles, sieges);
  plante(s, 5.8, 7.4, 1.1);
  plante(s, -5.8, 7.3, 1.1);
  obstacles.push({ type: 'rond', x: 5.8, z: 7.4, r: 0.3 }, { type: 'rond', x: -5.8, z: 7.3, r: 0.3 });
  paillasson(s, PROF - 0.75);

  const pe = point('echanges', k.x - 0.8, 3.25, 1.7, 3.8, 1.35);
  pe.boite.min.x = k.x - 1.7;
  pe.boite.max.x = k.x + 1.7;
  pe.boite.max.z = 2.6;
  const po = point('offres', e.x, e.z + 1.05, 1.75, 2.45, 1.25);
  // Au-dessus des cassettes, pour ne pas les cacher
  po.ancre = [e.x, 2.0, e.z];
  // Pas plus haut que les cassettes : le comptoir est juste derrière
  po.boite.max.y = 1.75;
  po.boite.min.z = e.z - 0.5;
  po.boite.max.z = e.z + 0.5;
  return lieu({
    id: 'videoclub', surface: 'moquette', p, ch, L, PROF, obstacles, sieges, vitres: [], largeur: 6.4, affiches, offres, television: ecranTv, maj: ecranTv.maj,
    points: [point('rayons', -2.4, 1.35, 3.6, 3.8, 2.6), pe, po, blog],
    passants: 2,
    tenancier: { qui: 'gerant', x: k.x + 0.36, y: 0.8, z: 1.45, dir: 0 },
    etapes: [
      ...sieges.map((q): Etape => ({ genre: 'siege', ...q })),
      ...[-5.2, -3.8, -0.2].map((x): Etape => ({ genre: 'regard', x, z: 1.2, dir: Math.PI, humeur: 'film' })),
      { genre: 'regard', x: e.x - 0.7, z: e.z + 1.1, dir: Math.PI, humeur: 'film' },
      // À côté de la télé, pour ne pas la cacher
      { genre: 'regard', x: 0.75, z: 1.7, dir: 2.3, humeur: 'rire' },
    ],
  });
}

// ---------------------------------------------------------------------------
export function creerCineclub(): Lieu {
  const L = 12.6;
  const PROF = 8.8;
  const p = piece(L, PROF, 6.4, {
    mur: papierPeint('#3f7f7a', '#458782', '#5fa39b', L / 2.6, 6.4 / 2.6),
    cote: papierPeint('#38736e', '#3d7a75', '#54938c', PROF / 2.6, 6.4 / 2.6),
    sol: parquetHongrie(L / 3.2, PROF / 3.2, ['#9c643b', '#915a34', '#a86e44', '#89532f']),
    fond: '#233f3d',
  });
  const ch = chantier();
  const s = site(ch, 0, 0);
  boiseries(s, L, PROF, 6.4, 4.8, ['#6b4229', '#8a5a38']);
  guirlande(s, L - 0.6, 4.5, 0.42);
  const obstacles: Obstacle[] = [];
  const sieges: Siege[] = [];

  // Le tableau du club : les vrais post-it, posés dans l'appli
  const xt = -3.75;
  s.dur.ajoute(forme.boite(2.9, 1.9, 0.14, 0.08), BOIS_CLAIR, { x: xt, y: 2.24, z: 0.14 });
  s.fin.ajoute(forme.boite(2.62, 1.62, 0.06, 0.03), '#d9a870', { x: xt, y: 2.24, z: 0.2 });
  const tableau = new TableauPostIts(2.62, 1.62);
  s.pose(tableau.mesh, xt, 2.24, 0.24);
  s.dur.ajoute(forme.boite(2.2, 0.52, 0.2, 0.12), '#f0b63f', { x: xt, y: 3.5, z: 0.2 });
  s.pose(enseigne('CINÉ-CLUB', 1.95, 0.42, { fond: null, encre: '#5a3114', taille: 0.8 }), xt, 3.5, 0.315);

  galerie(s, [
    { n: 0, l: 0.64, x: -1.76, y: 2.95, z: 0.1, rz: 0.02 },
    { n: 6, l: 0.46, x: -1.76, y: 1.88, z: 0.1, rz: -0.03 },
    // Au-dessus de la bibliothèque, puis du buffet
    ...[3, 1, 4].map((n, i) => ({ n, l: 0.72, x: -L / 2 + 0.1, y: 3.72, z: 4.6 - i * 1.15, ry: Math.PI / 2 })),
    ...[7, 2, 5].map((n, i) => ({ n, l: 0.86, x: L / 2 - 0.1, y: 2.95, z: 2.1 + i * 1.3, ry: -Math.PI / 2 })),
  ]);
  frisePellicule(s, L - 0.5, 5.68);

  // L'écran, ses rideaux et le projecteur
  const xe = 1.35;
  s.dur.ajoute(forme.boite(3.9, 2.3, 0.12, 0.06), '#2f2320', { x: xe, y: 2.42, z: 0.12 });
  const film = amorce(3.6, 2.02);
  s.pose(film.mesh, xe, 2.42, 0.2);
  s.dur.ajoute(forme.cylindre(0.11, 0.11, 4.1, 14), '#d9a441', { x: xe, y: 3.64, z: 0.2, rz: Math.PI / 2 });
  s.dur.ajoute(forme.boite(4.0, 0.1, 0.1, 0.03), '#d9a441', { x: xe, y: 1.24, z: 0.2 });
  rideauxEcran(s, xe);
  const pr = tourne(s, { x: xe + 1.9, z: 6.4, ry: Math.atan2(1.9, 6.2) });
  for (let i = 0; i < 3; i++) pr.dur.ajoute(forme.cylindre(0.035, 0.035, 1.1, 8), BOIS, { x: Math.cos(i * 2.09 + 0.5) * 0.24, y: 0.52, z: Math.sin(i * 2.09 + 0.5) * 0.24, rz: Math.cos(i * 2.09 + 0.5) * 0.42, rx: -Math.sin(i * 2.09 + 0.5) * 0.42 });
  const tete = tourne(pr, { y: 1.02, rx: Math.atan2(2.42 - 1.26, Math.hypot(1.9, 6.2)) });
  tete.dur.ajoute(forme.boite(0.4, 0.44, 0.66, 0.08), ['#4a4668', '#66618a'], { y: 0.2 });
  tete.dur.ajoute(forme.cylindre(0.1, 0.13, 0.26, 14), '#d9a441', { y: 0.24, z: -0.42, rx: Math.PI / 2 });
  for (const z of [-0.24, 0.3]) {
    tete.dur.ajoute(forme.cylindre(0.3, 0.3, 0.07, 22), '#e4b65b', { y: 0.7, z, rz: Math.PI / 2 });
    tete.fin.ajoute(forme.cylindre(0.08, 0.08, 0.1, 12), '#4a4668', { y: 0.7, z, rz: Math.PI / 2 });
  }
  obstacles.push({ type: 'rond', x: xe + 1.9, z: 6.4, r: 0.4 });

  // Le salon
  tapisPellicule(s, xe, 3.85, 5.3, 3.9);
  fauteuil(s, xe, 5.1, Math.PI, 3, ['#c98a2f', '#eab552'], obstacles, sieges);
  fauteuil(s, xe - 2.35, 3.7, Math.PI / 2, 1, ['#a8424a', '#cf646a'], obstacles, sieges);
  fauteuil(s, xe + 2.35, 3.7, -Math.PI / 2, 1, ['#a8424a', '#cf646a'], obstacles, sieges);
  s.dur.ajoute(forme.boite(1.5, 0.1, 0.8, 0.05), BOIS_CLAIR, { x: xe, y: 0.42, z: 3.55 });
  for (const c of [-1, 1]) for (const d of [-1, 1]) s.dur.ajoute(forme.cylindre(0.05, 0.04, 0.38, 8), BOIS, { x: xe + c * 0.62, y: 0.2, z: 3.55 + d * 0.28 });
  table(s, xe, 0.47, 3.55);
  obstacles.push({ type: 'boite', x0: xe - 0.75, x1: xe + 0.75, z0: 3.15, z1: 3.95 });
  const canape = { x: xe, z: 5.1, dir: Math.PI };
  plaid(s, canape, -0.62);
  coussin(s, canape, 1.06, ['#2f6f68', '#4fa396']);
  coussin(s, { x: xe - 2.35, z: 3.7, dir: Math.PI / 2 }, -0.26, ['#c98a2f', '#eab552']);
  coussin(s, { x: xe + 2.35, z: 3.7, dir: -Math.PI / 2 }, 0.26, ['#f3dcae', '#fff6e2']);
  pouf(s, xe - 0.75, 2.3, ['#2f6f68', '#4fa396'], obstacles, sieges);
  pouf(s, xe + 0.75, 2.3, ['#c98a2f', '#eab552'], obstacles, sieges);

  // Vitrine à trophées, fermée et vide : les trophées viendront plus tard
  const xv = 5.1;
  const v = tourne(s, { x: xv, z: 0.42 });
  v.dur.ajoute(forme.boite(1.6, 2.5, 0.1, 0.05), '#7a4a33', { y: 1.4, z: -0.24 });
  for (const c of [-1, 1]) {
    v.dur.ajoute(forme.boite(0.12, 2.6, 0.6, 0.04), BOIS_CLAIR, { x: c * 0.82, y: 1.4 });
    // Portes vitrées, avec leur reflet et leur bouton
    s.pose(verre(0.68, 2.04), xv + c * 0.38, 1.5, 0.7);
    for (const [h, y] of [[0.08, 0.46], [0.08, 2.54]] as const) v.fin.ajoute(forme.boite(0.76, h, 0.07, 0.02, 1), '#e4b65b', { x: c * 0.38, y, z: 0.28 });
    for (const d of [-0.36, 0.36]) v.fin.ajoute(forme.boite(0.06, 2.14, 0.07, 0.02, 1), '#e4b65b', { x: c * 0.38 + d, y: 1.5, z: 0.28 });
    v.fin.ajoute(forme.sphere(0.05, 10), '#fff0c4', { x: c * 0.09, y: 1.45, z: 0.34 });
  }
  v.dur.ajoute(forme.boite(1.82, 0.36, 0.66, 0.06), BOIS, { y: 0.24 });
  v.dur.ajoute(forme.boite(1.9, 0.2, 0.74, 0.07), BOIS_CLAIR, { y: 2.74 });
  v.dur.ajoute(forme.arche(0.9, 0.06, 0.14, 0.24), BOIS_CLAIR, { y: 2.8, z: 0.2 });
  for (const y of [1.14, 1.82]) v.dur.ajoute(forme.boite(1.52, 0.05, 0.42, 0.02, 1), '#e9d3a6', { y, z: -0.02 });
  for (const y of [0.46, 1.18, 1.86]) for (const c of [-1, 1]) v.fin.ajoute(forme.cylindre(0.17, 0.19, 0.06, 18), '#a93b45', { x: c * 0.38, y: y + 0.02, z: 0 });
  ampoules(v, [[-0.4, 2.56, 0.05], [0.4, 2.56, 0.05]], 0.05);
  obstacles.push({ type: 'boite', x0: xv - 0.9, x1: L / 2, z0: 0, z1: 0.85 });

  neon(s, xv, 3.62, 0.34, '#ffb0c0');

  // Le coin lecture, au chaud
  const feu = poele(s, -5.62, 0.8);
  bibliotheque(tourne(s, { x: -L / 2, z: 3.5, ry: Math.PI / 2 }), 3.4);
  tapisRond(s, -3.8, 5.75, 1.5, ['#2f6f68', '#f3dcae', '#4fa396', '#6fb8aa']);
  const lecture = { x: -3.8, z: 5.3, dir: 0 };
  fauteuil(s, lecture.x, lecture.z, 0, 2, ['#2f6f68', '#4fa396'], obstacles, sieges);
  coussin(s, lecture, -0.72, ['#a93b45', '#cf646a']);
  coussin(s, lecture, 0.72, ['#c98a2f', '#eab552']);
  gueridon(s, -5.3, 5.75, obstacles);
  obstacles.push({ type: 'boite', x0: -L / 2, x1: -4.9, z0: 0, z1: 1.4 }, { type: 'boite', x0: -L / 2, x1: -5.7, z0: 1.75, z1: 5.25 });

  // Le buffet, puis le matériel de tournage
  buffet(tourne(s, { x: L / 2, z: 3.3, ry: -Math.PI / 2 }));
  obstacles.push({ type: 'boite', x0: L / 2 - 0.7, x1: L / 2, z0: 1.95, z1: 4.65 });
  chaiseRealisateur(s, 5.0, 5.7, -0.6, ['#a93b45', '#cf646a'], obstacles, sieges);
  camera(s, 5.5, 7.4, -2.5, obstacles);
  boitesFilm(s, 4.55, 0, 7.55, 5, 0.27, 4);
  projecteurStudio(s, -5.5, 7.6, 2.4, obstacles);
  plante(s, -5.75, 6.7, 0.95);
  plante(s, 5.85, 5.0, 0.95);
  obstacles.push({ type: 'rond', x: 4.55, z: 7.55, r: 0.28 }, { type: 'rond', x: -5.75, z: 6.7, r: 0.28 }, { type: 'rond', x: 5.85, z: 5.0, r: 0.28 });
  paillasson(s, PROF - 0.75);

  // Lumières douces : lampe, écran, projecteur de studio, buffet, néon
  lueurs(s, [
    { x: -5.2, y: 0.05, z: 5.9, rx: -Math.PI / 2, r: 1.5, ton: '#d98f4a' },
    { x: xe, y: 0.05, z: 1.7, rx: -Math.PI / 2, r: 2.5, ton: '#ffdca0' },
    { x: -4.7, y: 0.05, z: 7.0, rx: -Math.PI / 2, r: 1.1, ton: '#b8915a' },
    { x: 5.3, y: 0.05, z: 2.9, rx: -Math.PI / 2, r: 1.5 },
    { x: xv, y: 3.62, z: 0.12, r: 0.95, ton: '#ff7f9c' },
    { x: -1.76, y: 3.3, z: 0.16, r: 1.1 },
  ], 0.42);

  const pv = point('vitrine', xv, 1.4, 0.95, 3.0, 1.1);
  pv.boite.max.z = 0.8;

  return lieu({
    id: 'cineclub', p, ch, L, PROF, obstacles, sieges, vitres: [], largeur: 6.4, tamis: 0.84, tableau,
    maj: (t) => {
      film.maj(t);
      feu(t);
    },
    points: [point('club', xt, 1.35, 1.5, 3.8, 1.5), pv],
    amis: true,
    passants: 1,
    etapes: [
      ...sieges.map((q): Etape => ({ genre: 'siege', ...q })),
      { genre: 'regard', x: -4.4, z: 1.3, dir: Math.PI, humeur: 'rire' },
      { genre: 'regard', x: xv, z: 1.7, dir: Math.PI, humeur: 'coeur' },
      { genre: 'regard', x: -4.9, z: 3.4, dir: -Math.PI / 2, humeur: 'film' },
      { genre: 'regard', x: 5.1, z: 2.7, dir: Math.PI / 2, humeur: 'note' },
      { genre: 'regard', x: 2.4, z: 7.2, dir: Math.PI, humeur: 'film' },
    ],
  });
}

// ---------------------------------------------------------------------------
export function creerPoste(): Lieu {
  const L = 12.4;
  const PROF = 9;
  const carreaux = toile(256, 256, (c) => {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      c.fillStyle = (i + j) % 2 ? '#dfe5b4' : '#fbf6e0';
      c.fillRect(i * 128, j * 128, 128, 128);
      c.strokeStyle = 'rgba(120,120,60,.25)';
      c.lineWidth = 3;
      c.strokeRect(i * 128, j * 128, 128, 128);
    }
  }, L / 1.8, PROF / 1.8);
  const p = piece(L, PROF, 6, {
    mur: papierPeint('#f7f0cf', '#f1e8bd', '#dcd28e', L / 2.4, 6 / 2.4),
    cote: papierPeint('#efe7c0', '#e8deae', '#d2c780', PROF / 2.4, 6 / 2.4),
    sol: carreaux,
    fond: '#4d5220',
  });
  const ch = chantier();
  const s = site(ch, 0, 0);
  boiseries(s, L, PROF, 6, 4.5, ['#8c9726', '#a9b52c']);
  guirlande(s, L - 0.6, 4.2, 0.42);
  const obstacles: Obstacle[] = [];
  const sieges: Siege[] = [];

  // Casiers à courrier, derrière le comptoir
  s.dur.ajoute(forme.boite(4.3, 1.9, 0.1, 0.04), '#6b4630', { y: 2.15, z: 0.12 });
  for (let i = 0; i < 9; i++) s.dur.ajoute(forme.boite(0.07, 1.9, 0.36, 0.02, 1), BOIS_CLAIR, { x: -2.12 + i * 0.53, y: 2.15, z: 0.28 });
  for (let j = 0; j < 5; j++) s.dur.ajoute(forme.boite(4.34, 0.07, 0.38, 0.02, 1), BOIS_CLAIR, { y: 1.22 + j * 0.465, z: 0.28 });
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 4; j++) {
      const v = (i * 5 + j * 3) % 7;
      const x = -1.855 + i * 0.53;
      const y = 1.27 + j * 0.465;
      if (v < 2) s.fin.ajoute(forme.boite(0.38, 0.3, 0.22, 0.04), v ? '#c9995f' : '#d8b07a', { x, y: y + 0.15, z: 0.3 });
      else if (v < 6) for (let k = 0; k < v - 1; k++) {
        s.fin.ajoute(forme.boite(0.05, 0.27, 0.24, 0.01, 1), ['#fffdf4', '#bfe3ea', '#f6b7cd', '#ffe08a'][(k + i) % 4], { x: x - 0.12 + k * 0.09, y: y + 0.14, z: 0.32, rz: 0.12 });
      }
    }
  s.dur.ajoute(forme.boite(2.3, 0.54, 0.2, 0.12), '#a9b52c', { y: 3.6, z: 0.2 });
  s.pose(enseigne('COURRIER', 2.0, 0.44, { fond: null, encre: '#fffbe9', taille: 0.8 }), 0, 3.6, 0.315);

  // Le comptoir
  const zc = 2.15;
  s.dur.ajoute(forme.boite(5.0, 0.86, 0.8, 0.1), ['#8c9726', '#b3bf33'], { y: 0.43, z: zc });
  s.dur.ajoute(forme.boite(5.2, 0.12, 0.96, 0.05), BOIS_CLAIR, { y: 0.9, z: zc });
  for (let i = 0; i < 5; i++) {
    const x = -1.95 + i * 0.975;
    s.fin.ajoute(forme.boite(0.74, 0.5, 0.04, 0.04), '#fffbe9', { x, y: 0.44, z: zc + 0.41 });
    for (const c of [-1, 1]) s.fin.ajoute(forme.boite(0.4, 0.03, 0.02, 0.01, 1), '#c9a86a', { x: x + c * 0.17, y: 0.54, z: zc + 0.44, rz: c * 0.5 });
  }
  // Balance, tampon, cloche, colis
  s.dur.ajoute(forme.boite(0.46, 0.34, 0.4, 0.09), ['#d2433f', '#ea6a62'], { x: -1.6, y: 1.13, z: zc });
  s.dur.ajoute(forme.cylindre(0.3, 0.26, 0.05, 20), '#e6e2d6', { x: -1.6, y: 1.36, z: zc });
  s.fin.ajoute(forme.cylindre(0.13, 0.13, 0.03, 18), '#fffaf0', { x: -1.6, y: 1.13, z: zc + 0.2, rx: Math.PI / 2 });
  s.dur.ajoute(forme.boite(0.44, 0.32, 0.36, 0.04), '#d8b07a', { x: -1.6, y: 1.55, z: zc, ry: 0.2 });
  s.fin.ajoute(forme.boite(0.08, 0.33, 0.37, 0.01, 1), '#e0544e', { x: -1.6, y: 1.55, z: zc, ry: 0.2 });
  s.dur.ajoute(forme.sphere(0.1, 14), '#f0c05c', { x: 0.1, y: 0.97, z: zc + 0.2, sy: 0.75 });
  s.dur.ajoute(forme.cylindre(0.1, 0.12, 0.08, 12), '#7b4d2f', { x: 1.3, y: 1.0, z: zc });
  s.dur.ajoute(forme.sphere(0.08, 10), '#94613a', { x: 1.3, y: 1.12, z: zc });
  for (let i = 0; i < 3; i++) s.fin.ajoute(forme.boite(0.4, 0.025, 0.28, 0.01, 1), ['#fffdf4', '#bfe3ea', '#fffdf4'][i], { x: 1.85, y: 0.975 + i * 0.027, z: zc, ry: i * 0.25 - 0.2 });
  obstacles.push({ type: 'boite', x0: -2.65, x1: 2.65, z0: 0, z1: 2.6 });

  // Colis en attente et boîte aux lettres
  for (const [x, y, z, k, t] of [[3.5, 0, 0.75, 0.86, '#d8b07a'], [4.15, 0, 1.45, 0.6, '#c9995f'], [3.45, 0.7, 0.75, 0.56, '#e0bd8a'], [3.1, 0, 1.5, 0.46, '#c9995f']] as const) {
    s.dur.ajoute(forme.boite(k, k * 0.8, k * 0.9, 0.05), t, { x, y: y + k * 0.4, z, ry: k });
    s.fin.ajoute(forme.boite(k * 0.16, k * 0.82, k * 0.92, 0.01, 1), '#fff0d2', { x, y: y + k * 0.4, z, ry: k });
  }
  obstacles.push({ type: 'boite', x0: 2.65, x1: 4.6, z0: 0, z1: 1.8 });
  const xl = 5.45;
  s.dur.ajoute(forme.cylindre(0.3, 0.3, 1.0, 20), ['#c23d38', '#e0544e'], { x: xl, y: 0.54, z: 1.0 });
  s.dur.ajoute(forme.sphere(0.34, 18), '#ea6a62', { x: xl, y: 1.05, z: 1.0, sy: 0.55 });
  s.fin.ajoute(forme.boite(0.34, 0.06, 0.06, 0.02, 1), '#4a1f1c', { x: xl, y: 0.86, z: 1.29 });
  s.fin.ajoute(forme.boite(0.28, 0.22, 0.03, 0.02, 1), '#fff6e2', { x: xl, y: 0.58, z: 1.3 });
  obstacles.push({ type: 'rond', x: xl, z: 1.0, r: 0.34 });
  const v1 = fenetre(s, 4.4, 2.8, 1.5, 1.2, ['#a9b52c', '#c9d455']);

  // À gauche : les tapis roulants (mini-jeu de tri chez Floyd), l'îlot plaqué au mur gauche pour dégager le passage, puis les chaises
  const colisRoulent = machineColis(s, p.scene, -4.5);
  s.dur.ajoute(forme.boite(1.7, 0.46, 0.16, 0.1), '#a9b52c', { x: -4.98, y: 4.02, z: 0.62 });
  s.pose(enseigne('TRI COLIS', 1.48, 0.36, { fond: null, encre: '#fffbe9', taille: 0.78 }), -4.98, 4.02, 0.715);
  obstacles.push({ type: 'boite', x0: -L / 2, x1: -2.95, z0: 0, z1: 1.2 });
  ilotColis(s, -5.68, 3.55, obstacles, Math.PI / 2);
  const xc = -4.1;
  const zc2 = 6.15;
  s.fin.ajoute(forme.boite(2.9, 0.03, 2.9, 0.01, 1), '#a9b52c', { x: xc, y: 0.015, z: zc2 });
  s.fin.ajoute(forme.boite(2.6, 0.02, 2.6, 0.01, 1), '#c4cf52', { x: xc, y: 0.034, z: zc2 });
  const coques: [string, string][] = [['#c9705f', '#ea9a88'], ['#d9a13a', '#f4cb70'], ['#4f9f90', '#86c9ba']];
  chaisesAttente(s, xc - 1.15, zc2, Math.PI / 2, 3, coques, obstacles, sieges);
  chaisesAttente(s, xc + 1.15, zc2, -Math.PI / 2, 3, coques, obstacles, sieges);

  // À droite : la file
  const file = serpentin(s, 1.6, 6.05, 3.95, obstacles);

  plante(s, -5.75, 8.2, 1.1);
  plante(s, 5.75, 8.2, 1.1);
  plante(s, 5.75, 2.55, 1.0);
  obstacles.push({ type: 'rond', x: -5.75, z: 8.2, r: 0.3 }, { type: 'rond', x: 5.75, z: 8.2, r: 0.3 }, { type: 'rond', x: 5.75, z: 2.55, r: 0.3 });
  paillasson(s, PROF - 0.75);

  const pc = point('courrier', -0.75, 3.25, 2.5, 3.8, 1.5);
  pc.boite.min.x = -2.5;
  pc.boite.max.x = 2.5;
  pc.boite.max.z = 2.6;
  const pt = point('tri', -4.3, 2.0, 1.8, 4.3, 1.65);
  pt.boite.min.x = -5.9;
  pt.boite.max.x = -3.1;
  pt.boite.max.z = 1.3;
  return lieu({
    id: 'poste', surface: 'pierre', p, ch, L, PROF, obstacles, sieges, vitres: [v1], largeur: 6.3,
    points: [pc, pt],
    maj: colisRoulent,
    passants: 4,
    tenancier: { qui: 'facteur', x: 0.75, y: 0.4, z: 1.45, dir: 0 },
    etapes: [
      ...sieges.map((q): Etape => ({ genre: 'siege', ...q })),
      { genre: 'regard', x: 1.2, z: 3.3, dir: Math.PI, humeur: 'coeur' },
      { genre: 'regard', x: xl, z: 1.9, dir: Math.PI, humeur: 'note' },
      { genre: 'regard', x: -4.6, z: 1.9, dir: Math.PI, humeur: 'coeur' },
      ...file.map((q): Etape => ({ genre: 'regard', ...q })),
    ],
  });
}

// ---------------------------------------------------------------------------
/** Le bureau du gérant, derrière le hall. Tout se joue sur l'ordinateur ; à droite, l'escalier monte à la cabine d'Émile. */
export function creerBureau(): Lieu {
  const L = 10.4;
  const PROF = 7.6;
  const p = piece(L, PROF, 6, {
    mur: papierPeint('#cfe0cf', '#c5d9c6', '#a9c6ae', L / 2.4, 6 / 2.4),
    cote: papierPeint('#c4d7c5', '#bad0bc', '#9fbda5', PROF / 2.4, 6 / 2.4),
    sol: parquet(L / 5, PROF / 5, ['#b87f50', '#af7647', '#c28a5a', '#aa7143']),
    fond: '#33463d',
  });
  const ch = chantier();
  const droit = site(ch, 0, 0);
  boiseries(droit, L, PROF, 6, 4.5, ['#6b4229', '#8a5a38']);
  // Meubles, obstacles et sièges s'écrivent sans tenir compte du décalage, appliqué à la fin
  const s = site(ch, DECALAGE, 0);
  const obstacles: Obstacle[] = [];
  const sieges: Siege[] = [];

  // Le bureau et son ordinateur
  const d = { x: 0.2, z: 1.15 };
  s.dur.ajoute(forme.boite(3.5, 0.12, 1.3, 0.05), BOIS_CLAIR, { x: d.x, y: 0.88, z: d.z });
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.86, 0.82, 1.1, 0.06), BOIS, { x: d.x + c * 1.25, y: 0.42, z: d.z });
    for (let i = 0; i < 2; i++) {
      s.fin.ajoute(forme.boite(0.7, 0.3, 0.06, 0.03), '#a9744a', { x: d.x + c * 1.25, y: 0.25 + i * 0.36, z: d.z + 0.55 });
      s.fin.ajoute(forme.sphere(0.045, 10), '#f0c05c', { x: d.x + c * 1.25, y: 0.25 + i * 0.36, z: d.z + 0.6 });
    }
  }
  ordinateur(s, d.x, 0.94, d.z - 0.2);
  // Lampe, tasse, papiers
  s.dur.ajoute(forme.cylindre(0.15, 0.17, 0.05, 16), '#d9a441', { x: d.x - 1.42, y: 0.97, z: d.z - 0.2 });
  s.dur.ajoute(forme.cylindre(0.025, 0.025, 0.5, 8), '#d9a441', { x: d.x - 1.42, y: 1.22, z: d.z - 0.2 });
  s.ampoule.ajoute(forme.cylindre(0.13, 0.24, 0.26, 16), ['#ffe2a0', '#fff6da'], { x: d.x - 1.42, y: 1.54, z: d.z - 0.2 });
  s.dur.ajoute(forme.cylindre(0.09, 0.08, 0.18, 14), ['#e0544e', '#fc736d'], { x: d.x + 1.18, y: 1.03, z: d.z + 0.36 });
  for (let i = 0; i < 3; i++) s.fin.ajoute(forme.boite(0.34, 0.02, 0.44, 0.005, 1), ['#fffdf4', '#ffe08a', '#fffdf4'][i], { x: d.x + 1.42, y: 0.955 + i * 0.022, z: d.z - 0.1, ry: i * 0.2 - 0.15 });
  obstacles.push({ type: 'boite', x0: d.x - 1.85, x1: d.x + 1.85, z0: 0, z1: d.z + 0.75 });

  // Classeurs, bobines et fenêtre
  for (let i = 0; i < 2; i++) {
    const x = 2.75 + i * 0.86;
    s.dur.ajoute(forme.boite(0.8, 1.7, 0.7, 0.06), ['#4f8f83', '#6fb0a2'], { x, y: 0.88, z: 0.48 });
    for (let j = 0; j < 3; j++) {
      s.fin.ajoute(forme.boite(0.66, 0.46, 0.05, 0.03), '#8cc6b9', { x, y: 0.36 + j * 0.53, z: 0.83 });
      s.fin.ajoute(forme.boite(0.24, 0.05, 0.05, 0.02, 1), '#f0c05c', { x, y: 0.42 + j * 0.53, z: 0.87 });
    }
  }
  for (let i = 0; i < 3; i++) s.dur.ajoute(forme.cylindre(0.3, 0.3, 0.09, 22), i % 2 ? '#f0c05c' : '#9aa3b5', { x: 2.8 + (i % 2) * 0.05, y: 1.78 + i * 0.1, z: 0.46 });
  plante(tourne(s, { x: 3.65, y: 1.73, z: 0.46, s: 0.62 }), 0, 0);
  obstacles.push({ type: 'boite', x0: 2.25, x1: 4.3, z0: 0, z1: 0.95 });
  const v1 = fenetre(s, -2.6, 2.1, 1.2, 1.2, ['#e2a63a', '#f4c766']);
  const affiches = [0, 1, 2, 3, 4].map((i) => cadreAffiche(s, i + 1, -0.85 + i * 0.8, 3.1 + (i % 2) * 0.05, 0.6, [-0.03, 0.05, 0.04, -0.05, 0.06][i]));

  bazarBureau(s, d, obstacles);

  // Coin salon et tapis
  tapisRond(s, 0.2, 4.4, 1.7, ['#2f6f68', '#f3dcae', '#4fa396', '#6fb8aa']);
  fauteuil(s, -2.45, 4.3, Math.PI / 2, 2, ['#b95e70', '#e08f9d'], obstacles, sieges);
  lampadaire(s, -3.3, 2.75);
  // Pas devant le carton de cassettes : elle boucherait la caméra quand le joueur sort son téléphone
  plante(s, 4.3, 6.05, 1.15);
  plante(s, -3.75, 6.2, 1.0);
  obstacles.push({ type: 'rond', x: -3.3, z: 2.75, r: 0.24 }, { type: 'rond', x: 4.3, z: 6.05, r: 0.3 }, { type: 'rond', x: -3.75, z: 6.2, r: 0.3 });
  paillasson(droit, PROF - 0.75);
  for (const o of obstacles) {
    if (o.type === 'rond') o.x += DECALAGE;
    else {
      o.x0 += DECALAGE;
      o.x1 += DECALAGE;
    }
  }
  for (const q of sieges) q.x += DECALAGE;
  const escalier = escalierCabine(droit, obstacles);

  const xo = d.x + DECALAGE;
  // Un peu à gauche, pour ne pas cacher l'écran
  const po = point('ordinateur', xo - 0.95, 2.4, 0, 0, 1.6);
  po.boite = new THREE.Box3(new THREE.Vector3(xo - 1.75, 0, -0.2), new THREE.Vector3(xo + 1.75, 2.8, 1.85));
  po.ancre = [xo, 2.5, d.z];
  po.regard = Math.atan2(xo - po.x, d.z - po.z);
  // Le carton de cassettes : toute la Vidéothèque du joueur
  const xk = CAISSE.x + DECALAGE;
  const carton = point('carton', xk - 0.1, CAISSE.z + 1, CAISSE.z, 1.5, 1.1);
  carton.boite = new THREE.Box3(new THREE.Vector3(xk - 0.65, 0, CAISSE.z - 0.55), new THREE.Vector3(xk + 0.65, 1.1, CAISSE.z + 0.55));
  carton.ancre = [xk, 1.5, CAISSE.z];
  carton.regard = Math.PI;
  const base = lieu({
    id: 'bureau', p, ch, L, PROF, obstacles, sieges, vitres: [v1], largeur: 6.3, affiches,
    points: [po, carton, escalier.point],
    maj: escalier.maj,
  });
  return {
    ...base,
    sol: hauteurEscalier,
    surface: (x, z) => (surEscalier(x, z) ? 'ponton' : base.surface(x, z)),
  };
}
