/**
 * Ce que disent les gens de métier du village quand on les touche : leur travail, leurs passe-temps.
 * Aucune ne donne une information de jeu : elle serait fausse une fois sur deux.
 */
import type { Pnj } from '../monde/villageois';

export const NOM_PNJ: Record<Pnj, string> = { facteur: 'Floyd', gerant: 'Erickson', capitaine: 'Lazare', pecheur: 'Joseph', projectionniste: 'Émile' };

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
    'Alors, quoi de neuf ? Raconte-moi tout, j’ai le temps !',
    'J’ai créé FloydBook pour avoir des nouvelles de tout le monde. Je le lis même au petit déjeuner.',
    'Je livre des colis toute la journée. Un jour, il y en aura peut-être un pour moi !',
    'Mes collègues passent au-dessus du village tous les matins. Je leur fais coucou, et je retourne discuter.',
    'Encore un faux timbre ce matin ! Un jour, je découvrirai qui est le canard faussaire.',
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
    'Joseph habite ici. C’est provisoire. Depuis neuf ans.',
    'Dans ma baignoire, il y a Joseph. Moi, je me lave au gant.',
    'Si Joseph ronfle, tu marches sur la pointe des pattes. Compris ?',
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
    'Mon livre avance ! Ze suis à la paze deux cent douze. Bon, il y a beaucoup de dessins.',
    'La sardine m’a demandé un deuxième portrait. Elle avait fermé les yeux.',
    'Le soir, ze lis mon livre à Lazare. Il fait semblant de dormir, mais il écoute.',
    'Un zour, une baleine m’a souri. Ze ne l’ai dit à personne. Enfin, maintenant, à toi.',
    'Le mégalodon est timide, ze crois. Il ne laisse voir que son ombre.',
    'Lazare et moi, on habite sur le bateau. Z’ai le hamac, il a les bouées.',
    'À bord, Lazare fait la vaisselle, le ménaze et la tête. Moi, ze nourris les poissons.',
  ],
  projectionniste: [
    'Cinq machines, cinq caractères. Et moi au milieu.',
    'Une bonne projection, personne ne la remarque. C’est tout le métier.',
    'Les gants ? Une trace de patte ici, et sur l’écran, c’est un nuage.',
    'La première m’a vu débuter. Pour elle, je suis toujours le petit nouveau.',
    'La quatre a encore mâché une bande. Elle boude, je répare.',
    'La cinq a gardé son ruban. Je n’ai pas le cœur de le défaire.',
    'Je reconnais un film à son bruit. L’image, c’est un bonus.',
    'On ne tape jamais sur une machine. On lui parle. Ensuite, on tape.',
    'Le métronome, c’est pour moi. Elles, elles ont le rythme.',
    'Je dors ici les soirs de dernière séance. Les autres soirs aussi.',
    'La première affiche midi pile. Deux fois par jour, elle a raison.',
    'Quand la salle rit, le plancher tremble. C’est mon moment préféré.',
    'Ces chaussettes sur le radiateur ? Aucune idée. Bon, ce sont les miennes.',
    'Il me manque un tournevis. Il est forcément là où je l’ai laissé.',
    'Boby m’a proposé un salaire ou le lit du fond. Je ne sais plus ce que j’ai répondu.',
    'SubBadger™ : « sub » pour les basses, « badger » pour le blaireau. Le blaireau, c’est moi.',
    'Un bouton automatique pour le SubBadger™ ? Quelle drôle d’idée. Et nous, on ferait quoi ?',
    'Hier, toute la salle 2 a frissonné. Personne ne sait pourquoi. Moi, je sais.',
    'Cinq SubBadger™ en même temps, j’en rêve la nuit. Le lit vibre un peu.',
  ],
};

/** Ce que dit Joseph la première fois qu'on lui parle, avant de tendre sa canne. Son rêve : finir son grand livre. */
export const JOSEPH_DONNE_CANNE = [
  'Bonzour ! Moi, c’est Zoseph. Ze suis content, z’ai rarement de la visite au bout du quai !',
  'Tu sais quoi ? Z’écris un grand livre, avec tous les poissons de l’arsipel dedans !',
  'Ze les pêsse, ze les mesure, ze fais leur portrait. Et hop, ze les relâsse ! Ils repartent très fiers.',
  'Mais il y en a beaucoup trop pour un seul serpent. Et certains ne se montrent presque zamais…',
  'La dernière paze est encore vide. C’est celle du mégalodon. Même Lazare dit qu’il n’existe pas !',
  'Moi, z’y crois, au mégalodon. Mon rêve, ce serait de voir passer zuste son ombre…',
  'Tu veux bien m’aider ? Saque nouveau poisson que tu attrapes, c’est une paze de plus pour notre livre !',
  'Tiens, ze t’offre une canne. Reviens me voir quand tu veux, on regardera ton carnet ensemble !',
];

