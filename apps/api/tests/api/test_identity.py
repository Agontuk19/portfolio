"""Signing in, sessions and password changes, against a real database."""

import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any

import psycopg
import pyotp
import pytest
from fastapi.testclient import TestClient

from portfolio_api.main import build_app
from portfolio_api.modules.identity.application.provisioning import (
    AccountExistsError,
    set_admin_account,
)
from portfolio_api.modules.identity.infrastructure.credentials import (
    Argon2PasswordHasher,
    HashingBusyError,
)
from portfolio_api.modules.identity.infrastructure.repositories import SqlAccounts
from portfolio_api.shared.audit import SqlAuditLog
from portfolio_api.shared.clock import current_time
from portfolio_api.shared.config import DEVELOPMENT_TOTP_SECRET, ServerSettings
from portfolio_api.shared.database import create_database_engine, create_session_factory

if TYPE_CHECKING:
    from collections.abc import Iterator

    from httpx2 import Response

EMAIL = "owner@example.test"
PASSWORD = "correct horse battery staple"
NEW_PASSWORD = "a different long password"
CRON = {"Authorization": "Bearer local-development-only-not-a-secret"}


class Owner:
    """Drives the API as the website would, with a clock that the test controls."""

    def __init__(self, client: TestClient, settings: ServerSettings) -> None:
        self.client = client
        self.settings = settings
        self.now = datetime(2026, 12, 26, 12, 0, tzinfo=UTC)

    def code(self, step: int = 0) -> str:
        return pyotp.TOTP(DEVELOPMENT_TOTP_SECRET).generate_otp(
            int(self.now.timestamp()) // 30 + step
        )

    def wrong_code(self) -> str:
        return "000000" if "000000" not in {self.code(), self.code(-1)} else "000001"

    def wait(self, **duration: float) -> None:
        self.now += timedelta(**duration)

    def login(
        self,
        password: str = PASSWORD,
        code: str | None = None,
        email: str = EMAIL,
        address: str = "192.0.2.1",
    ) -> Response:
        return self.client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": password, "totp_code": code or self.code()},
            headers={"X-Client-IP": address},
        )

    def token(self) -> str:
        response = self.login()
        assert response.status_code == 200, response.text
        self.wait(seconds=30)
        token: str = response.json()["token"]
        return token

    def session(self, token: str) -> Response:
        return self.client.get("/api/v1/auth/session", headers=bearer(token))

    def change_password(self, token: str, code: str | None = None, **changes: str) -> Response:
        body = {
            "current_password": PASSWORD,
            "new_password": NEW_PASSWORD,
            "totp_code": code or self.code(),
        }
        return self.client.put("/api/v1/auth/password", json=body | changes, headers=bearer(token))

    def provision(self, email: str = EMAIL, password: str = PASSWORD, *, reset: bool) -> None:
        engine = create_database_engine(self.settings)
        try:
            with create_session_factory(engine)() as session:
                set_admin_account(
                    SqlAccounts(session),
                    Argon2PasswordHasher(),
                    SqlAuditLog(session),
                    session,
                    email,
                    password,
                    "Example",
                    self.now,
                    reset=reset,
                )
        finally:
            engine.dispose()

    def query(self, statement: str) -> list[tuple[Any, ...]]:
        address = str(self.settings.database_url).replace("+psycopg", "")
        with psycopg.connect(address) as connection:
            return connection.execute(statement.encode()).fetchall()

    def events(self) -> list[tuple[str, dict[str, object]]]:
        return [
            (name, details)
            for name, details in self.query(
                "SELECT event_type, details FROM audit_events ORDER BY created_at, ctid"
            )
        ]


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def stranger(settings: ServerSettings) -> Iterator[Owner]:
    """The API before any account exists."""
    app = build_app(settings)
    with TestClient(app, raise_server_exceptions=False) as client:
        owner = Owner(client, settings)
        app.dependency_overrides[current_time] = lambda: owner.now
        yield owner


