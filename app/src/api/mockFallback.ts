/**
 * Données de démonstration cinéma hors-ligne pour filmarena (0 couleur hex, 100 % lexique FR).
 * Utilisé uniquement lorsque le backend n'est pas joignable ou qu'un endpoint renvoie 404/501.
 */

import testFilms from '../poc/testFilms.json';
import { getProchainTapeReport, getProchainVerrouillage } from '../domain/semaine';
import type {
  ComboRulebookOut,
  CurrentLineupsState,
  DraftLineupOut,
  LineupRoom,
  LineupSlotSnapshot,
  PublishedWeekSummary,
  TriggeredComboOut,
  WeeklyTapeReportResponse,
} from './playtestApi';
import type {
  ActiveEventData,
  BoosterOpening,
  BoosterStatus,
  BoxOfficePlayerLineup,
  BoxOfficePlayerLineupRoom,
  BoxSetDetail,
  BoxSetSummary,
  CineClubState,
  MesClubs,
  CollectionStats,
  CosmeticItem,
  HallOfFameEntry,
  HubOfferItem,
  HubPresenceUser,
  NotificationItem,
  PublicGameConfig,
  QuestsData,
  RoomNumber,
  ShortMeta,
  SubmissionItem,
  UserCard,
  UserProfile,
} from './types';

export const SIMULATED_TRACKER = new Set<string>();

export function markSimulated(feature: string) {
  SIMULATED_TRACKER.add(feature);
}

const DEMO_RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'common', 'uncommon', 'rare'] as const;
const DEMO_CASES: Array<{ code: string; tier: number; name: string; add: number; times: number; mult: number; rule: string | null }> = [
  { code: 'none', tier: 0, name: 'Standard', add: 0, times: 1, mult: 1, rule: null },
  { code: 'holo_foil', tier: 1, name: 'Foil', add: 0.1, times: 1, mult: 1.5, rule: '+0,1 multi sur toute ta programmation' },
  { code: 'holo_prismatic', tier: 2, name: 'Prismatique', add: 0.2, times: 1, mult: 2.5, rule: '+0,2 multi sur toute ta programmation' },
  { code: 'holo_gold', tier: 3, name: 'Gold', add: 0.4, times: 1, mult: 5, rule: '+0,4 multi sur toute ta programmation' },
  { code: 'none', tier: 0, name: 'Standard', add: 0, times: 1, mult: 1, rule: null },
];

const DEMO_STICKERS = [
  {
    code: 'ticket_stub',
    name: 'Talon de ticket',
    family: 'acquis',
    rarity: 'common',
    rule_text: '+0,1 multi sur toute ta programmation.',
  },
  {
    code: 'increvable',
    name: "Toujours à l'affiche",
    family: 'pari',
    rarity: 'rare',
    rule_text: '+0,3 multi si ce film est en semaine 3 ou 4, +0,5 à partir de la semaine 5.',
  },
  {
    code: 'seance_privee',
    name: 'Séance privée',
    family: 'pari',
    rarity: 'uncommon',
    rule_text: '+0,3 multi si moins de 10 % des joueurs ont programmé ce film, ou si tu es le seul.',
  },
  {
    code: 'copie_zero',
    name: 'Copie zéro',
    family: 'acquis',
    rarity: 'legendary',
    rule_text: '+0,6 multi sur toute ta programmation.',
  },
];

export const FALLBACK_CONFIG: PublicGameConfig = {
  themes: [
    { code: 'ACT', display_name: 'Action', description: 'Films d’action' },
    { code: 'DRA', display_name: 'Drame', description: 'Drames en salle' },
    { code: 'COM', display_name: 'Comédie', description: 'Comédies en salle' },
    { code: 'THR', display_name: 'Thriller', description: 'Thrillers en salle' },
    { code: 'SF', display_name: 'Science-fiction', description: 'Science-fiction' },
    { code: 'ANI', display_name: 'Animation', description: 'Films d’animation' },
  ],
  tags: [],
  rarities: ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'iconic'],
  booster_probabilities: {
    cards_per_booster: 5,
    god_pack_chance: 0.0015,
    standard_table: {
      common: 0.52,
      uncommon: 0.28,
      rare: 0.12,
      epic: 0.055,
      legendary: 0.018,
      mythic: 0.0055,
      iconic: 0.0015,
    },
  },
  holo_probabilities: {},
  pity_thresholds: { epic: 30, legendary: 80, mythic: 200, iconic: 500 },
  walkout_thresholds: { min_rarity: 'legendary' },
  weekly_metric: { metric: 'entrees' },
  schedule: {
    timezone: 'Europe/Paris',
    lock_day: 2,
    lock_hour: 17,
    lock_minute: 0,
    tape_report_day: 3,
    tape_report_hour: 15,
    tape_report_minute: 0,
    soir_hour: 17,
    nuit_hour: 22,
  },
  economy: {
    booster_recharge_hours: 3,
    booster_max_charges: 2,
    global_booster_cost_shards: 250,
    theme_booster_cost_shards: 320,
    quest_reroll_cost_shards: 20,
    daily_set_bonus_shards: 50,
    showcase_slot_cost_shards: 500,
    showcase_base_slots: 6,
    showcase_max_slots: 8,
    trade_feature_cost_shards: 50,
    trade_daily_bonus_shards: 50,
    login_streak_daily_shards: 50,
    login_streak_day7_bonus_shards: 200,
    first_watch_shards: 5,
    first_watch_daily_cap_shards: 20,
  },
  social_limits: { daily_trades_limit: 5, daily_submissions_limit: 0, vote_threshold: 50 },
  feature_flags: { first_watch_reward_enabled: true },
};

export function createDemoUser(): UserProfile {
  return {
    id: 'demo-user-1',
    username: 'cinephile',
    is_guest: true,
    shards_balance: 1240,
    booster_charges: 2,
    bonus_boosters: 1,
    tutorial_completed: true,
    referral_code: 'FILMARENA',
    role: 'player',
    login_streak: 4,
    showcase_max_slots: 6,
    pity: { epic: 8, legendary: 21, mythic: 42, iconic: 42 },
    avatar: null,
    timezone: 'Europe/Paris',
    preferences: {
      fast_mode: false,
      reduced_motion: false,
      sound_enabled: true,
      notifications_enabled: true,
      timezone: 'Europe/Paris',
    },
    created_at: new Date(Date.now() - 14 * 86400 * 1000).toISOString(),
  };
}

export function createDemoBoosterStatus(): BoosterStatus {
  return {
    booster_charges: 2,
    max_charges: 2,
    bonus_boosters: 1,
    shards_balance: 1240,
    recharge_interval_hours: 3,
    next_recharge_in_seconds: 0,
    global_booster_cost_shards: 250,
    theme_booster_cost_shards: 320,
    tutorial_completed: true,
    pity: {
      epic: 8,
      legendary: 21,
      mythic: 42,
      iconic: 42,
      thresholds: { epic: 30, legendary: 80, mythic: 200, iconic: 500 },
    },
    login_streak: { current_streak: 4, claimed_today: true, next_reward_shards: 50 },
    probabilities: FALLBACK_CONFIG.booster_probabilities,
  };
}

