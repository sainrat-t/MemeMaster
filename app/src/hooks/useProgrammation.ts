import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/api';
import type {
  ComboRulebookOut,
  CurrentLineupsState,
  DraftLineupOut,
  InTheatersLineupOut,
  LineupRoom,
} from '../api/playtestApi';
import type { RoomDecor, RoomNumber } from '../api/types';
import { useApp } from '../context/AppContext';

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
  const { showToast } = useApp();
  const [state, setState] = useState<CurrentLineupsState | null>(null);
  const [reglesCombos, setReglesCombos] = useState<ComboRulebookOut | null>(null);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const actualiser = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const [current, combos] = await Promise.all([
        api.getCurrentLineups(),
        api.getComboRulebook(),
      ]);
      setState(current);
      setReglesCombos(combos);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de charger ta programmation.');
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void actualiser();
  }, [actualiser]);

  const sallesEnCours = useMemo(
    () => normalizeRooms(state?.in_theaters?.rooms),
    [state?.in_theaters?.rooms],
  );

  const sallesProchaines = useMemo(
    () => normalizeRooms(state?.next_draft?.rooms),
    [state?.next_draft?.rooms],
  );

  const videoIdsProgrammes = useMemo(() => {
    const set = new Set<string>();
    for (const s of sallesProchaines) {
      if (s.slot?.video_id) set.add(s.slot.video_id);
    }
    return set;
  }, [sallesProchaines]);

  const enregistrerSalles = useCallback(
    async (nextSlots: Array<{ room_number: RoomNumber; user_card_id: string | null }>) => {
      if (!state) return false;
      setEnregistrement(true);
      setErreur(null);
      try {
        const updatedDraft = await api.putDraftLineup({
          week_key: state.next_draft.week_key,
          slots: nextSlots,
        });
        setState((prev) => (prev ? { ...prev, next_draft: updatedDraft } : prev));
        showToast('Prochaine programmation enregistrée');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.';
        setErreur(msg);
        showToast(msg);
        return false;
      } finally {
        setEnregistrement(false);
      }
    },
    [state, showToast],
  );

  const assignerSalle = useCallback(
    async (salle: RoomNumber, cardId: string | null, libererSalle?: RoomNumber) => {
      const nextSlots = sallesProchaines.map((r) => ({
        room_number: r.salle,
        user_card_id:
          r.salle === salle
            ? cardId
            : libererSalle && r.salle === libererSalle
              ? null
              : r.cardId,
      }));
      return enregistrerSalles(nextSlots);
    },
    [sallesProchaines, enregistrerSalles],
  );

  const retirerSalle = useCallback(
    async (salle: RoomNumber) => assignerSalle(salle, null),
    [assignerSalle],
  );

  const programmationEnCours: InTheatersLineupOut | null = state?.in_theaters ?? null;
  const prochaineProgrammation: DraftLineupOut | null = state?.next_draft ?? null;
  const nbSallesRemplies = sallesProchaines.filter((s) => Boolean(s.slot)).length;
  const currentWeekKey = state?.current_week_key ?? null;
  const semaineVerrouillee = Boolean(state?.is_current_week_locked && state?.in_theaters);
  const comboProgress = state?.next_draft?.preview?.combo_progress ?? [];

  return {
    chargement,
    enregistrement,
    erreur,
    programmationEnCours,
    prochaineProgrammation,
    semaineVerrouillee,
    currentWeekKey,
    comboProgress,
    sallesEnCours,
    sallesProchaines,
    nbSallesRemplies,
    videoIdsProgrammes,
    reglesCombos,
    dernierReport: state?.latest_published_report ?? null,
    actualiser,
    assignerSalle,
    retirerSalle,
  };
}
