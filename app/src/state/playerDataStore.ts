import { api } from '../api/api';
import { ApiError } from '../api/client';
import type {
  ComboRulebookOut,
  CurrentLineupsState,
  DraftLineupOut,
  LineupRoom,
  LineupSlotSnapshot,
} from '../api/playtestApi';
import type { CollectionStats, RoomNumber, UserCard } from '../api/types';
import { STICKER_CATALOG } from '../poc/catalog.js';
import { CASE_TIERS, getCaseTier } from '../poc/cinemaMeta.js';

const FIXED_ROOMS: readonly RoomNumber[] = [1, 2, 3, 4, 5];
const VID_STALE_MS = 10_000;
const PROG_STALE_MS = 15_000;

export interface VideothequeSnapshot {
  cassettes: UserCard[];
  stats: CollectionStats | null;
  chargement: boolean;
  erreur: string | null;
  initialized: boolean;
  lastFetchedAt: number;
  dirty: boolean;
}

export interface ProgrammationSnapshot {
  state: CurrentLineupsState | null;
  reglesCombos: ComboRulebookOut | null;
  chargement: boolean;
  synchronisation: boolean;
  erreur: string | null;
  initialized: boolean;
  lastFetchedAt: number;
}

interface QueuedDraftSave {
  weekKey: string;
  slots: Array<{ room_number: RoomNumber; user_card_id: string | null }>;
  revision: number;
  onToast?: (msg: string) => void;
}

function createInitialVidSnapshot(): VideothequeSnapshot {
  return {
    cassettes: [],
    stats: null,
    chargement: true,
    erreur: null,
    initialized: false,
    lastFetchedAt: 0,
    dirty: false,
  };
}

function createInitialProgSnapshot(): ProgrammationSnapshot {
  return {
    state: null,
    reglesCombos: null,
    chargement: true,
    synchronisation: false,
    erreur: null,
    initialized: false,
    lastFetchedAt: 0,
  };
}

let storeGeneration = 0;
let ownerUserId: string | null = null;

let vidSnapshot: VideothequeSnapshot = createInitialVidSnapshot();
let progSnapshot: ProgrammationSnapshot = createInitialProgSnapshot();

const vidListeners = new Set<() => void>();
const progListeners = new Set<() => void>();

let inFlightVidPromise: Promise<void> | null = null;
let inFlightProgPromise: Promise<void> | null = null;

let queuedSave: QueuedDraftSave | null = null;
let confirmedDraft: DraftLineupOut | null = null;
let mutationRevision = 0;
let isFlushing = false;
const pendingRecycledIds = new Set<string>();

function notifyVid() {
  for (const listener of vidListeners) {
    listener();
  }
}

function notifyProg() {
  for (const listener of progListeners) {
    listener();
  }
}

export function resetPlayerDataStores(): void {
  storeGeneration += 1;
  ownerUserId = null;
  queuedSave = null;
  confirmedDraft = null;
  inFlightVidPromise = null;
  inFlightProgPromise = null;
  mutationRevision = 0;
  isFlushing = false;
  pendingRecycledIds.clear();

  vidSnapshot = createInitialVidSnapshot();
  progSnapshot = createInitialProgSnapshot();
  notifyVid();
  notifyProg();
}

function ensureOwner(userId: string | null): boolean {
  if (userId === null) {
    if (ownerUserId !== null) {
      resetPlayerDataStores();
    }
    return false;
  }
  if (ownerUserId !== null && ownerUserId !== userId) {
    resetPlayerDataStores();
  }
  ownerUserId = userId;
  return true;
}

/* ==========================================================================
   Vidéothèque Store (SWR + targeted cache mutators)
   ========================================================================== */

export function subscribeVideotheque(listener: () => void): () => void {
  vidListeners.add(listener);
  return () => {
    vidListeners.delete(listener);
  };
}

export function getVideothequeSnapshot(): VideothequeSnapshot {
  return vidSnapshot;
}

export function getVideothequeCardById(cardId: string): UserCard | null {
  return vidSnapshot.cassettes.find((c) => c.id === cardId) ?? null;
}

