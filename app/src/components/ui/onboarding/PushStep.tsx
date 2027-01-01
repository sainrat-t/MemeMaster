import React, { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { usePwaInstall } from '../../../hooks/usePwaInstall';
import { Key, TextButton } from '../Key';
import { formatCountdown, LcdPanel } from '../Lcd';
import s from './onboarding.module.css';

interface PushStepProps {
  stepChip?: React.ReactNode;
  onDone: () => void;
}

const PREVIEWS = [
  { title: 'Un nouveau pack est prêt', body: 'Ton guichet vient de recharger. Touche pour ouvrir.' },
  { title: 'Stock plein', body: 'Tes 2 packs gratuits sont prêts au guichet.' },
  { title: 'Tape Report publié', body: 'Les chiffres officiels du box-office sont tombés.' },
];

/**
 * pc-push: one soft ask before the OS prompt (manifest §16.4, asked once, at step 4).
 * iOS only delivers web push from the Home Screen app, and Safari storage is not shared
 * with it: a guest is never pushed to install (their session would stay behind in Safari).
 */
export function PushStep({ stepChip, onDone }: PushStepProps) {
  const { user, boosterStatus, updatePrefs } = useApp();
  const pwa = usePwaInstall();
  const [preview, setPreview] = useState(0);

  const installGuide = pwa.pushRequiresInstall && !user?.is_guest;
  const nothingToAsk =
    pwa.notificationPermission === 'granted' ||
    pwa.notificationPermission === 'denied' ||
    (!pwa.pushSupported && !installGuide);

  const skipped = useRef(false);
  useEffect(() => {
    if (nothingToAsk && !skipped.current) {
      skipped.current = true;
      onDone();
    }
  }, [nothingToAsk, onDone]);

  if (nothingToAsk) return null;

  const turnOn = async () => {
    const res = await pwa.requestNotificationPermission();
    if (res === 'granted') {
      updatePrefs({ notifications_enabled: true }).catch(() => {});
    }
    onDone();
  };

  const charges = boosterStatus?.booster_charges ?? 0;
  const max = boosterStatus?.max_charges ?? 0;
  const hours = boosterStatus?.recharge_interval_hours;
  const next = boosterStatus?.next_recharge_in_seconds ?? 0;
  const p = PREVIEWS[preview];

  return (
    <div className={s.screen}>
      {stepChip && <div className={s.topRow}>{stepChip}</div>}

      <section className={s.preview} aria-label="Recharge alert preview">
        <button type="button" className={s.notif} onClick={() => setPreview((i) => (i + 1) % PREVIEWS.length)} aria-label="Show another alert">
          <span className={s.notifIcon} aria-hidden="true" />
          <span className={s.notifText}>
            <span className={s.notifApp}>
              <span>FilmIsland</span>
              <span>now</span>
            </span>
            <span className={s.notifTitle}>{p.title}</span>
            <span className={s.notifBody}>{p.body}</span>
          </span>
        </button>
        {max > 0 && (
          <LcdPanel className={s.charge}>
            <div className={s.chargeRow}>
              <span>
                READY {charges}/{max}
              </span>
              {charges < max && <span className={s.chargeNext}>NEXT {formatCountdown(next)}</span>}
            </div>
            <div className={s.chargeBar} aria-hidden="true">
              <span className={s.chargeFill} style={{ width: `${Math.round((charges / max) * 100)}%` }} />
            </div>
          </LcdPanel>
        )}
      </section>

      {installGuide ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h1 className={[s.h1, s.left].join(' ')}>AJOUTE SUR L’ÉCRAN D’ACCUEIL</h1>
          <p className={[s.body, s.left].join(' ')}>Sur iPhone, les alertes arrivent uniquement depuis l’app sur l’écran d’accueil.</p>
          <ol className={s.steps}>
            <li>Touche Partager dans Safari.</li>
            <li>Touche Sur l’écran d’accueil.</li>
            <li>Ouvre FilmIsland depuis ton écran d’accueil et connecte-toi.</li>
          </ol>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h1 className={[s.h1, s.left].join(' ')}>RESTE PRÉVENU POUR TES PACKS</h1>
          <p className={[s.body, s.left].join(' ')}>
            {hours ? `1 pack se recharge toutes les ${hours} heures. ` : ''}On te prévient dès qu’il est prêt, rien de plus.
          </p>
        </div>
      )}

      <div className={s.bottom}>
        {installGuide ? (
          <Key variant="alu" block size="lg" onClick={onDone}>
            COMPRIS
          </Key>
        ) : (
          <Key variant="alu" block size="lg" onClick={turnOn} icon={<Bell size={16} aria-hidden="true" />}>
            ACTIVER LES ALERTES
          </Key>
        )}
        <TextButton onClick={onDone}>Plus tard</TextButton>
      </div>
    </div>
  );
}
