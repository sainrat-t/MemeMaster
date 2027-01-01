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


class FilmStatus(StrEnum):
    UPCOMING = "UPCOMING"        # EN SALLE MERCREDI PROCHAIN
    IN_THEATERS = "IN_THEATERS"  # EN SALLE
    POSTPONED = "POSTPONED"      # SORTIE REPORTÉE
    ARCHIVED = "ARCHIVED"        # ARCHIVED


DROPPABLE_FILM_STATUSES: tuple[str, ...] = (
    FilmStatus.UPCOMING.value,
    FilmStatus.IN_THEATERS.value,
)


class ShardLedgerMotif(StrEnum):
    PACK = "pack"
    RECYCLAGE = "recyclage"
    ECHANGE = "echange"
    QUETE = "quete"
    CRAFT = "craft"
    COSMETIQUE = "cosmetique"
    PARRAINAGE = "parrainage"
    BOX_OFFICE = "box_office"
    PECHE = "peche"
    POSTE = "poste"
    CABINE = "cabine"
    AUTRE = "autre"


# Obsolete Shorts / Lost Media achievements retired in Sprint 5 (M§17)
OBSOLETE_SHORTS_ACHIEVEMENT_CODES: frozenset[str] = frozenset(
    {
        "validated_scout",
        "archivist_1",
        "archivist_10",
        "archivist_25",
    }
)


# 18 Cinema Rayon genre colors & French labels (mirrors app/src/poc/cinemaMeta.js & tokens.css)
GENRE_RAYON_META: dict[str, dict] = {
    "ACT": {"name": "Action", "rgb": (228, 87, 46), "ink_rgb": (255, 255, 255)},
    "AVE": {"name": "Aventure", "rgb": (208, 140, 58), "ink_rgb": (20, 21, 24)},
    "ANI": {"name": "Animation", "rgb": (255, 159, 28), "ink_rgb": (20, 21, 24)},
    "COM": {"name": "Comédie", "rgb": (244, 196, 48), "ink_rgb": (20, 21, 24)},
    "CRI": {"name": "Crime", "rgb": (74, 78, 87), "ink_rgb": (255, 255, 255)},
    "DOC": {"name": "Documentaire", "rgb": (179, 168, 142), "ink_rgb": (20, 21, 24)},
    "DRA": {"name": "Drame", "rgb": (61, 111, 216), "ink_rgb": (255, 255, 255)},
    "FAM": {"name": "Familial", "rgb": (140, 203, 79), "ink_rgb": (20, 21, 24)},
    "FAN": {"name": "Fantastique", "rgb": (46, 156, 108), "ink_rgb": (255, 255, 255)},
    "GUE": {"name": "Guerre", "rgb": (107, 122, 58), "ink_rgb": (255, 255, 255)},
    "HIS": {"name": "Histoire", "rgb": (140, 90, 60), "ink_rgb": (255, 255, 255)},
    "HOR": {"name": "Horreur", "rgb": (179, 18, 46), "ink_rgb": (255, 255, 255)},
    "MUS": {"name": "Musique", "rgb": (217, 79, 156), "ink_rgb": (255, 255, 255)},
    "MYS": {"name": "Mystère", "rgb": (75, 91, 166), "ink_rgb": (255, 255, 255)},
    "ROM": {"name": "Romance", "rgb": (244, 154, 193), "ink_rgb": (20, 21, 24)},
    "SF": {"name": "Science-fiction", "rgb": (23, 168, 196), "ink_rgb": (20, 21, 24)},
    "THR": {"name": "Thriller", "rgb": (122, 46, 142), "ink_rgb": (255, 255, 255)},
    "WES": {"name": "Western", "rgb": (139, 74, 43), "ink_rgb": (255, 255, 255)},
}


# 18 TMDB genre IDs -> 3-letter rayon codes (matches app/src/poc/cinemaMeta.js)
TMDB_GENRE_ID_TO_CODE: dict[int, str] = {
    28: "ACT",
    12: "AVE",
    16: "ANI",
    35: "COM",
    80: "CRI",
    99: "DOC",
    18: "DRA",
    10751: "FAM",
    14: "FAN",
    10752: "GUE",
    36: "HIS",
    27: "HOR",
    10402: "MUS",
    9648: "MYS",
    10749: "ROM",
    878: "SF",
    53: "THR",
    37: "WES",
}

