from time import perf_counter
from typing import TYPE_CHECKING

from sqlalchemy import BigInteger, and_, func, or_, select, text

from portfolio_api.modules.insights.application.reading import SecurityEvent
from portfolio_api.modules.media.public import stored_bytes
from portfolio_api.shared.audit import AuditEventModel

if TYPE_CHECKING:
    from datetime import datetime

    from sqlalchemy import ColumnElement
    from sqlalchemy.orm import Session

_MAINTENANCE = "maintenance_completed"
_IS_SUSPICIOUS = or_(
    AuditEventModel.event_type.in_(("login_throttled", "second_factor_throttled")),
    and_(
        AuditEventModel.event_type == "login_succeeded",
        AuditEventModel.details["after_wrong_codes"].as_boolean(),
    ),
)


class SqlSystemProbe:
    def __init__(self, session: Session) -> None:
        self._session = session

    def response_ms(self) -> float:
        # Opens the connection first, so that only the answer is measured.
        self._session.connection()
        started = perf_counter()
        self._session.execute(text("SELECT 1"))
        return round((perf_counter() - started) * 1000, 1)

    def database_bytes(self) -> int:
        size = func.pg_database_size(func.current_database(), type_=BigInteger)
        return self._session.scalars(select(size)).one()

    def media_bytes(self) -> int:
        return stored_bytes(self._session)

    def last_maintenance(self) -> datetime | None:
        return self._last(_MAINTENANCE)

    def last_export(self) -> datetime | None:
        return self._last("export_completed")

    def _last(self, event_type: str) -> datetime | None:
        return self._session.scalar(
            select(func.max(AuditEventModel.created_at)).where(
                AuditEventModel.event_type == event_type
            )
        )

    def recent_events(self, limit: int) -> list[SecurityEvent]:
        return self._events(AuditEventModel.event_type != _MAINTENANCE, limit)

    def suspicious_events(self, since: datetime, limit: int) -> list[SecurityEvent]:
        return self._events(and_(AuditEventModel.created_at >= since, _IS_SUSPICIOUS), limit)

    def _events(self, condition: ColumnElement[bool], limit: int) -> list[SecurityEvent]:
        rows = self._session.scalars(
            select(AuditEventModel)
            .where(condition)
            .order_by(AuditEventModel.created_at.desc(), AuditEventModel.id)
            .limit(limit)
        )
        return [SecurityEvent(row.event_type, row.details, row.created_at) for row in rows]
