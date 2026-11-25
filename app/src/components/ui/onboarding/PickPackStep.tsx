import React, { useEffect, useState } from 'react';
import { api } from '../../../api/api';
import { ShopPage } from '../../../pages/ShopPage';
import { trackEvent } from '../../../utils/analytics';
import { Coach, StepBar } from '../Coach';

interface PickPackStepProps {
  onSelectTheme: (themeCode: string) => void;
  onSkip: () => void;
}

/**
 * Tutorial Step 3: Pick your pack (Manifeste §16.2 & §16.5).
 * Reuses the REAL ShopPage (Booster Shop) with a spotlight coach overlay on THEME PACKS,
 * explaining tape themes, that theme packs are normally bought in the shop, and that the first one is free with an Epic inside.
 */
export function PickPackStep({ onSelectTheme, onSkip }: PickPackStepProps) {
  const [eligibleCodes, setEligibleCodes] = useState<string[] | null>(null);

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 3, name: 'pick_your_pack' });
    let active = true;
    api
      .getTutorialEligibleThemes()
      .then((codes) => {
        if (active) setEligibleCodes(codes.length > 0 ? codes : null);
      })
      .catch(() => {
        if (active) setEligibleCodes(null);
      });
    return () => {
      active = false;
    };
  }, []);

  // Only scroll THEME PACKS if it extends below the viewport, keeping room above it for the Coach bubble below StepBar
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const el = document.querySelector('[data-tuto-target="shop-theme-packs"]');
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const handleSelect = (code: string) => {
    trackEvent('tuto_pack2_theme', { archetype: code });
    onSelectTheme(code);
  };

  return (
    <>
      <StepBar step={3} title="PICK YOUR PACK" onSkip={onSkip} />
      <ShopPage
        tutorialMode
        eligibleThemes={eligibleCodes}
        onSelectTutorialTheme={handleSelect}
      />
      <Coach
        target='[data-tuto-target="shop-theme-packs"]'
        text="Tapes belong to 9 themes. You can buy theme packs here in the shop — your first one is free, with an Epic inside!"
        pad={6}
      />
    </>
  );
}
