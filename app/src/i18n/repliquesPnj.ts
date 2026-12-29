/**
 * Ce que disent les gens de métier du village quand on les touche : leur travail, leurs passe-temps.
 * Aucune ne donne une information de jeu : elle serait fausse une fois sur deux.
 */
import type { Pnj } from '../monde/villageois';

export const NOM_PNJ: Record<Pnj, string> = { facteur: 'Floyd', gerant: 'Erickson', capitaine: 'Lazare', pecheur: 'Joseph' };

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
  capitaine: [
    'Quoi encore ? Regarde où tu marches, tu éclabousses.',
    'J’ai horreur de l’eau. Oui, je suis marin. Et alors ?',
    'Je ne m’agrippe pas au mât. Je le surveille.',
    'Cinq bouées à bord. Il en manque.',
    'Le parapluie ? On n’est jamais trop prudent.',
    'Un film sans la mer, c’est un film avec un gros oubli.',
    'Une histoire de requin, un bateau trop petit : voilà du cinéma.',
    'La seule bonne scène d’un film, c’est la tempête. Vue du canapé.',
    'Dix heures que je pêche. Une botte. Même pas à ma taille.',
    'Le poulpe a trois cœurs. Moi, un seul, et il est pris par le poulpe.',
    'Les poissons de l’aquarium ont un prénom. Ne leur parle pas, ils digèrent.',
    'Les mouettes me volent mes sandwichs. Je connais leurs têtes.',
    'Le Chat Mouillé, c’est le nom du bateau. Pas le mien.',
    'Joseph est mon meilleur ami. Ne va pas le lui répéter.',
    'Joseph relâche tous ses poissons. Je l’aime bien quand même.',
  ],
  // Il zozote : « j » et « g » doux deviennent « z », « ch » devient « s ». Le reste s'écrit normalement, pour rester lisible.
  pecheur: [
    'Bonzour ! Moi, c’est Zoseph. Non, pas Zoseph. Zoseph.',
    'Lazare, ze le prononce parfaitement. C’est pour ça qu’on est amis.',
    'Lazare grogne, mais il m’a tricoté ce bonnet. Sut, ze n’ai rien dit.',
    'La pêsse sans les mains, c’est une question de queue.',
    'Le ver n’est pas troué, zamais ! Il est assis sur l’hameçon, et il adore ça.',
    'Un poisson qui manze mon ver ? Zamais. C’est le ver qui le serre dans ses bras. Enfin, dans son ver.',
    'Ze relâsse touzours mes poissons. À force, on se connaît.',
    'Z’ai lu quarante livres sur la carpe. Elle n’en a lu aucun sur moi.',
    'Ze note tout dans mon carnet : la marée, le vent, l’humeur de Lazare.',
    'Pas d’oreilles, donc une ficelle. Mes lunettes tiennent très bien.',
    'La pêsse, c’est de la patience, un crayon et un sandwiss.',
    'Un gilet sans trous pour les bras, ça se fait sur mesure.',
    'Ze sanze de peau une fois par an. De pull, zamais.',
    'Mon film préféré, c’est celui de la baleine. Z’étais pour la baleine.',
  ],
};

/** Ce que dit Joseph la première fois, en tendant sa canne. */
export const JOSEPH_DONNE_CANNE = 'Bonzour ! Moi, c’est Zoseph. Tiens, z’ai une canne pour toi.';

const restantes: Partial<Record<Pnj, string[]>> = {};

/** Une phrase au hasard. Toutes passent avant qu'une seule ne revienne. */
export function phrasePnj(qui: Pnj): string {
  const l = restantes[qui]?.length ? restantes[qui]! : (restantes[qui] = [...REPLIQUES_PNJ[qui]]);
  return l.splice(Math.floor(Math.random() * l.length), 1)[0];
}
