import { useCallback, useEffect, useState } from 'react';
import { PushNotifications } from '@capacitor/push-notifications';
import { isNativeCapacitor } from '../native/runtime';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaInstallState {
  /** True when running as an installed Home Screen / standalone PWA. */
  isStandalone: boolean;
  /** True on iPhone / iPad / iPod (including iPadOS desktop UA). */
  isIos: boolean;
  /** True when running inside Safari on iOS (not Chrome/Firefox iOS, not already standalone). */
  isIosSafari: boolean;
  /** True when the browser fired `beforeinstallprompt` (Chromium/Android/Desktop). */
  canPromptInstall: boolean;
  /** Triggers the native install prompt when `canPromptInstall` is true. */
  triggerInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  /** True when Notification & PushManager APIs are usable in the current context. */
  pushSupported: boolean;
  /**
   * True on iOS when Web Push cannot work until the user adds the app to the Home Screen.
   * Use this in onboarding Step 4 to display the PWA install guide instead of a useless OS prompt.
   */
  pushRequiresInstall: boolean;
  /** Current Notification permission state (or 'unsupported'). */
  notificationPermission: NotificationPermission | 'unsupported';
  /** Requests browser notification permission and returns the resulting state. */
  requestNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
}

function detectStandalone(): boolean {
  if (isNativeCapacitor()) return true;
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(nav.standalone) ||
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches
  );
}

function detectIos(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const platform = window.navigator.platform || '';
  const maxTouch = window.navigator.maxTouchPoints || 0;
  return /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && maxTouch > 1);
}

function detectIosSafari(isIos: boolean, isStandalone: boolean): boolean {
  if (!isIos || isStandalone || typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isOtherIosBrowser = /CriOS|FxiOS|OPiOS|EdgiOS/i.test(ua);
  return /Safari/i.test(ua) && !isOtherIosBrowser;
}

function getPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return window.Notification.permission;
}

let deferredPromptSingleton: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPromptSingleton = e as BeforeInstallPromptEvent;
    promptListeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferredPromptSingleton = null;
    promptListeners.forEach((fn) => fn());
  });
}

/**
 * Registers the MemeMasters Service Worker cleanly once per page load.
 * Called from main.tsx — UI components should only consume `usePwaInstall()`.
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Ignore SW registration failure on insecure dev origins
    });
  });
}

/**
 * Unified PWA & Web Push readiness hook (owned by Antigravity / Lead Tech).
 * UI screens (onboarding Step 4, install prompt banner, settings) should consume
 * this hook rather than duplicating OS/browser detection.
 */
export function usePwaInstall(): PwaInstallState {
  const [isStandalone, setIsStandalone] = useState<boolean>(detectStandalone);
  const [canPromptInstall, setCanPromptInstall] = useState<boolean>(Boolean(deferredPromptSingleton));
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(getPermission);

  const isIos = detectIos();
  const isIosSafari = detectIosSafari(isIos, isStandalone);

  useEffect(() => {
    const syncPrompt = () => {
      setCanPromptInstall(Boolean(deferredPromptSingleton));
      setIsStandalone(detectStandalone());
    };
    promptListeners.add(syncPrompt);

    const mq = window.matchMedia?.('(display-mode: standalone)');
    const onDisplayChange = () => setIsStandalone(detectStandalone());
    mq?.addEventListener?.('change', onDisplayChange);

    return () => {
      promptListeners.delete(syncPrompt);
      mq?.removeEventListener?.('change', onDisplayChange);
    };
  }, []);

  // On native iOS / Android, hydrate current OS push permission status
  useEffect(() => {
    if (!isNativeCapacitor()) return;
    let cancelled = false;
    void PushNotifications.checkPermissions()
      .then((perm) => {
        if (cancelled) return;
        const mapped: NotificationPermission =
          perm.receive === 'granted'
            ? 'granted'
            : perm.receive === 'denied'
              ? 'denied'
              : 'default';
        setNotificationPermission(mapped);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPromptSingleton) return 'unavailable';
    const promptEvt = deferredPromptSingleton;
    deferredPromptSingleton = null;
    setCanPromptInstall(false);
    try {
      await promptEvt.prompt();
      const { outcome } = await promptEvt.userChoice;
      return outcome;
    } catch {
      return 'unavailable';
    }
  }, []);

  const native = isNativeCapacitor();
  const hasWebPushApis =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window;

  const pushRequiresInstall = !native && isIos && !isStandalone;
  const pushSupported = native || (hasWebPushApis && !pushRequiresInstall);

  const requestNotificationPermission = useCallback(async (): Promise<NotificationPermission | 'unsupported'> => {
    if (native) {
      try {
        const perm = await PushNotifications.requestPermissions();
        const mapped: NotificationPermission =
          perm.receive === 'granted'
            ? 'granted'
            : perm.receive === 'denied'
              ? 'denied'
              : 'default';
        setNotificationPermission(mapped);
        if (mapped === 'granted') {
          await PushNotifications.register().catch(() => {});
        }
        return mapped;
      } catch {
        return 'unsupported';
      }
    }
    if (typeof window === 'undefined' || !('Notification' in window) || pushRequiresInstall) {
      return 'unsupported';
    }
    try {
      const result = await window.Notification.requestPermission();
      setNotificationPermission(result);
      return result;
    } catch {
      return getPermission();
    }
  }, [native, pushRequiresInstall]);

  return {
    isStandalone,
    isIos,
    isIosSafari,
    canPromptInstall,
    triggerInstall,
    pushSupported,
    pushRequiresInstall,
    notificationPermission,
    requestNotificationPermission,
  };
}
