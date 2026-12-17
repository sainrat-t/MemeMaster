import React from 'react';
import { formatErasedDate, resolveMmDvNumber } from '../../api/cardMapper';
import type { UserCard } from '../../api/types';
import { finishName, labelBg, rarityBg, rarityCode, rarityFg, rarityName } from './rarity';
import s from './ui.module.css';

export interface CassetteData {
  title: string;
  creator?: string;
  rarity: string;
  holo?: string | null;
  /** Never watched yet: red tab. */
  isNew?: boolean;
  /** Number of copies owned (shows ×N from 2). */
  copies?: number;
  earlyPull?: boolean;
  serial?: number | null;
  serialMax?: number | null;
  lostMedia?: boolean;
  erasedDate?: string;
  mmDv?: string;
}

export function cardToCassette(card: UserCard, extra?: Partial<CassetteData>): CassetteData {
  const isLost = Boolean(card.is_lost_media || card.short.status === 'lost_media');
  return {
    title: isLost ? '' : card.short.clean_title,
    creator:
      isLost || !card.short.channel_title
        ? undefined
        : `@${card.short.channel_title.replace(/^@/, '')}`,
    rarity: card.current_rarity,
    holo: card.holo_variant,
    isNew: isLost ? false : !card.watched_at,
    earlyPull: card.is_early_pull,
    serial: card.serial_number,
    serialMax: card.edition_max_supply,
    lostMedia: isLost,
    erasedDate: isLost ? formatErasedDate(card.erased_at || card.short.erased_at) : undefined,
    mmDv: `MM-DV #${resolveMmDvNumber(card.short.mm_dv_number, card.video_id)}`,
    ...extra,
  };
}

function a11yLabel(c: CassetteData): string {
  const parts = [c.lostMedia ? 'Cassette ARCHIVED' : c.title, rarityName(c.rarity)];
  if (c.holo && c.holo !== 'none') parts.push(finishName(c.holo));
  if (c.copies && c.copies > 1) parts.push(`${c.copies} copies`);
  if (c.isNew && !c.lostMedia) parts.push('new');
  if (c.earlyPull) parts.push('upgraded');
  if (c.serial) parts.push(`numbered ${c.serial}${c.serialMax ? ` of ${c.serialMax}` : ''}`);
  if (c.lostMedia) parts.push(c.erasedDate ? `erased ${c.erasedDate}` : 'erased');
  return parts.join(', ');
}

interface SpineProps {
  data: CassetteData;
  onClick?: () => void;
}

/** Cassette standing in the caddy (side view). */
export function CassetteSpine({ data, onClick }: SpineProps) {
  return (
    <button
      type="button"
      className={s.spine}
      style={{ background: rarityBg(data.rarity) }}
      aria-label={a11yLabel(data)}
      onClick={onClick}
    >
      {data.copies && data.copies > 1 ? <span className={s.badgeDup} aria-hidden="true">×{data.copies}</span> : null}
      <span aria-hidden="true" className={[s.spineTab, data.isNew && !data.lostMedia ? s.spineTabNew : ''].join(' ')} />
      <span aria-hidden="true" className={s.spineLabel} style={{ background: labelBg(data.holo) }}>
        <span className={[s.spineTitle, data.lostMedia ? s.spineErased : ''].join(' ')}>
          {data.lostMedia ? 'ERASED' : data.title}
        </span>
      </span>
      <span aria-hidden="true" className={s.spineCode} style={{ color: rarityFg(data.rarity) }}>
        {data.serial ? String(data.serial).padStart(3, '0') : rarityCode(data.rarity)}
      </span>
    </button>
  );
}

interface FaceProps {
  data: CassetteData;
  selected?: boolean;
  onClick?: () => void;
  /** Render as a static element (no button), e.g. inside a link. */
  asStatic?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/** Cassette seen from the front: label, reels window, rarity footer. Never mounts a video. */
export function CassetteFace({ data, selected, onClick, asStatic, className, style }: FaceProps) {
  const isLost = Boolean(data.lostMedia);
  const content = (
    <>
      {data.copies && data.copies > 1 ? <span className={s.badgeDup} aria-hidden="true">×{data.copies}</span> : null}
      <span
        className={[s.faceLabel, isLost ? s.faceLabelLost : ''].join(' ')}
        style={{ background: isLost ? '#f2eee2' : labelBg(data.holo) }}
        aria-hidden="true"
      >
        {!isLost && <span className={s.faceTitle}>{data.title}</span>}
        {!isLost && data.creator && <span className={s.faceCreator}>{data.creator}</span>}
      </span>
      <span className={s.faceWindow} aria-hidden="true">
        <span className={[s.reel, isLost ? s.reelLost : ''].join(' ')} />
        <span className={[s.reel, isLost ? s.reelLost : ''].join(' ')} />
      </span>
      <span className={s.faceFoot} style={{ color: rarityFg(data.rarity) }} aria-hidden="true">
        <span>{rarityName(data.rarity)}</span>
        <span className={s.faceTab} style={data.isNew && !isLost ? { background: 'var(--rec)' } : undefined} />
      </span>
      {data.earlyPull && (
        <span className={s.stickerUpgraded} aria-hidden="true">
          <span>UP</span>
        </span>
      )}
      {data.serial ? (
        <span className={s.stampSerial} aria-hidden="true">
          No. {String(data.serial).padStart(3, '0')}
          {data.serialMax ? `/${data.serialMax}` : ''}
        </span>
      ) : null}
      {isLost && (
        <span className={s.stampErased} aria-hidden="true">
          <span className={s.stampErasedWord}>ERASED</span>
          {data.erasedDate && <span className={s.stampErasedDate}>{data.erasedDate}</span>}
        </span>
      )}
    </>
  );

  const cls = [s.face, selected ? s.faceSelected : '', className || ''].join(' ');
  const st = { background: rarityBg(data.rarity), ...style };

  if (asStatic) {
    return (
      <span className={cls} style={st} role="img" aria-label={a11yLabel(data)}>
        {content}
      </span>
    );
  }
  return (
    <button type="button" className={cls} style={st} aria-label={a11yLabel(data)} aria-pressed={selected} onClick={onClick}>
      {content}
    </button>
  );
}
