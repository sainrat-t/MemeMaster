"""Comprehensive unit tests for the pure Balatro scoring engine (EPIC-04 E4-S4).

Covers:
  - Both weekly metrics: `entrees` (M§2.5) and `seances` (M§9.1) + Top 20 bonus
  - All 10 combos across 4 families (1 max/family, 2 surcharges max/combo)
  - All 21 bonus stickers (including `prime_time`, `prolongation`, `echo`, `immunite_cut`,
    `marquee_cameo`, `cyanotype_auteur`, `copie_zero`, `carte_blanche`, `llama`)
  - Dead slot rule (Thibaut A1: `POSTPONED` & `ARCHIVED` -> 0 chips, case/stickers/combos inactive)
  - Manifeste §9 example (+1.4 multi)
  - Exact cross-check against `scoreBalatro` from `design/pivot-boxoffice/model.mjs`
"""

from __future__ import annotations

import pytest

from app.core.constants import FilmStatus
from app.services.scoring_engine import (
    SlotSnapshotInput,
    SlotWeeklyData,
    StickerInput,
    compute_alignment_ranking_from_stats,
    compute_metric_chips,
    compute_top20_chips,
    evaluate_combo_progress,
    evaluate_combos,
    evaluate_draft_preview,
    score_lineup,
)


def _slot(
    room: int,
    *,
    title: str | None = None,
    film_status: str = FilmStatus.IN_THEATERS.value,
    country: str = "US",
    genres: tuple[str, ...] = ("ACT",),
    cast: tuple[str, ...] = (),
    directors: tuple[str, ...] = (),
    runtime: int | None = 110,
    copies: int | None = 450,
    first_day_seances: int | None = None,
    week: int = 2,
    rarity: str = "common",
    pull_rarity: str = "common",
    case_code: str = "none",
    case_tier: int = 0,
    case_add: float = 0.0,
    case_times: float = 1.0,
    stickers: tuple[StickerInput, ...] = (),
    entrees: int | None = 100_000,
    seances: int | None = 4_000,
    salles: int | None = 200,
    rank: int | None = None,
    prev_entrees: int | None = None,
    prev_seances: int | None = None,
    prev_rank: int | None = None,
    alignment_count: int | None = None,
    alignment_pct: float | None = None,
    alignment_rank: int | None = None,
) -> SlotSnapshotInput:
    return SlotSnapshotInput(
        room_number=room,
        film_id=f"film-{room}",
        video_id=f"film_{room}",
        title=title or f"Film {room}",
        film_status=film_status,
        origin_country=country,
        genres=genres,
        cast=cast or (f"Actor {room}A", f"Actor {room}B", f"Actor {room}C"),
        directors=directors or (f"Director {room}",),
        runtime_minutes=runtime,
        release_copies=copies,
        first_day_seances=first_day_seances,
        week_number=week,
        current_rarity=rarity,
        rarity_at_pull=pull_rarity,
        case_finish_code=case_code,
        case_tier=case_tier,
        case_display_name=case_code,
        case_multi_add=case_add,
        case_multi_times=case_times,
        stickers=stickers,
        weekly=SlotWeeklyData(
            entrees=entrees,
            seances=seances,
            salles=salles,
            rank=rank,
            prev_entrees=prev_entrees,
            prev_seances=prev_seances,
            prev_rank=prev_rank,
            alignment_count=alignment_count,
            alignment_pct=alignment_pct,
            alignment_rank=alignment_rank,
        ),
    )


def test_metric_tiers_entrees_and_seances_and_top20() -> None:
    # M§2.5 entrees tiers
    assert compute_metric_chips(650_000, metric="entrees") == 400
    assert compute_metric_chips(400_000, metric="entrees") == 350
    assert compute_metric_chips(275_000, metric="entrees") == 300
    assert compute_metric_chips(190_000, metric="entrees") == 250
    assert compute_metric_chips(125_000, metric="entrees") == 200
    assert compute_metric_chips(80_000, metric="entrees") == 160
    assert compute_metric_chips(50_000, metric="entrees") == 120
    assert compute_metric_chips(30_000, metric="entrees") == 90
    assert compute_metric_chips(29_999, metric="entrees") == 60
    assert compute_metric_chips(None, metric="entrees") == 60

    # M§9.1 seances tiers
    assert compute_metric_chips(24_000, metric="seances") == 400
    assert compute_metric_chips(16_000, metric="seances") == 350
    assert compute_metric_chips(11_000, metric="seances") == 300
    assert compute_metric_chips(7_500, metric="seances") == 250
    assert compute_metric_chips(5_000, metric="seances") == 200
    assert compute_metric_chips(3_200, metric="seances") == 160
    assert compute_metric_chips(2_000, metric="seances") == 120
    assert compute_metric_chips(1_200, metric="seances") == 90
    assert compute_metric_chips(1_199, metric="seances") == 60
    assert compute_metric_chips(None, metric="seances") == 60

    # Top 20 bonus
    assert compute_top20_chips(1) == 200
    assert compute_top20_chips(2) == 150
    assert compute_top20_chips(3) == 150
    assert compute_top20_chips(4) == 100
    assert compute_top20_chips(10) == 100
    assert compute_top20_chips(11) == 50
    assert compute_top20_chips(20) == 50
    assert compute_top20_chips(21) == 0
    assert compute_top20_chips(None) == 0


