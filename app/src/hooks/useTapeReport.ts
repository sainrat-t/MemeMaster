import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/api';
import {
  getDemoCineClubState,
  getDemoPublishedWeeks,
  getDemoWeeklyTapeReport,
} from '../api/mockFallback';
import type { PublishedWeekSummary, WeeklyTapeReportResponse } from '../api/playtestApi';
import type { CineClubDuel } from '../api/types';

const BEST_SCORE_KEY = 'filmarena_personal_best_score';

function readPersonalBest(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function savePersonalBest(score: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(Math.round(score)));
  } catch {
    // ignore storage errors
  }
}

/**
 * Hook métier du Tape Report hebdomadaire (EPIC-05 E5-S6 & règle 6 B3).
 */
export function useTapeReport(weekKey?: string, forceDemo = false) {
  const [semaines, setSemaines] = useState<PublishedWeekSummary[]>([]);
  const [report, setReport] = useState<WeeklyTapeReportResponse | null>(null);
  const [duel, setDuel] = useState<CineClubDuel | null>(null);
  const [estRecord, setEstRecord] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const actualiser = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const [weeks, rep, club] = forceDemo
        ? [getDemoPublishedWeeks(), getDemoWeeklyTapeReport(weekKey), getDemoCineClubState()]
        : await Promise.all([
            api.listPublishedWeeks(),
            api.getWeeklyTapeReport(weekKey),
            api.getCineClubState().catch(() => null),
          ]);
      setSemaines(weeks);
      setReport(rep);
      setDuel(club?.duel ?? null);

      const finalScore = rep.lineup_score?.final_score ?? 0;
      const prevBest = readPersonalBest();
      if (finalScore > 0 && finalScore >= prevBest) {
        setEstRecord(true);
        if (!forceDemo) savePersonalBest(finalScore);
      } else {
        setEstRecord(false);
      }
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de charger le Tape Report.');
    } finally {
      setChargement(false);
    }
  }, [weekKey, forceDemo]);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  const exporterImagePartage = useCallback(
    async (format: 'story' | 'og' = 'story'): Promise<Blob> => {
      return api.fetchTapeReportSharePng(report?.week_key ?? weekKey, format);
    },
    [report?.week_key, weekKey],
  );

  return {
    semaines,
    report,
    duel,
    estRecord,
    chargement,
    erreur,
    actualiser,
    exporterImagePartage,
  };
}
