import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import { ARCHETYPE_META, normalizeRarity, normalizeTheme, RARITY_ORDER, rarityRank } from '../api/cardMapper';
import type { CollectionStats, UserCard } from '../api/types';
import {
  CassetteFace,
  cardToCassette,
  Key,
  LcdChip,
  LcdPanel,
  Panel,
  rarityBg,
  rarityCode,
  rarityFg,
  rarityName,
  ScreenHeader,
  SectionLabel,
  SegTabs,
  ShardIcon,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import s from './CompartmentPage.module.css';

type View = 'rarity' | 'creator';

const SEGMENTS = 30;

/** Humor's promise escalates on taps (easter egg, no reward). */
const HUMOR_PROMISES = ["YOU'RE GONNA LAUGH", 'HA', 'HAHA', 'HAHAHA', 'OK, CALM DOWN'];
const GHOST_LINES = ['NOT YET', 'SOON?', 'KEEP PULLING', 'OUT THERE'];

interface TapeGroup {
  videoId: string;
  /** Copy opened from the grid: the most valuable one. */
  lead: UserCard;
  copies: UserCard[];
}

export function CompartmentPage() {
  const { archetype = 'humor' } = useParams();
  const navigate = useNavigate();
  const { config, boosterStatus, user } = useApp();
  const code = normalizeTheme(archetype);
  const arch = ARCHETYPE_META[code] || ARCHETYPE_META.humor;

  const [cards, setCards] = useState<UserCard[]>([]);
  const [stats, setStats] = useState<CollectionStats | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [view, setView] = useState<View>('rarity');
  const [rarityFilter, setRarityFilter] = useState<string>('all');
  const [laughs, setLaughs] = useState(0);
  const [pokes, setPokes] = useState(0);

  const load = useCallback(() => {
    setStatus('loading');
    Promise.all([api.getInventory({ theme: code, limit: 500 }), api.getInventoryStats().catch(() => null)])
      .then(([inv, st]) => {
        setCards(inv.filter((c) => !c.is_recycled && normalizeTheme(c.short.theme) === code));
        setStats(st);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, [code]);

  useEffect(() => {
    setRarityFilter('all');
    setLaughs(0);
    load();
  }, [load]);

  const themeStat = stats?.by_theme.find((t) => normalizeTheme(t.theme) === code);
  const groups = useMemo<TapeGroup[]>(() => {
    const map = new Map<string, UserCard[]>();
    cards.forEach((c) => map.set(c.video_id, [...(map.get(c.video_id) || []), c]));
    return Array.from(map.entries())
      .map(([videoId, copies]) => {
        const sorted = [...copies].sort((a, b) => b.recycle_value_shards - a.recycle_value_shards);
        return { videoId, lead: sorted[0], copies: sorted };
      })
      .sort(
        (a, b) =>
          rarityRank(b.lead.current_rarity) - rarityRank(a.lead.current_rarity) ||
          a.lead.short.clean_title.localeCompare(b.lead.short.clean_title),
      );
  }, [cards]);

  const owned = themeStat?.owned_unique ?? groups.length;
  const total = themeStat?.total_active ?? 0;
  const missing = Math.max(0, total - owned);
  const lit = total > 0 ? Math.min(SEGMENTS, Math.max(owned > 0 ? 1 : 0, Math.round((owned / total) * SEGMENTS))) : 0;
  const pct = total > 0 ? Math.round((owned / total) * 100) : 0;

  const visible = rarityFilter === 'all' ? groups : groups.filter((g) => normalizeRarity(g.lead.current_rarity) === rarityFilter);

  const ghostCount = useMemo(() => {
    if (status !== 'ready' || missing === 0) return 0;
    const fill = (4 - (visible.length % 4)) % 4 || 4;
    return Math.min(missing, fill);
  }, [status, missing, visible.length]);

  const creators = useMemo(() => {
    const map = new Map<string, TapeGroup[]>();
    groups.forEach((g) => {
      const who = g.lead.short.channel_title ? `@${g.lead.short.channel_title.replace(/^@/, '')}` : '';
      if (!who) return;
      map.set(who, [...(map.get(who) || []), g]);
    });
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [groups]);

  const themeCost = boosterStatus?.theme_booster_cost_shards ?? Number(config.economy.theme_booster_cost_shards ?? 0);
  const balance = boosterStatus?.shards_balance ?? user?.shards_balance ?? 0;
  const canBuy = themeCost > 0 && balance >= themeCost;

  const configPromise = config.themes.find((t) => normalizeTheme(t.code) === code)?.description;
  const promise = code === 'humor' ? HUMOR_PROMISES[laughs % HUMOR_PROMISES.length] : configPromise?.toUpperCase();

  return (
    <div className={s.page}>
      <ScreenHeader
        title={arch.name.toUpperCase()}
        backTo="/tapes"
        backLabel="Retour à ma vidéothèque"
        right={
          <span className={s.tab} aria-hidden="true">
            {arch.short}
          </span>
        }
      />

      <section className={s.top} aria-label="Compartment progress">
        <LcdPanel className={s.progress}>
          <div className={s.progressRow}>
            <span className={s.owned}>
              {String(owned).padStart(3, '0')}
              {total > 0 && <span className={s.ownedTotal}>/{total}</span>}
            </span>
            {missing > 0 && <span className={s.toFind}>{missing} TO FIND</span>}
          </div>
          {total > 0 && (
            <div className={s.segments} role="img" aria-label={`${pct} percent of the ${arch.short.toLowerCase()} compartment collected`}>
              {Array.from({ length: SEGMENTS }, (_, i) => (
                <span key={i} className={[s.seg, i < lit ? s.segOn : ''].join(' ')} />
              ))}
            </div>
          )}
          {code === 'humor' ? (
            <button
              type="button"
              className={s.promise}
              onClick={() => {
                sound.click(1 + (laughs % 5) * 0.05);
                setLaughs((n) => n + 1);
              }}
            >
              {promise} <span aria-hidden="true">▸</span>
            </button>
          ) : (
            promise && <span className={s.promiseStatic}>{promise}</span>
          )}
        </LcdPanel>

        <Link
          to={canBuy ? `/open?type=theme:${code}&mode=shards` : '/shop'}
          className={s.pack}
          aria-label={
            canBuy
              ? `Acheter un pack ${arch.short.toLowerCase()} pour ${themeCost} Bobines`
              : `Pack ${arch.short.toLowerCase()}${themeCost > 0 ? `, ${themeCost} Bobines, solde insuffisant` : ''}, ouvrir la boutique`
          }
          onClick={() => sound.click(1.05)}
        >
          <span className={s.packIcon} aria-hidden="true">
            <span className={s.packBody} />
            <span className={s.packBand} />
            <span className={s.packLatch} />
          </span>
          <span className={s.packName} aria-hidden="true">
            {arch.short}
            <br />
            PACK
          </span>
          {themeCost > 0 && (
            <span className={[s.packPrice, canBuy ? '' : s.packShort].join(' ')} aria-hidden="true">
              <ShardIcon size={9} />
              {themeCost}
            </span>
          )}
        </Link>
      </section>

      <div className={s.views}>
        <SegTabs<View>
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: 'rarity', label: 'BY RARITY' },
            { value: 'creator', label: 'BY CREATOR' },
          ]}
        />
      </div>

      {status === 'error' && (
        <LcdPanel tone="red" className={s.error} role="alert">
          <span>NO SIGNAL</span>
          <Key variant="dark" size="sm" onClick={load}>
            RETRY
          </Key>
        </LcdPanel>
      )}

      {status !== 'error' && view === 'rarity' && (
        <>
          <div role="group" aria-label="Rarity" className={s.rarities}>
            {(['all', ...RARITY_ORDER] as string[]).map((r) => {
              const on = rarityFilter === r;
              const isAll = r === 'all';
              return (
                <button
                  key={r}
                  type="button"
                  className={s.rarityBtn}
                  aria-pressed={on}
                  aria-label={isAll ? 'All rarities' : rarityName(r)}
                  onClick={() => {
                    sound.click(0.95);
                    setRarityFilter(r);
                  }}
                >
                  <span
                    className={[s.rarityInner, isAll ? s.rarityAll : ''].join(' ')}
                    style={isAll ? undefined : { background: rarityBg(r), color: rarityFg(r) }}
                  >
                    {isAll ? 'ALL' : rarityCode(r)}
                  </span>
                </button>
              );
            })}
          </div>

          <ul className={s.grid} aria-label={`${arch.short} tapes`}>
            {visible.map((g) => (
              <li key={g.videoId} className={s.cell}>
                <CassetteFace
                  data={cardToCassette(g.lead, {
                    copies: g.copies.length,
                    isNew: g.copies.some((c) => !c.watched_at),
                  })}
                  onClick={() => {
                    sound.click(1.05);
                    navigate(`/tape/${g.lead.id}`);
                  }}
                />
              </li>
            ))}
            {Array.from({ length: ghostCount }, (_, i) => (
              <li key={`ghost-${i}`} className={s.cell}>
                <button
                  type="button"
                  className={[s.ghost, pokes > 0 ? (pokes % 2 ? s.ghostWobble : s.ghostWobbleAlt) : ''].join(' ')}
                  aria-label="Une cassette que tu ne possèdes pas encore"
                  onClick={() => {
                    sound.click(0.85);
                    setPokes((n) => n + 1);
                  }}
                >
                  <span className={s.ghostMark} aria-hidden="true">
                    ?
                  </span>
                  <span className={s.ghostText} aria-hidden="true">
                    {GHOST_LINES[(pokes + i) % GHOST_LINES.length]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {status !== 'error' && view === 'creator' && creators.length > 0 && (
        <section className={s.sets} aria-labelledby="comp-sets">
          <SectionLabel id="comp-sets">CREATOR SETS</SectionLabel>
          {creators.map(([who, list]) => (
            <Panel key={who} className={s.set}>
              <div className={s.setHead}>
                <span className={s.setWho}>{who}</span>
                <LcdChip>{list.length}</LcdChip>
              </div>
              <div className={s.setSlots} aria-hidden="true">
                {list.map((g) => (
                  <span key={g.videoId} className={s.setSlot} style={{ background: rarityBg(g.lead.current_rarity) }} />
                ))}
              </div>
            </Panel>
          ))}
        </section>
      )}
    </div>
  );
}
