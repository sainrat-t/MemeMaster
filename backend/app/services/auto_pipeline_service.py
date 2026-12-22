"""Phase 2 Automated Cinema Pool Ingestion, Showtimes, Maintenance & Auto Tape Report (EPIC-01 E1-A3/A4, EPIC-05 E5-S7).

All rules and calibrated thresholds follow the validated `design/pivot-boxoffice/RAPPORT_DONNEES_P0.md`
(Thibaut GO 08/12/2026) and remain 100% configurable via `game_configs` without code deploys.
"""

from __future__ import annotations

import asyncio
import re
import unicodedata
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any, Awaitable, Callable
from zoneinfo import ZoneInfo

import httpx
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.constants import DEFAULT_GAME_CONFIGS, FilmStatus, Rarity
from app.core.game_config import get_all_game_configs
from app.models.config import GameConfig
from app.models.film import AdminAuditLog, Film, FilmCareerStat, FilmDailyShowtime, FilmWeeklyStat
from app.models.lineup import WeeklyTapeReportRun
from app.services.cinema_tape_report_service import (
    preview_staged_tape_report,
    publish_cinema_tape_report,
)
from app.services.film_pool_service import (
    import_film_from_tmdb,
    serialize_film_for_admin,
    sync_film_to_short_catalog,
)
from app.services.lineup_service import (
    lock_week_lineups,
    prev_cinema_week_key,
    resolve_lock_schedule_params,
    wednesday_from_week_key,
)
from app.services.playtest_metrics_service import bump_config_version
from app.services.tmdb_service import (
    _pick_fr_release_and_cert,
    discover_tmdb_fr_releases,
    evaluate_non_film_filter,
    extract_fr_trailer_candidates,
    extract_tmdb_traits,
    fetch_tmdb_movie,
)

PARIS_TZ = ZoneInfo("Europe/Paris")

YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3"
API_CINEMA_BASE = "https://api.api-cinema.com"

ISO8601_DURATION_RE = re.compile(
    r"^PT(?:(?P<hours>\d+)H)?(?:(?P<minutes>\d+)M)?(?:(?P<seconds>\d+)S)?$"
)
YT_SPOT_EXCLUDE_RE = re.compile(
    r"(\bspot\b|tv\s*spot|\[suisse\]|\[qu[eé]bec\]|\[canada\]|\bextrait\b|\bclip\b|making\s*of|featurette)",
    re.I,
)


def parse_iso8601_duration(duration: str | None) -> int:
    match = ISO8601_DURATION_RE.match(duration or "")
    if not match:
        return 0
    hours = int(match.group("hours") or 0)
    minutes = int(match.group("minutes") or 0)
    seconds = int(match.group("seconds") or 0)
    return hours * 3600 + minutes * 60 + seconds


def cinema_week_key_for_wednesday(wed: date) -> str:
    iso_year, iso_week, _ = wed.isocalendar()
    return f"{iso_year}-W{iso_week:02d}"


def resolve_target_wave_wednesday(
    ref_now: datetime | None = None,
    *,
    timing: str = "tuesday_1701",
) -> tuple[str, date]:
    """Compute target novelty wave `(week_key, wednesday_date)` in `Europe/Paris` (M§10.2 / D4).

    - `tuesday_1701` (J-8): once Tuesday >= 17:01 Paris, tomorrow's Wednesday is already locked,
      so the incoming novelty wave is the *following* Wednesday (today + 8 days).
      On Wed..Mon or Tue < 17:01, the upcoming wave is next Wednesday.
    - `wednesday_1500` (J-7): on Wednesday >= 15:00 through next Tuesday, target is next Wednesday;
      on Wednesday < 15:00 (before Tape Report), target is still today's Wednesday.
    """
    now_paris = (ref_now or datetime.now(timezone.utc)).astimezone(PARIS_TZ)
    today = now_paris.date()
    weekday = today.weekday()  # Mon=0, Tue=1, Wed=2, ..., Sun=6

    days_since_wed = (weekday - 2) % 7
    curr_wed = today - timedelta(days=days_since_wed)

    norm_timing = str(timing or "tuesday_1701").strip().lower()
    if norm_timing == "wednesday_1500":
        if weekday == 2 and (now_paris.hour, now_paris.minute) < (15, 0):
            target_wed = curr_wed
        else:
            target_wed = curr_wed + timedelta(days=7)
    else:
        # Default: tuesday_1701 (J-8 injection right after Tuesday 17h00 lock)
        if weekday == 1 and (now_paris.hour, now_paris.minute) >= (17, 1):
            # curr_wed is 6 days ago; tomorrow is curr_wed + 7 (locked); next wave is curr_wed + 14 (today + 8)
            target_wed = curr_wed + timedelta(days=14)
        else:
            target_wed = curr_wed + timedelta(days=7)

    return cinema_week_key_for_wednesday(target_wed), target_wed


async def fetch_youtube_videos_stats(
    video_ids: list[str],
    *,
    api_key: str | None = None,
    http_client: httpx.AsyncClient | None = None,
) -> dict[str, dict[str, Any]]:
    """Fetch YouTube video statistics in batches of 50 (1 quota unit/50 IDs, zero search.list)."""
    unique_ids = list(dict.fromkeys(str(v).strip() for v in video_ids if str(v).strip()))
    if not unique_ids:
        return {}
    key = (api_key if api_key is not None else get_settings().YOUTUBE_API_KEY or "").strip()
    if not key:
        return {}

    results: dict[str, dict[str, Any]] = {}
    own_client = http_client is None
    client = http_client or httpx.AsyncClient(timeout=20.0)
    try:
        for idx in range(0, len(unique_ids), 50):
            chunk = unique_ids[idx : idx + 50]
            resp = await client.get(
                f"{YOUTUBE_API_BASE}/videos",
                params={
                    "part": "snippet,contentDetails,statistics,status",
                    "id": ",".join(chunk),
                    "key": key,
                },
            )
            resp.raise_for_status()
            payload = resp.json()
            for item in payload.get("items") or []:
                vid = str(item.get("id") or "").strip()
                if not vid:
                    continue
                snippet = item.get("snippet") or {}
                content = item.get("contentDetails") or {}
                stats = item.get("statistics") or {}
                status_blk = item.get("status") or {}
                results[vid] = {
                    "video_id": vid,
                    "title": str(snippet.get("title") or ""),
                    "channel_id": str(snippet.get("channelId") or ""),
                    "channel_title": str(snippet.get("channelTitle") or ""),
                    "duration_sec": parse_iso8601_duration(content.get("duration")),
                    "view_count": int(stats.get("viewCount") or 0),
                    "like_count": int(stats.get("likeCount") or 0),
                    "privacy_status": str(status_blk.get("privacyStatus") or "private").lower(),
                    "embeddable": bool(status_blk.get("embeddable", True)),
                }
    finally:
        if own_client:
            await client.aclose()
    return results


def compute_film_yt_fr_views(
    candidates: list[dict[str, Any]],
    yt_stats: dict[str, dict[str, Any]],
    *,
    min_duration_sec: int = 25,
    top_n: int = 4,
) -> dict[str, Any]:
    """Aggregate French trailer/teaser YouTube views per D3 calibrated rules.

    - Keeps `privacy_status in {"public", "unlisted"}` and `duration_sec >= min_duration_sec` (25s).
    - Excludes TV spots / non-FR regions / extraits when other videos exist.
    - Prefers `official == True` when official videos exist.
    - Sums the top `top_n` (4) highest-viewed videos (VF/VOST/teaser without spot inflation).
    """
    enriched: list[dict[str, Any]] = []
    for cand in candidates:
        key = str(cand.get("key") or "").strip()
        meta = yt_stats.get(key)
        if not meta:
            continue
        if str(meta.get("privacy_status") or "").lower() not in {"public", "unlisted"}:
            continue
        enriched.append(
            {
                "key": key,
                "official": bool(cand.get("official")),
                "type": str(cand.get("type") or ""),
                "name": str(cand.get("name") or ""),
                "yt_title": str(meta.get("title") or ""),
                "channel_title": str(meta.get("channel_title") or ""),
                "duration_sec": int(meta.get("duration_sec") or 0),
                "view_count": int(meta.get("view_count") or 0),
            }
        )

    long_vids = [v for v in enriched if v["duration_sec"] >= min_duration_sec]
    non_spot = [
        v for v in long_vids if not YT_SPOT_EXCLUDE_RE.search(f"{v['name']} {v['yt_title']}")
    ]
    pool = non_spot or long_vids
    official_pool = [v for v in pool if v["official"]]
    final_pool = official_pool or pool
    final_pool.sort(key=lambda v: (v["view_count"], v["duration_sec"]), reverse=True)

    selected = final_pool[: max(1, int(top_n))]
    return {
        "yt_fr_views": sum(v["view_count"] for v in selected),
        "raw_total_views": sum(v["view_count"] for v in enriched),
        "raw_candidates_count": len(candidates),
        "videos_used": [
            {
                "key": v["key"],
                "title": v["yt_title"] or v["name"],
                "channel": v["channel_title"],
                "views": v["view_count"],
                "duration_sec": v["duration_sec"],
                "official": v["official"],
            }
            for v in selected
        ],
    }


