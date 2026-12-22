import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { UserCard } from '../api/types';
import { CASE_H } from '../poc/scene/Cassette3D.js';
import { libererRendu } from '../poc/scene/rendu3d.js';
import { creerEclairageStudio } from '../poc/scene/village/eclairageStudio.js';
import { createVillageois } from '../poc/scene/village/Villageois3D.js';
import { renforcerContour } from '../poc/scene/village/villageMaterials.js';
import { eclairerCassettes, fabriquerCassette, type Cassette } from './cassettesEchange';
import { libererScene } from './nettoyage';
import { ECHANGE, cameraEchange } from './vues';

export interface EricksonComptoirProps {
  /** Sur le tapis vert : la cassette du joueur. */
  gauche?: UserCard | null;
  /** Sur le tapis jaune : celle de l'autre. */
  droite?: UserCard | null;
  /** Joue l'échange : la cassette de gauche part, celle de droite vient au premier plan. */
  echange?: boolean;
  onEchange?: () => void;
  reducedMotion?: boolean;
}

/** Une caisse le hausse derrière le comptoir. */
const SOL = 0.62;
const TAILLE = 1.3;
const K = 0.2;
/** Pose au premier plan : distance à la caméra, et hauteur dans l'image (de -1 à 1). */
const PRES = { d: 3, y: -0.154 };
const DUREE = 1.5;
const ATTENTE = 0.3;

const adoucir = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const borne = (t: number) => Math.min(1, Math.max(0, t));

interface Place {
  cote: -1 | 1;
  groupe: THREE.Group;
  ombre: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  cassette: Cassette | null;
  cle: string | null;
  /** 0 : en l'air, 1 : posée. */
  pose: number;
}

