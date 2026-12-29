// Une étagère de la Vidéothèque : on la balaie à gauche et à droite, la réglette de la planche va plus loin
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { UserCard } from '../../api/types';
import type { Groupe } from './rangement';
import s from './Etagere.module.css';

/** En dessous, tout tient presque à l'écran : pas de réglette. */
const REGLETTE_DES = 8;

export interface EtagereProps {
  titre: string;
  /** Nombre de cassettes, doublons compris. */
  nombre: number;
  tranches: UserCard[];
  groupeDe: (c: UserCard) => Groupe;
  /** La dernière étagère laisse sa place au bouton du téléphone. */
  derniere?: boolean;
  /** Change quand l'ordre ou les filtres changent : l'étagère repart du début. */
  cle: string;
  /** Position à retrouver en revenant d'une cassette. */
  depart?: number;
  onDefile: (scrollLeft: number) => void;
  /** Les tranches (`CaddySpineRow`). */
  children: React.ReactNode;
}

export function Etagere({ titre, nombre, tranches, groupeDe, derniere, cle, depart = 0, onDefile, children }: EtagereProps) {
  const piste = useRef<HTMLDivElement>(null);
  const reglette = useRef<HTMLInputElement>(null);
  const [index, setIndex] = useState(0);
  const total = tranches.length;

  const groupes = useMemo(() => tranches.map(groupeDe), [tranches, groupeDe]);
  const bande = useMemo(() => {
    const arrets: string[] = [];
    let debut = 0;
    groupes.forEach((g, i) => {
      if (i + 1 < total && groupes[i + 1].nom === g.nom) return;
      arrets.push(`${g.couleur} ${((debut / total) * 100).toFixed(2)}% ${(((i + 1) / total) * 100).toFixed(2)}%`);
      debut = i + 1;
    });
    return `linear-gradient(90deg, ${arrets.join(', ')})`;
  }, [groupes, total]);

  const suivre = useCallback(() => {
    const p = piste.current;
    if (!p) return;
    const course = p.scrollWidth - p.clientWidth;
    const part = course > 4 ? Math.max(0, Math.min(1, p.scrollLeft / course)) : 0;
    if (reglette.current) reglette.current.value = String(Math.round(part * 1000));
    setIndex(Math.round(part * Math.max(0, total - 1)));
  }, [total]);

  const arrivee = useRef(cle);
  useLayoutEffect(() => {
    const x = arrivee.current === cle ? depart : 0;
    if (arrivee.current !== cle) arrivee.current = '';
    if (piste.current) piste.current.scrollLeft = x;
    suivre();
    // `depart` ne sert qu'à l'arrivée sur la page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  useLayoutEffect(suivre, [suivre]);

  const groupe = groupes[Math.min(index, total - 1)]?.nom;

  return (
    <section className={`${s.etagere}${derniere ? ` ${s.derniere}` : ''}`} aria-label={titre}>
      <div
        ref={piste}
        className={s.piste}
        onScroll={(e) => {
          suivre();
          onDefile(e.currentTarget.scrollLeft);
        }}
      >
        {total ? children : <p className={s.vide}>Étagère vide</p>}
      </div>
      <div className={s.planche}>
        <div className={s.plaque}>
          <h2>
            {titre} <span>{nombre}</span>
          </h2>
          {groupe && <p>{groupe}</p>}
        </div>
        {total >= REGLETTE_DES && (
          <div className={s.course}>
            <span style={{ background: bande }} aria-hidden="true" />
            <input
              ref={reglette}
              type="range"
              min={0}
              max={1000}
              step={1}
              defaultValue={0}
              aria-label={`Parcourir : ${titre}`}
              aria-valuetext={`${groupe}, ${index + 1} sur ${total}`}
              onInput={(e) => {
                const p = piste.current;
                if (p) p.scrollLeft = (Number(e.currentTarget.value) / 1000) * (p.scrollWidth - p.clientWidth);
              }}
            />
          </div>
        )}
      </div>
    </section>
  );
}