@pytest.fixture
def owner(stranger: Owner) -> Owner:
    stranger.provision(reset=False)
    return stranger


def test_nobody_can_sign_in_before_an_account_exists(stranger: Owner) -> None:
    assert stranger.login().status_code == 401


def test_both_factors_open_a_session(owner: Owner) -> None:
    response = owner.login(email="  Owner@Example.test ")

    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "no-store"
    token = response.json()["token"]
    assert owner.session(token).json() == {"email": EMAIL, "expires_at": "2026-12-27T00:00:00Z"}
    assert owner.query("SELECT token_hash FROM admin_sessions") == [
        (hashlib.sha256(token.encode()).digest(),)
    ]


def test_every_failure_looks_the_same(owner: Owner) -> None:
    failures = [
        owner.login(email="someone@example.test"),
        owner.login(password="wrong"),
        owner.login(code=owner.wrong_code()),
    ]
    owner.token()
    failures.append(owner.login(code=owner.code(-1)))

    assert {failure.status_code for failure in failures} == {401}
    assert len({failure.text for failure in failures}) == 1
    assert failures[0].json()["code"] == "invalid_credentials"
    assert owner.query("SELECT count(*) FROM admin_sessions") == [(1,)]


def test_a_wrong_password_does_not_use_up_the_code(owner: Owner) -> None:
    assert owner.login(password="wrong").status_code == 401
    assert owner.login().status_code == 200
    assert owner.login().status_code == 401


def test_simultaneous_requests_cannot_share_a_code(owner: Owner) -> None:
    with ThreadPoolExecutor(2) as pool:
        attempts = [pool.submit(owner.login, address=f"192.0.2.{i}") for i in range(2)]

    assert sorted(attempt.result().status_code for attempt in attempts) == [200, 401]


@pytest.mark.parametrize(
    "change",
    [
        {"totp_code": "12345"},
        {"totp_code": "12345a"},
        {"email": "x"},
        {"remember": "yes"},
        {"password": "private-value\ud800"},
    ],
)
def test_malformed_input_is_refused_without_repeating_it(
    owner: Owner, change: dict[str, str]
) -> None:
    body = {"email": EMAIL, "password": "private-value", "totp_code": "123456"} | change

    # ASCII escapes, as a hostile client could send, carry even half a character.
    response = owner.client.post(
        "/api/v1/auth/login",
        content=json.dumps(body),
        headers={"X-Client-IP": "192.0.2.1", "Content-Type": "application/json"},
    )

    assert response.status_code == 422
    assert "private-value" not in response.text


def test_the_visitor_address_is_required(owner: Owner) -> None:
    body = {"email": EMAIL, "password": PASSWORD, "totp_code": owner.code()}

    assert owner.client.post("/api/v1/auth/login", json=body).status_code == 422


def test_an_address_is_limited_after_five_failures(owner: Owner) -> None:
    for _ in range(5):
        assert owner.login(password="wrong").status_code == 401

    limited = [owner.login(), owner.login()]

    assert [response.status_code for response in limited] == [429, 429]
    assert limited[0].json()["code"] == "rate_limited"
    assert limited[0].headers["Retry-After"] == "900"
    assert [name for name, _ in owner.events()].count("login_throttled") == 1
    # Others are not affected, and the limit ends with its window.
    assert owner.login(address="198.51.100.1").status_code == 200
    owner.wait(minutes=15)
    assert owner.login().status_code == 200


def test_simultaneous_guesses_cannot_pass_the_limit(owner: Owner) -> None:
    with ThreadPoolExecutor(4) as pool:
        attempts = [pool.submit(owner.login, password="wrong") for _ in range(12)]

    codes = [attempt.result().status_code for attempt in attempts]
    assert codes.count(429) == 7
    # The rest were refused, or turned away while two passwords were being checked.
    assert set(codes) <= {401, 429, 503}


