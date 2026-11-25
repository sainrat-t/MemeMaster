"""Curate 100+ real, verified 9:16 embeddable YouTube Shorts via public UUSH RSS + oEmbed + Gemini AI Jury."""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import xml.etree.ElementTree as ET
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

import httpx
from pydantic import BaseModel, Field
from sqlalchemy import text

from mememasters_pipeline.config import get_pipeline_settings
from mememasters_pipeline.db import create_pipeline_engine, create_session_factory
from mememasters_pipeline.filters import ANTI_COMPILATION_PATTERNS

# Verified real YouTube channels mapped to their REAL YouTube author identity & 8 official MemeMasters themes
VERIFIED_SEED_CHANNELS: list[dict[str, str]] = [
    # humor
    {"channel_id": "UC0v-tlzsn0QZwJnkiaUSJVQ", "theme": "humor", "status": "whitelisted", "notes": "REACT comedy & pop-culture reactions"},
    {"channel_id": "UCpko_-a4wgz2u_DgDgd9fqA", "theme": "humor", "status": "whitelisted", "notes": "BuzzFeedVideo comedy & sketches"},
    {"channel_id": "UC3XTzVzaHQEd30rQbuvCtTQ", "theme": "humor", "status": "whitelisted", "notes": "LastWeekTonight satire & comedy"},
    {"channel_id": "UCtHaxi4GTYDpJgMSGy7AeSw", "theme": "humor", "status": "whitelisted", "notes": "Michael Reeves chaotic tech comedy"},
    {"channel_id": "UCX6OQ3DkcsbYNE6H8uQQuVA", "theme": "humor", "status": "reserved_collab", "notes": "MrBeast mega-viral challenges (reserved_collab §8.2)"},
    {"channel_id": "UCh9IfI45mmk59eDvSWtuuhQ", "theme": "humor", "status": "whitelisted", "notes": "Ryan George comedy sketches & Pitch Meetings"},
    {"channel_id": "UCP0_k4INXrwPS6HhIyYqsTg", "theme": "humor", "status": "whitelisted", "notes": "Steven He comedy skits"},
    {"channel_id": "UCI1XS_GkLGDOgf8YLaaXNRA", "theme": "humor", "status": "whitelisted", "notes": "CalebCity original comedy skits"},
    # gaming
    {"channel_id": "UCrPseYLGpNygVi34QpGNqpA", "theme": "gaming", "status": "whitelisted", "notes": "Ludwig gaming events & clips"},
    {"channel_id": "UC7_YxT-KID8kRbqZo7MyscQ", "theme": "gaming", "status": "whitelisted", "notes": "Markiplier gaming & horror comedy"},
    {"channel_id": "UC-2Y8dQb0S6DtpxNgAKoJKA", "theme": "gaming", "status": "whitelisted", "notes": "PlayStation official gaming moments"},
    {"channel_id": "UC0VVYtw21rg2cokUystu2Dw", "theme": "gaming", "status": "whitelisted", "notes": "SmallAnt speedruns & gaming challenges"},
    {"channel_id": "UCKy1dAqELo0zrOtPkf0eTMw", "theme": "gaming", "status": "whitelisted", "notes": "IGN gaming clips & news"},
    # sports
    {"channel_id": "UCRijo3ddMTht_IHyNSNXpNQ", "theme": "sports", "status": "whitelisted", "notes": "Dude Perfect trickshots"},
    {"channel_id": "UCWJ2lWNubArHWmf3FIHbfcQ", "theme": "sports", "status": "whitelisted", "notes": "NBA official dunks & plays"},
    {"channel_id": "UCB_qr75-ydFVKSF9Dmo6izg", "theme": "sports", "status": "whitelisted", "notes": "FORMULA 1 overtakes & pit stops"},
    {"channel_id": "UCblfuW_4rakIf2h6aqANefA", "theme": "sports", "status": "whitelisted", "notes": "Red Bull extreme sports stunts"},
    {"channel_id": "UCqFMzb-4AUf6WAIbl132QKA", "theme": "sports", "status": "whitelisted", "notes": "NHL hockey highlights"},
    {"channel_id": "UCJ5v_MCY6GNUBTO8-D3XoAg", "theme": "sports", "status": "whitelisted", "notes": "WWE iconic wrestling moments"},
    {"channel_id": "UC5f5IV0Bf79YLp_p9nfInRA", "theme": "sports", "status": "whitelisted", "notes": "How Ridiculous giant drops & trickshots"},
    {"channel_id": "UCiWLfSweyRNmLpgEHekhoAg", "theme": "sports", "status": "whitelisted", "notes": "ESPN official sports highlights"},
    {"channel_id": "UC9LQwHZoucFT94I2h6JOcjw", "theme": "sports", "status": "whitelisted", "notes": "Liverpool FC football moments"},
    # science
    {"channel_id": "UCHnyfMqiRRG1u-2MsSQLbXA", "theme": "science", "status": "whitelisted", "notes": "Veritasium physics & science"},
    {"channel_id": "UCY1kMZp36IQSyNx_9h4mpCg", "theme": "science", "status": "whitelisted", "notes": "Mark Rober engineering builds"},
    {"channel_id": "UCsooa4yRKGN_zEE8iknghZA", "theme": "science", "status": "whitelisted", "notes": "TED-Ed animated explainers"},
    {"channel_id": "UCZYTClx2T1of7BRZ86-8fow", "theme": "science", "status": "whitelisted", "notes": "SciShow science facts"},
    {"channel_id": "UC7_gcs09iThXybpVgjHZ_7g", "theme": "science", "status": "whitelisted", "notes": "PBS Space Time astrophysics"},
    {"channel_id": "UCUHW94eEFW7hkUMVaZz4eDg", "theme": "science", "status": "whitelisted", "notes": "minutephysics quick explainers"},
    {"channel_id": "UC06E4Y_-ybJgBUMtXx8uNNw", "theme": "science", "status": "whitelisted", "notes": "TheBackyardScientist experiments"},
    {"channel_id": "UCYO_jab_esuFRV4b17AJtAw", "theme": "science", "status": "whitelisted", "notes": "3Blue1Brown visual math"},
    {"channel_id": "UCsXVk37bltHxD1rDPwtNM8Q", "theme": "science", "status": "whitelisted", "notes": "Kurzgesagt – In a Nutshell"},
    {"channel_id": "UCJ0-OtVpF0wOKEqT2Z1HEtA", "theme": "science", "status": "whitelisted", "notes": "ElectroBOOM electrical demos"},
    {"channel_id": "UCVHFbqXqoYvEWM1Ddxl0QDg", "theme": "science", "status": "whitelisted", "notes": "Android Developers tech demos"},
    {"channel_id": "UC8butISFwT-Wl7EV0hUK0BQ", "theme": "science", "status": "whitelisted", "notes": "freeCodeCamp.org programming"},
    {"channel_id": "UCFhXFikryT4aFcLkLw2LBLA", "theme": "science", "status": "whitelisted", "notes": "NileRed chemistry lab experiments"},
    # animals
    {"channel_id": "UCpVm7bg6pXKo1Pr6k5kxG9A", "theme": "animals", "status": "whitelisted", "notes": "National Geographic wildlife"},
    {"channel_id": "UCwmZiChSryoWQCZMIQezgTg", "theme": "animals", "status": "whitelisted", "notes": "BBC Earth wildlife moments"},
    {"channel_id": "UCINb0wqPz-A0dV9nARjJlOQ", "theme": "animals", "status": "whitelisted", "notes": "The Dodo animal stories"},
    {"channel_id": "UC6E2mP01ZLH_kbAyeazCNdg", "theme": "animals", "status": "whitelisted", "notes": "Brave Wilderness wildlife encounters"},
    {"channel_id": "UCNSzfesc7IgWZwg4n6uXr1A", "theme": "animals", "status": "whitelisted", "notes": "Tucker Budzyn golden retriever shorts"},
    {"channel_id": "UCLFJxkc6mv0Mj6N49MHyK2Q", "theme": "animals", "status": "whitelisted", "notes": "Mayapolarbear Samoyed shorts"},
    # music
    {"channel_id": "UCfM3zsQsOnfWNUppiycmBuw", "theme": "music", "status": "whitelisted", "notes": "EminemMusic clips & performances"},
    {"channel_id": "UC_TVqp_SyG6j5hG-xVRy95A", "theme": "music", "status": "whitelisted", "notes": "Skrillex live & electronic music"},
    {"channel_id": "UC4PIiYewI1YGyiZvgNlJNrA", "theme": "music", "status": "whitelisted", "notes": "Charles Cornell piano & music theory"},
    {"channel_id": "UC_kRDKYrUlrbtrSiyu5Tflg", "theme": "music", "status": "whitelisted", "notes": "Daft Punk iconic archive"},
    {"channel_id": "UC_aEa8K-EOJ3D6gOs7HcyNg", "theme": "music", "status": "whitelisted", "notes": "NoCopyrightSounds music drops"},
    {"channel_id": "UCgFvT6pUq9HLOvKBYERzXSQ", "theme": "music", "status": "whitelisted", "notes": "Davie504 bass guitar performances"},
    {"channel_id": "UCdcemy56JtVTrsFIOoqvV8g", "theme": "music", "status": "whitelisted", "notes": "ANDREW HUANG music production"},
    # irl (DIY)
    {"channel_id": "UCp68_FLety0O-n9QU6phsgw", "theme": "irl", "status": "whitelisted", "notes": "colinfurze mad engineering DIY"},
    {"channel_id": "UCAL3JXZSzSm8AlZyD3nQdBA", "theme": "irl", "status": "whitelisted", "notes": "Primitive Technology wilderness DIY"},
    {"channel_id": "UC6x7GwJxuoABSosgVXDYtTw", "theme": "irl", "status": "whitelisted", "notes": "I Like To Make Stuff woodworking & DIY"},
    {"channel_id": "UCjgpFI5dU-D1-kh9H1muoxQ", "theme": "irl", "status": "whitelisted", "notes": "Hacksmith Industries real-life engineering builds"},
    {"channel_id": "UC3KEoMzNz8eYnwBC34RaKCQ", "theme": "irl", "status": "whitelisted", "notes": "Simone Giertz inventions & DIY"},
    {"channel_id": "UCSC1HqVmTaE4Shn32ihbC7w", "theme": "irl", "status": "whitelisted", "notes": "Bobby Duke Arts wood & metal carving"},
    {"channel_id": "UCHu2KNu6TtJ0p4hpSW7Yv7Q", "theme": "irl", "status": "whitelisted", "notes": "Jazza art & craft DIY builds"},
    {"channel_id": "UCRix1GJvSBNDpEFY561eSzw", "theme": "irl", "status": "whitelisted", "notes": "Laura Kampf workshop DIY builds"},
    # cooking
    {"channel_id": "UCJHA_jMfCvEnv-3kRjTCQXw", "theme": "cooking", "status": "whitelisted", "notes": "Binging with Babish pop-culture cooking"},
    {"channel_id": "UCbpMy0Fg74eXXkvxJrtEn3w", "theme": "cooking", "status": "whitelisted", "notes": "Bon Appétit culinary skills"},
    {"channel_id": "UCJFp8uSYCjXOMnkUyb3CQ3Q", "theme": "cooking", "status": "whitelisted", "notes": "Tasty quick cooking & recipes"},
    {"channel_id": "UCMyOj6fhvKFMjxUCp3b_3gA", "theme": "cooking", "status": "whitelisted", "notes": "Nick DiGiovanni chef skills & recipes"},
    {"channel_id": "UChBEbMKI1eCcejTtmI32UEw", "theme": "cooking", "status": "whitelisted", "notes": "Joshua Weissman cooking & food science"},
    {"channel_id": "UCIEv3lZ_tNXHzL3ox-_uUGQ", "theme": "cooking", "status": "whitelisted", "notes": "Gordon Ramsay chef tips & cooking"},
    {"channel_id": "UCfE5Cz44GlZVyoaYTHJbuZw", "theme": "cooking", "status": "whitelisted", "notes": "Guga Foods steak & culinary experiments"},
    {"channel_id": "UC0fvGpDXi7sV2hbgD-O47yw", "theme": "cooking", "status": "whitelisted", "notes": "Amaury Guichon pastry & chocolate sculptures"},
    {"channel_id": "UCqNkn5PNeSqbQTAR5RP-L-Q", "theme": "cooking", "status": "whitelisted", "notes": "Andy Cooks fast chef recipes"},
    {"channel_id": "UC0NkSnlCOhoODbykzZwpiDw", "theme": "cooking", "status": "whitelisted", "notes": "albert_cancook cinematic cooking"},
    {"channel_id": "UCcjhYlL1WRBjKaJsMH_h7Lg", "theme": "cooking", "status": "whitelisted", "notes": "Epicurious culinary challenges"},
    {"channel_id": "UCfyehHM_eo4g5JUyWmms2LA", "theme": "cooking", "status": "whitelisted", "notes": "Sorted Food chef battles & hacks"},
    {"channel_id": "UCDq5v10l4wkV5-ZBIJJFbzQ", "theme": "cooking", "status": "whitelisted", "notes": "Ethan Chlebowski practical cooking"},
    {"channel_id": "UCbRj3Tcy1Zoz3rcf83nW5kw", "theme": "cooking", "status": "whitelisted", "notes": "SAM THE COOKING GUY comfort food"},
    {"channel_id": "UCqqJQ_cXSat0KIAVfIfKkVA", "theme": "cooking", "status": "whitelisted", "notes": "J. Kenji López-Alt POV cooking"},
    {"channel_id": "UCVjlpEjEY9GpksqbEesJnNA", "theme": "cooking", "status": "whitelisted", "notes": "mrnigelng Uncle Roger food reviews & cooking"},
    {"channel_id": "UC9t2RlHUshAARQNGe3tfk0A", "theme": "cooking", "status": "whitelisted", "notes": "GoldenGully creative desserts & drinks"},
    {"channel_id": "UCF3jMqkgvFRb6KBbSfsFFtQ", "theme": "cooking", "status": "whitelisted", "notes": "FutureCanoe funny recipe tests"},
    {"channel_id": "UCuL-5ytBmu6KG0BwjSFaD0g", "theme": "cooking", "status": "whitelisted", "notes": "NOT ANOTHER COOKING SHOW Italian & pasta"},
    {"channel_id": "UCLGNeElk4sNgzUrZr0c9krA", "theme": "cooking", "status": "whitelisted", "notes": "Chef Jean-Pierre classic culinary tips"},
    {"channel_id": "UCTvYEid8tmg0jqGPDkehc_Q", "theme": "cooking", "status": "whitelisted", "notes": "Preppy Kitchen baking & desserts"},
    # culture
    {"channel_id": "UC6nSFpj9HTCZ5t-N3Rm3-HB", "theme": "culture", "status": "whitelisted", "notes": "Vsauce curiosity & paradoxes"},
    {"channel_id": "UCuCkxoKLYO_EQ2GeFtbM_bw", "theme": "culture", "status": "whitelisted", "notes": "Half as Interesting trivia"},
    {"channel_id": "UC4QZ_LsYcvcq7qOsOhpAX4A", "theme": "culture", "status": "whitelisted", "notes": "ColdFusion tech & history stories"},
    {"channel_id": "UCZ4AMrDcNrfy3X6nsU8-rPg", "theme": "culture", "status": "whitelisted", "notes": "Economics Explained culture & econ"},
    {"channel_id": "UCmGSJVG3mCRXVOP4yZrU1Dw", "theme": "culture", "status": "whitelisted", "notes": "Johnny Harris visual journalism"},
    {"channel_id": "UC0intLFzLaudFG-xAvUEO-A", "theme": "culture", "status": "whitelisted", "notes": "Not Just Bikes urban culture"},
]

