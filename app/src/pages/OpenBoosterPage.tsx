// Lieu village (B3) : Le guichet
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Info, Play, Share2, Trash2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { HOLO_LABELS, normalizeRarity, RARITY_LABELS, rarityRank, userCardToPocTape } from '../api/cardMapper';
import type { BoosterOpening, BoxReward, UserCard } from '../api/types';
import { BoxSetCompleteSheet } from '../components/BoxSetCompleteSheet';
import {
  analyserRecyclageSensible,
  BobyRecycleConfirmDialog,
} from '../components/BobyRecycleConfirmDialog';
import { CamcorderPlayer } from '../components/CamcorderPlayer';
import {
  OpenBoosterOverlaySlot,
  type GuidedStopId,
  type OpenBoosterOverlayContext,
} from '../components/OpenBoosterOverlaySlot';
import { StudioStage3D, type StudioStage3DHandle } from '../components/StudioStage3D';
import { PopcornRechargeGauge } from '../components/PopcornRechargeGauge';
import { WalkoutOverlay } from '../components/WalkoutOverlay';
import {
  getTutorialStage,
  hasGuidedRevealCompleted,
  markGuidedRevealCompleted,
  resetPackGuidedFlags,
  setTutorialStage,
} from '../components/ui/onboarding/tutorialStage';
import { useApp } from '../context/AppContext';
import { usePacks } from '../hooks/usePacks';
import {
  confirmOptimisticRecycleCards,
  optimisticRecycleCards,
  prependCardsToVideothequeCache,
} from '../state/playerDataStore';
import { formatStickerRule, HOLO_META, RARITIES, STICKER_CATALOG } from '../poc/catalog.js';
import {
  formatCountryNameFr,
  formatDirectorsShort,
  formatFilmRuntime,
  getCaseRevealRuleText,
  hasPreReleaseTag,
  resolveFilmGenres,
  STICKER_FAMILIES,
  type StickerFamilyMeta,
} from '../poc/cinemaMeta.js';
type StickerFamilyId = StickerFamilyMeta['id'];
import { resolvePackSkin } from '../poc/boosterSkin.js';
import { REPLIQUES } from '../i18n/repliques';
import { sound } from '../poc/sound.js';
import { BoutonBobines, BoutonFermer, BulleBoby, Feuille, PuceActionBobines } from '../ui';
import { trackEvent } from '../utils/analytics';
import { BobyComptoir } from '../monde/BobyComptoir';
import { DecorMonde } from '../monde/DecorMonde';
import dec from './OpenBoosterDecorum.module.css';

interface RevealStageState {
  step: 'cassette' | 'case' | 'stickers';
  cassetteLabel: string;
  cassetteColor: string;
  cassetteRank: number;
  caseRevealed: boolean;
  caseLabel: string;
  caseColor: string;
  caseRank: number;
  stickersReached: boolean;
  stickerCount: number;
  stickerLanded: number;
  decorativeLanded: number;
  serialLabel: string | null;
  serialLanded: boolean;
  stickerColor: string;
  stickerRank: number;
}

function formatSerialLabel(card: Pick<UserCard, 'serial_number' | 'edition_max_supply'>): string | null {
  if (!card.serial_number) return null;
  const num = String(card.serial_number).padStart(3, '0');
  return card.edition_max_supply ? `No. ${num}/${card.edition_max_supply}` : `No. ${num}`;
}

/**
 * Manifeste §7 (07/12/2026) Walkout trigger: strictly cassette shell rarity (Legendary+).
 * Rare cases & rare stickers rely on their dedicated Stage 2 / Stage 3 3D animations instead of Walkout.
 */
function shouldTriggerWalkout(
  card: UserCard,
  thresholds?: {
    min_rarity?: string;
  },
): boolean {
  const minRar = normalizeRarity(thresholds?.min_rarity || 'legendary');
  return rarityRank(card.current_rarity) >= rarityRank(minRar);
}

/**
 * Exact POC 3D Unboxing & Ascending Reveal Experience (web/src/main.js):
 *  - Full-height 3D StudioScene (Booster Caddy -> Unboxing Cascade -> 360° 3D Cassette Inspection)
 *  - 5-Tape Tray with MASKED mystery slots ("?") — zero rarity spoiler!
 *  - Tap each "?" slot one-by-one (or press REVEAL NEXT CASE / REVEAL ALL) to inspect each tape in 3D
 *  - Authentic 2-step 3D playback choreography: OPEN CASE (slides bare tape out) -> PLAY SHORT (flips flat)
 */
export interface OpenBoosterPageProps {
  /** Optional custom overlay renderer (in addition to OpenBoosterOverlaySlot). */
  renderOverlay?: (ctx: OpenBoosterOverlayContext) => React.ReactNode;
}

