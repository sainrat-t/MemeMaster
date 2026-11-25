"""Unified CLI for MemeMasters Curation, AI Jury Benchmark, Phase 0 Calibration & Maintenance Worker."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path

import typer
from rich.console import Console
from rich.table import Table
from sqlalchemy import text

from mememasters_pipeline.ai_jury import BENCHMARK_MODEL_ORDER, GeminiAIJury, MockAIJury
from mememasters_pipeline.benchmark import run_benchmark_sequence
from mememasters_pipeline.config import get_pipeline_settings
from mememasters_pipeline.db import create_pipeline_engine, create_session_factory
from mememasters_pipeline.harvester import (
    harvest_curated_channels,
    process_queued_submissions,
    sync_seed_channels,
)
from mememasters_pipeline.maintenance_worker import run_weekly_maintenance
from mememasters_pipeline.phase0_calibration import run_phase0_calibration_from_db
from mememasters_pipeline.shorts_verifier import MockShortsVerifier, ShortsVerifier
from mememasters_pipeline.youtube_client import MockYouTubeClient, YouTubeClient

app = typer.Typer(help="MemeMasters Curation, Benchmark & Maintenance Pipeline CLI")
console = Console()

DATA_DIR = Path(__file__).resolve().parents[2] / "data"


@app.command("sync-seed-channels")
def cmd_sync_seed_channels(
    file: Path = typer.Option(
        DATA_DIR / "seed_channels.json",
        help="Path to seed channels JSON or CSV file",
    ),
) -> None:
    """Sync curated seed creator channels into PostgreSQL curated_channels."""

    async def _run() -> int:
        engine = create_pipeline_engine()
        factory = create_session_factory(engine)
        try:
            async with factory() as session:
                return await sync_seed_channels(session, file)
        finally:
            await engine.dispose()

    count = asyncio.run(_run())
    console.print(f"[green]Synced {count} curated creator channels from {file}.[/green]")


@app.command("verify-short")
def cmd_verify_short(video_id: str) -> None:
    """Verify if a YouTube video ID is a genuine 9:16 Short via HTTP HEAD /shorts/{id}."""

    async def _run():
        verifier = ShortsVerifier()
        try:
            return await verifier.check_short(video_id)
        finally:
            await verifier.aclose()

    res = asyncio.run(_run())
    console.print_json(
        json.dumps(
            {
                "video_id": res.video_id,
                "is_valid_short": res.is_valid_short,
                "status_code": res.status_code,
                "location": res.location,
                "error": res.error,
            }
        )
    )


@app.command("benchmark")
def cmd_benchmark(
    sample: Path = typer.Option(
        DATA_DIR / "benchmark_sample.json",
        help="Labeled JSON sample for AI Jury benchmark",
    ),
    offline: bool = typer.Option(
        False,
        "--offline",
        help="Run with offline heuristic evaluator (auto-enabled if GEMINI_API_KEY is empty)",
    ),
    run_all: bool = typer.Option(
        False,
        "--run-all",
        help="Run all models instead of stopping at the first model passing thresholds",
    ),
    delay_ms: int = typer.Option(
        0,
        "--delay-ms",
        help="Optional delay between live API calls in milliseconds (useful for Free Tier RPM limits)",
    ),
    models: str | None = typer.Option(
        None,
        "--models",
        help="Optional comma-separated model progression override (default: 2.5-flash-lite,3.5-flash-lite,3.8-flash)",
    ),
    output_dir: Path | None = typer.Option(None, help="Directory to export JSON & Markdown reports"),
) -> None:
    """
    Run the AI Jury benchmark in strict SPEC_V1 order:
      gemini-2.5-flash-lite -> gemini-3.5-flash-lite -> gemini-3.8-flash
    """
    settings = get_pipeline_settings()
    use_offline = offline or not bool(settings.GEMINI_API_KEY)
    out = output_dir or Path(settings.OUTPUT_DIR)
    model_order = (
        tuple(m.strip() for m in models.split(",") if m.strip())
        if models
        else BENCHMARK_MODEL_ORDER
    )

    summary = run_benchmark_sequence(
        sample_path=sample,
        models=model_order,
        offline=use_offline,
        api_key=settings.GEMINI_API_KEY,
        run_all=run_all,
        delay_ms=delay_ms,
        output_dir=out,
    )

    table = Table(title="MemeMasters AI Jury Benchmark")
    table.add_column("Round")
    table.add_column("Model")
    table.add_column("Precision")
    table.add_column("Trap Rej.")
    table.add_column("Theme Acc.")
    table.add_column("Est. $/10k")
    table.add_column("Status")

    for r in summary["rounds"]:
        if r["passed_threshold"]:
            status_label = "PASS"
        elif r.get("status") == "unavailable":
            err = r.get("error") or ""
            code = "429" if "429" in err else ("503" if "503" in err else ("404" if "404" in err else "ERR"))
            status_label = f"ERR ({code})"
        else:
            status_label = "FAIL"
        table.add_row(
            str(r["round_index"]),
            r["model"],
            f"{r['precision']*100:.1f}%",
            f"{r['trap_rejection_rate']*100:.1f}%",
            f"{r['theme_accuracy']*100:.1f}%",
            f"${r['projected_cost_10k_usd']:.2f}",
            status_label,
        )

    console.print(table)
    console.print(
        f"[bold cyan]Recommended GEMINI_MODEL:[/bold cyan] {summary['selected_model']} "
        f"(reports saved to {out})"
    )


@app.command("harvest")
def cmd_harvest(
    max_channels: int = typer.Option(20, help="Max whitelisted channels to harvest"),
    videos_per_channel: int = typer.Option(10, help="Max recent videos per channel"),
    auto_activate: bool = typer.Option(
        False, "--auto-activate", help="Auto-activate Shorts scoring >= GEMINI_AI_AUTO_APPROVE_SCORE"
    ),
    offline: bool = typer.Option(
        False, "--offline", help="Use offline mock YouTube & AI Jury (zero external API keys)"
    ),
) -> None:
    """Run the 5-stage YouTube Shorts curation pipeline."""
    settings = get_pipeline_settings()
    use_offline = offline or not bool(settings.YOUTUBE_API_KEY)

    async def _run():
        engine = create_pipeline_engine()
        factory = create_session_factory(engine)
        yt = MockYouTubeClient() if use_offline else YouTubeClient(api_key=settings.YOUTUBE_API_KEY)
        verifier = MockShortsVerifier() if use_offline else ShortsVerifier()
        jury = (
            MockAIJury(model=settings.GEMINI_MODEL)
            if (use_offline or not settings.GEMINI_API_KEY)
            else GeminiAIJury(api_key=settings.GEMINI_API_KEY, model=settings.GEMINI_MODEL)
        )
        try:
            async with factory() as session:
                return await harvest_curated_channels(
                    session,
                    youtube_client=yt,
                    shorts_verifier=verifier,
                    ai_jury=jury,
                    max_channels=max_channels,
                    videos_per_channel=videos_per_channel,
                    auto_activate=auto_activate,
                )
        finally:
            await yt.aclose()
            await verifier.aclose()
            await engine.dispose()

    stats = asyncio.run(_run())
    console.print_json(json.dumps(stats.__dict__, indent=2))


@app.command("calibrate")
def cmd_calibrate(
    output_dir: Path | None = typer.Option(None, help="Directory to export Phase 0 calibration reports"),
    active_only: bool = typer.Option(False, "--active-only", help="Only analyze active Shorts"),
) -> None:
    """Run Phase 0 statistical distribution analysis & propose calibrated rarity thresholds."""
    settings = get_pipeline_settings()
    out = output_dir or Path(settings.OUTPUT_DIR)

    async def _run():
        engine = create_pipeline_engine()
        factory = create_session_factory(engine)
        try:
            async with factory() as session:
                return await run_phase0_calibration_from_db(
                    session, output_dir=out, include_pending=not active_only
                )
        finally:
            await engine.dispose()

    report = asyncio.run(_run())
    console.print_json(json.dumps(report, indent=2))
    console.print(f"[green]Phase 0 calibration report written to {out}[/green]")


@app.command("maintain")
def cmd_maintain(
    offline: bool = typer.Option(
        False, "--offline", help="Run with mock YouTube client (no API key needed)"
    ),
) -> None:
    """Run weekly view refresh (upward-only Early Pull promotion) & Lost Media link-rot detection."""
    settings = get_pipeline_settings()
    use_offline = offline or not bool(settings.YOUTUBE_API_KEY)

    async def _run():
        engine = create_pipeline_engine()
        factory = create_session_factory(engine)
        yt = MockYouTubeClient() if use_offline else YouTubeClient(api_key=settings.YOUTUBE_API_KEY)
        try:
            async with factory() as session:
                return await run_weekly_maintenance(session, youtube_client=yt)
        finally:
            await yt.aclose()
            await engine.dispose()

    stats = asyncio.run(_run())
    console.print_json(json.dumps(stats.__dict__, indent=2))


@app.command("worker")
def cmd_worker() -> None:
    """Long-running maintenance & submission processing worker container."""
    settings = get_pipeline_settings()
    interval_sec = max(60, int(settings.PIPELINE_MAINTENANCE_CRON_HOURS * 3600))
    console.print(
        f"[cyan][pipeline] Worker started (GEMINI_MODEL={settings.GEMINI_MODEL}, "
        f"maintenance_interval={settings.PIPELINE_MAINTENANCE_CRON_HOURS}h).[/cyan]"
    )

    async def _loop() -> None:
        engine = create_pipeline_engine()
        factory = create_session_factory(engine)
        last_maintenance = 0.0
        try:
            while True:
                now_ts = asyncio.get_running_loop().time()
                if settings.YOUTUBE_API_KEY:
                    yt = YouTubeClient(api_key=settings.YOUTUBE_API_KEY)
                    verifier = ShortsVerifier()
                    jury = GeminiAIJury(
                        api_key=settings.GEMINI_API_KEY, model=settings.GEMINI_MODEL
                    )
                    try:
                        async with factory() as session:
                            sub_stats = await process_queued_submissions(
                                session,
                                youtube_client=yt,
                                shorts_verifier=verifier,
                                ai_jury=jury,
                            )
                            if sub_stats["processed"] > 0:
                                console.print(f"[pipeline] Processed submissions: {sub_stats}")

                            if (
                                settings.PIPELINE_AUTO_MAINTENANCE_ENABLED
                                and now_ts - last_maintenance >= interval_sec
                            ):
                                m_stats = await run_weekly_maintenance(session, youtube_client=yt)
                                console.print(f"[pipeline] Scheduled maintenance: {m_stats}")
                                last_maintenance = now_ts

                            # Dispatch any deferred Tape Report pushes whose 09:00 local window arrived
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
                    finally:
                        await yt.aclose()
                        await verifier.aclose()
                await asyncio.sleep(60)
        finally:
            await engine.dispose()

    asyncio.run(_loop())


if __name__ == "__main__":
    app()
