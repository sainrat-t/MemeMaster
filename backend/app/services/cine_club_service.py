"""EPIC-07 Social Service: Box-Office Hebdo, Weekly Hall of Fame & Ciné-Clubs.

Key guarantees:
  - Box-Office Hebdo (M§11.2): percentiles (Top 1 / 5 / 15 / 50 %) reset every Tape Report,
    strictly exclude `is_auto_renewed = True` lineups from thresholds & ranks. Bobines of the
    top 10: see `box_office_blog_service`.
  - Hall of Fame hebdo (M§11.4): 3 categories recomputed idempotently at Tape Report & recalc:
      * Box-Office King (best overall lineup score)
      * Meilleur Coup Indé (best lineup with no Top 3 film and no Legendary+ cassette)
      * Plus Gros Braquage (cassette with largest marginal delta: score_with - score_without)
  - Ciné-Clubs (M§11.3): 4–20 members, invite code/link, 8-week season closed at S1 lock,
    dualisable model storing & computing BOTH cumulative top 6/8 AND 1v1 duels (3/1/0,
    draw <= 1 %, ghost 'Le Projectionniste' at club median), cosmetic-only champion rewards
    (decorative sticker + profile title), and strict Sunday 20h01 Europe/Paris fog-lift privacy.
"""

from __future__ import annotations

import math
import statistics
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.constants import DEFAULT_GAME_CONFIGS, DEFAULT_STICKERS, RARITY_RANK
from app.core.game_config import get_all_game_configs
from app.models.cine_club import (
    CineClub,
    CineClubDuel,
    CineClubHallNote,
    CineClubMember,
    CineClubSeason,
    CineClubStanding,
    CineClubWeekScore,
    WeeklyBoxOfficeSnapshot,
    WeeklyHallOfFameEntry,
    generate_club_invite_code,
)
from app.models.film import Film, FilmWeeklyStat
from app.models.game import UserCard
from app.models.lineup import Lineup, LineupScore, WeeklyTapeReportRun
from app.models.social import Notification
from app.models.user import User
from app.services.lineup_service import (
    PARIS_TZ,
    compute_cinema_week_schedule,
    prev_cinema_week_key,
    resolve_lock_schedule_params,
    week_key_from_wednesday,
    wednesday_from_week_key,
)
from app.services.scoring_engine import SlotSnapshotInput, score_lineup

HOF_CATEGORY_META: dict[str, dict[str, str]] = {
    "box_office_king": {
        "label": "BOX-OFFICE KING",
        "description": "Meilleure programmation de la semaine",
    },
    "meilleur_coup_inde": {
        "label": "MEILLEUR COUP INDÉ",
        "description": "Meilleure programmation sans film du Top 3 ni cassette Legendary+",
    },
    "plus_gros_braquage": {
        "label": "PLUS GROS BRAQUAGE",
        "description": "Cassette dont le retrait fait le plus baisser le score final",
    },
}

GHOST_PLAYER_ID = "00000000-0000-0000-0000-000000000000"


def _fmt_int_fr(n: int) -> str:
    return f"{int(n):,}".replace(",", "\u202f")


def player_handle(user: User | None, user_id: uuid.UUID) -> str:
    return user.username if user and user.username else f"joueur_{str(user_id)[:6]}"


STICKER_NAMES = {s["code"]: s["name"] for s in DEFAULT_STICKERS}


