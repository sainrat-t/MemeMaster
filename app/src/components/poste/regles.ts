/**
 * Règles du tri de colis chez Floyd (La Poste), sans DOM ni Three.js.
 * `SEUILS` est aussi dans `backend/app/services/postal_service.py`, et `PAIE_DEFAUT` dans `postal_pay`
 * (`backend/app/core/constants.py`) : change-les ensemble.
 */
import { FORMES, visible, type FormeId } from './formes';

/** Nombre de colis triés qui ouvre chaque niveau. */
export const SEUILS: readonly number[] = [0, 5, 10, 16, 23, 31, 40];
/** Bobines gagnées par colis trié, à chaque niveau. Le serveur envoie les siennes au Registre et au bilan. */
export const PAIE_DEFAUT: readonly number[] = [1, 1, 2, 3, 5, 7, 9];

export interface Niveau {
  /** Annonce, quand on l'atteint. */
  titre: string;
  regle: string;
  /** Secondes rendues par un bon tri. */
  temps: number;
  formes: readonly FormeId[];
  defauts: readonly DefautId[];
  /** Taille des défauts : 1 prend toute la face, 0,4 se cherche. */
  ampleur: number;
  /** Taille des autocollants et des timbres. */
  papier: number;
  /** Chance que l'autocollant soit sur une face cachée à l'arrivée. */
  cache: number;
  /** Autocollants qui ne comptent pas : barrés, ou « fragile ». */
  leurres: number;
}

export const NIVEAUX: readonly Niveau[] = [
  {
    titre: 'Échauffement', regle: 'Trouve l’autocollant et le timbre.', temps: 2.6,
    formes: ['boite', 'large', 'haute'], defauts: ['sans_timbre', 'dechire', 'ouvert'],
    ampleur: 1, papier: 1, cache: 0.2, leurres: 0,
  },
  {
    titre: 'Drôles de formes', regle: 'Tubes, tentes, livres : fais-en bien le tour.', temps: 2.2,
    formes: ['livre', 'triangle', 'tube', 'reglette'], defauts: ['sans_timbre', 'dechire', 'ouvert', 'trempe', 'clandestin'],
    ampleur: 0.82, papier: 0.92, cache: 0.5, leurres: 0,
  },
  {
    titre: 'Déjà servi', regle: 'Un autocollant barré ne compte pas. Cherche l’autre.', temps: 1.8,
    formes: ['boite', 'livre', 'triangle', 'tube', 'hexagone', 'haute'], defauts: ['sans_timbre', 'dechire', 'ouvert', 'trempe', 'clandestin'],
    ampleur: 0.68, papier: 0.86, cache: 0.6, leurres: 1,
  },
  {
    titre: 'Faux timbres', regle: 'Seul le flamant compte. Un canard ? Renvoie !', temps: 1.4,
    formes: ['tube', 'triangle', 'hexagone', 'maison', 'reglette', 'large'], defauts: ['faux_timbre', 'faux_timbre', 'sans_timbre', 'dechire', 'trempe', 'clandestin'],
    ampleur: 0.58, papier: 0.8, cache: 0.7, leurres: 1,
  },
  {
    titre: 'Colis biscornus', regle: 'Regarde aussi dans les creux.', temps: 1,
    formes: ['equerre', 'pont', 'maison', 'hexagone', 'triangle'], defauts: ['faux_timbre', 'sans_timbre', 'dechire', 'ouvert', 'trempe', 'clandestin'],
    ampleur: 0.5, papier: 0.74, cache: 0.75, leurres: 1,
  },
  {
    titre: 'Loupe conseillée', regle: 'Les défauts deviennent minuscules.', temps: 0.7,
    formes: ['equerre', 'pont', 'maison', 'hexagone', 'tube', 'livre'], defauts: ['faux_timbre', 'sans_timbre', 'dechire', 'ouvert', 'trempe', 'clandestin'],
    ampleur: 0.38, papier: 0.68, cache: 0.8, leurres: 2,
  },
  {
    titre: 'Heure de pointe', regle: 'Chaque colis rend de moins en moins de temps.', temps: 0.5,
    formes: ['equerre', 'pont', 'maison', 'hexagone', 'tube', 'reglette'], defauts: ['faux_timbre', 'faux_timbre', 'sans_timbre', 'dechire', 'ouvert', 'trempe', 'clandestin'],
    ampleur: 0.34, papier: 0.62, cache: 0.85, leurres: 2,
  },
];

