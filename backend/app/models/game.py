import secrets
import uuid
from datetime import datetime
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.constants import HoloVariant, SubmissionStatus, TradeAudience, TradeStatus
from app.db.base import Base, TimestampMixin, utcnow


def generate_trade_code() -> str:
    return secrets.token_urlsafe(6).replace("-", "").replace("_", "").upper()[:8]


class UserCard(Base):
    __tablename__ = "user_cards"
    __table_args__ = (
        Index("ix_user_cards_user_active", "user_id", "is_recycled"),
        Index("ix_user_cards_video", "video_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    video_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("shorts_catalog.video_id", ondelete="RESTRICT"), nullable=False
    )
    rarity_at_pull: Mapped[str] = mapped_column(String(32), nullable=False)
    holo_variant: Mapped[str] = mapped_column(
        String(32), nullable=False, default=HoloVariant.NONE.value
    )
    stickers_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    edition_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("special_editions.id", ondelete="SET NULL"), nullable=True
    )
    serial_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    locked_by_trade_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), nullable=True
    )
    pulled_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    watched_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    owner_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    traded_from_username: Mapped[str | None] = mapped_column(String(32), nullable=True)
    acquisition_source: Mapped[str | None] = mapped_column(String(32), nullable=True)
    box_slot_box_set_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("box_sets.id", ondelete="SET NULL"), nullable=True
    )
    # FilmIsland exemplar fields (EPIC-02 E2-S6)
    film_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("films.id", ondelete="SET NULL"), nullable=True, index=True
    )
    case_finish_code: Mapped[str | None] = mapped_column(
        String(48), ForeignKey("case_finishes.code", ondelete="SET NULL"), nullable=True
    )
    pulled_before_release: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    locked_in_top5_week: Mapped[str | None] = mapped_column(String(16), nullable=True, index=True)
    sticker_params_json: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    decorative_stickers_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    is_recycled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    recycled_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    short = relationship("ShortCatalog", lazy="joined")
    edition = relationship("SpecialEdition", lazy="joined")
    film = relationship("Film", lazy="joined")
    case_finish = relationship("CaseFinish", lazy="joined")
    card_stickers = relationship("CardSticker", lazy="selectin", cascade="all, delete-orphan")


class BoosterOpening(Base):
    __tablename__ = "booster_openings"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    booster_type: Mapped[str] = mapped_column(String(64), nullable=False, default="global")
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    is_god_pack: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    cards_json: Mapped[list] = mapped_column(JSONB, nullable=False)
    opened_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False, index=True
    )


class Trade(Base, TimestampMixin):
    __tablename__ = "trades"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    share_code: Mapped[str] = mapped_column(
        String(16), unique=True, nullable=False, default=generate_trade_code, index=True
    )
    initiator_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    initiator_card_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("user_cards.id", ondelete="CASCADE"), nullable=False
    )
    desired_video_id: Mapped[str | None] = mapped_column(
        String(32), ForeignKey("shorts_catalog.video_id", ondelete="SET NULL"), nullable=True
    )
    recipient_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    recipient_card_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("user_cards.id", ondelete="SET NULL"), nullable=True
    )
    required_rarity: Mapped[str] = mapped_column(String(32), nullable=False)
    # M§12: `public` (rayon des échanges + lien), `club` (Ciné-Club, éventuellement un membre), `blind` (à l'aveugle)
    audience: Mapped[str] = mapped_column(
        String(16), nullable=False, default=TradeAudience.PUBLIC.value, server_default="public"
    )
    club_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cine_clubs.id", ondelete="SET NULL"), nullable=True, index=True
    )
    target_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=TradeStatus.OPEN.value, index=True
    )
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    featured_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    # M§12: each player collects the received tape at Erickson's counter; it stays locked until then
    initiator_collected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    recipient_collected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Quest(Base):
    __tablename__ = "quests"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(128), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    frequency: Mapped[str] = mapped_column(String(16), nullable=False)
    action_type: Mapped[str] = mapped_column(String(32), nullable=False)
    action_param: Mapped[str | None] = mapped_column(String(64), nullable=True)
    target: Mapped[int] = mapped_column(Integer, nullable=False)
    reward_shards: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reward_boosters: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class UserQuest(Base):
    __tablename__ = "user_quests"
    __table_args__ = (
        UniqueConstraint(
            "user_id", "quest_id", "period_key", name="uq_user_quest_period"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    quest_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("quests.id", ondelete="CASCADE"), nullable=False
    )
    period_key: Mapped[str] = mapped_column(String(32), nullable=False)
    progress: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    target: Mapped[int] = mapped_column(Integer, nullable=False)
    claimed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    quest: Mapped["Quest"] = relationship(lazy="joined")


class UserDailyQuestBonus(Base):
    __tablename__ = "user_daily_quest_bonuses"
    __table_args__ = (
        UniqueConstraint("user_id", "period_key", name="uq_user_daily_quest_bonus_period"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    period_key: Mapped[str] = mapped_column(String(32), nullable=False)
    reward_shards: Mapped[int] = mapped_column(Integer, nullable=False, default=50)
    granted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class Achievement(Base):
    __tablename__ = "achievements"

    code: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(128), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    reward_shards: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reward_boosters: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class UserAchievement(Base):
    __tablename__ = "user_achievements"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    achievement_code: Mapped[str] = mapped_column(
        String(64), ForeignKey("achievements.code", ondelete="CASCADE"), primary_key=True
    )
    unlocked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    achievement: Mapped["Achievement"] = relationship(lazy="joined")


class ShowcaseSlot(Base):
    __tablename__ = "showcase_slots"
    __table_args__ = (
        CheckConstraint("slot_index >= 1 AND slot_index <= 8", name="slot_index_range"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    slot_index: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_card_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("user_cards.id", ondelete="CASCADE"), nullable=False
    )

    user_card: Mapped["UserCard"] = relationship(lazy="joined")