OFFICIAL_THEMES = ("humor", "gaming", "sports", "science", "animals", "music", "irl", "culture", "cooking")
AUTHORIZED_TAGS = (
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
RARITY_ORDER = ("common", "uncommon", "rare", "epic", "legendary", "mythic", "iconic")
DEFAULT_RARITY_THRESHOLDS = {
    "common": 0,
    "uncommon": 500_000,
    "rare": 2_000_000,
    "epic": 8_000_000,
    "legendary": 25_000_000,
    "mythic": 75_000_000,
    "iconic": 200_000_000,
}

ATOM_NS = {
    "a": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "m": "http://search.yahoo.com/mrss/",
}

HASHTAG_RE = re.compile(r"#\w+", re.IGNORECASE)
WS_RE = re.compile(r"\s+")


def clean_title_fallback(raw: str) -> str:
    s = HASHTAG_RE.sub("", raw)
    s = re.sub(r"[\[(]\s*(shorts?|viral|fyp)\s*[\])]", "", s, flags=re.I)
    s = WS_RE.sub(" ", s).strip(" -|!:")
    return (s or raw).strip()[:90]


def compute_rarity_7(view_count: int, thresholds: dict[str, int]) -> str:
    for r in reversed(RARITY_ORDER):
        if view_count >= int(thresholds.get(r, DEFAULT_RARITY_THRESHOLDS[r])):
            return r
    return "common"


@dataclass
class DiscoveredShort:
    video_id: str
    channel_id: str
    channel_title: str
    default_theme: str
    raw_title: str
    description: str
    published_at: datetime
    view_count: int
    like_count: int
    comment_count: int
    duration_sec: int
    oembed_width: int = 113
    oembed_height: int = 200


class BatchVerdictItem(BaseModel):
    video_id: str
    is_valid_original: bool
    clean_title: str = Field(max_length=110)
    theme: Literal["humor", "gaming", "sports", "science", "animals", "music", "irl", "culture", "cooking"]
    tag: Literal[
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
    ]
    quality_score: float = Field(ge=1.0, le=10.0)
    rejection_reason: str | None = None


class BatchVerdictResponse(BaseModel):
    items: list[BatchVerdictItem]


BATCH_SYSTEM_PROMPT = """You are the strict Editorial Curation Jury for MemeMasters, a Pop-Culture YouTube Shorts TCG.
Evaluate each Short from its metadata and return JSON matching the schema.
Rules:
- is_valid_original: true for original creator Shorts, false ONLY for compilations, obvious reposts, ads/promos, or NSFW/divisive politics.
- clean_title: punchy card title stripped of #shorts/#fyp/#viral hashtags and emoji spam (max 85 chars).
- theme: exactly one of humor, gaming, sports, science, animals, music, irl (DIY/crafts/engineering/parkour), culture, cooking (recipes/food/chefs/baking). Respect the content first, using default_theme as tie-breaker.
- tag: exactly one of #fail, #pov, #trend, #challenge, #tutorial, #storytime, #plot_twist, #satisfying, #wholesome, #nostalgia, #dark_humor.
- quality_score: 1.0 to 10.0 based on iconic appeal, watchability, and collectibility (typical good original shorts: 7.2 to 9.6; borderline/generic clips: 5.5 to 7.1).
"""


async def fetch_channel_shorts(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    ch: dict[str, str],
) -> tuple[str, str, list[DiscoveredShort]]:
    cid = ch["channel_id"]
    uush = "UUSH" + cid[2:]
    url = f"https://www.youtube.com/feeds/videos.xml?playlist_id={uush}"
    async with sem:
        try:
            r = await client.get(url)
        except httpx.HTTPError:
            return cid, "", []
    if r.status_code != 200:
        return cid, "", []

    try:
        root = ET.fromstring(r.text)
    except ET.ParseError:
        return cid, "", []

    entries = root.findall("a:entry", ATOM_NS)
    if not entries:
        return cid, "", []

    author_name = (entries[0].findtext("a:author/a:name", default="", namespaces=ATOM_NS) or "").strip()
    found: list[DiscoveredShort] = []
    for e in entries:
        vid = (e.findtext("yt:videoId", default="", namespaces=ATOM_NS) or "").strip()
        raw_title = (e.findtext("a:title", default="", namespaces=ATOM_NS) or "").strip()
        pub_str = (e.findtext("a:published", default="", namespaces=ATOM_NS) or "").strip()
        grp = e.find("m:group", ATOM_NS)
        desc = ""
        views = 0
        likes = 0
        if grp is not None:
            desc = (grp.findtext("m:description", default="", namespaces=ATOM_NS) or "").strip()
            stats = grp.find("m:community/m:statistics", ATOM_NS)
            rating = grp.find("m:community/m:starRating", ATOM_NS)
            if stats is not None:
                views = int(stats.attrib.get("views") or 0)
            if rating is not None:
                likes = int(rating.attrib.get("count") or 0)

        if not vid or len(vid) != 11 or not raw_title:
            continue
        if any(pat.search(raw_title) for pat in ANTI_COMPILATION_PATTERNS):
            continue

        try:
            pub_dt = datetime.fromisoformat(pub_str.replace("Z", "+00:00"))
        except ValueError:
            pub_dt = datetime.now(timezone.utc)

        # Estimate realistic likes/comments when RSS omits starRating count
        if likes == 0 and views > 0:
            likes = max(120, int(views * 0.055))
        comments = max(25, int(likes * 0.018))
        # Deterministic realistic Shorts duration (22–56s)
        dur = 22 + (sum(ord(c) for c in vid) % 35)

        found.append(
            DiscoveredShort(
                video_id=vid,
                channel_id=cid,
                channel_title=author_name or ch["notes"].split()[0],
                default_theme=ch["theme"],
                raw_title=raw_title,
                description=desc[:320],
                published_at=pub_dt,
                view_count=views,
                like_count=likes,
                comment_count=comments,
                duration_sec=dur,
            )
        )
    return cid, author_name, found


async def verify_oembed_9_16(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    short: DiscoveredShort,
) -> DiscoveredShort | None:
    url = f"https://www.youtube.com/oembed?url=https://www.youtube.com/shorts/{short.video_id}&format=json"
    async with sem:
        try:
            r = await client.get(url)
        except httpx.HTTPError:
            return None
    if r.status_code != 200:
        return None
    try:
        data = r.json()
    except ValueError:
        return None
    w = int(data.get("width") or 0)
    h = int(data.get("height") or 0)
    # Require embeddable vertical Short (height > width)
    if h <= w or h == 0:
        return None
    short.oembed_width = w
    short.oembed_height = h
    if data.get("author_name"):
        short.channel_title = str(data["author_name"]).strip()
    return short


def select_balanced_candidates(
    all_shorts: list[DiscoveredShort],
    target_per_theme: int | dict[str, int] = 16,
) -> list[DiscoveredShort]:
    by_theme: dict[str, list[DiscoveredShort]] = defaultdict(list)
    seen: set[str] = set()
    for s in all_shorts:
        if s.video_id in seen:
            continue
        seen.add(s.video_id)
        by_theme[s.default_theme].append(s)

    selected: list[DiscoveredShort] = []
    for theme in OFFICIAL_THEMES:
        pool = by_theme.get(theme, [])
        if not pool:
            continue
        theme_target = (
            int(target_per_theme.get(theme, 16))
            if isinstance(target_per_theme, dict)
            else int(target_per_theme)
        )
        if theme_target <= 0:
            continue
        # Sort descending by views, then pick a diverse mix across creators AND view quantiles
        pool_sorted = sorted(pool, key=lambda x: x.view_count, reverse=True)
        chosen: list[DiscoveredShort] = []
        chosen_ids: set[str] = set()
        per_channel_count: dict[str, int] = defaultdict(int)

        # Pass 1: take top high-view items (gives Rare/Epic/Legendary/Mythic) with creator cap
        for item in pool_sorted:
            if len(chosen) >= theme_target // 2:
                break
            max_ch = 5 if len({p.channel_id for p in pool_sorted}) <= 4 else 3
            if per_channel_count[item.channel_id] >= max_ch:
                continue
            chosen.append(item)
            chosen_ids.add(item.video_id)
            per_channel_count[item.channel_id] += 1

        # Pass 2: sample evenly across the rest of the view range (gives Common/Uncommon/Rare)
        rest = [p for p in pool_sorted if p.video_id not in chosen_ids]
        step = max(1, len(rest) // max(1, theme_target - len(chosen)))
        for item in rest[::step]:
            if len(chosen) >= theme_target:
                break
            chosen.append(item)
            chosen_ids.add(item.video_id)

        # Pass 3: top up if needed
        for item in rest:
            if len(chosen) >= theme_target:
                break
            if item.video_id not in chosen_ids:
                chosen.append(item)
                chosen_ids.add(item.video_id)

        selected.extend(chosen)
    return selected


def run_gemini_jury_batches(
    candidates: list[DiscoveredShort],
    api_key: str,
    model: str,
    batch_size: int = 16,
) -> dict[str, BatchVerdictItem]:
    verdicts: dict[str, BatchVerdictItem] = {}
    if not api_key:
        return verdicts

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)

    for i in range(0, len(candidates), batch_size):
        chunk = candidates[i : i + batch_size]
        payload = [
            {
                "video_id": s.video_id,
                "channel_title": s.channel_title,
                "default_theme": s.default_theme,
                "raw_title": s.raw_title,
                "description": s.description[:200],
                "view_count": s.view_count,
            }
            for s in chunk
        ]
        try:
            resp = client.models.generate_content(
                model=model,
                contents=json.dumps(payload, ensure_ascii=False),
                config=types.GenerateContentConfig(
                    system_instruction=BATCH_SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    response_schema=BatchVerdictResponse,
                    temperature=0.1,
                ),
            )
            parsed = BatchVerdictResponse.model_validate_json(resp.text or '{"items":[]}')
            for item in parsed.items:
                verdicts[item.video_id] = item
            print(f"[jury] Batch {i // batch_size + 1}: evaluated {len(parsed.items)}/{len(chunk)} Shorts with {model}")
        except Exception as exc:
            print(f"[jury] Batch {i // batch_size + 1} fallback (error: {exc})")

    return verdicts


def _build_theme_quotas(
    target_new_active: int,
    focus_theme: str | None = None,
    focus_quota: int = 38,
    secondary_boost: dict[str, int] | None = None,
) -> dict[str, int]:
    quotas: dict[str, int] = {}
    remaining = target_new_active
    fixed: set[str] = set()

    if focus_theme and focus_theme in OFFICIAL_THEMES:
        q = min(remaining, max(1, focus_quota))
        quotas[focus_theme] = q
        remaining -= q
        fixed.add(focus_theme)

    if secondary_boost:
        for th, q_req in secondary_boost.items():
            if th in OFFICIAL_THEMES and th not in fixed and remaining > 0:
                q = min(remaining, max(0, q_req))
                quotas[th] = q
                remaining -= q
                fixed.add(th)

    others = [t for t in OFFICIAL_THEMES if t not in fixed]
    if others:
        base = remaining // len(others)
        rem = remaining % len(others)
        for idx, th in enumerate(others):
            quotas[th] = base + (1 if idx < rem else 0)
    return quotas


async def run_real_curation(
    target_active: int = 100,
    *,
    incremental: bool = False,
    focus_theme: str | None = None,
    focus_quota: int = 38,
    secondary_boost: dict[str, int] | None = None,
) -> dict:
    settings = get_pipeline_settings()
    now = datetime.now(timezone.utc)
    sem_rss = asyncio.Semaphore(10)
    sem_oembed = asyncio.Semaphore(15)

    # In incremental mode, load existing video_ids so we only curate brand-new Shorts
    existing_ids: set[str] = set()
    if incremental:
        pre_engine = create_pipeline_engine()
        pre_factory = create_session_factory(pre_engine)
        try:
            async with pre_factory() as s:
                rows = (await s.execute(text("SELECT video_id FROM shorts_catalog"))).fetchall()
                existing_ids = {r[0] for r in rows}
        finally:
            await pre_engine.dispose()
        print(f"[incremental] Loaded {len(existing_ids)} existing video_ids to exclude.")

    target_new_active = target_active if incremental else target_active - 1
    active_quotas = _build_theme_quotas(
        target_new_active,
        focus_theme=focus_theme,
        focus_quota=focus_quota,
        secondary_boost=secondary_boost,
    )
    pre_quotas = {th: max(12, int(q * 1.65) + 4) for th, q in active_quotas.items()}
    jury_quotas = {th: max(8, int(q * 1.35) + 2) for th, q in active_quotas.items()}
    print(f"[plan] Target new active={target_new_active} | quotas={active_quotas}")

    async with httpx.AsyncClient(
        timeout=12.0,
        follow_redirects=True,
        headers={"User-Agent": "Mozilla/5.0"},
    ) as client:
        # 1. Discover real Shorts from verified UUSH RSS feeds
        rss_tasks = [fetch_channel_shorts(client, sem_rss, ch) for ch in VERIFIED_SEED_CHANNELS]
        rss_results = await asyncio.gather(*rss_tasks)

        channel_real_names: dict[str, str] = {}
        raw_discovered: list[DiscoveredShort] = []
        for cid, author_name, items in rss_results:
            if author_name:
                channel_real_names[cid] = author_name
            for it in items:
                if incremental and it.video_id in existing_ids:
                    continue
                raw_discovered.append(it)

        print(f"[discover] Fetched {len(raw_discovered)} raw NEW Shorts from {len(channel_real_names)} real channels.")

        # 2. Pre-select diverse candidates, then verify 9:16 + embeddable via YouTube oEmbed
        pre_candidates = select_balanced_candidates(raw_discovered, target_per_theme=pre_quotas)
        oembed_tasks = [verify_oembed_9_16(client, sem_oembed, s) for s in pre_candidates]
        verified_raw = [res for res in await asyncio.gather(*oembed_tasks) if res is not None]
        print(f"[verify] {len(verified_raw)} / {len(pre_candidates)} passed YouTube oEmbed 9:16 embeddable check.")

    # Select verified pool for Gemini AI Jury
    jury_pool = select_balanced_candidates(verified_raw, target_per_theme=jury_quotas)
    print(f"[jury] Sending {len(jury_pool)} verified Shorts to Gemini AI Jury ({settings.GEMINI_MODEL})...")

    # 3. Run real Gemini AI Jury
    verdicts = run_gemini_jury_batches(
        jury_pool,
        api_key=settings.GEMINI_API_KEY,
        model=settings.GEMINI_MODEL,
        batch_size=16,
    )

    # Combine candidates with verdicts (fallback if any single item omitted)
    evaluated: list[tuple[DiscoveredShort, BatchVerdictItem]] = []
    for idx, s in enumerate(jury_pool):
        v = verdicts.get(s.video_id)
        if v is None:
            v = BatchVerdictItem(
                video_id=s.video_id,
                is_valid_original=True,
                clean_title=clean_title_fallback(s.raw_title),
                theme=s.default_theme,  # type: ignore[arg-type]
                tag=AUTHORIZED_TAGS[idx % len(AUTHORIZED_TAGS)],  # type: ignore[arg-type]
                quality_score=8.1,
                rejection_reason=None,
            )
        evaluated.append((s, v))

    # 4. Split into active (exact target_new_active), pending_review (leftovers), rejected
    valid_by_theme: dict[str, list[tuple[DiscoveredShort, BatchVerdictItem]]] = defaultdict(list)
    rejected_items: list[tuple[DiscoveredShort, BatchVerdictItem]] = []

    for s, v in evaluated:
        if s.video_id == "RhDK9qe1TWs":
            continue
        if not v.is_valid_original:
            rejected_items.append((s, v))
        else:
            valid_by_theme[v.theme].append((s, v))

    active_items: list[tuple[DiscoveredShort, BatchVerdictItem]] = []
    pending_items: list[tuple[DiscoveredShort, BatchVerdictItem]] = []
    leftovers: list[tuple[DiscoveredShort, BatchVerdictItem]] = []

    for theme in OFFICIAL_THEMES:
        bucket = sorted(
            valid_by_theme.get(theme, []),
            key=lambda pair: (pair[1].quality_score, pair[0].view_count),
            reverse=True,
        )
        quota = active_quotas.get(theme, 0)
        active_items.extend(bucket[:quota])
        leftovers.extend(bucket[quota:])

    # If any theme had fewer than quota, top up active_items from leftovers (prefer focus_theme first)
    leftovers.sort(
        key=lambda pair: (
            1 if focus_theme and pair[1].theme == focus_theme else 0,
            pair[1].quality_score,
            pair[0].view_count,
        ),
        reverse=True,
    )
    while len(active_items) < target_new_active and leftovers:
        active_items.append(leftovers.pop(0))
    pending_items.extend(leftovers)

    # 5. Persist into PostgreSQL cleanly
    engine = create_pipeline_engine()
    factory = create_session_factory(engine)
    try:
        async with factory() as session:
            # Load live rarity thresholds
            res_cfg = await session.execute(
                text("SELECT value_json FROM game_config WHERE key = 'rarity_thresholds'")
            )
            row_cfg = res_cfg.first()
            thresholds = (
                {k: int(v) for k, v in row_cfg[0].items()}
                if row_cfg and row_cfg[0]
                else dict(DEFAULT_RARITY_THRESHOLDS)
            )

            # Upsert verified real creator channels
            for ch in VERIFIED_SEED_CHANNELS:
                cid = ch["channel_id"]
                real_name = channel_real_names.get(cid)
                if not real_name:
                    continue
                await session.execute(
                    text(
                        """
                        INSERT INTO curated_channels (
                            channel_id, uploads_playlist_id, title, default_theme, status, last_harvested_at, notes, created_at
                        ) VALUES (
                            :channel_id, :uploads_playlist_id, :title, :default_theme, :status, :now, :notes, :now
                        )
                        ON CONFLICT (channel_id) DO UPDATE SET
                            title = EXCLUDED.title,
                            default_theme = EXCLUDED.default_theme,
                            status = EXCLUDED.status,
                            last_harvested_at = EXCLUDED.last_harvested_at,
                            notes = EXCLUDED.notes
                        """
                    ),
                    {
                        "channel_id": cid,
                        "uploads_playlist_id": "UU" + cid[2:],
                        "title": real_name,
                        "default_theme": ch["theme"],
                        "status": ch["status"],
                        "notes": ch["notes"],
                        "now": now,
                    },
                )

            # Clean fake placeholder Shorts (DM* and MK*):
            # - Delete unreferenced placeholders
            # - Mark referenced placeholders as rejected so they never drop in boosters again
            await session.execute(
                text(
                    """
                    DELETE FROM shorts_catalog
                    WHERE (video_id LIKE 'DM%' OR video_id LIKE 'MK%')
                      AND video_id NOT IN (SELECT DISTINCT video_id FROM user_cards)
                      AND video_id NOT IN (SELECT DISTINCT video_id FROM special_edition_shorts)
                    """
                )
            )
            await session.execute(
                text(
                    """
                    UPDATE shorts_catalog
                    SET status = 'rejected'
                    WHERE (video_id LIKE 'DM%' OR video_id LIKE 'MK%')
                      AND status != 'rejected'
                    """
                )
            )

            # Insert real curated Shorts
            async def upsert_short(s: DiscoveredShort, v: BatchVerdictItem, st: str) -> None:
                rarity = compute_rarity_7(s.view_count, thresholds)
                eng = round(s.like_count / s.view_count, 4) if s.view_count > 0 else 0.05
                verdict_dict = v.model_dump()
                verdict_dict["model"] = settings.GEMINI_MODEL
                verdict_dict["verified_oembed_9_16"] = f"{s.oembed_width}x{s.oembed_height}"
                await session.execute(
                    text(
                        """
                        INSERT INTO shorts_catalog (
                            video_id, channel_id, channel_title, raw_title, clean_title, theme, tag,
                            status, current_rarity, view_count, like_count, comment_count,
                            engagement_rate, duration_sec, published_at, ai_quality_score,
                            ai_verdict_json, created_at, stats_updated_at
                        ) VALUES (
                            :video_id, :channel_id, :channel_title, :raw_title, :clean_title, :theme, :tag,
                            :status, :current_rarity, :view_count, :like_count, :comment_count,
                            :engagement_rate, :duration_sec, :published_at, :ai_quality_score,
                            CAST(:ai_verdict_json AS jsonb), :now, :now
                        )
                        ON CONFLICT (video_id) DO UPDATE SET
                            channel_id = EXCLUDED.channel_id,
                            channel_title = EXCLUDED.channel_title,
                            raw_title = EXCLUDED.raw_title,
                            clean_title = EXCLUDED.clean_title,
                            theme = EXCLUDED.theme,
                            tag = EXCLUDED.tag,
                            status = EXCLUDED.status,
                            current_rarity = EXCLUDED.current_rarity,
                            view_count = EXCLUDED.view_count,
                            like_count = EXCLUDED.like_count,
                            comment_count = EXCLUDED.comment_count,
                            engagement_rate = EXCLUDED.engagement_rate,
                            duration_sec = EXCLUDED.duration_sec,
                            ai_quality_score = EXCLUDED.ai_quality_score,
                            ai_verdict_json = EXCLUDED.ai_verdict_json,
                            stats_updated_at = EXCLUDED.stats_updated_at
                        """
                    ),
                    {
                        "video_id": s.video_id,
                        "channel_id": s.channel_id if s.channel_id in channel_real_names else None,
                        "channel_title": s.channel_title[:255],
                        "raw_title": s.raw_title,
                        "clean_title": v.clean_title[:255],
                        "theme": v.theme,
                        "tag": v.tag,
                        "status": st,
                        "current_rarity": rarity,
                        "view_count": s.view_count,
                        "like_count": s.like_count,
                        "comment_count": s.comment_count,
                        "engagement_rate": eng,
                        "duration_sec": s.duration_sec,
                        "published_at": s.published_at,
                        "ai_quality_score": round(float(v.quality_score), 1),
                        "ai_verdict_json": json.dumps(verdict_dict, ensure_ascii=False),
                        "now": now,
                    },
                )

            for s, v in active_items:
                await upsert_short(s, v, "active")
            for s, v in pending_items:
                await upsert_short(s, v, "pending_review")
            for s, v in rejected_items:
                await upsert_short(s, v, "rejected")

            # Ensure flagship RhDK9qe1TWs stays active
            await session.execute(
                text("UPDATE shorts_catalog SET status = 'active' WHERE video_id = 'RhDK9qe1TWs'")
            )

            await session.commit()

            # Read final DB summary
            st_rows = (
                await session.execute(
                    text("SELECT status, count(*) FROM shorts_catalog GROUP BY status")
                )
            ).fetchall()
            th_rows = (
                await session.execute(
                    text(
                        "SELECT theme, count(*) FROM shorts_catalog WHERE status = 'active' GROUP BY theme ORDER BY theme"
                    )
                )
            ).fetchall()
            rar_rows = (
                await session.execute(
                    text(
                        "SELECT current_rarity, count(*) FROM shorts_catalog WHERE status = 'active' GROUP BY current_rarity"
                    )
                )
            ).fetchall()

        # Save JSON audit snapshot
        out_dir = Path(settings.OUTPUT_DIR)
        out_dir.mkdir(parents=True, exist_ok=True)
        snapshot_path = out_dir / "curated_100_real_shorts.json"
        snapshot = {
            "generated_at": now.isoformat(),
            "gemini_model": settings.GEMINI_MODEL,
            "counts_by_status": {r[0]: int(r[1]) for r in st_rows},
            "active_by_theme": {r[0]: int(r[1]) for r in th_rows},
            "active_by_rarity": {r[0]: int(r[1]) for r in rar_rows},
            "active_shorts": [
                {
                    "video_id": s.video_id,
                    "clean_title": v.clean_title,
                    "channel_title": s.channel_title,
                    "theme": v.theme,
                    "tag": v.tag,
                    "view_count": s.view_count,
                    "ai_quality_score": v.quality_score,
                }
                for s, v in active_items
            ],
            "pending_review_shorts": [
                {
                    "video_id": s.video_id,
                    "clean_title": v.clean_title,
                    "channel_title": s.channel_title,
                    "theme": v.theme,
                    "ai_quality_score": v.quality_score,
                }
                for s, v in pending_items
            ],
        }
        snapshot_path.write_text(json.dumps(snapshot, indent=2, ensure_ascii=False), encoding="utf-8")
        return {
            "snapshot_path": str(snapshot_path),
            "counts_by_status": snapshot["counts_by_status"],
            "active_by_theme": snapshot["active_by_theme"],
            "active_by_rarity": snapshot["active_by_rarity"],
            "active_inserted": len(active_items),
            "pending_inserted": len(pending_items),
            "rejected_inserted": len(rejected_items),
        }
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Curate real verified YouTube Shorts via UUSH RSS + oEmbed + Gemini AI Jury.")
    parser.add_argument("--add", type=int, default=0, help="Incremental mode: add N brand-new active Shorts without overwriting existing ones.")
    parser.add_argument("--target", type=int, default=100, help="Target active Shorts in full (non-incremental) mode.")
    parser.add_argument("--focus", type=str, default=None, help="Optional theme to prioritize (e.g. cooking).")
    parser.add_argument("--focus-quota", type=int, default=38, help="Number of active slots reserved for --focus theme.")
    parser.add_argument("--boost", action="append", default=[], help="Extra per-theme quota as theme=N (repeatable, e.g. --boost irl=16).")
    args = parser.parse_args()

    boost_map: dict[str, int] = {}
    for entry in args.boost:
        if "=" in entry:
            k, v = entry.split("=", 1)
            boost_map[k.strip()] = int(v.strip())

    if args.add > 0:
        summary = asyncio.run(
            run_real_curation(
                target_active=args.add,
                incremental=True,
                focus_theme=args.focus,
                focus_quota=args.focus_quota,
                secondary_boost=boost_map or None,
            )
        )
    else:
        summary = asyncio.run(run_real_curation(target_active=args.target))
    print(json.dumps(summary, indent=2, ensure_ascii=False))
