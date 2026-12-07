/**
 * Local building blocks shared by the four SWAP screens (SwapPage, SwapNewPage,
 * SwapLinkPage, SwapReceivedPage). Kept out of src/components/ui on purpose:
 * the kit's CassetteFace has no "spinning reels" state nor a compact picker size.
 */
import React, { useEffect, useState } from 'react';
import { normalizeRarity, rarityRank } from '../api/cardMapper';
import type { TradeItem, UserCard } from '../api/types';
import { LockIcon, finishName, labelBg, rarityBg, rarityFg, rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import s from './swapShared.module.css';

/** Under this many seconds a countdown turns amber (UI cue, not a game rule). */
export const LOW_TIME_S = 6 * 3600;

export const SWAP_PATH = 'M4 8h15l-3.5-3.5M20 16H5l3.5 3.5';

export function SwapArrows({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={SWAP_PATH} />
    </svg>
  );
}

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

/** True when the OS or the in-app setting asks for less motion. */
export function useReducedMotion(): boolean {
  const { prefs } = useApp();
  const [os, setOs] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setOs(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return os || prefs.reduced_motion;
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

/** "Rare", "Epic"… */
export function rarityWord(rarity: string): string {
  return rarityName(normalizeRarity(rarity));
}

/** "Rares", "Legendaries" */
export function plural(word: string): string {
  return /y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;
}

/** "a Rare", "an Epic" */
export function withArticle(word: string): string {
  return `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;
}

export function handle(username: string | null | undefined): string | null {
  if (!username) return null;
  return `@${username.replace(/^@/, '')}`;
}

export interface TapeGroup {
  key: string;
  card: UserCard;
  /** Copies of the same Short the player owns (any finish, locked or not). */
  copies: number;
}

/**
 * One tile per Short + finish (+ serial), duplicates first, then rarity, then newest.
 * `cards` are the swappable ones; `owned` (all non-recycled cards) gives the copy count.
 */
export function groupTapes(cards: UserCard[], owned: UserCard[] = cards): TapeGroup[] {
  const copies = new Map<string, number>();
  owned.forEach((c) => copies.set(c.video_id, (copies.get(c.video_id) || 0) + 1));
  const groups = new Map<string, TapeGroup>();
  cards.forEach((c) => {
    const key = `${c.video_id}|${c.holo_variant || 'none'}|${c.serial_number ?? ''}`;
    if (!groups.has(key)) groups.set(key, { key, card: c, copies: copies.get(c.video_id) || 1 });
  });
  return Array.from(groups.values()).sort(
    (a, b) =>
      b.copies - a.copies ||
      rarityRank(b.card.current_rarity) - rarityRank(a.card.current_rarity) ||
      new Date(b.card.pulled_at).getTime() - new Date(a.card.pulled_at).getTime(),
  );
}

export function tapeAria(card: UserCard, copies: number): string {
  const isLost = Boolean(card.is_lost_media || card.short.status === 'lost_media');
  const parts = [isLost ? 'Cassette ARCHIVED' : card.short.clean_title, rarityWord(card.current_rarity)];
  if (card.holo_variant && card.holo_variant !== 'none') parts.push(finishName(card.holo_variant));
  if (card.serial_number) parts.push(`numbered ${card.serial_number}`);
  if (isLost) {
    const left = card.copies_left ?? card.short.copies_left;
    if (left != null) parts.push(`${left} copies left`);
  }
  if (copies > 1) parts.push(`${copies} copies`);
  return parts.join(', ');
}

interface PickTapeProps {
  card: UserCard;
  copies: number;
  selected: boolean;
  onPick: () => void;
  /** Smaller tile without reels nor footer (5 per row). */
  compact?: boolean;
  /** Radio semantics inside a role="radiogroup"; otherwise a toggle button. */
  asRadio?: boolean;
  /** Reels turn while selected (easter egg). */
  spinWhenSelected?: boolean;
}

/** Tape tile used to choose what to give. */
export function PickTape({ card, copies, selected, onPick, compact, asRadio, spinWhenSelected }: PickTapeProps) {
  const rarity = normalizeRarity(card.current_rarity);
  const isLost = Boolean(card.is_lost_media || card.short.status === 'lost_media');
  const copiesLeft = card.copies_left ?? card.short.copies_left;
  const a11y = asRadio ? { role: 'radio', 'aria-checked': selected } : { 'aria-pressed': selected };
  return (
    <button
      type="button"
      {...a11y}
      aria-label={tapeAria(card, copies)}
      className={[s.pick, compact ? s.pickCompact : '', selected ? s.pickOn : ''].filter(Boolean).join(' ')}
      style={{ background: rarityBg(rarity) }}
      onClick={onPick}
    >
      <span
        aria-hidden="true"
        className={[s.pickLabel, isLost ? s.pickLabelLost : ''].filter(Boolean).join(' ')}
        style={{ background: isLost ? '#f2eee2' : labelBg(card.holo_variant) }}
      >
        {isLost ? '' : card.short.clean_title}
      </span>
      <span aria-hidden="true" className={s.pickWindow}>
        {!compact && (
          <>
            <span className={[s.reel, isLost ? s.reelLost : selected && spinWhenSelected ? s.reelSpin : ''].join(' ')} />
            <span className={[s.reel, isLost ? s.reelLost : selected && spinWhenSelected ? s.reelSpin : ''].join(' ')} />
          </>
        )}
      </span>
      {isLost && (
        <span aria-hidden="true" className={s.pickErased}>
          ERASED
        </span>
      )}
      {!compact && (
        <span aria-hidden="true" className={s.pickFoot} style={{ color: rarityFg(rarity) }}>
          {isLost && copiesLeft != null ? `${copiesLeft} LEFT` : rarityName(rarity)}
        </span>
      )}
      {copies > 1 && (
        <span aria-hidden="true" className={s.dup}>
          ×{copies}
        </span>
      )}
    </button>
  );
}

/** 40×56 shell used in list rows. Purely decorative. */
export function MiniShell({
  rarity,
  holo,
  locked,
  lostMedia,
}: {
  rarity: string;
  holo?: string | null;
  locked?: boolean;
  lostMedia?: boolean;
}) {
  const r = normalizeRarity(rarity);
  return (
    <span aria-hidden="true" className={s.mini} style={{ background: rarityBg(r) }}>
      <span className={s.miniLabel} style={{ background: lostMedia ? '#f2eee2' : labelBg(holo) }} />
      <span className={s.miniWindow} />
      {lostMedia && !locked && <span className={s.miniErased} />}
      {locked ? (
        <span className={s.miniLock}>
          <LockIcon size={11} />
        </span>
      ) : (
        <span className={s.miniCode} style={{ color: rarityFg(r) }}>
          {rarityName(r)}
        </span>
      )}
    </span>
  );
}

/** Dashed empty slot with a "?" (what comes back). */
export function MiniUnknown() {
  return (
    <span aria-hidden="true" className={s.miniUnknown}>
      ?
    </span>
  );
}
