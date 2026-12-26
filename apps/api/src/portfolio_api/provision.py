"""Creates the only administrator account. The owner runs it on their own machine."""

import secrets
import sys
from datetime import UTC, datetime
from getpass import getpass
from typing import TYPE_CHECKING

import pyotp
from pydantic import PostgresDsn, TypeAdapter, ValidationError
from sqlalchemy.exc import SQLAlchemyError

from portfolio_api.modules.identity.application.provisioning import set_admin_account
from portfolio_api.modules.identity.domain.passwords import password_problem
from portfolio_api.modules.identity.infrastructure.credentials import (
    Argon2PasswordHasher,
    TotpCodeChecker,
)
from portfolio_api.modules.identity.infrastructure.repositories import SqlAccounts
from portfolio_api.modules.portfolio.public import site_name
from portfolio_api.shared.audit import SqlAuditLog
from portfolio_api.shared.config import DEVELOPMENT_TOTP_SECRET, Settings, load_settings
from portfolio_api.shared.database import create_database_engine, create_session_factory
from portfolio_api.shared.errors import AppError
from portfolio_api.shared.fields import Email

if TYPE_CHECKING:
    from collections.abc import Callable

type HandOver = Callable[[str, str], None]


def run_provisioning(hand_over: HandOver, *, production: bool, reset: bool) -> int:
    """Set up both factors, then create the account. `hand_over` passes on one secret."""
    try:
        email: str = TypeAdapter[str](Email).validate_python(
            input("Email address to sign in with: ")
        )
    except ValidationError:
        print("That is not an email address.", file=sys.stderr)
        return 1
    password = getpass("New password (input stays hidden): ")
    if problem := password_problem(password, (email,)):
        print(problem, file=sys.stderr)
        return 1
    if getpass("The same password again: ") != password:
        print("The passwords differ.", file=sys.stderr)
        return 1

    try:
        if production:
            _set_up_second_factor(hand_over, first_time=not reset)
            url = getpass("API connection string from Neon (input stays hidden): ").strip()
            settings = Settings(environment="production", database_url=PostgresDsn(url))
        else:
            settings = load_settings()
            print(f"Development always uses the published secret {DEVELOPMENT_TOTP_SECRET}.")
        _create_account(settings, email, password, reset=reset)
    except AppError as error:
        print(f"Failed: {error}", file=sys.stderr)
        return 1
    except (SQLAlchemyError, ValidationError) as error:
        # Messages can repeat parts of the address, so only the kind of failure is shown.
        print(f"Failed: {type(error).__name__}. Nothing was changed.", file=sys.stderr)
        return 1
    print("Done. Sign in now to confirm that it works.")
    return 0


def _set_up_second_factor(hand_over: HandOver, *, first_time: bool) -> None:
    secret = pyotp.random_base32()
    print("\nAdd this key to your authenticator app on TWO devices, as a time-based code:\n")
    print("    " + " ".join(secret[i : i + 4] for i in range(0, len(secret), 4)) + "\n")
    checker = TotpCodeChecker(secret)
    for device in ("first", "second"):
        while (
            checker.matching_step(input(f"Code from the {device} device: ").strip(), _now()) is None
        ):
            print("That code is wrong or expired. Try the next one.")

    hand_over("PORTFOLIO_TOTP_SECRET", secret)
    if first_time:
        hand_over("PORTFOLIO_ADDRESS_HASH_KEY", secrets.token_urlsafe(32))
        hand_over("CRON_SECRET", secrets.token_urlsafe(32))
    input("Now release the API again. When the release has finished, press Enter. ")


def _create_account(settings: Settings, email: str, password: str, *, reset: bool) -> None:
    engine = create_database_engine(settings)
    try:
        with create_session_factory(engine)() as session:
            set_admin_account(
                SqlAccounts(session),
                Argon2PasswordHasher(),
                SqlAuditLog(session),
                session,
                email,
                password,
                site_name(session),
                _now(),
                reset=reset,
            )
    finally:
        engine.dispose()


def _now() -> datetime:
    return datetime.now(UTC)
