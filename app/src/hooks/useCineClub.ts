import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/api';
import type {
  CineClubInvitePreview,
  CineClubMemberLineup,
  CineClubState,
  HallNoteItem,
} from '../api/types';

/**
 * Hook métier du tableau Ciné-Club, Box-Office Hebdo et Hall of Fame hebdo (règle 6 B3).
 * Gère le chargement, le changement de club, la création/adhésion par lien et la
 * consultation de la programmation d'un membre après mardi 17h01.
 */
export function useCineClub(initialInviteCode?: string | null) {
  const [data, setData] = useState<CineClubState | null>(null);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const [actionEnCours, setActionEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const [invitePreview, setInvitePreview] = useState<CineClubInvitePreview | null>(null);
  const [inviteChargement, setInviteChargement] = useState(false);
  const [inviteErreur, setInviteErreur] = useState<string | null>(null);

  const [membreLineup, setMembreLineup] = useState<CineClubMemberLineup | null>(null);
  const [membreChargement, setMembreChargement] = useState(false);
  const [membreErreur, setMembreErreur] = useState<string | null>(null);

  const actualiser = useCallback(
    async (clubIdOverride?: string | null) => {
      setChargement(true);
      setErreur(null);
      try {
        const cid = clubIdOverride !== undefined ? clubIdOverride : selectedClubId;
        const state = await api.getCineClubState(cid);
        setData(state);
        if (state.club_id) {
          setSelectedClubId(state.club_id);
        }
      } catch (err) {
        setErreur(err instanceof Error ? err.message : 'Impossible de charger ton Ciné-Club.');
      } finally {
        setChargement(false);
      }
    },
    [selectedClubId],
  );

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  const chargerInvitation = useCallback(async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setInviteChargement(true);
    setInviteErreur(null);
    try {
      const preview = await api.previewCineClubInvite(clean);
      setInvitePreview(preview);
    } catch (err) {
      setInvitePreview(null);
      setInviteErreur(
        err instanceof Error ? err.message : "Code d'invitation Ciné-Club introuvable.",
      );
    } finally {
      setInviteChargement(false);
    }
  }, []);

  useEffect(() => {
    if (initialInviteCode) {
      void chargerInvitation(initialInviteCode);
    }
  }, [initialInviteCode, chargerInvitation]);

  const selectionnerClub = useCallback(
    async (clubId: string) => {
      setSelectedClubId(clubId);
      await actualiser(clubId);
    },
    [actualiser],
  );

  const creerClub = useCallback(async (nom: string) => {
    setActionEnCours(true);
    setErreur(null);
    try {
      const next = await api.createCineClub(nom.trim());
      setData(next);
      if (next.club_id) setSelectedClubId(next.club_id);
      return next;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible de créer ce Ciné-Club.';
      setErreur(msg);
      throw err;
    } finally {
      setActionEnCours(false);
    }
  }, []);

  const rejoindreClub = useCallback(async (code: string) => {
    setActionEnCours(true);
    setErreur(null);
    try {
      const next = await api.joinCineClub(code.trim().toUpperCase());
      setData(next);
      if (next.club_id) setSelectedClubId(next.club_id);
      setInvitePreview(null);
      return next;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Impossible de rejoindre ce Ciné-Club.';
      setErreur(msg);
      throw err;
    } finally {
      setActionEnCours(false);
    }
  }, []);

  const consulterProgrammationMembre = useCallback(
    async (memberUserId: string) => {
      if (!data?.club_id) return;
      setMembreChargement(true);
      setMembreErreur(null);
      setMembreLineup(null);
      try {
        const res = await api.getCineClubMemberLineup(
          data.club_id,
          memberUserId,
          data.current_week_key,
        );
        setMembreLineup(res);
      } catch (err) {
        setMembreErreur(
          err instanceof Error
            ? err.message
            : 'Programmation masquée jusqu’à mardi 17h01.',
        );
      } finally {
        setMembreChargement(false);
      }
    },
    [data?.club_id, data?.current_week_key],
  );

  const fermerProgrammationMembre = useCallback(() => {
    setMembreLineup(null);
    setMembreErreur(null);
  }, []);

  const posterMotDansHall = useCallback(
    async (targetUserId: string, emoji: string, message: string): Promise<HallNoteItem> => {
      if (!data?.club_id) {
        throw new Error('Aucun Ciné-Club actif.');
      }
      const note = await api.postClubHallNote(data.club_id, {
        target_user_id: targetUserId,
        emoji,
        message,
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              hall_notes: [note, ...(prev.hall_notes ?? [])].slice(0, 15),
            }
          : prev,
      );
      return note;
    },
    [data?.club_id],
  );

  return {
    data,
    duel: data?.duel ?? null,
    hasClub: Boolean(data?.has_club && data?.club_id),
    clubs: data?.clubs ?? [],
    classement: data?.standings ?? [],
    duelClassement: data?.duel_standings ?? [],
    hallNotes: data?.hall_notes ?? [],
    boxOffice: data?.box_office ?? null,
    hallOfFame: data?.hall_of_fame_weekly ?? [],
    fogLifted: Boolean(data?.fog_lifted),
    chargement,
    actionEnCours,
    erreur,
    invitePreview,
    inviteChargement,
    inviteErreur,
    membreLineup,
    membreChargement,
    membreErreur,
    actualiser,
    selectionnerClub,
    creerClub,
    chargerInvitation,
    rejoindreClub,
    consulterProgrammationMembre,
    fermerProgrammationMembre,
    posterMotDansHall,
  };
}
