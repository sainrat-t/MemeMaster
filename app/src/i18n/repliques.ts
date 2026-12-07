/**
 * Répliques du jeu au joueur (règle 8 B3).
 * Chaque message porte un champ `qui` ('staff' par défaut), masqué en v0 et prêt
 * pour les boîtes de dialogue des villageois en B3.
 */

export type LocuteurId = 'staff' | 'ouvreuse' | 'projectionniste' | 'confiseur';

export interface RepliqueMessage {
  id: string;
  qui: LocuteurId;
  texte: string;
}

export const REPLIQUES = {
  accueilJour: {
    id: 'accueil_jour',
    qui: 'staff',
    texte: 'La séance du jour est ouverte. Prépare ta prochaine programmation avant mardi 17h00.',
  },
  accueilSoir: {
    id: 'accueil_soir',
    qui: 'staff',
    texte: 'La marquise s’allume. Pense à vérifier tes 5 salles avant le verrouillage.',
  },
  accueilNuit: {
    id: 'accueil_nuit',
    qui: 'staff',
    texte: 'Dernière séance de la soirée. Tes packs t’attendent au guichet.',
  },
  programmationComplete: {
    id: 'prog_complete',
    qui: 'staff',
    texte: 'Tes 5 salles sont prêtes pour le verrouillage de mardi 17h00.',
  },
  programmationIncomplete: (manquantes: number): RepliqueMessage => ({
    id: 'prog_incomplete',
    qui: 'staff',
    texte:
      manquantes === 1
        ? 'Il reste 1 salle libre dans ta prochaine programmation.'
        : `Il reste ${manquantes} salles libres dans ta prochaine programmation.`,
  }),
  programmationVerrouillee: {
    id: 'prog_verrouillee',
    qui: 'staff',
    texte: 'Les 5 salles sont verrouillées jusqu’au Tape Report de mercredi 15h00.',
  },
  tapeReportAttente: {
    id: 'report_attente',
    qui: 'staff',
    texte: 'Les chiffres officiels du box-office arrivent mercredi à 15h00.',
  },
  tapeReportPret: {
    id: 'report_pret',
    qui: 'staff',
    texte: 'La grande salle est prête : découvre ton Tape Report de la semaine.',
  },
  tapeReportRecord: {
    id: 'report_record',
    qui: 'staff',
    texte: 'La pellicule s’enflamme ! Nouveau sommet pour ta programmation.',
  },
  videothequeVide: {
    id: 'videotheque_vide',
    qui: 'staff',
    texte: 'Ta vidéothèque est encore vide. Ouvre un premier pack pour remplir tes rayons.',
  },
  cineClubAccueil: {
    id: 'cineclub_accueil',
    qui: 'staff',
    texte: 'Suis ta ligue entre amis sur les 6 meilleures semaines de la saison, le Box-Office Hebdo et le Hall of Fame.',
  },
  cineClubVide: {
    id: 'cineclub_vide',
    qui: 'staff',
    texte: 'Crée ton Ciné-Club privé (4 à 20 amis) ou rejoins celui de tes proches via un lien d’invitation.',
  },
} as const;
