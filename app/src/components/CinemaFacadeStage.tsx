import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AvatarConfig } from '../api/types';
import type { MomentDuJour } from '../domain/semaine';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { PlaceVillagersOverlay3D } from '../poc/scene/village/PlaceVillagersOverlay3D.js';
import type { BobyReaction } from '../poc/scene/village/bobyReactions';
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
  onTapBoby?: (reaction?: BobyReaction) => void;
}

const MOMENT_LABEL: Record<MomentDuJour, string> = {
  jour: 'La place · Jour',
  soir: 'La place · Soir',
  nuit: 'La place · Nuit',
};

const BACKDROP_URL: Record<MomentDuJour, string> = {
  jour: '/scenes/la-place-jour.jpg',
  soir: '/scenes/la-place-soir.jpg',
  nuit: '/scenes/la-place-nuit.jpg',
};

/**
 * Coordonnées exactes (mesurées au sous-pixel sur le décor maître rapproché 756×1344)
 * des 5 grands cadres de la marquise du cinéma.
 */
const MARQUEE_SLOTS: readonly {
  salle: number;
  left: string;
  top: string;
  width: string;
  height: string;
}[] = [
  { salle: 1, left: '13.62%', top: '45.16%', width: '11.24%', height: '10.12%' },
  { salle: 2, left: '29.10%', top: '45.16%', width: '11.24%', height: '10.12%' },
  { salle: 3, left: '44.71%', top: '45.16%', width: '11.24%', height: '10.12%' },
  { salle: 4, left: '60.19%', top: '45.16%', width: '11.24%', height: '10.12%' },
  { salle: 5, left: '75.66%', top: '45.16%', width: '11.24%', height: '10.12%' },
];

const STAGE_ASPECT = 9 / 16;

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
  const [stageDims, setStageDims] = useState<{ width: number; height: number } | null>(null);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<PlaceVillagersOverlay3D | null>(null);

  const resolvedPosters = useMemo(
    () =>
      MARQUEE_SLOTS.map((slot) => {
        const found = programmationEnCours.find((it) => it.salle === slot.salle);
        return {
          ...slot,
          title: found?.title ?? null,
          posterUrl: found?.posterPath ? resolveTmdbPosterUrl(found.posterPath) : null,
        };
      }),
    [programmationEnCours],
  );

  // Calcule la taille exacte 9:16 couvrant le viewport (comme object-fit: cover synchronisé)
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const compute = () => {
      const vw = wrap.clientWidth || 390;
      const vh = wrap.clientHeight || 700;
      const viewAspect = vw / vh;
      let width: number;
      let height: number;
      if (viewAspect > STAGE_ASPECT) {
        // Écran plus large que 9:16 : cale sur la largeur
        width = vw;
        height = Math.round(vw / STAGE_ASPECT);
      } else {
        // Écran plus haut/étroit que 9:16 : cale sur la hauteur
        height = vh;
        width = Math.round(vh * STAGE_ASPECT);
      }
      setStageDims({ width, height });
    };

    compute();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(compute) : null;
    ro?.observe(wrap);
    window.addEventListener('resize', compute);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', compute);
    };
  }, []);

  // Monte le calque 3D transparent (Boby + villageois du joueur sur le parvis pavé)
  useEffect(() => {
    if (webglUnavailable) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let overlay: PlaceVillagersOverlay3D;
    try {
      overlay = new PlaceVillagersOverlay3D(canvas, {
        momentDuJour,
        avatar: avatar as Record<string, unknown> | null,
        reducedMotion: effectiveReduced,
        onTapBoby: onTapBoby ?? null,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    overlayRef.current = overlay;
    return () => {
      overlay.dispose();
      overlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglUnavailable]);

  // Redimensionne le canvas 3D dès que la boîte 9:16 change
  useEffect(() => {
    if (stageDims) {
      overlayRef.current?.resize();
    }
  }, [stageDims]);

  // Synchronise les props sans recréer le renderer WebGL
  useEffect(() => {
    overlayRef.current?.updateProps({
      momentDuJour,
      avatar: avatar as Record<string, unknown> | null,
      reducedMotion: effectiveReduced,
      onTapBoby: onTapBoby ?? null,
    });
  }, [momentDuJour, avatar, effectiveReduced, onTapBoby]);

  const backdropSrc = BACKDROP_URL[momentDuJour] || BACKDROP_URL.jour;

  return (
    <div
      ref={wrapRef}
      className={fullscreen ? s.facadeWrapFull : s.facadeWrap}
      data-moment={momentDuJour}
    >
      <div
        className={s.stageLock}
        style={
          stageDims
            ? { width: `${stageDims.width}px`, height: `${stageDims.height}px` }
            : { width: '100%', height: '100%' }
        }
      >
        {/* Couche 1 : Décor pré-rendu 2.5D jour / soir / nuit */}
        <img
          src={backdropSrc}
          alt={`La Place du Cinéma (${MOMENT_LABEL[momentDuJour]})`}
          className={s.backdropImg}
          draggable={false}
        />

        {/* Couche 2 : Boby & le villageois du joueur en 3D temps réel sur les pavés */}
        {!webglUnavailable && (
          <canvas
            ref={canvasRef}
            className={s.villagersCanvas}
            aria-label="Boby et ton villageois en 3D sur le parvis du cinéma"
          />
        )}

        {/* Couche 3 : Les 5 vraies affiches TMDB cliquables dans les cadres de la marquise */}
        {resolvedPosters.map((slot) => (
          <button
            key={slot.salle}
            type="button"
            className={s.marqueePosterBtn}
            style={{
              left: slot.left,
              top: slot.top,
              width: slot.width,
              height: slot.height,
            }}
            aria-label={
              slot.title
                ? `Salle ${slot.salle} : ${slot.title}`
                : `Salle ${slot.salle} libre — programmer un film`
            }
            onClick={() => onSelectRoom?.(slot.salle)}
          >
            {slot.posterUrl ? (
              <>
                <img src={slot.posterUrl} alt={slot.title || ''} className={s.marqueePosterImg} />
                <span className={s.marqueePosterGlass} aria-hidden="true" />
              </>
            ) : (
              <span className={s.marqueePosterEmpty} aria-hidden="true">
                <span className={s.marqueePosterPlus}>+</span>
                <span className={s.marqueePosterNum}>{slot.salle}</span>
              </span>
            )}
          </button>
        ))}
      </div>

      {!fullscreen && <span className={s.facadeBadge}>{MOMENT_LABEL[momentDuJour]}</span>}
    </div>
  );
}
