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

interface AccountFlowProps {
  /** Top line: tutorial step chip or nothing (the page draws its own header). */
  stepChip?: React.ReactNode;
  /** Called when the player is done here (account saved or "Plus tard"). */
  onDone: (saved: boolean) => void;
}

/**
 * pc-compte / pc-pris / pc-verrouille: pick a username, link email + password,
 * then the "LOCKED" confirmation. Guest progress is promoted server-side.
 */
export function AccountFlow({ stepChip, onDone }: AccountFlowProps) {
  const { user, refreshAll, showToast } = useApp();
  const [name, setName] = useState(user?.username || '');
  const [status, setStatus] = useState<NameStatus>('empty');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [tapes, setTapes] = useState<number | null>(null);

  const needsAccount = Boolean(!user || user.is_guest);

  useEffect(() => {
    api
      .getInventoryStats()
      .then((st) => setTapes(st.total_cards))
      .catch(() => setTapes(null));
  }, []);

  const onStatus = useCallback((st: NameStatus) => setStatus(st), []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status !== 'free' || busy) return;
    if (!email.trim() || !email.includes('@')) {
      setError('Saisis une adresse email valide.');
      return;
    }
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.registerWithEmail({
        email: email.trim(),
        password,
        username: name.trim(),
      });
      await refreshAll();
      setSaved(true);
      trackEvent('account_created', { provider: 'email', stage: 'j0' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible de créer le compte';
      setError(msg);
      showToast(msg);
    } finally {
      setBusy(false);
    }
  };

  const saveNameOnly = async () => {
    if (status !== 'free' || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.setUsername(name);
      await refreshAll();
      setSaved(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible d’enregistrer le pseudo';
      setError(msg);
      showToast(msg);
    } finally {
      setBusy(false);
    }
  };

  if (saved) {
    return <LockedView name={name} tapes={tapes} onContinue={() => onDone(true)} />;
  }

  const emailReady = email.trim().includes('@') && password.length >= 8;
  const ready = status === 'free' && !busy && (!needsAccount || emailReady);

  return (
    <div className={s.screen}>
      {stepChip && <div className={s.topRow}>{stepChip}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 className={[s.h1, s.left].join(' ')}>
          {tapes ? `SAUVEGARDE TES ${tapes} CASSETTES` : 'SAUVEGARDE TA VIDÉOTHÈQUE'}
        </h1>
        <p className={[s.body, s.left].join(' ')}>
          Crée ton compte avec ton email pour retrouver ta vidéothèque sur tous tes appareils.
        </p>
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
        {needsAccount ? (
          <form className={s.authForm} onSubmit={(e) => void handleRegister(e)} noValidate>
            <label className={s.authField}>
              Email
              <input
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                required
                placeholder="prenom@exemple.fr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />
            </label>
            <label className={s.authField}>
              Mot de passe (8 caractères min.)
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                minLength={8}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
              />
            </label>
            {error && (
              <p className={s.authError} role="alert">
                {error}
              </p>
            )}
            <Key type="submit" variant="alu" block size="lg" disabled={!ready}>
              {busy ? 'ENREGISTREMENT…' : 'SAUVEGARDER MON COMPTE'}
            </Key>
          </form>
        ) : (
          <>
            {error && (
              <p className={s.authError} role="alert">
                {error}
              </p>
            )}
            <Key variant="alu" block size="lg" disabled={!ready} onClick={() => void saveNameOnly()}>
              ENREGISTRER MON PSEUDO
            </Key>
          </>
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