def test_all_10_combos_and_surcharge_cap_and_family_max() -> None:
    # 1. Exception Culturelle (5/5 FR with 2 visa_cnc surcharges -> OK; 3 surcharges -> blocked)
    slots_fr_ok = [
        _slot(1, country="FR", genres=("COM",)),
        _slot(2, country="FR", genres=("DRA",)),
        _slot(3, country="FR", genres=("THR",)),
        _slot(4, country="US", genres=("SF",), stickers=(StickerInput("visa_cnc"),)),
        _slot(5, country="JP", genres=("ANI",), stickers=(StickerInput("visa_cnc"),)),
    ]
    c_fr = evaluate_combos(slots_fr_ok)
    assert any(c.code == "exception_culturelle" and c.multi_add == pytest.approx(1.0) and c.surcharges_used == 2 for c in c_fr)

    slots_fr_3_surch = [
        _slot(1, country="FR", genres=("COM",)),
        _slot(2, country="FR", genres=("DRA",)),
        _slot(3, country="US", genres=("THR",), stickers=(StickerInput("visa_cnc"),)),
        _slot(4, country="US", genres=("SF",), stickers=(StickerInput("visa_cnc"),)),
        _slot(5, country="JP", genres=("ANI",), stickers=(StickerInput("visa_cnc"),)),
    ]
    assert not any(c.code == "exception_culturelle" for c in evaluate_combos(slots_fr_3_surch))

    # 2. Tour du Monde (5 distinct countries with passeport surcharge)
    slots_tdm = [
        _slot(1, country="FR", genres=("COM",)),
        _slot(2, country="US", genres=("DRA",)),
        _slot(3, country="JP", genres=("ANI",)),
        _slot(4, country="KR", genres=("THR",)),
        _slot(5, country="FR", genres=("SF",), stickers=(StickerInput("passeport"),)),
    ]
    c_tdm = evaluate_combos(slots_tdm)
    assert any(c.code == "tour_du_monde" and c.multi_add == pytest.approx(0.8) and c.surcharges_used == 1 for c in c_tdm)

    # 3. Nuit US (5/5 US with 1 version_us surcharge)
    slots_us = [
        _slot(1, country="US", genres=("ACT",)),
        _slot(2, country="US", genres=("DRA",)),
        _slot(3, country="US", genres=("COM",)),
        _slot(4, country="US", genres=("SF",)),
        _slot(5, country="UK", genres=("THR",), stickers=(StickerInput("version_us"),)),
    ]
    assert any(c.code == "nuit_us" and c.multi_add == pytest.approx(0.3) for c in evaluate_combos(slots_us))

    # 4 & 5. Quinte de genre (+1.0) beats Trio de genre (+0.3) in Programme family; frisson adds HOR
    slots_hor = [
        _slot(1, country="FR", genres=("HOR",)),
        _slot(2, country="US", genres=("HOR",)),
        _slot(3, country="JP", genres=("Horreur",)),
        _slot(4, country="KR", genres=("DRA",), stickers=(StickerInput("frisson"),)),
        _slot(5, country="UK", genres=("COM",), stickers=(StickerInput("frisson"),)),
    ]
    c_hor = evaluate_combos(slots_hor)
    prog = [c for c in c_hor if c.family == "programme"]
    assert len(prog) == 1 and prog[0].code == "quinte_de_genre" and prog[0].multi_add == pytest.approx(1.0)

    # 6. Circuit Indé (Trojan horse: 3 indies < 300 + 2 blockbusters with label_art_essai)
    slots_indie = [
        _slot(1, country="FR", genres=("COM",), copies=120),
        _slot(2, country="US", genres=("DRA",), copies=180),
        _slot(3, country="JP", genres=("ANI",), copies=250),
        _slot(4, country="KR", genres=("THR",), copies=600, stickers=(StickerInput("label_art_essai"),)),
        _slot(5, country="UK", genres=("SF",), copies=750, stickers=(StickerInput("label_art_essai"),)),
    ]
    c_indie = evaluate_combos(slots_indie)
    assert any(c.code == "circuit_inde" and c.multi_add == pytest.approx(0.6) and c.surcharges_used == 2 for c in c_indie)

    # 7. Marathon (>= 660 min using 2x director_cut +90 min)
    slots_mar = [
        _slot(1, country="FR", genres=("COM",), runtime=115, stickers=(StickerInput("director_cut"),)),
        _slot(2, country="US", genres=("DRA",), runtime=115, stickers=(StickerInput("director_cut"),)),
        _slot(3, country="JP", genres=("ANI",), runtime=115),
        _slot(4, country="KR", genres=("THR",), runtime=115),
        _slot(5, country="UK", genres=("SF",), runtime=115),  # 575 + 90 = 665 >= 660
    ]
    c_mar = evaluate_combos(slots_mar)
    assert any(c.code == "marathon" and c.multi_add == pytest.approx(0.3) and c.surcharges_used == 2 for c in c_mar)

    # 8. Les Increvables (>= 3 films S4+)
    slots_inc = [
        _slot(1, country="FR", genres=("COM",), week=4),
        _slot(2, country="US", genres=("DRA",), week=5),
        _slot(3, country="JP", genres=("ANI",), week=6),
        _slot(4, country="KR", genres=("THR",), week=1),
        _slot(5, country="UK", genres=("SF",), week=2),
    ]
    assert any(c.code == "les_increvables" and c.multi_add == pytest.approx(0.5) for c in evaluate_combos(slots_inc))

    # 9. Cycle Acteur (2 films -> +0.6, 3 films with marquee_cameo -> +1.0)
    slots_act3 = [
        _slot(1, country="FR", genres=("COM",), cast=("Omar Sy", "A", "B")),
        _slot(2, country="US", genres=("DRA",), cast=("C", "OMAR SY", "D")),
        _slot(3, country="JP", genres=("ANI",), cast=("E", "F", "G"), stickers=(StickerInput("marquee_cameo", actor_name="Omar Sy"),)),
        _slot(4, country="KR", genres=("THR",)),
        _slot(5, country="UK", genres=("SF",)),
    ]
    c_act = evaluate_combos(slots_act3)
    assert any(c.code == "cycle_acteur_3" and c.multi_add == pytest.approx(1.0) for c in c_act)

    # 10. Double Réal (+0.6 via cyanotype_auteur)
    slots_dir = [
        _slot(1, country="FR", genres=("COM",), directors=("Céline Sciamma",)),
        _slot(2, country="US", genres=("DRA",), directors=("Christopher Nolan",), stickers=(StickerInput("cyanotype_auteur", director_name="Celine Sciamma"),)),
        _slot(3, country="JP", genres=("ANI",)),
        _slot(4, country="KR", genres=("THR",)),
        _slot(5, country="UK", genres=("SF",)),
    ]
    assert any(c.code == "double_real" and c.multi_add == pytest.approx(0.6) for c in evaluate_combos(slots_dir))


