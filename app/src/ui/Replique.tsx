import React from 'react';
import type { LocuteurId } from '../i18n/repliques';
import s from './ui.module.css';

export interface RepliqueProps {
  /** Locuteur ('staff' par défaut). Masqué visuellement en v0, utilisé par la DA village B3. */
  qui?: LocuteurId | string;
  texte: string;
  action?: React.ReactNode;
}

export function Replique({ qui = 'staff', texte, action }: RepliqueProps) {
  return (
    <aside className={s.replique} data-qui={qui} role="note">
      <span className={s.repliqueQui} aria-hidden="true">
        {qui}
      </span>
      <p className={s.repliqueTexte}>{texte}</p>
      {action}
    </aside>
  );
}
