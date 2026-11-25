import type { PublicGameConfig, SubmissionItem } from '../api/types';

/** Server timestamps may come without a zone designator: they are UTC. */
export function parseServerDate(value: string): Date {
  return new Date(/[zZ]$|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`);
}

function readNum(obj: Record<string, unknown> | undefined, ...keys: string[]): number | null {
  if (!obj) return null;
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return null;
}

/** CLUB numbers, read from the public config only. null = not provided, render nothing. */
export function clubLimits(config: PublicGameConfig) {
  const social = config.social_limits || {};
  return {
    dailySubmissions: readNum(social, 'daily_submissions_limit'),
    voteThreshold: readNum(social, 'submission_vote_threshold', 'vote_threshold'),
    voteWindowDays: readNum(social, 'submission_vote_window_days'),
    rewardBoosters: readNum(social, 'submission_reward_boosters'),
    rewardShards: readNum(social, 'submission_reward_shards'),
    cardsPerBooster: readNum(config.booster_probabilities, 'cards_per_booster'),
  };
}

/** Suggestions left today. The server counts from 00:00 UTC. */
export function suggestionsLeftToday(mine: SubmissionItem[] | null, limit: number | null): number | null {
  if (limit == null || mine == null) return null;
  const now = new Date();
  const dayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const used = mine.filter((s) => parseServerDate(s.created_at).getTime() >= dayStart).length;
  return Math.max(0, limit - used);
}

export const RICKROLL_ID = 'dQw4w9WgXcQ';

export type ParsedLink =
  | { kind: 'empty' }
  | { kind: 'invalid' }
  | { kind: 'rickroll'; id: string }
  | { kind: 'long'; id: string }
  | { kind: 'short'; id: string };

/** Mirrors the server's link patterns (backend submission_service). */
export function parseShortLink(raw: string): ParsedLink {
  const url = raw.trim();
  if (!url) return { kind: 'empty' };
  const shorts = url.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/) || url.match(/youtu\.be\/([A-Za-z0-9_-]{11})/);
  const watch = url.match(/youtube\.com\/watch\?.*?v=([A-Za-z0-9_-]{11})/);
  const id = (shorts || watch)?.[1];
  if (!id) return { kind: 'invalid' };
  if (id === RICKROLL_ID) return { kind: 'rickroll', id };
  if (!shorts && watch) return { kind: 'long', id };
  return { kind: 'short', id };
}
