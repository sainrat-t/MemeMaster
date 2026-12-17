"""TMDB & optional MDBList client for filmarena (EPIC-01 E1-M3, M§2.3 & M§2.4).

Extracts and normalizes 100% of the immutable traits frozen at injection (M§2.3):
  - French title & tagline (fr-FR)
  - French poster priority (`include_image_language=fr,null`, w500)
  - 1 single origin country (first entry in `origin_country`)
  - 2 first genres only (mapped to 3-letter codes)
  - 3 top-billed actors (`credits.cast[:3]`)
  - All directors (`credits.crew` with `job == 'Director'`)
  - Runtime in minutes
  - French age certification (`TP`, `-12`, `-16`, `-18` or `None` — NEVER defaults to `TP`)
  - Original language ISO code
  - French theatrical release date (`release_dates` FR)
  - YouTube trailer key (French Trailer prioritized)
  - Optional MDBList Critic Score / 100 averaged ONLY across present sources (M§2.4)
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

import httpx

from app.core.config import get_settings
from app.core.constants import TMDB_GENRE_ID_TO_CODE

TMDB_API_BASE = "https://api.themoviedb.org/3"
TMDB_IMAGE_BASE_W500 = "https://image.tmdb.org/t/p/w500"
MDBLIST_API_BASE = "https://api.mdblist.com"

TMDB_TV_MOVIE_GENRE_ID = 10770

NON_FILM_NOTE_EXCLUDE_RE = re.compile(
    r"(re-?release|ressortie|restor|anniversar|festival|avant-premi|op[eé]ra|ballet|concert|"
    r"th[eé][aâ]tre|com[eé]die-fran|r[eé]trospective|diffus[eé] avant|prolongation|"
    r"institut lumi|cinema club|royal opera|met opera|bolshoi|national theatre)",
    re.I,
)
NON_FILM_TITLE_EXCLUDE_RE = re.compile(
    r"(metropolitan opera|royal opera|royal ballet|bolshoi ballet|com[eé]die-fran[cç]aise|"
    r"national theatre live|in concert|world tour|live at |live in |live from |cin[eé]-concert)",
    re.I,
)
NON_FILM_KEYWORD_EXCLUDE: frozenset[str] = frozenset(
    {
        "concert film",
        "live concert",
        "opera",
        "ballet",
        "stage play",
        "recorded live",
        "filmed theater",
        "stand-up comedy",
        "short film",
        "music concert",
        "live performance",
    }
)


@dataclass(frozen=True)
class TmdbFilmTraits:
    tmdb_id: int
    title: str
    original_title: str | None
    tagline: str | None
    poster_path: str | None
    trailer_youtube_key: str | None
    origin_country: str | None
    genres: list[str]
    cast: list[str]
    directors: list[str]
    runtime_minutes: int | None
    certification_fr: str | None
    original_language: str | None
    release_date: date | None
    tmdb_popularity: float | None
    tmdb_vote_average: float | None
    raw_snapshot: dict[str, Any]


def normalize_fr_certification(raw_cert: str | None) -> str | None:
    """Normalize French visa (`TP`, `-12`, `-16`, `-18` or None). Never defaults missing to TP."""
    if not raw_cert:
        return None
    cleaned = str(raw_cert).strip().upper()
    if not cleaned or cleaned in {"NONE", "NULL", "N/A", "NR"}:
        return None
    if cleaned in {"U", "TP", "TOUS PUBLICS", "ALL"}:
        return "TP"
    digits = "".join(ch for ch in cleaned if ch.isdigit())
    if digits in {"12", "16", "18"}:
        return f"-{digits}"
    return None


def _parse_iso_date(value: str | None) -> date | None:
    if not value:
        return None
    raw = str(value).strip()[:10]
    try:
        return date.fromisoformat(raw)
    except ValueError:
        return None


def _pick_fr_release_and_cert(payload: dict[str, Any]) -> tuple[date | None, str | None]:
    """Extract French theatrical release date (types 3/2 preferred) and French certification."""
    release_dates_block = payload.get("release_dates") or {}
    results = release_dates_block.get("results") or []
    fr_entry = next(
        (r for r in results if str(r.get("iso_3166_1") or "").upper() == "FR"),
        None,
    )
    fr_date: date | None = None
    fr_cert: str | None = None

    if fr_entry and isinstance(fr_entry.get("release_dates"), list):
        entries = fr_entry["release_dates"]
        # Priority: theatrical (3) -> limited theatrical (2) -> premiere (1) -> any
        priority_order = {3: 0, 2: 1, 1: 2}
        sorted_entries = sorted(
            entries,
            key=lambda e: (
                priority_order.get(int(e.get("type") or 99), 10),
                str(e.get("release_date") or "9999-12-31"),
            ),
        )
        for entry in sorted_entries:
            if fr_date is None:
                parsed = _parse_iso_date(entry.get("release_date"))
                if parsed is not None:
                    fr_date = parsed
            if fr_cert is None:
                norm_cert = normalize_fr_certification(entry.get("certification"))
                if norm_cert is not None:
                    fr_cert = norm_cert

    if fr_date is None:
        fr_date = _parse_iso_date(payload.get("release_date"))

    return fr_date, fr_cert


def _pick_fr_poster_url(payload: dict[str, Any]) -> str | None:
    """Pick French poster first (`include_image_language=fr,null`), then language-neutral, then default."""
    images = payload.get("images") or {}
    posters = images.get("posters") if isinstance(images, dict) else None
    chosen_path: str | None = None

    if isinstance(posters, list) and posters:
        fr_posters = [p for p in posters if str(p.get("iso_639_1") or "").lower() == "fr"]
        null_posters = [p for p in posters if not p.get("iso_639_1")]
        candidates = fr_posters or null_posters or posters
        candidates.sort(
            key=lambda p: (
                int(p.get("vote_count") or 0),
                float(p.get("vote_average") or 0.0),
                int(p.get("width") or 0),
            ),
            reverse=True,
        )
        chosen_path = candidates[0].get("file_path")

    if not chosen_path:
        chosen_path = payload.get("poster_path")

    if not chosen_path:
        return None
    raw = str(chosen_path).strip()
    if raw.startswith("http://") or raw.startswith("https://"):
        return raw
    if not raw.startswith("/"):
        raw = f"/{raw}"
    return f"{TMDB_IMAGE_BASE_W500}{raw}"


def _pick_trailer_youtube_key(payload: dict[str, Any]) -> str | None:
    videos = payload.get("videos") or {}
    results = videos.get("results") if isinstance(videos, dict) else None
    if not isinstance(results, list) or not results:
        return None

    yt = [
        v
        for v in results
        if str(v.get("site") or "").lower() == "youtube" and str(v.get("key") or "").strip()
    ]
    if not yt:
        return None

    def _score(v: dict[str, Any]) -> tuple[int, int, int, str]:
        lang = str(v.get("iso_639_1") or "").lower()
        vtype = str(v.get("type") or "").lower()
        official = 1 if v.get("official") else 0
        lang_score = 2 if lang == "fr" else (1 if lang == "en" else 0)
        type_score = 2 if vtype == "trailer" else (1 if vtype == "teaser" else 0)
        return (lang_score, type_score, official, str(v.get("published_at") or ""))

    yt.sort(key=_score, reverse=True)
    return str(yt[0]["key"]).strip()


def extract_tmdb_traits(payload: dict[str, Any]) -> TmdbFilmTraits:
    """Deterministically normalize a TMDB `/movie/{id}` payload into M§2.3 frozen traits."""
    tmdb_id = int(payload["id"])
    title = str(payload.get("title") or payload.get("original_title") or f"Film #{tmdb_id}").strip()
    original_title = (str(payload.get("original_title") or "").strip() or None)
    tagline = (str(payload.get("tagline") or "").strip() or None)

    # 1 single country = first listed in origin_country (fallback production_countries[0])
    origin_country: str | None = None
    raw_origins = payload.get("origin_country")
    if isinstance(raw_origins, list) and raw_origins:
        first_c = str(raw_origins[0] or "").strip().upper()
        if first_c:
            origin_country = first_c[:2]
    if origin_country is None:
        prod_countries = payload.get("production_countries")
        if isinstance(prod_countries, list) and prod_countries:
            first_iso = str(prod_countries[0].get("iso_3166_1") or "").strip().upper()
            if first_iso:
                origin_country = first_iso[:2]

    # 2 first genres only
    genres: list[str] = []
    for g in payload.get("genres") or []:
        gid = g.get("id") if isinstance(g, dict) else g
        try:
            code = TMDB_GENRE_ID_TO_CODE.get(int(gid))
        except (TypeError, ValueError):
            code = None
        if code and code not in genres:
            genres.append(code)
        if len(genres) >= 2:
            break

    # 3 top-billed cast roles
    credits_block = payload.get("credits") or {}
    raw_cast = credits_block.get("cast") if isinstance(credits_block, dict) else []
    sorted_cast = sorted(
        (c for c in (raw_cast or []) if isinstance(c, dict) and str(c.get("name") or "").strip()),
        key=lambda c: int(c.get("order") if c.get("order") is not None else 9999),
    )
    cast: list[str] = []
    for member in sorted_cast:
        name = str(member["name"]).strip()
        if name and name not in cast:
            cast.append(name)
        if len(cast) >= 3:
            break

    # All directors (`job == 'Director'`)
    raw_crew = credits_block.get("crew") if isinstance(credits_block, dict) else []
    directors: list[str] = []
    for member in raw_crew or []:
        if not isinstance(member, dict):
            continue
        if str(member.get("job") or "").strip().lower() != "director":
            continue
        name = str(member.get("name") or "").strip()
        if name and name not in directors:
            directors.append(name)

    runtime_raw = payload.get("runtime")
    try:
        runtime_minutes = int(runtime_raw) if runtime_raw and int(runtime_raw) > 0 else None
    except (TypeError, ValueError):
        runtime_minutes = None

    original_language = (str(payload.get("original_language") or "").strip().lower() or None)
    release_date, certification_fr = _pick_fr_release_and_cert(payload)
    poster_path = _pick_fr_poster_url(payload)
    trailer_youtube_key = _pick_trailer_youtube_key(payload)

    pop_raw = payload.get("popularity")
    vote_raw = payload.get("vote_average")
    tmdb_popularity = float(pop_raw) if pop_raw is not None else None
    tmdb_vote_average = float(vote_raw) if vote_raw is not None else None

    raw_snapshot = {
        "tmdb_id": tmdb_id,
        "title": title,
        "original_title": original_title,
        "origin_country": origin_country,
        "genres": genres,
        "cast": cast,
        "directors": directors,
        "runtime_minutes": runtime_minutes,
        "certification_fr": certification_fr,
        "original_language": original_language,
        "tagline": tagline,
        "poster_path": poster_path,
        "trailer_youtube_key": trailer_youtube_key,
        "release_date": release_date.isoformat() if release_date else None,
        "tmdb_popularity": tmdb_popularity,
        "tmdb_vote_average": tmdb_vote_average,
    }

    return TmdbFilmTraits(
        tmdb_id=tmdb_id,
        title=title,
        original_title=original_title,
        tagline=tagline,
        poster_path=poster_path,
        trailer_youtube_key=trailer_youtube_key,
        origin_country=origin_country,
        genres=genres,
        cast=cast,
        directors=directors,
        runtime_minutes=runtime_minutes,
        certification_fr=certification_fr,
        original_language=original_language,
        release_date=release_date,
        tmdb_popularity=tmdb_popularity,
        tmdb_vote_average=tmdb_vote_average,
        raw_snapshot=raw_snapshot,
    )


def _tmdb_auth_headers_and_params(extra: dict[str, Any] | None = None) -> tuple[dict[str, str], dict[str, Any]]:
    settings = get_settings()
    token = (settings.TMDB_READ_ACCESS_TOKEN or "").strip()
    api_key = (settings.TMDB_API_KEY or "").strip()
    if not token and not api_key:
        raise RuntimeError(
            "Clé TMDB manquante : renseigne TMDB_API_KEY ou TMDB_READ_ACCESS_TOKEN dans .env."
        )
    headers: dict[str, str] = {"Accept": "application/json"}
    params: dict[str, Any] = dict(extra or {})
    if token:
        headers["Authorization"] = f"Bearer {token}"
    else:
        params["api_key"] = api_key
    return headers, params


def extract_fr_release_entries(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Return normalized FR release_dates entries from a TMDB movie detail payload."""
    release_dates_block = payload.get("release_dates") or {}
    results = release_dates_block.get("results") or []
    fr_entry = next(
        (r for r in results if str(r.get("iso_3166_1") or "").upper() == "FR"),
        None,
    )
    if not fr_entry or not isinstance(fr_entry.get("release_dates"), list):
        return []
    out: list[dict[str, Any]] = []
    for entry in fr_entry["release_dates"]:
        if not isinstance(entry, dict):
            continue
        parsed = _parse_iso_date(entry.get("release_date"))
        out.append(
            {
                "date": parsed,
                "type": int(entry.get("type") or 0),
                "certification": str(entry.get("certification") or "").strip(),
                "note": str(entry.get("note") or "").strip(),
            }
        )
    return out


