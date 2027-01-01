"""Island visits service: access control, island 3D snapshot, read-only host inventory & invitations.

Guarantees:
  - One access rule, without any setting: Ciné-Club mates can always visit, everyone else needs an invitation.
  - Strict Sunday 20h01 Europe/Paris fog-lift airtightness: before fog lift, programming is secret (`rooms: []`)
    and `locked_in_top5_week` / `is_locked_for_trade_or_recycle` are stripped from read-only host inventory/card views.
  - Zero private club board leakage (visitors always see their own Ciné-Club board client-side).
  - Zero private/club trade leakage unless the visitor shares an active Ciné-Club with the host.
"""

from __future__ import annotations

import unicodedata
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.constants import DEFAULT_GAME_CONFIGS, TradeAudience, TradeStatus
from app.core.game_config import get_all_game_configs
from app.models.catalog import ShortCatalog
from app.models.cine_club import CineClub, CineClubMember
from app.models.film import Film
from app.models.floydbook import FloydbookContact
from app.models.game import Trade, UserCard
from app.models.island import (
    IslandInvitation,
    IslandInvitationUse,
    generate_island_invite_code,
)
from app.models.lineup import Lineup, WeeklyTapeReportRun
from app.models.social import Notification
from app.models.user import User
from app.schemas import UserCardOut
from app.services.cine_club_service import _slot_stickers as slot_stickers, is_fog_lifted_for_week
from app.services.inventory_service import get_user_card_detail, list_user_inventory
from app.services.lineup_service import compute_cinema_week_schedule
from app.services.trade_locks import waiting_at_counter

PARIS = ZoneInfo("Europe/Paris")
MAX_ISLAND_FRIENDS = 3
MAX_ACTIVE_INVITATIONS = 25
# By username, an invitation lands in someone's Courrier: few at a time, and once a day per player
MAX_NAMED_INVITATIONS = 5
# How long a ticket stays valid when the caller does not say.
INVITATION_DAYS = 7


@dataclass(slots=True)
class IslandAccessContext:
    host: User
    viewer: User
    reason: str
    shared_club_ids: set[uuid.UUID]
    invitation: IslandInvitation | None = None


def _utc_now(now: datetime | None = None) -> datetime:
    ref = now or datetime.now(timezone.utc)
    if ref.tzinfo is None:
        return ref.replace(tzinfo=timezone.utc)
    return ref


def _today_paris(now: datetime | None = None):
    return _utc_now(now).astimezone(PARIS).date()


def _clean_username(raw: str) -> str:
    return raw.strip().lstrip("@").lower()


async def find_island_host(session: AsyncSession, username: str) -> User:
    """Resolve a visitable host by username. Guest accounts have no visitable island."""
    cleaned = _clean_username(username)
    if not cleaned:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Île introuvable.")
    user = (
        await session.execute(select(User).where(func.lower(User.username) == cleaned))
    ).scalar_one_or_none()
    if user is None or user.is_guest or not user.username:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Île de '@{cleaned}' introuvable.",
        )
    return user


async def _active_club_ids(session: AsyncSession, user_id: uuid.UUID) -> set[uuid.UUID]:
    rows = (
        await session.execute(
            select(CineClubMember.club_id)
            .join(CineClub, CineClub.id == CineClubMember.club_id)
            .where(CineClubMember.user_id == user_id, CineClub.is_active.is_(True))
        )
    ).scalars().all()
    return set(rows)


def _is_invitation_active(inv: IslandInvitation, now: datetime) -> bool:
    if inv.revoked_at is not None:
        return False
    if inv.expires_at is not None:
        exp = inv.expires_at if inv.expires_at.tzinfo is not None else inv.expires_at.replace(tzinfo=timezone.utc)
        if exp <= now:
            return False
    return True


