import { useCallback, useMemo, useState } from 'react';
import { api } from '../api/api';
import type { UserProfile } from '../api/types';
import { RENCONTRES, type RencontreId } from '../monde/rencontres';

export interface Rencontres {
  /** Les lieux où Boby n'a encore rien raconté. */
  reste: readonly RencontreId[];
  /** Le joueur a déjà son Ciné-Club. */
  club: boolean;
  /** Il l'a écouté jusqu'au bout. */
  faire: (id: RencontreId) => void;
}

/** Faites pendant cette session, par joueur : le profil gardé en mémoire ne les connaît pas encore. */
const faites = new Map<string, Set<string>>();

/** Les rencontres avec Boby, retenues sur le compte : elles ne se rejouent pas sur un autre appareil. */
export function useRencontres(user: UserProfile | null, club: boolean): Rencontres | undefined {
  const [n, setN] = useState(0);
  const id = user?.id;
  const connues = user?.preferences?.boby_met;
  const reste = useMemo(
    () => RENCONTRES.filter((r) => !connues?.includes(r) && !(id && faites.get(id)?.has(r))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, connues, n],
  );
  const faire = useCallback(
    (r: RencontreId) => {
      if (!id) return;
      const f = faites.get(id) ?? new Set<string>();
      faites.set(id, f.add(r));
      setN((k) => k + 1);
      // Toute la session à la fois : un envoi perdu part avec le suivant
      api.updatePreferences({ boby_met: [...f] }).catch(() => undefined);
    },
    [id],
  );
  return useMemo(() => (id ? { reste, club, faire } : undefined), [id, reste, club, faire]);
}
