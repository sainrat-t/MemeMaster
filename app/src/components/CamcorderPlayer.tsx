import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  formatDuration,
  formatErasedDate,
  normalizeRarity,
  RARITY_LABELS,
} from '../api/cardMapper';
import type { UserCard } from '../api/types';
import {
  formatFilmRuntime,
  LANGUAGE_FR,
  normalizeVisa,
  resolveFilmGenres,
} from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';

interface CamcorderPlayerProps {
  card: UserCard;
  onEject: () => void;
  onFirstWatch?: () => void;
  onSoundBlockedChange?: (blocked: boolean) => void;
  onEjectPromptReady?: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement,
        opts: {
          videoId: string;
          playerVars: Record<string, string | number>;
          events: Record<string, (e: { target: YTPlayerInstance; data?: number }) => void>;
        },
      ) => YTPlayerInstance;
      PlayerState?: { ENDED: number; PLAYING: number; BUFFERING: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  playVideo: () => void;
  seekTo: (sec: number, allowSeekAhead?: boolean) => void;
  getCurrentTime?: () => number;
  getPlayerState?: () => number;
  setVolume?: (vol: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  unloadModule?: (moduleName: string) => void;
  destroy: () => void;
}

function disableCaptions(target: YTPlayerInstance | null | undefined) {
  if (!target) return;
  try {
    target.unloadModule?.('captions');
    target.unloadModule?.('cc');
  } catch {
    // ignore if captions module is not loaded
  }
}

/**
 * Strictly flat 2D front-facing HORIZONTAL 16:9 Trailer Camcorder Player (brief §8).
 *  - Screen aspect ratio 1.43:1 (252/176 — ~327×228px on 375px phone, >= 200×200 YouTube min)
 *  - ZERO overlays on top of the YouTube iframe (only the brief startup TRACKING veil)
 *  - Sound toggle, DISPLAY toggle, EJECT button, paper strip & DISPLAY panel all sit BELOW the screen
 *  - Brief CRT horizontal-line power-on animation on mount (140ms)
 */
export function CamcorderPlayer({
  card,
  onEject,
  onFirstWatch,
  onSoundBlockedChange,
  onEjectPromptReady,
}: CamcorderPlayerProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const [trackingVisible, setTrackingVisible] = useState(true);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const watchedCalledRef = useRef(false);
  const ejectPromptFiredRef = useRef(false);
  const onSoundBlockedRef = useRef(onSoundBlockedChange);
  const onEjectPromptReadyRef = useRef(onEjectPromptReady);
  onSoundBlockedRef.current = onSoundBlockedChange;
  onEjectPromptReadyRef.current = onEjectPromptReady;

  const fireEjectPrompt = () => {
    if (ejectPromptFiredRef.current) return;
    ejectPromptFiredRef.current = true;
    onEjectPromptReadyRef.current?.();
  };

  const rarity = normalizeRarity(card.current_rarity);
  const rarityInfo = RARITY_LABELS[rarity] || RARITY_LABELS.common;
  const filmStatus = String(card.short.film_status || '').toUpperCase();
  const isArchived = Boolean(
    card.is_lost_media || card.short.status === 'lost_media' || filmStatus === 'ARCHIVED',
  );
  const isSuspended = !isArchived && card.short.status === 'suspended';
  const isNoSignal = isSuspended || (!card.video_id && isArchived);
  const erasedDate = isArchived
    ? formatErasedDate(card.short.last_showing_date || card.short.erased_at)
    : '';

  const genres = resolveFilmGenres({ genres: card.short.genres, theme: card.short.theme });
  const visa = normalizeVisa(card.short.certification_fr);
  const weekNum = card.short.week_number ?? null;
  const runtimeLabel = card.short.runtime_minutes
    ? formatFilmRuntime(card.short.runtime_minutes)
    : formatDuration(card.short.duration_sec);
  const rawCountry = Array.isArray(card.short.origin_country)
    ? card.short.origin_country[0]
    : card.short.origin_country;
  const countryCode = String(rawCountry || 'FR').toUpperCase().slice(0, 2);
  const langKey = String(card.short.original_language || 'fr').toLowerCase().slice(0, 2);
  const langLabel = LANGUAGE_FR[langKey] || langKey;
  const castList = Array.isArray(card.short.cast) ? card.short.cast.slice(0, 3) : [];
  const stripMeta = [
    rarityInfo.code,
    weekNum ? `S${weekNum}` : genres[0]?.code || null,
    visa?.label || null,
  ]
    .filter(Boolean)
    .join(' · ');

  useEffect(() => {
    sound.crtPowerOn();
    if (!isNoSignal && !watchedCalledRef.current && onFirstWatch) {
      watchedCalledRef.current = true;
      onFirstWatch();
    }

    let cancelled = false;
    let revealed = false;
    let revealTimer: number | undefined;
    let soundFallbackTimer: number | undefined;
    let fallbackTimer: number | undefined;
    let ejectReadyTimer: number | undefined;
    ejectPromptFiredRef.current = false;
    onSoundBlockedRef.current?.(false);

    const scheduleEjectReady = (delayMs = 15000) => {
      window.clearTimeout(ejectReadyTimer);
      ejectReadyTimer = window.setTimeout(() => {
        if (!cancelled) fireEjectPrompt();
      }, delayMs);
    };

    if (isNoSignal) {
      setTrackingVisible(false);
      setUnavailable(false);
      scheduleEjectReady(1200);
      return () => {
        cancelled = true;
        window.clearTimeout(ejectReadyTimer);
      };
    }

    const isDemoFakeId = card.video_id.startsWith('DM');
    if (isDemoFakeId) {
      setUnavailable(true);
      revealTimer = window.setTimeout(() => {
        if (!cancelled) {
          setTrackingVisible(false);
          scheduleEjectReady();
        }
      }, 900);
      return () => {
        cancelled = true;
        window.clearTimeout(revealTimer);
        window.clearTimeout(ejectReadyTimer);
      };
    }

    const revealVideoWithSound = (target: YTPlayerInstance) => {
      if (cancelled || revealed) return;
      revealed = true;
      disableCaptions(target);
      try {
        const cur = target.getCurrentTime?.() ?? 0;
        if (cur > 0.15) target.seekTo(0, true);
        if (!mutedRef.current) {
          target.unMute();
          target.setVolume?.(100);
          target.playVideo();

          window.clearTimeout(soundFallbackTimer);
          soundFallbackTimer = window.setTimeout(() => {
            if (cancelled || playerRef.current !== target) return;
            try {
              const st = target.getPlayerState?.();
              const playingState = window.YT?.PlayerState?.PLAYING ?? 1;
              const bufferingState = window.YT?.PlayerState?.BUFFERING ?? 3;
              if (st !== playingState && st !== bufferingState) {
                mutedRef.current = true;
                setMuted(true);
                onSoundBlockedRef.current?.(true);
                target.mute();
                target.playVideo();
              }
            } catch {
              // ignore
            }
          }, 450);
        }
      } catch {
        // ignore
      }
      setTrackingVisible(false);
      scheduleEjectReady();
    };

    const mountPlayer = () => {
      if (cancelled || !hostRef.current || !window.YT?.Player) return;
      const div = document.createElement('div');
      hostRef.current.innerHTML = '';
      hostRef.current.appendChild(div);

      playerRef.current = new window.YT.Player(div, {
        videoId: card.video_id,
        playerVars: {
          autoplay: 1,
          mute: 1,
          controls: 0,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          cc_load_policy: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            if (cancelled) return;
            disableCaptions(e.target);
            e.target.mute();
            e.target.playVideo();
            revealTimer = window.setTimeout(() => revealVideoWithSound(e.target), 1800);
          },
          onApiChange: (e) => {
            disableCaptions(e.target);
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const playingState = window.YT?.PlayerState?.PLAYING ?? 1;
            const endedState = window.YT?.PlayerState?.ENDED ?? 0;
            if (e.data === playingState) {
              disableCaptions(e.target);
            } else if (e.data === endedState) {
              fireEjectPrompt();
              e.target.seekTo(0, true);
              e.target.playVideo();
            }
          },
          onError: () => {
            if (!cancelled) {
              setUnavailable(true);
              setTrackingVisible(false);
              scheduleEjectReady();
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      mountPlayer();
    } else {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        mountPlayer();
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.async = true;
        document.head.appendChild(s);
      }
      fallbackTimer = window.setTimeout(() => {
        if (!cancelled && !playerRef.current) {
          setTrackingVisible(false);
        }
      }, 3200);
    }

    return () => {
      cancelled = true;
      window.clearTimeout(revealTimer);
      window.clearTimeout(soundFallbackTimer);
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(ejectReadyTimer);
      onSoundBlockedRef.current?.(false);
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore destroy errors
      }
      playerRef.current = null;
    };
  }, [card.video_id, isNoSignal, onFirstWatch]);

  const toggleSound = () => {
    sound.click(1.05);
    const p = playerRef.current;
    const nextMuted = !muted;
    mutedRef.current = nextMuted;
    setMuted(nextMuted);
    if (!p) return;
    if (nextMuted) {
      p.mute();
    } else {
      onSoundBlockedRef.current?.(false);
      p.unMute();
      p.setVolume?.(100);
      p.playVideo();
    }
  };

  return (
    <div className="cam-player cam-player-horizontal" aria-label="Lecture bande-annonce">
      {/* Horizontal cassette frame — ZERO controls or panels overlaid on the YouTube screen */}
      <div className="cam-frame cam-frame-landscape">
        <div className="cam-screen cam-screen-landscape cam-crt-on">
          {isNoSignal ? (
            <div className="cam-no-signal" role="status" aria-live="polite">
              <span className="cam-no-signal-play">▶ PLAY&nbsp;&nbsp;0:00</span>
              <div className="cam-no-signal-center">
                <span className="cam-no-signal-title">NO SIGNAL</span>
                {isArchived && <span className="cam-no-signal-erased">DERNIÈRE SÉANCE</span>}
                {isArchived && erasedDate && <span className="cam-no-signal-date">{erasedDate}</span>}
              </div>
            </div>
          ) : (
            <>
              <img
                className="cam-thumb"
                src={card.short.thumbnail_url || `https://i.ytimg.com/vi/${card.video_id}/hqdefault.jpg`}
                alt={card.short.clean_title}
              />
              <div className="cam-iframe-wrap" ref={hostRef} />

              {trackingVisible && (
                <div className="cam-tracking" aria-hidden="true">
                  <span className="cam-tracking-label">TRACKING</span>
                </div>
              )}

              {unavailable && !trackingVisible && (
                <div className="cam-unavail">
                  <span className="cam-unavail-title">BANDE-ANNONCE · 16:9</span>
                  <span className="dim-text">Indisponible hors-ligne ou sans identifiant YouTube.</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Archival paper strip strictly UNDER the screen */}
        <div className="cam-strip">
          <span className="cam-strip-title">{card.short.clean_title}</span>
          <span className="cam-strip-grade">{stripMeta}</span>
        </div>
      </div>

      {/* Tactile controls strictly UNDER the screen: SON, DISPLAY, EJECT */}
      <div className="cam-controls cam-controls-landscape">
        {!isNoSignal && (
          <button
            type="button"
            className="hw-btn secondary cam-btn-son"
            data-tuto-target="cam-sound"
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            aria-pressed={!muted}
            onClick={toggleSound}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            <span>{muted ? 'MUET' : 'SON'}</span>
          </button>
        )}
        <button
          type="button"
          className="hw-btn secondary"
          aria-pressed={displayOpen}
          onClick={() => {
            sound.click(0.95);
            setDisplayOpen((d) => !d);
          }}
        >
          DISPLAY
        </button>
        <button
          type="button"
          className="hw-btn"
          data-tuto-target="cam-eject"
          onClick={() => {
            sound.crtPowerOff();
            onEject();
          }}
        >
          EJECT
        </button>
      </div>

      {/* Expandable DISPLAY film card strictly UNDER the controls (never over the video!) */}
      {displayOpen && (
        <div className="cam-display-drawer" aria-live="polite">
          <div className="cam-display-head">
            <span>FICHE FILM</span>
            <span>{rarityInfo.name.toUpperCase()}</span>
          </div>
          {card.short.director && (
            <div className="cam-display-row">
              <span>RÉAL.</span>
              <span>{card.short.director}</span>
            </div>
          )}
          {castList.length > 0 && (
            <div className="cam-display-row">
              <span>AVEC</span>
              <span>{castList.join(', ')}</span>
            </div>
          )}
          <div className="cam-display-row">
            <span>PAYS · GENRES</span>
            <span>
              {countryCode} · {genres.map((g) => g.name).join(' / ')}
            </span>
          </div>
          <div className="cam-display-row">
            <span>VO · DURÉE</span>
            <span>
              VO {langLabel} · {runtimeLabel}
              {visa?.label ? ` · ${visa.label}` : ''}
            </span>
          </div>
          {(card.short.release_copies || weekNum) && (
            <div className="cam-display-row">
              <span>EXPLOITATION</span>
              <span>
                {card.short.release_copies ? `${card.short.release_copies} COP.` : ''}
                {card.short.release_copies && weekNum ? ' · ' : ''}
                {weekNum ? `S${weekNum}` : ''}
                {card.short.last_week_rank ? ` · #${card.short.last_week_rank}` : ''}
              </span>
            </div>
          )}
          {!isNoSignal && card.video_id && !card.video_id.startsWith('DM') && (
            <a
              href={`https://www.youtube.com/watch?v=${card.video_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="cam-yt-link"
            >
              VOIR SUR YOUTUBE &rsaquo;
            </a>
          )}
        </div>
      )}
    </div>
  );
}
