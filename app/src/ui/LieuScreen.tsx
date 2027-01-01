import React from 'react';
import { useLocation } from 'react-router-dom';
import { getAppForPath, type IleCAppId } from './apps';
import { EnTeteAppli } from './EnTeteAppli';
import s from './ui.module.css';

export interface LieuScreenProps {
  /** En-tête d'appli Île C : la croix ramène sur La Place. */
  titre?: string;
  sousTitre?: string;
  appId?: IleCAppId;
  /** Si fourni sur un sous-niveau d'appli, affiche la flèche retour à droite de la croix. */
  onRetour?: () => void;
  /** Force l'affichage ou le masquage de la flèche retour. */
  afficherRetour?: boolean;
  retourLabel?: string;
  actionEntete?: React.ReactNode;
  /** Zone haute : la scène (100 % pilotée par props, jamais de fetch interne — règle 3 B3). */
  scene?: React.ReactNode;
  /** Zone basse : le panneau (cartes, listes, boutons, répliques). */
  panneau: React.ReactNode;
  sombre?: boolean;
}

const APP_ROOT_PATHS = new Set([
  '/',
  '/programme',
  '/programme/prochaine',
  '/tapes',
  '/cinema',
  '/club',
  '/box-office',
  '/club/hall-of-fame',
  '/tape-report',
  '/shop',
  '/me',
  '/floydbook',
  '/settings',
  '/courrier',
  '/notifications',
]);

export function LieuScreen({
  titre,
  sousTitre,
  appId,
  onRetour,
  afficherRetour,
  retourLabel,
  actionEntete,
  scene,
  panneau,
  sombre = false,
}: LieuScreenProps) {
  const { pathname } = useLocation();
  const resolvedAppId = appId ?? getAppForPath(pathname)?.id;
  const showBack =
    afficherRetour !== undefined
      ? afficherRetour
      : Boolean(onRetour && !APP_ROOT_PATHS.has(pathname));

  return (
    <div className={`${s.lieuScreen}${sombre ? ` ${s.lieuScreenDark}` : ''}`}>
      {(titre || onRetour || actionEntete) && (
        <EnTeteAppli
          appId={resolvedAppId}
          titre={titre ?? ''}
          sousTitre={sousTitre}
          droite={actionEntete}
          onRetour={showBack ? onRetour : undefined}
          retourLabel={retourLabel}
        />
      )}
      {scene ? <div className={s.lieuScene}>{scene}</div> : null}
      <div className={s.lieuPanneau}>{panneau}</div>
    </div>
  );
}
