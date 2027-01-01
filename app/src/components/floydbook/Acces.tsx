/**
 * Les accès à FloydBook, habillés comme lui partout dans l'appli (M§22.8).
 * Règle : un avatar dentelé (le timbre) ouvre un profil ; un avatar rond ne s'ouvre pas.
 */
import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { AvatarConfig } from '../../api/types';
import { sound } from '../../poc/sound.js';
import { usePortrait } from '../../ui/Avatar';
import s from './Acces.module.css';

const LOGO = '/ile-c/icones/floydbook.svg';
export const profil = (pseudo: string) => `/@${pseudo.replace(/^@/, '')}`;
const clic = () => sound.click(1.04);

export function LogoFloydbook({ taille }: { taille: number }) {
  return <img src={LOGO} alt="" width={taille} height={taille} className={s.logo} draggable={false} />;
}

/** Au bas de la programmation d'un joueur. */
export function PlaqueFloydbook({ pseudo }: { pseudo: string }) {
  return (
    <Link to={profil(pseudo)} className={s.plaque} onClick={clic}>
      <LogoFloydbook taille={44} />
      <span className={s.texte}>
        <span className={s.sur}>Retrouve @{pseudo.replace(/^@/, '')} sur</span>
        <span className={s.mot}>floydbook</span>
      </span>
      <ChevronRight size={22} strokeWidth={3} aria-hidden="true" />
    </Link>
  );
}

export function BoutonFloydbook({ children }: { children: React.ReactNode }) {
  return (
    <Link to="/floydbook" className={s.bouton} onClick={clic}>
      <LogoFloydbook taille={28} />
      {children}
    </Link>
  );
}

/** Dans une liste : il ouvre le profil, le reste de la ligne garde son action. */
export function TimbreProfil({ pseudo, avatar, rang }: { pseudo: string; avatar?: AvatarConfig | null; rang?: number }) {
  const portrait = usePortrait(avatar ?? null);
  const nu = pseudo.replace(/^@/, '');
  return (
    <Link to={profil(nu)} className={s.timbre} aria-label={`FloydBook de @${nu}`} onClick={clic}>
      <span className={s.dentelure}>
        <span className={s.vignette}>{portrait ? <img src={portrait} alt="" draggable={false} /> : nu.charAt(0).toUpperCase()}</span>
      </span>
      {rang !== undefined && <span className={s.rang} data-rang={rang}>{rang}</span>}
    </Link>
  );
}

export function LienFloydbook({ pseudo }: { pseudo: string }) {
  return (
    <Link to={profil(pseudo)} className={s.lien} onClick={clic}>
      <LogoFloydbook taille={24} />@{pseudo.replace(/^@/, '')}
    </Link>
  );
}

/** Une ligne de classement : le timbre ouvre le profil, le reste fait `onClick` (sans lui, il ouvre aussi le profil). */
export function LigneJoueur({ pseudo, avatar, rang, className = '', libelle, onClick, children }: {
  pseudo: string;
  avatar?: AvatarConfig | null;
  rang?: number;
  className?: string;
  libelle?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className={`ilec-row ${className}`}>
      <TimbreProfil pseudo={pseudo} avatar={avatar} rang={rang} />
      {onClick ? (
        <button type="button" className={s.reste} aria-label={libelle} onClick={onClick}>{children}</button>
      ) : (
        <Link to={profil(pseudo)} className={s.reste} onClick={clic}>{children}</Link>
      )}
    </div>
  );
}