GENRE_CODE_TO_THEME: dict[str, str] = {
    "COM": "humor",
    "SF": "science",
    "SFI": "science",
    "ACT": "sports",
    "AVE": "sports",
    "ANI": "animals",
    "FAM": "animals",
    "MUS": "music",
    "DOC": "irl",
    "DRA": "culture",
    "HIS": "culture",
    "CRI": "culture",
    "POL": "culture",
    "THR": "gaming",
    "HOR": "gaming",
    "FAN": "gaming",
    "MYS": "gaming",
    "GUE": "culture",
    "ROM": "culture",
    "WES": "culture",
}


class HoloVariant(StrEnum):
    NONE = "none"
    HOLO_FOIL = "holo_foil"
    HOLO_PRISMATIC = "holo_prismatic"
    HOLO_GOLD = "holo_gold"
    HOLO_GLITCH = "holo_glitch"


# Manifeste §4.2 — Decoupled case tiers (strictly 0..4, no tier > 4 allowed)
CASE_MAX_TIER = 4

DEFAULT_CASE_TIERS: list[dict] = [
    {
        "tier": 0,
        "code": "standard",
        "display_name": "Standard",
        "multi_add": 0.0,
        "multi_times": 1.0,
        "recycle_multiplier": 1.0,
        "drop_budget": 0.9145,
    },
    {
        "tier": 1,
        "code": "foil",
        "display_name": "Foil",
        "multi_add": 0.1,
        "multi_times": 1.0,
        "recycle_multiplier": 1.5,
        "drop_budget": 0.06,
    },
    {
        "tier": 2,
        "code": "prismatic",
        "display_name": "Prismatique",
        "multi_add": 0.2,
        "multi_times": 1.0,
        "recycle_multiplier": 2.5,
        "drop_budget": 0.02,
    },
    {
        "tier": 3,
        "code": "gold",
        "display_name": "Gold",
        "multi_add": 0.4,
        "multi_times": 1.0,
        "recycle_multiplier": 5.0,
        "drop_budget": 0.005,
    },
    {
        "tier": 4,
        "code": "glitch",
        "display_name": "Glitch",
        "multi_add": 0.0,
        "multi_times": 1.5,
        "recycle_multiplier": 10.0,
        "drop_budget": 0.0005,
    },
]

# Manifeste §4.3 — Core visual finishes attached to CaseTier 0..4
DEFAULT_CASE_FINISHES: list[dict] = [
    {
        "code": HoloVariant.NONE.value,
        "tier": 0,
        "display_name": "Standard",
        "visual_code": "none",
        "drop_rate": 0.9145,
        "is_active": True,
        "is_default_for_tier": True,
    },
    {
        "code": HoloVariant.HOLO_FOIL.value,
        "tier": 1,
        "display_name": "Foil",
        "visual_code": "foil",
        "drop_rate": 0.06,
        "is_active": True,
        "is_default_for_tier": True,
    },
    {
        "code": HoloVariant.HOLO_PRISMATIC.value,
        "tier": 2,
        "display_name": "Prismatique",
        "visual_code": "prisma",
        "drop_rate": 0.02,
        "is_active": True,
        "is_default_for_tier": True,
    },
    {
        "code": HoloVariant.HOLO_GOLD.value,
        "tier": 3,
        "display_name": "Gold",
        "visual_code": "gold",
        "drop_rate": 0.005,
        "is_active": True,
        "is_default_for_tier": True,
    },
    {
        "code": HoloVariant.HOLO_GLITCH.value,
        "tier": 4,
        "display_name": "Glitch",
        "visual_code": "glitch",
        "drop_rate": 0.0005,
        "is_active": True,
        "is_default_for_tier": True,
    },
]


class StickerPoolType(StrEnum):
    PERMANENT = "permanent"
    SEASONAL = "seasonal"
    CONDITIONAL = "conditional"


STICKER_MAX_PER_CARD = 3

