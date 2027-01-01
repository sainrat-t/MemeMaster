import { useMemo } from 'react';
import type { BobinesMotif } from '../api/types';
import { useApp } from '../context/AppContext';

export const MOTIFS_BOBINES: readonly BobinesMotif[] = [
  'pack',
  'recyclage',
  'echange',
  'quete',
  'craft',
  'cosmetique',
  'peche',
];

/**
 * Hook métier du solde de Bobines (règles 6 & 9 B3).
 */
export function useBobines() {
  const { user, boosterStatus, config, refreshAll } = useApp();

  const solde = boosterStatus?.shards_balance ?? user?.shards_balance ?? 0;
  const prixPack =
    boosterStatus?.global_booster_cost_shards ??
    Number(config.economy?.global_booster_cost_shards ?? 250);

  return useMemo(
    () => ({
      solde,
      prixPack,
      peutAcheterPack: solde >= prixPack,
      motifs: MOTIFS_BOBINES,
      actualiser: refreshAll,
    }),
    [solde, prixPack, refreshAll],
  );
}
