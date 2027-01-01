"""Rapport de démonstration : un Tape Report S51 complet pour un joueur local (jamais en production).

Passe par le vrai circuit (verrouillage, moteur de score, publication) : tout ce que l'écran affiche
vient du serveur. Les cassettes ajoutées portent `acquisition_source = 'demo_tape_report'`.

    docker exec mememasters-backend python -m app.db.demo_tape_report              # crée, puis « non lu »
    docker exec mememasters-backend python -m app.db.demo_tape_report --rejouer    # remet seulement « non lu »
"""

from __future__ import annotations

import argparse
import asyncio
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select

from app.core.config import get_settings
from app.db.session import AsyncSessionLocal
from app.models.cine_club import CineClubMember
from app.models.film import CardSticker, Film, FilmWeeklyStat
from app.models.game import UserCard
from app.models.lineup import Lineup, LineupSlot, WeeklyTapeReportRun
from app.models.user import User
from app.services.cinema_tape_report_service import publish_cinema_tape_report
from app.services.lineup_service import (
    lock_week_lineups,
    prev_cinema_week_key,
    wednesday_from_week_key,
)

SEMAINE = "2026-W51"
SOURCE = "demo_tape_report"

ASTERIX, BILLIE, CHAT = "film_1084728", "film_1538497", "film_1117898"
LUCY, LEO, BEHEMOTH = "film_1217954", "film_677558", "film_1452168"
BARCA, CLAUDE, CAMEMBERT = "film_1670376", "film_1568223", "film_1613021"
MOULIN, VIOLENT, TIGER = "film_1437925", "film_1078446", "film_1381273"
LOUVE = "film_1782593"

# (film, rareté au tirage, boîtier, stickers) ; un sticker peut porter un acteur
Cassette = tuple[str, str, str, list[tuple[str, str | None]]]

PROGRAMMATION: list[Cassette] = [
    (LEO, "uncommon", "holo_prismatic", [("premiere_seance", None)]),
    (LUCY, "epic", "holo_gold", [("marquee_cameo", "Christian Clavier"), ("echo", None)]),
    (CHAT, "rare", "holo_foil", [("outsider", None)]),  # pari raté : tirée Rare
    (ASTERIX, "mythic", "none", [("file_attente", None), ("ticket_stub", None)]),
    (BILLIE, "mythic", "holo_glitch", [("llama", None)]),
]

RIVAUX: dict[str, list[Cassette]] = {
    "lea_cinema": [
        (ASTERIX, "mythic", "holo_foil", [("copie_zero", None)]),
        (BILLIE, "mythic", "holo_gold", [("file_attente", None)]),
        (BARCA, "legendary", "none", []),
        (CLAUDE, "epic", "holo_prismatic", [("ticket_stub", None)]),
        (LUCY, "epic", "none", []),
    ],
    "thibaut_test": [
        (BILLIE, "mythic", "none", []),
        (VIOLENT, "epic", "holo_foil", []),
        (BARCA, "legendary", "none", [("ticket_stub", None)]),
        (TIGER, "epic", "none", []),
        (CAMEMBERT, "epic", "none", []),
    ],
    "lowres_hero": [
        (MOULIN, "legendary", "none", []),
        (CAMEMBERT, "epic", "none", []),
        (CLAUDE, "epic", "none", []),
        (LUCY, "epic", "holo_foil", []),
        (BEHEMOTH, "uncommon", "none", [("ventre_mou", None)]),
    ],
}

# Chiffres inventés de la semaine : (entrées, salles, rang)
CHIFFRES: dict[str, tuple[int, int, int | None]] = {
    ASTERIX: (642_300, 812, 1),
    BILLIE: (431_800, 655, 2),
    CHAT: (312_450, 540, 3),
    LEO: (148_900, 402, 9),
    BEHEMOTH: (71_200, 184, 14),
    LUCY: (22_640, 96, None),
}


async def _ajouter_cassettes(session, user: User, cassettes: list[Cassette], avant: datetime):
    cartes = []
    for video_id, rarete, boitier, stickers in cassettes:
        film = (await session.execute(select(Film).where(Film.video_id == video_id))).scalar_one()
        places = [(98, 808), (150, 113), (131, 1027)]
        carte = UserCard(
            user_id=user.id,
            video_id=video_id,
            film_id=film.id,
            rarity_at_pull=rarete,
            case_finish_code=boitier,
            acquisition_source=SOURCE,
            pulled_at=avant,
            stickers_json=[
                {
                    "id": code, "x": places[i][0], "y": places[i][1], "rot": 0, "scale": 1,
                    **({"actor_name": acteur} if acteur else {}),
                }
                for i, (code, acteur) in enumerate(stickers)
            ],
        )
        carte.card_stickers = [
            CardSticker(
                sticker_code=code, slot_index=i, zone="front", x=places[i][0], y=places[i][1], actor_name=acteur
            )
            for i, (code, acteur) in enumerate(stickers)
        ]
        session.add(carte)
        await session.flush()
        cartes.append((carte, film))
    return cartes


