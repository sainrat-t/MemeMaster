// Lieu village (B3) : Le guichet (parcours tutoriel filmarena)
import React, { useCallback, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { AccountFlow } from '../components/ui/onboarding/AccountFlow';
import { ShelveItStep } from '../components/ui/onboarding/ShelveItStep';
import {
  clearTutorialStage,
  getTutorialStage,
  type TutorialStage,
} from '../components/ui/onboarding/tutorialStage';
import { Etiquette } from '../ui';
import { useApp } from '../context/AppContext';
import { trackEvent } from '../utils/analytics';

/**
 * Parcours tutoriel filmarena (Manifeste §16 — nettoyage Shorts Sprint 5) :
 *  - Étape 1 (pack1)  : /open?from=tutorial&type=global&mode=bonus (1er Reveal guidé : rareté → boîtier → stickers)
 *  - Étape 2 (pack2)  : /open?from=tutorial&type=global&mode=bonus (2e pack cinéma bonus, 1 Epic garantie — plus d'archétypes Shorts)
 *  - Étape 3 (shelve) : Vidéothèque + recharge + lien Ma programmation / compte
 *  - SKIP conserve toujours tous les packs bonus restants.
 */
export function TutorialPage() {
  const navigate = useNavigate();
  const { user, refreshAll, showToast } = useApp();
  const [stage] = useState<TutorialStage>(getTutorialStage);
  const [claimingAccount, setClaimingAccount] = useState(false);

  const completeAndExit = useCallback(
    async (skipped: boolean, skipStep?: number, destination = '/') => {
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
    [user, refreshAll, showToast, navigate],
  );

  if (user?.tutorial_completed) return <Navigate to="/" replace />;

  if (stage === 'pack1' || stage === 'pack2') {
    return <Navigate to="/open?from=tutorial&type=global&mode=bonus" replace />;
  }

  if (claimingAccount) {
    return (
      <AccountFlow
        stepChip={<Etiquette ton="accent">ÉTAPE 3/3 · SAUVEGARDE</Etiquette>}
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
