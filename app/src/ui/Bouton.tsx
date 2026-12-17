import React from 'react';
import { Link } from 'react-router-dom';
import s from './ui.module.css';

export type BoutonVariante = 'principal' | 'secondaire' | 'fantome' | 'danger';

export interface BoutonProps {
  variante?: BoutonVariante;
  plein?: boolean;
  compact?: boolean;
  to?: string;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
  className?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

const VARIANTE_CLASS: Record<BoutonVariante, string> = {
  principal: s.boutonPrincipal,
  secondaire: s.boutonSecondaire,
  fantome: s.boutonFantome,
  danger: s.boutonDanger,
};

export function Bouton({
  variante = 'principal',
  plein = false,
  compact = false,
  to,
  type = 'button',
  disabled = false,
  onClick,
  className = '',
  ariaLabel,
  children,
}: BoutonProps) {
  const cls = [
    s.bouton,
    VARIANTE_CLASS[variante],
    plein ? s.boutonPlein : '',
    compact ? s.boutonCompact : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (to && !disabled) {
    return (
      <Link to={to} className={cls} aria-label={ariaLabel} onClick={onClick as React.MouseEventHandler<HTMLAnchorElement>}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={cls}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={onClick as React.MouseEventHandler<HTMLButtonElement>}
    >
      {children}
    </button>
  );
}
