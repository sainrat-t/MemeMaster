import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity } from '../api/cardMapper';
import type { BoxSetDetail, BoxSetSummary, BoxSetTrack } from '../api/types';
import {
  CassetteSpine,
  Key,
  LcdPanel,
  ScreenHeader,
  SectionLabel,
  Sheet,
  rarityBg,
  rarityCode,
  rarityFg,
  rarityName,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { trackEvent } from '../utils/analytics';
import s from './BoxSetPage.module.css';

function formatStampDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d
    .toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
    .toUpperCase();
}

export function BoxSetPage() {
  const { slug = '' } = useParams();
  const { showToast } = useApp();
  const unpinTitleId = useId();

  const [box, setBox] = useState<BoxSetDetail | null>(null);
  const [otherPinned, setOtherPinned] = useState<BoxSetSummary | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [pinBusy, setPinBusy] = useState(false);
  const [unpinOpen, setUnpinOpen] = useState(false);

  const load = useCallback(() => {
    setStatus('loading');
    Promise.all([api.getBoxSet(slug), api.getBoxSets().catch(() => [] as BoxSetSummary[])])
      .then(([detail, list]) => {
        setBox(detail);
        setOtherPinned(list.find((b) => b.pinned && b.slug !== detail.slug) || null);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePin = async () => {
    if (!box || pinBusy) return;
    setPinBusy(true);
    sound.click(1.08);
    try {
      const res = await api.pinBoxSet(box.slug);
      trackEvent('box_pin', { slug: box.slug, replaced_slug: res.replaced_slug });
      setBox((prev) => (prev ? { ...prev, pinned: true } : prev));
      setOtherPinned(null);
      showToast(`PINNED · ${box.name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pin failed');
    } finally {
      setPinBusy(false);
    }
  };

  const handleUnpin = async () => {
    if (!box || pinBusy) return;
    setPinBusy(true);
    sound.click(0.95);
    try {
      await api.unpinBoxSet();
      trackEvent('box_unpin', { slug: box.slug, reason: 'manual' });
      setBox((prev) => (prev ? { ...prev, pinned: false } : prev));
      setUnpinOpen(false);
      showToast('UNPINNED');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unpin failed');
    } finally {
      setPinBusy(false);
    }
  };

  const { mainTracks, bonusTracks } = useMemo(() => {
    const all = (box?.tracks || []).filter((t) => !(t.erased && !t.owned));
    return {
      mainTracks: all.filter((t) => !t.is_bonus),
      bonusTracks: all.filter((t) => t.is_bonus),
    };
  }, [box?.tracks]);

  if (status === 'loading') {
    return (
      <div className={s.page}>
        <ScreenHeader title="BOX SET" backTo="/tapes" backLabel="Back to my caddy" />
        <LcdPanel tone="dim" className={s.statusBox}>
          LOADING BOX SET…
        </LcdPanel>
      </div>
    );
  }

  if (status === 'error' || !box) {
    return (
      <div className={s.page}>
        <ScreenHeader title="BOX SET" backTo="/tapes" backLabel="Back to my caddy" />
        <LcdPanel tone="red" className={s.error} role="alert">
          <span>NO SIGNAL</span>
          <Key variant="dark" size="sm" onClick={load}>
            RETRY
          </Key>
        </LcdPanel>
      </div>
    );
  }

  const segmentCount = Math.max(1, box.counted || 12);
  const missing = Math.max(0, box.counted - box.owned);
  const halfPaid = box.milestones_paid.includes('half');
  const completePaid = box.milestones_paid.includes('complete');
  const completedDate = formatStampDate(box.completed_at);

  const renderTrackRow = (track: BoxSetTrack) => {
    const rarity = normalizeRarity(track.current_rarity);
    const isLostOwned = track.erased && track.owned;
    const targetTo =
      track.owned && track.card_id
        ? `/tape/${track.card_id}`
        : `/library/${encodeURIComponent(track.short.video_id)}`;

    const titleText = isLostOwned ? 'ERASED' : track.short.clean_title;
    const creatorText =
      isLostOwned || !track.short.channel_title
        ? ''
        : `@${track.short.channel_title.replace(/^@/, '')}`;

    return (
      <li key={track.position} className={s.trackItem}>
        <Link
          to={targetTo}
          className={[s.trackRow, !track.owned ? s.trackRowMissing : ''].join(' ')}
          onClick={() => sound.click(1.0)}
        >
          <div className={s.trackLeft}>
            <div className={s.trackTop}>
              <span className={s.pos}>{track.position}</span>
              <span
                className={s.rarityPill}
                style={{ background: rarityBg(rarity), color: rarityFg(rarity) }}
              >
                {rarityName(rarity)}
              </span>
              {track.suspended && !isLostOwned && <span className={s.suspendedPill}>OFF AIR</span>}
              {isLostOwned && <span className={s.erasedPill}>ERASED</span>}
            </div>
            <span
              className={[
                s.trackTitle,
                !track.owned ? s.trackTitleMissing : '',
                isLostOwned ? s.trackTitleErased : '',
              ].join(' ')}
            >
              {titleText}
            </span>
            {creatorText && <span className={s.trackCreator}>{creatorText}</span>}
          </div>

          <div className={s.spineWrap} aria-hidden="true">
            {track.owned ? (
              <div className={s.spineScale}>
                <CassetteSpine
                  data={{
                    title: isLostOwned ? '' : track.short.clean_title,
                    rarity,
                    holo: track.holo_variant || 'none',
                    serial: track.serial_number ?? null,
                    isNew: Boolean(track.is_new && !isLostOwned),
                    lostMedia: isLostOwned,
                  }}
                />
              </div>
            ) : (
              <span
                className={s.ghostSpine}
                style={{ borderColor: rarityBg(rarity) }}
              >
                <span className={s.ghostCode} style={{ color: rarityBg(rarity) }}>
                  {rarityCode(rarity)}
                </span>
              </span>
            )}
          </div>
        </Link>
      </li>
    );
  };

  return (
    <div className={s.page}>
      <ScreenHeader title={box.name} backTo="/tapes" backLabel="Back to my caddy" />

      <section className={s.top} aria-label="Box set progress">
        <LcdPanel className={s.progress}>
          <div className={s.progressRow}>
            <span className={s.owned}>
              {String(box.owned).padStart(2, '0')}
              <span className={s.ownedTotal}>/{box.counted}</span>
            </span>
            {missing > 0 ? (
              <span className={s.toFind}>{missing} TO FIND</span>
            ) : (
              <span className={s.toFindDone}>COMPLETE</span>
            )}
          </div>

          <div
            className={s.segments}
            style={{ gridTemplateColumns: `repeat(${segmentCount}, minmax(0, 1fr))` }}
            role="img"
            aria-label={`${box.owned} of ${box.counted} tracks owned`}
          >
            {Array.from({ length: segmentCount }, (_, i) => (
              <span key={i} className={[s.seg, i < box.owned ? s.segOn : ''].join(' ')} />
            ))}
          </div>

          {box.subtitle && <span className={s.subtitle}>{box.subtitle}</span>}

          <div className={s.milestones}>
            <span className={[s.milestone, halfPaid ? s.milestonePaid : ''].join(' ')}>
              {box.half_threshold}/{box.counted} · +{box.half_reward_shards}
            </span>
            <span className={[s.milestone, completePaid ? s.milestonePaid : ''].join(' ')}>
              {box.counted}/{box.counted} · +{box.complete_reward_shards}
            </span>
          </div>

          {box.completed_at && (
            <div className={s.completeStamp} role="status">
              ★ COMPLETE{completedDate ? ` · ${completedDate}` : ''}
            </div>
          )}
        </LcdPanel>
      </section>

      <div className={s.pinRow}>
        {box.pinned ? (
          <Key
            variant="navy"
            size="md"
            block
            disabled={pinBusy}
            onClick={() => setUnpinOpen(true)}
          >
            PINNED · 1 SLOT PER PACK
          </Key>
        ) : (
          <Key
            variant="alu"
            size="md"
            block
            disabled={pinBusy}
            onClick={() => void handlePin()}
          >
            {otherPinned
              ? `PIN THIS BOX · REPLACES ${otherPinned.name}`
              : 'PIN THIS BOX'}
          </Key>
        )}
      </div>

      <section className={s.trackSection} aria-labelledby="box-tracks-label">
        <SectionLabel id="box-tracks-label">TRACKLIST</SectionLabel>
        <ol className={s.trackList}>{mainTracks.map(renderTrackRow)}</ol>
      </section>

      {bonusTracks.length > 0 && (
        <section className={s.bonusSection} aria-labelledby="box-bonus-label">
          <div className={s.bonusDivider}>
            <span className={s.bonusRule} aria-hidden="true" />
            <span id="box-bonus-label" className={s.bonusLabel}>
              BONUS · NOT COUNTED
            </span>
            <span className={s.bonusRule} aria-hidden="true" />
          </div>
          <ol className={s.trackList}>{bonusTracks.map(renderTrackRow)}</ol>
        </section>
      )}

      <Sheet open={unpinOpen} onClose={() => setUnpinOpen(false)} labelledBy={unpinTitleId}>
        <h2 id={unpinTitleId} className={s.sheetTitle}>
          UNPIN {box.name}?
        </h2>
        <p className={s.sheetText}>Packs will stop reserving 1 slot for this box.</p>
        <div className={s.sheetKeys}>
          <Key variant="navy" className={s.sheetKey} onClick={() => setUnpinOpen(false)}>
            KEEP PINNED
          </Key>
          <Key variant="alu" className={s.sheetKey} disabled={pinBusy} onClick={() => void handleUnpin()}>
            UNPIN
          </Key>
        </div>
      </Sheet>
    </div>
  );
}
