import { useEffect, useState } from 'react';
import { registerPlugin } from '@capacitor/core';
import { StatusBar } from '@capacitor/status-bar';
import { isNativeCapacitor } from './runtime';

interface TrailerOrientationPlugin {
  allowLandscape(): Promise<void>;
  lockPortrait(): Promise<void>;
}

const TrailerOrientation = registerPlugin<TrailerOrientationPlugin>('TrailerOrientation');

const LANDSCAPE_FS_HTML_CLASS = 'trailer-landscape-fs';

/**
 * True when the viewport represents a phone/handheld tilted horizontally.
 * - Native Capacitor (iOS / Android): any landscape viewport (`width > height`).
 * - Web / PWA: landscape viewport with coarse pointer or compact phone height (<= 500px),
 *   so desktop monitors keep the 3D village magnétoscope theater intact.
 */
export function isPhoneLandscapeViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w <= h) return false;
  if (isNativeCapacitor()) return true;
  const shortSide = Math.min(w, h);
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  return (coarse && shortSide <= 600) || shortSide <= 500;
}

/** Allows landscape rotation during trailer projection (native iOS/Android + web fallback). */
export async function allowTrailerLandscape(): Promise<void> {
  if (isNativeCapacitor()) {
    try {
      await TrailerOrientation.allowLandscape();
    } catch {
      // Ignore if running on an older native binary without the local plugin
    }
    return;
  }
  try {
    const orient = window.screen?.orientation as
      | (ScreenOrientation & { unlock?: () => void })
      | undefined;
    orient?.unlock?.();
  } catch {
    // Ignore unsupported or restricted Screen Orientation API
  }
}

/** Restores portrait lock when trailer projection stops or unmounts. */
export async function lockTrailerPortrait(): Promise<void> {
  if (isNativeCapacitor()) {
    try {
      await TrailerOrientation.lockPortrait();
    } catch {
      // Ignore if running on an older native binary without the local plugin
    }
    return;
  }
  try {
    const orient = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
      | undefined;
    await orient?.lock?.('portrait');
  } catch {
    // Browsers restrict orientation.lock outside document fullscreen; ignore safely
  }
}

/** Toggles edge-to-edge black viewport chrome and hides/shows native OS status bar. */
export function setTrailerFullscreenChrome(active: boolean): void {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle(LANDSCAPE_FS_HTML_CLASS, active);
  }
  if (isNativeCapacitor()) {
    if (active) {
      void StatusBar.hide().catch(() => {});
    } else {
      void StatusBar.show().catch(() => {});
    }
  }
}

/**
 * Manages landscape fullscreen during trailer projection:
 * - Unlocks landscape orientation while `allowRotation` is true, and locks portrait back on cleanup.
 * - Reports `true` whenever `canFullscreen` is true and the phone is held horizontally.
 * - Hides native StatusBar and applies `html.trailer-landscape-fs` while in landscape fullscreen.
 */
export function useTrailerLandscapeFullscreen(
  allowRotation: boolean,
  canFullscreen: boolean,
): boolean {
  const [phoneLandscape, setPhoneLandscape] = useState<boolean>(() =>
    allowRotation ? isPhoneLandscapeViewport() : false,
  );

  // Unlock landscape while trailer projection is active; always re-lock portrait on stop/unmount.
  useEffect(() => {
    if (!allowRotation) {
      void lockTrailerPortrait();
      return;
    }
    void allowTrailerLandscape();
    return () => {
      void lockTrailerPortrait();
    };
  }, [allowRotation]);

  // Listen to all viewport / orientation change signals across iOS WKWebView, Android WebView & Web.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let delayedTimer: number | undefined;

    const sync = () => {
      setPhoneLandscape(isPhoneLandscapeViewport());
    };

    const syncWithDelay = () => {
      sync();
      window.clearTimeout(delayedTimer);
      delayedTimer = window.setTimeout(sync, 120);
    };

    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', syncWithDelay);

    const screenOrient = window.screen?.orientation;
    screenOrient?.addEventListener?.('change', syncWithDelay);

    const mql = window.matchMedia?.('(orientation: landscape)');
    mql?.addEventListener?.('change', syncWithDelay);

    return () => {
      window.clearTimeout(delayedTimer);
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', syncWithDelay);
      screenOrient?.removeEventListener?.('change', syncWithDelay);
      mql?.removeEventListener?.('change', syncWithDelay);
    };
  }, []);

  const isLandscapeFs = allowRotation && canFullscreen && phoneLandscape;

  useEffect(() => {
    setTrailerFullscreenChrome(isLandscapeFs);
    return () => {
      setTrailerFullscreenChrome(false);
    };
  }, [isLandscapeFs]);

  return isLandscapeFs;
}
