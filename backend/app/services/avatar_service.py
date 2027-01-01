"""Validation et normalisation serveur du personnage animal du joueur.

Règles :
- Toutes les 10 espèces animales jouables sont disponibles gratuitement :
  lapin, chat, chien, ours, renard, mouton, souris, crocodile, oiseau, heron.
- L'espèce panda roux et l'uniforme de groom (veste rouge, calot, badge Directeur)
  sont strictement réservés à Boby et bloqués côté API.
- Identité définitive : une fois l'espèce et la couleur (fourrure/plumage) enregistrées,
  elles sont verrouillées côté serveur. Seules la tenue, le chapeau et l'accessoire
  restent modifiables librement dans La Loge.
"""

from __future__ import annotations

from typing import Any

from fastapi import HTTPException, status

# Les 10 espèces animales jouables et leur nombre de teintes (index 0..N-1)
ALLOWED_PLAYER_SPECIES_FUR_COUNTS: dict[str, int] = {
    "lapin": 4,
    "chat": 4,
    "chien": 3,
    "ours": 3,
    "renard": 3,
    "mouton": 3,
    "souris": 3,
    "crocodile": 3,
    "oiseau": 4,
    "heron": 3,
}

BOBY_RESERVED_SPECIES: frozenset[str] = frozenset(
    {"boby", "panda_roux", "panda-roux", "pandaroux", "red_panda", "red-panda", "panda"}
)

ALLOWED_PLAYER_OUTFITS: frozenset[str] = frozenset(
    {
        "aucune", "ouvreur", "projectionniste", "confiseur",
        # Tenues communes
        "mariniere", "cire", "pull", "hawai", "teddy",
        "robe", "pyjama", "carreaux", "trench", "survetement",
    }
)

BOBY_RESERVED_OUTFITS: frozenset[str] = frozenset(
    {"groom", "directeur", "boby", "uniforme_groom"}
)

ALLOWED_PLAYER_HATS: frozenset[str] = frozenset(
    {
        "casquette", "beret",
        # Chapeaux communs
        "bob", "bonnet", "paille", "sport", "melon",
        "feutre", "fleurs", "noeud", "suroit", "fete",
    }
)

BOBY_RESERVED_HATS: frozenset[str] = frozenset({"calot", "calot_groom", "groom", "boby"})

ALLOWED_PLAYER_ACCESSORIES: frozenset[str] = frozenset(
    {
        "popcorn", "ticket", "cassette",
        # Accessoires communs, tenus ou portés
        "soda", "ballon", "clap", "esquimau", "lampe",
        "lunettes", "lunettes3d", "echarpe", "sac", "photo",
    }
)

IDENTITY_LOCKED_DETAIL = (
    "Ton espèce et ta couleur sont définitives une fois choisies. "
    "Tu peux librement changer ta tenue, ton chapeau et ton accessoire dans La Loge."
)


def _normalize_optional_code(value: Any) -> str | None:
    if value is None:
        return None
    clean = str(value).strip().lower()
    if clean in ("", "none", "aucun", "aucune", "null"):
        return None
    return clean


def _parse_fur_index(raw_fur: Any) -> int:
    if isinstance(raw_fur, bool) or not isinstance(raw_fur, int):
        try:
            return int(raw_fur)
        except (TypeError, ValueError) as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="L'indice de couleur doit être un entier.",
            ) from exc
    return raw_fur


def validate_and_normalize_avatar(
    payload: dict[str, Any],
    existing_avatar: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Valide et normalise une configuration de personnage animal joueur.

    - Si `existing_avatar` possède déjà `espece`, l'espèce et la couleur (`fourrure`)
      sont verrouillées : toute tentative de modification lève HTTP 422, tandis que
      la tenue, le chapeau et l'accessoire restent modifiables librement.
    - Lève HTTP 422 si une valeur est invalide ou réservée à Boby.
    """
    has_locked_identity = bool(
        isinstance(existing_avatar, dict) and existing_avatar.get("espece")
    )

    raw_species_in = payload.get("espece")
    raw_species = str(raw_species_in).strip().lower() if raw_species_in is not None else ""

    if raw_species in BOBY_RESERVED_SPECIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="L'espèce panda roux est strictement réservée à Boby.",
        )

    if has_locked_identity:
        assert existing_avatar is not None
        locked_species = str(existing_avatar["espece"]).strip().lower()
        locked_fur = int(existing_avatar.get("fourrure", 0))

        if raw_species and raw_species != locked_species:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=IDENTITY_LOCKED_DETAIL,
            )

        raw_fur_in = payload.get("fourrure")
        if raw_fur_in is not None:
            parsed_fur = _parse_fur_index(raw_fur_in)
            if parsed_fur != locked_fur:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=IDENTITY_LOCKED_DETAIL,
                )

        species = locked_species
        fourrure = locked_fur
    else:
        if not raw_species:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Choisis une espèce parmi les 10 espèces animales disponibles.",
            )

        if raw_species not in ALLOWED_PLAYER_SPECIES_FUR_COUNTS:
            allowed_str = ", ".join(ALLOWED_PLAYER_SPECIES_FUR_COUNTS.keys())
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Espèce « {raw_species} » non autorisée. Espèces disponibles : {allowed_str}.",
            )

        raw_fur = payload.get("fourrure")
        fourrure = 0 if raw_fur is None else _parse_fur_index(raw_fur)
        max_fur = ALLOWED_PLAYER_SPECIES_FUR_COUNTS[raw_species] - 1
        if fourrure < 0 or fourrure > max_fur:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Couleur invalide pour {raw_species} (attendu entre 0 et {max_fur}).",
            )
        species = raw_species

    # Tenue
    default_outfit = (
        str(existing_avatar.get("tenue") or "ouvreur")
        if has_locked_identity and existing_avatar
        else "ouvreur"
    )
    raw_outfit = str(payload.get("tenue") or default_outfit).strip().lower()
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
                f"Tenues gratuites disponibles : {', '.join(sorted(ALLOWED_PLAYER_OUTFITS))}."
            ),
        )

    # Chapeau (tête) — accepte aussi l'alias `tete`
    if "chapeau" in payload or "tete" in payload:
        raw_hat_input = payload.get("chapeau") if "chapeau" in payload else payload.get("tete")
        hat = _normalize_optional_code(raw_hat_input)
    elif has_locked_identity and existing_avatar:
        hat = _normalize_optional_code(existing_avatar.get("chapeau"))
    else:
        hat = None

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
                    f"Chapeaux gratuits disponibles : {', '.join(sorted(ALLOWED_PLAYER_HATS))} (ou aucun)."
                ),
            )

    # Accessoire (objet tenu) — accepte aussi l'alias `objet`
    if "accessoire" in payload or "objet" in payload:
        raw_acc_input = payload.get("accessoire") if "accessoire" in payload else payload.get("objet")
        accessoire = _normalize_optional_code(raw_acc_input)
    elif has_locked_identity and existing_avatar:
        accessoire = _normalize_optional_code(existing_avatar.get("accessoire"))
    else:
        accessoire = None

    if accessoire is not None and accessoire not in ALLOWED_PLAYER_ACCESSORIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                f"Accessoire « {accessoire} » non autorisé. "
                f"Accessoires gratuits disponibles : {', '.join(sorted(ALLOWED_PLAYER_ACCESSORIES))} (ou aucun)."
            ),
        )

    return {
        "espece": species,
        "fourrure": fourrure,
        "tenue": raw_outfit,
        "chapeau": hat,
        "accessoire": accessoire,
    }
