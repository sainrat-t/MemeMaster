"""Le Piquant, le blog d'Erickson (M§11.2) : les faits de la semaine, le palmarès et les gains du top 10.

Le serveur ne donne que des faits ; l'app en tire les textes. Les places se lisent dans les scores publiés, hors
programmations reconduites : deux cinémas à égalité ont la même place, donc le même gain. Le montant est figé quand
le joueur le prend (`box_office_rewards`) : une correction du Tape Report ne reprend jamais des Bobines.
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import ShardLedgerMotif
from app.core.game_config import get_game_config
from app.models.cine_club import BoxOfficeReward
from app.models.lineup import Lineup, LineupScore, WeeklyTapeReportRun
from app.models.user import User
from app.services.cine_club_service import get_box_office_hebdo_summary, get_weekly_hall_of_fame
from app.services.ledger_service import record_shard_movement


def rewards_for(players: int, cfg: dict[str, Any]) -> list[int]:
    """Gains de la 1re à la 10e place, selon le nombre de cinémas classés. Arrondis à 5 Bobines."""
    first = min(max(int(cfg["min_first"]), int(cfg["per_player"]) * players), int(cfg["max_first"]))
    return [5 * round(first * share / 5) for share in cfg["shares"]]


def _ranked():
    """Chaque score classé d'une semaine publiée, avec sa place et le nombre de cinémas classés."""
    week = LineupScore.week_key
    return (
        select(
            week.label("week_key"),
            WeeklyTapeReportRun.week_start_date.label("start"),
            LineupScore.user_id.label("user_id"),
            LineupScore.final_score.label("score"),
            LineupScore.combos_json.label("combos"),
            func.rank().over(partition_by=week, order_by=LineupScore.final_score.desc()).label("place"),
            func.row_number()
            .over(partition_by=week, order_by=(LineupScore.final_score.desc(), LineupScore.user_id))
            .label("line"),
            func.count().over(partition_by=week).label("players"),
        )
        .join(Lineup, Lineup.id == LineupScore.lineup_id)
        .join(WeeklyTapeReportRun, WeeklyTapeReportRun.week_key == week)
        .where(
            WeeklyTapeReportRun.status == "published",
            LineupScore.is_published.is_(True),
            Lineup.is_auto_renewed.is_(False),
            LineupScore.final_score > 0,
        )
        .subquery()
    )


async def pending_rewards(session: AsyncSession, user: User, cfg: dict[str, Any]) -> list[dict[str, Any]]:
    r = _ranked()
    rows = await session.execute(
        select(r.c.week_key, r.c.place, r.c.players)
        .outerjoin(BoxOfficeReward, (BoxOfficeReward.user_id == r.c.user_id) & (BoxOfficeReward.week_key == r.c.week_key))
        .where(
            r.c.user_id == user.id,
            r.c.place <= len(cfg["shares"]),
            r.c.week_key >= cfg["start_week"],
            BoxOfficeReward.week_key.is_(None),
        )
        .order_by(r.c.week_key)
    )
    return [
        {"week_key": week, "place": int(place), "bobines": rewards_for(players, cfg)[place - 1]}
        for week, place, players in rows
    ]


async def claim_rewards(session: AsyncSession, user: User) -> dict[str, Any]:
    """Crédite tous les gains en attente, une seule fois chacun."""
    cfg = await get_game_config(session, "box_office_rewards")
    locked = (
        await session.execute(
            select(User).where(User.id == user.id).with_for_update().execution_options(populate_existing=True)
        )
    ).scalar_one()
    total = 0
    for reward in await pending_rewards(session, locked, cfg):
        added = await session.execute(
            insert(BoxOfficeReward).values(user_id=locked.id, **reward).on_conflict_do_nothing()
        )
        if not added.rowcount:
            continue
        total += reward["bobines"]
        locked.shards_balance += reward["bobines"]
        record_shard_movement(
            session,
            user_id=locked.id,
            delta=reward["bobines"],
            balance_after=locked.shards_balance,
            motif=ShardLedgerMotif.BOX_OFFICE.value,
            ref_id=f"box_office:{reward['week_key']}",
        )
    await session.commit()
    return {"bobines": total, "shards_balance": locked.shards_balance}


async def get_blog(session: AsyncSession, user: User | None) -> dict[str, Any]:
    cfg = await get_game_config(session, "box_office_rewards")
    summary = await get_box_office_hebdo_summary(session, user=user)
    week = summary["week_key"]
    fame = await get_weekly_hall_of_fame(session, week_key=week) if week else {"entries": []}

    # Le palmarès : toutes les semaines publiées, même celles où personne n'a joué
    r = _ranked()
    top = (
        await session.execute(select(r, User).join(User, User.id == r.c.user_id).where(r.c.line <= 2).order_by(r.c.line))
    ).all()
    by_week: dict[str, list[Any]] = {}
    for row in top:
        by_week.setdefault(row.week_key, []).append(row)
    runs = await session.execute(
        select(WeeklyTapeReportRun.week_key, WeeklyTapeReportRun.week_start_date)
        .where(WeeklyTapeReportRun.status == "published")
        .order_by(WeeklyTapeReportRun.week_start_date)
    )
    weeks = []
    for key, start in runs:
        rows = by_week.get(key, [])
        first = rows[0] if rows else None
        weeks.append(
            {
                "week_key": key,
                "date": (start + timedelta(days=7)).isoformat(),  # le mercredi du Tape Report
                "players": int(first.players) if first else 0,
                "winner": {
                    "user_id": str(first.user_id),
                    "handle": first.User.username or f"joueur_{str(first.user_id)[:6]}",
                    "avatar": first.User.avatar_json,
                }
                if first
                else None,
                "score": int(first.score) if first else None,
                "second": int(rows[1].score) if len(rows) > 1 else None,
                "combos": [c["code"] for c in (first.combos or []) if c.get("code")] if first else [],
            }
        )

    # Les combos du Meilleur Coup Indé, par leur code : l'app en fait une phrase
    exploits = [e for e in fame["entries"] if e["category"] != "box_office_king"]
    for e in exploits:
        if e["category"] == "meilleur_coup_inde":
            combos = await session.scalar(
                select(LineupScore.combos_json).where(LineupScore.week_key == week, LineupScore.user_id == e["user_id"])
            )
            e["combos"] = [c["code"] for c in combos or [] if c.get("code")]

    players = next((w["players"] for w in weeks if w["week_key"] == week), 0)
    return {
        "week": summary,
        "exploits": exploits,
        "weeks": weeks,
        "rewards": rewards_for(players, cfg) if week and week >= cfg["start_week"] else [],
        "pending": await pending_rewards(session, user, cfg) if user else [],
    }
