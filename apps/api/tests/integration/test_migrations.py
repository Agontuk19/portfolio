from pathlib import Path

import psycopg
import pytest
from alembic import command
from alembic.config import Config


def test_database_is_at_the_latest_migration(migrated_database: str) -> None:
    with psycopg.connect(migrated_database.replace("+psycopg", "")) as connection:
        row = connection.execute("SELECT version_num FROM alembic_version").fetchone()

    assert row == ("0002",)


def test_migrations_refuse_the_pooled_address(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("PORTFOLIO_ENVIRONMENT", "ci")
    monkeypatch.setenv("PORTFOLIO_DATABASE_URL", "postgresql://u@ep-a-pooler.db.test/d")

    with pytest.raises(RuntimeError, match="direct database address"):
        command.upgrade(Config(Path(__file__).parents[2] / "alembic.ini"), "head")
