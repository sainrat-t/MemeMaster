import React, { useId } from 'react';
import { Link } from 'react-router-dom';
import { preparerRoute } from '../monde/vues';
import { sound } from '../poc/sound.js';

export interface TuilesPlaceProps {
  /** Progression de recharge du prochain pack (0 à 1). */
  ringProgress: number;
  /** Minuteur affiché sous OPEN (ex. « 2h36 » ou « PRÊT »). */
  timerLabel: string;
  /** Nombre total de packs prêts à ouvrir. */
  packsPrets: number;
  /** Libellé accessible complet pour OPEN. */
  openAriaLabel: string;
}

const OPEN_RING_PATH =
  'M48 2.75H70A23.25 23.25 0 0 1 93.25 26V70A23.25 23.25 0 0 1 70 93.25H26A23.25 23.25 0 0 1 2.75 70V26A23.25 23.25 0 0 1 26 2.75Z';

export function TuilesPlace({
  ringProgress,
  timerLabel,
  packsPrets,
  openAriaLabel,
}: TuilesPlaceProps) {
  const gradId = useId();
  const pct = Math.max(0, Math.min(100, Math.round(ringProgress * 100)));
  const isReady = packsPrets > 0;

  return (
    <div className="ilec-place-bottom">
      <Link
        to="/open"
        className={`ilec-tile ilec-open ilec-place-open${isReady ? ' ilec-open--ready' : ''}`}
        aria-label={openAriaLabel}
        onPointerDown={() => preparerRoute('/open')}
        onClick={() => sound.click(1.08)}
      >
        <svg
          className="ilec-open__ring"
          width="96"
          height="96"
          viewBox="0 0 96 96"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--ring-light)" />
              <stop offset="0.5" stopColor="var(--ring-mid)" />
              <stop offset="1" stopColor="var(--ring-dark)" />
            </linearGradient>
          </defs>
          <path className="ilec-open__track" d={OPEN_RING_PATH} />
          <path
            className="ilec-open__fill"
            d={OPEN_RING_PATH}
            pathLength={100}
            stroke={`url(#${gradId})`}
            strokeDasharray={`${pct} 100`}
            style={{ opacity: pct > 0 ? 1 : 0 }}
          />
        </svg>

        <span className="ilec-open__ticket" aria-hidden="true">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3.5 7h17v3a2 2 0 0 0 0 4v3h-17v-3a2 2 0 0 0 0-4z" />
            <path d="M14.5 7.5v1.5M14.5 11.25v1.5M14.5 15v1.5" />
          </svg>
        </span>

        <span className="ilec-open__word">OPEN</span>
        <span className="ilec-open__timer">{timerLabel}</span>

        {packsPrets > 0 && (
          <span className="ilec-badge ilec-badge--count" aria-hidden="true">
            {packsPrets > 99 ? '99+' : packsPrets}
          </span>
        )}
      </Link>

    </div>
  );
}
