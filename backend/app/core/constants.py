from datetime import datetime, timedelta, timezone
from enum import StrEnum

# Founder limited-edition sticker window: 4 months (122 days) from launch
FOUNDER_WINDOW_DAYS = 122
FOUNDER_WINDOW_START = datetime(2026, 11, 1, 0, 0, tzinfo=timezone.utc)
FOUNDER_WINDOW_END = FOUNDER_WINDOW_START + timedelta(days=FOUNDER_WINDOW_DAYS)


class ThemeCode(StrEnum):
    HUMOR = "humor"
    GAMING = "gaming"
    SPORTS = "sports"
    SCIENCE = "science"
    ANIMALS = "animals"
    MUSIC = "music"
    IRL = "irl"
    CULTURE = "culture"
    COOKING = "cooking"


AUTHORIZED_TAGS: tuple[str, ...] = (
    "#fail",
    "#pov",
    "#trend",
    "#challenge",
    "#tutorial",
    "#storytime",
    "#plot_twist",
    "#satisfying",
    "#wholesome",
    "#nostalgia",
    "#dark_humor",
)


class Rarity(StrEnum):
    COMMON = "common"
    UNCOMMON = "uncommon"
    RARE = "rare"
    EPIC = "epic"
    LEGENDARY = "legendary"
    MYTHIC = "mythic"
    ICONIC = "iconic"


RARITY_ORDER: tuple[Rarity, ...] = (
    Rarity.COMMON,
    Rarity.UNCOMMON,
    Rarity.RARE,
    Rarity.EPIC,
    Rarity.LEGENDARY,
    Rarity.MYTHIC,
    Rarity.ICONIC,
)

RARITY_RANK: dict[str, int] = {r.value: i for i, r in enumerate(RARITY_ORDER)}

HOLO_ELIGIBLE_RARITIES: set[str] = {
    Rarity.RARE.value,
    Rarity.EPIC.value,
    Rarity.LEGENDARY.value,
    Rarity.MYTHIC.value,
    Rarity.ICONIC.value,
}


class HoloVariant(StrEnum):
    NONE = "none"
    HOLO_FOIL = "holo_foil"
    HOLO_PRISMATIC = "holo_prismatic"
    HOLO_GOLD = "holo_gold"
    HOLO_GLITCH = "holo_glitch"


class StickerPoolType(StrEnum):
    PERMANENT = "permanent"
    SEASONAL = "seasonal"
    CONDITIONAL = "conditional"


STICKER_MAX_PER_CARD = 3

# Exact safe zones on the 768x1152 outer jewel-case lid (mirrors app/src/poc/catalog.js)
STICKER_SAFE_ZONES: tuple[dict, ...] = (
    {"id": "top_left", "cx": 162, "cy": 118, "jx": 28, "jy": 18, "rot_min": -0.22, "rot_max": 0.14},
    {"id": "top_right", "cx": 606, "cy": 118, "jx": 28, "jy": 18, "rot_min": -0.14, "rot_max": 0.22},
    {"id": "bottom_left", "cx": 170, "cy": 1018, "jx": 30, "jy": 22, "rot_min": -0.18, "rot_max": 0.16},
    {"id": "bottom_right", "cx": 598, "cy": 1018, "jx": 30, "jy": 22, "rot_min": -0.16, "rot_max": 0.18},
    {"id": "mid_left", "cx": 96, "cy": 795, "jx": 12, "jy": 36, "rot_min": -0.24, "rot_max": 0.18},
    {"id": "mid_right", "cx": 672, "cy": 795, "jx": 12, "jy": 36, "rot_min": -0.18, "rot_max": 0.24},
    {"id": "top_center", "cx": 384, "cy": 106, "jx": 36, "jy": 14, "rot_min": -0.09, "rot_max": 0.09},
)