function normalizeGenreCode(raw: string): string {
  return raw.toUpperCase() === 'SFI' ? 'SF' : raw.toUpperCase();
}

function buildDemoInventory(): UserCard[] {
  const now = Date.now();
  const baseCards: UserCard[] = testFilms.slice(0, 16).map((film, idx) => {
    const rarity = DEMO_RARITIES[idx % DEMO_RARITIES.length];
    const c = DEMO_CASES[idx % DEMO_CASES.length];
    const st = idx < 3 ? 'UPCOMING' : idx >= 13 ? 'ARCHIVED' : 'IN_THEATERS';
    const sticker = idx % 3 === 0 ? DEMO_STICKERS[idx % DEMO_STICKERS.length] : null;
    const videoId = film.youtube_trailer_id || `film-${film.tmdb_id}`;
    const genres = (film.genres || ['DRA']).slice(0, 2).map(normalizeGenreCode);
    const country = Array.isArray(film.origin_country) && film.origin_country[0] ? film.origin_country[0] : 'FR';
    const weekNumber = st === 'UPCOMING' ? 0 : (idx % 4) + 1;
    const releaseCopies = idx % 2 === 0 ? 180 + idx * 14 : 420 + idx * 25;
    const lastWeekEntrees = st === 'UPCOMING' ? null : 210_000 - idx * 11_000;

    return {
      id: `demo-card-${idx + 1}`,
      video_id: videoId,
      film_id: `film-${film.tmdb_id}`,
      rarity_at_pull: rarity,
      current_rarity: idx === 2 ? 'epic' : rarity,
      is_early_pull: idx === 2,
      is_lost_media: st === 'ARCHIVED',
      holo_variant: c.code,
      case_finish_code: c.code,
      case_tier: c.tier,
      case_impact: {
        finish_code: c.code,
        tier: c.tier,
        display_name: c.name,
        visual_code: c.code,
        multi_add: c.add,
        multi_times: c.times,
        recycle_multiplier: c.mult,
        rule_text: c.rule,
      },
      stickers: sticker
        ? [
            {
              id: sticker.code,
              zone: 'front',
              x: 0.25,
              y: 0.72,
              rot: -0.06,
              scale: 1,
              name: sticker.name,
              family: sticker.family,
              rarity: sticker.rarity,
              rule_text: sticker.rule_text,
            },
          ]
        : [],
      sticker_impacts: sticker
        ? [
            {
              code: sticker.code,
              name: sticker.name,
              family: sticker.family,
              rarity: sticker.rarity,
              rule_text: sticker.rule_text,
              current_data_line: null,
            },
          ]
        : [],
      edition_id: null,
      edition_name: null,
      serial_number: idx === 4 ? 12 : null,
      edition_max_supply: idx === 4 ? 500 : null,
      locked_by_trade_id: null,
      locked_in_top5_week: idx >= 3 && idx < 8 ? '2026-W49' : null,
      is_locked_for_trade_or_recycle: idx >= 3 && idx < 8,
      is_recycled: false,
      pulled_at: new Date(now - (idx + 1) * 3600 * 1000 * 6).toISOString(),
      pulled_before_release: st === 'UPCOMING',
      recycle_value_shards: Math.round((rarity === 'legendary' ? 125 : rarity === 'epic' ? 50 : rarity === 'rare' ? 25 : rarity === 'uncommon' ? 10 : 5) * c.mult),
      owned_copies: idx === 1 ? 2 : 1,
      weekly_metric: 'entrees',
      short: {
        video_id: videoId,
        tmdb_id: film.tmdb_id,
        mm_dv_number: String(100 + idx).padStart(4, '0'),
        channel_id: null,
        channel_title: film.director || 'Réalisation',
        clean_title: film.title,
        theme: genres[0] || 'DRA',
        status: st === 'ARCHIVED' ? 'lost_media' : 'active',
        film_status: st,
        current_rarity: idx === 2 ? 'epic' : rarity,
        view_count: 0,
        like_count: 0,
        comment_count: 0,
        engagement_rate: 0,
        duration_sec: (film.runtime_minutes || 105) * 60,
        runtime_minutes: film.runtime_minutes || 105,
        published_at: film.release_date ? `${film.release_date}T00:00:00Z` : null,
        release_date: film.release_date || null,
        release_year: film.release_year || 2026,
        certification_fr: film.certification_fr || null,
        original_language: film.original_language || 'fr',
        origin_country: [country],
        genres,
        cast: film.cast || [],
        director: film.director || '',
        directors: film.director ? [film.director] : [],
        poster_path: film.poster_url || null,
        trailer_youtube_key: film.youtube_trailer_id || null,
        youtube_trailer_id: film.youtube_trailer_id || null,
        release_copies: releaseCopies,
        first_day_seances: releaseCopies ? releaseCopies * 2 : null,
        week_number: weekNumber,
        last_week_entrees: lastWeekEntrees,
        last_week_screenings: st === 'UPCOMING' ? null : 1450 - idx * 70,
        last_week_salles: st === 'UPCOMING' ? null : 240,
        last_week_rank: st === 'UPCOMING' ? null : idx < 10 ? idx + 1 : null,
        last_showing_date: st === 'ARCHIVED' ? '2026-12-02' : null,
        career_best_rank: st === 'ARCHIVED' ? 6 : null,
        career_total_entrees: st === 'ARCHIVED' ? 482_000 : null,
        career_total_screenings: st === 'ARCHIVED' ? 14_200 : null,
        career_weeks: st === 'ARCHIVED' ? 7 : null,
        embed_url: film.youtube_trailer_id
          ? `https://www.youtube.com/embed/${film.youtube_trailer_id}?autoplay=1&playsinline=1&controls=0&rel=0`
          : '',
        thumbnail_url: film.poster_url || '',
      },
    };
  });

  // Add one real duplicate copy of card #2 so "Doublons" filter works in demo mode
  if (baseCards[1]) {
    baseCards.push({
      ...baseCards[1],
      id: 'demo-card-dup-1',
      holo_variant: 'none',
      case_finish_code: 'none',
      case_tier: 0,
      case_impact: {
        finish_code: 'none',
        tier: 0,
        display_name: 'Standard',
        visual_code: 'none',
        multi_add: 0,
        multi_times: 1,
        recycle_multiplier: 1,
        rule_text: null,
      },
      stickers: [],
      sticker_impacts: [],
      owned_copies: 2,
    });
  }

  return baseCards;
}

let _demoInventory: UserCard[] | null = null;
export function getDemoInventory(): UserCard[] {
  if (!_demoInventory) {
    _demoInventory = buildDemoInventory();
  }
  return _demoInventory;
}

