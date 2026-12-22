import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { libererRendu } from '../poc/scene/rendu3d.js';
import { createBobyBehavior } from '../poc/scene/village/bobyReactions.js';
import { creerEclairageStudio } from '../poc/scene/village/eclairageStudio.js';
import { createVillageois } from '../poc/scene/village/Villageois3D.js';
import { renforcerContour } from '../poc/scene/village/villageMaterials.js';
import { libererScene } from './nettoyage';
import { COMPTOIR, cameraComptoir } from './vues';

/** `accueil` : il salue puis attend. `ouverture` : il applaudit. `cache` : baissé derrière le comptoir. */
export type EtatBoby = 'accueil' | 'ouverture' | 'cache';

export interface BobyComptoirProps {
  etat: EtatBoby;
  /** Chaque changement de valeur déclenche une réaction (un toucher). */
  reaction?: number;
  reducedMotion?: boolean;
}

/** Il est petit : une caisse le hausse, pour que son visage passe au-dessus de la mallette. */
const SOL = 0.53;
const TAILLE = 1.24;

/** Boby derrière le comptoir de /open : calque transparent, posé sur la vue « comptoir » avec la même caméra. */
export function BobyComptoir({ etat, reaction = 0, reducedMotion = false }: BobyComptoirProps) {
  const toile = useRef<HTMLCanvasElement | null>(null);
  const jeu = useRef<{ etat(e: EtatBoby): void; reagir(): void } | null>(null);
  const reduit = useRef(reducedMotion);
  reduit.current = reducedMotion;

  useEffect(() => {
    const canvas = toile.current;
    if (!canvas) return;
    let rendu: THREE.WebGLRenderer;
    try {
      rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return; // Sans WebGL, sa bulle suffit
    }
    rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    rendu.toneMapping = THREE.ACESFilmicToneMapping;
    rendu.toneMappingExposure = 1.06;

    const scene = new THREE.Scene();
    creerEclairageStudio(scene, 0.34);
    scene.add(new THREE.HemisphereLight('#fff2d6', '#5c341d', 1.15));
    const lampe = new THREE.DirectionalLight('#ffe6bc', 1.22);
    lampe.position.set(0.8, 4.2, 9);
    scene.add(lampe);

    // Le comptoir, invisible, cache ce qui passe derrière lui
    const cache = new THREE.Mesh(
      new THREE.BoxGeometry(6, COMPTOIR.haut, 2),
      new THREE.MeshBasicMaterial({ colorWrite: false }),
    );
    cache.position.set(0, COMPTOIR.haut / 2, COMPTOIR.dos + 1);
    cache.renderOrder = -1;
    scene.add(cache);

    const boby = createVillageois({ espece: 'boby', fourrure: 0, tenue: 'groom', chapeau: null, expression: 'joyeux', objet: null });
    renforcerContour(boby.group);
    boby.group.scale.setScalar(TAILLE);
    boby.group.position.set(0, SOL, COMPTOIR.dos - 0.55);
    // La caméra plonge : il lève un peu la tête vers le joueur
    boby.group.rotation.x = -0.2;
    scene.add(boby.group);
    const attitude = createBobyBehavior(boby, { idleAnim: 'repos', greetDuration: reduit.current ? 0 : 2.2 });

    const cam = cameraComptoir();
    let l = 0;
    let h = 0;
    const cadrer = () => {
      if (canvas.clientWidth === l && canvas.clientHeight === h) return;
      l = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!l || !h) return;
      rendu.setSize(l, h, false);
      // Même recadrage que l'image du décor en `object-fit: cover`
      const ratio = l / h;
      cam.aspect = ratio;
      cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(COMPTOIR.fov / 2)) * Math.min(1, 9 / 16 / ratio)));
      cam.updateProjectionMatrix();
    };

    let courant: EtatBoby = 'accueil';
    let baisse = 0;
    jeu.current = {
      etat(e) {
        if (e === courant) return;
        courant = e;
        if (e === 'ouverture') {
          boby.setExpression('emerveille');
          boby.play('applaudir');
        } else if (e === 'accueil') {
          boby.setExpression('joyeux');
          boby.play('repos');
        }
      },
      reagir() {
        if (courant === 'accueil') attitude.triggerNextReaction();
      },
    };

    const horloge = new THREE.Clock();
    let raf = 0;
    const boucle = () => {
      raf = requestAnimationFrame(boucle);
      const dt = Math.min(horloge.getDelta(), 0.1);
      const cible = courant === 'cache' ? 1 : 0;
      const immobile = baisse > 0.995 && cible === 1;
      cadrer();
      if (immobile) return;
      baisse = reduit.current ? cible : baisse + (cible - baisse) * Math.min(1, dt * 7);
      boby.group.position.y = SOL - baisse * 1.9;
      if (!reduit.current) {
        if (courant === 'accueil') attitude.update(dt);
        boby.update(dt);
      }
      rendu.render(scene, cam);
    };
    boucle();

    return () => {
      cancelAnimationFrame(raf);
      jeu.current = null;
      scene.remove(boby.group);
      boby.dispose();
      libererScene(scene);
      libererRendu(rendu);
    };
  }, []);

  useEffect(() => jeu.current?.etat(etat), [etat]);
  useEffect(() => {
    if (reaction > 0) jeu.current?.reagir();
  }, [reaction]);

  return <canvas ref={toile} />;
}