async def check_island_access(
    session: AsyncSession,
    *,
    host: User,
    viewer: User,
    invite_code: str | None = None,
    now: datetime | None = None,
    consume_use: bool = False,
) -> IslandAccessContext:
    """Ciné-Club mates always get in; anyone else needs an active invitation."""
    ref_now = _utc_now(now)
    host_clubs = await _active_club_ids(session, host.id)

    if viewer.id == host.id:
        return IslandAccessContext(
            host=host,
            viewer=viewer,
            reason="owner",
            shared_club_ids=host_clubs,
        )

    viewer_clubs = await _active_club_ids(session, viewer.id)
    shared_clubs = host_clubs & viewer_clubs

    if shared_clubs:
        return IslandAccessContext(
            host=host,
            viewer=viewer,
            reason="club",
            shared_club_ids=shared_clubs,
        )

    # 1. Explicit invite code (shareable or addressed to `viewer`)
    matched: IslandInvitation | None = None
    norm_code = invite_code.strip().upper() if invite_code else ""
    if norm_code:
        stmt = select(IslandInvitation).where(
            IslandInvitation.host_user_id == host.id,
            func.upper(IslandInvitation.code) == norm_code,
        )
        if consume_use:
            stmt = stmt.with_for_update()
        inv = (await session.execute(stmt)).scalar_one_or_none()
        if inv is not None and _is_invitation_active(inv, ref_now):
            addressed_ok = inv.guest_user_id is None or inv.guest_user_id == viewer.id
            already_used = (
                inv.guest_user_id == viewer.id
                or (await session.get(IslandInvitationUse, (inv.id, viewer.id))) is not None
            )
            uses_ok = inv.max_uses is None or already_used or inv.use_count < inv.max_uses
            if addressed_ok and uses_ok:
                matched = inv
                if consume_use and not already_used:
                    session.add(
                        IslandInvitationUse(
                            invitation_id=inv.id,
                            user_id=viewer.id,
                            first_used_at=ref_now,
                        )
                    )
                    inv.use_count = int(inv.use_count) + 1
                    await session.commit()

    # 2. Nominative invitation OR previously redeemed active invitation for `viewer` (no code needed in URL)
    if matched is None:
        nom_rows = (
            await session.execute(
                select(IslandInvitation)
                .where(
                    IslandInvitation.host_user_id == host.id,
                    IslandInvitation.guest_user_id == viewer.id,
                    IslandInvitation.revoked_at.is_(None),
                )
                .order_by(IslandInvitation.created_at.desc())
            )
        ).scalars().all()
        for inv in nom_rows:
            if _is_invitation_active(inv, ref_now):
                matched = inv
                break

    if matched is None:
        redeemed_rows = (
            await session.execute(
                select(IslandInvitation)
                .join(
                    IslandInvitationUse,
                    IslandInvitationUse.invitation_id == IslandInvitation.id,
                )
                .where(
                    IslandInvitation.host_user_id == host.id,
                    IslandInvitation.revoked_at.is_(None),
                    IslandInvitationUse.user_id == viewer.id,
                )
                .order_by(IslandInvitation.created_at.desc())
            )
        ).scalars().all()
        for inv in redeemed_rows:
            if _is_invitation_active(inv, ref_now):
                matched = inv
                break

    if matched is not None:
        return IslandAccessContext(
            host=host,
            viewer=viewer,
            reason="invitation",
            shared_club_ids=shared_clubs,
            invitation=matched,
        )

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail={
            "code": "ISLAND_INVITE_REQUIRED",
            "message": f"L'île de @{host.username} est accessible uniquement sur invitation.",
            "host": {
                "username": host.username,
                "avatar": host.avatar_json,
            },
        },
    )


async def _week_fog_state(session: AsyncSession, now: datetime) -> dict[str, Any]:
    configs = await get_all_game_configs(session)
    cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    sched = compute_cinema_week_schedule(now=now, schedule_cfg=cfg)
    # Use the active cinema week (`current_week_key`): Wed..Sun 20h00 is secret until Sun 20h01 fog lift.
    week_key = sched["current_week_key"]
    run = await session.get(WeeklyTapeReportRun, week_key)
    fog_lifted, opens_at = is_fog_lifted_for_week(week_key, run=run, schedule_cfg=cfg, now=now)
    return {
        "week_key": week_key,
        "fog_lifted": fog_lifted,
        "opens_at": opens_at,
    }