export function getDemoInventoryStats(): CollectionStats {
  const cards = getDemoInventory().filter((c) => !c.is_recycled);
  const unique = new Set(cards.map((c) => c.video_id)).size;
  return {
    total_cards: cards.length,
    unique_shorts: unique,
    total_catalog_active: 48,
    collection_score: cards.length * 120,
    by_rarity: {},
    by_theme: [],
    holo_count: cards.filter((c) => (c.case_tier ?? 0) > 0).length,
    early_pull_count: cards.filter((c) => c.is_early_pull).length,
    lost_media_count: cards.filter((c) => String(c.short.film_status || '').toUpperCase() === 'ARCHIVED').length,
  };
}

function cardToSlotSnapshot(card: UserCard, roomNumber: RoomNumber): LineupSlotSnapshot {
  const rawCountry = card.short.origin_country;
  const originCountry = Array.isArray(rawCountry) ? rawCountry[0] || null : rawCountry || null;
  return {
    room_number: roomNumber,
    user_card_id: card.id,
    film_id: card.film_id ?? card.video_id,
    tmdb_id: card.short.tmdb_id ?? null,
    video_id: card.video_id,
    title: card.short.clean_title,
    poster_path: card.short.poster_path ?? null,
    film_status: card.short.film_status || 'IN_THEATERS',
    origin_country: originCountry,
    genres: (card.short.genres || []).map(String),
    cast: card.short.cast || [],
    directors: card.short.directors || (card.short.director ? [card.short.director] : []),
    runtime_minutes: card.short.runtime_minutes || 100,
    release_copies: card.short.release_copies ?? null,
    first_day_seances: card.short.first_day_seances ?? null,
    week_number: card.short.week_number ?? 1,
    current_rarity: card.current_rarity,
    rarity_at_pull: card.rarity_at_pull,
    case_finish_code: card.case_finish_code || card.holo_variant || 'none',
    case_tier: card.case_tier ?? 0,
    case_display_name: card.case_impact?.display_name || 'Standard',
    case_multi_add: card.case_impact?.multi_add ?? 0,
    case_multi_times: card.case_impact?.multi_times ?? 1,
    stickers: (card.sticker_impacts || []).map((st) => ({
      code: st.code,
      family: st.family,
      rarity: st.rarity,
      actor_name: st.actor_name ?? null,
      director_name: st.director_name ?? null,
    })),
    alignment_pct: 14 + roomNumber * 5,
  };
}

function computeDemoPreview(rooms: LineupRoom[]) {
  const filled = rooms.map((r) => r.slot).filter((s): s is LineupSlotSnapshot => Boolean(s));
  const combos: TriggeredComboOut[] = [];

  // Only light up genuinely completed combos (M§0.3 #1 — zero partial hints!)
  const genreCounts = new Map<string, number[]>();
  for (const sl of filled) {
    for (const g of sl.genres) {
      const list = genreCounts.get(g) || [];
      list.push(sl.room_number);
      genreCounts.set(g, list);
    }
  }
  let bestGenreCombo: TriggeredComboOut | null = null;
  for (const [g, rNums] of genreCounts.entries()) {
    if (rNums.length >= 5) {
      bestGenreCombo = {
        family: 'Programme',
        code: 'quinte_genre',
        display_name: `Quinte de genre · ${g}`,
        multi_add: 1.0,
        surcharges_used: 0,
        room_numbers: rNums,
        detail: `5 films partagent le genre ${g}`,
      };
      break;
    }
    if (rNums.length >= 3 && !bestGenreCombo) {
      bestGenreCombo = {
        family: 'Programme',
        code: 'trio_genre',
        display_name: `Trio de genre · ${g}`,
        multi_add: 0.3,
        surcharges_used: 0,
        room_numbers: rNums,
        detail: `3 films partagent le genre ${g}`,
      };
    }
  }
  if (bestGenreCombo) combos.push(bestGenreCombo);

  const actorMap = new Map<string, number[]>();
  for (const sl of filled) {
    for (const actor of sl.cast.slice(0, 3)) {
      const list = actorMap.get(actor) || [];
      list.push(sl.room_number);
      actorMap.set(actor, list);
    }
  }
  let linkComboFound = false;
  for (const [actor, rNums] of actorMap.entries()) {
    if (rNums.length >= 2) {
      combos.push({
        family: 'Lien',
        code: 'cycle_acteur',
        display_name: `Cycle Acteur · ${actor}`,
        multi_add: rNums.length >= 3 ? 1.0 : 0.6,
        surcharges_used: 0,
        room_numbers: rNums,
        detail: `${actor} présent dans ${rNums.length} films`,
      });
      linkComboFound = true;
      break;
    }
  }
  if (!linkComboFound) {
    const dirMap = new Map<string, number[]>();
    for (const sl of filled) {
      for (const d of sl.directors) {
        const list = dirMap.get(d) || [];
        list.push(sl.room_number);
        dirMap.set(d, list);
      }
    }
    for (const [dir, rNums] of dirMap.entries()) {
      if (rNums.length >= 2) {
        combos.push({
          family: 'Lien',
          code: 'double_real',
          display_name: `Double Réal · ${dir}`,
          multi_add: 0.6,
          surcharges_used: 0,
          room_numbers: rNums,
          detail: `${dir} à la réalisation sur ${rNums.length} films`,
        });
        break;
      }
    }
  }

  if (filled.length === 5) {
    const countries = filled.map((s) => s.origin_country).filter(Boolean);
    if (countries.length === 5 && countries.every((c) => c === 'FR')) {
      combos.push({
        family: 'Origine',
        code: 'exception_culturelle',
        display_name: 'Exception Culturelle',
        multi_add: 1.0,
        surcharges_used: 0,
        room_numbers: [1, 2, 3, 4, 5],
        detail: '5/5 films français',
      });
    } else if (countries.length === 5 && countries.every((c) => c === 'US')) {
      combos.push({
        family: 'Origine',
        code: 'nuit_us',
        display_name: 'Nuit US',
        multi_add: 0.3,
        surcharges_used: 0,
        room_numbers: [1, 2, 3, 4, 5],
        detail: '5/5 films américains',
      });
    } else if (new Set(countries).size === 5) {
      combos.push({
        family: 'Origine',
        code: 'tour_du_monde',
        display_name: 'Tour du Monde',
        multi_add: 0.8,
        surcharges_used: 0,
        room_numbers: [1, 2, 3, 4, 5],
        detail: '5 pays différents',
      });
    }
  }

  const comboMultiAdd = combos.reduce((acc, c) => acc + c.multi_add, 0);
  const caseMultiAdd = filled.reduce((acc, s) => acc + (s.case_multi_add || 0), 0);
  const staticStickerMultiAdd = filled.reduce(
    (acc, s) =>
      acc +
      s.stickers.reduce(
        (sa, st) =>
          sa +
          (st.code === 'copie_zero'
            ? 0.6
            : st.code === 'immunite_cut'
              ? 0.3
              : st.code === 'ticket_stub'
                ? 0.1
                : 0),
        0,
      ),
    0,
  );
  const staticBaseMulti = Number((1 + comboMultiAdd + caseMultiAdd + staticStickerMultiAdd).toFixed(2));
  const staticTimesMulti = filled.reduce(
    (acc, s) =>
      acc *
      (s.case_multi_times > 1 ? s.case_multi_times : 1) *
      (s.stickers.some((st) => st.code === 'carte_blanche') ? 1.5 : 1),
    1,
  );
  const staticTotalMulti = Number((staticBaseMulti * staticTimesMulti).toFixed(2));
  const pendingParisCount = filled.reduce(
    (acc, s) => acc + s.stickers.filter((st) => st.family === 'pari').length,
    0,
  );

  const alerts: DraftLineupOut['preview']['alerts'] = [];
  for (const sl of filled) {
    if (sl.film_status === 'POSTPONED' || sl.film_status === 'ARCHIVED') {
      alerts.push({
        code: sl.film_status,
        severity: 'warning',
        room_number: sl.room_number,
        title: sl.title,
        message: `${sl.title} (${sl.film_status}) ne marquera pas cette semaine.`,
      });
    }
  }

  return {
    filled_rooms_count: filled.length,
    combos,
    combo_multi_add: Number(comboMultiAdd.toFixed(2)),
    case_multi_add: Number(caseMultiAdd.toFixed(2)),
    static_sticker_multi_add: Number(staticStickerMultiAdd.toFixed(2)),
    static_base_multi: staticBaseMulti,
    static_times_multi: Number(staticTimesMulti.toFixed(2)),
    static_total_multi: staticTotalMulti,
    pending_paris_count: pendingParisCount,
    has_llama: false,
    alerts,
  };
}

