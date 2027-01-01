"""Ciné-Club board (M§11.3, 22/12): post-its, paper colours, last Tape Report scores, leaving a club.

One board per club, seen by all its members. The colour of a player never changes: it outlives membership.
"""

from __future__ import annotations

import random
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import DEFAULT_GAME_CONFIGS
from app.core.game_config import get_all_game_configs
from app.models.cine_club import (
    CineClub,
    CineClubBoardNote,
    CineClubMember,
    CineClubPaper,
    CineClubSeason,
)
from app.core.constants import TradeAudience
from app.models.lineup import Lineup, LineupScore, LineupSlot, WeeklyTapeReportRun
from app.models.user import User
from app.services.cine_club_service import is_fog_lifted_for_week, player_handle
from app.services.lineup_service import compute_cinema_week_schedule
from app.services.trade_service import cancel_trade_atomic, find_live_offer

# Kept in sync with `app/src/components/club/papiers.ts`
PLAIN_PAPERS = 10
PAPERS = 20  # 10 plain colours, then the same ones squared
BOARD_WIDTH, BOARD_HEIGHT = 1600, 990
NOTE_HALF = 88
MAX_NOTES = 100
MAX_TILT = 8


def pick_paper(taken: set[int], ever_used: set[int]) -> int:
    """A colour nobody holds: never used on this board first, plain papers first."""
    for pool in (
        [p for p in range(PLAIN_PAPERS) if p not in ever_used],
        [p for p in range(PAPERS) if p not in ever_used],
        [p for p in range(PAPERS) if p not in taken],
    ):
        if pool:
            return random.choice(pool)
    return random.randrange(PAPERS)


async def _lock_club(session: AsyncSession, club_id: uuid.UUID) -> CineClub:
    club = (
        await session.execute(
            select(CineClub)
            .where(CineClub.id == club_id, CineClub.is_active.is_(True))
            .with_for_update(of=CineClub)
        )
    ).scalar_one_or_none()
    if club is None:
        raise HTTPException(status_code=404, detail="Ce Ciné-Club n'existe plus.")
    return club


async def _ensure_member(session: AsyncSession, club_id: uuid.UUID, user: User) -> CineClubMember:
    row = (
        await session.execute(
            select(CineClubMember)
            .join(CineClub, CineClub.id == CineClubMember.club_id)
            .where(
                CineClubMember.club_id == club_id,
                CineClubMember.user_id == user.id,
                CineClub.is_active.is_(True),
            )
        )
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Tu ne fais pas partie de ce Ciné-Club."
        )
    return row


async def _papers_of(session: AsyncSession, club_id: uuid.UUID) -> dict[uuid.UUID, CineClubPaper]:
    rows = (
        await session.execute(
            select(CineClubPaper)
            .where(CineClubPaper.club_id == club_id)
            .execution_options(populate_existing=True)
        )
    ).scalars().all()
    return {p.user_id: p for p in rows}


async def _ensure_papers(session: AsyncSession, club_id: uuid.UUID) -> dict[uuid.UUID, CineClubPaper]:
    """Give a colour to each member who has none, and a new one to a returning member whose colour was taken."""
    q = (
        select(CineClubMember.user_id)
        .where(CineClubMember.club_id == club_id)
        .order_by(CineClubMember.joined_at)
    )

    def to_deal(members: list[uuid.UUID], papers: dict[uuid.UUID, CineClubPaper]) -> list[uuid.UUID]:
        held: set[int] = set()
        out = []
        for uid in members:
            if uid in papers and papers[uid].paper not in held:
                held.add(papers[uid].paper)
            else:
                out.append(uid)
        return out

    members = list((await session.execute(q)).scalars().all())
    papers = await _papers_of(session, club_id)
    if not to_deal(members, papers):
        return papers

    await _lock_club(session, club_id)
    members = list((await session.execute(q)).scalars().all())
    papers = await _papers_of(session, club_id)
    todo = to_deal(members, papers)
    for uid in todo:
        taken = {papers[m].paper for m in members if m in papers and m not in todo}
        paper = pick_paper(taken, {p.paper for p in papers.values()})
        if uid in papers:
            papers[uid].paper = paper
        else:
            papers[uid] = CineClubPaper(club_id=club_id, user_id=uid, paper=paper)
            session.add(papers[uid])
        todo = [u for u in todo if u != uid]
    await session.commit()
    return papers


async def _published_run(session: AsyncSession, week_key: str | None = None) -> WeeklyTapeReportRun | None:
    q = select(WeeklyTapeReportRun).where(WeeklyTapeReportRun.status == "published")
    if week_key:
        q = q.where(WeeklyTapeReportRun.week_key == week_key.strip().upper())
    return (
        await session.execute(q.order_by(WeeklyTapeReportRun.week_start_date.desc()).limit(1))
    ).scalar_one_or_none()


