import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, VolumeX } from 'lucide-react';
import { formatErasedDate } from '../api/cardMapper';
import type { UserCard } from '../api/types';
import {
  lockTrailerPortrait,
  setTrailerFullscreenChrome,
  useTrailerLandscapeFullscreen,
} from '../native/orientation';
import { isNativeCapacitor, resolveApiUrl } from '../native/runtime';
import {
  formatCountryNameFr,
  formatDirectorsFull,
  formatFrenchInt,
  formatFrenchReleaseTag,
  formatLanguageNameFr,
  formatVisaTextFr,
  resolveFilmGenres,
} from '../poc/cinemaMeta.js';
import type { StudioScene } from '../poc/scene/StudioScene.js';
import { sound } from '../poc/sound.js';

interface CamcorderPlayerProps {
  card: UserCard;
  scene?: StudioScene | null;
  extractFromCase?: boolean;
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
  pauseVideo?: () => void;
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

interface ProjectedRects {
  screen: { left: number; top: number; width: number; height: number };
  keys: { left: number; top: number; width: number; height: number };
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

interface RelayPlayerCallbacks {
  onReady: (player: YTPlayerInstance) => void;
  onStateChange: (player: YTPlayerInstance, state: number) => void;
  onError: () => void;
}

/**
 * Native Capacitor iOS/Android YouTube relay adapter:
 * Embeds `https://<backend>/embed/trailer/{videoId}` so YouTube sees a valid HTTPS origin
 * (preventing Error 150/153 on `capacitor://localhost`) while preserving inline 3D screen projection.
 */
function mountHttpsRelayTrailerPlayer(
  host: HTMLElement,
  videoId: string,
  callbacks: RelayPlayerCallbacks,
): YTPlayerInstance {
  const iframe = document.createElement('iframe');
  iframe.src = resolveApiUrl(`/embed/trailer/${encodeURIComponent(videoId)}`);
  iframe.title = 'filmarena trailer relay';
  iframe.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.setAttribute('playsinline', '1');
  iframe.setAttribute('webkit-playsinline', '1');
  iframe.style.width = '100%';
  iframe.style.height = '100%';
  iframe.style.border = '0';

  host.innerHTML = '';
  host.appendChild(iframe);

  let currentState = -1;
  let currentTime = 0;
  let mutedState = true;
  let destroyed = false;

  const sendCmd = (cmd: string, value?: number) => {
    if (destroyed) return;
    try {
      iframe.contentWindow?.postMessage(
        { target: 'filmarena-yt-relay', cmd, value },
        '*',
      );
    } catch {
      // ignore detached iframe errors
    }
  };

  const instance: YTPlayerInstance = {
    playVideo: () => sendCmd('play'),
    pauseVideo: () => sendCmd('pause'),
    seekTo: (sec: number) => {
      currentTime = sec;
      sendCmd('seekTo', sec);
    },
    getCurrentTime: () => currentTime,
    getPlayerState: () => currentState,
    setVolume: (vol: number) => sendCmd('setVolume', vol),
    mute: () => {
      mutedState = true;
      sendCmd('mute');
    },
    unMute: () => {
      mutedState = false;
      sendCmd('unmute', 100);
    },
    isMuted: () => mutedState,
    unloadModule: () => sendCmd('unloadCaptions'),
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      window.removeEventListener('message', onMessage);
      try {
        iframe.src = 'about:blank';
        iframe.remove();
      } catch {
        // ignore
      }
    },
  };

  function onMessage(ev: MessageEvent) {
    if (destroyed || ev.source !== iframe.contentWindow) return;
    const data = ev.data as
      | {
          source?: string;
          event?: string;
          state?: number;
          currentTime?: number;
          muted?: boolean;
        }
      | undefined;
    if (!data || data.source !== 'filmarena-yt-relay') return;

    if (typeof data.currentTime === 'number') currentTime = data.currentTime;
    if (typeof data.muted === 'boolean') mutedState = data.muted;
    if (typeof data.state === 'number') currentState = data.state;

    if (data.event === 'ready') {
      callbacks.onReady(instance);
    } else if (data.event === 'state' && typeof data.state === 'number') {
      callbacks.onStateChange(instance, data.state);
    } else if (data.event === 'error') {
      callbacks.onError();
    }
  }

