import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/api';
import type { CraftCardResult, CraftStatus } from '../api/types';
import { markVideothequeDirty } from '../state/playerDataStore';

/**
 * Hook métier de l'Atelier d'Émile (M§13.4) : les 7 raretés, films en salle ou mercredi prochain,
 * sans limite quotidienne, boîtier Standard, 0 sticker bonus, sticker décoratif promo SubBadger™.
 */
export function useCraft() {
  const [status, setStatus] = useState<CraftStatus | null>(null);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [dernierResultat, setDernierResultat] = useState<CraftCardResult | null>(null);

  const actualiser = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const data = await api.getCraftStatus();
      setStatus(data);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de charger les films fabricables.');
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  const fabriquer = useCallback(async (filmId: string) => {
    setEnCours(true);
    setErreur(null);
    try {
      const res = await api.craftCard({ film_id: filmId });
      markVideothequeDirty();
      setDernierResultat(res);
      await actualiser();
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Fabrication impossible.';
      setErreur(msg);
      throw err;
    } finally {
      setEnCours(false);
    }
  }, [actualiser]);

  return {
    status,
    films: status?.films ?? [],
    canCraftToday: Boolean(status?.can_craft_today),
    chargement,
    enCours,
    erreur,
    dernierResultat,
    actualiser,
    fabriquer,
  };
}
