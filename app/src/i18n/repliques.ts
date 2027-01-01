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
    texte: 'La séance de la semaine est ouverte ! Compose ton 5 avant dimanche 20h00.',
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
    texte: 'Tes 5 salles sont prêtes pour le verrouillage de dimanche 20h00 !',
  },
  programmationIncomplete: (manquantes: number): RepliqueMessage => ({
    id: 'prog_incomplete',
    qui: 'boby',
    expression: 'calcul',
    texte:
      manquantes === 1
        ? 'Il reste 1 salle libre dans ta programmation de la semaine.'
        : `Il reste ${manquantes} salles libres dans ta programmation de la semaine.`,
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
    texte: 'Ton Tape Report de la semaine est prêt.',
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
  vitrineVide: {
    id: 'vitrine_vide',
    qui: 'boby' as const,
    expression: 'fier' as const,
    texte: 'Je prépare encore cette vitrine : tes trophées arriveront dans une prochaine mise à jour.',
  },
  guichetPrets: (packs: number): RepliqueMessage => ({
    id: 'guichet_prets',
    qui: 'boby',
    expression: 'fier',
    texte: `Tu as ${packs} pack${packs > 1 ? 's' : ''} à ouvrir. Touche la mallette !`,
  }),
  guichetOuvert: {
    id: 'guichet_ouvert',
    qui: 'boby' as const,
    expression: 'fier' as const,
    texte: 'Ta mallette est prête. Touche-la pour l’ouvrir !',
  },
  guichetVide: (attente: string): RepliqueMessage => ({
    id: 'guichet_vide',
    qui: 'boby',
    expression: 'accueil',
    texte: `Plus de mallette pour l’instant. Prochain pack gratuit dans ${attente}.`,
  }),
} as const;

export interface RepliqueConfirmationRecyclage {
  id: string;
  expression: BobyExpression;
  texte: string;
}

/** 10 répliques de Boby qui tournent quand le joueur clique sur Recycler pour une cassette sensible (/open). */
export const REPLIQUES_CONFIRMATION_RECYCLAGE: readonly RepliqueConfirmationRecyclage[] = [
  {
    id: 'recyclage_kepi',
    expression: 'surpris',
    texte: 'Holà ! Doucement sur le broyeur, j’ai failli avaler mon képi. Tu veux vraiment recycler cette cassette ?',
  },
  {
    id: 'recyclage_rayons',
    expression: 'surpris',
    texte: 'Minute papillon ! Celle-là ne court pas les rayons. Tu es sûr de vouloir la réduire en Bobines ?',
  },
  {
    id: 'recyclage_etiquette',
    expression: 'calcul',
    texte: 'Attends voir… J’ai vérifié deux fois l’étiquette, ce n’est pas une cassette ordinaire. On recycle quand même ?',
  },
  {
    id: 'recyclage_pouce',
    expression: 'surpris',
    texte: 'Stop la bobine ! Un mauvais coup de pouce, c’est vite arrivé. Tu confirmes le recyclage ?',
  },
  {
    id: 'recyclage_comptoir',
    expression: 'fatigue',
    texte: 'Ouh là, j’ai eu un petit coup de chaud derrière mon comptoir. Tu es certain de vouloir la sacrifier ?',
  },
  {
    id: 'recyclage_rembobiner',
    expression: 'calcul',
    texte: 'Je préfère te le demander en face : une fois recyclée, impossible de la rembobiner. On y va ?',
  },
  {
    id: 'recyclage_flair',
    expression: 'surpris',
    texte: 'Hep ! Mon flair de panda roux me dit que tu pourrais le regretter. Tu veux vraiment la recycler ?',
  },
  {
    id: 'recyclage_au_chaud',
    expression: 'calcul',
    texte: 'Elle a quelque chose en plus, celle-ci… Je la garde bien au chaud ou je la passe au recyclage ?',
  },
  {
    id: 'recyclage_sous_verre',
    expression: 'surpris',
    texte: 'Ho ho, pas si vite ! J’allais la ranger sous verre, moi. Tu confirmes que tu veux la recycler ?',
  },
  {
    id: 'recyclage_doigt',
    expression: 'fatigue',
    texte: 'Dis-moi que ton doigt a glissé ! Sinon, confirme-moi que je peux vraiment recycler cette cassette.',
  },
];
