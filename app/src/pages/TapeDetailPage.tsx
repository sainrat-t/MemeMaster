// Lieu village (B3) : Le magnétoscope
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { LienFloydbook } from '../components/floydbook/Acces';
import { ArrowLeftRight, Check, ChevronRight, Clapperboard, Minus, Plus, RefreshCw, Share2, Sparkles, Trash2, TriangleAlert } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import {
  normalizeRarity,
  resolveMmDvNumber,
  userCardToPocTape,
} from '../api/cardMapper';
import {
  confirmOptimisticRecycleCards,
  optimisticRecycleCards,
} from '../state/playerDataStore';
import type { UserCard } from '../api/types';
import { CamcorderPlayer } from '../components/CamcorderPlayer';
import { ProgrammerSalleSheet } from '../components/ProgrammerSalleSheet';
import { StudioStage3D, type StudioStage3DHandle } from '../components/StudioStage3D';
import {
  finishName,
  Key,
  KeyLink,
  labelBg,
  LcdPanel,
  Panel,
  rarityBg,
  rarityFg,
  rarityName,
  ScreenHeader,
  SectionLabel,
  ShardIcon,
  shareOrCopy,
  Sheet,
  TextLink,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { getPublicWebOrigin } from '../native/runtime';
import { useProgrammation } from '../hooks/useProgrammation';
import { CATEGORIES, FR } from '../i18n/fr';
import { formatStickerRule, RARITIES, STICKER_CATALOG } from '../poc/catalog.js';
import {
  formatCountryNameFr,
  formatDirectorsFull,
  formatFilmRuntime,
  formatFrenchInt,
  formatFrenchStampDate,
  getCaseRevealRuleText,
  hasPreReleaseTag,
  resolveFilmGenres,
} from '../poc/cinemaMeta.js';
import { createSingleStickerTexture } from '../poc/scene/CassetteTextures.js';
import type { StudioScene } from '../poc/scene/StudioScene.js';
import { sound } from '../poc/sound.js';
import { Carte, Etiquette, LigneCarte } from '../ui';
import { trackEvent } from '../utils/analytics';
import { getLastCopyBoxWarnings } from '../utils/boxSetGuard';
import { hasSeenPostTutoHint, markPostTutoHintSeen, POST_TUTO_HINT_COPY } from '../utils/postTutoHints';
import s from './TapeDetailPage.module.css';

type CardDetail = UserCard & { trade_history?: Array<{ from_username: string; to_username: string; traded_at: string }> };
type StageState = 'in_case' | 'transitioning' | 'out_of_case';

const STAGE_HEIGHT = 'clamp(360px, 48dvh, 460px)';

function hasFinish(c: UserCard) {
  return (Boolean(c.holo_variant) && c.holo_variant !== 'none') || (c.case_tier ?? 0) > 0;
}

interface StickerMeta {
  id: string;
  name: string;
  rarity: string;
  poolType: string;
}

const STICKERS = STICKER_CATALOG as Record<string, StickerMeta>;

/** Catalogued stickers slapped on this copy's case, in placement order. */
function caseStickers(c: UserCard): StickerMeta[] {
  return (c.stickers || []).map((st) => STICKERS[st.id]).filter((m): m is StickerMeta => Boolean(m));
}

interface CopyStickerDescriptor {
  id: string;
  name: string;
  param: string;
}

/** Normalized bonus/case stickers with optional parameter (actor/director) for accurate combo grouping. */
function copyStickerDescriptors(c: UserCard): CopyStickerDescriptor[] {
  if (c.stickers && c.stickers.length > 0) {
    return c.stickers.map((st) => {
      const def = STICKERS[st.id];
      const param = String(st.actor_name || st.director_name || st.param_value || '').trim();
      return {
        id: st.id,
        name: def?.name || st.name || st.id,
        param,
      };
    });
  }
  if (c.sticker_impacts && c.sticker_impacts.length > 0) {
    return c.sticker_impacts
      .filter((st) => !st.is_decorative)
      .map((st) => {
        const param = String(st.actor_name || st.director_name || '').trim();
        return {
          id: st.code,
          name: st.name || STICKERS[st.code]?.name || st.code,
          param,
        };
      });
  }
  return [];
}

/** Exemplar-specific decorative stickers (excludes uniform archived stamp 'derniere_seance'). */
function exemplarDecorativeStickers(c: UserCard): Array<{ code: string; label: string }> {
  return (c.decorative_stickers || [])
    .map((d) => ({
      code: String(d.code || '').trim(),
      label: String(d.label || d.code || '').trim(),
    }))
    .filter((d) => Boolean(d.code) && d.code !== 'derniere_seance');
}

/** "A", "A et B", "A, B et C". */
function joinList(items: string[]) {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}` : items[0] || '';
}

function isPlain(c: UserCard) {
  return (
    !hasFinish(c) &&
    !c.is_early_pull &&
    !c.serial_number &&
    !c.pulled_before_release &&
    copyStickerDescriptors(c).length === 0 &&
    exemplarDecorativeStickers(c).length === 0
  );
}

function copyComboKey(c: UserCard): string {
  const stickerKey = copyStickerDescriptors(c)
    .map((st) => `${st.id}:${st.param.toLowerCase()}`)
    .sort()
    .join(',');
  const decoKey = exemplarDecorativeStickers(c)
    .map((d) => d.code)
    .sort()
    .join(',');
  const finishKey = c.case_finish_code || c.holo_variant || 'none';
  return `${finishKey}|${c.is_early_pull ? 1 : 0}|${c.pulled_before_release ? 1 : 0}|${c.serial_number ?? ''}|${stickerKey}|${decoKey}`;
}

function serialText(c: UserCard) {
  return c.serial_number ? `No. ${String(c.serial_number).padStart(3, '0')}${c.edition_max_supply ? `/${c.edition_max_supply}` : ''}` : '';
}

function ordinal(n: number) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
}

function glowFor(rarity: string) {
  const table = RARITIES as Record<string, { glowHex: string; rank: number }>;
  return (table[normalizeRarity(rarity)] || table.common).glowHex;
}

function rankFor(rarity: string) {
  const table = RARITIES as Record<string, { glowHex: string; rank: number }>;
  return (table[normalizeRarity(rarity)] || table.common).rank;
}

function tapeA11y(card: UserCard, copies: number) {
  const isArchived = Boolean(
    card.is_lost_media ||
      card.short.status === 'lost_media' ||
      String(card.short.film_status || '').toUpperCase() === 'ARCHIVED',
  );
  const parts = [card.short.clean_title, `cassette ${rarityName(card.current_rarity)}`];
  if (hasFinish(card)) parts.push(`boîtier ${finishName(card.holo_variant)}`);
  if (copies > 1) parts.push(`${copies} exemplaires`);
  if (card.is_early_pull) parts.push(`montée depuis ${rarityName(card.rarity_at_pull)}`);
  if (isArchived) parts.push('ARCHIVED');
  const stickers = caseStickers(card);
  if (stickers.length) parts.push(`${joinList(stickers.map((m) => m.name))}`);
  return parts.join(', ');
}

export function TapeDetailPage() {
  const { cardId = '' } = useParams();
  const navigate = useNavigate();
  const { user, prefs, refreshAll, showToast, adjustShardsOptimistic, setShardsBalanceDirect } = useApp();
  const prog = useProgrammation();
  const stageRef = useRef<StudioStage3DHandle>(null);
  const stageSectionRef = useRef<HTMLElement | null>(null);
  const [programmerOpen, setProgrammerOpen] = useState(false);

  const [card, setCard] = useState<CardDetail | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [copies, setCopies] = useState<UserCard[]>([]);
  const [stage, setStage] = useState<StageState>('in_case');
  const [playing, setPlaying] = useState(false);
  const [vcrExtractOnPlay, setVcrExtractOnPlay] = useState(false);
  const [recycleOpen, setRecycleOpen] = useState(false);
  const [recycling, setRecycling] = useState(false);
  const [recycleResult, setRecycleResult] = useState<{
    recycledIds: string[];
    count: number;
    gain: number;
    before: number;
    after: number;
    copiesLeftAfter?: number;
  } | null>(null);
  const [harvestBurst, setHarvestBurst] = useState<{
    id: number;
    amount: number;
    count: number;
    color: string;
  } | null>(null);
  const [dupHintOpen, setDupHintOpen] = useState(false);
  const harvestTimerRef = useRef<number | undefined>(undefined);
  const shownRef = useRef<{ scene: StudioScene; cardId: string } | null>(null);

  useEffect(() => {
    return () => {
      window.clearTimeout(harvestTimerRef.current);
    };
  }, []);

  useEffect(() => {
    shownRef.current = null;
    setStage('in_case');
    setPlaying(false);
    setRecycleOpen(false);
    setRecycling(false);
    setRecycleResult(null);
    setLoadState('loading');
    api
      .getCardDetail(cardId)
      .then((c) => {
        setCard(c);
        setLoadState('ready');
      })
      .catch(() => {
        setCard(null);
        setLoadState('missing');
      });
  }, [cardId]);

  const loadCopies = useCallback((c: UserCard) => {
    api
      .getAllInventory({ video_id: c.video_id })
      .then((inv) => {
        const same = inv.filter((x) => x.video_id === c.video_id && !x.is_recycled);
        setCopies(same.some((x) => x.id === c.id) ? same : [c, ...same]);
      })
      .catch(() => setCopies([c]));
  }, []);

  useEffect(() => {
    if (card) loadCopies(card);
  }, [card, loadCopies]);

  useEffect(() => {
    if (!user?.tutorial_completed || copies.length < 2 || playing) return;
    if (hasSeenPostTutoHint(user.id, 'first_duplicate')) return;
    markPostTutoHintSeen(user.id, 'first_duplicate');
    setDupHintOpen(true);
  }, [user?.id, user?.tutorial_completed, copies.length, playing]);

  const mountCardOnScene = useCallback(
    (scene: StudioScene, c: CardDetail) => {
      if (shownRef.current?.scene === scene && shownRef.current.cardId === c.id) return;
      shownRef.current = { scene, cardId: c.id };
      const pocTape = userCardToPocTape(c);
      const hasStickers =
        (Array.isArray(pocTape.stickers) && pocTape.stickers.length > 0) ||
        Boolean(pocTape.serial) ||
        hasPreReleaseTag(pocTape);
      scene.showCassette(pocTape, {
        direction: 0,
        rarityGlow: glowFor(c.current_rarity),
        deferStickers: hasStickers,
        hideCase: true,
      });
      void scene.playThreeStageReveal({
        fastMode: prefs.fast_mode,
        finalHold: false,
        onCassetteStage: (info) => sound.cassetteReveal(info.rank),
        onCaseApproach: (info) => sound.caseApproach(info.rank, info.holo),
        onCaseClose: (info) => sound.caseClose(info.rank, info.holo),
        onStickerEnter: (item) => sound.stickerWhoosh(item.rank),
        onStickerSlap: (item) => sound.stickerSlap(item.rank),
      });
    },
    [prefs.fast_mode],
  );

  // Navigating from one tape to another re-dresses the 3D stage in place.
  useEffect(() => {
    if (!card || !stageRef.current?.scene) return;
    mountCardOnScene(stageRef.current.scene, card);
  }, [card, mountCardOnScene]);

  const markWatched = useCallback(
    (c: UserCard) =>
      api
        .markCardWatched(c.id)
        .then((r) => {
          if (r.shards_awarded > 0) {
            showToast(`+${r.shards_awarded} Bobines · premier visionnage`);
            refreshAll();
          }
        })
        .catch(() => {}),
    [refreshAll, showToast],
  );

  /** Stage tap skips an active 3-stage reveal, opens the case, or starts the 3D VCR + TV trailer sequence. */
  const handleStageTap = async (mode?: string) => {
    const scene = stageRef.current?.scene;
    if (!scene || !card || stage === 'transitioning' || playing) return;
    if (mode === 'revealing' || scene.mode === 'revealing') {
      scene.skipActiveReveal();
      return;
    }
    if (stage === 'in_case') {
      setStage('transitioning');
      await scene.extractCassetteFromCase({ onLidOpen: () => sound.lidOpen(), onSlideOut: () => sound.tapeSlide(true) });
      setStage('out_of_case');
      return;
    }
    const trailerKey = String(card.short.trailer_youtube_key || card.video_id || '').trim();
    if (!trailerKey) return;
    setVcrExtractOnPlay(false);
    setPlaying(true);
  };

  /** ▶ LECTURE mounts the hidden YouTube player at t=0 and drives the 3D VCR + 4:3 CRT TV sequence. */
  const handlePlay = () => {
    const scene = stageRef.current?.scene;
    if (!card) return;
    const trailerKey = String(card.short.trailer_youtube_key || card.video_id || '').trim();
    if (!trailerKey) return;
    if (!scene) {
      navigate(`/tape/${card.id}/play`);
      return;
    }
    if (stage === 'transitioning' || playing) return;
    if (scene.mode === 'revealing') {
      scene.skipActiveReveal();
    }
    setVcrExtractOnPlay(stage === 'in_case');
    setPlaying(true);
  };

  const handleEjectPlayer = () => {
    setPlaying(false);
    setStage('out_of_case');
  };

  const handleFlip = () => {
    const scene = stageRef.current?.scene;
    if (scene?.mode === 'revealing') {
      scene.skipActiveReveal();
    }
    sound.click(0.95);
    scene?.flipCassetteBack();
  };

  /**
   * Brings viewport scroll & focus back onto the 3D stage before the recycle animation plays,
   * overriding native <dialog>.close() focus restoration to the bottom RECYCLER button.
   */
  const focusStageForRecycleAnimation = useCallback(async () => {
    await new Promise<void>((resolve) =>
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve())),
    );
    stageSectionRef.current?.focus({ preventScroll: true });
    const mainEl = document.querySelector<HTMLElement>('.mm-main');
    const scrolledDistance = (mainEl?.scrollTop ?? 0) + window.scrollY;
    const behavior: ScrollBehavior = prefs.reduced_motion ? 'auto' : 'smooth';
    if (mainEl && mainEl.scrollTop > 0) {
      mainEl.scrollTo({ top: 0, behavior });
    }
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior });
    }
    stageSectionRef.current?.scrollIntoView({ behavior, block: 'start' });
    if (scrolledDistance > 24 && !prefs.reduced_motion) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 260));
    }
  }, [prefs.reduced_motion]);

  /**
   * Optimistic single or bulk recycle:
   * - At 0ms: closes sheet, removes cards from Vidéothèque cache & local copies, credits Bobines optimistically,
   *   and runs the API call in parallel with focusing the 3D stage and playing ONE 3D recycle animation.
   * - On success: confirms optimistic cache & reconciles exact server Bobines balance, then shows receipt.
   * - On error: rolls back Vidéothèque cache, Bobines balance, local copies, and respawns the cassette on stage.
   */
  const handleConfirmRecycle = async (selectedCopies: UserCard[]) => {
    if (!card || recycling || selectedCopies.length === 0) return;
    setRecycling(true);
    setStage('transitioning');
    sound.click(0.85);

    const prevCopies = copies;
    const selectedIds = selectedCopies.map((c) => c.id);
    const selectedSet = new Set(selectedIds);
    const remainingCopies = prevCopies.filter((c) => !selectedSet.has(c.id));
    const optimisticGain = selectedCopies.reduce((sum, c) => sum + c.recycle_value_shards, 0);

    // 1. Apply optimistic UI + store mutations immediately (0ms)
    setRecycleOpen(false);
    setCopies(remainingCopies);
    const rollbackCache = optimisticRecycleCards(selectedCopies);
    adjustShardsOptimistic(optimisticGain);

    // 2. Fire API mutation in parallel with 3D focus + animation (no unhandled rejection)
    type RecycleApiOutcome =
      | {
          ok: true;
          gain: number;
          newBalance: number;
          copiesLeftAfter?: number;
          wasLostMedia: boolean;
        }
      | { ok: false; error: unknown };

    const apiPromise: Promise<RecycleApiOutcome> = (async () => {
      try {
        if (selectedCopies.length === 1) {
          const only = selectedCopies[0];
          const res = await api.recycleCard(only.id);
          return {
            ok: true as const,
            gain: res.shards_awarded,
            newBalance: res.new_shards_balance,
            copiesLeftAfter: res.copies_left_after,
            wasLostMedia: Boolean(only.is_lost_media || res.was_lost_media),
          };
        }
        const res = await api.recycleCardsBulk(selectedIds);
        return {
          ok: true as const,
          gain: res.total_shards_awarded,
          newBalance: res.new_shards_balance,
          copiesLeftAfter: res.copies_left_by_video?.[card.video_id],
          wasLostMedia: Boolean(
            selectedCopies.some((c) => c.is_lost_media) || (res.was_lost_media_count ?? 0) > 0,
          ),
        };
      } catch (error) {
        return { ok: false as const, error };
      }
    })();

    try {
      // 3. Bring 3D stage back into focus and play ONE recycle animation immediately
      await focusStageForRecycleAnimation();

      const scene = stageRef.current?.scene;
      const visualCopy =
        selectedCopies.find((c) => c.id === card.id) ||
        [...selectedCopies].sort((a, b) => b.recycle_value_shards - a.recycle_value_shards)[0] ||
        card;
      const glow = glowFor(visualCopy.current_rarity);
      const rk = rankFor(visualCopy.current_rarity);

      if (scene) {
        if (visualCopy.id !== card.id) {
          scene.showCassette(userCardToPocTape(visualCopy), { direction: 0, rarityGlow: glow });
        }
        await scene.playRecycleAnimation({
          rarityGlow: glow,
          rarityRank: rk,
          shardsAwarded: optimisticGain,
          onLidOpen: () => sound.lidOpen(),
          onSlideOut: () => sound.tapeSlide(true),
          onStrain: () => sound.recycleStrain(),
          onReelRip: () => sound.reelTear(),
          onShatter: () => sound.tapeSnap(rk),
          onHarvest: () => {
            sound.shardHarvest(rk);
            window.clearTimeout(harvestTimerRef.current);
            setHarvestBurst({
              id: Date.now(),
              amount: optimisticGain,
              count: selectedIds.length,
              color: glow,
            });
            harvestTimerRef.current = window.setTimeout(() => setHarvestBurst(null), 1500);
          },
        });
      } else {
        sound.shardsGain();
      }

      // 4. Reconcile with server response (confirm or rollback cleanly)
      const outcome = await apiPromise;
      if (!outcome.ok) {
        rollbackCache();
        adjustShardsOptimistic(-optimisticGain);
        setCopies(prevCopies);
        if (scene) {
          scene.showCassette(userCardToPocTape(card), {
            direction: 1,
            rarityGlow: glowFor(card.current_rarity),
          });
        }
        const msg =
          outcome.error instanceof Error && outcome.error.message
            ? outcome.error.message
            : 'Échec du recyclage — tes cassettes ont été conservées.';
        showToast(msg);
        return;
      }

      confirmOptimisticRecycleCards(selectedIds);
      setShardsBalanceDirect(outcome.newBalance);

      if (outcome.wasLostMedia) {
        trackEvent('lost_media_recycled', {
          video_id: card.video_id,
          rarity: card.current_rarity,
          count: selectedIds.length,
          copies_left_after: outcome.copiesLeftAfter ?? null,
        });
      }

      void refreshAll();
      setRecycleResult({
        recycledIds: selectedIds,
        count: selectedIds.length,
        gain: outcome.gain,
        before: outcome.newBalance - outcome.gain,
        after: outcome.newBalance,
        copiesLeftAfter: outcome.copiesLeftAfter,
      });
      setRecycleOpen(true);
    } finally {
      setStage('in_case');
      setRecycling(false);
    }
  };

  const handleShareTape = async () => {
    if (!card) return;
    sound.click(1.0);
    const url = `${getPublicWebOrigin()}/library/${encodeURIComponent(card.video_id)}`;
    const outcome = await shareOrCopy({
      url,
      title: `${card.short.clean_title} · ${rarityName(card.current_rarity)}`,
    });
    if (outcome === 'copied') showToast('LIEN COPIÉ');
  };

  const flipKey = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <button
        type="button"
        className={s.flipBtn}
        onClick={() => void handleShareTape()}
        disabled={!card || stage === 'transitioning' || playing || recycling}
        aria-label="Partager le lien de cette cassette"
      >
        <span className={s.flipInner}>
          <Share2 size={14} strokeWidth={2.4} aria-hidden="true" />
        </span>
      </button>
      <button type="button" className={s.flipBtn} onClick={handleFlip} disabled={!card || stage === 'transitioning' || playing || recycling}>
        <span className={s.flipInner}>
          <RefreshCw size={14} strokeWidth={2.4} aria-hidden="true" />
          {FR.flip}
        </span>
      </button>
    </div>
  );

  if (loadState !== 'ready' || !card) {
    return (
      <div className={s.page}>
        <ScreenHeader title="CASSETTE" backTo="/tapes" backLabel="Revenir à la Vidéothèque" />
        {loadState === 'missing' ? (
          <LcdPanel tone="dim" className={s.missing} role="alert">
            CASSETTE INTROUVABLE
          </LcdPanel>
        ) : (
          <div className={s.stage} aria-busy="true">
            <div className={s.stagePlaceholder} />
          </div>
        )}
      </div>
    );
  }

  const copyCount = Math.max(1, copies.length);
  const filmStatus = String(card.short.film_status || '').toUpperCase();
  const isLost = Boolean(card.is_lost_media || card.short.status === 'lost_media' || filmStatus === 'ARCHIVED');
  const archivedDate = isLost
    ? formatFrenchStampDate(card.short.last_showing_date || card.erased_at || card.short.erased_at)
    : '';
  const filmGenres = resolveFilmGenres({ genres: card.short.genres, theme: card.short.theme });
  const countryRaw = Array.isArray(card.short.origin_country)
    ? card.short.origin_country[0]
    : card.short.origin_country;
  const countryFr = countryRaw ? formatCountryNameFr(countryRaw) : '';
  const directorsFull = formatDirectorsFull({
    directors: card.short.directors,
    director: card.short.director || card.short.channel_title,
  });
  const runtimeFr = formatFilmRuntime(card.short.runtime_minutes ?? null);
  const caseDisplayName = card.case_impact?.display_name || finishName(card.holo_variant);
  const caseRule = card.case_impact?.rule_text || getCaseRevealRuleText(card.holo_variant);
  const bonusStickers =
    card.sticker_impacts && card.sticker_impacts.length > 0
      ? card.sticker_impacts.filter((st) => !st.is_decorative)
      : (card.stickers || [])
          .filter((st) => st.id !== 'god_pull')
          .map((st) => {
            const def = STICKERS[st.id];
            const param = st.actor_name || st.director_name || st.name || null;
            return {
              code: st.id,
              name: def?.name || st.id,
              rule_text: st.rule_text || formatStickerRule(st.id, param),
            };
          });
  const lockedInProgramme = Boolean(card.locked_in_top5_week || card.is_locked_for_trade_or_recycle);
  const recyclable = copies.filter((c) => !c.locked_by_trade_id && !c.is_locked_for_trade_or_recycle && !c.in_album);
  const locked = Boolean(card.locked_by_trade_id || lockedInProgramme || card.in_album);
  const tradedFrom = card.traded_from_username?.replace(/^@/, '');
  const hasTrailer = Boolean(String(card.short.trailer_youtube_key || card.video_id || '').trim());
  const estAlignable = !isLost && filmStatus !== 'POSTPONED' && filmStatus !== 'SORTIE_REPORTEE';
  const salleProgrammee = prog.sallesProchaines.find((r) => r.cardId === card.id) ?? null;

  return (
    <div className={s.page}>
      <ScreenHeader title={card.short.clean_title} backTo="/tapes" backLabel="Revenir à la Vidéothèque" right={flipKey} />

      <section ref={stageSectionRef} tabIndex={-1} className={s.stage} aria-label={tapeA11y(card, copyCount)}>
        <StudioStage3D
          ref={stageRef}
          height={STAGE_HEIGHT}
          vcrPlaybackActive={playing}
          reducedMotion={prefs.reduced_motion}
          onReady={(scene) => {
            mountCardOnScene(scene, card);
          }}
          onTapObject={handleStageTap}
        >
          {playing && (
            <CamcorderPlayer
              card={card}
              scene={stageRef.current?.scene ?? null}
              extractFromCase={vcrExtractOnPlay}
              onEject={handleEjectPlayer}
              onFirstWatch={() => markWatched(card)}
            />
          )}
          {!playing && copyCount > 1 && (
            <span className={s.dupBadge} aria-hidden="true">
              ×{copyCount}
            </span>
          )}
          {!playing && harvestBurst && (
            <div
              key={harvestBurst.id}
              className="stage-harvest-pop"
              style={{ '--harvest-color': harvestBurst.color } as React.CSSProperties}
              aria-live="polite"
            >
              +{harvestBurst.amount} {FR.bobines.toUpperCase()}
              {harvestBurst.count > 1 ? ` · ×${harvestBurst.count}` : ''}
            </div>
          )}
        </StudioStage3D>
      </section>

      <div className={s.info}>
        <h2 className={s.tapeTitle}>{card.short.clean_title}</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 4 }}>
          <Etiquette rarete={card.current_rarity}>{rarityName(card.current_rarity)}</Etiquette>
          {filmGenres.map((g) => (
            <Etiquette key={g.code} genreCode={g.code}>
              {g.name}
            </Etiquette>
          ))}
          {isLost && <Etiquette ton="danger">ARCHIVED</Etiquette>}
          {card.serial_number ? <Etiquette ton="or">{serialText(card)}</Etiquette> : null}
          {lockedInProgramme && <Etiquette ton="accent">Verrouillée</Etiquette>}
          {card.in_album && <Etiquette ton="accent">Dans ton Album</Etiquette>}
        </div>
      </div>

      {dupHintOpen && (
        <button
          type="button"
          onClick={() => setDupHintOpen(false)}
          style={{
            margin: '0 16px 8px',
            padding: '11px 14px',
            borderRadius: 12,
            border: 0,
            background: 'var(--gold)',
            color: 'var(--on-gold)',
            fontFamily: 'var(--font-body)',
            fontSize: 14,
            fontWeight: 700,
            textAlign: 'center',
            cursor: 'pointer',
          }}
        >
          {POST_TUTO_HINT_COPY.first_duplicate}
        </button>
      )}

      {/* Trois catégories fixes M§0.3 #5 : IMPACT · FILM · RÉSULTATS */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 14px 12px' }}>
        <Carte categorie={CATEGORIES.impact}>
          <LigneCarte
            libelle={`Boîtier ${caseDisplayName}`}
            valeur={caseRule || '+0 multi'}
          />
          {bonusStickers.length > 0 ? (
            bonusStickers.map((st) => (
              <LigneCarte key={st.code} libelle={st.name} sousTexte={st.rule_text} />
            ))
          ) : (
            <LigneCarte dim libelle="Aucun sticker bonus sur ce boîtier." />
          )}
          {card.pulled_before_release && (
            <LigneCarte
              dim
              libelle="Étiquette avant-sortie"
              valeur="Tirée avant la sortie officielle"
            />
          )}
          {(card.decorative_stickers || []).map((dec, idx) => (
            <LigneCarte
              key={`${String(dec.code || 'deco')}-${idx}`}
              dim
              libelle="Sticker décoratif"
              valeur={String(dec.label || dec.code || 'Décoratif')}
            />
          ))}
          {card.is_early_pull &&
            !(card.decorative_stickers || []).some((d) => d.code === 'upgraded') && (
              <LigneCarte
                dim
                libelle="Sticker décoratif"
                valeur={`UPGRADED — was ${rarityName(card.rarity_at_pull)}`}
              />
            )}
          {isLost &&
            archivedDate &&
            !(card.decorative_stickers || []).some((d) => d.code === 'derniere_seance') && (
              <LigneCarte dim libelle="Sticker décoratif" valeur={`DERNIÈRE SÉANCE ${archivedDate}`} />
            )}
        </Carte>

        <Carte categorie={CATEGORIES.film}>
          <LigneCarte
            libelle={[countryFr || countryRaw, filmGenres.map((g) => g.name).join(', '), runtimeFr]
              .filter(Boolean)
              .join(' · ')}
            valeur={card.short.week_number ? `S${card.short.week_number}` : undefined}
          />
          {directorsFull && <LigneCarte dim libelle={`Réal. ${directorsFull}`} />}
          {card.short.cast && card.short.cast.length > 0 && (
            <LigneCarte dim libelle={`Avec ${card.short.cast.slice(0, 3).join(', ')}`} />
          )}
          {card.short.first_day_seances != null ? (
            <LigneCarte
              dim
              libelle="Premier jour"
              valeur={`${formatFrenchInt(card.short.first_day_seances)} séances`}
            />
          ) : card.short.release_copies != null ? (
            <LigneCarte dim libelle="Combinaison S1" valeur={`${card.short.release_copies} salles`} />
          ) : null}
          {tradedFrom && (
            <LigneCarte
              dim
              libelle="Échangé avec"
              valeur={<LienFloydbook pseudo={tradedFrom} />}
            />
          )}
        </Carte>

        <Carte categorie={CATEGORIES.resultats}>
          {isLost ? (
            <>
              <LigneCarte
                libelle="Meilleur rang"
                valeur={card.short.career_best_rank ? `#${card.short.career_best_rank}` : '—'}
              />
              <LigneCarte
                libelle="Carrière en salle"
                valeur={
                  card.short.career_total_entrees != null
                    ? `${formatFrenchInt(card.short.career_total_entrees)} entrées`
                    : card.short.career_total_screenings != null
                      ? `${formatFrenchInt(card.short.career_total_screenings)} séances`
                      : '—'
                }
              />
              {card.short.career_weeks != null && (
                <LigneCarte dim libelle="Semaines en salle" valeur={`${card.short.career_weeks} sem.`} />
              )}
            </>
          ) : (
            <>
              <LigneCarte
                libelle="Dernière semaine publiée"
                valeur={
                  card.short.last_week_entrees != null
                    ? `${formatFrenchInt(card.short.last_week_entrees)} entrées`
                    : card.short.last_week_screenings != null
                      ? `${formatFrenchInt(card.short.last_week_screenings)} séances`
                      : 'En attente du Tape Report'
                }
              />
              {card.short.last_week_rank != null && (
                <LigneCarte dim libelle="Top 20 du box-office" valeur={`#${card.short.last_week_rank}`} />
              )}
            </>
          )}
        </Carte>
      </div>

      <CaseStickers card={card} />

      <div className={s.actions}>
        {estAlignable && (
          <Key
            variant="alu"
            size="lg"
            block
            disabled={prog.enregistrement || stage === 'transitioning' || playing}
            onClick={() => {
              sound.click(1.04);
              setProgrammerOpen(true);
            }}
            icon={<Clapperboard size={16} strokeWidth={2.4} aria-hidden="true" />}
          >
            {salleProgrammee
              ? `PROGRAMMÉE · ${FR.salle(salleProgrammee.salle).toUpperCase()}`
              : 'PROGRAMMER · PROCHAINE SEMAINE'}
          </Key>
        )}
        <Key
          variant={estAlignable ? 'navy' : 'alu'}
          size="lg"
          block
          onClick={handlePlay}
          disabled={!hasTrailer || stage === 'transitioning' || playing}
          icon={<PlayGlyph />}
        >
          LECTURE
        </Key>
        <div className={s.actionRow}>
          {locked ? (
            <KeyLink variant="navy" className={s.smallKey} to="/swap" icon={<ArrowLeftRight size={14} strokeWidth={2.4} aria-hidden="true" />}>
              {lockedInProgramme ? 'VERROUILLÉE' : card.in_album ? 'DANS L’ALBUM' : 'EN ÉCHANGE'}
            </KeyLink>
          ) : (
            <KeyLink
              variant="navy"
              className={s.smallKey}
              to={`/swap/new?cardId=${card.id}`}
              icon={<ArrowLeftRight size={14} strokeWidth={2.4} aria-hidden="true" />}
            >
              ÉCHANGER
            </KeyLink>
          )}
          <Key
            variant="dark"
            className={s.smallKey}
            disabled={recyclable.length === 0 || recycling || stage === 'transitioning'}
            onClick={() => {
              setRecycleResult(null);
              setRecycleOpen(true);
            }}
            icon={<Trash2 size={14} strokeWidth={2.4} aria-hidden="true" />}
          >
            {recycling ? 'RECYCLAGE…' : 'RECYCLER'}
          </Key>
        </div>
      </div>

      <ProgrammerSalleSheet
        card={card}
        ouverte={programmerOpen}
        salles={prog.sallesProchaines}
        enregistrement={prog.enregistrement}
        onAssigner={prog.assignerSalle}
        onRetirer={prog.retirerSalle}
        onFermer={() => setProgrammerOpen(false)}
      />

      <RecycleSheet
        open={recycleOpen}
        card={card}
        copies={copies}
        busy={recycling}
        result={recycleResult}
        onConfirm={handleConfirmRecycle}
        onClose={(recycledIds, copiesLeftAfter) => {
          setRecycleOpen(false);
          setRecycleResult(null);
          if (!recycledIds || recycledIds.length === 0) return;
          const recycledSet = new Set(recycledIds);
          const remaining = copies.filter((c) => !recycledSet.has(c.id));
          if (recycledSet.has(card.id)) {
            if (remaining.length > 0) {
              navigate(`/tape/${remaining[0].id}`, { replace: true });
            } else {
              navigate('/tapes', { replace: true });
            }
          } else {
            setCopies(remaining);
            const updatedCard: CardDetail =
              copiesLeftAfter != null
                ? {
                    ...card,
                    copies_left: copiesLeftAfter,
                    short: { ...card.short, copies_left: copiesLeftAfter },
                  }
                : card;
            if (copiesLeftAfter != null) {
              setCard(updatedCard);
            }
            // Respawn the kept tape back on the 3D stage after recycling spare duplicates
            stageRef.current?.scene?.showCassette(userCardToPocTape(updatedCard), {
              direction: 1,
              rarityGlow: glowFor(updatedCard.current_rarity),
            });
          }
        }}
      />
    </div>
  );
}

