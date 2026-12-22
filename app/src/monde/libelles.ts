/** Libellé de la bulle de chaque lieu : une action et sa donnée, jamais un texte d'ambiance. */
import type { ActionId } from './types';

export interface DonneesLibelles {
  packsPrets: number;
  sallesRemplies: number;
  semaineVerrouillee: boolean;
  /** Une programmation est à l'affiche : les salles montrent les films en cours. */
  aLaffiche: boolean;
  nonLus: number;
  /** Offres d'échange des autres joueurs. */
  offres: number;
}

export function libelleAction(id: ActionId, d: DonneesLibelles): string {
  switch (id) {
    case 'cinema':
    case 'videoclub':
    case 'cineclub':
    case 'maison':
      return 'Entrer';
    case 'sortie':
      return 'Sortir';
    case 'guichet':
      return d.packsPrets > 0 ? `OPEN · ${d.packsPrets} pack${d.packsPrets > 1 ? 's' : ''}` : 'Boutique';
    case 'rayons':
      return 'Mes cassettes';
    case 'echanges':
      return 'Échanger';
    case 'offres':
      return d.offres > 0 ? `Le Rayon · ${d.offres} offre${d.offres > 1 ? 's' : ''}` : 'Le Rayon';
    case 'club':
      return 'Ciné-Club';
    case 'armoire':
      return 'Changer de tenue';
    case 'poste':
      return d.nonLus > 0 ? `Entrer · ${d.nonLus} non lu${d.nonLus > 1 ? 's' : ''}` : 'Entrer';
    case 'courrier':
      return d.nonLus > 0 ? `Courrier · ${d.nonLus} non lu${d.nonLus > 1 ? 's' : ''}` : 'Courrier';
    case 'bureaux':
      return 'Bureaux';
    case 'ordinateur':
      return "Allumer l'ordinateur";
    case 'vitrine':
      return 'Trophées';
    case 'boxoffice':
      return 'Box Office';
    default: {
      const n = id.slice(-1);
      if (id.startsWith('porte-')) return `Salle ${n}`;
      return d.aLaffiche ? 'Programmation en cours' : `Programmer la salle ${n}`;
    }
  }
}
