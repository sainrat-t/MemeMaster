"""Sprint 1 integration tests for EPIC-01 (Phase 1 Pool, TMDB, CSV/TSV, Audit) & EPIC-02 (E2-S5/S6)."""

from __future__ import annotations

import random
import uuid
from datetime import date, datetime, timedelta, timezone

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

import app.core.constants as constants_mod
from app.core.constants import FilmStatus, HoloVariant, Rarity
from app.models.film import AdminAuditLog, CardSticker, CaseFinish, Film, ShardLedger
from app.models.game import UserCard
from app.models.user import User
from app.services.booster_service import open_booster_atomic
from app.services.case_service import (
    compute_effective_case_distribution,
    load_case_finishes,
    load_case_tiers,
)
from app.services.film_pool_service import import_csv_or_tsv, import_film_from_tmdb
from app.services.tmdb_service import compute_mdblist_critic_score, extract_tmdb_traits


def _sample_tmdb_payload(tmdb_id: int, title: str, *, release_date: str = "2026-12-09", cert: str | None = "12") -> dict:
    return {
        "id": tmdb_id,
        "title": title,
        "original_title": f"{title} Orig",
        "tagline": "Une accroche française mémorable.",
        "poster_path": "/default_en.jpg",
        "origin_country": ["FR", "BE"],
        "original_language": "fr",
        "runtime": 118,
        "popularity": 84.5,
        "vote_average": 7.6,
        "release_date": release_date,
        "genres": [
            {"id": 18, "name": "Drame"},
            {"id": 53, "name": "Thriller"},
            {"id": 35, "name": "Comédie"},
        ],
        "credits": {
            "cast": [
                {"name": "Acteur Quatre", "order": 3},
                {"name": "Pierre Niney", "order": 0},
                {"name": "Adèle Exarchopoulos", "order": 1},
                {"name": "François Civil", "order": 2},
            ],
            "crew": [
                {"name": "Directeur Photo", "job": "Director of Photography"},
                {"name": "Justine Triet", "job": "Director"},
                {"name": "Arthur Harari", "job": "Director"},
            ],
        },
        "release_dates": {
            "results": [
                {
                    "iso_3166_1": "FR",
                    "release_dates": [
                        {
                            "certification": cert or "",
                            "release_date": f"{release_date}T00:00:00.000Z",
                            "type": 3,
                        }
                    ],
                }
            ]
        },
        "images": {
            "posters": [
                {"iso_639_1": "en", "file_path": "/en_poster.jpg", "vote_count": 50, "vote_average": 8.0},
                {"iso_639_1": "fr", "file_path": "/fr_poster.jpg", "vote_count": 12, "vote_average": 7.5},
            ]
        },
        "videos": {
            "results": [
                {"site": "YouTube", "key": "enTrail123", "iso_639_1": "en", "type": "Trailer", "official": True},
                {"site": "YouTube", "key": "frTrail999", "iso_639_1": "fr", "type": "Trailer", "official": True},
            ]
        },
    }


def test_tmdb_trait_extraction_strictly_enforces_m2_3() -> None:
    """E1-M3: FR poster priority, 1 country, 2 genres, 3 cast, all directors, visa never default TP."""
    traits = extract_tmdb_traits(_sample_tmdb_payload(693134, "Anatomie Test", cert=None))
    assert traits.poster_path == "https://image.tmdb.org/t/p/w500/fr_poster.jpg"
    assert traits.origin_country == "FR"  # 1 country only (not FR/BE)
    assert traits.genres == ["DRA", "THR"]  # 2 first genres only
    assert traits.cast == ["Pierre Niney", "Adèle Exarchopoulos", "François Civil"]  # top 3 sorted by order
    assert traits.directors == ["Justine Triet", "Arthur Harari"]  # ALL directors
    assert traits.certification_fr is None  # NEVER defaults to TP when missing!
    assert traits.tagline == "Une accroche française mémorable."
    assert traits.trailer_youtube_key == "frTrail999"

    traits_12 = extract_tmdb_traits(_sample_tmdb_payload(693135, "Film -12", cert="12"))
    assert traits_12.certification_fr == "-12"

    # MDBList critic score averaged ONLY over present sources (M§2.4)
    score = compute_mdblist_critic_score(
        {
            "ratings": [
                {"source": "letterboxd", "value": 4.0},  # 80
                {"source": "tmdb", "value": 7.6},  # 76
                # Rotten Tomatoes absent -> must NOT penalize!
            ]
        }
    )
    assert score == 78


def test_holo_eligible_rarities_removed() -> None:
    """E2-S5: HOLO_ELIGIBLE_RARITIES must no longer exist in constants."""
    assert not hasattr(constants_mod, "HOLO_ELIGIBLE_RARITIES")


