import React, { useEffect, useState } from 'react';
import { Bell, Lock } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { usePwaInstall } from '../../../hooks/usePwaInstall';
import { TapesCaddyPage } from '../../../pages/TapesCaddyPage';
import { formatLongCountdown, useNow, usePackAccess } from '../../../pages/homeKit';
import { sound } from '../../../poc/sound.js';
import { Bouton, Replique } from '../../../ui';
import { trackEvent } from '../../../utils/analytics';
import { StepBar } from '../Coach';
import { LcdPanel } from '../Lcd';
import s from './ShelveItStep.module.css';

interface ShelveItStepProps {
  onClaimAccount: () => void;
  onLater: () => void;
  onSkip: () => void;
}

/**
 * Dernière étape du tutoriel : vue de la Vidéothèque, compteur de recharge (3h),
 * opt-in notifications et accès direct à la sauvegarde de compte ou à Ma programmation.
 */
export function ShelveItStep({ onClaimAccount, onLater, onSkip }: ShelveItStepProps) {
  const { user, boosterStatus, updatePrefs } = useApp();
  const pwa = usePwaInstall();
  const now = useNow(1000);
  const pack = usePackAccess();
  const [pushState, setPushState] = useState<'idle' | 'granted' | 'dismissed'>('idle');

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 3, name: 'shelve_it' });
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
      <StepBar step={3} title="TA VIDÉOTHÈQUE" onSkip={onSkip} />

      <TapesCaddyPage tutorialMode />

      <div className={s.dock}>
        <Replique
          qui="boby"
          expression="fier"
          texte="Notre première vidéothèque prend forme, co-fondateur ! Il ne reste plus qu'à aligner 5 films dans nos salles avant dimanche 20h."
        />
        <LcdPanel className={s.charge} aria-label="Prochaine recharge de pack">
          <div className={s.chargeRow}>
            <span>
              PACKS PRÊTS {charges}/{maxCharges}
              {bonus > 0 ? ` +${bonus} BONUS` : ''}
            </span>
            <span className={s.chargeNext}>
              {charges >= maxCharges || nextIn === null ? 'PLEIN' : `PROCHAIN ${formatLongCountdown(nextIn)}`}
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
              <span className={s.pushTitle}>ALERTES RECHARGE</span>
              <span className={s.pushSub}>1 pack toutes les {hours} h. Prévenu dès qu’il est prêt.</span>
            </div>
            <Bouton variante="secondaire" compact onClick={() => void handleTurnOnPush()}>
              <Bell size={14} aria-hidden="true" />
              ACTIVER
            </Bouton>
          </div>
        )}
        {pushState === 'granted' && <span className={s.pushDone}>ALERTES ACTIVÉES · TOUTES LES {hours} H</span>}

        <div className={s.ctaGroup}>
          {user?.is_guest !== false ? (
            <>
              <Bouton
                variante="principal"
                plein
                onClick={() => {
                  sound.click(1.05);
                  onClaimAccount();
                }}
              >
                <Lock size={15} aria-hidden="true" />
                SAUVEGARDER MA VIDÉOTHÈQUE
              </Bouton>
              <button
                type="button"
                className={s.laterBtn}
                onClick={() => {
                  sound.click(0.95);
                  onLater();
                }}
              >
                Plus tard · Composer ma programmation
              </button>
            </>
          ) : (
            <Bouton variante="principal" plein onClick={onLater}>
              COMPOSER MA PROGRAMMATION
            </Bouton>
          )}
        </div>
      </div>
    </div>
  );
}
