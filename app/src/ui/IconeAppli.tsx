import React, { useEffect, useRef, useState } from 'react';
import type { IleCAppDef } from './apps';

export interface IconeAppliProps {
  app: IleCAppDef;
  /** Point rouge simple (« du nouveau à voir ou à faire »). */
  dot?: boolean;
  /** Pastille chiffrée (ex. non lus du Courrier). */
  badge?: number;
  /** Phrase ajoutée à l'`aria-label` (ex. « à faire : 2 salles vides »). */
  statusLabel?: string;
  onSelect: (app: IleCAppDef) => void;
}

export function IconeAppli({ app, dot = false, badge, statusLabel, onSelect }: IconeAppliProps) {
  const [showTip, setShowTip] = useState(false);
  const timerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  const handlePointerDown = () => {
    longPressedRef.current = false;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      setShowTip(true);
    }, 450);
  };

  const handlePointerUp = () => {
    clearTimer();
    if (longPressedRef.current) {
      window.setTimeout(() => setShowTip(false), 1200);
    }
  };

  const handlePointerCancel = () => {
    clearTimer();
    setShowTip(false);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (longPressedRef.current) {
      e.preventDefault();
      longPressedRef.current = false;
      return;
    }
    onSelect(app);
  };

  const hasBadge = typeof badge === 'number' && badge > 0;
  const ariaLabel = statusLabel ? `${app.nom}, ${statusLabel}` : app.nom;

  return (
    <div className="ilec-app">
      <button
        type="button"
        className="ilec-app-btn"
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerCancel}
        onPointerCancel={handlePointerCancel}
        onContextMenu={(e) => e.preventDefault()}
        onClick={handleClick}
      >
        <span className="ilec-app__icon">
          <img src={app.iconSrc} alt="" draggable={false} />
          {hasBadge ? (
            <span className="ilec-badge" aria-hidden="true">
              {badge > 99 ? '99+' : badge}
            </span>
          ) : dot ? (
            <span className="ilec-dot" aria-hidden="true" />
          ) : null}
        </span>
        {showTip && (
          <span className="ilec-app-tip" role="tooltip">
            {app.nom}
          </span>
        )}
      </button>
    </div>
  );
}
