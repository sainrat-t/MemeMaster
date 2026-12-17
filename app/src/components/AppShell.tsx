import React from 'react';
import { Bell, Settings } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { APP_NAME, FR } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import { CompteurBobines, NavLieux, Toast } from '../ui';
import { GiftNoticeBanner } from './GiftNoticeBanner';

export interface AppShellProps {
  children: React.ReactNode;
  hideChrome?: boolean;
  noScroll?: boolean;
}

const TAB_ROOTS: string[] = [];

function hidesTabBar(pathname: string): boolean {
  return (
    pathname.startsWith('/programme/choisir/') ||
    pathname === '/swap/new' ||
    /^\/swap\/[^/]+$/.test(pathname) ||
    pathname.startsWith('/t/')
  );
}

export function AppShell({ children, hideChrome = false, noScroll = false }: AppShellProps) {
  const { pathname } = useLocation();
  const { unreadCount, toastMessage } = useApp();
  const { solde } = useBobines();

  const onMeTab = pathname.startsWith('/me') || pathname.startsWith('/settings');
  const showTopBar = !hideChrome && TAB_ROOTS.includes(pathname);
  const showTabBar = !hideChrome && !hidesTabBar(pathname);

  return (
    <div className="mm-shell">
      {showTopBar && (
        <header className="mm-topbar">
          <div className="mm-brand">
            <Link to="/" onClick={() => sound.click(1.0)}>
              <span className="mm-brand-title">{APP_NAME}</span>
            </Link>
          </div>

          <div className="mm-topbar-right">
            <CompteurBobines solde={solde} to="/shop" onClick={() => sound.click(1.05)} />

            {onMeTab ? (
              <Link
                to="/settings"
                className="mm-icon-btn"
                aria-label={FR.a11y.reglages}
                onClick={() => sound.click(0.95)}
              >
                <span className="mm-icon-btn-inner">
                  <Settings size={16} aria-hidden="true" />
                </span>
              </Link>
            ) : (
              <Link
                to="/notifications"
                className="mm-icon-btn"
                aria-label={FR.a11y.notifications(unreadCount)}
                onClick={() => sound.click(0.95)}
              >
                <span className="mm-icon-btn-inner">
                  <Bell size={16} aria-hidden="true" />
                </span>
                {unreadCount > 0 && (
                  <span className="mm-badge-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>
                )}
              </Link>
            )}
          </div>
        </header>
      )}

      <main className={`mm-main${noScroll ? ' no-scroll' : ''}`}>{children}</main>

      {showTabBar && <NavLieux pathname={pathname} />}

      {!hideChrome && <GiftNoticeBanner />}

      <Toast message={toastMessage} />
    </div>
  );
}
