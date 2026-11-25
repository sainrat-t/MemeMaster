"""Strict 9:16 YouTube Short verifier via HTTP HEAD https://www.youtube.com/shorts/{video_id}."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass

import httpx


@dataclass
class ShortCheckResult:
    video_id: str
    is_valid_short: bool
    status_code: int
    location: str | None = None
    error: str | None = None


class ShortsVerifier:
    """
    Verifies a video is a genuine 9:16 YouTube Short at 0 YouTube API quota cost:
    HEAD https://www.youtube.com/shorts/{video_id} must return HTTP 200 OK.
    Horizontal classic videos return a 303 redirect to /watch?v=...
    """

    SHORTS_URL_TEMPLATE = "https://www.youtube.com/shorts/{video_id}"

    def __init__(
        self,
        http_client: httpx.AsyncClient | None = None,
        concurrency: int = 10,
        timeout: float = 10.0,
    ) -> None:
        self._external_client = http_client is not None
        self._client = http_client or httpx.AsyncClient(
            timeout=timeout,
            follow_redirects=False,
            headers={
                "User-Agent": (
                    "Mozilla/5.0 (compatible; MemeMastersCurationBot/1.0)"
                )
            },
        )
        self._semaphore = asyncio.Semaphore(concurrency)

    async def aclose(self) -> None:
        if not self._external_client:
            await self._client.aclose()

    async def check_short(self, video_id: str) -> ShortCheckResult:
        url = self.SHORTS_URL_TEMPLATE.format(video_id=video_id)
        async with self._semaphore:
            try:
                resp = await self._client.head(url, follow_redirects=False)
                is_short = resp.status_code == 200
                return ShortCheckResult(
                    video_id=video_id,
                    is_valid_short=is_short,
                    status_code=resp.status_code,
                    location=resp.headers.get("location"),
                )
            except httpx.HTTPError as exc:
                return ShortCheckResult(
                    video_id=video_id,
                    is_valid_short=False,
                    status_code=0,
                    error=str(exc),
                )

    async def check_many(self, video_ids: list[str]) -> dict[str, ShortCheckResult]:
        tasks = [self.check_short(vid) for vid in video_ids]
        results = await asyncio.gather(*tasks)
        return {res.video_id: res for res in results}


class MockShortsVerifier:
    """Offline mock verifier for tests and local demo mode."""

    def __init__(self, non_short_ids: set[str] | None = None) -> None:
        self.non_short_ids = non_short_ids or set()

    async def aclose(self) -> None:
        return None

    async def check_short(self, video_id: str) -> ShortCheckResult:
        if video_id in self.non_short_ids:
            return ShortCheckResult(
                video_id=video_id,
                is_valid_short=False,
                status_code=303,
                location=f"https://www.youtube.com/watch?v={video_id}",
            )
        return ShortCheckResult(video_id=video_id, is_valid_short=True, status_code=200)

    async def check_many(self, video_ids: list[str]) -> dict[str, ShortCheckResult]:
        return {vid: await self.check_short(vid) for vid in video_ids}
