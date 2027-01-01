/** Les briques de FloydBook : timbre, cachet, publication, cassette. */
import React, { useEffect, useState } from 'react';
import type { AvatarConfig, FloydbookTrophee, UserCard } from '../../api/types';
import { TROPHEES } from '../../i18n/floydbook';
import { vignetteCassette } from '../../monde/cassettesEchange';
import { resolveTmdbPosterUrl } from '../../poc/cinemaMeta.js';
import { usePortrait } from '../../ui/Avatar';
import s from './pieces.module.css';

export const numero = (semaine: string) => Number(semaine.match(/W(\d+)$/i)?.[1] ?? 0);

/** La cassette en 3D du joueur ; sans elle (recyclée, échangée), l'affiche du film. */
export function Cassette({ carte, titre, affiche }: { carte?: UserCard | null; titre: string; affiche?: string | null }) {
  const [image, setImage] = useState<string | null>(null);
  useEffect(() => {
    let vivant = true;
    setImage(null);
    if (carte) void vignetteCassette(carte).then((u) => vivant && setImage(u));
    return () => {
      vivant = false;
    };
  }, [carte]);
  const chemin = affiche ?? carte?.short.poster_path;
  const poster = chemin ? resolveTmdbPosterUrl(chemin) : null;
  return (
    <span className={s.cassette}>
      {image ? <img src={image} alt={titre} /> : poster ? <img src={poster} alt={titre} data-affiche="true" /> : <span>{titre}</span>}
    </span>
  );
}

export function Portrait({ avatar, pseudo, taille = 44 }: { avatar: AvatarConfig | null | undefined; pseudo: string; taille?: number }) {
  const portrait = usePortrait(avatar ?? null);
  return (
    <span className={s.portrait} style={{ width: taille, height: taille }} aria-hidden="true">
      {portrait ? <img src={portrait} alt="" /> : pseudo.charAt(0).toUpperCase()}
    </span>
  );
}

export function PortraitFloyd({ taille = 44 }: { taille?: number }) {
  return (
    <span className={s.portrait} style={{ width: taille, height: taille }} aria-hidden="true">
      <img src="/floydbook/floyd.png" alt="" />
    </span>
  );
}

export function Cachet({ haut, bas, className = '' }: { haut: string; bas: string; className?: string }) {
  return (
    <svg className={`${s.cachet} ${className}`} width="112" height="64" viewBox="0 0 112 64" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.4" opacity=".8">
        <circle cx="32" cy="32" r="29" fill="var(--fb-papier)" fillOpacity=".85" />
        <circle cx="32" cy="32" r="22" />
        <path d="M62 20q6-5 12 0t12 0 12 0 12 0M63 32q6-5 12 0t12 0 12 0 12 0M62 44q6-5 12 0t12 0 12 0 12 0" />
      </g>
      <text x="32" y="31" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">{haut}</text>
      <text x="32" y="43" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">{bas}</text>
    </svg>
  );
}

export function TimbreGeant({ avatar, pseudo, semaine }: { avatar: AvatarConfig | null; pseudo: string; semaine: number }) {
  const portrait = usePortrait(avatar);
  return (
    <div className={s.timbre}>
      <div className={s.dentelure}>
        <div className={s.image}>
          {portrait ? <img src={portrait} alt="" /> : <span>{pseudo.charAt(0).toUpperCase()}</span>}
        </div>
        <span className={s.valeur} aria-hidden="true">1 b</span>
      </div>
      <Cachet haut="SEM." bas={String(semaine)} className={s.cachetTimbre} />
    </div>
  );
}

export function Floyd({ children }: { children: React.ReactNode }) {
  return (
    <div className={s.floyd}>
      <PortraitFloyd taille={38} />
      <div>
        <div className={s.signature}>Floyd</div>
        <div className={s.manuscrit}>{children}</div>
      </div>
    </div>
  );
}

export function Publication({ image, qui, quoi, quand, children }: { image: React.ReactNode; qui: string; quoi: string; quand: string; children: React.ReactNode }) {
  return (
    <article className={s.publication}>
      <div className={s.entete}>
        {image}
        <div>
          <div className={s.phrase}><b>{qui}</b> {quoi}</div>
          <div className={s.quand}>{quand}</div>
        </div>
      </div>
      {children}
    </article>
  );
}

export function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className={s.bloc}>
      <h2>{titre}</h2>
      <div>{children}</div>
    </section>
  );
}

export function Fait({ visuel, libelle, nom, detail }: { visuel: React.ReactNode; libelle: string; nom: string; detail: string }) {
  return (
    <div className={s.fait}>
      {visuel}
      <div>
        <div className={s.quand}>{libelle}</div>
        <div className={s.nom}>{nom}</div>
        <div className={s.detail}>{detail}</div>
      </div>
    </div>
  );
}

const PICTOS = {
  coeur: ['M12 20S4 14.5 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 5.5-8 11-8 11zM12 7.5l-2 4 4 1.5-2 4', 'var(--fb-repos)'],
  etoile: ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z', 'var(--fb-jaune)'],
  idee: ['M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.8.8-1 1.5-1 2.5H9c0-1-.2-1.7-1-2.5z', '#bfe6df'],
} as const;

export function Picto({ de }: { de: keyof typeof PICTOS }) {
  const [trace, fond] = PICTOS[de];
  return (
    <span className={s.picto} style={{ background: fond }}>
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={trace} />
      </svg>
    </span>
  );
}

export const imageTrophee = (t: FloydbookTrophee) => `/floydbook/trophees/t-${t.family}-${t.tier}.svg`;
export const nomTrophee = (t: FloydbookTrophee) => `${TROPHEES[t.family].nom}, en ${t.tier}`;

/** L'emplacement vide d'un timbre, en pointillé. */
export function TimbreAbsent() {
  return (
    <svg width="35" height="42" viewBox="0 0 35 42" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="1.500" y="1.500" width="32" height="39" rx="2" strokeDasharray="4 3.500" />
      <path d="M17.500 14.500l2 4.200 4.600.6-3.400 3.200.9 4.600-4.100-2.300-4.100 2.300.9-4.600-3.400-3.200 4.600-.6z" strokeWidth="1.600" strokeLinejoin="round" />
    </svg>
  );
}
