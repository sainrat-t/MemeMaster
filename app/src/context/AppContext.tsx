import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api/api';
import { getStoredTokens } from '../api/client';
import { FALLBACK_CONFIG } from '../api/mockFallback';
import type {
  BoosterStatus,
  NotificationItem,
  PublicGameConfig,
  TapeReportPending,
  UserPreferences,
  UserProfile,
} from '../api/types';
import { sound } from '../poc/sound.js';
import { clearTutorialStage } from '../components/ui/onboarding/tutorialStage';
import { markVideothequeDirty, resetPlayerDataStores } from '../state/playerDataStore';

interface AppContextValue {
  user: UserProfile | null;
  loadingAuth: boolean;
  config: PublicGameConfig;
  boosterStatus: BoosterStatus | null;
  boosterStatusAt: number;
  unreadCount: number;
  unreadGifts: NotificationItem[];
  dismissGiftNotification: (notificationId: string) => Promise<void>;
  pendingTapeReport: TapeReportPending | null;
  activeTapeReport: TapeReportPending | null;
  prefs: UserPreferences;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  refreshAll: () => Promise<void>;
  refreshTapeReport: () => Promise<TapeReportPending | null>;
  consumePendingTapeReport: (report?: TapeReportPending | null) => void;
  markTapeReportSeen: (upTo?: string | null) => Promise<void>;
  clearActiveTapeReport: () => void;
  startGuestSession: (referralCode?: string) => Promise<UserProfile>;
  setUserDirect: (u: UserProfile | null) => void;
  adjustShardsOptimistic: (delta: number) => void;
  setShardsBalanceDirect: (balance: number) => void;
  updatePrefs: (patch: Partial<UserPreferences>) => Promise<void>;
  logout: () => Promise<void>;
}

const DEFAULT_PREFS: UserPreferences = {
  fast_mode: false,
  reduced_motion: false,
  sound_enabled: true,
  notifications_enabled: true,
};

