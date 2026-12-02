import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { ARCHETYPE_META, normalizeTheme, rarityRank } from '../api/cardMapper';
import type { BoxSetSummary, CollectionStats, UserCard } from '../api/types';
import { CaddyHoverOverlay3D, CaddySpineRow, type HoveredSpineTarget } from '../components/CaddyShelf3D';
import { Key, LcdPanel, SectionLabel } from '../components/ui';
import { useApp } from '../context/AppContext';
import { computePlayableCollectionLinks } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { hasSeenPostTutoHint, markPostTutoHintSeen, POST_TUTO_HINT_COPY } from '../utils/postTutoHints';
import s from './TapesCaddyPage.module.css';

type Filter = 'all' | 'dup' | 'lost' | 'num';
type SortKey = 'RAREST' | 'NEWEST' | 'A-Z' | 'CHAOS';

const SORTS: SortKey[] = ['RAREST', 'NEWEST', 'A-Z'];
/** The 7th press on SORT turns it into CHAOS (easter egg, no reward). */
const CHAOS_AT = 7;
const MAX_SPINES_PER_BAY = 30;

const CHIPS: Array<{ key: Filter; label: string; dot: string }> = [
  { key: 'all', label: 'ALL', dot: 'transparent' },
  { key: 'dup', label: 'DUPLICATES', dot: 'var(--yellow)' },
  { key: 'lost', label: 'ARCHIVÉS', dot: '#8a877f' },
  { key: 'num', label: 'NUMBERED', dot: 'var(--red-tab)' },
];

function isRewind(q: string) {
  return q.toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim() === 'be kind rewind';
}

/** Stable pseudo-random rank for the CHAOS shuffle. */
function chaosRank(id: string, seed: number) {
  let h = seed | 0;
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) | 0;
  return h;
}

/**
 * TAPES · my caddy: one navy crate compartment per archetype, a dashed slot counting what is left.
 * Spines and the hover 3D peek come from CaddyShelf3D (Antigravity), used as a black box.
 */
/** Box sets dormant until cinema equivalent is decided (SPEC §6 / Lot 0). */
const BOX_SETS_ENABLED: boolean = false;

