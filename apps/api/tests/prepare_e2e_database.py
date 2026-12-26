"""Prepares the end-to-end database: recreated, migrated and filled with the synthetic seed
and a synthetic administrator.

Playwright runs this before starting the API. It uses its own database, so development
content is never replaced.
"""

from datetime import UTC, datetime
from pathlib import Path

import psycopg
from alembic import command
from alembic.config import Config
from psycopg import sql
from sqlalchemy import make_url

from portfolio_api.modules.identity.application.provisioning import set_admin_account
from portfolio_api.modules.identity.infrastructure.credentials import Argon2PasswordHasher
from portfolio_api.modules.identity.infrastructure.repositories import SqlAccounts
from portfolio_api.shared.audit import SqlAuditLog
from portfolio_api.shared.config import Settings, load_settings
from portfolio_api.shared.database import create_database_engine, create_session_factory
from portfolio_api.tasks import import_content_file

API = Path(__file__).resolve().parents[1]

# The website's tests sign in with these. The account exists only in the test database.
EMAIL = "owner@example.test"
PASSWORD = "synthetic owner passphrase"


def create_account(settings: Settings) -> None:
    engine = create_database_engine(settings)
    with create_session_factory(engine)() as session:
        set_admin_account(
            SqlAccounts(session),
            Argon2PasswordHasher(),
            SqlAuditLog(session),
            session,
            EMAIL,
            PASSWORD,
            "Example",
            datetime.now(UTC),
            reset=True,
        )
    engine.dispose()


def main() -> None:
    settings = load_settings()
    url = make_url(str(settings.database_url))
    if url.database != "portfolio_e2e":
        raise SystemExit("PORTFOLIO_DATABASE_URL must name the portfolio_e2e database.")
    server = url.set(drivername="postgresql", database="postgres")
    name = sql.Identifier(url.database)
    with psycopg.connect(server.render_as_string(hide_password=False), autocommit=True) as db:
        db.execute(sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(name))
        db.execute(sql.SQL("CREATE DATABASE {}").format(name))
    command.upgrade(Config(API / "alembic.ini"), "head")
    result = import_content_file(API / "seed" / "development.json", settings)
    create_account(settings)
    print(f"End-to-end database ready with {result.projects} projects.")  # noqa: T201


if __name__ == "__main__":
    main()
