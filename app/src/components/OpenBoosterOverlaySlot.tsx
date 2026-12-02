import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { rarityRank } from '../api/cardMapper';
import type { BoosterOpening, StickerDropItem, UserCard } from '../api/types';
import { useApp } from '../context/AppContext';
import { STICKER_CATALOG } from '../poc/catalog.js';
import { createSingleStickerTexture } from '../poc/scene/CassetteTextures.js';
import { trackEvent } from '../utils/analytics';
import { hasSeenPostTutoHint, markPostTutoHintSeen, POST_TUTO_HINT_COPY } from '../utils/postTutoHints';
import { Coach, KeyLink, LcdChip, LockIcon, Sheet, StepBar, TextButton } from './ui';
import { rarityName } from './ui/rarity';
import {
  clearTutorialStage,
  getTutorialStage,
  hasPlayedFirstTape,
  markPlayedFirstTape,
  type TutorialStage,
} from './ui/onboarding/tutorialStage';
import s from './OpenBoosterOverlaySlot.module.css';

export type GuidedStopId = 'A' | 'B' | 'C' | 'D' | 'E';

export interface OpenBoosterOverlayContext {
  /** Query param `?from=tutorial` or embedded tutorial mode. */
  fromTutorial: boolean;
  /** Current booster type query param (e.g. 'global', 'theme:humor'). */
  boosterType: string;
  /** Current unboxing phase. */
  screen: 'ready' | 'opening' | 'god_showcase' | 'recap' | 'playing';
  /** 2-step 3D inspection state for the selected cassette. */
  inspectStage: 'in_case' | 'transitioning' | 'out_of_case';
  /** Raw opening response once fetched. */
  opening: BoosterOpening | null;
  /** Pulled cards sorted in ascending rarity order (climax at index 4). */
  packCards: UserCard[];
  /** Highest-rarity card in the pack (index 4), or null before opening. */
  bestCard: UserCard | null;
  /** Per-slot reveal flags (length 5). */
  revealed: boolean[];
  /** Number of slots revealed so far (0..5). */
  revealedCount: number;
  /** True once all 5 slots have been revealed. */
  allRevealed: boolean;
  /** Currently inspected slot index (-1 if none). */
  selectedIdx: number;
  /** Currently inspected card, if any. */
  activeCard: UserCard | null;
  /** True while WalkoutOverlay is active (never show hints or pc-rappel while true!). */
  walkoutActive: boolean;
  /** True while a 3-stage reveal is currently playing. */
  revealing: boolean;
  /** Current step of the 3-stage reveal, or null when idle. */
  revealStep: 'cassette' | 'case' | 'stickers' | null;
  /** Current guided tutorial pause (A..E) on Tape 1 of Pack #1, or null. */
  guidedStop: GuidedStopId | null;
  /** Advances the current guided pause (A -> B -> C -> D -> E -> inspect). */
  advanceGuidedStop: () => void;
  /** Aborts the guided pause cleanly when SKIP is pressed. */
  skipGuidedStop: () => void;
  /** True when the browser blocked unmuted autoplay inside CamcorderPlayer. */
  camSoundBlocked: boolean;
  /** True once 1 full Short loop completed or 15s elapsed in CamcorderPlayer. */
  camEjectReady: boolean;
  /** Card IDs watched during this opening session. */
  watchedIds: ReadonlySet<string>;
  /** Card IDs recycled during this opening session. */
  recycledIds: ReadonlySet<string>;
  /** Trigger exit back to caller route. */
  exit: () => void;
}

/**
 * UI layer on top of OpenBoosterPage:
 *  - Tutorial v2 (Steps 1–3: guided first reveal A..E, playback coaching, Reveal the rest, Pick your pack)
 *  - Post-tutorial one-time discovery bubbles (Day One)
 *  - Guest reminder sheet (pc-rappel) after a big pull, never during a walkout.
 */
export function OpenBoosterOverlaySlot(props: OpenBoosterOverlayContext): React.ReactElement | null {
  if (props.fromTutorial) return <TutorialOverlay {...props} />;
  return (
    <>
      <DayOnePostTutoBubble {...props} />
      <GuestReminder {...props} />
    </>
  );
}

