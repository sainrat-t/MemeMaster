import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/api';
import type { CineClubState } from '../api/types';

/**
 * Hook métier du tableau Ciné-Club, Box-Office Hebdo et Hall of Fame hebdo (règle 6 B3).
 */
export function useCineClub() {
  const [data, setData] = useState<CineClubState | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const actualiser = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const state = await api.getCineClubState();
      setData(state);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de charger ton Ciné-Club.');
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  return {
    data,
    duel: data?.duel ?? null,
    classement: data?.standings ?? [],
    boxOffice: data?.box_office ?? null,
    hallOfFame: data?.hall_of_fame_weekly ?? [],
    chargement,
    erreur,
    actualiser,
  };
}