def _resolve_quota_rarity(rank: int, wave_quotas: dict[str, Any]) -> str:
    """Resolve base rarity from `wave_quotas` config (e.g. `{'1': 'legendary', '2': 'epic', '3-4': 'rare', '5-8': 'uncommon', 'default': 'common'}`)."""
    default_rar = str(wave_quotas.get("default") or Rarity.COMMON.value).lower()
    for key, rar in wave_quotas.items():
        if key == "default":
            continue
        k = str(key).strip()
        if "-" in k:
            parts = k.split("-", 1)
            try:
                lo, hi = int(parts[0]), int(parts[1])
                if lo <= rank <= hi:
                    return str(rar).lower()
            except ValueError:
                continue
        else:
            try:
                if int(k) == rank:
                    return str(rar).lower()
            except ValueError:
                continue
    return default_rar


def compute_wave_hype_and_rarities(
    candidates: list[dict[str, Any]],
    *,
    pool_rules: dict[str, Any] | None = None,
    computed_at: datetime | None = None,
) -> list[dict[str, Any]]:
    """Rank a release wave by composite hype signal and assign rarities (M§3.2 + D3).

    Each input dict must have: `tmdb_id`, `tmdb_popularity`, `yt_fr_views`, `yt_details`, `needs_review`.
    Returns entries sorted by `wave_rank` (1..N) enriched with `wave_rank`, `final_rarity`, `hype_signal_json`.
    """
    rules = pool_rules or DEFAULT_GAME_CONFIGS["pool_rules"]
    hype_cfg = rules.get("hype_signal") or DEFAULT_GAME_CONFIGS["pool_rules"]["hype_signal"]
    wave_quotas = rules.get("wave_quotas") or DEFAULT_GAME_CONFIGS["pool_rules"]["wave_quotas"]

    formula_version = str(hype_cfg.get("formula_version") or "v1_yt_fr_top4_plus_tmdb_pop")
    k_tmdb = float(hype_cfg.get("tmdb_popularity_weight", 15_000))
    legendary_floor = float(hype_cfg.get("legendary_floor", 500_000))
    mythic_threshold = float(hype_cfg.get("mythic_threshold", 6_000_000))
    iconic_threshold = float(hype_cfg.get("iconic_threshold", 10_000_000))
    top_n_abs = int(hype_cfg.get("top_n_eligible_absolute", 2))
    ts_iso = (computed_at or datetime.now(timezone.utc)).isoformat()

    scored: list[dict[str, Any]] = []
    for entry in candidates:
        yt_views = int(entry.get("yt_fr_views") or 0)
        pop = float(entry.get("tmdb_popularity") or 0.0)
        hype_score = int(round(yt_views + pop * k_tmdb))
        scored.append(
            {
                **entry,
                "yt_fr_views": yt_views,
                "tmdb_popularity": pop,
                "hype_score": hype_score,
            }
        )

    scored.sort(
        key=lambda x: (
            x["hype_score"],
            x["yt_fr_views"],
            x["tmdb_popularity"],
            -int(x["tmdb_id"]),
        ),
        reverse=True,
    )

    ranked: list[dict[str, Any]] = []
    for idx, item in enumerate(scored, start=1):
        base_rar = _resolve_quota_rarity(idx, wave_quotas)
        final_rar = base_rar
        hype_score = item["hype_score"]

        # Floor for Legendary in a quiet week (M§3.2): #1 stays Epic if below floor
        if idx == 1 and final_rar == Rarity.LEGENDARY.value and hype_score < legendary_floor:
            final_rar = Rarity.EPIC.value

        # Absolute thresholds for Mythic & Iconic (Top N eligible per D3, default Top 2)
        if idx <= top_n_abs:
            if hype_score >= iconic_threshold:
                final_rar = Rarity.ICONIC.value
            elif hype_score >= mythic_threshold:
                final_rar = Rarity.MYTHIC.value

        yt_details = item.get("yt_details") or {}
        hype_signal = {
            "formula_version": formula_version,
            "yt_fr_views": item["yt_fr_views"],
            "yt_fr_video_ids_used": [v["key"] for v in yt_details.get("videos_used") or []],
            "yt_fr_videos_detail": yt_details.get("videos_used") or [],
            "tmdb_popularity": round(item["tmdb_popularity"], 3),
            "tmdb_popularity_weight": int(k_tmdb),
            "hype_score": hype_score,
            "wave_rank": idx,
            "raw_quota_rarity": base_rar,
            "final_rarity": final_rar,
            "needs_review": bool(item.get("needs_review", False)),
            "computed_at": ts_iso,
        }
        ranked.append(
            {
                **item,
                "wave_rank": idx,
                "raw_quota_rarity": base_rar,
                "final_rarity": final_rar,
                "hype_signal_json": hype_signal,
            }
        )

    return ranked