def test_success_clears_the_address_counter(owner: Owner) -> None:
    for _ in range(4):
        owner.login(password="wrong")
    owner.token()

    for _ in range(5):
        assert owner.login(password="wrong").status_code == 401


def test_the_total_limit_only_records(owner: Owner) -> None:
    owner.query(
        "INSERT INTO rate_limit_counters VALUES"  # noqa: S608 -- a constant
        f" ('login_total', '\\x{'00' * 32}', '2026-12-26 12:00Z', 50) RETURNING 1"
    )

    owner.login(password="wrong")

    assert ("login_throttled", {"scope": "total"}) in owner.events()
    assert owner.login().status_code == 200


def test_wrong_codes_delay_even_the_right_one(owner: Owner) -> None:
    for i in range(5):
        owner.login(code=owner.wrong_code(), address=f"198.51.100.{i}")

    during = owner.login()
    owner.login()
    owner.wait(minutes=1)
    after = owner.login()

    assert during.status_code == 401
    assert during.json()["code"] == "invalid_credentials"
    assert after.status_code == 200
    names = [name for name, _ in owner.events()]
    assert names.count("second_factor_throttled") == 1
    assert ("login_succeeded", {"after_wrong_codes": True}) in owner.events()


def test_wrong_passwords_never_cause_the_delay(owner: Owner) -> None:
    for i in range(8):
        owner.login(password="wrong", code=owner.wrong_code(), address=f"198.51.100.{i}")

    assert owner.login().status_code == 200


def test_a_code_is_refused_after_counters_become_unreadable(
    client_without_database: TestClient,
) -> None:
    response = client_without_database.post(
        "/api/v1/auth/login",
        json={"email": EMAIL, "password": PASSWORD, "totp_code": "123456"},
        headers={"X-Client-IP": "192.0.2.1"},
    )

    assert response.status_code == 503


def test_busy_hashing_asks_to_retry(owner: Owner, monkeypatch: pytest.MonkeyPatch) -> None:
    def busy(*_: object) -> bool:
        raise HashingBusyError

    monkeypatch.setattr(Argon2PasswordHasher, "verify", busy)

    response = owner.login()

    assert response.status_code == 503
    assert response.headers["Retry-After"] == "1"


def test_an_outdated_hash_is_replaced_at_sign_in(
    owner: Owner, monkeypatch: pytest.MonkeyPatch
) -> None:
    before = owner.query("SELECT password_hash FROM admin_users")
    monkeypatch.setattr(Argon2PasswordHasher, "is_outdated", lambda *_: True)

    owner.token()

    assert owner.query("SELECT password_hash FROM admin_users") != before
    owner.token()


@pytest.mark.parametrize("token", ["", "unknown"])
def test_requests_need_a_known_session(owner: Owner, token: str) -> None:
    response = owner.client.get("/api/v1/auth/session", headers=bearer(token) if token else {})

    assert response.status_code == 401
    assert response.json()["code"] == "session_required"


def test_an_idle_session_ends(owner: Owner) -> None:
    token = owner.token()
    owner.wait(minutes=59)
    assert owner.session(token).status_code == 200
    owner.wait(minutes=59)
    assert owner.session(token).status_code == 200
    owner.wait(minutes=60)
    assert owner.session(token).status_code == 401


def test_a_busy_session_still_ends_after_twelve_hours(owner: Owner) -> None:
    token = owner.token()
    for _ in range(15):
        owner.wait(minutes=45)
        assert owner.session(token).status_code == 200
    owner.wait(minutes=45)

    assert owner.session(token).status_code == 401


def test_logout_ends_the_session(owner: Owner) -> None:
    token = owner.token()

    response = owner.client.post("/api/v1/auth/logout", headers=bearer(token))

    assert response.status_code == 204
    assert owner.session(token).status_code == 401
    assert owner.query("SELECT count(*) FROM admin_sessions") == [(0,)]


