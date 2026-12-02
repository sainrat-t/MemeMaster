import React from 'react';
import { ARCHETYPE_META, HOLO_LABELS, normalizeRarity, normalizeTheme, RARITY_LABELS } from '../api/cardMapper';
import type { UserCard } from '../api/types';

interface CassetteThumbProps {
  card: UserCard;
  badge?: string;
  selected?: boolean;
  onClick?: () => void;
}

/**
 * Closed-case static card for grids and carousels.
 * Strictly NEVER mounts a YouTube iframe (SPEC_V1 §5.6).
 */
export function CassetteThumb({ card, badge, selected, onClick }: CassetteThumbProps) {
  const rarity = normalizeRarity(card.current_rarity);
  const rInfo = RARITY_LABELS[rarity] || RARITY_LABELS.common;
  const hInfo = HOLO_LABELS[card.holo_variant] || HOLO_LABELS.none;
  const theme = normalizeTheme(card.short.theme);
  const tInfo = ARCHETYPE_META[theme] || ARCHETYPE_META.humor;

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        position: 'relative',
        width: '100%',
        minHeight: 138,
        padding: 8,
        borderRadius: 10,
        border: selected ? '2px solid var(--lcd-green)' : '1px solid rgba(255,255,255,0.22)',
        background: rInfo.bg,
        color: rInfo.fg,
        textAlign: 'left',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 6,
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
        <span
          style={{
            padding: '2px 5px',
            borderRadius: 3,
            background: 'rgba(20,21,24,0.72)',
            color: '#fff',
            fontFamily: 'var(--font-display)',
            fontSize: 7.5,
            letterSpacing: '0.08em',
          }}
        >
          {rInfo.code} · {tInfo.short}
        </span>
        {badge ? (
          <span
            style={{
              padding: '2px 5px',
              borderRadius: 3,
              background: '#ff453a',
              color: '#fff',
              fontFamily: 'var(--font-display)',
              fontSize: 7,
            }}
          >
            {badge}
          </span>
        ) : card.serial_number ? (
          <span
            style={{
              padding: '2px 5px',
              borderRadius: 3,
              background: '#141518',
              color: '#ffd43b',
              fontFamily: 'var(--font-lcd)',
              fontSize: 13,
            }}
          >
            #{card.serial_number}
          </span>
        ) : null}
      </div>

      <div
        style={{
          padding: '6px 7px',
          borderRadius: 4,
          background: card.is_lost_media
            ? 'repeating-linear-gradient(to bottom, #f2eee2 0, #f2eee2 14px, rgba(130,122,106,0.3) 14px, rgba(130,122,106,0.3) 15px)'
            : hInfo.swatch,
          color: '#1d3ba8',
          minHeight: 54,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.12)',
        }}
      >
        {card.is_lost_media ? (
          <span
            style={{
              alignSelf: 'center',
              margin: 'auto 0',
              padding: '2px 6px',
              border: '1.5px solid #d62828',
              borderRadius: 3,
              fontFamily: 'var(--font-display)',
              fontSize: 8.5,
              letterSpacing: '0.14em',
              color: '#d62828',
              transform: 'rotate(-10deg)',
            }}
          >
            ERASED
          </span>
        ) : (
          <>
            <span
              style={{
                fontFamily: 'var(--font-marker)',
                fontSize: 12.5,
                lineHeight: 1.1,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {card.short.clean_title}
            </span>
            <span style={{ fontSize: 10, color: '#33363d', fontWeight: 600 }}>
              {card.short.channel_title}
            </span>
          </>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 7.5, letterSpacing: '0.06em' }}>
          {card.is_lost_media && (card.copies_left ?? card.short.copies_left) != null
            ? `${card.copies_left ?? card.short.copies_left} COPIES LEFT`
            : card.holo_variant !== 'none'
              ? hInfo.name.toUpperCase()
              : rInfo.name.toUpperCase()}
        </span>
        <span style={{ display: 'flex', gap: 4 }}>
          {card.is_early_pull && <strong style={{ color: '#2f8f4e', background: '#f2eee2', padding: '1px 4px', borderRadius: 3 }}>UP</strong>}
          {card.is_lost_media && <strong style={{ color: '#ff453a', background: '#141518', padding: '1px 4px', borderRadius: 3 }}>ERASED</strong>}
          {card.locked_by_trade_id && <strong style={{ color: '#a8f07a', background: '#141518', padding: '1px 4px', borderRadius: 3 }}>LOCK</strong>}
        </span>
      </div>
    </button>
  );
}
