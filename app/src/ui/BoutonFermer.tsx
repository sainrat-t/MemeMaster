import React from 'react';
import { useNavigate } from 'react-router-dom';
import { sound } from '../poc/sound.js';

export interface BoutonFermerProps {
  /** Si fourni, remplace la navigation par défaut vers La Place (`/`). */
  onClick?: () => void;
  /** Ombre portée pour flotter au-dessus du contenu qui défile dans une appli. */
  float?: boolean;
  /** Libellé accessible (défaut : « Ranger le téléphone »). */
  ariaLabel?: string;
  className?: string;
}

export function BoutonFermer({
  onClick,
  float = false,
  ariaLabel = 'Ranger le téléphone',
  className = '',
}: BoutonFermerProps) {
  const navigate = useNavigate();

  const handleClick = () => {
    sound.click(0.95);
    if (onClick) {
      onClick();
    } else {
      navigate('/');
    }
  };

  return (
    <button
      type="button"
      className={`ilec-close${float ? ' ilec-close--float' : ''}${className ? ` ${className}` : ''}`}
      onClick={handleClick}
      aria-label={ariaLabel}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}
