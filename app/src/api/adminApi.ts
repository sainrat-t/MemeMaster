import { apiRequest } from './client';
import type { ShortMeta } from './types';

const ADMIN_TOKEN_KEY = 'mm_admin_token';

export function getStoredAdminToken(): string {
  return sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
}

export function setStoredAdminToken(token: string): void {
  const trimmed = token.trim();
  if (trimmed) {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, trimmed);
  } else {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  }
}

export type CurationShortStatus =
  | 'pending_review'
  | 'ready_to_publish'
  | 'active'
  | 'suspended'
  | 'rejected'
  | 'lost_media';
export type ChannelStatusCode = 'whitelisted' | 'blacklisted' | 'candidate' | 'reserved_collab';
export type ShortReviewDecision =
  | 'stage'
  | 'approve'
  | 'reject'
  | 'pending_review'
  | 'suspended'
  | 'lost_media';

export interface AiVerdictPayload {
  is_valid_original?: boolean;
  clean_title?: string;
  theme?: string;
  quality_score?: number;
  rejection_reason?: string | null;
  admin_rejection_reason?: string | null;
  source?: string;
  model?: string;
  [key: string]: unknown;
}

export interface AdminCurationShort extends ShortMeta {
  raw_title: string;
  ai_quality_score: number | null;
  ai_verdict_json: AiVerdictPayload | null;
  discovered_by_user_id: string | null;
  release_batch_id?: string | null;
  release_batch_name?: string | null;
  created_at: string | null;
  stats_updated_at: string | null;
}

export interface AdminCurationBatchShortPreview {
  video_id: string;
  clean_title: string;
  channel_title: string;
  theme: string;
  tag: string | null;
  current_rarity: string;
  status: string;
  view_count: number;
  ai_quality_score: number | null;
  thumbnail_url: string;
}

export interface AdminCurationBatch {
  id: string;
  name: string;
  description: string | null;
  theme_focus: string | null;
  status: 'draft' | 'published';
  notify_users: boolean;
  notification_title: string | null;
  notification_body: string | null;
  published_count: number;
  notified_users_count: number;
  published_at: string | null;
  created_at: string | null;
  total_shorts: number;
  ready_shorts_count: number;
  active_shorts_count: number;
  themes_breakdown: Record<string, number>;
  rarities_breakdown: Record<string, number>;
  shorts_preview: AdminCurationBatchShortPreview[];
}

export interface AdminCurationStats {
  total_shorts: number;
  shorts_by_status: Record<string, number>;
  shorts_by_theme: Record<
    string,
    {
      active: number;
      ready_to_publish?: number;
      pending_review: number;
      suspended?: number;
      rejected: number;
      lost_media: number;
      total: number;
    }
  >;
  shorts_by_rarity: Record<string, number>;
  total_channels: number;
  channels_by_status: Record<string, number>;
  submissions_pending: number;
  avg_ai_score_pending: number | null;
  batches_by_status?: Record<string, number>;
  unassigned_ready_count?: number;
  curation_flagged_suspended?: number;
}

export interface AdminCatalogRefreshRun {
  id: string;
  triggered_by: string;
  is_simulation: boolean;
  started_at: string;
  completed_at: string | null;
  checked_shorts: number;
  stats_updated: number;
  rarity_promotions: number;
  newly_suspended: number;
  recovered_shorts: number;
  curation_flagged: number;
  lost_media_marked: number;
  cancelled_trades: number;
  notifications_created: number;
  pushes_queued: number;
  youtube_quota_units: number;
  notes: string | null;
}

export interface AdminCatalogRefreshStatus {
  last_refresh_at: string | null;
  days_since_last_refresh: number | null;
  days_until_youtube_deadline: number | null;
  warning_level: 'ok' | 'warning' | 'overdue' | 'never_run';
  youtube_api_configured: boolean;
  youtube_db_purge_enabled: boolean;
  suspended_count: number;
  curation_review_suspended_count: number;
  lost_media_count: number;
  recent_runs: AdminCatalogRefreshRun[];
}

export type DevSimulationScenario =
  | 'full_tape_report'
  | 'multi_level_upgrade'
  | 'erase_with_7d_rule'
  | 'step_1_suspend'
  | 'step_2_before_7d'
  | 'step_3_after_7d_erase'
  | 'cleanup';

