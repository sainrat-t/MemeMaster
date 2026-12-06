"""Economy guard tests (Manifeste §13.2–§13.3).

Verifies that recycling an entire global pack with independent case finishes (M§4.1–4.2)
returns ~40% of its price (~98 Bobines out of 250) and ALWAYS stays strictly below
global_booster_cost_shards so buying + recycling can never loop infinitely.
"""

from __future__ import annotations

from copy import deepcopy

from app.core.constants import DEFAULT_GAME_CONFIGS, RARITY_ORDER
from app.services.card_presenter import compute_recycle_shards


def expected_full_pack_recycle_value(
    booster_probs: dict,
    holo_probs: dict,
    economy_cfg: dict,
) -> float:
    """Compute exact expected Bobines returned by recycling every card of 1 global pack."""
    cards_per_pack = int(booster_probs["cards_per_booster"])
    god_chance = float(booster_probs["god_pack_chance"])
    std_table: dict[str, float] = booster_probs["standard_table"]
    god_comps: list[dict] = booster_probs["god_pack_compositions"]

    independent_dist: dict[str, float] = holo_probs["independent_distribution"]
    recycle_base: dict[str, float] = economy_cfg["recycle_shards"]
    holo_mults: dict[str, float] = economy_cfg["holo_multipliers"]

    expected_case_mult = sum(
        float(p) * float(holo_mults.get(variant, 1.0))
        for variant, p in independent_dist.items()
    )

    std_pack_ev = cards_per_pack * sum(
        float(std_table[r.value]) * float(recycle_base[r.value]) * expected_case_mult
        for r in RARITY_ORDER
    )

    god_pack_ev = 0.0
    for comp in god_comps:
        w = float(comp["weight"])
        slots_ev = sum(
            float(recycle_base[rarity]) * expected_case_mult for rarity in comp["slots"]
        )
        god_pack_ev += w * slots_ev

    return (1.0 - god_chance) * std_pack_ev + god_chance * god_pack_ev


def test_economy_guard_pack_recycle_stays_below_pack_price_and_near_40_pct() -> None:
    eco = DEFAULT_GAME_CONFIGS["economy"]
    pack_price = float(eco["global_booster_cost_shards"])

    ev = expected_full_pack_recycle_value(
        booster_probs=DEFAULT_GAME_CONFIGS["booster_probabilities"],
        holo_probs=DEFAULT_GAME_CONFIGS["holo_probabilities"],
        economy_cfg=eco,
    )

    # Manifeste §13.1 invariant: recycling a full pack must ALWAYS stay strictly below pack price
    assert ev < pack_price, f"Infinite Bobines loop detected: pack EV {ev:.2f} >= price {pack_price:.2f}"
    # Manifeste §13.3: with independent cases on Common+, EV sits near ~40% of 250 (~98 Bobines)
    assert 95.0 <= ev <= 105.0, f"Expected full pack recycle EV near ~98 (40%), got {ev:.2f}"


def test_economy_guard_would_fail_on_old_scale() -> None:
    old_eco = deepcopy(DEFAULT_GAME_CONFIGS["economy"])
    old_eco["recycle_shards"] = {
        "common": 10,
        "uncommon": 25,
        "rare": 60,
        "epic": 200,
        "legendary": 1000,
        "mythic": 2500,
        "iconic": 5000,
    }
    pack_price = float(old_eco["global_booster_cost_shards"])

    old_ev = expected_full_pack_recycle_value(
        booster_probs=DEFAULT_GAME_CONFIGS["booster_probabilities"],
        holo_probs=DEFAULT_GAME_CONFIGS["holo_probabilities"],
        economy_cfg=old_eco,
    )

    assert old_ev > pack_price


def test_compute_recycle_shards_fallback_uses_common_value() -> None:
    assert compute_recycle_shards("unknown_rarity", "none", is_lost_media=False) == 5