export function TapesCaddyPage({ tutorialMode = false }: { tutorialMode?: boolean } = {}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, prefs } = useApp();
  const [cards, setCards] = useState<UserCard[]>([]);
  const [stats, setStats] = useState<CollectionStats | null>(null);
  const [boxSets, setBoxSets] = useState<BoxSetSummary[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [dupHintOpen, setDupHintOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sortTaps, setSortTaps] = useState(0);
  const [chaosSeed, setChaosSeed] = useState(1);
  const [hoveredTarget, setHoveredTarget] = useState<HoveredSpineTarget | null>(null);
  const [active3DCardId, setActive3DCardId] = useState<string | null>(null);

  const chaos = sortTaps >= CHAOS_AT;
  const sortKey: SortKey = chaos ? 'CHAOS' : SORTS[sortTaps % SORTS.length];
  const rewind = isRewind(query);

  const handleHoverCard = useCallback((next: HoveredSpineTarget | null) => {
    setHoveredTarget(next);
    if (next) setActive3DCardId(next.card.id);
  }, []);

  const handleSettledHidden = useCallback(() => {
    setActive3DCardId(null);
  }, []);

  // Dismiss the 3D hover peek when the page scrolls or the window resizes.
  useEffect(() => {
    const clearHover = () => {
      setHoveredTarget(null);
      setActive3DCardId(null);
    };
    const mainEl = document.querySelector('.mm-main');
    mainEl?.addEventListener('scroll', clearHover, { passive: true });
    window.addEventListener('resize', clearHover, { passive: true });
    return () => {
      mainEl?.removeEventListener('scroll', clearHover);
      window.removeEventListener('resize', clearHover);
    };
  }, []);

  const load = useCallback(() => {
    setStatus('loading');
    Promise.all([
      api.getInventory({ limit: 500 }),
      api.getInventoryStats().catch(() => null),
      api.getBoxSets().catch(() => [] as BoxSetSummary[]),
    ])
      .then(([inv, st, boxes]) => {
        setCards(inv.filter((c) => !c.is_recycled));
        setStats(st);
        setBoxSets(boxes);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (location.hash === '#box-sets' && status === 'ready') {
      document.getElementById('box-sets')?.scrollIntoView({ behavior: prefs.reduced_motion ? 'auto' : 'smooth' });
    }
  }, [location.hash, status, prefs.reduced_motion]);

  const ownedCountByVideoId = useMemo(() => {
    const counts = new Map<string, number>();
    cards.forEach((c) => counts.set(c.video_id, (counts.get(c.video_id) || 0) + 1));
    return counts;
  }, [cards]);

  const dupVideoIds = useMemo(() => {
    return new Set(Array.from(ownedCountByVideoId.entries()).filter(([, n]) => n > 1).map(([k]) => k));
  }, [ownedCountByVideoId]);

  const linksByCardId = useMemo(() => {
    return computePlayableCollectionLinks(
      cards.map((c) => ({
        id: c.id,
        title: c.short.clean_title,
        director: c.short.director,
        cast: c.short.cast,
        filmStatus: c.short.film_status,
        lost: c.is_lost_media || c.short.status === 'lost_media',
      })),
    );
  }, [cards]);

  const hoveredLinks = useMemo(() => {
    if (!hoveredTarget) return [];
    return linksByCardId.get(hoveredTarget.card.id) || [];
  }, [hoveredTarget, linksByCardId]);

  const linkedCardIds = useMemo(() => {
    return new Set(hoveredLinks.map((l) => l.film_id));
  }, [hoveredLinks]);

  useEffect(() => {
    if (!user?.tutorial_completed || dupVideoIds.size === 0) return;
    if (hasSeenPostTutoHint(user.id, 'first_duplicate')) return;
    markPostTutoHintSeen(user.id, 'first_duplicate');
    setDupHintOpen(true);
  }, [user?.id, user?.tutorial_completed, dupVideoIds.size]);

  const needle = rewind ? '' : query.trim().toLowerCase().replace(/^@/, '');
  const plain = filter === 'all' && !needle;

  const visible = useMemo(() => {
    const list = cards.filter((c) => {
      if (filter === 'dup' && !dupVideoIds.has(c.video_id)) return false;
      if (
        filter === 'lost' &&
        !c.is_lost_media &&
        String(c.short.film_status || '').toUpperCase() !== 'ARCHIVED'
      ) {
        return false;
      }
      if (filter === 'num' && !c.serial_number) return false;
      if (needle) {
        const title = c.short.clean_title.toLowerCase();
        const creator = (c.short.director || c.short.channel_title || '').toLowerCase().replace(/^@/, '');
        if (!title.includes(needle) && !creator.includes(needle)) return false;
      }
      return true;
    });
    const byDate = (a: UserCard, b: UserCard) => new Date(b.pulled_at).getTime() - new Date(a.pulled_at).getTime();
    return list.sort((a, b) => {
      if (sortKey === 'NEWEST') return byDate(a, b);
      if (sortKey === 'A-Z') return a.short.clean_title.localeCompare(b.short.clean_title);
      if (sortKey === 'CHAOS') return chaosRank(a.id, chaosSeed) - chaosRank(b.id, chaosSeed);
      return rarityRank(b.current_rarity) - rarityRank(a.current_rarity) || byDate(a, b);
    });
  }, [cards, dupVideoIds, filter, needle, sortKey, chaosSeed]);

  const bays = useMemo(() => {
    const statMap = new Map<string, { owned: number; total: number }>();
    stats?.by_theme.forEach((t) => statMap.set(normalizeTheme(t.theme), { owned: t.owned_unique, total: t.total_active }));

    const list = Object.values(ARCHETYPE_META)
      .map((arch) => {
        const bayCards = visible.filter((c) => normalizeTheme(c.short.theme) === arch.code);
        const st = statMap.get(arch.code);
        const owned = st?.owned ?? new Set(cards.filter((c) => normalizeTheme(c.short.theme) === arch.code).map((c) => c.video_id)).size;
        const total = st?.total ?? 0;
        return { arch, bayCards, owned, total, missing: Math.max(0, total - owned) };
      })
      .filter((b) => plain || b.bayCards.length > 0);

    // In Tutorial Step 4, surface compartments holding the player's first 10 tapes first
    if (tutorialMode && plain) {
      return [...list].sort((a, b) => Number(b.bayCards.length > 0) - Number(a.bayCards.length > 0));
    }
    return list;
  }, [visible, cards, stats, plain, tutorialMode]);

  const clearHover = () => {
    setHoveredTarget(null);
    setActive3DCardId(null);
  };

  const toggleSearch = () => {
    sound.click(1.0);
    setSearchOpen((o) => !o);
    setQuery('');
  };

  const cycleSort = () => {
    sound.click(chaos ? 0.9 : 1.0);
    if (chaos) {
      setSortTaps(0);
      return;
    }
    const next = sortTaps + 1;
    if (next >= CHAOS_AT) setChaosSeed(Math.floor(Math.random() * 1e9) + 1);
    setSortTaps(next);
  };

  const total = stats?.total_cards ?? cards.length;

  return (
    <div
      className={s.page}
      style={
        tutorialMode
          ? {
              paddingTop: 'calc(92px + env(safe-area-inset-top, 0px))',
              paddingBottom: 'calc(285px + env(safe-area-inset-bottom, 0px))',
            }
          : undefined
      }
    >
      <div className={s.head}>
        {searchOpen ? (
          <label className={s.search}>
            <Search size={15} strokeWidth={2.4} aria-hidden="true" />
            <input
              className={s.searchInput}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="TITLE OR @CREATOR"
              aria-label="Search a title or a creator"
              autoComplete="off"
              spellCheck={false}
              autoFocus
            />
          </label>
        ) : (
          <div className={s.titles}>
            <h1 className={s.title}>MY CADDY</h1>
            {status === 'ready' && <span className={s.count}>{total} TAPES</span>}
          </div>
        )}
        <button
          type="button"
          className={s.iconBtn}
          onClick={toggleSearch}
          aria-label={searchOpen ? 'Close search' : 'Search a title or a creator'}
          aria-expanded={searchOpen}
        >
          <span className={s.iconInner}>
            {searchOpen ? <X size={15} strokeWidth={2.4} aria-hidden="true" /> : <Search size={15} strokeWidth={2.4} aria-hidden="true" />}
          </span>
        </button>
        <button type="button" className={s.sortBtn} onClick={cycleSort} aria-label={`Sort tapes, currently ${sortKey}`}>
          <span className={[s.sortInner, chaos ? s.sortChaos : ''].join(' ')}>
            SORT · {sortKey}
            <ChevronDown size={10} strokeWidth={3} aria-hidden="true" />
          </span>
        </button>
      </div>

      <div role="group" aria-label="Filter" className={s.chips}>
        {CHIPS.map((c) => (
          <button
            key={c.key}
            type="button"
            className={s.chip}
            aria-pressed={filter === c.key}
            onClick={() => {
              sound.click(0.95);
              setFilter(c.key);
            }}
          >
            <span className={s.chipInner}>
              <span aria-hidden="true" className={s.chipDot} style={{ background: c.dot }} />
              {c.label}
            </span>
          </button>
        ))}
      </div>

      {dupHintOpen && (
        <button
          type="button"
          onClick={() => setDupHintOpen(false)}
          style={{
            margin: '8px 16px 0',
            padding: '11px 14px',
            borderRadius: 12,
            border: 0,
            background: 'var(--yellow)',
            color: 'var(--bg)',
            fontFamily: 'var(--font-body)',
            fontSize: 14,
            fontWeight: 700,
            textAlign: 'center',
            cursor: 'pointer',
          }}
        >
          {POST_TUTO_HINT_COPY.first_duplicate}
        </button>
      )}

      {rewind && (
        <p role="status" className={s.rewind}>
          <span>THANK YOU FOR REWINDING</span>
          <span aria-hidden="true" className={s.rewindArrows}>
            ◀◀
          </span>
        </p>
      )}

      {status === 'error' ? (
        <LcdPanel tone="red" className={s.error} role="alert">
          <span>NO SIGNAL</span>
          <Key variant="dark" size="sm" onClick={load}>
            RETRY
          </Key>
        </LcdPanel>
      ) : (
        <>
          {BOX_SETS_ENABLED && !tutorialMode && boxSets.length > 0 && (
            <section id="box-sets" className={s.boxSets} aria-labelledby="caddy-box-sets">
              <SectionLabel id="caddy-box-sets">BOX SETS</SectionLabel>
              <ul className={s.boxList}>
                {boxSets.map((box) => {
                  const segs = Math.max(1, box.counted || 12);
                  return (
                    <li key={box.slug}>
                      <Link
                        to={`/box/${box.slug}`}
                        className={s.boxRow}
                        onClick={() => sound.click(1.0)}
                      >
                        <div className={s.boxTop}>
                          <span className={s.boxName}>{box.name}</span>
                          <span className={s.boxBadges}>
                            {box.pinned && <span className={s.boxPinned}>PINNED</span>}
                            {box.completed_at && <span className={s.boxComplete}>★ COMPLETE</span>}
                          </span>
                        </div>
                        <div className={s.boxBottom}>
                          <span className={s.boxCount}>
                            {String(box.owned).padStart(2, '0')}/{box.counted}
                          </span>
                          <div
                            className={s.boxSegments}
                            style={{ gridTemplateColumns: `repeat(${segs}, minmax(0, 1fr))` }}
                            aria-hidden="true"
                          >
                            {Array.from({ length: segs }, (_, i) => (
                              <span
                                key={i}
                                className={[s.boxSeg, i < box.owned ? s.boxSegOn : ''].join(' ')}
                              />
                            ))}
                          </div>
                          <ChevronRight size={13} strokeWidth={2.6} aria-hidden="true" className={s.boxChev} />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <div className={s.bays}>
          {bays.map(({ arch, bayCards, owned, total: archTotal, missing }) => {
            const countLabel = archTotal ? `${String(owned).padStart(3, '0')}/${archTotal}` : '';
            return (
              <section key={arch.code} className={s.bay} aria-label={`${arch.short} compartment`}>
                <Link
                  to={`/tapes/${arch.code}`}
                  className={s.bayHead}
                  aria-label={`Open the ${arch.short} compartment${countLabel ? `, ${owned} of ${archTotal}` : ''}`}
                  onClick={() => sound.click(1.0)}
                >
                  <span className={s.bayTab}>{arch.short}</span>
                  <span className={s.bayCount}>
                    {countLabel}
                    <ChevronRight size={11} strokeWidth={3} aria-hidden="true" />
                  </span>
                </Link>

                <div
                  className={s.tray}
                  onScroll={() => {
                    if (hoveredTarget?.bayCode === arch.code) clearHover();
                  }}
                >
                  {bayCards.length > 0 && (
                    <CaddySpineRow
                      bayCode={arch.code}
                      cards={bayCards.slice(0, MAX_SPINES_PER_BAY)}
                      active3DCardId={active3DCardId}
                      hoveredBayCode={hoveredTarget?.bayCode ?? null}
                      hoveredIndex={hoveredTarget?.index ?? -1}
                      ownedCountByVideoId={ownedCountByVideoId}
                      linksByCardId={linksByCardId}
                      linkedCardIds={linkedCardIds}
                      onHoverCard={handleHoverCard}
                      onSelectCard={(card) => {
                        sound.click(1.05);
                        clearHover();
                        navigate(`/tape/${card.id}`);
                      }}
                    />
                  )}
                  {plain && status === 'ready' && missing > 0 && (
                    <Link
                      to={`/tapes/${arch.code}`}
                      className={s.missing}
                      aria-label={`${missing} ${arch.short.toLowerCase()} tapes still to find`}
                      onClick={() => sound.click(1.0)}
                    >
                      <span className={s.missingText} aria-hidden="true">
                        +{missing}
                      </span>
                    </Link>
                  )}
                </div>
                <div className={s.lip} aria-hidden="true" />
              </section>
            );
          })}
          {status === 'ready' && bays.length === 0 && <p className={s.empty}>NO TAPE ON THIS SHELF</p>}
        </div>
        </>
      )}

      {/* Fil rouge shared actor/director caption under Caddy on hover */}
      {hoveredTarget && hoveredLinks.length > 0 && (
        <div className="caddy-link-caption" role="status" aria-live="polite">
          <span className="caddy-link-dot" aria-hidden="true" />
          <span>
            {hoveredLinks[0].who} ({hoveredLinks[0].kind}) :{' '}
            <strong>{hoveredTarget.card.short.clean_title.toUpperCase()}</strong> ↔{' '}
            <strong>{(hoveredLinks[0].film_title || '').toUpperCase()}</strong>
          </span>
        </div>
      )}

      {/* Single shared WebGL 3D hover peek across all compartments */}
      <CaddyHoverOverlay3D target={hoveredTarget} reducedMotion={prefs.reduced_motion} onSettledHidden={handleSettledHidden} />
    </div>
  );
}
