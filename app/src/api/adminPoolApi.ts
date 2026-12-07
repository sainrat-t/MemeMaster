/** Admin Pool & Case Config API client (EPIC-01 Phase 1 & EPIC-02 E2-S5). */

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
  const resp = await fetch(path, {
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
  active_pool_count: number;
  target_min_films: number;
  target_max_films: number;
  by_status: Record<string, number>;
  active_by_rarity: Record<string, number>;
  post_publication_corrections_count: number;
  avg_entry_session_seconds: number | null;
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
};