function detectBrowserTimezone(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && typeof tz === 'string' ? tz : null;
  } catch {
    return null;
  }
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [config, setConfig] = useState<PublicGameConfig>(FALLBACK_CONFIG);
  const [boosterStatus, setBoosterStatusRaw] = useState<BoosterStatus | null>(null);
  const [boosterStatusAt, setBoosterStatusAt] = useState<number>(() => Date.now());
  const setBoosterStatus = useCallback((status: BoosterStatus | null) => {
    setBoosterStatusRaw(status);
    setBoosterStatusAt(Date.now());
  }, []);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadGifts, setUnreadGifts] = useState<NotificationItem[]>([]);
  const [pendingTapeReport, setPendingTapeReport] = useState<TapeReportPending | null>(null);
  const [activeTapeReport, setActiveTapeReport] = useState<TapeReportPending | null>(null);
  const tzSyncedRef = useRef<string | null>(null);
  const lastVisibilitySyncRef = useRef<number>(Date.now());

  const applyNotifications = useCallback((notifs: NotificationItem[]) => {
    const unread = notifs.filter((n) => !n.is_read);
    setUnreadCount(unread.length);
    setUnreadGifts(
      unread
        .filter((n) => n.kind === 'admin_gift')
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    );
  }, []);

  const dismissGiftNotification = useCallback(async (notificationId: string) => {
    setUnreadGifts((prev) => prev.filter((g) => g.id !== notificationId));
    setUnreadCount((prev) => Math.max(0, prev - 1));
    await api.markNotificationRead(notificationId).catch(() => {});
  }, []);
  const [prefs, setPrefs] = useState<UserPreferences>(() => {
    try {
      return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem('mm_prefs') || '{}') };
    } catch {
      return DEFAULT_PREFS;
    }
  });
  const prefsRef = useRef<UserPreferences>(prefs);
  const prefsRevRef = useRef(0);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  useEffect(() => {
    sound.setEnabled(prefs.sound_enabled);
    document.documentElement.classList.toggle('reduced-motion', prefs.reduced_motion);
  }, [prefs]);

  const syncUserTimezone = useCallback((me: UserProfile) => {
    const browserTz = detectBrowserTimezone();
    if (!browserTz) return;
    const syncKey = `${me.id}:${browserTz}`;
    if (tzSyncedRef.current === syncKey) return;
    if (me.timezone === browserTz || me.preferences?.timezone === browserTz) {
      tzSyncedRef.current = syncKey;
      return;
    }
    tzSyncedRef.current = syncKey;
    api.updatePreferences({ timezone: browserTz }).catch(() => {});
  }, []);

  const refreshTapeReport = useCallback(async (): Promise<TapeReportPending | null> => {
    try {
      const report = await api.getPendingTapeReport();
      const hasContent = Boolean(
        report.has_pending && (report.items.length > 0 || report.pending_week_key),
      );
      setPendingTapeReport(hasContent ? report : null);
      return report;
    } catch {
      return null;
    }
  }, []);

  const consumePendingTapeReport = useCallback((report?: TapeReportPending | null) => {
    setPendingTapeReport((prev) => {
      const chosen = report ?? prev;
      if (chosen && chosen.items.length > 0) {
        setActiveTapeReport(chosen);
      }
      return null;
    });
  }, []);

  const markTapeReportSeen = useCallback(async (upTo?: string | null) => {
    setPendingTapeReport(null);
    await api.markTapeReportSeen(upTo).catch(() => {});
  }, []);

  const clearActiveTapeReport = useCallback(() => {
    setActiveTapeReport(null);
  }, []);

  const refreshAll = useCallback(async () => {
    markVideothequeDirty();
    try {
      const [cfg, me] = await Promise.all([api.getConfig(), api.getMe()]);
      setConfig(cfg);
      setUser(me);
      if (me.preferences) {
        setPrefs((p) => {
          const next = { ...p, ...me.preferences };
          prefsRef.current = next;
          return next;
        });
      }
      syncUserTimezone(me);
      const [status, notifs, report] = await Promise.all([
        api.getBoosterStatus(),
        api.getNotifications().catch(() => []),
        me.tutorial_completed ? api.getPendingTapeReport().catch(() => null) : Promise.resolve(null),
      ]);
      setBoosterStatus(status);
      applyNotifications(notifs);
      if (
        report &&
        report.has_pending &&
        (report.items.length > 0 || Boolean(report.pending_week_key))
      ) {
        setPendingTapeReport(report);
      } else {
        setPendingTapeReport(null);
      }
    } catch {
      setUser(null);
      setBoosterStatus(null);
      setUnreadCount(0);
      setUnreadGifts([]);
      setPendingTapeReport(null);
    }
  }, [applyNotifications, setBoosterStatus, syncUserTimezone]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const cfg = await api.getConfig();
        if (active) setConfig(cfg);
      } catch {
        // fallback config already loaded
      }

      const { access, refresh } = getStoredTokens();
      if (!access && !refresh) {
        // Also try cookie session
        try {
          const me = await api.getMe();
          if (active) {
            setUser(me);
            syncUserTimezone(me);
            const [status, notifs, report] = await Promise.all([
              api.getBoosterStatus(),
              api.getNotifications().catch(() => []),
              me.tutorial_completed ? api.getPendingTapeReport().catch(() => null) : Promise.resolve(null),
            ]);
            if (active) {
              setBoosterStatus(status);
              applyNotifications(notifs);
              setPendingTapeReport(
                report &&
                  report.has_pending &&
                  (report.items.length > 0 || Boolean(report.pending_week_key))
                  ? report
                  : null,
              );
            }
          }
        } catch {
          if (active) setUser(null);
        } finally {
          if (active) setLoadingAuth(false);
        }
        return;
      }

      try {
        await refreshAll();
      } finally {
        if (active) setLoadingAuth(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [applyNotifications, refreshAll, setBoosterStatus, syncUserTimezone]);

  // Rafraîchit les cadeaux & le stock de packs au retour sur l'onglet (playtest live)
  useEffect(() => {
    if (!user) return;
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastVisibilitySyncRef.current < 15000) return;
      lastVisibilitySyncRef.current = now;
      Promise.all([
        api.getBoosterStatus().catch(() => null),
        api.getNotifications().catch(() => null),
      ]).then(([status, notifs]) => {
        if (status) setBoosterStatus(status);
        if (notifs) applyNotifications(notifs);
      });
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [user, applyNotifications, setBoosterStatus]);

  const startGuestSession = useCallback(
    async (referralCode?: string) => {
      resetPlayerDataStores();
      const res = await api.startGuest(referralCode);
      setUser(res.user);
      syncUserTimezone(res.user);
      const status = await api.getBoosterStatus();
      setBoosterStatus(status);
      return res.user;
    },
    [syncUserTimezone],
  );

  const updatePrefs = useCallback(async (patch: Partial<UserPreferences>) => {
    const prev = prefsRef.current;
    const optimistic = { ...prev, ...patch };
    const rev = ++prefsRevRef.current;

    prefsRef.current = optimistic;
    setPrefs(optimistic);
    try {
      localStorage.setItem('mm_prefs', JSON.stringify(optimistic));
    } catch {}

    try {
      const next = await api.updatePreferences(patch);
      if (rev === prefsRevRef.current) {
        prefsRef.current = next;
        setPrefs(next);
        try {
          localStorage.setItem('mm_prefs', JSON.stringify(next));
        } catch {}
      }
    } catch (err) {
      if (rev === prefsRevRef.current) {
        const cur = prefsRef.current;
        const reverted: UserPreferences = { ...cur };
        for (const k of Object.keys(patch) as Array<keyof UserPreferences>) {
          if (reverted[k] === optimistic[k]) {
            (reverted as Record<keyof UserPreferences, unknown>)[k] = prev[k];
          }
        }
        prefsRef.current = reverted;
        setPrefs(reverted);
        try {
          localStorage.setItem('mm_prefs', JSON.stringify(reverted));
        } catch {}
      }
      throw err;
    }
  }, []);

  const adjustShardsOptimistic = useCallback((delta: number) => {
    if (!delta) return;
    setUser((prev) =>
      prev ? { ...prev, shards_balance: Math.max(0, prev.shards_balance + delta) } : prev,
    );
    setBoosterStatusRaw((prev) =>
      prev ? { ...prev, shards_balance: Math.max(0, prev.shards_balance + delta) } : prev,
    );
  }, []);

  const setShardsBalanceDirect = useCallback((balance: number) => {
    const safe = Math.max(0, balance);
    setUser((prev) => (prev ? { ...prev, shards_balance: safe } : prev));
    setBoosterStatusRaw((prev) => (prev ? { ...prev, shards_balance: safe } : prev));
  }, []);

  const logout = useCallback(async () => {
    resetPlayerDataStores();
    await api.logout();
    clearTutorialStage();
    setUser(null);
    setBoosterStatus(null);
    setUnreadCount(0);
    setUnreadGifts([]);
    setPendingTapeReport(null);
    setActiveTapeReport(null);
    tzSyncedRef.current = null;
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        loadingAuth,
        config,
        boosterStatus,
        boosterStatusAt,
        unreadCount,
        unreadGifts,
        dismissGiftNotification,
        pendingTapeReport,
        activeTapeReport,
        prefs,
        toastMessage,
        showToast,
        refreshAll,
        refreshTapeReport,
        consumePendingTapeReport,
        markTapeReportSeen,
        clearActiveTapeReport,
        startGuestSession,
        setUserDirect: setUser,
        adjustShardsOptimistic,
        setShardsBalanceDirect,
        updatePrefs,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
