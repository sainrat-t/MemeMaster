"""Un film archivé joue sa DERNIÈRE SÉANCE dans un seul Tape Report (M§15)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import FilmStatus
from app.models.film import FilmWeeklyStat
from app.models.lineup import WeeklyTapeReportRun
from app.services.cinema_tape_report_service import preview_staged_tape_report, publish_cinema_tape_report
from app.services.lineup_service import wednesday_from_week_key
from tests.test_sprint2_weekly_loop import _seed_film

DEBUT = datetime(2027, 1, 6, 15, tzinfo=timezone.utc)
S1, S2, S3, S4 = "2027-W01", "2027-W02", "2027-W03", "2027-W04"


@pytest.mark.asyncio
async def test_un_archivage_ne_revient_pas_chaque_semaine(db_session: AsyncSession) -> None:
    affiche = await _seed_film(db_session, tmdb_id=97001, title="À l’affiche")
    ancien = await _seed_film(db_session, tmdb_id=97002, title="Ancien", status=FilmStatus.ARCHIVED.value)
    ancien.archived_at = DEBUT - timedelta(days=1)
    recent = await _seed_film(db_session, tmdb_id=97003, title="Récent")
    for cle in (S1, S2, S3, S4):
        db_session.add(
            FilmWeeklyStat(film_id=affiche.id, week_key=cle, week_start_date=wednesday_from_week_key(cle), entrees=1000, rank=1)
        )
    await db_session.flush()

    async def publier(cle: str, semaine: int, recalc: bool = False) -> list[str]:
        res = await publish_cinema_tape_report(
            db_session, week_key=cle, actor="test", is_recalc=recalc, now=DEBUT + timedelta(weeks=semaine)
        )
        await db_session.flush()
        return [a["title"] for a in res["archives"]]

    assert await publier(S1, 0) == ["Ancien"]

    # Archivé entre deux rapports : un recalcul de l'ancien ne lui vole pas sa nouvelle
    recent.status, recent.archived_at = FilmStatus.ARCHIVED.value, DEBUT + timedelta(days=2)
    await db_session.flush()
    assert await publier(S1, 0, recalc=True) == ["Ancien"]
    assert [f["title"] for f in (await preview_staged_tape_report(db_session, week_key=S2))["archived_films"]] == ["Récent"]
    assert await publier(S2, 1) == ["Récent"]
    assert await publier(S3, 2) == []

    # Un film ressorti puis archivé à nouveau redevient une nouvelle
    ancien.archived_at = DEBUT + timedelta(weeks=2, days=2)
    await db_session.flush()
    assert await publier(S4, 3) == ["Ancien"]

    # Les rapports passés n'ont pas bougé
    assert [a["title"] for a in (await db_session.get(WeeklyTapeReportRun, S1)).archives_json] == ["Ancien"]