/** Joseph parle de son rêve : la vue se resserre sur le quai. */
export const parleDuMegalodon = (texte: string): boolean => texte.includes('mégalodon');
/** L'ombre passe alors dans l'eau, et il ne la voit pas (`monde/ombreMegalodon.ts`). */
export const passeLeMegalodon = (texte: string): boolean => parleDuMegalodon(texte) && texte.includes('son ombre');

/** Joseph parle en dormant, dans son hamac. Il zozote aussi. */
const JOSEPH_DORT = [
  'Zzz… ma belle carpe… on s’écrit, hein…',
  'Zzz… non, Lazare… c’est ma pantoufle…',
  'Zzz… encore cinq minutes, petit ver…',
  'Zzz… la baleine… elle a souri…',
  'Zzz… un pull à quatre mansses… pour quoi faire…',
];
let dernierReve = -1;
/** Jamais deux fois de suite le même rêve. */
export function phraseSommeil(): string {
  dernierReve = (dernierReve + 1 + Math.floor(Math.random() * (JOSEPH_DORT.length - 1))) % JOSEPH_DORT.length;
  return JOSEPH_DORT[dernierReve];
}

/** Ce que dit Floyd la première fois qu'on lui parle à la Poste, avant de tendre son tampon. */
export const FLOYD_DONNE_TAMPON = [
  'Oh, bonjour ! Moi, c’est Floyd, le facteur. Je suis tellement content de te rencontrer !',
  'Tu as vu ? Ici, les colis arrivent par le toit ! Mes collègues flamants les apportent en volant, d’île en île.',
  'Moi, je ne vole pas, je tiens le bureau. Et j’adore ça : tout le village passe me voir et me raconte sa journée !',
  'Mais j’ai un souci… Quelqu’un fabrique de faux timbres. On l’appelle le canard faussaire.',
  'Personne n’a jamais vu le canard faussaire. Mon rêve, c’est de découvrir qui c’est !',
  'En attendant, j’ai une montagne de colis à vérifier. Tu veux bien m’aider ? À deux, ce sera plus chouette !',
  'C’est facile. Un flamant sur le timbre ? Le colis peut partir. Un canard, ou un colis abîmé ? On le renvoie !',
  'Tiens, je t’offre ton tampon. Bienvenue à la Poste !',
];

/** Floyd parle du méchant : à la Poste, la vue se resserre et l'ombre du canard apparaît (`monde/ombreCanard.ts`). */
export const parleDuFaussaire = (texte: string): boolean => texte.includes('canard faussaire');

/** Son rêve : le seul moment où il s'emballe. */
const EMILE_REVE = 'Les cinq en parallèle, tu imagines ? Cinq salles qui vibrent d’un coup ! Le plancher, les fauteuils, le pop-corn qui saute tout seul ! … Pardon. Je m’emballe.';

/**
 * Ce que dit Émile la première fois qu'on lui parle en cabine, avant de tendre le casque.
 * « SubBadger™ » s'affiche en logo et joue son thème à chaque fois : il s'écrit toujours avec son ™.
 */
export const EMILE_DONNE_CASQUE = [
  'Ah, de la visite ! Moi, c’est Émile, le projectionniste de Boby. Les cinq machines, là, c’est moi qui les bichonne.',
  'Et qui les améliore ! Ma fierté, c’est le SubBadger™ : des basses si graves qu’on ne les entend pas. On les sent dans le ventre.',
  'Un beau film, la bonne musique, et toute la salle frissonne. Il n’y a rien de plus beau.',
  'Il se lance à la main, coup par coup, en rythme. Pratique, non ?',
  'Seul, je ne peux le lancer que dans une salle. Si je t’apprends, on en fait deux. Et un jour, les cinq !',
  EMILE_REVE,
  'Entre deux projections, j’adore aussi bricoler des cassettes à mon établi, là-bas au fond. Si un film te manque, passe à l’atelier !',
  'Tiens, un casque : sans lui, on n’entend pas le SubBadger™. Je tape, tu refais juste après. Choisis ta machine !',
];

/** Il parle de son invention, ou de son rêve : des étoiles dans les yeux. */
export const emerveille = (texte: string): boolean => texte.includes('SubBadger™') || texte === EMILE_REVE;

const restantes: Partial<Record<Pnj, string[]>> = {};

/** Une phrase au hasard. Toutes passent avant qu'une seule ne revienne. */
export function phrasePnj(qui: Pnj): string {
  const l = restantes[qui]?.length ? restantes[qui]! : (restantes[qui] = [...REPLIQUES_PNJ[qui]]);
  return l.splice(Math.floor(Math.random() * l.length), 1)[0];
}