def test_prolongation_both_metrics() -> None:
    # Under `entrees`: prolongation entrees > prev_entrees; under `seances`: seances > prev_seances
    slots_ok = [
        _slot(
            1,
            country="FR",
            genres=("COM",),
            entrees=160_000,
            salles=200,
            prev_entrees=150_000,  # 160k > 150k -> True
            seances=4_000,
            prev_seances=5_000,  # 4000 < 5000 -> False under seances!
            stickers=(StickerInput("prolongation"),),
        ),
    ]

    res_entrees = score_lineup(slots_ok, metric_override="entrees")
    s1_e = {st.code: st for st in res_entrees.slots[0].stickers}
    assert s1_e["prolongation"].triggered is True and s1_e["prolongation"].multi_add == pytest.approx(0.3)

    res_seances = score_lineup(slots_ok, metric_override="seances")
    s1_s = {st.code: st for st in res_seances.slots[0].stickers}
    assert s1_s["prolongation"].triggered is False

    slots_s_ok = [
        _slot(
            1,
            country="FR",
            genres=("COM",),
            seances=7_000,
            salles=200,
            prev_seances=6_000,
            stickers=(StickerInput("prolongation"),),
        )
    ]
    res_s_ok = score_lineup(slots_s_ok, metric_override="seances")
    s1_s_ok = {st.code: st for st in res_s_ok.slots[0].stickers}
    assert s1_s_ok["prolongation"].triggered is True


def test_all_remaining_bonus_stickers_echo_immunite_increvable_guilty_outsider_copie_zero_carte_blanche() -> None:
    slots = [
        # S1: echo disabled in S1, premiere_seance active (+0.2), ticket_stub (+0.1)
        _slot(
            1,
            country="FR",
            genres=("COM",),
            week=1,
            entrees=125_000,  # 200 chips
            rank=25,  # outside top 20
            prev_entrees=200_000,
            stickers=(StickerInput("echo"), StickerInput("premiere_seance"), StickerInput("ticket_stub")),
        ),
        # S2: echo active (+20% of prev week 250 + 100 = 350 -> +70 chips), immunite_cut (+0.3 & +50 top20 floor)
        _slot(
            2,
            country="US",
            genres=("DRA",),
            week=2,
            entrees=80_000,  # 160 chips
            rank=None,  # immunite_cut lifts Top 20 from 0 to 50
            prev_entrees=190_000,  # 250 chips
            prev_rank=5,  # +100 chips -> prev total 350 -> 20% = 70
            stickers=(StickerInput("echo"), StickerInput("immunite_cut")),
        ),
        # S5: increvable (+0.5), seance_privee (pct 8.0 < 10 -> +0.3), outsider (pulled uncommon, rank #12 -> +0.5)
        _slot(
            3,
            country="JP",
            genres=("ANI",),
            week=5,
            entrees=50_000,  # 120 chips
            rank=12,  # +50 chips
            pull_rarity="uncommon",
            rarity="rare",
            alignment_count=4,
            alignment_pct=8.0,
            stickers=(StickerInput("increvable"), StickerInput("seance_privee"), StickerInput("outsider")),
        ),
        # S2: plaisir_coupable (pulled epic, S2, rank #18 > 10 -> +0.5), ventre_mou (rank #18 in 11..20 -> +0.3), copie_zero (+0.6)
        _slot(
            4,
            country="KR",
            genres=("THR",),
            week=2,
            entrees=30_000,  # 90 chips
            rank=18,  # +50 chips
            pull_rarity="epic",
            rarity="epic",
            stickers=(StickerInput("plaisir_coupable"), StickerInput("ventre_mou"), StickerInput("copie_zero")),
        ),
        # carte_blanche (wildcard + x1.5)
        _slot(
            5,
            country="UK",
            genres=("SF",),
            week=2,
            entrees=20_000,  # 60 chips
            rank=None,
            stickers=(StickerInput("carte_blanche"),),
        ),
    ]
    res = score_lineup(slots, metric_override="entrees")

    # Slot 1: 200 chips, echo = 0
    assert res.slots[0].echo_chips == 0
    assert res.slots[0].slot_total_chips == 200
    # Slot 2: 160 + 50 (immunite_cut floor) + 70 (echo) = 280
    assert res.slots[1].immunite_floor_applied is True
    assert res.slots[1].echo_chips == 70
    assert res.slots[1].slot_total_chips == 280
    # Slot 3: 120 + 50 = 170
    assert res.slots[2].slot_total_chips == 170
    # Slot 4: 90 + 50 = 140
    assert res.slots[3].slot_total_chips == 140
    # Slot 5: 60
    assert res.slots[4].slot_total_chips == 60
    assert res.total_chips == 200 + 280 + 170 + 140 + 60

    # Times multi: ONLY carte_blanche (1.5); copie_zero is additive (+0.6)!
    assert res.times_multi == pytest.approx(1.5)
    # Sticker additive multi: 0.2 + 0.1 + 0.3 + 0.5 + 0.3 + 0.5 + 0.5 + 0.3 + 0.6 = 3.3
    assert res.sticker_multi_add == pytest.approx(3.3)
    combo_codes = {c.code for c in res.combos}
    assert "tour_du_monde" in combo_codes
    assert res.final_score == round(res.total_chips * res.total_multi)


