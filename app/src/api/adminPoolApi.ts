/** Admin Pool & Case Config API client (EPIC-01 Phase 1 & EPIC-02 E2-S5). */
import { resolveApiUrl } from '../native/runtime';

const ADMIN_TOKEN_KEY = 'filmarena_admin_token';

export function getStoredAdminToken(): string {
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAdminToken(token: string): void {
  try {
    if (token.trim()) {
      window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token.trim());
    } else {
      window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredAdminToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['X-Admin-Token'] = token;
  }
  const resp = await fetch(resolveApiUrl(path), {
    ...init,
    credentials: 'include',
    headers,
  });
  if (!resp.ok) {
    let detail = `HTTP ${resp.status}`;
    try {
      const body = (await resp.json()) as { detail?: unknown };
      if (typeof body?.detail === 'string') {
        detail = body.detail;
      } else if (Array.isArray(body?.detail)) {
        detail = body.detail
          .map((item) => {
            if (typeof item === 'string') return item;
            if (item && typeof item === 'object') {
              const rec = item as { loc?: unknown[]; msg?: string };
              const loc = Array.isArray(rec.loc) ? rec.loc.join('.') : '';
              return loc && rec.msg ? `${loc}: ${rec.msg}` : rec.msg || JSON.stringify(item);
            }
            return String(item);
          })
          .join(' · ');
      } else if (body?.detail && typeof body.detail === 'object') {
        detail = JSON.stringify(body.detail);
      }
    } catch {
      // keep status text
    }
    throw new Error(detail);
  }
  return (await resp.json()) as T;
}

export interface PoolSummary {
  current_week_key: string;
  current_week_start_date: string;
  weekly_metric: 'entrees' | 'seances' | string;
  tape_report_publish_mode?: 'manual' | 'auto' | string;
  top20_rank_source?: 'manual' | 'seances' | string;
  novelty_injection_timing?: 'tuesday_1701' | 'wednesday_1500' | string;
  auto_archive_min_seances?: number;
  active_pool_count: number;
  target_min_films: number;
  target_max_films: number;
  by_status: Record<string, number>;
  active_by_rarity: Record<string, number>;
  post_publication_corrections_count: number;
  avg_entry_session_seconds: number | null;
}

export interface AutomationConfigState {
  changed_keys?: string[];
  weekly_metric: 'entrees' | 'seances';
  tape_report_publish_mode: 'manual' | 'auto';
  top20_rank_source: 'manual' | 'seances';
  novelty_injection_timing: 'tuesday_1701' | 'wednesday_1500';
  auto_archive_min_seances: number;
}

export interface TmdbPreview {
  tmdb_id: number;
  title: string;
  original_title: string | null;
  tagline: string | null;
  poster_path: string | null;
  trailer_youtube_key: string | null;
  origin_country: string | null;
  genres: string[];
  cast: string[];
  directors: string[];
  runtime_minutes: number | null;
  certification_fr: string | null;
  original_language: string | null;
  release_date: string | null;
  inferred_status: string;
  inferred_week_number: number;
  mdblist_critic_score: number | null;
  tmdb_popularity: number | null;
}

export interface AdminFilm {
  id: string;
  tmdb_id: number;
  video_id: string;
  title: string;
  original_title: string | null;
  tagline: string | null;
  poster_path: string | null;
  trailer_youtube_key: string | null;
  origin_country: string | null;
  genres: string[];
  cast: string[];
  directors: string[];
  runtime_minutes: number | null;
  certification_fr: string | null;
  original_language: string | null;
  traits_frozen_at: string | null;
  release_date: string | null;
  effective_release_date: string | null;
  release_copies: number | null;
  status: 'UPCOMING' | 'IN_THEATERS' | 'POSTPONED' | 'ARCHIVED';
  week_number: number;
  current_rarity: string;
  initial_rarity: string;
  wave_key: string | null;
  wave_rank: number | null;
  hype_signal?: {
    yt_fr_views?: number;
    tmdb_popularity?: number;
    hype_score?: number;
    raw_quota_rarity?: string;
    final_rarity?: string;
    needs_review?: boolean;
    formula_version?: string;
  } | null;
  critic_score: number | null;
  critic_score_source: string | null;
  archived_at: string | null;
  last_showing_date: string | null;
  source: string;
  weekly_stat: {
    id: string;
    week_key: string;
    week_start_date: string;
    entrees: number | null;
    seances: number | null;
    salles: number | null;
    rank: number | null;
    source: string;
    is_published: boolean;
    published_at: string | null;
  } | null;
  career_stats: {
    best_rank: number | null;
    total_entrees: number;
    total_seances: number;
    weeks_in_theaters: number;
    peak_salles: number | null;
  } | null;
}

export interface AuditLogRow {
  id: string;
  actor: string;
  action: string;
  entity_type: string;
  entity_id: string;
  field_name: string | null;
  old_value: unknown;
  new_value: unknown;
  after_publication: boolean;
  session_duration_seconds: number | null;
  notes: string | null;
  created_at: string;
}

export const adminPoolApi = {
  getSummary: () => adminFetch<PoolSummary>('/api/admin/pool/summary'),
  listFilms: (params?: { status?: string; rarity?: string; q?: string; week_key?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.rarity) qs.set('rarity', params.rarity);
    if (params?.q) qs.set('q', params.q);
    if (params?.week_key) qs.set('week_key', params.week_key);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminFetch<AdminFilm[]>(`/api/admin/pool/films${suffix}`);
  },
  previewTmdb: (tmdbId: number) =>
    adminFetch<TmdbPreview>(`/api/admin/pool/tmdb-preview/${encodeURIComponent(String(tmdbId))}`),
  importFilms: (
    items: Array<{
      tmdb_id: number;
      rarity?: string;
      release_copies?: number | null;
      critic_score?: number | null;
      status?: string | null;
      week_number?: number | null;
    }>,
  ) =>
    adminFetch<{
      imported_count: number;
      updated_count: number;
      results: Array<{ created: boolean; film: AdminFilm }>;
      errors: Array<{ tmdb_id: number; error: string }>;
    }>('/api/admin/pool/films/import', {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),
  updateFilm: (
    filmId: string,
    payload: {
      current_rarity?: string;
      release_copies?: number | null;
      critic_score?: number | null;
      status?: string;
      effective_release_date?: string | null;
      week_number?: number;
      last_showing_date?: string | null;
      notes?: string;
      session_duration_seconds?: number;
    },
  ) =>
    adminFetch<AdminFilm>(`/api/admin/pool/films/${encodeURIComponent(filmId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteFilm: (filmId: string) =>
    adminFetch<{ deleted: boolean; film_id: string; title: string }>(
      `/api/admin/pool/films/${encodeURIComponent(filmId)}`,
      { method: 'DELETE' },
    ),
  bulkDeleteFilms: (payload: {
    film_ids?: string[];
    under_60_min?: boolean;
    max_runtime_minutes?: number;
    notes?: string;
  }) =>
    adminFetch<{
      deleted_count: number;
      skipped_owned_count: number;
      deleted_titles: string[];
      skipped_titles: string[];
    }>('/api/admin/pool/films/bulk-delete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  bulkUpdateStatus: (payload: { film_ids: string[]; status: string; notes?: string }) =>
    adminFetch<{ updated_count: number; status: string }>('/api/admin/pool/films/bulk-status', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  refreshCriticScores: (payload?: { only_missing?: boolean; film_ids?: string[] }) =>
    adminFetch<{
      checked: number;
      updated: number;
      unchanged: number;
      missing_on_mdblist: number;
    }>('/api/admin/pool/films/refresh-critic-scores', {
      method: 'POST',
      body: JSON.stringify(payload || { only_missing: true }),
    }),
  saveWeeklyStats: (payload: {
    week_key?: string;
    week_start_date?: string;
    rows: Array<{
      film_id?: string;
      tmdb_id?: number;
      entrees?: number | null;
      seances?: number | null;
      salles?: number | null;
      rank?: number | null;
      critic_score?: number | null;
    }>;
    session_duration_seconds?: number;
    notes?: string;
  }) =>
    adminFetch<{
      week_key: string;
      created: number;
      updated: number;
      post_publication_edits: number;
      needs_recalc: boolean;
      errors: string[];
    }>('/api/admin/pool/weekly-stats', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  importTable: (payload: {
    mode: 'pool' | 'weekly';
    raw_text: string;
    week_key?: string;
    session_duration_seconds?: number;
  }) =>
    adminFetch<Record<string, unknown>>('/api/admin/pool/import-table', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  publishWeek: (weekKey: string, payload?: { is_recalc?: boolean; notes?: string }) =>
    adminFetch<{
      week_key: string;
      published_films: number;
      top20_count: number;
      action: string;
      published_at: string;
    }>(`/api/admin/pool/weeks/${encodeURIComponent(weekKey)}/publish`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  listAuditLogs: (afterPublication?: boolean) => {
    const qs = afterPublication !== undefined ? `?after_publication=${String(afterPublication)}` : '';
    return adminFetch<AuditLogRow[]>(`/api/admin/pool/audit-logs${qs}`);
  },
  // --- Sprint 2: Lock, Staged Tape Report, Publish, Recalc, Config & Playtest M§20 ---
  lockWeek: (weekKey: string, payload?: { lift_fog_immediately?: boolean }) =>
    adminFetch<LockWeekResult>(
      `/api/admin/lineups/weeks/${encodeURIComponent(weekKey)}/lock`,
      { method: 'POST', body: JSON.stringify(payload || {}) },
    ),
  previewTapeReport: (weekKey: string) =>
    adminFetch<StagedTapeReportPreview>(
      `/api/admin/tape-report/weeks/${encodeURIComponent(weekKey)}/preview`,
    ),
  publishTapeReport: (weekKey: string, payload?: { is_recalc?: boolean; notes?: string }) =>
    adminFetch<PublishTapeReportResult>(
      `/api/admin/tape-report/weeks/${encodeURIComponent(weekKey)}/publish`,
      { method: 'POST', body: JSON.stringify(payload || {}) },
    ),
  recalculateTapeReport: (weekKey: string, payload?: { notes?: string }) =>
    adminFetch<PublishTapeReportResult>(
      `/api/admin/tape-report/weeks/${encodeURIComponent(weekKey)}/recalculate`,
      { method: 'POST', body: JSON.stringify(payload || {}) },
    ),
  // --- Sprint 6: Phase 2 Automation Config & Triggers (E1-A3, E1-A4, E5-S7) ---
  getAutomationConfig: () => adminFetch<AutomationConfigState>('/api/admin/pool/automation-config'),
  updateAutomationConfig: (payload: Partial<Omit<AutomationConfigState, 'changed_keys'>>) =>
    adminFetch<AutomationConfigState>('/api/admin/pool/automation-config', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  triggerAutoIngestWave: (payload?: { target_wednesday?: string }) =>
    adminFetch<Record<string, unknown>>('/api/admin/pool/auto/ingest-wave', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  triggerAutoDailyShowtimes: (payload?: { target_date?: string }) =>
    adminFetch<Record<string, unknown>>('/api/admin/pool/auto/daily-showtimes', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  triggerAutoMaintenance: (payload?: {
    week_key?: string;
    run_postponed_check?: boolean;
    run_archival?: boolean;
  }) =>
    adminFetch<Record<string, unknown>>('/api/admin/pool/auto/maintenance', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  triggerAutoTapeReportTick: (payload?: { week_key?: string }) =>
    adminFetch<Record<string, unknown>>('/api/admin/tape-report/auto-tick', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  getPlaytestMetrics: (weekKey?: string) => {
    const qs = weekKey ? `?week_key=${encodeURIComponent(weekKey)}` : '';
    return adminFetch<PlaytestDashboardData>(`/api/admin/playtest/metrics${qs}`);
  },
  getAllConfigs: () => adminFetch<Record<string, Record<string, unknown>>>('/api/admin/config'),
  updateConfig: (key: string, value_json: Record<string, unknown>, description?: string) =>
    adminFetch<{ key: string; value_json: Record<string, unknown>; config_version?: string }>(
      `/api/admin/config/${encodeURIComponent(key)}`,
      { method: 'PUT', body: JSON.stringify({ value_json, description }) },
    ),
  listCaseTiers: () => adminFetch<AdminCaseTier[]>('/api/admin/cases/tiers'),
  updateCaseTier: (
    tier: number,
    payload: {
      display_name?: string;
      multi_add?: number;
      multi_times?: number;
      recycle_multiplier?: number;
      drop_budget?: number;
    },
  ) =>
    adminFetch<AdminCaseTier>(`/api/admin/cases/tiers/${tier}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  listStickers: () => adminFetch<AdminStickerDef[]>('/api/admin/stickers'),
  updateSticker: (
    code: string,
    payload: {
      drop_rate?: number;
      is_active?: boolean;
      effect_params_json?: Record<string, unknown>;
    },
  ) =>
    adminFetch<AdminStickerDef>(`/api/admin/stickers/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  listPlayers: (params?: { q?: string; include_guests?: boolean; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.include_guests !== undefined) {
      qs.set('include_guests', String(params.include_guests));
    }
    if (params?.limit) qs.set('limit', String(params.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminFetch<AdminPlayersResponse>(`/api/admin/players${suffix}`);
  },
  grantBonusBoosters: (payload: {
    scope: 'selected' | 'all_registered' | 'all';
    user_ids?: string[];
    amount: number;
    title?: string;
    message: string;
  }) =>
    adminFetch<GrantBonusBoostersResult>('/api/admin/gifts/boosters', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listGiftHistory: (limit = 25) =>
    adminFetch<AdminGiftHistoryRow[]>(`/api/admin/gifts/history?limit=${encodeURIComponent(String(limit))}`),
};

export interface LockWeekResult {
  week_key: string;
  already_locked: boolean;
  status: string;
  locked_count: number;
  locked_drafts_count?: number;
  auto_renewed_count: number;
  frozen_cards_count: number;
  cancelled_trades_count: number;
  locked_at: string | null;
  fog_lifted_at: string | null;
}

export interface StagedTapeReportPreview {
  week_key: string;
  week_start_date: string;
  run_status: string;
  is_already_published: boolean;
  metric_used: 'entrees' | 'seances' | string;
  config_version: string;
  staged_stats_count: number;
  locked_lineups_count: number;
  missing_stats_films: Array<{ film_id: string; title: string }>;
  score_summary: { min: number | null; median: number | null; max: number | null };
  player_previews: Array<{
    lineup_id: string;
    user_id: string;
    username: string;
    is_auto_renewed: boolean;
    total_chips: number;
    base_multi: number;
    times_multi: number;
    total_multi: number;
    final_score: number;
    combos: Array<{ code: string; display_name: string; multi_add: number }>;
  }>;
  pending_upgrades: Array<{
    film_id: string;
    title: string;
    rank: number;
    old_rarity: string;
    new_rarity: string;
    open_trades_to_cancel: number;
  }>;
  archived_films: Array<{ film_id: string; title: string; last_showing_date: string }>;
}

export interface PublishTapeReportResult {
  week_key: string;
  already_published: boolean;
  action: string;
  published_films?: number;
  top20_count?: number;
  scored_lineups: number;
  unfrozen_cards?: number;
  cancelled_trades?: number;
  notified_players?: number;
  pushes_created?: number;
  recalc_count: number;
  metric_used: string | null;
  config_version: string | null;
  published_at: string | null;
  upgrades: Array<Record<string, unknown>>;
  archives: Array<Record<string, unknown>>;
  recalc_deltas?: Array<{
    user_id: string;
    old_score: number;
    new_score: number;
    delta: number;
  }>;
}

export interface AdminCaseTier {
  tier: number;
  code: string;
  display_name: string;
  multi_add: number;
  multi_times: number;
  recycle_multiplier: number;
  drop_budget: number;
}

export interface AdminStickerDef {
  code: string;
  name: string;
  pool_type: string;
  drop_rate: number;
  is_active: boolean;
  family?: string | null;
  rarity?: string | null;
  effect_params?: Record<string, unknown> | null;
}

export interface PlaytestWeeklyMetricRow {
  week_key: string;
  week_start_date: string;
  metric_used: string;
  config_version: string;
  active_pool_size: number;
  total_lineups: number;
  active_lineups: number;
  auto_renewed_lineups: number;
  auto_renewed_pct: number;
  combo_multi_share_median: number | null;
  small_film_top5_pct: number | null;
  score_p10: number | null;
  score_p50: number | null;
  score_p90: number | null;
  score_p90_p10_ratio: number | null;
  top_combo_code: string | null;
  top_combo_pct: number | null;
  combo_distribution: Record<string, { count: number; pct: number }>;
  active_vs_casual_top5_gap: number | null;
  manual_entry_duration_seconds: number;
  post_publish_corrections_count: number;
}

export interface PlaytestDashboardData {
  config_version: string;
  weekly_metric: string;
  active_pool_size: number;
  targets_m20: Record<string, { min?: number; max?: number; label: string }>;
  operational_totals: {
    total_manual_entry_duration_seconds: number;
    total_post_publish_corrections_count: number;
  };
  drops_observed_vs_configured: {
    total_packs_opened: number;
    total_cards_drawn: number;
    packs_with_sticker_pct: number;
    avg_bonus_stickers_per_pack: number;
    configured_guaranteed_stickers_per_pack: number;
    rarities: Array<{
      rarity: string;
      observed_count: number;
      observed_rate: number;
      configured_rate: number;
      delta_pp: number;
    }>;
    case_tiers: Array<{
      tier: number;
      name: string;
      observed_count: number;
      observed_rate: number;
      configured_rate: number;
      delta_pp: number;
    }>;
    top_stickers: Array<{ code: string; count: number }>;
  };
  weekly_metrics: PlaytestWeeklyMetricRow[];
  runs: Array<{
    week_key: string;
    week_start_date: string;
    status: string;
    locked_at: string | null;
    fog_lifted_at: string | null;
    published_at: string | null;
    published_by: string | null;
    metric_used: string | null;
    config_version: string | null;
    recalc_count: number;
    upgrades_count: number;
    archives_count: number;
  }>;
}

export interface AdminPlayerRow {
  id: string;
  username: string | null;
  email: string | null;
  is_guest: boolean;
  role: string;
  bonus_boosters: number;
  booster_charges: number;
  shards_balance: number;
  tutorial_completed: boolean;
  created_at: string | null;
  last_seen_at: string | null;
}

export interface AdminPlayersResponse {
  total_players: number;
  registered_players: number;
  guest_players: number;
  players: AdminPlayerRow[];
}

export interface GrantBonusBoostersResult {
  granted_count: number;
  amount_per_player: number;
  total_boosters_granted: number;
  title: string;
  message: string;
  recipients: Array<{
    id: string;
    username: string | null;
    is_guest: boolean;
    bonus_boosters: number;
  }>;
}

export interface AdminGiftHistoryRow {
  id: string;
  created_at: string | null;
  actor: string;
  scope: string;
  amount: number;
  recipients_count: number;
  total_boosters_granted: number;
  title: string;
  message: string;
  recipient_labels: string[];
}