let _demoDraftRooms: Array<{ room_number: RoomNumber; user_card_id: string | null }> = [
  { room_number: 1, user_card_id: 'demo-card-1' },
  { room_number: 2, user_card_id: 'demo-card-2' },
  { room_number: 3, user_card_id: 'demo-card-4' },
  { room_number: 4, user_card_id: null },
  { room_number: 5, user_card_id: null },
];

export function getDemoCurrentLineups(): CurrentLineupsState {
  const inv = getDemoInventory();
  const byId = new Map(inv.map((c) => [c.id, c]));

  const draftRooms: LineupRoom[] = _demoDraftRooms.map(({ room_number, user_card_id }) => {
    const card = user_card_id ? byId.get(user_card_id) : undefined;
    return {
      room_number,
      slot: card ? cardToSlotSnapshot(card, room_number) : null,
    };
  });

  const lockedCards = inv.slice(3, 8);
  const inTheatersRooms: LineupRoom[] = ([1, 2, 3, 4, 5] as RoomNumber[]).map((roomNumber, i) => ({
    room_number: roomNumber,
    slot: lockedCards[i] ? cardToSlotSnapshot(lockedCards[i], roomNumber) : null,
  }));

  const lockDate = getProchainVerrouillage();
  const reportDate = getProchainTapeReport();

  return {
    in_theaters: {
      lineup_id: 'demo-locked-w49',
      week_key: '2026-W49',
      week_start_date: '2026-12-02',
      status: 'locked',
      is_auto_renewed: false,
      locked_at: new Date(Date.now() - 2 * 86400 * 1000).toISOString(),
      fog_lifted: true,
      fog_lifted_at: new Date(Date.now() - 2 * 86400 * 1000 + 60_000).toISOString(),
      tape_report_target_at: reportDate.toISOString(),
      rooms: inTheatersRooms,
      preview: computeDemoPreview(inTheatersRooms),
    },
    next_draft: {
      lineup_id: 'demo-draft-w50',
      week_key: '2026-W50',
      week_start_date: '2026-12-09',
      status: 'draft',
      lock_at: lockDate.toISOString(),
      rooms: draftRooms,
      preview: computeDemoPreview(draftRooms),
    },
    latest_published_report: {
      week_key: '2026-W48',
      final_score: 3744,
      total_chips: 1170,
      total_multi: 3.2,
      percentile_rank: 15,
      published_at: new Date(Date.now() - 4 * 86400 * 1000).toISOString(),
    },
    moment_du_jour: 'jour',
    weekly_metric: 'entrees',
  };
}

export function updateDemoDraftLineup(
  slots: Array<{ room_number: number; user_card_id: string | null }>,
): DraftLineupOut {
  const byRoom = new Map(slots.map((s) => [s.room_number, s.user_card_id]));
  _demoDraftRooms = ([1, 2, 3, 4, 5] as RoomNumber[]).map((room_number) => ({
    room_number,
    user_card_id: byRoom.has(room_number) ? (byRoom.get(room_number) ?? null) : null,
  }));
  return getDemoCurrentLineups().next_draft;
}

export const FALLBACK_COMBO_RULEBOOK: ComboRulebookOut = {
  max_surcharges_per_combo: 2,
  max_combos_per_family: 1,
  combos: [
    { code: 'exception_culturelle', family: 'Origine', display_name: 'Exception Culturelle', condition: '5/5 films français (FR)', multi_add: 1.0 },
    { code: 'tour_du_monde', family: 'Origine', display_name: 'Tour du Monde', condition: '5 pays différents', multi_add: 0.8 },
    { code: 'nuit_us', family: 'Origine', display_name: 'Nuit US', condition: '5/5 films américains (US)', multi_add: 0.3 },
    { code: 'quinte_genre', family: 'Programme', display_name: 'Quinte de genre', condition: '5 films partageant un même genre', multi_add: 1.0 },
    { code: 'circuit_inde', family: 'Programme', display_name: 'Circuit Indé', condition: '5 films sortis avec moins de 500 séances le premier jour', multi_add: 0.6 },
    { code: 'trio_genre', family: 'Programme', display_name: 'Trio de genre', condition: '3 films partageant un même genre', multi_add: 0.3 },
    { code: 'marathon', family: 'Programme', display_name: 'Marathon', condition: 'Durée cumulée ≥ 11 h (660 min)', multi_add: 0.3 },
    { code: 'seance_express', family: 'Programme', display_name: 'Séance Express', condition: 'Durée cumulée ≤ 8 h (480 min)', multi_add: 0.5 },
    { code: 'les_increvables', family: 'Calendrier', display_name: 'Les Increvables', condition: 'Au moins 3 films en semaine 4 ou plus', multi_add: 0.5 },
    { code: 'cycle_acteur', family: 'Lien', display_name: 'Cycle Acteur', condition: 'Même acteur parmi les 3 premiers rôles de 2 films (+1,0 pour 3)', multi_add: 0.6 },
    { code: 'double_real', family: 'Lien', display_name: 'Double Réal', condition: 'Même réalisateur sur 2 films', multi_add: 0.6 },
  ],
};