const t = (target: string) => `[data-tuto-target="${target}"]`;

/* ==========================================================================
   Sticker Frieze data & thumbnail cache for Pause E
   ========================================================================== */

const TIER_COLORS: Record<string, string> = {
  common: '#9EA4B0',
  uncommon: '#3FE08C',
  rare: '#4E8EFF',
  epic: '#B27AFF',
  legendary: '#FFD43B',
  mythic: '#FF4D79',
};

const TIER_CODES: Record<string, string> = {
  common: 'C',
  uncommon: 'U',
  rare: 'R',
  epic: 'E',
  legendary: 'L',
  mythic: 'M',
};

const friezeArtCache = new Map<string, string>();
function getFriezeStickerArt(code: string): string {
  const cached = friezeArtCache.get(code);
  if (cached !== undefined) return cached;
  let url = '';
  try {
    const tex = createSingleStickerTexture(code) as { image?: HTMLCanvasElement; dispose?: () => void };
    url = tex.image?.toDataURL('image/png') || '';
    tex.dispose?.();
  } catch {
    url = '';
  }
  friezeArtCache.set(code, url);
  return url;
}

interface FriezeGroup {
  key: string;
  label: string;
  items: Array<{
    code: string;
    name: string;
    rarity: string | null;
    revealArt: boolean;
    dropRate: number;
  }>;
}

function buildFriezeGroups(apiStickers: StickerDropItem[]): FriezeGroup[] {
  const source: StickerDropItem[] =
    apiStickers.length > 0
      ? apiStickers
      : Object.values(STICKER_CATALOG as Record<string, { id: string; name: string; poolType: string; category?: string; rarity: string; dropRate: number }>).map(
          (item) => ({
            code: item.id,
            name: item.name,
            pool_type: item.poolType,
            collection: item.category === 'founder' ? 'founder' : item.poolType === 'permanent' ? 'permanent' : item.poolType === 'seasonal' ? 'seasonal' : 'conditional',
            rarity: item.rarity as StickerDropItem['rarity'],
            drop_rate: item.dropRate,
            condition_code: null,
            starts_at: null,
            ends_at: null,
            recycle_bonus: 0,
            is_active: item.poolType === 'permanent' || item.category === 'founder',
            is_live: item.poolType === 'permanent' || item.category === 'founder',
          }),
        );

  const live = source.filter((item) => item.is_live && item.pool_type !== 'conditional');
  const order: Array<[string, string]> = [
    ['permanent', 'PERMANENT'],
    ['founder', 'FOUNDER'],
    ['seasonal', 'SEASONAL'],
  ];

  const rankOf = (r: string | null) =>
    r ? ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'].indexOf(r) : 99;

  const groups: FriezeGroup[] = [];
  for (const [colKey, label] of order) {
    const colItems = live
      .filter((i) => i.collection === colKey)
      .sort((a, b) => rankOf(a.rarity) - rankOf(b.rarity));
    if (colItems.length === 0) continue;

    // Show a curated slice per collection: a couple of visible Commons + silhouettes of higher tiers
    const commons = colItems.filter((i) => i.rarity === 'common').slice(0, colKey === 'permanent' ? 3 : 2);
    const rares = colItems.filter((i) => i.rarity !== 'common');
    const sampleRares: StickerDropItem[] = [];
    const seenTiers = new Set<string>();
    for (const r of rares) {
      const k = r.rarity || 'seasonal';
      if (!seenTiers.has(k)) {
        seenTiers.add(k);
        sampleRares.push(r);
      }
      if (sampleRares.length >= (colKey === 'permanent' ? 3 : 2)) break;
    }

    const picked = [...commons, ...sampleRares].map((item) => ({
      code: item.code,
      name: item.name,
      rarity: item.rarity,
      revealArt: item.rarity === 'common',
      dropRate: item.drop_rate,
    }));

    if (picked.length > 0) {
      groups.push({ key: colKey, label, items: picked });
    }
  }
  return groups;
}

/* ==========================================================================
   Guided First Reveal Overlay (Stops A..E)
   ========================================================================== */

