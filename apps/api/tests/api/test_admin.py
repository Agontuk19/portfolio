"""The owner's endpoints, against a real database and signed in with a real session."""

import io
import re
from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from portfolio_api.main import build_app

if TYPE_CHECKING:
    from httpx2 import Response

    from portfolio_api.shared.config import ServerSettings

PROJECTS = "/api/v1/admin/projects"
PROJECT: dict[str, Any] = {
    "slug": "new-project",
    "title": "New project",
    "summary": "A short summary.",
}


def picture(size: tuple[int, int] = (954, 450), kind: str = "PNG") -> bytes:
    output = io.BytesIO()
    Image.new("RGB", size, "navy").save(output, kind)
    return output.getvalue()


def upload(admin: TestClient, data: bytes, alt_text: str = "A cover") -> Response:
    return admin.post(
        "/api/v1/admin/media", files={"file": ("x.png", data)}, data={"alt_text": alt_text}
    )


def create(admin: TestClient, **changes: object) -> dict[str, Any]:
    response = admin.post(PROJECTS, json=PROJECT | changes)
    assert response.status_code == 201, response.text
    created: dict[str, Any] = response.json()
    return created


def events(settings: ServerSettings) -> list[str]:
    with psycopg.connect(str(settings.database_url).replace("+psycopg", "")) as connection:
        rows = connection.execute("SELECT event_type FROM audit_events ORDER BY created_at")
        return [name for (name,) in rows]


def test_every_admin_endpoint_needs_a_session(settings: ServerSettings) -> None:
    app = build_app(settings)
    checked = 0
    with TestClient(app) as client:
        for path, operations in app.openapi()["paths"].items():
            if "/admin/" not in path:
                continue
            address = re.sub(r"\{\w+\}", str(uuid4()), path)
            for method in operations:
                for headers in ({}, {"Authorization": "Bearer guess"}):
                    response = client.request(method, address, headers=headers)
                    assert response.status_code == 401, (method, path)
                    checked += 1
    assert checked >= 40


def test_the_list_includes_drafts_and_is_never_stored(admin: TestClient) -> None:
    create(admin)

    response = admin.get(PROJECTS)

    assert response.headers["Cache-Control"] == "no-store"
    items = response.json()["items"]
    assert "draft" in {item["status"] for item in items}
    assert any(item["cover"] for item in items)


def test_a_project_from_draft_to_public_and_back(
    admin: TestClient, settings: ServerSettings
) -> None:
    skill = admin.get("/api/v1/admin/skills").json()["items"][0]
    cover = upload(admin, picture()).json()
    created = create(admin, skill_ids=[skill["id"]], cover_media_id=cover["id"])
    public, address = "/api/v1/projects/new-project", f"{PROJECTS}/{created['id']}"

    assert created["status"] == "draft"
    assert created["cover"]["url"] == cover["url"]
    assert admin.get(public).status_code == 404

    published = admin.post(f"{address}/publish").json()
    assert admin.post(f"{address}/publish").json() == published
    assert admin.get(public).json()["skills"] == [{"slug": skill["slug"], "name": skill["name"]}]

    saved = admin.put(address, json=PROJECT | {"title": "Better title"})
    assert saved.status_code == 200
    assert admin.get(public).json()["title"] == "Better title"
    assert saved.json()["skill_ids"] == []

    hidden = admin.post(f"{address}/unpublish").json()
    assert admin.get(public).status_code == 404
    assert hidden["published_at"] == published["published_at"]

    assert admin.delete(address).status_code == 204
    assert admin.get(address).status_code == 404
    assert events(settings) == [
        "media_uploaded",
        "content_published",
        "content_unpublished",
        "content_deleted",
    ]


def test_an_address_is_unique_and_locked_once_public(admin: TestClient) -> None:
    first = create(admin)
    second = create(admin, slug="second")
    address = f"{PROJECTS}/{second['id']}"

    taken = admin.post(PROJECTS, json=PROJECT)
    assert (taken.status_code, taken.json()["code"]) == (409, "slug_taken")
    assert admin.put(address, json=PROJECT).json()["code"] == "slug_taken"
    assert admin.put(address, json=PROJECT | {"slug": "third"}).status_code == 200

    admin.post(f"{PROJECTS}/{first['id']}/publish")
    admin.post(f"{PROJECTS}/{first['id']}/unpublish")
    locked = admin.put(f"{PROJECTS}/{first['id']}", json=PROJECT | {"slug": "other"})
    assert (locked.status_code, locked.json()["code"]) == (409, "slug_locked")


