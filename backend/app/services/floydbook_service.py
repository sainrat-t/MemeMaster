"""
FloydBook, the player's profile (M§22.8): wall, facts, Album, trophies, visits and « coup de bec ».

Airtightness, same as the Ciné-Club: a programmation shows only once its week is unveiled (fog lift),
and every number comes from published scores.
"""

from __future__ import annotations

import uuid
from collections import Counter
from datetime import datetime, timezone
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.constants import DEFAULT_GAME_CONFIGS, GENRE_RAYON_META, TradeStatus
from app.core.game_config import get_all_game_configs
from app.models.cine_club import WeeklyHallOfFameEntry
from app.models.film import Film
from app.models.fishing import FishingCast
from app.models.floydbook import FloydbookContact, FloydbookTrophy
from app.models.game import Trade, UserCard
from app.models.lineup import Lineup, LineupScore, LineupSlot, WeeklyTapeReportRun
from app.models.postal import PostalShift
from app.models.social import Notification
from app.models.user import User
from app.services.card_presenter import EXTENDED_RARITY_RANK
from app.services.cine_club_service import _slot_stickers as slot_stickers, is_fog_lifted_for_week
from app.services.lineup_service import compute_cinema_week_schedule
from app.services.scoring_engine import normalize_country, normalize_genre, normalize_person
from app.services.showcase_service import get_album_cards, serialize_cards
from app.services.trade_locks import waiting_at_counter
from app.services.wishlist_service import WISHES_MAX, get_wishes

PARIS = ZoneInfo("Europe/Paris")
TIERS = ("bronze", "argent", "or")

# M§22.8. Every count goes up; `coupe` is a weekly rank in percent, the lower the better.
TROPHIES: dict[str, tuple[int, int, int]] = {
    "habitue": (1, 10, 30),
    "enchaineur": (3, 6, 10),
    "coupe": (50, 15, 5),
    "denicheur": (1, 3, 10),
    "collectionneur": (25, 100, 200),
    "troqueur": (1, 10, 30),
    "pecheur": (3, 10, 16),
    "postier": (15, 100, 300),
}

# A closed list: no free text, nothing to moderate. The wording lives in the app (i18n/floydbook.ts).
MOODS = frozenset(
    {
        "popcorn", "generique", "premier_rang", "bande_annonce", "entracte",
        "vo", "rembobine", "derniere_seance", "plan_sequence", "salle_vide",
    }
)

Reached = tuple[datetime, str | None]


def _today(now: datetime | None = None):
    return (now or datetime.now(timezone.utc)).astimezone(PARIS).date()


def handle_of(user: User) -> str:
    return user.username or f"joueur_{str(user.id)[:6]}"


async def find_player(session: AsyncSession, username: str) -> User:
    user = (
        await session.execute(select(User).where(func.lower(User.username) == username.strip().lstrip("@").lower()))
    ).scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=404, detail=f"Joueur '@{username}' introuvable.")
    return user


# --- Weeks --------------------------------------------------------------------------------------


async def _unveiled(session: AsyncSession, now: datetime | None) -> dict[str, Any]:
    """The week on screen, whether it is unveiled, and when the next programmation will be."""
    configs = await get_all_game_configs(session)
    cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    sched = compute_cinema_week_schedule(now=now, schedule_cfg=cfg)
    week = sched["in_theaters_week_key"]
    run = await session.get(WeeklyTapeReportRun, week)
    lifted, at = is_fog_lifted_for_week(week, run=run, schedule_cfg=cfg, now=now)
    if lifted:
        letter = sched["draft_week_key"]
        _, at = is_fog_lifted_for_week(letter, schedule_cfg=cfg, now=now)
    else:
        letter = week
    return {"week": week, "lifted": lifted, "letter": letter, "opens_at": at}


async def _lineups(session: AsyncSession, user_id: uuid.UUID, weeks: dict[str, Any]) -> list[Lineup]:
    """Unveiled programmations only, oldest first."""
    rows = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots))
            .where(Lineup.user_id == user_id, Lineup.status.in_(["locked", "scored"]))
            .order_by(Lineup.week_start_date)
        )
    ).scalars().unique().all()
    limit = weeks["week"]
    return [lu for lu in rows if lu.week_key < limit or (lu.week_key == limit and weeks["lifted"])]


