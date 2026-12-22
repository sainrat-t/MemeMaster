// Le comptoir des échanges d'Erickson : tes offres, ce qu'on te propose, les cassettes à récupérer
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import type { TradeItem, TradeStatus } from '../api/types';
import { Comptoir, Plus, TapisVide } from '../components/echange/Comptoir';
import { Rarete } from '../components/echange/pieces';
import { useApp } from '../context/AppContext';
import { useVideotheque } from '../hooks/useVideotheque';
import { sound } from '../poc/sound.js';
import { Avatar, BulleBoby } from '../ui';
import s from '../components/echange/Comptoir.module.css';
import { attendRetrait, cfgNum, isLive, resteCourt, sansArobase, useNow } from './swapUtils';

export function SwapPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { user } = useApp();
  const vid = useVideotheque();
  const membre = Boolean(user && !user.is_guest);
  const [trades, setTrades] = useState<TradeItem[] | null>(null);
  const [statut, setStatut] = useState<TradeStatus | null>(null);
  const [sansClub, setSansClub] = useState(false);
  const [erreur, setErreur] = useState(false);

  const charger = useCallback(async () => {
    setErreur(false);
    try {
      const [t, st] = await Promise.all([api.getTrades(), api.getTradeStatus()]);
      setTrades(t);
      setStatut(st);
    } catch {
      setErreur(true);
    }
  }, []);
  useEffect(() => {
    if (!membre) return;
    void charger();
    api.getCineClubState().then((c) => setSansClub(!c.club_id), () => undefined);
  }, [membre, charger]);

  const now = useNow(30_000, Boolean(trades?.length));
  const moi = user?.id;
  const { publique, club, recues, retraits } = useMemo(() => {
    const vivants = (trades ?? []).filter((t) => isLive(t, now));
    const parCode = (code?: string | null) => (code ? vivants.find((t) => t.share_code === code) ?? null : null);
    return {
      publique: parCode(statut?.public_offer_code),
      club: parCode(statut?.club_offer_code),
      recues: vivants.filter((t) => t.initiator_user_id !== moi),
      retraits: (trades ?? []).filter((t) => attendRetrait(t, moi)),
    };
  }, [trades, statut, now, moi]);

  if (!user || user.is_guest) return <ComptoirInvite />;

  // Un échange s'est conclu en son absence : Erickson le lui montre dès qu'il arrive
  if (retraits.length > 0 && !(state as { comptoir?: boolean } | null)?.comptoir) {
    return <Navigate to={`/swap/${retraits[0].share_code}`} replace />;
  }

  const aveugle = statut?.blind_offer ?? null;
  const carteAveugle = aveugle ? vid.cassettes.find((c) => c.id === aveugle.card_id) ?? null : null;
  const aValider = [publique, club].find((t) => t?.status === 'pending_confirm');
  const enVue = retraits[0] ?? aValider ?? recues[0] ?? publique ?? club;
  const mienne = enVue && (enVue.initiator_user_id === moi ? enVue.initiator_card : enVue.recipient_user_id === moi ? enVue.recipient_card : null);
  const sienne = enVue && (enVue.initiator_user_id === moi ? enVue.recipient_card : enVue.initiator_card);

  const ligneOffre = (nom: string, t: TradeItem) => {
    const aTraiter = t.status === 'pending_confirm';
    const autre = aTraiter ? t.recipient_username : t.target_username;
    return (
      <Ligne
        key={t.id}
        avatar={
          autre ? (
            <Avatar pseudo={autre} avatar={aTraiter ? t.recipient_avatar : t.target_avatar} />
          ) : (
            <Avatar pseudo={user.username} avatar={user.avatar} />
          )
        }
        titre={nom}
        meta={
          aTraiter
            ? `${resteCourt(t.expires_at, now)} · @${sansArobase(autre)} : ${t.recipient_card?.short.clean_title ?? 'une cassette'}`
            : `${resteCourt(t.expires_at, now)} · ${t.initiator_card?.short.clean_title ?? 'Ta cassette'}${autre ? ` pour @${sansArobase(autre)}` : ''}`
        }
        aFaire={aTraiter ? 'À valider' : undefined}
        onClick={() => navigate(`/swap/${t.share_code}`)}
      />
    );
  };

  return (
    <Comptoir
      titre="Échanges"
      sousTitre={statut ? `${statut.daily_trades_used}/${statut.daily_trades_limit} aujourd’hui` : undefined}
      sommet={408}
      decale={-124}
      gauche={mienne ?? carteAveugle}
      droite={sienne}
      bandeau={
        statut?.daily_bonus_available && (
          <div className={s.bonus}>
            <img src="/ile-c/bobine.svg" alt="Bobines" />
            <span>+{statut.daily_bonus_shards} au 1er film nouveau du jour</span>
          </div>
        )
      }
      pied={
        <button type="button" className="ilec-btn" onClick={() => navigate('/swap/rayon')}>
          Le Rayon des échanges
        </button>
      }
    >
      {erreur ? (
        <>
          <p className={s.message}>Tes échanges ne se chargent pas.</p>
          <button type="button" className="ilec-chip" onClick={() => void charger()}>
            Réessayer
          </button>
        </>
      ) : !trades || !statut ? (
        <p className={s.message}>Chargement…</p>
      ) : (
        <>
          {retraits.length > 0 && (
            <>
              <Section titre="À récupérer" compte={retraits.length} />
              {retraits.map((t) => {
                const mien = t.initiator_user_id === moi;
                const autre = mien ? t.recipient_username : t.initiator_username;
                return (
                  <Ligne
                    key={t.id}
                    avatar={<Avatar pseudo={autre} avatar={mien ? t.recipient_avatar : t.initiator_avatar} />}
                    titre={(mien ? t.recipient_card : t.initiator_card)?.short.clean_title ?? 'Ta cassette'}
                    meta={`Échangé avec @${sansArobase(autre)}`}
                    aFaire="Récupérer"
                    onClick={() => navigate(`/swap/${t.share_code}`)}
                  />
                );
              })}
            </>
          )}
          <Section titre="Tes offres" />
          {publique ? (
            ligneOffre('Pour tout le monde', publique)
          ) : aveugle ? (
            <Ligne
              avatar={<Avatar pseudo={user.username} avatar={user.avatar} />}
              titre="Pour tout le monde"
              meta={`${resteCourt(aveugle.expires_at, now)} · ${carteAveugle?.short.clean_title ?? 'Ta cassette'} à l’aveugle`}
              onClick={() => navigate('/swap/aveugle')}
            />
          ) : (
            <Ligne libre titre="Pour tout le monde" meta="Place libre" onClick={() => navigate('/tapes?echange=public')} />
          )}
          {club ? (
            ligneOffre('Dans ton Ciné-Club', club)
          ) : sansClub ? (
            <Ligne libre titre="Dans ton Ciné-Club" meta="Rejoins un club" onClick={() => navigate('/cinema')} />
          ) : (
            <Ligne libre titre="Dans ton Ciné-Club" meta="Place libre" onClick={() => navigate('/tapes?echange=club')} />
          )}
          {recues.length > 0 && <Section titre="On te propose" compte={recues.length} />}
          {recues.map((t) => (
            <Ligne
              key={t.id}
              avatar={<Avatar pseudo={t.initiator_username} avatar={t.initiator_avatar} />}
              titre={`@${sansArobase(t.initiator_username)} · ${resteCourt(t.expires_at, now)}`}
              meta={t.initiator_card?.short.clean_title ?? 'Une cassette'}
              aFaire={t.status === 'open' ? 'Répondre' : undefined}
              note={t.status === 'open' ? undefined : 'En attente'}
              onClick={() => navigate(`/swap/${t.share_code}`)}
            />
          ))}
        </>
      )}
    </Comptoir>
  );
}