export function getDemoPublishedWeeks(): PublishedWeekSummary[] {
  return [
    {
      week_key: '2026-W48',
      week_start_date: '2026-11-25',
      published_at: new Date(Date.now() - 4 * 86400 * 1000).toISOString(),
      metric_used: 'entrees',
      config_version: 'v1.2-playtest',
      recalc_count: 0,
      played: true,
      final_score: 3744,
      total_chips: 1170,
      total_multi: 3.2,
      percentile_rank: 15,
    },
  ];
}

export function getDemoWeeklyTapeReport(weekKey = '2026-W48'): WeeklyTapeReportResponse {
  const inv = getDemoInventory();
  const sample = inv.slice(0, 5);
  return {
    published: true,
    status: 'published',
    week_key: weekKey,
    week_start_date: '2026-11-25',
    published_at: new Date(Date.now() - 4 * 86400 * 1000).toISOString(),
    metric_used: 'entrees',
    config_version: 'v1.2-playtest',
    recalc_count: 0,
    played: true,
    lineup_score: {
      lineup_id: 'demo-score-w48',
      is_auto_renewed: false,
      metric_used: 'entrees',
      config_version: 'v1.2-playtest',
      total_chips: 1170,
      base_multi: 3.3,
      times_multi: 1,
      total_multi: 3.3,
      final_score: 3861,
      percentile_rank: 15,
      rank_position: 18,
      active_players_count: 124,
      recalc_count: 0,
      combos: [
        {
          family: 'Lien',
          code: 'cycle_acteur',
          display_name: 'Cycle Acteur · Zendaya',
          multi_add: 0.6,
          surcharges_used: 0,
          room_numbers: [1, 2],
          detail: 'Zendaya partagée entre salle 1 et salle 2',
        },
        {
          family: 'Programme',
          code: 'trio_genre',
          display_name: 'Trio de genre · Action',
          multi_add: 0.3,
          surcharges_used: 0,
          room_numbers: [1, 2, 4],
          detail: '3 films partagent le genre Action',
        },
      ],
      breakdown: {
        combo_multi_add: 0.9,
        case_multi_add: 0.7,
        sticker_multi_add: 0.7,
        base_multi: 3.3,
        times_multi: 1,
        total_multi: 3.3,
        total_chips: 1170,
        final_score: 3861,
        slots: sample.map((card, i) => {
          const metricChips = [300, 250, 200, 160, 120][i] ?? 120;
          const top20Chips = [60, 40, 20, 20, 0][i] ?? 0;
          const rank = [2, 5, 11, 17, null][i] ?? null;
          return {
            room_number: i + 1,
            film_id: card.film_id ?? card.video_id,
            video_id: card.video_id,
            title: card.short.clean_title,
            poster_path: card.short.poster_path ?? null,
            film_status: 'IN_THEATERS',
            is_dead: false,
            dead_reason: null,
            current_rarity: card.current_rarity,
            rarity_at_pull: card.rarity_at_pull,
            week_number: (i % 3) + 1,
            metric_value: [318_420, 224_100, 148_500, 96_300, 58_400][i] ?? 60_000,
            salles: [540, 412, 285, 190, 112][i] ?? 150,
            rank,
            metric_chips: metricChips,
            top20_chips: top20Chips,
            immunite_floor_applied: false,
            echo_chips: 0,
            slot_total_chips: metricChips + top20Chips,
            case_finish_code: i === 3 ? 'holo_gold' : i === 2 ? 'holo_prismatic' : i === 1 ? 'holo_foil' : 'none',
            case_tier: i === 3 ? 3 : i === 2 ? 2 : i === 1 ? 1 : 0,
            case_display_name: i === 3 ? 'Gold' : i === 2 ? 'Prismatique' : i === 1 ? 'Foil' : 'Standard',
            case_multi_add: i === 3 ? 0.4 : i === 2 ? 0.2 : i === 1 ? 0.1 : 0,
            case_multi_times: 1,
            stickers:
              i === 0
                ? [
                    {
                      code: 'ticket_stub',
                      name: 'Talon de ticket',
                      family: 'acquis',
                      triggered: true,
                      multi_add: 0.1,
                      multi_times: 1,
                      chips_add: 0,
                      reason: 'Effet permanent sur toute ta programmation.',
                    },
                  ]
                : i === 2
                  ? [
                      {
                        code: 'seance_privee',
                        name: 'Séance privée',
                        family: 'pari',
                        triggered: false,
                        multi_add: 0,
                        multi_times: 1,
                        chips_add: 0,
                        reason: '18,5 % des joueurs (seuil < 10 %) · raté',
                      },
                    ]
                  : i === 3
                    ? [
                        {
                          code: 'copie_zero',
                          name: 'Copie zéro',
                          family: 'acquis',
                          triggered: true,
                          multi_add: 0.6,
                          multi_times: 1,
                          chips_add: 0,
                          reason: '+0,6 multi sur toute ta programmation.',
                        },
                      ]
                    : [],
          };
        }),
      },
    },
    collection_events: {
      upgrades: [
        {
          film_id: sample[2]?.film_id || 'film-up-1',
          title: sample[2]?.short.clean_title || 'Les Sentinelles',
          rank: 7,
          old_rarity: 'rare',
          new_rarity: 'epic',
          owned_copies: 1,
          upgraded_label: 'UPGRADED — was Rare',
        },
      ],
      archives: [
        {
          film_id: 'film-arch-1',
          title: inv[13]?.short.clean_title || 'Nuit Blanche',
          last_showing_date: '2026-12-02',
          label: 'DERNIÈRE SÉANCE 2 DÉC. 2026',
          owned_copies: 1,
          career_stats: {
            best_rank: 6,
            total_entrees: 482_000,
            total_seances: 14_200,
            weeks_in_theaters: 7,
          },
        },
      ],
    },
  };
}

