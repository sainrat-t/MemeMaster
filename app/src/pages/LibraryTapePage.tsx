import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import {
  ARCHETYPE_META,
  formatErasedDate,
  normalizeRarity,
  normalizeTheme,
  resolveMmDvNumber,
} from '../api/cardMapper';
import type { ShortMeta } from '../api/types';
import {
  CassetteFace,
  Key,
  KeyLink,
  LcdChip,
  LcdPanel,
  Panel,
  ScreenHeader,
  rarityBg,
  rarityFg,
  rarityName,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { trackEvent } from '../utils/analytics';
import s from './LibraryTapePage.module.css';

/**
 * Public catalog fiche (/library/:videoId, Manifeste §18.1 & §19.3).
 * For Lost Media: shows the erased cassette without title, creator, thumbnail, stats, or video,
 * displaying the erased date, global `{N} COPIES LEFT` counter, and `TRADE ONLY` badge.
 */
export function LibraryTapePage() {
  const { videoId = '' } = useParams();
  const navigate = useNavigate();
  const { user, showToast } = useApp();
  const [short, setShort] = useState<ShortMeta | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [pinBusy, setPinBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setState('loading');
    api
      .getCatalogShort(videoId)
      .then((res) => {
        if (!alive) return;
        setShort(res);
        setState('ready');
      })
      .catch(() => {
        if (!alive) return;
        setShort(null);
        setState('missing');
      });
    return () => {
      alive = false;
    };
  }, [videoId]);

  if (state === 'loading') {
    return (
      <div className={s.page}>
        <ScreenHeader title="LIBRARY" backTo="/tapes" backLabel="Back" />
        <LcdPanel tone="dim" className={s.statusBox}>
          LOADING ARCHIVE…
        </LcdPanel>
      </div>
    );
  }

  if (state === 'missing' || !short) {
    return (
      <div className={s.page}>
        <ScreenHeader title="LIBRARY" backTo="/tapes" backLabel="Back" />
        <LcdPanel tone="red" className={s.statusBox} role="alert">
          TAPE NOT FOUND
        </LcdPanel>
      </div>
    );
  }

  const isLost = short.status === 'lost_media';
  const rarity = normalizeRarity(short.current_rarity);
  const arch = ARCHETYPE_META[normalizeTheme(short.theme)] || ARCHETYPE_META.humor;
  const erasedDate = isLost ? formatErasedDate(short.erased_at) : '';
  const mmDv = `MM-DV #${resolveMmDvNumber(short.mm_dv_number, short.video_id)}`;
  const copiesLeft = short.copies_left ?? 0;
  const boxTracks = short.box_tracks || [];

  const handlePinBox = async (slug: string, name: string) => {
    if (!user) {
      navigate(`/box/${slug}`);
      return;
    }
    setPinBusy(slug);
    sound.click(1.08);
    try {
      const res = await api.pinBoxSet(slug);
      trackEvent('box_pin', { slug, replaced_slug: res.replaced_slug, source: 'library' });
      setShort((prev) =>
        prev
          ? {
              ...prev,
              box_tracks: (prev.box_tracks || []).map((bt) => ({
                ...bt,
                pinned: bt.slug === slug,
              })),
            }
          : prev,
      );
      showToast(`PINNED · ${name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pin failed');
    } finally {
      setPinBusy(null);
    }
  };

  return (
    <div className={s.page}>
      <ScreenHeader title="LIBRARY" sub={mmDv} backTo="/tapes" backLabel="Back" />

      <div className={s.hero}>
        <CassetteFace
          asStatic
          className={s.cassette}
          data={{
            title: isLost ? '' : short.clean_title,
            creator: isLost || !short.channel_title ? undefined : `@${short.channel_title.replace(/^@/, '')}`,
            rarity,
            lostMedia: isLost,
            erasedDate,
            mmDv,
          }}
        />
      </div>

      <div className={s.head}>
        {isLost ? (
          <>
            <h1 className={s.erasedTitle}>ERASED</h1>
            <p className={s.meta}>
              {mmDv}
              {erasedDate ? ` · ${erasedDate}` : ''}
            </p>
          </>
        ) : (
          <>
            <h1 className={s.title}>{short.clean_title}</h1>
            {short.channel_title && <p className={s.meta}>@{short.channel_title.replace(/^@/, '')}</p>}
          </>
        )}
      </div>

      <ul className={s.chips} aria-label="Archive tags">
        <li className={s.chip} style={{ background: rarityBg(rarity), color: rarityFg(rarity) }}>
          {rarityName(rarity)}
        </li>
        <li className={[s.chip, s.chipNeutral].join(' ')}>{arch.short}</li>
        {short.tag && <li className={[s.chip, s.chipLcd].join(' ')}>{short.tag}</li>}
        {isLost && <li className={[s.chip, s.chipTradeOnly].join(' ')}>TRADE ONLY</li>}
        {boxTracks.map((bt) => (
          <li key={`${bt.slug}-${bt.position}`}>
            <Link
              to={`/box/${bt.slug}`}
              className={[s.chip, s.chipBox].join(' ')}
              onClick={() => sound.click(1.0)}
            >
              {bt.position} · {bt.name}
            </Link>
          </li>
        ))}
      </ul>

      {boxTracks.some((bt) => !bt.owned) && (
        <div className={s.boxActions}>
          {boxTracks
            .filter((bt) => !bt.owned)
            .map((bt) =>
              bt.pinned ? (
                <LcdChip key={bt.slug} tone="green" className={s.pinnedChip}>
                  PINNED · CAN DROP IN ANY PACK
                </LcdChip>
              ) : (
                <Key
                  key={bt.slug}
                  variant="navy"
                  size="md"
                  block
                  disabled={pinBusy === bt.slug}
                  onClick={() => void handlePinBox(bt.slug, bt.name)}
                >
                  PIN {bt.name}
                </Key>
              ),
            )}
        </div>
      )}

      <Panel className={s.facts}>
        <dl className={s.dl}>
          <div className={s.fact}>
            <dt>COPIES LEFT</dt>
            <dd className={s.lcdVal}>{copiesLeft} COPIES LEFT</dd>
          </div>
          {isLost && erasedDate && (
            <div className={s.fact}>
              <dt>ERASED</dt>
              <dd>{erasedDate}</dd>
            </div>
          )}
          {short.proposed_by_username && (
            <div className={s.fact}>
              <dt>PROPOSED BY</dt>
              <dd>@{short.proposed_by_username.replace(/^@/, '')}</dd>
            </div>
          )}
        </dl>
      </Panel>

      <div className={s.actions}>
        <KeyLink to={`/swap/new?want=${encodeURIComponent(short.video_id)}`} variant="alu" size="lg" block>
          LOOK FOR A SWAP
        </KeyLink>
      </div>
    </div>
  );
}