def _slot_stickers(snap: dict[str, Any]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for st in snap.get("stickers") or snap.get("bonus_stickers") or []:
        if isinstance(st, dict):
            code = str(st.get("code") or st.get("id") or "")
            if not code:
                continue
            out.append(
                {
                    "code": code,
                    "name": str(st.get("name") or STICKER_NAMES.get(code, code)),
                    "family": st.get("family"),
                    "actor_name": st.get("actor_name"),
                    "director_name": st.get("director_name"),
                }
            )
        elif isinstance(st, str) and st:
            out.append({"code": st, "name": STICKER_NAMES.get(st, st)})
    return out


def _upsert_decorative_sticker(card: UserCard, entry: dict[str, Any]) -> bool:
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


# ---------------------------------------------------------------------------
# Pure math / scheduling helpers
# ---------------------------------------------------------------------------
def compute_percentile_tiers(
    active_scores_desc: list[int],
    tier_pcts: list[int] | None = None,
) -> list[dict[str, Any]]:
    pcts = [int(p) for p in (tier_pcts or [1, 5, 15, 50])]
    n = len(active_scores_desc)
    tiers: list[dict[str, Any]] = []
    for pct in pcts:
        if n == 0:
            min_score = 0
        else:
            cutoff_rank = min(n, max(1, math.ceil(n * pct / 100.0)))
            min_score = int(active_scores_desc[cutoff_rank - 1])
        tiers.append(
            {
                "label": f"Top {pct} %",
                "threshold_pct": pct,
                "min_score": min_score,
            }
        )
    return tiers


def generate_duel_schedule(
    member_ids: list[uuid.UUID],
    total_weeks: int = 8,
) -> list[list[tuple[uuid.UUID, uuid.UUID | None]]]:
    """Single round-robin (circle / Berger method) over `total_weeks`.

    - Odd member count: injects `None` sentinel representing ghost 'Le Projectionniste'.
    - Avoids repeating opponents for as long as possible (`N - 1` rounds for even N, `N` for odd N).
    """
    ordered: list[uuid.UUID | None] = sorted(member_ids, key=str)
    if len(ordered) % 2 == 1:
        ordered.append(None)

    n = len(ordered)
    if n < 2:
        return [[] for _ in range(total_weeks)]

    ring = list(ordered)
    schedule: list[list[tuple[uuid.UUID, uuid.UUID | None]]] = []
    for _week_idx in range(total_weeks):
        pairs: list[tuple[uuid.UUID, uuid.UUID | None]] = []
        for i in range(n // 2):
            a = ring[i]
            b = ring[n - 1 - i]
            if a is None and b is None:
                continue
            if a is None:
                assert b is not None
                pairs.append((b, None))
            else:
                pairs.append((a, b))
        schedule.append(pairs)
        # Circle rotation keeping ring[0] fixed
        ring = [ring[0], ring[-1], *ring[1:-1]]
    return schedule


def evaluate_duel_outcome(
    score_a: int,
    score_b: int,
    *,
    draw_margin_pct: float = 1.0,
    pts_win: int = 3,
    pts_draw: int = 1,
    pts_loss: int = 0,
) -> tuple[str, str, int, int]:
    """Return `(outcome_a, outcome_b, points_a, points_b)` with draw when diff <= `draw_margin_pct` %."""
    if score_a == score_b:
        return ("draw", "draw", pts_draw, pts_draw)
    max_s = max(score_a, score_b)
    if max_s > 0:
        diff_pct = abs(score_a - score_b) / max_s * 100.0
        if diff_pct <= draw_margin_pct + 1e-9:
            return ("draw", "draw", pts_draw, pts_draw)
    if score_a > score_b:
        return ("win", "loss", pts_win, pts_loss)
    return ("loss", "win", pts_loss, pts_win)


def is_fog_lifted_for_week(
    week_key: str,
    *,
    run: WeeklyTapeReportRun | None = None,
    schedule_cfg: dict[str, Any] | None = None,
    now: datetime | None = None,
) -> tuple[bool, datetime]:
    """Check fog-lift timing for `week_key` (default Sunday 20h01 Europe/Paris for current_week)."""
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)

    cfg = schedule_cfg or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    tz_name = str(cfg.get("timezone") or "Europe/Paris")
    try:
        tz = ZoneInfo(tz_name)
    except Exception:
        tz = PARIS_TZ

    lp = resolve_lock_schedule_params(cfg)
    lock_hour = lp["lock_hour"]
    lock_min = lp["lock_minute"]
    fog_delay = lp["fog_lift_minute"]

    wed = wednesday_from_week_key(week_key)
    if lp["lock_target_mode"] == "next_week":
        lock_date = wed - timedelta(days=7 - lp["lock_offset_from_wed"])
    else:
        lock_date = wed + timedelta(days=lp["lock_offset_from_wed"])
    scheduled_lock_local = datetime(
        lock_date.year, lock_date.month, lock_date.day, lock_hour, lock_min, 0, tzinfo=tz
    )
    scheduled_fog_utc = (scheduled_lock_local + timedelta(minutes=fog_delay)).astimezone(timezone.utc)

    if run is not None and run.fog_lifted_at is not None:
        fog_dt = run.fog_lifted_at
        if fog_dt.tzinfo is None:
            fog_dt = fog_dt.replace(tzinfo=timezone.utc)
        return (ref_now >= fog_dt, fog_dt)

    return (ref_now >= scheduled_fog_utc, scheduled_fog_utc)


# ---------------------------------------------------------------------------
# Box-Office Hebdo & Weekly Hall of Fame (called in Tape Report & recalc)
# ---------------------------------------------------------------------------
async def compute_box_office_hebdo_for_week(
    session: AsyncSession,
    *,
    week_key: str,
    scored_pairs: list[tuple[Lineup, LineupScore]],
    configs: dict[str, Any],
    now: datetime,
) -> dict[str, Any]:
    """Compute & persist weekly percentile cutoffs excluding auto-renewed lineups (M§11.2)."""
    bo_cfg = configs.get("box_office_hebdo") or DEFAULT_GAME_CONFIGS["box_office_hebdo"]
    exclude_auto = bool(bo_cfg.get("exclude_auto_renewed", True))
    tier_pcts = list(bo_cfg.get("percentile_tiers") or [1, 5, 15, 50])

    eligible = [
        (l, sc) for l, sc in scored_pairs if not (exclude_auto and bool(l.is_auto_renewed))
    ]
    eligible.sort(key=lambda pair: (-int(pair[1].final_score), str(pair[0].user_id)))
    active_n = len(eligible)

    for idx, (_l, sc) in enumerate(eligible, start=1):
        sc.rank_position = idx
        sc.active_players_count = active_n
        sc.percentile_rank = round(100.0 * idx / active_n, 1) if active_n > 0 else None

    for l, sc in scored_pairs:
        if exclude_auto and bool(l.is_auto_renewed):
            sc.rank_position = None
            sc.active_players_count = active_n
            sc.percentile_rank = None

    scores_desc = [int(sc.final_score) for _l, sc in eligible]
    tiers = compute_percentile_tiers(scores_desc, tier_pcts)

    snap = await session.get(WeeklyBoxOfficeSnapshot, week_key)
    if snap is None:
        snap = WeeklyBoxOfficeSnapshot(
            week_key=week_key,
            active_players_count=active_n,
            total_scored_count=len(scored_pairs),
            tiers_json=tiers,
            computed_at=now,
        )
        session.add(snap)
    else:
        snap.active_players_count = active_n
        snap.total_scored_count = len(scored_pairs)
        snap.tiers_json = tiers
        snap.computed_at = now

    await session.flush()
    return {
        "week_key": week_key,
        "active_players_count": active_n,
        "total_scored_count": len(scored_pairs),
        "tiers": tiers,
    }


async def compute_hall_of_fame_for_week(
    session: AsyncSession,
    *,
    week_key: str,
    scored_entries: list[tuple[Lineup, LineupScore, list[SlotSnapshotInput]]],
    stats_by_film: dict[uuid.UUID, FilmWeeklyStat],
    films_by_id: dict[uuid.UUID, Film],
    configs: dict[str, Any],
    sticker_params: dict[str, dict[str, Any]],
    metric_used: str,
    config_version: str,
    now: datetime,
) -> list[dict[str, Any]]:
    """Compute & persist the 3 weekly Hall of Fame winners idempotently (M§11.4)."""
    # Clear existing entries for `week_key` so recalculation is 100% idempotent
    await session.execute(
        delete(WeeklyHallOfFameEntry).where(WeeklyHallOfFameEntry.week_key == week_key)
    )
    if not scored_entries:
        await session.flush()
        return []

    user_ids = list({l.user_id for l, _sc, _inps in scored_entries})
    u_rows = (await session.execute(select(User).where(User.id.in_(user_ids)))).scalars().all()
    users_map = {u.id: u for u in u_rows}

    wm_cfg = configs.get("weekly_metric") or DEFAULT_GAME_CONFIGS["weekly_metric"]
    cb_cfg = configs.get("combos") or DEFAULT_GAME_CONFIGS["combos"]
    legendary_rank = RARITY_RANK["legendary"]

    def _uname(uid: uuid.UUID) -> str:
        u = users_map.get(uid)
        return (u.username if u and u.username else f"joueur_{str(uid)[:6]}")

    # 1. Box-Office King: highest final_score overall
    king_l, king_sc, _ = max(
        scored_entries,
        key=lambda item: (int(item[1].final_score), int(item[1].total_chips), -int(item[0].user_id.int)),
    )
    king_combos = [c.get("display_name") for c in (king_sc.combos_json or []) if isinstance(c, dict) and c.get("display_name")]
    king_sub = " · ".join(king_combos[:2]) if king_combos else "Meilleure programmation"
    king_multi = f"{float(king_sc.total_multi):.2f}".replace(".", ",")
    king_entry = WeeklyHallOfFameEntry(
        week_key=week_key,
        category="box_office_king",
        user_id=king_l.user_id,
        username=_uname(king_l.user_id),
        lineup_id=king_l.id,
        score_value=int(king_sc.final_score),
        subtitle=king_sub,
        detail=f"{_fmt_int_fr(king_sc.total_chips)} jetons × {king_multi}",
        metadata_json={
            "total_chips": int(king_sc.total_chips),
            "total_multi": round(float(king_sc.total_multi), 3),
            "combos": king_combos,
        },
        computed_at=now,
    )
    session.add(king_entry)

    # 2. Meilleur Coup Indé: no Top 3 film AND no Legendary+ cassette
    inde_candidates: list[tuple[Lineup, LineupScore, list[SlotSnapshotInput]]] = []
    for l, sc, inps in scored_entries:
        disqualified = False
        for sl in l.slots:
            fid = sl.film_id
            st = stats_by_film.get(fid) if fid else None
            if st is not None and st.rank is not None and 1 <= int(st.rank) <= 3:
                disqualified = True
                break
            snap = sl.snapshot_json or {}
            film_obj = films_by_id.get(fid) if fid else None
            rarities_to_check = [
                str(snap.get("current_rarity") or "common").lower(),
                str(snap.get("rarity_at_pull") or "common").lower(),
            ]
            if film_obj is not None:
                rarities_to_check.append(str(film_obj.current_rarity or "common").lower())
            if any(RARITY_RANK.get(r, 0) >= legendary_rank for r in rarities_to_check):
                disqualified = True
                break
        if not disqualified:
            inde_candidates.append((l, sc, inps))

    entries_created: list[WeeklyHallOfFameEntry] = [king_entry]

    if inde_candidates:
        inde_l, inde_sc, _ = max(
            inde_candidates,
            key=lambda item: (int(item[1].final_score), int(item[1].total_chips), -int(item[0].user_id.int)),
        )
        inde_combos = [c.get("display_name") for c in (inde_sc.combos_json or []) if isinstance(c, dict) and c.get("display_name")]
        inde_sub = " · ".join(inde_combos[:2]) if inde_combos else "Sans Top 3 ni Legendary+"
        inde_multi = f"{float(inde_sc.total_multi):.2f}".replace(".", ",")
        inde_entry = WeeklyHallOfFameEntry(
            week_key=week_key,
            category="meilleur_coup_inde",
            user_id=inde_l.user_id,
            username=_uname(inde_l.user_id),
            lineup_id=inde_l.id,
            score_value=int(inde_sc.final_score),
            subtitle=inde_sub,
            detail=f"{_fmt_int_fr(inde_sc.total_chips)} jetons × {inde_multi} · hors Top 3 et Legendary+",
            metadata_json={
                "total_chips": int(inde_sc.total_chips),
                "total_multi": round(float(inde_sc.total_multi), 3),
                "combos": inde_combos,
            },
            computed_at=now,
        )
        session.add(inde_entry)
        entries_created.append(inde_entry)

    # 3. Plus Gros Braquage (arbitrage Thibaut 07/12):
    #    Marginal delta = score_with_cassette - score_without_cassette (combos + multi + jetons included)
    best_heist: tuple[int, int, int, Lineup, SlotSnapshotInput, int, int] | None = None
    for l, sc, inps in scored_entries:
        if not inps:
            continue
        full_score = int(sc.final_score)
        for idx, slot_inp in enumerate(inps):
            without = [x for i, x in enumerate(inps) if i != idx]
            if without:
                res_without = score_lineup(
                    without,
                    weekly_metric_cfg=wm_cfg,
                    combos_cfg=cb_cfg,
                    sticker_params_map=sticker_params,
                    metric_override=metric_used,
                    config_version=config_version,
                    week_rankings_loaded=any(s.rank is not None for s in stats_by_film.values()),
                )
                score_without = int(res_without.final_score)
            else:
                score_without = 0
            delta = full_score - score_without
            key_tuple = (delta, full_score, -slot_inp.room_number)
            if best_heist is None or key_tuple > (best_heist[0], best_heist[1], best_heist[2]):
                best_heist = (delta, full_score, -slot_inp.room_number, l, slot_inp, full_score, score_without)

    if best_heist is not None:
        delta, _, _, heist_l, heist_slot, full_s, without_s = best_heist
        heist_film = films_by_id.get(uuid.UUID(heist_slot.film_id)) if heist_slot.film_id else None
        case_part = (
            f"Boîtier {heist_slot.case_display_name}"
            if heist_slot.case_display_name and heist_slot.case_tier > 0
            else "Boîtier Standard"
        )
        heist_entry = WeeklyHallOfFameEntry(
            week_key=week_key,
            category="plus_gros_braquage",
            user_id=heist_l.user_id,
            username=_uname(heist_l.user_id),
            lineup_id=heist_l.id,
            score_value=int(delta),
            subtitle=heist_slot.title,
            detail=(
                f"{case_part} · {_fmt_int_fr(full_s)} pts avec vs "
                f"{_fmt_int_fr(without_s)} pts sans elle"
            ),
            metadata_json={
                "film_id": heist_slot.film_id,
                "video_id": heist_slot.video_id,
                "title": heist_slot.title,
                "poster_path": heist_film.poster_path if heist_film else None,
                "room_number": heist_slot.room_number,
                "case_display_name": heist_slot.case_display_name,
                "score_with": full_s,
                "score_without": without_s,
                "marginal_delta": int(delta),
            },
            computed_at=now,
        )
        session.add(heist_entry)
        entries_created.append(heist_entry)

    await session.flush()
    return [serialize_hof_entry(e) for e in entries_created]


def serialize_hof_entry(entry: WeeklyHallOfFameEntry) -> dict[str, Any]:
    meta = HOF_CATEGORY_META.get(entry.category, {"label": entry.category.upper(), "description": ""})
    if entry.category == "plus_gros_braquage":
        score_label = f"+{_fmt_int_fr(entry.score_value)} pts"
    else:
        score_label = f"{_fmt_int_fr(entry.score_value)} pts"
    return {
        "category": entry.category,
        "category_label": meta["label"],
        "subtitle": entry.subtitle,
        "user_id": str(entry.user_id),
        "handle": entry.username,
        "score_value": int(entry.score_value),
        "score_label": score_label,
        "detail": entry.detail,
        "metadata": entry.metadata_json or {},
    }


# ---------------------------------------------------------------------------
# Ciné-Club CRUD & Lifecycle
# ---------------------------------------------------------------------------
async def create_cine_club(
    session: AsyncSession,
    *,
    owner: User,
    name: str,
    start_week_key: str | None = None,
    now: datetime | None = None,
) -> CineClub:
    clean_name = name.strip()
    if len(clean_name) < 2 or len(clean_name) > 64:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Le nom du Ciné-Club doit contenir entre 2 et 64 caractères.",
        )

    configs = await get_all_game_configs(session)
    club_cfg = configs.get("cine_club") or DEFAULT_GAME_CONFIGS["cine_club"]
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    sched = compute_cinema_week_schedule(now=now, schedule_cfg=sched_cfg)
    target_start_wk = (start_week_key or sched["draft_week_key"]).strip().upper()
    wednesday_from_week_key(target_start_wk)  # validate format

    # Generate unique invite code
    invite_code = generate_club_invite_code()
    for _ in range(10):
        exists = (
            await session.execute(select(CineClub.id).where(CineClub.invite_code == invite_code))
        ).scalar_one_or_none()
        if exists is None:
            break
        invite_code = generate_club_invite_code()

    club = CineClub(
        name=clean_name,
        invite_code=invite_code,
        owner_user_id=owner.id,
        is_active=True,
    )
    session.add(club)
    await session.flush()

    session.add(CineClubMember(club_id=club.id, user_id=owner.id, role="owner"))
    season = CineClubSeason(
        club_id=club.id,
        season_number=1,
        name="Saison 1",
        start_week_key=target_start_wk,
        total_weeks=int(club_cfg.get("season_weeks", 8)),
        best_weeks_count=int(club_cfg.get("best_weeks_count", 6)),
        status="recruiting",
        roster_user_ids_json=[str(owner.id)],
    )
    session.add(season)
    await session.flush()
    await session.commit()
    await session.refresh(club)
    return club


