import { useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { PushNotifications } from '@capacitor/push-notifications';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { useApp } from '../context/AppContext';
import { momentDuJour } from '../domain/semaine';
import { sound } from '../poc/sound.js';
import { applyMomentDuJour } from '../styles/theme';
import { getNativePlatform, isNativeCapacitor } from './runtime';

/**
 * Extracts an in-app React Router path (`/cinema/rejoindre/...`, `/@pseudo`, `/t/...`, `/?ref=...`)
 * from an incoming iOS Universal Link, Android App Link, or `filmarena://` custom scheme URL.
 */
export function resolveDeepLinkPath(rawUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'filmarena:') {
      // e.g. filmarena://cinema/rejoindre/ABC or filmarena://open?path=/tape-report
      const explicitPath = parsed.searchParams.get('path');
      if (explicitPath && explicitPath.startsWith('/')) {
        return explicitPath;
      }
      const hostPart = parsed.host ? `/${parsed.host}` : '';
      const combined = `${hostPart}${parsed.pathname || ''}`.replace(/\/{2,}/g, '/');
      return `${combined || '/'}${parsed.search || ''}${parsed.hash || ''}`;
    }
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      const path = `${parsed.pathname || '/'}${parsed.search || ''}${parsed.hash || ''}`;
      if (path.startsWith('/api/') || path.startsWith('/embed/') || path.startsWith('/tmdb-img/')) {
        return null;
      }
      return path;
    }
    return null;
  } catch {
    return null;
  }
}

const DARK_STATUS_BAR_PREFIXES = ['/booster', '/tape-report', '/tutorial'];

/**
 * Native Capacitor OS lifecycle bridge (no-op on Web/PWA):
 * - Hides native SplashScreen once auth hydration completes
 * - Syncs StatusBar style with dark cinema scenes vs warm parchment Village screens
 * - Suspends/resumes WebAudio on `appStateChange` (lock screen / phone calls / background)
 * - Handles Android hardware Back button (closes open `<dialog>` / `<Feuille>` first, else navigates back, else minimizes)
 * - Routes incoming Universal Links, App Links & `filmarena://` URLs into React Router
 */