/** Le même club de démonstration, vu par le Tape Report. */
export function getDemoMesClubs(): MesClubs {
  const club = getDemoCineClubState();
  const avatars = new Map((club.box_office.top_players ?? []).map((p) => [p.user_id, p.avatar]));
  const members = club.standings
    .map((r, i) => ({
      user_id: r.player_id,
      handle: r.handle,
      avatar: avatars.get(r.player_id) ?? null,
      is_me: r.is_me,
      paper: i,
      score: r.last_week_score ?? null,
      first_film: null,
    }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  return {
    clubs: [{ club_id: club.club_id ?? '', name: club.club_name ?? '', invite_code: club.invite_code ?? '', members, new_notes: 0, has_trade_offer: false }],
    week_key: null,
    published_at: null,
    max_members: club.max_members ?? 20,
  };
}

export function getDemoCineClubState(): CineClubState {
  const inv = getDemoInventory();
  const oppFilms = inv.slice(5, 10);
  return {
    has_club: true,
    display_mode: 'cumulative',
    min_members: 4,
    max_members: 20,
    clubs: [
      {
        club_id: 'club-projos-11e',
        club_name: 'Les Projos du 11e',
        invite_code: 'PROJO11E',
        members_count: 5,
      },
    ],
    club_id: 'club-projos-11e',
    club_name: 'Les Projos du 11e',
    invite_code: 'PROJO11E',
    season_name: 'Saison d’hiver',
    season_status: 'active',
    season_week: 3,
    season_total_weeks: 8,
    best_weeks_count: 6,
    members_count: 5,
    registrations_open: false,
    fog_lifted: true,
    current_week_key: '2026-W49',
    duel: {
      week_key: '2026-W49',
      season_week: 3,
      season_total_weeks: 8,
      opponent_handle: 'Léa',
      opponent_player_id: 'u-lea',
      my_score: 3744,
      opponent_score: 3412,
      outcome: 'win',
      points_awarded: 3,
      fog_lifted: true,
      opponent_rooms: ([1, 2, 3, 4, 5] as RoomNumber[]).map((roomNumber, i) => ({
        room_number: roomNumber,
        title: oppFilms[i]?.short.clean_title || `Film ${roomNumber}`,
        poster_path: oppFilms[i]?.short.poster_path ?? null,
        rarity: oppFilms[i]?.current_rarity || 'common',
        case_display_name: oppFilms[i]?.case_impact?.display_name || 'Standard',
      })),
    },
    standings: [
      { rank: 1, player_id: 'u-lea', handle: 'Léa', is_me: false, best_n_score: 11_820, cumulative_score: 11_820, weeks_played: 3, last_week_score: 3_412, points: 6, wins: 2, draws: 0, losses: 1 },
      { rank: 2, player_id: 'demo-user-1', handle: 'Toi', is_me: true, best_n_score: 11_410, cumulative_score: 11_410, weeks_played: 3, last_week_score: 3_744, points: 6, wins: 2, draws: 0, losses: 1 },
      { rank: 3, player_id: 'u-tom', handle: 'Tom', is_me: false, best_n_score: 9_840, cumulative_score: 9_840, weeks_played: 3, last_week_score: 3_110, points: 3, wins: 1, draws: 0, losses: 2 },
      { rank: 4, player_id: 'u-ines', handle: 'Inès', is_me: false, best_n_score: 9_120, cumulative_score: 9_120, weeks_played: 3, last_week_score: 2_980, points: 3, wins: 1, draws: 0, losses: 2 },
      { rank: 5, player_id: 'u-sam', handle: 'Sam', is_me: false, best_n_score: 8_490, cumulative_score: 8_490, weeks_played: 3, last_week_score: 2_610, points: 1, wins: 0, draws: 1, losses: 2 },
    ],
    box_office: {
      week_key: '2026-W48',
      my_percentile: 15,
      my_tier_label: 'Top 15 %',
      my_rank: 18,
      active_players_count: 124,
      my_score: 3744,
      is_auto_renewed: false,
      tiers: [
        { label: 'Top 1 %', threshold_pct: 1, min_score: 6_200 },
        { label: 'Top 5 %', threshold_pct: 5, min_score: 4_850 },
        { label: 'Top 15 %', threshold_pct: 15, min_score: 3_500 },
        { label: 'Top 50 %', threshold_pct: 50, min_score: 2_100 },
      ],
      top_players: [
        { rank: 1, user_id: 'u-lea', handle: 'Léa', avatar: { espece: 'chat', fourrure: 1, tenue: 'ouvreur', chapeau: 'beret', accessoire: 'popcorn' }, score: 6_480, total_chips: 1_350, total_multi: 4.8, is_me: false },
        { rank: 2, user_id: 'u-hugo', handle: 'Hugo', avatar: { espece: 'ours', fourrure: 0, tenue: 'projectionniste', chapeau: 'feutre', accessoire: 'clap' }, score: 6_210, total_chips: 1_320, total_multi: 4.7, is_me: false },
        { rank: 3, user_id: 'u-tom', handle: 'Tom', avatar: { espece: 'renard', fourrure: 0, tenue: 'mariniere', chapeau: 'bob', accessoire: 'cassette' }, score: 5_840, total_chips: 1_270, total_multi: 4.6, is_me: false },
        { rank: 4, user_id: 'u-ines', handle: 'Inès', avatar: { espece: 'lapin', fourrure: 2, tenue: 'robe', chapeau: 'fleurs', accessoire: 'ticket' }, score: 5_490, total_chips: 1_220, total_multi: 4.5, is_me: false },
        { rank: 5, user_id: 'u-nina', handle: 'Nina', avatar: { espece: 'mouton', fourrure: 0, tenue: 'pull', chapeau: 'noeud', accessoire: 'soda' }, score: 5_180, total_chips: 1_190, total_multi: 4.35, is_me: false },
        { rank: 6, user_id: 'u-noah', handle: 'Noah', avatar: { espece: 'chien', fourrure: 1, tenue: 'teddy', chapeau: 'casquette', accessoire: null }, score: 4_960, total_chips: 1_180, total_multi: 4.2, is_me: false },
        { rank: 7, user_id: 'u-camille', handle: 'Camille', avatar: { espece: 'souris', fourrure: 0, tenue: 'confiseur', chapeau: 'bonnet', accessoire: 'esquimau' }, score: 4_820, total_chips: 1_150, total_multi: 4.19, is_me: false },
        { rank: 8, user_id: 'u-jules', handle: 'Jules', avatar: { espece: 'crocodile', fourrure: 0, tenue: 'trench', chapeau: 'melon', accessoire: null }, score: 4_610, total_chips: 1_125, total_multi: 4.1, is_me: false },
        { rank: 9, user_id: 'u-sam', handle: 'Sam', avatar: { espece: 'oiseau', fourrure: 2, tenue: 'hawai', chapeau: 'paille', accessoire: null }, score: 4_480, total_chips: 1_120, total_multi: 4.0, is_me: false },
        { rank: 10, user_id: 'u-zoe', handle: 'Zoé', avatar: { espece: 'heron', fourrure: 1, tenue: 'cire', chapeau: 'suroit', accessoire: 'lampe' }, score: 4_390, total_chips: 1_100, total_multi: 3.99, is_me: false },
      ],
    },
    hall_of_fame_weekly: [
      {
        category: 'box_office_king',
        category_label: 'Box-Office King',
        subtitle: 'Meilleure programmation de la semaine',
        user_id: 'u-lea',
        handle: 'Léa',
        avatar: { espece: 'chat', fourrure: 1, tenue: 'ouvreur', chapeau: 'beret', accessoire: 'popcorn' },
        score_label: '6 480 pts',
        detail: '1 350 jetons × 4,80 multi',
      },
      {
        category: 'meilleur_coup_inde',
        category_label: 'Meilleur Coup Indé',
        subtitle: 'Sans film du Top 3 ni Legendary+',
        user_id: 'u-tom',
        handle: 'Tom',
        avatar: { espece: 'renard', fourrure: 0, tenue: 'mariniere', chapeau: 'bob', accessoire: 'cassette' },
        score_label: '5 840 pts',
        detail: 'Exception Culturelle · Circuit Indé',
      },
      {
        category: 'plus_gros_braquage',
        category_label: 'Plus Gros Braquage',
        subtitle: testFilms[0]?.title || 'Spider-Man: Brand New Day',
        user_id: 'u-ines',
        handle: 'Inès',
        avatar: { espece: 'lapin', fourrure: 2, tenue: 'robe', chapeau: 'fleurs', accessoire: 'ticket' },
        score_label: '+1 840 pts',
        detail: 'Boîtier Gold · 5 490 pts avec vs 3 650 pts sans elle',
        metadata: {
          poster_path: testFilms[0]?.poster_url ?? null,
          case_display_name: 'Gold',
          room_number: 1,
        },
      },
    ],
  };
}

export function getDemoBoxOfficeLineup(
  userId: string,
  weekKey?: string | null,
): BoxOfficePlayerLineup {
  const demo = getDemoCineClubState();
  const top = demo.box_office.top_players ?? [];
  const player = top.find((p) => p.user_id === userId) ?? top[0];
  const playerIdx = Math.max(0, top.findIndex((p) => p.user_id === player.user_id));

  const pickFilm = (idx: number) => testFilms[idx % testFilms.length];

  const isTomInde = player.user_id === 'u-tom';
  const isInesHeist = player.user_id === 'u-ines';

  const casePool: Array<{ code: string; name: string; tier: number }> = [
    { code: 'holo_gold', name: 'Gold', tier: 3 },
    { code: 'holo_prismatic', name: 'Prismatique', tier: 2 },
    { code: 'holo_foil', name: 'Foil', tier: 1 },
    { code: 'none', name: 'Standard', tier: 0 },
    { code: 'holo_glitch', name: 'Glitch', tier: 4 },
  ];

  const stickerPool = [
    { code: 'copie_zero', name: 'Copie zéro', family: 'acquis' },
    { code: 'bouche_a_oreille', name: 'Bouche-à-oreille', family: 'pari' },
    { code: 'seance_privee', name: 'Séance privée', family: 'pari' },
    { code: 'ticket_stub', name: 'Talon de ticket', family: 'acquis' },
  ];

  const rooms: BoxOfficePlayerLineupRoom[] = [0, 1, 2, 3, 4].map((slotIdx) => {
    const filmIndex = isInesHeist
      ? slotIdx
      : isTomInde
        ? 4 + slotIdx
        : (playerIdx * 2 + slotIdx) % testFilms.length;
    const f = pickFilm(filmIndex);
    const chosenCase = isInesHeist && slotIdx === 0
      ? { code: 'holo_gold', name: 'Gold', tier: 3 }
      : isTomInde
        ? casePool[(slotIdx + 1) % 4]
        : casePool[(playerIdx + slotIdx) % casePool.length];
    const rarity = isTomInde
      ? (['rare', 'uncommon', 'epic', 'rare', 'common'] as const)[slotIdx]
      : isInesHeist && slotIdx === 0
        ? 'legendary'
        : (['legendary', 'epic', 'rare', 'uncommon', 'common'] as const)[(playerIdx + slotIdx) % 5];
    const boRank = isTomInde ? 6 + slotIdx : slotIdx === 0 ? 1 + (playerIdx % 3) : 4 + ((playerIdx + slotIdx) % 14);
    const chips = Math.max(110, Math.round((player.total_chips ?? 1150) * ([0.32, 0.23, 0.19, 0.15, 0.11][slotIdx])));
    const stickers =
      slotIdx === 0
        ? [stickerPool[0], stickerPool[1]]
        : slotIdx === 1
          ? [stickerPool[(playerIdx + 2) % stickerPool.length]]
          : slotIdx === 2
            ? [stickerPool[3]]
            : [];

    return {
      room_number: slotIdx + 1,
      title: f?.title || `Film ${slotIdx + 1}`,
      poster_path: f?.poster_url ?? null,
      rarity,
      case_finish_code: chosenCase.code,
      case_display_name: chosenCase.name,
      case_tier: chosenCase.tier,
      stickers,
      chips,
      box_office_rank: boRank,
    };
  });

  const combos = isTomInde
    ? [
        { code: 'exception_culturelle', display_name: 'Exception Culturelle', multi_add: 1.0 },
        { code: 'circuit_inde', display_name: 'Circuit Indé', multi_add: 0.6 },
      ]
    : isInesHeist
      ? [
          { code: 'affiche_complete', display_name: 'Affiche Complète', multi_add: 0.8 },
          { code: 'coups_de_coeur', display_name: 'Coups de Cœur', multi_add: 0.5 },
        ]
      : [
          { code: 'quinte_genre', display_name: 'Quinte de genre', multi_add: 1.0 },
          { code: 'tour_du_monde', display_name: 'Tour du monde', multi_add: 0.6 },
        ];

  return {
    week_key: weekKey || demo.box_office.week_key || '2026-W48',
    user_id: player.user_id,
    handle: player.handle,
    avatar: player.avatar ?? null,
    rank: player.rank,
    final_score: player.score,
    total_chips: player.total_chips ?? 1200,
    total_multi: player.total_multi ?? 4.2,
    is_auto_renewed: false,
    combos,
    rooms,
  };
}

export function simulateDemoPackOpening(): BoosterOpening {
  const pool = getDemoInventory();
  const picked = pool.slice(0, 5);
  return {
    opening_id: `demo-open-${Date.now()}`,
    booster_type: 'global',
    source: 'demo',
    is_god_pack: false,
    opened_at: new Date().toISOString(),
    cards: picked,
    remaining_booster_charges: 1,
    remaining_bonus_boosters: 1,
    remaining_shards_balance: 1240,
  };
}

export const FALLBACK_HALL_OF_FAME: HallOfFameEntry[] = [
  {
    id: 'hof-1',
    username: 'Léa',
    pull_type: 'iconic',
    card_title: testFilms[0]?.title || 'Spider-Man: Brand New Day',
    video_id: testFilms[0]?.youtube_trailer_id || 'film-1',
    rarity: 'iconic',
    holo_variant: 'holo_glitch',
    case_finish_code: 'holo_glitch',
    case_display_name: 'Glitch',
    case_tier: 4,
    poster_path: testFilms[0]?.poster_url ?? null,
    director: testFilms[0]?.director ?? null,
    release_year: testFilms[0]?.release_year ?? null,
    genres: testFilms[0]?.genres ?? [],
    origin_country: testFilms[0]?.origin_country?.[0] ?? null,
    runtime_minutes: testFilms[0]?.runtime_minutes ?? null,
    stickers: [
      { code: 'copie_zero', name: 'Copie zéro', family: 'acquis', zone: 'case_front', x: 65, y: -110, rot: 0.14, scale: 1.0 },
      { code: 'bouche_a_oreille', name: 'Bouche-à-oreille', family: 'pari', zone: 'case_front', x: -62, y: 105, rot: -0.12, scale: 0.96 },
    ],
    serial_number: null,
    edition_name: null,
    pulled_at: new Date(Date.now() - 1800 * 1000).toISOString(),
  },
  {
    id: 'hof-2',
    username: 'Tom',
    pull_type: 'mythic',
    card_title: testFilms[1]?.title || 'Dune : Deuxième Partie',
    video_id: testFilms[1]?.youtube_trailer_id || 'film-2',
    rarity: 'mythic',
    holo_variant: 'holo_gold',
    case_finish_code: 'holo_gold',
    case_display_name: 'Gold',
    case_tier: 3,
    poster_path: testFilms[1]?.poster_url ?? null,
    director: testFilms[1]?.director ?? null,
    release_year: testFilms[1]?.release_year ?? null,
    genres: testFilms[1]?.genres ?? [],
    origin_country: testFilms[1]?.origin_country?.[0] ?? null,
    runtime_minutes: testFilms[1]?.runtime_minutes ?? null,
    stickers: [
      { code: 'seance_privee', name: 'Séance privée', family: 'pari', zone: 'case_front', x: 58, y: 98, rot: -0.1, scale: 1.0 },
    ],
    serial_number: null,
    edition_name: null,
    pulled_at: new Date(Date.now() - 5400 * 1000).toISOString(),
  },
  {
    id: 'hof-3',
    username: 'Inès',
    pull_type: 'mythic',
    card_title: testFilms[2]?.title || 'Projet Dernière Chance',
    video_id: testFilms[2]?.youtube_trailer_id || 'film-3',
    rarity: 'mythic',
    holo_variant: 'holo_prismatic',
    case_finish_code: 'holo_prismatic',
    case_display_name: 'Prismatique',
    case_tier: 2,
    poster_path: testFilms[2]?.poster_url ?? null,
    director: testFilms[2]?.director ?? null,
    release_year: testFilms[2]?.release_year ?? null,
    genres: testFilms[2]?.genres ?? [],
    origin_country: testFilms[2]?.origin_country?.[0] ?? null,
    runtime_minutes: testFilms[2]?.runtime_minutes ?? null,
    stickers: [
      { code: 'ticket_stub', name: 'Talon de ticket', family: 'acquis', zone: 'case_front', x: -55, y: -95, rot: 0.11, scale: 0.98 },
    ],
    serial_number: null,
    edition_name: null,
    pulled_at: new Date(Date.now() - 12_600 * 1000).toISOString(),
  },
];

export const FALLBACK_EVENT: ActiveEventData = {
  slug: 'boitiers-hiver-2026',
  name: 'Boîtiers d’Hiver',
  sponsor_name: 'filmarena',
  max_supply: 500,
  minted_count: 312,
  starts_at: new Date(Date.now() - 2 * 86400 * 1000).toISOString(),
  ends_at: new Date(Date.now() + 5 * 86400 * 1000).toISOString(),
  rules: [
    'Boîtier saisonnier rangé au palier 2 (+0,2 multi sur toute ta programmation).',
    'Tirage dans les packs globaux pendant toute la durée de l’événement.',
  ],
  top_serials: [
    { serial_number: 1, username: 'Léa', card_title: testFilms[0]?.title || 'Film #1', pulled_at: new Date(Date.now() - 86400 * 1000).toISOString() },
  ],
};

export const FALLBACK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n-1',
    kind: 'recharge',
    title: 'Pack gratuit prêt',
    body: 'Un pack gratuit est disponible au guichet.',
    link_path: '/open',
    is_read: false,
    created_at: new Date(Date.now() - 900 * 1000).toISOString(),
  },
  {
    id: 'n-2',
    kind: 'system',
    title: 'Tape Report publié',
    body: 'Ta programmation : 3 744. Victoire contre @Léa.',
    link_path: '/tape-report',
    is_read: false,
    created_at: new Date(Date.now() - 7200 * 1000).toISOString(),
  },
];

