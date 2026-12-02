"""Unified CLI for MemeMasters Fantasy Box-Office data pipeline & background worker.

Obsolete YouTube Shorts curation commands (AI Jury benchmark, harvester, 9:16 verifier,
Phase 0 calibration, Lost Media maintenance) were archived in `archive/shorts/pipeline/`
during Lot 0 of the Fantasy Box-Office pivot (see tag `shorts-final`).

`youtube_client.py` is kept and reused to fetch official French trailer views for the
hype/expectation rarity signal (Manifeste §3.2).
"""

from __future__ import annotations

import asyncio
import json

import typer
from rich.console import Console
from sqlalchemy import text

from mememasters_pipeline.config import get_pipeline_settings
from mememasters_pipeline.db import create_pipeline_engine, create_session_factory
from mememasters_pipeline.youtube_client import MockYouTubeClient, YouTubeClient

app = typer.Typer(help="MemeMasters Fantasy Box-Office Data Pipeline & Worker CLI")
console = Console()


@app.command("trailer-stats")
def cmd_trailer_stats(
    video_ids: list[str] = typer.Argument(..., help="One or more YouTube trailer video IDs"),
    offline: bool = typer.Option(
        False, "--offline", help="Use MockYouTubeClient instead of live YouTube Data API"
    ),
) -> None:
    """Fetch YouTube trailer statistics (views, likes, duration) for rarity hype scoring."""
    settings = get_pipeline_settings()
    use_offline = offline or not bool(settings.YOUTUBE_API_KEY)

    async def _run() -> dict[str, dict]:
        yt = MockYouTubeClient() if use_offline else YouTubeClient(api_key=settings.YOUTUBE_API_KEY)
        try:
            videos = await yt.get_videos_batch(video_ids)
            return {
                vid: {
                    "title": meta.title,
                    "view_count": meta.view_count,
                    "like_count": meta.like_count,
                    "duration_sec": meta.duration_sec,
                    "embeddable": meta.embeddable,
                }
                for vid, meta in videos.items()
            }
        finally:
            await yt.aclose()

    result = asyncio.run(_run())
    console.print_json(json.dumps(result, indent=2))


@app.command("worker")
def cmd_worker() -> None:
    """Long-running worker container (dispatches scheduled pushes; Lot 1 adds cinema pool jobs)."""
    console.print("[cyan][pipeline] Fantasy Box-Office worker started.[/cyan]")

    async def _loop() -> None:
        engine = create_pipeline_engine()
        factory = create_session_factory(engine)
        try:
            while True:
                try:
                    async with factory() as session:
                        # Dispatch any deferred Tape Report pushes whose window arrived
                        await session.execute(
                            text(
                                """
                                UPDATE push_notifications
                                SET status = 'sent', sent_at = NOW()
                                WHERE status = 'queued' AND scheduled_for <= NOW()
                                """
                            )
                        )
                        await session.commit()
                except Exception as exc:  # pragma: no cover - defensive worker loop
                    console.print(f"[red][pipeline] Worker tick error: {exc}[/red]")
                await asyncio.sleep(60)
        finally:
            await engine.dispose()

    asyncio.run(_loop())


if __name__ == "__main__":
    app()