def test_llama_maximizes_final_score_and_ignores_llama_and_carte_blanche() -> None:
    # Slot 1 has llama; Slot 2 has copie_zero (+0.6) & ticket_stub (+0.1); Slot 3 has carte_blanche (must NOT be copied!)
    slots = [
        _slot(1, country="FR", genres=("COM",), entrees=200_000, rank=2, stickers=(StickerInput("llama"),)),
        _slot(2, country="US", genres=("DRA",), entrees=200_000, rank=3, stickers=(StickerInput("copie_zero"), StickerInput("ticket_stub"))),
        _slot(3, country="JP", genres=("ANI",), entrees=100_000, stickers=(StickerInput("carte_blanche"),)),
        _slot(4, country="KR", genres=("THR",), entrees=100_000, stickers=(StickerInput("llama"),)),
        _slot(5, country="UK", genres=("SF",), entrees=100_000),
    ]
    res = score_lineup(slots, metric_override="entrees")
    llama1 = res.slots[0].stickers[0]
    llama4 = res.slots[3].stickers[0]
    assert llama1.code == "llama" and llama1.copied_code == "copie_zero" and llama1.copied_from_room == 2
    assert llama4.code == "llama" and llama4.copied_code == "copie_zero" and llama4.copied_from_room == 2
    # Times multi: only carte_blanche (1.5); copie_zero + 2x llama = +1.8 additive + ticket_stub (+0.1) = +1.9
    assert res.times_multi == pytest.approx(1.5)
    assert res.sticker_multi_add == pytest.approx(1.9)

    # Also test llama copying a surcharge (`visa_cnc`) to unlock Exception Culturelle (+1.0) over ticket_stub (+0.1)!
    slots_surch = [
        _slot(1, country="FR", genres=("COM",), entrees=100_000),
        _slot(2, country="FR", genres=("DRA",), entrees=100_000),
        _slot(3, country="FR", genres=("THR",), entrees=100_000),
        _slot(4, country="US", genres=("SF",), entrees=100_000, stickers=(StickerInput("visa_cnc"), StickerInput("ticket_stub"))),
        _slot(5, country="JP", genres=("ANI",), entrees=100_000, stickers=(StickerInput("llama"),)),
    ]
    res_s = score_lineup(slots_surch, metric_override="entrees")
    llama5 = res_s.slots[4].stickers[0]
    assert llama5.copied_code == "visa_cnc"
    assert any(c.code == "exception_culturelle" for c in res_s.combos)


def test_dead_slot_postponed_and_archived_rule_thibaut_a1() -> None:
    # Slot 5 is POSTPONED with Gold case (+0.4) and ticket_stub (+0.1) and FR country -> MUST be completely inactive!
    slots = [
        _slot(1, country="FR", genres=("COM",), entrees=125_000, rank=5),
        _slot(2, country="FR", genres=("COM",), entrees=125_000),
        _slot(3, country="FR", genres=("COM",), entrees=125_000),
        _slot(4, country="FR", genres=("COM",), entrees=125_000),
        _slot(
            5,
            country="FR",
            genres=("COM",),
            film_status=FilmStatus.POSTPONED.value,
            entrees=600_000,
            rank=1,
            case_code="holo_gold",
            case_tier=3,
            case_add=0.4,
            stickers=(StickerInput("ticket_stub"), StickerInput("copie_zero")),
        ),
    ]
    res = score_lineup(slots, metric_override="entrees")
    assert res.slots[4].is_dead is True
    assert res.slots[4].slot_total_chips == 0
    assert res.slots[4].case_multi_add == 0.0
    assert res.times_multi == pytest.approx(1.0)
    # 4 active FR COM films -> Trio de genre (+0.3) triggers, NOT Quinte (+1.0) and NOT Exception Culturelle (+1.0)
    combo_codes = {c.code for c in res.combos}
    assert "trio_de_genre" in combo_codes
    assert "quinte_de_genre" not in combo_codes
    assert "exception_culturelle" not in combo_codes
    assert res.total_chips == (200 + 100) + 200 * 3
    assert res.total_multi == pytest.approx(1.3)

    # Draft preview also flags POSTPONED alert without leaking chips
    preview = evaluate_draft_preview(slots)
    assert any(a["code"] == "postponed_film" and a["room_number"] == 5 for a in preview["alerts"])
    assert "total_chips" not in preview
    assert preview["static_total_multi"] == pytest.approx(1.3)


