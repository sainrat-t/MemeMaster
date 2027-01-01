import React from 'react';
import { sound } from '../poc/sound.js';
import { usePhoneNav } from './phoneNav';

export interface BoutonTelephoneProps {
  onClick?: () => void;
  staticPosition?: boolean;
  /** Point rouge si une appli a une notification en attente (ex. sur La Place). */
  hasNotif?: boolean;
  className?: string;
}

export function PhoneGlyph({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5.5" y="1.8" width="13" height="20.4" rx="3.4" />
      <path d="M10.8 5h2.4" strokeWidth="1.8" />
      <path d="M9.4 9.2h.01M12 9.2h.01M14.6 9.2h.01M9.4 12h.01M12 12h.01M14.6 12h.01" strokeWidth="2" />
      <path d="M10.2 19h3.6" strokeWidth="1.6" />
    </svg>
  );
}

export function BoutonTelephone({
  onClick,
  staticPosition = false,
  hasNotif = false,
  className = '',
}: BoutonTelephoneProps) {
  const { openPhone } = usePhoneNav();

  const handleClick = () => {
    sound.click(1.04);
    if (onClick) {
      onClick();
    } else {
      openPhone();
    }
  };

  return (
    <button
      type="button"
      className={`ilec-phone-btn ilec-phone-btn-safe${staticPosition ? ' ilec-phone-btn--static' : ''}${className ? ` ${className}` : ''}`}
      onClick={handleClick}
      aria-label={hasNotif ? 'Ouvrir le téléphone, du nouveau' : 'Ouvrir le téléphone'}
    >
      <PhoneGlyph size={28} />
      {hasNotif && <span className="ilec-dot ilec-dot--right" aria-hidden="true" />}
    </button>
  );
}