async def ingest_french_release_wave(
    session: AsyncSession,
    *,
    target_wednesday: date | None = None,
    actor: str = "auto_pipeline",
    now: datetime | None = None,
    tmdb_discover_fn: Callable[..., Awaitable[list[dict[str, Any]]]] | None = None,
    tmdb_movie_fn: Callable[[int], Awaitable[dict[str, Any]]] | None = None,
    yt_stats_fn: Callable[[list[str]], Awaitable[dict[str, dict[str, Any]]]] | None = None,
) -> dict[str, Any]:
    """E1-A3 — Automated weekly ingestion of French theatrical releases into canonical `films`.

    Steps:
      1. Resolve target Wednesday (explicit or via `pool_rules.novelty_injection_timing`).
      2. Discover FR theatrical releases on TMDB and fetch full details (`credits,release_dates,images,videos,keywords`).
      3. Apply non-film filter R1..R7 (`pool_rules.non_film_filter`).
      4. Enrich kept films with YouTube FR views (`videos.list`).
      5. Compute wave hype score, wave rank, quotas + Legendary floor + Mythic/Iconic absolute thresholds.
      6. Persist into `films` (`source='auto'`, `status='UPCOMING'`, `week_number=0`, frozen M§2.3 traits)
         and sync `shorts_catalog`, writing full `AdminAuditLog` trail.
    """
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)

    configs = await get_all_game_configs(session)
    pool_rules = configs.get("pool_rules") or DEFAULT_GAME_CONFIGS["pool_rules"]
    filter_cfg = dict(DEFAULT_GAME_CONFIGS["pool_rules"]["non_film_filter"])
    filter_cfg.update(pool_rules.get("non_film_filter") or {})
    if "min_runtime_minutes" in pool_rules and "min_runtime_minutes" not in (pool_rules.get("non_film_filter") or {}):
        filter_cfg["min_runtime_minutes"] = int(pool_rules["min_runtime_minutes"])

    hype_cfg = dict(DEFAULT_GAME_CONFIGS["pool_rules"]["hype_signal"])
    hype_cfg.update(pool_rules.get("hype_signal") or {})

    timing = str(pool_rules.get("novelty_injection_timing") or "tuesday_1701")
    if target_wednesday is not None:
        wave_key = cinema_week_key_for_wednesday(target_wednesday)
        wed = target_wednesday
    else:
        wave_key, wed = resolve_target_wave_wednesday(ref_now, timing=timing)

    discover_fn = tmdb_discover_fn or discover_tmdb_fr_releases
    movie_fn = tmdb_movie_fn or fetch_tmdb_movie
    yt_fn = yt_stats_fn or fetch_youtube_videos_stats

    window_before = int(filter_cfg.get("release_window_days_before", 0))
    include_t2 = not bool(filter_cfg.get("require_theatrical_type_3", True))
    discovered = await discover_fn(
        wed,
        window_days_before=window_before,
        include_limited_type_2=include_t2,
    )

    # Fetch full TMDB payloads in bounded concurrency
    sem = asyncio.Semaphore(6)
    details_by_id: dict[int, dict[str, Any]] = {}
    fetch_errors: list[dict[str, Any]] = []

    async def _fetch_detail(tid: int) -> None:
        async with sem:
            try:
                details_by_id[tid] = await movie_fn(tid)
            except Exception as exc:
                fetch_errors.append({"tmdb_id": tid, "error": str(exc)})

    tmdb_ids = [int(d["id"]) for d in discovered if int(d.get("id") or 0) > 0]
    await asyncio.gather(*(_fetch_detail(tid) for tid in tmdb_ids))

    kept_payloads: list[tuple[int, dict[str, Any], bool]] = []
    excluded_non_films: list[dict[str, Any]] = []
    for tid in tmdb_ids:
        payload = details_by_id.get(tid)
        if not payload:
            continue
        is_valid, reasons, needs_review = evaluate_non_film_filter(
            payload, wed, filter_cfg=filter_cfg
        )
        if not is_valid:
            excluded_non_films.append(
                {
                    "tmdb_id": tid,
                    "title": str(payload.get("title") or f"Film #{tid}"),
                    "reasons": reasons,
                }
            )
            continue
        kept_payloads.append((tid, payload, needs_review))

    # Collect all FR trailer IDs across the wave -> 1-2 batched YouTube `videos.list` calls
    trailer_cands_by_tid: dict[int, list[dict[str, Any]]] = {}
    all_yt_ids: list[str] = []
    for tid, payload, _ in kept_payloads:
        cands = extract_fr_trailer_candidates(payload)
        trailer_cands_by_tid[tid] = cands
        for c in cands:
            all_yt_ids.append(c["key"])

    yt_stats: dict[str, dict[str, Any]] = {}
    if all_yt_ids:
        try:
            yt_stats = await yt_fn(all_yt_ids)
        except Exception:
            yt_stats = {}

    # Build hype candidates & compute wave rank + rarities
    min_yt_dur = int(hype_cfg.get("yt_min_duration_sec", 25))
    yt_top_n = int(hype_cfg.get("yt_top_n_videos", 4))
    hype_inputs: list[dict[str, Any]] = []
    payload_map: dict[int, dict[str, Any]] = {}
    for tid, payload, needs_review in kept_payloads:
        payload_map[tid] = payload
        traits = extract_tmdb_traits(payload)
        yt_details = compute_film_yt_fr_views(
            trailer_cands_by_tid.get(tid, []),
            yt_stats,
            min_duration_sec=min_yt_dur,
            top_n=yt_top_n,
        )
        hype_inputs.append(
            {
                "tmdb_id": tid,
                "title": traits.title,
                "tmdb_popularity": traits.tmdb_popularity or 0.0,
                "yt_fr_views": yt_details["yt_fr_views"],
                "yt_details": yt_details,
                "needs_review": needs_review,
            }
        )

    ranked_wave = compute_wave_hype_and_rarities(
        hype_inputs,
        pool_rules={**pool_rules, "hype_signal": hype_cfg},
        computed_at=ref_now,
    )

    today_paris = ref_now.astimezone(PARIS_TZ).date()
    imported_count = 0
    skipped_existing_count = 0
    needs_review_films: list[dict[str, Any]] = []
    persisted_films: list[dict[str, Any]] = []

    for item in ranked_wave:
        tid = int(item["tmdb_id"])
        existing = (
            await session.execute(select(Film).where(Film.tmdb_id == tid))
        ).scalar_one_or_none()
        if existing is not None:
            # Idempotent: preserve frozen traits & never downgrade rarity on re-run
            if existing.wave_key is None:
                existing.wave_key = wave_key
            if existing.wave_rank is None:
                existing.wave_rank = int(item["wave_rank"])
            if existing.hype_signal_json is None or "hype_score" not in (existing.hype_signal_json or {}):
                existing.hype_signal_json = item["hype_signal_json"]
            skipped_existing_count += 1
            persisted_films.append(await serialize_film_for_admin(session, existing, week_key=wave_key))
            continue

        initial_status = (
            FilmStatus.UPCOMING.value if wed > today_paris else FilmStatus.IN_THEATERS.value
        )
        initial_week = 0 if initial_status == FilmStatus.UPCOMING.value else 1

        film, created = await import_film_from_tmdb(
            session,
            tmdb_id=tid,
            actor=actor,
            rarity=item["final_rarity"],
            film_status=initial_status,
            week_number=initial_week,
            wave_key=wave_key,
            wave_rank=int(item["wave_rank"]),
            hype_signal_json=item["hype_signal_json"],
            source="auto",
            tmdb_payload=payload_map[tid],
        )
        # Ensure release_date matches target wave Wednesday when TMDB payload lacks an earlier date
        if film.release_date is None:
            film.release_date = wed
            film.effective_release_date = wed
        if created:
            imported_count += 1
        if item["needs_review"]:
            needs_review_films.append({"film_id": str(film.id), "tmdb_id": tid, "title": film.title})
        persisted_films.append(await serialize_film_for_admin(session, film, week_key=wave_key))

    session.add(
        AdminAuditLog(
            actor=actor,
            action="auto_ingest_wave",
            entity_type="wave",
            entity_id=wave_key,
            new_value_json={
                "target_wednesday": wed.isoformat(),
                "timing": timing,
                "discovered_count": len(discovered),
                "imported_count": imported_count,
                "skipped_existing_count": skipped_existing_count,
                "excluded_count": len(excluded_non_films),
                "needs_review_count": len(needs_review_films),
                "excluded_non_films": excluded_non_films[:50],
            },
        )
    )

    return {
        "wave_key": wave_key,
        "target_wednesday": wed.isoformat(),
        "timing": timing,
        "discovered_count": len(discovered),
        "kept_count": len(ranked_wave),
        "imported_count": imported_count,
        "skipped_existing_count": skipped_existing_count,
        "excluded_non_films": excluded_non_films,
        "needs_review_films": needs_review_films,
        "fetch_errors": fetch_errors,
        "films": persisted_films,
    }


# =============================================================================
# E1-A4 — Daily api-cinema.com showtimes, S1 copies freeze, Plan B Top 20,
#         automatic SORTIE REPORTÉE detection & ARCHIVED < 80 threshold
# =============================================================================
def _normalize_match_title(title: str | None) -> str:
    if not title:
        return ""
    decomposed = unicodedata.normalize("NFKD", str(title))
    stripped = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", " ", stripped.lower()).strip()


def _parse_local_show_date(starts_at: str | None) -> date | None:
    if not starts_at:
        return None
    raw = str(starts_at).strip()
    try:
        if "T" in raw:
            if raw.endswith("Z") or "+" in raw[10:] or (len(raw) > 19 and "-" in raw[19:]):
                return datetime.fromisoformat(raw.replace("Z", "+00:00")).astimezone(PARIS_TZ).date()
            return date.fromisoformat(raw[:10])
        return date.fromisoformat(raw[:10])
    except ValueError:
        return None


def cinema_week_bounds_for_date(target_date: date) -> tuple[str, date, date]:
    """Return `(week_key, wednesday_start, tuesday_end)` for a French cinema calendar date."""
    days_since_wed = (target_date.weekday() - 2) % 7
    wed = target_date - timedelta(days=days_since_wed)
    tue = wed + timedelta(days=6)
    return cinema_week_key_for_wednesday(wed), wed, tue


def _parse_int_header(headers: Any, name: str) -> int | None:
    if headers is None:
        return None
    raw = headers.get(name) if hasattr(headers, "get") else None
    if raw is None:
        return None
    try:
        return int(float(str(raw).strip()))
    except (TypeError, ValueError):
        return None


async def fetch_api_cinema_showtimes_for_date(
    target_date: date,
    *,
    api_key: str | None = None,
    tmdb_id: int | None = None,
    limit: int = 50,
    max_pages: int = 600,
    max_rate_limit_retries: int = 4,
    http_client: httpx.AsyncClient | None = None,
) -> list[dict[str, Any]]:
    """Fetch French showtimes for `target_date` from `api-cinema.com` using cursor pagination (`limit <= 50`).

    Respects `X-RateLimit-*` (per-minute window with automatic wait/retry on HTTP 429) and guards
    against burning `X-Weekly-Quota-Remaining` when the full sweep exceeds the plan's weekly quota.
    """
    key = (api_key if api_key is not None else get_settings().API_CINEMA_KEY or "").strip()
    if not key:
        raise HTTPException(
            status_code=503,
            detail="API_CINEMA_KEY manquante dans .env (recréer le conteneur backend si .env vient d'être modifié).",
        )

    headers = {"Authorization": f"Bearer {key}", "Accept": "application/json"}
    day_iso = target_date.isoformat()
    page_limit = min(50, max(1, int(limit)))
    items: list[dict[str, Any]] = []
    cursor: str | None = None
    pages = 0

    own_client = http_client is None
    client = http_client or httpx.AsyncClient(timeout=20.0)
    try:
        while pages < max_pages:
            params: dict[str, Any] = {
                "country": "FR",
                "from": day_iso,
                "to": day_iso,
                "limit": page_limit,
            }
            if tmdb_id is not None:
                params["tmdb_id"] = int(tmdb_id)
            if cursor:
                params["cursor"] = cursor

            resp: httpx.Response | None = None
            for attempt in range(max_rate_limit_retries + 1):
                resp = await client.get(
                    f"{API_CINEMA_BASE}/v1/showtimes", headers=headers, params=params
                )
                if resp.status_code != 429:
                    break
                weekly_rem = _parse_int_header(resp.headers, "X-Weekly-Quota-Remaining")
                weekly_lim = _parse_int_header(resp.headers, "X-Weekly-Quota-Limit")
                weekly_reset = _parse_int_header(resp.headers, "X-Weekly-Quota-Reset")
                if weekly_rem is not None and weekly_rem <= 0:
                    reset_h = round(weekly_reset / 3600, 1) if weekly_reset else None
                    reset_txt = f" (reset dans ~{reset_h}h)" if reset_h is not None else ""
                    raise HTTPException(
                        status_code=429,
                        detail=(
                            f"Quota hebdomadaire api-cinema.com épuisé "
                            f"(0/{weekly_lim or '?'} requêtes restantes{reset_txt})."
                        ),
                    )
                if attempt >= max_rate_limit_retries:
                    raise HTTPException(
                        status_code=429,
                        detail="Limite de requêtes par minute api-cinema.com atteinte après plusieurs tentatives.",
                    )
                retry_after = (
                    _parse_int_header(resp.headers, "Retry-After")
                    or _parse_int_header(resp.headers, "X-RateLimit-Reset")
                    or min(60, 2 ** (attempt + 1))
                )
                await asyncio.sleep(min(65.0, max(1.0, float(retry_after) + 1.0)))

            assert resp is not None
            resp.raise_for_status()
            payload = resp.json()
            batch = payload.get("data") or []
            if isinstance(batch, list):
                items.extend(batch)
            meta = payload.get("meta") or {}
            next_cursor = meta.get("nextCursor")
            pages += 1
            if not next_cursor or not batch:
                break

            # Pre-flight weekly quota guard on the first page so we never burn quota on an impossible sweep.
            if pages == 1:
                total_rows = meta.get("total")
                weekly_rem = _parse_int_header(resp.headers, "X-Weekly-Quota-Remaining")
                weekly_lim = _parse_int_header(resp.headers, "X-Weekly-Quota-Limit")
                if (
                    isinstance(total_rows, int)
                    and total_rows > len(batch)
                    and weekly_rem is not None
                ):
                    est_remaining_pages = (total_rows - len(batch) + page_limit - 1) // page_limit
                    if est_remaining_pages > weekly_rem:
                        raise HTTPException(
                            status_code=429,
                            detail=(
                                f"Relevé France complet ({total_rows} séances ≈ {est_remaining_pages + 1} requêtes) "
                                f"supérieur au quota hebdomadaire api-cinema.com restant "
                                f"({weekly_rem}/{weekly_lim or '?'} requêtes). "
                                f"Un plan api-cinema supérieur ou un relevé ciblé par film est nécessaire."
                            ),
                        )

            # Proactively pause if the per-minute window is about to be exhausted.
            minute_rem = _parse_int_header(resp.headers, "X-RateLimit-Remaining")
            if minute_rem is not None and minute_rem <= 1:
                minute_reset = _parse_int_header(resp.headers, "X-RateLimit-Reset") or 5
                await asyncio.sleep(min(65.0, max(1.0, float(minute_reset) + 0.5)))

            cursor = str(next_cursor)
    finally:
        if own_client:
            await client.aclose()
    return items


