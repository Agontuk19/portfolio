"""Shared fixtures. Tests that use `migrated_database` need PostgreSQL."""

import os
from pathlib import Path
from typing import TYPE_CHECKING

import psycopg
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from psycopg import sql
from pydantic import PostgresDsn

from portfolio_api.main import build_app
from portfolio_api.shared.config import Settings

if TYPE_CHECKING:
    from collections.abc import Iterator

_SERVER = os.environ.get(
    "PORTFOLIO_TEST_DATABASE_SERVER", "portfolio:local-development-only@localhost:5432"
)
_TEST_DATABASE = "portfolio_test"
# Nothing listens on port 1, so connections are refused immediately.
_UNREACHABLE_URL = "postgresql+psycopg://nobody@127.0.0.1:1/none"


def _client(database_url: str) -> TestClient:
    settings = Settings(environment="ci", database_url=PostgresDsn(database_url))
    return TestClient(build_app(settings), raise_server_exceptions=False)


@pytest.fixture(scope="session")
def database_server() -> str:
    """User, password, host and port of a server where tests may create databases."""
    return _SERVER


@pytest.fixture(scope="session")
def migrated_database() -> str:
    """Recreate the test database and build its schema by running every migration."""
    name = sql.Identifier(_TEST_DATABASE)
    with psycopg.connect(f"postgresql://{_SERVER}/postgres", autocommit=True) as connection:
        connection.execute(sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(name))
        connection.execute(sql.SQL("CREATE DATABASE {}").format(name))

    url = f"postgresql+psycopg://{_SERVER}/{_TEST_DATABASE}"
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("PORTFOLIO_ENVIRONMENT", "ci")
        patch.setenv("PORTFOLIO_DATABASE_URL", url)
        config = Config(Path(__file__).parents[1] / "alembic.ini")
        command.upgrade(config, "head")
        # Fails if the models and the migrated schema differ.
        command.check(config)
    return url


@pytest.fixture
def client(migrated_database: str) -> Iterator[TestClient]:
    with _client(migrated_database) as test_client:
        yield test_client


@pytest.fixture
def client_without_database() -> Iterator[TestClient]:
    with _client(_UNREACHABLE_URL) as test_client:
        yield test_client
