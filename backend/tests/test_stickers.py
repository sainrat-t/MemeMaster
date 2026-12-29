"""Unit & statistical tests for the 23 game stickers (Fantasy Box-Office V2, 22/12) and God Pack conditional stamp."""

from __future__ import annotations

import math
import random
from collections import Counter
from datetime import date, datetime, timedelta, timezone

from app.core.constants import (
    DEFAULT_STICKERS,
    STICKER_MAX_PER_CARD,
    STICKER_METADATA_BY_CODE,
    STICKER_PARAM_SAMPLE_NAMES,
    StickerPoolType,
)
from app.models.film import Film
from app.services.card_presenter import compute_recycle_shards
from app.services.sticker_service import (
    FilmTraits,
    StickerSpec,
    _is_now_showing,
    blocked_sticker_codes,
    build_sticker_placements,
    default_sticker_specs,
    roll_stickers_for_card,
    roll_weighted_bonus_sticker,
    select_god_pack_sticker_indices,
    select_guaranteed_sticker_assignments,
    specs_for_film,
)

EXPECTED_GAME_STICKER_RATES: dict[str, float] = {
    # Common (5 · 5.40%)
    "ticket_stub": 0.013,
    "premiere_seance": 0.0115,
    "visa_cnc": 0.0105,
    "prime_time": 0.01,
    "prolongation": 0.009,
    # Uncommon (7 · 2.60%)
    "version_us": 0.0046,
    "seance_privee": 0.004,
    "frisson": 0.004,
    "file_attente": 0.0036,
    "director_cut": 0.0036,
    "ventre_mou": 0.0032,
    "echo": 0.003,
    # Rare (4 · 1.30%)
    "increvable": 0.004,
    "plaisir_coupable": 0.0034,
    "outsider": 0.003,
    "passeport": 0.0026,
    # Epic (4 · 0.54%)
    "immunite_cut": 0.0017,
    "marquee_cameo": 0.0014,
    "label_art_essai": 0.0012,
    "llama": 0.0011,
    # Legendary (2 · 0.15%)
    "cyanotype_auteur": 0.0009,
    "copie_zero": 0.0006,
    # Mythic (1 · 0.01%)
    "carte_blanche": 0.0001,
}


def test_default_23_game_stickers_catalog_and_rates() -> None:
    specs = default_sticker_specs()
    permanent = [s for s in specs if s.pool_type == StickerPoolType.PERMANENT.value]
    assert len(permanent) == 23
    assert {s.code for s in permanent} == set(EXPECTED_GAME_STICKER_RATES.keys())

    # Exact sum = 10.00%
    total_rate = sum(s.drop_rate for s in permanent)
    assert math.isclose(total_rate, 0.10, rel_tol=1e-9, abs_tol=1e-12)

    for s in permanent:
        assert s.is_active is True
        assert math.isclose(s.drop_rate, EXPECTED_GAME_STICKER_RATES[s.code], rel_tol=1e-9)
        assert s.recycle_bonus == 0.0
        assert s.code in STICKER_METADATA_BY_CODE

    # Llama copieur is Epic (0.0011), family joker; prime_time is now Surcharge
    assert STICKER_METADATA_BY_CODE["llama"]["rarity"] == "epic"
    assert STICKER_METADATA_BY_CODE["llama"]["family"] == "joker"
    assert STICKER_METADATA_BY_CODE["prime_time"]["family"] == "surcharge"

    # Legacy cosmetic / Founder / First Tape / Day One / sceau_critique stickers are removed from active defaults
    codes = {s.code for s in specs}
    for removed in ("rewind", "price_tag", "first_tape", "day_one", "og", "founders_seal", "sceau_critique"):
        assert removed not in codes

    # Conditional god_pull remains active for God Packs
    god_pull = next(s for s in specs if s.code == "god_pull")
    assert god_pull.pool_type == StickerPoolType.CONDITIONAL.value
    assert god_pull.condition_code == "god_pack"
    assert math.isclose(god_pull.drop_rate, 0.15, rel_tol=1e-9)
    assert god_pull.is_active is True
    assert god_pull.recycle_bonus == 0.0
    assert len(DEFAULT_STICKERS) == len(specs)


