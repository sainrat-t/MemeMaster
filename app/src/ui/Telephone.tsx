import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { sound } from '../poc/sound.js';
import type { IleCAppDef, IleCAppId } from './apps';
import { ILEC_APPS } from './apps';
import { BoutonFermer } from './BoutonFermer';
import { formatEntierFr } from './CompteurScore';
import { IconeAppli } from './IconeAppli';

export interface AppNotifState {
  dot?: boolean;
  badge?: number;
  statusLabel?: string;
}

export interface TelephoneProps {
  open: boolean;
  soldeBobines: number;
  notifs?: Partial<Record<IleCAppId, AppNotifState>>;
  onClose: () => void;
  onSelectApp: (app: IleCAppDef) => void;
}

const heure = (d: Date) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const date = (d: Date) => {
  const t = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Fond d'écran : le village en silhouette, ton sur ton. Aucune couleur d'icône d'appli, pour qu'elles se détachent toutes. */
function FondEcran() {
  return (
    <svg className="ilec-phone__fond" viewBox="0 0 320 570" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
      <linearGradient id="ilecCiel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="var(--lagoon-deep)"/>
      <stop offset=".72" stopColor="var(--lagoon)"/>
      </linearGradient>
      </defs>
      <rect width="320" height="570" fill="url(#ilecCiel)"/>
      <g fill="var(--on-dark)" opacity=".07">
      <path d="M28 172a14 14 0 0 1 15-14 20 20 0 0 1 37-1 13 13 0 0 1 15 15z"/>
      <path d="M196 262a11 11 0 0 1 12-11 16 16 0 0 1 30-1 10 10 0 0 1 12 12z"/>
      </g>
      <path d="M0 392Q70 330 160 372T320 350V570H0z" fill="color-mix(in srgb, var(--lagoon-deep) 45%, var(--lagoon))"/>
      <g fill="var(--lagoon-deep)">
      <path d="M112 434v-46h-6l49-36 49 36h-6v46z"/>
      <path d="M34 440l22-62 22 62zM60 440l17-48 17 48z"/>
      <path d="M222 436l20-56 20 56zM250 440l24-68 24 68z"/>
      </g>
      <g fill="var(--ring-light)" opacity=".8">
      <rect x="128" y="400" width="14" height="14" rx="3"/>
      <rect x="168" y="400" width="14" height="14" rx="3"/>
      </g>
      <path d="M0 446Q90 404 190 432T320 420V570H0z" fill="color-mix(in srgb, var(--lagoon-deep) 82%, var(--ink))"/>
      </svg>
  );
}

function Signaux() {
  return (
    <svg width="42" height="14" viewBox="0 0 42 14" fill="currentColor" aria-hidden="true">
      <rect x="0" y="8" width="3" height="5" rx="1"/>
      <rect x="4.5" y="5" width="3" height="8" rx="1"/>
      <rect x="9" y="2" width="3" height="11" rx="1"/>
      <rect x="17.75" y="2.75" width="20" height="9.5" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5"/>
      <rect x="20" y="5" width="13" height="5" rx="1.2"/>
      <rect x="39.5" y="5.5" width="2" height="4" rx="1"/>
      </svg>
  );
}

export function Telephone({
  open,
  soldeBobines,
  notifs = {},
  onClose,
  onSelectApp,
}: TelephoneProps) {
  const [now, setNow] = useState(() => new Date());
  const [dragY, setDragY] = useState(0);
  const startYRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const delta = (e.touches[0]?.clientY ?? 0) - startYRef.current;
    setDragY(delta > 0 ? delta : 0);
  };

  const handleTouchEnd = () => {
    if (dragY > 80) {
      sound.click(0.92);
      setDragY(0);
      startYRef.current = null;
      onClose();
      return;
    }
    setDragY(0);
    startYRef.current = null;
  };

  const icone = (app: IleCAppDef) => (
    <IconeAppli
      key={app.id}
      app={app}
      dot={notifs[app.id]?.dot}
      badge={notifs[app.id]?.badge}
      statusLabel={notifs[app.id]?.statusLabel}
      onSelect={onSelectApp}
    />
  );

  return (
    <div
      className="ilec-phone-layer"
      role="dialog"
      aria-modal="true"
      aria-label="Téléphone"
    >
      <button
        type="button"
        className="ilec-scrim ilec-scrim-btn"
        aria-label="Fermer le téléphone"
        onClick={() => {
          sound.click(0.92);
          onClose();
        }}
      />
      <div
        className="ilec-phone ilec-phone-sheet"
        style={dragY > 0 ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        <BoutonFermer onClick={onClose} float className="ilec-phone__fermer" />
        <div className="ilec-phone__screen">
          <FondEcran />
          <div className="ilec-phone__statut" aria-hidden="true">
            <span />
            <span className="ilec-phone__ilot" />
            <span className="ilec-phone__signaux">
              <Signaux />
            </span>
          </div>

          <div className="ilec-phone__widgets">
            <div className="ilec-phone__widget">
              <span className="ilec-phone__time">{heure(now)}</span>
              <span className="ilec-phone__date">{date(now)}</span>
            </div>
            <Link
              to="/shop"
              className="ilec-phone__widget"
              aria-label={`${formatEntierFr(soldeBobines)} Bobines, aller à la Boutique`}
              onClick={() => {
                sound.click(1.05);
                onClose();
              }}
            >
              <span className="ilec-reels">
                <img src="/ile-c/bobine.svg" alt="" width={24} height={24} draggable={false} />
                <span>{formatEntierFr(soldeBobines)}</span>
              </span>
              <span className="ilec-phone__date">Bobines</span>
            </Link>
          </div>

          <div className="ilec-phone__page">
            <div className="ilec-phone__grid">{ILEC_APPS.slice(0, 6).map(icone)}</div>
          </div>
          <div className="ilec-phone__dock ilec-phone__grid">{ILEC_APPS.slice(6).map(icone)}</div>
          <span className="ilec-phone__barre" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
