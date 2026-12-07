import React, { useEffect, useMemo, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity, resolveMmDvNumber } from '../api/cardMapper';
import type { ShortMeta, UserCard } from '../api/types';
import { GuestLockWall } from '../components/GuestLockWall';
import { Key, LcdChip, Panel, ScreenHeader, SectionLabel, SectionRow, ShardIcon, Toggle } from '../components/ui';
import { useApp } from '../context/AppContext';
import { trackEvent } from '../utils/analytics';
import { getLastCopyBoxWarnings } from '../utils/boxSetGuard';
import { PickTape, cfgNum, groupTapes, plural, rarityWord, withArticle } from './swapShared';
import st from './SwapNewPage.module.css';

type Want = 'any' | 'wish';

function LinkIcon() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </svg>
  );
}

export function SwapNewPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, config, boosterStatus, refreshAll, showToast } = useApp();
  const isMember = Boolean(user && !user.is_guest);

  const [inventory, setInventory] = useState<UserCard[] | null>(null);
  const [wishlist, setWishlist] = useState<ShortMeta[] | null>(null);
  const [selectedId, setSelectedId] = useState<string>(params.get('cardId') || '');
  const [want, setWant] = useState<Want>(params.get('want') ? 'wish' : 'any');
  const [wishId, setWishId] = useState<string>(params.get('want') || '');
  const [featured, setFeatured] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isMember) return;
    api
      .getInventory({ limit: 300 })
      .then(setInventory)
      .catch(() => setInventory([]));
    api
      .getWishlist()
      .then(setWishlist)
      .catch(() => setWishlist([]));
  }, [isMember]);

  const groups = useMemo(
    () => (inventory ? groupTapes(inventory.filter((c) => !c.locked_by_trade_id), inventory) : []),
    [inventory],
  );

  // Preselect: the tape from ?cardId=, else one matching the rarity of ?want=, else the first (a duplicate when there is one).
  const wantParam = params.get('want');
  useEffect(() => {
    if (groups.length === 0) return;
    if (selectedId && groups.some((g) => g.card.id === selectedId)) return;
    if (wantParam && !wishlist) return;
    const wanted = wishlist?.find((w) => w.video_id === wantParam);
    const match = wanted
      ? groups.find((g) => normalizeRarity(g.card.current_rarity) === normalizeRarity(wanted.current_rarity))
      : undefined;
    setSelectedId((match || groups[0]).card.id);
  }, [groups, wishlist, selectedId, wantParam]);

  const selectedGroup = groups.find((g) => g.card.id === selectedId) || null;
  const selected = selectedGroup?.card || null;
  const boxWarnings = useMemo(
    () => getLastCopyBoxWarnings(selected, selectedGroup?.copies ?? 1),
    [selected, selectedGroup?.copies],
  );
  const rarity = selected ? normalizeRarity(selected.current_rarity) : null;
  const R = rarity ? rarityWord(rarity) : null;
  const wishMatches = useMemo(
    () => (rarity && wishlist ? wishlist.filter((w) => normalizeRarity(w.current_rarity) === rarity) : []),
    [wishlist, rarity],
  );

  // Keep the wish choice valid when the tape (and so the rarity) changes.
  useEffect(() => {
    if (!rarity || !wishlist) return;
    if (wishMatches.length === 0) {
      setWant('any');
      setWishId('');
      return;
    }
    if (!wishMatches.some((w) => w.video_id === wishId)) setWishId(wishMatches.length === 1 ? wishMatches[0].video_id : '');
  }, [rarity, wishlist, wishMatches, wishId]);

  if (!user || user.is_guest) {
    const cap = cfgNum(config.social_limits, 'daily_trades_limit');
    return (
      <GuestLockWall
        title="SAUVEGARDE TA VIDÉOTHÈQUE POUR ÉCHANGER"
        description={cap ? `1-for-1 with any player. Up to ${cap} a day.` : '1-for-1 with any player.'}
      />
    );
  }

  const openHours = cfgNum(config.social_limits, 'trade_expiry_hours');
  const featureCost = cfgNum(config.economy, 'trade_feature_cost_shards');
  const balance = boosterStatus?.shards_balance ?? user.shards_balance;
  const canAffordFeature = featureCost != null && balance >= featureCost;
  const hasDuplicates = groups.some((g) => g.copies > 1);
  const ready = Boolean(selected) && (want === 'any' || Boolean(wishId)) && !busy;

  const handlePickCard = (nextId: string) => {
    if (nextId !== selectedId && boxWarnings.length > 0 && selected) {
      for (const bw of boxWarnings) {
        const props = {
          choice: 'cancelled',
          context: 'trade',
          slug: bw.slug,
          position: bw.position,
          video_id: selected.video_id,
        };
        trackEvent('box_last_copy_warning', props);
        api.trackBoxEvent('box_last_copy_warning', bw.slug, props);
      }
    }
    setSelectedId(nextId);
  };

  const handleCreate = async () => {
    if (!selected) return;
    if (boxWarnings.length > 0) {
      for (const bw of boxWarnings) {
        const props = {
          choice: 'confirmed',
          context: 'trade',
          slug: bw.slug,
          position: bw.position,
          video_id: selected.video_id,
        };
        trackEvent('box_last_copy_warning', props);
        api.trackBoxEvent('box_last_copy_warning', bw.slug, props);
      }
    }
    setBusy(true);
    try {
      const trade = await api.createTrade(selected.id, want === 'wish' ? wishId : null, featured && canAffordFeature);
      await refreshAll();
      navigate(`/swap/${trade.share_code}`, { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create the offer');
      setBusy(false);
    }
  };

  return (
    <div className={st.page}>
      <ScreenHeader
        title="NEW OFFER"
        backTo="/swap"
        backLabel="Back to swaps"
        sub={openHours ? `SAME RARITY · OPEN ${openHours} H` : 'SAME RARITY'}
      />

      <section aria-labelledby="swap-new-pick" className={st.section}>
        <SectionRow>
          <SectionLabel id="swap-new-pick">1 · CHOISIS TA CASSETTE</SectionLabel>
          {hasDuplicates && <span className={st.lcdNote}>DUPLICATES FIRST</span>}
        </SectionRow>
        {inventory && groups.length === 0 && (
          <LcdChip tone="dim" className={st.empty}>
            0 FREE TAPES
          </LcdChip>
        )}
        {groups.length > 0 && (
          <ul aria-label="Tes cassettes" className={st.grid}>
            {groups.map((g) => (
              <li key={g.key}>
                <PickTape
                  card={g.card}
                  copies={g.copies}
                  spinWhenSelected
                  selected={g.card.id === selectedId}
                  onPick={() => handlePickCard(g.card.id)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {R && (
        <section aria-labelledby="swap-new-want" className={st.section}>
          <SectionLabel id="swap-new-want">2 · WHAT DO YOU WANT BACK?</SectionLabel>
          <div role="radiogroup" aria-labelledby="swap-new-want" className={st.wants}>
            <button
              type="button"
              role="radio"
              aria-checked={want === 'any'}
              className={st.want}
              onClick={() => setWant('any')}
            >
              <span aria-hidden="true" className={st.radio} />
              <span className={st.wantText}>
                <span className={st.wantLabel}>Any {R} they choose</span>
                <span className={st.wantSub}>Fastest. Could be one you already have.</span>
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={want === 'wish'}
              aria-disabled={wishMatches.length === 0}
              className={st.want}
              onClick={() => wishMatches.length > 0 && setWant('wish')}
            >
              <span aria-hidden="true" className={st.radio} />
              <span className={st.wantText}>
                <span className={st.wantLabel}>
                  {withArticle(R).replace(/^a/, 'A')} from my wishlist
                </span>
                {wishMatches.length === 0 && <span className={st.wantSub}>None on your wishlist</span>}
                {wishMatches.length === 1 && (
                  <span className={st.wantSub}>
                    {wishMatches[0].status === 'lost_media'
                      ? `ERASED · MM-DV #${resolveMmDvNumber(wishMatches[0].mm_dv_number, wishMatches[0].video_id)}`
                      : wishMatches[0].clean_title}
                  </span>
                )}
              </span>
            </button>
          </div>

          {want === 'wish' && wishMatches.length > 1 && (
            <div role="radiogroup" aria-label={`${plural(R)} on your wishlist`} className={st.wishList}>
              {wishMatches.map((w) => (
                <button
                  key={w.video_id}
                  type="button"
                  role="radio"
                  aria-checked={wishId === w.video_id}
                  className={st.wish}
                  onClick={() => setWishId(w.video_id)}
                >
                  {w.status === 'lost_media'
                    ? `ERASED · MM-DV #${resolveMmDvNumber(w.mm_dv_number, w.video_id)}${w.copies_left != null ? ` (${w.copies_left} LEFT)` : ''}`
                    : w.clean_title}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {R && featureCost != null && (
        <Panel className={st.feature}>
          <span className={st.featureText}>
            <span id="swap-new-feature" className={st.featureLabel}>
              FEATURE THIS OFFER
            </span>
            <span className={st.featureSub}>Shown first to other players.</span>
          </span>
          <LcdChip tone={canAffordFeature ? 'green' : 'red'} aria-hidden="true">
            <ShardIcon size={10} />
            {featureCost}
          </LcdChip>
          <Toggle
            label={`Feature this offer for ${featureCost} Spools`}
            checked={featured && canAffordFeature}
            disabled={!canAffordFeature}
            onChange={setFeatured}
          />
        </Panel>
      )}

      {boxWarnings.length > 0 && (
        <div role="note" className={st.boxWarn}>
          <TriangleAlert size={16} strokeWidth={2.2} className={st.boxWarnIcon} aria-hidden="true" />
          <div className={st.boxWarnLines}>
            {boxWarnings.map((bw) => (
              <span key={`${bw.slug}-${bw.position}`}>{bw.line}</span>
            ))}
          </div>
        </div>
      )}

      {R && <p className={st.note}>Ta cassette reste bloquée jusqu’à acceptation ou expiration de l’offre.</p>}

      <div className={st.footer}>
        <Key
          variant="alu"
          size="lg"
          block
          icon={<LinkIcon />}
          disabled={!ready}
          aria-busy={busy}
          onClick={() => void handleCreate()}
        >
          {busy ? 'VERROUILLAGE…' : 'CRÉER LE LIEN D’ÉCHANGE'}
        </Key>
      </div>
    </div>
  );
}
