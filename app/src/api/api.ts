import { ApiError, apiRequest, clearStoredTokens, getStoredTokens, setStoredTokens } from './client';
import { resolveApiUrl } from '../native/runtime';
import {
  createDemoBoosterStatus,
  createDemoUser,
  FALLBACK_COMBO_RULEBOOK,
  FALLBACK_CONFIG,
  FALLBACK_COSMETICS,
  FALLBACK_EVENT,
  FALLBACK_HALL_OF_FAME,
  FALLBACK_HUB_OFFERS,
  FALLBACK_HUB_PRESENCE,
  FALLBACK_NOTIFICATIONS,
  FALLBACK_PUBLIC_SUBMISSIONS,
  FALLBACK_QUESTS,
  getDemoBoxOfficeLineup,
  getDemoCineClubState,
  getDemoCurrentLineups,
  getDemoInventory,
  getDemoInventoryStats,
  getDemoPublishedWeeks,
  getDemoWeeklyTapeReport,
  getFallbackBoxSetDetail,
  getFallbackBoxSets,
  getFallbackBoxShort,
  markSimulated,
  setOfflineBoxPin,
  simulateDemoPackOpening,
  updateDemoDraftLineup,
} from './mockFallback';
import type {
  ComboRulebookOut,
  CurrentLineupsState,
  DraftLineupOut,
  PublishedWeekSummary,
  WeeklyTapeReportResponse,
} from './playtestApi';
import type {
  FloydbookProfil,
  AchievementItem,
  ActiveEventData,
  AuthTokenResponse,
  AvatarConfig,
  BoosterOpening,
  BoosterStatus,
  BlogPiquant,
  BoxOfficeHebdoSummary,
  BoxOfficePlayerLineup,
  BoxSetDetail,
  BoxSetSummary,
  CineClubInvitePreview,
  CineClubMemberLineup,
  CineClubState,
  ClubPostIt,
  ClubTableau,
  CollectionStats,
  CosmeticItem,
  CraftCardResult,
  CraftStatus,
  DailyQuestBonus,
  HallOfFameEntry,
  HallOfFameWeeklyEntry,
  HubOfferItem,
  HubPresenceUser,
  IslandDestination,
  IslandGuestCandidate,
  IslandInvitationItem,
  IslandInvitationsResponse,
  FishingCast,
  FishingCastResult,
  FishingLogEntry,
  FishingState,
  PostalShiftResult,
  PostalShiftStart,
  CabinSessionEnd,
  CabinSessionResult,
  CabinSessionStart,
  CabinLogbook,
  CabinState,
  PostalState,
  IslandSnapshot,
  MonthlyEventDetail,
  MonthlyEventSummary,
  NotificationItem,
  PublicGameConfig,
  QuestItem,
  QuestsData,
  ShortMeta,
  StickerDropItem,
  SubmissionItem,
  TapeReportPending,
  TradeAudience,
  TradeItem,
  TradeStatus,
  UserCard,
  UserPreferences,
  UserProfile,
  VillageoisAvatarConfig,
  MesClubs,
} from './types';

function isMissingEndpoint(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 404 || err.status === 405 || err.status === 501);
}

function isOfflineOrMissing(err: unknown): boolean {
  if (isMissingEndpoint(err)) return true;
  if (!(err instanceof ApiError)) return true;
  return err.status >= 500 || err.status === 0;
}