export async function fetchVideotheque(
  userId: string | null,
  opts?: { force?: boolean },
): Promise<void> {
  if (!ensureOwner(userId)) return;

  const force = Boolean(opts?.force);
  if (
    !force &&
    vidSnapshot.initialized &&
    !vidSnapshot.dirty &&
    Date.now() - vidSnapshot.lastFetchedAt < VID_STALE_MS
  ) {
    return;
  }

  if (inFlightVidPromise && !force) {
    return inFlightVidPromise;
  }

  if (!vidSnapshot.initialized || vidSnapshot.erreur !== null) {
    vidSnapshot = {
      ...vidSnapshot,
      chargement: !vidSnapshot.initialized,
      erreur: null,
    };
    notifyVid();
  }

  const gen = storeGeneration;
  let promise!: Promise<void>;
  promise = (async () => {
    try {
      const [inv, st] = await Promise.all([
        api.getAllInventory(),
        api.getInventoryStats().catch(() => null),
      ]);
      if (gen !== storeGeneration) return;

      vidSnapshot = {
        cassettes: inv.filter((c) => !c.is_recycled && !pendingRecycledIds.has(c.id)),
        stats: st,
        chargement: false,
        erreur: null,
        initialized: true,
        lastFetchedAt: Date.now(),
        dirty: false,
      };
      notifyVid();
    } catch (err) {
      if (gen !== storeGeneration) return;
      vidSnapshot = {
        ...vidSnapshot,
        chargement: false,
        erreur: err instanceof Error ? err.message : 'Impossible de charger ta vidéothèque.',
      };
      notifyVid();
    } finally {
      if (inFlightVidPromise === promise) {
        inFlightVidPromise = null;
      }
    }
  })();

  inFlightVidPromise = promise;
  return promise;
}

export function markVideothequeDirty(): void {
  if (!vidSnapshot.initialized) return;
  if (!vidSnapshot.dirty) {
    vidSnapshot = { ...vidSnapshot, dirty: true };
  }
}

export function removeCardFromVideothequeCache(cardId: string): void {
  removeCardsFromVideothequeCache([cardId]);
}

export function removeCardsFromVideothequeCache(cardIds: string[]): void {
  if (!vidSnapshot.initialized || cardIds.length === 0) return;
  const idSet = new Set(cardIds);
  const nextCassettes = vidSnapshot.cassettes.filter((c) => !idSet.has(c.id));
  if (nextCassettes.length === vidSnapshot.cassettes.length && vidSnapshot.dirty) return;
  vidSnapshot = {
    ...vidSnapshot,
    cassettes: nextCassettes,
    dirty: true,
  };
  notifyVid();
}

/**
 * Optimistically removes cards from the Vidéothèque cache in 0ms and shields them from
 * concurrent SWR fetches until confirmed or rolled back.
 */
export function optimisticRecycleCards(cardsOrIds: Array<UserCard | string>): () => void {
  const ids = cardsOrIds.map((item) => (typeof item === 'string' ? item : item.id));
  if (ids.length === 0) return () => {};

  const gen = storeGeneration;
  const idSet = new Set(ids);
  for (const id of ids) pendingRecycledIds.add(id);

  // Preserve exact removed objects (and their original indices) for lossless rollback
  const removedEntries: Array<{ index: number; card: UserCard }> = [];
  if (vidSnapshot.initialized) {
    const nextCassettes: UserCard[] = [];
    vidSnapshot.cassettes.forEach((c, idx) => {
      if (idSet.has(c.id)) {
        removedEntries.push({ index: idx, card: c });
      } else {
        nextCassettes.push(c);
      }
    });
    const nextStats =
      vidSnapshot.stats && removedEntries.length > 0
        ? {
            ...vidSnapshot.stats,
            total_cards: Math.max(0, vidSnapshot.stats.total_cards - removedEntries.length),
          }
        : vidSnapshot.stats;
    vidSnapshot = {
      ...vidSnapshot,
      cassettes: nextCassettes,
      stats: nextStats,
      dirty: true,
    };
    notifyVid();
  }

  let settled = false;
  return () => {
    if (settled) return;
    settled = true;
    for (const id of ids) pendingRecycledIds.delete(id);
    if (gen !== storeGeneration || !vidSnapshot.initialized) return;

    const existingIds = new Set(vidSnapshot.cassettes.map((c) => c.id));
    const toRestore = removedEntries.filter((e) => !existingIds.has(e.card.id));
    if (toRestore.length === 0) {
      markVideothequeDirty();
      return;
    }

    const restored = [...vidSnapshot.cassettes];
    for (const { index, card } of toRestore) {
      const targetIdx = Math.max(0, Math.min(index, restored.length));
      restored.splice(targetIdx, 0, card);
    }
    const nextStats = vidSnapshot.stats
      ? {
          ...vidSnapshot.stats,
          total_cards: vidSnapshot.stats.total_cards + toRestore.length,
        }
      : vidSnapshot.stats;
    vidSnapshot = {
      ...vidSnapshot,
      cassettes: restored,
      stats: nextStats,
      dirty: true,
    };
    notifyVid();
  };
}

