import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  formatCompteARebours,
  formatDateRendezVousFr,
  formatJourHeureCourtFr,
  getProchainTapeReport,
  getProchainVerrouillage,
  momentDuJour,
  type MomentDuJour,
  type SemaineConfig,
} from '../domain/semaine';

export interface SemaineState {
  moment: MomentDuJour;
  prochainVerrouillage: Date;
  prochainTapeReport: Date;
  compteAReboursVerrouillage: string;
  compteAReboursTapeReport: string;
  libelleVerrouillageCourt: string;
  libelleTapeReport: string;
  libelleTapeReportCourt: string;
  timezone: string;
}

/**
 * Hook unique du calendrier hebdomadaire et du moment du jour (règle 7 B3).
 * Lit les horaires/seuils dans `config.schedule` et rafraîchit le compte à rebours chaque 30s.
 */
export function useSemaine(): SemaineState {
  const { config } = useApp();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const cfg: SemaineConfig = useMemo(() => {
    const s = config.schedule;
    return {
      timezone: s?.timezone ?? 'Europe/Paris',
      lockDay: s?.lock_day ?? 2,
      lockHour: s?.lock_hour ?? 17,
      lockMinute: s?.lock_minute ?? 0,
      tapeReportDay: s?.tape_report_day ?? 3,
      tapeReportHour: s?.tape_report_hour ?? 15,
      tapeReportMinute: s?.tape_report_minute ?? 0,
      soirHour: s?.soir_hour ?? 17,
      nuitHour: s?.nuit_hour ?? 22,
    };
  }, [config.schedule]);

  return useMemo(() => {
    const tz = cfg.timezone || 'Europe/Paris';
    const prochainVerrouillage = getProchainVerrouillage(now, cfg);
    const prochainTapeReport = getProchainTapeReport(now, cfg);
    return {
      moment: momentDuJour(now, cfg),
      prochainVerrouillage,
      prochainTapeReport,
      compteAReboursVerrouillage: formatCompteARebours(prochainVerrouillage, now),
      compteAReboursTapeReport: formatCompteARebours(prochainTapeReport, now),
      libelleVerrouillageCourt: formatJourHeureCourtFr(prochainVerrouillage, tz),
      libelleTapeReport: formatDateRendezVousFr(prochainTapeReport, tz),
      libelleTapeReportCourt: formatJourHeureCourtFr(prochainTapeReport, tz),
      timezone: tz,
    };
  }, [now, cfg]);
}
