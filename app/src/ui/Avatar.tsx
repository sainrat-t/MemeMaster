import React, { useEffect, useState } from 'react';
import type { AvatarConfig } from '../api/types';
import { getVillagerPortraitUrl } from '../poc/scene/village/portraitRenderer.js';
import s from './ui.module.css';

export interface AvatarProps {
  playerId?: string | null;
  pseudo?: string | null;
  /** Configuration du villageois du joueur (ou null → initiale en repli). */
  avatar?: AvatarConfig | Record<string, unknown> | null;
  taille?: 'sm' | 'md' | 'lg';
}

const TAILLE_CLASS = {
  sm: s.avatarSm,
  md: s.avatarMd,
  lg: s.avatarLg,
};

/** Le portrait 3D d'un joueur, calculé hors du premier affichage. */
export function usePortrait(avatar: AvatarProps['avatar']): string | null {
  const espece = avatar && typeof avatar === 'object' ? (avatar as Record<string, unknown>).espece : null;
  const fourrure = avatar && typeof avatar === 'object' ? (avatar as Record<string, unknown>).fourrure : 0;
  const tenue = avatar && typeof avatar === 'object' ? (avatar as Record<string, unknown>).tenue : 'ouvreur';
  const chapeau = avatar && typeof avatar === 'object' ? (avatar as Record<string, unknown>).chapeau : null;

  const [portraitUrl, setPortraitUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!espece || typeof espece !== 'string') {
      setPortraitUrl(null);
      return;
    }
    let active = true;
    const raf = window.requestAnimationFrame(() => {
      if (!active) return;
      const url = getVillagerPortraitUrl({
        espece,
        fourrure: typeof fourrure === 'number' ? fourrure : 0,
        tenue: typeof tenue === 'string' ? tenue : 'ouvreur',
        chapeau: typeof chapeau === 'string' ? chapeau : null,
      });
      setPortraitUrl(url);
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, [espece, fourrure, tenue, chapeau]);

  return portraitUrl;
}

export function Avatar({ playerId, pseudo, avatar = null, taille = 'md' }: AvatarProps) {
  const clean = (pseudo || '').replace(/^@/, '').trim();
  const initial = clean ? clean[0].toUpperCase() : 'F';

  const portraitUrl = usePortrait(avatar);

  return (
    <span
      className={`${s.avatar} ${TAILLE_CLASS[taille]}`}
      data-player-id={playerId || ''}
      data-has-avatar={avatar ? 'true' : 'false'}
      aria-hidden="true"
    >
      {portraitUrl ? <img src={portraitUrl} alt="" className={s.avatarImg} /> : initial}
    </span>
  );
}
