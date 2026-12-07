import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { formatErasedDate, normalizeRarity, RARITY_LABELS, userCardToPocTape } from '../api/cardMapper';
import type { TapeReportItem, TapeReportPending } from '../api/types';
import { StudioStage3D, type StudioStage3DHandle } from '../components/StudioStage3D';
import { Key, rarityBg, rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { RARITIES } from '../poc/catalog.js';
import type { StudioScene } from '../poc/scene/StudioScene.js';
import { sound } from '../poc/sound.js';
import { trackEvent } from '../utils/analytics';
import s from './TapeReportPage.module.css';

const RARITY_MAP = RARITIES as Record<string, { name: string; code: string; rank: number; glowHex: string }>;

function formatReportChipDate(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return 'TODAY';
  const day = String(d.getUTCDate()).padStart(2, '0');
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return `${day} ${months[d.getUTCMonth()] || 'NOV'}`;
}

export function TapeReportPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    user,
    prefs,
    pendingTapeReport,
    activeTapeReport,
    consumePendingTapeReport,
    markTapeReportSeen,
    clearActiveTapeReport,
  } = useApp();

  const stageRef = useRef<StudioStage3DHandle>(null);
  const [report, setReport] = useState<TapeReportPending | null>(() => activeTapeReport || pendingTapeReport);
  const [loading, setLoading] = useState<boolean>(() => !(activeTapeReport || pendingTapeReport));
  const [view, setView] = useState<'sequence' | 'recap'>(() =>
    searchParams.get('view') === 'recap' ? 'recap' : 'sequence',
  );
  const [index, setIndex] = useState<number>(0);
  const [stageReady, setStageReady] = useState<boolean>(false);
  const [animating, setAnimating] = useState<boolean>(false);
  const [awaitingTap, setAwaitingTap] = useState<boolean>(false);
  const [banner, setBanner] = useState<{ text: string; color: string } | null>(null);

  const shownTrackedRef = useRef(false);
  const seenMarkedRef = useRef(false);
  const playTokenRef = useRef(0);
  const reducedOs =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const shortMode = Boolean(prefs.fast_mode || prefs.reduced_motion || reducedOs);
  const sourceParam = searchParams.get('source');

  // Hydrate report from context or backend (e.g. deep-linked directly from a push notification)
  useEffect(() => {
    if (!user) return;
    if (report && report.items.length > 0) {
      consumePendingTapeReport(report);
      setLoading(false);
      return;
    }
    if (pendingTapeReport && pendingTapeReport.items.length > 0) {
      setReport(pendingTapeReport);
      consumePendingTapeReport(pendingTapeReport);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    api
      .getPendingTapeReport()
      .then((res) => {
        if (!alive) return;
        if (res.has_pending && res.items.length > 0) {
          setReport(res);
          consumePendingTapeReport(res);
        } else {
          navigate('/', { replace: true });
        }
      })
      .catch(() => {
        if (alive) navigate('/', { replace: true });
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [user, report, pendingTapeReport, consumePendingTapeReport, navigate]);

  const items = report?.items ?? [];
  const total = items.length;
  const currentItem: TapeReportItem | null = view === 'sequence' ? items[index] ?? null : null;

  const ensureMarkedSeen = useCallback(
    (rep: TapeReportPending | null) => {
      if (!rep || seenMarkedRef.current) return;
      seenMarkedRef.current = true;
      void markTapeReportSeen(rep.latest_refresh_at);
    },
    [markTapeReportSeen],
  );

  // Analytics: tape_report_shown & tape_report_push_open (once per report)
  useEffect(() => {
    if (!report || report.items.length === 0 || shownTrackedRef.current) return;
    shownTrackedRef.current = true;
    if (sourceParam === 'tape_report_push') {
      trackEvent('tape_report_push_open', {
        total: report.total_items,
        erased_count: report.erased_count,
        upgrades_count: report.upgrades_count,
      });
    }
    trackEvent('tape_report_shown', {
      total: report.total_items,
      erased_count: report.erased_count,
      upgrades_count: report.upgrades_count,
      source: sourceParam || 'home_auto',
    });
  }, [report, sourceParam]);

  // Enter recap cleanly, persist ?view=recap for Back navigation from /tape/:cardId, and mark report seen
  const enterRecap = useCallback(() => {
    playTokenRef.current += 1;
    stageRef.current?.scene?.skipActiveTapeReport();
    setAnimating(false);
    setAwaitingTap(false);
    setView('recap');
    ensureMarkedSeen(report);
    const next = new URLSearchParams(searchParams);
    next.set('view', 'recap');
    setSearchParams(next, { replace: true });
  }, [ensureMarkedSeen, report, searchParams, setSearchParams]);

  // Play the 3D animation for the active Tape Report item
  useEffect(() => {
    if (view !== 'sequence' || !stageReady || !currentItem) return;
    const scene = stageRef.current?.scene;
    if (!scene) return;

    const token = ++playTokenRef.current;
    setAnimating(true);
    setAwaitingTap(false);

    trackEvent('tape_report_item_view', {
      index: index + 1,
      total,
      change_type: currentItem.change_type,
      video_id: currentItem.video_id,
      old_rarity: currentItem.old_rarity,
      new_rarity: currentItem.new_rarity,
      levels_gained: currentItem.levels_gained,
    });

    const pocTape = userCardToPocTape(currentItem.card);

    if (currentItem.change_type === 'erased') {
      const erasedDate = formatErasedDate(currentItem.erased_at || currentItem.changed_at);
      setBanner({ text: 'SIGNAL LOST', color: '#4E8EFF' });
      void scene
        .playErasedAnimation({
          tape: pocTape,
          erasedDate,
          copiesLeft: currentItem.copies_left,
          fastMode: prefs.fast_mode,
          reducedMotion: shortMode,
          onSignalLost: () => sound.tapeStaticSnow(0.54),
          onScreechStop: () => sound.tapeScreechStop(),
          onEraserRub: () => sound.eraserRub(4),
          onStampSlap: () => sound.stampSlap('erased'),
          onStageChange: ({ stage, banner: text }) => {
            if (playTokenRef.current !== token) return;
            const color =
              stage === 'signal_lost'
                ? '#4E8EFF'
                : stage === 'stamp' || stage === 'done'
                  ? '#FF5A52'
                  : '#E8E6E1';
            setBanner({ text, color });
          },
        })
        .then((res) => {
          if (playTokenRef.current !== token || res.cancelled) return;
          setAnimating(false);
          setAwaitingTap(true);
        });
    } else {
      const fromId = normalizeRarity(currentItem.old_rarity);
      const toId = normalizeRarity(currentItem.new_rarity);
      const fromMeta = RARITY_MAP[fromId] || RARITY_MAP.common;
      const toMeta = RARITY_MAP[toId] || RARITY_MAP.rare;
      const pullCode =
        RARITY_LABELS[normalizeRarity(currentItem.lowest_pull_rarity)]?.code || fromMeta.code;

      setBanner({ text: fromMeta.name, color: fromMeta.glowHex });
      void scene
        .playReRecordAnimation({
          tape: pocTape,
          fromRarity: fromId,
          toRarity: toId,
          earlyFrom: currentItem.qualifies_for_upgraded_stamp ? pullCode : null,
          fastMode: prefs.fast_mode,
          reducedMotion: shortMode,
          onRecClick: () => sound.recClick(),
          onPassStart: ({ passIndex, toRarity: passTo }) => {
            const pm = RARITY_MAP[passTo] || toMeta;
            sound.reRecordPass(passIndex, pm.rank);
          },
          onPassReveal: ({ rank }) => sound.cassetteReveal(rank),
          onStampSlap: () => sound.stampSlap('upgraded'),
          onStageChange: ({ stage, banner: text }) => {
            if (playTokenRef.current !== token) return;
            const color =
              stage === 'old'
                ? fromMeta.glowHex
                : stage === 'stamp'
                  ? '#3FE08C'
                  : toMeta.glowHex;
            setBanner({ text, color });
          },
        })
        .then((res) => {
          if (playTokenRef.current !== token || res.cancelled) return;
          setAnimating(false);
          setAwaitingTap(true);
        });
    }
  }, [currentItem, index, prefs.fast_mode, shortMode, stageReady, total, view]);

  const handleStageReady = useCallback((_scene: StudioScene) => {
    setStageReady(true);
  }, []);

  const handleStageAdvance = useCallback(() => {
    if (view !== 'sequence') return;
    if (animating) {
      stageRef.current?.scene?.skipActiveTapeReport();
      return;
    }
    if (!awaitingTap) return;
    sound.click(1.05);
    if (index + 1 < total) {
      setIndex((prev) => prev + 1);
    } else {
      enterRecap();
    }
  }, [animating, awaitingTap, enterRecap, index, total, view]);

  const handleSkipAll = () => {
    sound.click(0.95);
    trackEvent('tape_report_skip_all', { at_index: index + 1, total });
    enterRecap();
  };

  const handleDone = () => {
    sound.click(1.1);
    ensureMarkedSeen(report);
    trackEvent('tape_report_done', {
      total: report?.total_items ?? 0,
      erased_count: report?.erased_count ?? 0,
      upgrades_count: report?.upgrades_count ?? 0,
    });
    clearActiveTapeReport();
    navigate('/', { replace: true });
  };

  const recapDate = useMemo(
    () => formatReportChipDate(report?.latest_refresh_at),
    [report?.latest_refresh_at],
  );

  if (loading || !report || total === 0) {
    return (
      <div className={s.page} aria-busy="true">
        <div className={s.booting}>
          <span className={s.lcdChip}>TAPE REPORT…</span>
        </div>
      </div>
    );
  }

  const chipLabel =
    view === 'recap'
      ? `TAPE REPORT · ${recapDate}`
      : `TAPE REPORT · ${Math.min(total, index + 1)}/${total}`;

  return (
    <div className={s.page}>
      <header className={s.header}>
        <div className={s.topRow}>
          <span className={s.lcdChip} role="status" aria-live="polite">
            {chipLabel}
          </span>
          {view === 'sequence' && (
            <button type="button" className={s.skipBtn} onClick={handleSkipAll}>
              SKIP ALL
            </button>
          )}
        </div>
        <div
          className={s.segments}
          role="progressbar"
          aria-label="Tape Report progress"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={view === 'recap' ? total : Math.min(total, index + 1)}
        >
          {items.map((it, i) => {
            const stateCls =
              view === 'recap' || i < index
                ? s.segDone
                : i === index
                  ? s.segActive
                  : s.segPending;
            return <span key={it.video_id} className={[s.seg, stateCls].join(' ')} />;
          })}
        </div>
      </header>

      {view === 'sequence' ? (
        <main className={s.stageArea}>
          <StudioStage3D
            ref={stageRef}
            fullStage
            reducedMotion={shortMode}
            onReady={handleStageReady}
            onTapObject={handleStageAdvance}
          />

          <button
            type="button"
            className="stage-footer-bar"
            onClick={handleStageAdvance}
            aria-label={awaitingTap ? 'Tap to continue' : 'Skip current animation'}
            style={{
              background: 'transparent',
              border: 0,
              width: '100%',
              cursor: 'pointer',
              paddingBottom: 'max(20px, env(safe-area-inset-bottom))',
            }}
          >
            <div className={s.footerStack} aria-live="polite">
              {banner && (
                <div
                  key={banner.text}
                  className={s.bannerText}
                  style={{ '--banner-color': banner.color } as React.CSSProperties}
                >
                  {banner.text}
                </div>
              )}
              <span className={awaitingTap ? s.tapPrompt : s.tapPromptHidden}>
                TAP TO CONTINUE
              </span>
            </div>
          </button>
        </main>
      ) : (
        <main className={s.recapMain}>
          <ul className={s.recapList} aria-label="Changed tapes summary">
            {items.map((item) => {
              const isErased = item.change_type === 'erased';
              const newR = rarityName(normalizeRarity(item.new_rarity)).toUpperCase();
              const oldR = rarityName(normalizeRarity(item.old_rarity)).toUpperCase();
              const subtitle = isErased
                ? `${newR} · ${item.copies_left} COPIES LEFT`
                : `${oldR} → ${newR}`;
              return (
                <li key={item.video_id}>
                  <Link
                    to={`/tape/${item.primary_user_card_id}`}
                    className={s.recapRow}
                    onClick={() => sound.click(1.0)}
                  >
                    <span
                      className={s.miniShell}
                      style={{ background: rarityBg(item.new_rarity) }}
                      aria-hidden="true"
                    >
                      <span className={s.miniLabel}>
                        {!isErased && <span className={s.miniInkLine} />}
                      </span>
                      {isErased && <span className={s.miniErasedBox} />}
                    </span>
                    <span className={s.recapText}>
                      {isErased ? (
                        <span className={s.recapErased}>ERASED</span>
                      ) : (
                        <span className={s.recapTitle}>{item.card.short.clean_title}</span>
                      )}
                      <span className={s.recapSub}>{subtitle}</span>
                    </span>
                    {item.owned_copies > 1 && (
                      <span className={s.copiesPill}>×{item.owned_copies}</span>
                    )}
                    <ChevronRight size={16} strokeWidth={2.4} className={s.chev} aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className={s.recapDock}>
            <Key variant="alu" size="lg" block onClick={handleDone}>
              DONE
            </Key>
          </div>
        </main>
      )}
    </div>
  );
}
