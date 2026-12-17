import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import * as THREE from 'three';
import type {
  AccessoireJoueurId,
  AvatarConfig,
  ChapeauJoueurId,
  EspeceJoueurId,
  TenueJoueurId,
  VillageoisAvatarConfig,
} from '../api/types';
import { createVillageois, type VillageoisInstance } from '../poc/scene/village/Villageois3D.js';
import { CHAPEAUX_CATALOG } from '../poc/scene/village/chapeaux.js';
import { getEspecesLancementList, getEspeceSpec, isEspeceLancement } from '../poc/scene/village/especes.js';
import { OBJETS_CATALOG } from '../poc/scene/village/objets.js';
import { getVillagerPortraitUrl } from '../poc/scene/village/portraitRenderer.js';
import { TENUES_JOUEUR } from '../poc/scene/village/tenues.js';
import { sound } from '../poc/sound.js';
import { Bouton, Etiquette } from '../ui';
import s from './LogeVillageois3D.module.css';

export interface LogeVillageois3DProps {
  initialAvatar: AvatarConfig | null;
  reducedMotion?: boolean;
  saving?: boolean;
  onSave: (avatar: VillageoisAvatarConfig) => Promise<void>;
}

const DEFAULT_AVATAR: VillageoisAvatarConfig = {
  espece: 'lapin',
  fourrure: 0,
  tenue: 'ouvreur',
  chapeau: null,
  accessoire: null,
};

function sanitizeInitialAvatar(raw: AvatarConfig | null): VillageoisAvatarConfig {
  if (!raw || !isEspeceLancement(raw.espece)) {
    return { ...DEFAULT_AVATAR };
  }
  const spec = getEspeceSpec(raw.espece);
  const maxFur = Math.max(0, (spec.fourrures?.length || 1) - 1);
  const fourrure = Math.max(0, Math.min(maxFur, Number.isFinite(raw.fourrure) ? raw.fourrure : 0));
  const allowedTenues = new Set<string>(['aucune', 'ouvreur', 'projectionniste', 'confiseur']);
  const tenue = (allowedTenues.has(raw.tenue) ? raw.tenue : 'ouvreur') as TenueJoueurId;
  const chapeau =
    raw.chapeau === 'casquette' || raw.chapeau === 'beret' ? (raw.chapeau as ChapeauJoueurId) : null;
  const accessoire =
    raw.accessoire === 'popcorn' || raw.accessoire === 'ticket' || raw.accessoire === 'cassette'
      ? (raw.accessoire as AccessoireJoueurId)
      : null;

  return {
    espece: raw.espece as EspeceJoueurId,
    fourrure,
    tenue,
    chapeau,
    accessoire,
  };
}

