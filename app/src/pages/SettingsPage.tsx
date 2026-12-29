import React, { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import type { IslandAccessMode, IslandInvitationItem, UserPreferences } from '../api/types';
import { Key, KeyLink, LockIcon, ScreenHeader, SectionLabel, Sheet, TextButton, Toggle } from '../components/ui';
import { useApp } from '../context/AppContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { getPublicWebOrigin } from '../native/runtime';
import { shareOrCopyUrl } from '../native/share';
import { sound } from '../poc/sound.js';
import { APP_NAME } from '../i18n/fr';
import s from './SettingsPage.module.css';

type BooleanPrefKey = {
  [K in keyof UserPreferences]-?: UserPreferences[K] extends boolean ? K : never;
}[keyof UserPreferences];

interface ReferralStatus {
  referral_code: string;
  share_url: string;
  referred_by_user_id: string | null;
  rewarded_referrals: number;
  monthly_limit: number;
}

const DEV_TAPS = 7;

function firmwareText(taps: number): string {
  if (taps >= DEV_TAPS) return 'DEV MODE: JUST KIDDING';
  if (taps >= 3) {
    const left = DEV_TAPS - taps;
    return `${left} ${left === 1 ? 'TAP' : 'TAPS'} FROM DEV MODE`;
  }
  return 'FIRMWARE v1.0';
}

/** Switch that cannot be flipped yet (unlockable setting). */
function LockedSwitch({ label }: { label: string }) {
  return (
    <button type="button" role="switch" aria-checked="false" aria-disabled="true" aria-label={`${label}, locked`} className={s.lockedSwitch}>
      <span aria-hidden="true" className={s.lockedTrack}>
        <span className={s.lockedKnob}>
          <LockIcon size={11} />
        </span>
        <span className={s.lockedLed} />
      </span>
    </button>
  );
}

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, prefs, updatePrefs, logout, setUserDirect, showToast } = useApp();
  const pwa = usePwaInstall();
  const [pending, setPending] = useState<Partial<UserPreferences>>({});
  const [referrals, setReferrals] = useState<ReferralStatus | null>(null);
  const [fwTaps, setFwTaps] = useState(0);
  const [codeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [islandMode, setIslandMode] = useState<IslandAccessMode>('invite_only');
  const [islandInvites, setIslandInvites] = useState<IslandInvitationItem[]>([]);
  const [islandBusy, setIslandBusy] = useState(false);
  const codeTitleId = useId();
  const deleteTitleId = useId();

  const isGuest = !user || user.is_guest;
  const userId = user?.id;

  useEffect(() => {
    if (!userId || isGuest) return;
    api.getMyReferrals().then(setReferrals).catch(() => {});
    api
      .getMyIslandInvitations()
      .then((res) => {
        setIslandMode(res.island_access_mode);
        setIslandInvites(res.invitations);
      })
      .catch(() => {});
  }, [userId, isGuest]);

  if (!user) return null;

  const value = (k: BooleanPrefKey): boolean => Boolean(pending[k] ?? prefs[k]);

  const setPref = async (k: BooleanPrefKey, next: boolean) => {
    setPending((p) => ({ ...p, [k]: next }));
    try {
      if (k === 'notifications_enabled' && next && pwa.notificationPermission === 'default') {
        await pwa.requestNotificationPermission();
      }
      await updatePrefs({ [k]: next });
    } catch {
      showToast('NOT SAVED');
    } finally {
      setPending((p) => {
        const rest = { ...p };
        delete rest[k];
        return rest;
      });
    }
  };

  let notifHint: string | null = null;
  if (value('notifications_enabled')) {
    if (pwa.notificationPermission === 'denied') notifHint = 'Blocked in your browser settings.';
    else if (pwa.pushRequiresInstall) notifHint = `Ajoute ${APP_NAME} à ton écran d’accueil d’abord.`;
  }

  const quickUnlocked = prefs.fast_mode;

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/welcome', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const changeIslandMode = async (nextMode: IslandAccessMode) => {
    sound.click(1.0);
    const prev = islandMode;
    setIslandMode(nextMode);
    setIslandBusy(true);
    try {
      await api.updateMyIslandSettings(nextMode);
      showToast(
        nextMode === 'open'
          ? 'Ton île est ouverte aux visites.'
          : nextMode === 'club_only'
            ? 'Ton île est ouverte à ton Ciné-Club.'
            : 'Ton île est sur invitation uniquement.',
      );
    } catch {
      setIslandMode(prev);
      showToast('Réglage non enregistré');
    } finally {
      setIslandBusy(false);
    }
  };

  const createAndShareIslandInvite = async () => {
    if (!user.username) return;
    sound.click(1.05);
    setIslandBusy(true);
    try {
      const inv = await api.createMyIslandInvitation();
      setIslandInvites((prev) => [inv, ...prev]);
      const url = `${getPublicWebOrigin()}/ile/@${encodeURIComponent(user.username)}?code=${encodeURIComponent(inv.code)}`;
      const outcome = await shareOrCopyUrl({
        title: `Viens visiter l’île de @${user.username}`,
        url,
      });
      if (outcome === 'copied') showToast(`Lien d’invitation copié (${inv.code})`);
      else if (outcome === 'failed') showToast(`Code créé : ${inv.code}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invitation impossible');
    } finally {
      setIslandBusy(false);
    }
  };

  const shareExistingInvite = async (inv: IslandInvitationItem) => {
    if (!user.username) return;
    sound.click(1.0);
    const url = `${getPublicWebOrigin()}/ile/@${encodeURIComponent(user.username)}?code=${encodeURIComponent(inv.code)}`;
    const outcome = await shareOrCopyUrl({
      title: `Viens visiter l’île de @${user.username}`,
      url,
    });
    if (outcome === 'copied') showToast(`Lien copié (${inv.code})`);
    else if (outcome === 'failed') showToast(inv.code);
  };

  const revokeInvite = async (id: string) => {
    sound.click(0.95);
    setIslandBusy(true);
    try {
      await api.revokeMyIslandInvitation(id);
      setIslandInvites((prev) => prev.filter((x) => x.id !== id));
      showToast('Invitation révoquée');
    } catch {
      showToast('Impossible de révoquer');
    } finally {
      setIslandBusy(false);
    }
  };

  const invite = async () => {
    if (!referrals) return;
    sound.click(1.0);
    const outcome = await shareOrCopyUrl({
      title: APP_NAME,
      url: referrals.share_url,
    });
    if (outcome === 'copied') {
      showToast('LINK COPIED');
    } else if (outcome === 'failed') {
      showToast(referrals.share_url);
    }
  };

  const applyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (!clean || codeBusy) return;
    setCodeBusy(true);
    setCodeError(null);
    try {
      await api.applyReferral(clean);
      setCodeOpen(false);
      setCode('');
      showToast('CODE APPLIED');
      if (!isGuest) api.getMyReferrals().then(setReferrals).catch(() => {});
    } catch (err) {
      setCodeError(err instanceof Error ? err.message : 'CODE NOT VALID');
    } finally {
      setCodeBusy(false);
    }
  };

  const deleteData = async () => {
    setDeleting(true);
    try {
      await api.deleteAccount();
      setDeleteOpen(false);
      setUserDirect(null);
      navigate('/welcome', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'NOT DELETED');
    } finally {
      setDeleting(false);
    }
  };

  const canEnterCode = isGuest || (referrals !== null && !referrals.referred_by_user_id);
  const bonusCapped = referrals !== null && referrals.monthly_limit > 0 && referrals.rewarded_referrals >= referrals.monthly_limit;

  return (
    <div className={s.screen}>
      <ScreenHeader title="Paramètres" />

      <div className={s.body} style={{ paddingBottom: 92 }}>
        <section aria-labelledby="rg-sound" className={s.group}>
          <SectionLabel id="rg-sound">SOUND</SectionLabel>
          <ul className={s.rows}>
            <li className={s.row}>
              <span className={s.rowText}>
                <span className={s.rowLabel}>Sound effects</span>
              </span>
              <span className={s.switchSlot}>
                <Toggle label="Sound effects" checked={value('sound_enabled')} onChange={(v) => void setPref('sound_enabled', v)} />
              </span>
            </li>
          </ul>
        </section>

        <section aria-labelledby="rg-play" className={s.group}>
          <SectionLabel id="rg-play">GAMEPLAY</SectionLabel>
          <ul className={s.rows}>
            <li className={s.row}>
              <span className={s.rowText}>
                <span className={s.rowLabel}>
                  Quick mode
                  {!quickUnlocked && <span className={s.lockedTag}>LOCKED</span>}
                </span>
                <span className={s.rowHint}>Skip walkouts after 2 s.</span>
              </span>
              <span className={s.switchSlot}>
                {quickUnlocked ? (
                  <Toggle label="Quick mode" checked={value('fast_mode')} onChange={(v) => void setPref('fast_mode', v)} />
                ) : (
                  <LockedSwitch label="Quick mode" />
                )}
              </span>
            </li>
            <li className={s.row}>
              <span className={s.rowText}>
                <span className={s.rowLabel}>Reduce motion</span>
              </span>
              <span className={s.switchSlot}>
                <Toggle label="Reduce motion" checked={value('reduced_motion')} onChange={(v) => void setPref('reduced_motion', v)} />
              </span>
            </li>
          </ul>
        </section>

        <section aria-labelledby="rg-notif" className={s.group}>
          <SectionLabel id="rg-notif">NOTIFICATIONS</SectionLabel>
          <ul className={s.rows}>
            <li className={s.row}>
              <span className={s.rowText}>
                <span className={s.rowLabel}>Packs ready</span>
                {notifHint && <span className={s.rowHint}>{notifHint}</span>}
              </span>
              <span className={s.switchSlot}>
                <Toggle
                  label="Packs ready"
                  checked={value('notifications_enabled')}
                  onChange={(v) => void setPref('notifications_enabled', v)}
                />
              </span>
            </li>
          </ul>
        </section>

        <section aria-labelledby="rg-acc" className={s.group}>
          <SectionLabel id="rg-acc">ACCOUNT</SectionLabel>
          <div className={s.account}>
            {isGuest ? (
              <>
                <span className={s.rowText}>
                  <span className={s.rowLabel}>
                    <span aria-hidden="true" className={s.dotAmber} />
                    Not saved
                  </span>
                </span>
                <KeyLink to="/account" state={{ from: 'settings' }} variant="navy" size="md">
                  SAUVEGARDER MA VIDÉOTHÈQUE
                </KeyLink>
              </>
            ) : (
              <>
                <span className={s.rowText}>
                  <span className={s.rowLabel}>
                    <span aria-hidden="true" className={s.dotGreen} />
                    Saved
                  </span>
                  {user.username && <span className={s.accountLcd}>@{user.username}</span>}
                </span>
                <Key variant="dark" size="md" disabled={signingOut} onClick={() => void signOut()}>
                  SIGN OUT
                </Key>
              </>
            )}
          </div>

          {referrals && (
            <button type="button" className={s.invite} onClick={() => void invite()}>
              <span className={s.rowText}>
                <span className={s.inviteTitle}>Parrainer des amis ({referrals.rewarded_referrals}/{referrals.monthly_limit} ce mois)</span>
                <span className={s.inviteHint}>
                  {bonusCapped
                    ? 'Plafond mensuel de parrainage atteint.'
                    : 'Crédité dès que ton ami termine le tutoriel et lie son compte (+ bonus au 1er échange).'}
                </span>
              </span>
              <span className={s.code}>{referrals.referral_code}</span>
            </button>
          )}

          {canEnterCode && (
            <TextButton
              className={s.minorLink}
              onClick={() => {
                sound.click(1.0);
                setCodeError(null);
                setCodeOpen(true);
              }}
            >
              Saisir le code d&apos;un ami
            </TextButton>
          )}
        </section>

        {!isGuest && user.username && (
          <section aria-labelledby="rg-island" className={s.group}>
            <SectionLabel id="rg-island">MON ÎLE · VISITES</SectionLabel>
            <ul className={s.rows}>
              <li className={s.row}>
                <span className={s.rowText}>
                  <span className={s.rowLabel}>Accès à mon île</span>
                  <span className={s.rowHint}>
                    {islandMode === 'open'
                      ? 'Tous les joueurs connectés peuvent visiter.'
                      : islandMode === 'club_only'
                        ? 'Membres de ton Ciné-Club + invités.'
                        : 'Sur invitation uniquement (par défaut).'}
                  </span>
                </span>
                <select
                  aria-label="Accès à mon île"
                  value={islandMode}
                  disabled={islandBusy}
                  onChange={(e) => void changeIslandMode(e.target.value as IslandAccessMode)}
                  className={s.code}
                >
                  <option value="invite_only">Invitation</option>
                  <option value="club_only">Ciné-Club</option>
                  <option value="open">Ouverte</option>
                </select>
              </li>
            </ul>

            <button
              type="button"
              className={s.invite}
              disabled={islandBusy}
              onClick={() => void createAndShareIslandInvite()}
            >
              <span className={s.rowText}>
                <span className={s.inviteTitle}>Créer un lien d&apos;invitation</span>
                <span className={s.inviteHint}>
                  Génère un code partageable pour inviter un joueur sur ton île.
                </span>
              </span>
              <span className={s.code}>+ INVITER</span>
            </button>

            {islandInvites.length > 0 && (
              <ul className={s.rows}>
                {islandInvites.slice(0, 5).map((inv) => (
                  <li key={inv.id} className={s.row}>
                    <button
                      type="button"
                      className={s.rowText}
                      style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }}
                      onClick={() => void shareExistingInvite(inv)}
                    >
                      <span className={s.rowLabel}>
                        {inv.guest_username ? `Pour @${inv.guest_username}` : `Code ${inv.code}`}
                      </span>
                      <span className={s.rowHint}>
                        Toucher pour copier le lien · {inv.use_count} visite{inv.use_count > 1 ? 's' : ''}
                      </span>
                    </button>
                    <Key
                      variant="dark"
                      size="sm"
                      disabled={islandBusy}
                      onClick={() => void revokeInvite(inv.id)}
                    >
                      RÉVOQUER
                    </Key>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {user.role === 'admin' && (
          <KeyLink to="/admin/curation" variant="dark" size="sm" className={s.adminKey}>
            CURATION DECK
          </KeyLink>
        )}

        <section aria-labelledby="rg-credits" className={s.group}>
          <SectionLabel id="rg-credits">CRÉDITS &amp; DONNÉES</SectionLabel>
          <ul className={s.rows}>
            <li className={s.row}>
              <span className={s.rowText}>
                <span className={s.rowLabel}>Métadonnées &amp; affiches cinéma</span>
                <span className={s.rowHint}>
                  Ce produit utilise l&apos;API TMDB mais n&apos;est ni approuvé ni certifié par TMDB.
                </span>
              </span>
              <span className={s.code} aria-label="The Movie Database">
                TMDB
              </span>
            </li>
          </ul>
        </section>

        <div className={s.footer}>
          <button
            type="button"
            className={[s.firmware, fwTaps >= 3 ? s.firmwareHot : ''].join(' ')}
            aria-live="polite"
            onClick={() => {
              sound.click(fwTaps >= DEV_TAPS - 1 ? 1.3 : 1.0);
              setFwTaps((t) => Math.min(t + 1, DEV_TAPS));
            }}
          >
            {firmwareText(fwTaps)}
          </button>
        </div>

        <button
          type="button"
          className={s.danger}
          onClick={() => {
            sound.click(0.9);
            setDeleteOpen(true);
          }}
        >
          Delete my data
        </button>
      </div>

      <Sheet open={codeOpen} onClose={() => setCodeOpen(false)} labelledBy={codeTitleId}>
        <form className={s.sheetForm} onSubmit={applyCode}>
          <h2 id={codeTitleId} className={s.sheetTitle}>
            CODE DE PARRAINAGE
          </h2>
          <input
            className={s.codeInput}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\s/g, ''));
              setCodeError(null);
            }}
            aria-labelledby={codeTitleId}
            aria-invalid={codeError ? true : undefined}
            aria-describedby={codeError ? `${codeTitleId}-err` : undefined}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            maxLength={32}
          />
          {codeError && (
            <p id={`${codeTitleId}-err`} role="alert" className={s.codeError}>
              {codeError}
            </p>
          )}
          <Key type="submit" variant="alu" size="lg" block disabled={!code.trim() || codeBusy}>
            VALIDER
          </Key>
        </form>
      </Sheet>

      <Sheet open={deleteOpen} onClose={() => setDeleteOpen(false)} labelledBy={deleteTitleId}>
        <h2 id={deleteTitleId} className={s.sheetTitle}>
          DELETE MY DATA?
        </h2>
        <p className={s.sheetText}>Tes cassettes, Bobines et échanges seront définitivement supprimés.</p>
        <div className={s.sheetActions}>
          <Key variant="dark" size="lg" block autoFocus onClick={() => setDeleteOpen(false)}>
            CANCEL
          </Key>
          <Key variant="red" size="lg" block disabled={deleting} onClick={() => void deleteData()}>
            DELETE
          </Key>
        </div>
      </Sheet>
    </div>
  );
}