const GUIDED_SHELL_BAND: Array<{ code: string; bg?: string; fg?: string; current?: boolean }> = [
  { code: 'C', bg: 'linear-gradient(90deg, #6F737B 0%, #8A8E96 45%, #6F737B 100%)', fg: '#F2EEE2', current: true },
  { code: 'U', bg: 'linear-gradient(90deg, #1A8F52 0%, #24B46A 45%, #1A8F52 100%)', fg: '#F2EEE2' },
  { code: 'R', bg: 'linear-gradient(90deg, #2C5BC9 0%, #3D7BFF 45%, #2C5BC9 100%)', fg: '#F2EEE2' },
  { code: 'E', bg: 'linear-gradient(90deg, #6E3FCB 0%, #9B5CFF 45%, #6E3FCB 100%)', fg: '#F2EEE2' },
  { code: '?' },
  { code: '?' },
  { code: '?' },
];

const GUIDED_FINISHES = [
  { name: 'STANDARD', min: 'ALL TAPES', active: true },
  { name: 'FOIL', min: 'RARE+', active: false },
  { name: 'PRISMA', min: 'EPIC+', active: false },
  { name: 'GOLD', min: 'LEGENDARY+', active: false },
];

const STOP_COPY: Record<GuidedStopId, { bubble: string; banner: string; pills: ['active' | 'done' | 'todo', 'active' | 'done' | 'todo', 'active' | 'done' | 'todo'] }> = {
  A: {
    bubble: 'Shell color = rarity. Seven levels. This one: Common.',
    banner: 'CASSETTE · COMMON',
    pills: ['active', 'todo', 'todo'],
  },
  B: {
    bubble: 'The case is the finish. Some are rare.',
    banner: 'CASE · ?',
    pills: ['done', 'active', 'todo'],
  },
  C: {
    bubble: 'Standard. Shiny cases start at Rare.',
    banner: 'CASE · STANDARD',
    pills: ['done', 'active', 'todo'],
  },
  D: {
    bubble: 'Stickers come last. This one marks your first tape.',
    banner: '+ STICKER · FIRST TAPE',
    pills: ['done', 'done', 'active'],
  },
  E: {
    bubble: 'Up to 3 per case. Sets and rarities vary.',
    banner: '+ STICKER · FIRST TAPE',
    pills: ['done', 'done', 'active'],
  },
};

