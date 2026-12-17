import React, { useId, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, ChevronRight, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { AccountFlow } from '../components/ui/onboarding/AccountFlow';
import s from '../components/ui/onboarding/AccountFlow.module.css';
import { useApp } from '../context/AppContext';
import { getBobyPortraitUrl } from '../poc/scene/village/portraitRenderer.js';
import { sound } from '../poc/sound.js';
import { Bouton } from '../ui';

/** /account (création de compte guidée par Boby) et /account?mode=signin (connexion). */
export function AccountPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user } = useApp();
  const [arrivedSaved] = useState(() => Boolean(user && !user.is_guest && user.username));

  if (params.get('mode') === 'signin') return <SignInView />;
  if (arrivedSaved) return <Navigate to="/me" replace />;

  const leave = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/', { replace: true });
  };

  return <AccountFlow onDone={leave} />;
}

/** Connexion moderne pour un exploitant de retour, guidée par Boby. */
function SignInView() {
  const navigate = useNavigate();
  const { refreshAll, showToast } = useApp();
  const emailId = useId();
  const pwdId = useId();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const bobyPortrait = useMemo(
    () => getBobyPortraitUrl(error ? 'calcul' : 'accueil'),
    [error],
  );

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) {
      setError('Saisis ton email et ton mot de passe.');
      return;
    }
    setBusy(true);
    setError(null);
    sound.click(1.06);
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
    <div className={s.viewport}>
      <div className={s.heroStrip}>
        <img
          src="/scenes/tuto-boby-1-cinema.jpg"
          alt="Boby devant le cinéma"
          className={s.heroImg}
          draggable={false}
        />
        <div className={s.heroScrim} aria-hidden="true" />
        <div className={s.topBar}>
          <div className={s.topBarLeft}>
            <button
              type="button"
              className={s.iconBackBtn}
              onClick={() => {
                sound.click(0.95);
                navigate('/welcome');
              }}
              aria-label="Retour à l’accueil"
            >
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
            <span className={s.stepBadge}>CONNEXION</span>
          </div>
        </div>
      </div>

      <main className={s.main}>
        <aside className={s.bobyCoach} aria-live="polite">
          <div className={s.bobyAvatarWrap}>
            {bobyPortrait ? (
              <img src={bobyPortrait} alt="Boby" className={s.bobyAvatarImg} />
            ) : (
              <span className={s.bobyAvatarFallback}>B</span>
            )}
          </div>
          <div className={s.bobySpeech}>
            <span className={s.bobyTag}>
              <Sparkles size={11} aria-hidden="true" />
              BOBY · BON RETOUR
            </span>
            <p className={s.bobyText}>
              {error
                ? 'Hmm, je ne reconnais pas ces identifiants. Vérifie ton email et ton mot de passe !'
                : 'Content de te revoir ! Entre tes identifiants pour rouvrir ton cinéma et retrouver tes cassettes.'}
            </p>
          </div>
        </aside>

        <form className={s.stepCard} onSubmit={(e) => void handleSignIn(e)} noValidate>
          <div className={s.stepHeader}>
            <h1 className={s.stepTitle}>Bon retour au cinéma</h1>
            <p className={s.stepSub}>Connecte-toi pour retrouver ta vidéothèque et tes salles.</p>
          </div>

          <div className={s.fieldBlock}>
            <label htmlFor={emailId} className={s.fieldLabel}>
              Adresse email
            </label>
            <div className={s.inputShell}>
              <Mail size={18} className={s.inputIcon} aria-hidden="true" />
              <input
                id={emailId}
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                enterKeyHint="next"
                required
                placeholder="prenom@exemple.fr"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                className={s.textInput}
                disabled={busy}
              />
            </div>
          </div>

          <div className={s.fieldBlock}>
            <label htmlFor={pwdId} className={s.fieldLabel}>
              Mot de passe
            </label>
            <div className={s.inputShell}>
              <Lock size={18} className={s.inputIcon} aria-hidden="true" />
              <input
                id={pwdId}
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                enterKeyHint="done"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                className={s.textInput}
                disabled={busy}
              />
              <button
                type="button"
                className={s.togglePwdBtn}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <p className={s.errorBanner} role="alert">
              <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </p>
          )}

          <div className={s.actionsStack}>
            <Bouton
              type="submit"
              variante="principal"
              plein
              disabled={busy || !email.trim() || !password}
            >
              {busy ? 'Connexion…' : 'Se connecter'}
              {!busy && <ChevronRight size={17} aria-hidden="true" />}
            </Bouton>
          </div>
        </form>

        <p className={s.footerSwitch}>
          Nouveau ici ?{' '}
          <Link to="/welcome" className={s.footerSwitchLink}>
            Rejoins Boby et ouvre ton premier pack
          </Link>
        </p>
      </main>
    </div>
  );
}