export function confirmOptimisticRecycleCards(cardIds: string[]): void {
  for (const id of cardIds) pendingRecycledIds.delete(id);
  markVideothequeDirty();
}

export function prependCardsToVideothequeCache(cards: UserCard[]): void {
  if (!vidSnapshot.initialized || cards.length === 0) {
    markVideothequeDirty();
    return;
  }
  const existingIds = new Set(vidSnapshot.cassettes.map((c) => c.id));
  const additions = cards.filter((c) => !c.is_recycled && !existingIds.has(c.id));
  if (additions.length === 0) {
    markVideothequeDirty();
    return;
  }
  vidSnapshot = {
    ...vidSnapshot,
    cassettes: [...additions, ...vidSnapshot.cassettes],
    dirty: true,
  };
  notifyVid();
}

/* ==========================================================================
   Programmation Store (Optimistic Slot Builder + Coalesced Queue + Rollback)
   ========================================================================== */

export function subscribeProgrammation(listener: () => void): () => void {
  progListeners.add(listener);
  return () => {
    progListeners.delete(listener);
  };
}

export function getProgrammationSnapshot(): ProgrammationSnapshot {
  return progSnapshot;
}

export function buildOptimisticSlotSnapshot(
  roomNumber: RoomNumber,
  card: UserCard,
): LineupSlotSnapshot {
  const finishCode =
    card.case_impact?.finish_code || card.case_finish_code || card.holo_variant || 'none';
  const tier = card.case_impact?.tier ?? card.case_tier ?? getCaseTier(finishCode);
  const tierMeta =
    (CASE_TIERS as Record<number, { label: string; multiAdd: number; multiTimes: number }>)[tier] ||
    CASE_TIERS[0];

  const rawOrigin = card.short.origin_country;
  const originCountry = Array.isArray(rawOrigin) ? (rawOrigin[0] ?? null) : (rawOrigin ?? null);

  const directors = Array.isArray(card.short.directors)
    ? card.short.directors
    : card.short.director
      ? [card.short.director]
      : [];

  const catalog = STICKER_CATALOG as Record<string, { family?: string; rarity?: string }>;
  const stickers =
    card.sticker_impacts && card.sticker_impacts.length > 0
      ? card.sticker_impacts
          .filter((st) => !st.is_decorative && st.code !== 'god_pull')
          .map((st) => ({
            code: st.code,
            family: st.family ?? null,
            rarity: st.rarity ?? null,
            actor_name: st.actor_name ?? null,
            director_name: st.director_name ?? null,
          }))
      : (card.stickers || [])
          .filter((st) => st.id !== 'god_pull' && !st.is_decorative)
          .map((st) => {
            const def = catalog[st.id];
            return {
              code: st.id,
              family: st.family ?? def?.family ?? null,
              rarity: st.rarity ?? def?.rarity ?? null,
              actor_name:
                st.actor_name ?? (st.id === 'marquee_cameo' ? (st.name ?? null) : null),
              director_name:
                st.director_name ?? (st.id === 'cyanotype_auteur' ? (st.name ?? null) : null),
            };
          });

  return {
    room_number: roomNumber,
    user_card_id: card.id,
    film_id: card.film_id ?? null,
    tmdb_id: card.short.tmdb_id ?? null,
    video_id: card.video_id,
    title: card.short.clean_title,
    poster_path: card.short.poster_path ?? null,
    film_status: card.short.film_status || (card.is_lost_media ? 'ARCHIVED' : 'IN_THEATERS'),
    origin_country: originCountry,
    genres: (card.short.genres || []).map(String),
    cast: Array.isArray(card.short.cast) ? card.short.cast.slice(0, 3) : [],
    directors,
    runtime_minutes: Number(card.short.runtime_minutes ?? 0),
    release_copies: card.short.release_copies ?? null,
    first_day_seances: card.short.first_day_seances ?? null,
    week_number: Number(card.short.week_number ?? 1),
    current_rarity: card.current_rarity,
    rarity_at_pull: card.rarity_at_pull,
    case_finish_code: finishCode,
    case_tier: tier,
    case_display_name: card.case_impact?.display_name || tierMeta.label,
    case_multi_add: card.case_impact?.multi_add ?? tierMeta.multiAdd,
    case_multi_times: card.case_impact?.multi_times ?? tierMeta.multiTimes,
    stickers,
  };
}

