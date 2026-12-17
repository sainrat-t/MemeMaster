import React from 'react';
import s from './ui.module.css';

export interface CompteurScoreProps {
  /** Affiche seulement le multi (`multi`), ou la formule complète (`formule`). */
  mode?: 'multi' | 'formule';
  jetons?: number;
  multi: number;
  score?: number;
  etiquette?: string;
  detail?: string;
  marquise?: boolean;
}

export function formatMultiFr(val: number): string {
  return `×${val.toFixed(2).replace('.', ',')}`;
}

export function formatEntierFr(val: number): string {
  return Math.round(val).toLocaleString('fr-FR');
}

export function CompteurScore({
  mode = 'multi',
  jetons = 0,
  multi,
  score,
  etiquette = 'MULTI',
  detail,
  marquise = false,
}: CompteurScoreProps) {
  if (mode === 'formule') {
    const finalScore = score ?? Math.round(jetons * multi);
    return (
      <div className={`${s.compteurScore}${marquise ? ` ${s.compteurScoreMarquise}` : ''}`}>
        <div className={s.compteurScoreBloc}>
          <span className={s.compteurScoreEtiquette}>JETONS</span>
          <span className={`${s.compteurScoreValeur} ${s.compteurScoreAccent}`}>
            {formatEntierFr(jetons)}
          </span>
        </div>
        <span className={s.compteurScoreOp} aria-hidden="true">
          ×
        </span>
        <div className={s.compteurScoreBloc}>
          <span className={s.compteurScoreEtiquette}>MULTI</span>
          <span className={s.compteurScoreValeur}>{formatMultiFr(multi)}</span>
        </div>
        <span className={s.compteurScoreOp} aria-hidden="true">
          =
        </span>
        <div className={s.compteurScoreBloc} style={{ alignItems: 'flex-end' }}>
          <span className={s.compteurScoreEtiquette}>SCORE</span>
          <span className={s.compteurScoreValeur}>{formatEntierFr(finalScore)}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`${s.compteurScore}${marquise ? ` ${s.compteurScoreMarquise}` : ''}`}>
      <div className={s.compteurScoreBloc}>
        <span className={s.compteurScoreEtiquette}>{etiquette}</span>
        {detail ? <span className={s.compteurScoreDetail}>{detail}</span> : null}
      </div>
      <span className={s.compteurScoreValeur}>{formatMultiFr(multi)}</span>
    </div>
  );
}