async def _members_with_scores(
    session: AsyncSession, *, club_id: uuid.UUID, me: User, week_key: str | None
) -> list[dict[str, Any]]:
    """Members sorted by their score of `week_key`: no running total (M§11.3)."""
    papers = await _ensure_papers(session, club_id)
    rows = (
        await session.execute(
            select(CineClubMember, User)
            .join(User, User.id == CineClubMember.user_id)
            .where(CineClubMember.club_id == club_id)
            .order_by(CineClubMember.joined_at)
        )
    ).all()
    scores: dict[uuid.UUID, tuple[int, str | None]] = {}
    if week_key:
        for uid, score, snap in (
            await session.execute(
                select(LineupScore.user_id, LineupScore.final_score, LineupSlot.snapshot_json)
                .join(Lineup, Lineup.id == LineupScore.lineup_id)
                .outerjoin(
                    LineupSlot, (LineupSlot.lineup_id == Lineup.id) & (LineupSlot.room_number == 1)
                )
                .where(
                    LineupScore.week_key == week_key,
                    LineupScore.is_published.is_(True),
                    LineupScore.user_id.in_([u.id for _, u in rows]),
                )
            )
        ).all():
            scores[uid] = (int(score), (snap or {}).get("title"))
    out = [
        {
            "user_id": str(u.id),
            "handle": player_handle(u, u.id),
            "avatar": u.avatar_json,
            "is_me": u.id == me.id,
            "paper": papers[u.id].paper,
            "score": scores[u.id][0] if u.id in scores else None,
            "first_film": scores[u.id][1] if u.id in scores else None,
        }
        for _, u in rows
    ]
    out.sort(key=lambda m: -(m["score"] if m["score"] is not None else -1))  # stable: then by seniority
    return out


def _is_new(note_at: datetime, author_id: uuid.UUID, me: User, seen_at: datetime) -> bool:
    return author_id != me.id and note_at > seen_at


async def list_my_clubs(
    session: AsyncSession, *, user: User, week_key: str | None = None
) -> dict[str, Any]:
    """Each club of the player, with its members and their scores of `week_key` (last Tape Report by default)."""
    run = await _published_run(session, week_key)
    wk = run.week_key if run else None
    configs = await get_all_game_configs(session)
    club_cfg = configs.get("cine_club") or DEFAULT_GAME_CONFIGS["cine_club"]
    rows = (
        await session.execute(
            select(CineClub, CineClubMember)
            .join(CineClubMember, CineClubMember.club_id == CineClub.id)
            .where(CineClubMember.user_id == user.id, CineClub.is_active.is_(True))
            .order_by(CineClubMember.joined_at)
        )
    ).all()
    # Read before `_ensure_papers` may commit
    basics = [(c.id, c.name, c.invite_code, m.joined_at) for c, m in rows]
    offer = await find_live_offer(session, user.id, TradeAudience.CLUB.value)
    offer_club = offer.club_id if offer else None
    clubs = []
    for cid, name, code, joined_at in basics:
        members = await _members_with_scores(session, club_id=cid, me=user, week_key=wk)
        paper = await session.get(CineClubPaper, (cid, user.id))
        seen = (paper.board_seen_at if paper else None) or joined_at
        new_notes = (
            await session.execute(
                select(func.count(CineClubBoardNote.id)).where(
                    CineClubBoardNote.club_id == cid,
                    CineClubBoardNote.author_user_id != user.id,
                    CineClubBoardNote.created_at > seen,
                )
            )
        ).scalar_one()
        clubs.append(
            {
                "club_id": str(cid),
                "name": name,
                "invite_code": code,
                "members": members,
                "new_notes": int(new_notes),
                "has_trade_offer": offer_club == cid,
            }
        )
    return {
        "clubs": clubs,
        "week_key": wk,
        "published_at": run.published_at.isoformat() if run and run.published_at else None,
        "max_members": int(club_cfg.get("max_members", 20)),
    }


def _note_out(n: CineClubBoardNote, author: User | None, paper: int, me: User, is_new: bool) -> dict[str, Any]:
    return {
        "id": str(n.id),
        "author_user_id": str(n.author_user_id),
        "handle": player_handle(author, n.author_user_id),
        "avatar": author.avatar_json if author else None,
        "paper": paper,
        "x": n.x,
        "y": n.y,
        "tilt": n.tilt,
        "message": n.message,
        "created_at": n.created_at.isoformat(),
        "is_mine": n.author_user_id == me.id,
        "is_new": is_new,
    }


