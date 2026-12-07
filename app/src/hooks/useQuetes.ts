import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/api';
import type { QuestsData } from '../api/types';

/**
 * Hook métier des quêtes du jour (évite tout fetch direct dans Accueil · règle 6 B3).
 */
export function useQuetes() {
  const [data, setData] = useState<QuestsData | null>(null);
  const [chargement, setChargement] = useState(true);

  const actualiser = useCallback(async () => {
    setChargement(true);
    try {
      const res = await api.getQuests();
      setData(res);
    } catch {
      // ignore
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  const quetesJour = (data?.quests || []).filter((q) => q.frequency === 'daily');
  const terminees = quetesJour.filter((q) => q.completed || Boolean(q.claimed_at)).length;

  return {
    data,
    quetesJour,
    terminees,
    totalJour: quetesJour.length || 3,
    chargement,
    actualiser,
  };
}
