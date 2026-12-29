import React, { useEffect, useRef, useState } from 'react';
import { sound } from '../poc/sound.js';
import { CompteurBobines } from '../ui';
import s from './MondeStage.module.css';

/** Attente avant la première Bobine, écart entre deux, durée d'un vol (ms). */
const ATTENTE = 650;
const ECART = 105;
const VOL = 420;
const MAX = 16;

/**
 * Le compteur de Bobines qui grimpe après une prise : des Bobines volent de la fiche (`depuis`) jusqu'à lui,
 * et chacune qui arrive le fait monter, avec un « cling ». Il est posé là où le village affiche le sien.
 */
export function GainBobines({ montant, solde, depuis, reduit }: { montant: number; solde: number; depuis: React.RefObject<HTMLElement>; reduit: boolean }) {
  const [gagne, setGagne] = useState(0);
  const place = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const n = Math.min(MAX, montant);
    const minuteries: number[] = [];
    const vols: HTMLImageElement[] = [];
    for (let i = 0; i < n; i++) {
      const depart = ATTENTE + i * ECART;
      if (!reduit)
        minuteries.push(
          window.setTimeout(() => {
            const [a, b] = [depuis.current?.getBoundingClientRect(), place.current?.querySelector('img')?.getBoundingClientRect()];
            if (!a || !b) return;
            const img = document.createElement('img');
            img.src = '/ile-c/bobine.svg';
            img.alt = '';
            img.className = s.gainVol;
            document.body.append(img);
            vols.push(img);
            const [x0, y0, x1, y1] = [a.left + 14, a.top + a.height / 2, b.left + b.width / 2, b.top + b.height / 2];
            const [mx, my] = [(x0 + x1) / 2 + ((i % 3) - 1) * 46, (y0 + y1) / 2 + 30];
            img.animate(
              [
                { transform: `translate(${x0}px, ${y0}px) scale(0.6)` },
                { transform: `translate(${mx}px, ${my}px) scale(1.1)`, offset: 0.45 },
                { transform: `translate(${x1}px, ${y1}px) scale(0.9)` },
              ],
              { duration: VOL, easing: 'ease-in', fill: 'both' },
            );
          }, depart),
        );
      minuteries.push(
        window.setTimeout(() => {
          vols.shift()?.remove();
          setGagne(Math.round((montant * (i + 1)) / n));
          sound.bobineCling(i);
          if (!reduit) place.current?.animate([{ scale: '1.16' }, { scale: '1' }], { duration: 160, easing: 'ease-out' });
        }, depart + VOL),
      );
    }
    return () => {
      minuteries.forEach((m) => window.clearTimeout(m));
      vols.forEach((v) => v.remove());
    };
  }, [montant, reduit, depuis]);

  return (
    <div ref={place} className={s.gain}>
      <CompteurBobines solde={solde - montant + gagne} variante="hud" />
    </div>
  );
}
