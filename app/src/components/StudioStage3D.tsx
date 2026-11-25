import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StudioScene } from '../poc/scene/StudioScene.js';

export interface StudioStage3DHandle {
  scene: StudioScene | null;
}

interface StudioStage3DProps {
  height?: number | string;
  fullStage?: boolean;
  onReady?: (scene: StudioScene) => void;
  onTapObject?: (mode: string) => void;
  reducedMotion?: boolean;
  children?: React.ReactNode;
}

export const StudioStage3D = forwardRef<StudioStage3DHandle, StudioStage3DProps>(
  function StudioStage3D({ height = 280, fullStage = false, onReady, onTapObject, reducedMotion = false, children }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const sceneRef = useRef<StudioScene | null>(null);
    const tapRef = useRef(onTapObject);
    tapRef.current = onTapObject;

    useImperativeHandle(ref, () => ({
      get scene() {
        return sceneRef.current;
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const scene = new StudioScene(canvas, {
        onTapObject: (mode: string) => tapRef.current?.(mode),
      });
      scene.reducedMotion = reducedMotion;
      sceneRef.current = scene;
      onReady?.(scene);
      return () => {
        scene.dispose();
        sceneRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      if (sceneRef.current) {
        sceneRef.current.reducedMotion = reducedMotion;
      }
    }, [reducedMotion]);

    return (
      <div className={`stage-box${fullStage ? ' full-stage' : ''}`} style={fullStage ? undefined : { height }}>
        <canvas ref={canvasRef} aria-label="Interactive 3D booster and mini-cassette viewer" />
        {children}
      </div>
    );
  },
);
