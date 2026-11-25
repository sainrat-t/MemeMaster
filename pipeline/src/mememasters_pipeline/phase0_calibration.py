"""
Phase 0 Statistical Calibration Script (SPEC_V1 §2.3 & §7).
Analyzes view_count, like_count, and engagement_rate distributions across themes
to calibrate final rarity thresholds (Common -> Legendary) and detect theme bucket gaps.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

RARITY_ORDER = ("common", "uncommon", "rare", "super_rare", "ultra_rare", "legendary")

# Target catalog quantile cutoffs used to suggest data-driven thresholds
DEFAULT_QUANTILE_TARGETS: dict[str, float] = {
    "common": 0.00,
    "uncommon": 0.45,
    "rare": 0.72,
    "super_rare": 0.87,
    "ultra_rare": 0.95,
    "legendary": 0.985,
}


def _round_clean_threshold(value: float) -> int:
    if value <= 0:
        return 0
    if value < 100_000:
        return int(round(value / 10_000) * 10_000)
    if value < 1_000_000:
        return int(round(value / 50_000) * 50_000)
    if value < 10_000_000:
        return int(round(value / 250_000) * 250_000)
    return int(round(value / 1_000_000) * 1_000_000)


def analyze_catalog_dataframe(
    df: pd.DataFrame,
    current_thresholds: dict[str, int] | None = None,
) -> dict[str, Any]:
    if df.empty:
        return {
            "total_shorts": 0,
            "error": "No shorts available for Phase 0 calibration.",
        }

    thresholds = current_thresholds or {
        "common": 0,
        "uncommon": 500_000,
        "rare": 2_000_000,
        "super_rare": 8_000_000,
        "ultra_rare": 25_000_000,
        "legendary": 75_000_000,
    }

    views = df["view_count"].astype(float)
    likes = df["like_count"].astype(float)
    eng = df["engagement_rate"].astype(float)

    percentiles = [10, 25, 50, 75, 90, 95, 98, 99]
    global_view_pcts = {f"p{p}": int(np.percentile(views, p)) for p in percentiles}
    global_like_pcts = {f"p{p}": int(np.percentile(likes, p)) for p in percentiles}

    # Proposed calibrated thresholds rounded to clean human-readable milestones
    proposed: dict[str, int] = {"common": 0}
    prev_val = 0
    for rarity in RARITY_ORDER[1:]:
        q = DEFAULT_QUANTILE_TARGETS[rarity]
        raw_cut = float(np.quantile(views, q))
        clean_cut = max(prev_val + 50_000, _round_clean_threshold(raw_cut))
        proposed[rarity] = clean_cut
        prev_val = clean_cut

    def assign_rarity(v: float, th: dict[str, int]) -> str:
        for r in reversed(RARITY_ORDER):
            if v >= th[r]:
                return r
        return "common"

    df = df.copy()
    df["current_bucket"] = df["view_count"].apply(lambda v: assign_rarity(v, thresholds))
    df["proposed_bucket"] = df["view_count"].apply(lambda v: assign_rarity(v, proposed))

    current_dist = {r: int((df["current_bucket"] == r).sum()) for r in RARITY_ORDER}
    proposed_dist = {r: int((df["proposed_bucket"] == r).sum()) for r in RARITY_ORDER}

    per_theme: dict[str, Any] = {}
    warnings: list[str] = []
    for theme, group in df.groupby("theme"):
        t_views = group["view_count"].astype(float)
        bucket_counts = {r: int((group["proposed_bucket"] == r).sum()) for r in RARITY_ORDER}
        empty_buckets = [r for r, c in bucket_counts.items() if c < 5]
        if empty_buckets:
            warnings.append(
                f"Theme '{theme}' has fewer than 5 cards in buckets: {', '.join(empty_buckets)}"
            )
        per_theme[str(theme)] = {
            "count": int(len(group)),
            "median_views": int(np.median(t_views)),
            "p90_views": int(np.percentile(t_views, 90)),
            "mean_engagement_rate": round(float(group["engagement_rate"].mean()), 4),
            "proposed_bucket_counts": bucket_counts,
        }

    return {
        "total_shorts": int(len(df)),
        "global_stats": {
            "mean_views": int(views.mean()),
            "median_views": int(np.median(views)),
            "mean_likes": int(likes.mean()),
            "mean_engagement_rate": round(float(eng.mean()), 4),
            "view_percentiles": global_view_pcts,
            "like_percentiles": global_like_pcts,
        },
        "current_thresholds": thresholds,
        "current_distribution": current_dist,
        "proposed_thresholds": proposed,
        "proposed_distribution": proposed_dist,
        "per_theme": per_theme,
        "warnings": warnings,
    }


def render_calibration_markdown(report: dict[str, Any]) -> str:
    if report.get("total_shorts", 0) == 0:
        return "# Phase 0 Calibration Report\n\nNo Shorts found in catalog.\n"

    lines = [
        "# MemeMasters — Phase 0 Statistical Calibration Report",
        "",
        f"- **Sample Size:** `{report['total_shorts']}` Shorts",
        f"- **Median Views:** `{report['global_stats']['median_views']:,}`",
        f"- **Mean Engagement Rate:** `{report['global_stats']['mean_engagement_rate'] * 100:.2f}%`",
        "",
        "## 1. Current vs Proposed Rarity Thresholds",
        "",
        "| Rarity | Current Threshold | Current Count | Proposed Threshold | Proposed Count |",
        "| :--- | ---: | ---: | ---: | ---: |",
    ]
    for r in RARITY_ORDER:
        lines.append(
            f"| `{r}` | {report['current_thresholds'][r]:,} | {report['current_distribution'][r]} | "
            f"**{report['proposed_thresholds'][r]:,}** | {report['proposed_distribution'][r]} |"
        )

    lines.extend(
        [
            "",
            "## 2. Per-Theme Distribution",
            "",
            "| Theme | Count | Median Views | P90 Views | Avg Eng. | C / UC / R / SR / UR / L |",
            "| :--- | ---: | ---: | ---: | ---: | :--- |",
        ]
    )
    for theme, info in sorted(report["per_theme"].items()):
        bc = info["proposed_bucket_counts"]
        dist_str = " / ".join(str(bc[r]) for r in RARITY_ORDER)
        lines.append(
            f"| `{theme}` | {info['count']} | {info['median_views']:,} | "
            f"{info['p90_views']:,} | {info['mean_engagement_rate']*100:.2f}% | {dist_str} |"
        )

    if report["warnings"]:
        lines.extend(["", "## 3. Bucket Balance Warnings", ""])
        for w in report["warnings"]:
            lines.append(f"- {w}")

    lines.append("")
    return "\n".join(lines)


async def run_phase0_calibration_from_db(
    session: AsyncSession,
    output_dir: Path | None = None,
    include_pending: bool = True,
) -> dict[str, Any]:
    statuses = ("active", "pending_review") if include_pending else ("active",)
    res = await session.execute(
        text(
            """
            SELECT video_id, theme, view_count, like_count, comment_count, engagement_rate, status
            FROM shorts_catalog
            WHERE status = ANY(:statuses)
            """
        ),
        {"statuses": list(statuses)},
    )
    rows = res.mappings().all()
    df = pd.DataFrame([dict(r) for r in rows])

    th_res = await session.execute(
        text("SELECT value_json FROM game_config WHERE key = 'rarity_thresholds'")
    )
    th_row = th_res.first()
    current_thresholds = {k: int(v) for k, v in th_row[0].items()} if th_row and th_row[0] else None

    report = analyze_catalog_dataframe(df, current_thresholds=current_thresholds)
    if output_dir is not None:
        output_dir.mkdir(parents=True, exist_ok=True)
        (output_dir / "phase0_calibration.json").write_text(
            json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        (output_dir / "phase0_calibration.md").write_text(
            render_calibration_markdown(report), encoding="utf-8"
        )
    return report
