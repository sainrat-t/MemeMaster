// Parcours tutoriel filmarena :
// Prologue Boby & Personnage -> 1. Ouvrir un seul pack -> 2. Programmer un film
// -> 3. Visiter la Vidéothèque -> 4. Présenter le Cinéma (en construction) -> Création de compte Boby
import React, { useCallback, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { AccountFlow } from '../components/ui/onboarding/AccountFlow';
import { BobyStoryOnboarding } from '../components/ui/onboarding/BobyStoryOnboarding';
import { TutorialCinemaStep } from '../components/ui/onboarding/TutorialCinemaStep';
import { TutorialLibraryStep } from '../components/ui/onboarding/TutorialLibraryStep';
import { TutorialProgrammeStep } from '../components/ui/onboarding/TutorialProgrammeStep';
import {
  clearTutorialStage,
  getTutorialStage,
  setTutorialStage,
  type TutorialStage,
} from '../components/ui/onboarding/tutorialStage';
import { useApp } from '../context/AppContext';
import { trackEvent } from '../utils/analytics';

const PREVIEW_STAGES: readonly TutorialStage[] = [
  'story',
  'character',
  'programme',
  'library',
  'cinema',
  'account',
];

function resolvePreviewStage(raw: string | null): TutorialStage {
  if (raw && (PREVIEW_STAGES as readonly string[]).includes(raw)) {
    return raw as TutorialStage;
  }
  return 'story';
}

export function TutorialPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, refreshAll, showToast } = useApp();

  const isPreview = params.get('preview') === '1';
  const requestedStep = params.get('step');

  const [stage, setStageState] = useState<TutorialStage>(() => {
    if (isPreview) {
      return resolvePreviewStage(requestedStep);
    }
    const stored = getTutorialStage();
    // Si le joueur a déjà verrouillé son personnage et revient sur story/character, avancer directement au pack
    if (user?.avatar?.espece && (stored === 'story' || stored === 'character')) {
      setTutorialStage('pack');
      return 'pack';
    }
    return stored;
  });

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
        trackEvent('tuto_skip', { step: skipStep ?? 4, stop: null });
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

  // Prologue Boby + choix unique du personnage animal
  if (stage === 'story' || stage === 'character') {
    return (
      <BobyStoryOnboarding
        mode={stage}
        previewOnly={isPreview}
        onAdvanceToCharacter={() => {
          if (!isPreview && user?.avatar?.espece) {
            updateStage('pack');
          } else {
            updateStage('character');
          }
        }}
        onCompleteCharacter={() => {
          if (isPreview) {
            updateStage('programme');
            return;
          }
          updateStage('pack');
        }}
        onSkip={() => void completeAndExit(true, 0, '/')}
      />
    );
  }

  // Étape 1/4 : Ouverture d'un seul pack
  if (stage === 'pack') {
    return <Navigate to="/open?from=tutorial&type=global&mode=bonus" replace />;
  }

  // Étape 2/4 : Programmer un film dans une salle
  if (stage === 'programme') {
    return (
      <TutorialProgrammeStep
        onNext={() => updateStage('library')}
        onSkip={() => void completeAndExit(true, 2, '/')}
      />
    );
  }

  // Étape 3/4 : Visiter la Vidéothèque (« la bibli »)
  if (stage === 'library') {
    return (
      <TutorialLibraryStep
        onNext={() => updateStage('cinema')}
        onSkip={() => void completeAndExit(true, 3, '/')}
      />
    );
  }

  // Étape 4/4 : Présenter le Cinéma (en cours de construction)
  if (stage === 'cinema') {
    return (
      <TutorialCinemaStep
        onCreateAccount={() => updateStage('account')}
        onFinish={() => void completeAndExit(false, undefined, '/')}
        onSkip={() => void completeAndExit(true, 4, '/')}
      />
    );
  }

  // Étape finale : Création de compte guidée par Boby (pseudo -> email/mdp)
  return (
    <AccountFlow
      laterLabel="Plus tard"
      doneLabel="Entrer dans mon cinéma"
      onDone={() => void completeAndExit(false, undefined, '/')}
    />
  );
}
