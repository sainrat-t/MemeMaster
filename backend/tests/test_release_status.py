"""Étiquette orange et rayon : la date de sortie décide, pas le statut resté `UPCOMING`."""

from __future__ import annotations

from datetime import date, timedelta

import pytest
from sqlalchemy import select

from app.models.catalog import ShortCatalog
from app.models.film import Film
from app.models.user import User
from app.services.booster_service import open_booster_atomic
from app.services.film_pool_service import sync_film_to_short_catalog
from app.services.inventory_service import list_user_inventory
from app.services.release_status import (
    displayed_status_and_week,
    is_before_release,
    paris_today,
)

MERCREDI = date(2026, 12, 23)


@pytest.mark.parametrize(
    ("statut", "sortie", "jour", "attendu"),
    [
        ("UPCOMING", MERCREDI, date(2026, 12, 22), True),
        ("UPCOMING", MERCREDI, MERCREDI, False),
        ("UPCOMING", MERCREDI, date(2026, 12, 28), False),
        ("IN_THEATERS", MERCREDI, date(2026, 12, 22), True),
        ("UPCOMING", None, MERCREDI, True),
        ("IN_THEATERS", None, MERCREDI, False),
    ],
)
def test_is_before_release(statut, sortie, jour, attendu) -> None:
    assert is_before_release(statut, sortie, jour) is attendu


def test_displayed_status_and_week() -> None:
    assert displayed_status_and_week("UPCOMING", 0, MERCREDI, date(2026, 12, 22)) == ("UPCOMING", 0)
    assert displayed_status_and_week("UPCOMING", 0, MERCREDI, MERCREDI) == ("IN_THEATERS", 1)
    assert displayed_status_and_week("UPCOMING", 0, MERCREDI, date(2026, 12, 30)) == ("IN_THEATERS", 2)
    assert displayed_status_and_week("POSTPONED", 0, MERCREDI, date(2026, 12, 30)) == ("POSTPONED", 0)
    assert displayed_status_and_week("ARCHIVED", 5, MERCREDI, date(2027, 2, 1)) == ("ARCHIVED", 5)


@pytest.mark.asyncio
@pytest.mark.parametrize(("decalage", "avant_sortie"), [(-5, False), (0, False), (2, True)])
async def test_pack_and_videotheque_follow_release_date(session_factory, decalage, avant_sortie) -> None:
    """Pool entier resté `UPCOMING` : le tirage et la Vidéothèque suivent la date de sortie."""
    sortie = paris_today() + timedelta(days=decalage)
    async with session_factory() as db:
        for i in range(30):
            rarete = ("common", "uncommon", "rare", "epic", "legendary")[i % 5]
            film = Film(
                tmdb_id=990000 + i,
                video_id=f"film_{990000 + i}",
                title=f"Film {i}",
                status="UPCOMING",
                week_number=0,
                current_rarity=rarete,
                initial_rarity=rarete,
                release_date=sortie,
                effective_release_date=sortie,
                genres_json=["DRA"],
            )
            db.add(film)
            await db.flush()
            await sync_film_to_short_catalog(db, film)
        user = User(is_guest=True, shards_balance=1000, booster_charges=2, tutorial_completed=True)
        db.add(user)
        await db.commit()
        uid = user.id

    async with session_factory() as db:
        ouverture = await open_booster_atomic(db, user_id=uid, payment_mode="shards", rng_seed=7)
        tirees = [c for c in ouverture.cards if c.video_id.startswith("film_99")]
        assert tirees
        assert {c.pulled_before_release for c in tirees} == {avant_sortie}

        rangees = [c for c in await list_user_inventory(db, uid) if c.video_id.startswith("film_99")]
        statut, semaine = ("UPCOMING", 0) if avant_sortie else ("IN_THEATERS", 1)
        assert {(c.short.film_status, c.short.week_number) for c in rangees} == {(statut, semaine)}
        # Le statut stocké, que lit le back-office, n'est pas modifié.
        miroirs = (await db.execute(select(Film.status).where(Film.tmdb_id >= 990000))).scalars().all()
        assert set(miroirs) == {"UPCOMING"}
        assert (await db.get(ShortCatalog, "film_990000")) is not None
