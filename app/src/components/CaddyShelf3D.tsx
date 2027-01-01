import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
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
} from '../poc/cinemaMeta.js';
import { HoverCassetteStage } from '../poc/scene/HoverCassette3D.js';
import { sound } from '../poc/sound.js';

export interface HoveredSpineTarget {
  card: UserCard;
  bayCode: string;
  index: number;
  rect: DOMRect;
  shellRect: DOMRect | null;
}

const OVERLAY_W = 268;
const OVERLAY_H = 264;

// Horizontal windowing geometry matching `.caddy-spine-v2` (50px) and `.caddy-tray-hybrid` (gap 7px, padding-left 10px)
const SPINE_WIDTH = 50;
const SPINE_GAP = 7;
const SPINE_STRIDE = SPINE_WIDTH + SPINE_GAP;
const SPINE_TRAY_PAD_LEFT = 10;
const VIRTUALIZE_THRESHOLD = 48;
const OVERSCAN_SPINES = 12;

function computeVisibleWindow(
  scrollLeft: number,
  clientWidth: number,
  total: number,
): { start: number; end: number } {
  if (total <= VIRTUALIZE_THRESHOLD) {
    return { start: 0, end: total };
  }
  const effectiveWidth = clientWidth > 0 ? clientWidth : 440;
  const contentLeft = Math.max(0, scrollLeft - SPINE_TRAY_PAD_LEFT);
  const firstVisible = Math.floor(contentLeft / SPINE_STRIDE);
  const visibleCount = Math.ceil(effectiveWidth / SPINE_STRIDE) + 1;
  const start = Math.max(0, firstVisible - OVERSCAN_SPINES);
  const end = Math.min(total, firstVisible + visibleCount + OVERSCAN_SPINES);
  return { start, end };
}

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
  immediateTouchSelect?: boolean;
  /** Pourquoi cette cassette ne peut pas être choisie : son dos est voilé et ne répond plus. */
  empechement?: (card: UserCard) => string | null;
  choisieId?: string | null;
  /** Plusieurs cassettes choisies : leur numéro d'ordre, posé sur le dos. */
  rangs?: ReadonlyMap<string, number>;
  /** Doublons rangés derrière une seule tranche : le nombre d'exemplaires qu'elle représente. */
  comptes?: ReadonlyMap<string, number>;
  /** Les genres, le titre en grand, la semaine et la rareté : ni pays, ni nombre de copies. */
  allegee?: boolean;
  onHoverCard: (target: HoveredSpineTarget | null) => void;
  onSelectCard: (card: UserCard) => void;
}

/**
 * Lightweight, straight-on 2D cassette spines for the resting Caddy shelf (50×170px).
 * Displays 2 genre rayon headers, 2-column handwritten title, dashed divider + country oval
 * + LCD status (`S3·186`, `9/12`, `FIN`), rarity footer, and yellow `×N` duplicate badge.
 */
