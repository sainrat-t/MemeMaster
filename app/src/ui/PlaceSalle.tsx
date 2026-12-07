import React from 'react';
import { Lock, X } from 'lucide-react';
import { FR } from '../i18n/fr';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import s from './ui.module.css';

export type NumeroSalle = 1 | 2 | 3 | 4 | 5;

export interface PlaceSalleFilm {
  title: string;
  posterPath?: string | null;
  rarity?: string;
  caseDisplayName?: string | null;
  caseTier?: number;
  stickerCount?: number;
}

export interface PlaceSalleProps {
  salle: NumeroSalle;
  film: PlaceSalleFilm | null;
  etat: 'brouillon' | 'verrouillee' | 'vide';
  /** Réservation règle 9 B3 : décor de la salle (null en v0). */
  decor?: Record<string, unknown> | null;
  onClick?: () => void;
  onRetirer?: () => void;
  compact?: boolean;
}

export function PlaceSalle({
  salle,
  film,
  etat,
  decor = null,
  onClick,
  onRetirer,
  compact = false,
}: PlaceSalleProps) {
  const posterUrl = film?.posterPath ? resolveTmdbPosterUrl(film.posterPath) : null;
  const estVide = !film || etat === 'vide';
  const estVerrouillee = etat === 'verrouillee';

  const btnCls = [
    s.placeSalleBouton,
    estVide ? s.placeSalleBoutonVide : '',
    estVerrouillee ? s.placeSalleBoutonVerrou : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={s.placeSalle} data-salle={salle} data-has-decor={decor ? 'true' : 'false'}>
      <button
        type="button"
        className={btnCls}
        disabled={estVerrouillee && !onClick}
        aria-label={
          film
            ? `${FR.salle(salle)} : ${film.title}${estVerrouillee ? ' (verrouillée)' : ''}`
            : FR.a11y.choisirFilmSalle(salle)
        }
        onClick={onClick}
      >
        {film ? (
          posterUrl ? (
            <img src={posterUrl} alt={film.title} className={s.placeSallePoster} loading="lazy" />
          ) : (
            <span className={s.placeSalleFallback}>{film.title}</span>
          )
        ) : (
          <span className={s.placeSallePlus} aria-hidden="true">
            +
          </span>
        )}

        <span className={s.placeSalleNumero} aria-hidden="true">
          {salle}
        </span>

        {estVerrouillee && (
          <span className={s.placeSalleCadenas} aria-hidden="true">
            <Lock size={12} />
          </span>
        )}

        {!compact && film && (film.caseTier ?? 0) > 0 && film.caseDisplayName && (
          <span className={s.placeSalleBadgeBoitier}>{film.caseDisplayName}</span>
        )}
      </button>

      {!estVerrouillee && film && onRetirer && (
        <button
          type="button"
          className={s.placeSalleRetirer}
          aria-label={FR.a11y.retirerFilmSalle(salle)}
          onClick={(e) => {
            e.stopPropagation();
            onRetirer();
          }}
        >
          <X size={12} />
        </button>
      )}

      {!compact && (
        <span className={`${s.placeSalleLegende}${estVide ? ` ${s.placeSalleLegendeVide}` : ''}`}>
          {film ? film.title : FR.salle(salle)}
        </span>
      )}
    </div>
  );
}
