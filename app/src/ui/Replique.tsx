import React from 'react';
import type { LocuteurId } from '../i18n/repliques';
import type { BobyExpression } from '../poc/scene/village/portraitRenderer.js';
import { BulleBoby, type BulleBobyProps } from './BulleBoby';

export interface RepliqueProps {
  /** Locuteur (« staff » est affiché comme Boby). */
  qui?: LocuteurId | string;
  /** Expression de Boby : accueil, fier, calcul, surpris. */
  expression?: BobyExpression;
  texte: string;
  /** Pointe vers Boby quand il est à l'écran, juste au-dessus ou au-dessous. */
  pointe?: BulleBobyProps['pointe'];
  action?: React.ReactNode;
}

const NOMS: Record<string, string> = {
  boby: 'Boby',
  staff: 'Boby',
  ouvreuse: 'Ouvreuse',
  projectionniste: 'Projectionniste',
  confiseur: 'Confiseur',
};

/** Une réplique posée dans une page : la bulle de dialogue commune, sur toute la largeur. */
export function Replique({ qui = 'boby', expression = 'accueil', texte, pointe, action }: RepliqueProps) {
  return (
    <BulleBoby nom={NOMS[qui] ?? qui} expression={expression} texte={texte} pointe={pointe}>
      {action}
    </BulleBoby>
  );
}
