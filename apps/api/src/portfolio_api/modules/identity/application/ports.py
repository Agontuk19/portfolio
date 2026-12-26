"""What the identity use cases need from the outside."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Protocol

if TYPE_CHECKING:
    from datetime import datetime
    from uuid import UUID

    from portfolio_api.modules.identity.domain.second_factor import SecondFactorState
    from portfolio_api.shared.limits import Attempt, Limit


@dataclass(frozen=True)
class Account:
    id: UUID
    email: str
    password_hash: str
    second_factor: SecondFactorState


@dataclass(frozen=True)
class Session:
    id: UUID
    account_id: UUID
    email: str
    last_seen_at: datetime
    expires_at: datetime


class Transaction(Protocol):
    def commit(self) -> None: ...


class Accounts(Protocol):
    """The table holds at most one account."""

    def find(self) -> Account | None: ...

    def lock(self) -> Account | None:
        """Read the account, holding its row until the transaction ends."""
        ...

    def save_second_factor(self, account_id: UUID, state: SecondFactorState) -> None: ...

    def save_password_hash(self, account_id: UUID, password_hash: str) -> None:
        """Store the same password under newer hashing parameters."""
        ...

    def change_password(self, account_id: UUID, password_hash: str, now: datetime) -> None: ...

    def replace(self, email: str, password_hash: str, now: datetime) -> None:
        """Create the account, or reset it completely, which ends every session."""
        ...


class Sessions(Protocol):
    def add(
        self, account_id: UUID, token_hash: bytes, now: datetime, expires_at: datetime
    ) -> None: ...

    def find(self, token_hash: bytes) -> Session | None: ...

    def touch(self, session_id: UUID, now: datetime) -> None: ...

    def delete(self, session_id: UUID) -> None: ...

    def delete_others(self, session_id: UUID) -> None: ...

    def delete_expired(self, now: datetime, idle_since: datetime) -> None: ...


class Attempts(Protocol):
    """Counters shared by all instances. Each call is its own transaction."""

    def count(self, limit: Limit, subject: bytes, now: datetime) -> Attempt: ...

    def clear(self, limit: Limit, subject: bytes) -> None: ...

    def delete_before(self, moment: datetime) -> None: ...


class AuditLog(Protocol):
    """Each event is its own transaction, so a refused request is still recorded."""

    def record(
        self, event_type: str, now: datetime, subject: bytes | None = None, **details: str | bool
    ) -> None: ...

    def delete_before(self, moment: datetime) -> None: ...


class PasswordHasher(Protocol):
    def hash(self, password: str) -> str: ...

    def verify(self, password_hash: str | None, password: str) -> bool:
        """Compare the password. Without a hash, do the same work and refuse."""
        ...

    def is_outdated(self, password_hash: str) -> bool: ...


class CodeChecker(Protocol):
    def matching_step(self, code: str, now: datetime) -> int | None:
        """The current or previous time step that the code belongs to."""
        ...
