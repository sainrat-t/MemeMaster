"""YouTube Data API v3 client with strict quota tracking (playlistItems.list + videos.list)."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

ISO8601_DURATION_RE = re.compile(
    r"^PT(?:(?P<hours>\d+)H)?(?:(?P<minutes>\d+)M)?(?:(?P<seconds>\d+)S)?$"
)
FR_SPOT_EXCLUDE_RE = re.compile(
    r"(\bspot\b|tv\s*spot|\[suisse\]|\[qu[eé]bec\]|\[canada\]|\bextrait\b|\bclip\b|making\s*of|featurette)",
    re.I,
)


def parse_iso8601_duration(duration: str) -> int:
    match = ISO8601_DURATION_RE.match(duration or "")
    if not match:
        return 0
    hours = int(match.group("hours") or 0)
    minutes = int(match.group("minutes") or 0)
    seconds = int(match.group("seconds") or 0)
    return hours * 3600 + minutes * 60 + seconds


def channel_id_to_uploads_playlist(channel_id: str) -> str:
    if channel_id.startswith("UC"):
        return "UU" + channel_id[2:]
    return channel_id


@dataclass
class YouTubeVideoMetadata:
    video_id: str
    channel_id: str
    channel_title: str
    title: str
    description: str
    tags: list[str]
    published_at: datetime
    duration_sec: int
    view_count: int
    like_count: int
    comment_count: int
    privacy_status: str
    embeddable: bool
    blocked_regions: list[str] = field(default_factory=list)
    allowed_regions: list[str] | None = None
    top_comments: list[str] = field(default_factory=list)

    @property
    def engagement_rate(self) -> float:
        if self.view_count <= 0:
            return 0.0
        return self.like_count / self.view_count


@dataclass
class QuotaTracker:
    daily_limit: int = 10_000
    units_used: int = 0
    calls_by_endpoint: dict[str, int] = field(default_factory=dict)

    def record(self, endpoint: str, units: int = 1) -> None:
        self.units_used += units
        self.calls_by_endpoint[endpoint] = self.calls_by_endpoint.get(endpoint, 0) + 1

    @property
    def remaining(self) -> int:
        return max(0, self.daily_limit - self.units_used)


class YouTubeClient:
    """Minimal-quota YouTube Data API v3 client. Never uses search.list (100u)."""

    BASE_URL = "https://www.googleapis.com/youtube/v3"

    def __init__(
        self,
        api_key: str,
        http_client: httpx.AsyncClient | None = None,
        quota_tracker: QuotaTracker | None = None,
    ) -> None:
        self.api_key = api_key
        self._external_client = http_client is not None
        self._client = http_client or httpx.AsyncClient(timeout=20.0)
        self.quota = quota_tracker or QuotaTracker()

    async def aclose(self) -> None:
        if not self._external_client:
            await self._client.aclose()

    async def list_playlist_video_ids(
        self,
        uploads_playlist_id: str,
        max_results: int = 50,
        max_pages: int = 1,
    ) -> list[str]:
        """Cost: 1 unit per page of up to 50 videos."""
        video_ids: list[str] = []
        page_token: str | None = None
        pages = 0

        while pages < max_pages:
            params: dict[str, Any] = {
                "part": "contentDetails",
                "playlistId": uploads_playlist_id,
                "maxResults": min(50, max_results),
                "key": self.api_key,
            }
            if page_token:
                params["pageToken"] = page_token

            resp = await self._client.get(f"{self.BASE_URL}/playlistItems", params=params)
            resp.raise_for_status()
            self.quota.record("playlistItems.list", 1)
            payload = resp.json()

            for item in payload.get("items", []):
                vid = item.get("contentDetails", {}).get("videoId")
                if vid:
                    video_ids.append(vid)

            page_token = payload.get("nextPageToken")
            pages += 1
            if not page_token or len(video_ids) >= max_results:
                break

        return video_ids[:max_results]

    async def get_videos_batch(
        self,
        video_ids: list[str],
        fetch_comments: bool = False,
        max_comments: int = 5,
    ) -> dict[str, YouTubeVideoMetadata]:
        """Cost: 1 unit per batch of up to 50 video IDs."""
        results: dict[str, YouTubeVideoMetadata] = {}
        unique_ids = list(dict.fromkeys(video_ids))

        for idx in range(0, len(unique_ids), 50):
            chunk = unique_ids[idx : idx + 50]
            params = {
                "part": "snippet,contentDetails,statistics,status",
                "id": ",".join(chunk),
                "key": self.api_key,
            }
            resp = await self._client.get(f"{self.BASE_URL}/videos", params=params)
            resp.raise_for_status()
            self.quota.record("videos.list", 1)
            payload = resp.json()

            for item in payload.get("items", []):
                meta = self._parse_video_item(item)
                if fetch_comments:
                    meta.top_comments = await self.get_top_comments(meta.video_id, max_comments)
                results[meta.video_id] = meta

        return results

    async def get_top_comments(self, video_id: str, max_results: int = 5) -> list[str]:
        """Optional context for AI Jury (1 unit per video)."""
        params = {
            "part": "snippet",
            "videoId": video_id,
            "order": "relevance",
            "maxResults": max_results,
            "textFormat": "plainText",
            "key": self.api_key,
        }
        try:
            resp = await self._client.get(f"{self.BASE_URL}/commentThreads", params=params)
            if resp.status_code in (403, 404):
                return []
            resp.raise_for_status()
            self.quota.record("commentThreads.list", 1)
            payload = resp.json()
            comments: list[str] = []
            for item in payload.get("items", []):
                text = (
                    item.get("snippet", {})
                    .get("topLevelComment", {})
                    .get("snippet", {})
                    .get("textDisplay", "")
                )
                if text:
                    comments.append(text[:240])
            return comments
        except httpx.HTTPError:
            return []

    @staticmethod
    def _parse_video_item(item: dict[str, Any]) -> YouTubeVideoMetadata:
        snippet = item.get("snippet", {})
        content = item.get("contentDetails", {})
        stats = item.get("statistics", {})
        status = item.get("status", {})
        region = content.get("regionRestriction", {}) or {}

        pub_raw = snippet.get("publishedAt")
        if pub_raw:
            published_at = datetime.fromisoformat(pub_raw.replace("Z", "+00:00"))
        else:
            published_at = datetime.now(timezone.utc)

        return YouTubeVideoMetadata(
            video_id=item["id"],
            channel_id=snippet.get("channelId", ""),
            channel_title=snippet.get("channelTitle", ""),
            title=snippet.get("title", ""),
            description=snippet.get("description", "")[:500],
            tags=list(snippet.get("tags", []))[:15],
            published_at=published_at,
            duration_sec=parse_iso8601_duration(content.get("duration", "")),
            view_count=int(stats.get("viewCount", 0)),
            like_count=int(stats.get("likeCount", 0)),
            comment_count=int(stats.get("commentCount", 0)),
            privacy_status=status.get("privacyStatus", "private"),
            embeddable=bool(status.get("embeddable", False)),
            blocked_regions=list(region.get("blocked", [])),
            allowed_regions=region.get("allowed"),
        )


class MockYouTubeClient:
    """Offline mock client for local demo runs and pytest suites (0 external API keys)."""

    def __init__(
        self,
        videos_by_id: dict[str, YouTubeVideoMetadata] | None = None,
        playlist_map: dict[str, list[str]] | None = None,
    ) -> None:
        self.quota = QuotaTracker()
        self.videos_by_id: dict[str, YouTubeVideoMetadata] = dict(videos_by_id or {})
        self.playlist_map: dict[str, list[str]] = dict(playlist_map or {})

    async def aclose(self) -> None:
        return None

    def register_synthetic_channel_videos(
        self,
        channel_id: str,
        channel_title: str,
        theme: str,
        count: int = 8,
    ) -> None:
        uploads_id = channel_id_to_uploads_playlist(channel_id)
        now = datetime.now(timezone.utc)
        ids: list[str] = []
        view_tiers = [150_000, 650_000, 2_800_000, 9_500_000, 31_000_000, 88_000_000, 420_000, 1_500_000]
        for i in range(count):
            vid = f"MK{channel_id[-4:].upper()}{i:04d}"[:11]
            views = view_tiers[i % len(view_tiers)]
            likes = int(views * 0.055)
            # Include 1 recent ("rising") video and 1 compilation trap for pipeline verification
            is_rising = i == count - 1
            is_trap = i == count - 2 and count >= 6
            age_days = 4 if is_rising else 25 + i * 7
            title = (
                f"Best Memes Compilation Part 2 #shorts"
                if is_trap
                else f"Original {theme.title()} Short #{i + 1} by {channel_title} #shorts #viral"
            )
            self.videos_by_id[vid] = YouTubeVideoMetadata(
                video_id=vid,
                channel_id=channel_id,
                channel_title=channel_title,
                title=title,
                description=f"Original creator clip in {theme}.",
                tags=[theme, "shorts", "original"],
                published_at=now - timedelta(days=age_days),
                duration_sec=24 + (i * 5) % 30,
                view_count=views,
                like_count=likes,
                comment_count=max(25, int(views * 0.001)),
                privacy_status="public",
                embeddable=True,
                top_comments=["Insane clip!", "Love this creator's original work."],
            )
            ids.append(vid)
        self.playlist_map[uploads_id] = ids

    async def list_playlist_video_ids(
        self,
        uploads_playlist_id: str,
        max_results: int = 50,
        max_pages: int = 1,
    ) -> list[str]:
        self.quota.record("playlistItems.list", 1)
        return self.playlist_map.get(uploads_playlist_id, [])[:max_results]

    async def get_videos_batch(
        self,
        video_ids: list[str],
        fetch_comments: bool = False,
        max_comments: int = 5,
    ) -> dict[str, YouTubeVideoMetadata]:
        self.quota.record("videos.list", max(1, (len(video_ids) + 49) // 50))
        return {vid: self.videos_by_id[vid] for vid in video_ids if vid in self.videos_by_id}


def aggregate_fr_trailer_views(
    candidates: list[dict[str, Any]],
    metadata_by_id: dict[str, YouTubeVideoMetadata],
    *,
    min_duration_sec: int = 25,
    top_n: int = 4,
) -> dict[str, Any]:
    """Aggregate official French trailer/teaser views for M§3.2 hype scoring (D3).

    - Keeps `privacy_status in {"public", "unlisted"}` and `duration_sec >= min_duration_sec`.
    - Excludes TV spots / foreign-region uploads / extraits when other videos exist.
    - Prefers `official=True` when official trailers exist.
    - Sums top `top_n` (4) highest-viewed videos (VF/VOST/Teaser).
    """
    enriched: list[dict[str, Any]] = []
    for cand in candidates:
        key = str(cand.get("key") or "").strip()
        meta = metadata_by_id.get(key)
        if meta is None:
            continue
        if str(meta.privacy_status or "").lower() not in {"public", "unlisted"}:
            continue
        enriched.append(
            {
                "key": key,
                "official": bool(cand.get("official")),
                "name": str(cand.get("name") or ""),
                "yt_title": meta.title,
                "channel": meta.channel_title,
                "duration_sec": int(meta.duration_sec),
                "view_count": int(meta.view_count),
            }
        )

    long_vids = [v for v in enriched if v["duration_sec"] >= min_duration_sec]
    non_spot = [
        v for v in long_vids if not FR_SPOT_EXCLUDE_RE.search(f"{v['name']} {v['yt_title']}")
    ]
    pool = non_spot or long_vids
    official_pool = [v for v in pool if v["official"]]
    final_pool = official_pool or pool
    final_pool.sort(key=lambda v: (v["view_count"], v["duration_sec"]), reverse=True)
    selected = final_pool[: max(1, int(top_n))]
    return {
        "yt_fr_views": sum(v["view_count"] for v in selected),
        "videos_used": [
            {
                "key": v["key"],
                "title": v["yt_title"] or v["name"],
                "channel": v["channel"],
                "views": v["view_count"],
                "duration_sec": v["duration_sec"],
                "official": v["official"],
            }
            for v in selected
        ],
    }