export function LogeVillageois3D({
  initialAvatar,
  reducedMotion = false,
  saving = false,
  onSave,
}: LogeVillageois3DProps) {
  const especes = useMemo(() => getEspecesLancementList(), []);
  const [draft, setDraft] = useState<VillageoisAvatarConfig>(() => sanitizeInitialAvatar(initialAvatar));
  const [webglFailed, setWebglFailed] = useState(false);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const villagerRef = useRef<VillageoisInstance | null>(null);
  const yawRef = useRef(0.32);
  const dragRef = useRef({ active: false, lastX: 0 });

  useEffect(() => {
    if (initialAvatar) {
      setDraft(sanitizeInitialAvatar(initialAvatar));
    }
  }, [initialAvatar]);

  const currentSpec = useMemo(() => getEspeceSpec(draft.espece), [draft.espece]);

  const isDirty = useMemo(() => {
    if (!initialAvatar) return true;
    const cleanInit = sanitizeInitialAvatar(initialAvatar);
    return (
      cleanInit.espece !== draft.espece ||
      cleanInit.fourrure !== draft.fourrure ||
      cleanInit.tenue !== draft.tenue ||
      (cleanInit.chapeau ?? null) !== (draft.chapeau ?? null) ||
      (cleanInit.accessoire ?? null) !== (draft.accessoire ?? null)
    );
  }, [initialAvatar, draft]);

  const fallbackPortrait = useMemo(() => {
    if (!webglFailed) return null;
    return getVillagerPortraitUrl(draft);
  }, [webglFailed, draft]);

  // Initialisation scène 3D légère de la Loge
  useEffect(() => {
    if (webglFailed) return;
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const hemi = new THREE.HemisphereLight(0xfffef8, 0xc9b89e, 1.48);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff8eb, 1.32);
    key.position.set(-2.4, 4.2, 3.6);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xffeede, 0.56);
    fill.position.set(2.5, 1.8, 2.5);
    scene.add(fill);

    // Socle crème discret sous les pieds du villageois
    const padGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.04, 28);
    const padMat = new THREE.MeshStandardMaterial({ color: 0xfaf8f2, roughness: 0.92, metalness: 0 });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = -0.02;
    scene.add(pad);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    camera.position.set(0, 0.72, 2.32);
    camera.lookAt(0, 0.56, 0);

    const resize = () => {
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    const onDown = (e: PointerEvent) => {
      dragRef.current.active = true;
      dragRef.current.lastX = e.clientX;
      canvas.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      dragRef.current.lastX = e.clientX;
      yawRef.current += dx * 0.012;
    };
    const onUp = (e: PointerEvent) => {
      dragRef.current.active = false;
      if (canvas.hasPointerCapture?.(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    let rafId = 0;
    let lastTs = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTs) / 1000, 0.1);
      lastTs = now;

      const v = villagerRef.current;
      if (v) {
        if (!reducedMotion) {
          v.update(dt);
          if (!dragRef.current.active) {
            yawRef.current += dt * 0.25;
          }
        }
        v.group.rotation.y = yawRef.current;
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      if (villagerRef.current) {
        scene.remove(villagerRef.current.group);
        villagerRef.current.dispose();
        villagerRef.current = null;
      }
      padGeo.dispose();
      padMat.dispose();
      renderer.dispose();
      sceneRef.current = null;
    };
  }, [webglFailed, reducedMotion]);

  // Reconstruction propre du villageois dès qu'un réglage change
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || webglFailed) return;

    if (villagerRef.current) {
      scene.remove(villagerRef.current.group);
      villagerRef.current.dispose();
      villagerRef.current = null;
    }

    const v = createVillageois({
      espece: draft.espece,
      fourrure: draft.fourrure,
      tenue: draft.tenue,
      chapeau: draft.chapeau ?? null,
      expression: 'joyeux',
      objet: draft.accessoire ?? null,
    });
    v.play(draft.accessoire ? 'tenir' : 'repos');
    v.group.rotation.y = yawRef.current;
    scene.add(v.group);
    villagerRef.current = v;
  }, [draft, webglFailed]);

  const selectSpecies = (id: string) => {
    if (!isEspeceLancement(id)) return;
    sound.click(1.02);
    setDraft((prev) => ({
      ...prev,
      espece: id as EspeceJoueurId,
      fourrure: 0,
    }));
  };

  return (
    <div className={s.logeWrap}>
      <div ref={canvasWrapRef} className={s.stageBox}>
        {webglFailed ? (
          <div className={s.fallbackBox}>
            {fallbackPortrait && <img src={fallbackPortrait} alt={currentSpec.nom} className={s.fallbackImg} />}
            <Etiquette ton="accent">{currentSpec.nom}</Etiquette>
          </div>
        ) : (
          <>
            <canvas
              ref={canvasRef}
              className={s.canvas}
              aria-label={`Aperçu 3D de ton villageois ${currentSpec.nom}`}
            />
            <span className={s.hint}>Glisse pour tourner</span>
          </>
        )}
      </div>

      {/* 1. Espèce (7 espèces gratuites de lancement — panda roux réservé à Boby) */}
      <div className={s.section}>
        <span className={s.label}>Espèce (7 gratuites)</span>
        <div className={s.chips} role="radiogroup" aria-label="Espèce du villageois">
          {especes.map((sp) => {
            const active = draft.espece === sp.id;
            return (
              <button
                key={sp.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`${s.chip}${active ? ` ${s.chipActif}` : ''}`}
                onClick={() => selectSpecies(sp.id)}
              >
                {sp.nom}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Fourrure */}
      <div className={s.section}>
        <span className={s.label}>Fourrure</span>
        <div className={s.chips} role="radiogroup" aria-label="Couleur de fourrure">
          {currentSpec.fourrures.map((fur, idx) => {
            const active = draft.fourrure === idx;
            return (
              <button
                key={fur.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`${s.chip}${active ? ` ${s.chipActif}` : ''}`}
                onClick={() => {
                  sound.click(1.0);
                  setDraft((prev) => ({ ...prev, fourrure: idx }));
                }}
              >
                <span className={s.swatch} style={{ background: fur.principal }} aria-hidden="true" />
                {fur.nom}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Tenue du personnel cinéma (Groom strictement bloqué / réservé à Boby) */}
      <div className={s.section}>
        <span className={s.label}>Tenue</span>
        <div className={s.chips} role="radiogroup" aria-label="Tenue du villageois">
          {TENUES_JOUEUR.map((t) => {
            const active = draft.tenue === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`${s.chip}${active ? ` ${s.chipActif}` : ''}`}
                onClick={() => {
                  sound.click(1.04);
                  setDraft((prev) => ({ ...prev, tenue: t.id as TenueJoueurId }));
                }}
              >
                {t.nom}
              </button>
            );
          })}
          <button
            type="button"
            disabled
            className={`${s.chip} ${s.chipVerrou}`}
            title="Uniforme de groom réservé à Boby"
          >
            <Lock size={12} aria-hidden="true" />
            Groom (Boby)
          </button>
        </div>
      </div>

      {/* 4. Tête (Chapeau) */}
      <div className={s.section}>
        <span className={s.label}>Tête</span>
        <div className={s.chips} role="radiogroup" aria-label="Chapeau">
          {CHAPEAUX_CATALOG.map((hat) => {
            const active = (draft.chapeau ?? null) === hat.id;
            return (
              <button
                key={hat.id ?? 'aucun'}
                type="button"
                role="radio"
                aria-checked={active}
                className={`${s.chip}${active ? ` ${s.chipActif}` : ''}`}
                onClick={() => {
                  sound.click(1.02);
                  setDraft((prev) => ({ ...prev, chapeau: (hat.id as ChapeauJoueurId | null) ?? null }));
                }}
              >
                {hat.nom}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Accessoire */}
      <div className={s.section}>
        <span className={s.label}>Accessoire</span>
        <div className={s.chips} role="radiogroup" aria-label="Accessoire tenu">
          {OBJETS_CATALOG.map((obj) => {
            const active = (draft.accessoire ?? null) === obj.id;
            return (
              <button
                key={obj.id ?? 'aucun'}
                type="button"
                role="radio"
                aria-checked={active}
                className={`${s.chip}${active ? ` ${s.chipActif}` : ''}`}
                onClick={() => {
                  sound.click(1.02);
                  setDraft((prev) => ({
                    ...prev,
                    accessoire: (obj.id as AccessoireJoueurId | null) ?? null,
                  }));
                }}
              >
                {obj.nom}
              </button>
            );
          })}
        </div>
      </div>

      <div className={s.actionsRow}>
        <Bouton
          variante="principal"
          plein
          disabled={saving || !isDirty}
          onClick={() => void onSave(draft)}
        >
          {saving ? 'Enregistrement…' : initialAvatar && !isDirty ? 'Villageois enregistré' : 'Enregistrer mon villageois'}
        </Bouton>
        <p className={s.noteBoby}>
          Le panda roux et l’uniforme de groom restent la signature exclusive de Boby.
        </p>
      </div>
    </div>
  );
}
