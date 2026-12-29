// Visite d'une autre île : le village 3D de @hote (sans Boby, sans kiosque, lecture seule sur sa vidéothèque & son armoire)
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Home, Lock } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { ApiError } from '../api/client';
import type { IslandInviteRequiredPayload, IslandSnapshot } from '../api/types';
import { CinemaFacadeStage, type FacadeFilmSlot } from '../components/CinemaFacadeStage';
import {
  FeuilleProgrammation,
  rarityPillProps,
  type LineupSheetTarget,
  type ProgrammationJoueur,
} from '../components/FeuilleProgrammation';
import { useApp } from '../context/AppContext';
import { momentDuJour } from '../domain/semaine';
import { useTableauMural } from '../hooks/useTableauMural';
import {
  lireCodeIle,
  memoriserCodeIle,
  nettoyerPseudoIle,
  useVoyageIle,
} from '../hooks/useVoyageIle';
import { libelleActionVisite } from '../monde/libelles';
import { MondeStage } from '../monde/MondeStage';
import type { ActionId, FilmSalle, Personnage } from '../monde/types';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { Avatar, Bouton, Feuille } from '../ui';
import d from './DioramaScreens.module.css';
import { TapesCaddyPage } from './TapesCaddyPage';
import { TapeDetailPage } from './TapeDetailPage';
import s from './VisiteIlePage.module.css';

const AUCUN_FILM: FilmSalle[] = [];
/** L'armoire de l'hôte est fermée et non interactive ; le kiosque et l'ordi n'existent pas en visite. */
const ACTIONS_DESACTIVEES_VISITE: ReadonlySet<ActionId> = new Set(['armoire', 'guichet', 'ordinateur']);
/** La porte Bureaux est fermée : réservée au staff. */
const PORTES_BLOQUEES_VISITE: ReadonlySet<ActionId> = new Set(['bureaux']);

function estPayloadInvite(data: unknown): data is IslandInviteRequiredPayload {
  return (
    typeof data === 'object' &&
    data !== null &&
    'code' in data &&
    (data as { code?: unknown }).code === 'ISLAND_INVITE_REQUIRED'
  );
}

function heureLocaleHote(timezone: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return '';
  }
}

