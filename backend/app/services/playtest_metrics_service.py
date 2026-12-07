"""Playtest #1 instrumentation, M§20 KPI aggregation, observed vs configured drop rates & config versioning (EPIC-09 E9-S1)."""

from __future__ import annotations

from collections import Counter
from datetime import date, datetime, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.constants import (
    DEFAULT_GAME_CONFIGS,
    DROPPABLE_FILM_STATUSES,
    RARITY_ORDER,
    STICKER_METADATA_BY_CODE,
)
from app.core.game_config import get_all_game_configs
from app.models.config import GameConfig
from app.models.film import AdminAuditLog, BoosterOpenLog, Film
from app.models.lineup import Lineup, LineupScore, PlaytestWeeklyMetric, WeeklyTapeReportRun
from app.services.case_service import (
    compute_effective_case_distribution,
    load_case_finishes,
    load_case_tiers,
)


def _percentile(sorted_vals: list[float], p: float) -> float | None:
    if not sorted_vals:
        return None
    if len(sorted_vals) == 1:
        return float(sorted_vals[0])
    idx = max(0, min(len(sorted_vals) - 1, int(round(p * (len(sorted_vals) - 1)))))
    return float(sorted_vals[idx])


async def get_current_config_version(session: AsyncSession) -> str:
    row = await session.get(GameConfig, "config_meta")
    if row and isinstance(row.value_json, dict):
        label = row.value_json.get("label")
        if label:
            return str(label)
        ver = row.value_json.get("version")
        if ver is not None:
            return f"v{int(ver)}"
    return str(DEFAULT_GAME_CONFIGS["config_meta"]["label"])


async def bump_config_version(
    session: AsyncSession,
    *,
    actor: str,
    updated_key: str,
    old_value: Any = None,
    new_value: Any = None,
) -> str:
    """Increment `config_meta.version` and write an audit log entry on every admin config edit (E9-S1)."""
    now = datetime.now(timezone.utc)
    meta_row = await session.get(GameConfig, "config_meta")
    if meta_row is None:
        next_ver = 2
        meta_payload = {
            "version": next_ver,
            "label": f"v{next_ver}",
            "last_updated_by": actor,
            "last_updated_key": updated_key,
            "last_updated_at": now.isoformat(),
        }
        session.add(
            GameConfig(
                key="config_meta",
                value_json=meta_payload,
                description="Auto-incremented config version metadata for scoring & playtest auditability",
            )
        )
    else:
        cur = dict(meta_row.value_json or {})
        next_ver = int(cur.get("version", 1)) + 1
        meta_payload = {
            "version": next_ver,
            "label": f"v{next_ver}",
            "last_updated_by": actor,
            "last_updated_key": updated_key,
            "last_updated_at": now.isoformat(),
        }
        meta_row.value_json = meta_payload

    session.add(
        AdminAuditLog(
            actor=actor,
            action="update_game_config",
            entity_type="game_config",
            entity_id=updated_key,
            field_name="value_json",
            old_value_json=old_value,
            new_value_json=new_value,
            notes=f"Config version -> v{next_ver}",
        )
    )
    await session.flush()
    return f"v{next_ver}"


