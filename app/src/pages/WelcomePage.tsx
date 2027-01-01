// Accueil nouveau joueur (/welcome) : Boby vend un palace. Derrière la porte, ce sera sa grange (manifeste §16)
import React, { useEffect, useRef, useState } from 'react';
import { DecorMonde } from '../monde/DecorMonde';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { clearTutorialStage } from '../components/ui/onboarding/tutorialStage';
import { useApp } from '../context/AppContext';
import { useStageLock } from '../hooks/useStageLock';
import { APP_NAME } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import { Bouton, BulleBoby, Etiquette } from '../ui';
import { trackEvent } from '../utils/analytics';
import w from './WelcomePage.module.css';

export function WelcomePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { startGuestSession, showToast } = useApp();
  const [busy, setBusy] = useState(false);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const stageDims = useStageLock(wrapRef);

  const refCode = params.get('ref')?.trim() || undefined;

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 0, name: 'welcome' });
  }, []);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    sound.click(1.06);
    try {
      clearTutorialStage();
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
          <DecorMonde
            vue="gala"
            secours="/scenes/tuto-boby-3-magnat.jpg"
            alt="Boby sur le tapis rouge, devant un palace illuminé"
            className={w.backdropImg}
            draggable={false}
          />
        </div>
      </div>

      <div className={w.topBar}>
        <h1 className={w.brandPill}>{APP_NAME}</h1>
        <Etiquette ton={refCode ? 'or' : 'accent'}>
          {refCode ? `INVITATION · ${refCode}` : 'GRANDE OUVERTURE'}
        </Etiquette>
      </div>

      <div className={w.bottomDock}>
        <BulleBoby expression="accueil"
          titre="Le plus beau cinéma du monde !"
          texte={
            <>
              Cinq salles immenses, des fauteuils en velours, des dorures partout ! Il ne me manque
              qu&apos;un <strong>associé</strong> pour choisir les films.
            </>
          }
        >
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
        </BulleBoby>
      </div>
    </div>
  );
}