def test_manifeste_s9_example_and_cross_check_model_mjs_score_balatro() -> None:
    """Verify Manifeste §9 example (+1.4 multi) and exact parity with `scoreBalatro` in model.mjs."""
    # Manifeste §9: 4 big films + 1 small 60-chip film with Gold (+0.4) completing Quinte de genre (+1.0)
    base_4 = [
        _slot(1, country="US", genres=("ACT",), seances=24_000, rank=1),   # 400 + 200 = 600
        _slot(2, country="UK", genres=("ACT",), seances=16_000, rank=2),   # 350 + 150 = 500
        _slot(3, country="FR", genres=("ACT",), seances=11_000, rank=5),   # 300 + 100 = 400
        _slot(4, country="JP", genres=("ACT",), seances=7_500, rank=12),   # 250 + 50  = 300
    ]
    small_bare = _slot(5, country="KR", genres=("DRA",), seances=500, rank=40)  # 60 chips, breaks Quinte
    small_hero = _slot(
        5,
        country="KR",
        genres=("ACT",),
        seances=500,
        rank=40,
        case_code="holo_gold",
        case_tier=3,
        case_add=0.4,
    )  # 60 chips, completes Quinte (+1.0 vs Trio +0.3 -> +0.7 delta, +1.0 total) + Gold (+0.4)

    res_bare = score_lineup([*base_4, small_bare], metric_override="seances")
    res_hero = score_lineup([*base_4, small_hero], metric_override="seances")
    # Same total chips: 600 + 500 + 400 + 300 + 60 = 1860
    assert res_bare.total_chips == 1860
    assert res_hero.total_chips == 1860
    # In res_hero: Tour du Monde (+0.8) + Quinte de genre (+1.0) + Gold (+0.4) -> multi = 1 + 0.8 + 1.0 + 0.4 = 3.2
    # Exact match with model.mjs scoreBalatro:
    #   chips = 1860
    #   synAdd = 0.8 (tour_du_monde) + 1.0 (genre_quinte) = 1.8
    #   copyAdd = 0.4 (Gold)
    #   multi = (1 + 1.8 + 0.4) * 1 = 3.2
    #   total = 1860 * 3.2 = 5952
    assert res_hero.combo_multi_add == pytest.approx(1.8)
    assert res_hero.case_multi_add == pytest.approx(0.4)
    assert res_hero.total_multi == pytest.approx(3.2)
    assert res_hero.final_score == 5952

    # Additional parity check with Glitch (x1.5) + Foil (+0.1) + Prismatic (+0.2) + ticket_stub (+0.1)
    glitch_deck = [
        _slot(1, country="FR", genres=("COM",), seances=24_000, rank=1, case_code="holo_glitch", case_tier=4, case_times=1.5),
        _slot(2, country="FR", genres=("COM",), seances=12_000, rank=3, case_code="holo_foil", case_tier=1, case_add=0.1),
        _slot(3, country="FR", genres=("COM",), seances=5_000, rank=8, case_code="holo_prismatic", case_tier=2, case_add=0.2),
        _slot(4, country="FR", genres=("COM",), seances=2_500, rank=16, week=4, stickers=(StickerInput("ticket_stub"),)),
        _slot(5, country="FR", genres=("COM",), seances=1_400, rank=24, week=5),
    ]
    # model.mjs scoreBalatro math:
    #   chips: (400+200) + (300+150) + (200+100) + (120+50) + (90+0) = 600+450+300+170+90 = 1610
    #   synAdd: exception (1.0) + genre_quinte (1.0) = 2.0 (only 2 films in S4+, so no increvables)
    #   copyAdd: 0.1 (Foil) + 0.2 (Prismatic) + 0.1 (ticket_stub) = 0.4
    #   copyTimes: 1.5 (Glitch)
    #   multi = (1 + 2.0 + 0.4) * 1.5 = 3.4 * 1.5 = 5.1
    #   total = 1610 * 5.1 = 8211
    res_g = score_lineup(glitch_deck, metric_override="seances")
    assert res_g.total_chips == 1610
    assert res_g.combo_multi_add == pytest.approx(2.0)
    assert res_g.base_multi == pytest.approx(3.4)
    assert res_g.times_multi == pytest.approx(1.5)
    assert res_g.total_multi == pytest.approx(5.1)
    assert res_g.final_score == 8211


def test_echo_awards_floor_chips_in_s2_plus_when_prev_week_unranked() -> None:
    """Arbitration A2: in S2+, if S-1 had no explicit weekly row (hors Top 20), echo grants 20% of 60-chip floor (+12)."""
    slots = [
        _slot(
            1,
            country="FR",
            genres=("COM",),
            week=1,
            entrees=50_000,
            seances=3_000,
            prev_entrees=None,
            prev_seances=None,
            prev_rank=None,
            stickers=(StickerInput("echo"),),
        ),
        _slot(
            2,
            country="US",
            genres=("DRA",),
            week=2,
            entrees=50_000,  # 120 chips
            seances=3_000,   # 120 chips (tier 2_000..3_999)
            prev_entrees=None,
            prev_seances=None,
            prev_rank=None,
            stickers=(StickerInput("echo"),),
        ),
    ]

    for metric, expected_metric_chips in (("entrees", 120), ("seances", 120)):
        res = score_lineup(slots, metric_override=metric)
        # S1: echo disabled
        assert res.slots[0].echo_chips == 0
        assert res.slots[0].stickers[0].triggered is False
        # S2: echo awards 20% of 60-chip floor = +12 chips
        assert res.slots[1].echo_chips == 12
        assert res.slots[1].stickers[0].triggered is True
        assert res.slots[1].slot_total_chips == expected_metric_chips + 12