def test_parametric_stickers_attach_names_on_placement() -> None:
    placements = build_sticker_placements(
        ["marquee_cameo", "cyanotype_auteur", "llama"],
        rng=random.Random(12),
    )
    by_id = {p["id"]: p for p in placements}
    assert by_id["marquee_cameo"]["name"] in STICKER_PARAM_SAMPLE_NAMES["marquee_cameo"]
    assert by_id["cyanotype_auteur"]["name"] in STICKER_PARAM_SAMPLE_NAMES["cyanotype_auteur"]
    assert "name" not in by_id["llama"]

    overridden = build_sticker_placements(
        ["marquee_cameo", "cyanotype_auteur"],
        param_overrides={"marquee_cameo": "OMAR SY", "cyanotype_auteur": "Céline Sciamma"},
        rng=random.Random(12),
    )
    ov_by_id = {p["id"]: p for p in overridden}
    assert ov_by_id["marquee_cameo"]["name"] == "OMAR SY"
    assert ov_by_id["cyanotype_auteur"]["name"] == "Céline Sciamma"


def test_monte_carlo_21_game_sticker_drop_rates() -> None:
    specs = default_sticker_specs()
    rng = random.Random(20261202)
    now = datetime(2026, 12, 2, 12, 0, tzinfo=timezone.utc)
    trials = 40_000

    cards_with_any = 0
    counts_by_code: dict[str, int] = {}

    for _ in range(trials):
        rolled = roll_stickers_for_card(specs, is_god_pack=False, now=now, rng=rng)
        assert len(rolled) <= STICKER_MAX_PER_CARD
        ids = [r["id"] for r in rolled]
        zones = [r["zone"] for r in rolled]
        assert len(ids) == len(set(ids))
        assert len(zones) == len(set(zones))
        assert "god_pull" not in ids

        if rolled:
            cards_with_any += 1
        for sid in ids:
            counts_by_code[sid] = counts_by_code.get(sid, 0) + 1

    expected_any = 1.0 - math.prod(1.0 - p for p in EXPECTED_GAME_STICKER_RATES.values())
    empirical_any = cards_with_any / trials
    assert abs(empirical_any - expected_any) < 0.008, (
        f"Expected ~{expected_any:.4f}, got {empirical_any:.4f}"
    )

    for code in ("ticket_stub", "premiere_seance", "visa_cnc", "prime_time", "prolongation"):
        emp = counts_by_code.get(code, 0) / trials
        target = EXPECTED_GAME_STICKER_RATES[code]
        assert abs(emp - target) < 0.003, f"Sticker {code}: got {emp:.4f} vs {target:.4f}"

    common_total = sum(
        counts_by_code.get(c, 0)
        for c in ("ticket_stub", "premiere_seance", "visa_cnc", "prime_time", "prolongation")
    )
    rare_total = sum(
        counts_by_code.get(c, 0)
        for c in ("increvable", "plaisir_coupable", "outsider", "passeport")
    )
    legendary_total = sum(counts_by_code.get(c, 0) for c in ("cyanotype_auteur", "copie_zero"))
    mythic_total = counts_by_code.get("carte_blanche", 0)
    assert common_total > rare_total > legendary_total > mythic_total


def test_multisticker_distribution_and_spatial_separation() -> None:
    specs = default_sticker_specs()
    now = datetime(2026, 12, 2, 12, 0, tzinfo=timezone.utc)
    rng = random.Random(777)

    count_hist = {0: 0, 1: 0, 2: 0, 3: 0}
    for _ in range(30_000):
        rolled = roll_stickers_for_card(specs, now=now, rng=rng)
        n = len(rolled)
        assert 0 <= n <= STICKER_MAX_PER_CARD
        count_hist[n] += 1
        if n >= 2:
            for i in range(n):
                for j in range(i + 1, n):
                    dist = math.hypot(rolled[i]["x"] - rolled[j]["x"], rolled[i]["y"] - rolled[j]["y"])
                    assert dist >= 220.0, f"Colliding stickers: {rolled[i]} vs {rolled[j]} (dist={dist:.1f})"

    assert count_hist[1] > 2000
    assert count_hist[2] > 80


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

    mean_per_pack = total_stickers / trials
    assert 1.56 <= mean_per_pack <= 1.64, f"Unexpected god_pull mean per pack: {mean_per_pack:.4f}"

    for idx, hits in enumerate(slot_hits):
        rate = hits / trials
        assert 0.30 <= rate <= 0.34, f"Slot {idx} non-uniform hit rate: {rate:.4f}"

    assert 0.45 <= (multi_packs / trials) <= 0.50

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
        code="festival",
        name="Festival",
        pool_type=StickerPoolType.SEASONAL.value,
        drop_rate=1.0,
        starts_at=now - timedelta(days=5),
        ends_at=now + timedelta(days=2),
        is_active=True,
    )

    inside = roll_stickers_for_card([spec], now=now, rng=random.Random(1))
    assert [s["id"] for s in inside] == ["festival"]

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


