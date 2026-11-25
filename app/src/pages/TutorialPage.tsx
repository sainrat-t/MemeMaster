import React, { useCallback, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { AccountFlow } from '../components/ui/onboarding/AccountFlow';
import { PickPackStep } from '../components/ui/onboarding/PickPackStep';
import { ShelveItStep } from '../components/ui/onboarding/ShelveItStep';
import {
  clearTutorialStage,
  getTutorialStage,
  setTutorialStage,
  type TutorialStage,
} from '../components/ui/onboarding/tutorialStage';
import { LcdChip } from '../components/ui';
import { useApp } from '../context/AppContext';
import { trackEvent } from '../utils/analytics';

/**
 * Tutorial v2 router (Manifeste §16):
 *  - Step 1 (Your first tape) & Step 2 (Reveal the rest): /open?from=tutorial (stage === 'pack1')
 *  - Step 3 (Pick your pack): PickPackStep -> /open?from=tutorial&type=theme:<arch>&mode=bonus (stage === 'pick_pack' | 'pack2')
 *  - Step 4 (Shelve it): ShelveItStep (10 tapes + recharge countdown + Push + Claim collector number / Later) -> HOME
 */
export function TutorialPage() {
  const navigate = useNavigate();
  const { user, refreshAll, showToast } = useApp();
  const [stage, setStage] = useState<TutorialStage>(getTutorialStage);
  const [claimingAccount, setClaimingAccount] = useState(false);

  const completeAndExit = useCallback(
    async (skipped: boolean, skipStep?: number) => {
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
        showToast(err instanceof Error ? err.message : 'Could not finish the tutorial');
      }
      clearTutorialStage();
      navigate('/', { replace: true });
    },
    [user, refreshAll, showToast, navigate],
  );

  const handlePickTheme = useCallback(
    (themeCode: string) => {
      setTutorialStage('pack2');
      setStage('pack2');
      navigate(`/open?from=tutorial&type=theme:${encodeURIComponent(themeCode)}&mode=bonus`, { replace: true });
    },
    [navigate],
  );

  if (user?.tutorial_completed) return <Navigate to="/" replace />;

  if (stage === 'pack1') {
    return <Navigate to="/open?from=tutorial&type=global&mode=bonus" replace />;
  }

  if (stage === 'pack2') {
    // Fallback if user reloaded directly on /tutorial during pack2 -> let them pick again
    return <PickPackStep onSelectTheme={handlePickTheme} onSkip={() => void completeAndExit(true, 3)} />;
  }

  if (stage === 'pick_pack') {
    return <PickPackStep onSelectTheme={handlePickTheme} onSkip={() => void completeAndExit(true, 3)} />;
  }

  // stage === 'shelve' (Step 4)
  if (claimingAccount) {
    return (
      <AccountFlow
        stepChip={<LcdChip>STEP 4/4 · SHELVE IT</LcdChip>}
        onDone={() => void completeAndExit(false)}
      />
    );
  }

  return (
    <ShelveItStep
      onClaimAccount={() => setClaimingAccount(true)}
      onLater={() => void completeAndExit(false)}
      onSkip={() => void completeAndExit(true, 4)}
    />
  );
}
