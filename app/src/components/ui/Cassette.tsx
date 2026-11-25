import React from 'react';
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
}

export function cardToCassette(card: UserCard, extra?: Partial<CassetteData>): CassetteData {
  return {
    title: card.short.clean_title,
    creator: card.short.channel_title ? `@${card.short.channel_title.replace(/^@/, '')}` : undefined,
    rarity: card.current_rarity,
    holo: card.holo_variant,
    isNew: !card.watched_at,
    earlyPull: card.is_early_pull,
    serial: card.serial_number,
    serialMax: card.edition_max_supply,
    lostMedia: card.is_lost_media,
    ...extra,
  };
}

function a11yLabel(c: CassetteData): string {
  const parts = [c.title, rarityName(c.rarity)];
  if (c.holo && c.holo !== 'none') parts.push(finishName(c.holo));
  if (c.copies && c.copies > 1) parts.push(`${c.copies} copies`);
  if (c.isNew) parts.push('new');
  if (c.earlyPull) parts.push('upgraded');
  if (c.serial) parts.push(`numbered ${c.serial}${c.serialMax ? ` of ${c.serialMax}` : ''}`);
  if (c.lostMedia) parts.push('Lost Media');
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
      className={[s.spine, data.lostMedia ? s.lost : ''].join(' ')}
      style={{ background: rarityBg(data.rarity) }}
      aria-label={a11yLabel(data)}
      onClick={onClick}
    >
      {data.copies && data.copies > 1 ? <span className={s.badgeDup} aria-hidden="true">×{data.copies}</span> : null}
      <span aria-hidden="true" className={[s.spineTab, data.isNew ? s.spineTabNew : ''].join(' ')} />
      <span aria-hidden="true" className={s.spineLabel} style={{ background: labelBg(data.holo) }}>
        <span className={s.spineTitle} style={data.lostMedia ? { textDecoration: 'line-through' } : undefined}>
          {data.title}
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
  const content = (
    <>
      {data.copies && data.copies > 1 ? <span className={s.badgeDup} aria-hidden="true">×{data.copies}</span> : null}
      <span className={s.faceLabel} style={{ background: labelBg(data.holo) }} aria-hidden="true">
        <span className={s.faceTitle}>{data.title}</span>
        {data.creator && <span className={s.faceCreator}>{data.creator}</span>}
      </span>
      <span className={s.faceWindow} aria-hidden="true">
        <span className={s.reel} />
        <span className={s.reel} />
      </span>
      <span className={s.faceFoot} style={{ color: rarityFg(data.rarity) }} aria-hidden="true">
        <span>{rarityName(data.rarity)}</span>
        <span className={s.faceTab} style={data.isNew ? { background: 'var(--rec)' } : undefined} />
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
      {data.lostMedia && <span className={s.stampErased} aria-hidden="true">ERASED</span>}
    </>
  );

  const cls = [s.face, selected ? s.faceSelected : '', data.lostMedia ? s.lost : '', className || ''].join(' ');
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
