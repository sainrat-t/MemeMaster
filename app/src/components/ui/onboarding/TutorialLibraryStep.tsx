import React, { useEffect } from 'react';
import { ChevronRight, Library } from 'lucide-react';
import { TapesCaddyPage } from '../../../pages/TapesCaddyPage';
import { sound } from '../../../poc/sound.js';
import { Bouton, BulleBoby } from '../../../ui';
import { trackEvent } from '../../../utils/analytics';
import s from './TutorialSteps.module.css';

export interface TutorialLibraryStepProps {
  onNext: () => void;
  onSkip: () => void;
}

/**
 * Étape 3/4 du tutoriel : visiter la Vidéothèque (« la bibli ») et inspecter ses cassettes.
 */
export function TutorialLibraryStep({ onNext, onSkip }: TutorialLibraryStepProps) {

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 3, name: 'visit_library' });
  }, []);

  return (
    <div className={s.libraryScreen}>
      <header className={`${s.topHud} ${s.topHudSolid}`}>
        <div className={s.topHudRow}>
          <span className={s.stepPill}>
            <Library size={14} aria-hidden="true" />
            ÉTAPE 3/4 · LA VIDÉOTHÈQUE
          </span>
          <button type="button" className={s.skipBtn} onClick={onSkip}>
            PASSER
          </button>
        </div>
        <div
          className={s.track}
          role="progressbar"
          aria-label="Progression du tutoriel"
          aria-valuemin={1}
          aria-valuemax={4}
          aria-valuenow={3}
        >
          <span className={`${s.trackSeg} ${s.trackSegDone}`} />
          <span className={`${s.trackSeg} ${s.trackSegDone}`} />
          <span className={`${s.trackSeg} ${s.trackSegNow}`} />
          <span className={s.trackSeg} />
        </div>
      </header>

      <div className={s.libraryContent}>
        <TapesCaddyPage tutorialMode />
      </div>

      <div className={s.libraryDock}>
        <div className={s.libraryDockInner}>
          <BulleBoby expression="accueil"
            texte={
              <>
                Ici, c’est ta <strong>Vidéothèque</strong> ! Toutes tes cassettes sont rangées par
                  statut ou par genre. Maintiens une tranche pour la sortir en 3D et admirer son
                  boîtier et ses stickers.
              </>
            }
          >

            <Bouton
              variante="principal"
              plein
              onClick={() => {
                sound.click(1.06);
                onNext();
              }}
            >
              Découvrir le Cinéma
              <ChevronRight size={17} aria-hidden="true" />
            </Bouton>
          </BulleBoby>
        </div>
      </div>
    </div>
  );
}
