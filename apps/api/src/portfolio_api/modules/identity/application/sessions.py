"""Opaque sessions: only a hash of the token is stored."""

import hashlib
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import TYPE_CHECKING

from portfolio_api.modules.identity.application.errors import SessionRequiredError

if TYPE_CHECKING:
    from uuid import UUID

    from portfolio_api.modules.identity.application.ports import (
        AuditLog,
        Session,
        Sessions,
        Transaction,
    )

IDLE_LIMIT = timedelta(minutes=60)
ABSOLUTE_LIMIT = timedelta(hours=12)
_TOUCH_INTERVAL = timedelta(minutes=1)


@dataclass(frozen=True)
class NewSession:
    token: str
    expires_at: datetime


def _hash(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


def open_session(sessions: Sessions, account_id: UUID, now: datetime) -> NewSession:
    """Create a session. The caller commits."""
    opened = NewSession(secrets.token_urlsafe(32), now + ABSOLUTE_LIMIT)
    sessions.add(account_id, _hash(opened.token), now, opened.expires_at)
    return opened


def resume_session(
    sessions: Sessions, transaction: Transaction, token: str | None, now: datetime
) -> Session:
    """Find the caller's session, or refuse."""
    session = sessions.find(_hash(token)) if token else None
    if session is None or now >= session.expires_at or now - session.last_seen_at >= IDLE_LIMIT:
        raise SessionRequiredError
    if now - session.last_seen_at >= _TOUCH_INTERVAL:
        sessions.touch(session.id, now)
        transaction.commit()
    return session


def sign_out(
    sessions: Sessions, audit: AuditLog, transaction: Transaction, session: Session, now: datetime
) -> None:
    sessions.delete(session.id)
    transaction.commit()
    audit.record("logout", now)
