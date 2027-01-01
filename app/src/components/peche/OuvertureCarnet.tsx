/**
 * L'ouverture du carnet de pêche : la couverture en écailles, un reflet sur le poisson doré, puis le carnet s'ouvre sur la vraie page,
 * qui grandit jusqu'à remplir l'écran. Les images viennent de `design/carnet-peche/generer_couverture.mjs`.
 */
import React, { useEffect, useRef, useState } from 'react';
import { sound } from '../../poc/sound.js';
import s from './OuvertureCarnet.module.css';

const IMAGES = ['/carnet-peche/couverture.webp', '/carnet-peche/dorure.webp'];
/** Le temps de voir la couverture et le passage du reflet, en ms. */
const COUVERTURE = 1450;
/** L'ouverture, en ms : la même durée est dans la feuille de style (`--ouverture`). */
const OUVERTURE = 1200;
/** Passé ce délai sans image, on se passe d'ouverture. */
const PATIENCE = 1500;

type Phase = 'attente' | 'fermee' | 'ouverte' | 'finie';

export interface OuvertureCarnetProps {
  /** Lu au montage seulement. */
  jouer: boolean;
  /** Le contenu est chargé : la couverture peut s'ouvrir. */
  pret: boolean;
  children: React.ReactNode;
}

export function OuvertureCarnet({ jouer, pret, children }: OuvertureCarnetProps) {
  const [phase, setPhase] = useState<Phase>(jouer ? 'attente' : 'finie');
  const debut = useRef(0);

  useEffect(() => {
    if (phase !== 'attente') return;
    let actif = true;
    const suite = (p: Phase) => {
      if (!actif) return;
      actif = false;
      debut.current = performance.now();
      if (p === 'fermee') sound.carnetPose();
      setPhase(p);
    };
    const minuteur = window.setTimeout(() => suite('finie'), PATIENCE);
    Promise.all(IMAGES.map((src) => Object.assign(new Image(), { src }).decode())).then(() => suite('fermee'), () => suite('finie'));
    return () => {
      actif = false;
      window.clearTimeout(minuteur);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'fermee' || !pret) return;
    const minuteur = window.setTimeout(() => setPhase('ouverte'), Math.max(0, debut.current + COUVERTURE - performance.now()));
    return () => window.clearTimeout(minuteur);
  }, [phase, pret]);

  useEffect(() => {
    if (phase !== 'ouverte') return;
    sound.carnetOuvre();
    const minuteur = window.setTimeout(() => setPhase('finie'), OUVERTURE);
    return () => window.clearTimeout(minuteur);
  }, [phase]);

  const enCours = phase !== 'finie';
  // Les mêmes boîtes du début à la fin : la page n'est jamais recréée
  return (
    <div className={s.scene} data-phase={phase}>
      <div className={s.objet}>
        {enCours && <span className={s.dos} />}
        <div className={s.feuille} ref={(el) => { if (el) el.inert = enCours; }}>
          {children}
        </div>
        {enCours && (
          <>
            <span className={s.garde} />
            <span className={s.couverture}>
              <span className={s.plat}>
                <span className={s.reflet} />
              </span>
              <span className={s.revers} />
            </span>
          </>
        )}
      </div>
      {enCours && (
        <button
          type="button"
          className={s.passer}
          aria-label="Ouverture du carnet de pêche, toucher pour passer"
          onClick={() => setPhase(phase === 'fermee' && pret ? 'ouverte' : 'finie')}
        />
      )}
    </div>
  );
}
