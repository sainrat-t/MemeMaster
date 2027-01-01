import type * as THREE from 'three';
import type { MomentDuJour } from '../domain/semaine';
import type { Champ } from './champ';
import type { Navigateur, Terrain } from './chemin';
import type { Humeur } from './humeurs';
import type { Surface } from './surfaces';
import type { Pnj } from './villageois';

export type LieuId = 'village' | 'hall' | 'maison' | 'videoclub' | 'cineclub' | 'poste' | 'bureau' | 'cabane' | 'phare' | 'bateau' | 'projection' | `salle-${1 | 2 | 3 | 4 | 5}`;

/** Ce qu'on peut faire en un point du monde. Les libellés viennent de React, avec les vraies données. */
export type ActionId =
  | 'cinema'
  | 'guichet'
  | 'videoclub'
  | 'cineclub'
  | 'poste'
  | 'maison'
  | 'cabane'
  | 'phare'
  /** La cabine du « Chat Mouillé », chez Lazare et Joseph. */
  | 'bateau'
  | 'bureaux'
  /** L'escalier du bureau, vers la cabine d'Émile. */
  | 'projection'
  | 'ordinateur'
  | 'boxoffice'
  | 'vitrine'
  | `affiche-${1 | 2 | 3 | 4 | 5}`
  | `porte-${1 | 2 | 3 | 4 | 5}`
  | `ecran-${1 | 2 | 3 | 4 | 5}`
  | 'armoire'
  | 'rayons'
  | 'echanges'
  /** Le meuble face au comptoir, au vidéoclub : les offres des autres joueurs. */
  | 'offres'
  | 'club'
  | 'courrier'
  /** Le stand de colis dans La Poste : mini-jeu de tri chez Floyd. */
  | 'tri'
  /** Une des cinq machines d'Émile : la séance « En cabine ! ». */
  | `machine-${1 | 2 | 3 | 4 | 5}`
  /** L'établi d'Émile dans la cabine : fabriquer une cassette. */
  | 'atelier'
  /** Au bord de l'eau, une fois la canne reçue. */
  | 'peche'
  /** Première visite : le pack posé sur la scène (`accueil.ts`). */
  | 'boite'
  /** Le carton de cassettes du bureau : la Vidéothèque du joueur. */
  | 'carton'
  | 'sortie';

export interface PointAction {
  id: ActionId;
  /** Où se tient le joueur. */
  x: number;
  z: number;
  /** Portée de la bulle. 0 : pas de bulle, l'endroit ne répond qu'au toucher. */
  r: number;
  /** Où flotte la bulle. */
  ancre: [number, number, number];
  /** Volume touchable. */
  boite: THREE.Box3;
  /** Direction du regard une fois arrivé. */
  regard?: number;
}

export type ModeMonde = 'proprietaire' | 'visiteur';

export interface FilmSalle {
  salle: number;
  titre: string | null;
  url: string | null;
  /** Cassette programmée : sert à retrouver la bande-annonce chez soi. */
  carte?: string | null;
  /** Clé YouTube fournie directement (ex. en visite d'île, sans passer par /api/cards/:id). */
  bandeAnnonce?: string | null;
}

/** Une cassette qu'un autre joueur propose à l'échange. */
export interface CassetteProposee {
  titre: string;
  url: string | null;
}

/** Le numéro 1 du dernier Box Office, invité d'Erickson à la télé du vidéoclub. */
export interface Gagnant {
  id: string;
  avatar: Record<string, unknown>;
}

/** Films à l'affiche : ceux de la semaine en cours, sinon ceux de la prochaine. */
export const aLaffiche = (enCours: FilmSalle[], prochaines: FilmSalle[]): FilmSalle[] =>
  enCours.some((f) => f.titre) ? enCours : prochaines;

export interface Depart {
  x: number;
  z: number;
  dir: number;
}

export interface Siege {
  /** Hauteur du dessus de l'assise par rapport au sol, si elle diffère du banc. */
  y?: number;
  x: number;
  z: number;
  dir: number;
}

