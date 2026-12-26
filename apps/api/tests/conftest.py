"""Shared fixtures. Tests that use `migrated_database` need PostgreSQL."""

import os
from datetime import UTC, datetime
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
from portfolio_api.modules.identity.application.sessions import open_session
from portfolio_api.modules.identity.infrastructure.repositories import SqlAccounts, SqlSessions
from portfolio_api.shared.config import ServerSettings
from portfolio_api.shared.database import create_database_engine, create_session_factory
from portfolio_api.tasks import import_content_file

if TYPE_CHECKING:
    from collections.abc import Iterator

_SERVER = os.environ.get(
    "PORTFOLIO_TEST_DATABASE_SERVER", "portfolio:local-development-only@localhost:5432"
)
_TEST_DATABASE = "portfolio_test"
# Nothing listens on port 1, so connections are refused immediately.
_UNREACHABLE_URL = "postgresql+psycopg://nobody@127.0.0.1:1/none"


SEED_FILE = Path(__file__).parents[1] / "seed" / "development.json"
_CONTENT_TABLES = (
    "page_view_counts, visitor_counts, daily_visitors, "
    "admin_sessions, admin_users, rate_limit_counters, audit_events, "
    "project_skills, projects, skills, skill_categories, site_profile, "
    "experience_event_photos, experience_events, experiences, media_assets"
)


def ci_settings(database_url: str, media_directory: Path) -> ServerSettings:
    return ServerSettings(
        environment="ci",
        database_url=PostgresDsn(database_url),
        media_directory=media_directory,
    )


def _client(database_url: str, media_directory: Path) -> TestClient:
    settings = ci_settings(database_url, media_directory)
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
def media_directory(tmp_path: Path) -> Path:
    return tmp_path / "media"


@pytest.fixture
def empty_database(migrated_database: str) -> str:
    """The migrated database with no content, so each test starts from the same state."""
    with psycopg.connect(migrated_database.replace("+psycopg", "")) as connection:
        connection.execute(f"TRUNCATE {_CONTENT_TABLES} CASCADE")
    return migrated_database


@pytest.fixture
def seed_file() -> Path:
    return SEED_FILE


@pytest.fixture
def settings(empty_database: str, media_directory: Path) -> ServerSettings:
    """ServerSettings for an empty database, with images kept in a temporary folder."""
    return ci_settings(empty_database, media_directory)


@pytest.fixture
def client(empty_database: str, media_directory: Path) -> Iterator[TestClient]:
    with _client(empty_database, media_directory) as test_client:
        yield test_client


@pytest.fixture
def client_without_database(tmp_path: Path) -> Iterator[TestClient]:
    with _client(_UNREACHABLE_URL, tmp_path) as test_client:
        yield test_client


@pytest.fixture
def admin(settings: ServerSettings, seed_file: Path) -> Iterator[TestClient]:
    """The API with the seed content, signed in with a real session."""
    import_content_file(seed_file, settings)
    engine = create_database_engine(settings)
    now = datetime.now(UTC)
    with create_session_factory(engine)() as session:
        SqlAccounts(session).replace("owner@example.test", "not a hash", now)
        account = SqlAccounts(session).find()
        assert account is not None
        token = open_session(SqlSessions(session), account.id, now).token
        session.commit()
    engine.dispose()
    with TestClient(build_app(settings), raise_server_exceptions=False) as client:
        client.headers["Authorization"] = f"Bearer {token}"
        yield client
