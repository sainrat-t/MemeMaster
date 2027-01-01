/** Les cinq machines d'Émile. Elles ont un nom et un caractère, mais jouent toutes le même jeu. */
export type Machine = 1 | 2 | 3 | 4 | 5;

export const MACHINES: Record<Machine, { nom: string; avec: string }> = {
  1: { nom: 'La Doyenne', avec: 'la Doyenne' },
  2: { nom: 'La Coquette', avec: 'la Coquette' },
  3: { nom: 'La Favorite', avec: 'la Favorite' },
  4: { nom: 'La Capricieuse', avec: 'la Capricieuse' },
  5: { nom: 'La Nouvelle', avec: 'la Nouvelle' },
};
