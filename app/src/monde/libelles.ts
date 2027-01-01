/** Libellé de la bulle de chaque lieu : une action et sa donnée, jamais un texte d'ambiance. */
import { MACHINES, type Machine } from '../components/cabine/machines';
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
  /** Vers qui restent pour aujourd'hui. */
  vers?: number;
  /** Tournées de tri qui restent chez Floyd pour aujourd'hui. */
  tournees?: number;
  /** Il a le tampon de Floyd. `false` : il faut d'abord aller le voir. */
  tampon?: boolean;
  /** Séances qui restent dans la cabine d'Émile pour aujourd'hui. */
  seances?: number;
  /** Il a le casque d'Émile. `false` : il faut d'abord aller le voir. */
  casque?: boolean;
}

export function libelleAction(id: ActionId, d: DonneesLibelles): string {
  switch (id) {
    case 'cinema':
    case 'videoclub':
    case 'cineclub':
    case 'maison':
    case 'cabane':
    case 'phare':
    case 'bateau':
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
    case 'tri':
      if (d.tampon === false) return 'Voir Floyd';
      return d.tournees ? `Trier les colis · ${d.tournees} tournée${d.tournees > 1 ? 's' : ''}` : 'Plus de tournée avant demain';
    case 'bureaux':
      return 'Bureaux';
    case 'projection':
      return 'Monter en cabine';
    case 'ordinateur':
      return "Allumer l'ordinateur";
    case 'vitrine':
      return 'Trophées';
    case 'boxoffice':
      return 'Lire le blog';
    case 'peche':
      return d.vers ? `Pêcher · ${d.vers} ver${d.vers > 1 ? 's' : ''}` : 'Plus de ver avant demain';
    case 'atelier':
      return d.casque === false ? 'Voir Émile' : 'Atelier';
    case 'boite':
      return 'OPEN';
    case 'carton':
      return 'Mes cassettes';
    default: {
      const n = id.slice(-1);
      if (id.startsWith('porte-')) return `Salle ${n}`;
      if (id.startsWith('machine-')) {
        if (d.casque === false) return 'Voir Émile';
        return d.seances ? `${MACHINES[Number(n) as Machine].nom} · ${d.seances} séance${d.seances > 1 ? 's' : ''}` : 'Plus de séance avant demain';
      }
      return d.aLaffiche ? 'Programmation en cours' : `Programmer la salle ${n}`;
    }
  }
}

export interface DonneesLibellesVisite {
  /** Pseudo de l'hôte (sans @). */
  hote: string;
  /** Programmation cachée par le brouillard (avant dimanche 20h01). */
  secret: boolean;
  /** Nombre d'offres d'échange ouvertes de l'hôte visibles par le visiteur. */
  offres: number;
  /** Coup de bec déjà envoyé aujourd'hui. */
  coupDeBecFait: boolean;
}

/** Libellé de chaque point en mode visite : aucune action d'édition, pas de guichet, armoire désactivée. */
export function libelleActionVisite(id: ActionId, d: DonneesLibellesVisite): string | null {
  switch (id) {
    case 'cinema':
    case 'videoclub':
    case 'cineclub':
    case 'maison':
    case 'cabane':
    case 'phare':
    case 'bateau':
    case 'poste':
      return 'Entrer';
    case 'sortie':
      return 'Sortir';
    case 'guichet':
    case 'armoire':
    case 'ordinateur':
    case 'peche':
    case 'tri':
    case 'projection':
    case 'atelier':
    case 'boite':
    case 'carton':
      return null;
    case 'bureaux':
      return 'Réservé au staff';
    case 'rayons':
      return `Collection de @${d.hote}`;
    case 'offres':
      return d.offres > 0 ? `Offres de @${d.hote} · ${d.offres}` : `Offres de @${d.hote}`;
    case 'echanges':
      return 'Erickson';
    case 'club':
      return 'Mon Ciné-Club';
    case 'courrier':
      return d.coupDeBecFait ? 'Coup de bec envoyé' : 'Coup de bec';
    case 'vitrine':
      return 'Trophées';
    case 'boxoffice':
      return 'Lire le blog';
    default: {
      const n = id.slice(-1);
      if (id.startsWith('porte-')) return `Salle ${n}`;
      if (id.startsWith('machine-')) return null;
      return d.secret ? 'Programmation secrète' : `Salle ${n} · Programmation`;
    }
  }
}
