// Lieu village (B3) : La vitrine (Comptoir des échanges)
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronRight, Lock, Plus, Shuffle, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import type { ShortMeta, TradeItem, UserCard } from '../api/types';
import { ExemplarImpactCard, isCardFrozenInProgrammation } from '../components/ExemplarImpactCard';
import { GuestLockWall } from '../components/GuestLockWall';
import { rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { FR } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import {
  Bouton,
  Carte,
  Etiquette,
  Feuille,
  LieuScreen,
  LigneCarte,
  Replique,
  Segment,
  Toast,
} from '../ui';
import { cfgNum, formatHms, isLive, secondsLeft, useNow } from './swapShared';
import s from './V0Screens.module.css';

type OngletEchanges = 'recus' | 'envoyes' | 'souhaits';
type TradeStatus = Awaited<ReturnType<typeof api.getTradeStatus>>;

export function SwapPage() {
  const navigate = useNavigate();
  const { user, config, refreshAll } = useApp();
  const isMember = Boolean(user && !user.is_guest);

  const [onglet, setOnglet] = useState<OngletEchanges>('recus');
  const [trades, setTrades] = useState<TradeItem[] | null>(null);
  const [tradeStatus, setTradeStatus] = useState<TradeStatus | null>(null);
  const [wishlist, setWishlist] = useState<ShortMeta[]>([]);
  const [inventory, setInventory] = useState<UserCard[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [codeSaisi, setCodeSaisi] = useState('');
  const [aveugleOuvert, setAveugleOuvert] = useState(false);
  const [aveugleChoixId, setAveugleChoixId] = useState<string | null>(null);
  const [aveugleResultat, setAveugleResultat] = useState<{
    status: 'queued' | 'matched';
    received_card?: UserCard;
    message: string;
  } | null>(null);
  const [enCours, setEnCours] = useState(false);

  const [rechercheSouhait, setRechercheSouhait] = useState('');
  const [resultatsCatalogue, setResultatsCatalogue] = useState<ShortMeta[]>([]);

  const afficherToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2600);
  };

  const charger = useCallback(async () => {
    setErreur(null);
    const [tr, stt, wl, inv] = await Promise.allSettled([
      api.getTrades(),
      api.getTradeStatus(),
      api.getWishlist(),
      api.getInventory({ limit: 300 }),
    ]);
    if (tr.status === 'fulfilled') setTrades(tr.value);
    else setErreur('Impossible de charger tes échanges.');
    if (stt.status === 'fulfilled') setTradeStatus(stt.value);
    if (wl.status === 'fulfilled') setWishlist(wl.value);
    if (inv.status === 'fulfilled') setInventory(inv.value);
  }, []);

  useEffect(() => {
    if (isMember) void charger();
  }, [isMember, charger]);

  const hasLive = Boolean(
    trades && trades.some((t) => t.status === 'open' || t.status === 'pending_confirm'),
  );
  const now = useNow(1000, hasLive);

  const actifs = useMemo(() => (trades || []).filter((t) => isLive(t, now)), [trades, now]);
  const recus = useMemo(
    () => actifs.filter((t) => t.initiator_user_id !== user?.id),
    [actifs, user?.id],
  );
  const envoyes = useMemo(
    () => actifs.filter((t) => t.initiator_user_id === user?.id),
    [actifs, user?.id],
  );

  // Exemplaires éligibles à l'échange à l'aveugle (hors échanges en cours et hors gel programmation)
  const exemplairesDisponibles = useMemo(
    () => inventory.filter((c) => !c.locked_by_trade_id && !c.is_recycled),
    [inventory],
  );

  useEffect(() => {
    const q = rechercheSouhait.trim();
    if (q.length < 2) {
      setResultatsCatalogue([]);
      return undefined;
    }
    let alive = true;
    const id = window.setTimeout(() => {
      api
        .searchCatalog(q)
        .then((res) => alive && setResultatsCatalogue(res.slice(0, 8)))
        .catch(() => alive && setResultatsCatalogue([]));
    }, 250);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [rechercheSouhait]);

  if (!user || user.is_guest) {
    const cap = cfgNum(config.social_limits, 'daily_trades_limit') ?? 5;
    return (
      <GuestLockWall
        title="LIE TON COMPTE POUR ÉCHANGER"
        description={`Échanges 1 contre 1 à rareté égale sur un exemplaire précis. Jusqu’à ${cap} échanges par jour.`}
      />
    );
  }

  const ouvrirParCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeSaisi.trim().toUpperCase();
    if (clean.length < 4) return;
    sound.click(1.04);
    navigate(`/t/${encodeURIComponent(clean)}`);
  };

  const lancerEchangeAveugle = async () => {
    if (!aveugleChoixId) return;
    setEnCours(true);
    setErreur(null);
    try {
      const res = await api.startMysteryTrade(aveugleChoixId);
      sound.click(1.08);
      setAveugleResultat(res);
      setAveugleChoixId(null);
      await Promise.all([charger(), refreshAll()]);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Échange à l'aveugle impossible.");
    } finally {
      setEnCours(false);
    }
  };

  const ajouterSouhait = async (videoId: string) => {
    try {
      const next = await api.addToWishlist(videoId);
      setWishlist(next);
      setRechercheSouhait('');
      setResultatsCatalogue([]);
      afficherToast('Film ajouté à ta liste de souhaits.');
    } catch {
      setErreur('Impossible d’ajouter ce film.');
    }
  };

  const retirerSouhait = async (videoId: string) => {
    try {
      await api.removeFromWishlist(videoId);
      setWishlist((list) => list.filter((w) => w.video_id !== videoId));
    } catch {
      setErreur('Impossible de retirer ce film.');
    }
  };

  const renderTradeRow = (trade: TradeItem) => {
    const card = trade.initiator_card;
    const restant = secondsLeft(trade.expires_at, now);
    const estInitiateur = trade.initiator_user_id === user.id;
    const cible = estInitiateur ? `/swap/${trade.share_code}` : `/t/${trade.share_code}`;
    return (
      <button
        key={trade.id}
        type="button"
        className={`${s.ligneAction} ${s.ligneActionBouton}`}
        onClick={() => {
          sound.click(1.0);
          navigate(cible);
        }}
      >
        <div>
          <strong>{card?.short?.clean_title || `Code ${trade.share_code}`}</strong>
          <div className={s.sceneSousTitre}>
            {rarityName(trade.required_rarity)}
            {card?.case_impact ? ` · Boîtier ${card.case_impact.display_name}` : ''}
            {card?.sticker_impacts && card.sticker_impacts.filter((st) => !st.is_decorative).length > 0
              ? ` · ${card.sticker_impacts.filter((st) => !st.is_decorative).length} sticker(s)`
              : ''}
            {trade.status === 'pending_confirm'
              ? ' · Contre-offre reçue'
              : ` · Expire dans ${formatHms(restant)}`}
          </div>
        </div>
        <span className={s.ligneActionDroite}>
          <Etiquette ton={trade.status === 'pending_confirm' ? 'or' : 'accent'}>
            {trade.status === 'pending_confirm' ? 'À valider' : trade.share_code}
          </Etiquette>
          <ChevronRight size={15} aria-hidden="true" />
        </span>
      </button>
    );
  };

  return (
    <LieuScreen
      scene={
        <div className={s.bandeauSceneVideotheque}>
          <div>
            <span className={s.sceneTitre}>{FR.echanges.toUpperCase()}</span>
            <div className={s.sceneSousTitre}>
              {tradeStatus
                ? `${tradeStatus.daily_trades_used}/${tradeStatus.daily_trades_limit} échanges aujourd’hui`
                : 'Rareté égale · Exemplaire précis'}
            </div>
          </div>
          <Bouton variante="principal" compact to="/swap/new">
            <Plus size={14} aria-hidden="true" /> Nouvelle offre
          </Bouton>
        </div>
      }
      panneau={
        <>
          <Toast message={toastMsg} />
          {erreur && <div className={s.alerteCarte}>{erreur}</div>}

          {tradeStatus && (
            <Carte
              categorie="BONUS D'ÉCHANGE QUOTIDIEN"
              action={
                <Etiquette ton={tradeStatus.daily_bonus_available ? 'succes' : 'neutre'}>
                  {tradeStatus.daily_bonus_available ? 'Disponible' : 'Déjà gagné'}
                </Etiquette>
              }
            >
              <LigneCarte
                libelle={`+${tradeStatus.daily_bonus_shards} ${FR.bobines} + ${tradeStatus.daily_bonus_fragments} fragment de pack`}
                sousTexte="1 fois par jour si le film reçu est nouveau dans ta Vidéothèque."
              />
            </Carte>
          )}

          <div className={s.grille2}>
            <Bouton variante="principal" plein to="/swap/new">
              <ArrowLeftRight size={15} aria-hidden="true" /> Créer une offre
            </Bouton>
            <Bouton
              variante="secondaire"
              plein
              onClick={() => {
                sound.click(1.0);
                setAveugleResultat(null);
                setAveugleOuvert(true);
              }}
            >
              <Shuffle size={15} aria-hidden="true" /> {FR.echangeAveugle}
            </Bouton>
          </div>

          <Carte categorie="OUVRIR UN LIEN OU CODE D'ÉCHANGE">
            <form onSubmit={ouvrirParCode} className={s.pucesLigne}>
              <input
                type="text"
                className={s.rechercheChamp}
                style={{ flex: 1 }}
                placeholder="Code d'échange (ex. AB12CD34)"
                value={codeSaisi}
                onChange={(e) => setCodeSaisi(e.target.value.toUpperCase())}
                aria-label="Code d'échange"
              />
              <Bouton type="submit" variante="secondaire" compact disabled={codeSaisi.trim().length < 4}>
                Ouvrir
              </Bouton>
            </form>
          </Carte>

          <Segment
            ariaLabel="Mes échanges"
            valeur={onglet}
            options={[
              { value: 'recus', label: `REÇUS (${recus.length})` },
              { value: 'envoyes', label: `ENVOYÉS (${envoyes.length})` },
              { value: 'souhaits', label: `SOUHAITS (${wishlist.length})` },
            ]}
            onChange={setOnglet}
          />

          {onglet === 'recus' ? (
            recus.length === 0 ? (
              <Replique
                qui="staff"
                texte="Aucune offre reçue en cours. Saisis un code d’échange ou crée ta propre offre."
              />
            ) : (
              <div className={s.listeChoix}>{recus.map(renderTradeRow)}</div>
            )
          ) : onglet === 'envoyes' ? (
            envoyes.length === 0 ? (
              <Replique
                qui="staff"
                texte="Tu n’as aucune offre ouverte. Choisis un exemplaire à proposer à un autre joueur."
              />
            ) : (
              <div className={s.listeChoix}>{envoyes.map(renderTradeRow)}</div>
            )
          ) : (
            <>
              <input
                type="search"
                className={s.rechercheChamp}
                placeholder="Ajouter un film à ta liste de souhaits…"
                value={rechercheSouhait}
                onChange={(e) => setRechercheSouhait(e.target.value)}
                aria-label="Rechercher un film pour la liste de souhaits"
              />
              {resultatsCatalogue.length > 0 && (
                <Carte categorie="AJOUTER UN FILM">
                  {resultatsCatalogue.map((sh) => (
                    <button
                      key={sh.video_id}
                      type="button"
                      className={`${s.ligneAction} ${s.ligneActionBouton}`}
                      onClick={() => void ajouterSouhait(sh.video_id)}
                    >
                      <span>{sh.clean_title}</span>
                      <Etiquette rarete={sh.current_rarity}>{rarityName(sh.current_rarity)}</Etiquette>
                    </button>
                  ))}
                </Carte>
              )}
              {wishlist.length === 0 ? (
                <div className={s.centreVide}>Ta liste de souhaits est vide.</div>
              ) : (
                <Carte categorie="MA LISTE DE SOUHAITS">
                  {wishlist.map((sh) => (
                    <div key={sh.video_id} className={s.rangLigne}>
                      <span>
                        <strong>{sh.clean_title}</strong>
                      </span>
                      <div className={s.ligneActionDroite}>
                        <Etiquette rarete={sh.current_rarity}>{rarityName(sh.current_rarity)}</Etiquette>
                        <Bouton
                          variante="fantome"
                          compact
                          ariaLabel={`Retirer ${sh.clean_title}`}
                          onClick={() => void retirerSouhait(sh.video_id)}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </Bouton>
                      </div>
                    </div>
                  ))}
                </Carte>
              )}
            </>
          )}

          {/* Feuille Échange à l'aveugle */}
          <Feuille
            ouverte={aveugleOuvert}
            titre={FR.echangeAveugle}
            onFermer={() => setAveugleOuvert(false)}
          >
            {aveugleResultat ? (
              <div className={s.listeChoix}>
                <Replique qui="staff" texte={aveugleResultat.message} />
                {aveugleResultat.received_card && (
                  <ExemplarImpactCard
                    card={aveugleResultat.received_card}
                    categorie="EXEMPLAIRE REÇU"
                  />
                )}
                <Bouton variante="principal" plein onClick={() => setAveugleOuvert(false)}>
                  {FR.fermer}
                </Bouton>
              </div>
            ) : (
              <div className={s.listeChoix}>
                <Replique
                  qui="staff"
                  texte="Choisis un exemplaire libre (non gelé en programmation) pour un échange aléatoire de même rareté."
                />
                {exemplairesDisponibles.map((c) => {
                  const gelee = isCardFrozenInProgrammation(c);
                  const actif = aveugleChoixId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={gelee}
                      className={`${s.carteChoix}${actif ? ` ${s.carteChoixActuel}` : ''}${
                        gelee ? ` ${s.carteChoixDesactivee}` : ''
                      }`}
                      onClick={() => setAveugleChoixId(c.id)}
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
                          <Etiquette rarete={c.current_rarity}>{rarityName(c.current_rarity)}</Etiquette>
                        </div>
                        <div className={s.pucesLigne}>
                          <Etiquette ton="neutre">
                            Boîtier {c.case_impact?.display_name || 'Standard'}
                          </Etiquette>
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
                <Bouton
                  variante="principal"
                  plein
                  disabled={!aveugleChoixId || enCours}
                  onClick={lancerEchangeAveugle}
                >
                  {enCours ? 'Envoi…' : `Lancer l'${FR.echangeAveugle.toLowerCase()}`}
                </Bouton>
              </div>
            )}
          </Feuille>
        </>
      }
    />
  );
}
