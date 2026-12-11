// Lieu village : Programme · Les 5 portes verrouillées (En cours · diorama 3D plein écran)
import React from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ProgrammeWallStage } from '../components/ProgrammeWallStage';
import { useApp } from '../context/AppContext';
import { useCineClub } from '../hooks/useCineClub';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { CATEGORIES, FR } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import { Etiquette } from '../ui';
import d from './DioramaScreens.module.css';

export function ProgrammationEnCoursPage() {
  const navigate = useNavigate();
  const { prefs } = useApp();
  const semaine = useSemaine();
  const prog = useProgrammation();
  const club = useCineClub();

  const enCours = prog.programmationEnCours;
  const brouillardLeve = Boolean(enCours?.fog_lifted ?? club.fogLifted);

  return (
    <div className={d.dioramaViewport} data-moment={semaine.moment}>
      {/* Scène 3D plein écran : Les 5 portes bois + cadenas laiton */}
      <div className={d.dioramaCanvasLayer}>
        <ProgrammeWallStage
          mode="en-cours"
          salles={prog.sallesEnCours}
          reducedMotion={prefs.reduced_motion}
        />
      </div>

      {/* En-tête parchemin fin */}
      <header className={d.parchmentHeader}>
        <div>
          <h1 className={d.parchmentTitle}>{FR.segments.enCours}</h1>
          <span className={d.parchmentSub}>
            {enCours?.week_key ? `${enCours.week_key} · ` : ''}
            {CATEGORIES.tapeReport} : {semaine.compteAReboursTapeReport}
          </span>
        </div>

        <button
          type="button"
          className={`${d.hudPill} ${d.hudPillCompact}`}
          onClick={() => {
            sound.click(1.0);
            navigate('/programme');
          }}
        >
          {FR.segments.prochaine}
        </button>
      </header>

      {/* Liste parchemin des 5 salles verrouillées (zéro score partiel, M§0.3 #2) */}
      <div className={d.hudBottom}>
        <div className={d.programmeSlotStrip}>
          {prog.sallesEnCours.map((item) => (
            <div key={item.salle} className={d.programmeSlotRow}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span className={d.programmeSlotNum}>{item.salle}</span>
                <span
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.slot ? item.slot.title : 'Salle libre'}
                </span>
              </div>
              {item.slot ? (
                <Lock size={13} aria-hidden="true" style={{ flex: 'none', color: 'var(--brass-deep)' }} />
              ) : null}
            </div>
          ))}

          {club.hasClub && club.data?.club_name && (
            <button
              type="button"
              className={d.programmeSlotRow}
              style={{ cursor: 'pointer', background: 'var(--bobines-bg)', borderColor: 'var(--bobines-border)' }}
              onClick={() => {
                sound.click(1.02);
                navigate('/cinema');
              }}
            >
              <span>Ciné-Club · {club.data.club_name}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Etiquette ton="or">
                  {brouillardLeve ? 'Voir les salles' : FR.duel.cacheJusqua}
                </Etiquette>
                <ChevronRight size={14} aria-hidden="true" />
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