# Exact safe zones on the 768x1152 outer jewel-case lid (mirrors app/src/poc/catalog.js — Piste D)
STICKER_SAFE_ZONES: tuple[dict, ...] = (
    {"id": "top_left", "cx": 152, "cy": 118, "jx": 24, "jy": 18, "rot_min": -0.22, "rot_max": 0.14},
    {"id": "top_right", "cx": 616, "cy": 118, "jx": 24, "jy": 18, "rot_min": -0.14, "rot_max": 0.22},
    {"id": "bottom_left", "cx": 156, "cy": 1018, "jx": 26, "jy": 22, "rot_min": -0.18, "rot_max": 0.16},
    {"id": "bottom_right", "cx": 612, "cy": 1018, "jx": 26, "jy": 22, "rot_min": -0.16, "rot_max": 0.18},
    {"id": "mid_left", "cx": 96, "cy": 795, "jx": 12, "jy": 36, "rot_min": -0.24, "rot_max": 0.18},
    {"id": "mid_right", "cx": 672, "cy": 795, "jx": 12, "jy": 36, "rot_min": -0.18, "rot_max": 0.24},
)

# Sample parameter pools for variable-text stickers (`marquee_cameo`, `cyanotype_auteur`)
# Replaced by live Top-20 / active-film cast & director pool in Lot 1/Lot 3.
STICKER_PARAM_SAMPLE_NAMES: dict[str, tuple[str, ...]] = {
    "marquee_cameo": (
        "OMAR SY",
        "LÉA SEYDOUX",
        "PIERRE NINEY",
        "ADÈLE EXARCHOPOULOS",
        "JEAN-PIERRE DARROUSSIN",
        "VIRGINIE EFIRA",
    ),
    "cyanotype_auteur": (
        "Céline Sciamma",
        "Jacques Audiard",
        "Justine Triet",
        "Denis Villeneuve",
        "Apichatpong Weerasethakul",
        "Cédric Klapisch",
    ),
}

