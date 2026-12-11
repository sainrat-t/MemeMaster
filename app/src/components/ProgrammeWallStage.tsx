import React, { useMemo, useRef } from 'react';
import type { SalleFixe } from '../hooks/useProgrammation';
import { useStageLock } from '../hooks/useStageLock';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import s from './ProgrammeWallStage.module.css';

export interface ProgrammeWallStageProps {
  mode: 'prochaine' | 'en-cours';
  salles: SalleFixe[];
  reducedMotion?: boolean;
  onSelectRoom?: (salle: number) => void;
}

interface SlotBox {
  salle: number;
  left: string;
  top: string;
  width: string;
  height: string;
}

/** Coordonnées mesurées au sous-pixel sur /scenes/le-mur-prochaine.jpg (756×1344) */
const PROCHAINE_SLOTS: readonly SlotBox[] = [
  { salle: 1, left: '12.04%', top: '31.70%', width: '18.25%', height: '16.15%' },
  { salle: 2, left: '40.34%', top: '31.47%', width: '18.65%', height: '16.37%' },
  { salle: 3, left: '68.92%', top: '31.40%', width: '18.78%', height: '16.44%' },
  { salle: 4, left: '26.46%', top: '52.90%', width: '17.99%', height: '16.07%' },
  { salle: 5, left: '54.63%', top: '52.75%', width: '18.39%', height: '16.29%' },
];

/** Coordonnées mesurées au sous-pixel sur /scenes/les-5-portes.jpg (756×1344 · plan rapproché) */
const EN_COURS_SLOTS: readonly SlotBox[] = [
  { salle: 1, left: '8.33%', top: '30.95%', width: '10.71%', height: '11.61%' },
  { salle: 2, left: '26.46%', top: '30.95%', width: '10.85%', height: '11.61%' },
  { salle: 3, left: '44.58%', top: '30.95%', width: '10.98%', height: '11.76%' },
  { salle: 4, left: '62.70%', top: '30.95%', width: '10.85%', height: '11.68%' },
  { salle: 5, left: '80.95%', top: '30.95%', width: '10.71%', height: '11.61%' },
];

export function ProgrammeWallStage({
  mode,
  salles,
  onSelectRoom,
}: ProgrammeWallStageProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const stageDims = useStageLock(wrapRef);

  const slotDefs = mode === 'en-cours' ? EN_COURS_SLOTS : PROCHAINE_SLOTS;
  const backdropUrl = mode === 'en-cours' ? '/scenes/les-5-portes.jpg' : '/scenes/le-mur-prochaine.jpg';

  const mapped = useMemo(
    () =>
      slotDefs.map((def) => {
        const found = salles.find((it) => it.salle === def.salle);
        return {
          ...def,
          title: found?.slot?.title ?? null,
          posterUrl: found?.slot?.poster_path ? resolveTmdbPosterUrl(found.slot.poster_path) : null,
        };
      }),
    [slotDefs, salles],
  );

  return (
    <div ref={wrapRef} className={s.wrap}>
      <div
        className={s.stageLock}
        style={
          stageDims
            ? { width: `${stageDims.width}px`, height: `${stageDims.height}px` }
            : { width: '100%', height: '100%' }
        }
      >
        <img
          src={backdropUrl}
          alt={
            mode === 'en-cours'
              ? 'Les 5 portes verrouillées de la programmation en cours'
              : 'Le mur des 5 cadres de la prochaine programmation'
          }
          className={s.backdrop}
          draggable={false}
        />

        {mapped.map((slot) => (
          <button
            key={slot.salle}
            type="button"
            className={s.posterSlot}
            disabled={mode === 'en-cours' || !onSelectRoom}
            style={{
              left: slot.left,
              top: slot.top,
              width: slot.width,
              height: slot.height,
            }}
            aria-label={
              slot.title
                ? `Salle ${slot.salle} : ${slot.title}`
                : mode === 'en-cours'
                  ? `Salle ${slot.salle} libre`
                  : `Salle ${slot.salle} libre — programmer un film`
            }
            onClick={() => onSelectRoom?.(slot.salle)}
          >
            <span className={s.posterInner}>
              {slot.posterUrl ? (
                <>
                  <img src={slot.posterUrl} alt={slot.title || ''} className={s.posterImg} />
                  <span className={s.posterGlass} aria-hidden="true" />
                </>
              ) : (
                <span
                  className={`${s.posterEmpty}${mode === 'en-cours' ? ` ${s.posterEmptyDoor}` : ''}`}
                  aria-hidden="true"
                >
                  {mode === 'en-cours' ? '—' : '+'}
                </span>
              )}
            </span>

            <span
              className={mode === 'en-cours' ? s.doorMedallion : s.roomMedallion}
              aria-hidden="true"
            >
              {slot.salle}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