async def get_cine_club_invite_preview(
    session: AsyncSession,
    *,
    invite_code: str,
) -> dict[str, Any]:
    code = invite_code.strip().upper()
    club = (
        await session.execute(
            select(CineClub)
            .options(selectinload(CineClub.members), selectinload(CineClub.seasons))
            .where(CineClub.invite_code == code, CineClub.is_active.is_(True))
        )
    ).scalar_one_or_none()
    if club is None:
        raise HTTPException(status_code=404, detail="Lien d'invitation Ciné-Club introuvable.")

    configs = await get_all_game_configs(session)
    club_cfg = configs.get("cine_club") or DEFAULT_GAME_CONFIGS["cine_club"]
    min_m = int(club_cfg.get("min_members", 2))
    max_m = int(club_cfg.get("max_members", 20))
    allow_mid_join = bool(club_cfg.get("allow_mid_season_join", True))
    latest_season = club.seasons[0] if club.seasons else None
    owner = await session.get(User, club.owner_user_id)
    members_count = len(club.members)
    member_rows = (
        await session.execute(
            select(User)
            .join(CineClubMember, CineClubMember.user_id == User.id)
            .where(CineClubMember.club_id == club.id)
            .order_by(CineClubMember.joined_at)
        )
    ).scalars().all()
    registrations_open = bool(
        members_count < max_m
        and (
            allow_mid_join
            or (
                latest_season is not None
                and latest_season.status == "recruiting"
                and latest_season.registrations_closed_at is None
            )
        )
    )
    return {
        "club_id": str(club.id),
        "club_name": club.name,
        "invite_code": club.invite_code,
        "owner_handle": (owner.username if owner and owner.username else "Fondateur"),
        "members": [{"user_id": str(u.id), "handle": player_handle(u, u.id), "avatar": u.avatar_json} for u in member_rows],
        "members_count": members_count,
        "min_members": min_m,
        "max_members": max_m,
        "season_name": latest_season.name if latest_season else "Saison 1",
        "season_status": latest_season.status if latest_season else "recruiting",
        "start_week_key": latest_season.start_week_key if latest_season else None,
        "registrations_open": registrations_open,
    }


