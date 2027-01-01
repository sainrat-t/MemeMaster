import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AppProvider, useApp } from './context/AppContext';
import { MobileBridge } from './native/MobileBridge';
import { garderEscale, lireEscale } from './hooks/useVoyageIle';
import { AccountPage } from './pages/AccountPage';
// Box sets kept dormant in codebase until cinema equivalent is decided (SPEC §6 / Lot 0)
// import { BoxSetPage } from './pages/BoxSetPage';
import { BoxOfficePage } from './pages/BoxOfficePage';
import { CarnetPechePage } from './pages/CarnetPechePage';
import { RegistrePostePage } from './pages/RegistrePostePage';
import { CarnetCabinePage } from './pages/CarnetCabinePage';
import { ChoisirFilmPage } from './pages/ChoisirFilmPage';
import { CineClubPage } from './pages/CineClubPage';
import { CompartmentPage } from './pages/CompartmentPage';
import { EventPage } from './pages/EventPage';
import { FloydBookPage } from './pages/FloydBookPage';
import { HomePage } from './pages/HomePage';
import { LibraryTapePage } from './pages/LibraryTapePage';
import { CourrierPage } from './pages/CourrierPage';
import { OpenBoosterPage } from './pages/OpenBoosterPage';
import { ProchaineProgrammationPage } from './pages/ProchaineProgrammationPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProgrammationEnCoursPage } from './pages/ProgrammationEnCoursPage';
import { QuestsPage } from './pages/QuestsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ShopPage } from './pages/ShopPage';
import { SwapNewPage } from './pages/SwapNewPage';
import { SwapAveuglePage, SwapOffrePage } from './pages/SwapOffrePage';
import { SwapPage } from './pages/SwapPage';
import { SwapRayonPage } from './pages/SwapRayonPage';
import { TapeDetailPage } from './pages/TapeDetailPage';
import { TapePlayPage } from './pages/TapePlayPage';
import { TapeReportPage } from './pages/TapeReportPage';
import { TapesCaddyPage } from './pages/TapesCaddyPage';
import { TutorialPage } from './pages/TutorialPage';
import { VisiteCassettePage, VisiteIlePage, VisiteVideothequePage } from './pages/VisiteIlePage';
import { WelcomePage } from './pages/WelcomePage';
import { applyAppTheme, applyMomentDuJour, normalizeThemeParam } from './styles/theme';
import { useSemaine } from './hooks/useSemaine';

const LabPage = React.lazy(() => import('./pages/LabPage').then((m) => ({ default: m.LabPage })));
const LabVillageoisPage = React.lazy(() =>
  import('./pages/LabVillageoisPage').then((m) => ({ default: m.LabVillageoisPage })),
);
const LabPechePage = React.lazy(() =>
  import('./pages/LabPechePage').then((m) => ({ default: m.LabPechePage })),
);
const LabCabinePage = React.lazy(() =>
  import('./pages/LabCabinePage').then((m) => ({ default: m.LabCabinePage })),
);
const LabPostePage = React.lazy(() =>
  import('./pages/LabPostePage').then((m) => ({ default: m.LabPostePage })),
);
const LabTraverseePage = React.lazy(() =>
  import('./pages/LabTraverseePage').then((m) => ({ default: m.LabTraverseePage })),
);
const LabMondePage = React.lazy(() =>
  import('./pages/LabMondePage').then((m) => ({ default: m.LabMondePage })),
);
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

const FULLSCREEN_PREFIXES = ['/welcome', '/tutorial', '/open', '/tape-report', '/account', '/signin', '/ile/'];

/** Les écrans par lesquels passe la première visite du cinéma (manifeste §16). */
const ecranDeVisite = (pathname: string, search: string) =>
  pathname === '/tutorial' ||
  (pathname === '/open' && new URLSearchParams(search).get('from') === 'tutorial') ||
  pathname.startsWith('/programme/choisir/') ||
  pathname.startsWith('/tape/');

function HandleOrFallback() {
  const { handle = '' } = useParams();
  if (handle.startsWith('@')) {
    return <FloydBookPage key={handle} />;
  }
  return <Navigate to="/" replace />;
}