async def compute_observed_vs_configured_drops(
    session: AsyncSession,
    *,
    since: datetime | None = None,
) -> dict[str, Any]:
    """Compare real observed drops from `booster_open_logs` against configured tables (E9-S1)."""
    configs = await get_all_game_configs(session)
    bp = configs.get("booster_probabilities") or DEFAULT_GAME_CONFIGS["booster_probabilities"]
    configured_rarities = dict(bp.get("standard_table") or {})
    tiers = await load_case_tiers(session)
    finishes = await load_case_finishes(session)
    eff_cases = compute_effective_case_distribution(tiers, finishes)
    configured_tiers: dict[str, float] = {}
    for spec, prob in eff_cases:
        t_key = str(spec.tier)
        configured_tiers[t_key] = round(configured_tiers.get(t_key, 0.0) + float(prob), 6)

    stmt = select(BoosterOpenLog)
    if since is not None:
        stmt = stmt.where(BoosterOpenLog.created_at >= since)
    logs = (await session.execute(stmt)).scalars().all()

    total_packs = len(logs)
    total_cards = 0
    rarity_counts: Counter[str] = Counter()
    case_tier_counts: Counter[str] = Counter()
    packs_with_bonus_sticker = 0
    total_bonus_stickers = 0
    sticker_counts: Counter[str] = Counter()

    for log in logs:
        pack_has_bonus = False
        for card_entry in log.results_json or []:
            if not isinstance(card_entry, dict):
                continue
            total_cards += 1
            rar = str(card_entry.get("rarity") or "common").lower()
            rarity_counts[rar] += 1
            ct = str(card_entry.get("case_tier", 0))
            case_tier_counts[ct] += 1
            card_st = card_entry.get("stickers") or []
            for st in card_st:
                code = str(st.get("id") or st.get("code") or st) if isinstance(st, dict) else str(st)
                meta = STICKER_METADATA_BY_CODE.get(code, {})
                if code == "god_pull" or meta.get("collection") == "conditional":
                    continue
                pack_has_bonus = True
                total_bonus_stickers += 1
                sticker_counts[code] += 1
        if pack_has_bonus:
            packs_with_bonus_sticker += 1

    rarity_comparison = []
    for r in RARITY_ORDER:
        obs_cnt = rarity_counts.get(r.value, 0)
        obs_rate = (obs_cnt / total_cards) if total_cards > 0 else 0.0
        cfg_rate = float(configured_rarities.get(r.value, 0.0))
        rarity_comparison.append(
            {
                "rarity": r.value,
                "observed_count": obs_cnt,
                "observed_rate": round(obs_rate, 4),
                "configured_rate": round(cfg_rate, 4),
                "delta_pp": round((obs_rate - cfg_rate) * 100.0, 2),
            }
        )

    case_tier_comparison = []
    for t_idx in range(0, 5):
        t_key = str(t_idx)
        obs_cnt = case_tier_counts.get(t_key, 0)
        obs_rate = (obs_cnt / total_cards) if total_cards > 0 else 0.0
        cfg_rate = float(configured_tiers.get(t_key, 0.0))
        t_spec = tiers.get(t_idx)
        case_tier_comparison.append(
            {
                "tier": t_idx,
                "name": t_spec.display_name if t_spec else f"Tier {t_idx}",
                "observed_count": obs_cnt,
                "observed_rate": round(obs_rate, 4),
                "configured_rate": round(cfg_rate, 4),
                "delta_pp": round((obs_rate - cfg_rate) * 100.0, 2),
            }
        )

    return {
        "total_packs_opened": total_packs,
        "total_cards_drawn": total_cards,
        "packs_with_sticker_pct": round(100.0 * packs_with_bonus_sticker / total_packs, 2)
        if total_packs > 0
        else 0.0,
        "avg_bonus_stickers_per_pack": round(total_bonus_stickers / total_packs, 3)
        if total_packs > 0
        else 0.0,
        "configured_guaranteed_stickers_per_pack": int(bp.get("guaranteed_stickers_per_pack", 1)),
        "rarities": rarity_comparison,
        "case_tiers": case_tier_comparison,
        "top_stickers": [
            {"code": code, "count": cnt} for code, cnt in sticker_counts.most_common(10)
        ],
    }


