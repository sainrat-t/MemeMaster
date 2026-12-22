import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api/api';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { usePacks } from '../hooks/usePacks';
import { useProgrammation } from '../hooks/useProgrammation';
import {
  BoutonTelephone,
  LancementAppli,
  PhoneNavProvider,
  Telephone,
  Toast,
  usePhoneNav,
  type AppNotifState,
  type IleCAppId,
} from '../ui';

export interface AppShellProps {
  children: React.ReactNode;
  hideChrome?: boolean;
  noScroll?: boolean;
}

function AppShellInner({ children, hideChrome = false, noScroll = false }: AppShellProps) {
  const { pathname } = useLocation();
  const { user, unreadCount, toastMessage } = useApp();
  const { solde } = useBobines();
  const packs = usePacks();
  const prog = useProgrammation();
  const { isOpen, closePhone, closeToPlace, launchingApp, launchApp, skipLaunch } = usePhoneNav();

  const onPlace = pathname === '/';
  const showPhoneBtn = !hideChrome;

  // Les post-it posés par les autres, relus à chaque retour sur La Place
  const [postItsNeufs, setPostItsNeufs] = useState(0);
  const joueurId = user?.id;
  useEffect(() => {
    if (!onPlace || !joueurId) return;
    let actif = true;
    api.getMesClubs().then(
      (m) => actif && setPostItsNeufs(m.clubs.reduce((n, c) => n + c.new_notes, 0)),
      () => undefined,
    );
    return () => {
      actif = false;
    };
  }, [onPlace, joueurId]);

  // Geste « glisser vers le bas » depuis le haut d'une appli pour revenir à La Place
  const swipeStartYRef = useRef<number | null>(null);
  const swipeActiveRef = useRef(false);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (hideChrome || onPlace || isOpen || launchingApp) return;
    const touch = e.touches[0];
    if (!touch) return;
    if (touch.clientY <= 76) {
      swipeStartYRef.current = touch.clientY;
      swipeActiveRef.current = true;
    } else {
      swipeStartYRef.current = null;
      swipeActiveRef.current = false;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!swipeActiveRef.current || swipeStartYRef.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? swipeStartYRef.current;
    const delta = endY - swipeStartYRef.current;
    swipeStartYRef.current = null;
    swipeActiveRef.current = false;
    if (delta > 88) {
      closeToPlace();
    }
  };

  const notifs = useMemo<Partial<Record<IleCAppId, AppNotifState>>>(() => {
    const out: Partial<Record<IleCAppId, AppNotifState>> = {};
    const sallesVides = prog.semaineVerrouillee ? 0 : Math.max(0, 5 - prog.nbSallesRemplies);
    if (sallesVides > 0) {
      out.programme = {
        dot: true,
        statusLabel: `à faire : ${sallesVides} salle${sallesVides > 1 ? 's' : ''} vide${sallesVides > 1 ? 's' : ''}`,
      };
    }
    if (packs.disponibles > 0) {
      out.boutique = {
        dot: true,
        statusLabel: `${packs.disponibles} pack${packs.disponibles > 1 ? 's' : ''} prêt${packs.disponibles > 1 ? 's' : ''}`,
      };
    }
    if (postItsNeufs > 0) {
      out.cineclub = {
        dot: true,
        statusLabel: `${postItsNeufs} nouveau${postItsNeufs > 1 ? 'x' : ''} post-it`,
      };
    }
    if (unreadCount > 0) {
      out.courrier = {
        badge: unreadCount,
        statusLabel: `${unreadCount} non lu${unreadCount > 1 ? 's' : ''}`,
      };
    }
    return out;
  }, [packs.disponibles, postItsNeufs, prog.nbSallesRemplies, prog.semaineVerrouillee, unreadCount]);

  const phoneHasNotif = Boolean(
    notifs.programme?.dot ||
      notifs.boutique?.dot ||
      notifs.cineclub?.dot ||
      (notifs.courrier?.badge && notifs.courrier.badge > 0),
  );

  return (
    <div
      className="mm-shell"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <main className={`mm-main${noScroll ? ' no-scroll' : ''}`}>{children}</main>

      {showPhoneBtn && <BoutonTelephone hasNotif={phoneHasNotif} />}

      {!hideChrome && (
        <Telephone
          open={isOpen}
          soldeBobines={solde}
          notifs={notifs}
          onClose={closePhone}
          onSelectApp={launchApp}
        />
      )}

      {launchingApp && <LancementAppli app={launchingApp} onSkip={skipLaunch} />}

      <Toast message={toastMessage} />
    </div>
  );
}

export function AppShell(props: AppShellProps) {
  const { prefs } = useApp();
  return (
    <PhoneNavProvider reducedMotion={prefs.reduced_motion}>
      <AppShellInner {...props} />
    </PhoneNavProvider>
  );
}
