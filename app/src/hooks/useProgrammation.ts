import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import type {
  DraftLineupOut,
  InTheatersLineupOut,
  LineupRoom,
} from '../api/playtestApi';
import type { RoomDecor, RoomNumber, UserCard } from '../api/types';
import { useApp } from '../context/AppContext';
import {
  fetchProgrammation,
  getProgrammationSnapshot,
  mutateDraftRoomsOptimistic,
  subscribeProgrammation,
} from '../state/playerDataStore';

export interface SalleFixe {
  salle: RoomNumber;
  cardId: string | null;
  slot: LineupRoom['slot'];
  /** Réservation règle 9 B3 : décor attaché à la salle fixe 1..5. */
  decor: RoomDecor;
}

const FIXED_ROOMS: readonly RoomNumber[] = [1, 2, 3, 4, 5];

function normalizeRooms(rooms: LineupRoom[] | undefined): SalleFixe[] {
  const map = new Map<number, LineupRoom>();
  for (const r of rooms || []) {
    map.set(r.room_number, r);
  }
  return FIXED_ROOMS.map((salle) => {
    const found = map.get(salle);
    return {
      salle,
      cardId: found?.slot?.user_card_id ?? null,
      slot: found?.slot ?? null,
      decor: null,
    };
  });
}

/**
 * Hook métier de Ma programmation (salles fixes 1..5 · règles 5 & 6 B3).
 * Sépare strictement `programmationEnCours` (verrouillée) et `prochaineProgrammation` (brouillon).
 * N'expose aucune suggestion d'alignement (M§0.3 #1).
 */
export function useProgrammation() {
  const { user, showToast } = useApp();
  const snap = useSyncExternalStore(subscribeProgrammation, getProgrammationSnapshot);

  useEffect(() => {
    void fetchProgrammation(user?.id ?? null);
  }, [user?.id]);

  const actualiser = useCallback(async () => {
    await fetchProgrammation(user?.id ?? null, { force: true });
  }, [user?.id]);

  const sallesEnCours = useMemo(
    () => normalizeRooms(snap.state?.in_theaters?.rooms),
    [snap.state?.in_theaters?.rooms],
  );

  const sallesProchaines = useMemo(
    () => normalizeRooms(snap.state?.next_draft?.rooms),
    [snap.state?.next_draft?.rooms],
  );

  const videoIdsProgrammes = useMemo(() => {
    const set = new Set<string>();
    for (const s of sallesProchaines) {
      if (s.slot?.video_id) set.add(s.slot.video_id);
    }
    return set;
  }, [sallesProchaines]);

  const assignerSalle = useCallback(
    async (
      salle: RoomNumber,
      cardId: string | null,
      libererSalle?: RoomNumber,
      cardHint?: UserCard,
    ): Promise<boolean> => {
      const ok = mutateDraftRoomsOptimistic({
        salle,
        cardId,
        libererSalle,
        cardHint,
        onToast: showToast,
      });
      return Promise.resolve(ok);
    },
    [showToast],
  );

  const retirerSalle = useCallback(
    async (salle: RoomNumber) => assignerSalle(salle, null),
    [assignerSalle],
  );

  const programmationEnCours: InTheatersLineupOut | null = snap.state?.in_theaters ?? null;
  const prochaineProgrammation: DraftLineupOut | null = snap.state?.next_draft ?? null;
  const nbSallesRemplies = sallesProchaines.filter((s) => Boolean(s.slot)).length;
  const currentWeekKey = snap.state?.current_week_key ?? null;
  const semaineVerrouillee = Boolean(snap.state?.is_current_week_locked && snap.state?.in_theaters);
  const comboProgress = snap.state?.next_draft?.preview?.combo_progress ?? [];

  return {
    chargement: snap.chargement,
    enregistrement: false,
    synchronisation: snap.synchronisation,
    erreur: snap.erreur,
    programmationEnCours,
    prochaineProgrammation,
    semaineVerrouillee,
    currentWeekKey,
    comboProgress,
    sallesEnCours,
    sallesProchaines,
    nbSallesRemplies,
    videoIdsProgrammes,
    reglesCombos: snap.reglesCombos,
    dernierReport: snap.state?.latest_published_report ?? null,
    actualiser,
    assignerSalle,
    retirerSalle,
  };
}
