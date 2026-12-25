import subprocess
from pathlib import Path
from typing import TYPE_CHECKING

import psycopg
import pytest

from portfolio_api import tasks
from portfolio_api.tasks import API_ROLE, MIGRATION_ROLE, create_database_roles, role_urls

if TYPE_CHECKING:
    from collections.abc import Iterator

_DATABASE = "portfolio_roles_test"
_ADMIN = "portfolio_roles_admin"


@pytest.fixture
def admin_url(database_server: str) -> Iterator[str]:
    """A database owned by a role with the rights of Neon's owner role, not a superuser."""
    with psycopg.connect(f"postgresql://{database_server}/postgres", autocommit=True) as server:

        def clean_up() -> None:
            server.execute(f"DROP DATABASE IF EXISTS {_DATABASE} WITH (FORCE)")
            for role in (API_ROLE, MIGRATION_ROLE, _ADMIN):
                server.execute(f"DROP ROLE IF EXISTS {role}")

        clean_up()
        server.execute(f"CREATE ROLE {_ADMIN} LOGIN CREATEROLE PASSWORD 'test-only'")
        server.execute(f"CREATE DATABASE {_DATABASE} OWNER {_ADMIN}")
        yield f"postgresql://{_ADMIN}:test-only@{database_server.rpartition('@')[2]}/{_DATABASE}"
        clean_up()


def _logins(admin_url: str) -> dict[str, str]:
    # Local PostgreSQL has no pooler, and its host has a single label.
    return role_urls(admin_url, create_database_roles(admin_url))


def test_api_role_can_use_tables_but_not_change_the_schema(admin_url: str) -> None:
    logins = _logins(admin_url)
    with psycopg.connect(logins[MIGRATION_ROLE]) as migrate:
        migrate.execute("CREATE TABLE notes (body text)")

    with psycopg.connect(logins[API_ROLE], autocommit=True) as api:
        api.execute("INSERT INTO notes VALUES ('hello')")
        assert api.execute("SELECT body FROM notes").fetchone() == ("hello",)
        for statement in ("CREATE TABLE more (id int)", "DROP TABLE notes", "TRUNCATE notes"):
            with pytest.raises(psycopg.errors.InsufficientPrivilege):
                api.execute(statement)


def test_running_again_replaces_the_passwords(admin_url: str) -> None:
    old, new = _logins(admin_url), _logins(admin_url)

    with pytest.raises(psycopg.OperationalError):
        psycopg.connect(old[API_ROLE])
    psycopg.connect(new[API_ROLE]).close()


def test_addresses_are_pooled_only_for_the_api() -> None:
    urls = role_urls(
        "postgresql://owner:pw@ep-a-pooler.region.aws.neon.tech/portfolio?sslmode=require",
        {MIGRATION_ROLE: "m", API_ROLE: "a"},
    )

    assert urls == {
        MIGRATION_ROLE: "postgresql://portfolio_migrate:m@ep-a.region.aws.neon.tech/portfolio",
        API_ROLE: "postgresql://portfolio_api:a@ep-a-pooler.region.aws.neon.tech/portfolio",
    }


def test_command_hands_over_addresses_without_printing_them(
    admin_url: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    clipboard: list[str] = []

    def copy(*_: object, input: str, **__: object) -> None:  # noqa: A002 -- name used by subprocess
        clipboard.append(input)

    monkeypatch.setattr("sys.argv", ["tasks", "create-database-roles"])
    monkeypatch.setattr(tasks, "CLIPBOARD_COMMAND", Path(__file__))
    monkeypatch.setattr(tasks, "getpass", lambda _: admin_url)
    monkeypatch.setattr("builtins.input", print)
    monkeypatch.setattr(subprocess, "run", copy)

    assert tasks.main() == 0

    api_url, migration_url, last = clipboard
    psycopg.connect(api_url).close()
    psycopg.connect(migration_url).close()
    assert last == ""
    assert "postgresql://" not in capsys.readouterr().out


def test_command_failure_does_not_reveal_the_address(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr("sys.argv", ["tasks", "create-database-roles"])
    monkeypatch.setattr(tasks, "CLIPBOARD_COMMAND", Path(__file__))
    monkeypatch.setattr(tasks, "getpass", lambda _: "postgresql://owner:hunter2@127.0.0.1:1/x")

    assert tasks.main() == 1

    output = capsys.readouterr()
    assert "OperationalError" in output.err
    assert "hunter2" not in output.err + output.out
