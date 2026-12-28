"""Sprint 1 10,000-Pack Statistical Simulations & Reproducible Log Tests (EPIC-03 E3-S1..S5).

Validates the exact 8-step SPEC §3.2 production engine on BOTH:
  1. Reduced Phase 1 manual pool (50 films: including scarce high rarities & upcoming novelties)
  2. Full Phase 2 pool (200 films across all 7 rarities)
Plus:
  - God Pack with < 5 Epic+ active films (steps down cleanly, zero duplicates)
  - Slot novelty fallback when 0 upcoming films exist (week 0)
  - Pity Mythic (200) / Iconic (500) kept armed when rarity absent from pool, reset only when delivered
  - Parametric `marquee_cameo` drawn from published Top 20 (or rare-first active pool fallback)
  - 3h / max 2 free pack cadence + unlimited Shards purchase
  - Walkout trigger on game value (Gold/Glitch case, >=2 stickers, or Epic+ sticker on Common)
  - Reproducible `BoosterOpenLog` persisted in PostgreSQL
"""

from __future__ import annotations

import random
import uuid
from collections import Counter
from datetime import date, datetime, timedelta, timezone

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import (
    DEFAULT_GAME_CONFIGS,
    FilmStatus,
    HoloVariant,
    RARITY_RANK,
    Rarity,
    STICKER_METADATA_BY_CODE,
)
from app.models.film import BoosterOpenLog, CardSticker, Film, FilmWeeklyStat
from app.models.user import User
from app.services.booster_service import (
    BoosterRngEngine,
    PoolFilmCandidate,
    compute_recharge_state,
    open_booster_atomic,
)
from app.services.case_service import evaluate_walkout
from app.services.film_pool_service import import_film_from_tmdb, publish_weekly_stats, upsert_weekly_stats_batch
from app.services.sticker_service import load_parametric_sticker_pools


def _build_synthetic_pool(total_films: int, *, include_mythic_iconic: bool = True, upcoming_count: int = 6) -> list[PoolFilmCandidate]:
    """Construct a realistic cinema pool of `total_films` (e.g. 50 or 200) across rarities and weeks."""
    if include_mythic_iconic:
        rarity_shares = [
            ("common", 0.44),
            ("uncommon", 0.24),
            ("rare", 0.14),
            ("epic", 0.08),
            ("legendary", 0.05),
            ("mythic", 0.03),
            ("iconic", 0.02),
        ]
    else:
        rarity_shares = [
            ("common", 0.50),
            ("uncommon", 0.28),
            ("rare", 0.14),
            ("epic", 0.05),
            ("legendary", 0.03),
        ]

    rarities_list: list[str] = []
    for rar, share in rarity_shares:
        count = max(1, int(round(total_films * share)))
        rarities_list.extend([rar] * count)
    while len(rarities_list) < total_films:
        rarities_list.append("common")
    rarities_list = rarities_list[:total_films]

    pool: list[PoolFilmCandidate] = []
    # Assign UPCOMING across rarities evenly (following M§3.2 wave diversity: Common..Iconic)
    upcoming_indices: set[int] = set()
    if upcoming_count > 0:
        # Ensure at least 1 upcoming per present rarity when upcoming_count >= 7, then fill remaining
        by_rar_first: dict[str, int] = {}
        for idx, rar in enumerate(rarities_list):
            if rar not in by_rar_first:
                by_rar_first[rar] = idx
        for rar in ("common", "uncommon", "rare", "epic", "legendary", "mythic", "iconic"):
            if rar in by_rar_first and len(upcoming_indices) < upcoming_count:
                upcoming_indices.add(by_rar_first[rar])
        for idx in range(len(rarities_list)):
            if len(upcoming_indices) >= upcoming_count:
                break
            upcoming_indices.add(idx)

    for idx, rar in enumerate(rarities_list):
        is_up = idx in upcoming_indices
        status = FilmStatus.UPCOMING.value if is_up else FilmStatus.IN_THEATERS.value
        week_num = 0 if is_up else ((idx % 6) + 1)
        pool.append(
            PoolFilmCandidate(
                id=f"f-{idx}",
                video_id=f"film_{10000 + idx}",
                rarity=rar,
                status=status,
                week_number=week_num,
                effective_release_date=date(2026, 12, 16) if is_up else date(2026, 11, 18),
            )
        )
    return pool


