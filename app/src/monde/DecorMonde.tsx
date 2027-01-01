import React, { useEffect, useState } from 'react';
import type { MomentDuJour } from '../domain/semaine';
import { obtenirVue, vuePrete, type VueId } from './vues';

export interface DecorMondeProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  vue: VueId;
  moment?: MomentDuJour;
  /** Image affichée si la 3D n'est pas disponible. */
  secours: string;
}

/** Fond d'écran 9:16 : une vue du village en 3D, au cadrage de l'écran qui l'utilise. */
export function DecorMonde({ vue, moment = 'jour', secours, alt = '', ...reste }: DecorMondeProps) {
  const [src, setSrc] = useState(() => vuePrete(vue, moment));
  useEffect(() => {
    let actif = true;
    obtenirVue(vue, moment).then(
      (url) => actif && setSrc(url),
      (e) => {
        console.error('[decor] 3D indisponible', e);
        if (actif) setSrc(secours);
      },
    );
    return () => {
      actif = false;
    };
  }, [vue, moment, secours]);
  return src ? <img {...reste} src={src} alt={alt} /> : null;
}
