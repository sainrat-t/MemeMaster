import React from 'react';
import { ILEC_APP_BY_ID, type IleCAppId } from './apps';
import { BoutonFermer } from './BoutonFermer';
import { BoutonRetour } from './BoutonRetour';

export interface EnTeteAppliProps {
  appId?: IleCAppId;
  /** Icône personnalisée (ex. portrait rond de Boby dans une conversation). */
  avatar?: React.ReactNode;
  titre: string;
  sousTitre?: React.ReactNode;
  /** Valeur optionnelle à droite (ex. multiplicateur `ilec-pill--multi`). */
  droite?: React.ReactNode;
  /** Présent uniquement aux sous-niveaux d'une appli. */
  onRetour?: () => void;
  retourTo?: string;
  retourLabel?: string;
  /** Style compact 22 px pour une conversation du Courrier. */
  conversation?: boolean;
  /** Action personnalisée pour la croix (sinon retour à La Place). */
  onFermer?: () => void;
  className?: string;
}

export function EnTeteAppli({
  appId,
  avatar,
  titre,
  sousTitre,
  droite,
  onRetour,
  retourTo,
  retourLabel = 'Revenir en arrière',
  conversation = false,
  onFermer,
  className = '',
}: EnTeteAppliProps) {
  const appDef = appId ? ILEC_APP_BY_ID[appId] : null;
  const hasBack = Boolean(onRetour || retourTo);

  return (
    <header
      className={`ilec-apphead ilec-apphead-safe${conversation ? ' ilec-apphead--conversation' : ''}${className ? ` ${className}` : ''}`}
    >
      <div className="ilec-apphead__nav">
        <BoutonFermer float onClick={onFermer} />
        {hasBack && <BoutonRetour onClick={onRetour} to={retourTo} ariaLabel={retourLabel} />}
      </div>

      {(avatar || appDef) && (
        <span className="ilec-apphead__icon" aria-hidden="true">
          {avatar ? (
            avatar
          ) : (
            <img src={appDef!.iconSrc} alt="" draggable={false} />
          )}
        </span>
      )}

      <div className="ilec-apphead__text">
        <h1 className="ilec-apphead__title">{titre}</h1>
        {sousTitre && <div className="ilec-apphead__sub">{sousTitre}</div>}
      </div>

      {droite}
    </header>
  );
}
