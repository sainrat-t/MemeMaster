import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { preparerRoute } from '../monde/vues';
import { sound } from '../poc/sound.js';
import type { IleCAppDef } from './apps';

interface PhoneNavContextValue {
  isOpen: boolean;
  openPhone: () => void;
  closePhone: () => void;
  closeToPlace: () => void;
  launchingApp: IleCAppDef | null;
  launchApp: (app: IleCAppDef) => void;
  skipLaunch: () => void;
}

const PhoneNavContext = createContext<PhoneNavContextValue>({
  isOpen: false,
  openPhone: () => {},
  closePhone: () => {},
  closeToPlace: () => {},
  launchingApp: null,
  launchApp: () => {},
  skipLaunch: () => {},
});

export function usePhoneNav() {
  return useContext(PhoneNavContext);
}

const LAUNCH_DURATION_MS = 520;

export function PhoneNavProvider({
  reducedMotion = false,
  children,
}: {
  reducedMotion?: boolean;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [launchingApp, setLaunchingApp] = useState<IleCAppDef | null>(null);
  const timerRef = useRef<number | null>(null);
  const pendingRouteRef = useRef<string | null>(null);

  const clearLaunchTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearLaunchTimer(), [clearLaunchTimer]);

  // Ferme la feuille téléphone si l'URL change via un lien externe / retour système.
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  const finishLaunch = useCallback(() => {
    clearLaunchTimer();
    const target = pendingRouteRef.current;
    pendingRouteRef.current = null;
    setLaunchingApp(null);
    if (target) {
      navigate(target);
    }
  }, [clearLaunchTimer, navigate]);

  const openPhone = useCallback(() => {
    setIsOpen(true);
  }, []);

  const closePhone = useCallback(() => {
    setIsOpen(false);
  }, []);

  const closeToPlace = useCallback(() => {
    clearLaunchTimer();
    pendingRouteRef.current = null;
    setLaunchingApp(null);
    setIsOpen(false);
    navigate('/');
  }, [clearLaunchTimer, navigate]);

  const launchApp = useCallback(
    (app: IleCAppDef) => {
      sound.click(1.06);
      setIsOpen(false);
      clearLaunchTimer();

      const prefersReduced =
        reducedMotion ||
        (typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

      if (prefersReduced || pathname === app.route) {
        navigate(app.route);
        return;
      }

      preparerRoute(app.route);
      pendingRouteRef.current = app.route;
      setLaunchingApp(app);
      timerRef.current = window.setTimeout(finishLaunch, LAUNCH_DURATION_MS);
    },
    [clearLaunchTimer, finishLaunch, navigate, pathname, reducedMotion],
  );

  const skipLaunch = useCallback(() => {
    finishLaunch();
  }, [finishLaunch]);

  return (
    <PhoneNavContext.Provider
      value={{
        isOpen,
        openPhone,
        closePhone,
        closeToPlace,
        launchingApp,
        launchApp,
        skipLaunch,
      }}
    >
      {children}
    </PhoneNavContext.Provider>
  );
}