# =============================================================================
# Stickers V2 (22/12) — Complete test matrix from PROMPT_ANTIGRAVITY_STICKERS_V2.md
# =============================================================================


def test_v2_copie_zero_additive_and_llama_copy() -> None:
    """Copie zéro: 1 000 jetons, multi de base 1, un seul sticker -> 1 600. Avec un Lama qui la copie -> 2 200."""
    # 5 slots × 200 chips (entrees=125_000) = 1 000 chips, zero combos (FR/FR/US/JP/KR, distinct genres)
    base_slots = [
        _slot(1, country="FR", genres=("COM",), entrees=125_000, stickers=(StickerInput("copie_zero"),)),
        _slot(2, country="FR", genres=("DRA",), entrees=125_000),
        _slot(3, country="US", genres=("THR",), entrees=125_000),
        _slot(4, country="JP", genres=("ANI",), entrees=125_000),
        _slot(5, country="KR", genres=("SF",), entrees=125_000),
    ]
    res_single = score_lineup(base_slots, metric_override="entrees")
    assert res_single.total_chips == 1000
    assert res_single.combo_multi_add == pytest.approx(0.0)
    assert res_single.times_multi == pytest.approx(1.0)
    assert res_single.total_multi == pytest.approx(1.6)
    assert res_single.final_score == 1600

    # Preview also counts copie_zero as +0.6 additive, NOT x1.5
    preview = evaluate_draft_preview(base_slots)
    assert preview["static_sticker_multi_add"] == pytest.approx(0.6)
    assert preview["static_times_multi"] == pytest.approx(1.0)
    assert preview["static_total_multi"] == pytest.approx(1.6)

    # With a Lama on room 2 copying copie_zero -> +0.6 + 0.6 = +1.2 -> total_multi 2.2 -> 2 200
    with_llama = [
        base_slots[0],
        _slot(2, country="FR", genres=("DRA",), entrees=125_000, stickers=(StickerInput("llama"),)),
        base_slots[2],
        base_slots[3],
        base_slots[4],
    ]
    res_llama = score_lineup(with_llama, metric_override="entrees")
    assert res_llama.total_chips == 1000
    assert res_llama.times_multi == pytest.approx(1.0)
    assert res_llama.total_multi == pytest.approx(2.2)
    assert res_llama.final_score == 2200


def test_v2_seance_privee_thresholds_and_solo_player() -> None:
    """Séance privée: 9,9 % oui, 10 % non, seul joueur sur 3 oui, stats absentes non."""
    slots = [
        _slot(1, country="FR", genres=("COM",), alignment_count=9, alignment_pct=9.9, stickers=(StickerInput("seance_privee"),)),
        _slot(2, country="FR", genres=("DRA",), alignment_count=10, alignment_pct=10.0, stickers=(StickerInput("seance_privee"),)),
        _slot(3, country="US", genres=("THR",), alignment_count=1, alignment_pct=33.3, stickers=(StickerInput("seance_privee"),)),
        _slot(4, country="JP", genres=("ANI",), alignment_count=None, alignment_pct=None, stickers=(StickerInput("seance_privee"),)),
    ]
    res = score_lineup(slots, metric_override="entrees")
    assert res.slots[0].stickers[0].triggered is True and res.slots[0].stickers[0].multi_add == pytest.approx(0.3)
    assert res.slots[1].stickers[0].triggered is False
    assert res.slots[2].stickers[0].triggered is True and res.slots[2].stickers[0].multi_add == pytest.approx(0.3)
    assert res.slots[3].stickers[0].triggered is False


def test_v2_file_attente_top3_ties_min_count_and_mixed_alignment_json() -> None:
    """File d'attente: ex æquo au 3e rang oui, film programmé par 1 seul joueur non, clés vidéo ignorées."""
    fid1 = "11111111-1111-1111-1111-111111111111"
    fid2 = "22222222-2222-2222-2222-222222222222"
    fid3a = "33333333-3333-3333-3333-333333333333"
    fid3b = "44444444-4444-4444-4444-444444444444"
    fid5 = "55555555-5555-5555-5555-555555555555"
    # Mixed film UUID + video_id keys (exactly like lock_week_lineups writes)
    mixed_json = {
        fid1: {"count": 10, "pct": 50.0},
        "film_1": {"count": 10, "pct": 50.0},
        fid2: {"count": 7, "pct": 35.0},
        "film_2": {"count": 7, "pct": 35.0},
        fid3a: {"count": 5, "pct": 25.0},
        "film_3a": {"count": 5, "pct": 25.0},
        fid3b: {"count": 5, "pct": 25.0},
        "film_3b": {"count": 5, "pct": 25.0},
        fid5: {"count": 3, "pct": 15.0},
        "film_5": {"count": 3, "pct": 15.0},
    }
    ranking = compute_alignment_ranking_from_stats(mixed_json)
    assert set(ranking.keys()) == {fid1, fid2, fid3a, fid3b, fid5}
    assert ranking[fid1]["rank"] == 1
    assert ranking[fid2]["rank"] == 2
    assert ranking[fid3a]["rank"] == 3
    assert ranking[fid3b]["rank"] == 3  # Tie for 3rd place!
    assert ranking[fid5]["rank"] == 5

    slots = [
        _slot(1, country="FR", genres=("COM",), alignment_count=5, alignment_pct=25.0, alignment_rank=3, stickers=(StickerInput("file_attente"),)),
        _slot(2, country="FR", genres=("DRA",), alignment_count=3, alignment_pct=15.0, alignment_rank=5, stickers=(StickerInput("file_attente"),)),
        # Single player on film (rank 1, count 1 < 2 -> MUST NOT trigger!)
        _slot(3, country="US", genres=("THR",), alignment_count=1, alignment_pct=100.0, alignment_rank=1, stickers=(StickerInput("file_attente"),)),
        # Missing stats -> MUST NOT trigger!
        _slot(4, country="JP", genres=("ANI",), alignment_count=None, alignment_pct=None, alignment_rank=None, stickers=(StickerInput("file_attente"),)),
    ]
    res = score_lineup(slots, metric_override="entrees")
    assert res.slots[0].stickers[0].triggered is True and res.slots[0].stickers[0].multi_add == pytest.approx(0.3)
    assert res.slots[1].stickers[0].triggered is False
    assert res.slots[2].stickers[0].triggered is False
    assert res.slots[3].stickers[0].triggered is False


