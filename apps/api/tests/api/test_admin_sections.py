"""About, Research, Experience and Skills in the dashboard, against a real database."""

import io
from typing import TYPE_CHECKING, Any
from uuid import uuid4

import psycopg
import pytest
from PIL import Image

if TYPE_CHECKING:
    from fastapi.testclient import TestClient

    from portfolio_api.shared.config import ServerSettings

API = "/api/v1"
BOARD = f"{API}/admin/skill-board"
EXPERIENCES = f"{API}/admin/experiences"
ROLE: dict[str, Any] = {
    "organization": "Example Lab",
    "role": "Research Assistant",
    "employment_type": "part_time",
    "started_on": "2026-01-01",
}


def upload_photo(admin: TestClient) -> str:
    output = io.BytesIO()
    Image.new("RGB", (60, 40), "navy").save(output, "PNG")
    response = admin.post(
        f"{API}/admin/media",
        files={"file": ("photo.png", output.getvalue())},
        data={"alt_text": "On stage"},
    )
    photo_id: str = response.json()["id"]
    return photo_id


def last_event(settings: ServerSettings) -> tuple[str, str]:
    with psycopg.connect(str(settings.database_url).replace("+psycopg", "")) as connection:
        row = connection.execute(
            "SELECT event_type, details->>'type' FROM audit_events ORDER BY created_at DESC LIMIT 1"
        ).fetchone()
    assert row is not None
    return row[0], row[1]


def test_the_about_text_changes_alone(admin: TestClient) -> None:
    before = admin.get(f"{API}/profile").json()
    assert admin.get(f"{API}/admin/about").json() == {"about_markdown": before["about_markdown"]}

    saved = admin.put(f"{API}/admin/about", json={"about_markdown": "New words."})

    assert saved.json() == {"about_markdown": "New words."}
    after = admin.get(f"{API}/profile").json()
    assert after == before | {"about_markdown": "New words.", "updated_at": after["updated_at"]}


def test_research_is_replaced_in_order(admin: TestClient) -> None:
    items = [{"title": "B: second", "status": "Ongoing"}, {"title": "A", "status": "In review"}]

    assert admin.put(f"{API}/admin/research", json={"items": items}).json() == {"items": items}
    assert admin.get(f"{API}/admin/research").json() == {"items": items}
    assert admin.get(f"{API}/profile").json()["research"] == items

    blank = admin.put(f"{API}/admin/research", json={"items": [{"title": " ", "status": "x"}]})
    assert blank.json()["errors"][0]["field"] == "items.0.title"


def test_a_role_from_creation_to_deletion(admin: TestClient, settings: ServerSettings) -> None:
    event = {"title": "Talk", "format": "Seminar", "photo_ids": [upload_photo(admin)]}
    created = admin.post(EXPERIENCES, json=ROLE | {"events": [event]})
    assert created.status_code == 201
    address = f"{EXPERIENCES}/{created.json()['id']}"
    assert created.headers["Location"] == address
    assert created.json()["events"][0]["photos"][0]["alt_text"] == "On stage"
    assert admin.get(address).json() == created.json()
    assert created.json() in admin.get(f"{API}/experiences").json()["items"]
    assert admin.get(EXPERIENCES).json() == admin.get(f"{API}/experiences").json()

    second = {"title": "Workshop", "format": "Workshop"}
    saved = admin.put(address, json=ROLE | {"role": "Lead", "events": [second, event]}).json()
    assert saved["role"] == "Lead"
    assert [item["title"] for item in saved["events"]] == ["Workshop", "Talk"]

    assert admin.delete(address).status_code == 204
    assert admin.get(address).status_code == 404
    assert admin.delete(address).status_code == 404
    assert admin.put(address, json=ROLE).status_code == 404
    assert last_event(settings) == ("content_deleted", "experience")


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"role": " "}, "role"),
        ({"employment_type": "king"}, "employment_type"),
        ({"started_on": None}, "started_on"),
        ({"ended_on": "2025-01-01"}, ""),
        ({"organization_url": "http://example.test"}, "organization_url"),
        ({"events": [{"title": "", "format": "Talk"}]}, "events.0.title"),
        ({"events": [{"title": "T", "format": "T", "photo_ids": [str(uuid4())]}]}, "events"),
    ],
)
def test_invalid_role_fields_are_named(
    admin: TestClient, change: dict[str, Any], field: str
) -> None:
    response = admin.post(EXPERIENCES, json=ROLE | change)
    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == field