async def _visible_host_offers(
    session: AsyncSession,
    *,
    host_id: uuid.UUID,
    viewer_id: uuid.UUID,
    shared_club_ids: set[uuid.UUID],
    now: datetime,
) -> tuple[list[dict[str, Any]], set[uuid.UUID]]:
    """Open trade offers initiated by `host_id` that `viewer_id` is allowed to see."""
    rows = (
        await session.execute(
            select(Trade)
            .where(
                Trade.initiator_user_id == host_id,
                Trade.status == TradeStatus.OPEN.value,
                Trade.expires_at > now,
            )
            .order_by(Trade.created_at.desc())
        )
    ).scalars().all()

    visible_trades: list[Trade] = []
    for tr in rows:
        if tr.audience == TradeAudience.PUBLIC.value:
            visible_trades.append(tr)
        elif tr.audience == TradeAudience.CLUB.value:
            if tr.club_id and tr.club_id in shared_club_ids:
                if tr.target_user_id is None or tr.target_user_id == viewer_id:
                    visible_trades.append(tr)
        # BLIND trades are never exposed on the videoclub shelf

    if not visible_trades:
        return [], set()

    card_ids = [tr.initiator_card_id for tr in visible_trades if tr.initiator_card_id is not None]
    cards = {
        c.id: c
        for c in (
            await session.execute(select(UserCard).where(UserCard.id.in_(card_ids)))
        ).scalars().all()
    }
    video_ids = list({c.video_id for c in cards.values()})
    films = {
        f.video_id: f
        for f in (
            await session.execute(select(Film).where(Film.video_id.in_(video_ids)))
        ).scalars().all()
    } if video_ids else {}
    shorts = {
        s.video_id: s
        for s in (
            await session.execute(select(ShortCatalog).where(ShortCatalog.video_id.in_(video_ids)))
        ).scalars().all()
    } if video_ids else {}

    offers_out: list[dict[str, Any]] = []
    for tr in visible_trades:
        card = cards.get(tr.initiator_card_id)
        if card is None:
            continue
        film = films.get(card.video_id)
        short = shorts.get(card.video_id)
        title = (
            (film.title if film else None)
            or (short.clean_title if short else None)
            or "Film"
        )
        poster_path = film.poster_path if film else None
        rarity = (
            (film.current_rarity if film else None)
            or (short.current_rarity if short else None)
            or card.rarity_at_pull
        )
        offers_out.append(
            {
                "trade_id": str(tr.id),
                "share_code": tr.share_code,
                "audience": tr.audience,
                "required_rarity": tr.required_rarity,
                "card_id": str(card.id),
                "video_id": card.video_id,
                "title": title,
                "poster_path": poster_path,
                "rarity": rarity,
                "expires_at": tr.expires_at.isoformat(),
            }
        )

    return offers_out, {tr.id for tr in visible_trades}


async def _host_island_friends(
    session: AsyncSession,
    *,
    host_id: uuid.UUID,
    viewer_id: uuid.UUID,
    limit: int = MAX_ISLAND_FRIENDS,
) -> list[dict[str, Any]]:
    """Up to 3 active Ciné-Club mates of `host_id`, strictly excluding both host and viewer."""
    host_clubs = await _active_club_ids(session, host_id)
    if not host_clubs:
        return []

    rows = (
        await session.execute(
            select(User)
            .join(CineClubMember, CineClubMember.user_id == User.id)
            .where(
                CineClubMember.club_id.in_(host_clubs),
                User.id.notin_([host_id, viewer_id]),
                User.is_guest.is_(False),
                User.username.is_not(None),
                User.avatar_json.is_not(None),
            )
            .order_by(func.lower(User.username))
        )
    ).scalars().all()

    seen: set[uuid.UUID] = set()
    out: list[dict[str, Any]] = []
    for u in rows:
        if u.id in seen:
            continue
        seen.add(u.id)
        out.append(
            {
                "user_id": str(u.id),
                "username": u.username,
                "avatar": u.avatar_json,
            }
        )
        if len(out) >= limit:
            break
    return out


