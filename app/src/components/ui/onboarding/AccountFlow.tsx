import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChevronRight,
  Dices,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../../../api/api';
import { useApp } from '../../../context/AppContext';
import { getBobyPortraitUrl, type BobyExpression } from '../../../poc/scene/village/portraitRenderer.js';
import { sound } from '../../../poc/sound.js';
import { Bouton } from '../../../ui';
import { trackEvent } from '../../../utils/analytics';
import s from './AccountFlow.module.css';

const NAME_MIN = 3;
const NAME_MAX = 15;

const CINEMA_LEXICON = [
  'cine_royal',
  'pellicule_or',
  'bobine_boss',
  'grand_ecran',
  'clap_final',
  'salle_obscure',
  'etoile_35mm',
  'popcorn_pro',
  'seance_minuit',
  'premier_rang',
  'palme_dor',
  'ticket_dor',
  'box_office',
  'nuit_blanche',
  'projecteur_x',
  'chef_operateur',
];

const RESERVED_HANDLES: Record<string, string> = {
  admin: 'Bien essayé ! Celui-là est réservé.',
  filmarena: 'C’est le nom de notre cinéma !',
  boby: 'Hé, c’est déjà mon prénom !',
};

type NameStatus = 'empty' | 'short' | 'chars' | 'reserved' | 'checking' | 'free' | 'taken';
type AccountStep = 'username' | 'credentials' | 'done';

function localNameStatus(name: string): NameStatus | null {
  if (!name) return 'empty';
  if (name.length < NAME_MIN) return 'short';
  if (!/^[a-z0-9_]+$/.test(name)) return 'chars';
  if (RESERVED_HANDLES[name]) return 'reserved';
  return null;
}

function buildSuggestions(name: string): string[] {
  const base = name.slice(0, NAME_MAX - 3);
  const n = String(10 + Math.floor(Math.random() * 89));
  return [
    `${base}_${n}`,
    `${base.slice(0, NAME_MAX - 2)}_x`,
    `le_${base}`.slice(0, NAME_MAX),
  ];
}