  window.addEventListener('message', onMessage);
  return instance;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `▶ ${m}:${s}`;
}

/**
 * Village Cinema Projection Player — 3D Magnétoscope + Cinema Projector + Cinema Screen.
 *  - When `scene` is provided: mounts transparent overlay projected onto the 3D 16:9 village
 *    cinema screen & 3D magnétoscope facade keys.
 *  - Creates the YouTube iframe hidden immediately at t=0 (paused) while the 3D magnétoscope
 *    insertion, projector rise, golden light beam & curtain reveal play, then triggers warm
 *    projector lamp bloom + playVideo() + 2.4s 94%-opaque cinema projection veil.
 *  - Keys: SON, INFOS, ⏏ EJECT (>= 44px) on the magnétoscope facade; INFOS opens strictly below the scene.
 *  - Standalone fallback (no `scene`, e.g. /tape/:id/play): renders a crisp 2D village cinema screen + deck.
 */
export function CamcorderPlayer({
  card,
  scene = null,
  extractFromCase = false,
  onEject,
  onFirstWatch,
  onSoundBlockedChange,
  onEjectPromptReady,
}: CamcorderPlayerProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const playerReadyRef = useRef(false);
  const videoStartPendingRef = useRef(false);
  const playbackStartedRef = useRef(false);
  const mutedRef = useRef(false);
  const watchedCalledRef = useRef(false);
  const ejectPromptFiredRef = useRef(false);
  const ejectingRef = useRef(false);
  const soundFallbackTimerRef = useRef<number | undefined>(undefined);
  const trackingTimerRef = useRef<number | undefined>(undefined);
  const clockIntervalRef = useRef<number | undefined>(undefined);
  const ejectReadyTimerRef = useRef<number | undefined>(undefined);
  const fsHudTimerRef = useRef<number | undefined>(undefined);
  const prevLandscapeFsRef = useRef(false);

  const onSoundBlockedRef = useRef(onSoundBlockedChange);
  const onEjectPromptReadyRef = useRef(onEjectPromptReady);
  const onFirstWatchRef = useRef(onFirstWatch);
  onSoundBlockedRef.current = onSoundBlockedChange;
  onEjectPromptReadyRef.current = onEjectPromptReady;
  onFirstWatchRef.current = onFirstWatch;

  const is3DMode = Boolean(scene);
  const [rects, setRects] = useState<ProjectedRects | null>(null);
  const [drawerHost, setDrawerHost] = useState<Element | null>(null);
  const [crtLineOn, setCrtLineOn] = useState(false);
  const [screenOn, setScreenOn] = useState(!is3DMode);
  const [trackingVisible, setTrackingVisible] = useState(false);
  const [keysEnabled, setKeysEnabled] = useState(!is3DMode);
  const [muted, setMuted] = useState(false);
  const [infosOpen, setInfosOpen] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [standaloneClock, setStandaloneClock] = useState('▶ 0:00');
  const [ejecting, setEjecting] = useState(false);
  const [fsHudVisible, setFsHudVisible] = useState(false);

  const trailerKey = String(
    card.short.trailer_youtube_key ||
      card.short.youtube_trailer_id ||
      (card.video_id && !card.video_id.startsWith('film_') ? card.video_id : '') ||
      '',
  ).trim();
  const filmStatus = String(card.short.film_status || '').toUpperCase();
  const isArchived = Boolean(
    card.is_lost_media || card.short.status === 'lost_media' || filmStatus === 'ARCHIVED',
  );
  const isFutureRelease =
    !isArchived &&
    (filmStatus === 'EN SALLE MERCREDI PROCHAIN' ||
      filmStatus === 'UPCOMING' ||
      filmStatus === 'SORTIE REPORTÉE' ||
      filmStatus === 'POSTPONED');
  const isInTheaters = !isArchived && !isFutureRelease;
  const isSuspended = !isArchived && card.short.status === 'suspended';
  const isDemoFakeId = trailerKey.startsWith('DM');
  const isNoSignal = isArchived || isSuspended || !trailerKey;
  const isLandscapeFs = useTrailerLandscapeFullscreen(!isNoSignal && !ejecting, screenOn);
  const erasedDate = isArchived
    ? formatErasedDate(card.short.last_showing_date || card.short.erased_at)
    : '';

  const genres = useMemo(
    () => resolveFilmGenres({ genres: card.short.genres, theme: card.short.theme }),
    [card.short.genres, card.short.theme],
  );
  const visaText = formatVisaTextFr(card.short.certification_fr);
  const directorsFull = formatDirectorsFull({
    directors: card.short.directors,
    director: card.short.director,
  });
  const castList = Array.isArray(card.short.cast) ? card.short.cast.slice(0, 3).filter(Boolean) : [];
  const rawCountry = Array.isArray(card.short.origin_country)
    ? card.short.origin_country[0]
    : card.short.origin_country;
  const countryName = formatCountryNameFr(rawCountry || 'FR');
  const langName = formatLanguageNameFr(card.short.original_language || 'fr');

  const releaseTag = formatFrenchReleaseTag(
    card.short.new_release_date || card.short.release_date,
    true,
  );
  const copiesVal = card.short.release_copies ?? null;
  const weekNum = card.short.week_number ?? null;
  let sortieSummary = '';
  if (isFutureRelease) {
    sortieSummary = releaseTag || 'BIENTÔT EN SALLE';
  } else {
    sortieSummary = [
      releaseTag,
      copiesVal ? `${copiesVal} copies` : '',
      isInTheaters && weekNum ? `S${weekNum}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }

  let perfLabel = '';
  let perfValue = '';
  if (isArchived) {
    const parts = [
      card.short.career_best_rank ? `#${card.short.career_best_rank}` : null,
      card.short.career_total_screenings ? `${formatFrenchInt(card.short.career_total_screenings)} séances` : null,
      card.short.career_weeks ? `${card.short.career_weeks} sem.` : null,
    ].filter(Boolean);
    if (parts.length > 0) {
      perfLabel = 'Carrière';
      perfValue = parts.join(' · ');
    }
  } else if (isInTheaters && card.short.last_week_screenings != null) {
    const lastW = Math.max(1, (weekNum || 2) - 1);
    perfLabel = `S${lastW}`;
    perfValue = `${formatFrenchInt(card.short.last_week_screenings)} séances${
      card.short.last_week_rank && card.short.last_week_rank <= 20 ? ` · #${card.short.last_week_rank}` : ''
    }`;
  }

  const fireEjectPrompt = () => {
    if (ejectPromptFiredRef.current) return;
    ejectPromptFiredRef.current = true;
    onEjectPromptReadyRef.current?.();
  };

  // Locate portal host for the INFOS drawer directly below the 3D stage frame
  useEffect(() => {
    if (!is3DMode || !rootRef.current) return;
    const host = rootRef.current.closest('.stage-box')?.querySelector('.vcr-drawer-host') ?? null;
    setDrawerHost(host);
  }, [is3DMode]);

  // Sync HUD auto-hide & 3D scene resize when entering/leaving landscape fullscreen
  useEffect(() => {
    const wasFs = prevLandscapeFsRef.current;
    prevLandscapeFsRef.current = isLandscapeFs;

    if (isLandscapeFs) {
      setInfosOpen(false);
      setFsHudVisible(true);
      window.clearTimeout(fsHudTimerRef.current);
      fsHudTimerRef.current = window.setTimeout(() => {
        setFsHudVisible(false);
      }, 2600);
      return () => {
        window.clearTimeout(fsHudTimerRef.current);
      };
    }

    window.clearTimeout(fsHudTimerRef.current);
    setFsHudVisible(false);

    if (wasFs && scene) {
      const raf = requestAnimationFrame(() => scene.resize());
      const t = window.setTimeout(() => scene.resize(), 180);
      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(t);
      };
    }
    return undefined;
  }, [isLandscapeFs, scene]);

  const scheduleFsHudHide = (delayMs = 3000) => {
    window.clearTimeout(fsHudTimerRef.current);
    fsHudTimerRef.current = window.setTimeout(() => {
      setFsHudVisible(false);
    }, delayMs);
  };

  const handleFsSurfaceTap = () => {
    if (!isLandscapeFs) return;
    setFsHudVisible((prev) => {
      const next = !prev;
      window.clearTimeout(fsHudTimerRef.current);
      if (next) {
        fsHudTimerRef.current = window.setTimeout(() => {
          setFsHudVisible(false);
        }, 3000);
      }
      return next;
    });
  };

  // Continuously sync DOM screen & VCR key rects with the live 3D camera projection
  useEffect(() => {
    if (!scene) return;
    let raf = 0;
    let lastKey = '';
    const sync = () => {
      const next = scene.getVcrViewportRects();
      if (next && next.screen.width > 10 && next.screen.height > 10) {
        const key = `${Math.round(next.screen.left)},${Math.round(next.screen.top)},${Math.round(
          next.screen.width,
        )},${Math.round(next.screen.height)},${Math.round(next.keys.left)},${Math.round(
          next.keys.top,
        )},${Math.round(next.keys.width)},${Math.round(next.keys.height)}`;
        if (key !== lastKey) {
          lastKey = key;
          setRects(next);
        }
      }
      raf = requestAnimationFrame(sync);
    };
    raf = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(raf);
  }, [scene]);

  // Main lifecycle: mount hidden YouTube player at t=0 + run 3D VCR insertion sequence
  useEffect(() => {
    let cancelled = false;
    playerReadyRef.current = false;
    videoStartPendingRef.current = false;
    playbackStartedRef.current = false;
    ejectingRef.current = false;
    ejectPromptFiredRef.current = false;
    onSoundBlockedRef.current?.(false);

    const scheduleEjectReady = (delayMs = 15000) => {
      window.clearTimeout(ejectReadyTimerRef.current);
      ejectReadyTimerRef.current = window.setTimeout(() => {
        if (!cancelled) fireEjectPrompt();
      }, delayMs);
    };

    const startClockCounter = () => {
      let elapsedSec = 0;
      scene?.setVcrLcd('▶ 0:00', true);
      setStandaloneClock('▶ 0:00');
      window.clearInterval(clockIntervalRef.current);
      clockIntervalRef.current = window.setInterval(() => {
        elapsedSec += 1;
        const txt = formatClock(elapsedSec);
        scene?.setVcrLcd(txt, true);
        setStandaloneClock(txt);
      }, 1000);
    };

    const startVideoPlayback = () => {
      if (cancelled || playbackStartedRef.current) return;
      playbackStartedRef.current = true;
      setScreenOn(true);
      setKeysEnabled(true);

      if (isNoSignal) {
        setTrackingVisible(false);
        scheduleEjectReady(1200);
        return;
      }

      if (!watchedCalledRef.current && onFirstWatchRef.current) {
        watchedCalledRef.current = true;
        onFirstWatchRef.current();
      }

      startClockCounter();

      if (isDemoFakeId) {
        setUnavailable(true);
        setTrackingVisible(true);
        trackingTimerRef.current = window.setTimeout(() => {
          if (!cancelled) {
            setTrackingVisible(false);
            scheduleEjectReady();
          }
        }, 900);
        return;
      }

      // 94%-opaque TRACKING veil hides YouTube startup title/header for 2.4s
      setTrackingVisible(true);
      window.clearTimeout(trackingTimerRef.current);
      trackingTimerRef.current = window.setTimeout(() => {
        if (!cancelled) {
          setTrackingVisible(false);
          scheduleEjectReady();
        }
      }, 2400);

      const triggerPlay = (target: YTPlayerInstance) => {
        disableCaptions(target);
        try {
          const cur = target.getCurrentTime?.() ?? 0;
          if (cur > 0.15) target.seekTo(0, true);
          if (!mutedRef.current) {
            target.unMute();
            target.setVolume?.(100);
            target.playVideo();

            // If browser blocks unmuted autoplay outside tap gesture, fall back to muted so SON restores audio
            window.clearTimeout(soundFallbackTimerRef.current);
            soundFallbackTimerRef.current = window.setTimeout(() => {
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
          } else {
            target.mute();
            target.playVideo();
          }
        } catch {
          // ignore
        }
      };

      if (playerReadyRef.current && playerRef.current) {
        triggerPlay(playerRef.current);
      } else {
        videoStartPendingRef.current = true;
      }
    };

    // 1. Create YouTube player immediately at t=0 (hidden & paused while 3D VCR sequence runs!)
    const mountPlayer = () => {
      if (cancelled || isNoSignal || isDemoFakeId || !hostRef.current || !window.YT?.Player) return;
      const div = document.createElement('div');
      hostRef.current.innerHTML = '';
      hostRef.current.appendChild(div);

      playerRef.current = new window.YT.Player(div, {
        videoId: trailerKey,
        playerVars: {
          autoplay: 0,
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
            playerReadyRef.current = true;
            disableCaptions(e.target);
            if (videoStartPendingRef.current) {
              videoStartPendingRef.current = false;
              playbackStartedRef.current = false;
              startVideoPlayback();
            }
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

    if (!isNoSignal && !isDemoFakeId) {
      const useRelay =
        isNativeCapacitor() ||
        (typeof window !== 'undefined' && window.location.protocol === 'capacitor:');
      if (useRelay && hostRef.current) {
        playerRef.current = mountHttpsRelayTrailerPlayer(hostRef.current, trailerKey, {
          onReady: (target) => {
            if (cancelled) return;
            playerReadyRef.current = true;
            disableCaptions(target);
            if (videoStartPendingRef.current) {
              videoStartPendingRef.current = false;
              playbackStartedRef.current = false;
              startVideoPlayback();
            }
          },
          onStateChange: (target, state) => {
            if (cancelled) return;
            if (state === 1) {
              disableCaptions(target);
            } else if (state === 0) {
              fireEjectPrompt();
            }
          },
          onError: () => {
            if (!cancelled) {
              setUnavailable(true);
              setTrackingVisible(false);
              scheduleEjectReady();
            }
          },
        });
      } else if (window.YT?.Player) {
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
      }
    }

    // 2. Drive the 3D Magnétoscope + Village Cinema Projector sequence (or start immediately in standalone mode)
    if (scene) {
      void scene.playVcrInsertionSequence({
        extractFromCase,
        onLidOpen: () => sound.lidOpen(),
        onSlideOut: () => sound.tapeSlide(true),
        onFlapOpen: () => sound.click(0.9),
        onInsert: () => {
          sound.tapeSlide(false);
          window.setTimeout(() => {
            if (!cancelled) sound.latchPop();
          }, 220);
        },
        onTvBounce: () => sound.click(0.78),
        onProjectorPowerOn: () => {
          if (cancelled) return;
          sound.projectorPowerOn();
        },
        onVideoStart: () => {
          if (cancelled) return;
          setCrtLineOn(true);
          startVideoPlayback();
        },
      });
    } else {
      sound.projectorPowerOn();
      setCrtLineOn(true);
      const t = window.setTimeout(() => {
        if (!cancelled) startVideoPlayback();
      }, 220);
      return () => {
        cancelled = true;
        window.clearTimeout(t);
        window.clearTimeout(soundFallbackTimerRef.current);
        window.clearTimeout(trackingTimerRef.current);
        window.clearTimeout(ejectReadyTimerRef.current);
        window.clearInterval(clockIntervalRef.current);
        onSoundBlockedRef.current?.(false);
        try {
          playerRef.current?.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      };
    }

    return () => {
      cancelled = true;
      window.clearTimeout(soundFallbackTimerRef.current);
      window.clearTimeout(trackingTimerRef.current);
      window.clearTimeout(ejectReadyTimerRef.current);
      window.clearInterval(clockIntervalRef.current);
      onSoundBlockedRef.current?.(false);
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trailerKey, isNoSignal, isDemoFakeId, scene]);

  const toggleSound = () => {
    if (!keysEnabled || isNoSignal) return;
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

  const handleEjectClick = async () => {
    if (ejectingRef.current) return;
    const wasLandscape = isLandscapeFs;
    ejectingRef.current = true;
    setEjecting(true);
    setKeysEnabled(false);
    setInfosOpen(false);
    setFsHudVisible(false);
    setScreenOn(false);
    setCrtLineOn(false);
    setTrackingVisible(false);
    window.clearInterval(clockIntervalRef.current);
    window.clearTimeout(trackingTimerRef.current);
    window.clearTimeout(soundFallbackTimerRef.current);
    window.clearTimeout(fsHudTimerRef.current);
    setTrailerFullscreenChrome(false);
    void lockTrailerPortrait();
    sound.projectorPowerOff();

    try {
      playerRef.current?.destroy();
    } catch {
      // ignore
    }
    playerRef.current = null;

    if (scene) {
      if (wasLandscape) {
        await new Promise((resolve) => window.setTimeout(resolve, 220));
        scene.resize();
      }
      await scene.playVcrEjectSequence({
        markWatched: true,
        onEjectSlide: () => sound.tapeSlide(true),
        onUpright: () => sound.tapeFlip(),
        onVcrDown: () => sound.click(0.85),
      });
    }
    onEject();
  };

  const screenInner = (
    <>
      {isNoSignal ? (
        <div className={`cam-no-signal${screenOn ? ' is-on' : ''}`} role="status" aria-live="polite">
          <span className="cam-no-signal-play">▶ PLAY&nbsp;&nbsp;0:00</span>
          <div className="cam-no-signal-center">
            <span className="cam-no-signal-title">NO SIGNAL</span>
            {isArchived && <span className="cam-no-signal-erased">DERNIÈRE SÉANCE</span>}
            {isArchived && erasedDate && <span className="cam-no-signal-date">{erasedDate}</span>}
          </div>
        </div>
      ) : (
        <>
          <div className={`vcr-vid-layer${screenOn ? ' is-on' : ''}`}>
            <div className="cam-iframe-wrap" ref={hostRef} />
          </div>

          {trackingVisible && (
            <div className="vcr-tracking-veil" aria-hidden="true">
              <span className="vcr-proj-badge">● PROJECTION</span>
            </div>
          )}

          {unavailable && !trackingVisible && screenOn && (
            <div className="cam-unavail">
              <span className="cam-unavail-title">BANDE-ANNONCE</span>
              <span className="dim-text">Indisponible hors-ligne ou sans clé YouTube.</span>
            </div>
          )}
        </>
      )}

      {/* Warm golden cinema projector lamp iris bloom when the beam hits the screen */}
      {crtLineOn && <i className="vcr-crt-beam" aria-hidden="true" />}

      {/* Subtle warm projected-light sheen & soft cinema screen vignette */}
      <div className="vcr-crt-glass" aria-hidden="true" />

      {/* Minimal tap-to-toggle cinema HUD shown only in landscape fullscreen */}
      {isLandscapeFs && (
        <div
          className={`vcr-fs-hud${fsHudVisible ? ' is-visible' : ''}`}
          onClick={handleFsSurfaceTap}
        >
          <div className="vcr-fs-hud-bar" onClick={(e) => e.stopPropagation()}>
            <span className="vcr-fs-title">{card.short.clean_title}</span>
            <div className="vcr-fs-actions">
              <button
                type="button"
                className="vcr-fs-btn"
                disabled={!keysEnabled || isNoSignal}
                aria-label={muted ? 'Activer le son' : 'Couper le son'}
                aria-pressed={!muted && !isNoSignal}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSound();
                  setFsHudVisible(true);
                  scheduleFsHudHide();
                }}
              >
                {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
                <span>SON</span>
              </button>
              <button
                type="button"
                className="vcr-fs-btn vcr-fs-btn-eject"
                disabled={!keysEnabled}
                onClick={(e) => {
                  e.stopPropagation();
                  void handleEjectClick();
                }}
              >
                <span>⏏ EJECT</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  const vcrKeysMarkup = (
    <div className="vcr-facade-keys" role="group" aria-label="Commandes du magnétoscope">
      <button
        type="button"
        className="vcr-key"
        data-tuto-target="cam-sound"
        disabled={!keysEnabled || isNoSignal}
        aria-label={muted ? 'Activer le son' : 'Couper le son'}
        aria-pressed={!muted && !isNoSignal}
        onClick={toggleSound}
      >
        {muted ? <VolumeX size={15} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
        <span>SON</span>
      </button>
      <button
        type="button"
        className="vcr-key"
        disabled={!keysEnabled}
        aria-pressed={infosOpen}
        aria-expanded={infosOpen}
        onClick={() => {
          sound.click(0.95);
          setInfosOpen((open) => !open);
        }}
      >
        <span>INFOS</span>
      </button>
      <button
        type="button"
        className="vcr-key vcr-key-eject"
        data-tuto-target="cam-eject"
        disabled={!keysEnabled}
        onClick={() => {
          void handleEjectClick();
        }}
      >
        <span>⏏ EJECT</span>
      </button>
    </div>
  );

  const infosDrawerMarkup = infosOpen ? (
    <div className="vcr-infos-drawer" aria-live="polite">
      {castList.length > 0 && (
        <div className="vcr-infos-row">
          <span>AVEC</span>
          <span>{castList.join(' · ')}</span>
        </div>
      )}
      {directorsFull && (
        <div className="vcr-infos-row">
          <span>RÉAL.</span>
          <span>{directorsFull}</span>
        </div>
      )}
      <div className="vcr-infos-row">
        <span>PAYS · VO</span>
        <span>{[countryName, langName].filter(Boolean).join(' · ')}</span>
      </div>
      <div className="vcr-infos-row">
        <span>GENRE · VISA</span>
        <span>
          {genres.map((g) => g.name).join(', ')}
          {visaText ? ` · ${visaText}` : ''}
        </span>
      </div>
      {sortieSummary && (
        <div className="vcr-infos-row">
          <span>SORTIE</span>
          <span>{sortieSummary}</span>
        </div>
      )}
      {perfLabel && perfValue && (
        <div className="vcr-infos-row">
          <span>{perfLabel}</span>
          <span>{perfValue}</span>
        </div>
      )}
    </div>
  ) : null;

  // --- 3D-INTEGRATED MODE (projected directly over StudioScene's 3D CRT TV + VCR deck) ---
  if (is3DMode) {
    const screenStyle: React.CSSProperties = rects
      ? {
          left: `${rects.screen.left}px`,
          top: `${rects.screen.top}px`,
          width: `${rects.screen.width}px`,
          height: `${rects.screen.height}px`,
        }
      : {
          // Hidden offscreen fallback while first frame projects so YT iframe still initializes at t=0
          left: '29px',
          top: '22px',
          width: '300px',
          height: '225px',
          opacity: 0,
          pointerEvents: 'none',
        };

    const keysStyle: React.CSSProperties | undefined = rects
      ? {
          left: `${rects.keys.left}px`,
          top: `${rects.keys.top}px`,
          width: `${rects.keys.width}px`,
          height: `${Math.max(44, rects.keys.height)}px`,
        }
      : undefined;

    return (
      <div
        ref={rootRef}
        className={`vcr-3d-overlay${isLandscapeFs ? ' is-landscape-fs' : ''}`}
        aria-label={`Lecture bande-annonce · ${card.short.clean_title}`}
      >
        {/* 16:9 cinema screen overlay — stays mounted from t=0 so YT iframe never reloads on rotation */}
        <div
          className={`vcr-3d-screen${screenOn || crtLineOn ? ' is-lit' : ''}${
            isLandscapeFs ? ' is-landscape-fs' : ''
          }`}
          style={isLandscapeFs ? undefined : screenStyle}
        >
          {screenInner}
        </div>

        {/* Tactile SON / INFOS / EJECT keys pinned onto the 3D VCR facade below the screen */}
        {keysStyle && (
          <div
            className={`vcr-3d-keys-slot${keysEnabled ? ' is-ready' : ''}`}
            style={keysStyle}
          >
            {vcrKeysMarkup}
          </div>
        )}

        {/* INFOS film drawer strictly BELOW the 3D scene via portal into .vcr-drawer-host */}
        {!isLandscapeFs &&
          infosDrawerMarkup &&
          (drawerHost ? createPortal(infosDrawerMarkup, drawerHost) : infosDrawerMarkup)}
      </div>
    );
  }

  // --- STANDALONE 2D FALLBACK MODE (/tape/:id/play direct route) ---
  return (
    <div
      className={`cam-player vcr-standalone${isLandscapeFs ? ' is-landscape-fs' : ''}`}
      aria-label={`Lecture bande-annonce · ${card.short.clean_title}`}
    >
      <div className="vcr-standalone-rig">
        <div className="vcr-standalone-tv">
          <div className="vcr-cinema-valance" aria-hidden="true" />
          <div className="vcr-cinema-stage-row">
            <i className="vcr-cinema-curtain is-left" aria-hidden="true" />
            <div className="vcr-standalone-screen">{screenInner}</div>
            <i className="vcr-cinema-curtain is-right" aria-hidden="true" />
          </div>
          <div className="vcr-standalone-tv-bot" aria-hidden="true">
            <span className="vcr-cinema-plaque" />
          </div>
        </div>
        <div className={`vcr-standalone-projector${screenOn ? ' is-on' : ''}`} aria-hidden="true">
          <span className="vcr-proj-beam" />
          <span className="vcr-proj-reel is-left" />
          <span className="vcr-proj-reel is-right" />
          <span className="vcr-proj-body" />
        </div>
        <div className="vcr-standalone-deck">
          <div className="vcr-deck-top">
            <i className="vcr-deck-led" aria-hidden="true" />
            <div className="vcr-deck-slot" aria-hidden="true" />
            <div className="vcr-deck-lcd">{isNoSignal ? '--:--' : standaloneClock}</div>
          </div>
          {vcrKeysMarkup}
        </div>
      </div>
      {infosDrawerMarkup}
    </div>
  );
}
