import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/api';
import {
  getDemoMesClubs,
  getDemoPublishedWeeks,
  getDemoWeeklyTapeReport,
} from '../api/mockFallback';
import type { PublishedWeekSummary, WeeklyTapeReportResponse } from '../api/playtestApi';
import type { ClubResume } from '../api/types';

/**
 * Hook métier du Tape Report hebdomadaire (EPIC-05 E5-S6 & règle 6 B3).
 */
export function useTapeReport(weekKey?: string, forceDemo = false, sansProgrammation = false) {
  const [semaines, setSemaines] = useState<PublishedWeekSummary[]>([]);
  const [report, setReport] = useState<WeeklyTapeReportResponse | null>(null);
  const [clubs, setClubs] = useState<ClubResume[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const actualiser = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const [weeks, rep, mes] = forceDemo
        ? [getDemoPublishedWeeks(), getDemoWeeklyTapeReport(weekKey), getDemoMesClubs()]
        : await Promise.all([
            api.listPublishedWeeks(),
            api.getWeeklyTapeReport(weekKey),
            api.getMesClubs(weekKey).catch(() => null),
          ]);
      setSemaines(weeks);
      setReport(sansProgrammation ? { ...rep, played: false, lineup_score: null } : rep);
      // Un club d'une seule personne n'a rien à comparer
      setClubs((mes?.clubs ?? []).filter((c) => c.members.length > 1));
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de charger le Tape Report.');
    } finally {
      setChargement(false);
    }
  }, [weekKey, forceDemo, sansProgrammation]);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  // Le meilleur score des semaines d'avant celle-ci, 0 s'il n'y en a pas
  const record = useMemo(
    () => (report?.week_key ? Math.max(0, ...semaines.filter((w) => w.week_key < report.week_key!).map((w) => w.final_score ?? 0)) : 0),
    [semaines, report?.week_key],
  );

  const exporterImagePartage = useCallback(
    async (format: 'story' | 'og' = 'story'): Promise<Blob> => {
      return api.fetchTapeReportSharePng(report?.week_key ?? weekKey, format);
    },
    [report?.week_key, weekKey],
  );

  return {
    semaines,
    report,
    clubs,
    record,
    chargement,
    erreur,
    actualiser,
    exporterImagePartage,
  };
}
