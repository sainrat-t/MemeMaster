import { useCallback, useState } from 'react';
import { api } from '../api/api';
import type { TradeItem } from '../api/types';
import type { CassetteProposee } from '../monde/types';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';

/** Places sur le meuble du vidéoclub. */
const PLACES = 3;
interface Rayon {
  total: number;
  exposees: CassetteProposee[];
}
const VIDE: Rayon = { total: 0, exposees: [] };

function melanger<T>(liste: T[]): T[] {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/** Les offres des autres joueurs : leur nombre, et trois cassettes au hasard, les films souhaités d'abord. */
export function useOffresRayon(membre: boolean) {
  const [rayon, setRayon] = useState<Rayon>(VIDE);
  const charger = useCallback(() => {
    if (!membre) return;
    Promise.all([api.getMarket('club'), api.getMarket('public'), api.getWishlist().catch(() => [])]).then(
      ([club, publiques, souhaits]) => {
        const cartes = [...club, ...publiques].flatMap((t: TradeItem) => (t.initiator_card ? [t.initiator_card] : []));
        const voulus = new Set(souhaits.map((f) => f.video_id));
        const auHasard = melanger(cartes);
        const choix = [...auHasard.filter((c) => voulus.has(c.video_id)), ...auHasard.filter((c) => !voulus.has(c.video_id))];
        setRayon({
          total: cartes.length,
          exposees: choix.slice(0, PLACES).map((c) => ({ titre: c.short.clean_title, url: c.short.poster_path ? resolveTmdbPosterUrl(c.short.poster_path) : null })),
        });
      },
      () => undefined, // Hors ligne : le meuble reste vide, le Rayon dira pourquoi
    );
  }, [membre]);
  return { ...(membre ? rayon : VIDE), charger };
}
