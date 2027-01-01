import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/api';
import type { CabinState } from '../api/types';
import type { Machine } from '../components/cabine/machines';
import type { FinDeSeance } from '../components/cabine/MiniJeuCabine';
import { useApp } from '../context/AppContext';

export interface SeanceLancee {
  id: string;
  graine: number;
}

export interface BilanSeance {
  /** Il a tenu jusqu'au générique. */
  finie: boolean;
  /** De 1 à 7. */
  niveau: number;
  /** De 0 à 100. */
  precision: number;
  serie: number;
  bobines: number;
  solde: number;
  record: boolean;
  /** Combien de séances avec cette machine, celle-ci comprise. Pour le plaisir : ça ne change rien au jeu. */
  avecElle: number;
}

export interface Cabine {
  /** Émile a donné un casque : sans lui, pas de séance. */
  casque: boolean;
  seances: number;
  seancesParJour: number;
  /** Bobines par échange réussi, à chaque niveau. */
  paie: readonly number[];
  /** Prend le casque qu'Émile tend. */
  recevoir: () => Promise<void>;
  lancer: (machine: Machine) => Promise<SeanceLancee>;
  finir: (id: string, f: FinDeSeance) => Promise<BilanSeance>;
}

/** Les séances dans la cabine d'Émile, tenues par le serveur. `undefined` tant qu'il n'a pas répondu. */
export function useCabine(actif: boolean): Cabine | undefined {
  const { setShardsBalanceDirect } = useApp();
  const [etat, setEtat] = useState<Pick<Cabine, 'casque' | 'seances' | 'seancesParJour' | 'paie'> | null>(null);

  const lire = useCallback(async (reponse: Promise<CabinState>) => {
    const c = await reponse;
    setEtat({ casque: c.has_headphones, seances: c.sessions, seancesParJour: c.daily_sessions, paie: c.pay });
  }, []);

  useEffect(() => {
    if (!actif) {
      setEtat(null);
      return;
    }
    const charger = () => {
      if (!document.hidden) lire(api.getCabin()).catch(() => undefined);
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
            recevoir: () => lire(api.takeCabinHeadphones()),
            lancer: async (machine) => {
              const { session_id, sessions, seed } = await api.startCabinSession(machine);
              setEtat((e) => e && { ...e, seances: sessions });
              return { id: session_id, graine: seed };
            },
            finir: async (id, f) => {
              const r = await api.endCabinSession(id, {
                passed: f.reussis,
                perfect: f.notes.perfect,
                excellent: f.notes.excellent,
                good: f.notes.good,
                misses: f.notes.miss,
                best_streak: f.serie,
                finished: f.finie,
              });
              if (r.bobines > 0) setShardsBalanceDirect(r.shards_balance);
              return {
                finie: r.finished,
                niveau: r.level,
                precision: r.precision,
                serie: r.best_streak,
                bobines: r.bobines,
                solde: r.shards_balance,
                record: r.is_record,
                avecElle: r.machine_sessions,
              };
            },
          }
        : undefined,
    [etat, lire, setShardsBalanceDirect],
  );
}
