import hashlib
from dataclasses import dataclass
from datetime import timedelta
from typing import TYPE_CHECKING

from portfolio_api.modules.identity.application.errors import ReauthenticationFailedError
from portfolio_api.modules.identity.application.factors import FactorCheck, Refused
from portfolio_api.modules.identity.domain.passwords import password_problem
from portfolio_api.shared.errors import InvalidContentError, RateLimitedError
from portfolio_api.shared.limits import Limit

if TYPE_CHECKING:
    from datetime import datetime

    from portfolio_api.modules.identity.application.ports import (
        Attempts,
        AuditLog,
        Session,
        Sessions,
    )

PER_ACCOUNT = Limit("password_change", 5, timedelta(minutes=15))


@dataclass(frozen=True)
class ChangePassword:
    factors: FactorCheck
    sessions: Sessions
    attempts: Attempts
    audit: AuditLog
    site_name: str

    def __call__(self, session: Session, current: str, new: str, code: str, now: datetime) -> None:
        """Replace the password after checking both factors again, and end other sessions."""
        if problem := password_problem(new, (session.email, self.site_name)):
            raise InvalidContentError(problem)
        subject = hashlib.sha256(session.account_id.bytes).digest()
        attempt = self.attempts.count(PER_ACCOUNT, subject, now)
        if attempt.number > PER_ACCOUNT.maximum:
            raise RateLimitedError(attempt.retry_after)

        # Before the account is locked, because hashing is slow.
        new_hash = self.factors.hasher.hash(new)
        result = self.factors.confirm(current, code, now)
        if isinstance(result, Refused):
            if result.reason != "throttled":
                self.audit.record("login_failed", now, factor=result.reason)
            raise ReauthenticationFailedError

        self.factors.accounts.change_password(result.account.id, new_hash, now)
        self.sessions.delete_others(session.id)
        self.factors.transaction.commit()
        self.attempts.clear(PER_ACCOUNT, subject)
        self.audit.record("password_changed", now)