function GuidedPauseOverlay({
  stop,
  staticFrieze,
  friezeGroups,
  onAdvance,
}: {
  stop: GuidedStopId;
  staticFrieze: boolean;
  friezeGroups: FriezeGroup[];
  onAdvance: () => void;
}) {
  const meta = STOP_COPY[stop];
  const pillLabels = ['1 · RARITY', '2 · CASE', '3 · STICKERS'];

  const renderFriezeSets = (suffix: string) =>
    friezeGroups.map((g) => (
      <div key={`${g.key}-${suffix}`} className={s.friezeGroup}>
        <span className={s.friezeGroupTitle}>{g.label}</span>
        <div className={s.friezeItems}>
          {g.items.map((item) => {
            const art = item.revealArt ? getFriezeStickerArt(item.code) : '';
            const color = item.rarity ? TIER_COLORS[item.rarity] || '#9EA4B0' : '#6B6E76';
            const tierLabel = item.rarity
              ? TIER_CODES[item.rarity] || 'C'
              : `${(item.dropRate * 100).toFixed(1).replace(/\.0$/, '')}%`;
            return (
              <div key={`${item.code}-${suffix}`} className={s.friezeItem}>
                <div className={s.friezeArt}>
                  {art ? (
                    <img src={art} alt={item.name} />
                  ) : (
                    <span className={s.friezeGhost} aria-hidden="true">
                      ?
                    </span>
                  )}
                </div>
                <span className={s.friezeTier} style={{ color }}>
                  {item.rarity && <span className={s.friezeDot} style={{ background: color }} aria-hidden="true" />}
                  {tierLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    ));

  return (
    <div
      className={s.guidedLayer}
      role="button"
      tabIndex={0}
      aria-label={`${meta.bubble} Tap to continue.`}
      onClick={onAdvance}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onAdvance();
        }
      }}
    >
      <div className={s.subPills} aria-hidden="true">
        {meta.pills.map((state, i) => (
          <span
            key={pillLabels[i]}
            className={[
              s.subPill,
              state === 'active' ? s.subPillActive : state === 'done' ? s.subPillDone : '',
            ].join(' ')}
          >
            {pillLabels[i]}
          </span>
        ))}
      </div>

      <div className={s.guidedBottom}>
        {stop === 'E' && friezeGroups.length > 0 && (
          <div className={s.friezeWrap} aria-label="Active sticker sets">
            <div className={[s.friezeViewport, staticFrieze ? s.friezeViewportStatic : ''].join(' ')}>
              <div className={[s.friezeTrack, staticFrieze ? s.friezeTrackStatic : ''].join(' ')}>
                {renderFriezeSets('a')}
                {!staticFrieze && renderFriezeSets('b')}
              </div>
            </div>
            <span className={s.friezeLegend}>C · U · R · E · L · M</span>
          </div>
        )}

        <div className={s.guidedBubble} role="note">
          {meta.bubble}
        </div>

        {stop === 'A' && (
          <div className={s.rarityBox} aria-label="Seven rarity levels, Common highlighted">
            <span className={s.rarityLabel}>7 RARITIES</span>
            <div className={s.rarityRow}>
              {GUIDED_SHELL_BAND.map((item, i) => (
                <span
                  key={`${item.code}-${i}`}
                  className={[
                    s.rarityCell,
                    item.bg ? '' : s.rarityHidden,
                    item.current ? s.rarityCurrent : '',
                  ].join(' ')}
                  style={item.bg ? { background: item.bg, color: item.fg } : undefined}
                >
                  {item.code}
                </span>
              ))}
            </div>
          </div>
        )}

        {stop === 'C' && (
          <div className={s.finishRow} aria-label="Case finishes and minimum rarity">
            {GUIDED_FINISHES.map((fin) => (
              <div
                key={fin.name}
                className={[s.finishTile, fin.active ? s.finishTileActive : ''].join(' ')}
              >
                <span className={s.finishName}>{fin.name}</span>
                <span className={s.finishMin}>{fin.min}</span>
              </div>
            ))}
          </div>
        )}

        {stop === 'D' && (
          <div className={s.slotsWidget} aria-label="Stickers 1 of 3">
            <div className={s.slotsRow} aria-hidden="true">
              <span className={s.slotFilled} />
              <span className={s.slotEmpty} />
              <span className={s.slotEmpty} />
            </div>
            <span className={s.slotsChip}>STICKERS 1/3</span>
          </div>
        )}

        <span className={s.guidedBanner}>{meta.banner}</span>
        <span className={s.tapPrompt}>TAP TO CONTINUE</span>
      </div>
    </div>
  );
}

/* ==========================================================================
   Main Tutorial v2 Overlay (Steps 1, 2, 3)
   ========================================================================== */

function TutorialOverlay(ctx: OpenBoosterOverlayContext) {
  const navigate = useNavigate();
  const { user, prefs, refreshAll, showToast } = useApp();
  const [stage] = useState<TutorialStage>(getTutorialStage);
  const [playedFirst, setPlayedFirst] = useState<boolean>(hasPlayedFirstTape);
  const [apiStickers, setApiStickers] = useState<StickerDropItem[]>([]);
  const [tape5FoilCallout, setTape5FoilCallout] = useState(false);

  const stepTrackedRef = useRef<Set<number>>(new Set());
  const tape5TimerRef = useRef<number | undefined>(undefined);

  // Preload sticker drop table for Pause E frieze
  useEffect(() => {
    if (stage !== 'pack1') return;
    let active = true;
    api
      .getStickerDropTable()
      .then((rows) => {
        if (active) setApiStickers(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [stage]);

  const friezeGroups = useMemo(() => buildFriezeGroups(apiStickers), [apiStickers]);

  // Reset playedFirst if a fresh scripted Pack #1 was just opened (e.g. after account reset)
  useEffect(() => {
    if (ctx.opening?.tutorial_pack_number === 1 && ctx.watchedIds.size === 0 && playedFirst) {
      setPlayedFirst(false);
    }
  }, [ctx.opening?.opening_id, ctx.opening?.tutorial_pack_number, ctx.watchedIds.size, playedFirst]);

  // Mark Tape 1 played as soon as the player ejects from the Camcorder on Pack 1
  useEffect(() => {
    if (stage === 'pack1' && !playedFirst && ctx.watchedIds.size > 0 && ctx.screen === 'recap') {
      markPlayedFirstTape();
      setPlayedFirst(true);
    }
  }, [stage, playedFirst, ctx.watchedIds, ctx.screen]);

  // Track Step 1 & Step 2 views once each
  const currentStep = stage === 'pack2' ? 3 : playedFirst ? 2 : 1;
  const currentTitle =
    currentStep === 1 ? 'YOUR FIRST TAPE' : currentStep === 2 ? 'REVEAL THE REST' : 'PICK YOUR PACK';

  useEffect(() => {
    if (stepTrackedRef.current.has(currentStep)) return;
    stepTrackedRef.current.add(currentStep);
    const name =
      currentStep === 1 ? 'your_first_tape' : currentStep === 2 ? 'reveal_the_rest' : 'pick_your_pack';
    trackEvent('tuto_step_view', { step: currentStep, name });
  }, [currentStep]);

  // Tape 5 (Rare Foil) promise callout: "Told you: Foil." during case close, without pausing
  useEffect(() => {
    if (stage !== 'pack1' || !playedFirst) return;
    if (ctx.selectedIdx === 4 && ctx.revealStep === 'case') {
      setTape5FoilCallout(true);
      window.clearTimeout(tape5TimerRef.current);
      tape5TimerRef.current = window.setTimeout(() => setTape5FoilCallout(false), 4200);
    }
  }, [stage, playedFirst, ctx.selectedIdx, ctx.revealStep]);

  useEffect(() => {
    return () => window.clearTimeout(tape5TimerRef.current);
  }, []);

  const skipping = useRef(false);
  const skip = async () => {
    if (skipping.current) return;
    skipping.current = true;
    trackEvent('tuto_skip', { step: currentStep, stop: ctx.guidedStop });
    trackEvent('tuto_complete', { skipped: true });
    ctx.skipGuidedStop();
    try {
      if (user && !user.tutorial_completed) {
        await api.completeTutorial();
        await refreshAll();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not skip the tutorial');
    }
    clearTutorialStage();
    navigate('/', { replace: true });
  };

  if (ctx.walkoutActive) return null;

  // Guided pauses A..E on Tape 1 of Pack #1
  if (ctx.guidedStop) {
    return (
      <>
        <StepBar step={1} title="YOUR FIRST TAPE" onSkip={skip} />
        <GuidedPauseOverlay
          stop={ctx.guidedStop}
          staticFrieze={Boolean(prefs.reduced_motion || prefs.fast_mode)}
          friezeGroups={friezeGroups}
          onAdvance={ctx.advanceGuidedStop}
        />
      </>
    );
  }

  // Compute Step 1 / Step 2 / Step 3 coach spotlight
  let coachTarget: string | null = null;
  let coachText: string | null = null;

  if (stage === 'pack1') {
    if (ctx.screen === 'ready') {
      coachTarget = t('eject-pack');
      coachText = 'Hit the latch. The rarest tape always comes out last.';
    } else if (ctx.screen === 'playing' && !playedFirst) {
      if (ctx.camSoundBlocked) {
        coachTarget = t('cam-sound');
        coachText = 'Tap for sound.';
      } else if (ctx.camEjectReady) {
        coachTarget = t('cam-eject');
        coachText = "Eject when you're done. Four tapes left.";
      }
    } else if (ctx.screen === 'recap' && !ctx.revealing) {
      if (!playedFirst) {
        if (ctx.revealedCount === 0) {
          coachTarget = t('reveal-next');
          coachText = 'Reveal your first tape.';
        } else if (ctx.activeCard && ctx.inspectStage === 'in_case') {
          coachTarget = t('open-case-or-play');
          coachText = 'Open the case.';
        } else if (ctx.activeCard && ctx.inspectStage === 'out_of_case') {
          coachTarget = t('open-case-or-play');
          coachText = "Press play. It's a real Short.";
        }
      } else if (ctx.revealedCount === 1 && !ctx.allRevealed) {
        coachTarget = t('reveal-next');
        coachText = 'Four to go. The rarest is last.';
      }
    }
  } else if (stage === 'pack2') {
    if (ctx.screen === 'ready') {
      coachTarget = t('eject-pack');
      coachText = 'Open your pack. One Epic is inside.';
    }
  }

  return (
    <>
      <StepBar step={currentStep} title={currentTitle} onSkip={skip} />
      {coachText && <Coach target={coachTarget} text={coachText} />}
      {tape5FoilCallout && (
        <div className={s.floatingBubbleWrap} aria-live="polite">
          <div className={s.floatingBubbleStatic} role="note">
            <span className={s.foilCaseTag}>CASE · FOIL</span>
            <span>Told you: a Foil case!</span>
          </div>
        </div>
      )}
    </>
  );
}

/* ==========================================================================
   Post-Tutorial One-Time Bubble: Day One (Founder first pack outside tuto)
   ========================================================================== */

function DayOnePostTutoBubble(ctx: OpenBoosterOverlayContext) {
  const { user } = useApp();
  const [visible, setVisible] = useState(false);

  const hasDayOne = useMemo(() => {
    if (!ctx.activeCard || ctx.revealing || ctx.walkoutActive || ctx.screen !== 'recap') return false;
    return (ctx.activeCard.stickers || []).some((st) => st.id === 'day_one');
  }, [ctx.activeCard, ctx.revealing, ctx.walkoutActive, ctx.screen]);

  useEffect(() => {
    if (!user?.tutorial_completed || !hasDayOne) return;
    if (hasSeenPostTutoHint(user.id, 'day_one')) return;
    markPostTutoHintSeen(user.id, 'day_one');
    setVisible(true);
  }, [user?.id, user?.tutorial_completed, hasDayOne]);

  if (!visible || ctx.walkoutActive) return null;

  return (
    <div className={s.floatingBubbleWrap} aria-live="polite">
      <button
        type="button"
        className={s.floatingBubbleBtn}
        onClick={() => setVisible(false)}
      >
        {POST_TUTO_HINT_COPY.day_one}
      </button>
    </div>
  );
}

/* ==========================================================================
   Guest Reminder Sheet (pc-rappel) after big pull outside tutorial
   ========================================================================== */

const REMINDER_KEY = 'mm_guest_reminder_shown';
const REMINDER_MIN_RARITY = 'epic';

function GuestReminder(ctx: OpenBoosterOverlayContext) {
  const { user } = useApp();
  const [open, setOpen] = useState(false);

  const eligible =
    Boolean(user?.is_guest) &&
    ctx.screen === 'recap' &&
    ctx.allRevealed &&
    !ctx.walkoutActive &&
    Boolean(ctx.bestCard) &&
    rarityRank(ctx.bestCard?.current_rarity || 'common') >= rarityRank(REMINDER_MIN_RARITY);

  useEffect(() => {
    if (!eligible) return;
    let shown = false;
    try {
      shown = window.sessionStorage.getItem(REMINDER_KEY) === '1';
      window.sessionStorage.setItem(REMINDER_KEY, '1');
    } catch {
      // storage unavailable: show it anyway
    }
    if (!shown) setOpen(true);
  }, [eligible]);

  if (!ctx.bestCard) return null;

  return (
    <Sheet open={open && !ctx.walkoutActive} onClose={() => setOpen(false)} labelledBy="mm-keeper">
      <LcdChip tone="amber" dot className={s.chip}>
        GUEST CADDY · NOT SAVED
      </LcdChip>
      <h2 id="mm-keeper" className={s.title}>
        THIS ONE'S A KEEPER
      </h2>
      <p className={s.body}>
        Your {rarityName(ctx.bestCard.current_rarity)} only lives on this phone. Lose the phone, lose the tape.
      </p>
      <KeyLink to="/account" variant="alu" size="lg" block icon={<LockIcon />}>
        SAVE MY TAPES
      </KeyLink>
      <TextButton onClick={() => setOpen(false)}>Not now</TextButton>
    </Sheet>
  );
}
