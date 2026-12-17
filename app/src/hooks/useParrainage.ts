import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/api';

export interface ParrainageEtat {
  referral_code: string;
  share_url: string;
  referred_by_user_id: string | null;
  total_referrals: number;
  monthly_rewarded_count: number;
  monthly_limit: number;
  referrer_boosters: number;
  referee_boosters: number;
  first_trade_bonus_shards: number;
}

/** Hook métier du parrainage (règle 6 B3). */
export function useParrainage(compteLie: boolean) {
  const [etat, setEtat] = useState<ParrainageEtat | null>(null);
  const [chargement, setChargement] = useState(false);

  const actualiser = useCallback(async () => {
    if (!compteLie) {
      setEtat(null);
      return;
    }
    setChargement(true);
    try {
      const res = await api.getMyReferrals();
      setEtat(res);
    } catch {
      setEtat(null);
    } finally {
      setChargement(false);
    }
  }, [compteLie]);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  const appliquerCode = useCallback(
    async (code: string) => {
      await api.applyReferral(code.trim().toUpperCase());
      await actualiser();
    },
    [actualiser],
  );

  return { etat, chargement, actualiser, appliquerCode };
}
