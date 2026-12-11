"""Validation et normalisation serveur de l'avatar villageois (Manifeste §22.4 & §22.6).

Règles absolues :
- 7 espèces joueur gratuites au lancement : lapin, chat, chien, ours, mouton, souris, crocodile.
- L'espèce panda roux et l'uniforme de groom (veste rouge, calot, badge Directeur)
  sont strictement réservés à Boby et bloqués côté API.
- Garde-robe gratuite de lancement : tenues (aucune, ouvreur, projectionniste, confiseur),
  chapeaux (aucun, casquette, beret), accessoires (aucun, popcorn, ticket, cassette).
"""

from __future__ import annotations

from typing import Any

from fastapi import HTTPException, status

# 7 espèces gratuites au lancement et leur nombre de teintes de fourrure (index 0..N-1)
ALLOWED_PLAYER_SPECIES_FUR_COUNTS: dict[str, int] = {
    "lapin": 4,
    "chat": 4,
    "chien": 3,
    "ours": 3,
    "mouton": 3,
    "souris": 3,
    "crocodile": 3,
}

BOBY_RESERVED_SPECIES: frozenset[str] = frozenset(
    {"boby", "panda_roux", "panda-roux", "pandaroux", "red_panda", "red-panda", "panda"}
)

ALLOWED_PLAYER_OUTFITS: frozenset[str] = frozenset(
    {"aucune", "ouvreur", "projectionniste", "confiseur"}
)

BOBY_RESERVED_OUTFITS: frozenset[str] = frozenset(
    {"groom", "directeur", "boby", "uniforme_groom"}
)

ALLOWED_PLAYER_HATS: frozenset[str] = frozenset({"casquette", "beret"})

BOBY_RESERVED_HATS: frozenset[str] = frozenset({"calot", "calot_groom", "groom", "boby"})

ALLOWED_PLAYER_ACCESSORIES: frozenset[str] = frozenset({"popcorn", "ticket", "cassette"})


def _normalize_optional_code(value: Any) -> str | None:
    if value is None:
        return None
    clean = str(value).strip().lower()
    if clean in ("", "none", "aucun", "aucune", "null"):
        return None
    return clean


def validate_and_normalize_avatar(payload: dict[str, Any]) -> dict[str, Any]:
    """Valide et normalise une configuration d'avatar villageois joueur.

    Lève HTTP 422 si l'espèce, la fourrure, la tenue, le chapeau ou l'accessoire
    est invalide ou réservé à Boby.
    """
    raw_species = str(payload.get("espece") or "").strip().lower()
    if not raw_species:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Choisis une espèce parmi les 7 espèces villageoises gratuites.",
        )

    if raw_species in BOBY_RESERVED_SPECIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="L'espèce panda roux est strictement réservée à Boby.",
        )

    if raw_species not in ALLOWED_PLAYER_SPECIES_FUR_COUNTS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                f"Espèce « {raw_species} » non autorisée. "
                "Espèces gratuites disponibles : lapin, chat, chien, ours, mouton, souris, crocodile."
            ),
        )

    # Fourrure (index entier 0..count-1)
    raw_fur = payload.get("fourrure", 0)
    if isinstance(raw_fur, bool) or not isinstance(raw_fur, int):
        try:
            fourrure = int(raw_fur)
        except (TypeError, ValueError) as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="L'indice de fourrure doit être un entier.",
            ) from exc
    else:
        fourrure = raw_fur

    max_fur = ALLOWED_PLAYER_SPECIES_FUR_COUNTS[raw_species] - 1
    if fourrure < 0 or fourrure > max_fur:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Fourrure invalide pour {raw_species} (attendu entre 0 et {max_fur}).",
        )

    # Tenue
    raw_outfit = str(payload.get("tenue") or "ouvreur").strip().lower()
    if raw_outfit in BOBY_RESERVED_OUTFITS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="L'uniforme de groom est strictement réservé à Boby.",
        )
    if raw_outfit not in ALLOWED_PLAYER_OUTFITS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                f"Tenue « {raw_outfit} » non autorisée. "
                "Tenues gratuites disponibles : aucune, ouvreur, projectionniste, confiseur."
            ),
        )

    # Chapeau (tête) — accepte aussi l'alias `tete`
    raw_hat_input = payload.get("chapeau") if "chapeau" in payload else payload.get("tete")
    hat = _normalize_optional_code(raw_hat_input)
    if hat is not None:
        if hat in BOBY_RESERVED_HATS:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Le calot de groom est strictement réservé à Boby.",
            )
        if hat not in ALLOWED_PLAYER_HATS:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=(
                    f"Chapeau « {hat} » non autorisé. "
                    "Chapeaux gratuits disponibles : casquette, beret (ou aucun)."
                ),
            )

    # Accessoire (objet tenu) — accepte aussi l'alias `objet`
    raw_acc_input = payload.get("accessoire") if "accessoire" in payload else payload.get("objet")
    accessoire = _normalize_optional_code(raw_acc_input)
    if accessoire is not None and accessoire not in ALLOWED_PLAYER_ACCESSORIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                f"Accessoire « {accessoire} » non autorisé. "
                "Accessoires gratuits disponibles : popcorn, ticket, cassette (ou aucun)."
            ),
        )

    return {
        "espece": raw_species,
        "fourrure": fourrure,
        "tenue": raw_outfit,
        "chapeau": hat,
        "accessoire": accessoire,
    }
