/**
 * Ce que disent les gens de métier du village quand on les touche : leur travail, leurs passe-temps.
 * Aucune ne donne une information de jeu : elle serait fausse une fois sur deux.
 */
import type { Pnj } from '../monde/villageois';

export const NOM_PNJ: Record<Pnj, string> = { facteur: 'Floyd', gerant: 'Erickson' };

const REPLIQUES_PNJ: Record<Pnj, string[]> = {
  facteur: [
    'Une lettre, c’est comme un film : tout se joue à l’ouverture.',
    'Ma tournée ? Cinq portes, et je salue tout le monde.',
    'Je trie le courrier sur une patte. Question d’équilibre.',
    'Je ne lis jamais les cartes postales. Bon, les jolies, un peu.',
    'Dans ma sacoche : trois lettres, un sandwich et un maillot de bain.',
    'Short été comme hiver. Des pattes pareilles, ça se montre.',
    'Avec mon cou, je peux livrer directement au premier étage.',
    'Le rose, c’est naturel. Enfin, c’est surtout les crevettes.',
    'Je collectionne les timbres de cinéma. Il m’en manque un : le clap.',
    'Yoga sur la plage au lever du soleil. Je tiens la posture du flamant trois heures.',
    'J’écris tout à la main. Avec des plumes, c’est du sport.',
    'Mes films préférés ? Ceux où quelqu’un reçoit une lettre à la fin.',
  ],
  gerant: [
    'Merci de rembobiner avant de rendre. Je vérifie.',
    'Je range par genre, puis par année, puis par couleur de tranche.',
    'Un échange réussi, c’est deux personnes qui pensent avoir gagné.',
    'Une cassette, ça se prend par les bords. S’il te plaît.',
    'Un magnétoscope ne tombe pas en panne. Il fait une pause.',
    'Version courte, version longue, version du réalisateur : j’ai les trois.',
    'Mes lunettes ? Cassées pendant une course-poursuite. Dans mon canapé.',
    'Je reste jusqu’au bout du générique. Toujours.',
    'Au cinéma, personne ne voit l’écran derrière moi. Désolé pour les piquants.',
    'Je répare de vieilles consoles. J’en ai onze, dont deux qui marchent.',
    'Ce tee-shirt est une pièce de collection. J’en ai sept pareils.',
    'Je connais tous les dialogues par cœur. Même la porte qui grince.',
    'Soirée jeu de rôle ce soir. Je joue un elfe. Avec des piquants.',
  ],
};

const restantes: Partial<Record<Pnj, string[]>> = {};

/** Une phrase au hasard. Toutes passent avant qu'une seule ne revienne. */
export function phrasePnj(qui: Pnj): string {
  const l = restantes[qui]?.length ? restantes[qui]! : (restantes[qui] = [...REPLIQUES_PNJ[qui]]);
  return l.splice(Math.floor(Math.random() * l.length), 1)[0];
}
