// Lieu village (B3) : La vitrine (Suivi & validation d'une offre d'échange)
import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import type { TradeItem } from '../api/types';
import { ExemplarImpactCard } from '../components/ExemplarImpactCard';
import { rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { getPublicWebOrigin, isNativeCapacitor } from '../native/runtime';
import { shareOrCopyUrl } from '../native/share';
import { FR } from '../i18n/fr';
import { markVideothequeDirty } from '../state/playerDataStore';
import { sound } from '../poc/sound.js';
import { Bouton, Carte, Etiquette, LieuScreen, LigneCarte, Replique, Toast } from '../ui';
import { formatHms, secondsLeft, useNow } from './swapUtils';
import s from './V0Screens.module.css';

export function SwapLinkPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { user, refreshAll } = useApp();

  const [trade, setTrade] = useState<TradeItem | null>(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const afficherToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2600);
  };

  const charger = useCallback(async () => {
    try {
      const data = await api.getTradeByCode(code);
      setTrade(data);
      setIntrouvable(false);
    } catch {
      setIntrouvable(true);
    }
  }, [code]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const live = Boolean(trade && (trade.status === 'open' || trade.status === 'pending_confirm'));
  const now = useNow(1000, live);

  if (trade && user && trade.initiator_user_id !== user.id) {
    return <Navigate to={`/t/${trade.share_code}`} replace />;
  }

  const lienPartage = trade
    ? `${getPublicWebOrigin()}/t/${trade.share_code}`
    : '';

  const copierLien = async () => {
    if (!lienPartage) return;
    sound.click(1.06);
    if (isNativeCapacitor()) {
      const outcome = await shareOrCopyUrl({
        title: 'Échange de cassette · filmarena',
        url: lienPartage,
      });
      if (outcome === 'copied') afficherToast("Lien d'échange copié !");
      return;
    }
    try {
      await navigator.clipboard.writeText(lienPartage);
      afficherToast("Lien d'échange copié !");
    } catch {
      afficherToast(`Code : ${trade?.share_code}`);
    }
  };

  const validerEchange = async () => {
    if (!trade) return;
    setEnCours(true);
    setErreur(null);
    try {
      const next = await api.acceptTrade(trade.share_code);
      markVideothequeDirty();
      sound.click(1.1);
      setTrade(next);
      await refreshAll();
      afficherToast('Échange terminé ! Ta nouvelle cassette est dans ta Vidéothèque.');
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de valider cet échange.');
    } finally {
      setEnCours(false);
    }
  };

  const annulerEchange = async () => {
    if (!trade) return;
    setEnCours(true);
    setErreur(null);
    try {
      const next = await api.cancelTrade(trade.share_code);
      markVideothequeDirty();
      sound.click(1.0);
      setTrade(next);
      await refreshAll();
      afficherToast('Offre annulée : ta cassette est débloquée.');
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible d’annuler cette offre.');
    } finally {
      setEnCours(false);
    }
  };

  const restant = trade ? secondsLeft(trade.expires_at, now) : 0;

  return (
    <LieuScreen
      scene={
        <div className={s.bandeauSceneVideotheque}>
          <div>
            <span className={s.sceneTitre}>OFFRE D'ÉCHANGE · {code.toUpperCase()}</span>
            <div className={s.sceneSousTitre}>
              {trade
                ? trade.status === 'completed'
                  ? 'Échange terminé'
                  : trade.status === 'cancelled'
                    ? 'Échange annulé'
                    : trade.status === 'pending_confirm'
                      ? 'Contre-offre reçue · En attente de ta validation'
                      : `Rareté ${rarityName(trade.required_rarity)} · Expire dans ${formatHms(restant)}`
                : 'Chargement de l’offre…'}
            </div>
          </div>
          <Bouton variante="fantome" compact to="/swap">
            {FR.retour}
          </Bouton>
        </div>
      }
      panneau={
        <>
          <Toast message={toastMsg} />
          {erreur && <div className={s.alerteCarte}>{erreur}</div>}

          {introuvable ? (
            <Replique qui="staff" texte="Cette offre d’échange est introuvable ou expirée." />
          ) : !trade ? (
            <div className={s.centreVide}>Chargement de l’exemplaire…</div>
          ) : (
            <>
              <Carte
                categorie="LIEN À PARTAGER"
                action={
                  <Etiquette
                    ton={
                      trade.status === 'completed'
                        ? 'succes'
                        : trade.status === 'pending_confirm'
                          ? 'or'
                          : trade.status === 'cancelled' || trade.status === 'expired'
                            ? 'danger'
                            : 'accent'
                    }
                  >
                    {trade.status === 'completed'
                      ? 'Validé'
                      : trade.status === 'pending_confirm'
                        ? 'À confirmer'
                        : trade.status === 'cancelled'
                          ? 'Annulé'
                          : trade.status === 'expired'
                            ? 'Expiré'
                            : 'Ouvert'}
                  </Etiquette>
                }
              >
                <LigneCarte
                  libelle="Code d’échange"
                  valeur={<strong>{trade.share_code}</strong>}
                  sousTexte={lienPartage}
                />
                {trade.status === 'open' && (
                  <Bouton variante="secondaire" plein onClick={copierLien}>
                    <Copy size={14} aria-hidden="true" /> Copier le lien d’échange
                  </Bouton>
                )}
              </Carte>

              {trade.initiator_card && (
                <ExemplarImpactCard
                  card={trade.initiator_card}
                  categorie="TON EXEMPLAIRE PROPOSÉ"
                />
              )}

              {trade.recipient_card ? (
                <ExemplarImpactCard
                  card={trade.recipient_card}
                  categorie={
                    trade.recipient_username
                      ? `CONTRE-OFFRE DE @${trade.recipient_username}`
                      : 'CONTRE-OFFRE REÇUE'
                  }
                />
              ) : (
                trade.status === 'open' && (
                  <Replique
                    qui="staff"
                    texte={`Partage le code ${trade.share_code} à un ami pour recevoir une contre-offre ${rarityName(trade.required_rarity)}.`}
                  />
                )
              )}

              {trade.status === 'pending_confirm' && (
                <div className={s.grille2}>
                  <Bouton variante="principal" plein disabled={enCours} onClick={validerEchange}>
                    <Check size={15} aria-hidden="true" />{' '}
                    {enCours ? 'Validation…' : 'Accepter l’échange'}
                  </Bouton>
                  <Bouton variante="danger" plein disabled={enCours} onClick={annulerEchange}>
                    <X size={15} aria-hidden="true" /> Refuser
                  </Bouton>
                </div>
              )}

              {trade.status === 'open' && (
                <Bouton variante="danger" plein disabled={enCours} onClick={annulerEchange}>
                  <X size={15} aria-hidden="true" /> Annuler l’offre et débloquer la cassette
                </Bouton>
              )}

              {trade.status === 'completed' && trade.recipient_card && (
                <Bouton
                  variante="principal"
                  plein
                  onClick={() => navigate(`/tape/${trade.recipient_card?.id}`)}
                >
                  Voir la cassette reçue
                </Bouton>
              )}
            </>
          )}
        </>
      }
    />
  );
}