export interface AdminDevSimulationResult {
  scenario: DevSimulationScenario;
  target_user_id: string;
  target_username: string | null;
  timezone?: string | null;
  removed_simulation_shorts?: number;
  seven_day_trace?: Record<string, string>;
  refresh_runs?: AdminCatalogRefreshRun[];
  latest_push?: {
    id: string;
    title: string;
    body: string;
    status: string;
    scheduled_for: string;
    sent_at: string | null;
  } | null;
  pending_tape_report?: {
    has_pending: boolean;
    total_items: number;
    upgrades_count: number;
    erased_count: number;
    items: Array<{
      video_id: string;
      change_type: 'erased' | 'upgrade';
      old_rarity: string;
      new_rarity: string;
      levels_gained: number;
      owned_copies: number;
      copies_left: number;
    }>;
  };
}

export interface AdminCuratedChannel {
  channel_id: string;
  uploads_playlist_id: string;
  title: string;
  default_theme: string;
  status: ChannelStatusCode;
  last_harvested_at: string | null;
  notes: string | null;
  total_shorts: number;
  pending_shorts: number;
  active_shorts: number;
}

export interface AdminSubmissionRow {
  id: string;
  video_id: string;
  submitted_url: string;
  status: string;
  rejection_reason: string | null;
  reward_granted: boolean;
  created_at: string;
  processed_at: string | null;
  submitted_by_username: string | null;
  vote_count: number;
  vote_threshold: number;
  in_catalog: boolean;
  catalog_status: string | null;
  catalog_title: string | null;
  thumbnail_url: string;
}

export const AUTHORIZED_TAGS = [
  '#fail',
  '#pov',
  '#trend',
  '#challenge',
  '#tutorial',
  '#storytime',
  '#plot_twist',
  '#satisfying',
  '#wholesome',
  '#nostalgia',
  '#dark_humor',
] as const;

export const REJECTION_REASONS = [
  { code: 'compilation', label: 'Compilation / Top 10 / Agrégateur' },
  { code: 'repost', label: 'Repost / Clip volé (crédit manquant)' },
  { code: 'brainrot', label: 'Brainrot / AI slop / Split-screen' },
  { code: 'ad_promo', label: 'Pub / Promo / Sponsoring déguisé' },
  { code: 'nsfw_or_divisive', label: 'NSFW / Politique / Drama clivant' },
  { code: 'not_9_16_or_low_quality', label: 'Hors format 9:16 ou qualité insuffisante' },
] as const;

function adminHeaders(token?: string): Record<string, string> {
  const effective = (token ?? getStoredAdminToken()).trim();
  return effective ? { 'X-Admin-Token': effective } : {};
}

