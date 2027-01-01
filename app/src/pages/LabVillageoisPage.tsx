import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Lock,
  RotateCw,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import {
  getEspecesJoueurList,
  getEspeceSpec,
  getToutesEspecesList,
} from '../poc/scene/village/especes.js';
import { EXPRESSIONS_CATALOG } from '../poc/scene/village/visages.js';
import { TENUES_CATALOG, TENUES_JOUEUR } from '../poc/scene/village/tenues.js';
import { CHAPEAUX_CATALOG } from '../poc/scene/village/chapeaux.js';
import { OBJETS_CATALOG } from '../poc/scene/village/objets.js';
import { ANIMATIONS_CATALOG } from '../poc/scene/village/animations.js';
import { createVillageois, type VillageoisInstance } from '../poc/scene/village/Villageois3D.js';
import {
  getOutlinesEnabled,
  getVillageRenderStyle,
  setOutlinesEnabled,
  setVillageRenderStyle,
} from '../poc/scene/village/villageMaterials.js';
import { loadNormalizedGlb } from '../poc/scene/village/glbLoader.js';
import {
  buildCinemaArmchair,
  buildCinemaRoomBackdrop,
  buildContactShadow,
  buildFloorLabel,
  buildGrassGround,
  buildHeightRuler,
} from '../poc/scene/village/labDecor.js';
import styles from './LabVillageoisPage.module.css';

type LabView = 'lineup' | 'cabine' | 'salle' | 'matrice';
type CameraPreset = 'face' | 'trois_quarts' | 'profil' | 'dos';
type RenderStyle = 'vinyle' | 'toon';

interface SeatSlotConfig {
  espece: string;
  fourrure: number;
  tenue: string;
}

interface MatrixSnapshot {
  dataUrl: string;
  triangles: number;
}

interface ImportedGlbEntry {
  id: string;
  name: string;
  url: string;
  scaleFactor: number;
}

interface LiveGlbHandle {
  group: THREE.Group;
  name: string;
  triangles: number;
  hasAnimations: boolean;
  update(dt: number): void;
  setHeightScale(factor: number): void;
  dispose(): void;
}

const CAMERA_PRESET_ANGLES: Record<CameraPreset, number> = {
  face: 0,
  trois_quarts: 0.56,
  profil: Math.PI / 2,
  dos: Math.PI,
};

function createStudioLights(scene: THREE.Scene, isRoom: boolean, renderStyle: RenderStyle) {
  if (isRoom) {
    const hemi = new THREE.HemisphereLight(0xf6e6ff, 0x3a2e4f, 1.05);
    scene.add(hemi);

    const screenBounce = new THREE.DirectionalLight(0xffe9a8, 1.0);
    screenBounce.position.set(-1.4, 2.8, -3.5);
    scene.add(screenBounce);

    const backFill = new THREE.DirectionalLight(0xdcc8ff, 0.72);
    backFill.position.set(-2.0, 3.6, 3.0);
    scene.add(backFill);
    return;
  }

  // Éclairage 3 points studio doux façon figurine vinyle mat (ou toon 4 paliers)
  const hemiIntensity = renderStyle === 'vinyle' ? 1.45 : 0.95;
  const hemi = new THREE.HemisphereLight(0xfffef8, 0xc9b89e, hemiIntensity);
  scene.add(hemi);

  // Lumière principale en haut à gauche (-X) et devant (+Z) avec vraies ombres portées douces
  const keyLight = new THREE.DirectionalLight(0xfff8eb, renderStyle === 'vinyle' ? 1.35 : 1.25);
  keyLight.position.set(-2.6, 4.4, 3.6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 14.0;
  keyLight.shadow.camera.left = -5.4;
  keyLight.shadow.camera.right = 5.4;
  keyLight.shadow.camera.top = 2.4;
  keyLight.shadow.camera.bottom = -1.0;
  keyLight.shadow.bias = -0.0008;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);

  if (renderStyle === 'vinyle') {
    // Remplissage chaud doux à droite pour éviter toute ombre dure/grise
    const fillLight = new THREE.DirectionalLight(0xffeede, 0.55);
    fillLight.position.set(2.8, 2.0, 2.4);
    scene.add(fillLight);

    // Contre-jour très doux pour détacher les oreilles et le contour
    const rimLight = new THREE.DirectionalLight(0xfffdf5, 0.42);
    rimLight.position.set(0.4, 3.2, -3.2);
    scene.add(rimLight);
  }
}

function buildRandomSeats(seedOffset = 0): SeatSlotConfig[] {
  // Pioche 5 espèces distinctes (parmi les 7 espèces joueur + Boby) pour tester la lecture de dos
  const all = getToutesEspecesList();
  const out: SeatSlotConfig[] = [];
  for (let i = 0; i < 5; i++) {
    const sp = all[(i * 2 + seedOffset) % all.length];
    const furIdx = (seedOffset + i) % sp.fourrures.length;
    out.push({
      espece: sp.id,
      fourrure: furIdx,
      tenue: sp.id === 'boby' ? 'groom' : 'ouvreur',
    });
  }
  return out;
}