export async function fetchProgrammation(
  userId: string | null,
  opts?: { force?: boolean },
): Promise<void> {
  if (!ensureOwner(userId)) return;

  const force = Boolean(opts?.force);
  if (!force) {
    if (isFlushing || queuedSave !== null) return;
    if (progSnapshot.initialized && Date.now() - progSnapshot.lastFetchedAt < PROG_STALE_MS) {
      return;
    }
  }

  if (inFlightProgPromise && !force) {
    return inFlightProgPromise;
  }

  if (!progSnapshot.initialized || progSnapshot.erreur !== null) {
    progSnapshot = {
      ...progSnapshot,
      chargement: !progSnapshot.initialized,
      erreur: null,
    };
    notifyProg();
  }

  const gen = storeGeneration;
  const revBefore = mutationRevision;

  let promise!: Promise<void>;
  promise = (async () => {
    try {
      const [current, combos] = await Promise.all([
        api.getCurrentLineups(),
        progSnapshot.reglesCombos
          ? Promise.resolve(progSnapshot.reglesCombos)
          : api.getComboRulebook(),
      ]);
      if (gen !== storeGeneration) return;

      const hasPendingOptimistic =
        mutationRevision !== revBefore || isFlushing || queuedSave !== null;

      if (hasPendingOptimistic && progSnapshot.state) {
        progSnapshot = {
          ...progSnapshot,
          state: {
            ...current,
            next_draft: progSnapshot.state.next_draft,
          },
          reglesCombos: combos,
          chargement: false,
          erreur: null,
          initialized: true,
        };
      } else {
        confirmedDraft = current.next_draft;
        progSnapshot = {
          ...progSnapshot,
          state: current,
          reglesCombos: combos,
          chargement: false,
          erreur: null,
          initialized: true,
          lastFetchedAt: Date.now(),
        };
      }
      notifyProg();
    } catch (err) {
      if (gen !== storeGeneration) return;
      progSnapshot = {
        ...progSnapshot,
        chargement: false,
        erreur: err instanceof Error ? err.message : 'Impossible de charger ta programmation.',
      };
      notifyProg();
    } finally {
      if (inFlightProgPromise === promise) {
        inFlightProgPromise = null;
      }
    }
  })();

  inFlightProgPromise = promise;
  return promise;
}

function isClientOrValidationError(err: unknown): boolean {
  if (err instanceof ApiError && err.status >= 400 && err.status < 500) return true;
  if (err instanceof Error) {
    const lower = err.message.toLowerCase();
    return lower.includes('verrouill') || lower.includes('clos');
  }
  return false;
}

