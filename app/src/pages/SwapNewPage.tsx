// À qui proposer la cassette : un membre du club, tout le club, le Rayon, ou à l'aveugle
import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity } from '../api/cardMapper';
import type { CineClubState, ShortMeta, TradeStatus } from '../api/types';
import { Comptoir, TapisVide } from '../components/echange/Comptoir';
import { FeuilleSouhaits, Rarete, useSouhaits } from '../components/echange/pieces';
import { rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useVideotheque } from '../hooks/useVideotheque';
import { sound } from '../poc/sound.js';
import { markVideothequeDirty } from '../state/playerDataStore';
import { Avatar } from '../ui';
import s from '../components/echange/Comptoir.module.css';
import { sansArobase } from './swapUtils';

/** `club`, `rayon`, `aveugle`, ou l'identifiant d'un membre. */
type Cible = string;

export function SwapNewPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, refreshAll, showToast } = useApp();
  const membre = Boolean(user && !user.is_guest);
  const vid = useVideotheque();
  const souhaits = useSouhaits(membre);

  const cardId = params.get('cardId');
  const voulu = params.get('want');
  const pour = params.get('pour');
  const [club, setClub] = useState<CineClubState | null>(null);
  const [statut, setStatut] = useState<TradeStatus | null>(null);
  const [charge, setCharge] = useState(false);
  const [choix, setChoix] = useState<Cible | null>(null);
  const [retour, setRetour] = useState<ShortMeta | null>(null);
  const [souhaitsOuverts, setSouhaitsOuverts] = useState(false);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    if (!membre) return;
    void Promise.allSettled([api.getCineClubState(), api.getTradeStatus()]).then(([c, st]) => {
      if (c.status === 'fulfilled') setClub(c.value);
      if (st.status === 'fulfilled') setStatut(st.value);
      setCharge(true);
    });
  }, [membre]);

  const carte = vid.cassettes.find((c) => c.id === cardId) ?? null;
  useEffect(() => {
    if (!voulu || !carte) return;
    api.getCatalogShort(voulu).then(
      (f) => normalizeRarity(f.current_rarity) === normalizeRarity(carte.current_rarity) && setRetour(f),
      () => undefined,
    );
  }, [voulu, carte?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const amis = useMemo(() => (club?.club_id ? club.standings.filter((m) => !m.is_me) : []), [club]);
  const clubPris = Boolean(statut?.club_offer_code);
  const publicPris = Boolean(statut?.public_offer_code || statut?.blind_offer);
  // Même sans autre membre pour l'instant : l'offre attend ceux qui rejoindront le club
  const clubPossible = Boolean(club?.club_id) && !clubPris;
  const parDefaut: Cible | null =
    pour !== 'public' && clubPossible ? 'club' : !publicPris ? 'rayon' : clubPossible ? 'club' : null;
  const cible = choix ?? (charge ? parDefaut : null);
  const ami = amis.find((m) => m.player_id === cible) ?? null;

  if (!membre) return <Navigate to="/swap" replace />;
  if (!cardId || (!vid.chargement && vid.cassettes.length > 0 && !carte)) {
    return <Navigate to={`/tapes?echange=${pour === 'club' ? 'club' : 'public'}${voulu ? `&want=${encodeURIComponent(voulu)}` : ''}`} replace />;
  }

  const rarete = carte ? rarityName(carte.current_rarity) : '';
  const nbSouhaits = carte ? souhaits.liste.filter((w) => normalizeRarity(w.current_rarity) === normalizeRarity(carte.current_rarity)).length : 0;
  const choisir = (c: Cible) => {
    sound.click(1.02);
    setChoix(c);
  };

  const envoyer = async () => {
    if (!carte || !cible) return;
    setOccupe(true);
    try {
      if (cible === 'aveugle') {
        const r = await api.startMysteryTrade(carte.id);
        markVideothequeDirty();
        void refreshAll();
        if (r.status === 'matched' && r.share_code) {
          navigate(`/swap/${r.share_code}`, { replace: true, state: { joue: r.bonus_shards ?? 0 } });
          return;
        }
        showToast(r.message);
        navigate('/swap', { replace: true });
        return;
      }
      const t = await api.createTrade(carte.id, {
        audience: cible === 'rayon' ? 'public' : 'club',
        clubId: cible === 'rayon' ? null : club?.club_id,
        targetUserId: ami?.player_id,
        desiredVideoId: retour?.video_id,
      });
      sound.click(1.08);
      markVideothequeDirty();
      void refreshAll();
      if (cible === 'rayon') navigate(`/swap/${t.share_code}`, { replace: true });
      else {
        showToast(ami ? `Offre envoyée à @${sansArobase(ami.handle)}.` : 'Offre envoyée au club.');
        navigate('/swap', { replace: true });
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Ça n’a pas marché. Réessaie.');
      setOccupe(false);
    }
  };

  const bouton = ami
    ? `Envoyer à @${sansArobase(ami.handle)}`
    : cible === 'club'
      ? 'Proposer au club'
      : cible === 'aveugle'
        ? 'Laisser à l’aveugle'
        : 'Proposer au Rayon';

  return (
    <Comptoir
      titre="À qui ?"
      sousTitre="Expire dans 24 h"
      onRetour={() => navigate(-1)}
      sommet={384}
      decale={-150}
      gauche={carte}
      videDroite={
        <TapisVide cote="droite">
          {ami ? <Avatar pseudo={ami.handle} avatar={ami.avatar} /> : carte && <Rarete de={carte.current_rarity} />}
        </TapisVide>
      }
      pied={
        <button type="button" className="ilec-btn" disabled={!cible || !carte || occupe} onClick={() => void envoyer()}>
          {bouton}
        </button>
      }
    >
      {club && !club.club_id && (
        <>
          <Titre texte="Ton Ciné-Club" />
          <button type="button" className={s.choix} onClick={() => navigate('/cinema')}>
            <strong>Rejoindre un Ciné-Club</strong>
            Pour y laisser une 2e offre
          </button>
        </>
      )}
      {club?.club_id && (
        <>
          <Titre texte="Ton Ciné-Club" note={clubPris ? 'Offre en cours' : 'Place libre'} />
          <div className={s.amis}>
            <button type="button" className={`${s.choix} ${s.ami}`} aria-pressed={cible === 'club'} disabled={clubPris} onClick={() => choisir('club')}>
              <span className={s.tous} aria-hidden="true">
                {Math.max(club.members_count, amis.length + 1)}
              </span>
              <span>Tout le club</span>
            </button>
            {amis.map((m) => (
              <button key={m.player_id} type="button" className={`${s.choix} ${s.ami}`} aria-pressed={cible === m.player_id} disabled={clubPris} onClick={() => choisir(m.player_id)}>
                <Avatar pseudo={m.handle} avatar={m.avatar} />
                <span>@{sansArobase(m.handle)}</span>
              </button>
            ))}
          </div>
          {amis.length === 0 && club.members_count <= 1 && (
            <span className={s.detail}>Ton club n’a pas encore d’autre membre. Ton offre attendra 24 h.</span>
          )}
        </>
      )}
      <Titre texte="Tout le monde" note={publicPris ? 'Offre en cours' : 'Place libre'} />
      <div className={s.rangee}>
        <button type="button" className={s.choix} aria-pressed={cible === 'rayon'} disabled={publicPris} onClick={() => choisir('rayon')}>
          <strong>Au Rayon</strong>
          Avec un lien à partager
        </button>
        <button type="button" className={s.choix} aria-pressed={cible === 'aveugle'} disabled={publicPris} onClick={() => choisir('aveugle')}>
          <strong>À l’aveugle</strong>
          {rarete && `Une ${rarete} au hasard`}
        </button>
      </div>
      {cible !== 'aveugle' && carte && (
        <>
          <Titre texte="En retour" />
          <div className={s.puces}>
            <button type="button" className="ilec-chip" aria-pressed={!retour} onClick={() => setRetour(null)}>
              Toute {rarete}
            </button>
            <button type="button" className="ilec-chip" aria-pressed={Boolean(retour)} onClick={() => setSouhaitsOuverts(true)}>
              <span>{retour ? retour.clean_title : `Mes souhaits · ${nbSouhaits}`}</span>
            </button>
          </div>
          <FeuilleSouhaits
            ouverte={souhaitsOuverts}
            onFermer={() => setSouhaitsOuverts(false)}
            souhaits={souhaits}
            choix={{
              rarete: carte.current_rarity,
              videoId: retour?.video_id ?? null,
              onChoisir: (f) => {
                setRetour(f);
                setSouhaitsOuverts(false);
              },
            }}
          />
        </>
      )}
    </Comptoir>
  );
}

function Titre({ texte, note }: { texte: string; note?: string }) {
  return (
    <div className="ilec-section">
      <h2 style={{ margin: 0, font: 'inherit' }}>{texte}</h2>
      {note && <span className="ilec-section__count">{note}</span>}
    </div>
  );
}
