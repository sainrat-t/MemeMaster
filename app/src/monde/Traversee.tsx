import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { libererRendu } from '../poc/scene/rendu3d.js';
import { creerEclairageStudio } from '../poc/scene/village/eclairageStudio.js';
import { uniformsCourbure } from './courbure';
import { libererScene } from './nettoyage';
import { maquetteBateau } from './port';
import { BATEAU, LAZARE, MAT } from './portPlan';
import { versPnj, versVillageois } from './villageois';
import s from './Traversee.module.css';

export interface TraverseeProps {
  /** Où l'on va : « Cap sur l'île de @milo ». */
  titre: string;
  avatar: Record<string, unknown> | null;
  /** L'île est prête à être montrée. Tant qu'elle ne l'est pas, on navigue. */
  prete: boolean;
  /** Le bateau approche : l'île peut se dessiner dessous, l'écran va s'effacer. */
  onApproche: () => void;
  onArrivee: () => void;
  mouvementReduit?: boolean;
}

const DUREE_MS = 3600;
const DUREE_REDUITE_MS = 1200;
/** L'île se dessine sous l'écran avant qu'il s'efface : sa première image est la plus lente. */
const APPROCHE_MS = 450;
const FONDU_MS = 380;
/** Un bateau de dessin animé : la coque raccourcie, l'équipage plus grand que nature. */
const COQUE = 0.72;
const EQUIPAGE = 1.42;
/** Le joueur, sur le pont arrière, dans le repère du bateau. */
const JOUEUR = { x: -2.05, z: 0.62 };

/** Une crête par période : la bande défile d'une période, sans raccord. */
function vague(periode: number, creux: number, n: number, bas: number): string {
  let d = `M0 ${creux}`;
  for (let i = 0; i < n; i++) d += ` q${periode / 4} ${-creux} ${periode / 2} 0 t${periode / 2} 0`;
  return `${d} V${bas} H0 Z`;
}
const FOND = vague(80, 12, 7, 90);
const AVANT = vague(104, 17, 6, 90);

/** L'écume de dessin animé : trois dessins qui se relaient, comme sur cellulo. Leur pied descend loin sous l'eau : on ne le voit pas dans le creux des vagues. */
const GERBES = [
  'M0 70 C4 58 10 54 14 44 C18 30 30 22 44 24 C37 28 36 35 41 38 C44 24 56 10 76 8 C67 15 66 25 73 29 C82 21 96 22 104 32 C95 32 91 38 95 44 C103 45 109 52 112 70 V108 H0 Z',
  'M0 70 C2 60 8 52 11 38 C16 22 28 14 42 14 C35 20 35 29 41 33 C46 22 58 18 70 20 C62 26 63 34 70 37 C78 26 92 18 108 24 C99 27 96 35 101 42 C108 46 111 56 112 70 V108 H0 Z',
  'M0 70 C5 62 7 56 13 50 C17 38 27 32 39 34 C33 38 33 43 38 45 C41 28 50 4 72 0 C63 9 63 21 71 25 C79 24 90 28 97 38 C89 38 86 43 90 49 C100 50 108 58 112 70 V108 H0 Z',
];
const SILLAGES = [
  'M0 40 C6 30 14 30 20 33 C22 22 34 18 44 24 C41 27 42 31 46 32 C52 18 68 12 82 18 C76 22 77 28 83 30 C92 28 98 32 100 40 V78 H0 Z',
  'M0 40 C4 33 12 27 22 29 C27 18 38 20 46 27 C50 14 64 8 78 13 C72 18 73 24 80 27 C90 24 97 30 100 40 V78 H0 Z',
  'M0 40 C7 34 13 33 18 36 C24 26 36 24 45 30 C51 22 66 16 84 22 C78 25 79 31 85 33 C92 32 97 35 100 40 V78 H0 Z',
];
/** Une goutte : ronde devant, effilée derrière. */
const GOUTTE = 'M0 -7 C4 -1 5 2 5 4.500 A5 5 0 0 1 -5 4.500 C-5 2 -4 -1 0 -7 Z';

function Ecume({ classe, dessins, haut, gouttes }: { classe: string; dessins: string[]; haut: number; gouttes: number }) {
  const l = haut === 70 ? 112 : 100;
  return (
    <svg className={`${s.gerbe} ${classe}`} viewBox={`0 0 ${l} ${haut}`}>
      {Array.from({ length: gouttes }, (_, i) => (
        <g key={i} className={s.vol} data-i={i}><path d={GOUTTE} /></g>
      ))}
      {dessins.map((d, i) => (
        <g key={i} className={s.cellulo} data-i={i}>
          <path d={d} className={s.trait} />
          {/* Le creux de la gerbe, dans l'ombre */}
          <path d={d} className={s.creux} transform={`translate(${l * 0.2} ${haut * 0.42}) scale(0.62 0.58)`} />
        </g>
      ))}
    </svg>
  );
}

/**
 * La traversée vers une autre île : le bateau de Lazare en 3D, sur une mer dessinée.
 * Les vagues, les nuages et le roulis sont en CSS : ils continuent pendant que l'île se construit dessous.
 */
