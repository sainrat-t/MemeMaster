// Lieu village (B3) : La vitrine (Réception d'un lien d'échange /t/:code)
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Lock } from 'lucide-react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity } from '../api/cardMapper';
import type { TradeItem, UserCard } from '../api/types';
import { ExemplarImpactCard, isCardFrozenInProgrammation } from '../components/ExemplarImpactCard';
import { GuestLockWall } from '../components/GuestLockWall';
import { rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { FR } from '../i18n/fr';
import { markVideothequeDirty } from '../state/playerDataStore';
import { sound } from '../poc/sound.js';
import { Bouton, Carte, Etiquette, LieuScreen, LigneCarte, Replique, Toast } from '../ui';
import { cfgNum, formatHms, secondsLeft, useNow } from './swapUtils';
import s from './V0Screens.module.css';

export function SwapReceivedPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const { user, config, refreshAll } = useApp();
  const isMember = Boolean(user && !user.is_guest);

  const [trade, setTrade] = useState<TradeItem | null>(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [inventory, setInventory] = useState<UserCard[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const chargerOffre = useCallback(async () => {
    try {
      const data = await api.getTradeByCode(code);
      setTrade(data);
      setIntrouvable(false);
    } catch {
      setIntrouvable(true);
    }
  }, [code]);

  useEffect(() => {
    void chargerOffre();
  }, [chargerOffre]);

  useEffect(() => {
    if (!isMember) return;
    api
      .getAllInventory()
      .then((cards) => setInventory(cards.filter((c) => !c.is_recycled && !c.locked_by_trade_id)))
      .catch(() => setInventory([]));
  }, [isMember]);

  const now = useNow(1000, trade?.status === 'open');

  const eligibles = useMemo(() => {
    if (!trade) return [];
    const req = normalizeRarity(trade.required_rarity);
    return inventory.filter(
      (c) =>
        normalizeRarity(c.current_rarity) === req &&
        (!trade.desired_video_id || c.video_id === trade.desired_video_id),
    );
  }, [trade, inventory]);

  const selectedCard = useMemo(
    () => eligibles.find((c) => c.id === selectedId) || null,
    [eligibles, selectedId],
  );
  const selectedFrozen = Boolean(selectedCard && isCardFrozenInProgrammation(selectedCard));

  if (trade && user && trade.initiator_user_id === user.id) {
    return <Navigate to={`/swap/${trade.share_code}`} replace />;
  }

  const proposerContreOffre = async () => {
    if (!trade || !selectedCard || selectedFrozen) return;
    setEnCours(true);
    setErreur(null);
    try {
      const next = await api.proposeTrade(trade.share_code, selectedCard.id);
      markVideothequeDirty();
      sound.click(1.08);
      setTrade(next);
      await refreshAll();
      setToastMsg('Contre-offre envoyée ! En attente de validation.');
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible d’envoyer cette contre-offre.');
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
            <span className={s.sceneTitre}>OFFRE REÇUE · {code.toUpperCase()}</span>
            <div className={s.sceneSousTitre}>
              {trade?.initiator_username
                ? `Proposée par @${trade.initiator_username} · Rareté ${rarityName(trade.required_rarity)}`
                : 'Inspecte l’exemplaire exact avant de proposer'}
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
            <Replique qui="staff" texte="Ce lien d’échange est introuvable ou a expiré." />
          ) : !trade ? (
            <div className={s.centreVide}>Chargement de l’exemplaire proposé…</div>
          ) : (
            <>
              {trade.initiator_card && (
                <ExemplarImpactCard
                  card={trade.initiator_card}
                  categorie={
                    trade.initiator_username
                      ? `EXEMPLAIRE DE @${trade.initiator_username}`
                      : 'EXEMPLAIRE PROPOSÉ'
                  }
                />
              )}

              {trade.status === 'open' && restant > 0 && (
                <Carte categorie="CONDITIONS DE L'ÉCHANGE">
                  <LigneCarte
                    libelle="Rareté demandée"
                    valeur={<Etiquette rarete={trade.required_rarity}>{rarityName(trade.required_rarity)}</Etiquette>}
                  />
                  <LigneCarte dim libelle="Expire dans" valeur={formatHms(restant)} />
                </Carte>
              )}

              {!isMember ? (
                <GuestLockWall
                  title="LIE TON COMPTE POUR RÉPONDRE À CETTE OFFRE"
                  description={`Échange 1 contre 1 à rareté égale (${
                    cfgNum(config.social_limits, 'daily_trades_limit') ?? 5
                  } échanges/jour).`}
                />
              ) : trade.status === 'completed' ? (
                <>
                  <Replique
                    qui="staff"
                    texte="Cet échange est terminé ! La cassette porte désormais la mention « Échangé avec » sur sa jaquette."
                  />
                  {trade.initiator_card && (
                    <Bouton
                      variante="principal"
                      plein
                      onClick={() => navigate(`/tape/${trade.initiator_card?.id}`)}
                    >
                      Voir la cassette reçue
                    </Bouton>
                  )}
                </>
              ) : trade.status === 'pending_confirm' ? (
                <>
                  {trade.recipient_card && (
                    <ExemplarImpactCard
                      card={trade.recipient_card}
                      categorie="TA CONTRE-OFFRE"
                    />
                  )}
                  <Replique
                    qui="staff"
                    texte={`En attente de validation par @${trade.initiator_username || 'le joueur'}.`}
                  />
                </>
              ) : trade.status !== 'open' || restant <= 0 ? (
                <Replique qui="staff" texte="Cette offre d’échange n’est plus ouverte." />
              ) : (
                <>
                  {selectedCard && (
                    <ExemplarImpactCard card={selectedCard} categorie="TON EXEMPLAIRE EN RETOUR" />
                  )}

                  <Bouton
                    variante="principal"
                    plein
                    disabled={!selectedCard || selectedFrozen || enCours}
                    onClick={proposerContreOffre}
                  >
                    <ArrowLeftRight size={15} aria-hidden="true" />{' '}
                    {enCours ? 'Envoi…' : 'Proposer cet exemplaire'}
                  </Bouton>

                  <Carte categorie={`CHOISIS UN EXEMPLAIRE ${rarityName(trade.required_rarity).toUpperCase()}`}>
                    {eligibles.length === 0 ? (
                      <div className={s.centreVide}>
                        Tu n’as aucun exemplaire {rarityName(trade.required_rarity)} libre correspondant à cette offre.
                      </div>
                    ) : (
                      <div className={s.listeChoix}>
                        {eligibles.map((c) => {
                          const gelee = isCardFrozenInProgrammation(c);
                          const actif = c.id === selectedId;
                          const nbStickers = (c.sticker_impacts || []).filter((st) => !st.is_decorative).length;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              disabled={gelee}
                              className={`${s.carteChoix}${actif ? ` ${s.carteChoixActuel}` : ''}${
                                gelee ? ` ${s.carteChoixDesactivee}` : ''
                              }`}
                              onClick={() => {
                                sound.click(1.0);
                                setSelectedId(c.id);
                              }}
                            >
                              <div className={s.carteChoixPosterWrap}>
                                {c.short.poster_path ? (
                                  <img src={c.short.poster_path} alt={c.short.clean_title} className={s.carteChoixPoster} />
                                ) : (
                                  <span className={s.sceneSousTitre}>VHS</span>
                                )}
                              </div>
                              <div className={s.carteChoixCorps}>
                                <div className={s.carteChoixEntete}>
                                  <span className={s.carteChoixTitre}>{c.short.clean_title}</span>
                                  <Etiquette rarete={c.current_rarity}>
                                    {rarityName(c.current_rarity)}
                                  </Etiquette>
                                </div>
                                <div className={s.pucesLigne}>
                                  <Etiquette ton={c.case_tier && c.case_tier > 0 ? 'or' : 'neutre'}>
                                    Boîtier {c.case_impact?.display_name || 'Standard'}
                                  </Etiquette>
                                  {nbStickers > 0 && (
                                    <Etiquette ton="accent">{nbStickers} sticker(s)</Etiquette>
                                  )}
                                  {gelee && (
                                    <Etiquette ton="danger">
                                      <Lock size={10} aria-hidden="true" /> Gelée en programmation
                                    </Etiquette>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </Carte>
                </>
              )}
            </>
          )}
        </>
      }
    />
  );
}
