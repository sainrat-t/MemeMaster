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
}: CinemaFacadeStageProps) {
  const effectiveReduced = reducedMotion || prefersOsReducedMotion();
  const [webglUnavailable, setWebglUnavailable] = useState(false);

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

  // Monte la scène 3D toon légère sauf si prefers-reduced-motion ou WebGL indisponible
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
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    sceneRef.current = scene;
    const onResize = () => scene.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      scene.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveReduced, webglUnavailable]);

  // Synchronise les props sans recréer le renderer WebGL
  useEffect(() => {
    sceneRef.current?.updateProps({
      programmationEnCours: resolvedPosters,
      momentDuJour,
      avatar: avatar as Record<string, unknown> | null,
      reducedMotion: effectiveReduced,
    });
  }, [resolvedPosters, momentDuJour, avatar, effectiveReduced]);

  const showFallback = effectiveReduced || webglUnavailable;

  return (
    <div className={s.facadeWrap} data-moment={momentDuJour}>
      {showFallback ? (
        <>
          <svg
            className={s.fallbackSvg}
            viewBox="0 0 400 225"
            role="img"
            aria-label={`Façade du cinéma de village (${MOMENT_LABEL[momentDuJour]})`}
          >
            <rect width="400" height="225" fill="var(--scene-sky-top)" />
            <rect y="180" width="400" height="45" fill="var(--scene-ground)" />
            {/* Sapins latéraux */}
            <path d="M46 112 L74 176 H18 Z" fill="var(--scene-tree)" />
            <path d="M354 110 L384 176 H324 Z" fill="var(--scene-tree)" />
            {/* Façade du cinéma */}
            <rect x="70" y="54" width="260" height="132" rx="6" fill="var(--scene-facade)" />
            <rect x="60" y="42" width="280" height="20" rx="8" fill="var(--scene-roof)" />
            {/* Marquise + ampoules */}
            <rect x="130" y="122" width="140" height="16" rx="5" fill="var(--marquee-bg)" />
            <circle cx="144" cy="130" r="3" fill="var(--scene-bulb)" />
            <circle cx="172" cy="130" r="3" fill="var(--scene-bulb)" />
            <circle cx="200" cy="130" r="3" fill="var(--scene-bulb)" />
            <circle cx="228" cy="130" r="3" fill="var(--scene-bulb)" />
            <circle cx="256" cy="130" r="3" fill="var(--scene-bulb)" />
            {/* Porte cintrée + hublots */}
            <path d="M178 186 V152 A22 22 0 0 1 222 152 V186 Z" fill="var(--scene-door)" />
            <circle cx="122" cy="158" r="14" fill="var(--scene-window)" />
            <circle cx="278" cy="158" r="14" fill="var(--scene-window)" />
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
      <span className={s.facadeBadge}>{MOMENT_LABEL[momentDuJour]}</span>
    </div>
  );
}
