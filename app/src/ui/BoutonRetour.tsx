import React from 'react';
import { useNavigate } from 'react-router-dom';
import { sound } from '../poc/sound.js';

export interface BoutonRetourProps {
  /** Destination si `onClick` n'est pas fourni. */
  to?: string;
  onClick?: () => void;
  /** Ex. « Revenir au Courrier », « Revenir à la Vidéothèque ». */
  ariaLabel: string;
  className?: string;
}

export function BoutonRetour({ to, onClick, ariaLabel, className = '' }: BoutonRetourProps) {
  const navigate = useNavigate();

  const handleClick = () => {
    sound.click(0.98);
    if (onClick) {
      onClick();
    } else if (to) {
      navigate(to);
    } else {
      navigate(-1);
    }
  };

  return (
    <button
      type="button"
      className={`ilec-back${className ? ` ${className}` : ''}`}
      onClick={handleClick}
      aria-label={ariaLabel}
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </button>
  );
}
