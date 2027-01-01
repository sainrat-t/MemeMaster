"""Cinema Weekly Tape Report Pipeline (EPIC-05 E5-S1, E5-S2, E5-S3, E5-S4).

Phase 1 (manual) & Phase 2 (auto) unified pipeline:
  - E5-S1: Staged preview (`preview_staged_tape_report`), atomic idempotent publication
           (`publish_cinema_tape_report`), atomic exemplar unfreeze, total airtightness before publish,
           1 single push + notification per scored player.
  - E5-S2: Rarity upgrades on entered `rank` (Top 20 -> Rare, Top 10 -> Epic, Top 3 -> Legendary),
           decorative sticker `UPGRADED — was X` (outside 3 bonus slots), open trade cancellation + notif,
           archival `DERNIÈRE SÉANCE {date}` + `film_career_stats` update.
  - E5-S3: Post-publication recalculation (`recalculate_cinema_tape_report`) from immutable
           `lineup_slots.snapshot_json`, STRICTLY preserving "une cassette ne rétrograde jamais"
           (Thibaut A2), auditing delta and notifying impacted players.
  - E5-S4: Air-tight player Tape Report endpoints (`get_player_weekly_tape_report`, `list_published_weeks`).
"""

from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.constants import (
    DEFAULT_GAME_CONFIGS,
    DEFAULT_STICKER_EFFECT_PARAMS,
    CardChangeType,
    FilmStatus,
    RARITY_RANK,
    TradeStatus,
    is_higher_rarity,
)
from app.core.game_config import get_all_game_configs
from app.models.catalog import ShortCatalog, StickerDefinition
from app.models.film import AdminAuditLog, Film, FilmCareerStat, FilmWeeklyStat
from app.models.game import Trade, UserCard
from app.models.lineup import Lineup, LineupScore, LineupSlot, WeeklyTapeReportRun
from app.models.social import Notification, PushNotification
from app.models.user import User
from app.services.cine_club_service import (
    compute_box_office_hebdo_for_week,
    compute_hall_of_fame_for_week,
    recompute_cine_clubs_for_week,
)
from app.services.monthly_event_service import recompute_monthly_events_for_week
from app.services.film_pool_service import recompute_film_career_stats, sync_film_to_short_catalog
from app.services.lineup_service import (
    prev_cinema_week_key,
    snapshot_dict_to_scoring_input,
    wednesday_from_week_key,
)
from app.services.playtest_metrics_service import (
    compute_and_store_playtest_metrics,
    get_current_config_version,
)
from app.services.scoring_engine import (
    SlotSnapshotInput,
    SlotWeeklyData,
    compute_alignment_ranking_from_stats,
    score_lineup,
)
from app.services.tape_report_service import (
    cancel_open_trades_for_video,
    compute_push_scheduled_for,
    rarity_title_case,
)


def _target_rarity_for_rank(rank: int | None, upgrade_cfg: dict[str, Any]) -> str | None:
    if rank is None or rank < 1:
        return None
    if rank <= 3:
        return str(upgrade_cfg.get("top_3_min_rarity", "legendary")).lower()
    if rank <= 10:
        return str(upgrade_cfg.get("top_10_min_rarity", "epic")).lower()
    if rank <= 20:
        return str(upgrade_cfg.get("top_20_min_rarity", "rare")).lower()
    return None


async def _load_sticker_params_map(session: AsyncSession) -> dict[str, dict[str, Any]]:
    rows = (await session.execute(select(StickerDefinition))).scalars().all()
    out = {k: dict(v) for k, v in DEFAULT_STICKER_EFFECT_PARAMS.items()}
    for row in rows:
        if isinstance(row.effect_params_json, dict) and row.effect_params_json:
            out[row.code] = dict(row.effect_params_json)
    return out


async def _build_scoring_inputs_for_lineup(
    lineup: Lineup,
    *,
    stats_by_film: dict[uuid.UUID, FilmWeeklyStat],
    prev_stats_by_film: dict[uuid.UUID, FilmWeeklyStat],
    films_by_id: dict[uuid.UUID, Film],
    alignment_ranking: dict[str, dict[str, Any]] | None = None,
) -> list[SlotSnapshotInput]:
    inputs: list[SlotSnapshotInput] = []
    align_map = alignment_ranking or {}
    for slot in sorted(lineup.slots, key=lambda s: s.room_number):
        snap = dict(slot.snapshot_json or {})
        fid = slot.film_id
        stat = stats_by_film.get(fid) if fid else None
        prev_stat = prev_stats_by_film.get(fid) if fid else None
        film_obj = films_by_id.get(fid) if fid else None

        # If a film was explicitly marked POSTPONED after lock (release moved before Wed), reflect POSTPONED dead-slot
        snap_status = str(snap.get("film_status") or FilmStatus.IN_THEATERS.value).upper()
        if film_obj is not None and film_obj.status == FilmStatus.POSTPONED.value:
            snap["film_status"] = FilmStatus.POSTPONED.value
        else:
            snap["film_status"] = snap_status

        align_info = align_map.get(str(fid)) if fid is not None else None
        weekly = SlotWeeklyData(
            entrees=stat.entrees if stat else None,
            seances=stat.seances if stat else None,
            salles=stat.salles if stat else None,
            rank=stat.rank if stat else None,
            prev_entrees=prev_stat.entrees if prev_stat else None,
            prev_seances=prev_stat.seances if prev_stat else None,
            prev_salles=prev_stat.salles if prev_stat else None,
            prev_rank=prev_stat.rank if prev_stat else None,
            alignment_count=align_info["count"] if align_info else None,
            alignment_pct=align_info["pct"] if align_info else None,
            alignment_rank=align_info["rank"] if align_info else None,
        )
        inputs.append(snapshot_dict_to_scoring_input(slot.room_number, snap, weekly=weekly))
    return inputs