export const adminApi = {
  async getStats(token?: string): Promise<AdminCurationStats> {
    return apiRequest<AdminCurationStats>('/api/admin/curation/stats', {
      headers: adminHeaders(token),
      skipAuthRefresh: true,
    });
  },

  async listShorts(
    params: {
      status?: string;
      theme?: string;
      rarity?: string;
      channel_id?: string;
      release_batch_id?: string;
      q?: string;
      min_score?: number;
      max_score?: number;
      sort?: string;
      limit?: number;
      offset?: number;
    },
    token?: string,
  ): Promise<AdminCurationShort[]> {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.theme && params.theme !== 'all') qs.set('theme', params.theme);
    if (params.rarity && params.rarity !== 'all') qs.set('rarity', params.rarity);
    if (params.channel_id) qs.set('channel_id', params.channel_id);
    if (params.release_batch_id && params.release_batch_id !== 'all') {
      qs.set('release_batch_id', params.release_batch_id);
    }
    if (params.q && params.q.trim()) qs.set('q', params.q.trim());
    if (params.min_score !== undefined) qs.set('min_score', String(params.min_score));
    if (params.max_score !== undefined) qs.set('max_score', String(params.max_score));
    if (params.sort) qs.set('sort', params.sort);
    qs.set('limit', String(params.limit ?? 100));
    if (params.offset) qs.set('offset', String(params.offset));
    return apiRequest<AdminCurationShort[]>(`/api/admin/curation/shorts?${qs.toString()}`, {
      headers: adminHeaders(token),
      skipAuthRefresh: true,
    });
  },

  async createShort(
    payload: {
      url_or_id: string;
      clean_title: string;
      channel_title: string;
      theme: string;
      tag?: string | null;
      status: 'pending_review' | 'ready_to_publish' | 'active';
      release_batch_id?: string | null;
      current_rarity?: string | null;
      view_count?: number;
      like_count?: number;
      comment_count?: number;
      duration_sec?: number;
      ai_quality_score?: number | null;
    },
    token?: string,
  ): Promise<AdminCurationShort> {
    return apiRequest<AdminCurationShort>('/api/admin/curation/shorts', {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  async reviewShort(
    videoId: string,
    payload: {
      decision: ShortReviewDecision;
      clean_title?: string;
      theme?: string;
      tag?: string;
      current_rarity?: string;
      rejection_reason?: string;
      release_batch_id?: string | null;
      clear_release_batch?: boolean;
    },
    token?: string,
  ): Promise<ShortMeta> {
    return apiRequest<ShortMeta>(`/api/admin/curation/shorts/${encodeURIComponent(videoId)}/review`, {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  async batchReviewShorts(
    payload: {
      video_ids: string[];
      decision: ShortReviewDecision;
      theme?: string;
      rejection_reason?: string;
      release_batch_id?: string | null;
      clear_release_batch?: boolean;
    },
    token?: string,
  ): Promise<{ updated_count: number; video_ids: string[]; decision: string }> {
    return apiRequest('/api/admin/curation/shorts/batch-review', {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  // --- Curation Release Batches ---
  async listBatches(status?: string, token?: string): Promise<AdminCurationBatch[]> {
    const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return apiRequest<AdminCurationBatch[]>(`/api/admin/curation/batches${qs}`, {
      headers: adminHeaders(token),
      skipAuthRefresh: true,
    });
  },

  async createBatch(
    payload: {
      name: string;
      description?: string;
      theme_focus?: string | null;
      notify_users: boolean;
      notification_title?: string;
      notification_body?: string;
      video_ids?: string[];
      add_all_unassigned_ready?: boolean;
    },
    token?: string,
  ): Promise<AdminCurationBatch> {
    return apiRequest<AdminCurationBatch>('/api/admin/curation/batches', {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  async updateBatch(
    batchId: string,
    payload: {
      name?: string;
      description?: string;
      theme_focus?: string | null;
      notify_users?: boolean;
      notification_title?: string;
      notification_body?: string;
    },
    token?: string,
  ): Promise<AdminCurationBatch> {
    return apiRequest<AdminCurationBatch>(`/api/admin/curation/batches/${encodeURIComponent(batchId)}`, {
      method: 'PATCH',
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  async assignBatchShorts(
    batchId: string,
    payload: {
      add_video_ids?: string[];
      remove_video_ids?: string[];
      add_all_unassigned_ready?: boolean;
    },
    token?: string,
  ): Promise<AdminCurationBatch> {
    return apiRequest<AdminCurationBatch>(`/api/admin/curation/batches/${encodeURIComponent(batchId)}/shorts`, {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  async publishBatch(
    batchId: string,
    payload?: {
      notify_users?: boolean;
      notification_title?: string;
      notification_body?: string;
    },
    token?: string,
  ): Promise<AdminCurationBatch> {
    return apiRequest<AdminCurationBatch>(`/api/admin/curation/batches/${encodeURIComponent(batchId)}/publish`, {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload || {}),
      skipAuthRefresh: true,
    });
  },

  async deleteBatch(batchId: string, token?: string): Promise<{ deleted_batch_id: string; detached_shorts: number }> {
    return apiRequest(`/api/admin/curation/batches/${encodeURIComponent(batchId)}`, {
      method: 'DELETE',
      headers: adminHeaders(token),
      skipAuthRefresh: true,
    });
  },

  async listChannels(
    params: { status?: string; theme?: string; q?: string; limit?: number },
    token?: string,
  ): Promise<AdminCuratedChannel[]> {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.theme && params.theme !== 'all') qs.set('theme', params.theme);
    if (params.q && params.q.trim()) qs.set('q', params.q.trim());
    qs.set('limit', String(params.limit ?? 200));
    return apiRequest<AdminCuratedChannel[]>(`/api/admin/curation/channels?${qs.toString()}`, {
      headers: adminHeaders(token),
      skipAuthRefresh: true,
    });
  },

  async createChannel(
    payload: {
      channel_id: string;
      title: string;
      default_theme: string;
      status: ChannelStatusCode;
      notes?: string;
    },
    token?: string,
  ): Promise<AdminCuratedChannel> {
    return apiRequest<AdminCuratedChannel>('/api/admin/curation/channels', {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  async updateChannelStatus(
    channelId: string,
    payload: { status: ChannelStatusCode; approve_pending_shorts?: boolean },
    token?: string,
  ): Promise<{ channel_id: string; status: string; approved_pending_shorts: number }> {
    return apiRequest(`/api/admin/curation/channels/${encodeURIComponent(channelId)}/status`, {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  async listSubmissions(status?: string, token?: string): Promise<AdminSubmissionRow[]> {
    const qs = new URLSearchParams();
    if (status && status !== 'all') qs.set('status', status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<AdminSubmissionRow[]>(`/api/admin/curation/submissions${suffix}`, {
      headers: adminHeaders(token),
      skipAuthRefresh: true,
    });
  },

  async reviewSubmission(
    submissionId: string,
    payload: {
      decision: 'approve' | 'reject';
      clean_title?: string;
      channel_title?: string;
      theme?: string;
      tag?: string;
      rejection_reason?: string;
    },
    token?: string,
  ): Promise<{ id: string; video_id: string; status: string; reward_granted: boolean; rejection_reason: string | null }> {
    return apiRequest(`/api/admin/curation/submissions/${encodeURIComponent(submissionId)}/review`, {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },

  // --- Catalog Refresh & Tape Report (§19.1) ---
  async getCatalogRefreshStatus(token?: string): Promise<AdminCatalogRefreshStatus> {
    return apiRequest<AdminCatalogRefreshStatus>('/api/admin/catalog-refresh/status', {
      headers: adminHeaders(token),
      skipAuthRefresh: true,
    });
  },

  async runCatalogRefresh(
    payload?: { offline_mock?: boolean },
    token?: string,
  ): Promise<AdminCatalogRefreshRun> {
    return apiRequest<AdminCatalogRefreshRun>('/api/admin/catalog-refresh/run', {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload || {}),
      skipAuthRefresh: true,
    });
  },

  async simulateCatalogRefresh(
    payload: {
      scenario: DevSimulationScenario;
      target_username?: string;
      simulated_local_hour?: number | null;
      timezone?: string;
    },
    token?: string,
  ): Promise<AdminDevSimulationResult> {
    return apiRequest<AdminDevSimulationResult>('/api/admin/catalog-refresh/simulate', {
      method: 'POST',
      headers: adminHeaders(token),
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    });
  },
};

// ---------------- Local Demo Fallback Dataset ----------------
// Used only when the curator explicitly switches to local demo mode (e.g. without Docker running)
export function createDemoCurationData(): {
  shorts: AdminCurationShort[];
  channels: AdminCuratedChannel[];
  submissions: AdminSubmissionRow[];
} {
  const now = new Date().toISOString();
  const shorts: AdminCurationShort[] = [
    {
      video_id: 'RhDK9qe1TWs',
      channel_id: 'UC_DEMO_HUMOR',
      channel_title: '@SidequestTre',
      raw_title: 'MJ WE GOTTA GO #shorts #pov #comedy #fyp',
      clean_title: 'MJ WE GOTTA GO',
      theme: 'humor',
      tag: '#pov',
      status: 'pending_review',
      current_rarity: 'rare',
      view_count: 6_950_037,
      like_count: 812_400,
      comment_count: 14_200,
      engagement_rate: 0.1169,
      duration_sec: 41,
      published_at: '2026-08-24T14:20:00Z',
      embed_url: 'https://www.youtube.com/embed/RhDK9qe1TWs?autoplay=1&mute=1&playsinline=1&controls=0&rel=0',
      thumbnail_url: 'https://i.ytimg.com/vi/RhDK9qe1TWs/hqdefault.jpg',
      ai_quality_score: 9.4,
      ai_verdict_json: {
        is_valid_original: true,
        clean_title: 'MJ WE GOTTA GO',
        theme: 'humor',
        quality_score: 9.4,
        rejection_reason: null,
        model: 'gemini-2.5-flash-lite',
      },
      discovered_by_user_id: null,
      proposed_by_username: null,
      created_at: now,
      stats_updated_at: now,
    },
    {
      video_id: 'dQw4w9WgXcQ',
      channel_id: 'UC_DEMO_SCIENCE',
      channel_title: 'Mark Rober',
      raw_title: 'World Largest Elephant Toothpaste Vortex!! #shorts #science',
      clean_title: 'Giant Elephant Toothpaste Vortex',
      theme: 'science',
      tag: '#satisfying',
      status: 'pending_review',
      current_rarity: 'legendary',
      view_count: 48_200_000,
      like_count: 3_410_000,
      comment_count: 28_400,
      engagement_rate: 0.0707,
      duration_sec: 54,
      published_at: '2026-07-12T10:00:00Z',
      embed_url: 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&playsinline=1&controls=0&rel=0',
      thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
      ai_quality_score: 6.8,
      ai_verdict_json: {
        is_valid_original: true,
        clean_title: 'Giant Elephant Toothpaste Vortex',
        theme: 'science',
        quality_score: 6.8,
        rejection_reason: null,
        model: 'gemini-2.5-flash-lite',
      },
      discovered_by_user_id: null,
      proposed_by_username: null,
      created_at: now,
      stats_updated_at: now,
    },
    {
      video_id: 'DM000000101',
      channel_id: 'UC_DEMO_CANDIDATE',
      channel_title: 'Daily Memes That Cure Depression',
      raw_title: 'Memes that saved my week Part 4/9 #compilation #tiktoks #shorts',
      clean_title: 'Memes That Saved My Week Part 4',
      theme: 'humor',
      tag: '#trend',
      status: 'pending_review',
      current_rarity: 'uncommon',
      view_count: 1_450_000,
      like_count: 49_000,
      comment_count: 610,
      engagement_rate: 0.0338,
      duration_sec: 59,
      published_at: '2026-10-03T18:10:00Z',
      embed_url: '',
      thumbnail_url: 'https://i.ytimg.com/vi/DM000000101/hqdefault.jpg',
      ai_quality_score: 2.3,
      ai_verdict_json: {
        is_valid_original: false,
        clean_title: 'Memes That Saved My Week Part 4',
        theme: 'humor',
        quality_score: 2.3,
        rejection_reason: 'compilation',
        model: 'gemini-2.5-flash-lite',
      },
      discovered_by_user_id: null,
      proposed_by_username: null,
      created_at: now,
      stats_updated_at: now,
    },
    {
      video_id: 'DM000000202',
      channel_id: 'UC_DEMO_GAMING',
      channel_title: 'SmallAnt',
      raw_title: 'Beating Mario Odyssey Without Jumping Once (1 frame glitch) #gaming',
      clean_title: 'Mario Odyssey 1-Frame Glitch No Jump',
      theme: 'gaming',
      tag: '#challenge',
      status: 'pending_review',
      current_rarity: 'epic',
      view_count: 11_800_000,
      like_count: 920_000,
      comment_count: 9_800,
      engagement_rate: 0.078,
      duration_sec: 47,
      published_at: '2026-09-18T12:00:00Z',
      embed_url: '',
      thumbnail_url: 'https://i.ytimg.com/vi/DM000000202/hqdefault.jpg',
      ai_quality_score: 7.4,
      ai_verdict_json: {
        is_valid_original: true,
        clean_title: 'Mario Odyssey 1-Frame Glitch No Jump',
        theme: 'gaming',
        quality_score: 7.4,
        rejection_reason: null,
        model: 'gemini-2.5-flash-lite',
      },
      discovered_by_user_id: null,
      proposed_by_username: 'RetroKai',
      created_at: now,
      stats_updated_at: now,
    },
    {
      video_id: 'DM000000303',
      channel_id: 'UC_DEMO_IRL',
      channel_title: 'Amaury Guichon',
      raw_title: 'Life-size chocolate vintage camcorder sculpture #chocolate #art',
      clean_title: 'Chocolate Vintage Camcorder Sculpture',
      theme: 'irl',
      tag: '#satisfying',
      status: 'active',
      current_rarity: 'mythic',
      view_count: 92_400_000,
      like_count: 7_100_000,
      comment_count: 42_000,
      engagement_rate: 0.0768,
      duration_sec: 52,
      published_at: '2026-06-11T09:15:00Z',
      embed_url: '',
      thumbnail_url: 'https://i.ytimg.com/vi/DM000000303/hqdefault.jpg',
      ai_quality_score: 9.7,
      ai_verdict_json: {
        is_valid_original: true,
        clean_title: 'Chocolate Vintage Camcorder Sculpture',
        theme: 'irl',
        quality_score: 9.7,
        rejection_reason: null,
        model: 'gemini-2.5-flash-lite',
      },
      discovered_by_user_id: null,
      proposed_by_username: null,
      created_at: now,
      stats_updated_at: now,
    },
  ];

  const channels: AdminCuratedChannel[] = [
    {
      channel_id: 'UC_DEMO_HUMOR',
      uploads_playlist_id: 'UU_DEMO_HUMOR',
      title: 'SidequestTre',
      default_theme: 'humor',
      status: 'whitelisted',
      last_harvested_at: now,
      notes: 'Original POV comedy sketches (Phase 0 seed)',
      total_shorts: 1,
      pending_shorts: 1,
      active_shorts: 0,
    },
    {
      channel_id: 'UC_DEMO_SCIENCE',
      uploads_playlist_id: 'UU_DEMO_SCIENCE',
      title: 'Mark Rober',
      default_theme: 'science',
      status: 'reserved_collab',
      last_harvested_at: now,
      notes: 'Gros créateur réservé pour séries numérotées collab (§8.2)',
      total_shorts: 1,
      pending_shorts: 1,
      active_shorts: 0,
    },
    {
      channel_id: 'UC_DEMO_GAMING',
      uploads_playlist_id: 'UU_DEMO_GAMING',
      title: 'SmallAnt',
      default_theme: 'gaming',
      status: 'whitelisted',
      last_harvested_at: now,
      notes: 'Speedruns & Nintendo challenges',
      total_shorts: 1,
      pending_shorts: 1,
      active_shorts: 0,
    },
    {
      channel_id: 'UC_DEMO_CANDIDATE',
      uploads_playlist_id: 'UU_DEMO_CANDIDATE',
      title: 'Daily Memes That Cure Depression',
      default_theme: 'humor',
      status: 'candidate',
      last_harvested_at: now,
      notes: 'Signalé par heuristique anti-compilation — à blacklister',
      total_shorts: 1,
      pending_shorts: 1,
      active_shorts: 0,
    },
    {
      channel_id: 'UC_DEMO_IRL',
      uploads_playlist_id: 'UU_DEMO_IRL',
      title: 'Amaury Guichon',
      default_theme: 'irl',
      status: 'whitelisted',
      last_harvested_at: now,
      notes: 'Chocolate sculpture mastercraft',
      total_shorts: 1,
      pending_shorts: 0,
      active_shorts: 1,
    },
  ];

  const submissions: AdminSubmissionRow[] = [
    {
      id: 'demo-sub-01',
      video_id: 'RhDK9qe1TWs',
      submitted_url: 'https://www.youtube.com/shorts/RhDK9qe1TWs',
      status: 'pending_review',
      rejection_reason: null,
      reward_granted: false,
      created_at: now,
      processed_at: null,
      submitted_by_username: 'TapeHunter94',
      vote_count: 58,
      vote_threshold: 50,
      in_catalog: true,
      catalog_status: 'pending_review',
      catalog_title: 'MJ WE GOTTA GO',
      thumbnail_url: 'https://i.ytimg.com/vi/RhDK9qe1TWs/hqdefault.jpg',
    },
    {
      id: 'demo-sub-02',
      video_id: 'jNQXAC9IVRw',
      submitted_url: 'https://www.youtube.com/shorts/jNQXAC9IVRw',
      status: 'queued',
      rejection_reason: null,
      reward_granted: false,
      created_at: now,
      processed_at: null,
      submitted_by_username: 'PixelScout',
      vote_count: 34,
      vote_threshold: 50,
      in_catalog: false,
      catalog_status: null,
      catalog_title: null,
      thumbnail_url: 'https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg',
    },
  ];

  return { shorts, channels, submissions };
}

export function computeDemoStats(
  shorts: AdminCurationShort[],
  channels: AdminCuratedChannel[],
  submissions: AdminSubmissionRow[],
  batches: AdminCurationBatch[] = [],
): AdminCurationStats {
  const shorts_by_status: Record<string, number> = {
    pending_review: 0,
    ready_to_publish: 0,
    active: 0,
    suspended: 0,
    rejected: 0,
    lost_media: 0,
  };
  const shorts_by_theme: AdminCurationStats['shorts_by_theme'] = {
    humor: { active: 0, ready_to_publish: 0, pending_review: 0, suspended: 0, rejected: 0, lost_media: 0, total: 0 },
    gaming: { active: 0, ready_to_publish: 0, pending_review: 0, suspended: 0, rejected: 0, lost_media: 0, total: 0 },
    sports: { active: 0, ready_to_publish: 0, pending_review: 0, suspended: 0, rejected: 0, lost_media: 0, total: 0 },
    science: { active: 0, ready_to_publish: 0, pending_review: 0, suspended: 0, rejected: 0, lost_media: 0, total: 0 },
    animals: { active: 0, ready_to_publish: 0, pending_review: 0, suspended: 0, rejected: 0, lost_media: 0, total: 0 },
    music: { active: 0, ready_to_publish: 0, pending_review: 0, suspended: 0, rejected: 0, lost_media: 0, total: 0 },
    irl: { active: 0, ready_to_publish: 0, pending_review: 0, suspended: 0, rejected: 0, lost_media: 0, total: 0 },
    culture: { active: 0, ready_to_publish: 0, pending_review: 0, suspended: 0, rejected: 0, lost_media: 0, total: 0 },
    cooking: { active: 0, ready_to_publish: 0, pending_review: 0, suspended: 0, rejected: 0, lost_media: 0, total: 0 },
  };
  const shorts_by_rarity: Record<string, number> = {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 0,
    legendary: 0,
    mythic: 0,
    iconic: 0,
  };

  let pendingScoreSum = 0;
  let pendingScoreCount = 0;
  let unassigned_ready_count = 0;

  for (const s of shorts) {
    shorts_by_status[s.status] = (shorts_by_status[s.status] || 0) + 1;
    const tb = shorts_by_theme[s.theme] || {
      active: 0,
      ready_to_publish: 0,
      pending_review: 0,
      rejected: 0,
      lost_media: 0,
      total: 0,
    };
    if (s.status === 'active') tb.active += 1;
    else if (s.status === 'ready_to_publish') {
      tb.ready_to_publish = (tb.ready_to_publish || 0) + 1;
      if (!s.release_batch_id) unassigned_ready_count += 1;
    } else if (s.status === 'pending_review') tb.pending_review += 1;
    else if (s.status === 'rejected') tb.rejected += 1;
    else if (s.status === 'lost_media') tb.lost_media += 1;
    tb.total += 1;
    shorts_by_theme[s.theme] = tb;

    if (s.status === 'active') {
      shorts_by_rarity[s.current_rarity] = (shorts_by_rarity[s.current_rarity] || 0) + 1;
    }
    if (s.status === 'pending_review' && s.ai_quality_score !== null) {
      pendingScoreSum += s.ai_quality_score;
      pendingScoreCount += 1;
    }
  }

  const channels_by_status: Record<string, number> = {
    whitelisted: 0,
    blacklisted: 0,
    candidate: 0,
    reserved_collab: 0,
  };
  for (const c of channels) {
    channels_by_status[c.status] = (channels_by_status[c.status] || 0) + 1;
  }

  const batches_by_status = {
    draft: batches.filter((b) => b.status === 'draft').length,
    published: batches.filter((b) => b.status === 'published').length,
  };

  const submissions_pending = submissions.filter(
    (s) => s.status === 'queued' || s.status === 'pending_review',
  ).length;

  return {
    total_shorts: shorts.length,
    shorts_by_status,
    shorts_by_theme,
    shorts_by_rarity,
    total_channels: channels.length,
    channels_by_status,
    submissions_pending,
    avg_ai_score_pending:
      pendingScoreCount > 0 ? Math.round((pendingScoreSum / pendingScoreCount) * 100) / 100 : null,
    batches_by_status,
    unassigned_ready_count,
  };
}
