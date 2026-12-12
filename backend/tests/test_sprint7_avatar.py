"""Tests — Personnage animal (`avatar_json`, GET/PUT `/api/me/avatar`, exposition Ciné-Club & /@pseudo).

Vérifie :
- Persistance et normalisation sur les 10 espèces animales jouables (dont renard, oiseau, héron)
- Verrouillage définitif de l'espèce et de la couleur après le 1er choix (tenue/chapeau/accessoire modifiables)
- Blocage explicite (422) du panda roux / Boby, de l'uniforme de groom et du calot de groom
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
async def test_avatar_get_put_persistence_all_10_species_and_identity_lock(client: AsyncClient) -> None:
    # Les 10 espèces animales jouables sont toutes disponibles au premier choix
    all_10_cases = [
        {"espece": "lapin", "fourrure": 0, "tenue": "ouvreur", "chapeau": "casquette", "accessoire": "popcorn"},
        {"espece": "chat", "fourrure": 3, "tenue": "projectionniste", "chapeau": "beret", "accessoire": "ticket"},
        {"espece": "chien", "fourrure": 2, "tenue": "confiseur", "chapeau": None, "accessoire": "cassette"},
        {"espece": "ours", "fourrure": 1, "tenue": "aucune", "chapeau": None, "accessoire": None},
        {"espece": "renard", "fourrure": 2, "tenue": "ouvreur", "chapeau": "beret", "accessoire": "ticket"},
        {"espece": "mouton", "fourrure": 0, "tenue": "ouvreur", "chapeau": "beret", "accessoire": None},
        {"espece": "souris", "fourrure": 2, "tenue": "confiseur", "chapeau": "casquette", "accessoire": "popcorn"},
        {"espece": "crocodile", "fourrure": 1, "tenue": "projectionniste", "chapeau": None, "accessoire": "ticket"},
        {"espece": "oiseau", "fourrure": 3, "tenue": "confiseur", "chapeau": "casquette", "accessoire": "popcorn"},
        {"espece": "heron", "fourrure": 2, "tenue": "projectionniste", "chapeau": "beret", "accessoire": "cassette"},
    ]

    for idx, cfg in enumerate(all_10_cases):
        headers = await _register_user(client, f"animal_{idx}@example.com", f"animal_u{idx}")

        r_init = await client.get("/api/me/avatar", headers=headers)
        assert r_init.status_code == 200
        assert r_init.json() == {"avatar": None}

        r_put = await client.put("/api/me/avatar", json=cfg, headers=headers)
        assert r_put.status_code == 200, f"Échec pour {cfg}: {r_put.text}"
        assert r_put.json() == {"avatar": cfg}

    # Test du verrouillage espèce + couleur sur un joueur (renard / fourrure 1)
    headers_lock = await _register_user(client, "lock_fox@example.com", "lock_fox")
    initial = {
        "espece": "renard",
        "fourrure": 1,
        "tenue": "ouvreur",
        "chapeau": None,
        "accessoire": None,
    }
    assert (await client.put("/api/me/avatar", json=initial, headers=headers_lock)).status_code == 200

    # Changer uniquement tenue / chapeau / accessoire fonctionne (avec ou sans espece/fourrure)
    wardrobe_update = {
        "tenue": "projectionniste",
        "chapeau": "beret",
        "accessoire": "cassette",
    }
    r_wardrobe = await client.put("/api/me/avatar", json=wardrobe_update, headers=headers_lock)
    assert r_wardrobe.status_code == 200, r_wardrobe.text
    expected_after = {
        "espece": "renard",
        "fourrure": 1,
        "tenue": "projectionniste",
        "chapeau": "beret",
        "accessoire": "cassette",
    }
    assert r_wardrobe.json() == {"avatar": expected_after}

    # Tenter de changer l'espèce après coup -> 422
    r_change_species = await client.put(
        "/api/me/avatar",
        json={"espece": "oiseau", "fourrure": 1, "tenue": "confiseur"},
        headers=headers_lock,
    )
    assert r_change_species.status_code == 422
    assert "définitives" in r_change_species.json()["detail"]

    # Tenter de changer la couleur après coup -> 422
    r_change_fur = await client.put(
        "/api/me/avatar",
        json={"espece": "renard", "fourrure": 0, "tenue": "confiseur"},
        headers=headers_lock,
    )
    assert r_change_fur.status_code == 422
    assert "définitives" in r_change_fur.json()["detail"]

    # L'avatar persisté reste bien intact
    r_me = await client.get("/api/auth/me", headers=headers_lock)
    assert r_me.status_code == 200
    assert r_me.json()["avatar"] == expected_after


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

    # Espèces inconnues rejetées
    for invalid_species in ("licorne", "dragon"):
        res = await client.put(
            "/api/me/avatar",
            json={"espece": invalid_species, "fourrure": 0, "tenue": "ouvreur"},
            headers=headers,
        )
        assert res.status_code == 422, f"Devrait rejeter {invalid_species}"

    # Indice de couleur hors bornes rejeté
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
        "espece": "oiseau",
        "fourrure": 1,
        "tenue": "ouvreur",
        "chapeau": "beret",
        "accessoire": "popcorn",
    }
    avatar_b = {
        "espece": "heron",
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
    r_create = await client.post("/api/cine-club", json={"name": "Les Associés"}, headers=headers_a)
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
