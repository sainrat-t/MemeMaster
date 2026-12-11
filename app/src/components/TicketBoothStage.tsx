import React, { useEffect, useRef, useState } from 'react';
import { TicketBoothScene3D } from '../poc/scene/village/TicketBoothScene3D.js';

export interface TicketBoothStageProps {
  reducedMotion?: boolean;
  onTapPack?: () => void;
}

/**
 * Diorama 3D « Au Guichet » : Boby (panda roux en groom) derrière son comptoir en bois
 * avec lanternes laiton et coffret lumineux de 5 cassettes prêt à être ouvert.
 */
export function TicketBoothStage({ reducedMotion = false, onTapPack }: TicketBoothStageProps) {
  const [webglFailed, setWebglFailed] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<TicketBoothScene3D | null>(null);

  useEffect(() => {
    if (webglFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let scene: TicketBoothScene3D;
    try {
      scene = new TicketBoothScene3D(canvas, {
        reducedMotion,
        onTapPack: onTapPack ?? null,
      });
    } catch {
      setWebglFailed(true);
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
  }, [webglFailed]);

  useEffect(() => {
    sceneRef.current?.updateProps({
      reducedMotion,
      onTapPack: onTapPack ?? null,
    });
  }, [reducedMotion, onTapPack]);

  if (webglFailed) return null;

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 4,
        borderRadius: 'var(--radius-m)',
        overflow: 'hidden',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
        aria-label="Boby derrière le guichet du cinéma avec ton pack de 5 cassettes"
      />
    </div>
  );
}
