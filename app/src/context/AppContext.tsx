import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api/api';
import { getStoredTokens } from '../api/client';
import { FALLBACK_CONFIG } from '../api/mockFallback';
import type { BoosterStatus, PublicGameConfig, TapeReportPending, UserPreferences, UserProfile } from '../api/types';
import { sound } from '../poc/sound.js';

interface AppContextValue {
  user: UserProfile | null;
  loadingAuth: boolean;
  config: PublicGameConfig;
  boosterStatus: BoosterStatus | null;
  unreadCount: number;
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
  const [boosterStatus, setBoosterStatus] = useState<BoosterStatus | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingTapeReport, setPendingTapeReport] = useState<TapeReportPending | null>(null);
  const [activeTapeReport, setActiveTapeReport] = useState<TapeReportPending | null>(null);
  const tzSyncedRef = useRef<string | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences>(() => {
    try {
      return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem('mm_prefs') || '{}') };
    } catch {
      return DEFAULT_PREFS;
    }
  });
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
    try {
      const [cfg, me] = await Promise.all([api.getConfig(), api.getMe()]);
      setConfig(cfg);
      setUser(me);
      if (me.preferences) {
        setPrefs((p) => ({ ...p, ...me.preferences }));
      }
      syncUserTimezone(me);
      const [status, notifs, report] = await Promise.all([
        api.getBoosterStatus(),
        api.getNotifications().catch(() => []),
        me.tutorial_completed ? api.getPendingTapeReport().catch(() => null) : Promise.resolve(null),
      ]);
      setBoosterStatus(status);
      setUnreadCount(notifs.filter((n) => !n.is_read).length);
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
      setPendingTapeReport(null);
    }
  }, [syncUserTimezone]);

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
              setUnreadCount(notifs.filter((n) => !n.is_read).length);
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
  }, [refreshAll, syncUserTimezone]);

  const startGuestSession = useCallback(
    async (referralCode?: string) => {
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
    const next = await api.updatePreferences(patch);
    setPrefs(next);
    localStorage.setItem('mm_prefs', JSON.stringify(next));
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    setBoosterStatus(null);
    setUnreadCount(0);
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
        unreadCount,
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
