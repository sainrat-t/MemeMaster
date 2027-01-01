import React from 'react';
import type { IleCAppDef } from './apps';

export interface LancementAppliProps {
  app: IleCAppDef;
  onSkip: () => void;
}

export function LancementAppli({ app, onSkip }: LancementAppliProps) {
  return (
    <button
      type="button"
      className={`ilec-launch ilec-launch-overlay ilec-app--${app.id}`}
      onClick={onSkip}
      aria-label={`Ouverture de ${app.nom}, toucher pour passer`}
    >
      <span className="ilec-launch__icon" aria-hidden="true">
        <img src={app.iconSrc} alt="" draggable={false} />
      </span>
      <span className="ilec-launch__name">{app.nom}</span>
    </button>
  );
}
