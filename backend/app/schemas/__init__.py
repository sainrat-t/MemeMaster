"""Pydantic v2 request and response schemas for MemeMasters API V1 (Manifeste aligned)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# --- Auth & User ---
class UserPreferencesIn(BaseModel):
    fast_mode: bool | None = None
    reduced_motion: bool | None = None
    sound_enabled: bool | None = None
    notifications_enabled: bool | None = None
    timezone: str | None = None
    # Places where Boby has already explained himself (manifesto §22.6); only ever grows
    boby_met: list[Literal["videoclub", "cineclub", "maison", "poste", "port"]] | None = Field(default=None, max_length=8)


class UserPreferencesOut(BaseModel):
    fast_mode: bool = False
    reduced_motion: bool = False
    sound_enabled: bool = True
    notifications_enabled: bool = True
    timezone: str | None = None
    boby_met: list[str] = []


class AvatarConfigIn(BaseModel):
    espece: str | None = Field(default=None, max_length=32)
    fourrure: int | None = Field(default=None)
    tenue: str = Field(default="ouvreur", max_length=32)
    chapeau: str | None = Field(default=None, max_length=32)
    tete: str | None = Field(default=None, max_length=32)
    accessoire: str | None = Field(default=None, max_length=32)
    objet: str | None = Field(default=None, max_length=32)


class AvatarConfigOut(BaseModel):
    espece: str
    fourrure: int = 0
    tenue: str = "ouvreur"
    chapeau: str | None = None
    accessoire: str | None = None


class AvatarResponse(BaseModel):
    avatar: AvatarConfigOut | None = None


class UserProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    username: str | None
    email: str | None = None
    is_guest: bool
    shards_balance: int
    booster_charges: int
    bonus_boosters: int
    last_booster_recharge_at: datetime
    tutorial_completed: bool
    referral_code: str
    role: str
    login_streak: int = 0
    equipped_avatar_cosmetic: str | None = None
    equipped_case_cosmetic: str | None = None
    avatar: AvatarConfigOut | None = None
    profile_title: str | None = None
    timezone: str | None = None
    last_tape_report_seen_at: datetime | None = None
    preferences: UserPreferencesOut | None = None
    created_at: datetime


class AuthTokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserProfileOut


class GuestAuthRequest(BaseModel):
    referral_code: str | None = None
    device_info: str | None = None


class RefreshRequest(BaseModel):
    refresh_token: str | None = None
    device_info: str | None = None


class UsernameUpdateRequest(BaseModel):
    username: str = Field(min_length=3, max_length=24, pattern=r"^[a-zA-Z0-9_]+$")


class OAuthCallbackRequest(BaseModel):
    code: str | None = None
    redirect_uri: str | None = None
    mock_provider_user_id: str | None = None
    mock_email: str | None = None
    device_info: str | None = None


class EmailRegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    username: str | None = Field(default=None, min_length=3, max_length=24, pattern=r"^[a-zA-Z0-9_]+$")
    referral_code: str | None = None
    device_info: str | None = None


class EmailLoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=1, max_length=128)
    device_info: str | None = None


# --- Cards & Boosters ---
class ShortBoxTrackOut(BaseModel):
    slug: str
    name: str
    position: str
    pinned: bool = False
    owned: bool = False


class BoxTrackPullOut(BaseModel):
    slug: str
    name: str
    position: str
    owned: int
    counted: int


class UserCardBoxTrackOut(BaseModel):
    slug: str
    name: str
    position: str
    owned: int
    counted: int
    completed: bool = False
    pinned: bool = False


class BoxRewardOut(BaseModel):
    slug: str
    name: str
    milestone: Literal["half", "complete"]
    shards: int
    owned: int
    counted: int


class ShortMetaOut(BaseModel):
    video_id: str
    mm_dv_number: str = "0100"
    channel_id: str | None
    channel_title: str
    clean_title: str
    theme: str
    tag: str | None = None
    status: str
    current_rarity: str
    view_count: int
    like_count: int
    comment_count: int
    engagement_rate: float
    duration_sec: int
    published_at: datetime | None = None
    erased_at: datetime | None = None
    suspended_at: datetime | None = None
    suspension_reason: str | None = None
    needs_curation_review: bool = False
    copies_left: int = 0
    trade_only: bool = False
    embed_url: str
    thumbnail_url: str
    proposed_by_username: str | None = None
    box_tracks: list[ShortBoxTrackOut] = []
    # Fantasy Box-Office cinema metadata
    tmdb_id: int | None = None
    youtube_trailer_id: str | None = None
    trailer_youtube_key: str | None = None
    poster_path: str | None = None
    tagline: str | None = None
    origin_country: list[str] | str | None = None
    original_language: str | None = None
    certification_fr: str | None = None
    genres: list[str] | None = None
    cast: list[str] | None = None
    director: str | None = None
    directors: list[str] | None = None
    runtime_minutes: int | None = None
    release_year: int | None = None
    release_copies: int | None = None
    first_day_seances: int | None = None
    week_number: int | None = None
    last_week_entrees: int | None = None
    last_week_screenings: int | None = None
    last_week_salles: int | None = None
    last_week_rank: int | None = None
    film_status: str | None = None
    release_date: str | None = None
    new_release_date: str | None = None
    last_showing_date: str | None = None
    career_best_rank: int | None = None
    career_total_entrees: int | None = None
    career_total_screenings: int | None = None
    career_weeks: int | None = None


class CardTradeHistoryOut(BaseModel):
    from_username: str
    to_username: str
    traded_at: datetime


class CaseStickerOut(BaseModel):
    id: str
    zone: str
    x: int
    y: int
    rot: float
    scale: float
    name: str | None = None
    param_value: str | None = None
    actor_name: str | None = None
    director_name: str | None = None
    family: str | None = None
    rarity: str | None = None
    rule_text: str | None = None
    current_data_line: str | None = None
    is_decorative: bool = False


class CaseImpactOut(BaseModel):
    finish_code: str
    tier: int
    display_name: str
    visual_code: str
    multi_add: float = 0.0
    multi_times: float = 1.0
    recycle_multiplier: float = 1.0
    rule_text: str | None = None


class StickerImpactOut(BaseModel):
    code: str
    name: str
    family: str | None = None
    rarity: str | None = None
    rule_text: str
    current_data_line: str | None = None
    actor_name: str | None = None
    director_name: str | None = None
    is_decorative: bool = False


class StickerDefinitionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    code: str
    name: str
    pool_type: str
    collection: str = "permanent"
    family: str | None = None
    rarity: str | None = None
    drop_rate: float
    condition_code: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    recycle_bonus: float = 0.0
    effect_params: dict | None = None
    rule_text: str | None = None
    is_active: bool = True
    is_live: bool = False


class UpdateStickerRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=96)
    pool_type: Literal["permanent", "seasonal", "conditional"] | None = None
    drop_rate: float | None = Field(default=None, ge=0.0, le=1.0)
    condition_code: str | None = Field(default=None, max_length=48)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    recycle_bonus: float | None = Field(default=None, ge=0.0, le=5.0)
    effect_params_json: dict | None = None
    is_active: bool | None = None


class UserCardOut(BaseModel):
    id: uuid.UUID
    video_id: str
    rarity_at_pull: str
    current_rarity: str
    is_early_pull: bool
    is_lost_media: bool
    holo_variant: str
    stickers: list[CaseStickerOut] = []
    edition_id: uuid.UUID | None
    edition_name: str | None = None
    serial_number: int | None
    edition_max_supply: int | None = None
    locked_by_trade_id: uuid.UUID | None
    is_recycled: bool
    pulled_at: datetime
    watched_at: datetime | None = None
    owner_rank: int | None = None
    is_first_pull: bool = False
    traded_from_username: str | None = None
    copies_left: int = 0
    erased_at: datetime | None = None
    recycle_value_shards: int
    owned_copies: int | None = None
    # FilmIsland exemplar & Impact fields (E2-S5, E2-S6, E3-S5, E3-S6)
    film_id: uuid.UUID | None = None
    case_finish_code: str | None = None
    case_tier: int = 0
    case_impact: CaseImpactOut | None = None
    sticker_impacts: list[StickerImpactOut] = []
    decorative_stickers: list[dict] = []
    pulled_before_release: bool = False
    acquisition_source: str | None = None
    locked_in_top5_week: str | None = None
    is_locked_for_trade_or_recycle: bool = False
    # On show in the FloydBook Album: neither exchanged nor recycled (M§22.8)
    in_album: bool = False
    weekly_metric: str = "entrees"
    walkout_triggered: bool = False
    walkout_reason: str | None = None
    short: ShortMetaOut
    trade_history: list[CardTradeHistoryOut] = []
    box_track: BoxTrackPullOut | None = None
    box_tracks: list[UserCardBoxTrackOut] = []


class OpenBoosterRequest(BaseModel):
    booster_type: str = Field(
        default="global",
        description="'global' or 'theme:<theme_code>' (e.g., 'theme:science')",
    )
    payment_mode: Literal["auto", "bonus", "recharge", "shards"] = "auto"


class BoosterOpeningOut(BaseModel):
    opening_id: uuid.UUID
    booster_type: str
    source: str
    is_god_pack: bool
    opened_at: datetime
    cards: list[UserCardOut]
    remaining_booster_charges: int
    remaining_bonus_boosters: int
    remaining_shards_balance: int
    is_first_iconic: bool = False
    tutorial_pack_number: int | None = None
    box_rewards: list[BoxRewardOut] = []


class BoosterStatusOut(BaseModel):
    booster_charges: int
    max_charges: int
    bonus_boosters: int
    shards_balance: int
    recharge_interval_hours: int
    next_recharge_in_seconds: int
    global_booster_cost_shards: int
    theme_booster_cost_shards: int
    tutorial_completed: bool
    pity: dict | None = None
    login_streak: dict | None = None
    probabilities: dict


class RecycleCardResponse(BaseModel):
    card_id: uuid.UUID
    shards_awarded: int
    was_lost_media: bool
    holo_variant: str
    new_shards_balance: int
    copies_left_after: int = 0


class BulkRecycleCardsRequest(BaseModel):
    card_ids: list[uuid.UUID] = Field(min_length=1, max_length=500)


class BulkRecycleCardsResponse(BaseModel):
    recycled_card_ids: list[uuid.UUID]
    recycled_count: int
    total_shards_awarded: int
    new_shards_balance: int
    copies_left_by_video: dict[str, int] = Field(default_factory=dict)
    was_lost_media_count: int = 0


class CraftCardRequest(BaseModel):
    film_id: uuid.UUID | None = None
    video_id: str | None = None


class CraftCardResponse(BaseModel):
    card: UserCardOut
    cost_shards: int
    new_shards_balance: int


class CraftStatusOut(BaseModel):
    can_craft_today: bool
    has_met_emile: bool = True
    daily_limit: int | None = None
    cost_multiplier: int = 0
    allowed_rarities: list[str]
    costs_by_rarity: dict[str, int]
    shards_balance: int
    films: list[dict] = []


class ThemeCompletionOut(BaseModel):
    theme: str
    display_name: str
    owned_unique: int
    total_active: int
    completion_pct: float


class CreatorCompletionOut(BaseModel):
    channel_id: str | None
    channel_title: str
    owned_unique: int
    total_active: int
    completion_pct: float


class CollectionStatsOut(BaseModel):
    total_cards_owned: int
    unique_cards_owned: int
    total_active_catalog: int
    collection_score: int
    holo_cards_count: int
    early_pull_count: int
    lost_media_count: int
    themes: list[ThemeCompletionOut]
    top_creators: list[CreatorCompletionOut]


# --- Trades ---
class CreateTradeRequest(BaseModel):
    initiator_card_id: uuid.UUID
    desired_video_id: str | None = None
    is_featured: bool = False
    audience: Literal["public", "club"] = "public"
    club_id: uuid.UUID | None = None
    target_user_id: uuid.UUID | None = None


class ProposeTradeRequest(BaseModel):
    recipient_card_id: uuid.UUID


class MysteryTradeRequest(BaseModel):
    card_id: uuid.UUID


class TradeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    share_code: str
    initiator_user_id: uuid.UUID
    initiator_username: str | None = None
    initiator_card_id: uuid.UUID
    initiator_card: UserCardOut | None = None
    desired_video_id: str | None
    recipient_user_id: uuid.UUID | None
    recipient_username: str | None = None
    recipient_card_id: uuid.UUID | None
    recipient_card: UserCardOut | None = None
    required_rarity: str
    status: str
    is_featured: bool = False
    audience: str = "public"
    club_id: uuid.UUID | None = None
    target_user_id: uuid.UUID | None = None
    target_username: str | None = None
    expires_at: datetime
    created_at: datetime
    completed_at: datetime | None
    initiator_collected_at: datetime | None = None
    recipient_collected_at: datetime | None = None
    initiator_avatar: AvatarConfigOut | None = None
    recipient_avatar: AvatarConfigOut | None = None
    target_avatar: AvatarConfigOut | None = None
    bonus_shards: int = 0  # Bobines just won by the acting player (accept / collect responses only)


# --- Quests & Achievements ---
class UserQuestOut(BaseModel):
    code: str
    title: str
    description: str
    frequency: str
    period_key: str
    progress: int
    target: int
    completed: bool
    claimed: bool
    reward_shards: int
    reward_boosters: int


class DailyQuestBonusOut(BaseModel):
    claimed: int
    target: int
    reward_shards: int
    granted: bool


class QuestsListResponse(BaseModel):
    quests: list[UserQuestOut]
    daily_bonus: DailyQuestBonusOut


class ClaimQuestResponse(BaseModel):
    quest_code: str
    reward_shards: int
    bonus_shards: int = 0
    reward_boosters: int
    new_shards_balance: int
    new_bonus_boosters: int


class AchievementOut(BaseModel):
    code: str
    title: str
    description: str
    reward_shards: int
    reward_boosters: int
    unlocked: bool
    unlocked_at: datetime | None


# --- Community Submissions & Votes ---
class SubmitShortRequest(BaseModel):
    url: str = Field(min_length=10, max_length=500)


class SubmissionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    video_id: str
    submitted_url: str
    status: str
    rejection_reason: str | None
    reward_granted: bool
    created_at: datetime
    processed_at: datetime | None
    submitted_by_username: str | None = None
    vote_count: int = 0
    vote_threshold: int = 50
    user_has_voted: bool = False
    days_remaining: int = 7
    title_preview: str | None = None


# --- Referrals ---
class ApplyReferralRequest(BaseModel):
    referral_code: str = Field(min_length=4, max_length=16)


class ReferralStatusOut(BaseModel):
    referral_code: str
    invite_url: str
    referred_by_user_id: uuid.UUID | None
    total_referrals: int
    rewarded_referrals_this_month: int
    monthly_limit: int
    referrer_boosters: int = 2
    referee_boosters: int = 1
    first_trade_bonus_shards: int = 100


# --- Showcase ---
class UpdateShowcaseRequest(BaseModel):
    card_ids: list[uuid.UUID] = Field(max_length=6)


class ShowcaseLineupRoomOut(BaseModel):
    room_number: int
    title: str
    poster_path: str | None = None
    rarity: str = "common"
    genres: list[str] = []
    case_display_name: str = "Standard"
    case_tier: int = 0
    stickers_count: int = 0
    bonus_stickers: list[str] = []


class ShowcaseCurrentLineupOut(BaseModel):
    week_key: str
    fog_lifted: bool
    fog_lifted_at: str | None = None
    is_auto_renewed: bool = False
    rooms: list[ShowcaseLineupRoomOut] = []


class ShowcasePublishedScoreOut(BaseModel):
    week_key: str
    final_score: int
    total_chips: int
    total_multi: float
    percentile_rank: float | None = None
    combos_count: int = 0


class ShowcaseOut(BaseModel):
    username: str
    profile_title: str | None = None
    collection_score: int
    unique_cards_owned: int
    total_cards_owned: int
    badges: list[str]
    cards: list[UserCardOut]
    wishlist: list[ShortMetaOut] = []
    current_lineup: ShowcaseCurrentLineupOut | None = None
    best_scores: list[ShowcasePublishedScoreOut] = []
    equipped_avatar_cosmetic: str | None = None
    avatar: AvatarConfigOut | None = None
    story_export_url: str
    og_export_url: str


# --- Cosmetics, Hall of Fame, Events, Notifications, Hub ---
class CosmeticOut(BaseModel):
    code: str
    name: str
    category: str
    price_shards: int
    description: str
    preview_color: str
    owned: bool = False
    equipped: bool = False


class HallOfFameStickerOut(BaseModel):
    code: str
    name: str
    family: str | None = None
    actor_name: str | None = None
    director_name: str | None = None
    zone: str = "case_front"
    x: int = 0
    y: int = 0
    rot: float = 0.0
    scale: float = 1.0


class HallOfFameOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    username: str
    pull_type: str
    card_title: str
    video_id: str
    rarity: str
    holo_variant: str
    serial_number: int | None
    edition_name: str | None
    pulled_at: datetime
    poster_path: str | None = None
    director: str | None = None
    release_year: int | None = None
    genres: list[str] = Field(default_factory=list)
    origin_country: str | None = None
    runtime_minutes: int | None = None
    case_finish_code: str | None = None
    case_display_name: str | None = None
    case_tier: int = 0
    stickers: list[HallOfFameStickerOut] = Field(default_factory=list)


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    kind: str
    title: str
    body: str
    link_path: str
    is_read: bool
    created_at: datetime


class HubEmoteRequest(BaseModel):
    emote: str = Field(min_length=1, max_length=8)
    room: str = Field(default="humor", max_length=32)


# --- Admin ---
class ReviewShortRequest(BaseModel):
    decision: Literal["stage", "approve", "reject", "pending_review", "suspended", "lost_media"]
    clean_title: str | None = None
    theme: str | None = None
    tag: str | None = None
    current_rarity: str | None = None
    rejection_reason: str | None = None
    release_batch_id: uuid.UUID | None = None
    clear_release_batch: bool = False


class BatchReviewShortsRequest(BaseModel):
    video_ids: list[str] = Field(min_length=1, max_length=200)
    decision: Literal["stage", "approve", "reject", "pending_review", "suspended", "lost_media"]
    theme: str | None = None
    rejection_reason: str | None = None
    release_batch_id: uuid.UUID | None = None
    clear_release_batch: bool = False


class CreateAdminShortRequest(BaseModel):
    url_or_id: str = Field(min_length=5, max_length=500)
    clean_title: str = Field(min_length=2, max_length=255)
    channel_title: str = Field(min_length=1, max_length=255)
    theme: str
    tag: str | None = None
    status: Literal["pending_review", "ready_to_publish", "active"] = "pending_review"
    release_batch_id: uuid.UUID | None = None
    current_rarity: str | None = None
    view_count: int = Field(default=500_000, ge=0)
    like_count: int = Field(default=35_000, ge=0)
    comment_count: int = Field(default=420, ge=0)
    duration_sec: int = Field(default=32, ge=1, le=180)
    ai_quality_score: float | None = Field(default=8.5, ge=1.0, le=10.0)


class CreateCurationBatchRequest(BaseModel):
    name: str = Field(min_length=2, max_length=128)
    description: str | None = None
    theme_focus: str | None = None
    notify_users: bool = True
    notification_title: str | None = Field(default=None, max_length=140)
    notification_body: str | None = None
    video_ids: list[str] = Field(default_factory=list)
    add_all_unassigned_ready: bool = False


class UpdateCurationBatchRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=128)
    description: str | None = None
    theme_focus: str | None = None
    notify_users: bool | None = None
    notification_title: str | None = Field(default=None, max_length=140)
    notification_body: str | None = None


class AssignBatchShortsRequest(BaseModel):
    add_video_ids: list[str] = Field(default_factory=list)
    remove_video_ids: list[str] = Field(default_factory=list)
    add_all_unassigned_ready: bool = False


class PublishCurationBatchRequest(BaseModel):
    notify_users: bool | None = None
    notification_title: str | None = Field(default=None, max_length=140)
    notification_body: str | None = None


class CreateChannelRequest(BaseModel):
    channel_id: str = Field(min_length=4, max_length=32)
    title: str = Field(min_length=1, max_length=255)
    default_theme: str
    status: Literal["whitelisted", "blacklisted", "candidate", "reserved_collab"] = "candidate"
    notes: str | None = None


class ReviewSubmissionAdminRequest(BaseModel):
    decision: Literal["approve", "reject"]
    clean_title: str | None = None
    channel_title: str | None = None
    theme: str | None = None
    tag: str | None = None
    rejection_reason: str | None = None


class UpdateChannelStatusRequest(BaseModel):
    status: Literal["whitelisted", "blacklisted", "candidate", "reserved_collab"]
    approve_pending_shorts: bool = False


class CreateSpecialEditionRequest(BaseModel):
    slug: str = Field(min_length=3, max_length=64, pattern=r"^[a-z0-9_-]+$")
    name: str = Field(min_length=2, max_length=128)
    sponsor_name: str | None = None
    max_supply: int = Field(gt=0, le=1_000_000)
    starts_at: datetime
    ends_at: datetime
    video_ids: list[str] = Field(min_length=1)


class SpecialEditionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    slug: str
    name: str
    sponsor_name: str | None
    max_supply: int
    minted_count: int
    starts_at: datetime
    ends_at: datetime
    is_active: bool
    video_ids: list[str] = []


class UpdateGameConfigRequest(BaseModel):
    value_json: dict
    description: str | None = None


# --- Tape Report, Catalog Refresh & Push (§19) ---
class TapeReportItemOut(BaseModel):
    video_id: str
    change_type: Literal["erased", "upgrade"]
    old_rarity: str
    new_rarity: str
    levels_gained: int = 0
    lowest_pull_rarity: str
    qualifies_for_upgraded_stamp: bool = False
    owned_copies: int = 1
    copies_left: int = 0
    erased_at: datetime | None = None
    changed_at: datetime
    primary_user_card_id: uuid.UUID
    card: UserCardOut


class TapeReportOut(BaseModel):
    has_pending: bool = False
    pending_week_key: str | None = None
    latest_refresh_at: datetime | None = None
    total_items: int = 0
    upgrades_count: int = 0
    erased_count: int = 0
    items: list[TapeReportItemOut] = []


class MarkTapeReportSeenRequest(BaseModel):
    up_to: datetime | None = None


class PushSubscriptionIn(BaseModel):
    endpoint: str = Field(min_length=8, max_length=2048)
    p256dh: str = Field(min_length=4, max_length=255)
    auth: str = Field(min_length=4, max_length=255)
    user_agent: str | None = Field(default=None, max_length=255)
    timezone: str | None = Field(default=None, max_length=64)


class PushNotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    refresh_run_id: uuid.UUID | None = None
    kind: str
    title: str
    body: str
    target_url: str
    status: str
    scheduled_for: datetime
    sent_at: datetime | None = None
    created_at: datetime


class CatalogRefreshRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    triggered_by: str
    is_simulation: bool
    started_at: datetime
    completed_at: datetime | None = None
    checked_shorts: int
    stats_updated: int
    rarity_promotions: int
    newly_suspended: int
    recovered_shorts: int
    curation_flagged: int
    lost_media_marked: int
    cancelled_trades: int
    notifications_created: int
    pushes_queued: int
    youtube_quota_units: int
    notes: str | None = None


class CatalogRefreshStatusOut(BaseModel):
    last_refresh_at: datetime | None = None
    days_since_last_refresh: int | None = None
    days_until_youtube_deadline: int | None = None
    warning_level: Literal["ok", "warning", "overdue", "never_run"] = "never_run"
    youtube_api_configured: bool = False
    youtube_db_purge_enabled: bool = False
    suspended_count: int = 0
    curation_review_suspended_count: int = 0
    lost_media_count: int = 0
    recent_runs: list[CatalogRefreshRunOut] = []


class RunCatalogRefreshRequest(BaseModel):
    offline_mock: bool = False


class DevSimulateRefreshRequest(BaseModel):
    scenario: Literal[
        "full_tape_report",
        "multi_level_upgrade",
        "erase_with_7d_rule",
        "step_1_suspend",
        "step_2_before_7d",
        "step_3_after_7d_erase",
        "cleanup",
    ] = "full_tape_report"
    target_username: str | None = None
    target_user_id: uuid.UUID | None = None
    simulated_local_hour: int | None = Field(default=None, ge=0, le=23)
    timezone: str | None = Field(default=None, max_length=64)


# --- Box Sets ---
class BoxSetSummaryOut(BaseModel):
    id: uuid.UUID
    slug: str
    name: str
    subtitle: str
    promise: str | None = None
    published_at: datetime | None = None
    owned: int
    counted: int
    completed_at: datetime | None = None
    pinned: bool = False
    milestones_paid: list[Literal["half", "complete"]] = []
    half_threshold: int = 6
    half_reward_shards: int = 50
    complete_reward_shards: int = 300


class BoxSetTrackOut(BaseModel):
    position: str
    is_bonus: bool = False
    is_keystone: bool = False
    rarity_at_publish: str
    current_rarity: str
    owned: bool = False
    card_id: uuid.UUID | None = None
    holo_variant: str | None = None
    serial_number: int | None = None
    is_new: bool = False
    erased: bool = False
    suspended: bool = False
    short: ShortMetaOut


class BoxSetDetailOut(BoxSetSummaryOut):
    tracks: list[BoxSetTrackOut] = []


class BoxPinResponse(BaseModel):
    pinned_slug: str
    replaced_slug: str | None = None
    box: BoxSetSummaryOut


class BoxUnpinResponse(BaseModel):
    unpinned_slug: str | None = None


class BoxAnalyticsEventIn(BaseModel):
    event: Literal[
        "box_pin",
        "box_unpin",
        "box_track_acquired",
        "box_milestone",
        "box_last_copy_warning",
    ]
    box_slug: str | None = Field(default=None, max_length=64)
    props: dict = Field(default_factory=dict)
