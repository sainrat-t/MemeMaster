"""Shared serializer, economy calculator & dynamic Impact presenter for UserCard / Film / ShortCatalog (EPIC-02 E2-S6)."""

from __future__ import annotations

from typing import Any

from app.core.constants import (
    DEFAULT_GAME_CONFIGS,
    DEFAULT_STICKERS,
    HoloVariant,
    RARITY_RANK,
    STICKER_METADATA_BY_CODE,
    ShortStatus,
    compute_mm_dv_number,
)
from app.models.catalog import ShortCatalog
from app.models.game import UserCard
from app.schemas import (
    BoxTrackPullOut,
    CardTradeHistoryOut,
    CaseImpactOut,
    CaseStickerOut,
    ShortBoxTrackOut,
    ShortMetaOut,
    StickerImpactOut,
    UserCardBoxTrackOut,
    UserCardOut,
)
from app.services.case_service import (
    CaseFinishSpec,
    CaseTierSpec,
    build_pari_current_data_line,
    default_case_finish_specs,
    default_case_tier_specs,
    evaluate_walkout,
    format_case_rule_line,
    format_sticker_rule_line,
)
from app.services.release_status import (
    displayed_status_and_week,
    paris_today,
    parse_iso_date,
)

EXTENDED_RARITY_RANK: dict[str, int] = {
    **RARITY_RANK,
    "super_rare": RARITY_RANK["epic"],
    "ultra_rare": RARITY_RANK["legendary"],
}

_STICKER_NAME_BY_CODE: dict[str, str] = {s["code"]: s["name"] for s in DEFAULT_STICKERS}


