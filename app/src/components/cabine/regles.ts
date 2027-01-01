/**
 * Les règles d'« En cabine ! », sans dessin ni son : Émile joue un motif d'une mesure, le joueur le refait à la mesure suivante.
 * Tout le déroulé (`derouler`) est écrit d'avance à partir de la graine, en secondes : la musique, la scène et le jugement lisent la même partition.
 * La machine choisie n'apparaît nulle part ici : elle ne change que le décor.
 */

export type Jugement = 'perfect' | 'excellent' | 'good' | 'miss';

/** Écart toléré autour de l'instant juste, en secondes. Au-delà de `good`, c'est raté. */
export const FENETRES: Record<Exclude<Jugement, 'miss'>, number> = { perfect: 0.045, excellent: 0.09, good: 0.145 };
/** Un coup raté de peu ne compte qu'une fois : ni « oublié », ni « en trop ». */
const RATTRAPAGE = 0.32;
export const ERREURS_MAX = 5;
export const ECHANGES_PAR_NIVEAU = 3;

/**
 * Un motif : huit croches, « 1 et 2 et 3 et 4 et ». `x` : un coup. `o` : on appuie et on tient ; `|` : on relâche, un, deux ou trois temps plus tard.
 * Aucun n'est écrit d'avance : chaque échange en tire un parmi tous ceux qui respectent son palier, et une séance ne joue jamais deux fois le même.
 */
export interface Palier {
  /** Gestes jugés dans la mesure : coups, appuis et relâchements. */
  gestes: readonly [number, number];
  /** Coups tombés entre deux temps, sans rien juste avant. */
  contretemps: readonly [number, number];
  /** Coups serrés à la suite, au plus. 1 : jamais deux croches collées. */
  suite: number;
  /** Il en faut au moins deux collés. */
  serre?: boolean;
  /** Chance d'avoir un appui tenu. */
  tenue: number;
  /** Durée minimale d'un appui tenu, en croches. */
  longue?: number;
  /** Croche où le premier coup tombe au plus tard. */
  entree?: number;
}

export interface Niveau {
  titre: string;
  /** Ce qu'il faut faire de nouveau, en une phrase. */
  regle: string;
  bpm: number;
  /** Un par échange, du plus simple au plus corsé. */
  paliers: readonly Palier[];
}

const AUCUN = [0, 0] as const;

export const NIVEAUX: readonly Niveau[] = [
  {
    titre: 'Ouverture', regle: 'Écoute Émile, puis refais le même rythme', bpm: 95,
    paliers: [
      { gestes: [2, 3], contretemps: AUCUN, suite: 1, tenue: 0 },
      { gestes: [3, 3], contretemps: AUCUN, suite: 1, tenue: 0, entree: 2 },
      { gestes: [3, 4], contretemps: AUCUN, suite: 1, tenue: 0, entree: 2 },
    ],
  },
  {
    titre: 'Tracking', regle: 'Barre longue : garde appuyé, relâche au clic', bpm: 102,
    paliers: [
      { gestes: [2, 3], contretemps: AUCUN, suite: 1, tenue: 1, longue: 4, entree: 2 },
      { gestes: [3, 3], contretemps: AUCUN, suite: 1, tenue: 1, entree: 2 },
      { gestes: [3, 4], contretemps: AUCUN, suite: 1, tenue: 1, entree: 2 },
    ],
  },
  {
    titre: 'Double-temps', regle: 'Deux points serrés : deux coups dans le temps', bpm: 108,
    paliers: [
      { gestes: [3, 3], contretemps: AUCUN, suite: 2, serre: true, tenue: 0 },
      { gestes: [4, 4], contretemps: AUCUN, suite: 3, serre: true, tenue: 0.2 },
      { gestes: [4, 5], contretemps: AUCUN, suite: 3, serre: true, tenue: 0.25 },
    ],
  },
  {
    titre: 'Contre-temps', regle: 'Des coups tombent entre les temps', bpm: 115,
    paliers: [
      { gestes: [3, 4], contretemps: [1, 1], suite: 1, tenue: 0 },
      { gestes: [4, 5], contretemps: [1, 1], suite: 2, tenue: 0.25 },
      { gestes: [4, 5], contretemps: [1, 2], suite: 2, tenue: 0.35 },
    ],
  },
  {
    titre: 'Poursuite', regle: 'Les motifs se remplissent', bpm: 122,
    paliers: [
      { gestes: [5, 5], contretemps: [0, 1], suite: 3, serre: true, tenue: 0.25 },
      { gestes: [5, 6], contretemps: [0, 1], suite: 3, serre: true, tenue: 0.3 },
      { gestes: [5, 6], contretemps: [1, 2], suite: 3, serre: true, tenue: 0.35 },
    ],
  },
  {
    titre: 'Faux contact', regle: 'La lumière saute : fie-toi à l’oreille', bpm: 128,
    paliers: [
      { gestes: [4, 5], contretemps: [1, 1], suite: 2, tenue: 0.2 },
      { gestes: [5, 5], contretemps: [1, 2], suite: 2, tenue: 0.3 },
      { gestes: [5, 6], contretemps: [1, 2], suite: 3, tenue: 0.3 },
    ],
  },
  {
    titre: 'Climax final', regle: 'Tout, jusqu’au générique', bpm: 135,
    paliers: [
      { gestes: [5, 6], contretemps: [0, 1], suite: 3, serre: true, tenue: 0.3 },
      { gestes: [6, 6], contretemps: [0, 2], suite: 3, serre: true, tenue: 0.35 },
      { gestes: [6, 7], contretemps: [0, 2], suite: 4, serre: true, tenue: 0.25 },
    ],
  },
];

