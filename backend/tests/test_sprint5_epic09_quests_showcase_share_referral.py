"""Sprint 5 EPIC-09 tests:
1. Quests/achievements Shorts cleanup + 250 Bobines daily routine traced in `shard_ledger` (`quete`)
   + guest cinema onboarding starter packs (5 playable films + SKIP keeps remaining bonus packs).
2. Public cinema showcase `/@pseudo` airtightness:
   - hidden before Tuesday 17h01 (Europe/Paris)
   - visible after Tuesday 17h01 with ZERO current-week scores before Tape Report publication
   - best published scores & cinema PNG export after Tape Report publication.
3. Tape Report shareable PNG export (404 before publish, 200 + valid PNG 9:16 & 16:9 after publish).
4. Referral program: tutorial + linked account gating, dynamic `game_config` monthly cap,
   and `shard_ledger` tracking with motif `parrainage`.
"""

from __future__ import annotations

import uuid
from datetime import date, datetime, timezone
from io import BytesIO
from zoneinfo import ZoneInfo

import pytest
from httpx import AsyncClient
from PIL import Image
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import (
    FilmStatus,
    HoloVariant,
    OBSOLETE_SHORTS_ACHIEVEMENT_CODES,
    ShardLedgerMotif,
)
from app.models.config import GameConfig
from app.models.film import Film, FilmCareerStat, FilmWeeklyStat, ShardLedger
from app.models.game import Quest, UserCard
from app.models.user import User
from app.services.cinema_tape_report_service import publish_cinema_tape_report
from app.services.film_pool_service import sync_film_to_short_catalog
from app.services.lineup_service import lock_week_lineups, put_draft_lineup
from app.services.showcase_service import get_public_showcase, render_showcase_png

PARIS_TZ = ZoneInfo("Europe/Paris")


async def _mk_cinema_film(
    db: AsyncSession,
    *,
    tmdb_id: int,
    title: str,
    country: str = "FR",
    genres: list[str] | None = None,
    rarity: str = "common",
    status_val: str = FilmStatus.IN_THEATERS.value,
) -> Film:
    film = Film(
        tmdb_id=tmdb_id,
        video_id=f"film_{tmdb_id}",
        title=title,
        origin_country=country,
        genres_json=genres or ["DRA"],
        cast_json=[f"Acteur {tmdb_id}A", f"Acteur {tmdb_id}B", f"Acteur {tmdb_id}C"],
        directors_json=[f"Real {tmdb_id}"],
        runtime_minutes=112,
        release_date=date(2026, 12, 2),
        effective_release_date=date(2026, 12, 2),
        release_copies=240,
        status=status_val,
        week_number=2,
        current_rarity=rarity,
        initial_rarity=rarity,
        critic_score=78,
        source="manual",
    )
    db.add(film)
    await db.flush()
    db.add(FilmCareerStat(film_id=film.id))
    await sync_film_to_short_catalog(db, film)
    return film


async def _mk_linked_user(
    client: AsyncClient,
    db: AsyncSession,
    *,
    username: str,
    provider_uid: str,
) -> tuple[dict[str, str], User]:
    auth = await client.post(
        "/api/auth/oauth/google/callback",
        json={"mock_provider_user_id": provider_uid, "mock_email": f"{username}@filmarena.test"},
    )
    assert auth.status_code == 200, auth.text
    headers = {"Authorization": f"Bearer {auth.json()['access_token']}"}
    u_resp = await client.patch("/api/auth/me/username", json={"username": username}, headers=headers)
    assert u_resp.status_code == 200, u_resp.text
    user = await db.get(User, uuid.UUID(auth.json()["user"]["id"]))
    assert user is not None
    return headers, user