def compute_recycle_shards(
    current_rarity: str,
    holo_variant: str,
    is_lost_media: bool,
    economy_cfg: dict | None = None,
    *,
    is_archived_film: bool = False,
    case_tier_recycle_mult: float | None = None,
) -> int:
    eco = economy_cfg or DEFAULT_GAME_CONFIGS["economy"]
    base = float(eco["recycle_shards"].get(current_rarity, 5))
    if is_archived_film:
        # M§14: ARCHIVED films recycle at normal rate (1.0x), never x2.5
        base *= float(eco.get("archived_recycle_multiplier", 1.0))
    elif is_lost_media:
        lost_map = eco.get("lost_media_recycle_shards")
        if lost_map and current_rarity in lost_map:
            base = float(lost_map[current_rarity])
        else:
            base *= float(eco.get("lost_media_multiplier", 2.5))

    if case_tier_recycle_mult is not None:
        holo_mult = float(case_tier_recycle_mult)
    else:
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
        shown_status, shown_week = displayed_status_and_week(
            film.get("film_status"),
            film.get("week_number"),
            parse_iso_date(film.get("new_release_date") or film.get("release_date")),
            paris_today(),
        )
        film_kwargs = {
            "tmdb_id": film.get("tmdb_id"),
            "youtube_trailer_id": yt_key,
            "trailer_youtube_key": yt_key,
            "poster_path": film.get("poster_path") or film.get("poster_url"),
            "tagline": film.get("tagline"),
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
            "first_day_seances": film.get("first_day_seances"),
            "week_number": shown_week,
            "last_week_entrees": film.get("last_week_entrees"),
            "last_week_screenings": film.get("last_week_screenings"),
            "last_week_salles": film.get("last_week_salles"),
            "last_week_rank": film.get("last_week_rank"),
            "film_status": shown_status,
            "release_date": film.get("release_date"),
            "new_release_date": film.get("new_release_date"),
            "last_showing_date": film.get("last_showing_date"),
            "career_best_rank": film.get("career_best_rank"),
            "career_total_entrees": film.get("career_total_entrees"),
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


def _resolve_case_finish_and_tier(
    card: UserCard,
    case_tiers: dict[int, CaseTierSpec] | None,
    case_finishes: dict[str, CaseFinishSpec] | None,
) -> tuple[CaseFinishSpec, CaseTierSpec]:
    tiers = case_tiers or default_case_tier_specs()
    finishes = case_finishes or {f.code: f for f in default_case_finish_specs()}

    finish_code = getattr(card, "case_finish_code", None) or card.holo_variant or HoloVariant.NONE.value
    finish_spec = finishes.get(finish_code)
    if finish_spec is None:
        # Check relationship if loaded
        cf_rel = getattr(card, "case_finish", None)
        if cf_rel is not None:
            finish_spec = CaseFinishSpec(
                code=cf_rel.code,
                tier=int(cf_rel.tier),
                display_name=cf_rel.display_name,
                visual_code=cf_rel.visual_code,
                drop_rate=float(cf_rel.drop_rate),
                is_active=bool(cf_rel.is_active),
                is_default_for_tier=bool(cf_rel.is_default_for_tier),
            )
        else:
            finish_spec = finishes.get(HoloVariant.NONE.value) or default_case_finish_specs()[0]

    tier_spec = tiers.get(finish_spec.tier) or tiers.get(0) or default_case_tier_specs()[0]
    return finish_spec, tier_spec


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
    weekly_metric: str = "entrees",
    case_tiers: dict[int, CaseTierSpec] | None = None,
    case_finishes: dict[str, CaseFinishSpec] | None = None,
    sticker_effect_params: dict[str, dict[str, Any]] | None = None,
    walkout_cfg: dict[str, Any] | None = None,
) -> UserCardOut:
    s = short or card.short
    current_rarity = s.current_rarity
    is_early_pull = EXTENDED_RARITY_RANK.get(current_rarity, 0) > EXTENDED_RARITY_RANK.get(
        card.rarity_at_pull, 0
    )
    short_out = serialize_short(
        s, proposed_by_username=proposed_by_username, copies_left=copies_left
    )
    is_lost_media = s.status == ShortStatus.LOST_MEDIA.value
    is_archived_film = str(short_out.film_status or "").upper() == "ARCHIVED"

    finish_spec, tier_spec = _resolve_case_finish_and_tier(card, case_tiers, case_finishes)
    recycle_val = compute_recycle_shards(
        current_rarity=current_rarity,
        holo_variant=card.holo_variant or HoloVariant.NONE.value,
        is_lost_media=is_lost_media,
        is_archived_film=is_archived_film,
        economy_cfg=economy_cfg,
        case_tier_recycle_mult=tier_spec.recycle_multiplier,
    )
    edition_name = card.edition.name if getattr(card, "edition", None) else None
    edition_max_supply = card.edition.max_supply if getattr(card, "edition", None) else None
    owner_rank = getattr(card, "owner_rank", None)

    case_impact = CaseImpactOut(
        finish_code=finish_spec.code,
        tier=tier_spec.tier,
        display_name=finish_spec.display_name,
        visual_code=finish_spec.visual_code,
        multi_add=tier_spec.multi_add,
        multi_times=tier_spec.multi_times,
        recycle_multiplier=tier_spec.recycle_multiplier,
        rule_text=format_case_rule_line(tier_spec),
    )

    sticker_params_map = getattr(card, "sticker_params_json", None) or {}
    raw_stickers = getattr(card, "stickers_json", None) or []
    stickers: list[CaseStickerOut] = []
    sticker_impacts: list[StickerImpactOut] = []
    bonus_sticker_codes: list[str] = []

    for st in raw_stickers:
        if not isinstance(st, dict) or "id" not in st or "zone" not in st:
            continue
        sid = str(st["id"])
        meta = STICKER_METADATA_BY_CODE.get(sid, {})
        is_dec = meta.get("collection") == "conditional" or sid == "god_pull"
        if not is_dec:
            bonus_sticker_codes.append(sid)

        p_info = sticker_params_map.get(sid) if isinstance(sticker_params_map, dict) else None
        actor_name = (
            st.get("actor_name")
            or (p_info.get("actor_name") if isinstance(p_info, dict) else None)
            or (st.get("name") if sid == "marquee_cameo" else None)
        )
        director_name = (
            st.get("director_name")
            or (p_info.get("director_name") if isinstance(p_info, dict) else None)
            or (st.get("name") if sid == "cyanotype_auteur" else None)
        )
        eff_params = (sticker_effect_params or {}).get(sid)
        rule_text = format_sticker_rule_line(
            sid,
            effect_params=eff_params,
            weekly_metric=weekly_metric,
            actor_name=actor_name,
            director_name=director_name,
        )
        current_data_line = build_pari_current_data_line(
            sid,
            week_number=short_out.week_number,
            last_week_entrees=short_out.last_week_entrees,
            last_week_seances=short_out.last_week_screenings,
            last_week_salles=short_out.last_week_salles,
            last_week_rank=short_out.last_week_rank,
            rarity_at_pull=card.rarity_at_pull,
            weekly_metric=weekly_metric,
        )

        stickers.append(
            CaseStickerOut(
                id=sid,
                zone=st["zone"],
                x=int(st.get("x", 0)),
                y=int(st.get("y", 0)),
                rot=float(st.get("rot", 0.0)),
                scale=float(st.get("scale", 1.0)),
                name=st.get("name") or actor_name or director_name,
                param_value=st.get("param_value") or actor_name or director_name,
                actor_name=actor_name,
                director_name=director_name,
                family=meta.get("family"),
                rarity=meta.get("rarity"),
                rule_text=rule_text,
                current_data_line=current_data_line,
                is_decorative=is_dec,
            )
        )
        sticker_impacts.append(
            StickerImpactOut(
                code=sid,
                name=_STICKER_NAME_BY_CODE.get(sid, sid),
                family=meta.get("family"),
                rarity=meta.get("rarity"),
                rule_text=rule_text,
                current_data_line=current_data_line,
                actor_name=actor_name,
                director_name=director_name,
                is_decorative=is_dec,
            )
        )

    walkout_triggered, walkout_reason = evaluate_walkout(
        current_rarity=current_rarity,
        case_tier=tier_spec.tier,
        bonus_sticker_codes=bonus_sticker_codes,
        walkout_cfg=walkout_cfg,
    )

    locked_top5 = getattr(card, "locked_in_top5_week", None)
    is_locked = bool(card.locked_by_trade_id is not None or locked_top5 is not None)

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
        film_id=getattr(card, "film_id", None),
        case_finish_code=finish_spec.code,
        case_tier=tier_spec.tier,
        case_impact=case_impact,
        sticker_impacts=sticker_impacts,
        decorative_stickers=list(getattr(card, "decorative_stickers_json", None) or []),
        pulled_before_release=bool(getattr(card, "pulled_before_release", False)),
        acquisition_source=getattr(card, "acquisition_source", None),
        locked_in_top5_week=locked_top5,
        is_locked_for_trade_or_recycle=is_locked,
        weekly_metric=weekly_metric,
        walkout_triggered=walkout_triggered,
        walkout_reason=walkout_reason,
        short=short_out,
        trade_history=trade_history or [],
        box_track=box_track,
        box_tracks=box_tracks or [],
    )
