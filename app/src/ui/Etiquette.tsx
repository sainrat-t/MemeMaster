import React from 'react';
import s from './ui.module.css';

export type EtiquetteTon = 'neutre' | 'accent' | 'or' | 'danger' | 'succes';

export interface EtiquetteProps {
  ton?: EtiquetteTon;
  /** Code genre 3 lettres (ex. 'DRA', 'THR', 'SF') → utilise les jetons `--genre-*`. */
  genreCode?: string;
  /** Niveau de rareté (ex. 'rare', 'epic', 'legendary') → utilise les jetons `--rarity-*`. */
  rarete?: string;
  className?: string;
  children: React.ReactNode;
}

const TON_CLASS: Record<EtiquetteTon, string> = {
  neutre: '',
  accent: s.etiquetteAccent,
  or: s.etiquetteOr,
  danger: s.etiquetteDanger,
  succes: s.etiquetteSucces,
};

export function Etiquette({ ton = 'neutre', genreCode, rarete, className = '', children }: EtiquetteProps) {
  let inlineStyle: React.CSSProperties | undefined;

  if (genreCode) {
    const slug = genreCode.trim().toLowerCase();
    inlineStyle = {
      background: `var(--genre-${slug}, var(--surface-2))`,
      color: `var(--genre-${slug}-ink, var(--ink))`,
      borderColor: 'transparent',
    };
  } else if (rarete) {
    const slug = rarete.trim().toLowerCase();
    inlineStyle = {
      background: `var(--rarity-${slug}, var(--surface-2))`,
      color: `var(--rarity-${slug}-fg, var(--ink))`,
      borderColor: 'transparent',
    };
  }

  const cls = [s.etiquette, !inlineStyle ? TON_CLASS[ton] : '', className].filter(Boolean).join(' ');
  return (
    <span className={cls} style={inlineStyle}>
      {children}
    </span>
  );
}
