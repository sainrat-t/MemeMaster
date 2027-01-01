import { useEffect, useState } from 'react';
import type { TradeItem, UserCard } from '../api/types';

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

/** 21 h, 40 min : le temps qui reste, en un coup d'œil. */
export function resteCourt(expiresAt: string, now: number): string {
  const min = Math.floor(secondsLeft(expiresAt, now) / 60);
  return min >= 60 ? `${Math.floor(min / 60)} h` : `${Math.max(1, min)} min`;
}

/** 23 h 12 */
export function resteLong(expiresAt: string, now: number): string {
  const min = Math.floor(secondsLeft(expiresAt, now) / 60);
  return min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${Math.max(1, min)} min`;
}

/** hier à 21 h 14 */
export function quand(iso: string | null, now: number): string {
  if (!iso) return '';
  const d = new Date(iso);
  const jours = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5);
  const jour = jours <= 0 ? 'Aujourd’hui' : jours === 1 ? 'Hier' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase());
  return `${jour} à ${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`;
}

export const sansArobase = (nom?: string | null): string => (nom || 'joueur').replace(/^@/, '');

/** Programmée, exposée dans l'Album ou déjà dans un échange : la cassette ne peut pas être posée au comptoir. */
export function empechement(carte: UserCard, programmees: ReadonlySet<string>): 'Programmée' | 'En échange' | 'Album' | null {
  if (carte.locked_in_top5_week || programmees.has(carte.id)) return 'Programmée';
  if (carte.locked_by_trade_id) return 'En échange';
  return carte.in_album ? 'Album' : null;
}

/** Open or waiting for the creator, and not past its expiry. */
export function isLive(trade: TradeItem, now: number): boolean {
  if (trade.status === 'pending_confirm') return true;
  return trade.status === 'open' && secondsLeft(trade.expires_at, now) > 0;
}

/** Échange conclu dont ce joueur n'a pas encore pris la cassette au comptoir. */
export function attendRetrait(trade: TradeItem, userId?: string): boolean {
  if (trade.status !== 'completed' || !userId) return false;
  if (trade.initiator_user_id === userId) return trade.initiator_collected_at === null;
  return trade.recipient_user_id === userId && trade.recipient_collected_at === null;
}