def test_simulation_10000_packs_reduced_50_film_pool() -> None:
    """E3-S4: 10,000 packs on a 50-film Phase 1 pool — zero crash, zero dups, accurate rates & novelty slot."""
    pool = _build_synthetic_pool(50, include_mythic_iconic=True, upcoming_count=6)
    engine = BoosterRngEngine(rng=random.Random(20261206))

    n_packs = 10_000
    god_packs = 0
    novelty_packs = 0
    case_counts: Counter[str] = Counter()
    common_cases: Counter[str] = Counter()
    sticker_card_hits = 0
    s1_hits = 0
    s4_hits = 0
    pity = {"epic": 0, "legendary": 0, "mythic": 0, "iconic": 0}

    for i in range(n_packs):
        res = engine.roll_pack_from_pool(pool, pity_counters=pity, seed_label=f"sim50-{i}")
        pity = res.pity_after
        assert len(res.cards) == 5
        # Zero duplicate films within any pack
        assert len({c.candidate.video_id for c in res.cards}) == 5
        # Ascending rarity order (climax last)
        ranks = [RARITY_RANK[c.actual_rarity] for c in res.cards]
        assert ranks == sorted(ranks)

        if res.is_god_pack:
            god_packs += 1
        if any(c.candidate.status == FilmStatus.UPCOMING.value for c in res.cards):
            novelty_packs += 1

        for c in res.cards:
            case_counts[c.case_finish.code] += 1
            if c.actual_rarity == Rarity.COMMON.value:
                common_cases[c.case_finish.code] += 1
            bonus_st = [s for s in c.stickers if s["id"] != "god_pull"]
            assert len(bonus_st) <= 3
            if bonus_st:
                sticker_card_hits += 1
            if c.candidate.status == FilmStatus.IN_THEATERS.value:
                if c.candidate.week_number == 1:
                    s1_hits += 1
                elif c.candidate.week_number >= 4:
                    s4_hits += 1

    total_cards = n_packs * 5
    # Novelty slot delivers an UPCOMING film in 100% of packs
    assert novelty_packs == n_packs
    # God Packs around 0.15% (~15 expected)
    assert 3 <= god_packs <= 35
    # Independent case distribution on ALL cards AND specifically on Common cards!
    assert abs(case_counts[HoloVariant.HOLO_FOIL.value] / total_cards - 0.06) < 0.008
    assert abs(case_counts[HoloVariant.HOLO_PRISMATIC.value] / total_cards - 0.02) < 0.005
    assert abs(case_counts[HoloVariant.HOLO_GOLD.value] / total_cards - 0.005) < 0.003
    # Common cards MUST receive special cases too (HOLO_ELIGIBLE_RARITIES removed!)
    common_total = sum(common_cases.values())
    assert common_cases[HoloVariant.HOLO_FOIL.value] / common_total > 0.045
    assert common_cases[HoloVariant.HOLO_GOLD.value] > 0
    # Sticker density with M§5.1 (07/12) 1 guaranteed sticker/pack + 10% independent: ~1.5 stickers/pack, 0 empty packs
    assert 0.25 <= (sticker_card_hits / total_cards) <= 0.31
    # Headliner weighting works (S1 weighted x3 vs S4+ x1 -> average per-film hit rate much higher)
    s1_films = sum(1 for f in pool if f.status == FilmStatus.IN_THEATERS.value and f.week_number == 1)
    s4_films = sum(1 for f in pool if f.status == FilmStatus.IN_THEATERS.value and f.week_number >= 4)
    assert (s1_hits / s1_films) > 1.8 * (s4_hits / s4_films)


