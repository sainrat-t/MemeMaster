import React, { useEffect, useRef } from 'react';
import {
  HOLO_LABELS,
  normalizeRarity,
  RARITY_LABELS,
  userCardToPocTape,
} from '../api/cardMapper';
import type { UserCard } from '../api/types';
import {
  formatSpineDayMonth,
  resolveFilmGenres,
  type FilmCollectionLink,
} from '../poc/cinemaMeta.js';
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
  ownedCountByVideoId?: Map<string, number>;
  linksByCardId?: Map<string, FilmCollectionLink[]>;
  linkedCardIds?: Set<string>;
  onHoverCard: (target: HoveredSpineTarget | null) => void;
  onSelectCard: (card: UserCard) => void;
}

/**
 * Lightweight, straight-on 2D cassette spines for the resting Caddy shelf (50×170px).
 * Displays 2 genre rayon headers, 2-column handwritten title, dashed divider + country oval
 * + LCD status (`S3·186`, `9/12`, `REP.`, `FIN`), rarity footer, yellow `×N` duplicate badge,
 * and red `fil rouge` ring for shared actor/director links across playable films.
 */
export function CaddySpineRow({
  bayCode,
  cards,
  active3DCardId,
  hoveredBayCode,
  hoveredIndex,
  ownedCountByVideoId,
  linksByCardId,
  linkedCardIds,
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
        const holoId = hInfo.pocId;
        const filmStatus = String(card.short.film_status || '').toUpperCase();
        const isArchived = Boolean(
          card.is_lost_media || card.short.status === 'lost_media' || filmStatus === 'ARCHIVED',
        );
        const isUpcoming = !isArchived && (filmStatus === 'UPCOMING' || filmStatus === 'MERCREDI_PROCHAIN');
        const isPostponed = !isArchived && (filmStatus === 'POSTPONED' || filmStatus === 'REPORTE');
        const isActive3D = active3DCardId === card.id;

        const [g1, g2] = resolveFilmGenres({
          genres: card.short.genres,
          theme: card.short.theme,
        });

        const rawCountry = Array.isArray(card.short.origin_country)
          ? card.short.origin_country[0]
          : card.short.origin_country;
        const countryCode = String(rawCountry || 'FR').toUpperCase().slice(0, 2);

        let lcdText = '';
        let lcdRed = false;
        if (isArchived) {
          lcdText = 'FIN';
        } else if (isPostponed) {
          lcdText = 'REP.';
          lcdRed = true;
        } else if (isUpcoming) {
          lcdText = formatSpineDayMonth(card.short.release_date) || 'MER.';
        } else {
          const wk = card.short.week_number ?? 1;
          const copies = card.short.release_copies;
          lcdText = copies != null && copies > 0 ? `S${wk}·${copies}` : `S${wk}`;
        }

        const ownedCopies = Math.max(
          Number(card.owned_copies ?? 0),
          ownedCountByVideoId?.get(card.video_id) ?? 1,
        );
        const cardLinks = !isArchived ? linksByCardId?.get(card.id) || [] : [];
        const hasFilRouge = cardLinks.length > 0;
        const isLinkedLift = Boolean(!isActive3D && linkedCardIds?.has(card.id));

        let partClass = '';
        if (isThisBayHovered && idx < hoveredIndex) partClass = ' part-left';
        else if (isThisBayHovered && idx > hoveredIndex) partClass = ' part-right';

        return (
          <button
            key={card.id}
            type="button"
            className={`caddy-spine-v2${isActive3D ? ' is-3d-active' : ''}${isLinkedLift ? ' is-linked-lift' : ''}${partClass}`}
            data-holo={holoId}
            data-rarity={rarity}
            data-lost={isArchived ? 'true' : undefined}
            style={{
              ['--rarity-color' as string]: rInfo.color,
              ['--rarity-bg' as string]: rInfo.bg,
              ['--rarity-fg' as string]: rInfo.fg,
              ['--theme-color' as string]: g1.bg,
              ['--theme-ink' as string]: g1.ink,
            }}
            aria-label={`${card.short.clean_title}, ${rInfo.name}${ownedCopies >= 2 ? `, ${ownedCopies} exemplaires` : ''}${card.holo_variant !== 'none' ? `, case ${hInfo.name}` : ''}`}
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
            {/* Outer clip shell for bevels + holo sheen so protruding badges stay unclipped */}
            <span className="cs2-body-clip" aria-hidden="true">
              <span className="cs2-hinge" />
              <span className="cs2-bevel-l" />
              <span className="cs2-bevel-r" />
              <span className="cs2-holo-sheen" />
            </span>

            {/* Protruding top-left yellow duplicate badge ×N */}
            {ownedCopies >= 2 && (
              <span className="cs2-dup-badge" aria-label={`${ownedCopies} exemplaires`}>
                ×{ownedCopies}
              </span>
            )}

            {/* Protruding top-right red thread + ring (fil rouge — playable linked films only) */}
            {hasFilRouge && (
              <span
                className="cs2-fil-rouge"
                aria-label={`Lié par ${cardLinks[0].who}`}
                title={`${cardLinks[0].who} (${cardLinks[0].kind})`}
              />
            )}

            {/* Vertical archival spine sticker */}
            <span className="cs2-sticker">
              {/* Top genre rayon cap: 2 stacked genres (no red vu/pas vu pip, no #num) */}
              <span className="cs2-genre-stack">
                <span
                  className="cs2-genre-chip"
                  style={{ background: g1.bg, color: g1.ink }}
                >
                  {g1.code}
                </span>
                {g2 && (
                  <span
                    className="cs2-genre-chip"
                    style={{ background: g2.bg, color: g2.ink }}
                  >
                    {g2.code}
                  </span>
                )}
              </span>

              {/* Vertical 2-column title */}
              <span className="cs2-title-wrap">
                <span className="cs2-title">{card.short.clean_title}</span>
              </span>

              {/* Dashed divider + oval country plate + LCD status */}
              <span className="cs2-meta-foot">
                <span className="cs2-country-oval">{countryCode}</span>
                <span className={`cs2-lcd${lcdRed ? ' is-red' : ''}`}>{lcdText}</span>
              </span>

              {/* Rarity code footer */}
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
 * Renders ONLY the 1 hovered cassette in true 3D, then returns cleanly to 0 GPU load at rest.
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

      const cacheKey = `${target.card.id}:${target.card.current_rarity}:${target.card.holo_variant}:${target.card.is_lost_media ? 1 : 0}:${target.card.short.film_status || ''}`;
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
  const isArchived = Boolean(
    activeCard &&
      (activeCard.is_lost_media ||
        activeCard.short.status === 'lost_media' ||
        String(activeCard.short.film_status || '').toUpperCase() === 'ARCHIVED'),
  );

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
            {activeCard.short.clean_title}
            {isArchived ? ' · ARCHIVÉ' : ''}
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
