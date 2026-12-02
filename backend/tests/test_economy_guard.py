"""Economy guard tests (Manifeste §10.5).

Verifies that recycling an entire global pack returns ~51% of its price (127 ± 2 Spools)
and always stays strictly below global_booster_cost_shards so buying + recycling can never loop.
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
    """Compute exact expected Spools returned by recycling every card of 1 global pack."""
    cards_per_pack = int(booster_probs["cards_per_booster"])
    god_chance = float(booster_probs["god_pack_chance"])
    std_table: dict[str, float] = booster_probs["standard_table"]
    god_comps: list[dict] = booster_probs["god_pack_compositions"]

    std_holo: dict[str, dict[str, float]] = holo_probs["standard_by_rarity"]
    god_holo: dict[str, dict[str, float]] = holo_probs["god_pack_by_rarity"]
    recycle_base: dict[str, float] = economy_cfg["recycle_shards"]
    holo_mults: dict[str, float] = economy_cfg["holo_multipliers"]

    def _expected_card_value(rarity: str, holo_dist: dict[str, float]) -> float:
        base = float(recycle_base[rarity])
        return sum(float(p) * base * float(holo_mults.get(variant, 1.0)) for variant, p in holo_dist.items())

    # Standard pack expected recycle value
    std_pack_ev = cards_per_pack * sum(
        float(std_table[r.value]) * _expected_card_value(r.value, std_holo[r.value])
        for r in RARITY_ORDER
    )

    # God Pack expected recycle value
    god_pack_ev = 0.0
    for comp in god_comps:
        w = float(comp["weight"])
        slots_ev = sum(
            _expected_card_value(rarity, god_holo.get(rarity, std_holo[rarity]))
            for rarity in comp["slots"]
        )
        god_pack_ev += w * slots_ev

    return (1.0 - god_chance) * std_pack_ev + god_chance * god_pack_ev


def test_economy_guard_pack_recycle_stays_below_pack_price_and_near_127() -> None:
    eco = DEFAULT_GAME_CONFIGS["economy"]
    pack_price = float(eco["global_booster_cost_shards"])

    ev = expected_full_pack_recycle_value(
        booster_probs=DEFAULT_GAME_CONFIGS["booster_probabilities"],
        holo_probs=DEFAULT_GAME_CONFIGS["holo_probabilities"],
        economy_cfg=eco,
    )

    # Manifeste §10.5 invariant: recycling a full pack must ALWAYS stay strictly below pack price
    assert ev < pack_price, f"Infinite Spools loop detected: pack EV {ev:.2f} >= price {pack_price:.2f}"
    # Brief §2 target: 127 ± 2 Spools (~51% of 250)
    assert 125.0 <= ev <= 129.0, f"Expected full pack recycle EV in [125, 129], got {ev:.2f}"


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
    assert 529.0 <= old_ev <= 533.0


def test_compute_recycle_shards_fallback_uses_common_value() -> None:
    assert compute_recycle_shards("unknown_rarity", "none", is_lost_media=False) == 5
