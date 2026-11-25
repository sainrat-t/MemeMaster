import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ARCHETYPE_META,
  formatCount,
  normalizeRarity,
  normalizeTheme,
  RARITY_LABELS,
  userCardToPocTape,
} from '../api/cardMapper';
import type { UserCard } from '../api/types';
import { RARITIES } from '../poc/catalog.js';
import { sound } from '../poc/sound.js';
import { StudioStage3D, type StudioStage3DHandle } from './StudioStage3D';

type WalkoutPhase = 'blackout' | 'tier' | 'archetype' | 'creator' | 'reveal';

export interface WalkoutFinishResult {
  skipped: boolean;
  has3DCassette: boolean;
}

export interface WalkoutOverlayProps {
  card: UserCard;
  isGodPack: boolean;
  isFirstIconic: boolean;
  fastMode: boolean;
  reducedMotion: boolean;
  immediateSkip?: boolean;
  /** Shared StudioStage3D handle so the 3D Walkout runs zero-copy on the active WebGL stage. */
  stageRef?: React.RefObject<StudioStage3DHandle | null>;
  /** Optional POC tape override (used by /lab to preview unsaved configurator setups). */
  pocTapeOverride?: unknown;
  onFinish: (result?: WalkoutFinishResult) => void;
}

/**
 * FUT-Inspired 3D Progressive Walkout Cinematic (Manifeste §6.2–§6.4 & wf-walkout):
 *  - Legendary: 3.8s (3–4s) | Mythic: 6.0s (5–7s) | Iconic: 9.0s (8–10s)
 *  - God Pack: 10.8s (10–12s) | God Pack + Iconic: 15.0s (15s+)
 *  - First Iconic is non-skippable; otherwise skippable after 2s; Fast Mode skips non-first-Iconic immediately.
 *  - 5-Beat Progressive 3D Unveiling:
 *      0. Blackout & tape-stop signal cut
 *      1. Tier flare + backlit 3D cassette shell silhouette & bottom stamp
 *      2. Macro upper camera cut + laser wipe unveils Archetype header band ("FUT Nation")
 *      3. Macro lower camera sweep + high-RPM reels unveils @Creator ("FUT Club")
 *      4. Climax drop + central veil splits to reveal handwritten Short Title!
 */
