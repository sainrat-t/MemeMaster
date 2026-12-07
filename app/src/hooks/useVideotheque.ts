import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/api';
import { rarityRank } from '../api/cardMapper';
import type { CollectionStats, UserCard } from '../api/types';
import { resolveFilmGenres } from '../poc/cinemaMeta.js';

export type TriVideotheque = 'rarete' | 'az' | 'recents';

export interface FiltresVideotheque {
  recherche?: string;
  genre?: string;
  pays?: string;
  statut?: 'tous' | 'UPCOMING' | 'IN_THEATERS' | 'ARCHIVED';
  doublonsSeulement?: boolean;
  alignablesSeulement?: boolean;
  tri?: TriVideotheque;
}

export function resolveStatutFilm(card: UserCard): 'UPCOMING' | 'IN_THEATERS' | 'POSTPONED' | 'ARCHIVED' {
  const raw = String(card.short.film_status || '').toUpperCase();
  if (card.is_lost_media || card.short.status === 'lost_media' || raw === 'ARCHIVED') return 'ARCHIVED';
  if (raw === 'UPCOMING' || raw === 'MERCREDI_PROCHAIN') return 'UPCOMING';
  if (raw === 'POSTPONED' || raw === 'SORTIE_REPORTEE') return 'POSTPONED';
  return 'IN_THEATERS';
}

export function resolvePaysFilm(card: UserCard): string {
  const raw = card.short.origin_country;
  const first = Array.isArray(raw) ? raw[0] : raw;
  return String(first || 'FR').toUpperCase().slice(0, 2);
}

/**
 * Hook métier de la Vidéothèque (règle 6 B3).
 * Filtres et tris strictement neutres (genre, pays, statut, doublons, A-Z, rareté, récents) —
 * jamais trié par potentiel de score ni par combo (M§0.3 #1).
 */
export function useVideotheque() {
  const [cassettes, setCassettes] = useState<UserCard[]>([]);
  const [stats, setStats] = useState<CollectionStats | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  const actualiser = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const [inv, st] = await Promise.all([
        api.getInventory({ limit: 500 }),
        api.getInventoryStats().catch(() => null),
      ]);
      setCassettes(inv.filter((c) => !c.is_recycled));
      setStats(st);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de charger ta vidéothèque.');
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  const exemplairesParVideo = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cassettes) {
      map.set(c.video_id, (map.get(c.video_id) || 0) + 1);
    }
    return map;
  }, [cassettes]);

  const doublonsVideoIds = useMemo(() => {
    return new Set(
      Array.from(exemplairesParVideo.entries())
        .filter(([, count]) => count > 1)
        .map(([videoId]) => videoId),
    );
  }, [exemplairesParVideo]);

  const genresDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of cassettes) {
      for (const g of resolveFilmGenres({ genres: c.short.genres, theme: c.short.theme })) {
        map.set(g.code, g.name);
      }
    }
    return Array.from(map.entries())
      .map(([code, nom]) => ({ code, nom }))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  }, [cassettes]);

  const paysDisponibles = useMemo(() => {
    const set = new Set<string>();
    for (const c of cassettes) {
      set.add(resolvePaysFilm(c));
    }
    return Array.from(set).sort();
  }, [cassettes]);

  const filtrer = useCallback(
    (filtres: FiltresVideotheque = {}): UserCard[] => {
      const needle = (filtres.recherche || '').trim().toLowerCase();
      const tri = filtres.tri || 'rarete';

      const list = cassettes.filter((c) => {
        const st = resolveStatutFilm(c);
        if (filtres.alignablesSeulement && (st === 'ARCHIVED' || st === 'POSTPONED')) return false;
        if (filtres.statut && filtres.statut !== 'tous' && st !== filtres.statut) return false;
        if (filtres.doublonsSeulement && !doublonsVideoIds.has(c.video_id)) return false;
        if (filtres.pays && filtres.pays !== 'tous' && resolvePaysFilm(c) !== filtres.pays) return false;
        if (filtres.genre && filtres.genre !== 'tous') {
          const codes = resolveFilmGenres({ genres: c.short.genres, theme: c.short.theme }).map((g) => g.code);
          if (!codes.includes(filtres.genre)) return false;
        }
        if (needle) {
          const title = c.short.clean_title.toLowerCase();
          const dir = (c.short.director || c.short.channel_title || '').toLowerCase();
          if (!title.includes(needle) && !dir.includes(needle)) return false;
        }
        return true;
      });

      const byDate = (a: UserCard, b: UserCard) =>
        new Date(b.pulled_at).getTime() - new Date(a.pulled_at).getTime();

      return [...list].sort((a, b) => {
        if (tri === 'az') return a.short.clean_title.localeCompare(b.short.clean_title, 'fr');
        if (tri === 'recents') return byDate(a, b);
        return rarityRank(b.current_rarity) - rarityRank(a.current_rarity) || byDate(a, b);
      });
    },
    [cassettes, doublonsVideoIds],
  );

  const parStatut = useMemo(() => {
    const upcoming: UserCard[] = [];
    const inTheaters: UserCard[] = [];
    const archived: UserCard[] = [];
    for (const c of cassettes) {
      const st = resolveStatutFilm(c);
      if (st === 'UPCOMING') upcoming.push(c);
      else if (st === 'ARCHIVED') archived.push(c);
      else inTheaters.push(c);
    }
    return { upcoming, inTheaters, archived };
  }, [cassettes]);

  return {
    cassettes,
    stats,
    chargement,
    erreur,
    exemplairesParVideo,
    doublonsVideoIds,
    genresDisponibles,
    paysDisponibles,
    parStatut,
    filtrer,
    actualiser,
  };
}
