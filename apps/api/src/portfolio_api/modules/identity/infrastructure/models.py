from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    LargeBinary,
    SmallInteger,
    String,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from portfolio_api.shared.columns import Id, Timestamp, at_least_zero, is_hash
from portfolio_api.shared.database import Base


class AdminUserModel(Base):
    __tablename__ = "admin_users"
    __table_args__ = (
        CheckConstraint("email = lower(email)", name="email_is_lower_case"),
        at_least_zero("last_totp_step"),
        at_least_zero("totp_failure_count"),
        CheckConstraint(
            "totp_failure_count = 0 OR totp_last_failed_at IS NOT NULL",
            name="totp_failure_has_time",
        ),
        # Supporting a second administrator needs a new decision, not just a new row.
        Index("uq_admin_users_single_row", text("(true)"), unique=True),
    )

    id: Mapped[Id]
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    password_changed_at: Mapped[Timestamp]
    last_totp_step: Mapped[int | None] = mapped_column(BigInteger)
    totp_failure_count: Mapped[int] = mapped_column(SmallInteger, server_default=text("0"))
    totp_last_failed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[Timestamp]
    updated_at: Mapped[Timestamp]


class AdminSessionModel(Base):
    __tablename__ = "admin_sessions"
    __table_args__ = (
        is_hash("token_hash"),
        CheckConstraint("expires_at > created_at", name="expires_at_after_created_at"),
    )

    id: Mapped[Id]
    admin_user_id: Mapped[UUID] = mapped_column(
        ForeignKey("admin_users.id", ondelete="CASCADE"), index=True
    )
    token_hash: Mapped[bytes] = mapped_column(LargeBinary, unique=True)
    last_seen_at: Mapped[Timestamp]
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[Timestamp]
