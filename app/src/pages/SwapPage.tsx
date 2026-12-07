import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity, resolveMmDvNumber } from '../api/cardMapper';
import type { ShortMeta, TradeItem, UserCard } from '../api/types';
import { GuestLockWall } from '../components/GuestLockWall';
import { Key, KeyLink, LcdChip, LcdPanel, SegTabs, Sheet, ShardIcon, rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { trackEvent } from '../utils/analytics';
import {
  LOW_TIME_S,
  MiniShell,
  MiniUnknown,
  PickTape,
  SwapArrows,
  cfgNum,
  formatHms,
  groupTapes,
  handle,
  isLive,
  rarityWord,
  secondsLeft,
  useNow,
  withArticle,
} from './swapShared';
import st from './SwapPage.module.css';

type Tab = 'received' | 'sent' | 'wishlist';
type TradeStatus = Awaited<ReturnType<typeof api.getTradeStatus>>;

export function SwapPage() {
  const navigate = useNavigate();
  const { user, config, refreshAll, showToast } = useApp();
  const isMember = Boolean(user && !user.is_guest);

  const [tab, setTab] = useState<Tab>('received');
  const tabTouched = useRef(false);
  const [trades, setTrades] = useState<TradeItem[] | null>(null);
  const [status, setStatus] = useState<TradeStatus | null>(null);
  const [wishlist, setWishlist] = useState<ShortMeta[]>([]);
  const [inventory, setInventory] = useState<UserCard[]>([]);
  const [loadError, setLoadError] = useState(false);

  const [joinCode, setJoinCode] = useState('');

  const [mysteryOpen, setMysteryOpen] = useState(false);
  const [mysteryPick, setMysteryPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mysteryTitleId = useId();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ShortMeta[]>([]);

  const load = useCallback(async () => {
    const [tr, stt, wl, inv] = await Promise.allSettled([
      api.getTrades(),
      api.getTradeStatus(),
      api.getWishlist(),
      api.getInventory({ limit: 300 }),
    ]);
    if (tr.status === 'fulfilled') {
      setTrades(tr.value);
      setLoadError(false);
    } else {
      setLoadError(true);
    }
    if (stt.status === 'fulfilled') setStatus(stt.value);
    if (wl.status === 'fulfilled') setWishlist(wl.value);
    if (inv.status === 'fulfilled') setInventory(inv.value);
  }, []);

  useEffect(() => {
    if (isMember) void load();
  }, [isMember, load]);

  const hasLive = Boolean(trades && trades.some((t) => t.status === 'open' || t.status === 'pending_confirm'));
  const now = useNow(1000, hasLive);

  const live = useMemo(() => (trades || []).filter((t) => isLive(t, now)), [trades, now]);
  const received = useMemo(() => live.filter((t) => t.initiator_user_id !== user?.id), [live, user?.id]);
  const sent = useMemo(() => live.filter((t) => t.initiator_user_id === user?.id), [live, user?.id]);

  // Land on the list that has something in it, once.
  useEffect(() => {
    if (!trades || tabTouched.current) return;
    tabTouched.current = true;
    if (received.length === 0 && sent.length > 0) setTab('sent');
  }, [trades, received.length, sent.length]);

  const ownedVideos = useMemo(() => new Set(inventory.map((c) => c.video_id)), [inventory]);
  const cardById = useMemo(() => new Map(inventory.map((c) => [c.id, c])), [inventory]);
  const freeGroups = useMemo(
    () => groupTapes(inventory.filter((c) => !c.locked_by_trade_id), inventory),
    [inventory],
  );

  // Wishlist search (debounced).
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return undefined;
    }
    let alive = true;
    const id = window.setTimeout(() => {
      api
        .searchCatalog(q)
        .then((res) => alive && setResults(res.slice(0, 8)))
        .catch(() => alive && setResults([]));
    }, 250);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [query]);

  if (!user || user.is_guest) {
    const cap = cfgNum(config.social_limits, 'daily_trades_limit');
    return (
      <GuestLockWall
        title="SAUVEGARDE TA VIDÉOTHÈQUE POUR ÉCHANGER"
        description={cap ? `1-for-1 with any player. Up to ${cap} a day.` : '1-for-1 with any player.'}
      />
    );
  }

  const limit = status?.daily_trades_limit ?? cfgNum(config.social_limits, 'daily_trades_limit');
  const used = status?.daily_trades_used;
  const limitReached = limit != null && used != null && used >= limit;
  const bonusShards = status?.daily_bonus_shards ?? cfgNum(config.economy, 'trade_daily_bonus_shards');
  const bonusFrags = status?.daily_bonus_fragments ?? cfgNum(config.economy, 'trade_daily_bonus_fragments');
  const bonusReady = status?.daily_bonus_available;
  const hasBonus = bonusShards != null || bonusFrags != null;

  const wishTitle = (videoId: string | null) => {
    const found = wishlist.find((w) => w.video_id === videoId);
    if (!found) return undefined;
    if (found.status === 'lost_media') return `ERASED · MM-DV #${resolveMmDvNumber(found.mm_dv_number, found.video_id)}`;
    return found.clean_title;
  };

  const pickTab = (t: Tab) => {
    tabTouched.current = true;
    setTab(t);
  };

  const openCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code) navigate(`/t/${code}`);
  };

  const closeMystery = () => {
    setMysteryOpen(false);
    setMysteryPick(null);
  };

  const handleMystery = async () => {
    if (!mysteryPick) return;
    const givenCard = cardById.get(mysteryPick);
    setBusy(true);
    try {
      const res = await api.startMysteryTrade(mysteryPick);
      closeMystery();
      await Promise.all([refreshAll(), load()]);
      if (res.status === 'matched' && res.received_card) {
        if (givenCard?.is_lost_media || res.received_card.is_lost_media) {
          const lm = res.received_card.is_lost_media ? res.received_card : givenCard!;
          trackEvent('lost_media_traded', {
            video_id: lm.video_id,
            rarity: lm.current_rarity,
            copies_left: lm.copies_left ?? lm.short.copies_left ?? null,
            mode: 'mystery',
          });
        }
        navigate(`/tape/${res.received_card.id}`);
      } else {
        showToast('Queued. Locked until matched.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Échec de l’échange à l’aveugle');
    } finally {
      setBusy(false);
    }
  };

  const addWish = async (videoId: string) => {
    try {
      setWishlist(await api.addToWishlist(videoId));
      setQuery('');
      setResults([]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add');
    }
  };

  const removeWish = async (videoId: string) => {
    const before = wishlist;
    setWishlist((prev) => prev.filter((w) => w.video_id !== videoId));
    try {
      await api.removeFromWishlist(videoId);
    } catch (err) {
      setWishlist(before);
      showToast(err instanceof Error ? err.message : 'Could not remove');
    }
  };

  const timer = (t: TradeItem) => {
    const left = secondsLeft(t.expires_at, now);
    if (left <= 0) return null;
    return (
      <span className={st.rowTimer} style={{ color: left < LOW_TIME_S ? 'var(--amber)' : 'var(--lcd-green)' }}>
        {formatHms(left)} LEFT
      </span>
    );
  };

  const renderReceived = (t: TradeItem) => {
    const R = rarityWord(t.required_rarity);
    const who = handle(t.initiator_username);
    const theirs = t.initiator_card || null;
    const mine = t.recipient_card || (t.recipient_card_id ? cardById.get(t.recipient_card_id) : undefined);
    const isNew = Boolean(bonusReady && theirs && !ownedVideos.has(theirs.video_id));
    const what =
      t.status === 'pending_confirm'
        ? who
          ? `Waiting for ${who}`
          : 'Waiting for confirmation'
        : `Offers ${withArticle(R)}, wants ${t.desired_video_id ? `a specific ${R}` : `any ${R}`}`;
    return (
      <li key={t.id}>
        <Link to={`/t/${t.share_code}`} className={st.row}>
          <MiniShell
            rarity={theirs?.current_rarity ?? t.required_rarity}
            holo={theirs?.holo_variant}
            lostMedia={theirs?.is_lost_media}
          />
          <SwapArrows className={st.rowArrows} />
          {mine ? (
            <MiniShell rarity={mine.current_rarity} holo={mine.holo_variant} lostMedia={mine.is_lost_media} />
          ) : (
            <MiniUnknown />
          )}
          <span className={st.rowText}>
            <span className={st.rowHead}>
              <span className={st.rowWho}>{who ?? `Code ${t.share_code}`}</span>
              {isNew && <span className={st.newTag}>NEW FOR YOU</span>}
            </span>
            <span className={st.rowWhat}>{what}</span>
            {timer(t)}
          </span>
          <ChevronRight aria-hidden="true" size={16} strokeWidth={2.6} className={st.chev} />
        </Link>
      </li>
    );
  };

  const renderSent = (t: TradeItem) => {
    const card = t.initiator_card || cardById.get(t.initiator_card_id);
    const R = rarityWord(t.required_rarity);
    const want = t.desired_video_id ? (wishTitle(t.desired_video_id) ?? `a specific ${R}`) : `any ${R}`;
    const pending = t.status === 'pending_confirm';
    return (
      <li key={t.id}>
        <Link to={`/swap/${t.share_code}`} className={[st.row, pending ? st.rowTurn : ''].join(' ')}>
          <MiniShell rarity={card?.current_rarity ?? t.required_rarity} holo={card?.holo_variant} locked />
          <span className={st.rowText}>
            <span className={st.rowHead}>
              <span className={st.rowWho}>
                Your {R}, for {want}
              </span>
              {t.is_featured && <span className={st.featTag}>FEATURED</span>}
            </span>
            <span className={st.rowWhat}>
              Code {t.share_code} · {pending ? 'confirmer l’échange' : 'en attente d’un joueur'}
            </span>
            {timer(t)}
          </span>
          <ChevronRight aria-hidden="true" size={16} strokeWidth={2.6} className={st.chev} />
        </Link>
      </li>
    );
  };

  const wishIds = new Set(wishlist.map((w) => w.video_id));
  const freshResults = results.filter((r) => !wishIds.has(r.video_id));
  const ledCount = limit != null && limit <= 10 ? limit : 0;

  return (
    <div className={st.page}>
      <h1 className={st.title}>ÉCHANGES</h1>

      {(limit != null || hasBonus) && (
        <div className={st.stats}>
          {limit != null && (
            <LcdPanel className={st.stat}>
              <span className={st.statLabel}>SWAPS TODAY</span>
              <span className={st.statBig} style={limitReached ? { color: 'var(--amber)' } : undefined}>
                {used ?? '--'}/{limit}
              </span>
              {ledCount > 0 && (
                <span
                  role="img"
                  aria-label={used != null ? `${used} of ${limit} swaps used today` : `${limit} swaps a day`}
                  className={st.leds}
                >
                  {Array.from({ length: ledCount }, (_, i) => (
                    <span key={i} className={[st.led, used != null && i < used ? st.ledOn : ''].join(' ')} />
                  ))}
                </span>
              )}
            </LcdPanel>
          )}
          {hasBonus && (
            <LcdPanel className={[st.stat, bonusReady ? st.statReady : ''].join(' ')}>
              <span className={st.statLabel}>
                <span>DAILY BONUS</span>
                {bonusReady === true && <span className={st.ready}>READY</span>}
                {bonusReady === false && <span>CLAIMED</span>}
              </span>
              <span className={[st.bonus, bonusReady === false ? st.bonusDone : ''].join(' ')}>
                {bonusShards != null && (
                  <span className={st.bonusPart}>
                    <ShardIcon size={11} />+{bonusShards}
                  </span>
                )}
                {bonusShards != null && bonusFrags != null && <span aria-hidden="true">·</span>}
                {bonusFrags != null && <span className={st.bonusPart}>+{bonusFrags} FRAG</span>}
              </span>
              {bonusReady !== false && <span className={st.statLabel}>IF IT&apos;S NEW TO YOU</span>}
            </LcdPanel>
          )}
        </div>
      )}

      <div className={st.actions}>
        {limitReached ? (
          <Key variant="alu" size="lg" className={st.newKey} icon={<SwapArrows />} disabled>
            NEW OFFER
          </Key>
        ) : (
          <KeyLink to="/swap/new" variant="alu" size="lg" className={st.newKey} icon={<SwapArrows />}>
            NEW OFFER
          </KeyLink>
        )}
        <Key
          variant="navy"
          size="lg"
          className={st.mysteryKey}
          aria-label="Échange à l’aveugle : échanger une cassette contre une cassette aléatoire de même rareté"
          onClick={() => setMysteryOpen(true)}
        >
          <span aria-hidden="true" className={st.qBox}>
            <span className={st.qGlyph}>?</span>
          </span>
          MYSTERY
        </Key>
      </div>

      <SegTabs<Tab>
        label="Listes d’échanges"
        className={st.tabs}
        value={tab}
        onChange={pickTab}
        options={[
          { value: 'received', label: 'RECEIVED', count: received.length },
          { value: 'sent', label: 'SENT', count: sent.length },
          { value: 'wishlist', label: 'WISHLIST', count: wishlist.length },
        ]}
      />

      <div
        role="tabpanel"
        aria-label={tab === 'received' ? 'Offers received' : tab === 'sent' ? 'Offers sent' : 'Your wishlist'}
        className={st.panel}
      >
        {loadError && tab !== 'wishlist' && (
          <div className={st.errorRow}>
            <LcdChip tone="red" dot>
              NO SIGNAL
            </LcdChip>
            <Key variant="dark" size="sm" className={st.smallKey} onClick={() => void load()}>
              RETRY
            </Key>
          </div>
        )}

        {tab === 'received' && (
          <>
            <form className={st.codeForm} onSubmit={openCode}>
              <input
                className={st.codeInput}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="ENTER A CODE"
                aria-label="Code d’échange"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={16}
              />
              <Key type="submit" variant="dark" disabled={!joinCode.trim()}>
                OPEN
              </Key>
            </form>
            {received.length > 0 && <ul className={st.list}>{received.map(renderReceived)}</ul>}
          </>
        )}

        {tab === 'sent' && sent.length > 0 && <ul className={st.list}>{sent.map(renderSent)}</ul>}

        {tab === 'wishlist' && (
          <>
            <input
              type="search"
              className={st.search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a Short"
              aria-label="Search a Short to add to your wishlist"
              autoComplete="off"
            />
            {freshResults.length > 0 && (
              <ul className={st.results} aria-label="Search results">
                {freshResults.map((r) => (
                  <li key={r.video_id} className={st.result}>
                    <span className={st.resultText}>
                      <span className={st.resultTitle}>{r.clean_title}</span>
                      <span className={st.resultMeta}>
                        {r.channel_title} · {rarityName(normalizeRarity(r.current_rarity)).toUpperCase()}
                      </span>
                    </span>
                    <Key
                      variant="dark"
                      size="sm"
                      className={st.smallKey}
                      aria-label={`Add ${r.clean_title} to your wishlist`}
                      onClick={() => void addWish(r.video_id)}
                    >
                      ADD
                    </Key>
                  </li>
                ))}
              </ul>
            )}
            {wishlist.length > 0 && (
              <ul className={st.wishGrid}>
                {wishlist.map((w) => {
                  const isLost = w.status === 'lost_media' || Boolean(w.trade_only);
                  const mmDv = `MM-DV #${resolveMmDvNumber(w.mm_dv_number, w.video_id)}`;
                  return (
                    <li key={w.video_id} className={st.wishTile}>
                      <span
                        className={st.wishTitle}
                        style={isLost ? { color: '#e5484d', fontFamily: 'var(--font-display)', fontSize: 10, letterSpacing: '0.12em' } : undefined}
                      >
                        {isLost ? `ERASED · ${mmDv}` : w.clean_title}
                      </span>
                      <span className={st.wishRar}>
                        {rarityName(normalizeRarity(w.current_rarity)).toUpperCase()}
                        {isLost && w.copies_left != null ? ` · ${w.copies_left} COPIES LEFT` : ''}
                      </span>
                      {isLost && (
                        <span
                          style={{
                            alignSelf: 'flex-start',
                            padding: '2px 6px',
                            borderRadius: 4,
                            background: 'rgba(255, 212, 59, 0.14)',
                            border: '1px solid rgba(255, 212, 59, 0.55)',
                            color: 'var(--yellow)',
                            fontFamily: 'var(--font-display)',
                            fontSize: 7.5,
                            letterSpacing: '0.1em',
                          }}
                        >
                          TRADE ONLY
                        </span>
                      )}
                      <button
                        type="button"
                        className={st.wishRemove}
                        aria-label={`Remove ${isLost ? `erased tape ${mmDv}` : w.clean_title} from your wishlist`}
                        onClick={() => void removeWish(w.video_id)}
                      >
                        <span className={st.wishRemoveInner}>
                          <X size={12} strokeWidth={2.6} aria-hidden="true" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>

      <Sheet open={mysteryOpen} onClose={closeMystery} labelledBy={mysteryTitleId}>
        <h2 id={mysteryTitleId} className={st.sheetTitle}>
          MYSTERY SWAP
        </h2>
        <p className={st.sheetNote}>Même rareté, cassette aléatoire. La tienne reste bloquée jusqu’à la correspondance.</p>
        {freeGroups.length === 0 ? (
          <LcdChip tone="dim" className={st.sheetEmpty}>
            0 FREE TAPES
          </LcdChip>
        ) : (
          <div role="radiogroup" aria-label="Tes cassettes disponibles" className={st.sheetGrid}>
            {freeGroups.map((g) => (
              <PickTape
                key={g.key}
                card={g.card}
                copies={g.copies}
                asRadio
                spinWhenSelected
                selected={mysteryPick === g.card.id}
                onPick={() => setMysteryPick(g.card.id)}
              />
            ))}
          </div>
        )}
        <div className={st.sheetKeys}>
          <Key variant="dark" size="lg" className={st.sheetCancel} onClick={closeMystery}>
            CANCEL
          </Key>
          <Key
            variant="alu"
            size="lg"
            className={st.sheetGo}
            disabled={!mysteryPick || busy}
            aria-busy={busy}
            onClick={() => void handleMystery()}
          >
            {busy ? 'RECHERCHE…' : 'ÉCHANGE À L’AVEUGLE'}
          </Key>
        </div>
      </Sheet>
    </div>
  );
}