def test_simulation_10000_packs_full_200_film_pool() -> None:
    """E3-S4: 10,000 packs on a 200-film Phase 2 pool — validates exact standard rarity table & independent cases."""
    pool = _build_synthetic_pool(200, include_mythic_iconic=True, upcoming_count=20)
    engine = BoosterRngEngine(rng=random.Random(20261207))

    std_rarities: Counter[str] = Counter()
    std_packs = 0
    case_counts: Counter[str] = Counter()

    for i in range(10_000):
        res = engine.roll_pack_from_pool(pool, seed_label=f"sim200-{i}")
        assert len(res.cards) == 5
        assert len({c.candidate.video_id for c in res.cards}) == 5
        if not res.is_god_pack:
            std_packs += 1
            for c in res.cards:
                std_rarities[c.actual_rarity] += 1
        for c in res.cards:
            case_counts[c.case_finish.code] += 1

    # Check rarity alignment on non-novelty-distorted distribution (exact M§3.4 rates within tolerance)
    total_std = std_packs * 5
    expected = DEFAULT_GAME_CONFIGS["booster_probabilities"]["standard_table"]
    for rar, target_p in expected.items():
        obs = std_rarities[rar] / total_std
        assert abs(obs - target_p) < 0.015, f"200-film pool rarity '{rar}': obs={obs:.4f} vs {target_p:.4f}"

    total_cards = 50_000
    assert abs(case_counts[HoloVariant.HOLO_FOIL.value] / total_cards - 0.06) < 0.008
    assert abs(case_counts[HoloVariant.HOLO_PRISMATIC.value] / total_cards - 0.02) < 0.005


