"""Public Game Config, Cosmetics Shop, Wishlist, Hall of Fame, Events, Notifications & Le Videoclub Hub."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, get_current_user_optional, require_non_guest
from app.core.constants import (
    AUTHORIZED_TAGS,
    DEFAULT_STICKERS,
    RARITY_ORDER,
    STICKER_METADATA_BY_CODE,
    ShortStatus,
    TradeAudience,
    TradeStatus,
)
from app.core.game_config import get_all_game_configs
from app.services.case_service import (
    compute_effective_case_distribution,
    load_case_finishes,
    load_case_tiers,
)
from app.db.session import get_db
from app.models.catalog import ShortCatalog, SpecialEdition
from app.models.config import ThemeDefinition
from app.models.film import Film
from app.models.game import ShowcaseSlot, Trade, UserCard
from app.models.social import (
    CosmeticItem,
    HallOfFameEntry,
    Notification,
    UserCosmetic,
    WishlistEntry,
)
from app.models.user import User
from app.schemas import (
    CosmeticOut,
    HallOfFameOut,
    HallOfFameStickerOut,
    HubEmoteRequest,
    NotificationOut,
    ShortMetaOut,
    UserProfileOut,
)
from app.services.card_presenter import serialize_short
from app.services.lineup_service import resolve_lock_schedule_params
from app.services.tape_report_service import (
    build_erased_notification_body,
    get_copies_left_map,
)
from app.services.trade_locks import release_my_expired_trades

router = APIRouter(prefix="/api", tags=["social-hub"])

ALLOWED_HUB_EMOTES = {"👋", "🔥", "📼", "🤝", "✨", "👀"}


# ---------------- Public Config ----------------
def _build_public_schedule(sched_cfg: dict | None) -> dict:
    cfg = sched_cfg or {}
    lp = resolve_lock_schedule_params(cfg)
    mdj = cfg.get("moment_du_jour") or {}
    return {
        "timezone": str(cfg.get("timezone") or "Europe/Paris"),
        "lock_day": lp["lock_js_weekday"],
        "lock_day_of_week": lp["lock_day_of_week"],
        "lock_hour": lp["lock_hour"],
        "lock_minute": lp["lock_minute"],
        "lock_target_mode": lp["lock_target_mode"],
        "tape_report_day": 3,
        "tape_report_hour": int(cfg.get("tape_report_target_hour", 15)),
        "tape_report_minute": int(cfg.get("tape_report_target_minute", 0)),
        "soir_hour": int(mdj.get("jour_end_hour", 17)),
        "nuit_hour": int(mdj.get("soir_end_hour", 22)),
    }


@router.get("/config")
async def get_public_config(db: AsyncSession = Depends(get_db)) -> dict:
    configs = await get_all_game_configs(db)
    themes = (await db.execute(select(ThemeDefinition).where(ThemeDefinition.is_active.is_(True)))).scalars().all()
    tiers = await load_case_tiers(db)
    finishes = await load_case_finishes(db)
    eff = dict((spec.code, round(prob, 6)) for spec, prob in compute_effective_case_distribution(tiers, finishes))
    sched_cfg = configs.get("schedule_and_rules", {})
    return {
        "themes": [
            {
                "code": t.code,
                "display_name": t.display_name,
                "color_hex": t.color_hex,
                "description": t.description,
            }
            for t in themes
        ],
        "tags": list(AUTHORIZED_TAGS),
        "rarities": [r.value for r in RARITY_ORDER],
        "schedule": _build_public_schedule(sched_cfg),
        "schedule_and_rules": sched_cfg,
        "weekly_metric": configs.get("weekly_metric", {}),
        "pool_rules": configs.get("pool_rules", {}),
        "walkout_thresholds": configs.get("walkout_thresholds", {}),
        "case_tiers": [
            {
                "tier": t.tier,
                "code": t.code,
                "display_name": t.display_name,
                "multi_add": t.multi_add,
                "multi_times": t.multi_times,
                "recycle_multiplier": t.recycle_multiplier,
                "drop_budget": t.drop_budget,
            }
            for _, t in sorted(tiers.items())
        ],
        "case_finishes": [
            {
                "code": f.code,
                "tier": f.tier,
                "display_name": f.display_name,
                "visual_code": f.visual_code,
                "effective_drop_rate": eff.get(f.code, 0.0),
                "is_active": f.is_active,
            }
            for f in finishes
            if f.is_active
        ],
        "booster_probabilities": configs.get("booster_probabilities", {}),
        "holo_probabilities": configs.get("holo_probabilities", {}),
        "pity_thresholds": configs.get("pity_thresholds", {}),
        "economy": configs.get("economy", {}),
        "social_limits": configs.get("social_limits", {}),
        "feature_flags": configs.get("feature_flags", {}),
        "box_sets": configs.get("box_sets", {}),
        "box_office_hebdo": configs.get("box_office_hebdo", {}),
        "cine_club": configs.get("cine_club", {}),
    }


# ---------------- Cosmetics Shop (§10.3) ----------------
@router.get("/shop/cosmetics", response_model=list[CosmeticOut])
async def list_cosmetics(
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> list[CosmeticOut]:
    items = (
        await db.execute(
            select(CosmeticItem).where(CosmeticItem.is_active.is_(True)).order_by(CosmeticItem.price_shards.asc())
        )
    ).scalars().all()
    owned_codes: set[str] = set()
    if user:
        owned_rows = (
            await db.execute(select(UserCosmetic.cosmetic_code).where(UserCosmetic.user_id == user.id))
        ).scalars().all()
        owned_codes = set(owned_rows)

    return [
        CosmeticOut(
            code=item.code,
            name=item.name,
            category=item.category,
            price_shards=item.price_shards,
            description=item.description,
            preview_color=item.preview_color,
            owned=item.code in owned_codes,
            equipped=bool(
                user
                and (
                    user.equipped_avatar_cosmetic == item.code
                    or user.equipped_case_cosmetic == item.code
                )
            ),
        )
        for item in items
    ]


@router.post("/shop/cosmetics/{code}/buy")
async def buy_cosmetic(
    code: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    item = await db.get(CosmeticItem, code)
    if item is None or not item.is_active:
        raise HTTPException(status_code=404, detail="Cosmetic item not found.")

    existing = await db.get(UserCosmetic, (user.id, code))
    if existing is not None:
        raise HTTPException(status_code=409, detail="You already own this cosmetic.")

    locked_user = (
        await db.execute(select(User).where(User.id == user.id).with_for_update())
    ).scalar_one()
    if locked_user.shards_balance < item.price_shards:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient Shards ({locked_user.shards_balance} < {item.price_shards}).",
        )

    locked_user.shards_balance -= item.price_shards
    db.add(UserCosmetic(user_id=locked_user.id, cosmetic_code=item.code))
    if item.category == "avatar":
        locked_user.equipped_avatar_cosmetic = item.code
    else:
        locked_user.equipped_case_cosmetic = item.code
    await db.commit()

    return {
        "shards_balance": locked_user.shards_balance,
        "cosmetic": CosmeticOut(
            code=item.code,
            name=item.name,
            category=item.category,
            price_shards=item.price_shards,
            description=item.description,
            preview_color=item.preview_color,
            owned=True,
            equipped=True,
        ),
    }


@router.post("/shop/cosmetics/{code}/equip", response_model=UserProfileOut)
async def equip_cosmetic(
    code: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserProfileOut:
    owned = await db.get(UserCosmetic, (user.id, code))
    if owned is None:
        raise HTTPException(status_code=404, detail="You do not own this cosmetic.")
    item = await db.get(CosmeticItem, code)
    assert item is not None
    if item.category == "avatar":
        user.equipped_avatar_cosmetic = item.code
    else:
        user.equipped_case_cosmetic = item.code
    await db.commit()
    await db.refresh(user)
    return UserProfileOut.model_validate(user)


# ---------------- Wishlist (§7 & §19.3: Lost Media marked TRADE ONLY) ----------------
@router.get("/wishlist", response_model=list[ShortMetaOut])
async def get_my_wishlist(
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> list[ShortMetaOut]:
    rows = (
        await db.execute(
            select(ShortCatalog)
            .join(WishlistEntry, WishlistEntry.video_id == ShortCatalog.video_id)
            .where(WishlistEntry.user_id == user.id)
            .order_by(WishlistEntry.created_at.desc())
        )
    ).scalars().all()
    copies_map = await get_copies_left_map(db, (s.video_id for s in rows))
    return [serialize_short(s, copies_left=copies_map.get(s.video_id, 0)) for s in rows]


@router.post("/wishlist/{video_id}", response_model=list[ShortMetaOut])
async def add_to_wishlist(
    video_id: str,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> list[ShortMetaOut]:
    short = await db.get(ShortCatalog, video_id)
    if short is None:
        raise HTTPException(status_code=404, detail="Short not found in catalog.")
    existing = await db.get(WishlistEntry, (user.id, video_id))
    if existing is None:
        db.add(WishlistEntry(user_id=user.id, video_id=video_id))
        await db.commit()
    return await get_my_wishlist(user=user, db=db)


@router.delete("/wishlist/{video_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_from_wishlist(
    video_id: str,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> None:
    await db.execute(
        delete(WishlistEntry).where(
            WishlistEntry.user_id == user.id, WishlistEntry.video_id == video_id
        )
    )
    await db.commit()


# ---------------- Hall of Fame (§6.4 & §19.3: Lost Media title masked; God Packs kept secret) ----------------
_HOF_STICKER_NAME_BY_CODE: dict[str, str] = {s["code"]: s["name"] for s in DEFAULT_STICKERS}


@router.get("/hall-of-fame", response_model=list[HallOfFameOut])
async def get_hall_of_fame(
    pull_type: str | None = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> list[HallOfFameOut]:
    # Les God Packs restent une mécanique secrète : jamais exposés dans le fil public.
    if pull_type == "god_pack":
        return []

    stmt = (
        select(HallOfFameEntry)
        .where(HallOfFameEntry.pull_type != "god_pack")
        .order_by(HallOfFameEntry.pulled_at.desc())
        .limit(limit)
    )
    if pull_type == "pulls":
        stmt = stmt.where(HallOfFameEntry.pull_type.in_(("iconic", "mythic")))
    elif pull_type and pull_type != "all":
        stmt = stmt.where(HallOfFameEntry.pull_type == pull_type)
    rows = (await db.execute(stmt)).scalars().all()
    if not rows:
        return []

    vids = list({r.video_id for r in rows if r.video_id})
    uids = list({r.user_id for r in rows if r.user_id})
    lost_vids: set[str] = set()
    films_by_vid: dict[str, Film] = {}
    if vids:
        lost_rows = (
            await db.execute(
                select(ShortCatalog.video_id).where(
                    ShortCatalog.video_id.in_(vids),
                    ShortCatalog.status == ShortStatus.LOST_MEDIA.value,
                )
            )
        ).scalars().all()
        lost_vids = set(lost_rows)

        film_rows = (
            await db.execute(select(Film).where(Film.video_id.in_(vids)))
        ).scalars().all()
        for f in film_rows:
            if f.video_id:
                films_by_vid[f.video_id] = f

    # Resolve matching UserCards (case finish + stickers) by (user_id, video_id) + closest pulled_at
    cards_by_key: dict[tuple[uuid.UUID, str], list[UserCard]] = {}
    if uids and vids:
        card_rows = (
            await db.execute(
                select(UserCard)
                .options(selectinload(UserCard.card_stickers))
                .where(
                    UserCard.user_id.in_(uids),
                    UserCard.video_id.in_(vids),
                )
            )
        ).scalars().all()
        for c in card_rows:
            cards_by_key.setdefault((c.user_id, c.video_id), []).append(c)

    finishes = await load_case_finishes(db)
    finish_by_code = {f.code: f for f in finishes}

    def _match_card(entry: HallOfFameEntry) -> UserCard | None:
        candidates = cards_by_key.get((entry.user_id, entry.video_id)) or []
        if not candidates:
            return None
        entry_ts = entry.pulled_at.timestamp() if entry.pulled_at else 0.0
        best = min(
            candidates,
            key=lambda c: abs((c.pulled_at.timestamp() if c.pulled_at else 0.0) - entry_ts),
        )
        return best

    def _extract_stickers(card: UserCard | None) -> list[HallOfFameStickerOut]:
        if card is None:
            return []
        result: list[HallOfFameStickerOut] = []
        rel_stickers = list(getattr(card, "card_stickers", None) or [])
        if rel_stickers:
            for cs in sorted(rel_stickers, key=lambda x: x.slot_index):
                if getattr(cs, "is_decorative", False):
                    continue
                code = str(cs.sticker_code)
                meta = STICKER_METADATA_BY_CODE.get(code, {})
                result.append(
                    HallOfFameStickerOut(
                        code=code,
                        name=_HOF_STICKER_NAME_BY_CODE.get(code) or meta.get("name") or code,
                        family=meta.get("family"),
                        actor_name=cs.actor_name,
                        director_name=cs.director_name,
                        zone=str(cs.zone or "case_front"),
                        x=int(cs.x or 0),
                        y=int(cs.y or 0),
                        rot=float(cs.rot or 0.0),
                        scale=float(cs.scale or 1.0),
                    )
                )
            return result
        for raw in card.stickers_json or []:
            if not isinstance(raw, dict):
                continue
            code = str(raw.get("id") or raw.get("code") or "").strip()
            if not code:
                continue
            meta = STICKER_METADATA_BY_CODE.get(code, {})
            if meta.get("collection") == "conditional":
                continue
            result.append(
                HallOfFameStickerOut(
                    code=code,
                    name=_HOF_STICKER_NAME_BY_CODE.get(code) or meta.get("name") or code,
                    family=meta.get("family"),
                    actor_name=raw.get("actor_name"),
                    director_name=raw.get("director_name"),
                    zone=str(raw.get("zone") or "case_front"),
                    x=int(raw.get("x") or 0),
                    y=int(raw.get("y") or 0),
                    rot=float(raw.get("rot") or 0.0),
                    scale=float(raw.get("scale") or 1.0),
                )
            )
        return result

    out: list[HallOfFameOut] = []
    for r in rows:
        item = HallOfFameOut.model_validate(r)
        matched_card = _match_card(r)
        finish_code = (
            (matched_card.case_finish_code if matched_card else None)
            or (matched_card.holo_variant if matched_card else None)
            or r.holo_variant
            or "none"
        )
        fin_spec = finish_by_code.get(finish_code)
        item.case_finish_code = finish_code
        item.case_display_name = fin_spec.display_name if fin_spec else ("Standard" if finish_code == "none" else finish_code)
        item.case_tier = fin_spec.tier if fin_spec else 0
        item.stickers = _extract_stickers(matched_card)
        if r.video_id in lost_vids:
            item.card_title = ""
            item.poster_path = None
        else:
            f = films_by_vid.get(r.video_id)
            if f is not None:
                item.poster_path = f.poster_path
                sortie = f.effective_release_date or f.release_date
                item.director = " · ".join(f.directors_json or []) or None
                item.release_year = sortie.year if sortie else None
                item.genres = list(f.genres_json or [])
                item.origin_country = f.origin_country
                item.runtime_minutes = f.runtime_minutes
        out.append(item)
    return out


# ---------------- Public Active Events (§5) ----------------
async def _serialize_event(db: AsyncSession, edition: SpecialEdition) -> dict:
    top_rows = (
        await db.execute(
            select(UserCard, User, ShortCatalog)
            .join(User, User.id == UserCard.user_id)
            .join(ShortCatalog, ShortCatalog.video_id == UserCard.video_id)
            .where(UserCard.edition_id == edition.id, UserCard.serial_number.is_not(None))
            .order_by(UserCard.serial_number.asc())
            .limit(10)
        )
    ).all()
    return {
        "slug": edition.slug,
        "name": edition.name,
        "sponsor_name": edition.sponsor_name,
        "max_supply": edition.max_supply,
        "minted_count": edition.minted_count,
        "starts_at": edition.starts_at,
        "ends_at": edition.ends_at,
        "rules": [
            f"{edition.max_supply} numbered cassettes minted sequentially (#1/{edition.max_supply} to #{edition.max_supply}/{edition.max_supply}).",
            "Maximum 1 numbered copy per account per series.",
            "Serial #1 is announced globally in the Hall of Fame.",
            "After the event ends, the Short stays in standard rotation without serial numbers.",
        ],
        "top_serials": [
            {
                "serial_number": card.serial_number,
                "username": u.username or f"player_{str(u.id)[:6]}",
                "card_title": "" if short.status == ShortStatus.LOST_MEDIA.value else short.clean_title,
                "pulled_at": card.pulled_at,
            }
            for card, u, short in top_rows
        ],
    }


@router.get("/events/active")
async def get_active_event(db: AsyncSession = Depends(get_db)) -> dict | None:
    now = datetime.now(timezone.utc)
    ed = (
        await db.execute(
            select(SpecialEdition)
            .where(
                SpecialEdition.is_active.is_(True),
                SpecialEdition.starts_at <= now,
                SpecialEdition.ends_at >= now,
            )
            .order_by(SpecialEdition.starts_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if ed is None:
        return None
    return await _serialize_event(db, ed)


@router.get("/events/{slug}")
async def get_event_by_slug(slug: str, db: AsyncSession = Depends(get_db)) -> dict:
    ed = (
        await db.execute(select(SpecialEdition).where(SpecialEdition.slug == slug))
    ).scalar_one_or_none()
    if ed is None:
        raise HTTPException(status_code=404, detail="Event not found.")
    return await _serialize_event(db, ed)


# ---------------- Notifications (§19.3 & §19.4: never expose Lost Media title) ----------------
@router.get(
    "/notifications",
    response_model=list[NotificationOut],
    dependencies=[Depends(release_my_expired_trades)],
)
async def get_notifications(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[NotificationOut]:
    rows = (
        await db.execute(
            select(Notification)
            .where(Notification.user_id == user.id)
            .order_by(Notification.created_at.desc())
            .limit(40)
        )
    ).scalars().all()

    ref_vids = list({n.video_id for n in rows if getattr(n, "video_id", None)})
    lost_vids: set[str] = set()
    copies_map: dict[str, int] = {}
    if ref_vids:
        lost_rows = (
            await db.execute(
                select(ShortCatalog.video_id).where(
                    ShortCatalog.video_id.in_(ref_vids),
                    ShortCatalog.status == ShortStatus.LOST_MEDIA.value,
                )
            )
        ).scalars().all()
        lost_vids = set(lost_rows)
        if lost_vids:
            copies_map = await get_copies_left_map(db, lost_vids)

    out: list[NotificationOut] = []
    for n in rows:
        dto = NotificationOut.model_validate(n)
        if n.video_id and n.video_id in lost_vids and n.kind in ("early_pull", "submission_votes"):
            dto.title = "LOST MEDIA"
            dto.body = build_erased_notification_body(copies_map.get(n.video_id, 0))
        out.append(dto)
    return out


@router.post("/notifications/read-all")
async def mark_all_notifications_read(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    rows = (
        await db.execute(
            select(Notification).where(
                Notification.user_id == user.id, Notification.is_read.is_(False)
            )
        )
    ).scalars().all()
    for n in rows:
        n.is_read = True
    await db.commit()
    return {"marked_read": len(rows)}


@router.post("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    notif = (
        await db.execute(
            select(Notification).where(
                Notification.id == notification_id,
                Notification.user_id == user.id,
            )
        )
    ).scalar_one_or_none()
    if notif is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification introuvable.",
        )
    if not notif.is_read:
        notif.is_read = True
        await db.commit()
    return {"id": str(notif.id), "is_read": True}


# ---------------- Hub "Le Videoclub" (Manifeste §11 — V1 Async REST) ----------------
@router.get("/hub/presence")
async def get_hub_presence(
    room: str | None = Query(default=None),
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    now = datetime.now(timezone.utc)
    if user is not None:
        user.last_seen_at = now
        if room and room != "all":
            user.hub_room = room
        await db.commit()

    cutoff = now - timedelta(minutes=5)
    stmt = (
        select(User)
        .where(
            User.username.is_not(None),
            User.last_seen_at.is_not(None),
            User.last_seen_at >= cutoff,
        )
        .order_by(User.last_seen_at.desc())
        .limit(20)  # Manifeste §11: max 20 avatars displayed
    )
    if room and room != "all":
        stmt = stmt.where(User.hub_room == room)
    users = (await db.execute(stmt)).scalars().all()

    out: list[dict] = []
    for u in users:
        first_slot = (
            await db.execute(
                select(ShowcaseSlot)
                .where(ShowcaseSlot.user_id == u.id)
                .order_by(ShowcaseSlot.slot_index.asc())
                .limit(1)
            )
        ).scalar_one_or_none()
        sc_card = None
        if first_slot and first_slot.user_card and first_slot.user_card.short:
            c = first_slot.user_card
            is_lost = c.short.status == ShortStatus.LOST_MEDIA.value
            sc_card = {
                "video_id": c.video_id,
                "title": "" if is_lost else c.short.clean_title,
                "rarity": c.short.current_rarity,
                "holo_variant": c.holo_variant,
                "is_lost_media": is_lost,
            }
        mins_ago = max(0, int((now - (u.last_seen_at or now)).total_seconds() // 60))
        out.append(
            {
                "user_id": str(u.id),
                "username": u.username,
                "room": u.hub_room or "humor",
                "avatar_cosmetic": u.equipped_avatar_cosmetic or "avatar_classic",
                "showcase_card": sc_card,
                "last_emote": u.hub_last_emote,
                "online_minutes_ago": mins_ago,
            }
        )
    return out


@router.get("/hub/offers")
async def get_hub_offers(
    room: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    now = datetime.now(timezone.utc)
    stmt = (
        select(Trade, User, UserCard, ShortCatalog)
        .join(User, User.id == Trade.initiator_user_id)
        .join(UserCard, UserCard.id == Trade.initiator_card_id)
        .join(ShortCatalog, ShortCatalog.video_id == UserCard.video_id)
        .where(
            Trade.status == TradeStatus.OPEN.value,
            Trade.audience == TradeAudience.PUBLIC.value,
            Trade.expires_at > now,
        )
        .order_by(Trade.is_featured.desc(), Trade.created_at.desc())
        .limit(20)
    )
    if room and room != "all":
        stmt = stmt.where(ShortCatalog.theme == room)
    rows = (await db.execute(stmt)).all()
    return [
        {
            "share_code": t.share_code,
            "username": u.username or f"player_{str(u.id)[:6]}",
            "card_title": "" if s.status == ShortStatus.LOST_MEDIA.value else s.clean_title,
            "video_id": s.video_id,
            "rarity": s.current_rarity,
            "holo_variant": c.holo_variant,
            "is_featured": t.is_featured,
            "theme": s.theme,
            "is_lost_media": s.status == ShortStatus.LOST_MEDIA.value,
        }
        for t, u, c, s in rows
    ]


@router.post("/hub/emote")
async def send_hub_emote(
    payload: HubEmoteRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    if payload.emote not in ALLOWED_HUB_EMOTES:
        raise HTTPException(
            status_code=400,
            detail="Only predefined emotes are allowed in Le Videoclub (no free-text chat).",
        )
    user.hub_last_emote = payload.emote
    user.hub_room = payload.room
    user.last_seen_at = datetime.now(timezone.utc)
    await db.commit()
    return {"ok": True, "emote": payload.emote, "room": payload.room}