export const FALLBACK_PUBLIC_SUBMISSIONS: SubmissionItem[] = [];
export const FALLBACK_HUB_PRESENCE: HubPresenceUser[] = [];
export const FALLBACK_HUB_OFFERS: HubOfferItem[] = [];

export const FALLBACK_COSMETICS: CosmeticItem[] = [
  { code: 'frame_projection', name: 'Cadre Projection', category: 'case', price_shards: 500, description: 'Bordure cosmétique pour ta vitrine (sans effet sur le score).', preview_color: 'var(--accent)' },
  { code: 'frame_festival', name: 'Cadre Festival', category: 'case', price_shards: 1200, description: 'Bordure dorée pour ta vitrine (sans effet sur le score).', preview_color: 'var(--gold)' },
];

export const FALLBACK_QUESTS: QuestsData = {
  quests: [
    {
      quest_code: 'daily_open_2_packs',
      title: 'Ouverture au guichet',
      description: 'Ouvre 2 packs aujourd’hui',
      frequency: 'daily',
      period_key: new Date().toISOString().slice(0, 10),
      progress: 1,
      target: 2,
      reward_shards: 50,
      reward_boosters: 0,
      completed: false,
      claimed_at: null,
    },
    {
      quest_code: 'daily_programme_5',
      title: 'Salles complètes',
      description: 'Compose 5 films dans ta prochaine programmation',
      frequency: 'daily',
      period_key: new Date().toISOString().slice(0, 10),
      progress: 3,
      target: 5,
      reward_shards: 50,
      reward_boosters: 0,
      completed: false,
      claimed_at: null,
    },
    {
      quest_code: 'daily_recycle_2',
      title: 'Atelier Bobines',
      description: 'Recycle 2 doublons aujourd’hui',
      frequency: 'daily',
      period_key: new Date().toISOString().slice(0, 10),
      progress: 0,
      target: 2,
      reward_shards: 50,
      reward_boosters: 0,
      completed: false,
      claimed_at: null,
    },
  ],
  daily_bonus: {
    claimed: 1,
    target: 3,
    reward_shards: 50,
    granted: false,
  },
};

// Box Sets conservés dormants (SPEC §6)
export function setOfflineBoxPin(_slug: string | null): void {}
export function getFallbackBoxSets(): BoxSetSummary[] {
  return [];
}
export function getFallbackBoxSetDetail(_slug: string): BoxSetDetail | null {
  return null;
}
export function getFallbackBoxShort(_videoId: string): ShortMeta | null {
  return null;
}
