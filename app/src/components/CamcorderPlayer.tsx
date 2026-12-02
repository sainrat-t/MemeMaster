import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  ARCHETYPE_META,
  formatCount,
  formatDuration,
  formatErasedDate,
  normalizeRarity,
  normalizeTheme,
  RARITY_LABELS,
  resolveMmDvNumber,
} from '../api/cardMapper';
import type { UserCard } from '../api/types';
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
 * Strictly flat 2D front-facing 9:16 Camcorder Player (never 3D-transformed).
 * Enforces SPEC_V1 §5.6 & POC TapePlayer behavior:
 *  - Sound ON by default when video reveals; automatically falls back to muted only if browser blocks unmuted autoplay
 *  - Subtitles / closed captions disabled (cc_load_policy: 0 + unloadModule('captions'/'cc'))
 *  - hqdefault.jpg thumbnail behind iframe (never black screen)
 *  - Tracking overlay covers YouTube's startup banner
 *  - Manual loop on ENDED (no playlist= param)
 *  - pointer-events: none on iframe via CSS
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
  const theme = normalizeTheme(card.short.theme);
  const themeInfo = ARCHETYPE_META[theme] || ARCHETYPE_META.humor;
  const isLost = Boolean(card.is_lost_media || card.short.status === 'lost_media');
  const isSuspended = !isLost && card.short.status === 'suspended';
  const isNoSignal = isLost || isSuspended;
  const erasedDate = isLost ? formatErasedDate(card.short.erased_at) : '';
  const mmDvLabel = `MM-DV #${resolveMmDvNumber(card.short.mm_dv_number, card.video_id)}`;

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

    // Lost Media & Suspended tapes NEVER load the YouTube IFrame API or any thumbnail (§19.3 / brief §2.4)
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

          // Fallback to muted ONLY if browser autoplay policy blocks unmuted playback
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
          mute: 1, // Stay silent during TRACKING buffer; unmute in exact sync on reveal
          controls: 0,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          cc_load_policy: 0, // Subtitles OFF by default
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
    <div className="cam-player" aria-label="Camcorder tape playback">
      <div className="cam-frame">
        <div className="cam-screen">
          {isNoSignal ? (
            <div className="cam-no-signal" role="status" aria-live="polite">
              <span className="cam-no-signal-play">▶ PLAY&nbsp;&nbsp;0:00</span>
              <div className="cam-no-signal-center">
                <span className="cam-no-signal-title">NO SIGNAL</span>
                {isLost && <span className="cam-no-signal-erased">ERASED</span>}
                {isLost && erasedDate && <span className="cam-no-signal-date">{erasedDate}</span>}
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
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'rgba(10,12,16,0.72)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 16,
                    textAlign: 'center',
                    gap: 6,
                    zIndex: 5,
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: 11, letterSpacing: '0.12em' }}>
                    SHORT · 9:16 PREVIEW
                  </span>
                  <span className="dim-text">Playback unavailable offline or for placeholder ID.</span>
                </div>
              )}

              <div className="cam-osd">
                <button
                  type="button"
                  className="cam-sound-btn"
                  data-tuto-target="cam-sound"
                  onClick={toggleSound}
                  aria-label={muted ? 'Unmute Short' : 'Mute Short'}
                  aria-pressed={!muted}
                >
                  {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                </button>
              </div>
            </>
          )}

          {displayOpen && (
            <div className="cam-display-panel" aria-live="polite">
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #2b4a26', paddingBottom: 4 }}>
                <span>DISPLAY</span>
                <span>{rarityInfo.name.toUpperCase()}</span>
              </div>
              {isLost ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>STATUS</span>
                    <span>ERASED</span>
                  </div>
                  {erasedDate && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>DATE</span>
                      <span>{erasedDate}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>COPIES LEFT</span>
                    <span>
                      {card.short.copies_left !== null && card.short.copies_left !== undefined
                        ? card.short.copies_left
                        : '—'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>ARCHETYPE</span>
                    <span>{themeInfo.short}</span>
                  </div>
                  {card.owner_rank && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>PULL RANK</span>
                      <span>#{card.owner_rank}</span>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>VIEWS</span>
                    <span>{formatCount(card.short.view_count)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>LIKES</span>
                    <span>{formatCount(card.short.like_count)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>LENGTH</span>
                    <span>{formatDuration(card.short.duration_sec)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>CREATOR</span>
                    <span>{card.short.channel_title}</span>
                  </div>
                  {card.owner_rank && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>PULL RANK</span>
                      <span>#{card.owner_rank}</span>
                    </div>
                  )}
                  <a
                    href={`https://www.youtube.com/shorts/${card.video_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      marginTop: 'auto',
                      padding: '8px 10px',
                      borderRadius: 6,
                      border: '1px solid var(--lcd-green)',
                      textAlign: 'center',
                      fontSize: 18,
                    }}
                  >
                    WATCH ON YOUTUBE &rsaquo;
                  </a>
                </>
              )}
            </div>
          )}
        </div>

        <div className={`cam-strip${isLost ? ' erased' : ''}`}>
          <span className={isLost ? 'cam-strip-mmdv' : 'cam-strip-title'}>
            {isLost ? mmDvLabel : card.short.clean_title}
          </span>
          <span className="cam-strip-grade">
            {rarityInfo.code} · {themeInfo.short}
          </span>
        </div>
      </div>

      <div className="cam-controls">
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
    </div>
  );
}
