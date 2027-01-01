import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/api';
import type { PostalState } from '../api/types';
import type { FinDeTri } from '../components/poste/MiniJeuPoste';
import { useApp } from '../context/AppContext';

export interface TourneeLancee {
  id: string;
  graine: number;
}

export interface BilanTournee {
  colis: number;
  erreurs: number;
  combo: number;
  /** De 1 à 7. */
  niveau: number;
  bobines: number;
  solde: number;
  record: boolean;
  meilleur: number;
}

export interface Poste {
  /** Floyd a donné son tampon : sans lui, pas de tri. */
  tampon: boolean;
  tournees: number;
  tourneesParJour: number;
  /** Bobines par colis trié, à chaque niveau. */
  paie: readonly number[];
  /** Prend le tampon que Floyd tend. */
  recevoir: () => Promise<void>;
  lancer: () => Promise<TourneeLancee>;
  finir: (id: string, f: FinDeTri) => Promise<BilanTournee>;
}

/** Les tournées de tri chez Floyd, tenues par le serveur. `undefined` tant qu'il n'a pas répondu. */
export function usePoste(actif: boolean): Poste | undefined {
  const { setShardsBalanceDirect } = useApp();
  const [etat, setEtat] = useState<Pick<Poste, 'tampon' | 'tournees' | 'tourneesParJour' | 'paie'> | null>(null);

  const lire = useCallback(async (reponse: Promise<PostalState>) => {
    const p = await reponse;
    setEtat({ tampon: p.has_stamp, tournees: p.shifts, tourneesParJour: p.daily_shifts, paie: p.pay });
  }, []);

  useEffect(() => {
    if (!actif) {
      setEtat(null);
      return;
    }
    const charger = () => {
      if (!document.hidden) lire(api.getPostal()).catch(() => undefined);
    };
    charger();
    document.addEventListener('visibilitychange', charger);
    return () => document.removeEventListener('visibilitychange', charger);
  }, [actif, lire]);

  return useMemo(
    () =>
      etat
        ? {
            ...etat,
            recevoir: () => lire(api.takePostalStamp()),
            lancer: async () => {
              const { shift_id, shifts, seed } = await api.startPostalShift();
              setEtat((e) => e && { ...e, tournees: shifts });
              return { id: shift_id, graine: seed };
            },
            finir: async (id, f) => {
              const r = await api.endPostalShift(id, f);
              if (r.bobines > 0) setShardsBalanceDirect(r.shards_balance);
              return {
                colis: r.sorted_count,
                erreurs: r.errors_count,
                combo: r.best_combo,
                niveau: r.level,
                bobines: r.bobines,
                solde: r.shards_balance,
                record: r.is_record,
                meilleur: r.best_sorted,
              };
            },
          }
        : undefined,
    [etat, lire, setShardsBalanceDirect],
  );
}
