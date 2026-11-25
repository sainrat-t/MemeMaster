"""Unit & statistical tests for the 20-sticker permanent collection, seasonal windows, and conditional triggers."""

from __future__ import annotations

import math
import random
from datetime import datetime, timedelta, timezone

from app.core.constants import (
    DEFAULT_STICKERS,
    FOUNDER_WINDOW_END,
    FOUNDER_WINDOW_START,
    STICKER_MAX_PER_CARD,
    StickerPoolType,
)
from app.services.card_presenter import compute_recycle_shards
from app.services.sticker_service import (
    StickerSpec,
    default_sticker_specs,
    roll_stickers_for_card,
    select_god_pack_sticker_indices,
)

EXPECTED_PERMANENT_RATES: dict[str, float] = {
    # Common (54% of pool -> 5.4%)
    "rewind": 0.013,
    "price_tag": 0.012,
    "hifi": 0.0105,
    "llama": 0.0095,
    "rec": 0.009,
    # Uncommon (26% -> 2.6%)
    "new_release": 0.0065,
    "late_fee": 0.0055,
    "loading": 0.005,
    "pixel_heart": 0.00475,
    "cursor": 0.00425,
    # Rare (13% -> 1.3%)
    "staff_pick": 0.004,
    "viral_alert": 0.0035,
    "deal_with_it": 0.003,
    "err_404": 0.0025,
    # Epic (5.4% -> 0.54%)
    "hologram": 0.0022,
    "midnight_show": 0.0018,
    "seen_it": 0.0014,
    # Legendary (1.5% -> 0.15%)
    "golden_spool": 0.0009,
    "vip_member": 0.0006,
    # Mythic (0.1% -> 0.01%)
    "master_tape": 0.0001,
}

EXPECTED_FOUNDER_RATES: dict[str, float] = {
    "first_comment": 0.01,
    "early_bird": 0.0085,
    "grand_opening": 0.007,
    "beta_tester": 0.005,
    "first_in_line": 0.004,
    "og": 0.0035,
    "founders_seal": 0.0014,
    "first_pressing": 0.0005,
    "numero_uno": 0.0001,
}


def test_default_permanent_and_founder_stickers_catalog_and_rates() -> None:
    specs = default_sticker_specs()
    permanent = [s for s in specs if s.pool_type == StickerPoolType.PERMANENT.value]
    assert len(permanent) == 20
    assert {s.code for s in permanent} == set(EXPECTED_PERMANENT_RATES.keys())

    total_rate = sum(s.drop_rate for s in permanent)
    assert math.isclose(total_rate, 0.10, rel_tol=1e-9, abs_tol=1e-12)

    for s in permanent:
        assert s.is_active is True
        assert math.isclose(s.drop_rate, EXPECTED_PERMANENT_RATES[s.code], rel_tol=1e-9)
        assert s.recycle_bonus == 0.0

    # Founder seasonal stickers: 9 active stickers summing to 4.00% on the 4-month window
    seasonal = [s for s in specs if s.pool_type == StickerPoolType.SEASONAL.value]
    founder_seasonal = [s for s in seasonal if s.code in EXPECTED_FOUNDER_RATES]
    assert len(founder_seasonal) == 9
    assert math.isclose(sum(s.drop_rate for s in founder_seasonal), 0.04, rel_tol=1e-9, abs_tol=1e-12)
    for s in founder_seasonal:
        assert s.is_active is True
        assert math.isclose(s.drop_rate, EXPECTED_FOUNDER_RATES[s.code], rel_tol=1e-9)
        assert s.starts_at == FOUNDER_WINDOW_START
        assert s.ends_at == FOUNDER_WINDOW_END
        assert s.recycle_bonus == 0.0

    # Holiday seasonal stickers remain seeded inactive by default
    holiday_seasonal = [s for s in seasonal if s.code in {"halloween", "winter", "summer", "sakura"}]
    assert len(holiday_seasonal) == 4
    assert all(s.is_active is False for s in holiday_seasonal)

    # Conditional god_pull, first_tape, and day_one are active
    god_pull = next(s for s in specs if s.code == "god_pull")
    assert god_pull.pool_type == StickerPoolType.CONDITIONAL.value
    assert god_pull.condition_code == "god_pack"
    assert math.isclose(god_pull.drop_rate, 0.15, rel_tol=1e-9)
    assert god_pull.is_active is True
    assert god_pull.recycle_bonus == 0.0

    first_tape = next(s for s in specs if s.code == "first_tape")
    assert first_tape.pool_type == StickerPoolType.CONDITIONAL.value
    assert first_tape.condition_code == "first_tape"
    assert first_tape.is_active is True
    assert first_tape.starts_at is None
    assert first_tape.ends_at is None
    assert first_tape.recycle_bonus == 0.0

    day_one = next(s for s in specs if s.code == "day_one")
    assert day_one.pool_type == StickerPoolType.CONDITIONAL.value
    assert day_one.condition_code == "day_one_founder"
    assert day_one.is_active is True
    assert day_one.starts_at == FOUNDER_WINDOW_START
    assert day_one.ends_at == FOUNDER_WINDOW_END
    assert len(DEFAULT_STICKERS) == len(specs)