def test_stickers_do_not_inflate_recycle_value() -> None:
    assert compute_recycle_shards("rare", "none", False) == 25
    assert compute_recycle_shards("epic", "holo_foil", False) == 75


def test_weighted_guaranteed_sticker_draw_and_priority_cap() -> None:
    """M§5.1 (07/12): weighted guaranteed draw respects drop_rate weights, no rarity cap, dedup & cap=3."""
    specs = default_sticker_specs()
    now = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
    rng = random.Random(20261207)

    # 1. Weighted draw reproduces exact normalized drop_rate weights (Epic/Legendary/Mythic included)
    counts: Counter[str] = Counter()
    trials = 50_000
    for _ in range(trials):
        code = roll_weighted_bonus_sticker(specs, now=now, rng=rng)
        assert code is not None
        assert code != "god_pull"  # conditional stickers never picked as guaranteed bonus
        counts[code] += 1

    # ticket_stub = 1.30% / 10% = 13.0%; carte_blanche = 0.01% / 10% = 0.10%
    assert abs(counts["ticket_stub"] / trials - 0.13) < 0.008
    assert counts["carte_blanche"] > 15  # Mythic can drop (~50 expected)
    assert counts["copie_zero"] > 180  # Legendary can drop (~300 expected)

    # 2. Exclusion prevents duplicates
    all_but_one = {s.code for s in specs if s.pool_type == StickerPoolType.PERMANENT.value} - {"llama"}
    assert roll_weighted_bonus_sticker(specs, excluded_codes=all_but_one, now=now, rng=rng) == "llama"

    # 3. Seasonal sticker active window is honored in weighted draw
    seasonal_active = StickerSpec(
        code="cannes_palme",
        name="Palme",
        pool_type=StickerPoolType.SEASONAL.value,
        drop_rate=10.0,
        starts_at=now - timedelta(days=1),
        ends_at=now + timedelta(days=1),
        is_active=True,
    )
    seasonal_expired = StickerSpec(
        code="expired_fest",
        name="Expired",
        pool_type=StickerPoolType.SEASONAL.value,
        drop_rate=10.0,
        starts_at=now - timedelta(days=10),
        ends_at=now - timedelta(days=2),
        is_active=True,
    )
    assert roll_weighted_bonus_sticker([seasonal_expired], now=now, rng=rng) is None
    assert roll_weighted_bonus_sticker([seasonal_active, seasonal_expired], now=now, rng=rng) == "cannes_palme"

    # 4. Priority order on cap=3: conditional (god_pull) > guaranteed > independent random, ZERO duplicates
    always_drop = [
        StickerSpec(code="god_pull", name="God Pull", pool_type=StickerPoolType.CONDITIONAL.value, drop_rate=0.15, condition_code="god_pack", is_active=True),
        StickerSpec(code="ticket_stub", name="Talon", pool_type=StickerPoolType.PERMANENT.value, drop_rate=1.0, is_active=True),
        StickerSpec(code="visa_cnc", name="Visa", pool_type=StickerPoolType.PERMANENT.value, drop_rate=1.0, is_active=True),
        StickerSpec(code="llama", name="Lama", pool_type=StickerPoolType.PERMANENT.value, drop_rate=1.0, is_active=True),
    ]
    rolled = roll_stickers_for_card(
        always_drop,
        is_god_pack=True,
        guaranteed_codes=["llama"],
        allow_random=True,
        now=now,
        rng=random.Random(99),
    )
    ids = [r["id"] for r in rolled]
    assert len(ids) == 3
    assert len(set(ids)) == 3
    assert ids[0] == "god_pull"  # conditional keeps priority
    assert ids[1] == "llama"  # guaranteed placed before independent rolls

    # 5. guaranteed_count=0 returns empty assignments; guaranteed_count=1 distributes uniformly across 5 cards
    assert select_guaranteed_sticker_assignments(5, specs, guaranteed_count=0, now=now, rng=rng) == {}
    slot_hits: Counter[int] = Counter()
    for _ in range(5_000):
        asgn = select_guaranteed_sticker_assignments(5, specs, guaranteed_count=1, now=now, rng=rng)
        assert len(asgn) == 1
        idx, codes = next(iter(asgn.items()))
        assert len(codes) == 1
        slot_hits[idx] += 1
    for i in range(5):
        assert 850 <= slot_hits[i] <= 1150


