import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { FR } from '../i18n/fr';
import s from './ui.module.css';

export interface FeuilleProps {
  ouverte: boolean;
  titre: string;
  onFermer: () => void;
  children: React.ReactNode;
}

/**
 * Feuille qui monte du bas (native <dialog>, light-dismiss sur le backdrop, Escape, focus trap natif).
 */
export function Feuille({ ouverte, titre, onFermer, children }: FeuilleProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (ouverte && !el.open) {
      el.showModal();
    } else if (!ouverte && el.open) {
      el.close();
    }
  }, [ouverte]);

  return (
    <dialog
      ref={dialogRef}
      className={s.feuilleDialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onFermer();
        }
      }}
    >
      <div className={s.feuilleEntete}>
        <h2 id={titleId} className={s.feuilleTitre}>
          {titre}
        </h2>
        <button type="button" className={s.feuilleFermer} aria-label={FR.fermer} onClick={onFermer}>
          <X size={18} />
        </button>
      </div>
      <div className={s.feuilleCorps}>{children}</div>
    </dialog>
  );
}