/** Un endroit où un habitant peut aller : s'asseoir, entrer, ou regarder. */
export interface Etape {
  genre: 'siege' | 'porte' | 'regard';
  x: number;
  z: number;
  dir: number;
  /** Hauteur du dessus de l'assise par rapport au sol, si elle diffère du banc. */
  y?: number;
  humeur?: Humeur;
  /** Ce qu'il y fait (une animation), les mains libres. Sans elle, il garde sa pose et son objet. */
  pose?: string;
}

/** Le fond du hamac, qui se balance : `y` et `z` bougent, `rx` est son inclinaison. */
export interface Couchette extends Depart {
  y: number;
  rx: number;
  occupee: boolean;
}

export interface Vie {
  etapes: Etape[];
  /** Les amis du Ciné-Club viennent-ils ici ? */
  amis: boolean;
  /** Celui qui tient la boutique, sur son marchepied derrière le comptoir. */
  tenancier?: Depart & { y: number; qui: Pnj };
  /** Le facteur fait sa tournée ici : il va de porte en porte. */
  tournee?: boolean;
  /** Lazare, à bord de son bateau : il suit le pont, qui tangue. */
  capitaine?: Depart;
  /** Joseph, qui pêche au bout du quai. */
  pecheur?: Depart;
  /** Le hamac de Joseph. Il n'y est que pendant sa sieste (`occupee`). */
  couchette?: Couchette;
  /** Émile fait sa ronde ici. Il part de la première étape, où il est quand on entre. */
  ronde?: boolean;
  /** Nombre de passants, 5 au plus, sans compter les gens de métier. */
  passants: number;
}

/** Un post-it du tableau du club, en px du tableau (voir `components/club/papiers.ts`). */
export interface PostItMural {
  x: number;
  y: number;
  tilt: number;
  paper: number;
  message: string;
}

export interface Lieu {
  id: LieuId;
  scene: THREE.Scene;
  terrain: Terrain;
  nav: Navigateur;
  points: PointAction[];
  sol: (x: number, z: number) => number;
  /** Matière du sol, pour le bruit des pas. */
  surface: (x: number, z: number) => Surface;
  courbure: number;
  /** Ne dessine que ce qui se voit. Absent d'un intérieur, dessiné en entier. */
  champ?: Champ;
  /** Largeur du monde visible à hauteur du joueur, plongée (rad), décalage du cadre. */
  cadre: { largeur: number; plongee: number; dy: number; dz: number; xMax?: number; zMin?: number; zMax?: number };
  depart: Depart;
  /** Places où l'on peut s'asseoir. */
  sieges: Siege[];
  vie?: Vie;
  /** Écran percé pour laisser voir la bande-annonce posée sous le canvas. */
  projection?: { trou: THREE.Mesh; l: number; h: number };
  ambiance: (m: MomentDuJour) => void;
  /** `demi` : demi-largeur de monde visible à hauteur du joueur. */
  maj: (dt: number, t: number, joueur: THREE.Vector3, demi: number) => void;
  /** Joseph dort à bord : sa canne et son seau l'attendent au bord du quai. */
  josephAbsent?: (absent: boolean) => void;
  /** Fait partir les mouettes qui boucheraient la vue. */
  degager?: () => void;
  affiches: (enCours: FilmSalle[], prochaines: FilmSalle[], secret?: boolean) => void | Promise<unknown>;
  /** Met à jour l'écriteau de la maison sans reconstruire la scène ni le contexte WebGL. */
  renommer?: (pseudo: string) => void;
  /** Les cassettes proposées à l'échange, posées dans le décor. */
  offres?: (cassettes: CassetteProposee[]) => void;
  /** Les post-it du club, sur le tableau de la maison. */
  postIts?: (notes: PostItMural[]) => void;
  /** L'invité de l'interview, à la télé. `null` : de la neige. */
  interview?: (gagnant: Gagnant | null) => void;
  detruire: () => void;
}

export interface Personnage {
  id: string;
  nom: string;
  avatar: Record<string, unknown> | null;
}
