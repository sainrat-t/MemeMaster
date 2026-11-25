import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { StudioStage3D } from '../components/StudioStage3D';
import { EjectIcon, Key, LcdChip, Panel, SectionLabel, TextLink } from '../components/ui';
import { clearTutorialStage } from '../components/ui/onboarding/tutorialStage';
import s from '../components/ui/onboarding/onboarding.module.css';
import { useApp } from '../context/AppContext';
import { trackEvent } from '../utils/analytics';
import { RARITY_ORDER } from '../api/cardMapper';
import { rarityName } from '../components/ui/rarity';
import w from './WelcomePage.module.css';

/** The first four rarities are shown, the rest stay classified until pulled. */
const VISIBLE_RARITIES = 4;

function useClock(enabled: boolean) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!enabled) return;
    const t = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(t);
  }, [enabled]);
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/** pc-lancement: sealed caddy, one action. OPEN creates the guest account and starts step 1. */
export function WelcomePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { startGuestSession, showToast, prefs } = useApp();
  const [busy, setBusy] = useState(false);
  const [clockSet, setClockSet] = useState(false);
  const clock = useClock(clockSet);

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 0, name: 'welcome' });
  }, []);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      clearTutorialStage();
      await startGuestSession(params.get('ref') || undefined);
      navigate('/tutorial', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not start');
      setBusy(false);
    }
  };

  return (
    <div className={s.screen}>
      <div className={s.topRow}>
        <div className={s.brand}>
          <h1 className={s.brandTitle}>MEMEMASTERS</h1>
          <span className={s.rec}>
            <span aria-hidden="true" className={s.recDot} />
            REC
          </span>
        </div>
        <button
          type="button"
          className={s.clockBtn}
          aria-label={clockSet ? 'Clock set' : 'Clock not set. Tap to set it.'}
          onClick={() => setClockSet(true)}
        >
          <LcdChip>
            <span className={clockSet ? '' : s.clockBlink}>{clockSet ? clock : '12:00'}</span>
          </LcdChip>
        </button>
      </div>

      <div className={s.stage}>
        <StudioStage3D
          height={250}
          reducedMotion={prefs.reduced_motion}
          onReady={(scene) => scene.showBooster({ style: 'navy', isGodPack: false })}
          onTapObject={start}
        />
      </div>

      <div className={s.intro}>
        <h2 className={s.h1}>YOUR FIRST CADDY</h2>
        <p className={s.body}>5 sealed tapes, each a real Short. Nobody knows which ones. Not even us.</p>
      </div>

      <Panel>
        <SectionLabel id="mm-rarities" style={{ marginBottom: 10 }}>
          {RARITY_ORDER.length} RARITIES
        </SectionLabel>
        <div className={s.rarities} role="list" aria-labelledby="mm-rarities">
          {RARITY_ORDER.map((r, i) =>
            i < VISIBLE_RARITIES ? (
              <span
                key={r}
                role="listitem"
                aria-label={rarityName(r)}
                className={s.rarityChip}
                style={{ background: `var(--rarity-${r}-bg)`, color: r === 'legendary' || r === 'iconic' ? 'var(--bg)' : '#fff' }}
              >
                {r === 'uncommon' ? 'U' : r.charAt(0).toUpperCase()}
              </span>
            ) : (
              <span key={r} role="listitem" aria-label="Classified rarity" className={[s.rarityChip, s.rarityHidden].join(' ')}>
                ?
              </span>
            ),
          )}
        </div>
      </Panel>

      <div className={s.bottom}>
        <Key variant="alu" size="lg" block disabled={busy} onClick={start} icon={<EjectIcon />}>
          {busy ? 'LOADING…' : 'OPEN MY FIRST PACK'}
        </Key>
        <TextLink to="/account?mode=signin" className={w.center}>
          I already have an account
        </TextLink>
        <p className={s.legal}>By playing you accept the Terms and Privacy Policy.</p>
      </div>
    </div>
  );
}
