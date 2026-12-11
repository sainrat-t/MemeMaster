import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AvatarConfig } from '../api/types';
import type { MomentDuJour } from '../domain/semaine';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { CinemaFacadeScene3D, type FacadePosterProp } from '../poc/scene/village/CinemaFacadeScene3D.js';
import s from './CinemaFacadeStage.module.css';

export interface FacadeFilmSlot {
  salle: number;
  title?: string | null;
  posterPath?: string | null;
}

export interface CinemaFacadeStageProps {
  /** 100 % pilotée par props (règle 3 B3 — zéro fetch interne). */
  programmationEnCours: FacadeFilmSlot[];
  momentDuJour: MomentDuJour;
  avatar?: AvatarConfig;
  reducedMotion?: boolean;
  fullscreen?: boolean;
  onSelectRoom?: (salle: number) => void;
  onTapBoby?: () => void;
}

const MOMENT_LABEL: Record<MomentDuJour, string> = {
  jour: 'La place · Jour',
  soir: 'La place · Soir',
  nuit: 'La place · Nuit',
};

function prefersOsReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function CinemaFacadeStage({
  programmationEnCours,
  momentDuJour,
  avatar = null,
  reducedMotion = false,
  fullscreen = false,
  onSelectRoom,
  onTapBoby,
}: CinemaFacadeStageProps) {
  const effectiveReduced = reducedMotion || prefersOsReducedMotion();
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<CinemaFacadeScene3D | null>(null);

  const resolvedPosters = useMemo<FacadePosterProp[]>(
    () =>
      [1, 2, 3, 4, 5].map((num) => {
        const found = programmationEnCours.find((it) => it.salle === num);
        return {
          salle: num,
          title: found?.title ?? null,
          posterUrl: found?.posterPath ? resolveTmdbPosterUrl(found.posterPath) : null,
        };
      }),
    [programmationEnCours],
  );

  useEffect(() => {
    if (effectiveReduced || webglUnavailable) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let scene: CinemaFacadeScene3D;
    try {
      scene = new CinemaFacadeScene3D(canvas, {
        programmationEnCours: resolvedPosters,
        momentDuJour,
        avatar: avatar as Record<string, unknown> | null,
        reducedMotion: false,
        onSelectRoom: onSelectRoom ?? null,
        onTapBoby: onTapBoby ?? null,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    sceneRef.current = scene;
    const onResize = () => scene.resize();
    window.addEventListener('resize', onResize);
    const ro = typeof ResizeObserver !== 'undefined' && wrapRef.current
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
  }, [effectiveReduced, webglUnavailable]);

  useEffect(() => {
    sceneRef.current?.updateProps({
      programmationEnCours: resolvedPosters,
      momentDuJour,
      avatar: avatar as Record<string, unknown> | null,
      reducedMotion: effectiveReduced,
      onSelectRoom: onSelectRoom ?? null,
      onTapBoby: onTapBoby ?? null,
    });
  }, [resolvedPosters, momentDuJour, avatar, effectiveReduced, onSelectRoom, onTapBoby]);

  const showFallback = effectiveReduced || webglUnavailable;

  return (
    <div
      ref={wrapRef}
      className={fullscreen ? s.facadeWrapFull : s.facadeWrap}
      data-moment={momentDuJour}
    >
      {showFallback ? (
        <>
          <svg
            className={s.fallbackSvg}
            viewBox="0 0 400 500"
            preserveAspectRatio="xMidYMid slice"
            role="img"
            aria-label={`Façade du cinéma de village (${MOMENT_LABEL[momentDuJour]})`}
          >
            <rect width="400" height="500" fill="var(--scene-sky-top)" />
            <rect y="360" width="400" height="140" fill="var(--scene-ground)" />
            <rect x="65" y="135" width="270" height="235" rx="8" fill="var(--scene-facade)" />
            <rect x="52" y="122" width="296" height="24" rx="10" fill="var(--scene-roof)" />
            <rect x="78" y="182" width="244" height="82" rx="6" fill="var(--wood-dark)" />
            <path d="M168 370 V306 A32 32 0 0 1 232 306 V370 Z" fill="var(--scene-door)" />
          </svg>
          <div className={s.fallbackPosters} aria-hidden="true">
            {resolvedPosters.map((p) => (
              <div key={p.salle} className={s.fallbackPosterSlot}>
                {p.posterUrl ? (
                  <img src={p.posterUrl} alt="" className={s.fallbackPosterImg} />
                ) : (
                  <span>{p.salle}</span>
                )}
              </div>
            ))}
          </div>
        </>
      ) : (
        <canvas
          ref={canvasRef}
          className={s.facadeCanvas}
          aria-label={`Façade 3D toon du cinéma (${MOMENT_LABEL[momentDuJour]}) avec Boby devant le guichet`}
        />
      )}
      {!fullscreen && <span className={s.facadeBadge}>{MOMENT_LABEL[momentDuJour]}</span>}
    </div>
  );
}
