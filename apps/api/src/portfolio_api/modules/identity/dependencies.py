"""Composition for the identity module: binds its ports to implementations."""

from dataclasses import dataclass
from datetime import datetime
from typing import TYPE_CHECKING, Annotated

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import (
    Session as DatabaseSession,
)

from portfolio_api.modules.identity.application.change_password import ChangePassword
from portfolio_api.modules.identity.application.factors import FactorCheck
from portfolio_api.modules.identity.application.housekeeping import remove_expired
from portfolio_api.modules.identity.application.ports import Session  # noqa: TC001 -- FastAPI reads annotations at runtime
from portfolio_api.modules.identity.application.sessions import resume_session, sign_out
from portfolio_api.modules.identity.application.sign_in import SignIn
from portfolio_api.modules.identity.infrastructure.credentials import (
    Argon2PasswordHasher,
    TotpCodeChecker,
)
from portfolio_api.modules.identity.infrastructure.repositories import SqlAccounts, SqlSessions
from portfolio_api.shared.addresses import AddressHasher
from portfolio_api.shared.audit import SqlAuditLog
from portfolio_api.shared.clock import current_time
from portfolio_api.shared.database import request_session
from portfolio_api.shared.rate_limiting import SqlAttempts

if TYPE_CHECKING:
    from collections.abc import Callable

    from portfolio_api.shared.config import ServerSettings


@dataclass(frozen=True)
class Credentials:
    """Kept for the life of the process."""

    hasher: Argon2PasswordHasher
    codes: TotpCodeChecker
    hash_address: AddressHasher
    cron_secret: str


def create_credentials(settings: ServerSettings) -> Credentials:
    return Credentials(
        Argon2PasswordHasher(),
        TotpCodeChecker(settings.totp_secret.get_secret_value()),
        AddressHasher(settings.address_hash_key.get_secret_value()),
        settings.cron_secret.get_secret_value(),
    )


def credentials(request: Request) -> Credentials:
    found: Credentials = request.app.state.credentials
    return found


# FastAPI reads these at runtime, so they are plain assignments, not type statements.
Database = Annotated[DatabaseSession, Depends(request_session)]
Now = Annotated[datetime, Depends(current_time)]
Process = Annotated[Credentials, Depends(credentials)]
Bearer = Annotated[HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))]


def _factors(database: DatabaseSession, process: Credentials) -> FactorCheck:
    return FactorCheck(SqlAccounts(database), process.hasher, process.codes, database)


def sign_in(database: Database, process: Process) -> SignIn:
    return SignIn(
        _factors(database, process),
        SqlSessions(database),
        SqlAttempts(database),
        SqlAuditLog(database),
    )


def change_password(request: Request, database: Database, process: Process) -> ChangePassword:
    # Supplied by the application, because this module does not know the site's content.
    site_name: Callable[[DatabaseSession], str] = request.app.state.site_name
    return ChangePassword(
        _factors(database, process),
        SqlSessions(database),
        SqlAttempts(database),
        SqlAuditLog(database),
        site_name(database),
    )


def current_session(database: Database, bearer: Bearer, now: Now) -> Session:
    """Refuses the request unless it carries a valid session."""
    token = bearer.credentials if bearer else None
    return resume_session(SqlSessions(database), database, token, now)


def end_session(
    database: Database, session: Annotated[Session, Depends(current_session)], now: Now
) -> None:
    sign_out(SqlSessions(database), SqlAuditLog(database), database, session, now)


def clean_up(request: Request, database: Database, now: Now) -> Callable[[], None]:
    # Supplied by the application, because this module does not know the others.
    forget_visitors: Callable[[DatabaseSession, datetime], None] = request.app.state.forget_visitors

    def run() -> None:
        audit = SqlAuditLog(database)
        remove_expired(SqlSessions(database), SqlAttempts(database), audit, database, now)
        forget_visitors(database, now)
        audit.record("maintenance_completed", now)

    return run
