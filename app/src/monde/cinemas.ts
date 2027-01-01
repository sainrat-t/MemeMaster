/**
 * Les cinémas du joueur, du plus bricolé au plus grand (manifeste §22.3) : façade, hall et salles vont ensemble.
 * Ils ne changent que le décor : même bureau, mêmes cinq salles, mêmes points. Trois niveaux sont prévus ;
 * le grand attend d'être en vente et ne se voit que dans `/lab/monde?cinema=grand`.
 * Tout écran qui montre le cinéma passe par ici.
 */
import { cinema as facadeGrand, type Chantier } from './batiments';
import { creerHallDepart, creerSalleDepart } from './cinemaDepart';
import { facadeDepart, type Facade } from './facadeDepart';
import { creerHall, creerSalle, type NumSalle } from './interieurs';
import type { Lieu } from './types';

export type Cinema = 'depart' | 'grand';
/** Celui de tous les joueurs, tant qu'aucun autre n'est en vente. */
export const CINEMA: Cinema = 'depart';

export const creerHallCinema = (c: Cinema = CINEMA): Lieu => (c === 'grand' ? creerHall() : creerHallDepart());
export const creerSalleCinema = (n: NumSalle, c: Cinema = CINEMA): Lieu => (c === 'grand' ? creerSalle(n) : creerSalleDepart(n));
export const facadeCinema = (ch: Chantier, x: number, z: number, c: Cinema = CINEMA): Facade =>
  c === 'grand'
    ? {
        ...facadeGrand(ch, x, z),
        obstacles: [-1.55, 1.55].map((px) => ({ type: 'rond' as const, x: px, z: 0.62, r: 0.28 })),
        toit: 4.9,
      }
    : facadeDepart(ch, x, z);
