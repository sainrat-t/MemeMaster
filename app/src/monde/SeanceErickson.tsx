import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { SEANCE_ERICKSON, TITRE_SEANCE } from '../i18n/seanceErickson';
import { libererRendu } from '../poc/scene/rendu3d.js';
import { sound } from '../poc/sound.js';
import { BulleBoby } from '../ui/BulleBoby';
import { PlateauErickson } from './maquettesErickson';
import { libererScene } from './nettoyage';
import { chargerPolice } from './panneaux';
import s from './SeanceErickson.module.css';

/** Le carton-titre, le temps que le projecteur démarre. */
const TITRE = 2600;

/** Le film d'Erickson, projeté sur la toile rafistolée de la salle 1. Une phrase par toucher ; il ne se saute pas. */
export function SeanceErickson({ mouvementReduit, onFin }: { mouvementReduit: boolean; onFin: () => void }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const plateau = useRef<PlateauErickson | null>(null);
  const reduit = useRef(mouvementReduit);
  reduit.current = mouvementReduit;
  const [i, setI] = useState(-1);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    const canvas = toile.current!;
    let rendu: THREE.WebGLRenderer | null = null;
    let raf = 0;
    let vivant = true;
    sound.projectorPowerOn();
    void chargerPolice().then(() => {
      if (!vivant) return;
      try {
        rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
      } catch {
        // Sans 3D, Erickson parle quand même
        return setPret(true);
      }
      rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      rendu.toneMapping = THREE.ACESFilmicToneMapping;
      rendu.toneMappingExposure = 1.06;
      rendu.shadowMap.enabled = true;
      const p = (plateau.current = new PlateauErickson());
      const horloge = new THREE.Clock();
      let [l, h] = [0, 0];
      const boucle = () => {
        raf = requestAnimationFrame(boucle);
        if (canvas.clientWidth !== l || canvas.clientHeight !== h) {
          [l, h] = [canvas.clientWidth, canvas.clientHeight];
          if (l && h) rendu!.setSize(l, h, false);
        }
        if (!l || !h) return;
        p.maj(Math.min(horloge.getDelta(), 0.1), reduit.current);
        p.rendre(rendu!, l / h);
      };
      boucle();
      setPret(true);
    });
    return () => {
      vivant = false;
      cancelAnimationFrame(raf);
      const p = plateau.current;
      plateau.current = null;
      p?.detruire();
      if (p) libererScene(p.scene);
      if (rendu) libererRendu(rendu);
    };
  }, []);

  useEffect(() => {
    if (!pret || i >= 0) return;
    const m = window.setTimeout(() => setI(0), TITRE);
    return () => window.clearTimeout(m);
  }, [pret, i]);
  useEffect(() => {
    if (i >= 0) plateau.current?.jouer(i);
  }, [i]);

  const suite = () => {
    sound.click(1.04);
    if (i < SEANCE_ERICKSON.length - 1) return setI(i + 1);
    sound.projectorPowerOff();
    onFin();
  };

  return (
    <div className={s.salle} role="dialog" aria-label={`Le film d'Erickson : ${TITRE_SEANCE}`} onClick={i >= 0 ? suite : undefined}>
      <div className={s.toile}>
        <canvas ref={toile} className={s.image} aria-hidden="true" />
        {i < 0 && (
          <div className={s.titre}>
            <p>{TITRE_SEANCE}</p>
            <span>Un film d&apos;Erickson</span>
          </div>
        )}
        <span className={s.grain} aria-hidden="true" />
        {['hg', 'hd', 'bg', 'bd'].map((c) => (
          <span key={c} className={`${s.ruban} ${s[c]}`} aria-hidden="true" />
        ))}
      </div>
      <div className={s.parole} aria-live="polite">
        {i >= 0 && <BulleBoby key={i} nom="Erickson" texte={SEANCE_ERICKSON[i]} aUneSuite={i < SEANCE_ERICKSON.length - 1} pointe={{ vers: 'haut' }} />}
      </div>
    </div>
  );
}
