/**
 * Module unique du temps et du calendrier hebdomadaire (règle 7 B3 / EPIC-04).
 * Horaires lus depuis la config serveur (défaut : dimanche 20h00, mercredi 15h00, Europe/Paris).
 * Expose `momentDuJour()` : jour < 17h, soir 17h–22h, nuit >= 22h (seuils configurables).
 */

export type MomentDuJour = 'jour' | 'soir' | 'nuit';

export interface SemaineConfig {
  timezone?: string;
  /** 0 = dimanche, 1 = lundi, 2 = mardi, 3 = mercredi... */
  lockDay?: number;
  lockHour?: number;
  lockMinute?: number;
  tapeReportDay?: number;
  tapeReportHour?: number;
  tapeReportMinute?: number;
  soirHour?: number;
  nuitHour?: number;
}

export const DEFAULT_SEMAINE_CONFIG: Required<SemaineConfig> = {
  timezone: 'Europe/Paris',
  lockDay: 0, // dimanche
  lockHour: 20,
  lockMinute: 0,
  tapeReportDay: 3, // mercredi
  tapeReportHour: 15,
  tapeReportMinute: 0,
  soirHour: 17,
  nuitHour: 22,
};

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  weekday: number; // 0 = dim .. 6 = sam
  hour: number;
  minute: number;
  second: number;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const map: Record<string, string> = {};
    for (const p of fmt.formatToParts(date)) {
      map[p.type] = p.value;
    }
    return {
      year: Number(map.year) || date.getFullYear(),
      month: Number(map.month) || date.getMonth() + 1,
      day: Number(map.day) || date.getDate(),
      weekday: WEEKDAY_MAP[map.weekday] ?? date.getDay(),
      hour: (Number(map.hour) || 0) % 24,
      minute: Number(map.minute) || 0,
      second: Number(map.second) || 0,
    };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      weekday: date.getDay(),
      hour: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
    };
  }
}

export function resolveSemaineConfig(partial?: SemaineConfig | null): Required<SemaineConfig> {
  return {
    ...DEFAULT_SEMAINE_CONFIG,
    ...(partial || {}),
  };
}

/**
 * Calcule le moment du jour dans le fuseau configuré (Europe/Paris par défaut) :
 *  - `jour` : avant 17h
 *  - `soir` : de 17h à 22h
 *  - `nuit` : à partir de 22h
 */
export function momentDuJour(now: Date = new Date(), cfg?: SemaineConfig | null): MomentDuJour {
  const c = resolveSemaineConfig(cfg);
  const { hour } = getZonedParts(now, c.timezone);
  if (hour >= c.nuitHour) return 'nuit';
  if (hour >= c.soirHour) return 'soir';
  return 'jour';
}

function nextWeeklyOccurrence(
  now: Date,
  targetDay: number,
  targetHour: number,
  targetMinute: number,
  timeZone: string,
): Date {
  const parts = getZonedParts(now, timeZone);
  let daysAhead = (targetDay - parts.weekday + 7) % 7;
  const nowMinutes = parts.hour * 60 + parts.minute;
  const targetMinutes = targetHour * 60 + targetMinute;
  if (daysAhead === 0 && nowMinutes >= targetMinutes) {
    daysAhead = 7;
  }
  const deltaMinutes = daysAhead * 24 * 60 + (targetMinutes - nowMinutes);
  const result = new Date(now.getTime() + deltaMinutes * 60_000);
  result.setSeconds(0, 0);
  return result;
}

export function getProchainVerrouillage(now: Date = new Date(), cfg?: SemaineConfig | null): Date {
  const c = resolveSemaineConfig(cfg);
  return nextWeeklyOccurrence(now, c.lockDay, c.lockHour, c.lockMinute, c.timezone);
}

export function getProchainTapeReport(now: Date = new Date(), cfg?: SemaineConfig | null): Date {
  const c = resolveSemaineConfig(cfg);
  return nextWeeklyOccurrence(now, c.tapeReportDay, c.tapeReportHour, c.tapeReportMinute, c.timezone);
}

/** Rang de la semaine du jeu, qui tourne au Tape Report du mercredi. Sert aux rotations hebdomadaires. */
export function numeroSemaine(now: Date = new Date(), cfg?: SemaineConfig | null): number {
  return Math.floor(getProchainTapeReport(now, cfg).getTime() / (7 * 86_400_000));
}

export function formatCompteARebours(target: Date | string | null | undefined, now: Date = new Date()): string {
  if (!target) return '—';
  const targetDate = typeof target === 'string' ? new Date(target) : target;
  if (Number.isNaN(targetDate.getTime())) return '—';
  const diffSec = Math.max(0, Math.floor((targetDate.getTime() - now.getTime()) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (days > 0) {
    return `${days} J ${String(hours).padStart(2, '0')} H`;
  }
  if (hours > 0) {
    return `${hours} H ${String(mins).padStart(2, '0')} MIN`;
  }
  return `${Math.max(1, mins)} MIN`;
}

export function formatDateRendezVousFr(
  target: Date | string | null | undefined,
  timeZone = DEFAULT_SEMAINE_CONFIG.timezone,
): string {
  if (!target) return '—';
  const d = typeof target === 'string' ? new Date(target) : target;
  if (Number.isNaN(d.getTime())) return '—';
  try {
    const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone }).format(d);
    const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone }).format(d);
    const hhmm = new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    })
      .format(d)
      .replace(':', 'h');
    const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
    return `${capWeekday} ${dayMonth} · ${hhmm}`;
  } catch {
    return d.toLocaleString('fr-FR');
  }
}

export function formatJourHeureCourtFr(
  target: Date | string | null | undefined,
  timeZone = DEFAULT_SEMAINE_CONFIG.timezone,
): string {
  if (!target) return '—';
  const d = typeof target === 'string' ? new Date(target) : target;
  if (Number.isNaN(d.getTime())) return '—';
  try {
    const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone }).format(d);
    const hhmm = new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    })
      .format(d)
      .replace(':', 'h');
    return `${weekday} ${hhmm}`;
  } catch {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
}