async function flushProgrammationQueue(): Promise<void> {
  if (isFlushing) return;
  isFlushing = true;
  const flushGen = storeGeneration;

  try {
    while (queuedSave !== null) {
      const job = queuedSave;
      queuedSave = null;
      const gen = storeGeneration;

      try {
        const updatedDraft = await api.putDraftLineup({
          week_key: job.weekKey,
          slots: job.slots,
        });
        if (gen !== storeGeneration) return;

        confirmedDraft = updatedDraft;
        if (job.revision === mutationRevision && queuedSave === null) {
          progSnapshot = {
            ...progSnapshot,
            state: progSnapshot.state
              ? { ...progSnapshot.state, next_draft: updatedDraft }
              : progSnapshot.state,
            erreur: null,
            lastFetchedAt: Date.now(),
          };
          notifyProg();
          job.onToast?.('Prochaine programmation enregistrée');
        }
      } catch (err) {
        if (gen !== storeGeneration) return;

        if (queuedSave !== null && !isClientOrValidationError(err)) {
          continue;
        }

        queuedSave = null;
        const msg = err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.';
        progSnapshot = {
          ...progSnapshot,
          state:
            confirmedDraft && progSnapshot.state
              ? { ...progSnapshot.state, next_draft: confirmedDraft }
              : progSnapshot.state,
          erreur: msg,
        };
        notifyProg();
        job.onToast?.(msg);
      }
    }
  } finally {
    if (flushGen === storeGeneration) {
      isFlushing = false;
      const stillSyncing = queuedSave !== null;
      if (progSnapshot.synchronisation !== stillSyncing) {
        progSnapshot = {
          ...progSnapshot,
          synchronisation: stillSyncing,
        };
        notifyProg();
      }
    }
  }
}

export function mutateDraftRoomsOptimistic(params: {
  salle: RoomNumber;
  cardId: string | null;
  libererSalle?: RoomNumber;
  cardHint?: UserCard;
  onToast?: (msg: string) => void;
}): boolean {
  const currentState = progSnapshot.state;
  if (!currentState) return false;

  if (!isFlushing && queuedSave === null) {
    confirmedDraft = currentState.next_draft;
  }

  const roomMap = new Map<number, LineupRoom>();
  for (const rm of currentState.next_draft.rooms || []) {
    roomMap.set(rm.room_number, rm);
  }

  const resolvedCard = params.cardId
    ? (params.cardHint ?? getVideothequeCardById(params.cardId))
    : null;

  const changedRooms = new Set<number>();
  const nextRooms: LineupRoom[] = [];
  const nextSlotsPayload: Array<{ room_number: RoomNumber; user_card_id: string | null }> = [];

  for (const r of FIXED_ROOMS) {
    const existingSlot = roomMap.get(r)?.slot ?? null;
    const oldVideoId = existingSlot?.video_id ?? null;

    let nextSlot: LineupSlotSnapshot | null;
    let nextCardId: string | null;

    if (r === params.salle) {
      nextCardId = params.cardId;
      if (params.cardId === null) {
        nextSlot = null;
      } else if (resolvedCard) {
        nextSlot = buildOptimisticSlotSnapshot(r, resolvedCard);
      } else if (existingSlot?.user_card_id === params.cardId) {
        nextSlot = existingSlot;
      } else {
        nextSlot = null;
      }
    } else if (params.libererSalle && r === params.libererSalle) {
      nextCardId = null;
      nextSlot = null;
    } else {
      nextCardId = existingSlot?.user_card_id ?? null;
      nextSlot = existingSlot;
    }

    const newVideoId = nextSlot?.video_id ?? null;
    if (oldVideoId !== newVideoId) {
      changedRooms.add(r);
    }

    nextRooms.push({ room_number: r, slot: nextSlot });
    nextSlotsPayload.push({ room_number: r, user_card_id: nextCardId });
  }

  const prevPreview = currentState.next_draft.preview;
  const nextPreview = {
    ...prevPreview,
    filled_rooms_count: nextRooms.filter((rm) => Boolean(rm.slot)).length,
    combos: (prevPreview.combos || []).filter(
      (combo) => !combo.room_numbers.some((rn) => changedRooms.has(rn)),
    ),
  };

  mutationRevision += 1;
  const myRev = mutationRevision;

  const nextDraft: DraftLineupOut = {
    ...currentState.next_draft,
    rooms: nextRooms,
    preview: nextPreview,
  };

  progSnapshot = {
    ...progSnapshot,
    state: {
      ...currentState,
      next_draft: nextDraft,
    },
    synchronisation: true,
    erreur: null,
  };
  notifyProg();

  queuedSave = {
    weekKey: currentState.next_draft.week_key,
    slots: nextSlotsPayload,
    revision: myRev,
    onToast: params.onToast,
  };

  void flushProgrammationQueue();
  return true;
}
