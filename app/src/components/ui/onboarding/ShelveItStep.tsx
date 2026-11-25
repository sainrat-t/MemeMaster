import React, { useEffect, useState } from 'react';
import { Bell, Lock } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { usePwaInstall } from '../../../hooks/usePwaInstall';
import { TapesCaddyPage } from '../../../pages/TapesCaddyPage';
import { formatLongCountdown, useNow, usePackAccess } from '../../../pages/homeKit';
import { sound } from '../../../poc/sound.js';
import { trackEvent } from '../../../utils/analytics';
import { StepBar } from '../Coach';
import { Key } from '../Key';
import { LcdPanel } from '../Lcd';
import s from './ShelveItStep.module.css';

interface ShelveItStepProps {
  onClaimAccount: () => void;
  onLater: () => void;
  onSkip: () => void;
}

/**
 * Tutorial Step 4: Shelve it (Manifeste §16.2 & §16.7).
 * Renders the REAL interactive TAPES library (TapesCaddyPage) with the tutorial StepBar on top
 * and the recharge countdown + push opt-in + Claim collector number / Later dock at the bottom.
 */
export function ShelveItStep({ onClaimAccount, onLater, onSkip }: ShelveItStepProps) {
  const { user, boosterStatus, updatePrefs } = useApp();
  const pwa = usePwaInstall();
  const now = useNow(1000);
  const pack = usePackAccess();
  const [pushState, setPushState] = useState<'idle' | 'granted' | 'dismissed'>('idle');

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 4, name: 'shelve_it' });
  }, []);

  const charges = boosterStatus?.booster_charges ?? 0;
  const maxCharges = boosterStatus?.max_charges ?? 3;
  const bonus = boosterStatus?.bonus_boosters ?? 0;
  const hours = boosterStatus?.recharge_interval_hours ?? 4;
  const nextIn = pack.nextIn(now);

  const canAskPush =
    pushState === 'idle' &&
    pwa.notificationPermission === 'default' &&
    (pwa.pushSupported || (pwa.pushRequiresInstall && !user?.is_guest));

  const handleTurnOnPush = async () => {
    sound.click(1.05);
    const res = await pwa.requestNotificationPermission();
    const granted = res === 'granted';
    trackEvent('push_optin', { granted, stage: 'j0' });
    if (granted) {
      updatePrefs({ notifications_enabled: true }).catch(() => {});
      setPushState('granted');
    } else {
      setPushState('dismissed');
    }
  };

  return (
    <div className={s.wrap}>
      <StepBar step={4} title="SHELVE IT" onSkip={onSkip} />

      {/* Real interactive library (MY CADDY) with all 9 compartments, 3D hover peek & empty dashed slots */}
      <TapesCaddyPage tutorialMode />

      <div className={s.dock}>
        <LcdPanel className={s.charge} aria-label="Next pack recharge">
          <div className={s.chargeRow}>
            <span>
              READY {charges}/{maxCharges}
              {bonus > 0 ? ` +${bonus}` : ''}
            </span>
            <span className={s.chargeNext}>
              {charges >= maxCharges || nextIn === null ? 'FULL' : `NEXT ${formatLongCountdown(nextIn)}`}
            </span>
          </div>
          <div className={s.chargeBar} aria-hidden="true">
            <span
              className={s.chargeFill}
              style={{ width: `${Math.min(100, Math.round((charges / Math.max(1, maxCharges)) * 100))}%` }}
            />
          </div>
        </LcdPanel>

        {canAskPush && (
          <div className={s.pushRow}>
            <div className={s.pushText}>
              <span className={s.pushTitle}>RECHARGE ALERTS</span>
              <span className={s.pushSub}>1 pack every {hours}h. Ping when ready.</span>
            </div>
            <Key variant="navy" size="sm" onClick={handleTurnOnPush} icon={<Bell size={14} aria-hidden="true" />}>
              ALERT ME
            </Key>
          </div>
        )}
        {pushState === 'granted' && <span className={s.pushDone}>ALERTS ON · EVERY {hours}H</span>}

        <div className={s.ctaGroup}>
          {user?.is_guest !== false ? (
            <>
              <Key
                variant="alu"
                size="lg"
                block
                icon={<Lock size={15} aria-hidden="true" />}
                onClick={() => {
                  sound.click(1.05);
                  onClaimAccount();
                }}
              >
                CLAIM YOUR COLLECTOR NUMBER
              </Key>
              <button
                type="button"
                className={s.laterBtn}
                onClick={() => {
                  sound.click(0.95);
                  onLater();
                }}
              >
                Later
              </button>
            </>
          ) : (
            <Key variant="alu" size="lg" block onClick={onLater}>
              GO TO HOME
            </Key>
          )}
        </div>
      </div>
    </div>
  );
}