async def compute_and_store_playtest_metrics(
    session: AsyncSession,
    *,
    week_key: str,
    week_start_date: date,
    metric_used: str,
    config_version: str,
) -> PlaytestWeeklyMetric:
    """Compute and upsert M§20 + Phase 1 operational metrics for `week_key` (E9-S1)."""
    now = datetime.now(timezone.utc)

    active_pool_size = int(
        (
            await session.execute(
                select(func.count(Film.id)).where(Film.status.in_(DROPPABLE_FILM_STATUSES))
            )
        ).scalar()
        or 0
    )

    lineups = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.score))
            .where(Lineup.week_key == week_key, Lineup.status.in_(["locked", "scored"]))
        )
    ).scalars().all()

    total_lineups = len(lineups)
    auto_renewed_lineups = sum(1 for l in lineups if l.is_auto_renewed)
    active_lineups = total_lineups - auto_renewed_lineups
    auto_renewed_pct = round(100.0 * auto_renewed_lineups / total_lineups, 2) if total_lineups > 0 else 0.0

    active_scores: list[float] = []
    combo_shares: list[float] = []
    small_film_lineups = 0
    combo_counter: Counter[str] = Counter()
    scored_lineups = [l for l in lineups if l.score is not None]

    # Active vs casual gap proxy: compare top-half vs bottom-half active players by packs opened
    user_ids = list({l.user_id for l in scored_lineups})
    packs_by_user: dict[Any, int] = {}
    if user_ids:
        pack_rows = (
            await session.execute(
                select(BoosterOpenLog.user_id, func.count(BoosterOpenLog.id))
                .where(BoosterOpenLog.user_id.in_(user_ids))
                .group_by(BoosterOpenLog.user_id)
            )
        ).all()
        packs_by_user = {uid: int(cnt) for uid, cnt in pack_rows}

    chips_by_activity: list[tuple[int, float]] = []

    for l in scored_lineups:
        sc = l.score
        assert sc is not None
        if not l.is_auto_renewed:
            active_scores.append(float(sc.final_score))

        bd = sc.breakdown_json or {}
        combo_add = float(bd.get("combo_multi_add", 0.0))
        added_multi = max(0.0, float(sc.base_multi) - 1.0)
        if added_multi > 0:
            combo_shares.append(combo_add / added_multi)

        slots_bd = bd.get("slots") or []
        has_small = any(
            not s.get("is_dead") and int(s.get("slot_total_chips", 999)) <= 90
            for s in slots_bd
            if isinstance(s, dict)
        )
        if has_small:
            small_film_lineups += 1

        for cb in sc.combos_json or []:
            if isinstance(cb, dict) and cb.get("code"):
                combo_counter[str(cb["code"])] += 1

        chips_by_activity.append((packs_by_user.get(l.user_id, 0), float(sc.total_chips)))

    active_scores_sorted = sorted(active_scores)
    p10 = _percentile(active_scores_sorted, 0.10)
    p50 = _percentile(active_scores_sorted, 0.50)
    p90 = _percentile(active_scores_sorted, 0.90)
    ratio = round(p90 / p10, 3) if (p10 is not None and p90 is not None and p10 > 0) else None

    combo_shares_sorted = sorted(combo_shares)
    combo_share_med = _percentile(combo_shares_sorted, 0.50)

    small_film_pct = (
        round(100.0 * small_film_lineups / len(scored_lineups), 2) if scored_lineups else None
    )

    top_combo_code: str | None = None
    top_combo_pct: float | None = None
    combo_dist: dict[str, dict[str, Any]] = {}
    if scored_lineups:
        for code, cnt in combo_counter.most_common():
            pct_val = round(100.0 * cnt / len(scored_lineups), 2)
            combo_dist[code] = {"count": cnt, "pct": pct_val}
        if combo_counter:
            top_combo_code, top_cnt = combo_counter.most_common(1)[0]
            top_combo_pct = round(100.0 * top_cnt / len(scored_lineups), 2)

    active_vs_casual_gap: float | None = None
    if len(chips_by_activity) >= 2:
        sorted_act = sorted(chips_by_activity, key=lambda x: x[0])
        mid = len(sorted_act) // 2
        casual_avg = sum(c for _, c in sorted_act[:mid]) / max(1, mid)
        active_avg = sum(c for _, c in sorted_act[mid:]) / max(1, len(sorted_act) - mid)
        active_vs_casual_gap = round(active_avg - casual_avg, 2)

    # Operational metrics for Thibaut's manual phase (M§2.5 & E9-S1)
    manual_duration = int(
        (
            await session.execute(
                select(func.coalesce(func.sum(AdminAuditLog.session_duration_seconds), 0)).where(
                    AdminAuditLog.session_duration_seconds.is_not(None),
                    AdminAuditLog.session_duration_seconds > 0,
                    (
                        (AdminAuditLog.entity_id == week_key)
                        | (AdminAuditLog.entity_type == "film_weekly_stats")
                    ),
                )
            )
        ).scalar()
        or 0
    )

    post_pub_corrections = int(
        (
            await session.execute(
                select(func.count(AdminAuditLog.id)).where(
                    AdminAuditLog.after_publication.is_(True),
                    AdminAuditLog.action.in_(["weekly_stats_correction", "recalc_tape_report"]),
                )
            )
        ).scalar()
        or 0
    )

    drop_obs = await compute_observed_vs_configured_drops(session)

    existing = await session.get(PlaytestWeeklyMetric, week_key)
    if existing is None:
        row = PlaytestWeeklyMetric(
            week_key=week_key,
            week_start_date=week_start_date,
            metric_used=metric_used,
            config_version=config_version,
            active_pool_size=active_pool_size,
            total_lineups=total_lineups,
            active_lineups=active_lineups,
            auto_renewed_lineups=auto_renewed_lineups,
            auto_renewed_pct=auto_renewed_pct,
            combo_multi_share_median=round(combo_share_med, 4) if combo_share_med is not None else None,
            small_film_top5_pct=small_film_pct,
            score_p10=round(p10, 1) if p10 is not None else None,
            score_p50=round(p50, 1) if p50 is not None else None,
            score_p90=round(p90, 1) if p90 is not None else None,
            score_p90_p10_ratio=ratio,
            top_combo_code=top_combo_code,
            top_combo_pct=top_combo_pct,
            combo_distribution_json=combo_dist,
            active_vs_casual_top5_gap=active_vs_casual_gap,
            drop_rates_observed_json=drop_obs,
            manual_entry_duration_seconds=manual_duration,
            post_publish_corrections_count=post_pub_corrections,
            computed_at=now,
            updated_at=now,
        )
        session.add(row)
        await session.flush()
        return row

    existing.metric_used = metric_used
    existing.config_version = config_version
    existing.active_pool_size = active_pool_size
    existing.total_lineups = total_lineups
    existing.active_lineups = active_lineups
    existing.auto_renewed_lineups = auto_renewed_lineups
    existing.auto_renewed_pct = auto_renewed_pct
    existing.combo_multi_share_median = round(combo_share_med, 4) if combo_share_med is not None else None
    existing.small_film_top5_pct = small_film_pct
    existing.score_p10 = round(p10, 1) if p10 is not None else None
    existing.score_p50 = round(p50, 1) if p50 is not None else None
    existing.score_p90 = round(p90, 1) if p90 is not None else None
    existing.score_p90_p10_ratio = ratio
    existing.top_combo_code = top_combo_code
    existing.top_combo_pct = top_combo_pct
    existing.combo_distribution_json = combo_dist
    existing.active_vs_casual_top5_gap = active_vs_casual_gap
    existing.drop_rates_observed_json = drop_obs
    existing.manual_entry_duration_seconds = manual_duration
    existing.post_publish_corrections_count = post_pub_corrections
    existing.updated_at = now
    await session.flush()
    return existing