def test_changing_the_password_ends_other_sessions(owner: Owner) -> None:
    other, current = owner.token(), owner.token()

    assert owner.change_password(current).status_code == 204

    assert owner.session(current).status_code == 200
    assert owner.session(other).status_code == 401
    owner.wait(seconds=30)
    assert owner.login().status_code == 401
    assert owner.login(password=NEW_PASSWORD).status_code == 200
    assert ("password_changed", {}) in owner.events()


def test_changing_the_password_needs_both_factors(owner: Owner) -> None:
    token = owner.token()

    failures = [
        owner.change_password(token, current_password="wrong"),
        owner.change_password(token, code=owner.wrong_code()),
    ]

    assert {failure.status_code for failure in failures} == {422}
    assert {failure.json()["code"] for failure in failures} == {"reauthentication_failed"}
    assert owner.login().status_code == 200


@pytest.mark.parametrize("new", ["too short", EMAIL])
def test_an_unacceptable_password_is_explained(owner: Owner, new: str) -> None:
    response = owner.change_password(owner.token(), new_password=new)

    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"


def test_the_site_name_is_not_an_acceptable_password(owner: Owner) -> None:
    owner.query(
        "INSERT INTO site_profile (display_name, headline) VALUES"
        " ('Example Person Portfolio', 'x') RETURNING 1"
    )

    response = owner.change_password(owner.token(), new_password="example person portfolio")

    assert response.json()["code"] == "validation_error"


def test_password_changes_are_limited(owner: Owner) -> None:
    token = owner.token()
    for _ in range(5):
        owner.change_password(token, current_password="wrong")

    assert owner.change_password(token).status_code == 429


def test_the_delay_also_applies_to_password_changes(owner: Owner) -> None:
    token = owner.token()
    for i in range(5):
        owner.login(code=owner.wrong_code(), address=f"198.51.100.{i}")

    during = owner.change_password(token)
    owner.wait(minutes=1)

    assert during.json()["code"] == "reauthentication_failed"
    assert owner.change_password(token).status_code == 204


def test_changing_the_password_needs_a_session(owner: Owner) -> None:
    assert owner.change_password("unknown").status_code == 401


def test_events_hold_no_personal_data(owner: Owner) -> None:
    owner.login(password="wrong")
    owner.token()

    stored = str(owner.query("SELECT * FROM audit_events"))

    assert [name for name, _ in owner.events()] == [
        "admin_account_set",
        "login_failed",
        "login_succeeded",
    ]
    for private in (EMAIL, PASSWORD, "192.0.2.1"):
        assert private not in stored


def test_an_account_is_replaced_only_on_request(owner: Owner) -> None:
    token = owner.token()

    with pytest.raises(AccountExistsError):
        owner.provision("new@example.test", NEW_PASSWORD, reset=False)
    assert owner.session(token).status_code == 200
    owner.provision("new@example.test", NEW_PASSWORD, reset=True)

    assert owner.session(token).status_code == 401
    assert owner.login().status_code == 401
    assert owner.login(email="new@example.test", password=NEW_PASSWORD).status_code == 200


def test_maintenance_removes_only_what_expired(owner: Owner) -> None:
    owner.token()
    owner.login(password="wrong")
    owner.wait(days=91)
    owner.login(password="wrong")

    response = owner.client.get("/internal/maintenance", headers=CRON)

    assert response.status_code == 204
    assert owner.query("SELECT count(*) FROM admin_sessions") == [(0,)]
    assert {name for name, _ in owner.events()} == {"login_failed", "maintenance_completed"}
    assert owner.query("SELECT DISTINCT scope FROM rate_limit_counters ORDER BY 1") == [
        ("login_ip",),
        ("login_total",),
    ]


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer guess"}])
def test_maintenance_refuses_strangers(owner: Owner, headers: dict[str, str]) -> None:
    assert owner.client.get("/internal/maintenance", headers=headers).status_code == 401
