import React from 'react';
import { Link } from 'react-router-dom';
import { FR } from '../i18n/fr';
import s from './ui.module.css';

export interface CompteurBobinesProps {
  solde: number;
  to?: string;
  onClick?: () => void;
}

function IconeBobine() {
  return (
    <svg className={s.compteurBobinesIcon} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="currentColor" />
      <circle cx="12" cy="6.2" r="2.4" fill="var(--bobines-bg)" />
      <circle cx="17.5" cy="10.2" r="2.4" fill="var(--bobines-bg)" />
      <circle cx="15.4" cy="16.7" r="2.4" fill="var(--bobines-bg)" />
      <circle cx="8.6" cy="16.7" r="2.4" fill="var(--bobines-bg)" />
      <circle cx="6.5" cy="10.2" r="2.4" fill="var(--bobines-bg)" />
      <circle cx="12" cy="12" r="1.5" fill="var(--bobines-bg)" />
    </svg>
  );
}

export function CompteurBobines({ solde, to, onClick }: CompteurBobinesProps) {
  const formatted = Math.max(0, Math.round(solde)).toLocaleString('fr-FR');
  const content = (
    <>
      <IconeBobine />
      <span>{formatted}</span>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className={s.compteurBobines}
        aria-label={FR.a11y.ouvrirBoutique(solde)}
        onClick={onClick}
      >
        {content}
      </Link>
    );
  }

  return (
    <span className={s.compteurBobines} aria-label={`${formatted} ${FR.bobines}`}>
      {content}
    </span>
  );
}
