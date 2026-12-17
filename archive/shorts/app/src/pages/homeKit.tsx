/* Shared bits of the HOME-tab screens (home, shop, quests, notifications, event).
   Candidates for the UI kit: header shards chip, mini caddy, countdown formats. */
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PublicGameConfig, QuestItem } from '../api/types';
import { ShardIcon, formatCountdown } from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import k from './homeKit.module.css';

/** Reads a numeric game value from the config bags; null when the server did not send it. */
export function num(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

/** Re-renders every `intervalMs` and returns the current time. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** "5-PACK" from the server's cards_per_booster, "PACK" when unknown. */
export function packLabel(config: PublicGameConfig): string {
  const n = num(config.booster_probabilities?.cards_per_booster);
  return n ? `${n}-PACK` : 'PACK';
}

/** Free packs, recharge and global price, all from booster status (config as fallback). */
export function usePackAccess() {
  const { user, boosterStatus, config } = useApp();
  // Time the status was received, to run the recharge countdown locally.
  const statusAt = useMemo(() => Date.now(), [boosterStatus]);
  const charges = boosterStatus?.booster_charges ?? user?.booster_charges ?? 0;
  const maxCharges = boosterStatus?.max_charges ?? num(config.economy.booster_max_charges);
  const bonus = boosterStatus?.bonus_boosters ?? user?.bonus_boosters ?? 0;
  const shards = boosterStatus?.shards_balance ?? user?.shards_balance ?? 0;
  const globalCost = boosterStatus?.global_booster_cost_shards ?? num(config.economy.global_booster_cost_shards);
  const themeCost = boosterStatus?.theme_booster_cost_shards ?? num(config.economy.theme_booster_cost_shards);
  const full = maxCharges !== null && charges >= maxCharges;
  return {
    charges,
    maxCharges,
    bonus,
    totalFree: charges + bonus,
    shards,
    globalCost,
    themeCost,
    canPayGlobal: globalCost !== null && shards >= globalCost,
    full,
    /** Seconds until the next free charge at time `now`; null when unknown or full. */
    nextIn(now: number): number | null {
      if (!boosterStatus || full) return null;
      return Math.max(0, boosterStatus.next_recharge_in_seconds - (now - statusAt) / 1000);
    },
    rechargeKnown: Boolean(boosterStatus && boosterStatus.next_recharge_in_seconds > 0),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 2D 04:12 above a day, then the kit format (hh:mm, or mm:ss under an hour). */
export function formatLongCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(s / 86400);
  if (d > 0) return `${d}D ${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}`;
  return formatCountdown(s);
}

/** Spoken duration for aria-labels: "2 days 4 hours 12 minutes". */
export function spokenDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const parts: string[] = [];
  if (d) parts.push(`${d} day${d > 1 ? 's' : ''}`);
  if (h) parts.push(`${h} hour${h > 1 ? 's' : ''}`);
  if (m || parts.length === 0) parts.push(`${m} minute${m === 1 ? '' : 's'}`);
  return parts.join(' ');
}

function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function isSameDay(iso: string, now: number): boolean {
  const t = new Date(iso).getTime();
  return Number.isFinite(t) && startOfDay(t) === startOfDay(now);
}

/** 3 MIN AGO, 1 H AGO, YESTERDAY, 2 DAYS AGO. */
export function timeAgo(iso: string, now: number): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const sec = Math.max(0, Math.round((now - t) / 1000));
  if (sec < 60) return 'NOW';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} MIN AGO`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} H AGO`;
  const days = Math.max(1, Math.round((startOfDay(now) - startOfDay(t)) / 86400000));
  return days === 1 ? 'YESTERDAY' : `${days} DAYS AGO`;
}

/** Quest reward split into shards and the rest (+1 PACK, +1 FRAG). */
export function questReward(q: Pick<QuestItem, 'reward_shards' | 'reward_boosters' | 'reward_fragments'>) {
  const extra: string[] = [];
  if (q.reward_boosters > 0) extra.push(`+${q.reward_boosters} PACK`);
  if (q.reward_fragments) extra.push(`+${q.reward_fragments} FRAG`);
  return { shards: q.reward_shards > 0 ? q.reward_shards : 0, extra: extra.join(' ') };
}

/** Shards LCD in a sub-screen header, leading to the shop. */
export function HeaderShardsLink({ shards }: { shards: number }) {
  return (
    <Link
      to="/shop"
      className={k.shardsHit}
      aria-label={`${shards} spools, open the shop`}
      onClick={() => sound.click(1.05)}
    >
      <span className={k.shardsChip}>
        <ShardIcon size={12} />
        {shards}
      </span>
    </Link>
  );
}

/** Small 2D caddy (shop, fragments). `latch` draws the red latch, otherwise the outlined label. */
export function MiniCaddy({ latch, rattle, dim }: { latch?: boolean; rattle?: boolean; dim?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={[k.caddy, latch ? k.caddyLatch : k.caddyLabel, rattle ? k.rattle : '', dim ? k.dim : ''].join(' ')}
    >
      <span className={k.caddyHandle} />
      <span className={k.caddyBody} />
      <span className={k.caddyStripe} />
      <span className={k.caddyMark} />
    </span>
  );
}

/** Red blinking EVENT / LIVE tag. */
export function LiveTag({ children }: { children: React.ReactNode }) {
  return (
    <span className={k.liveTag}>
      <span aria-hidden="true" className={k.liveDot} />
      {children}
    </span>
  );
}
