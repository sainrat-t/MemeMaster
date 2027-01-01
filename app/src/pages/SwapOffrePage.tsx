// Une offre au comptoir d'Erickson, à chaque étape : la mienne, celle d'un autre, à valider, à récupérer
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity } from '../api/cardMapper';
import type { TradeItem, TradeStatus, UserCard } from '../api/types';
import { Comptoir, TapisVide, type EchangeJoue } from '../components/echange/Comptoir';
import { boitier, CoteEchange, FilmEnTete, LigneBobines, Rarete } from '../components/echange/pieces';
import { rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useProgrammation } from '../hooks/useProgrammation';
import { useVideotheque } from '../hooks/useVideotheque';
import { getPublicWebOrigin } from '../native/runtime';
import { shareOrCopyUrl } from '../native/share';
import { sound } from '../poc/sound.js';
import { markVideothequeDirty } from '../state/playerDataStore';
import { Avatar, BulleBoby } from '../ui';
import s from '../components/echange/Comptoir.module.css';
import { attendRetrait, empechement, quand, resteLong, sansArobase, secondsLeft, useNow } from './swapUtils';

/** Un pseudo long passe seul dans le titre, pour rester lisible. */
const tient = (phrase: string, nom: string) => (phrase.length <= 17 ? phrase : nom);

