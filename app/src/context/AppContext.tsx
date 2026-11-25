import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/api';
import { getStoredTokens } from '../api/client';
import { FALLBACK_CONFIG } from '../api/mockFallback';
import type { BoosterStatus, PublicGameConfig, UserPreferences, UserProfile } from '../api/types';
import { sound } from '../poc/sound.js';

interface AppContextValue {
  user: UserProfile | null;
  loadingAuth: boolean;
  config: PublicGameConfig;
  boosterStatus: BoosterStatus | null;
  unreadCount: number;
  prefs: UserPreferences;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  refreshAll: () => Promise<void>;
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

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [config, setConfig] = useState<PublicGameConfig>(FALLBACK_CONFIG);
  const [boosterStatus, setBoosterStatus] = useState<BoosterStatus | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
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

  const refreshAll = useCallback(async () => {
    try {
      const [cfg, me] = await Promise.all([api.getConfig(), api.getMe()]);
      setConfig(cfg);
      setUser(me);
      if (me.preferences) {
        setPrefs((p) => ({ ...p, ...me.preferences }));
      }
      const [status, notifs] = await Promise.all([
        api.getBoosterStatus(),
        api.getNotifications().catch(() => []),
      ]);
      setBoosterStatus(status);
      setUnreadCount(notifs.filter((n) => !n.is_read).length);
    } catch {
      setUser(null);
      setBoosterStatus(null);
    }
  }, []);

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
            const status = await api.getBoosterStatus();
            if (active) setBoosterStatus(status);
            const notifs = await api.getNotifications().catch(() => []);
            if (active) setUnreadCount(notifs.filter((n) => !n.is_read).length);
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
  }, [refreshAll]);

  const startGuestSession = useCallback(
    async (referralCode?: string) => {
      const res = await api.startGuest(referralCode);
      setUser(res.user);
      const status = await api.getBoosterStatus();
      setBoosterStatus(status);
      return res.user;
    },
    [],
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
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        loadingAuth,
        config,
        boosterStatus,
        unreadCount,
        prefs,
        toastMessage,
        showToast,
        refreshAll,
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