async def _scores(session: AsyncSession, user_id: uuid.UUID) -> list[tuple[LineupScore, Lineup]]:
    rows = await session.execute(
        select(LineupScore, Lineup)
        .join(Lineup, Lineup.id == LineupScore.lineup_id)
        .options(selectinload(Lineup.slots))
        .where(LineupScore.user_id == user_id, LineupScore.is_published.is_(True))
        .order_by(Lineup.week_start_date)
    )
    return [(s, lu) for s, lu in rows.unique().all()]


# --- Trophies -----------------------------------------------------------------------------------


async def _reached(
    session: AsyncSession, user: User, scores: list[tuple[LineupScore, Lineup]]
) -> tuple[dict[str, list[Reached]], dict[str, float | None]]:
    """For each family, when each tier was reached (bronze first), and the current count."""

    def at(s: LineupScore) -> datetime:
        return s.published_at or s.updated_at

    events: dict[str, list[Reached]] = {
        "habitue": [(at(s), s.week_key) for s, lu in scores if not lu.is_auto_renewed],
        "enchaineur": [],
    }
    seen: set[str] = set()
    for s, _lu in scores:
        for c in s.combos_json or []:
            code = c.get("code") if isinstance(c, dict) else None
            if code and code not in seen:
                seen.add(code)
                events["enchaineur"].append((at(s), s.week_key))

    exploits = await session.execute(
        select(WeeklyHallOfFameEntry.computed_at, WeeklyHallOfFameEntry.week_key)
        .where(WeeklyHallOfFameEntry.user_id == user.id, WeeklyHallOfFameEntry.category == "meilleur_coup_inde")
        .order_by(WeeklyHallOfFameEntry.week_key)
    )
    events["denicheur"] = [(d, w) for d, w in exploits.all()]

    # Recycled tapes still count: a film obtained once is obtained
    first = func.min(UserCard.pulled_at)
    films = await session.execute(
        select(first)
        .where(UserCard.user_id == user.id, ~waiting_at_counter())
        .group_by(UserCard.video_id)
        .order_by(first)
    )
    events["collectionneur"] = [(d, None) for d in films.scalars().all()]

    # An exchange counts when the player collects the tape (M§12)
    trades = await session.execute(
        select(Trade.initiator_user_id, Trade.initiator_collected_at, Trade.recipient_collected_at).where(
            Trade.status == TradeStatus.COMPLETED.value,
            or_(Trade.initiator_user_id == user.id, Trade.recipient_user_id == user.id),
        )
    )
    dates = [i if init == user.id else r for init, i, r in trades.all()]
    events["troqueur"] = [(d, None) for d in sorted(d for d in dates if d is not None)]

    # Fishing: distinct species caught, ordered by first catch date
    first_catch = func.min(FishingCast.ended_at)
    fish_species = await session.execute(
        select(first_catch)
        .where(FishingCast.user_id == user.id, FishingCast.species.is_not(None), FishingCast.ended_at.is_not(None))
        .group_by(FishingCast.species)
        .order_by(first_catch)
    )
    events["pecheur"] = [(d, None) for d in fish_species.scalars().all() if d is not None]

    # Postal sorting: total parcels sorted across shifts, milestones recorded on the shift that crossed each threshold
    shifts_q = await session.execute(
        select(PostalShift.ended_at, PostalShift.sorted_count)
        .where(PostalShift.user_id == user.id, PostalShift.ended_at.is_not(None), PostalShift.sorted_count > 0)
        .order_by(PostalShift.ended_at)
    )
    postal_total = 0
    postal_hits: list[Reached] = []
    postal_steps = TROPHIES["postier"]
    for ended_at, cnt in shifts_q.all():
        if ended_at is None or not cnt:
            continue
        prev_total = postal_total
        postal_total += int(cnt)
        for step in postal_steps:
            if prev_total < step <= postal_total:
                postal_hits.append((ended_at, None))

    reached: dict[str, list[Reached]] = {}
    counts: dict[str, float | None] = {}
    for family, steps in TROPHIES.items():
        if family == "coupe":
            ranked = [(s, float(s.percentile_rank)) for s, _ in scores if s.percentile_rank is not None]
            counts[family] = min((p for _, p in ranked), default=None)
            hits = [next(((at(s), s.week_key) for s, p in ranked if p <= step), None) for step in steps]
            reached[family] = [h for h in hits if h is not None]
        elif family == "postier":
            counts[family] = postal_total
            reached[family] = postal_hits
        else:
            counts[family] = len(events[family])
            reached[family] = [events[family][n - 1] for n in steps if n <= len(events[family])]
    return reached, counts