def extract_fr_trailer_candidates(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Extract French YouTube Trailer/Teaser candidates from TMDB movie payload (M§3.2)."""
    videos = payload.get("videos") or {}
    results = videos.get("results") if isinstance(videos, dict) else None
    if not isinstance(results, list):
        return []
    out: list[dict[str, Any]] = []
    seen_keys: set[str] = set()
    for v in results:
        if not isinstance(v, dict):
            continue
        if str(v.get("site") or "").lower() != "youtube":
            continue
        key = str(v.get("key") or "").strip()
        if not key or key in seen_keys:
            continue
        lang = str(v.get("iso_639_1") or "").lower()
        vtype = str(v.get("type") or "").strip()
        if lang != "fr" or vtype.lower() not in {"trailer", "teaser"}:
            continue
        seen_keys.add(key)
        out.append(
            {
                "key": key,
                "type": vtype,
                "official": bool(v.get("official")),
                "name": str(v.get("name") or "").strip(),
                "published_at": str(v.get("published_at") or "").strip(),
            }
        )
    return out


def evaluate_non_film_filter(
    payload: dict[str, Any],
    target_wednesday: date,
    *,
    filter_cfg: dict[str, Any] | None = None,
) -> tuple[bool, list[str], bool]:
    """Evaluate validated P0 non-film filter rules R1..R7 (RAPPORT_DONNEES_P0.md §3.3).

    Returns `(is_valid, exclusion_reasons, needs_review)`.
    """
    cfg = filter_cfg or {}
    min_runtime = int(cfg.get("min_runtime_minutes", 60))
    require_type_3 = bool(cfg.get("require_theatrical_type_3", True))
    prior_fr_days = int(cfg.get("prior_fr_release_days", 90))
    max_world_age_days = int(cfg.get("max_world_age_days", 1460))
    exclude_tv_movies = bool(cfg.get("exclude_tv_movies", True))
    window_before = max(0, int(cfg.get("release_window_days_before", 0)))

    window_start = target_wednesday - timedelta(days=window_before)
    window_end = target_wednesday

    reasons: list[str] = []
    needs_review = False

    fr_entries = extract_fr_release_entries(payload)
    in_window = [
        e for e in fr_entries if e["date"] is not None and window_start <= e["date"] <= window_end
    ]

    # R1: National theatrical release (type == 3) in target window
    if require_type_3:
        if not any(e["type"] == 3 for e in in_window):
            reasons.append("R1:not_theatrical_type_3")
    else:
        if not any(e["type"] in (2, 3) for e in in_window):
            reasons.append("R1:no_theatrical_release")

    # R2: Minimum runtime >= 60 min (missing runtime -> keep & flag needs_review)
    raw_rt = payload.get("runtime")
    try:
        rt_val = int(raw_rt) if raw_rt is not None and int(raw_rt) > 0 else None
    except (TypeError, ValueError):
        rt_val = None
    if rt_val is None:
        needs_review = True
    elif rt_val < min_runtime:
        reasons.append(f"R2:runtime_under_{min_runtime}m({rt_val}m)")

    # R3: No prior FR theatrical release > prior_fr_days earlier (reprises / ressorties)
    prior_fr = [
        e
        for e in fr_entries
        if e["type"] in (2, 3)
        and e["date"] is not None
        and (window_start - e["date"]).days > prior_fr_days
    ]
    if prior_fr:
        earliest = min(e["date"] for e in prior_fr if e["date"] is not None)
        reasons.append(f"R3:prior_fr_release({earliest.isoformat()})")

    # R4: Exclude reprise / festival / event / captation notes on target release entries
    notes_blob = " | ".join(e["note"] for e in in_window if e["note"])
    if notes_blob and NON_FILM_NOTE_EXCLUDE_RE.search(notes_blob):
        reasons.append("R4:note_event_or_reprise")

    # R5: Captations (opera, ballet, concert, filmed theater, short film) via keywords or title
    kw_block = payload.get("keywords") or {}
    raw_kws = kw_block.get("keywords") if isinstance(kw_block, dict) else (kw_block if isinstance(kw_block, list) else [])
    kw_names = {
        str(k.get("name") if isinstance(k, dict) else k).strip().lower()
        for k in (raw_kws or [])
        if (k.get("name") if isinstance(k, dict) else k)
    }
    hit_kws = sorted(kw_names & NON_FILM_KEYWORD_EXCLUDE)
    if hit_kws:
        reasons.append(f"R5:keyword({','.join(hit_kws)})")

    title_blob = f"{payload.get('title') or ''} {payload.get('original_title') or ''}"
    if NON_FILM_TITLE_EXCLUDE_RE.search(title_blob):
        reasons.append("R5:title_captation")

    # R6: Exclude TV Movie genre (10770)
    if exclude_tv_movies:
        genre_ids: set[int] = set()
        for g in payload.get("genres") or []:
            gid = g.get("id") if isinstance(g, dict) else g
            try:
                genre_ids.add(int(gid))
            except (TypeError, ValueError):
                pass
        for gid in payload.get("genre_ids") or []:
            try:
                genre_ids.add(int(gid))
            except (TypeError, ValueError):
                pass
        if TMDB_TV_MOVIE_GENRE_ID in genre_ids:
            reasons.append("R6:genre_tv_movie")

    # R7: Old world release (> 4 years before FR target date -> heritage / reprise without FR history)
    world_date = _parse_iso_date(payload.get("release_date"))
    if world_date is not None and (target_wednesday - world_date).days > max_world_age_days:
        reasons.append(f"R7:old_world_release({world_date.year})")

    return (len(reasons) == 0), reasons, needs_review


async def discover_tmdb_fr_releases(
    target_wednesday: date,
    *,
    window_days_before: int = 0,
    include_limited_type_2: bool = False,
    max_pages: int = 5,
    http_client: httpx.AsyncClient | None = None,
) -> list[dict[str, Any]]:
    """Discover French theatrical releases for `target_wednesday` via TMDB `/discover/movie`."""
    date_gte = (target_wednesday - timedelta(days=max(0, int(window_days_before)))).isoformat()
    date_lte = target_wednesday.isoformat()
    release_type = "2|3" if include_limited_type_2 else "3"

    items: list[dict[str, Any]] = []
    seen: set[int] = set()
    own_client = http_client is None
    client = http_client or httpx.AsyncClient(timeout=15.0)
    try:
        for page in range(1, max_pages + 1):
            headers, params = _tmdb_auth_headers_and_params(
                {
                    "language": "fr-FR",
                    "region": "FR",
                    "release_date.gte": date_gte,
                    "release_date.lte": date_lte,
                    "with_release_type": release_type,
                    "sort_by": "popularity.desc",
                    "page": page,
                }
            )
            resp = await client.get(f"{TMDB_API_BASE}/discover/movie", headers=headers, params=params)
            resp.raise_for_status()
            payload = resp.json()
            for row in payload.get("results") or []:
                tid = int(row.get("id") or 0)
                if tid > 0 and tid not in seen:
                    seen.add(tid)
                    items.append(row)
            if page >= int(payload.get("total_pages") or 1):
                break
    finally:
        if own_client:
            await client.aclose()
    return items


async def fetch_tmdb_movie(
    tmdb_id: int,
    *,
    http_client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """Fetch full French movie payload from TMDB API v3 using configured token or key."""
    headers, params = _tmdb_auth_headers_and_params(
        {
            "language": "fr-FR",
            "append_to_response": "credits,release_dates,images,videos,keywords",
            "include_image_language": "fr,null",
            "include_video_language": "fr,en,null",
        }
    )

    url = f"{TMDB_API_BASE}/movie/{int(tmdb_id)}"
    own_client = http_client is None
    client = http_client or httpx.AsyncClient(timeout=15.0)
    try:
        resp = await client.get(url, headers=headers, params=params)
        if resp.status_code == 404:
            raise LookupError(f"Film TMDB #{tmdb_id} introuvable.")
        resp.raise_for_status()
        return resp.json()
    finally:
        if own_client:
            await client.aclose()


def compute_mdblist_critic_score(
    payload: dict[str, Any],
    *,
    min_votes: int = 5,
) -> int | None:
    """Compute M§2.4 Critic Score / 100 averaged ONLY across present sources (Letterboxd, RT, TMDB).

    Ignores sources with fewer than `min_votes` votes when `votes` is present (prevents 1-vote 100/100 bias).
    """
    ratings = payload.get("ratings")
    if not isinstance(ratings, list):
        return None
    normalized_scores: list[float] = []
    for entry in ratings:
        if not isinstance(entry, dict):
            continue
        source = str(entry.get("source") or "").strip().lower()
        val = entry.get("value")
        score = entry.get("score")
        votes = entry.get("votes")
        if source not in {"letterboxd", "tomatoes", "tmdb"}:
            continue
        if votes is not None:
            try:
                if int(votes) < min_votes:
                    continue
            except (TypeError, ValueError):
                pass
        if score is not None:
            try:
                s = float(score)
                if 0 < s <= 100:
                    normalized_scores.append(s)
                    continue
            except (TypeError, ValueError):
                pass
        if val is not None:
            try:
                v = float(val)
                if source == "letterboxd" and 0 < v <= 5:
                    normalized_scores.append(v * 20.0)
                elif source == "tmdb" and 0 < v <= 10:
                    normalized_scores.append(v * 10.0)
                elif 0 < v <= 100:
                    normalized_scores.append(v)
            except (TypeError, ValueError):
                pass

    if not normalized_scores:
        return None
    return max(0, min(100, int(round(sum(normalized_scores) / len(normalized_scores)))))


async def fetch_mdblist_critic_score(
    tmdb_id: int,
    *,
    http_client: httpx.AsyncClient | None = None,
) -> int | None:
    """Fetch optional MDBList Critic Score if `MDBLIST_API_KEY` is configured."""
    settings = get_settings()
    api_key = (settings.MDBLIST_API_KEY or "").strip()
    if not api_key:
        return None
    url = f"{MDBLIST_API_BASE}/tmdb/movie/{int(tmdb_id)}"
    own_client = http_client is None
    client = http_client or httpx.AsyncClient(timeout=10.0)
    try:
        resp = await client.get(url, params={"apikey": api_key})
        if resp.status_code != 200:
            return None
        return compute_mdblist_critic_score(resp.json())
    except Exception:
        return None
    finally:
        if own_client:
            await client.aclose()