export function CaddySpineRow({
  bayCode,
  cards,
  active3DCardId,
  hoveredBayCode,
  hoveredIndex,
  ownedCountByVideoId,
  immediateTouchSelect = false,
  empechement,
  choisieId = null,
  rangs,
  comptes,
  allegee = false,
  onHoverCard,
  onSelectCard,
}: CaddySpineRowProps) {
  const isThisBayHovered = hoveredBayCode === bayCode && hoveredIndex >= 0;

  const total = cards.length;
  const shouldVirtualize = total > VIRTUALIZE_THRESHOLD;
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const [windowRange, setWindowRange] = useState<{ start: number; end: number }>(() =>
    computeVisibleWindow(0, 440, total),
  );

  useLayoutEffect(() => {
    if (!shouldVirtualize) {
      setWindowRange((prev) => (prev.start === 0 && prev.end === total ? prev : { start: 0, end: total }));
      return;
    }

    const tray = anchorRef.current?.parentElement ?? null;
    if (!tray) {
      setWindowRange(computeVisibleWindow(0, 440, total));
      return;
    }

    let rafId = 0;
    const syncWindow = () => {
      rafId = 0;
      const next = computeVisibleWindow(tray.scrollLeft, tray.clientWidth, total);
      setWindowRange((prev) =>
        prev.start === next.start && prev.end === next.end ? prev : next,
      );
    };

    syncWindow();

    const scheduleSync = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(syncWindow);
    };

    tray.addEventListener('scroll', scheduleSync, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(scheduleSync);
      ro.observe(tray);
    }

    return () => {
      tray.removeEventListener('scroll', scheduleSync);
      ro?.disconnect();
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [shouldVirtualize, total]);

  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const activeIdRef = useRef(active3DCardId);
  activeIdRef.current = active3DCardId;
  const touchStateRef = useRef<{
    timer: number | undefined;
    scrubActive: boolean;
    suppressNextClick: boolean;
    startX: number;
    startY: number;
    lastCardId: string | null;
  }>({
    timer: undefined,
    scrubActive: false,
    suppressNextClick: false,
    startX: 0,
    startY: 0,
    lastCardId: null,
  });

  const popSpineElement = useCallback(
    (el: HTMLElement, idx: number, card: UserCard) => {
      const rect = el.getBoundingClientRect();
      const shell = el.closest('.mm-shell');
      const shellRect = shell ? shell.getBoundingClientRect() : null;
      onHoverCard({ card, bayCode, index: idx, rect, shellRect });
    },
    [bayCode, onHoverCard],
  );

  useEffect(() => {
    const st = touchStateRef.current;
    const onMove = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      const touch = e.touches[0];
      if (!st.scrubActive) {
        if (st.timer !== undefined) {
          const dist = Math.hypot(touch.clientX - st.startX, touch.clientY - st.startY);
          if (dist > 10) {
            window.clearTimeout(st.timer);
            st.timer = undefined;
          }
        }
        return;
      }
      e.preventDefault();
      const hit = document.elementFromPoint(touch.clientX, touch.clientY)?.closest<HTMLElement>('[data-spine-bay]');
      if (!hit || hit.getAttribute('data-spine-bay') !== bayCode) return;
      const idx = Number(hit.getAttribute('data-spine-idx'));
      const card = cardsRef.current[idx];
      if (!card || st.lastCardId === card.id) return;
      st.lastCardId = card.id;
      sound.click(0.95 + (idx % 6) * 0.03);
      popSpineElement(hit, idx, card);
    };

    const onEnd = () => {
      if (st.timer !== undefined) {
        window.clearTimeout(st.timer);
        st.timer = undefined;
      }
      if (st.scrubActive) {
        st.scrubActive = false;
        st.suppressNextClick = true;
        window.setTimeout(() => {
          st.suppressNextClick = false;
        }, 350);
      }
    };

    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      if (st.timer !== undefined) window.clearTimeout(st.timer);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [bayCode, popSpineElement]);

  let startIdx = 0;
  let endIdx = total;
  if (shouldVirtualize) {
    endIdx = Math.min(total, Math.max(windowRange.end, 1));
    startIdx =
      windowRange.start >= total
        ? Math.max(0, endIdx - (OVERSCAN_SPINES * 2 + 8))
        : Math.max(0, Math.min(windowRange.start, endIdx - 1));
    if (isThisBayHovered && hoveredIndex >= 0 && hoveredIndex < total) {
      if (hoveredIndex < startIdx) startIdx = hoveredIndex;
      if (hoveredIndex >= endIdx) endIdx = hoveredIndex + 1;
    }
  }

  const leftSpacerPx = startIdx > 0 ? startIdx * SPINE_STRIDE - SPINE_GAP : 0;
  const tailCount = total - endIdx;
  const rightSpacerPx = tailCount > 0 ? tailCount * SPINE_STRIDE - SPINE_GAP : 0;
  const visibleCards = shouldVirtualize ? cards.slice(startIdx, endIdx) : cards;

  return (
    <>
      <span ref={anchorRef} style={{ display: 'none' }} aria-hidden="true" />
      {leftSpacerPx > 0 && (
        <span
          aria-hidden="true"
          style={{ flex: 'none', width: leftSpacerPx, height: 1, pointerEvents: 'none' }}
        />
      )}
      {visibleCards.map((card, localIdx) => {
        const idx = startIdx + localIdx;
        const rarity = normalizeRarity(card.current_rarity);
        const rInfo = RARITY_LABELS[rarity] || RARITY_LABELS.common;
        const hInfo = HOLO_LABELS[card.holo_variant] || HOLO_LABELS.none;
        const holoId = hInfo.pocId;
        const filmStatus = String(card.short.film_status || '').toUpperCase();
        const isArchived = Boolean(
          card.is_lost_media || card.short.status === 'lost_media' || filmStatus === 'ARCHIVED',
        );
        const isFutureRelease =
          !isArchived &&
          (filmStatus === 'UPCOMING' ||
            filmStatus === 'MERCREDI_PROCHAIN' ||
            filmStatus === 'POSTPONED' ||
            filmStatus === 'REPORTE');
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
        if (isArchived) {
          lcdText = 'FIN';
        } else if (isFutureRelease) {
          lcdText =
            formatSpineDayMonth(card.short.new_release_date || card.short.release_date) || 'MER.';
        } else {
          const wk = card.short.week_number ?? 1;
          const copies = card.short.release_copies;
          lcdText = !allegee && copies != null && copies > 0 ? `S${wk}·${copies}` : `S${wk}`;
        }

        const ownedCopies = comptes
          ? (comptes.get(card.id) ?? 1)
          : Math.max(Number(card.owned_copies ?? 0), ownedCountByVideoId?.get(card.video_id) ?? 1);

        const bloquee = empechement?.(card) ?? null;
        const rang = rangs?.get(card.id);
        const choisie = rang !== undefined || choisieId === card.id;

        let partClass = '';
        if (isThisBayHovered && idx < hoveredIndex) partClass = ' part-left';
        else if (isThisBayHovered && idx > hoveredIndex) partClass = ' part-right';

        return (
          <button
            key={card.id}
            type="button"
            data-spine-bay={bayCode}
            data-spine-idx={idx}
            disabled={Boolean(bloquee)}
            aria-pressed={choisieId || rangs ? choisie : undefined}
            className={`caddy-spine-v2${choisie ? ' is-choisie' : ''}${isActive3D ? ' is-3d-active' : ''}${partClass}`}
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
            aria-label={`${card.short.clean_title}, ${rInfo.name}${allegee ? `, ${lcdText}` : ''}${ownedCopies >= 2 ? `, ${ownedCopies} exemplaires` : ''}${card.holo_variant !== 'none' ? `, boîtier ${hInfo.name}` : ''}${bloquee ? `, ${bloquee}` : ''}`}
            onPointerEnter={(e) => {
              if (e.pointerType === 'touch') return;
              popSpineElement(e.currentTarget, idx, card);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'touch') return;
              onHoverCard(null);
            }}
            onTouchStart={(e) => {
              if (e.touches.length !== 1) return;
              const touch = e.touches[0];
              const el = e.currentTarget;
              const st = touchStateRef.current;
              window.clearTimeout(st.timer);
              st.scrubActive = false;
              st.startX = touch.clientX;
              st.startY = touch.clientY;
              st.lastCardId = null;
              st.timer = window.setTimeout(() => {
                st.timer = undefined;
                st.scrubActive = true;
                st.lastCardId = card.id;
                sound.click(1.04);
                popSpineElement(el, idx, card);
              }, 175);
            }}
            onFocus={(e) => {
              if (!e.currentTarget.matches(':focus-visible')) return;
              popSpineElement(e.currentTarget, idx, card);
            }}
            onBlur={() => onHoverCard(null)}
            onClick={(e) => {
              const st = touchStateRef.current;
              if (st.suppressNextClick) {
                st.suppressNextClick = false;
                return;
              }
              const isTouchLike =
                typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
              if (isTouchLike && !immediateTouchSelect && activeIdRef.current !== card.id) {
                sound.click(1.02);
                popSpineElement(e.currentTarget, idx, card);
                return;
              }
              onSelectCard(card);
            }}
          >
            {/* Outer clip shell for bevels + holo sheen so protruding badges stay unclipped */}
            <span className="cs2-body-clip" aria-hidden="true">
              <span className="cs2-hinge" />
              <span className="cs2-bevel-l" />
              <span className="cs2-bevel-r" />
              <span className="cs2-holo-sheen" />
            </span>

            {rang !== undefined && <span className="cs2-rang" aria-hidden="true">{rang}</span>}
            {bloquee && (
              <span className="cs2-bloquee" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="5" y="11" width="14" height="9" rx="2.5" />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                </svg>
                <span>{bloquee}</span>
              </span>
            )}

            {/* Protruding top-left yellow duplicate badge ×N */}
            {ownedCopies >= 2 && (
              <span className="cs2-dup-badge" aria-label={`${ownedCopies} exemplaires`}>
                ×{ownedCopies}
              </span>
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
                <span className="cs2-title">
                  {/* L'apostrophe courbe laisse un trou dans un titre vertical */}
                  {allegee ? card.short.clean_title.replace(/’/g, "'") : card.short.clean_title}
                </span>
              </span>

              {/* Dashed divider + oval country plate + LCD status */}
              <span className="cs2-meta-foot">
                {!allegee && <span className="cs2-country-oval">{countryCode}</span>}
                <span className="cs2-lcd">{lcdText}</span>
              </span>

              {/* Rarity code footer */}
              <span className="cs2-rarity-cap">
                <span className="cs2-rarity-code">{rInfo.code}</span>
              </span>
            </span>
          </button>
        );
      })}
      {rightSpacerPx > 0 && (
        <span
          aria-hidden="true"
          style={{ flex: 'none', width: rightSpacerPx, height: 1, pointerEvents: 'none' }}
        />
      )}
    </>
  );
}

interface CaddyHoverOverlay3DProps {
  target: HoveredSpineTarget | null;
  reducedMotion?: boolean;
  onSettledHidden: () => void;
  onOpenCard?: (card: UserCard) => void;
}

/**
 * Single shared WebGL 3D overlay for the entire Library page.
 * Renders ONLY the 1 hovered cassette in true 3D, then returns cleanly to 0 GPU load at rest.
 */
export function CaddyHoverOverlay3D({
  target,
  reducedMotion = false,
  onSettledHidden,
  onOpenCard,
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
      // Distance entre le bas du cadre 3D et le bas de la tranche : la plaque du titre s'y cale
      wrap.style.setProperty('--sous-tranche', `${Math.round(top + OVERLAY_H - target.rect.bottom)}px`);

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
        <button
          type="button"
          className="caddy-hover-3d-pill"
          // Garde le focus sur la tranche : sinon elle rentre avant que l'appui sur le titre soit pris
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onOpenCard?.(activeCard)}
          style={onOpenCard ? undefined : { pointerEvents: 'none' }}
        >
          <span className="caddy-shelf-peek-dot" style={{ background: rInfo.color }} />
          <span className="caddy-shelf-peek-title">
            {activeCard.short.clean_title}
            {isArchived ? ' · ARCHIVÉ' : ''}
          </span>
          <span className="caddy-shelf-peek-meta">
            {rInfo.code}
            {activeCard.holo_variant !== 'none' ? ` · ${hInfo.name.toUpperCase()}` : ''}
          </span>
          {onOpenCard && <ChevronRight size={12} aria-hidden="true" style={{ flex: 'none', color: 'var(--yellow)' }} />}
        </button>
      )}
    </div>
  );
}
