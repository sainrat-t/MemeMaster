/** Les post-it du Ciné-Club : 10 couleurs unies, puis les mêmes à carreaux. Une par membre, pour toujours. */
const TEINTES = ['#ffe08a', '#f6b7cd', '#bfe3ea', '#d3eab0', '#ffc296', '#fffaf0', '#d5c9f5', '#a9e5cc', '#ffb0a3', '#dcd8cf'] as const;

export interface Papier {
  fond: string;
  carreaux: boolean;
}

export function papier(numero: number): Papier {
  return { fond: TEINTES[numero % TEINTES.length], carreaux: numero >= TEINTES.length };
}

/** Le tableau, en px. Mêmes mesures que `club_board_service.py`. */
export const TABLEAU = { l: 1600, h: 990 } as const;
/** Demi-côté d'un post-it. */
export const DEMI_NOTE = 88;
export const LONGUEUR_MAX = 140;

/** Taille du texte : un mot court s'écrit gros, un long tient quand même sur le papier. */
export function tailleTexte(texte: string): number {
  if (texte.length > 100) return 13;
  if (texte.length > 60) return 15;
  return texte.length > 24 ? 17 : 21;
}
