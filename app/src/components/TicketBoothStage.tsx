import React, { useEffect, useRef, useState } from 'react';
import { useStageLock } from '../hooks/useStageLock';
import { DecorMonde } from '../monde/DecorMonde';
import { TicketBoothOverlay3D } from '../poc/scene/village/TicketBoothOverlay3D.js';
import type { RepliqueMessage } from '../i18n/repliques';
import { BulleBoby } from '../ui';
import { PopcornRechargeGauge, type PopcornRechargeGaugeProps } from './PopcornRechargeGauge';

export interface TicketBoothStageProps {
  boosterType?: string;
  reducedMotion?: boolean;
  hasPack?: boolean;
  onTapPack?: () => void;
  /** Ce que Boby dit, au-dessus de sa tête. Un toucher ferme la bulle. */
  replique?: Pick<RepliqueMessage, 'texte' | 'expression'>;
  /** Jauge boîte de pop-corn posée sur le comptoir à côté de Boby. */
  popcornGauge?: Omit<PopcornRechargeGaugeProps, 'reducedMotion'>;
}

/**
 * Scène 2.5D « Au Guichet » : décor pré-rendu 9:16 + Boby en 3D derrière le comptoir
 * et mallette 3D `BoosterCase3D` de 5 cassettes au premier plan (calque 3D synchronisé).
 */
export function TicketBoothStage({
  boosterType = 'global',
  reducedMotion = false,
  hasPack = true,
  onTapPack,
  popcornGauge,
  replique,
}: TicketBoothStageProps) {
  const [webglFailed, setWebglFailed] = useState(false);
  const [bulleFermee, setBulleFermee] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<TicketBoothOverlay3D | null>(null);
  const stageDims = useStageLock(wrapRef);

  useEffect(() => {
    if (webglFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let overlay: TicketBoothOverlay3D;
    try {
      overlay = new TicketBoothOverlay3D(canvas, {
        boosterType,
        reducedMotion,
        hasPack,
        onTapPack: onTapPack ?? null,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    overlayRef.current = overlay;
    return () => {
      overlay.dispose();
      overlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglFailed]);

  useEffect(() => {
    if (stageDims) {
      overlayRef.current?.resize();
    }
  }, [stageDims]);

  useEffect(() => {
    overlayRef.current?.updateProps({
      reducedMotion,
      hasPack,
      onTapPack: onTapPack ?? null,
    });
  }, [reducedMotion, hasPack, onTapPack]);

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 1,
        overflow: 'hidden',
        background: 'var(--wood-dark)',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          width: stageDims ? `${stageDims.width}px` : '100%',
          height: stageDims ? `${stageDims.height}px` : '100%',
          overflow: 'hidden',
        }}
      >
        <DecorMonde
          vue="guichet"
          secours="/scenes/le-guichet.jpg"
          alt="Le guichet du cinéma"
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'fill',
            display: 'block',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />
        {!webglFailed && (
          <canvas
            ref={canvasRef}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              display: 'block',
              touchAction: 'none',
              zIndex: 2,
            }}
            aria-label="Boby derrière le guichet du cinéma avec ton pack de 5 cassettes"
          />
        )}
        {replique && !bulleFermee && (
          <div style={{ position: 'absolute', left: '50%', bottom: '67.5%', width: 'min(66%, 270px)', transform: 'translateX(-50%)', zIndex: 4 }}>
            <BulleBoby texte={replique.texte} expression={replique.expression} pointe={{ vers: 'bas' }} onClick={() => setBulleFermee(true)} />
          </div>
        )}
        {popcornGauge && (
          <div
            style={{
              position: 'absolute',
              left: '73%',
              top: '55.5%',
              width: '21%',
              transform: 'translateY(-82%)',
              zIndex: 3,
              pointerEvents: 'auto',
            }}
          >
            <PopcornRechargeGauge {...popcornGauge} reducedMotion={reducedMotion} />
          </div>
        )}
      </div>
    </div>
  );
}