/** Bobines par échange réussi, à chaque niveau. Double de `cabin_pay` (`backend/app/core/constants.py`). */
export const PAIE_DEFAUT: readonly number[] = [2, 2, 3, 3, 4, 4, 5];
/** Prime de fin de séance, pour une séance entièrement « Perfect ». */
export const PRIME_DEFAUT = 48;
/** Ce que vaut chaque note dans la précision. Double de `WEIGHTS` (`backend/app/services/cabin_service.py`). */
export const POIDS: Record<Jugement, number> = { perfect: 1, excellent: 0.7, good: 0.35, miss: 0 };

export type Notes = Record<Jugement, number>;

/** De 0 à 1. */
export function precision(n: Notes): number {
  const total = n.perfect + n.excellent + n.good + n.miss;
  return total ? (Object.keys(POIDS) as Jugement[]).reduce((s, j) => s + POIDS[j] * n[j], 0) / total : 0;
}

/** Les échanges réussis paient au tarif de leur niveau ; la prime ne tombe qu'au générique, et récompense la précision au carré. */
export function bobinesPour(reussis: readonly number[], notes: Notes, fini: boolean, paie = PAIE_DEFAUT, prime = PRIME_DEFAUT): number {
  const acquis = reussis.reduce((s, n, i) => s + n * paie[i], 0);
  return acquis + (fini ? Math.round(prime * precision(notes) ** 2) : 0);
}

/** Niveau atteint, de 1 à 7 : le dernier où un échange est réussi. */
export function niveauAtteint(reussis: readonly number[]): number {
  return Math.max(1, reussis.reduce((n, v, i) => (v ? i + 1 : n), 0));
}

