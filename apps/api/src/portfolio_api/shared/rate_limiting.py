"""Attempt counters in PostgreSQL, because instances share no memory."""

import math
from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Index, Integer, LargeBinary, String, delete, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Mapped, mapped_column

from portfolio_api.shared.columns import at_least_zero, is_hash
from portfolio_api.shared.database import Base
from portfolio_api.shared.limits import Attempt

if TYPE_CHECKING:
    from sqlalchemy.orm import Session

    from portfolio_api.shared.limits import Limit


class RateLimitCounterModel(Base):
    __tablename__ = "rate_limit_counters"
    __table_args__ = (
        is_hash("subject_hash"),
        at_least_zero("attempts"),
        Index("ix_rate_limit_counters_window_started_at", "window_started_at"),
    )

    scope: Mapped[str] = mapped_column(String(40), primary_key=True)
    subject_hash: Mapped[bytes] = mapped_column(LargeBinary, primary_key=True)
    window_started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True)
    attempts: Mapped[int] = mapped_column(Integer, server_default=text("0"))


class SqlAttempts:
    """Commits after each call, so a count survives whatever the request does next."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def count(self, limit: Limit, subject: bytes, now: datetime) -> Attempt:
        seconds = limit.window.total_seconds()
        started = datetime.fromtimestamp(now.timestamp() // seconds * seconds, UTC)
        added = insert(RateLimitCounterModel).values(
            scope=limit.scope, subject_hash=subject, window_started_at=started, attempts=1
        )
        number = self._session.scalars(
            added.on_conflict_do_update(
                index_elements=["scope", "subject_hash", "window_started_at"],
                set_={"attempts": RateLimitCounterModel.attempts + 1},
            ).returning(RateLimitCounterModel.attempts)
        ).one()
        self._session.commit()
        return Attempt(number, max(1, math.ceil((started + limit.window - now).total_seconds())))

    def clear(self, limit: Limit, subject: bytes) -> None:
        self._session.execute(
            delete(RateLimitCounterModel).where(
                RateLimitCounterModel.scope == limit.scope,
                RateLimitCounterModel.subject_hash == subject,
            )
        )
        self._session.commit()

    def delete_before(self, moment: datetime) -> None:
        self._session.execute(
            delete(RateLimitCounterModel).where(RateLimitCounterModel.window_started_at < moment)
        )
        self._session.commit()
