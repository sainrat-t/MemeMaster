import React, { useEffect, useRef, useState } from 'react';
import { sound } from '../poc/sound.js';
import type { Monde } from './moteur';
import s from './MondeStage.module.css';

/** Il montre le téléphone que Boby vient de lui donner, à la fin de la première visite. */
export function RemiseTelephone({ monde, packs, onFin }: { monde: Monde; packs: number; onFin: () => void }) {
  const [fini, setFini] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    void monde.ouvrirTelephone();
    sound.pecheTrophee(2);
    bouton.current?.focus({ preventScroll: true });
  }, [monde]);
  if (fini) return null;
  return (
    <div className={s.prise} role="dialog" aria-label="Ton téléphone">
      <h2 className={s.priseNom}>Ton téléphone</h2>
      <p className={s.priseInfos}>
        {packs > 0 && <strong>{`${packs} pack${packs > 1 ? 's' : ''} à ouvrir`}</strong>}
        <span>Toujours en bas à droite</span>
      </p>
      <button
        ref={bouton}
        type="button"
        className={s.priseBouton}
        onClick={() => {
          sound.click(1.06);
          setFini(true);
          monde.fermerTelephone();
          onFin();
        }}
      >
        Merci Boby
      </button>
    </div>
  );
}
