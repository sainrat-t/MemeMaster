// La Place : le village explorable en 3D (navigation Île C : capsules en haut, OPEN & Téléphone en bas)
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import type { MonthlyEventSummary } from '../api/types';
import type { AtelierSource } from '../components/cabine/AtelierEmile';
import { CinemaFacadeStage, type FacadeFilmSlot } from '../components/CinemaFacadeStage';
import { FeuilleEmbarquement } from '../components/ile/FeuilleEmbarquement';
import { OrdinateurRetro, ordinateurAllume } from '../components/OrdinateurRetro';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { useCineClub } from '../hooks/useCineClub';
import { aborder } from '../hooks/useVoyageIle';
import { useOffresRayon } from '../hooks/useOffresRayon';
import { useInterview } from '../hooks/useInterview';
import { useTableauMural } from '../hooks/useTableauMural';
import { usePacks } from '../hooks/usePacks';
import { usePeche } from '../hooks/usePeche';
import { useCabine } from '../hooks/useCabine';
import { useRencontres } from '../hooks/useRencontres';
import { usePoste } from '../hooks/usePoste';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { REPLIQUES } from '../i18n/repliques';
import { libelleAction } from '../monde/libelles';
import { MondeStage } from '../monde/MondeStage';
import { Traversee } from '../monde/Traversee';
import type { ActionId, FilmSalle, Personnage } from '../monde/types';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import type { BobyReaction } from '../poc/scene/village/bobyReactions';
import { sound } from '../poc/sound.js';
import { markVideothequeDirty } from '../state/playerDataStore';
import { BulleBoby, CompteurBobines, ILEC_APP_BY_ID, TuilesPlace, usePhoneNav, type IleCAppId } from '../ui';
import d from './DioramaScreens.module.css';

/** Lieux qui ouvrent une appli du téléphone : même écran, deux chemins. */
const APPLI_DU_LIEU: Partial<Record<ActionId, IleCAppId>> = {
  rayons: 'videotheque',
  carton: 'videotheque',
  club: 'cineclub',
  courrier: 'courrier',
  boxoffice: 'boxoffice',
};

const AUCUN_FILM: FilmSalle[] = [];