NOW = datetime(2026, 12, 28, 12, 0, tzinfo=timezone.utc)


def _film(**kw) -> Film:
    base = {
        "origin_country": "DE",
        "genres_json": ["DRA"],
        "cast_json": ["Nina Hoss"],
        "directors_json": ["Christian Petzold"],
        "first_day_seances": 900,
    }
    return Film(**{**base, **kw})


def _blocked(film: Film) -> set[str]:
    return blocked_sticker_codes(
        default_sticker_specs(),
        FilmTraits.from_film(film),
        actor_pool=["Omar Sy"],
        director_pool=["Justine Triet"],
    )


def test_surcharge_never_adds_a_trait_the_film_already_has() -> None:
    assert _blocked(_film()) == set()
    assert _blocked(_film(origin_country="FR")) == {"visa_cnc"}
    assert _blocked(_film(origin_country="us")) == {"version_us"}
    assert _blocked(_film(genres_json=["DRA", "Horreur"])) == {"frisson"}
    assert _blocked(_film(first_day_seances=120)) == {"label_art_essai"}
    assert _blocked(_film(first_day_seances=None, release_copies=80)) == {"label_art_essai"}
    # Petite sortie inconnue : rien ne permet d'écarter Art et Essai
    assert _blocked(_film(first_day_seances=None)) == set()


def test_blocked_sticker_rate_goes_to_same_rarity() -> None:
    specs = default_sticker_specs()
    kept = specs_for_film(specs, {"visa_cnc", "marquee_cameo", "cyanotype_auteur"}, NOW)
    assert not {"visa_cnc", "marquee_cameo", "cyanotype_auteur"} & {s.code for s in kept}

    def by_rarity(rows: list[StickerSpec]) -> dict[str, float]:
        out: dict[str, float] = {}
        for s in rows:
            if s.pool_type == StickerPoolType.PERMANENT.value:
                key = STICKER_METADATA_BY_CODE[s.code]["rarity"]
                out[key] = out.get(key, 0.0) + s.drop_rate
        return out

    before, after = by_rarity(specs), by_rarity(kept)
    assert before.keys() == after.keys()
    for key, rate in before.items():
        assert math.isclose(after[key], rate, rel_tol=1e-9)


def test_cameo_and_auteur_never_pick_the_film_own_people() -> None:
    specs = [
        StickerSpec(code=c, name=c, pool_type=StickerPoolType.PERMANENT.value, drop_rate=1.0)
        for c in ("marquee_cameo", "cyanotype_auteur")
    ]
    traits = FilmTraits.from_film(_film(cast_json=["Léa Seydoux"], directors_json=["Justine Triet"]))

    def roll(actors: list[str], directors: list[str]) -> dict[str, str]:
        rolled = roll_stickers_for_card(
            specs, now=NOW, rng=random.Random(3), actor_pool=actors, director_pool=directors, film_traits=traits
        )
        return {r["id"]: r["name"] for r in rolled}

    assert roll(["LEA SEYDOUX", "Omar Sy"], ["Justine Triet", "Jacques Audiard"]) == {
        "marquee_cameo": "Omar Sy",
        "cyanotype_auteur": "Jacques Audiard",
    }
    # Personne d'autre à l'affiche : pas de sticker, plutôt qu'un nom inventé ou déjà au générique
    assert roll(["Léa Seydoux"], []) == {}


def test_now_showing_follows_the_release_date() -> None:
    today = date(2026, 12, 28)

    def showing(status: str, release: date | None) -> bool:
        return _is_now_showing(Film(status=status, week_number=1, release_date=release), today)

    assert showing("IN_THEATERS", date(2026, 12, 16))
    assert showing("UPCOMING", date(2026, 12, 23))  # sorti, statut pas encore mis à jour
    assert not showing("UPCOMING", date(2027, 1, 6))
    assert not showing("ARCHIVED", date(2026, 9, 2))
    assert not showing("POSTPONED", None)
