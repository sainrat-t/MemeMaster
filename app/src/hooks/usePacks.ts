import { useMemo } from 'react';
import { useApp } from '../context/AppContext';

/**
 * Hook métier des packs disponibles au guichet (règle 6 B3).
 */
export function usePacks() {
  const { user, boosterStatus, refreshAll } = useApp();

  return useMemo(() => {
    const charges = boosterStatus?.booster_charges ?? user?.booster_charges ?? 0;
    const maxCharges = boosterStatus?.max_charges ?? 2;
    const bonus = boosterStatus?.bonus_boosters ?? user?.bonus_boosters ?? 0;
    const fragments = boosterStatus?.booster_fragments ?? user?.booster_fragments ?? 0;
    const fragmentsRequis = boosterStatus?.fragments_per_booster ?? 5;
    const disponibles = charges + bonus;
    const prochaineRechargeSec = boosterStatus?.next_recharge_in_seconds ?? 0;

    return {
      charges,
      maxCharges,
      bonus,
      disponibles,
      fragments,
      fragmentsRequis,
      prochaineRechargeSec,
      labelBouton: `OPEN · ${charges}/${maxCharges}${bonus > 0 ? ` (+${bonus})` : ''}`,
      actualiser: refreshAll,
    };
  }, [user, boosterStatus, refreshAll]);
}
