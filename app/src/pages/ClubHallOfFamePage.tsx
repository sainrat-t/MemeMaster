import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity, rarityRank } from '../api/cardMapper';
import type { HallOfFameEntry, PublicGameConfig } from '../api/types';
import { CassetteFace, Key, KeyLink, LcdPanel, ScreenHeader, finishName, rarityBg, rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { parseServerDate } from './clubShared';
import s from './ClubHallOfFamePage.module.css';

type Filter = 'all' | 'iconic' | 'mythic' | 'god_pack' | 'serial_1';

const FILTERS: Array<[Filter, string]> = [
  ['all', 'ALL'],
  ['iconic', 'ICONIC'],
  ['mythic', 'MYTHIC'],
  ['god_pack', 'GOD PACKS'],
  ['serial_1', '#1 SERIALS'],
];

const POLL_MS = 60_000;
const WEEK_MS = 7 * 86_400_000;

function isFilter(v: string | null): v is Filter {
  return FILTERS.some(([k]) => k === v);
}

function serialLabel(n: number | null): string {
  return `No. ${String(n ?? 1).padStart(3, '0')}`;
}

function ago(iso: string, now: number): string {
  const min = Math.floor(Math.max(0, now - parseServerDate(iso).getTime()) / 60_000);
  if (min < 1) return 'NOW';
  if (min < 60) return `${min} MIN`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} H`;
  const d = Math.floor(h / 24);
  return d < 2 ? 'YDAY' : `${d} D`;
}

function weekdayTime(iso: string): string {
  const d = parseServerDate(iso);
  const day = d.toLocaleDateString('en-US', { weekday: 'long' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time}`;
}

const TYPE_RANK: Record<string, number> = { god_pack: 2, serial_1: 1 };

/** Best pull of the last 7 days: highest rarity, then God Pack > #1 serial > single, then latest. */
function pickPullOfTheWeek(entries: HallOfFameEntry[], now: number): HallOfFameEntry | null {
  const recent = entries.filter((e) => now - parseServerDate(e.pulled_at).getTime() <= WEEK_MS);
  recent.sort(
    (a, b) =>
      rarityRank(b.rarity) - rarityRank(a.rarity) ||
      (TYPE_RANK[b.pull_type] ?? 0) - (TYPE_RANK[a.pull_type] ?? 0) ||
      parseServerDate(b.pulled_at).getTime() - parseServerDate(a.pulled_at).getTime(),
  );
  return recent[0] ?? null;
}

function headline(e: HallOfFameEntry): string {
  const r = rarityName(e.rarity).toUpperCase();
  if (e.pull_type === 'god_pack') return rarityRank(e.rarity) >= rarityRank('mythic') ? `GOD PACK + ${r}` : 'GOD PACK';
  if (e.pull_type === 'serial_1') return serialLabel(e.serial_number);
  return e.holo_variant && e.holo_variant !== 'none' ? `${r} · ${finishName(e.holo_variant).toUpperCase()}` : r;
}

/** Odds of a God Pack holding an Iconic, from the public booster config. null when the config lacks it. */
function godPackIconicOdds(config: PublicGameConfig): number | null {
  const bp = config.booster_probabilities || {};
  const chance = typeof bp.god_pack_chance === 'number' ? bp.god_pack_chance : null;
  const comps = Array.isArray(bp.god_pack_compositions) ? (bp.god_pack_compositions as unknown[]) : null;
  if (!chance || !comps) return null;
  let total = 0;
  let withIconic = 0;
  for (const c of comps) {
    const item = c as { weight?: unknown; slots?: unknown };
    const w = typeof item.weight === 'number' ? item.weight : 0;
    total += w;
    if (Array.isArray(item.slots) && item.slots.includes('iconic')) withIconic += w;
  }
  if (!total || !withIconic) return null;
  return Math.round(1 / (chance * (withIconic / total)));
}

function KindChip({ entry }: { entry: HallOfFameEntry }) {
  switch (entry.pull_type) {
    case 'serial_1':
      return <span className={s.chipSerial}>{serialLabel(entry.serial_number)}</span>;
    case 'god_pack':
      return (
        <span className={s.chip} style={{ background: rarityBg('legendary') }}>
          GOD PACK
        </span>
      );
    case 'mythic':
      return (
        <span className={s.chip} style={{ background: 'var(--rarity-mythic)' }}>
          MYTHIC
        </span>
      );
    default:
      return (
        <span className={s.chip} style={{ background: rarityBg(entry.rarity) }}>
          {rarityName(entry.rarity).toUpperCase()}
        </span>
      );
  }
}

