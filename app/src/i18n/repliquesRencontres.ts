/**
 * Ce que raconte Boby quand on le croise pour la première fois dans un lieu (manifeste §22.6).
 * Une idée de jeu par rencontre, comprise du premier coup ; la blague vient de la situation.
 * Jamais un mot des mini-jeux : ce sont Floyd, Joseph et Émile qui les font découvrir.
 */
import type { RencontreId } from '../monde/rencontres';

export function repliquesRencontre(id: RencontreId, { club }: { club: boolean }): string[] {
  if (id === 'videoclub')
    return [
      "Ah, c'est toi ! Je cherche un film. Je l'ai rangé hier, et depuis, impossible de le retrouver.",
      'Toutes tes cassettes sont ici, sur ces rayons.',
      "Tu en as une en double ? Va voir Erickson, au comptoir : tu pourras l'échanger contre une autre de même rareté.",
    ];
  if (id === 'maison') return ["Dis donc, c'est très vide, chez toi !", "Tu as déjà une armoire, c'est un bon début. Ouvre-la pour changer de tenue."];
  if (id === 'poste')
    return [
      "Tout ça, ce sont des lettres d'admirateurs ! … Bon, il y a aussi quelques factures.",
      "Pense à relever ton courrier de temps en temps. Moi, j'ai attendu trois mois, et voilà le résultat.",
    ];
  if (id === 'port')
    return [
      "Tu vois toutes ces îles à l'horizon ? Il y a un cinéma sur chacune. Bientôt, mon empire s'étendra sur toutes !",
      "En attendant, je prends le bateau de Lazare, comme tout le monde. Il peut t'emmener chez tes amis.",
    ];
  return [
    "Oh, pardon ! Je sors d'une réunion capitale du Club des Futurs Magnats du Cinéma.",
    'Il y avait des producteurs, des stars, et même un prince ! Ils viennent tous de partir. Par-derrière. Tu les as ratés de peu.',
    club
      ? "Je t'aurais bien fait entrer, mais il y a onze ans d'attente. Donne plutôt le code de ton club à tes amis !"
      : "Je t'aurais bien fait entrer, mais il y a onze ans d'attente. Crée plutôt ton club, et donne le code à tes amis !",
  ];
}