/** Sans compte lié, pas d'échange : Erickson montre une cassette du joueur et dit quoi faire. */
function ComptoirInvite() {
  const navigate = useNavigate();
  const { config } = useApp();
  const vid = useVideotheque();
  const carte = vid.cassettes.find((c) => (vid.exemplairesParVideo.get(c.video_id) ?? 0) > 1) ?? vid.cassettes[0] ?? null;
  const parJour = cfgNum(config.social_limits, 'daily_trades_limit') ?? 5;
  const bonus = cfgNum(config.economy, 'trade_daily_bonus_shards') ?? 0;
  return (
    <Comptoir
      titre="Échanges"
      sommet={456}
      decale={-76}
      gauche={carte}
      videGauche={<TapisVide cote="gauche" />}
      videDroite={<TapisVide cote="droite">{carte && <Rarete de={carte.current_rarity} />}</TapisVide>}
      pied={
        <button
          type="button"
          className="ilec-btn"
          onClick={() => {
            sound.click(1.02);
            navigate('/account');
          }}
        >
          Lier mon compte
        </button>
      }
    >
      <BulleBoby
        nom="Erickson"
        pointe={{ vers: 'haut' }}
        texte="Une cassette contre une autre de même rareté, c’est ma règle. Lie ton compte et on commence."
      />
      <div className={s.ligne}>
        <strong>Chaque jour</strong>
        <span>Jusqu’à {parJour} échanges</span>
      </div>
      {bonus > 0 && (
        <div className={s.ligne}>
          <strong>1er film nouveau du jour</strong>
          <span className={s.prime}>
            <img src="/ile-c/bobine.svg" alt="Bobines" />+{bonus}
          </span>
        </div>
      )}
    </Comptoir>
  );
}

function Section({ titre, compte }: { titre: string; compte?: number }) {
  return (
    <div className="ilec-section">
      <h2 style={{ margin: 0, font: 'inherit' }}>{titre}</h2>
      {compte !== undefined && <span className="ilec-section__count">{compte}</span>}
    </div>
  );
}

function Ligne({ avatar, titre, meta, aFaire, note, libre, onClick }: { avatar?: React.ReactNode; titre: string; meta: string; aFaire?: string; note?: string; libre?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`ilec-row ${s.offre}${libre ? ` ilec-row--empty ${s.libre}` : ''}`}
      onClick={() => {
        sound.click(1.02);
        onClick();
      }}
    >
      {libre ? <Plus /> : avatar}
      <span className="ilec-row__text">
        <span className="ilec-row__title">{titre}</span>
        <span className="ilec-row__meta">{meta}</span>
      </span>
      {aFaire && <span className={`ilec-pill ${s.afaire}`}>{aFaire}</span>}
      {note && <span className="ilec-row__meta">{note}</span>}
    </button>
  );
}
