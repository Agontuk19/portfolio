from datetime import datetime, timedelta
from typing import TYPE_CHECKING

from portfolio_api.modules.identity.application.sessions import IDLE_LIMIT

if TYPE_CHECKING:
    from portfolio_api.modules.identity.application.ports import (
        Attempts,
        AuditLog,
        Sessions,
        Transaction,
    )

KEEP_COUNTERS = timedelta(hours=24)
KEEP_EVENTS = timedelta(days=90)


def remove_expired(
    sessions: Sessions,
    attempts: Attempts,
    audit: AuditLog,
    transaction: Transaction,
    now: datetime,
) -> None:
    """Delete what the retention rules no longer allow to be kept."""
    sessions.delete_expired(now, now - IDLE_LIMIT)
    transaction.commit()
    attempts.delete_before(now - KEEP_COUNTERS)
    audit.delete_before(now - KEEP_EVENTS)
