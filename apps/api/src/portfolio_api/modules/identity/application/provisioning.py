from typing import TYPE_CHECKING

from portfolio_api.modules.identity.domain.passwords import password_problem
from portfolio_api.shared.errors import AppError, InvalidContentError

if TYPE_CHECKING:
    from datetime import datetime

    from portfolio_api.modules.identity.application.ports import (
        Accounts,
        AuditLog,
        PasswordHasher,
        Transaction,
    )


class AccountExistsError(AppError):
    """An account is already there and the owner did not ask to replace it."""

    code = "account_exists"


def set_admin_account(
    accounts: Accounts,
    hasher: PasswordHasher,
    audit: AuditLog,
    transaction: Transaction,
    email: str,
    password: str,
    site_name: str,
    now: datetime,
    *,
    reset: bool,
) -> None:
    """Create the only account, or replace it and end its sessions when `reset` is set."""
    if problem := password_problem(password, (email, site_name)):
        raise InvalidContentError(problem)
    if accounts.find() is not None and not reset:
        raise AccountExistsError("An account already exists. Use --reset to replace it.")
    accounts.replace(email.lower(), hasher.hash(password), now)
    transaction.commit()
    audit.record("admin_account_set", now)
