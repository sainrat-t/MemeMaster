import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, QrCode, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/api';
import type { IslandDestination, IslandGuestCandidate, IslandInvitationItem } from '../../api/types';
import { useApp } from '../../context/AppContext';
import { nettoyerPseudoIle, urlVisiteIle, useVoyageIle } from '../../hooks/useVoyageIle';
import { getPublicWebOrigin } from '../../native/runtime';
import { sound } from '../../poc/sound.js';
import { Avatar } from '../../ui';
import { LigneJoueur } from '../floydbook/Acces';
import { BilletQr } from './BilletQr';
import { FeuilleBateau } from './FeuilleBateau';
import s from './FeuilleEmbarquement.module.css';

type Volet = 'partir' | 'inviter';
const VOLETS = [
  { value: 'partir', label: 'Partir' },
  { value: 'inviter', label: 'Inviter' },
] as const;

const jusquAu = (iso: string) => `Jusqu’au ${new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
const motErreur = (e: unknown, repli: string) => (e instanceof Error && e.message ? e.message : repli);

/** Chez Lazare : les îles où l'on peut aller, et qui l'on invite sur la sienne. */
export function FeuilleEmbarquement({ ouverte, onFermer }: { ouverte: boolean; onFermer: () => void }) {
  const [volet, setVolet] = useState<Volet>('partir');
  useEffect(() => {
    if (ouverte) setVolet('partir');
  }, [ouverte]);

  return (
    <FeuilleBateau ouverte={ouverte} onFermer={onFermer}>
      <div className={s.volets}>
        {VOLETS.map((v) => (
          <button
            key={v.value}
            type="button"
            className="ilec-chip"
            aria-pressed={volet === v.value}
            onClick={() => {
              sound.click(1.02);
              setVolet(v.value);
            }}
          >
            {v.label}
          </button>
        ))}
      </div>
      {ouverte && (volet === 'partir' ? <Partir onInviter={() => setVolet('inviter')} /> : <Inviter />)}
    </FeuilleBateau>
  );
}

function Partir({ onInviter }: { onInviter: () => void }) {
  const voyage = useVoyageIle();
  const navigate = useNavigate();
  const [iles, setIles] = useState<IslandDestination[] | null>(null);
  const [erreur, setErreur] = useState(false);

  const charger = useCallback(() => {
    setErreur(false);
    api.getIslandDestinations().then(setIles, () => setErreur(true));
  }, []);
  useEffect(charger, [charger]);

  if (erreur)
    return (
      <div className={s.vide}>
        <p>Impossible de lire la liste des îles.</p>
        <button type="button" className="ilec-btn ilec-btn--s" onClick={charger}>Réessayer</button>
      </div>
    );
  if (!iles) return <p className={s.vide} aria-busy="true">Chargement des îles…</p>;
  if (iles.length === 0)
    return (
      <div className={s.vide}>
        <p>Les îles de ton Ciné-Club s’affichent ici, avec celles où tu es invité.</p>
        <button type="button" className="ilec-btn ilec-btn--s ilec-btn--lagoon ilec-btn--block" onClick={() => navigate('/cinema')}>Ouvrir le Ciné-Club</button>
        <button type="button" className="ilec-btn ilec-btn--s ilec-btn--block" onClick={onInviter}>Inviter sur mon île</button>
      </div>
    );
  return (
    <div className={s.liste}>
      {iles.map((i) => (
        <LigneJoueur
          key={i.user_id}
          pseudo={i.username}
          avatar={i.avatar}
          libelle={`Embarquer pour l’île de @${i.username}`}
          onClick={() => {
            sound.click(1.08);
            voyage.visiter(i.username);
          }}
        >
          <span className="ilec-row__text">
            <span className={`ilec-row__title ${s.ligne}`}>{i.username}</span>
            <span className={`ilec-row__meta ${s.ligne}`}>
              {i.reason === 'club' ? 'Ciné-Club' : i.expires_at ? `Invitation · ${jusquAu(i.expires_at).toLowerCase()}` : 'Invitation'}
            </span>
          </span>
          <ChevronRight size={20} strokeWidth={3} aria-hidden="true" />
        </LigneJoueur>
      ))}
    </div>
  );
}

const RAISON = { club: 'Ciné-Club · vient sans invitation', invited: 'Déjà invité', today: 'Déjà invité aujourd’hui' } as const;
/** Un pseudo fait au moins trois lettres ; on vérifie une fois la frappe posée. */
const LETTRES_MIN = 3;
const PAUSE_MS = 300;

function Inviter() {
  const { user } = useApp();
  const [pseudo, setPseudo] = useState('');
  const [trouve, setTrouve] = useState<IslandGuestCandidate | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [invites, setInvites] = useState<IslandInvitationItem[]>([]);
  const [billet, setBillet] = useState(false);
  const net = nettoyerPseudoIle(pseudo);
  const lien = invites.find((i) => !i.guest_user_id);

  useEffect(() => {
    let actif = true;
    api.getMyIslandInvitations().then((r) => actif && setInvites(r.invitations), () => undefined);
    return () => {
      actif = false;
    };
  }, []);

  useEffect(() => {
    setTrouve(null);
    if (net.length < LETTRES_MIN) return;
    let actif = true;
    const id = window.setTimeout(() => {
      api.findIslandGuest(net).then(
        (j) => actif && setTrouve(j),
        () => actif && setErreur('La recherche n’a pas marché. Réessaie.'),
      );
    }, PAUSE_MS);
    return () => {
      actif = false;
      window.clearTimeout(id);
    };
  }, [net]);

  const inviter = async (qui: IslandGuestCandidate) => {
    if (occupe || qui.access) return;
    setOccupe(true);
    setErreur(null);
    try {
      const inv = await api.createMyIslandInvitation({ guest_username: qui.username });
      sound.click(1.08);
      setInvites((l) => [inv, ...l]);
      setPseudo('');
      setEnvoye(qui.username);
    } catch (err) {
      setErreur(motErreur(err, 'L’invitation n’est pas partie. Réessaie.'));
    } finally {
      setOccupe(false);
    }
  };

  /** « Entrée » sur un pseudo que personne ne porte : on le dit. Pendant la frappe, rien ne s'affiche. */
  const chercher = async () => {
    try {
      const j = await api.findIslandGuest(net);
      setTrouve(j);
      if (!j) setErreur(`Personne ne s’appelle @${net}. Vérifie son pseudo exact.`);
    } catch {
      setErreur('La recherche n’a pas marché. Réessaie.');
    }
  };

  /** Un seul lien à la fois : rouvrir le billet montre le même. */
  const ouvrirBillet = async () => {
    if (occupe) return;
    sound.click(1.04);
    setErreur(null);
    setEnvoye(null);
    if (lien) {
      setBillet(true);
      return;
    }
    setOccupe(true);
    try {
      const cree = await api.createMyIslandInvitation();
      setInvites((l) => [cree, ...l]);
      setBillet(true);
    } catch (err) {
      setErreur(motErreur(err, 'Le lien n’est pas prêt. Réessaie.'));
    } finally {
      setOccupe(false);
    }
  };

  const annuler = async (inv: IslandInvitationItem) => {
    sound.click(0.95);
    setEnvoye(null);
    try {
      await api.revokeMyIslandInvitation(inv.id);
      setInvites((l) => l.filter((x) => x.id !== inv.id));
      if (!inv.guest_user_id) setBillet(false);
    } catch (err) {
      setErreur(motErreur(err, 'L’invitation n’est pas annulée. Réessaie.'));
    }
  };

  if (billet && lien && user?.username)
    return (
      <>
        <div className={s.retour}>
          <button type="button" className="ilec-back" aria-label="Revenir aux invitations" onClick={() => setBillet(false)}>
            <ArrowLeft size={20} strokeWidth={3} aria-hidden="true" />
          </button>
          <h3 className={s.titreBillet}>Billet pour ton île</h3>
        </div>
        {erreur && <p className={s.message} role="alert">{erreur}</p>}
        <BilletQr
          titre={`Viens visiter l’île de @${user.username}`}
          url={`${getPublicWebOrigin()}${urlVisiteIle(user.username, lien.code)}`}
          validite={lien.expires_at && `Valable ${jusquAu(lien.expires_at).toLowerCase()}`}
          onAnnuler={() => void annuler(lien)}
        />
      </>
    );

  const nominatives = invites.filter((i) => i.guest_user_id);
  return (
    <>
      <form
        className={s.formulaire}
        onSubmit={(e) => {
          e.preventDefault();
          if (trouve) void inviter(trouve);
          else if (net) void chercher();
        }}
      >
        <label className={s.champ}>
          Pseudo
          <input
            className={s.saisie}
            value={pseudo}
            maxLength={33}
            placeholder="Son pseudo exact"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            onChange={(e) => {
              setPseudo(e.target.value);
              setErreur(null);
              setEnvoye(null);
            }}
          />
        </label>
        {erreur && <p className={s.message} role="alert">{erreur}</p>}
        {envoye && <p className={s.message} role="status">Lazare a mis ton billet dans le Courrier de @{envoye}.</p>}
      </form>
      {trouve && (
        <div className="ilec-row">
          <Avatar playerId={trouve.user_id} pseudo={trouve.username} avatar={trouve.avatar} />
          <span className="ilec-row__text">
            <span className={`ilec-row__title ${s.ligne}`}>{trouve.username}</span>
            {trouve.access && <span className="ilec-row__meta">{RAISON[trouve.access]}</span>}
          </span>
          {!trouve.access && (
            <button type="button" className="ilec-btn ilec-btn--s ilec-btn--lagoon" aria-label={`Inviter @${trouve.username}`} disabled={occupe} onClick={() => void inviter(trouve)}>Inviter</button>
          )}
        </div>
      )}
      {!trouve && (
        <button type="button" className={`ilec-chip ${s.lien}`} disabled={occupe} onClick={() => void ouvrirBillet()}>
          <QrCode size={20} strokeWidth={2.5} aria-hidden="true" />
          Inviter avec un QR code ou un lien
        </button>
      )}
      {!trouve && nominatives.length > 0 && (
        <div className={s.liste}>
          {nominatives.map((inv) => (
            <div key={inv.id} className="ilec-row">
              <span className="ilec-row__text">
                <span className={`ilec-row__title ${s.ligne}`}>@{inv.guest_username}</span>
                {inv.expires_at && <span className={`ilec-row__meta ${s.ligne}`}>{jusquAu(inv.expires_at)}</span>}
              </span>
              <button type="button" className="ilec-chip ilec-chip--icon" aria-label={`Annuler l’invitation de @${inv.guest_username}`} onClick={() => void annuler(inv)}>
                <X size={18} strokeWidth={3} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