def _upsert_decorative_sticker(card: UserCard, entry: dict[str, Any]) -> bool:
    """Idempotently add/update a decorative sticker entry on `card.decorative_stickers_json` (never uses bonus slots)."""
    existing = list(card.decorative_stickers_json or [])
    code = str(entry.get("code") or "")
    for idx, item in enumerate(existing):
        if isinstance(item, dict) and item.get("code") == code:
            if item == entry:
                return False
            existing[idx] = entry
            card.decorative_stickers_json = existing
            return True
    existing.append(entry)
    card.decorative_stickers_json = existing
    return True


def _en_utc(moment: datetime) -> datetime:
    return moment if moment.tzinfo is not None else moment.replace(tzinfo=timezone.utc)


async def _archives_deja_annoncees(session: AsyncSession, week_key: str, films: list[Film]) -> set[str]:
    """Films dont l'archivage n'est pas une nouvelle pour le rapport `week_key` : une DERNIÈRE SÉANCE se joue une seule fois.

    - déjà joué dans le rapport d'une autre semaine, publié après l'archivage (un film ressorti puis
      archivé à nouveau redevient une nouvelle) ;
    - ou archivé après la publication de cette semaine : en cas de recalcul, il attend le rapport suivant.
    """
    runs = (
        await session.execute(
            select(WeeklyTapeReportRun).where(
                WeeklyTapeReportRun.status == "published", WeeklyTapeReportRun.published_at.is_not(None)
            )
        )
    ).scalars().all()
    joue_le: dict[str, datetime] = {}
    publie_le: datetime | None = None
    for r in runs:
        moment = _en_utc(r.published_at)
        if r.week_key == week_key:
            publie_le = moment
            continue
        for a in r.archives_json or []:
            if isinstance(a, dict) and a.get("film_id"):
                cle = str(a["film_id"])
                joue_le[cle] = max(moment, joue_le.get(cle, moment))

    connus: set[str] = set()
    for film in films:
        if film.status != FilmStatus.ARCHIVED.value:
            continue
        joue = joue_le.get(str(film.id))
        archive_le = _en_utc(film.archived_at) if film.archived_at else None
        if joue is not None and (archive_le is None or archive_le <= joue):
            connus.add(str(film.id))
        elif publie_le is not None and archive_le is not None and archive_le > publie_le:
            connus.add(str(film.id))
    return connus