@pytest.mark.asyncio
async def test_admin_pool_workflow_frozen_traits_csv_audit_and_post_pub(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
    admin_headers: dict[str, str],
) -> None:
    """E1-M3/M4/M5: import, frozen trait immutability, POSTPONED date update, weekly stats, CSV/TSV & audit logs."""
    async with session_factory() as db:
        film, created = await import_film_from_tmdb(
            db,
            tmdb_id=900101,
            actor="thibaut",
            rarity="epic",
            release_copies=420,
            critic_score=82,
            film_status="UPCOMING",
            tmdb_payload=_sample_tmdb_payload(900101, "Le Grand Test", release_date="2026-12-16"),
            fetch_mdblist=False,
        )
        assert created is True
        film_id = str(film.id)
        await db.commit()

    # 1. Attempting to edit frozen traits (e.g. cast / directors) via PATCH must be rejected (400)
    bad_patch = await client.patch(
        f"/api/admin/pool/films/{film_id}",
        headers=admin_headers,
        json={"cast": ["Faute De Frappe"], "current_rarity": "legendary"},
    )
    assert bad_patch.status_code == 400

    # 2. Valid pool update: postpone release date (updates date on orange tag, no REPORTÉ sticker)
    patch_ok = await client.patch(
        f"/api/admin/pool/films/{film_id}",
        headers=admin_headers,
        json={
            "status": "POSTPONED",
            "effective_release_date": "2027-01-13",
            "current_rarity": "legendary",
            "notes": "Décalé d'un mois",
        },
    )
    assert patch_ok.status_code == 200
    body = patch_ok.json()
    assert body["status"] == "POSTPONED"
    assert body["effective_release_date"] == "2027-01-13"
    assert body["current_rarity"] == "legendary"
    assert body["cast"] == ["Pierre Niney", "Adèle Exarchopoulos", "François Civil"]

    # 3. Wednesday weekly stats batch save + session duration tracking
    ws_resp = await client.post(
        "/api/admin/pool/weekly-stats",
        headers=admin_headers,
        json={
            "week_key": "2026-W50",
            "week_start_date": "2026-12-09",
            "session_duration_seconds": 95,
            "rows": [
                {"tmdb_id": 900101, "entrees": 210000, "rank": 2, "salles": 420, "critic_score": 84}
            ],
        },
    )
    assert ws_resp.status_code == 200
    assert ws_resp.json()["created"] == 1
    assert ws_resp.json()["needs_recalc"] is False

    # 4. Explicit publication of week 2026-W50
    pub_resp = await client.post(
        "/api/admin/pool/weeks/2026-W50/publish",
        headers=admin_headers,
        json={"is_recalc": False},
    )
    assert pub_resp.status_code == 200
    assert pub_resp.json()["published_films"] == 1
    assert pub_resp.json()["top20_count"] == 1

    # 5. Post-publication correction via TSV import -> flagged after_publication=True & needs_recalc=True!
    tsv_text = "tmdb_id\tentrees\trank\tsalles\n900101\t245000\t1\t425\n"
    tsv_resp = await client.post(
        "/api/admin/pool/import-table",
        headers=admin_headers,
        json={"mode": "weekly", "week_key": "2026-W50", "raw_text": tsv_text, "session_duration_seconds": 30},
    )
    assert tsv_resp.status_code == 200
    assert tsv_resp.json()["post_publication_edits"] == 1
    assert tsv_resp.json()["needs_recalc"] is True

    # 6. Summary & audit logs reflect post-publication correction & session timing
    summary = await client.get("/api/admin/pool/summary", headers=admin_headers)
    assert summary.status_code == 200
    assert summary.json()["post_publication_corrections_count"] >= 1
    assert summary.json()["avg_entry_session_seconds"] is not None

    audit = await client.get("/api/admin/pool/audit-logs?after_publication=true", headers=admin_headers)
    assert audit.status_code == 200
    assert len(audit.json()) >= 1

    # 7. Delete unowned film & bulk-delete < 60 min non-films
    async with session_factory() as db:
        short_payload = _sample_tmdb_payload(900102, "Court Métrage Test")
        short_payload["runtime"] = 22
        await import_film_from_tmdb(
            db,
            tmdb_id=900102,
            actor="thibaut",
            rarity="common",
            tmdb_payload=short_payload,
            fetch_mdblist=False,
        )
        await db.commit()

    bulk_del = await client.post(
        "/api/admin/pool/films/bulk-delete",
        headers=admin_headers,
        json={"under_60_min": True},
    )
    assert bulk_del.status_code == 200
    assert bulk_del.json()["deleted_count"] == 1
    assert bulk_del.json()["deleted_titles"] == ["Court Métrage Test"]

    del_ok = await client.delete(f"/api/admin/pool/films/{film_id}", headers=admin_headers)
    assert del_ok.status_code == 200
    assert del_ok.json()["deleted"] is True


