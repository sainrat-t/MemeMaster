// Lieu village : Accueil · La Place 3D (diorama plein écran + HUD parchemin minimal)
import React, { useCallback, useEffect, useId, useState } from 'react';
import { Bell, CalendarRange, Clapperboard, Lock, Sparkles, Ticket } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import type { MonthlyEventSummary } from '../api/types';
import { CinemaFacadeStage, type FacadeFilmSlot } from '../components/CinemaFacadeStage';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { usePacks } from '../hooks/usePacks';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import type { BobyReaction } from '../poc/scene/village/bobyReactions';
import { sound } from '../poc/sound.js';
import { CompteurBobines } from '../ui';
import d from './DioramaScreens.module.css';

export function HomePage() {
  const navigate = useNavigate();
  const { user, prefs, unreadCount } = useApp();
  const { solde } = useBobines();
  const semaine = useSemaine();
  const prog = useProgrammation();
  const packs = usePacks();

  const [bobyVisible, setBobyVisible] = useState(true);
  const [bobyReactionLine, setBobyReactionLine] = useState<string | null>(null);
  const [activeEvent, setActiveEvent] = useState<MonthlyEventSummary | null>(null);
  const openRingGradId = useId();
  const ringProgress = Math.max(0, Math.min(1, packs.progression));
  const ringOffset = 100 - ringProgress * 100;

  useEffect(() => {
    api
      .listMonthlyEvents()
      .then((list) => setActiveEvent(list.find((ev) => ev.is_active) ?? list[0] ?? null))
      .catch(() => {});
  }, []);

  const aProgrammationEnCours = Boolean(
    prog.programmationEnCours && prog.sallesEnCours.some((item) => Boolean(item.slot)),
  );

  // Sur la marquise : affiche la programmation en cours si verrouillée, sinon les affiches en cours de préparation
  const sourceMarquise = aProgrammationEnCours ? prog.sallesEnCours : prog.sallesProchaines;
  const facadeFilms: FacadeFilmSlot[] = sourceMarquise.map((item) => ({
    salle: item.salle,
    title: item.slot?.title ?? null,
    posterPath: item.slot?.poster_path ?? null,
  }));

  const repliqueMoment =
    semaine.moment === 'nuit'
      ? REPLIQUES.accueilNuit
      : semaine.moment === 'soir'
        ? REPLIQUES.accueilSoir
        : REPLIQUES.accueilJour;

  const handleSelectRoom = useCallback(
    (salle: number) => {
      sound.click(1.04);
      if (aProgrammationEnCours) {
        navigate('/programme/en-cours');
      } else {
        navigate(`/programme/choisir/${salle}`);
      }
    },
    [aProgrammationEnCours, navigate],
  );

  const handleTapBoby = useCallback((reaction?: BobyReaction) => {
    sound.click(1.08);
    if (reaction?.line) {
      setBobyReactionLine(reaction.line);
    }
    setBobyVisible(true);
  }, []);

  return (
    <div className={d.dioramaViewport} data-moment={semaine.moment}>
      {/* Scène 3D plein écran : La Place du Cinéma */}
      <div className={d.dioramaCanvasLayer}>
        <CinemaFacadeStage
          programmationEnCours={facadeFilms}
          momentDuJour={semaine.moment}
          avatar={user?.avatar ?? null}
          reducedMotion={prefs.reduced_motion}
          fullscreen
          onSelectRoom={handleSelectRoom}
          onTapBoby={handleTapBoby}
        />
      </div>

      {/* HUD supérieur flottant : programmation unique + événement mensuel + Bobines + notifications */}
      <div className={d.hudTop}>
        <div className={d.hudGroup}>
          <Link
            to="/programme"
            className={`${d.hudPill}${prog.semaineVerrouillee ? ` ${d.hudPillGold}` : ''}`}
            onClick={() => sound.click(1.02)}
            aria-label={
              prog.semaineVerrouillee
                ? `Programmation verrouillée : résultats ${semaine.libelleTapeReportCourt}`
                : `Ma programmation : ${prog.nbSallesRemplies} sur 5 salles`
            }
          >
            {prog.semaineVerrouillee ? (
              <Lock size={13} aria-hidden="true" />
            ) : (
              <Clapperboard size={14} aria-hidden="true" />
            )}
            <span>
              {prog.semaineVerrouillee
                ? `Verrouillée · ${semaine.libelleTapeReportCourt}`
                : `${semaine.libelleVerrouillageCourt} · ${prog.nbSallesRemplies}/5`}
            </span>
          </Link>

          {(prog.dernierReport || activeEvent) && (
            <div className={d.hudRow}>
              {prog.dernierReport && (
                <Link
                  to="/tape-report"
                  className={`${d.hudPill} ${d.hudPillCompact} ${d.hudPillGold}`}
                  onClick={() => sound.click(1.02)}
                >
                  <Sparkles size={11} aria-hidden="true" />
                  <span>Tape Report</span>
                </Link>
              )}

              {activeEvent && (
                <Link
                  to={`/event/${activeEvent.slug}`}
                  className={`${d.hudPill} ${d.hudPillCompact}`}
                  onClick={() => sound.click(1.02)}
                >
                  <CalendarRange size={11} aria-hidden="true" />
                  <span>{activeEvent.title}</span>
                </Link>
              )}
            </div>
          )}
        </div>

        <div className={d.hudRight}>
          <CompteurBobines solde={solde} to="/shop" onClick={() => sound.click(1.05)} />
          <Link
            to="/notifications"
            className={d.hudIconBtn}
            aria-label={FR.a11y.notifications(unreadCount)}
            onClick={() => sound.click(0.96)}
          >
            <Bell size={16} aria-hidden="true" />
            {unreadCount > 0 && (
              <span className={d.hudBadgeDot}>{unreadCount > 9 ? '9+' : unreadCount}</span>
            )}
          </Link>
        </div>
      </div>

      {/* HUD inférieur flottant : mot de Boby discret + bouton OPEN */}
      <div className={d.hudBottom}>
        <div className={d.hudBottomRow}>
          {bobyVisible ? (
            <button
              type="button"
              className={d.bobyWhisper}
              onClick={() => {
                sound.click(0.95);
                setBobyVisible(false);
              }}
              aria-label="Masquer le mot de Boby"
            >
              <span className={d.bobyWhisperText}>
                <span className={d.bobyWhisperName}>Boby</span>
                {bobyReactionLine || repliqueMoment.texte}
              </span>
            </button>
          ) : (
            <span />
          )}

          <Link
            to="/open"
            className={`${d.openFab} ${packs.estPlein ? d.openFabFull : ''} ${packs.disponibles === 0 ? d.openFabEmpty : ''}`}
            onClick={() => sound.click(1.08)}
            aria-label={packs.labelBouton}
          >
            {/* Jauge de recharge temps réel : 1 tour complet du contour = 1 nouveau pack gratuit */}
            <svg
              className={d.openFabRing}
              viewBox="0 0 82 82"
              aria-hidden="true"
              focusable="false"
            >
              <defs>
                <linearGradient id={openRingGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--brass-light)" />
                  <stop offset="52%" stopColor="var(--brass)" />
                  <stop offset="100%" stopColor="var(--accent-2)" />
                </linearGradient>
              </defs>
              <path
                className={d.openFabRingTrack}
                d="M 41 2.5 H 60 A 19.5 19.5 0 0 1 79.5 22 V 60 A 19.5 19.5 0 0 1 60 79.5 H 22 A 19.5 19.5 0 0 1 2.5 60 V 22 A 19.5 19.5 0 0 1 22 2.5 Z"
              />
              <path
                className={d.openFabRingFill}
                d="M 41 2.5 H 60 A 19.5 19.5 0 0 1 79.5 22 V 60 A 19.5 19.5 0 0 1 60 79.5 H 22 A 19.5 19.5 0 0 1 2.5 60 V 22 A 19.5 19.5 0 0 1 22 2.5 Z"
                pathLength={100}
                stroke={`url(#${openRingGradId})`}
                strokeDasharray="100"
                strokeDashoffset={ringOffset}
                style={{ opacity: ringProgress > 0.002 ? 1 : 0 }}
              />
            </svg>
            <span
              className={`${d.openFabCount} ${packs.disponibles === 0 ? d.openFabCountEmpty : ''}`}
            >
              {packs.bonus > 0
                ? `${packs.charges}/${packs.maxCharges}+${packs.bonus}`
                : `${packs.charges}/${packs.maxCharges}`}
            </span>
            <span className={d.openFabIcon} aria-hidden="true">
              <Ticket size={17} />
            </span>
            <span className={d.openFabLabel}>OPEN</span>
            <span className={`${d.openFabTimer} ${packs.estPlein ? d.openFabTimerReady : ''}`}>
              {packs.countdownCourt}
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
