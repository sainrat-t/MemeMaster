import React from 'react';
import { ArrowLeftRight, Bell, Home, Settings, User, Users } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { hasSeenPostTutoHint, markPostTutoHintSeen, POST_TUTO_HINT_COPY } from '../utils/postTutoHints';
import { CassetteIcon, SpoolIcon } from './ui';

interface AppShellProps {
  children: React.ReactNode;
  hideChrome?: boolean;
  noScroll?: boolean;
}

const TABS = [
  { key: 'home', label: 'HOME', to: '/', icon: Home, match: (p: string) => p === '/' || p.startsWith('/shop') || p.startsWith('/quests') || p.startsWith('/event') || p.startsWith('/notifications') },
  { key: 'tapes', label: 'TAPES', to: '/tapes', icon: CassetteIcon, match: (p: string) => p.startsWith('/tapes') || p.startsWith('/tape/') },
  { key: 'swap', label: 'SWAP', to: '/swap', icon: ArrowLeftRight, match: (p: string) => p.startsWith('/swap') || p.startsWith('/t/') },
  { key: 'club', label: 'CLUB', to: '/club', icon: Users, match: (p: string) => p.startsWith('/club') },
  { key: 'me', label: 'ME', to: '/me', icon: User, match: (p: string) => p.startsWith('/me') || p.startsWith('/settings') || p.startsWith('/@') },
];

/** Easter egg: three quick taps pause the REC light, one tap resumes it. */
function RecLight() {
  const [paused, setPaused] = React.useState(false);
  const taps = React.useRef<number[]>([]);
  const onTap = () => {
    if (paused) {
      setPaused(false);
      return;
    }
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 1200), now];
    if (taps.current.length >= 3) {
      taps.current = [];
      setPaused(true);
    }
  };
  return (
    <button
      type="button"
      className={`mm-rec mm-rec-btn${paused ? ' paused' : ''}`}
      aria-label={paused ? 'Paused. Tap to resume recording.' : 'Recording'}
      onClick={onTap}
    >
      <span className="mm-rec-dot" aria-hidden="true" />
      {paused ? 'PAUSE' : 'REC'}
    </button>
  );
}

/** Tab roots show the brand top bar; sub-screens draw their own ScreenHeader. */
const TAB_ROOTS = ['/', '/tapes', '/swap', '/club', '/club/vote', '/me'];

/** Focused flows hide the tab bar (manifest wireframes: swap sub-screens). */
function hidesTabBar(p: string) {
  return p === '/swap/new' || /^\/swap\/[^/]+$/.test(p) || p.startsWith('/t/') || p === '/club/suggest';
}

export function AppShell({ children, hideChrome = false, noScroll = false }: AppShellProps) {
  const { pathname } = useLocation();
  const { user, boosterStatus, unreadCount, toastMessage } = useApp();

  const shards = boosterStatus?.shards_balance ?? user?.shards_balance ?? 0;
  const onMeTab = pathname.startsWith('/me') || pathname.startsWith('/settings');
  const showTopBar = !hideChrome && TAB_ROOTS.includes(pathname);
  const showTabBar = !hideChrome && !hidesTabBar(pathname);
  const [spoolsHintOpen, setSpoolsHintOpen] = React.useState(false);

  React.useEffect(() => {
    if (hideChrome || !user?.tutorial_completed || shards < 250) return;
    if (hasSeenPostTutoHint(user.id, 'spools_250')) return;
    markPostTutoHintSeen(user.id, 'spools_250');
    setSpoolsHintOpen(true);
  }, [hideChrome, user?.id, user?.tutorial_completed, shards]);

  return (
    <div className="mm-shell">
      {showTopBar && (
        <header className="mm-topbar">
          <div className="mm-brand">
            <Link to="/" onClick={() => sound.click(1.0)}>
              <span className="mm-brand-title">MEMEMASTERS</span>
            </Link>
            <RecLight />
          </div>
          <div className="mm-topbar-right">
            <Link
              to="/shop"
              className="mm-shards-pill"
              aria-label={`${shards} spools, open shop`}
              onClick={() => sound.click(1.05)}
            >
              <SpoolIcon size={13} color="#A8F07A" />
              <span>{shards}</span>
            </Link>

            {onMeTab ? (
              <Link
                to="/settings"
                className="mm-icon-btn"
                aria-label="Settings"
                onClick={() => sound.click(0.95)}
              >
                <span className="mm-icon-btn-inner">
                  <Settings size={16} />
                </span>
              </Link>
            ) : (
              <Link
                to="/notifications"
                className="mm-icon-btn"
                aria-label={`Notifications (${unreadCount} unread)`}
                onClick={() => sound.click(0.95)}
              >
                <span className="mm-icon-btn-inner">
                  <Bell size={16} />
                </span>
                {unreadCount > 0 && <span className="mm-badge-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </Link>
            )}
          </div>
        </header>
      )}

      <main className={`mm-main${noScroll ? ' no-scroll' : ''}`}>{children}</main>

      {showTabBar && (
        <nav className="mm-tabbar" aria-label="Main navigation">
          {TABS.map((t) => {
            const active = t.match(pathname);
            const Icon = t.icon;
            return (
              <Link
                key={t.key}
                to={t.to}
                className={`mm-tab${active ? ' active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => sound.click(1.0)}
              >
                <Icon size={18} />
                <span className="mm-tab-label">{t.label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {spoolsHintOpen && !hideChrome && (
        <button
          type="button"
          role="note"
          onClick={() => setSpoolsHintOpen(false)}
          style={{
            position: 'fixed',
            top: 'calc(58px + env(safe-area-inset-top, 0px))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 70,
            width: 'min(300px, calc(100vw - 40px))',
            padding: '11px 16px',
            borderRadius: 12,
            border: 0,
            background: 'var(--yellow)',
            color: 'var(--bg)',
            fontFamily: 'var(--font-body)',
            fontSize: 14,
            fontWeight: 700,
            textAlign: 'center',
            boxShadow: '0 10px 26px rgba(0, 0, 0, 0.5)',
            cursor: 'pointer',
          }}
        >
          {POST_TUTO_HINT_COPY.spools_250}
        </button>
      )}

      {toastMessage && (
        <div className="mm-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