export function Traversee({ titre, avatar, prete, onApproche, onArrivee, mouvementReduit = false }: TraverseeProps) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [ecoule, setEcoule] = useState(false);
  const [efface, setEfface] = useState(false);
  const rappels = useRef({ onApproche, onArrivee });
  rappels.current = { onApproche, onArrivee };
  const depart = useRef(avatar);

  useEffect(() => {
    const id = window.setTimeout(() => setEcoule(true), mouvementReduit ? DUREE_REDUITE_MS : DUREE_MS);
    return () => window.clearTimeout(id);
  }, [mouvementReduit]);

  useEffect(() => {
    if (!ecoule || !prete) return;
    rappels.current.onApproche();
    const a = window.setTimeout(() => setEfface(true), APPROCHE_MS);
    const b = window.setTimeout(() => rappels.current.onArrivee(), APPROCHE_MS + FONDU_MS);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [ecoule, prete]);

  useEffect(() => {
    const canvas = toile.current;
    if (!canvas) return;
    let rendu: THREE.WebGLRenderer;
    try {
      rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return; // Sans WebGL, il reste la mer
    }
    rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    rendu.setSize(canvas.clientWidth, canvas.clientHeight, false);
    const scene = new THREE.Scene();
    creerEclairageStudio(scene, 0.5);
    const soleil = new THREE.DirectionalLight('#fff0cf', 1.5);
    soleil.position.set(-3, 6, 6);
    scene.add(soleil);

    const nef = new THREE.Group();
    const coque = maquetteBateau();
    coque.scale.x = COQUE;
    const lazare = versPnj('capitaine');
    lazare.group.scale.multiplyScalar(EQUIPAGE);
    // Son bras fait toujours le tour du mât
    lazare.group.position.set((MAT.x - BATEAU.x) * COQUE + (LAZARE.x - MAT.x) * EQUIPAGE, BATEAU.y, MAT.z - BATEAU.z + (LAZARE.z - MAT.z) * EQUIPAGE);
    const joueur = versVillageois(depart.current);
    joueur.group.scale.multiplyScalar(EQUIPAGE);
    joueur.group.position.set(JOUEUR.x, BATEAU.y, JOUEUR.z);
    // Il regarde vers le large, un peu tourné vers nous
    joueur.group.rotation.y = 0.55;
    nef.add(coque, lazare.group, joueur.group);
    scene.add(nef);

    // De trois quarts, la proue à droite et un peu vers nous
    nef.rotation.y = -0.5;
    const cam = new THREE.PerspectiveCamera(17, canvas.clientWidth / canvas.clientHeight, 1, 60);
    cam.position.set(0, 6.2, 21);
    cam.lookAt(0, 1.95, 0);

    const horloge = new THREE.Clock();
    let raf = 0;
    const dessiner = () => {
      // Le village partage ces réglages : à plat ici, puis remis comme avant
      const u = uniformsCourbure;
      const avant = [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value];
      u.uCourbure.value = u.uCentreZ.value = u.uRayonTrou.value = 0;
      rendu.render(scene, cam);
      [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value] = avant;
    };
    const boucle = () => {
      raf = requestAnimationFrame(boucle);
      const dt = Math.min(horloge.getDelta(), 0.1);
      lazare.update(dt);
      joueur.update(dt);
      dessiner();
    };
    if (mouvementReduit) {
      lazare.update(0.3);
      joueur.update(0.3);
      dessiner();
    } else boucle();

    return () => {
      cancelAnimationFrame(raf);
      nef.remove(lazare.group, joueur.group);
      lazare.dispose();
      joueur.dispose();
      libererScene(scene);
      libererRendu(rendu);
    };
  }, [mouvementReduit]);

  return (
    <div className={s.ecran} data-efface={efface} data-fixe={mouvementReduit} role="status">
      <div className={s.vignette} aria-hidden="true">
        <svg className={s.ciel} viewBox="0 0 340 214" preserveAspectRatio="none">
          <path d="M0 214 V118 C0 84 30 70 56 76 C62 34 108 14 144 32 C172 -6 240 2 254 42 C288 34 314 58 310 88 C330 92 340 106 340 126 V214 Z" />
        </svg>
        <div className={s.air}>
          <svg className={s.nuages} viewBox="0 0 680 90">
            {[0, 340].map((x) => (
              <g key={x} transform={`translate(${x} 0)`}>
                <path d="M58 44 a13 13 0 0 1 3-25 a19 19 0 0 1 36-3 a14 14 0 0 1 17 28 Z" />
                <path d="M232 76 a10 10 0 0 1 2-20 a15 15 0 0 1 28-2 a11 11 0 0 1 13 22 Z" />
              </g>
            ))}
          </svg>
          <svg className={s.ilot} viewBox="0 0 90 44">
            <path className={s.colline} d="M2 44 C10 20 28 12 42 20 C54 4 80 14 88 44 Z" />
            <path className={s.sable} d="M0 44 C14 36 76 36 90 44 Z" />
          </svg>
        </div>
        <div className={s.mer}>
          <svg className={s.houleFond} viewBox="0 0 560 90" preserveAspectRatio="none">
            <path d={FOND} />
          </svg>
        </div>
        <div className={s.roulis}>
          <canvas ref={toile} className={s.bateau} />
        </div>
        <Ecume classe={s.etrave} dessins={GERBES} haut={70} gouttes={4} />
        <Ecume classe={s.sillage} dessins={SILLAGES} haut={40} gouttes={2} />
        <div className={s.mer}>
          <svg className={s.houleAvant} viewBox="0 0 624 90" preserveAspectRatio="none">
            <path d={AVANT} />
            <path className={s.ecume} d={AVANT.split(' V')[0]} />
          </svg>
        </div>
      </div>
      <p className={s.titre}>{titre}</p>
    </div>
  );
}
