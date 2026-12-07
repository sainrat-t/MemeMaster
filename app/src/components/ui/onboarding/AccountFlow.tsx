import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, Check, Library, Share } from 'lucide-react';
import { api } from '../../../api/api';
import { useApp } from '../../../context/AppContext';
import { trackEvent } from '../../../utils/analytics';
import { Key, TextButton } from '../Key';
import { LcdChip, LcdPanel } from '../Lcd';
import { Panel, SectionLabel } from '../Layout';
import { NameEntry, type NameStatus } from './NameEntry';
import s from './onboarding.module.css';

type Provider = 'google' | 'discord';

interface AccountFlowProps {
  /** Top line: tutorial step chip or nothing (the page draws its own header). */
  stepChip?: React.ReactNode;
  /** Called when the player is done here (account saved or "Not now"). */
  onDone: (saved: boolean) => void;
}

const DEV = Boolean((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV);

function OAuthMark({ letter }: { letter: string }) {
  return (
    <span aria-hidden="true" className={s.oauthMark}>
      {letter}
    </span>
  );
}

/**
 * pc-compte / pc-pris / pc-verrouille: pick a name first, then link Google or Discord,
 * then the "locked" confirmation. Guest progress is promoted server-side (SPEC_V1 §5.3).
 */
export function AccountFlow({ stepChip, onDone }: AccountFlowProps) {
  const { user, refreshAll, showToast } = useApp();
  const [name, setName] = useState(user?.username || '');
  const [status, setStatus] = useState<NameStatus>('empty');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [tapes, setTapes] = useState<number | null>(null);
  const [devEmail, setDevEmail] = useState('cinephile@filmarena.app');

  const needsOAuth = Boolean(user?.is_guest);

  useEffect(() => {
    api
      .getInventoryStats()
      .then((st) => setTapes(st.total_cards))
      .catch(() => setTapes(null));
  }, []);

  const onStatus = useCallback((st: NameStatus) => setStatus(st), []);

  const finishWithName = async () => {
    await api.setUsername(name);
    await refreshAll();
    setSaved(true);
  };

  const link = async (provider: Provider) => {
    if (status !== 'free' || busy) return;
    setBusy(true);
    try {
      // Local dev uses the backend mock OAuth; the production redirect flow is wired by Lead Tech.
      const email = devEmail.trim() || `${provider}_player@filmarena.dev`;
      const uid = `dev-${provider}-${email.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      await api.completeOAuthMock(provider, uid, email);
      await finishWithName();
      trackEvent('account_created', { provider, stage: 'j0' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de lier le compte');
    } finally {
      setBusy(false);
    }
  };

  const saveNameOnly = async () => {
    if (status !== 'free' || busy) return;
    setBusy(true);
    try {
      await finishWithName();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible d’enregistrer le pseudo');
    } finally {
      setBusy(false);
    }
  };

  if (saved) {
    return <LockedView name={name} tapes={tapes} onContinue={() => onDone(true)} />;
  }

  const ready = status === 'free' && !busy;

  return (
    <div className={s.screen}>
      {stepChip && <div className={s.topRow}>{stepChip}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 className={[s.h1, s.left].join(' ')}>{tapes ? `SAUVEGARDE TES ${tapes} CASSETTES` : 'SAUVEGARDE TA VIDÉOTHÈQUE'}</h1>
        <p className={[s.body, s.left].join(' ')}>Elles ne sont stockées que sur cet appareil. Lie ton compte pour jouer partout.</p>
      </div>

      <NameEntry value={name} onChange={setName} onStatus={onStatus} />

      <section aria-labelledby="mm-unlocks" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <SectionLabel id="mm-unlocks">DÉBLOQUE AUSSI</SectionLabel>
        <ul className={s.unlocks}>
          <li className={s.unlock}>
            <span className={s.unlockHead}>
              <ArrowLeftRight size={18} aria-hidden="true" />
              <span className={s.led} aria-hidden="true" />
            </span>
            <span className={s.unlockName}>ÉCHANGES</span>
            <span className={s.unlockDesc}>Échange tes doublons</span>
          </li>
          <li className={s.unlock}>
            <span className={s.unlockHead}>
              <Check size={18} aria-hidden="true" />
              <span className={s.led} aria-hidden="true" />
            </span>
            <span className={s.unlockName}>CINÉ-CLUB</span>
            <span className={s.unlockDesc}>Ligue entre amis</span>
          </li>
          <li className={s.unlock}>
            <span className={s.unlockHead}>
              <Library size={18} aria-hidden="true" />
              <span className={s.led} aria-hidden="true" />
            </span>
            <span className={s.unlockName}>VITRINE</span>
            <span className={s.unlockShelf}>/@{name || 'pseudo'}</span>
          </li>
        </ul>
      </section>

      <div className={s.bottom}>
        {DEV && needsOAuth && (
          <label className={s.devField}>
            Email OAuth (dev)
            <input type="email" value={devEmail} onChange={(e) => setDevEmail(e.target.value)} />
          </label>
        )}
        {needsOAuth ? (
          <>
            <Key variant="light" plain block size="md" disabled={!ready} onClick={() => link('google')} icon={<OAuthMark letter="G" />}>
              Continuer avec Google
            </Key>
            <Key variant="navy" plain block size="md" disabled={!ready} onClick={() => link('discord')} icon={<OAuthMark letter="D" />}>
              Continuer avec Discord
            </Key>
          </>
        ) : (
          <Key variant="alu" block size="lg" disabled={!ready} onClick={saveNameOnly}>
            ENREGISTRER MON PSEUDO
          </Key>
        )}
        <TextButton onClick={() => onDone(false)}>Plus tard</TextButton>
      </div>
    </div>
  );
}

interface LockedViewProps {
  name: string;
  tapes: number | null;
  onContinue: () => void;
}

/** pc-verrouille: the caddy gets stamped LOCKED, unlocks light up, the shelf is live. */
function LockedView({ name, tapes, onContinue }: LockedViewProps) {
  const shelf = `/@${name}`;
  const share = async () => {
    const url = `${window.location.origin}${shelf}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else await navigator.clipboard.writeText(url);
    } catch {
      // share sheet dismissed
    }
  };

  return (
    <div className={s.screen}>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <LcdChip role="status">SAUVEGARDÉ{tapes ? ` · ${tapes} CASSETTES` : ''}</LcdChip>
      </div>

      <div className={s.caddy} aria-hidden="true">
        <span className={s.caddyHandle} />
        <span className={s.caddyLid}>
          <span className={s.caddyName}>@{name.toUpperCase()}</span>
          <span className={s.caddyStripe} />
          <span className={s.caddyWindow}>
            <span />
            <span />
            <span />
            <span />
            <span />
          </span>
        </span>
        <span className={s.caddyBody}>
          <span className={s.caddyFrame} />
        </span>
        <span className={s.caddyLatch}>
          <span />
        </span>
        <span className={s.stamp}>LOCKED</span>
      </div>

      <LcdPanel>
        <span style={{ fontSize: 18, color: 'var(--lcd-dim)' }}>CINÉPHILE</span>
        <div className={s.bigName}>@{name.toUpperCase()}</div>
      </LcdPanel>

      <ul className={s.onChips} aria-label="Fonctionnalités débloquées">
        {['ÉCHANGES ACTIFS', 'CINÉ-CLUB ACTIF', 'VITRINE ACTIVE'].map((label) => (
          <li key={label} className={s.onChip}>
            <span aria-hidden="true" className={[s.led, s.ledOn].join(' ')} />
            {label}
          </li>
        ))}
      </ul>

      <Panel className={s.shelfRow}>
        <span className={s.shelfText}>
          <span className={s.shelfLabel}>Ta vitrine publique est en ligne</span>
          <span className={s.shelfUrl}>{shelf}</span>
        </span>
        <Key variant="dark" size="sm" onClick={share} icon={<Share size={14} aria-hidden="true" />}>
          PARTAGER
        </Key>
      </Panel>

      <div className={s.bottom}>
        <Key variant="alu" block size="lg" onClick={onContinue}>
          CONTINUER
        </Key>
      </div>
    </div>
  );
}
