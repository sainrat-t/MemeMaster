// Parcours tutoriel incarné filmarena : Histoire Boby -> Choix unique personnage -> Packs -> Vidéothèque
import React, { useCallback, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { AccountFlow } from '../components/ui/onboarding/AccountFlow';
import { BobyStoryOnboarding } from '../components/ui/onboarding/BobyStoryOnboarding';
import { ShelveItStep } from '../components/ui/onboarding/ShelveItStep';
import {
  clearTutorialStage,
  getTutorialStage,
  setTutorialStage,
  type TutorialStage,
} from '../components/ui/onboarding/tutorialStage';
import { Etiquette } from '../ui';
import { useApp } from '../context/AppContext';
import { trackEvent } from '../utils/analytics';

/**
 * Parcours tutoriel incarné filmarena :
 *  - Étape 0 (story)     : Rencontre avec Boby devant le cinéma retapé (offre de co-fondateur)
 *  - Étape 1 (character) : Choix unique de ton personnage animal (10 espèces + couleur définitives)
 *  - Étape 2 (pack1)     : /open?from=tutorial&type=global&mode=bonus (1er Reveal guidé)
 *  - Étape 3 (pack2)     : /open?from=tutorial&type=global&mode=bonus (2e pack cinéma bonus)
 *  - Étape 4 (shelve)    : Vidéothèque + recharge + lien Ma programmation / compte
 *  - `?preview=1` permet de prévisualiser le prologue & le créateur même avec un compte déjà créé.
 */
export function TutorialPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, refreshAll, showToast } = useApp();

  const isPreview = params.get('preview') === '1';
  const requestedStep = params.get('step');
  const [stage, setStageState] = useState<TutorialStage>(() => {
    if (isPreview) {
      return requestedStep === 'character' ? 'character' : 'story';
    }
    const stored = getTutorialStage();
    // Si le joueur a déjà verrouillé son personnage et revient sur story/character, avancer à pack1
    if (user?.avatar?.espece && (stored === 'story' || stored === 'character')) {
      return 'pack1';
    }
    return stored;
  });
  const [claimingAccount, setClaimingAccount] = useState(false);

  const updateStage = useCallback(
    (next: TutorialStage) => {
      if (!isPreview) {
        setTutorialStage(next);
      }
      setStageState(next);
    },
    [isPreview],
  );

  const completeAndExit = useCallback(
    async (skipped: boolean, skipStep?: number, destination = '/') => {
      if (isPreview) {
        navigate(destination, { replace: true });
        return;
      }
      if (skipped) {
        trackEvent('tuto_skip', { step: skipStep ?? 3, stop: null });
      }
      trackEvent('tuto_complete', { skipped });
      try {
        if (user && !user.tutorial_completed) {
          await api.completeTutorial();
          await refreshAll();
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Impossible de terminer le tutoriel');
      }
      clearTutorialStage();
      navigate(destination, { replace: true });
    },
    [isPreview, user, refreshAll, showToast, navigate],
  );

  if (user?.tutorial_completed && !isPreview) return <Navigate to="/" replace />;

  if (stage === 'story' || stage === 'character') {
    return (
      <BobyStoryOnboarding
        mode={stage}
        previewOnly={isPreview}
        onAdvanceToCharacter={() => {
          if (!isPreview && user?.avatar?.espece) {
            updateStage('pack1');
          } else {
            updateStage('character');
          }
        }}
        onCompleteCharacter={() => {
          if (isPreview) {
            navigate('/', { replace: true });
            return;
          }
          updateStage('pack1');
        }}
        onSkip={() => void completeAndExit(true, stage === 'story' ? 0 : 1, '/')}
      />
    );
  }

  if (stage === 'pack1' || stage === 'pack2') {
    return <Navigate to="/open?from=tutorial&type=global&mode=bonus" replace />;
  }

  if (claimingAccount) {
    return (
      <AccountFlow
        stepChip={<Etiquette ton="accent">ÉTAPE FINALE · SAUVEGARDE</Etiquette>}
        onDone={() => void completeAndExit(false, undefined, '/programme')}
      />
    );
  }

  return (
    <ShelveItStep
      onClaimAccount={() => setClaimingAccount(true)}
      onLater={() => void completeAndExit(false, undefined, '/programme')}
      onSkip={() => void completeAndExit(true, 3, '/')}
    />
  );
}