def _progress(steps: tuple[int, ...], level: int, count: float | None) -> float:
    """How far from the tier in hand to the next one, 0 to 1. The next threshold itself is never sent."""
    if level >= len(steps):
        return 1.0
    if count is None:
        return 0.0
    held, following = steps[level - 1], steps[level]
    return round(min(max((count - held) / (following - held), 0.0), 1.0), 2)


async def _trophies(
    session: AsyncSession, user: User, scores: list[tuple[LineupScore, Lineup]], *, is_me: bool
) -> list[dict[str, Any]]:
    reached, counts = await _reached(session, user, scores)
    q = select(FloydbookTrophy).where(FloydbookTrophy.user_id == user.id)
    kept = {(t.family, t.tier): t for t in (await session.execute(q)).scalars()}
    new = [
        {"user_id": user.id, "family": f, "tier": TIERS[i], "earned_at": d, "week_key": w}
        for f, hits in reached.items()
        for i, (d, w) in enumerate(hits)
        if (f, TIERS[i]) not in kept
    ]
    if new:
        await session.execute(insert(FloydbookTrophy).values(new).on_conflict_do_nothing())
        kept = {(t.family, t.tier): t for t in (await session.execute(q)).scalars()}

    out = []
    for family, steps in TROPHIES.items():
        level = max((i + 1 for i, t in enumerate(TIERS) if (family, t) in kept), default=0)
        if not level:
            continue  # Nothing shows before bronze
        best = kept[(family, TIERS[level - 1])]
        row: dict[str, Any] = {
            "family": family,
            "tier": best.tier,
            "level": level,
            "earned_at": best.earned_at.isoformat(),
            "week_key": best.week_key,
            "goal": steps[level - 1],
        }
        if is_me:
            row["count"] = counts[family]
            row["progress"] = _progress(steps, level, counts[family])
        out.append(row)
    return out


# --- Facts --------------------------------------------------------------------------------------


def _genres(raw: Any) -> list[str]:
    codes = [normalize_genre(str(g)) for g in (raw or [])]
    return [c for c in codes if c in GENRE_RAYON_META]


def _top(counter: Counter, least: int) -> tuple[Any, int] | None:
    """Most frequent entry; ties go to the most recent one, counted last."""
    if not counter:
        return None
    order = {k: i for i, k in enumerate(counter)}
    key, n = max(counter.items(), key=lambda kv: (kv[1], order[kv[0]]))
    return (key, n) if n >= least else None


async def _facts(
    session: AsyncSession,
    user: User,
    lineups: list[Lineup],
    scores: list[tuple[LineupScore, Lineup]],
) -> tuple[dict[str, Any], dict[str, uuid.UUID]]:
    """What there is to tell about a player. A fact without substance is left out."""
    facts: dict[str, Any] = {}
    cards: dict[str, uuid.UUID] = {}

    weeks_by_film: Counter = Counter()
    actors: Counter = Counter()
    actor_names: dict[str, str] = {}
    rayons: Counter = Counter()
    programmed: set[str] = set()
    countries: set[str] = set()
    last_slot: dict[str, LineupSlot] = {}
    for lu in lineups:
        for slot in lu.slots:
            snap = slot.snapshot_json or {}
            weeks_by_film[slot.video_id] += 1
            last_slot[slot.video_id] = slot
            for name in (snap.get("cast") or [])[:3]:
                key = normalize_person(name)
                if key:
                    actors[key] += 1
                    actor_names[key] = str(name)
            genres = _genres(snap.get("genres"))
            programmed.update(genres)
            if genres:
                rayons[genres[0]] += 1
            country = normalize_country(snap.get("origin_country"))
            if country:
                countries.add(country)

    if couple := _top(weeks_by_film, 2):
        slot = last_slot[couple[0]]
        facts["couple"] = {"title": str((slot.snapshot_json or {}).get("title") or "Film"), "weeks": couple[1]}
        if slot.user_card_id:
            cards["couple"] = slot.user_card_id
    if fan := _top(actors, 2):
        facts["fan"] = {"name": actor_names[fan[0]], "times": fan[1]}

    owned = (
        await session.execute(
            select(UserCard.id, UserCard.rarity_at_pull, UserCard.traded_from_username, UserCard.video_id, Film)
            .join(Film, Film.video_id == UserCard.video_id)
            .where(UserCard.user_id == user.id, UserCard.is_recycled.is_(False), ~waiting_at_counter())
            .order_by(UserCard.pulled_at)
        )
    ).all()
    if lineups:
        shelves = Counter(
            g[0] for film in {row.video_id: row.Film for row in owned}.values() if (g := _genres(film.genres_json))
        )
        ignored = Counter({g: n for g, n in shelves.items() if g not in programmed})
        if grudge := _top(ignored, 3):
            facts["complicated"] = {"genre": grudge[0], "films": grudge[1]}

    best = None
    for s, lu in scores:
        for row in (s.breakdown_json or {}).get("slots") or []:
            chips = int(row.get("slot_total_chips") or 0)
            if chips > 0 and (best is None or chips > best[0]):
                best = (chips, row, s.week_key, lu)
    if best:
        chips, row, week, lu = best
        facts["best_shot"] = {"title": str(row.get("title") or "Film"), "chips": chips, "week_key": week}
        slot = next((sl for sl in lu.slots if sl.room_number == row.get("room_number")), None)
        if slot and slot.user_card_id:
            cards["best_shot"] = slot.user_card_id

    def climb(row: Any) -> int:
        return EXTENDED_RARITY_RANK.get(row.Film.current_rarity, 0) - EXTENDED_RARITY_RANK.get(row.rarity_at_pull, 0)

    pulled = [row for row in owned if not row.traded_from_username]
    nose = max(pulled, key=climb, default=None)
    if nose is not None and climb(nose) > 0:
        facts["nose"] = {"title": nose.Film.title, "from": nose.rarity_at_pull, "to": nose.Film.current_rarity}
        cards["nose"] = nose.id

    combos: Counter = Counter()
    names: dict[str, str] = {}
    for s, _lu in scores:
        for c in s.combos_json or []:
            if isinstance(c, dict) and c.get("code"):
                combos[c["code"]] += 1
                names[c["code"]] = str(c.get("display_name") or c["code"])
    if signature := _top(combos, 2):
        facts["signature"] = {"name": names[signature[0]], "weeks": signature[1], "out_of": len(scores)}

    total = sum(rayons.values())
    if total:
        facts["genres"] = [
            {"genre": g, "pct": round(100 * n / total)} for g, n in rayons.most_common(3)
        ]
        facts["countries"] = len(countries)
    return facts, cards