def test_the_home_page_has_three_places(admin: TestClient) -> None:
    listed = admin.get(PROJECTS).json()["items"]
    free = 3 - sum(item["is_featured"] for item in listed)
    featured = [create(admin, slug=f"home-{i}", is_featured=True) for i in range(free)]
    fourth = PROJECT | {"slug": "fourth", "is_featured": True}

    refused = admin.post(PROJECTS, json=fourth)
    assert (refused.status_code, refused.json()["code"]) == (409, "home_page_full")

    waiting = create(admin, slug="fourth")
    address = f"{PROJECTS}/{waiting['id']}"
    assert admin.put(address, json=fourth).json()["code"] == "home_page_full"

    # One that already has a place can still be edited, and can give its place up.
    first = f"{PROJECTS}/{featured[0]['id']}"
    kept = PROJECT | {"slug": "home-0", "is_featured": True}
    assert admin.put(first, json=kept).status_code == 200
    assert admin.put(first, json=kept | {"is_featured": False}).status_code == 200
    assert admin.put(address, json=fourth).status_code == 200


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"cover_media_id": str(uuid4())}, "cover_media_id"),
        ({"skill_ids": [str(uuid4())]}, "skill_ids"),
        ({"title": " "}, "title"),
        ({"demo_url": "http://example.test"}, "demo_url"),
        ({"status": "published"}, "status"),
        ({"ended_on": "2026-01-01"}, ""),
    ],
)
def test_invalid_fields_are_named(admin: TestClient, change: dict[str, Any], field: str) -> None:
    response = admin.post(PROJECTS, json=PROJECT | change)

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == field


OPTIONAL = ("body_markdown", "area", "role", "repository_url", "demo_url")


@pytest.mark.parametrize("empty", ["", "  ", None])
def test_empty_optional_fields_are_stored_as_none(admin: TestClient, empty: str | None) -> None:
    fields = dict.fromkeys(OPTIONAL, empty)

    created = create(admin, **fields)

    assert [created[name] for name in fields] == [None] * 5


def test_optional_fields_keep_their_limits(admin: TestClient) -> None:
    response = admin.post(PROJECTS, json=PROJECT | {"area": "x" * 61})

    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "area"


@pytest.mark.parametrize("action", ["/publish", "/unpublish"])
def test_actions_on_a_missing_project(admin: TestClient, action: str) -> None:
    assert admin.post(f"{PROJECTS}/{uuid4()}{action}").status_code == 404


def test_missing_projects(admin: TestClient) -> None:
    address = f"{PROJECTS}/{uuid4()}"

    assert admin.put(address, json=PROJECT).status_code == 404
    assert admin.delete(address).status_code == 404


def test_uploading_the_same_image_again_reuses_it(admin: TestClient) -> None:
    first, second = upload(admin, picture()), upload(admin, picture(), "Better words")

    assert first.status_code == 201
    assert first.json()["id"] == second.json()["id"]
    assert second.json()["alt_text"] == "Better words"
    assert admin.get(f"/api/v1/media/{first.json()['id']}/content").status_code == 200


def test_an_image_needs_no_description(admin: TestClient) -> None:
    response = upload(admin, picture(), "")

    assert (response.status_code, response.json()["alt_text"]) == (201, "")


def test_very_large_images_are_scaled_down(admin: TestClient) -> None:
    image = upload(admin, picture((5120, 2415), "JPEG")).json()

    assert (image["width"], image["height"]) == (2560, 1208)


@pytest.mark.parametrize(
    ("data", "status"),
    [
        (b"<svg xmlns='http://www.w3.org/2000/svg'/>", 415),
        (picture(kind="GIF"), 415),
        (b"", 415),
        (b"x" * (4 * 1024 * 1024 + 1), 413),
    ],
)
def test_other_files_are_refused(admin: TestClient, data: bytes, status: int) -> None:
    assert upload(admin, data).status_code == status


def test_an_expired_session_is_refused(admin: TestClient, settings: ServerSettings) -> None:
    long_ago = datetime.now(UTC) - timedelta(hours=2)
    with psycopg.connect(str(settings.database_url).replace("+psycopg", "")) as connection:
        connection.execute("UPDATE admin_sessions SET last_seen_at = %s", [long_ago])

    assert admin.get(PROJECTS).status_code == 401
