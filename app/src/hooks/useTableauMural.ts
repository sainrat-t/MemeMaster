import { useCallback, useState } from 'react';
import { api } from '../api/api';
import { clubRetenu } from '../components/club/clubActif';
import type { PostItMural } from '../monde/types';

const VIDE: PostItMural[] = [];

/** Les post-it du club, pour le tableau accroché dans la maison du Ciné-Club. */
export function useTableauMural() {
  const [postIts, setPostIts] = useState<PostItMural[]>(VIDE);
  const charger = useCallback(async () => {
    try {
      const { clubs } = await api.getMesClubs();
      const club = clubs.find((c) => c.club_id === clubRetenu()) ?? clubs[0];
      setPostIts(club ? (await api.getClubTableau(club.club_id)).notes : VIDE);
    } catch {
      /* hors ligne : le liège reste nu, l'appli dira pourquoi */
    }
  }, []);
  return { postIts, charger };
}