def test_simulation_10000_packs_guaranteed_sticker_vs_legacy_zero() -> None:
    """M§5.1 & §6.1 (07/12): 10,000-pack verification for guaranteed_stickers_per_pack=1 AND =0 regression."""
    pool = _build_synthetic_pool(60, include_mythic_iconic=True, upcoming_count=8)
    epic_plus_codes = {
        code
        for code, meta in STICKER_METADATA_BY_CODE.items()
        if meta.get("collection") == "permanent"
        and RARITY_RANK.get(str(meta.get("rarity", "common")), 0) >= RARITY_RANK["epic"]
    }
    x15_codes = {"copie_zero", "carte_blanche"}

    def _run_sim(guaranteed_per_pack: int, n_packs: int, seed: int) -> dict[str, float]:
        cfg = dict(
            DEFAULT_GAME_CONFIGS["booster_probabilities"],
            guaranteed_stickers_per_pack=guaranteed_per_pack,
        )
        engine = BoosterRngEngine(booster_probs=cfg, rng=random.Random(seed))
        packs_no_sticker = 0
        total_bonus_stickers = 0
        packs_with_epic_plus = 0
        packs_with_x15 = 0
        packs_with_carte_blanche = 0
        cards_2plus_stickers = 0
        cards_with_any_sticker = 0
        packs_with_walkout = 0

        for i in range(n_packs):
            res = engine.roll_pack_from_pool(pool, seed_label=f"gst-{guaranteed_per_pack}-{i}")
            pack_bonus_codes: list[str] = []
            pack_walkout = False
            for c in res.cards:
                bonus = [s["id"] for s in c.stickers if s["id"] != "god_pull"]
                assert len(bonus) == len(set(bonus)), "Duplicate sticker on same case!"
                assert len(c.stickers) <= 3, "Exceeded 3 stickers cap on case!"
                pack_bonus_codes.extend(bonus)
                if bonus:
                    cards_with_any_sticker += 1
                if len(bonus) >= 2:
                    cards_2plus_stickers += 1
                if c.walkout_triggered:
                    pack_walkout = True
            total_bonus_stickers += len(pack_bonus_codes)
            if not pack_bonus_codes:
                packs_no_sticker += 1
            if any(code in epic_plus_codes for code in pack_bonus_codes):
                packs_with_epic_plus += 1
            if any(code in x15_codes for code in pack_bonus_codes):
                packs_with_x15 += 1
            if "carte_blanche" in pack_bonus_codes:
                packs_with_carte_blanche += 1
            if pack_walkout:
                packs_with_walkout += 1

        return {
            "packs_no_sticker_rate": packs_no_sticker / n_packs,
            "stickers_per_pack": total_bonus_stickers / n_packs,
            "packs_epic_plus_rate": packs_with_epic_plus / n_packs,
            "packs_x15_rate": packs_with_x15 / n_packs,
            "packs_carte_blanche_rate": packs_with_carte_blanche / n_packs,
            "cards_2plus_per_pack": cards_2plus_stickers / n_packs,
            "cards_any_sticker_rate": cards_with_any_sticker / (n_packs * 5),
            "packs_walkout_rate": packs_with_walkout / n_packs,
        }

    # --- A. New rule: guaranteed_stickers_per_pack = 1 (10,000 packs) ---
    m1 = _run_sim(1, 10_000, seed=202612071)
    assert m1["packs_no_sticker_rate"] == 0.0
    assert abs(m1["stickers_per_pack"] - 1.50) / 1.50 <= 0.10, m1
    assert abs(m1["packs_epic_plus_rate"] - 0.102) / 0.102 <= 0.10, m1
    assert abs(m1["packs_x15_rate"] - 0.0105) / 0.0105 <= 0.10, m1
    assert abs(m1["cards_2plus_per_pack"] - 0.11) / 0.11 <= 0.10, m1
    # carte_blanche (0.15% -> ~15 hits on 10k packs, high Poisson variance -> also verify on 100k packs below)
    assert 0.0007 <= m1["packs_carte_blanche_rate"] <= 0.0028, m1

    # --- B. Legacy rollback: guaranteed_stickers_per_pack = 0 (10,000 packs) ---
    m0 = _run_sim(0, 10_000, seed=202612070)
    # Before 07/12: ~59% empty packs, ~0.50 stickers/pack, ~3.5% Epic+, ~0.35% x1.5, ~9.6% cards w/ sticker
    assert 0.56 <= m0["packs_no_sticker_rate"] <= 0.63, m0
    assert 0.45 <= m0["stickers_per_pack"] <= 0.55, m0
    assert 0.028 <= m0["packs_epic_plus_rate"] <= 0.042, m0
    assert 0.0015 <= m0["packs_x15_rate"] <= 0.0060, m0
    assert 0.085 <= m0["cards_any_sticker_rate"] <= 0.110, m0
    assert 0.010 <= m0["cards_2plus_per_pack"] <= 0.032, m0


