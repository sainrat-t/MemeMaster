import React from 'react';
import { Link } from 'react-router-dom';
import { FR } from '../i18n/fr';

function formaterMontant(valeur: number | string, signe?: '+'): string {
  if (typeof valeur === 'string') return valeur;
  const arrondi = Math.max(0, Math.round(valeur)).toLocaleString('fr-FR');
  return signe ? `${signe}${arrondi}` : arrondi;
}

export interface CompteurBobinesProps {
  solde: number;
  to?: string;
  onClick?: () => void;
  /** `hud` sur La Place (32 px), `header` dans les en-têtes d'applis (26 px). */
  variante?: 'header' | 'hud';
  className?: string;
}

export function CompteurBobines({
  solde,
  to,
  onClick,
  variante = 'header',
  className = '',
}: CompteurBobinesProps) {
  const formatted = formaterMontant(solde);
  const iconSize = variante === 'hud' ? 32 : 26;
  const cls = [
    'ilec-reels',
    variante === 'hud' ? 'ilec-reels--hud' : 'ilec-reels--header',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <img
        src="/ile-c/bobine.svg"
        alt=""
        aria-hidden="true"
        width={iconSize}
        height={iconSize}
        draggable={false}
      />
      <span>{formatted}</span>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className={cls}
        aria-label={FR.a11y.ouvrirBoutique(Math.max(0, Math.round(solde)))}
        onClick={onClick}
      >
        {content}
      </Link>
    );
  }

  return (
    <span className={cls} aria-label={`${formatted} ${FR.bobines}`}>
      {content}
    </span>
  );
}

export interface BoutonBobinesProps {
  libelle: React.ReactNode;
  icone?: React.ReactNode;
  montant: number | string;
  signe?: '+';
  ariaLabel: string;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  plein?: boolean;
  dataTutoTarget?: string;
}

/** CTA principal Île C (Option A) : bouton or avec timbre sombre `--ink` pour le montant en Bobines. */
export function BoutonBobines({
  libelle,
  icone,
  montant,
  signe,
  ariaLabel,
  disabled,
  onClick,
  className = '',
  plein = true,
  dataTutoTarget,
}: BoutonBobinesProps) {
  const texteMontant = formaterMontant(montant, signe);
  const cls = ['ilec-btn', plein ? 'ilec-btn--block' : '', 'ilec-btn--price', className]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={cls}
      disabled={disabled}
      aria-label={ariaLabel}
      data-tuto-target={dataTutoTarget}
      onClick={onClick}
    >
      <span className="ilec-btn__label">
        {icone}
        <span>{libelle}</span>
      </span>
      <span className="ilec-btn__price" aria-hidden="true">
        <img src="/ile-c/bobine.svg" alt="" width={22} height={22} draggable={false} />
        <span>{texteMontant}</span>
      </span>
    </button>
  );
}

export interface PuceActionBobinesProps {
  libelle: React.ReactNode;
  icone?: React.ReactNode;
  montant: number | string;
  signe?: '+';
  ariaLabel: string;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  dataTutoTarget?: string;
}

/** CTA secondaire compact (44 px) : capsule `ilec-chip` avec séparateur vertical et montant en Bobines. */
export function PuceActionBobines({
  libelle,
  icone,
  montant,
  signe,
  ariaLabel,
  disabled,
  onClick,
  className = '',
  dataTutoTarget,
}: PuceActionBobinesProps) {
  const texteMontant = formaterMontant(montant, signe);
  const cls = ['ilec-chip', 'ilec-chip--price', className].filter(Boolean).join(' ');

  return (
    <button
      type="button"
      className={cls}
      disabled={disabled}
      aria-label={ariaLabel}
      data-tuto-target={dataTutoTarget}
      onClick={onClick}
    >
      {icone}
      <span>{libelle}</span>
      <span className="ilec-chip__price" aria-hidden="true">
        <img src="/ile-c/bobine.svg" alt="" width={18} height={18} draggable={false} />
        <span>{texteMontant}</span>
      </span>
    </button>
  );
}

export interface PastilleBobinesProps {
  montant: number | string;
  signe?: '+';
  danger?: boolean;
  ariaLabel?: string;
  className?: string;
}

/** Pastille d'information non cliquable (récompense, prix sur carte, bonus d'échange). */
export function PastilleBobines({
  montant,
  signe,
  danger = false,
  ariaLabel,
  className = '',
}: PastilleBobinesProps) {
  const texteMontant = formaterMontant(montant, signe);
  const cls = [
    'ilec-pill',
    'ilec-pill--reels',
    danger ? 'ilec-pill--reels-danger' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={cls} aria-label={ariaLabel ?? `${texteMontant} ${FR.bobines}`}>
      <img src="/ile-c/bobine.svg" alt="" aria-hidden="true" width={18} height={18} draggable={false} />
      <span>{texteMontant}</span>
    </span>
  );
}
