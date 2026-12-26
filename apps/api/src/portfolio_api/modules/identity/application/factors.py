"""Checks both factors together, for signing in and for changing the password."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Literal

from portfolio_api.modules.identity.domain.second_factor import Outcome, judge_code

if TYPE_CHECKING:
    from datetime import datetime

    from portfolio_api.modules.identity.application.ports import (
        Account,
        Accounts,
        CodeChecker,
        PasswordHasher,
        Transaction,
    )


@dataclass(frozen=True)
class Confirmed:
    account: Account
    wrong_codes_before: int


@dataclass(frozen=True)
class Refused:
    # For the audit log only. The caller must not reveal it.
    reason: Literal["password", "code", "throttled"]


@dataclass(frozen=True)
class FactorCheck:
    accounts: Accounts
    hasher: PasswordHasher
    codes: CodeChecker
    transaction: Transaction

    def confirm(
        self, password: str, code: str, now: datetime, email: str | None = None
    ) -> Confirmed | Refused:
        """Verify the password, then the code.

        When confirmed, the account is still locked and nothing is committed, so the caller
        can finish in the same transaction. When refused, the failure is already stored.
        """
        found = self.accounts.find()
        # Hashing is slow, so hold neither a connection nor a lock meanwhile.
        self.transaction.commit()
        known = found if email is None or (found and found.email == email) else None
        matches = self.hasher.verify(known.password_hash if known else None, password)

        # The same steps follow a wrong password, so that timing does not tell them apart.
        account = self.accounts.lock()
        step = self.codes.matching_step(code, now)
        if (
            account is None
            or known is None
            or not matches
            # The password was changed between the two reads.
            or account.password_hash != known.password_hash
        ):
            self.transaction.commit()
            return Refused("password")

        verdict = judge_code(account.second_factor, step, now)
        self.accounts.save_second_factor(account.id, verdict.state)
        if verdict.outcome is Outcome.ACCEPTED:
            return Confirmed(account, verdict.wrong_codes_before)
        self.transaction.commit()
        return Refused("throttled" if verdict.outcome is Outcome.THROTTLED else "code")