export function SwapOffrePage() {
  const { code = '' } = useParams();
  const [params] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { user, showToast, refreshAll } = useApp();
  const vid = useVideotheque();
  const prog = useProgrammation();
  const membre = Boolean(user && !user.is_guest);

  const [trade, setTrade] = useState<TradeItem | null>(null);
  const [statut, setStatut] = useState<TradeStatus | null>(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [echange, setEchange] = useState<EchangeJoue | null>(null);
  const [titreVoulu, setTitreVoulu] = useState<string | null>(null);

  // Échange à l'aveugle conclu sur-le-champ : il se joue dès l'arrivée
  const bonusAveugle = (state as { joue?: number } | null)?.joue;
  useEffect(() => {
    let vivant = true;
    setTrade(null);
    setIntrouvable(false);
    setEchange(null);
    api.getTradeByCode(code).then(
      (t) => {
        if (!vivant) return;
        setTrade(t);
        if (bonusAveugle !== undefined && t.initiator_card) {
          setEchange({ donnee: t.recipient_card ?? null, recue: t.initiator_card, avec: t.initiator_username ? sansArobase(t.initiator_username) : null, avatar: t.initiator_avatar, bonus: bonusAveugle });
        }
      },
      () => vivant && setIntrouvable(true),
    );
    return () => {
      vivant = false;
    };
  }, [code, bonusAveugle]);
  useEffect(() => {
    if (membre) api.getTradeStatus().then(setStatut, () => undefined);
  }, [membre, code]);
  useEffect(() => {
    if (!trade?.desired_video_id) return;
    api.getCatalogShort(trade.desired_video_id).then((f) => setTitreVoulu(f.clean_title), () => undefined);
  }, [trade?.desired_video_id]);

  const vivante = trade?.status === 'open' || trade?.status === 'pending_confirm';
  const now = useNow(15_000, vivante);

  const programmees = useMemo(
    () => new Set([...prog.sallesProchaines, ...prog.sallesEnCours].flatMap((x) => (x.cardId ? [x.cardId] : []))),
    [prog.sallesProchaines, prog.sallesEnCours],
  );
  const possibles = useMemo<UserCard[]>(() => {
    if (!trade) return [];
    const r = normalizeRarity(trade.required_rarity);
    return vid.cassettes.filter(
      (c) =>
        normalizeRarity(c.current_rarity) === r &&
        (!trade.desired_video_id || c.video_id === trade.desired_video_id) &&
        !empechement(c, programmees),
    );
  }, [trade, vid.cassettes, programmees]);

  const auComptoir = useCallback(() => navigate('/swap', { state: { comptoir: true } }), [navigate]);

  /** Une action sur l'offre ; en cas de refus du serveur, sa raison s'affiche. */
  const agir = async (action: () => Promise<TradeItem>, ensuite: (t: TradeItem) => void) => {
    setOccupe(true);
    try {
      const t = await action();
      markVideothequeDirty();
      ensuite(t);
      void refreshAll();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Ça n’a pas marché. Réessaie.');
      api.getTradeByCode(code).then(setTrade, () => undefined);
    } finally {
      setOccupe(false);
    }
  };

  if (introuvable) return <Vide titre="Offre introuvable" message="Ce code ne correspond à aucune offre." onRetour={auComptoir} />;
  if (!trade || !trade.initiator_card) return <Vide titre="Échange" message="Chargement…" onRetour={auComptoir} />;

  const mien = trade.initiator_user_id === user?.id;
  const repondu = trade.recipient_user_id === user?.id;
  const autre = mien
    ? { nom: trade.recipient_username ?? trade.target_username, avatar: trade.recipient_avatar ?? trade.target_avatar }
    : { nom: trade.initiator_username, avatar: trade.initiator_avatar };
  const at = `@${sansArobase(autre.nom)}`;
  const portrait = autre.nom ? <Avatar pseudo={autre.nom} avatar={autre.avatar} /> : undefined;
  const expire = `Expire dans ${resteLong(trade.expires_at, now)}`;
  const jouer = (donnee: UserCard | null, recue: UserCard) => (t: TradeItem) =>
    setEchange({ donnee, recue, avec: autre.nom ? sansArobase(autre.nom) : null, avatar: autre.avatar, bonus: t.bonus_shards ?? 0 });
  const nouveau = (c: UserCard) => membre && !vid.chargement && !vid.exemplairesParVideo.has(c.video_id);
  const gain = (c: UserCard) => (statut?.daily_bonus_available && nouveau(c) ? <LigneBobines gain={statut.daily_bonus_shards} /> : null);
  const duRayon = Boolean((state as { rayon?: boolean } | null)?.rayon);
  const commun = { onRetour: duRayon ? () => navigate(-1) : auComptoir, avatar: portrait, echange, onRanger: () => navigate('/swap', { replace: true }) };

  // Conclu en l'absence du joueur
  if (echange || attendRetrait(trade, user?.id)) {
    const recue = (mien ? trade.recipient_card : trade.initiator_card) as UserCard;
    const donnee = (mien ? trade.initiator_card : trade.recipient_card) ?? null;
    return (
      <Comptoir
        {...commun}
        titre={trade.audience === 'blind' ? tient(`Échangé avec ${at}`, at) : tient(`${at} a validé`, at)}
        sousTitre={trade.audience === 'blind' || `${at} a validé`.length <= 17 ? quand(trade.completed_at, now) : `Validé ${quand(trade.completed_at, now).toLowerCase()}`}
        sommet={474}
        decale={-60}
        gauche={donnee}
        droite={recue}
        pied={
          <button
            type="button"
            className="ilec-btn"
            disabled={occupe}
            onClick={() => void agir(() => api.collectTrade(trade.share_code), jouer(donnee, recue))}
          >
            Récupérer
          </button>
        }
      >
        <FilmEnTete
          carte={recue}
          titre={`${recue.short.clean_title} t’attend`}
          nouveau={nouveau(recue)}
          detail={`${boitier(recue)}${donnee ? ` · contre ${donnee.short.clean_title}` : ''}`}
        />
        {gain(recue)}
      </Comptoir>
    );
  }

  const perimee = vivante && trade.status === 'open' && secondsLeft(trade.expires_at, now) <= 0;
  if (!vivante || perimee) {
    const recue = mien ? trade.recipient_card : repondu ? trade.initiator_card : null;
    const mot =
      trade.status === 'completed'
        ? recue
          ? `Échangé avec ${at}, ${quand(trade.completed_at, now).toLowerCase()}.`
          : 'Quelqu’un a été plus rapide.'
        : trade.status === 'cancelled'
          ? 'L’offre a été retirée.'
          : 'L’offre a expiré.';
    return (
      <Comptoir
        {...commun}
        titre={trade.status === 'completed' ? 'Échange terminé' : 'Offre fermée'}
        sommet={474}
        decale={-60}
        droite={trade.status === 'completed' ? recue : null}
        pied={
          recue && trade.status === 'completed' ? (
            <button type="button" className="ilec-btn" onClick={() => navigate(`/tape/${recue.id}`)}>
              Voir la cassette
            </button>
          ) : (
            <button type="button" className="ilec-btn" onClick={() => navigate('/swap/rayon')}>
              Le Rayon des échanges
            </button>
          )
        }
      >
        <h2 className={s.titre}>{(recue ?? trade.initiator_card).short.clean_title}</h2>
        <span className={s.detail}>{mot}</span>
      </Comptoir>
    );
  }

  // Mon offre : quelqu'un a répondu
  if (mien && trade.status === 'pending_confirm' && trade.recipient_card) {
    const donnee = trade.initiator_card;
    const recue = trade.recipient_card;
    const reste = (vid.exemplairesParVideo.get(donnee.video_id) ?? 1) - 1;
    return (
      <Comptoir
        {...commun}
        titre={tient(`Échange avec ${at}`, at)}
        sousTitre={expire}
        sommet={474}
        decale={-60}
        gauche={donnee}
        droite={recue}
        pied={
          <>
            <button
              type="button"
              className={s.neutre}
              disabled={occupe}
              onClick={() =>
                void agir(() => api.declineTrade(trade.share_code), () => {
                  showToast('Ton offre reste ouverte.');
                  auComptoir();
                })
              }
            >
              Refuser
            </button>
            <button type="button" className="ilec-btn" disabled={occupe} onClick={() => void agir(() => api.acceptTrade(trade.share_code), jouer(donnee, recue))}>
              Échanger
            </button>
          </>
        }
      >
        <div className={s.duo}>
          <CoteEchange legende="Tu donnes" carte={donnee} note={reste > 0 ? `Il t’en reste ${reste}` : 'Ta seule cassette'} />
          <CoteEchange legende="Tu reçois" carte={recue} nouveau={nouveau(recue)} note={`Tu en as ${vid.exemplairesParVideo.get(recue.video_id) ?? 0}`} />
        </div>
        {gain(recue)}
      </Comptoir>
    );
  }

  // Mon offre : elle attend
  if (mien) {
    const publique = trade.audience !== 'club';
    const lien = `${getPublicWebOrigin()}/t/${trade.share_code}`;
    const partager = async () => {
      const r = await shareOrCopyUrl({ title: 'Échange de cassette', url: lien });
      if (r === 'copied') showToast('Lien copié.');
      if (r === 'failed') showToast(`Donne ce code : ${trade.share_code}`);
    };
    return (
      <Comptoir
        {...commun}
        titre={trade.target_username ? tient(`Offre à ${at}`, at) : publique ? 'Offre au Rayon' : 'Offre au Ciné-Club'}
        sousTitre={expire}
        sommet={456}
        decale={-76}
        gauche={trade.initiator_card}
        videDroite={<TapisVide cote="droite">{portrait ?? <Rarete de={trade.required_rarity} />}</TapisVide>}
        pied={
          <>
            <button
              type="button"
              className={s.neutre}
              disabled={occupe}
              onClick={() =>
                void agir(() => api.cancelTrade(trade.share_code), () => {
                  showToast('Ta cassette est revenue dans ta Vidéothèque.');
                  auComptoir();
                })
              }
            >
              Retirer
            </button>
            {publique && (
              <button type="button" className="ilec-btn" onClick={() => void partager()}>
                Partager le lien
              </button>
            )}
          </>
        }
      >
        <FilmEnTete carte={trade.initiator_card} />
        <div className={s.ligne}>
          <strong>En retour</strong>
          <span>{trade.desired_video_id ? titreVoulu ?? 'Un film précis' : `Toute ${rarityName(trade.required_rarity)}`}</span>
        </div>
        {publique && (
          <div className={s.ligne}>
            <strong>Code</strong>
            <span>{trade.share_code}</span>
          </div>
        )}
      </Comptoir>
    );
  }

  // J'ai répondu, l'autre joueur doit valider
  if (repondu) {
    return (
      <Comptoir
        {...commun}
        titre={tient(`Échange avec ${at}`, at)}
        sousTitre={expire}
        sommet={474}
        decale={-60}
        gauche={trade.recipient_card}
        droite={trade.initiator_card}
        pied={
          <button
            type="button"
            className={s.neutre}
            disabled={occupe}
            onClick={() =>
              void agir(() => api.declineTrade(trade.share_code), () => {
                showToast('Ta cassette est revenue dans ta Vidéothèque.');
                auComptoir();
              })
            }
          >
            Reprendre ma cassette
          </button>
        }
      >
        <div className={s.duo}>
          {trade.recipient_card && <CoteEchange legende="Tu donnes" carte={trade.recipient_card} />}
          <CoteEchange legende="Tu reçois" carte={trade.initiator_card} nouveau={nouveau(trade.initiator_card)} />
        </div>
        <span className={`${s.detail} ${s.joueur}`}>
          <Avatar pseudo={autre.nom} avatar={autre.avatar} taille="sm" />
          <span>{at} doit valider l’échange.</span>
        </span>
      </Comptoir>
    );
  }

  // L'offre d'un autre
  const choisie = possibles.find((c) => c.id === params.get('cardId')) ?? null;
  const choisir = () => navigate(`/tapes?echange=${trade.share_code}`);
  const rarete = rarityName(trade.required_rarity);
  const pourMoi = trade.target_user_id === user?.id;
  const enRetour = choisie
    ? choisie.short.clean_title
    : trade.desired_video_id
      ? titreVoulu ?? 'Un film précis'
      : possibles.length > 1
        ? `Une de tes ${possibles.length} ${rarete}`
        : possibles.length === 1
          ? possibles[0].short.clean_title
          : `Une ${rarete}`;
  return (
    <Comptoir
      {...commun}
      titre={tient(`Offre de ${at}`, at)}
      sousTitre={expire}
      sommet={456}
      decale={-76}
      gauche={choisie}
      videGauche={membre && possibles.length > 0 && <TapisVide cote="gauche" label="Choisir ma cassette dans la Vidéothèque" onClick={choisir} />}
      droite={trade.initiator_card}
      pied={
        !membre ? (
          <button type="button" className="ilec-btn" onClick={() => navigate('/account')}>
            Lier mon compte
          </button>
        ) : (
          <>
            {pourMoi && !choisie && (
              <button
                type="button"
                className={s.neutre}
                disabled={occupe}
                onClick={() =>
                  void agir(() => api.declineTrade(trade.share_code), () => {
                    showToast(`On prévient ${at}.`);
                    auComptoir();
                  })
                }
              >
                Refuser
              </button>
            )}
            {choisie ? (
              <>
                <button type="button" className={s.neutre} onClick={choisir}>
                  Changer
                </button>
                <button
                  type="button"
                  className="ilec-btn"
                  disabled={occupe}
                  onClick={() =>
                    void agir(() => api.proposeTrade(trade.share_code, choisie.id), (t) => {
                      sound.click(1.08);
                      setTrade(t);
                      showToast(`Envoyé à ${at}.`);
                    })
                  }
                >
                  Proposer
                </button>
              </>
            ) : (
              <button type="button" className="ilec-btn" disabled={possibles.length === 0} onClick={choisir}>
                {possibles.length === 0 && !vid.chargement ? 'Rien à proposer' : 'Choisir la mienne'}
              </button>
            )}
          </>
        )
      }
    >
      {!membre && (
        <BulleBoby nom="Erickson" pointe={{ vers: 'haut' }} texte={`Pour répondre à ${at}, lie d’abord ton compte.`} />
      )}
      <FilmEnTete carte={trade.initiator_card} nouveau={nouveau(trade.initiator_card)} />
      <div className={s.ligne}>
        <strong>En retour</strong>
        <span>{enRetour}</span>
      </div>
    </Comptoir>
  );
}

/** La cassette laissée à l'aveugle, en attendant qu'un autre joueur pose la sienne. */
export function SwapAveuglePage() {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const vid = useVideotheque();
  const [statut, setStatut] = useState<TradeStatus | null>(null);
  const [occupe, setOccupe] = useState(false);
  const now = useNow(30_000);
  useEffect(() => {
    api.getTradeStatus().then(setStatut, () => navigate('/swap', { replace: true }));
  }, [navigate]);
  const offre = statut?.blind_offer;
  useEffect(() => {
    if (statut && !offre) navigate('/swap', { replace: true });
  }, [statut, offre, navigate]);
  const carte = offre ? vid.cassettes.find((c) => c.id === offre.card_id) ?? null : null;
  const retour = () => navigate('/swap', { state: { comptoir: true } });
  if (!offre) return <Vide titre="À l’aveugle" message="Chargement…" onRetour={retour} />;
  return (
    <Comptoir
      titre="À l’aveugle"
      sousTitre={`Expire dans ${resteLong(offre.expires_at, now)}`}
      onRetour={retour}
      sommet={456}
      decale={-76}
      gauche={carte}
      videDroite={
        <TapisVide cote="droite">
          <Rarete de={offre.rarity} />
        </TapisVide>
      }
      pied={
        <button
          type="button"
          className={s.neutre}
          disabled={occupe}
          onClick={() => {
            setOccupe(true);
            api.withdrawMystery().then(
              () => {
                markVideothequeDirty();
                showToast('Ta cassette est revenue dans ta Vidéothèque.');
                retour();
              },
              (e) => {
                setOccupe(false);
                showToast(e instanceof Error ? e.message : 'Ça n’a pas marché. Réessaie.');
              },
            );
          }}
        >
          Retirer
        </button>
      }
    >
      {carte && <FilmEnTete carte={carte} />}
      <div className={s.ligne}>
        <strong>En retour</strong>
        <span>Une {rarityName(offre.rarity)} au hasard</span>
      </div>
    </Comptoir>
  );
}

function Vide({ titre, message, onRetour }: { titre: string; message: string; onRetour: () => void }) {
  return (
    <Comptoir titre={titre} sommet={474} decale={-60} onRetour={onRetour}>
      <p className={s.message}>{message}</p>
    </Comptoir>
  );
}
