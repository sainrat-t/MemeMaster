import React, { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AppProvider, useApp } from './context/AppContext';
import { AccountPage } from './pages/AccountPage';
// Box sets kept dormant in codebase until cinema equivalent is decided (SPEC §6 / Lot 0)
// import { BoxSetPage } from './pages/BoxSetPage';
import { ClubHallOfFamePage } from './pages/ClubHallOfFamePage';
import { ClubHubPage } from './pages/ClubHubPage';
import { CompartmentPage } from './pages/CompartmentPage';
import { EventPage } from './pages/EventPage';
import { HomePage } from './pages/HomePage';
import { LibraryTapePage } from './pages/LibraryTapePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { OpenBoosterPage } from './pages/OpenBoosterPage';
import { PlayerProfilePage } from './pages/PlayerProfilePage';
import { ProfilePage } from './pages/ProfilePage';
import { QuestsPage } from './pages/QuestsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ShowcaseEditPage } from './pages/ShowcaseEditPage';
import { ShopPage } from './pages/ShopPage';
import { SwapLinkPage } from './pages/SwapLinkPage';
import { SwapNewPage } from './pages/SwapNewPage';
import { SwapPage } from './pages/SwapPage';
import { SwapReceivedPage } from './pages/SwapReceivedPage';
import { TapeDetailPage } from './pages/TapeDetailPage';
import { TapePlayPage } from './pages/TapePlayPage';
import { TapeReportPage } from './pages/TapeReportPage';
import { TapesCaddyPage } from './pages/TapesCaddyPage';
import { TutorialPage } from './pages/TutorialPage';
import { WelcomePage } from './pages/WelcomePage';