export function LabVillageoisPage() {
  const toutesEspeces = useMemo(() => getToutesEspecesList(), []);
  const especesJoueur = useMemo(() => getEspecesJoueurList(), []);

  const [view, setView] = useState<LabView>('lineup');
  const [panelOpenMobile, setPanelOpenMobile] = useState(false);

  // --- Style de rendu & Contours ---
  const [renderStyle, setRenderStyle] = useState<RenderStyle>(() => getVillageRenderStyle() as RenderStyle);
  const [outlinesOn, setOutlinesOn] = useState<boolean>(() => getOutlinesEnabled());

  // --- Import hybride `.glb` (Proposition 3) ---
  const [importedGlb, setImportedGlb] = useState<ImportedGlbEntry | null>(null);
  const [glbError, setGlbError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // --- État Line-up ---
  const [lineupTenue, setLineupTenue] = useState<string>('ouvreur');
  const [lineupChapeau, setLineupChapeau] = useState<string | null>(null);
  const [lineupExpr, setLineupExpr] = useState<string>('neutre');

  // --- État Cabine d'essayage ---
  const [cabineEspece, setCabineEspece] = useState<string>('lapin');
  const [cabineFourrure, setCabineFourrure] = useState<number>(0);
  const [cabineTenue, setCabineTenue] = useState<string>('ouvreur');
  const [cabineChapeau, setCabineChapeau] = useState<string | null>(null);
  const [cabineExpr, setCabineExpr] = useState<string>('neutre');
  const [cabineAnim, setCabineAnim] = useState<string>('repos');
  const [cabineObjet, setCabineObjet] = useState<string | null>(null);
  const [turntable, setTurntable] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('trois_quarts');

  // --- État Salle de dos ---
  const [seatSeed, setSeatSeed] = useState<number>(0);
  const [sallePhoneScale, setSallePhoneScale] = useState<boolean>(true);
  const seatConfigs = useMemo(() => buildRandomSeats(seatSeed), [seatSeed]);

  // --- État Matrice ---
  const [matrixChapeau, setMatrixChapeau] = useState<string | null>(null);
  const [matrixSnapshots, setMatrixSnapshots] = useState<Record<string, MatrixSnapshot>>({});

  // --- Contrôle HUD ---
  const [fps, setFps] = useState<number>(60);
  const [triStats, setTriStats] = useState<{ max: number; details: Array<{ label: string; tris: number }> }>({
    max: 0,
    details: [],
  });

  // --- Références Three.js ---
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const activeVillagersRef = useRef<VillageoisInstance[]>([]);
  const activeGlbRef = useRef<LiveGlbHandle | null>(null);
  const orbitRef = useRef({
    yaw: 0.56,
    pitch: 0.14,
    dist: 2.55,
    targetX: 0,
    targetY: 0.64,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });
  const turntableRef = useRef(turntable);
  turntableRef.current = turntable;
  const viewRef = useRef(view);
  viewRef.current = view;
  const sallePhoneScaleRef = useRef(sallePhoneScale);
  sallePhoneScaleRef.current = sallePhoneScale;

  // Sync global material toggles
  const handleToggleRenderStyle = (next: RenderStyle) => {
    setVillageRenderStyle(next);
    setRenderStyle(next);
  };

  const handleToggleOutlines = () => {
    const next = !outlinesOn;
    setOutlinesEnabled(next);
    setOutlinesOn(next);
  };

  // Gestion import fichier .glb / .gltf (click ou drag & drop)
  const handleGlbFile = useCallback((file: File) => {
    setGlbError(null);
    if (!/\.(glb|gltf)$/i.test(file.name)) {
      setGlbError('Choisis un fichier .glb ou .gltf.');
      return;
    }
    const url = URL.createObjectURL(file);
    setImportedGlb((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return {
        id: `glb-${Date.now()}`,
        name: file.name.replace(/\.(glb|gltf)$/i, ''),
        url,
        scaleFactor: 1.0,
      };
    });
  }, []);

  const handleRemoveGlb = useCallback(() => {
    setImportedGlb((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    if (cabineEspece === '__glb__') {
      setCabineEspece('lapin');
    }
  }, [cabineEspece]);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'FilmIsland — Labo Villageois 3D';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.title = prevTitle;
      meta.remove();
    };
  }, []);

  // --- Initialisation WebGLRenderer avec ombres douces PCF + boucle d'animation ---
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#FAF6EC');
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    cameraRef.current = camera;

    const resize = () => {
      const w = Math.max(1, wrap.clientWidth);
      const h = Math.max(1, wrap.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    const onPointerDown = (e: PointerEvent) => {
      if (viewRef.current === 'matrice') return;
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.yaw -= dx * 0.009;
      orbitRef.current.pitch = Math.max(-0.15, Math.min(0.65, orbitRef.current.pitch + dy * 0.006));
    };
    const onPointerUp = (e: PointerEvent) => {
      orbitRef.current.dragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (viewRef.current === 'matrice') return;
      e.preventDefault();
      orbitRef.current.dist = Math.max(1.2, Math.min(16.0, orbitRef.current.dist + e.deltaY * 0.0035));
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    let rafId = 0;
    let lastTs = performance.now();
    let fpsFrames = 0;
    let fpsAccum = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTs) / 1000, 0.1);
      lastTs = now;

      fpsFrames += 1;
      fpsAccum += dt;
      if (fpsAccum >= 0.4) {
        setFps(Math.round(fpsFrames / fpsAccum));
        fpsFrames = 0;
        fpsAccum = 0;
      }

      if (viewRef.current === 'matrice') return;

      for (const v of activeVillagersRef.current) {
        v.update(dt);
      }
      if (activeGlbRef.current) {
        activeGlbRef.current.update(dt);
      }

      const orb = orbitRef.current;
      if (viewRef.current === 'cabine' && turntableRef.current && !orb.dragging) {
        orb.yaw += dt * 0.65;
      }

      if (viewRef.current === 'salle' && sallePhoneScaleRef.current) {
        const cssH = Math.max(300, wrap.clientHeight);
        const halfFovRad = THREE.MathUtils.degToRad(camera.fov * 0.5);
        const targetDist = (0.45 * cssH) / (2 * 60 * Math.tan(halfFovRad));
        orb.dist = Math.max(2.4, Math.min(9.5, targetDist));
      }

      const cx = orb.targetX + Math.sin(orb.yaw) * Math.cos(orb.pitch) * orb.dist;
      const cy = orb.targetY + Math.sin(orb.pitch) * orb.dist;
      const cz = Math.cos(orb.yaw) * Math.cos(orb.pitch) * orb.dist;
      camera.position.set(cx, Math.max(0.18, cy), cz);
      camera.lookAt(orb.targetX, orb.targetY, 0);

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      for (const v of activeVillagersRef.current) v.dispose();
      activeVillagersRef.current = [];
      if (activeGlbRef.current) {
        activeGlbRef.current.dispose();
        activeGlbRef.current = null;
      }
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  // --- Construction de la scène selon l'onglet actif ---
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer || view === 'matrice') return;

    let cancelled = false;

    // Ajuste le toneMapping selon le style choisi (ACES doux en vinyle, NoToneMapping en toon pur)
    renderer.toneMapping = renderStyle === 'vinyle' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    renderer.toneMappingExposure = renderStyle === 'vinyle' ? 1.04 : 1.0;

    for (const v of activeVillagersRef.current) v.dispose();
    activeVillagersRef.current = [];
    if (activeGlbRef.current) {
      activeGlbRef.current.dispose();
      activeGlbRef.current = null;
    }
    while (scene.children.length > 0) {
      scene.remove(scene.children[0]);
    }

    const details: Array<{ label: string; tris: number }> = [];

    if (view === 'lineup') {
      scene.background = new THREE.Color('#E3F3FA');
      createStudioLights(scene, false, renderStyle);
      scene.add(buildGrassGround(14));

      const hasGlb = Boolean(importedGlb);
      const totalCount = toutesEspeces.length + (hasGlb ? 1 : 0);
      const spacing = totalCount > 8 ? 0.68 : totalCount > 4 ? 0.72 : 0.86;
      const startX = -((totalCount - 1) * spacing) / 2;
      const rulerW = Math.max(2.6, totalCount * spacing + 0.90);
      scene.add(buildHeightRuler(rulerW));

      toutesEspeces.forEach((sp, i) => {
        const isBoby = sp.id === 'boby';
        const v = createVillageois({
          espece: sp.id,
          fourrure: 0,
          tenue: isBoby ? 'groom' : lineupTenue,
          chapeau: isBoby ? null : lineupChapeau,
          expression: lineupExpr,
        });
        const x = startX + i * spacing;
        v.group.position.set(x, 0, 0);
        scene.add(v.group);

        const shadow = buildContactShadow(isBoby ? 0.21 : 0.24);
        shadow.position.x = x;
        scene.add(shadow);

        const tris = v.getTriangleCount();
        const label = buildFloorLabel(sp.nom, isBoby ? '7/9 H · Groom' : `${tris.toLocaleString('fr-FR')} tris`);
        label.position.x = x;
        scene.add(label);

        activeVillagersRef.current.push(v);
        details.push({ label: sp.nom, tris });
      });

      if (importedGlb) {
        const glbX = startX + toutesEspeces.length * spacing;
        void loadNormalizedGlb(importedGlb.url, {
          name: importedGlb.name,
          targetHeight: 1.0,
          applyOutline: false,
        })
          .then((handle) => {
            if (cancelled) {
              handle.dispose();
              return;
            }
            handle.setHeightScale(importedGlb.scaleFactor);
            handle.group.position.set(glbX, 0, 0);
            scene.add(handle.group);
            activeGlbRef.current = handle;

            const shadow = buildContactShadow(0.24);
            shadow.position.x = glbX;
            scene.add(shadow);

            const label = buildFloorLabel(
              handle.name.slice(0, 12),
              `GLB · ${handle.triangles.toLocaleString('fr-FR')} tris`,
            );
            label.position.x = glbX;
            scene.add(label);

            setTriStats((prev) => ({
              max: Math.max(prev.max, handle.triangles),
              details: [...prev.details, { label: handle.name, tris: handle.triangles }],
            }));
          })
          .catch((err) => {
            if (!cancelled) setGlbError(`Erreur chargement GLB : ${String(err?.message || err)}`);
          });
      }

      // Calcule la distance pour cadrer confortablement tout le line-up (8 villageois) + espace panneau droit sur desktop
      const cam = cameraRef.current;
      const aspect = cam ? Math.max(0.65, cam.aspect) : 1.35;
      const halfVFov = THREE.MathUtils.degToRad((cam?.fov || 34) * 0.5);
      const halfHFov = Math.atan(Math.tan(halfVFov) * aspect);
      const isDesktop = (canvasWrapRef.current?.clientWidth || 1200) > 780;
      const halfSpan = rulerW * (isDesktop ? 0.64 : 0.54);
      const fitDist = halfSpan / Math.tan(halfHFov);

      orbitRef.current.yaw = 0;
      orbitRef.current.pitch = 0.08;
      orbitRef.current.targetX = isDesktop ? 0.85 : 0;
      orbitRef.current.targetY = 0.62;
      orbitRef.current.dist = Math.max(3.2, Math.min(15.2, fitDist));
    } else if (view === 'cabine') {
      scene.background = new THREE.Color('#FAF6EC');
      createStudioLights(scene, false, renderStyle);
      scene.add(buildGrassGround(8));

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.44, 0.48, 0.03, 32),
        new THREE.MeshStandardMaterial({ color: '#FAF8F2', roughness: 0.92 }),
      );
      pad.position.y = -0.015;
      pad.receiveShadow = true;
      scene.add(pad);
      scene.add(buildContactShadow(0.24));

      if (cabineEspece === '__glb__' && importedGlb) {
        void loadNormalizedGlb(importedGlb.url, {
          name: importedGlb.name,
          targetHeight: 1.0,
          applyOutline: false,
        })
          .then((handle) => {
            if (cancelled) {
              handle.dispose();
              return;
            }
            handle.setHeightScale(importedGlb.scaleFactor);
            scene.add(handle.group);
            activeGlbRef.current = handle;
            setTriStats({
              max: handle.triangles,
              details: [{ label: handle.name, tris: handle.triangles }],
            });
          })
          .catch((err) => {
            if (!cancelled) setGlbError(`Erreur chargement GLB : ${String(err?.message || err)}`);
          });
      } else {
        const isBoby = cabineEspece === 'boby';
        const v = createVillageois({
          espece: cabineEspece,
          fourrure: cabineFourrure,
          tenue: isBoby ? 'groom' : cabineTenue,
          chapeau: isBoby ? null : cabineChapeau,
          expression: cabineExpr,
          objet: cabineObjet,
        });
        v.play(cabineAnim);
        scene.add(v.group);
        activeVillagersRef.current.push(v);

        const sp = getEspeceSpec(cabineEspece);
        const tris = v.getTriangleCount();
        details.push({ label: sp.nom, tris });
      }

      orbitRef.current.yaw = CAMERA_PRESET_ANGLES[cameraPreset];
      orbitRef.current.pitch = 0.12;
      orbitRef.current.targetX = 0;
      orbitRef.current.targetY = 0.64;
      orbitRef.current.dist = 2.65;
    } else if (view === 'salle') {
      scene.background = new THREE.Color('#322547');
      createStudioLights(scene, true, renderStyle);
      scene.add(buildCinemaRoomBackdrop());

      const spacing = 0.68;
      const startX = -((seatConfigs.length - 1) * spacing) / 2;

      seatConfigs.forEach((cfg, i) => {
        const x = startX + i * spacing;
        const chair = buildCinemaArmchair();
        chair.position.set(x, 0, 0);
        scene.add(chair);

        const isBoby = cfg.espece === 'boby';
        const v = createVillageois({
          espece: cfg.espece,
          fourrure: cfg.fourrure,
          tenue: isBoby ? 'groom' : cfg.tenue,
          expression: 'neutre',
        });
        v.play('assis');
        v.group.rotation.y = Math.PI;
        v.group.position.set(x, 0.02, -0.06);
        scene.add(v.group);

        activeVillagersRef.current.push(v);
        const sp = getEspeceSpec(cfg.espece);
        details.push({ label: sp.nom, tris: v.getTriangleCount() });
      });

      orbitRef.current.yaw = 0;
      orbitRef.current.pitch = 0.14;
      orbitRef.current.targetX = 0;
      orbitRef.current.targetY = 0.80;
      if (!sallePhoneScale) {
        orbitRef.current.dist = 3.2;
      }
    }

    const maxTris = details.reduce((acc, d) => Math.max(acc, d.tris), 0);
    setTriStats({ max: maxTris, details });

    return () => {
      cancelled = true;
    };
  }, [
    view,
    renderStyle,
    outlinesOn,
    importedGlb,
    toutesEspeces,
    lineupTenue,
    lineupChapeau,
    lineupExpr,
    cabineEspece,
    cabineFourrure,
    cabineTenue,
    cabineChapeau,
    cabineExpr,
    cabineAnim,
    cabineObjet,
    seatConfigs,
    sallePhoneScale,
  ]);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setTurntable(false);
    orbitRef.current.yaw = CAMERA_PRESET_ANGLES[preset];
    orbitRef.current.pitch = 0.12;
  }, []);

  // --- Rendu offscreen progressif de la Matrice complète (11 espèces × 5 tenues) ---
  useEffect(() => {
    if (view !== 'matrice') return;
    const renderer = rendererRef.current;
    if (!renderer) return;

    let cancelled = false;

    renderer.toneMapping = renderStyle === 'vinyle' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    renderer.toneMappingExposure = renderStyle === 'vinyle' ? 1.04 : 1.0;

    const prevSize = new THREE.Vector2();
    renderer.getSize(prevSize);
    const prevPixelRatio = renderer.getPixelRatio();

    const thumbSize = 240;
    const thumbScene = new THREE.Scene();
    thumbScene.background = new THREE.Color('#FAF6EC');
    createStudioLights(thumbScene, false, renderStyle);

    const thumbCam = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
    thumbCam.position.set(1.18, 0.96, 2.38);
    thumbCam.lookAt(0, 0.62, 0);

    const jobs: Array<{ spId: string; spNom: string; colId: string; colNom: string; isBoby: boolean }> = [];
    for (const sp of toutesEspeces) {
      const isBoby = sp.id === 'boby';
      for (const col of TENUES_CATALOG) {
        if (!isBoby && col.id === 'groom') continue;
        if (isBoby && col.id !== 'groom') continue;
        jobs.push({ spId: sp.id, spNom: sp.nom, colId: col.id, colNom: col.nom, isBoby });
      }
    }

    setMatrixSnapshots({});
    let cursor = 0;
    let maxTris = 0;
    const details: Array<{ label: string; tris: number }> = [];
    let rafId = 0;

    const runBatch = () => {
      if (cancelled) return;
      renderer.setPixelRatio(1);
      renderer.setSize(thumbSize, thumbSize, false);

      const batchSnaps: Record<string, MatrixSnapshot> = {};
      const batchEnd = Math.min(jobs.length, cursor + 5);

      for (; cursor < batchEnd; cursor++) {
        const job = jobs[cursor];
        const v = createVillageois({
          espece: job.spId,
          fourrure: 0,
          tenue: job.colId,
          chapeau: job.isBoby ? null : matrixChapeau,
          expression: 'neutre',
        });
        thumbScene.add(v.group);
        renderer.render(thumbScene, thumbCam);

        const tris = v.getTriangleCount();
        maxTris = Math.max(maxTris, tris);
        details.push({ label: `${job.spNom}·${job.colNom}`, tris });
        batchSnaps[`${job.spId}__${job.colId}`] = {
          dataUrl: renderer.domElement.toDataURL('image/png'),
          triangles: tris,
        };

        thumbScene.remove(v.group);
        v.dispose();
      }

      setMatrixSnapshots((prev) => ({ ...prev, ...batchSnaps }));
      setTriStats({ max: maxTris, details: [...details] });

      if (cursor < jobs.length) {
        rafId = requestAnimationFrame(runBatch);
      } else {
        renderer.setPixelRatio(prevPixelRatio);
        renderer.setSize(Math.max(1, prevSize.x), Math.max(1, prevSize.y), false);
      }
    };

    rafId = requestAnimationFrame(runBatch);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      renderer.setPixelRatio(prevPixelRatio);
      renderer.setSize(Math.max(1, prevSize.x), Math.max(1, prevSize.y), false);
    };
  }, [view, matrixChapeau, toutesEspeces, renderStyle, outlinesOn]);

  const handleRandomCabine = useCallback(() => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const sp = pick(toutesEspeces);
    const furIdx = Math.floor(Math.random() * sp.fourrures.length);
    setCabineEspece(sp.id);
    setCabineFourrure(furIdx);
    if (sp.id === 'boby') {
      setCabineTenue('groom');
      setCabineChapeau(null);
    } else {
      setCabineTenue(pick(TENUES_JOUEUR).id);
      setCabineChapeau(pick(CHAPEAUX_CATALOG).id);
    }
    setCabineExpr(pick(EXPRESSIONS_CATALOG).id);
    const randObj = pick(OBJETS_CATALOG).id;
    setCabineObjet(randObj);
    if (randObj) setCabineAnim('tenir');
  }, [toutesEspeces]);

  const handleCapturePng = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;

    if (view !== 'matrice') {
      renderer.render(scene, camera);
    }
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `villageois-${view}-${Date.now()}.png`;
    a.click();
  }, [view]);

  const currentCabineSpec = useMemo(
    () => (cabineEspece === '__glb__' ? null : getEspeceSpec(cabineEspece)),
    [cabineEspece],
  );
  const isCabineBoby = cabineEspece === 'boby';
  const isCabineGlb = cabineEspece === '__glb__';

  const handleSelectCabineEspece = (id: string) => {
    setCabineEspece(id);
    setCabineFourrure(0);
    if (id === 'boby') {
      setCabineTenue('groom');
      setCabineChapeau(null);
    } else if (cabineTenue === 'groom') {
      setCabineTenue('ouvreur');
    }
  };

  const matrixColumns = useMemo(
    () => [
      { id: 'aucune', nom: 'Sans tenue', ready: true, reserveBoby: false },
      { id: 'ouvreur', nom: 'Ouvreur·se', ready: true, reserveBoby: false },
      { id: 'projectionniste', nom: 'Projectionniste', ready: true, reserveBoby: false },
      { id: 'confiseur', nom: 'Confiseur·se', ready: true, reserveBoby: false },
      { id: 'groom', nom: 'Groom', ready: true, reserveBoby: true },
    ],
    [],
  );

  return (
    <div
      className={styles.root}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const f = e.dataTransfer?.files?.[0];
        if (f) handleGlbFile(f);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleGlbFile(f);
          e.target.value = '';
        }}
      />

      <div className={styles.stageCanvasWrap} ref={canvasWrapRef}>
        <canvas ref={canvasRef} className={styles.stageCanvas} />
      </div>

      {/* Barre supérieure */}
      <header className={styles.topBar}>
        <div className={styles.brandGroup}>
          <Link to="/lab" className={styles.backLink}>
            <ArrowLeft size={14} />
            Lab
          </Link>
          <h1 className={styles.pageTitle}>Labo Villageois 3D</h1>
          <span className={styles.stepBadge}>10 espèces + Boby (7/9e)</span>
        </div>

        <div className={styles.tabs} role="tablist" aria-label="Vues du labo villageois">
          {(
            [
              { id: 'lineup', label: 'Line-up' },
              { id: 'cabine', label: "Cabine d'essayage" },
              { id: 'salle', label: 'Salle de dos' },
              { id: 'matrice', label: 'Matrice' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={view === t.id}
              className={`${styles.tabBtn} ${view === t.id ? styles.tabBtnActive : ''}`}
              onClick={() => setView(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className={styles.hudStats}>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => fileInputRef.current?.click()}
            title="Importer un modèle 3D .glb (Tripo, Meshy, Blender…) pour le comparer au gabarit 1 H"
          >
            <Upload size={13} />
            Importer .glb
          </button>
          <span className={styles.statPill} title="Triangles du modèle le plus détaillé affiché">
            {triStats.max.toLocaleString('fr-FR')} tris
          </span>
          <span className={styles.statPill}>{fps} i/s</span>
          {view !== 'matrice' && (
            <button type="button" className={styles.captureBtn} onClick={handleCapturePng}>
              <Camera size={14} />
              Capture
            </button>
          )}
        </div>
      </header>

      {view !== 'matrice' && (
        <button
          type="button"
          className={styles.panelToggleMobile}
          onClick={() => setPanelOpenMobile((v) => !v)}
        >
          {panelOpenMobile ? <X size={15} /> : <SlidersHorizontal size={15} />}
          {panelOpenMobile ? 'Fermer' : 'Réglages'}
        </button>
      )}

      {view !== 'matrice' && (
        <aside
          className={`${styles.controlPanel} ${!panelOpenMobile ? styles.controlPanelCollapsed : ''}`}
          aria-label="Réglages de la scène"
        >
          {/* Réglages de rendu communs (comparaison directe) */}
          <div className={styles.section}>
            <span className={styles.sectionLabel}>Style &amp; Contours</span>
            <div className={styles.pillGrid}>
              <button
                type="button"
                className={`${styles.choiceBtn} ${renderStyle === 'vinyle' ? styles.choiceBtnActive : ''}`}
                onClick={() => handleToggleRenderStyle('vinyle')}
              >
                Vinyle doux (Réf)
              </button>
              <button
                type="button"
                className={`${styles.choiceBtn} ${renderStyle === 'toon' ? styles.choiceBtnActive : ''}`}
                onClick={() => handleToggleRenderStyle('toon')}
              >
                Toon 4 paliers
              </button>
              <button
                type="button"
                className={`${styles.choiceBtn} ${outlinesOn ? styles.choiceBtnActive : ''}`}
                onClick={handleToggleOutlines}
              >
                Contours bruns : {outlinesOn ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {importedGlb && (
            <div className={styles.section}>
              <span className={styles.sectionLabel}>
                <span>GLB importé : {importedGlb.name}</span>
                <button
                  type="button"
                  className={styles.iconMiniBtn}
                  onClick={handleRemoveGlb}
                  title="Retirer le modèle GLB"
                >
                  <Trash2 size={13} />
                </button>
              </span>
              <label className={styles.sliderRow}>
                <span>Échelle ({importedGlb.scaleFactor.toFixed(2)}×)</span>
                <input
                  type="range"
                  min={0.7}
                  max={1.45}
                  step={0.02}
                  value={importedGlb.scaleFactor}
                  onChange={(e) => {
                    const nextScale = Number(e.target.value);
                    setImportedGlb((prev) => (prev ? { ...prev, scaleFactor: nextScale } : null));
                    if (activeGlbRef.current) activeGlbRef.current.setHeightScale(nextScale);
                  }}
                />
              </label>
            </div>
          )}

          {glbError && <div className={styles.lockNotice}>{glbError}</div>}

          {view === 'lineup' && (
            <>
              <div className={styles.section}>
                <span className={styles.sectionLabel}>Tenue pour tous (sauf Boby)</span>
                <div className={styles.pillGrid}>
                  {TENUES_JOUEUR.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`${styles.choiceBtn} ${lineupTenue === t.id ? styles.choiceBtnActive : ''}`}
                      onClick={() => setLineupTenue(t.id)}
                    >
                      {t.nom}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled
                    className={`${styles.choiceBtn} ${styles.choiceBtnLocked}`}
                    title="La tenue Groom est réservée à Boby"
                  >
                    <Lock size={12} />
                    Groom · Réservé à Boby
                  </button>
                </div>
              </div>

              <div className={styles.section}>
                <span className={styles.sectionLabel}>Chapeau pour tous (sauf Boby)</span>
                <div className={styles.pillGrid}>
                  {CHAPEAUX_CATALOG.map((c) => (
                    <button
                      key={String(c.id)}
                      type="button"
                      className={`${styles.choiceBtn} ${lineupChapeau === c.id ? styles.choiceBtnActive : ''}`}
                      onClick={() => setLineupChapeau(c.id)}
                    >
                      {c.nom}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.section}>
                <span className={styles.sectionLabel}>Expression pour tous (8)</span>
                <div className={styles.pillGrid}>
                  {EXPRESSIONS_CATALOG.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className={`${styles.choiceBtn} ${lineupExpr === e.id ? styles.choiceBtnActive : ''}`}
                      onClick={() => setLineupExpr(e.id)}
                    >
                      {e.nom}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.infoNote}>
                <strong>Mode hybride :</strong> tu peux glisser-déposer un fichier <code>.glb</code> n&apos;importe où
                sur la scène (ou cliquer sur <strong>Importer .glb</strong>) pour le placer sur la règle 1 H à côté de
                Lapin et Boby.
              </div>
            </>
          )}

          {view === 'cabine' && (
            <>
              <div className={styles.actionRow}>
                <button type="button" className={styles.primaryBtn} onClick={handleRandomCabine}>
                  <Shuffle size={14} />
                  Au hasard
                </button>
                <button
                  type="button"
                  className={`${styles.secondaryBtn} ${turntable ? styles.secondaryBtnActive : ''}`}
                  aria-pressed={turntable}
                  onClick={() => setTurntable((v) => !v)}
                >
                  <RotateCw size={14} />
                  Plateau {turntable ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className={styles.section}>
                <span className={styles.sectionLabel}>Angles de vue</span>
                <div className={styles.pillGrid}>
                  {(
                    [
                      { id: 'face', label: 'Face' },
                      { id: 'trois_quarts', label: 'Trois-quarts' },
                      { id: 'profil', label: 'Profil' },
                      { id: 'dos', label: 'Dos' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`${styles.choiceBtn} ${!turntable && cameraPreset === p.id ? styles.choiceBtnActive : ''}`}
                      onClick={() => handleCameraPreset(p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.section}>
                <span className={styles.sectionLabel}>Modèle</span>
                <div className={styles.pillGrid}>
                  {toutesEspeces.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      className={`${styles.choiceBtn} ${cabineEspece === sp.id ? styles.choiceBtnActive : ''}`}
                      onClick={() => handleSelectCabineEspece(sp.id)}
                    >
                      {sp.nom}
                    </button>
                  ))}
                  {importedGlb && (
                    <button
                      type="button"
                      className={`${styles.choiceBtn} ${isCabineGlb ? styles.choiceBtnActive : ''}`}
                      onClick={() => setCabineEspece('__glb__')}
                    >
                      GLB · {importedGlb.name.slice(0, 12)}
                    </button>
                  )}
                </div>
              </div>

              {currentCabineSpec && (
                <>
                  <div className={styles.section}>
                    <span className={styles.sectionLabel}>Fourrure</span>
                    <div className={styles.pillGrid}>
                      {currentCabineSpec.fourrures.map((f, idx) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`${styles.swatchBtn} ${cabineFourrure === idx ? styles.swatchBtnActive : ''}`}
                          onClick={() => setCabineFourrure(idx)}
                        >
                          <span className={styles.swatchDot} style={{ backgroundColor: f.principal }} />
                          {f.nom}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.section}>
                    <span className={styles.sectionLabel}>Tenue</span>
                    {isCabineBoby ? (
                      <div className={styles.lockNotice}>
                        <Lock size={14} />
                        Tenue fixe de Boby : Groom (veste rouge, badge Directeur, calot)
                      </div>
                    ) : (
                      <div className={styles.pillGrid}>
                        {TENUES_CATALOG.map((t) => {
                          const locked = Boolean(t.reserveBoby);
                          return (
                            <button
                              key={t.id}
                              type="button"
                              disabled={locked}
                              className={`${styles.choiceBtn} ${
                                locked
                                  ? styles.choiceBtnLocked
                                  : cabineTenue === t.id
                                    ? styles.choiceBtnActive
                                    : ''
                              }`}
                              onClick={() => !locked && setCabineTenue(t.id)}
                            >
                              {locked && <Lock size={12} />}
                              {locked ? `${t.nom} · Réservé à Boby` : t.nom}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className={styles.section}>
                    <span className={styles.sectionLabel}>Chapeau</span>
                    {isCabineBoby ? (
                      <div className={styles.lockNotice}>
                        <Lock size={14} />
                        Calot rouge de groom intégré à Boby
                      </div>
                    ) : (
                      <div className={styles.pillGrid}>
                        {CHAPEAUX_CATALOG.map((c) => (
                          <button
                            key={String(c.id)}
                            type="button"
                            className={`${styles.choiceBtn} ${cabineChapeau === c.id ? styles.choiceBtnActive : ''}`}
                            onClick={() => setCabineChapeau(c.id)}
                          >
                            {c.nom}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className={styles.section}>
                    <span className={styles.sectionLabel}>Expression (8)</span>
                    <div className={styles.pillGrid}>
                      {EXPRESSIONS_CATALOG.map((e) => (
                        <button
                          key={e.id}
                          type="button"
                          className={`${styles.choiceBtn} ${cabineExpr === e.id ? styles.choiceBtnActive : ''}`}
                          onClick={() => setCabineExpr(e.id)}
                        >
                          {e.nom}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.section}>
                    <span className={styles.sectionLabel}>Objet tenu (main droite)</span>
                    <div className={styles.pillGrid}>
                      {OBJETS_CATALOG.map((o) => (
                        <button
                          key={String(o.id)}
                          type="button"
                          className={`${styles.choiceBtn} ${cabineObjet === o.id ? styles.choiceBtnActive : ''}`}
                          onClick={() => {
                            setCabineObjet(o.id);
                            if (o.id && cabineAnim === 'repos') {
                              setCabineAnim('tenir');
                            } else if (!o.id && cabineAnim === 'tenir') {
                              setCabineAnim('repos');
                            }
                          }}
                        >
                          {o.nom}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.section}>
                    <span className={styles.sectionLabel}>Animation</span>
                    <div className={styles.pillGrid}>
                      {ANIMATIONS_CATALOG.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          className={`${styles.choiceBtn} ${cabineAnim === a.id ? styles.choiceBtnActive : ''}`}
                          onClick={() => setCabineAnim(a.id)}
                        >
                          {a.nom}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {view === 'salle' && (
            <>
              <div className={styles.actionRow}>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => setSeatSeed((s) => s + 1)}
                >
                  <Shuffle size={14} />
                  Changer les 5 villageois
                </button>
              </div>

              <div className={styles.section}>
                <span className={styles.sectionLabel}>Échelle d&apos;aperçu</span>
                <div className={styles.pillGrid}>
                  <button
                    type="button"
                    className={`${styles.choiceBtn} ${sallePhoneScale ? styles.choiceBtnActive : ''}`}
                    onClick={() => setSallePhoneScale(true)}
                  >
                    Téléphone (tête ≈ 60 px)
                  </button>
                  <button
                    type="button"
                    className={`${styles.choiceBtn} ${!sallePhoneScale ? styles.choiceBtnActive : ''}`}
                    onClick={() => setSallePhoneScale(false)}
                  >
                    Vue libre
                  </button>
                </div>
              </div>

              <div className={styles.infoNote}>
                <strong>Test vue de dos :</strong> fauteuils assise 0,30 H / dossier 0,70 H.
                {especesJoueur.length === 1 && (
                  <> En Étape 1, les 4 teintes du Lapin + Boby occupent les 5 sièges.</>
                )}
              </div>
            </>
          )}
        </aside>
      )}

      {view !== 'matrice' && (
        <div className={styles.hintChip}>
          {renderStyle === 'vinyle' ? 'Vinyle mat doux + ombres PCF' : 'Toon 4 paliers (materialFactory)'} · Contours{' '}
          {outlinesOn ? 'brun doux' : 'off'} · Glisser-déposer un .glb possible
        </div>
      )}

      {view === 'matrice' && (
        <div className={styles.matrixOverlay}>
          <div className={styles.matrixInner}>
            <div className={styles.matrixToolbar}>
              <div>
                <strong>Matrice tenues × espèces</strong> — Vérification d&apos;ajustement des tenues et du verrou Groom.
              </div>
              <div className={styles.pillGrid}>
                {CHAPEAUX_CATALOG.map((c) => (
                  <button
                    key={String(c.id)}
                    type="button"
                    className={`${styles.choiceBtn} ${matrixChapeau === c.id ? styles.choiceBtnActive : ''}`}
                    onClick={() => setMatrixChapeau(c.id)}
                  >
                    Chapeau : {c.nom}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.matrixTableWrap}>
              <table className={styles.matrixTable}>
                <thead>
                  <tr>
                    <th className={styles.matrixRowHead}>Espèce</th>
                    {matrixColumns.map((col) => (
                      <th key={col.id}>
                        {col.nom}
                        {!col.ready && <span className={styles.matrixSub}>Étape 3</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {toutesEspeces.map((sp) => {
                    const isBoby = sp.id === 'boby';
                    return (
                      <tr key={sp.id}>
                        <th className={styles.matrixRowHead}>
                          {sp.nom}
                          <span className={styles.matrixSub}>
                            {isBoby ? 'Panda roux · PNJ' : `${sp.fourrures.length} fourrures`}
                          </span>
                        </th>
                        {matrixColumns.map((col) => {
                          if (!isBoby && col.reserveBoby) {
                            return (
                              <td key={col.id} className={`${styles.matrixCell} ${styles.matrixCellLocked}`}>
                                <div className={styles.matrixLockedBox}>
                                  <Lock size={22} />
                                  <span>Réservé à Boby</span>
                                </div>
                              </td>
                            );
                          }
                          if (isBoby && !col.reserveBoby) {
                            return (
                              <td key={col.id} className={`${styles.matrixCell} ${styles.matrixCellLocked}`}>
                                <div className={styles.matrixLockedBox}>
                                  <Lock size={18} />
                                  <span>Tenue fixe : Groom</span>
                                </div>
                              </td>
                            );
                          }
                          if (!col.ready) {
                            return (
                              <td key={col.id} className={`${styles.matrixCell} ${styles.matrixCellSoon}`}>
                                <div className={styles.matrixLockedBox}>
                                  <span>À venir (Étape 3)</span>
                                </div>
                              </td>
                            );
                          }

                          const snap = matrixSnapshots[`${sp.id}__${col.id}`];
                          return (
                            <td key={col.id} className={styles.matrixCell}>
                              {snap ? (
                                <>
                                  <img
                                    src={snap.dataUrl}
                                    alt={`${sp.nom} — ${col.nom}`}
                                    className={styles.matrixCellImg}
                                  />
                                  <div className={styles.matrixCellMeta}>
                                    {snap.triangles.toLocaleString('fr-FR')} tris
                                  </div>
                                </>
                              ) : (
                                <span className={styles.matrixSub}>Rendu…</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
