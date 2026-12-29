import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/api';
import type { FinDePeche } from '../components/peche/MiniJeuPeche';
import type { Espece } from '../components/peche/poissons';
import { useApp } from '../context/AppContext';

export interface Prise {
  espece: Espece;
  cm: number | null;
  premiere: boolean;
  record: boolean;
  bobines: number;
  /** Le solde de Bobines une fois la prise payée. */
  solde: number;
}

/** Un lancer en cours, et les poissons exceptionnels présents cette fois. */
export interface Lancer {
  id: string;
  rares: string[];
}

/** Ce qu'il faut au village pour pêcher : la canne, les vers du jour, et le compte rendu de chaque lancer. */
export interface Peche {
  canne: boolean;
  vers: number;
  versParJour: number;
  recevoir: () => Promise<void>;
  /** Prend un ver. */
  lancer: () => Promise<Lancer>;
  finir: (lancer: string, f: FinDePeche) => Promise<Prise | null>;
}

/** La pêche du joueur, tenue par le serveur. `undefined` tant qu'il n'a pas répondu : pas de pêche hors ligne. */
export function usePeche(actif: boolean): Peche | undefined {
  const { setShardsBalanceDirect } = useApp();
  const [etat, setEtat] = useState<{ canne: boolean; vers: number; versParJour: number } | null>(null);
  const lire = useCallback(async (p: Promise<{ has_rod: boolean; baits: number; daily_baits: number }>) => {
    const f = await p;
    setEtat({ canne: f.has_rod, vers: f.baits, versParJour: f.daily_baits });
  }, []);

  useEffect(() => {
    if (!actif) {
      setEtat(null);
      return;
    }
    const charger = () => {
      if (!document.hidden) lire(api.getFishing()).catch(() => undefined);
    };
    charger();
    // L'app reste souvent ouverte d'un jour à l'autre : les vers du matin arrivent au retour
    document.addEventListener('visibilitychange', charger);
    return () => document.removeEventListener('visibilitychange', charger);
  }, [actif, lire]);

  return useMemo(
    () =>
      etat
        ? {
            ...etat,
            recevoir: () => lire(api.takeFishingRod()),
            lancer: async () => {
              const { cast_id, baits, rares } = await api.castFishingLine();
              setEtat((e) => e && { ...e, vers: baits });
              return { id: cast_id, rares: rares ?? [] };
            },
            finir: async (lancer, { espece, profondeur }) => {
              const r = await api.endFishingCast(lancer, { species: espece?.id ?? null, depth: profondeur });
              if (!espece) return null;
              if (r.bobines) setShardsBalanceDirect(r.shards_balance);
              return { espece, cm: r.size_cm, premiere: r.is_first, record: r.is_record, bobines: r.bobines, solde: r.shards_balance };
            },
          }
        : undefined,
    [etat, lire, setShardsBalanceDirect],
  );
}
