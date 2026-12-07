import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity } from '../api/cardMapper';
import type { ShortMeta, TradeItem, UserCard } from '../api/types';
import { GuestLockWall } from '../components/GuestLockWall';
import {
  CassetteFace,
  Key,
  KeyLink,
  LcdChip,
  ScreenHeader,
  SectionLabel,
  SectionRow,
  ShardIcon,
  cardToCassette,
  rarityBg,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { trackEvent } from '../utils/analytics';
import { getLastCopyBoxWarnings } from '../utils/boxSetGuard';
import {
  LOW_TIME_S,
  PickTape,
  SwapArrows,
  cfgNum,
  groupTapes,
  handle,
  plural,
  rarityWord,
  secondsLeft,
  useNow,
  withArticle,
} from './swapShared';
import st from './SwapReceivedPage.module.css';

type TradeStatus = Awaited<ReturnType<typeof api.getTradeStatus>>;

function SendIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function hoursLeftLabel(left: number): string {
  if (left >= 3600) return `${Math.floor(left / 3600)} H LEFT`;
  return `${Math.max(1, Math.ceil(left / 60))} MIN LEFT`;
}

export function SwapReceivedPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { user, config, boosterStatus, refreshAll, showToast } = useApp();
  const isMember = Boolean(user && !user.is_guest);

  const [trade, setTrade] = useState<TradeItem | null>(null);
  const [missing, setMissing] = useState(false);
  const [status, setStatus] = useState<TradeStatus | null>(null);
  const [inventory, setInventory] = useState<UserCard[]>([]);
  const [wishlist, setWishlist] = useState<ShortMeta[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState(false);

  const loadTrade = useCallback(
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

  const loadMine = useCallback(async () => {
    const [stt, inv, wl] = await Promise.allSettled([
      api.getTradeStatus(),
      api.getInventory({ limit: 300 }),
      api.getWishlist(),
    ]);
    if (stt.status === 'fulfilled') setStatus(stt.value);
    if (inv.status === 'fulfilled') setInventory(inv.value);
    if (wl.status === 'fulfilled') setWishlist(wl.value);
  }, []);

  useEffect(() => {
    if (isMember) void loadTrade();
  }, [isMember, loadTrade]);

  useEffect(() => {
    if (isMember) void loadMine();
  }, [isMember, loadMine]);

  const now = useNow(30_000, trade?.status === 'open');

  const eligible = useMemo(() => {
    if (!trade) return [];
    const req = normalizeRarity(trade.required_rarity);
    const free = inventory.filter(
      (c) =>
        !c.locked_by_trade_id &&
        normalizeRarity(c.current_rarity) === req &&
        (!trade.desired_video_id || c.video_id === trade.desired_video_id),
    );
    return groupTapes(free, inventory);
  }, [trade, inventory]);

  if (!user || user.is_guest) {
    const cap = cfgNum(config.social_limits, 'daily_trades_limit');
    return (
      <GuestLockWall
        title="SAUVEGARDE TA VIDÉOTHÈQUE POUR ÉCHANGER"
        description={cap ? `1-for-1 with any player. Up to ${cap} a day.` : '1-for-1 with any player.'}
      />
    );
  }

  if (trade && trade.initiator_user_id === user.id) {
    return <Navigate to={`/swap/${trade.share_code}`} replace />;
  }

  if (!trade) {
    return (
      <div className={st.page}>
        <ScreenHeader title="OFFRE D’ÉCHANGE" backTo="/swap" backLabel="Retour aux échanges" />
        {missing && (
          <div className={st.stateRow}>
            <LcdChip tone="red" dot className={st.stateChip}>
              CODE {code.toUpperCase()} NOT FOUND
            </LcdChip>
          </div>
        )}
      </div>
    );
  }

  const R = rarityWord(trade.required_rarity);
  const RS = plural(R);
  const who = handle(trade.initiator_username);
  const left = secondsLeft(trade.expires_at, now);
  const isMine = trade.recipient_user_id === user.id;
  const expired = trade.status === 'expired' || (trade.status === 'open' && left <= 0);
  const isOpen = trade.status === 'open' && !expired;
  const waiting = trade.status === 'pending_confirm' && isMine;
  const done = trade.status === 'completed' && isMine;
  const taken = (trade.status === 'pending_confirm' || trade.status === 'completed') && !isMine;

  const ownedVideos = new Set(inventory.map((c) => c.video_id));
  // After the swap, their tape sits in this player's inventory (card ids survive).
  const theirs =
    trade.initiator_card || (done ? inventory.find((c) => c.id === trade.initiator_card_id) || null : null);
  const isNewForMe = Boolean(isOpen && theirs && inventory.length > 0 && !ownedVideos.has(theirs.video_id));
  const onWishlist = Boolean(theirs && wishlist.some((w) => w.video_id === theirs.video_id));

  const pickedGroup = isOpen ? eligible.find((g) => g.card.id === selectedId) || null : null;
  const picked = pickedGroup?.card || null;
  const boxWarnings = getLastCopyBoxWarnings(picked, pickedGroup?.copies ?? 1);
  const given =
    picked ||
    (isMine ? trade.recipient_card || inventory.find((c) => c.id === trade.recipient_card_id) || null : null);

  const limit = status?.daily_trades_limit ?? cfgNum(config.social_limits, 'daily_trades_limit');
  const used = status?.daily_trades_used;
  const limitReached = limit != null && used != null && used >= limit;

  const bonusShards = status?.daily_bonus_shards ?? cfgNum(config.economy, 'trade_daily_bonus_shards');
  const bonusFrags = status?.daily_bonus_fragments ?? cfgNum(config.economy, 'trade_daily_bonus_fragments');
  const showBonus = isNewForMe && status?.daily_bonus_available === true && (bonusShards != null || bonusFrags != null);
  const fragsHave = user.booster_fragments ?? boosterStatus?.booster_fragments;
  const fragsPer = boosterStatus?.fragments_per_booster ?? cfgNum(config.economy, 'fragments_per_booster');
  const showFrags = showBonus && bonusFrags != null && fragsHave != null && fragsPer != null && fragsPer <= 10;

  const hasDuplicates = eligible.some((g) => g.copies > 1);
  const lean = Boolean(given) && (isOpen || waiting);

  const emitBoxWarnChoice = (choice: 'confirmed' | 'cancelled') => {
    if (!picked || boxWarnings.length === 0) return;
    for (const bw of boxWarnings) {
      const props = {
        choice,
        context: 'trade',
        slug: bw.slug,
        position: bw.position,
        video_id: picked.video_id,
      };
      trackEvent('box_last_copy_warning', props);
      api.trackBoxEvent('box_last_copy_warning', bw.slug, props);
    }
  };

  const handlePickEligible = (nextId: string) => {
    if (nextId !== selectedId && boxWarnings.length > 0) {
      emitBoxWarnChoice('cancelled');
    }
    setSelectedId(nextId);
  };

  const handlePropose = async () => {
    if (!picked) return;
    emitBoxWarnChoice('confirmed');
    setBusy(true);
    try {
      await api.proposeTrade(trade.share_code, picked.id);
      await Promise.all([refreshAll(), loadTrade(), loadMine()]);
      setSelectedId('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible d’envoyer ta cassette');
    } finally {
      setBusy(false);
    }
  };

  const giveSlotText = eligible.length > 0
    ? `Pick one of your ${RS} below`
    : trade.desired_video_id
      ? 'Ce joueur cherche une cassette que tu n’as pas'
      : `No free ${R}`;

  return (
    <div className={st.page}>
      <ScreenHeader
        title="OFFRE D’ÉCHANGE"
        sub={`${R.toUpperCase()} FOR ${R.toUpperCase()}`}
        backTo="/swap"
        backLabel="Back to swaps"
        right={
          isOpen ? (
            <LcdChip tone={left < LOW_TIME_S ? 'amber' : 'green'}>{hoursLeftLabel(left)}</LcdChip>
          ) : undefined
        }
      />

      {who && trade.initiator_username && (
        <Link to={`/@${trade.initiator_username.replace(/^@/, '')}`} className={st.who}>
          <span aria-hidden="true" className={st.avatar}>
            {trade.initiator_username.replace(/^@/, '').charAt(0).toUpperCase()}
          </span>
          <span className={st.whoText}>
            <strong>{who}</strong>
            {isOpen && <span className={st.whoSub}> te propose un échange</span>}
          </span>
        </Link>
      )}

      <section aria-label="L’échange" className={st.stage}>
        <div className={st.side}>
          <span className={st.sideLabel}>YOU GET</span>
          <div className={[st.tapeBox, lean ? st.leanLeft : ''].join(' ')}>
            {theirs ? (
              <CassetteFace data={cardToCassette(theirs, { isNew: false })} asStatic className={st.tape} />
            ) : (
              <span
                role="img"
                aria-label={`${withArticle(R)} tape`}
                className={st.shell}
                style={{ background: rarityBg(trade.required_rarity) }}
              />
            )}
            {isNewForMe && <span className={st.newTag}>NEW FOR YOU</span>}
          </div>
          {theirs?.is_lost_media && (theirs.copies_left ?? theirs.short.copies_left) != null && (
            <span className={st.sideNote}>{theirs.copies_left ?? theirs.short.copies_left} COPIES LEFT</span>
          )}
          {onWishlist && <span className={st.sideNote}>On your wishlist</span>}
        </div>

        <span aria-hidden="true" className={[st.arrows, given ? st.arrowsOn : ''].join(' ')}>
          <span key={given?.id || 'none'} className={given && isOpen ? st.arrowsTurn : undefined}>
            <SwapArrows size={26} />
          </span>
        </span>

        <div className={st.side}>
          <span className={st.sideLabel}>YOU GIVE</span>
          <div className={[st.tapeBox, lean ? st.leanRight : ''].join(' ')}>
            {given ? (
              <CassetteFace data={cardToCassette(given)} asStatic className={st.tape} />
            ) : (
              <span className={st.slot}>
                <span aria-hidden="true" className={st.slotQ}>
                  ?
                </span>
                {isOpen && <span className={st.slotText}>{giveSlotText}</span>}
              </span>
            )}
          </div>
          {given?.is_lost_media && (given.copies_left ?? given.short.copies_left) != null && (
            <span className={st.sideNote}>{given.copies_left ?? given.short.copies_left} COPIES LEFT</span>
          )}
        </div>
      </section>

      {isOpen && eligible.length > 0 && (
        <section aria-labelledby="swap-recu-pick" className={st.pickSection}>
          <SectionRow>
            <SectionLabel id="swap-recu-pick">YOUR {RS.toUpperCase()}</SectionLabel>
            {hasDuplicates && <span className={st.lcdNote}>DUPLICATES FIRST</span>}
          </SectionRow>
          <div role="radiogroup" aria-labelledby="swap-recu-pick" className={st.grid}>
            {eligible.map((g) => (
              <PickTape
                key={g.key}
                card={g.card}
                copies={g.copies}
                compact
                asRadio
                selected={g.card.id === selectedId}
                onPick={() => handlePickEligible(g.card.id)}
              />
            ))}
          </div>
        </section>
      )}

      {isOpen && showBonus && (
        <div className={st.bonus}>
          <span className={st.bonusMain}>
            <span className={st.bonusHead}>NOUVELLE CASSETTE · BONUS D’ÉCHANGE DU JOUR</span>
            <span className={st.bonusAmount}>
              {bonusShards != null && (
                <span className={st.bonusPart}>
                  <ShardIcon size={11} />+{bonusShards}
                </span>
              )}
              {bonusShards != null && bonusFrags != null && <span aria-hidden="true">·</span>}
              {bonusFrags != null && (
                <span className={st.bonusPart}>
                  +{bonusFrags} FRAGMENT{bonusFrags > 1 ? 'S' : ''}
                </span>
              )}
            </span>
          </span>
          {showFrags && fragsHave != null && fragsPer != null && bonusFrags != null && (
            <span className={st.frags}>
              <span className={st.fragsLabel}>
                FRAGMENTS {fragsHave}→{Math.min(fragsHave + bonusFrags, fragsPer)}/{fragsPer}
              </span>
              <span
                role="img"
                aria-label={`Booster fragments: ${fragsHave} of ${fragsPer}, this swap adds ${bonusFrags}`}
                className={st.fragBar}
              >
                {Array.from({ length: fragsPer }, (_, i) => (
                  <span
                    key={i}
                    className={[
                      st.frag,
                      i < fragsHave ? st.fragOn : i < fragsHave + bonusFrags ? st.fragNew : '',
                    ].join(' ')}
                  />
                ))}
              </span>
            </span>
          )}
        </div>
      )}

      {isOpen && boxWarnings.length > 0 && (
        <div role="note" className={st.boxWarn}>
          <TriangleAlert size={16} strokeWidth={2.2} className={st.boxWarnIcon} aria-hidden="true" />
          <div className={st.boxWarnLines}>
            {boxWarnings.map((bw) => (
              <span key={`${bw.slug}-${bw.position}`}>{bw.line}</span>
            ))}
          </div>
        </div>
      )}

      {isOpen && <p className={st.note}>{who ? `${who} confirms last.` : 'They confirm last.'}</p>}

      {!isOpen && (
        <div className={st.stateRow}>
          {waiting && (
            <LcdChip tone="green" dot blink className={st.stateChip}>
              WAITING FOR {who ? who.toUpperCase() : 'CONFIRMATION'}
            </LcdChip>
          )}
          {done && (
            <LcdChip tone="green" className={st.stateChip}>
              SWAP DONE
            </LcdChip>
          )}
          {taken && (
            <LcdChip tone="red" className={st.stateChip}>
              ALREADY TAKEN
            </LcdChip>
          )}
          {!waiting && !done && !taken && (
            <LcdChip tone="red" className={st.stateChip}>
              {expired ? 'OFFER EXPIRED' : 'OFFER CANCELLED'}
            </LcdChip>
          )}
        </div>
      )}

      <div className={st.footer}>
        {isOpen && limitReached && (
          <LcdChip tone="amber" className={st.limitChip}>
            SWAPS TODAY {used}/{limit}
          </LcdChip>
        )}
        {isOpen && (
          <div className={st.keys}>
            <Key
              variant="dark"
              size="lg"
              className={st.decline}
              onClick={() => {
                emitBoxWarnChoice('cancelled');
                navigate('/swap');
              }}
            >
              DECLINE
            </Key>
            <Key
              variant="alu"
              size="lg"
              className={st.send}
              icon={<SendIcon />}
              disabled={!picked || busy || limitReached}
              aria-busy={busy}
              onClick={() => void handlePropose()}
            >
              SEND MY TAPE
            </Key>
          </div>
        )}
        {done && (
          <KeyLink to={`/tape/${trade.initiator_card_id}`} variant="alu" size="lg" block>
            SEE MY NEW TAPE
          </KeyLink>
        )}
      </div>
    </div>
  );
}
