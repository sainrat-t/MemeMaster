import React, { useEffect, useState } from 'react';
import type { LocuteurId } from '../i18n/repliques';
import { getBobyPortraitUrl, type BobyExpression } from '../poc/scene/village/portraitRenderer.js';
import s from './ui.module.css';

export interface RepliqueProps {
  /** Locuteur ('boby' ou 'staff' → affiché comme Boby avec son portrait 3D en DA village). */
  qui?: LocuteurId | string;
  /** Expression de Boby : accueil, fier, calcul, surpris. */
  expression?: BobyExpression;
  texte: string;
  action?: React.ReactNode;
}

function resolveSpeakerLabel(qui: string): string {
  if (qui === 'boby' || qui === 'staff') return 'Boby';
  if (qui === 'ouvreuse') return 'Ouvreuse';
  if (qui === 'projectionniste') return 'Projectionniste';
  if (qui === 'confiseur') return 'Confiseur';
  return qui;
}

export function Replique({ qui = 'boby', expression = 'accueil', texte, action }: RepliqueProps) {
  const isBoby = qui === 'boby' || qui === 'staff';
  const label = resolveSpeakerLabel(qui);
  const [portraitUrl, setPortraitUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isBoby) {
      setPortraitUrl(null);
      return;
    }
    let active = true;
    const raf = window.requestAnimationFrame(() => {
      if (!active) return;
      setPortraitUrl(getBobyPortraitUrl(expression));
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, [isBoby, expression]);

  return (
    <aside className={s.replique} data-qui={qui} data-expression={expression} role="note">
      <span className={s.repliqueQui}>{label}</span>

      {isBoby && (
        <span className={s.repliquePortrait} aria-hidden="true">
          {portraitUrl ? (
            <img src={portraitUrl} alt="" className={s.repliquePortraitImg} />
          ) : (
            <span className={s.repliquePortraitFallback}>B</span>
          )}
        </span>
      )}

      <p className={s.repliqueTexte}>{texte}</p>

      {action ?? (
        <svg className={s.repliqueTick} viewBox="0 0 12 8" aria-hidden="true">
          <path d="M0 0L12 0L6 8Z" fill="currentColor" />
        </svg>
      )}
    </aside>
  );
}