/** On ne peut pas faire de réserve : le chrono ne dépasse jamais son départ. */
export const TEMPS_DEPART = 30;
export const TEMPS_MAX = 30;
export const PENALITE_ERREUR = 5;

/** Le niveau où l'on est, de 0 à 6, après `valides` colis bien triés. */
export function niveauPour(valides: number): number {
  let n = 0;
  while (n + 1 < SEUILS.length && valides >= SEUILS[n + 1]) n++;
  return n;
}

/** Temps rendu par le n-ième bon colis. Il finit à zéro au 55e : aucune tournée n'est sans fin. */
export function bonusTemps(n: number): number {
  const { temps } = NIVEAUX[niveauPour(n - 1)];
  return Math.max(0, temps - Math.max(0, n - 45) * 0.05);
}

export function bobinesPour(valides: number, paie: readonly number[] = PAIE_DEFAUT): number {
  let total = 0;
  for (let i = 0; i < valides; i++) total += paie[niveauPour(i)] ?? 0;
  return total;
}

export type Destinataire = 'boby' | 'erickson' | 'lazare';
export type Reponse = Destinataire | 'renvoyer';
export type IndiceId =
  | 'clap'
  | 'bobine'
  | 'popcorn'
  | 'etoile'
  | 'balai'
  | 'ticket'
  | 'cassette'
  | 'manette'
  | 'rembobiner'
  | 'lunettes'
  | 'de20'
  | 'piquants'
  | 'ancre'
  | 'bouee'
  | 'poisson'
  | 'parapluie'
  | 'longue_vue'
  | 'gouvernail';

export type DefautId = 'sans_timbre' | 'faux_timbre' | 'dechire' | 'trempe' | 'ouvert' | 'clandestin';

export type Motif = 'pois' | 'rayures' | 'vichy' | 'etoiles';

export interface InfoDestinataire {
  id: Destinataire;
  nom: string;
  lieu: string;
  accent: string;
  fond: string;
}

export const DESTINATAIRES: Record<Destinataire, InfoDestinataire> = {
  boby: { id: 'boby', nom: 'Boby', lieu: 'Cinéma', accent: '#d2433f', fond: '#fde6e2' },
  erickson: { id: 'erickson', nom: 'Erickson', lieu: 'Vidéoclub', accent: '#4a5fb8', fond: '#e5e9fb' },
  lazare: { id: 'lazare', nom: 'Lazare', lieu: 'Port', accent: '#237a84', fond: '#dff2f4' },
};

export interface InfoIndice {
  id: IndiceId;
  dest: Destinataire;
  niveau: 1 | 2;
  libelle: string;
}

export const INDICES: readonly InfoIndice[] = [
  // Boby (Cinéma)
  { id: 'clap', dest: 'boby', niveau: 1, libelle: 'Clap' },
  { id: 'bobine', dest: 'boby', niveau: 1, libelle: 'Bobine' },
  { id: 'popcorn', dest: 'boby', niveau: 1, libelle: 'Pop-corn' },
  { id: 'etoile', dest: 'boby', niveau: 2, libelle: 'Étoile du cinéma' },
  { id: 'balai', dest: 'boby', niveau: 2, libelle: 'Balai du bureau' },
  { id: 'ticket', dest: 'boby', niveau: 2, libelle: 'Ticket de salle' },
  // Erickson (Vidéoclub)
  { id: 'cassette', dest: 'erickson', niveau: 1, libelle: 'Cassette VHS' },
  { id: 'manette', dest: 'erickson', niveau: 1, libelle: 'Console rétro' },
  { id: 'rembobiner', dest: 'erickson', niveau: 1, libelle: 'Rembobiner' },
  { id: 'lunettes', dest: 'erickson', niveau: 2, libelle: 'Lunettes recollées' },
  { id: 'de20', dest: 'erickson', niveau: 2, libelle: 'Dé de jeu de rôle' },
  { id: 'piquants', dest: 'erickson', niveau: 2, libelle: 'Piquants' },
  // Lazare (Port)
  { id: 'ancre', dest: 'lazare', niveau: 1, libelle: 'Ancre marine' },
  { id: 'bouee', dest: 'lazare', niveau: 1, libelle: 'Bouée de sauvetage' },
  { id: 'poisson', dest: 'lazare', niveau: 1, libelle: 'Poisson' },
  { id: 'parapluie', dest: 'lazare', niveau: 2, libelle: 'Parapluie anti-pluie' },
  { id: 'longue_vue', dest: 'lazare', niveau: 2, libelle: 'Longue-vue' },
  { id: 'gouvernail', dest: 'lazare', niveau: 2, libelle: 'Barre du bateau' },
];