/* ==========================================================================
   Stickers slapped on the case
   ========================================================================== */

const stickerArtCache = new Map<string, string>();

/** 2D art drawn by the same routine as the 3D case lid, cached as a data URL. */
function stickerArt(id: string, pulledAt?: string): string {
  const key = id === 'first_tape' && pulledAt ? `${id}:${pulledAt.slice(0, 10)}` : id;
  const cached = stickerArtCache.get(key);
  if (cached !== undefined) return cached;
  let url = '';
  try {
    const tex = createSingleStickerTexture(id, null, pulledAt ? { pulledAt } : null) as {
      image?: HTMLCanvasElement;
      dispose?: () => void;
    };
    url = tex.image?.toDataURL('image/png') || '';
    tex.dispose?.();
  } catch {
    url = '';
  }
  stickerArtCache.set(key, url);
  return url;
}

function CaseStickers({ card }: { card: UserCard }) {
  const stickers = caseStickers(card);
  if (!stickers.length) return null;

  return (
    <section className={s.stickers} aria-labelledby="tape-stickers">
      <SectionLabel as="h3" id="tape-stickers">
        STICKERS
      </SectionLabel>
      <Panel className={s.stickerPanel}>
        <ul className={s.stickerList}>
          {stickers.map((st, i) => {
            const art = stickerArt(st.id, card.pulled_at);
            return (
              <li key={`${st.id}-${i}`} className={s.stickerRow}>
                <span className={s.stickerArt} aria-hidden="true">
                  {art && <img src={art} alt="" width={72} height={54} />}
                </span>
                <span className={s.stickerName}>{st.name}</span>
                <span className={s.stickerTags}>
                  {st.poolType === 'seasonal' && <span className={s.stickerSeason}>SEASONAL</span>}
                  <span className={s.stickerRarity} style={{ background: rarityBg(st.rarity), color: rarityFg(st.rarity) }}>
                    {rarityName(st.rarity)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </section>
  );
}

function PlayGlyph() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24">
      <polygon points="6,4 20,12 6,20" fill="currentColor" />
    </svg>
  );
}

/* ==========================================================================
   Recycle sheet (hf-recycler)
   ========================================================================== */

const FAREWELL_SKIP = new Set(['THE', 'A', 'AN', 'MY', 'WHEN', 'HOW', 'WHY', 'POV', 'I', 'THIS', 'THAT', 'WE', 'YOU', 'OF', 'IN', 'ON', 'TO', 'AND', 'IS']);

/** "SO LONG, GOAT." uses the first meaningful word of the title. */
function farewellWord(title: string) {
  const words = title.toUpperCase().split(/[^A-Z0-9']+/).filter(Boolean);
  return words.find((w) => w.length > 1 && !FAREWELL_SKIP.has(w)) || words[0] || 'CASSETTE';
}

function copyCaseLabel(c: UserCard): string {
  return hasFinish(c)
    ? (c.case_impact?.display_name || finishName(c.holo_variant)).toUpperCase()
    : 'STANDARD';
}

function copyDetailParts(c: UserCard): string[] {
  const stickers = copyStickerDescriptors(c);
  const stickerNames = stickers.map((st) => (st.param ? `${st.name} (${st.param})` : st.name));
  const decos = exemplarDecorativeStickers(c)
    .filter((d) => !(c.is_early_pull && d.code === 'upgraded'))
    .map((d) => d.label);
  return [
    ...stickerNames,
    c.is_early_pull ? 'UPGRADED' : '',
    c.pulled_before_release ? 'Avant-sortie' : '',
    c.serial_number ? `No. ${String(c.serial_number).padStart(3, '0')}` : '',
    ...decos,
  ].filter(Boolean);
}

/** Short human name for a kept exemplar. */
function keptName(c: UserCard) {
  const parts = copyDetailParts(c);
  const base = hasFinish(c)
    ? `boîtier ${c.case_impact?.display_name || finishName(c.holo_variant)}`
    : parts.length > 0
      ? 'Standard'
      : 'Standard';
  return parts.length > 0 ? `${base} · ${parts.join(', ')}` : base;
}

function formatMult(ratio: number) {
  return `×${parseFloat(ratio.toFixed(2))}`;
}

interface CopyComboGroup {
  key: string;
  representative: UserCard;
  /** Ordered so the currently viewed card sits LAST (preserved whenever qty < cards.length). */
  cards: UserCard[];
  isSpecial: boolean;
  containsViewedCard: boolean;
  unitShards: number;
  caseLabel: string;
  detailLabel: string;
}

interface RecycleSheetProps {
  open: boolean;
  card: UserCard;
  copies: UserCard[];
  busy: boolean;
  result: {
    recycledIds: string[];
    count: number;
    gain: number;
    before: number;
    after: number;
    copiesLeftAfter?: number;
  } | null;
  onConfirm: (selected: UserCard[]) => Promise<void>;
  /** Called with the recycled card ids (and updated copiesLeft if known) when the sheet closes after a recycle. */
  onClose: (recycledIds: string[] | null, copiesLeftAfter?: number) => void;
}

function RecycleSheet({ open, card, copies, busy, result, onConfirm, onClose }: RecycleSheetProps) {
  const titleId = useId();
  const [selectedCounts, setSelectedCounts] = useState<Record<string, number>>({});
  const userTouchedRef = useRef(false);

  const activeCopies = useMemo(
    () => (copies.length ? copies : [card]).filter((c) => !c.is_recycled),
    [copies, card],
  );

  const recyclable = useMemo(
    () =>
      activeCopies.filter(
        (c) =>
          !c.locked_by_trade_id &&
          !c.is_recycled &&
          !c.locked_in_top5_week &&
          !c.is_locked_for_trade_or_recycle &&
          !c.in_album,
      ),
    [activeCopies],
  );

  const lockedCount = Math.max(0, activeCopies.length - recyclable.length);

  /** Group all recyclable copies by exact (boîtier + stickers + tags) combination. */
  const groups = useMemo<CopyComboGroup[]>(() => {
    const map = new Map<string, UserCard[]>();
    for (const c of recyclable) {
      const key = copyComboKey(c);
      const bucket = map.get(key);
      if (bucket) bucket.push(c);
      else map.set(key, [c]);
    }
    const list: CopyComboGroup[] = [];
    for (const [key, groupCards] of map.entries()) {
      // Keep the currently viewed card LAST so partial recycling of this group preserves it.
      const ordered = [...groupCards].sort((a, b) => Number(a.id === card.id) - Number(b.id === card.id));
      const viewed = ordered.find((c) => c.id === card.id);
      const rep = viewed || ordered[0];
      list.push({
        key,
        representative: rep,
        cards: ordered,
        isSpecial: !isPlain(rep),
        containsViewedCard: Boolean(viewed),
        unitShards: rep.recycle_value_shards,
        caseLabel: copyCaseLabel(rep),
        detailLabel: copyDetailParts(rep).join(' · '),
      });
    }
    return list.sort(
      (a, b) =>
        Number(a.isSpecial) - Number(b.isSpecial) ||
        a.unitShards - b.unitShards ||
        Number(b.containsViewedCard) - Number(a.containsViewedCard),
    );
  }, [recyclable, card.id]);

  const standardGroups = useMemo(() => groups.filter((g) => !g.isSpecial), [groups]);
  const specialGroups = useMemo(() => groups.filter((g) => g.isSpecial), [groups]);
  const totalStandardCount = useMemo(
    () => standardGroups.reduce((sum, g) => sum + g.cards.length, 0),
    [standardGroups],
  );
  const totalSpecialCount = useMemo(
    () => specialGroups.reduce((sum, g) => sum + g.cards.length, 0),
    [specialGroups],
  );

  /** Default selection on sheet open: recycle spare standards in bulk, keep specials & at least 1 copy. */
  const computeDefaultCounts = useCallback((): Record<string, number> => {
    const next: Record<string, number> = {};
    for (const g of groups) next[g.key] = 0;

    if (recyclable.length <= 1) {
      if (groups[0]) next[groups[0].key] = groups[0].cards.length;
      return next;
    }

    if (standardGroups.length > 0) {
      const hasNonStandardKept = specialGroups.length > 0 || lockedCount > 0;
      let remainingToKeep = hasNonStandardKept ? 0 : 1;
      for (const g of standardGroups) {
        const keepHere = remainingToKeep > 0 ? Math.min(remainingToKeep, g.cards.length) : 0;
        next[g.key] = Math.max(0, g.cards.length - keepHere);
        remainingToKeep -= keepHere;
      }
      return next;
    }

    // Only special copies exist: pre-select 1 copy of the currently viewed card so user opts in consciously
    const viewedGroup = groups.find((g) => g.containsViewedCard) || groups[0];
    if (viewedGroup) next[viewedGroup.key] = 1;
    return next;
  }, [groups, recyclable.length, standardGroups, specialGroups.length, lockedCount]);

  const groupsSignature = useMemo(
    () => groups.map((g) => `${g.key}:${g.cards.length}`).join('|'),
    [groups],
  );

  useEffect(() => {
    if (!open) {
      userTouchedRef.current = false;
      return;
    }
    if (result || userTouchedRef.current) return;
    setSelectedCounts(computeDefaultCounts());
    // Re-run only on open or if copies finish loading before the user interacts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, result, groupsSignature]);

  const selectedCopies = useMemo(() => {
    const picked: UserCard[] = [];
    for (const g of groups) {
      const qty = Math.max(0, Math.min(g.cards.length, selectedCounts[g.key] ?? 0));
      if (qty > 0) picked.push(...g.cards.slice(0, qty));
    }
    return picked;
  }, [groups, selectedCounts]);

  const selectedIdSet = useMemo(() => new Set(selectedCopies.map((c) => c.id)), [selectedCopies]);
  const keptCopies = useMemo(
    () => activeCopies.filter((c) => !selectedIdSet.has(c.id)),
    [activeCopies, selectedIdSet],
  );

  const selectedCount = selectedCopies.length;
  const selectedStandardCount = useMemo(
    () => selectedCopies.filter((c) => isPlain(c)).length,
    [selectedCopies],
  );
  const selectedSpecialCount = selectedCount - selectedStandardCount;
  const includeSpecialsOn = selectedSpecialCount > 0;
  const totalGain = useMemo(
    () => selectedCopies.reduce((sum, c) => sum + c.recycle_value_shards, 0),
    [selectedCopies],
  );

  const total = Math.max(1, activeCopies.length);
  const isBulkEligible = recyclable.length > 1;
  const isLost = Boolean(card.is_lost_media || card.short.status === 'lost_media');
  const plainOpt = standardGroups[0]?.representative;

  const setGroupQty = (group: CopyComboGroup, nextQty: number) => {
    userTouchedRef.current = true;
    const clamped = Math.max(0, Math.min(group.cards.length, nextQty));
    sound.click(clamped > 0 ? 1.0 : 0.9);
    setSelectedCounts((prev) => ({ ...prev, [group.key]: clamped }));
  };

  const toggleGroup = (group: CopyComboGroup) => {
    const current = selectedCounts[group.key] ?? 0;
    setGroupQty(group, current > 0 ? 0 : group.cards.length);
  };

  /** Toggle switch: include/exclude special exemplars in the bulk selection. */
  const handleToggleIncludeSpecials = () => {
    userTouchedRef.current = true;
    sound.click(includeSpecialsOn ? 0.9 : 1.05);
    setSelectedCounts((prev) => {
      const next: Record<string, number> = { ...prev };
      if (includeSpecialsOn) {
        for (const g of specialGroups) next[g.key] = 0;
      } else {
        const hasOtherSpecials = specialGroups.some((g) => !g.containsViewedCard || g.cards.length > 1);
        for (const g of specialGroups) {
          if (hasOtherSpecials && g.containsViewedCard) {
            next[g.key] = Math.max(0, g.cards.length - 1);
          } else {
            next[g.key] = g.cards.length;
          }
        }
        // If no standard was selected yet, also include all standards for a full batch
        if (totalStandardCount > 0 && selectedStandardCount === 0) {
          for (const g of standardGroups) next[g.key] = g.cards.length;
        }
      }
      return next;
    });
  };

  const applyPresetOne = () => {
    userTouchedRef.current = true;
    sound.click(0.95);
    const next: Record<string, number> = {};
    for (const g of groups) next[g.key] = 0;
    const target = groups.find((g) => g.containsViewedCard) || groups[0];
    if (target) next[target.key] = 1;
    setSelectedCounts(next);
  };

  const applyPresetStandards = () => {
    userTouchedRef.current = true;
    sound.click(1.0);
    const next: Record<string, number> = {};
    for (const g of groups) next[g.key] = 0;
    const hasKeptOutsideStandard = specialGroups.length > 0 || lockedCount > 0;
    let keepLeft = hasKeptOutsideStandard ? 0 : 1;
    for (const g of standardGroups) {
      const keepHere = keepLeft > 0 ? Math.min(keepLeft, g.cards.length) : 0;
      next[g.key] = Math.max(0, g.cards.length - keepHere);
      keepLeft -= keepHere;
    }
    setSelectedCounts(next);
  };

  const applyPresetAllExceptViewed = () => {
    userTouchedRef.current = true;
    sound.click(1.05);
    const next: Record<string, number> = {};
    for (const g of groups) {
      if (g.containsViewedCard) {
        next[g.key] = Math.max(0, g.cards.length - 1);
      } else {
        next[g.key] = g.cards.length;
      }
    }
    setSelectedCounts(next);
  };

  const applyPresetAll = () => {
    userTouchedRef.current = true;
    sound.click(1.05);
    const next: Record<string, number> = {};
    for (const g of groups) next[g.key] = g.cards.length;
    setSelectedCounts(next);
  };

  // Single-copy breakdown when recycling 1 copy
  const singleSelected = selectedCopies.length === 1 ? selectedCopies[0] : null;
  const showSingleCalc =
    Boolean(singleSelected) &&
    Boolean(plainOpt) &&
    !isLost &&
    (plainOpt?.recycle_value_shards ?? 0) > 0 &&
    !singleSelected?.is_early_pull &&
    !singleSelected?.serial_number;

  // Box-set last copy warning applies only when ALL copies of this film are being recycled
  const willLoseLastCopy = selectedCount > 0 && keptCopies.length === 0;
  const boxWarnings = willLoseLastCopy ? getLastCopyBoxWarnings(card, 1) : [];

  const warningLines: string[] = [];
  for (const bw of boxWarnings) {
    warningLines.push(bw.line);
  }
  if (isLost && selectedCount > 0) {
    warningLines.push('Film ARCHIVED : recyclage au barème normal × palier de boîtier (ce film ne se drope plus).');
  }
  if (selectedSpecialCount > 0) {
    warningLines.push(
      selectedSpecialCount === 1
        ? '1 exemplaire spécial sélectionné : son boîtier et/ou ses stickers seront définitivement perdus.'
        : `${selectedSpecialCount} exemplaires spéciaux sélectionnés : leurs boîtiers et/ou stickers seront définitivement perdus.`,
    );
  }
  if (willLoseLastCopy && total > 1) {
    warningLines.push('Tu recycles tous tes exemplaires : tu ne posséderas plus cette cassette.');
  }

  const keptSummary = useMemo(() => {
    if (keptCopies.length === 0) return null;
    if (keptCopies.length === 1) {
      return `Tu gardes 1 exemplaire : ${keptName(keptCopies[0])}.`;
    }
    const specialKept = keptCopies.filter((c) => !isPlain(c));
    if (specialKept.length === 1) {
      return `Tu gardes ${keptCopies.length} exemplaires (dont ${keptName(specialKept[0])}).`;
    }
    if (specialKept.length > 1) {
      return `Tu gardes ${keptCopies.length} exemplaires (dont ${specialKept.length} spéciaux).`;
    }
    return `Tu gardes ${keptCopies.length} exemplaires Standard.`;
  }, [keptCopies]);

  const emitLastCopyChoice = (choice: 'confirmed' | 'cancelled') => {
    for (const bw of boxWarnings) {
      const props = {
        choice,
        context: 'recycle',
        slug: bw.slug,
        position: bw.position,
        video_id: card.video_id,
      };
      trackEvent('box_last_copy_warning', props);
      api.trackBoxEvent('box_last_copy_warning', bw.slug, props);
    }
  };

  const handleDismiss = () => {
    if (!result && boxWarnings.length > 0) {
      emitLastCopyChoice('cancelled');
    }
    onClose(result?.recycledIds ?? null, result?.copiesLeftAfter);
  };

  const remainingAfterResult = useMemo(() => {
    if (!result) return [];
    const recycledSet = new Set(result.recycledIds);
    return activeCopies.filter((c) => !recycledSet.has(c.id));
  }, [result, activeCopies]);

  const swapCardId = (singleSelected || card).id;

  return (
    <Sheet open={open} onClose={handleDismiss} labelledBy={titleId}>
      {result ? (
        <>
          <h2 id={titleId} className={s.sheetTitle}>
            {result.count > 1 ? `${result.count} CASSETTES RECYCLÉES` : 'RECYCLÉE'}
          </h2>
          <LcdPanel className={s.done} role="status">
            <span className={[s.spark, s.sparkA].join(' ')} aria-hidden="true">
              <ShardIcon size={12} />
            </span>
            <span className={[s.spark, s.sparkB].join(' ')} aria-hidden="true">
              <ShardIcon size={12} />
            </span>
            <span className={s.doneGain}>+{result.gain}</span>
            <span className={s.doneLine}>
              BOBINES · {result.before} → {result.after}
            </span>
            <span className={s.doneBye}>
              {result.count > 1
                ? `${result.count} EXEMPLAIRES RECYCLÉS.`
                : isLost
                  ? 'EXEMPLAIRE ARCHIVED RECYCLÉ.'
                  : `AU REVOIR, ${farewellWord(card.short.clean_title)}.`}
            </span>
          </LcdPanel>
          {remainingAfterResult.length > 0 ? (
            <>
              <Key variant="alu" size="lg" block onClick={handleDismiss}>
                CONTINUER ({remainingAfterResult.length} RESTANTE{remainingAfterResult.length > 1 ? 'S' : ''})
              </Key>
              <TextLink to="/tapes" className={s.shopLink}>
                Retour à ma vidéothèque
              </TextLink>
            </>
          ) : (
            <KeyLink variant="alu" size="lg" block to="/tapes" replace>
              RETOUR À MA VIDÉOTHÈQUE
            </KeyLink>
          )}
          <TextLink to="/shop" className={s.shopLink}>
            Utiliser mes Bobines en boutique
          </TextLink>
        </>
      ) : (
        <>
          <h2 id={titleId} className={s.sheetTitle}>
            {isBulkEligible ? 'RECYCLER DES EXEMPLAIRES' : 'RECYCLER CETTE CASSETTE ?'}
          </h2>

          <div className={s.who}>
            <span className={s.mini} style={{ background: rarityBg(card.current_rarity) }} aria-hidden="true">
              <span className={s.miniLabel} style={{ background: labelBg((singleSelected || card).holo_variant) }} />
              <span className={s.miniWindow} />
            </span>
            <span className={s.whoText}>
              <span className={s.whoTitle}>{card.short.clean_title}</span>
              <span className={s.whoMeta}>
                {rarityName(card.current_rarity).toUpperCase()}
                {isLost ? ' · ARCHIVED' : ''}
                {total > 1 ? ` · ${total} EXEMPLAIRES` : ''}
                {lockedCount > 0 ? ` (${lockedCount} VERROUILLÉ${lockedCount > 1 ? 'S' : ''})` : ''}
              </span>
            </span>
          </div>

          {isBulkEligible && (
            <div className={s.bulkControls}>
              <div className={s.presetRow} role="group" aria-label="Sélection rapide">
                <button
                  type="button"
                  className={s.presetBtn}
                  data-active={selectedCount === 1}
                  onClick={applyPresetOne}
                >
                  1 seule
                </button>
                {totalStandardCount > 0 && (
                  <button
                    type="button"
                    className={s.presetBtn}
                    data-active={
                      selectedSpecialCount === 0 &&
                      selectedStandardCount ===
                        (totalSpecialCount > 0 || lockedCount > 0
                          ? totalStandardCount
                          : Math.max(1, totalStandardCount - 1))
                    }
                    onClick={applyPresetStandards}
                  >
                    {totalSpecialCount > 0 || lockedCount > 0
                      ? `Standards (×${totalStandardCount})`
                      : `Garder 1 (×${Math.max(1, totalStandardCount - 1)})`}
                  </button>
                )}
                {recyclable.length > 1 && (
                  <button
                    type="button"
                    className={s.presetBtn}
                    data-active={
                      selectedCount === recyclable.length - 1 && !selectedIdSet.has(card.id)
                    }
                    onClick={applyPresetAllExceptViewed}
                  >
                    Tout sauf celle-ci
                  </button>
                )}
                {totalSpecialCount === 0 && (
                  <button
                    type="button"
                    className={s.presetBtn}
                    data-active={selectedCount === recyclable.length}
                    onClick={applyPresetAll}
                  >
                    Tout (×{recyclable.length})
                  </button>
                )}
              </div>

              {totalSpecialCount > 0 && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeSpecialsOn}
                  className={s.specialToggle}
                  onClick={handleToggleIncludeSpecials}
                >
                  <span className={s.specialToggleText}>
                    <span className={s.specialToggleTitle}>
                      <Sparkles size={13} strokeWidth={2.4} aria-hidden="true" />
                      Inclure les spéciales
                    </span>
                    <span className={s.specialToggleSub}>
                      {totalSpecialCount} exemplaire{totalSpecialCount > 1 ? 's' : ''} avec boîtier ou sticker
                    </span>
                  </span>
                  <span className={s.switchTrack} aria-hidden="true">
                    <span className={s.switchThumb} />
                  </span>
                </button>
              )}

              <div className={s.comboList} role="group" aria-label="Exemplaires par boîtier et stickers">
                {groups.map((g) => {
                  const qty = Math.max(0, Math.min(g.cards.length, selectedCounts[g.key] ?? 0));
                  const isChecked = qty > 0;
                  const keptHere = g.cards.length - qty;
                  return (
                    <div
                      key={g.key}
                      className={s.comboRow}
                      data-selected={isChecked}
                      data-special={g.isSpecial}
                    >
                      <button
                        type="button"
                        className={s.comboMain}
                        aria-pressed={isChecked}
                        onClick={() => toggleGroup(g)}
                      >
                        <span className={s.comboCheck} aria-hidden="true">
                          {isChecked && <Check size={12} strokeWidth={3} />}
                        </span>
                        <span
                          className={s.swatch}
                          style={{ background: labelBg(g.representative.holo_variant) }}
                          aria-hidden="true"
                        />
                        <span className={s.comboInfo}>
                          <span className={s.comboTop}>
                            <span className={s.copyLabel}>{g.caseLabel}</span>
                            {g.isSpecial && <span className={s.comboBadgeSpecial}>SPÉCIALE</span>}
                            {g.containsViewedCard && <span className={s.comboBadgeViewed}>AFFICHÉE</span>}
                          </span>
                          {g.detailLabel && <span className={s.comboDetail}>{g.detailLabel}</span>}
                          <span className={s.comboMeta}>
                            <span className={s.copyValue}>
                              <ShardIcon size={10} />
                              {g.unitShards}
                            </span>
                            {g.cards.length > 1 && (
                              <span className={s.comboKept}>
                                {keptHere > 0 ? `· ${keptHere} gardée${keptHere > 1 ? 's' : ''}` : '· tout recycler'}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>

                      {g.cards.length > 1 ? (
                        <div className={s.stepper} aria-label={`Quantité à recycler pour ${g.caseLabel}`}>
                          <button
                            type="button"
                            className={s.stepBtn}
                            disabled={qty <= 0}
                            aria-label="Retirer un exemplaire"
                            onClick={() => setGroupQty(g, qty - 1)}
                          >
                            <Minus size={13} strokeWidth={2.6} aria-hidden="true" />
                          </button>
                          <span className={s.stepCount}>
                            {qty}/{g.cards.length}
                          </span>
                          <button
                            type="button"
                            className={s.stepBtn}
                            disabled={qty >= g.cards.length}
                            aria-label="Ajouter un exemplaire"
                            onClick={() => setGroupQty(g, qty + 1)}
                          >
                            <Plus size={13} strokeWidth={2.6} aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={s.singleStatePill}
                          data-selected={isChecked}
                          onClick={() => toggleGroup(g)}
                        >
                          {isChecked ? 'RECYCLER' : 'GARDER'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <LcdPanel className={s.calc}>
            {showSingleCalc && plainOpt && singleSelected ? (
              <>
                <div className={s.calcLine}>
                  <span>BASE {rarityName(card.current_rarity).toUpperCase()}</span>
                  <span>{plainOpt.recycle_value_shards}</span>
                </div>
                <div className={s.calcLine}>
                  <span>
                    {hasFinish(singleSelected)
                      ? `BOÎTIER ${finishName(singleSelected.holo_variant).toUpperCase()}`
                      : 'STANDARD'}
                  </span>
                  <span>{formatMult(totalGain / plainOpt.recycle_value_shards)}</span>
                </div>
              </>
            ) : (
              isBulkEligible && (
                <div className={s.calcLine}>
                  <span>
                    {selectedCount} CASSETTE{selectedCount > 1 ? 'S' : ''}
                    {selectedSpecialCount > 0 ? ` (${selectedSpecialCount} SPÉCIALE${selectedSpecialCount > 1 ? 'S' : ''})` : ''}
                  </span>
                  <span>{keptCopies.length} GARDÉE{keptCopies.length > 1 ? 'S' : ''}</span>
                </div>
              )
            )}
            <div className={s.calcTotal}>
              <span>TU REÇOIS</span>
              <span className={s.calcGain}>
                <ShardIcon size={20} />+{totalGain}
              </span>
            </div>
          </LcdPanel>

          {warningLines.length > 0 && (
            <div role="note" className={s.warn}>
              <TriangleAlert size={18} strokeWidth={2.2} className={s.warnIcon} aria-hidden="true" />
              <div className={s.warnBody}>
                {warningLines.map((line, i) => (
                  <span key={i}>{i === 0 ? <b>{line}</b> : line}</span>
                ))}
              </div>
            </div>
          )}
          {keptSummary && selectedCount > 0 && (
            <p role="note" className={s.keep}>
              {keptSummary}
            </p>
          )}

          <Link to={`/swap/new?cardId=${swapCardId}`} className={s.swapInstead} onClick={() => sound.click(1.0)}>
            <span>Proposer un échange à la place</span>
            <ChevronRight size={14} strokeWidth={2.6} aria-hidden="true" />
          </Link>

          <div className={s.sheetKeys}>
            <Key variant="navy" className={s.sheetKey} onClick={handleDismiss}>
              GARDER
            </Key>
            <Key
              variant="alu"
              className={s.sheetKey}
              disabled={busy || selectedCount === 0}
              onClick={() => {
                if (boxWarnings.length > 0) emitLastCopyChoice('confirmed');
                void onConfirm(selectedCopies);
              }}
            >
              {selectedCount > 1 ? `RECYCLER (${selectedCount})` : 'RECYCLER'}{' '}
              <span className={s.gainInline}>
                <ShardIcon size={10} />+{totalGain}
              </span>
            </Key>
          </div>
        </>
      )}
    </Sheet>
  );
}