async def get_island_snapshot(
    session: AsyncSession,
    *,
    username: str,
    viewer: User,
    invite_code: str | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Return the complete 3D island snapshot for visiting `username`."""
    ref_now = _utc_now(now)
    host = await find_island_host(session, username)
    ctx = await check_island_access(
        session,
        host=host,
        viewer=viewer,
        invite_code=invite_code,
        now=ref_now,
        consume_use=True,
    )

    fog = await _week_fog_state(session, ref_now)
    rooms_out: list[dict[str, Any]] = []
    if fog["fog_lifted"]:
        lineup = (
            await session.execute(
                select(Lineup)
                .options(selectinload(Lineup.slots))
                .where(
                    Lineup.user_id == host.id,
                    Lineup.week_key == fog["week_key"],
                    Lineup.status.in_(["locked", "scored"]),
                )
            )
        ).scalar_one_or_none()
        if lineup is not None:
            slots = sorted(lineup.slots, key=lambda s: s.room_number)
            vids = [s.video_id for s in slots if s.video_id]
            films_by_vid = {
                f.video_id: f
                for f in (
                    await session.execute(select(Film).where(Film.video_id.in_(vids)))
                ).scalars().all()
            } if vids else {}
            for s in slots:
                snap = s.snapshot_json or {}
                film = films_by_vid.get(s.video_id)
                trailer_key = (
                    (film.trailer_youtube_key if film else None)
                    or snap.get("trailer_youtube_key")
                    or snap.get("youtube_trailer_id")
                )
                rooms_out.append(
                    {
                        "room_number": s.room_number,
                        "card_id": str(s.user_card_id) if s.user_card_id else None,
                        "video_id": s.video_id,
                        "title": str(snap.get("title") or (film.title if film else "Film")),
                        "poster_path": snap.get("poster_path") or (film.poster_path if film else None),
                        "trailer_youtube_key": trailer_key,
                        "rarity": str(snap.get("current_rarity") or (film.current_rarity if film else "common")),
                        "case_finish_code": str(snap.get("case_finish_code") or "none"),
                        "case_display_name": str(snap.get("case_display_name") or "Standard"),
                        "case_tier": int(snap.get("case_tier") or 0),
                        "stickers": slot_stickers(snap),
                    }
                )

    offers, _visible_trade_ids = await _visible_host_offers(
        session,
        host_id=host.id,
        viewer_id=viewer.id,
        shared_club_ids=ctx.shared_club_ids,
        now=ref_now,
    )
    friends = await _host_island_friends(session, host_id=host.id, viewer_id=viewer.id)

    poked_today = False
    if viewer.id != host.id:
        contact = await session.get(FloydbookContact, (viewer.id, host.id))
        poked_today = bool(contact and contact.last_poke_day == _today_paris(ref_now))

    raw_decor = (host.preferences_json or {}).get("maison_decor") if isinstance(host.preferences_json, dict) else None
    decor = [str(item) for item in raw_decor if isinstance(item, str)] if isinstance(raw_decor, list) else []

    return {
        "access_reason": ctx.reason,
        "host": {
            "user_id": str(host.id),
            "username": host.username,
            "is_me": viewer.id == host.id,
            "avatar": host.avatar_json,
            "mood": host.floydbook_mood,
            "timezone": host.timezone or "Europe/Paris",
            "poked_today": poked_today,
        },
        "programming": {
            "week_key": fog["week_key"],
            "fog_lifted": bool(fog["fog_lifted"]),
            "secret": not bool(fog["fog_lifted"]),
            "opens_at": fog["opens_at"].isoformat(),
            "rooms": rooms_out,
        },
        "offers": offers,
        "friends": friends,
        "decor": decor,
    }


def _sanitize_visitor_card(
    card: UserCardOut,
    *,
    current_week_key: str,
    fog_lifted: bool,
    visible_trade_ids: set[uuid.UUID],
) -> UserCardOut:
    """Strip secret lineup locks & non-visible trades for 100% read-only visitor consultation."""
    locked_wk = card.locked_in_top5_week
    if locked_wk is not None:
        is_unveiled = locked_wk < current_week_key or (locked_wk == current_week_key and fog_lifted)
        if not is_unveiled:
            card.locked_in_top5_week = None
    # Visitor view is strictly read-only; never expose lock flags that could betray secret lineups/trades
    card.is_locked_for_trade_or_recycle = False
    if card.locked_by_trade_id is not None and card.locked_by_trade_id not in visible_trade_ids:
        card.locked_by_trade_id = None
    return card


async def get_island_inventory(
    session: AsyncSession,
    *,
    username: str,
    viewer: User,
    invite_code: str | None = None,
    video_id: str | None = None,
    theme: str | None = None,
    rarity: str | None = None,
    holo_variant: str | None = None,
    early_pull_only: bool = False,
    lost_media_only: bool = False,
    duplicates_only: bool = False,
    limit: int = 500,
    offset: int = 0,
    now: datetime | None = None,
) -> list[UserCardOut]:
    """Read-only full collection of `username` for the videoclub shelves, with fog-of-war sanitization."""
    ref_now = _utc_now(now)
    host = await find_island_host(session, username)
    ctx = await check_island_access(
        session,
        host=host,
        viewer=viewer,
        invite_code=invite_code,
        now=ref_now,
        consume_use=False,
    )
    fog = await _week_fog_state(session, ref_now)
    _offers, visible_trade_ids = await _visible_host_offers(
        session,
        host_id=host.id,
        viewer_id=viewer.id,
        shared_club_ids=ctx.shared_club_ids,
        now=ref_now,
    )

    cards = await list_user_inventory(
        session,
        host.id,
        video_id=video_id,
        theme=theme,
        rarity=rarity,
        holo_variant=holo_variant,
        early_pull_only=early_pull_only,
        lost_media_only=lost_media_only,
        duplicates_only=duplicates_only,
        limit=limit,
        offset=offset,
    )
    return [
        _sanitize_visitor_card(
            c,
            current_week_key=fog["week_key"],
            fog_lifted=bool(fog["fog_lifted"]),
            visible_trade_ids=visible_trade_ids,
        )
        for c in cards
    ]


async def get_island_card_detail(
    session: AsyncSession,
    *,
    username: str,
    card_id: uuid.UUID,
    viewer: User,
    invite_code: str | None = None,
    now: datetime | None = None,
) -> UserCardOut:
    """Read-only detail of one tape belonging to `username`, strictly sanitized."""
    ref_now = _utc_now(now)
    host = await find_island_host(session, username)
    ctx = await check_island_access(
        session,
        host=host,
        viewer=viewer,
        invite_code=invite_code,
        now=ref_now,
        consume_use=False,
    )

    visible_row = (
        await session.execute(
            select(UserCard.id).where(
                UserCard.id == card_id,
                UserCard.user_id == host.id,
                UserCard.is_recycled.is_(False),
                ~waiting_at_counter(),
            )
        )
    ).scalar_one_or_none()
    if visible_row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cassette introuvable.")

    fog = await _week_fog_state(session, ref_now)
    _offers, visible_trade_ids = await _visible_host_offers(
        session,
        host_id=host.id,
        viewer_id=viewer.id,
        shared_club_ids=ctx.shared_club_ids,
        now=ref_now,
    )
    detail = await get_user_card_detail(session, user_id=host.id, card_id=card_id)
    return _sanitize_visitor_card(
        detail,
        current_week_key=fog["week_key"],
        fog_lifted=bool(fog["fog_lifted"]),
        visible_trade_ids=visible_trade_ids,
    )


# --- Host island settings & invitations ---------------------------------------------------------


def _serialize_invitation(inv: IslandInvitation, guest_username: str | None = None) -> dict[str, Any]:
    return {
        "id": str(inv.id),
        "code": inv.code,
        "guest_user_id": str(inv.guest_user_id) if inv.guest_user_id else None,
        "guest_username": guest_username,
        "expires_at": inv.expires_at.isoformat() if inv.expires_at else None,
        "revoked_at": inv.revoked_at.isoformat() if inv.revoked_at else None,
        "max_uses": inv.max_uses,
        "use_count": int(inv.use_count),
        "created_at": inv.created_at.isoformat(),
    }


def _ticket_path(host: User, code: str) -> str:
    return f"/ile/@{host.username}?code={code}"


async def list_destinations(
    session: AsyncSession, *, viewer: User, now: datetime | None = None
) -> list[dict[str, Any]]:
    """Islands `viewer` can sail to right now: running invitations first, then Ciné-Club mates by name."""
    ref_now = _utc_now(now)
    tickets = (
        await session.execute(
            select(IslandInvitation)
            .outerjoin(
                IslandInvitationUse,
                (IslandInvitationUse.invitation_id == IslandInvitation.id)
                & (IslandInvitationUse.user_id == viewer.id),
            )
            .where(
                IslandInvitation.host_user_id != viewer.id,
                IslandInvitation.revoked_at.is_(None),
                (IslandInvitation.guest_user_id == viewer.id) | IslandInvitationUse.user_id.is_not(None),
            )
            .order_by(IslandInvitation.created_at.desc())
        )
    ).scalars().all()
    # One line per host, with the ticket that lasts longest
    until: dict[uuid.UUID, datetime | None] = {}
    for inv in tickets:
        if not _is_invitation_active(inv, ref_now):
            continue
        known = until.get(inv.host_user_id, ref_now)
        if known is None:
            continue
        until[inv.host_user_id] = None if inv.expires_at is None else max(known, _utc_now(inv.expires_at))

    clubs = await _active_club_ids(session, viewer.id)
    mates = set(
        (
            await session.execute(
                select(CineClubMember.user_id).where(
                    CineClubMember.club_id.in_(clubs), CineClubMember.user_id != viewer.id
                )
            )
        ).scalars().all()
    ) if clubs else set()

    ids = mates | set(until)
    if not ids:
        return []
    hosts = (
        await session.execute(
            select(User)
            .where(User.id.in_(ids), User.is_guest.is_(False), User.username.is_not(None))
            .order_by(func.lower(User.username))
        )
    ).scalars().all()
    # A club mate never needs a ticket: no expiry to show
    out = [
        {
            "user_id": str(h.id),
            "username": h.username,
            "avatar": h.avatar_json,
            "reason": "club" if h.id in mates else "invitation",
            "expires_at": until[h.id].isoformat() if h.id not in mates and until.get(h.id) else None,
        }
        for h in hosts
    ]
    return sorted(out, key=lambda d: d["reason"] == "club")


async def list_my_invitations(
    session: AsyncSession,
    *,
    user: User,
    now: datetime | None = None,
) -> dict[str, Any]:
    ref_now = _utc_now(now)
    rows = (
        await session.execute(
            select(IslandInvitation)
            .where(
                IslandInvitation.host_user_id == user.id,
                IslandInvitation.revoked_at.is_(None),
            )
            .order_by(IslandInvitation.created_at.desc())
        )
    ).scalars().all()

    active = [inv for inv in rows if _is_invitation_active(inv, ref_now)]
    guest_ids = list({inv.guest_user_id for inv in active if inv.guest_user_id is not None})
    guests = {
        u.id: u.username
        for u in (
            await session.execute(select(User).where(User.id.in_(guest_ids)))
        ).scalars().all()
    } if guest_ids else {}

    return {
        "invitations": [_serialize_invitation(inv, guests.get(inv.guest_user_id)) for inv in active],
    }


def _invited_today(inv: IslandInvitation, ref_now: datetime) -> bool:
    return _today_paris(inv.created_at) == _today_paris(ref_now)


async def find_guest(
    session: AsyncSession, *, host: User, username: str, now: datetime | None = None
) -> dict[str, Any] | None:
    """The one player with this exact username. Never a list: nobody browses players to invite strangers.

    Only case, accents and stray spaces are forgiven.
    """
    plain = unicodedata.normalize("NFKD", username).encode("ascii", "ignore").decode()
    cleaned = _clean_username("".join(plain.split()))
    if not cleaned:
        return None
    player = (
        await session.execute(
            select(User).where(
                func.lower(User.username) == cleaned, User.is_guest.is_(False), User.id != host.id
            )
        )
    ).scalar_one_or_none()
    if player is None:
        return None
    ref_now = _utc_now(now)
    access: str | None = None
    if await _active_club_ids(session, host.id) & await _active_club_ids(session, player.id):
        access = "club"
    else:
        sent = (
            await session.execute(
                select(IslandInvitation).where(
                    IslandInvitation.host_user_id == host.id, IslandInvitation.guest_user_id == player.id
                )
            )
        ).scalars().all()
        if any(_is_invitation_active(inv, ref_now) for inv in sent):
            access = "invited"
        elif any(_invited_today(inv, ref_now) for inv in sent):
            access = "today"
    return {
        "user_id": str(player.id),
        "username": player.username,
        "avatar": player.avatar_json,
        # Why nothing can be sent, if so
        "access": access,
    }


async def create_island_invitation(
    session: AsyncSession,
    *,
    host: User,
    guest_username: str | None = None,
    expires_in_hours: int | None = None,
    max_uses: int | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    ref_now = _utc_now(now)
    # Two taps at once must not slip past the limits
    await session.execute(select(User.id).where(User.id == host.id).with_for_update())

    active_rows = (
        await session.execute(
            select(IslandInvitation).where(
                IslandInvitation.host_user_id == host.id,
                IslandInvitation.revoked_at.is_(None),
            )
        )
    ).scalars().all()
    active_count = sum(1 for inv in active_rows if _is_invitation_active(inv, ref_now))
    if active_count >= MAX_ACTIVE_INVITATIONS:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{MAX_ACTIVE_INVITATIONS} invitations en cours, c'est le maximum. Annules-en une pour inviter quelqu'un d'autre.",
        )

    guest: User | None = None
    if guest_username:
        guest = await find_island_host(session, guest_username)
        if guest.id == host.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tu ne peux pas t'inviter sur ta propre île.",
            )
        if await _active_club_ids(session, host.id) & await _active_club_ids(session, guest.id):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"@{guest.username} est dans ton Ciné-Club : ton île lui est déjà ouverte.",
            )
        if any(inv.guest_user_id == guest.id and _is_invitation_active(inv, ref_now) for inv in active_rows):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"@{guest.username} a déjà ton invitation.",
            )
        named = sum(1 for inv in active_rows if inv.guest_user_id and _is_invitation_active(inv, ref_now))
        if named >= MAX_NAMED_INVITATIONS:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"{MAX_NAMED_INVITATIONS} invitations en cours, c'est le maximum. Annules-en une pour inviter quelqu'un d'autre.",
            )
        # Cancelling and sending again would fill the guest's Courrier
        sent = (
            await session.execute(
                select(IslandInvitation).where(
                    IslandInvitation.host_user_id == host.id, IslandInvitation.guest_user_id == guest.id
                )
            )
        ).scalars().all()
        if any(_invited_today(inv, ref_now) for inv in sent):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Tu as déjà invité @{guest.username} aujourd'hui. Réessaie demain.",
            )

    expires_at = ref_now + (
        timedelta(hours=expires_in_hours) if expires_in_hours is not None else timedelta(days=INVITATION_DAYS)
    )

    code = generate_island_invite_code()
    for _ in range(5):
        exists = (
            await session.execute(
                select(IslandInvitation.id).where(IslandInvitation.code == code)
            )
        ).scalar_one_or_none()
        if exists is None:
            break
        code = generate_island_invite_code()

    inv = IslandInvitation(
        host_user_id=host.id,
        guest_user_id=guest.id if guest else None,
        code=code,
        expires_at=expires_at,
        max_uses=max_uses,
    )
    session.add(inv)
    if guest is not None:
        # The ticket: Lazare hands it over in the Courrier
        session.add(
            Notification(
                user_id=guest.id,
                kind="island",
                title="Invitation",
                body=f"@{host.username} t'attend sur son île. Je pars, avec ou sans toi.",
                link_path=_ticket_path(host, code),
            )
        )
    await session.commit()
    await session.refresh(inv)
    return _serialize_invitation(inv, guest.username if guest else None)


async def revoke_island_invitation(
    session: AsyncSession,
    *,
    host: User,
    invitation_id: uuid.UUID,
    now: datetime | None = None,
) -> None:
    ref_now = _utc_now(now)
    inv = (
        await session.execute(
            select(IslandInvitation).where(
                IslandInvitation.id == invitation_id,
                IslandInvitation.host_user_id == host.id,
            )
        )
    ).scalar_one_or_none()
    if inv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation introuvable.")
    if inv.revoked_at is None:
        inv.revoked_at = ref_now
        # The ticket leaves the guest's Courrier with it
        if inv.guest_user_id is not None:
            await session.execute(
                delete(Notification).where(
                    Notification.user_id == inv.guest_user_id,
                    Notification.kind == "island",
                    Notification.link_path == _ticket_path(host, inv.code),
                )
            )
        await session.commit()