def test_monte_carlo_permanent_and_founder_drop_rates() -> None:
    specs = default_sticker_specs()
    rng = random.Random(20261123)
    in_founder_window = FOUNDER_WINDOW_START + timedelta(days=10)
    trials = 40_000

    cards_with_any = 0
    counts_by_code: dict[str, int] = {}

    for _ in range(trials):
        rolled = roll_stickers_for_card(specs, is_god_pack=False, now=in_founder_window, rng=rng)
        assert len(rolled) <= STICKER_MAX_PER_CARD
        ids = [r["id"] for r in rolled]
        zones = [r["zone"] for r in rolled]
        assert len(ids) == len(set(ids))
        assert len(zones) == len(set(zones))
        assert "god_pull" not in ids
        assert "day_one" not in ids
        assert "first_tape" not in ids

        if rolled:
            cards_with_any += 1
        for sid in ids:
            counts_by_code[sid] = counts_by_code.get(sid, 0) + 1

    # During Founder window: permanent (10%) + founder (4%) -> P(>=1) ~= 13.14%
    all_active_rates = [*EXPECTED_PERMANENT_RATES.values(), *EXPECTED_FOUNDER_RATES.values()]
    expected_any = 1.0 - math.prod(1.0 - p for p in all_active_rates)
    empirical_any = cards_with_any / trials
    assert abs(empirical_any - expected_any) < 0.008, (
        f"Expected ~{expected_any:.4f}, got {empirical_any:.4f}"
    )

    # Common permanent & founder stickers match their exact individual target rates closely
    for code in ("rewind", "price_tag", "hifi", "llama", "rec"):
        emp = counts_by_code.get(code, 0) / trials
        target = EXPECTED_PERMANENT_RATES[code]
        assert abs(emp - target) < 0.003, f"Sticker {code}: got {emp:.4f} vs {target:.4f}"
    for code in ("first_comment", "early_bird", "grand_opening"):
        emp = counts_by_code.get(code, 0) / trials
        target = EXPECTED_FOUNDER_RATES[code]
        assert abs(emp - target) < 0.003, f"Founder sticker {code}: got {emp:.4f} vs {target:.4f}"

    # Verify ordering: Common >> Rare >> Legendary >> Mythic
    common_total = sum(counts_by_code.get(c, 0) for c in ("rewind", "price_tag", "hifi", "llama", "rec"))
    rare_total = sum(counts_by_code.get(c, 0) for c in ("staff_pick", "viral_alert", "deal_with_it", "err_404"))
    legendary_total = sum(counts_by_code.get(c, 0) for c in ("golden_spool", "vip_member"))
    mythic_total = counts_by_code.get("master_tape", 0)
    assert common_total > rare_total > legendary_total > mythic_total

    # Inactive holiday seasonal stickers must have 0 drops
    for code in ("halloween", "winter", "summer", "sakura"):
        assert counts_by_code.get(code, 0) == 0