def test_reduced_pool_edge_cases_arbitrated_06_12() -> None:
    """E3-S1: God Pack <5 Epic+, week-0 zero upcoming, pity kept armed when rarity absent, Walkout E3-S5."""
    # 1. Pool with ONLY 2 Epic+ films and 0 upcoming films (week 0)
    scarce_pool = [
        PoolFilmCandidate(id="l1", video_id="v_l1", rarity="legendary", status="IN_THEATERS", week_number=1),
        PoolFilmCandidate(id="e1", video_id="v_e1", rarity="epic", status="IN_THEATERS", week_number=1),
        *[
            PoolFilmCandidate(id=f"r{i}", video_id=f"v_r{i}", rarity="rare", status="IN_THEATERS", week_number=2)
            for i in range(4)
        ],
        *[
            PoolFilmCandidate(id=f"c{i}", video_id=f"v_c{i}", rarity="common", status="IN_THEATERS", week_number=3)
            for i in range(15)
        ],
    ]

    # Force God Pack (3x Epic + 2x Legendary) on pool with only 1 Legendary & 1 Epic ->
    # picks both v_l1 and v_e1, then steps down to Rare for the remaining 3 slots, ZERO duplicates!
    gp_cfg = dict(
        DEFAULT_GAME_CONFIGS["booster_probabilities"],
        god_pack_chance=1.0,
        god_pack_compositions=[
            {"weight": 1.0, "slots": ["epic", "epic", "epic", "legendary", "legendary"]}
        ],
    )
    gp_engine = BoosterRngEngine(booster_probs=gp_cfg, rng=random.Random(101))
    gp_res = gp_engine.roll_pack_from_pool(scarce_pool)
    assert gp_res.is_god_pack is True
    assert len(gp_res.cards) == 5
    assert len({c.candidate.video_id for c in gp_res.cards}) == 5
    assert {c.candidate.video_id for c in gp_res.cards if c.actual_rarity in ("epic", "legendary")} == {"v_e1", "v_l1"}

    # 2. Pity Mythic (200) & Iconic (500) when pool has NO Mythic/Iconic -> steps down to Legendary,
    #    resets Epic & Legendary pity, and KEEPS Mythic & Iconic pity armed!
    std_engine = BoosterRngEngine(
        booster_probs=dict(DEFAULT_GAME_CONFIGS["booster_probabilities"], god_pack_chance=0.0),
        rng=random.Random(202),
    )
    res_pity = std_engine.roll_pack_from_pool(
        scarce_pool,
        pity_counters={"epic": 30, "legendary": 80, "mythic": 200, "iconic": 500},
    )
    assert any(c.actual_rarity == "legendary" for c in res_pity.cards)
    assert res_pity.pity_after["epic"] == 0
    assert res_pity.pity_after["legendary"] == 0
    assert res_pity.pity_after["mythic"] >= 200  # Kept armed!
    assert res_pity.pity_after["iconic"] >= 500  # Kept armed!

    # 3. 4h recharge / cap 2 cadence (E3-S3, Manifeste §6.1 17/12/2026)
    eco = DEFAULT_GAME_CONFIGS["economy"]
    assert eco["booster_recharge_hours"] == 4
    assert eco["booster_max_charges"] == 2
    now = datetime(2026, 12, 17, 18, 0, tzinfo=timezone.utc)
    u = User(booster_charges=0, last_booster_recharge_at=now - timedelta(hours=4, minutes=30))
    charges, _, next_in = compute_recharge_state(u, eco, now=now)
    assert charges == 1
    assert 3 * 3600 < next_in <= 4 * 3600
    u_full = User(booster_charges=0, last_booster_recharge_at=now - timedelta(hours=10))
    charges_full, _, next_full = compute_recharge_state(u_full, eco, now=now)
    assert charges_full == 2
    assert next_full == 0

    # 4. Walkout strictly on cassette shell rarity (Manifeste §7, 07/12/2026)
    assert evaluate_walkout(current_rarity="legendary", case_tier=0, bonus_sticker_codes=[]) == (True, "rarity")
    assert evaluate_walkout(current_rarity="mythic", case_tier=0, bonus_sticker_codes=[]) == (True, "rarity")
    assert evaluate_walkout(current_rarity="iconic", case_tier=0, bonus_sticker_codes=[]) == (True, "rarity")
    assert evaluate_walkout(current_rarity="epic", case_tier=4, bonus_sticker_codes=["carte_blanche", "copie_zero"]) == (False, None)
    assert evaluate_walkout(current_rarity="common", case_tier=3, bonus_sticker_codes=[]) == (False, None)
    assert evaluate_walkout(current_rarity="common", case_tier=0, bonus_sticker_codes=["ticket_stub", "visa_cnc"]) == (False, None)
    assert evaluate_walkout(current_rarity="common", case_tier=0, bonus_sticker_codes=["llama"]) == (False, None)
    assert evaluate_walkout(current_rarity="common", case_tier=0, bonus_sticker_codes=["copie_zero"]) == (False, None)


