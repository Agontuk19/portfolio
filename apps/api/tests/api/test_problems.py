from typing import TYPE_CHECKING

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from pydantic import PostgresDsn, SecretStr

from portfolio_api.main import build_app
from portfolio_api.shared.config import (
    DEVELOPMENT_TOTP_SECRET,
    ServerSettings,
)
from portfolio_api.shared.problems import install_problem_handlers

if TYPE_CHECKING:
    from portfolio_api.shared.config import Environment


@pytest.fixture
def failing_client() -> TestClient:
    app = FastAPI()
    install_problem_handlers(app)

    @app.get("/limited")
    def limited(size: int) -> int:
        return size

    @app.get("/broken")
    def broken() -> None:
        raise RuntimeError("secret detail")

    return TestClient(app, raise_server_exceptions=False)


def test_unknown_path_is_a_problem(client_without_database: TestClient) -> None:
    response = client_without_database.get("/missing")

    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


def test_validation_problem_names_the_field_but_not_the_value(failing_client: TestClient) -> None:
    response = failing_client.get("/limited", params={"size": "private-value"})

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "size"
    assert "private-value" not in response.text


def test_unexpected_error_reveals_nothing(failing_client: TestClient) -> None:
    response = failing_client.get("/broken")

    assert response.status_code == 500
    assert response.json()["code"] == "internal_error"
    assert "secret detail" not in response.text


@pytest.mark.parametrize(("environment", "status"), [("local", 200), ("production", 404)])
def test_interactive_documentation_is_local_only(environment: Environment, status: int) -> None:
    settings = ServerSettings(
        environment=environment,
        database_url=PostgresDsn("postgresql+psycopg://u@localhost/d"),
        totp_secret=SecretStr(DEVELOPMENT_TOTP_SECRET[::-1]),
        address_hash_key=SecretStr("a" * 32),
        cron_secret=SecretStr("b" * 32),
    )

    client = TestClient(build_app(settings))

    assert client.get("/docs").status_code == status
    assert client.get("/openapi.json").status_code == status
