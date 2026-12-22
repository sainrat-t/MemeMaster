import { useEffect, useState } from 'react';
import { api } from '../api/api';
import { clubRetenu } from '../components/club/clubActif';
import type { CineClubState } from '../api/types';

/** Le club du joueur vu de l'extérieur : son nom, ses membres, le brouillard. L'écran du club, lui, lit son tableau. */
export function useCineClub() {
  const [data, setData] = useState<CineClubState | null>(null);

  useEffect(() => {
    let actif = true;
    // Un club quitté ailleurs n'est plus lisible : on retombe sur le premier
    api
      .getCineClubState(clubRetenu())
      .catch(() => api.getCineClubState())
      .then((d) => actif && setData(d), () => undefined);
    return () => {
      actif = false;
    };
  }, []);

  return {
    data,
    hasClub: Boolean(data?.has_club && data?.club_id),
    classement: data?.standings ?? [],
    fogLifted: Boolean(data?.fog_lifted),
  };
}
