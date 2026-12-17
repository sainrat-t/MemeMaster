import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { FR } from '../i18n/fr';
import s from './ui.module.css';

export interface LieuScreenProps {
  /** En-tête de sous-écran optionnel (les racines d'onglets utilisent la barre de AppShell). */
  titre?: string;
  onRetour?: () => void;
  actionEntete?: React.ReactNode;
  /** Zone haute : la scène (100 % pilotée par props, jamais de fetch interne — règle 3 B3). */
  scene?: React.ReactNode;
  /** Zone basse : le panneau (cartes, listes, boutons, répliques). */
  panneau: React.ReactNode;
  sombre?: boolean;
}

export function LieuScreen({
  titre,
  onRetour,
  actionEntete,
  scene,
  panneau,
  sombre = false,
}: LieuScreenProps) {
  return (
    <div className={`${s.lieuScreen}${sombre ? ` ${s.lieuScreenDark}` : ''}`}>
      {(titre || onRetour || actionEntete) && (
        <header className={s.lieuEntete}>
          <div className={s.lieuEnteteGauche}>
            {onRetour && (
              <button type="button" className={s.lieuRetour} onClick={onRetour} aria-label={FR.retour}>
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
            )}
            {titre && <h1 className={s.lieuTitre}>{titre}</h1>}
          </div>
          {actionEntete}
        </header>
      )}
      {scene ? <div className={s.lieuScene}>{scene}</div> : null}
      <div className={s.lieuPanneau}>{panneau}</div>
    </div>
  );
}