function isValidEmail(raw: string): boolean {
  const v = raw.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

function passwordStrength(pwd: string): 0 | 1 | 2 | 3 {
  if (!pwd) return 0;
  if (pwd.length < 8) return 1;
  const hasLetters = /[a-zA-Z]/.test(pwd);
  const hasDigitsOrSymbols = /[0-9!@#$%^&*(),.?":{}|<>_\-+]/.test(pwd);
  if (pwd.length >= 10 && hasLetters && hasDigitsOrSymbols) return 3;
  return 2;
}

export interface AccountFlowProps {
  /** Étiquette optionnelle en haut (ex. depuis le tutoriel). */
  stepChip?: React.ReactNode;
  /** Libellé du bouton secondaire "Plus tard". */
  laterLabel?: string;
  /** Libellé du bouton final après sauvegarde. */
  doneLabel?: string;
  /** Appelé quand le joueur a fini (compte sauvegardé ou "Plus tard"). */
  onDone: (saved: boolean) => void;
}

/**
 * Parcours moderne de création de compte en 2 étapes guidé par Boby :
 *  1. Choix du pseudo (dispo en direct, dé cinéma, suggestions si pris)
 *  2. Email + mot de passe (validation fluide, œil afficher/masquer, force)
 *  3. Pass Co-Fondateur confirmé
 */
export function AccountFlow({
  stepChip,
  laterLabel = 'Plus tard',
  doneLabel = 'Ouvrir mon cinéma',
  onDone,
}: AccountFlowProps) {
  const { user, refreshAll, showToast } = useApp();
  const pseudoId = useId();
  const emailId = useId();
  const pwdId = useId();

  const needsAccount = Boolean(!user || user.is_guest);

  const [step, setStep] = useState<AccountStep>('username');
  const [name, setName] = useState(() => (user?.username || '').toLowerCase());
  const [nameStatus, setNameStatus] = useState<NameStatus>('empty');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tapes, setTapes] = useState<number | null>(null);

  const reqIdRef = useRef(0);

  useEffect(() => {
    api
      .getInventoryStats()
      .then((st) => setTapes(st.total_cards))
      .catch(() => setTapes(null));
  }, []);

  // Vérification en direct de la disponibilité du pseudo
  useEffect(() => {
    const local = localNameStatus(name);
    setSuggestions([]);
    if (local) {
      setNameStatus(local);
      return;
    }
    setNameStatus('checking');
    const id = ++reqIdRef.current;
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.checkUsernameAvailable(name);
        if (id !== reqIdRef.current) return;
        if (res.available) {
          setNameStatus('free');
          return;
        }
        setNameStatus('taken');
        const free: string[] = [];
        for (const candidate of buildSuggestions(name)) {
          try {
            const r = await api.checkUsernameAvailable(candidate);
            if (r.available) free.push(candidate);
          } catch {
            // ignore suggestion error
          }
        }
        if (id === reqIdRef.current) setSuggestions(free);
      } catch {
        if (id === reqIdRef.current) setNameStatus('free');
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [name]);

  const emailOk = isValidEmail(email);
  const pwdOk = password.length >= 8;
  const pwdScore = passwordStrength(password);

  // Expression & réplique dynamiques de Boby selon l'étape et l'état de saisie
  const bobyState = useMemo<{ expression: BobyExpression; text: string }>(() => {
    if (step === 'done') {
      return {
        expression: 'fier',
        text: `Bienvenue officiellement au générique, @${name} ! Ton cinéma et ta vidéothèque sont maintenant en sécurité.`,
      };
    }

    if (step === 'username') {
      if (nameStatus === 'free') {
        return {
          expression: 'fier',
          text: `« @${name} » est libre ! Ça sonne déjà comme un grand nom du box-office. On le grave sur ta façade ?`,
        };
      }
      if (nameStatus === 'taken') {
        return {
          expression: 'calcul',
          text: 'Oups, un autre exploitant utilise déjà ce pseudo ! Pioche une idée juste dessous ou lance le dé.',
        };
      }
      if (nameStatus === 'reserved') {
        return {
          expression: 'calcul',
          text: RESERVED_HANDLES[name] || 'Ce pseudo est réservé, essaies-en un autre !',
        };
      }
      if (nameStatus === 'chars') {
        return {
          expression: 'calcul',
          text: 'Utilise uniquement des lettres minuscules, des chiffres ou le tiret bas (_).',
        };
      }
      if (nameStatus === 'short') {
        return {
          expression: 'accueil',
          text: `Encore ${NAME_MIN - name.length} caractère${NAME_MIN - name.length > 1 ? 's' : ''} minimum pour valider ton nom d’exploitant !`,
        };
      }
      if (nameStatus === 'checking') {
        return {
          expression: 'calcul',
          text: 'Je regarde dans le registre du village si ce pseudo est disponible…',
        };
      }
      return {
        expression: 'accueil',
        text: 'D’abord, comment dois-je inscrire ton nom sur le fronton de notre cinéma ? Choisis ton pseudo !',
      };
    }

    // Étape 2 : Email + mot de passe
    if (error) {
      return {
        expression: 'calcul',
        text: 'Hmm, on dirait qu’il y a un petit souci avec ces identifiants. Vérifie et réessaie !',
      };
    }
    if (emailOk && pwdOk) {
      return {
        expression: 'fier',
        text: `Tout est prêt, @${name} ! Un dernier clic et ton cinéma est sauvegardé sur tous tes appareils.`,
      };
    }
    if (emailOk && password.length > 0 && !pwdOk) {
      return {
        expression: 'calcul',
        text: `Presque ! Il faut encore ${8 - password.length} caractère${8 - password.length > 1 ? 's' : ''} pour un mot de passe bien solide.`,
      };
    }
    return {
      expression: 'accueil',
      text: `Super choix, @${name} ! Maintenant, laisse-moi ton email et un mot de passe secret pour protéger ton compte.`,
    };
  }, [step, name, nameStatus, error, emailOk, pwdOk, password.length]);

  const bobyPortrait = useMemo(
    () => getBobyPortraitUrl(bobyState.expression),
    [bobyState.expression],
  );

  const handleRollDice = () => {
    sound.click(1.08);
    const pool = CINEMA_LEXICON.filter((n) => n !== name);
    const picked = pool[Math.floor(Math.random() * pool.length)] || CINEMA_LEXICON[0];
    setName(picked);
  };

  const handleContinueFromUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nameStatus !== 'free' || busy) return;
    sound.click(1.06);
    setError(null);

    if (!needsAccount) {
      setBusy(true);
      try {
        await api.setUsername(name.trim());
        await refreshAll();
        setStep('done');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Impossible d’enregistrer ce pseudo';
        setError(msg);
        showToast(msg);
      } finally {
        setBusy(false);
      }
      return;
    }

    setStep('credentials');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!emailOk) {
      setError('Saisis une adresse email valide.');
      return;
    }
    if (!pwdOk) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    setBusy(true);
    setError(null);
    sound.click(1.06);
    try {
      await api.registerWithEmail({
        email: email.trim(),
        password,
        username: name.trim(),
      });
      await refreshAll();
      trackEvent('account_created', { provider: 'email', stage: 'j0' });
      setStep('done');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible de créer le compte';
      setError(msg);
      showToast(msg);
    } finally {
      setBusy(false);
    }
  };

  const totalSteps = needsAccount ? 2 : 1;
  const activeStepNumber = step === 'username' ? 1 : 2;

  return (
    <div className={s.viewport}>
      <div className={s.heroStrip}>
        <img
          src="/scenes/tuto-boby-4-contrat.jpg"
          alt="Boby au guichet du cinéma"
          className={s.heroImg}
          draggable={false}
        />
        <div className={s.heroScrim} aria-hidden="true" />

        <div className={s.topBar}>
          <div className={s.topBarLeft}>
            {step === 'credentials' && (
              <button
                type="button"
                className={s.iconBackBtn}
                onClick={() => {
                  sound.click(0.96);
                  setError(null);
                  setStep('username');
                }}
                aria-label="Revenir au choix du pseudo"
              >
                <ArrowLeft size={18} aria-hidden="true" />
              </button>
            )}
            {stepChip ?? (
              <span className={s.stepBadge}>
                {step === 'done'
                  ? 'PASS ACTIVÉ'
                  : `COMPTE · ÉTAPE ${activeStepNumber}/${totalSteps}`}
              </span>
            )}
          </div>

          {step !== 'done' && (
            <button
              type="button"
              className={s.skipLink}
              onClick={() => {
                sound.click(0.95);
                onDone(false);
              }}
            >
              {laterLabel}
            </button>
          )}
        </div>
      </div>

      <main className={s.main}>
        {step !== 'done' && needsAccount && (
          <div
            className={s.progressWrap}
            role="progressbar"
            aria-label="Progression de la création de compte"
            aria-valuemin={1}
            aria-valuemax={2}
            aria-valuenow={activeStepNumber}
          >
            <span className={s.progressSeg}>
              <span className={`${s.progressFill} ${s.progressFillActive}`} />
            </span>
            <span className={s.progressSeg}>
              <span
                className={`${s.progressFill} ${step === 'credentials' ? s.progressFillActive : ''}`}
              />
            </span>
          </div>
        )}

        {/* Compagnon Boby interactif */}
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
              BOBY · TON GUIDE
            </span>
            <p className={s.bobyText}>{bobyState.text}</p>
          </div>
        </aside>

        {/* ÉTAPE 1 : CHOIX DU PSEUDO */}
        {step === 'username' && (
          <form
            key="step-username"
            className={s.stepCard}
            onSubmit={(e) => void handleContinueFromUsername(e)}
            noValidate
          >
            <div className={s.stepHeader}>
              <h1 className={s.stepTitle}>Choisis ton pseudo</h1>
              <p className={s.stepSub}>
                C’est le nom visible par tes amis dans les classements, les échanges et le Ciné-Club.
              </p>
            </div>

            <div className={s.fieldBlock}>
              <div className={s.fieldLabelRow}>
                <label htmlFor={pseudoId} className={s.fieldLabel}>
                  Nom d’exploitant
                </label>
                <span className={s.charCounter}>
                  {name.length}/{NAME_MAX}
                </span>
              </div>

              <div
                className={[
                  s.inputShell,
                  nameStatus === 'free' ? s.inputShellValid : '',
                  nameStatus === 'taken' || nameStatus === 'chars' || nameStatus === 'reserved'
                    ? s.inputShellError
                    : '',
                ].join(' ')}
              >
                <span className={s.inputPrefix} aria-hidden="true">
                  @
                </span>
                <input
                  id={pseudoId}
                  type="text"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  maxLength={NAME_MAX}
                  placeholder="ex. cine_royal"
                  value={name}
                  onChange={(e) =>
                    setName(e.target.value.toLowerCase().replace(/\s/g, '').slice(0, NAME_MAX))
                  }
                  className={`${s.textInput} ${s.pseudoInput}`}
                  aria-invalid={
                    nameStatus === 'taken' || nameStatus === 'chars' || nameStatus === 'reserved'
                  }
                  disabled={busy}
                />
                {nameStatus === 'checking' && (
                  <Loader2 size={18} className={s.inputIcon} aria-hidden="true" />
                )}
                {nameStatus === 'free' && (
                  <Check size={18} style={{ color: 'var(--success)' }} aria-hidden="true" />
                )}
              </div>

              <div className={s.statusRow}>
                <span
                  role="status"
                  className={[
                    s.statusPill,
                    nameStatus === 'free' ? s.statusPillOk : '',
                    nameStatus === 'taken' || nameStatus === 'chars' || nameStatus === 'reserved'
                      ? s.statusPillErr
                      : '',
                  ].join(' ')}
                >
                  {nameStatus === 'empty' && '3 à 15 caractères (a-z, 0-9, _)'}
                  {nameStatus === 'short' && `Minimum ${NAME_MIN} caractères`}
                  {nameStatus === 'chars' && 'Lettres, chiffres et _ uniquement'}
                  {nameStatus === 'reserved' && 'Pseudo réservé'}
                  {nameStatus === 'checking' && 'Vérification…'}
                  {nameStatus === 'free' && 'Disponible !'}
                  {nameStatus === 'taken' && 'Déjà pris'}
                </span>

                <button
                  type="button"
                  className={s.diceBtn}
                  onClick={handleRollDice}
                  disabled={busy}
                >
                  <Dices size={14} aria-hidden="true" />
                  Idée au hasard
                </button>
              </div>
            </div>

            {nameStatus === 'taken' && suggestions.length > 0 && (
              <div className={s.suggestionsBox}>
                <span className={s.suggestionsLabel}>Disponibles tout de suite :</span>
                <div className={s.suggestionsRow}>
                  {suggestions.map((candidate) => (
                    <button
                      key={candidate}
                      type="button"
                      className={s.suggestionChip}
                      onClick={() => {
                        sound.click(1.04);
                        setName(candidate);
                      }}
                    >
                      @{candidate}
                    </button>
                  ))}
                </div>
              </div>
            )}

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
                disabled={nameStatus !== 'free' || busy}
              >
                {busy
                  ? 'Enregistrement…'
                  : needsAccount
                    ? 'Continuer avec ce pseudo'
                    : 'Valider mon pseudo'}
                {!busy && <ChevronRight size={17} aria-hidden="true" />}
              </Bouton>
            </div>
          </form>
        )}

        {/* ÉTAPE 2 : EMAIL & MOT DE PASSE */}
        {step === 'credentials' && (
          <form
            key="step-credentials"
            className={s.stepCard}
            onSubmit={(e) => void handleRegister(e)}
            noValidate
          >
            <div className={s.chosenHandleBar}>
              <div className={s.chosenHandleLeft}>
                <span className={s.chosenHandleBadge} aria-hidden="true">
                  <Check size={15} />
                </span>
                <span className={s.chosenHandleName}>@{name}</span>
              </div>
              <button
                type="button"
                className={s.changeHandleBtn}
                onClick={() => {
                  sound.click(0.95);
                  setError(null);
                  setStep('username');
                }}
              >
                Modifier
              </button>
            </div>

            <div className={s.stepHeader}>
              <h1 className={s.stepTitle}>Sécurise ton cinéma</h1>
              <p className={s.stepSub}>
                {tapes
                  ? `Tes ${tapes} cassettes et ta programmation seront liées à ce compte.`
                  : 'Retrouve ta vidéothèque et ta programmation sur tous tes appareils.'}
              </p>
            </div>

            <div className={s.fieldBlock}>
              <label htmlFor={emailId} className={s.fieldLabel}>
                Adresse email
              </label>
              <div className={[s.inputShell, emailOk ? s.inputShellValid : ''].join(' ')}>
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
                {emailOk && (
                  <Check size={17} style={{ color: 'var(--success)' }} aria-hidden="true" />
                )}
              </div>
            </div>

            <div className={s.fieldBlock}>
              <label htmlFor={pwdId} className={s.fieldLabel}>
                Mot de passe
              </label>
              <div className={[s.inputShell, pwdOk ? s.inputShellValid : ''].join(' ')}>
                <Lock size={18} className={s.inputIcon} aria-hidden="true" />
                <input
                  id={pwdId}
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="new-password"
                  enterKeyHint="done"
                  minLength={8}
                  required
                  placeholder="8 caractères minimum"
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

              <div className={s.pwdHints}>
                <div className={s.strengthBar} aria-hidden="true">
                  <span
                    className={[
                      s.strengthSeg,
                      pwdScore === 1
                        ? s.strengthWeak
                        : pwdScore === 2
                          ? s.strengthMid
                          : pwdScore === 3
                            ? s.strengthStrong
                            : '',
                    ].join(' ')}
                  />
                  <span
                    className={[
                      s.strengthSeg,
                      pwdScore === 2 ? s.strengthMid : pwdScore === 3 ? s.strengthStrong : '',
                    ].join(' ')}
                  />
                  <span
                    className={[s.strengthSeg, pwdScore === 3 ? s.strengthStrong : ''].join(' ')}
                  />
                </div>
                <div className={s.pwdRuleRow}>
                  <span className={pwdOk ? s.pwdRuleOk : undefined}>
                    {pwdOk && <Check size={13} aria-hidden="true" />}8 caractères minimum
                  </span>
                  <span>
                    {pwdScore === 3 ? 'Très solide' : pwdScore === 2 ? 'Correct' : ''}
                  </span>
                </div>
              </div>
            </div>

            <div className={s.perksRow} aria-label="Avantages débloqués">
              <span className={s.perkPill}>
                <ArrowLeftRight size={13} className={s.perkIcon} aria-hidden="true" />
                Échanges 1v1
              </span>
              <span className={s.perkPill}>
                <Users size={13} className={s.perkIcon} aria-hidden="true" />
                Ciné-Club
              </span>
              <span className={s.perkPill}>
                <ShieldCheck size={13} className={s.perkIcon} aria-hidden="true" />
                Sauvegarde cloud
              </span>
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
                disabled={busy || !emailOk || !pwdOk}
              >
                {busy ? 'Création du compte…' : 'Créer mon compte'}
                {!busy && <ChevronRight size={17} aria-hidden="true" />}
              </Bouton>
            </div>
          </form>
        )}

        {/* ÉTAPE 3 : CONFIRMATION / PASS CO-FONDATEUR */}
        {step === 'done' && (
          <div key="step-done" className={s.stepCard}>
            <div className={s.founderPass}>
              <span className={s.passEyebrow}>
                <Sparkles size={12} aria-hidden="true" />
                PASS CO-FONDATEUR ACTIVÉ
              </span>
              <div className={s.passHandle}>@{name}</div>
              <p className={s.passMeta}>
                {tapes
                  ? `${tapes} cassette${tapes > 1 ? 's' : ''} sauvegardée${tapes > 1 ? 's' : ''} dans ta vidéothèque`
                  : 'Ta vidéothèque est maintenant liée à ton compte'}
              </p>
              <div className={s.passBadges}>
                <span className={s.passBadge}>
                  <Check size={13} aria-hidden="true" />
                  Échanges actifs
                </span>
                <span className={s.passBadge}>
                  <Check size={13} aria-hidden="true" />
                  Ciné-Club prêt
                </span>
              </div>
            </div>

            <Bouton
              variante="principal"
              plein
              onClick={() => {
                sound.click(1.06);
                onDone(true);
              }}
            >
              {doneLabel}
              <ChevronRight size={17} aria-hidden="true" />
            </Bouton>
          </div>
        )}
      </main>
    </div>
  );
}
