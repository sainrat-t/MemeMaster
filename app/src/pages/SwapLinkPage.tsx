import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import { resolveMmDvNumber } from '../api/cardMapper';
import type { ShortMeta, TradeItem, UserCard } from '../api/types';
import {
  CassetteFace,
  Key,
  KeyLink,
  LcdChip,
  LockIcon,
  ScreenHeader,
  ShardIcon,
  TextButton,
  cardToCassette,
  rarityBg,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { trackEvent } from '../utils/analytics';
import { SwapArrows, cfgNum, formatHms, handle, rarityWord, secondsLeft, useNow, useReducedMotion } from './swapShared';
import st from './SwapLinkPage.module.css';

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';

function ShareIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
    </svg>
  );
}

/** Tapping the code scrambles it for a moment before it settles (easter egg). */
function useScramble(code: string, reduced: boolean) {
  const [shown, setShown] = useState(code);
  const timer = useRef<number | null>(null);
  useEffect(() => {
    setShown(code);
  }, [code]);
  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
    },
    [],
  );
  const scramble = useCallback(() => {
    if (reduced) return;
    if (timer.current) window.clearInterval(timer.current);
    let n = 8;
    const tick = () => {
      n -= 1;
      if (n <= 0) {
        if (timer.current) window.clearInterval(timer.current);
        timer.current = null;
        setShown(code);
        return;
      }
      setShown(
        code
          .split('')
          .map((c) => (c === '-' ? '-' : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
          .join(''),
      );
    };
    tick();
    timer.current = window.setInterval(tick, 70);
  }, [code, reduced]);
  return { shown, scramble };
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function SwapLinkPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { user, config, boosterStatus, refreshAll, showToast } = useApp();
  const reduced = useReducedMotion();

  const [trade, setTrade] = useState<TradeItem | null>(null);
  const [missing, setMissing] = useState(false);
  const [myCards, setMyCards] = useState<UserCard[]>([]);
  const [wishlist, setWishlist] = useState<ShortMeta[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(
    () =>
      api
        .getTradeByCode(code)
        .then((t) => {
          setTrade(t);
          setMissing(false);
        })
        .catch(() => setMissing(true)),
    [code],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!user || user.is_guest) return;
    api.getInventory({ limit: 300 }).then(setMyCards).catch(() => {});
    api.getWishlist().then(setWishlist).catch(() => {});
  }, [user]);

  const live = trade?.status === 'open' || trade?.status === 'pending_confirm';
  const now = useNow(1000, live);
  const { shown, scramble } = useScramble(trade?.share_code || code.toUpperCase(), reduced);

  useEffect(() => {
    if (!copied) return undefined;
    const id = window.setTimeout(() => setCopied(false), 2400);
    return () => window.clearTimeout(id);
  }, [copied]);

  // The page belongs to the offer's creator; anyone else gets the answering screen.
  if (trade && user && trade.initiator_user_id !== user.id) {
    return <Navigate to={`/t/${trade.share_code}`} replace />;
  }

  if (!trade) {
    return (
      <div className={st.page}>
        <ScreenHeader title="SWAP OFFER" backTo="/swap" backLabel="Back to swaps" />
        {missing && (
          <div className={st.body}>
            <LcdChip tone="red" dot className={st.missing}>
              CODE {code.toUpperCase()} NOT FOUND
            </LcdChip>
          </div>
        )}
      </div>
    );
  }

  const shareUrl = `${window.location.origin}/t/${trade.share_code}`;
  const shareHost = `${window.location.host}/t/${trade.share_code}`;
  const left = secondsLeft(trade.expires_at, now);
  const expired = trade.status === 'expired' || (trade.status === 'open' && left <= 0);
  const isOpen = trade.status === 'open' && !expired;
  const isPending = trade.status === 'pending_confirm';
  const isDone = trade.status === 'completed';
  const R = rarityWord(trade.required_rarity);

  const locked = isOpen || isPending;
  const myCard = trade.initiator_card || myCards.find((c) => c.id === trade.initiator_card_id) || null;
  // Once done, the taker's tape is in this player's inventory (card ids survive the swap).
  const theirCard =
    trade.recipient_card || (isDone ? myCards.find((c) => c.id === trade.recipient_card_id) || null : null);
  const taker = handle(trade.recipient_username);
  const wanted = trade.desired_video_id ? wishlist.find((w) => w.video_id === trade.desired_video_id) : undefined;
  const featureCost = cfgNum(config.economy, 'trade_feature_cost_shards');
  const balance = boosterStatus?.shards_balance ?? user?.shards_balance ?? 0;

  const title = isOpen
    ? 'YOUR OFFER IS LIVE'
    : isPending
      ? 'CONFIRM THE SWAP'
      : isDone
        ? 'SWAP DONE'
        : expired
          ? 'OFFER EXPIRED'
          : 'OFFER CANCELLED';

  const run = async (fn: () => Promise<unknown>, onError: string) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      showToast(err instanceof Error ? err.message : onError);
    } finally {
      setBusy(false);
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ url: shareUrl }).catch(() => {});
      return;
    }
    void copyText(shareUrl).then((ok) => showToast(ok ? 'Link copied' : shareUrl));
  };

  const handleCopy = () => {
    void copyText(trade.share_code).then((ok) => {
      if (ok) setCopied(true);
      else showToast(trade.share_code);
    });
  };

  const handleAccept = () =>
    run(async () => {
      await api.acceptTrade(trade.share_code);
      if (myCard?.is_lost_media || theirCard?.is_lost_media) {
        const lm = theirCard?.is_lost_media ? theirCard : myCard!;
        trackEvent('lost_media_traded', {
          video_id: lm.video_id,
          rarity: lm.current_rarity,
          copies_left: lm.copies_left ?? lm.short.copies_left ?? null,
          mode: '1v1',
        });
      }
      await Promise.all([refreshAll(), load()]);
    }, 'Could not confirm');

  const handleCancel = () =>
    run(async () => {
      await api.cancelTrade(trade.share_code);
      await refreshAll();
      showToast('Offer cancelled. Tape unlocked.');
      navigate('/swap', { replace: true });
    }, 'Could not cancel');

  const handleFeature = () =>
    run(async () => {
      setTrade(await api.featureTrade(trade.share_code));
      await refreshAll();
    }, 'Could not feature the offer');


  return (
    <div className={st.page}>
      <ScreenHeader title={title} backTo="/swap" backLabel="Back to swaps" />

      <section aria-label="The swap" className={st.stage}>
        <div className={st.mine}>
          {myCard && !isDone ? (
            <Link
              to={`/tape/${myCard.id}`}
              className={st.tapeLink}
              aria-label={`Your ${locked ? 'locked ' : ''}tape: ${myCard.is_lost_media ? 'Erased tape' : myCard.short.clean_title}, ${R}`}
            >
              <span aria-hidden="true">
                <CassetteFace data={cardToCassette(myCard)} asStatic className={st.bigTape} />
              </span>
              {locked && (
                <span aria-hidden="true" className={st.lockedStamp}>
                  <LockIcon size={11} />
                  LOCKED
                </span>
              )}
              {myCard.is_lost_media && (myCard.copies_left ?? myCard.short.copies_left) != null && (
                <LcdChip tone="amber" style={{ marginTop: 6 }}>
                  {myCard.copies_left ?? myCard.short.copies_left} COPIES LEFT
                </LcdChip>
              )}
            </Link>
          ) : myCard ? (
            <span className={st.tapeLink}>
              <CassetteFace data={cardToCassette(myCard)} asStatic className={st.bigTape} />
              {myCard.is_lost_media && (myCard.copies_left ?? myCard.short.copies_left) != null && (
                <LcdChip tone="amber" style={{ marginTop: 6 }}>
                  {myCard.copies_left ?? myCard.short.copies_left} COPIES LEFT
                </LcdChip>
              )}
            </span>
          ) : (
            <span
              role="img"
              aria-label={isDone ? `${R} tape given` : `Your ${R} tape`}
              className={st.shell}
              style={{ background: rarityBg(trade.required_rarity) }}
            />
          )}
        </div>

        <SwapArrows size={26} className={st.arrows} />

        {theirCard ? (
          isDone ? (
            <Link
              to={`/tape/${theirCard.id}`}
              className={st.theirs}
              aria-label={`Your new tape: ${theirCard.is_lost_media ? 'Erased tape' : theirCard.short.clean_title}, ${R}`}
            >
              <span aria-hidden="true">
                <CassetteFace data={cardToCassette(theirCard)} asStatic className={st.sideTape} />
              </span>
              {theirCard.is_lost_media && (theirCard.copies_left ?? theirCard.short.copies_left) != null && (
                <LcdChip tone="amber" style={{ marginTop: 6 }}>
                  {theirCard.copies_left ?? theirCard.short.copies_left} COPIES LEFT
                </LcdChip>
              )}
            </Link>
          ) : (
            <span className={st.theirs}>
              <CassetteFace data={cardToCassette(theirCard, { isNew: false })} asStatic className={st.sideTape} />
              {theirCard.is_lost_media && (theirCard.copies_left ?? theirCard.short.copies_left) != null && (
                <LcdChip tone="amber" style={{ marginTop: 6 }}>
                  {theirCard.copies_left ?? theirCard.short.copies_left} COPIES LEFT
                </LcdChip>
              )}
            </span>
          )
        ) : isPending || isDone ? (
          <span
            role="img"
            aria-label={taker ? `${taker}'s ${R}` : `Their ${R}`}
            className={[st.theirs, st.shellSide].join(' ')}
            style={{ background: rarityBg(trade.required_rarity) }}
          >
            {taker && <span className={st.shellWho}>{taker}</span>}
          </span>
        ) : (
          <span className={[st.theirs, st.slot, isOpen ? st.slotLive : ''].join(' ')}>
            <span aria-hidden="true" className={st.slotQ}>
              ?
            </span>
            <span className={st.slotLabel}>
              {wanted
                ? wanted.status === 'lost_media'
                  ? `ERASED · #${resolveMmDvNumber(wanted.mm_dv_number, wanted.video_id)}`
                  : wanted.clean_title
                : `ANY ${R.toUpperCase()}`}
            </span>
          </span>
        )}
      </section>

      {(isOpen || isPending) && (
        <div className={st.lcd}>
          <div className={st.lcdTop}>
            <span>
              {isPending && taker ? `${taker.toUpperCase()} ANSWERED` : 'SWAP CODE'}
              {isOpen && trade.is_featured && <span className={st.featured}> · FEATURED</span>}
            </span>
            {left > 0 && (
              <span>
                EXPIRES IN{' '}
                <span style={{ color: left < 3600 ? 'var(--amber)' : 'var(--lcd-green)' }}>{formatHms(left)}</span>
              </span>
            )}
          </div>
          <button
            type="button"
            className={st.code}
            aria-label={`Swap code ${trade.share_code}`}
            onClick={scramble}
          >
            {shown}
          </button>
          <span className={st.url}>{shareHost}</span>
        </div>
      )}

      {isOpen && !trade.is_featured && featureCost != null && (
        <div className={st.featureRow}>
          <Key
            variant="dark"
            size="sm"
            className={st.featureKey}
            disabled={busy || balance < featureCost}
            onClick={() => void handleFeature()}
          >
            FEATURE
            <ShardIcon size={10} />
            {featureCost}
            <span className={st.srOnly}> Spools</span>
          </Key>
        </div>
      )}

      <div className={st.footer}>
        {isOpen && (
          <>
            <Key variant="alu" size="lg" block icon={<ShareIcon />} onClick={handleShare}>
              SHARE THE LINK
            </Key>
            <Key variant="navy" block icon={<CopyIcon />} className={st.copyKey} onClick={handleCopy}>
              <span role="status">{copied ? `COPIED · ${trade.share_code}` : 'COPY THE CODE'}</span>
            </Key>
          </>
        )}
        {isPending && (
          <Key
            variant="alu"
            size="lg"
            block
            icon={<SwapArrows />}
            disabled={busy}
            aria-busy={busy}
            onClick={() => void handleAccept()}
          >
            CONFIRM THE SWAP
          </Key>
        )}
        {(isOpen || isPending) && (
          <TextButton className={st.cancel} disabled={busy} onClick={() => void handleCancel()}>
            Cancel the offer
          </TextButton>
        )}
        {isDone && (
          <KeyLink
            to={trade.recipient_card_id ? `/tape/${trade.recipient_card_id}` : '/tapes'}
            variant="alu"
            size="lg"
            block
          >
            SEE MY NEW TAPE
          </KeyLink>
        )}
        {!isOpen && !isPending && !isDone && (
          <KeyLink to="/swap/new" variant="alu" size="lg" block icon={<SwapArrows />}>
            NEW OFFER
          </KeyLink>
        )}
      </div>
    </div>
  );
}