async def join_cine_club_by_code(
    session: AsyncSession,
    *,
    user: User,
    invite_code: str,
) -> CineClub:
    code = invite_code.strip().upper()
    club = (
        await session.execute(
            select(CineClub)
            .options(selectinload(CineClub.members), selectinload(CineClub.seasons))
            .where(CineClub.invite_code == code, CineClub.is_active.is_(True))
            .with_for_update(of=CineClub)
        )
    ).scalar_one_or_none()
    if club is None:
        raise HTTPException(status_code=404, detail="Lien d'invitation Ciné-Club introuvable.")

    # Already a member -> idempotent
    if any(m.user_id == user.id for m in club.members):
        return club

    configs = await get_all_game_configs(session)
    club_cfg = configs.get("cine_club") or DEFAULT_GAME_CONFIGS["cine_club"]
    max_m = int(club_cfg.get("max_members", 20))
    allow_mid_join = bool(club_cfg.get("allow_mid_season_join", True))

    if len(club.members) >= max_m:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ce Ciné-Club est complet ({max_m} membres maximum).",
        )

    latest_season = club.seasons[0] if club.seasons else None
    if (
        not allow_mid_join
        and latest_season is not None
        and (
            latest_season.registrations_closed_at is not None or latest_season.status == "active"
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Les inscriptions pour la saison en cours sont closes depuis le verrouillage de la semaine 1.",
        )

    session.add(CineClubMember(club_id=club.id, user_id=user.id, role="member"))
    if latest_season is not None and latest_season.status in ("recruiting", "active"):
        roster = list(latest_season.roster_user_ids_json or [])
        if str(user.id) not in roster:
            roster.append(str(user.id))
            latest_season.roster_user_ids_json = roster
        if latest_season.status == "active":
            existing_standing = (
                await session.execute(
                    select(CineClubStanding).where(
                        CineClubStanding.season_id == latest_season.id,
                        CineClubStanding.user_id == user.id,
                    )
                )
            ).scalar_one_or_none()
            if existing_standing is None:
                session.add(
                    CineClubStanding(
                        season_id=latest_season.id,
                        user_id=user.id,
                        cumulative_rank=len(roster),
                        best_n_score=0,
                        total_season_score=0,
                        weeks_played=0,
                        duel_rank=len(roster),
                        duel_points=0,
                        duel_wins=0,
                        duel_draws=0,
                        duel_losses=0,
                    )
                )
    await session.commit()
    await session.refresh(club)
    return club


async def lock_cine_clubs_for_week(
    session: AsyncSession,
    *,
    week_key: str,
    now: datetime | None = None,
) -> dict[str, int]:
    """Close registrations & freeze roster + generate 8-week schedule for recruiting seasons at S1 lock."""
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)

    target_wk = week_key.strip().upper()
    target_wed = wednesday_from_week_key(target_wk)
    configs = await get_all_game_configs(session)
    club_cfg = configs.get("cine_club") or DEFAULT_GAME_CONFIGS["cine_club"]
    if not club_cfg.get("duels_enabled", False):  # M§11.3, 22/12
        return {"seasons_started": 0, "seasons_deferred": 0}
    min_m = int(club_cfg.get("min_members", 2))
    max_m = int(club_cfg.get("max_members", 20))
    allow_mid_join = bool(club_cfg.get("allow_mid_season_join", True))

    recruiting_seasons = (
        await session.execute(
            select(CineClubSeason)
            .options(selectinload(CineClubSeason.club).selectinload(CineClub.members))
            .where(CineClubSeason.status == "recruiting")
            .with_for_update(of=CineClubSeason)
        )
    ).scalars().all()

    started_count = 0
    deferred_count = 0

    for season in recruiting_seasons:
        start_wed = wednesday_from_week_key(season.start_week_key)
        if start_wed > target_wed:
            continue

        member_ids = [m.user_id for m in season.club.members][:max_m]
        if len(member_ids) < min_m:
            # Not enough players yet (< 4): defer start to next week
            next_wed = target_wed + timedelta(days=7)
            season.start_week_key = week_key_from_wednesday(next_wed)
            deferred_count += 1
            continue

        # Close registrations & start season at `target_wk`
        season.start_week_key = target_wk
        season.status = "active"
        season.registrations_closed_at = ref_now
        ordered_ids = sorted(member_ids, key=str)
        season.roster_user_ids_json = [str(uid) for uid in ordered_ids]

        # Initialize standings rows
        await session.execute(
            delete(CineClubStanding).where(CineClubStanding.season_id == season.id)
        )
        for rank_i, uid in enumerate(ordered_ids, start=1):
            session.add(
                CineClubStanding(
                    season_id=season.id,
                    user_id=uid,
                    cumulative_rank=rank_i,
                    best_n_score=0,
                    total_season_score=0,
                    weeks_played=0,
                    duel_rank=rank_i,
                    duel_points=0,
                    duel_wins=0,
                    duel_draws=0,
                    duel_losses=0,
                    updated_at=ref_now,
                )
            )

        # Generate full single round-robin duel schedule (with ghost 'Le Projectionniste' if odd)
        await session.execute(delete(CineClubDuel).where(CineClubDuel.season_id == season.id))
        schedule = generate_duel_schedule(ordered_ids, total_weeks=int(season.total_weeks or 8))
        for w_idx, pairs in enumerate(schedule, start=1):
            w_wed = target_wed + timedelta(days=7 * (w_idx - 1))
            w_key = week_key_from_wednesday(w_wed)
            for pa, pb in pairs:
                session.add(
                    CineClubDuel(
                        season_id=season.id,
                        week_key=w_key,
                        season_week=w_idx,
                        player_a_id=pa,
                        player_b_id=pb,
                        is_ghost_match=(pb is None),
                        outcome_a="pending",
                        outcome_b="pending",
                        updated_at=ref_now,
                    )
                )

        started_count += 1

    # Integrate mid-season joiners & ensure 1v1 duels exist for `target_wk` on active seasons
    if allow_mid_join:
        active_seasons = (
            await session.execute(
                select(CineClubSeason)
                .options(selectinload(CineClubSeason.club).selectinload(CineClub.members))
                .where(CineClubSeason.status == "active")
                .with_for_update(of=CineClubSeason)
            )
        ).scalars().all()

        prev_wk, _ = prev_cinema_week_key(target_wk)
        for season in active_seasons:
            start_wed = wednesday_from_week_key(season.start_week_key)
            delta_days = (target_wed - start_wed).days
            if delta_days < 0 or delta_days % 7 != 0:
                continue
            season_week = (delta_days // 7) + 1
            member_ids = sorted([m.user_id for m in season.club.members][:max_m], key=str)
            if len(member_ids) < min_m:
                continue

            season.roster_user_ids_json = [str(uid) for uid in member_ids]

            existing_standings = (
                await session.execute(
                    select(CineClubStanding).where(CineClubStanding.season_id == season.id)
                )
            ).scalars().all()
            standing_uids = {st.user_id for st in existing_standings}
            for rank_i, uid in enumerate(member_ids, start=1):
                if uid not in standing_uids:
                    session.add(
                        CineClubStanding(
                            season_id=season.id,
                            user_id=uid,
                            cumulative_rank=rank_i,
                            best_n_score=0,
                            total_season_score=0,
                            weeks_played=0,
                            duel_rank=rank_i,
                            duel_points=0,
                            duel_wins=0,
                            duel_draws=0,
                            duel_losses=0,
                            updated_at=ref_now,
                        )
                    )

            week_duels = (
                await session.execute(
                    select(CineClubDuel).where(
                        CineClubDuel.season_id == season.id,
                        CineClubDuel.week_key == target_wk,
                    )
                )
            ).scalars().all()
            covered_uids: set[uuid.UUID] = set()
            for d in week_duels:
                covered_uids.add(d.player_a_id)
                if d.player_b_id is not None:
                    covered_uids.add(d.player_b_id)

            all_pending = all(d.score_a is None for d in week_duels)
            if (not week_duels) or (set(member_ids) != covered_uids and all_pending):
                if week_duels:
                    await session.execute(
                        delete(CineClubDuel).where(
                            CineClubDuel.season_id == season.id,
                            CineClubDuel.week_key == target_wk,
                            CineClubDuel.score_a.is_(None),
                        )
                    )
                prev_duels = (
                    await session.execute(
                        select(CineClubDuel).where(
                            CineClubDuel.season_id == season.id,
                            CineClubDuel.week_key == prev_wk,
                        )
                    )
                ).scalars().all()
                prev_opp: dict[uuid.UUID, uuid.UUID | None] = {}
                for pd in prev_duels:
                    prev_opp[pd.player_a_id] = pd.player_b_id
                    if pd.player_b_id is not None:
                        prev_opp[pd.player_b_id] = pd.player_a_id

                schedule = generate_duel_schedule(
                    member_ids, total_weeks=max(season_week, len(member_ids))
                )
                week_idx = (season_week - 1) % len(schedule)
                pairs = schedule[week_idx]
                if len(member_ids) >= 3 and len(schedule) > 1:
                    for offset in range(len(schedule)):
                        cand_pairs = schedule[(week_idx + offset) % len(schedule)]
                        if not any(prev_opp.get(pa) == pb for pa, pb in cand_pairs):
                            pairs = cand_pairs
                            break
                for pa, pb in pairs:
                    session.add(
                        CineClubDuel(
                            season_id=season.id,
                            week_key=target_wk,
                            season_week=season_week,
                            player_a_id=pa,
                            player_b_id=pb,
                            is_ghost_match=(pb is None),
                            outcome_a="pending",
                            outcome_b="pending",
                            updated_at=ref_now,
                        )
                    )

    await session.flush()
    return {"seasons_started": started_count, "seasons_deferred": deferred_count}


async def recompute_cine_clubs_for_week(
    session: AsyncSession,
    *,
    week_key: str,
    configs: dict[str, Any] | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Idempotently compute/recompute Ciné-Club week scores, duels, and BOTH standings for `week_key`.

    Called automatically on initial Tape Report publication AND post-publication recalculations.
    Auto-renewed lineups ARE included in Ciné-Club scoring (M§11.2 / M§11.3).
    """
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)

    target_wk = week_key.strip().upper()
    target_wed = wednesday_from_week_key(target_wk)
    all_cfg = configs or await get_all_game_configs(session)
    club_cfg = all_cfg.get("cine_club") or DEFAULT_GAME_CONFIGS["cine_club"]
    if not club_cfg.get("duels_enabled", False):  # M§11.3, 22/12
        return {"seasons_updated": 0, "seasons_completed": 0}
    draw_margin_pct = float(club_cfg.get("duel_draw_margin_pct", 1.0))
    pts_win = int(club_cfg.get("duel_points_win", 3))
    pts_draw = int(club_cfg.get("duel_points_draw", 1))
    pts_loss = int(club_cfg.get("duel_points_loss", 0))
    champ_sticker_code = str(club_cfg.get("champion_sticker_code") or "champion_cine_club")
    champ_sticker_label = str(club_cfg.get("champion_sticker_label") or "Champion du Ciné-Club")
    champ_title = str(club_cfg.get("champion_profile_title") or "Champion du Ciné-Club")

    seasons = (
        await session.execute(
            select(CineClubSeason)
            .options(
                selectinload(CineClubSeason.club),
            )
            .where(CineClubSeason.status.in_(["active", "completed"]))
            .execution_options(populate_existing=True)
            .with_for_update(of=CineClubSeason)
        )
    ).scalars().all()

    # Load all published scores for `target_wk` once
    score_rows = (
        await session.execute(
            select(LineupScore, Lineup)
            .join(Lineup, Lineup.id == LineupScore.lineup_id)
            .where(LineupScore.week_key == target_wk, LineupScore.is_published.is_(True))
        )
    ).all()
    pub_score_by_user: dict[uuid.UUID, tuple[LineupScore, Lineup]] = {
        sc.user_id: (sc, l) for sc, l in score_rows
    }

    updated_seasons = 0
    completed_seasons = 0

    for season in seasons:
        start_wed = wednesday_from_week_key(season.start_week_key)
        delta_days = (target_wed - start_wed).days
        if delta_days < 0 or delta_days % 7 != 0:
            continue
        season_week = (delta_days // 7) + 1
        total_weeks = int(season.total_weeks or 8)
        best_n = int(season.best_weeks_count or 6)
        if season_week < 1 or season_week > total_weeks:
            continue

        roster_uuids = [uuid.UUID(str(u)) for u in (season.roster_user_ids_json or [])]
        if not roster_uuids:
            continue

        # Load fresh child collections directly from DB (never trust stale ORM identity caches)
        season_week_scores = list(
            (
                await session.execute(
                    select(CineClubWeekScore).where(CineClubWeekScore.season_id == season.id)
                )
            ).scalars().all()
        )
        season_duels = list(
            (
                await session.execute(
                    select(CineClubDuel).where(CineClubDuel.season_id == season.id)
                )
            ).scalars().all()
        )
        season_standings = list(
            (
                await session.execute(
                    select(CineClubStanding).where(CineClubStanding.season_id == season.id)
                )
            ).scalars().all()
        )

        # 1. Upsert CineClubWeekScore for each member in `target_wk`
        existing_ws = {
            (ws.week_key, ws.user_id): ws for ws in season_week_scores
        }
        week_score_values: dict[uuid.UUID, int] = {}
        for uid in roster_uuids:
            pair = pub_score_by_user.get(uid)
            sc_val = int(pair[0].final_score) if pair else 0
            lineup_id = pair[1].id if pair else None
            is_auto = bool(pair[1].is_auto_renewed) if pair else False
            week_score_values[uid] = sc_val

            ws = existing_ws.get((target_wk, uid))
            if ws is None:
                ws = CineClubWeekScore(
                    season_id=season.id,
                    week_key=target_wk,
                    season_week=season_week,
                    user_id=uid,
                    lineup_id=lineup_id,
                    score=sc_val,
                    is_auto_renewed=is_auto,
                    counted_in_best_n=False,
                )
                session.add(ws)
                season_week_scores.append(ws)
            else:
                ws.lineup_id = lineup_id
                ws.score = sc_val
                ws.is_auto_renewed = is_auto

        # 2. Compute club median for ghost 'Le Projectionniste' & update duels for `target_wk`
        median_score = int(round(statistics.median(week_score_values.values()))) if week_score_values else 0
        for duel in season_duels:
            if duel.week_key != target_wk:
                continue
            sa = week_score_values.get(duel.player_a_id, 0)
            sb = median_score if duel.is_ghost_match or duel.player_b_id is None else week_score_values.get(duel.player_b_id, 0)
            out_a, out_b, pa_pts, pb_pts = evaluate_duel_outcome(
                sa,
                sb,
                draw_margin_pct=draw_margin_pct,
                pts_win=pts_win,
                pts_draw=pts_draw,
                pts_loss=pts_loss,
            )
            duel.score_a = sa
            duel.score_b = sb
            duel.outcome_a = out_a
            duel.outcome_b = out_b
            duel.points_a = pa_pts
            duel.points_b = pb_pts
            duel.updated_at = ref_now

        await session.flush()

        # 3. Recompute BOTH standings from scratch across all scored weeks of this season
        scores_by_uid: dict[uuid.UUID, list[CineClubWeekScore]] = {uid: [] for uid in roster_uuids}
        for ws in season_week_scores:
            if ws.user_id in scores_by_uid:
                scores_by_uid[ws.user_id].append(ws)

        duel_stats: dict[uuid.UUID, dict[str, int]] = {
            uid: {"points": 0, "wins": 0, "draws": 0, "losses": 0} for uid in roster_uuids
        }
        for duel in season_duels:
            if duel.score_a is None:
                continue
            if duel.player_a_id in duel_stats:
                ds = duel_stats[duel.player_a_id]
                ds["points"] += int(duel.points_a)
                if duel.outcome_a == "win":
                    ds["wins"] += 1
                elif duel.outcome_a == "draw":
                    ds["draws"] += 1
                elif duel.outcome_a == "loss":
                    ds["losses"] += 1
            if not duel.is_ghost_match and duel.player_b_id and duel.player_b_id in duel_stats:
                ds_b = duel_stats[duel.player_b_id]
                ds_b["points"] += int(duel.points_b)
                if duel.outcome_b == "win":
                    ds_b["wins"] += 1
                elif duel.outcome_b == "draw":
                    ds_b["draws"] += 1
                elif duel.outcome_b == "loss":
                    ds_b["losses"] += 1

        standing_by_uid = {st.user_id: st for st in season_standings}
        computed_rows: list[CineClubStanding] = []

        for uid in roster_uuids:
            ws_list = scores_by_uid.get(uid, [])
            ws_sorted = sorted(ws_list, key=lambda x: (-int(x.score), x.season_week))
            best_total = 0
            all_total = 0
            for idx, ws in enumerate(ws_sorted):
                all_total += int(ws.score)
                if idx < best_n:
                    ws.counted_in_best_n = True
                    best_total += int(ws.score)
                else:
                    ws.counted_in_best_n = False

            ds = duel_stats[uid]
            st_row = standing_by_uid.get(uid)
            if st_row is None:
                st_row = CineClubStanding(season_id=season.id, user_id=uid)
                session.add(st_row)
                season_standings.append(st_row)

            st_row.best_n_score = best_total
            st_row.total_season_score = all_total
            st_row.weeks_played = len(ws_list)
            st_row.duel_points = ds["points"]
            st_row.duel_wins = ds["wins"]
            st_row.duel_draws = ds["draws"]
            st_row.duel_losses = ds["losses"]
            st_row.updated_at = ref_now
            computed_rows.append(st_row)

        # Assign cumulative ranks (best 6/8, tiebreak total_season_score)
        for rank_i, st_row in enumerate(
            sorted(
                computed_rows,
                key=lambda r: (-r.best_n_score, -r.total_season_score, str(r.user_id)),
            ),
            start=1,
        ):
            st_row.cumulative_rank = rank_i

        # Assign duel ranks (duel_points, tiebreak total_season_score)
        for rank_i, st_row in enumerate(
            sorted(
                computed_rows,
                key=lambda r: (-r.duel_points, -r.total_season_score, str(r.user_id)),
            ),
            start=1,
        ):
            st_row.duel_rank = rank_i

        # 4. Complete season at week `total_weeks` (week 8) & award cosmetic Champion sticker/title
        if season_week == total_weeks and computed_rows:
            season.status = "completed"
            if season.completed_at is None:
                season.completed_at = ref_now
            cum_winner = min(computed_rows, key=lambda r: r.cumulative_rank)
            duel_winner = min(computed_rows, key=lambda r: r.duel_rank)
            season.champion_user_id = cum_winner.user_id
            season.duel_champion_user_id = duel_winner.user_id

            if not season.champion_sticker_awarded:
                champ_user = await session.get(User, cum_winner.user_id)
                if champ_user is not None:
                    champ_user.profile_title = champ_title
                    # Apply decorative sticker 'Champion du Ciné-Club' on champion's most recent unrecycled card
                    champ_card = (
                        await session.execute(
                            select(UserCard)
                            .where(
                                UserCard.user_id == champ_user.id,
                                UserCard.is_recycled.is_(False),
                            )
                            .order_by(UserCard.pulled_at.desc())
                            .limit(1)
                        )
                    ).scalar_one_or_none()
                    if champ_card is not None:
                        _upsert_decorative_sticker(
                            champ_card,
                            {
                                "code": champ_sticker_code,
                                "label": champ_sticker_label,
                                "club_name": season.club.name if season.club else "Ciné-Club",
                                "season_name": season.name,
                                "week_key": target_wk,
                            },
                        )
                season.champion_sticker_awarded = True
            completed_seasons += 1

        updated_seasons += 1

    await session.flush()
    return {"seasons_updated": updated_seasons, "seasons_completed": completed_seasons}


# ---------------------------------------------------------------------------
# Player Read Queries & Fog-Lift Privacy
# ---------------------------------------------------------------------------
async def get_box_office_hebdo_summary(
    session: AsyncSession,
    *,
    user: User | None = None,
    week_key: str | None = None,
) -> dict[str, Any]:
    configs = await get_all_game_configs(session)
    bo_cfg = configs.get("box_office_hebdo") or DEFAULT_GAME_CONFIGS["box_office_hebdo"]
    tier_pcts = list(bo_cfg.get("percentile_tiers") or [1, 5, 15, 50])
    exclude_auto = bool(bo_cfg.get("exclude_auto_renewed", True))

    target_wk = week_key.strip().upper() if week_key else None
    if target_wk is None:
        latest_run = (
            await session.execute(
                select(WeeklyTapeReportRun)
                .where(WeeklyTapeReportRun.status == "published")
                .order_by(WeeklyTapeReportRun.week_start_date.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        target_wk = latest_run.week_key if latest_run else None

    if target_wk is None:
        return {
            "week_key": None,
            "my_percentile": None,
            "my_tier_label": None,
            "my_rank": None,
            "active_players_count": 0,
            "my_score": None,
            "is_auto_renewed": False,
            "tiers": compute_percentile_tiers([], tier_pcts),
            "top_players": [],
        }

    snap = await session.get(WeeklyBoxOfficeSnapshot, target_wk)
    my_row = None
    if user is not None:
        my_row = (
            await session.execute(
                select(LineupScore, Lineup)
                .join(Lineup, Lineup.id == LineupScore.lineup_id)
                .where(
                    LineupScore.week_key == target_wk,
                    LineupScore.user_id == user.id,
                    LineupScore.is_published.is_(True),
                )
            )
        ).one_or_none()

    my_score = int(my_row[0].final_score) if my_row else None
    my_rank = my_row[0].rank_position if my_row else None
    my_pct = my_row[0].percentile_rank if my_row else None
    is_auto = bool(my_row[1].is_auto_renewed) if my_row else False

    my_tier_label: str | None = None
    if my_pct is not None:
        for p in sorted(int(x) for x in tier_pcts):
            if my_pct <= p:
                my_tier_label = f"Top {p} %"
                break

    top_stmt = (
        select(LineupScore, User)
        .join(Lineup, Lineup.id == LineupScore.lineup_id)
        .join(User, User.id == LineupScore.user_id)
        .where(
            LineupScore.week_key == target_wk,
            LineupScore.is_published.is_(True),
        )
    )
    if exclude_auto:
        top_stmt = top_stmt.where(Lineup.is_auto_renewed.is_(False))
    top_rows = (
        await session.execute(
            top_stmt.order_by(
                LineupScore.rank_position.asc().nullslast(),
                LineupScore.final_score.desc(),
            ).limit(10)
        )
    ).all()

    top_players = [
        {
            "rank": int(sc.rank_position) if sc.rank_position is not None else idx,
            "user_id": str(sc.user_id),
            "handle": u.username if u.username else f"joueur_{str(sc.user_id)[:6]}",
            "avatar": u.avatar_json,
            "score": int(sc.final_score),
            "total_chips": int(sc.total_chips),
            "total_multi": round(float(sc.total_multi), 2),
            "is_me": bool(user is not None and sc.user_id == user.id),
        }
        for idx, (sc, u) in enumerate(top_rows, start=1)
    ]

    return {
        "week_key": target_wk,
        "my_percentile": my_pct,
        "my_tier_label": my_tier_label,
        "my_rank": my_rank,
        "active_players_count": int(snap.active_players_count) if snap else 0,
        "my_score": my_score,
        "is_auto_renewed": is_auto,
        "tiers": list(snap.tiers_json) if snap else compute_percentile_tiers([], tier_pcts),
        "top_players": top_players,
    }


async def get_weekly_hall_of_fame(
    session: AsyncSession,
    *,
    week_key: str | None = None,
) -> dict[str, Any]:
    target_wk = week_key.strip().upper() if week_key else None
    if target_wk is None:
        latest_run = (
            await session.execute(
                select(WeeklyTapeReportRun)
                .where(WeeklyTapeReportRun.status == "published")
                .order_by(WeeklyTapeReportRun.week_start_date.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        target_wk = latest_run.week_key if latest_run else None

    if target_wk is None:
        return {"week_key": None, "entries": []}

    rows = (
        await session.execute(
            select(WeeklyHallOfFameEntry).where(WeeklyHallOfFameEntry.week_key == target_wk)
        )
    ).scalars().all()
    order = {"box_office_king": 0, "meilleur_coup_inde": 1, "plus_gros_braquage": 2}
    rows_sorted = sorted(rows, key=lambda r: order.get(r.category, 99))

    uids = list({r.user_id for r in rows_sorted if r.user_id})
    avatars_by_uid: dict[uuid.UUID, Any] = {}
    if uids:
        u_rows = (await session.execute(select(User).where(User.id.in_(uids)))).scalars().all()
        avatars_by_uid = {u.id: u.avatar_json for u in u_rows}

    entries_out = []
    for r in rows_sorted:
        serialized = serialize_hof_entry(r)
        serialized["avatar"] = avatars_by_uid.get(r.user_id)
        entries_out.append(serialized)
    return {
        "week_key": target_wk,
        "entries": entries_out,
    }


async def get_box_office_player_lineup(
    session: AsyncSession,
    *,
    target_user_id: uuid.UUID,
    week_key: str | None = None,
) -> dict[str, Any]:
    """Return a player's published 5-room programmation for a completed Tape Report week."""
    target_wk = week_key.strip().upper() if week_key else None
    if target_wk is None:
        latest_run = (
            await session.execute(
                select(WeeklyTapeReportRun)
                .where(WeeklyTapeReportRun.status == "published")
                .order_by(WeeklyTapeReportRun.week_start_date.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        target_wk = latest_run.week_key if latest_run else None

    if target_wk is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aucun Tape Report publié pour le moment.",
        )

    row = (
        await session.execute(
            select(LineupScore, Lineup, User)
            .join(Lineup, Lineup.id == LineupScore.lineup_id)
            .join(User, User.id == LineupScore.user_id)
            .where(
                LineupScore.week_key == target_wk,
                LineupScore.user_id == target_user_id,
                LineupScore.is_published.is_(True),
            )
        )
    ).one_or_none()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Programmation publiée introuvable pour ce joueur.",
        )

    score_obj, lineup_obj, user_obj = row
    slots = sorted(list(lineup_obj.slots or []), key=lambda sl: sl.room_number)

    film_ids = [sl.film_id for sl in slots if sl.film_id]
    films_by_id: dict[uuid.UUID, Film] = {}
    if film_ids:
        f_rows = (await session.execute(select(Film).where(Film.id.in_(film_ids)))).scalars().all()
        films_by_id = {f.id: f for f in f_rows}

    breakdown = score_obj.breakdown_json if isinstance(score_obj.breakdown_json, dict) else {}
    slot_scores_by_room: dict[int, dict[str, Any]] = {}
    for s_item in breakdown.get("slots") or []:
        if isinstance(s_item, dict) and s_item.get("room_number") is not None:
            slot_scores_by_room[int(s_item["room_number"])] = s_item

    rooms: list[dict[str, Any]] = []
    for sl in slots:
        snap = sl.snapshot_json if isinstance(sl.snapshot_json, dict) else {}
        film_obj = films_by_id.get(sl.film_id) if sl.film_id else None
        sb = slot_scores_by_room.get(int(sl.room_number), {})
        rooms.append(
            {
                "room_number": int(sl.room_number),
                "title": str(
                    snap.get("title")
                    or (film_obj.title if film_obj else None)
                    or sb.get("title")
                    or "Film"
                ),
                "poster_path": (film_obj.poster_path if film_obj else None) or snap.get("poster_path"),
                "rarity": str(
                    snap.get("current_rarity")
                    or (film_obj.current_rarity if film_obj else None)
                    or "common"
                ),
                "case_finish_code": str(snap.get("case_finish_code") or "none"),
                "case_display_name": str(snap.get("case_display_name") or "Standard"),
                "case_tier": int(snap.get("case_tier") or 0),
                "stickers": _slot_stickers(snap),
                "chips": int(sb.get("slot_total_chips") or 0) if sb else None,
                "box_office_rank": sb.get("rank") if sb else None,
            }
        )

    combos = [
        {
            "code": str(c.get("code") or ""),
            "display_name": str(c.get("display_name") or ""),
            "multi_add": float(c.get("multi_add") or 0.0),
        }
        for c in (score_obj.combos_json or [])
        if isinstance(c, dict) and c.get("display_name")
    ]

    return {
        "week_key": target_wk,
        "user_id": str(user_obj.id),
        "handle": user_obj.username if user_obj.username else f"joueur_{str(user_obj.id)[:6]}",
        "avatar": user_obj.avatar_json,
        "rank": score_obj.rank_position,
        "final_score": int(score_obj.final_score),
        "total_chips": int(score_obj.total_chips),
        "total_multi": round(float(score_obj.total_multi), 2),
        "is_auto_renewed": bool(lineup_obj.is_auto_renewed),
        "combos": combos,
        "rooms": rooms,
    }


async def get_cine_club_member_lineup(
    session: AsyncSession,
    *,
    club_id: uuid.UUID,
    member_user_id: uuid.UUID,
    acting_user: User,
    week_key: str | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Return a Ciné-Club member's locked programmation for `week_key` ONLY after Sunday 20h01 Europe/Paris.

    - Before Sunday 20h01 Europe/Paris -> HTTP 403 Forbidden (privacy fog).
    - After Sunday 20h01 -> returns 5 rooms + `% d'alignement`, with ZERO scores or in-progress numbers.
    """
    members = (
        await session.execute(
            select(CineClubMember.user_id).where(CineClubMember.club_id == club_id)
        )
    ).scalars().all()
    member_set = set(members)
    if acting_user.id not in member_set or member_user_id not in member_set:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès réservé aux membres de ce Ciné-Club.",
        )

    configs = await get_all_game_configs(session)
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    sched = compute_cinema_week_schedule(now=now, schedule_cfg=sched_cfg)
    target_wk = (week_key or sched["in_theaters_week_key"]).strip().upper()
    run = await session.get(WeeklyTapeReportRun, target_wk)

    # Privacy check: never expose another member's programmation before fog lift (default Sunday 20h01)
    fog_lifted, fog_at = is_fog_lifted_for_week(
        target_wk, run=run, schedule_cfg=sched_cfg, now=now
    )
    if member_user_id != acting_user.id and not fog_lifted:
        lp = resolve_lock_schedule_params(sched_cfg)
        day_fr = {
            "sunday": "dimanche",
            "monday": "lundi",
            "tuesday": "mardi",
            "wednesday": "mercredi",
            "thursday": "jeudi",
            "friday": "vendredi",
            "saturday": "samedi",
        }.get(lp["lock_day_of_week"], "dimanche")
        lift_min = lp["lock_minute"] + lp["fog_lift_minute"]
        lift_hour = lp["lock_hour"] + (lift_min // 60)
        lift_min = lift_min % 60
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"La programmation de ce membre est masquée jusqu’à {day_fr} {lift_hour:02d}h{lift_min:02d} (Europe/Paris).",
        )

    member_user = await session.get(User, member_user_id)
    lineup = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots))
            .where(
                Lineup.user_id == member_user_id,
                Lineup.week_key == target_wk,
                Lineup.status.in_(["locked", "scored"]),
            )
        )
    ).scalar_one_or_none()

    alignment_stats = (run.alignment_stats_json or {}) if (run and fog_lifted) else {}
    rooms: list[dict[str, Any]] = []
    if lineup is not None:
        for slot in sorted(lineup.slots, key=lambda sl: sl.room_number):
            snap = slot.snapshot_json or {}
            fid_str = str(slot.film_id) if slot.film_id else None
            align_info = alignment_stats.get(fid_str) if fid_str else None
            rooms.append(
                {
                    "room_number": slot.room_number,
                    "title": snap.get("title") or "Film",
                    "poster_path": snap.get("poster_path"),
                    "rarity": snap.get("current_rarity") or "common",
                    "case_display_name": snap.get("case_display_name") or "Standard",
                    "case_finish_code": str(snap.get("case_finish_code") or "none"),
                    "case_tier": int(snap.get("case_tier") or 0),
                    "stickers": _slot_stickers(snap),
                    "genres": list(snap.get("genres") or []),
                    "stickers_count": len(snap.get("bonus_stickers") or []),
                    "alignment_pct": align_info.get("pct") if isinstance(align_info, dict) else None,
                }
            )

    # STRICT AIRTIGHTNESS: zero scores, zero chips, zero box-office stats returned here!
    return {
        "club_id": str(club_id),
        "week_key": target_wk,
        "member_user_id": str(member_user_id),
        "handle": member_user.username if (member_user and member_user.username) else f"joueur_{str(member_user_id)[:6]}",
        "avatar": member_user.avatar_json if member_user else None,
        "fog_lifted": True,
        "fog_lifted_at": fog_at.isoformat(),
        "is_auto_renewed": bool(lineup.is_auto_renewed) if lineup else False,
        "rooms": rooms,
    }


async def get_cine_club_state_for_user(
    session: AsyncSession,
    *,
    user: User,
    club_id: uuid.UUID | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Unified payload for GET /api/cine-club/current powering the CINÉMA tab."""
    configs = await get_all_game_configs(session)
    club_cfg = configs.get("cine_club") or DEFAULT_GAME_CONFIGS["cine_club"]
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    sched = compute_cinema_week_schedule(now=now, schedule_cfg=sched_cfg)
    active_wk = sched["in_theaters_week_key"]
    run = await session.get(WeeklyTapeReportRun, active_wk)
    fog_lifted, fog_at = is_fog_lifted_for_week(
        active_wk, run=run, schedule_cfg=sched_cfg, now=now
    )

    box_office = await get_box_office_hebdo_summary(session, user=user)
    hof = await get_weekly_hall_of_fame(session)

    # Fetch user's Ciné-Clubs
    my_memberships = (
        await session.execute(
            select(CineClubMember)
            .where(CineClubMember.user_id == user.id)
            .order_by(CineClubMember.joined_at.asc())
        )
    ).scalars().all()
    my_club_ids = [m.club_id for m in my_memberships]

    clubs_summary: list[dict[str, Any]] = []
    selected_club: CineClub | None = None

    if my_club_ids:
        clubs_rows = (
            await session.execute(
                select(CineClub)
                .options(
                    selectinload(CineClub.members),
                    selectinload(CineClub.seasons).selectinload(CineClubSeason.standings),
                    selectinload(CineClub.seasons).selectinload(CineClubSeason.duels),
                    selectinload(CineClub.seasons).selectinload(CineClubSeason.week_scores),
                )
                .where(CineClub.id.in_(my_club_ids), CineClub.is_active.is_(True))
            )
        ).scalars().all()
        by_id = {c.id: c for c in clubs_rows}
        for cid in my_club_ids:
            c = by_id.get(cid)
            if c is None:
                continue
            clubs_summary.append(
                {
                    "club_id": str(c.id),
                    "club_name": c.name,
                    "invite_code": c.invite_code,
                    "members_count": len(c.members),
                }
            )
        if club_id and club_id in by_id:
            selected_club = by_id[club_id]
        elif clubs_rows:
            selected_club = by_id.get(my_club_ids[0]) or clubs_rows[0]

    display_mode = str(club_cfg.get("display_mode") or "duels")
    allow_mid_join = bool(club_cfg.get("allow_mid_season_join", True))
    min_members = int(club_cfg.get("min_members", 2))
    max_members = int(club_cfg.get("max_members", 20))
    ghost_name = str(club_cfg.get("ghost_name") or "Le Projectionniste")

    if selected_club is None:
        return {
            "has_club": False,
            "display_mode": display_mode,
            "allow_mid_season_join": allow_mid_join,
            "min_members": min_members,
            "max_members": max_members,
            "clubs": [],
            "club_id": None,
            "club_name": None,
            "invite_code": None,
            "season_name": None,
            "season_status": None,
            "season_week": 0,
            "season_total_weeks": int(club_cfg.get("season_weeks", 8)),
            "best_weeks_count": int(club_cfg.get("best_weeks_count", 6)),
            "members_count": 0,
            "registrations_open": False,
            "fog_lifted": fog_lifted,
            "fog_lifted_at": fog_at.isoformat(),
            "current_week_key": active_wk,
            "duel": None,
            "standings": [],
            "duel_standings": [],
            "hall_notes": [],
            "box_office": box_office,
            "hall_of_fame_weekly": hof["entries"],
        }

    season = selected_club.seasons[0] if selected_club.seasons else None
    member_ids = [m.user_id for m in selected_club.members]
    member_set = set(member_ids)
    u_rows = (
        await session.execute(select(User).where(User.id.in_(member_ids)))
    ).scalars().all()
    users_map = {u.id: u for u in u_rows}

    def _handle(uid: uuid.UUID) -> str:
        u = users_map.get(uid)
        return (u.username if u and u.username else f"joueur_{str(uid)[:6]}")

    def _avatar(uid: uuid.UUID | None) -> dict[str, Any] | None:
        if uid is None:
            return None
        u = users_map.get(uid)
        return u.avatar_json if u else None

    season_total = int(season.total_weeks) if season else int(club_cfg.get("season_weeks", 8))
    best_n = int(season.best_weeks_count) if season else int(club_cfg.get("best_weeks_count", 6))
    season_week = 1
    if season:
        start_wed = wednesday_from_week_key(season.start_week_key)
        active_wed = wednesday_from_week_key(active_wk)
        diff_w = ((active_wed - start_wed).days // 7) + 1
        season_week = max(1, min(season_total, diff_w))

    # Build cumulative (primary league 6/8) and duel standings
    standings_out: list[dict[str, Any]] = []
    duel_standings_out: list[dict[str, Any]] = []
    latest_wk_score_by_uid: dict[uuid.UUID, int | None] = {}

    if season and season.week_scores:
        latest_sw = max(ws.season_week for ws in season.week_scores)
        for ws in season.week_scores:
            if ws.season_week == latest_sw:
                latest_wk_score_by_uid[ws.user_id] = int(ws.score)

    if season and season.standings:
        for st in sorted(season.standings, key=lambda r: (r.cumulative_rank, str(r.user_id))):
            if st.user_id not in member_set:  # left the club
                continue
            standings_out.append(
                {
                    "rank": st.cumulative_rank,
                    "player_id": str(st.user_id),
                    "handle": _handle(st.user_id),
                    "avatar": _avatar(st.user_id),
                    "is_me": st.user_id == user.id,
                    "best_n_score": int(st.best_n_score),
                    "cumulative_score": int(st.total_season_score),
                    "weeks_played": int(st.weeks_played),
                    "last_week_score": latest_wk_score_by_uid.get(st.user_id),
                    "points": int(st.duel_points),
                    "wins": int(st.duel_wins),
                    "draws": int(st.duel_draws),
                    "losses": int(st.duel_losses),
                    "is_champion": bool(season.champion_user_id == st.user_id),
                }
            )
        for st in sorted(season.standings, key=lambda r: (r.duel_rank, str(r.user_id))):
            duel_standings_out.append(
                {
                    "rank": st.duel_rank,
                    "player_id": str(st.user_id),
                    "handle": _handle(st.user_id),
                    "avatar": _avatar(st.user_id),
                    "is_me": st.user_id == user.id,
                    "points": int(st.duel_points),
                    "cumulative_score": int(st.total_season_score),
                    "best_n_score": int(st.best_n_score),
                    "wins": int(st.duel_wins),
                    "draws": int(st.duel_draws),
                    "losses": int(st.duel_losses),
                }
            )
    else:
        # Recruiting season before week 1 lock: list members with 0 scores
        for idx, m in enumerate(selected_club.members, start=1):
            standings_out.append(
                {
                    "rank": idx,
                    "player_id": str(m.user_id),
                    "handle": _handle(m.user_id),
                    "avatar": _avatar(m.user_id),
                    "is_me": m.user_id == user.id,
                    "best_n_score": 0,
                    "cumulative_score": 0,
                    "weeks_played": 0,
                    "last_week_score": None,
                    "points": 0,
                    "wins": 0,
                    "draws": 0,
                    "losses": 0,
                    "is_champion": False,
                }
            )

    # Current duel (computed in dualisable backend even when UI displays cumulative league!)
    duel_out: dict[str, Any] | None = None
    if season and season.duels:
        my_duels = [
            d for d in season.duels
            if d.player_a_id == user.id or d.player_b_id == user.id
        ]
        # Prefer duel matching active_wk, else latest duel
        current_duel = next((d for d in my_duels if d.week_key == active_wk), None)
        if current_duel is None and my_duels:
            current_duel = sorted(my_duels, key=lambda d: d.season_week)[-1]
        if current_duel is not None:
            is_a = current_duel.player_a_id == user.id
            opp_uid = current_duel.player_b_id if is_a else current_duel.player_a_id
            is_ghost = bool(current_duel.is_ghost_match or opp_uid is None)
            d_run = await session.get(WeeklyTapeReportRun, current_duel.week_key)
            d_fog_lifted, _ = is_fog_lifted_for_week(
                current_duel.week_key, run=d_run, schedule_cfg=sched_cfg, now=now
            )
            opp_rooms: list[dict[str, Any]] | None = None
            if not is_ghost and opp_uid is not None and d_fog_lifted:
                opp_lineup = (
                    await session.execute(
                        select(Lineup)
                        .options(selectinload(Lineup.slots))
                        .where(
                            Lineup.user_id == opp_uid,
                            Lineup.week_key == current_duel.week_key,
                            Lineup.status.in_(["locked", "scored"]),
                        )
                    )
                ).scalar_one_or_none()
                opp_rooms = []
                if opp_lineup:
                    for sl in sorted(opp_lineup.slots, key=lambda x: x.room_number):
                        snap = sl.snapshot_json or {}
                        opp_rooms.append(
                            {
                                "room_number": sl.room_number,
                                "title": snap.get("title") or "Film",
                                "poster_path": snap.get("poster_path"),
                                "rarity": snap.get("current_rarity") or "common",
                                "case_display_name": snap.get("case_display_name") or "Standard",
                            }
                        )
            duel_out = {
                "week_key": current_duel.week_key,
                "season_week": current_duel.season_week,
                "season_total_weeks": season_total,
                "is_ghost": is_ghost,
                "opponent_handle": ghost_name if is_ghost else _handle(opp_uid),  # type: ignore[arg-type]
                "opponent_player_id": GHOST_PLAYER_ID if is_ghost else str(opp_uid),
                "opponent_avatar": None if is_ghost else _avatar(opp_uid),
                "my_score": current_duel.score_a if is_a else current_duel.score_b,
                "opponent_score": current_duel.score_b if is_a else current_duel.score_a,
                "outcome": current_duel.outcome_a if is_a else current_duel.outcome_b,
                "points_awarded": current_duel.points_a if is_a else current_duel.points_b,
                "fog_lifted": d_fog_lifted,
                "opponent_rooms": opp_rooms,
            }

    notes_rows = (
        await session.execute(
            select(CineClubHallNote)
            .where(CineClubHallNote.club_id == selected_club.id)
            .order_by(CineClubHallNote.created_at.desc())
            .limit(15)
        )
    ).scalars().all()
    hall_notes_out = [
        {
            "id": str(n.id),
            "club_id": str(n.club_id),
            "author_user_id": str(n.author_user_id),
            "author_handle": _handle(n.author_user_id),
            "author_avatar": _avatar(n.author_user_id),
            "target_user_id": str(n.target_user_id),
            "target_handle": _handle(n.target_user_id),
            "week_key": n.week_key,
            "emoji": n.emoji,
            "message": n.message,
            "created_at": n.created_at.isoformat(),
        }
        for n in notes_rows
    ]

    return {
        "has_club": True,
        "display_mode": display_mode,
        "allow_mid_season_join": allow_mid_join,
        "min_members": min_members,
        "max_members": max_members,
        "clubs": clubs_summary,
        "club_id": str(selected_club.id),
        "club_name": selected_club.name,
        "invite_code": selected_club.invite_code,
        "season_name": season.name if season else "Saison 1",
        "season_status": season.status if season else "recruiting",
        "season_start_week_key": season.start_week_key if season else active_wk,
        "season_week": season_week,
        "season_total_weeks": season_total,
        "best_weeks_count": best_n,
        "members_count": len(selected_club.members),
        "registrations_open": bool(
            len(selected_club.members) < max_members
            and (
                allow_mid_join
                or (
                    season is not None
                    and season.status == "recruiting"
                    and season.registrations_closed_at is None
                )
            )
        ),
        "fog_lifted": fog_lifted,
        "fog_lifted_at": fog_at.isoformat(),
        "current_week_key": active_wk,
        "duel": duel_out,
        "standings": standings_out,
        "duel_standings": duel_standings_out,
        "hall_notes": hall_notes_out,
        "box_office": box_office,
        "hall_of_fame_weekly": hof["entries"],
    }


ALLOWED_HALL_EMOJIS: frozenset[str] = frozenset(
    {"🎬", "🍿", "🔥", "👀", "🏆", "😈", "👏", "💀"}
)


async def list_hall_notes(
    session: AsyncSession,
    *,
    club_id: uuid.UUID,
    acting_user: User,
    target_user_id: uuid.UUID | None = None,
    limit: int = 30,
) -> list[dict[str, Any]]:
    members = (
        await session.execute(
            select(CineClubMember.user_id).where(CineClubMember.club_id == club_id)
        )
    ).scalars().all()
    if acting_user.id not in set(members):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès réservé aux membres de ce Ciné-Club.",
        )

    stmt = select(CineClubHallNote).where(CineClubHallNote.club_id == club_id)
    if target_user_id is not None:
        stmt = stmt.where(CineClubHallNote.target_user_id == target_user_id)
    stmt = stmt.order_by(CineClubHallNote.created_at.desc()).limit(max(1, min(limit, 50)))
    rows = (await session.execute(stmt)).scalars().all()

    uids = {n.author_user_id for n in rows} | {n.target_user_id for n in rows}
    users_map: dict[uuid.UUID, User] = {}
    if uids:
        u_rows = (await session.execute(select(User).where(User.id.in_(uids)))).scalars().all()
        users_map = {u.id: u for u in u_rows}

    def _h(uid: uuid.UUID) -> str:
        u = users_map.get(uid)
        return u.username if u and u.username else f"joueur_{str(uid)[:6]}"

    return [
        {
            "id": str(n.id),
            "club_id": str(n.club_id),
            "author_user_id": str(n.author_user_id),
            "author_handle": _h(n.author_user_id),
            "author_avatar": users_map[n.author_user_id].avatar_json if n.author_user_id in users_map else None,
            "target_user_id": str(n.target_user_id),
            "target_handle": _h(n.target_user_id),
            "week_key": n.week_key,
            "emoji": n.emoji,
            "message": n.message,
            "created_at": n.created_at.isoformat(),
        }
        for n in rows
    ]


async def create_hall_note(
    session: AsyncSession,
    *,
    club_id: uuid.UUID,
    author: User,
    target_user_id: uuid.UUID,
    emoji: str,
    message: str,
    now: datetime | None = None,
) -> dict[str, Any]:
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)

    members = (
        await session.execute(
            select(CineClubMember.user_id).where(CineClubMember.club_id == club_id)
        )
    ).scalars().all()
    member_set = set(members)
    if author.id not in member_set or target_user_id not in member_set:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="L'auteur et le destinataire doivent être membres du même Ciné-Club.",
        )

    clean_msg = " ".join((message or "").strip().split())
    if not clean_msg or len(clean_msg) > 140:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Le mot doit contenir entre 1 et 140 caractères.",
        )
    clean_emoji = (emoji or "🎬").strip()
    if clean_emoji not in ALLOWED_HALL_EMOJIS:
        clean_emoji = "🎬"

    configs = await get_all_game_configs(session)
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    sched = compute_cinema_week_schedule(now=ref_now, schedule_cfg=sched_cfg)
    week_key = sched["current_week_key"]

    note = CineClubHallNote(
        club_id=club_id,
        author_user_id=author.id,
        target_user_id=target_user_id,
        week_key=week_key,
        emoji=clean_emoji,
        message=clean_msg,
        created_at=ref_now,
    )
    session.add(note)

    author_handle = author.username or f"joueur_{str(author.id)[:6]}"
    target_user = await session.get(User, target_user_id)
    target_handle = (
        target_user.username if target_user and target_user.username else f"joueur_{str(target_user_id)[:6]}"
    )

    if target_user_id != author.id:
        session.add(
            Notification(
                user_id=target_user_id,
                kind="cine_club_note",
                title=f"{clean_emoji} Mot dans ton Hall (@{author_handle})",
                body=clean_msg,
                link_path="/cinema",
                created_at=ref_now,
            )
        )

    await session.commit()
    await session.refresh(note)

    return {
        "id": str(note.id),
        "club_id": str(note.club_id),
        "author_user_id": str(note.author_user_id),
        "author_handle": author_handle,
        "author_avatar": author.avatar_json,
        "target_user_id": str(note.target_user_id),
        "target_handle": target_handle,
        "week_key": note.week_key,
        "emoji": note.emoji,
        "message": note.message,
        "created_at": note.created_at.isoformat(),
    }