export const api = {
  // ---------------- Config ----------------
  async getConfig(): Promise<PublicGameConfig> {
    try {
      return await apiRequest<PublicGameConfig>('/api/config', { skipAuthRefresh: true });
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('GET /api/config');
        return FALLBACK_CONFIG;
      }
      throw err;
    }
  },

  // ---------------- Auth ----------------
  async startGuest(referralCode?: string): Promise<AuthTokenResponse> {
    try {
      const res = await apiRequest<AuthTokenResponse>('/api/auth/guest', {
        method: 'POST',
        body: JSON.stringify({ referral_code: referralCode || null, device_info: navigator.userAgent.slice(0, 120) }),
        skipAuthRefresh: true,
      });
      setStoredTokens(res.access_token, res.refresh_token);
      return res;
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('demo-guest');
        setStoredTokens('demo-token', 'demo-refresh');
        return {
          access_token: 'demo-token',
          refresh_token: 'demo-refresh',
          token_type: 'bearer',
          expires_in: 3600,
          user: createDemoUser(),
        };
      }
      throw err;
    }
  },

  async getMe(): Promise<UserProfile> {
    try {
      return await apiRequest<UserProfile>('/api/auth/me');
    } catch (err) {
      if (isOfflineOrMissing(err) && getStoredTokens().access === 'demo-token') {
        markSimulated('demo-me');
        return createDemoUser();
      }
      throw err;
    }
  },

  async getMyAvatar(): Promise<{ avatar: AvatarConfig }> {
    try {
      return await apiRequest<{ avatar: AvatarConfig }>('/api/me/avatar');
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        return { avatar: null };
      }
      throw err;
    }
  },

  async updateMyAvatar(avatar: VillageoisAvatarConfig): Promise<{ avatar: VillageoisAvatarConfig }> {
    try {
      return await apiRequest<{ avatar: VillageoisAvatarConfig }>('/api/me/avatar', {
        method: 'PUT',
        body: JSON.stringify(avatar),
      });
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('demo-avatar');
        return { avatar };
      }
      throw err;
    }
  },

  async getAuthProviders(): Promise<{ email: boolean; google: boolean; discord: boolean }> {
    try {
      return await apiRequest<{ email: boolean; google: boolean; discord: boolean }>(
        '/api/auth/providers',
        { skipAuthRefresh: true },
      );
    } catch {
      return { email: true, google: false, discord: false };
    }
  },

  async registerWithEmail(payload: {
    email: string;
    password: string;
    username?: string;
    referralCode?: string;
  }): Promise<AuthTokenResponse> {
    const res = await apiRequest<AuthTokenResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: payload.email.trim(),
        password: payload.password,
        username: payload.username?.trim() || null,
        referral_code: payload.referralCode || null,
        device_info: navigator.userAgent.slice(0, 120),
      }),
    });
    setStoredTokens(res.access_token, res.refresh_token);
    return res;
  },

  async loginWithEmail(email: string, password: string): Promise<AuthTokenResponse> {
    const res = await apiRequest<AuthTokenResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: email.trim(),
        password,
        device_info: navigator.userAgent.slice(0, 120),
      }),
      skipAuthRefresh: true,
    });
    setStoredTokens(res.access_token, res.refresh_token);
    return res;
  },

  async getOAuthAuthorizeUrl(provider: 'google' | 'discord') {
    return apiRequest<{ authorize_url: string; state: string; provider: string }>(
      `/api/auth/oauth/${provider}/authorize`,
    );
  },

  async completeOAuthMock(provider: 'google' | 'discord', mockUserId: string, mockEmail: string): Promise<AuthTokenResponse> {
    const res = await apiRequest<AuthTokenResponse>(`/api/auth/oauth/${provider}/callback`, {
      method: 'POST',
      body: JSON.stringify({
        mock_provider_user_id: mockUserId,
        mock_email: mockEmail,
        device_info: navigator.userAgent.slice(0, 120),
      }),
    });
    setStoredTokens(res.access_token, res.refresh_token);
    return res;
  },

  async setUsername(username: string): Promise<UserProfile> {
    return apiRequest<UserProfile>('/api/auth/me/username', {
      method: 'PATCH',
      body: JSON.stringify({ username }),
    });
  },

  async checkUsernameAvailable(username: string): Promise<{ available: boolean; reason?: string }> {
    try {
      return await apiRequest<{ available: boolean; reason?: string }>(
        `/api/auth/username-available?username=${encodeURIComponent(username)}`,
      );
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('username-available');
        const valid = /^[a-zA-Z0-9_]{3,24}$/.test(username);
        return { available: valid, reason: valid ? undefined : '3-24 letters, numbers, or underscore' };
      }
      throw err;
    }
  },

  async completeTutorial(): Promise<UserProfile> {
    try {
      return await apiRequest<UserProfile>('/api/auth/tutorial/complete', { method: 'POST' });
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('demo-tutorial-complete');
        return { ...createDemoUser(), tutorial_completed: true };
      }
      throw err;
    }
  },

  async claimDailyLogin(): Promise<{ streak: number; reward_shards: number; already_claimed: boolean; shards_balance: number }> {
    try {
      return await apiRequest('/api/auth/daily-login', { method: 'POST' });
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('daily-login');
        return { streak: 1, reward_shards: 50, already_claimed: true, shards_balance: 0 };
      }
      throw err;
    }
  },

  async updatePreferences(prefs: Partial<UserPreferences>): Promise<UserPreferences> {
    try {
      return await apiRequest<UserPreferences>('/api/auth/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify(prefs),
      });
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('preferences');
        const existing = JSON.parse(localStorage.getItem('mm_prefs') || '{}');
        const merged = {
          fast_mode: false,
          reduced_motion: false,
          sound_enabled: true,
          notifications_enabled: true,
          ...existing,
          ...prefs,
        };
        localStorage.setItem('mm_prefs', JSON.stringify(merged));
        return merged;
      }
      throw err;
    }
  },

  async deleteAccount(): Promise<void> {
    try {
      await apiRequest('/api/auth/me', { method: 'DELETE' });
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('delete-account');
      } else {
        throw err;
      }
    }
    clearStoredTokens();
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout network errors
    }
    clearStoredTokens();
  },

  // ---------------- Boosters & Economy ----------------
  async getBoosterStatus(): Promise<BoosterStatus> {
    try {
      return await apiRequest<BoosterStatus>('/api/boosters/status');
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('booster-status');
        return createDemoBoosterStatus();
      }
      throw err;
    }
  },

  async openBooster(
    boosterType = 'global',
    paymentMode: 'auto' | 'bonus' | 'recharge' | 'shards' = 'auto',
  ): Promise<BoosterOpening> {
    try {
      return await apiRequest<BoosterOpening>('/api/boosters/open', {
        method: 'POST',
        body: JSON.stringify({ booster_type: boosterType, payment_mode: paymentMode }),
      });
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('open-pack');
        return simulateDemoPackOpening();
      }
      throw err;
    }
  },

  async getStickerDropTable(): Promise<StickerDropItem[]> {
    try {
      return await apiRequest<StickerDropItem[]>('/api/boosters/stickers', { skipAuthRefresh: true });
    } catch {
      return [];
    }
  },

  async getTutorialEligibleThemes(): Promise<string[]> {
    try {
      const res = await apiRequest<{ themes: string[] }>('/api/boosters/tutorial-themes', { skipAuthRefresh: true });
      return Array.isArray(res.themes) ? res.themes : [];
    } catch {
      return [];
    }
  },

  async getCosmetics(): Promise<CosmeticItem[]> {
    try {
      return await apiRequest<CosmeticItem[]>('/api/shop/cosmetics');
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('shop-cosmetics');
        return FALLBACK_COSMETICS;
      }
      throw err;
    }
  },

  async buyCosmetic(code: string): Promise<{ shards_balance: number; cosmetic: CosmeticItem }> {
    return apiRequest(`/api/shop/cosmetics/${encodeURIComponent(code)}/buy`, { method: 'POST' });
  },

  async equipCosmetic(code: string): Promise<UserProfile> {
    return apiRequest(`/api/shop/cosmetics/${encodeURIComponent(code)}/equip`, { method: 'POST' });
  },

  // ---------------- Inventory & Cards ----------------
  async getInventory(params?: {
    video_id?: string;
    theme?: string;
    rarity?: string;
    holo_variant?: string;
    early_pull_only?: boolean;
    lost_media_only?: boolean;
    duplicates_only?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<UserCard[]> {
    const qs = new URLSearchParams();
    if (params?.video_id) qs.set('video_id', params.video_id);
    if (params?.theme) qs.set('theme', params.theme);
    if (params?.rarity) qs.set('rarity', params.rarity);
    if (params?.holo_variant) qs.set('holo_variant', params.holo_variant);
    if (params?.early_pull_only) qs.set('early_pull_only', 'true');
    if (params?.lost_media_only) qs.set('lost_media_only', 'true');
    if (params?.duplicates_only) qs.set('duplicates_only', 'true');
    const limit = params?.limit ?? 300;
    const offset = params?.offset ?? 0;
    qs.set('limit', String(limit));
    if (offset > 0) qs.set('offset', String(offset));
    try {
      return await apiRequest<UserCard[]>(`/api/inventory?${qs.toString()}`);
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('inventory');
        return getDemoInventory().slice(offset, offset + limit);
      }
      throw err;
    }
  },

  async getAllInventory(params?: {
    video_id?: string;
    theme?: string;
    rarity?: string;
    holo_variant?: string;
    early_pull_only?: boolean;
    lost_media_only?: boolean;
    duplicates_only?: boolean;
    pageSize?: number;
  }): Promise<UserCard[]> {
    const pageSize = Math.min(500, Math.max(1, params?.pageSize ?? 500));
    const maxPages = 40; // Safety ceiling: up to 20,000 cards
    const all: UserCard[] = [];
    const seenIds = new Set<string>();
    for (let page = 0; page < maxPages; page += 1) {
      const batch = await api.getInventory({
        video_id: params?.video_id,
        theme: params?.theme,
        rarity: params?.rarity,
        holo_variant: params?.holo_variant,
        early_pull_only: params?.early_pull_only,
        lost_media_only: params?.lost_media_only,
        duplicates_only: params?.duplicates_only,
        limit: pageSize,
        offset: page * pageSize,
      });
      for (const card of batch) {
        if (!seenIds.has(card.id)) {
          seenIds.add(card.id);
          all.push(card);
        }
      }
      if (batch.length < pageSize) break;
    }
    return all;
  },

  async getInventoryStats(): Promise<CollectionStats> {
    try {
      const raw = await apiRequest<{
        total_cards_owned: number;
        unique_cards_owned: number;
        total_active_catalog: number;
        collection_score: number;
        holo_cards_count: number;
        early_pull_count: number;
        lost_media_count: number;
        themes: CollectionStats['by_theme'];
      }>('/api/inventory/stats');
      return {
        total_cards: raw.total_cards_owned,
        unique_shorts: raw.unique_cards_owned,
        total_catalog_active: raw.total_active_catalog,
        collection_score: raw.collection_score,
        by_rarity: {},
        by_theme: raw.themes || [],
        holo_count: raw.holo_cards_count,
        early_pull_count: raw.early_pull_count,
        lost_media_count: raw.lost_media_count,
      };
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('inventory-stats');
        return getDemoInventoryStats();
      }
      throw err;
    }
  },

  async getCardDetail(cardId: string): Promise<UserCard & { trade_history?: Array<{ from_username: string; to_username: string; traded_at: string }> }> {
    try {
      return await apiRequest(`/api/cards/${encodeURIComponent(cardId)}`);
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        const inv = await api.getAllInventory();
        const found = inv.find((c) => c.id === cardId);
        if (found) return found;
        throw new ApiError(404, 'Cassette introuvable');
      }
      throw err;
    }
  },

  async markCardWatched(cardId: string): Promise<{ shards_awarded: number; shards_balance: number; first_watch: boolean }> {
    try {
      return await apiRequest(`/api/cards/${encodeURIComponent(cardId)}/watch`, { method: 'POST' });
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('watch-reward');
        return { shards_awarded: 0, shards_balance: 1240, first_watch: false };
      }
      throw err;
    }
  },

  async recycleCard(cardId: string): Promise<{
    recycled_card_id: string;
    shards_awarded: number;
    new_shards_balance: number;
    was_lost_media?: boolean;
    copies_left_after?: number;
  }> {
    try {
      return await apiRequest(`/api/cards/${encodeURIComponent(cardId)}/recycle`, { method: 'POST' });
    } catch (err) {
      const isNetworkOffline = !(err instanceof ApiError) || err.status === 0;
      if (isNetworkOffline) {
        markSimulated('demo-recycle');
        return {
          recycled_card_id: cardId,
          shards_awarded: 25,
          new_shards_balance: 1265,
        };
      }
      throw err;
    }
  },

  async recycleCardsBulk(cardIds: string[]): Promise<{
    recycled_card_ids: string[];
    recycled_count: number;
    total_shards_awarded: number;
    new_shards_balance: number;
    copies_left_by_video: Record<string, number>;
    was_lost_media_count?: number;
  }> {
    try {
      return await apiRequest('/api/cards/recycle/bulk', {
        method: 'POST',
        body: JSON.stringify({ card_ids: cardIds }),
      });
    } catch (err) {
      // Rolling-deploy safety: if server doesn't expose /recycle/bulk yet (404/405),
      // execute real single-card recycles instead of silently faking demo success.
      if (isMissingEndpoint(err)) {
        const recycledIds: string[] = [];
        let totalShards = 0;
        let lastBalance = 0;
        let lostCount = 0;
        for (const id of cardIds) {
          const single = await apiRequest<{
            card_id?: string;
            recycled_card_id?: string;
            shards_awarded: number;
            new_shards_balance: number;
            was_lost_media?: boolean;
          }>(`/api/cards/${encodeURIComponent(id)}/recycle`, { method: 'POST' });
          recycledIds.push(single.recycled_card_id || single.card_id || id);
          totalShards += single.shards_awarded;
          lastBalance = single.new_shards_balance;
          if (single.was_lost_media) lostCount += 1;
        }
        return {
          recycled_card_ids: recycledIds,
          recycled_count: recycledIds.length,
          total_shards_awarded: totalShards,
          new_shards_balance: lastBalance,
          copies_left_by_video: {},
          was_lost_media_count: lostCount,
        };
      }
      const isNetworkOffline = !(err instanceof ApiError) || err.status === 0;
      if (isNetworkOffline) {
        markSimulated('demo-recycle-bulk');
        const count = cardIds.length;
        const awarded = count * 25;
        return {
          recycled_card_ids: cardIds,
          recycled_count: count,
          total_shards_awarded: awarded,
          new_shards_balance: 1240 + awarded,
          copies_left_by_video: {},
          was_lost_media_count: 0,
        };
      }
      throw err;
    }
  },

  async searchCatalog(q?: string, theme?: string, includeLostMedia = false): Promise<ShortMeta[]> {
    try {
      const qs = new URLSearchParams();
      if (q) qs.set('q', q);
      if (theme) qs.set('theme', theme);
      if (includeLostMedia) qs.set('include_lost_media', 'true');
      return await apiRequest<ShortMeta[]>(`/api/catalog?${qs.toString()}`);
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('catalog-search');
        return [];
      }
      throw err;
    }
  },

  async getCatalogShort(videoId: string): Promise<ShortMeta> {
    try {
      return await apiRequest<ShortMeta>(`/api/catalog/shorts/${encodeURIComponent(videoId)}`, {
        skipAuthRefresh: true,
      });
    } catch (err) {
      if (isMissingEndpoint(err) || !(err instanceof ApiError)) {
        const offline = getFallbackBoxShort(videoId);
        if (offline) {
          markSimulated('catalog-short');
          return offline;
        }
      }
      throw err;
    }
  },

  // ---------------- Box Sets ----------------
  async getBoxSets(): Promise<BoxSetSummary[]> {
    try {
      return await apiRequest<BoxSetSummary[]>('/api/box-sets');
    } catch (err) {
      if (isMissingEndpoint(err) || !(err instanceof ApiError)) {
        markSimulated('box-sets');
        return getFallbackBoxSets();
      }
      throw err;
    }
  },

  async getBoxSet(slug: string): Promise<BoxSetDetail> {
    try {
      return await apiRequest<BoxSetDetail>(`/api/box-sets/${encodeURIComponent(slug)}`);
    } catch (err) {
      if (isMissingEndpoint(err) || !(err instanceof ApiError)) {
        const fallback = getFallbackBoxSetDetail(slug);
        if (fallback) {
          markSimulated('box-set-detail');
          return fallback;
        }
      }
      throw err;
    }
  },

  async pinBoxSet(slug: string): Promise<{ pinned_slug: string; replaced_slug: string | null; box: BoxSetSummary }> {
    try {
      return await apiRequest(`/api/box-sets/${encodeURIComponent(slug)}/pin`, { method: 'PUT' });
    } catch (err) {
      if (isMissingEndpoint(err) || !(err instanceof ApiError)) {
        markSimulated('box-pin');
        const prev = getFallbackBoxSets().find((b) => b.pinned)?.slug ?? null;
        setOfflineBoxPin(slug);
        const box = getFallbackBoxSets().find((b) => b.slug === slug);
        if (box) return { pinned_slug: slug, replaced_slug: prev && prev !== slug ? prev : null, box };
      }
      throw err;
    }
  },

  async unpinBoxSet(): Promise<{ unpinned_slug: string | null }> {
    try {
      return await apiRequest('/api/box-sets/pin', { method: 'DELETE' });
    } catch (err) {
      if (isMissingEndpoint(err) || !(err instanceof ApiError)) {
        markSimulated('box-unpin');
        const prev = getFallbackBoxSets().find((b) => b.pinned)?.slug ?? null;
        setOfflineBoxPin(null);
        return { unpinned_slug: prev };
      }
      throw err;
    }
  },

  trackBoxEvent(
    event: 'box_pin' | 'box_unpin' | 'box_track_acquired' | 'box_milestone' | 'box_last_copy_warning',
    boxSlug: string | null,
    props: Record<string, unknown> = {},
  ): void {
    void apiRequest('/api/analytics/box-event', {
      method: 'POST',
      body: JSON.stringify({ event, box_slug: boxSlug, props }),
      skipAuthRefresh: true,
    }).catch(() => {});
  },

  // ---------------- Tape Report (§19) ----------------
  async getPendingTapeReport(): Promise<TapeReportPending> {
    try {
      return await apiRequest<TapeReportPending>('/api/tape-report/pending');
    } catch (err) {
      if (isMissingEndpoint(err)) {
        return {
          has_pending: false,
          latest_refresh_at: null,
          total_items: 0,
          upgrades_count: 0,
          erased_count: 0,
          items: [],
        };
      }
      throw err;
    }
  },

  async markTapeReportSeen(upTo?: string | null): Promise<{ ok: boolean; seen_at: string }> {
    try {
      return await apiRequest<{ ok: boolean; seen_at: string }>('/api/tape-report/seen', {
        method: 'POST',
        body: JSON.stringify({ up_to: upTo ?? null }),
      });
    } catch (err) {
      if (isMissingEndpoint(err)) {
        return { ok: true, seen_at: new Date().toISOString() };
      }
      throw err;
    }
  },

  // ---------------- Quests & Achievements ----------------
  async getQuests(): Promise<QuestsData> {
    type RawQuest = {
      code: string;
      title: string;
      description: string;
      frequency: string;
      period_key: string;
      progress: number;
      target: number;
      completed: boolean;
      claimed: boolean;
      reward_shards: number;
      reward_boosters: number;
    };
    const mapQuest = (q: RawQuest): QuestItem => ({
      quest_code: q.code,
      title: q.title,
      description: q.description,
      frequency: q.frequency,
      period_key: q.period_key,
      progress: q.progress,
      target: q.target,
      reward_shards: q.reward_shards,
      reward_boosters: q.reward_boosters,
      completed: q.completed,
      claimed_at: q.claimed ? 'claimed' : null,
    });
    try {
      const raw = await apiRequest<
        RawQuest[] | { quests: RawQuest[]; daily_bonus?: DailyQuestBonus }
      >('/api/quests');
      const rawList = Array.isArray(raw) ? raw : raw.quests;
      const quests = rawList.map(mapQuest);
      const daily = quests.filter((q) => q.frequency === 'daily');
      const dailyClaimed = daily.filter((q) => Boolean(q.claimed_at)).length;
      const daily_bonus: DailyQuestBonus =
        !Array.isArray(raw) && raw.daily_bonus
          ? raw.daily_bonus
          : {
              claimed: dailyClaimed,
              target: daily.length,
              reward_shards: 50,
              granted: daily.length > 0 && dailyClaimed >= daily.length,
            };
      return { quests, daily_bonus };
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('quests');
        return FALLBACK_QUESTS;
      }
      throw err;
    }
  },

  async claimQuest(
    questCode: string,
  ): Promise<{
    quest_code: string;
    reward_shards: number;
    bonus_shards: number;
    reward_boosters: number;
    new_shards_balance: number;
  }> {
    const res = await apiRequest<{
      quest_code: string;
      reward_shards: number;
      bonus_shards?: number;
      reward_boosters: number;
      new_shards_balance: number;
    }>(`/api/quests/${encodeURIComponent(questCode)}/claim`, { method: 'POST' });
    return { ...res, bonus_shards: res.bonus_shards ?? 0 };
  },

  async rerollQuest(
    questCode: string,
  ): Promise<{ quests: QuestItem[]; daily_bonus?: DailyQuestBonus; new_shards_balance: number }> {
    const res = await apiRequest<{
      quests: Array<{
        code: string;
        title: string;
        description: string;
        frequency: string;
        period_key: string;
        progress: number;
        target: number;
        completed: boolean;
        claimed: boolean;
        reward_shards: number;
        reward_boosters: number;
      }>;
      daily_bonus?: DailyQuestBonus;
      new_shards_balance: number;
    }>(`/api/quests/${encodeURIComponent(questCode)}/reroll`, { method: 'POST' });
    return {
      new_shards_balance: res.new_shards_balance,
      daily_bonus: res.daily_bonus,
      quests: res.quests.map((q) => ({
        quest_code: q.code,
        title: q.title,
        description: q.description,
        frequency: q.frequency,
        period_key: q.period_key,
        progress: q.progress,
        target: q.target,
        reward_shards: q.reward_shards,
        reward_boosters: q.reward_boosters,
        completed: q.completed,
        claimed_at: q.claimed ? 'claimed' : null,
      })),
    };
  },

  async getAchievements(): Promise<AchievementItem[]> {
    return apiRequest<AchievementItem[]>('/api/achievements');
  },

  // ---------------- Trades (SWAP) ----------------
  async getTrades(): Promise<TradeItem[]> {
    return apiRequest<TradeItem[]>('/api/trades');
  },

  async getTradeStatus(): Promise<TradeStatus> {
    try {
      return await apiRequest('/api/trades/status');
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('trades-status');
        return {
          daily_trades_used: 0,
          daily_trades_limit: 5,
          daily_bonus_available: true,
          daily_bonus_shards: 50,
          feature_cost_shards: 50,
        };
      }
      throw err;
    }
  },

  async createTrade(
    initiatorCardId: string,
    offre: { audience?: TradeAudience; clubId?: string | null; targetUserId?: string | null; desiredVideoId?: string | null } = {},
  ): Promise<TradeItem> {
    return apiRequest<TradeItem>('/api/trades', {
      method: 'POST',
      body: JSON.stringify({
        initiator_card_id: initiatorCardId,
        desired_video_id: offre.desiredVideoId || null,
        audience: offre.audience ?? 'public',
        club_id: offre.clubId || null,
        target_user_id: offre.targetUserId || null,
      }),
    });
  },

  /** Le Rayon des échanges : les offres des autres joueurs, films souhaités d'abord. */
  async getMarket(scope: TradeAudience): Promise<TradeItem[]> {
    return apiRequest<TradeItem[]>(`/api/trades/market?scope=${scope}&limit=100`);
  },

  /** Refuse une offre reçue, ou reprend la cassette proposée en réponse. */
  async declineTrade(shareCode: string): Promise<TradeItem> {
    return apiRequest<TradeItem>(`/api/trades/${encodeURIComponent(shareCode)}/decline`, { method: 'POST' });
  },

  async featureTrade(shareCode: string): Promise<TradeItem> {
    return apiRequest<TradeItem>(`/api/trades/${encodeURIComponent(shareCode)}/feature`, { method: 'POST' });
  },

  async getTradeByCode(shareCode: string): Promise<TradeItem> {
    return apiRequest<TradeItem>(`/api/trades/${encodeURIComponent(shareCode)}`);
  },

  async proposeTrade(shareCode: string, recipientCardId: string): Promise<TradeItem> {
    return apiRequest<TradeItem>(`/api/trades/${encodeURIComponent(shareCode)}/propose`, {
      method: 'POST',
      body: JSON.stringify({ recipient_card_id: recipientCardId }),
    });
  },

  async acceptTrade(shareCode: string): Promise<TradeItem> {
    return apiRequest<TradeItem>(`/api/trades/${encodeURIComponent(shareCode)}/accept`, { method: 'POST' });
  },

  /** Échange conclu en l'absence du joueur : il prend sa cassette au comptoir. */
  async collectTrade(shareCode: string): Promise<TradeItem> {
    return apiRequest<TradeItem>(`/api/trades/${encodeURIComponent(shareCode)}/collect`, { method: 'POST' });
  },

  async cancelTrade(shareCode: string): Promise<TradeItem> {
    return apiRequest<TradeItem>(`/api/trades/${encodeURIComponent(shareCode)}/cancel`, { method: 'POST' });
  },

  async withdrawMystery(): Promise<void> {
    await apiRequest('/api/trades/mystery', { method: 'DELETE' });
  },

  async startMysteryTrade(cardId: string): Promise<{
    status: 'queued' | 'matched';
    received_card?: UserCard;
    share_code?: string;
    bonus_shards?: number;
    message: string;
  }> {
    return apiRequest('/api/trades/mystery', {
      method: 'POST',
      body: JSON.stringify({ card_id: cardId }),
    });
  },

  async getWishlist(): Promise<ShortMeta[]> {
    try {
      return await apiRequest<ShortMeta[]>('/api/wishlist');
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('wishlist');
        return [];
      }
      throw err;
    }
  },

  async addToWishlist(videoId: string): Promise<ShortMeta[]> {
    return apiRequest<ShortMeta[]>(`/api/wishlist/${encodeURIComponent(videoId)}`, { method: 'POST' });
  },

  async removeFromWishlist(videoId: string): Promise<void> {
    await apiRequest(`/api/wishlist/${encodeURIComponent(videoId)}`, { method: 'DELETE' });
  },

  // ---------------- Community (CLUB), Submissions, Votes, Hall of Fame & Videoclub Hub ----------------
  async getPublicSubmissions(): Promise<SubmissionItem[]> {
    try {
      return await apiRequest<SubmissionItem[]>('/api/submissions/public');
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('submissions-public');
        return FALLBACK_PUBLIC_SUBMISSIONS;
      }
      throw err;
    }
  },

  async getMySubmissions(): Promise<SubmissionItem[]> {
    return apiRequest<SubmissionItem[]>('/api/submissions/me');
  },

  async submitShort(url: string): Promise<SubmissionItem> {
    return apiRequest<SubmissionItem>('/api/submissions', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },

  async voteSubmission(submissionId: string): Promise<SubmissionItem> {
    return apiRequest<SubmissionItem>(`/api/submissions/${encodeURIComponent(submissionId)}/vote`, { method: 'POST' });
  },

  async getHallOfFame(filter?: string): Promise<HallOfFameEntry[]> {
    try {
      const qs = filter && filter !== 'all' ? `?pull_type=${encodeURIComponent(filter)}` : '';
      return await apiRequest<HallOfFameEntry[]>(`/api/hall-of-fame${qs}`);
    } catch (err) {
      if (isMissingEndpoint(err) || isOfflineOrMissing(err)) {
        markSimulated('hall-of-fame');
        if (filter === 'pulls') {
          return FALLBACK_HALL_OF_FAME.filter(
            (e) => e.pull_type === 'iconic' || e.pull_type === 'mythic',
          );
        }
        return filter && filter !== 'all'
          ? FALLBACK_HALL_OF_FAME.filter((e) => e.pull_type === filter)
          : FALLBACK_HALL_OF_FAME;
      }
      throw err;
    }
  },

  async getHubPresence(room?: string): Promise<HubPresenceUser[]> {
    try {
      const qs = room && room !== 'all' ? `?room=${encodeURIComponent(room)}` : '';
      return await apiRequest<HubPresenceUser[]>(`/api/hub/presence${qs}`);
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('hub-presence');
        return room && room !== 'all'
          ? FALLBACK_HUB_PRESENCE.filter((u) => u.room === room)
          : FALLBACK_HUB_PRESENCE;
      }
      throw err;
    }
  },

  async getHubOffers(room?: string): Promise<HubOfferItem[]> {
    try {
      const qs = room && room !== 'all' ? `?room=${encodeURIComponent(room)}` : '';
      return await apiRequest<HubOfferItem[]>(`/api/hub/offers${qs}`);
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('hub-offers');
        return room && room !== 'all'
          ? FALLBACK_HUB_OFFERS.filter((o) => o.theme === room)
          : FALLBACK_HUB_OFFERS;
      }
      throw err;
    }
  },

  async sendHubEmote(emote: string, room: string): Promise<{ ok: boolean }> {
    try {
      return await apiRequest('/api/hub/emote', {
        method: 'POST',
        body: JSON.stringify({ emote, room }),
      });
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('hub-emote');
        return { ok: true };
      }
      throw err;
    }
  },

  // ---------------- Events & Notifications ----------------
  async getActiveEvent(slug?: string): Promise<ActiveEventData | null> {
    try {
      const path = slug ? `/api/events/${encodeURIComponent(slug)}` : '/api/events/active';
      return await apiRequest<ActiveEventData | null>(path);
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('events');
        return FALLBACK_EVENT;
      }
      throw err;
    }
  },

  async getNotifications(): Promise<NotificationItem[]> {
    try {
      return await apiRequest<NotificationItem[]>('/api/notifications');
    } catch (err) {
      if (isMissingEndpoint(err)) {
        markSimulated('notifications');
        return FALLBACK_NOTIFICATIONS;
      }
      throw err;
    }
  },

  async markNotificationsRead(): Promise<void> {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'POST' });
    } catch (err) {
      if (!isMissingEndpoint(err)) throw err;
    }
  },

  async markNotificationRead(notificationId: string): Promise<void> {
    try {
      await apiRequest(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
        method: 'POST',
      });
    } catch (err) {
      if (!isMissingEndpoint(err)) throw err;
    }
  },

  // ---------------- FloydBook & Referrals ----------------
  /** `null` : son propre profil. */
  async getFloydbook(username: string | null): Promise<FloydbookProfil> {
    return apiRequest(username ? `/api/floydbook/players/${encodeURIComponent(username)}` : '/api/floydbook/me');
  },

  /** Une liste vide rend le choix à Floyd : l'Album redevient automatique. */
  async setFloydbookAlbum(cardIds: string[]): Promise<void> {
    await apiRequest('/api/floydbook/me/album', { method: 'PUT', body: JSON.stringify({ card_ids: cardIds }) });
  },

  async setFloydbookMood(mood: string | null): Promise<void> {
    await apiRequest('/api/floydbook/me/mood', { method: 'PUT', body: JSON.stringify({ mood }) });
  },

  async coupDeBec(username: string): Promise<void> {
    await apiRequest(`/api/floydbook/players/${encodeURIComponent(username)}/coup-de-bec`, { method: 'POST' });
  },

  async getMyReferrals(): Promise<{
    referral_code: string;
    share_url: string;
    referred_by_user_id: string | null;
    total_referrals: number;
    rewarded_referrals: number;
    monthly_rewarded_count: number;
    monthly_limit: number;
    referrer_boosters: number;
    referee_boosters: number;
    first_trade_bonus_shards: number;
  }> {
    const raw = await apiRequest<{
      referral_code: string;
      invite_url: string;
      referred_by_user_id: string | null;
      total_referrals: number;
      rewarded_referrals_this_month: number;
      monthly_limit: number;
      referrer_boosters?: number;
      referee_boosters?: number;
      first_trade_bonus_shards?: number;
    }>('/api/referrals/me');
    return {
      referral_code: raw.referral_code,
      share_url: raw.invite_url,
      referred_by_user_id: raw.referred_by_user_id,
      total_referrals: raw.total_referrals,
      rewarded_referrals: raw.rewarded_referrals_this_month,
      monthly_rewarded_count: raw.rewarded_referrals_this_month,
      monthly_limit: raw.monthly_limit,
      referrer_boosters: raw.referrer_boosters ?? 2,
      referee_boosters: raw.referee_boosters ?? 1,
      first_trade_bonus_shards: raw.first_trade_bonus_shards ?? 100,
    };
  },

  async applyReferral(code: string) {
    return apiRequest('/api/referrals/apply', {
      method: 'POST',
      body: JSON.stringify({ referral_code: code }),
    });
  },

  // ---------------- Ma programmation (salles 1..5 · EPIC-04 / EPIC-06) ----------------
  async getCurrentLineups(): Promise<CurrentLineupsState> {
    try {
      return await apiRequest<CurrentLineupsState>('/api/lineup/current');
    } catch (err) {
      const { access, refresh } = getStoredTokens();
      if (!access && !refresh && isOfflineOrMissing(err)) {
        markSimulated('lineup-current');
        return getDemoCurrentLineups();
      }
      throw err;
    }
  },

  async putDraftLineup(payload: {
    week_key?: string;
    slots: Array<{ room_number: number; user_card_id: string | null }>;
  }): Promise<DraftLineupOut> {
    try {
      return await apiRequest<DraftLineupOut>('/api/lineup/draft', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      const { access, refresh } = getStoredTokens();
      if (!access && !refresh && isMissingEndpoint(err)) {
        markSimulated('lineup-draft');
        return updateDemoDraftLineup(payload.slots);
      }
      throw err;
    }
  },

  async getComboRulebook(): Promise<ComboRulebookOut> {
    try {
      return await apiRequest<ComboRulebookOut>('/api/lineup/combos');
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('lineup-combos');
        return FALLBACK_COMBO_RULEBOOK;
      }
      throw err;
    }
  },

  // ---------------- Tape Report hebdomadaire (EPIC-05) ----------------
  async listPublishedWeeks(): Promise<PublishedWeekSummary[]> {
    try {
      return await apiRequest<PublishedWeekSummary[]>('/api/tape-report/weeks');
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('tape-report-weeks');
        return getDemoPublishedWeeks();
      }
      throw err;
    }
  },

  async getWeeklyTapeReport(weekKey?: string): Promise<WeeklyTapeReportResponse> {
    try {
      return await apiRequest<WeeklyTapeReportResponse>(
        weekKey
          ? `/api/tape-report/weeks/${encodeURIComponent(weekKey)}`
          : '/api/tape-report/weeks/latest',
      );
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('tape-report-weekly');
        return getDemoWeeklyTapeReport(weekKey);
      }
      throw err;
    }
  },

  async fetchTapeReportSharePng(
    weekKey: string | null | undefined,
    format: 'story' | 'og' = 'story',
  ): Promise<Blob> {
    const path = weekKey
      ? `/api/tape-report/weeks/${encodeURIComponent(weekKey)}/share.png?format=${format}`
      : `/api/tape-report/weeks/latest/share.png?format=${format}`;
    const { access } = getStoredTokens();
    const res = await fetch(resolveApiUrl(path), {
      credentials: 'include',
      headers: access ? { Authorization: `Bearer ${access}` } : undefined,
    });
    if (!res.ok) {
      throw new ApiError(res.status, 'Impossible de générer l’image du Tape Report.');
    }
    return res.blob();
  },

  // ---------------- Ciné-Club, Box-Office Hebdo & Hall of Fame hebdo ----------------
  async getCineClubState(clubId?: string | null): Promise<CineClubState> {
    try {
      const qs = clubId ? `?club_id=${encodeURIComponent(clubId)}` : '';
      return await apiRequest<CineClubState>(`/api/cine-club/current${qs}`);
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('cine-club');
        return getDemoCineClubState();
      }
      throw err;
    }
  },

  async createCineClub(name: string): Promise<CineClubState> {
    return apiRequest<CineClubState>('/api/cine-club', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  async previewCineClubInvite(inviteCode: string): Promise<CineClubInvitePreview> {
    return apiRequest<CineClubInvitePreview>(
      `/api/cine-club/invite/${encodeURIComponent(inviteCode.trim().toUpperCase())}`,
    );
  },

  async joinCineClub(inviteCode: string): Promise<CineClubState> {
    return apiRequest<CineClubState>('/api/cine-club/join', {
      method: 'POST',
      body: JSON.stringify({ invite_code: inviteCode.trim().toUpperCase() }),
    });
  },

  async getCraftStatus(): Promise<CraftStatus> {
    return apiRequest<CraftStatus>('/api/cards/craft/status');
  },

  async craftCard(payload: { film_id?: string; video_id?: string }): Promise<CraftCardResult> {
    return apiRequest<CraftCardResult>('/api/cards/craft', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getCineClubMemberLineup(
    clubId: string,
    memberUserId: string,
    weekKey?: string | null,
  ): Promise<CineClubMemberLineup> {
    const qs = weekKey ? `?week_key=${encodeURIComponent(weekKey)}` : '';
    return apiRequest<CineClubMemberLineup>(
      `/api/cine-club/${encodeURIComponent(clubId)}/members/${encodeURIComponent(memberUserId)}/lineup${qs}`,
    );
  },

  async getMesClubs(weekKey?: string | null): Promise<MesClubs> {
    return apiRequest<MesClubs>(`/api/cine-club/mine${weekKey ? `?week_key=${encodeURIComponent(weekKey)}` : ''}`);
  },

  async getClubTableau(clubId: string): Promise<ClubTableau> {
    return apiRequest<ClubTableau>(`/api/cine-club/${encodeURIComponent(clubId)}/board`);
  },

  async epinglerPostIt(clubId: string, payload: { x: number; y: number; message: string }): Promise<ClubPostIt> {
    return apiRequest<ClubPostIt>(`/api/cine-club/${encodeURIComponent(clubId)}/board`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async retirerPostIt(clubId: string, noteId: string): Promise<void> {
    await apiRequest(`/api/cine-club/${encodeURIComponent(clubId)}/board/${encodeURIComponent(noteId)}`, { method: 'DELETE' });
  },

  async marquerTableauLu(clubId: string): Promise<void> {
    await apiRequest(`/api/cine-club/${encodeURIComponent(clubId)}/board/seen`, { method: 'POST' });
  },

  async quitterClub(clubId: string): Promise<void> {
    await apiRequest(`/api/cine-club/${encodeURIComponent(clubId)}/leave`, { method: 'POST' });
  },

  /** Le Piquant : sans serveur, la page dit « Blog hors ligne ». Jamais de données inventées. */
  async getBlogPiquant(): Promise<BlogPiquant> {
    return apiRequest<BlogPiquant>('/api/box-office-hebdo/blog');
  },

  async claimBoxOfficeRewards(): Promise<{ bobines: number; shards_balance: number }> {
    return apiRequest('/api/box-office-hebdo/rewards/claim', { method: 'POST' });
  },

  async getProgrammationPubliee(userId: string, weekKey?: string | null): Promise<BoxOfficePlayerLineup> {
    const qs = weekKey ? `?week_key=${encodeURIComponent(weekKey)}` : '';
    return apiRequest<BoxOfficePlayerLineup>(`/api/box-office-hebdo/lineup/${encodeURIComponent(userId)}${qs}`);
  },

  async getTirages(filtre: 'pulls' | 'iconic' | 'mythic' = 'pulls'): Promise<HallOfFameEntry[]> {
    const l = await apiRequest<HallOfFameEntry[]>(`/api/hall-of-fame?pull_type=${filtre}`);
    return l.filter((e) => e.pull_type === 'iconic' || e.pull_type === 'mythic');
  },

  async getBoxOfficeHebdo(weekKey?: string | null): Promise<BoxOfficeHebdoSummary> {
    try {
      const qs = weekKey ? `?week_key=${encodeURIComponent(weekKey)}` : '';
      return await apiRequest<BoxOfficeHebdoSummary>(`/api/box-office-hebdo${qs}`);
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('box-office-hebdo');
        return getDemoCineClubState().box_office;
      }
      throw err;
    }
  },

  async getWeeklyHallOfFame(weekKey?: string | null): Promise<{
    week_key: string | null;
    entries: HallOfFameWeeklyEntry[];
  }> {
    try {
      const qs = weekKey ? `?week_key=${encodeURIComponent(weekKey)}` : '';
      return await apiRequest<{ week_key: string | null; entries: HallOfFameWeeklyEntry[] }>(
        `/api/hall-of-fame/weekly${qs}`,
      );
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        markSimulated('hall-of-fame-weekly');
        const demo = getDemoCineClubState();
        return { week_key: demo.box_office.week_key, entries: demo.hall_of_fame_weekly };
      }
      throw err;
    }
  },

  async getBoxOfficePlayerLineup(
    userId: string,
    weekKey?: string | null,
  ): Promise<BoxOfficePlayerLineup> {
    if (userId.startsWith('u-')) {
      return getDemoBoxOfficeLineup(userId, weekKey);
    }
    try {
      const qs = weekKey ? `?week_key=${encodeURIComponent(weekKey)}` : '';
      return await apiRequest<BoxOfficePlayerLineup>(
        `/api/box-office-hebdo/lineup/${encodeURIComponent(userId)}${qs}`,
      );
    } catch (err) {
      if (isOfflineOrMissing(err)) {
        return getDemoBoxOfficeLineup(userId, weekKey);
      }
      throw err;
    }
  },

  async listMonthlyEvents(): Promise<MonthlyEventSummary[]> {
    return apiRequest<MonthlyEventSummary[]>('/api/monthly-events');
  },

  async getMonthlyEvent(slug: string): Promise<MonthlyEventDetail> {
    return apiRequest<MonthlyEventDetail>(`/api/monthly-events/${encodeURIComponent(slug)}`);
  },

  async joinMonthlyEvent(slug: string): Promise<MonthlyEventDetail> {
    return apiRequest<MonthlyEventDetail>(`/api/monthly-events/${encodeURIComponent(slug)}/join`, {
      method: 'POST',
    });
  },

  // ---------------- Native Mobile Push Devices (Capacitor iOS/Android) ----------------
  async registerDevicePushToken(payload: {
    platform: 'ios' | 'android';
    token: string;
    app_version?: string;
  }): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>('/api/push/devices', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async unregisterDevicePushToken(token?: string): Promise<{ ok: boolean }> {
    return apiRequest<{ ok: boolean }>('/api/push/devices', {
      method: 'DELETE',
      body: JSON.stringify(token ? { token } : {}),
    });
  },

  // ---------------- Pêche ----------------
  async getFishing(): Promise<FishingState> {
    return apiRequest<FishingState>('/api/fishing');
  },

  async takeFishingRod(): Promise<FishingState> {
    return apiRequest<FishingState>('/api/fishing/rod', { method: 'POST' });
  },

  /** Les dernières prises, de la plus récente à la plus ancienne. */
  async getFishingCatches(species?: string): Promise<FishingLogEntry[]> {
    return apiRequest<FishingLogEntry[]>(`/api/fishing/catches${species ? `?species=${encodeURIComponent(species)}` : ''}`);
  },

  async castFishingLine(): Promise<FishingCast> {
    return apiRequest<FishingCast>('/api/fishing/casts', { method: 'POST' });
  },

  async endFishingCast(castId: string, payload: { species: string | null; depth: number }): Promise<FishingCastResult> {
    return apiRequest<FishingCastResult>(`/api/fishing/casts/${encodeURIComponent(castId)}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // ---------------- La Poste (Tri chez Floyd) ----------------
  async getPostal(): Promise<PostalState> {
    return apiRequest<PostalState>('/api/postal');
  },

  async takePostalStamp(): Promise<PostalState> {
    return apiRequest<PostalState>('/api/postal/stamp', { method: 'POST' });
  },

  async startPostalShift(): Promise<PostalShiftStart> {
    return apiRequest<PostalShiftStart>('/api/postal/shifts', { method: 'POST' });
  },

  async endPostalShift(
    shiftId: string,
    payload: { sorted_count: number; errors_count: number; best_combo: number },
  ): Promise<PostalShiftResult> {
    return apiRequest<PostalShiftResult>(`/api/postal/shifts/${encodeURIComponent(shiftId)}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // ---------------- La cabine de projection (« En cabine ! », chez Émile) ----------------
  async getCabin(): Promise<CabinState> {
    return apiRequest<CabinState>('/api/cabin');
  },

  async takeCabinHeadphones(): Promise<CabinState> {
    return apiRequest<CabinState>('/api/cabin/headphones', { method: 'POST' });
  },

  async getCabinLogbook(): Promise<CabinLogbook> {
    return apiRequest<CabinLogbook>('/api/cabin/logbook');
  },

  async startCabinSession(machine: number): Promise<CabinSessionStart> {
    return apiRequest<CabinSessionStart>('/api/cabin/sessions', { method: 'POST', body: JSON.stringify({ machine }) });
  },

  async endCabinSession(sessionId: string, payload: CabinSessionEnd): Promise<CabinSessionResult> {
    return apiRequest<CabinSessionResult>(`/api/cabin/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // ---------------- Island Visits ----------------
  async getIsland(username: string, code?: string | null): Promise<IslandSnapshot> {
    const handle = username.trim().replace(/^@/, '');
    const qs = code ? `?code=${encodeURIComponent(code.trim())}` : '';
    return apiRequest<IslandSnapshot>(`/api/islands/${encodeURIComponent(handle)}${qs}`);
  },

  async getIslandInventory(
    username: string,
    params?: { code?: string | null; video_id?: string; limit?: number },
  ): Promise<UserCard[]> {
    const handle = username.trim().replace(/^@/, '');
    const q = new URLSearchParams();
    if (params?.code) q.set('code', params.code.trim());
    if (params?.video_id) q.set('video_id', params.video_id);
    if (params?.limit != null) q.set('limit', String(params.limit));
    const qs = q.toString() ? `?${q.toString()}` : '';
    return apiRequest<UserCard[]>(`/api/islands/${encodeURIComponent(handle)}/inventory${qs}`);
  },

  async getIslandCardDetail(username: string, cardId: string, code?: string | null): Promise<UserCard> {
    const handle = username.trim().replace(/^@/, '');
    const qs = code ? `?code=${encodeURIComponent(code.trim())}` : '';
    return apiRequest<UserCard>(
      `/api/islands/${encodeURIComponent(handle)}/cards/${encodeURIComponent(cardId)}${qs}`,
    );
  },

  async getMyIslandInvitations(): Promise<IslandInvitationsResponse> {
    return apiRequest<IslandInvitationsResponse>('/api/islands/me/invitations');
  },

  /** Pseudo exact seulement : le serveur ne propose jamais de liste. */
  async findIslandGuest(username: string): Promise<IslandGuestCandidate | null> {
    return apiRequest<IslandGuestCandidate | null>(`/api/islands/me/guest?username=${encodeURIComponent(username)}`);
  },

  async createMyIslandInvitation(payload?: {
    guest_username?: string | null;
    expires_in_hours?: number | null;
    max_uses?: number | null;
  }): Promise<IslandInvitationItem> {
    return apiRequest<IslandInvitationItem>('/api/islands/me/invitations', {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    });
  },

  async revokeMyIslandInvitation(invitationId: string): Promise<void> {
    await apiRequest<void>(`/api/islands/me/invitations/${encodeURIComponent(invitationId)}`, {
      method: 'DELETE',
    });
  },

  async getIslandDestinations(): Promise<IslandDestination[]> {
    return apiRequest<IslandDestination[]>('/api/islands/me/destinations');
  },
};
