import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StudioScene } from '../poc/scene/StudioScene.js';
import { THEME_CHANGE_EVENT, type AppTheme } from '../styles/theme';

export interface StudioStage3DHandle {
  scene: StudioScene | null;
}

interface StudioStage3DProps {
  height?: number | string;
  fullStage?: boolean;
  vcrPlaybackActive?: boolean;
  onReady?: (scene: StudioScene) => void;
  onTapObject?: (mode: string) => void;
  reducedMotion?: boolean;
  children?: React.ReactNode;
}

export const StudioStage3D = forwardRef<StudioStage3DHandle, StudioStage3DProps>(
  function StudioStage3D(
    { height = 280, fullStage = false, vcrPlaybackActive = false, onReady, onTapObject, reducedMotion = false, children },
    ref,
  ) {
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
      const onThemeChange = (e: Event) => {
        const next = (e as CustomEvent<AppTheme>).detail;
        scene.setStageAmbience?.(next === 'village' ? 'village' : 'dark');
      };
      window.addEventListener(THEME_CHANGE_EVENT, onThemeChange);
      return () => {
        window.removeEventListener(THEME_CHANGE_EVENT, onThemeChange);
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

    // Trigger immediate WebGL resize when entering/leaving VCR theater mode
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      const raf = requestAnimationFrame(() => scene.resize());
      return () => cancelAnimationFrame(raf);
    }, [vcrPlaybackActive]);

    return (
      <div
        className={`stage-box${fullStage ? ' full-stage' : ''}${vcrPlaybackActive ? ' vcr-active' : ''}${
          reducedMotion ? ' vcr-reduced' : ''
        }`}
        style={fullStage || vcrPlaybackActive ? undefined : { height }}
      >
        <div className="stage-canvas-frame">
          <canvas ref={canvasRef} aria-label="Vue 3D interactive de la cassette et du pack" />
          {children}
        </div>
        <div className="vcr-drawer-host" />
      </div>
    );
  },
);