export const RAISON_DEFAUT: Record<DefautId, string> = {
  sans_timbre: 'Il n’y avait pas de timbre !',
  faux_timbre: 'Un canard sur le timbre, c’est un faux !',
  dechire: 'Le colis était déchiré !',
  trempe: 'Le colis était trempé !',
  ouvert: 'Le colis était mal fermé !',
  clandestin: 'Un passager clandestin dépassait !',
};

/** Un autocollant qui ne compte pas. `indice` : l'ancien destinataire, barré. Sinon, c'est un « fragile ». */
export interface Leurre {
  facette: number;
  indice: InfoIndice | null;
  decale: Decale;
}

/** Place d'un dessin dans la zone libre de sa face, de -1 à 1 dans chaque sens. */
export type Decale = readonly [number, number];

export interface SpecColis {
  index: number;
  niveau: number;
  forme: FormeId;
  destinataire: Destinataire;
  indice: InfoIndice;
  /** Numéros de facettes (`FORMES[forme].facettes`). */
  faceIndice: number;
  decaleIndice: Decale;
  faceTimbre: number;
  decaleTimbre: Decale;
  leurres: Leurre[];
  defaut: DefautId | null;
  faceDefaut: number | null;
  decaleDefaut: Decale;
  /** Taille du défaut, et celle des papiers collés (voir `Niveau`). */
  ampleur: number;
  taillePapier: number;
  /** Teinte du carton ou du papier cadeau. */
  papier: string;
  /** Dessin du papier cadeau, et sa teinte. */
  motif: Motif;
  teinteMotif: string;
  /** Teinte du ruban / de la ficelle. */
  ruban: string;
  /** Paquet cadeau avec ruban & nœud, ou carton kraft ficelé. */
  cadeau: boolean;
  /** Type de clandestin si `defaut === 'clandestin'`. */
  clandestin?: 'crabe' | 'mouette';
  teinteTimbre: string;
  /** Bonne réponse attendue. */
  attendu: Reponse;
}

const PAPIERS_KRAFT = ['#d6a566', '#c99556', '#dfb479'];
/** Papier cadeau : [fond, motif, ruban], accordés à la main pour que le ruban ressorte toujours. */
const PAPIERS_CADEAU: readonly [string, string, string][] = [
  ['#e9705f', '#f7a497', '#fff1d0'],
  ['#5fb3a3', '#8fd0c2', '#f6c23c'],
  ['#f3bf45', '#fbdc8a', '#d9483f'],
  ['#7f93de', '#aab9f0', '#fff1d0'],
  ['#ee9fb8', '#f9c8d6', '#a93b5a'],
];
const FICELLES = ['#f4e3bf', '#b5523f', '#5d7f74'];
const MOTIFS: readonly Motif[] = ['pois', 'rayures', 'vichy', 'etoiles'];
const TEINTES_TIMBRE = ['#3a7c8c', '#d88c2c', '#6454a8', '#3c8a5e', '#b8475c'];
/** Tirage reproductible (Mulberry32). */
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

const choisir = <T,>(liste: readonly T[], r: () => number): T => liste[Math.floor(r() * liste.length)];