async def get_club_board(
    session: AsyncSession, *, user: User, club_id: uuid.UUID, now: datetime | None = None
) -> dict[str, Any]:
    joined_at = (await _ensure_member(session, club_id, user)).joined_at
    run = await _published_run(session)
    wk = run.week_key if run else None
    published_at = run.published_at.isoformat() if run and run.published_at else None
    members = await _members_with_scores(session, club_id=club_id, me=user, week_key=wk)
    papers = await _papers_of(session, club_id)
    seen = papers[user.id].board_seen_at or joined_at

    rows = (
        await session.execute(
            select(CineClubBoardNote, User)
            .join(User, User.id == CineClubBoardNote.author_user_id)
            .where(CineClubBoardNote.club_id == club_id)
            .order_by(CineClubBoardNote.created_at.desc())
            .limit(MAX_NOTES)
        )
    ).all()

    # Programmes of the week on screen: hidden until the fog lifts on Sunday, gone once scored
    configs = await get_all_game_configs(session)
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    live_wk = compute_cinema_week_schedule(now=now, schedule_cfg=sched_cfg)["in_theaters_week_key"]
    live_run = await session.get(WeeklyTapeReportRun, live_wk)
    lifted, lifted_at = is_fog_lifted_for_week(live_wk, run=live_run, schedule_cfg=sched_cfg, now=now)

    club = await session.get(CineClub, club_id)
    return {
        "club_id": str(club_id),
        "name": club.name,
        "invite_code": club.invite_code,
        "members": members,
        "week_key": wk,
        "published_at": published_at,
        "live_week_key": live_wk if lifted and live_wk != wk else None,
        "fog_lifted_at": lifted_at.isoformat(),
        "notes": [
            _note_out(
                n,
                u,
                papers[n.author_user_id].paper if n.author_user_id in papers else 0,
                user,
                _is_new(n.created_at, n.author_user_id, user, seen),
            )
            for n, u in reversed(rows)  # oldest first: the latest one lies on top
        ],
    }


async def mark_board_seen(session: AsyncSession, *, user: User, club_id: uuid.UUID) -> None:
    await _ensure_member(session, club_id, user)
    papers = await _ensure_papers(session, club_id)
    papers[user.id].board_seen_at = datetime.now(timezone.utc)
    await session.commit()


async def pin_note(
    session: AsyncSession, *, user: User, club_id: uuid.UUID, x: int, y: int, message: str
) -> dict[str, Any]:
    text = " ".join(message.split())
    if not text or len(text) > 140:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Un post-it contient entre 1 et 140 caractères.",
        )
    await _ensure_member(session, club_id, user)
    papers = await _ensure_papers(session, club_id)
    await _lock_club(session, club_id)
    note = CineClubBoardNote(
        club_id=club_id,
        author_user_id=user.id,
        x=max(NOTE_HALF, min(BOARD_WIDTH - NOTE_HALF, x)),
        y=max(NOTE_HALF, min(BOARD_HEIGHT - NOTE_HALF, y)),
        tilt=random.randint(-MAX_TILT, MAX_TILT),
        message=text,
        created_at=datetime.now(timezone.utc),
    )
    session.add(note)
    await session.flush()
    # The oldest ones fall off
    kept = (
        select(CineClubBoardNote.id)
        .where(CineClubBoardNote.club_id == club_id)
        .order_by(CineClubBoardNote.created_at.desc())
        .limit(MAX_NOTES)
    )
    await session.execute(
        delete(CineClubBoardNote)
        .where(CineClubBoardNote.club_id == club_id, CineClubBoardNote.id.not_in(kept))
        .execution_options(synchronize_session=False)
    )
    await session.commit()
    return _note_out(note, user, papers[user.id].paper, user, False)


async def remove_note(
    session: AsyncSession, *, user: User, club_id: uuid.UUID, note_id: uuid.UUID
) -> None:
    await _ensure_member(session, club_id, user)
    note = await session.get(CineClubBoardNote, note_id)
    if note is None or note.club_id != club_id:
        return  # already gone
    if note.author_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Tu ne peux retirer que tes post-it."
        )
    await session.delete(note)
    await session.commit()


async def leave_club(session: AsyncSession, *, user: User, club_id: uuid.UUID) -> None:
    """The post-its stay. The founder's role goes to the oldest member; an empty club closes."""
    await _ensure_member(session, club_id, user)
    offer = await find_live_offer(session, user.id, TradeAudience.CLUB.value)
    if offer is not None and offer.club_id == club_id:
        await cancel_trade_atomic(session, share_code=offer.share_code, acting_user=user)

    club = await _lock_club(session, club_id)
    await session.execute(
        delete(CineClubMember).where(
            CineClubMember.club_id == club_id, CineClubMember.user_id == user.id
        )
    )
    heir = (
        await session.execute(
            select(CineClubMember)
            .where(CineClubMember.club_id == club_id)
            .order_by(CineClubMember.joined_at)
            .limit(1)
        )
    ).scalar_one_or_none()
    if heir is None:
        club.is_active = False
    elif club.owner_user_id == user.id:
        club.owner_user_id = heir.user_id
        heir.role = "owner"
    # Dormant seasons keep a roster: keep it true for the day duels come back
    for season in (
        await session.execute(
            select(CineClubSeason).where(
                CineClubSeason.club_id == club_id, CineClubSeason.status != "completed"
            )
        )
    ).scalars():
        season.roster_user_ids_json = [
            u for u in (season.roster_user_ids_json or []) if u != str(user.id)
        ]
    await session.commit()
