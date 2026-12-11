"""Tests Sprint 7 — Mon Villageois (`avatar_json`, GET/PUT `/api/me/avatar`, exposition Ciné-Club & /@pseudo).

Vérifie :
- Persistance et normalisation sur les 7 espèces joueur gratuites + garde-robe gratuite
- Blocage explicite (422) du panda roux / Boby, de l'uniforme de groom et du calot de groom
- Rejet des espèces hors lancement (renard, oiseau, héron) et des valeurs invalides
- Exposition dans `/api/auth/me`, `/api/cine-club/current` et `/@pseudo` (`/api/showcase/{username}`)
"""

from __future__ import annotations

import pytest
from httpx import AsyncClient


async def _register_user(client: AsyncClient, email: str, username: str) -> dict[str, str]:
    res = await client.post(
        "/api/auth/register",
        json={"email": email, "password": "Password123!", "username": username},
    )
    assert res.status_code == 201, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_avatar_get_put_persistence_and_all_7_species(client: AsyncClient) -> None:
    headers = await _register_user(client, "lou@example.com", "lou_cinema")

    # 1. Initialement null sur /api/me/avatar et /api/auth/me
    r_init = await client.get("/api/me/avatar", headers=headers)
    assert r_init.status_code == 200
    assert r_init.json() == {"avatar": None}

    r_me_init = await client.get("/api/auth/me", headers=headers)
    assert r_me_init.status_code == 200
    assert r_me_init.json()["avatar"] is None

    # 2. Les 7 espèces joueur gratuites + garde-robe gratuite passent
    valid_cases = [
        {"espece": "lapin", "fourrure": 0, "tenue": "ouvreur", "chapeau": "casquette", "accessoire": "popcorn"},
        {"espece": "chat", "fourrure": 3, "tenue": "projectionniste", "chapeau": "beret", "accessoire": "ticket"},
        {"espece": "chien", "fourrure": 2, "tenue": "confiseur", "chapeau": None, "accessoire": "cassette"},
        {"espece": "ours", "fourrure": 1, "tenue": "aucune", "chapeau": None, "accessoire": None},
        {"espece": "mouton", "fourrure": 0, "tenue": "ouvreur", "chapeau": "beret", "accessoire": None},
        {"espece": "souris", "fourrure": 2, "tenue": "confiseur", "chapeau": "casquette", "accessoire": "popcorn"},
        {"espece": "crocodile", "fourrure": 1, "tenue": "projectionniste", "chapeau": None, "accessoire": "ticket"},
    ]
    for cfg in valid_cases:
        r_put = await client.put("/api/me/avatar", json=cfg, headers=headers)
        assert r_put.status_code == 200, f"Échec pour {cfg}: {r_put.text}"
        assert r_put.json() == {"avatar": cfg}

    # 3. Persistance vérifiée sur GET /api/me/avatar et GET /api/auth/me
    expected = valid_cases[-1]
    r_get = await client.get("/api/me/avatar", headers=headers)
    assert r_get.status_code == 200
    assert r_get.json() == {"avatar": expected}

    r_me = await client.get("/api/auth/me", headers=headers)
    assert r_me.status_code == 200
    assert r_me.json()["avatar"] == expected


@pytest.mark.asyncio
async def test_avatar_blocks_boby_red_panda_and_groom_uniform(client: AsyncClient) -> None:
    headers = await _register_user(client, "guard@example.com", "guard_user")

    # Espèce panda roux / Boby strictement bloquée
    for forbidden_species in ("boby", "panda_roux", "red_panda", "panda"):
        res = await client.put(
            "/api/me/avatar",
            json={"espece": forbidden_species, "fourrure": 0, "tenue": "ouvreur"},
            headers=headers,
        )
        assert res.status_code == 422, f"Devrait bloquer {forbidden_species}"
        assert "Boby" in res.json()["detail"]

    # Uniforme de groom strictement bloqué sur toute espèce joueur
    for forbidden_outfit in ("groom", "directeur", "uniforme_groom"):
        res = await client.put(
            "/api/me/avatar",
            json={"espece": "lapin", "fourrure": 0, "tenue": forbidden_outfit},
            headers=headers,
        )
        assert res.status_code == 422, f"Devrait bloquer tenue {forbidden_outfit}"
        assert "Boby" in res.json()["detail"]

    # Calot de groom strictement bloqué
    res_calot = await client.put(
        "/api/me/avatar",
        json={"espece": "chat", "fourrure": 0, "tenue": "ouvreur", "chapeau": "calot"},
        headers=headers,
    )
    assert res_calot.status_code == 422
    assert "Boby" in res_calot.json()["detail"]

    # Espèces hors des 7 gratuites de lancement rejetées (renard, oiseau, héron)
    for non_launch in ("renard", "oiseau", "heron", "licorne"):
        res = await client.put(
            "/api/me/avatar",
            json={"espece": non_launch, "fourrure": 0, "tenue": "ouvreur"},
            headers=headers,
        )
        assert res.status_code == 422, f"Devrait rejeter {non_launch}"

    # Indice de fourrure hors bornes rejeté
    res_fur = await client.put(
        "/api/me/avatar",
        json={"espece": "chien", "fourrure": 9, "tenue": "ouvreur"},
        headers=headers,
    )
    assert res_fur.status_code == 422

    # Aucun avatar corrompu n'a été sauvegardé
    r_check = await client.get("/api/me/avatar", headers=headers)
    assert r_check.status_code == 200
    assert r_check.json() == {"avatar": None}


@pytest.mark.asyncio
async def test_avatar_exposed_in_cine_club_and_public_showcase(client: AsyncClient) -> None:
    headers_a = await _register_user(client, "alice_vil@example.com", "alice_vil")
    headers_b = await _register_user(client, "bob_vil@example.com", "bob_vil")

    avatar_a = {
        "espece": "lapin",
        "fourrure": 1,
        "tenue": "ouvreur",
        "chapeau": "beret",
        "accessoire": "popcorn",
    }
    avatar_b = {
        "espece": "ours",
        "fourrure": 2,
        "tenue": "confiseur",
        "chapeau": "casquette",
        "accessoire": "ticket",
    }

    assert (await client.put("/api/me/avatar", json=avatar_a, headers=headers_a)).status_code == 200
    assert (await client.put("/api/me/avatar", json=avatar_b, headers=headers_b)).status_code == 200

    # Exposition dans la vitrine publique /@pseudo et /api/showcase/{username}
    r_show_a = await client.get("/api/showcase/alice_vil")
    assert r_show_a.status_code == 200, r_show_a.text
    assert r_show_a.json()["avatar"] == avatar_a

    r_at_b = await client.get("/@bob_vil")
    assert r_at_b.status_code == 200, r_at_b.text
    assert r_at_b.json()["avatar"] == avatar_b

    # Exposition dans le Ciné-Club
    r_create = await client.post("/api/cine-club", json={"name": "Les Villageois"}, headers=headers_a)
    assert r_create.status_code == 201, r_create.text
    invite_code = r_create.json()["invite_code"]

    r_join = await client.post("/api/cine-club/join", json={"invite_code": invite_code}, headers=headers_b)
    assert r_join.status_code == 200, r_join.text

    r_club = await client.get("/api/cine-club/current", headers=headers_a)
    assert r_club.status_code == 200, r_club.text
    standings = r_club.json()["standings"]
    by_handle = {row["handle"]: row for row in standings}
    assert by_handle["alice_vil"]["avatar"] == avatar_a
    assert by_handle["bob_vil"]["avatar"] == avatar_b
