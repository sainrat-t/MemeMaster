"""Shared serializer & economy calculator for UserCard / ShortCatalog (Manifeste aligned)."""

from __future__ import annotations

from app.core.constants import (
    DEFAULT_GAME_CONFIGS,
    HoloVariant,
    RARITY_RANK,
    ShortStatus,
    compute_mm_dv_number,
)
from app.models.catalog import ShortCatalog
from app.models.game import UserCard
from app.schemas import (
    BoxTrackPullOut,
    CardTradeHistoryOut,
    CaseStickerOut,
    ShortBoxTrackOut,
    ShortMetaOut,
    UserCardBoxTrackOut,
    UserCardOut,
)

EXTENDED_RARITY_RANK: dict[str, int] = {
    **RARITY_RANK,
    "super_rare": RARITY_RANK["epic"],
    "ultra_rare": RARITY_RANK["legendary"],
}


def compute_recycle_shards(
    current_rarity: str,
    holo_variant: str,
    is_lost_media: bool,
    economy_cfg: dict | None = None,
) -> int:
    eco = economy_cfg or DEFAULT_GAME_CONFIGS["economy"]
    base = float(eco["recycle_shards"].get(current_rarity, 5))
    if is_lost_media:
        lost_map = eco.get("lost_media_recycle_shards")
        if lost_map and current_rarity in lost_map:
            base = float(lost_map[current_rarity])
        else:
            base *= float(eco.get("lost_media_multiplier", 2.5))

    holo_mult = float(eco.get("holo_multipliers", {}).get(holo_variant, 1.0))
    return int(round(base * holo_mult))


def build_embed_url(video_id: str) -> str:
    return (
        f"https://www.youtube.com/embed/{video_id}"
        f"?autoplay=1&playsinline=1&controls=0&rel=0&cc_load_policy=0&iv_load_policy=3"
    )


def build_thumbnail_url(video_id: str) -> str:
    return f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"


def format_mm_dv_number(short: ShortCatalog) -> str:
    cat_num = getattr(short, "catalog_number", None)
    if cat_num is None:
        cat_num = compute_mm_dv_number(short.video_id)
    return str(int(cat_num)).zfill(4)


def serialize_short(
    short: ShortCatalog,
    proposed_by_username: str | None = None,
    *,
    copies_left: int = 0,
    box_tracks: list[ShortBoxTrackOut] | None = None,
) -> ShortMetaOut:
    is_lost = short.status == ShortStatus.LOST_MEDIA.value
    is_suspended = short.status == ShortStatus.SUSPENDED.value
    mm_dv = format_mm_dv_number(short)

    verdict = getattr(short, "ai_verdict_json", None)
    film = verdict.get("film") if isinstance(verdict, dict) and isinstance(verdict.get("film"), dict) else None
    film_kwargs: dict = {}
    if film:
        yt_key = film.get("trailer_youtube_key") or film.get("youtube_trailer_id")
        raw_dir = film.get("director") or ""
        dirs_list = film.get("directors") or (
            [d.strip() for d in str(raw_dir).split("·") if d.strip()] if raw_dir else []
        )
        film_kwargs = {
            "tmdb_id": film.get("tmdb_id"),
            "youtube_trailer_id": yt_key,
            "trailer_youtube_key": yt_key,
            "poster_path": film.get("poster_path") or film.get("poster_url"),
            "origin_country": film.get("origin_country"),
            "original_language": film.get("original_language"),
            "certification_fr": film.get("certification_fr"),
            "genres": film.get("genres"),
            "cast": film.get("cast"),
            "director": raw_dir or None,
            "directors": dirs_list or None,
            "runtime_minutes": film.get("runtime_minutes"),
            "release_year": film.get("release_year"),
            "release_copies": film.get("release_copies"),
            "week_number": film.get("week_number"),
            "last_week_screenings": film.get("last_week_screenings"),
            "last_week_rank": film.get("last_week_rank"),
            "film_status": film.get("film_status"),
            "release_date": film.get("release_date"),
            "new_release_date": film.get("new_release_date"),
            "last_showing_date": film.get("last_showing_date"),
            "career_best_rank": film.get("career_best_rank"),
            "career_total_screenings": film.get("career_total_screenings"),
            "career_weeks": film.get("career_weeks"),
        }

    if is_lost:
        erased_at = getattr(short, "erased_at", None) or getattr(short, "stats_updated_at", None)
        return ShortMetaOut(
            video_id=short.video_id,
            mm_dv_number=mm_dv,
            channel_id=None,
            channel_title=short.channel_title if film else "",
            clean_title=short.clean_title if film else "",
            theme=short.theme,
            tag=getattr(short, "tag", None),
            status=short.status,
            current_rarity=short.current_rarity,
            view_count=0,
            like_count=0,
            comment_count=0,
            engagement_rate=0.0,
            duration_sec=short.duration_sec if film else 0,
            published_at=short.published_at if film else None,
            erased_at=erased_at,
            suspended_at=None,
            suspension_reason=None,
            needs_curation_review=False,
            copies_left=int(copies_left),
            trade_only=True,
            embed_url="",
            thumbnail_url=(film_kwargs.get("poster_path") or "") if film else "",
            proposed_by_username=proposed_by_username,
            box_tracks=box_tracks or [],
            **film_kwargs,
        )

    yt_id = film.get("youtube_trailer_id") if film else short.video_id
    embed_url = "" if (is_suspended or not yt_id) else build_embed_url(yt_id)
    thumb_url = (
        build_thumbnail_url(yt_id)
        if yt_id
        else (film_kwargs.get("poster_path") or "")
    )

    return ShortMetaOut(
        video_id=short.video_id,
        mm_dv_number=mm_dv,
        channel_id=short.channel_id,
        channel_title=short.channel_title,
        clean_title=short.clean_title,
        theme=short.theme,
        tag=getattr(short, "tag", None),
        status=short.status,
        current_rarity=short.current_rarity,
        view_count=short.view_count,
        like_count=short.like_count,
        comment_count=short.comment_count,
        engagement_rate=short.engagement_rate,
        duration_sec=short.duration_sec,
        published_at=short.published_at,
        erased_at=None,
        suspended_at=getattr(short, "suspended_at", None),
        suspension_reason=getattr(short, "suspension_reason", None),
        needs_curation_review=bool(getattr(short, "needs_curation_review", False)),
        copies_left=int(copies_left),
        trade_only=False,
        embed_url=embed_url,
        thumbnail_url=thumb_url,
        proposed_by_username=proposed_by_username,
        box_tracks=box_tracks or [],
        **film_kwargs,
    )