async def fetch_api_cinema_first_day_seances_count(
    tmdb_id: int,
    release_date: date,
    *,
    api_key: str | None = None,
    max_rate_limit_retries: int = 4,
    http_client: httpx.AsyncClient | None = None,
) -> int | None:
    """Single lightweight `api-cinema.com` request (`from=to=release_date`, `limit=1`) reading `meta.total`.

    Used on the day after release (before the ~7-day history window expires) to freeze `films.first_day_seances`
    for Circuit Indé (M§2.3 & §9.3, 22/12).
    """
    key = (api_key if api_key is not None else get_settings().API_CINEMA_KEY or "").strip()
    if not key:
        raise HTTPException(
            status_code=503,
            detail="API_CINEMA_KEY manquante dans .env (recréer le conteneur backend si .env vient d'être modifié).",
        )

    headers = {"Authorization": f"Bearer {key}", "Accept": "application/json"}
    day_iso = release_date.isoformat()
    params: dict[str, Any] = {
        "country": "FR",
        "from": day_iso,
        "to": day_iso,
        "tmdb_id": int(tmdb_id),
        "limit": 1,
    }

    own_client = http_client is None
    client = http_client or httpx.AsyncClient(timeout=20.0)
    try:
        resp: httpx.Response | None = None
        for attempt in range(max_rate_limit_retries + 1):
            resp = await client.get(
                f"{API_CINEMA_BASE}/v1/showtimes", headers=headers, params=params
            )
            if resp.status_code != 429:
                break
            weekly_rem = _parse_int_header(resp.headers, "X-Weekly-Quota-Remaining")
            weekly_lim = _parse_int_header(resp.headers, "X-Weekly-Quota-Limit")
            if weekly_rem is not None and weekly_rem <= 0:
                raise HTTPException(
                    status_code=429,
                    detail=f"Quota hebdomadaire api-cinema.com épuisé (0/{weekly_lim or '?'} requêtes restantes).",
                )
            if attempt >= max_rate_limit_retries:
                raise HTTPException(
                    status_code=429,
                    detail="Limite de requêtes par minute api-cinema.com atteinte après plusieurs tentatives.",
                )
            retry_after = (
                _parse_int_header(resp.headers, "Retry-After")
                or _parse_int_header(resp.headers, "X-RateLimit-Reset")
                or min(60, 2 ** (attempt + 1))
            )
            await asyncio.sleep(min(65.0, max(1.0, float(retry_after) + 1.0)))

        assert resp is not None
        resp.raise_for_status()
        payload = resp.json()
        meta = payload.get("meta") or {}
        raw_total = meta.get("total")
        if raw_total is not None:
            try:
                val = int(raw_total)
                return max(0, val)
            except (TypeError, ValueError):
                return None
        batch = payload.get("data")
        if isinstance(batch, list):
            return len(batch)
        return None
    finally:
        if own_client:
            await client.aclose()


async def freeze_first_day_seances_for_releases(
    session: AsyncSession,
    *,
    release_date: date | None = None,
    actor: str = "auto_pipeline",
    fetch_count_fn: Callable[[int, date], Awaitable[int | None]] | None = None,
    now: datetime | None = None,
    max_history_days: int = 6,
) -> dict[str, Any]:
    """Fetch & freeze `films.first_day_seances` for newly released films (1 api-cinema req/film, reading `meta.total`).

    Intended to run on the day after release (Thursday for Wednesday releases) while inside api-cinema's
    ~7-day history window. Never overwrites a film whose `first_day_seances` is already frozen.
    """
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)
    today_paris = ref_now.astimezone(PARIS_TZ).date()

    films = (
        await session.execute(
            select(Film).where(
                Film.first_day_seances.is_(None),
                Film.status.in_([FilmStatus.UPCOMING.value, FilmStatus.IN_THEATERS.value]),
            )
        )
    ).scalars().all()

    eligible: list[tuple[Film, date]] = []
    for f in films:
        eff_rel = f.effective_release_date or f.release_date
        if eff_rel is None:
            continue
        if release_date is not None:
            if eff_rel == release_date:
                eligible.append((f, eff_rel))
        else:
            delta_days = (today_paris - eff_rel).days
            if 1 <= delta_days <= max_history_days:
                eligible.append((f, eff_rel))

    fetcher = fetch_count_fn or fetch_api_cinema_first_day_seances_count
    frozen: list[dict[str, Any]] = []
    skipped_missing: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []

    for film, eff_rel in eligible:
        try:
            total = await fetcher(film.tmdb_id, eff_rel)
        except Exception as exc:
            errors.append({"film_id": str(film.id), "tmdb_id": film.tmdb_id, "error": str(exc)})
            continue
        if total is None:
            skipped_missing.append(
                {"film_id": str(film.id), "tmdb_id": film.tmdb_id, "title": film.title}
            )
            continue
        film.first_day_seances = int(total)
        session.add(
            AdminAuditLog(
                actor=actor,
                action="freeze_first_day_seances",
                entity_type="film",
                entity_id=str(film.id),
                field_name="first_day_seances",
                old_value_json=None,
                new_value_json=int(total),
                notes=f"Séances premier jour ({eff_rel.isoformat()}) figées via api-cinema meta.total",
            )
        )
        await sync_film_to_short_catalog(session, film)
        frozen.append(
            {
                "film_id": str(film.id),
                "tmdb_id": film.tmdb_id,
                "title": film.title,
                "release_date": eff_rel.isoformat(),
                "first_day_seances": int(total),
            }
        )

    await session.flush()
    return {
        "checked_count": len(eligible),
        "frozen_count": len(frozen),
        "frozen": frozen,
        "skipped_missing": skipped_missing,
        "errors": errors,
    }


async def recompute_seances_ranks_for_week(
    session: AsyncSession,
    *,
    week_key: str,
    overwrite_manual: bool = False,
) -> int:
    """Compute Plan B Top 20 deterministic ranks (`seances DESC, salles DESC, tmdb_id ASC`) on `week_key`.

    By default preserves explicit manual rank overrides (`source == 'manual'`).
    """
    rows = (
        await session.execute(
            select(FilmWeeklyStat, Film.tmdb_id)
            .join(Film, Film.id == FilmWeeklyStat.film_id)
            .where(FilmWeeklyStat.week_key == week_key)
        )
    ).all()

    rankable = [
        (st, int(tid))
        for st, tid in rows
        if (st.seances is not None and st.seances > 0)
        and (overwrite_manual or st.source != "manual")
    ]
    rankable.sort(
        key=lambda pair: (
            int(pair[0].seances or 0),
            int(pair[0].salles or 0),
            -pair[1],
        ),
        reverse=True,
    )
    updated = 0
    for rank_idx, (st, _tid) in enumerate(rankable, start=1):
        if st.rank != rank_idx:
            st.rank = rank_idx
            updated += 1
    return updated


