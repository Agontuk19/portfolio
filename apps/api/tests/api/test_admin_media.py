"""Listing, describing and deleting stored files, against a real database and folder."""

import io
from typing import TYPE_CHECKING, Any, cast
from uuid import uuid4

import psycopg
import pytest
from PIL import Image

from portfolio_api.modules.media.infrastructure.storage import LocalFolderStorage
from portfolio_api.shared.errors import UnavailableError

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from httpx2 import Response

    from portfolio_api.shared.config import ServerSettings

MEDIA = "/api/v1/admin/media"


def picture(size: tuple[int, int] = (954, 450)) -> bytes:
    output = io.BytesIO()
    Image.new("RGB", size, "navy").save(output, "PNG")
    return output.getvalue()


def upload(admin: TestClient, data: bytes, alt_text: str = "") -> Response:
    return admin.post(MEDIA, files={"file": ("x.png", data)}, data={"alt_text": alt_text})


def create(admin: TestClient, **changes: object) -> dict[str, Any]:
    project = {"slug": "new-project", "title": "New project", "summary": "Short."}
    created: dict[str, Any] = admin.post("/api/v1/admin/projects", json=project | changes).json()
    return created


def listed(admin: TestClient, **query: int) -> dict[str, Any]:
    page: dict[str, Any] = admin.get(MEDIA, params={"page_size": 100, **query}).json()
    return page


def test_every_file_says_what_uses_it(admin: TestClient) -> None:
    unused = upload(admin, picture(), "Nobody's").json()
    cover = upload(admin, picture((636, 300)), "A cover").json()
    for number in (1, 2):
        create(admin, slug=f"p-{number}", title=f"Project {number}", cover_media_id=cover["id"])

    page = listed(admin)
    items = {item["id"]: item for item in page["items"]}

    assert page["total"] == len(items)
    assert [item["id"] for item in page["items"][:2]] == [cover["id"], unused["id"]]
    assert items[unused["id"]]["used_by"] == []
    assert sorted(items[cover["id"]]["used_by"]) == ["Project 1", "Project 2"]
    assert items[cover["id"]]["byte_size"] > 0
    names = {name for item in items.values() for name in item["used_by"]}
    assert "Portrait" in names


def test_pages_do_not_overlap(admin: TestClient) -> None:
    for width in (10, 11, 12):
        upload(admin, picture((width, 10)))
    everything = [item["id"] for item in listed(admin)["items"]]

    first = listed(admin, page=1, page_size=2)
    second = listed(admin, page=2, page_size=2)

    assert [item["id"] for item in first["items"] + second["items"]] == everything[:4]
    assert first["total"] == len(everything)
    assert listed(admin, page=99)["items"] == []
    for query in ({"page": 0}, {"page_size": 101}, {"page": 10**9}):
        assert admin.get(MEDIA, params=query).status_code == 422


def test_a_description_changes_everywhere(admin: TestClient) -> None:
    cover = upload(admin, picture()).json()
    project = create(admin, cover_media_id=cover["id"])
    address = f"{MEDIA}/{cover['id']}"

    changed = admin.patch(address, json={"alt_text": "Better words"})

    assert changed.status_code == 200
    assert (changed.json()["alt_text"], changed.json()["used_by"]) == (
        "Better words",
        [project["title"]],
    )
    saved = admin.get(f"/api/v1/admin/projects/{project['id']}").json()
    assert saved["cover"]["alt_text"] == "Better words"
    assert admin.patch(address, json={"alt_text": " "}).json()["alt_text"] == ""
    assert admin.patch(address, json={"alt_text": "x" * 301}).status_code == 422
    assert admin.patch(address, json={}).status_code == 422
    assert admin.patch(f"{MEDIA}/{uuid4()}", json={"alt_text": "x"}).status_code == 404


def test_only_unused_files_are_deleted(
    admin: TestClient, settings: ServerSettings, media_directory: Path
) -> None:
    cover = upload(admin, picture()).json()
    project = create(admin, cover_media_id=cover["id"])
    address = f"{MEDIA}/{cover['id']}"
    before = set(media_directory.rglob("*.webp"))

    refused = admin.delete(address)
    assert (refused.status_code, refused.json()["code"]) == (409, "in_use")
    assert set(media_directory.rglob("*.webp")) == before

    admin.delete(f"/api/v1/admin/projects/{project['id']}")
    assert admin.delete(address).status_code == 204

    assert len(before - set(media_directory.rglob("*.webp"))) == 1
    assert admin.get(f"/api/v1/media/{cover['id']}/content").status_code == 404
    assert admin.delete(address).status_code == 404
    with psycopg.connect(str(settings.database_url).replace("+psycopg", "")) as connection:
        found = connection.execute("SELECT 1 FROM audit_events WHERE event_type = 'media_deleted'")
        assert len(found.fetchall()) == 1


def test_the_foreign_keys_have_the_last_word(admin: TestClient) -> None:
    cover = upload(admin, picture()).json()
    create(admin, cover_media_id=cover["id"])
    # As if the reference had appeared right after the check.
    cast("FastAPI", admin.app).state.media_uses = lambda *_: {}

    assert admin.delete(f"{MEDIA}/{cover['id']}").json()["code"] == "in_use"
    assert admin.get(f"/api/v1/media/{cover['id']}/content").status_code == 200


def test_a_storage_failure_deletes_nothing(
    admin: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    image = upload(admin, picture()).json()

    def fail(*_: object) -> None:
        raise UnavailableError("Image storage is unavailable.")

    monkeypatch.setattr(LocalFolderStorage, "delete", fail)

    assert admin.delete(f"{MEDIA}/{image['id']}").status_code == 503
    assert admin.get(f"/api/v1/media/{image['id']}/content").status_code == 200
