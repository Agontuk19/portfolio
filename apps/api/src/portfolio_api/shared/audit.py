"""Security and content events, kept in the database because the platform's logs are not."""

import logging
from typing import TYPE_CHECKING, Any

from sqlalchemy import CheckConstraint, Index, LargeBinary, String, delete, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from portfolio_api.shared.columns import Id, Timestamp, is_hash
from portfolio_api.shared.database import Base

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)


class AuditEventModel(Base):
    __tablename__ = "audit_events"
    __table_args__ = (
        is_hash("subject_hash"),
        CheckConstraint("jsonb_typeof(details) = 'object'", name="details_is_object"),
        Index("ix_audit_events_created_at", "created_at"),
    )

    id: Mapped[Id]
    event_type: Mapped[str] = mapped_column(String(40))
    subject_hash: Mapped[bytes | None] = mapped_column(LargeBinary)
    # JSON has no precise static type.
    details: Mapped[dict[str, Any]] = mapped_column(JSONB, server_default=text("'{}'"))
    created_at: Mapped[Timestamp]


class SqlAuditLog:
    """Commits after each event, so a refused or failed request is still recorded."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def record(
        self, event_type: str, now: datetime, subject: bytes | None = None, **details: str | bool
    ) -> None:
        """Never pass personal data. `subject` is the keyed hash of an address."""
        logger.info("Audit event: %s %s", event_type, details)
        self._session.add(
            AuditEventModel(
                event_type=event_type, subject_hash=subject, details=details, created_at=now
            )
        )
        self._session.commit()

    def delete_before(self, moment: datetime) -> None:
        self._session.execute(delete(AuditEventModel).where(AuditEventModel.created_at < moment))
        self._session.commit()