def as_input(board: dict[str, Any]) -> dict[str, Any]:
    def skills(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return [{"id": item["id"], "name": item["name"]} for item in items]

    return {
        "groups": [
            {"id": g["id"], "name": g["name"], "skills": skills(g["skills"])}
            for g in board["groups"]
        ],
        "unlisted": skills(board["unlisted"]),
    }


def test_the_skill_board_saves_unchanged(admin: TestClient) -> None:
    board = admin.get(BOARD).json()
    assert board["unlisted"]

    assert admin.put(BOARD, json=as_input(board)).json() == board


def test_skills_are_added_moved_renamed_and_regrouped(admin: TestClient) -> None:
    board = as_input(admin.get(BOARD).json())
    first, second, *rest = board["groups"]
    # Swapped names, a skill moved to another group, and everything in the last group unlisted.
    first["name"], second["name"] = second["name"], first["name"]
    moved = first["skills"].pop(0)
    second["skills"].append(moved)
    second["skills"] += [{"name": "C++"}, {"name": "C"}, {"name": "বাংলা"}]
    unlisted = board["unlisted"] + [skill for group in rest for skill in group["skills"]]
    new = {"name": "Brand new", "skills": []}

    saved = admin.put(BOARD, json={"groups": [second, first, new], "unlisted": unlisted})

    assert saved.status_code == 200, saved.text
    groups = saved.json()["groups"]
    assert [group["name"] for group in groups] == [second["name"], first["name"], "Brand new"]
    names = {skill["name"]: skill["slug"] for skill in groups[0]["skills"]}
    assert (names["C++"], names["C"], names["বাংলা"]) == ("c", "c-2", "skill")
    assert moved["name"] in names
    assert len(saved.json()["unlisted"]) == len(unlisted)
    # Visitors see groups with skills only.
    public = [group["category"] for group in admin.get(f"{API}/skills").json()["items"]]
    assert public == [second["name"], first["name"]]


def test_a_skill_that_a_project_uses_cannot_be_removed(
    admin: TestClient, settings: ServerSettings
) -> None:
    current = admin.get(BOARD).json()
    board = as_input(current)
    in_use = {s["id"] for g in current["groups"] for s in g["skills"] if s["projects"]}
    assert in_use

    everything = admin.put(BOARD, json={"groups": []})
    assert (everything.status_code, everything.json()["code"]) == (409, "in_use")
    assert admin.get(BOARD).json() == current

    board["unlisted"].append({"name": "Unused"})
    added = admin.put(BOARD, json=board).json()["unlisted"]
    assert added[-1]["projects"] == 0
    board["unlisted"].pop()
    assert admin.put(BOARD, json=board).json() == current
    assert last_event(settings) == ("content_deleted", "skill")


def test_a_board_must_make_sense(admin: TestClient) -> None:
    board = as_input(admin.get(BOARD).json())
    name = board["groups"][0]["skills"][0]["name"]

    twice = admin.put(BOARD, json=board | {"unlisted": [{"name": name.upper()}]})
    assert twice.status_code == 422
    assert name.upper() in twice.json()["errors"][0]["message"]

    listed_twice = board | {"unlisted": [board["groups"][0]["skills"][0] | {"name": "Other"}]}
    assert admin.put(BOARD, json=listed_twice).status_code == 422

    unknown = board | {"unlisted": [{"id": str(uuid4()), "name": "Ghost"}]}
    assert admin.put(BOARD, json=unknown).json()["errors"][0]["field"] == "groups"