# Default sticker catalog seeded into `stickers` table (100% cosmetic: recycle_bonus = 0.0)
# Permanent collection (20 stickers from design/stickers/collection-permanente.html) scaled to
# Option A density: sum(drop_rate) = 0.10 (~9.55% >=1 sticker/cassette, ~1 sticker every 2 boosters).
DEFAULT_STICKERS: list[dict] = [
    # --- Permanent pool: Common (5 stickers · 54% of pool -> 5.4% sum) ---
    {
        "code": "rewind",
        "name": "Be Kind Rewind",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.013,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "price_tag",
        "name": "Rental $2.99",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.012,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "hifi",
        "name": "Hi-Fi Stereo",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0105,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "llama",
        "name": "Llama",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0095,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "rec",
        "name": "REC",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.009,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Permanent pool: Uncommon (5 stickers · 26% of pool -> 2.6% sum) ---
    {
        "code": "new_release",
        "name": "New Release",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0065,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "late_fee",
        "name": "Late Fee",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0055,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "loading",
        "name": "Loading",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.005,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "pixel_heart",
        "name": "Pixel Heart",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.00475,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "cursor",
        "name": "Click Me",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.00425,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Permanent pool: Rare (4 stickers · 13% of pool -> 1.3% sum) ---
    {
        "code": "staff_pick",
        "name": "Staff Pick",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.004,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "viral_alert",
        "name": "Viral Alert",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0035,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "deal_with_it",
        "name": "Deal With It",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.003,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "err_404",
        "name": "404 Tape Not Found",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0025,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Permanent pool: Epic (3 stickers · 5.4% of pool -> 0.54% sum) ---
    {
        "code": "hologram",
        "name": "Genuine Hologram",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0022,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "midnight_show",
        "name": "Midnight Show",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0018,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "seen_it",
        "name": "Seen It",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0014,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Permanent pool: Legendary (2 stickers · 1.5% of pool -> 0.15% sum) ---
    {
        "code": "golden_spool",
        "name": "Golden Spool",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0009,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "vip_member",
        "name": "VIP Member",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0006,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Permanent pool: Mythic (1 sticker · 0.1% of pool -> 0.01% sum) ---
    {
        "code": "master_tape",
        "name": "Master Tape",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0001,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Founder Collection (limited 4-month window / 122 days: 9 seasonal stickers · 4.00% total) ---
    {
        "code": "first_comment",
        "name": "First!",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.01,
        "condition_code": None,
        "starts_at": FOUNDER_WINDOW_START,
        "ends_at": FOUNDER_WINDOW_END,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "early_bird",
        "name": "Early Bird",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.0085,
        "condition_code": None,
        "starts_at": FOUNDER_WINDOW_START,
        "ends_at": FOUNDER_WINDOW_END,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "grand_opening",
        "name": "Grand Opening",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.007,
        "condition_code": None,
        "starts_at": FOUNDER_WINDOW_START,
        "ends_at": FOUNDER_WINDOW_END,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "beta_tester",
        "name": "Beta Tester",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.005,
        "condition_code": None,
        "starts_at": FOUNDER_WINDOW_START,
        "ends_at": FOUNDER_WINDOW_END,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "first_in_line",
        "name": "First in Line",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.004,
        "condition_code": None,
        "starts_at": FOUNDER_WINDOW_START,
        "ends_at": FOUNDER_WINDOW_END,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "og",
        "name": "OG",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.0035,
        "condition_code": None,
        "starts_at": FOUNDER_WINDOW_START,
        "ends_at": FOUNDER_WINDOW_END,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "founders_seal",
        "name": "Founders Seal",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.0014,
        "condition_code": None,
        "starts_at": FOUNDER_WINDOW_START,
        "ends_at": FOUNDER_WINDOW_END,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "first_pressing",
        "name": "First Pressing",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.0005,
        "condition_code": None,
        "starts_at": FOUNDER_WINDOW_START,
        "ends_at": FOUNDER_WINDOW_END,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "numero_uno",
        "name": "Numero Uno",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.0001,
        "condition_code": None,
        "starts_at": FOUNDER_WINDOW_START,
        "ends_at": FOUNDER_WINDOW_END,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Seasonal pool (inactive by default until scheduled with starts_at / ends_at) ---
    {
        "code": "halloween",
        "name": "Halloween",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.025,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": False,
    },
    {
        "code": "winter",
        "name": "Winter Drop",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.025,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": False,
    },
    {
        "code": "summer",
        "name": "Summer Heat",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.025,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": False,
    },
    {
        "code": "sakura",
        "name": "Sakura Spring",
        "pool_type": StickerPoolType.SEASONAL.value,
        "drop_rate": 0.025,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": False,
    },
    # --- Conditional pool (awarded automatically when condition_code matches) ---
    {
        "code": "first_tape",
        "name": "First Tape",
        "pool_type": StickerPoolType.CONDITIONAL.value,
        "drop_rate": 0.0,
        "condition_code": "first_tape",
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "god_pull",
        "name": "God Pack Pull",
        "pool_type": StickerPoolType.CONDITIONAL.value,
        "drop_rate": 0.15,  # 1 random case guaranteed per God Pack + 15% independent chance on each of the other 4
        "condition_code": "god_pack",
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "day_one",
        "name": "Day One",
        "pool_type": StickerPoolType.CONDITIONAL.value,
        "drop_rate": 0.0,
        "condition_code": "day_one_founder",
        "starts_at": FOUNDER_WINDOW_START,
        "ends_at": FOUNDER_WINDOW_END,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "certified",
        "name": "Certified Classic",
        "pool_type": StickerPoolType.CONDITIONAL.value,
        "drop_rate": 0.0,
        "condition_code": "certified_classic",
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": False,
    },
]

# Rarity tier & collection metadata for each sticker (MANIFESTE §4.6 & design/stickers/)
# Exposed via GET /api/boosters/stickers for the tutorial Pause 3 frieze and admin/catalog UI.
STICKER_METADATA_BY_CODE: dict[str, dict[str, str | None]] = {
    # Permanent (20)
    "rewind": {"collection": "permanent", "rarity": Rarity.COMMON.value},
    "price_tag": {"collection": "permanent", "rarity": Rarity.COMMON.value},
    "hifi": {"collection": "permanent", "rarity": Rarity.COMMON.value},
    "llama": {"collection": "permanent", "rarity": Rarity.COMMON.value},
    "rec": {"collection": "permanent", "rarity": Rarity.COMMON.value},
    "new_release": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value},
    "late_fee": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value},
    "loading": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value},
    "pixel_heart": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value},
    "cursor": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value},
    "staff_pick": {"collection": "permanent", "rarity": Rarity.RARE.value},
    "viral_alert": {"collection": "permanent", "rarity": Rarity.RARE.value},
    "deal_with_it": {"collection": "permanent", "rarity": Rarity.RARE.value},
    "err_404": {"collection": "permanent", "rarity": Rarity.RARE.value},
    "hologram": {"collection": "permanent", "rarity": Rarity.EPIC.value},
    "midnight_show": {"collection": "permanent", "rarity": Rarity.EPIC.value},
    "seen_it": {"collection": "permanent", "rarity": Rarity.EPIC.value},
    "golden_spool": {"collection": "permanent", "rarity": Rarity.LEGENDARY.value},
    "vip_member": {"collection": "permanent", "rarity": Rarity.LEGENDARY.value},
    "master_tape": {"collection": "permanent", "rarity": Rarity.MYTHIC.value},
    # Founder (9 seasonal + Day One conditional)
    "first_comment": {"collection": "founder", "rarity": Rarity.COMMON.value},
    "early_bird": {"collection": "founder", "rarity": Rarity.COMMON.value},
    "grand_opening": {"collection": "founder", "rarity": Rarity.COMMON.value},
    "beta_tester": {"collection": "founder", "rarity": Rarity.UNCOMMON.value},
    "first_in_line": {"collection": "founder", "rarity": Rarity.UNCOMMON.value},
    "og": {"collection": "founder", "rarity": Rarity.RARE.value},
    "founders_seal": {"collection": "founder", "rarity": Rarity.EPIC.value},
    "first_pressing": {"collection": "founder", "rarity": Rarity.LEGENDARY.value},
    "numero_uno": {"collection": "founder", "rarity": Rarity.MYTHIC.value},
    # Holiday seasonal (flat 2.5% rate)
    "halloween": {"collection": "seasonal", "rarity": None},
    "winter": {"collection": "seasonal", "rarity": None},
    "summer": {"collection": "seasonal", "rarity": None},
    "sakura": {"collection": "seasonal", "rarity": None},
    # Conditional
    "first_tape": {"collection": "conditional", "rarity": Rarity.COMMON.value},
    "day_one": {"collection": "founder", "rarity": Rarity.LEGENDARY.value},
    "god_pull": {"collection": "conditional", "rarity": Rarity.LEGENDARY.value},
    "certified": {"collection": "conditional", "rarity": Rarity.LEGENDARY.value},
}


class ShortStatus(StrEnum):
    PENDING_REVIEW = "pending_review"
    READY_TO_PUBLISH = "ready_to_publish"
    ACTIVE = "active"
    SUSPENDED = "suspended"
    REJECTED = "rejected"
    LOST_MEDIA = "lost_media"


class CardChangeType(StrEnum):
    UPGRADE = "upgrade"
    ERASED = "erased"


class SuspensionReason(StrEnum):
    MISSING = "missing"
    PRIVACY = "privacy"
    EMBED_DISABLED = "embed_disabled"
    GEO_RESTRICTED = "geo_restricted"


LOST_MEDIA_GRACE_DAYS = 7
CATALOG_REFRESH_MAX_DAYS = 30
CATALOG_REFRESH_WARNING_DAYS = 23

# Manifeste §19.3: Archivist badge tiers (lifetime distinct Lost Media owned; 0 Spools for now)
ARCHIVIST_TIERS: tuple[tuple[int, str], ...] = (
    (1, "archivist_1"),
    (10, "archivist_10"),
    (25, "archivist_25"),
)


class CurationBatchStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"


class BoxSetStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"


BOX_SET_MAIN_POSITIONS: tuple[str, ...] = (
    "A1",
    "A2",
    "A3",
    "A4",
    "A5",
    "A6",
    "B1",
    "B2",
    "B3",
    "B4",
    "B5",
    "B6",
)

BOX_SET_ALL_POSITIONS: tuple[str, ...] = (*BOX_SET_MAIN_POSITIONS, "BONUS")

# Box set recipe (§1.1): 4 Common, 4 Uncommon, 2 Rare, 1 Epic, 1 Legendary + optional BONUS (Mythic or Iconic)
BOX_SET_POSITION_RARITY: dict[str, tuple[str, ...]] = {
    "A1": (Rarity.COMMON.value,),
    "A2": (Rarity.COMMON.value,),
    "A3": (Rarity.COMMON.value,),
    "A4": (Rarity.COMMON.value,),
    "A5": (Rarity.UNCOMMON.value,),
    "A6": (Rarity.UNCOMMON.value,),
    "B1": (Rarity.UNCOMMON.value,),
    "B2": (Rarity.UNCOMMON.value,),
    "B3": (Rarity.RARE.value,),
    "B4": (Rarity.RARE.value,),
    "B5": (Rarity.EPIC.value,),
    "B6": (Rarity.LEGENDARY.value,),
    "BONUS": (Rarity.MYTHIC.value, Rarity.ICONIC.value),
}

BOX_SET_POSITION_ORDER: dict[str, int] = {pos: idx for idx, pos in enumerate(BOX_SET_ALL_POSITIONS)}
BOX_SET_MAX_NAME_LENGTH = 24
BOX_SET_MAX_TRACKS_PER_CHANNEL = 2
BOX_SET_MAX_BOXES_PER_VIDEO = 3
BOX_SET_MAX_SHARED_TRACKS = 2


class ChannelStatus(StrEnum):
    WHITELISTED = "whitelisted"
    BLACKLISTED = "blacklisted"
    CANDIDATE = "candidate"
    RESERVED_COLLAB = "reserved_collab"


class UserRole(StrEnum):
    USER = "user"
    ADMIN = "admin"


class OAuthProvider(StrEnum):
    GOOGLE = "google"
    DISCORD = "discord"


class BoosterSource(StrEnum):
    RECHARGE = "recharge"
    TUTORIAL = "tutorial"
    SHARDS = "shards"
    FRAGMENTS = "fragments"
    QUEST = "quest"
    REFERRAL = "referral"
    SUBMISSION = "submission"
    BONUS = "bonus"


class TradeStatus(StrEnum):
    OPEN = "open"
    PENDING_CONFIRM = "pending_confirm"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    EXPIRED = "expired"


class SubmissionStatus(StrEnum):
    QUEUED = "queued"
    PROCESSING = "processing"
    PENDING_REVIEW = "pending_review"
    APPROVED = "approved"
    REJECTED = "rejected"


class QuestFrequency(StrEnum):
    DAILY = "daily"
    WEEKLY = "weekly"


class QuestActionType(StrEnum):
    OPEN_BOOSTER = "open_booster"
    PULL_THEME = "pull_theme"
    RECYCLE_CARD = "recycle_card"
    SUBMIT_SHORT = "submit_short"
    COMPLETE_TRADE = "complete_trade"
    WATCH_TAPE = "watch_tape"


# 9 Official Archetypes
DEFAULT_THEMES: list[dict[str, str]] = [
    {
        "code": ThemeCode.HUMOR.value,
        "display_name": "Humor & Comedy",
        "color_hex": "#C98F00",
        "description": "Original sketches, absurd humor, punchlines, parodies",
    },
    {
        "code": ThemeCode.GAMING.value,
        "display_name": "Gaming & Esports",
        "color_hex": "#7A4FE0",
        "description": "Gameplay clips, speedruns, clutches, easter eggs",
    },
    {
        "code": ThemeCode.SPORTS.value,
        "display_name": "Sports & Fitness",
        "color_hex": "#D63C3C",
        "description": "Spectacular plays, trickshots, human physical feats",
    },
    {
        "code": ThemeCode.SCIENCE.value,
        "display_name": "Science & Tech",
        "color_hex": "#1C8FA8",
        "description": "Experiments, science explainers, space, engineering",
    },
    {
        "code": ThemeCode.ANIMALS.value,
        "display_name": "Animals & Nature",
        "color_hex": "#2FA85A",
        "description": "Funny animals, unusual wildlife moments",
    },
    {
        "code": ThemeCode.MUSIC.value,
        "display_name": "Music & Performance",
        "color_hex": "#C93D8C",
        "description": "Musical performances, dance, instruments, live vocals",
    },
    {
        "code": ThemeCode.IRL.value,
        "display_name": "DIY",
        "color_hex": "#D06A12",
        "description": "Crafts, woodworking, engineering builds, parkour, real-life manual skills",
    },
    {
        "code": ThemeCode.CULTURE.value,
        "display_name": "Culture, Stories & Facts",
        "color_hex": "#4F5BD5",
        "description": "Unusual history, trivia, cinema, Internet culture",
    },
    {
        "code": ThemeCode.COOKING.value,
        "display_name": "Cooking & Food",
        "color_hex": "#3CC7A5",
        "description": "Recipes, street food, chef skills, baking, food hacks",
    },
]

# Default game configuration aligned on MANIFESTE_GAME_DESIGN.md (§3, §4, §5, §7, §8, §10)
DEFAULT_GAME_CONFIGS: dict[str, dict] = {
    "booster_probabilities": {
        "cards_per_booster": 5,
        "god_pack_chance": 0.0015,
        "standard_table": {
            "common": 0.5200,
            "uncommon": 0.2800,
            "rare": 0.1200,
            "epic": 0.0550,
            "legendary": 0.0180,
            "mythic": 0.0055,
            "iconic": 0.0015,
        },
        # Manifeste §3.4 exact God Pack internal compositions (5 cards, Epic minimum)
        "god_pack_compositions": [
            {"weight": 0.450, "slots": ["epic", "epic", "epic", "epic", "epic"]},
            {"weight": 0.300, "slots": ["epic", "epic", "epic", "legendary", "legendary"]},
            {"weight": 0.150, "slots": ["epic", "epic", "epic", "epic", "legendary"]},
            {"weight": 0.070, "slots": ["epic", "epic", "epic", "epic", "mythic"]},
            {"weight": 0.020, "slots": ["epic", "legendary", "legendary", "legendary", "mythic"]},
            {"weight": 0.008, "slots": ["legendary", "legendary", "legendary", "legendary", "iconic"]},
            {"weight": 0.002, "slots": ["legendary", "legendary", "legendary", "mythic", "iconic"]},
        ],
    },
    # Manifeste §3.5 personal pity thresholds
    "pity_thresholds": {
        "epic": 30,
        "legendary": 80,
        "mythic": 200,
        "iconic": 500,
    },
    # Manifeste §4.2 finish drop rates per rarity
    "holo_probabilities": {
        "standard_by_rarity": {
            "common": {"none": 1.0},
            "uncommon": {"none": 1.0},
            "rare": {"none": 0.85, "holo_foil": 0.15},
            "epic": {"none": 0.70, "holo_foil": 0.20, "holo_prismatic": 0.10},
            "legendary": {"none": 0.55, "holo_foil": 0.25, "holo_prismatic": 0.15, "holo_gold": 0.05},
            "mythic": {"none": 0.40, "holo_foil": 0.30, "holo_prismatic": 0.20, "holo_gold": 0.10},
            "iconic": {
                "none": 0.25,
                "holo_foil": 0.30,
                "holo_prismatic": 0.25,
                "holo_gold": 0.18,
                "holo_glitch": 0.02,
            },
        },
        "god_pack_by_rarity": {
            "epic": {"none": 0.50, "holo_foil": 0.30, "holo_prismatic": 0.15, "holo_gold": 0.05},
            "legendary": {"none": 0.35, "holo_foil": 0.30, "holo_prismatic": 0.22, "holo_gold": 0.13},
            "mythic": {"none": 0.20, "holo_foil": 0.30, "holo_prismatic": 0.28, "holo_gold": 0.22},
            "iconic": {
                "none": 0.10,
                "holo_foil": 0.25,
                "holo_prismatic": 0.30,
                "holo_gold": 0.30,
                "holo_glitch": 0.05,
            },
        },
    },
    "rarity_thresholds": {
        "common": 0,
        "uncommon": 500_000,
        "rare": 2_000_000,
        "epic": 8_000_000,
        "legendary": 25_000_000,
        "mythic": 75_000_000,
        "iconic": 200_000_000,
    },
    "economy": {
        "booster_recharge_hours": 4,
        "booster_max_charges": 3,
        "tutorial_free_boosters": 5,
        "global_booster_cost_shards": 250,
        "theme_booster_cost_shards": 320,
        "fragments_per_booster": 5,
        "quest_reroll_cost_shards": 20,
        "daily_set_bonus_shards": 50,
        "showcase_base_slots": 6,
        "showcase_max_slots": 8,
        "showcase_slot_cost_shards": 500,
        "trade_feature_cost_shards": 50,
        "trade_daily_bonus_shards": 50,
        "trade_daily_bonus_fragments": 1,
        "login_streak_daily_shards": 50,
        "login_streak_day7_bonus_shards": 200,
        "first_watch_shards": 5,
        "first_watch_daily_cap_shards": 20,
        "lost_media_multiplier": 2.5,
        # Manifeste §10.5: recycling a full pack returns ~51% of its price (always < 100%)
        "recycle_shards": {
            "common": 5,
            "uncommon": 10,
            "rare": 25,
            "epic": 50,
            "legendary": 125,
            "mythic": 500,
            "iconic": 1250,
        },
        "holo_multipliers": {
            "none": 1.0,
            "holo_foil": 1.5,
            "holo_prismatic": 2.5,
            "holo_gold": 5.0,
            "holo_glitch": 10.0,
        },
        "collection_score_weights": {
            "common": 10,
            "uncommon": 25,
            "rare": 75,
            "epic": 200,
            "legendary": 600,
            "mythic": 1500,
            "iconic": 4000,
            "holo_foil_bonus": 50,
            "holo_prismatic_bonus": 150,
            "holo_gold_bonus": 400,
            "holo_glitch_bonus": 1000,
            "early_pull_bonus": 100,
            "lost_media_bonus": 200,
        },
    },
    "social_limits": {
        "daily_trades_limit": 5,
        "trade_expiry_hours": 24,
        "daily_submissions_limit": 3,
        "monthly_referrals_limit": 20,
        "submission_reward_boosters": 1,
        "submission_reward_shards": 100,
        "submission_vote_threshold": 50,
        "submission_vote_window_days": 7,
        "referral_referrer_boosters": 2,
        "referral_referee_boosters": 1,
        "referral_first_trade_bonus_shards": 100,
    },
    "feature_flags": {
        "first_watch_reward_enabled": True,
        "youtube_lost_media_db_purge_enabled": False,
    },
    "box_sets": {
        "pinned_slot_enabled": True,
        "half_milestone_shards": 50,
        "complete_milestone_shards": 300,
    },
}

DEFAULT_COSMETICS: list[dict] = [
    {
        "code": "avatar_neon_visor",
        "name": "Neon Visor Avatar",
        "category": "avatar",
        "price_shards": 500,
        "description": "90s arcade visor for your Le Videoclub avatar.",
        "preview_color": "#00F5D4",
    },
    {
        "code": "avatar_camcorder_pro",
        "name": "Pro Camcorder Rig",
        "category": "avatar",
        "price_shards": 1200,
        "description": "Shoulder-mount broadcast rig for Le Videoclub.",
        "preview_color": "#FFD43B",
    },
    {
        "code": "avatar_vhs_phantom",
        "name": "VHS Phantom Aura",
        "category": "avatar",
        "price_shards": 2200,
        "description": "Tracking-static silhouette aura in Le Videoclub.",
        "preview_color": "#FF2E5B",
    },
    {
        "code": "case_crt_scanline",
        "name": "CRT Scanline Frame",
        "category": "case",
        "price_shards": 800,
        "description": "Phosphor CRT trim for your collector showcase.",
        "preview_color": "#A8F07A",
    },
    {
        "code": "case_gold_vault",
        "name": "Vault 24K Case Trim",
        "category": "case",
        "price_shards": 2500,
        "description": "Precious gold-anodized collector showcase frame.",
        "preview_color": "#E7C256",
    },
    {
        "code": "case_iconic_chrome",
        "name": "Iconic Chrome Suite",
        "category": "case",
        "price_shards": 3000,
        "description": "Ultra-prestige mirror chrome case frame.",
        "preview_color": "#FAF8F2",
    },
]


def compute_rarity_for_views(view_count: int, thresholds: dict[str, int] | None = None) -> str:
    t = thresholds or DEFAULT_GAME_CONFIGS["rarity_thresholds"]
    for rarity in reversed(RARITY_ORDER):
        if view_count >= int(t.get(rarity.value, 0)):
            return rarity.value
    return Rarity.COMMON.value


def is_higher_rarity(candidate: str, current: str) -> bool:
    return RARITY_RANK.get(candidate, 0) > RARITY_RANK.get(current, 0)


def compute_mm_dv_number(video_id: str) -> int:
    """Deterministic 4-digit MM-DV catalog number persisted independently of YouTube IDs."""
    acc = 100
    for ch in video_id:
        acc = (acc * 31 + ord(ch)) % 9999
    return acc
