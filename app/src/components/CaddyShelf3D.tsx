import React, { useEffect, useRef } from 'react';
import {
  ARCHETYPE_META,
  HOLO_LABELS,
  normalizeRarity,
  normalizeTheme,
  RARITY_LABELS,
  resolveMmDvNumber,
  userCardToPocTape,
} from '../api/cardMapper';
import type { UserCard } from '../api/types';
import { getContrastInk } from '../poc/catalog.js';
import { HoverCassetteStage } from '../poc/scene/HoverCassette3D.js';

export interface HoveredSpineTarget {
  card: UserCard;
  bayCode: string;
  index: number;
  rect: DOMRect;
  shellRect: DOMRect | null;
}

const OVERLAY_W = 268;
const OVERLAY_H = 264;

function computeOverlayCoords(target: HoveredSpineTarget) {
  const spineCx = target.rect.left + target.rect.width / 2;
  const spineCy = target.rect.top + target.rect.height / 2;

  let left = spineCx - OVERLAY_W / 2;
  const top = spineCy - OVERLAY_H / 2 - 4;

  const minLeft = target.shellRect ? target.shellRect.left + 4 : 4;
  const maxLeft = target.shellRect
    ? target.shellRect.right - OVERLAY_W - 4
    : window.innerWidth - OVERLAY_W - 4;

  if (maxLeft >= minLeft) {
    left = Math.max(minLeft, Math.min(maxLeft, left));
  }

  const dxPx = spineCx - (left + OVERLAY_W / 2);
  return { left, top, dxPx };
}

interface CaddySpineRowProps {
  bayCode: string;
  cards: UserCard[];
  active3DCardId: string | null;
  hoveredBayCode: string | null;
  hoveredIndex: number;
  onHoverCard: (target: HoveredSpineTarget | null) => void;
  onSelectCard: (card: UserCard) => void;
}

/**
 * Lightweight, zoomed, straight-on 2D cassette spines for the resting shelf state.
 * Zero WebGL cost at rest (scales cleanly to 1,000+ cassettes), styled to faithfully
 * mirror our 3D Norelco jewel case finishes (Standard / Foil / Prisma / Gold 24K / Glitch)
 * and 7-tier inner cassette rarities with a crisp, readable vertical sticker.
 */
export function CaddySpineRow({
  bayCode,
  cards,
  active3DCardId,
  hoveredBayCode,
  hoveredIndex,
  onHoverCard,
  onSelectCard,
}: CaddySpineRowProps) {
  const isThisBayHovered = hoveredBayCode === bayCode && hoveredIndex >= 0;

  return (
    <>
      {cards.map((card, idx) => {
        const rarity = normalizeRarity(card.current_rarity);
        const rInfo = RARITY_LABELS[rarity] || RARITY_LABELS.common;
        const hInfo = HOLO_LABELS[card.holo_variant] || HOLO_LABELS.none;
        const theme = normalizeTheme(card.short.theme);
        const tInfo = ARCHETYPE_META[theme] || ARCHETYPE_META.humor;
        const isLost = Boolean(card.is_lost_media || card.short.status === 'lost_media');
        const holoId = hInfo.pocId;
        const isUnwatched = !isLost && !card.watched_at;
        const isActive3D = active3DCardId === card.id;
        const cardNum = resolveMmDvNumber(card.short.mm_dv_number, card.video_id);

        let partClass = '';
        if (isThisBayHovered && idx < hoveredIndex) partClass = ' part-left';
        else if (isThisBayHovered && idx > hoveredIndex) partClass = ' part-right';

        return (
          <button
            key={card.id}
            type="button"
            className={`caddy-spine-v2${isActive3D ? ' is-3d-active' : ''}${partClass}`}
            data-holo={holoId}
            data-rarity={rarity}
            data-lost={isLost ? 'true' : undefined}
            style={{
              ['--rarity-color' as string]: rInfo.color,
              ['--rarity-bg' as string]: rInfo.bg,
              ['--rarity-fg' as string]: rInfo.fg,
              ['--theme-color' as string]: tInfo.color,
              ['--theme-ink' as string]: getContrastInk(tInfo.color),
            }}
            aria-label={`${isLost ? `Erased tape #${cardNum}` : card.short.clean_title}, ${rInfo.name}${card.holo_variant !== 'none' ? `, ${hInfo.name} case` : ''}`}
            onPointerEnter={(e) => {
              if (e.pointerType === 'touch') return;
              const el = e.currentTarget;
              const rect = el.getBoundingClientRect();
              const shell = el.closest('.mm-shell');
              const shellRect = shell ? shell.getBoundingClientRect() : null;
              onHoverCard({ card, bayCode, index: idx, rect, shellRect });
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'touch') return;
              onHoverCard(null);
            }}
            onFocus={(e) => {
              // Keyboard accessibility: show 3D peek on focus-visible as well
              if (!e.currentTarget.matches(':focus-visible')) return;
              const el = e.currentTarget;
              const rect = el.getBoundingClientRect();
              const shell = el.closest('.mm-shell');
              const shellRect = shell ? shell.getBoundingClientRect() : null;
              onHoverCard({ card, bayCode, index: idx, rect, shellRect });
            }}
            onBlur={() => onHoverCard(null)}
            onClick={() => onSelectCard(card)}
          >
            {/* Outer 3D Norelco jewel case hinge ear + bevel highlights */}
            <span className="cs2-hinge" aria-hidden="true" />
            <span className="cs2-bevel-l" aria-hidden="true" />
            <span className="cs2-bevel-r" aria-hidden="true" />
            <span className="cs2-holo-sheen" aria-hidden="true" />

            {/* Zoomed vertical archival spine sticker */}
            <span className="cs2-sticker">
              <span className="cs2-top-cap">
                <span className={`cs2-new-pip${isUnwatched ? ' new' : ''}`} aria-hidden="true" />
                <span className="cs2-num">#{cardNum}</span>
              </span>
              <span className="cs2-title-wrap">
                <span
                  className="cs2-title"
                  style={isLost ? { color: '#d62828', fontFamily: 'var(--font-display)', fontSize: 9, letterSpacing: '0.14em' } : undefined}
                >
                  {isLost ? 'ERASED' : card.short.clean_title}
                </span>
              </span>
              <span className="cs2-rarity-cap">
                <span className="cs2-rarity-code">{rInfo.code}</span>
              </span>
            </span>
          </button>
        );
      })}
    </>
  );
}

