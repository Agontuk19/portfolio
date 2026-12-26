from dataclasses import dataclass
from datetime import timedelta
from typing import TYPE_CHECKING

from portfolio_api.modules.identity.application.errors import InvalidCredentialsError
from portfolio_api.modules.identity.application.factors import FactorCheck, Refused
from portfolio_api.modules.identity.application.housekeeping import remove_expired
from portfolio_api.modules.identity.application.sessions import NewSession, open_session
from portfolio_api.shared.errors import RateLimitedError
from portfolio_api.shared.limits import Limit

if TYPE_CHECKING:
    from datetime import datetime

    from portfolio_api.modules.identity.application.ports import Attempts, AuditLog, Sessions

PER_ADDRESS = Limit("login_ip", 5, timedelta(minutes=15))
# Never blocks: with a single account, that would let anyone lock the owner out.
IN_TOTAL = Limit("login_total", 50, timedelta(hours=1))
# Records a delay once per address and window, so that a flood cannot fill the audit log.
DELAY_NOTICE = Limit("second_factor_notice", 1, timedelta(minutes=15))
_EVERYONE = bytes(32)
# From this many wrong codes on, a successful sign-in deserves the owner's attention.
_SUSPICIOUS_WRONG_CODES = 3


@dataclass(frozen=True)
class SignIn:
    factors: FactorCheck
    sessions: Sessions
    attempts: Attempts
    audit: AuditLog

    def __call__(
        self, email: str, password: str, code: str, address: bytes, now: datetime
    ) -> NewSession:
        """Open a session if both factors are right. `address` is a keyed hash."""
        # Counted before verifying, so that parallel guesses cannot pass together.
        attempt = self.attempts.count(PER_ADDRESS, address, now)
        if attempt.number > PER_ADDRESS.maximum:
            if attempt.number == PER_ADDRESS.maximum + 1:
                self.audit.record("login_throttled", now, address)
            raise RateLimitedError(attempt.retry_after)

        result = self.factors.confirm(password, code, now, email=email)
        if isinstance(result, Refused):
            self._record_failure(result, address, now)
            raise InvalidCredentialsError

        account, accounts = result.account, self.factors.accounts
        if self.factors.hasher.is_outdated(account.password_hash):
            accounts.save_password_hash(account.id, self.factors.hasher.hash(password))
        opened = open_session(self.sessions, account.id, now)
        self.factors.transaction.commit()

        self.attempts.clear(PER_ADDRESS, address)
        suspicious = result.wrong_codes_before >= _SUSPICIOUS_WRONG_CODES
        self.audit.record("login_succeeded", now, address, after_wrong_codes=suspicious)
        remove_expired(self.sessions, self.attempts, self.audit, self.factors.transaction, now)
        return opened

    def _record_failure(self, refused: Refused, address: bytes, now: datetime) -> None:
        if refused.reason == "throttled":
            if self.attempts.count(DELAY_NOTICE, address, now).number == 1:
                self.audit.record("second_factor_throttled", now, address)
        else:
            self.audit.record("login_failed", now, address, factor=refused.reason)
        if self.attempts.count(IN_TOTAL, _EVERYONE, now).number == IN_TOTAL.maximum + 1:
            self.audit.record("login_throttled", now, scope="total")