@pytest.mark.asyncio
async def test_case_tiers_rejects_above_4_and_event_finish_draws_from_tier_budget(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
    admin_headers: dict[str, str],
) -> None:
    """E2-S5: no tier > 4 allowed; adding an event finish draws from parent tier budget without code."""
    # Attempting to create a finish at tier 5 must be rejected (422)
    bad = await client.post(
        "/api/admin/cases/finishes",
        headers=admin_headers,
        json={
            "code": "ultra_tier5",
            "tier": 5,
            "display_name": "Illegal Tier 5",
            "visual_code": "glitch",
            "drop_rate": 0.001,
        },
    )
    assert bad.status_code == 422

    # Adding a Tier 2 event finish ("halloween" at 0.005) draws from Prismatique's 0.02 budget -> 0.015
    ok = await client.post(
        "/api/admin/cases/finishes",
        headers=admin_headers,
        json={
            "code": "halloween",
            "tier": 2,
            "display_name": "Halloween",
            "visual_code": "halloween",
            "drop_rate": 0.005,
            "is_active": True,
            "is_default_for_tier": False,
        },
    )
    assert ok.status_code == 201

    async with session_factory() as db:
        tiers = await load_case_tiers(db)
        finishes = await load_case_finishes(db)
        dist = dict((spec.code, prob) for spec, prob in compute_effective_case_distribution(tiers, finishes))
        assert abs(dist["halloween"] - 0.005) < 1e-6
        assert abs(dist["holo_prismatic"] - 0.015) < 1e-6
        assert abs((dist["halloween"] + dist["holo_prismatic"]) - 0.02) < 1e-6
        assert abs(sum(dist.values()) - 1.0) < 1e-6


@pytest.mark.asyncio
async def test_dynamic_rules_entrees_vs_seances_top5_lock_and_shard_ledger(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
    admin_headers: dict[str, str],
) -> None:
    """E2-S6 & PLAN_FRONT §6: rules switch dynamically entrees<->seances, Top 5 lock blocks recycle, shard_ledger logs pack & recyclage."""
    # Default weekly_metric = "entrees" -> prime_time & prolongation mention "entrées"
    st_entrees = await client.get("/api/boosters/stickers")
    assert st_entrees.status_code == 200
    by_code_e = {s["code"]: s for s in st_entrees.json()}
    assert "800 entrées par salle" in by_code_e["prime_time"]["rule_text"]
    assert "plus d'entrées" in by_code_e["prolongation"]["rule_text"]

    # Switch weekly_metric in game_config to "seances" (zero code change!)
    upd = await client.put(
        "/api/admin/config/weekly_metric",
        headers=admin_headers,
        json={"value_json": {"metric": "seances"}},
    )
    assert upd.status_code == 200

    st_seances = await client.get("/api/boosters/stickers")
    assert st_seances.status_code == 200
    by_code_s = {s["code"]: s for s in st_seances.json()}
    assert "4,5 séances par salle et par jour" in by_code_s["prime_time"]["rule_text"]
    assert "plus de séances" in by_code_s["prolongation"]["rule_text"]

    # Test shard_ledger on pack purchase in Bobines + recycle + Top 5 lock protection
    guest = await client.post("/api/auth/guest")
    uid = uuid.UUID(guest.json()["user"]["id"])
    headers = {"Authorization": f"Bearer {guest.json()['access_token']}"}

    async with session_factory() as db:
        u = await db.get(User, uid)
        assert u is not None
        u.shards_balance = 500
        u.tutorial_completed = True
        u.bonus_boosters = 0
        await db.commit()

    pack_resp = await client.post(
        "/api/boosters/open",
        headers=headers,
        json={"booster_type": "global", "payment_mode": "shards"},
    )
    assert pack_resp.status_code == 200
    cards = pack_resp.json()["cards"]
    assert len(cards) == 5
    # Verify Impact fields present on every card
    assert cards[0]["case_impact"] is not None
    assert cards[0]["weekly_metric"] == "seances"

    card0_id = uuid.UUID(cards[0]["id"])
    card1_id = uuid.UUID(cards[1]["id"])

    # Lock card0 in Mon Top 5 en salle -> recycle must return 409!
    async with session_factory() as db:
        c0 = await db.get(UserCard, card0_id)
        assert c0 is not None
        c0.locked_in_top5_week = "2026-W50"
        await db.commit()

    rec_locked = await client.post(f"/api/cards/{card0_id}/recycle", headers=headers)
    assert rec_locked.status_code == 409

    # Recycle unlocked card1 -> succeeds and writes shard_ledger motif="recyclage"
    rec_ok = await client.post(f"/api/cards/{card1_id}/recycle", headers=headers)
    assert rec_ok.status_code == 200

    async with session_factory() as db:
        ledger_rows = (
            await db.execute(
                select(ShardLedger)
                .where(ShardLedger.user_id == uid)
                .order_by(ShardLedger.created_at.asc())
            )
        ).scalars().all()
        motifs = [r.motif for r in ledger_rows]
        assert "pack" in motifs
        assert "recyclage" in motifs
        pack_entry = next(r for r in ledger_rows if r.motif == "pack")
        assert pack_entry.delta == -250