# Default sticker catalog seeded into `stickers` table (Fantasy Box-Office V2 — 23 game stickers, 22/12).
# Mirrors `design/stickers/collection-jeu.html` & `app/src/poc/catalog.js`:
#   - 23 permanent gameplay stickers, exact sum(drop_rate) = 0.1000 (10.00% per card)
#   - 1 conditional God Pack stamp (`god_pull`)
DEFAULT_STICKERS: list[dict] = [
    # --- Permanent pool: Common (5 stickers · 5.40% total) ---
    {
        "code": "ticket_stub",
        "name": "Talon de ticket",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.013,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "premiere_seance",
        "name": "Première séance",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0115,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "visa_cnc",
        "name": "Visa tricolore",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0105,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "prime_time",
        "name": "Non-stop",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.01,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "prolongation",
        "name": "Prolongation",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.009,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Permanent pool: Uncommon (7 stickers · 2.60% total) ---
    {
        "code": "version_us",
        "name": "Import US",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0046,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "seance_privee",
        "name": "Séance privée",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.004,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "frisson",
        "name": "Âmes sensibles",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.004,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "file_attente",
        "name": "File d'attente",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0036,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "director_cut",
        "name": "Version longue",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0036,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "ventre_mou",
        "name": "Ventre mou",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0032,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "echo",
        "name": "Bouche-à-oreille",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.003,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Permanent pool: Rare (4 stickers · 1.30% total) ---
    {
        "code": "increvable",
        "name": "Toujours à l'affiche",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.004,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "plaisir_coupable",
        "name": "Navet d'or",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0034,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "outsider",
        "name": "Outsider",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.003,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "passeport",
        "name": "VOSTF",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0026,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Permanent pool: Epic (4 stickers · 0.54% total) ---
    {
        "code": "immunite_cut",
        "name": "Laissez-passer",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0017,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "marquee_cameo",
        "name": "Caméo",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0014,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "label_art_essai",
        "name": "Art et Essai",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0012,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "llama",
        "name": "Lama copieur",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0011,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Permanent pool: Legendary (2 stickers · 0.15% total) ---
    {
        "code": "cyanotype_auteur",
        "name": "Un film de…",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0009,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    {
        "code": "copie_zero",
        "name": "Copie zéro",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0006,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Permanent pool: Mythic (1 sticker · 0.01% total) ---
    {
        "code": "carte_blanche",
        "name": "Carte blanche",
        "pool_type": StickerPoolType.PERMANENT.value,
        "drop_rate": 0.0001,
        "condition_code": None,
        "starts_at": None,
        "ends_at": None,
        "recycle_bonus": 0.0,
        "is_active": True,
    },
    # --- Conditional pool (God Pack prestige stamp) ---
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
]

# Rarity tier, family & collection metadata for each sticker (MANIFESTE §5 & design/stickers/)
# Exposed via GET /api/boosters/stickers for the catalog UI and admin tooling.
STICKER_METADATA_BY_CODE: dict[str, dict[str, str | None]] = {
    # Common (5)
    "ticket_stub": {"collection": "permanent", "rarity": Rarity.COMMON.value, "family": "acquis"},
    "premiere_seance": {"collection": "permanent", "rarity": Rarity.COMMON.value, "family": "pari"},
    "visa_cnc": {"collection": "permanent", "rarity": Rarity.COMMON.value, "family": "surcharge"},
    "prime_time": {"collection": "permanent", "rarity": Rarity.COMMON.value, "family": "surcharge"},
    "prolongation": {"collection": "permanent", "rarity": Rarity.COMMON.value, "family": "pari"},
    # Uncommon (7)
    "version_us": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value, "family": "surcharge"},
    "seance_privee": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value, "family": "pari"},
    "frisson": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value, "family": "surcharge"},
    "file_attente": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value, "family": "pari"},
    "director_cut": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value, "family": "surcharge"},
    "ventre_mou": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value, "family": "pari"},
    "echo": {"collection": "permanent", "rarity": Rarity.UNCOMMON.value, "family": "pari"},
    # Rare (4)
    "increvable": {"collection": "permanent", "rarity": Rarity.RARE.value, "family": "pari"},
    "plaisir_coupable": {"collection": "permanent", "rarity": Rarity.RARE.value, "family": "pari"},
    "outsider": {"collection": "permanent", "rarity": Rarity.RARE.value, "family": "pari"},
    "passeport": {"collection": "permanent", "rarity": Rarity.RARE.value, "family": "surcharge"},
    # Epic (4)
    "immunite_cut": {"collection": "permanent", "rarity": Rarity.EPIC.value, "family": "acquis"},
    "marquee_cameo": {"collection": "permanent", "rarity": Rarity.EPIC.value, "family": "surcharge", "param": "acteur"},
    "label_art_essai": {"collection": "permanent", "rarity": Rarity.EPIC.value, "family": "surcharge"},
    "llama": {"collection": "permanent", "rarity": Rarity.EPIC.value, "family": "joker"},
    # Legendary (2)
    "cyanotype_auteur": {"collection": "permanent", "rarity": Rarity.LEGENDARY.value, "family": "surcharge", "param": "réalisateur"},
    "copie_zero": {"collection": "permanent", "rarity": Rarity.LEGENDARY.value, "family": "acquis"},
    # Mythic (1)
    "carte_blanche": {"collection": "permanent", "rarity": Rarity.MYTHIC.value, "family": "joker"},
    # Conditional
    "god_pull": {"collection": "conditional", "rarity": Rarity.LEGENDARY.value, "family": "acquis"},
}

