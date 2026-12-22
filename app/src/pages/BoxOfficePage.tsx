// Appli Box Office — Classement hebdo, Top 10, Exploits, Événements mensuels et Tirages Iconic/Mythic
// Design System Île C (tokens.css + bundle.css)
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarRange,
  ChevronRight,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { HOLO_LABELS, normalizeRarity } from '../api/cardMapper';
import {
  FALLBACK_HALL_OF_FAME,
  getDemoBoxOfficeLineup,
  getDemoCineClubState,
} from '../api/mockFallback';
import type {
  BoxOfficeHebdoSummary,
  BoxOfficePlayerLineup,
  HallOfFameEntry,
  HallOfFameWeeklyEntry,
  MonthlyEventDetail,
  MonthlyEventSummary,
} from '../api/types';
import {
  cleanHandle,
  FeuilleProgrammation,
  formatCaseName,
  formatWeekLabel,
  type LineupSheetTarget,
} from '../components/FeuilleProgrammation';
import { GameStickerBadge } from '../components/GameStickerBadge';
import { StudioStage3D, type StudioStage3DHandle } from '../components/StudioStage3D';
import { useApp } from '../context/AppContext';
import { inferCaseTier, resolveCaseTone } from '../domain/boitier';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import type { StudioScene } from '../poc/scene/StudioScene.js';
import { sound } from '../poc/sound.js';
import { Avatar, EnTeteAppli, Feuille, formatEntierFr, formatMultiFr, Replique } from '../ui';
import { parseServerDate } from './clubShared';
import s from './BoxOfficePage.module.css';

type VueBoxOffice = 'semaine' | 'evenements' | 'tirages';
type FiltreTirages = 'pulls' | 'iconic' | 'mythic';


const POLL_PULLS_MS = 60_000;

function isVue(v: string | null): v is VueBoxOffice {
  return v === 'semaine' || v === 'evenements' || v === 'tirages';
}

function isFiltreTirages(v: string | null): v is FiltreTirages {
  return v === 'pulls' || v === 'iconic' || v === 'mythic';
}