async def _in_common(
    session: AsyncSession, me: User, other: User, weeks: dict[str, Any], theirs: Lineup | None, record: Any
) -> tuple[dict[str, Any], dict[str, uuid.UUID]]:
    """What the visitor and the player share (M§22.8)."""
    out: dict[str, Any] = {"record": record["final_score"] if record else None, "my_record": None, "films": 0}
    cards: dict[str, uuid.UUID] = {}
    out["my_record"] = (
        await session.execute(
            select(func.max(LineupScore.final_score)).where(
                LineupScore.user_id == me.id, LineupScore.is_published.is_(True)
            )
        )
    ).scalar()

    def owned(uid: uuid.UUID):
        return (
            select(UserCard.video_id)
            .where(UserCard.user_id == uid, UserCard.is_recycled.is_(False), ~waiting_at_counter())
            .distinct()
        )

    shared = owned(me.id).intersect(owned(other.id)).subquery()
    out["films"] = int((await session.execute(select(func.count()).select_from(shared))).scalar() or 0)

    if theirs is not None:
        mine = {s.video_id for lu in await _lineups(session, me.id, weeks) if lu.week_key == weeks["week"] for s in lu.slots}
        both = [s for s in theirs.slots if s.video_id in mine]
        if both:
            out["same_week"] = {
                "title": str((both[0].snapshot_json or {}).get("title") or "Film"),
                "week_key": weeks["week"],
                "count": len(both),
            }
            if both[0].user_card_id:
                cards["same_week"] = both[0].user_card_id
    return out, cards


# --- The page -----------------------------------------------------------------------------------


async def _contact(session: AsyncSession, me: User, other: User) -> FloydbookContact:
    """The row between two players, locked: two taps at once count for one."""
    await session.execute(
        insert(FloydbookContact).values(from_user_id=me.id, to_user_id=other.id).on_conflict_do_nothing()
    )
    return (
        await session.execute(
            select(FloydbookContact)
            .where(FloydbookContact.from_user_id == me.id, FloydbookContact.to_user_id == other.id)
            .with_for_update()
        )
    ).scalar_one()


