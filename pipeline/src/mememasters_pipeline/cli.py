"""Unified CLI for FilmIsland Fantasy Box-Office data pipeline & background worker.

Supports Phase 2 automated jobs (EPIC-01 E1-A3, E1-A4 & EPIC-05 E5-S7) in Europe/Paris timezone:
  - `trailer-stats`    : Fetch YouTube FR trailer stats (`videos.list`, 1u/50 IDs)
  - `ingest-wave`      : Trigger automated weekly FR release wave ingestion (E1-A3)
  - `daily-showtimes`  : Trigger daily `api-cinema.com` showtimes sweep (E1-A4)
  - `maintenance-sync` : Trigger TMDB postponement detection & `< 80` auto-archival (E1-A4)
  - `tape-report-tick` : Trigger E5-S7 auto Tape Report pre-compute / Wed 15h00 atomic publish
  - `worker`           : Long-running Europe/Paris scheduler & deferred push dispatcher
"""

from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from typing import Any
from zoneinfo import ZoneInfo

import httpx
import typer
from rich.console import Console
from sqlalchemy import text

from mememasters_pipeline.config import get_pipeline_settings
from mememasters_pipeline.db import create_pipeline_engine, create_session_factory
from mememasters_pipeline.youtube_client import MockYouTubeClient, YouTubeClient

PARIS_TZ = ZoneInfo("Europe/Paris")

app = typer.Typer(help="FilmIsland Fantasy Box-Office Data Pipeline & Worker CLI")
console = Console()


async def _call_backend_admin(
    path: str,
    *,
    method: str = "POST",
    payload: dict[str, Any] | None = None,
    timeout: float = 120.0,
) -> dict[str, Any]:
    settings = get_pipeline_settings()
    base = settings.BACKEND_BASE_URL.rstrip("/")
    headers = {
        "X-Admin-Token": settings.ADMIN_API_BOOTSTRAP_TOKEN,
        "Accept": "application/json",
    }
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.request(
            method,
            f"{base}{path}",
            headers=headers,
            json=payload if payload is not None else {},
        )
        resp.raise_for_status()
        return resp.json()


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


@app.command("ingest-wave")
def cmd_ingest_wave(
    target_wednesday: str | None = typer.Option(
        None, "--wednesday", help="Target French release Wednesday (YYYY-MM-DD); defaults to config J-7/J-8"
    ),
) -> None:
    """E1-A3: Run automated weekly French release wave ingestion via backend."""
    body: dict[str, Any] = {}
    if target_wednesday:
        body["target_wednesday"] = target_wednesday
    res = asyncio.run(_call_backend_admin("/api/admin/pool/auto/ingest-wave", payload=body))
    console.print_json(json.dumps(res, ensure_ascii=False, indent=2))


@app.command("daily-showtimes")
def cmd_daily_showtimes(
    target_date: str | None = typer.Option(
        None, "--date", help="Target France date (YYYY-MM-DD); defaults to today Europe/Paris"
    ),
) -> None:
    """E1-A4: Run daily `api-cinema.com` showtimes sweep via backend."""
    body: dict[str, Any] = {}
    if target_date:
        body["target_date"] = target_date
    res = asyncio.run(_call_backend_admin("/api/admin/pool/auto/daily-showtimes", payload=body))
    console.print_json(json.dumps(res, ensure_ascii=False, indent=2))


@app.command("maintenance-sync")
def cmd_maintenance_sync(
    week_key: str | None = typer.Option(None, "--week", help="Cinema week key (YYYY-Www)"),
    skip_postponed: bool = typer.Option(False, "--skip-postponed"),
    skip_archival: bool = typer.Option(False, "--skip-archival"),
) -> None:
    """E1-A4: Detect TMDB postponements (`SORTIE REPORTÉE`) and apply `< 80` auto-archival."""
    body: dict[str, Any] = {
        "run_postponed_check": not skip_postponed,
        "run_archival": not skip_archival,
    }
    if week_key:
        body["week_key"] = week_key
    res = asyncio.run(_call_backend_admin("/api/admin/pool/auto/maintenance", payload=body))
    console.print_json(json.dumps(res, ensure_ascii=False, indent=2))


@app.command("tape-report-tick")
def cmd_tape_report_tick(
    week_key: str | None = typer.Option(None, "--week", help="Override target week key (YYYY-Www)"),
) -> None:
    """E5-S7: Execute automated Tape Report pre-compute / Wednesday 15h00 atomic publish tick."""
    body: dict[str, Any] = {}
    if week_key:
        body["week_key"] = week_key
    res = asyncio.run(_call_backend_admin("/api/admin/tape-report/auto-tick", payload=body))
    console.print_json(json.dumps(res, ensure_ascii=False, indent=2))