def serialize_playtest_metric(m: PlaytestWeeklyMetric) -> dict[str, Any]:
    return {
        "week_key": m.week_key,
        "week_start_date": m.week_start_date.isoformat(),
        "metric_used": m.metric_used,
        "config_version": m.config_version,
        "active_pool_size": m.active_pool_size,
        "total_lineups": m.total_lineups,
        "active_lineups": m.active_lineups,
        "auto_renewed_lineups": m.auto_renewed_lineups,
        "auto_renewed_pct": m.auto_renewed_pct,
        "combo_multi_share_median": m.combo_multi_share_median,
        "small_film_top5_pct": m.small_film_top5_pct,
        "score_p10": m.score_p10,
        "score_p50": m.score_p50,
        "score_p90": m.score_p90,
        "score_p90_p10_ratio": m.score_p90_p10_ratio,
        "top_combo_code": m.top_combo_code,
        "top_combo_pct": m.top_combo_pct,
        "combo_distribution": m.combo_distribution_json,
        "active_vs_casual_top5_gap": m.active_vs_casual_top5_gap,
        "drop_rates_observed": m.drop_rates_observed_json,
        "manual_entry_duration_seconds": m.manual_entry_duration_seconds,
        "post_publish_corrections_count": m.post_publish_corrections_count,
        "computed_at": m.computed_at.isoformat(),
        "updated_at": m.updated_at.isoformat(),
    }


