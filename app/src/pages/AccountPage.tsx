import React, { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { Key, TextLink } from '../components/ui';
import { AccountFlow } from '../components/ui/onboarding/AccountFlow';
import s from '../components/ui/onboarding/onboarding.module.css';
import { useApp } from '../context/AppContext';
import a from './AccountPage.module.css';

const DEV = Boolean((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV);

type Provider = 'google' | 'discord';

/** /account (save your tapes) and /account?mode=signin (pc-retour). */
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

function OAuthMark({ letter }: { letter: string }) {
  return (
    <span aria-hidden="true" className={s.oauthMark}>
      {letter}
    </span>
  );
}

/** pc-retour: returning player signs in with the account their tapes are saved to. */
function SignInView() {
  const navigate = useNavigate();
  const { refreshAll, showToast } = useApp();
  const [busy, setBusy] = useState(false);
  const [devEmail, setDevEmail] = useState('cinephile@filmarena.app');

  const signIn = async (provider: Provider) => {
    setBusy(true);
    try {
      // Local dev uses the backend mock OAuth; the production redirect flow is wired by Lead Tech.
      const email = devEmail.trim() || `${provider}_player@mememasters.dev`;
      const uid = `dev-${provider}-${email.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      const res = await api.completeOAuthMock(provider, uid, email);
      await refreshAll();
      navigate(res.user.username ? '/' : '/account', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={s.screen}>
      <div className={s.topRow}>
        <Key variant="dark" size="sm" onClick={() => navigate('/welcome')} aria-label="Back">
          ◀
        </Key>
      </div>

      <div className={a.reels} aria-hidden="true">
        <span className={a.reel} />
        <span className={a.reel} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 className={[s.h1, s.left].join(' ')}>WELCOME BACK</h1>
        <p className={[s.body, s.left].join(' ')}>Connecte-toi au compte sur lequel ta vidéothèque est sauvegardée.</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {DEV && (
          <label className={s.devField}>
            Dev OAuth email
            <input type="email" value={devEmail} onChange={(e) => setDevEmail(e.target.value)} />
          </label>
        )}
        <Key variant="light" plain block disabled={busy} onClick={() => signIn('google')} icon={<OAuthMark letter="G" />}>
          Continue with Google
        </Key>
        <Key variant="navy" plain block disabled={busy} onClick={() => signIn('discord')} icon={<OAuthMark letter="D" />}>
          Continue with Discord
        </Key>
      </div>

      <div className={s.bottom} style={{ alignItems: 'center' }}>
        <TextLink to="/welcome">New here? Open your first pack</TextLink>
      </div>
    </div>
  );
}
