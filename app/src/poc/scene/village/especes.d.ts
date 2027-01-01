export interface FourrureSpec {
  id: string;
  nom: string;
  principal: string;
  clair: string;
  membres?: string;
  queueSombre?: string;
  queueCouleur?: string;
  oreilles?: string;
  pointes?: string;
  rayures?: string;
  visage?: string;
  cornes?: string;
  sabots?: string;
  crete?: string;
  ailes?: string;
  bec?: string;
  pattes?: string;
  becClair?: string;
  becPointe?: string;
  visageClair?: string;
  piquantBase?: string;
  piquantBout?: string;
  bande?: string;
  oreille?: string;
  truffe?: string;
  reflet?: string;
  sombre?: string;
  becSombre?: string;
}

export interface EspeceSpec {
  id: string;
  nom: string;
  jouable: boolean;
  especeLabel?: string;
  tenueFixe?: string;
  membresType?: 'oiseau' | 'heron';
  couHauteur?: number;
  /** Creux du cou en S, vers l'arrière. */
  couCourbe?: number;
  /** Évasement du cou vers les épaules (1,25 par défaut). */
  couEvase?: number;
  teteEchelleGlobale?: number;
  corpsEchelle?: { y: number; xz: number };
  fourrures: FourrureSpec[];
  oreilles: Record<string, unknown>;
  museau: Record<string, unknown>;
  queue: Record<string, unknown>;
  visage: {
    type: string;
    moustaches?: boolean;
    touffesJoues?: boolean | string;
    bossesYeux?: boolean;
    houppe?: string;
  };
  chapeau: {
    offset: [number, number, number];
    echelle?: number;
    inclinaisonXDeg?: number;
    inclinaisonYDeg?: number;
    inclinaisonZDeg?: number;
  };
}

export const GABARIT: Record<string, unknown> & { bassinY: number };
export const ESPECES_JOUEUR: Record<string, EspeceSpec>;
export const BOBY_SPEC: EspeceSpec & { corpsEchelle: { y: number; xz: number } };
export const PNJ_SPECS: Record<string, EspeceSpec>;
export const TOUTES_ESPECES: Record<string, EspeceSpec>;

export const ESPECES_LANCEMENT_IDS: readonly string[];

export function isEspeceLancement(especeId: string): boolean;
export function getEspecesLancementList(): EspeceSpec[];
export function getEspecesJoueurList(): EspeceSpec[];
export function getToutesEspecesList(): EspeceSpec[];
export function getEspeceSpec(especeId: string): EspeceSpec;