async def get_profile(
    session: AsyncSession, player: User, viewer: User | None, *, now: datetime | None = None
) -> dict[str, Any]:
    is_me = viewer is not None and viewer.id == player.id
    weeks = await _unveiled(session, now)
    lineups = await _lineups(session, player.id, weeks)
    scores = await _scores(session, player.id)
    trophies = await _trophies(session, player, scores, is_me=is_me)

    poked = False
    if viewer is not None and not is_me:
        contact = await _contact(session, viewer, player)
        poked = contact.last_poke_day == _today(now)
        if contact.last_visit_day != _today(now):
            contact.last_visit_day = _today(now)
            player.floydbook_visits = User.floydbook_visits + 1
    await session.commit()
    await session.refresh(player, ["floydbook_visits"])

    current = next((lu for lu in lineups if lu.week_key == weeks["week"]), None)
    record = None
    if scores:
        top, _lu = max(scores, key=lambda x: x[0].final_score)
        record = {
            "week_key": top.week_key,
            "final_score": int(top.final_score),
            "total_chips": int(top.total_chips),
            "total_multi": round(float(top.total_multi), 2),
            "percentile_rank": top.percentile_rank,
            "published_at": (top.published_at or top.updated_at).isoformat(),
        }
    facts, refs = await _facts(session, player, lineups, scores)
    common = None
    if viewer is not None and not is_me:
        common, more = await _in_common(session, viewer, player, weeks, current, record)
        refs.update(more)

    chosen, album = await get_album_cards(session, player.id)
    on_screen = {s.video_id for s in current.slots} if current else set()
    slots = sorted(current.slots, key=lambda s: s.room_number) if current else []

    wanted = {*refs.values(), *(s.user_card_id for s in slots if s.user_card_id)} - {c.id for c in album}
    others = (
        (await session.execute(select(UserCard).where(UserCard.id.in_(wanted)))).scalars().unique().all()
        if wanted
        else []
    )
    cards = {c.id: c.model_dump(mode="json") for c in await serialize_cards(session, [*album, *others])}

    for name, card_id in refs.items():
        target = common["same_week"] if name == "same_week" else facts[name]
        target["card"] = cards.get(card_id)

    out: dict[str, Any] = {
        "username": player.username,
        "user_id": str(player.id),
        "is_me": is_me,
        "is_guest": bool(player.is_guest),
        "avatar": player.avatar_json,
        "mood": player.floydbook_mood,
        "visits": int(player.floydbook_visits),
        "week_key": weeks["week"],
        "programmation": {
            "week_key": weeks["week"],
            "rooms": [
                {
                    "room_number": s.room_number,
                    "title": str((s.snapshot_json or {}).get("title") or "Film"),
                    "poster_path": (s.snapshot_json or {}).get("poster_path"),
                    "rarity": str((s.snapshot_json or {}).get("current_rarity") or "common"),
                    "case_finish_code": str((s.snapshot_json or {}).get("case_finish_code") or "none"),
                    "case_display_name": str((s.snapshot_json or {}).get("case_display_name") or "Standard"),
                    "case_tier": int((s.snapshot_json or {}).get("case_tier") or 0),
                    "stickers": slot_stickers(s.snapshot_json or {}),
                    "card": cards.get(s.user_card_id),
                }
                for s in slots
            ],
        }
        if slots
        else None,
        "letter": {"week_key": weeks["letter"], "opens_at": weeks["opens_at"].isoformat()},
        "record": record,
        "trophies": trophies,
        "facts": facts,
        "common": common,
        "wishes": [w.model_dump(mode="json") for w in await get_wishes(session, player.id, limit=WISHES_MAX)],
        "album": {
            "chosen": chosen,
            "cards": [{"card": cards[c.id], "on_screen": c.video_id in on_screen} for c in album],
        },
        "poked_today": poked,
    }
    if is_me:
        out["neighbours"] = int(
            (
                await session.execute(select(func.count(User.id)).where(User.referred_by_user_id == player.id))
            ).scalar()
            or 0
        )
    return out


async def set_mood(session: AsyncSession, user: User, mood: str | None) -> None:
    if mood is not None and mood not in MOODS:
        raise HTTPException(status_code=422, detail="Cette humeur n'existe pas.")
    user.floydbook_mood = mood
    await session.commit()


async def poke(session: AsyncSession, user: User, username: str, *, now: datetime | None = None) -> None:
    """« Coup de bec »: a friendly sign, once a day per player. It earns nothing."""
    other = await find_player(session, username)
    if other.id == user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="C'est ton propre profil.")
    contact = await _contact(session, user, other)
    if contact.last_poke_day == _today(now):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=f"@{handle_of(other)} a déjà reçu ton coup de bec du jour."
        )
    contact.last_poke_day = _today(now)
    session.add(
        Notification(
            user_id=other.id,
            kind="floydbook",
            title="Coup de bec",
            body=f"@{handle_of(user)} te fait signe sur FloydBook.",
            link_path=f"/@{handle_of(user)}",
        )
    )
    await session.commit()