async def ingest_daily_showtimes_for_date(
    session: AsyncSession,
    *,
    target_date: date,
    actor: str = "auto_pipeline",
    showtimes_fetch_fn: Callable[[date], Awaitable[list[dict[str, Any]]]] | None = None,
    raw_showtimes: list[dict[str, Any]] | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """E1-A4 — Daily `api-cinema.com` showtimes sweep (Wed->Tue, avant-premières excluded, S1 copies frozen)."""
    ref_now = now or datetime.now(timezone.utc)
    week_key, week_wed, week_tue = cinema_week_bounds_for_date(target_date)

    configs = await get_all_game_configs(session)
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    top20_source = str(sched_cfg.get("top20_rank_source") or "manual").strip().lower()

    if raw_showtimes is not None:
        showtimes = list(raw_showtimes)
    else:
        fetcher = showtimes_fetch_fn or fetch_api_cinema_showtimes_for_date
        showtimes = await fetcher(target_date)

    active_films = (
        await session.execute(
            select(Film).where(
                Film.status.in_(
                    [
                        FilmStatus.UPCOMING.value,
                        FilmStatus.IN_THEATERS.value,
                        FilmStatus.POSTPONED.value,
                    ]
                )
            )
        )
    ).scalars().all()

    by_tmdb: dict[int, Film] = {f.tmdb_id: f for f in active_films}
    by_title_year: dict[tuple[str, int | None], Film] = {}
    by_title_only: dict[str, Film] = {}
    for f in active_films:
        eff_rel = f.effective_release_date or f.release_date
        yr = eff_rel.year if eff_rel else None
        for t in (f.title, f.original_title):
            nt = _normalize_match_title(t)
            if not nt:
                continue
            by_title_year[(nt, yr)] = f
            by_title_only.setdefault(nt, f)

    seen_showtime_ids: set[str] = set()
    daily_seances: dict[uuid.UUID, int] = {}
    daily_cinemas: dict[uuid.UUID, set[str]] = {}
    excluded_removed = 0
    excluded_wrong_date = 0
    excluded_avant_premiere = 0
    unmatched_count = 0
    matched_by_title_fallback = 0

    for row in showtimes:
        if not isinstance(row, dict):
            continue
        if row.get("removedAt") is not None:
            excluded_removed += 1
            continue

        st_id = str(row.get("id") or "").strip()
        if st_id:
            if st_id in seen_showtime_ids:
                continue
            seen_showtime_ids.add(st_id)

        show_day = _parse_local_show_date(row.get("startsAt"))
        if show_day != target_date or not (week_wed <= show_day <= week_tue):
            excluded_wrong_date += 1
            continue

        if row.get("isPreview") is True or row.get("isAvantPremiere") is True:
            excluded_avant_premiere += 1
            continue

        movie = row.get("movie") or {}
        raw_tid = movie.get("tmdbId")
        film: Film | None = None
        if raw_tid is not None:
            try:
                film = by_tmdb.get(int(raw_tid))
            except (TypeError, ValueError):
                film = None

        if film is None:
            nt = _normalize_match_title(
                movie.get("title") or movie.get("rawTitle") or movie.get("originalTitle")
            )
            yr_raw = movie.get("year")
            try:
                yr_val = int(yr_raw) if yr_raw is not None else None
            except (TypeError, ValueError):
                yr_val = None
            if nt:
                film = by_title_year.get((nt, yr_val)) or by_title_only.get(nt)
                if film is not None:
                    matched_by_title_fallback += 1

        if film is None:
            unmatched_count += 1
            continue

        # Strict avant-première exclusion (M§2.4): ignore any screening before official FR release date
        eff_release = film.effective_release_date or film.release_date
        if eff_release is not None and show_day < eff_release:
            excluded_avant_premiere += 1
            continue

        daily_seances[film.id] = daily_seances.get(film.id, 0) + 1
        cinema_id = str(
            row.get("cinemaId")
            or ((row.get("cinema") or {}).get("id") if isinstance(row.get("cinema"), dict) else "")
            or ""
        ).strip()
        if cinema_id:
            daily_cinemas.setdefault(film.id, set()).add(cinema_id)

    films_by_id = {f.id: f for f in active_films}
    updated_daily_rows = 0
    s1_copies_frozen = 0

    # Zero out any previously recorded daily rows on `target_date` whose showtimes were all cancelled
    existing_for_day = (
        await session.execute(
            select(FilmDailyShowtime).where(FilmDailyShowtime.show_date == target_date)
        )
    ).scalars().all()
    for prev_daily in existing_for_day:
        if prev_daily.film_id not in daily_seances and prev_daily.seances > 0:
            prev_daily.seances = 0
            prev_daily.salles = 0
            prev_daily.cinema_ids_json = []
            prev_daily.updated_at = ref_now

    for fid, count in daily_seances.items():
        cinema_list = sorted(daily_cinemas.get(fid, set()))
        existing_daily = (
            await session.execute(
                select(FilmDailyShowtime).where(
                    FilmDailyShowtime.film_id == fid,
                    FilmDailyShowtime.show_date == target_date,
                )
            )
        ).scalar_one_or_none()
        if existing_daily is None:
            session.add(
                FilmDailyShowtime(
                    film_id=fid,
                    show_date=target_date,
                    week_key=week_key,
                    seances=count,
                    salles=len(cinema_list),
                    cinema_ids_json=cinema_list,
                    source="api_cinema",
                )
            )
        else:
            existing_daily.week_key = week_key
            existing_daily.seances = count
            existing_daily.salles = len(cinema_list)
            existing_daily.cinema_ids_json = cinema_list
            existing_daily.source = "api_cinema"
            existing_daily.updated_at = ref_now
        updated_daily_rows += 1

    await session.flush()

    # Recompute weekly totals from all daily snapshots of `week_key` (idempotent across Wed..Tue!)
    all_week_dailies = (
        await session.execute(
            select(FilmDailyShowtime).where(FilmDailyShowtime.week_key == week_key)
        )
    ).scalars().all()

    weekly_seances_map: dict[uuid.UUID, int] = {}
    weekly_cinemas_map: dict[uuid.UUID, set[str]] = {}
    for drow in all_week_dailies:
        weekly_seances_map[drow.film_id] = weekly_seances_map.get(drow.film_id, 0) + int(drow.seances or 0)
        weekly_cinemas_map.setdefault(drow.film_id, set()).update(
            str(c) for c in (drow.cinema_ids_json or []) if c
        )

    for fid, total_seances in weekly_seances_map.items():
        total_salles = len(weekly_cinemas_map.get(fid, set()))
        film = films_by_id.get(fid) or await session.get(Film, fid)
        if film is None:
            continue

        stat = (
            await session.execute(
                select(FilmWeeklyStat).where(
                    FilmWeeklyStat.film_id == fid,
                    FilmWeeklyStat.week_key == week_key,
                )
            )
        ).scalar_one_or_none()
        if stat is None:
            stat = FilmWeeklyStat(
                film_id=fid,
                week_key=week_key,
                week_start_date=week_wed,
                seances=total_seances,
                salles=total_salles,
                source="api_cinema",
                is_published=False,
            )
            session.add(stat)
        else:
            stat.seances = total_seances
            stat.salles = total_salles
            if stat.source != "manual":
                stat.source = "api_cinema"

        # Freeze S1 release_copies and first_day_seances once observed (never overwritten later, M§2.3)
        eff_release = film.effective_release_date or film.release_date
        is_s1 = (
            film.week_number <= 1
            and eff_release is not None
            and week_wed <= eff_release <= week_tue
        )
        frozen_changed = False
        if (
            eff_release is not None
            and target_date == eff_release
            and film.first_day_seances is None
            and daily_seances.get(fid, 0) > 0
        ):
            film.first_day_seances = int(daily_seances[fid])
            frozen_changed = True
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="freeze_first_day_seances",
                    entity_type="film",
                    entity_id=str(film.id),
                    field_name="first_day_seances",
                    old_value_json=None,
                    new_value_json=int(daily_seances[fid]),
                    notes=f"Séances premier jour figées depuis relevé quotidien ({target_date.isoformat()})",
                )
            )
        if is_s1 and film.release_copies is None and total_salles > 0:
            film.release_copies = total_salles
            s1_copies_frozen += 1
            frozen_changed = True
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="freeze_s1_release_copies",
                    entity_type="film",
                    entity_id=str(film.id),
                    field_name="release_copies",
                    old_value_json=None,
                    new_value_json=total_salles,
                    notes=f"Combinaison S1 figée depuis api-cinema ({week_key})",
                )
            )
        if frozen_changed:
            await sync_film_to_short_catalog(session, film)

    await session.flush()

    ranks_updated = 0
    if top20_source == "seances":
        ranks_updated = await recompute_seances_ranks_for_week(
            session, week_key=week_key, overwrite_manual=False
        )

    session.add(
        AdminAuditLog(
            actor=actor,
            action="auto_daily_showtimes",
            entity_type="week",
            entity_id=week_key,
            new_value_json={
                "show_date": target_date.isoformat(),
                "raw_showtimes": len(showtimes),
                "matched_films": updated_daily_rows,
                "matched_by_title_fallback": matched_by_title_fallback,
                "excluded_removed": excluded_removed,
                "excluded_avant_premiere": excluded_avant_premiere,
                "excluded_wrong_date": excluded_wrong_date,
                "unmatched_showtimes": unmatched_count,
                "s1_copies_frozen": s1_copies_frozen,
                "ranks_updated": ranks_updated,
                "top20_rank_source": top20_source,
            },
        )
    )

    return {
        "show_date": target_date.isoformat(),
        "week_key": week_key,
        "week_start_date": week_wed.isoformat(),
        "raw_showtimes_count": len(showtimes),
        "matched_films_count": updated_daily_rows,
        "matched_by_title_fallback": matched_by_title_fallback,
        "excluded_removed": excluded_removed,
        "excluded_avant_premiere": excluded_avant_premiere,
        "excluded_wrong_date": excluded_wrong_date,
        "unmatched_showtimes": unmatched_count,
        "s1_copies_frozen": s1_copies_frozen,
        "ranks_updated": ranks_updated,
        "top20_rank_source": top20_source,
    }


