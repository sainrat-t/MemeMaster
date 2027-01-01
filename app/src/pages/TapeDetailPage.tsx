// Lieu village (B3) : Le magnétoscope
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, BookImage, Check, ChevronRight, Lock, Minus, Play, Plus, RefreshCw, Share, Sparkles, Trash2, TriangleAlert } from 'lucide-react';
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
import { Jaquette } from '../components/cassette/Jaquette';
import { Recto, type ActionFiche } from '../components/cassette/Recto';
import f from '../components/cassette/Fiche.module.css';
import { comparerExemplaires } from '../components/cassette/exemplaires';
import { ProgrammerSalleSheet } from '../components/ProgrammerSalleSheet';
import { StudioStage3D, type StudioStage3DHandle } from '../components/StudioStage3D';
import {
  finishName,
  labelBg,
  rarityBg,
  rarityName,
  shareOrCopy,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { getPublicWebOrigin } from '../native/runtime';
import { useProgrammation } from '../hooks/useProgrammation';
import { urlVisiteIle, useVoyageIle } from '../hooks/useVoyageIle';
import { FR } from '../i18n/fr';
import { RARITIES, STICKER_CATALOG } from '../poc/catalog.js';
import { hasPreReleaseTag, hasSubBadgerPromo } from '../poc/cinemaMeta.js';
import type { StudioScene } from '../poc/scene/StudioScene.js';
import { sound } from '../poc/sound.js';
import { trackEvent } from '../utils/analytics';
import { getLastCopyBoxWarnings } from '../utils/boxSetGuard';
import { hasSeenPostTutoHint, markPostTutoHintSeen, POST_TUTO_HINT_COPY } from '../utils/postTutoHints';
import { DecorMonde } from '../monde/DecorMonde';
import { BoutonBobines, BoutonFermer, BoutonRetour, Feuille, PastilleBobines } from '../ui';
import { empechement } from './swapUtils';
import s from './TapeDetailPage.module.css';

type CardDetail = UserCard & { trade_history?: Array<{ from_username: string; to_username: string; traded_at: string }> };
type Face = 'recto' | 'verso';

/** Cadrage de la cassette dans la part visible du décor : entière côté jeu, réduite en haut côté film. */
const CADRAGE = { recto: { haut: 0.06, taille: 0.9 }, verso: { haut: 0.265, taille: 0.5 } };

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

export function TapeDetailPage({
  visite,
}: {
  visite?: { hote: string; code?: string | null };
} = {}) {
  const { cardId = '' } = useParams();
  const navigate = useNavigate();
  const voyage = useVoyageIle();
  const estVisite = Boolean(visite);
  const { user, prefs, refreshAll, showToast, adjustShardsOptimistic, setShardsBalanceDirect } = useApp();
  const prog = useProgrammation();
  const stageRef = useRef<StudioStage3DHandle>(null);
  const stageSectionRef = useRef<HTMLElement | null>(null);
  const [programmerOpen, setProgrammerOpen] = useState(false);

  const [card, setCard] = useState<CardDetail | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [copies, setCopies] = useState<UserCard[]>([]);
  const [occupe, setOccupe] = useState(false);
  const [face, setFace] = useState<Face>('recto');
  const ficheRef = useRef<HTMLDivElement | null>(null);
  const defileRef = useRef<HTMLDivElement | null>(null);
  const copiesRef = useRef<UserCard[]>([]);
  copiesRef.current = copies;
  const [playing, setPlaying] = useState(false);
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
  const shownRef = useRef<{ scene: StudioScene; cardId: string; filmId: string } | null>(null);

  useEffect(() => {
    return () => {
      window.clearTimeout(harvestTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setOccupe(false);
    setPlaying(false);
    setRecycleOpen(false);
    setRecycling(false);
    setRecycleResult(null);
    // Un autre exemplaire du même film : la page reste en place, seule la cassette change
    const exemplaire = copiesRef.current.find((c) => c.id === cardId);
    if (exemplaire) setCard(exemplaire);
    else setLoadState('loading');
    let actif = true;
    const req = visite
      ? api.getIslandCardDetail(visite.hote, cardId, visite.code)
      : api.getCardDetail(cardId);
    req
      .then((c) => {
        if (!actif) return;
        setCard(c);
        setLoadState('ready');
      })
      .catch(() => {
        if (!actif || exemplaire) return;
        setCard(null);
        setLoadState('missing');
      });
    return () => {
      actif = false;
    };
  }, [cardId, visite?.hote, visite?.code]);

  const loadCopies = useCallback(
    (c: UserCard) => {
      const req = visite
        ? api.getIslandInventory(visite.hote, { code: visite.code, video_id: c.video_id })
        : api.getAllInventory({ video_id: c.video_id });
      req
        .then((inv) => {
          const same = inv.filter((x) => x.video_id === c.video_id && !x.is_recycled);
          const tous = same.some((x) => x.id === c.id) ? same : [c, ...same];
          setCopies(tous.sort(comparerExemplaires));
        })
        .catch(() => setCopies([c]));
    },
    [visite?.hote, visite?.code],
  );

  const filmId = card?.video_id;
  useEffect(() => {
    if (card) loadCopies(card);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filmId, loadCopies]);

  useEffect(() => {
    if (estVisite || !user?.tutorial_completed || copies.length < 2 || playing) return;
    if (hasSeenPostTutoHint(user.id, 'first_duplicate')) return;
    markPostTutoHintSeen(user.id, 'first_duplicate');
    setDupHintOpen(true);
  }, [estVisite, user?.id, user?.tutorial_completed, copies.length, playing]);

  const mountCardOnScene = useCallback(
    (scene: StudioScene, c: CardDetail) => {
      if (shownRef.current?.scene === scene && shownRef.current.cardId === c.id) return;
      const memeFilm = shownRef.current?.scene === scene && shownRef.current.filmId === c.video_id;
      shownRef.current = { scene, cardId: c.id, filmId: c.video_id };
      const pocTape = userCardToPocTape(c);
      if (memeFilm) {
        // D'un exemplaire à l'autre, on compare : la cassette glisse sans rejouer sa découverte
        scene.showCassette(pocTape, { direction: 1, rarityGlow: glowFor(c.current_rarity) });
        return;
      }
      const hasStickers =
        (Array.isArray(pocTape.stickers) && pocTape.stickers.length > 0) ||
        Boolean(pocTape.serial) ||
        hasPreReleaseTag(pocTape) ||
        hasSubBadgerPromo(pocTape);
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

  /** La 3D donne son angle à chaque image ; la feuille suit, et change de face quand la cassette est de profil. */
  const brancherScene = (scene: StudioScene) => {
    scene.suivreRetournement({
      ...CADRAGE,
      surTour: (tour: number) => {
        ficheRef.current?.style.setProperty('--tour', tour.toFixed(4));
        setFace(tour > 0.5 ? 'verso' : 'recto');
      },
    });
    if (card) mountCardOnScene(scene, card);
  };

  /** Pendant la découverte, un toucher la termine ; ensuite, il retourne la cassette. */
  const handleRetourner = (surLaCassette: boolean) => {
    const scene = stageRef.current?.scene;
    if (!scene || !card || occupe || playing) return;
    if (scene.mode === 'revealing') {
      scene.skipActiveReveal();
      if (surLaCassette) return;
    }
    sound.click(0.95);
    scene.retourner();
  };

  /** La cassette sort de son boîtier, entre dans le magnétoscope et lance la bande-annonce. */
  const handlePlay = () => {
    const scene = stageRef.current?.scene;
    if (!card || occupe || playing) return;
    if (!scene) {
      navigate(`/tape/${card.id}/play`);
      return;
    }
    if (scene.mode === 'revealing') scene.skipActiveReveal();
    setPlaying(true);
  };

  const handleEjectPlayer = async () => {
    setPlaying(false);
    setOccupe(true);
    await stageRef.current?.scene?.putCassetteInCase({ onSlideIn: () => sound.tapeSlide(false), onLidClose: () => sound.lidClose() });
    setOccupe(false);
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
    const scrolledDistance = defileRef.current?.scrollTop ?? 0;
    const behavior: ScrollBehavior = prefs.reduced_motion ? 'auto' : 'smooth';
    defileRef.current?.scrollTo({ top: 0, behavior });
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
    setOccupe(true);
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
      setOccupe(false);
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
    if (outcome === 'copied') showToast('Lien copié');
  };

  const retourCollectionUrl = visite
    ? `/ile/@${encodeURIComponent(visite.hote)}/tapes${visite.code ? `?code=${encodeURIComponent(visite.code)}` : ''}`
    : user && !user.tutorial_completed
      ? '/tutorial?vue=cassettes'
      : '/tapes';

  if (loadState !== 'ready' || !card) {
    return (
      <div className={f.fiche} aria-busy={loadState === 'loading'}>
        {loadState === 'missing' ? (
          <p className={f.absente} role="alert">Cette cassette n’est plus là</p>
        ) : (
          <div className={f.scene} />
        )}
        <div className={f.haut}>
          <BoutonFermer
            float
            onClick={visite ? () => navigate(urlVisiteIle(visite.hote, visite.code)) : undefined}
            ariaLabel={visite ? `Revenir sur l’île de @${visite.hote}` : undefined}
          />
          <BoutonRetour to={retourCollectionUrl} ariaLabel="Revenir à la Vidéothèque" />
        </div>
      </div>
    );
  }

  const filmStatus = String(card.short.film_status || '').toUpperCase();
  const archive = Boolean(card.is_lost_media || card.short.status === 'lost_media' || filmStatus === 'ARCHIVED');
  const recyclable = copies.filter((c) => !c.locked_by_trade_id && !c.is_locked_for_trade_or_recycle && !c.in_album);
  const hasTrailer = Boolean(String(card.short.trailer_youtube_key || '').trim());
  const estAlignable = !archive && filmStatus !== 'POSTPONED' && filmStatus !== 'SORTIE_REPORTEE';
  const salleProgrammee = prog.sallesProchaines.find((r) => r.cardId === card.id) ?? null;
  const programmees = new Set(prog.sallesProchaines.flatMap((r) => r.cardId ?? []));
  const verrou = empechement(card, programmees) ?? (card.is_locked_for_trade_or_recycle ? 'Programmée' : null);
  const immobile = occupe || playing || recycling;

  const actions: ActionFiche[] = estVisite
    ? []
    : [
    {
      nom: 'Échanger',
      sous: verrou === 'Album' ? 'Dans ton Album' : (verrou ?? `contre ${rarityName(card.current_rarity)}`),
      icone: verrou ? <Lock size={22} strokeWidth={2.4} aria-hidden="true" /> : <ArrowLeftRight size={22} strokeWidth={2.4} aria-hidden="true" />,
      bloquee: Boolean(verrou),
      onClick: () => {
        sound.click(1.0);
        navigate(`/swap/new?cardId=${card.id}`);
      },
    },
    {
      nom: 'Album',
      sous: card.in_album ? 'Déjà dedans' : card.locked_by_trade_id ? 'En échange' : 'FloydBook',
      icone: card.locked_by_trade_id ? <Lock size={22} strokeWidth={2.4} aria-hidden="true" /> : <BookImage size={22} strokeWidth={2.4} aria-hidden="true" />,
      bloquee: Boolean(card.locked_by_trade_id),
      onClick: () => {
        sound.click(1.0);
        navigate(card.in_album ? '/tapes?album=1' : `/tapes?album=1&carte=${card.id}`);
      },
    },
    {
      nom: 'Recycler',
      sous: recyclable.length ? `+${(recyclable.find((c) => c.id === card.id) ?? recyclable[0]).recycle_value_shards}` : verrou === 'Album' ? 'Dans ton Album' : (verrou ?? 'Verrouillée'),
      bobines: recyclable.length > 0,
      icone: recyclable.length ? <Trash2 size={22} strokeWidth={2.4} aria-hidden="true" /> : <Lock size={22} strokeWidth={2.4} aria-hidden="true" />,
      bloquee: recyclable.length === 0 || immobile,
      onClick: () => {
        setRecycleResult(null);
        setRecycleOpen(true);
      },
    },
  ];

  return (
    <div className={f.fiche} ref={ficheRef}>
      <div className={f.defile} ref={defileRef}>
        <section ref={stageSectionRef} tabIndex={-1} className={`${f.scene}${playing ? ` ${f.projection}` : ''}`} aria-label={tapeA11y(card, Math.max(1, copies.length))}>
          <DecorMonde vue="rayons" secours="/scenes/le-hall.jpg" className={f.decor} />
          <div className={f.voile} />
          <div className={f.canvas}>
            <StudioStage3D
              ref={stageRef}
              fullStage
              vcrPlaybackActive={playing}
              reducedMotion={prefs.reduced_motion}
              onReady={brancherScene}
              onTapObject={() => handleRetourner(true)}
            >
              {playing && (
                <CamcorderPlayer
                  card={card}
                  scene={stageRef.current?.scene ?? null}
                  extractFromCase
                  onEject={() => void handleEjectPlayer()}
                  onFirstWatch={estVisite ? undefined : () => markWatched(card)}
                />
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
          </div>
        </section>

        <div className={f.feuille} data-face={face}>
          <div className={f.pastilles}>
            {hasTrailer && (
              <button type="button" onClick={handlePlay} disabled={immobile}>
                <Play size={16} strokeWidth={2.6} fill="currentColor" aria-hidden="true" />
                Bande-annonce
              </button>
            )}
            <button type="button" onClick={() => handleRetourner(false)} disabled={immobile}>
              <RefreshCw size={17} strokeWidth={2.6} aria-hidden="true" />
              {face === 'recto' ? 'Verso' : 'Recto'}
            </button>
          </div>
          <div className={f.face}>
            {face === 'verso' ? (
              <Jaquette carte={card} archive={archive} />
            ) : (
              <>
                {dupHintOpen && (
                  <button type="button" className={f.conseil} onClick={() => setDupHintOpen(false)}>
                    {POST_TUTO_HINT_COPY.first_duplicate}
                  </button>
                )}
                <Recto
                  carte={card}
                  copies={copies}
                  archive={archive}
                  actions={actions}
                  lectureSeule={estVisite}
                  onCopie={(c) => {
                    if (c.id === card.id || immobile) return;
                    sound.click(1.02);
                    if (visite) voyage.ouvrirCassette(visite.hote, c.id, visite.code, true);
                    else navigate(`/tape/${c.id}`, { replace: true });
                  }}
                />
              </>
            )}
          </div>
        </div>
      </div>

      <div className={f.haut}>
        <BoutonFermer
          float
          onClick={visite ? () => navigate(urlVisiteIle(visite.hote, visite.code)) : undefined}
          ariaLabel={visite ? `Revenir sur l’île de @${visite.hote}` : undefined}
        />
        <BoutonRetour to={retourCollectionUrl} ariaLabel="Revenir à la Vidéothèque" />
        {!estVisite && (
          <button type="button" className="ilec-back" onClick={() => void handleShareTape()} disabled={immobile} aria-label="Partager cette cassette">
            <Share size={20} strokeWidth={2.6} aria-hidden="true" />
          </button>
        )}
      </div>

      {!estVisite && estAlignable && (
        <div className={f.pied}>
          <button
            type="button"
            className="ilec-btn"
            disabled={immobile || prog.enregistrement || Boolean(card.locked_by_trade_id)}
            onClick={() => {
              sound.click(1.04);
              setProgrammerOpen(true);
            }}
          >
            {card.locked_by_trade_id ? 'En échange' : salleProgrammee ? `En ${FR.salle(salleProgrammee.salle)} · Changer` : FR.programmer}
          </button>
        </div>
      )}

      {!estVisite && (
        <ProgrammerSalleSheet
          card={card}
          ouverte={programmerOpen}
          salles={prog.sallesProchaines}
          enregistrement={prog.enregistrement}
          onAssigner={prog.assignerSalle}
          onRetirer={prog.retirerSalle}
          onFermer={() => setProgrammerOpen(false)}
        />
      )}

      {!estVisite && (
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
      )}
    </div>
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

  const titreFeuille = result
    ? result.count > 1
      ? `${result.count} cassettes recyclées`
      : 'Cassette recyclée'
    : isBulkEligible
      ? 'Recycler des exemplaires'
      : 'Recycler cette cassette ?';

  return (
    <Feuille ouverte={open} onFermer={handleDismiss} titre={titreFeuille}>
      <div className={s.recycleBody}>
        {result ? (
          <>
            <div className={s.done} role="status">
              <div className={s.doneGain}>
                <img src="/ile-c/bobine.svg" alt="" aria-hidden="true" width={36} height={36} draggable={false} />
                <span>+{result.gain.toLocaleString('fr-FR')}</span>
              </div>
              <span className={s.doneLine}>
                Solde : {result.before.toLocaleString('fr-FR')} → {result.after.toLocaleString('fr-FR')}
              </span>
              <span className={s.doneBye}>
                {result.count > 1
                  ? `${result.count} exemplaires recyclés.`
                  : isLost
                    ? 'Exemplaire archivé recyclé.'
                    : `Au revoir, ${farewellWord(card.short.clean_title)}.`}
              </span>
            </div>
            {remainingAfterResult.length > 0 ? (
              <div className={s.doneActions}>
                <button type="button" className="ilec-btn ilec-btn--block" onClick={handleDismiss}>
                  Continuer ({remainingAfterResult.length} restante{remainingAfterResult.length > 1 ? 's' : ''})
                </button>
                <div className={s.doneLinks}>
                  <Link to="/tapes" className="ilec-chip">
                    Vidéothèque
                  </Link>
                  <Link to="/shop" className="ilec-chip">
                    Boutique
                  </Link>
                </div>
              </div>
            ) : (
              <div className={s.doneActions}>
                <Link to="/tapes" replace className="ilec-btn ilec-btn--block">
                  Retour à ma Vidéothèque
                </Link>
                <Link to="/shop" className="ilec-chip">
                  Aller à la Boutique
                </Link>
              </div>
            )}
          </>
        ) : (
          <>
            <div className={s.who}>
              <span className={s.mini} style={{ background: rarityBg(card.current_rarity) }} aria-hidden="true">
                <span className={s.miniLabel} style={{ background: labelBg((singleSelected || card).holo_variant) }} />
                <span className={s.miniWindow} />
              </span>
              <span className={s.whoText}>
                <span className={s.whoTitle}>{card.short.clean_title}</span>
                <span className={s.whoMeta}>
                  {rarityName(card.current_rarity)}
                  {isLost ? ' · Archivé' : ''}
                  {total > 1 ? ` · ${total} exemplaires` : ''}
                  {lockedCount > 0 ? ` (${lockedCount} verrouillé${lockedCount > 1 ? 's' : ''})` : ''}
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
                              {g.isSpecial && <span className={s.comboBadgeSpecial}>Spéciale</span>}
                              {g.containsViewedCard && <span className={s.comboBadgeViewed}>Affichée</span>}
                            </span>
                            {g.detailLabel && <span className={s.comboDetail}>{g.detailLabel}</span>}
                            <span className={s.comboMeta}>
                              <PastilleBobines montant={g.unitShards} signe="+" />
                              {g.cards.length > 1 && (
                                <span className={s.comboKept}>
                                  {keptHere > 0 ? `${keptHere} gardée${keptHere > 1 ? 's' : ''}` : 'tout recycler'}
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
                            {isChecked ? 'Recycler' : 'Garder'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className={s.calc}>
              {showSingleCalc && plainOpt && singleSelected ? (
                <>
                  <div className={s.calcLine}>
                    <span>Base {rarityName(card.current_rarity)}</span>
                    <span>{plainOpt.recycle_value_shards.toLocaleString('fr-FR')}</span>
                  </div>
                  <div className={s.calcLine}>
                    <span>
                      {hasFinish(singleSelected)
                        ? `Boîtier ${finishName(singleSelected.holo_variant)}`
                        : 'Boîtier Standard'}
                    </span>
                    <span>{formatMult(totalGain / plainOpt.recycle_value_shards)}</span>
                  </div>
                </>
              ) : (
                isBulkEligible && (
                  <div className={s.calcLine}>
                    <span>
                      {selectedCount} cassette{selectedCount > 1 ? 's' : ''}
                      {selectedSpecialCount > 0 ? ` (${selectedSpecialCount} spéciale${selectedSpecialCount > 1 ? 's' : ''})` : ''}
                    </span>
                    <span>{keptCopies.length} gardée{keptCopies.length > 1 ? 's' : ''}</span>
                  </div>
                )
              )}
              <div className={s.calcTotal}>
                <span>Tu reçois</span>
                <span className={s.calcGain}>
                  <img src="/ile-c/bobine.svg" alt="" aria-hidden="true" width={26} height={26} draggable={false} />
                  <span>+{totalGain.toLocaleString('fr-FR')}</span>
                </span>
              </div>
            </div>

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
              <button type="button" className="ilec-chip" onClick={handleDismiss}>
                Garder
              </button>
              <BoutonBobines
                libelle={selectedCount > 1 ? `Recycler (${selectedCount})` : 'Recycler'}
                montant={totalGain}
                signe="+"
                plein
                disabled={busy || selectedCount === 0}
                ariaLabel={`Recycler ${selectedCount > 1 ? `${selectedCount} cassettes` : 'cette cassette'} pour ${totalGain.toLocaleString('fr-FR')} ${FR.bobines}`}
                onClick={() => {
                  if (boxWarnings.length > 0) emitLastCopyChoice('confirmed');
                  void onConfirm(selectedCopies);
                }}
              />
            </div>
          </>
        )}
      </div>
    </Feuille>
  );
}