@pytest.mark.asyncio
async def test_cinema_pool_live_open_reproducible_log_and_top20_cameo_pool(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    """E3-S2/S4: Live DB opening against `films` table logs `BoosterOpenLog` with reproducible seed & Top 20 cameo pool."""
    async with session_factory() as db:
        # Import 8 films into canonical `films` table (2 UPCOMING, 6 IN_THEATERS)
        for i in range(8):
            tmdb_id = 880000 + i
            is_up = i < 2
            payload = {
                "id": tmdb_id,
                "title": f"Film Cinéma {i}",
                "origin_country": ["FR"],
                "original_language": "fr",
                "runtime": 105,
                "release_date": (date.today() + timedelta(days=7)).isoformat() if is_up else "2026-11-25",
                "genres": [{"id": 18}],
                "credits": {
                    "cast": [{"name": f"TopStar {i}", "order": 0}],
                    "crew": [{"name": f"Réalisateur {i}", "job": "Director"}],
                },
                "release_dates": {"results": []},
                "images": {"posters": []},
                "videos": {"results": []},
            }
            rar = ["legendary", "epic", "rare", "rare", "uncommon", "uncommon", "common", "common"][i]
            await import_film_from_tmdb(
                db,
                tmdb_id=tmdb_id,
                actor="test",
                rarity=rar,
                film_status="UPCOMING" if is_up else "IN_THEATERS",
                week_number=0 if is_up else 1,
                tmdb_payload=payload,
                fetch_mdblist=False,
            )

        # Before 1st Top 20: parametric pool falls back to active pool (rare first)
        actors_pre, dirs_pre, src_pre = await load_parametric_sticker_pools(db)
        assert src_pre == "active_pool_rare_first"
        assert "TopStar 0" in actors_pre

        # Publish Top 20 containing ONLY film #0 -> marquee_cameo must now draw from Top 20!
        await upsert_weekly_stats_batch(
            db,
            week_key="2026-W49",
            week_start_date=date(2026, 12, 2),
            rows=[{"tmdb_id": 880000, "entrees": 350000, "rank": 1, "salles": 600}],
            actor="test",
        )
        await publish_weekly_stats(db, week_key="2026-W49", actor="test")
        actors_top, dirs_top, src_top = await load_parametric_sticker_pools(db)
        assert src_top == "top20:2026-W49"
        assert actors_top == ["TopStar 0"]
        assert dirs_top == ["Réalisateur 0"]

        # Open a pack with explicit deterministic seed -> verify BoosterOpenLog & pulled_before_release!
        user = User(is_guest=True, shards_balance=1000, booster_charges=2, bonus_boosters=0, tutorial_completed=True)
        db.add(user)
        await db.commit()
        uid = user.id

    async with session_factory() as db:
        opening = await open_booster_atomic(
            db,
            user_id=uid,
            booster_type="global",
            payment_mode="shards",
            rng_seed=123456789,
        )
        assert len(opening.cards) == 5
        assert len({c.video_id for c in opening.cards}) == 5
        # At least 1 card from UPCOMING novelty slot carries pulled_before_release=True!
        assert any(c.pulled_before_release for c in opening.cards)
        # M§5.1 (07/12): 1 guaranteed bonus sticker per pack, with ZERO player-facing guaranteed flag
        all_bonus_stickers = [
            st for c in opening.cards for st in (c.stickers or []) if st.id != "god_pull"
        ]
        assert len(all_bonus_stickers) >= 1
        for c in opening.cards:
            for st in c.stickers or []:
                assert "guaranteed" not in st.model_dump()

        log_row = (
            await db.execute(
                select(BoosterOpenLog).where(BoosterOpenLog.opening_id == opening.opening_id)
            )
        ).scalar_one_or_none()
        assert log_row is not None
        assert log_row.rng_seed == "123456789"
        assert len(log_row.config_version) == 16
        assert log_row.config_snapshot_json["booster_probabilities"]["guaranteed_stickers_per_pack"] == 1
        assert log_row.pool_snapshot_json["source"] == "films"
        assert log_row.pool_snapshot_json["parametric_pool_source"] == "top20:2026-W49"
        assert len(log_row.results_json) == 5
        guaranteed_logged = [
            code for entry in log_row.results_json for code in entry.get("guaranteed_stickers", [])
        ]
        assert len(guaranteed_logged) == 1