/**
 * Génère un colis du niveau demandé. `avant` : le précédent, pour ne pas redonner la même forme deux fois de suite.
 */
export function creerColis(index: number, niveau: number, r: () => number, avant?: SpecColis | null): SpecColis {
  const N = NIVEAUX[niveau];
  const forme = choisir(N.formes.filter((f) => f !== avant?.forme), r);
  const facettes = FORMES[forme].facettes;
  const decale = (): Decale => [r() * 2 - 1, r() * 2 - 1];
  /** Tire une facette parmi les `possibles`, une bonne s'il en reste, et l'enlève. */
  const libres = facettes.map((_, i) => i);
  const prendre = (bonnes: (i: number) => boolean, possibles: (i: number) => boolean = () => true): number => {
    const l = libres.filter(possibles);
    const choix = l.filter(bonnes);
    const f = choisir(choix.length ? choix : l, r);
    libres.splice(libres.indexOf(f), 1);
    return f;
  };

  const probaDefaut = index === 0 ? 0 : 0.42;
  const defaut = r() < probaDefaut ? choisir(N.defauts, r) : null;
  const surTimbre = defaut === 'sans_timbre' || defaut === 'faux_timbre';

  const indice = choisir(niveau === 0 ? INDICES.filter((i) => i.niveau === 1) : INDICES, r);
  const cache = r() < N.cache;
  const faceIndice = prendre((i) => visible(facettes[i]) !== cache);
  // Un trou, une fente ou une goutte ne tiennent que sur une face plate
  const enVue = niveau === 0 || r() < 0.25;
  const faceDefaut = defaut && !surTimbre ? prendre((i) => visible(facettes[i]) === enVue, (i) => !facettes[i].courbe) : null;
  const faceTimbre = prendre(() => true);
  const leurres: Leurre[] = [];
  for (let k = 0; k < N.leurres && libres.length > 1; k++) {
    const barre = k === 0 ? r() < 0.8 : r() < 0.5;
    const autres = INDICES.filter((i) => i.dest !== indice.dest);
    // Un barré se montre : c'est lui qu'on voit en premier
    leurres.push({ facette: prendre((i) => k > 0 || visible(facettes[i])), indice: barre ? choisir(autres, r) : null, decale: decale() });
  }

  const cadeau = r() < 0.38;
  const [papier, teinteMotif, ruban] = cadeau
    ? choisir(PAPIERS_CADEAU, r)
    : ([choisir(PAPIERS_KRAFT, r), '#ffffff', choisir(FICELLES, r)] as const);

  return {
    index,
    niveau,
    forme,
    destinataire: indice.dest,
    indice,
    faceIndice,
    decaleIndice: decale(),
    faceTimbre,
    decaleTimbre: decale(),
    leurres,
    defaut,
    faceDefaut: surTimbre ? faceTimbre : faceDefaut,
    decaleDefaut: decale(),
    ampleur: N.ampleur,
    taillePapier: N.papier,
    papier,
    motif: choisir(MOTIFS, r),
    teinteMotif,
    ruban,
    cadeau,
    clandestin: defaut === 'clandestin' ? (r() < 0.5 ? 'crabe' : 'mouette') : undefined,
    teinteTimbre: choisir(TEINTES_TIMBRE, r),
    attendu: defaut ? 'renvoyer' : indice.dest,
  };
}

/** Phrase courte qui explique une erreur pour que le joueur apprenne les indices au fil des parties. */
export function expliquerErreur(colis: SpecColis, choix: Reponse): string {
  if (colis.defaut) return `${RAISON_DEFAUT[colis.defaut]} Il fallait renvoyer.`;
  const dest = DESTINATAIRES[colis.destinataire];
  if (choix === 'renvoyer') return `Colis en règle ! ${colis.indice.libelle} → ${dest.nom}.`;
  if (colis.leurres.some((l) => l.indice?.dest === choix)) return `Celui-là était barré ! ${colis.indice.libelle} → ${dest.nom}.`;
  return `${colis.indice.libelle} → c’est pour ${dest.nom} (${dest.lieu}) !`;
}
