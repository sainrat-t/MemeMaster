/** Les briques du Piquant, reprises des maquettes de `design/blog-erickson`. */
import React from 'react';
import type { AvatarConfig, HallOfFameEntry, UserCard } from '../../api/types';
import { sound } from '../../poc/sound.js';
import { usePortrait } from '../../ui/Avatar';
import s from './piquant.module.css';
import { nb } from './textes';

export const pseudo = (h: string) => `@${h.replace(/^@/, '')}`;

export function Bouton({ clair, court, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { clair?: boolean; court?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      className={`${s.bouton}${court ? '' : ` ${s.large}`}${clair ? ` ${s.clair}` : ''}`}
      onClick={(e) => {
        sound.click(1.04);
        p.onClick?.(e);
      }}
    />
  );
}

const PIXELS: [number, number, number, number, string][] = [
  [1, 0, 14, 11, '#ffcf3f'], [0, 1, 16, 9, '#ffcf3f'], [2, 2, 12, 5, '#fff6dc'], [4, 3, 2, 2, '#1f2a4d'], [10, 3, 2, 2, '#1f2a4d'],
  [6, 5, 1, 1, '#1f2a4d'], [9, 5, 1, 1, '#1f2a4d'], [7, 6, 2, 1, '#1f2a4d'], [4, 9, 8, 2, '#d9a21c'],
];

export function Fleche() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 10H3M9 4l-6 6 6 6" />
    </svg>
  );
}
export function Croix() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
      <path d="M3 3l12 12M15 3L3 15" />
    </svg>
  );
}

/** `retour` : la flèche d'une page du blog, au lieu de la croix. */
export function Entete({ retour, onQuitter }: { retour?: boolean; onQuitter: () => void }) {
  return (
    <header className={s.entete}>
      <button type="button" aria-label={retour ? 'Revenir au blog' : 'Ranger le téléphone'} onClick={() => { sound.click(0.95); onQuitter(); }}>
        {retour ? <Fleche /> : <Croix />}
      </button>
      <svg width="48" height="33" viewBox="0 0 16 11" shapeRendering="crispEdges" aria-hidden="true">
        {PIXELS.map(([x, y, l, h, c]) => <rect key={`${x}-${y}`} x={x} y={y} width={l} height={h} fill={c} />)}
      </svg>
      <div>
        <p className={s.nom}>Le Piquant</p>
        <p className={s.sousNom}>Le blog d’Erickson</p>
      </div>
    </header>
  );
}

export function Panneau({ titre, sous }: { titre: string; sous?: string }) {
  return (
    <div className={s.panneau}>
      <h2>{titre}</h2>
      {sous && <p>{sous}</p>}
    </div>
  );
}

export function Bobines({ n, taille = 20 }: { n: number; taille?: number }) {
  return (
    <span className={s.bobines}>
      <img src="/ile-c/bobine.svg" alt="" width={taille} height={taille} draggable={false} />
      {nb(n)} Bobines
    </span>
  );
}

/** Un avatar rond ne s'ouvre pas ; pour ouvrir un profil, voir `floydbook/Acces.tsx`. */
export function Rond({ qui, avatar, taille, className = '' }: { qui: string; avatar?: AvatarConfig | null; taille?: number; className?: string }) {
  const portrait = usePortrait(avatar ?? null);
  return (
    <span className={`${s.rond} ${className}`} style={taille ? { width: taille, height: taille } : undefined} aria-hidden="true">
      {portrait ? <img src={portrait} alt="" draggable={false} /> : qui.replace(/^@/, '').charAt(0).toUpperCase()}
    </span>
  );
}

/** Ce qu'il faut d'une cassette pour en dessiner la vignette 3D. */
export function carteVignette(c: Pick<HallOfFameEntry, 'id' | 'video_id' | 'rarity'> & Partial<HallOfFameEntry> & { titre: string }): UserCard {
  return {
    id: c.id, video_id: c.video_id, current_rarity: c.rarity, rarity_at_pull: c.rarity, holo_variant: c.case_finish_code || c.holo_variant || 'none',
    stickers: c.stickers ?? [], pulled_at: c.pulled_at ?? '', serial_number: c.serial_number ?? null,
    short: {
      clean_title: c.titre, poster_path: c.poster_path, director: c.director, release_year: c.release_year, genres: c.genres,
      origin_country: c.origin_country, runtime_minutes: c.runtime_minutes, film_status: 'IN_THEATERS',
    },
  } as unknown as UserCard;
}