async def get_playtest_dashboard(
    session: AsyncSession,
    *,
    week_key: str | None = None,
) -> dict[str, Any]:
    """Full Playtest #1 dashboard payload for `/admin/pool` (E9-S1 & M§20)."""
    configs = await get_all_game_configs(session)
    config_version = await get_current_config_version(session)
    drops = await compute_observed_vs_configured_drops(session)

    stmt = select(PlaytestWeeklyMetric).order_by(PlaytestWeeklyMetric.week_start_date.desc())
    if week_key:
        stmt = stmt.where(PlaytestWeeklyMetric.week_key == week_key.strip().upper())
    weekly_rows = (await session.execute(stmt.limit(12))).scalars().all()

    runs = (
        await session.execute(
            select(WeeklyTapeReportRun).order_by(WeeklyTapeReportRun.week_start_date.desc()).limit(12)
        )
    ).scalars().all()

    total_manual_sec = int(
        (
            await session.execute(
                select(func.coalesce(func.sum(AdminAuditLog.session_duration_seconds), 0)).where(
                    AdminAuditLog.session_duration_seconds.is_not(None),
                    AdminAuditLog.session_duration_seconds > 0,
                )
            )
        ).scalar()
        or 0
    )
    total_post_pub_corrections = int(
        (
            await session.execute(
                select(func.count(AdminAuditLog.id)).where(
                    AdminAuditLog.after_publication.is_(True)
                )
            )
        ).scalar()
        or 0
    )
    active_pool_size = int(
        (
            await session.execute(
                select(func.count(Film.id)).where(Film.status.in_(DROPPABLE_FILM_STATUSES))
            )
        ).scalar()
        or 0
    )

    return {
        "config_version": config_version,
        "weekly_metric": (configs.get("weekly_metric") or {}).get("metric", "entrees"),
        "active_pool_size": active_pool_size,
        "targets_m20": {
            "combo_multi_share_median": {"min": 0.33, "max": 0.50, "label": "33 % – 50 % du multi ajouté"},
            "small_film_top5_pct": {"min": 70.0, "label": "≥ 70 % des programmations avec ≥ 1 petit film"},
            "score_p90_p10_ratio": {"max": 2.0, "label": "Écart p90 / p10 ≤ 2,0"},
            "top_combo_pct": {"max": 35.0, "label": "Combo le plus joué < 35 %"},
            "active_vs_casual_top5_gap": {"max": 30.0, "label": "Écart actif/occasionnel < 30 pts"},
            "auto_renewed_pct": {"max": 20.0, "label": "Reconduits auto < 20 %"},
        },
        "operational_totals": {
            "total_manual_entry_duration_seconds": total_manual_sec,
            "total_post_publish_corrections_count": total_post_pub_corrections,
        },
        "drops_observed_vs_configured": drops,
        "weekly_metrics": [serialize_playtest_metric(m) for m in weekly_rows],
        "runs": [
            {
                "week_key": r.week_key,
                "week_start_date": r.week_start_date.isoformat(),
                "status": r.status,
                "locked_at": r.locked_at.isoformat() if r.locked_at else None,
                "fog_lifted_at": r.fog_lifted_at.isoformat() if r.fog_lifted_at else None,
                "published_at": r.published_at.isoformat() if r.published_at else None,
                "published_by": r.published_by,
                "metric_used": r.metric_used,
                "config_version": r.config_version,
                "recalc_count": r.recalc_count,
                "upgrades_count": len(r.upgrades_json or []),
                "archives_count": len(r.archives_json or []),
            }
            for r in runs
        ],
    }