async def preview_staged_tape_report(
    session: AsyncSession,
    *,
    week_key: str,
) -> dict[str, Any]:
    """Admin staged preview before clicking 'Valider & Publier' (E5-S1).

    100% read-only: NEVER publishes stats, NEVER unfreezes cards, NEVER leaks to players.
    """
    target_wk = week_key.strip().upper()
    target_wed = wednesday_from_week_key(target_wk)
    prev_wk, _ = prev_cinema_week_key(target_wk)

    configs = await get_all_game_configs(session)
    wm_cfg = configs.get("weekly_metric") or DEFAULT_GAME_CONFIGS["weekly_metric"]
    cb_cfg = configs.get("combos") or DEFAULT_GAME_CONFIGS["combos"]
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    upgrade_cfg = sched_cfg.get("rarity_upgrade_thresholds") or {}
    metric_used = str(wm_cfg.get("metric") or "entrees").lower()
    config_version = await get_current_config_version(session)
    sticker_params = await _load_sticker_params_map(session)

    run = await session.get(WeeklyTapeReportRun, target_wk)

    stats = (
        await session.execute(select(FilmWeeklyStat).where(FilmWeeklyStat.week_key == target_wk))
    ).scalars().all()
    prev_stats = (
        await session.execute(select(FilmWeeklyStat).where(FilmWeeklyStat.week_key == prev_wk))
    ).scalars().all()
    stats_by_film = {s.film_id: s for s in stats}
    prev_stats_by_film = {s.film_id: s for s in prev_stats}

    films = (await session.execute(select(Film))).scalars().all()
    films_by_id = {f.id: f for f in films}

    lineups = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots))
            .where(Lineup.week_key == target_wk, Lineup.status.in_(["locked", "scored"]))
        )
    ).scalars().all()

    user_ids = list({l.user_id for l in lineups})
    users_map: dict[uuid.UUID, User] = {}
    if user_ids:
        u_rows = (await session.execute(select(User).where(User.id.in_(user_ids)))).scalars().all()
        users_map = {u.id: u for u in u_rows}

    alignment_ranking = compute_alignment_ranking_from_stats(
        run.alignment_stats_json if run else None
    )
    alignment_stats_missing = len(lineups) > 0 and len(alignment_ranking) == 0
    week_rankings_loaded = any(s.rank is not None for s in stats)

    aligned_film_ids: set[uuid.UUID] = set()
    player_previews: list[dict[str, Any]] = []
    for l in lineups:
        for sl in l.slots:
            if sl.film_id is not None:
                aligned_film_ids.add(sl.film_id)
        scoring_inputs = await _build_scoring_inputs_for_lineup(
            l,
            stats_by_film=stats_by_film,
            prev_stats_by_film=prev_stats_by_film,
            films_by_id=films_by_id,
            alignment_ranking=alignment_ranking,
        )
        res = score_lineup(
            scoring_inputs,
            weekly_metric_cfg=wm_cfg,
            combos_cfg=cb_cfg,
            sticker_params_map=sticker_params,
            metric_override=metric_used,
            config_version=config_version,
            week_rankings_loaded=week_rankings_loaded,
        )
        u = users_map.get(l.user_id)
        player_previews.append(
            {
                "lineup_id": str(l.id),
                "user_id": str(l.user_id),
                "username": u.username if u else str(l.user_id)[:8],
                "is_auto_renewed": bool(l.is_auto_renewed),
                "total_chips": res.total_chips,
                "base_multi": round(res.base_multi, 3),
                "times_multi": round(res.times_multi, 3),
                "total_multi": round(res.total_multi, 3),
                "final_score": res.final_score,
                "combos": [c.to_dict() for c in res.combos],
            }
        )

    player_previews.sort(key=lambda p: p["final_score"], reverse=True)
    missing_stats_films = [
        {"film_id": str(fid), "title": films_by_id[fid].title}
        for fid in sorted(aligned_film_ids, key=str)
        if fid not in stats_by_film and fid in films_by_id
    ]

    # Preview pending rarity upgrades
    pending_upgrades: list[dict[str, Any]] = []
    for st in stats:
        film = films_by_id.get(st.film_id)
        if film is None:
            continue
        target_rar = _target_rarity_for_rank(st.rank, upgrade_cfg)
        if target_rar and is_higher_rarity(target_rar, film.current_rarity):
            open_trades_cnt = int(
                (
                    await session.execute(
                        select(func.count(Trade.id)).where(
                            Trade.status.in_([TradeStatus.OPEN.value, TradeStatus.PENDING_CONFIRM.value]),
                            or_(
                                Trade.desired_video_id == film.video_id,
                                Trade.initiator_card_id.in_(
                                    select(UserCard.id).where(UserCard.video_id == film.video_id)
                                ),
                                Trade.recipient_card_id.in_(
                                    select(UserCard.id).where(UserCard.video_id == film.video_id)
                                ),
                            ),
                        )
                    )
                ).scalar()
                or 0
            )
            pending_upgrades.append(
                {
                    "film_id": str(film.id),
                    "title": film.title,
                    "rank": st.rank,
                    "old_rarity": film.current_rarity,
                    "new_rarity": target_rar,
                    "open_trades_to_cancel": open_trades_cnt,
                }
            )

    # Preview ARCHIVED films awaiting `DERNIÈRE SÉANCE`
    deja_annoncees = await _archives_deja_annoncees(session, target_wk, films)
    archived_films = [
        {
            "film_id": str(f.id),
            "title": f.title,
            "last_showing_date": (
                f.last_showing_date or (target_wed + timedelta(days=6))
            ).isoformat(),
        }
        for f in films
        if f.status == FilmStatus.ARCHIVED.value and str(f.id) not in deja_annoncees
    ]

    scores_vals = [p["final_score"] for p in player_previews]
    return {
        "week_key": target_wk,
        "week_start_date": target_wed.isoformat(),
        "run_status": run.status if run else "open",
        "is_already_published": bool(run is not None and run.status == "published"),
        "metric_used": metric_used,
        "config_version": config_version,
        "staged_stats_count": len(stats),
        "locked_lineups_count": len(lineups),
        "missing_stats_films": missing_stats_films,
        "alignment_stats_missing": alignment_stats_missing,
        "alignment_stats_warning": (
            "Statistiques d'alignement absentes pour cette semaine : les stickers Séance privée et File d'attente ne se déclenchent pas."
            if alignment_stats_missing
            else None
        ),
        "score_summary": {
            "min": min(scores_vals) if scores_vals else None,
            "median": scores_vals[len(scores_vals) // 2] if scores_vals else None,
            "max": max(scores_vals) if scores_vals else None,
        },
        "player_previews": player_previews,
        "pending_upgrades": pending_upgrades,
        "archived_films": archived_films,
    }


async def publish_cinema_tape_report(
    session: AsyncSession,
    *,
    week_key: str,
    actor: str,
    is_recalc: bool = False,
    notes: str | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Atomic, idempotent Tape Report publication (or post-correction recalc) for `week_key` (E5-S1/S2/S3)."""
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)

    target_wk = week_key.strip().upper()
    target_wed = wednesday_from_week_key(target_wk)
    prev_wk, _ = prev_cinema_week_key(target_wk)

    run = await session.get(WeeklyTapeReportRun, target_wk)
    already_published = bool(run is not None and run.status == "published")

    # Strict idempotency on initial publish (E5-S1): clicking publish twice does NOT duplicate pushes/upgrades
    if already_published and not is_recalc:
        assert run is not None
        scored_cnt = int(
            (
                await session.execute(
                    select(func.count(LineupScore.id)).where(
                        LineupScore.week_key == target_wk, LineupScore.is_published.is_(True)
                    )
                )
            ).scalar()
            or 0
        )
        return {
            "week_key": target_wk,
            "already_published": True,
            "action": "already_published",
            "scored_lineups": scored_cnt,
            "published_at": run.published_at.isoformat() if run.published_at else None,
            "metric_used": run.metric_used,
            "config_version": run.config_version,
            "upgrades": list(run.upgrades_json or []),
            "archives": list(run.archives_json or []),
            "recalc_count": run.recalc_count,
        }

    stats = (
        await session.execute(
            select(FilmWeeklyStat).where(FilmWeeklyStat.week_key == target_wk)
        )
    ).scalars().all()
    if not stats:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Aucune statistique saisie pour la semaine {target_wk}. Saisis les chiffres avant de publier.",
        )

    configs = await get_all_game_configs(session)
    wm_cfg = configs.get("weekly_metric") or DEFAULT_GAME_CONFIGS["weekly_metric"]
    cb_cfg = configs.get("combos") or DEFAULT_GAME_CONFIGS["combos"]
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    upgrade_cfg = sched_cfg.get("rarity_upgrade_thresholds") or {}
    metric_used = str(wm_cfg.get("metric") or "entrees").lower()
    config_version = await get_current_config_version(session)
    sticker_params = await _load_sticker_params_map(session)

    # 1. Mark weekly stats published
    top20_count = 0
    for st in stats:
        st.is_published = True
        if st.published_at is None:
            st.published_at = ref_now
        if st.rank is not None and 1 <= st.rank <= 20:
            top20_count += 1

    prev_stats = (
        await session.execute(select(FilmWeeklyStat).where(FilmWeeklyStat.week_key == prev_wk))
    ).scalars().all()
    stats_by_film = {s.film_id: s for s in stats}
    prev_stats_by_film = {s.film_id: s for s in prev_stats}

    films = (await session.execute(select(Film))).scalars().all()
    films_by_id = {f.id: f for f in films}

    # 2. Score all locked / scored lineups for `target_wk` from immutable snapshots
    lineups = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots), selectinload(Lineup.score))
            .where(Lineup.week_key == target_wk, Lineup.status.in_(["locked", "scored"]))
            .with_for_update()
        )
    ).scalars().all()

    alignment_ranking = compute_alignment_ranking_from_stats(
        run.alignment_stats_json if run else None
    )
    alignment_stats_missing = len(lineups) > 0 and len(alignment_ranking) == 0
    week_rankings_loaded = any(s.rank is not None for s in stats)

    previous_scores_map: dict[uuid.UUID, tuple[int, int | None]] = {}
    new_score_rows: list[tuple[Lineup, LineupScore]] = []
    scored_entries_with_inputs: list[tuple[Lineup, LineupScore, list[SlotSnapshotInput]]] = []
    cards_in_this_week: set[uuid.UUID] = set()

    for lineup in lineups:
        for sl in lineup.slots:
            if sl.user_card_id is not None:
                cards_in_this_week.add(sl.user_card_id)

        scoring_inputs = await _build_scoring_inputs_for_lineup(
            lineup,
            stats_by_film=stats_by_film,
            prev_stats_by_film=prev_stats_by_film,
            films_by_id=films_by_id,
            alignment_ranking=alignment_ranking,
        )
        res = score_lineup(
            scoring_inputs,
            weekly_metric_cfg=wm_cfg,
            combos_cfg=cb_cfg,
            sticker_params_map=sticker_params,
            metric_override=metric_used,
            config_version=config_version,
            week_rankings_loaded=week_rankings_loaded,
        )

        if lineup.score is None:
            sc_row = LineupScore(
                lineup_id=lineup.id,
                user_id=lineup.user_id,
                week_key=target_wk,
                metric_used=res.metric_used,
                config_version=res.config_version,
                total_chips=res.total_chips,
                base_multi=res.base_multi,
                times_multi=res.times_multi,
                total_multi=res.total_multi,
                final_score=res.final_score,
                combos_json=[c.to_dict() for c in res.combos],
                breakdown_json=res.to_breakdown_dict(),
                is_published=True,
                published_at=ref_now,
                recalc_count=0,
            )
            session.add(sc_row)
            lineup.score = sc_row
        else:
            sc_row = lineup.score
            previous_scores_map[lineup.user_id] = (int(sc_row.final_score), sc_row.rank_position)
            sc_row.metric_used = res.metric_used
            sc_row.config_version = res.config_version
            sc_row.total_chips = res.total_chips
            sc_row.base_multi = res.base_multi
            sc_row.times_multi = res.times_multi
            sc_row.total_multi = res.total_multi
            sc_row.final_score = res.final_score
            sc_row.combos_json = [c.to_dict() for c in res.combos]
            sc_row.breakdown_json = res.to_breakdown_dict()
            sc_row.is_published = True
            if sc_row.published_at is None:
                sc_row.published_at = ref_now
            if already_published or is_recalc:
                sc_row.recalc_count = int(sc_row.recalc_count or 0) + 1

        lineup.status = "scored"
        if lineup.scored_at is None:
            lineup.scored_at = ref_now
        new_score_rows.append((lineup, sc_row))
        scored_entries_with_inputs.append((lineup, sc_row, scoring_inputs))

    # 3. Compute Box-Office Hebdo percentiles (excluding auto-renewed lineups, M§11.2),
    #    Weekly Hall of Fame (3 categories, M§11.4), and Ciné-Club dual standings (M§11.3)
    box_office_summary = await compute_box_office_hebdo_for_week(
        session,
        week_key=target_wk,
        scored_pairs=new_score_rows,
        configs=configs,
        now=ref_now,
    )
    hof_entries = await compute_hall_of_fame_for_week(
        session,
        week_key=target_wk,
        scored_entries=scored_entries_with_inputs,
        stats_by_film=stats_by_film,
        films_by_id=films_by_id,
        configs=configs,
        sticker_params=sticker_params,
        metric_used=metric_used,
        config_version=config_version,
        now=ref_now,
    )
    cine_clubs_summary = await recompute_cine_clubs_for_week(
        session,
        week_key=target_wk,
        configs=configs,
        now=ref_now,
    )
    monthly_events_summary = await recompute_monthly_events_for_week(
        session,
        week_key=target_wk,
    )

    await session.flush()

    # 4. Atomic unfreeze of all aligned exemplars for `target_wk` (preserving lock if also in another locked week!)
    unfrozen_count = 0
    if cards_in_this_week:
        other_locked_rows = (
            await session.execute(
                select(LineupSlot.user_card_id, Lineup.week_key)
                .join(Lineup, Lineup.id == LineupSlot.lineup_id)
                .where(
                    LineupSlot.user_card_id.in_(list(cards_in_this_week)),
                    Lineup.status == "locked",
                    Lineup.week_key != target_wk,
                )
            )
        ).all()
        other_lock_map: dict[uuid.UUID, str] = {cid: wk for cid, wk in other_locked_rows if cid}

        cards_to_check = (
            await session.execute(
                select(UserCard)
                .where(UserCard.id.in_(sorted(cards_in_this_week, key=str)))
                .order_by(UserCard.id)
                .with_for_update(of=UserCard)
            )
        ).scalars().all()
        for card in cards_to_check:
            if card.id in other_lock_map:
                card.locked_in_top5_week = other_lock_map[card.id]
            elif card.locked_in_top5_week == target_wk:
                card.locked_in_top5_week = None
                unfrozen_count += 1

    # 5. Rarity upgrades on entered `rank` (E5-S2 — STRICTLY upward only, NEVER downgrades per Thibaut A2!)
    apply_upgraded_sticker = bool(upgrade_cfg.get("apply_upgraded_sticker", True))
    upgrades_applied: list[dict[str, Any]] = list(run.upgrades_json or []) if run else []
    cancelled_trades_total = 0

    for st in stats:
        film = films_by_id.get(st.film_id)
        if film is None:
            continue
        target_rar = _target_rarity_for_rank(st.rank, upgrade_cfg)
        if target_rar and is_higher_rarity(target_rar, film.current_rarity):
            old_rar = film.current_rarity
            film.current_rarity = target_rar
            hist = list(film.rarity_history_json or [])
            hist.append(
                {
                    "old": old_rar,
                    "new": target_rar,
                    "reason": f"tape_report_{target_wk}_rank_{st.rank}",
                    "at": ref_now.isoformat(),
                }
            )
            film.rarity_history_json = hist

            # Apply `UPGRADED — was X` decorative sticker on all unrecycled cards pulled at a lower rarity
            upgraded_cards_cnt = 0
            if apply_upgraded_sticker:
                owned_cards = (
                    await session.execute(
                        select(UserCard).where(
                            or_(UserCard.film_id == film.id, UserCard.video_id == film.video_id),
                            UserCard.is_recycled.is_(False),
                        )
                    )
                ).scalars().all()
                for card in owned_cards:
                    if RARITY_RANK.get(card.rarity_at_pull, 0) < RARITY_RANK.get(target_rar, 0):
                        _upsert_decorative_sticker(
                            card,
                            {
                                "code": "upgraded",
                                "label": f"UPGRADED — was {rarity_title_case(card.rarity_at_pull)}",
                                "old_rarity": card.rarity_at_pull,
                                "new_rarity": target_rar,
                                "week_key": target_wk,
                            },
                        )
                        upgraded_cards_cnt += 1

            # Cancel open trades involving this upgraded film & notify participants (M§3.3)
            c_trades, _ = await cancel_open_trades_for_video(
                session,
                video_id=film.video_id,
                change_type=CardChangeType.UPGRADE.value,
                now=ref_now,
            )
            await session.flush()
            cancelled_trades_total += c_trades

            upgrades_applied.append(
                {
                    "film_id": str(film.id),
                    "video_id": film.video_id,
                    "title": film.title,
                    "rank": st.rank,
                    "old_rarity": old_rar,
                    "new_rarity": target_rar,
                    "cards_stamped": upgraded_cards_cnt,
                    "cancelled_trades": c_trades,
                }
            )

        # Recompute published career stats & sync ShortCatalog mirror
        career = await recompute_film_career_stats(session, film.id)
        await sync_film_to_short_catalog(
            session, film, latest_published_stat=st, career=career
        )

    # 6. Archivages (`DERNIÈRE SÉANCE {date}` + `film_career_stats`, M§14 & E5-S2)
    archives_applied: list[dict[str, Any]] = list(run.archives_json or []) if run else []
    archived_ids_seen = {a.get("film_id") for a in archives_applied if isinstance(a, dict)}
    deja_annoncees = await _archives_deja_annoncees(session, target_wk, films)

    for film in films:
        if film.status != FilmStatus.ARCHIVED.value:
            continue
        if film.last_showing_date is None:
            film.last_showing_date = target_wed + timedelta(days=6)
        career = await recompute_film_career_stats(session, film.id)
        latest_pub_st = stats_by_film.get(film.id)
        await sync_film_to_short_catalog(
            session, film, latest_published_stat=latest_pub_st, career=career
        )

        date_fr = film.last_showing_date.strftime("%d/%m/%Y")
        stamped_cnt = 0
        arch_cards = (
            await session.execute(
                select(UserCard).where(
                    or_(UserCard.film_id == film.id, UserCard.video_id == film.video_id),
                    UserCard.is_recycled.is_(False),
                )
            )
        ).scalars().all()
        for card in arch_cards:
            # Un archivage déjà annoncé garde le tampon de sa semaine
            if str(film.id) in deja_annoncees and any(
                isinstance(d, dict) and d.get("code") == "derniere_seance"
                for d in card.decorative_stickers_json or []
            ):
                continue
            changed = _upsert_decorative_sticker(
                card,
                {
                    "code": "derniere_seance",
                    "label": f"DERNIÈRE SÉANCE {date_fr}",
                    "date": film.last_showing_date.isoformat(),
                    "week_key": target_wk,
                },
            )
            if changed:
                stamped_cnt += 1

        if str(film.id) not in archived_ids_seen and str(film.id) not in deja_annoncees:
            archives_applied.append(
                {
                    "film_id": str(film.id),
                    "video_id": film.video_id,
                    "title": film.title,
                    "last_showing_date": film.last_showing_date.isoformat(),
                    "label": f"DERNIÈRE SÉANCE {date_fr}",
                    "cards_stamped": stamped_cnt,
                    "career_stats": {
                        "best_rank": career.best_rank,
                        "total_entrees": career.total_entrees,
                        "total_seances": career.total_seances,
                        "weeks_in_theaters": career.weeks_in_theaters,
                        "peak_salles": career.peak_salles,
                    },
                }
            )
            archived_ids_seen.add(str(film.id))

    # 7. Notifications & single push (initial publish vs recalc delta notifications)
    notified_players = 0
    pushes_created = 0
    recalc_deltas: list[dict[str, Any]] = []

    if new_score_rows:
        user_ids = [l.user_id for l, _ in new_score_rows]
        u_rows = (await session.execute(select(User).where(User.id.in_(user_ids)))).scalars().all()
        users_map = {u.id: u for u in u_rows}

        if not (already_published or is_recalc):
            # Initial publish: strictly 1 notification + 1 push per scored player (M§15)
            for _l, sc in new_score_rows:
                u = users_map.get(sc.user_id)
                score_str = f"{sc.final_score:,}".replace(",", "\u202f")
                multi_str = f"{sc.total_multi:.2f}".replace(".", ",")
                pct_part = f" · Top {sc.percentile_rank:g} %" if sc.percentile_rank is not None else ""
                body = f"Ta programmation ({target_wk}) : {score_str} pts (×{multi_str}){pct_part}."
                session.add(
                    Notification(
                        user_id=sc.user_id,
                        kind="tape_report",
                        title=f"Tape Report {target_wk} publié",
                        body=body,
                        link_path=f"/tape-report/{target_wk}",
                        created_at=ref_now,
                    )
                )
                notified_players += 1
                session.add(
                    PushNotification(
                        user_id=sc.user_id,
                        refresh_run_id=None,
                        kind="tape_report",
                        title="FilmIsland — Tape Report",
                        body=body,
                        target_url=f"/tape-report/{target_wk}",
                        status="queued",
                        scheduled_for=compute_push_scheduled_for(
                            ref_now, u.timezone if u else None
                        ),
                        created_at=ref_now,
                    )
                )
                pushes_created += 1
        else:
            # Post-publication recalculation (E5-S3): notify every impacted player whose score or rank changed
            for _l, sc in new_score_rows:
                old_score, old_rank = previous_scores_map.get(sc.user_id, (sc.final_score, sc.rank_position))
                if old_score != sc.final_score or old_rank != sc.rank_position:
                    delta = sc.final_score - old_score
                    sign = "+" if delta >= 0 else ""
                    body = (
                        f"Suite à une correction du box-office ({target_wk}), ton score a été recalculé : "
                        f"{old_score} → {sc.final_score} pts ({sign}{delta} pts)."
                    )
                    session.add(
                        Notification(
                            user_id=sc.user_id,
                            kind="tape_report_correction",
                            title=f"Correction Tape Report {target_wk}",
                            body=body,
                            link_path=f"/tape-report/{target_wk}",
                            created_at=ref_now,
                        )
                    )
                    notified_players += 1
                    recalc_deltas.append(
                        {
                            "user_id": str(sc.user_id),
                            "old_score": old_score,
                            "new_score": sc.final_score,
                            "delta": delta,
                            "old_rank": old_rank,
                            "new_rank": sc.rank_position,
                        }
                    )

    # 8. Update WeeklyTapeReportRun
    is_recalc_action = bool(already_published or is_recalc)
    if run is None:
        run = WeeklyTapeReportRun(
            week_key=target_wk,
            week_start_date=target_wed,
            status="published",
            published_at=ref_now,
            published_by=actor,
            metric_used=metric_used,
            config_version=config_version,
            recalc_count=1 if is_recalc_action else 0,
            last_recalc_at=ref_now if is_recalc_action else None,
            upgrades_json=upgrades_applied,
            archives_json=archives_applied,
        )
        session.add(run)
    else:
        run.status = "published"
        if run.published_at is None:
            run.published_at = ref_now
            run.published_by = actor
        run.metric_used = metric_used
        run.config_version = config_version
        run.upgrades_json = upgrades_applied
        run.archives_json = archives_applied
        if is_recalc_action:
            run.recalc_count = int(run.recalc_count or 0) + 1
            run.last_recalc_at = ref_now

    action_name = "recalc_tape_report" if is_recalc_action else "publish_tape_report"
    session.add(
        AdminAuditLog(
            actor=actor,
            action=action_name,
            entity_type="tape_report",
            entity_id=target_wk,
            new_value_json={
                "published_films": len(stats),
                "top20_count": top20_count,
                "scored_lineups": len(new_score_rows),
                "unfrozen_cards": unfrozen_count,
                "upgrades_count": len(upgrades_applied),
                "archives_count": len(archives_applied),
                "cancelled_trades": cancelled_trades_total,
                "notified_players": notified_players,
                "recalc_deltas": recalc_deltas,
                "alignment_stats_missing": alignment_stats_missing,
                "metric_used": metric_used,
                "config_version": config_version,
            },
            after_publication=is_recalc_action,
            notes=notes,
        )
    )
    await session.flush()

    # 9. Compute & persist Playtest M§20 metrics for `target_wk` (E9-S1)
    await compute_and_store_playtest_metrics(
        session,
        week_key=target_wk,
        week_start_date=target_wed,
        metric_used=metric_used,
        config_version=config_version,
    )

    return {
        "week_key": target_wk,
        "already_published": False,
        "action": action_name,
        "published_films": len(stats),
        "top20_count": top20_count,
        "scored_lineups": len(new_score_rows),
        "unfrozen_cards": unfrozen_count,
        "upgrades": upgrades_applied,
        "archives": archives_applied,
        "cancelled_trades": cancelled_trades_total,
        "notified_players": notified_players,
        "pushes_created": pushes_created,
        "recalc_deltas": recalc_deltas,
        "recalc_count": run.recalc_count,
        "alignment_stats_missing": alignment_stats_missing,
        "alignment_stats_warning": (
            "Statistiques d'alignement absentes pour cette semaine : les stickers Séance privée et File d'attente ne se déclenchent pas."
            if alignment_stats_missing
            else None
        ),
        "box_office_hebdo": box_office_summary,
        "hall_of_fame_weekly": hof_entries,
        "cine_clubs": cine_clubs_summary,
        "metric_used": metric_used,
        "config_version": config_version,
        "published_at": run.published_at.isoformat() if run.published_at else ref_now.isoformat(),
    }


async def list_published_tape_report_weeks(
    session: AsyncSession,
    *,
    user: User,
) -> list[dict[str, Any]]:
    """List published Tape Report weeks with the player's score summary (air-tight: published only)."""
    runs = (
        await session.execute(
            select(WeeklyTapeReportRun)
            .where(WeeklyTapeReportRun.status == "published")
            .order_by(WeeklyTapeReportRun.week_start_date.desc())
            .limit(24)
        )
    ).scalars().all()

    scores = (
        await session.execute(
            select(LineupScore).where(
                LineupScore.user_id == user.id,
                LineupScore.is_published.is_(True),
            )
        )
    ).scalars().all()
    score_by_wk = {s.week_key: s for s in scores}

    out: list[dict[str, Any]] = []
    for r in runs:
        sc = score_by_wk.get(r.week_key)
        out.append(
            {
                "week_key": r.week_key,
                "week_start_date": r.week_start_date.isoformat(),
                "published_at": r.published_at.isoformat() if r.published_at else None,
                "metric_used": r.metric_used,
                "config_version": r.config_version,
                "recalc_count": r.recalc_count,
                "played": sc is not None,
                "final_score": sc.final_score if sc else None,
                "total_chips": sc.total_chips if sc else None,
                "total_multi": round(sc.total_multi, 4) if sc else None,
                "percentile_rank": sc.percentile_rank if sc else None,
            }
        )
    return out


async def get_player_weekly_tape_report(
    session: AsyncSession,
    *,
    user: User,
    week_key: str | None = None,
) -> dict[str, Any]:
    """Return full player Tape Report for `week_key` (or latest published week).

    STRICT AIRTIGHTNESS (E4-S3 & E5-S1):
      - If `week_key` is not published (`status != 'published'`), returns waiting state with ZERO numbers!
    """
    if week_key:
        target_wk = week_key.strip().upper()
        run = await session.get(WeeklyTapeReportRun, target_wk)
        if run is None or run.status != "published":
            return {
                "published": False,
                "status": "waiting",
                "week_key": target_wk,
                "message": "Le Tape Report de cette semaine n'est pas encore publié. Rendez-vous mercredi à 15h00 !",
            }
    else:
        run = (
            await session.execute(
                select(WeeklyTapeReportRun)
                .where(WeeklyTapeReportRun.status == "published")
                .order_by(WeeklyTapeReportRun.week_start_date.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if run is None:
            return {
                "published": False,
                "status": "waiting",
                "week_key": None,
                "message": "Aucun Tape Report publié pour le moment. Rendez-vous mercredi à 15h00 !",
            }
        target_wk = run.week_key

    score = (
        await session.execute(
            select(LineupScore)
            .options(selectinload(LineupScore.lineup))
            .where(
                LineupScore.user_id == user.id,
                LineupScore.week_key == target_wk,
                LineupScore.is_published.is_(True),
            )
        )
    ).scalar_one_or_none()

    # Player's collection events this week (upgrades & archives for films owned by this player)
    user_cards = (
        await session.execute(
            select(UserCard).where(
                UserCard.user_id == user.id, UserCard.is_recycled.is_(False)
            )
        )
    ).scalars().all()
    owned_by_film_id: dict[str, list[UserCard]] = {}
    owned_by_video_id: dict[str, list[UserCard]] = {}
    for c in user_cards:
        if c.film_id is not None:
            owned_by_film_id.setdefault(str(c.film_id), []).append(c)
        owned_by_video_id.setdefault(c.video_id, []).append(c)

    my_upgrades: list[dict[str, Any]] = []
    for up in run.upgrades_json or []:
        if not isinstance(up, dict):
            continue
        cards = owned_by_film_id.get(str(up.get("film_id"))) or owned_by_video_id.get(
            str(up.get("video_id"))
        )
        if not cards:
            continue
        lowest_pull = min(
            (c.rarity_at_pull for c in cards),
            key=lambda r: RARITY_RANK.get(r, 0),
        )
        qualifies_stamp = RARITY_RANK.get(lowest_pull, 0) < RARITY_RANK.get(
            str(up.get("new_rarity", "")), 0
        )
        my_upgrades.append(
            {
                **up,
                "owned_copies": len(cards),
                "lowest_pull_rarity": lowest_pull,
                "upgraded_label": f"UPGRADED — was {rarity_title_case(lowest_pull)}"
                if qualifies_stamp
                else None,
            }
        )

    my_archives: list[dict[str, Any]] = []
    for arch in run.archives_json or []:
        if not isinstance(arch, dict):
            continue
        cards = owned_by_film_id.get(str(arch.get("film_id"))) or owned_by_video_id.get(
            str(arch.get("video_id"))
        )
        if not cards:
            continue
        my_archives.append(
            {
                **arch,
                "owned_copies": len(cards),
            }
        )

    lineup_payload: dict[str, Any] | None = None
    if score is not None:
        lineup_payload = {
            "lineup_id": str(score.lineup_id),
            "is_auto_renewed": bool(score.lineup.is_auto_renewed) if score.lineup else False,
            "metric_used": score.metric_used,
            "config_version": score.config_version,
            "total_chips": score.total_chips,
            "base_multi": round(score.base_multi, 4),
            "times_multi": round(score.times_multi, 4),
            "total_multi": round(score.total_multi, 4),
            "final_score": score.final_score,
            "percentile_rank": score.percentile_rank,
            "rank_position": score.rank_position,
            "active_players_count": score.active_players_count,
            "combos": score.combos_json or [],
            "breakdown": score.breakdown_json or {},
            "recalc_count": score.recalc_count,
        }

    return {
        "published": True,
        "status": "published",
        "week_key": target_wk,
        "week_start_date": run.week_start_date.isoformat(),
        "published_at": run.published_at.isoformat() if run.published_at else None,
        "metric_used": run.metric_used,
        "config_version": run.config_version,
        "recalc_count": run.recalc_count,
        "last_recalc_at": run.last_recalc_at.isoformat() if run.last_recalc_at else None,
        "played": lineup_payload is not None,
        "lineup_score": lineup_payload,
        "collection_events": {
            "upgrades": my_upgrades,
            "archives": my_archives,
        },
        "global_upgrades": run.upgrades_json or [],
        "global_archives": run.archives_json or [],
    }
