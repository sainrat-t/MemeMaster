/** Lecteur YouTube : API du navigateur sur le web, relais HTTPS du serveur dans l'app native. */
import { isNativeCapacitor, resolveApiUrl } from '../native/runtime';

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

export interface YTPlayerInstance {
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

export function disableCaptions(target: YTPlayerInstance | null | undefined) {
  if (!target) return;
  try {
    target.unloadModule?.('captions');
    target.unloadModule?.('cc');
  } catch {
    // ignore if captions module is not loaded
  }
}

export interface RelayPlayerCallbacks {
  onReady: (player: YTPlayerInstance) => void;
  onStateChange: (player: YTPlayerInstance, state: number) => void;
  onError: () => void;
}

/**
 * Native Capacitor iOS/Android YouTube relay adapter:
 * Embeds `https://<backend>/embed/trailer/{videoId}` so YouTube sees a valid HTTPS origin
 * (preventing Error 150/153 on `capacitor://localhost`) while preserving inline 3D screen projection.
 */
export function mountHttpsRelayTrailerPlayer(
  host: HTMLElement,
  videoId: string,
  callbacks: RelayPlayerCallbacks,
): YTPlayerInstance {
  const iframe = document.createElement('iframe');
  iframe.src = resolveApiUrl(`/embed/trailer/${encodeURIComponent(videoId)}`);
  iframe.title = 'FilmIsland trailer relay';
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

const API_YOUTUBE = 'https://www.youtube.com/iframe_api';

/** Monte un lecteur muet et sans commandes dans `hote`. Renvoie de quoi le fermer. */
export function creerLecteur(hote: HTMLElement, videoId: string, rappels: RelayPlayerCallbacks): () => void {
  if (isNativeCapacitor() || window.location.protocol === 'capacitor:') {
    const relais = mountHttpsRelayTrailerPlayer(hote, videoId, rappels);
    return () => relais.destroy();
  }
  let ferme = false;
  let lecteur: YTPlayerInstance | null = null;
  const monter = () => {
    if (ferme || !window.YT?.Player) return;
    const div = document.createElement('div');
    hote.replaceChildren(div);
    lecteur = new window.YT.Player(div, {
      videoId,
      playerVars: {
        autoplay: 0, mute: 1, controls: 0, playsinline: 1, rel: 0, modestbranding: 1, disablekb: 1, fs: 0,
        iv_load_policy: 3, cc_load_policy: 0, origin: window.location.origin,
      },
      events: {
        onReady: (e) => !ferme && rappels.onReady(e.target),
        onApiChange: (e) => disableCaptions(e.target),
        onStateChange: (e) => !ferme && rappels.onStateChange(e.target, e.data ?? -1),
        onError: () => !ferme && rappels.onError(),
      },
    });
  };
  if (window.YT?.Player) monter();
  else {
    const avant = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      avant?.();
      monter();
    };
    if (!document.querySelector(`script[src="${API_YOUTUBE}"]`)) {
      const s = document.createElement('script');
      s.src = API_YOUTUBE;
      s.async = true;
      document.head.appendChild(s);
    }
  }
  return () => {
    ferme = true;
    try {
      lecteur?.destroy();
    } catch {
      // lecteur déjà détaché
    }
    hote.replaceChildren();
  };
}
