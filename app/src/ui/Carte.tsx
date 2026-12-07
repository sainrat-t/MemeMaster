import React from 'react';
import s from './ui.module.css';

export interface CarteProps {
  categorie?: string;
  action?: React.ReactNode;
  accent?: boolean;
  sombre?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function Carte({
  categorie,
  action,
  accent = false,
  sombre = false,
  className = '',
  children,
}: CarteProps) {
  const cls = [
    s.carte,
    accent ? s.carteAccent : '',
    sombre ? s.carteSombre : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={cls}>
      {(categorie || action) && (
        <div className={s.carteEntete}>
          {categorie ? <span className={s.carteCategorie}>{categorie}</span> : <span />}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function LigneCarte({
  libelle,
  valeur,
  dim = false,
  sousTexte,
}: {
  libelle: React.ReactNode;
  valeur?: React.ReactNode;
  dim?: boolean;
  sousTexte?: React.ReactNode;
}) {
  return (
    <div className={`${s.carteLigne}${dim ? ` ${s.carteLigneDim}` : ''}`}>
      <span>
        {libelle}
        {sousTexte ? <small style={{ display: 'block', opacity: 0.78, fontSize: '11.5px' }}>{sousTexte}</small> : null}
      </span>
      {valeur !== undefined ? <span className={s.carteLigneValeur}>{valeur}</span> : null}
    </div>
  );
}
