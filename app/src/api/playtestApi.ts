/** Player-facing Playtest #1 API client for Mon Top 5 & Weekly Tape Report (EPIC-04 E4-S5 & EPIC-05 E5-S4). */

import { apiRequest } from './client';

export interface LineupSlotSnapshot {
  room_number: number;
  user_card_id?: string | null;
  film_id?: string | null;
  tmdb_id?: number | null;
  video_id: string;
  title: string;
  poster_path?: string | null;
  film_status: 'UPCOMING' | 'IN_THEATERS' | 'POSTPONED' | 'ARCHIVED' | string;
  origin_country?: string | null;
  genres: string[];
  cast: string[];
  directors: string[];
  runtime_minutes: number;
  release_copies?: number | null;
  first_day_seances?: number | null;
  week_number: number;
  current_rarity: string;
  rarity_at_pull: string;
  case_finish_code: string;
  case_tier: number;
  case_display_name: string;
  case_multi_add: number;
  case_multi_times: number;
  stickers: Array<{
    is_decorative?: boolean;
    code: string;
    family?: string | null;
    rarity?: string | null;
    actor_name?: string | null;
    director_name?: string | null;
  }>;
  alignment_pct?: number | null;
}

export interface LineupRoom {
  room_number: number;
  slot: LineupSlotSnapshot | null;
}

export interface TriggeredComboOut {
  family: string;
  code: string;
  display_name: string;
  multi_add: number;
  surcharges_used: number;
  room_numbers: number[];
  detail: string;
}

export interface ComboProgressOut {
  code: string;
  family: string;
  display_name: string;
  multi_add: number;
  triggered: boolean;
  current: number;
  target: number;
  pct: number;
  unit: string;
  label: string;
  matching_rooms: number[];
  surcharges_used: number;
}

export interface DraftPreviewOut {
  filled_rooms_count: number;
  combos: TriggeredComboOut[];
  combo_progress?: ComboProgressOut[];
  combo_multi_add: number;
  case_multi_add: number;
  static_sticker_multi_add: number;
  static_base_multi: number;
  static_times_multi: number;
  static_total_multi: number;
  pending_paris_count: number;
  has_llama: boolean;
  alerts: Array<{
    code: string;
    severity: 'info' | 'warning';
    room_number?: number;
    title?: string;
    message: string;
  }>;
}

export interface DraftLineupOut {
  lineup_id: string | null;
  week_key: string;
  week_start_date: string;
  status: 'draft';
  lock_at: string;
  rooms: LineupRoom[];
  preview: DraftPreviewOut;
}

export interface InTheatersLineupOut {
  lineup_id: string;
  week_key: string;
  week_start_date: string;
  status: 'locked';
  is_auto_renewed: boolean;
  locked_at: string | null;
  fog_lifted: boolean;
  fog_lifted_at: string | null;
  tape_report_target_at: string;
  rooms: LineupRoom[];
  preview?: DraftPreviewOut;
}

export interface CurrentLineupsState {
  in_theaters: InTheatersLineupOut | null;
  next_draft: DraftLineupOut;
  latest_published_report: {
    week_key: string;
    final_score: number;
    total_chips: number;
    total_multi: number;
    percentile_rank: number | null;
    published_at: string | null;
  } | null;
  current_week_key?: string;
  is_current_week_locked?: boolean;
  moment_du_jour: 'jour' | 'soir' | 'nuit';
  weekly_metric: 'entrees' | 'seances' | string;
}

export interface ComboRulebookOut {
  max_surcharges_per_combo: number;
  max_combos_per_family: number;
  combos: Array<{
    code: string;
    family: string;
    display_name: string;
    condition: string;
    multi_add: number;
  }>;
}

export interface PublishedWeekSummary {
  week_key: string;
  week_start_date: string;
  published_at: string | null;
  metric_used: string | null;
  config_version: string | null;
  recalc_count: number;
  played: boolean;
  final_score: number | null;
  total_chips: number | null;
  total_multi: number | null;
  percentile_rank: number | null;
}

export interface StickerEvalOut {
  code: string;
  name: string;
  family: string;
  triggered: boolean;
  multi_add: number;
  multi_times: number;
  chips_add: number;
  reason: string;
  copied_from_room?: number | null;
  copied_code?: string | null;
  copied_name?: string | null;
}

export interface SlotBreakdownOut {
  room_number: number;
  film_id: string | null;
  video_id: string;
  title: string;
  poster_path: string | null;
  film_status: string;
  is_dead: boolean;
  dead_reason: string | null;
  current_rarity: string;
  rarity_at_pull: string;
  week_number: number;
  metric_value: number | null;
  salles: number | null;
  rank: number | null;
  metric_chips: number;
  top20_chips: number;
  immunite_floor_applied: boolean;
  echo_chips: number;
  slot_total_chips: number;
  case_finish_code: string;
  case_tier: number;
  case_display_name: string;
  case_multi_add: number;
  case_multi_times: number;
  stickers: StickerEvalOut[];
}

export interface WeeklyTapeReportResponse {
  published: boolean;
  status: 'waiting' | 'published';
  week_key: string | null;
  week_start_date?: string;
  published_at?: string | null;
  metric_used?: string | null;
  config_version?: string | null;
  recalc_count?: number;
  last_recalc_at?: string | null;
  message?: string;
  played?: boolean;
  lineup_score?: {
    lineup_id: string;
    is_auto_renewed: boolean;
    metric_used: string;
    config_version: string;
    total_chips: number;
    base_multi: number;
    times_multi: number;
    total_multi: number;
    final_score: number;
    percentile_rank: number | null;
    rank_position: number | null;
    active_players_count: number | null;
    combos: TriggeredComboOut[];
    breakdown: {
      combo_multi_add: number;
      case_multi_add: number;
      sticker_multi_add: number;
      base_multi: number;
      times_multi: number;
      total_multi: number;
      total_chips: number;
      final_score: number;
      slots: SlotBreakdownOut[];
    };
    recalc_count: number;
  } | null;
  collection_events?: {
    upgrades: Array<{
      film_id: string;
      title: string;
      rank: number;
      old_rarity: string;
      new_rarity: string;
      owned_copies: number;
      upgraded_label: string | null;
    }>;
    archives: Array<{
      film_id: string;
      title: string;
      last_showing_date: string;
      label: string;
      owned_copies: number;
      career_stats?: {
        best_rank: number | null;
        total_entrees: number;
        total_seances: number;
        weeks_in_theaters: number;
      };
    }>;
  };
}

export const playtestApi = {
  getCurrentLineups: () => apiRequest<CurrentLineupsState>('/api/lineup/current'),
  getDraftLineup: (weekKey?: string) => {
    const qs = weekKey ? `?week_key=${encodeURIComponent(weekKey)}` : '';
    return apiRequest<DraftLineupOut>(`/api/lineup/draft${qs}`);
  },
  putDraftLineup: (payload: {
    week_key?: string;
    slots: Array<{ room_number: number; user_card_id: string | null }>;
  }) =>
    apiRequest<DraftLineupOut>('/api/lineup/draft', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getComboRulebook: () => apiRequest<ComboRulebookOut>('/api/lineup/combos'),
  listPublishedWeeks: () => apiRequest<PublishedWeekSummary[]>('/api/tape-report/weeks'),
  getWeeklyTapeReport: (weekKey?: string) =>
    apiRequest<WeeklyTapeReportResponse>(
      weekKey
        ? `/api/tape-report/weeks/${encodeURIComponent(weekKey)}`
        : '/api/tape-report/weeks/latest',
    ),
};