const LabPage = React.lazy(() => import('./pages/LabPage').then((m) => ({ default: m.LabPage })));
const PlaytestTop5Page = React.lazy(() =>
  import('./pages/PlaytestTop5Page').then((m) => ({ default: m.PlaytestTop5Page })),
);
const PlaytestTapeReportPage = React.lazy(() =>
  import('./pages/PlaytestTapeReportPage').then((m) => ({ default: m.PlaytestTapeReportPage })),
);
const AdminPoolPage = React.lazy(() =>
  import('./pages/AdminPoolPage').then((m) => ({ default: m.AdminPoolPage })),
);
const LAB_ENABLED =
  (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.VITE_DISABLE_LAB !== 'true';

const FULLSCREEN_PREFIXES = ['/welcome', '/tutorial', '/open', '/tape-report', '/account', '/signin'];

function HandleOrFallback() {
  const { handle = '' } = useParams();
  if (handle.startsWith('@')) {
    return <PlayerProfilePage handleProp={handle} />;
  }
  return <Navigate to="/" replace />;
}

function AppRouter() {
  const { pathname, search } = useLocation();
  const { user, loadingAuth, pendingTapeReport } = useApp();

  // Hidden 3D Cassette & Case Lab + Playtest #1 Top 5 & Tape Report routes (code-split)
  if (
    LAB_ENABLED &&
    (pathname === '/lab' ||
      pathname.startsWith('/lab/') ||
      pathname === '/playtest' ||
      pathname.startsWith('/playtest/'))
  ) {
    return (
      <Suspense
        fallback={
          <div className="mm-page" style={{ minHeight: '100dvh', justifyContent: 'center', alignItems: 'center' }}>
            <span className="lcd-chip">BOOTING PLAYTEST LAB…</span>
          </div>
        }
      >
        <Routes>
          <Route path="/lab" element={<LabPage />} />
          <Route path="/lab/programme" element={<PlaytestTop5Page />} />
          <Route path="/lab/top5" element={<Navigate to="/lab/programme" replace />} />
          <Route path="/lab/tape-report" element={<PlaytestTapeReportPage />} />
          <Route path="/lab/tape-report/:weekKey" element={<PlaytestTapeReportPage />} />
          <Route path="/playtest" element={<PlaytestTop5Page />} />
          <Route path="/playtest/tape-report" element={<PlaytestTapeReportPage />} />
          <Route path="/playtest/tape-report/:weekKey" element={<PlaytestTapeReportPage />} />
          <Route path="*" element={<Navigate to="/lab/programme" replace />} />
        </Routes>
      </Suspense>
    );
  }

  // Desktop-first Back-Office Pool Cinéma (EPIC-01 Phase 1 · /admin/pool)
  if (
    pathname === '/admin/pool' ||
    pathname.startsWith('/admin/pool/') ||
    pathname === '/curation' ||
    pathname.startsWith('/admin/curation')
  ) {
    return (
      <Suspense
        fallback={
          <div className="mm-page" style={{ minHeight: '100dvh', justifyContent: 'center', alignItems: 'center' }}>
            <span className="lcd-chip">CHARGEMENT BACK-OFFICE POOL…</span>
          </div>
        }
      >
        <Routes>
          <Route path="/admin/pool" element={<AdminPoolPage />} />
          <Route path="*" element={<Navigate to="/admin/pool" replace />} />
        </Routes>
      </Suspense>
    );
  }

  if (loadingAuth) {
    return (
      <AppShell hideChrome>
        <div className="mm-page" style={{ minHeight: '100dvh', justifyContent: 'center', alignItems: 'center' }}>
          <span className="lcd-chip">POWERING ON CAMCORDER…</span>
        </div>
      </AppShell>
    );
  }

  const isPublicRoute =
    pathname === '/welcome' ||
    pathname === '/account' ||
    pathname.startsWith('/@') ||
    pathname.startsWith('/t/') ||
    pathname.startsWith('/library/') ||
    pathname === '/club/hall-of-fame';

  if (!user && !isPublicRoute) {
    return <Navigate to="/welcome" replace />;
  }

  if (user && !user.tutorial_completed && pathname === '/') {
    return <Navigate to="/tutorial" replace />;
  }

  // Tape Report launches once before HOME whenever a catalog refresh changed the player's tapes (§19.5)
  // Deep links (/t/, /swap/, /@handle, /library/, /tape/, /open) are NEVER interrupted.
  if (
    user &&
    user.tutorial_completed &&
    pathname === '/' &&
    pendingTapeReport?.has_pending &&
    pendingTapeReport.items.length > 0
  ) {
    return <Navigate to={`/tape-report${search || ''}`} replace />;
  }

  const isPlayRoute = /^\/tape\/[^/]+\/play$/.test(pathname);
  const hideChrome = isPlayRoute || FULLSCREEN_PREFIXES.some((p) => pathname.startsWith(p));
  const noScroll = pathname.startsWith('/open') || pathname.startsWith('/tape-report');

  return (
    <AppShell hideChrome={hideChrome} noScroll={noScroll}>
      <Routes>
        {/* 1. Entry & Account */}
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/tutorial" element={<TutorialPage />} />
        <Route path="/account" element={<AccountPage />} />

        {/* 2. Home & Booster */}
        <Route path="/" element={<HomePage />} />
        <Route path="/tape-report" element={<TapeReportPage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/open" element={<OpenBoosterPage />} />
        <Route path="/quests" element={<QuestsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/event/:slug" element={<EventPage />} />

        {/* 3. Collection (TAPES) */}
        <Route path="/tapes" element={<TapesCaddyPage />} />
        {/* Box sets dormant: route masked, code kept in place (SPEC §6 / Lot 0) */}
        <Route path="/tapes/:archetype" element={<CompartmentPage />} />
        <Route path="/tape/:cardId" element={<TapeDetailPage />} />
        <Route path="/tape/:cardId/play" element={<TapePlayPage />} />
        <Route path="/library/:videoId" element={<LibraryTapePage />} />

        {/* 4. Swaps (SWAP) */}
        <Route path="/swap" element={<SwapPage />} />
        <Route path="/swap/new" element={<SwapNewPage />} />
        <Route path="/swap/:code" element={<SwapLinkPage />} />
        <Route path="/t/:code" element={<SwapReceivedPage />} />

        {/* 5. Community & Ciné-Clubs (CLUB) */}
        <Route path="/club" element={<ClubHubPage />} />
        <Route path="/club/hall-of-fame" element={<ClubHallOfFamePage />} />

        {/* 6. Profile (ME) */}
        <Route path="/me" element={<ProfilePage />} />
        <Route path="/me/showcase" element={<ShowcaseEditPage />} />
        <Route path="/settings" element={<SettingsPage />} />

        {/* Public @handle profile */}
        <Route path="/:handle" element={<HandleOrFallback />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRouter />
      </AppProvider>
    </BrowserRouter>
  );
}