/** Tirage à graine : la même séance se rejoue à l'identique. */
export function tirage(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Coup {
  /** Croche du motif, de 0 à 7. */
  pas: number;
  /** Croche où l'on relâche. Absente : un coup sec. */
  fin?: number;
}

export function lireMotif(motif: string): Coup[] {
  const coups: Coup[] = [];
  [...motif].forEach((c, pas) => {
    if (c === 'x') coups.push({ pas });
    else if (c === 'o') coups.push({ pas, fin: motif.indexOf('|', pas) });
  });
  return coups;
}

interface Trait {
  motif: string;
  gestes: number;
  contretemps: number;
  suite: number;
  /** Durée du plus court appui tenu, 0 s'il n'y en a pas. */
  tenue: number;
  entree: number;
}

/** Toutes les mesures qui se jouent d'un pouce : on ne tient que depuis un temps, jamais deux tenues collées par un coup, et rien ne s'arrête avant la moitié. */
function toutesLesMesures(debut = ''): string[] {
  const i = debut.length;
  if (i === 8) return /^(\.\.)?[xo]/.test(debut) && /[x|]/.test(debut.slice(4)) && !debut.includes('|xo') ? [debut] : [];
  const suites = ['.', 'x'];
  if (i % 2 === 0) for (const n of [2, 4, 6]) if (i + n < 8) suites.push(`o${'-'.repeat(n - 1)}|`);
  return suites.flatMap((q) => toutesLesMesures(debut + q));
}

function mesurer(motif: string): Trait {
  const c = [...motif];
  const frappe = (i: number) => c[i] === 'x' || c[i] === 'o';
  let suite = 0;
  let d = 0;
  for (let i = 0; i < 8; i++) suite = Math.max(suite, (d = frappe(i) ? d + 1 : 0));
  const tenues = lireMotif(motif).flatMap((q) => (q.fin === undefined ? [] : [q.fin - q.pas]));
  return {
    motif,
    gestes: c.filter((q) => q !== '.' && q !== '-').length,
    contretemps: c.filter((q, i) => q === 'x' && i % 2 === 1 && !frappe(i - 1)).length,
    suite,
    tenue: tenues.length ? Math.min(...tenues) : 0,
    entree: c.findIndex((q) => q !== '.'),
  };
}

let mesuresJouables: Trait[] | null = null;

/** Les motifs qu'un palier accepte, avec ou sans appui tenu. */
export function motifsPossibles(p: Palier, tenu: boolean): string[] {
  mesuresJouables ??= toutesLesMesures().map(mesurer);
  const dans = (v: number, [a, b]: readonly [number, number]) => v >= a && v <= b;
  return mesuresJouables
    .filter((q) => dans(q.gestes, p.gestes) && dans(q.contretemps, p.contretemps) && q.suite <= p.suite && (!p.serre || q.suite > 1)
      && q.entree <= (p.entree ?? 0) && (tenu ? q.tenue >= (p.longue ?? 2) : q.tenue === 0))
    .map((q) => q.motif);
}

export interface Mesure {
  /** `annonce` : le niveau s'annonce, quatre temps pour prendre le tempo. */
  genre: 'annonce' | 'appel' | 'reponse' | 'final';
  /** 0 à 6. */
  niveau: number;
  /** Échange dans la séance, de 0 à 20. */
  echange: number;
  /** En secondes, depuis le début de la séance. */
  debut: number;
  /** Durée d'une croche. */
  croche: number;
  coups: Coup[];
}

export const TEMPS_PAR_MESURE = 4;
export const PAS_PAR_MESURE = 8;

/** Toute la séance, mesure par mesure. `depart` : niveau où commencer, seulement pour les essais. */
export function derouler(graine: number, depart = 0): Mesure[] {
  const r = tirage(graine);
  const mesures: Mesure[] = [];
  const joues = new Set<string>();
  let t = 0;
  let echange = depart * ECHANGES_PAR_NIVEAU;
  const poser = (genre: Mesure['genre'], niveau: number, coups: Coup[] = []) => {
    const croche = 30 / NIVEAUX[niveau].bpm;
    mesures.push({ genre, niveau, echange, debut: t, croche, coups });
    t += croche * PAS_PAR_MESURE;
  };
  for (let n = depart; n < NIVEAUX.length; n++) {
    poser('annonce', n);
    for (const palier of NIVEAUX[n].paliers) {
      const possibles = motifsPossibles(palier, r() < palier.tenue).filter((m) => !joues.has(m));
      const motif = possibles[Math.floor(r() * possibles.length)];
      joues.add(motif);
      const coups = lireMotif(motif);
      poser('appel', n, coups);
      poser('reponse', n, coups);
      echange++;
    }
  }
  echange--;
  poser('final', NIVEAUX.length - 1);
  return mesures;
}

/** Un instant que le joueur doit toucher juste. */
export interface Attendu {
  genre: 'appui' | 'relache';
  t: number;
  mesure: Mesure;
  coup: Coup;
  /** Rang dans la mesure : la note que ça chante. */
  rang: number;
  jugement: Jugement | null;
  /** Pour un relâchement : l'appui qui l'a commencé. */
  appui?: Attendu;
}

export interface Rappels {
  /** `ecart` : en secondes, négatif en avance. `null` : rien n'a été touché, ou rien n'était attendu. */
  juge: (j: Jugement, a: Attendu | null, ecart: number | null) => void;
  /** Un échange se termine. */
  echange: (reussi: boolean, m: Mesure) => void;
  fin: (gagnee: boolean) => void;
}

/** Une séance : elle reçoit les gestes du joueur, datés, et les note. */
export class Partie {
  readonly mesures: Mesure[];
  readonly attendus: Attendu[] = [];
  readonly notes: Notes = { perfect: 0, excellent: 0, good: 0, miss: 0 };
  /** Échanges réussis à chaque niveau. */
  readonly reussis: number[] = NIVEAUX.map(() => 0);
  serie = 0;
  meilleureSerie = 0;
  terminee: 'gagnee' | 'perdue' | null = null;
  /** Fautes pendant l'échange en cours. */
  private fautes = 0;
  private suivante = 0;
  private tenue: { relache: Attendu; doigt: number } | null = null;

  constructor(graine: number, depart: number, private readonly dire: Rappels) {
    this.mesures = derouler(graine, depart);
    for (const m of this.mesures) {
      if (m.genre !== 'reponse') continue;
      let rang = 0;
      for (const coup of m.coups) {
        const appui: Attendu = { genre: 'appui', t: m.debut + coup.pas * m.croche, mesure: m, coup, rang: rang++, jugement: null };
        this.attendus.push(appui);
        if (coup.fin !== undefined) this.attendus.push({ genre: 'relache', t: m.debut + coup.fin * m.croche, mesure: m, coup, rang: rang++, jugement: null, appui });
      }
    }
  }

  get erreurs(): number {
    return this.notes.miss;
  }

  get tient(): boolean {
    return this.tenue !== null;
  }

  private noter(j: Jugement, a: Attendu | null, ecart: number | null): void {
    if (this.terminee) return;
    if (a) a.jugement = j;
    this.notes[j]++;
    if (j === 'miss') {
      this.fautes++;
      this.serie = 0;
    } else this.meilleureSerie = Math.max(this.meilleureSerie, ++this.serie);
    // Un appui raté emporte son relâchement : une seule faute
    if (a && j === 'miss' && a.genre === 'appui') for (const q of this.attendus) if (q.appui === a) q.jugement = 'miss';
    this.dire.juge(j, a, ecart);
    if (this.notes.miss >= ERREURS_MAX) {
      this.terminee = 'perdue';
      this.dire.fin(false);
    }
  }

  private static noteDe(ecart: number): Jugement {
    const e = Math.abs(ecart);
    return e <= FENETRES.perfect ? 'perfect' : e <= FENETRES.excellent ? 'excellent' : e <= FENETRES.good ? 'good' : 'miss';
  }

  /** Le joueur appuie. Rend `false` si ce n'était pas à lui de jouer : le geste ne compte pas. */
  appuyer(t: number, doigt = 0): boolean {
    if (this.terminee) return false;
    let proche: Attendu | null = null;
    for (const a of this.attendus) {
      if (a.genre !== 'appui' || a.jugement) continue;
      if (a.t - t > RATTRAPAGE) break;
      if (!proche || Math.abs(a.t - t) < Math.abs(proche.t - t)) proche = a;
    }
    const m = this.mesureA(t);
    const aLui = m?.genre === 'reponse';
    if (proche) {
      const ecart = t - proche.t;
      const j = Partie.noteDe(ecart);
      // Très en avance pendant l'appel, il accompagne Émile : ce n'est pas une faute
      if (j !== 'miss' || aLui) {
        this.noter(j, proche, ecart);
        const relache = j !== 'miss' && this.attendus.find((q) => q.appui === proche);
        if (relache) this.tenue = { relache, doigt };
        return true;
      }
    }
    if (!aLui) return false;
    // En retard sur un coup déjà compté raté : la faute est faite
    if (this.attendus.some((a) => a.genre === 'appui' && a.jugement === 'miss' && t - a.t >= 0 && t - a.t < RATTRAPAGE)) return true;
    this.noter('miss', null, null);
    return true;
  }

  relacher(t: number, doigt = 0): void {
    const tenue = this.tenue;
    if (this.terminee || !tenue || tenue.doigt !== doigt) return;
    this.tenue = null;
    if (tenue.relache.jugement) return;
    const ecart = t - tenue.relache.t;
    this.noter(Partie.noteDe(ecart), tenue.relache, ecart);
  }

  /** Fait passer le temps : ce qui n'a pas été touché est raté, les échanges se ferment. */
  avancer(t: number): void {
    for (const a of this.attendus) {
      if (this.terminee || a.t > t) break;
      if (a.jugement || t - a.t <= FENETRES.good) continue;
      if (a.genre === 'relache') this.tenue = null;
      this.noter('miss', a, null);
    }
    while (!this.terminee && this.suivante < this.mesures.length) {
      const m = this.mesures[this.suivante];
      if (t < m.debut + m.croche * PAS_PAR_MESURE) break;
      this.suivante++;
      if (m.genre !== 'reponse') continue;
      const reussi = this.fautes === 0;
      this.fautes = 0;
      if (reussi) this.reussis[m.niveau]++;
      this.dire.echange(reussi, m);
      if (this.mesures[this.suivante]?.genre === 'final') {
        this.terminee = 'gagnee';
        this.dire.fin(true);
      }
    }
  }

  mesureA(t: number): Mesure | null {
    for (let i = this.mesures.length - 1; i >= 0; i--) if (t >= this.mesures[i].debut) return this.mesures[i];
    return null;
  }

  /** Reprend au début de l'échange en cours, après une pause : ce qui y était noté reste compté, le reste se rejoue. */
  revenir(t: number): number {
    const m = this.mesureA(t) ?? this.mesures[0];
    const i = this.mesures.indexOf(m);
    const j = m.genre === 'reponse' ? i - 1 : i;
    this.tenue = null;
    for (const a of this.attendus) {
      if (a.mesure !== this.mesures[j + 1] || !a.jugement || a.jugement === 'miss') continue;
      this.notes[a.jugement]--;
      a.jugement = null;
    }
    return this.mesures[j].debut;
  }
}