export function OpenBoosterPage({ renderOverlay }: OpenBoosterPageProps = {}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const {
    boosterStatus,
    config,
    prefs,
    refreshAll,
    showToast,
    adjustShardsOptimistic,
    setShardsBalanceDirect,
  } = useApp();
  const packs = usePacks();
  const stageRef = useRef<StudioStage3DHandle>(null);

  const fromTutorial = params.get('from') === 'tutorial';
  const boosterType = params.get('type') || 'global';
  const paymentMode = (params.get('mode') || (fromTutorial ? 'bonus' : 'auto')) as
    | 'auto'
    | 'bonus'
    | 'recharge'
    | 'shards';
  const themeCount = config.themes.length || undefined;
  const packSkin = useMemo(() => resolvePackSkin(boosterType, false, themeCount), [boosterType, themeCount]);
  const lastBoosterTypeRef = useRef(boosterType);

  const [screen, setScreen] = useState<'ready' | 'opening' | 'god_showcase' | 'recap' | 'playing'>('ready');
  const [godIntroDone, setGodIntroDone] = useState(false);
  const [godCloseUp, setGodCloseUp] = useState(false);
  const pendingGodTapesRef = useRef<ReturnType<typeof userCardToPocTape>[] | null>(null);
  const [inspectStage, setInspectStage] = useState<'in_case' | 'transitioning' | 'out_of_case'>('in_case');
  const [opening, setOpening] = useState<BoosterOpening | null>(null);
  const [packCards, setPackCards] = useState<UserCard[]>([]);
  const [revealed, setRevealed] = useState<boolean[]>([false, false, false, false, false]);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [watchedIds, setWatchedIds] = useState<Set<string>>(new Set());
  const [recycledIds, setRecycledIds] = useState<Set<string>>(new Set());
  const [recycling, setRecycling] = useState(false);
  const [pendingRecycleCard, setPendingRecycleCard] = useState<UserCard | null>(null);
  const [harvestBurst, setHarvestBurst] = useState<{ id: number; amount: number; color: string } | null>(null);
  const [revealPop, setRevealPop] = useState<{
    id: number;
    text: string;
    color: string;
    dupCount?: number;
    subLine?: string;
    family?: StickerFamilyId | null;
    ruleText?: string;
    condLine?: string;
  } | null>(null);
  const [revealStage, setRevealStage] = useState<RevealStageState | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [guidedStop, setGuidedStop] = useState<GuidedStopId | null>(null);
  const [guidedActive, setGuidedActive] = useState(false);
  const [camSoundBlocked, setCamSoundBlocked] = useState(false);
  const [camEjectReady, setCamEjectReady] = useState(false);
  const guidedResolverRef = useRef<((outcome: 'advance' | 'skip') => void) | null>(null);
  const harvestTimerRef = useRef<number | undefined>(undefined);
  const revealPopTimerRef = useRef<number | undefined>(undefined);
  const revealSeqRef = useRef(0);
  const pendingRevealCardRef = useRef<UserCard | null>(null);
  const [bulleFermee, setBulleFermee] = useState(false);
  const [touchesBoby, setTouchesBoby] = useState(0);
  const [walkoutCard, setWalkoutCard] = useState<UserCard | null>(null);
  const [detailsSheetOpen, setDetailsSheetOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completeReward, setCompleteReward] = useState<BoxReward | null>(null);
  const [pendingAfterComplete, setPendingAfterComplete] = useState<'exit' | 'next_pack' | 'shop' | null>(null);
  const boxHandledOpeningRef = useRef<string | null>(null);
  const completeShownOpeningRef = useRef<string | null>(null);

  const advanceGuidedStop = useCallback(() => {
    const resolve = guidedResolverRef.current;
    if (!resolve) return;
    guidedResolverRef.current = null;
    sound.click(1.06);
    setGuidedStop(null);
    resolve('advance');
  }, []);

  const skipGuidedStop = useCallback(() => {
    const resolve = guidedResolverRef.current;
    guidedResolverRef.current = null;
    setGuidedStop(null);
    setGuidedActive(false);
    markGuidedRevealCompleted();
    resolve?.('skip');
  }, []);

  useEffect(() => {
    return () => {
      window.clearTimeout(harvestTimerRef.current);
      window.clearTimeout(revealPopTimerRef.current);
      guidedResolverRef.current?.('skip');
      guidedResolverRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (lastBoosterTypeRef.current === boosterType) return;
    lastBoosterTypeRef.current = boosterType;
    if (screen === 'ready' && stageRef.current?.scene) {
      stageRef.current.scene.showBooster({ boosterType, isGodPack: false, themeCount });
    }
  }, [boosterType, screen, themeCount]);

  const flashRevealPop = useCallback(
    (
      text: string,
      color: string,
      extra?: {
        dupCount?: number;
        subLine?: string;
        family?: StickerFamilyId | null;
        ruleText?: string;
        condLine?: string;
      },
      delayMs = 0,
    ) => {
      window.clearTimeout(revealPopTimerRef.current);
      const show = () => {
        setRevealPop({
          id: Date.now() + Math.random(),
          text,
          color,
          ...extra,
        });
      };
      if (delayMs > 0) {
        revealPopTimerRef.current = window.setTimeout(show, delayMs);
      } else {
        show();
      }
    },
    [],
  );

  const runThreeStageReveal = useCallback(
    async (card: UserCard, useGuided = false, opts?: { startAtCase?: boolean }) => {
      const scene = stageRef.current?.scene;
      if (!scene) return;
      const seq = ++revealSeqRef.current;
      const startAtCase = Boolean(opts?.startAtCase);

      const norm = normalizeRarity(card.current_rarity);
      const rMeta = (RARITIES as Record<string, { name: string; glowHex: string; rank: number }>)[norm] || RARITIES.common;
      const serialLabel = formatSerialLabel(card);
      const decorativeCount = Array.isArray(card.stickers) ? card.stickers.length : 0;
      const tape = userCardToPocTape(card, { isNew: !watchedIds.has(card.id) });
      tape.watched = watchedIds.has(card.id);
      const hasPreRelease = hasPreReleaseTag(tape);
      const hasStickers = decorativeCount > 0 || Boolean(serialLabel) || hasPreRelease;

      setRevealing(true);
      setGuidedActive(useGuided);
      setGuidedStop(null);
      setInspectStage('transitioning');
      setRevealStage({
        step: startAtCase ? 'case' : 'cassette',
        cassetteLabel: rMeta.name,
        cassetteColor: rMeta.glowHex,
        cassetteRank: rMeta.rank,
        caseRevealed: false,
        caseLabel: '?',
        caseColor: '#DCE6F5',
        caseRank: 0,
        stickersReached: false,
        stickerCount: decorativeCount + (serialLabel ? 1 : 0) + (hasPreRelease ? 1 : 0),
        stickerLanded: 0,
        decorativeLanded: 0,
        serialLabel,
        serialLanded: false,
        stickerColor: '#9EA4B0',
        stickerRank: 0,
      });

      if (!startAtCase) {
        scene.showCassette(tape, {
          direction: 0,
          rarityGlow: rMeta.glowHex,
          deferStickers: hasStickers,
          hideCase: true,
        });
      }

      const guidedOpts = useGuided
        ? {
            staticMode: Boolean(prefs.reduced_motion || prefs.fast_mode),
            onStopEnter: (stop: GuidedStopId) => {
              if (revealSeqRef.current !== seq) return;
              setGuidedStop(stop);
              trackEvent('tuto_pause_view', { stop });
            },
            waitForAdvance: () =>
              new Promise<'advance' | 'skip'>((resolve) => {
                guidedResolverRef.current = resolve;
              }),
          }
        : null;

      try {
        await scene.playThreeStageReveal({
          fastMode: prefs.fast_mode,
          startAtCase,
          guided: guidedOpts,
          onCassetteStage: (info) => {
            if (revealSeqRef.current !== seq) return;
            sound.cassetteReveal(info.rank);
            const star = info.rank >= 4;
            const dupCount = Number(card.owned_copies ?? 1);
            flashRevealPop(
              `${star ? '★ ' : ''}CASSETTE · ${info.name}${star ? ' ★' : ''}`,
              info.glowHex,
              { dupCount: dupCount >= 2 ? dupCount : undefined },
            );
          },
          onCaseApproach: (info) => {
            if (revealSeqRef.current !== seq) return;
            sound.caseApproach(info.rank, info.holo);
            setRevealStage((prev) =>
              prev
                ? {
                    ...prev,
                    step: 'case',
                    caseRevealed: true,
                    caseLabel: info.label,
                    caseColor: info.glowHex,
                    caseRank: info.rank,
                  }
                : prev,
            );
          },
          onCaseClose: (info) => {
            if (revealSeqRef.current !== seq) return;
            sound.caseClose(info.rank, info.holo);
            const star = info.rank >= 4;
            const subLine =
              card.case_impact?.rule_text || getCaseRevealRuleText(card.holo_variant) || undefined;
            const caseDisplay = card.case_impact?.display_name || info.caseLabel;
            flashRevealPop(
              `${star ? '★ ' : ''}BOÎTIER · ${caseDisplay.toUpperCase()}${star ? ' ★' : ''}`,
              info.glowHex,
              { subLine },
            );
          },
          onStickerStage: ({ count }) => {
            if (revealSeqRef.current !== seq) return;
            setRevealStage((prev) =>
              prev
                ? {
                    ...prev,
                    step: 'stickers',
                    stickersReached: true,
                    stickerCount: count,
                  }
                : prev,
            );
          },
          onStickerEnter: (st) => {
            if (revealSeqRef.current !== seq) return;
            sound.stickerWhoosh(st.rank);
          },
          onStickerSlap: (st) => {
            if (revealSeqRef.current !== seq) return;
            sound.stickerSlap(st.rank);
            if (st.isSerial) {
              flashRevealPop(`★ LIMITED · ${st.name} ★`, st.glowHex);
            } else if (st.isPreRelease) {
              const revealDelay = prefs.reduced_motion || prefs.fast_mode ? 0 : 350;
              flashRevealPop(
                '+ AVANT SORTIE',
                st.glowHex,
                { subLine: 'Tirée avant sortie officielle' },
                revealDelay,
              );
            } else {
              const def = (STICKER_CATALOG as Record<string, { family?: StickerFamilyId; name?: string }>)[st.id];
              const serverImpact = (card.sticker_impacts || []).find((s) => s.code === st.id);
              const rawSticker = (card.stickers || []).find((s) => s.id === st.id);
              const fam = ((serverImpact?.family || def?.family) ?? null) as StickerFamilyId | null;
              const paramName =
                serverImpact?.actor_name ??
                serverImpact?.director_name ??
                (st as { paramName?: string | null }).paramName ??
                rawSticker?.actor_name ??
                rawSticker?.director_name ??
                rawSticker?.name ??
                null;
              const ruleText =
                serverImpact?.rule_text || rawSticker?.rule_text || formatStickerRule(st.id, paramName);
              const famLabel = fam ? STICKER_FAMILIES[fam]?.name : null;
              const currentData = serverImpact?.current_data_line || rawSticker?.current_data_line || null;
              const condLine = currentData
                ? `${famLabel ? `${famLabel} · ` : ''}${currentData}`
                : famLabel
                  ? `${famLabel} · ${card.short.clean_title}`
                  : undefined;
              const prefix = st.rank >= 4 ? '★ ' : '+ ';
              const suffix = st.rank >= 4 ? ' ★' : '';
              const revealDelay = prefs.reduced_motion || prefs.fast_mode ? 0 : 600;
              flashRevealPop(
                `${prefix}${st.name.toUpperCase()}${suffix}`,
                st.glowHex,
                {
                  family: fam,
                  ruleText: ruleText || undefined,
                  condLine,
                },
                revealDelay,
              );
            }
            setRevealStage((prev) =>
              prev
                ? {
                    ...prev,
                    step: 'stickers',
                    stickersReached: true,
                    stickerLanded: prev.stickerLanded + 1,
                    decorativeLanded: prev.decorativeLanded + (st.isSerial ? 0 : 1),
                    serialLanded: prev.serialLanded || Boolean(st.isSerial),
                    stickerColor:
                      st.isSerial || st.rank >= prev.stickerRank ? st.glowHex : prev.stickerColor,
                    stickerRank: Math.max(prev.stickerRank, st.rank),
                  }
                : prev,
            );
          },
        });
      } finally {
        if (revealSeqRef.current === seq) {
          if (useGuided) {
            markGuidedRevealCompleted();
          }
          setGuidedActive(false);
          setGuidedStop(null);
          setRevealing(false);
          setRevealStage(null);
          setRevealPop(null);
          setInspectStage('in_case');
        }
      }
    },
    [flashRevealPop, prefs.fast_mode, prefs.reduced_motion, watchedIds],
  );

  const nextUnrevealed = useMemo(() => revealed.findIndex((r) => !r), [revealed]);
  const allRevealed = packCards.length > 0 && nextUnrevealed === -1;
  const revealedCount = useMemo(() => revealed.filter(Boolean).length, [revealed]);
  const activeCard = selectedIdx >= 0 ? packCards[selectedIdx] || null : null;

  // Brief §3.4 & §20.5: NEVER show box rewards during reveal/walkout; emit analytics & 50% toast once allRevealed
  useEffect(() => {
    if (!opening || !allRevealed || walkoutCard || revealing) return;
    if (boxHandledOpeningRef.current === opening.opening_id) return;
    boxHandledOpeningRef.current = opening.opening_id;

    for (const c of opening.cards) {
      if (c.box_track) {
        trackEvent('box_track_acquired', {
          slug: c.box_track.slug,
          position: c.box_track.position,
          video_id: c.video_id,
          owned: c.box_track.owned,
          counted: c.box_track.counted,
          source: 'pack',
        });
      }
    }

    const rewards = opening.box_rewards || [];
    for (const r of rewards) {
      trackEvent('box_milestone', {
        slug: r.slug,
        milestone: r.milestone,
        shards: r.shards,
        owned: r.owned,
        counted: r.counted,
      });
    }

    const halfReward = rewards.find((r) => r.milestone === 'half');
    if (halfReward) {
      showToast(`+${halfReward.shards} Bobines · ${halfReward.name} ${halfReward.owned}/${halfReward.counted}`);
    }
  }, [opening, allRevealed, walkoutCard, revealing, showToast]);

  const showCardIn3D = useCallback(
    (card: UserCard, direction: number, triggerBurst = false, deferStickers = false) => {
      const scene = stageRef.current?.scene;
      if (!scene) return;
      const tape = userCardToPocTape(card, {
        isNew: !watchedIds.has(card.id),
      });
      tape.watched = watchedIds.has(card.id);
      const norm = normalizeRarity(card.current_rarity);
      const rMeta = (RARITIES as Record<string, { glowHex: string; rank: number }>)[norm] || RARITIES.common;
      scene.showCassette(tape, { direction, rarityGlow: rMeta.glowHex, deferStickers });
      if (triggerBurst && rMeta.rank >= 2) {
        scene.triggerRarityBurst(rMeta.glowHex, rMeta.rank);
      }
    },
    [watchedIds],
  );

  const shardsBalance = boosterStatus?.shards_balance ?? 0;
  const packCostShards =
    boosterType === 'global'
      ? (boosterStatus?.global_booster_cost_shards ?? 250)
      : (boosterStatus?.theme_booster_cost_shards ?? 320);
  const canAffordShards = shardsBalance >= packCostShards;

  // Tout achat en Bobines (mode=shards, pack thématique payant ou tirage débité en shards)
  // est à usage unique : pour en racheter un, il faut toujours repasser par la Boutique.
  const isPaidMode =
    !fromTutorial && (paymentMode === 'shards' || (boosterType !== 'global' && paymentMode !== 'bonus'));
  const isPaidOpening = isPaidMode || opening?.source === 'shards';

  const canOpenCurrentMode = useMemo(() => {
    if (fromTutorial) return true;
    if (boosterType !== 'global') {
      return paymentMode === 'bonus' ? packs.bonus > 0 : canAffordShards;
    }
    if (paymentMode === 'shards') return canAffordShards;
    if (paymentMode === 'bonus') return packs.bonus > 0;
    if (paymentMode === 'recharge') return packs.charges > 0;
    // Mode guichet standard ('auto') : ouvre uniquement si au moins 1 pack gratuit/bonus est dispo
    return packs.disponibles > 0;
  }, [
    fromTutorial,
    boosterType,
    paymentMode,
    packs.bonus,
    packs.charges,
    packs.disponibles,
    canAffordShards,
  ]);

  // Jamais de "PACK SUIVANT" dans le cadre d'un achat de booster : retour obligatoire par /shop
  const canOpenNextPack = !isPaidOpening && canOpenCurrentMode;

  const startOpen = useCallback(async () => {
      if (screen === 'opening' || screen === 'god_showcase' || screen === 'playing') return;
      if (screen === 'recap' && isPaidOpening) return;
      if (!canOpenCurrentMode) return;
      // En mode guichet gratuit ('auto'), on envoie explicitement 'recharge' ou 'bonus' afin que le backend
      // ne bascule jamais silencieusement sur un achat en Bobines si l'état client est périmé.
      // Manifeste §6.1 : les packs gratuits (recharge, max 3) sont consommés en premier avant les bonus.
      const effectiveMode: 'auto' | 'bonus' | 'recharge' | 'shards' =
        !fromTutorial && boosterType === 'global' && paymentMode === 'auto'
          ? packs.charges > 0
            ? 'recharge'
            : 'bonus'
          : paymentMode;
      revealSeqRef.current += 1;
      pendingRevealCardRef.current = null;
      pendingGodTapesRef.current = null;
      setGodIntroDone(false);
      setGodCloseUp(false);
      setRevealing(false);
      setRevealStage(null);
      setRevealPop(null);
      setErrorMsg(null);
      setDetailsSheetOpen(false);
      setScreen('opening');
      setInspectStage('in_case');

      try {
        const res = await api.openBooster(boosterType, effectiveMode);
        prependCardsToVideothequeCache(res.cards);
        if (fromTutorial && res.tutorial_pack_number === 1) {
          resetPackGuidedFlags();
          setTutorialStage('pack');
        }
        // Manifeste §6.1: rarest tape ALWAYS last (index 4)
        const sorted = [...res.cards].sort((a, b) => rarityRank(a.current_rarity) - rarityRank(b.current_rarity));
        setOpening(res);
        setPackCards(sorted);
        setRevealed([false, false, false, false, false]);
        setSelectedIdx(-1);
        setWatchedIds(new Set());
        setRecycledIds(new Set());
        setPendingRecycleCard(null);

        const pocTapes = sorted.map((c) => userCardToPocTape(c));

        // God Pack: the pack is already committed server-side (no going back!),
        // so play the dramatic gold transmutation & 360° showcase and let the player
        // inspect the closed 24K caddy in detail before popping the lid.
        if (res.is_god_pack) {
          pendingGodTapesRef.current = pocTapes;
          setScreen('god_showcase');
          void refreshAll();
          if (stageRef.current?.scene) {
            await stageRef.current.scene.playGodPackReveal({
              boosterType,
              themeCount,
              onCharge: () => sound.godPackCharge(),
              onTransform: () => sound.godPackTransmute(),
            });
          }
          setGodIntroDone(true);
          return;
        }

        if (stageRef.current?.scene) {
          stageRef.current.scene.showBooster({ boosterType, isGodPack: false, themeCount });
          await new Promise((r) => setTimeout(r, 120));
          await stageRef.current.scene.playBoosterUnboxing(pocTapes, {
            isGodPack: false,
            onLatch: () => sound.latchPop(),
            onReveal: () => sound.revealChord(1, false),
            onTapePop: (i: number) => sound.tapePop(i, 0),
          });
        }

        // Keep ALL 5 tapes masked ("?") on the open caddy until the user clicks to reveal #1!
        if (stageRef.current?.scene) {
          stageRef.current.scene.mode = 'booster';
        }
        setRevealed([false, false, false, false, false]);
        setSelectedIdx(-1);
        setScreen('recap');
        setInspectStage('in_case');

        await refreshAll();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Impossible d’ouvrir le pack');
        setScreen('ready');
      }
    },
    [
      boosterType,
      canOpenCurrentMode,
      fromTutorial,
      isPaidOpening,
      packs.charges,
      paymentMode,
      refreshAll,
      screen,
      themeCount,
    ],
  );

  const confirmOpenGodPack = useCallback(async () => {
    if (screen !== 'god_showcase' || !godIntroDone || !opening) return;
    const pocTapes = pendingGodTapesRef.current ?? packCards.map((c) => userCardToPocTape(c));
    pendingGodTapesRef.current = null;
    setGodIntroDone(false);
    setGodCloseUp(false);
    setScreen('opening');
    setInspectStage('in_case');

    if (stageRef.current?.scene) {
      await stageRef.current.scene.playBoosterUnboxing(pocTapes, {
        isGodPack: true,
        onLatch: () => sound.latchPop(),
        onReveal: () => sound.revealChord(5, true),
        onTapePop: (i: number) => sound.tapePop(i, 0),
      });
      stageRef.current.scene.mode = 'booster';
    }

    setRevealed([false, false, false, false, false]);
    setSelectedIdx(-1);
    setScreen('recap');
    setInspectStage('in_case');
  }, [godIntroDone, opening, packCards, screen]);

  const selectTape = (idx: number) => {
    if (screen !== 'recap' || (inspectStage === 'transitioning' && !revealing)) return;
    const card = packCards[idx];
    if (!card) return;

    const wasUnrevealed = !revealed[idx];
    if (idx === selectedIdx && !wasUnrevealed) {
      if (revealing) {
        stageRef.current?.scene?.skipActiveReveal();
      } else {
        stageRef.current?.scene?.resetCassettePose();
      }
      return;
    }

    const dir = idx >= selectedIdx ? 1 : -1;
    revealSeqRef.current += 1;
    pendingRevealCardRef.current = null;
    setDetailsSheetOpen(false);
    setSelectedIdx(idx);

    if (wasUnrevealed) {
      setRevealed((prev) => prev.map((v, i) => (i === idx ? true : v)));
      const rk = rarityRank(card.current_rarity);
      const shouldRunGuided =
        fromTutorial &&
        idx === 0 &&
        !hasGuidedRevealCompleted() &&
        getTutorialStage() === 'pack' &&
        opening?.tutorial_pack_number === 1;

      if (shouldTriggerWalkout(card, config.walkout_thresholds) && !shouldRunGuided) {
        const norm = normalizeRarity(card.current_rarity);
        const nonSkippableFirstIconic = norm === 'iconic' && Boolean(opening?.is_first_iconic);
        if (prefs.fast_mode && !nonSkippableFirstIconic) {
          const rName = RARITY_LABELS[norm]?.name.toUpperCase() || '';
          showToast(`★ WALKOUT · ${rName} ★`);
          void runThreeStageReveal(card, false);
        } else {
          pendingRevealCardRef.current = card;
          setRevealing(true);
          setInspectStage('transitioning');
          setWalkoutCard(card);
        }
      } else {
        void runThreeStageReveal(card, shouldRunGuided);
      }
    } else {
      setRevealing(false);
      setRevealStage(null);
      setInspectStage('in_case');
      showCardIn3D(card, dir, false, false);
      sound.click(1.05 + idx * 0.04);
    }
  };

  const revealAllRemaining = () => {
    if (screen !== 'recap' || (inspectStage === 'transitioning' && !revealing) || packCards.length === 0) return;
    const lastIdx = packCards.length - 1;
    const wasClimaxUnrevealed = !revealed[lastIdx];
    revealSeqRef.current += 1;
    pendingRevealCardRef.current = null;
    setRevealed(packCards.map(() => true));
    setSelectedIdx(lastIdx);

    const climax = packCards[lastIdx];
    const rk = rarityRank(climax.current_rarity);
    if (wasClimaxUnrevealed) {
      if (shouldTriggerWalkout(climax, config.walkout_thresholds)) {
        const norm = normalizeRarity(climax.current_rarity);
        const nonSkippableFirstIconic = norm === 'iconic' && Boolean(opening?.is_first_iconic);
        if (prefs.fast_mode && !nonSkippableFirstIconic) {
          void runThreeStageReveal(climax);
        } else {
          pendingRevealCardRef.current = climax;
          setRevealing(true);
          setInspectStage('transitioning');
          setWalkoutCard(climax);
        }
      } else {
        void runThreeStageReveal(climax);
      }
    } else {
      setRevealing(false);
      setRevealStage(null);
      setInspectStage('in_case');
      sound.revealChord(rk, rk >= 5);
      showCardIn3D(climax, 1, true, false);
    }
  };

  // Exact POC 2-Step 3D Extraction & Playback Choreography
  const handleExtractOrPlay = async () => {
    if (screen !== 'recap' || inspectStage === 'transitioning' || !activeCard) return;
    if (recycledIds.has(activeCard.id)) return;
    const scene = stageRef.current?.scene;
    if (!scene) return;

    if (inspectStage === 'in_case') {
      if (fromTutorial && getTutorialStage() === 'pack' && selectedIdx === 0) {
        trackEvent('tuto_play_step', { action: 'open_case' });
      }
      setInspectStage('transitioning');
      await scene.extractCassetteFromCase({
        onLidOpen: () => sound.lidOpen(),
        onSlideOut: () => sound.tapeSlide(true),
      });
      setInspectStage('out_of_case');
    } else if (inspectStage === 'out_of_case') {
      const trailerKey = String(activeCard.short.trailer_youtube_key || activeCard.video_id || '').trim();
      if (!trailerKey) return;
      if (fromTutorial && getTutorialStage() === 'pack' && selectedIdx === 0) {
        trackEvent('tuto_play_step', { action: 'play' });
      }
      setCamSoundBlocked(false);
      setCamEjectReady(false);
      setScreen('playing');
    }
  };

  const handlePutBackOrFlip = async () => {
    if (screen !== 'recap' || inspectStage === 'transitioning') return;
    const scene = stageRef.current?.scene;
    if (!scene) return;
    if (inspectStage === 'out_of_case') {
      setInspectStage('transitioning');
      await scene.putCassetteInCase({
        onSlideIn: () => sound.tapeSlide(false),
        onLidClose: () => sound.lidClose(),
      });
      setInspectStage('in_case');
    } else {
      sound.click(0.95);
      scene.flipCassetteBack();
    }
  };

  const handleEjectPlayer = () => {
    const card = activeCard;
    if (fromTutorial && getTutorialStage() === 'pack' && selectedIdx === 0) {
      trackEvent('tuto_play_step', { action: 'eject' });
    }
    setCamSoundBlocked(false);
    setCamEjectReady(false);
    setScreen('recap');
    setInspectStage('out_of_case');
    if (card) {
      setWatchedIds((prev) => new Set(prev).add(card.id));
    }
  };

  const executeRecycleCard = async (cardToRecycle: UserCard) => {
    if (recycledIds.has(cardToRecycle.id) || recycling || inspectStage === 'transitioning') return;
    const optimisticGain = cardToRecycle.recycle_value_shards;
    setRecycling(true);
    setInspectStage('transitioning');

    // Optimistic 0ms updates
    setRecycledIds((prev) => new Set(prev).add(cardToRecycle.id));
    const rollbackCache = optimisticRecycleCards([cardToRecycle]);
    adjustShardsOptimistic(optimisticGain);

    const apiPromise = api
      .recycleCard(cardToRecycle.id)
      .then((res) => ({ ok: true as const, res }))
      .catch((error) => ({ ok: false as const, error }));

    try {
      const norm = normalizeRarity(cardToRecycle.current_rarity);
      const rMeta =
        (RARITIES as Record<string, { glowHex: string; rank: number }>)[norm] || RARITIES.common;
      const scene = stageRef.current?.scene;

      if (scene) {
        await scene.playRecycleAnimation({
          rarityGlow: rMeta.glowHex,
          rarityRank: rMeta.rank,
          shardsAwarded: optimisticGain,
          onLidOpen: () => sound.lidOpen(),
          onSlideOut: () => sound.tapeSlide(true),
          onStrain: () => sound.recycleStrain(),
          onReelRip: () => sound.reelTear(),
          onShatter: () => sound.tapeSnap(rMeta.rank),
          onHarvest: () => {
            sound.shardHarvest(rMeta.rank);
            window.clearTimeout(harvestTimerRef.current);
            setHarvestBurst({ id: Date.now(), amount: optimisticGain, color: rMeta.glowHex });
            harvestTimerRef.current = window.setTimeout(() => setHarvestBurst(null), 1300);
          },
        });
      } else {
        sound.shardsGain();
      }

      const outcome = await apiPromise;
      if (!outcome.ok) {
        rollbackCache();
        adjustShardsOptimistic(-optimisticGain);
        setRecycledIds((prev) => {
          const next = new Set(prev);
          next.delete(cardToRecycle.id);
          return next;
        });
        if (scene) {
          scene.showCassette(userCardToPocTape(cardToRecycle), {
            direction: 0,
            rarityGlow: rMeta.glowHex,
          });
        }
        showToast(
          outcome.error instanceof Error && outcome.error.message
            ? outcome.error.message
            : 'Échec du recyclage — ta cassette a été conservée.',
        );
        return;
      }

      confirmOptimisticRecycleCards([cardToRecycle.id]);
      setShardsBalanceDirect(outcome.res.new_shards_balance);
      showToast(`Recyclée ! +${outcome.res.shards_awarded} Bobines`);
      void refreshAll();
    } finally {
      setInspectStage('in_case');
      setRecycling(false);
    }
  };

  const handleRecycleActive = () => {
    if (!activeCard || recycledIds.has(activeCard.id) || recycling || inspectStage === 'transitioning') return;
    if (analyserRecyclageSensible(activeCard).sensible) {
      sound.click(0.9);
      setPendingRecycleCard(activeCard);
      return;
    }
    void executeRecycleCard(activeCard);
  };

  const handleSharePull = async () => {
    const best = packCards[packCards.length - 1];
    if (!best) return;
    const text = `Je viens de tirer « ${best.short.clean_title} » (${normalizeRarity(best.current_rarity).toUpperCase()}) dans filmarena !`;
    if (navigator.share) {
      await navigator.share({ title: 'Tirage filmarena', text }).catch(() => {});
    } else {
      await navigator.clipboard?.writeText(text).catch(() => {});
      showToast('Résumé du tirage copié !');
    }
  };

    const handleStageTap = (mode?: string) => {
    if (walkoutCard || mode === 'walkout') return;
    if (guidedActive || guidedStop) {
      if (guidedStop) advanceGuidedStop();
      return;
    }
    if (mode === 'a_cote') {
      setTouchesBoby((n) => n + 1);
      return;
    }
    if (screen === 'ready') {
      if (canOpenCurrentMode) {
        void startOpen();
      }
    } else if (screen === 'recap') {
      if (revealing || mode === 'revealing') {
        stageRef.current?.scene?.skipActiveReveal();
      } else if (inspectStage !== 'transitioning') {
        if (!activeCard && nextUnrevealed >= 0) {
          selectTape(nextUnrevealed);
        } else {
          handleExtractOrPlay();
        }
      }
    }
  };

  const activeCardPills = useMemo(() => {
    if (!activeCard) return null;
    const norm = normalizeRarity(activeCard.current_rarity);
    const rMeta =
      (RARITIES as Record<string, { name: string; glowHex: string }>)[norm] || RARITIES.common;
    const holoPocId = (HOLO_LABELS[activeCard.holo_variant] || HOLO_LABELS.none).pocId;
    const cMeta =
      (HOLO_META as Record<string, { label: string; glowHex: string }>)[holoPocId] || HOLO_META.none;
    const serialLabel = formatSerialLabel(activeCard);
    const stickers = Array.isArray(activeCard.stickers) ? activeCard.stickers : [];
    const hasPreRelease = Boolean(activeCard.pulled_before_release);
    let bestStickerRank = -1;
    let bestStickerColor = hasPreRelease ? '#FF8C1A' : '#9EA4B0';
    for (const st of stickers) {
      const id = typeof st === 'string' ? st : st?.id;
      const def = (STICKER_CATALOG as Record<string, { rarity?: string }>)[id];
      const sr = (RARITIES as Record<string, { rank: number; glowHex: string }>)[def?.rarity || 'common'] || RARITIES.common;
      if (sr.rank > bestStickerRank) {
        bestStickerRank = sr.rank;
        bestStickerColor = sr.glowHex;
      }
    }
    return {
      cassetteLabel: rMeta.name,
      cassetteColor: rMeta.glowHex,
      caseLabel: cMeta.label,
      caseColor: cMeta.glowHex,
      serialLabel,
      stickerCount: stickers.length + (hasPreRelease ? 1 : 0),
      stickerColor: serialLabel ? '#FFD43B' : bestStickerColor,
      boxTrack: activeCard.box_track ?? null,
    };
  }, [activeCard]);

  const remainingFree = (boosterStatus?.booster_charges ?? 0) + (boosterStatus?.bonus_boosters ?? 0);

  const stageBadgeText = (() => {
    if (screen === 'ready') {
      return packSkin.code === 'global'
        ? 'PACK · 5 CASSETTES · TOURNER 360°'
        : `${packSkin.text.title} ${packSkin.text.corner}`;
    }
    if (screen === 'god_showcase') {
      return godIntroDone ? '★ GOD PACK · INSPECTER 360° ★' : '★ GOD PACK DÉTECTÉ ★';
    }
    if (screen === 'opening') return opening?.is_god_pack ? '★ OUVERTURE GOD PACK ★' : 'OUVERTURE DU PACK…';
    if (screen === 'recap' && !activeCard) {
      return opening?.is_god_pack ? '★ GOD PACK · 5 CASSETTES MYSTÈRES ★' : '5 CASSETTES MYSTÈRES · TOUCHER POUR RÉVÉLER';
    }
    if (screen === 'recap' && activeCard) {
      const rName = RARITY_LABELS[normalizeRarity(activeCard.current_rarity)]?.name.toUpperCase() || '';
      if (revealStage && !revealStage.caseRevealed) {
        return `CASSETTE · ${rName}`;
      }
      const hName = (activeCard.case_impact?.display_name || HOLO_LABELS[activeCard.holo_variant]?.name || 'Standard').toUpperCase();
      return `${rName} · BOÎTIER ${hName}`;
    }
    return '';
  })();

  const stageHintText = (() => {
    if (screen === 'ready') return 'Glisser pour tourner le pack 3D · Toucher ou appuyer sur OPEN';
    if (screen === 'god_showcase') {
      return godIntroDone
        ? 'Tourner à 360° pour admirer le God Pack · Appuyer sur OPEN GOD PACK'
        : 'God Pack 24K verrouillé · 5 cassettes Epic+ à l’intérieur…';
    }
    if (screen === 'recap' && !activeCard) {
      return 'Toucher un emplacement « ? » ou appuyer sur RÉVÉLER 1/5';
    }
    if (screen === 'recap' && revealStage) {
      if (revealStage.step === 'cassette') return '1/3 · Révélation de la cassette… (toucher pour passer)';
      if (revealStage.step === 'case') return '2/3 · Fermeture du boîtier… (toucher pour passer)';
      return '3/3 · Pose des stickers bonus… (toucher pour passer)';
    }
    if (screen === 'recap') {
      return inspectStage === 'out_of_case'
        ? 'Cassette sortie · Toucher pour lancer ▶ LECTURE'
        : 'Glisser 360° (dos = jaquette) · Toucher pour ouvrir le boîtier';
    }
    return '';
  })();

  const getPendingCompleteReward = useCallback((): BoxReward | null => {
    if (!opening || fromTutorial) return null;
    if (completeShownOpeningRef.current === opening.opening_id) return null;
    const found = (opening.box_rewards || []).find((r) => r.milestone === 'complete');
    return found || null;
  }, [opening, fromTutorial]);

  const exit = useCallback(() => {
    // Once a booster is committed server-side (opening / gold showcase), no going back
    if (screen === 'opening' || screen === 'god_showcase') return;
    if (screen === 'recap') {
      const pendingComplete = getPendingCompleteReward();
      if (pendingComplete && opening) {
        completeShownOpeningRef.current = opening.opening_id;
        setPendingAfterComplete('exit');
        setCompleteReward(pendingComplete);
        return;
      }
    }
    if (fromTutorial) {
      const stage = getTutorialStage();
      if (stage === 'pack' && allRevealed) {
        setTutorialStage('programme');
      }
      navigate('/tutorial', { replace: true });
      return;
    }
    navigate('/');
  }, [allRevealed, fromTutorial, getPendingCompleteReward, navigate, opening, screen]);

  const goToShop = useCallback(() => {
    if (screen === 'opening' || screen === 'god_showcase') return;
    if (screen === 'recap') {
      const pendingComplete = getPendingCompleteReward();
      if (pendingComplete && opening) {
        completeShownOpeningRef.current = opening.opening_id;
        setPendingAfterComplete('shop');
        setCompleteReward(pendingComplete);
        return;
      }
    }
    navigate('/shop');
  }, [getPendingCompleteReward, navigate, opening, screen]);

  const handleOpenNextPack = useCallback(() => {
    if (!canOpenNextPack) return;
    if (screen === 'recap') {
      const pendingComplete = getPendingCompleteReward();
      if (pendingComplete && opening) {
        completeShownOpeningRef.current = opening.opening_id;
        setPendingAfterComplete('next_pack');
        setCompleteReward(pendingComplete);
        return;
      }
    }
    void startOpen();
  }, [canOpenNextPack, getPendingCompleteReward, opening, screen, startOpen]);

  const overlayCtx: OpenBoosterOverlayContext = {
    fromTutorial,
    boosterType,
    screen,
    inspectStage,
    opening,
    packCards,
    bestCard: packCards.length > 0 ? packCards[packCards.length - 1] : null,
    revealed,
    revealedCount,
    allRevealed,
    selectedIdx,
    activeCard,
    walkoutActive: Boolean(walkoutCard && opening),
    revealing,
    revealStep: revealStage?.step ?? null,
    guidedStop,
    advanceGuidedStop,
    skipGuidedStop,
    camSoundBlocked,
    camEjectReady,
    watchedIds,
    recycledIds,
    exit,
  };


  const isBoothReady = screen === 'ready' && !fromTutorial;
  const walkoutActive = Boolean(walkoutCard && opening);
  // Le walkout et la lecture couvrent tout l'écran avec leur propre décor
  const surComptoir = screen !== 'playing' && !walkoutActive;
  const sansPack = isBoothReady && !canOpenCurrentMode;
  // Tant que le stock n'est pas chargé, on n'annonce pas un guichet vide
  const guichetVide = sansPack && Boolean(boosterStatus);
  const replique = guichetVide
    ? REPLIQUES.guichetVide(packs.countdownLibelle)
    : sansPack
      ? null
      : boosterType === 'global' && packs.disponibles > 0
        ? REPLIQUES.guichetPrets(packs.disponibles)
        : REPLIQUES.guichetOuvert;

  // La bulle montre la mallette, juste dessous. Sur un écran court, la place manque : elle passe en haut, vers Boby.
  const ecranCourt = window.innerHeight < 720;
  const bulle = replique && !bulleFermee && (
    <BulleBoby
      className={ecranCourt ? dec.bulleHaut : dec.bulleBas}
      texte={replique.texte}
      expression={replique.expression}
      pointe={ecranCourt ? { vers: 'bas', x: 128 } : { vers: 'haut' }}
      onClick={() => setBulleFermee(true)}
    />
  );

  const activeDetails = useMemo(() => {
    if (!activeCard) return null;
    const caseLabel =
      activeCard.case_impact?.display_name ||
      HOLO_LABELS[activeCard.holo_variant]?.name ||
      'Standard';
    const caseRule =
      activeCard.case_impact?.rule_text ||
      getCaseRevealRuleText(activeCard.holo_variant) ||
      null;
    const bonusImpacts =
      activeCard.sticker_impacts && activeCard.sticker_impacts.length > 0
        ? activeCard.sticker_impacts.filter((s) => !s.is_decorative)
        : (activeCard.stickers || [])
            .filter((st) => st.id !== 'god_pull')
            .map((st) => {
              const def = (STICKER_CATALOG as Record<string, { name?: string; family?: string; rarity?: string }>)[st.id];
              const paramName = st.actor_name || st.director_name || st.name || null;
              return {
                code: st.id,
                name: def?.name || st.id,
                family: st.family || def?.family || null,
                rarity: st.rarity || def?.rarity || null,
                rule_text: st.rule_text || formatStickerRule(st.id, paramName),
                current_data_line: st.current_data_line || null,
              };
            });
    const filmGenres = resolveFilmGenres({
      genres: activeCard.short.genres,
      theme: activeCard.short.theme,
    })
      .map((g) => g.name)
      .join(' · ');
    const filmCountryCode = Array.isArray(activeCard.short.origin_country)
      ? activeCard.short.origin_country[0]
      : activeCard.short.origin_country;
    const filmCountry = filmCountryCode ? formatCountryNameFr(filmCountryCode) : '';
    const filmDirs = formatDirectorsShort({
      directors: activeCard.short.directors,
      director: activeCard.short.director || activeCard.short.channel_title,
    });
    const filmRuntime = formatFilmRuntime(activeCard.short.runtime_minutes ?? null);
    const dupCount = Number(activeCard.owned_copies ?? 1);
    return {
      caseLabel,
      caseRule,
      bonusImpacts,
      filmGenres,
      filmCountry,
      filmDirs,
      filmRuntime,
      dupCount,
    };
  }, [activeCard]);

  return (
    <div
      className={`poc-open-screen${screen === 'playing' ? '' : ` ${dec.comptoir}`}${surComptoir ? ` ${dec.isole}` : ''}${walkoutActive ? ' is-walkout' : ''}`}
      style={{
        position: 'relative',
        ...(fromTutorial ? { paddingTop: 'calc(94px + env(safe-area-inset-top, 0px))' } : {}),
      }}
    >
      {surComptoir && (
        <div className={dec.decor} aria-hidden="true">
          <DecorMonde vue="comptoir" secours="" draggable={false} />
          <BobyComptoir
            etat={revealStage || activeCard ? 'cache' : screen === 'ready' ? 'accueil' : 'ouverture'}
            reaction={touchesBoby}
            reducedMotion={prefs.reduced_motion}
          />
        </div>
      )}
      {walkoutCard && opening && (
        <WalkoutOverlay
          card={walkoutCard}
          stageRef={stageRef}
          isGodPack={opening.is_god_pack}
          isFirstIconic={Boolean(opening.is_first_iconic)}
          fastMode={prefs.fast_mode}
          reducedMotion={prefs.reduced_motion}
          immediateSkip={fromTutorial}
          onFinish={(res) => {
            setWalkoutCard(null);
            const pending = pendingRevealCardRef.current;
            pendingRevealCardRef.current = null;
            if (pending) {
              void runThreeStageReveal(pending, false, { startAtCase: Boolean(res?.has3DCassette) });
            } else {
              setRevealing(false);
              setInspectStage('in_case');
            }
          }}
        />
      )}

      {/* Compact POC Sub-Header (hidden in tutorial since StepBar occupies the top bar) */}
      {isBoothReady && (
        <div className={dec.entete}>
          <h1 className={dec.titreCache}>
            {packSkin.code === 'global' ? 'Pack de 5 cassettes' : `${packSkin.text.title} ${packSkin.text.corner}`}
          </h1>
          <BoutonFermer
            float
            onClick={isPaidMode ? goToShop : exit}
            ariaLabel={isPaidMode ? 'Retour à la Boutique' : 'Retour à La Place'}
          />
          {ecranCourt && bulle}
        </div>
      )}
      {!fromTutorial && !isBoothReady && (
      <div className="back-row" style={{ flex: 'none', position: 'relative', zIndex: 5 }}>
        <div className={dec.guichetHeaderTitle}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
            <h2 className={dec.guichetTitleText}>
              {screen === 'god_showcase'
                  ? '★ GOD PACK · 5 CASSETTES EPIC+'
                  : screen === 'opening'
                    ? opening?.is_god_pack
                      ? 'OUVERTURE GOD PACK…'
                      : 'OUVERTURE…'
                    : !allRevealed
                      ? opening?.is_god_pack
                        ? 'GOD PACK · REVEAL'
                        : 'REVEAL DU PACK'
                      : opening?.is_god_pack
                        ? 'GOD PACK OUVERT !'
                        : 'PACK OUVERT'}
            </h2>
            {screen === 'recap' && allRevealed && (
              <span style={{ fontFamily: 'var(--font-title)', fontSize: 11.5, color: 'var(--brass-light)' }}>
                5 cassettes révélées
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          {screen === 'recap' && !allRevealed && (
            <button type="button" className={dec.guichetBackBtn} onClick={revealAllRemaining}>
              TOUT RÉVÉLER
            </button>
          )}
          {screen === 'recap' && allRevealed && (
            <button type="button" className={dec.guichetBackBtn} onClick={handleSharePull} aria-label="Partager le tirage">
              <Share2 size={13} />
            </button>
          )}
          {screen !== 'opening' && screen !== 'god_showcase' && (
            <button
              type="button"
              className={dec.guichetBackBtn}
              data-tuto-target="done"
              onClick={exit}
            >
              {screen === 'recap' ? 'TERMINER' : 'QUITTER'}
            </button>
          )}
        </div>
      </div>
      )}

      {/* Top Stage HUD Rail (hidden during guided pauses & walkout so the walkout owns the HUD cleanly) */}
      {!guidedStop && !isBoothReady && !walkoutActive && (
      <div className="stage-hud-bar" aria-live="polite">
        {revealStage ? (
          <div className="stage-reveal-steps">
            <span
              className={`stage-reveal-pill ${revealStage.step === 'cassette' ? 'active' : 'done'}`}
              style={{ '--pill-color': revealStage.cassetteColor } as React.CSSProperties}
            >
              1 · {revealStage.cassetteLabel}
            </span>
            <span
              className={`stage-reveal-pill ${
                revealStage.step === 'case' ? 'active' : revealStage.caseRevealed ? 'done' : 'pending'
              }`}
              style={{ '--pill-color': revealStage.caseColor } as React.CSSProperties}
            >
              2 · {revealStage.caseRevealed ? revealStage.caseLabel : 'BOÎTIER ?'}
            </span>
            <span
              className={`stage-reveal-pill ${
                revealStage.step === 'stickers' && revealStage.stickerCount > 0
                  ? 'active'
                  : revealStage.stickersReached
                    ? 'done'
                    : 'pending'
              }`}
              style={{ '--pill-color': revealStage.stickerColor } as React.CSSProperties}
            >
              3 ·{' '}
              {!revealStage.stickersReached
                ? 'STICKERS ?'
                : revealStage.serialLanded && revealStage.serialLabel
                  ? revealStage.decorativeLanded > 0
                    ? `★ ${revealStage.serialLabel} +${revealStage.decorativeLanded}`
                    : `★ ${revealStage.serialLabel}`
                  : revealStage.stickerCount > 0
                    ? `${revealStage.stickerLanded}/${revealStage.stickerCount} STICKER${revealStage.stickerCount > 1 ? 'S' : ''}`
                    : 'AUCUN STICKER'}
            </span>
          </div>
        ) : screen === 'recap' && activeCardPills ? (
          <div className="stage-reveal-steps">
            <span
              className="stage-reveal-pill done"
              style={{ '--pill-color': activeCardPills.cassetteColor } as React.CSSProperties}
            >
              1 · {activeCardPills.cassetteLabel}
            </span>
            <span
              className="stage-reveal-pill done"
              style={{ '--pill-color': activeCardPills.caseColor } as React.CSSProperties}
            >
              2 · {activeCardPills.caseLabel}
            </span>
            <span
              className="stage-reveal-pill done"
              style={{ '--pill-color': activeCardPills.stickerColor } as React.CSSProperties}
            >
              3 ·{' '}
              {activeCardPills.serialLabel
                ? activeCardPills.stickerCount > 0
                  ? `★ ${activeCardPills.serialLabel} +${activeCardPills.stickerCount}`
                  : `★ ${activeCardPills.serialLabel}`
                : activeCardPills.stickerCount > 0
                  ? `${activeCardPills.stickerCount} STICKER${activeCardPills.stickerCount > 1 ? 'S' : ''}`
                  : 'AUCUN STICKER'}
            </span>
            {activeCardPills.boxTrack && (
              <span
                className="stage-reveal-pill done"
                style={{
                  '--pill-color':
                    activeCardPills.boxTrack.owned >= activeCardPills.boxTrack.counted
                      ? '#FFD43B'
                      : '#A8F07A',
                } as React.CSSProperties}
              >
                {activeCardPills.boxTrack.position} · {activeCardPills.boxTrack.name}{' '}
                {activeCardPills.boxTrack.owned}/{activeCardPills.boxTrack.counted}
              </span>
            )}
          </div>
        ) : (
          stageBadgeText && (
            <div className={`stage-hud-badge${opening?.is_god_pack ? ' god' : ''}`}>{stageBadgeText}</div>
          )
        )}
      </div>
      )}

      {/* La même mallette 3D du comptoir jusqu'à la cascade : rien ne saute quand on touche OPEN */}
      <div
        style={{
          position: walkoutActive || screen === 'playing' ? 'static' : 'relative',
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          ...(walkoutActive || screen === 'playing' ? {} : { zIndex: 2 }),
        }}
      >
        {guichetVide && (
          <div className={dec.jauge}>
            <PopcornRechargeGauge
              progression={packs.progression}
              charges={packs.charges}
              maxCharges={packs.maxCharges}
              estPlein={packs.estPlein}
              countdownCourt={packs.countdownCourt}
              ariaLabel={
                packs.estPlein
                  ? `Boîte de pop-corn pleine : ${packs.charges}/${packs.maxCharges} packs gratuits prêts`
                  : `Boîte de pop-corn à ${Math.round(packs.progression * 100)} % : prochain pack gratuit dans ${packs.countdownLibelle}`
              }
              reducedMotion={prefs.reduced_motion}
              onTap={() =>
                showToast(
                  packs.estPlein
                    ? `Pop-corn plein (${packs.charges}/${packs.maxCharges}) · Ouvre un pack pour relancer la recharge (${packs.intervalHeures} h).`
                    : `Prochain pack gratuit dans ${packs.countdownLibelle} (1 pack toutes les ${packs.intervalHeures} h, max ${packs.maxCharges}).`,
                )
              }
            />
          </div>
        )}
        <div className={`${dec.scene}${sansPack ? ` ${dec.sceneVide}` : ''}`}>
        <StudioStage3D
          ref={stageRef}
          fullStage
          vcrPlaybackActive={screen === 'playing'}
          reducedMotion={prefs.reduced_motion}
          onReady={(scene) => scene.showBooster({ boosterType, isGodPack: false, themeCount, posee: true })}
          onTapObject={handleStageTap}
        >
          {screen === 'playing' && activeCard && (
            <CamcorderPlayer
              card={activeCard}
              scene={stageRef.current?.scene ?? null}
              extractFromCase={false}
              onEject={handleEjectPlayer}
              onSoundBlockedChange={setCamSoundBlocked}
              onEjectPromptReady={() => setCamEjectReady(true)}
              onFirstWatch={() =>
                api
                  .markCardWatched(activeCard.id)
                  .then((r) => {
                    if (r.shards_awarded > 0) {
                      showToast(`Premier visionnage · +${r.shards_awarded} Bobines`);
                      refreshAll();
                    }
                  })
                  .catch(() => {})
              }
            />
          )}
        </StudioStage3D>
        </div>
      </div>

      {/* Bottom Stage Footer Rail (hidden during guided pauses A-E, booth ready, and walkout) */}
      {!guidedStop && !isBoothReady && !walkoutActive && (
      <div className="stage-footer-bar">
        {harvestBurst ? (
          <div
            key={harvestBurst.id}
            className="stage-callout-pill"
            style={{ '--harvest-color': harvestBurst.color } as React.CSSProperties}
            aria-live="polite"
          >
            +{harvestBurst.amount} BOBINES
          </div>
        ) : revealStage ? (
          <div className="stage-reveal-footer" aria-live="polite">
            {revealPop ? (
              <div
                key={revealPop.id}
                className={`stage-callout-pill${revealPop.ruleText || revealPop.subLine ? ' is-rich' : ''}`}
                style={{ '--harvest-color': revealPop.color } as React.CSSProperties}
              >
                <div className="stage-callout-head">
                  {revealPop.family && STICKER_FAMILIES[revealPop.family] && (
                    <span
                      className="stage-callout-fam-icon"
                      aria-hidden="true"
                      dangerouslySetInnerHTML={{ __html: STICKER_FAMILIES[revealPop.family].iconSvg }}
                    />
                  )}
                  <span className="stage-callout-title">{revealPop.text}</span>
                  {revealPop.dupCount != null && revealPop.dupCount >= 2 && (
                    <span className="stage-callout-dup">×{revealPop.dupCount}</span>
                  )}
                </div>
                {revealPop.subLine && (
                  <div className="stage-callout-sub">{revealPop.subLine}</div>
                )}
                {revealPop.ruleText && (
                  <div className="stage-callout-rule">{revealPop.ruleText}</div>
                )}
                {revealPop.condLine && (
                  <div className="stage-callout-cond">{revealPop.condLine}</div>
                )}
              </div>
            ) : (
              <span className="stage-footer-hint">{stageHintText}</span>
            )}
            <span className="stage-skip-hint">Toucher la 3D pour passer</span>
          </div>
        ) : screen === 'god_showcase' && godIntroDone ? (
          <div className="stage-footer-controls">
            <button
              type="button"
              onClick={() => {
                sound.click(1.08);
                const next = !godCloseUp;
                setGodCloseUp(next);
                stageRef.current?.scene?.setBoosterZoom(next ? 1.34 : 1.12);
              }}
            >
              {godCloseUp ? '1× VIEW' : 'CLOSE-UP'}
            </button>
            <button
              type="button"
              onClick={() => {
                sound.click(1.15);
                stageRef.current?.scene?.spinBoosterShowcase();
              }}
            >
              SPIN 360°
            </button>
            <button
              type="button"
              onClick={() => {
                sound.click(0.95);
                setGodCloseUp(false);
                stageRef.current?.scene?.resetBoosterPose();
              }}
            >
              RESET
            </button>
          </div>
        ) : screen === 'recap' && activeCard ? (
          <div className="stage-footer-controls">
            <button type="button" disabled={inspectStage === 'transitioning'} onClick={handlePutBackOrFlip}>
              {inspectStage === 'out_of_case' ? 'DANS BOÎTIER' : 'JAQUETTE'}
            </button>
            {inspectStage === 'in_case' && (
              <button
                type="button"
                onClick={() => {
                  sound.click(1.0);
                  stageRef.current?.scene?.toggleLidPeek();
                }}
              >
                COUVERCLE
              </button>
            )}
            <button
              type="button"
              className="primary"
              data-tuto-target="open-case-or-play"
              disabled={inspectStage === 'transitioning' || recycledIds.has(activeCard.id)}
              onClick={handleExtractOrPlay}
            >
              <Play size={11} />
              {inspectStage === 'out_of_case' ? '▶ LECTURE' : 'OUVRIR BOÎTIER'}
            </button>
          </div>
        ) : (
          stageHintText && <p className="stage-footer-hint">{stageHintText}</p>
        )}
      </div>
      )}

      {errorMsg && (
        <div className="panel-card" style={{ borderColor: 'var(--rec)', color: 'var(--rec)', flex: 'none' }}>
          {errorMsg}
        </div>
      )}

      {/* Bottom Deck: READY */}
      {screen === 'ready' && (
        <div className={dec.readyDeck}>
          {isBoothReady && !ecranCourt && bulle}
          {!fromTutorial && !sansPack && (
            <p
              className={dec.stock}
              aria-label={`Packs gratuits ${packs.charges} sur ${packs.maxCharges} maximum${packs.estPlein ? '' : `, prochain dans ${packs.countdownLibelle}`}${packs.bonus > 0 ? `, plus ${packs.bonus} bonus` : ''}`}
            >
              Gratuits {packs.charges}/{packs.maxCharges} · {packs.estPlein ? 'max' : packs.countdownCourt}
              {packs.bonus > 0 && ` · +${packs.bonus} bonus`}
            </p>
          )}

          {paymentMode === 'shards' ? (
            <BoutonBobines
              libelle={canOpenCurrentMode ? 'OPEN' : 'Solde insuffisant'}
              montant={
                canOpenCurrentMode
                  ? packCostShards
                  : `${shardsBalance.toLocaleString('fr-FR')}/${packCostShards.toLocaleString('fr-FR')}`
              }
              disabled={!canOpenCurrentMode}
              className={dec.boutonOpen}
              dataTutoTarget="eject-pack"
              ariaLabel={
                canOpenCurrentMode
                  ? `OPEN · ${packCostShards} Bobines`
                  : `Bobines insuffisantes (${shardsBalance} sur ${packCostShards} Bobines)`
              }
              onClick={() => void startOpen()}
            />
          ) : (
            <button
              type="button"
              className={`ilec-btn ilec-btn--block ${dec.boutonOpen}`}
              disabled={!canOpenCurrentMode}
              data-tuto-target="eject-pack"
              onClick={() => void startOpen()}
            >
              {canOpenCurrentMode
                ? !fromTutorial && packs.disponibles > 0
                  ? `OPEN · ${packs.disponibles}`
                  : 'OPEN'
                : `Aucun pack · ${packs.countdownCourt}`}
            </button>
          )}

          {!fromTutorial &&
            !canOpenCurrentMode &&
            paymentMode === 'auto' &&
            boosterType === 'global' && (
              <button
                type="button"
                className="ilec-btn ilec-btn--s"
                onClick={() => navigate('/shop')}
              >
                Aller à la Boutique
              </button>
            )}
        </div>
      )}

      {/* Bottom Deck: GOD PACK DETAIL INSPECTION (pack already committed, no going back) */}
      {screen === 'god_showcase' && (
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 4 }}>
          <button
            type="button"
            className="hw-btn god"
            disabled={!godIntroDone}
            onClick={confirmOpenGodPack}
          >
            {godIntroDone ? '★ OPEN GOD PACK ★' : '★ GOD PACK DÉTECTÉ… ★'}
          </button>
        </div>
      )}

      {/* Bottom Deck: EXACT POC 5-TAPE STRIP WITH MASKED MYSTERY SLOTS ("?") */}
      {screen === 'recap' && !guidedStop && (
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="poc-tape-strip" role="listbox" aria-label="5 cassettes tirées">
            {packCards.map((card, idx) => {
              const isRev = revealed[idx];
              const isSel = idx === selectedIdx;
              const isNextUp = idx === nextUnrevealed;
              const isRec = recycledIds.has(card.id);

              if (!isRev) {
                return (
                  <button
                    key={card.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    aria-pressed={false}
                    aria-label={`Reveal mystery case ${idx + 1} of 5`}
                    data-tuto-target={`tape-slot-${idx}`}
                    className={`poc-mini-tape mystery${isNextUp ? ' next-up' : ''}`}
                    onClick={() => selectTape(idx)}
                  >
                    <span className="poc-mini-shell">
                      <span className="poc-mini-q">?</span>
                    </span>
                    <span className="poc-mini-tag">{isNextUp ? 'SUIV.' : `#${idx + 1}`}</span>
                  </button>
                );
              }

              const norm = normalizeRarity(card.current_rarity);
              const rMeta = (RARITIES as Record<string, { shellCss: string; code: string }>)[norm] || RARITIES.common;
              const hInfo = HOLO_LABELS[card.holo_variant] || HOLO_LABELS.none;
              const hideCaseSwatch = isSel && Boolean(revealStage && !revealStage.caseRevealed);
              const ownedCopies = Number(card.owned_copies ?? 1);

              return (
                <button
                  key={card.id}
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  aria-pressed={isSel}
                  aria-label={`Cassette ${idx + 1}: ${card.short.clean_title}, ${norm}${ownedCopies >= 2 ? `, ×${ownedCopies}` : ''}`}
                  data-tuto-target={`tape-slot-${idx}`}
                  className={`poc-mini-tape${isRec ? ' recycled' : ''}`}
                  onClick={() => selectTape(idx)}
                >
                  {ownedCopies >= 2 && !isRec && (
                    <span className="poc-mini-dup" aria-label={`${ownedCopies} exemplaires`}>
                      ×{ownedCopies}
                    </span>
                  )}
                  <span
                    className="poc-mini-shell"
                    style={
                      {
                        '--mini-shell': rMeta.shellCss,
                        '--mini-label': hideCaseSwatch ? '#F2EEE2' : hInfo.swatch,
                      } as React.CSSProperties
                    }
                  >
                    <span className="poc-mini-label">{card.short.clean_title}</span>
                    <span className="poc-mini-win" />
                    <span className="poc-mini-tab" />
                  </span>
                  <span className="poc-mini-tag">
                    {isRec ? 'REC.' : rMeta.code}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bandeau compact 1 ligne (laisser un maximum d'espace vertical à la cassette 3D) */}
          {activeCard && activeDetails && !revealing && !recycledIds.has(activeCard.id) && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '6px 10px',
                borderRadius: 'var(--radius-s)',
                background: 'var(--parchment-glass)',
                border: '1px solid var(--parchment-border)',
                color: 'var(--ink)',
                fontSize: 12,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  minWidth: 0,
                  flex: 1,
                }}
              >
                <span
                  style={{
                    fontWeight: 800,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {activeCard.short.clean_title}
                </span>
                {activeDetails.dupCount >= 2 && (
                  <span className="stage-callout-dup" style={{ fontSize: 10.5, flex: 'none' }}>
                    ×{activeDetails.dupCount}
                  </span>
                )}
                {activeDetails.caseRule && (
                  <span
                    style={{
                      flex: 'none',
                      padding: '1px 6px',
                      borderRadius: 'var(--radius-pill)',
                      background: 'var(--bobines-bg)',
                      border: '1px solid var(--bobines-border)',
                      color: 'var(--bobines-ink)',
                      fontSize: 10,
                      fontWeight: 700,
                    }}
                  >
                    {activeDetails.caseLabel}
                  </span>
                )}
                {activeDetails.bonusImpacts.length > 0 && (
                  <span
                    style={{
                      flex: 'none',
                      padding: '1px 6px',
                      borderRadius: 'var(--radius-pill)',
                      background: 'var(--accent-bg)',
                      border: '1px solid var(--accent-border)',
                      color: 'var(--accent)',
                      fontSize: 10,
                      fontWeight: 700,
                    }}
                  >
                    +{activeDetails.bonusImpacts.length} st.
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 'none' }}>
                <button
                  type="button"
                  className={dec.guichetBackBtn}
                  onClick={() => {
                    sound.click(1.0);
                    setDetailsSheetOpen(true);
                  }}
                  aria-label="Voir les détails impact et film"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: 32, padding: '0 9px' }}
                >
                  <Info size={13} aria-hidden="true" />
                  <span>INFOS</span>
                </button>
                {allRevealed && !fromTutorial && (
                  <PuceActionBobines
                    libelle={recycling ? '…' : 'Recycler'}
                    icone={<Trash2 size={15} aria-hidden="true" />}
                    montant={activeCard.recycle_value_shards}
                    signe="+"
                    dataTutoTarget="recycle-active"
                    disabled={recycling || inspectStage === 'transitioning'}
                    ariaLabel={`Recycler cette cassette pour ${activeCard.recycle_value_shards} Bobines`}
                    onClick={handleRecycleActive}
                  />
                )}
              </div>
            </div>
          )}

          {/* Primary Bottom Action: RÉVÉLER CASSETTE X/5 OR PROGRAMMER UN FILM / RETOUR BOUTIQUE / PACK SUIVANT */}
          {!allRevealed ? (
            <button
              type="button"
              className="hw-btn"
              data-tuto-target="reveal-next"
              onClick={() => selectTape(nextUnrevealed)}
            >
              RÉVÉLER CASSETTE {nextUnrevealed + 1}/5
            </button>
          ) : fromTutorial ? (
            <button type="button" className="hw-btn" data-tuto-target="done" onClick={exit}>
              PROGRAMMER UN FILM →
            </button>
          ) : isPaidOpening ? (
            <button type="button" className="hw-btn" onClick={goToShop}>
              RETOUR À LA BOUTIQUE
            </button>
          ) : canOpenNextPack ? (
            <button type="button" className="hw-btn" onClick={handleOpenNextPack}>
              {remainingFree > 0 ? `PACK SUIVANT · ${remainingFree}` : 'PACK SUIVANT'}
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                type="button"
                className={`${dec.openGoldBtn} ${dec.openGoldBtnDisabled}`}
                style={{ minHeight: 44, fontSize: 12.5, letterSpacing: '0.05em', flex: 1 }}
                disabled
              >
                AUCUN PACK · {packs.countdownCourt}
              </button>
              <button
                type="button"
                className={dec.guichetBackBtn}
                style={{ minHeight: 44, padding: '0 14px', flex: 'none' }}
                onClick={exit}
              >
                RETOUR
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tiroir Détails IMPACT & FILM (ouvert à la demande via bouton INFOS) */}
      <Feuille
        ouverte={Boolean(detailsSheetOpen && activeCard && activeDetails)}
        titre={activeCard?.short.clean_title || 'DÉTAILS'}
        onFermer={() => setDetailsSheetOpen(false)}
      >
        {activeCard && activeDetails && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-s)',
                background: 'var(--surface)',
                border: '1px solid var(--card-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
                fontSize: 13,
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-title)',
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: 'var(--accent)',
                }}
              >
                IMPACT
              </span>
              {activeDetails.caseRule && (
                <div style={{ color: 'var(--ink)', lineHeight: 1.35 }}>
                  <strong>Boîtier {activeDetails.caseLabel}</strong> · {activeDetails.caseRule}
                </div>
              )}
              {activeDetails.bonusImpacts.length > 0 ? (
                activeDetails.bonusImpacts.map((st) => {
                  const famName = st.family
                    ? STICKER_FAMILIES[st.family as StickerFamilyId]?.name || st.family
                    : null;
                  return (
                    <div key={st.code} style={{ color: 'var(--ink)', lineHeight: 1.35 }}>
                      <strong>{st.name}</strong>
                      {famName ? ` (${famName})` : ''} : {st.rule_text}
                      {st.current_data_line && (
                        <div style={{ fontSize: 11.5, color: 'var(--ink-dim)' }}>
                          {st.current_data_line}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div style={{ fontSize: 12.5, color: 'var(--ink-dim)' }}>Aucun sticker bonus.</div>
              )}
            </div>

            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-s)',
                background: 'var(--surface)',
                border: '1px solid var(--card-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                fontSize: 13,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span
                  style={{
                    fontFamily: 'var(--font-title)',
                    fontSize: 10.5,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: 'var(--ink-dim)',
                  }}
                >
                  FILM
                </span>
                {activeDetails.dupCount >= 2 && (
                  <span className="stage-callout-dup" style={{ fontSize: 11 }}>
                    ×{activeDetails.dupCount} exemplaires
                  </span>
                )}
              </div>
              <div style={{ fontWeight: 800, color: 'var(--ink)', lineHeight: 1.25 }}>
                {activeCard.short.clean_title}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-dim)', lineHeight: 1.35 }}>
                {[activeDetails.filmDirs, activeDetails.filmGenres, activeDetails.filmCountry, activeDetails.filmRuntime]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              {activeCard.pulled_before_release && (
                <div style={{ fontSize: 12, color: 'var(--warning)', fontWeight: 700 }}>
                  Tirée avant sortie officielle
                </div>
              )}
              <div style={{ fontSize: 12, color: 'var(--ink-dim)', marginTop: 2 }}>
                {activeDetails.dupCount >= 2
                  ? `Tu possèdes ${activeDetails.dupCount} exemplaires (×${activeDetails.dupCount}).`
                  : (activeCard.stickers || []).length > 0
                    ? 'Le boîtier et les stickers bonus sont perdus au recyclage.'
                    : 'Exemplaire rangé dans ta Vidéothèque.'}
              </div>
            </div>
          </div>
        )}
      </Feuille>

      <BobyRecycleConfirmDialog
        card={pendingRecycleCard}
        onAnnuler={() => setPendingRecycleCard(null)}
        onConfirmer={(card) => {
          setPendingRecycleCard(null);
          void executeRecycleCard(card);
        }}
      />

      <BoxSetCompleteSheet
        reward={completeReward}
        reducedMotion={Boolean(prefs.reduced_motion)}
        onViewBox={(slug) => {
          setCompleteReward(null);
          setPendingAfterComplete(null);
          navigate(`/box/${slug}`);
        }}
        onDone={() => {
          const nextAction = pendingAfterComplete;
          setCompleteReward(null);
          setPendingAfterComplete(null);
          if (nextAction === 'next_pack' && canOpenNextPack) {
            void startOpen();
          } else if (nextAction === 'shop') {
            navigate('/shop');
          } else {
            navigate('/');
          }
        }}
      />

      {/* Claude-owned UI overlays (pc-tuto-1..3, pc-rappel) */}
      <OpenBoosterOverlaySlot {...overlayCtx} />
      {renderOverlay?.(overlayCtx)}
    </div>
  );
}