def test_v2_ventre_mou_ranks_11_to_20() -> None:
    """Ventre mou: rangs 11 et 20 oui, 10 et 21 non."""
    slots = [
        _slot(1, country="FR", genres=("COM",), rank=10, stickers=(StickerInput("ventre_mou"),)),
        _slot(2, country="FR", genres=("DRA",), rank=11, stickers=(StickerInput("ventre_mou"),)),
        _slot(3, country="US", genres=("THR",), rank=20, stickers=(StickerInput("ventre_mou"),)),
        _slot(4, country="JP", genres=("ANI",), rank=21, stickers=(StickerInput("ventre_mou"),)),
        _slot(5, country="KR", genres=("SF",), rank=None, stickers=(StickerInput("ventre_mou"),)),
    ]
    res = score_lineup(slots, metric_override="entrees")
    assert res.slots[0].stickers[0].triggered is False
    assert res.slots[1].stickers[0].triggered is True and res.slots[1].stickers[0].multi_add == pytest.approx(0.3)
    assert res.slots[2].stickers[0].triggered is True and res.slots[2].stickers[0].multi_add == pytest.approx(0.3)
    assert res.slots[3].stickers[0].triggered is False
    assert res.slots[4].stickers[0].triggered is False


def test_v2_navet_dor_epic_plus_s1_s2_and_rankings_loaded_guard() -> None:
    """Navet d'or: Epic S1 rang 11 oui, rang 10 non, S3 non, tiré Rare non, rang absent vérifie chargement."""
    slots = [
        _slot(1, country="FR", genres=("COM",), week=1, pull_rarity="epic", rank=11, stickers=(StickerInput("plaisir_coupable"),)),
        _slot(2, country="FR", genres=("DRA",), week=1, pull_rarity="epic", rank=10, stickers=(StickerInput("plaisir_coupable"),)),
        _slot(3, country="US", genres=("THR",), week=3, pull_rarity="epic", rank=11, stickers=(StickerInput("plaisir_coupable"),)),
        _slot(4, country="JP", genres=("ANI",), week=1, pull_rarity="rare", rank=11, stickers=(StickerInput("plaisir_coupable"),)),
        _slot(5, country="KR", genres=("SF",), week=2, pull_rarity="legendary", rank=None, stickers=(StickerInput("plaisir_coupable"),)),
    ]
    res = score_lineup(slots, metric_override="entrees", week_rankings_loaded=True)
    assert res.slots[0].stickers[0].triggered is True and res.slots[0].stickers[0].multi_add == pytest.approx(0.5)
    assert res.slots[1].stickers[0].triggered is False
    assert res.slots[2].stickers[0].triggered is False
    assert res.slots[3].stickers[0].triggered is False
    assert res.slots[4].stickers[0].triggered is True

    # Missing rank MUST NOT count as outside Top 10 if week rankings were NOT loaded
    unranked_only = [
        _slot(1, country="FR", genres=("COM",), week=1, pull_rarity="mythic", rank=None, stickers=(StickerInput("plaisir_coupable"),)),
    ]
    res_no_ranks = score_lineup(unranked_only, metric_override="entrees", week_rankings_loaded=False)
    assert res_no_ranks.slots[0].stickers[0].triggered is False
    res_with_ranks = score_lineup(unranked_only, metric_override="entrees", week_rankings_loaded=True)
    assert res_with_ranks.slots[0].stickers[0].triggered is True


