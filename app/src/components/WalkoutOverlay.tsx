import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ARCHETYPE_META,
  HOLO_LABELS,
  normalizeRarity,
  normalizeTheme,
  RARITY_LABELS,
  userCardToPocTape,
} from '../api/cardMapper';
import type { UserCard } from '../api/types';
import { RARITIES } from '../poc/catalog.js';
import {
  formatCountryNameFr,
  formatDirectorsShort,
  formatFilmRuntime,
  getCaseRevealRuleText,
  getCaseTier,
  resolveFilmGenres,
  resolveTmdbPosterUrl,
} from '../poc/cinemaMeta.js';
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
 * Cinema 3D Progressive Walkout (Manifeste §7 & EPIC-03 E3-S5/S6):
 *  - Triggered on Legendary+ AND on high gameplay value (Gold/Glitch case, >=2 stickers, or Epic+ sticker)
 *  - Progressive cinema clues: COQUE / IMPACT -> GENRE -> RÉALISATION -> TITRE DU FILM
 *  - Lexique français M§1.1 (zero Shorts `VIEWS` / `ARCHETYPE` / `CREATOR` labels)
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

  const caseTier = card.case_tier ?? getCaseTier(card.holo_variant);
  const caseLabel =
    card.case_impact?.display_name || HOLO_LABELS[card.holo_variant]?.name || 'Standard';
  const caseRule = card.case_impact?.rule_text || getCaseRevealRuleText(card.holo_variant);
  const bonusStickers = useMemo(
    () =>
      (card.sticker_impacts && card.sticker_impacts.length > 0
        ? card.sticker_impacts.filter((s) => !s.is_decorative)
        : (card.stickers || []).filter((s) => s.id !== 'god_pull')),
    [card.sticker_impacts, card.stickers],
  );
  const isValueWalkout = rMeta.rank < 4 && (card.walkout_triggered || caseTier >= 3 || bonusStickers.length >= 1);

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

  const genres = useMemo(
    () => resolveFilmGenres({ genres: card.short.genres, theme: card.short.theme }),
    [card.short.genres, card.short.theme],
  );
  const primaryGenre = genres[0];
  const directorsLabel =
    formatDirectorsShort({
      directors: card.short.directors,
      director: card.short.director || card.short.channel_title,
    }) || card.short.channel_title;
  const countryCode = Array.isArray(card.short.origin_country)
    ? card.short.origin_country[0]
    : card.short.origin_country;
  const countryLabel = countryCode ? formatCountryNameFr(countryCode) : '';
  const runtimeLabel = formatFilmRuntime(card.short.runtime_minutes ?? null);
  const cinemaMetaLine = [
    card.short.release_year ? String(card.short.release_year) : null,
    countryLabel || null,
    runtimeLabel || null,
  ]
    .filter(Boolean)
    .join(' · ');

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

    const failsafeTimer = window.setTimeout(() => {
      completeWalkout(false, Boolean(stageRef?.current?.scene));
    }, effectiveTotalMs + 600);

    const activeScene = stageRef?.current?.scene ?? fallbackStageRef.current?.scene ?? null;
    const hasStickers =
      (Array.isArray(card.stickers) && card.stickers.length > 0) || Boolean(card.serial_number);
    const pocTape = pocTapeOverride ?? userCardToPocTape(card, { isNew: !card.watched_at });
    const audioRank = Math.max(rMeta.rank, isValueWalkout ? 4 : rMeta.rank);

    sound.walkoutBlackout(audioRank, isGodPack);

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
              sound.walkoutClueHit(1, audioRank, isGodPack);
              triggerSmoothBloom(280);
            } else if (nextPhase === 'archetype') {
              sound.walkoutClueHit(2, audioRank, isGodPack);
            } else if (nextPhase === 'creator') {
              sound.walkoutClueHit(3, audioRank, isGodPack);
              if (info.riserSec && !reducedMotion) {
                sound.walkoutRiser(info.riserSec, audioRank);
              }
            } else if (nextPhase === 'reveal') {
              sound.walkoutClimax(audioRank, isGodPack);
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
    isValueWalkout,
    nonSkippableFirstIconic,
    pocTapeOverride,
    rMeta.rank,
    rarity,
    reducedMotion,
    stageRef,
  ]);

  const tierRevealed = phase !== 'blackout';
  const genreRevealed = phase === 'archetype' || phase === 'creator' || phase === 'reveal';
  const directorRevealed = phase === 'creator' || phase === 'reveal';
  const titleRevealed = phase === 'reveal';

  const accentHex = isGodPack
    ? 'var(--yellow)'
    : isValueWalkout && caseTier >= 3
      ? 'var(--yellow)'
      : rMeta.glowHex;
  const genreAccent = primaryGenre?.bg || themeInfo.color;
  const posterUrl =
    resolveTmdbPosterUrl(card.short.poster_path) ||
    card.short.thumbnail_url ||
    `https://i.ytimg.com/vi/${card.video_id}/hqdefault.jpg`;

  const crestText = (() => {
    if (!tierRevealed) return 'WALKOUT';
    if (isGodPack) return `★ GOD PACK · ${rarityInfo.name.toUpperCase()} ★`;
    if (isValueWalkout) {
      if (card.walkout_reason === 'case_tier' || caseTier >= 3) {
        return `★ WALKOUT IMPACT · BOÎTIER ${caseLabel.toUpperCase()} ★`;
      }
      if (card.walkout_reason === 'multi_stickers' || bonusStickers.length >= 2) {
        return `★ WALKOUT IMPACT · ${bonusStickers.length} STICKERS BONUS ★`;
      }
      return '★ WALKOUT IMPACT · STICKER RARE ★';
    }
    return `WALKOUT · ${rarityInfo.name.toUpperCase()}`;
  })();

  return (
    <>
      <div
        className={`walkout-backdrop-layer tier-${rarity}${isGodPack ? ' is-god' : ''}${
          tierRevealed ? ' is-lit' : ''
        }${titleRevealed ? ' is-revealed' : ''}`}
        style={{ '--walkout-accent': accentHex, '--walkout-theme': genreAccent } as React.CSSProperties}
        aria-hidden="true"
      >
        <div className="walkout-short-projection">
          <img className="walkout-short-thumb" src={posterUrl} alt="" />
          <div className="walkout-short-scanlines" />
        </div>

        <div className={`walkout-bloom-wash${bloomActive ? ' active' : ''}${rarity === 'iconic' ? ' iconic' : ''}`} />
        <div className="walkout-vignette" />
      </div>

      {usingFallbackStage && (
        <div className="walkout-stage-fallback">
          <StudioStage3D ref={fallbackStageRef} fullStage reducedMotion={reducedMotion} />
        </div>
      )}

      <div
        className={`walkout-hud-layer${titleRevealed ? ' is-revealed' : ''}`}
        style={{ '--walkout-accent': accentHex, '--walkout-theme': genreAccent } as React.CSSProperties}
        aria-live="assertive"
      >
        <header className="walkout-top-bar">
          <div className={`walkout-crest${tierRevealed ? ' is-lit' : ''}`}>
            <span className="walkout-crest-dot" aria-hidden="true" />
            <span>{crestText}</span>
          </div>

          {canSkip && !nonSkippableFirstIconic ? (
            <button type="button" className="walkout-skip-btn" onClick={handleSkip}>
              PASSER
            </button>
          ) : nonSkippableFirstIconic ? (
            <span className="walkout-first-pill">1RE ICONIC</span>
          ) : null}
        </header>

        <div className="walkout-stage-window" aria-hidden="true" />

        <footer className="walkout-bottom-deck">
          <div className="walkout-clue-grid" role="group" aria-label="Indices progressifs du film">
            {/* INDICE 1 : COQUE / IMPACT */}
            <div className={`walkout-clue-card${tierRevealed ? ' is-locked' : ''}`}>
              <span className="walkout-clue-kicker">{isValueWalkout ? 'IMPACT' : 'COQUE'}</span>
              <span className="walkout-clue-val accent">
                {tierRevealed
                  ? isValueWalkout && caseTier >= 3
                    ? `${caseLabel.toUpperCase()} · ${rMeta.code}`
                    : `${rMeta.code} · ${rMeta.name}`
                  : '—'}
              </span>
            </div>

            {/* INDICE 2 : GENRE */}
            <div className={`walkout-clue-card theme${genreRevealed ? ' is-locked' : ''}`}>
              <span className="walkout-clue-kicker">GENRE</span>
              <span className="walkout-clue-val">
                {genreRevealed ? (
                  <>
                    <span className="walkout-theme-pip" aria-hidden="true" />
                    <span>{primaryGenre ? primaryGenre.name.toUpperCase() : themeInfo.short}</span>
                  </>
                ) : (
                  '—'
                )}
              </span>
            </div>

            {/* INDICE 3 : RÉALISATION */}
            <div className={`walkout-clue-card${directorRevealed ? ' is-locked' : ''}`}>
              <span className="walkout-clue-kicker">RÉALISATION</span>
              <span className="walkout-clue-val">{directorRevealed ? directorsLabel : '—'}</span>
            </div>
          </div>

          {titleRevealed && (
            <div className="walkout-climax-plaque">
              <div className="walkout-paper-strip">
                <span className="walkout-paper-title">{card.short.clean_title}</span>
                {cinemaMetaLine && <span className="walkout-paper-meta">{cinemaMetaLine}</span>}
              </div>
              {(caseRule || bonusStickers.length > 0 || serialBadge) && (
                <div className="walkout-prestige-row">
                  {caseRule && <span className="walkout-prestige-chip gold">{caseLabel} · {caseRule}</span>}
                  {bonusStickers.length > 0 && (
                    <span className="walkout-prestige-chip">
                      {bonusStickers.length} STICKER{bonusStickers.length > 1 ? 'S' : ''} BONUS
                    </span>
                  )}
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
