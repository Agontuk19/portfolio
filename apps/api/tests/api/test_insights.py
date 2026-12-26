"""Counting visits, and what the owner sees of them, against a real database."""

from datetime import UTC, date, datetime, timedelta
from typing import TYPE_CHECKING, Any, cast

import psycopg
import pytest

from portfolio_api.shared.clock import current_time

if TYPE_CHECKING:
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from httpx2 import Response

    from portfolio_api.shared.config import ServerSettings

VIEWS = "/api/v1/page-views"
VISITS = "/api/v1/admin/visits"
SYSTEM = "/api/v1/admin/system"
CRON = {"Authorization": "Bearer local-development-only-not-a-secret"}


def view(client: TestClient, address: str = "192.0.2.1", agent: str = "A", **body: str) -> Response:
    return client.post(
        VIEWS,
        json={"path": "/", "source_type": "direct", "device": "phone", "country": "BD"} | body,
        headers={"X-Client-IP": address, "X-Client-Agent": agent},
    )


def application(client: TestClient) -> FastAPI:
    # TestClient types it as any ASGI application.
    return cast("FastAPI", client.app)


def set_clock(client: TestClient, now: datetime) -> None:
    application(client).dependency_overrides[current_time] = lambda: now


def query(settings: ServerSettings, statement: str) -> list[tuple[Any, ...]]:
    with psycopg.connect(str(settings.database_url).replace("+psycopg", "")) as connection:
        return connection.execute(statement).fetchall()


def test_views_count_every_page_and_visitors_once_a_day(admin: TestClient) -> None:
    assert view(admin).status_code == 204
    view(admin, path="/projects", source_type="internal")
    view(admin, agent="B", device="computer", source_type="linkedin")
    view(admin, address="198.51.100.7", country="IN", source_type="search")

    seen = admin.get(VISITS, params={"days": 7}).json()

    assert (seen["visitors"], seen["views"]) == (3, 4)
    assert seen["visitors_before"] is None
    assert seen["pages"] == [
        {"path": "/", "title": None, "views": 3},
        {"path": "/projects", "title": None, "views": 1},
    ]
    assert {item["name"]: item["count"] for item in seen["sources"]} == {
        "direct": 1,
        "linkedin": 1,
        "search": 1,
    }
    assert seen["countries"] == [{"name": "BD", "count": 2}, {"name": "IN", "count": 1}]
    assert seen["devices"] == [{"name": "phone", "count": 2}, {"name": "computer", "count": 1}]
    assert len(seen["by_day"]) == 7
    assert seen["by_day"][-1]["visitors"] == 3
    assert seen["by_day"][0]["visitors"] == 0


def test_only_pages_that_exist_are_counted(admin: TestClient) -> None:
    project = admin.get("/api/v1/projects").json()["items"][0]
    view(admin, path=f"/projects/{project['slug']}")
    for path in ("/projects/not-a-project", "/admin", "/projects/", "/?a=1"):
        assert view(admin, path=path).status_code == 204

    seen = admin.get(VISITS).json()

    assert seen["pages"] == [
        {"path": f"/projects/{project['slug']}", "title": project["title"], "views": 1}
    ]


def test_the_period_before_is_compared_once_it_was_counted(admin: TestClient) -> None:
    now = datetime(2026, 12, 26, 12, 0, tzinfo=UTC)
    for days_ago, visitors in ((13, 2), (7, 1), (6, 1), (0, 4)):
        set_clock(admin, now - timedelta(days=days_ago))
        for number in range(visitors):
            view(admin, address=f"192.0.2.{number}")
    set_clock(admin, now)

    seen = _signed_in(admin, now).get(VISITS, params={"days": 7}).json()

    assert (seen["visitors"], seen["visitors_before"]) == (5, 3)
    assert seen["counting_since"] == "2026-12-13"
    assert admin.get(VISITS, params={"days": 30}).json()["visitors_before"] is None


def _signed_in(admin: TestClient, now: datetime) -> TestClient:
    """The session was opened by the real clock. This one makes it valid at another time."""
    with application(admin).state.session_factory() as session:
        session.connection().exec_driver_sql(
            "UPDATE admin_sessions SET created_at = %s, last_seen_at = %s, expires_at = %s",
            (now, now, now + timedelta(hours=12)),
        )
        session.commit()
    return admin


def test_nothing_stored_tells_who_came(client: TestClient, settings: ServerSettings) -> None:
    now = datetime(2026, 12, 26, 12, 0, tzinfo=UTC)
    set_clock(client, now)
    view(client, agent="Recognizable browser")
    stored = str(
        [
            query(settings, f"SELECT * FROM {table}")  # noqa: S608 -- fixed names
            for table in ("daily_visitors", "visitor_counts", "page_view_counts")
        ]
    )
    assert "192.0.2.1" not in stored
    assert "Recognizable" not in stored
    set_clock(client, now + timedelta(days=1))

    assert client.get("/internal/maintenance", headers=CRON).status_code == 204

    assert query(settings, "SELECT * FROM daily_visitors") == []
    assert query(settings, "SELECT view_date, visitors FROM visitor_counts") == [
        (date(2026, 12, 26), 1)
    ]


def test_one_address_cannot_flood_the_counts(client: TestClient) -> None:
    set_clock(client, datetime(2026, 12, 26, 12, 0, tzinfo=UTC))
    for _ in range(120):
        assert view(client).status_code == 204

    refused = view(client)

    assert refused.status_code == 429
    assert int(refused.headers["Retry-After"]) == 60
    assert view(client, address="198.51.100.7").status_code == 204


@pytest.mark.parametrize(
    "body", [{"source_type": "elsewhere"}, {"device": "fridge"}, {"country": "bd"}, {"x": "y"}]
)
def test_invented_values_are_refused(client: TestClient, body: dict[str, str]) -> None:
    assert view(client, **body).status_code == 422


def test_the_system_reports_its_size_and_cleanup(admin: TestClient) -> None:
    before = admin.get(SYSTEM).json()
    session = admin.headers["Authorization"]
    admin.get("/internal/maintenance", headers=CRON)

    after = admin.get(SYSTEM, headers={"Authorization": session}).json()

    assert before["last_maintenance_at"] is None
    assert after["last_maintenance_at"] is not None
    assert after["database_bytes"] > 0
    assert after["media_bytes"] > 0
    assert after["database_ms"] >= 0
    # The daily cleanup would push out everything else.
    assert "maintenance_completed" not in {event["event_type"] for event in after["events"]}


def test_suspicious_sign_ins_are_listed_first(admin: TestClient) -> None:
    for _ in range(7):
        admin.post(
            "/api/v1/auth/login",
            json={"email": "a@example.test", "password": "wrong", "totp_code": "000000"},
            headers={"X-Client-IP": "192.0.2.1"},
        )

    seen = admin.get(SYSTEM).json()

    assert [event["event_type"] for event in seen["alerts"]] == ["login_throttled"]
    assert len(seen["events"]) == 5
    assert "subject_hash" not in str(seen)


@pytest.mark.parametrize("path", [VISITS, SYSTEM])
def test_strangers_see_no_statistics(client: TestClient, path: str) -> None:
    assert client.get(path).status_code == 401
