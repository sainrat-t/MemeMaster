import { useEffect, useState } from 'react';
import type { TradeItem } from '../api/types';

/** Reads a numeric game value from the public config; undefined when absent. */
export function cfgNum(source: Record<string, unknown> | undefined, key: string): number | undefined {
  const v = source?.[key];
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

/** Wall clock that re-renders every `ms` while `active`. */
export function useNow(ms: number, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms, active]);
  return now;
}

export function secondsLeft(expiresAt: string, now: number): number {
  const t = new Date(expiresAt).getTime();
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.floor((t - now) / 1000));
}

/** 18:02:11 */
export function formatHms(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(sec / 3600))}:${pad(Math.floor((sec % 3600) / 60))}:${pad(sec % 60)}`;
}

/** Open or waiting for the creator, and not past its expiry. */
export function isLive(trade: TradeItem, now: number): boolean {
  if (trade.status === 'pending_confirm') return true;
  return trade.status === 'open' && secondsLeft(trade.expires_at, now) > 0;
}
