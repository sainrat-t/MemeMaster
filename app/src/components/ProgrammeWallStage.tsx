import React, { useEffect, useMemo, useRef, useState } from 'react';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import {
  ProgrammeWallScene3D,
  type ProgrammeWallSalleProp,
} from '../poc/scene/village/ProgrammeWallScene3D.js';
import type { SalleFixe } from '../hooks/useProgrammation';

export interface ProgrammeWallStageProps {
  mode: 'prochaine' | 'en-cours';
  salles: SalleFixe[];
  reducedMotion?: boolean;
  onSelectRoom?: (salle: number) => void;
}

export function ProgrammeWallStage({
  mode,
  salles,
  reducedMotion = false,
  onSelectRoom,
}: ProgrammeWallStageProps) {
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<ProgrammeWallScene3D | null>(null);

  const mapped = useMemo<ProgrammeWallSalleProp[]>(
    () =>
      [1, 2, 3, 4, 5].map((num) => {
        const found = salles.find((it) => it.salle === num);
        return {
          salle: num,
          title: found?.slot?.title ?? null,
          posterUrl: found?.slot?.poster_path ? resolveTmdbPosterUrl(found.slot.poster_path) : null,
        };
      }),
    [salles],
  );

  useEffect(() => {
    if (webglUnavailable) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let scene: ProgrammeWallScene3D;
    try {
      scene = new ProgrammeWallScene3D(canvas, {
        mode,
        salles: mapped,
        reducedMotion,
        onSelectRoom: onSelectRoom ?? null,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    sceneRef.current = scene;
    const onResize = () => scene.resize();
    window.addEventListener('resize', onResize);
    const ro =
      typeof ResizeObserver !== 'undefined' && wrapRef.current
        ? new ResizeObserver(() => scene.resize())
        : null;
    if (ro && wrapRef.current) ro.observe(wrapRef.current);

    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, webglUnavailable]);

  useEffect(() => {
    sceneRef.current?.updateProps({
      salles: mapped,
      reducedMotion,
      onSelectRoom: onSelectRoom ?? null,
    });
  }, [mapped, reducedMotion, onSelectRoom]);

  if (webglUnavailable) {
    return (
      <div
        ref={wrapRef}
        style={{
          width: '100%',
          height: '100%',
          background: 'var(--wood-mid)',
          display: 'grid',
          placeItems: 'center',
          padding: 20,
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 10,
            width: '100%',
            maxWidth: 320,
          }}
        >
          {mapped.map((m) => (
            <button
              key={m.salle}
              type="button"
              onClick={() => onSelectRoom?.(m.salle)}
              style={{
                aspectRatio: '2 / 3',
                borderRadius: 8,
                border: '2px solid var(--brass)',
                background: 'var(--wood-dark)',
                color: 'var(--brass-light)',
                overflow: 'hidden',
                padding: 0,
                fontFamily: 'var(--font-title)',
                fontWeight: 700,
              }}
            >
              {m.posterUrl ? (
                <img
                  src={m.posterUrl}
                  alt={m.title || `Salle ${m.salle}`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : (
                <span>{mode === 'en-cours' ? m.salle : '+'}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div ref={wrapRef} style={{ width: '100%', height: '100%' }}>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', touchAction: 'manipulation' }}
        aria-label={
          mode === 'en-cours'
            ? 'Les 5 portes de salle de la programmation en cours'
            : 'Le mur 3D des 5 cadres de la prochaine programmation'
        }
      />
    </div>
  );
}