export function VisiteIlePage() {
  const { handle = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const voyage = useVoyageIle();
  const { user, config, prefs, showToast } = useApp();
  const mural = useTableauMural();

  const pseudoCible = nettoyerPseudoIle(handle);
  const codeUrl = params.get('code')?.trim().toUpperCase() || null;
  const codeActif = codeUrl ?? (pseudoCible ? lireCodeIle(pseudoCible) : null);

  const [etat, setEtat] = useState<'chargement' | 'pret' | 'invitation' | 'introuvable' | 'erreur'>('chargement');
  const [ile, setIle] = useState<IslandSnapshot | null>(null);
  const [inviteInfo, setInviteInfo] = useState<IslandInviteRequiredPayload | null>(null);
  const [codeSaisi, setCodeSaisi] = useState(codeUrl ?? '');
  const [erreurCode, setErreurCode] = useState<string | null>(null);
  const [envoiCode, setEnvoiCode] = useState(false);
  const [pokedToday, setPokedToday] = useState(false);

  const [progOuverte, setProgOuverte] = useState<LineupSheetTarget | null>(null);
  const [offresOuvertes, setOffresOuvertes] = useState(false);

  const charger = useCallback(
    async (codeEssai: string | null) => {
      if (!pseudoCible) {
        setEtat('introuvable');
        return;
      }
      setErreurCode(null);
      try {
        const snap = await api.getIsland(pseudoCible, codeEssai);
        if (snap.host.is_me) {
          navigate('/', { replace: true });
          return;
        }
        if (codeEssai) memoriserCodeIle(snap.host.username, codeEssai);
        setIle(snap);
        setPokedToday(snap.host.poked_today);
        setInviteInfo(null);
        setEtat('pret');
      } catch (err) {
        if (err instanceof ApiError && err.status === 403 && estPayloadInvite(err.data)) {
          setInviteInfo(err.data);
          setIle(null);
          setEtat('invitation');
          if (codeEssai) setErreurCode('Code d’invitation invalide, expiré ou déjà utilisé.');
          return;
        }
        if (err instanceof ApiError && err.status === 404) {
          setIle(null);
          setEtat('introuvable');
          return;
        }
        setEtat('erreur');
      }
    },
    [pseudoCible, navigate],
  );

  useEffect(() => {
    setEtat('chargement');
    void charger(codeActif);
  }, [charger, codeActif]);

  const momentHote = useMemo(() => {
    const tz = ile?.host.timezone || 'Europe/Paris';
    const sc = config.schedule;
    return momentDuJour(new Date(), {
      timezone: tz,
      soirHour: sc?.soir_hour ?? 17,
      nuitHour: sc?.nuit_hour ?? 22,
    });
  }, [config.schedule, ile?.host.timezone]);

  const filmsHote = useMemo<FilmSalle[]>(() => {
    if (!ile || ile.programming.secret) return AUCUN_FILM;
    return [1, 2, 3, 4, 5].map((n) => {
      const r = ile.programming.rooms.find((x) => x.room_number === n);
      return {
        salle: n,
        titre: r?.title ?? null,
        url: r?.poster_path ? resolveTmdbPosterUrl(r.poster_path) : null,
        carte: r?.card_id ?? null,
        bandeAnnonce: r?.trailer_youtube_key ?? null,
      };
    });
  }, [ile]);

  const facadeSecours = useMemo<FacadeFilmSlot[]>(
    () =>
      filmsHote.map((f) => ({
        salle: f.salle,
        title: f.titre,
        posterPath: ile?.programming.rooms.find((x) => x.room_number === f.salle)?.poster_path ?? null,
      })),
    [filmsHote, ile],
  );

  const hotePerso = useMemo<Personnage | null>(
    () =>
      ile
        ? {
            id: ile.host.username,
            nom: `@${ile.host.username}`,
            avatar: (ile.host.avatar ?? null) as unknown as Record<string, unknown> | null,
          }
        : null,
    [ile],
  );

  const amisHote = useMemo<Personnage[]>(
    () =>
      (ile?.friends ?? []).map((f) => ({
        id: f.username,
        nom: `@${f.username}`,
        avatar: (f.avatar ?? null) as unknown as Record<string, unknown> | null,
      })),
    [ile],
  );

  const offresDecor = useMemo(
    () =>
      (ile?.offers ?? []).slice(0, 3).map((o) => ({
        titre: o.title,
        url: o.poster_path ? resolveTmdbPosterUrl(o.poster_path) : null,
      })),
    [ile],
  );

  const progFeuille = useMemo<ProgrammationJoueur | null>(() => {
    if (!ile || ile.programming.secret || ile.programming.rooms.length === 0) return null;
    return {
      user_id: ile.host.user_id,
      handle: ile.host.username,
      avatar: ile.host.avatar ?? null,
      week_key: ile.programming.week_key,
      rank: null,
      final_score: null,
      total_chips: 0,
      total_multi: 1,
      is_auto_renewed: false,
      combos: [],
      rooms: ile.programming.rooms.map((r) => ({
        room_number: r.room_number,
        title: r.title,
        poster_path: r.poster_path,
        rarity: r.rarity,
        case_finish_code: r.case_finish_code,
        case_display_name: r.case_display_name,
        case_tier: r.case_tier,
        stickers: r.stickers.map((st) => ({
          code: st.code,
          name: st.name || st.display_name || st.code,
          effect_label: st.effect_label ?? undefined,
          actor_name: st.actor_name ?? null,
          director_name: st.director_name ?? null,
          is_decorative: st.is_decorative,
        })),
      })),
    };
  }, [ile]);

  const envoyerCoupDeBec = useCallback(async () => {
    if (!ile) return;
    if (pokedToday) {
      navigate(`/@${ile.host.username}`);
      return;
    }
    try {
      await api.coupDeBec(ile.host.username);
      setPokedToday(true);
      showToast(`Floyd prévient @${ile.host.username}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setPokedToday(true);
      }
      showToast(err instanceof Error ? err.message : 'Coup de bec impossible.');
    }
  }, [ile, pokedToday, navigate, showToast]);

  const handleAction = useCallback(
    (id: ActionId): string | void => {
      if (!ile) return;
      if (id === 'bureaux') return 'Réservé au staff';
      if (id === 'rayons') {
        voyage.ouvrirCollection(ile.host.username, codeActif);
      } else if (id === 'offres') {
        if (ile.offers.length === 0) return `@${ile.host.username} n’a aucune offre en cours.`;
        setOffresOuvertes(true);
      } else if (id === 'echanges') {
        if (ile.offers.length > 0) setOffresOuvertes(true);
        else return `Erickson veille sur le vidéoclub de @${ile.host.username}.`;
      } else if (id === 'club') {
        navigate('/cinema');
      } else if (id === 'boxoffice') {
        navigate('/box-office');
      } else if (id === 'vitrine') {
        navigate(`/@${ile.host.username}?onglet=trophees`);
      } else if (id === 'courrier') {
        void envoyerCoupDeBec();
      } else if (id.startsWith('affiche-') || id.startsWith('ecran-')) {
        if (ile.programming.secret) {
          return 'Programmation secrète jusqu’à dimanche 20h01.';
        }
        const n = Number(id.slice(-1));
        setProgOuverte({
          userId: ile.host.user_id,
          handle: ile.host.username,
          highlightRoom: Number.isFinite(n) ? n : null,
        });
      }
    },
    [ile, voyage, codeActif, navigate, envoyerCoupDeBec],
  );

  const libelle = useCallback(
    (id: ActionId) => {
      if (!ile) return null;
      return libelleActionVisite(id, {
        hote: ile.host.username,
        secret: ile.programming.secret,
        offres: ile.offers.length,
        coupDeBecFait: pokedToday,
      });
    },
    [ile, pokedToday],
  );

  const soumettreCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeSaisi.trim().toUpperCase();
    if (!clean) return;
    sound.click(1.05);
    setEnvoiCode(true);
    setParams({ code: clean }, { replace: true });
    await charger(clean);
    setEnvoiCode(false);
  };

  if (etat === 'chargement') {
    return (
      <div className={s.ecranEtat} aria-busy="true">
        <div className={s.carteEtat}>
          <p className={s.texteEtat}>Traversée vers l’île de @{pseudoCible}…</p>
        </div>
      </div>
    );
  }

  if (etat === 'invitation') {
    const nomHote = inviteInfo?.host.username || pseudoCible;
    return (
      <div className={s.ecranEtat}>
        <div className={s.carteEtat}>
          {inviteInfo?.host.avatar ? (
            <Avatar playerId={nomHote} pseudo={nomHote} avatar={inviteInfo.host.avatar} taille="lg" />
          ) : (
            <Lock size={32} aria-hidden="true" />
          )}
          <h1 className={s.titreEtat}>Île de @{nomHote}</h1>
          <p className={s.texteEtat}>
            Cette île est accessible sur invitation. Saisis ton code pour débarquer.
          </p>
          <form className={s.formulaireCode} onSubmit={(e) => void soumettreCode(e)}>
            <input
              type="text"
              className={s.champCode}
              value={codeSaisi}
              onChange={(e) => setCodeSaisi(e.target.value.toUpperCase())}
              placeholder="CODE D’INVITATION"
              maxLength={16}
              autoComplete="off"
              aria-label="Code d’invitation"
            />
            {erreurCode && (
              <p className={s.texteEtat} role="alert">
                {erreurCode}
              </p>
            )}
            <Bouton variante="principal" type="submit" disabled={envoiCode || !codeSaisi.trim()}>
              {envoiCode ? 'Vérification…' : 'Débarquer sur l’île'}
            </Bouton>
          </form>
          <div className={s.actionsEtat}>
            <Bouton variante="secondaire" to={`/@${nomHote}`}>
              Voir son FloydBook
            </Bouton>
            <Bouton variante="secondaire" onClick={() => voyage.rentrer()}>
              Rentrer chez moi
            </Bouton>
          </div>
        </div>
      </div>
    );
  }

  if (etat === 'introuvable' || etat === 'erreur' || !ile) {
    return (
      <div className={s.ecranEtat}>
        <div className={s.carteEtat}>
          <h1 className={s.titreEtat}>
            {etat === 'introuvable' ? 'Île introuvable' : 'Traversée impossible'}
          </h1>
          <p className={s.texteEtat}>
            {etat === 'introuvable'
              ? `@${pseudoCible} n’a pas encore d’île visitable.`
              : 'Impossible de rejoindre cette île pour le moment.'}
          </p>
          <div className={s.actionsEtat}>
            {etat === 'erreur' && (
              <Bouton variante="principal" onClick={() => void charger(codeActif)}>
                Réessayer
              </Bouton>
            )}
            <Bouton variante="secondaire" onClick={() => voyage.rentrer()}>
              Rentrer chez moi
            </Bouton>
          </div>
        </div>
      </div>
    );
  }

  const heureHote = heureLocaleHote(ile.host.timezone);

  return (
    <div className={d.dioramaViewport} data-moment={momentHote}>
      <div className={d.dioramaCanvasLayer}>
        <MondeStage
          mode="visiteur"
          cleIle={`visiteur:${ile.host.username.toLowerCase()}`}
          moment={momentHote}
          avatar={(user?.avatar ?? null) as unknown as Record<string, unknown> | null}
          pseudo={ile.host.username}
          hote={hotePerso}
          enCours={filmsHote}
          prochaines={AUCUN_FILM}
          secret={ile.programming.secret}
          decor={ile.decor}
          amis={amisHote}
          offres={offresDecor}
          postIts={mural.postIts}
          actionsDesactivees={ACTIONS_DESACTIVEES_VISITE}
          portesBloquees={PORTES_BLOQUEES_VISITE}
          onLieu={(id) => {
            if (id === 'cineclub') void mural.charger();
          }}
          mouvementReduit={
            prefs.reduced_motion || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
          }
          libelle={libelle}
          onAction={handleAction}
          onMessage={(msg) => showToast(msg)}
          onAmi={(h) => navigate(`/@${h.replace(/^@/, '')}`)}
          couvert={Boolean(progOuverte) || offresOuvertes}
          secours={
            <CinemaFacadeStage
              programmationEnCours={facadeSecours}
              momentDuJour={momentHote}
              avatar={ile.host.avatar ?? null}
              reducedMotion={prefs.reduced_motion}
              fullscreen
              onSelectRoom={(room) => {
                if (ile.programming.secret) {
                  showToast('Programmation secrète jusqu’à dimanche 20h01.');
                } else {
                  setProgOuverte({ userId: ile.host.user_id, handle: ile.host.username, highlightRoom: room });
                }
              }}
            />
          }
        />
      </div>

      {/* HUD de visite : capsule hôte (ouvre son FloydBook) + bouton Rentrer chez moi (sans Téléphone ni OPEN) */}
      <div className="ilec-place-top">
        <Link
          to={`/@${ile.host.username}`}
          className={s.hudHost}
          onClick={() => sound.click(1.02)}
          aria-label={`Île de @${ile.host.username}, ouvrir son FloydBook`}
        >
          <Avatar
            playerId={ile.host.user_id}
            pseudo={ile.host.username}
            avatar={ile.host.avatar ?? null}
            taille="sm"
          />
          <span className={s.hudHostText}>
            <span className={s.hudHostTitle}>Île de @{ile.host.username}</span>
            <span className={s.hudHostSub}>
              {heureHote ? `${heureHote} sur place` : 'En visite'}
            </span>
          </span>
        </Link>

        <button
          type="button"
          className={s.btnRentrer}
          onClick={() => {
            sound.click(0.98);
            voyage.rentrer();
          }}
        >
          <Home size={18} strokeWidth={2.5} aria-hidden="true" />
          <span>Rentrer chez moi</span>
        </button>
      </div>

      <FeuilleProgrammation
        joueur={progOuverte}
        programmation={progFeuille}
        chargement={false}
        vide={
          ile.programming.secret
            ? 'Programmation secrète jusqu’à dimanche 20h01.'
            : `@${ile.host.username} n’a pas encore programmé de film cette semaine.`
        }
        onFermer={() => setProgOuverte(null)}
      />

      <Feuille
        ouverte={offresOuvertes}
        titre={`Offres de @${ile.host.username}`}
        onFermer={() => setOffresOuvertes(false)}
      >
        <div className={s.listeOffres}>
          {ile.offers.map((offer) => {
            const pill = rarityPillProps(offer.rarity);
            const posterUrl = offer.poster_path ? resolveTmdbPosterUrl(offer.poster_path) : null;
            return (
              <Link
                key={offer.trade_id}
                to={`/swap/${offer.share_code}`}
                className={s.ligneOffre}
                onClick={() => sound.click(1.04)}
              >
                {posterUrl ? (
                  <img
                    src={posterUrl}
                    alt=""
                    className={s.afficheOffre}
                  />
                ) : (
                  <span className={s.afficheOffre} aria-hidden="true" />
                )}
                <span className={s.metaOffre}>
                  <span className={s.titreOffre}>{offer.title}</span>
                  <span className={s.sousOffre}>
                    <span className={pill.className}>{pill.label}</span>
                    <span>{offer.audience === 'club' ? 'Ciné-Club' : 'Public'}</span>
                  </span>
                </span>
                <ArrowRight size={20} aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </Feuille>
    </div>
  );
}

/** Collection complète de l'hôte (100 % lecture seule). */
export function VisiteVideothequePage() {
  const { handle = '' } = useParams();
  const [params] = useSearchParams();
  const hote = nettoyerPseudoIle(handle);
  const code = params.get('code')?.trim().toUpperCase() || lireCodeIle(hote);
  if (!hote) return null;
  return <TapesCaddyPage visite={{ hote, code }} />;
}

/** Fiche 3D d'une cassette de l'hôte (100 % lecture seule, zéro action). */
export function VisiteCassettePage() {
  const { handle = '' } = useParams();
  const [params] = useSearchParams();
  const hote = nettoyerPseudoIle(handle);
  const code = params.get('code')?.trim().toUpperCase() || lireCodeIle(hote);
  if (!hote) return null;
  return <TapeDetailPage visite={{ hote, code }} />;
}
