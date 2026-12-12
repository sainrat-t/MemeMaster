// Accueil nouveau joueur (/welcome) — La Place avec Boby qui cherche un co-fondateur
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { clearTutorialStage, setTutorialStage } from '../components/ui/onboarding/tutorialStage';
import { useApp } from '../context/AppContext';
import { useStageLock } from '../hooks/useStageLock';
import { APP_NAME } from '../i18n/fr';
import { PlaceVillagersOverlay3D } from '../poc/scene/village/PlaceVillagersOverlay3D.js';
import { getBobyPortraitUrl } from '../poc/scene/village/portraitRenderer.js';
import { sound } from '../poc/sound.js';
import { Bouton, Etiquette } from '../ui';
import { trackEvent } from '../utils/analytics';
import w from './WelcomePage.module.css';

export function WelcomePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { startGuestSession, showToast, prefs } = useApp();
  const [busy, setBusy] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<PlaceVillagersOverlay3D | null>(null);
  const stageDims = useStageLock(wrapRef);

  const refCode = params.get('ref')?.trim() || undefined;
  const bobyPortrait = useMemo(() => getBobyPortraitUrl('accueil'), []);

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 0, name: 'welcome' });
  }, []);

  useEffect(() => {
    if (webglFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let overlay: PlaceVillagersOverlay3D;
    try {
      overlay = new PlaceVillagersOverlay3D(canvas, {
        momentDuJour: 'jour',
        avatar: null,
        reducedMotion: prefs.reduced_motion,
        soloBoby: true,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    overlayRef.current = overlay;
    return () => {
      overlay.dispose();
      overlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglFailed]);

  useEffect(() => {
    if (stageDims) {
      overlayRef.current?.resize();
    }
  }, [stageDims]);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    sound.click(1.06);
    try {
      clearTutorialStage();
      setTutorialStage('story');
      await startGuestSession(refCode);
      navigate('/tutorial', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de démarrer la session');
      setBusy(false);
    }
  };

  return (
    <div className={w.viewport}>
      <div ref={wrapRef} className={w.backdropLayer}>
        <div
          className={w.stageLock}
          style={
            stageDims
              ? { width: `${stageDims.width}px`, height: `${stageDims.height}px` }
              : { width: '100%', height: '100%' }
          }
        >
          <img
            src="/scenes/la-place-jour.jpg"
            alt="Le cinéma fraîchement retapé par Boby"
            className={w.backdropImg}
            draggable={false}
          />
          {!webglFailed && (
            <canvas
              ref={canvasRef}
              className={w.canvas3d}
              aria-label="Boby devant le cinéma"
            />
          )}
        </div>
      </div>

      <div className={w.topBar}>
        <h1 className={w.brandPill}>{APP_NAME}</h1>
        <Etiquette ton={refCode ? 'or' : 'accent'}>
          {refCode ? `INVITATION · ${refCode}` : 'RÉOUVERTURE'}
        </Etiquette>
      </div>

      <div className={w.bottomDock}>
        <div className={w.card}>
          <span className={w.bobyBadge}>
            {bobyPortrait && <img src={bobyPortrait} alt="Boby" className={w.bobyAvatar} />}
            <span>BOBY · CHERCHE CO-FONDATEUR</span>
          </span>

          <h2 className={w.titre}>Prêt à devenir un magnat du cinéma ?</h2>
          <p className={w.sousTitre}>
            Je viens de retaper ce cinéma de fond en comble, mais j&apos;ai besoin d&apos;un{' '}
            <strong>co-fondateur</strong> pour piloter la programmation de nos 5 salles face au vrai
            box-office !
          </p>

          <div className={w.actions}>
            <Bouton variante="principal" plein disabled={busy} onClick={() => void start()}>
              {busy ? 'OUVERTURE DES PORTES…' : 'REJOINDRE BOBY'}
              {!busy && <ChevronRight size={16} aria-hidden="true" />}
            </Bouton>
            <Link to="/account?mode=signin" className={w.lienCompte}>
              J&apos;ai déjà un compte
            </Link>
            <p className={w.legal}>
              Jeu 100 % gratuit. En jouant, tu acceptes les conditions d&apos;utilisation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
