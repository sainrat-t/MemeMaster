import { useCallback, useState } from 'react';
import { api } from '../api/api';
import type { Gagnant } from '../monde/types';

/**
 * L'invité d'Erickson à la télé du vidéoclub : le numéro 1 du dernier Box Office.
 * Tant que le joueur a ce Tape Report à voir, ou si on ne peut pas le savoir, la télé reste sur la neige.
 */
export function useInterview(membre: boolean) {
  const [gagnant, setGagnant] = useState<Gagnant | null>(null);
  const charger = useCallback(() => {
    Promise.all([api.getBlogPiquant(), membre ? api.getPendingTapeReport() : null]).then(
      ([blog, rapport]) => {
        const semaine = blog.weeks[blog.weeks.length - 1];
        const cache = rapport?.has_pending && (rapport.pending_week_key ?? semaine?.week_key) === semaine?.week_key;
        const w = cache ? null : semaine?.winner;
        setGagnant(w ? { id: w.user_id, avatar: (w.avatar ?? {}) as unknown as Record<string, unknown> } : null);
      },
      () => setGagnant(null),
    );
  }, [membre]);
  return { gagnant, charger };
}