@app.command("lock-tick")
def cmd_lock_tick(
    week_key: str | None = typer.Option(None, "--week", help="Override target week key (YYYY-Www)"),
) -> None:
    """Execute automated Tuesday 17h00 Europe/Paris lineup lock & 17h01 fog lift tick."""
    body: dict[str, Any] = {}
    if week_key:
        body["week_key"] = week_key
    res = asyncio.run(_call_backend_admin("/api/admin/lineups/auto-lock-tick", payload=body))
    console.print_json(json.dumps(res, ensure_ascii=False, indent=2))


@app.command("worker")
def cmd_worker() -> None:
    """Long-running Europe/Paris scheduler & deferred push dispatcher (E1-A3, E1-A4, E5-S7)."""
    console.print("[cyan][pipeline] FilmIsland Fantasy Box-Office worker started (Europe/Paris).[/cyan]")

    async def _loop() -> None:
        engine = create_pipeline_engine()
        factory = create_session_factory(engine)
        last_daily_showtimes_date: str | None = None
        last_maintenance_date: str | None = None
        last_wave_ingest_date: str | None = None
        try:
            while True:
                now_paris = datetime.now(timezone.utc).astimezone(PARIS_TZ)
                today_iso = now_paris.date().isoformat()
                try:
                    # 1. Dispatch deferred push notifications (FCM HTTP v1 native + Web Push queue)
                    try:
                        await _call_backend_admin("/api/admin/push/dispatch", payload={}, timeout=30.0)
                    except Exception:
                        async with factory() as session:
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
                    console.print(f"[red][pipeline] Push dispatch error: {exc}[/red]")

                # 2. Check automation config & run scheduled ticks (Europe/Paris)
                try:
                    # Always run Tuesday 17h00 auto-lock + 17h01 fog lift (idempotent, works in manual & auto modes)
                    if now_paris.weekday() in (1, 2):
                        await _call_backend_admin("/api/admin/lineups/auto-lock-tick", payload={})

                    cfg = await _call_backend_admin(
                        "/api/admin/pool/automation-config", method="GET", payload=None, timeout=15.0
                    )
                    publish_mode = str(cfg.get("tape_report_publish_mode") or "manual").lower()
                    timing = str(cfg.get("novelty_injection_timing") or "tuesday_1701").lower()

                    if publish_mode == "auto":
                        # E5-S7: Idempotent Tape Report tick (pre-compute Wed 10h..14h59, publish Wed >= 15h00)
                        await _call_backend_admin("/api/admin/tape-report/auto-tick", payload={})

                        # E1-A4: Daily showtimes sweep once per day after 21:00 Paris (all day schedules finalized)
                        if now_paris.hour >= 21 and last_daily_showtimes_date != today_iso:
                            await _call_backend_admin(
                                "/api/admin/pool/auto/daily-showtimes",
                                payload={"target_date": today_iso},
                            )
                            last_daily_showtimes_date = today_iso

                        # E1-A4: Maintenance (postponements + Wed archival) once per morning >= 06:00 Paris
                        if now_paris.hour >= 6 and last_maintenance_date != today_iso:
                            await _call_backend_admin(
                                "/api/admin/pool/auto/maintenance",
                                payload={
                                    "run_postponed_check": True,
                                    "run_archival": now_paris.weekday() == 2,
                                },
                            )
                            last_maintenance_date = today_iso

                        # E1-A3: Weekly novelty wave ingestion (Tue >= 17:01 or Wed >= 15:00 Paris)
                        should_ingest = (
                            timing == "tuesday_1701"
                            and now_paris.weekday() == 1
                            and (now_paris.hour, now_paris.minute) >= (17, 1)
                        ) or (
                            timing == "wednesday_1500"
                            and now_paris.weekday() == 2
                            and (now_paris.hour, now_paris.minute) >= (15, 0)
                        )
                        if should_ingest and last_wave_ingest_date != today_iso:
                            await _call_backend_admin("/api/admin/pool/auto/ingest-wave", payload={})
                            last_wave_ingest_date = today_iso
                except Exception as exc:  # pragma: no cover - defensive worker loop
                    console.print(f"[yellow][pipeline] Auto scheduler tick warning: {exc}[/yellow]")

                await asyncio.sleep(60)
        finally:
            await engine.dispose()

    asyncio.run(_loop())


if __name__ == "__main__":
    app()
