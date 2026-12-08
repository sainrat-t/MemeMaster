import React, { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { Key, TextLink } from '../components/ui';
import { AccountFlow } from '../components/ui/onboarding/AccountFlow';
import s from '../components/ui/onboarding/onboarding.module.css';
import { useApp } from '../context/AppContext';
import a from './AccountPage.module.css';

/** /account (save your tapes) and /account?mode=signin (returning player sign-in). */
export function AccountPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user } = useApp();
  // Only players who arrive already saved are sent away; the flow itself ends on its LOCKED screen.
  const [arrivedSaved] = useState(() => Boolean(user && !user.is_guest && user.username));

  if (params.get('mode') === 'signin') return <SignInView />;
  if (arrivedSaved) return <Navigate to="/me" replace />;

  const leave = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/', { replace: true });
  };

  return <AccountFlow onDone={leave} />;
}

/** pc-retour: returning player signs in with email + password to recover their saved library. */
function SignInView() {
  const navigate = useNavigate();
  const { refreshAll, showToast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) {
      setError('Saisis ton email et ton mot de passe.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.loginWithEmail(email.trim(), password);
      await refreshAll();
      navigate(res.user.username ? '/' : '/account', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connexion impossible';
      setError(msg);
      showToast(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={s.screen}>
      <div className={s.topRow}>
        <Key variant="dark" size="sm" onClick={() => navigate('/welcome')} aria-label="Retour">
          ◀
        </Key>
      </div>

      <div className={a.reels} aria-hidden="true">
        <span className={a.reel} />
        <span className={a.reel} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 className={[s.h1, s.left].join(' ')}>BON RETOUR</h1>
        <p className={[s.body, s.left].join(' ')}>
          Connecte-toi avec ton email et ton mot de passe pour retrouver ta vidéothèque.
        </p>
      </div>

      <form className={s.authForm} onSubmit={(e) => void handleSignIn(e)} noValidate>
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
          Mot de passe
          <input
            type="password"
            name="password"
            autoComplete="current-password"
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
        <Key type="submit" variant="alu" block size="lg" disabled={busy || !email.trim() || !password}>
          {busy ? 'CONNEXION…' : 'SE CONNECTER'}
        </Key>
      </form>

      <div className={s.bottom} style={{ alignItems: 'center' }}>
        <TextLink to="/welcome">Nouveau ici ? Ouvre ton premier pack</TextLink>
      </div>
    </div>
  );
}