function PullOfTheWeek({ entry, odds }: { entry: HallOfFameEntry; odds: number | null }) {
  const [oddsStep, setOddsStep] = useState(0);
  const showOdds = odds != null && entry.pull_type === 'god_pack' && normalizeRarity(entry.rarity) === 'iconic';
  const oddsFrames = showOdds ? [`ODDS 1 IN ${odds.toLocaleString('en-US')}`, 'YES, REALLY', 'FRAME IT'] : [];
  const halo = { ['--halo' as string]: `var(--rarity-${normalizeRarity(entry.rarity)})` } as React.CSSProperties;

  return (
    <section className={s.potw} aria-labelledby="hof-potw">
      <span className={s.tape} style={halo}>
        <span className={s.halo} aria-hidden="true" />
        <span className={s.tapeClip}>
          <CassetteFace
            asStatic
            data={{
              title: entry.card_title,
              rarity: entry.rarity,
              holo: entry.holo_variant,
              serial: entry.serial_number,
              lostMedia: !entry.card_title,
            }}
          />
          <span className={s.sheen} aria-hidden="true" />
        </span>
      </span>
      <span className={s.potwInfo}>
        <h2 id="hof-potw" className={s.potwLabel}>
          PULL OF THE WEEK
        </h2>
        <span className={s.potwTitle}>{headline(entry)}</span>
        <span className={s.potwMeta}>
          @{entry.username} · {weekdayTime(entry.pulled_at)}
        </span>
        {showOdds && (
          <button
            type="button"
            className={s.odds}
            onClick={() => {
              sound.click(1.15);
              setOddsStep((i) => (i + 1) % oddsFrames.length);
            }}
          >
            {oddsFrames[oddsStep]}
          </button>
        )}
        <KeyLink to={`/@${entry.username}`} variant="navy" className={s.shelfKey}>
          <span className={s.shelfLabel}>SEE @{entry.username}&apos;S SHELF</span>
          <svg aria-hidden="true" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </KeyLink>
      </span>
    </section>
  );
}

function FeedRow({ entry, isMe, now }: { entry: HallOfFameEntry; isMe: boolean; now: number }) {
  return (
    <li>
      <Link to={`/@${entry.username}`} className={isMe ? s.rowMe : s.row}>
        <span className={s.shell} style={{ background: rarityBg(entry.rarity) }} aria-hidden="true" />
        <span className={s.rowBody}>
          <span className={s.rowHead}>
            <b className={s.who}>@{entry.username}</b> pulled <KindChip entry={entry} />
            {isMe && <span className={s.me}>THAT&apos;S YOU</span>}
          </span>
          <span className={s.rowTitle}>
            {entry.card_title ? `“${entry.card_title}”` : 'ERASED'}
            {entry.edition_name ? ` · ${entry.edition_name}` : ''}
          </span>
        </span>
        <span className={s.when}>{ago(entry.pulled_at, now)}</span>
      </Link>
    </li>
  );
}

interface FilteredState {
  filter: Filter;
  list: HallOfFameEntry[] | null;
  error: boolean;
}

export function ClubHallOfFamePage() {
  const { user, config } = useApp();
  const [params, setParams] = useSearchParams();
  const raw = params.get('filter');
  const filter: Filter = isFilter(raw) ? raw : 'all';

  const [all, setAll] = useState<HallOfFameEntry[] | null>(null);
  const [allError, setAllError] = useState(false);
  const [filtered, setFiltered] = useState<FilteredState | null>(null);
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const loadAll = useCallback(async () => {
    try {
      const list = await api.getHallOfFame('all');
      setAll(list);
      setAllError(false);
    } catch {
      setAllError(true);
    }
    setNow(Date.now());
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (filter === 'all') return;
    let cancelled = false;
    api
      .getHallOfFame(filter)
      .then((list) => {
        if (!cancelled) setFiltered({ filter, list, error: false });
      })
      .catch(() => {
        if (!cancelled) setFiltered((prev) => ({ filter, list: prev?.filter === filter ? prev.list : null, error: true }));
      });
    return () => {
      cancelled = true;
    };
  }, [filter, tick]);

  // LIVE: refresh while the page is visible.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      loadAll();
      setTick((t) => t + 1);
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [loadAll]);

  const retry = () => {
    loadAll();
    setTick((t) => t + 1);
  };

  const pickFilter = (next: Filter) => {
    sound.click(1.0);
    setParams(next === 'all' ? {} : { filter: next }, { replace: true });
  };

  const featured = all ? pickPullOfTheWeek(all, now) : null;
  const odds = godPackIconicOdds(config);
  const sameFilter = filtered?.filter === filter ? filtered : null;
  const feed = filter === 'all' ? all : sameFilter?.list ?? null;
  const feedError = filter === 'all' ? allError : Boolean(sameFilter?.error);
  const myName = user && !user.is_guest && user.username ? user.username.toLowerCase() : null;

  const renderFeed = () => {
    if (feed == null && feedError) {
      return (
        <div className={s.stateBox}>
          <LcdPanel tone="amber">LOAD FAILED</LcdPanel>
          <Key variant="dark" onClick={retry}>
            RETRY
          </Key>
        </div>
      );
    }
    if (feed == null) {
      return (
        <ul className={s.feed} aria-busy="true" aria-label="Loading">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className={s.skeleton} aria-hidden="true" />
          ))}
        </ul>
      );
    }
    if (feed.length === 0) return <LcdPanel tone="dim" className={s.empty}>NO PULLS YET</LcdPanel>;
    return (
      <ul className={s.feed} aria-label="Big pulls">
        {feed.map((e) => (
          <FeedRow key={e.id} entry={e} isMe={myName != null && e.username.toLowerCase() === myName} now={now} />
        ))}
      </ul>
    );
  };

  return (
    <div className={s.page}>
      <ScreenHeader
        title="Box Office"
        sub={
          <span className={s.live}>
            <span className={s.liveDot} aria-hidden="true" />
            LIVE
          </span>
        }
      />

      <div className={s.content} style={{ paddingBottom: 92 }}>
        {featured && <PullOfTheWeek key={featured.id} entry={featured} odds={odds} />}

        <div role="group" aria-label="Filtrer le Box Office" className={s.filters}>
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="ilec-chip"
              style={{ flex: 'none' }}
              aria-pressed={filter === key}
              onClick={() => pickFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {renderFeed()}
      </div>
    </div>
  );
}