/** Erickson et les cassettes, posés sur la vue « echange » avec la même caméra. */
export function EricksonComptoir({ gauche = null, droite = null, echange = false, onEchange, reducedMotion = false }: EricksonComptoirProps) {
  const toile = useRef<HTMLCanvasElement | null>(null);
  const jeu = useRef<{ poser(cote: -1 | 1, carte: UserCard | null): void; echanger(oui: boolean): void } | null>(null);
  const reduit = useRef(reducedMotion);
  reduit.current = reducedMotion;
  const fini = useRef(onEchange);
  fini.current = onEchange;

  useEffect(() => {
    const canvas = toile.current;
    if (!canvas) return;
    let rendu: THREE.WebGLRenderer;
    try {
      rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      // Sans WebGL, l'échange se conclut sans animation
      jeu.current = { poser: () => undefined, echanger: (oui) => oui && fini.current?.() };
      return () => {
        jeu.current = null;
      };
    }
    rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    rendu.toneMapping = THREE.ACESFilmicToneMapping;
    rendu.toneMappingExposure = 1.06;
    rendu.autoClear = false;

    const scene = new THREE.Scene();
    creerEclairageStudio(scene, 0.34);
    scene.add(new THREE.HemisphereLight('#fff2d6', '#5c341d', 1.15));
    const lampe = new THREE.DirectionalLight('#ffe6bc', 1.22);
    lampe.position.set(0.8, 4.2, 9);
    scene.add(lampe);
    // Le comptoir, invisible, cache ce qui passe derrière lui
    const cache = new THREE.Mesh(new THREE.BoxGeometry(6, ECHANGE.haut, 2), new THREE.MeshBasicMaterial({ colorWrite: false }));
    cache.position.set(0, ECHANGE.haut / 2, ECHANGE.dos + 1);
    cache.renderOrder = -1;
    scene.add(cache);

    const erickson = createVillageois({ espece: 'herisson', fourrure: 0, tenue: 'gerant', chapeau: null, expression: 'joyeux', objet: null });
    renforcerContour(erickson.group);
    erickson.group.scale.setScalar(TAILLE);
    erickson.group.position.set(0, SOL, ECHANGE.dos - 0.5);
    erickson.group.rotation.x = -0.16;
    scene.add(erickson.group);
    erickson.play('repos');
    erickson.update(0.3);

    // Les cassettes ont leur éclairage : une scène à part, dessinée par-dessus
    const scene2 = new THREE.Scene();
    eclairerCassettes(scene2, rendu);
    const flou = document.createElement('canvas');
    flou.width = flou.height = 128;
    const c2d = flou.getContext('2d')!;
    const degrade = c2d.createRadialGradient(64, 64, 10, 64, 64, 62);
    degrade.addColorStop(0, 'rgba(50,30,20,.5)');
    degrade.addColorStop(1, 'rgba(50,30,20,0)');
    c2d.fillStyle = degrade;
    c2d.fillRect(0, 0, 128, 128);
    const texOmbre = new THREE.CanvasTexture(flou);
    const places = ([-1, 1] as const).map((cote): Place => {
      const groupe = new THREE.Group();
      groupe.visible = false;
      const ombre = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.42), new THREE.MeshBasicMaterial({ map: texOmbre, transparent: true, depthWrite: false }));
      ombre.rotation.x = -Math.PI / 2;
      ombre.position.set(cote * ECHANGE.ecart, ECHANGE.haut + 0.04, ECHANGE.z + 0.03);
      ombre.renderOrder = -1;
      ombre.visible = false;
      scene2.add(groupe, ombre);
      return { cote, groupe, ombre, cassette: null, cle: null, pose: 0 };
    });

    const cam = cameraEchange();
    const pres = new THREE.Vector3(0, PRES.y, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(PRES.d).add(cam.position);
    const auComptoir = (cote: number) => new THREE.Vector3(cote * ECHANGE.ecart, ECHANGE.haut + 0.03 + (CASE_H / 2) * K, ECHANGE.z);
    const inclinaison = (cote: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.16, -cote * 0.16, 0));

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
      cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(ECHANGE.fov / 2)) * Math.min(1, 9 / 16 / ratio)));
      cam.updateProjectionMatrix();
    };

    const vider = (p: Place) => {
      if (!p.cassette) return;
      p.groupe.remove(p.cassette.root);
      p.cassette.dispose();
      p.cassette = null;
    };
    let vivant = true;
    let depuis: number | null = null;
    let attendu = 0;
    let annonce = false;
    jeu.current = {
      poser(cote, carte) {
        const p = places[cote < 0 ? 0 : 1];
        const cle = carte?.id ?? null;
        if (cle === p.cle) return;
        p.cle = cle;
        if (!carte) {
          vider(p);
          return;
        }
        fabriquerCassette(carte).then(
          (k) => {
            if (!vivant || p.cle !== cle) {
              k.dispose();
              return;
            }
            vider(p);
            p.cassette = k;
            p.pose = reduit.current ? 1 : 0;
            p.groupe.add(k.root);
          },
          (e) => console.error('[echange] cassette', e),
        );
      },
      echanger(oui) {
        depuis = oui ? 0 : null;
        attendu = 0;
        annonce = false;
        erickson.setExpression(oui ? 'emerveille' : 'joyeux');
        erickson.play(oui ? 'applaudir' : 'repos');
        if (oui && reduit.current) erickson.update(0.6);
      },
    };

    const horloge = new THREE.Clock();
    let temps = 0;
    let raf = 0;
    const boucle = () => {
      raf = requestAnimationFrame(boucle);
      const dt = Math.min(horloge.getDelta(), 0.1);
      temps += dt;
      cadrer();
      if (!l || !h) return;
      // L'échange attend que la cassette reçue soit prête (4 s au plus, si elle ne vient pas)
      if (depuis !== null && (places[1].cassette || depuis > 0 || (attendu += dt) > 4)) depuis += dt;
      const u = depuis === null ? 0 : reduit.current ? 1 : borne((depuis - ATTENTE) / DUREE);
      for (const p of places) {
        p.pose = Math.min(1, p.pose + dt * 3.2);
        const chute = 1 - (1 - p.pose) ** 3;
        const g = p.groupe;
        const base = auComptoir(p.cote);
        g.visible = Boolean(p.cassette);
        g.scale.setScalar(K);
        g.position.copy(base);
        g.position.y += (1 - chute) * 0.34;
        g.quaternion.copy(inclinaison(p.cote));
        let ombre = chute;
        if (depuis !== null) {
          if (p.cote < 0) {
            // La tienne se soulève, passe devant Erickson et file à droite
            const v = adoucir(u);
            g.position.x = base.x + v * 3.4;
            g.position.y = base.y + Math.sin(Math.min(1, v * 1.4) * Math.PI) * 0.3;
            g.position.z = base.z - Math.sin(Math.min(1, v * 1.6) * Math.PI) * 0.25;
            g.rotateY(v * 0.9);
            ombre = 1 - borne(v * 5);
            if (u >= 1) g.visible = false;
          } else {
            const v = adoucir(borne((u - 0.18) / 0.82));
            g.position.lerp(pres, v);
            g.position.y += Math.sin(v * Math.PI) * 0.12;
            g.quaternion.slerp(cam.quaternion, v);
            if (!reduit.current) g.rotateY((1 - v) * Math.min(1, v * 6) * 1.1 + (v >= 1 ? Math.sin(temps * 1.1) * 0.12 : 0));
            ombre = 1 - borne(v * 5);
          }
        }
        p.ombre.visible = g.visible && ombre > 0.01;
        p.ombre.material.opacity = ombre;
        p.cassette?.update(dt, temps, 0, 0.1);
      }
      if (u >= 1 && !annonce) {
        annonce = true;
        fini.current?.();
      }
      if (!reduit.current) erickson.update(dt);
      rendu.clear();
      rendu.render(scene, cam);
      rendu.clearDepth();
      rendu.render(scene2, cam);
    };
    boucle();

    return () => {
      vivant = false;
      cancelAnimationFrame(raf);
      jeu.current = null;
      places.forEach(vider);
      scene.remove(erickson.group);
      erickson.dispose();
      texOmbre.dispose();
      scene2.environment?.dispose();
      libererScene(scene2);
      libererScene(scene);
      libererRendu(rendu);
    };
  }, []);

  useEffect(() => jeu.current?.poser(-1, gauche), [gauche]);
  useEffect(() => jeu.current?.poser(1, droite), [droite]);
  useEffect(() => {
    if (echange) jeu.current?.echanger(true);
    return () => jeu.current?.echanger(false);
  }, [echange]);

  return <canvas ref={toile} aria-hidden="true" />;
}
