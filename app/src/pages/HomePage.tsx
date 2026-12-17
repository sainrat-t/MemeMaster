// Lieu village : Accueil · La Place 3D (diorama plein écran + HUD parchemin minimal)
import React, { useCallback, useState } from 'react';
import { Bell, Clapperboard, Lock, Sparkles, Ticket } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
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

  const aProgrammationEnCours = Boolean(
    prog.programmationEnCours && prog.sallesEnCours.some((item) => Boolean(item.slot)),
  );
  const nbSallesEnCours = prog.sallesEnCours.filter((item) => Boolean(item.slot)).length;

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

      {/* HUD supérieur flottant : verrouillage + Bobines + notifications */}
      <div className={d.hudTop}>
        <div className={d.hudGroup}>
          <Link
            to="/programme"
            className={d.hudPill}
            onClick={() => sound.click(1.02)}
            aria-label={`Prochaine programmation : ${prog.nbSallesRemplies} sur 5 salles`}
          >
            <Clapperboard size={14} aria-hidden="true" />
            <span>
              {semaine.libelleVerrouillageCourt} · {prog.nbSallesRemplies}/5
            </span>
          </Link>

          {(aProgrammationEnCours || prog.dernierReport) && (
            <div className={d.hudRow}>
              {aProgrammationEnCours && (
                <Link
                  to="/programme/en-cours"
                  className={`${d.hudPill} ${d.hudPillCompact} ${d.hudPillGold}`}
                  onClick={() => sound.click(1.0)}
                >
                  <Lock size={11} aria-hidden="true" />
                  <span>En cours · {nbSallesEnCours}/5</span>
                </Link>
              )}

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
            className={d.openFab}
            onClick={() => sound.click(1.08)}
            aria-label={packs.labelBouton}
          >
            {packs.disponibles > 0 && (
              <span className={d.openFabCount}>{packs.disponibles}</span>
            )}
            <span className={d.openFabIcon} aria-hidden="true">
              <Ticket size={18} />
            </span>
            <span className={d.openFabLabel}>OPEN</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
