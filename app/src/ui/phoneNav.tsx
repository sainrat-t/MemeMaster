import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { preparerRoute } from '../monde/vues';
import { sound } from '../poc/sound.js';
import type { IleCAppDef } from './apps';

export interface PhoneTransitionHandler {
  /** Joue l'animation 3D (sortie du portable + zoom contre-plongée) avant d'afficher l'écran. */
  ouvrir: () => Promise<void>;
  /** Joue le rangement du portable et le dézoom à la fermeture. */
  fermer: () => void;
  /** Remet l'état 3D à zéro immédiatement (navigation / lancement d'appli). */
  reinitialiser: () => void;
}

interface PhoneNavContextValue {
  isOpen: boolean;
  openPhone: () => void;
  closePhone: () => void;
  closeToPlace: () => void;
  launchingApp: IleCAppDef | null;
  launchApp: (app: IleCAppDef) => void;
  skipLaunch: () => void;
  registerPhoneTransition: (handler: PhoneTransitionHandler | null) => void;
}

const PhoneNavContext = createContext<PhoneNavContextValue>({
  isOpen: false,
  openPhone: () => {},
  closePhone: () => {},
  closeToPlace: () => {},
  launchingApp: null,
  launchApp: () => {},
  skipLaunch: () => {},
  registerPhoneTransition: () => {},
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
  const transitionRef = useRef<PhoneTransitionHandler | null>(null);
  const openingRef = useRef(false);
  const openTokenRef = useRef(0);

  const clearLaunchTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearLaunchTimer(), [clearLaunchTimer]);

  // Ferme la feuille téléphone si l'URL change via un lien externe / retour système.
  useEffect(() => {
    openTokenRef.current++;
    openingRef.current = false;
    setIsOpen(false);
    transitionRef.current?.reinitialiser();
  }, [pathname]);

  const registerPhoneTransition = useCallback((handler: PhoneTransitionHandler | null) => {
    transitionRef.current = handler;
  }, []);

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
    if (isOpen || openingRef.current) return;
    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (!prefersReduced && transitionRef.current) {
      openingRef.current = true;
      const token = ++openTokenRef.current;
      void transitionRef.current.ouvrir().then(() => {
        if (openTokenRef.current !== token) return;
        openingRef.current = false;
        setIsOpen(true);
      });
      return;
    }
    setIsOpen(true);
  }, [isOpen, reducedMotion]);

  const closePhone = useCallback(() => {
    openTokenRef.current++;
    openingRef.current = false;
    setIsOpen(false);
    transitionRef.current?.fermer();
  }, []);

  const closeToPlace = useCallback(() => {
    clearLaunchTimer();
    openTokenRef.current++;
    openingRef.current = false;
    pendingRouteRef.current = null;
    setLaunchingApp(null);
    setIsOpen(false);
    transitionRef.current?.reinitialiser();
    navigate('/');
  }, [clearLaunchTimer, navigate]);

  const launchApp = useCallback(
    (app: IleCAppDef) => {
      sound.click(1.06);
      openTokenRef.current++;
      openingRef.current = false;
      setIsOpen(false);
      transitionRef.current?.reinitialiser();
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
        registerPhoneTransition,
      }}
    >
      {children}
    </PhoneNavContext.Provider>
  );
}
