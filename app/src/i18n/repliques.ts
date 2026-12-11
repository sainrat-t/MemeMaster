/**
 * Répliques du jeu au joueur (règle 8 B3).
 * Chaque message porte un champ `qui` ('boby' ou 'staff' → affiché comme Boby en DA village)
 * et une expression faciale de Boby (`accueil` | `fier` | `calcul` | `surpris`).
 */

import type { BobyExpression } from '../poc/scene/village/portraitRenderer.js';

export type LocuteurId = 'boby' | 'staff' | 'ouvreuse' | 'projectionniste' | 'confiseur';

export interface RepliqueMessage {
  id: string;
  qui: LocuteurId;
  expression?: BobyExpression;
  texte: string;
}

export const REPLIQUES = {
  accueilJour: {
    id: 'accueil_jour',
    qui: 'boby' as const,
    expression: 'accueil' as const,
    texte: 'La séance du jour est ouverte. Prépare ta prochaine programmation avant mardi 17h00.',
  },
  accueilSoir: {
    id: 'accueil_soir',
    qui: 'boby' as const,
    expression: 'accueil' as const,
    texte: 'La marquise s’allume. Pense à vérifier tes 5 salles avant le verrouillage.',
  },
  accueilNuit: {
    id: 'accueil_nuit',
    qui: 'boby' as const,
    expression: 'accueil' as const,
    texte: 'Dernière séance de la soirée. Tes packs t’attendent au guichet.',
  },
  programmationComplete: {
    id: 'prog_complete',
    qui: 'boby' as const,
    expression: 'fier' as const,
    texte: 'Tes 5 salles sont prêtes pour le verrouillage de mardi 17h00.',
  },
  programmationIncomplete: (manquantes: number): RepliqueMessage => ({
    id: 'prog_incomplete',
    qui: 'boby',
    expression: 'calcul',
    texte:
      manquantes === 1
        ? 'Il reste 1 salle libre dans ta prochaine programmation.'
        : `Il reste ${manquantes} salles libres dans ta prochaine programmation.`,
  }),
  programmationVerrouillee: {
    id: 'prog_verrouillee',
    qui: 'boby' as const,
    expression: 'fier' as const,
    texte: 'Les 5 salles sont verrouillées jusqu’au Tape Report de mercredi 15h00.',
  },
  tapeReportAttente: {
    id: 'report_attente',
    qui: 'boby' as const,
    expression: 'calcul' as const,
    texte: 'Les chiffres officiels du box-office arrivent mercredi à 15h00.',
  },
  tapeReportPret: {
    id: 'report_pret',
    qui: 'boby' as const,
    expression: 'fier' as const,
    texte: 'La grande salle est prête : découvre ton Tape Report de la semaine.',
  },
  tapeReportRecord: {
    id: 'report_record',
    qui: 'boby' as const,
    expression: 'surpris' as const,
    texte: 'La pellicule s’enflamme ! Nouveau sommet pour ta programmation.',
  },
  videothequeVide: {
    id: 'videotheque_vide',
    qui: 'boby' as const,
    expression: 'surpris' as const,
    texte: 'Ta vidéothèque est encore vide. Ouvre un premier pack pour remplir tes rayons.',
  },
  cineClubAccueil: {
    id: 'cineclub_accueil',
    qui: 'boby' as const,
    expression: 'fier' as const,
    texte: 'Suis ta ligue entre amis sur les 6 meilleures semaines de la saison, le Box-Office Hebdo et le Hall of Fame.',
  },
  cineClubVide: {
    id: 'cineclub_vide',
    qui: 'boby' as const,
    expression: 'accueil' as const,
    texte: 'Crée ton Ciné-Club privé (4 à 20 amis) ou rejoins celui de tes proches via un lien d’invitation.',
  },
} as const;
