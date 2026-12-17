import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/api';
import type { AchievementItem, DailyQuestBonus, QuestItem, QuestsData } from '../api/types';

/**
 * Hook métier des quêtes (quotidiennes / hebdo) et succès cinéma (règle 6 B3).
 * Centralise tout appel API hors des pages Accueil et Quêtes.
 */
export function useQuetes(avecSucces = false) {
  const [data, setData] = useState<QuestsData | null>(null);
  const [succes, setSucces] = useState<AchievementItem[] | null>(null);
  const [chargement, setChargement] = useState(true);
  const [actionEnCours, setActionEnCours] = useState<string | null>(null);

  const actualiser = useCallback(async () => {
    setChargement(true);
    try {
      const [questsRes, achRes] = await Promise.all([
        api.getQuests().catch(() => ({
          quests: [],
          daily_bonus: { claimed: 0, target: 3, reward_shards: 50, granted: false },
        })),
        avecSucces ? api.getAchievements().catch(() => []) : Promise.resolve(null),
      ]);
      setData(questsRes);
      if (avecSucces) setSucces(achRes ?? []);
    } finally {
      setChargement(false);
    }
  }, [avecSucces]);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  const reclamer = useCallback(
    async (code: string) => {
      setActionEnCours(code);
      try {
        const res = await api.claimQuest(code);
        await actualiser();
        return res;
      } finally {
        setActionEnCours(null);
      }
    },
    [actualiser],
  );

  const relancer = useCallback(
    async (code: string) => {
      setActionEnCours(`reroll-${code}`);
      try {
        const res = await api.rerollQuest(code);
        setData((prev) => ({
          quests: res.quests,
          daily_bonus: res.daily_bonus ?? prev?.daily_bonus ?? {
            claimed: 0,
            target: 3,
            reward_shards: 50,
            granted: false,
          },
        }));
        return res;
      } finally {
        setActionEnCours(null);
      }
    },
    [],
  );

  const quetes: QuestItem[] = data?.quests ?? [];
  const dailyBonus: DailyQuestBonus | null = data?.daily_bonus ?? null;
  const quetesJour = quetes.filter((q) => q.frequency === 'daily');
  const quetesHebdo = quetes.filter((q) => q.frequency === 'weekly');
  const terminees = quetesJour.filter((q) => q.completed || Boolean(q.claimed_at)).length;

  return {
    data,
    quetes,
    quetesJour,
    quetesHebdo,
    dailyBonus,
    succes,
    terminees,
    totalJour: quetesJour.length || 3,
    chargement,
    actionEnCours,
    actualiser,
    reclamer,
    relancer,
  };
}
