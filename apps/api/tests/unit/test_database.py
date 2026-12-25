from pathlib import Path
from typing import TYPE_CHECKING

import pytest
from pydantic import PostgresDsn
from sqlalchemy import event

from portfolio_api.shared.config import Settings
from portfolio_api.shared.database import create_database_engine

if TYPE_CHECKING:
    from portfolio_api.shared.config import Environment


class _StopBeforeConnectingError(Exception):
    pass


def _connection_options(environment: Environment, url: str) -> dict[str, object]:
    engine = create_database_engine(
        Settings(environment=environment, database_url=PostgresDsn(url))
    )
    seen: dict[str, object] = {}

    @event.listens_for(engine, "do_connect")
    def capture(*arguments: object) -> None:
        options = arguments[-1]
        assert isinstance(options, dict)
        seen.update(options)
        raise _StopBeforeConnectingError

    with pytest.raises(_StopBeforeConnectingError):
        engine.connect()
    return seen


def test_deployed_connections_always_verify_the_certificate() -> None:
    options = _connection_options("production", "postgresql://u:p@db.test/d?sslmode=disable")

    assert options["sslmode"] == "verify-full"
    assert Path(str(options["sslrootcert"])).is_file()


def test_statements_are_never_prepared_for_the_pooler() -> None:
    options = _connection_options("local", "postgresql://u@localhost/d")

    assert options["prepare_threshold"] is None
    assert "sslmode" not in options