export function MobileBridge(): null {
  const { loadingAuth, user, prefs, refreshTapeReport } = useApp();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const pathnameRef = useRef(pathname);
  const splashHiddenRef = useRef(false);
  const handledLaunchUrlRef = useRef(false);
  const pendingPushTokenRef = useRef<string | null>(null);
  const syncedUserTokenRef = useRef<string | null>(null);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  // 1. Hide native SplashScreen once initial auth state is ready
  useEffect(() => {
    if (!isNativeCapacitor() || loadingAuth || splashHiddenRef.current) return;
    splashHiddenRef.current = true;
    void SplashScreen.hide({ fadeOutDuration: 220 }).catch(() => {});
  }, [loadingAuth]);

  // 2. Sync iOS / Android StatusBar foreground style with active screen background
  useEffect(() => {
    if (!isNativeCapacitor()) return;
    const isPlayRoute = /^\/tape\/[^/]+\/play$/.test(pathname);
    const isDarkScene =
      isPlayRoute || DARK_STATUS_BAR_PREFIXES.some((prefix) => pathname.startsWith(prefix));
    // Style.Dark renders light/white status bar icons (for dark backgrounds);
    // Style.Light renders dark status bar icons (for light parchment Village screens).
    void StatusBar.setStyle({ style: isDarkScene ? Style.Dark : Style.Light }).catch(() => {});
  }, [pathname]);

  // 3. OS Foreground / Background (`appStateChange`), Android Back button & Deep Links (`appUrlOpen`)
  useEffect(() => {
    if (!isNativeCapacitor()) return;

    const cleanups: Array<() => void> = [];
    let unmounted = false;

    void CapApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        sound.suspendForBackground();
      } else {
        sound.resumeFromBackground();
        applyMomentDuJour(momentDuJour());
        if (user) {
          void refreshTapeReport();
        }
      }
    }).then((handle) => {
      if (unmounted) {
        void handle.remove();
      } else {
        cleanups.push(() => void handle.remove());
      }
    });

    void CapApp.addListener('backButton', ({ canGoBack }) => {
      // Close open Telephone sheet first
      if (document.querySelector('[role="dialog"][aria-label="Téléphone"]')) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        return;
      }

      // Close top-most open native <dialog> (<Feuille> bottom sheet or modal) first
      const openDialogs = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]'));
      if (openDialogs.length > 0) {
        const topDialog = openDialogs[openDialogs.length - 1];
        const cancelEv = new Event('cancel', { cancelable: true });
        const notCancelled = topDialog.dispatchEvent(cancelEv);
        if (notCancelled) {
          topDialog.close();
        }
        return;
      }

      const currentPath = pathnameRef.current;
      const isRootScreen =
        currentPath === '/' || currentPath === '/welcome' || currentPath === '/tutorial';
      if (!isRootScreen) {
        if (canGoBack) {
          navigate(-1);
        } else {
          navigate('/', { replace: true });
        }
        return;
      }

      void CapApp.minimizeApp().catch(() => {});
    }).then((handle) => {
      if (unmounted) {
        void handle.remove();
      } else {
        cleanups.push(() => void handle.remove());
      }
    });

    void CapApp.addListener('appUrlOpen', ({ url }) => {
      const target = resolveDeepLinkPath(url);
      if (target) {
        navigate(target);
      }
    }).then((handle) => {
      if (unmounted) {
        void handle.remove();
      } else {
        cleanups.push(() => void handle.remove());
      }
    });

    if (!handledLaunchUrlRef.current) {
      handledLaunchUrlRef.current = true;
      void CapApp.getLaunchUrl()
        .then((launch) => {
          if (unmounted || !launch?.url) return;
          const target = resolveDeepLinkPath(launch.url);
          if (target) {
            navigate(target, { replace: true });
          }
        })
        .catch(() => {});
    }

    return () => {
      unmounted = true;
      for (const fn of cleanups) fn();
    };
  }, [navigate, refreshTapeReport, user]);

  // 4. Native Push Notifications (APNs / FCM token sync & tap routing)
  useEffect(() => {
    if (!isNativeCapacitor()) return;
    const platform = getNativePlatform();
    if (platform !== 'ios' && platform !== 'android') return;

    const cleanups: Array<() => void> = [];
    let unmounted = false;

    const flushTokenToBackend = (tok: string) => {
      pendingPushTokenRef.current = tok;
      if (!user) return;
      const syncKey = `${user.id}:${tok}`;
      if (syncedUserTokenRef.current === syncKey) return;
      syncedUserTokenRef.current = syncKey;
      void api.registerDevicePushToken({ platform, token: tok }).catch(() => {
        syncedUserTokenRef.current = null;
      });
    };

    void PushNotifications.addListener('registration', (token) => {
      if (!unmounted && token?.value) {
        flushTokenToBackend(token.value);
      }
    }).then((h) => {
      if (unmounted) void h.remove();
      else cleanups.push(() => void h.remove());
    });

    void PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      if (unmounted) return;
      const rawTarget = String(
        (action.notification?.data as Record<string, unknown> | undefined)?.url || '',
      ).trim();
      if (!rawTarget) return;
      if (rawTarget.startsWith('/')) {
        navigate(rawTarget);
      } else {
        const resolved = resolveDeepLinkPath(rawTarget);
        if (resolved) navigate(resolved);
      }
    }).then((h) => {
      if (unmounted) void h.remove();
      else cleanups.push(() => void h.remove());
    });

    if (pendingPushTokenRef.current && user) {
      flushTokenToBackend(pendingPushTokenRef.current);
    }

    if (prefs.notifications_enabled !== false) {
      void PushNotifications.checkPermissions()
        .then((perm) => {
          if (!unmounted && perm.receive === 'granted') {
            void PushNotifications.register().catch(() => {});
          }
        })
        .catch(() => {});
    }

    return () => {
      unmounted = true;
      for (const fn of cleanups) fn();
    };
  }, [navigate, prefs.notifications_enabled, user]);

  return null;
}
