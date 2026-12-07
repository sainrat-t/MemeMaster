import React from 'react';
import s from './ui.module.css';

export interface AvatarProps {
  playerId?: string | null;
  pseudo?: string | null;
  /** Réservation règle 9 B3 : configuration du villageois (null en v0). */
  avatar?: Record<string, unknown> | null;
  taille?: 'sm' | 'md' | 'lg';
}

const TAILLE_CLASS = {
  sm: s.avatarSm,
  md: s.avatarMd,
  lg: s.avatarLg,
};

export function Avatar({ playerId, pseudo, avatar = null, taille = 'md' }: AvatarProps) {
  const clean = (pseudo || '').replace(/^@/, '').trim();
  const initial = clean ? clean[0].toUpperCase() : 'F';

  return (
    <span
      className={`${s.avatar} ${TAILLE_CLASS[taille]}`}
      data-player-id={playerId || ''}
      data-has-avatar={avatar ? 'true' : 'false'}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