def test_v2_seance_express_and_marathon_separated_durations() -> None:
    """Séance Express: 480 oui, 481 non; 570 + 2 Non-stop oui; 615 + 3 Non-stop non; durée vide non. Marathon: 660 + 1 Non-stop oui."""
    # 480 min exact -> YES
    s_480 = [_slot(i + 1, country="FR", genres=(f"G{i}",), runtime=96) for i in range(5)]
    assert any(c.code == "seance_express" and c.multi_add == pytest.approx(0.5) for c in evaluate_combos(s_480))
    prog_480 = {p["code"]: p for p in evaluate_combo_progress(s_480)}
    assert prog_480["seance_express"]["triggered"] is True

    # 481 min -> NO
    s_481 = [*[_slot(i + 1, country="FR", genres=(f"G{i}",), runtime=96) for i in range(4)], _slot(5, country="FR", genres=("G4",), runtime=97)]
    assert not any(c.code == "seance_express" for c in evaluate_combos(s_481))

    # 570 min with 2 Non-stop (-90 -> 480) -> YES
    s_570_2pt = [
        _slot(1, country="FR", genres=("G0",), runtime=114, stickers=(StickerInput("prime_time"),)),
        _slot(2, country="US", genres=("G1",), runtime=114, stickers=(StickerInput("prime_time"),)),
        _slot(3, country="JP", genres=("G2",), runtime=114),
        _slot(4, country="KR", genres=("G3",), runtime=114),
        _slot(5, country="UK", genres=("G4",), runtime=114),
    ]
    c_570 = evaluate_combos(s_570_2pt)
    assert any(c.code == "seance_express" and c.surcharges_used == 2 for c in c_570)

    # 615 min with 3 Non-stop (capped at 2 -> 615 - 90 = 525 > 480) -> NO
    s_615_3pt = [
        _slot(1, country="FR", genres=("G0",), runtime=123, stickers=(StickerInput("prime_time"),)),
        _slot(2, country="US", genres=("G1",), runtime=123, stickers=(StickerInput("prime_time"),)),
        _slot(3, country="JP", genres=("G2",), runtime=123, stickers=(StickerInput("prime_time"),)),
        _slot(4, country="KR", genres=("G3",), runtime=123),
        _slot(5, country="UK", genres=("G4",), runtime=123),
    ]
    assert not any(c.code == "seance_express" for c in evaluate_combos(s_615_3pt))

    # Missing / zero duration on 1 film -> MUST NOT trigger Séance Express!
    s_missing_dur = [
        _slot(1, country="FR", genres=("G0",), runtime=90),
        _slot(2, country="US", genres=("G1",), runtime=90),
        _slot(3, country="JP", genres=("G2",), runtime=90),
        _slot(4, country="KR", genres=("G3",), runtime=90),
        _slot(5, country="UK", genres=("G4",), runtime=0),
    ]
    assert not any(c.code == "seance_express" for c in evaluate_combos(s_missing_dur))
    prog_missing = {p["code"]: p for p in evaluate_combo_progress(s_missing_dur)}
    assert prog_missing["seance_express"]["triggered"] is False

    # Marathon: 660 min with 1 Non-stop -> YES (Non-stop never hurts Marathon!)
    s_mar_with_pt = [
        _slot(1, country="FR", genres=("G0",), runtime=132, stickers=(StickerInput("prime_time"),)),
        _slot(2, country="US", genres=("G1",), runtime=132),
        _slot(3, country="JP", genres=("G2",), runtime=132),
        _slot(4, country="KR", genres=("G3",), runtime=132),
        _slot(5, country="UK", genres=("G4",), runtime=132),
    ]
    assert any(c.code == "marathon" and c.multi_add == pytest.approx(0.3) for c in evaluate_combos(s_mar_with_pt))

    # Séance Express: 480 min with 1 Version longue (director_cut) -> YES (Version longue never hurts Séance Express!)
    s_exp_with_dc = [
        _slot(1, country="FR", genres=("G0",), runtime=96, stickers=(StickerInput("director_cut"),)),
        *[_slot(i + 2, country="US", genres=(f"G{i + 1}",), runtime=96) for i in range(4)],
    ]
    assert any(c.code == "seance_express" for c in evaluate_combos(s_exp_with_dc))


def test_v2_circuit_inde_first_day_seances_and_fallback() -> None:
    """Circuit Indé: 499 oui, 500 non; repli sur release_copies < 300 quand first_day_seances manque; vide non."""
    # 5 films with first_day_seances = 499 -> YES (even if release_copies is high!)
    s_499 = [
        _slot(i + 1, country="FR", genres=(f"G{i}",), copies=600, first_day_seances=499)
        for i in range(5)
    ]
    assert any(c.code == "circuit_inde" and c.multi_add == pytest.approx(0.6) for c in evaluate_combos(s_499))

    # 1 film with first_day_seances = 500 -> NO (even if release_copies < 300!)
    s_500 = [
        *[_slot(i + 1, country="FR", genres=(f"G{i}",), first_day_seances=499) for i in range(4)],
        _slot(5, country="US", genres=("G4",), copies=150, first_day_seances=500),
    ]
    assert not any(c.code == "circuit_inde" for c in evaluate_combos(s_500))

    # Fallback on release_copies < 300 when first_day_seances is None
    s_fallback = [
        _slot(1, country="FR", genres=("G0",), first_day_seances=320),
        _slot(2, country="US", genres=("G1",), first_day_seances=None, copies=299),
        _slot(3, country="JP", genres=("G2",), first_day_seances=None, copies=180),
        _slot(4, country="KR", genres=("G3",), first_day_seances=900, stickers=(StickerInput("label_art_essai"),)),
        _slot(5, country="UK", genres=("G4",), first_day_seances=None, copies=None, stickers=(StickerInput("label_art_essai"),)),
    ]
    assert any(c.code == "circuit_inde" and c.surcharges_used == 2 for c in evaluate_combos(s_fallback))

    # Both None without surcharge -> NO
    s_none = [
        *[_slot(i + 1, country="FR", genres=(f"G{i}",), first_day_seances=200) for i in range(4)],
        _slot(5, country="US", genres=("G4",), first_day_seances=None, copies=None),
    ]
    assert not any(c.code == "circuit_inde" for c in evaluate_combos(s_none))
