/**
 * Ce que dit Boby pendant la première visite du cinéma (manifeste §16).
 * Une seule idée de jeu par scène, comprise du premier coup ; la blague vient de la situation.
 * Jamais un mot des mini-jeux. Le score, les combos et la semaine, c'est Erickson qui les explique, dans son film (`seanceErickson.ts`).
 */
import type { SceneAccueil } from '../monde/accueil';

export interface InfosAccueil {
  /** Le film que le joueur vient de choisir, et sa salle. */
  film: { titre: string; salle: number } | null;
  /** « dimanche, 20 h » : jusqu'à quand il peut changer d'avis. */
  verrou: string;
  /** Les packs qui l'attendent encore. */
  packs: number;
}

export function repliquesAccueil(scene: SceneAccueil, { film, verrou, packs }: InfosAccueil): string[] {
  switch (scene) {
    case 'hall':
      return [
        'Et voilà mon cinéma flambant neuf ! Exactement comme promis.',
        "Tu es la toute première personne à y entrer ! Le sol penche un peu, et la peinture n'est pas sèche. À part ça, il est parfait.",
        "Il ne manque plus que les films. Viens dans la salle 1, j'ai gardé quelque chose pour toi !",
      ];
    case 'salle':
      return [
        'Assieds-toi ! Pas là, il est cassé. … Là non plus.',
        'Voilà, celui-là est très bien. Alors, notre but : faire le plus d’entrées possible !',
        'Il faut donc très bien choisir nos films. Erickson explique ça mieux que moi. Chut, ça commence !',
        // Le film passe ici (`FILM`)
        "Tu as tout compris ? Moi, je m'endors toujours avant la fin.",
        "Maintenant, il nous faut des films ! J'ai gardé ce pack de cassettes pour toi : ouvre-le !",
      ];
    case 'cinq':
      return [
        'Cinq films ! Tu as vu ? Le plus rare sort toujours en dernier.',
        'Maintenant, il faut en mettre un à l’affiche. Viens, ça se passe dans mon bureau !',
      ];
    case 'chemin':
      return [];
    case 'bureau':
      return [
        "Ne t'inquiète pas, je maîtrise ! Je voulais juste rembobiner une cassette.",
        "Regarde plutôt l'ordinateur. C'est là que tu choisis un film pour chacune de tes cinq salles.",
        'Commence par une salle. Et si tu trouves le bout de la bande, tire doucement.',
      ];
    case 'collection':
      return [
        film ? `« ${film.titre} », en salle ${film.salle} ! Tu peux changer d'avis jusqu'à ${verrou}.` : `Tu peux changer tes films jusqu'à ${verrou}.`,
        'Mercredi, on saura combien de gens sont allés le voir en vrai. J’ai hâte !',
        'Toutes tes cassettes sont dans ce carton. Jette un œil !',
      ];
    case 'telephone':
      return [
        'Belle collection ! Elle tient dans un carton, mais c’est un début.',
        "J'aimerais bien tout t'expliquer, mais je n'ai pas le temps. Et je ne sens plus mes bras.",
        `Alors prends ce téléphone ! Tes cassettes, ta programmation${packs > 1 ? `, et les ${packs} packs qui t'attendent` : ', tes packs'} : tout est dedans.`,
      ];
  }
}

/** Le film d'Erickson passe juste avant cette phrase. */
export const FILM: { scene: SceneAccueil; rang: number } = { scene: 'salle', rang: 3 };

/** Si le joueur le touche au lieu d'y aller. */
export const RAPPELS_ACCUEIL: Record<SceneAccueil, string> = {
  hall: 'La salle 1, c’est cette porte-là !',
  salle: 'Le pack est sur la scène. Ouvre-le !',
  cinq: 'Mon bureau est de l’autre côté. On sort par ici !',
  chemin: 'Mon bureau, c’est cette porte-là !',
  bureau: 'L’ordinateur est juste là. Choisis un film pour une salle !',
  collection: 'Tes cassettes sont dans le carton, juste là !',
  telephone: 'Tiens, prends ce téléphone !',
};
