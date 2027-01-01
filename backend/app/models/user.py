import secrets
import uuid
from datetime import date, datetime
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.constants import UserRole
from app.db.base import Base, TimestampMixin, utcnow


def generate_referral_code() -> str:
    return secrets.token_urlsafe(6).replace("-", "").replace("_", "").upper()[:8]


class User(Base, TimestampMixin):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("shards_balance >= 0", name="shards_non_negative"),
        CheckConstraint("booster_charges >= 0", name="booster_charges_non_negative"),
        CheckConstraint("bonus_boosters >= 0", name="bonus_boosters_non_negative"),
        CheckConstraint("booster_fragments >= 0", name="booster_fragments_non_negative"),
        CheckConstraint("showcase_max_slots >= 6 AND showcase_max_slots <= 8", name="showcase_max_slots_range"),
        CheckConstraint(
            "island_access_mode IN ('invite_only', 'club_only', 'open')",
            name="user_island_access_mode_valid",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    username: Mapped[str | None] = mapped_column(
        String(32), unique=True, nullable=True, index=True
    )
    email: Mapped[str | None] = mapped_column(
        String(255), unique=True, nullable=True, index=True
    )
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_guest: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    shards_balance: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    booster_charges: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    bonus_boosters: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    booster_fragments: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_booster_recharge_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    tutorial_completed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    referral_code: Mapped[str] = mapped_column(
        String(16), unique=True, nullable=False, default=generate_referral_code, index=True
    )
    referred_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    role: Mapped[str] = mapped_column(
        String(16), nullable=False, default=UserRole.USER.value
    )
    # Manifeste §3.5 personal pity counters
    pity_epic: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pity_legendary: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pity_mythic: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pity_iconic: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # Manifeste §10 economy & daily tracking
    login_streak: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_login_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    daily_watch_shards: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    daily_watch_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    last_quest_reroll_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    last_trade_bonus_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    last_craft_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    # Kept for old rows only: the Album has 6 slots for everybody (M§22.8)
    showcase_max_slots: Mapped[int] = mapped_column(Integer, nullable=False, default=6)
    floydbook_mood: Mapped[str | None] = mapped_column(String(32), nullable=True)
    floydbook_visits: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    # Kept for old rows only: Ciné-Club mates and invited players visit, there is no setting (M§22.5)
    island_access_mode: Mapped[str] = mapped_column(
        String(16), nullable=False, default="invite_only", server_default="invite_only"
    )
    first_iconic_pulled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    first_trade_referral_bonus_paid: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Hub & cosmetics & preferences
    equipped_avatar_cosmetic: Mapped[str | None] = mapped_column(String(64), nullable=True)
    equipped_case_cosmetic: Mapped[str | None] = mapped_column(String(64), nullable=True)
    profile_title: Mapped[str | None] = mapped_column(String(64), nullable=True)
    avatar_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    preferences_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    timezone: Mapped[str | None] = mapped_column(String(64), nullable=True, default="Europe/Paris")
    last_tape_report_seen_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    hub_room: Mapped[str | None] = mapped_column(String(32), nullable=True, default="humor")
    hub_last_emote: Mapped[str | None] = mapped_column(String(16), nullable=True)

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    oauth_accounts: Mapped[list["OAuthAccount"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    refresh_tokens: Mapped[list["RefreshToken"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )

    @property
    def preferences(self) -> dict | None:
        return self.preferences_json

    @property
    def avatar(self) -> dict | None:
        return self.avatar_json


class OAuthAccount(Base, TimestampMixin):
    __tablename__ = "oauth_accounts"
    __table_args__ = (
        UniqueConstraint("provider", "provider_user_id", name="uq_oauth_provider_uid"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    provider_user_id: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)

    user: Mapped["User"] = relationship(back_populates="oauth_accounts")


class RefreshToken(Base, TimestampMixin):
    __tablename__ = "refresh_tokens"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    token_hash: Mapped[str] = mapped_column(
        String(64), unique=True, nullable=False, index=True
    )
    device_info: Mapped[str | None] = mapped_column(String(255), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    user: Mapped["User"] = relationship(back_populates="refresh_tokens")


class Referral(Base, TimestampMixin):
    __tablename__ = "referrals"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    referrer_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    referee_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    reward_granted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    rewarded_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
