"""Le Piquant (M§11.2) : gains du top 10 et palmarès du blog."""

from __future__ import annotations

from datetime import datetime, timezone

import pytest
from sqlalchemy import select

from app.core.constants import DEFAULT_GAME_CONFIGS
from app.models.film import ShardLedger
from app.models.lineup import WeeklyTapeReportRun
from app.services.box_office_blog_service import rewards_for
from app.services.lineup_service import wednesday_from_week_key
from test_floydbook import _published
from test_sprint4_epic08_trades_craft_recycle import _mk_linked_user

CFG = DEFAULT_GAME_CONFIGS["box_office_rewards"]


async def _week(db, key, status="published"):
    db.add(WeeklyTapeReportRun(week_key=key, week_start_date=wednesday_from_week_key(key), status=status, published_at=datetime.now(timezone.utc)))
    await db.commit()


def test_rewards_follow_the_number_of_players() -> None:
    assert rewards_for(1000, CFG) == [5000, 2500, 1250] + [500] * 7
    assert rewards_for(34, CFG) == [500, 250, 125] + [50] * 7
    assert rewards_for(137, CFG)[:4] == [685, 340, 170, 70]
    assert rewards_for(9000, CFG)[0] == 5000


@pytest.mark.asyncio
async def test_claim_once_with_ties_and_past_weeks(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "piquant_a")
    hb, b = await _mk_linked_user(client, db_session, "piquant_b")
    hc, c = await _mk_linked_user(client, db_session, "piquant_c")
    start = {u.id: u.shards_balance for u in (a, b, c)}
    for week, status in (("2026-W51", "published"), ("2026-W52", "published"), ("2026-W53", "locked")):
        await _week(db_session, week, status)
    await _published(db_session, a, "2026-W51", score=900, percentile=1, combos=["tour_du_monde"])  # avant l'ouverture des gains
    await _published(db_session, a, "2026-W52", score=800, percentile=1, combos=["double_real"])
    await _published(db_session, b, "2026-W52", score=800, percentile=2, combos=[])
    await _published(db_session, c, "2026-W52", score=5000, percentile=None, combos=[], auto=True)  # reconduite : hors classement
    await _published(db_session, c, "2026-W53", score=5000, percentile=1, combos=[])  # pas encore publiée

    blog = (await client.get("/api/box-office-hebdo/blog", headers=hb)).json()
    assert [(w["week_key"], w["date"], w["players"], w["score"], w["second"]) for w in blog["weeks"]] == [
        ("2026-W51", "2026-12-23", 1, 900, None),
        ("2026-W52", "2026-12-30", 2, 800, 800),
    ]
    assert blog["weeks"][0]["winner"]["handle"] == "piquant_a" and blog["weeks"][0]["combos"] == ["tour_du_monde"]
    assert blog["rewards"][:4] == [500, 250, 125, 50]
    assert blog["pending"] == [{"week_key": "2026-W52", "place": 1, "bobines": 500}]  # à égalité, les deux gagnent

    for headers, user, won in ((ha, a, 500), (hb, b, 500), (hc, c, 0)):
        first = (await client.post("/api/box-office-hebdo/rewards/claim", headers=headers)).json()
        assert first == {"bobines": won, "shards_balance": start[user.id] + won}
        again = (await client.post("/api/box-office-hebdo/rewards/claim", headers=headers)).json()
        assert again == {"bobines": 0, "shards_balance": start[user.id] + won}
    moves = (await db_session.execute(select(ShardLedger).where(ShardLedger.motif == "box_office"))).scalars().all()
    assert sorted(m.ref_id for m in moves) == ["box_office:2026-W52"] * 2
    assert (await client.get("/api/box-office-hebdo/blog", headers=ha)).json()["pending"] == []


@pytest.mark.asyncio
async def test_blog_is_public_and_handles_a_week_without_players(client, db_session) -> None:
    empty = (await client.get("/api/box-office-hebdo/blog")).json()
    assert empty["weeks"] == [] and empty["pending"] == [] and empty["rewards"] == []
    await _week(db_session, "2026-W52")
    blog = (await client.get("/api/box-office-hebdo/blog")).json()
    assert blog["weeks"][0]["winner"] is None and blog["weeks"][0]["score"] is None
    assert (await client.post("/api/box-office-hebdo/rewards/claim")).status_code == 401