async def detect_postponed_and_activate_releases(
    session: AsyncSession,
    *,
    actor: str = "auto_pipeline",
    tmdb_movie_fn: Callable[[int], Awaitable[dict[str, Any]]] | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """E1-A4 — Detect TMDB FR release date changes (`SORTIE REPORTÉE` without REPORTÉ sticker, M§2.2)
    and promote `UPCOMING` -> `IN_THEATERS` / increment `week_number` on release Wednesday (`Europe/Paris`).
    """
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)
    today_paris = ref_now.astimezone(PARIS_TZ).date()

    fetcher = tmdb_movie_fn or fetch_tmdb_movie
    pre_release_films = (
        await session.execute(
            select(Film).where(
                Film.status.in_([FilmStatus.UPCOMING.value, FilmStatus.POSTPONED.value])
            )
        )
    ).scalars().all()

    postponed_films: list[dict[str, Any]] = []
    activated_films: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []

    sem = asyncio.Semaphore(6)
    tmdb_dates: dict[int, date | None] = {}

    async def _check_tmdb(tid: int) -> None:
        async with sem:
            try:
                payload = await fetcher(tid)
                fr_date, _ = _pick_fr_release_and_cert(payload)
                tmdb_dates[tid] = fr_date
            except Exception as exc:
                errors.append({"tmdb_id": tid, "error": str(exc)})

    await asyncio.gather(*(_check_tmdb(f.tmdb_id) for f in pre_release_films))

    for film in pre_release_films:
        current_eff = film.effective_release_date or film.release_date
        new_tmdb_date = tmdb_dates.get(film.tmdb_id)

        # Release date shifted later after injection -> POSTPONED + update effective_release_date ONLY (no REPORTÉ sticker)
        if (
            new_tmdb_date is not None
            and current_eff is not None
            and new_tmdb_date > current_eff
            and new_tmdb_date > today_paris
        ):
            old_status = film.status
            film.status = FilmStatus.POSTPONED.value
            film.effective_release_date = new_tmdb_date
            postponed_films.append(
                {
                    "film_id": str(film.id),
                    "tmdb_id": film.tmdb_id,
                    "title": film.title,
                    "old_date": current_eff.isoformat(),
                    "new_date": new_tmdb_date.isoformat(),
                }
            )
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="auto_postponed_detected",
                    entity_type="film",
                    entity_id=str(film.id),
                    field_name="effective_release_date",
                    old_value_json={"status": old_status, "date": current_eff.isoformat()},
                    new_value_json={"status": film.status, "date": new_tmdb_date.isoformat()},
                    notes="Report TMDB détecté — étiquette orange mise à jour (aucun sticker REPORTÉ, M§2.2)",
                )
            )
            await sync_film_to_short_catalog(session, film)
            continue

        # Release date reached -> activate into IN_THEATERS
        eff = film.effective_release_date or film.release_date
        if eff is not None and eff <= today_paris:
            old_status = film.status
            film.status = FilmStatus.IN_THEATERS.value
            film.week_number = max(1, ((today_paris - eff).days // 7) + 1)
            activated_films.append(
                {
                    "film_id": str(film.id),
                    "tmdb_id": film.tmdb_id,
                    "title": film.title,
                    "week_number": film.week_number,
                }
            )
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="auto_activate_in_theaters",
                    entity_type="film",
                    entity_id=str(film.id),
                    field_name="status",
                    old_value_json=old_status,
                    new_value_json=FilmStatus.IN_THEATERS.value,
                )
            )
            await sync_film_to_short_catalog(session, film)

    # Refresh `week_number` on all IN_THEATERS films
    in_theaters_films = (
        await session.execute(select(Film).where(Film.status == FilmStatus.IN_THEATERS.value))
    ).scalars().all()
    week_bumped = 0
    for film in in_theaters_films:
        eff = film.effective_release_date or film.release_date
        if eff is not None and eff <= today_paris:
            expected_wk = max(1, ((today_paris - eff).days // 7) + 1)
            if film.week_number != expected_wk:
                film.week_number = expected_wk
                week_bumped += 1
                await sync_film_to_short_catalog(session, film)

    return {
        "checked_pre_release": len(pre_release_films),
        "postponed_count": len(postponed_films),
        "postponed_films": postponed_films,
        "activated_count": len(activated_films),
        "activated_films": activated_films,
        "week_numbers_updated": week_bumped,
        "errors": errors,
    }


async def apply_auto_archival_for_week(
    session: AsyncSession,
    *,
    week_key: str,
    actor: str = "auto_pipeline",
    now: datetime | None = None,
) -> dict[str, Any]:
    """E1-A4 — Automatically archive `IN_THEATERS` films under `auto_archive_min_seances` (default 80).

    Enforces D5 guard: if a film in `S1` (`week_number <= 1`) has `0` showtimes, raises an admin
    alert (`s1_zero_seances_alert`) instead of silently archiving it.
    """
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)
    target_wk = week_key.strip().upper()
    week_wed = wednesday_from_week_key(target_wk)
    week_tue = week_wed + timedelta(days=6)

    configs = await get_all_game_configs(session)
    pool_rules = configs.get("pool_rules") or DEFAULT_GAME_CONFIGS["pool_rules"]
    min_seances = int(pool_rules.get("auto_archive_min_seances", 80))
    s1_guard = bool(pool_rules.get("s1_zero_seances_guard", True))

    in_theaters = (
        await session.execute(select(Film).where(Film.status == FilmStatus.IN_THEATERS.value))
    ).scalars().all()
    stats = (
        await session.execute(select(FilmWeeklyStat).where(FilmWeeklyStat.week_key == target_wk))
    ).scalars().all()
    if not stats:
        session.add(
            AdminAuditLog(
                actor=actor,
                action="auto_archive_skipped_empty_week",
                entity_type="week",
                entity_id=target_wk,
                new_value_json={"week_key": target_wk, "reason": "no_weekly_stats"},
                notes=f"Archivage auto ignoré sur {target_wk} : aucune statistique hebdomadaire présente.",
            )
        )
        return {
            "week_key": target_wk,
            "min_seances_threshold": min_seances,
            "checked_count": len(in_theaters),
            "archived_count": 0,
            "archived_films": [],
            "s1_alerts_count": 0,
            "s1_alerts": [],
            "skipped_no_weekly_stats": True,
        }
    stats_by_film = {s.film_id: s for s in stats}

    archived: list[dict[str, Any]] = []
    s1_alerts: list[dict[str, Any]] = []

    for film in in_theaters:
        eff = film.effective_release_date or film.release_date
        if eff is not None and eff > week_tue:
            continue

        stat = stats_by_film.get(film.id)
        seances = int(stat.seances or 0) if stat and stat.seances is not None else 0

        # D5 guard: S1 film with 0 showtimes -> alert admin rather than silent archival
        if s1_guard and film.week_number <= 1 and seances == 0:
            s1_alerts.append(
                {
                    "film_id": str(film.id),
                    "tmdb_id": film.tmdb_id,
                    "title": film.title,
                    "week_key": target_wk,
                    "reason": "matching_check_required",
                }
            )
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="s1_zero_seances_alert",
                    entity_type="film",
                    entity_id=str(film.id),
                    new_value_json={"week_key": target_wk, "seances": 0, "tmdb_id": film.tmdb_id},
                    notes="Film S1 à 0 séance sur api-cinema.com — vérification matching/report requise (D5)",
                )
            )
            continue

        if seances < min_seances:
            film.status = FilmStatus.ARCHIVED.value
            film.archived_at = ref_now
            film.last_showing_date = week_tue
            archived.append(
                {
                    "film_id": str(film.id),
                    "tmdb_id": film.tmdb_id,
                    "title": film.title,
                    "seances": seances,
                    "threshold": min_seances,
                    "last_showing_date": week_tue.isoformat(),
                }
            )
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="auto_archive_below_threshold",
                    entity_type="film",
                    entity_id=str(film.id),
                    field_name="status",
                    old_value_json=FilmStatus.IN_THEATERS.value,
                    new_value_json=FilmStatus.ARCHIVED.value,
                    notes=f"Archivage auto {target_wk} : {seances} < {min_seances} séances",
                )
            )
            career = await session.get(FilmCareerStat, film.id)
            await sync_film_to_short_catalog(session, film, career=career)

    return {
        "week_key": target_wk,
        "min_seances_threshold": min_seances,
        "checked_count": len(in_theaters),
        "archived_count": len(archived),
        "archived_films": archived,
        "s1_alerts_count": len(s1_alerts),
        "s1_alerts": s1_alerts,
    }


