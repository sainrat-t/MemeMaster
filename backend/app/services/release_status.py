"""Sortie d'un film lue sur sa date, pas sur son seul statut.

`Film.status` ne passe de `UPCOMING` à `IN_THEATERS` que lorsque la maintenance tourne.
Entre la sortie et ce passage, l'étiquette orange et le rayon se calculent donc ici.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any
from zoneinfo import ZoneInfo

from app.core.constants import FilmStatus

PARIS_TZ = ZoneInfo("Europe/Paris")


def paris_today() -> date:
    return datetime.now(PARIS_TZ).date()


def parse_iso_date(value: Any) -> date | None:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


def is_before_release(film_status: str | None, release: date | None, today: date) -> bool:
    """Vrai si le film n'est pas encore sorti. Sans date connue, seul le statut tranche."""
    if release is not None:
        return today < release
    return str(film_status or "").upper() == FilmStatus.UPCOMING.value


def displayed_status_and_week(
    film_status: str | None,
    week_number: int | None,
    release: date | None,
    today: date,
) -> tuple[str | None, int | None]:
    """Un film `UPCOMING` dont la date est passée s'affiche en salle, à sa vraie semaine."""
    if (
        str(film_status or "").upper() == FilmStatus.UPCOMING.value
        and release is not None
        and release <= today
    ):
        return FilmStatus.IN_THEATERS.value, (today - release).days // 7 + 1
    return film_status, week_number