function formatPullTimeFr(iso: string): string {
  const d = parseServerDate(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86_400_000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const heure = `${hh}h${mm}`;
  if (diffDays === 0) return `Aujourd'hui · ${heure}`;
  if (diffDays === 1) return `Hier · ${heure}`;
  const jour = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return `${jour} · ${heure}`;
}

/** Construit l'objet `tape` attendu par StudioScene / Cassette3D pour rejouer un tirage en 3D. */
function pullToPocTape(entry: HallOfFameEntry) {
  const rarity = normalizeRarity(entry.rarity);
  const finishCode = String(entry.case_finish_code || entry.holo_variant || 'none');
  const holoInfo = HOLO_LABELS[finishCode] || HOLO_LABELS.none;
  const stickers = (entry.stickers || []).map((st, idx) => ({
    id: st.code,
    zone: st.zone || 'case_front',
    x: st.x ?? (idx % 2 === 0 ? 60 : -58),
    y: st.y ?? (idx % 2 === 0 ? -105 : 100),
    rot: st.rot ?? (idx % 2 === 0 ? 0.12 : -0.11),
    scale: st.scale ?? 1.0,
    actor_name: st.actor_name ?? null,
    director_name: st.director_name ?? null,
  }));

  return {
    cardId: entry.id,
    videoId: entry.video_id,
    title: entry.card_title || 'Cassette',
    shortTitle: entry.card_title || 'Cassette',
    posterPath: entry.poster_path ?? null,
    director: entry.director ?? '',
    directors: entry.director ? [entry.director] : [],
    creator: entry.director || '',
    year: entry.release_year ?? null,
    runtimeMinutes: entry.runtime_minutes ?? null,
    genres: entry.genres ?? [],
    country: entry.origin_country ?? '',
    originCountry: entry.origin_country ?? null,
    rarity,
    holo: holoInfo.pocId,
    revealed: true,
    isNew: false,
    isDup: false,
    lost: !entry.card_title,
    serial: entry.serial_number ? String(entry.serial_number).padStart(3, '0') : '',
    stickers,
  };
}

function PullReplayStage({
  entry,
  fastMode,
  reducedMotion,
}: {
  entry: HallOfFameEntry;
  fastMode: boolean;
  reducedMotion: boolean;
}) {
  const stageRef = useRef<StudioStage3DHandle>(null);
  const [replaying, setReplaying] = useState(false);

  const runReveal = useCallback(
    (scene: StudioScene) => {
      const pocTape = pullToPocTape(entry);
      const hasStickers = pocTape.stickers.length > 0;
      const glowHex = normalizeRarity(entry.rarity) === 'iconic' ? '#cbe6ff' : '#ff2e5b';
      setReplaying(true);
      scene.showCassette(pocTape, {
        direction: 0,
        rarityGlow: glowHex,
        deferStickers: hasStickers,
        hideCase: true,
      });
      void scene
        .playThreeStageReveal({
          fastMode,
          finalHold: false,
          onCassetteStage: (info) => sound.cassetteReveal(info.rank),
          onCaseApproach: (info) => sound.caseApproach(info.rank, info.holo),
          onCaseClose: (info) => sound.caseClose(info.rank, info.holo),
          onStickerEnter: (item) => sound.stickerWhoosh(item.rank),
          onStickerSlap: (item) => sound.stickerSlap(item.rank),
        })
        .finally(() => {
          setReplaying(false);
        });
    },
    [entry, fastMode],
  );

  const handleReady = useCallback(
    (scene: StudioScene) => {
      scene.setStageAmbience?.('dark');
      runReveal(scene);
    },
    [runReveal],
  );

  const handleReplay = () => {
    const scene = stageRef.current?.scene;
    if (!scene) return;
    sound.click(1.06);
    scene.skipActiveReveal();
    runReveal(scene);
  };

  return (
    <div className={s.sheetContent}>
      <div className={s.stageWrap}>
        <StudioStage3D
          ref={stageRef}
          height={310}
          reducedMotion={reducedMotion}
          onReady={handleReady}
          onTapObject={() => {
            const scene = stageRef.current?.scene;
            if (!scene) return;
            if (scene.skipActiveReveal()) return;
            scene.toggleLidPeek();
          }}
        />
      </div>

      <div className={s.stageTapHint}>
        Glisse pour tourner la cassette · touche le boîtier pour l'entrouvrir
      </div>

      <div className={s.sheetActions}>
        <button
          type="button"
          className="ilec-btn ilec-btn--s"
          disabled={replaying}
          onClick={handleReplay}
        >
          <RotateCcw size={16} strokeWidth={2.5} style={{ marginRight: 7 }} aria-hidden="true" />
          {replaying ? 'Animation en cours…' : "Rejouer l'animation"}
        </button>

        <Link
          to={`/@${cleanHandle(entry.username)}`}
          className="ilec-chip"
          style={{ textDecoration: 'none' }}
        >
          Vitrine de @{cleanHandle(entry.username)}
        </Link>
      </div>
    </div>
  );
}

export function BoxOfficePage() {
  const { user, prefs, showToast } = useApp();
  const [params, setParams] = useSearchParams();

  const rawVue = params.get('vue');
  const vue: VueBoxOffice = isVue(rawVue) ? rawVue : 'semaine';
  const rawPullFilter = params.get('rarete');
  const pullFilter: FiltreTirages = isFiltreTirages(rawPullFilter) ? rawPullFilter : 'pulls';

  // --- État : Box-Office Hebdo + Exploits ---
  const [boxOffice, setBoxOffice] = useState<BoxOfficeHebdoSummary | null>(null);
  const [exploits, setExploits] = useState<HallOfFameWeeklyEntry[]>([]);
  const [weekSimulated, setWeekSimulated] = useState(false);
  const [loadingWeek, setLoadingWeek] = useState(true);
  const [weekError, setWeekError] = useState(false);

  // --- État : Feuille de programmation d'un joueur (Top 10 / Exploits) ---
  const [lineupTarget, setLineupTarget] = useState<LineupSheetTarget | null>(null);
  const [lineupData, setLineupData] = useState<BoxOfficePlayerLineup | null>(null);
  const [lineupLoading, setLineupLoading] = useState(false);

  // --- État : Événements mensuels ---
  const [events, setEvents] = useState<MonthlyEventSummary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [eventDetail, setEventDetail] = useState<MonthlyEventDetail | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [joiningEvent, setJoiningEvent] = useState(false);

  // --- État : Tirages Iconic / Mythic + Replay 3D ---
  const [pulls, setPulls] = useState<HallOfFameEntry[] | null>(null);
  const [pullsSimulated, setPullsSimulated] = useState(false);
  const [pullsError, setPullsError] = useState(false);
  const [loadingPulls, setLoadingPulls] = useState(false);
  const [replayPull, setReplayPull] = useState<HallOfFameEntry | null>(null);

  const myHandleLower =
    user && !user.is_guest && user.username ? cleanHandle(user.username).toLowerCase() : null;

  const setVue = (next: VueBoxOffice) => {
    sound.click(1.0);
    const nextParams = new URLSearchParams(params);
    if (next === 'semaine') {
      nextParams.delete('vue');
    } else {
      nextParams.set('vue', next);
    }
    if (next !== 'tirages') {
      nextParams.delete('rarete');
    }
    setParams(nextParams, { replace: true });
  };

  const setPullFilter = (next: FiltreTirages) => {
    sound.click(1.0);
    const nextParams = new URLSearchParams(params);
    nextParams.set('vue', 'tirages');
    if (next === 'pulls') {
      nextParams.delete('rarete');
    } else {
      nextParams.set('rarete', next);
    }
    setParams(nextParams, { replace: true });
  };

  // --- Chargement Semaine (avec aperçu simulé automatique tant qu'aucun Tape Report n'est publié) ---
  const loadWeek = useCallback(async () => {
    setLoadingWeek(true);
    setWeekError(false);
    try {
      const [bo, hof] = await Promise.all([api.getBoxOfficeHebdo(), api.getWeeklyHallOfFame()]);
      const realTop = bo.top_players ?? [];
      const realExploits = (hof.entries || []).filter(
        (e) => e.category === 'meilleur_coup_inde' || e.category === 'plus_gros_braquage',
      );
      if (!bo.week_key && realTop.length === 0 && realExploits.length === 0) {
        const demo = getDemoCineClubState();
        setBoxOffice(demo.box_office);
        setExploits(
          demo.hall_of_fame_weekly.filter(
            (e) => e.category === 'meilleur_coup_inde' || e.category === 'plus_gros_braquage',
          ),
        );
        setWeekSimulated(true);
      } else {
        setBoxOffice(bo);
        setExploits(realExploits);
        setWeekSimulated(false);
      }
    } catch {
      const demo = getDemoCineClubState();
      setBoxOffice(demo.box_office);
      setExploits(
        demo.hall_of_fame_weekly.filter(
          (e) => e.category === 'meilleur_coup_inde' || e.category === 'plus_gros_braquage',
        ),
      );
      setWeekSimulated(true);
    } finally {
      setLoadingWeek(false);
    }
  }, []);

  useEffect(() => {
    void loadWeek();
  }, [loadWeek]);

  // --- Ouverture de la programmation d'un joueur (Top 10 / Meilleur Coup Indé / Plus Gros Braquage) ---
  const openPlayerLineup = async (target: LineupSheetTarget) => {
    sound.click(1.04);
    setLineupTarget(target);
    setLineupData(null);
    setLineupLoading(true);
    try {
      const data = weekSimulated
        ? getDemoBoxOfficeLineup(target.userId, boxOffice?.week_key)
        : await api.getBoxOfficePlayerLineup(target.userId, boxOffice?.week_key);
      setLineupData(data);
    } catch {
      setLineupData(getDemoBoxOfficeLineup(target.userId, boxOffice?.week_key));
    } finally {
      setLineupLoading(false);
    }
  };

  // --- Chargement Événements mensuels ---
  const loadEvents = useCallback(async (preferredSlug?: string | null) => {
    setLoadingEvents(true);
    try {
      const list = await api.listMonthlyEvents();
      setEvents(list);
      const target =
        preferredSlug ||
        list.find((ev) => ev.is_active)?.slug ||
        list[0]?.slug ||
        null;
      setSelectedSlug(target);
      if (target) {
        const detail = await api.getMonthlyEvent(target);
        setEventDetail(detail);
      } else {
        setEventDetail(null);
      }
    } catch {
      setEvents([]);
      setEventDetail(null);
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    if (vue === 'evenements') {
      void loadEvents(selectedSlug);
    }
  }, [vue, loadEvents, selectedSlug]);

  const selectEvent = async (slug: string) => {
    sound.click(1.0);
    setSelectedSlug(slug);
    setLoadingEvents(true);
    try {
      const detail = await api.getMonthlyEvent(slug);
      setEventDetail(detail);
    } catch {
      showToast("Impossible de charger cet événement.");
    } finally {
      setLoadingEvents(false);
    }
  };

  const handleJoinEvent = async () => {
    if (!eventDetail || joiningEvent) return;
    setJoiningEvent(true);
    sound.click(1.08);
    try {
      const updated = await api.joinMonthlyEvent(eventDetail.slug);
      setEventDetail(updated);
      setEvents((prev) =>
        prev.map((ev) =>
          ev.slug === updated.slug
            ? {
                ...ev,
                joined: updated.joined,
                participants_count: updated.participants_count,
                my_rank: updated.my_rank,
                my_total_score: updated.my_total_score,
                my_weeks_played: updated.my_weeks_played,
              }
            : ev,
        ),
      );
      showToast(`Inscrit à « ${updated.title} »`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Impossible de rejoindre l'événement.");
    } finally {
      setJoiningEvent(false);
    }
  };

  // --- Chargement Tirages Iconic & Mythic (jamais de God Pack) ---
  const loadPulls = useCallback(async (filter: FiltreTirages) => {
    setLoadingPulls(true);
    setPullsError(false);
    const filterFallback = (f: FiltreTirages) =>
      FALLBACK_HALL_OF_FAME.filter((e) =>
        f === 'pulls' ? e.pull_type === 'iconic' || e.pull_type === 'mythic' : e.pull_type === f,
      );
    try {
      const list = await api.getHallOfFame(filter);
      const cleaned = list.filter((e) => {
        const pt = String(e.pull_type || '').toLowerCase();
        const r = normalizeRarity(e.rarity);
        return (pt === 'iconic' || pt === 'mythic') && (r === 'iconic' || r === 'mythic');
      });
      if (cleaned.length === 0) {
        setPulls(filterFallback(filter));
        setPullsSimulated(true);
      } else {
        setPulls(cleaned);
        setPullsSimulated(false);
      }
    } catch {
      setPulls(filterFallback(filter));
      setPullsSimulated(true);
    } finally {
      setLoadingPulls(false);
    }
  }, []);

  useEffect(() => {
    if (vue !== 'tirages') return;
    void loadPulls(pullFilter);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadPulls(pullFilter);
      }
    }, POLL_PULLS_MS);
    return () => window.clearInterval(id);
  }, [vue, pullFilter, loadPulls]);

  // --- Sous-titre utile de l'en-tête Île C ---
  const sousTitre = useMemo(() => {
    if (vue === 'evenements') {
      if (eventDetail) {
        return `${eventDetail.title} · ${formatEntierFr(eventDetail.participants_count)} inscrit${eventDetail.participants_count > 1 ? 's' : ''}`;
      }
      return 'Tape Reports cumulatifs';
    }
    if (vue === 'tirages') {
      const count = pulls?.length ?? 0;
      if (count > 0) return `${formatEntierFr(count)} tirage${count > 1 ? 's' : ''} Mythic et Iconic`;
      return 'Tirages Mythic et Iconic';
    }
    if (boxOffice?.week_key) {
      const wk = formatWeekLabel(boxOffice.week_key);
      if (boxOffice.active_players_count > 0) {
        return `${wk} · ${formatEntierFr(boxOffice.active_players_count)} joueur${boxOffice.active_players_count > 1 ? 's' : ''}`;
      }
      return wk;
    }
    return 'Classements du Tape Report';
  }, [vue, eventDetail, pulls, boxOffice]);

  const badgeDroite = useMemo(() => {
    if (vue === 'semaine') {
      if (boxOffice?.my_tier_label) {
        return <span className={`ilec-pill ${s.headPill}`}>{boxOffice.my_tier_label}</span>;
      }
      if (boxOffice?.my_percentile != null) {
        return (
          <span className={`ilec-pill ${s.headPill}`}>
            Top {Math.ceil(boxOffice.my_percentile)} %
          </span>
        );
      }
    }
    if (vue === 'evenements' && eventDetail?.joined && eventDetail.my_rank != null) {
      return <span className={`ilec-pill ${s.headPill}`}>#{eventDetail.my_rank}</span>;
    }
    return undefined;
  }, [vue, boxOffice, eventDetail]);

  const activeTierPct = useMemo(() => {
    if (!boxOffice || boxOffice.is_auto_renewed || boxOffice.my_percentile == null) return null;
    const sorted = [...(boxOffice.tiers || [])].sort((a, b) => a.threshold_pct - b.threshold_pct);
    const matched = sorted.find((t) => boxOffice.my_percentile! <= t.threshold_pct);
    return matched ? matched.threshold_pct : null;
  }, [boxOffice]);

  const topPlayers = boxOffice?.top_players ?? [];

  return (
    <div className={`ilec-screen ${s.page}`}>
      <EnTeteAppli
        appId="boxoffice"
        titre="Box Office"
        sousTitre={sousTitre}
        droite={badgeDroite}
      />

      <div className={s.body}>
        {/* Navigation par filtres capsules Île C */}
        <div className={s.tabs} role="tablist" aria-label="Rubriques du Box Office">
          <button
            type="button"
            role="tab"
            className="ilec-chip"
            aria-selected={vue === 'semaine'}
            aria-pressed={vue === 'semaine'}
            onClick={() => setVue('semaine')}
          >
            Semaine
          </button>
          <button
            type="button"
            role="tab"
            className="ilec-chip"
            aria-selected={vue === 'evenements'}
            aria-pressed={vue === 'evenements'}
            onClick={() => setVue('evenements')}
          >
            Événements
          </button>
          <button
            type="button"
            role="tab"
            className="ilec-chip"
            aria-selected={vue === 'tirages'}
            aria-pressed={vue === 'tirages'}
            onClick={() => setVue('tirages')}
          >
            Tirages
          </button>
        </div>

        {/* ===================== VUE 1 : SEMAINE ===================== */}
        {vue === 'semaine' && (
          <>
            {loadingWeek ? (
              <div className={s.sectionBlock} aria-busy="true" aria-label="Chargement du Box Office">
                <div className={s.skeleton} />
                <div className={s.skeleton} />
                <div className={s.skeleton} />
              </div>
            ) : weekError ? (
              <div className={s.emptyBox}>
                <div className={s.emptyTitle}>Box Office indisponible</div>
                <p className={s.emptyText}>
                  Impossible de charger les classements du dernier Tape Report.
                </p>
                <button
                  type="button"
                  className="ilec-btn ilec-btn--s"
                  onClick={() => {
                    sound.click(1.0);
                    void loadWeek();
                  }}
                >
                  Réessayer
                </button>
              </div>
            ) : (
              <>
                {/* 1. Ton positionnement dans le dernier Tape Report */}
                <section className={s.card} aria-labelledby="bo-mon-rang">
                  <div className={s.cardHeader}>
                    <div>
                      <div className={s.cardEyebrow}>
                        {boxOffice?.week_key
                          ? `Dernier Tape Report · ${formatWeekLabel(boxOffice.week_key)}`
                          : 'Dernier Tape Report'}
                      </div>
                      <h2 id="bo-mon-rang" className={s.cardTitle}>
                        Ton classement
                      </h2>
                    </div>
                    <div className={s.inlineActions}>
                      {weekSimulated && (
                        <span className={`ilec-pill ${s.simPill}`}>Données simulées</span>
                      )}
                      {boxOffice?.my_tier_label && !boxOffice.is_auto_renewed && (
                        <span className={`ilec-pill ${s.statusPillLive}`}>
                          {boxOffice.my_tier_label}
                        </span>
                      )}
                    </div>
                  </div>

                  {boxOffice?.my_score != null ? (
                    <div className={s.heroMetrics}>
                      <span className={s.heroScore}>
                        {formatEntierFr(boxOffice.my_score)} pts
                      </span>
                      {!boxOffice.is_auto_renewed && boxOffice.my_rank != null && (
                        <span className={s.heroRank}>
                          #{formatEntierFr(boxOffice.my_rank)} sur{' '}
                          {formatEntierFr(boxOffice.active_players_count)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className={s.noteBanner}>
                      {boxOffice?.week_key
                        ? "Tu n'avais pas de programmation scorée sur ce Tape Report."
                        : 'Les classements apparaîtront après le premier Tape Report du mercredi.'}
                    </div>
                  )}

                  {boxOffice?.is_auto_renewed && (
                    <div className={s.noteBanner}>
                      Ta programmation était reconduite automatiquement : elle compte dans ton
                      Ciné-Club, mais n'entre pas dans les percentiles de la semaine.
                    </div>
                  )}

                  {(boxOffice?.tiers?.length ?? 0) > 0 && (
                    <div className={s.tiersGrid} aria-label="Paliers en percentiles">
                      {boxOffice!.tiers.map((tier) => {
                        const isMine = activeTierPct === tier.threshold_pct;
                        return (
                          <div
                            key={tier.label}
                            className={`${s.tierBox}${isMine ? ` ${s.tierBoxActive}` : ''}`}
                          >
                            <span className={s.tierLabel}>{tier.label}</span>
                            <span className={s.tierScore}>
                              {tier.min_score > 0
                                ? `≥ ${formatEntierFr(tier.min_score)}`
                                : '—'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* 2. Exploits de la semaine : Meilleur Coup Indé & Plus Gros Braquage (cliquables) */}
                <section className={s.sectionBlock} aria-labelledby="bo-exploits">
                  <div className="ilec-section">
                    <span id="bo-exploits">Exploits de la semaine</span>
                    <span className="ilec-section__count">{exploits.length}</span>
                  </div>

                  {exploits.length === 0 ? (
                    <div className={s.emptyBox}>
                      <div className={s.emptyTitle}>En attente du Tape Report</div>
                      <p className={s.emptyText}>
                        Le Meilleur Coup Indé et le Plus Gros Braquage s'affichent chaque mercredi.
                      </p>
                    </div>
                  ) : (
                    <div className={s.exploitGrid}>
                      {exploits.map((entry) => {
                        const handle = cleanHandle(entry.handle);
                        const isBraquage = entry.category === 'plus_gros_braquage';
                        const rawPoster =
                          typeof entry.metadata?.poster_path === 'string'
                            ? entry.metadata.poster_path
                            : null;
                        const posterUrl = rawPoster ? resolveTmdbPosterUrl(rawPoster) : null;
                        const roomNum =
                          typeof entry.metadata?.room_number === 'number'
                            ? entry.metadata.room_number
                            : null;
                        const matchedTop = topPlayers.find(
                          (p) => cleanHandle(p.handle).toLowerCase() === handle.toLowerCase(),
                        );
                        const uid =
                          entry.user_id ||
                          matchedTop?.user_id ||
                          (isBraquage ? 'u-ines' : 'u-tom');
                        const exploitAvatar = entry.avatar ?? matchedTop?.avatar ?? null;

                        return (
                          <button
                            key={entry.category}
                            type="button"
                            className={s.exploitCard}
                            onClick={() =>
                              void openPlayerLineup({
                                userId: uid,
                                handle,
                                badge: isBraquage ? 'Plus Gros Braquage' : 'Meilleur Coup Indé',
                                highlightRoom: isBraquage ? roomNum : null,
                                highlightTitle: isBraquage ? entry.subtitle : null,
                              })
                            }
                          >
                            {isBraquage && posterUrl ? (
                              <img
                                src={posterUrl}
                                alt={entry.subtitle}
                                className={s.exploitPoster}
                                loading="lazy"
                              />
                            ) : (
                              <Avatar
                                playerId={uid}
                                pseudo={handle}
                                avatar={exploitAvatar}
                                taille="md"
                              />
                            )}

                            <div className={s.exploitBody}>
                              <div className={s.exploitTop}>
                                <span className={s.exploitTag}>
                                  {isBraquage ? 'Plus Gros Braquage' : 'Meilleur Coup Indé'}
                                </span>
                                <span className={`ilec-pill ${s.exploitScore}`}>
                                  {entry.score_label}
                                </span>
                              </div>
                              <div className={`${s.exploitWho} ${s.exploitWhoRow}`}>
                                {isBraquage && posterUrl && (
                                  <Avatar
                                    playerId={uid}
                                    pseudo={handle}
                                    avatar={exploitAvatar}
                                    taille="sm"
                                  />
                                )}
                                <span>
                                  {isBraquage ? `${entry.subtitle} · @${handle}` : `@${handle}`}
                                </span>
                              </div>
                              <div className={s.exploitDetail}>
                                {isBraquage
                                  ? entry.detail
                                  : `${entry.subtitle} · ${entry.detail}`}
                              </div>
                              <span className={s.exploitHint}>
                                Voir la programmation
                                <ChevronRight size={15} strokeWidth={2.6} aria-hidden="true" />
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* 3. Top 10 joueurs de la semaine (chaque ligne ouvre la programmation du joueur) */}
                <section className={s.sectionBlock} aria-labelledby="bo-top10">
                  <div className="ilec-section">
                    <span id="bo-top10">Top 10 de la semaine</span>
                    <span className="ilec-section__count">{topPlayers.length}</span>
                  </div>

                  {topPlayers.length === 0 ? (
                    <div className={s.emptyBox}>
                      <div className={s.emptyTitle}>Aucun classement publié</div>
                      <p className={s.emptyText}>
                        Le Top 10 des meilleurs programmateurs de la semaine apparaîtra ici après le
                        Tape Report.
                      </p>
                    </div>
                  ) : (
                    <ol className={s.list} aria-label="Top 10 joueurs de la semaine">
                      {topPlayers.map((player) => {
                        const handle = cleanHandle(player.handle);
                        const isMe =
                          player.is_me ||
                          (myHandleLower != null && handle.toLowerCase() === myHandleLower);
                        const numCls =
                          player.rank === 1
                            ? s.rankNumGold
                            : player.rank <= 3
                              ? s.rankNumPodium
                              : s.rankNumMuted;
                        const metaParts: string[] = [];
                        if (player.total_chips != null) {
                          metaParts.push(`${formatEntierFr(player.total_chips)} jetons`);
                        }
                        if (player.total_multi != null) {
                          metaParts.push(formatMultiFr(player.total_multi));
                        }

                        return (
                          <li key={`${player.user_id}-${player.rank}`}>
                            <button
                              type="button"
                              className={`ilec-row ${s.rankRow}${isMe ? ` ${s.rankRowMe}` : ''}`}
                              aria-label={`Voir la programmation de @${handle}, rang ${player.rank}`}
                              onClick={() =>
                                void openPlayerLineup({
                                  userId: player.user_id,
                                  handle,
                                  badge: `#${player.rank} de la semaine`,
                                })
                              }
                            >
                              <span className={s.avatarRankWrap}>
                                <Avatar
                                  playerId={player.user_id}
                                  pseudo={handle}
                                  avatar={player.avatar ?? null}
                                  taille="md"
                                />
                                <span className={`${s.avatarRankBadge} ${numCls}`}>
                                  {player.rank}
                                </span>
                              </span>
                              <div className="ilec-row__text">
                                <div className={s.handleLine}>
                                  <span className="ilec-row__title">@{handle}</span>
                                  {isMe && (
                                    <span className={`ilec-pill ${s.mePill}`}>Toi</span>
                                  )}
                                </div>
                                {metaParts.length > 0 && (
                                  <div className="ilec-row__meta">{metaParts.join(' · ')}</div>
                                )}
                              </div>
                              <span className={s.scoreCol}>
                                <span>{formatEntierFr(player.score)} pts</span>
                                <ChevronRight
                                  size={18}
                                  strokeWidth={2.5}
                                  className={s.rowChevron}
                                  aria-hidden="true"
                                />
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </section>
              </>
            )}
          </>
        )}

        {/* ===================== VUE 2 : ÉVÉNEMENTS MENSUELS ===================== */}
        {vue === 'evenements' && (
          <>
            {events.length > 1 && (
              <div className={s.subTabs} role="group" aria-label="Choisir un événement">
                {events.map((ev) => (
                  <button
                    key={ev.slug}
                    type="button"
                    className="ilec-chip"
                    aria-pressed={eventDetail?.slug === ev.slug}
                    onClick={() => void selectEvent(ev.slug)}
                  >
                    {ev.title}
                  </button>
                ))}
              </div>
            )}

            {loadingEvents ? (
              <div className={s.sectionBlock} aria-busy="true" aria-label="Chargement des événements">
                <div className={s.skeleton} />
                <div className={s.skeleton} />
              </div>
            ) : !eventDetail ? (
              <div className={s.sectionBlock}>
                <Replique
                  qui="boby"
                  expression="accueil"
                  texte="Pas d'événement en cours pour le moment ! Les événements, ce sont nos festivals à thème sur un mois : tu t'inscris si tu veux, et tous tes Tape Reports pendant le festival s'additionnent dans un classement à part pour décrocher un trophée cosmétique. Le prochain ouvre bientôt !"
                />
              </div>
            ) : (
              <>
                <section className={s.card} aria-labelledby="bo-event-title">
                  <div className={s.eventMetaRow}>
                    <span
                      className={`ilec-pill ${
                        eventDetail.is_active ? s.statusPillLive : s.statusPillDone
                      }`}
                    >
                      <CalendarRange
                        size={14}
                        strokeWidth={2.4}
                        style={{ marginRight: 5 }}
                        aria-hidden="true"
                      />
                      {eventDetail.is_active ? 'En cours' : 'Terminé'} ·{' '}
                      {eventDetail.week_keys.length} sem.
                    </span>
                    <span className={`ilec-pill ${s.infoPill}`}>
                      <Users
                        size={14}
                        strokeWidth={2.4}
                        style={{ marginRight: 5 }}
                        aria-hidden="true"
                      />
                      {formatEntierFr(eventDetail.participants_count)} inscrit
                      {eventDetail.participants_count > 1 ? 's' : ''}
                    </span>
                  </div>

                  <h2 id="bo-event-title" className={s.cardTitle}>
                    {eventDetail.title}
                  </h2>

                  {(eventDetail.subtitle || eventDetail.description) && (
                    <p className={s.eventDesc}>
                      {eventDetail.subtitle || eventDetail.description}
                    </p>
                  )}

                  {eventDetail.week_keys.length > 0 && (
                    <div className={s.weeksRow} aria-label="Semaines comptabilisées">
                      {eventDetail.week_keys.map((wk) => (
                        <span key={wk} className={s.weekChip}>
                          {formatWeekLabel(wk)}
                        </span>
                      ))}
                    </div>
                  )}

                  {eventDetail.reward_title && (
                    <div className={s.rewardRow}>
                      <Trophy size={18} strokeWidth={2.4} aria-hidden="true" />
                      <span>Récompense : {eventDetail.reward_title}</span>
                    </div>
                  )}

                  <div className={s.eventParticipation}>
                    {eventDetail.joined ? (
                      <>
                        <div>
                          <div className={s.cardEyebrow}>Ta position cumulée</div>
                          <div className={s.heroScore}>
                            {formatEntierFr(eventDetail.my_total_score)} pts
                          </div>
                        </div>
                        <div className={s.heroRank}>
                          {eventDetail.my_rank != null ? `#${eventDetail.my_rank}` : 'Inscrit'} ·{' '}
                          {eventDetail.my_weeks_played} sem.
                        </div>
                      </>
                    ) : eventDetail.is_active ? (
                      <>
                        <div className={s.exploitDetail}>
                          Cumule tes scores de Tape Report pendant tout l'événement.
                        </div>
                        <button
                          type="button"
                          className="ilec-btn ilec-btn--s"
                          disabled={joiningEvent}
                          onClick={() => void handleJoinEvent()}
                        >
                          {joiningEvent ? 'Inscription…' : "Rejoindre l'événement"}
                        </button>
                      </>
                    ) : (
                      <div className={s.exploitDetail}>Cet événement est terminé.</div>
                    )}
                  </div>
                </section>

                <section className={s.sectionBlock} aria-labelledby="bo-event-leaders">
                  <div className="ilec-section">
                    <span id="bo-event-leaders">En tête de l'événement</span>
                    <span className="ilec-section__count">{eventDetail.leaderboard.length}</span>
                  </div>

                  {eventDetail.leaderboard.length === 0 ? (
                    <div className={s.emptyBox}>
                      <div className={s.emptyTitle}>Aucun participant classé</div>
                      <p className={s.emptyText}>
                        Le classement cumulé se remplit dès le premier Tape Report de l'événement.
                      </p>
                    </div>
                  ) : (
                    <ol className={s.list} aria-label="Classement cumulé de l'événement">
                      {eventDetail.leaderboard.slice(0, 20).map((row) => {
                        const handle = cleanHandle(row.handle);
                        const isMe =
                          row.is_me ||
                          (myHandleLower != null && handle.toLowerCase() === myHandleLower);
                        const numCls =
                          row.rank === 1
                            ? s.rankNumGold
                            : row.rank <= 3
                              ? s.rankNumPodium
                              : s.rankNumMuted;

                        return (
                          <li key={row.user_id}>
                            <Link
                              to={`/@${handle}`}
                              className={`ilec-row ${s.rankRow}${isMe ? ` ${s.rankRowMe}` : ''}`}
                            >
                              <span className={s.avatarRankWrap}>
                                <Avatar
                                  playerId={row.user_id}
                                  pseudo={handle}
                                  avatar={row.avatar ?? null}
                                  taille="md"
                                />
                                <span className={`${s.avatarRankBadge} ${numCls}`}>
                                  {row.rank}
                                </span>
                              </span>
                              <div className="ilec-row__text">
                                <div className={s.handleLine}>
                                  <span className="ilec-row__title">@{handle}</span>
                                  {isMe && (
                                    <span className={`ilec-pill ${s.mePill}`}>Toi</span>
                                  )}
                                </div>
                                <div className="ilec-row__meta">
                                  {row.weeks_played} sem. jouée{row.weeks_played > 1 ? 's' : ''}
                                  {row.best_week_score > 0
                                    ? ` · pic ${formatEntierFr(row.best_week_score)} pts`
                                    : ''}
                                </div>
                              </div>
                              <span className={s.scoreCol}>
                                {formatEntierFr(row.total_score)} pts
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </section>
              </>
            )}
          </>
        )}

        {/* ===================== VUE 3 : TIRAGES ICONIC & MYTHIC ===================== */}
        {vue === 'tirages' && (
          <>
            <div className={s.inlineActions}>
              <div className={s.subTabs} role="group" aria-label="Filtrer les tirages par rareté">
                <button
                  type="button"
                  className="ilec-chip"
                  aria-pressed={pullFilter === 'pulls'}
                  onClick={() => setPullFilter('pulls')}
                >
                  Tous
                </button>
                <button
                  type="button"
                  className="ilec-chip"
                  aria-pressed={pullFilter === 'iconic'}
                  onClick={() => setPullFilter('iconic')}
                >
                  Iconic
                </button>
                <button
                  type="button"
                  className="ilec-chip"
                  aria-pressed={pullFilter === 'mythic'}
                  onClick={() => setPullFilter('mythic')}
                >
                  Mythic
                </button>
              </div>

              <button
                type="button"
                className="ilec-chip ilec-chip--icon"
                aria-label="Actualiser les tirages"
                onClick={() => {
                  sound.click(1.0);
                  void loadPulls(pullFilter);
                }}
                style={{ marginLeft: 'auto' }}
              >
                <RefreshCw size={18} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>

            {loadingPulls && pulls === null ? (
              <div className={s.sectionBlock} aria-busy="true" aria-label="Chargement des tirages">
                <div className={s.skeleton} />
                <div className={s.skeleton} />
                <div className={s.skeleton} />
              </div>
            ) : pullsError && pulls === null ? (
              <div className={s.emptyBox}>
                <div className={s.emptyTitle}>Tirages indisponibles</div>
                <p className={s.emptyText}>
                  Impossible de charger les derniers tirages Mythic et Iconic.
                </p>
                <button
                  type="button"
                  className="ilec-btn ilec-btn--s"
                  onClick={() => {
                    sound.click(1.0);
                    void loadPulls(pullFilter);
                  }}
                >
                  Réessayer
                </button>
              </div>
            ) : !pulls || pulls.length === 0 ? (
              <div className={s.emptyBox}>
                <div className={s.emptyTitle}>Aucun tirage pour le moment</div>
                <p className={s.emptyText}>
                  Dès qu'un joueur tire une cassette Mythic ou Iconic, son exemplaire (boîtier et
                  stickers) apparaît ici.
                </p>
              </div>
            ) : (
              <section className={s.sectionBlock} aria-labelledby="bo-pulls-heading">
                <div className="ilec-section">
                  <span id="bo-pulls-heading">Derniers tirages</span>
                  <div className={s.inlineActions}>
                    {pullsSimulated && (
                      <span className={`ilec-pill ${s.simPill}`}>Données simulées</span>
                    )}
                    <span className="ilec-section__count">{pulls.length}</span>
                  </div>
                </div>

                <ul className={s.list} aria-label="Tirages Mythic et Iconic récents">
                  {pulls.map((entry) => {
                    const handle = cleanHandle(entry.username);
                    const isMe = myHandleLower != null && handle.toLowerCase() === myHandleLower;
                    const rarity = normalizeRarity(entry.rarity);
                    const isIconic = rarity === 'iconic';
                    const finishCode = entry.case_finish_code || entry.holo_variant;
                    const caseName = formatCaseName(finishCode, entry.case_display_name);
                    const caseTier = inferCaseTier(finishCode, entry.case_tier);
                    const caseTone = resolveCaseTone(finishCode, caseTier, caseName);
                    const posterUrl = entry.poster_path
                      ? resolveTmdbPosterUrl(entry.poster_path)
                      : null;
                    const stickers = entry.stickers ?? [];
                    const title = entry.card_title || 'Cassette archivée';

                    return (
                      <li key={entry.id}>
                        <button
                          type="button"
                          className={`${s.pullCard}${isMe ? ` ${s.pullCardMe}` : ''}`}
                          aria-label={`Rejouer l'animation de ${title} tirée par @${handle}`}
                          onClick={() => {
                            sound.click(1.05);
                            setReplayPull(entry);
                          }}
                        >
                          <div className={s.cassetteWrap}>
                            <div className={s.cassetteShell} data-case-tone={caseTone}>
                              {posterUrl ? (
                                <img
                                  src={posterUrl}
                                  alt={title}
                                  className={s.cassettePoster}
                                  loading="lazy"
                                />
                              ) : (
                                <span className={s.cassetteFallback}>{title}</span>
                              )}
                            </div>
                          </div>

                          <div className={s.pullBody}>
                            <div className={s.pullHead}>
                              <span className={s.pullTitle}>{title}</span>
                              <span
                                className={`ilec-pill ${
                                  isIconic ? s.rarityPillIconic : s.rarityPillMythic
                                }`}
                              >
                                {isIconic ? 'Iconic' : 'Mythic'}
                              </span>
                            </div>

                            <div className={s.pullBadges}>
                              <span
                                className={`ilec-pill ${
                                  caseTier > 0 ? s.casePillSpecial : s.casePill
                                }`}
                              >
                                <Sparkles
                                  size={13}
                                  strokeWidth={2.4}
                                  style={{ marginRight: 4 }}
                                  aria-hidden="true"
                                />
                                Boîtier {caseName}
                              </span>
                            </div>

                            {stickers.length > 0 && (
                              <div className={s.stickersRow} aria-label="Stickers sur la cassette">
                                {stickers.map((st, idx) => {
                                  const param = st.actor_name || st.director_name || null;
                                  const fullLabel = param ? `${st.name} · ${param}` : st.name;
                                  return (
                                    <span key={`${st.code}-${idx}`} className={s.stickerItem}>
                                      <GameStickerBadge
                                        code={st.code}
                                        paramName={param}
                                        family={st.family}
                                        size="sm"
                                      />
                                      <span className={s.stickerLabel}>{fullLabel}</span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}

                            <div className={s.pullFooter}>
                              <span className={s.pullPlayer}>
                                @{handle}
                                {isMe && <span className={`ilec-pill ${s.mePill}`}>Toi</span>}
                              </span>
                              <span className={s.pullTime}>
                                {formatPullTimeFr(entry.pulled_at)}
                              </span>
                            </div>

                            <span className={s.exploitHint}>
                              <Play size={13} strokeWidth={2.6} aria-hidden="true" />
                              Rejouer la cassette en 3D
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </>
        )}
      </div>

      {/* ===================== FEUILLE : PROGRAMMATION D'UN JOUEUR ===================== */}
      <FeuilleProgrammation
        joueur={lineupTarget}
        programmation={lineupData}
        chargement={lineupLoading}
        onFermer={() => setLineupTarget(null)}
      />

      {/* ===================== FEUILLE : REPLAY 3D D'UN TIRAGE ===================== */}
      <Feuille
        ouverte={Boolean(replayPull)}
        titre={
          replayPull
            ? `${replayPull.card_title || 'Cassette'} · @${cleanHandle(replayPull.username)}`
            : 'Tirage'
        }
        onFermer={() => setReplayPull(null)}
      >
        {replayPull && (
          <div className={s.sheetContent}>
            <PullReplayStage
              key={replayPull.id}
              entry={replayPull}
              fastMode={prefs.fast_mode}
              reducedMotion={prefs.reduced_motion}
            />

            <div className={s.card}>
              <div className={s.pullBadges}>
                <span
                  className={`ilec-pill ${
                    normalizeRarity(replayPull.rarity) === 'iconic'
                      ? s.rarityPillIconic
                      : s.rarityPillMythic
                  }`}
                >
                  {normalizeRarity(replayPull.rarity) === 'iconic' ? 'Iconic' : 'Mythic'}
                </span>
                <span
                  className={`ilec-pill ${
                    inferCaseTier(
                      replayPull.case_finish_code || replayPull.holo_variant,
                      replayPull.case_tier,
                    ) > 0
                      ? s.casePillSpecial
                      : s.casePill
                  }`}
                >
                  Boîtier{' '}
                  {formatCaseName(
                    replayPull.case_finish_code || replayPull.holo_variant,
                    replayPull.case_display_name,
                  )}
                </span>
                <span className={`ilec-pill ${s.infoPill}`}>
                  {formatPullTimeFr(replayPull.pulled_at)}
                </span>
              </div>

              {(replayPull.stickers?.length ?? 0) > 0 && (
                <div className={s.stickersRow}>
                  {replayPull.stickers!.map((st, idx) => {
                    const param = st.actor_name || st.director_name || null;
                    const label = param ? `${st.name} · ${param}` : st.name;
                    return (
                      <span key={`${st.code}-${idx}`} className={s.stickerItem}>
                        <GameStickerBadge
                          code={st.code}
                          paramName={param}
                          family={st.family}
                          size="sm"
                        />
                        <span className={s.stickerLabel}>{label}</span>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Feuille>
    </div>
  );
}