async def _programmer(session, user: User, cartes) -> None:
    lineup = (
        await session.execute(select(Lineup).where(Lineup.user_id == user.id, Lineup.week_key == SEMAINE))
    ).scalar_one_or_none()
    if lineup is None:
        lineup = Lineup(
            user_id=user.id, week_key=SEMAINE, week_start_date=wednesday_from_week_key(SEMAINE), status="draft"
        )
        session.add(lineup)
        await session.flush()
    await session.execute(delete(LineupSlot).where(LineupSlot.lineup_id == lineup.id))
    for salle, (carte, film) in enumerate(cartes, start=1):
        session.add(
            LineupSlot(
                lineup_id=lineup.id, room_number=salle, user_card_id=carte.id, film_id=film.id, video_id=film.video_id
            )
        )
    await session.flush()


async def _saisir_chiffres(session) -> None:
    precedente, _ = prev_cinema_week_key(SEMAINE)
    films = {f.id: f for f in (await session.execute(select(Film))).scalars()}
    par_video = {f.video_id: f for f in films.values()}
    lignes = {par_video[v].id: c for v, c in CHIFFRES.items()}
    pris = {c[2] for c in CHIFFRES.values()}
    libres = [r for r in range(1, 21) if r not in pris]
    # Le reste du classement : la semaine d'avant, avec une baisse d'un tiers
    anciens = (
        await session.execute(
            select(FilmWeeklyStat)
            .where(FilmWeeklyStat.week_key == precedente, FilmWeeklyStat.entrees.is_not(None))
            .order_by(FilmWeeklyStat.entrees.desc())
        )
    ).scalars()
    for st in anciens:
        if st.film_id not in lignes:
            rang = libres.pop(0) if libres else None
            lignes[st.film_id] = (int(st.entrees * 0.66), st.salles or 80, rang)
    for film_id, (entrees, salles, rang) in lignes.items():
        session.add(
            FilmWeeklyStat(
                film_id=film_id, week_key=SEMAINE, week_start_date=wednesday_from_week_key(SEMAINE),
                entrees=entrees, seances=entrees // 25, salles=salles, rank=rang, source="manual",
            )
        )


async def main(pseudo: str, rejouer: bool) -> None:
    if get_settings().APP_ENV != "development":
        raise SystemExit("Données de démonstration : développement seulement.")
    async with AsyncSessionLocal() as session:
        joueur = (await session.execute(select(User).where(User.username == pseudo))).scalar_one()
        run = await session.get(WeeklyTapeReportRun, SEMAINE)
        if not rejouer and run is not None:
            print(f"{SEMAINE} existe déjà : je le remets seulement en « non lu ».")
        if not rejouer and run is None:
            maintenant = datetime.now(timezone.utc)
            verrou = maintenant - timedelta(days=3)
            await _programmer(session, joueur, await _ajouter_cassettes(session, joueur, PROGRAMMATION, verrou))
            club = (
                await session.execute(select(CineClubMember.club_id).where(CineClubMember.user_id == joueur.id))
            ).scalars().first()
            for nom, cassettes in RIVAUX.items():
                rival = (await session.execute(select(User).where(User.username == nom))).scalar_one()
                await _programmer(session, rival, await _ajouter_cassettes(session, rival, cassettes, verrou))
                if club:
                    session.add(CineClubMember(club_id=club, user_id=rival.id))
            louve = (await session.execute(select(Film).where(Film.video_id == LOUVE))).scalar_one()
            louve.status, louve.archived_at = "ARCHIVED", maintenant
            # Programmations verrouillées sans rapport ouvert (anciens essais) : le verrouillage les reprend
            for l in (
                await session.execute(select(Lineup).where(Lineup.week_key == SEMAINE, Lineup.status == "locked"))
            ).scalars():
                l.status = "draft"
            await _saisir_chiffres(session)
            await session.flush()
            session.expire_all()
            await lock_week_lineups(session, week_key=SEMAINE, actor=SOURCE, lift_fog_immediately=True, now=verrou)
            res = await publish_cinema_tape_report(session, week_key=SEMAINE, actor=SOURCE, now=maintenant)
            print({k: res[k] for k in ("scored_lineups", "top20_count", "metric_used")})
            print("montées :", [(u["title"], u["old_rarity"], u["new_rarity"]) for u in res["upgrades"]])
            print("archives :", [a["title"] for a in res["archives"]])
            run = await session.get(WeeklyTapeReportRun, SEMAINE)
        if run is None or run.published_at is None:
            raise SystemExit(f"{SEMAINE} n'est pas publié.")
        joueur = (await session.execute(select(User).where(User.username == pseudo))).scalar_one()
        joueur.last_tape_report_seen_at = run.published_at - timedelta(minutes=1)
        await session.commit()
        print(f"Tape Report {SEMAINE} non lu pour @{pseudo}.")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--joueur", default="jeanpipou")
    p.add_argument("--rejouer", action="store_true")
    a = p.parse_args()
    asyncio.run(main(a.joueur, a.rejouer))
