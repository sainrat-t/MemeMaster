import React, { useEffect, useMemo, useRef } from 'react';
import { ChevronRight, Hammer, Lock, Sparkles, Trophy, Users } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useStageLock } from '../../../hooks/useStageLock';
import { getBobyPortraitUrl } from '../../../poc/scene/village/portraitRenderer.js';
import { sound } from '../../../poc/sound.js';
import { Bouton } from '../../../ui';
import { trackEvent } from '../../../utils/analytics';
import s from './TutorialSteps.module.css';

export interface TutorialCinemaStepProps {
  onCreateAccount: () => void;
  onFinish: () => void;
  onSkip: () => void;
}

/**
 * Étape 4/4 du tutoriel : présenter l'espace Cinéma en expliquant qu'il est en cours de construction.
 */
export function TutorialCinemaStep({
  onCreateAccount,
  onFinish,
  onSkip,
}: TutorialCinemaStepProps) {
  const { user } = useApp();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const stageDims = useStageLock(wrapRef);
  const bobyPortrait = useMemo(() => getBobyPortraitUrl('calcul'), []);

  const isGuest = user?.is_guest !== false;

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 4, name: 'cinema_construction' });
  }, []);

  return (
    <div className={s.dioramaScreen}>
      {/* Scène du Hall du Cinéma */}
      <div ref={wrapRef} className={s.stageLayer}>
        <div
          className={s.stageLock}
          style={
            stageDims
              ? { width: `${stageDims.width}px`, height: `${stageDims.height}px` }
              : { width: '100%', height: '100%' }
          }
        >
          <img
            src="/scenes/le-hall.jpg"
            alt="Le Hall du Cinéma en cours de construction"
            className={s.stageImg}
            draggable={false}
          />
        </div>
      </div>

      {/* En-tête progression 4/4 */}
      <header className={s.topHud}>
        <div className={s.topHudRow}>
          <span className={s.stepPill}>
            <Hammer size={14} aria-hidden="true" />
            ÉTAPE 4/4 · TON CINÉMA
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
          aria-valuenow={4}
        >
          <span className={`${s.trackSeg} ${s.trackSegDone}`} />
          <span className={`${s.trackSeg} ${s.trackSegDone}`} />
          <span className={`${s.trackSeg} ${s.trackSegDone}`} />
          <span className={`${s.trackSeg} ${s.trackSegNow}`} />
        </div>
      </header>

      {/* Panneau central "En cours de construction" */}
      <div className={s.constructionZone}>
        <div className={s.constructionSign} role="status">
          <span className={s.constructionRibbon}>
            <Hammer size={13} aria-hidden="true" />
            EN COURS DE CONSTRUCTION
          </span>
          <h1 className={s.constructionTitle}>Le Hall de ton Cinéma arrive bientôt !</h1>
          <p className={s.constructionSub}>
            Les artisans peaufinent encore les derniers décors avant l’ouverture officielle.
          </p>
          <div className={s.constructionChips}>
            <span className={s.constructionChip}>
              <Users size={12} aria-hidden="true" />
              Ciné-Club entre amis
            </span>
            <span className={s.constructionChip}>
              <Trophy size={12} aria-hidden="true" />
              Classements saison
            </span>
            <span className={s.constructionChip}>
              <Sparkles size={12} aria-hidden="true" />
              Décor &amp; visites
            </span>
          </div>
        </div>
      </div>

      {/* Dock Boby */}
      <div className={s.bottomDock}>
        <div className={s.bobyCard}>
          <div className={s.bobyRow}>
            {bobyPortrait && <img src={bobyPortrait} alt="Boby" className={s.bobyAvatar} />}
            <div className={s.bobyCopy}>
              <span className={s.bobyBadge}>
                <Hammer size={11} aria-hidden="true" />
                BOBY · CHANTIER EN COURS
              </span>
              <p className={s.bobyText}>
                Et ici, c’est notre futur <strong>Cinéma</strong> ! Il est encore{' '}
                <strong>en cours de construction</strong> : bientôt tu pourras y retrouver tes amis,
                décorer ton hall et suivre ton Ciné-Club.
              </p>
            </div>
          </div>

          <div className={s.ctaGroup}>
            {isGuest ? (
              <>
                <Bouton
                  variante="principal"
                  plein
                  onClick={() => {
                    sound.click(1.06);
                    onCreateAccount();
                  }}
                >
                  <Lock size={16} aria-hidden="true" />
                  Créer mon compte avec Boby
                  <ChevronRight size={17} aria-hidden="true" />
                </Bouton>
                <button
                  type="button"
                  className={s.secondaryBtn}
                  onClick={() => {
                    sound.click(0.96);
                    onFinish();
                  }}
                >
                  Plus tard, entrer dans le jeu
                </button>
              </>
            ) : (
              <Bouton
                variante="principal"
                plein
                onClick={() => {
                  sound.click(1.06);
                  onFinish();
                }}
              >
                Terminer et ouvrir le jeu
                <ChevronRight size={17} aria-hidden="true" />
              </Bouton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