async def backfill_missing_week_showtimes(
    session: AsyncSession,
    *,
    week_key: str,
    actor: str = "auto_pipeline",
    showtimes_fetch_fn: Callable[[date], Awaitable[list[dict[str, Any]]]] | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Ensure all completed days (Wed..Tue `< today_paris`) of `week_key` were swept in `film_daily_showtimes`."""
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)
    today_paris = ref_now.astimezone(PARIS_TZ).date()

    target_wk = week_key.strip().upper()
    week_wed = wednesday_from_week_key(target_wk)
    expected_dates = [
        week_wed + timedelta(days=offset)
        for offset in range(7)
        if (week_wed + timedelta(days=offset)) < today_paris
    ]
    if not expected_dates:
        return {"week_key": target_wk, "missing_dates": [], "backfilled_dates": []}

    existing_dates = set(
        (
            await session.execute(
                select(FilmDailyShowtime.show_date)
                .where(FilmDailyShowtime.week_key == target_wk)
                .distinct()
            )
        ).scalars().all()
    )
    missing_dates = [d for d in expected_dates if d not in existing_dates]
    backfilled: list[str] = []
    errors: list[dict[str, str]] = []

    for missing_d in missing_dates:
        try:
            await ingest_daily_showtimes_for_date(
                session,
                target_date=missing_d,
                actor=actor,
                showtimes_fetch_fn=showtimes_fetch_fn,
                now=ref_now,
            )
            backfilled.append(missing_d.isoformat())
        except Exception as exc:
            errors.append({"date": missing_d.isoformat(), "error": str(exc)})

    return {
        "week_key": target_wk,
        "missing_dates": [d.isoformat() for d in missing_dates],
        "backfilled_dates": backfilled,
        "errors": errors,
    }


# =============================================================================
# E5-S7 — Automatic Wednesday 15h00 Tape Report switch & Admin Config toggle
# =============================================================================
async def run_auto_tape_report_tick(
    session: AsyncSession,
    *,
    week_key: str | None = None,
    actor: str = "auto_scheduler",
    now: datetime | None = None,
    backfill_showtimes: bool | None = None,
    showtimes_fetch_fn: Callable[[date], Awaitable[list[dict[str, Any]]]] | None = None,
) -> dict[str, Any]:
    """E5-S7 — Automated Tape Report scheduler tick (`Europe/Paris`, idempotent, airtight before 15h00).

    Behavior controlled by `game_configs["schedule_and_rules"]["tape_report_publish_mode"]`:
      - `"manual"`: never publishes automatically (returns `skipped_manual_mode`).
      - `"auto"`:
          * On Wednesday between `precompute_hour:minute` (default 10:00) and `14:59` Paris:
            runs pre-computation (`status="staged"`, zero leak to players!).
          * On Wednesday >= `15:00` Paris (or Thu..Tue catch-up if missed):
            computes Plan B ranks if `top20_rank_source == "seances"` and calls
            `publish_cinema_tape_report` atomically & idempotently.
    """
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)
    now_paris = ref_now.astimezone(PARIS_TZ)

    configs = await get_all_game_configs(session)
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    publish_mode = str(sched_cfg.get("tape_report_publish_mode") or "manual").strip().lower()
    top20_source = str(sched_cfg.get("top20_rank_source") or "manual").strip().lower()
    pre_h = int(sched_cfg.get("tape_report_precompute_hour", 10))
    pre_m = int(sched_cfg.get("tape_report_precompute_minute", 0))
    pub_h = int(sched_cfg.get("tape_report_target_hour", 15))
    pub_m = int(sched_cfg.get("tape_report_target_minute", 0))

    if week_key:
        target_wk = week_key.strip().upper()
    else:
        curr_wk, _, _ = cinema_week_bounds_for_date(now_paris.date())
        target_wk, _ = prev_cinema_week_key(curr_wk)

    if publish_mode != "auto":
        return {
            "action": "skipped_manual_mode",
            "publish_mode": publish_mode,
            "week_key": target_wk,
            "now_paris": now_paris.isoformat(),
        }

    run = await session.get(WeeklyTapeReportRun, target_wk)
    if run is not None and run.status == "published":
        return {
            "action": "already_published",
            "publish_mode": publish_mode,
            "week_key": target_wk,
            "published_at": run.published_at.isoformat() if run.published_at else None,
            "now_paris": now_paris.isoformat(),
        }

    # Determine phase in Europe/Paris
    is_wed = now_paris.weekday() == 2
    hhmm = (now_paris.hour, now_paris.minute)
    if is_wed and hhmm < (pre_h, pre_m):
        return {
            "action": "waiting_precompute_window",
            "publish_mode": publish_mode,
            "week_key": target_wk,
            "now_paris": now_paris.isoformat(),
        }

    # Before pre-compute or publish in production (or when explicitly enabled), backfill any missed
    # daily showtime sweep across the 7 closed days.
    settings = get_settings()
    is_live_env = settings.APP_ENV != "test"
    wm_cfg = configs.get("weekly_metric") or DEFAULT_GAME_CONFIGS["weekly_metric"]
    metric_mode = str(wm_cfg.get("metric") or "entrees").strip().lower()

    should_backfill = (
        backfill_showtimes
        if backfill_showtimes is not None
        else (is_live_env and metric_mode == "seances" and bool((settings.API_CINEMA_KEY or "").strip()))
    )
    if should_backfill:
        await backfill_missing_week_showtimes(
            session,
            week_key=target_wk,
            actor=actor,
            showtimes_fetch_fn=showtimes_fetch_fn,
            now=ref_now,
        )
        await session.flush()

    # Ensure Plan B ranks are up to date before pre-compute or publish
    ranks_updated = 0
    if top20_source == "seances":
        ranks_updated = await recompute_seances_ranks_for_week(
            session, week_key=target_wk, overwrite_manual=False
        )
        await session.flush()

    if is_wed and hhmm < (pub_h, pub_m):
        # Pre-compute BEFORE 15:00 — strictly staged, NEVER published to players!
        preview = await preview_staged_tape_report(session, week_key=target_wk)
        if preview["staged_stats_count"] == 0:
            return {
                "action": "waiting_stats",
                "publish_mode": publish_mode,
                "week_key": target_wk,
                "now_paris": now_paris.isoformat(),
            }
        target_wed = wednesday_from_week_key(target_wk)
        if run is None:
            run = WeeklyTapeReportRun(
                week_key=target_wk,
                week_start_date=target_wed,
                status="staged",
                metric_used=preview["metric_used"],
                config_version=preview["config_version"],
            )
            session.add(run)
        else:
            run.status = "staged"
            run.metric_used = preview["metric_used"]
            run.config_version = preview["config_version"]
        session.add(
            AdminAuditLog(
                actor=actor,
                action="auto_tape_report_precompute",
                entity_type="week",
                entity_id=target_wk,
                new_value_json={
                    "precomputed_at": ref_now.isoformat(),
                    "metric_used": preview["metric_used"],
                    "config_version": preview["config_version"],
                    "locked_lineups_count": preview["locked_lineups_count"],
                    "staged_stats_count": preview["staged_stats_count"],
                    "score_summary": preview["score_summary"],
                    "pending_upgrades_count": len(preview["pending_upgrades"]),
                    "archived_films_count": len(preview["archived_films"]),
                    "ranks_updated": ranks_updated,
                },
            )
        )
        return {
            "action": "precomputed_staged",
            "publish_mode": publish_mode,
            "week_key": target_wk,
            "metric_used": preview["metric_used"],
            "locked_lineups_count": preview["locked_lineups_count"],
            "staged_stats_count": preview["staged_stats_count"],
            "ranks_updated": ranks_updated,
            "now_paris": now_paris.isoformat(),
        }

    # Wednesday >= 15:00 Paris (or catch-up later in week) -> atomic idempotent publish
    stats_exist = (
        await session.execute(
            select(FilmWeeklyStat.id).where(FilmWeeklyStat.week_key == target_wk).limit(1)
        )
    ).scalar_one_or_none()
    if stats_exist is None:
        return {
            "action": "waiting_stats",
            "publish_mode": publish_mode,
            "week_key": target_wk,
            "now_paris": now_paris.isoformat(),
        }

    pub_res = await publish_cinema_tape_report(
        session,
        week_key=target_wk,
        actor=actor,
        is_recalc=False,
        notes="Publication automatique mercredi 15h00 (E5-S7)",
        now=ref_now,
    )
    return {
        "action": "already_published" if pub_res.get("already_published") else "published_auto",
        "publish_mode": publish_mode,
        "week_key": target_wk,
        "ranks_updated": ranks_updated,
        "publish_result": pub_res,
        "now_paris": now_paris.isoformat(),
    }


async def run_auto_lock_tick(
    session: AsyncSession,
    *,
    week_key: str | None = None,
    actor: str = "auto_scheduler",
    now: datetime | None = None,
) -> dict[str, Any]:
    """Automated lineup lock (default Sunday 20h00 Europe/Paris, current_week) + fog lift (idempotent)."""
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)
    now_paris = ref_now.astimezone(PARIS_TZ)

    configs = await get_all_game_configs(session)
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    lp = resolve_lock_schedule_params(sched_cfg)
    lock_h = lp["lock_hour"]
    lock_m = lp["lock_minute"]
    fog_m = lp["fog_lift_minute"]
    lock_py_wd = lp["lock_python_weekday"]
    lock_target_mode = lp["lock_target_mode"]

    is_lock_day = now_paris.weekday() == lock_py_wd
    catchup_wd = (lock_py_wd + 1) % 7
    hhmm = (now_paris.hour, now_paris.minute)

    if week_key:
        target_wk = week_key.strip().upper()
    elif lock_target_mode == "next_week":
        if is_lock_day:
            tomorrow_wed = now_paris.date() + timedelta(days=1)
            target_wk = cinema_week_key_for_wednesday(tomorrow_wed)
        else:
            target_wk, _, _ = cinema_week_bounds_for_date(now_paris.date())
    else:
        # current_week mode (default Sunday 20h00): always targets the active cinema week
        target_wk, _, _ = cinema_week_bounds_for_date(now_paris.date())

    if is_lock_day and hhmm < (lock_h, lock_m):
        return {
            "action": "waiting_lock_window",
            "week_key": target_wk,
            "now_paris": now_paris.isoformat(),
        }

    run = await session.get(WeeklyTapeReportRun, target_wk)
    lift_fog = (not is_lock_day) or (hhmm >= (lock_h, fog_m))

    if run is not None and run.status in {"locked", "staged", "published"}:
        if lift_fog and run.fog_lifted_at is None:
            run.fog_lifted_at = ref_now
            return {
                "action": "fog_lifted",
                "week_key": target_wk,
                "fog_lifted_at": ref_now.isoformat(),
                "now_paris": now_paris.isoformat(),
            }
        return {
            "action": "already_locked",
            "week_key": target_wk,
            "status": run.status,
            "fog_lifted_at": run.fog_lifted_at.isoformat() if run.fog_lifted_at else None,
            "now_paris": now_paris.isoformat(),
        }

    # Outside lock day, do not auto-lock unless explicitly requested via `week_key`
    # OR catch-up on the day after lock (e.g. Monday if Sunday 20h00 was missed while offline)
    if not is_lock_day and week_key is None and now_paris.weekday() != catchup_wd:
        return {
            "action": "outside_lock_day",
            "week_key": target_wk,
            "now_paris": now_paris.isoformat(),
        }

    lock_res = await lock_week_lineups(
        session,
        week_key=target_wk,
        actor=actor,
        lift_fog_immediately=lift_fog,
        now=ref_now,
    )
    return {
        "action": "already_locked" if lock_res.get("already_locked") else "locked_auto",
        "week_key": target_wk,
        "lock_result": lock_res,
        "now_paris": now_paris.isoformat(),
    }


async def update_automation_config(
    session: AsyncSession,
    *,
    actor: str,
    weekly_metric: str | None = None,
    tape_report_publish_mode: str | None = None,
    top20_rank_source: str | None = None,
    novelty_injection_timing: str | None = None,
    auto_archive_min_seances: int | None = None,
) -> dict[str, Any]:
    """Cleanly toggle Phase 1 <-> Phase 2 automation flags in `game_configs` without code deploys."""
    configs = await get_all_game_configs(session)
    changed_keys: list[str] = []

    async def _save_cfg(key: str, val: dict[str, Any]) -> None:
        row = await session.get(GameConfig, key)
        if row is None:
            session.add(GameConfig(key=key, value_json=val))
        else:
            row.value_json = val

    if weekly_metric is not None:
        norm_m = weekly_metric.strip().lower()
        if norm_m not in {"entrees", "seances"}:
            raise HTTPException(status_code=422, detail="weekly_metric doit être 'entrees' ou 'seances'.")
        wm = dict(configs.get("weekly_metric") or DEFAULT_GAME_CONFIGS["weekly_metric"])
        if wm.get("metric") != norm_m:
            old = wm.get("metric")
            wm["metric"] = norm_m
            await _save_cfg("weekly_metric", wm)
            changed_keys.append("weekly_metric")
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="toggle_automation_config",
                    entity_type="game_config",
                    entity_id="weekly_metric",
                    field_name="metric",
                    old_value_json=old,
                    new_value_json=norm_m,
                )
            )

    sched = dict(configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"])
    sched_changed = False
    if tape_report_publish_mode is not None:
        norm_pm = tape_report_publish_mode.strip().lower()
        if norm_pm not in {"manual", "auto"}:
            raise HTTPException(
                status_code=422, detail="tape_report_publish_mode doit être 'manual' ou 'auto'."
            )
        if sched.get("tape_report_publish_mode") != norm_pm:
            old = sched.get("tape_report_publish_mode")
            sched["tape_report_publish_mode"] = norm_pm
            sched_changed = True
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="toggle_automation_config",
                    entity_type="game_config",
                    entity_id="schedule_and_rules",
                    field_name="tape_report_publish_mode",
                    old_value_json=old,
                    new_value_json=norm_pm,
                )
            )
    if top20_rank_source is not None:
        norm_ts = top20_rank_source.strip().lower()
        if norm_ts not in {"manual", "seances"}:
            raise HTTPException(
                status_code=422, detail="top20_rank_source doit être 'manual' ou 'seances'."
            )
        if sched.get("top20_rank_source") != norm_ts:
            old = sched.get("top20_rank_source")
            sched["top20_rank_source"] = norm_ts
            sched_changed = True
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="toggle_automation_config",
                    entity_type="game_config",
                    entity_id="schedule_and_rules",
                    field_name="top20_rank_source",
                    old_value_json=old,
                    new_value_json=norm_ts,
                )
            )
    if sched_changed:
        await _save_cfg("schedule_and_rules", sched)
        changed_keys.append("schedule_and_rules")

    pool_cfg = dict(configs.get("pool_rules") or DEFAULT_GAME_CONFIGS["pool_rules"])
    pool_changed = False
    if novelty_injection_timing is not None:
        norm_nt = novelty_injection_timing.strip().lower()
        if norm_nt not in {"tuesday_1701", "wednesday_1500"}:
            raise HTTPException(
                status_code=422,
                detail="novelty_injection_timing doit être 'tuesday_1701' ou 'wednesday_1500'.",
            )
        if pool_cfg.get("novelty_injection_timing") != norm_nt:
            old = pool_cfg.get("novelty_injection_timing")
            pool_cfg["novelty_injection_timing"] = norm_nt
            pool_changed = True
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="toggle_automation_config",
                    entity_type="game_config",
                    entity_id="pool_rules",
                    field_name="novelty_injection_timing",
                    old_value_json=old,
                    new_value_json=norm_nt,
                )
            )
    if auto_archive_min_seances is not None:
        if auto_archive_min_seances < 0:
            raise HTTPException(status_code=422, detail="auto_archive_min_seances doit être >= 0.")
        if int(pool_cfg.get("auto_archive_min_seances", 80)) != int(auto_archive_min_seances):
            old = pool_cfg.get("auto_archive_min_seances")
            pool_cfg["auto_archive_min_seances"] = int(auto_archive_min_seances)
            pool_changed = True
            session.add(
                AdminAuditLog(
                    actor=actor,
                    action="toggle_automation_config",
                    entity_type="game_config",
                    entity_id="pool_rules",
                    field_name="auto_archive_min_seances",
                    old_value_json=old,
                    new_value_json=int(auto_archive_min_seances),
                )
            )
    if pool_changed:
        await _save_cfg("pool_rules", pool_cfg)
        changed_keys.append("pool_rules")

    if changed_keys:
        await bump_config_version(
            session,
            actor=actor,
            updated_key=",".join(changed_keys),
            new_value={
                "weekly_metric": weekly_metric,
                "tape_report_publish_mode": tape_report_publish_mode,
                "top20_rank_source": top20_rank_source,
                "novelty_injection_timing": novelty_injection_timing,
                "auto_archive_min_seances": auto_archive_min_seances,
            },
        )

    final_cfgs = await get_all_game_configs(session)
    return {
        "changed_keys": changed_keys,
        "weekly_metric": (final_cfgs.get("weekly_metric") or {}).get("metric", "entrees"),
        "tape_report_publish_mode": (final_cfgs.get("schedule_and_rules") or {}).get(
            "tape_report_publish_mode", "manual"
        ),
        "top20_rank_source": (final_cfgs.get("schedule_and_rules") or {}).get(
            "top20_rank_source", "manual"
        ),
        "novelty_injection_timing": (final_cfgs.get("pool_rules") or {}).get(
            "novelty_injection_timing", "tuesday_1701"
        ),
        "auto_archive_min_seances": int(
            (final_cfgs.get("pool_rules") or {}).get("auto_archive_min_seances", 80)
        ),
    }