def test_multisticker_distribution_and_spatial_separation() -> None:
    specs = default_sticker_specs()
    in_founder_window = FOUNDER_WINDOW_START + timedelta(days=10)
    rng = random.Random(777)

    count_hist = {0: 0, 1: 0, 2: 0, 3: 0}
    for _ in range(30_000):
        rolled = roll_stickers_for_card(specs, now=in_founder_window, rng=rng)
        n = len(rolled)
        assert 0 <= n <= STICKER_MAX_PER_CARD
        count_hist[n] += 1
        # Verify multi-sticker cards never place two stickers on adjacent colliding zones
        if n >= 2:
            for i in range(n):
                for j in range(i + 1, n):
                    dist = math.hypot(rolled[i]["x"] - rolled[j]["x"], rolled[i]["y"] - rolled[j]["y"])
                    assert dist >= 220.0, f"Colliding stickers: {rolled[i]} vs {rolled[j]} (dist={dist:.1f})"

    # Multi-stickers genuinely occur (Permanent 10% + Founder 4% -> ~0.87% double, ~0.04% triple)
    assert count_hist[1] > 3000
    assert count_hist[2] > 180
    assert count_hist[3] >= 3


def test_founder_window_cutoff_and_day_one_condition() -> None:
    specs = default_sticker_specs()
    inside = FOUNDER_WINDOW_START + timedelta(days=30)
    after = FOUNDER_WINDOW_END + timedelta(days=1)

    # Day One granted when day_one_founder condition is passed inside the window
    first_card = roll_stickers_for_card(
        specs,
        active_conditions={"day_one_founder"},
        now=inside,
        rng=random.Random(99),
    )
    assert "day_one" in [s["id"] for s in first_card]

    # After the 4-month Founder window closes, NO Founder stickers (nor Day One) can ever drop
    rng = random.Random(1234)
    for _ in range(500):
        rolled = roll_stickers_for_card(
            specs,
            active_conditions={"day_one_founder"},
            now=after,
            rng=rng,
        )
        ids = {s["id"] for s in rolled}
        assert "day_one" not in ids
        assert ids.isdisjoint(EXPECTED_FOUNDER_RATES.keys())


def test_god_pack_always_grants_conditional_god_pull() -> None:
    specs = default_sticker_specs()
    rng = random.Random(42)
    for _ in range(50):
        rolled = roll_stickers_for_card(specs, is_god_pack=True, rng=rng)
        ids = [r["id"] for r in rolled]
        assert "god_pull" in ids
        assert len(rolled) <= STICKER_MAX_PER_CARD


def test_god_pack_sticker_distribution_one_guaranteed_plus_extra_rate() -> None:
    """In each 5-card God Pack: 1 random case guaranteed `god_pull` + 15% on each of the other 4 (~1.6/pack)."""
    specs = default_sticker_specs()
    rng = random.Random(20261124)
    trials = 20_000
    slot_hits = [0, 0, 0, 0, 0]
    total_stickers = 0
    multi_packs = 0

    for _ in range(trials):
        indices = select_god_pack_sticker_indices(5, specs, rng=rng)
        assert 1 <= len(indices) <= 5
        total_stickers += len(indices)
        if len(indices) >= 2:
            multi_packs += 1
        for idx in indices:
            slot_hits[idx] += 1

    # Expected mean = 1 + 4 * 0.15 = 1.60 stickers/pack
    mean_per_pack = total_stickers / trials
    assert 1.56 <= mean_per_pack <= 1.64, f"Unexpected god_pull mean per pack: {mean_per_pack:.4f}"

    # Expected per-slot hit rate = 1/5 + (4/5)*0.15 = 0.32 (uniform across all 5 slots)
    for idx, hits in enumerate(slot_hits):
        rate = hits / trials
        assert 0.30 <= rate <= 0.34, f"Slot {idx} non-uniform hit rate: {rate:.4f}"

    # P(>=2) = 1 - 0.85^4 = 0.47799
    assert 0.45 <= (multi_packs / trials) <= 0.50

    # When drop_rate is 0.0 -> strictly 1 random card per God Pack
    strict_one_spec = [
        StickerSpec(
            code="god_pull",
            name="God Pack Pull",
            pool_type=StickerPoolType.CONDITIONAL.value,
            drop_rate=0.0,
            condition_code="god_pack",
            is_active=True,
        )
    ]
    for _ in range(200):
        indices = select_god_pack_sticker_indices(5, strict_one_spec, rng=rng)
        assert len(indices) == 1

    # When god_pull is inactive -> 0 cards selected
    inactive_spec = [
        StickerSpec(
            code="god_pull",
            name="God Pack Pull",
            pool_type=StickerPoolType.CONDITIONAL.value,
            drop_rate=0.15,
            condition_code="god_pack",
            is_active=False,
        )
    ]
    assert select_god_pack_sticker_indices(5, inactive_spec, rng=rng) == set()