# Configurable gameplay parameters for all 23 bonus stickers (M§2.5 & M§5.3, 22/12).
# Rules text shown in the app is generated dynamically from these params and `weekly_metric`.
DEFAULT_STICKER_EFFECT_PARAMS: dict[str, dict] = {
    "ticket_stub": {"kind": "multi_add", "multi_add": 0.1},
    "premiere_seance": {"kind": "pari_week", "multi_add": 0.2, "target_week": 1},
    "visa_cnc": {"kind": "surcharge_country", "country": "FR"},
    "prime_time": {"kind": "surcharge_runtime_short", "sub_minutes": 45},
    "prolongation": {
        "kind": "pari_growth",
        "multi_add": 0.3,
        "metric_modes": ["entrees", "seances"],
    },
    "version_us": {"kind": "surcharge_country", "country": "US"},
    "seance_privee": {"kind": "pari_seance_privee", "multi_add": 0.3, "max_pct": 10.0},
    "frisson": {"kind": "surcharge_genre", "genre": "HOR"},
    "file_attente": {"kind": "pari_file_attente", "multi_add": 0.3, "top_n": 3, "min_count": 2},
    "director_cut": {"kind": "surcharge_runtime", "add_minutes": 45},
    "ventre_mou": {"kind": "pari_ventre_mou", "multi_add": 0.3, "rank_min": 11, "rank_max": 20},
    "echo": {"kind": "pari_echo", "prev_week_chips_pct": 20},
    "increvable": {
        "kind": "pari_longevity",
        "week_3_4_multi_add": 0.3,
        "week_5_plus_multi_add": 0.5,
    },
    "plaisir_coupable": {
        "kind": "pari_guilty_pleasure",
        "multi_add": 0.5,
        "eligible_pull_rarities": ["epic", "legendary", "mythic", "iconic"],
        "max_week": 2,
        "outside_top_rank": 10,
    },
    "outsider": {
        "kind": "pari_outsider",
        "multi_add": 0.5,
        "eligible_pull_rarities": ["common", "uncommon"],
        "top_rank_max": 20,
    },
    "passeport": {"kind": "surcharge_unique_country"},
    "immunite_cut": {"kind": "acquis_floor", "multi_add": 0.3, "min_top20_chips": 50},
    "marquee_cameo": {"kind": "surcharge_actor", "param_key": "actor_name"},
    "label_art_essai": {
        "kind": "surcharge_indie",
        "max_first_day_seances": 500,
        "max_release_copies": 300,
    },
    "llama": {"kind": "joker_copy"},
    "cyanotype_auteur": {"kind": "surcharge_director", "param_key": "director_name"},
    "copie_zero": {"kind": "multi_add", "multi_add": 0.6},
    "carte_blanche": {"kind": "joker_wildcard", "multi_times": 1.5},
    "god_pull": {"kind": "decorative"},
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


class TradeAudience(StrEnum):
    PUBLIC = "public"
    CLUB = "club"
    BLIND = "blind"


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

# Default game configuration aligned on MANIFESTE_GAME_DESIGN.md (§2.5, §3, §4, §5, §6, §7, §9, §13)
DEFAULT_GAME_CONFIGS: dict[str, dict] = {
    "weekly_metric": {
        "metric": "entrees",  # Phase 1: "entrees" (M§2.5) | Phase 2: "seances" (M§9.1)
        "entrees_tiers": [
            {"min": 600_000, "chips": 400},
            {"min": 400_000, "chips": 350},
            {"min": 275_000, "chips": 300},
            {"min": 190_000, "chips": 250},
            {"min": 125_000, "chips": 200},
            {"min": 80_000, "chips": 160},
            {"min": 50_000, "chips": 120},
            {"min": 30_000, "chips": 90},
            {"min": 0, "chips": 60},
        ],
        "seances_tiers": [
            {"min": 24_000, "chips": 400},
            {"min": 16_000, "chips": 350},
            {"min": 11_000, "chips": 300},
            {"min": 7_500, "chips": 250},
            {"min": 5_000, "chips": 200},
            {"min": 3_200, "chips": 160},
            {"min": 2_000, "chips": 120},
            {"min": 1_200, "chips": 90},
            {"min": 0, "chips": 60},
        ],
        "top20_bonus": {"1": 200, "2-3": 150, "4-10": 100, "11-20": 50},
    },
    # Manifeste §9.3 — 11 Top 5 combos across 4 families (1 max/family, 2 surcharges max/combo)
    "combos": {
        "max_surcharges_per_combo": 2,
        "max_combos_per_family": 1,
        "indie_max_first_day_seances": 500,
        "indie_max_release_copies": 300,
        "marathon_min_minutes": 660,
        "seance_express_max_minutes": 480,
        "increvables_min_week": 4,
        "increvables_min_films": 3,
        "items": {
            "exception_culturelle": {
                "family": "origine",
                "display_name": "Exception Culturelle",
                "condition": "5 films FR",
                "multi_add": 1.0,
            },
            "tour_du_monde": {
                "family": "origine",
                "display_name": "Tour du Monde",
                "condition": "5 pays différents",
                "multi_add": 0.8,
            },
            "nuit_us": {
                "family": "origine",
                "display_name": "Nuit US",
                "condition": "5 films US",
                "multi_add": 0.3,
            },
            "quinte_de_genre": {
                "family": "programme",
                "display_name": "Quinte de genre",
                "condition": "5 films partageant un même genre",
                "multi_add": 1.0,
            },
            "circuit_inde": {
                "family": "programme",
                "display_name": "Circuit Indé",
                "condition": "5 films sortis avec moins de 500 séances le premier jour",
                "multi_add": 0.6,
            },
            "trio_de_genre": {
                "family": "programme",
                "display_name": "Trio de genre",
                "condition": "3 films partageant un même genre",
                "multi_add": 0.3,
            },
            "marathon": {
                "family": "programme",
                "display_name": "Marathon",
                "condition": "Durée cumulée ≥ 11 h (660 min)",
                "multi_add": 0.3,
            },
            "seance_express": {
                "family": "programme",
                "display_name": "Séance Express",
                "condition": "Durée cumulée ≤ 8 h (480 min)",
                "multi_add": 0.5,
            },
            "les_increvables": {
                "family": "calendrier",
                "display_name": "Les Increvables",
                "condition": "Au moins 3 films en semaine 4 ou plus",
                "multi_add": 0.5,
            },
            "cycle_acteur_2": {
                "family": "lien",
                "display_name": "Cycle Acteur (×2)",
                "condition": "Même acteur parmi les 3 premiers rôles de 2 films",
                "multi_add": 0.6,
            },
            "cycle_acteur_3": {
                "family": "lien",
                "display_name": "Cycle Acteur (×3)",
                "condition": "Même acteur parmi les 3 premiers rôles de 3 films ou plus",
                "multi_add": 1.0,
            },
            "double_real": {
                "family": "lien",
                "display_name": "Double Réal",
                "condition": "Même réalisateur sur 2 films ou plus",
                "multi_add": 0.6,
            },
        },
    },
    # Manifeste §22.9 — Pêche : vers donnés chaque jour (minuit, Europe/Paris)
    "fishing": {"daily_baits": 3},
    # Bobines gagnées à chaque prise (§22.9)
    "fishing_prices": {
        "sardine": 8, "gobie": 8, "maquereau": 8,
        "rouget": 15, "daurade": 15, "clown": 15,
        "coffre": 30, "rascasse": 30, "globe": 30,
        "murene": 50, "espadon": 50,
        "lune": 85, "citron": 85, "thon_or": 200,
        "regalec": 150, "baudroie": 150, "fantome": 350,
        "coelacanthe": 300, "megalodon": 1000,
    },
    # Tri de la Poste (Floyd) : tournées par jour (minuit, Europe/Paris) et Bobines par colis trié, du niveau 1 au 7
    "postal": {"daily_shifts": 3},
    "postal_pay": {"per_parcel": [1, 1, 2, 3, 5, 7, 9]},
    # « En cabine ! » (Émile) : séances par jour (minuit, Europe/Paris), Bobines par échange réussi du niveau 1 au 7, prime du générique
    "cabin": {"daily_sessions": 3},
    "cabin_pay": {"per_exchange": [2, 2, 3, 3, 4, 4, 5], "finale": 48},
    # Atelier d'Émile (M§13.4) : les 7 raretés, films en salle ou mercredi prochain, aucune limite quotidienne
    "workshop": {
        "costs_by_rarity": {
            "common": 100,
            "uncommon": 200,
            "rare": 400,
            "epic": 750,
            "legendary": 1500,
            "mythic": 3000,
            "iconic": 5000,
        },
        "allowed_rarities": [
            "common",
            "uncommon",
            "rare",
            "epic",
            "legendary",
            "mythic",
            "iconic",
        ],
        "allowed_film_statuses": ["IN_THEATERS", "UPCOMING"],
    },
    # Manifeste §3.3, §8, §10, §15 & Brief B3 règle 7 — Lock Dimanche 20h00 (semaine en cours), Tape Report Mercredi 15h00, Upgrades & momentDuJour
    "schedule_and_rules": {
        "timezone": "Europe/Paris",
        "lock_day_of_week": "sunday",
        "lock_hour": 20,
        "lock_minute": 0,
        "fog_lift_minute": 1,
        "lock_target_mode": "current_week",  # "current_week" (Mer->Dim 20h00) | "next_week" (legacy Mar 17h00)
        "tape_report_publish_mode": "manual",  # "manual" (Phase 1) | "auto" (Phase 2)
        "tape_report_precompute_hour": 10,
        "tape_report_precompute_minute": 0,
        "tape_report_target_day": "wednesday",
        "tape_report_target_hour": 15,
        "tape_report_target_minute": 0,
        "top20_rank_source": "manual",  # "manual" (Phase 1) | "seances" (Phase 2 Plan B)
        "moment_du_jour": {
            "jour_end_hour": 17,
            "soir_end_hour": 22,
        },
        "rarity_upgrade_thresholds": {
            "top_20_min_rarity": "rare",
            "top_10_min_rarity": "epic",
            "top_3_min_rarity": "legendary",
            "apply_upgraded_sticker": True,
            "never_downgrade_on_recalc": True,
        },
        "postponed_or_archived_slot_rule": "dead_slot",
    },
    "config_meta": {
        "version": 1,
        "label": "v1",
        "last_updated_by": "seed",
        "last_updated_key": None,
    },
    "pool_rules": {
        "target_min_films": 40,
        "target_max_films": 60,
        "auto_archive_min_seances": 80,
        "s1_zero_seances_guard": True,
        "min_runtime_minutes": 60,
        "novelty_injection_timing": "tuesday_1701",
        "non_film_filter": {
            "min_runtime_minutes": 60,
            "require_theatrical_type_3": True,
            "prior_fr_release_days": 90,
            "max_world_age_days": 1460,
            "exclude_tv_movies": True,
            "release_window_days_before": 0,
        },
        "hype_signal": {
            "formula_version": "v1_yt_fr_top4_plus_tmdb_pop",
            "tmdb_popularity_weight": 15_000,
            "yt_min_duration_sec": 25,
            "yt_top_n_videos": 4,
            "legendary_floor": 500_000,
            "mythic_threshold": 6_000_000,
            "iconic_threshold": 10_000_000,
            "top_n_eligible_absolute": 2,
        },
        "wave_quotas": {
            "1": "legendary",
            "2": "epic",
            "3-4": "rare",
            "5-8": "uncommon",
            "default": "common",
        },
    },
    "booster_probabilities": {
        "cards_per_booster": 5,
        "god_pack_chance": 0.0015,
        "novelty_slot_enabled": True,
        "novelty_slot_count": 1,
        # Manifeste §5.1 & §6.1 (22/12): no guaranteed bonus sticker per pack (independent 10% roll per card only)
        "headliner_weights": {
            "upcoming": 3.0,
            "s1": 3.0,
            "s2_s3": 2.0,
            "other": 1.0,
        },
        # Arbitrated 06/12/2026 (E3-S1) for reduced 40-60 film pool
        "pool_edge_cases": {
            "god_pack_under_5_epic_plus": "step_down",
            "anti_dup_exhausted_rarity": "step_down",
            "novelty_slot_empty": "fallback_in_theaters",
            "pity_absent_rarity": "keep_armed",
            "parametric_sticker_no_top20": "fallback_now_showing_rare_first",
        },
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
    # Manifeste §3.4 personal pity thresholds
    "pity_thresholds": {
        "epic": 30,
        "legendary": 80,
        "mythic": 200,
        "iconic": 500,
    },
    # Manifeste §7 (07/12/2026): Walkout triggers strictly on cassette shell rarity (Legendary+)
    "walkout_thresholds": {
        "min_rarity": "legendary",
    },
    # Manifeste §4.1–§4.2 — Independent case finish drop rates (same distribution on ALL rarities!)
    "holo_probabilities": {
        "independent_distribution": {
            "none": 0.9145,
            "holo_foil": 0.06,
            "holo_prismatic": 0.02,
            "holo_gold": 0.005,
            "holo_glitch": 0.0005,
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
        # Manifeste §6.1: 1 free pack every 4h, stock cap 3 (consumed before bonus packs); unlimited Shards purchase
        "booster_recharge_hours": 4,
        "booster_max_charges": 3,
        "tutorial_free_boosters": 5,
        "global_booster_cost_shards": 250,
        "theme_booster_cost_shards": 320,
        "quest_reroll_cost_shards": 20,
        "daily_set_bonus_shards": 50,
        "trade_feature_cost_shards": 50,
        "trade_daily_bonus_shards": 50,
        "login_streak_daily_shards": 50,
        "login_streak_day7_bonus_shards": 200,
        "first_watch_shards": 5,
        "first_watch_daily_cap_shards": 20,
        "lost_media_multiplier": 2.5,
        "archived_recycle_multiplier": 1.0,
        "craft_daily_limit": None,
        "craft_cost_multiplier": 20,
        "craft_allowed_rarities": [
            "common",
            "uncommon",
            "rare",
            "epic",
            "legendary",
            "mythic",
            "iconic",
        ],
        "craft_allowed_film_statuses": ["IN_THEATERS", "UPCOMING"],
        # Manifeste §13.2–§13.3: recycling a full pack returns ~40% of its price (always < 100%)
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
        "referral_referrer_shards": 0,
        "referral_referee_shards": 0,
        "referral_first_trade_bonus_shards": 100,
    },
    "feature_flags": {
        "first_watch_reward_enabled": True,
        "youtube_lost_media_db_purge_enabled": False,
        "daily_quests_enabled": False,
    },
    "box_sets": {
        "pinned_slot_enabled": True,
        "half_milestone_shards": 50,
        "complete_milestone_shards": 300,
    },
    # Manifeste §11.2 — Box-Office Hebdo (percentiles, zero snowball rewards)
    "box_office_hebdo": {
        "percentile_tiers": [1, 5, 15, 50],
        "exclude_auto_renewed": True,
        "cosmetic_only_rewards": True,
    },
    # Manifeste §11.2 — gains du top 10, à prendre dans le blog d'Erickson (arbitrages Thibaut 28/12)
    "box_office_rewards": {
        "start_week": "2026-W52",  # Aucun gain pour les semaines d'avant
        "per_player": 5,  # Bobines du 1er par cinéma classé
        "min_first": 500,
        "max_first": 5000,  # Au-delà de 1 000 cinémas : à trancher
        "shares": [1, 0.5, 0.25, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1],
    },
    # Manifeste §11.3 — Ciné-Clubs (2–20 membres, entrée libre en cours de route, duels 1v1 hebdo 3/1/0 + Le Projectionniste)
    "cine_club": {
        "duels_enabled": False,  # Arbitrage Thibaut 22/12 : plus de duels, de saison ni de champion pour le moment
        "display_mode": "duels",  # Arbitrage Thibaut 17/12: duels 1v1 hebdo façon MPG (modèle dualisable DB)
        "allow_mid_season_join": True,
        "season_weeks": 8,
        "best_weeks_count": 6,
        "min_members": 2,
        "max_members": 20,
        "duel_draw_margin_pct": 1.0,
        "duel_points_win": 3,
        "duel_points_draw": 1,
        "duel_points_loss": 0,
        "ghost_name": "Le Projectionniste",
        "champion_sticker_code": "champion_cine_club",
        "champion_sticker_label": "Champion du Ciné-Club",
        "champion_profile_title": "Champion du Ciné-Club",
    },
}

DEFAULT_COSMETICS: list[dict] = [
    {
        "code": "avatar_neon_visor",
        "name": "Lunettes Nuit de Gala",
        "category": "avatar",
        "price_shards": 500,
        "description": "Paire de lunettes néon rétro pour ton villageois dans le Hall.",
        "preview_color": "#00F5D4",
    },
    {
        "code": "avatar_camcorder_pro",
        "name": "Badge Ouvreuse Collector",
        "category": "avatar",
        "price_shards": 1200,
        "description": "Épinglette dorée de cinéma de quartier pour ton profil.",
        "preview_color": "#FFD43B",
    },
    {
        "code": "avatar_vhs_phantom",
        "name": "Aura Pellicule Argentique",
        "category": "avatar",
        "price_shards": 2200,
        "description": "Aura lumineuse 35 mm autour de ton villageois dans le Cinéma.",
        "preview_color": "#FF2E5B",
    },
    {
        "code": "case_crt_scanline",
        "name": "Cadre Vitrine Cathodique",
        "category": "case",
        "price_shards": 800,
        "description": "Bordure phosphore rétro pour ta vitrine de cassettes.",
        "preview_color": "#A8F07A",
    },
    {
        "code": "case_gold_vault",
        "name": "Cadre Marquise Dorée",
        "category": "case",
        "price_shards": 2500,
        "description": "Finition laiton brossé de grande salle pour ta collection.",
        "preview_color": "#E7C256",
    },
    {
        "code": "case_iconic_chrome",
        "name": "Cadre Festival Chrome",
        "category": "case",
        "price_shards": 3000,
        "description": "Cadre prestige miroir des grands festivals de cinéma.",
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