interface CaddyHoverOverlay3DProps {
  target: HoveredSpineTarget | null;
  reducedMotion?: boolean;
  onSettledHidden: () => void;
}

/**
 * Single shared WebGL 3D overlay for the entire Library page.
 * Renders ONLY the 1 hovered cassette in true 3D (pulling out, leaning left,
 * pivoting into 3/4 view with live holo shaders & spinning reels), then returns
 * cleanly to 0 GPU load at rest.
 */
export function CaddyHoverOverlay3D({
  target,
  reducedMotion = false,
  onSettledHidden,
}: CaddyHoverOverlay3DProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HoverCassetteStage | null>(null);
  const lastTargetRef = useRef<HoveredSpineTarget | null>(null);
  const settledCbRef = useRef(onSettledHidden);
  settledCbRef.current = onSettledHidden;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const stage = new HoverCassetteStage(canvas, {
      reducedMotion,
      onSettledHidden: () => {
        if (wrapRef.current) wrapRef.current.style.visibility = 'hidden';
        settledCbRef.current();
      },
    });
    stage.resize(OVERLAY_W, OVERLAY_H, 170);
    stageRef.current = stage;

    return () => {
      stage.dispose();
      stageRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stageRef.current) {
      stageRef.current.reducedMotion = reducedMotion;
    }
  }, [reducedMotion]);

  useEffect(() => {
    const stage = stageRef.current;
    const wrap = wrapRef.current;
    if (!stage || !wrap) return;

    if (target) {
      lastTargetRef.current = target;
      const { left, top, dxPx } = computeOverlayCoords(target);
      wrap.style.left = `${left}px`;
      wrap.style.top = `${top}px`;
      wrap.style.visibility = 'visible';

      const cacheKey = `${target.card.id}:${target.card.current_rarity}:${target.card.holo_variant}:${target.card.watched_at ? 1 : 0}:${target.card.is_lost_media ? 1 : 0}`;
      const pocTape = userCardToPocTape(target.card);
      stage.resize(OVERLAY_W, OVERLAY_H, target.rect.height || 170);
      stage.showTape(cacheKey, pocTape, dxPx);
    } else if (lastTargetRef.current) {
      stage.hide(false);
    }
  }, [target]);

  const activeCard = target?.card ?? null;
  const rInfo = activeCard ? RARITY_LABELS[normalizeRarity(activeCard.current_rarity)] || RARITY_LABELS.common : null;
  const hInfo = activeCard ? HOLO_LABELS[activeCard.holo_variant] || HOLO_LABELS.none : null;

  return (
    <div
      ref={wrapRef}
      className="caddy-hover-3d-overlay"
      style={{
        width: OVERLAY_W,
        height: OVERLAY_H,
        visibility: 'hidden',
      }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="caddy-hover-3d-canvas" />
      {activeCard && rInfo && hInfo && (
        <div className="caddy-hover-3d-pill">
          <span className="caddy-shelf-peek-dot" style={{ background: rInfo.color }} />
          <span className="caddy-shelf-peek-title">
            {activeCard.is_lost_media
              ? activeCard.copies_left != null || activeCard.short.copies_left != null
                ? `ERASED · ${activeCard.copies_left ?? activeCard.short.copies_left} COPIES LEFT`
                : 'ERASED'
              : activeCard.short.clean_title}
          </span>
          <span className="caddy-shelf-peek-meta">
            {rInfo.code}
            {activeCard.holo_variant !== 'none' ? ` · ${hInfo.name.toUpperCase()}` : ''}
          </span>
        </div>
      )}
    </div>
  );
}