def test_seasonal_sticker_respects_date_window() -> None:
    now = datetime(2026, 10, 31, 12, 0, tzinfo=timezone.utc)
    spec = StickerSpec(
        code="halloween",
        name="Halloween",
        pool_type=StickerPoolType.SEASONAL.value,
        drop_rate=1.0,
        starts_at=now - timedelta(days=5),
        ends_at=now + timedelta(days=2),
        is_active=True,
    )

    inside = roll_stickers_for_card([spec], now=now, rng=random.Random(1))
    assert [s["id"] for s in inside] == ["halloween"]

    before = roll_stickers_for_card([spec], now=now - timedelta(days=10), rng=random.Random(1))
    assert before == []

    after = roll_stickers_for_card([spec], now=now + timedelta(days=5), rng=random.Random(1))
    assert after == []


def test_safe_zones_reserve_serial_and_early_pull_slots() -> None:
    specs = [
        StickerSpec(
            code=f"s{i}",
            name=f"S{i}",
            pool_type=StickerPoolType.PERMANENT.value,
            drop_rate=1.0,
            is_active=True,
        )
        for i in range(3)
    ]
    rolled = roll_stickers_for_card(
        specs,
        has_serial=True,
        has_early_pull=True,
        rng=random.Random(7),
    )
    assert len(rolled) == 3
    zones = {r["zone"] for r in rolled}
    assert "bottom_right" not in zones
    assert "mid_right" not in zones


def test_stickers_are_purely_cosmetic_on_recycle_value() -> None:
    assert compute_recycle_shards("rare", "none", False) == 60
    assert compute_recycle_shards("epic", "holo_foil", False) == 300


def test_first_tape_never_rolls_random_stickers_and_respects_cap_with_day_one() -> None:
    specs = default_sticker_specs()
    inside = FOUNDER_WINDOW_START + timedelta(days=20)
    # First Tape alone with allow_random=False -> strictly ['first_tape']
    for seed in range(30):
        rolled = roll_stickers_for_card(
            specs,
            active_conditions={"first_tape"},
            allow_random=False,
            now=inside,
            rng=random.Random(seed),
        )
        assert [s["id"] for s in rolled] == ["first_tape"]

    # Cross-case: Founder skips tutorial before any pack -> both first_tape + day_one, no random stickers
    cross = roll_stickers_for_card(
        specs,
        active_conditions={"first_tape", "day_one_founder"},
        allow_random=False,
        now=inside,
        rng=random.Random(42),
    )
    assert set(s["id"] for s in cross) == {"first_tape", "day_one"}
    assert len(cross) == 2

    # 2 conditionals + 100% random pool -> capped strictly at 3 with both conditionals preserved
    forced_specs = [
        *[s for s in specs if s.code in ("first_tape", "day_one")],
        StickerSpec(code="r1", name="R1", pool_type=StickerPoolType.PERMANENT.value, drop_rate=1.0, is_active=True),
        StickerSpec(code="r2", name="R2", pool_type=StickerPoolType.PERMANENT.value, drop_rate=1.0, is_active=True),
    ]
    capped = roll_stickers_for_card(
        forced_specs,
        active_conditions={"first_tape", "day_one_founder"},
        allow_random=True,
        now=inside,
        rng=random.Random(7),
    )
    assert len(capped) == STICKER_MAX_PER_CARD
    assert {"first_tape", "day_one"}.issubset({s["id"] for s in capped})