def serialize_user_card(
    card: UserCard,
    short: ShortCatalog | None = None,
    economy_cfg: dict | None = None,
    proposed_by_username: str | None = None,
    trade_history: list[CardTradeHistoryOut] | None = None,
    *,
    copies_left: int = 0,
    box_track: BoxTrackPullOut | None = None,
    box_tracks: list[UserCardBoxTrackOut] | None = None,
) -> UserCardOut:
    s = short or card.short
    current_rarity = s.current_rarity
    is_early_pull = EXTENDED_RARITY_RANK.get(current_rarity, 0) > EXTENDED_RARITY_RANK.get(
        card.rarity_at_pull, 0
    )
    is_lost_media = s.status == ShortStatus.LOST_MEDIA.value
    recycle_val = compute_recycle_shards(
        current_rarity=current_rarity,
        holo_variant=card.holo_variant or HoloVariant.NONE.value,
        is_lost_media=is_lost_media,
        economy_cfg=economy_cfg,
    )
    edition_name = card.edition.name if getattr(card, "edition", None) else None
    edition_max_supply = card.edition.max_supply if getattr(card, "edition", None) else None
    owner_rank = getattr(card, "owner_rank", None)

    raw_stickers = getattr(card, "stickers_json", None) or []
    stickers = [
        CaseStickerOut(**st)
        for st in raw_stickers
        if isinstance(st, dict) and "id" in st and "zone" in st
    ]

    short_out = serialize_short(
        s, proposed_by_username=proposed_by_username, copies_left=copies_left
    )

    return UserCardOut(
        id=card.id,
        video_id=card.video_id,
        rarity_at_pull=card.rarity_at_pull,
        current_rarity=current_rarity,
        is_early_pull=is_early_pull,
        is_lost_media=is_lost_media,
        holo_variant=card.holo_variant,
        stickers=stickers,
        edition_id=card.edition_id,
        edition_name=edition_name,
        serial_number=card.serial_number,
        edition_max_supply=edition_max_supply,
        locked_by_trade_id=card.locked_by_trade_id,
        is_recycled=card.is_recycled,
        pulled_at=card.pulled_at,
        watched_at=getattr(card, "watched_at", None),
        owner_rank=owner_rank,
        is_first_pull=bool(owner_rank is not None and owner_rank <= 10),
        traded_from_username=getattr(card, "traded_from_username", None),
        copies_left=int(copies_left),
        erased_at=short_out.erased_at,
        recycle_value_shards=recycle_val,
        short=short_out,
        trade_history=trade_history or [],
        box_track=box_track,
        box_tracks=box_tracks or [],
    )