export function WalkoutOverlay({
  card,
  isGodPack,
  isFirstIconic,
  fastMode,
  reducedMotion,
  immediateSkip = false,
  stageRef,
  pocTapeOverride,
  onFinish,
}: WalkoutOverlayProps) {
  const fallbackStageRef = useRef<StudioStage3DHandle>(null);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const rarity = normalizeRarity(card.current_rarity);
  const rarityInfo = RARITY_LABELS[rarity] || RARITY_LABELS.legendary;
  const rMeta =
    (RARITIES as Record<string, { name: string; code: string; glowHex: string; rank: number }>)[rarity] ||
    RARITIES.legendary;
  const themeKey = normalizeTheme(card.short.theme);
  const themeInfo = ARCHETYPE_META[themeKey] || ARCHETYPE_META.humor;

  const nonSkippableFirstIconic = rarity === 'iconic' && isFirstIconic;

  const totalMs = useMemo(() => {
    if (isGodPack && rarity === 'iconic') return 15000;
    if (isGodPack) return 10800;
    if (rarity === 'iconic') return 9000;
    if (rarity === 'mythic') return 6000;
    return 3800;
  }, [isGodPack, rarity]);

  const effectiveTotalMs = reducedMotion ? Math.min(totalMs, 2800) : totalMs;

  const [phase, setPhase] = useState<WalkoutPhase>('blackout');
  const [bloomActive, setBloomActive] = useState(false);
  const [canSkip, setCanSkip] = useState(() => Boolean(immediateSkip && !nonSkippableFirstIconic));
  const [usingFallbackStage] = useState(() => !stageRef);

  const creatorHandle = card.short.channel_title.startsWith('@')
    ? card.short.channel_title
    : `@${card.short.channel_title}`;
  const viewsFormatted = formatCount(card.short.view_count);
  const serialBadge = card.serial_number
    ? `No. ${String(card.serial_number).padStart(3, '0')}${card.edition_max_supply ? `/${card.edition_max_supply}` : ''}`
    : null;

  const completeWalkout = useCallback((skipped: boolean, has3DCassette: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    sound.stopWalkoutAudio();
    onFinishRef.current({ skipped, has3DCassette });
  }, []);

  const handleSkip = useCallback(() => {
    if (!canSkip || nonSkippableFirstIconic || finishedRef.current) return;
    sound.click(1.08);
    const activeScene = stageRef?.current?.scene ?? fallbackStageRef.current?.scene ?? null;
    if (activeScene) {
      activeScene.skipWalkoutReveal();
    }
    completeWalkout(true, Boolean(stageRef?.current?.scene));
  }, [canSkip, completeWalkout, nonSkippableFirstIconic, stageRef]);

  // Keyboard Escape skip support once skippable
  useEffect(() => {
    if (!canSkip || nonSkippableFirstIconic) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canSkip, handleSkip, nonSkippableFirstIconic]);

  // Main 3D Walkout orchestration & audio sync
  useEffect(() => {
    finishedRef.current = false;

    if (fastMode && !nonSkippableFirstIconic) {
      completeWalkout(true, false);
      return;
    }

    let bloomTimer: number | undefined;
    const triggerSmoothBloom = (holdMs = 340) => {
      window.clearTimeout(bloomTimer);
      setBloomActive(true);
      bloomTimer = window.setTimeout(() => setBloomActive(false), holdMs);
    };

    const skipTimer = window.setTimeout(
      () => {
        if (!nonSkippableFirstIconic) setCanSkip(true);
      },
      immediateSkip ? 0 : 2000,
    );

    // Failsafe timer in case WebGL is unavailable in headless/test environments
    const failsafeTimer = window.setTimeout(() => {
      completeWalkout(false, Boolean(stageRef?.current?.scene));
    }, effectiveTotalMs + 600);

    const activeScene = stageRef?.current?.scene ?? fallbackStageRef.current?.scene ?? null;
    const hasStickers =
      (Array.isArray(card.stickers) && card.stickers.length > 0) || Boolean(card.serial_number);
    const pocTape = pocTapeOverride ?? userCardToPocTape(card, { isNew: !card.watched_at });

    sound.walkoutBlackout(rMeta.rank, isGodPack);

    if (activeScene) {
      void activeScene
        .playWalkoutReveal(pocTape, {
          totalMs: effectiveTotalMs,
          isGodPack,
          deferStickers: hasStickers,
          onPhaseChange: (nextPhase, info) => {
            if (finishedRef.current) return;
            setPhase(nextPhase);

            if (nextPhase === 'tier') {
              sound.walkoutClueHit(1, rMeta.rank, isGodPack);
              triggerSmoothBloom(280);
            } else if (nextPhase === 'archetype') {
              sound.walkoutClueHit(2, rMeta.rank, isGodPack);
            } else if (nextPhase === 'creator') {
              sound.walkoutClueHit(3, rMeta.rank, isGodPack);
              if (info.riserSec && !reducedMotion) {
                sound.walkoutRiser(info.riserSec, rMeta.rank);
              }
            } else if (nextPhase === 'reveal') {
              sound.walkoutClimax(rMeta.rank, isGodPack);
              triggerSmoothBloom(rarity === 'iconic' ? 520 : 320);
            }
          },
        })
        .then((res) => {
          if (!res?.cancelled && !finishedRef.current) {
            completeWalkout(Boolean(res?.skipped), Boolean(stageRef?.current?.scene));
          }
        });
    }

    return () => {
      window.clearTimeout(skipTimer);
      window.clearTimeout(bloomTimer);
      window.clearTimeout(failsafeTimer);
      sound.stopWalkoutAudio();
    };
  }, [
    card,
    completeWalkout,
    effectiveTotalMs,
    fastMode,
    immediateSkip,
    isGodPack,
    nonSkippableFirstIconic,
    pocTapeOverride,
    rMeta.rank,
    rarity,
    reducedMotion,
    stageRef,
  ]);

  const tierRevealed = phase !== 'blackout';
  const archetypeRevealed = phase === 'archetype' || phase === 'creator' || phase === 'reveal';
  const creatorRevealed = phase === 'creator' || phase === 'reveal';
  const titleRevealed = phase === 'reveal';

  const accentHex = isGodPack ? '#FFD43B' : rMeta.glowHex;
  const thumbUrl = card.short.thumbnail_url || `https://i.ytimg.com/vi/${card.video_id}/hqdefault.jpg`;

  return (
    <>
      {/* LAYER 1 (z-index 62): Dark Stadium Arena Atmosphere + Veiled 9:16 Short Projection BEHIND 3D WebGL Stage */}
      <div
        className={`walkout-backdrop-layer tier-${rarity}${isGodPack ? ' is-god' : ''}${
          tierRevealed ? ' is-lit' : ''
        }${titleRevealed ? ' is-revealed' : ''}`}
        style={{ '--walkout-accent': accentHex, '--walkout-theme': themeInfo.color } as React.CSSProperties}
        aria-hidden="true"
      >
        <div className="walkout-short-projection">
          <img className="walkout-short-thumb" src={thumbUrl} alt="" />
          <div className="walkout-short-scanlines" />
        </div>

        {/* Single smooth cinema bloom wash (WCAG 2.3.1 safe: zero rapid strobing) */}
        <div className={`walkout-bloom-wash${bloomActive ? ' active' : ''}${rarity === 'iconic' ? ' iconic' : ''}`} />
        <div className="walkout-vignette" />
      </div>

      {/* Standalone 3D Stage Fallback (only mounted if caller did not share a StudioStage3D ref) */}
      {usingFallbackStage && (
        <div className="walkout-stage-fallback">
          <StudioStage3D ref={fallbackStageRef} fullStage reducedMotion={reducedMotion} />
        </div>
      )}

      {/* LAYER 3 (z-index 70): Tactile FUT × MemeMasters Walkout HUD IN FRONT OF 3D WebGL Stage */}
      <div
        className={`walkout-hud-layer${titleRevealed ? ' is-revealed' : ''}`}
        style={{ '--walkout-accent': accentHex, '--walkout-theme': themeInfo.color } as React.CSSProperties}
        aria-live="assertive"
      >
        {/* Top Cinema Bar */}
        <header className="walkout-top-bar">
          <div className={`walkout-crest${tierRevealed ? ' is-lit' : ''}`}>
            <span className="walkout-crest-dot" aria-hidden="true" />
            <span>
              {!tierRevealed
                ? 'WALKOUT'
                : isGodPack
                  ? `★ GOD PACK · ${rarityInfo.name.toUpperCase()} ★`
                  : `${rarityInfo.name.toUpperCase()} WALKOUT`}
            </span>
          </div>

          {canSkip && !nonSkippableFirstIconic ? (
            <button type="button" className="walkout-skip-btn" onClick={handleSkip}>
              SKIP
            </button>
          ) : nonSkippableFirstIconic ? (
            <span className="walkout-first-pill">1ST ICONIC</span>
          ) : null}
        </header>

        {/* Center Spacer — 100% unobstructed for the full-screen 3D Cassette & Spotlights */}
        <div className="walkout-stage-window" aria-hidden="true" />

        {/* Bottom Deck: Progressive 3-Clue FUT Strip -> Grand Reveal Plaque */}
        <footer className="walkout-bottom-deck">
          <div className="walkout-clue-grid" role="group" aria-label="Progressive cassette clues">
            {/* CLUE 1: RARITY TIER */}
            <div className={`walkout-clue-card${tierRevealed ? ' is-locked' : ''}`}>
              <span className="walkout-clue-kicker">SHELL</span>
              <span className="walkout-clue-val accent">
                {tierRevealed ? `${rMeta.code} · ${rMeta.name}` : '—'}
              </span>
            </div>

            {/* CLUE 2: ARCHETYPE ("FUT NATION") */}
            <div className={`walkout-clue-card theme${archetypeRevealed ? ' is-locked' : ''}`}>
              <span className="walkout-clue-kicker">ARCHETYPE</span>
              <span className="walkout-clue-val">
                {archetypeRevealed ? (
                  <>
                    <span className="walkout-theme-pip" aria-hidden="true" />
                    <span>{themeInfo.short}</span>
                  </>
                ) : (
                  '—'
                )}
              </span>
            </div>

            {/* CLUE 3: CREATOR & VIEWS ("FUT CLUB") */}
            <div className={`walkout-clue-card${creatorRevealed ? ' is-locked' : ''}`}>
              <span className="walkout-clue-kicker">CREATOR</span>
              <span className="walkout-clue-val">{creatorRevealed ? creatorHandle : '—'}</span>
            </div>
          </div>

          {titleRevealed && (
            <div className="walkout-climax-plaque">
              <div className="walkout-paper-strip">
                <span className="walkout-paper-title">{card.short.clean_title}</span>
                <span className="walkout-paper-meta">
                  {viewsFormatted} VIEWS{card.short.tag ? ` · ${card.short.tag}` : ''}
                </span>
              </div>
              {(card.is_first_pull || card.owner_rank || serialBadge) && (
                <div className="walkout-prestige-row">
                  {card.is_first_pull && <span className="walkout-prestige-chip gold">★ FIRST PULL</span>}
                  {card.owner_rank && <span className="walkout-prestige-chip">OWNER #{card.owner_rank}</span>}
                  {serialBadge && <span className="walkout-prestige-chip gold">{serialBadge}</span>}
                </div>
              )}
            </div>
          )}
        </footer>
      </div>
    </>
  );
}