function AppRouter() {
  const { pathname, search } = useLocation();
  const { user, loadingAuth, pendingTapeReport } = useApp();
  const semaine = useSemaine();

  // Synchronise la lumière du thème village selon momentDuJour() (jour / soir / nuit)
  useEffect(() => {
    applyMomentDuJour(semaine.moment);
  }, [semaine.moment]);

  // Permet de basculer à chaud via ?theme=village ou ?theme=vhs sur n'importe quel écran
  useEffect(() => {
    const q = normalizeThemeParam(new URLSearchParams(search).get('theme'));
    if (q) {
      applyAppTheme(q);
    }
  }, [search]);

  // Outil interne 3D Lab + routes Playtest #1 (intactes pour le Playtest #1)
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
            <span className="lcd-chip">CHARGEMENT PLAYTEST LAB…</span>
          </div>
        }
      >
        <Routes>
          <Route path="/lab" element={<LabPage />} />
          <Route path="/lab/villageois" element={<LabVillageoisPage />} />
          <Route path="/lab/traversee" element={<LabTraverseePage />} />
          <Route path="/lab/monde" element={<LabMondePage />} />
          <Route path="/lab/peche" element={<LabPechePage />} />
          <Route path="/lab/poste" element={<LabPostePage />} />
          <Route path="/lab/cabine" element={<LabCabinePage />} />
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

  // Back-Office Pool Cinéma (EPIC-01 Phase 1 · /admin/pool)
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
          <span className="lcd-chip">ALLUMAGE…</span>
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
    pathname === '/box-office' ||
    pathname === '/club/hall-of-fame';

  if (!user && !isPublicRoute) {
    // Un lien d'invitation : l'île attend qu'il ait un compte, et son code n'est pas un parrainage
    if (pathname.startsWith('/ile/')) {
      garderEscale(`${pathname}${search || ''}`);
      return <Navigate to="/welcome" replace />;
    }
    return <Navigate to={`/welcome${search || ''}`} replace />;
  }

  // La première visite ne se saute pas : tant qu'elle dure, seuls ses écrans s'ouvrent
  const enVisite = Boolean(user && !user.tutorial_completed);
  if (enVisite && !isPublicRoute && !ecranDeVisite(pathname, search)) {
    if (pathname.startsWith('/ile/')) garderEscale(`${pathname}${search || ''}`);
    return <Navigate to="/tutorial" replace />;
  }

  const escale = user && pathname === '/' ? lireEscale() : null;
  if (escale) return <Navigate to={escale} replace />;

  // Lancement automatique du Tape Report à la première ouverture après publication
  if (
    user &&
    user.tutorial_completed &&
    pathname === '/' &&
    pendingTapeReport?.has_pending &&
    (pendingTapeReport.items.length > 0 || Boolean(pendingTapeReport.pending_week_key))
  ) {
    const targetPath = pendingTapeReport.pending_week_key
      ? `/tape-report/${pendingTapeReport.pending_week_key}`
      : '/tape-report';
    return <Navigate to={`${targetPath}${search || ''}`} replace />;
  }

  const isPlayRoute = /^\/tape\/[^/]+\/play$/.test(pathname);
  const isIleTapesRoute = /^\/ile\/[^/]+\/tapes\/?$/.test(pathname);
  const hideChrome = enVisite || isPlayRoute || FULLSCREEN_PREFIXES.some((p) => pathname.startsWith(p));
  const isDioramaFullscreen =
    pathname === '/' ||
    (pathname.startsWith('/ile/') && !isIleTapesRoute) ||
    pathname === '/programme' ||
    pathname === '/programme/prochaine' ||
    pathname === '/programme/en-cours' ||
    pathname === '/cinema' ||
    pathname.startsWith('/cinema/') ||
    pathname.startsWith('/swap') ||
    pathname.startsWith('/tape/') ||
    pathname.startsWith('/t/') ||
    pathname === '/me';
  const noScroll =
    pathname === '/welcome' || pathname.startsWith('/open') || isPlayRoute || isDioramaFullscreen;

  return (
    <AppShell hideChrome={hideChrome} noScroll={noScroll}>
      <Routes>
        {/* 1. Entrée & Compte */}
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/tutorial" element={<TutorialPage />} />
        <Route path="/account" element={<AccountPage />} />

        {/* 2. ACCUEIL · La place & Le guichet & La grande salle */}
        <Route path="/" element={<HomePage />} />
        <Route path="/tape-report" element={<TapeReportPage />} />
        <Route path="/tape-report/:weekKey" element={<TapeReportPage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/open" element={<OpenBoosterPage />} />
        <Route path="/quests" element={<QuestsPage />} />
        <Route path="/courrier" element={<CourrierPage />} />
        <Route path="/notifications" element={<Navigate to="/courrier" replace />} />
        <Route path="/event" element={<EventPage />} />
        <Route path="/event/:slug" element={<EventPage />} />

        <Route path="/peche" element={<CarnetPechePage />} />
        <Route path="/peche/:espece" element={<CarnetPechePage />} />
        <Route path="/poste" element={<RegistrePostePage />} />
        <Route path="/cabine" element={<CarnetCabinePage />} />

        {/* 3. PROGRAMME · Le mur « Prochainement », Les 5 portes & Choisir un film */}
        <Route path="/programme" element={<ProchaineProgrammationPage />} />
        <Route path="/programme/prochaine" element={<ProchaineProgrammationPage />} />
        <Route path="/programme/en-cours" element={<ProgrammationEnCoursPage />} />
        <Route path="/programme/choisir/:salle" element={<ChoisirFilmPage />} />

        {/* 4. VIDÉOTHÈQUE · La vitrine & Le magnétoscope & Échanges */}
        <Route path="/tapes" element={<TapesCaddyPage />} />
        <Route path="/tapes/:archetype" element={<CompartmentPage />} />
        <Route path="/tape/:cardId" element={<TapeDetailPage />} />
        <Route path="/tape/:cardId/play" element={<TapePlayPage />} />
        <Route path="/library/:videoId" element={<LibraryTapePage />} />
        <Route path="/craft" element={<Navigate to="/" replace />} />
        <Route path="/swap" element={<SwapPage />} />
        <Route path="/swap/new" element={<SwapNewPage />} />
        <Route path="/swap/rayon" element={<SwapRayonPage />} />
        <Route path="/swap/aveugle" element={<SwapAveuglePage />} />
        <Route path="/swap/:code" element={<SwapOffrePage />} />
        <Route path="/t/:code" element={<SwapOffrePage />} />

        {/* 5. CINÉMA · Le tableau du Ciné-Club (première vue en v0) */}
        <Route path="/cinema" element={<CineClubPage />} />
        <Route path="/cinema/clubs" element={<CineClubPage />} />
        <Route path="/cinema/creer" element={<CineClubPage />} />
        <Route path="/cinema/rejoindre" element={<CineClubPage />} />
        <Route path="/cinema/rejoindre/:inviteCode" element={<CineClubPage />} />
        <Route path="/club" element={<Navigate to="/cinema" replace />} />
        <Route path="/box-office" element={<BoxOfficePage />} />
        <Route path="/club/hall-of-fame" element={<BoxOfficePage />} />

        {/* 6. MOI · La loge du villageois */}
        <Route path="/me" element={<ProfilePage />} />
        <Route path="/me/showcase" element={<Navigate to="/floydbook?onglet=album" replace />} />
        <Route path="/floydbook" element={<FloydBookPage key="moi" />} />
        <Route path="/settings" element={<SettingsPage />} />

        {/* 7. VISITE D'ÎLES · Village d'un autre joueur + sa vidéothèque en lecture seule */}
        <Route path="/ile/:handle" element={<VisiteIlePage />} />
        <Route path="/ile/:handle/tapes" element={<VisiteVideothequePage />} />
        <Route path="/ile/:handle/tape/:cardId" element={<VisiteCassettePage />} />

        {/* FloydBook d'un joueur : /@pseudo, ouvert à tous */}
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
        <MobileBridge />
        <AppRouter />
      </AppProvider>
    </BrowserRouter>
  );
}
