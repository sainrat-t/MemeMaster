"""Historique de démonstration : huit Tape Reports passés pour un joueur local (jamais en production).

Les scores sortent du vrai moteur, sur des films déjà sortis à la date. Seuls des programmations, des scores et
des semaines publiées sont écrits : ni raretés, ni archives, ni chiffres de films ne changent.
Une semaine reste sans programmation, pour voir ce cas. Tout porte la marque `demo_historique`.

    docker exec mememasters-backend python -m app.db.demo_historique              # refait l'historique
    docker exec mememasters-backend python -m app.db.demo_historique --effacer    # l'enlève
"""

from __future__ import annotations

import argparse
import asyncio
import random
from datetime import datetime, time, timedelta, timezone

from sqlalchemy import delete, select

from app.core.config import get_settings
from app.db.session import AsyncSessionLocal
from app.models.film import Film, FilmWeeklyStat
from app.models.game import UserCard
from app.models.lineup import Lineup, LineupScore, LineupSlot, WeeklyTapeReportRun
from app.models.user import User
from app.services.case_service import load_case_finishes, load_case_tiers
from app.services.lineup_service import (
    build_slot_snapshot,
    snapshot_dict_to_scoring_input,
    wednesday_from_week_key,
)
from app.services.scoring_engine import SlotWeeklyData, score_lineup

MARQUE = "demo_historique"
SEMAINES = [f"2026-W{n}" for n in range(43, 51)]
SANS_PROGRAMMATION = "2026-W46"
RIVAUX = ("lea_cinema", "thibaut_test", "lowres_hero")


async def _effacer(session) -> None:
    lineups = select(LineupScore.lineup_id).where(LineupScore.config_version == MARQUE)
    await session.execute(delete(Lineup).where(Lineup.id.in_(lineups)))
    await session.execute(delete(WeeklyTapeReportRun).where(WeeklyTapeReportRun.published_by == MARQUE))
    await session.flush()


def _chiffres(films: list[Film], base: dict, mercredi, hasard: random.Random) -> dict:
    """Entrées inventées de la semaine : un film en fait de moins en moins avec l'âge."""
    entrees = {}
    for f in films:
        age = max(0, (mercredi - f.release_date).days // 7)
        depart = base.get(f.id) or hasard.randint(2_000, 60_000)
        entrees[f.id] = int(depart * hasard.uniform(0.7, 2.6) * 0.8 ** min(age, 8))
    rangs = {fid: i for i, fid in enumerate(sorted(entrees, key=entrees.get, reverse=True), start=1)}
    return {
        fid: SlotWeeklyData(entrees=n, seances=n // 25, salles=max(20, n // 900), rank=rangs[fid] if rangs[fid] <= 20 else None)
        for fid, n in entrees.items()
    }


async def main(pseudo: str, effacer: bool) -> None:
    if get_settings().APP_ENV != "development":
        raise SystemExit("Données de démonstration : développement seulement.")
    async with AsyncSessionLocal() as session:
        await _effacer(session)
        if effacer:
            await session.commit()
            print("Historique de démonstration enlevé.")
            return
        hasard = random.Random(51)
        joueur = (await session.execute(select(User).where(User.username == pseudo))).scalar_one()
        rivaux = (await session.execute(select(User).where(User.username.in_(RIVAUX)))).scalars().all()
        films = [f for f in (await session.execute(select(Film))).scalars() if f.release_date and f.poster_path]
        par_id = {f.id: f for f in films}
        base: dict = {}
        for st in (await session.execute(select(FilmWeeklyStat).where(FilmWeeklyStat.entrees.is_not(None)))).scalars():
            base[st.film_id] = max(base.get(st.film_id, 0), st.entrees)
        tiers = await load_case_tiers(session)
        boitiers = {f.code: f for f in await load_case_finishes(session)}

        for cle in SEMAINES:
            mercredi = wednesday_from_week_key(cle)
            publie = datetime.combine(mercredi + timedelta(days=7), time(14), tzinfo=timezone.utc)
            sortis = [f for f in films if f.release_date <= mercredi + timedelta(days=6)]
            chiffres = _chiffres(sortis, base, mercredi, hasard)
            run = await session.get(WeeklyTapeReportRun, cle)
            if run is None:
                session.add(
                    WeeklyTapeReportRun(
                        week_key=cle, week_start_date=mercredi, status="published", locked_at=publie - timedelta(days=3),
                        fog_lifted_at=publie - timedelta(days=3), published_at=publie, published_by=MARQUE,
                        metric_used="entrees", config_version=MARQUE,
                    )
                )
            scores: list[LineupScore] = []
            for u in [joueur, *rivaux]:
                deja = await session.scalar(select(Lineup.id).where(Lineup.user_id == u.id, Lineup.week_key == cle))
                if deja or (u.id == joueur.id and cle == SANS_PROGRAMMATION):
                    continue
                cartes: dict = {}
                for c in (
                    await session.execute(select(UserCard).where(UserCard.user_id == u.id, UserCard.is_recycled.is_(False)))
                ).scalars():
                    if c.film_id in chiffres and c.film_id in par_id:
                        cartes.setdefault(c.film_id, c)
                choix = sorted(cartes, key=lambda fid: chiffres[fid].entrees * hasard.uniform(0.2, 1), reverse=True)[:5]
                if not choix:
                    continue
                hasard.shuffle(choix)
                lineup = Lineup(
                    user_id=u.id, week_key=cle, week_start_date=mercredi, status="scored",
                    locked_at=publie - timedelta(days=3), scored_at=publie,
                )
                session.add(lineup)
                await session.flush()
                entrees = []
                for salle, fid in enumerate(choix, start=1):
                    photo = build_slot_snapshot(
                        room_number=salle, card=cartes[fid], film=par_id[fid], short=None, tiers=tiers,
                        finishes_by_code=boitiers, target_week_start=mercredi,
                    )
                    photo["film_status"] = "IN_THEATERS"
                    session.add(
                        LineupSlot(
                            lineup_id=lineup.id, room_number=salle, user_card_id=cartes[fid].id, film_id=fid,
                            video_id=par_id[fid].video_id, snapshot_json=photo,
                        )
                    )
                    entrees.append(snapshot_dict_to_scoring_input(salle, photo, weekly=chiffres[fid]))
                r = score_lineup(entrees, metric_override="entrees", config_version=MARQUE, week_rankings_loaded=True)
                score = LineupScore(
                    lineup_id=lineup.id, user_id=u.id, week_key=cle, metric_used=r.metric_used, config_version=MARQUE,
                    total_chips=r.total_chips, base_multi=r.base_multi, times_multi=r.times_multi, total_multi=r.total_multi,
                    final_score=r.final_score, combos_json=[c.to_dict() for c in r.combos],
                    breakdown_json=r.to_breakdown_dict(), is_published=True, published_at=publie,
                )
                session.add(score)
                scores.append(score)
            scores.sort(key=lambda s: s.final_score, reverse=True)
            for i, s in enumerate(scores, start=1):
                s.rank_position, s.active_players_count, s.percentile_rank = i, len(scores), 100 * i / len(scores)
            mien = next((s.final_score for s in scores if s.user_id == joueur.id), None)
            print(cle, "sans programmation" if mien is None else mien, f"({len(scores)} joueurs)")
        await session.commit()


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--joueur", default="jeanpipou")
    p.add_argument("--effacer", action="store_true")
    a = p.parse_args()
    asyncio.run(main(a.joueur, a.effacer))