@pytest.mark.asyncio
async def test_quests_shorts_cleanup_and_250_bobines_daily_routine_ledger(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    guest = await client.post("/api/auth/guest")
    assert guest.status_code == 201
    user_id = uuid.UUID(guest.json()["user"]["id"])
    headers = {"Authorization": f"Bearer {guest.json()['access_token']}"}

    # 1. Verify NO Shorts / archetype quests or obsolete achievements remain active
    q_resp = await client.get("/api/quests", headers=headers)
    assert q_resp.status_code == 200
    quests = q_resp.json()["quests"]
    q_codes = {q["code"] for q in quests}
    assert "weekly_submit_short" not in q_codes
    assert "daily_pull_gaming" not in q_codes
    daily_quests = [q for q in quests if q["frequency"] == "daily"]
    assert len(daily_quests) == 3

    ach_resp = await client.get("/api/achievements", headers=headers)
    assert ach_resp.status_code == 200
    ach_codes = {a["code"] for a in ach_resp.json()}
    assert ach_codes.isdisjoint(OBSOLETE_SHORTS_ACHIEVEMENT_CODES)
    # All quest & achievement copy must be clean French (zero MemeMasters / Lost Media / Spools)
    for item in quests + ach_resp.json():
        blob = f"{item['title']} {item['description']}".lower()
        assert "mememasters" not in blob
        assert "lost media" not in blob
        assert "spools" not in blob
        assert "short" not in blob

    # 2. Complete the full daily routine naturally:
    #    - daily login (+50 Bobines)
    #    - open 2 free tutorial packs (completes daily_open_1_booster + daily_open_2_boosters)
    #    - recycle 2 cards (completes daily_recycle_2_cards)
    login_resp = await client.post("/api/auth/daily-login", headers=headers)
    assert login_resp.status_code == 200
    assert login_resp.json()["reward_shards"] == 50

    p1 = await client.post("/api/boosters/open", headers=headers)
    p2 = await client.post("/api/boosters/open", headers=headers)
    assert p1.status_code == 200 and p2.status_code == 200
    cards_to_recycle = p1.json()["cards"][:2]
    for c in cards_to_recycle:
        rec = await client.post(f"/api/cards/{c['id']}/recycle", headers=headers)
        assert rec.status_code == 200

    # Claim all 3 daily quests -> 50 + 50 + (50 + 50 daily bonus) = 200 Bobines (+ 50 daily login = 250 Bobines!)
    quest_total = 0
    bonus_total = 0
    for dq in daily_quests:
        cl = await client.post(f"/api/quests/{dq['code']}/claim", headers=headers)
        assert cl.status_code == 200, cl.text
        quest_total += cl.json()["reward_shards"]
        bonus_total += cl.json()["bonus_shards"]

    assert quest_total == 150
    assert bonus_total == 50

    # Verify shard_ledger recorded all routine Bobines with motif == 'quete' (total routine >= 250)
    async with session_factory() as db:
        entries = (
            await db.execute(
                select(ShardLedger).where(
                    ShardLedger.user_id == user_id,
                    ShardLedger.motif == ShardLedgerMotif.QUETE.value,
                )
            )
        ).scalars().all()
        routine_entries = [
            e
            for e in entries
            if (e.ref_id or "").startswith(("daily_login:", "daily_", "daily_bonus:"))
        ]
        assert sum(e.delta for e in routine_entries) == 250


@pytest.mark.asyncio
async def test_onboarding_cinema_pool_5_playable_films_and_skip_preserves_packs(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    async with session_factory() as db:
        rarities = ["common", "common", "uncommon", "uncommon", "rare", "epic"]
        for i, rar in enumerate(rarities, start=1):
            await _mk_cinema_film(
                db,
                tmdb_id=950100 + i,
                title=f"Film Tuto {i}",
                genres=["DRA", "COM"],
                rarity=rar,
            )
        await db.commit()

    guest = await client.post("/api/auth/guest")
    assert guest.status_code == 201
    assert guest.json()["user"]["bonus_boosters"] >= 5
    headers = {"Authorization": f"Bearer {guest.json()['access_token']}"}

    # Open Pack #1 -> 5 distinct playable cinema films with film_id populated
    p1 = await client.post("/api/boosters/open", headers=headers, json={"booster_type": "global", "payment_mode": "bonus"})
    assert p1.status_code == 200, p1.text
    cards = p1.json()["cards"]
    assert len(cards) == 5
    assert len({c["film_id"] for c in cards if c["film_id"]}) == 5
    remaining_before_skip = p1.json()["remaining_bonus_boosters"]
    assert remaining_before_skip >= 4

    # SKIP tutorial -> must preserve remaining bonus packs!
    comp = await client.post("/api/auth/tutorial/complete", headers=headers)
    assert comp.status_code == 200
    assert comp.json()["tutorial_completed"] is True
    assert comp.json()["bonus_boosters"] == remaining_before_skip


@pytest.mark.asyncio
async def test_public_showcase_airtightness_17h01_and_tape_report_share_png(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    # Target cinema week: Wednesday 2026-12-09 (2026-W50) -> lock Tuesday 2026-12-08 17h00 Paris, fog lift 17h01 Paris
    week_key = "2026-W50"
    tue_16_59_paris = datetime(2026, 12, 8, 16, 59, tzinfo=PARIS_TZ).astimezone(timezone.utc)
    tue_17_00_paris = datetime(2026, 12, 8, 17, 0, tzinfo=PARIS_TZ).astimezone(timezone.utc)
    tue_17_00_30_paris = datetime(2026, 12, 8, 17, 0, 30, tzinfo=PARIS_TZ).astimezone(timezone.utc)
    tue_17_02_paris = datetime(2026, 12, 8, 17, 2, tzinfo=PARIS_TZ).astimezone(timezone.utc)
    wed_15_05_paris = datetime(2026, 12, 9, 15, 5, tzinfo=PARIS_TZ).astimezone(timezone.utc)

    async with session_factory() as db:
        headers, user = await _mk_linked_user(
            client, db, username="CineVitrine", provider_uid="google-vitrine-s5"
        )
        films: list[Film] = []
        cards: list[UserCard] = []
        genres_list = [["DRA"], ["SF"], ["COM"], ["THR"], ["ANI"]]
        for i in range(5):
            f = await _mk_cinema_film(
                db,
                tmdb_id=960200 + i,
                title=f"Chef d'œuvre {i + 1}",
                country="FR",
                genres=genres_list[i],
                rarity="rare" if i < 4 else "epic",
            )
            films.append(f)
            c = UserCard(
                user_id=user.id,
                video_id=f.video_id,
                film_id=f.id,
                rarity_at_pull=f.current_rarity,
                holo_variant=HoloVariant.HOLO_GOLD.value if i == 0 else HoloVariant.NONE.value,
                case_finish_code=HoloVariant.HOLO_GOLD.value if i == 0 else HoloVariant.NONE.value,
                stickers_json=[
                    {"id": "ticket_stub", "zone": "top_left", "x": 152, "y": 118, "rot": 0.0, "scale": 1.0}
                ]
                if i == 0
                else [],
            )
            db.add(c)
            await db.flush()
            cards.append(c)

        # Compose draft before lock (16:59 Paris), then lock atomically at Tuesday 17:00 Paris
        await put_draft_lineup(
            db,
            user=user,
            slots_payload=[{"room_number": idx + 1, "user_card_id": cards[idx].id} for idx in range(5)],
            week_key=week_key,
            now=tue_16_59_paris,
        )
        await lock_week_lineups(db, week_key=week_key, now=tue_17_00_paris)
        await db.commit()
        card_ids = [str(c.id) for c in cards[:3]]

    # Configure favorite cassettes in showcase
    put_sc = await client.put("/api/showcase", json={"card_ids": card_ids}, headers=headers)
    assert put_sc.status_code == 200, put_sc.text

    # 1a. BEFORE Tuesday 17h00 (16:59 Paris): draft 2026-W50 MUST NOT leak!
    async with session_factory() as db:
        sc_pre_lock = await get_public_showcase(db, "CineVitrine", now=tue_16_59_paris)
        assert sc_pre_lock.current_lineup is not None
        assert sc_pre_lock.current_lineup.week_key != week_key
        assert sc_pre_lock.current_lineup.rooms == []
        assert sc_pre_lock.best_scores == []

    # 1b. AFTER 17h00 lock, BEFORE 17h01 fog lift (17:00:30 Paris): 2026-W50 MUST stay hidden!
    async with session_factory() as db:
        sc_before_fog = await get_public_showcase(db, "CineVitrine", now=tue_17_00_30_paris)
        assert sc_before_fog.current_lineup is not None
        assert sc_before_fog.current_lineup.week_key == week_key
        assert sc_before_fog.current_lineup.fog_lifted is False
        assert sc_before_fog.current_lineup.rooms == []
        assert sc_before_fog.best_scores == []

    # 2. AFTER Tuesday 17h01 AND BEFORE Tape Report publication:
    #    - 5 rooms ARE visible with cinema metadata
    #    - ZERO scores / numbers leaked (best_scores == [])
    #    - Tape Report share.png MUST return 404 (airtight!)
    async with session_factory() as db:
        sc_after_fog = await get_public_showcase(db, "CineVitrine", now=tue_17_02_paris)
        assert sc_after_fog.current_lineup is not None
        assert sc_after_fog.current_lineup.fog_lifted is True
        assert len(sc_after_fog.current_lineup.rooms) == 5
        assert sc_after_fog.current_lineup.rooms[0].case_display_name == "Gold"
        assert sc_after_fog.current_lineup.rooms[0].stickers_count == 1
        assert sc_after_fog.best_scores == []

    pre_png = await client.get(f"/api/tape-report/weeks/{week_key}/share.png?format=story", headers=headers)
    assert pre_png.status_code == 404

    # 3. Enter weekly box-office stats & publish Tape Report for 2026-W50
    async with session_factory() as db:
        for idx, f in enumerate(films):
            db.add(
                FilmWeeklyStat(
                    film_id=f.id,
                    week_key=week_key,
                    week_start_date=date(2026, 12, 9),
                    entrees=250_000 - idx * 30_000,
                    seances=8_000 - idx * 1_000,
                    salles=300,
                    rank=idx + 1,
                    critic_score_snapshot=78,
                    is_published=False,
                )
            )
        await db.commit()
        await publish_cinema_tape_report(db, week_key=week_key, actor="pytest", now=wed_15_05_paris)
        await db.commit()

        sc_published = await get_public_showcase(db, "CineVitrine", now=wed_15_05_paris)
        assert len(sc_published.best_scores) == 1
        assert sc_published.best_scores[0].week_key == week_key
        assert sc_published.best_scores[0].final_score > 0
        assert sc_published.best_scores[0].combos_count >= 1
        assert len(sc_published.cards) == 3

        # Cinema showcase PNG export works cleanly
        png_path = render_showcase_png(sc_published, fmt="og")
        assert png_path.exists()

    # 4. Tape Report share PNG endpoints return 200 + valid PNG (9:16 & 16:9)
    story_resp = await client.get(f"/api/tape-report/weeks/{week_key}/share.png?format=story", headers=headers)
    assert story_resp.status_code == 200
    assert story_resp.headers["content-type"] == "image/png"
    story_img = Image.open(BytesIO(story_resp.content))
    assert story_img.size == (1080, 1920)

    og_resp = await client.get(f"/api/tape-report/weeks/{week_key}/share.png?format=og", headers=headers)
    assert og_resp.status_code == 200
    assert og_resp.headers["content-type"] == "image/png"
    og_img = Image.open(BytesIO(og_resp.content))
    assert og_img.size == (1200, 630)

    latest_resp = await client.get("/api/tape-report/weeks/latest/share.png?format=story", headers=headers)
    assert latest_resp.status_code == 200
    assert latest_resp.headers["content-type"] == "image/png"


@pytest.mark.asyncio
async def test_referral_gating_monthly_cap_and_shard_ledger_parrainage(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    # Configure monthly cap = 1 + referrer/referee Bobines bonus in game_config to verify dynamic config + shard_ledger
    async with session_factory() as db:
        cfg = await db.get(GameConfig, "social_limits")
        assert cfg is not None
        updated = dict(cfg.value_json)
        updated["monthly_referrals_limit"] = 1
        updated["referral_referrer_shards"] = 75
        updated["referral_referee_shards"] = 25
        cfg.value_json = updated
        await db.commit()

    # Create OAuth referrer
    ref_auth = await client.post(
        "/api/auth/oauth/google/callback",
        json={"mock_provider_user_id": "parrain-s5-1", "mock_email": "parrain@filmarena.test"},
    )
    assert ref_auth.status_code == 200
    referrer_id = uuid.UUID(ref_auth.json()["user"]["id"])
    ref_headers = {"Authorization": f"Bearer {ref_auth.json()['access_token']}"}
    ref_code = ref_auth.json()["user"]["referral_code"]
    ref_boosters_0 = ref_auth.json()["user"]["bonus_boosters"]

    # Referee #1 arrives as guest with ref_code
    g1 = await client.post("/api/auth/guest", json={"referral_code": ref_code})
    assert g1.status_code == 201
    f1_id = uuid.UUID(g1.json()["user"]["id"])
    f1_headers = {"Authorization": f"Bearer {g1.json()['access_token']}"}

    # Step A: link account BEFORE tutorial -> MUST NOT grant reward yet
    up1 = await client.post(
        "/api/auth/oauth/discord/callback",
        json={"mock_provider_user_id": "filleul-s5-1"},
        headers=f1_headers,
    )
    assert up1.status_code == 200
    assert up1.json()["user"]["shards_balance"] == 0

    # Step B: complete tutorial -> NOW both conditions met -> credits packs + Bobines traced as 'parrainage'!
    tut1 = await client.post("/api/auth/tutorial/complete", headers=f1_headers)
    assert tut1.status_code == 200
    assert tut1.json()["shards_balance"] == 25

    async with session_factory() as db:
        ref_u = await db.get(User, referrer_id)
        assert ref_u is not None
        assert ref_u.bonus_boosters == ref_boosters_0 + 2
        assert ref_u.shards_balance == 75

        ledger_rows = (
            await db.execute(
                select(ShardLedger).where(
                    ShardLedger.motif == ShardLedgerMotif.PARRAINAGE.value,
                    ShardLedger.user_id.in_([referrer_id, f1_id]),
                )
            )
        ).scalars().all()
        by_uid = {row.user_id: row.delta for row in ledger_rows}
        assert by_uid[referrer_id] == 75
        assert by_uid[f1_id] == 25

    # Check GET /api/referrals/me reflects 1/1 monthly cap
    st_resp = await client.get("/api/referrals/me", headers=ref_headers)
    assert st_resp.status_code == 200
    assert st_resp.json()["rewarded_referrals_this_month"] == 1
    assert st_resp.json()["monthly_limit"] == 1

    # Referee #2 completes tutorial + links account in same month -> BLOCKED by monthly cap (1/1)!
    g2 = await client.post("/api/auth/guest", json={"referral_code": ref_code})
    assert g2.status_code == 201
    f2_headers = {"Authorization": f"Bearer {g2.json()['access_token']}"}
    await client.post("/api/auth/tutorial/complete", headers=f2_headers)
    up2 = await client.post(
        "/api/auth/oauth/discord/callback",
        json={"mock_provider_user_id": "filleul-s5-2"},
        headers=f2_headers,
    )
    assert up2.status_code == 200
    assert up2.json()["user"]["shards_balance"] == 0

    async with session_factory() as db:
        ref_u_after = await db.get(User, referrer_id)
        assert ref_u_after is not None
        assert ref_u_after.bonus_boosters == ref_boosters_0 + 2
        assert ref_u_after.shards_balance == 75
