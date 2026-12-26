"""Prepares the end-to-end database: recreated, migrated and filled with the synthetic seed.

Playwright runs this before starting the API. It uses its own database, so development
content is never replaced.
"""

from pathlib import Path

import psycopg
from alembic import command
from alembic.config import Config
from psycopg import sql
from sqlalchemy import make_url

from portfolio_api.shared.config import load_settings
from portfolio_api.tasks import import_content_file

API = Path(__file__).resolve().parents[1]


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
    print(f"End-to-end database ready with {result.projects} projects.")  # noqa: T201


if __name__ == "__main__":
    main()
