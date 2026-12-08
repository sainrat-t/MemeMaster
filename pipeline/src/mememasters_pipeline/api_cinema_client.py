"""Standalone pipeline connectors & pure algorithms for api-cinema.com (E1-A4) & Paris scheduling (E5-S7)."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import httpx

PARIS_TZ = ZoneInfo("Europe/Paris")
API_CINEMA_BASE = "https://api.api-cinema.com"


def normalize_match_title(title: str | None) -> str:
    """Normalize a movie title for deterministic fallback matching when `tmdbId` is null."""
    if not title:
        return ""
    decomposed = unicodedata.normalize("NFKD", str(title))
    stripped = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    cleaned = re.sub(r"[^a-z0-9]+", " ", stripped.lower()).strip()
    return cleaned


def parse_local_show_date(starts_at: str | None) -> date | None:
    if not starts_at:
        return None
    raw = str(starts_at).strip()
    try:
        if "T" in raw:
            if raw.endswith("Z") or "+" in raw[10:] or (len(raw) > 19 and "-" in raw[19:]):
                dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
                return dt.astimezone(PARIS_TZ).date()
            return date.fromisoformat(raw[:10])
        return date.fromisoformat(raw[:10])
    except ValueError:
        return None


@dataclass
class DailyShowtimeAggregate:
    tmdb_id: int | None
    normalized_title: str
    year: int | None
    show_date: date
    seances: int = 0
    cinema_ids: set[str] = field(default_factory=set)

    @property
    def salles(self) -> int:
        return len(self.cinema_ids)


class ApiCinemaClient:
    """HTTP client for `api-cinema.com` v1 showtimes (global FR daily sweep with cursor pagination)."""

    def __init__(
        self,
        api_key: str,
        *,
        base_url: str = API_CINEMA_BASE,
        http_client: httpx.AsyncClient | None = None,
    ) -> None:
        self.api_key = api_key.strip()
        self.base_url = base_url.rstrip("/")
        self._external_client = http_client is not None
        self._client = http_client or httpx.AsyncClient(timeout=20.0)
        self.requests_made: int = 0
        self.last_weekly_quota_remaining: int | None = None

    async def aclose(self) -> None:
        if not self._external_client:
            await self._client.aclose()

    async def fetch_fr_showtimes_for_date(
        self,
        target_date: date,
        *,
        tmdb_id: int | None = None,
        limit: int = 50,
        max_pages: int = 600,
    ) -> list[dict[str, Any]]:
        """Paginate `GET /v1/showtimes` for `country=FR` on `target_date` (Europe/Paris)."""
        if not self.api_key:
            raise RuntimeError("API_CINEMA_KEY manquante dans .env.")

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Accept": "application/json",
        }
        items: list[dict[str, Any]] = []
        cursor: str | None = None
        pages = 0
        day_iso = target_date.isoformat()

        while pages < max_pages:
            params: dict[str, Any] = {
                "country": "FR",
                "from": day_iso,
                "to": day_iso,
                "limit": min(50, max(1, int(limit))),
            }
            if tmdb_id is not None:
                params["tmdb_id"] = int(tmdb_id)
            if cursor:
                params["cursor"] = cursor

            resp = await self._client.get(
                f"{self.base_url}/v1/showtimes", headers=headers, params=params
            )
            self.requests_made += 1
            rem = resp.headers.get("x-weekly-quota-remaining")
            if rem is not None and rem.isdigit():
                self.last_weekly_quota_remaining = int(rem)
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
            cursor = str(next_cursor)

        return items


class MockApiCinemaClient:
    """Offline mock `api-cinema.com` client for pytest suites (zero network / quota usage)."""

    def __init__(self, showtimes_by_date: dict[str, list[dict[str, Any]]] | None = None) -> None:
        self.showtimes_by_date = dict(showtimes_by_date or {})
        self.requests_made = 0

    async def aclose(self) -> None:
        return None

    async def fetch_fr_showtimes_for_date(
        self,
        target_date: date,
        *,
        tmdb_id: int | None = None,
        limit: int = 50,
        max_pages: int = 600,
    ) -> list[dict[str, Any]]:
        self.requests_made += 1
        rows = list(self.showtimes_by_date.get(target_date.isoformat(), []))
        if tmdb_id is not None:
            rows = [
                r for r in rows if int((r.get("movie") or {}).get("tmdbId") or 0) == int(tmdb_id)
            ]
        return rows


def aggregate_showtimes_for_date(
    raw_showtimes: list[dict[str, Any]],
    *,
    target_date: date,
    release_date_by_tmdb: dict[int, date] | None = None,
) -> dict[tuple[int | None, str, int | None], DailyShowtimeAggregate]:
    """Filter & aggregate raw `api-cinema.com` showtimes for `target_date`.

    Rules enforced (M§2.4, RAPPORT_DONNEES_P0.md §2.2 & D5):
      - Excludes removed/cancelled showtimes (`removedAt is not None`).
      - Excludes showtimes whose local France date != `target_date`.
      - Excludes avant-premières (`show_date < film.effective_release_date`, or explicit preview flag).
      - Deduplicates showtime `id` if paginated across overlapping cursors.
      - Aggregates exact `seances` count and distinct `cinemaId` set (`salles`).
    """
    release_map = release_date_by_tmdb or {}
    seen_showtime_ids: set[str] = set()
    buckets: dict[tuple[int | None, str, int | None], DailyShowtimeAggregate] = {}

    for row in raw_showtimes:
        if not isinstance(row, dict):
            continue
        if row.get("removedAt") is not None:
            continue

        st_id = str(row.get("id") or "").strip()
        if st_id:
            if st_id in seen_showtime_ids:
                continue
            seen_showtime_ids.add(st_id)

        show_day = parse_local_show_date(row.get("startsAt"))
        if show_day != target_date:
            continue

        # Explicit preview / avant-première guard if exposed by provider
        if row.get("isPreview") is True or row.get("isAvantPremiere") is True:
            continue

        movie = row.get("movie") or {}
        raw_tid = movie.get("tmdbId")
        try:
            tmdb_id = int(raw_tid) if raw_tid is not None and int(raw_tid) > 0 else None
        except (TypeError, ValueError):
            tmdb_id = None

        # Strict avant-première exclusion: before official release date -> ignore
        if tmdb_id is not None and tmdb_id in release_map:
            if show_day < release_map[tmdb_id]:
                continue

        norm_title = normalize_match_title(
            movie.get("title") or movie.get("rawTitle") or movie.get("originalTitle")
        )
        raw_year = movie.get("year")
        try:
            year = int(raw_year) if raw_year is not None else None
        except (TypeError, ValueError):
            year = None

        key = (tmdb_id, norm_title if tmdb_id is None else "", year if tmdb_id is None else None)
        agg = buckets.get(key)
        if agg is None:
            agg = DailyShowtimeAggregate(
                tmdb_id=tmdb_id,
                normalized_title=norm_title,
                year=year,
                show_date=target_date,
            )
            buckets[key] = agg

        agg.seances += 1
        cinema_id = str(
            row.get("cinemaId")
            or ((row.get("cinema") or {}).get("id") if isinstance(row.get("cinema"), dict) else "")
            or ""
        ).strip()
        if cinema_id:
            agg.cinema_ids.add(cinema_id)

    return buckets


def cinema_week_bounds(target_date: date) -> tuple[str, date, date]:
    """Return `(week_key, wednesday_start, tuesday_end)` for any date in France cinema calendar."""
    days_since_wed = (target_date.weekday() - 2) % 7
    wed = target_date - timedelta(days=days_since_wed)
    tue = wed + timedelta(days=6)
    iso_year, iso_week, _ = wed.isocalendar()
    return f"{iso_year}-W{iso_week:02d}", wed, tue


def should_run_auto_tape_report_action(
    now_utc: datetime,
    *,
    publish_mode: str = "manual",
    precompute_hour: int = 10,
    precompute_minute: int = 0,
    publish_hour: int = 15,
    publish_minute: int = 0,
) -> tuple[str, str]:
    """Decide what Tape Report action applies at `now_utc` in `Europe/Paris` (E5-S7).

    Returns `(action, previous_week_key)` where `action` is one of:
      - `"skip_manual"`
      - `"wait"` (outside Wednesday precompute/publish window)
      - `"precompute"` (Wednesday >= precompute_hour and < 15:00 Paris)
      - `"publish"` (Wednesday >= 15:00 Paris — or later in the week if missed, idempotent)
    """
    now_paris = now_utc.astimezone(PARIS_TZ)
    curr_wk, curr_wed, _ = cinema_week_bounds(now_paris.date())
    prev_wed = curr_wed - timedelta(days=7)
    prev_wk, _, _ = cinema_week_bounds(prev_wed)

    if str(publish_mode or "manual").strip().lower() != "auto":
        return "skip_manual", prev_wk

    # Wednesday is weekday == 2
    if now_paris.weekday() == 2:
        hhmm = (now_paris.hour, now_paris.minute)
        if hhmm >= (publish_hour, publish_minute):
            return "publish", prev_wk
        if hhmm >= (precompute_hour, precompute_minute):
            return "precompute", prev_wk
        return "wait", prev_wk

    # Thu..Tue: if previous week's Tape Report was missed (e.g. downtime), allow idempotent catch-up publish
    return "publish", prev_wk