export function HomePage() {
  const navigate = useNavigate();
  const { user, prefs, unreadCount, refreshAll } = useApp();
  const { launchApp } = usePhoneNav();
  const club = useCineClub();
  const { solde } = useBobines();
  const semaine = useSemaine();
  const prog = useProgrammation();
  const packs = usePacks();
  const mural = useTableauMural();
  const interview = useInterview(Boolean(user && !user.is_guest));
  const peche = usePeche(Boolean(user));
  const poste = usePoste(Boolean(user));
  const cabine = useCabine(Boolean(user));
  const atelier = useMemo<AtelierSource | undefined>(
    () =>
      user
        ? {
            charger: () => api.getCraftStatus(),
            fabriquer: async (filmId: string) => {
              const res = await api.craftCard({ film_id: filmId });
              markVideothequeDirty();
              void refreshAll();
              return res;
            },
          }
        : undefined,
    [user, refreshAll],
  );
  const rencontres = useRencontres(user, club.hasClub);
  const rayon = useOffresRayon(Boolean(user && !user.is_guest));

  const { state } = useLocation() as { state: { retourEnBateau?: boolean } | null };
  /** Retour de voyage : en mer, puis l'île se dessine sous l'écran avant qu'il s'efface. */
  const [retour, setRetour] = useState<'mer' | 'approche' | null>(state?.retourEnBateau ? 'mer' : null);
  const [embarquement, setEmbarquement] = useState(false);
  const aUneIle = Boolean(user && !user.is_guest && user.username);
  useEffect(() => aborder(null), []);

  const [paroleSecours, setParoleSecours] = useState<string | null>(null);
  const [ordinateur, setOrdinateur] = useState(ordinateurAllume);
  const bobyDejaVu = useRef(false);
  const [activeEvent, setActiveEvent] = useState<MonthlyEventSummary | null>(null);

  useEffect(() => {
    api
      .listMonthlyEvents()
      .then((list) => setActiveEvent(list.find((ev) => ev.is_active) ?? list[0] ?? null))
      .catch(() => {});
  }, []);

  const aProgrammationEnCours = Boolean(
    prog.semaineVerrouillee && prog.sallesEnCours.some((item) => Boolean(item.slot)),
  );

  // Sur la marquise : affiche la programmation en cours si verrouillée, sinon les affiches en cours de préparation
  const sourceMarquise = aProgrammationEnCours ? prog.sallesEnCours : prog.sallesProchaines;
  const facadeFilms: FacadeFilmSlot[] = sourceMarquise.map((item) => ({
    salle: item.salle,
    title: item.slot?.title ?? null,
    posterPath: item.slot?.poster_path ?? null,
  }));

  const versFilms = (salles: typeof prog.sallesProchaines): FilmSalle[] =>
    salles.map((item) => ({
      salle: item.salle,
      titre: item.slot?.title ?? null,
      url: item.slot?.poster_path ? resolveTmdbPosterUrl(item.slot.poster_path) : null,
      carte: item.cardId,
    }));
  // Tant que la semaine est ouverte, le cinéma montre la programmation qu'on peut encore changer
  const filmsEnCours = useMemo(
    () => (aProgrammationEnCours ? versFilms(prog.sallesEnCours) : AUCUN_FILM),
    [prog.sallesEnCours, aProgrammationEnCours],
  );
  const filmsProchains = useMemo(() => versFilms(prog.sallesProchaines), [prog.sallesProchaines]);

  const bandeAnnonce = useCallback(async (carte: string) => {
    const { short } = await api.getCardDetail(carte);
    return short.trailer_youtube_key || short.youtube_trailer_id || null;
  }, []);

  // Les vrais amis du Ciné-Club se promènent devant leur maison
  const amis = useMemo<Personnage[]>(
    () =>
      club.classement
        .filter((row) => !row.is_me && row.avatar)
        .slice(0, 3)
        .map((row) => ({ id: row.handle, nom: `@${row.handle.replace(/^@/, '')}`, avatar: row.avatar as unknown as Record<string, unknown> })),
    [club.classement],
  );

  const handleAction = useCallback(
    (id: ActionId): string | void => {
      const appli = APPLI_DU_LIEU[id];
      if (appli) launchApp(ILEC_APP_BY_ID[appli]);
      else if (id === 'guichet') {
        if (packs.disponibles > 0) navigate('/open');
        else launchApp(ILEC_APP_BY_ID.boutique);
      } else if (id === 'armoire') navigate('/me', { state: { gardeRobe: true } });
      else if (id === 'echanges') navigate('/swap');
      else if (id === 'offres') navigate('/swap/rayon', { state: { depuisLaPlace: true } });
      else if (id === 'ordinateur') setOrdinateur(true);
      else if (id === 'vitrine') return REPLIQUES.vitrineVide.texte;
      else if (id.startsWith('ecran-') || id.startsWith('affiche-')) handleSelectRoom(Number(id.slice(-1)));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [launchApp, navigate, packs.disponibles, aProgrammationEnCours],
  );

  const libelle = useCallback(
    (id: ActionId) =>
      libelleAction(id, {
        packsPrets: packs.disponibles,
        sallesRemplies: prog.nbSallesRemplies,
        semaineVerrouillee: prog.semaineVerrouillee,
        aLaffiche: aProgrammationEnCours,
        nonLus: unreadCount,
        offres: rayon.total,
        vers: peche?.vers,
        tournees: poste?.tournees,
        tampon: poste?.tampon,
        seances: cabine?.seances,
        casque: cabine?.casque,
      }),
    [packs.disponibles, prog.nbSallesRemplies, prog.semaineVerrouillee, aProgrammationEnCours, unreadCount, rayon.total, peche?.vers, poste?.tournees, poste?.tampon, cabine?.seances, cabine?.casque],
  );

  const repliqueMoment =
    semaine.moment === 'nuit'
      ? REPLIQUES.accueilNuit
      : semaine.moment === 'soir'
        ? REPLIQUES.accueilSoir
        : REPLIQUES.accueilJour;

  const handleSelectRoom = useCallback(
    (salle: number, retourLabel = 'Revenir au cinéma') => {
      sound.click(1.04);
      if (aProgrammationEnCours) {
        navigate('/programme/en-cours');
      } else {
        navigate(`/programme/choisir/${salle}`, { state: { retour: '/', retourLabel } });
      }
    },
    [aProgrammationEnCours, navigate],
  );

  const handleTapBoby = useCallback((reaction?: BobyReaction) => {
    sound.click(1.08);
    // Il commence par l'info du moment, puis bavarde
    const ligne = bobyDejaVu.current ? (reaction?.line ?? null) : repliqueMoment.texte;
    bobyDejaVu.current = true;
    return ligne;
  }, [repliqueMoment]);

  const mouvementReduit =
    prefs.reduced_motion || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const timerLabel = packs.estPlein ? 'PRÊT' : packs.countdownCourt;

  return (
    <div className={d.dioramaViewport} data-moment={semaine.moment}>
      {/* Le monde explorable ; la scène peinte ne sert plus que si la 3D est indisponible */}
      <div className={d.dioramaCanvasLayer}>
        <MondeStage
          moment={semaine.moment}
          avatar={(user?.avatar ?? null) as unknown as Record<string, unknown> | null}
          pseudo={user?.username?.replace(/^@/, '') || 'Ma loge'}
          enCours={filmsEnCours}
          prochaines={filmsProchains}
          amis={amis}
          offres={rayon.exposees}
          postIts={mural.postIts}
          gagnant={interview.gagnant}
          onLieu={(id) => {
            if (id === 'videoclub') {
              rayon.charger();
              interview.charger();
            } else if (id === 'cineclub') void mural.charger();
          }}
          mouvementReduit={mouvementReduit}
          libelle={libelle}
          onAction={handleAction}
          onBoby={handleTapBoby}
          onAmi={(handle) => navigate(`/@${handle.replace(/^@/, '')}`)}
          bandeAnnonce={bandeAnnonce}
          rencontres={rencontres}
          peche={peche}
          poste={poste}
          cabine={cabine}
          atelier={atelier}
          onVoirCassette={(cardId) => navigate(`/tape/${cardId}`)}
          onCarnet={() => navigate('/peche')}
          onRegistrePoste={() => navigate('/poste')}
          onCarnetCabine={() => navigate('/cabine')}
          traversee={aUneIle ? { libelle: 'Embarquer', partir: () => setEmbarquement(true) } : undefined}
          couvert={ordinateur || retour === 'mer'}
          secours={
            <CinemaFacadeStage
              programmationEnCours={facadeFilms}
              momentDuJour={semaine.moment}
              avatar={user?.avatar ?? null}
              reducedMotion={prefs.reduced_motion}
              fullscreen
              onSelectRoom={handleSelectRoom}
              onTapBoby={(r) => setParoleSecours(handleTapBoby(r))}
            />
          }
        />
      </div>

      {/* HUD supérieur Île C : capsule Bobines (ouvre la Boutique) & capsule d'échéance (ouvre Programme) */}
      <div className="ilec-place-top">
        <CompteurBobines
          solde={solde}
          to="/shop"
          variante="hud"
          className="ilec-place-top-btn"
          onClick={() => sound.click(1.05)}
        />

        <div className="ilec-place-top-right">
          <Link
            to="/programme"
            className="ilec-hud"
            onClick={() => sound.click(1.02)}
            aria-label={
              prog.semaineVerrouillee
                ? `Programmation verrouillée : résultats ${semaine.libelleTapeReportCourt}`
                : `${semaine.libelleVerrouillageCourt}, ${prog.nbSallesRemplies} sur 5 salles programmées`
            }
          >
            <span className="ilec-hud__main">
              {prog.semaineVerrouillee ? 'Verrouillée' : semaine.libelleVerrouillageCourt}
            </span>
            <span className="ilec-hud__sub">
              {prog.semaineVerrouillee
                ? `Tape Report ${semaine.libelleTapeReportCourt}`
                : `${prog.nbSallesRemplies}/5 salles programmées`}
            </span>
          </Link>

          {activeEvent && (
            <Link
              to={`/event/${activeEvent.slug}`}
              className="ilec-place-mini-link"
              onClick={() => sound.click(1.02)}
            >
              <CalendarRange size={12} aria-hidden="true" />
              <span>{activeEvent.title}</span>
            </Link>
          )}
        </div>
      </div>

      {ordinateur && <OrdinateurRetro onEteindre={() => setOrdinateur(false)} onChoisirSalle={(n) => handleSelectRoom(n, "Revenir à l'ordinateur")} />}

      <FeuilleEmbarquement ouverte={embarquement} onFermer={() => setEmbarquement(false)} />

      {retour && (
        <Traversee
          titre="Retour sur ton île"
          avatar={(user?.avatar ?? null) as unknown as Record<string, unknown> | null}
          prete
          mouvementReduit={mouvementReduit}
          onApproche={() => setRetour('approche')}
          onArrivee={() => {
            setRetour(null);
            // Recharger la page ne refait pas le voyage
            navigate('/', { replace: true, state: null });
          }}
        />
      )}

      {paroleSecours && (
        <div className="ilec-place-dialogue">
          <BulleBoby texte={paroleSecours} onClick={() => setParoleSecours(null)} />
        </div>
      )}

      {/* Tuile de La Place : OPEN (96 px) — le bouton téléphone rond est monté en bas à droite par AppShell */}
      <TuilesPlace
        ringProgress={packs.progression}
        timerLabel={timerLabel}
        packsPrets={packs.disponibles}
        openAriaLabel={packs.labelBouton}
      />
    </div>
  );
}
